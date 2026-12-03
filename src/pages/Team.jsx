import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { useAutoRefresh } from '../lib/autoRefresh'
import { fetchAddedContacts } from './addedDate'
import { useNavigate } from 'react-router-dom'
import {
  IconArrowLeft, IconFlag, IconRefresh, IconFlame, IconCheck,
  IconFlag2, IconUsersGroup, IconMountain, IconSparkles,
} from '@tabler/icons-react'
import LoadingSpinner from './LoadingSpinner'
import { GoodNewsCard, MyCheersCard, CheerSheet } from './teamCheer'
import { loadPhrases, quoteOfDay, cheerStatus, loadBuddies, buddyRpc, markNewsSeen } from './teamData'
import { titleOf, BUDDY_MAX } from '../lib/buddy'
import { taskDoneIn, taskSubIn } from '../lib/taskState'
import { DAILY_TASKS, WEEKLY_COUNTERS } from './taskDefinitions'
import {
  PRIMARY, PRIMARY_SOFT, TEXT_MAIN, TEXT_MUTED, TEXT_SECONDARY,
  ACCENT_YELLOW, ACCENT_YELLOW_SOFT, ACCENT_YELLOW_TEXT,
  ACCENT_GREEN, ACCENT_GREEN_SOFT, ACCENT_GREEN_TEXT,
  DANGER, DANGER_SOFT, BORDER, SUBCARD_BG, RADIUS } from './designTokens'

// 戰隊專屬漸層（跟 Partners 的純藍漸層做出區隔，帶一點紫調更有前進感）
const TEAM_GRADIENT = 'var(--hero)'
const STREAK_COLOR = '#FF8C42'

const DAYS_ZH = ['日','一','二','三','四','五','六']

import { toDateStr, today, getWeekDays, fetchMyTeam, fetchTeamRanking } from './teamStats'

function genInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)]
  return code
}

function avatarColor(name) {
  const colors = ['#F97316','#3B82F6','#22C55E','#A855F7','#EC4899','#14B8A6']
  let n = 0; for (let i = 0; i < (name||'').length; i++) n += name.charCodeAt(i)
  return colors[n % colors.length]
}

// 本週打卡進度條：天數多寡動態變色
function weekBarColor(days) {
  if (days >= 5) return ACCENT_GREEN_TEXT
  if (days >= 3) return ACCENT_YELLOW_TEXT
  return DANGER
}

export default function Team() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const loadedKey = useRef(null)
  const [, setRefreshing] = useState(false)
  function finishLoad(k) { loadedKey.current = k; setLoading(false); setRefreshing(false) }
  const [team, setTeam] = useState(null)
  const [members, setMembers] = useState([])
  const [isCreator, setIsCreator] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [expandedDay, setExpandedDay] = useState(null) // { memberId, date }
  const [dayDetail, setDayDetail] = useState(null) // { tasks: [], counters: [] }
  const [dayDetailLoading, setDayDetailLoading] = useState(false)

  const [toolStats, setToolStats] = useState([])
  const [mode, setMode] = useState(null)
  const [teamNameInput, setTeamNameInput] = useState('')
  const [joinCodeInput, setJoinCodeInput] = useState('')
  const [actionMsg, setActionMsg] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [showDisbandConfirm, setShowDisbandConfirm] = useState(false)
  const [kickTarget, setKickTarget] = useState(null)
  const [copied, setCopied] = useState(false)

  // 打氣、搭檔、今天的一句話
  const [quote, setQuote] = useState('')
  const [cheerMap, setCheerMap] = useState({})   // { user_id: { can_cheer, cheered_today, has_push } }
  const [fullToday, setFullToday] = useState(new Set()) // 今天做滿的隊友（打氣面板先停在「幫你鼓掌」）
  const [buddy, setBuddy] = useState(null)       // loadBuddies 的結果
  const [sheetMate, setSheetMate] = useState(null)
  const [teamMsg, setTeamMsg] = useState('')     // 搭檔邀請的結果（顯示在展開的那張卡裡）
  const [toast, setToast] = useState('')         // 打氣送出了

  const weekDays = getWeekDays()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user))
  }, [])
  useEffect(() => { if (user) fetchTeam() }, [user])
  // 手機記完，切回電腦畫面就安靜更新
  useAutoRefresh(() => { if (user) fetchTeam({ auto: true }) }, !!user)
  useEffect(() => { markNewsSeen() }, [])

  async function fetchTeam(opts) {
    // 第一次打開（或換成另一個頁）才轉圈；之後重新整理資料就安靜更新，頁面停在原本的位置
    const loadKey = 'all'
    const firstLoad = loadedKey.current !== loadKey
    if (firstLoad) setLoading(true)
    else if (!opts?.auto) setRefreshing(true)
    const teamData = await fetchMyTeam(user.id)
    if (!teamData) { setTeam(null); setMembers([]); finishLoad(loadKey); return }
    setTeam(teamData)
    setIsCreator(teamData.creator_id === user.id)
    await fetchMembers(teamData.id)
    loadSocial()
    // 我這週用了哪些工具（只算自己的互動紀錄，只看次數）
    const { data: tl } = await supabase.from('contact_logs').select('tool')
      .eq('user_id', user.id).in('date', weekDays).not('tool', 'is', null)
    const cnt = {}
    ;(tl || []).forEach(r => { if (r.tool) cnt[r.tool] = (cnt[r.tool] || 0) + 1 })
    setToolStats(Object.entries(cnt).sort((a, b) => b[1] - a[1]))
    finishLoad(loadKey)
  }

  async function fetchMembers(teamId) {
    // 戰隊旅程的推進，跟著「今天的3-1-2」走（daily_312），不是算任意打卡
    const ranked = await fetchTeamRanking(teamId, weekDays, ['daily_312'])
    if (!ranked.length) { setMembers([]); return }

    const userIds = ranked.map(m => m.user_id)

    // 本週週行動總筆數（行為次數，不含業績金額）
    const { data: counterLogs } = await supabase
      .from('counter_logs').select('user_id,counter_key')
      .in('user_id', userIds).in('date', weekDays).eq('is_done', true)
      .not('counter_key', 'in', '("new_product","gmtss","stranger")')
    // 陌生人互動併入「新名單」：本週新增的聯絡人也算一次行動
    const newContacts = await fetchAddedContacts(supabase, { userIds, from: weekDays[0], to: weekDays[6] })

    // 依加入時間排序顯示，不依表現排序（表現排序只在 fetchTeamRanking 內部用來算連續天數，不用於呈現順序）
    const result = ranked
      .map(m => ({ ...m, weekActions: (counterLogs||[]).filter(l => l.user_id === m.user_id).length + (newContacts||[]).filter(c => c.user_id === m.user_id).length }))
      .sort((a,b) => (a.joined_at||'').localeCompare(b.joined_at||''))

    setMembers(result)
  }

  async function loadSocial() {
    try {
      const [byGrp, st, bd] = await Promise.all([loadPhrases(), cheerStatus(), loadBuddies(user.id)])
      setQuote(quoteOfDay(byGrp)); setCheerMap(st); setBuddy(bd)
      const { data: full } = await supabase.from('daily_checkins').select('user_id')
        .eq('date', today()).eq('task_key', 'daily_3_contacts').eq('is_done', true)
      setFullToday(new Set((full || []).map(f => f.user_id)))
    } catch { /* 新功能的表還沒建好時，戰隊頁照常顯示 */ }
  }

  async function buddyAct(fn, args, okMsg) {
    setTeamMsg('')
    const r = await buddyRpc(fn, args)
    setTeamMsg(r.ok ? okMsg : r.error)
    setBuddy(await loadBuddies(user.id))
  }

  async function fetchDayDetail(memberId, date) {
    setDayDetailLoading(true)
    setExpandedDay({ memberId, date })
    setDayDetail(null)

    const { data: checkins } = await supabase
      .from('daily_checkins').select('task_key,is_done')
      .eq('user_id', memberId).eq('date', date)

    const { data: counters } = await supabase
      .from('counter_logs').select('counter_key')
      .eq('user_id', memberId).eq('date', date).eq('is_done', true)
      .not('counter_key', 'in', '("new_product","gmtss","stranger")')

    const taskMap = {}
    ;(checkins||[]).forEach(c => { taskMap[c.task_key] = c.is_done })

    const counterSummary = {}
    ;(counters||[]).forEach(l => {
      counterSummary[l.counter_key] = (counterSummary[l.counter_key] || 0) + 1
    })

    setDayDetail({ taskMap, counterSummary })
    setDayDetailLoading(false)
  }

  function toggleExpand(memberId) {
    setTeamMsg('')
    if (expandedId === memberId) {
      setExpandedId(null)
      setExpandedDay(null)
      setDayDetail(null)
    } else {
      setExpandedId(memberId)
      setExpandedDay(null)
      setDayDetail(null)
    }
  }

  function handleDotClick(memberId, date) {
    if (expandedDay?.memberId === memberId && expandedDay?.date === date) {
      // 再點同一個點點：整張收起來
      setExpandedDay(null); setDayDetail(null); setExpandedId(null)
    } else {
      // 收起來的時候點點點，也直接打開看那天（不然點了沒反應）
      if (expandedId !== memberId) { setTeamMsg(''); setExpandedId(memberId) }
      fetchDayDetail(memberId, date)
    }
  }

  async function handleCreate() {
    setActionMsg('')
    if (!teamNameInput.trim()) { setActionMsg('請輸入戰隊名稱'); return }
    setActionLoading(true)
    const code = genInviteCode()
    const { data: newTeam, error } = await supabase.from('teams')
      .insert({ name: teamNameInput.trim(), invite_code: code, creator_id: user.id })
      .select().single()
    if (error) { setActionMsg('建立失敗：' + error.message); setActionLoading(false); return }
    await supabase.from('team_members').insert({ team_id: newTeam.id, user_id: user.id })
    setActionLoading(false); setMode(null); setTeamNameInput(''); fetchTeam()
  }

  async function handleJoin() {
    setActionMsg('')
    const code = joinCodeInput.trim().toUpperCase()
    if (!code) { setActionMsg('請輸入邀請碼'); return }
    setActionLoading(true)
    const { data: foundTeams } = await supabase.rpc('get_team_by_invite_code', { p_code: code })
    if (!foundTeams || foundTeams.length === 0) {
      setActionMsg('邀請碼不存在，請確認後再試'); setActionLoading(false); return
    }
    const { error: joinError } = await supabase.from('team_members')
      .insert({ team_id: foundTeams[0].id, user_id: user.id })
    if (joinError) {
      setActionMsg(joinError.code === '23505' ? '你已經在一個戰隊裡了，請先退出才能加入新戰隊' : '加入失敗：' + joinError.message)
      setActionLoading(false); return
    }
    setActionLoading(false); setMode(null); setJoinCodeInput(''); fetchTeam()
  }

  async function handleLeave() {
    setActionLoading(true)
    if (isCreator) {
      const { data: nextCreatorId } = await supabase
        .rpc('get_next_team_creator', { p_team_id: team.id, p_exclude_user_id: user.id })
      if (nextCreatorId) await supabase.from('teams').update({ creator_id: nextCreatorId }).eq('id', team.id)
    }
    await supabase.from('team_members').delete().eq('user_id', user.id)
    setActionLoading(false); setShowLeaveConfirm(false); setTeam(null); setMembers([])
  }

  async function handleDisband() {
    setActionLoading(true)
    await supabase.from('teams').delete().eq('id', team.id)
    setActionLoading(false); setShowDisbandConfirm(false); setTeam(null); setMembers([])
  }

  async function handleKick(targetUserId) {
    setActionLoading(true)
    await supabase.from('team_members').delete().eq('user_id', targetUserId).eq('team_id', team.id)
    setActionLoading(false); setKickTarget(null); fetchMembers(team.id)
  }

  async function handleRegenCode() {
    setActionLoading(true)
    const newCode = genInviteCode()
    await supabase.from('teams').update({ invite_code: newCode }).eq('id', team.id)
    setTeam(p => ({ ...p, invite_code: newCode })); setActionLoading(false)
  }

  function copyInviteCode() {
    navigator.clipboard.writeText(team.invite_code)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  if (loading) return <LoadingSpinner />

  // 戰隊本週集體進度：全隊本週打卡天數總和 ÷ 全隊上限（人數×7）
  const totalPossible = members.length * 7
  const totalDone = members.reduce((s,m) => s + m.weekCheckinDays, 0)
  const teamPct = totalPossible > 0 ? Math.min(Math.round(totalDone / totalPossible * 100), 100) : 0
  const selfMember = members.find(m => m.user_id === user?.id)
  const myContribPct = selfMember && totalPossible > 0
    ? Math.round(selfMember.weekCheckinDays / totalPossible * 100) : 0
  const contribStart = Math.max(teamPct - myContribPct, 0)
  const reachedSummit = teamPct >= 100

  return (
    <div style={{ background:'var(--page)',minHeight:'100vh', paddingBottom:80, overflowX:'hidden', maxWidth:'100vw', boxSizing:'border-box' }}>
      <style>{`
        .dash-container { max-width: 430px; margin: 0 auto; }
        @media (min-width: 1024px) {
          .dash-container { max-width: 720px; }
        }
        .team-body-container { max-width: 430px; margin: 0 auto; }
        @media (min-width: 1024px) {
          .team-body-container { max-width: 1200px; margin: 0; padding-left: 24px; padding-right: 24px; }
          .team-grid {
            display: grid;
            grid-template-columns: 2fr 1fr;
            grid-template-areas: "main sidebar";
            gap: 20px;
            align-items: start;
          }
          .team-main { grid-area: main; }
          .team-sidebar { grid-area: sidebar; }
          /* 電腦版只改排法：左欄是成員（最常看的），右欄是旅程、好消息、打氣、工具、邀請碼；整頁最寬 1280 置中，跟首頁一樣 */
          .team-head { max-width: 1280px; padding-left: 16px !important; padding-right: 16px !important; }
          .team-body-container.team-has {
            display: grid !important; max-width: 1280px; margin: 0 auto;
            grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
            grid-template-areas: "main journey" "main news" "main cheers" "main tools" "main sidebar";
            grid-template-rows: auto auto auto auto 1fr;
            column-gap: 20px !important; align-items: start;
          }
          .team-has .team-grid { display: contents; }
          .team-has .team-journey { grid-area: journey; }
          .team-has .team-news { grid-area: news; }
          .team-has .team-cheers { grid-area: cheers; }
          .team-has .team-tools { grid-area: tools; }
        }
        .team-news:empty, .team-cheers:empty { display: none; }
      `}</style>

      {/* Header：跟 Partners 同一套漸層語言，但用不同色相做出「這是戰隊」的區隔 */}
      <div style={{ background:TEAM_GRADIENT, padding:'52px 0 20px' }}>
        <div className="dash-container team-head" style={{ padding:'0 20px' }}>
          <div style={{ display:'flex',alignItems:'center',gap:12,marginBottom:4 }}>
            <button onClick={() => navigate('/settings')}
              style={{ background:'rgba(255,255,255,0.2)',border:'none',color:'#fff',cursor:'pointer',
                padding:6,borderRadius:RADIUS.sm,display:'flex' }}>
              <IconArrowLeft size={20} stroke={1.9} />
            </button>
            <h1 style={{ fontSize:20,fontWeight:600,color:'#fff',margin:0,display:'flex',alignItems:'center',gap:8 }}>
              <IconFlag size={19} stroke={1.9} /> 戰隊
            </h1>
          </div>
          {team && <p style={{ fontSize:13,color:'rgba(255,255,255,0.8)',margin:'6px 0 0 0' }}>{team.name} · {members.length} 位成員</p>}
        </div>
      </div>

      <div className={team ? 'team-body-container team-has' : 'team-body-container'} style={{ padding:'16px',display:'flex',flexDirection:'column',gap:10 }}>

        {!team ? (
          <>
            {!mode && (
              <div style={{ background:'var(--card)', border:`1px solid ${BORDER}`, borderRadius:RADIUS.card, padding:20 }}>
                <p style={{ fontSize:14,color:TEXT_SECONDARY,margin:'0 0 20px',lineHeight:1.7 }}>
                  跟夥伴組成戰隊，一起看見彼此的行動，一起往你想要的生活前進。
                </p>
                <button onClick={() => { setMode('create'); setActionMsg('') }}
                  style={{ width:'100%',padding:'14px',borderRadius:RADIUS.md,border:'none',
                    background:PRIMARY,color:'#fff',fontSize:15,fontWeight:600,
                    cursor:'pointer',marginBottom:10 }}>
                  建立新戰隊
                </button>
                <button onClick={() => { setMode('join'); setActionMsg('') }}
                  style={{ width:'100%',padding:'14px',borderRadius:RADIUS.md,
                    border:`1.5px solid ${PRIMARY}`,background:'var(--card)',color:PRIMARY,
                    fontSize:15,fontWeight:600,cursor:'pointer' }}>
                  輸入邀請碼加入
                </button>
              </div>
            )}

            {mode === 'create' && (
              <div style={{ background:'var(--card)',border:`1px solid ${BORDER}`,borderRadius:RADIUS.card,padding:20 }}>
                <p style={{ fontSize:15,fontWeight:600,color:TEXT_MAIN,margin:'0 0 14px' }}>建立新戰隊</p>
                <label style={{ fontSize:12,color:TEXT_MUTED,display:'block',marginBottom:6 }}>戰隊名稱</label>
                <input value={teamNameInput} onChange={e => setTeamNameInput(e.target.value)}
                  placeholder="例：火箭推進小組"
                  style={{ width:'100%',padding:'10px 12px',borderRadius:RADIUS.sm,
                    border:`1px solid ${BORDER}`,background:SUBCARD_BG,
                    color:TEXT_MAIN,fontSize:14,boxSizing:'border-box',outline:'none' }} />
                {actionMsg && <p style={{ fontSize:12,color:DANGER,margin:'8px 0 0' }}>{actionMsg}</p>}
                <div style={{ display:'flex',gap:10,marginTop:16 }}>
                  <button onClick={() => setMode(null)}
                    style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,
                      border:`1px solid ${BORDER}`,background:'var(--card)',
                      color:TEXT_SECONDARY,fontSize:14,cursor:'pointer' }}>取消</button>
                  <button onClick={handleCreate} disabled={actionLoading}
                    style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,border:'none',
                      background:PRIMARY,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer' }}>
                    {actionLoading ? '建立中…' : '確認建立'}
                  </button>
                </div>
              </div>
            )}

            {mode === 'join' && (
              <div style={{ background:'var(--card)',border:`1px solid ${BORDER}`,borderRadius:RADIUS.card,padding:20 }}>
                <p style={{ fontSize:15,fontWeight:600,color:TEXT_MAIN,margin:'0 0 14px' }}>輸入邀請碼</p>
                <label style={{ fontSize:12,color:TEXT_MUTED,display:'block',marginBottom:6 }}>邀請碼</label>
                <input value={joinCodeInput} onChange={e => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="例：A7B2C9"
                  style={{ width:'100%',padding:'10px 12px',borderRadius:RADIUS.sm,
                    border:`1px solid ${BORDER}`,background:SUBCARD_BG,
                    color:TEXT_MAIN,fontSize:16,fontWeight:600,letterSpacing:3,
                    boxSizing:'border-box',outline:'none' }} />
                {actionMsg && <p style={{ fontSize:12,color:DANGER,margin:'8px 0 0' }}>{actionMsg}</p>}
                <div style={{ display:'flex',gap:10,marginTop:16 }}>
                  <button onClick={() => setMode(null)}
                    style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,
                      border:`1px solid ${BORDER}`,background:'var(--card)',
                      color:TEXT_SECONDARY,fontSize:14,cursor:'pointer' }}>取消</button>
                  <button onClick={handleJoin} disabled={actionLoading}
                    style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,border:'none',
                      background:PRIMARY,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer' }}>
                    {actionLoading ? '加入中…' : '確認加入'}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {toolStats.length > 0 && (
              <div className="team-tools" style={{ background:'var(--card)', border:`1px solid ${BORDER}`, borderRadius:RADIUS.xl, padding:'16px 20px', marginBottom:12 }}>
                <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:'0 0 8px' }}>我這週用的工具</p>
                {toolStats.map(([t, n]) => (
                  <div key={t} style={{ display:'flex', justifyContent:'space-between', padding:'7px 0', borderBottom:`1px solid ${BORDER}`, fontSize:13, color:TEXT_MAIN }}>
                    <span>{t}</span><b>{n}</b>
                  </div>
                ))}
              </div>
            )}
            {/* 戰隊旅程：集體進度視覺化，取代原本的排行榜。不顯示任何個人名次或排序。 */}
            <div className="team-journey" style={{ background:SUBCARD_BG, borderRadius:RADIUS.xl, padding:'20px', marginBottom:4 }}>
              <p style={{ fontSize:13, fontWeight:600, color:TEXT_MAIN, margin:'0 0 4px' }}>戰隊本週旅程</p>
              <p style={{ fontSize:12, color:TEXT_SECONDARY, margin:'0 0 14px' }}>全隊一起邁向夢想的頂點</p>

              {selfMember && myContribPct > 0 && (
                <div style={{ display:'flex', alignItems:'center', gap:6, background:ACCENT_GREEN_SOFT,
                  borderRadius:RADIUS.sm, padding:'8px 12px', marginBottom:16 }}>
                  <IconSparkles size={14} stroke={1.9} color={ACCENT_GREEN_TEXT} />
                  <span style={{ fontSize:12, color:ACCENT_GREEN_TEXT, fontWeight:600 }}>
                    你這週的行動，把這條路推進了 {myContribPct}%
                  </span>
                </div>
              )}

              <div style={{ position:'relative', height:56, margin:'0 10px 8px' }}>
                <div style={{ position:'absolute', top:24, left:0, right:0, height:8,
                  background:'var(--border)', borderRadius:4 }} />
                <div style={{ position:'absolute', top:24, left:0, width:`${teamPct}%`, height:8,
                  background:ACCENT_YELLOW, borderRadius:4, transition:'width 0.5s ease' }} />
                {myContribPct > 0 && (
                  <div style={{ position:'absolute', top:24, left:`${contribStart}%`,
                    width:`${teamPct-contribStart}%`, height:8, background:ACCENT_GREEN, borderRadius:4,
                    transition:'width 0.5s ease' }} />
                )}

                <div style={{ position:'absolute', top:8, left:'50%', transform:'translateX(-50%)',
                  width:28, height:28, borderRadius:'50%', background:'var(--card)', border:'3px solid #FFD166',
                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <IconFlag2 size={13} stroke={1.9} color={ACCENT_YELLOW_TEXT} />
                </div>

                <div style={{ position:'absolute', top:0, left:`${teamPct}%`, transform:'translateX(-50%)',
                  width:34, height:34, borderRadius:'50%', background:'var(--card)', border:'3px solid #F97316',
                  display:'flex', alignItems:'center', justifyContent:'center', transition:'left 0.5s ease' }}>
                  <IconUsersGroup size={15} stroke={1.9} color="#F97316" />
                </div>

                <div style={{ position:'absolute', top:6, left:'100%', transform:'translateX(-100%)',
                  width:36, height:36, borderRadius:'50%',
                  background: reachedSummit ? ACCENT_YELLOW_SOFT : 'var(--sub)',
                  border:`3px solid ${reachedSummit ? ACCENT_YELLOW : 'var(--border2)'}`,
                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <IconMountain size={17} stroke={1.9} color={reachedSummit ? ACCENT_YELLOW_TEXT : TEXT_MUTED} />
                </div>
              </div>

              <p style={{ textAlign:'center', fontSize:12, fontWeight:600, color:ACCENT_YELLOW_TEXT, margin:'8px 0 0' }}>
                {reachedSummit ? '這週登頂了，一起看見夢想的樣子' : `再走 ${100-teamPct}% 登頂，一起看見夢想的樣子`}
              </p>

              <div style={{ display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap', marginTop:16 }}>
                {members.map(m => {
                  const isSelf = m.user_id === user.id
                  const active = m.weekCheckinDays > 0
                  return (
                    <div key={m.user_id} title={m.name}
                      style={{ width:32, height:32, borderRadius:'50%',
                        background:avatarColor(m.name), opacity: active ? 1 : 0.35,
                        border: isSelf ? `2px solid ${ACCENT_GREEN}` : 'none',
                        display:'flex', alignItems:'center', justifyContent:'center',
                        color:'#fff', fontSize:12, fontWeight:600 }}>
                      {m.name[0]}
                    </div>
                  )
                })}
              </div>
              <p style={{ textAlign:'center', fontSize:11, color:TEXT_MUTED, margin:'8px 0 0' }}>頭像亮起來的人這週已經動了</p>
              {quote && (
                <div style={{ marginTop:14, padding:'12px 14px', borderRadius:RADIUS.md, background:'var(--card)', textAlign:'center' }}>
                  <div style={{ fontSize:11, color:TEXT_MUTED }}>今天的一句話</div>
                  <div style={{ fontSize:15, color:TEXT_MAIN, marginTop:4, lineHeight:1.6, fontFamily:'var(--font-voice, inherit)' }}>{quote}</div>
                </div>
              )}
            </div>

            {/* 這週的好消息（可以鼓掌）、我收到的打氣（只有自己看得到） */}
            <div className="team-news"><GoodNewsCard userId={user.id} /></div>
            <div className="team-cheers"><MyCheersCard userId={user.id} onEnablePush={() => navigate('/settings?s=push')} /></div>

          <div className="team-grid">
            <div className="team-sidebar" style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:10 }}>
              {/* 邀請碼卡片 */}
              <div style={{ background:SUBCARD_BG,border:`1px solid ${BORDER}`,borderRadius:RADIUS.lg,padding:'12px 16px' }}>
                <div style={{ display:'flex',alignItems:'center',gap:8 }}>
                  <span style={{ fontSize:12,color:TEXT_MUTED }}>邀請碼</span>
                  <span style={{ fontSize:16,fontWeight:600,color:TEXT_MAIN,letterSpacing:3,flex:1 }}>
                    {team.invite_code}
                  </span>
                  {isCreator && (
                    <button onClick={handleRegenCode} disabled={actionLoading}
                      style={{ color:TEXT_MUTED,background:'none',border:'none',cursor:'pointer',marginRight:4,display:'flex' }}>
                      <IconRefresh size={15} stroke={1.9} />
                    </button>
                  )}
                  <button onClick={copyInviteCode}
                    style={{ padding:'5px 12px',borderRadius:RADIUS.xs,border:`1px solid ${PRIMARY}`,
                      background: copied?PRIMARY:'var(--card)',
                      color: copied?'#fff':PRIMARY,
                      fontSize:12,fontWeight:600,cursor:'pointer' }}>
                    {copied ? '已複製' : '複製'}
                  </button>
                </div>
              </div>
            </div>

            <div className="team-main">
            {/* 成員列表：依加入時間排序，不依表現排序，不顯示名次 */}
            <div style={{ display:'flex',flexDirection:'column',gap:8 }}>
              {members.map((m) => {
                const isExpanded = expandedId === m.user_id
                const isSelf = m.user_id === user.id
                const cardBorder = isSelf ? `1.5px solid ${PRIMARY}` : `1px solid ${BORDER}`
                return (
                  <div key={m.user_id}
                    style={{ background:'var(--card)', border:cardBorder, borderRadius:RADIUS.lg, overflow:'hidden' }}>

                    {/* 成員主列 */}
                    <div style={{ padding:'12px 14px',cursor:'pointer' }}
                      onClick={() => toggleExpand(m.user_id)}>
                      <div style={{ display:'flex',alignItems:'center',gap:10,marginBottom:10 }}>
                        <div style={{ width:32,height:32,borderRadius:'50%',background:avatarColor(m.name),
                          display:'flex',alignItems:'center',justifyContent:'center',
                          color:'#fff',fontWeight:600,fontSize:13,flexShrink:0 }}>
                          {m.name[0]}
                        </div>
                        <div style={{ flex:1,minWidth:0 }}>
                          <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                            <span style={{ fontSize:14,fontWeight:600,color:TEXT_MAIN }}>{m.name}</span>
                            {isSelf && (
                              <span style={{ fontSize:11,color:'#fff',fontWeight:600,
                                background:PRIMARY,borderRadius:5,padding:'1px 6px' }}>我</span>
                            )}
                          </div>
                          <div style={{ fontSize:11,color:TEXT_SECONDARY,marginTop:1,display:'flex',alignItems:'center',gap:4,flexWrap:'wrap' }}>
                            本週 {m.weekCheckinDays}/7 天
                            {m.streak >= 2 && (
                              <span style={{ color:'#fff',background:STREAK_COLOR,fontWeight:600,
                                borderRadius:RADIUS.pill,padding:'1px 7px',display:'flex',alignItems:'center',gap:2 }}>
                                <IconFlame size={11} stroke={2} /> 連續 {m.streak} 天
                              </span>
                            )}
                          </div>
                          {(() => {
                            const b = !isSelf && buddy && buddy.active.find(x => x.otherId === m.user_id)
                            if (!b) return null
                            const t = titleOf(b.streak.count)
                            return (
                              <div style={{ fontSize:11,color:'#F08A3C',fontWeight:600,marginTop:3,display:'flex',alignItems:'center',gap:4,whiteSpace:'nowrap' }}>
                                <IconFlame size={11} stroke={2} /> 跟你連勝 {b.streak.count} 天
                                {t && <span style={{ color:ACCENT_YELLOW_TEXT, background:ACCENT_YELLOW_SOFT, borderRadius:RADIUS.pill, padding:'1px 7px' }}>{t}</span>}
                              </div>
                            )
                          })()}
                        </div>
                        <div style={{ display:'flex',flexDirection:'column',alignItems:'flex-end',gap:4,flexShrink:0 }}>
                          <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                            <span style={{ fontSize:11,padding:'3px 8px',borderRadius:RADIUS.xs,fontWeight:600,
                              background: m.todayChecked ? ACCENT_GREEN_SOFT : SUBCARD_BG,
                              color: m.todayChecked ? ACCENT_GREEN_TEXT : TEXT_MUTED }}>
                              {m.todayChecked ? '今天打了' : '今天未打'}
                            </span>
                            {!isSelf && cheerMap[m.user_id] && cheerMap[m.user_id].can_cheer && (
                              cheerMap[m.user_id].cheered_today ? (
                                <span onClick={e => e.stopPropagation()}
                                  style={{ fontSize:12,padding:'4px 10px',borderRadius:RADIUS.pill,background:'var(--sub2)',color:TEXT_MUTED,whiteSpace:'nowrap' }}>已打氣</span>
                              ) : (
                                <button onClick={e => { e.stopPropagation(); setSheetMate(m) }}
                                  style={{ fontSize:12,padding:'4px 12px',borderRadius:RADIUS.pill,border:'none',background:PRIMARY_SOFT,color:PRIMARY,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap' }}>打氣</button>
                              )
                            )}
                          </div>
                          {isCreator && m.user_id !== user.id && (
                            <button onClick={e => { e.stopPropagation(); setKickTarget(m) }}
                              style={{ fontSize:11,color:DANGER,background:'none',
                                border:'none',cursor:'pointer',padding:0 }}>踢出</button>
                          )}
                        </div>
                        <span style={{ fontSize:12,color:TEXT_MUTED,marginLeft:4 }}>{isExpanded ? '▲' : '▼'}</span>
                      </div>

                      {/* 週點狀圖 */}
                      <div style={{ display:'flex',gap:4,paddingLeft:34 }}>
                        {weekDays.map(d => {
                          const isT = d === today()
                          const done = m.dayMap[d]
                          const isFuture = d > today()
                          return (
                            <div key={d} style={{ flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:3 }}
                              role={isFuture ? undefined : 'button'}
                              aria-label={isFuture ? undefined : `${m.name} ${Number(d.slice(5,7))}/${Number(d.slice(8,10))} 的紀錄`}
                              onClick={e => { e.stopPropagation(); if (!isFuture) handleDotClick(m.user_id, d) }}>
                              <span style={{ fontSize:11,color: isT?PRIMARY:TEXT_MUTED }}>
                                {DAYS_ZH[new Date(d+'T00:00:00').getDay()]}
                              </span>
                              <div style={{
                                width:10,height:10,borderRadius:'50%',
                                background: isFuture ? BORDER : done ? ACCENT_GREEN : 'var(--border)',
                                border: isT && !done ? `1.5px solid ${PRIMARY}` : 'none',
                                boxSizing:'border-box',
                                cursor: isFuture ? 'default' : 'pointer',
                              }} />
                            </div>
                          )
                        })}
                      </div>

                      {/* 本週進度 + 週行動（行為次數，不顯示業績金額） */}
                      <div style={{ display:'flex',gap:8,marginTop:10,paddingLeft:34,alignItems:'flex-end' }}>
                        <div style={{ flex:1 }}>
                          <div style={{ display:'flex',justifyContent:'space-between',
                            fontSize:11,color:TEXT_MUTED,marginBottom:3 }}>
                            <span style={{ color:weekBarColor(m.weekCheckinDays), fontWeight:600 }}>本週進度</span>
                            <span>{m.weekCheckinDays}/7</span>
                          </div>
                          <div style={{ height:4,background:BORDER,borderRadius:2,overflow:'hidden' }}>
                            <div style={{ height:'100%',borderRadius:2,background:weekBarColor(m.weekCheckinDays),
                              width:`${Math.round((m.weekCheckinDays/7)*100)}%` }} />
                          </div>
                        </div>
                        <div style={{ flexShrink:0,textAlign:'right' }}>
                          <div style={{ fontSize:11,color:TEXT_MUTED }}>週行動</div>
                          <div style={{ fontSize:13,fontWeight:600,color:ACCENT_GREEN_TEXT }}>{m.weekActions}</div>
                        </div>
                      </div>
                    </div>

                    {/* 展開：點擊某天看詳情 */}
                    {isExpanded && (
                      <div style={{ borderTop:`1px solid ${BORDER}`,
                        padding:'12px 14px',background:SUBCARD_BG }}>
                        <p style={{ fontSize:11,color:TEXT_MUTED,margin:'0 0 10px' }}>
                          點任一天的點點看當天詳情
                        </p>
                        {!isSelf && buddy && (() => {
                          const act = buddy.active.find(x => x.otherId === m.user_id)
                          const pend = buddy.pending.find(x => x.otherId === m.user_id)
                          const used = buddy.active.length + buddy.pending.filter(x => !x.incoming).length
                          const box = { marginBottom:10, padding:'9px 12px', borderRadius:RADIUS.md, fontSize:13, textAlign:'center' }
                          if (act) return <div style={{ ...box, background:'var(--card)', color:TEXT_SECONDARY }}>你們是搭檔，首頁的火焰點開就能看你們的連勝</div>
                          if (pend && pend.incoming) return (
                            <div style={{ ...box, background:'var(--card)', color:TEXT_MAIN, display:'flex', alignItems:'center', gap:8, textAlign:'left' }}>
                              <span style={{ flex:1 }}>{m.name}想跟你當搭檔</span>
                              <button onClick={() => buddyAct('buddy_decline', { p_id: pend.id }, '')} style={{ background:'none',border:'none',color:TEXT_SECONDARY,fontSize:13,cursor:'pointer' }}>不用了</button>
                              <button onClick={() => buddyAct('buddy_accept', { p_id: pend.id }, `你和${m.name}成為搭檔了，從今天開始算`)}
                                style={{ border:'none',background:PRIMARY,color:'#fff',fontSize:13,fontWeight:600,borderRadius:RADIUS.pill,padding:'6px 14px',cursor:'pointer' }}>好啊</button>
                            </div>
                          )
                          if (pend) return <div style={{ ...box, background:'var(--card)', color:TEXT_SECONDARY }}>已經邀請{m.name}當搭檔，等他回覆</div>
                          if (used >= BUDDY_MAX) return <div style={{ ...box, background:'var(--card)', color:TEXT_MUTED }}>你已經有 {BUDDY_MAX} 位搭檔（或邀請還在等回覆）</div>
                          return (
                            <button onClick={() => buddyAct('buddy_invite', { p_to: m.user_id }, `邀請送出了，等${m.name}回覆`)}
                              style={{ ...box, width:'100%', border:`1px solid ${PRIMARY}`, background:'var(--card)', color:PRIMARY, fontWeight:600, cursor:'pointer' }}>
                              邀{m.name}當搭檔
                            </button>
                          )
                        })()}
                        {!isSelf && teamMsg && expandedId === m.user_id && <p style={{ fontSize:12,color:TEXT_SECONDARY,margin:'-4px 0 10px',textAlign:'center' }}>{teamMsg}</p>}

                        {expandedDay?.memberId === m.user_id && expandedDay?.date && (
                          <div style={{ background:'var(--card)',border:`1px solid ${BORDER}`,borderRadius:RADIUS.sm,padding:'10px 12px' }}>
                            <p style={{ fontSize:12,fontWeight:600,color:PRIMARY,margin:'0 0 8px' }}>
                              {DAYS_ZH[new Date(expandedDay.date+'T00:00:00').getDay()]}　{expandedDay.date.slice(5).replace('-','/')}
                            </p>

                            {dayDetailLoading ? (
                              <p style={{ fontSize:12,color:TEXT_MUTED }}>載入中…</p>
                            ) : dayDetail ? (
                              <>
                                {/* 每日任務 */}
                                <div style={{ marginBottom:10 }}>
                                  {DAILY_TASKS.map(t => {
                                    const done = taskDoneIn(dayDetail.taskMap, t.key)
                                    const sub = taskSubIn(dayDetail.taskMap, t.key)
                                    return (
                                      <div key={t.key} style={{ display:'flex',alignItems:'center',gap:8,padding:'4px 0',
                                        borderBottom:`1px solid ${BORDER}` }}>
                                        {done
                                          ? <IconCheck size={13} stroke={2.4} color={ACCENT_GREEN_TEXT} />
                                          : <span style={{ width:13,height:13,borderRadius:'50%',border:'1.5px solid var(--border2)',display:'inline-block' }} />}
                                        <span style={{ fontSize:12,
                                          color: done ? TEXT_MAIN : TEXT_MUTED }}>
                                          {t.label}
                                        </span>
                                        {sub && <span style={{ fontSize:11,color:ACCENT_GREEN_TEXT,marginLeft:'auto' }}>{sub}</span>}
                                      </div>
                                    )
                                  })}
                                </div>

                                {/* 週行動 */}
                                {Object.keys(dayDetail.counterSummary).length > 0 && (
                                  <div style={{ borderTop:`1px solid ${BORDER}`,paddingTop:8 }}>
                                    <p style={{ fontSize:11,color:TEXT_MUTED,margin:'0 0 6px' }}>當天業務行動</p>
                                    <div style={{ display:'flex',flexWrap:'wrap',gap:6 }}>
                                      {WEEKLY_COUNTERS.filter(c => dayDetail.counterSummary[c.key]).map(c => (
                                        <span key={c.key} style={{ fontSize:11,padding:'3px 8px',borderRadius:RADIUS.xs,
                                          background:PRIMARY_SOFT,color:PRIMARY }}>
                                          {c.label} ×{dayDetail.counterSummary[c.key]}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {Object.keys(dayDetail.counterSummary).length === 0 &&
                                 Object.values(dayDetail.taskMap).every(v => !v) && (
                                  <p style={{ fontSize:12,color:TEXT_MUTED,margin:0 }}>這天沒有任何紀錄</p>
                                )}
                              </>
                            ) : null}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* 管理操作 */}
            <div style={{ display:'flex',gap:10,marginTop:14 }}>
              <button onClick={() => setShowLeaveConfirm(true)}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.md,
                  border:`1px solid ${BORDER}`,background:'var(--card)',
                  color:TEXT_SECONDARY,fontSize:13,fontWeight:600,cursor:'pointer' }}>
                退出戰隊
              </button>
              {isCreator && (
                <button onClick={() => setShowDisbandConfirm(true)}
                  style={{ flex:1,padding:'12px',borderRadius:RADIUS.md,border:'none',
                    background:DANGER_SOFT,color:DANGER,fontSize:13,fontWeight:600,cursor:'pointer' }}>
                  解散戰隊
                </button>
              )}
            </div>
            </div>
          </div>
          </>
        )}
      </div>

      {sheetMate && (
        <CheerSheet mate={sheetMate} hasPush={!!(cheerMap[sheetMate.user_id] && cheerMap[sheetMate.user_id].has_push)}
          defaultGroup={fullToday.has(sheetMate.user_id) ? 'clap' : 'start'}
          onClose={() => setSheetMate(null)}
          onSent={mt => {
            setSheetMate(null)
            setCheerMap(c => ({ ...c, [mt.user_id]: { ...(c[mt.user_id] || {}), cheered_today: true } }))
            setToast(`打氣送出了，${mt.name}會看到`)
            setTimeout(() => setToast(''), 3000)
          }} />
      )}
      {toast && (
        <div role="status" style={{ position:'fixed', left:16, right:16, bottom:'calc(84px + env(safe-area-inset-bottom))', zIndex:900, display:'flex', justifyContent:'center', pointerEvents:'none' }}>
          <div style={{ background:'#1E2A44', color:'#fff', borderRadius:16, padding:'12px 16px', fontSize:14, maxWidth:400 }}>{toast}</div>
        </div>
      )}

      {/* 退出確認 */}
      {showLeaveConfirm && (
        <div style={overlayStyle} onClick={() => setShowLeaveConfirm(false)}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <p style={{ fontSize:16,fontWeight:600,color:TEXT_MAIN,margin:'0 0 8px',textAlign:'center' }}>
              確定要退出「{team?.name}」？
            </p>
            <p style={{ fontSize:13,color:TEXT_MUTED,margin:'0 0 20px',textAlign:'center',lineHeight:1.6 }}>
              {isCreator ? '你是管理者，退出後管理權限將自動轉移給加入時間第二早的成員' : '退出後可再用邀請碼重新加入'}
            </p>
            <div style={{ display:'flex',gap:10 }}>
              <button onClick={() => setShowLeaveConfirm(false)}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,
                  border:`1px solid ${BORDER}`,background:'var(--card)',
                  fontSize:14,cursor:'pointer',color:TEXT_SECONDARY }}>取消</button>
              <button onClick={handleLeave} disabled={actionLoading}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,border:'none',
                  background:DANGER,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer' }}>
                {actionLoading ? '處理中…' : '確認退出'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 解散確認 */}
      {showDisbandConfirm && (
        <div style={overlayStyle} onClick={() => setShowDisbandConfirm(false)}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <p style={{ fontSize:16,fontWeight:600,color:TEXT_MAIN,margin:'0 0 8px',textAlign:'center' }}>
              確定要解散「{team?.name}」？
            </p>
            <p style={{ fontSize:13,color:TEXT_MUTED,margin:'0 0 20px',textAlign:'center',lineHeight:1.6 }}>
              所有成員都會被移出，無法復原
            </p>
            <div style={{ display:'flex',gap:10 }}>
              <button onClick={() => setShowDisbandConfirm(false)}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,
                  border:`1px solid ${BORDER}`,background:'var(--card)',
                  fontSize:14,cursor:'pointer',color:TEXT_SECONDARY }}>取消</button>
              <button onClick={handleDisband} disabled={actionLoading}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,border:'none',
                  background:DANGER,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer' }}>
                {actionLoading ? '處理中…' : '確認解散'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 踢人確認 */}
      {kickTarget && (
        <div style={overlayStyle} onClick={() => setKickTarget(null)}>
          <div style={modalStyle} onClick={e => e.stopPropagation()}>
            <p style={{ fontSize:16,fontWeight:600,color:TEXT_MAIN,margin:'0 0 8px',textAlign:'center' }}>
              確定要將「{kickTarget.name}」踢出戰隊？
            </p>
            <div style={{ display:'flex',gap:10,marginTop:20 }}>
              <button onClick={() => setKickTarget(null)}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,
                  border:`1px solid ${BORDER}`,background:'var(--card)',
                  fontSize:14,cursor:'pointer',color:TEXT_SECONDARY }}>取消</button>
              <button onClick={() => handleKick(kickTarget.user_id)} disabled={actionLoading}
                style={{ flex:1,padding:'12px',borderRadius:RADIUS.sm,border:'none',
                  background:DANGER,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer' }}>
                {actionLoading ? '處理中…' : '確認踢出'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const overlayStyle = {
  position:'fixed',inset:0,background:'var(--overlay)',
  display:'flex',alignItems:'center',justifyContent:'center',zIndex:1000,padding:20,
}
const modalStyle = {
  background:'var(--card)',borderRadius:RADIUS.card,padding:24,width:'100%',maxWidth:340,
}
