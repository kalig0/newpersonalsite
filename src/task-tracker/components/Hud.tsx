import { currentStreak, levelOf, moodOf, needNow, playWait } from '../game/rules.ts'
import type { GameState, Need } from '../game/types.ts'
import type { PanelId } from './Sheet.tsx'
import Icon from './Icon.tsx'

function statusLine(game: GameState, now: number): string {
  const names = `${game.cats.gray.name} and ${game.cats.orange.name}`
  const mood = moodOf(game, now)
  if (mood === 'low') return `${names} are napping until you're back.`
  if (needNow(game.belly, now) < 45) return `${names} are getting hungry.`
  if (needNow(game.play, now) < 45) return `${names} want to play.`
  return mood === 'happy' ? `${names} are fed and purring.` : `${names} are doing fine.`
}

interface MeterProps {
  label: string
  need: Need
  now: number
  className?: string
}

function Meter({ label, need, now, className = '' }: MeterProps) {
  const value = Math.round(needNow(need, now))
  return (
    <div className="chip need">
      <span>{label}</span>
      <div
        className="bar"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <i className={`${className}${value < 35 ? ' low' : ''}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

interface Props {
  game: GameState
  now: number
  onTogglePanel: (panel: PanelId) => void
  onFeed: () => void
  onPlay: () => void
}

export default function Hud({ game, now, onTogglePanel, onFeed, onPlay }: Props) {
  const streak = currentStreak(game, now)
  const wait = playWait(game, now)
  const minutes = Math.ceil(wait / 60000)

  return (
    <header className="hud">
      <div className="hudrow">
        <button
          className="chip home"
          onClick={() => onTogglePanel('goals')}
          aria-label="Open goals and rewards"
        >
          <span className="lv">
            <small>LV</small>
            <span>{levelOf(game.xp)}</span>
          </span>
          <span>
            <b>Two Tabbies</b>
            <i>{streak ? `${streak}-day streak` : 'No streak yet'}</i>
          </span>
        </button>
        <span className="chip num">
          <Icon name="coin" />
          <span>{game.coins}</span>
          <span className="sr">coins</span>
        </span>
        <span className="chip num">
          <Icon name="fish" />
          <span>{game.fish}</span>
          <span className="sr">fish</span>
        </span>
        <button
          className="chip round"
          onClick={() => onTogglePanel('more')}
          aria-label="Names, help and save"
        >
          <Icon name="more" />
        </button>
      </div>
      <div className="hudrow">
        <Meter label="Belly" need={game.belly} now={now} />
        <Meter label="Play" need={game.play} now={now} className="play" />
      </div>
      <p className="say">{statusLine(game, now)}</p>
      <div className="acts">
        <button
          className={`chip act${game.fish ? '' : ' dim'}`}
          onClick={onFeed}
          aria-label={`Feed the cats. ${game.fish} fish left.`}
        >
          <Icon name="fish" />
          <span>Feed</span>
          <b className="cnt">×{game.fish}</b>
        </button>
        <button
          className={`chip act${wait > 0 ? ' dim' : ''}`}
          onClick={onPlay}
          aria-label={`Play with the cats.${wait > 0 ? ` Ready in ${minutes} minutes.` : ''}`}
        >
          <Icon name="yarn" />
          <span>{wait > 0 ? `${minutes} min` : 'Play'}</span>
        </button>
      </div>
    </header>
  )
}
