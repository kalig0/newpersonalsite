import { ITEMS, REWARDS } from '../../game/items.ts'
import { coinsForLevel, currentStreak, levelOf } from '../../game/rules.ts'
import type { CatId, GameState } from '../../game/types.ts'
import ItemPreview from '../ItemPreview.tsx'

interface Props {
  game: GameState
  now: number
  cat: CatId
}

export default function GoalsPanel({ game, now, cat }: Props) {
  const level = levelOf(game.xp)
  const from = coinsForLevel(level)
  const to = coinsForLevel(level + 1)
  const streak = currentStreak(game, now)

  return (
    <>
      <div className="card lvl">
        <div className="row spread">
          <h3>Level {level}</h3>
          <span className={`chipt${streak ? '' : ' cool'}`}>
            {streak ? `${streak}-day streak` : 'No streak yet'}
          </span>
        </div>
        <div className="bar">
          <i style={{ width: `${Math.round(((game.xp - from) / (to - from)) * 100)}%` }} />
        </div>
        <p className="hint">
          Earn {to - game.xp} more coins to reach level {level + 1}. Each level brings 2 fish.
        </p>
      </div>
      <div className="card">
        <h3>Rewards</h3>
        {ITEMS.map((item) => {
          if (!item.reward) return null
          const { label, goal, current } = REWARDS[item.reward]
          const owned = game.owned.includes(item.id)
          return (
            <div key={item.id} className={`reward${owned ? '' : ' locked'}`}>
              <div className="pv">
                <ItemPreview item={item} cat={cat} />
              </div>
              <div>
                <div className="nm">{item.name}</div>
                <div className="sub">{label}</div>
              </div>
              <span className={`chipt${owned ? '' : ' cool'}`}>
                {owned ? 'Unlocked' : `${Math.min(goal, current(game))} / ${goal}`}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}
