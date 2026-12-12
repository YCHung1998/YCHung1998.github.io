#!/usr/bin/env node
// 每日健康檢查 → site/data/status.json。有問題時結束碼為 3，workflow 依此開 issue（仍會照常寫檔、部署）。
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { computeStatus } from './lib/health.mjs';

// PORTAL_ROOT 只給測試用（在暫存資料夾跑）；平常就是 repo 根目錄。
const root = process.env.PORTAL_ROOT ?? new URL('..', import.meta.url).pathname;
const read = (p, fallback) => (existsSync(root + p) ? JSON.parse(readFileSync(root + p, 'utf8')) : fallback);

// 金十管線還沒接通前 site/data/news/ 不存在（git 不追蹤空資料夾），視為沒有摘要。
const newsDir = `${root}site/data/news`;
const digests = (existsSync(newsDir) ? readdirSync(newsDir) : []).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const latest = digests.length ? read(`site/data/news/${digests.at(-1)}`) : null;

const status = computeStatus({
  now: new Date(),
  sources: read('site/data/sources.json'),
  latestDigest: latest && { date: latest.date, generatedAt: latest.generatedAt },
  games: read('site/data/games.json', {}),
  repos: read('site/data/repos.json', { unclassified: [] }),
});
writeFileSync(`${root}site/data/status.json`, JSON.stringify(status, null, 2) + '\n');
for (const s of status.sources) console.log(`${s.state.padEnd(7)} ${s.label}  ${s.note}`);
if (status.problems.length) {
  console.error(`\n${status.problems.length} 個問題：\n- ${status.problems.join('\n- ')}`);
  process.exitCode = 3;
}
