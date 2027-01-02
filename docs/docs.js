/* Docs page behavior: menu height, section finder, scroll position, copy buttons, world filter. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // The top menu is added by nav.js and sticks: keep headings and the side menu clear of it.
  var nav = $('.os-nav-wrap');
  function size() { if (nav) document.documentElement.style.setProperty('--nav-h', nav.offsetHeight + 'px'); }
  size(); window.addEventListener('resize', size);
  window.addEventListener('load', function () {
    size();
    var t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) t.scrollIntoView();
  });

  function copy(text, el) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      var was = el.textContent; el.classList.add('copied'); el.textContent = 'Copied';
      el.style.minWidth = el.dataset.w || ''; setTimeout(function () { el.textContent = was; el.classList.remove('copied'); el.style.minWidth = ''; }, 1100);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (b && !b.classList.contains('copied')) { b.dataset.w = b.offsetWidth + 'px'; copy(b.getAttribute('data-copy'), b); }
  });
  all('.main pre').forEach(function (pre) {
    var w = document.createElement('div'); w.className = 'pre-wrap'; pre.parentNode.insertBefore(w, pre); w.appendChild(pre);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pre-copy'; b.textContent = 'Copy';
    b.addEventListener('click', function () { if (!b.classList.contains('copied')) copy(pre.innerText, b); });
    w.appendChild(b);
  });

  var chips = $('#worldChips');
  if (chips) chips.addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    all('.chip', chips).forEach(function (x) { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); });
    all('#worldTable tr[data-era]').forEach(function (r) { r.hidden = !!c.dataset.era && r.dataset.era !== c.dataset.era; });
  });

  var side = $('#sidebar'), toggle = $('#sideToggle'), search = $('#sideSearch');
  if (!side) return;
  function open(on) { side.classList.toggle('open', on); toggle.setAttribute('aria-expanded', on); toggle.textContent = on ? 'Close' : 'Sections'; }
  toggle.addEventListener('click', function () { open(!side.classList.contains('open')); });
  side.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });

  var none = document.createElement('p'); none.className = 'side-none'; none.textContent = 'No section matches.'; none.hidden = true; side.appendChild(none);
  search.addEventListener('input', function () {
    var q = search.value.trim().toLowerCase(), hits = 0, title = null, shown = 0;
    all('.section-title, a', side).forEach(function (el) {
      if (el.tagName !== 'A') { if (title) title.hidden = !shown; title = el; shown = 0; return; }
      el.hidden = !!q && el.textContent.toLowerCase().indexOf(q) < 0;
      if (!el.hidden) { shown++; hits++; }
    });
    if (title) title.hidden = !shown;
    none.hidden = hits > 0;
  });

  var links = {}; all('a[href^="#"]', side).forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var secs = all('.main section[id]').filter(function (s) { return links[s.id]; }), now = null, queued = false;
  function spy() {
    queued = false; var cur = null, y = (nav ? nav.offsetHeight : 0) + 80;
    for (var i = 0; i < secs.length; i++) { if (secs[i].getBoundingClientRect().top <= y) cur = secs[i]; else break; }
    var a = cur && links[cur.id]; if (a === now) return;
    if (now) { now.classList.remove('active'); now.removeAttribute('aria-current'); }
    now = a; if (!a) return;
    a.classList.add('active'); a.setAttribute('aria-current', 'location');
    var r = a.getBoundingClientRect(), b = side.getBoundingClientRect();
    if (b.height && (r.top < b.top + 40 || r.bottom > b.bottom - 40)) side.scrollTop += r.top - b.top - b.height / 2;
  }
  window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });
  spy();
})();
