(function () {
  var root = document.documentElement;

  // Theme toggle: system by default, remembers an explicit choice.
  try { var saved = localStorage.getItem('theme'); if (saved) root.dataset.theme = saved; } catch (e) {}
  var btn = document.querySelector('.theme-btn');
  if (btn) {
    var label = function () {
      var dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      btn.textContent = dark ? '淺色模式' : '深色模式';
      return dark;
    };
    label();
    btn.addEventListener('click', function () {
      var next = label() ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      label();
    });
  }

  // Highlight the section currently in view in the side nav.
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if ('IntersectionObserver' in window && links.length) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && byId[en.target.id]) {
          links.forEach(function (a) { a.classList.remove('active'); });
          byId[en.target.id].classList.add('active');
        }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  // Copy buttons (private page interview scripts).
  document.querySelectorAll('.copy').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = document.getElementById(b.dataset.target);
      var text = Array.prototype.map.call(el.querySelectorAll('p'), function (p) { return p.textContent; }).join('\n\n');
      var fallback = function () {
        var r = document.createRange(); r.selectNodeContents(el);
        var s = getSelection(); s.removeAllRanges(); s.addRange(r);
        b.textContent = '已選取，請按複製';
      };
      try {
        navigator.clipboard.writeText(text).then(function () {
          b.textContent = '已複製';
          setTimeout(function () { b.textContent = '複製'; }, 1800);
        }, fallback);
      } catch (e) { fallback(); }
    });
  });
})();
