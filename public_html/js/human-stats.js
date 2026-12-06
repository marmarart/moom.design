/* Privacy-first, cookieless real-human analytics for moom.design */
(function () {
  'use strict';
  if (navigator.webdriver) return;
  if (/HeadlessChrome|PhantomJS|SlimerJS|Lighthouse|Playwright|Puppeteer/i.test(navigator.userAgent)) return;

  var start = Date.now();
  var sent = false;

  function refHost() {
    if (!document.referrer) return '';
    try {
      var u = new URL(document.referrer);
      if (u.hostname === location.hostname) return 'internal';
      return u.hostname;
    } catch (e) {
      return '';
    }
  }

  function send(ev) {
    if (sent) return;
    sent = true;
    var payload = JSON.stringify({
      p: location.pathname || '/',
      r: refHost(),
      w: window.innerWidth || 0,
      d: Math.min(3600, Math.max(0, Math.round((Date.now() - start) / 1000))),
      ev: ev || 'view'
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/collect.php', new Blob([payload], { type: 'application/json' }));
    } else if (window.fetch) {
      fetch('/collect.php', { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(function () {});
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') send('leave');
  });
  window.addEventListener('pagehide', function () { send('leave'); });
  setTimeout(function () {
    if (!sent && document.visibilityState === 'visible') send('ping');
  }, 4000);
})();
