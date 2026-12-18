import { forwardRef } from 'react'
import { SIZES } from '../game/items.ts'
import { DAILY_COIN_CAP } from '../game/rules.ts'
import type { GameState } from '../game/types.ts'
import Icon from './Icon.tsx'

interface Props {
  game: GameState
  hidden: boolean
  /** How many times the player pressed Skip. Wraps around the open tasks. */
  skipped: number
  onSkip: () => void
  onDone: (id: string) => void
  onAddTask: () => void
}

/** The card over the room showing the next open task. */
const QuestCard = forwardRef<HTMLElement, Props>(function QuestCard(
  { game, hidden, skipped, onSkip, onDone, onAddTask },
  ref,
) {
  const open = game.tasks.filter((t) => !t.done)
  const index = open.length ? skipped % open.length : 0
  const task = open.length ? open[index] : undefined
  const size = task && SIZES[task.size]
  const coinsLeft = Math.max(0, DAILY_COIN_CAP - game.day.coins)

  return (
    <section className="quest" aria-label="Next task" hidden={hidden} ref={ref}>
      <div className="qhead">
        <span>
          {task ? (
            <>
              Next task{' '}
              <b>
                {index + 1}/{open.length}
              </b>
            </>
          ) : (
            'Tasks'
          )}
        </span>
        <span className="qtag">
          <Icon name="coin" />
          <b>
            {game.day.coins}/{DAILY_COIN_CAP}
          </b>{' '}
          today
        </span>
      </div>
      <div className="qbody">
        {task && size ? (
          <>
            <div className="qtext">
              <b>{task.text}</b>
              <span>
                {size.label}{' '}
                {coinsLeft ? (
                  <>
                    · <Icon name="coin" />+{Math.min(size.coins, coinsLeft)}
                  </>
                ) : (
                  '· coin purse full'
                )}{' '}
                · <Icon name="fish" />+{size.fish}
              </span>
            </div>
            <div className="qbtns">
              {open.length > 1 && (
                <button className="btn small" onClick={onSkip} aria-label="Show the next task">
                  Skip
                </button>
              )}
              <button className="btn primary" onClick={() => onDone(task.id)}>
                Done!
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="qtext">
              <b>All clear</b>
              <span>Add the next real thing to earn coins.</span>
            </div>
            <div className="qbtns">
              <button className="btn primary" onClick={onAddTask}>
                Add a task
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
})

export default QuestCard
