// 完整介紹（原 profile 網站）：一份原始碼產生公開版 /portfolio/ 與加密的私人版 /portfolio/private/。
//
// src/index.src.html 的標記：
//   <!--@public--> … <!--@end-->  只出現在公開版
//   <!--@private:N-->             私人版在這裡放私人段落第 N 段，前後包 <!--block:N-->…<!--/block-->（還原時靠它切回）
//   {{BASE}}                      公開版是 ''，私人版是 '../'
//
// 私人段落只以一種形式進 repo：encrypted/private.html（StatiCrypt 加密的私人版頁面）。
// 它同時是網站上的私人版、也是原文唯一的備份；明文 private/blocks.json 只在本機（.gitignore 排除）。
// 平常建置（scripts/build.mjs → buildPortfolio）完全不碰密碼，只複製這個已加密的檔案。
//
// 指令（見 README「完整介紹的私人版」）：
//   node portfolio/build.mjs encrypt [--force] [--new-password]   private/blocks.json → encrypted/private.html
//   node portfolio/build.mjs unlock [--force]                     encrypted/private.html → private/blocks.json
//   node portfolio/build.mjs preview                              本機預覽兩個版本的明文 → private/tmp/preview/
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const paths = {
  repo: join(here, '..'),
  src: join(here, 'src/index.src.html'),
  page: join(here, 'encrypted/private.html'),
  blocks: join(here, 'private/blocks.json'),
  base: join(here, 'private/base.txt'),   // 本機明文是從哪一版加密頁還原的（sha256）
  scratch: join(here, 'private/tmp'),     // 明文暫存只放這裡（.gitignore 排除），用完即刪
};
const STATICRYPT = join(paths.repo, 'node_modules/.bin/staticrypt'); // 版本由 package-lock.json 鎖定
// 還沒加密前發佈的「私人版尚未開放」頁
const PLACEHOLDER_SHA256 = 'd186e51d5d6af1525eaf0617eea1fd260c5371c57915dd30a51f244a7e2ace5e';
export const MIN_PASSWORD_LENGTH = 16;

const PUBLIC = /<!--@public-->([\s\S]*?)<!--@end-->/g;
const PRIVATE = /<!--@private:(\d+)-->/g;
const BLOCK = /<!--block:(\d+)-->([\s\S]*?)<!--\/block-->/g;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export function render(src, variant, base, blocks = {}) {
  if (variant !== 'public' && variant !== 'private') throw new Error(`unknown variant: ${variant}`);
  let out = src.replace(PUBLIC, (_, body) => (variant === 'public' ? body : ''));
  out = out.replace(PRIVATE, (_, n) => {
    if (variant === 'public') return '';
    if (!(n in blocks)) throw new Error(`missing private block ${n}`);
    return `<!--block:${n}-->${blocks[n]}<!--/block-->`;
  });
  if (/<!--@(public|private|end)/.test(out)) throw new Error('unbalanced @public/@private/@end marker');
  return out.replaceAll('{{BASE}}', base);
}

/** 從私人版明文切回各段私人段落。 */
export const splitBlocks = (html) => Object.fromEntries([...html.matchAll(BLOCK)].map((m) => [m[1], m[2]]));

/** 已提交的私人版只能是 StatiCrypt 加密頁（且關掉「記住我」）或「尚未開放」頁；其他一律當成可能外洩的明文。 */
export function classifyPage(html) {
  if (sha256(html) === PLACEHOLDER_SHA256) return 'placeholder';
  const encrypted = /"staticryptEncryptedMsgUniqueVariableName":"[0-9a-f]+"/.test(html)
    && /"staticryptSaltUniqueVariableName":"[0-9a-f]{32}"/.test(html)
    && /"isRememberEnabled":false/.test(html);
  return encrypted && !html.includes('<!--block:') ? 'encrypted' : 'invalid';
}

export function checkPassword(password, confirm) {
  const chars = [...new Intl.Segmenter().segment(password ?? '')].map((s) => s.segment);
  if (chars.length < MIN_PASSWORD_LENGTH) throw new Error(`密碼至少 ${MIN_PASSWORD_LENGTH} 個字（建議 4–5 個隨機的詞）`);
  if (new Set(chars).size < 8) throw new Error('密碼至少要有 8 種不同的字元');
  if (password !== password.trim()) throw new Error('密碼開頭或結尾不能是空白（瀏覽器輸入時容易對不上）');
  if (password !== confirm) throw new Error('兩次輸入的密碼不一樣');
}

/** 明文只寫在 private/tmp/ 底下的暫存資料夾，結束就刪掉。 */
function withScratch(fn) {
  mkdirSync(paths.scratch, { recursive: true });
  const dir = mkdtempSync(join(paths.scratch, 'run-'));
  try { return fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

function staticrypt(args, password, cwd) {
  if (!existsSync(STATICRYPT)) throw new Error('找不到 StatiCrypt：先在 repo 根目錄跑 npm install');
  // 密碼只用環境變數給（不出現在指令列參數），而且只給它需要的三個變數；-c false 不留設定檔。
  return execFileSync(STATICRYPT, [...args, '-c', 'false'], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, HOME: process.env.HOME, STATICRYPT_PASSWORD: password },
  });
}

export function encryptPage(html, password) {
  return withScratch((dir) => {
    writeFileSync(join(dir, 'index.html'), html);
    // 不加 --short（短密碼會被警告）；--remember false：不把密碼雜湊存在瀏覽器。
    staticrypt(['index.html', '-d', 'enc', '--remember', 'false',
      '--template-title', 'Eason Hung · 私人版',
      '--template-instructions', '請輸入密碼以檢視私人版內容。',
      '--template-button', '開啟',
      '--template-placeholder', '密碼',
      '--template-error', '密碼錯誤'], password, dir);
    return readFileSync(join(dir, 'enc/index.html'), 'utf8');
  });
}

export function decryptPage(encryptedHtml, password) {
  const salt = encryptedHtml.match(/"staticryptSaltUniqueVariableName":"([0-9a-f]{32})"/)?.[1];
  if (!salt) throw new Error('這不是加密頁（找不到 salt）');
  return withScratch((dir) => {
    writeFileSync(join(dir, 'index.html'), encryptedHtml);
    // StatiCrypt 解密失敗時只印 ERROR、結束碼仍是 0，所以兩個都要看。
    const out = staticrypt(['index.html', '--decrypt', '-d', 'dec', '--salt', salt], password, dir);
    if (/ERROR/.test(out) || !existsSync(join(dir, 'dec/index.html'))) throw new Error('解密失敗：密碼錯誤');
    return readFileSync(join(dir, 'dec/index.html'), 'utf8');
  });
}

/**
 * 本機 private/blocks.json → encrypted/private.html。寫檔前會：
 *  - 確認密碼和目前加密頁相同（要換密碼加 newPassword）；
 *  - 確認本機明文是從目前這一版還原的，避免拿舊版蓋掉別台電腦的修改（確定要蓋加 force）；
 *  - 解密回來切回各段，和原文逐段一致才寫。
 */
export function encryptAll(password, confirm, { force = false, newPassword = false, blocksFile = paths.blocks, srcFile = paths.src, pageFile = paths.page, baseFile = paths.base } = {}) {
  checkPassword(password, confirm);
  if (!existsSync(blocksFile)) throw new Error(`找不到 ${blocksFile}：先跑 unlock 取得私人段落原文`);
  const blocks = JSON.parse(readFileSync(blocksFile, 'utf8'));
  const current = readFileSync(pageFile, 'utf8');
  if (classifyPage(current) === 'encrypted') {
    if (!newPassword) {
      try { decryptPage(current, password); } catch { throw new Error('這組密碼和目前加密頁的密碼不同；如果是要換密碼，加 --new-password'); }
    }
    const base = existsSync(baseFile) ? readFileSync(baseFile, 'utf8').trim() : '';
    if (base !== sha256(current) && !force) {
      throw new Error('加密頁在你上次 unlock 之後被更新過（可能是別台電腦），本機的明文可能是舊版：先 unlock 取得最新版再改；確定要用本機版本覆蓋就加 --force');
    }
  } else if (classifyPage(current) === 'invalid') {
    throw new Error(`${pageFile} 不是加密頁也不是「尚未開放」頁，先確認它的內容`);
  }
  const plain = render(readFileSync(srcFile, 'utf8'), 'private', '../', blocks);
  const page = encryptPage(plain, password);
  if (classifyPage(page) !== 'encrypted') throw new Error('核對失敗：產生的頁面不是預期的加密頁');
  if (!isDeepStrictEqual(splitBlocks(decryptPage(page, password)), blocks)) throw new Error('核對失敗：解密後切回的段落和原文不一致');
  writeFileSync(pageFile + '.tmp', page);
  renameSync(pageFile + '.tmp', pageFile);
  writeFileSync(baseFile, sha256(page) + '\n');
}

/** encrypted/private.html → 本機 private/blocks.json。本機已有內容不同的明文時不覆蓋（可能是還沒加密的修改）。 */
export function unlock(password, { force = false, blocksFile = paths.blocks, pageFile = paths.page, baseFile = paths.base } = {}) {
  const page = readFileSync(pageFile, 'utf8');
  if (classifyPage(page) !== 'encrypted') throw new Error('目前的私人版還沒加密過，沒有東西可以還原');
  const blocks = splitBlocks(decryptPage(page, password));
  if (existsSync(blocksFile) && !isDeepStrictEqual(JSON.parse(readFileSync(blocksFile, 'utf8')), blocks) && !force) {
    throw new Error(`${blocksFile} 已存在且內容不同（可能有還沒加密的修改）；確定要用加密頁的版本覆蓋就加 --force`);
  }
  mkdirSync(dirname(blocksFile), { recursive: true });
  writeFileSync(blocksFile, JSON.stringify(blocks, null, 2) + '\n');
  writeFileSync(baseFile, sha256(page) + '\n');
}

/** 公開版＋共用資源＋已加密的私人版 → outDir。不需要、也不接受密碼。 */
export function buildPortfolio(outDir) {
  mkdirSync(join(outDir, 'private'), { recursive: true });
  cpSync(join(here, 'assets'), join(outDir, 'assets'), { recursive: true });
  writeFileSync(join(outDir, 'index.html'), render(readFileSync(paths.src, 'utf8'), 'public', ''));
  cpSync(paths.page, join(outDir, 'private/index.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...flags] = process.argv.slice(2);
  const pw = process.env.PROFILE_PASSWORD ?? '';
  try {
    if (cmd === 'encrypt') {
      encryptAll(pw, process.env.PROFILE_PASSWORD_CONFIRM ?? '', { force: flags.includes('--force'), newPassword: flags.includes('--new-password') });
      console.log('已加密並核對：portfolio/encrypted/private.html，記得提交');
    } else if (cmd === 'unlock') {
      unlock(pw, { force: flags.includes('--force') });
      console.log('已還原到 portfolio/private/blocks.json（只在本機，不會進 git）');
    } else if (cmd === 'preview') {
      const dir = join(paths.scratch, 'preview');
      mkdirSync(join(dir, 'private'), { recursive: true });
      cpSync(join(here, 'assets'), join(dir, 'assets'), { recursive: true });
      const src = readFileSync(paths.src, 'utf8');
      writeFileSync(join(dir, 'index.html'), render(src, 'public', ''));
      writeFileSync(join(dir, 'private/index.html'), render(src, 'private', '../', JSON.parse(readFileSync(paths.blocks, 'utf8'))));
      console.log(`預覽：${dir}/index.html 與 ${dir}/private/index.html（看完可刪：rm -rf ${dir}）`);
    } else {
      console.log('用法：node portfolio/build.mjs encrypt [--force] [--new-password] | unlock [--force] | preview');
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(`錯誤：${e.message}`);
    process.exitCode = 1;
  }
}
