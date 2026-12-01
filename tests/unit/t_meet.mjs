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
console.log('t_meet PASS', P, 'FAIL', F)
