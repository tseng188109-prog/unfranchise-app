// 熟悉度／需求度的共用規則，和戰隊頁「每日 3-1-2」那一行怎麼算有做
import * as E from '../../src/lib/eggNeed.js'
import * as T from '../../src/lib/taskState.js'
let fail=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fail=1}
const c0={egg_type:'荷包蛋',need_level:null,action_type:'輕鬆互動',next_contact_date:'2026-12-10'}
ok(JSON.stringify(E.needAskParts(c0))==='{"egg":false,"need":true}','缺需求度只問需求度')
ok(JSON.stringify(E.needAskParts({egg_type:null,need_level:null}))==='{"egg":true,"need":true}','兩個都缺兩個都問')
ok(JSON.stringify(E.needAskParts(null))==='{"egg":false,"need":false}','沒選人不問')
ok(E.needAskPatch(c0,'','')===null,'都沒選不寫資料')
let p=E.needAskPatch(c0,'','大三')
ok(p.need_level==='大三'&&p.egg_type==='荷包蛋'&&p.action_type==='商機講座'&&/^\d{4}-\d\d-\d\d$/.test(p.next_contact_date),'荷包蛋＋大三→商機講座，排下次日期 '+JSON.stringify(p))
p=E.needAskPatch(c0,'','大一')
ok(p.action_type==='輕鬆互動'&&!('next_contact_date' in p),'行動方式沒變就不動下次日期')
p=E.needAskPatch({egg_type:null,need_level:null},'','大二')
ok(p.need_level==='大二'&&!('action_type' in p),'只選需求度、沒有熟悉度：不算行動方式')
p=E.needAskPatch({egg_type:null,need_level:null},'茶葉蛋','大四')
ok(p.action_type==='直接法','茶葉蛋＋大四→直接法')
ok(T.task312State({daily_312:true}).done&&T.task312State({daily_312:true}).sub==='有推進','只有推進→有做，寫有推進')
ok(T.task312State({daily_312:true,daily_3_contacts:true}).sub==='做滿了','做滿→寫做滿了')
ok(!T.task312State({}).done&&!T.task312State(null).done,'都沒有→沒做')
ok(T.taskDoneIn({daily_312:true},'daily_3_contacts')&&!T.taskDoneIn({daily_312:true},'ig_story'),'只影響 3-1-2 那一行')
ok(T.taskSubIn({daily_312:true},'ig_story')==='','其他行沒有小字')
console.log(fail?'FAIL 1':'PASS 13 FAIL 0'); process.exit(fail)
