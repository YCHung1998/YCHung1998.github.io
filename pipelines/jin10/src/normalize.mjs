// 把金十快訊原始資料轉成統一格式。
// 依據：網頁版 get_flash_list 的欄位（RSSHub lib/routes/jin10 使用同一格式）：
//   { id, time: 'YYYY-MM-DD HH:mm:ss'（UTC+8）, type, important, data: { content, link, pic, vip_title } }
// 官方 MCP（list_flash）的欄位名稱尚未實測，接通時若不同，在 sources/jin10-mcp.mjs 先轉成這個格式。

/**
 * @typedef {{id: string, time: string, important: boolean, title: string, content: string, url: string}} Flash
 *   time 為帶 +08:00 的 ISO 字串，可直接字串比較大小（同一時區）。
 */

const stripHtml = (s) =>
  s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** @returns {Flash|null} 無效或非新聞（type 1）回傳 null */
export function normalizeFlash(raw) {
  if (!raw || raw.type === 1) return null;
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(String(raw.time ?? ''));
  if (!m) return null;
  let content = stripHtml(String(raw.data?.content ?? ''));
  if (!content) return null;
  let title;
  const t = /^【(.*?)】\s*/.exec(content);
  if (t) {
    title = t[1].trim();
    content = content.slice(t[0].length).trim() || title;
  } else {
    title = stripHtml(String(raw.data?.vip_title ?? '')) || content.slice(0, 40);
  }
  return {
    id: String(raw.id),
    time: `${m[1]}T${m[2]}+08:00`,
    important: Boolean(raw.important),
    title,
    content,
    url: String(raw.data?.link ?? ''),
  };
}
