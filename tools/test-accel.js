'use strict';
// How consistent is the custom robot's acceleration?  3 runs in each of W, S, A, D from rest, in the open neutral zone.   node tools/test-accel.js [teamText] [teamNumber]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WANT = process.argv[2] || 'NIX', NUM = process.argv[3] || '10989';
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(1200);
    const pick = () => s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); all[0].scrollIntoView({block:'center'}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    await pick(); await sleep(500); const c = await pick(); if (c) await s.realClick(c.x, c.y); await sleep(800);
    const d = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`); if (d) await s.realClick(d.x, d.y);
    await sleep(800); await s.toMatch({ timeoutMs: 90000 });
    for (let i = 0; i < 60; i++) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(200); }
    // out into open space: hold W until x > -1
    await s.down('w'); for (let i = 0; i < 80; i++) { const st = await s.getState(); if (st.pos[0] > -1.2) break; await sleep(60); } await s.up('w'); await sleep(1500);
    const dirs = { w: [1, 0], s: [-1, 0], d: [0, 1], a: [0, -1] }, res = {};
    for (const k of ['w', 's', 'd', 'a', 'w', 's', 'd', 'a', 'w', 's', 'd', 'a']) {
      const a = await s.getState(); if (Math.hypot(a.vel[0], a.vel[2]) > 0.2) await sleep(1200);
      const st0 = await s.getState(), t0 = st0.elapsed; let t2 = null, vmax = 0, vAt05 = null; await s.down(k);
      for (let i = 0; i < 40; i++) { const st = await s.getState(), v = Math.hypot(st.vel[0], st.vel[2]); vmax = Math.max(vmax, v); if (t2 === null && v >= 2) t2 = st.elapsed - t0; if (vAt05 === null && st.elapsed - t0 >= 0.5) vAt05 = v; if (v > 4.2 && i > 5) break; await sleep(40); }
      await s.up(k); (res[k] = res[k] || []).push({ t2, vAt05: vAt05 === null ? null : +vAt05.toFixed(2), vmax: +vmax.toFixed(2) }); await sleep(1500);
      const e = await s.getState(); if (Math.abs(e.pos[0]) > 7 || Math.abs(e.pos[2]) > 3.3) { await s.down(k === 'w' ? 's' : 'w'); await sleep(600); await s.up(k === 'w' ? 's' : 'w'); }
    }
    for (const k of ['w', 's', 'd', 'a']) console.log(k.toUpperCase(), res[k].map(r => `time to 2 m/s ${r.t2 === null ? 'n/a' : r.t2.toFixed(2) + 's'}, v at 0.5 s ${r.vAt05}, peak ${r.vmax}`).join(' | '));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
