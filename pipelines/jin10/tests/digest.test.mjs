import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateDigest, countSentences, findSimplified } from '../src/digest.mjs';

const sample = () => JSON.parse(readFileSync(new URL('../fixtures/sample-digest.json', import.meta.url), 'utf8'));

test('sample digest fixture is valid', () => {
  const r = validateDigest(sample());
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
});

test('countSentences handles Chinese and English terminators, not decimals', () => {
  assert.equal(countSentences('利率不變。市場持平。'), 2);
  assert.equal(countSentences('漲 3.5%，創新高！後市看好？'), 2);
  assert.equal(countSentences('Rates held. Markets calm.'), 2);
  assert.equal(countSentences('沒有句號的一句'), 1);
});

test('findSimplified flags Simplified-only characters', () => {
  assert.deepEqual(findSimplified('美聯儲維持利率'), []);
  assert.ok(findSimplified('美联储维持利率').length > 0);
});

test('rejects more than 20 items', () => {
  const d = sample();
  const base = d.items[0];
  d.items = Array.from({ length: 21 }, (_, i) => ({ ...base, rank: i + 1 }));
  assert.match(validateDigest(d).errors.join('\n'), /最多 20 則/);
});

test('rejects summaries that are not 2–3 sentences', () => {
  const d = sample();
  d.items[0].summary = '只有一句。';
  d.items[1].summary = '一。二。三。四。';
  const errs = validateDigest(d).errors.join('\n');
  assert.match(errs, /#1 .*2–3 句/);
  assert.match(errs, /#2 .*2–3 句/);
});

test('rejects Simplified Chinese, out-of-window time, bad ranks, missing fields', () => {
  const d = sample();
  d.items[0].title = '美联储';
  d.items[1].time = '2026-12-12T09:00:00+08:00';
  d.items[2].rank = 1;
  delete d.items[0].category;
  const errs = validateDigest(d).errors.join('\n');
  assert.match(errs, /簡體/);
  assert.match(errs, /不在時間範圍/);
  assert.match(errs, /rank/);
  assert.match(errs, /category/);
});
