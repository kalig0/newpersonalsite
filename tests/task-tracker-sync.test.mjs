import assert from 'node:assert/strict';
import test from 'node:test';
import { handle } from '../netlify/functions/task-tracker-save.mts';
import { newState } from '../src/task-tracker/game/rules.ts';
import { createSync, keyFromHash, syncLink } from '../src/task-tracker/state/syncClient.ts';

const KEY = 'abcdefghijklmnopqrstuv';

/** Stands in for Netlify Blobs, including its conditional writes. */
function memoryStore() {
  const saves = new Map();
  let version = 0;
  return {
    saves,
    async getWithMetadata(id) {
      const found = saves.get(id);
      return found ? { data: JSON.parse(found.json), etag: found.etag } : null;
    },
    async setJSON(id, save, { onlyIfNew, onlyIfMatch }) {
      const found = saves.get(id);
      if (onlyIfNew ? found : found?.etag !== onlyIfMatch) return { modified: false };
      saves.set(id, { json: JSON.stringify(save), etag: `v${++version}` });
      return { modified: true };
    },
    async delete(id) {
      saves.delete(id);
    },
  };
}

function call(store, method, { key = KEY, body, headers = {} } = {}) {
  const init = { method, headers: { 'X-Save-Key': key, ...headers } };
  if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
  return handle(new Request('https://example.test/api/task-tracker/save', init), store);
}

const save = (rev) => ({ rev, state: { ...newState(0), rev } });
const CREATE = { 'If-None-Match': '*' };

test('the function creates, reads, updates and deletes a save', async () => {
  const store = memoryStore();
  assert.equal((await call(store, 'GET')).status, 404);
  assert.equal((await call(store, 'PUT', { body: save(1) })).status, 404);
  assert.equal((await call(store, 'PUT', { body: save(1), headers: CREATE })).status, 200);
  assert.equal((await call(store, 'PUT', { body: save(1), headers: CREATE })).status, 412);
  assert.equal((await call(store, 'PUT', { body: save(2) })).status, 200);
  const read = await call(store, 'GET');
  assert.equal(read.headers.get('Cache-Control'), 'no-store');
  assert.equal((await read.json()).rev, 2);
  assert.equal([...store.saves.keys()].some((id) => id.includes(KEY)), false);
  assert.equal((await call(store, 'DELETE')).status, 200);
  assert.equal((await call(store, 'GET')).status, 404);
});

test('the function rejects bad requests', async () => {
  const store = memoryStore();
  assert.equal((await call(store, 'GET', { key: 'short' })).status, 400);
  assert.equal((await call(store, 'PUT', { body: 'not json' })).status, 400);
  assert.equal((await call(store, 'PUT', { body: { rev: 'x', state: {} } })).status, 400);
  assert.equal((await call(store, 'PUT', { body: 'x'.repeat(65 * 1024) })).status, 413);
  assert.equal((await call(store, 'POST')).status, 405);
});

test('an older save never replaces a newer one, even in a race', async () => {
  const store = memoryStore();
  await call(store, 'PUT', { body: save(5), headers: CREATE });
  const stale = await call(store, 'PUT', { body: save(4) });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).rev, 5);

  // Another device writes revision 9 just before this one's write lands.
  const { setJSON } = store;
  store.setJSON = async (id, value, options) => {
    store.setJSON = setJSON;
    await setJSON(id, save(9), options);
    return setJSON(id, value, options);
  };
  assert.equal((await call(store, 'PUT', { body: save(7) })).status, 409);
  assert.equal((await (await call(store, 'GET')).json()).rev, 9);
});

/** A device with its own storage, talking to the real function code. */
function device(store) {
  const storage = new Map();
  const d = { state: newState(0), status: 'off', lostEdits: [], gone: 0, offline: false };
  d.edit = (rev, coins) => {
    d.state = { ...d.state, rev, coins };
  };
  d.sync = createSync({
    getState: () => d.state,
    adopt: (remote, lostEdits) => {
      d.state = { ...remote.state, rev: remote.rev };
      d.lostEdits.push(lostEdits);
    },
    onStatus: (status) => {
      d.status = status;
    },
    onGone: () => d.gone++,
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    fetch: async (path, { keepalive: _keepalive, ...init }) => {
      if (d.offline) throw new TypeError('offline');
      return handle(new Request(`https://example.test${path}`, init), store);
    },
  });
  return d;
}

async function linkedPair() {
  const store = memoryStore();
  const a = device(store);
  const b = device(store);
  a.edit(10, 100);
  assert.equal(await a.sync.create(), true);
  assert.equal(await b.sync.join(a.sync.currentKey()), 'joined');
  return { store, a, b };
}

test('links carry the key after the # and reject anything else', () => {
  assert.equal(keyFromHash(new URL(syncLink('https://example.test', KEY)).hash), KEY);
  assert.equal(keyFromHash('#sync=short'), null);
  assert.equal(keyFromHash(''), null);
});

test('progress moves between two devices', async () => {
  const { a, b } = await linkedPair();
  assert.equal(b.state.coins, 100);
  b.edit(20, 150);
  await b.sync.syncNow();
  await a.sync.syncNow();
  assert.equal(a.state.coins, 150);
  assert.deepEqual([a.status, b.status], ['synced', 'synced']);
  assert.deepEqual(a.lostEdits, [false]);
});

test('when both changed, the newer save wins and the loser is told', async () => {
  const { a, b } = await linkedPair();
  a.edit(20, 1);
  b.edit(30, 2);
  await b.sync.syncNow();
  await a.sync.syncNow();
  assert.equal(a.state.coins, 2);
  assert.deepEqual(a.lostEdits, [true]);
});

test('offline changes are kept and sent later', async () => {
  const { a, b } = await linkedPair();
  a.offline = true;
  a.edit(20, 5);
  await a.sync.syncNow();
  assert.equal(a.status, 'error');
  a.offline = false;
  await a.sync.syncNow();
  await b.sync.syncNow();
  assert.equal(b.state.coins, 5);
});

test('changes made while a sync is running are sent too', async () => {
  const { a, b } = await linkedPair();
  a.edit(20, 1);
  const first = a.sync.syncNow();
  a.edit(21, 2);
  await Promise.all([first, a.sync.syncNow()]);
  await b.sync.syncNow();
  assert.equal(b.state.coins, 2);
});

test('deleting the online copy stops the other device without re-creating it', async () => {
  const { store, a, b } = await linkedPair();
  assert.equal(await a.sync.deleteOnline(), true);
  b.edit(40, 7);
  await b.sync.syncNow();
  assert.deepEqual([b.status, b.gone, b.sync.currentKey(), b.state.coins], ['off', 1, null, 7]);
  assert.equal(store.saves.size, 0);
});

test('a reply from some other server counts as a failure, not a deleted save', async () => {
  const { a } = await linkedPair();
  const key = a.sync.currentKey();
  const other = createSync({
    getState: () => newState(0),
    adopt: assert.fail,
    onStatus: () => {},
    onGone: assert.fail,
    storage: { getItem: () => JSON.stringify({ key, rev: 0 }), setItem() {}, removeItem() {} },
    fetch: async () => new Response('<!doctype html>', { status: 404 }),
  });
  await other.start();
  assert.equal(other.currentKey(), key);
  assert.equal(await other.create(), false);
});
