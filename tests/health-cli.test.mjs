// 健康檢查腳本端到端：在暫存資料夾跑真的 scripts/health.mjs（用 PORTAL_ROOT 指定網站根目錄）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = new URL('../scripts/health.mjs', import.meta.url).pathname;

function siteWith(files) {
  const dir = mkdtempSync(join(tmpdir(), 'portal-health-'));
  for (const [p, v] of Object.entries(files)) {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    writeFileSync(join(dir, p), JSON.stringify(v));
  }
  return dir;
}
const run = (dir) => spawnSync(process.execPath, [script], { env: { ...process.env, PORTAL_ROOT: dir + '/' }, encoding: 'utf8' });
const fresh = new Date().toISOString();

test('no site/data/news folder yet (pipeline not connected) → exit 0, status written, news paused', () => {
  const dir = siteWith({
    'site/data/sources.json': { news: { enabled: false, expected: '08:10', graceMinutes: 30 } },
    'site/data/games.json': { fetchedAt: fresh, games: [] },
    'site/data/repos.json': { fetchedAt: fresh, unclassified: [] },
  });
  try {
    const r = run(dir);
    assert.equal(r.status, 0, r.stderr);
    const s = JSON.parse(readFileSync(join(dir, 'site/data/status.json'), 'utf8'));
    assert.equal(s.sources.find((x) => x.key === 'news').state, 'paused');
    assert.deepEqual(s.problems, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a real problem → exit code 3 (the only code the workflow turns into an issue)', () => {
  const dir = siteWith({
    'site/data/sources.json': { news: { enabled: true, expected: '08:10', graceMinutes: 30 } },
    'site/data/games.json': { fetchedAt: fresh, games: [] },
    'site/data/repos.json': { fetchedAt: fresh, unclassified: ['brand-new-repo'] },
  });
  try {
    const r = run(dir);
    assert.equal(r.status, 3, r.stderr);
    assert.ok(JSON.parse(readFileSync(join(dir, 'site/data/status.json'), 'utf8')).problems.length > 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
