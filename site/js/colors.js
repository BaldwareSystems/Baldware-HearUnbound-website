/* Color swatches: on the product page and on the home page lineup cards.
   Choosing a color swaps in the manufacturer's photo of that color, and the
   "Schedule" and "Learn more" links carry the color along. */
(function () {
  var AIDS = window.HU_AIDS || [];
  var byId = {};
  AIDS.forEach(function (a) { byId[a.id] = a; });
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function setParam(a, key, val) {
    if (!a) return;
    var raw = a.getAttribute('href'), hash = '';
    var i = raw.indexOf('#'); if (i > -1) { hash = raw.slice(i); raw = raw.slice(0, i); }
    var parts = raw.split('?'), q = new URLSearchParams(parts[1] || '');
    if (val) q.set(key, val); else q.delete(key);
    var s = q.toString();
    a.setAttribute('href', parts[0] + (s ? '?' + s : '') + hash);
  }
  function swap(img, src, alt) {
    if (!img) return;
    if (img.getAttribute('src') === src) return;
    img.classList.add('swapping');
    var done = function () { img.classList.remove('swapping'); img.removeEventListener('load', done); };
    img.addEventListener('load', done);
    img.src = src;
    img.alt = alt;
    img.hidden = false;
    setTimeout(done, 600);
  }
  function press(row, btn) {
    row.querySelectorAll('.sw').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
  }

  /* ---------- product page ---------- */
  document.querySelectorAll('.pd[data-aid]').forEach(function (sec) {
    var a = byId[sec.dataset.aid]; if (!a) return;
    var row = sec.querySelector('.sw-row'); if (!row) return;
    var img = sec.querySelector('.pd-img'), lbl = sec.querySelector('.pd-cl b'), sched = sec.querySelector('[data-sched]');
    function choose(btn) {
      var name = btn.dataset.color;
      press(row, btn);
      swap(img, btn.dataset.src, a.name + ' in ' + name);
      if (lbl) lbl.textContent = name;
      setParam(sched, 'color', name);
    }
    row.addEventListener('click', function (e) { var b = e.target.closest('.sw'); if (b) choose(b); });
    // arrive with a color chosen on a lineup card
    var q = new URLSearchParams(location.search).get('color');
    if (q && location.hash === '#' + a.id) {
      var m = [].filter.call(row.querySelectorAll('.sw'), function (b) { return b.dataset.color === q; })[0];
      if (m) choose(m);
    }
  });

  /* ---------- home page lineup cards ---------- */
  var MAX = 7;
  AIDS.forEach(function (a) {
    var card = document.getElementById(a.card);
    if (!card || a.colors.length < 2) return;
    var vis = card.querySelector('.ha-vis'), foot = card.querySelector('.ha-foot'), more = card.querySelector('.ha-more');
    var shot = el('img', 'ha-color');
    shot.hidden = true;
    shot.alt = '';
    shot.decoding = 'async';
    vis.appendChild(shot);
    var wrap = el('div', 'ha-colors');
    var head = el('p', 'ha-cl');
    head.appendChild(el('span', null, 'Colors'));
    var cur = el('b', null, '');
    cur.setAttribute('data-no-i18n', '');
    head.appendChild(cur);
    wrap.appendChild(head);
    var row = el('div', 'sw-row sm');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', a.model + ' colors');
    a.colors.slice(0, MAX).forEach(function (c) {
      var b = el('button', 'sw' + (c[2].toLowerCase() === '#ffffff' ? ' sw-light' : ''));
      b.type = 'button';
      b.style.setProperty('--c', c[2]);
      b.dataset.color = c[0];
      b.dataset.src = 'assets/ha/colors/' + c[1] + '.webp';
      b.setAttribute('aria-pressed', String(c[0] === a.def));
      b.setAttribute('aria-label', c[0]);
      b.title = c[0];
      b.appendChild(el('i'));
      row.appendChild(b);
    });
    if (a.colors.length > MAX) {
      var plus = el('a', 'sw-more', '+' + (a.colors.length - MAX));
      plus.href = 'hearing-aids.html#' + a.id;
      plus.setAttribute('aria-label', 'See all ' + a.colors.length + ' colors');
      row.appendChild(plus);
    }
    wrap.appendChild(row);
    card.querySelector('.ha-body').insertBefore(wrap, foot);
    if (a.def) cur.textContent = a.def;
    row.addEventListener('click', function (e) {
      var b = e.target.closest('.sw'); if (!b) return;
      press(row, b);
      vis.querySelectorAll(':scope > img:not(.ha-color)').forEach(function (p) { p.hidden = true; });
      vis.classList.add('show-color');
      swap(shot, b.dataset.src, a.name + ' in ' + b.dataset.color);
      cur.textContent = b.dataset.color;
      card.dataset.color = b.dataset.color;
      setParam(more, 'color', b.dataset.color);
    });
  });
  // the hearing aid chosen on a card also remembers its color for the scheduling page
  window.huSelectedColor = function () {
    var c = document.querySelector('.ha.sel');
    return c && c.dataset.color ? c.dataset.color : '';
  };
})();
