import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newsWindow, todayInTaipei } from '../src/window.mjs';

test('daily window = previous day 18:00 → target day 08:00 (Asia/Taipei)', () => {
  const w = newsWindow('2026-12-12');
  assert.equal(w.start.toISOString(), '2026-12-11T10:00:00.000Z'); // 12/11 18:00 +08
  assert.equal(w.end.toISOString(), '2026-12-12T00:00:00.000Z');   // 12/12 08:00 +08
  assert.equal(w.label, '2026-12-11 18:00 → 2026-12-12 08:00');
});

test('window crosses month and year boundaries', () => {
  const w = newsWindow('2027-01-01');
  assert.equal(w.start.toISOString(), '2026-12-31T10:00:00.000Z');
});

test('monday-from-friday mode: Monday window starts Friday 18:00', () => {
  // 2026-12-14 is a Monday
  const w = newsWindow('2026-12-14', { weekendMode: 'monday-from-friday' });
  assert.equal(w.start.toISOString(), '2026-12-11T10:00:00.000Z');
  assert.equal(w.end.toISOString(), '2026-12-14T00:00:00.000Z');
});

test('monday-from-friday mode does not change other weekdays', () => {
  const w = newsWindow('2026-12-15', { weekendMode: 'monday-from-friday' });
  assert.equal(w.start.toISOString(), '2026-12-14T10:00:00.000Z');
});

test('rejects malformed dates and unknown modes', () => {
  assert.throws(() => newsWindow('2026/12/12'));
  assert.throws(() => newsWindow('2026-12-12', { weekendMode: 'nope' }));
});

test('todayInTaipei uses UTC+8 calendar date', () => {
  assert.equal(todayInTaipei(new Date('2026-12-11T17:30:00Z')), '2026-12-12');
  assert.equal(todayInTaipei(new Date('2026-12-11T15:59:59Z')), '2026-12-11');
});
