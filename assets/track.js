/* Portfolio visit alerts — cookie-free.
   Sends small anonymous events (page, source, city, company network, device)
   to a Google Apps Script that emails Aziz. Nothing is stored in the visitor's
   browser: no cookies, no localStorage writes, no fingerprint kept across days. */
(function () {
  'use strict';

  // Paste the Apps Script web app URL here (ends with /exec). Empty = tracking off.
  var ENDPOINT = '';

  if (!ENDPOINT) return;
  if (window.top !== window) return;               // case studies embedded in the portfolio: the parent page tracks them
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  if (navigator.webdriver) return;
  var ua = navigator.userAgent || '';
  if (/bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|linkedinbot|whatsapp|telegram/i.test(ua)) return;

  var qs = new URLSearchParams(location.search);
  if (qs.get('notrack') === '1' || location.hash === '#admin') return;
  // The owner's own devices: the admin panel already keeps a GitHub login here.
  try { var gh = JSON.parse(localStorage.getItem('ak_github_v1') || '{}'); if (gh && gh.token) return; } catch (e) {}

  var REF = (qs.get('ref') || '').slice(0, 60);
  var started = Date.now();
  var geo = null, geoReady, queue = [];

  // ---- where they came from
  function source() {
    var u = qs.get('utm_source');
    if (u) return u;
    var r = document.referrer || '';
    if (!r) return 'Direct / email / app';
    var h = '';
    try { h = new URL(r).hostname.replace(/^www\./, ''); } catch (e) { return 'Unknown'; }
    if (h === location.hostname) return 'Internal';
    if (/google\./.test(h)) return 'Google Search';
    if (/linkedin\.com|lnkd\.in/.test(h)) return 'LinkedIn';
    if (/bing\.com/.test(h)) return 'Bing';
    if (/duckduckgo/.test(h)) return 'DuckDuckGo';
    if (/behance/.test(h)) return 'Behance';
    if (/dribbble/.test(h)) return 'Dribbble';
    if (/facebook|fb\.com/.test(h)) return 'Facebook';
    if (/instagram/.test(h)) return 'Instagram';
    if (/t\.co$|twitter|x\.com/.test(h)) return 'X / Twitter';
    if (/github/.test(h)) return 'GitHub';
    if (/mail|outlook|proton/.test(h)) return 'Email';
    return h;
  }

  // ---- device
  function device() {
    var os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' :
      /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other';
    var br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' :
      /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    var kind = /Mobi|iPhone|Android(?!.*Tablet)/.test(ua) ? 'mobile' : 'desktop';
    return os + ' · ' + br + ' · ' + kind;
  }

  // ---- short daily visitor id (hash of network + browser + date). Changes every day, never stored.
  function hash(s) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
        return Array.prototype.map.call(new Uint8Array(b).slice(0, 5), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Promise.resolve((h >>> 0).toString(16));
  }

  // ---- city, country and network owner (company network or internet provider)
  function lookup() {
    function get(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }); }
    return get('https://ipwho.is/').then(function (j) {
      if (!j || j.success === false) throw 0;
      var c = j.connection || {};
      return { ip: j.ip, city: j.city, region: j.region, country: j.country, org: c.org || c.isp || '', isp: c.isp || '', domain: c.domain || '' };
    }).catch(function () {
      return get('https://free.freeipapi.com/api/json').then(function (j) {
        return { ip: j.ipAddress, city: j.cityName, region: j.regionName, country: j.countryName, org: j.asnOrganization || j.asnOrganisation || '', isp: '', domain: '' };
      });
    }).catch(function () { return { ip: '', city: '', region: '', country: '', org: '', isp: '', domain: '' }; })
      .then(function (g) {
        var day = new Date().toISOString().slice(0, 10);
        return hash((g.ip || 'noip') + '|' + ua + '|' + day).then(function (v) { g.visitor = v; delete g.ip; return g; });
      });
  }

  function payload(type, extra) {
    var p = {
      type: type,
      page: pageName(),
      url: location.pathname + location.search,
      ref: REF,
      source: source(),
      referrer: (document.referrer || '').slice(0, 200),
      device: device(),
      lang: navigator.language || '',
      screen: screen.width + 'x' + screen.height,
      tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
      t: new Date().toISOString()
    };
    if (geo) for (var k in geo) p[k] = geo[k];
    if (extra) for (var e in extra) p[e] = extra[e];
    return JSON.stringify(p);
  }

  function pageName() {
    var t = document.title || '';
    if (/\/case-studies\//.test(location.pathname)) return 'Case study: ' + t.split(/ [—–-] /)[0];
    return 'Portfolio home';
  }

  function send(type, extra, beacon) {
    if (!geo) { queue.push([type, extra]); return; }
    var body = payload(type, extra);
    if (beacon && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
    }
    try { fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }); } catch (e) {}
  }

  geoReady = lookup().then(function (g) {
    geo = g;
    var q = queue; queue = [];
    q.forEach(function (x) { send(x[0], x[1]); });
  });

  // ---- events
  send('visit');

  var lastOpen = '';
  function trackOpen(title, parent) {
    var name = parent ? parent + ' › ' + title : title;
    if (!name || name === lastOpen) return;
    lastOpen = name;
    send('open', { item: name });
  }

  // Project overlays on the portfolio page
  function hookOverlay() {
    if (typeof window.renderOverlay !== 'function' || window.renderOverlay.__tracked) return false;
    var orig = window.renderOverlay;
    var wrapped = function (p) {
      var r = orig.apply(this, arguments);
      try {
        var par = window.OV && window.OV.parent ? window.OV.parent.title : '';
        if (p && p.title) trackOpen(p.title, par);
      } catch (e) {}
      return r;
    };
    wrapped.__tracked = true;
    window.renderOverlay = wrapped;
    return true;
  }
  if (!hookOverlay()) window.addEventListener('load', hookOverlay);

  // Clicks: CV, contact, outbound links. Keeps ?ref= on links to other pages of the site.
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (a.id === 'cv-download-btn' || /\/cv\/|cv[-_ ].*\.pdf|resume/i.test(href)) { send('cv_download', { item: href.split('/').pop() }, true); return; }
    if (/^mailto:/i.test(href)) { send('contact', { item: 'Email' }, true); return; }
    if (/^tel:/i.test(href)) { send('contact', { item: 'Phone' }, true); return; }
    if (/linkedin\.com/i.test(href)) { send('contact', { item: 'LinkedIn profile' }, true); return; }
    if (/wa\.me|whatsapp/i.test(href)) { send('contact', { item: 'WhatsApp' }, true); return; }
    if (/figma\.com/i.test(href)) { send('open', { item: 'Figma file: ' + (a.textContent || href).trim().slice(0, 60) }, true); }
    if (REF) {
      try {
        var u = new URL(a.href, location.href);
        if (u.origin === location.origin && !u.searchParams.get('ref')) { u.searchParams.set('ref', REF); a.href = u.toString(); }
      } catch (e) {}
    }
  }, true);

  // Time on page (sent once, when the tab is hidden or closed)
  var leftSent = false;
  function leave() {
    if (leftSent) return;
    var sec = Math.round((Date.now() - started) / 1000);
    if (sec < 3) return;
    leftSent = true;
    send('leave', { seconds: sec }, true);
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leave(); });
  window.addEventListener('pagehide', leave);
})();
