// actionPicker.jsx — 「邀了什麼／約什麼」的選單（記一次邀約、約見面、見完面約下一次共用）
//   你常用的（自己寫過兩次以上）→ 輕鬆、產品、事業三排（每排先露 3 個，按「更多」看全部）
//   點了動作可以補一句；都不是就在「更多」最下面自己寫
//   SayBox：「可以這樣問」，可以複製、改成自己的說法（存在帳號設定，只有自己看得到）
import { useState } from 'react'
import { IconX } from '@tabler/icons-react'
import { ACTION_GROUPS, FIRST_PER_GROUP, splitPlan, joinPlan } from '../lib/inviteActions'
import {
  PRIMARY, PRIMARY_SOFT, TEXT_MAIN, TEXT_SECONDARY, TEXT_MUTED, BORDER, SUBCARD_BG, RADIUS,
  ACCENT_GREEN_TEXT, ACCENT_GREEN_SOFT, ACCENT_YELLOW_SOFT, ACCENT_YELLOW_TEXT,
} from './designTokens'

export function Chip({ on, onClick, children, dashed, tone }) {
  const green = tone === 'green'
  return (
    <button type="button" onClick={onClick}
      style={{ border: `1px ${dashed ? 'dashed' : 'solid'} ${on ? (green ? ACCENT_GREEN_TEXT : PRIMARY) : 'var(--border2)'}`,
        background: on ? (green ? ACCENT_GREEN_SOFT : PRIMARY_SOFT) : 'transparent',
        color: on ? (green ? ACCENT_GREEN_TEXT : PRIMARY) : (dashed ? TEXT_MUTED : TEXT_MAIN),
        borderRadius: RADIUS.pill, padding: '5px 12px', fontSize: 12, fontWeight: on ? 600 : 500, cursor: 'pointer',
        margin: '0 6px 6px 0', whiteSpace: 'nowrap' }}>
      {children}
    </button>
  )
}

const inputBox = { padding: '9px 12px', borderRadius: RADIUS.sm, border: `1px solid ${BORDER}`, fontSize: 13, outline: 'none',
  background: 'var(--card)', color: TEXT_MAIN, boxSizing: 'border-box', width: '100%' }
const groupLabel = { fontSize: 11, color: TEXT_MUTED, margin: '4px 0 6px' }

// value：存起來的字（「體驗產品」「體驗產品：知覺優格」或自己寫的）
// inactive：選了活動，動作都不亮
// compact：先只露一排（建議的，沒有建議就每組第一個），按「更多」才展開三排（見完了用，頁面短一點）
export function ActionPicker({ value, onChange, suggested = [], typed = [], onHideTyped, inactive, compact = false }) {
  const v = inactive ? '' : String(value || '')
  const sp = splitPlan(v)
  const chip = sp.chip
  const typedOn = !chip && typed.includes(v) ? v : null
  const free = !chip && !typedOn ? v : ''
  const [more, setMore] = useState(() => !!free)
  const open = more || !!free
  const toggleChip = a => onChange(chip === a ? '' : a)
  return (
    <div>
      {typed.length > 0 && (
        <>
          <div style={groupLabel}>你常用的</div>
          <div style={{ display: 'flex', flexWrap: 'wrap' }}>
            {typed.map(t => (
              <span key={t} style={{ display: 'inline-flex', alignItems: 'center', margin: '0 6px 6px 0', borderRadius: RADIUS.pill,
                border: `1px solid ${typedOn === t ? ACCENT_YELLOW_TEXT : 'var(--border2)'}`, background: typedOn === t ? ACCENT_YELLOW_SOFT : 'transparent' }}>
                <button type="button" onClick={() => onChange(typedOn === t ? '' : t)}
                  style={{ background: 'none', border: 'none', padding: '5px 4px 5px 12px', fontSize: 12, fontWeight: typedOn === t ? 600 : 500,
                    color: typedOn === t ? ACCENT_YELLOW_TEXT : TEXT_MAIN, cursor: 'pointer' }}>{t}</button>
                {onHideTyped && (
                  <button type="button" aria-label={`從你常用的拿掉${t}`} onClick={() => { if (typedOn === t) onChange(''); onHideTyped(t) }}
                    style={{ background: 'none', border: 'none', padding: '5px 9px 5px 2px', display: 'flex', cursor: 'pointer', color: TEXT_MUTED }}>
                    <IconX size={12} stroke={2} />
                  </button>
                )}
              </span>
            ))}
          </div>
        </>
      )}
      {compact && !open && (
        <div style={{ display: 'flex', flexWrap: 'wrap' }}>
          {[...new Set([...(suggested.length ? suggested : ACTION_GROUPS.map(g => g.actions[0])), ...(chip ? [chip] : [])])].map(a => (
            <Chip key={a} on={chip === a} tone={suggested.includes(a) ? 'green' : undefined} onClick={() => toggleChip(a)}>
              {a}{suggested.includes(a) && chip !== a ? ' · 建議' : ''}
            </Chip>
          ))}
          <Chip dashed onClick={() => setMore(true)}>更多</Chip>
        </div>
      )}
      {!(compact && !open) && ACTION_GROUPS.map(g => {
        const shown = open ? g.actions : g.actions.filter((a, i) => i < FIRST_PER_GROUP || a === chip || suggested.includes(a))
        return (
          <div key={g.key}>
            <div style={groupLabel}>{g.label}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap' }}>
              {shown.map(a => (
                <Chip key={a} on={chip === a} tone={suggested.includes(a) ? 'green' : undefined} onClick={() => toggleChip(a)}>
                  {a}{suggested.includes(a) && chip !== a ? ' · 建議' : ''}
                </Chip>
              ))}
              {!open && shown.length < g.actions.length && <Chip dashed onClick={() => setMore(true)}>更多</Chip>}
            </div>
          </div>
        )
      })}
      {chip && (
        <>
          <input value={sp.extra} onChange={e => onChange(joinPlan(chip, e.target.value))} placeholder="補充一下（可以不填）"
            aria-label="補充一下" maxLength={40} style={{ ...inputBox, marginTop: 4 }} />
          {sp.extra.trim() && <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 5 }}>會記成：{v}</div>}
        </>
      )}
      {open
        ? <input value={free} onChange={e => onChange(e.target.value)} placeholder="或自己寫" aria-label="或自己寫" maxLength={60}
            style={{ ...inputBox, marginTop: chip ? 8 : 4 }} />
        : !chip && <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 2 }}>都不是？按「更多」可以自己寫。</div>}
    </div>
  )
}

const btn = { fontSize: 12, fontWeight: 600, color: PRIMARY, border: '1px solid var(--border2)', background: 'var(--card)',
  borderRadius: RADIUS.sm, padding: '5px 10px', cursor: 'pointer' }
// 「可以這樣問」：say＝{ text, mine }；onSave(text) 存自己的說法，onSave('') 恢復原本的
export function SayBox({ say, onSave, compact }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  if (!say || !say.text) return null
  async function copy() {
    const t = say.text.replace(/^「|」$/g, '')
    try { await navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* 不能複製就算了 */ }
  }
  async function save(text) {
    if (saving) return
    setSaving(true)
    const ok = await onSave(text)
    setSaving(false)
    if (ok !== false) setEditing(false)
  }
  if (editing) {
    return (
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: 6 }}>可以這樣問（改成你的說法）</div>
        <textarea value={draft} onChange={e => setDraft(e.target.value)} aria-label="你的說法" rows={3} maxLength={300}
          style={{ ...inputBox, fontSize: 13, lineHeight: 1.7, resize: 'vertical', border: `1.5px solid ${PRIMARY}`, fontFamily: 'inherit' }} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          <button type="button" disabled={saving || !draft.trim()} onClick={() => save(draft)}
            style={{ ...btn, background: PRIMARY, color: '#fff', borderColor: PRIMARY, opacity: saving || !draft.trim() ? 0.6 : 1 }}>存成我的說法</button>
          {say.mine && <button type="button" disabled={saving} onClick={() => save('')} style={btn}>恢復原本的</button>}
          <button type="button" onClick={() => setEditing(false)} style={{ ...btn, color: TEXT_SECONDARY }}>取消</button>
        </div>
        <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 6 }}>只有你自己看得到，推薦人和夥伴看不到。</div>
      </div>
    )
  }
  return (
    <div style={{ background: compact ? 'var(--card)' : SUBCARD_BG, border: compact ? `1px solid ${BORDER}` : 'none', borderRadius: RADIUS.md, padding: compact ? '8px 10px' : '10px 12px', marginTop: compact ? 8 : 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: TEXT_SECONDARY, marginBottom: 3 }}>
        <span>可以這樣問</span>
        {say.mine && <span style={{ fontSize: 10.5, fontWeight: 700, color: ACCENT_YELLOW_TEXT, background: ACCENT_YELLOW_SOFT, padding: '0 7px', borderRadius: RADIUS.pill }}>你的說法</span>}
      </div>
      <div style={{ fontSize: 12.5, color: TEXT_MAIN, lineHeight: 1.65 }}>{say.text}</div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <button type="button" onClick={copy} style={btn}>{copied ? '複製好了' : '複製'}</button>
        {onSave && <button type="button" onClick={() => { setDraft(say.text); setEditing(true) }} style={btn}>改成我的說法</button>}
      </div>
    </div>
  )
}
