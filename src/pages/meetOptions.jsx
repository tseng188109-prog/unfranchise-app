// meetOptions.jsx — 首頁「1 個邀約」的三個選擇（輕鬆、一般、事業）
//   每一位：難度、名字、推薦理由；打開的那一位多了「走到哪一步」、可以這樣問、邀了記下來
//   事業那一位多一顆「找推薦人一起二對一」：產生一段話，複製或用 LINE 傳
//   名單太少（能推薦的不到 5 位）：幫他想可以加誰
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'
import { SayBox } from './actionPicker'
import { STAGES } from '../lib/meetPick'
import { pairText } from '../lib/inviteActions'
import {
  PRIMARY, PRIMARY_SOFT, TEXT_MAIN, TEXT_SECONDARY, TEXT_MUTED, BORDER, RADIUS,
  ACCENT_GREEN_SOFT, ACCENT_GREEN_TEXT, ACCENT_YELLOW_SOFT, ACCENT_YELLOW_TEXT, ORANGE, ORANGE_SOFT, ORANGE_TEXT,
} from './designTokens'

const LV_TONE = {
  easy: { bg: ACCENT_GREEN_SOFT, fg: ACCENT_GREEN_TEXT },
  mid: { bg: PRIMARY_SOFT, fg: PRIMARY },
  biz: { bg: ORANGE_SOFT, fg: ORANGE_TEXT },
}
function today() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }) }

// 走到哪一步：走過的淡綠、現在這一步橘色實心、下一步橘色空心
export function Ladder({ now }) {
  return (
    <div role="list" aria-label="走到哪一步" style={{ display: 'flex', marginTop: 8 }}>
      {STAGES.map((st, i) => {
        const done = i < now, cur = i === now, next = i === now + 1
        return (
          <div role="listitem" key={st} aria-current={cur ? 'step' : undefined}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
            {i < STAGES.length - 1 && <span style={{ position: 'absolute', top: 4, left: '50%', width: '100%', height: 2, background: done ? '#BFDCCB' : 'var(--border)' }} />}
            <span style={{ position: 'relative', zIndex: 1, boxSizing: 'border-box', width: 10, height: 10, borderRadius: 5,
              background: cur ? ORANGE : next ? 'var(--card)' : done ? '#BFDCCB' : 'var(--border)',
              border: next ? `2px solid ${ORANGE}` : 'none', boxShadow: cur ? `0 0 0 3px ${ORANGE_SOFT}` : 'none' }} />
            <span style={{ fontSize: 10, marginTop: 4, whiteSpace: 'nowrap', color: cur || next ? ORANGE_TEXT : TEXT_MUTED, fontWeight: cur || next ? 700 : 400 }}>{st}</span>
          </div>
        )
      })}
    </div>
  )
}

const smallBtn = { fontSize: 13, fontWeight: 600, borderRadius: RADIUS.sm, padding: '8px 12px', cursor: 'pointer' }

export function MeetOption({ level, label, contact: c, open, often, stage, onOpen, onName, say, onSaveSay, fav, keyNote,
  onInvite, onPair, asking, onSkip, onSkipBecause, onSkipCancel, children }) {
  const tone = LV_TONE[level]
  return (
    <div role="group" aria-label={`${label}：${c.name}`} onClick={open ? undefined : onOpen}
      style={{ border: `1px solid ${open ? 'var(--orange-border)' : BORDER}`, background: open ? 'var(--sub)' : 'var(--card)',
        borderRadius: RADIUS.md, padding: '10px 12px', marginTop: 8, cursor: open ? 'default' : 'pointer' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: RADIUS.pill, background: tone.bg, color: tone.fg }}>{label}</span>
        <span onClick={e => { e.stopPropagation(); onName() }}
          style={{ fontSize: 15, fontWeight: 600, color: PRIMARY, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>{c.name}</span>
        {often && <span style={{ fontSize: 10.5, fontWeight: 700, color: ACCENT_YELLOW_TEXT, background: ACCENT_YELLOW_SOFT, padding: '1px 7px', borderRadius: RADIUS.pill }}>你常約成這種</span>}
        {!asking && <button type="button" onClick={e => { e.stopPropagation(); onSkip() }}
          style={{ marginLeft: 'auto', background: 'none', border: 'none', color: TEXT_SECONDARY, fontSize: 12, padding: 0, cursor: 'pointer' }}>換一位</button>}
      </div>
      <div style={{ fontSize: 12.5, color: TEXT_SECONDARY, marginTop: 4, lineHeight: 1.55 }}>{(c.is_top10 ? '首選 10：' : '') + c.pickWhy.text}</div>
      {open && (
        <>
          <Ladder now={stage} />
          <SayBox say={say} onSave={onSaveSay} compact />
          {fav && <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginTop: 6 }}>可以聊：你自己用{fav.name}{fav.note ? '，' + fav.note : ''}</div>}
          {keyNote}
          {c.last_quote && (
            <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 2, fontStyle: 'italic', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>上次對方說：「{c.last_quote}」</div>
          )}
          {!asking && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <button type="button" onClick={onInvite} style={{ ...smallBtn, background: ORANGE, color: '#fff', border: 'none' }}>邀了，記下來</button>
              {onPair && <button type="button" onClick={onPair} style={{ ...smallBtn, background: 'var(--card)', color: PRIMARY, border: '1px solid var(--border2)' }}>找推薦人一起二對一</button>}
            </div>
          )}
        </>
      )}
      {asking && (
        <div role="group" aria-label="為什麼換一位" onClick={e => e.stopPropagation()}
          style={{ marginTop: 8, padding: '10px 12px', background: 'var(--card)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.md }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: TEXT_MAIN, marginBottom: 8 }}>為什麼想換掉{c.name}？</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[['logged', '已經約了或邀過，忘了記'], ['snooze', '這陣子先不約他（14 天後再推薦）'], ['today', '只是今天想換一位']].map(([k, txt]) => (
              <button key={k} type="button" onClick={() => onSkipBecause(k)}
                style={{ textAlign: 'left', background: 'var(--sub)', border: `1px solid ${BORDER}`, borderRadius: RADIUS.sm, padding: '8px 10px', fontSize: 13, color: TEXT_MAIN, cursor: 'pointer' }}>
                {txt}
              </button>
            ))}
            <button type="button" onClick={onSkipCancel} style={{ alignSelf: 'flex-start', background: 'none', border: 'none', color: TEXT_MUTED, fontSize: 12, padding: '2px 0', cursor: 'pointer' }}>先不換</button>
          </div>
        </div>
      )}
      {children}
    </div>
  )
}

const IDEAS = ['最近 IG 聊過的朋友', '很久沒聯絡的同學', '同事或以前的同事', '常去的店的老闆']
export function FewNamesBox({ count, onAdd }) {
  return (
    <div role="group" aria-label="名單裡可以約的人還不多"
      style={{ marginTop: 8, padding: '10px 12px', borderRadius: RADIUS.md, background: ACCENT_GREEN_SOFT, border: '1px solid #BFDCCB' }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: ACCENT_GREEN_TEXT }}>名單裡可以約的人還不多（{count} 位）</div>
      <div style={{ fontSize: 12.5, color: TEXT_SECONDARY, marginTop: 4, lineHeight: 1.55 }}>邀約要有人可以邀。今天先想一位，加進名單也算往前一步：</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {IDEAS.map(t => <span key={t} style={{ fontSize: 12, padding: '5px 10px', borderRadius: RADIUS.pill, border: `1px solid ${BORDER}`, background: 'var(--card)', color: TEXT_MAIN }}>{t}</span>)}
      </div>
      <button type="button" onClick={onAdd}
        style={{ ...smallBtn, marginTop: 8, background: ACCENT_GREEN_TEXT, color: 'var(--card)', border: 'none' }}>＋ 加一位到名單</button>
    </div>
  )
}

// 找推薦人一起二對一：推薦人只拿得到名字（專用查詢），這段話由你自己傳，App 不會幫你傳
export function PairSheet({ userId, contact, onClose }) {
  const [refName, setRefName] = useState(null)
  const [draft, setDraft] = useState(null) // 自己改過才有
  const text = draft !== null ? draft : pairText(refName || '', contact, today())
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data } = await supabase.from('users').select('referrer_id').eq('id', userId).single()
        if (!data || !data.referrer_id) { if (alive) setRefName(''); return }
        const { data: refs } = await supabase.rpc('get_people_names', { p_ids: [data.referrer_id] })
        if (alive) setRefName(refs && refs[0] && refs[0].name ? refs[0].name : '')
      } catch { if (alive) setRefName('') }
    })()
    return () => { alive = false }
  }, [userId])
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* 不能複製就算了 */ }
  }
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label="找推薦人一起二對一" onClick={e => e.stopPropagation()}
        style={{ background: 'var(--card)', width: '100%', maxWidth: 520, borderRadius: '18px 18px 0 0', padding: '18px 18px 26px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: TEXT_MAIN }}>找推薦人一起二對一</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: TEXT_MUTED, fontSize: 13, cursor: 'pointer' }}>關閉</button>
        </div>
        <div style={{ fontSize: 12, color: TEXT_MUTED, margin: '4px 0 12px' }}>
          {refName ? `傳給你的推薦人：${refName}` : '傳給團隊裡的夥伴，請他陪你一起'}
        </div>
        <textarea value={text} onChange={e => setDraft(e.target.value)} aria-label="要傳的話" rows={4}
          style={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${BORDER}`, borderRadius: RADIUS.md, padding: '10px 12px', fontSize: 14, lineHeight: 1.7,
            color: TEXT_MAIN, background: 'var(--card)', fontFamily: 'inherit', resize: 'vertical', outline: 'none' }} />
        <div style={{ fontSize: 12, color: TEXT_MUTED, margin: '6px 0 14px' }}>可以直接改上面的字。</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={copy} style={{ ...smallBtn, flex: 1, padding: 13, background: 'var(--card)', color: PRIMARY, border: '1px solid var(--border2)' }}>{copied ? '複製好了' : '複製'}</button>
          <a href={'https://line.me/R/share?text=' + encodeURIComponent(text)} target="_blank" rel="noreferrer"
            style={{ ...smallBtn, flex: 1, padding: 13, background: '#06C755', color: '#fff', border: 'none', textAlign: 'center', textDecoration: 'none' }}>用 LINE 傳</a>
        </div>
        {refName === '' && <div style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 12, lineHeight: 1.6 }}>沒有推薦人的話，一樣可以複製，傳給團隊裡任何一位夥伴。</div>}
      </div>
    </div>
  )
}
