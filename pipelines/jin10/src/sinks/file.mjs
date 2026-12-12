// 檔案輸出：<date>.json（原始 digest）＋ <date>.md（給人看、也是貼進 Notion 的版型）。
// Notion 接通前，這就是「預留位置」：每天的成果先落在 out/。

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const hhmm = (iso) => iso.slice(11, 16);

export function renderMarkdown(d) {
  const lines = [
    `# 每日財經快訊 Top ${d.items.length}｜${d.date}`,
    '',
    `> 範圍：${d.window.label}（台北時間）　來源：${d.source ?? '金十數據'}`,
    '',
  ];
  for (const it of d.items) {
    lines.push(`## ${it.rank}. ${it.title}`, '', `\`${hhmm(it.time)}\`　${it.category}`, '', it.summary, '');
  }
  return lines.join('\n');
}

/** @returns {{json: string, md: string}} 寫出的檔案路徑 */
export function writeDigestFiles(d, outDir) {
  mkdirSync(outDir, { recursive: true });
  const json = join(outDir, `${d.date}.json`);
  const md = join(outDir, `${d.date}.md`);
  writeFileSync(json, JSON.stringify(d, null, 2) + '\n');
  writeFileSync(md, renderMarkdown(d));
  return { json, md };
}
