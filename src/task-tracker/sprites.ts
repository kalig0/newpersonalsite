/* Where each picture sits. The pictures are PNGs in ./art, one image pixel per
   art pixel. Room positions are in art pixels on the room's grid, which
   starts at (-9, -22) and is 90 wide and 160 tall. */
import type { CatId, Mood } from './game/types.ts'

const files = import.meta.glob<string>('./art/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function artUrl(name: string): string {
  const url = files[`./art/${name}.png`]
  if (!url) throw new Error(`Missing picture: art/${name}.png`)
  return url
}

export interface Sprite {
  src: string
  x: number
  y: number
  w: number
  h: number
}

const sprite = (name: string, x: number, y: number, w: number, h: number): Sprite => ({
  src: artUrl(name),
  x,
  y,
  w,
  h,
})

/** Cats and everything they wear share one canvas, so the layers line up. */
const onCatCanvas = (name: string) => sprite(name, 0, -8, 28, 34)
export const catSprite = (cat: CatId, mood: Mood | 'joy') => onCatCanvas(`cats/${cat}-${mood}`)
export const wearSprite = (id: string) => onCatCanvas(`wear/${id}`)

export const ROOM_VIEW = '-9 -22 90 160'
export const ROOM = {
  day: sprite('room/day', -9, -22, 90, 160),
  dusk: sprite('room/dusk', -9, -22, 90, 160),
  night: sprite('room/night', -9, -22, 90, 160),
}
export const BOWL = {
  empty: sprite('room/bowl-empty', 31, 81, 10, 6),
  full: sprite('room/bowl-full', 31, 81, 10, 6),
}
export const BOWL_FISH = sprite('icons/fish', 31, 73, 10, 6)
export const SLEEPING: Record<CatId, Sprite> = {
  gray: sprite('room/zzz', 1, 49, 7, 7),
  orange: sprite('room/zzz', 64, 49, 7, 7),
}

/** Drawn in this order behind the cats, so later items cover earlier ones. */
export const FLOOR_DECOR: Record<string, Sprite> = {
  grass: sprite('decor/grass', 29, 37, 7, 11),
  box: sprite('decor/box', -3, 67, 17, 12),
  tree: sprite('decor/tree', 60, 36, 18, 41),
  rug: sprite('decor/rug', 6, 80, 60, 10),
  cushion: sprite('decor/cushion', -4, 86, 16, 5),
}
/** Hung in front of the night shading, so they stay bright. */
export const LIGHTS = sprite('decor/lights', -12, 23, 96, 5)

export const TOYS: Record<string, Sprite> = {
  yarn: sprite('toys/yarn', 63, 83, 9, 7),
  wand: sprite('toys/wand', 64, 79, 10, 12),
  laser: sprite('toys/laser', 65, 82, 12, 8),
}

/** Toys and room items, which are previewed on their own instead of on a cat. */
export const ROOM_ITEMS: Record<string, Sprite> = { ...FLOOR_DECOR, lights: LIGHTS, ...TOYS }
