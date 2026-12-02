// meetPick.js — 首頁「1 個邀約」今天推薦誰（純計算，不連資料庫，方便測試）
// 依據：成功五要訣 CD7 跟進黃金律、CD8 ABC 跟進法、CD5 豆罐子、2025 簡報 3→1
//   1. 見過面、聽過說明（一對一、二對一、三方通話、說明會），還沒約下一次
//      （CD7 第一條：每次展示計劃、見面都要約定下一次，人要聽三遍才懂）
//   2. 核桃：自己表示想了解的人（CD5），約成的機會最高
//   3. 給過試用品、還沒問感受（CD7 第三條：每次送東西出去都要約下次聯絡，不要說「我再找你」）
//   4. 最近 7 天聊過、聊得熱的人（簡報：1 是從今天互動的 3 位長出來的）
//   3.2 快生日（7 天內）：約吃飯慶生，最自然、最不會被拒絕（生雞蛋也可以）
//   3.4 問過產品、寫了痛點，30 天內沒邀過：約取貨、體驗、逛網站（輕鬆邀約也算 1）
//   3.6 上次沒約成、冷靜期過了（60 天內）：照上次的原因換一種方式再約
//   4. 最近 7 天聊過、聊得熱的人（簡報：1 是從今天互動的 3 位長出來的）
//   4.5 生雞蛋，但 14 天內聊了 3 次以上：已經變熟了，約輕鬆的見面
//   5. 都沒有：比較熟的人（茶葉蛋、荷包蛋，熟悉度沒填的也算）輪流
// 推薦過、沒去約的人先休息再出現：第一次 3 天、第二次 7 天、第三次以後 14 天（推薦後有記互動就從頭算）。
// 見過面還沒約下一次的人，最多優先推薦 3 次；再記一次互動才會重新優先。
// 「換一位」選「這陣子先不約他」：14 天不推薦（tag_settings.meet_snooze）。
import { walnutOf } from './jar.js'
import { groupOfPlan } from './inviteActions.js'
import { daysBetween, md, twDayOf, addDays, dowOf } from './rhythm.js'

export const REST_DAYS = 3
export const MEET_WINDOW = 30
export const WARM_DAYS = 7
export const SAMPLE_MIN = 3
export const SAMPLE_MAX = 21
export const SNOOZE_DAYS = 14
export const BIRTHDAY_DAYS = 7
export const ASKED_GAP = 30
export const COOLBACK_DAYS = 60
export const CHATTY_DAYS = 14
export const CHATTY_TIMES = 3
export const MEET_PRIORITY_MAX = 3
// 推薦過幾次還沒動作，就休息幾天
export function restDaysFor(n) { return n >= 3 ? 14 : n === 2 ? 7 : 3 }
// 記互動時選了這幾種工具，就等於展示過計劃、見過面
export const SHOWN_TOOLS = ['一對一會談', '二對一會談', '三方通話', '家庭事業說明會']

function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16
  return h >>> 0
}
export function lastTalkOf(c) {
  return c.last_contact_date || (c.last_interacted_at ? twDayOf(c.last_interacted_at) : null)
}

// 推薦過（shown 那天）的人，之後先休息幾天（預設 3 天）；當天不算，同一天推薦不會一直換
export function isResting(rest, id, today, days = REST_DAYS) {
  const d = rest && rest[id]
  if (!d || d >= today) return false
  return daysBetween(d, today) <= days
}
// 生日存成 MM-DD 或 YYYY-MM-DD：還有幾天（跨年也算）
export function birthdayIn(birthday, today) {
  if (!birthday) return null
  const mmdd = String(birthday).slice(-5)
  if (!/^\d{2}-\d{2}$/.test(mmdd)) return null
  const y = Number(today.slice(0, 4))
  const a = daysBetween(today, `${y}-${mmdd}`)
  return a >= 0 ? a : daysBetween(today, `${y + 1}-${mmdd}`)
}

// 能不能被推薦（不管哪一類）
export function canPick(c, ctx, today) {
  if (!c || c.is_muted) return false
  if (c.referral_stage === '暫時婉拒') return false
  if (c.next_plan && (!c.next_plan_date || c.next_plan_date >= today)) return false // 已經約好下一次
  if (c.invite_cool_until && c.invite_cool_until > today) return false // 剛邀過沒約成
  const lt = lastTalkOf(c)
  if (c.interest_level === '沒興趣' && (!lt || daysBetween(lt, today) < 30)) return false
  if (ctx.snooze && ctx.snooze[c.id] && ctx.snooze[c.id] > today) return false // 選了「這陣子先不約他」
  const h = ctx.hist && ctx.hist[c.id]
  if (isResting(ctx.rest, c.id, today, restDaysFor(h ? h.n : 1))) return false
  return true
}

// 為什麼今天是他：{ tier, text } 或 null（不適合約）
//   ctx.lastPlan：最近一次約成（任何內容，用來判斷見完有沒有約下一次）
//   ctx.lastBizPlan：最近一次「答應聽說明」的約成 { date, label }（判斷核桃）
export function whyOf(c, ctx, today) {
  const lastPlan = (ctx.lastPlan || {})[c.id] || null
  // lastMeet[id]：'YYYY-MM-DD' 或 { date, tool }
  const mr = (ctx.lastMeet || {})[c.id]
  const met = mr && (typeof mr === 'string' ? mr : mr.date)
  const tool = mr && typeof mr === 'object' ? mr.tool : null
  const h = (ctx.hist || {})[c.id]
  // 見過面的人最多優先推薦 3 次（推薦後有記互動，次數會從頭算）
  const capped = h && h.met === met && h.n >= MEET_PRIORITY_MAX && h.last !== today
  if (met && !capped && daysBetween(met, today) <= MEET_WINDOW && !(lastPlan && lastPlan >= met)) {
    const text = met === today
      ? (tool ? `今天${tool}完，趁還記得約下一次` : '今天才見過，趁還記得約下一次')
      : (tool ? `${md(met)} ${tool}後，還沒約下一次` : `${md(met)} 見過，還沒約下一次`)
    return { tier: 1, text, met, tool }
  }
  // 核桃只看「答應聽說明」的約成（ctx.lastBizPlan）；約吃飯不算
  const w = walnutOf(c, (ctx.lastBizPlan || {})[c.id] || null, today)
  if (w) return { tier: 2, text: w.reason.startsWith('答應聽') ? `他${w.reason}，趁熱約下一次` : `他自己說想了解（${w.reason}）` }
  const sm = (ctx.sampleAt || {})[c.id]
  if (sm) {
    const n = daysBetween(sm, today)
    if (n >= SAMPLE_MIN && n <= SAMPLE_MAX) return { tier: 3, text: `試用品給了 ${n} 天，問問用得怎樣` }
  }
  // 快生日：約吃飯慶生（生雞蛋也可以）
  const bd = birthdayIn(c.birthday, today)
  if (bd !== null && bd <= BIRTHDAY_DAYS) {
    return { tier: 3.2, text: bd === 0 ? '今天生日，傳個祝福，約吃飯慶生' : bd === 1 ? '明天生日，約吃飯慶生' : `${bd} 天後生日，約吃飯慶生` }
  }
  // 問過產品、寫了痛點，30 天內沒邀過
  const lastAsk = (ctx.lastAsk || {})[c.id]
  const asked = String(c.asked_products || '').trim(), pain = String(c.pain_point || '').trim()
  if ((asked || pain) && !(lastAsk && daysBetween(lastAsk, today) < ASKED_GAP)) {
    const what = (asked || pain).split(/[\n，,、]/)[0].trim().slice(0, 14)
    return { tier: 3.4, text: asked ? `他問過「${what}」，約他來取貨或試試看` : `他提過「${what}」的困擾，約他聊聊、試試產品`, topic: what, asked: !!asked }
  }
  // 上次沒約成、冷靜期過了：照原因換一種方式
  const no = (ctx.lastNo || {})[c.id]
  if (no && daysBetween(no.date, today) <= COOLBACK_DAYS && !(lastPlan && lastPlan >= no.date)) {
    const T = {
      '最近比較忙': '上次說最近比較忙，過了一陣子，約個短一點的下午茶',
      '之後再說': '上次說之後再說，現在可以再問問看',
      '沒回訊息': '上次沒回訊息，先回他的限動關心一下，再約',
      '還沒興趣': '上次說還沒興趣，先約輕鬆的見面聊近況，不談事業',
    }
    return { tier: 3.6, text: T[no.reason] || `${md(no.date)} 邀過沒約成，換個方式再約一次`, reason: no.reason || '' }
  }
  const lt = lastTalkOf(c)
  const n = lt ? daysBetween(lt, today) : null
  if (c.egg_type === '生雞蛋') {
    // 還不熟，先放在互動裡多聊幾次；最近一直有在聊的就可以約了
    const k = (ctx.talks14 || {})[c.id] || 0
    if (k >= CHATTY_TIMES) return { tier: 4.5, text: `最近 ${CHATTY_DAYS} 天聊了 ${k} 次，可以約喝個咖啡（熟悉度可以改成荷包蛋了）` }
    return null
  }
  if (n !== null && n <= WARM_DAYS) {
    return { tier: 4, text: n <= 0 ? '今天才聊過，趁熱約' : n === 1 ? '昨天才聊過，趁熱約' : n === 2 ? '前天才聊過，趁熱約' : `${n} 天前聊過，趁熱約` }
  }
  if (n === null) return { tier: 5, text: '還沒記過互動，先關心近況，再約個下午茶' }
  if (n > 60) return { tier: 5, text: '好一陣子沒聯絡了，先關心一下，再約輕鬆的見面' }
  if (c.egg_type === '茶葉蛋') return { tier: 5, text: `${n} 天沒聯絡了，很熟了，約個下午茶聊近況` }
  return { tier: 5, text: `${n} 天沒聯絡了，約個輕鬆的聚餐` }
}

const WEEK = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']
// CD7：問引導性的問題，再給兩個時間讓他選
export function sayFor(tier, today, why) {
  const d1 = WEEK[dowOf(addDays(today, 1))], d2 = WEEK[dowOf(addDays(today, 2))]
  const when = `${d1}下午還是${d2}晚上`
  if (tier === 3.2) return `「生日快到了吧！我請你吃個飯慶生，${when}？」`
  if (tier === 3.4) return why && why.asked
    ? `「你上次問的${why.topic}，我拿給你看看、試試看，${when}方便嗎？」`
    : `「你上次說的${(why && why.topic) || '困擾'}，我有用過不錯的方法，${when}約個時間聊聊？」`
  if (tier === 3.6) return why && why.reason === '沒回訊息'
    ? '先回他的限動或貼文，聊開了再問：「最近好嗎？找天一起喝杯咖啡？」'
    : `「上次你比較忙，最近有好一點嗎？${when}，約個半小時喝杯咖啡？」`
  if (tier === 4.5) return `「最近聊得好開心，要不要出來喝杯咖啡？${when}？」`
  if (tier === 1) return `「上次聊完，你最喜歡的是哪部分？還想多了解什麼？${when}，我們再聊一次？」`
  if (tier === 2) return `「你上次說想多了解，我們約個時間好好聊，${when}？」`
  if (tier === 3) return `「試用品用起來感覺怎樣？${when}，約個時間聽聽你的想法？」`
  return `「最近好嗎？好久沒好好聊了，${when}，一起喝個下午茶？」`
}

// 排好的候選名單（每人帶 pickWhy）
export function rankMeet(contacts, ctx, today) {
  const out = []
  ;(contacts || []).forEach(c => {
    if (!canPick(c, ctx, today)) return
    const why = whyOf(c, ctx, today)
    if (why) out.push({ ...c, pickWhy: why })
  })
  out.sort((a, b) => (a.pickWhy.tier - b.pickWhy.tier)
    || ((b.is_top10 ? 1 : 0) - (a.is_top10 ? 1 : 0))
    || (hash(a.id + today) - hash(b.id + today)))
  return out
}

// 今天推薦的那一位。skipIds：按了「換一位」的人；換的時候先換到不同來源的人。
export function pickMeet(contacts, ctx, today, skipIds = []) {
  let all = rankMeet(contacts, ctx, today)
  // 名單很少、大家都在休息：還是推薦一位，不要空著
  if (!all.some(c => !skipIds.includes(c.id))) all = rankMeet(contacts, { ...ctx, rest: {} }, today)
  const skippedTiers = new Set(all.filter(c => skipIds.includes(c.id)).map(c => c.pickWhy.tier))
  const left = all.filter(c => !skipIds.includes(c.id))
  if (!left.length) return null
  return left.find(c => !skippedTiers.has(c.pickWhy.tier)) || left[0]
}

// 記住今天推薦了誰（存 tag_settings.meet_rest），順便清掉超過休息期的舊紀錄（最長休息 14 天）
export function nextRest(rest, id, today) {
  const out = {}
  Object.entries(rest || {}).forEach(([k, d]) => { if (d && daysBetween(d, today) <= restDaysFor(3)) out[k] = d })
  out[id] = today
  return out
}
// 推薦了幾次還沒動作（存 tag_settings.meet_hist：{ id: { n, last, met } }）
//   推薦之後有記互動（上次聯絡在上次推薦那天或之後）：從 1 重新算
//   met：見過面那天（見過面的人最多優先 3 次，換了一次見面就重新算）
export function nextHist(hist, c, why, today) {
  const out = {}
  Object.entries(hist || {}).forEach(([k, v]) => { if (v && v.last && daysBetween(v.last, today) <= 60) out[k] = v })
  const prev = out[c.id]
  if (prev && prev.last === today) return out
  const lt = lastTalkOf(c)
  const acted = !prev || (lt && lt >= prev.last)
  const met = why && why.tier === 1 ? why.met || null : (prev ? prev.met || null : null)
  const sameMet = prev && prev.met === met
  out[c.id] = { n: acted || !sameMet ? 1 : prev.n + 1, last: today, met }
  return out
}
// 「這陣子先不約他」：14 天不推薦，順便清掉過期的
export function nextSnooze(snooze, id, today) {
  const out = {}
  Object.entries(snooze || {}).forEach(([k, d]) => { if (d && d > today) out[k] = d })
  out[id] = addDays(today, SNOOZE_DAYS)
  return out
}

// ---- 一次給三個不同難度的選擇：輕鬆、一般、事業 ----
//   事業：核桃、聽過說明（一對一、二對一、三方通話、說明會）後還沒約下一次
//   一般：見過面還沒約下一次、試用品該問感受、問過產品、沒約成冷靜期過了、最近聊得熱
//   輕鬆：快生日、生雞蛋最近聊很多、比較熟的人輪流
export const LEVELS = [
  { key: 'easy', label: '輕鬆' },
  { key: 'mid', label: '一般' },
  { key: 'biz', label: '事業' },
]
export function levelOf(why) {
  if (!why) return null
  const t = why.tier
  if (t === 2 || (t === 1 && why.tool)) return 'biz'
  if (t === 1 || t === 3 || t === 3.4 || t === 3.6 || t === 4) return 'mid'
  return 'easy'
}
// 每一級挑一位（換一位跳過的人不算）；名單裡大家都在休息時，不管休息還是給
export function pickMeet3(contacts, ctx, today, skipIds = []) {
  let all = rankMeet(contacts, ctx, today)
  if (!all.some(c => !skipIds.includes(c.id))) all = rankMeet(contacts, { ...ctx, rest: {} }, today)
  const left = all.filter(c => !skipIds.includes(c.id))
  return LEVELS.map(l => {
    const c = left.find(x => levelOf(x.pickWhy) === l.key)
    return c ? { level: l.key, label: l.label, contact: c } : null
  }).filter(Boolean)
}
// 名單裡能推薦的人（不管休息）有幾位：少於 5 位就幫他擴大名單
export const FEW_PICKS = 5
export function pickableCount(contacts, ctx, today) {
  return rankMeet(contacts, { ...ctx, rest: {}, hist: {} }, today).length
}

// 走到哪一步：認識 → 變熟 → 見面 → 試用 → 評估事業 → 跟進
export const STAGES = ['認識', '變熟', '見面', '試用', '評估事業', '跟進']
// 回傳現在這一步的位置（之前的都算走過，下一步是 now + 1）
export function stageOf(c, why) {
  const t = why && why.tier
  if (t === 2) return 4
  if (t === 1) return why.tool ? 5 : 2
  if (t === 3 || t === 3.4) return 3
  if (c && c.egg_type === '生雞蛋') return 1
  return 2
}

// 你常約成這種：最近 90 天約成的邀約，照「邀了什麼」分（輕鬆→輕鬆、產品→一般、事業→事業），
// 至少 3 次、而且比其他種多，才標出來
const GROUP_TO_LEVEL = { easy: 'easy', product: 'mid', biz: 'biz' }
export const OFTEN_DAYS = 90
export const OFTEN_MIN = 3
export function oftenLevel(planLogs, today) {
  const n = { easy: 0, mid: 0, biz: 0 }
  ;(planLogs || []).forEach(p => {
    if (!p || !p.date || daysBetween(p.date, today) > OFTEN_DAYS || p.date > today) return
    const lv = GROUP_TO_LEVEL[groupOfPlan(p.note)]
    if (lv) n[lv]++
  })
  const sorted = Object.entries(n).sort((a, b) => b[1] - a[1])
  return sorted[0][1] >= OFTEN_MIN && sorted[0][1] > sorted[1][1] ? sorted[0][0] : null
}
// 首頁「可以這樣問」用哪個動作的說法（自己改過說法就用自己的）
export function actionOfTier(why) {
  const t = why && why.tier
  if (t === 2) return '一對一會談'
  if (t === 3.2) return '慶生'
  if (t === 3.4 && why.asked) return '體驗產品'
  if (t === 4 || t === 4.5 || t === 5) return '約聚餐'
  return null
}
