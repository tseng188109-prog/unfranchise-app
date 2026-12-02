// 1 個邀約：一次三個不同難度（輕鬆、一般、事業）、走到哪一步、你常約成這種、邀了記下來、找推薦人一起二對一、名單太少；
// 記一次邀約：邀了什麼分三排、補一句、可以這樣問改成自己的說法、你常用的
const { chromium, devices } = require('playwright')
const { card, openName, options } = require('./meetHelp.cjs')
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const errs = []
  async function open(path, prep, q = '', dark) {
    const c = await b.newContext({ ...devices['iPhone 14'], ...(dark ? { colorScheme: 'dark' } : {}) }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message))
    await p.goto('http://127.0.0.1:8766/?seen=1' + q); await p.waitForTimeout(300)
    if (prep) await p.evaluate(prep)
    await p.evaluate(x => window.__nav(x), path); await p.waitForTimeout(2200)
    const more = p.getByRole('button', { name: '還想再約一位？看推薦 ›' })
    if (await more.count()) { await more.first().evaluate(x => x.click()); await p.waitForTimeout(600) }
    return p
  }
  const ts = p => p.evaluate(() => window.__db.users[0].tag_settings)
  // 三種難度都有人：輕鬆（快生日）、一般（試用品該問了）、事業（核桃陳泓宇）
  const people = () => { const d = window.__db
    d.contacts.push(
      { id: 'e1', user_id: 'u', name: '林小美', egg_type: '荷包蛋', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', birthday: window.__add(2).slice(5), last_contact_date: window.__add(-20) },
      { id: 'm1', user_id: 'u', name: '吳大明', egg_type: '茶葉蛋', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', last_contact_date: window.__add(-40) })
    d.sample_tracking = d.sample_tracking || []
    d.sample_tracking.push({ id: 's1', user_id: 'u', contact_id: 'm1', share_date: window.__add(-5), result: null, followup_3_done: false })
    // 最近約成的大多是產品類：一般那一位標「你常約成這種」
    ;['體驗產品：知覺優格', '19:30 送試用包', '逛網站'].forEach((n, i) => d.contact_logs.push({ id: 'pp' + i, user_id: 'u', contact_id: 'c1', date: window.__add(-10 - i), kind: 'meet_plan', note: n }))
  }

  // A. 三個選擇
  let p = await open('/lhome', people)
  const opts = await options(p)
  ok(opts.map(o => o.level).join() === '輕鬆,一般,事業', '一次三個：輕鬆、一般、事業 ' + JSON.stringify(opts))
  ok(opts.find(o => o.level === '輕鬆').name === '林小美' && opts.find(o => o.level === '一般').name === '吳大明' && opts.find(o => o.level === '事業').name === '陳泓宇', '每一級各一位')
  const body = await p.evaluate(() => document.body.innerText)
  ok(body.includes('挑一個今天做得到的，開口邀就算數：'), '提示：挑一個今天做得到的')
  ok(await openName(p) === '陳泓宇', '先打開最該約的那位（核桃）：' + await openName(p))
  let t = await card(p)
  ok(t.includes('邀了，記下來') && t.includes('找推薦人一起二對一') && /可以這樣問/.test(t), '打開的那位：可以這樣問、邀了記下來、找推薦人一起二對一')
  const step = await p.getByRole('list', { name: '走到哪一步' }).locator('[aria-current=step]').textContent()
  ok(step === '評估事業', '核桃走到「評估事業」：' + step)
  ok(await p.getByRole('list', { name: '走到哪一步' }).count() === 1, '只有打開的那位顯示走到哪一步')
  const mid = p.getByRole('group', { name: '一般：吳大明' })
  ok((await mid.textContent()).includes('你常約成這種') && !(await p.getByRole('group', { name: '事業：陳泓宇' }).textContent()).includes('你常約成這種'), '約成多半是產品類：一般那位標「你常約成這種」')
  ok(!(await mid.textContent()).includes('邀了，記下來') && (await mid.textContent()).includes('試用品給了 5 天'), '沒打開的只顯示理由')
  await p.screenshot({ path: __dirname + '/shots/t53_three.png', fullPage: true })
  // 點一般那位：打開它，事業那位收起來
  await mid.click(); await p.waitForTimeout(400)
  ok(await openName(p) === '吳大明' && !(await p.getByRole('group', { name: '事業：陳泓宇' }).textContent()).includes('邀了，記下來'), '點別的選擇：打開它，原本的收起來')
  ok(await p.getByRole('list', { name: '走到哪一步' }).locator('[aria-current=step]').textContent() === '試用', '試用品該問了：走到「試用」')
  ok(!(await card(p)).includes('找推薦人一起二對一'), '不是事業那位：沒有找推薦人一起二對一')
  ok((await p.evaluate(() => JSON.stringify(window.__db.users[0].tag_settings.meet_rest || {}))).includes('m1'), '打開的那位才記成推薦過')
  // 點名字：到他的頁面
  await p.getByRole('group', { name: '輕鬆：林小美' }).getByText('林小美', { exact: true }).click(); await p.waitForTimeout(800)
  ok(await p.evaluate(() => location.pathname) === '/contacts/e1', '點名字到他的頁面')
  await p.context().close()

  // B. 邀了，記下來 → 記一次邀約，邀誰已經選好
  p = await open('/lhome', people)
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(600)
  ok((await p.evaluate(() => document.body.innerText)).includes('記一次邀約') && (await p.locator('text=邀誰').locator('..').textContent()).includes('陳泓宇'), '邀了，記下來：打開記一次邀約，邀誰是陳泓宇')
  await p.context().close()

  // C. 找推薦人一起二對一
  p = await open('/lhome', () => { window.__db.users[0].referrer_id = 'R'; window.__rpc = { get_people_names: a => (a.p_ids || []).includes('R') ? [{ id: 'R', name: '張美玲' }] : [] } })
  await p.getByRole('button', { name: '找推薦人一起二對一' }).click(); await p.waitForTimeout(800)
  const dlg = p.getByRole('dialog', { name: '找推薦人一起二對一' })
  const say = await dlg.getByRole('textbox', { name: '要傳的話' }).inputValue()
  ok((await dlg.textContent()).includes('傳給你的推薦人：張美玲'), '寫出推薦人是誰')
  ok(say.startsWith('張美玲，我想約陳泓宇二對一，他自己說想了解') && /我先問他週.下午還是週.晚上。$/.test(say), '產生的話：' + say)
  await dlg.getByRole('textbox', { name: '要傳的話' }).fill('美玲，這週四可以陪我嗎？')
  const href = await dlg.getByRole('link', { name: '用 LINE 傳' }).getAttribute('href')
  ok(href === 'https://line.me/R/share?text=' + encodeURIComponent('美玲，這週四可以陪我嗎？'), '改過的字直接用 LINE 傳')
  await p.screenshot({ path: __dirname + '/shots/t53_pair.png' })
  await dlg.getByRole('button', { name: '關閉' }).click(); await p.waitForTimeout(200)
  ok(await dlg.count() === 0, '關閉')
  await p.context().close()
  // 沒有推薦人
  p = await open('/lhome', null)
  await p.getByRole('button', { name: '找推薦人一起二對一' }).click(); await p.waitForTimeout(800)
  const d2 = p.getByRole('dialog', { name: '找推薦人一起二對一' })
  ok((await d2.textContent()).includes('沒有推薦人的話，一樣可以複製') && (await d2.getByRole('textbox').inputValue()).startsWith('我想約陳泓宇'), '沒有推薦人：不稱呼，提示可以傳給夥伴')
  await p.context().close()

  // D. 名單太少
  p = await open('/lhome', () => { const d = window.__db; d.contacts.forEach(c => { if (!['w1', 'w2'].includes(c.id)) c.is_archived = true }) })
  const few = p.getByRole('group', { name: '名單裡可以約的人還不多' })
  ok(await few.count() === 1 && /還不多（[0-4] 位）/.test(await few.textContent()), '可以推薦的不到 5 位：幫你擴大名單：' + (await few.count() ? await few.textContent() : ''))
  ok((await options(p)).length >= 1, '有推薦的人還是列出來')
  await p.screenshot({ path: __dirname + '/shots/t53_few.png', fullPage: true })
  await few.getByRole('button', { name: '＋ 加一位到名單' }).click(); await p.waitForTimeout(600)
  ok(await p.evaluate(() => location.pathname) === '/contacts/new', '加一位到名單：到新增名單')
  await p.context().close()
  p = await open('/lhome', people, '&many=12')
  ok(await p.getByRole('group', { name: '名單裡可以約的人還不多' }).count() === 0, '名單夠：不顯示')
  await p.context().close()

  // E. 記一次邀約：邀了什麼
  p = await open('/lhome', () => { const d = window.__db
    d.contact_logs.push({ id: 'ty1', user_id: 'u', contact_id: 'c1', date: window.__add(-20), kind: 'invite_wait', note: '邀了，等回覆：取貨 知覺優格' },
      { id: 'ty2', user_id: 'u', contact_id: 'c2', date: window.__add(-30), kind: 'meet_plan', note: '19:30 取貨 知覺優格' },
      { id: 'ty3', user_id: 'u', contact_id: 'c2', date: window.__add(-31), kind: 'meet_plan', note: '只寫過一次的' }) })
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(800)
  const sheetText = () => p.evaluate(() => document.body.innerText.slice(document.body.innerText.lastIndexOf('記一次邀約')))
  let st = await sheetText()
  ok(['你常用的', '輕鬆', '產品', '事業'].every(x => st.includes(x)), '分成你常用的、輕鬆、產品、事業')
  ok(st.includes('取貨 知覺優格') && !st.includes('只寫過一次的'), '你常用的：寫過兩次的才放')
  ok(await p.getByRole('button', { name: '體驗產品' }).count() === 1 && await p.getByRole('button', { name: '產品體驗會' }).count() === 0 && await p.getByRole('button', { name: '更多' }).count() === 3, '每排先露 3 個，各有「更多」')
  ok(st.includes('都不是？按「更多」可以自己寫。') && await p.getByRole('textbox', { name: '或自己寫' }).count() === 0, '自己寫收在更多裡')
  await p.screenshot({ path: __dirname + '/shots/t53_sheet.png', fullPage: true })
  await p.getByRole('button', { name: '更多' }).first().click(); await p.waitForTimeout(200)
  ok(await p.getByRole('button', { name: '產品體驗會' }).count() === 1 && await p.getByRole('button', { name: '視訊聊聊' }).count() === 1 && await p.getByRole('button', { name: '更多' }).count() === 0 && await p.getByRole('textbox', { name: '或自己寫' }).count() === 1, '按更多：三排全部打開，出現或自己寫')
  // 點體驗產品、補一句
  await p.getByRole('button', { name: '體驗產品' }).click(); await p.waitForTimeout(200)
  await p.getByRole('textbox', { name: '補充一下' }).fill('知覺優格'); await p.waitForTimeout(200)
  st = await sheetText()
  ok(st.includes('會記成：體驗產品：知覺優格'), '補一句：寫出會記成什麼')
  ok(/可以這樣問\s*「我最近在用一個覺得不錯的東西/.test(st), '點了動作：帶出可以這樣問')
  // 改成我的說法
  await p.getByRole('button', { name: '改成我的說法' }).last().click(); await p.waitForTimeout(200)
  ok((await sheetText()).includes('只有你自己看得到，推薦人和夥伴看不到。'), '改說法：寫明只有自己看得到')
  await p.getByRole('textbox', { name: '你的說法' }).fill('「欸我最近早餐都配知覺優格，週末拿一罐給你吃吃看好不好？」')
  await p.screenshot({ path: __dirname + '/shots/t53_mine_edit.png', fullPage: true })
  await p.getByRole('button', { name: '存成我的說法' }).click(); await p.waitForTimeout(800)
  ok((await ts(p)).say_mine && (await ts(p)).say_mine['體驗產品'].includes('早餐都配知覺優格'), '存進帳號設定：' + JSON.stringify((await ts(p)).say_mine))
  ok((await ts(p)).daily_mode === 'std', '沒蓋掉其他設定')
  st = await sheetText()
  ok(st.includes('你的說法') && st.includes('早餐都配知覺優格'), '存好之後顯示你的說法')
  // 換到別的動作再換回來：還是自己的說法
  await p.getByRole('button', { name: '送試用包' }).click(); await p.waitForTimeout(150)
  ok(/我這裡有幾包試用包/.test(await sheetText()), '換動作：換成那個動作的說法')
  await p.getByRole('button', { name: '體驗產品' }).click(); await p.waitForTimeout(150)
  ok((await sheetText()).includes('早餐都配知覺優格'), '再選體驗產品：先帶出自己的說法')
  // 存成還在等回覆
  await p.getByRole('textbox', { name: '補充一下' }).fill('知覺優格')
  await p.getByRole('button', { name: '還在等回覆' }).click()
  await p.getByRole('button', { name: '記下來', exact: true }).click(); await p.waitForTimeout(1500)
  const saved = await p.evaluate(() => window.__db.contact_logs.filter(l => l.contact_id === 'w1' && l.kind === 'invite_wait').map(l => l.note))
  ok(saved.includes('邀了，等回覆：體驗產品：知覺優格'), '存起來是「體驗產品：知覺優格」：' + saved)
  await p.context().close()

  // F. 你常用的：按 ✕ 拿掉；自己寫
  p = await open('/lhome', () => { const d = window.__db
    d.contact_logs.push({ id: 'ty1', user_id: 'u', contact_id: 'c1', date: window.__add(-20), kind: 'invite_wait', note: '邀了，等回覆：取貨 知覺優格' },
      { id: 'ty2', user_id: 'u', contact_id: 'c2', date: window.__add(-30), kind: 'meet_plan', note: '取貨 知覺優格' }) })
  await p.getByRole('button', { name: '邀了，記下來' }).click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: '取貨 知覺優格', exact: true }).click(); await p.waitForTimeout(150)
  ok(!/可以這樣問/.test(await sheetText()) && await p.getByRole('textbox', { name: '補充一下' }).count() === 0, '選你常用的：直接用那句，不用補充')
  await p.getByRole('button', { name: '從你常用的拿掉取貨 知覺優格' }).click(); await p.waitForTimeout(800)
  ok(!(await sheetText()).includes('取貨 知覺優格') && ((await ts(p)).plan_hide || []).includes('取貨 知覺優格'), '按 ✕：拿掉，下次也不出現')
  await p.getByRole('button', { name: '更多' }).first().click()
  await p.getByRole('textbox', { name: '或自己寫' }).fill('週六帶他去聽讀書會')
  ok(await p.getByRole('button', { name: '體驗產品' }).evaluate(x => getComputedStyle(x).fontWeight) !== '600', '自己寫：動作都不亮')
  await p.context().close()

  // G. 首頁也用自己的說法
  p = await open('/lhome', () => { window.__db.users[0].tag_settings.say_mine = { 慶生: '「生日快樂！這週找一天我請你吃蛋糕？」' };
    const d = window.__db; d.contacts.push({ id: 'e1', user_id: 'u', name: '林小美', egg_type: '荷包蛋', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', birthday: window.__add(2).slice(5), last_contact_date: window.__add(-20) }) })
  await p.getByRole('group', { name: '輕鬆：林小美' }).click(); await p.waitForTimeout(400)
  t = await card(p)
  ok(t.includes('請你吃蛋糕') && t.includes('你的說法'), '首頁快生日的那位：用自己的慶生說法')
  await p.context().close()

  // H. 深色
  p = await open('/lhome', people, '', true)
  await p.screenshot({ path: __dirname + '/shots/t53_dark.png', fullPage: true })
  await p.context().close()

  console.log('ERR', errs.slice(0, 5)); await b.close(); process.exit(fail || errs.length ? 1 : 0)
})()
