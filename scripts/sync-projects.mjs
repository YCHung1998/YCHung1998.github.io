#!/usr/bin/env node
// 同步專案頁資料：GitHub 公開 repo → site/data/repos.json；game-portal 的 games.json → site/data/games.json。
// 有 GITHUB_TOKEN 就帶上（Actions 內建），沒有也能跑（未驗證身分每小時 60 次，夠用）。
import { readFileSync, writeFileSync } from 'node:fs';
import { classifyRepos } from './lib/classify.mjs';

const root = new URL('..', import.meta.url).pathname;
const cfg = JSON.parse(readFileSync(`${root}site/data/projects.json`, 'utf8'));
const headers = { accept: 'application/vnd.github+json', 'user-agent': 'portal-sync' };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GET ${url} → HTTP ${res.status}`);
  return res.json();
}

const fetchedAt = new Date().toISOString();
const raw = await getJson(`https://api.github.com/users/${cfg.owner}/repos?type=owner&per_page=100&sort=pushed`);
const repos = raw.map((r) => ({
  name: r.name,
  description: r.description ?? '',
  url: r.html_url,
  homepage: r.homepage || (r.has_pages ? `${cfg.pagesBase}${r.name}/` : ''),
  language: r.language ?? '',
  pushedAt: r.pushed_at,
  fork: r.fork,
}));
const games = await getJson(cfg.gamesJson);
// game-portal 有些縮圖不存在（線上 404）：同步時逐張確認，不存在就清掉，模板改顯示預留圖塊
await Promise.all(games.map(async (g) => {
  if (!g.thumbnail) return;
  const res = await fetch(`${cfg.gamesThumbBase}${g.thumbnail}`, { method: 'HEAD' }).catch(() => null);
  if (!res?.ok) g.thumbnail = null;
}));
const { unclassified, missing } = classifyRepos(repos, cfg, games);

writeFileSync(`${root}site/data/repos.json`, JSON.stringify({ fetchedAt, unclassified, missing, repos }, null, 2) + '\n');
writeFileSync(`${root}site/data/games.json`, JSON.stringify({ fetchedAt, thumbBase: cfg.gamesThumbBase, games }, null, 2) + '\n');
console.log(`repos ${repos.length}、games ${games.length}；尚未分類 ${unclassified.length}${unclassified.length ? `（${unclassified.join('、')}）` : ''}；設定裡找不到的 ${missing.length}${missing.length ? `（${missing.join('、')}）` : ''}`);
