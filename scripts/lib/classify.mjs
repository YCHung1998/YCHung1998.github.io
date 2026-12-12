// 把 GitHub 公開 repo 分到「展示／遊戲／別處展示／刻意不展示／尚未分類」其中一類。
// 規則（2026-12-12 Eason 拍板）：只有願意展示的才上網站；其他 repo 要明確列在 hidden，
// 新開的 repo 若哪邊都不在，就回報 unclassified，讓系統狀態頁提醒。

const lc = (s) => String(s).toLowerCase();

/**
 * @param {{name: string, fork?: boolean}[]} repos   GitHub 公開 repo
 * @param {{pagesBase: string, groups: {items?: {repo?: string}[]}[], elsewhere?: string[], hidden?: string[]}} config  site/data/projects.json
 * @param {{url: string}[]} games   game-portal 的 games.json；Pages 網址在裡面的 repo 視為「透過遊戲區展示」
 */
export function classifyRepos(repos, config, games) {
  const buckets = {
    shown: config.groups.flatMap((g) => (g.items ?? []).filter((i) => i.repo).map((i) => i.repo)),
    elsewhere: config.elsewhere ?? [],
    hidden: config.hidden ?? [],
  };
  const owner = new Map();
  for (const [bucket, names] of Object.entries(buckets)) {
    for (const n of names) {
      if (owner.has(lc(n)) && owner.get(lc(n)) !== bucket) {
        throw new Error(`projects.json 設定錯誤：${n} 同時出現在 ${owner.get(lc(n))} 和 ${bucket}`);
      }
      owner.set(lc(n), bucket);
    }
  }
  const gameUrls = new Set(games.map((g) => lc(String(g.url).replace(/\/?$/, '/'))));
  const out = { shown: [], viaGames: [], elsewhere: [], hidden: [], unclassified: [], missing: [] };
  const seen = new Set();
  for (const r of repos) {
    seen.add(lc(r.name));
    const b = owner.get(lc(r.name));
    if (b) out[b].push(r.name);
    else if (gameUrls.has(lc(`${config.pagesBase}${r.name}/`))) out.viaGames.push(r.name);
    else out.unclassified.push(r.name);
  }
  for (const names of Object.values(buckets)) for (const n of names) if (!seen.has(lc(n))) out.missing.push(n);
  return out;
}
