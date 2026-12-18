import type { CatId, Mood, WearSlot } from '../game/types.ts'
import { catSprite, wearSprite } from '../sprites.ts'
import Sprite from './Sprite.tsx'

interface Props {
  cat: CatId
  mood?: Mood | 'joy'
  wear: Partial<Record<WearSlot, string | null>>
}

/** A dressed cat, for use inside an <svg>. */
export default function Cat({ cat, mood = 'happy', wear }: Props) {
  // Hats go on last so they cover glasses and collars.
  const layers = [wear.neck, wear.face, wear.hat].filter((id) => id != null)
  return (
    <>
      <Sprite sprite={catSprite(cat, mood)} />
      {layers.map((id) => (
        <Sprite key={id} sprite={wearSprite(id)} />
      ))}
    </>
  )
}
