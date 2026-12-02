import test from 'node:test';
import assert from 'node:assert/strict';
import { availableShifts, bookingBlock, dayKey, durationLabel, groupShifts, overlaps, parseShift, parseShifts } from '../src/domain/shifts.ts';

const now = new Date(2030, 4, 10, 8).getTime();
const shift = (id, hour, end, extra = {}) => ({ id, area: 'Helsinki', booked: false, startTime: now + hour * 3600000, endTime: now + end * 3600000, ...extra });

test('overlap checks include other cities and containment, but allow adjacent shifts', () => {
  const booked = shift('a', 2, 4, { booked: true, area: 'Turku' });
  assert.equal(bookingBlock(shift('b', 3, 5), [booked], now), 'Overlaps a booked shift');
  assert.equal(bookingBlock(shift('b', 1, 5), [booked], now), 'Overlaps a booked shift');
  assert.equal(bookingBlock(shift('b', 4, 5), [booked], now), null);
  assert.equal(bookingBlock(shift('b', 1, 2), [booked], now), null);
  assert.equal(overlaps(booked, shift('c', 2, 4)), true);
});

test('expired and started shifts disable all actions as required by the visual specification', () => {
  assert.equal(bookingBlock(shift('a', -2, -1), [], now), 'Finished');
  assert.equal(bookingBlock(shift('a', -1, 1), [], now), 'Already started');
  assert.equal(bookingBlock(shift('a', 0, 1), [], now), 'Already started');
  assert.equal(bookingBlock(shift('a', -2, -1, { booked: true }), [], now), 'Finished');
  assert.equal(bookingBlock(shift('a', -1, 1, { booked: true }), [], now), 'Already started');
  assert.equal(bookingBlock(shift('a', 1, 2, { booked: true }), [], now), null);
});

test('available view hides finished shifts but retains ongoing disabled rows and future booked rows', () => {
  const shifts = [shift('old', -2, -1), shift('ongoing', -1, 1), shift('future', 1, 2, { booked: true })];
  assert.deepEqual(availableShifts(shifts, now).map(s => s.id), ['ongoing', 'future']);
});

test('groups sort chronologically without mutating input, using local dates across midnight and year boundaries', () => {
  const late = new Date(2030, 11, 31, 23, 30).getTime();
  const early = new Date(2031, 0, 1, 0, 30).getTime();
  const list = [shift('b', 1, 2, { startTime: early, endTime: early + 3600000 }), shift('a', 1, 2, { startTime: late, endTime: late + 3600000 })];
  const sections = groupShifts(list, late);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].key, '2030-12-31');
  assert.match(sections[0].title, /^Today/);
  assert.match(sections[1].title, /^Tomorrow/);
  assert.equal(list[0].id, 'b');
  assert.equal(dayKey(late), '2030-12-31');
});

test('duration summaries retain half hours', () => {
  assert.equal(durationLabel(90 * 60000), '1h 30m');
  assert.equal(durationLabel(120 * 60000), '2h');
  assert.equal(durationLabel(30 * 60000), '30m');
  assert.equal(durationLabel(0), '0h');
});

test('malformed API data and duplicate IDs fail explicitly', () => {
  const valid = shift('a', 1, 2);
  assert.deepEqual(parseShift(valid), valid);
  for (const value of [null, {}, { ...valid, booked: 'yes' }, { ...valid, startTime: NaN }, { ...valid, endTime: valid.startTime }, { ...valid, endTime: 9e15 }]) assert.throws(() => parseShift(value));
  assert.throws(() => parseShifts({ shifts: [] }));
  assert.throws(() => parseShifts([valid, valid]));
});
