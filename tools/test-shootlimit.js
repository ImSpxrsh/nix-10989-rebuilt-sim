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
    // into our own zone (field -x): hold S until x < -5.5, then compare top speed with and without the shoot key (Space) while driving along z
    await s.down('s'); for (let i = 0; i < 120; i++) { const st = await s.getState(); if (st.pos[0] < -5.5) break; await sleep(60); } await s.up('s'); await sleep(1500);
    const run = async (shoot, key) => { const st0 = await s.getState(); if (Math.abs(st0.vel[0]) + Math.abs(st0.vel[2]) > 0.2) await sleep(1200); if (shoot) await s.down('space'); await s.down(key); let vmax = 0; for (let i = 0; i < 25; i++) { await sleep(60); const st = await s.getState(); vmax = Math.max(vmax, Math.hypot(st.vel[0], st.vel[2])); } await s.up(key); if (shoot) await s.up('space'); await sleep(1500); return vmax; };
    const r1 = await run(false, 'd'), r2 = await run(true, 'a'), r3 = await run(false, 'd'), r4 = await run(true, 'a');
    console.log('peak speed over 1.5 s, moving along z in our zone (limit should cut it to about 0.3 x 4.3 = 1.29 m/s while Space is held):');
    console.log('  no shoot key:', r1.toFixed(2), r3.toFixed(2), '| shoot key held:', r2.toFixed(2), r4.toFixed(2));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
