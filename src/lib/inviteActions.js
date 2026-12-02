// inviteActions.js — 「邀了什麼」先寫好的動作（純計算，不連資料庫，方便測試）
//   分成輕鬆、產品、事業三排；點了動作可以補一句，存成「動作：補充」（例如「體驗產品：知覺優格」）
//   算不算「邀約評估事業」照先點的那顆動作：補充的字不影響
//   完全自己寫的：有「一對一會談、說明會…」這類字眼才算評估事業
import { addDays, dowOf } from './rhythm.js'

export const ACTION_GROUPS = [
  { key: 'easy', label: '輕鬆', actions: ['見面聊聊', '約聚餐', '一起運動或散步', '取貨或送東西', '慶生', '視訊聊聊'] },
  { key: 'product', label: '產品', actions: ['體驗產品', '送試用包', '逛網站', '線上影片', '約看居家購物清單', '產品體驗會'] },
  { key: 'biz', label: '事業', actions: ['一對一會談', '二對一會談', '三方通話', '家庭事業說明會', '事業說明會'] },
]
export const ALL_ACTIONS = ACTION_GROUPS.flatMap(g => g.actions)
export const FIRST_PER_GROUP = 3
export const PLAN_SEP = '：'
// 跟 jar.js 的 BIZ_PLAN_RE 一樣（這裡不 import，避免互相引用）
const BIZ_WORDS = /一對一會談|二對一會談|三方通話|家庭事業說明會|事業說明會|說明會/
const TIME_HEAD = /^(\d{1,2}):(\d{2})\s+/

export function groupOfAction(a) {
  const g = ACTION_GROUPS.find(x => x.actions.includes(a))
  return g ? g.key : null
}
// 「體驗產品：知覺優格」→ { chip: '體驗產品', extra: '知覺優格' }；自己寫的 → { chip: null, extra: 原文 }
export function splitPlan(text) {
  const t = String(text || '').trim()
  if (ALL_ACTIONS.includes(t)) return { chip: t, extra: '' }
  const i = t.indexOf(PLAN_SEP)
  if (i > 0 && ALL_ACTIONS.includes(t.slice(0, i))) return { chip: t.slice(0, i), extra: t.slice(i + 1).trim() }
  return { chip: null, extra: t }
}
export function joinPlan(chip, extra) {
  const e = String(extra || '').trim()
  if (!chip) return e
  return e ? chip + PLAN_SEP + e : chip
}
// 判斷用的那一段：先點的動作有補充時，只看動作本身（「約聚餐：順便聊說明會」還是約聚餐）
export function headOfPlan(note) {
  const t = String(note || '').trim().replace(TIME_HEAD, '')
  const sp = splitPlan(t)
  return sp.chip || t
}
// 這筆邀約屬於哪一排：輕鬆 easy、產品 product、事業 biz；自己寫的看字眼，看不出來是 null
export function groupOfPlan(note) {
  const t = String(note || '').trim().replace(TIME_HEAD, '')
  const sp = splitPlan(t)
  if (sp.chip) return groupOfAction(sp.chip)
  return BIZ_WORDS.test(t) ? 'biz' : null
}

const WEEK = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']
export function whenText(today) {
  return `${WEEK[dowOf(addDays(today, 1))]}下午還是${WEEK[dowOf(addDays(today, 2))]}晚上`
}
// 每個動作的「可以這樣問」：問句加上兩個時間讓他選（說明會、影片這種時間固定的不給時間）
const SAY = {
  見面聊聊: w => `「好久沒見了，${w}，出來聊聊近況？」`,
  約聚餐: w => `「最近好嗎？好久沒好好聊了，${w}，一起吃個飯？」`,
  一起運動或散步: w => `「我最近開始固定運動，${w}，要不要一起去走走？」`,
  取貨或送東西: w => `「你要的東西到了，${w}，我拿過去給你，順便聊聊？」`,
  慶生: w => `「生日快到了吧！我請你吃個飯慶生，${w}？」`,
  視訊聊聊: w => `「最近都好嗎？${w}，視訊聊個半小時？」`,
  體驗產品: w => `「我最近在用一個覺得不錯的東西，想分你試試看，${w}方便拿給你嗎？」`,
  送試用包: w => `「我這裡有幾包試用包，想送你試試看，${w}方便拿給你嗎？」`,
  逛網站: w => `「我平常買東西都在這個網站，${w}，花十分鐘我帶你看看？」`,
  線上影片: () => '「有一支影片我覺得你會有興趣，大約十分鐘，有空看看嗎？看完跟我說你的想法。」',
  約看居家購物清單: w => `「${w}，我們一起看看你家裡常用的東西，我幫你整理一份居家購物清單？」`,
  產品體驗會: () => '「最近有一場產品體驗會，可以現場試用，我陪你一起去看看好嗎？」',
  一對一會談: w => `「你上次說想多了解，我們約個時間好好聊，${w}？」`,
  二對一會談: w => `「我約我的夥伴一起，用半小時把整個計畫講清楚，${w}？」`,
  三方通話: w => `「我請一位很有經驗的夥伴跟我們通個電話，十五分鐘就好，${w}方便嗎？」`,
  家庭事業說明會: () => '「最近有一場在家裡辦的小型分享會，很輕鬆，我陪你一起去聽聽看好嗎？」',
  事業說明會: () => '「最近有一場說明會，把整個計畫講得很清楚，我陪你一起去聽好嗎？」',
}
export function defaultSay(action, today) {
  const f = SAY[action]
  return f ? f(whenText(today)) : ''
}
// mine：tag_settings.say_mine（{ 動作: 自己的說法 }）
export function sayOfAction(action, today, mine) {
  const m = mine && typeof mine[action] === 'string' && mine[action].trim()
  return m ? { text: m, mine: true } : { text: defaultSay(action, today), mine: false }
}
export function nextSayMine(mine, action, text) {
  const out = { ...(mine || {}) }
  const t = String(text || '').trim()
  if (!t) delete out[action] // 空的＝恢復原本的
  else out[action] = t.slice(0, 300)
  return out
}

// 你常用的：自己寫過兩次以上的（不含先寫好的動作、活動邀請），最多 4 個；按 ✕ 拿掉的不再出現
export const TYPED_MIN = 2
export const TYPED_MAX = 4
export function typedFavorites(planTexts, hidden) {
  const hide = new Set(hidden || [])
  const n = new Map()
  ;(planTexts || []).forEach(raw => {
    const t = String(raw || '').trim().replace(TIME_HEAD, '')
    if (!t || t === '見面' || t.startsWith('邀請參加 ')) return
    if (splitPlan(t).chip) return
    n.set(t, (n.get(t) || 0) + 1)
  })
  return [...n.entries()].filter(([t, k]) => k >= TYPED_MIN && !hide.has(t))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TYPED_MAX).map(([t]) => t)
}
export function nextTypedHide(hidden, text) {
  return [...new Set([...(hidden || []), String(text || '').trim()])].filter(Boolean).slice(-50)
}

// 找推薦人一起二對一：要傳的話（推薦人名字拿不到就不稱呼）
export function pairText(refName, contact, today) {
  return `${refName ? refName + '，' : ''}我想約${contact.name}二對一，${contact.pickWhy ? contact.pickWhy.text : ''}。你這週哪個時段方便陪我一起？我先問他${whenText(today)}。`
}
