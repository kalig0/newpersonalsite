import type { KeyboardEvent, MouseEvent } from 'react'
import { findItem } from '../game/items.ts'
import { moodOf, needNow } from '../game/rules.ts'
import type { CatId, GameState } from '../game/types.ts'
import {
  BOWL,
  BOWL_FISH,
  FLOOR_DECOR,
  LIGHTS,
  ROOM,
  ROOM_VIEW,
  SLEEPING,
  TOYS,
} from '../sprites.ts'
import type { SceneFx } from '../useSceneFx.ts'
import Cat from './Cat.tsx'
import Sprite from './Sprite.tsx'

const INK = '#33264A'
/** The gray cat faces right, so it is drawn mirrored. */
const CATS: { id: CatId; transform: string; delay: string }[] = [
  { id: 'gray', transform: 'translate(30 57) scale(-1 1)', delay: '0s' },
  { id: 'orange', transform: 'translate(42 57)', delay: '-0.7s' },
]

function timeOfDay(now: number): keyof typeof ROOM {
  const hour = new Date(now).getHours()
  return hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night'
}

/** Makes an SVG group work like a button, including from the keyboard. */
function pressable(label: string, onPress: (el: SVGGElement) => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: (e: MouseEvent<SVGGElement>) => onPress(e.currentTarget),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      onPress(e.currentTarget)
    },
  }
}

interface Props {
  game: GameState
  now: number
  fx: SceneFx
  onPet: (cat: CatId, el: SVGGElement) => void
  onFeed: () => void
  onPlay: () => void
}

export default function Scene({ game, now, fx, onPet, onFeed, onPlay }: Props) {
  const time = timeOfDay(now)
  const mood = moodOf(game, now)
  const catMood = (cat: CatId) => (fx.all || fx.cats[cat] ? 'joy' : mood)
  const inRoom = (id: string) => game.owned.includes(id) && !game.hidden.includes(id)
  const toy = TOYS[game.toy]

  return (
    <div className="scene">
      <svg viewBox={ROOM_VIEW} preserveAspectRatio="xMidYMax slice">
        <title>The cats' room</title>
        <Sprite sprite={ROOM[time]} />
        {Object.keys(FLOOR_DECOR)
          .filter(inRoom)
          .map((id) => (
            <Sprite key={id} sprite={FLOOR_DECOR[id]} />
          ))}
        <rect x="9" y="83" width="20" height="1" fill={INK} opacity=".16" />
        <rect x="43" y="83" width="20" height="1" fill={INK} opacity=".16" />
        {time === 'night' && (
          <rect x="-9" y="-22" width="90" height="160" fill="#2A2350" opacity=".22" />
        )}
        {inRoom('lights') && <Sprite sprite={LIGHTS} />}

        {CATS.map(({ id, transform, delay }) => (
          <g key={id} transform={transform}>
            <g
              className={`cat ${catMood(id) === 'joy' ? 'hop' : 'bob'}`}
              style={{ animationDelay: delay }}
              {...pressable(`Pet ${game.cats[id].name}`, (el) => onPet(id, el))}
            >
              <rect x="-1" y="-9" width="29" height="35" fill="transparent" />
              <Cat cat={id} mood={catMood(id)} wear={game.cats[id].wear} />
            </g>
          </g>
        ))}

        <g className="prop" {...pressable('Feed the cats', onFeed)}>
          <rect x="29" y="78" width="14" height="10" fill="transparent" />
          <Sprite sprite={needNow(game.belly, now) >= 45 ? BOWL.full : BOWL.empty} />
          {fx.all === 'eat' && <Sprite sprite={BOWL_FISH} />}
        </g>
        <g
          className={`toy prop${fx.all === 'play' ? ' bounce' : ''}`}
          {...pressable(`Play with the ${findItem(game.toy)?.name.toLowerCase()}`, onPlay)}
        >
          <rect
            x={toy.x - 2}
            y={toy.y - 2}
            width={toy.w + 4}
            height={toy.h + 4}
            fill="transparent"
          />
          <Sprite sprite={toy} />
        </g>

        {CATS.filter(({ id }) => catMood(id) === 'low').map(({ id }) => (
          <Sprite key={id} sprite={SLEEPING[id]} />
        ))}
      </svg>
    </div>
  )
}
