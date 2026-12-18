import type { GameState, Item, RewardId, Size } from './types.ts'

export const SIZES: Record<Size, { label: string; coins: number; fish: number }> = {
  s: { label: 'Small', coins: 5, fish: 1 },
  m: { label: 'Medium', coins: 10, fish: 1 },
  b: { label: 'Big', coins: 20, fish: 2 },
}

export const ITEMS: Item[] = [
  { id: 'party', name: 'Party hat', slot: 'hat', price: 25 },
  { id: 'beanie', name: 'Pom beanie', slot: 'hat', price: 35 },
  { id: 'flowers', name: 'Flower crown', slot: 'hat', price: 50 },
  { id: 'chef', name: 'Chef hat', slot: 'hat', price: 55 },
  { id: 'santa', name: 'Santa hat', slot: 'hat', price: 60, winter: true },
  { id: 'wizard', name: 'Wizard hat', slot: 'hat', price: 90 },
  { id: 'bell', name: 'Bell collar', slot: 'neck', price: 20 },
  { id: 'bowtie', name: 'Bow tie', slot: 'neck', price: 30 },
  { id: 'scarf', name: 'Striped scarf', slot: 'neck', price: 45 },
  { id: 'pearls', name: 'Pearl necklace', slot: 'neck', price: 65 },
  { id: 'specs', name: 'Round glasses', slot: 'face', price: 40 },
  { id: 'shades', name: 'Heart shades', slot: 'face', price: 60 },
  { id: 'yarn', name: 'Yarn ball', slot: 'toy', price: 0, boost: 20 },
  { id: 'wand', name: 'Feather wand', slot: 'toy', price: 40, boost: 30 },
  { id: 'laser', name: 'Laser dot', slot: 'toy', price: 75, boost: 40 },
  { id: 'grass', name: 'Cat grass', slot: 'decor', price: 35 },
  { id: 'rug', name: 'Round rug', slot: 'decor', price: 40 },
  { id: 'lights', name: 'String lights', slot: 'decor', price: 50 },
  { id: 'cushion', name: 'Floor cushion', slot: 'decor', price: 60 },
  { id: 'tree', name: 'Cat tree', slot: 'decor', price: 120 },
  { id: 'hearttag', name: 'Heart tag', slot: 'neck', reward: 'first' },
  { id: 'daisy', name: 'Daisy clip', slot: 'hat', reward: 'streak3' },
  { id: 'box', name: 'Cardboard box', slot: 'decor', reward: 'level3' },
  { id: 'crown', name: 'Gold crown', slot: 'hat', reward: 'streak7' },
  { id: 'monocle', name: 'Monocle', slot: 'face', reward: 'tasks25' },
]

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]))

/** Takes anything, because ids also come from saves. */
export const findItem = (id: unknown): Item | undefined =>
  typeof id === 'string' ? BY_ID.get(id) : undefined

export const REWARDS: Record<
  RewardId,
  { label: string; goal: number; current: (s: GameState) => number }
> = {
  first: { label: 'Finish your first task', goal: 1, current: (s) => s.totalDone },
  streak3: { label: 'Keep a 3-day streak', goal: 3, current: (s) => s.streak.best },
  level3: { label: 'Reach level 3', goal: 3, current: (s) => s.maxLevel },
  streak7: { label: 'Keep a 7-day streak', goal: 7, current: (s) => s.streak.best },
  tasks25: { label: 'Finish 25 tasks', goal: 25, current: (s) => s.totalDone },
}
