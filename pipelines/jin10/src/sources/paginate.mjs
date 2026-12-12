// 通用的「往回翻頁直到超出時間範圍」邏輯，與資料來源無關。

/**
 * @param {{start: Date, end: Date}} window
 * @param {(cursor: string|null) => Promise<{items: {id: string, time: string}[], nextCursor: string|null, hasMore: boolean}>} fetchPage
 *   每頁由新到舊排列；items 的 time 為 ISO 字串
 * @param {{maxPages?: number}} opts 安全上限，避免無限翻頁
 * @returns {Promise<{items: any[], pages: number, truncated: boolean}>}
 *   truncated=true 代表撞到 maxPages 還沒翻到範圍起點，資料可能不完整
 */
export async function collectWindow(window, fetchPage, { maxPages = 60 } = {}) {
  const lo = window.start.getTime();
  const hi = window.end.getTime();
  const items = [];
  let cursor = null;
  for (let pages = 1; pages <= maxPages; pages++) {
    const page = await fetchPage(cursor);
    let reachedStart = false;
    for (const it of page.items ?? []) {
      const t = Date.parse(it.time);
      if (t < lo) { reachedStart = true; continue; }
      if (t < hi) items.push(it);
    }
    if (reachedStart || !page.hasMore || !page.nextCursor) return { items, pages, truncated: false };
    cursor = page.nextCursor;
  }
  return { items, pages: maxPages, truncated: true };
}
