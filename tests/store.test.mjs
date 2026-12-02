import test from 'node:test';
import assert from 'node:assert/strict';
import { ShiftStore } from '../src/state/ShiftStore.ts';

const now = 1_900_000_000_000;
const a = { id: 'a', area: 'Helsinki', booked: false, startTime: now + 1000, endTime: now + 3000 };
const b = { ...a, id: 'b', area: 'Turku' };
function deferred() { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }

test('booking and cancellation update shared state only after server confirmation', async () => {
  const post = deferred();
  const calls = [];
  const store = new ShiftStore({ list: async () => [a], update: async (...args) => { calls.push(args); return post.promise; } }, () => now);
  await store.refresh();
  const pending = store.update('a');
  assert.equal(store.getSnapshot().pendingId, 'a');
  assert.equal(store.getSnapshot().shifts[0].booked, false);
  post.resolve({ ...a, booked: true });
  await pending;
  assert.equal(store.getSnapshot().shifts[0].booked, true);
  assert.deepEqual(calls, [['a', 'book']]);
  assert.match(store.getSnapshot().notice, /Shift booked/);
  const cancelled = new ShiftStore({ list: async () => [{ ...a, booked: true }], update: async (id, action) => { assert.equal(action, 'cancel'); return a; } }, () => now);
  await cancelled.refresh(); await cancelled.update('a');
  assert.equal(cancelled.getSnapshot().shifts[0].booked, false);
});

test('rapid taps and different overlapping rows cannot issue concurrent POSTs', async () => {
  const post = deferred(); let calls = 0;
  const store = new ShiftStore({ list: async () => [a, b], update: async () => { calls++; return post.promise; } }, () => now);
  await store.refresh();
  const first = store.update('a');
  await store.update('a'); await store.update('b'); await store.refresh();
  assert.equal(calls, 1);
  post.resolve({ ...a, booked: true }); await first;
  await store.update('b');
  assert.equal(calls, 1);
  assert.match(store.getSnapshot().error, /Overlaps/);
});

test('refresh cannot overwrite a booking because writes wait until refresh completes', async () => {
  const list = deferred(); let writes = 0;
  const store = new ShiftStore({ list: () => list.promise, update: async () => { writes++; return a; } });
  const pending = store.refresh();
  await store.update('a'); assert.equal(writes, 0);
  list.resolve([a]); await pending;
  assert.equal(store.getSnapshot().refreshing, false);
});

test('server conflict refreshes data and unlocks controls', async () => {
  let calls = 0;
  const store = new ShiftStore({ list: async () => ++calls === 1 ? [a, b] : [a, { ...b, booked: true }], update: async () => { throw Error('Cannot book an overlapping shift'); } }, () => now);
  await store.refresh(); await store.update('a');
  assert.equal(store.getSnapshot().shifts[1].booked, true);
  assert.equal(store.getSnapshot().pendingId, null);
  assert.match(store.getSnapshot().error, /schedule has been refreshed/);
});

test('timeout after a server commit reconciles the confirmed booking without retrying the POST', async () => {
  let lists = 0, writes = 0;
  const store = new ShiftStore({ list: async () => [{ ...a, booked: ++lists > 1 }], update: async () => { writes++; throw Error('Timed out'); } }, () => now);
  await store.refresh(); await store.update('a');
  assert.equal(store.getSnapshot().shifts[0].booked, true);
  assert.equal(writes, 1);
});

test('unrecoverable network failures require refresh before another mutation', async () => {
  let lists = 0, writes = 0;
  const store = new ShiftStore({ list: async () => { if (++lists > 1) throw Error('Offline'); return [a]; }, update: async () => { writes++; throw Error('Offline'); } }, () => now);
  await store.refresh(); await store.update('a'); await store.update('a');
  assert.equal(writes, 1);
  assert.equal(store.getSnapshot().loaded, false);
  assert.equal(store.getSnapshot().pendingId, null);
});

test('invalid mutation response never becomes a successful booking', async () => {
  const store = new ShiftStore({ list: async () => [a], update: async () => ({ ...a, id: 'unexpected', booked: true }) }, () => now);
  await store.refresh(); await store.update('a');
  assert.equal(store.getSnapshot().shifts[0].booked, false);
  assert.match(store.getSnapshot().error, /did not confirm/);
});

test('initial load failure supports retry and subscriptions can be removed', async () => {
  let calls = 0, notifications = 0;
  const store = new ShiftStore({ list: async () => { if (++calls === 1) throw Error('Offline'); return [a]; }, update: async () => a });
  const unsubscribe = store.subscribe(() => { notifications++; });
  await store.refresh(); assert.equal(store.getSnapshot().loaded, false);
  await store.refresh(); assert.equal(store.getSnapshot().loaded, true);
  unsubscribe(); const count = notifications; store.dismiss();
  assert.equal(notifications, count);
});
