// 煙霧測試：真的跑 scripts/build.mjs（Zola 入口網站＋完整介紹＋舊網站），檢查產出的 HTML。需要 zola 在 PATH 上（CI 會先安裝）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
let hasZola = true;
try { execFileSync('zola', ['--version']); } catch { hasZola = false; }

function buildCopy(mutate = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'portal-build-'));
  // portfolio/private/（本機明文）不複製：建置本來就不該用到它。
  for (const p of ['site', 'portfolio', 'archive', 'scripts', 'package.json']) cpSync(join(root, p), join(dir, p), { recursive: true, filter: (s) => !s.startsWith(join(root, 'portfolio/private')) });
  mutate(join(dir, 'site'));
  execFileSync(process.execPath, ['scripts/build.mjs', '--out', join(dir, 'out'), '--base-url', 'http://localhost/'], { cwd: dir, stdio: 'pipe' });
  return { dir, read: (p) => readFileSync(join(dir, 'out', p), 'utf8'), has: (p) => existsSync(join(dir, 'out', p)) };
}

// 測試用的假摘要放在 tests/fixtures/news，不放進正式 content/，避免上線時出現【測試】資料。
const withSampleNews = (d) => {
  cpSync(join(root, 'tests/fixtures/news/2026-12-12.md'), join(d, 'content/archive/news/2026-12-12.md'));
  cpSync(join(root, 'tests/fixtures/news/2026-12-12.json'), join(d, 'data/news/2026-12-12.json'));
};

// 2026-12-19 Eason：首頁只留「關於我」「完整介紹」給別人認識自己；其他分頁是自己的封存，放在 /archive/，首頁不連過去。
// 2026-12-19 同一天：首頁加回「專案」，只放 CV／機器學習／深度學習／AI，不放遊戲。
const TABS = ['關於我', '完整介紹', '專案'];
const ARCHIVE_TABS = ['封存', '每日財經', '專案與作品', '系統狀態', '舊版網站'];
// 個資檢查：repo 是公開的，所以這裡只寫「格式」，不寫真正的號碼或名字。
// 特定字串（例如中文名）放在 tests/private-strings.local.txt，一行一個，已被 .gitignore 排除，只在本機多檢查。
const PRIVATE_PATTERNS = [/09\d{2}[-\s]?\d{3}[-\s]?\d{3}/, /\+886/, /[\w.+-]+@[\w-]+\.[\w.-]+/, /GPA/, /CV(_old)?\.pdf/];
const localList = join(root, 'tests/private-strings.local.txt');
const PRIVATE_STRINGS = existsSync(localList) ? readFileSync(localList, 'utf8').split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#')) : [];
const findPrivate = (html) => [...PRIVATE_PATTERNS.filter((re) => re.test(html)).map(String), ...PRIVATE_STRINGS.filter((x) => html.toLowerCase().includes(x.toLowerCase())).map(() => '(本機清單中的字串)')];
const htmlFiles = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.html'));

const navLabels = (html) => [...html.matchAll(/<a class="nav-item[^"]*"[^>]*>[\s\S]*?<span class="nav-label">([^<]+)<\/span>/g)].map((m) => m[1]);

test('home nav has only 關於我, 完整介紹 and 專案, with no link into /archive/', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    const home = read('index.html');
    assert.deepEqual(navLabels(home), TABS);
    const hrefs = [...home.matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], 'http://localhost/').pathname);
    assert.deepEqual(hrefs.filter((h) => h.startsWith('/archive')), [], '首頁不應連到封存區');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('archive pages live under /archive/ and share their own nav', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    for (const page of ['archive/index.html', 'archive/news/index.html', 'archive/projects/index.html', 'archive/status/index.html']) {
      assert.deepEqual(navLabels(read(page)), ARCHIVE_TABS, page);
    }
    const active = (html) => [...html.matchAll(/<a class="nav-item active"[^>]*>[\s\S]*?<span class="nav-label">([^<]+)<\/span>/g)].map((m) => m[1]);
    assert.deepEqual(active(read('archive/projects/index.html')), ['專案與作品'], '只有目前分頁是 active');
    assert.deepEqual(active(read('archive/index.html')), ['封存']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('old tab URLs redirect to their new place under /archive/', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    for (const [from, to] of [['news', 'archive/news'], ['status', 'archive/status']]) {
      assert.match(read(`${from}/index.html`), new RegExp(`http-equiv="refresh" content="0; url=http://localhost/${to}/"`), from);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('home shows the agreed public profile', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    const html = read('index.html');
    for (const s of ['Eason Hung', 'Data-centric ML Engineer', 'AI CUP', '斐陶斐', 'github.com/YCHung1998', 'ychung1998.github.io/portfolio']) assert.ok(html.includes(s), s);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no generated HTML page (archive included) contains private info', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy(withSampleNews);
  try {
    const files = htmlFiles(join(dir, 'out'));
    for (const f of [join('archive', '2024', 'index.html'), join('portfolio', 'index.html'), join('portfolio', 'private', 'index.html')]) assert.ok(files.includes(f), `${f} 要被掃到`);
    for (const f of files) assert.deepEqual(findPrivate(read(f)), [], `${f} 含個資`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('archive hub links to the 2024 site, which is served without the CV files', { skip: !hasZola }, () => {
  const { dir, read, has } = buildCopy();
  try {
    const hrefs = [...read('archive/index.html').matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], 'http://localhost/archive/').pathname);
    assert.ok(hrefs.includes('/archive/2024/'), '封存分頁要連到 /archive/2024/');
    const old = read('archive/2024/index.html');
    assert.ok(old.includes('Yi-Cheng Hung'));
    assert.ok(old.includes('封存'), '舊網站要標示為封存版');
    // 舊網站頂端有 position:fixed 的導覽列，橫幅放頂端會被蓋住（截圖時發現），所以固定在底部。
    assert.match(old, /class="archive-banner" style="position:fixed;left:0;right:0;bottom:0;/);
    assert.ok(read('archive/2024/pages/projects.html').includes('Projects'));
    assert.ok(has('archive/2024/css/style.css'));
    assert.ok(has('archive/2024/files/2022_AICUP_STAS.pdf'));
    for (const f of ['CV.pdf', 'CV_old.pdf']) assert.ok(!has(`archive/2024/files/${f}`), `不應發佈 ${f}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('with no digest yet, the news page builds and says so', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    assert.ok(read('archive/news/index.html').includes('還沒有任何摘要'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('news page renders ranked items, category chips, freshness and attribution', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy(withSampleNews);
  try {
    const html = read('archive/news/index.html');
    assert.equal((html.match(/class="news-item"/g) ?? []).length, 3);
    for (const c of ['央行', '總經數據', '美股']) assert.ok(html.includes(`data-filter="${c}"`), c);
    assert.match(html, /<time class="ago" datetime="2026-12-12T00:10:00/);
    assert.ok(html.includes('資料來源：金十數據'));
    assert.ok(read('archive/news/2026-12-12/index.html').includes('news-item'));
    assert.ok(read('archive/news/2026-12-12/index.html').includes('href="http://localhost/archive/news/"'), '回到今天要連到新位置');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('archive projects page shows every group, games included, never hidden repos', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    const html = read('archive/projects/index.html');
    for (const s of ['🛠 工具', '🔬 競賽與研究', '🎮 遊戲', 'newsticker', '五子棋', '💼 工作專案', '📚 課程作業']) assert.ok(html.includes(s), s);
    for (const s of ['langchain', 'claw-code', 'Coursera']) assert.ok(!html.includes(s), `不應出現：${s}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('home projects page shows only CV/ML/DL/AI groups: no games, no tools, no archive links', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    const html = read('projects/index.html');
    assert.deepEqual(navLabels(html), TABS);
    const groups = [...html.matchAll(/<h2 class="group-title">([^<]+)<\/h2>/g)].map((m) => m[1]);
    assert.deepEqual(groups, ['💼 工作專案', '🔬 競賽與研究', '📚 課程作業']);
    for (const s of ['訓練資料平台', '即時事件偵測', 'AI CUP', 'Crop-Recognition', 'Birds_Classification', 'Ultrasound_Nerve_Segmentation']) assert.ok(html.includes(s), s);
    for (const s of ['🎮', '五子棋', 'game-portal', 'newsticker', 'sudoku', 'score-tool', 'langchain']) assert.ok(!html.includes(s), `不應出現：${s}`);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], 'http://localhost/').pathname);
    assert.deepEqual(hrefs.filter((h) => h.startsWith('/archive')), [], '首頁的專案頁不應連到封存區');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every card on the home projects page has a picture served from this site', { skip: !hasZola }, () => {
  const { dir, read, has } = buildCopy();
  try {
    const html = read('projects/index.html');
    const cards = html.split('<div class="card">').slice(1);
    assert.equal(cards.length, 19);
    for (const c of cards) {
      const title = (c.match(/<strong>(?:<a [^>]*>)?([^<]+)/) ?? [])[1];
      const src = (c.match(/<img [^>]*src="([^"]+)"/) ?? [])[1];
      assert.ok(src, `${title} 沒有圖`);
      const path = new URL(src, 'http://localhost/').pathname;
      assert.match(path, /^\/projects-img\//, `${title} 的圖要放在本站，不要外連`);
      assert.ok(has(path.slice(1)), `${title} 的圖檔不存在：${path}`);
      assert.match(c, /<img [^>]*alt="[^"]+"/, `${title} 的圖要有替代文字`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('adding one markdown file under content/ adds a tab (no template change)', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy((d) => writeFileSync(join(d, 'content/reading.md'),
    '+++\ntitle = "閱讀清單"\n[extra]\nicon = "📚"\nnav_weight = 25\n+++\n\n測試內容\n'));
  try {
    assert.deepEqual(navLabels(read('index.html')), ['關於我', '完整介紹', '專案', '閱讀清單']);
    assert.ok(read('reading/index.html').includes('測試內容'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every page has an edit link and the nav has an "add page" link to GitHub', { skip: !hasZola }, () => {
  const { dir, read } = buildCopy();
  try {
    // 內容在 repo 的 site/content/ 底下（2026-12-12 整合成一個 repo 後），連結要指到那裡，不然 GitHub 回 404。
    const html = read('archive/projects/index.html');
    assert.match(html, /href="https:\/\/github\.com\/[^"]+\/edit\/main\/site\/content\/archive\/projects\.md"/);
    assert.match(html, /href="https:\/\/github\.com\/[^"]+\/new\/main\/site\/content\?filename=/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('「完整介紹」tab links to /portfolio/, served from this repo; the private page is only the committed file', { skip: !hasZola }, () => {
  const { dir, read, has } = buildCopy();
  try {
    const home = read('index.html');
    const tab = [...home.matchAll(/<a class="nav-item[^"]*" href="([^"]+)"[^>]*><span class="nav-icon">[^<]*<\/span><span class="nav-label">完整介紹<\/span>/g)];
    assert.equal(tab.length, 1);
    assert.equal(new URL(tab[0][1], 'http://localhost/').pathname, '/portfolio/');
    assert.match(read('portfolio-link/index.html'), /http-equiv="refresh" content="0; url=http:\/\/localhost\/portfolio\/"/);
    const pf = read('portfolio/index.html');
    assert.ok(pf.includes('id="experience"'));
    assert.match(pf, /<a class="back" href="\.\.\/">← 入口網站<\/a>/);
    assert.ok(has('portfolio/assets/style.css'));
    // 私人版只發佈 repo 裡已提交的檔案（StatiCrypt 加密頁，或還沒加密前的「尚未開放」頁），絕不發佈明文。
    const priv = read('portfolio/private/index.html');
    assert.equal(priv, readFileSync(join(root, 'portfolio/encrypted/private.html'), 'utf8'));
    assert.ok(!priv.includes('<!--block:'), '私人版明文外洩');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
