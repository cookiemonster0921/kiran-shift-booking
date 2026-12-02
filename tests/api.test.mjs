import test from 'node:test';
import assert from 'node:assert/strict';
import { createShiftApi, ApiError } from '../src/api/client.ts';
import { ShiftStore } from '../src/state/ShiftStore.ts';
import { createFixtures } from '../scripts/mock-api.mjs';
import { testTransport } from './transport.mjs';

const now = 1_900_000_000_000;
const fixtures = () => [
  { id: 'a', area: 'Helsinki', booked: false, startTime: now + 1000, endTime: now + 3000 },
  { id: 'b', area: 'Turku', booked: false, startTime: now + 2000, endTime: now + 4000 },
  { id: 'c', area: 'Tampere', booked: false, startTime: now + 3000, endTime: now + 5000 },
  { id: 'old', area: 'Tampere', booked: false, startTime: now - 3000, endTime: now - 1000 },
  { id: 'running', area: 'Helsinki', booked: false, startTime: now - 1000, endTime: now + 5000 },
];
async function serverFor(t, options = {}) {
  return testTransport(t, { shifts: fixtures(), clock: () => now, latency: 0, ...options });
}

test('API integration: list, single shift, booking, cross-city conflict, adjacency and cancellation', async t => {
  const { url, fetcher } = await serverFor(t);
  const api = createShiftApi(url, fetcher);
  assert.equal((await api.list()).length, 5);
  assert.equal((await (await fetcher(`${url}/shifts/a`)).json()).id, 'a');
  assert.equal((await api.update('a', 'book')).booked, true);
  await assert.rejects(api.update('a', 'book'), /already booked/);
  await assert.rejects(api.update('b', 'book'), /overlapping/);
  assert.equal((await api.update('c', 'book')).booked, true);
  assert.equal((await api.update('a', 'cancel')).booked, false);
  await assert.rejects(api.update('a', 'cancel'), /not booked/);
  await assert.rejects(api.update('old', 'book'), /finished/);
  await assert.rejects(api.update('running', 'book'), /started/);
  await assert.rejects(api.update('missing', 'book'), error => error instanceof ApiError && error.status === 404);
  assert.equal((await api.list()).filter(s => s.booked).length, 1);
});

test('API integration: store and server converge across booking, refresh and cancellation', async t => {
  const { url, fetcher } = await serverFor(t);
  const api = createShiftApi(url, fetcher);
  const store = new ShiftStore(api, () => now);
  await store.refresh(); await store.update('a'); await store.refresh();
  assert.equal(store.getSnapshot().shifts.find(s => s.id === 'a').booked, true);
  await store.update('a');
  assert.equal((await api.list()).find(s => s.id === 'a').booked, false);
});

test('simultaneous overlapping POSTs cannot both succeed', async t => {
  const { url, fetcher } = await serverFor(t, { latency: 20 });
  const results = await Promise.all(['a', 'b'].map(id => fetcher(`${url}/shifts/${id}/book`, { method: 'POST' })));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
});

test('mock server supports browser CORS and rejects unknown routes', async t => {
  const { url, fetcher } = await serverFor(t);
  const preflight = await fetcher(`${url}/shifts/a/book`, { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal((await fetcher(`${url}/unknown`)).status, 404);
});

test('client handles non-JSON, malformed data and network errors without leaking low-level exceptions', async () => {
  const invalidJson = createShiftApi('http://example.test', async () => new Response('<html>error</html>', { status: 502 }));
  await assert.rejects(invalidJson.list(), /unreadable/);
  const invalidData = createShiftApi('http://example.test', async () => Response.json([{ id: 'bad' }]));
  await assert.rejects(invalidData.list(), /invalid shift/);
  const offline = createShiftApi('http://example.test', async () => { throw TypeError('network'); });
  await assert.rejects(offline.list(), /Could not reach/);
});

test('client aborts requests that exceed the timeout', async () => {
  let wasAborted = false;
  const api = createShiftApi('http://example.test', (_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => { wasAborted = true; reject(Error('abort')); });
  }), 10);
  await assert.rejects(api.list(), /too long/);
  assert.equal(wasAborted, true);
});

test('client encodes IDs and uses the documented methods and paths', async () => {
  const requests = [];
  const api = createShiftApi('http://example.test/', async (url, options) => {
    requests.push([url, options.method]); return Response.json({ ...fixtures()[0], id: 'a/b', booked: true });
  });
  await api.update('a/b', 'book');
  assert.deepEqual(requests, [['http://example.test/shifts/a%2Fb/book', 'POST']]);
});

test('all 34 supplied fixtures are retained with relative dates and half-hour durations', () => {
  const shifts = createFixtures(now);
  assert.equal(shifts.length, 34);
  assert.equal(new Set(shifts.map(s => s.id)).size, 34);
  assert.deepEqual([...new Set(shifts.map(s => s.area))].sort(), ['Helsinki', 'Tampere', 'Turku']);
  assert.equal(shifts.every(s => !s.booked && s.endTime > s.startTime), true);
  assert.equal(shifts.some(s => (s.endTime - s.startTime) % 3600000 !== 0), true);
});
