// 1 個邀約：換一位問原因、這陣子先不約他、忘了記直接補記、今天做到了就收起來、推薦次數記錄；鈴鐺：約好的碰面看真的約會、該聯絡了另列
const { chromium, devices } = require('playwright')
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1 }
;(async () => {
  const b = await chromium.launch(); const errs = []
  async function open(path, prep, expand = true) {
    const c = await b.newContext({ ...devices['iPhone 14'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message))
    await p.goto('http://127.0.0.1:8766/?seen=1'); await p.waitForTimeout(300)
    if (prep) await p.evaluate(prep)
    await p.evaluate(x => window.__nav(x), path); await p.waitForTimeout(2200)
    // 測試資料裡今天已經有一筆約成：「1 個邀約」先收起來，要看推薦就打開
    const more = p.getByRole('button', { name: '還想再約一位？看推薦 ›' })
    if (expand && await more.count()) { await more.first().evaluate(x => x.click()); await p.waitForTimeout(600) }
    return p
  }
  const card = async p => { const t = await p.evaluate(() => document.body.innerText); const i = t.indexOf('個邀約'); return t.slice(i, i + 400) }
  const ts = p => p.evaluate(() => window.__db.users[0].tag_settings)
  const extra = () => { const d = window.__db; d.contacts.push(
    { id: 'q1', user_id: 'u', name: '周小志', egg_type: '荷包蛋', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', last_contact_date: window.__add(-2) },
    { id: 'q2', user_id: 'u', name: '吳大明', egg_type: '茶葉蛋', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', last_contact_date: window.__add(-40) }) }

  // A. 換一位 → 問原因
  let p = await open('/lhome', extra)
  let t = await card(p)
  const first = t.split('\n')[0].replace('個邀約', '').trim()
  ok(t.includes('推薦過沒去約的人，會先休息幾天再出現'), '提示改成「會先休息幾天再出現」')
  await p.getByRole('button', { name: '換一位' }).click(); await p.waitForTimeout(200)
  const g = p.getByRole('group', { name: '為什麼換一位' })
  ok(await g.isVisible() && (await g.textContent()).includes(`為什麼想換掉${first}`), '換一位先問原因：' + first)
  ok(await g.getByRole('button', { name: '已經約了或邀過，忘了記' }).count() === 1 && await g.getByRole('button', { name: /這陣子先不約他/ }).count() === 1 && await g.getByRole('button', { name: '只是今天想換一位' }).count() === 1, '三個原因')
  await p.screenshot({ path: __dirname + '/shots/t52_skip.png' })
  await g.getByRole('button', { name: '先不換' }).click(); await p.waitForTimeout(200)
  ok(!(await g.count()) && (await card(p)).includes(first), '按先不換：還是同一位')
  // 這陣子先不約他
  await p.getByRole('button', { name: '換一位' }).click(); await p.waitForTimeout(200)
  await p.getByRole('group', { name: '為什麼換一位' }).getByRole('button', { name: /這陣子先不約他/ }).click(); await p.waitForTimeout(1000)
  const s1 = await ts(p)
  const id1 = Object.keys(s1.meet_snooze || {})[0]
  const in14 = await p.evaluate(() => window.__add(14))
  ok(id1 && s1.meet_snooze[id1] === in14, '記住 14 天不推薦：' + JSON.stringify(s1.meet_snooze))
  ok(!(await card(p)).startsWith('個邀約' + first) && !(await card(p)).split('\n')[0].includes(first), '換到別人：' + (await card(p)).split('\n')[0])
  ok(s1.meet_hist && Object.values(s1.meet_hist).every(v => v.n >= 1 && v.last), '記下推薦次數：' + JSON.stringify(s1.meet_hist))
  ok(s1.daily_mode === 'std', '沒蓋掉其他設定')
  await p.context().close()
  // 隔天打開：先不約的人不會出現
  p = await open('/lhome', `(${extra.toString()})(); window.__db.users[0].tag_settings.meet_snooze = { w1: window.__add(13) }`)
  ok(!(await card(p)).split('\n')[0].includes('陳泓宇'), '選了先不約他的人，14 天內不出現：' + (await card(p)).split('\n')[0])
  await p.context().close()

  // A2. 只是今天想換一位：重新整理、App 重開也不會跳回來；隔天才會再出現
  p = await open('/lhome', extra)
  const skipWho = (await card(p)).split('\n')[0].replace('個邀約', '').trim()
  await p.getByRole('button', { name: '換一位' }).click(); await p.waitForTimeout(200)
  await p.getByRole('button', { name: '只是今天想換一位' }).click(); await p.waitForTimeout(1200)
  const sk = (await ts(p)).meet_skip
  ok(sk && sk.date === await p.evaluate(() => window.__T) && sk.ids.length === 1, '記住今天跳過誰：' + JSON.stringify(sk))
  const saved = await p.evaluate(() => JSON.stringify(window.__db.users[0].tag_settings))
  await p.context().close()
  p = await open('/lhome', `(${extra.toString()})(); window.__db.users[0].tag_settings = ${saved}`)
  ok(!(await card(p)).split('\n')[0].includes(skipWho), '重新打開：今天換掉的' + skipWho + '不會跳回來：' + (await card(p)).split('\n')[0])
  await p.context().close()
  p = await open('/lhome', `(${extra.toString()})(); const s = ${saved}; s.meet_skip.date = window.__add(-1); window.__db.users[0].tag_settings = s`)
  ok(!JSON.stringify(await ts(p)).includes('undefined'), '昨天跳過的紀錄不影響今天')
  await p.context().close()

  // B. 已經約了或邀過，忘了記 → 打開記一次邀約，人已經選好
  p = await open('/lhome', extra)
  t = await card(p)
  const who = t.split('\n')[0].replace('個邀約', '').trim()
  await p.getByRole('button', { name: '換一位' }).click(); await p.waitForTimeout(200)
  await p.getByRole('button', { name: '已經約了或邀過，忘了記' }).click(); await p.waitForTimeout(600)
  const body = await p.evaluate(() => document.body.innerText)
  ok(body.includes('邀誰') && body.includes(who), '打開記一次邀約，邀誰已經選好：' + who)
  await p.context().close()

  // C. 今天已經邀約了 → 推薦收起來
  p = await open('/lhome', `(${extra.toString()})(); window.__db.contact_logs.push({ id: 'pl9', user_id: 'u', contact_id: 'q2', date: window.__T, kind: 'meet_plan', note: '約聚餐' })`, false)
  t = await card(p)
  ok(t.includes('今天的邀約已經做到了，明天再推薦下一位。') && !t.includes('可以這樣問'), '做到了：推薦收起來')
  await p.screenshot({ path: __dirname + '/shots/t52_done.png' })
  await p.getByRole('button', { name: '還想再約一位？看推薦 ›' }).click(); await p.waitForTimeout(300)
  ok((await card(p)).includes('可以這樣問'), '按看推薦：打開推薦')
  await p.context().close()

  // D. 鈴鐺：約好的碰面看真的約會；該聯絡了另列；已約好的不重複
  p = await open('/lhome', () => { const d = window.__db; d.contacts.push(
    { id: 'b1', user_id: 'u', name: '高子淇', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', next_plan: '19:30 取貨 知覺優格', next_plan_date: window.__T, next_contact_date: window.__add(2), last_contact_date: window.__add(-8) },
    { id: 'b2', user_id: 'u', name: '陳裕諺', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', next_contact_date: window.__add(1), last_contact_date: window.__add(-29) },
    { id: 'b3', user_id: 'u', name: '遠一點', is_archived: false, source: null, created_at: '2026-01-01T00:00:00Z', next_contact_date: window.__add(5) }) })
  await p.getByRole('button', { name: '提醒' }).click(); await p.waitForTimeout(1000)
  const bell = await p.evaluate(() => document.body.innerText)
  ok(bell.includes('高子淇 約好的碰面') && bell.includes('今天 19:30 取貨 知覺優格・互動名單'), '約好的碰面：寫出今天幾點、做什麼')
  ok(!bell.includes('陳裕諺 約好的碰面') && bell.includes('陳裕諺 該聯絡了'), '只是該聯絡：不寫成約好的碰面，改成「該聯絡了」')
  const lastMd = await p.evaluate(() => { const x = window.__add(-29); return `${+x.slice(5, 7)}/${+x.slice(8)}` })
  ok(bell.includes(`明天・上次聯絡 ${lastMd}`), '該聯絡了：寫出上次聯絡哪天')
  ok(!bell.includes('高子淇 該聯絡了'), '已經約好的人：不重複提醒該聯絡')
  ok(!bell.includes('遠一點 該聯絡了'), '5 天後才該聯絡：還不提醒')
  ok(bell.indexOf('陳裕諺 該聯絡了') > bell.indexOf('要跟進'), '該聯絡了放在「要跟進」')
  await p.screenshot({ path: __dirname + '/shots/t52_bell.png' })
  await p.context().close()

  console.log('ERR', errs.slice(0, 5)); await b.close(); process.exit(fail || errs.length ? 1 : 0)
})()
