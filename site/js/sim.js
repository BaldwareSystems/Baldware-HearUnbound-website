/* Hearing simulator: a restaurant conversation with background noise. The slider moves from
   "without hearing aids" (muffled speech, loud room) to "with hearing aids" (clear speech,
   softer room). The sound is shaped in the browser with the Web Audio API. Nothing is
   recorded or sent. Recordings: assets/audio (same sample as altamontefamilyhearing.com). */
(function () {
  var box = document.getElementById('sim');
  if (!box) return;
  var play = box.querySelector('.sim-play'), range = box.querySelector('#sim-clarity');
  var hint = box.querySelector('.sim-hint'), cap = box.querySelector('.sim-cap');
  var haze = box.querySelector('.sim-haze'), path = box.querySelector('.sim-wave path');
  var screen = box.querySelector('.sim-screen');
  var LINES = [
    { s: 1, t: "Oh hey! It's been forever. How's the family?", a: 0.1, b: 2.84 },
    { s: 0, t: 'Good, really good. Sophie just turned sixteen on Saturday. We had the whole family over.', a: 3.32, b: 8.66 },
    { s: 1, t: "Sorry, it's so loud in here. She turned… sixty?", a: 9.32, b: 13.1 },
    { s: 0, t: "Sixteen! Six-teen. She's got her driving permit and everything.", a: 14.1, b: 19.54 },
    { s: 1, t: "Sixteen! Stop it. Wasn't she just starting school?", a: 20.16, b: 23.96 }
  ];
  var ctx = null, nodes = null, bufs = null, srcs = null, startAt = 0, offset = 0, dur = 24.03;
  var playing = false, raf = 0, lastLine = -1, shown = 0, loading = false;
  var reduced = function () { return !!(window.huReduced && window.huReduced()); };
  var t = function () { return Number(range.value) / 100; };
  var lowpass = function (x) { return 480 * Math.pow(33, x); };   // muffled to clear
  var shelf = function (x) { return 9 * x; };                     // adds back the high pitches
  var noise = function (x) { return 0.55 - 0.35 * x; };           // the room gets quieter

  function say(msg) { hint.textContent = msg; }
  function setIcon(on) {
    play.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
    play.setAttribute('aria-label', on ? 'Pause the sample conversation' : 'Play the sample conversation');
  }
  function look() {
    var x = t();
    haze.style.opacity = (1 - x).toFixed(2);
    cap.style.filter = 'blur(' + ((1 - x) * 5).toFixed(2) + 'px)';
    cap.style.opacity = (0.5 + 0.5 * x).toFixed(2);
    path.style.opacity = (0.35 + 0.65 * x).toFixed(2);
    range.style.setProperty('--fill', range.value + '%');
    screen.classList.toggle('clear', x >= 0.5);
    range.setAttribute('aria-valuetext', x < 0.2 ? 'Without hearing aids' : x < 0.5 ? 'Mostly without hearing aids' : x < 0.8 ? 'Mostly with hearing aids' : 'With hearing aids');
    if (nodes) {
      var now = ctx.currentTime;
      nodes.lp.frequency.setTargetAtTime(lowpass(x), now, 0.05);
      nodes.hs.gain.setTargetAtTime(shelf(x), now, 0.05);
      nodes.ng.gain.setTargetAtTime(noise(x), now, 0.05);
    }
  }
  function fetchBuf(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); }); });
  }
  function setup() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.reject(new Error('no audio'));
    ctx = new AC();
    return Promise.all([fetchBuf('assets/audio/conversation-1.mp3'), fetchBuf('assets/audio/restaurant-ambience.mp3')]).then(function (b) {
      bufs = b; dur = b[0].duration;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
      var hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 2200;
      var sg = ctx.createGain(); sg.gain.value = 0.16;
      var an = ctx.createAnalyser(); an.fftSize = 1024;
      var nl = ctx.createBiquadFilter(); nl.type = 'lowpass'; nl.frequency.value = 6000; nl.Q.value = 0.5;
      var ng = ctx.createGain();
      lp.connect(hs); hs.connect(sg); sg.connect(ctx.destination); sg.connect(an);
      nl.connect(ng); ng.connect(ctx.destination);
      nodes = { lp: lp, hs: hs, sg: sg, an: an, nl: nl, ng: ng, data: new Uint8Array(an.fftSize) };
      look();
    });
  }
  function begin() {
    var d = ctx.createBufferSource(); d.buffer = bufs[0]; d.connect(nodes.lp);
    var n = ctx.createBufferSource(); n.buffer = bufs[1]; n.loop = true; n.connect(nodes.nl);
    startAt = ctx.currentTime - offset;
    d.start(0, offset); n.start(0, offset % bufs[1].duration);
    srcs = [d, n];
    playing = true; setIcon(true);
    say('Move the slider while it plays');
    tick();
  }
  function stop(keep) {
    if (srcs) srcs.forEach(function (s) { try { s.stop(); } catch (e) {} });
    srcs = null;
    if (keep) offset = Math.min(dur, ctx.currentTime - startAt);
    playing = false; setIcon(false);
    cancelAnimationFrame(raf);
  }
  function words(line, at) {
    var w = line.t.split(' '), p = (at - line.a) / Math.max(0.1, line.b - line.a);
    return Math.max(0, Math.min(w.length, Math.ceil(p * w.length)));
  }
  function showLine(i, n) {
    if (i !== lastLine) {
      lastLine = i; shown = 0; cap.textContent = '';
      var dot = document.createElement('span');
      dot.className = 'sim-dot ' + (LINES[i].s ? 'a' : 'b');
      cap.appendChild(dot);
    }
    var w = LINES[i].t.split(' ');
    while (shown < n) {
      var s = document.createElement('span');
      s.className = 'sim-word';
      s.textContent = w[shown];
      cap.appendChild(s);
      shown++;
    }
  }
  function wave() {
    if (reduced()) { path.setAttribute('d', 'M0 85H600'); return; }
    nodes.an.getByteTimeDomainData(nodes.data);
    var dta = nodes.data, step = Math.max(1, Math.floor(dta.length / 150)), d = '';
    for (var i = 0, k = 0; i < dta.length; i += step, k++) {
      var x = (i / dta.length) * 600, y = 85 + ((dta[i] - 128) / 128) * 150;
      d += (k ? 'L' : 'M') + x.toFixed(1) + ' ' + Math.max(4, Math.min(166, y)).toFixed(1);
    }
    path.setAttribute('d', d);
  }
  function tick() {
    if (!playing) return;
    var at = ctx.currentTime - startAt;
    if (at >= dur) { finish(); return; }
    wave();
    for (var i = LINES.length - 1; i >= 0; i--) {
      if (at >= LINES[i].a) { showLine(i, words(LINES[i], at)); break; }
    }
    raf = requestAnimationFrame(tick);
  }
  function finish() {
    stop(false); offset = 0; lastLine = -1;
    path.setAttribute('d', 'M0 85H600');
    say('Conversation finished. Press play to hear it again.');
  }
  play.addEventListener('click', function () {
    if (loading) return;
    if (playing) { stop(true); say('Paused. Press play to continue.'); return; }
    if (!ctx) {
      loading = true; say('Loading…');
      setup().then(function () { loading = false; begin(); }, function () { loading = false; say('The audio could not load. Please try again later.'); });
      return;
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (offset === 0) { cap.textContent = ''; lastLine = -1; }
    begin();
  });
  range.addEventListener('input', look);
  // pause if the visitor scrolls far away or switches tabs
  document.addEventListener('visibilitychange', function () { if (document.hidden && playing) { stop(true); say('Paused. Press play to continue.'); } });
  look();
})();
