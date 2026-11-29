// 記業績：有折扣、運費（我出）的訂單要存得起來（每一列都要有數量，不能是空值）
const { chromium } = require('playwright')
const URL0 = 'http://127.0.0.1:8770/'
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []
  p.on('pageerror', e => errs.push(e.message))
  await p.goto(URL0); await p.waitForTimeout(400)
  await p.evaluate(() => window.__nav('/transactions/new')); await p.waitForTimeout(900)
  await p.getByPlaceholder('搜尋顧客姓名、手機或職業...').fill('阿折'); await p.waitForTimeout(300)
  await p.getByRole('button', { name: /快速建檔「阿折」/ }).click(); await p.waitForTimeout(300)
  await p.getByPlaceholder('姓名 *').fill('阿折')
  await p.getByPlaceholder('手機（選填）').fill('0911222333')
  await p.getByRole('button', { name: '建檔並繼續' }).click(); await p.waitForTimeout(800)
  await p.getByPlaceholder('輸入或選擇產品').first().fill('愛尚它®每日精選組合隨身包')
  const zero = p.getByPlaceholder('0', { exact: true })
  await zero.nth(0).fill('1200')   // 成本
  await p.locator('input[inputmode="decimal"]').nth(1).fill('1800') // 賣價
  await zero.nth(1).fill('85')     // 點數
  await p.getByRole('button', { name: /調整（折扣／運費）/ }).click(); await p.waitForTimeout(200)
  await p.getByRole('button', { name: '+ 金額折扣' }).click(); await p.waitForTimeout(200)
  await p.getByRole('button', { name: '+ 運費' }).click(); await p.waitForTimeout(200)
  const z2 = p.getByPlaceholder('0', { exact: true })
  const n = await z2.count()
  await z2.nth(n - 2).fill('100'); await z2.nth(n - 1).fill('60')
  await p.getByRole('button', { name: '我出', exact: true }).click(); await p.waitForTimeout(200)
  await p.getByRole('button', { name: '儲存訂單' }).click(); await p.waitForTimeout(1200)
  const body = await p.textContent('body')
  ok(!body.includes('存檔失敗') && !body.includes('null value'), '有折扣、運費（我出）的訂單：存得起來，不會跳 null value')
  const rows = await p.evaluate(() => window.__db.transactions.filter(t => t.product_name && (t.product_name.startsWith('折扣') || t.product_name.startsWith('運費') || t.product_name.startsWith('愛尚它'))).map(t => [t.product_name, t.quantity]))
  ok(rows.length === 3 && rows.every(r => r[1] === 1), '產品、折扣、運費三列都有數量 1：' + JSON.stringify(rows))
  ok(body.includes('已記下 阿折 的訂單'), '存好之後顯示已記下')
  console.log('ERR', JSON.stringify(errs))
  await b.close(); process.exit(fail || errs.length ? 1 : 0)
})()
