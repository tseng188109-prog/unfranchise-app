// eggNeed.js — 熟悉度（蛋）＋需求度（大一～大四）→ 下一步建議和下次聯絡日
// 他的頁面、記一次邀約、見完面共用同一套算法，改這裡全部一起變。
export const ACTION_MAP = {
  '茶葉蛋': { '大一': '軟性活動', '大二': '商機講座', '大三': '直接法', '大四': '直接法' },
  '荷包蛋': { '大一': '輕鬆互動', '大二': '軟性活動', '大三': '商機講座', '大四': '直接法' },
  '生雞蛋': { '大一': '輕鬆互動', '大二': '輕鬆互動', '大三': '軟性活動', '大四': '商機講座' },
}
export const DAYS_MAP = { '輕鬆互動': 30, '軟性活動': 14, '商機講座': 5, '直接法': 5 }

function twDate(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })
}

// 回傳要寫進 contacts 的欄位（不碰資料庫，方便測）
// 兩個都有 → 重算 action_type；action_type 真的變了才重排下次聯絡日。
export function eggNeedPatch(contact, patch) {
  const egg = 'egg_type' in patch ? patch.egg_type : contact.egg_type
  const need = 'need_level' in patch ? patch.need_level : contact.need_level
  const upd = { egg_type: egg || null, need_level: need || null }
  const next = egg && need ? ACTION_MAP[egg] && ACTION_MAP[egg][need] : null
  if (next) {
    upd.action_type = next
    if (next !== contact.action_type) upd.next_contact_date = twDate(DAYS_MAP[next] || 30)
  }
  return upd
}

// 打開時他缺哪一個就問哪一個（打開後就固定，選了也不會突然消失）
export function needAskParts(contact) {
  if (!contact) return { egg: false, need: false }
  return { egg: !contact.egg_type, need: !contact.need_level }
}

// 有選才回傳要寫進 contacts 的欄位，沒選回傳 null
export function needAskPatch(contact, egg, need) {
  const patch = {}
  if (egg) patch.egg_type = egg
  if (need) patch.need_level = need
  return Object.keys(patch).length ? eggNeedPatch(contact, patch) : null
}
