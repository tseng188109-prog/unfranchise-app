// needAsk.jsx — 記一次邀約、見完了時，順便分一下他（熟悉度／需求度，只在他還沒選的時候出現，可以不選）
// 聊過卻沒選需求度的人很多（App 排不出下次聯絡日、也分不出 A B C D），所以在剛聊完、最記得的時候問。
// 改成一排小按鈕；「年級是什麼？」點開才看說明，頁面不會太長。
import { EggNeedChips, GradeResult } from './gradeUi'
import { gradeOf } from '../lib/grade'
import { TEXT_SECONDARY, TEXT_MUTED } from './designTokens'

export function NeedAsk({ parts, egg, need, onEgg, onNeed, style, contact }) {
  if (!parts || (!parts.egg && !parts.need)) return null
  const title = parts.egg && parts.need ? '順便記一下他的熟悉度和需求度' : parts.need ? '順便記一下他現在的需求度' : '順便記一下你們有多熟'
  const g = contact ? gradeOf({ ...contact, egg_type: egg || contact.egg_type, need_level: need || contact.need_level }) : null
  return (
    <div style={style}>
      <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: 8 }}>{title}（可以不選）</div>
      <EggNeedChips egg={egg} need={need} onEgg={onEgg} onNeed={onNeed} showEgg={parts.egg} showNeed={parts.need} />
      {(egg || need) && g ? <GradeResult grade={g} /> : (
        <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 2, lineHeight: 1.5 }}>
          {parts.egg ? '兩個都選了，App 才會自動排下次聯絡日。' : '選了之後，App 會照熟悉度和需求度排下次聯絡日。'}
        </div>
      )}
    </div>
  )
}
