import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeDigestFiles, renderMarkdown } from '../src/sinks/file.mjs';
import { toNotionPage } from '../src/sinks/notion.mjs';

const root = new URL('..', import.meta.url).pathname;
const sample = () => JSON.parse(readFileSync(join(root, 'fixtures/sample-digest.json'), 'utf8'));

test('renderMarkdown lists every item with rank, title, time and summary', () => {
  const d = sample();
  const md = renderMarkdown(d);
  assert.match(md, /^# 每日財經快訊 Top 3｜2026-12-12/m);
  for (const it of d.items) {
    assert.ok(md.includes(`${it.rank}. ${it.title}`));
    assert.ok(md.includes(it.summary));
  }
});

test('writeDigestFiles writes <date>.json and <date>.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jin10-sink-'));
  try {
    const paths = writeDigestFiles(sample(), dir);
    assert.deepEqual(Object.keys(paths).sort(), ['json', 'md']);
    assert.equal(JSON.parse(readFileSync(paths.json, 'utf8')).date, '2026-12-12');
    assert.ok(existsSync(paths.md));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('toNotionPage builds a Notion API create-page payload (not sent)', () => {
  const p = toNotionPage(sample(), { databaseId: 'DB_ID_PLACEHOLDER' });
  assert.equal(p.parent.database_id, 'DB_ID_PLACEHOLDER');
  assert.equal(p.properties['名稱'].title[0].text.content, '每日財經快訊 2026-12-12');
  assert.equal(p.properties['日期'].date.start, '2026-12-12');
  assert.equal(p.properties['則數'].number, 3);
  // one heading + one paragraph per item
  assert.equal(p.children.length, 3 * 2);
  assert.equal(p.children[0].type, 'heading_3');
});

test('CLI end-to-end with fixture source and file + notion-payload sinks', () => {
  const work = mkdtempSync(join(tmpdir(), 'jin10-cli-'));
  try {
    const run = (...a) => execFileSync(process.execPath, [join(root, 'bin/daily.mjs'), ...a], { encoding: 'utf8' });
    run('candidates', '--date', '2026-12-12', '--source', 'fixture', '--out', work);
    const cand = JSON.parse(readFileSync(join(work, '2026-12-12.candidates.json'), 'utf8'));
    assert.equal(cand.window.label, '2026-12-11 18:00 → 2026-12-12 08:00');
    assert.ok(cand.items.length > 0);
    assert.ok(cand.items.every((x) => x.time >= '2026-12-11T18:00' && x.time < '2026-12-12T08:00'));

    run('publish', '--digest', join(root, 'fixtures/sample-digest.json'), '--out', work);
    assert.ok(existsSync(join(work, '2026-12-12.json')));
    assert.ok(existsSync(join(work, '2026-12-12.md')));
    assert.ok(existsSync(join(work, '2026-12-12.notion-payload.json')));
  } finally { rmSync(work, { recursive: true, force: true }); }
});

test('CLI refuses to publish an invalid digest (non-zero exit)', () => {
  const work = mkdtempSync(join(tmpdir(), 'jin10-cli-'));
  try {
    const bad = { ...sample(), items: [] };
    const badPath = join(work, 'bad.json');
    execFileSync('sh', ['-c', `cat > ${badPath}`], { input: JSON.stringify(bad) });
    assert.throws(() => execFileSync(process.execPath, [join(root, 'bin/daily.mjs'), 'publish', '--digest', badPath, '--out', work], { stdio: 'pipe' }));
    assert.equal(existsSync(join(work, '2026-12-12.md')), false);
  } finally { rmSync(work, { recursive: true, force: true }); }
});

test('CLI jin10-mcp source fails clearly while the token is not set up', () => {
  const work = mkdtempSync(join(tmpdir(), 'jin10-cli-'));
  try {
    let msg = '';
    try {
      execFileSync(process.execPath, [join(root, 'bin/daily.mjs'), 'candidates', '--date', '2026-12-12', '--source', 'jin10-mcp', '--out', work],
        { stdio: 'pipe', encoding: 'utf8', env: { ...process.env, JIN10_BEARER_TOKEN: '' } });
    } catch (e) { msg = String(e.stderr); }
    assert.match(msg, /JIN10_BEARER_TOKEN/);
  } finally { rmSync(work, { recursive: true, force: true }); }
});
