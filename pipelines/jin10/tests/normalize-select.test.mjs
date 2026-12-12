import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFlash } from '../src/normalize.mjs';
import { selectCandidates } from '../src/select.mjs';
import { newsWindow } from '../src/window.mjs';

test('normalizeFlash: extracts 【title】, strips HTML, converts time to +08:00 ISO', () => {
  const n = normalizeFlash({
    id: '20261211190500001', time: '2026-12-11 19:05:00', type: 0, important: 1,
    data: { content: '<b>【央行決議】</b>維持利率不變<br/>聲明偏鷹', link: 'https://example.test/a' },
  });
  assert.deepEqual(n, {
    id: '20261211190500001',
    time: '2026-12-11T19:05:00+08:00',
    important: true,
    title: '央行決議',
    content: '維持利率不變 聲明偏鷹',
    url: 'https://example.test/a',
  });
});

test('normalizeFlash: no 【】 → title is first 40 chars of content; type 1 is skipped', () => {
  const n = normalizeFlash({ id: 'x', time: '2026-12-11 20:00:00', important: 0, data: { content: '純文字快訊' } });
  assert.equal(n.title, '純文字快訊');
  assert.equal(n.important, false);
  assert.equal(normalizeFlash({ id: 'y', time: '2026-12-11 20:00:00', type: 1, data: { content: 'ad' } }), null);
});

test('normalizeFlash: empty content or bad time → null', () => {
  assert.equal(normalizeFlash({ id: 'a', time: '2026-12-11 20:00:00', data: { content: '  ' } }), null);
  assert.equal(normalizeFlash({ id: 'b', time: 'yesterday', data: { content: 'x' } }), null);
});

const item = (id, time, important, content) => ({ id, time, important, title: content, content, url: '' });

test('selectCandidates: keeps [start, end), dedupes, important first then newest', () => {
  const w = newsWindow('2026-12-12');
  const items = [
    item('1', '2026-12-11T17:59:59+08:00', true, '太早'),
    item('2', '2026-12-11T18:00:00+08:00', false, '邊界起點'),
    item('3', '2026-12-12T07:59:00+08:00', false, '最新普通'),
    item('4', '2026-12-12T08:00:00+08:00', true, '邊界終點（排除）'),
    item('5', '2026-12-11T22:00:00+08:00', true, '重要'),
    item('5', '2026-12-11T22:00:00+08:00', true, '重要'),          // same id
    item('6', '2026-12-11T22:01:00+08:00', false, '重要'),         // same content
  ];
  const out = selectCandidates(items, w);
  assert.deepEqual(out.map((x) => x.id), ['5', '3', '2']);
});

test('selectCandidates: honours limit', () => {
  const w = newsWindow('2026-12-12');
  const items = Array.from({ length: 10 }, (_, i) =>
    item(String(i), `2026-12-11T2${i % 4}:00:00+08:00`, false, `快訊${i}`));
  assert.equal(selectCandidates(items, w, { limit: 3 }).length, 3);
});
