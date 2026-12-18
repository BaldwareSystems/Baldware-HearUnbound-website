// Runs in <head> before the page paints: applies the visitor's saved display choices
// (light/dark, motion on/off, English/Spanish) so nothing flashes the wrong way first.
// Without a saved choice: light theme, motion follows the system setting, and the
// language follows the visitor's phone or browser language.
(function () {
  var d = document.documentElement, t = null, m = null, l = null;
  d.classList.add('js');
  window.huReduced = function () { return d.getAttribute('data-motion') === 'off'; };
  try { t = localStorage.getItem('hu-theme'); m = localStorage.getItem('hu-motion'); l = localStorage.getItem('hu-lang'); } catch (e) {}
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  d.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  d.setAttribute('data-motion', m === 'on' || m === 'off' ? m : (reduce ? 'off' : 'on'));
  // no saved choice yet: follow the phone or browser language (Spanish if it is set to any Spanish)
  if (l !== 'en' && l !== 'es') {
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    l = /^es\b/i.test(String(langs[0] || '')) ? 'es' : 'en';
  }
  if (l === 'es') {
    d.setAttribute('lang', 'es');
    d.classList.add('i18n-wait');
    // never leave the page hidden if the Spanish text fails to load
    setTimeout(function () { d.classList.remove('i18n-wait'); }, 2500);
  }
})();
