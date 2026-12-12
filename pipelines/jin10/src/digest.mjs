// 驗證 agent 產出的每日摘要（digest），不合格就不發佈。
//
// digest 格式：
// {
//   date: '2026-12-12',
//   window: { start: ISO, end: ISO, label },
//   generatedAt: ISO,
//   source: 'jin10-mcp' | 'fixture' | ...,
//   items: [{ rank, title, summary, time, category, sourceIds: [id...] }]   // 1–20 則
// }

export const MAX_ITEMS = 20;

// 只在簡體中文出現、繁體不會用的常見字（啟發式檢查，不是完整轉換表）。
const SIMPLIFIED_ONLY = '们这发时国经说为对会来过动进关开现实长门问间级数币价汇银计资产业务场报联储与机构涨债亿让应该从导标备终总统财贸税运输铁围层压网际连续';

export function findSimplified(text) {
  const hits = new Set();
  for (const ch of String(text)) if (SIMPLIFIED_ONLY.includes(ch)) hits.add(ch);
  return [...hits];
}

/** 句數：以 。！？!? 以及「句點+空白/結尾」斷句；小數點不算。 */
export function countSentences(text) {
  const s = String(text).trim().replace(/\.(\s|$)/g, '。$1');
  return s.split(/(?<=[。！？!?])/).map((x) => x.trim()).filter(Boolean).length;
}

const REQUIRED = ['rank', 'title', 'summary', 'time', 'category', 'sourceIds'];

/** @returns {{ok: boolean, errors: string[]}} */
export function validateDigest(d) {
  const errors = [];
  if (!d || typeof d !== 'object') return { ok: false, errors: ['digest 不是物件'] };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date ?? '')) errors.push('date 須為 YYYY-MM-DD');
  const lo = Date.parse(d.window?.start);
  const hi = Date.parse(d.window?.end);
  if (Number.isNaN(lo) || Number.isNaN(hi)) errors.push('window.start / window.end 須為 ISO 時間');
  const items = Array.isArray(d.items) ? d.items : [];
  if (items.length === 0) errors.push('items 不可為空');
  if (items.length > MAX_ITEMS) errors.push(`最多 ${MAX_ITEMS} 則，目前 ${items.length} 則`);

  const ranks = new Set();
  items.forEach((it, i) => {
    const tag = `#${it?.rank ?? i + 1}`;
    for (const k of REQUIRED) if (it?.[k] === undefined || it?.[k] === '') errors.push(`${tag} 缺少欄位 ${k}`);
    if (ranks.has(it?.rank)) errors.push(`${tag} rank 重複`);
    ranks.add(it?.rank);
    const n = countSentences(it?.summary ?? '');
    if (n < 2 || n > 3) errors.push(`${tag} 摘要須為 2–3 句，目前 ${n} 句`);
    const t = Date.parse(it?.time);
    if (!Number.isNaN(lo) && !(t >= lo && t < hi)) errors.push(`${tag} 時間 ${it?.time} 不在時間範圍內`);
    const zh = findSimplified(`${it?.title ?? ''}${it?.summary ?? ''}${it?.category ?? ''}`);
    if (zh.length) errors.push(`${tag} 含簡體字：${zh.join('')}`);
  });
  const sorted = [...ranks].sort((a, b) => a - b);
  if (items.length && sorted.some((r, i) => r !== i + 1)) errors.push('rank 須為 1..N 連續不重複');
  return { ok: errors.length === 0, errors };
}
