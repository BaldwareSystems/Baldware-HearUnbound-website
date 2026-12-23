// Schedule page: prefill from the URL, ask the follow-up questions, validate, then hand the
// request to the visitor's email (js/site.js offers webmail choices on computers).
(function () {
  var form = document.getElementById('sch-form');
  if (!form) return;
  var TO = 'info@hearunbound.com';
  var AREAS = {
    north: 'North of Orlando (Altamonte Springs/Winter Park area)',
    west: 'West of Orlando (near Clermont)',
    south: 'South of Orlando (near Kissimmee)'
  };
  var AIDS = window.HU_AIDS || [], byName = {};
  AIDS.forEach(function (a) { byName[a.name] = a; });
  var HAIR = [['Silver or grey', '#b9bbbe'], ['Blonde or beige', '#d8c3a0'], ['Brown', '#6f5444'], ['Black', '#2a2a2c']];
  var params = new URLSearchParams(location.search);
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function checked(name) { return (form.querySelector('input[name="' + name + '"]:checked') || {}).value; }

  // Prefill the area from a map pin, and the hearing aid and color from the lineup or product page.
  var area = params.get('area');
  if (area && Object.prototype.hasOwnProperty.call(AREAS, area)) {
    var r = form.querySelector('input[name="area"][value="' + area + '"]');
    if (r) r.checked = true;
  }
  var sel = document.getElementById('aid');
  var aid = params.get('aid');
  if (aid && window.HU_AIDS) {
    // Short ids (schedule.html?aid=reveal) work as well as full names.
    window.HU_AIDS.forEach(function (a) { if (a.id === aid) aid = a.name; });
  }
  if (aid) {
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].text === aid) { sel.selectedIndex = i; break; }
    }
  }
  var wantColor = params.get('color') || '';

  // First-timers: have they ever had a hearing evaluation? Experienced wearers can name a manufacturer.
  var makerField = document.getElementById('maker-field');
  var maker = document.getElementById('maker');
  var everField = document.getElementById('ever-field');
  var evalField = document.getElementById('eval-field');
  function experienced() { return checked('experience') === 'experienced'; }
  function firstTime() { return checked('experience') === 'first'; }
  function neverEvaluated() { return firstTime() && checked('ever') === 'No'; }
  function filterModels() {
    var m = experienced() ? maker.value : '';
    for (var i = 1; i < sel.options.length; i++) {
      var o = sel.options[i], show = !m || o.getAttribute('data-maker') === m;
      o.hidden = !show; o.disabled = !show;
    }
    if (sel.selectedOptions[0] && sel.selectedOptions[0].disabled) { sel.selectedIndex = 0; buildColors(); }
  }
  function syncQuestions() {
    makerField.hidden = !experienced();
    everField.hidden = !firstTime();
    evalField.hidden = neverEvaluated();
    evalField.nextElementSibling.hidden = neverEvaluated();
    filterModels();
  }
  form.querySelectorAll('input[name="experience"]').forEach(function (r) { r.addEventListener('change', syncQuestions); });
  form.querySelectorAll('input[name="ever"]').forEach(function (r) {
    r.addEventListener('change', function () { syncQuestions(); if (r.checked && r.value === 'No') notYet(); });
  });
  maker.addEventListener('change', filterModels);
  sel.addEventListener('change', function () {
    var o = sel.selectedOptions[0];
    if (experienced() && o && o.getAttribute('data-maker')) maker.value = o.getAttribute('data-maker');
    buildColors();
  });

  // Color preference: the chosen model's colors, or hair-color families when no model is chosen yet.
  var colorOpts = document.getElementById('color-opts'), chart = document.getElementById('color-chart'), colorField = document.getElementById('color-field');
  function buildColors() {
    var a = byName[sel.value], prev = checked('color') || wantColor;
    colorOpts.innerHTML = '';
    var list;
    if (a && a.colors.length === 1) list = [[a.colors[0][0], a.colors[0][2]]];
    else if (a && a.colors.length) list = a.colors.map(function (c) { return [c[0], c[2]]; });
    else list = HAIR.map(function (h) { return ['Match my hair: ' + h[0], h[1], h[0]]; });
    list.push(['Not sure yet', '', 'Not sure yet']);
    list.forEach(function (c, i) {
      var lab = el('label', 'sch-swatch');
      var inp = el('input'); inp.type = 'radio'; inp.name = 'color'; inp.value = c[0];
      if (!i) inp.id = 'color-first';
      if (c[0] === prev || (c[2] && 'Match my hair: ' + c[2] === prev)) inp.checked = true;
      lab.appendChild(inp);
      var sp = el('span');
      if (c[1]) { var dot = el('i'); dot.style.setProperty('--c', c[1]); if (c[1].toLowerCase() === '#ffffff') dot.className = 'light'; sp.appendChild(dot); }
      var name = el('b', null, c[2] || c[0]);
      if (!c[2]) name.setAttribute('data-no-i18n', '');
      sp.appendChild(name);
      lab.appendChild(sp);
      colorOpts.appendChild(lab);
    });
    if (a && a.colors.length === 1) colorOpts.querySelector('input').checked = true;
    chart.href = 'hearing-aids.html' + (a ? '#' + a.id : '');
    colorField.querySelector('legend').textContent = a ? 'Is there a color you prefer for the ' + a.model + '?' : 'Is there a color you prefer?';
    wantColor = '';
  }
  buildColors();
  syncQuestions();

  // Never had a hearing evaluation: a gentle note before continuing.
  function notYet() {
    if (!window.huDialog) return;
    window.huDialog('sch-pop', 'np-title', function (box) {
      var h = el('h2', 'np-h', 'A note before you continue'); h.id = 'np-title';
      box.appendChild(h);
      box.appendChild(el('p', null, 'We truly believe you should first have a hearing evaluation with a provider in your city. The evaluation will show whether hearing aids are truly needed, and whether there are any medical concerns that a doctor should address. It can also give you peace of mind if it turns out to be an earwax blockage and not a true hearing loss.'));
      box.appendChild(el('p', null, 'If your provider recommends hearing aids and their bundled care pricing is within your budget, we believe that is a great outcome. Patients do best in the long term when they continue with follow-up care.'));
      box.appendChild(el('p', null, 'Hear Unbound was created for people who need or want premium technology at a fraction of the cost and are ready to move forward. Our program is built to fast-track service and get patients into hearing aids as soon as possible. The providers in our network are very busy with the patients in their own practices, and the speed and simplicity of our model is part of how we offer such strong discounts.'));
      box.appendChild(el('p', null, 'If hearing aids are recommended for you and you believe Hear Unbound is the better option, simply restart this questionnaire and we will get you scheduled with a provider in our network.'));
      var row = el('div', 'np-acts');
      var go = el('button', 'btn btn-gold', 'Continue scheduling'); go.type = 'button'; go.setAttribute('data-autofocus', '');
      go.addEventListener('click', function () { box.parentNode.close(); });
      var again = el('button', 'btn btn-ghost', 'Start over'); again.type = 'button';
      again.addEventListener('click', function () { box.parentNode.close(); form.reset(); syncQuestions(); buildColors(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      row.appendChild(go); row.appendChild(again);
      box.appendChild(row);
    });
  }

  var errBox = document.getElementById('sch-errors');
  var done = document.getElementById('sch-done');
  var copyText = document.getElementById('sch-copy-text');
  var last = null, started = 0, sending = false;
  form.addEventListener('focusin', function () { if (!started) started = Date.now(); });

  function val(name) { var e = form.elements[name]; return e && e.value != null ? String(e.value || '').trim() : ''; }
  function setInvalid(e, bad) { if (e) e.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  form.addEventListener('input', function (e) {
    if (e.target.getAttribute('aria-invalid') === 'true') setInvalid(e.target, false);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = [];
    var areaVal = checked('area'), expVal = checked('experience'), everVal = checked('ever'), evalVal = checked('evaluation');
    var contact = checked('contact'), time = checked('time');
    var name = form.elements.name, phone = form.elements.phone, email = form.elements.email, consent = form.elements.consent;

    if (!areaVal) errors.push(['area-first', 'Choose the area nearest you.']);
    if (!expVal) errors.push(['exp-first', 'Tell us if this is your first time or if you wear hearing aids now.']);
    if (expVal === 'first' && !everVal) errors.push(['ever-yes', 'Tell us if you have ever had a hearing evaluation appointment.']);
    if (!neverEvaluated() && !evalVal) errors.push(['eval-yes', 'Tell us if you have had a hearing evaluation in the last 6 months.']);
    setInvalid(name, !val('name')); if (!val('name')) errors.push(['name', 'Enter your name.']);
    var digits = val('phone').replace(/\D/g, '');
    var phoneBad = digits.length < 10 || digits.length > 11;
    setInvalid(phone, phoneBad); if (phoneBad) errors.push(['phone', 'Enter a 10-digit phone number.']);
    var emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'));
    setInvalid(email, emailBad);
    if (!val('email')) errors.push(['email', 'Enter your email address.']);
    else if (emailBad) errors.push(['email', 'Check the email address.']);
    if (!contact) errors.push(['contact-call', 'Choose the best way to reach you.']);
    if (!time) errors.push(['time-am', 'Choose the best time to reach you.']);
    if (!consent.checked) errors.push(['consent', 'Check the box to agree to be contacted.']);

    if (errors.length) {
      var firstArea = form.querySelector('input[name="area"]');
      if (firstArea && !firstArea.id) firstArea.id = 'area-first';
      errBox.innerHTML = '';
      var p = document.createElement('p'); p.style.margin = '0';
      p.textContent = errors.length === 1 ? 'One thing to fix before sending:' : errors.length + ' things to fix before sending:';
      var ul = document.createElement('ul');
      errors.forEach(function (er) {
        var li = document.createElement('li'), a = document.createElement('a');
        a.href = '#' + er[0]; a.textContent = er[1];
        a.addEventListener('click', function (ev) { ev.preventDefault(); var t = document.getElementById(er[0]); if (t) t.focus(); });
        li.appendChild(a); ul.appendChild(li);
      });
      errBox.appendChild(p); errBox.appendChild(ul);
      errBox.hidden = false; errBox.focus();
      return;
    }
    errBox.hidden = true;

    var lines = [
      'Hello Hear Unbound,', '',
      "I'd like to schedule a hearing evaluation appointment.", '',
      'Area: ' + AREAS[areaVal],
      'Hearing aid experience: ' + (expVal === 'experienced' ? 'Experienced hearing aid wearer' : 'First time considering hearing aids')
    ];
    if (expVal === 'first') lines.push('Ever had a hearing evaluation: ' + everVal);
    if (expVal === 'experienced') lines.push('Preferred manufacturer: ' + (val('maker') || 'No preference'));
    lines.push(
      'Model considering: ' + (val('aid') || 'Not sure yet'),
      'Color preference: ' + (checked('color') || 'Not sure yet'),
      'Hearing evaluation in the last 6 months: ' + (neverEvaluated() ? 'Never had a hearing evaluation' : evalVal),
      'Founders Rate: ' + (form.elements.founders.checked ? 'Yes, apply it if still available' : 'Not requested'),
      'Name: ' + val('name'),
      'Phone: ' + val('phone'),
      'Email: ' + val('email'),
      'Best way to reach me: ' + contact,
      'Best time: ' + time,
      'Language used on the site: ' + (document.documentElement.lang === 'es' ? 'Spanish' : 'English'),
      'Request source: Website scheduling page' + (params.get('founders') ? ' (Founders Rate pop-up)' : ''),
      '',
      'I agree to be contacted by phone, text or email about scheduling.'
    );
    var body = lines.join('\n');
    var subject = 'Hearing evaluation request: ' + AREAS[areaVal].split(' (')[0];
    last = [TO, subject, body];
    copyText.value = 'To: ' + TO + '\nSubject: ' + subject + '\n\n' + body;

    // Send it straight to our team (api/request.js). If that isn't available, prepare an email instead.
    if (sending) return;
    sending = true;
    var btn = form.querySelector('.sch-submit'), btnText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Sending your request…';
    var fields = {
      area: AREAS[areaVal],
      experience: expVal === 'experienced' ? 'Experienced hearing aid wearer' : 'First time considering hearing aids',
      ever: expVal === 'first' ? everVal : '',
      maker: expVal === 'experienced' ? (val('maker') || 'No preference') : '',
      model: val('aid') || 'Not sure yet',
      color: checked('color') || 'Not sure yet',
      evaluation: neverEvaluated() ? 'Never had a hearing evaluation' : evalVal,
      founders: form.elements.founders.checked ? 'Yes, apply it if still available' : 'Not requested',
      name: val('name'), phone: val('phone'), email: val('email'),
      contact: contact, time: time,
      language: document.documentElement.lang === 'es' ? 'Spanish' : 'English',
      source: 'Website scheduling page' + (params.get('founders') ? ' (Founders Rate pop-up)' : '')
    };
    var submit = window.huSubmit ? window.huSubmit({ fields: fields, consent: true, hp: val('website'), t: started ? Date.now() - started : 0 }) : Promise.resolve(false);
    submit.then(function (ok) {
      sending = false; btn.disabled = false; btn.textContent = btnText;
      var h = document.getElementById('sch-done-h'), msg = document.getElementById('sch-done-msg'), fb = document.getElementById('sch-fallback'), why = document.getElementById('sch-why');
      done.hidden = false;
      if (ok) {
        form.classList.add('is-sent');
        h.textContent = 'Your request was sent';
        msg.textContent = contact === 'Phone call' ? 'Thank you. Our digital team will call you to set up your onboarding call.'
          : contact === 'Text message' ? 'Thank you. Our digital team will text you to set up your onboarding call.'
          : 'Thank you. Our digital team will email you to set up your onboarding call.';
        fb.hidden = true; why.hidden = true;
        done.scrollIntoView({ block: 'center', behavior: 'smooth' });
        h.focus({ preventScroll: true });
        return;
      }
      h.textContent = 'Your request is ready to send';
      fb.hidden = false; why.hidden = false;
      var how = window.huMail ? window.huMail.send(TO, subject, body) : (window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body), 'app');
      msg.textContent = how === 'chooser'
        ? 'Choose how you would like to send it in the window that opened, then press send. Our digital team will contact you to set up your onboarding call.'
        : 'Your email app should now be open with your appointment request. Press send, and our digital team will contact you to set up your onboarding call.';
      if (how !== 'chooser') h.focus();
    });
  });

  var again = document.getElementById('sch-again');
  if (again) again.addEventListener('click', function () { if (last && window.huMail) window.huMail.send(last[0], last[1], last[2]); });
  var copyBtn = document.getElementById('sch-copy');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var label = copyBtn.textContent;
    function ok() { copyBtn.textContent = 'Copied'; setTimeout(function () { copyBtn.textContent = label; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyText.value).then(ok, function () { copyText.select(); });
    } else { copyText.select(); }
  });
})();
