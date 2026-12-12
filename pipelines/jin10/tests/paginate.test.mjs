import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectWindow } from '../src/sources/paginate.mjs';
import { newsWindow } from '../src/window.mjs';

const w = newsWindow('2026-12-12');
const it = (id, time) => ({ id, time });

test('collectWindow pages backwards until an item older than window start', async () => {
  const pages = {
    start: { items: [it('a', '2026-12-12T08:30:00+08:00'), it('b', '2026-12-12T07:00:00+08:00')], nextCursor: 'p2', hasMore: true },
    p2: { items: [it('c', '2026-12-11T23:00:00+08:00'), it('d', '2026-12-11T17:00:00+08:00')], nextCursor: 'p3', hasMore: true },
    p3: { items: [it('e', '2026-12-11T10:00:00+08:00')], nextCursor: null, hasMore: false },
  };
  const calls = [];
  const fetchPage = async (cursor) => { calls.push(cursor ?? 'start'); return pages[cursor ?? 'start']; };
  const res = await collectWindow(w, fetchPage);
  assert.deepEqual(calls, ['start', 'p2']);            // p3 never requested
  assert.deepEqual(res.items.map((x) => x.id), ['b', 'c']); // only in-window items
  assert.equal(res.pages, 2);
  assert.equal(res.truncated, false);
});

test('collectWindow stops when hasMore is false', async () => {
  const fetchPage = async () => ({ items: [it('a', '2026-12-11T20:00:00+08:00')], nextCursor: 'x', hasMore: false });
  const res = await collectWindow(w, fetchPage);
  assert.equal(res.pages, 1);
  assert.equal(res.truncated, false);
});

test('collectWindow guards against endless paging and reports truncation', async () => {
  let n = 0;
  const fetchPage = async () => ({ items: [it(String(n++), '2026-12-11T20:00:00+08:00')], nextCursor: 'more', hasMore: true });
  const res = await collectWindow(w, fetchPage, { maxPages: 5 });
  assert.equal(res.pages, 5);
  assert.equal(res.truncated, true);
});
