// 網站輸出：digest → data/news/<date>.json（唯一資料來源）＋ content/archive/news/<date>.md（Zola 頁面，2026-12-19 起每日財經放在封存區 /archive/news/，模板讀上面的 JSON）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** @returns {{data: string, page: string}} 寫出的檔案路徑 */
export function writeSiteFiles(d, siteRoot) {
  const data = join(siteRoot, 'data/news', `${d.date}.json`);
  const page = join(siteRoot, 'content/archive/news', `${d.date}.md`);
  mkdirSync(join(siteRoot, 'data/news'), { recursive: true });
  mkdirSync(join(siteRoot, 'content/archive/news'), { recursive: true });
  writeFileSync(data, JSON.stringify(d, null, 2) + '\n');
  writeFileSync(page, [
    '+++',
    `title = "每日財經快訊 ${d.date}"`,
    `date = ${d.date}`,
    'template = "news-page.html"',
    '[extra]',
    `digest = "data/news/${d.date}.json"`,
    '+++',
    '',
  ].join('\n'));
  return { data, page };
}
