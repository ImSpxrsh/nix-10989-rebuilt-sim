'use strict';
/*
 * CCTV dashboard for the fleet: a local web page with one live feed per instance (the instances are headless, so there are no windows).
 *   const cctv = startCctv(() => fleet.slots, { port: 8790 });      then open http://localhost:8790
 *   cctv.attach(slot)       call whenever a slot gets a (new) browser session
 *
 * It costs nothing while nobody is looking: the page tells the server every 1.5 s whether its tab is visible AND focused; only then does
 * the server ask the browsers for frames (Page.startScreencast) and push them out (server-sent events). Hidden, unfocused or closed: the
 * screencasts are stopped, nothing is captured, nothing is sent, and nothing ever opens a window on your screen.
 */
const http = require('http');

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fleet CCTV</title>
<style>
:root{--bg:#0b0d10;--card:#14181d;--ink:#e6e9ee;--mute:#8a93a0;--line:#232a33;--good:#4ade80;--bad:#f87171;--acc:#fbbf24}
@media (prefers-color-scheme: light){:root{--bg:#eef0f3;--card:#fff;--ink:#14181d;--mute:#5d6673;--line:#d9dde3;--good:#15803d;--bad:#b91c1c;--acc:#b45309}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:13px/1.4 system-ui,Segoe UI,sans-serif}
header{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:baseline;padding:12px 16px;border-bottom:1px solid var(--line)}
h1{font-size:16px;margin:0}.pill{border:1px solid var(--line);border-radius:99px;padding:2px 10px;color:var(--mute);background:var(--card)}
.live{color:var(--good)}.paused{color:var(--acc)}
#grid{display:grid;gap:10px;padding:12px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
.cam{position:relative;background:#000;border:1px solid var(--line);border-radius:8px;overflow:hidden;aspect-ratio:3/2}
.cam img{width:100%;height:100%;object-fit:cover;display:block;transition:filter .2s}
.cam.dim img{filter:grayscale(1) brightness(.35)}
.tag{position:absolute;left:6px;top:6px;background:rgba(0,0,0,.65);color:#fff;border-radius:5px;padding:1px 7px;font-weight:600}
.info{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(transparent,rgba(0,0,0,.8));color:#fff;padding:14px 8px 5px;display:flex;gap:10px;justify-content:space-between;font-variant-numeric:tabular-nums}
.rec{position:absolute;right:8px;top:8px;width:9px;height:9px;border-radius:50%;background:var(--bad);animation:b 1.2s infinite}.dim .rec{display:none}
@keyframes b{50%{opacity:.2}}
#note{padding:40px 16px;text-align:center;color:var(--mute)}
</style></head><body>
<header><h1>Fleet CCTV</h1><span id="state" class="pill paused">paused: this tab is not focused</span><span id="sum" class="pill">no feeds yet</span><span class="pill">headless instances: nothing opens on your screen</span></header>
<div id="grid"></div><div id="note">Feeds start when this tab is visible and focused, and stop the moment it is not.</div>
<script>
const grid = document.getElementById('grid'), state = document.getElementById('state'), sum = document.getElementById('sum'), cams = {};
const focused = () => document.visibilityState === 'visible' && document.hasFocus();
function cam(i){ if(cams[i]) return cams[i]; const d=document.createElement('div'); d.className='cam dim'; d.innerHTML='<img alt="instance '+i+'"><span class="tag">#'+i+'</span><span class="rec"></span><div class="info"><span class="a"></span><span class="b"></span></div>'; grid.appendChild(d); document.getElementById('note').style.display='none'; return cams[i]={el:d,img:d.querySelector('img'),a:d.querySelector('.a'),b:d.querySelector('.b')}; }
let last = null; const sid = Math.random().toString(36).slice(2);
function beat(){ const f = focused(); if (f !== last) { last = f; state.textContent = f ? 'live' : 'paused: this tab is not focused'; state.className = 'pill ' + (f ? 'live' : 'paused'); Object.values(cams).forEach(c => c.el.classList.toggle('dim', !f)); }
  fetch('/beat?id=' + sid + '&active=' + (f ? 1 : 0), { method: 'POST' }).catch(() => {}); }
setInterval(beat, 1500); beat(); ['visibilitychange','focus','blur'].forEach(e => addEventListener(e, beat));
const es = new EventSource('/events');
es.addEventListener('frame', e => { const m = JSON.parse(e.data); const c = cam(m.i); c.img.src = 'data:image/jpeg;base64,' + m.jpg; });
es.addEventListener('info', e => { const m = JSON.parse(e.data); const c = cam(m.i); c.a.textContent = m.screen === 'match' ? (m.phase + ' ' + m.timer + '  alliance ' + m.blue + '-' + m.red) : m.screen; c.b.textContent = 'episodes ' + m.episodes + ' | last ' + (m.lastYou == null ? '-' : m.lastYou) + ' | best ' + (m.best == null ? '-' : m.best);
  const all = Object.keys(cams).length; sum.textContent = all + ' feeds'; });
</script></body></html>`;

function startCctv(getSlots, { port = 8790, jpegQuality = 45, size = [480, 320], everyNth = 3, log = () => { } } = {}) {
  const clients = new Set(), beats = new Map();
  const attached = new Map(); // slot index -> { s, on }
  const isActive = () => { const now = Date.now(); for (const [, b] of beats) if (b.active && now - b.t < 4500) return true; return false; };
  let active = false;

  async function startOne(slot) {
    const a = attached.get(slot.i); if (!a || a.on || !slot.s) return;
    a.on = true;
    try { await slot.s.send('Page.startScreencast', { format: 'jpeg', quality: jpegQuality, maxWidth: size[0], maxHeight: size[1], everyNthFrame: everyNth }); } catch (e) { a.on = false; }
  }
  async function stopOne(slot) {
    const a = attached.get(slot.i); if (!a || !a.on) return; a.on = false;
    try { await slot.s.send('Page.stopScreencast'); } catch (e) { }
  }
  function attach(slot) {
    const s = slot.s, prev = attached.get(slot.i); attached.set(slot.i, { s, on: false });
    s.on('Page.screencastFrame', p => {
      s.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => { });
      if (active) push('frame', { i: slot.i, jpg: p.data });
    });
    if (active) startOne(slot);
  }
  function push(event, obj) { const msg = `event: ${event}\ndata: ${JSON.stringify(obj)}\n\n`; for (const r of clients) { try { r.write(msg); } catch (e) { clients.delete(r); } } }

  // follow the focus: start and stop every screencast with the viewer's tab
  setInterval(async () => {
    const now = isActive();
    if (now !== active) { active = now; log('cctv ' + (active ? 'viewer focused: streaming' : 'nobody watching: capture stopped')); for (const slot of getSlots()) await (active ? startOne(slot) : stopOne(slot)); }
    for (const [id, b] of beats) if (Date.now() - b.t > 30000) beats.delete(id);
  }, 700);
  // the text overlay: a cheap poll, only while someone is watching
  setInterval(async () => {
    if (!active) return;
    for (const slot of getSlots()) {
      if (!slot.s) continue;
      try { const [screen, h] = await Promise.all([slot.s.screen(), slot.s.hud()]); const st = slot.stats || {}; push('info', { i: slot.i, screen, phase: h && h.phase, timer: h && h.timer, red: h && h.red, blue: h && h.blue, episodes: st.episodes || 0, lastYou: st.lastYou == null ? null : st.lastYou, best: st.best == null ? null : st.best }); } catch (e) { }
    }
  }, 700);

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && url.pathname === '/beat') { beats.set(url.searchParams.get('id') || 'v', { t: Date.now(), active: url.searchParams.get('active') === '1' }); res.writeHead(204); return res.end(); }
    if (url.pathname === '/events') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write(': ok\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(PAGE);
  }).listen(port, '127.0.0.1', () => log('CCTV dashboard on http://localhost:' + port + ' (streams only while the tab is focused)'));
  return { attach, isActive: () => active, close: () => { try { server.close(); } catch (e) { } clients.forEach(r => { try { r.end(); } catch (e) { } }); } };
}
module.exports = { startCctv };
