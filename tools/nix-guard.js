// ---- auto-patch: wrap the game's module loader (globalThis.TURBOPACK) and patch each module's code as it registers ----
// Rules: the newest published rules (fetched by the extension into data-nix-patches) if they suit this extension, else the bundled ones.
(function () {
  'use strict';
  if (window.__nixHook) return; window.__nixHook = 1;
  var AP = window.__nixAutoPatch || (typeof __nixAutoPatch !== 'undefined' ? __nixAutoPatch : null);
  var S = window.__nixMods = window.__nixMods || { chunks: {}, models: {}, errors: [] };
  var VER = (typeof __nixBundled !== 'undefined' && __nixBundled.ext) || '0';
  var cmp = function (a, b) { a = String(a).split('.').map(Number); b = String(b).split('.').map(Number); for (var i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); } return 0; };
  var rules = null, off = false; try { off = localStorage.getItem('nixModsOff') === '1'; } catch (e) { }
  if (off) { S.rules = 'off (mod menu)'; return; }
  var pick = function () {
    if (rules) return rules;
    var r = typeof __nixBundled !== 'undefined' ? __nixBundled : null, src = 'bundled';
    try { var a = document.documentElement && document.documentElement.getAttribute('data-nix-patches'); if (a) { var q = JSON.parse(a); if (q && q.format === 1 && Array.isArray(q.sets) && cmp(q.ext, VER) === 0) { r = q; src = 'published'; } } } catch (e) { }
    rules = r; if (r) { S.rules = src + ' (game build ' + String(r.build).slice(0, 8) + ')'; S.expected = r.sets.map(function (s) { return s.label; }); r.sets.forEach(function (s) { s.done = {}; s.modes = []; }); }
    return r;
  };
  var patchFn = function (fn) {
    var R = pick(); if (!R || !AP) return fn;
    var src; try { src = Function.prototype.toString.call(fn); } catch (e) { return fn; }
    var out = src, any = false;
    R.sets.forEach(function (s) {
      if (Object.keys(s.done).length === s.edits.length) return;
      var res = AP.applyAll(out, s.edits, s.done); if (!res) return;
      res.found.forEach(function (k) { s.done[k] = 1; }); s.modes = s.modes.concat(res.modes); out = res.out; any = true;
      if (Object.keys(s.done).length === s.edits.length) S.chunks[s.label] = 'patched' + (s.modes.indexOf('fuzzy') >= 0 ? ' (by shape)' : '');
    });
    if (!any) return fn;
    try { return (0, eval)('(' + out + ')\n//# sourceURL=nix-patched-module'); } catch (e) { S.errors.push('a patched module did not compile: ' + String(e && e.message || e)); return fn; }
  };
  var fix = function (chunk) { if (Array.isArray(chunk)) for (var i = 0; i < chunk.length; i++) if (typeof chunk[i] === 'function') chunk[i] = patchFn(chunk[i]); return chunk; };
  var wrap = function (v) {
    if (!v || v.__nixWrapped) return v;
    if (Array.isArray(v)) v.forEach(fix);
    var op = v.push; if (typeof op !== 'function') return v;
    try { Object.defineProperty(v, 'push', { configurable: true, writable: true, value: function () { for (var i = 0; i < arguments.length; i++) fix(arguments[i]); return op.apply(this, arguments); } }); Object.defineProperty(v, '__nixWrapped', { value: 1 }); } catch (e) { }
    return v;
  };
  var cur = wrap(window.TURBOPACK || []);
  try { Object.defineProperty(window, 'TURBOPACK', { configurable: true, get: function () { return cur; }, set: function (v) { cur = wrap(v); } }); } catch (e) { S.errors.push('could not hook the module loader'); }
})();

// NIX mod safety guard (runs in the page before the game). Once NIX is in use it stops anything that could send a result off the machine, and it hides the NIX card on screens that look like multiplayer or ranked (a text heuristic, not tested against the real multiplayer screen).
(function () {
  'use strict';
  if (window.__nixGuard) return; window.__nixGuard = 1;
  const warn = (w, u) => { try { console.warn('[nix] blocked ' + w + ' while the NIX robot is in use:', String(u).slice(0, 120)); } catch (e) { } };
  const on = () => !!window.__nixActive;
  const ALLOW = /\/account\/prefs/;
  const of = window.fetch;
  window.fetch = function (i, o) {
    const m = String((o && o.method) || (i && i.method) || 'GET').toUpperCase(), u = typeof i === 'string' ? i : (i && i.url) || String(i);
    if (on() && m !== 'GET' && m !== 'HEAD' && !ALLOW.test(u)) { warn('fetch ' + m, u); return Promise.resolve(new Response('{"error":"blocked by the NIX mod"}', { status: 403, headers: { 'Content-Type': 'application/json' } })); }
    return of.apply(this, arguments);
  };
  const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__nix = [String(m).toUpperCase(), String(u)]; return xo.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () { const k = this.__nix; if (on() && k && k[0] !== 'GET' && k[0] !== 'HEAD' && !ALLOW.test(k[1])) { warn('xhr ' + k[0], k[1]); try { this.abort(); } catch (e) { } return; } return xs.apply(this, arguments); };
  if (navigator.sendBeacon) { const sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (u) { if (on()) { warn('beacon', u); return false; } return sb.apply(null, arguments); }; }
  for (const n of ['WebSocket', 'WebTransport']) { const C = window[n]; if (!C) continue; window[n] = new Proxy(C, { construct(t, a, nt) { if (on()) { warn(n, a[0]); throw new Error('blocked by the NIX mod'); } return Reflect.construct(t, a, nt); } }); }
  // NIX in use: the setup screen shows "Robot 10989". Sticky until the page is reloaded.
  
  const tick = () => {
    const t = document.body ? document.body.innerText || '' : '';
    if (/Robot\s+(10989|484|293)\b/.test(t)) window.__nixActive = true;
    const other = /\b(multiplayer|ranked|room code|join a room|lobby)\b/i.test(t) && !/single\s*player/i.test(t);
    if (!document.body) return;
    for (const el of document.querySelectorAll('button,[role=button],a,div,li')) {
      const x = el.innerText || ''; if (x.length > 160 || !/\b(10989|484|293)\b/.test(x) || !/(NIX|Phoenix|BLAST|Bruiser|Roboforce|SPIKE)/.test(x)) continue;
      const robot = /10989/.test(x) ? 'phoenix' : /293/.test(x) ? 'spike' : 'bruiser', cfg = (() => { try { return JSON.parse(document.documentElement.getAttribute('data-nix-settings') || '{}'); } catch (e) { return {}; } })(), hide = other || cfg[robot] === false;
      if (el.dataset.nixHidden !== (hide ? '1' : '0')) { el.dataset.nixHidden = hide ? '1' : '0'; el.style.display = hide ? 'none' : ''; }
    }
  };
  setInterval(tick, 400);
})();

// ---- status badge: a small pill next to the site's logo (top left) that says whether the mods loaded ----
(function () {
  'use strict';
  try {
    if (window.__nixBadge) return; window.__nixBadge = 1;
    const start = Date.now(); let el = null, open = false;
    const COL = { ok: ['#0f3d24', '#1f8f55', '#b8f5d2'], bad: ['#4a1414', '#c0392b', '#ffd0cb'], warn: ['#4a3a10', '#c99a1c', '#ffe9a8'], wait: ['#1d2430', '#4a5568', '#cbd5e1'] };
    const state = () => {
      const S = window.__nixMods || { chunks: {}, models: {}, errors: [] }, ch = Object.entries(S.chunks || {}), badC = ch.filter(e => !/^patched/.test(e[1])), md = Object.entries(S.models || {}), badM = md.filter(e => e[1] !== 'ok'), errs = S.errors || [];
      const lines = [];
      ch.forEach(e => lines.push((/^patched/.test(e[1]) ? 'OK    ' : 'ERROR ') + e[0] + (/^patched/.test(e[1]) ? '' : ' - ' + e[1])));
      md.forEach(e => lines.push((e[1] === 'ok' ? 'OK    ' : 'ERROR ') + 'model ' + e[0] + (e[1] === 'ok' ? '' : ' - ' + e[1])));
      errs.forEach(e => lines.push('ERROR ' + e));
      const miss = (S.expected || []).filter(n => !S.chunks[n]); if (miss.length && Date.now() - start > 12000) miss.forEach(n => { badC.push([n, 'not found: the game changed']); lines.push('ERROR ' + n + ' - not found: the game changed'); });
      if (S.rules) lines.push('rules: ' + S.rules);
      let up = null; try { up = JSON.parse(document.documentElement.getAttribute('data-nix-update') || 'null'); } catch (e) { }
      if (up && up.tag) lines.push('UPDATE ' + up.tag + ' available: ' + up.url);
      if (badC.length || badM.length || errs.length) {
        const why = badC.length && /changed/.test(String(badC[0][1])) ? 'the game was updated' + (up && up.tag ? ', update ' + up.tag + ' available' : '') : 'see details';
        return { k: 'bad', t: 'Mods error: ' + why, d: lines };
      }
      if (ch.length) return { k: up && up.tag ? 'warn' : 'ok', t: up && up.tag ? 'Mods loaded, update ' + up.tag + ' available' : 'Mods loaded successfully', d: lines };
      if (Date.now() - start > 8000) return { k: 'warn', t: 'Mods not active', d: ['The extension is on but none of the game files were patched.', 'Try reloading the page, or check chrome://extensions.'] };
      return { k: 'wait', t: 'Loading mods...', d: ['Waiting for the game files.'] };
    };
    const make = () => {
      if (el) { if (!el.isConnected && document.documentElement) document.documentElement.appendChild(el); if (rb && !rb.isConnected && document.documentElement) document.documentElement.appendChild(rb); return; }                  // React re-renders can drop foreign nodes: put it back
      if (!document.documentElement) return;
      el = document.createElement('div'); el.id = 'nix-mods-badge'; el.style.cssText = 'position:fixed;top:6px;left:12px;z-index:2147483647;font:600 11px/1 system-ui,Segoe UI,sans-serif;padding:5px 10px;border-radius:999px;border:1px solid;cursor:pointer;white-space:nowrap;user-select:none;box-shadow:0 2px 8px rgba(0,0,0,.35)';
      el.addEventListener('click', () => { open = !open; render(); });
      document.documentElement.appendChild(el);
      rb = document.createElement('div'); rb.id = 'nix-mods-retry'; rb.textContent = '↻'; rb.title = 'Retry the mods (reloads the page)';
      rb.style.cssText = 'position:fixed;top:6px;left:12px;z-index:2147483647;font:700 13px/1 system-ui,Segoe UI,sans-serif;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:50%;border:1px solid #4a5568;background:#1d2430;color:#cbd5e1;cursor:pointer;user-select:none;box-shadow:0 2px 8px rgba(0,0,0,.35)';
      rb.addEventListener('click', () => { try { sessionStorage.removeItem('nixSwReload'); } catch (e) { } location.reload(); });
      document.documentElement.appendChild(rb);
    };
    let box = null, rb = null;
    const cfg = () => { try { return JSON.parse(document.documentElement.getAttribute('data-nix-settings') || '{}'); } catch (e) { return {}; } };
    const place = () => {
      const a = [].slice.call(document.querySelectorAll('header a, nav a, a[href="/"]')).find(n => { if (n.id === 'nix-mods-badge') return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.top < 90 && r.left < 320; });
      if (a) { const r = a.getBoundingClientRect(); el.style.left = Math.round(r.right + 10) + 'px'; el.style.top = Math.max(4, Math.round(r.top + (r.height - 22) / 2)) + 'px'; } else { el.style.left = '12px'; el.style.top = '6px'; }
      if (rb) { const r2 = el.getBoundingClientRect(); rb.style.left = Math.round(r2.right + 6) + 'px'; rb.style.top = el.style.top; }
      if (box) { box.style.left = el.style.left; box.style.top = (parseInt(el.style.top, 10) + 30) + 'px'; }
    };
    const render = () => {
      make(); if (!el) return; const s = state(), c = COL[s.k];
      el.textContent = (s.k === 'ok' ? '✓ ' : s.k === 'bad' ? '⚠ ' : '') + s.t; el.style.background = c[0]; el.style.borderColor = c[1]; el.style.color = c[2];
      if (open) { if (!box) { box = document.createElement('pre'); box.style.cssText = 'position:fixed;z-index:2147483647;margin:0;max-width:520px;white-space:pre-wrap;font:12px/1.45 ui-monospace,Consolas,monospace;padding:10px 12px;border-radius:8px;background:#10141a;color:#e8ecf2;border:1px solid #3a4658;box-shadow:0 4px 16px rgba(0,0,0,.5)'; document.documentElement.appendChild(box); } if (!box.isConnected) document.documentElement.appendChild(box); box.textContent = s.d.join('\n'); box.style.display = 'block'; } else if (box) box.style.display = 'none';
      try { document.documentElement.setAttribute('data-nix-status', JSON.stringify({ k: s.k, t: s.t, d: s.d })); } catch (e) { }
      const show = cfg().badge !== false; el.style.display = show ? '' : 'none'; if (rb) rb.style.display = show ? 'flex' : 'none'; if (!show && box) box.style.display = 'none';
      place();
    };
    const tick = () => { try { render(); } catch (e) { } };
    setInterval(tick, 1000); document.addEventListener('DOMContentLoaded', tick); tick();
  } catch (e) { }
})();

// ---- service worker: the site's own worker can answer game-file requests from its cache, which would bypass the extension's redirects. Remove it and stop it coming back. ----
(function () {
  'use strict';
  try {
    if (!('serviceWorker' in navigator) || window.__nixSwGuard) return; window.__nixSwGuard = 1;
    navigator.serviceWorker.register = function () { return Promise.reject(new DOMException('service workers are turned off by the mods extension', 'SecurityError')); };
    navigator.serviceWorker.getRegistrations().then(rs => {
      if (!rs.length) return;
      return Promise.all(rs.map(r => r.unregister())).then(() => (self.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : null)).then(() => {
        let done = false; try { done = sessionStorage.getItem('nixSwReload') === '1'; sessionStorage.setItem('nixSwReload', '1'); } catch (e) { }
        if (!done) location.reload();
      });
    }).catch(() => { });
  } catch (e) { }
})();
