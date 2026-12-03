// 我的夥伴：今天的任務和月曆點某一天，「每日 3-1-2」有推進也算有做
const { chromium, devices } = require('playwright')
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const errs = []
  const c = await b.newContext({ ...devices['iPhone 14'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message))
  await p.goto('http://127.0.0.1:8765/'); await p.waitForTimeout(300)
  await p.evaluate(() => { const T = window.__T; window.__pdc = [{ checkin_date: T, task_key: 'daily_312', is_done: true }, { checkin_date: T, task_key: 'ig_story', is_done: true }] })
  await p.evaluate(() => window.__nav('/partners')); await p.waitForTimeout(1500)
  await p.getByText('小美', { exact: true }).first().click(); await p.waitForTimeout(1500)
  const chipOn = name => p.evaluate(n => { const el = [...document.querySelectorAll('div[title]')].find(x => x.getAttribute('title') === n); return el ? getComputedStyle(el).color === 'rgb(255, 255, 255)' : null }, name)
  ok(await chipOn('每日 3-1-2') === true, '今天的任務：只有推進，3-1-2 也亮')
  ok(await chipOn('目標宣言') === false, '沒做的項目不亮')
  const t = await p.evaluate(() => document.body.innerText)
  ok(/2 \/ 7/.test(t), '今天 2 / 7（3-1-2 不會重複算）')
  // 點今天那一格
  const d = await p.evaluate(() => String(Number(window.__T.slice(8, 10))))
  await p.locator('div', { hasText: new RegExp('^' + d + '$') }).last().click(); await p.waitForTimeout(600)
  const dt = await p.evaluate(() => document.body.innerText)
  ok(/每日 3-1-2\s*有推進/.test(dt) && dt.includes('完成 2 / 7 項'), '點今天：3-1-2 打勾寫有推進，完成 2 / 7 項')
  await p.screenshot({ path: __dirname + '/shots/t56_partner_day.png' })
  // 按返回：回到列表，不會整頁變白
  await p.getByRole('button', { name: '‹' }).first().evaluate(x => x.click()); await p.waitForTimeout(800)
  ok((await p.evaluate(() => document.body.innerText)).includes('小美') && errs.length === 0, '按返回：回到夥伴列表，沒有變白 ' + errs.join())
  // 再點一次同一位：打開正常
  await p.getByText('小美', { exact: true }).first().click(); await p.waitForTimeout(1500)
  ok(/2 \/ 7/.test(await p.evaluate(() => document.body.innerText)), '再打開同一位：資料正常')
  console.log('ERR', JSON.stringify(errs))
  await b.close(); process.exit(fail)
})()
