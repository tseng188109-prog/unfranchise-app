// 名單分級 A／B／C／D 的對照表
import { gradeOf, needsSorting } from '../../src/lib/grade.js'
let fail = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ }
const now = Date.parse('2026-12-03T12:00:00+08:00')
const g = (egg, need, extra = {}) => gradeOf({ egg_type: egg, need_level: need, ...extra }, now)
ok(g('茶葉蛋', '大四') === 'A' && g('茶葉蛋', '大三') === 'A', '茶葉蛋 大三大四 A')
ok(g('茶葉蛋', '大二') === 'B' && g('茶葉蛋', '大一') === 'B' && g('茶葉蛋', null) === 'B', '茶葉蛋 其他 B')
ok(g('荷包蛋', '大四') === 'A', '荷包蛋 大四 A')
ok(g('荷包蛋', '大三') === 'B' && g('荷包蛋', '大一') === 'B' && g('荷包蛋', null) === 'B', '荷包蛋 大三以下 B')
ok(g('生雞蛋', '大四') === 'C' && g('生雞蛋', '大三') === 'C', '生雞蛋 大三大四 C')
ok(g('生雞蛋', '大一', { last_interacted_at: '2026-11-20T10:00:00+08:00' }) === 'C', '生雞蛋 30 天內聊過 C')
ok(g('生雞蛋', null, { last_contact_date: '2026-11-10' }) === 'C', '用上次聯絡日也算')
ok(g('生雞蛋', '大二', { last_interacted_at: '2026-10-01T10:00:00+08:00' }) === 'D', '生雞蛋 很久沒聊 D')
ok(g('生雞蛋', null) === 'D', '生雞蛋 沒聊過 D')
ok(g(null, '大四') === null && gradeOf(null) === null, '熟悉度沒選：還沒分')
ok(needsSorting({ egg_type: '茶葉蛋' }) && needsSorting({ need_level: '大三' }) && !needsSorting({ egg_type: '茶葉蛋', need_level: '大一' }), '還沒分好＝熟悉度或需求度缺一個')
ok(!needsSorting({ is_archived: true }), '封存的不算')
console.log(fail ? `FAIL ${fail}` : `PASS ${n} FAIL 0`); process.exit(fail ? 1 : 0)
