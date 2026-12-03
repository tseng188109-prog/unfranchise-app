import { useState, useEffect } from 'react'
import { CloseBtn } from './ui'
import { supabase } from '../supabase'
import { askConfirm } from './confirmDialog'
import { undoableDelete } from './undoDelete'
import {
  IconSpeakerphone, IconX, IconUsersGroup, IconChevronRight,
  IconCheck, IconCalendar, IconTrash,
} from '@tabler/icons-react'
import LoadingSpinner from './LoadingSpinner'
import { task312State } from '../lib/taskState'
import { DAILY_TASKS } from './taskDefinitions'
import { weekStartOf, addDays, md, partnerAdvice } from '../lib/rhythm'
import { jarState } from '../lib/jar'
import { WalnutIcon } from './jar'

const PRIMARY = 'var(--primary)'
const PRIMARY_SOFT = 'var(--primary-soft)'
const TEXT_MAIN = 'var(--text)'
const TEXT_MUTED = 'var(--muted)'
const TEXT_SECONDARY = 'var(--text2)'
const ACCENT_YELLOW = '#FFD166'
const ACCENT_YELLOW_SOFT = 'var(--yellow-soft)'
const ACCENT_YELLOW_TEXT = 'var(--yellow-text)'
const ACCENT_GREEN = '#3ECF8E'
const ACCENT_GREEN_SOFT = 'var(--green-soft)'
const ACCENT_GREEN_TEXT = 'var(--green-text)'
const DANGER = '#E0454A'
const BORDER = 'var(--border)'
const SUBCARD_BG = 'var(--sub)'

function avatarBg(name) {
  const colors = ['#F97316','#3B82F6','#22C55E','#A855F7','#EC4899','#14B8A6']
  let n = 0; for (let i = 0; i < (name||'').length; i++) n += name.charCodeAt(i)
  return colors[n % colors.length]
}

function formatDate(d) {
  if (!d) return ''
  const dt = new Date(d)
  return `${dt.getFullYear()}/${String(dt.getMonth()+1).padStart(2,'0')}`
}

function todayTW() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })
}

// 本週從哪天開始：跟整個 App 一樣，一週＝週六到週五（業績結算週）
function getWeekStart() {
  return weekStartOf(todayTW())
}

const SEP = '\u3000・\u3000'

// 推薦人看夥伴這週的行動：只有數字，看不到任何名字和內容
function WeekStatsCard({ s, weekStart, jar }) {
  if (!s) return null
  const js = jar ? jarState(jar.beans) : null
  const group = (title, items) => (
    <>
      <div style={{ fontSize:12, color:TEXT_MUTED, margin:'10px 0 6px' }}>{title}</div>
      <div style={{ display:'flex', gap:6 }}>
        {items.map(([v, label]) => (
          <div key={label} style={{ flex:1, background:'var(--card)', borderRadius:12, padding:'8px 4px', textAlign:'center', border:`1px solid ${BORDER}` }}>
            <div style={{ fontSize:17, fontWeight:600, color:TEXT_MAIN, fontVariantNumeric:'tabular-nums' }}>{v}</div>
            <div style={{ fontSize:11, color:TEXT_MUTED, marginTop:2 }}>{label}</div>
          </div>
        ))}
      </div>
    </>
  )
  return (
    <div style={{ background:SUBCARD_BG, borderRadius:14, padding:14 }}>
      <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:0 }}>
        這週（{md(weekStart)} 六 – {md(addDays(weekStart, 6))} 五）
      </p>
      {js && (
        <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:8, fontSize:13, color:TEXT_MAIN }}>
          <WalnutIcon size={16} />
          <span>罐子：{js.stage.name}（{jar.beans} 位）・核桃 {jar.walnuts} 顆{jar.cooling > 0 ? `，${jar.cooling} 顆熱度在退` : ''}</span>
        </div>
      )}
      {group('名單', [[s.contacts_total, '總共'], [s.contacts_new, '這週新增'], [`${s.top10_filled}/10`, '首選 10 填了']])}
      {group('這週行動', [[s.talk, '互動人次'], [s.invites, '開口邀約'], [s.met, '已見面']])}
      <div style={{ fontSize:12, color:TEXT_SECONDARY, marginTop:8, lineHeight:1.6 }}>
        {`邀約：約成 ${s.invite_yes}、沒約成 ${s.invite_no}、等回覆 ${s.invite_wait}${SEP}首選 10 這週聯絡了 ${s.top10_touched} 位${SEP}接下來 7 天有 ${s.upcoming} 個約會`}
      </div>
      <div style={{ background:PRIMARY_SOFT, color:PRIMARY, borderRadius:10, padding:'9px 10px', marginTop:10, fontSize:13, lineHeight:1.6 }}>
        <b style={{ fontWeight:600 }}>可以怎麼陪他</b><br />{partnerAdvice(s, jar)}
      </div>
      <div style={{ fontSize:11, color:TEXT_MUTED, marginTop:6 }}>只有數字，看不到他名單上任何人的名字和內容。</div>
    </div>
  )
}

// 需要被關心：只看夥伴「做了什麼」（打卡），不看對方的聯絡人內容
function CareBoard({ partners, onOpen }) {
  const t = new Date(todayTW() + 'T00:00:00+08:00').getTime()
  const daysFrom = (d) => d ? Math.floor((t - new Date(d + 'T00:00:00+08:00').getTime()) / 86400000) : null
  const items = []
  partners.forEach(p => {
    const joined = Math.floor((t - new Date(p.created_at).getTime()) / 86400000)
    const gap = daysFrom(p.lastCheckin)
    if (joined >= 7 && (gap === null || gap >= 3)) {
      items.push({ p, level: 'red', text: gap === null ? '還沒有打卡紀錄' : `${gap} 天沒打卡` })
    } else if (joined < 14) {
      items.push({ p, level: 'green', text: `新夥伴，第 ${Math.max(joined, 0) + 1} 天，本週打卡 ${p.weekDays} 天` })
    }
  })
  items.sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1))
  const moving = partners.filter(p => p.weekDays >= 1).length
  const newOnes = items.filter(i => i.level === 'green').length
  const careCount = items.filter(i => i.level === 'red').length
  const dotColor = { red: DANGER, green: ACCENT_GREEN }
  return (
    <div style={{ background:'var(--card)', borderRadius:18, padding:14, border:`1px solid ${BORDER}` }}>
      <div style={{ display:'flex', gap:8, marginBottom:12 }}>
        {[['本週有動', `${moving}/${partners.length}`], ['新夥伴', String(newOnes)], ['需要關心', String(careCount)]].map(([k, v]) => (
          <div key={k} style={{ flex:1, background:SUBCARD_BG, borderRadius:12, padding:'8px 10px' }}>
            <div style={{ fontSize:11, color:TEXT_MUTED }}>{k}</div>
            <div style={{ fontSize:18, fontWeight:500, color:TEXT_MAIN, fontVariantNumeric:'tabular-nums' }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize:12, color:TEXT_SECONDARY, marginBottom:6 }}>這週先關心誰</div>
      {items.length === 0 ? (
        <div style={{ fontSize:13, color:ACCENT_GREEN_TEXT, padding:'6px 0' }}>這週大家都有動，不用特別關心。</div>
      ) : items.slice(0, 6).map(({ p, level, text }) => (
        <button key={p.id} onClick={() => onOpen(p)}
          style={{ width:'100%', display:'flex', alignItems:'center', gap:10, padding:'10px 0', background:'none', border:'none',
            borderTop:`1px solid ${BORDER}`, cursor:'pointer', textAlign:'left' }}>
          <span style={{ width:9, height:9, borderRadius:'50%', background:dotColor[level], flexShrink:0 }} />
          <span style={{ flex:1, minWidth:0 }}>
            <span style={{ display:'block', fontSize:14, fontWeight:600, color:TEXT_MAIN }}>{p.name}</span>
            <span style={{ display:'block', fontSize:12, color:TEXT_SECONDARY }}>{text}</span>
          </span>
          <span style={{ fontSize:12, color:TEXT_MUTED }}>查看 ›</span>
        </button>
      ))}
      <div style={{ fontSize:11, color:TEXT_MUTED, marginTop:8 }}>只看對方這週做了什麼，不看名單內容。</div>
    </div>
  )
}

// 全部夥伴：依推薦關係排成樹狀（你推薦的 → 他推薦的 → …），只顯示名字和本週打卡
function orderTree(tree) {
  const kids = {}
  tree.forEach(p => { (kids[p.referrer_id] = kids[p.referrer_id] || []).push(p) })
  const out = []
  const seen = new Set()
  const walk = (p) => {
    if (seen.has(p.id)) return
    seen.add(p.id); out.push(p)
    ;(kids[p.id] || []).forEach(walk)
  }
  tree.filter(p => p.depth === 1).forEach(walk)
  tree.forEach(p => { if (!seen.has(p.id)) out.push(p) })
  return out
}

function AllPartners({ tree, weekDaysOf, onOpenDirect }) {
  const nameOf = {}
  tree.forEach(p => { nameOf[p.id] = p.name })
  const rows = orderTree(tree)
  return (
    <div style={{ background:'var(--card)', borderRadius:18, padding:'4px 14px 12px', border:`1px solid ${BORDER}` }}>
      {rows.map((p, i) => {
        const direct = p.depth === 1
        return (
          <button key={p.id} onClick={() => direct && onOpenDirect(p.id)} disabled={!direct}
            style={{ width:'100%', display:'flex', alignItems:'center', gap:8, padding:'11px 0',
              paddingLeft: Math.min(p.depth - 1, 4) * 18, background:'none', border:'none',
              borderTop: i === 0 ? 'none' : `1px solid ${BORDER}`, cursor: direct ? 'pointer' : 'default', textAlign:'left' }}>
            {!direct && <span style={{ color:TEXT_MUTED, fontSize:13 }}>└</span>}
            <span style={{ fontSize:14, fontWeight:600, color:TEXT_MAIN }}>{p.name || '未命名'}</span>
            <span style={{ fontSize:12, color:TEXT_MUTED, flex:1, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {direct ? '你推薦的' : `${nameOf[p.referrer_id] || ''}推薦的`}
            </span>
            <span style={{ fontSize:12, color:TEXT_SECONDARY, whiteSpace:'nowrap', fontVariantNumeric:'tabular-nums' }}>本週打卡 {weekDaysOf[p.id] || 0}/7</span>
          </button>
        )
      })}
      <div style={{ fontSize:11, color:TEXT_MUTED, marginTop:8 }}>不是你推薦的人，只看得到本週打卡，看不到業績。</div>
    </div>
  )
}

// 每日任務的完成狀態；「每日 3-1-2」做滿或有推進都算，sub 寫是哪一種
function withTaskState(map) {
  const m = map || {}
  return DAILY_TASKS.map(t => {
    if (t.key === 'daily_3_contacts') { const st = task312State(m); return { ...t, is_done: st.done, sub: st.sub } }
    return { ...t, is_done: m[t.key] === true, sub: '' }
  })
}

export default function Partners() {
  const [user, setUser] = useState(null)
  const [partners, setPartners] = useState([])
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  // 你推薦的／全部夥伴
  const [view, setView] = useState('mine')
  const [tree, setTree] = useState([])
  const [treeWeek, setTreeWeek] = useState({})

  // 公告
  const [announcements, setAnnouncements] = useState([])
  const [showAnnForm, setShowAnnForm] = useState(false)
  const [annTitle, setAnnTitle] = useState('')
  const [annContent, setAnnContent] = useState('')
  const [annPinned, setAnnPinned] = useState(false)
  const [annSaving, setAnnSaving] = useState(false)

  // 側邊面板（手機滑出覆蓋層／桌面常駐右側欄，共用同一份狀態）
  const [selectedPartner, setSelectedPartner] = useState(null)
  const [panelDetail, setPanelDetail] = useState(null)
  const [panelLoading, setPanelLoading] = useState(false)

  // 打卡明細 popup
  const [dayDetail, setDayDetail] = useState(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user))
  }, [])

  useEffect(() => {
    if (user) {
      fetchPartners(); fetchAnnouncements()
      supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true))
    }
  }, [user])

  async function fetchAnnouncements() {
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(10)
    setAnnouncements(data || [])
  }

  async function postAnnouncement() {
    if (!annTitle.trim() || !annContent.trim()) return
    setAnnSaving(true)
    await supabase.from('announcements').insert({
      author_id: user.id,
      title: annTitle.trim(),
      content: annContent.trim(),
      is_pinned: annPinned,
    })
    setAnnTitle(''); setAnnContent(''); setAnnPinned(false)
    setShowAnnForm(false); setAnnSaving(false)
    fetchAnnouncements()
  }

  async function deleteAnnouncement(a) {
    if (!(await askConfirm({ title:`刪除公告「${a.title || ''}」？`, message:'團隊每個人都看不到這則公告了。刪除後 8 秒內可以按「復原」。', okText:'刪除', danger:true }))) return
    undoableDelete({
      label: a.title || '公告',
      hide: () => setAnnouncements(as => as.filter(x => x.id !== a.id)),
      undo: () => fetchAnnouncements(),
      commit: async () => {
        const res = await supabase.from('announcements').delete().eq('id', a.id)
        fetchAnnouncements()
        return res
      },
    })
  }

  async function fetchPartners() {
    setLoading(true)
    // 別人的帳號資料讀不到了，改用專用查詢：只回名字、加入日、推薦人、他推薦了幾位
    const { data: treeRows } = await supabase.rpc('get_partner_tree')
    const allRows = treeRows || []
    setTree(allRows)
    const partnerUsers = allRows.filter(p => p.depth === 1)

    if (partnerUsers && partnerUsers.length > 0) {
      const now = new Date()
      const monthStart = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`
      const weekMonday = getWeekStart()
      const todayStr = todayTW()

      const enriched = await Promise.all(partnerUsers.map(async p => {
        // BV / IBV
        const { data: bvData } = await supabase.rpc('get_partner_monthly_bv', {
          partner_id: p.id, month_start: monthStart,
        })
        const bv = bvData?.[0]?.bv || 0
        const ibv = bvData?.[0]?.ibv || 0

        // 本週打卡天數（直接查 daily_checkins，不用 RPC）
        const { data: weekRows } = await supabase
          .from('daily_checkins')
          .select('date, is_done')
          .eq('user_id', p.id)
          .gte('date', weekMonday)
          .lte('date', todayStr)

        // 每天統計有幾項 is_done=true，>=1 就算那天有打卡
        const dayMap = {}
        ;(weekRows || []).forEach(r => {
          if (!dayMap[r.date]) dayMap[r.date] = 0
          if (r.is_done) dayMap[r.date]++
        })
        const weekDays = Object.values(dayMap).filter(count => count >= 1).length

        // 最近一次有打卡的日期（用來判斷「幾天沒動」）
        const { data: lastRows } = await supabase
          .from('daily_checkins').select('date').eq('user_id', p.id).eq('is_done', true)
          .order('date', { ascending: false }).limit(1)
        const lastCheckin = lastRows && lastRows[0] ? lastRows[0].date : null

        const bvRate = Math.min(100, Math.round((bv / 1500) * 100))
        const ibvRate = Math.min(100, Math.round((ibv / 300) * 100))
        // 活躍判定：BV 達 30% 或本週打卡 >= 3 天
        const isActive = bvRate >= 30 || weekDays >= 3

        return { ...p, bv, ibv, bvRate, ibvRate, weekDays, referredCount: p.referred_count || 0, isActive, lastCheckin }
      }))
      setPartners(enriched)
    } else {
      setPartners([])
    }

    // 全部夥伴的本週打卡（推薦關係裡的人才讀得到）
    if (allRows.length > 0) {
      const { data: wk } = await supabase.from('daily_checkins').select('user_id,date,is_done')
        .in('user_id', allRows.map(p => p.id)).gte('date', getWeekStart()).lte('date', todayTW()).eq('is_done', true)
      const days = {}
      ;(wk || []).forEach(r => { (days[r.user_id] = days[r.user_id] || new Set()).add(r.date) })
      const out = {}
      Object.keys(days).forEach(k => { out[k] = days[k].size })
      setTreeWeek(out)
    } else setTreeWeek({})

    const { data: pendingData } = await supabase.rpc('get_pending_partners')
    setPending(pendingData || [])
    setLoading(false)
  }

  async function confirmPartner(partnerId) {
    await supabase.rpc('confirm_partner', { p_id: partnerId })
    fetchPartners()
  }

  async function openPanel(p) {
    setSelectedPartner(p)
    setPanelDetail(null)
    setDayDetail(null)
    setPanelLoading(true)

    const now = new Date()
    const monthStart = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`
    const todayStr = todayTW()

    // 本月所有打卡明細
    const { data: checkinRows } = await supabase.rpc('get_partner_daily_checkins', {
      partner_id: p.id,
      month_start: monthStart,
    })

    // 今日打卡明細（從 checkinRows 裡取今天的）
    const todayMap = {}
    ;(checkinRows || []).filter(r => r.checkin_date === todayStr).forEach(r => { todayMap[r.task_key] = r.is_done === true })
    const todayTasks = withTaskState(todayMap)
    const todayDoneCount = todayTasks.filter(t => t.is_done).length

    // 這週的行動數字（只有推薦人拿得到，而且只有數字）
    const weekStart = getWeekStart()
    const { data: statRows } = await supabase.rpc('get_partner_week_stats', { partner_id: p.id, week_start: weekStart })
    const { data: jarRows } = await supabase.rpc('get_partner_jar', { partner_id: p.id })

    // BV/IBV
    const { data: txData } = await supabase.rpc('get_partner_monthly_bv', {
      partner_id: p.id, month_start: monthStart,
    })

    // 打卡資料整理成 map
    const checkinMap = {}
    ;(checkinRows || []).forEach(r => {
      if (!checkinMap[r.checkin_date]) checkinMap[r.checkin_date] = {}
      checkinMap[r.checkin_date][r.task_key] = r.is_done
    })

    // 產生本月日曆格子
    const year = now.getFullYear()
    const month = now.getMonth()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const calDays = []
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
      const dayTasks = checkinMap[dateStr] || {}
      const doneCount = withTaskState(dayTasks).filter(t => t.is_done).length
      let status = 'none'
      if (dateStr > todayStr) status = 'future'
      else if (doneCount === 0) status = 'none'
      else if (doneCount >= DAILY_TASKS.length) status = 'full'
      else status = 'partial'
      calDays.push({ dateStr, d, doneCount, status, dayTasks })
    }

    const firstDow = new Date(year, month, 1).getDay()

    setPanelDetail({
      checkinMap, calDays, firstDow,
      weekStart, weekStats: (statRows && statRows[0]) || null, jar: (jarRows && jarRows[0]) || null,
      bv: txData?.[0]?.bv || 0,
      ibv: txData?.[0]?.ibv || 0,
      todayTasks,
      todayDoneCount,
    })
    setPanelLoading(false)
  }

  function closePanel() {
    // 三個一起清掉：只清 selectedPartner 的話，面板還會拿舊資料去畫、找不到夥伴就整頁變白
    setSelectedPartner(null)
    setPanelDetail(null)
    setDayDetail(null)
  }

  function handleDayClick(day) {
    if (day.status === 'future' || day.status === 'none') return
    const tasks = withTaskState(day.dayTasks)
    setDayDetail({ date: day.dateStr, d: day.d, tasks })
  }

  const DAYS_ZH = ['日','一','二','三','四','五','六']

  // 本週進度條顏色
  function weekBarColor(days) {
    if (days >= 5) return ACCENT_GREEN_TEXT
    if (days >= 3) return ACCENT_YELLOW_TEXT
    return DANGER
  }

  // 面板內容（今日任務／這週／本月業績／打卡月曆）：手機滑出層跟桌面常駐欄共用同一份，不重複維護
  const panelBodyContent = panelLoading ? (
    <LoadingSpinner fullPage={false} />
  ) : panelDetail && selectedPartner && (
    <>
      <div className="pp-col">
      {/* 今日任務快照 */}
      <div style={{ background:ACCENT_GREEN_SOFT, borderRadius:14, padding:14 }}>
        <div style={{ display:'flex', alignItems:'center',
          justifyContent:'space-between', marginBottom:8 }}>
          <p style={{ fontSize:13, fontWeight:600, color:ACCENT_GREEN_TEXT, margin:0, display:'flex', alignItems:'center', gap:5 }}>
            <IconCheck size={14} stroke={2.4} /> 今日任務
          </p>
          <span style={{ fontSize:13, fontWeight:600, color:ACCENT_GREEN_TEXT }}>
            {panelDetail.todayDoneCount} / {DAILY_TASKS.length}
          </span>
        </div>
        <div style={{ display:'flex', gap:5, flexWrap:'wrap' }}>
          {panelDetail.todayTasks.map(t => (
            <div key={t.key}
              title={t.label}
              style={{
                padding:'3px 8px', borderRadius:99, fontSize:11, fontWeight:600,
                background: t.is_done ? ACCENT_GREEN : BORDER,
                color: t.is_done ? '#fff' : TEXT_MUTED,
              }}>
              {t.label}
            </div>
          ))}
        </div>
        {panelDetail.todayDoneCount === 0 && (
          <p style={{ fontSize:12, color:TEXT_SECONDARY, margin:'8px 0 0' }}>
            今天還沒有任何打卡記錄
          </p>
        )}
      </div>

      {/* 這週的行動數字 */}
      <WeekStatsCard s={panelDetail.weekStats} weekStart={panelDetail.weekStart} jar={panelDetail.jar} />

      </div>
      <div className="pp-col">
      {/* 本月業績：數字、目標、達成率放在同一張（原本分成本月數據、本月達成率兩張，同樣的 BV、IBV 寫兩次） */}
      <div style={{ background:SUBCARD_BG, borderRadius:14, padding:14 }}>
        <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:'0 0 10px' }}>
          本月業績
        </p>
        {[
          { label:'BV', now:panelDetail.bv, goal:1500, value:selectedPartner.bvRate, color:ACCENT_YELLOW_TEXT },
          { label:'IBV', now:panelDetail.ibv, goal:300, value:selectedPartner.ibvRate, color:PRIMARY },
          { label:'本週打卡', now:selectedPartner.weekDays, goal:7, unit:' 天',
            value: Math.round((selectedPartner.weekDays / 7) * 100),
            color: weekBarColor(selectedPartner.weekDays) },
        ].map(m => (
          <div key={m.label} style={{ marginBottom:10 }}>
            <div style={{ display:'flex', alignItems:'baseline', gap:8, marginBottom:4 }}>
              <span style={{ fontSize:12, color:TEXT_SECONDARY, width:56, flexShrink:0 }}>{m.label}</span>
              <span style={{ fontSize:15, fontWeight:600, color:m.color }}>{m.now}</span>
              <span style={{ fontSize:12, color:TEXT_MUTED }}>／ {m.goal}{m.unit||''}</span>
              <span style={{ fontSize:12, fontWeight:600, color:m.color, marginLeft:'auto' }}>{m.value}%</span>
            </div>
            <div style={{ height:6, background:BORDER, borderRadius:99 }}>
              <div style={{ height:'100%', width:`${Math.min(100, m.value)}%`,
                background:m.color, borderRadius:99, transition:'width 0.5s ease' }} />
            </div>
          </div>
        ))}
      </div>

      {/* 每日打卡月曆 */}
      <div style={{ background:SUBCARD_BG, borderRadius:14, padding:14 }}>
        <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:'0 0 2px' }}>
          本月每日打卡
        </p>
        <p style={{ fontSize:11, color:TEXT_MUTED, margin:'0 0 10px' }}>
          點格子可查看當天完成項目
        </p>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)',
          gap:3, marginBottom:4 }}>
          {DAYS_ZH.map(d => (
            <div key={d} style={{ textAlign:'center', fontSize:11,
              color:TEXT_MUTED, fontWeight:600, padding:'2px 0' }}>{d}</div>
          ))}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:3 }}>
          {Array.from({ length: panelDetail.firstDow }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {panelDetail.calDays.map(day => {
            const bg =
              day.status === 'full'    ? ACCENT_GREEN :
              day.status === 'partial' ? ACCENT_YELLOW :
              day.status === 'future'  ? 'transparent' : BORDER
            const color =
              day.status === 'full' ? '#fff' : day.status === 'partial' ? '#5B3200' : TEXT_MUTED
            const isToday = day.dateStr === todayTW()
            const clickable = day.status === 'full' || day.status === 'partial'
            return (
              <div key={day.dateStr}
                onClick={() => clickable && handleDayClick(day)}
                style={{ height:38, borderRadius:8, background:bg,
                  border: isToday ? `2px solid ${PRIMARY}` : '2px solid transparent',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  cursor: clickable ? 'pointer' : 'default',
                  fontSize:11, fontWeight:600, color,
                }}>
                {day.d}
              </div>
            )
          })}
        </div>
        <div style={{ display:'flex', gap:12, marginTop:10, flexWrap:'wrap' }}>
          {[
            { color:ACCENT_GREEN, label:'全部打勾' },
            { color:ACCENT_YELLOW, label:'做了一部分' },
            { color:BORDER, label:'還沒做' },
          ].map(l => (
            <div key={l.label} style={{ display:'flex', alignItems:'center', gap:4 }}>
              <div style={{ width:10, height:10, borderRadius:3, background:l.color }} />
              <span style={{ fontSize:11, color:TEXT_SECONDARY }}>{l.label}</span>
            </div>
          ))}
        </div>
      </div>
      </div>
    </>
  )

  return (
    <div style={{ background:'var(--page)',minHeight:'100vh', paddingBottom:80 }}>
      <style>{`
        .dash-container { max-width: 430px; margin: 0 auto; }
        @media (min-width: 1024px) {
          .dash-container { max-width: 720px; }
        }
        .partners-panel-col { display: none; }
        .pp-grid, .pp-col { display: flex; flex-direction: column; gap: 12px; }
        @media (min-width: 1280px) {
          .pp-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); align-items: start; gap: 12px; }
        }
        @media (min-width: 1024px) {
          .partners-body {
            display: flex;
            align-items: flex-start;
            gap: 16px;
            max-width: 1400px;
            margin: 0 auto;
            padding: 16px 32px;
            box-sizing: border-box;
          }
          .partners-list-col {
            width: 420px;
            flex-shrink: 0;
          }
          .partners-panel-col {
            display: block;
            flex: 1;
            min-width: 0;
            background: var(--card);
            border: 1px solid ${BORDER};
            border-radius: 16px;
            overflow: hidden auto;
            position: sticky;
            top: 16px;
            max-height: calc(100vh - 32px);
          }
          .partners-hero-inner { max-width: 1400px !important; margin: 0 auto !important; padding: 0 48px !important; box-sizing: border-box; }
          .partners-mobile-overlay { display: none !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ background:'var(--hero)',
        padding:'52px 0 20px' }}>
        <div className="dash-container partners-hero-inner" style={{ padding:'0 20px' }}>
          <h1 style={{ fontSize:20, fontWeight:600, color:'#fff', margin:0 }}>我的夥伴</h1>
          <p style={{ fontSize:13, color:'rgba(255,255,255,0.75)', margin:'4px 0 0' }}>
            {view === 'all' ? `全部夥伴 ${tree.length} 位` : `你推薦的 ${partners.length} 位`}
          </p>
        </div>
      </div>

      <div className="partners-body">
        <div className="partners-list-col dash-container" style={{ padding:'12px 16px', display:'flex', flexDirection:'column', gap:12 }}>

          {partners.length > 0 && (
            <div style={{ display:'flex', gap:6 }}>
              {[['mine','你推薦的'],['all','全部夥伴']].map(([k, label]) => (
                <button key={k} onClick={() => setView(k)}
                  style={{ padding:'7px 14px', borderRadius:999, fontSize:13, cursor:'pointer',
                    border:`1px solid ${view === k ? PRIMARY : 'var(--border2)'}`,
                    background: view === k ? PRIMARY : 'var(--card)', color: view === k ? '#fff' : TEXT_SECONDARY,
                    fontWeight: view === k ? 600 : 400 }}>{label}</button>
              ))}
            </div>
          )}

          {view === 'all' && partners.length > 0 ? (
            <AllPartners tree={tree} weekDaysOf={treeWeek}
              onOpenDirect={id => { const p = partners.find(x => x.id === id); if (p) openPanel(p) }} />
          ) : (<>

          {partners.length > 0 && <CareBoard partners={partners} onOpen={openPanel} />}

          {/* 公告板 */}
          <div style={{ background:'var(--card)', borderRadius:18, padding:14, border:`1px solid ${BORDER}` }}>
            <div style={{ display:'flex', alignItems:'center',
              justifyContent:'space-between', marginBottom:10 }}>
              <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                <IconSpeakerphone size={16} stroke={1.9} color={PRIMARY} />
                <span style={{ fontSize:14, fontWeight:600, color:TEXT_MAIN }}>團隊公告</span>
              </div>
              {isAdmin && (
                <button onClick={() => setShowAnnForm(!showAnnForm)}
                  style={{ padding:'5px 12px', borderRadius:10, border:'none',
                    background:PRIMARY, color:'#fff', fontWeight:600,
                    fontSize:12, cursor:'pointer' }}>
                  {showAnnForm ? '取消' : '+ 發公告'}
                </button>
              )}
            </div>

            {isAdmin && showAnnForm && (
              <div style={{ background:PRIMARY_SOFT, borderRadius:12, padding:12,
                marginBottom:10, display:'flex', flexDirection:'column', gap:8 }}>
                <input value={annTitle} onChange={e => setAnnTitle(e.target.value)}
                  placeholder="公告標題"
                  style={{ padding:'8px 10px', borderRadius:10, border:`1px solid ${BORDER}`,
                    fontSize:14, outline:'none', width:'100%', boxSizing:'border-box' }} />
                <textarea value={annContent} onChange={e => setAnnContent(e.target.value)}
                  placeholder="公告內容…" rows={3}
                  style={{ padding:'8px 10px', borderRadius:10, border:`1px solid ${BORDER}`,
                    fontSize:14, outline:'none', width:'100%', boxSizing:'border-box',
                    resize:'none', fontFamily:'inherit' }} />
                <label style={{ display:'flex', alignItems:'center', gap:6,
                  fontSize:13, color:TEXT_MAIN, cursor:'pointer' }}>
                  <input type="checkbox" checked={annPinned}
                    onChange={e => setAnnPinned(e.target.checked)} />
                  置頂
                </label>
                <button onClick={postAnnouncement} disabled={annSaving}
                  style={{ padding:'8px', borderRadius:10, border:'none',
                    background:PRIMARY, color:'#fff', fontWeight:600,
                    fontSize:13, cursor:'pointer' }}>
                  {annSaving ? '發布中…' : '發布'}
                </button>
              </div>
            )}

            {announcements.length === 0 ? (
              <p style={{ fontSize:13, color:TEXT_MUTED, textAlign:'center',
                padding:'12px 0', margin:0 }}>尚無公告</p>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {announcements.map(a => (
                  <div key={a.id} style={{ background: a.is_pinned ? ACCENT_YELLOW_SOFT : SUBCARD_BG,
                    borderRadius:12, padding:'10px 12px' }}>
                    <div style={{ display:'flex', alignItems:'flex-start',
                      justifyContent:'space-between', gap:8 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:'flex', alignItems:'center', gap:4, marginBottom:3 }}>
                          {a.is_pinned && (
                            <span style={{ fontSize:11, background:ACCENT_YELLOW, color:'#5B3200',
                              padding:'1px 5px', borderRadius:99, fontWeight:600 }}>置頂</span>
                          )}
                          <span style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN }}>{a.title}</span>
                        </div>
                        <p style={{ fontSize:12, color:TEXT_SECONDARY, margin:'0 0 3px', lineHeight:1.5 }}>
                          {a.content}
                        </p>
                        <p style={{ fontSize:11, color:TEXT_MUTED, margin:0 }}>
                          {new Date(a.created_at).toLocaleDateString('zh-TW',
                            { timeZone:'Asia/Taipei', month:'numeric', day:'numeric' })}
                        </p>
                      </div>
                      {isAdmin && (
                        <button onClick={() => deleteAnnouncement(a)} aria-label="刪除公告"
                          style={{ background:'none', border:'none', color:DANGER,
                            cursor:'pointer', padding:0, display:'flex', flexShrink:0 }}><IconTrash size={17} stroke={1.8} /></button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 夥伴列表 */}
          {loading ? (
            <LoadingSpinner fullPage={false} />
          ) : partners.length === 0 && pending.length === 0 ? (
            <div style={{ textAlign:'center', padding:60, color:TEXT_MUTED }}>
              <div style={{ display:'flex',justifyContent:'center',marginBottom:12 }}><IconUsersGroup size={36} stroke={1.5} /></div>
              <p style={{ fontSize:15 }}>還沒有你推薦的夥伴，請夥伴註冊時填你的 Email</p>
            </div>
          ) : (
            <>
              {partners.map(p => {
                const isSelected = selectedPartner?.id === p.id
                return (
                <div key={p.id} onClick={() => openPanel(p)}
                  style={{ background:'var(--card)', borderRadius:18, padding:14,
                    border: isSelected ? `2px solid ${PRIMARY}` : `1px solid ${BORDER}`,
                    boxShadow: isSelected ? '0 0 0 3px var(--primary-soft)' : 'none', cursor:'pointer' }}>

                  {/* 名字列 */}
                  <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
                    <div style={{ width:44, height:44, borderRadius:'50%',
                      background:avatarBg(p.name||'?'),
                      display:'flex', alignItems:'center', justifyContent:'center',
                      color:'#fff', fontWeight:600, fontSize:17, flexShrink:0 }}>
                      {(p.name||'?')[0]}
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                        <span style={{ fontSize:15, fontWeight:600, color:TEXT_MAIN }}>
                          {p.name||'未命名'}
                        </span>
                        <span style={{ fontSize:11, fontWeight:600, padding:'2px 7px',
                          borderRadius:99,
                          background:p.isActive?ACCENT_GREEN_SOFT:ACCENT_YELLOW_SOFT,
                          color:p.isActive?ACCENT_GREEN_TEXT:ACCENT_YELLOW_TEXT }}>
                          {p.isActive?'活躍':'待關注'}
                        </span>
                      </div>
                      <p style={{ fontSize:12, color:TEXT_MUTED, margin:'2px 0 0' }}>
                        加入 {formatDate(p.created_at)} · 他推薦了 {p.referredCount} 位
                      </p>
                    </div>
                    <IconChevronRight size={18} stroke={1.9} color={TEXT_MUTED} />
                  </div>

                  {/* BV / IBV */}
                  <div style={{ display:'flex', gap:8, marginBottom:10 }}>
                    {[
                      { label:'BV達成', value:p.bvRate, color:ACCENT_YELLOW_TEXT, bg:ACCENT_YELLOW_SOFT },
                      { label:'IBV達成', value:p.ibvRate, color:PRIMARY, bg:PRIMARY_SOFT },
                    ].map(m => (
                      <div key={m.label} style={{ flex:1, background:m.bg,
                        borderRadius:12, padding:'8px', textAlign:'center' }}>
                        <p style={{ fontSize:11, color:m.color, margin:'0 0 4px', fontWeight:600 }}>
                          {m.label}
                        </p>
                        <p style={{ fontSize:16, fontWeight:600, color:m.color, margin:0 }}>
                          {m.value}%
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* 本週打卡進度條 */}
                  <div style={{ background:SUBCARD_BG, borderRadius:12, padding:'8px 10px' }}>
                    <div style={{ display:'flex', justifyContent:'space-between',
                      alignItems:'center', marginBottom:5 }}>
                      <span style={{ fontSize:11, color:TEXT_MUTED, fontWeight:600 }}>本週打卡</span>
                      <span style={{ fontSize:12, fontWeight:600,
                        color: weekBarColor(p.weekDays) }}>
                        {p.weekDays} / 7 天
                      </span>
                    </div>
                    <div style={{ height:5, background:BORDER, borderRadius:99 }}>
                      <div style={{
                        height:'100%',
                        width:`${Math.round((p.weekDays / 7) * 100)}%`,
                        background: weekBarColor(p.weekDays),
                        borderRadius:99,
                        transition:'width 0.5s ease',
                      }} />
                    </div>
                  </div>
                </div>
                )
              })}

              {pending.length > 0 && (
                <div style={{ background:ACCENT_YELLOW_SOFT, borderRadius:18, padding:14 }}>
                  <p style={{ fontSize:13, fontWeight:600, color:ACCENT_YELLOW_TEXT, margin:'0 0 10px' }}>
                    待確認串聯
                  </p>
                  {pending.map(p => (
                    <div key={p.id} style={{ display:'flex', alignItems:'center',
                      justifyContent:'space-between', padding:'8px 0',
                      borderBottom:'1px solid var(--yellow-border)' }}>
                      <div>
                        <p style={{ fontSize:14, color:TEXT_MAIN, margin:0, fontWeight:600 }}>
                          {p.name || '未命名'}
                        </p>
                        <p style={{ fontSize:12, color:TEXT_MUTED, margin:'2px 0 0' }}>
                          填了你的 email 申請加入
                        </p>
                      </div>
                      <button onClick={() => confirmPartner(p.id)}
                        style={{ padding:'7px 14px', borderRadius:10, border:'none',
                          background:ACCENT_YELLOW, color:'#5B3200', fontWeight:600,
                          fontSize:13, cursor:'pointer' }}>確認</button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          </>)}
        </div>

        {/* 桌面版右側常駐面板（CSS 控制只在 ≥1024px 顯示） */}
        <div className="partners-panel-col">
          {selectedPartner ? (
            <div>
              <div style={{ background:`linear-gradient(135deg,${avatarBg(selectedPartner.name)},${avatarBg(selectedPartner.name)}bb)`,
                padding:'20px 20px', display:'flex', alignItems:'center', gap:14 }}>
                <div style={{ width:52, height:52, borderRadius:'50%',
                  background:'rgba(255,255,255,0.3)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  color:'#fff', fontWeight:600, fontSize:22, flexShrink:0 }}>
                  {(selectedPartner.name||'?')[0]}
                </div>
                <div style={{ flex:1 }}>
                  <p style={{ fontSize:17, fontWeight:600, color:'#fff', margin:0 }}>
                    {selectedPartner.name||'未命名'}
                  </p>
                  <p style={{ fontSize:12, color:'rgba(255,255,255,0.8)', margin:'2px 0 0' }}>
                    加入 {formatDate(selectedPartner.created_at)}
                  </p>
                </div>
                <button onClick={closePanel}
                  style={{ background:'rgba(255,255,255,0.25)', border:'none', color:'#fff',
                    borderRadius:99, width:30, height:30, cursor:'pointer',
                    display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <IconX size={16} stroke={2} />
                </button>
              </div>
              <div className="pp-grid" style={{ padding:16 }}>
                {panelBodyContent}
              </div>
            </div>
          ) : (
            <div style={{ padding:'72px 24px', display:'flex', flexDirection:'column', alignItems:'center', textAlign:'center', gap:10 }}>
              <span style={{ width:56, height:56, borderRadius:18, background:PRIMARY_SOFT, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <IconUsersGroup size={28} stroke={1.7} color={PRIMARY} />
              </span>
              <p style={{ fontSize:15, fontWeight:600, color:TEXT_MAIN, margin:'6px 0 0' }}>點左邊任何一位夥伴</p>
              <p style={{ fontSize:13, color:TEXT_SECONDARY, margin:0, lineHeight:1.6, maxWidth:320 }}>
                這裡會顯示他今天、這週和這個月的進度。只看得到數字，看不到他名單上的人。
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 手機版滑出面板（桌面隱藏，改用上面的常駐右側欄） */}
      {selectedPartner && (
        <div className="partners-mobile-overlay">
          <div onClick={closePanel}
            style={{ position:'fixed', inset:0, background:'var(--overlay)', zIndex:100 }} />
          <div style={{ position:'fixed', top:0, right:0, bottom:0, width:'90%',
            maxWidth:400, background:'var(--card)', zIndex:101,
            display:'flex', flexDirection:'column',
            boxShadow:'-4px 0 20px rgba(19,42,77,0.15)',
            animation:'slideIn 0.25s ease' }}>

            {/* 面板 Header */}
            <div style={{ background:`linear-gradient(135deg,${avatarBg(selectedPartner.name)},${avatarBg(selectedPartner.name)}bb)`,
              padding:'48px 16px 20px', flexShrink:0 }}>
              <button onClick={closePanel}
                style={{ position:'absolute', top:52, left:16,
                  background:'rgba(255,255,255,0.25)', border:'none', color:'#fff',
                  borderRadius:99, width:32, height:32, cursor:'pointer', fontSize:16,
                  display:'flex', alignItems:'center', justifyContent:'center' }}>‹</button>
              <div style={{ display:'flex', alignItems:'center', gap:12, paddingLeft:40 }}>
                <div style={{ width:52, height:52, borderRadius:'50%',
                  background:'rgba(255,255,255,0.3)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  color:'#fff', fontWeight:600, fontSize:22 }}>
                  {(selectedPartner.name||'?')[0]}
                </div>
                <div>
                  <p style={{ fontSize:17, fontWeight:600, color:'#fff', margin:0 }}>
                    {selectedPartner.name||'未命名'}
                  </p>
                  <p style={{ fontSize:12, color:'rgba(255,255,255,0.8)', margin:'2px 0 0' }}>
                    加入 {formatDate(selectedPartner.created_at)}
                  </p>
                </div>
              </div>
            </div>

            {/* 面板內容 */}
            <div style={{ flex:1, overflowY:'auto', padding:16,
              display:'flex', flexDirection:'column', gap:12 }}>
              {panelBodyContent}
            </div>
          </div>
        </div>
      )}

      {/* 當天任務明細 popup（手機／桌面共用） */}
      {dayDetail && (
        <div style={{ position:'fixed', inset:0, zIndex:200,
          display:'flex', alignItems:'flex-end', justifyContent:'center' }}
          onClick={e => { if (e.target === e.currentTarget) setDayDetail(null) }}>
          <div style={{ background:'var(--card)', borderRadius:'20px 20px 0 0',
            padding:20, width:'100%', maxWidth:400,
            boxShadow:'0 -4px 20px rgba(19,42,77,0.15)',
            animation:'slideUp 0.2s ease' }}>
            <div style={{ display:'flex', justifyContent:'space-between',
              alignItems:'center', marginBottom:14 }}>
              <p style={{ fontSize:15, fontWeight:600, color:TEXT_MAIN, margin:0 }}>
                {dayDetail.d} 日打卡明細
              </p>
              <CloseBtn onClick={() => setDayDetail(null)} />
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {dayDetail.tasks.map(t => (
                <div key={t.key} style={{ display:'flex', alignItems:'center', gap:10,
                  padding:'8px 10px', borderRadius:10,
                  background: t.is_done ? ACCENT_GREEN_SOFT : SUBCARD_BG }}>
                  {t.is_done
                    ? <IconCheck size={15} stroke={2.4} color={ACCENT_GREEN_TEXT} />
                    : <IconCalendar size={15} stroke={1.9} color={TEXT_MUTED} />}
                  <span style={{ fontSize:14,
                    color: t.is_done ? ACCENT_GREEN_TEXT : TEXT_MUTED,
                    fontWeight: t.is_done ? 600 : 400 }}>
                    {t.label}
                  </span>
                  {t.sub && <span style={{ fontSize:12, color:ACCENT_GREEN_TEXT, marginLeft:'auto' }}>{t.sub}</span>}
                </div>
              ))}
            </div>
            <div style={{ marginTop:12, padding:'8px 10px', borderRadius:10,
              background:SUBCARD_BG, textAlign:'center' }}>
              <span style={{ fontSize:13, color:TEXT_SECONDARY, fontWeight:600 }}>
                完成 {dayDetail.tasks.filter(t => t.is_done).length} / {dayDetail.tasks.length} 項
              </span>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
