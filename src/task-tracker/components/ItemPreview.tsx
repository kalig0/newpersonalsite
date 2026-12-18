import type { CatId, Item } from '../game/types.ts'
import { ROOM_ITEMS } from '../sprites.ts'
import Cat from './Cat.tsx'
import Sprite from './Sprite.tsx'

const LIGHTS_VIEW = '0 13 24 24'
const PADDING = 2

/** An item's picture: room items alone, clothes on the chosen cat. */
export default function ItemPreview({ item, cat }: { item: Item; cat: CatId }) {
  const sprite = ROOM_ITEMS[item.id]
  if (!sprite) {
    return (
      <svg viewBox="-5 -10 36 36" aria-hidden="true">
        <Cat cat={cat} wear={{ [item.slot]: item.id }} />
      </svg>
    )
  }
  const { x, y, w, h } = sprite
  const size = Math.max(w, h) + PADDING * 2
  // The string of lights is too long to fit, so show one stretch of it.
  const view =
    item.id === 'lights'
      ? LIGHTS_VIEW
      : `${x - (size - w) / 2} ${y - (size - h) / 2} ${size} ${size}`
  return (
    <svg viewBox={view} aria-hidden="true">
      <Sprite sprite={sprite} />
    </svg>
  )
}
