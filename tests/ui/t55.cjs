// 戰隊頁點某一天：「每日 3-1-2」那一行，做滿或有推進都打勾，旁邊寫是哪一種
const { chromium, devices } = require('playwright')
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const errs = []
  const c = await b.newContext({ ...devices['iPhone 14'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message))
  await p.goto('http://127.0.0.1:8767/?nocheer=1'); await p.waitForTimeout(300); await p.evaluate(() => window.__nav('/team')); await p.waitForTimeout(2200)
  const md = await p.evaluate(() => { const d = new Date(Date.now() + 8 * 3600000); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() })
  const row = async () => p.evaluate(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent === '每日 3-1-2'); return s ? s.parentElement.innerText.replace(/\s+/g, ' ').trim() : '' })
  const checked = () => p.evaluate(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent === '每日 3-1-2'); return !!(s && s.parentElement.querySelector('svg')) })
  // 沈：今天只有推進
  await p.getByRole('button', { name: `沈 ${md} 的紀錄` }).click(); await p.waitForTimeout(800)
  ok(await checked() && (await row()).includes('有推進'), '只有推進：打勾，寫「有推進」 ' + await row())
  ok(!(await p.evaluate(() => document.body.innerText)).includes('這天沒有任何紀錄'), '不會說這天沒有任何紀錄')
  await p.screenshot({ path: __dirname + '/shots/t55_team_push.png' })
  // 致：今天做滿
  await p.getByRole('button', { name: `致 ${md} 的紀錄` }).click(); await p.waitForTimeout(800)
  ok(await checked() && (await row()).includes('做滿了'), '做滿：打勾，寫「做滿了」 ' + await row())
  // 其他行沒打勾
  const igChecked = await p.evaluate(() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent === 'IG 限動'); return !!(s && s.parentElement.querySelector('svg')) })
  ok(!igChecked, '其他項目照舊，沒做就沒打勾')
  // 再點一次同一個點點：收起來
  await p.getByRole('button', { name: `致 ${md} 的紀錄` }).click(); await p.waitForTimeout(500)
  ok(await p.evaluate(() => ![...document.querySelectorAll('span')].some(x => x.textContent === '每日 3-1-2') && !document.body.innerText.includes('點任一天的點點看當天詳情')), '再點同一個點點：整張收起來')
  // 收起來時點別天：直接打開那天
  await p.getByRole('button', { name: `致 ${md} 的紀錄` }).click(); await p.waitForTimeout(800)
  ok(await checked(), '收起來時點點點：直接打開看那天')
  console.log('ERR', JSON.stringify(errs))
  await b.close(); process.exit(fail)
})()
