'use strict';
// Does setStartPose land where asked?   node tools/test-startpose.js
// Sets several poses on the Single Player map (position + heading), reads the marker back, then starts a match from the last pose and
// saves a screenshot so the start can be compared with the default one.
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 40000 }); await sleep(1200);
    console.log('default marker:', JSON.stringify(await s.markerPose().then(m => m && { xm: +m.xm.toFixed(2), ym: +m.ym.toFixed(2), deg: m.deg })));
    const targets = [{ xm: 3.5, ym: 4.0, deg: 90 }, { xm: 3.5, ym: 6.5, deg: -120 }, { xm: 3.5, ym: 1.5, deg: 180 }, { xm: 3.5, ym: 4.0, deg: 0 }, { xm: 3.5, ym: 6.0, deg: 135 }];
    for (const t of targets) { const t0 = Date.now(); const got = await s.setStartPose(t); const e = Math.hypot(got.xm - t.xm, got.ym - t.ym); console.log(`asked ${JSON.stringify(t)} -> got ${JSON.stringify(got)}  (position error ${e.toFixed(2)} m, angle error ${Math.abs(((got.deg - t.deg + 540) % 360) - 180).toFixed(1)} deg, ${Date.now() - t0} ms)`); }
    await s.shot('shots/startpose-setup.png');
    const r = await s.toMatch({ timeoutMs: 60000 }); console.log('match started from that pose:', r.ok); await sleep(1500); await s.shot('shots/startpose-match.png');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
