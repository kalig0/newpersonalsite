/* Stores Two Tabbies saves for sync links. There are no accounts: whoever has
   the secret key can read, replace and delete its save. The browser side is
   src/task-tracker/state/syncClient.ts. */
import { getStore } from '@netlify/blobs'

const MAX_BYTES = 64 * 1024
const MAX_ATTEMPTS = 3
const KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/

interface Save {
  rev: number
  state: object
}

interface WriteResult {
  modified: boolean
}

/** The parts of a Netlify Blobs store this uses, so tests can stand in for it. */
export interface SaveStore {
  getWithMetadata(id: string, options: { type: 'json' }): Promise<{ data: Save; etag?: string } | null>
  setJSON(
    id: string,
    save: Save,
    options: { onlyIfNew: true } | { onlyIfMatch: string },
  ): Promise<WriteResult>
  delete(id: string): Promise<unknown>
}

const reply = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/** Keys are stored hashed, so listing the store doesn't reveal any links. */
async function storageId(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function parseSave(text: string): Save | null {
  try {
    const { rev, state } = JSON.parse(text)
    const valid =
      Number.isSafeInteger(rev) && rev >= 0 && state?.v === 1 && Array.isArray(state.tasks)
    return valid ? { rev, state } : null
  } catch {
    return null
  }
}

async function put(req: Request, store: SaveStore, id: string): Promise<Response> {
  if (Number(req.headers.get('Content-Length')) > MAX_BYTES) return reply(413, { error: 'too_large' })
  const text = await req.text()
  if (new TextEncoder().encode(text).length > MAX_BYTES) return reply(413, { error: 'too_large' })
  const save = parseSave(text)
  if (!save) return reply(400, { error: 'bad_save' })

  if (req.headers.get('If-None-Match') === '*') {
    const { modified } = await store.setJSON(id, save, { onlyIfNew: true })
    return modified ? reply(200, { ok: true }) : reply(412, { error: 'exists' })
  }

  // Another device may write between the read and the write. The write then
  // fails, and the next attempt compares against what that device stored.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const stored = await store.getWithMetadata(id, { type: 'json' })
    if (!stored) return reply(404, { error: 'not_found' })
    if (stored.data.rev > save.rev) return reply(409, stored.data)
    if (!stored.etag) break
    const { modified } = await store.setJSON(id, save, { onlyIfMatch: stored.etag })
    if (modified) return reply(200, { ok: true })
  }
  return reply(503, { error: 'busy' })
}

export async function handle(req: Request, store: SaveStore): Promise<Response> {
  const key = req.headers.get('X-Save-Key') ?? ''
  if (!KEY_PATTERN.test(key)) return reply(400, { error: 'bad_key' })
  const id = await storageId(key)

  switch (req.method) {
    case 'GET': {
      const stored = await store.getWithMetadata(id, { type: 'json' })
      return stored ? reply(200, stored.data) : reply(404, { error: 'not_found' })
    }
    case 'PUT':
      return put(req, store, id)
    case 'DELETE':
      await store.delete(id)
      return reply(200, { ok: true })
    default:
      return reply(405, { error: 'method' }, { Allow: 'GET, PUT, DELETE' })
  }
}

export default (req: Request) =>
  handle(req, getStore({ name: 'two-tabbies-saves', consistency: 'strong' }))

// Netlify reads this without running the file, so keep it a plain literal.
export const config = {
  path: '/api/task-tracker/save',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
