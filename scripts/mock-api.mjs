// Portable Node runner for the supplied mock API. No third-party dependencies.
// The fixtures are transcribed from reference/upstream/api/shifts-mock-api/mockShifts.js.
// See reference/README.md for provenance and differences from the legacy Hapi runner.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const fixtures = JSON.parse(readFileSync(new URL('../reference/fixtures.json', import.meta.url), 'utf8'));

export function createFixtures(now = Date.now()) {
  return fixtures.map(({ area, day, start, end }) => {
    const a = new Date(now), b = new Date(now);
    a.setDate(a.getDate() + day); a.setHours(start[0], start[1], 0, 0);
    b.setDate(b.getDate() + day); b.setHours(end[0], end[1], 0, 0);
    return { id: randomUUID(), area, booked: false, startTime: a.getTime(), endTime: b.getTime() };
  });
}

export function createMockHandler({ shifts = createFixtures(), clock = Date.now, latency = 300 } = {}) {
  const state = shifts.map(s => ({ ...s }));
  return async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const send = async (status, body) => {
      // Snapshot the response before artificial latency, as a real response would.
      const json = JSON.stringify(body);
      if (latency) await new Promise(resolve => setTimeout(resolve, latency));
      if (!res.destroyed) { res.writeHead(status); res.end(json); }
    };
    const fail = (status, message) => send(status, { statusCode: status, error: status === 404 ? 'Not Found' : 'Bad Request', message });
    const path = new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '');
    if (path === '/shifts' && req.method === 'GET') { await send(200, state); return; }
    const match = path.match(/^\/shifts\/([^/]+)(?:\/(book|cancel))?$/);
    if (!match) { await fail(404, 'Route not found'); return; }
    let id;
    try { id = decodeURIComponent(match[1]); } catch { await fail(400, 'Invalid shift ID'); return; }
    const action = match[2];
    const shift = state.find(s => s.id === id);
    if (!shift) { await fail(404, `Shift not found with id ${id}`); return; }
    if (req.method === 'GET' && !action) { await send(200, shift); return; }
    if (req.method !== 'POST' || !action) { await fail(404, 'Route not found'); return; }
    if (action === 'cancel') {
      if (!shift.booked) { await fail(400, 'Cannot cancel shift that is not booked'); return; }
      shift.booked = false;
    } else {
      if (shift.booked) { await fail(400, `Shift ${id} is already booked`); return; }
      if (clock() >= shift.endTime) { await fail(400, 'Shift is already finished'); return; }
      if (clock() > shift.startTime) { await fail(400, 'Shift has already started'); return; }
      if (state.some(s => s.booked && s.startTime < shift.endTime && s.endTime > shift.startTime)) {
        await fail(400, 'Cannot book an overlapping shift'); return;
      }
      // Validation and commit are synchronous; simultaneous requests cannot
      // both reserve overlapping shifts before the response delay.
      shift.booked = true;
    }
    await send(200, shift);
  };
}

export function createMockServer(options = {}) {
  return createServer(createMockHandler(options));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '127.0.0.1';
  const server = createMockServer();
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(port, host, () => console.info(`Shift API listening on http://${host}:${port}. State resets when this process restarts.`));
}
