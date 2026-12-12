import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStatus } from '../scripts/lib/health.mjs';

const sources = { news: { enabled: true, expected: '08:10', graceMinutes: 30 } };
const base = (over = {}) => ({
  now: new Date('2026-12-12T01:00:00Z'), // 09:00 Taipei
  sources,
  latestDigest: { date: '2026-12-12', generatedAt: '2026-12-12T00:12:00Z' },
  games: { fetchedAt: '2026-12-12T00:50:00Z' },
  repos: { fetchedAt: '2026-12-12T00:50:00Z', unclassified: [] },
  ...over,
});
const news = (s) => s.sources.find((x) => x.key === 'news');

test('today digest present → ok, delay measured against 08:10', () => {
  const s = computeStatus(base());
  assert.equal(news(s).state, 'ok');
  assert.equal(news(s).delayMinutes, 2);
  assert.deepEqual(s.problems, []);
});

test('after 08:40 with only yesterday → late, and it is a problem', () => {
  const s = computeStatus(base({ latestDigest: { date: '2026-12-11', generatedAt: '2026-12-11T00:11:00Z' } }));
  assert.equal(news(s).state, 'late');
  assert.equal(s.problems.length, 1);
});

test('before 08:40 yesterday is still fine (today not due yet)', () => {
  const s = computeStatus(base({
    now: new Date('2026-12-12T00:20:00Z'), // 08:20 Taipei, inside grace
    latestDigest: { date: '2026-12-11', generatedAt: '2026-12-11T00:11:00Z' },
  }));
  assert.equal(news(s).state, 'ok');
});

test('no digest at all → missing', () => {
  assert.equal(news(computeStatus(base({ latestDigest: null }))).state, 'missing');
});

test('disabled source → paused, never a problem', () => {
  const s = computeStatus(base({ sources: { news: { ...sources.news, enabled: false } }, latestDigest: null }));
  assert.equal(news(s).state, 'paused');
  assert.deepEqual(s.problems, []);
});

test('unclassified repos → warn with names; stale sync (>2 days) → late', () => {
  const s = computeStatus(base({
    repos: { fetchedAt: '2026-12-12T00:50:00Z', unclassified: ['a', 'b'] },
    games: { fetchedAt: '2026-12-09T00:00:00Z' },
  }));
  const repos = s.sources.find((x) => x.key === 'repos');
  assert.equal(repos.state, 'warn');
  assert.match(repos.note, /2 個新 repo 尚未分類：a、b/);
  assert.equal(s.sources.find((x) => x.key === 'games').state, 'late');
  assert.equal(s.problems.length, 2);
});
