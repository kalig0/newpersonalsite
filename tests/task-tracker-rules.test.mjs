import assert from 'node:assert/strict';
import test from 'node:test';
import * as rules from '../src/task-tracker/game/rules.ts';
import { sanitize } from '../src/task-tracker/game/sanitize.ts';
import { decodeSave, encodeSave } from '../src/task-tracker/state/localSave.ts';

const DAY = 24 * 3600000;
const NOON = new Date(2026, 5, 10, 12).getTime();

function game(sizes = []) {
  const s = rules.newState(NOON);
  s.tasks = sizes.map((size, i) => ({ ...rules.newTask(`Task ${i}`, size), id: `t${i}` }));
  return s;
}

test('finishing a task pays coins, fish and the first reward', () => {
  const s = game(['m']);
  const result = rules.completeTask(s, 't0', NOON);
  assert.deepEqual(
    { coins: result.coins, fish: result.fish, unlocked: result.unlocked },
    { coins: 10, fish: 1, unlocked: ['hearttag'] },
  );
  assert.equal(s.coins, 10);
  assert.equal(s.fish, 3);
  assert.equal(rules.completeTask(s, 't0', NOON), null);
});

test('coins stop at the daily cap but fish do not', () => {
  const s = game(['b', 'b', 'm', 'b', 's']);
  const paid = s.tasks.map((t) => rules.completeTask(s, t.id, NOON));
  assert.deepEqual(paid.map((r) => r.coins), [20, 20, 10, 10, 0]);
  assert.deepEqual(paid.map((r) => r.capped), [false, false, false, true, true]);
  assert.equal(s.day.coins, rules.DAILY_COIN_CAP);
  assert.equal(paid[4].fish, 1);
});

test('streaks grow on consecutive days and restart after a gap', () => {
  const s = game(['s', 's', 's', 's']);
  rules.completeTask(s, 't0', NOON);
  rules.completeTask(s, 't1', NOON + DAY);
  const third = rules.completeTask(s, 't2', NOON + 2 * DAY);
  assert.equal(s.streak.count, 3);
  assert.deepEqual(third.unlocked, ['daisy']);
  assert.equal(rules.currentStreak(s, NOON + 4 * DAY), 0);
  rules.completeTask(s, 't3', NOON + 4 * DAY);
  assert.equal(s.streak.count, 1);
  assert.equal(s.streak.best, 3);
});

test('undo returns the pay and the streak, unless the pay is spent', () => {
  const s = game(['m']);
  rules.completeTask(s, 't0', NOON);
  assert.deepEqual(rules.undoTask(s, 't0'), { ok: true });
  assert.deepEqual([s.coins, s.fish, s.xp, s.totalDone, s.streak.count], [0, 2, 0, 0, 0]);

  rules.completeTask(s, 't0', NOON);
  s.coins = 0;
  assert.deepEqual(rules.undoTask(s, 't0'), { ok: false, reason: 'spent' });
  assert.equal(s.tasks[0].done, true);
});

test('buying checks price, season and ownership', () => {
  const s = game();
  assert.equal(rules.buy(s, 'party', NOON).reason, 'coins');
  s.coins = 200;
  assert.equal(rules.buy(s, 'santa', NOON).reason, 'season');
  assert.equal(rules.buy(s, 'crown', NOON).ok, false);
  assert.equal(rules.buy(s, 'wand', NOON).ok, true);
  assert.equal(rules.buy(s, 'wand', NOON).ok, false);
  assert.equal(s.coins, 160);
  assert.equal(s.toy, 'wand');
});

test('clothes must be owned and toggle on and off', () => {
  const s = game();
  assert.equal(rules.wear(s, 'gray', 'party'), false);
  s.owned.push('party', 'rug');
  assert.equal(rules.wear(s, 'gray', 'rug'), false);
  rules.wear(s, 'gray', 'party');
  assert.equal(s.cats.gray.wear.hat, 'party');
  rules.wear(s, 'gray', 'party');
  assert.equal(s.cats.gray.wear.hat, null);
});

test('meters drop over time but never below the floor', () => {
  const s = game();
  assert.equal(rules.needNow(s.belly, NOON + 2 * 3600000), 56);
  assert.equal(rules.needNow(s.belly, NOON + 30 * DAY), rules.NEED_FLOOR);
});

test('a new day clears finished tasks and the coin count', () => {
  const s = game(['s', 's']);
  rules.completeTask(s, 't0', NOON);
  assert.equal(rules.rollDay(s, NOON), false);
  assert.equal(rules.rollDay(s, NOON + DAY), true);
  assert.deepEqual(s.tasks.map((t) => t.id), ['t1']);
  assert.equal(s.day.coins, 0);
});

test('broken saves are repaired', () => {
  for (const junk of [null, 'text', 7, [], {}]) assert.equal(sanitize(junk, NOON).v, 1);
  const s = sanitize(
    {
      coins: -5,
      fish: 'many',
      owned: ['party', 'nonsense', 'toString'],
      toy: 'party',
      cats: { gray: { name: '  ', wear: { hat: 'crown' } }, orange: { name: 'x'.repeat(40) } },
      day: { date: rules.dayKey(NOON) },
      tasks: [null, { text: 'ok', size: 's' }, { text: 'bad size', size: 'toString' }, { size: 'm' }],
    },
    NOON,
  );
  assert.deepEqual([s.coins, s.fish, s.toy], [0, 0, 'yarn']);
  assert.deepEqual(s.owned, ['yarn', 'party']);
  assert.equal(s.cats.gray.name, 'Oatmeal');
  assert.equal(s.cats.gray.wear.hat, null);
  assert.equal(s.cats.orange.name.length, 16);
  assert.deepEqual(s.tasks.map((t) => t.text), ['ok']);
});

test('save codes round-trip and reject damage', () => {
  const s = game(['m']);
  s.tasks[0].text = 'Café 🐈 “quotes”';
  assert.deepEqual(decodeSave(encodeSave(s)), s);
  assert.equal(decodeSave(encodeSave(s).slice(0, 40)), null);
  assert.equal(decodeSave('not a code'), null);
});

test('save codes from the first, single-file version still load', () => {
  // Made with that version's own encoder.
  const code = 'eyJ2IjoxLCJyZXYiOjAsImNvaW5zIjo0MiwiZmlzaCI6MiwieHAiOjAsInRvdGFsRG9uZSI6MCwibWF4TGV2ZWwiOjEsImxhc3RQbGF5IjowLCJsYXN0UGV0IjowLCJvd25lZCI6WyJ5YXJuIiwicGFydHkiXSwiaGlkZGVuIjpbXSwidG95IjoieWFybiIsImNhdHMiOnsiZ3JheSI6eyJuYW1lIjoiTcO8c2xpIiwid2VhciI6eyJoYXQiOiJwYXJ0eSIsIm5lY2siOm51bGwsImZhY2UiOm51bGx9fSwib3JhbmdlIjp7Im5hbWUiOiJDaGVlc2VwdWZmIiwid2VhciI6eyJoYXQiOm51bGwsIm5lY2siOm51bGwsImZhY2UiOm51bGx9fX0sImJlbGx5Ijp7InYiOjYyLCJ0IjoxNzgxMDQ5NjAwMDAwfSwicGxheSI6eyJ2Ijo2MiwidCI6MTc4MTA0OTYwMDAwMH0sImRheSI6eyJkYXRlIjoiMjAyNi0wNi0wOSIsImNvaW5zIjowLCJkb25lIjowfSwic3RyZWFrIjp7ImNvdW50IjowLCJsYXN0IjpudWxsLCJiZXN0IjowLCJwcmV2IjpudWxsfSwidGFza3MiOlt7ImlkIjoibTFscXJrZjQiLCJ0ZXh0Ijoiw4FndWEg8J+QnyIsInNpemUiOiJzIiwiZG9uZSI6ZmFsc2UsImRvbmVBdCI6bnVsbCwicGFpZCI6bnVsbCwiZXhhbXBsZSI6ZmFsc2V9XX0=';
  const s = sanitize(decodeSave(code), NOON);
  assert.equal(s.coins, 42);
  assert.equal(s.cats.gray.name, 'Müsli');
  assert.equal(s.cats.gray.wear.hat, 'party');
  assert.equal(s.tasks[0].text, 'Água 🐟');
});

test('unfinished example tasks from older saves are dropped', () => {
  assert.deepEqual(rules.newState(NOON).tasks, []);
  const s = sanitize(
    {
      day: { date: rules.dayKey(NOON) },
      tasks: [
        { text: 'example', size: 's', example: true },
        { text: 'finished example', size: 's', example: true, done: true, doneAt: NOON },
        { text: 'mine', size: 's', example: false },
      ],
    },
    NOON,
  );
  assert.deepEqual(s.tasks.map((t) => t.text), ['finished example', 'mine']);
});
