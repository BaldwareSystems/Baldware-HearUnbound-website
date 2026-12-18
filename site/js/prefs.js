/* Display choices (language, light/dark, motion) and the menu for phones and tablets.
   Choices are saved in this browser only (localStorage), never sent anywhere.
   Spanish: every piece of visible text is looked up in js/i18n-es.js. Anything not in
   the dictionary (the logo, manufacturer and model names) stays as it is. */
(function () {
  var d = document.documentElement;
  var save = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var state = {
    theme: d.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
    motion: d.getAttribute('data-motion') === 'off' ? 'off' : 'on',
    lang: d.getAttribute('lang') === 'es' ? 'es' : 'en'
  };
  var groups = [], pills = [];

  var I = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path class="m1" d="M4 7h16"/><path class="m2" d="M4 12h16"/><path class="m3" d="M4 17h16"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>'
  };

  function opt(pref, v, inner, label) {
    return '<button type="button" data-pref="' + pref + '" data-v="' + v + '"' +
      (label ? ' aria-label="' + label + '" title="' + label + '"' : '') + '>' + inner + '</button>';
  }
  function prefsHTML(full) {
    return '<div class="pf"><span class="pf-l">Language</span><div class="seg2" role="group" aria-label="Language">' +
        '<span data-no-i18n>' + opt('lang', 'en', 'English') + opt('lang', 'es', 'Español') + '</span></div></div>' +
      '<div class="pf"><span class="pf-l">Appearance</span><div class="seg2" role="group" aria-label="Appearance">' +
        (full ? opt('theme', 'light', I.sun + '<span>Light</span>') + opt('theme', 'dark', I.moon + '<span>Dark</span>')
              : opt('theme', 'light', I.sun, 'Light mode') + opt('theme', 'dark', I.moon, 'Dark mode')) + '</div></div>' +
      '<div class="pf"><span class="pf-l">Motion</span><div class="seg2" role="group" aria-label="Motion">' +
        opt('motion', 'on', 'On') + opt('motion', 'off', 'Off') + '</div></div>';
  }
  function makeGroup(full) {
    var g = document.createElement('div');
    g.className = 'prefs' + (full ? ' prefs-full' : ' prefs-bar');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', 'Display settings');
    g.innerHTML = prefsHTML(full);
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-pref]');
      if (b) set(b.getAttribute('data-pref'), b.getAttribute('data-v'));
    });
    groups.push(g);
    return g;
  }

  function sync() {
    groups.forEach(function (g) {
      g.querySelectorAll('button[data-pref]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(state[b.getAttribute('data-pref')] === b.getAttribute('data-v')));
      });
    });
    pills.forEach(function (p) {
      var toEs = state.lang !== 'es';
      p.querySelector('span').textContent = toEs ? 'Español' : 'English';
      p.setAttribute('aria-label', toEs ? 'Ver esta página en español' : 'View this page in English');
      p.setAttribute('lang', toEs ? 'es' : 'en');
    });
  }

  function set(pref, v) {
    if (state[pref] === v) return;
    state[pref] = v;
    save('hu-' + pref, v);
    if (pref === 'theme') d.setAttribute('data-theme', v);
    if (pref === 'motion') d.setAttribute('data-motion', v);
    if (pref === 'lang') setLang(v);
    sync();
    window.dispatchEvent(new CustomEvent('hu:prefs', { detail: { pref: pref, value: v } }));
  }

  /* ---------- desktop: compact controls in the top bar ---------- */
  var util = document.querySelector('.util');
  if (util) util.appendChild(makeGroup(false));

  /* ---------- phones and tablets: language button and menu in the header ---------- */
  var header = document.querySelector('header.site');
  var acts = header && header.querySelector('.h-actions');
  if (header && acts) {
    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'lang-pill';
    pill.setAttribute('data-no-i18n', '');
    pill.innerHTML = I.globe + '<span></span>';
    pill.addEventListener('click', function () { set('lang', state.lang === 'es' ? 'en' : 'es'); });
    pills.push(pill);
    acts.appendChild(pill);

    var mb = document.createElement('button');
    mb.type = 'button';
    mb.className = 'menu-btn';
    mb.setAttribute('aria-expanded', 'false');
    mb.setAttribute('aria-controls', 'mnav');
    mb.innerHTML = I.menu + '<span>Menu</span>';
    acts.appendChild(mb);

    var panel = document.createElement('div');
    panel.className = 'mnav';
    panel.id = 'mnav';
    panel.hidden = true;
    var nav = header.querySelector('nav.main');
    if (nav) {
      var mn = document.createElement('nav');
      mn.setAttribute('aria-label', 'Menu');
      nav.querySelectorAll('a').forEach(function (a) { mn.appendChild(a.cloneNode(true)); });
      panel.appendChild(mn);
    }
    var cta = acts.querySelector('.btn');
    if (cta) { var c = cta.cloneNode(true); c.className = 'btn btn-gold mnav-cta'; panel.appendChild(c); }
    var tel = acts.querySelector('.tel');
    if (tel) { var t = tel.cloneNode(true); t.className = 'mnav-tel'; panel.appendChild(t); }
    var h = document.createElement('p');
    h.className = 'mnav-h';
    h.textContent = 'Display settings';
    panel.appendChild(h);
    panel.appendChild(makeGroup(true));
    header.appendChild(panel);

    var open = function (on) {
      panel.hidden = !on;
      mb.setAttribute('aria-expanded', String(on));
      document.body.classList.toggle('menu-open', on);
      if (on) { var f = panel.querySelector('a,button'); if (f) f.focus(); }
    };
    mb.addEventListener('click', function () { open(panel.hidden); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { open(false); mb.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !header.contains(e.target)) open(false);
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 1180 && !panel.hidden) open(false); });
  }

  /* ---------- Spanish ---------- */
  var dict = null, rules = [], obs = null, loading = false, waiting = [];
  var ORIG = new Map(), LAST = new Map(), AORIG = new Map(), SPLIT = new Map(), META = null, TITLE = null;
  var ATTRS = ['aria-label', 'alt', 'title', 'placeholder', 'aria-valuetext'];
  var norm = function (s) { return s.replace(/\s+/g, ' ').trim(); };
  var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function T(s) {
    if (!s) return null;
    if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
    for (var i = 0; i < rules.length; i++) {
      var m = s.match(rules[i][0]);
      if (m) return rules[i][1](m, function (x) { var r = T(x); return r == null ? x : r; });
    }
    return null;
  }
  function skipped(el) { return !el || el.closest('script,style,textarea,[data-no-i18n],.intro .l1,.intro .l2'); }
  function doText(n) {
    var raw = n.nodeValue;
    if (LAST.get(n) === raw) return;
    var k = norm(raw);
    if (!k || !/[A-Za-z]/.test(k) || skipped(n.parentElement)) return;
    var es = T(k);
    if (es == null) return;
    var v = raw.match(/^\s*/)[0] + es + raw.match(/\s*$/)[0];
    ORIG.set(n, raw); LAST.set(n, v); n.nodeValue = v;
  }
  function doAttr(el, a) {
    if (!el.hasAttribute(a) || skipped(el)) return;
    var raw = el.getAttribute(a), rec = AORIG.get(el) || {};
    if (rec[a] && rec[a].last === raw) return;
    var es = T(norm(raw));
    if (es == null) return;
    rec[a] = { orig: raw, last: es }; AORIG.set(el, rec);
    el.setAttribute(a, es);
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) doText(n);
    ATTRS.forEach(function (a) {
      if (root.hasAttribute && root.hasAttribute(a)) doAttr(root, a);
      root.querySelectorAll('[' + a + ']').forEach(function (el) { doAttr(el, a); });
    });
  }
  function splitLines() {
    // the intro headline is split into one span per word for its animation
    document.querySelectorAll('.intro .l1, .intro .l2').forEach(function (el) {
      if (SPLIT.has(el)) return;
      var es = T(norm(el.textContent));
      if (es == null) return;
      SPLIT.set(el, el.innerHTML);
      el.innerHTML = es.split(' ').map(function (w) { return '<span class="w"><span>' + esc(w) + '</span></span>'; }).join(' ');
    });
  }
  function translateAll() {
    splitLines();
    walk(document.body);
    if (TITLE == null) { var tt = T(norm(document.title)); if (tt != null) { TITLE = document.title; document.title = tt; } }
    var md = document.querySelector('meta[name="description"]');
    if (md && META == null) { var mt = T(norm(md.getAttribute('content') || '')); if (mt != null) { META = md.getAttribute('content'); md.setAttribute('content', mt); } }
  }
  function restoreAll() {
    ORIG.forEach(function (raw, n) { if (n.nodeValue === LAST.get(n)) n.nodeValue = raw; });
    ORIG.clear(); LAST.clear();
    AORIG.forEach(function (rec, el) { for (var a in rec) if (el.getAttribute(a) === rec[a].last) el.setAttribute(a, rec[a].orig); });
    AORIG.clear();
    SPLIT.forEach(function (html, el) { el.innerHTML = html; });
    SPLIT.clear();
    if (TITLE != null) { document.title = TITLE; TITLE = null; }
    var md = document.querySelector('meta[name="description"]');
    if (md && META != null) { md.setAttribute('content', META); META = null; }
  }
  function observe(on) {
    if (!on) { if (obs) obs.disconnect(); return; }
    if (!obs) obs = new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        if (r.type === 'childList') r.addedNodes.forEach(walk);
        else if (r.type === 'characterData') doText(r.target);
        else if (r.type === 'attributes') doAttr(r.target, r.attributeName);
      });
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function reveal() { d.classList.remove('i18n-wait'); }
  function withDict(cb) {
    if (dict) return cb();
    waiting.push(cb);
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = 'js/i18n-es.js';
    s.onload = function () {
      var L = window.HU_I18N || {};
      dict = L.es || {}; rules = L.rules || [];
      waiting.splice(0).forEach(function (f) { f(); });
    };
    s.onerror = function () { loading = false; waiting.length = 0; reveal(); };
    document.head.appendChild(s);
  }
  function setLang(v) {
    d.setAttribute('lang', v);
    if (v === 'es') withDict(function () { if (state.lang !== 'es') return; translateAll(); observe(true); reveal(); });
    else { observe(false); restoreAll(); reveal(); }
  }

  sync();
  if (state.lang === 'es') setLang('es');
})();
