import { sanitize } from '../game/sanitize.ts'
import type { GameState } from '../game/types.ts'

const SAVE_KEY = 'two-tabbies-save-v1'

export function loadLocal(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? sanitize(JSON.parse(raw), Date.now()) : null
  } catch {
    return null
  }
}

/** Returns false when the browser refuses to store the save. */
export function saveLocal(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** A save code is the state as UTF-8 JSON in base64. */
export function encodeSave(state: GameState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state))
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
}

/** Returns the raw save, still to be sanitized, or null for a broken code. */
export function decodeSave(code: string): unknown {
  try {
    const bytes = Uint8Array.from(atob(code.replace(/\s+/g, '')), (c) => c.charCodeAt(0))
    const save = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    return save && save.v === 1 && Array.isArray(save.tasks) ? save : null
  } catch {
    return null
  }
}
