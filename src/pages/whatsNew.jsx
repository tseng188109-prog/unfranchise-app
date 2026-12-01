// 更新後第一次打開首頁：跳一張小卡說「這次新增了什麼」，每台裝置只跳一次
// 之後每次有大更新，改 WHATS_NEW 的 id 和內容就好
import { useState, useEffect } from 'react'
import { IconSparkles } from '@tabler/icons-react'
import { PRIMARY, PRIMARY_SOFT } from './designTokens'

const WHATS_NEW = {
  id: '2026-12-01',
  items: [
    '首頁「1 個邀約」挑人的理由變多了：快生日、問過產品、上次沒約成但過了一陣子、最近一直有在聊的人，都會被推薦，不會老是那幾位。',
    '按「換一位」會先問原因：忘了記可以直接補記；選「這陣子先不約他」，14 天內不會再推薦。',
    '推薦過沒去約的人會休息越來越久；今天的邀約做到了，推薦會先收起來。',
    '右上角鈴鐺的「約好的碰面」只列真的約好的見面，並寫出幾點、做什麼；只是該聯絡的人改列在「要跟進」，寫「該聯絡了」。',
  ],
}
const KEY = 'ufa_whatsnew_seen'

// isNewUser：剛註冊的人沒有「舊版」可以比，直接記成看過
export function WhatsNewCard({ ready, isNewUser }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!ready || window.__noWhatsNew) return
    let seen = null
    try { seen = localStorage.getItem(KEY) } catch { /* */ }
    if (seen === WHATS_NEW.id) return
    if (isNewUser) { try { localStorage.setItem(KEY, WHATS_NEW.id) } catch { /* */ } return }
    // 晚一點再跳：別的小卡（打氣、慶祝）正開著就先不跳，下次打開再說
    const t = setTimeout(() => { if (!document.querySelector('[role=dialog]')) setShow(true) }, 1500)
    return () => clearTimeout(t)
  }, [ready, isNewUser])
  if (!show) return null
  const close = () => { try { localStorage.setItem(KEY, WHATS_NEW.id) } catch { /* */ } setShow(false) }
  return (
    <div role="dialog" aria-label="這次更新了什麼" onClick={e => { if (e.target === e.currentTarget) close() }}
      style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', zIndex: 1500, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ background: 'var(--card)', borderRadius: '22px 22px 0 0', padding: '22px 20px 28px', width: '100%', maxWidth: 430, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ width: 36, height: 36, borderRadius: 12, background: PRIMARY_SOFT, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <IconSparkles size={20} stroke={1.8} color={PRIMARY} />
          </span>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>這次更新了什麼</div>
        </div>
        <ul style={{ margin: 0, padding: '0 0 0 18px', color: 'var(--text)', fontSize: 14, lineHeight: 1.8 }}>
          {WHATS_NEW.items.map(t => <li key={t} style={{ marginBottom: 4 }}>{t}</li>)}
        </ul>
        <button onClick={close}
          style={{ width: '100%', marginTop: 18, padding: '13px', borderRadius: 12, border: 'none', background: 'var(--primary)', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
          知道了
        </button>
      </div>
    </div>
  )
}
