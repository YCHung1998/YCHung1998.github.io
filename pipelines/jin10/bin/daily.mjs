#!/usr/bin/env node
// 每日金十快訊管線 CLI
//
//   node bin/daily.mjs candidates [--date YYYY-MM-DD] [--source fixture|jin10-mcp] [--out work/] [--weekend daily|monday-from-friday]
//       抓時間範圍內的快訊 → work/<date>.candidates.json（給 agent 挑 Top 20 寫摘要）
//   node bin/daily.mjs publish --digest work/<date>.digest.json [--out out/] [--site ../../site] [--notion-db <id>]
//       驗證 digest → out/<date>.json、<date>.md、<date>.notion-payload.json（Notion 接通前不送出）
//       加 --site <入口網站的 Zola 資料夾，也就是 repo 裡的 site/> 時，另外寫 data/news/<date>.json 與 content/archive/news/<date>.md
//   node bin/daily.mjs probe
//       （接通金十時用）列出金十 MCP 的工具，並印出 list_flash 第一頁的欄位結構

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { newsWindow, todayInTaipei } from '../src/window.mjs';
import { selectCandidates } from '../src/select.mjs';
import { validateDigest } from '../src/digest.mjs';
import { writeDigestFiles } from '../src/sinks/file.mjs';
import { toNotionPage } from '../src/sinks/notion.mjs';
import { writeSiteFiles } from '../src/sinks/site.mjs';

const root = resolve(new URL('..', import.meta.url).pathname);
const SOURCES = {
  fixture: () => import('../src/sources/fixture.mjs'),
  'jin10-mcp': () => import('../src/sources/jin10-mcp.mjs'),
};

const [cmd, ...rest] = process.argv.slice(2);
const { values: o } = parseArgs({
  args: rest,
  options: {
    date: { type: 'string' },
    source: { type: 'string', default: 'jin10-mcp' },
    out: { type: 'string' },
    weekend: { type: 'string', default: 'daily' },
    digest: { type: 'string' },
    site: { type: 'string' },
    'notion-db': { type: 'string', default: process.env.NOTION_DATABASE_ID || 'NOTION_DATABASE_ID_PENDING' },
  },
});

async function candidates() {
  const date = o.date ?? todayInTaipei();
  const window = newsWindow(date, { weekendMode: o.weekend });
  const load = SOURCES[o.source];
  if (!load) throw new Error(`未知的資料來源：${o.source}（可用：${Object.keys(SOURCES).join(', ')}）`);
  const { fetchFlashes } = await load();
  const res = await fetchFlashes(window);
  const items = selectCandidates(res.items, window);
  const outDir = o.out ?? join(root, 'work');
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `${date}.candidates.json`);
  const payload = {
    date,
    source: o.source,
    window: { start: window.start.toISOString(), end: window.end.toISOString(), label: window.label },
    fetched: res.items.length,
    pages: res.pages,
    truncated: res.truncated,
    items,
  };
  writeFileSync(file, JSON.stringify(payload, null, 2) + '\n');
  console.log(`候選 ${items.length} 則（來源回傳 ${res.items.length} 則，${res.pages} 頁${res.truncated ? '，⚠️ 撞到翻頁上限，可能不完整' : ''}）→ ${file}`);
}

async function publish() {
  if (!o.digest) throw new Error('需要 --digest <檔案>');
  const d = JSON.parse(readFileSync(o.digest, 'utf8'));
  const { ok, errors } = validateDigest(d);
  if (!ok) {
    console.error(`digest 驗證失敗（${errors.length} 項），未發佈：\n- ${errors.join('\n- ')}`);
    process.exit(2);
  }
  const outDir = o.out ?? join(root, 'out');
  const paths = writeDigestFiles(d, outDir);
  const notionFile = join(outDir, `${d.date}.notion-payload.json`);
  writeFileSync(notionFile, JSON.stringify(toNotionPage(d, { databaseId: o['notion-db'] }), null, 2) + '\n');
  const lines = [paths.md, paths.json, `${notionFile}（Notion 待接通，尚未送出）`];
  if (o.site) {
    const site = writeSiteFiles(d, resolve(o.site));
    lines.push(site.data, site.page);
  }
  console.log(`已發佈 ${d.items.length} 則：\n- ${lines.join('\n- ')}`);
}

async function probe() {
  const { createClient } = await import('../src/sources/jin10-mcp.mjs');
  const client = createClient();
  await client.init();
  const tools = await client.listTools();
  console.log('tools:', (tools?.tools ?? []).map((t) => t.name).join(', '));
  const first = await client.callTool('list_flash', {});
  // 只印結構與前 2 筆，不印 Token
  console.log(JSON.stringify(first, (k, v) => (Array.isArray(v) && v.length > 2 ? v.slice(0, 2) : v), 2).slice(0, 4000));
}

const COMMANDS = { candidates, publish, probe };
if (!COMMANDS[cmd]) {
  console.error(`用法：node bin/daily.mjs <${Object.keys(COMMANDS).join('|')}> [選項]，詳見檔案開頭說明`);
  process.exit(1);
}
COMMANDS[cmd]().catch((e) => {
  console.error(`錯誤：${e.message}`);
  process.exit(1);
});
