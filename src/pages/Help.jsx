// Help.jsx — 使用說明 + 回報問題
// 入口：設定 → 使用說明
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import {
  IconArrowLeft, IconRocket, IconTarget, IconCalendarEvent, IconEgg, IconHelpCircle, IconPhoto,
  IconChevronDown, IconChevronUp, IconCheck, IconUsers, IconLock, IconFlame, IconBottle, IconFlag,
} from '@tabler/icons-react'
import { cardStyle } from './ui'
import { RADIUS } from './designTokens'

const SECTIONS = [
  {
    key: 'day1', title: '第一天先做這 3 件事', sub: '新手起步，5 分鐘', Icon: IconRocket, bg: 'var(--yellow-soft)', color: 'var(--yellow-text)',
    body: [
      '1. 新增第一位名單：底部「互動名單」→ 右上角「＋」，只要打名字就可以存。',
      '2. 記下第一筆互動：點進那個人的名字 → 往下找「記錄一筆新互動」→ 寫一句話 → 按「新增」。',
      '3. 完成第一次每日打卡：回到「首頁」→「今日打卡」→ 點方框打勾。',
      '做完這三件事，新手起步就會前進，後面的功能再慢慢用就好。',
    ],
  },
  {
    key: '312', title: '3-1-2 是什麼', sub: '每天只要做這三件事', Icon: IconTarget, bg: 'var(--primary-soft)', color: 'var(--primary)',
    body: [
      '3 位互動：今天找 3 個人聊聊近況，不用談生意。首頁會幫你挑，點名字進去記一下就好。',
      '1 個邀約：開口邀一個人，不管對方答不答應都算。首頁一次給三個不同難度的選擇：輕鬆、一般、事業，各推薦一位，旁邊寫為什麼是他，挑一個今天做得到的就好。點一位打開，會看到他走到哪一步（認識、變熟、見面、試用、評估事業、跟進）、可以這樣問，邀了就按「邀了，記下來」；事業那一位多一顆「找推薦人一起二對一」，會產生一段話，可以改字，再複製或用 LINE 傳給推薦人。點名字可以先到他的頁面看看。最近約成最多的那一種，會標「你常約成這種」。名單裡可以推薦的人不到 5 位時，會幫你想可以加誰到名單。也可以直接按「記一次邀約」：選邀誰（可以換人）、哪天邀的（可以補記昨天）、邀了什麼，再選結果。約成了就接著選哪天、幾點，會出現在「每日行動」的本週安排和月曆，也算每週的「定下」；沒約成選一下原因，過一陣子才會再推薦他；還在等回覆的，3 天後首頁每天會問「回了嗎？」。三種都算進邀的那天的 1。見完面按「見完了」才算已見面；約定那天過了還沒記，首頁會問你「見了嗎？」。記一次邀約、見完了的時候，他還沒選需求度（或熟悉度）的話，下面會順便問一次，可以不選；選了，App 會照熟悉度和需求度幫你排下次聯絡日。「邀了什麼」分成輕鬆、產品、事業三排，每排先露 3 個，按「更多」看全部，最下面可以自己寫；點了動作可以再補一句，例如點「體驗產品」補「知覺優格」，會記成「體驗產品：知覺優格」。算不算「邀約評估事業」照你點的動作：事業那一排才算，補的字不影響；自己寫的有「一對一會談」「說明會」這類字眼才算。點了動作會出現「可以這樣問」，可以複製，也可以按「改成我的說法」換成自己的口氣，之後選同一個動作都先帶出你的版本，首頁推薦卡也一樣；只有你自己看得到。同一句自己寫過兩次，會放進最上面的「你常用的」，不想要了按 ✕ 拿掉。不想約這位可以按「換一位」，會先問原因：已經約了或邀過只是忘了記，就直接補記；這陣子先不約他，14 天內不會再推薦；只是今天想換，明天照常。',
      '首頁挑人的理由除了見過面、核桃、試用品、最近聊過，還有快生日（7 天內，約吃飯慶生）、問過產品或寫了痛點（30 天內沒邀過）、上次沒約成但冷靜期過了（照上次的原因換一種方式）、生雞蛋但最近 14 天聊了 3 次以上。推薦過沒去約的人會先休息：第一次 3 天、第二次 7 天、之後 14 天；見過面還沒約下一次的人，最多優先推薦 3 次。今天的邀約做到了，推薦會先收起來，想再約一位可以按「看推薦」。',
      '右上角「本週 N/目標」是這週（週六到週五）定下幾場。目標每個人作息不同，自己在「設定 → 約人的節奏」調，也可以選不顯示。',
      '2 位新名單：每天放兩顆豆子進罐子，新認識的朋友，或重新聯絡上的老朋友都算。新增名單時選「哪天加進名單的」，昨天聊到、今天才補的，選昨天就好。想不到人時，按「想不到人？」，會出三題記憶喚醒的題目，想到誰就直接寫在題目下面，可以順便選熟悉度和需求度，一次加好幾位；認識管道會照題目寫好，名單裡已經有同名的不會重複加。活動辦完的 3 天內，首頁「1 個邀約」會問這場認識了誰，按「補記這場認識的人」一次加好幾位，加進名單的日子算活動那天。',
      '不用每天都湊滿，今天有往前一步就很好。',
    ],
  },
  {
    key: 'customer', title: '顧客也能記互動', sub: '買過東西的人，一樣要聊天', Icon: IconUsers, bg: 'var(--green-soft)', color: 'var(--green-text)',
    body: [
      '成為顧客之後，他還是你互動名單裡的人，兩邊是同一個人。',
      '到「顧客檔案」點一位顧客，第一個分頁「互動」就能記聊了什麼、約下一次，和互動名單裡一樣，也會算進首頁今天的 3 位互動。',
      '互動名單上方的「顧客」篩選，可以只看買過東西的人。',
      '首頁「老顧客關懷」按「我關心過了」，也會記成一筆互動。',
      '顧客不算「新名單」，也不會被首頁自動推薦去邀約，除非你標了他的轉介紹進度。',
    ],
  },
  {
    key: 'events', title: '活動與邀請', sub: '團隊活動、自己的活動', Icon: IconCalendarEvent, bg: 'var(--orange-soft)', color: 'var(--orange-text)',
    body: [
      '「設定 → 功能 → 我的活動」可以先把之後的活動加進來，早一兩個月也可以。',
      '團隊領導人建立的活動標「團隊」，全隊都看得到。自己加的只有你看得到。',
      '活動前 2–4 週（在「設定 → 約人的節奏」選，預設 3 週），首頁「1 個邀約」那一列會列出可以邀的人，點名字確認就記成「邀請參加」並約在活動那天。',
      '已邀的人名字旁會標「已邀」，點一下可以取消。更遠的活動只顯示還有幾天。',
    ],
  },
  {
    key: 'meet', title: '見完面，怎麼記', sub: '興趣、約下一次、標籤', Icon: IconCalendarEvent, bg: 'var(--orange-soft)', color: 'var(--orange-text)',
    body: [
      '點進那位朋友的頁面，最上面有「下一次」卡，按「見完了，記一下」。',
      '只有「對方有興趣嗎」一定要選：很有興趣、有點興趣、觀望中、沒興趣、看不出來。選了以後，會看到建議的下一步；選很有興趣、有點興趣，還會問對哪方面。',
      '他還沒選熟悉度或需求度的話，會順便問一次，選好會直接告訴你他是 A、B、C 還是 D。',
      '其他都收在「多記一點」：對方說了什麼（寫一句原話，下次見面前首頁會提醒你）、用了什麼工具、對方在意什麼、對方主動做了什麼，還有「他有提到誰可能也需要嗎？」，寫了名字就加進名單，認識管道寫「某某介紹」。不想記就不用打開。想新增自己的標籤，按「＋自己加」。',
      '最後可以直接定下一次：要做什麼、哪一天、幾點，沒有定可以先空著。已經定好的會出現在「每日行動」。',
    ],
  },
  {
    key: 'share', title: '分享進度、給帶領者的報告', sub: '貼到群組的圖片、一對一的文字', Icon: IconPhoto, bg: 'var(--primary-soft)', color: 'var(--primary)',
    body: [
      '要在群組分享進度：到首頁點開「本週回顧」，按最下面的「分享成圖片，貼到群組」。',
      '日期由你自己選：按「最近3天」「最近5天」「最近7天」，或在月曆上先點開始那天、再點結束那天。不管你們哪天開會都可以用。',
      '圖片上有互動、新名單、開口邀約，和有數字的成果：已見面、邀約評估事業、已評估事業、已給問卷或購物清單、新顧客、BV、IBV。不會出現任何人的名字，也不會有金額。不想放 BV、IBV，可以把開關關掉。',
      '成果裡只有「邀約評估事業」是約好了、還沒見面的；其他都是已經做到的：已見面（按了「見完了」）、已評估事業、已給問卷或購物清單（給了三天的試用品問卷、三天問卷做完跟進了、完成或給了居家購物清單）、新顧客、BV、IBV。',
      '「邀約評估事業」是約成、要來評估事業的人（還在等回覆、沒約成的不算）；「已評估事業」是見完面、評估過的人。約的內容是一對一會談、二對一會談、三方通話、家庭事業說明會、事業說明會才算。',
      '圖片下面的「你的細節」只有你看得到：每一項成果是誰、哪一天，點邀約評估事業的人，還看得到他怎麼走到這一步。',
      '要跟帶領者一對一討論：點開「本週回顧」最下面的「給帶領者的報告 ›」，或從每日行動的每週行動卡片進去。先寫想討論什麼，再按「複製給帶領者（貼到 LINE）」。',
    ],
  },
  {
    key: 'top10', title: '首選 10', sub: '最先要邀約的 10 位人選', Icon: IconTarget, bg: 'var(--primary-soft)', color: 'var(--primary)',
    body: [
      '首選 10 是你最先要邀約的 10 位人選。成功五要訣（BASIC-5）訓練建議開始的第一週，跟推薦人一起挑。',
      '加入：打開那個人的頁面，點右上角的星星。顧客也可以。最多 10 位，滿了要先移出一位。',
      '加進去以後，每日行動的「3 位互動」和「1 個邀約」會優先挑他們。首頁「本週回顧」下面有一條首選 10，名單頁搜尋框下面也有，點開可以看這週聯絡了誰、誰還沒聯絡。',
      '有人封存、時機未到、暫時婉拒、記了沒興趣，或已經成為夥伴，名單頁會出現「可以換人」。你可以先留著，或移出再從建議的人補位。',
      '報告也會多一段首選 10，顯示這段時間聯絡了誰、誰還沒聯絡。',
    ],
  },
  {
    key: 'egg', title: '茶葉蛋、荷包蛋、生雞蛋', sub: '還有大一到大四', Icon: IconEgg, bg: 'var(--green-soft)', color: 'var(--green-text)',
    body: [
      '這是用來判斷「這個人有多熟」和「他現在有沒有需求」，幫你決定用什麼方式接觸。',
      '熟悉度：生雞蛋＝不熟、荷包蛋＝半熟、茶葉蛋＝很熟。',
      '需求度：大一＝沒需求（聊過，他對現況很滿意）、大二＝小抱怨（提過不滿，或有想要但還沒做到的事）、大三＝想改變（在考慮、比較，或問過相關的事）、大四＝有行動（已經做了改變，或主動來問）。符合哪句就選，都符合就選高的。',
      '還沒聊過就先空著，見面後再補。記一次邀約、見完了的時候，還沒選的話 App 會順便問一次。熟悉度和需求度都選了，App 才會自動排下次聯絡日。',
      '兩個合起來，App 會建議你輕鬆互動、軟性活動、商機講座，或直接談生意（直接邀請對方評估生意機會）。這只是建議，怎麼做由你決定。',
      'App 也會照這兩個，加上最近有沒有聊過，把名單分成 A、B、C、D（LevelUP 課程「高效跟進 30 名單」）：A 先跟進（茶葉蛋大三、大四，荷包蛋大四，也就是建議直接法的人）；B 建立穩定互動（其他的茶葉蛋、荷包蛋）；C 定期關心、多了解他（生雞蛋大三、大四，或 30 天內聊過的生雞蛋）；D 先慢慢熟起來（很久沒聊的生雞蛋）。熟悉度還沒選的是「還沒分」。互動名單頭像右下角的小圓點就是分級，上面可以篩選，按「A B C D 是什麼？」看對照表。',
      '還有很多人沒分好的話，互動名單上方會出現「先分好 30 位」：從最近聊過的人開始，每人點熟悉度、需求度各一下，點了就存，不確定可以跳過。',
    ],
  },
  {
    key: 'streak', title: '連續天數和手機提醒', sub: '火焰怎麼算、晚上提醒、一週總結', Icon: IconFlame, bg: 'var(--yellow-soft)', color: 'var(--yellow-text)',
    body: [
      '首頁「今天的每日節奏」最上面有三個圈：互動、邀約、新名單。圈滿就打勾，三個都滿，豆豆會跳出來恭喜你（一天一次）。',
      '連續天數（小火焰）：互動、邀約、新名單，任一項有做就算一天。每一週（週六到週五）有一天休息日，那天沒做也不會斷；同一週第二天沒做才會從頭算。今天還沒做不算斷，今天還沒過完。',
      '首頁的小火焰：今天還沒行動是灰的，做了第一件事就亮起來，同時跳出連續天數的畫面，數字往上加 1（一天一次）。',
      '連續到 7、30、100、365 天是大日子，會有大火焰和彩帶，也會出現在戰隊的「這週的好消息」。用休息日守住的隔天也會跳出來。平常按首頁的小火焰也看得到。',
      '音效和震動：完成今天、火焰亮起來、鼓掌、送出打氣時會有聲音，手機切成靜音時不會響；震動只有 Android 手機有。不想要可以到 設定 → 外觀 關掉。',
      '手機提醒在 設定 → 手機提醒 打開後，可以選：早上 9 點今天約了誰、晚上（19:00–23:00 選一個整點）今天還差什麼、週五晚上 8 點一週總結、你推薦的夥伴有好消息、戰隊進度。今天已經做滿，晚上就不會提醒。',
      '想暫停幾天：打開「安靜模式」，選到哪一天為止，這段時間所有提醒都不送。',
    ],
  },
  {
    key: 'jar', title: '豆子罐和核桃', sub: '罐子怎麼看、核桃怎麼浮上來', Icon: IconBottle, bg: 'var(--yellow-soft)', color: 'var(--yellow-text)',
    body: [
      '入口：底部「互動名單」最上面的罐子，點一下打開。罐子＝你的整份名單，每一顆豆子是一個你認識的人（封存的、顧客、已成為夥伴的不算）。',
      '空心豆是還沒聊過的人，實心豆是聊過的人。核桃是對方自己表示想了解的人：答應聽一對一會談、二對一會談、三方通話或說明會，需求度大四（主動來問），或見完面記了很有興趣、有點興趣。只是約吃飯、聚餐、體驗產品，還不算核桃。這是成功五要訣（BASIC-5）的豆罐子理論：罐子裝滿、常常搖（保持接觸、培養關係），感興趣的人就會自己浮上來。',
      '核桃不能自己挑，也不用說服誰。超過 14 天沒聯絡會標「熱度在退」，提醒你趁熱跟進；超過 90 天沒聯絡，或記了沒興趣，就沉回去。按「先沉下去」也可以先放著，之後又答應聽一次說明才會再浮上來。',
      '罐子分四段：小玻璃罐 10 位、果醬罐 30 位、泡菜罐 100 位、豆子大罐 300 位。裝滿就換大罐子，只會變大、不會變小；超過 300 位，每 300 位一個滿罐擺上架。',
      '「你自己的核桃比例」：聊過 30 位以上，就會算出你大概每聊幾位會浮出 1 顆核桃，還要再聊多少位才到 8 顆。只跟自己比。每月新豆目標預設 60（每天 2 位），可以自己調。',
      '首頁的「首選 10」沒滿、又有核桃浮上來時，會出現「核桃可以補」，點了直接打開罐子。',
    ],
  },
  {
    key: 'team', title: '戰隊：打氣、好消息、搭檔連勝', sub: '怎麼給隊友打氣、怎麼找搭檔', Icon: IconFlag, bg: 'var(--primary-soft)', color: 'var(--primary)',
    body: [
      '入口：首頁最上面鈴鐺旁邊的旗子。有新的好消息時，旗子右上角會有小紅點。',
      '打氣：戰隊頁的成員列表，每位隊友右邊有「打氣」。點了選一組（一起開始、給你勇氣、幫你鼓掌、想你了、現在就去、一句話），挑一句就送出。每個人每天可以給同一位隊友打氣一次，送過的會變成灰色的「已打氣」。',
      '收到打氣：手機會跳通知（晚上 10 點到早上 7 點、開了安靜模式時不跳），打開 App 會跳一張小卡，鈴鐺裡也看得到；戰隊頁的「我收到的打氣」可以看最近 7 天的。只有你看得到。不想收到：設定 → 手機提醒 →「隊友給我打氣」關掉，隊友就看不到給你打氣的按鈕。',
      '這週的好消息：隊友約到朋友見面、成交零售、推薦新夥伴、第一次做滿一天、連續行動到大日子、搭檔升級，會自動出現在戰隊頁。看到了可以按「鼓掌」，本人看得到有誰替他鼓掌。',
      '搭檔連勝：戰隊頁點一位隊友展開，按「邀他當搭檔」；對方的手機會跳通知，他在鈴鐺或首頁火焰裡按「好啊」就開始，你也會收到通知（晚上 10 點到早上 7 點、開了安靜模式時不跳，打開 App 一樣看得到）。兩個人同一天都有互動、邀約或新名單，就加 1 天；每週一樣有一天休息日。一個人最多 3 位搭檔，邀請 7 天沒回覆會自動取消。',
      '搭檔連勝到 7、14、30、50、100 天會升級稱號：連勝新秀、黃金搭檔、王牌組合、巔峰雙星、百日傳奇。首頁的火焰點開就看得到你和每位搭檔的連勝；隨時可以結束搭檔，對方不會收到通知。',
      '看隊友某一天做了什麼：戰隊頁直接點那一天的點點，就會打開列出當天的每日任務和業務行動，再點一次同一個點點就收起來。綠點是那天有往前一步；「每日 3-1-2」有推進或做滿都會打勾，旁邊寫「有推進」或「做滿了」。',
      '你的搭檔今天已經行動、你還沒的時候，首頁「今天的每日節奏」裡會提醒你，晚上的手機提醒也會說。',
    ],
  },
  {
    key: 'privacy', title: '誰看得到我的資料', sub: '名單、業績、打卡分別誰看得到', Icon: IconLock, bg: 'var(--sub2)', color: 'var(--text)',
    body: [
      '你的名單、顧客、互動內容、目標宣言、「我為什麼留在這裡」：只有你自己看得到。',
      '你的推薦人：看得到你的名字、加入日、每天的打卡、你這個月的 BV、IBV，這週的行動數字（名單幾位、互動幾次、開口邀約幾次、已見面幾位），和你的罐子（幾位、幾顆核桃）。只有數字，看不到你名單上任何人的名字和內容。',
      '你的連續行動天數到 7、14、30 天這些里程碑時，你的推薦人會收到一則通知，可以替你加油。',
      '再往上推薦的夥伴：只看得到你的名字和每天的打卡，看不到業績。',
      '同戰隊的隊友：看得到你的名字和打卡，和「這週的好消息」：你約到一位朋友見面、成交一筆零售、推薦了一位新夥伴、第一次做滿一天、連續行動到大日子。只說發生了什麼，不會出現對方的名字、買了什麼、多少錢。',
      '隊友給你的打氣只有你看得到；搭檔連勝只有你們兩個看得到。',
      '管理員（負責維護這個 App 的人）：看得到每個人的名字、Email、加入日、最近哪天打開 App、推薦人是誰，和你送出的回報。看不到你的名單、顧客、業績和互動內容。',
      '管理員可以幫忘記密碼的人設一組臨時密碼，也可以停用已經離開團隊的帳號。',
    ],
  },
  {
    key: 'faq', title: '常見問題', sub: '忘記密碼、換手機、資料在哪', Icon: IconHelpCircle, bg: 'var(--pink-soft)', color: 'var(--pink-text)',
    body: [
      '忘記密碼：在登入頁按「忘記密碼」，輸入 Email，會寄一封重設信給你。',
      '想改密碼：底部「首頁」右上角齒輪進「設定」→「修改密碼」。',
      '換手機：用同一個 Email 和密碼登入，資料都在，不用搬。',
      '白天夜晚：「設定」→「外觀」，可以選跟隨手機、白天、夜晚。',
      '我的名單別人看得到嗎：名單裡的內容只有你自己看得到。推薦你的人看得到你的打卡、業績進度和這週的行動數字，看不到你名單上任何人的名字和內容。',
    ],
  },
]

function Feedback({ onBack }) {
  const [kind, setKind] = useState('看不懂怎麼用')
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')

  async function send() {
    if (!msg.trim()) { setErr('寫一句發生了什麼事'); return }
    setSending(true); setErr('')
    let page = ''
    try { page = sessionStorage.getItem('ufa_last_path') || '' } catch { /* ignore */ }
    const { error } = await supabase.from('feedback').insert({
      kind, message: msg.trim(), page, device: (navigator.userAgent || '').slice(0, 160),
    })
    setSending(false)
    if (error) { setErr('沒送成功，再按一次試試'); return }
    setDone(true)
  }

  if (done) {
    return (
      <div style={{ ...cardStyle, padding: 24, textAlign: 'center' }}>
        <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--green-soft)', color: 'var(--green-text)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
          <IconCheck size={22} stroke={2} />
        </div>
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>收到了</div>
        <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 4, lineHeight: 1.6 }}>謝謝你告訴我們，我們會看。</div>
        <button onClick={onBack} style={{ marginTop: 16, border: 'none', background: 'var(--sub2)', color: 'var(--text)', borderRadius: 12, padding: '11px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>回到使用說明</button>
      </div>
    )
  }
  return (
    <div>
      <div style={{ ...cardStyle, padding: 14, marginBottom: 10 }}>
        <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>是哪一種</div>
        {['看不懂怎麼用', '出錯了', '我有建議'].map(k => (
          <button key={k} onClick={() => setKind(k)}
            style={{ border: `1px solid ${kind === k ? 'var(--primary)' : 'var(--border2)'}`, background: kind === k ? 'var(--primary-soft)' : 'transparent',
              color: kind === k ? 'var(--primary)' : 'var(--text)', borderRadius: 999, padding: '6px 14px', fontSize: 13, margin: '0 6px 6px 0', cursor: 'pointer' }}>{k}</button>
        ))}
      </div>
      <div style={{ ...cardStyle, padding: 14, marginBottom: 10 }}>
        <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>發生了什麼事</div>
        <textarea value={msg} onChange={e => { setMsg(e.target.value); setErr('') }} rows={4} placeholder="例如：按了存起來沒有反應"
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', fontSize: 14, outline: 'none', resize: 'none', lineHeight: 1.6 }} />
        {err && <div style={{ color: '#E0454A', fontSize: 13, marginTop: 6 }}>{err}</div>}
      </div>
      <div style={{ fontSize: 12, color: 'var(--muted)', padding: '0 4px 8px', lineHeight: 1.6 }}>會自動帶上你在哪一頁、手機型號，和是誰送的（方便管理員回覆你），不會帶任何名單內容。</div>
      <button onClick={send} style={{ width: '100%', padding: 13, border: 'none', borderRadius: 14, background: 'var(--primary)', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
        {sending ? '送出中…' : '送出'}
      </button>
    </div>
  )
}

export default function Help() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(null)
  const [view, setView] = useState('help') // help | feedback

  return (
    <div style={{ background: 'var(--page)', minHeight: '100vh', paddingBottom: 80 }}>
      <style>{`.help-wrap{max-width:430px;margin:0 auto}@media(min-width:1024px){.help-wrap{max-width:720px}}`}</style>
      <div style={{ background: 'var(--hero)', padding: '52px 0 20px' }}>
        <div className="help-wrap" style={{ padding: '0 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => (view === 'feedback' ? setView('help') : navigate(-1))} aria-label="返回"
            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, display: 'flex' }}>
            <IconArrowLeft size={22} stroke={1.9} />
          </button>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: '#fff', margin: 0 }}>{view === 'feedback' ? '回報問題' : '使用說明'}</h1>
        </div>
      </div>
      <div className="help-wrap" style={{ padding: 16 }}>
        {view === 'feedback' ? <Feedback onBack={() => setView('help')} /> : (
          <>
            {SECTIONS.map(s => {
              const isOpen = open === s.key
              return (
                <div key={s.key} style={{ ...cardStyle, marginBottom: 8, overflow: 'hidden' }}>
                  <button onClick={() => setOpen(isOpen ? null : s.key)}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
                    <span style={{ width: 38, height: 38, borderRadius: 10, background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <s.Icon size={21} stroke={1.8} />
                    </span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{s.title}</span>
                      <span style={{ display: 'block', fontSize: 12, color: 'var(--text2)' }}>{s.sub}</span>
                    </span>
                    {isOpen ? <IconChevronUp size={18} stroke={1.9} color="var(--muted)" /> : <IconChevronDown size={18} stroke={1.9} color="var(--muted)" />}
                  </button>
                  {isOpen && (
                    <div style={{ padding: '0 16px 14px 16px', borderTop: '1px solid var(--border)' }}>
                      {s.body.map((t, i) => (
                        <p key={i} style={{ fontSize: 14, lineHeight: 1.8, color: 'var(--text)', margin: '10px 0 0' }}>{t}</p>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
            <div style={{ background: 'var(--primary-soft)', borderRadius: RADIUS.lg, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>找不到答案？</span>
                <span style={{ display: 'block', fontSize: 12, color: 'var(--text2)' }}>告訴我們，我們會看</span>
              </span>
              <button onClick={() => setView('feedback')}
                style={{ border: 'none', background: 'var(--primary)', color: '#fff', borderRadius: 10, padding: '9px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>回報問題</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
