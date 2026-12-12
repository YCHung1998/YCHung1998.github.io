// 每日健康檢查：每個資料來源「最後成功是什麼時候、有沒有逾期」。
// 結果寫進 site/data/status.json，系統狀態頁直接顯示；有 problems 時 workflow 會開 issue。

const TPE_MS = 8 * 3600 * 1000;
const DAY_MS = 86400 * 1000;
const STALE_SYNC_MS = 2 * DAY_MS; // 每天同步一次的來源，超過 2 天沒更新算逾期

const taipeiDate = (d) => new Date(d.getTime() + TPE_MS).toISOString().slice(0, 10);
const atTaipei = (date, hhmm) => new Date(`${date}T${hhmm}:00+08:00`);
const prevDate = (date) => taipeiDate(new Date(atTaipei(date, '12:00').getTime() - DAY_MS));

function newsStatus(now, cfg, digest) {
  const base = { key: 'news', label: '📰 每日財經', expected: `每天 ${cfg.expected}`, lastSuccess: digest?.generatedAt ?? null };
  if (!cfg.enabled) return { ...base, state: 'paused', note: '⏸ 待接通（金十 Token、Notion）' };
  if (!digest) return { ...base, state: 'missing', note: '還沒有任何摘要' };
  const today = taipeiDate(now);
  const due = new Date(atTaipei(today, cfg.expected).getTime() + cfg.graceMinutes * 60000);
  const expectedDate = now >= due ? today : prevDate(today);
  const delayMinutes = Math.max(0, Math.round((Date.parse(digest.generatedAt) - atTaipei(digest.date, cfg.expected)) / 60000));
  if (digest.date >= expectedDate) return { ...base, state: 'ok', delayMinutes, note: `${digest.date} 的摘要，延遲 ${delayMinutes} 分鐘` };
  return { ...base, state: 'late', delayMinutes, note: `今天（${today}）的摘要還沒產生，最新是 ${digest.date}` };
}

function syncStatus(now, key, label, fetchedAt) {
  const base = { key, label, expected: '每天同步', lastSuccess: fetchedAt ?? null };
  if (!fetchedAt) return { ...base, state: 'missing', note: '還沒同步過' };
  if (now - Date.parse(fetchedAt) > STALE_SYNC_MS) return { ...base, state: 'late', note: '超過 2 天沒有同步' };
  return { ...base, state: 'ok', note: '' };
}

/**
 * @param {{now: Date, sources: {news: {enabled: boolean, expected: string, graceMinutes: number}},
 *          latestDigest: {date: string, generatedAt: string}|null,
 *          games: {fetchedAt?: string}, repos: {fetchedAt?: string, unclassified: string[]}}} input
 */
export function computeStatus({ now, sources, latestDigest, games, repos }) {
  const repoRow = syncStatus(now, 'repos', '🗂 repo 分類', repos?.fetchedAt);
  if (repoRow.state === 'ok' && repos.unclassified.length) {
    repoRow.state = 'warn';
    repoRow.note = `${repos.unclassified.length} 個新 repo 尚未分類：${repos.unclassified.join('、')}`;
  }
  const rows = [
    newsStatus(now, sources.news, latestDigest),
    syncStatus(now, 'games', '🎮 遊戲清單', games?.fetchedAt),
    repoRow,
  ];
  const problems = rows.filter((r) => ['late', 'missing', 'warn'].includes(r.state)).map((r) => `${r.label}：${r.note}`);
  return { checkedAt: now.toISOString(), sources: rows, problems };
}
