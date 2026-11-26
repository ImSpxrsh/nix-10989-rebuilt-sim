'use strict';
// Pick the custom robot in the patched game, start a match and drive: which robot is it, and how fast does it go?   node tools/test-custom.js [teamText=NIX]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WANT = process.argv[2] || 'NIX', NUM = process.argv[3] || '10989';
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(1200);
    // find the NIX card (the smallest element mentioning 10989 and NIX), scroll it into view and press it with a real mouse click
    const pos = await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var e=all[0]; e.scrollIntoView({block:'center'}); var r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:(e.innerText||'').replace(/\s+/g,' ')}; })()`);
    await sleep(500); const pos2 = pos && await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    const picked = pos2 ? (await s.realClick(pos2.x, pos2.y), 'real click at ' + Math.round(pos2.x) + ',' + Math.round(pos2.y) + ' on "' + pos.t + '"') : 'no card';
    console.log('pick:', picked); await sleep(800);
    console.log('spec panel:', (await s.ev('document.body.innerText')).replace(/\s+/g,' ').replace(/^.*?Spec /,'Spec ').slice(0,330));
    const drive = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:b.innerText}; })()`);
    console.log('drive button:', drive && drive.t); if (drive) await s.realClick(drive.x, drive.y); await sleep(1200);
    await sleep(4000); await s.shot('shots/custom-setup.png');
    { const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { x: 40, y: 220, width: 380, height: 262, scale: 3 } }); require('fs').writeFileSync('shots/custom-preview-zoom.png', Buffer.from(r.data, 'base64')); }
    console.log('setup now says:', (await s.ev('document.body.innerText.slice(0,260)')).replace(/\s+/g, ' ').slice(0, 220));
    await s.shot('shots/custom-selected.png');
    const r = await s.toMatch({ timeoutMs: 90000 }); console.log('match started:', r.ok);
    for (let i = 0; i < 60; i++) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(200); }
    const st0 = await s.getState(); console.log('robot in the sim: team', (await s.workerEval('self.__st && self.__st.meta.robots[0].team'))[0].value, '| hopper cap', st0.cap, '| start', st0.pos.map(v => +v.toFixed(2)).join(','));
    await sleep(2500); await s.shot('shots/custom-match.png');
    await s.down('space'); await sleep(1500); console.log('dist', await s.ev('globalThis.__nixDist'), 'state', (await s.getState()).state, 'score', JSON.stringify((await s.getState()).score)); await s.up('space');
    await s.down('w'); let vmax = 0, t0 = st0.elapsed, tAcc = null;
    for (let i = 0; i < 40; i++) { await sleep(100); const st = await s.getState(); const v = Math.hypot(st.vel[0], st.vel[2]); vmax = Math.max(vmax, v); if (tAcc === null && v > 0.9 * 4.3) tAcc = st.elapsed - t0; }
    await s.up('w'); console.log('top speed seen while holding W:', vmax.toFixed(2), 'm/s (6329 feel: 4.3, 2910: 5.1); time to 90% of 4.3:', tAcc === null ? 'n/a' : tAcc.toFixed(2) + ' s');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
