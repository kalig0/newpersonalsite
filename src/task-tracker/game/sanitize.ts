import { findItem } from './items.ts'
import { MAX_NAME_LENGTH, MAX_TASK_LENGTH, NEED_FLOOR, newId, newState, rollDay } from './rules.ts'
import type { CatId, GameState, Size, Task, WearSlot } from './types.ts'

type Loose = Record<string, unknown>

const MAX_SAVED_TASKS = 80
const CATS: CatId[] = ['gray', 'orange']
const WEAR_SLOTS: WearSlot[] = ['hat', 'neck', 'face']
/** Early saves used these placeholder names. They become the real defaults. */
const OLD_NAMES: Record<CatId, string> = { gray: 'Gray', orange: 'Orange' }

const obj = (x: unknown): Loose => (x && typeof x === 'object' ? (x as Loose) : {})
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const str = (x: unknown): string | null => (typeof x === 'string' ? x : null)
const num = (x: unknown, fallback: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : fallback
const itemIds = (x: unknown): string[] =>
  list(x).filter((id): id is string => findItem(id) !== undefined)
const isSize = (x: unknown): x is Size => x === 's' || x === 'm' || x === 'b'

function cleanTask(raw: unknown, now: number): Task[] {
  const t = obj(raw)
  if (typeof t.text !== 'string' || !isSize(t.size)) return []
  const done = !!t.done
  // New games used to start with example tasks. Drop any that were never done.
  if (t.example && !done) return []
  const paid = obj(t.paid)
  return [
    {
      id: String(t.id || newId()).replace(/[^\w-]/g, '').slice(0, 24) || newId(),
      text: t.text.slice(0, MAX_TASK_LENGTH),
      size: t.size,
      done,
      doneAt: done ? num(t.doneAt, now) : null,
      paid: done ? { coins: num(paid.coins, 0), fish: num(paid.fish, 0) } : null,
    },
  ]
}

/** Turns any loaded save into a valid state. Bad parts fall back to defaults. */
export function sanitize(raw: unknown, now: number): GameState {
  const s = newState(now)
  if (!raw || typeof raw !== 'object') return s
  const o = raw as Loose

  s.rev = num(o.rev, 0)
  s.coins = num(o.coins, 0)
  s.fish = num(o.fish, 0)
  s.xp = num(o.xp, 0)
  s.totalDone = num(o.totalDone, 0)
  s.maxLevel = Math.max(1, num(o.maxLevel, 1))
  s.lastPlay = Math.min(now, num(o.lastPlay, 0))
  s.lastPet = Math.min(now, num(o.lastPet, 0))
  s.owned = [...new Set(['yarn', ...itemIds(o.owned)])]
  s.hidden = itemIds(o.hidden)

  const owns = (id: unknown, slot: string): id is string =>
    findItem(id)?.slot === slot && s.owned.includes(id as string)
  s.toy = owns(o.toy, 'toy') ? o.toy : 'yarn'

  for (const cat of CATS) {
    const saved = obj(obj(o.cats)[cat])
    const name = str(saved.name)?.trim()
    if (name && name !== OLD_NAMES[cat]) s.cats[cat].name = name.slice(0, MAX_NAME_LENGTH)
    for (const slot of WEAR_SLOTS) {
      const id = obj(saved.wear)[slot]
      s.cats[cat].wear[slot] = owns(id, slot) ? id : null
    }
  }

  for (const key of ['belly', 'play'] as const) {
    const { v, t } = obj(o[key])
    if (typeof v === 'number' && Number.isFinite(v) && typeof t === 'number' && Number.isFinite(t)) {
      s[key] = { v: Math.max(NEED_FLOOR, Math.min(100, v)), t: Math.min(t, now) }
    }
  }

  const day = obj(o.day)
  const date = str(day.date)
  if (date) s.day = { date, coins: num(day.coins, 0), done: num(day.done, 0) }

  if (o.streak && typeof o.streak === 'object') {
    const streak = obj(o.streak)
    const prev = streak.prev && typeof streak.prev === 'object' ? obj(streak.prev) : null
    s.streak = {
      count: num(streak.count, 0),
      last: str(streak.last),
      best: num(streak.best, 0),
      prev: prev && { count: num(prev.count, 0), last: str(prev.last) },
    }
  }

  s.tasks = list(o.tasks)
    .flatMap((t) => cleanTask(t, now))
    .slice(0, MAX_SAVED_TASKS)
  rollDay(s, now)
  return s
}
