// 完整介紹（portfolio）的建置與 CI 守門測試。repo 是公開的：只用假資料與結構檢查，不需要密碼。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPortfolio, checkPassword, classifyPage, render, splitBlocks } from '../build.mjs';

const here = new URL('..', import.meta.url).pathname;
const repo = new URL('../..', import.meta.url).pathname;
const src = 'A<!--@public-->PUB<!--@end-->B<!--@private:1-->C<!--@private:2-->{{BASE}}x';
const blocks = { 1: 'P1', 2: '<p>P2\n第二段</p>' };

test('public keeps public blocks and drops private placeholders', () => {
  assert.equal(render(src, 'public', ''), 'APUBBCx');
});

test('private drops public blocks and wraps each private block in markers', () => {
  assert.equal(render(src, 'private', '../', blocks), 'AB<!--block:1-->P1<!--/block-->C<!--block:2--><p>P2\n第二段</p><!--/block-->../x');
});

test('splitBlocks recovers exactly the blocks that went in', () => {
  assert.deepEqual(splitBlocks(render(src, 'private', '../', blocks)), blocks);
});

test('private render refuses to guess a missing block; unbalanced markers are rejected', () => {
  assert.throws(() => render(src, 'private', '../', { 1: 'P1' }), /private block 2/);
  assert.throws(() => render('A<!--@public-->oops', 'public', ''), /unbalanced/);
});

test('real source: public page has no private leftovers and links back to the portal', () => {
  const pub = render(readFileSync(join(here, 'src/index.src.html'), 'utf8'), 'public', '');
  assert.doesNotMatch(pub, /<!--@|<!--block:/);
  assert.match(pub, /<a class="back" href="\.\.\/">← 入口網站<\/a>/);
});

test('build never needs a password: it copies the committed private page as-is', () => {
  const out = mkdtempSync(join(tmpdir(), 'portfolio-'));
  try {
    buildPortfolio(out);
    assert.ok(existsSync(join(out, 'index.html')) && existsSync(join(out, 'assets/style.css')));
    assert.equal(readFileSync(join(out, 'private/index.html'), 'utf8'), readFileSync(join(here, 'encrypted/private.html'), 'utf8'));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

// ── CI 守門：不需要密碼，也能確認不會把明文發佈出去 ──
test('CI gate: the committed private page is a StatiCrypt page (no "remember me") or the "not open yet" page', () => {
  const kind = classifyPage(readFileSync(join(here, 'encrypted/private.html'), 'utf8'));
  assert.ok(kind === 'encrypted' || kind === 'placeholder', `encrypted/private.html 不是加密頁：${kind}`);
});

test('CI gate: classifyPage rejects plaintext, even plaintext pretending to be encrypted', () => {
  assert.equal(classifyPage(render(src, 'private', '../', blocks)), 'invalid');
  assert.equal(classifyPage('<html>staticryptEncryptedMsgUniqueVariableName <!--block:1-->x<!--/block--></html>'), 'invalid');
  assert.equal(classifyPage('<html>"staticryptEncryptedMsgUniqueVariableName":"ab","staticryptSaltUniqueVariableName":"0123456789abcdef0123456789abcdef","isRememberEnabled":true</html>'), 'invalid');
});

test('CI gate: nothing under portfolio/private/ is tracked by git', () => {
  assert.equal(execFileSync('git', ['ls-files', 'portfolio/private'], { cwd: repo, encoding: 'utf8' }), '');
});

test('password policy: 16+ visible characters, 8+ different ones, no edge spaces, typed twice the same', () => {
  const ok = 'violet cactus ferry 42 lantern';
  assert.doesNotThrow(() => checkPassword(ok, ok));
  assert.throws(() => checkPassword('short-password', 'short-password'), /至少 16/);
  assert.throws(() => checkPassword('👨‍👩‍👧👨‍👩‍👧abcd1234567', '👨‍👩‍👧👨‍👩‍👧abcd1234567'), /至少 16/); // 13 個看得到的字
  assert.throws(() => checkPassword('aaaaaaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaa'), /不同的字元/);
  assert.throws(() => checkPassword(' ' + ok, ' ' + ok), /空白/);
  assert.throws(() => checkPassword(ok, ok + 'x'), /兩次輸入的密碼不一樣/);
});
