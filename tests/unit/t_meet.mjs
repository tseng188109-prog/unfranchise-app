import { pickMeet, rankMeet, whyOf, isResting, nextRest, sayFor, canPick, nextHist, nextSnooze, restDaysFor, birthdayIn } from '../../src/lib/meetPick.js'
let P = 0, F = 0; const ok = (c, m) => { if (c) P++; else { F++; console.log('FAIL', m) } }
const T = '2026-11-13' // 週五
const ctx0 = { lastMeet: {}, lastPlan: {}, sampleAt: {}, rest: {} }
const C = (id, x = {}) => ({ id, name: id, is_archived: false, source: null, egg_type: '荷包蛋', ...x })
// 1. 見過面還沒約下次
let ctx = { ...ctx0, lastMeet: { a: '2026-11-08' } }
ok(whyOf(C('a'), ctx, T).tier === 1 && whyOf(C('a'), ctx, T).text === '11/8 見過，還沒約下一次', 'tier1 text')
ctx = { ...ctx0, lastMeet: { a: '2026-11-08' }, lastPlan: { a: '2026-11-09' } }
ok(whyOf(C('a', { last_contact_date: '2026-11-09' }), ctx, T).tier !== 1, '見完已約下次 → 不是第一類')
ctx = { ...ctx0, lastMeet: { a: '2026-10-01' } }
ok(whyOf(C('a'), ctx, T).tier !== 1, '30 天前見的不算')
ok(whyOf(C('a'), { ...ctx0, lastMeet: { a: T } }, T).text === '今天才見過，趁還記得約下一次', '今天見')
// 2. 試用品
ok(whyOf(C('b'), { ...ctx0, sampleAt: { b: '2026-11-08' } }, T).tier === 3 && whyOf(C('b'), { ...ctx0, sampleAt: { b: '2026-11-08' } }, T).text === '試用品給了 5 天，問問用得怎樣', 'tier2')
ok(whyOf(C('b'), { ...ctx0, sampleAt: { b: '2026-11-12' } }, T).tier !== 3, '試用品才給 1 天不算')
// 3. 核桃
ok(whyOf(C('c', { need_level: '大四', last_contact_date: '2026-11-01' }), ctx0, T).tier === 2, '核桃第二 大四')
ok(whyOf(C('c', { interest_level: '很有興趣' }), ctx0, T).text === '他自己說想了解（很有興趣）', 'tier3 text')
ok(whyOf(C('c2'), { ...ctx0, lastPlan: { c2: '2026-11-01' }, lastBizPlan: { c2: { date: '2026-11-01', label: '一對一會談' } } }, T).text === '他答應聽一對一會談，趁熱約下一次', '答應聽一對一 → 核桃')
ok(whyOf(C('c3', { last_contact_date: '2026-10-20' }), { ...ctx0, lastPlan: { c3: '2026-11-01' } }, T).tier === 5, '只約過吃飯 → 不是核桃')
// 4. 最近聊過
ok(whyOf(C('d', { last_contact_date: '2026-11-11' }), ctx0, T).text === '前天才聊過，趁熱約', 'tier4 前天')
ok(whyOf(C('d', { last_contact_date: T }), ctx0, T).text === '今天才聊過，趁熱約', 'tier4 今天')
ok(whyOf(C('d', { last_contact_date: '2026-11-06' }), ctx0, T).text === '7 天前聊過，趁熱約', 'tier4 7 天')
ok(whyOf(C('d', { last_contact_date: '2026-11-05' }), ctx0, T).tier === 5, '8 天前 → 輪流')
// 5 / 生雞蛋
ok(whyOf(C('e', { egg_type: '生雞蛋', last_contact_date: T }), ctx0, T) === null, '生雞蛋不推薦')
ok(whyOf(C('e', { egg_type: null }), ctx0, T).tier === 5, '熟悉度沒填也輪得到')
ok(whyOf(C('e', { egg_type: '茶葉蛋', last_contact_date: '2026-10-20' }), ctx0, T).text.includes('很熟了'), '茶葉蛋說法')
// 不推薦的人
ok(!canPick(C('f', { is_muted: true }), ctx0, T), '時機未到')
ok(!canPick(C('f', { next_plan: '一對一', next_plan_date: '2026-11-20' }), ctx0, T), '已約好')
ok(canPick(C('f', { next_plan: '一對一', next_plan_date: '2026-11-01' }), ctx0, T), '約的日子已過可以再推')
ok(!canPick(C('f', { invite_cool_until: '2026-11-15' }), ctx0, T), '剛邀過沒約成')
ok(!canPick(C('f', { referral_stage: '暫時婉拒' }), ctx0, T), '暫時婉拒')
ok(!canPick(C('f', { interest_level: '沒興趣', last_contact_date: '2026-11-01' }), ctx0, T), '沒興趣 30 天內')
// 休息 3 天
ok(!isResting({ x: T }, 'x', T), '今天推薦的今天照樣推')
ok(isResting({ x: '2026-11-12' }, 'x', T) && isResting({ x: '2026-11-10' }, 'x', T), '1~3 天前推薦過 → 休息')
ok(!isResting({ x: '2026-11-09' }, 'x', T), '4 天前推薦過 → 可以再出現')
const nr = nextRest({ old: '2026-10-25', y: '2026-11-11' }, 'z', T)
ok(!('old' in nr) && nr.y === '2026-11-11' && nr.z === T, '清掉過期的休息紀錄')
// 排序：第一類優先，首選 10 在同類先
const list = [C('w', { last_contact_date: '2026-11-12' }), C('m'), C('t', { last_contact_date: '2026-11-12', is_top10: true }), C('n', { last_contact_date: '2026-11-12' })]
ctx = { ...ctx0, lastMeet: { m: '2026-11-10' } }
const rk = rankMeet(list, ctx, T)
ok(rk[0].id === 'm' && rk[1].id === 't', '見過面最前，首選 10 在同類先 ' + rk.map(r => r.id))
// 換一位：先換到不同來源
const p1 = pickMeet(list, ctx, T, ['m'])
ok(p1 && p1.pickWhy.tier !== 1, '換一位換到不同來源')
const many = [C('m'), C('m2'), C('w', { last_contact_date: '2026-11-12' })]
const p2 = pickMeet(many, { ...ctx0, lastMeet: { m: '2026-11-10', m2: '2026-11-11' } }, T, ['m'])
ok(p2.id === 'w', '同類還有人也先換到別類 ' + p2.id)
ok(pickMeet(many, { ...ctx0, lastMeet: { m: '2026-11-10', m2: '2026-11-11' } }, T, ['m', 'w']).id === 'm2', '別類沒人了才換同類')
// 每天輪流：一堆同類的人，不同天推薦不同人，休息會換人
const pool = Array.from({ length: 30 }, (_, i) => C('p' + i, { last_contact_date: '2026-09-01' }))
const days = ['2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17']
const picks = days.map(d => pickMeet(pool, ctx0, d).id)
ok(new Set(picks).size >= 4, '一般名單每天會換人 ' + picks)
let rest = {}; const seq = []
days.forEach(d => { const p = pickMeet(pool, { ...ctx0, rest }, d); seq.push(p.id); rest = nextRest(rest, p.id, d) })
ok(seq.slice(0, 4).every((x, i, a) => a.indexOf(x) === i), '推薦過沒約，3 天內不會再出現 ' + seq)
// 只有一位：休息完會回來
rest = { solo: '2026-11-12' }
ok(pickMeet([C('solo', { last_contact_date: '2026-11-12' })], { ...ctx0, rest }, T).id === 'solo', '名單只有他、他在休息 → 還是推薦他')
ok(pickMeet([C('solo', { last_contact_date: '2026-11-12' }), C('two', { last_contact_date: '2026-11-12' })], { ...ctx0, rest }, T).id === 'two', '有別人時先推別人')
// 說法：給兩個時間（週五 → 週六下午、週日晚上）
ok(sayFor(4, T).includes('週六下午還是週日晚上'), '說法給兩個時間 ' + sayFor(4, T))
ok(sayFor(1, T).includes('你最喜歡的是哪部分'), '見過面的說法')
// 顧客、夥伴不會是核桃
ok(whyOf(C('g', { source: 'customer', interest_level: '很有興趣' }), ctx0, T).tier !== 2, '顧客不是核桃')
ok(whyOf(C('h'), { ...ctx0, lastMeet: { h: { date: '2026-11-10', tool: '一對一會談' } } }, T).text === '11/10 一對一會談後，還沒約下一次', '一對一會談後')
ok(whyOf(C('h'), { ...ctx0, lastMeet: { h: { date: T, tool: '三方通話' } } }, T).text === '今天三方通話完，趁還記得約下一次', '今天三方通話')
ok(whyOf(C('h'), { ...ctx0, lastMeet: { h: { date: '2026-11-10', tool: null } } }, T).text === '11/10 見過，還沒約下一次', '見完了記一下（沒工具）')
ok(whyOf(C('h', { interest_level: '很有興趣' }), { ...ctx0, lastMeet: { h: { date: '2026-11-10', tool: '二對一會談' } } }, T).tier === 1, '聽過說明的核桃 → 還是第一類')
const rk2 = rankMeet([C('s1'), C('w9', { interest_level: '有點興趣' })], { ...ctx0, sampleAt: { s1: '2026-11-05' } }, T)
ok(rk2[0].id === 'w9' && rk2[1].id === 's1', '核桃在試用品前面')
ok(sayFor(2, T).includes('你上次說想多了解') && sayFor(3, T).includes('試用品用起來'), '說法跟著新順序')

// ── 推薦過沒動作：休息越來越久 ──
ok(restDaysFor(1) === 3 && restDaysFor(2) === 7 && restDaysFor(3) === 14 && restDaysFor(5) === 14, '休息 3 → 7 → 14 天')
const w = C('w1', { last_contact_date: '2026-11-01' })
let h = nextHist({}, w, { tier: 5 }, '2026-11-01')
ok(h.w1.n === 1, '第一次推薦：1')
h = nextHist(h, w, { tier: 5 }, '2026-11-05')
ok(h.w1.n === 1, '推薦那天有聊過（上次聯絡＝推薦那天）：算有動作，從 1 算')
const w2 = C('w2', { last_contact_date: '2026-10-01' })
h = nextHist({}, w2, { tier: 5 }, '2026-11-01'); h = nextHist(h, w2, { tier: 5 }, '2026-11-05'); h = nextHist(h, w2, { tier: 5 }, '2026-11-13')
ok(h.w2.n === 3, '推薦三次都沒聊：3')
ok(nextHist(h, w2, { tier: 5 }, '2026-11-13').w2.n === 3, '同一天重複算不會加')
ok(!canPick(w2, { ...ctx0, rest: { w2: '2026-11-13' }, hist: h }, '2026-11-26') && canPick(w2, { ...ctx0, rest: { w2: '2026-11-13' }, hist: h }, '2026-11-28'), '第三次推薦後休息 14 天')
ok(!canPick(w2, { ...ctx0, rest: { w2: '2026-11-13' }, hist: { w2: { n: 1 } } }, '2026-11-16') && canPick(w2, { ...ctx0, rest: { w2: '2026-11-13' }, hist: { w2: { n: 1 } } }, '2026-11-17'), '第一次推薦後休息 3 天')
const w3 = C('w3', { last_contact_date: '2026-11-10' })
ok(nextHist({ w3: { n: 2, last: '2026-11-08', met: null } }, w3, { tier: 4 }, T).w3.n === 1, '推薦後有記互動：重新從 1 算')
// ── 見過面最多優先 3 次 ──
const mctx = { ...ctx0, lastMeet: { mm: '2026-11-06' } }
const mmC = C('mm', { last_contact_date: '2026-11-06' })
ok(whyOf(mmC, { ...mctx, hist: { mm: { n: 2, last: '2026-11-10', met: '2026-11-06' } } }, T).tier === 1, '推薦 2 次：還是優先')
ok(whyOf(mmC, { ...mctx, hist: { mm: { n: 3, last: '2026-11-10', met: '2026-11-06' } } }, T).tier !== 1, '推薦 3 次都沒約：回到一般排序')
ok(whyOf(mmC, { ...mctx, hist: { mm: { n: 3, last: T, met: '2026-11-06' } } }, T).tier === 1, '第 3 次就是今天：今天照樣顯示')
ok(whyOf(mmC, { ...mctx, lastMeet: { mm: '2026-11-12' }, hist: { mm: { n: 3, last: '2026-11-10', met: '2026-11-06' } } }, T).tier === 1, '又見了一次面：重新優先')
ok(nextHist({}, mmC, whyOf(mmC, mctx, T), T).mm.met === '2026-11-06', '記下是哪次見面')
// ── 這陣子先不約他 ──
const sz = nextSnooze({ old: '2026-11-01' }, 'q', T)
ok(sz.q === '2026-11-27' && !('old' in sz), '先不約他：14 天，清掉過期的')
ok(!canPick(C('q'), { ...ctx0, snooze: sz }, '2026-11-26') && canPick(C('q'), { ...ctx0, snooze: sz }, '2026-11-27'), '14 天內不推薦，第 14 天回來')
// ── 新的推薦理由 ──
ok(birthdayIn('11-15', T) === 2 && birthdayIn('1990-11-13', T) === 0 && birthdayIn('01-02', '2026-12-30') === 3 && birthdayIn('', T) === null, '生日還有幾天（含跨年、含年份格式）')
ok(whyOf(C('b1', { birthday: '11-18', egg_type: '生雞蛋' }), ctx0, T).tier === 3.2, '快生日：生雞蛋也推薦')
ok(whyOf(C('b1', { birthday: '11-15' }), ctx0, T).text === '2 天後生日，約吃飯慶生', '生日說法')
ok(whyOf(C('b2', { birthday: '11-25', last_contact_date: '2026-11-01' }), ctx0, T).tier === 5, '生日還很久：不算')
ok(whyOf(C('a1', { asked_products: '益生菌、魚油' }), ctx0, T).text === '他問過「益生菌」，約他來取貨或試試看', '問過產品')
ok(whyOf(C('a2', { pain_point: '睡不好' }), ctx0, T).text === '他提過「睡不好」的困擾，約他聊聊、試試產品', '寫了痛點')
ok(whyOf(C('a1', { asked_products: '益生菌', last_contact_date: '2026-11-01' }), { ...ctx0, lastAsk: { a1: '2026-11-01' } }, T).tier !== 3.4, '30 天內邀過：不用問過產品這個理由')
ok(whyOf(C('a1', { asked_products: '益生菌' }), { ...ctx0, lastAsk: { a1: '2026-10-01' } }, T).tier === 3.4, '邀過超過 30 天：可以再推')
ok(whyOf(C('n1', { last_contact_date: '2026-10-20' }), { ...ctx0, lastNo: { n1: { date: '2026-10-20', reason: '最近比較忙' } } }, T).text === '上次說最近比較忙，過了一陣子，約個短一點的下午茶', '冷靜期過了：照原因換方式')
ok(whyOf(C('n2', { last_contact_date: '2026-10-20' }), { ...ctx0, lastNo: { n2: { date: '2026-10-20', reason: '還沒興趣' } } }, T).text.includes('不談事業'), '還沒興趣：不談事業')
ok(whyOf(C('n3', { last_contact_date: '2026-08-01' }), { ...ctx0, lastNo: { n3: { date: '2026-08-01', reason: '最近比較忙' } } }, T).tier === 5, '沒約成超過 60 天：不用這個理由')
ok(whyOf(C('n4', { last_contact_date: '2026-10-20' }), { ...ctx0, lastNo: { n4: { date: '2026-10-20', reason: '之後再說' } }, lastPlan: { n4: '2026-10-25' } }, T).tier !== 3.6, '後來又約成了：不用這個理由')
ok(whyOf(C('r1', { egg_type: '生雞蛋', last_contact_date: T }), { ...ctx0, talks14: { r1: 3 } }, T).tier === 4.5, '生雞蛋 14 天聊 3 次：推薦')
ok(whyOf(C('r1', { egg_type: '生雞蛋', last_contact_date: T }), { ...ctx0, talks14: { r1: 2 } }, T) === null, '生雞蛋聊 2 次：還不推')
const order = rankMeet([C('o5', { last_contact_date: '2026-10-01' }), C('o4', { last_contact_date: '2026-11-12' }), C('o45', { egg_type: '生雞蛋', last_contact_date: T }),
  C('o36', { last_contact_date: '2026-10-20' }), C('o34', { asked_products: '魚油' }), C('o32', { birthday: '11-14' }), C('o3', {})],
  { ...ctx0, sampleAt: { o3: '2026-11-08' }, lastNo: { o36: { date: '2026-10-20', reason: '之後再說' } }, talks14: { o45: 4 } }, T).map(c => c.id)
ok(order.join() === 'o3,o32,o34,o36,o4,o45,o5', '新順序：試用品 → 生日 → 問過產品 → 冷靜期過了 → 聊得熱 → 生雞蛋聊很多 → 輪流 ' + order)
ok(sayFor(3.2, T).includes('慶生') && sayFor(3.4, T, { asked: true, topic: '益生菌' }).includes('你上次問的益生菌') && sayFor(4.5, T).includes('喝杯咖啡'), '新理由的說法')

// ---- 三個不同難度的選擇、走到哪一步、你常約成這種 ----
{
  const { pickMeet3, levelOf, stageOf, oftenLevel, pickableCount, actionOfTier } = await import('../../src/lib/meetPick.js')
  const IA = await import('../../src/lib/inviteActions.js')
  const J = await import('../../src/lib/jar.js')
  ok(levelOf({ tier: 2 }) === 'biz' && levelOf({ tier: 1, tool: '一對一會談' }) === 'biz' && levelOf({ tier: 1, tool: null }) === 'mid', '核桃、聽過說明 → 事業；只是見過面 → 一般')
  ok(levelOf({ tier: 3 }) === 'mid' && levelOf({ tier: 3.4 }) === 'mid' && levelOf({ tier: 3.6 }) === 'mid' && levelOf({ tier: 4 }) === 'mid', '試用品、問過產品、冷靜期過了、聊得熱 → 一般')
  ok(levelOf({ tier: 3.2 }) === 'easy' && levelOf({ tier: 4.5 }) === 'easy' && levelOf({ tier: 5 }) === 'easy', '快生日、生雞蛋聊很多、輪流 → 輕鬆')
  const people = [C('e1', { last_contact_date: '2026-10-01' }), C('e2', { birthday: '11-15' }), C('m1', { last_contact_date: '2026-11-12' }), C('m2', {}),
    C('b1', {})]
  const cx = { ...ctx0, sampleAt: { m2: '2026-11-08' }, lastMeet: { b1: { date: '2026-11-10', tool: '二對一會談' } } }
  let three = pickMeet3(people, cx, T)
  ok(three.map(o => o.level).join() === 'easy,mid,biz', '一次三個：輕鬆、一般、事業 ' + three.map(o => o.level))
  ok(three[0].contact.id === 'e2' && three[1].contact.id === 'm2' && three[2].contact.id === 'b1', '每一級挑最該約的：' + three.map(o => o.contact.id))
  three = pickMeet3(people, cx, T, ['e2', 'b1'])
  ok(three.map(o => o.contact.id).join() === 'e1,m2', '換一位：輕鬆換下一位，事業沒人就不列 ' + three.map(o => o.contact.id))
  ok(pickMeet3([C('x', {})], { ...ctx0, rest: { x: '2026-11-12' } }, T).length === 1, '大家都在休息：還是給一位')
  ok(pickableCount(people, { ...cx, rest: { e1: '2026-11-12' } }, T) === 5, '能推薦幾位：休息中的也算')
  ok(stageOf(C('a'), { tier: 2 }) === 4 && stageOf(C('a'), { tier: 1, tool: '一對一會談' }) === 5 && stageOf(C('a'), { tier: 1 }) === 2, '走到哪一步：核桃在評估事業、聽過說明在跟進、見過面在見面')
  ok(stageOf(C('a'), { tier: 3 }) === 3 && stageOf(C('a', { egg_type: '生雞蛋' }), { tier: 4.5 }) === 1 && stageOf(C('a'), { tier: 5 }) === 2, '試用品在試用、生雞蛋在變熟、其他在見面')
  const logs = n => Array.from({ length: n }, (_, i) => ({ date: '2026-11-0' + (i + 1), note: '14:00 體驗產品：知覺優格' }))
  ok(oftenLevel(logs(3), T) === 'mid' && oftenLevel(logs(2), T) === null, '約成產品類 3 次 → 你常約成「一般」；2 次不標')
  ok(oftenLevel([...logs(3), { date: '2026-11-05', note: '約聚餐' }, { date: '2026-11-06', note: '慶生' }, { date: '2026-11-07', note: '一起運動或散步' }], T) === null, '兩種一樣多：不標')
  ok(oftenLevel([{ date: '2026-07-01', note: '一對一會談' }, { date: '2026-07-02', note: '一對一會談' }, { date: '2026-07-03', note: '一對一會談' }], T) === null, '90 天前的不算')
  ok(actionOfTier({ tier: 3.2 }) === '慶生' && actionOfTier({ tier: 1 }) === null, '首頁說法對應的動作')
  // 邀了什麼
  ok(IA.ALL_ACTIONS.length === 17 && new Set(IA.ALL_ACTIONS).size === 17, '17 個先寫好的動作，不重複')
  ok(['約聚餐', '體驗產品', '逛網站', '線上影片', '一對一會談', '二對一會談', '三方通話', '家庭事業說明會', '事業說明會', '見面聊聊'].every(a => IA.ALL_ACTIONS.includes(a)), '舊的動作都還在（以前的紀錄照舊）')
  ok(IA.ACTION_GROUPS.find(g => g.key === 'biz').actions.every(a => J.bizPlanLabel(a)), '事業那一排：每個都算評估事業')
  ok(IA.ACTION_GROUPS.filter(g => g.key !== 'biz').every(g => g.actions.every(a => !J.bizPlanLabel(a))), '輕鬆、產品那兩排：都不算評估事業')
  ok(J.bizPlanLabel('約聚餐：順便聊說明會') === null && J.bizPlanLabel('14:00 一對一會談：在咖啡廳') === '一對一會談', '照先點的動作算，補充的字不影響')
  ok(J.bizPlanLabel('週六帶他去聽說明會') === '說明會' && J.bizPlanLabel('週六帶他去聽讀書會') === null && J.bizPlanLabel('邀請參加 事業說明會') === '事業說明會', '自己寫的看字眼；活動照舊')
  ok(IA.joinPlan('體驗產品', ' 知覺優格 ') === '體驗產品：知覺優格' && IA.joinPlan('體驗產品', '') === '體驗產品', '動作＋補充')
  const sp = IA.splitPlan('體驗產品：知覺優格'), sp2 = IA.splitPlan('取貨 知覺優格')
  ok(sp.chip === '體驗產品' && sp.extra === '知覺優格' && sp2.chip === null && sp2.extra === '取貨 知覺優格', '拆回動作和補充')
  ok(IA.groupOfPlan('19:30 送試用包') === 'product' && IA.groupOfPlan('慶生：吃火鍋') === 'easy' && IA.groupOfPlan('隨便寫的') === null, '屬於哪一排')
  const typed = IA.typedFavorites(['取貨 知覺優格', '19:30 取貨 知覺優格', '約聚餐', '約聚餐', '邀請參加 說明會', '邀請參加 說明會', '只寫一次', '見面', '見面'], [])
  ok(typed.join() === '取貨 知覺優格', '你常用的：自己寫過兩次的才放（不含先寫好的動作、活動、預設的見面）' + typed)
  ok(IA.typedFavorites(['a', 'a'], ['a']).length === 0, '按 ✕ 拿掉的不再出現')
  ok(IA.typedFavorites(['a', 'a', 'b', 'b', 'c', 'c', 'd', 'd', 'e', 'e', 'e'], []).length === 4 && IA.typedFavorites(['a', 'a', 'e', 'e', 'e'], [])[0] === 'e', '最多 4 個，寫最多次的在前面')
  ok(IA.ALL_ACTIONS.every(a => IA.defaultSay(a, T).startsWith('「') && IA.defaultSay(a, T).endsWith('」')), '每個動作都有可以這樣問')
  ok(IA.defaultSay('約聚餐', T).includes('週六下午還是週日晚上'), '給兩個時間選（明天、後天）')
  ok(IA.sayOfAction('約聚餐', T, { 約聚餐: '我的版本' }).mine && IA.sayOfAction('約聚餐', T, { 約聚餐: '我的版本' }).text === '我的版本' && !IA.sayOfAction('約聚餐', T, {}).mine, '有自己的說法就用自己的')
  ok(!('約聚餐' in IA.nextSayMine({ 約聚餐: 'x', 慶生: 'y' }, '約聚餐', '')) && IA.nextSayMine({}, '慶生', ' 好 ').慶生 === '好', '恢復原本的、存成我的說法')
  ok(IA.pairText('雅婷', { name: '王大明', pickWhy: { text: '他自己說想了解（大四・主動來）' } }, T) === '雅婷，我想約王大明二對一，他自己說想了解（大四・主動來）。你這週哪個時段方便陪我一起？我先問他週六下午還是週日晚上。', '二對一的話')
  ok(IA.pairText('', { name: '王大明', pickWhy: { text: 'x' } }, T).startsWith('我想約王大明'), '沒有推薦人：不稱呼')
}
console.log('t_meet PASS', P, 'FAIL', F)
