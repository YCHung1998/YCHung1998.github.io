#!/usr/bin/env node
// 組出整個網站到一個資料夾（預設 public/）：
//   site/          → /              入口網站（Zola）
//   portfolio/     → /portfolio/    完整介紹（公開版＋已加密的私人版）
//   archive/2024/  → /archive/2024/ 2024 舊網站（原樣封存）
// 用法：node scripts/build.mjs [--out public] [--base-url https://…]
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { buildPortfolio } from '../portfolio/build.mjs';

const root = new URL('..', import.meta.url).pathname;
const { values } = parseArgs({ options: { out: { type: 'string', default: 'public' }, 'base-url': { type: 'string' } } });
const out = resolve(values.out);

const zola = ['--root', join(root, 'site'), 'build', '--output-dir', out, '--force'];
if (values['base-url']) zola.push('--base-url', values['base-url']);
execFileSync('zola', zola, { stdio: 'inherit' });

// Zola 的輸出不能佔用另外兩塊的網址，否則會被靜默蓋掉。
for (const p of ['portfolio', join('archive', '2024')]) {
  if (existsSync(join(out, p))) throw new Error(`site/ 產生了 /${p}/，和 ${p === 'portfolio' ? 'portfolio/' : 'archive/2024/'} 衝突`);
}
buildPortfolio(join(out, 'portfolio'));
cpSync(join(root, 'archive/2024'), join(out, 'archive/2024'), { recursive: true });
console.log(`完成：${out}`);
