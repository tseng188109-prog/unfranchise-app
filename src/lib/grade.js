// 名單分成 A／B／C／D（照 LevelUP「高效跟進 30 名單」），App 從熟悉度＋需求度＋最近有沒有聊過自動算，不用另外選。
// 對照表（2026-12-03 YU 確認）：
//            大四   大三   大一、大二、還沒選
//   茶葉蛋     A      A      B
//   荷包蛋     A      B      B
//   生雞蛋     C      C      30 天內聊過 C，沒聊過 D
//   熟悉度還沒選：還沒分
// A 剛好就是 App 建議「直接法」的三種（茶葉蛋大三、大四，荷包蛋大四）。
export const GRADES = {
  A: { key: 'A', label: '先跟進', desc: '關係好、有需求、有意願的人。', bg: '#2F7A52' },
  B: { key: 'B', label: '建立穩定互動', desc: '熟、有興趣，但不常見面或還沒明顯的需要。', bg: '#2457D6' },
  C: { key: 'C', label: '定期關心，多了解他', desc: '常聊但不熟，或不熟但有需要。', bg: '#D98A1C' },
  D: { key: 'D', label: '先慢慢熟起來', desc: '很陌生、暫時沒需要，也很久沒聊了。', bg: '#B9B4AA' },
}
export const GRADE_ORDER = ['A', 'B', 'C', 'D']
const RECENT_DAYS = 30

function recentlyTalked(contact, now = Date.now()) {
  const t = contact.last_interacted_at ? Date.parse(contact.last_interacted_at)
    : contact.last_contact_date ? Date.parse(contact.last_contact_date + 'T12:00:00+08:00') : NaN
  return Number.isFinite(t) && now - t <= RECENT_DAYS * 86400000
}

// 回傳 'A' | 'B' | 'C' | 'D' | null（null＝還沒分：熟悉度沒選）
export function gradeOf(contact, now) {
  if (!contact) return null
  const egg = contact.egg_type, need = contact.need_level
  if (!egg) return null
  const high = need === '大三' || need === '大四'
  if (egg === '茶葉蛋') return high ? 'A' : 'B'
  if (egg === '荷包蛋') return need === '大四' ? 'A' : 'B'
  if (egg === '生雞蛋') return high ? 'C' : (recentlyTalked(contact, now) ? 'C' : 'D')
  return null
}

// 還沒分好：熟悉度或需求度有一個沒選（先分好 30 位要補的人）
export function needsSorting(contact) {
  return !!contact && !contact.is_archived && (!contact.egg_type || !contact.need_level)
}

export const EGGS = [
  { value: '茶葉蛋', desc: '很熟' },
  { value: '荷包蛋', desc: '半熟' },
  { value: '生雞蛋', desc: '不熟' },
]

// 先分好 30 位：從最近聊過的人開始排
export const SORT_GOAL = 30
export function daysAgoText(c) {
  const t = c.last_interacted_at ? Date.parse(c.last_interacted_at) : c.last_contact_date ? Date.parse(c.last_contact_date + 'T12:00:00+08:00') : NaN
  if (Number.isFinite(t)) {
    const d = Math.floor((Date.now() - t) / 86400000)
    return d <= 0 ? '今天聊過' : d === 1 ? '昨天聊過' : d < 7 ? `${d} 天前聊過` : d < 30 ? `${Math.floor(d / 7)} 週前聊過` : '很久沒聊了'
  }
  return '還沒聊過'
}
export function sortQueue(contacts) {
  const ts = c => (c.last_interacted_at ? Date.parse(c.last_interacted_at) : c.last_contact_date ? Date.parse(c.last_contact_date + 'T12:00:00+08:00') : 0) || 0
  return (contacts || []).filter(needsSorting).sort((a, b) => (ts(b) - ts(a)) || String(b.created_at || '').localeCompare(String(a.created_at || '')))
}

