// 入口網站唯一的 JS：相對時間、深淺色切換、財經類別篩選、「今天還沒產生」提示。沒有它頁面一樣能看。
(() => {
  const TPE = 8 * 3600e3;
  const taipeiDate = (d) => new Date(d.getTime() + TPE).toISOString().slice(0, 10);

  // 1. 相對時間：<time class="ago" datetime="ISO"> → 「N 分鐘前」，滑鼠移上去看完整時間
  const fmt = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  function ago(t) {
    const min = Math.round((Date.now() - t) / 60000);
    if (min < 1) return '剛剛';
    if (min < 60) return `${min} 分鐘前`;
    if (min < 48 * 60) return `${Math.round(min / 60)} 小時前`;
    return `${Math.round(min / 1440)} 天前`;
  }
  function tick() {
    for (const el of document.querySelectorAll('time.ago')) {
      const t = Date.parse(el.getAttribute('datetime'));
      if (Number.isNaN(t)) continue;
      el.textContent = `${fmt.format(t)}（${ago(t)}）`;
      el.title = new Date(t).toString();
    }
  }
  tick();
  setInterval(tick, 60000);

  // 2. 深淺色：預設跟系統，按鈕在 淺 → 深 → 跟系統 之間切換
  const order = ['light', 'dark', ''];
  document.querySelector('.theme-toggle')?.addEventListener('click', () => {
    const next = order[(order.indexOf(document.documentElement.dataset.theme || '') + 1) % order.length];
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  });

  // 3. 財經類別篩選
  for (const chip of document.querySelectorAll('.chip')) {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.filter;
      for (const c of document.querySelectorAll('.chip')) c.classList.toggle('on', c === chip);
      for (const it of document.querySelectorAll('.news-item')) it.hidden = Boolean(cat) && it.dataset.cat !== cat;
    });
  }

  // 4. 每日財經首頁：顯示的不是今天的摘要時，加上提示
  const meta = document.querySelector('.news-meta[data-digest-date]');
  const banner = document.querySelector('.stale-banner');
  if (meta && banner && location.pathname.replace(/\/$/, '').endsWith('/news')) {
    const shown = meta.dataset.digestDate;
    const today = taipeiDate(new Date());
    if (shown !== today) {
      banner.textContent = `⚠️ 今日摘要尚未產生（每天 08:10 更新），以下是 ${shown} 的內容`;
      banner.hidden = false;
    }
  }
})();
