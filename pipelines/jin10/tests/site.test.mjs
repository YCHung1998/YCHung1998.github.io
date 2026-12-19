import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeSiteFiles } from '../src/sinks/site.mjs';

const sample = () => JSON.parse(readFileSync(new URL('../fixtures/sample-digest.json', import.meta.url), 'utf8'));

test('writeSiteFiles writes data/news/<date>.json and a Zola page under content/archive/news/ pointing at it', () => {
  const root = mkdtempSync(join(tmpdir(), 'portal-site-'));
  try {
    const p = writeSiteFiles(sample(), root);
    assert.equal(p.data, join(root, 'data/news/2026-12-12.json'));
    assert.equal(p.page, join(root, 'content/archive/news/2026-12-12.md'));
    assert.equal(JSON.parse(readFileSync(p.data, 'utf8')).items.length, 3);
    const md = readFileSync(p.page, 'utf8');
    assert.match(md, /^\+\+\+\n/);
    assert.match(md, /title = "每日財經快訊 2026-12-12"/);
    assert.match(md, /date = 2026-12-12\n/);
    assert.match(md, /template = "news-page.html"/);
    assert.match(md, /digest = "data\/news\/2026-12-12.json"/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('writeSiteFiles is idempotent (re-publishing the same day overwrites)', () => {
  const root = mkdtempSync(join(tmpdir(), 'portal-site-'));
  try {
    writeSiteFiles(sample(), root);
    const d = sample();
    d.items = d.items.slice(0, 1);
    const p = writeSiteFiles(d, root);
    assert.equal(JSON.parse(readFileSync(p.data, 'utf8')).items.length, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
