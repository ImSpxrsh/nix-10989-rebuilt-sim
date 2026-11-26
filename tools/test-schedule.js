'use strict';
// Do synthetic in-page key events drive the robot, and what does a FULL summary look like?   node tools/test-schedule.js [k=8]
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook'), AGENT = require('./agent-page');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const K = +(process.argv[2] || 8);
  const s = await launch({ headed: true, hook: HOOK + ';' + AGENT, size: '900,700' });
  try {
    await s.goHome(); const r = await s.toMatch({ timeoutMs: 90000 }); if (!r.ok) throw new Error('no match');
    // an open-loop try: intake while driving forward, turn a little, then shoot; repeated every 14 game seconds for the whole match
    const sched = []; for (let t = 0; t < 170; t += 14) sched.push([t, t + 4, ['shift', 'w']], [t + 4, t + 5, ['j']], [t + 5, t + 12, ['space']]);
    await s.ev(`__ag.schedule(${JSON.stringify(sched)}); __ag.start(); true`);
    await s.setK(K); const t0 = Date.now(); let gone = 0, last = null;
    while (Date.now() - t0 < 150000) { const h = await s.hud().catch(() => null); if (h) { last = h; gone = 0; } else if (++gone >= 8) break; await sleep(100); }
    console.log('match over after', ((Date.now() - t0) / 1000).toFixed(0), 'real s; last HUD', JSON.stringify(last));
    await s.ev('__ag.stop(); true'); await sleep(2500);
    console.log('summary:', JSON.stringify(await s.summary()));
    const full = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync('shots/summary-full.png', Buffer.from(full.data, 'base64'));
    console.log('full-page screenshot saved: shots/summary-full.png');
    const txt = await s.ev(`document.body.innerText.replace(/[ \\t]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n')`); fs.writeFileSync('shots/summary-full.txt', txt);
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
