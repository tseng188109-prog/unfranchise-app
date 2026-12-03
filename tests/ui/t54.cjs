// 記一次邀約、見完了：他還沒選需求度（或熟悉度）時順便問；選了會寫進名單、排下次聯絡日；已經選過就不問
const { chromium, devices } = require('playwright')
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const errs = []
  async function open(path, prep) {
    const c = await b.newContext({ ...devices['iPhone 14'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message))
    await p.goto('http://127.0.0.1:8766/?seen=1'); await p.waitForTimeout(300)
    if (prep) await p.evaluate(prep)
    await p.evaluate(x => window.__nav(x), path); await p.waitForTimeout(2200)
    const more = p.getByRole('button', { name: '還想再約一位？看推薦 ›' })
    if (await more.count()) { await more.first().evaluate(x => x.click()); await p.waitForTimeout(600) }
    return p
  }
  const body = p => p.evaluate(() => document.body.innerText)
  const w1 = p => p.evaluate(() => window.__db.contacts.find(c => c.id === 'w1'))

  // A. 記一次邀約：陳泓宇沒選需求度 → 問需求度，不問熟悉度
  let p = await open('/lhome', () => { const c = window.__db.contacts.find(c => c.id === 'w1'); c.need_level = null; c.action_type = null; c.next_contact_date = null })
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(800)
  let t = await body(p)
  ok(t.includes('記一次邀約') && t.includes('陳泓宇'), '打開記一次邀約，邀誰是陳泓宇')
  ok(t.includes('順便記一下他現在的需求度（可以不選）') && !t.includes('生雞蛋'), '只缺需求度：只問需求度')
  ok(t.includes('選了之後，App 會照熟悉度和需求度排下次聯絡日。') && !t.includes('見面後再補'), '底下說明換成這裡的說法')
  await p.getByRole('button', { name: '體驗產品' }).click(); await p.waitForTimeout(150)
  await p.getByRole('button', { name: /^大三/ }).click(); await p.waitForTimeout(150)
  await p.screenshot({ path: __dirname + '/shots/t54_invite.png', fullPage: true })
  await p.getByRole('button', { name: '還在等回覆' }).click(); await p.getByRole('button', { name: '記下來', exact: true }).click(); await p.waitForTimeout(1500)
  let c = await w1(p)
  ok(c.need_level === '大三' && c.egg_type === '茶葉蛋' && c.action_type === '直接法' && /^\d{4}-\d\d-\d\d$/.test(c.next_contact_date || ''), '存進名單：大三、直接法、排了下次聯絡日 ' + JSON.stringify([c.need_level, c.action_type, c.next_contact_date]))
  ok(await p.evaluate(() => window.__db.contact_logs.some(l => l.contact_id === 'w1' && l.kind === 'invite_wait')), '邀約一樣有記下來')
  await p.context().close()

  // B. 不選也能存，不動名單
  p = await open('/lhome', () => { const c = window.__db.contacts.find(c => c.id === 'w1'); c.need_level = null; c.action_type = null; c.next_contact_date = null })
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: '體驗產品' }).click(); await p.waitForTimeout(150)
  await p.getByRole('button', { name: '還在等回覆' }).click(); await p.getByRole('button', { name: '記下來', exact: true }).click(); await p.waitForTimeout(1500)
  c = await w1(p)
  ok(c.need_level == null && c.action_type == null, '沒選：名單不動')
  ok(await p.evaluate(() => window.__db.contact_logs.some(l => l.contact_id === 'w1' && l.kind === 'invite_wait')), '沒選也能存')
  await p.context().close()

  // C. 都選過了就不問
  p = await open('/lhome')
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(800)
  t = await body(p)
  ok(t.includes('記一次邀約') && !t.includes('順便記一下'), '熟悉度和需求度都有：不問')
  await p.context().close()

  // D. 見完了：兩個都沒選 → 都問；選了蛋＋需求度寫進名單
  const prepD = () => { const d = window.__db
    d.contacts.push({ id: 'k1', user_id: 'u', name: '黃小安', egg_type: null, need_level: null, is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z' })
    d.counter_logs.push({ id: 'mk1', user_id: 'u', counter_key: 'meetup', date: window.__add(-1), planned_date: window.__add(-1), is_done: false, note: '喝咖啡', contact_id: 'k1' }) }
  p = await open('/lhome', prepD)
  const btn = p.locator('text=約了黃小安，見了嗎？').locator('..').getByRole('button', { name: '見完了' })
  ok(await btn.count() === 1, '首頁有「約了黃小安，見了嗎？」')
  await btn.click(); await p.waitForTimeout(800)
  t = await body(p)
  ok(t.includes('和黃小安見完了') && t.includes('順便記一下他的熟悉度和需求度（可以不選）') && t.includes('生雞蛋') && t.includes('兩個都選了，App 才會自動排下次聯絡日。'), '兩個都缺：都問')
  await p.getByRole('button', { name: /^荷包蛋/ }).click(); await p.waitForTimeout(100)
  await p.getByRole('button', { name: /^大二/ }).click(); await p.waitForTimeout(100)
  await p.getByRole('button', { name: '有點興趣' }).click(); await p.waitForTimeout(100)
  await p.screenshot({ path: __dirname + '/shots/t54_aftermeet.png', fullPage: true })
  await p.getByRole('button', { name: '存起來' }).click(); await p.waitForTimeout(1500)
  c = await p.evaluate(() => window.__db.contacts.find(c => c.id === 'k1'))
  ok(c.egg_type === '荷包蛋' && c.need_level === '大二' && c.action_type === '軟性活動', '見完了：存進名單 ' + JSON.stringify([c.egg_type, c.need_level, c.action_type, c.next_contact_date]))
  await p.context().close()

  // E. 見完了：王怡茜都選過 → 不問
  p = await open('/lhome', () => { window.__db.counter_logs.push({ id: 'mk2', user_id: 'u', counter_key: 'meetup', date: window.__add(-1), planned_date: window.__add(-1), is_done: false, note: '', contact_id: 'c1' }) })
  const b2 = p.locator('text=約了王怡茜，見了嗎？').first().locator('..').getByRole('button', { name: '見完了' })
  if (await b2.count()) { await b2.first().click(); await p.waitForTimeout(800); t = await body(p); ok(t.includes('和王怡茜見完了') && !t.includes('順便記一下'), '都選過：見完了不問') }
  else ok(false, '找不到王怡茜的見完了')
  await p.context().close()

  console.log('ERR', JSON.stringify(errs))
  await b.close(); process.exit(fail)
})()
