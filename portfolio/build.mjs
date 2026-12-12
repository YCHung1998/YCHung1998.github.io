// 完整介紹（原 profile 網站）：一份原始碼產生公開版 /portfolio/ 與加密的私人版 /portfolio/private/。
//
// src/index.src.html 的標記：
//   <!--@public--> … <!--@end-->  只出現在公開版
//   <!--@private:N-->             私人版在這裡填入 private/blocks.json 的第 N 段（原文不進 git）
//   {{BASE}}                      公開版是 ''，私人版是 '../'
//
// 平常建置（scripts/build.mjs 呼叫 buildPortfolio）不需要密碼：私人版直接用 repo 裡已加密的 encrypted/private.html。
// 私人段落有改時，重新加密並提交 encrypted/private.html（密碼只在自己的終端機輸入）：
//   read -s PROFILE_PASSWORD && export PROFILE_PASSWORD && npm run portfolio:encrypt && unset PROFILE_PASSWORD
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PUBLIC = /<!--@public-->([\s\S]*?)<!--@end-->/g;
const PRIVATE = /<!--@private:(\d+)-->/g;

export function render(src, variant, base, blocks = {}) {
  if (variant !== 'public' && variant !== 'private') throw new Error(`unknown variant: ${variant}`);
  let out = src.replace(PUBLIC, (_, body) => (variant === 'public' ? body : ''));
  out = out.replace(PRIVATE, (_, n) => {
    if (variant === 'public') return '';
    if (!(n in blocks)) throw new Error(`missing private block ${n}`);
    return blocks[n];
  });
  if (/<!--@(public|private|end)/.test(out)) throw new Error('unbalanced @public/@private/@end marker');
  return out.replaceAll('{{BASE}}', base);
}

/** 把公開版、共用資源與（已加密的）私人版寫到 outDir。給了密碼就重新加密私人版，否則沿用 encrypted/private.html。 */
export function buildPortfolio(outDir, { password = process.env.PROFILE_PASSWORD ?? '' } = {}) {
  const src = readFileSync(join(here, 'src/index.src.html'), 'utf8');
  mkdirSync(join(outDir, 'private'), { recursive: true });
  cpSync(join(here, 'assets'), join(outDir, 'assets'), { recursive: true });
  writeFileSync(join(outDir, 'index.html'), render(src, 'public', ''));
  const encrypted = join(here, 'encrypted/private.html');
  if (password) encryptPrivate(src, password, encrypted);
  cpSync(encrypted, join(outDir, 'private/index.html'));
}

function encryptPrivate(src, password, dest) {
  const blocksFile = join(here, 'private/blocks.json');
  if (!existsSync(blocksFile)) throw new Error('需要 portfolio/private/blocks.json（私人段落原文，只在本機）才能重新加密');
  const tmp = mkdtempSync(join(tmpdir(), 'portfolio-enc-'));
  try {
    const plain = join(tmp, 'index.html');
    writeFileSync(plain, render(src, 'private', '../', JSON.parse(readFileSync(blocksFile, 'utf8'))));
    execFileSync('npx', ['--yes', 'staticrypt@3.5.4', plain,
      '-p', password, '--short', '-d', join(tmp, 'enc'),
      '--template-title', 'Eason Hung · 私人版',
      '--template-instructions', '請輸入密碼以檢視私人版內容。',
      '--template-button', '開啟',
      '--template-placeholder', '密碼',
      '--template-remember', '記住我',
      '--remember', '30'], { stdio: 'inherit' });
    renameSync(join(tmp, 'enc/index.html'), dest);
    console.log(`已重新加密 ${dest}，記得提交`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

// 本機預覽私人版明文：node portfolio/build.mjs preview → portfolio/private/preview/（不進 git）
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  if (cmd === 'encrypt') {
    if (!process.env.PROFILE_PASSWORD) throw new Error('請先設定 PROFILE_PASSWORD');
    encryptPrivate(readFileSync(join(here, 'src/index.src.html'), 'utf8'), process.env.PROFILE_PASSWORD, join(here, 'encrypted/private.html'));
  } else if (cmd === 'preview') {
    const dir = join(here, 'private/preview');
    mkdirSync(join(dir, 'private'), { recursive: true });
    cpSync(join(here, 'assets'), join(dir, 'assets'), { recursive: true });
    const src = readFileSync(join(here, 'src/index.src.html'), 'utf8');
    writeFileSync(join(dir, 'index.html'), render(src, 'public', ''));
    writeFileSync(join(dir, 'private/index.html'), render(src, 'private', '../', JSON.parse(readFileSync(join(here, 'private/blocks.json'), 'utf8'))));
    console.log(`預覽：${dir}/index.html 與 ${dir}/private/index.html`);
  } else {
    console.log('用法：node portfolio/build.mjs encrypt | preview（平常建置由 scripts/build.mjs 負責）');
  }
}
