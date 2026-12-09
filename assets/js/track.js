/* Visitor notifications for the portfolio — no cookies, no storage on the visitor's device.
   Sends small events to a Google Apps Script web app, which logs them in a Google Sheet
   and emails the owner (CV downloads, personal-link visits, daily summary).

   Personal links:  https://mightyartz27-gif.github.io/?ref=ubisoft
   Skip your own visits: open the site once with ?notrack=1 (it carries over to every link you click),
   or just log in to the admin (⚙) on that device. */
(function () {
  'use strict';

  // Paste the Apps Script web app URL here (ends with /exec). Empty = tracking off.
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbw_ztyp_rsCCttutwZ8H9VFwm6H1D7I2SIBQIFbqH0yjE_8X6GQkOUt4UfafcGCjPAn/exec';

  if (!ENDPOINT || !window.fetch) return;

  // Case studies are also shown inside the home page (iframe). There, the home page does the
  // tracking; this copy only reports how far the visitor scrolled.
  if (window.top !== window.self) {
    var maxPct = 0;
    var report = function () {
      var el = document.documentElement, h = el.scrollHeight - el.clientHeight;
      var pct = h > 0 ? Math.round(((window.scrollY || el.scrollTop) / h) * 100) : 100;
      if (pct > maxPct + 4 || (pct === 100 && maxPct < 100)) {
        maxPct = Math.min(100, pct);
        try { window.parent.postMessage({ akTrack: 'depth', pct: maxPct }, location.origin); } catch (e) {}
      }
    };
    addEventListener('scroll', report, { passive: true });
    setTimeout(report, 1500);
    return;
  }

  var q = new URLSearchParams(location.search);
  var REF = (q.get('ref') || q.get('r') || q.get('via') || '').slice(0, 60);
  var NOTRACK = q.has('notrack');

  // ---- who should not be tracked -------------------------------------------------
  function isOwner() {
    if (NOTRACK || location.hash === '#admin') return true;
    if (navigator.globalPrivacyControl) return true; // visitor asked not to be tracked
    if (/^(localhost|127\.|192\.168\.)/.test(location.hostname) || location.protocol === 'file:') return true;
    try { // the admin panel (⚙) keeps a GitHub token on the owner's own device
      var s = JSON.parse(localStorage.getItem('ak_github_v1') || '{}');
      if (s && s.token) return true;
    } catch (e) {}
    return false;
  }
  var BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|quora|pinterest|whatsapp|telegram|discord|skype|headless|lighthouse|pagespeed|gtmetrix|python|curl|wget|httpclient|java\/|go-http/i;
  if (isOwner() || BOT.test(navigator.userAgent) || navigator.webdriver) {
    carryParams(); // still keep ?notrack / ?ref on internal links
    return;
  }

  // ---- context ------------------------------------------------------------------
  function source() {
    var u = q.get('utm_source');
    if (u) return u;
    var r = document.referrer || '';
    if (!r) return 'Direct (link, app or bookmark)';
    var h = '';
    try { h = new URL(r).hostname.replace(/^www\./, ''); } catch (e) { return r.slice(0, 80); }
    if (h === location.hostname) return '';
    if (/linkedin\.com|lnkd\.in|com\.linkedin/.test(r)) return 'LinkedIn';
    if (/(^|\.)google\./.test(h)) return 'Google';
    if (/bing\.com/.test(h)) return 'Bing';
    if (/duckduckgo/.test(h)) return 'DuckDuckGo';
    if (/mail\.google|outlook|mail\.yahoo/.test(h)) return 'Email (' + h + ')';
    if (/behance/.test(h)) return 'Behance';
    if (/dribbble/.test(h)) return 'Dribbble';
    if (/github/.test(h)) return 'GitHub';
    if (/(facebook|fb\.)/.test(h)) return 'Facebook';
    if (/(t\.co|twitter|x\.com)/.test(h)) return 'X / Twitter';
    if (/instagram/.test(h)) return 'Instagram';
    return h;
  }
  function device() {
    var ua = navigator.userAgent, d = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop';
    var os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) && !/iPhone|iPad/.test(ua) ? 'Mac' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Linux/.test(ua) ? 'Linux' : '';
    var br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
    return [d, os, br].filter(Boolean).join(' · ');
  }
  function pageName() {
    var m = location.pathname.match(/case-studies\/([^\/]+)/);
    if (m) return 'Case study: ' + (document.title.split('—')[0].trim() || m[1]);
    return 'Home';
  }

  var START = Date.now();
  var SRC = source();
  var GEO = null; // filled by the lookup below

  // Approximate location + network/company. The IP is only used for this lookup and never stored.
  function lookup() {
    function t(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej('timeout'); }, ms); }); }
    function ipwho() {
      return fetch('https://ipwho.is/?fields=ip,success,city,region,country,country_code,connection', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || d.success === false) throw 'fail';
          var c = d.connection || {};
          return { ip: d.ip, city: d.city, region: d.region, country: d.country, org: c.org || '', isp: c.isp || '', domain: c.domain || '' };
        });
    }
    function geojs() {
      return fetch('https://get.geojs.io/v1/ip/geo.json', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) { return { ip: d.ip, city: d.city || '', region: d.region || '', country: d.country || '', org: d.organization_name || '', isp: '', domain: '' }; });
    }
    return Promise.race([ipwho(), t(3500)]).catch(function () { return Promise.race([geojs(), t(3500)]); }).catch(function () { return {}; });
  }

  // Short anonymous id so several events from one visit can be grouped (not reversible to the IP).
  function visitorId(ip) {
    var raw = (ip || '') + '|' + navigator.userAgent + '|' + new Date().toISOString().slice(0, 10);
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b).slice(0, 6), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 0; for (var i = 0; i < raw.length; i++) { h = (h * 31 + raw.charCodeAt(i)) | 0; }
    return Promise.resolve(('00000000' + (h >>> 0).toString(16)).slice(-8));
  }

  var ready = lookup().then(function (g) {
    return visitorId(g.ip).then(function (id) {
      delete g.ip;
      GEO = g; GEO.vid = id;
    });
  });

  var queue = [];
  function send(type, extra, beacon) {
    var ev = {
      type: type, page: pageName(), ref: REF, source: SRC, device: device(),
      lang: (navigator.language || ''), url: location.pathname, t: new Date().toISOString()
    };
    for (var k in extra) ev[k] = extra[k];
    function go() {
      for (var k2 in GEO) ev[k2] = GEO[k2];
      var body = JSON.stringify(ev);
      if (beacon && navigator.sendBeacon) { navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' })); return; }
      fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }).catch(function () {});
    }
    if (GEO) go(); else if (beacon) { GEO = GEO || {}; go(); } else ready.then(go);
  }

  // ---- events -------------------------------------------------------------------
  // Timeline of what this visitor opened, with the time spent on each item.
  var timeline = [], cur = null;
  function closeItem() {
    if (!cur) return;
    var sec = Math.round((Date.now() - cur.start) / 1000);
    if (sec >= 2) timeline.push({ item: cur.item, sec: sec, depth: cur.depth || 0 });
    cur = null;
  }
  function openItem(name) { closeItem(); cur = { item: name, start: Date.now(), depth: 0 }; send('view', { item: name }); }

  send('visit', {});
  if (pageName() !== 'Home') cur = { item: pageName(), start: START, depth: 0 }; // a case-study page opened on its own

  // Projects opened inside the home page (collections, case studies, prototypes, files)
  if (typeof window.renderOverlay === 'function') {
    var origRender = window.renderOverlay;
    window.renderOverlay = function (p) {
      var r = origRender.apply(this, arguments);
      try {
        var parent = window.OV && OV.parent ? OV.parent.title + ' \u203a ' : '';
        openItem(parent + (p && p.title ? p.title : 'Project'));
      } catch (e) {}
      return r;
    };
  }
  if (typeof window.closeProject === 'function') {
    var origClose = window.closeProject;
    window.closeProject = function () { closeItem(); return origClose.apply(this, arguments); };
  }
  // reading depth reported by an embedded case study
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.akTrack !== 'depth' || !cur) return;
    cur.depth = Math.max(cur.depth || 0, +e.data.pct || 0);
  });
  // reading depth on a case-study page opened directly
  if (pageName() !== 'Home') {
    addEventListener('scroll', function () {
      var el = document.documentElement, h = el.scrollHeight - el.clientHeight;
      var pct = h > 0 ? Math.round(((window.scrollY || el.scrollTop) / h) * 100) : 100;
      if (cur && pct > cur.depth) cur.depth = Math.min(100, pct);
    }, { passive: true });
  }

  // CV downloads and other file / contact clicks
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (a.id === 'cv-download-btn' || /\/cv\/|cv[-_].*\.pdf|resume/i.test(href)) { send('cv', { item: 'CV (PDF)', during: cur ? cur.item : '' }, true); return; }
    if (/\.pdf(\?|$)/i.test(href)) { send('view', { item: 'PDF: ' + decodeURIComponent(href.split('/').pop()) }, true); return; }
    if (/figma\.com/i.test(href)) { send('view', { item: 'Opened in Figma: ' + (cur ? cur.item : href.slice(0, 60)) }, true); return; }
    if (/linkedin\.com|behance|dribbble|mailto:|wa\.me|whatsapp|github\.com\/(?!mightyartz)/i.test(href)) send('contact', { item: href.replace(/^mailto:/, 'Email: ').slice(0, 90) }, true);
  }, true);

  // When the visitor leaves (or hides the tab): total time + the timeline with time per item
  var sentLeave = false;
  function leave() {
    if (sentLeave) return; sentLeave = true;
    var open = cur; closeItem();
    send('leave', { seconds: Math.round((Date.now() - START) / 1000), timeline: JSON.stringify(timeline.slice(-30)) }, true);
    if (open) cur = { item: open.item, start: Date.now(), depth: open.depth }; // keep counting if they come back
  }
  addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') leave();
    else { sentLeave = false; timeline = []; START = Date.now(); if (cur) cur.start = START; }
  });

  // "Still here" check-in every minute while the page is open (first 45 minutes), so the visit report
  // has the time spent even if the visitor stays long or their browser never sends the "leave" signal.
  setInterval(function () {
    if (document.visibilityState !== 'visible' || sentLeave || Date.now() - START > 45 * 60000) return;
    var tl = timeline.slice(-29);
    if (cur) { var s = Math.round((Date.now() - cur.start) / 1000); if (s >= 2) tl.push({ item: cur.item, sec: s, depth: cur.depth || 0 }); }
    send('ping', { seconds: Math.round((Date.now() - START) / 1000), timeline: JSON.stringify(tl) });
  }, 60000);

  carryParams();

  // Keep ?ref / ?notrack when moving to the case-study pages (no storage needed)
  function carryParams() {
    var keep = [];
    if (REF) keep.push('ref=' + encodeURIComponent(REF));
    if (NOTRACK) keep.push('notrack=1');
    if (!keep.length) return;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
      if (u.origin !== location.origin || /\.(pdf|jpg|png|webp|mp4)$/i.test(u.pathname)) return;
      keep.forEach(function (kv) { var p = kv.split('='); if (!u.searchParams.has(p[0])) u.searchParams.set(p[0], decodeURIComponent(p[1])); });
      a.setAttribute('href', u.pathname + u.search + u.hash);
    }, true);
  }
})();
