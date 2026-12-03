// gradeUi.jsx — 名單分級 A／B／C／D 的畫面零件，加上「先分好 30 位」
//   EggNeedChips：熟悉度、需求度各一排小按鈕（見完了、記一次邀約、先分好 30 位、一次加好幾位共用）
//   GradeBadge：頭像右下角的分級小圓點
//   GradeResult：「→ A 先跟進」
//   GradeInfoSheet：「A B C D 是什麼？」
//   SortThirtySheet：先分好 30 位
import { useMemo, useState } from 'react'
import { supabase } from '../supabase'
import { gradeOf, GRADES, GRADE_ORDER, EGGS, SORT_GOAL, sortQueue, daysAgoText } from '../lib/grade'
import { eggNeedPatch } from '../lib/eggNeed'
import { NEED_LEVELS } from './needLevelPicker'
import { shakeJar } from './jarData'
import { PRIMARY, PRIMARY_SOFT, TEXT_MAIN, TEXT_MUTED, TEXT_SECONDARY, BORDER, RADIUS, SUBCARD_BG, ACCENT_YELLOW_TEXT,
  getEggColor, getEggBg } from './designTokens'


const chipBase = { fontSize: 12.5, padding: '5px 11px', borderRadius: RADIUS.pill, cursor: 'pointer', whiteSpace: 'nowrap', margin: '0 6px 6px 0', background: 'var(--card)' }
const rowLabel = { fontSize: 11, color: TEXT_MUTED, width: 40, flexShrink: 0, paddingTop: 6 }

export function EggNeedChips({ egg, need, onEgg, onNeed, showEgg = true, showNeed = true, longLabels = false }) {
  const [help, setHelp] = useState(false)
  return (
    <div>
      {showEgg && (
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <span style={rowLabel}>熟悉度</span>
          <div style={{ display: 'flex', flexWrap: 'wrap' }}>
            {EGGS.map(e => {
              const on = egg === e.value
              return (
                <button key={e.value} type="button" aria-pressed={on} onClick={() => onEgg(on ? '' : e.value)}
                  style={{ ...chipBase, border: `1.5px solid ${on ? getEggColor(e.value) : 'var(--border2)'}`,
                    background: on ? getEggBg(e.value) : 'var(--card)', color: on ? getEggColor(e.value) : TEXT_MAIN, fontWeight: on ? 600 : 400 }}>
                  {e.value}{longLabels ? ` ${e.desc}` : ''}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {showNeed && (
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          <span style={rowLabel}>需求度</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
            {NEED_LEVELS.map(n => {
              const on = need === n.value
              return (
                <button key={n.value} type="button" aria-pressed={on} onClick={() => onNeed(on ? '' : n.value)}
                  style={{ ...chipBase, border: `1.5px solid ${on ? PRIMARY : 'var(--border2)'}`,
                    background: on ? PRIMARY_SOFT : 'var(--card)', color: on ? PRIMARY : TEXT_MAIN, fontWeight: on ? 600 : 400 }}>
                  {n.value}{longLabels ? ` ${n.desc}` : ''}
                </button>
              )
            })}
            <button type="button" onClick={() => setHelp(v => !v)}
              style={{ background: 'none', border: 'none', padding: '0 0 6px', fontSize: 12, color: PRIMARY, cursor: 'pointer' }}>
              {help ? '收起' : '年級是什麼？'}
            </button>
          </div>
        </div>
      )}
      {showNeed && help && (
        <div style={{ background: SUBCARD_BG, borderRadius: RADIUS.md, padding: '8px 10px', margin: '0 0 6px', fontSize: 12, color: TEXT_SECONDARY, lineHeight: 1.65 }}>
          他說過或做過什麼？符合哪句就選，都符合就選高的。
          {NEED_LEVELS.map(n => <div key={n.value}><b style={{ color: TEXT_MAIN, fontWeight: 600 }}>{n.value} {n.desc}</b>：{n.hint}</div>)}
        </div>
      )}
    </div>
  )
}

export function GradeBadge({ grade, size = 19 }) {
  if (!grade) return null
  const g = GRADES[grade]
  return (
    <span aria-label={`${grade} 級：${g.label}`} title={`${grade} ${g.label}`}
      style={{ position: 'absolute', right: -4, bottom: -3, width: size, height: size, borderRadius: '50%', background: g.bg, color: '#fff',
        fontSize: Math.round(size * 0.58), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--card)', boxSizing: 'content-box' }}>
      {grade}
    </span>
  )
}

export function GradeResult({ grade, suffix }) {
  if (!grade) return null
  const g = GRADES[grade]
  return (
    <div style={{ fontSize: 12.5, fontWeight: 700, color: g.bg === '#B9B4AA' ? TEXT_SECONDARY : g.bg, marginTop: 2 }}>
      → {grade} {g.label}{suffix ? <span style={{ color: TEXT_MUTED, fontWeight: 400, marginLeft: 8 }}>{suffix}</span> : null}
    </div>
  )
}

function Sheet({ title, right, onClose, children, label }) {
  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label={label || title} onClick={e => e.stopPropagation()}
        style={{ background: 'var(--page)', width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto',
          borderRadius: '18px 18px 0 0', padding: '16px 16px 28px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: TEXT_MAIN }}>{title}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: TEXT_MUTED, fontSize: 13, cursor: 'pointer' }}>{right || '關閉'}</button>
        </div>
        {children}
      </div>
    </div>
  )
}

const dot = g => ({ display: 'inline-flex', width: 22, height: 22, borderRadius: '50%', background: GRADES[g].bg, color: '#fff', fontWeight: 800, fontSize: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 })

export function GradeInfoSheet({ onClose }) {
  const td = { border: `1px solid ${BORDER}`, padding: '7px 5px', textAlign: 'center', fontSize: 12.5, color: TEXT_MAIN }
  const th = { ...td, background: SUBCARD_BG, color: TEXT_SECONDARY, fontWeight: 600 }
  return (
    <Sheet title="名單分成 A B C D" onClose={onClose}>
      <div style={{ fontSize: 12, color: TEXT_SECONDARY, lineHeight: 1.6, marginBottom: 6 }}>說法照 LevelUP 課程「高效跟進 30 名單」。App 從熟悉度、需求度和最近有沒有聊過自動算，不用另外選。</div>
      {GRADE_ORDER.map(k => (
        <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 9 }}>
          <span style={dot(k)}>{k}</span>
          <div><div style={{ fontSize: 13.5, fontWeight: 600, color: TEXT_MAIN }}>{GRADES[k].label}</div><div style={{ fontSize: 12, color: TEXT_SECONDARY, lineHeight: 1.55 }}>{GRADES[k].desc}</div></div>
        </div>
      ))}
      <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 14, background: 'var(--card)' }}>
        <tbody>
          <tr><th style={th}></th><th style={th}>大四</th><th style={th}>大三</th><th style={th}>大一、大二<br />還沒選</th></tr>
          <tr><th style={th}>茶葉蛋</th><td style={td}><span style={dot('A')}>A</span></td><td style={td}><span style={dot('A')}>A</span></td><td style={td}><span style={dot('B')}>B</span></td></tr>
          <tr><th style={th}>荷包蛋</th><td style={td}><span style={dot('A')}>A</span></td><td style={td}><span style={dot('B')}>B</span></td><td style={td}><span style={dot('B')}>B</span></td></tr>
          <tr><th style={th}>生雞蛋</th><td style={td}><span style={dot('C')}>C</span></td><td style={td}><span style={dot('C')}>C</span></td><td style={td}>30 天內聊過 C<br />沒聊過 D</td></tr>
          <tr><th style={th}>熟悉度<br />還沒選</th><td style={{ ...td, color: ACCENT_YELLOW_TEXT }} colSpan={3}>還沒分</td></tr>
        </tbody>
      </table>
      <div style={{ fontSize: 11.5, color: TEXT_MUTED, lineHeight: 1.6, marginTop: 10 }}>
        A 就是 App 建議「直接法」的人。改了熟悉度或需求度，分級就跟著變。每個團隊用法不同，帶你的夥伴可以跟你一起看。
      </div>
    </Sheet>
  )
}

// 先分好 30 位：從最近聊過的人開始，每人點熟悉度、需求度，點了就存
export function SortThirtySheet({ contacts, onClose, onChanged }) {
  // 打開那一刻排好順序，分的過程中不跳動
  const [queue] = useState(() => sortQueue(contacts).slice(0, 60))
  const [vals, setVals] = useState({}) // id → { egg, need }
  const [skipped, setSkipped] = useState({})
  const [err, setErr] = useState('')
  const byId = useMemo(() => new Map(queue.map(c => [c.id, c])), [queue])
  const doneIds = Object.keys(vals).filter(id => { const c = byId.get(id); const v = vals[id]; return c && (v.egg || c.egg_type) && (v.need || c.need_level) })
  const done = doneIds.length
  const shown = queue.filter(c => !skipped[c.id]).slice(0, SORT_GOAL)

  async function pick(c, field, value) {
    const cur = vals[c.id] || { egg: c.egg_type || '', need: c.need_level || '' }
    const nextV = { ...cur, [field]: value }
    setVals(v => ({ ...v, [c.id]: nextV }))
    const patch = eggNeedPatch(c, { egg_type: nextV.egg || null, need_level: nextV.need || null })
    const { error } = await supabase.from('contacts').update(patch).eq('id', c.id)
    if (error) { setErr('沒存成功，再點一次試試'); return }
    setErr('')
    Object.assign(c, patch)
    if (patch.need_level === '大四') shakeJar()
    onChanged?.()
  }

  return (
    <Sheet title="先分好 30 位" right="先到這裡" onClose={onClose}>
      <div style={{ fontSize: 12, color: TEXT_SECONDARY, lineHeight: 1.6, margin: '0 0 10px' }}>每人點兩下：你們多熟、他現在多需要。分好了，首頁才知道先推薦誰。點了就存好。</div>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: TEXT_MAIN }}>已分好 {Math.min(done, SORT_GOAL)}／{Math.min(SORT_GOAL, queue.length)}</div>
      <div style={{ height: 6, background: 'var(--border)', borderRadius: 99, marginTop: 6 }}>
        <div style={{ width: `${Math.min(100, Math.round(done / Math.max(1, Math.min(SORT_GOAL, queue.length)) * 100))}%`, height: '100%', background: PRIMARY, borderRadius: 99, transition: 'width .3s' }} />
      </div>
      {err && <div style={{ color: '#C0392B', fontSize: 13, marginTop: 8 }}>{err}</div>}
      {queue.length === 0 && (
        <div style={{ background: 'var(--card)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.lg, padding: 14, marginTop: 10, fontSize: 14, color: TEXT_MAIN }}>名單裡的人都分好了。</div>
      )}
      {shown.map(c => {
        const v = vals[c.id] || { egg: c.egg_type || '', need: c.need_level || '' }
        const isDone = doneIds.includes(c.id)
        const g = gradeOf({ ...c, egg_type: v.egg || null, need_level: v.need || null })
        return (
          <div key={c.id} data-sort-row={c.name}
            style={{ background: 'var(--card)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.lg, padding: '11px 12px', marginTop: 8, opacity: isDone ? 0.75 : 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: TEXT_MAIN, marginBottom: 6 }}>
              {c.name} <span style={{ fontSize: 11.5, color: TEXT_MUTED, fontWeight: 400 }}>· {daysAgoText(c)}</span>
            </div>
            <EggNeedChips egg={v.egg} need={v.need} longLabels
              onEgg={x => pick(c, 'egg', x)} onNeed={x => pick(c, 'need', x)} />
            {g ? <GradeResult grade={g} suffix="已存" /> : (
              <div style={{ textAlign: 'right' }}>
                <button type="button" onClick={() => setSkipped(s => ({ ...s, [c.id]: true }))}
                  style={{ background: 'none', border: 'none', fontSize: 12, color: PRIMARY, cursor: 'pointer', padding: 0 }}>不知道，跳過 ›</button>
              </div>
            )}
          </div>
        )
      })}
      <div style={{ fontSize: 11.5, color: TEXT_MUTED, lineHeight: 1.6, marginTop: 10 }}>
        需求度是他說過或做過什麼：提過不滿就是大二、在問相關的事就是大三。只知道熟悉度也可以先點，需求度之後再補。
      </div>
      <button onClick={onClose}
        style={{ width: '100%', marginTop: 12, padding: 12, border: 'none', borderRadius: RADIUS.md, background: PRIMARY, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
        {done >= SORT_GOAL ? '分好 30 位了，完成' : '先到這裡'}
      </button>
    </Sheet>
  )
}
