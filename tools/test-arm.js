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
    const ang = async () => { const o = JSON.parse(await s.ev('JSON.stringify(globalThis.__nixStatus||null)')); if (!o || !o.armPart) return null; const q = o.armPart, sg = q[3] < 0 ? -1 : 1; return +(2 * Math.atan2(sg * q[2], sg * q[3]) * 180 / Math.PI).toFixed(1); };
    const trace = async (label, ms) => { const out = []; const t0 = Date.now(); while (Date.now() - t0 < ms) { out.push(await ang()); await sleep(250); } console.log(label.padEnd(26), out.join(' ')); };
    await trace('idle (arm angle, deg):', 2000);
    await s.down('shift'); await trace('Shift held (intake):', 3000); await s.up('shift');
    await trace('Shift released:', 3000);
    await s.down('shift'); await sleep(1500); await s.down('space'); await trace('Shift + Space held:', 3000); await s.up('space'); await s.up('shift');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
