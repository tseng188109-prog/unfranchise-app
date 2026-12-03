// 「每日 3-1-2」這一行：做滿（daily_3_contacts）或有推進（daily_312）都算有做，
// 旁邊用小字分開顯示。戰隊頁和我的夥伴共用，別再各自判斷。
export function task312State(map) {
  if (map && map.daily_3_contacts) return { done: true, sub: '做滿了' }
  if (map && map.daily_312) return { done: true, sub: '有推進' }
  return { done: false, sub: '' }
}

export function taskDoneIn(map, key) {
  if (key === 'daily_3_contacts') return task312State(map).done
  return !!(map && map[key])
}

export function taskSubIn(map, key) {
  return key === 'daily_3_contacts' ? task312State(map).sub : ''
}
