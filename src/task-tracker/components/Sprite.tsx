import type { Sprite as SpriteData } from '../sprites.ts'

/** One picture, placed inside an <svg>. */
export default function Sprite({ sprite }: { sprite: SpriteData }) {
  return (
    <image
      href={sprite.src}
      x={sprite.x}
      y={sprite.y}
      width={sprite.w}
      height={sprite.h}
      preserveAspectRatio="none"
    />
  )
}
