export type CatId = 'gray' | 'orange'
export type Size = 's' | 'm' | 'b'
export type WearSlot = 'hat' | 'neck' | 'face'
export type Slot = WearSlot | 'toy' | 'decor'
export type Mood = 'happy' | 'ok' | 'low'
export type RewardId = 'first' | 'streak3' | 'level3' | 'streak7' | 'tasks25'

export interface Item {
  id: string
  name: string
  slot: Slot
  /** Missing on rewards, 0 on the starter toy. */
  price?: number
  /** Only sold in December and January. */
  winter?: boolean
  /** How much playing with this toy raises the Play meter. */
  boost?: number
  reward?: RewardId
}

/** A meter's value `v` at time `t`. It decays from there. */
export interface Need {
  v: number
  t: number
}

export interface Payout {
  coins: number
  fish: number
}

export interface Task {
  id: string
  text: string
  size: Size
  done: boolean
  doneAt: number | null
  paid: Payout | null
  example: boolean
}

export interface Cat {
  name: string
  wear: Record<WearSlot, string | null>
}

/** The save format. Existing saves and save codes depend on this shape. */
export interface GameState {
  v: 1
  /** Goes up with every change. The higher one wins when two devices differ. */
  rev: number
  coins: number
  fish: number
  xp: number
  totalDone: number
  maxLevel: number
  lastPlay: number
  lastPet: number
  owned: string[]
  hidden: string[]
  toy: string
  cats: Record<CatId, Cat>
  belly: Need
  play: Need
  day: { date: string; coins: number; done: number }
  streak: {
    count: number
    last: string | null
    best: number
    prev: { count: number; last: string | null } | null
  }
  tasks: Task[]
}
