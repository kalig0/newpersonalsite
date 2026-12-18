/* Game rules. No DOM and no React here. The rules change the state they are
   given; the store hands them a copy. */
import { findItem, ITEMS, REWARDS, SIZES } from './items.ts'
import type { CatId, GameState, Item, Mood, Need, Size, Task, WearSlot } from './types.ts'

export const DAILY_COIN_CAP = 60
export const NEED_FLOOR = 10
export const MAX_OPEN_TASKS = 30
export const MAX_TASK_LENGTH = 80
export const MAX_NAME_LENGTH = 16
export const DEFAULT_NAMES: Record<CatId, string> = { gray: 'Oatmeal', orange: 'Cheesepuff' }

const HOUR = 3600000
const DECAY_PER_HOUR = 3
const FEED_BOOST = 35
const TASK_PLAY_BOOST = 10
const PET_BOOST = 2
const PET_COOLDOWN = 60000
const PLAY_COOLDOWN = 10 * 60 * 1000
/** Coins needed to reach each level. Later levels cost 250 each. */
const LEVELS = [0, 30, 80, 150, 240, 350, 480, 630, 800, 1000]

export const newId = () => Math.random().toString(36).slice(2, 10)

export function dayKey(time: number): string {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function previousDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d - 1).getTime())
}

export const coinsForLevel = (level: number) =>
  level <= LEVELS.length
    ? LEVELS[level - 1]
    : LEVELS[LEVELS.length - 1] + (level - LEVELS.length) * 250

export function levelOf(xp: number): number {
  let level = 1
  while (xp >= coinsForLevel(level + 1)) level++
  return level
}

export const needNow = (need: Need, now: number) =>
  Math.max(
    NEED_FLOOR,
    Math.min(100, need.v - (DECAY_PER_HOUR * Math.max(0, now - need.t)) / HOUR),
  )

const raised = (need: Need, by: number, now: number): Need => ({
  v: Math.min(100, needNow(need, now) + by),
  t: now,
})

export function moodOf(s: GameState, now: number): Mood {
  const average = (needNow(s.belly, now) + needNow(s.play, now)) / 2
  return average >= 65 ? 'happy' : average >= 35 ? 'ok' : 'low'
}

export const inSeason = (item: Item, now: number) =>
  !item.winter || [11, 0].includes(new Date(now).getMonth())

export function currentStreak(s: GameState, now: number): number {
  const today = dayKey(now)
  return s.streak.last === today || s.streak.last === previousDay(today) ? s.streak.count : 0
}

export const playWait = (s: GameState, now: number) => s.lastPlay + PLAY_COOLDOWN - now

export function newTask(text: string, size: Size, example = false): Task {
  return { id: newId(), text, size, done: false, doneAt: null, paid: null, example }
}

export function newState(now: number): GameState {
  return {
    v: 1,
    rev: 0,
    coins: 0,
    fish: 2,
    xp: 0,
    totalDone: 0,
    maxLevel: 1,
    lastPlay: 0,
    lastPet: 0,
    owned: ['yarn'],
    hidden: [],
    toy: 'yarn',
    cats: {
      gray: { name: DEFAULT_NAMES.gray, wear: { hat: null, neck: null, face: null } },
      orange: { name: DEFAULT_NAMES.orange, wear: { hat: null, neck: null, face: null } },
    },
    belly: { v: 62, t: now },
    play: { v: 62, t: now },
    day: { date: dayKey(now), coins: 0, done: 0 },
    streak: { count: 0, last: null, best: 0, prev: null },
    tasks: [
      newTask('Drink a glass of water', 's', true),
      newTask('Reply to one message you have been putting off', 'm', true),
      newTask('Finish the thing you keep postponing', 'b', true),
    ],
  }
}

/** Starts a new day if the date changed: resets the cap and clears done tasks. */
export function rollDay(s: GameState, now: number): boolean {
  const today = dayKey(now)
  if (s.day.date === today) return false
  s.day = { date: today, coins: 0, done: 0 }
  s.tasks = s.tasks.filter((t) => !t.done)
  return true
}

function grantRewards(s: GameState): string[] {
  const unlocked: string[] = []
  for (const item of ITEMS) {
    if (!item.reward || s.owned.includes(item.id)) continue
    const reward = REWARDS[item.reward]
    if (reward.current(s) >= reward.goal) {
      s.owned.push(item.id)
      unlocked.push(item.id)
    }
  }
  return unlocked
}

export function completeTask(s: GameState, id: string, now: number) {
  const task = s.tasks.find((t) => t.id === id)
  if (!task || task.done) return null
  rollDay(s, now)

  const size = SIZES[task.size]
  const coins = Math.max(0, Math.min(size.coins, DAILY_COIN_CAP - s.day.coins))
  task.done = true
  task.doneAt = now
  task.paid = { coins, fish: size.fish }
  s.coins += coins
  s.fish += size.fish
  s.xp += coins
  s.day.coins += coins
  s.day.done++
  s.totalDone++
  s.play = raised(s.play, TASK_PLAY_BOOST, now)

  const today = dayKey(now)
  if (s.streak.last !== today) {
    s.streak.prev = { count: s.streak.count, last: s.streak.last }
    s.streak.count = s.streak.last === previousDay(today) ? s.streak.count + 1 : 1
    s.streak.last = today
  }
  s.streak.best = Math.max(s.streak.best, s.streak.count)

  const level = levelOf(s.xp)
  const levelUp = level > s.maxLevel
  if (levelUp) {
    s.fish += 2 * (level - s.maxLevel)
    s.maxLevel = level
  }
  return {
    coins,
    fish: size.fish,
    capped: coins < size.coins,
    levelUp,
    level,
    unlocked: grantRewards(s),
  }
}

export function undoTask(s: GameState, id: string): { ok: boolean; reason?: 'spent' } {
  const task = s.tasks.find((t) => t.id === id)
  if (!task?.done || !task.paid || task.doneAt === null) return { ok: false }
  const { coins, fish } = task.paid
  if (s.coins < coins || s.fish < fish) return { ok: false, reason: 'spent' }

  s.coins -= coins
  s.fish -= fish
  s.xp = Math.max(0, s.xp - coins)
  s.totalDone = Math.max(0, s.totalDone - 1)
  if (dayKey(task.doneAt) === s.day.date) {
    s.day.coins = Math.max(0, s.day.coins - coins)
    s.day.done = Math.max(0, s.day.done - 1)
    if (s.day.done === 0 && s.streak.last === s.day.date && s.streak.prev) {
      s.streak.count = s.streak.prev.count
      s.streak.last = s.streak.prev.last
      s.streak.prev = null
    }
  }
  task.done = false
  task.doneAt = null
  task.paid = null
  return { ok: true }
}

export function buy(
  s: GameState,
  id: string,
  now: number,
): { ok: boolean; reason?: 'season' | 'coins' } {
  const item = findItem(id)
  if (!item || item.reward || !item.price || s.owned.includes(id)) return { ok: false }
  if (!inSeason(item, now)) return { ok: false, reason: 'season' }
  if (s.coins < item.price) return { ok: false, reason: 'coins' }
  s.coins -= item.price
  s.owned.push(id)
  if (item.slot === 'toy') s.toy = id
  return { ok: true }
}

export function feed(s: GameState, now: number): { ok: boolean; reason?: 'nofish' | 'full' } {
  if (s.fish < 1) return { ok: false, reason: 'nofish' }
  if (needNow(s.belly, now) >= 95) return { ok: false, reason: 'full' }
  s.fish--
  s.belly = raised(s.belly, FEED_BOOST, now)
  return { ok: true }
}

export function play(s: GameState, now: number): { ok: boolean; wait: number } {
  const wait = playWait(s, now)
  if (wait > 0) return { ok: false, wait }
  s.play = raised(s.play, findItem(s.toy)?.boost || 20, now)
  s.lastPlay = now
  return { ok: true, wait: 0 }
}

export function pet(s: GameState, now: number): boolean {
  if (now - s.lastPet < PET_COOLDOWN) return false
  s.lastPet = now
  s.play = raised(s.play, PET_BOOST, now)
  return true
}

/** Puts an item on a cat, or takes it off if the cat is already wearing it. */
export function wear(s: GameState, cat: CatId, id: string): boolean {
  const item = findItem(id)
  if (!item || !s.owned.includes(id) || !(item.slot in s.cats[cat].wear)) return false
  const slot = item.slot as WearSlot
  s.cats[cat].wear[slot] = s.cats[cat].wear[slot] === id ? null : id
  return true
}

export function chooseToy(s: GameState, id: string): boolean {
  if (!s.owned.includes(id) || findItem(id)?.slot !== 'toy') return false
  s.toy = id
  return true
}

/** Shows a room item, or puts it away if it is already out. */
export function toggleDecor(s: GameState, id: string): boolean {
  if (!s.owned.includes(id)) return false
  s.hidden = s.hidden.includes(id) ? s.hidden.filter((x) => x !== id) : [...s.hidden, id]
  return true
}

export function removeTask(s: GameState, id: string): void {
  s.tasks = s.tasks.filter((t) => t.id !== id || t.done)
}

export function renameCat(s: GameState, cat: CatId, name: string): void {
  s.cats[cat].name = name.trim().slice(0, MAX_NAME_LENGTH) || DEFAULT_NAMES[cat]
}
