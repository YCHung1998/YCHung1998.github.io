// 加密流程端到端：用 repo 鎖定版本的 StatiCrypt 真的加密、解密、還原。只在本機跑（CI 不加密、不安裝依賴）。
// 最後一個測試在有本機私人段落時，掃描整個 git 歷史（含 commit message），確認原文從沒進過 repo。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyPage, decryptPage, encryptAll, paths, render, unlock } from '../build.mjs';

const PW = 'test only: violet cactus ferry noon';
const skip = process.env.CI ? 'CI 不跑加密（只在本機加密）' : !existsSync(new URL('../../node_modules/.bin/staticrypt', import.meta.url)) && '先 npm install';
const PLACEHOLDER = readFileSync(paths.page, 'utf8');
const scratch = new URL('../private/tmp/', import.meta.url).pathname; // 被 .gitignore 排除的地方

function fixture() {
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'e2e-'));
  const f = { dir, src: join(dir, 'src.html'), blocks: join(dir, 'blocks.json'), page: join(dir, 'private.html'), base: join(dir, 'base.txt') };
  writeFileSync(f.src, '<html><body><p>公開段落</p><!--@private:1--><!--@private:2--><link href="{{BASE}}assets/style.css"></body></html>');
  writeFileSync(f.blocks, JSON.stringify({ 1: '<section>SECRET-ONE 範例</section>', 2: '<a href="https://example.com/secret-link">x</a>' }, null, 2) + '\n');
  writeFileSync(f.page, PLACEHOLDER);
  return f;
}
const opts = (f, extra = {}) => ({ blocksFile: f.blocks, srcFile: f.src, pageFile: f.page, baseFile: f.base, ...extra });

test('first encrypt (over the "not open yet" page): one encrypted page, no plaintext, no "remember me", decrypts back', { skip, timeout: 60000 }, () => {
  const f = fixture();
  try {
    encryptAll(PW, PW, opts(f));
    const page = readFileSync(f.page, 'utf8');
    assert.equal(classifyPage(page), 'encrypted');
    for (const s of ['SECRET-ONE', 'secret-link', '<!--block:']) assert.ok(!page.includes(s), `加密頁含明文 ${s}`);
    assert.match(page, /"isRememberEnabled":false/);
    assert.ok(decryptPage(page, PW).includes('<!--block:1--><section>SECRET-ONE 範例</section><!--/block-->'));
    assert.throws(() => decryptPage(page, PW + 'x'), /密碼錯誤/);
  } finally { rmSync(f.dir, { recursive: true, force: true }); }
});

test('encrypt refuses a different password than the current page, unless --new-password', { skip, timeout: 60000 }, () => {
  const f = fixture();
  try {
    encryptAll(PW, PW, opts(f));
    const other = 'another test: amber walrus kite 7';
    assert.throws(() => encryptAll(other, other, opts(f)), /和目前加密頁的密碼不同/);
    encryptAll(other, other, opts(f, { newPassword: true }));
    assert.ok(decryptPage(readFileSync(f.page, 'utf8'), other).includes('SECRET-ONE'));
  } finally { rmSync(f.dir, { recursive: true, force: true }); }
});

test('encrypt refuses to overwrite a newer page made elsewhere (stale local copy), unless --force', { skip, timeout: 60000 }, () => {
  const f = fixture();
  try {
    encryptAll(PW, PW, opts(f));                       // 這台電腦：v1
    const v1 = readFileSync(f.blocks, 'utf8');
    const elsewhere = opts(f, { baseFile: join(f.dir, 'other-base.txt') });
    unlock(PW, { ...elsewhere, force: true });         // 另一台電腦先還原……
    writeFileSync(f.blocks, v1.replace('SECRET-ONE', 'SECRET-TWO'));
    encryptAll(PW, PW, elsewhere);                     // ……改成 v2 並加密
    writeFileSync(f.blocks, v1.replace('SECRET-ONE', 'SECRET-OLD-EDIT')); // 這台電腦拿舊版改
    assert.throws(() => encryptAll(PW, PW, opts(f)), /先 unlock/);
    assert.ok(decryptPage(readFileSync(f.page, 'utf8'), PW).includes('SECRET-TWO'), 'v2 不應被蓋掉');
    encryptAll(PW, PW, opts(f, { force: true }));
    assert.ok(decryptPage(readFileSync(f.page, 'utf8'), PW).includes('SECRET-OLD-EDIT'));
  } finally { rmSync(f.dir, { recursive: true, force: true }); }
});

test('unlock restores the blocks from the page; compares content, not formatting; protects unsaved edits', { skip, timeout: 60000 }, () => {
  const f = fixture();
  try {
    encryptAll(PW, PW, opts(f));
    const original = JSON.parse(readFileSync(f.blocks, 'utf8'));
    rmSync(f.blocks);
    unlock(PW, opts(f));
    assert.deepEqual(JSON.parse(readFileSync(f.blocks, 'utf8')), original);
    writeFileSync(f.blocks, JSON.stringify(original));               // 同內容、不同格式
    assert.doesNotThrow(() => unlock(PW, opts(f)));
    writeFileSync(f.blocks, JSON.stringify({ ...original, 1: '還沒加密的修改' }));
    assert.throws(() => unlock(PW, opts(f)), /已存在且內容不同/);
    assert.throws(() => unlock(PW + '!', opts(f)), /密碼錯誤/);
  } finally { rmSync(f.dir, { recursive: true, force: true }); }
});

test('encrypt refuses a weak or mistyped password before touching anything', () => {
  const f = fixture();
  try {
    assert.throws(() => encryptAll('too-short', 'too-short', opts(f)), /至少 16/);
    assert.throws(() => encryptAll(PW, PW + '.', opts(f)), /不一樣/);
    assert.equal(readFileSync(f.page, 'utf8'), PLACEHOLDER);
  } finally { rmSync(f.dir, { recursive: true, force: true }); }
});

test('local only: no private text anywhere in git history (files and commit messages) or in the committed page', { skip: !existsSync(paths.blocks) && '沒有本機私人段落', timeout: 120000 }, () => {
  const blocks = JSON.parse(readFileSync(paths.blocks, 'utf8'));
  // 指紋：私人段落每一行 4 字以上的純文字＋所有連結網址；本來就公開的文字（公開版、加密頁範本）不算。
  const known = render(readFileSync(paths.src, 'utf8'), 'public', '') + readFileSync(new URL('../build.mjs', import.meta.url), 'utf8');
  const lines = Object.values(blocks).flatMap((b) => b.replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.trim()));
  const links = Object.values(blocks).flatMap((b) => [...b.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1]));
  const prints = [...new Set([...lines, ...links])].filter((x) => [...new Intl.Segmenter().segment(x)].length >= 4 && !known.includes(x));
  assert.ok(prints.length >= 30, `指紋太少（${prints.length}）`);
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'prints-'));
  try {
    const pat = join(dir, 'p.txt');
    writeFileSync(pat, prints.join('\n'));
    const revs = execFileSync('git', ['rev-list', '--all'], { cwd: paths.repo, encoding: 'utf8' }).split('\n').filter(Boolean);
    let hits = '';
    try { hits = execFileSync('git', ['grep', '-l', '-F', '-f', pat, ...revs], { cwd: paths.repo, encoding: 'utf8', maxBuffer: 64 << 20 }); } catch (e) { if (e.status !== 1) throw e; }
    assert.equal(hits, '', `git 歷史的檔案裡有私人段落原文：\n${hits}`);
    const messages = execFileSync('git', ['log', '--all', '--format=%B'], { cwd: paths.repo, encoding: 'utf8', maxBuffer: 64 << 20 });
    assert.equal(prints.filter((p) => messages.includes(p)).length, 0, 'commit message 裡有私人段落原文');
    const page = readFileSync(paths.page, 'utf8');
    assert.equal(prints.filter((p) => page.includes(p)).length, 0, '已提交的私人版頁面含明文');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
