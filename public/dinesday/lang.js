/*
 * Premiere Arcade: which language to show, English or Russian. Runs first in the page, before anything is drawn.
 *
 * On the site the game has two pages. The <html> tag of each names both: data-en and data-ru.
 * - The English page: a browser that asks for Russian before English goes to the Russian page, with its
 *   campaign tags and hash kept. ?lang=en keeps English and ?lang=ru asks for Russian; either choice is
 *   remembered in this browser ("premiere.lang" in local storage). A browser that asks for neither stays.
 * - The Russian page is a fixed address: only ?lang=en leaves it.
 * A copy with one page (no data-ru on <html>, as on the test page) shows Russian in that same page.
 *
 * For the other scripts: t('English text') gives the text in the page's language (ru.js holds the Russian),
 * count(3, 'order') gives "3 orders" or its Russian form.
 */
(function () {
  var KEY = 'premiere.lang';
  var root = document.documentElement;
  var page = root.lang === 'ru' ? 'ru' : 'en';
  var params = new URLSearchParams(location.search);
  var asked = params.get('lang');
  var want = '';

  function russian() {
    return root.lang === 'ru';
  }
  window.t = function (text) {
    var words = window.RU;
    return russian() && words && typeof words[text] === 'string' ? words[text] : text;
  };
  window.count = function (n, word) {
    var forms = russian() && window.RU && window.RU[word];
    if (!forms) return n + ' ' + word + (Math.abs(n) === 1 ? '' : 's');
    var tens = Math.abs(n) % 100;
    var ones = tens % 10;
    return n + ' ' + forms[tens > 10 && tens < 20 ? 2 : ones === 1 ? 0 : ones > 1 && ones < 5 ? 1 : 2];
  };

  if (asked === 'en' || asked === 'ru') {
    want = asked;
    try { localStorage.setItem(KEY, asked); } catch (e) { /* storage is off: the choice holds for this visit */ }
    params.delete('lang');
  } else if (page === 'en') {
    try { want = localStorage.getItem(KEY) || ''; } catch (e) { /* storage is off */ }
    if (want !== 'en' && want !== 'ru') {
      want = '';
      var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
      for (var i = 0; i < list.length && !want; i++) {
        var code = String(list[i]).toLowerCase().split('-')[0];
        if (code === 'ru' || code === 'en') want = code;
      }
    }
  }

  var query = params.toString();
  var rest = (query ? '?' + query : '') + location.hash;
  if (want && want !== page) {
    var other = root.getAttribute('data-' + want);
    if (other) {
      // The other page would only see this page as where the visitor came from: hand it the real one.
      try {
        var site = (document.referrer.match(/^https?:\/\/([^/]+)/) || [])[1] || '';
        if (site && site !== location.host) sessionStorage.setItem('premiere.ref', site);
      } catch (e) { /* storage is off */ }
      // This page is on its way out: tally.js counts nothing here, the other page counts the visit.
      root.setAttribute('data-leaving', '');
      location.replace(other + rest);
      return;
    }
    root.lang = want;
  }
  if (asked) {
    // A sandboxed page may refuse a new address. The game goes on without it.
    try { history.replaceState(null, '', location.pathname + rest); } catch (e) { /* stays as it is */ }
  }

  // The page's own words: every element marked data-t, and every aria-label. On the site's Russian page
  // they are Russian already, and nothing changes.
  document.addEventListener('DOMContentLoaded', function () {
    if (!russian()) return;
    var marked = document.querySelectorAll('[data-t]');
    for (var i = 0; i < marked.length; i++) marked[i].innerHTML = window.t(marked[i].innerHTML);
    var named = document.querySelectorAll('[aria-label]');
    for (var j = 0; j < named.length; j++) named[j].setAttribute('aria-label', window.t(named[j].getAttribute('aria-label')));
    // The canvas draws text too: it needs the Russian letters before the first game starts.
    if (document.fonts && document.fonts.load) {
      document.fonts.load('20px Pop', 'Жар');
      document.fonts.load('700 16px Allo', 'Жар');
    }
  });
})();
