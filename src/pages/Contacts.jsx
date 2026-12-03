import { actionLabel } from './contactQuick'
import { useState, useEffect, useRef } from 'react'
import { askConfirm } from './confirmDialog'
import { undoableDelete } from './undoDelete'
import { mergeAddedDates, addedDay } from './addedDate'
import { supabase } from '../supabase'
import { useAutoRefresh } from '../lib/autoRefresh'
import { matchRecord, snippet, CONTACT_FIELDS } from '../lib/searchText'
import { ArchivedHint } from './archivedHint'
import { useNavigate } from 'react-router-dom'
import {
  IconSearch, IconPlus, IconDownload, IconFileTypeCsv, IconFolder,
  IconPin, IconArchive, IconRefresh, IconUsers, IconX, IconTrash, IconFlask, IconDotsVertical } from '@tabler/icons-react'
import ContactPanel from './ContactPanel'
import { Top10Strip } from './top10'
import { JarCard } from './jar'
import { shakeJar } from './jarData'
import LoadingSpinner from './LoadingSpinner'
import { RELATIONSHIP_STAGES } from './followUp'

// 設計系統色碼：統一從共用檔案 import
import {
  PRIMARY, PRIMARY_SOFT, TEXT_MAIN, TEXT_MUTED, TEXT_SECONDARY,
  ACCENT_GREEN, ACCENT_GREEN_SOFT, ACCENT_GREEN_TEXT, DANGER, DANGER_SOFT,
  BORDER, SUBCARD_BG, RADIUS, getEggColor, getEggBg, avatarBg, PAGE_BG, ACCENT_YELLOW_TEXT } from './designTokens'

function today() { return new Date().toISOString().split('T')[0] }

// 依消費狀況分組用的固定順序，「未分類」排最前面方便提醒自己去標注
const STAGE_GROUPS = ['未分類', ...RELATIONSHIP_STAGES]

// ── 排序/篩選狀態持久化（同分頁內：離開聯絡人詳情頁再回來，排序方式/方向/蛋型篩選會保留）──
function getStoredSortBy() {
  try { return sessionStorage.getItem('contacts_sortBy') || 'due' } catch { return 'due' }
}
function getStoredSortDir() {
  try { return sessionStorage.getItem('contacts_sortDir') || 'desc' } catch { return 'desc' }
}
function getStoredEggFilter() {
  try { return sessionStorage.getItem('contacts_eggFilter') || '全部' } catch { return '全部' }
}

// 判斷目前是否為桌面寬度（≥1024px）：桌面點列表 → 右側面板顯示；手機點列表 → 照舊跳轉整頁
function isDesktopViewport() {
  try { return window.matchMedia('(min-width: 1024px)').matches } catch { return false }
}

function Avatar({ name, size=40, grade=null }) {
  return (
    <div style={{ width:size,height:size,borderRadius:RADIUS.circle,background:avatarBg(name||''),
      display:'flex',alignItems:'center',justifyContent:'center',position:'relative',
      color:'#fff',fontWeight:600,fontSize:size*0.4,flexShrink:0 }}>
      {name?name[0]:'?'}
      <GradeBadge grade={grade} />
    </div>
  )
}

// ── CSV 工具：統一從共用檔案 import ──────────────────
import { detachMeetingsBeforeDelete } from './meetings'
import { gradeOf, needsSorting, GRADE_ORDER, SORT_GOAL } from '../lib/grade'
import { GradeBadge, GradeInfoSheet, SortThirtySheet } from './gradeUi'
import { parseCSV, parseDate, parseBirthday } from './csvUtils'

const CONTACTS_TEMPLATE = `name,occupation,egg_type,need_level,action_type,birthday,next_contact_date
王小明,上班族,茶葉蛋,大三,直接法,06-15,2025-07-01
李美玲,老師,荷包蛋,大二,軟性活動,03-22,
張大偉,自營業,生雞蛋,大一,輕鬆互動,,`

const EGG_VALID = ['茶葉蛋','荷包蛋','生雞蛋','']
const NEED_VALID = ['大一','大二','大三','大四','']
// ─────────────────────────────────────────────────────

// 篩選：分級（App 自動算）放前面，蛋蛋和顧客照舊
const EGG_FILTERS = ['全部','A','B','C','D','還沒分','茶葉蛋','荷包蛋','生雞蛋','顧客']
const FILTER_LABEL = { A: 'A 先跟進' }

export default function Contacts() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [contacts, setContacts] = useState([])
  const [customerContactIds, setCustomerContactIds] = useState(() => new Set())
  const [search, setSearch] = useState('')
  const [eggFilter, setEggFilter] = useState(getStoredEggFilter)
  const [sortBy, setSortBy] = useState(getStoredSortBy) // default | name | last_contact | created | due
  const [sortDir, setSortDir] = useState(getStoredSortDir) // desc | asc
  const [realLastContact, setRealLastContact] = useState({}) // { contact_id: 'YYYY-MM-DD' }
  const [showArchived, setShowArchived] = useState(false)
  const [showMuted, setShowMuted] = useState(false) // 時機未到：預設隱藏，不佔主列表版面
  const [loading, setLoading] = useState(true)
  const loadedKey = useRef(null)
  const [, setRefreshing] = useState(false)
  function finishLoad(k) { loadedKey.current = k; setLoading(false); setRefreshing(false) }
  const [menuTarget, setMenuTarget] = useState(null)

  // 桌面版右側面板：選中的聯絡人 id（手機版不使用，點擊會直接跳轉整頁）
  // 桌機右側開著的人：記在這個分頁裡，去編輯完退回來時右邊照樣開著他
  const [selectedId, setSelectedIdRaw] = useState(() => { try { return sessionStorage.getItem('contacts_selectedId') || null } catch { return null } })
  function setSelectedId(v) {
    setSelectedIdRaw(v)
    try { if (v) sessionStorage.setItem('contacts_selectedId', v); else sessionStorage.removeItem('contacts_selectedId') } catch { /* 不能存就算了 */ }
  }

  // 哪些聯絡人目前有「進行中」的試用品（還沒設結果，或是「考慮中」）：列表小圖示用
  const [activeSampleContactIds, setActiveSampleContactIds] = useState(new Set())

  // CSV 匯入狀態
  const [showImport, setShowImport] = useState(false)
  const [showGradeInfo, setShowGradeInfo] = useState(false)
  const [showSort, setShowSort] = useState(false)
  const [importRows, setImportRows] = useState([])
  const [importErrors, setImportErrors] = useState([])
  const [importing, setImporting] = useState(false)
  const [importDone, setImportDone] = useState(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user))
  }, [])

  useEffect(() => { if (user) fetchContacts() }, [user, showArchived])
  // 手機記完，切回電腦畫面就安靜更新
  useAutoRefresh(() => { if (user) fetchContacts({ auto: true }) }, !!user)
  useEffect(() => { if (user && sortBy === 'last_contact') fetchRealLastContact() }, [user, sortBy])
  useEffect(() => { if (user) fetchActiveSamples() }, [user])

  // 排序/篩選變動時寫回 sessionStorage，離開頁面再回來會維持原設定
  useEffect(() => { try { sessionStorage.setItem('contacts_sortBy', sortBy) } catch {} }, [sortBy])
  useEffect(() => { try { sessionStorage.setItem('contacts_sortDir', sortDir) } catch {} }, [sortDir])
  useEffect(() => { try { sessionStorage.setItem('contacts_eggFilter', eggFilter) } catch {} }, [eggFilter])

  async function fetchContacts(opts) {
    // 第一次打開（或換成另一個清單）才轉圈；之後重新整理資料就安靜更新，頁面停在原本的位置
    const loadKey = String(showArchived)
    const firstLoad = loadedKey.current !== loadKey
    if (firstLoad) setLoading(true)
    else if (!opts?.auto) setRefreshing(true)
    let query = supabase
      .from('contacts')
      .select('id,name,occupation,egg_type,need_level,action_type,relationship_stage,referral_stage,is_muted,next_contact_date,last_contact_date,last_interacted_at,is_pinned,created_at,platform,platform_account,region,note,pain_point,asked_products')
      .eq('user_id', user.id)
      .eq('is_archived', showArchived)

    if (!showArchived) {
      query = query
        .order('is_pinned', { ascending: false })
        .order('name', { ascending: true })
    } else {
      query = query.order('name', { ascending: true })
    }

    const { data } = await query
    if (data) setContacts(await mergeAddedDates(supabase, user.id, data))
    const { data: custRows } = await supabase.from('customers')
      .select('contact_id').eq('user_id', user.id).eq('is_archived', false).not('contact_id', 'is', null)
    setCustomerContactIds(new Set((custRows || []).map(r => r.contact_id)))
    finishLoad(loadKey)
  }

  // 哪些聯絡人有「進行中」的試用品（result 是 null 或「考慮中」），列表小圖示用
  async function fetchActiveSamples() {
    const { data } = await supabase
      .from('sample_tracking').select('contact_id,result').eq('user_id', user.id)
    if (!data) return
    const ids = new Set(
      data.filter(s => !s.result || s.result === '考慮中').map(s => s.contact_id)
    )
    setActiveSampleContactIds(ids)
  }

  // 「最近互動」排序：直接查 contact_logs 表，取每位聯絡人最新一筆互動紀錄的日期
  async function fetchRealLastContact() {
    const { data } = await supabase
      .from('contact_logs')
      .select('contact_id,date')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
    if (!data) return
    const map = {}
    data.forEach(l => {
      if (l.contact_id && !map[l.contact_id]) map[l.contact_id] = l.date
    })
    setRealLastContact(map)
  }

  async function handlePin(c) {
    await supabase.from('contacts').update({ is_pinned: !c.is_pinned }).eq('id', c.id)
    setMenuTarget(null)
    fetchContacts()
  }

  async function handleArchive(c) {
    setMenuTarget(null)
    if (!(await askConfirm({ title:`封存「${c.name}」？`, message:'封存後可點「封存名單」查看與復原。', okText:'封存', danger:true }))) return
    await supabase.from('contacts').update({ is_archived: true }).eq('id', c.id)
    if (selectedId === c.id) setSelectedId(null)
    fetchContacts()
  }

  async function handleRestore(c) {
    setMenuTarget(null)
    if (!(await askConfirm({ title:`復原「${c.name}」？`, message:'將移回一般互動名單。', okText:'復原' }))) return
    await supabase.from('contacts').update({ is_archived: false }).eq('id', c.id)
    fetchContacts()
  }

  async function askDeletePermanent(c) {
    setMenuTarget(null)
    if (!(await askConfirm({ title:`永久刪除「${c.name}」？`, message:'會一併刪除他的互動紀錄與試用品追蹤。已經見過的「見面」紀錄會留在每日行動，名字會變成（已刪除的名單）。只是暫時不想看到他，建議用「封存」。刪除後 8 秒內可以按「復原」。', okText:'永久刪除', danger:true }))) return
    undoableDelete({
      label: c.name,
      hide: () => { setContacts(cs => cs.filter(x => x.id !== c.id)); if (selectedId === c.id) setSelectedId(null) },
      undo: () => fetchContacts(),
      commit: async () => {
        await detachMeetingsBeforeDelete(user.id, c.id)
        await supabase.from('contact_logs').delete().eq('contact_id', c.id)
        await supabase.from('sample_tracking').delete().eq('contact_id', c.id)
        const res = await supabase.from('contacts').delete().eq('id', c.id)
        fetchContacts()
        return res
      },
    })
  }

  function openContact(c) {
    if (showArchived) return
    if (isDesktopViewport()) {
      setSelectedId(c.id)
    } else {
      navigate(`/contacts/${c.id}`)
    }
  }

  // ── CSV 匯入邏輯 ──────────────────────────────────
  function handleFileChange(e) {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      const rawRows = parseCSV(ev.target.result).filter(r => r.name && r.name.trim())
      const errors = []

      // 解析並轉換每一行的日期欄位
      const rows = rawRows.map((r, i) => {
        const parsed = { ...r }

       // 解析 next_contact_date
const rawDate = r.next_contact_date || ''
if (rawDate) {
  const converted = parseDate(rawDate)
  // 無法解析就當空值，不報錯
  parsed.next_contact_date = converted || null
}

        // 解析 birthday
        const rawBday = r.birthday || ''
        if (rawBday) {
          const converted = parseBirthday(rawBday)
          if (!converted) {
            errors.push(`第${i+2}行「${r.name}」：無法識別生日「${rawBday}」，請改用 MM/DD 或 MM-DD`)
          } else {
            parsed.birthday = converted
          }
        }

        // 驗證蛋型
        if (r.egg_type && !EGG_VALID.includes(r.egg_type))
          errors.push(`第${i+2}行「${r.name}」：蛋型「${r.egg_type}」不正確（茶葉蛋/荷包蛋/生雞蛋）`)

        // 驗證需求度
        if (r.need_level && !NEED_VALID.includes(r.need_level))
          errors.push(`第${i+2}行「${r.name}」：需求度「${r.need_level}」不正確（大一/大二/大三/大四）`)

        return parsed
      })

      setImportRows(rows)
      setImportErrors(errors)
      setImportDone(null)
    }
    reader.readAsText(file, 'UTF-8')
    e.target.value = ''
  }

async function handleImport() {
    if (!importRows.length || importErrors.length) return
    setImporting(true)

    const { data: existing } = await supabase
      .from('contacts').select('name').eq('user_id', user.id)
    const existingNames = new Set((existing||[]).map(c => c.name))

    const toInsert = []
    let skip = 0
    importRows.forEach(r => {
      if (existingNames.has(r.name)) { skip++; return }
      toInsert.push({
        user_id: user.id,
        name: r.name,
        occupation: r.occupation || null,
        egg_type: r.egg_type || null,
        need_level: r.need_level || null,
        action_type: r.action_type || null,
        birthday: r.birthday || null,
        next_contact_date: r.next_contact_date || null,
        is_pinned: false,
        is_archived: false,
      })
    })

    console.log('準備插入筆數:', toInsert.length)
    console.log('第一筆資料:', JSON.stringify(toInsert[0]))

    if (toInsert.length > 0) {
      // 匯入的名單標成 source='import'，不算進今天／本週的「新名單」（那是記你今天新認識的人）。
      // 萬一資料庫不接受這個標記，退回原本的寫法，匯入照樣成功。
      let { error } = await supabase.from('contacts').insert(toInsert.map(r => ({ ...r, source: 'import' })))
      if (error) ({ error } = await supabase.from('contacts').insert(toInsert))
      if (error) console.log('insert error:', JSON.stringify(error))
    }

    setImporting(false)
    setImportDone({ success: toInsert.length, skip })
    fetchContacts()
    shakeJar() // 一次放進很多豆子：罐子搖一下，滿了就換大罐子
  }

  function downloadTemplate() {
    const blob = new Blob(['\uFEFF' + CONTACTS_TEMPLATE], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url
    a.download = '互動名單範本.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  function resetImport() {
    setImportRows([]); setImportErrors([]); setImportDone(null)
  }
  // ─────────────────────────────────────────────────

  // 搜尋：姓名、職業、社群帳號、地區、備註、痛點、詢問過的產品；大小寫、全形半形、臺／台、@ 都當成一樣
  // 不是靠名字找到的，名字下面多一行小字說明是哪裡符合
  const searchHits = new Map()
  // 熟悉度或需求度還沒選的人（先分好 30 位）
  const unsortedCount = showArchived ? 0 : contacts.filter(needsSorting).length
  const filtered = contacts.filter(c => {
    const matchEgg = eggFilter === '全部'
      || (eggFilter === '顧客' ? customerContactIds.has(c.id)
        : GRADE_ORDER.includes(eggFilter) ? gradeOf(c) === eggFilter
        : eggFilter === '還沒分' ? !gradeOf(c)
        : c.egg_type === eggFilter)
    if (!matchEgg) return false
    const hit = matchRecord(c, search, CONTACT_FIELDS)
    if (hit && hit.label) searchHits.set(c.id, hit)
    return !!hit
  })

  // 排序函數（依目前選擇 + 方向套用到任一分組陣列）
  function applySort(arr) {
    const dirMul = sortDir === 'asc' ? 1 : -1
    if (sortBy === 'name') {
      // 姓名：asc=A→Z／一→囧, desc=反過來
      return [...arr].sort((a,b) => dirMul * -1 * (a.name||'').localeCompare(b.name||'', 'zh-Hant'))
    }
    if (sortBy === 'last_contact') {
      // 真實最近互動日期（來自 contact_logs），asc=最久遠優先, desc=最近優先
      return [...arr].sort((a,b) => {
        const da = realLastContact[a.id] || ''
        const db = realLastContact[b.id] || ''
        if (!da && !db) return 0
        if (!da) return 1
        if (!db) return -1
        return dirMul * -1 * da.localeCompare(db)
      })
    }
    if (sortBy === 'created') {
      // 新增時間：↓（預設）＝最近新增的在最上面，↑＝最早加進來的在最上面
      return [...arr].sort((a,b) => {
        // 照「哪天加進名單的」排，同一天再看建立時間
        const ca = addedDay(a) + (a.created_at || ''), cb = addedDay(b) + (b.created_at || '')
        return sortDir === 'desc' ? cb.localeCompare(ca) : ca.localeCompare(cb)
      })
    }
    if (sortBy === 'due') {
      // 該聯絡的先：下次聯絡日早的在上面（過期的最前面），沒排日期的放最後，同一天照姓名
      return [...arr].sort((a,b) => {
        const da = a.next_contact_date || '', db = b.next_contact_date || ''
        if (da !== db) { if (!da) return 1; if (!db) return -1; return da < db ? -1 : 1 }
        return (a.name||'').localeCompare(b.name||'', 'zh-Hant')
      })
    }
    return arr // default（依消費狀況分組）：保留原始查詢排序
  }
  const todayTw = new Date().toLocaleDateString('sv-SE', { timeZone:'Asia/Taipei' })
  function dueText(c) {
    const d = c.next_contact_date
    if (!d) return null
    const n = Math.round((new Date(todayTw + 'T00:00:00Z') - new Date(d + 'T00:00:00Z')) / 86400000)
    if (n > 0) return { t: `該聯絡了（過 ${n} 天）`, warn: true }
    if (n === 0) return { t: '今天該聯絡', warn: true }
    return { t: `${Number(d.slice(5,7))}/${Number(d.slice(8,10))} 該聯絡`, warn: false }
  }

  const isFlatSort = sortBy === 'last_contact' || sortBy === 'created' || sortBy === 'due'

  const pinned = applySort(filtered.filter(c => c.is_pinned))
  const unpinnedAll = filtered.filter(c => !c.is_pinned)
  const unpinned = showMuted ? unpinnedAll.filter(c => c.is_muted) : unpinnedAll.filter(c => !c.is_muted)
  const mutedCount = unpinnedAll.filter(c => c.is_muted).length

  // 「最近互動」：取消消費狀況分組，整份通盤排序
  const flatUnpinned = isFlatSort ? applySort(unpinned) : []

  // 依消費狀況分組（「未分類」排最前面），每組內再套用目前排序方式
  const stageGroups = STAGE_GROUPS.map(stage => ({
    stage,
    items: applySort(unpinned.filter(c => (c.relationship_stage || '未分類') === stage)),
  })).filter(g => g.items.length > 0)

  function ContactCard({ c }) {
    const isSelected = selectedId === c.id
    const longPressTimer = useRef(null)

    function onPressStart() {
      longPressTimer.current = setTimeout(() => setMenuTarget(c), 500)
    }
    function onPressEnd() { clearTimeout(longPressTimer.current) }

    return (
      <div
        onMouseDown={onPressStart} onMouseUp={onPressEnd}
        onMouseLeave={onPressEnd} onTouchStart={onPressStart}
        onTouchEnd={onPressEnd} onTouchMove={onPressEnd}
        onClick={() => showArchived ? setMenuTarget(c) : openContact(c)}
        style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px',
          background: menuTarget?.id === c.id ? SUBCARD_BG : isSelected ? PRIMARY_SOFT : 'var(--card)',
          borderBottom:`1px solid ${BORDER}`, opacity: c.is_muted ? 0.55 : 1,
          cursor:'pointer', userSelect:'none' }}>
        <Avatar name={c.name} size={42} grade={showArchived ? null : gradeOf(c)} />
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:3 }}>
            {c.is_pinned && <IconPin size={12} stroke={2} color={TEXT_MUTED} />}
            <span style={{ fontSize:15, fontWeight:600, color: showArchived ? TEXT_MUTED : TEXT_MAIN }}>{c.name}</span>
            {c.egg_type && (
              <span style={{ fontSize:11, fontWeight:600, padding:'1px 7px', borderRadius:RADIUS.xs,
                background:getEggBg(c.egg_type), color:getEggColor(c.egg_type) }}>
                {c.egg_type}
              </span>
            )}
            {customerContactIds.has(c.id) && (
              <span style={{ fontSize:11, fontWeight:600, padding:'1px 7px', borderRadius:RADIUS.xs,
                background:PRIMARY_SOFT, color:PRIMARY }}>
                顧客
              </span>
            )}
            {!showArchived && activeSampleContactIds.has(c.id) && (
              <span onClick={e => { e.stopPropagation(); navigate('/samples') }}
                title="有進行中的試用品，點擊前往試用品頁"
                style={{ display:'flex', alignItems:'center', cursor:'pointer', color:ACCENT_GREEN_TEXT }}>
                <IconFlask size={13} stroke={1.9} />
              </span>
            )}
          </div>
          <div style={{ fontSize:12, color:TEXT_SECONDARY, display:'flex', gap:4, flexWrap:'wrap' }}>
            {c.occupation && <span>{c.occupation}</span>}
            {c.occupation && (c.relationship_stage || c.action_type) && <span>·</span>}
            {c.relationship_stage
              ? <span>{c.relationship_stage}</span>
              : c.action_type && <span>{actionLabel(c.action_type)}</span>}
            {sortBy === 'due' && !showArchived && !c.is_muted && (() => {
              const d = dueText(c)
              if (!d) return null
              return <>
                {(c.occupation || c.relationship_stage || c.action_type) && <span>·</span>}
                <span style={{ color: d.warn ? ACCENT_YELLOW_TEXT : TEXT_SECONDARY, fontWeight: d.warn ? 600 : 400 }}>{d.t}</span>
              </>
            })()}
          </div>
          {searchHits.has(c.id) && (
            <div style={{ fontSize:12, color:TEXT_MUTED, marginTop:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {searchHits.get(c.id).label}：{snippet(searchHits.get(c.id).value, search)}
            </div>
          )}
        </div>
        {!showArchived && c.is_muted && (
          <span style={{ fontSize:12, color:TEXT_MUTED, whiteSpace:'nowrap' }}>時機未到</span>
        )}
        {!showArchived && !c.is_muted && sortBy === 'last_contact' && (
          <span style={{ fontSize:12, fontWeight:600, whiteSpace:'nowrap', color:ACCENT_GREEN_TEXT }}>
            {realLastContact[c.id] ? `互動於 ${realLastContact[c.id].slice(5).replace('-','/')}` : '尚無互動'}
          </span>
        )}
        {!showArchived && !c.is_muted && sortBy === 'created' && c.created_at && (
          <span style={{ fontSize:12, fontWeight:600, whiteSpace:'nowrap', color:ACCENT_GREEN_TEXT }}>
            {`加入於 ${addedDay(c).slice(5).replace('-','/')}`}
          </span>
        )}
        {showArchived && (
          <span style={{ fontSize:12, color:TEXT_MUTED, whiteSpace:'nowrap' }}>封存中</span>
        )}
        <button aria-label={`${c.name} 的更多選項`} title="更多選項（釘選、封存⋯）"
          onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); setMenuTarget(c) }}
          style={{ background:'none',border:'none',cursor:'pointer',color:TEXT_MUTED,
            padding:'4px 6px',marginRight:-6,flexShrink:0,display:'flex',alignItems:'center' }}>
          <IconDotsVertical size={17} stroke={1.9} />
        </button>
      </div>
    )
  }

  function Section({ title, count, items }) {
    if (items.length === 0) return null
    return (
      <div>
        <div style={{ padding:'8px 16px', background:SUBCARD_BG,
          fontSize:12, fontWeight:600, color:TEXT_SECONDARY,
          borderBottom:`1px solid ${BORDER}` }}>
          {title} · {count}人
        </div>
        {items.map(c => <ContactCard key={c.id} c={c} />)}
      </div>
    )
  }

  return (
    <div style={{ background:PAGE_BG, minHeight:'100vh', overflowX:'hidden', maxWidth:'100vw', boxSizing:'border-box' }}
      onClick={() => setMenuTarget(null)}>
      <style>{`
        .dash-container { max-width: 430px; margin: 0 auto; }
        @media (min-width: 1024px) {
          .dash-container { max-width: 720px; }
        }
        .contacts-panel-col { display: none; }
        .contacts-list-col { margin: 12px 16px 0; background: var(--card); border: 1px solid ${BORDER}; border-radius: 16px; overflow: hidden; }
        @media (min-width: 1024px) {
          .contacts-body {
            display: flex;
            align-items: flex-start;
            gap: 16px;
            max-width: 1600px;
            margin: 0;
            padding: 16px;
            box-sizing: border-box;
          }
          .contacts-list-col {
            margin: 0;
            width: 360px;
            flex-shrink: 0;
            border: 1px solid ${BORDER};
            border-radius: 16px;
            overflow-y: auto;
            max-height: calc(100vh - 230px);
          }
          .contacts-panel-col {
            background: var(--card);
            display: block;
            flex: 1;
            min-width: 0;
            border: 1px solid ${BORDER};
            border-radius: 16px;
            overflow-y: auto;
            max-height: calc(100vh - 230px);
          }
        }
      `}</style>

      {/* Header */}
      <div style={{ background:'var(--card)', padding:'52px 0 0', borderBottom:`1px solid ${BORDER}` }}>
      <div className="dash-container" style={{ padding:'0 16px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <h1 style={{ fontSize:20, fontWeight:600, color:TEXT_MAIN, margin:0 }}>互動名單</h1>
          {!showArchived && (
            <div style={{ display:'flex', gap:8 }}>
              <button onClick={e => { e.stopPropagation(); setShowImport(true); resetImport() }}
                style={{ width:36, height:36, borderRadius:RADIUS.md, background:ACCENT_GREEN_SOFT,
                  border:'none', color:ACCENT_GREEN_TEXT, cursor:'pointer',
                  display:'flex', alignItems:'center', justifyContent:'center' }}
                title="CSV 批量匯入"><IconDownload size={17} stroke={1.9} /></button>
              <button onClick={e => { e.stopPropagation(); navigate('/contacts/new') }}
                style={{ width:36, height:36, borderRadius:RADIUS.md, background:PRIMARY,
                  border:'none', color:'#fff', cursor:'pointer',
                  display:'flex', alignItems:'center', justifyContent:'center' }}><IconPlus size={19} stroke={2} /></button>
            </div>
          )}
        </div>

        <div style={{ position:'relative', marginBottom:12 }}>
          <IconSearch size={16} stroke={1.9} color={TEXT_MUTED}
            style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="搜尋姓名、職業、IG、地區、備註..."
            style={{ width:'100%', padding:'10px 12px 10px 36px', borderRadius:RADIUS.md,
              border:`1px solid ${BORDER}`, fontSize:14, background:SUBCARD_BG, color:TEXT_MAIN,
              boxSizing:'border-box', outline:'none' }} />
        </div>

        {!showArchived && user && (
          <div style={{ paddingBottom:12, display:'flex', flexDirection:'column', gap:10 }}>
            {/* 豆子罐：整份名單的樣子（首頁核桃提示點進來會帶 ?jar=1，直接打開罐子） */}
            <JarCard userId={user.id} autoOpen={typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('jar') === '1'}
              onChanged={() => fetchContacts()} />
            <Top10Strip userId={user.id} variant="banner" onChanged={() => fetchContacts()} />
            {unsortedCount > 0 && (
              <button onClick={() => setShowSort(true)}
                style={{ display:'flex', justifyContent:'space-between', alignItems:'center', width:'100%', border:'none', cursor:'pointer',
                  background:PRIMARY_SOFT, color:PRIMARY, borderRadius:RADIUS.lg, padding:'11px 14px', fontSize:14, fontWeight:600, textAlign:'left' }}>
                <span>還有 {unsortedCount} 位沒分好，先分好 {Math.min(SORT_GOAL, unsortedCount)} 位</span><span>›</span>
              </button>
            )}
          </div>
        )}

        <div style={{ display:'flex', gap:8, paddingBottom:12, overflowX:'auto' }}>
          <button onClick={() => { setShowArchived(!showArchived); setEggFilter('全部'); setSearch(''); setSelectedId(null) }}
            style={{ display:'flex',alignItems:'center',gap:5,padding:'5px 14px', borderRadius:RADIUS.pill, border:'none',
              background: showArchived ? TEXT_SECONDARY : SUBCARD_BG,
              color: showArchived ? '#fff' : TEXT_SECONDARY,
              fontSize:13, fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>
            <IconArchive size={13} stroke={2} /> {showArchived ? '回到名單' : '封存名單'}
          </button>
          {!showArchived && mutedCount > 0 && (
            <button onClick={() => setShowMuted(v => !v)}
              style={{ padding:'5px 14px', borderRadius:RADIUS.pill, border:'none',
                background: showMuted ? PRIMARY : SUBCARD_BG,
                color: showMuted ? '#fff' : TEXT_SECONDARY,
                fontSize:13, fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>
              {showMuted ? '返回一般名單' : `時機未到 · ${mutedCount}`}
            </button>
          )}
          {EGG_FILTERS.map(f => (
            <button key={f} onClick={() => setEggFilter(f)}
              style={{ padding:'5px 14px', borderRadius:RADIUS.pill, border:'none',
                background: eggFilter===f ? (showArchived ? TEXT_SECONDARY : PRIMARY) : SUBCARD_BG,
                color: eggFilter===f ? '#fff' : TEXT_SECONDARY,
                fontSize:13, fontWeight:600, cursor:'pointer', whiteSpace:'nowrap' }}>
              {FILTER_LABEL[f] || f}
            </button>
          ))}
        </div>
        {!showArchived && (
          <div style={{ display:'flex', justifyContent:'flex-end', margin:'-6px 0 8px' }}>
            <button onClick={() => setShowGradeInfo(true)}
              style={{ background:'none', border:'none', padding:0, fontSize:12, color:PRIMARY, cursor:'pointer' }}>A B C D 是什麼？</button>
          </div>
        )}

        {!showArchived && (
          <div style={{ display:'flex', gap:8, paddingBottom:12, overflowX:'auto', alignItems:'center' }}>
            <span style={{ fontSize:12, color:TEXT_MUTED, flexShrink:0 }}>排序：</span>
            {[
              { key:'due', label:'該聯絡的先' },
              { key:'name', label:'姓名' },
              { key:'last_contact', label:'最近互動' },
              { key:'created', label:'最近新增' },
              { key:'default', label:'依消費狀況分組' },
            ].map(s => (
              <button key={s.key} onClick={() => setSortBy(s.key)}
                style={{ padding:'4px 12px', borderRadius:RADIUS.pill, border:'none',
                  background: sortBy===s.key ? PRIMARY_SOFT : SUBCARD_BG,
                  color: sortBy===s.key ? PRIMARY : TEXT_MUTED,
                  fontSize:12, fontWeight:600, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>
                {s.label}
              </button>
            ))}
            {sortBy !== 'default' && sortBy !== 'due' && (
              <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
                title={sortDir === 'asc' ? '升冪（點擊切換為降冪）' : '降冪（點擊切換為升冪）'}
                style={{ width:26, height:26, borderRadius:RADIUS.circle, border:`1px solid ${BORDER}`,
                  background:'var(--card)', color:TEXT_SECONDARY, fontSize:14, fontWeight:600,
                  cursor:'pointer', flexShrink:0,
                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                {sortDir === 'asc' ? '↑' : '↓'}
              </button>
            )}
          </div>
        )}
      </div>
      </div>

      <div className="contacts-body">
        <div className="contacts-list-col">
          {showArchived && (
            <div style={{ background:'var(--yellow-soft)', padding:'10px 16px',
              fontSize:13, color:'var(--yellow-text)', display:'flex', alignItems:'center', gap:6 }}>
              <IconArchive size={15} stroke={1.9} />
              <span>封存名單 · 點擊可復原</span>
            </div>
          )}

          {loading ? (
            <LoadingSpinner fullPage={false} />
          ) : filtered.length === 0 ? (
            <div style={{ textAlign:'center', padding:60, color:TEXT_MUTED }}>
              <div style={{ display:'flex',justifyContent:'center',marginBottom:12 }}>
                {showArchived ? <IconArchive size={36} stroke={1.5} /> : <IconUsers size={36} stroke={1.5} />}
              </div>
              <p style={{ fontSize:15 }}>
                {search.trim() ? `沒有符合「${search.trim()}」的人。` : showArchived ? '沒有封存的名單' : '名單上還沒有人，點 + 新增第一位吧！'}
              </p>
            </div>
          ) : showArchived ? (
            <div style={{ background:'var(--card)' }}>
              <Section title="封存中" count={filtered.length} items={filtered} />
            </div>
          ) : isFlatSort ? (
            <div style={{ background:'var(--card)' }}>
              <Section title="釘選" count={pinned.length} items={pinned} />
              <Section
                title={sortBy === 'last_contact' ? '依最近互動排序' : sortBy === 'created' ? '依加入名單日期排序' : '該聯絡的先'}
                count={flatUnpinned.length}
                items={flatUnpinned}
              />
            </div>
          ) : showMuted ? (
            <div style={{ background:'var(--card)' }}>
              <Section title="時機未到" count={applySort(unpinned).length} items={applySort(unpinned)} />
            </div>
          ) : (
            <div style={{ background:'var(--card)' }}>
              <Section title="釘選" count={pinned.length} items={pinned} />
              {stageGroups.map(g => (
                <Section key={g.stage} title={g.stage} count={g.items.length} items={g.items} />
              ))}
            </div>
          )}
          <div style={{ padding:'0 16px' }}>
            <ArchivedHint table="contacts" fields={CONTACT_FIELDS} select="id,name,occupation,platform,platform_account,region,note,pain_point,asked_products" search={search} active={!showArchived}
              onOpen={() => { setShowArchived(true); setEggFilter('全部'); setSelectedId(null) }} />
          </div>
        </div>

        {/* 桌面版右側面板（CSS 控制只在 ≥1024px 顯示） */}
        <div className="contacts-panel-col">
          {selectedId ? (
            <ContactPanel
              id={selectedId}
              embedded
              onChanged={() => { fetchContacts(); fetchActiveSamples() }}
              onArchived={() => { setSelectedId(null); fetchContacts() }}
            />
          ) : (
            <div style={{ height:400, display:'flex', alignItems:'center', justifyContent:'center',
              color:TEXT_MUTED, fontSize:13 }}>
              選擇左側聯絡人查看詳情
            </div>
          )}
        </div>
      </div>

      {/* ── CSV 匯入 Modal ───────────────────────────── */}
      {showImport && (
        <div style={{ position:'fixed', inset:0, background:'var(--overlay)',
          display:'flex', alignItems:'flex-end', justifyContent:'center', zIndex:400 }}
          onClick={() => { setShowImport(false); resetImport() }}>
          <div style={{ background:'var(--card)', borderRadius:'22px 22px 0 0',
            padding:'24px 20px 40px', width:'100%', maxWidth:480,
            maxHeight:'85vh', overflowY:'auto' }}
            onClick={e => e.stopPropagation()}>

            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h2 style={{ fontSize:17, fontWeight:600, color:TEXT_MAIN, margin:0 }}>批量匯入名單</h2>
              <button onClick={() => { setShowImport(false); resetImport() }}
                style={{ background:'none', border:'none', cursor:'pointer', color:TEXT_MUTED }}><IconX size={22} /></button>
            </div>

            <button onClick={downloadTemplate}
              style={{ display:'flex', alignItems:'center', gap:10, width:'100%',
                padding:'12px 16px', borderRadius:RADIUS.lg, border:`1px dashed ${ACCENT_GREEN}`,
                background:ACCENT_GREEN_SOFT, marginBottom:16, cursor:'pointer' }}>
              <IconFileTypeCsv size={20} stroke={1.8} color={ACCENT_GREEN_TEXT} />
              <div style={{ textAlign:'left' }}>
                <p style={{ fontSize:13, fontWeight:600, color:ACCENT_GREEN_TEXT, margin:0 }}>下載 CSV 範本</p>
                <p style={{ fontSize:11, color:TEXT_SECONDARY, margin:0 }}>
                  日期格式支援：YYYY-MM-DD、YYYY/MM/DD、民國年（如 114/7/1）
                </p>
              </div>
            </button>

            {/* 格式說明 */}
            <div style={{ background:PRIMARY_SOFT, borderRadius:RADIUS.md, padding:'10px 14px', marginBottom:14 }}>
              <p style={{ fontSize:12, fontWeight:600, color:PRIMARY, margin:'0 0 4px' }}>日期格式說明</p>
              <p style={{ fontSize:11, color:'var(--text2)', margin:'2px 0' }}>• 跟進日期：2025-07-01 或 2025/7/1 或 114/7/1 都可以</p>
              <p style={{ fontSize:11, color:'var(--text2)', margin:'2px 0' }}>• 生日：06-15 或 6/15 或 06/15 都可以</p>
              <p style={{ fontSize:11, color:'var(--text2)', margin:'2px 0' }}>• Excel 存出的格式會自動轉換，不用特別處理</p>
            </div>

            <input ref={fileInputRef} type="file" accept=".csv"
              onChange={handleFileChange} style={{ display:'none' }} />
            <button onClick={() => fileInputRef.current.click()}
              style={{ display:'flex',alignItems:'center',justifyContent:'center',gap:8,
                width:'100%', padding:'13px 0', borderRadius:RADIUS.lg,
                border:`1px solid ${BORDER}`, background:SUBCARD_BG,
                fontSize:14, fontWeight:600, color:TEXT_MAIN, cursor:'pointer', marginBottom:16 }}>
              <IconFolder size={17} stroke={1.9} /> 選擇 CSV 檔案
            </button>

            {importRows.length > 0 && (
              <div style={{ marginBottom:16 }}>
                <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:'0 0 8px' }}>
                  偵測到 {importRows.length} 筆資料
                </p>
                {importErrors.length > 0 && (
                  <div style={{ background:DANGER_SOFT, borderRadius:RADIUS.md, padding:'10px 14px', marginBottom:10 }}>
                    <p style={{ fontSize:12, fontWeight:600, color:DANGER, margin:'0 0 4px' }}>
                      發現 {importErrors.length} 個問題，請修正後重新上傳：
                    </p>
                    {importErrors.map((e,i) => (
                      <p key={i} style={{ fontSize:12, color:DANGER, margin:'2px 0' }}>• {e}</p>
                    ))}
                  </div>
                )}
                {importErrors.length === 0 && (
                  <div style={{ border:`1px solid ${BORDER}`, borderRadius:RADIUS.md, overflow:'hidden', marginBottom:12 }}>
                    {importRows.slice(0,5).map((r,i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10,
                        padding:'9px 14px', borderBottom: i<Math.min(importRows.length,5)-1 ? `1px solid ${BORDER}` : 'none',
                        background: i%2===0 ? 'var(--card)' : SUBCARD_BG }}>
                        <div style={{ width:28, height:28, borderRadius:RADIUS.circle,
                          background:avatarBg(r.name), display:'flex', alignItems:'center',
                          justifyContent:'center', color:'#fff', fontSize:12, fontWeight:600 }}>
                          {r.name[0]}
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <span style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, wordBreak:'break-word', overflowWrap:'anywhere' }}>{r.name}</span>
                          {r.occupation && <span style={{ fontSize:12, color:TEXT_MUTED }}> · {r.occupation}</span>}
                          {r.next_contact_date && <span style={{ fontSize:11, color:TEXT_SECONDARY, marginLeft:6 }}>{r.next_contact_date}</span>}
                          {r.birthday && <span style={{ fontSize:11, color:'#A855F7', marginLeft:6 }}>{r.birthday}</span>}
                        </div>
                        {r.egg_type && (
                          <span style={{ fontSize:11, fontWeight:600, padding:'1px 7px', borderRadius:RADIUS.xs,
                            background:getEggBg(r.egg_type), color:getEggColor(r.egg_type) }}>
                            {r.egg_type}
                          </span>
                        )}
                      </div>
                    ))}
                    {importRows.length > 5 && (
                      <div style={{ padding:'8px 14px', background:SUBCARD_BG,
                        fontSize:12, color:TEXT_MUTED, textAlign:'center' }}>
                        …還有 {importRows.length - 5} 筆
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {importDone && (
              <div style={{ background:ACCENT_GREEN_SOFT, borderRadius:RADIUS.md, padding:'12px 16px', marginBottom:16 }}>
                <p style={{ fontSize:14, fontWeight:600, color:ACCENT_GREEN_TEXT, margin:0 }}>
                  匯入完成！成功 {importDone.success} 筆
                  {importDone.skip > 0 && `，跳過重複 ${importDone.skip} 筆`}
                </p>
              </div>
            )}

            {importRows.length > 0 && importErrors.length === 0 && !importDone && (
              <button onClick={handleImport} disabled={importing}
                style={{ width:'100%', padding:'13px 0', borderRadius:RADIUS.lg, border:'none',
                  background: importing ? '#9BBBF2' : PRIMARY,
                  color:'#fff', fontSize:15, fontWeight:600, cursor:'pointer' }}>
                {importing ? '匯入中…' : `確認匯入 ${importRows.length} 筆`}
              </button>
            )}
            {importDone && (
              <button onClick={() => { setShowImport(false); resetImport() }}
                style={{ width:'100%', padding:'13px 0', borderRadius:RADIUS.lg, border:'none',
                  background:PRIMARY, color:'#fff', fontSize:15, fontWeight:600, cursor:'pointer' }}>
                完成
              </button>
            )}
          </div>
        </div>
      )}

      {/* 長按選單 Modal */}
      {menuTarget && (
        <div style={{ position:'fixed', inset:0, background:'var(--overlay)',
          display:'flex', alignItems:'flex-end', justifyContent:'center', zIndex:200 }}
          onClick={() => setMenuTarget(null)}>
          <div style={{ background:'var(--card)', borderRadius:'22px 22px 0 0',
            padding:'20px 16px 36px', width:'100%', maxWidth:480 }}
            onClick={e => e.stopPropagation()}>
            <p style={{ fontSize:16, fontWeight:600, color:TEXT_MAIN,
              margin:'0 0 16px', textAlign:'center' }}>{menuTarget.name}</p>
            {showArchived ? (
              <>
                <button onClick={() => handleRestore(menuTarget)}
                  style={{ display:'flex', alignItems:'center', gap:12, width:'100%',
                    padding:'14px 16px', borderRadius:RADIUS.lg, border:'none',
                    background:ACCENT_GREEN_SOFT, marginBottom:10, cursor:'pointer' }}>
                  <IconRefresh size={19} stroke={1.9} color={ACCENT_GREEN_TEXT} />
                  <span style={{ fontSize:15, fontWeight:600, color:ACCENT_GREEN_TEXT }}>復原到一般名單</span>
                </button>
                <button onClick={() => askDeletePermanent(menuTarget)}
                  style={{ display:'flex', alignItems:'center', gap:12, width:'100%',
                    padding:'14px 16px', borderRadius:RADIUS.lg, border:'none',
                    background:DANGER_SOFT, marginBottom:10, cursor:'pointer' }}>
                  <IconTrash size={19} stroke={1.9} color={DANGER} />
                  <span style={{ fontSize:15, fontWeight:600, color:DANGER }}>永久刪除</span>
                </button>
              </>
            ) : (
              <>
                <button onClick={() => handlePin(menuTarget)}
                  style={{ display:'flex', alignItems:'center', gap:12, width:'100%',
                    padding:'14px 16px', borderRadius:RADIUS.lg, border:'none',
                    background:SUBCARD_BG, marginBottom:10, cursor:'pointer' }}>
                  <IconPin size={19} stroke={1.9} color={TEXT_MAIN} />
                  <span style={{ fontSize:15, fontWeight:600, color:TEXT_MAIN }}>
                    {menuTarget.is_pinned ? '取消釘選' : '釘選到最上面'}
                  </span>
                </button>
                <button onClick={() => handleArchive(menuTarget)}
                  style={{ display:'flex', alignItems:'center', gap:12, width:'100%',
                    padding:'14px 16px', borderRadius:RADIUS.lg, border:'none',
                    background:DANGER_SOFT, marginBottom:10, cursor:'pointer' }}>
                  <IconArchive size={19} stroke={1.9} color={DANGER} />
                  <span style={{ fontSize:15, fontWeight:600, color:DANGER }}>封存</span>
                </button>
              </>
            )}
            <button onClick={() => setMenuTarget(null)}
              style={{ width:'100%', padding:'13px 0', borderRadius:RADIUS.lg,
                border:`1px solid ${BORDER}`, background:'var(--card)',
                fontSize:15, color:TEXT_SECONDARY, cursor:'pointer' }}>取消</button>
          </div>
        </div>
      )}

      {showGradeInfo && <GradeInfoSheet onClose={() => setShowGradeInfo(false)} />}
      {showSort && <SortThirtySheet contacts={contacts} onClose={() => { setShowSort(false); fetchContacts({ auto: true }) }} />}
    </div>
  )
}
