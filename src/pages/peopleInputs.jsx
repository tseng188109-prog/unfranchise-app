// peopleInputs.jsx — 一次寫好幾位：名字＋熟悉度（＋需求度），寫好一起加進名單
// 用在：想不到人（每題下面）、見完了「他有提到誰」、活動後「這場認識了誰」。
import { useState, useEffect } from 'react'
import { normText } from '../lib/searchText'
import { EggNeedChips } from './gradeUi'
import { emptyPerson, filledPeople, fetchNameSet, quickAddContacts } from './quickAdd'
import { TEXT_MAIN, TEXT_SECONDARY, TEXT_MUTED, BORDER, RADIUS, PRIMARY, ACCENT_YELLOW_SOFT, ACCENT_YELLOW_TEXT } from './designTokens'


const input = { width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: RADIUS.sm, border: `1px solid ${BORDER}`,
  fontSize: 14, outline: 'none', background: 'var(--card)', color: TEXT_MAIN, marginTop: 8 }

export function PeopleRows({ rows, setRows, nameSet, showNeed = true, addLabel = '＋ 再加一位', placeholder = '寫名字', label }) {
  const upd = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div>
      {rows.map((r, i) => {
        const dup = nameSet && r.name.trim() && nameSet.has(normText(r.name))
        const twice = r.name.trim() && rows.findIndex(x => normText(x.name) === normText(r.name)) !== i
        return (
          <div key={i}>
            <input value={r.name} aria-label={label ? `${label}，第 ${i + 1} 位` : `第 ${i + 1} 位的名字`}
              onChange={e => upd(i, { name: e.target.value })} placeholder={placeholder} style={input} />
            {(dup || twice) && (
              <div style={{ fontSize: 11.5, color: ACCENT_YELLOW_TEXT, background: ACCENT_YELLOW_SOFT, borderRadius: 8, padding: '5px 8px', marginTop: 6, lineHeight: 1.5 }}>
                {dup ? `名單裡已經有「${r.name.trim()}」，這位不會重複加。` : `上面已經寫過「${r.name.trim()}」了，只會加一次。`}是不同人的話，名字後面加個字分開，例如「{r.name.trim()} 咖啡店」。
              </div>
            )}
            {r.name.trim() && !dup && (
              <div style={{ marginTop: 6 }}>
                <EggNeedChips egg={r.egg} need={r.need} showNeed={showNeed}
                  onEgg={v => upd(i, { egg: v })} onNeed={v => upd(i, { need: v })} />
              </div>
            )}
          </div>
        )
      })}
      <button type="button" onClick={() => setRows(rows.concat([emptyPerson()]))}
        style={{ background: 'none', border: 'none', padding: 0, marginTop: 8, fontSize: 12.5, color: PRIMARY, fontWeight: 600, cursor: 'pointer' }}>
        {addLabel}
      </button>
    </div>
  )
}

// 活動辦完：這場認識了誰（加進名單的日子算活動那天，認識管道寫活動名稱）
export function EventPeopleSheet({ userId, event, onClose, onDone }) {
  const [rows, setRows] = useState([emptyPerson(), emptyPerson()])
  const [nameSet, setNameSet] = useState(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    let alive = true
    fetchNameSet(userId).then(s => { if (alive) setNameSet(s) }).catch(() => {})
    return () => { alive = false }
  }, [userId])
  const ppl = filledPeople(rows)
  const nNew = ppl.filter(p => !nameSet || !nameSet.has(normText(p.name))).length
  const md = `${Number(event.event_date.slice(5, 7))}/${Number(event.event_date.slice(8, 10))}`
  async function add() {
    if (!nNew || saving) return
    setSaving(true); setErr('')
    const r = await quickAddContacts(userId, ppl, { note: event.title, addedDate: event.event_date })
    setSaving(false)
    if (r.error) { setErr(r.error); return }
    onDone?.(r)
  }
  const btn = primary => ({ flex: 1, padding: 12, borderRadius: RADIUS.md, fontSize: 14, fontWeight: 600, cursor: 'pointer',
    border: primary ? 'none' : `1px solid ${BORDER}`, background: primary ? PRIMARY : 'var(--card)', color: primary ? '#fff' : TEXT_MAIN })
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label="這場認識了誰" onClick={e => e.stopPropagation()}
        style={{ background: 'var(--page)', width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '16px 16px 28px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: TEXT_MAIN }}>這場認識了誰</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: TEXT_MUTED, fontSize: 13, cursor: 'pointer' }}>關閉</button>
        </div>
        <div style={{ fontSize: 12, color: TEXT_SECONDARY, lineHeight: 1.6, margin: '6px 0 4px' }}>
          {event.title}（{md}）。認識管道會寫活動名稱，加進名單的日子算 {md}。
        </div>
        <PeopleRows rows={rows} setRows={setRows} nameSet={nameSet} placeholder="再寫一位" label="這場認識的人" />
        {err && <div style={{ color: '#C0392B', fontSize: 13, marginTop: 8 }}>{err}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button onClick={() => onDone?.({ added: [], skipped: [], none: true })} style={btn(false)}>沒有，不用了</button>
          <button onClick={add} disabled={!nNew || saving} style={{ ...btn(true), opacity: nNew && !saving ? 1 : 0.5 }}>
            {saving ? '加進名單中…' : nNew ? `加進名單（${nNew} 位）` : '加進名單'}
          </button>
        </div>
      </div>
    </div>
  )
}
