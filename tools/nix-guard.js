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
    if (/Robot\s+(10989|484)\b/.test(t)) window.__nixActive = true;
    const other = /\b(multiplayer|ranked|room code|join a room|lobby)\b/i.test(t) && !/single\s*player/i.test(t);
    if (!document.body) return;
    for (const el of document.querySelectorAll('button,[role=button],a,div,li')) {
      const x = el.innerText || ''; if (x.length > 160 || !/\b(10989|484)\b/.test(x) || !/(NIX|Phoenix|BLAST|Bruiser|Roboforce)/.test(x)) continue;
      const hide = other;
      if (el.dataset.nixHidden !== (hide ? '1' : '0')) { el.dataset.nixHidden = hide ? '1' : '0'; el.style.display = hide ? 'none' : ''; }
    }
  };
  setInterval(tick, 400);
})();
