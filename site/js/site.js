/* Shared on every page: the announcement bar, the email chooser and the Founders Rate pop-up.
   Nothing here is saved or sent anywhere. The pop-up remembers it was shown for this visit only
   (sessionStorage), so it never appears twice in one visit. */
(function () {
  var d = document;
  var reduced = function () { return !!(window.huReduced && window.huReduced()); };
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var sget = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  var sset = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };

  /* ---------- announcement bar ---------- */
  var promo = d.getElementById('promo');
  if (promo && !promo.dataset.wired) {
    promo.dataset.wired = '1';
    var pc = promo.querySelector('.close');
    if (pc) pc.addEventListener('click', function () { promo.remove(); });
  }

  /* ---------- a small accessible dialog used by the email chooser and the pop-up ---------- */
  var openDlg = null;
  function dialog(cls, label, build) {
    var wrap = el('div', 'dlg ' + cls);
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', label);
    var scrim = el('div', 'dlg-scrim');
    var box = el('div', 'dlg-box');
    box.tabIndex = -1;
    var x = el('button', 'dlg-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    box.appendChild(x);
    build(box);
    wrap.appendChild(scrim);
    wrap.appendChild(box);
    var opener = d.activeElement;
    function close() {
      if (!wrap.isConnected) return;
      wrap.remove();
      d.body.classList.remove('dlg-open');
      d.removeEventListener('keydown', key, true);
      openDlg = null;
      if (opener && opener.focus && opener.isConnected) opener.focus({ preventScroll: true });
      if (wrap.onclose) wrap.onclose();
    }
    function key(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = [].slice.call(box.querySelectorAll('a[href],button:not([disabled]),input,select,textarea')).filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (d.activeElement === first || d.activeElement === box)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    x.addEventListener('click', close);
    scrim.addEventListener('click', close);
    if (openDlg) openDlg.close();
    d.body.appendChild(wrap);
    d.body.classList.add('dlg-open');
    d.addEventListener('keydown', key, true);
    var first = box.querySelector('[data-autofocus]') || box;
    first.focus({ preventScroll: true });
    openDlg = { close: close, el: wrap };
    wrap.close = close;
    return wrap;
  }

  /* ---------- email chooser ----------
     Phones hand email links to their mail app. Many desktop computers have no mail app set up,
     so a plain email link does nothing there. On desktop we offer Gmail, Outlook, Yahoo, the
     computer's own email app, or copying the address and message. */
  var TO = 'info@hearunbound.com';
  var touch = function () {
    return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  };
  function parseMailto(href) {
    var m = String(href).replace(/^mailto:/i, '').split('?');
    var q = new URLSearchParams(m[1] || '');
    return { to: decodeURIComponent(m[0] || TO), subject: q.get('subject') || '', body: q.get('body') || '' };
  }
  function mailto(to, s, b) {
    return 'mailto:' + to + (s || b ? '?' : '') + (s ? 'subject=' + encodeURIComponent(s) : '') + (s && b ? '&' : '') + (b ? 'body=' + encodeURIComponent(b) : '');
  }
  function copyText(text, btn, done) {
    var label = btn.querySelector('b') || btn;
    var old = label.textContent;
    var ok = function () { label.textContent = done; setTimeout(function () { label.textContent = old; }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () {});
  }
  var ICON = {
    gmail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M3 6.5l9 6.5 9-6.5V18a1.5 1.5 0 01-1.5 1.5H18V10l-6 4.3L6 10v9.5H4.5A1.5 1.5 0 013 18z"/><path fill="#FBBC04" d="M18 10v9.5h1.5A1.5 1.5 0 0021 18V6.5z"/><path fill="#34A853" d="M3 6.5V18a1.5 1.5 0 001.5 1.5H6V10z"/><path fill="#C5221F" d="M3 6.5l9 6.5 9-6.5V6a1.5 1.5 0 00-2.4-1.2L12 9.7 5.4 4.8A1.5 1.5 0 003 6z"/></svg>',
    outlook: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="5" width="12" height="14" rx="1.5" fill="#28A8EA"/><path d="M9 9l6 4 6-4" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="3" y="7" width="10" height="10" rx="1.5" fill="#0A64AD"/><ellipse cx="8" cy="12" rx="2.4" ry="2.9" fill="none" stroke="#fff" stroke-width="1.6"/></svg>',
    yahoo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="#6001D2"/><path d="M7 8h2.3l1.9 4.3L13.1 8h2.2l-3.2 6.6V17h-2v-2.4z" fill="#fff"/><circle cx="16.6" cy="15.9" r="1.1" fill="#fff"/></svg>',
    app: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M3 7l9 5 9-5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/></svg>'
  };
  function chooser(to, subject, body) {
    var e = encodeURIComponent;
    var opts = [
      ['gmail', 'Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + e(to) + '&su=' + e(subject) + '&body=' + e(body)],
      ['outlook', 'Outlook', 'https://outlook.live.com/mail/0/deeplink/compose?to=' + e(to) + '&subject=' + e(subject) + '&body=' + e(body)],
      ['yahoo', 'Yahoo Mail', 'https://compose.mail.yahoo.com/?to=' + e(to) + '&subject=' + e(subject) + '&body=' + e(body)],
      ['app', 'Email app on this computer', mailto(to, subject, body)]
    ];
    var w = dialog('mailpick', 'mp-title', function (box) {
      box.appendChild(el('h2', 'mp-h', 'Send your email')).id = 'mp-title';
      box.appendChild(el('p', 'mp-sub', body ? 'Your message is ready. Choose how you would like to send it.' : 'Choose how you would like to email us.'));
      var addr = el('p', 'mp-to');
      addr.appendChild(el('span', null, 'To:'));
      var b = el('b', null, to); b.setAttribute('data-no-i18n', ''); addr.appendChild(b);
      box.appendChild(addr);
      var list = el('div', 'mp-list');
      opts.forEach(function (o, i) {
        var a = el('a', 'mp-opt');
        a.href = o[2];
        if (o[0] !== 'app') { a.target = '_blank'; a.rel = 'noopener'; }
        if (!i) a.setAttribute('data-autofocus', '');
        a.innerHTML = '<span class="mp-ic">' + ICON[o[0]] + '</span>';
        var t = el('b', null, o[1]);
        if (o[0] !== 'app') t.setAttribute('data-no-i18n', '');
        a.appendChild(t);
        if (o[0] !== 'app') { var s = el('span', 'sr-only', ' (opens in a new tab)'); a.appendChild(s); }
        a.addEventListener('click', function () { setTimeout(function () { if (w.close) w.close(); }, 150); });
        list.appendChild(a);
      });
      box.appendChild(list);
      var row = el('div', 'mp-copy');
      var c1 = el('button', 'mp-cbtn'); c1.type = 'button';
      c1.innerHTML = ICON.copy; c1.appendChild(el('b', null, 'Copy the email address'));
      c1.addEventListener('click', function () { copyText(to, c1, 'Copied'); });
      row.appendChild(c1);
      if (body) {
        var c2 = el('button', 'mp-cbtn'); c2.type = 'button';
        c2.innerHTML = ICON.copy; c2.appendChild(el('b', null, 'Copy my message'));
        c2.addEventListener('click', function () { copyText('To: ' + to + '\nSubject: ' + subject + '\n\n' + body, c2, 'Copied'); });
        row.appendChild(c2);
      }
      box.appendChild(row);
      box.appendChild(el('p', 'mp-fine', 'Gmail, Outlook and Yahoo open in a new tab, where you may need to sign in. Nothing is sent until you press send there.'));
    });
    return w;
  }
  // used by the scheduling page and the website assistant
  window.huDialog = dialog;
  window.huMail = {
    send: function (to, subject, body) {
      if (touch()) { window.location.href = mailto(to, subject, body); return 'app'; }
      chooser(to, subject, body);
      return 'chooser';
    }
  };
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || a.closest('.mailpick') || touch() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    var m = parseMailto(a.getAttribute('href'));
    chooser(m.to, m.subject, m.body);
  });

  /* ---------- Appointment requests go straight to our team (api/request.js) ----------
     Resolves true when the request was delivered. Anything else (no server, offline,
     not set up yet) resolves false, and the page falls back to preparing an email. */
  window.huSubmit = function (req) {
    if (!window.fetch) return Promise.resolve(false);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : 0;
    return fetch('/api/request', {
      method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req), signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return !!(j && j.ok); }, function () { return false; })
      .then(function (ok) { clearTimeout(timer); return ok; });
  };

  /* ---------- Founders Rate pop-up (home page and product page) ---------- */
  if (!d.body.hasAttribute('data-founders')) return;
  window.huFounders = function () {
    sset('hu-founders', 'seen');
    var w = dialog('founders', 'fr-title', function (box) {
      var top = el('div', 'fr-top');
      var shine = el('span', 'fr-shine'); shine.setAttribute('aria-hidden', 'true'); top.appendChild(shine);
      top.innerHTML = '<span class="fr-spark s1" aria-hidden="true"></span><span class="fr-spark s2" aria-hidden="true"></span><span class="fr-spark s3" aria-hidden="true"></span>';
      top.appendChild(el('p', 'fr-k', 'Founders Rate'));
      var amt = el('p', 'fr-amt');
      amt.innerHTML = '<span class="fr-cur">$</span>300<span class="fr-off">off</span>';
      amt.setAttribute('aria-hidden', 'true');
      top.appendChild(amt);
      var h = el('h2', 'fr-h', 'An additional $300 off any pair of hearing aids');
      h.id = 'fr-title';
      top.appendChild(h);
      box.appendChild(top);
      var body = el('div', 'fr-body');
      body.appendChild(el('p', 'fr-lead', 'Reserved for the first 10 sets of hearing aids ordered through Hear Unbound.'));
      body.appendChild(el('p', null, "Your feedback is incredibly important to us. After your 30-day trial, we'd love to hear how it went and, with your permission, share your story. Sharing is always optional and never required to receive the Founders Rate."));
      var go = el('a', 'btn btn-gold btn-glow fr-go', 'Claim my Founders Rate');
      go.href = 'schedule.html?founders=1';
      go.setAttribute('data-autofocus', '');
      body.appendChild(go);
      var later = el('button', 'fr-later', 'Maybe later');
      later.type = 'button';
      later.addEventListener('click', function () { w.close(); });
      body.appendChild(later);
      body.appendChild(el('p', 'fr-fine', "Available while the first 10 sets last. We'll confirm it's still available on your onboarding call."));
      box.appendChild(body);
    });
    w.onclose = function () { window.dispatchEvent(new CustomEvent('hu:founders-closed')); };
  };
  /* Show once per visit, when the visitor scrolls down to the end of the hearing aid models,
     where they're reading the last row of prices. [data-founders-at] marks that spot: the
     fine print under the lineup on the home page, the help band after the last model on the
     product page. A jump past it with a link doesn't count; scrolling through it does. */
  if (sget('hu-founders')) return;
  var end = d.querySelector('[data-founders-at]');
  if (!end) return;
  var fired = false, timer = 0, ticking = false;
  var busy = function () {
    var c = d.body.classList;
    return c.contains('chat-open') || c.contains('dlg-open') || c.contains('menu-open');
  };
  var top = function () { return end.getBoundingClientRect().top; };
  function show() {
    timer = 0;
    if (fired || sget('hu-founders')) return stop();
    if (top() >= innerHeight) return;            // scrolled back up above the end of the models
    if (busy()) { timer = setTimeout(show, 6000); return; }
    fired = true;
    stop();
    window.huFounders();
  }
  function check() {
    ticking = false;
    if (fired || timer) return;
    var r = end.getBoundingClientRect();
    if (r.top < innerHeight * 0.92 && r.bottom > 0) timer = setTimeout(show, 900);
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
  function stop() { removeEventListener('scroll', onScroll); }
  addEventListener('scroll', onScroll, { passive: true });
})();
