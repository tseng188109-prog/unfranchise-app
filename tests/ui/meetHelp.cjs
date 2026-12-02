// 首頁「1 個邀約」三個選擇的測試小工具
// card：打開的那一位（「輕鬆：王大明」＋卡片上的字）；都收起來時回傳卡片開頭的字
async function card(p) {
  return p.evaluate(() => {
    const g = [...document.querySelectorAll('[role=group][aria-label*="："]')].find(x => /邀了，記下來|為什麼想換掉/.test(x.innerText))
    if (g) return g.getAttribute('aria-label').replace(/^.+：/, '') + '\n' + g.innerText
    const t = document.body.innerText; const i = t.indexOf('個邀約'); return t.slice(i, i + 400)
  })
}
// 打開的那一位叫什麼
async function openName(p) { const t = await card(p); return t.includes('邀了，記下來') || t.includes('為什麼想換掉') ? t.split('\n')[0] : '' }
// 三個選擇各是誰：[{ level: '輕鬆', name }]
async function options(p) {
  return p.evaluate(() => [...document.querySelectorAll('[role=group][aria-label*="："]')]
    .map(x => x.getAttribute('aria-label').split('：')).filter(a => ['輕鬆', '一般', '事業'].includes(a[0])).map(([level, name]) => ({ level, name })))
}
// 按打開那一位的「換一位」
async function skipOpen(p) {
  const name = await openName(p)
  await p.getByRole('group', { name: new RegExp('：' + name + '$') }).getByRole('button', { name: '換一位' }).click()
  await p.waitForTimeout(200)
}
module.exports = { card, openName, options, skipOpen }
