/* Guided scheduling chat. A scripted assistant (not a live person) that asks the same questions
   as the scheduling page, then hands the request to the visitor's email app. Nothing is saved or
   sent until the visitor presses send. The request email is always written in English for staff. */
(function () {
  var panel = document.getElementById('chatpanel');
  if (!panel) return;
  var log = panel.querySelector('.cp-log');
  var reply = panel.querySelector('.cp-reply');
  var restart = panel.querySelector('.cp-restart');
  var TO = 'info@hearunbound.com';
  var AREAS = {
    north: ['North of Orlando', 'Altamonte Springs and Winter Park'],
    west: ['West of Orlando', 'Clermont'],
    south: ['South of Orlando', 'Kissimmee']
  };
  var MODELS = {
    Phonak: ['Phonak Audéo EON 90'],
    Oticon: ['Oticon Reveal 1', 'Oticon Zeal 1'],
    ReSound: ['ReSound Sensia 960S'],
    Signia: ['Signia Pure Charge&Go MaX 7'],
    Widex: ['Widex Allure AI 440'],
    Starkey: ['Starkey Omega AI 24']
  };
  var data = {}, run = 0, started = false, opener = null;

  var reduced = function () { return !!(window.huReduced && window.huReduced()); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduced() ? 0 : ms); }); };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function toEnd() { log.scrollTop = log.scrollHeight; }
  function hold() { if (panel.contains(document.activeElement) || document.activeElement === document.body) panel.focus({ preventScroll: true }); }

  /* bot messages appear one at a time, after a short typing indicator */
  function say(msgs) {
    var id = run, i = 0;
    hold();
    return new Promise(function (done) {
      (function next() {
        if (id !== run) return done(false);
        if (i >= msgs.length) return done(true);
        var m = msgs[i++];
        var t = null;
        if (!reduced()) {
          t = el('div', 'cp-typing');
          t.setAttribute('aria-hidden', 'true');
          t.innerHTML = '<i></i><i></i><i></i>';
          log.appendChild(t); toEnd();
        }
        wait(t ? 550 : 0).then(function () {
          if (t) t.remove();
          if (id !== run) return done(false);
          var b = el('div', 'cp-msg');
          if (typeof m === 'string') b.textContent = m; else b.appendChild(m);
          log.appendChild(b); toEnd();
          wait(140).then(next);
        });
      })();
    });
  }
  function me(text) {
    log.appendChild(el('div', 'cp-msg me', text));
    toEnd();
  }
  function focusFirst(root) {
    var f = root.querySelector('button,a[href],input,select');
    if (f && !panel.hidden) f.focus({ preventScroll: true });
  }
  /* answer buttons; choosing one echoes it as the visitor's reply */
  function choices(list) {
    reply.innerHTML = '';
    var g = el('div', 'cp-choices');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', 'Your answer');
    list.forEach(function (c) {
      var b = el(c.href ? 'a' : 'button', 'cp-choice' + (c.primary ? ' primary' : '') + (c.sub ? ' wide' : ''));
      if (c.href) b.href = c.href; else b.type = 'button';
      if (c.sub) { b.appendChild(el('b', null, c.label)); b.appendChild(el('span', null, c.sub)); }
      else b.textContent = c.label;
      if (c.on) b.addEventListener('click', function () {
        if (!c.quiet) { reply.innerHTML = ''; me(c.label); }
        c.on(b);
      });
      g.appendChild(b);
    });
    reply.appendChild(g);
    focusFirst(g);
  }

  /* ---------- the conversation ---------- */
  function start() {
    run++;
    data = { aid: (window.huSelected && window.huSelected()) || '' };
    log.innerHTML = '';
    reply.innerHTML = '';
    restart.hidden = true;
    say(['Hi, welcome to Hear Unbound. I can help you schedule your hearing evaluation appointment in a few quick steps.']).then(function (ok) {
      if (ok) choices([
        { label: 'Schedule your appointment', primary: true, on: area },
        { label: 'I have a question first', on: question }
      ]);
    });
  }
  function question() {
    restart.hidden = false;
    say(['Our FAQ answers the most common questions. You can also email our digital team at info@hearunbound.com.']).then(function (ok) {
      if (ok) choices([
        { label: 'Schedule your appointment', primary: true, on: area },
        { label: 'Read the FAQ', href: 'faq.html' },
        { label: 'Email our team', href: 'mailto:' + TO + '?subject=Question%20for%20the%20Hear%20Unbound%20team' }
      ]);
    });
  }
  function area() {
    restart.hidden = false;
    say(['Which location is closest to you?']).then(function (ok) {
      if (ok) choices(Object.keys(AREAS).map(function (k) {
        return { label: AREAS[k][0], sub: AREAS[k][1], on: function () { data.area = k; experience(); } };
      }));
    });
  }
  function experience() {
    say(['Is this your first time considering hearing aids, or are you an experienced wearer?']).then(function (ok) {
      if (ok) choices([
        { label: 'First time', on: function () { data.exp = 'first'; firstTime(); } },
        { label: 'Experienced wearer', on: function () { data.exp = 'experienced'; maker(); } }
      ]);
    });
  }
  function firstTime() {
    var msgs = ['Welcome. Your provider will guide you through every step, starting with a complete hearing evaluation.'];
    if (data.aid) {
      var s = el('span');
      s.appendChild(el('span', null, "We'll include the hearing aid you selected on our page: "));
      s.appendChild(el('b', null, data.aid));
      msgs.push(s);
    }
    say(msgs).then(function (ok) { if (ok) evaluation(); });
  }
  function maker() {
    say(['Is there a certain manufacturer you prefer?']).then(function (ok) {
      if (!ok) return;
      var list = Object.keys(MODELS).map(function (m) {
        return { label: m, on: function () { data.maker = m; model(); } };
      });
      list.push({ label: 'No preference', on: function () { data.maker = ''; model(); } });
      choices(list);
    });
  }
  function model() {
    say(["Is there a certain model you're considering?"]).then(function (ok) {
      if (!ok) return;
      var names = data.maker ? MODELS[data.maker] : Object.keys(MODELS).reduce(function (a, k) { return a.concat(MODELS[k]); }, []);
      var list = names.map(function (n) { return { label: n, on: function () { data.aid = n; shared(); } }; });
      list.push({ label: 'Not sure yet', on: function () { data.aid = ''; shared(); } });
      choices(list);
    });
  }
  function shared() {
    say(["Thank you. We'll share this with your hearing care provider. No worries: they'll still make a recommendation based on your hearing loss and prescriptive needs."])
      .then(function (ok) { if (ok) evaluation(); });
  }
  function evaluation() {
    say(['Have you had a hearing evaluation in the last 6 months?']).then(function (ok) {
      if (ok) choices(['Yes', 'No', 'Not sure'].map(function (v) {
        return { label: v, on: function () { data.evaluation = v; afterEval(); } };
      }));
    });
  }
  function afterEval() {
    var msgs = ['Having this information can really streamline the conversation with your provider. At your appointment, they will still test your hearing and follow best practices, such as speech testing in each ear and speech-in-noise testing, which is extremely important for selecting the right product.'];
    if (data.evaluation === 'Yes') msgs.push("If you have a copy of your results, bring it to your appointment. Please don't share medical records in this chat.");
    msgs.push('Last step: how should our digital team reach you?');
    say(msgs).then(function (ok) { if (ok) contact(); });
  }

  /* ---------- contact details ---------- */
  var FORM =
    '<div class="cp-errors" role="alert" tabindex="-1" hidden></div>' +
    '<div class="cp-field"><label for="cp-name">Your name</label><input id="cp-name" type="text" autocomplete="name" maxlength="80" required></div>' +
    '<div class="cp-field"><label for="cp-phone">Phone</label><input id="cp-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" required></div>' +
    '<div class="cp-field"><label for="cp-email">Email <span class="optl">Optional</span></label><input id="cp-email" type="email" autocomplete="email" maxlength="120"></div>' +
    '<fieldset class="cp-field"><legend>Best way to reach you</legend><div class="cp-seg">' +
      '<label><input type="radio" name="cp-contact" value="Phone call" checked><span>Call</span></label>' +
      '<label><input type="radio" name="cp-contact" value="Text message"><span>Text</span></label>' +
      '<label><input type="radio" name="cp-contact" value="Email"><span>Email</span></label>' +
    '</div></fieldset>' +
    '<div class="cp-field"><label for="cp-time">Best time</label><select id="cp-time"><option value="Any time">Any time</option><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening">Evening</option></select></div>' +
    '<label class="cp-chk"><input type="checkbox" id="cp-consent" required><span>I agree that Hear Unbound\'s digital team may contact me by phone, text or email about scheduling my hearing evaluation. Consent is not a condition of purchase. Message and data rates may apply. I have read the <a href="privacy.html">Privacy Policy</a>.</span></label>' +
    '<button type="submit" class="btn btn-gold cp-send">Send my appointment request</button>' +
    '<p class="cp-fine">This opens your email app with your request ready to send to info@hearunbound.com.</p>';

  function contact() {
    reply.innerHTML = '';
    var f = el('form', 'cp-msg cp-form');
    f.noValidate = true;
    f.setAttribute('aria-label', 'Your contact details');
    f.innerHTML = FORM;
    log.appendChild(f);
    f.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') e.target.setAttribute('aria-invalid', 'false'); });
    f.addEventListener('submit', function (e) { e.preventDefault(); send(f); });
    f.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    var n = f.querySelector('#cp-name');
    if (n && !panel.hidden) n.focus({ preventScroll: true });
  }

  function send(f) {
    var q = function (s) { return f.querySelector(s); };
    var name = q('#cp-name'), phone = q('#cp-phone'), email = q('#cp-email'), consent = q('#cp-consent');
    var v = function (x) { return String(x.value || '').trim(); };
    var how = (f.querySelector('input[name="cp-contact"]:checked') || {}).value || 'Phone call';
    var errs = [], bad = function (x, on) { x.setAttribute('aria-invalid', on ? 'true' : 'false'); };

    bad(name, !v(name)); if (!v(name)) errs.push([name, 'Enter your name.']);
    var digits = v(phone).replace(/\D/g, '');
    var pBad = digits.length < 10 || digits.length > 11;
    bad(phone, pBad); if (pBad) errs.push([phone, 'Enter a 10-digit phone number.']);
    var eBad = v(email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v(email));
    var eMissing = how === 'Email' && !v(email);
    bad(email, eBad || eMissing);
    if (eBad) errs.push([email, 'Check the email address.']);
    else if (eMissing) errs.push([email, 'Add an email address, or choose call or text.']);
    if (!consent.checked) errs.push([consent, 'Check the box to agree to be contacted.']);

    var box = q('.cp-errors');
    if (errs.length) {
      box.innerHTML = '';
      box.appendChild(el('p', null, errs.length === 1 ? 'One thing to fix before sending:' : errs.length + ' things to fix before sending:'));
      var ul = el('ul');
      errs.forEach(function (er) { ul.appendChild(el('li', null, er[1])); });
      box.appendChild(ul);
      box.hidden = false;
      box.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      box.focus({ preventScroll: true });
      return;
    }
    box.hidden = true;

    var a = AREAS[data.area];
    var lines = [
      'Hello Hear Unbound,',
      '',
      "I'd like to schedule a hearing evaluation appointment.",
      '',
      'Area: ' + a[0] + ' (' + a[1] + ')',
      'Hearing aid experience: ' + (data.exp === 'experienced' ? 'Experienced hearing aid wearer' : 'First time considering hearing aids')
    ];
    if (data.exp === 'experienced') lines.push('Preferred manufacturer: ' + (data.maker || 'No preference'));
    lines.push(
      'Model considering: ' + (data.aid || 'Not sure yet'),
      'Hearing evaluation in the last 6 months: ' + data.evaluation,
      'Name: ' + v(name),
      'Phone: ' + v(phone),
      'Email: ' + (v(email) || 'Not provided'),
      'Best way to reach me: ' + how,
      'Best time: ' + q('#cp-time').value,
      'Language used on the site: ' + (document.documentElement.lang === 'es' ? 'Spanish' : 'English'),
      'Request source: Website scheduling chat',
      '',
      'I agree to be contacted by phone, text or email about scheduling.'
    );
    var body = lines.join('\n');
    var subject = 'Hearing evaluation request: ' + a[0];
    var text = 'To: ' + TO + '\nSubject: ' + subject + '\n\n' + body;

    f.remove();
    me('Send my appointment request');
    window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

    var tail = el('span');
    tail.appendChild(el('span', null, "If your email app didn't open, copy your request and email it to "));
    tail.appendChild(el('b', null, TO));
    tail.appendChild(document.createTextNode('.'));
    say([
      'Your request is ready to send',
      'Your email app should now be open with your appointment request. Press send, and our digital team will contact you to set up your onboarding call.',
      tail
    ]).then(function (ok) {
      if (!ok) return;
      choices([
        { label: 'Copy my request', primary: true, quiet: true, on: function (b) { copy(text, b); } },
        { label: 'Start over', quiet: true, on: start }
      ]);
    });
  }

  function copy(text, b) {
    var label = b.textContent;
    var ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = label; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () {});
  }

  /* ---------- open, close and keyboard ---------- */
  panel.tabIndex = -1;
  var scrim = el('div', 'cp-scrim');
  scrim.hidden = true;
  panel.before(scrim);
  function open(from) {
    opener = from;
    panel.hidden = false;
    scrim.hidden = false;
    document.body.classList.add('chat-open');
    if (!started) { started = true; panel.focus({ preventScroll: true }); start(); }
    else { var f = reply.querySelector('button,a[href]') || log.querySelector('input,select,button'); (f || panel.querySelector('.cp-x')).focus({ preventScroll: true }); }
  }
  function close() {
    panel.hidden = true;
    scrim.hidden = true;
    document.body.classList.remove('chat-open');
    if (opener) opener.focus();
  }
  document.querySelectorAll('[data-open-chat]').forEach(function (b) {
    b.addEventListener('click', function () { open(b); });
  });
  panel.querySelector('.cp-x').addEventListener('click', close);
  restart.addEventListener('click', start);
  scrim.addEventListener('click', close);
  // keep keyboard focus inside the open dialog
  panel.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var f = [].slice.call(panel.querySelectorAll('a[href],button:not([disabled]),input,select,textarea'))
      .filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
})();
