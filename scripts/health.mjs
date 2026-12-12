#!/usr/bin/env node
// 每日健康檢查 → data/status.json。有問題時結束碼為 3，workflow 依此開 issue（仍會照常寫檔、部署）。
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { computeStatus } from './lib/health.mjs';

const root = new URL('..', import.meta.url).pathname;
const read = (p, fallback) => (existsSync(root + p) ? JSON.parse(readFileSync(root + p, 'utf8')) : fallback);

const digests = readdirSync(`${root}data/news`).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const latest = digests.length ? read(`data/news/${digests.at(-1)}`) : null;

const status = computeStatus({
  now: new Date(),
  sources: read('data/sources.json'),
  latestDigest: latest && { date: latest.date, generatedAt: latest.generatedAt },
  games: read('data/games.json', {}),
  repos: read('data/repos.json', { unclassified: [] }),
});
writeFileSync(`${root}data/status.json`, JSON.stringify(status, null, 2) + '\n');
for (const s of status.sources) console.log(`${s.state.padEnd(7)} ${s.label}  ${s.note}`);
if (status.problems.length) {
  console.error(`\n${status.problems.length} 個問題：\n- ${status.problems.join('\n- ')}`);
  process.exitCode = 3;
}
