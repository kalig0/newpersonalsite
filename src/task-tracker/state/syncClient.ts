/* Sync between devices through a secret link. The key in the link is the only
   credential, so it travels after the # (never sent with page requests) and
   in a header, not in a URL. The server side is
   netlify/functions/task-tracker-save.mts. */
import type { GameState } from '../game/types.ts'

const ENDPOINT = '/api/task-tracker/save'
const STORAGE_KEY = 'two-tabbies-sync-v1'
const KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/
const PUSH_DELAY = 1500

/** `off`: no link on this device. `error`: has a link, last attempt failed. */
export type SyncStatus = 'off' | 'syncing' | 'synced' | 'error'
export type JoinResult = 'joined' | 'missing' | 'failed'

interface RemoteSave {
  rev: number
  state: unknown
}

type Reply =
  | { kind: 'ok' }
  | { kind: 'save'; save: RemoteSave }
  | { kind: 'conflict'; save: RemoteSave }
  | { kind: 'missing' }
  | { kind: 'failed' }

interface SyncOptions {
  getState: () => GameState
  /** Replace this device's progress. `lostEdits`: it had changes never sent. */
  adopt: (save: RemoteSave, lostEdits: boolean) => void
  onStatus: (status: SyncStatus, key: string | null) => void
  /** The online copy was deleted, so this device stopped syncing. */
  onGone: () => void
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  fetch?: typeof fetch
}

export const syncLink = (origin: string, key: string) => `${origin}/task-tracker#sync=${key}`

export function keyFromHash(hash: string): string | null {
  const key = hash.startsWith('#sync=') ? hash.slice('#sync='.length) : ''
  return KEY_PATTERN.test(key) ? key : null
}

function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

const isSave = (x: unknown): x is RemoteSave =>
  !!x &&
  typeof x === 'object' &&
  typeof (x as RemoteSave).rev === 'number' &&
  !!(x as RemoteSave).state

export function createSync(options: SyncOptions) {
  const { getState, adopt, onStatus, onGone } = options
  const send = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args))

  let key: string | null = null
  /** The last revision this device and the server agreed on. */
  let syncedRev = -1
  let busy = false
  let again = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function remember() {
    try {
      const storage = options.storage ?? localStorage
      if (key) storage.setItem(STORAGE_KEY, JSON.stringify({ key, rev: syncedRev }))
      else storage.removeItem(STORAGE_KEY)
    } catch {
      // Without storage, the link still works until the page closes.
    }
  }

  function restore() {
    try {
      const saved = JSON.parse((options.storage ?? localStorage).getItem(STORAGE_KEY) ?? 'null')
      if (saved && KEY_PATTERN.test(saved.key)) {
        key = saved.key
        syncedRev = typeof saved.rev === 'number' ? saved.rev : -1
      }
    } catch {
      // Treat an unreadable setting as sync being off.
    }
  }

  function setKey(next: string | null, rev = -1) {
    clearTimeout(timer)
    key = next
    syncedRev = rev
    remember()
  }

  function settled(rev: number) {
    syncedRev = rev
    remember()
    onStatus('synced', key)
  }

  async function request(
    method: 'GET' | 'PUT' | 'DELETE',
    useKey: string,
    extra: { state?: GameState; create?: boolean; keepalive?: boolean } = {},
  ): Promise<Reply> {
    try {
      const headers: Record<string, string> = { 'X-Save-Key': useKey }
      if (extra.state) {
        headers['Content-Type'] = 'application/json'
        // Only "Create sync link" may make a new online copy. Other uploads
        // must find one, so a deleted copy stays deleted.
        headers[extra.create ? 'If-None-Match' : 'If-Match'] = '*'
      }
      const res = await send(ENDPOINT, {
        method,
        headers,
        body: extra.state && JSON.stringify({ rev: extra.state.rev, state: extra.state }),
        keepalive: extra.keepalive,
      })
      // Every reply from the function is JSON. Anything else is another server.
      const body = await res.json()
      if (res.status === 404 && body?.error === 'not_found') return { kind: 'missing' }
      if (res.status === 409 && isSave(body)) return { kind: 'conflict', save: body }
      if (!res.ok) return { kind: 'failed' }
      if (method !== 'GET') return body?.ok === true ? { kind: 'ok' } : { kind: 'failed' }
      return isSave(body) ? { kind: 'save', save: body } : { kind: 'failed' }
    } catch {
      return { kind: 'failed' }
    }
  }

  /** Sends changes if there are any, otherwise checks for newer progress. */
  async function syncNow(keepalive = false): Promise<void> {
    if (!key) return
    if (busy) {
      again = true
      return
    }
    clearTimeout(timer)
    busy = true
    const usedKey = key
    const sent = getState()
    const pushing = sent.rev > syncedRev
    onStatus('syncing', key)
    const reply = pushing
      ? await request('PUT', usedKey, { state: sent, keepalive })
      : await request('GET', usedKey)
    busy = false

    // The link may have been turned off or replaced while waiting.
    if (key === usedKey) {
      if (reply.kind === 'ok') settled(sent.rev)
      else if (reply.kind === 'missing') {
        setKey(null)
        onStatus('off', null)
        onGone()
      } else if (reply.kind === 'failed') onStatus('error', key)
      else {
        const local = getState()
        if (reply.save.rev > local.rev) {
          adopt(reply.save, local.rev > syncedRev)
          settled(reply.save.rev)
        } else {
          settled(reply.save.rev)
          if (local.rev > reply.save.rev) again = true
        }
      }
    }
    if (again) {
      again = false
      // After a failure, wait for the next change or focus to retry.
      if (key !== usedKey || reply.kind !== 'failed') await syncNow()
    }
  }

  return {
    /** Picks up the link saved on this device, if any. */
    async start() {
      if (!key) restore()
      await syncNow()
    },

    syncNow,

    /** Call after every change to the game. */
    changed() {
      if (!key) return
      clearTimeout(timer)
      timer = setTimeout(() => void syncNow(), PUSH_DELAY)
    },

    /** Sends waiting changes at once, for when the page is being hidden. */
    flush() {
      if (key && getState().rev > syncedRev) void syncNow(true)
    },

    async create(): Promise<boolean> {
      const fresh = newKey()
      const sent = getState()
      const reply = await request('PUT', fresh, { state: sent, create: true })
      if (reply.kind !== 'ok') return false
      setKey(fresh, sent.rev)
      settled(sent.rev)
      if (getState().rev > sent.rev) this.changed()
      return true
    },

    /** Replaces this device's progress with the save behind a link. */
    async join(linkKey: string): Promise<JoinResult> {
      const reply = await request('GET', linkKey)
      if (reply.kind === 'missing') return 'missing'
      if (reply.kind !== 'save') return 'failed'
      setKey(linkKey, reply.save.rev)
      adopt(reply.save, false)
      settled(reply.save.rev)
      return 'joined'
    },

    stop() {
      setKey(null)
      onStatus('off', null)
    },

    async deleteOnline(): Promise<boolean> {
      if (!key) return true
      const usedKey = key
      const reply = await request('DELETE', usedKey)
      if (reply.kind !== 'ok' && reply.kind !== 'missing') return false
      if (key === usedKey) this.stop()
      return true
    },

    currentKey: () => key,
  }
}
