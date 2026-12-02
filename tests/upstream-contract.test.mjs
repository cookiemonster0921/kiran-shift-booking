// Exercise the actual provided handlers without installing their legacy Hapi /
// Babel dependencies, then compare observable responses to the portable runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { testTransport } from './transport.mjs';

const now = 1_900_000_000_000;
const shifts = [
  { id: 'a', area: 'Helsinki', booked: false, startTime: now + 1000, endTime: now + 3000 },
  { id: 'b', area: 'Turku', booked: false, startTime: now + 2000, endTime: now + 4000 },
  { id: 'old', area: 'Turku', booked: false, startTime: now - 4000, endTime: now - 2000 },
  { id: 'running', area: 'Turku', booked: false, startTime: now - 1000, endTime: now + 2000 },
];

function upstreamRoutes() {
  const source = readFileSync(new URL('../reference/upstream/api/shifts-mock-api/index.js', import.meta.url), 'utf8');
  const dbSource = readFileSync(new URL('../reference/upstream/api/shifts-mock-api/db.js', import.meta.url), 'utf8');
  const error = status => message => Object.assign(new Error(message), { status });
  const validator = { required() { return this; } };
  const context = {
    Date: { now: () => now },
    mockShifts: structuredClone(shifts),
    delay: async () => {},
    Joi: { string: () => validator, required: () => validator },
    Boom: { badRequest: error(400), notFound: error(404) },
  };
  return runInNewContext(dbSource.replace(/export \{ createMockDb \};/, '') + '\n' + source.replace(/^import .*;\s*$/gm, '').replace('export { plugin };', 'routes;'), context);
}

test('portable API matches the provided upstream handlers for success, validation and conflicts', async t => {
  const routes = upstreamRoutes();
  const { url, fetcher } = await testTransport(t, { shifts, clock: () => now, latency: 0 });
  const root = `${url}/shifts`;
  const operations = [
    ['GET', '/', null], ['GET', '/{id}', 'a'], ['POST', '/{id}/book', 'a'],
    ['POST', '/{id}/book', 'a'], ['POST', '/{id}/book', 'b'],
    ['POST', '/{id}/cancel', 'a'], ['POST', '/{id}/cancel', 'a'],
    ['POST', '/{id}/book', 'old'], ['POST', '/{id}/book', 'running'],
    ['POST', '/{id}/book', 'missing'], ['GET', '/{id}', 'missing'], ['GET', '/', null],
  ];
  for (const [method, path, id] of operations) {
    const route = routes.find(r => r.method === method && r.path === path);
    let expected, status = 200;
    try { expected = JSON.parse(JSON.stringify(await route.handler({ params: { id } }))); }
    catch (error) { status = error.status; expected = { message: error.message }; }
    const response = await fetcher(root + (path === '/' ? '' : path.replace('{id}', id)), { method });
    const actual = await response.json();
    assert.equal(response.status, status, `${method} ${path} ${id}`);
    if (status === 200) assert.deepEqual(actual, expected);
    else assert.equal(actual.message, expected.message);
  }
});
