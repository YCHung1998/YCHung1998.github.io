// 從時間範圍內的快訊挑出候選名單，交給 agent 選 Top 20 並寫摘要。

/** @param {import('./normalize.mjs').Flash} f */
const ms = (f) => Date.parse(f.time);

/**
 * 過濾 [start, end)、依 id 與內容去重，排序：重要優先，其次較新的在前。
 * @param {import('./normalize.mjs').Flash[]} items
 * @param {{start: Date, end: Date}} window
 * @param {{limit?: number}} opts 候選上限（預設 80，讓 agent 有足夠選擇空間）
 */
export function selectCandidates(items, window, { limit = 80 } = {}) {
  const lo = window.start.getTime();
  const hi = window.end.getTime();
  const seenId = new Set();
  const seenText = new Set();
  const kept = [];
  for (const f of items) {
    const t = ms(f);
    if (!(t >= lo && t < hi)) continue;
    if (seenId.has(f.id) || seenText.has(f.content)) continue;
    seenId.add(f.id);
    seenText.add(f.content);
    kept.push(f);
  }
  kept.sort((a, b) => Number(b.important) - Number(a.important) || ms(b) - ms(a));
  return kept.slice(0, limit);
}
