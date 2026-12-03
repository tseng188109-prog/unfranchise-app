// 一次加好幾位到互動名單（想不到人、見完了「他有提到誰」、活動後補記這場認識的人共用）
// 名單裡已經有同名的（含封存）就不重複加；熟悉度＋需求度都選了才照規則排行動方式和下次聯絡日。
import { supabase } from '../supabase'
import { normText } from '../lib/searchText'
import { eggNeedPatch } from '../lib/eggNeed'
import { writeWithAddedDate, twToday } from './addedDate'
import { markDaily312, syncDaily3 } from './followUp'

export const emptyPerson = () => ({ name: '', egg: '', need: '' })
export const filledPeople = rows => (rows || []).filter(r => String(r.name || '').trim())

// 名單裡已經有的名字（正規化過），給輸入時提醒用
export async function fetchNameSet(userId) {
  const { data } = await supabase.from('contacts').select('name').eq('user_id', userId)
  return new Set((data || []).map(c => normText(c.name)))
}

// people: [{ name, egg, need }]；note：認識管道（例如「大學同學」「黃小安介紹」）；addedDate：算哪天加進名單
export async function quickAddContacts(userId, people, { note = '', addedDate } = {}) {
  const day = addedDate || twToday()
  const have = await fetchNameSet(userId)
  const added = [], skipped = []
  const seen = new Set()
  for (const p of people) {
    const name = String(p.name || '').trim()
    if (!name) continue
    const key = normText(name)
    if (have.has(key) || seen.has(key)) { skipped.push(name); continue }
    seen.add(key)
    const en = eggNeedPatch({}, { egg_type: p.egg || null, need_level: p.need || null })
    const row = { user_id: userId, name, added_date: day, note: note || null, egg_type: en.egg_type, need_level: en.need_level }
    if (en.action_type) { row.action_type = en.action_type; row.next_contact_date = en.next_contact_date }
    const { data, error } = await writeWithAddedDate(payload => supabase.from('contacts').insert(payload).select('id,name,egg_type,need_level').single(), row)
    if (error) return { added, skipped, error: '沒存成功，再按一次試試' }
    added.push(data || { name })
  }
  if (added.length) {
    await markDaily312(supabase, userId, day)
    await syncDaily3(supabase, userId, day)
  }
  return { added, skipped }
}
