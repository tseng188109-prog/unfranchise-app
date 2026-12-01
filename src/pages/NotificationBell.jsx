import { useState, useEffect } from 'react'
import { CloseBtn } from './ui'
import { supabase } from '../supabase'
import { useNavigate } from 'react-router-dom'
import {
  IconBell, IconCake, IconCalendarEvent, IconFlask, IconUserPlus,
  IconChartBar, IconChevronRight, IconX, IconMessageCircle,
} from '@tabler/icons-react'
import {
  TEXT_MAIN, TEXT_MUTED, TEXT_SECONDARY, BORDER, RADIUS,
  ACCENT_PINK_SOFT, ACCENT_PINK_TEXT, ACCENT_YELLOW_SOFT, ACCENT_YELLOW_TEXT,
  ACCENT_GREEN_SOFT, ACCENT_GREEN_TEXT, PRIMARY_SOFT, PRIMARY, ORANGE_SOFT, ORANGE_TEXT,
  DANGER_SOFT,
} from './designTokens'
import { Avatar } from './avatar'
import { myCheers, loadBuddyRows, namesOf, buddyRpc } from './teamData'

// 鈴鐺只放「首頁沒有處理」的事：隊友給你的打氣、搭檔邀請、生日、約好的見面、該聯絡的人、試用品跟進、新夥伴、業績進度。
// 「約好的碰面」看真的約會（contacts.next_plan_date／next_plan）；「該聯絡了」看 App 依行動類型推算的下次聯絡日（next_contact_date），
// 兩個是不同的事，不能混在一起（以前把下次聯絡日寫成「約好的碰面」，沒約的人也跑出來）。
// 久未互動 → 首頁「今天的 3-1-2」；回購、久沒消費 → 首頁「老顧客，問問用得好不好」。
const BV_GOAL = 1500
const IBV_GOAL = 300

function toDateStr(d) {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })
}
function today() { return toDateStr(new Date()) }

function daysDiff(dateStr) {
  if (!dateStr) return null
  const a = new Date(today() + 'T00:00:00')
  const b = new Date(dateStr + 'T00:00:00')
  return Math.floor((a - b) / 86400000)
}
function daysUntil(dateStr) {
  if (!dateStr) return null
  const a = new Date(today() + 'T00:00:00')
  const b = new Date(dateStr + 'T00:00:00')
  return Math.floor((b - a) / 86400000)
}
// 生日存成 MM-DD；算「還有幾天」，跨年也算得到（12 月看到 1 月初的生日）
function birthdayDays(mmdd) {
  if (!mmdd) return null
  const md = String(mmdd).slice(-5)
  const y = new Date().getFullYear()
  const a = daysUntil(`${y}-${md}`)
  if (a !== null && !Number.isNaN(a) && a >= 0) return a
  const b = daysUntil(`${y + 1}-${md}`)
  return b !== null && !Number.isNaN(b) ? b : null
}
function daysAgoStr(n) { return toDateStr(new Date(Date.now() - n * 86400000)) }
function daysAheadStr(n) { return toDateStr(new Date(Date.now() + n * 86400000)) }
function whenText(n) { return n === 0 ? '今天' : n === 1 ? '明天' : `${n} 天後` }

const TONES = {
  pink:   { bg: ACCENT_PINK_SOFT,   color: ACCENT_PINK_TEXT },
  orange: { bg: ORANGE_SOFT,        color: ORANGE_TEXT },
  yellow: { bg: ACCENT_YELLOW_SOFT, color: ACCENT_YELLOW_TEXT },
  green:  { bg: ACCENT_GREEN_SOFT,  color: ACCENT_GREEN_TEXT },
  blue:   { bg: PRIMARY_SOFT,       color: PRIMARY },
  red:    { bg: DANGER_SOFT,        color: 'var(--danger-text)' },
}

export default function NotificationBell({ userId }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [soon, setSoon] = useState([])
  const [follow, setFollow] = useState([])
  const [mates, setMates] = useState({ cheers: [], invites: [] }) // 隊友：最近 3 天的打氣、等我回覆的搭檔邀請
  const [inviteMsg, setInviteMsg] = useState('')

  useEffect(() => { if (userId) fetchAll(false) }, [userId])
  useEffect(() => { if (open && userId) fetchAll(true) }, [open])

  async function fetchAll(showLoading) {
    if (showLoading) setLoading(true)
    const [a, b, c] = await Promise.all([fetchSoon(), fetchFollow(), fetchMates()])
    setSoon(a)
    setFollow(b)
    setMates(c)
    if (showLoading) setLoading(false)
  }

  // 隊友：打氣（最近 3 天）、搭檔邀請。新功能的表還沒建好時就略過
  async function fetchMates() {
    try {
      const [cheers, rows] = await Promise.all([myCheers(userId, 3), loadBuddyRows(userId)])
      const inv = rows.filter(r => r.status === 'pending' && r.incoming)
      const names = await namesOf(inv.map(r => r.otherId))
      return { cheers, invites: inv.map(r => ({ ...r, name: names[r.otherId] || '隊友' })) }
    } catch { return { cheers: [], invites: [] } }
  }
  async function answerInvite(inv, accept) {
    setInviteMsg('')
    const r = await buddyRpc(accept ? 'buddy_accept' : 'buddy_decline', { p_id: inv.id })
    if (!r.ok) setInviteMsg(r.error)
    else if (accept) setInviteMsg(`你和${inv.name}成為搭檔了，從今天開始算`)
    setMates(await fetchMates())
  }

  // 這幾天：生日、約好的碰面
  async function fetchSoon() {
    const items = []
    const [{ data: contacts }, { data: customers }] = await Promise.all([
      supabase.from('contacts').select('id,name,birthday,next_plan,next_plan_date')
        .eq('user_id', userId).eq('is_archived', false),
      supabase.from('customers').select('id,name,birthday').eq('user_id', userId),
    ])
    ;(contacts || []).forEach(c => {
      const nb = birthdayDays(c.birthday)
      if (nb !== null && nb >= 0 && nb <= 3) {
        items.push({ key: 'cb' + c.id, days: nb, Icon: IconCake, tone: 'pink',
          title: `${c.name} 生日`, sub: `${whenText(nb)}・互動名單`, path: `/contacts/${c.id}` })
      }
      const np = daysUntil(c.next_plan_date)
      if (np !== null && np >= 0 && np <= 2) {
        const what = String(c.next_plan || '').trim()
        items.push({ key: 'cn' + c.id, days: np, Icon: IconCalendarEvent, tone: 'orange',
          title: `${c.name} 約好的碰面`, sub: `${whenText(np)}${what ? ' ' + what : ''}・互動名單`, path: `/contacts/${c.id}` })
      }
    })
    ;(customers || []).forEach(c => {
      const nb = birthdayDays(c.birthday)
      if (nb !== null && nb >= 0 && nb <= 3) {
        items.push({ key: 'kb' + c.id, days: nb, Icon: IconCake, tone: 'pink',
          title: `${c.name} 生日`, sub: `${whenText(nb)}・老顧客`, path: `/customers/${c.id}` })
      }
    })
    return items.sort((a, b) => a.days - b.days)
  }

  // 要跟進：該聯絡的人、試用品、新夥伴、業績進度
  async function fetchFollow() {
    const items = []

    // 該聯絡了：App 依行動類型推算的下次聯絡日，今天到 2 天內；已經約好見面的人不重複提醒
    const t = today()
    const { data: due } = await supabase.from('contacts')
      .select('id,name,next_contact_date,next_plan_date,last_contact_date')
      .eq('user_id', userId).eq('is_archived', false).gte('next_contact_date', t).lte('next_contact_date', daysAheadStr(2))
    ;(due || []).forEach(c => {
      if (c.next_plan_date && c.next_plan_date >= t) return
      const n = daysUntil(c.next_contact_date)
      const last = c.last_contact_date ? `上次聯絡 ${Number(c.last_contact_date.slice(5, 7))}/${Number(c.last_contact_date.slice(8, 10))}` : '還沒記過互動'
      items.push({ key: 'due' + c.id, order: -100 + n, Icon: IconMessageCircle, tone: 'blue',
        title: `${c.name} 該聯絡了`, sub: `${whenText(n)}・${last}`, path: `/contacts/${c.id}` })
    })

    const { data: samples } = await supabase.from('sample_tracking')
      .select('id,product_name,share_date,contacts(name),customers(name)')
      .eq('user_id', userId).is('result', null)
    ;(samples || []).forEach(s => {
      const d = daysDiff(s.share_date)
      if (d !== null && d >= 7) {
        const who = s.contacts?.name || s.customers?.name || '試用品'
        items.push({ key: 's' + s.id, order: -d, Icon: IconFlask, tone: 'yellow',
          title: `${who} 試用品`, sub: `給了 ${d} 天，還沒問結果`, path: '/samples' })
      }
    })

    const sevenDaysAgo = daysAgoStr(7)
    const { data: tree } = await supabase.rpc('get_partner_tree')
    const partners = (tree || []).filter(p => p.depth === 1 && p.created_at >= sevenDaysAgo)
    partners.forEach(p => {
      items.push({ key: 'p' + p.id, order: 0, Icon: IconUserPlus, tone: 'green',
        title: `${p.name || '新夥伴'} 加入了你的團隊`, sub: '這週加入・去打聲招呼', path: '/partners' })
    })

    const now = new Date()
    const qm = Math.floor(now.getMonth() / 3) * 3
    const quarterStart = `${now.getFullYear()}-${String(qm + 1).padStart(2, '0')}-01`
    const quarterEnd = new Date(now.getFullYear(), qm + 3, 0)
    const totalDays = Math.floor((quarterEnd - new Date(quarterStart + 'T00:00:00')) / 86400000) + 1
    const passedDays = Math.floor((now - new Date(quarterStart + 'T00:00:00')) / 86400000) + 1
    const progress = passedDays / totalDays
    const { data: txs } = await supabase.from('transactions')
      .select('type,points').eq('user_id', userId).gte('date', quarterStart)
    if (txs) {
      let bv = 0, ibv = 0
      txs.forEach(t => {
        if (t.type === 'BV') bv += t.points
        if (t.type === 'IBV') ibv += t.points
      })
      const bvBehind = bv < BV_GOAL * progress * 0.8
      const ibvBehind = ibv < IBV_GOAL * progress * 0.8
      if (bvBehind || ibvBehind) {
        const parts = []
        if (bvBehind) parts.push(`BV ${Math.round(bv / BV_GOAL * 100)}%`)
        if (ibvBehind) parts.push(`IBV ${Math.round(ibv / IBV_GOAL * 100)}%`)
        items.push({ key: 'bv', order: 1, Icon: IconChartBar, tone: 'blue',
          title: '本季業績進度落後', sub: `${parts.join('、')}，時間已走 ${Math.round(progress * 100)}%`, path: '/transactions' })
      }
    }
    return items.sort((a, b) => a.order - b.order)
  }

  // 紅點只算還沒看過的打氣和等回覆的邀請；看過的打氣還是留在清單裡 3 天
  const mateCount = mates.cheers.filter(c => !c.seen_at).length + mates.invites.length
  const mateRows = mates.cheers.length + mates.invites.length
  const total = soon.length + follow.length + mateCount
  const listed = soon.length + follow.length + mateRows

  function go(path) { setOpen(false); navigate(path) }

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="提醒"
        style={{ position: 'relative', background: 'var(--sub2)', border: 'none', borderRadius: '50%',
          width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
        <IconBell size={18} stroke={1.9} color={TEXT_MAIN} />
        {total > 0 && (
          <span style={{ position: 'absolute', top: -3, right: -3, minWidth: 16, height: 16, padding: '0 4px',
            boxSizing: 'border-box', background: '#EF4444', color: '#fff', fontSize: 10, fontWeight: 600,
            borderRadius: 99, display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid var(--page)', lineHeight: 1 }}>
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>

      {open && (
        <div onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 200,
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: 'var(--page)', borderRadius: '20px 20px 0 0', width: '100%', maxWidth: 430,
              maxHeight: '68vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '16px 20px 10px',
              background: 'var(--card)', borderRadius: '20px 20px 0 0', borderBottom: `1px solid ${BORDER}` }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: TEXT_MAIN, flex: 1 }}>提醒</span>
              {total > 0 && (
                <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: RADIUS.pill,
                  background: 'var(--danger-soft)', color: 'var(--danger-text)' }}>{total} 則</span>
              )}
              <CloseBtn onClick={() => setOpen(false)} size={36} />
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '4px 16px 24px' }}>
              {loading && listed === 0 ? (
                <div style={{ textAlign: 'center', padding: 36, color: TEXT_MUTED, fontSize: 13 }}>載入中…</div>
              ) : listed === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 0' }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: TEXT_MAIN }}>目前沒有要處理的事</div>
                  <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 4 }}>有生日、見面或試用品要跟進時，會出現在這裡。</div>
                </div>
              ) : (
                <>
                  {mateRows > 0 && (
                    <div>
                      <div style={{ fontSize: 12, color: TEXT_SECONDARY, margin: '14px 4px 6px' }}>隊友</div>
                      <div style={{ background: 'var(--card)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.card, overflow: 'hidden' }}>
                        {mates.invites.map((inv, i) => (
                          <div key={'i' + inv.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', borderTop: i === 0 ? 'none' : `1px solid ${BORDER}` }}>
                            <Avatar name={inv.name} size={34} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 14, fontWeight: 500, color: TEXT_MAIN }}>{inv.name}想跟你當搭檔</div>
                              <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>兩個人每天都行動，就能一起累積連勝</div>
                            </div>
                            <button onClick={() => answerInvite(inv, false)} style={{ background: 'none', border: 'none', color: TEXT_SECONDARY, fontSize: 13, cursor: 'pointer', padding: 4 }}>不用了</button>
                            <button onClick={() => answerInvite(inv, true)}
                              style={{ border: 'none', background: PRIMARY, color: '#fff', fontSize: 13, fontWeight: 600, borderRadius: RADIUS.pill, padding: '6px 14px', cursor: 'pointer' }}>好啊</button>
                          </div>
                        ))}
                        {mates.cheers.map((c, i) => (
                          <div key={'c' + c.id} onClick={() => go('/team')}
                            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', cursor: 'pointer', borderTop: i === 0 && !mates.invites.length ? 'none' : `1px solid ${BORDER}` }}>
                            <Avatar name={c.name} size={34} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 14, fontWeight: 500, color: TEXT_MAIN }}>{c.name}給你打氣</div>
                              <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1, overflowWrap: 'anywhere' }}>{c.text}</div>
                            </div>
                            <IconChevronRight size={16} stroke={1.9} color={TEXT_MUTED} />
                          </div>
                        ))}
                      </div>
                      {inviteMsg && <div style={{ fontSize: 13, color: TEXT_SECONDARY, margin: '8px 4px 0' }}>{inviteMsg}</div>}
                    </div>
                  )}
                  <Group title="這幾天" items={soon} go={go} />
                  <Group title="要跟進" items={follow} go={go} />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Group({ title, items, go }) {
  if (items.length === 0) return null
  return (
    <div>
      <div style={{ fontSize: 12, color: TEXT_SECONDARY, margin: '14px 4px 6px' }}>{title}</div>
      <div style={{ background: 'var(--card)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.card, overflow: 'hidden' }}>
        {items.map((it, i) => {
          const t = TONES[it.tone]
          const Icon = it.Icon
          return (
            <div key={it.key} onClick={() => go(it.path)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 12px', cursor: 'pointer',
                borderTop: i === 0 ? 'none' : `1px solid ${BORDER}` }}>
              <div style={{ width: 34, height: 34, borderRadius: RADIUS.md, background: t.bg, color: t.color,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={18} stroke={1.9} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: TEXT_MAIN, overflowWrap: 'anywhere' }}>{it.title}</div>
                <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 1 }}>{it.sub}</div>
              </div>
              <IconChevronRight size={16} stroke={1.9} color={TEXT_MUTED} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
