// tagSettings.js — 帳號設定（users.tag_settings）一筆一筆改，連按、兩個畫面同時改都不會互相蓋掉
import { supabase } from '../supabase'

let chain = Promise.resolve()
// change(cur) 回傳要改的欄位；成功回傳整份新設定，失敗回傳 null
export function saveTs(userId, change) {
  chain = chain.then(async () => {
    const { data } = await supabase.from('users').select('tag_settings').eq('id', userId).single()
    const cur = (data && data.tag_settings) || {}
    const ts = { ...cur, ...change(cur) }
    const { error } = await supabase.from('users').update({ tag_settings: ts }).eq('id', userId)
    return error ? null : ts
  }).catch(() => null)
  return chain
}
// 給還要自己讀再寫的地方用（排在同一條隊伍裡）
export function queueTs(fn) {
  chain = chain.then(fn).catch(() => null)
  return chain
}
