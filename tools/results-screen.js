'use strict';
// What does the post-match summary show (human player share, bot share, total)?   node tools/results-screen.js [k=16]
// Plays one match at high speed, waits for the HUD to go away, then dumps the page text and a screenshot of the summary.
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const K = +(process.argv[2] || 16);
  const s = await launch({ headed: true, hook: HOOK, size: '900,700' });
  try {
    await s.goHome(); const r = await s.toMatch({ timeoutMs: 90000 }); if (!r.ok) throw new Error('no match');
    await s.setK(K); const t0 = Date.now(); let last = null, gone = 0;
    while (Date.now() - t0 < 120000) {
      const h = await s.hud().catch(() => null); if (h) { last = h; gone = 0; } else if (++gone >= 8) break; await sleep(100);
    }
    console.log('match ended after', ((Date.now() - t0) / 1000).toFixed(0), 'real s; last HUD:', JSON.stringify(last));
    await sleep(2500); // let the summary animate in
    console.log('screen():', await s.screen());
    const txt = await s.ev(`document.body.innerText.replace(/[ \\t]+/g,' ').replace(/\\n\\s*\\n+/g,'\\n').slice(0,2500)`);
    console.log('---- page text ----\n' + txt + '\n-------------------');
    await s.shot('shots/results-summary.png'); fs.writeFileSync('shots/results-summary.txt', txt);
    const btns = await s.ev(`[...document.querySelectorAll('button,a,[role=button]')].map(b=>(b.innerText||'').replace(/\\s+/g,' ').trim()).filter(Boolean).slice(0,20)`);
    console.log('buttons:', JSON.stringify(btns));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
