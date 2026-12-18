import { useSyncExternalStore } from 'react'
import { newState, rollDay } from '../game/rules.ts'
import { sanitize } from '../game/sanitize.ts'
import type { GameState } from '../game/types.ts'
import { loadLocal, saveLocal } from './localSave.ts'
import { createSync, type SyncStatus } from './syncClient.ts'

interface Snapshot {
  game: GameState
  savedLocally: boolean
  sync: { status: SyncStatus; key: string | null }
}

/** What sync needs to tell the player. App turns these into toasts. */
type Notice = 'loaded-newer' | 'sync-gone'

let snapshot: Snapshot = {
  game: loadLocal() ?? newState(Date.now()),
  savedLocally: true,
  sync: { status: 'off', key: null },
}
const listeners = new Set<() => void>()
const noticeListeners = new Set<(notice: Notice) => void>()

function set(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next }
  listeners.forEach((listener) => listener())
}

const notify = (notice: Notice) => noticeListeners.forEach((listener) => listener(notice))
const save = (game: GameState) => set({ game, savedLocally: saveLocal(game) })

export const sync = createSync({
  getState: () => snapshot.game,
  adopt: (remote, lostEdits) => {
    save({ ...sanitize(remote.state, Date.now()), rev: remote.rev })
    if (lostEdits) notify('loaded-newer')
  },
  onStatus: (status, key) => set({ sync: { status, key } }),
  onGone: () => notify('sync-gone'),
})

function commit(game: GameState) {
  game.rev = Math.max(Date.now(), snapshot.game.rev + 1)
  save(game)
  sync.changed()
}

/**
 * Runs a rule on a copy of the state and saves the result. If the rule refuses,
 * by returning null, false or `{ ok: false }`, nothing changes.
 */
export function update<T>(rule: (game: GameState) => T): T {
  const game = structuredClone(snapshot.game)
  const result = rule(game)
  const refused =
    result === null ||
    result === false ||
    (typeof result === 'object' && 'ok' in result && result.ok === false)
  if (!refused) commit(game)
  return result
}

/** Swaps in a whole new state, as when loading a save code or starting over. */
export const replaceGame = (raw: unknown) => commit(sanitize(raw, Date.now()))
export const startOver = () => commit(newState(Date.now()))

/** Starts a new day if needed. Not a player change, so it isn't synced. */
export function rollToday() {
  const game = structuredClone(snapshot.game)
  if (rollDay(game, Date.now())) save(game)
}

export const getGame = () => snapshot.game

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function onNotice(listener: (notice: Notice) => void) {
  noticeListeners.add(listener)
  return () => void noticeListeners.delete(listener)
}

export const useStore = () => useSyncExternalStore(subscribe, () => snapshot)
