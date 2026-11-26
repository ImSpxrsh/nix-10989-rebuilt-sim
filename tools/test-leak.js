'use strict';
// Pick the custom robot in the patched game, start a match and drive: which robot is it, and how fast does it go?   node tools/test-custom.js [teamText=NIX]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WANT = process.argv[2] || 'BLAST', NUM = process.argv[3] || '10989';
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE, 'globalThis.__bruMarkers = true;'].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(6000);
    // find the NIX card (the smallest element mentioning 10989 and NIX), scroll it into view and press it with a real mouse click
    const pos = await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var e=all[0]; e.scrollIntoView({block:'center'}); var r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:(e.innerText||'').replace(/\s+/g,' ')}; })()`);
    await sleep(500); const pos2 = pos && await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    const picked = pos2 ? (await s.realClick(pos2.x, pos2.y), 'real click at ' + Math.round(pos2.x) + ',' + Math.round(pos2.y) + ' on "' + pos.t + '"') : 'no card';
    console.log('pick:', picked); await sleep(800);
    console.log('spec panel:', (await s.ev('document.body.innerText')).replace(/\s+/g,' ').replace(/^.*?Spec /,'Spec ').slice(0,330));
    const drive = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:b.innerText}; })()`);
    console.log('drive button:', drive && drive.t); if (drive) await s.realClick(drive.x, drive.y); await sleep(1200);
    await sleep(2500);
    const crop = async (name, x, y, w, h) => { const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 3 } }); require('fs').writeFileSync('shots/' + name + '.png', Buffer.from(r.data, 'base64')); };
    const r = await s.toMatch({ timeoutMs: 90000 }); console.log('match started:', r.ok);
    for (let i = 0; i < 60; i++) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(200); }
    await sleep(800);
    const P = (v) => v.map(x => +x.toFixed(2)); let leaks = 0, maxLeak = 0, samples = 0, minHop = 99;
    await s.down('space');
    for (let k = 0; k < 40; k++) {
      await sleep(150);
      const r = (await s.workerEval('(function(){var s=self.__st;if(!s)return null;var rb=s.meta.robots[0];return JSON.stringify({pos:rb.pos,quat:rb.quat,hop:rb.hopperFuel||0,fuel:Array.from(s.fuel)});})()'))[0].value; if (!r) continue; const st = JSON.parse(r);
      const qy = st.quat[1], qw = st.quat[3], yaw = 2 * Math.atan2(qy, qw), c = Math.cos(yaw), sn = Math.sin(yaw); let leakNow = 0; samples++;
      for (let i = 0; i < st.fuel.length; i += 3) { const dx = st.fuel[i] - st.pos[0], dy = st.fuel[i + 1], dz = st.fuel[i + 2] - st.pos[2]; const lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < 0.9 && Math.abs(lz) < 0.9 && dy < 0.3 && (Math.abs(lx) > 0.45 || Math.abs(lz) > 0.47)) leakNow++; }
      leaks += leakNow; maxLeak = Math.max(maxLeak, leakNow); if (k % 4 === 0 && k < 24) { const near = []; for (let i = 0; i < st.fuel.length; i += 3) { const dx = st.fuel[i] - st.pos[0], dy = st.fuel[i + 1], dz = st.fuel[i + 2] - st.pos[2]; const lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.hypot(lx, lz) < 1.3 && dy > 0.05) near.push([lx, dy, lz]); } near.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])); console.log("t" + k, "hop", st.hop, "n", near.length, JSON.stringify(near.slice(0, 7).map(P))); }
    }
    await s.up('space');
    console.log('LEAK samples', samples, 'avg balls on the floor just outside the bumper', (leaks / samples).toFixed(2), 'max', maxLeak, 'score', JSON.stringify((await s.getState()).score.blue));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
