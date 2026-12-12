// 完整介紹（portfolio）的建置測試。repo 是公開的：這裡只用假資料與結構檢查，
// 私人段落原文在 portfolio/private/blocks.json（不進 git），有那個檔時才多跑本機檢查。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, buildPortfolio } from '../build.mjs';

const here = new URL('..', import.meta.url).pathname;
const src = 'A<!--@public-->PUB<!--@end-->B<!--@private:1-->C<!--@private:2-->{{BASE}}x';
const blocks = { 1: 'P1', 2: 'P2' };

test('public keeps public blocks and drops private placeholders', () => {
  assert.equal(render(src, 'public', ''), 'APUBBCx');
});

test('private drops public blocks and fills private placeholders', () => {
  assert.equal(render(src, 'private', '../', blocks), 'ABP1CP2../x');
});

test('private render refuses to guess a missing block', () => {
  assert.throws(() => render(src, 'private', '../', { 1: 'P1' }), /private block 2/);
});

test('unbalanced marker is rejected', () => {
  assert.throws(() => render('A<!--@public-->oops', 'public', ''), /unbalanced/);
});

test('real source: public page has no private leftovers and links back to the portal', () => {
  const pub = render(readFileSync(join(here, 'src/index.src.html'), 'utf8'), 'public', '');
  assert.doesNotMatch(pub, /<!--@/);
  for (const s of ['id="interview"', 'id="libraries"']) assert.ok(!pub.includes(s), `公開版不應有 ${s}`);
  assert.match(pub, /<a class="back" href="\.\.\/">← 入口網站<\/a>/);
});

test('build without a password copies the committed encrypted page as-is', () => {
  const out = mkdtempSync(join(tmpdir(), 'portfolio-'));
  try {
    buildPortfolio(out, { password: '' });
    assert.ok(existsSync(join(out, 'index.html')));
    assert.ok(existsSync(join(out, 'assets/style.css')));
    assert.equal(readFileSync(join(out, 'private/index.html'), 'utf8'), readFileSync(join(here, 'encrypted/private.html'), 'utf8'));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

const blocksFile = join(here, 'private/blocks.json');
test('local only: private blocks fill every placeholder and keep the private sections', { skip: !existsSync(blocksFile) && '沒有 portfolio/private/blocks.json（只在本機）' }, () => {
  const priv = render(readFileSync(join(here, 'src/index.src.html'), 'utf8'), 'private', '../', JSON.parse(readFileSync(blocksFile, 'utf8')));
  for (const s of ['id="interview"', 'id="libraries"', '../assets/style.css', 'href="../../">← 入口網站']) assert.ok(priv.includes(s), `私人版缺 ${s}`);
});
