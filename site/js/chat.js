/* Ava, Hear Unbound's virtual assistant. A scripted assistant, clearly labeled as automated (not a
   live person). It answers common questions from the site and FAQ, suggests hearing aids, and
   prepares an appointment request in the visitor's own email. Nothing is saved or sent until the
   visitor presses send, and answers about test results never leave the browser.
   The request email is always written in English for staff. */
(function () {
  var d = document;
  var AIDS = window.HU_AIDS || [];
  var TO = 'info@hearunbound.com';
  var AREAS = {
    north: ['North of Orlando', 'Altamonte Springs/Winter Park area'],
    west: ['West of Orlando', 'Near Clermont'],
    south: ['South of Orlando', 'Near Kissimmee']
  };
  var MAKERS = ['Phonak', 'Oticon', 'ReSound', 'Signia', 'Widex', 'Starkey'];
  var HAIR = ['Silver or grey', 'Blonde or beige', 'Brown', 'Black'];
  var byId = {}, byName = {};
  AIDS.forEach(function (a) { byId[a.id] = a; byName[a.name] = a; });
  var reduced = function () { return !!(window.huReduced && window.huReduced()); };
  var sget = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  var sset = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------- Ava's portrait: an illustration, so no real person is implied ---------- */
  var AVATAR = '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="32" r="32" fill="#E3CC98"/><circle cx="24" cy="18" r="26" fill="#F4E6C3" opacity=".55"/>' +
    '<path d="M15.5 33c0-12 7.4-19.5 16.5-19.5S48.5 21 48.5 33v10.5c0 3.2-2.3 5.5-5.5 5.5H21c-3.2 0-5.5-2.3-5.5-5.5z" fill="#4A3127"/>' +
    '<path d="M9 64c1.4-10.4 9.6-15.6 23-15.6S53.6 53.6 55 64z" fill="#10243D"/><path d="M24 57.5l8 4.5 8-4.5" fill="none" stroke="#D4B477" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M27.2 43.5h9.6v6.8c0 2.6-2.1 4.2-4.8 4.2s-4.8-1.6-4.8-4.2z" fill="#E2B391"/><ellipse cx="32" cy="32.5" rx="10.8" ry="12.6" fill="#F2C9A8"/>' +
    '<path d="M20.4 31.6C20.2 22 25.6 16.4 32.6 16.4c7.4 0 12.2 5.8 11.2 15.2-3.4-1.2-6.4-4.2-7.8-8.4-3 4.6-8.8 7.6-15.6 8.4z" fill="#5A3B2E"/>' +
    '<ellipse cx="27.6" cy="33.4" rx="1.35" ry="1.65" fill="#2B1D17"/><ellipse cx="36.4" cy="33.4" rx="1.35" ry="1.65" fill="#2B1D17"/>' +
    '<path d="M26 30.4c.9-.7 2.2-.9 3.2-.5M34.8 29.9c1-.4 2.3-.2 3.2.5" fill="none" stroke="#5A3B2E" stroke-width="1" stroke-linecap="round"/>' +
    '<path d="M28.6 39.4c1.9 1.7 4.9 1.7 6.8 0" fill="none" stroke="#B4604B" stroke-width="1.6" stroke-linecap="round"/>' +
    '<circle cx="25.2" cy="37.4" r="2" fill="#EE9F8E" opacity=".4"/><circle cx="38.8" cy="37.4" r="2" fill="#EE9F8E" opacity=".4"/><circle cx="21.3" cy="37.2" r="1.25" fill="#D4B477"/></svg>';

  /* ---------- build the panel, the button and the nudge (same on every page) ---------- */
  var old = d.getElementById('chatpanel'); if (old) old.remove();
  var panel = el('div', 'chatpanel');
  panel.id = 'chatpanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'chat-title');
  panel.hidden = true;
  panel.tabIndex = -1;
  panel.innerHTML =
    '<div class="cp-head"><span class="cp-av">' + AVATAR + '</span>' +
      '<div class="cp-title"><b id="chat-title">Ava</b><span>Hear Unbound\'s virtual assistant</span></div>' +
      '<button type="button" class="cp-restart" hidden>Start over</button>' +
      '<button type="button" class="cp-x" aria-label="Close chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="cp-log" role="log" aria-live="polite" aria-label="Conversation"></div>' +
    '<div class="cp-reply"></div>' +
    '<form class="cp-ask" novalidate><label class="sr-only" for="cp-q">Type your question</label>' +
      '<input id="cp-q" type="text" autocomplete="off" maxlength="200" placeholder="Type a question">' +
      '<button type="submit" aria-label="Send your question"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
    '<p class="cp-disc">Automated answers, not medical advice. Please don\'t share medical records here.</p>';
  var scrim = el('div', 'cp-scrim'); scrim.hidden = true;
  var fab = d.querySelector('button.chat');
  if (!fab) {
    fab = el('button', 'chat');
    fab.type = 'button';
    fab.setAttribute('data-open-chat', '');
    d.body.appendChild(fab);
  }
  fab.setAttribute('aria-label', 'Chat with Ava, our virtual assistant');
  fab.innerHTML = '<span class="cp-av">' + AVATAR + '</span><span class="chat-l" aria-hidden="true">Questions? Ask Ava</span>';
  d.body.appendChild(scrim);
  d.body.appendChild(panel);

  var log = panel.querySelector('.cp-log'), reply = panel.querySelector('.cp-reply');
  var restart = panel.querySelector('.cp-restart'), askForm = panel.querySelector('.cp-ask'), askIn = panel.querySelector('#cp-q');
  var data = {}, run = 0, started = false, opener = null, resume = null, sent = false;

  // Keep the newest exchange readable: when the answer is taller than the log,
  // show it from the visitor's last message (or the answer's first line) instead of its end.
  function toEnd() {
    var mine = log.querySelectorAll('.cp-msg.me'), anchor = mine[mine.length - 1];
    var last = log.lastElementChild;
    if (!anchor || (last && last.classList.contains('me'))) anchor = last;
    var top = anchor ? anchor.offsetTop - log.offsetTop - 10 : log.scrollHeight;
    log.scrollTop = Math.min(log.scrollHeight - log.clientHeight > top ? top : log.scrollHeight, log.scrollHeight);
  }
  // New answer buttons shrink the log after a message lands, so keep the newest message in view.
  if (window.ResizeObserver) new ResizeObserver(function () { if (!panel.hidden) toEnd(); }).observe(log);
  function hold() { if (panel.contains(d.activeElement) || d.activeElement === d.body) { if (d.activeElement !== askIn) panel.focus({ preventScroll: true }); } }

  /* bot messages appear one at a time, after a short typing indicator */
  function say(msgs) {
    var id = run, i = 0;
    hold();
    return new Promise(function (done) {
      (function next() {
        if (id !== run) return done(false);
        if (i >= msgs.length) return done(true);
        var m = msgs[i++], t = null;
        if (!reduced()) {
          t = el('div', 'cp-typing');
          t.setAttribute('aria-hidden', 'true');
          t.innerHTML = '<i></i><i></i><i></i>';
          log.appendChild(t); toEnd();
        }
        setTimeout(function () {
          if (t) t.remove();
          if (id !== run) return done(false);
          var b = el('div', 'cp-msg');
          if (typeof m === 'string') b.textContent = m; else { if (m.className) b.className += ' ' + m.className; b.appendChild(m); }
          log.appendChild(b); toEnd();
          setTimeout(next, reduced() ? 0 : 140);
        }, t ? Math.min(1100, 380 + (typeof m === 'string' ? m.length * 4 : 300)) : 0);
      })();
    });
  }
  function me(text, typed) {
    var m = el('div', 'cp-msg me', text);
    if (typed) m.setAttribute('data-no-i18n', '');
    log.appendChild(m); toEnd();
  }
  function focusFirst(root) {
    var f = root.querySelector('button,a[href],input,select');
    if (f && !panel.hidden && d.activeElement !== askIn) f.focus({ preventScroll: true });
  }
  /* answer buttons; choosing one echoes it as the visitor's reply */
  function choices(list, keep) {
    reply.innerHTML = '';
    if (!keep) resume = list;
    var g = el('div', 'cp-choices');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', 'Your answer');
    list.forEach(function (c) {
      var b = el(c.href ? 'a' : 'button', 'cp-choice' + (c.primary ? ' primary' : '') + (c.sub ? ' wide' : '') + (c.swatch ? ' sw-choice' : ''));
      if (c.href) { b.href = c.href; if (c.out) { b.target = '_blank'; b.rel = 'noopener'; } } else b.type = 'button';
      if (c.swatch) { var dot = el('i', 'sw-dot'); dot.style.setProperty('--c', c.swatch); dot.setAttribute('aria-hidden', 'true'); b.appendChild(dot); }
      if (c.sub) { b.appendChild(el('b', null, c.label)); b.appendChild(el('span', null, c.sub)); }
      else { var l = el('span', null, c.label); if (c.raw) l.setAttribute('data-no-i18n', ''); b.appendChild(l); }
      if (c.on) b.addEventListener('click', function () {
        if (!c.quiet) { reply.innerHTML = ''; me(c.label, c.raw); }
        c.on(b);
      });
      g.appendChild(b);
    });
    reply.appendChild(g);
    focusFirst(g);
  }
  function linkMsg(intro, items) {
    var w = el('div', 'cp-picks');
    if (intro) w.appendChild(el('p', null, intro));
    var ul = el('ul');
    items.forEach(function (it) {
      var li = el('li'), a = el('a', null, it.name);
      a.href = it.href; a.setAttribute('data-no-i18n', '');
      li.appendChild(a);
      if (it.price) li.appendChild(el('em', null, it.price + ' per pair'));
      if (it.why) li.appendChild(el('span', null, it.why));
      ul.appendChild(li);
    });
    w.appendChild(ul);
    return w;
  }
  var page = function (id) { return (location.pathname.split('/').pop() === 'hearing-aids.html' ? '' : 'hearing-aids.html') + '#' + id; };

  /* ---------- menus ---------- */
  var MENU = function () {
    return [
      { label: 'Schedule my free evaluation', primary: true, on: area },
      { label: 'Which hearing aid is best for me?', on: best },
      { label: 'How does pricing work?', on: function () { answer('price', true); } },
      { label: 'I have another question', on: other }
    ];
  };
  function start(ctx) {
    run++;
    sent = false;
    data = { aid: (window.huSelected && window.huSelected()) || '', color: (window.huSelectedColor && window.huSelectedColor()) || '' };
    log.innerHTML = ''; reply.innerHTML = '';
    restart.hidden = true;
    log.appendChild(el('p', 'cp-about', 'Ava can help answer simple questions about our program. As we continue to grow, she will keep learning and be able to have more in-depth conversations.'));
    if (ctx && byId[ctx]) return aboutAid(byId[ctx], true);
    say(["Hi, I'm Ava, Hear Unbound's virtual assistant. I can help you schedule a free hearing evaluation, find a hearing aid that fits your needs, or answer questions about our program."]).then(function (ok) {
      if (ok) choices(MENU());
    });
  }
  function home() {
    restart.hidden = false;
    say(['What would you like to do next?']).then(function (ok) { if (ok) choices(MENU()); });
  }
  function other() {
    restart.hidden = false;
    say(['Of course. Type your question below, or choose a common one.']).then(function (ok) {
      if (ok) choices([
        { label: 'Why is it less expensive?', on: function () { answer('cheaper', true); } },
        { label: "What's included?", on: function () { answer('included', true); } },
        { label: 'Who will I see?', on: function () { answer('who', true); } },
        { label: 'When are appointments?', on: function () { answer('calendar', true); } },
        { label: 'Read the FAQ', href: 'faq.html' }
      ]);
      if (ok && !panel.hidden) askIn.focus({ preventScroll: true });
    });
  }
  function aboutAid(a, fresh) {
    restart.hidden = !fresh ? false : true;
    var msgs = [a.chat];
    if (a.colors.length > 1) msgs.push('It comes in ' + a.colors.length + ' colors. We typically recommend matching the color of your hair.');
    say(msgs).then(function (ok) {
      if (!ok) return;
      restart.hidden = false;
      choices([
        { label: 'Schedule with this hearing aid', primary: true, on: function () { data.aid = a.name; data.exp = ''; area(); } },
        { label: 'See colors and details', href: page(a.id) },
        { label: 'Which hearing aid is best for me?', on: best },
        { label: 'Ask something else', on: other }
      ]);
    });
  }

  /* ---------- "Which hearing aid is best for me?" ----------
     The suggestion logic follows Hear Unbound's clinical guidance on speech-in-noise results.
     The cut-off values are intentionally not shown to visitors. */
  function best() {
    restart.hidden = false;
    say(['Have you had a complete hearing evaluation?']).then(function (ok) {
      if (ok) choices([
        { label: 'Yes', on: function () { say(['Perfect. This will help us narrow down the choice.']).then(function (ok) { if (ok) wrs(); }); } },
        { label: 'No', on: noTests },
        { label: 'Not sure', on: noTests }
      ]);
    });
  }
  function noTests() {
    say(['No problem. Your hearing care provider will perform the evaluation and help you make an informed decision.', 'In the meantime, I can suggest a starting point based on what matters most to you.'])
      .then(function (ok) { if (ok) matters(); });
  }
  function wrs() {
    say(['Do you know your word recognition score? It may also be called speech discrimination (WRS or SDS). It is a percentage from the speech test in each ear.']).then(function (ok) {
      if (!ok) return;
      var go = function () { say(['Thank you. That helps your provider set expectations and choose the right technology.']).then(function (ok) { if (ok) quicksin(); }); };
      choices(['90% or higher', '70% to 89%', 'Below 70%', "I'm not sure"].map(function (v) { return { label: v, on: go }; }));
    });
  }
  function quicksin() {
    say(['Did your provider perform a QuickSIN test? It measures how well you understand speech in background noise.']).then(function (ok) {
      if (ok) choices([
        { label: 'Yes', on: snr },
        { label: 'No', on: noSin },
        { label: 'Not sure', on: noSin }
      ]);
    });
  }
  function noSin() {
    say(["That's okay. Your hearing care provider will perform the evaluation, including a speech-in-noise test, and help you make an informed decision.", 'Until then, I can suggest a starting point based on what matters most to you.'])
      .then(function (ok) { if (ok) matters(); });
  }
  function snr() {
    say(['What was your SNR loss? It is a number in decibels (dB) on your QuickSIN results. Type it below, for example 5.5.']).then(function (ok) {
      if (!ok) return;
      reply.innerHTML = '';
      resume = null;
      var f = el('form', 'cp-num');
      f.noValidate = true;
      f.innerHTML = '<label for="cp-snr">SNR loss (dB)</label><div class="cp-num-row"><input id="cp-snr" type="text" inputmode="decimal" autocomplete="off" maxlength="5">' +
        '<button type="submit" class="cp-choice primary">Continue</button></div><p class="cp-num-err" role="alert" hidden></p>' +
        '<button type="button" class="cp-choice cp-forgot">I don\'t remember</button>';
      reply.appendChild(f);
      var inp = f.querySelector('input'), err = f.querySelector('.cp-num-err');
      if (!panel.hidden) inp.focus({ preventScroll: true });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = parseFloat(String(inp.value).replace(',', '.').replace(/[^\d.]/g, ''));
        if (isNaN(v) || v < 0 || v > 30) { err.textContent = 'Please enter a number between 0 and 30, or choose "I don\'t remember".'; err.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
        reply.innerHTML = '';
        me(String(v) + ' dB', true);
        suggest(v >= 7.5 ? 'high' : v >= 4 ? 'mid' : 'low');
      });
      f.querySelector('.cp-forgot').addEventListener('click', function () { reply.innerHTML = ''; me("I don't remember"); noSin(); });
    });
  }
  var PICKS = {
    high: { intro: 'Thank you. Based on what you shared, hearing aids with strong, AI-powered noise reduction are a great place to start:',
      list: [['sensia', 'AI noise reduction and four microphones that focus on the person in front of you.'],
             ['widex', 'Clarity Boost, a strong noise-reduction program you switch on with a tap.'],
             ['phonak', 'Spheric Speech Clarity separates speech from background noise in real time.']] },
    mid: { intro: 'Thank you. Based on what you shared, a balanced approach usually works well: automatic noise support that keeps the world around you natural.',
      list: [['signia', 'Four deep neural networks that adjust automatically.'],
             ['starkey', 'Deep neural network processing that adapts on its own.'],
             ['sensia', 'A good choice if you would like extra noise support.'],
             ['reveal', 'Clear, natural speech with Dual AI.']] },
    low: { intro: 'Thank you. Your speech-in-noise result is excellent, so an open, natural sound is usually preferred:',
      list: [['reveal', 'BrainHearing keeps the full sound scene, so speech sounds natural.'],
             ['signia', 'Signia\'s "Live Noisy" approach keeps lively places lively without shutting out the world.']] },
    auto: { intro: 'These are the most automatic of our hearing aids. They adjust on their own as you move between quiet and noisy places:',
      list: [['sensia', 'AI that reads your surroundings and adjusts features on its own.'],
             ['phonak', 'AutoSense OS AI recognizes where you are and adapts.']] },
    clarity: { intro: 'For speech clarity in noise, these are strong starting points:',
      list: [['sensia', 'AI noise reduction and four microphones that focus on the person in front of you.'],
             ['widex', 'Clarity Boost separates speech from noise strongly.'],
             ['phonak', 'Spheric Speech Clarity separates speech from noise in real time.']],
      note: "Phonak's Spheric Speech in Loud Noise program and Widex Clarity Boost work best when you switch them on yourself in loud places." },
    fidelity: { intro: 'For the most natural sound quality:',
      list: [['widex', 'Very natural sound with almost no delay, which musicians love.'],
             ['reveal', 'An open, natural sound with BrainHearing.'],
             ['signia', 'Natural sound, including your own voice, with Own Voice Processing.']] },
    health: { intro: 'For health and safety features:',
      list: [['starkey', 'Fall alerts and activity and balance tracking in its app, with up to 51 hours per charge.']] },
    battery: { intro: 'For the longest time between charges:',
      list: [['starkey', 'Up to 51 hours per charge.'], ['phonak', 'Up to 38 hours per charge.'], ['signia', 'About 30 hours per charge.']] },
    discreet: { intro: 'For the most discreet fit:',
      list: [['zeal', 'Sits completely in the ear canal, so it is nearly invisible.'], ['sensia', 'The smallest behind-the-ear style in our lineup.']] }
  };
  function matters() {
    say(['What matters most to you?']).then(function (ok) {
      if (ok) choices([
        ['Simple and automatic', 'auto'], ['Speech clarity in noise', 'clarity'], ['Natural sound quality', 'fidelity'],
        ['Health and safety features', 'health'], ['Longest battery life', 'battery'], ['Nearly invisible', 'discreet']
      ].map(function (c) { return { label: c[0], on: function () { suggest(c[1]); } }; }));
    });
  }
  function suggest(key) {
    var p = PICKS[key];
    data.suggest = p.list.map(function (x) { return byId[x[0]].name; });
    var msgs = [linkMsg(p.intro, p.list.map(function (x) { var a = byId[x[0]]; return { name: a.name, price: a.price, href: page(a.id), why: x[1] }; }))];
    if (p.note) msgs.push(p.note);
    msgs.push('These are just some suggestions. Your provider will make a recommendation based on your technology needs, acoustic needs, battery, connectivity, aesthetic preferences and ear anatomy for comfort.');
    say(msgs).then(function (ok) {
      if (ok) choices([
        { label: 'Schedule my free evaluation', primary: true, on: area },
        { label: 'See these hearing aids and colors', href: page(p.list[0][0]) },
        { label: 'Ask something else', on: other }
      ]);
    });
  }

  /* ---------- scheduling ---------- */
  function area() {
    restart.hidden = false;
    say(['Which area is closest to you?']).then(function (ok) {
      if (ok) choices(Object.keys(AREAS).map(function (k) {
        return { label: AREAS[k][0], sub: AREAS[k][1], on: function () { data.area = k; experience(); } };
      }));
    });
  }
  function experience() {
    say(['Is this your first time considering hearing aids, or are you an experienced wearer?']).then(function (ok) {
      if (ok) choices([
        { label: 'First time', on: function () { data.exp = 'first'; ever(); } },
        { label: 'Experienced wearer', on: function () { data.exp = 'experienced'; maker(); } }
      ]);
    });
  }
  function ever() {
    say(['Have you ever had a hearing evaluation appointment?']).then(function (ok) {
      if (ok) choices([
        { label: 'Yes', on: function () { data.ever = 'Yes'; firstTime(); } },
        { label: 'No', on: function () { data.ever = 'No'; notYet(); } }
      ]);
    });
  }
  function notYet() {
    var card = el('div');
    card.className = 'cp-note';
    card.appendChild(el('b', null, 'A note before you continue'));
    card.appendChild(el('p', null, 'We truly believe you should first have a hearing evaluation with a provider in your city. The evaluation will show whether hearing aids are truly needed, and whether there are any medical concerns that a doctor should address. It can also give you peace of mind if it turns out to be an earwax blockage and not a true hearing loss.'));
    card.appendChild(el('p', null, 'If your provider recommends hearing aids and their bundled care pricing is within your budget, we believe that is a great outcome. Patients do best in the long term when they continue with follow-up care.'));
    card.appendChild(el('p', null, 'Hear Unbound was created for people who need or want premium technology at a fraction of the cost and are ready to move forward. Our program is built to fast-track service and get patients into hearing aids as soon as possible. The providers in our network are very busy with the patients in their own practices, and the speed and simplicity of our model is part of how we offer such strong discounts.'));
    card.appendChild(el('p', null, 'If hearing aids are recommended for you and you believe Hear Unbound is the better option, simply restart this questionnaire and we will get you scheduled with a provider in our network.'));
    say([card]).then(function (ok) {
      if (ok) choices([
        { label: 'Continue scheduling', primary: true, on: function () { data.evaluation = 'Never had a hearing evaluation'; firstTime(true); } },
        { label: 'Start over', on: function () { start(); } },
        { label: 'Close the chat', quiet: true, on: close }
      ]);
    });
  }
  function firstTime(skipEval) {
    var msgs = ['Welcome. Your provider will guide you through every step, starting with a complete hearing evaluation.'];
    if (data.aid) {
      var s = el('span');
      s.appendChild(el('span', null, "We'll include the hearing aid you selected on our page:"));
      s.appendChild(d.createTextNode(' '));
      var b = el('b', null, data.aid); b.setAttribute('data-no-i18n', ''); s.appendChild(b);
      msgs.push(s);
    }
    say(msgs).then(function (ok) {
      if (!ok) return;
      var then = skipEval ? contactIntro : evaluation;
      if (data.aid && !data.color) color(then); else then();
    });
  }
  function maker() {
    say(['Is there a certain manufacturer you prefer?']).then(function (ok) {
      if (!ok) return;
      var list = MAKERS.map(function (m) { return { label: m, raw: true, on: function () { data.maker = m; model(); } }; });
      list.push({ label: 'No preference', on: function () { data.maker = ''; model(); } });
      choices(list);
    });
  }
  function model() {
    say(["Is there a certain model you're considering?"]).then(function (ok) {
      if (!ok) return;
      var names = AIDS.filter(function (a) { return !data.maker || a.brand === data.maker; }).map(function (a) { return a.name; });
      if (data.suggest && !data.maker) names = data.suggest.concat(names.filter(function (n) { return data.suggest.indexOf(n) < 0; }));
      if (data.aid && names.indexOf(data.aid) > 0) { names.splice(names.indexOf(data.aid), 1); names.unshift(data.aid); }
      var list = names.map(function (n) { return { label: n, raw: true, on: function () { if (data.aid !== n) data.color = ''; data.aid = n; color(shared); } }; });
      list.push({ label: 'Not sure yet', on: function () { data.aid = ''; color(shared); } });
      choices(list);
    });
  }
  function color(then) {
    var a = byName[data.aid];
    if (a && a.colors.length === 1) { data.color = a.colors[0][0]; return then(); }
    say(['Is there a color you prefer? We typically recommend matching the color of your hair.']).then(function (ok) {
      if (!ok) return;
      var list;
      if (a && a.colors.length > 1) {
        list = a.colors.map(function (c) { return { label: c[0], raw: true, swatch: c[2], on: function () { data.color = c[0]; then(); } }; });
      } else {
        list = HAIR.map(function (h) { return { label: h, on: function () { data.color = 'Match my hair: ' + h; then(); } }; });
      }
      list.push({ label: 'Not sure yet', on: function () { data.color = ''; then(); } });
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
    say(msgs).then(function (ok) { if (ok) contactIntro(); });
  }
  function contactIntro() {
    say(['Last step: how should our digital team reach you?']).then(function (ok) { if (ok) contact(); });
  }

  /* ---------- contact details ---------- */
  var FORM =
    '<div class="cp-errors" role="alert" tabindex="-1" hidden></div>' +
    '<div class="hp-field" aria-hidden="true"><label for="cp-website">Leave this field empty</label><input id="cp-website" type="text" tabindex="-1" autocomplete="off"></div>' +
    '<div class="cp-field"><label for="cp-name">Your name</label><input id="cp-name" type="text" autocomplete="name" maxlength="80" required></div>' +
    '<div class="cp-field"><label for="cp-phone">Phone</label><input id="cp-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" required></div>' +
    '<div class="cp-field"><label for="cp-email">Email</label><input id="cp-email" type="email" autocomplete="email" maxlength="120" required></div>' +
    '<fieldset class="cp-field" id="cp-how"><legend>Best way to reach you</legend><div class="cp-seg">' +
      '<label><input type="radio" name="cp-contact" value="Phone call"><span>Call</span></label>' +
      '<label><input type="radio" name="cp-contact" value="Text message"><span>Text</span></label>' +
      '<label><input type="radio" name="cp-contact" value="Email"><span>Email</span></label>' +
    '</div></fieldset>' +
    '<fieldset class="cp-field" id="cp-when"><legend>Best time to reach you</legend><div class="cp-seg two">' +
      '<label><input type="radio" name="cp-time" value="Morning (9 am to 12 pm)"><span>Morning<small>9 am to 12 pm</small></span></label>' +
      '<label><input type="radio" name="cp-time" value="Afternoon (12 pm to 5 pm)"><span>Afternoon<small>12 pm to 5 pm</small></span></label>' +
    '</div></fieldset>' +
    '<label class="cp-chk cp-founders"><input type="checkbox" id="cp-founders" checked><span><b>Founders Rate:</b> apply the additional $300 off if it is still available. Reserved for the first 10 sets.</span></label>' +
    '<label class="cp-chk"><input type="checkbox" id="cp-consent" required><span>I agree that Hear Unbound\'s digital team may contact me by phone, text or email about scheduling my hearing evaluation. Consent is not a condition of purchase. Message and data rates may apply. I have read the <a href="privacy.html">Privacy Policy</a>.</span></label>' +
    '<button type="submit" class="btn btn-gold cp-send">Send my appointment request</button>' +
    '<p class="cp-fine">Your request goes straight to our digital team, who will contact you to set up your onboarding call.</p>';

  function contact() {
    reply.innerHTML = '';
    resume = null;
    var f = el('form', 'cp-msg cp-form');
    f.noValidate = true;
    f.setAttribute('aria-label', 'Your contact details');
    f.innerHTML = FORM;
    log.appendChild(f);
    f.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') e.target.setAttribute('aria-invalid', 'false'); });
    f.addEventListener('change', function (e) { var fs = e.target.closest('fieldset'); if (fs) fs.removeAttribute('aria-invalid'); });
    f.dataset.shown = String(Date.now());
    f.addEventListener('submit', function (e) { e.preventDefault(); send(f); });
    f.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    var n = f.querySelector('#cp-name');
    if (n && !panel.hidden) n.focus({ preventScroll: true });
  }

  function send(f) {
    var q = function (s) { return f.querySelector(s); };
    var name = q('#cp-name'), phone = q('#cp-phone'), email = q('#cp-email'), consent = q('#cp-consent');
    var v = function (x) { return String(x.value || '').trim(); };
    var how = (q('input[name="cp-contact"]:checked') || {}).value;
    var when = (q('input[name="cp-time"]:checked') || {}).value;
    var errs = [], bad = function (x, on) { x.setAttribute('aria-invalid', on ? 'true' : 'false'); };
    bad(name, !v(name)); if (!v(name)) errs.push('Enter your name.');
    var digits = v(phone).replace(/\D/g, '');
    var pBad = digits.length < 10 || digits.length > 11;
    bad(phone, pBad); if (pBad) errs.push('Enter a 10-digit phone number.');
    var eBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v(email));
    bad(email, eBad);
    if (!v(email)) errs.push('Enter your email address.'); else if (eBad) errs.push('Check the email address.');
    if (!how) { q('#cp-how').setAttribute('aria-invalid', 'true'); errs.push('Choose the best way to reach you.'); }
    if (!when) { q('#cp-when').setAttribute('aria-invalid', 'true'); errs.push('Choose the best time to reach you.'); }
    if (!consent.checked) errs.push('Check the box to agree to be contacted.');

    var box = q('.cp-errors');
    if (errs.length) {
      box.innerHTML = '';
      box.appendChild(el('p', null, errs.length === 1 ? 'One thing to fix before sending:' : errs.length + ' things to fix before sending:'));
      var ul = el('ul');
      errs.forEach(function (er) { ul.appendChild(el('li', null, er)); });
      box.appendChild(ul);
      box.hidden = false;
      box.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      box.focus({ preventScroll: true });
      return;
    }
    box.hidden = true;

    var a = AREAS[data.area];
    var lines = [
      'Hello Hear Unbound,', '',
      "I'd like to schedule a hearing evaluation appointment.", '',
      'Area: ' + a[0] + ' (' + a[1] + ')',
      'Hearing aid experience: ' + (data.exp === 'experienced' ? 'Experienced hearing aid wearer' : 'First time considering hearing aids')
    ];
    if (data.exp !== 'experienced' && data.ever) lines.push('Ever had a hearing evaluation: ' + data.ever);
    if (data.exp === 'experienced') lines.push('Preferred manufacturer: ' + (data.maker || 'No preference'));
    lines.push(
      'Model considering: ' + (data.aid || 'Not sure yet'),
      'Color preference: ' + (data.color || 'Not sure yet'),
      'Hearing evaluation in the last 6 months: ' + (data.evaluation || 'Not answered'),
      'Founders Rate: ' + (q('#cp-founders').checked ? 'Yes, apply it if still available' : 'Not requested'),
      'Name: ' + v(name),
      'Phone: ' + v(phone),
      'Email: ' + v(email),
      'Best way to reach me: ' + how,
      'Best time: ' + when,
      'Language used on the site: ' + (d.documentElement.lang === 'es' ? 'Spanish' : 'English'),
      'Request source: Website assistant (Ava)', '',
      'I agree to be contacted by phone, text or email about scheduling.'
    );
    var body = lines.join('\n');
    var subject = 'Hearing evaluation request: ' + a[0];
    var text = 'To: ' + TO + '\nSubject: ' + subject + '\n\n' + body;

    f.remove();
    me('Send my appointment request');
    var fields = {
      area: a[0] + ' (' + a[1] + ')',
      experience: data.exp === 'experienced' ? 'Experienced hearing aid wearer' : 'First time considering hearing aids',
      ever: data.exp !== 'experienced' ? (data.ever || '') : '',
      maker: data.exp === 'experienced' ? (data.maker || 'No preference') : '',
      model: data.aid || 'Not sure yet', color: data.color || 'Not sure yet',
      evaluation: data.evaluation || 'Not answered',
      founders: q('#cp-founders').checked ? 'Yes, apply it if still available' : 'Not requested',
      name: v(name), phone: v(phone), email: v(email), contact: how, time: when,
      language: d.documentElement.lang === 'es' ? 'Spanish' : 'English',
      source: 'Website assistant (Ava)'
    };
    var my = run, wait = null;
    if (!reduced()) { wait = el('div', 'cp-typing'); wait.setAttribute('aria-hidden', 'true'); wait.innerHTML = '<i></i><i></i><i></i>'; log.appendChild(wait); toEnd(); }
    var submit = window.huSubmit ? window.huSubmit({ fields: fields, consent: true, hp: v(q('#cp-website')), t: Date.now() - Number(f.dataset.shown || 0) }) : Promise.resolve(false);
    submit.then(function (delivered) {
      if (wait) wait.remove();
      if (my !== run) return;
      sent = true;
      if (delivered) {
        say(['Thank you. Your request was sent.',
          how === 'Phone call' ? 'Our digital team will call you to set up your onboarding call.'
            : how === 'Text message' ? 'Our digital team will text you to set up your onboarding call.'
            : 'Our digital team will email you to set up your onboarding call.'
        ]).then(function (ok) {
          if (ok) choices([{ label: 'Back to the menu', on: home }, { label: 'Close the chat', quiet: true, on: close }]);
        });
        return;
      }
      mailFallback();
    });
    function mailFallback() {
      var how2 = window.huMail ? window.huMail.send(TO, subject, body) : (window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body), 'app');
      var tail = el('span');
      tail.appendChild(el('span', null, "If nothing opened, copy your request and email it to"));
      tail.appendChild(d.createTextNode(' '));
      var b = el('b', null, TO); b.setAttribute('data-no-i18n', ''); tail.appendChild(b);
      tail.appendChild(d.createTextNode('.'));
      say([
        "We couldn't send your request automatically, so I prepared it as an email instead.",
        how2 === 'chooser' ? 'Choose how you would like to send it in the window that just opened, then press send. Our digital team will contact you to set up your onboarding call.'
                           : 'Your email app should now be open with your appointment request. Press send, and our digital team will contact you to set up your onboarding call.',
        tail
      ]).then(function (ok) {
        if (!ok) return;
        choices([
          { label: 'Copy my request', primary: true, quiet: true, on: function (btn) { copy(text, btn); } },
          { label: 'Open the email options again', quiet: true, on: function () { if (window.huMail) window.huMail.send(TO, subject, body); } },
          { label: 'Start over', quiet: true, on: function () { start(); } }
        ]);
      });
    }
  }
  function copy(text, b) {
    var lbl = b.querySelector('span') || b, old = lbl.textContent;
    var ok = function () { lbl.textContent = 'Copied'; setTimeout(function () { lbl.textContent = old; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () {});
  }

  /* ---------- answers to typed questions ---------- */
  var KB = {
    price: { k: ['price', 'cost', 'how much', 'expensive', 'afford', 'dollar', '$', 'precio', 'cuesta', 'costo', 'cuanto', 'vale'],
      a: 'Premium pairs start at $4,200. ReSound Sensia 960S, Signia Pure Charge&Go MaX 7, Widex Allure AI 440 and Starkey Omega AI 24 are $4,200 per pair. Phonak Audéo EON Sphere 90, Oticon Reveal 1 and Oticon Zeal 1 are $4,395 per pair. Your price includes your hearing evaluation, fitting and 30-day trial with up to four visits. Single device pricing is available.',
      c: ['schedule', 'cheaper', 'founders'] },
    cheaper: { k: ['cheaper', 'less expensive', 'so low', 'bundle', 'unbundl', 'double', 'quoted', 'difference', 'catch', 'why so', 'barato', 'diferencia', 'paquete', 'tan bajo'],
      a: 'Most practices bundle years of services into the price of hearing aids, so a pair is often quoted at $6,500 to $10,000 in our market. Hear Unbound unbundles that: you pay for your hearing aids and the care to fit them, then choose how to pay for services after your trial. Our model is also simple and fast, which is part of how the savings are possible.',
      c: ['schedule', 'after'] },
    included: { k: ['included', 'include', 'what do i get', 'comes with', 'incluye', 'incluido', 'que recibo'],
      a: 'Your price includes a comprehensive hearing evaluation, one pair of flagship hearing aids, a complete fitting and programming, real ear measurement when available, and a 30-day trial with up to four visits.',
      c: ['schedule', 'trial'] },
    trial: { k: ['trial', 'return', 'refund', 'not happy', '30 day', '30-day', 'exchange', 'money back', 'prueba', 'devol', 'reembolso', 'cambiar'],
      a: 'You have a 30-day peace-of-mind trial. During those 30 days, your provider can see you up to four times to fine-tune your hearing aids, to make sure you are truly hearing your best. You can exchange or return them if you would like.',
      c: ['schedule', 'after'] },
    after: { k: ['after the trial', 'after my trial', 'ongoing', 'service plan', 'cleaning', 'follow up', 'follow-up', 'maintenance', 'annual', 'unlocked', 'any provider', 'provider closes', 'despues', 'mantenimiento', 'limpieza', 'desbloque'],
      a: 'After your trial, your hearing aids are unlocked. You can pay as you go with your provider, choose a service plan they offer, or see any provider who services your manufacturer. We do recommend staying in care: people do best when they keep seeing their provider for maintenance, service and an annual hearing test.',
      c: ['schedule'] },
    who: { k: ['who will i see', 'who do i see', 'which provider', 'provider name', 'specialist', 'doctor', 'who is the provider', 'quien', 'especialista', 'doctor', 'nombre del proveedor', 'licensed'],
      a: "You'll be connected with a licensed hearing care provider in your area. Our providers run their own practices, so their names aren't listed on the site. Once you choose an area, our digital team sets up a short onboarding call and then helps you schedule your appointment with your hearing care provider.",
      c: ['schedule', 'calendar'] },
    where: { k: ['where', 'location', 'near me', 'office', 'orlando', 'altamonte', 'winter park', 'clermont', 'kissimmee', 'central florida', 'donde', 'ubicacion', 'zona', 'oficina', 'cerca'],
      a: 'We currently serve three areas: north of Orlando (the Altamonte Springs/Winter Park area), west of Orlando (near Clermont) and south of Orlando (near Kissimmee). Our network is growing.',
      c: ['schedule'] },
    calendar: { k: ['availab', 'calendar', 'when can', 'how soon', 'what days', 'friday', 'appointment time', 'open appointment', 'book online', 'disponib', 'calendario', 'cuando', 'viernes', 'horario'],
      a: "We don't show a public calendar because our providers run their own practices and set aside a limited number of appointments for Hear Unbound, so availability varies. Right now, our provider north of Orlando offers Friday mornings at 9 am. Send a request, and our digital team will find the best time for you.",
      c: ['schedule', 'length'] },
    length: { k: ['how long', 'appointment take', 'visit take', 'minutes', 'hour and a half', 'what happens at', 'cuanto dura', 'duracion', 'que pasa en'],
      a: 'Your appointment takes about an hour and a half (90 minutes). It includes a comprehensive hearing evaluation and, if hearing aids are recommended, your fitting in the same visit.',
      c: ['schedule', 'demo'] },
    demo: { k: ['demo', 'take home', 'same day', 'leave with', 'right away', 'how fast', 'wait for', 'when do i get', 'demostracion', 'llevar', 'mismo dia', 'de inmediato'],
      a: "If you know which hearing aid you want, or your provider recommends one, you're typically sent home with a demo device once your order is placed, so you can start hearing better right away.",
      c: ['schedule'] },
    free: { k: ['free', 'complimentary', 'hearing test', 'evaluation cost', 'test cost', 'gratis', 'sin costo', 'examen'],
      a: 'Yes, your hearing evaluation is complimentary, with no obligation to purchase. It includes video otoscopy, air and bone conduction testing, speech testing in quiet and in noise, and more.',
      c: ['schedule'] },
    online: { k: ['ship', 'mail', 'online', 'delivered', 'deliver', 'order online', 'amazon', 'over the counter', 'otc', 'envio', 'enviar', 'por correo', 'en linea'],
      a: 'Prescription hearing aids are not mailed directly to patients in Florida, because that is prohibited by Florida law (Florida Statutes § 484.054). Your hearing aids are tested, fitted and programmed in person by a licensed hearing care provider.',
      c: ['schedule'] },
    warranty: { k: ['warranty', 'broken', 'repair', 'lost', 'garantia', 'reparacion', 'perdi'],
      a: "Your hearing aids come with a 3-year manufacturer warranty, and warranty service can be handled at any office that services your manufacturer. Your hearing care provider can take care of it for you.",
      c: ['schedule'] },
    phone: { k: ['bluetooth', 'iphone', 'android', 'stream', 'tv!', 'television', 'calls', 'connect', 'app!', 'llamadas', 'telefono', 'conectar', 'celular'],
      a: 'All of our hearing aids stream from iPhone and Android phones, and your provider connects them to your phone at your fitting. Many also support LE Audio, Auracast and TV accessories. For hands-free calls, look at Signia Pure Charge&Go MaX 7 and Oticon Zeal 1.',
      c: ['best', 'aids'] },
    battery: { k: ['battery', 'charge', 'rechargeable', 'hours', 'bateria', 'carga', 'recargable', 'horas'],
      a: 'Every hearing aid we offer is rechargeable. Starkey Omega AI 24 lasts the longest, up to 51 hours per charge. Phonak Audéo EON Sphere 90 lasts up to 38 hours, Signia MaX 7 about 30, Widex Allure about 25, ReSound Sensia about 24 (up to 30), Oticon Reveal up to 24 and Oticon Zeal up to 20. Battery life varies with streaming and use.',
      c: ['aids', 'best'] },
    discreet: { k: ['invisible', 'discreet', 'small', 'hidden', 'notice', 'in the ear', 'in the canal', 'cic', 'discreto', 'pequeno', 'oculto', 'que no se vea'],
      a: "For the most discreet option, Oticon Zeal 1 sits completely in the ear canal and is nearly invisible. ReSound Sensia 960S is the smallest behind-the-ear style in our lineup, which ReSound calls the world's smallest AI receiver-in-ear hearing aid.",
      c: ['aids', 'schedule'] },
    colors: { k: ['color', 'colour', 'shade', 'hair', 'beige', 'black', 'silver', 'colores', 'cabello', 'pelo', 'negro', 'plateado'],
      a: 'Most of our hearing aids come in several colors, and we typically recommend matching the color of your hair so they blend in. You can see each model in every color on our hearing aids page.',
      c: ['aids', 'schedule'] },
    noise: { k: ['noise', 'restaurant', 'loud', 'crowd', 'background', 'busy', 'party', 'church', 'ruido', 'restaurante', 'fiesta', 'iglesia'],
      a: 'For speech in noise, our strongest choices are ReSound Sensia 960S, Widex Allure AI 440 with Clarity Boost, and Phonak Audéo EON Sphere 90 with Spheric Speech Clarity. For a personal suggestion, I can ask a few questions about your test results.',
      c: ['best', 'aids'] },
    music: { k: ['music', 'musician', 'piano', 'concert', 'sing!', 'singing', 'instrument', 'musica', 'musico', 'concierto'],
      a: 'Widex Allure AI 440 is known for very natural sound with almost no processing delay, which musicians love. Oticon Reveal 1 is also known for an open, natural sound.',
      c: ['aids', 'schedule'] },
    tinnitus: { k: ['tinnitus', 'ringing', 'buzzing', 'zumbido', 'acufeno', 'pitido'],
      a: "Several of our hearing aids include tinnitus support, such as Phonak's Tinnitus Balance and Signia's tinnitus therapy options, including Notch therapy. Your provider can tell you which option fits your needs.",
      c: ['schedule'] },
    human: { k: ['human', 'real person', 'talk to someone', 'speak to someone', 'agent', 'call me', 'phone number', 'representative', 'persona', 'agente', 'hablar con alguien', 'numero de telefono', 'llamar'],
      a: "Our digital team is happy to help personally. The easiest way to reach them is to send an appointment request here, and they'll contact you the way you prefer.",
      c: ['schedule', 'email'] },
    insurance: { k: ['insurance', 'medicare', 'medicaid', 'financ', 'payment plan', 'hsa', 'fsa', 'monthly', 'seguro', 'financia', 'pagos', 'mensual'],
      a: "I don't have details about insurance or financing. Our digital team can answer that on your onboarding call. You can also mention it when you send your appointment request.",
      c: ['schedule', 'email'] },
    founders: { k: ['founder', 'discount', 'promo', 'coupon', 'deal', '300', 'special', 'descuento', 'oferta', 'promocion', 'fundador'],
      a: "Our Founders Rate takes an additional $300 off any pair of hearing aids, for the first 10 sets ordered through Hear Unbound. Mention it in your request, and we'll confirm it's still available on your onboarding call.",
      c: ['schedule'] },
    records: { k: ['audiogram', 'records', 'results', 'report', 'my test', 'audiograma', 'resultados', 'expediente'],
      a: "If you have a recent audiogram or hearing test, bring it to your appointment. You can also send it to your provider once you have their contact details. Please don't share medical records in this chat.",
      c: ['schedule'] },
    kids: { k: ['child', 'kid', 'pediatric', 'son!', 'daughter', 'baby', 'grandchild', 'nino', 'nina', 'hijo', 'hija', 'bebe', 'nieto', 'pediatr'],
      a: 'This website is for adults only. Many of our hearing care providers only see adults. If this is for a child, please see an audiologist who specializes in pediatric hearing care.',
      c: [] },
    health: { k: ['dementia', 'health', 'untreated', 'fall', 'depression', 'brain', 'demencia', 'salud', 'caidas', 'depresion', 'cerebro'],
      a: 'Untreated hearing loss is linked to social isolation and depression, greater listening effort, a significantly higher risk of dementia, a higher risk of falls, and auditory deprivation. If you have been recommended hearing aids, we strongly recommend starting treatment as soon as possible.',
      c: ['schedule'] },
    how: { k: ['how does it work', 'how it works', 'process', 'steps', 'what to expect', 'como funciona', 'proceso', 'pasos'],
      a: 'It takes five simple steps: choose your hearing aids, get evaluated and fitted in one visit, have them fitted to your needs, enjoy your 30-day trial with up to four visits, and then choose how to continue your care. Our digital team guides you from start to finish.',
      c: ['schedule', 'best'] },
    onboard: { k: ['onboarding', 'digital team', 'who calls', 'llamada', 'equipo digital'],
      a: 'After you send a request, our digital team calls you for a short onboarding call. They review the program, answer your questions, and then help you schedule your appointment with your hearing care provider.',
      c: ['schedule'] },
    need: { k: ['do i need', 'need hearing aids', 'not sure if', 'wax', 'earwax', 'cerumen', 'necesito', 'cera'],
      a: 'The best first step is a complete hearing evaluation. It shows whether hearing aids are truly needed, or whether something else, like earwax or a medical concern, needs attention first. Your evaluation with Hear Unbound is complimentary.',
      c: ['schedule'] },
    single: { k: ['one hearing aid', 'single', 'just one', 'one ear', 'solo uno', 'un solo', 'un oido'],
      a: 'Single device pricing is available. Our digital team can share the price for one hearing aid on your onboarding call.',
      c: ['schedule'] },
    privacy: { k: ['privacy', 'my data', 'information safe', 'store my', 'privacidad', 'mis datos'],
      a: 'This chat runs in your browser. Nothing is saved or sent unless you choose to send an appointment request, and answers about your test results stay on your device.',
      c: ['privacy'] }
  };
  var FOLLOW = {
    schedule: { label: 'Schedule my free evaluation', primary: true, on: area },
    best: { label: 'Which hearing aid is best for me?', on: best },
    aids: { label: 'See our hearing aids', href: 'hearing-aids.html' },
    email: { label: 'Send us a request', href: 'schedule.html#sch-form' },
    privacy: { label: 'Read our Privacy Policy', href: 'privacy.html' },
    cheaper: { label: 'Why is it less expensive?', on: function () { answer('cheaper', true); } },
    after: { label: 'What happens after the trial?', on: function () { answer('after', true); } },
    trial: { label: 'How does the trial work?', on: function () { answer('trial', true); } },
    calendar: { label: 'When are appointments?', on: function () { answer('calendar', true); } },
    length: { label: 'How long is the appointment?', on: function () { answer('length', true); } },
    demo: { label: 'Can I start right away?', on: function () { answer('demo', true); } },
    founders: { label: 'What is the Founders Rate?', on: function () { answer('founders', true); } }
  };
  function has(t, k) {
    var whole = k.slice(-1) === '!', w = plain(whole ? k.slice(0, -1) : k);
    var hay = ' ' + t + ' ';
    return whole ? hay.indexOf(' ' + w + ' ') > -1 : hay.indexOf(' ' + w) > -1 || (w[0] === '$' && hay.indexOf(w) > -1);
  }
  function plain(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9$%' -]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function follow(keys) {
    var list = keys.map(function (k) { return FOLLOW[k]; }).filter(Boolean);
    if (resume && resume.length) list.push({ label: 'Continue where I left off', on: function () { var r = resume; choices(r); } });
    else list.push({ label: 'Back to the menu', on: home });
    return list;
  }
  function answer(id, fromButton) {
    var e = KB[id];
    restart.hidden = false;
    say([e.a]).then(function (ok) { if (ok) choices(follow(e.c), true); });
  }
  var NAMES = { phonak: ['phonak', 'eon!', 'audeo', 'sphere'], reveal: ['reveal', 'oticon'], zeal: ['zeal'], sensia: ['sensia', 'resound'],
    signia: ['signia', 'max!', 'pure charge', 'charge&go', 'charge and go'], widex: ['widex', 'allure', 'clarity boost'], starkey: ['starkey', 'omega'] };
  function findAid(t) {
    if (has(t, 'zeal')) return byId.zeal;
    var hit = null;
    Object.keys(NAMES).forEach(function (id) { if (!hit && byId[id] && NAMES[id].some(function (k) { return has(t, k); })) hit = byId[id]; });
    return hit;
  }
  function typed(raw) {
    var text = String(raw || '').trim();
    if (!text) return;
    if (!started) { started = true; log.innerHTML = ''; }
    run++;
    reply.innerHTML = '';
    me(text, true);
    var t = plain(text);
    restart.hidden = false;
    // audiology questions: never promise a particular type of professional
    if (/audiolog/.test(t)) {
      var direct = /\b(need|want|require|prefer|looking for|have an|have any|do you have|are there|is there an|necesito|quiero|prefiero|busco|tienen|hay)\b/.test(t) && !/\b(will i|which|who|quien|cual|vere)\b/.test(t);
      say([direct
        ? "At this time, we don't have an audiologist in our network, but our network is currently growing. If you specifically need an audiologist, we recommend the AdventHealth system or your local ear, nose and throat (ENT) practice. They employ audiologists in the area."
        : "You'll be connected with a licensed hearing care provider in your area."
      ]).then(function (ok) { if (ok) choices(follow(direct ? [] : ['schedule', 'who']), true); });
      return;
    }
    if (/^(hi|hello|hey|hola|buenas|buenos dias|good morning|good afternoon)\b/.test(t) && t.split(' ').length <= 3) {
      say(['Hello! How can I help you today?']).then(function (ok) { if (ok) choices(MENU()); });
      return;
    }
    if (/\b(thank|thanks|gracias)\b/.test(t)) {
      say(["You're very welcome. Is there anything else I can help with?"]).then(function (ok) { if (ok) choices(MENU(), true); });
      return;
    }
    if (/\b(schedule|appointment|book|sign up|get started|cita|agendar|programar|reservar)\b/.test(t) && !/\b(how long|when|cuando|cuanto)\b/.test(t)) { area(); return; }
    if (/\b(best|right for me|which one|which hearing aid|recommend|suggest|mejor|recomienda)\b/.test(t) && !findAid(t)) { best(); return; }
    var aid = findAid(t);
    if (aid) {
      if (/(color|colour|colores)/.test(t) && aid.colors.length) {
        say([aid.name + ' colors: ' + aid.colors.map(function (c) { return c[0]; }).join(', ') + '.', 'We typically recommend matching the color of your hair.'])
          .then(function (ok) { if (ok) choices([{ label: 'See colors and details', href: page(aid.id) }, { label: 'Schedule with this hearing aid', primary: true, on: function () { data.aid = aid.name; area(); } }, { label: 'Back to the menu', on: home }], true); });
        return;
      }
      aboutAid(aid);
      return;
    }
    var bestId = null, bestScore = 0;
    Object.keys(KB).forEach(function (id) {
      var s = 0;
      KB[id].k.forEach(function (k) { if (has(t, k)) s += k.indexOf(' ') > -1 ? 2 : 1; });
      if (s > bestScore) { bestScore = s; bestId = id; }
    });
    if (bestId) { answer(bestId); return; }
    say(["I'm not sure about that one yet. Our digital team can help: send a request through our form, and they'll contact you."]).then(function (ok) {
      if (ok) choices([FOLLOW.schedule, FOLLOW.best, { label: 'Read the FAQ', href: 'faq.html' }, FOLLOW.email], true);
    });
  }
  askForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = askIn.value;
    askIn.value = '';
    typed(v);
  });

  /* ---------- open, close and keyboard ---------- */
  function open(from) {
    opener = from || null;
    hideNudge();
    sset('hu-chat', 'opened');
    panel.hidden = false;
    scrim.hidden = false;
    d.body.classList.add('chat-open');
    var ctx = from && from.getAttribute && from.getAttribute('data-chat-aid');
    if (!started) { started = true; panel.focus({ preventScroll: true }); start(ctx); }
    else if (ctx && byId[ctx]) { run++; reply.innerHTML = ''; aboutAid(byId[ctx]); }
    else { var f = reply.querySelector('button,a[href]') || log.querySelector('input,select,button'); (f || askIn).focus({ preventScroll: true }); }
  }
  function close() {
    panel.hidden = true;
    scrim.hidden = true;
    d.body.classList.remove('chat-open');
    if (opener && opener.focus && opener.isConnected) opener.focus({ preventScroll: true });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-open-chat]');
    if (b) { e.preventDefault(); open(b); }
  });
  panel.querySelector('.cp-x').addEventListener('click', close);
  restart.addEventListener('click', function () { start(); });
  scrim.addEventListener('click', close);
  panel.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var f = [].slice.call(panel.querySelectorAll('a[href],button:not([disabled]),input,select,textarea')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (d.activeElement === first || d.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden && !d.body.classList.contains('dlg-open')) close(); });
  window.huChat = { open: open, ask: function (q) { open(); typed(q); } };

  /* ---------- a gentle nudge: once per visit, never over another window ---------- */
  var nudge = null;
  function hideNudge() { if (nudge) { nudge.remove(); nudge = null; } }
  function showNudge(kind) {
    if (nudge || !panel.hidden || d.body.classList.contains('dlg-open') || d.body.classList.contains('menu-open')) return;
    nudge = el('div', 'chat-nudge');
    nudge.setAttribute('role', 'status');
    var av = el('span', 'cp-av'); av.innerHTML = AVATAR; nudge.appendChild(av);
    var tx = el('div', 'cn-tx');
    tx.appendChild(el('b', null, kind === 'back' ? "Welcome back. Let's reconnect you." : 'We want to help you hear.'));
    tx.appendChild(el('span', null, kind === 'back' ? 'Pick up right where you left off.' : 'Questions about hearing aids, pricing or scheduling? I can help.'));
    var go = el('button', 'cn-go', kind === 'back' ? 'Continue chatting' : 'Chat with Ava');
    go.type = 'button';
    go.addEventListener('click', function () { open(fab); });
    tx.appendChild(go);
    nudge.appendChild(tx);
    var x = el('button', 'cn-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'Dismiss');
    x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', hideNudge);
    nudge.appendChild(x);
    d.body.appendChild(nudge);
  }
  if (!sget('hu-nudge') && !sget('hu-chat')) {
    var wait = 0;
    var tryNudge = function () {
      if (sget('hu-chat') || sget('hu-nudge')) return;
      if (!panel.hidden || d.body.classList.contains('dlg-open') || d.body.classList.contains('menu-open')) { setTimeout(tryNudge, 8000); return; }
      sset('hu-nudge', '1');
      showNudge('hello');
      setTimeout(hideNudge, 20000);
    };
    wait = d.body.hasAttribute('data-founders') ? 40000 : 30000;
    setTimeout(tryNudge, wait);
  }
  // "Let's reconnect you": someone who started a conversation, stepped away, and came back
  var awayAt = 0;
  d.addEventListener('visibilitychange', function () {
    if (d.hidden) { awayAt = Date.now(); return; }
    if (started && !sent && panel.hidden && awayAt && Date.now() - awayAt > 20000 && !sget('hu-back')) {
      sset('hu-back', '1');
      showNudge('back');
      setTimeout(hideNudge, 20000);
    }
  });
})();
