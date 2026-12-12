// 新聞時間範圍：前一天 18:00 → 當天 08:00（Asia/Taipei，UTC+8，無日光節約）。
// 金十時間是北京時間，也是 UTC+8，所以不需換算時區。

const OFFSET_MS = 8 * 3600 * 1000;
const MODES = new Set(['daily', 'monday-from-friday']);

const pad = (n) => String(n).padStart(2, '0');

/** 台北時間某日某時 → Date */
function taipei(dateStr, hour) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour) - OFFSET_MS);
}

/** Date → 台北日曆日期 YYYY-MM-DD */
export function todayInTaipei(now = new Date()) {
  const t = new Date(now.getTime() + OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

function shiftDays(dateStr, days) {
  return todayInTaipei(new Date(taipei(dateStr, 12).getTime() + days * 86400000));
}

/**
 * @param {string} dateStr 目標日（台北），例如 '2026-12-12' → 範圍 12/11 18:00 ~ 12/12 08:00
 * @param {{weekendMode?: 'daily'|'monday-from-friday'}} opts
 *   monday-from-friday：週一改從上週五 18:00 起算（週末規則待 Eason 決定，預設 daily）
 * @returns {{start: Date, end: Date, label: string}} 半開區間 [start, end)
 */
export function newsWindow(dateStr, { weekendMode = 'daily' } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error(`日期格式須為 YYYY-MM-DD：${dateStr}`);
  if (!MODES.has(weekendMode)) throw new Error(`未知的 weekendMode：${weekendMode}`);
  const isMonday = taipei(dateStr, 12).getUTCDay() === 1;
  const back = weekendMode === 'monday-from-friday' && isMonday ? 3 : 1;
  const startDate = shiftDays(dateStr, -back);
  return {
    start: taipei(startDate, 18),
    end: taipei(dateStr, 8),
    label: `${startDate} 18:00 → ${dateStr} 08:00`,
  };
}
