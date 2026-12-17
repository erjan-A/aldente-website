/*
 * Premiere Arcade: event counting with Umami, in the Umami site of aldenteai.com
 * (the values are those of 08_BUILD/website-v2/site/src/data/analytics.ts). No cookies.
 * Umami loads on the production hosts only, so the test page, local copies and any other host send nothing.
 * The game calls tally(name, data) at the moment of an event. Events that come before Umami is there wait in a list.
 * The open event also says the language (lang: en or ru) and, after a move to the other language's page,
 * the site the visitor came from (ref).
 * Events, as they show in Umami: Arcade open, Arcade intro, Arcade side, Arcade start, Arcade end,
 * Arcade again, Arcade share, Arcade aldente. See README.md for their data.
 */
(function () {
  var HOSTS = ['aldenteai.com', 'www.aldenteai.com'];
  // Not on a page that lang.js is leaving for the page of the visitor's language: that page counts the visit.
  var live = HOSTS.indexOf(location.hostname) >= 0 && !document.documentElement.hasAttribute('data-leaving');
  var waiting = [];
  // lang.js saw where the visitor came from before it sent them to the page of their language.
  var cameFrom = '';
  try {
    cameFrom = sessionStorage.getItem('premiere.ref') || '';
    sessionStorage.removeItem('premiere.ref');
  } catch (e) { /* storage is off */ }
  var log = [];

  function ready() {
    return !!window.umami && typeof window.umami.track === 'function';
  }
  function flush() {
    if (!ready()) return;
    var sent = waiting.splice(0);
    for (var i = 0; i < sent.length; i++) window.umami.track(sent[i][0], sent[i][1]);
  }
  window.tally = function (name, data) {
    var event = ['Arcade ' + name, Object.assign({}, data)];
    if (name === 'open') {
      event[1].lang = document.documentElement.lang === 'ru' ? 'ru' : 'en';
      if (cameFrom) event[1].ref = cameFrom;
    }
    // The last events stay here for the tests, on every host.
    log.push(event);
    if (log.length > 100) log.shift();
    if (!live) return;
    if (waiting.length < 200) waiting.push(event);
    flush();
  };
  window.tally.log = log;
  if (!live) return;

  var script = document.createElement('script');
  script.defer = true;
  script.src = 'https://cloud.umami.is/script.js';
  script.setAttribute('data-website-id', 'd299bc9e-64f9-4a33-89c8-70683b9e3de7');
  script.setAttribute('data-host-url', 'https://gateway.umami.is');
  script.setAttribute('data-domains', HOSTS.join(','));
  // The address changes with the side and the game. One visit is one page view, without the query.
  script.setAttribute('data-exclude-search', 'true');
  script.onload = flush;
  document.head.appendChild(script);
  // Umami sets itself up a moment after its file loads.
  var tries = 0;
  var timer = setInterval(function () {
    flush();
    if (ready() || ++tries > 60) clearInterval(timer);
  }, 500);
})();
