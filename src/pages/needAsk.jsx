// needAsk.jsx — 記一次邀約、見完面時，順便問一次熟悉度／需求度（只在他還沒選的時候出現，可以不選）
// 聊過卻沒選需求度的人很多（App 排不出下次聯絡日），所以在剛聊完、最記得的時候問。
import NeedLevelPicker from './needLevelPicker'
import { TEXT_MAIN, TEXT_MUTED, TEXT_SECONDARY, BORDER, RADIUS, getEggColor, getEggBg } from './designTokens'

const EGGS = [
  { value: '生雞蛋', desc: '不熟' },
  { value: '荷包蛋', desc: '半熟' },
  { value: '茶葉蛋', desc: '很熟' },
]

export function NeedAsk({ parts, egg, need, onEgg, onNeed, style }) {
  if (!parts || (!parts.egg && !parts.need)) return null
  const title = parts.egg && parts.need ? '順便記一下他的熟悉度和需求度' : parts.need ? '順便記一下他現在的需求度' : '順便記一下你們有多熟'
  return (
    <div style={style}>
      <div style={{ fontSize: 12, color: TEXT_SECONDARY, marginBottom: parts.need ? 4 : 8 }}>{title}（可以不選）</div>
      {parts.egg && (
        <div style={{ display: 'flex', gap: 8, marginBottom: parts.need ? 12 : 0 }}>
          {EGGS.map(e => {
            const on = egg === e.value
            const color = getEggColor(e.value)
            return (
              <button key={e.value} type="button" onClick={() => onEgg(on ? '' : e.value)}
                style={{ flex: 1, padding: '9px 6px', borderRadius: RADIUS.md, border: `2px solid ${on ? color : BORDER}`,
                  background: on ? getEggBg(e.value) : 'var(--sub)', cursor: 'pointer', textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: on ? color : TEXT_MAIN }}>{e.value}</div>
                <div style={{ fontSize: 11, color: on ? color : TEXT_MUTED, marginTop: 2 }}>{e.desc}</div>
              </button>
            )
          })}
        </div>
      )}
      {parts.need && <NeedLevelPicker value={need} onChange={onNeed} foot={parts.egg ? '兩個都選了，App 才會自動排下次聯絡日。' : '選了之後，App 會照熟悉度和需求度排下次聯絡日。'} />}
    </div>
  )
}
