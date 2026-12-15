// Schedule page: prefill from the URL, validate, then hand the request to the visitor's email app.
(function () {
  var promo = document.getElementById('promo');
  var pClose = promo && promo.querySelector('.close');
  if (pClose) pClose.addEventListener('click', function () { promo.remove(); });

  var form = document.getElementById('sch-form');
  if (!form) return;
  var TO = 'info@hearunbound.com';
  var AREAS = { north: 'North of Orlando (Altamonte Springs and Winter Park)', west: 'West of Orlando (Clermont)', south: 'South of Orlando (Kissimmee)' };
  var params = new URLSearchParams(location.search);

  // Prefill the area from a map pin and the hearing aid from the lineup.
  var area = params.get('area');
  if (area && AREAS[area]) {
    var r = form.querySelector('input[name="area"][value="' + area + '"]');
    if (r) r.checked = true;
  }
  var aid = params.get('aid');
  if (aid) {
    var sel = document.getElementById('aid');
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].text === aid) { sel.selectedIndex = i; break; }
    }
  }

  var errBox = document.getElementById('sch-errors');
  var done = document.getElementById('sch-done');
  var copyText = document.getElementById('sch-copy-text');

  function val(name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
  function setInvalid(el, bad) { if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false'); }

  form.addEventListener('input', function (e) {
    if (e.target.getAttribute('aria-invalid') === 'true') setInvalid(e.target, false);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = [];
    var areaVal = (form.querySelector('input[name="area"]:checked') || {}).value;
    var name = form.elements.name, phone = form.elements.phone, email = form.elements.email, consent = form.elements.consent;
    var contact = (form.querySelector('input[name="contact"]:checked') || {}).value || 'Phone call';

    if (!areaVal) errors.push(['area-first', 'Choose the area nearest you.']);
    setInvalid(name, !val('name')); if (!val('name')) errors.push(['name', 'Enter your name.']);
    var digits = val('phone').replace(/\D/g, '');
    var phoneBad = digits.length < 10 || digits.length > 11;
    setInvalid(phone, phoneBad); if (phoneBad) errors.push(['phone', 'Enter a 10-digit phone number.']);
    var emailBad = val('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'));
    var emailMissing = contact === 'Email' && !val('email');
    setInvalid(email, emailBad || emailMissing);
    if (emailBad) errors.push(['email', 'Check the email address.']);
    else if (emailMissing) errors.push(['email', 'Add an email address, or choose call or text.']);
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
      'Hello Hear Unbound,',
      '',
      "I'd like to schedule a hearing evaluation appointment.",
      '',
      'Area: ' + AREAS[areaVal],
      'Hearing aid: ' + (val('aid') || 'Not sure yet'),
      'Recent audiogram: ' + (form.elements.audiogram.checked ? 'Yes' : 'No'),
      'Name: ' + val('name'),
      'Phone: ' + val('phone'),
      'Email: ' + (val('email') || 'Not provided'),
      'Best way to reach me: ' + contact,
      'Best time: ' + val('time'),
      '',
      'I agree to be contacted by phone, text or email about scheduling.'
    ];
    var body = lines.join('\n');
    var subject = 'Hearing evaluation request: ' + AREAS[areaVal].split(' (')[0];
    copyText.value = 'To: ' + TO + '\nSubject: ' + subject + '\n\n' + body;
    done.hidden = false;
    var h = done.querySelector('h2'); if (h) h.focus();
    window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });

  var copyBtn = document.getElementById('sch-copy');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var label = copyBtn.textContent;
    function ok() { copyBtn.textContent = 'Copied'; setTimeout(function () { copyBtn.textContent = label; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyText.value).then(ok, function () { copyText.select(); });
    } else { copyText.select(); }
  });
})();
