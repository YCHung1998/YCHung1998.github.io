// 測試用資料來源：讀 fixtures/sample-flash.json（合成資料，非真實新聞）。
import { readFileSync } from 'node:fs';
import { normalizeFlash } from '../normalize.mjs';

export async function fetchFlashes(window, { file = new URL('../../fixtures/sample-flash.json', import.meta.url) } = {}) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const items = raw.data.map(normalizeFlash).filter(Boolean);
  return { items, pages: 1, truncated: false };
}
