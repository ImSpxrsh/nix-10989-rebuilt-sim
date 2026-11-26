'use strict';
// Which script files does the Replays screen load?  Opens the menu entry only (read-only), lists the new JS chunks, fetches them to site-js/.
const { launch } = require('./rebuilt-session'); const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ headed: false });
  try {
    await s.goHome(); const before = new Set(await s.ev(`performance.getEntriesByType('resource').map(r=>r.name)`));
    console.log('replays click:', JSON.stringify(await s.ev(`__rb.click('^replays')`)));
    await sleep(4000);
    const after = await s.ev(`performance.getEntriesByType('resource').map(r=>r.name)`);
    const fresh = after.filter(n => !before.has(n) && /\.js(\?|$)/.test(n)); console.log('new chunks:', fresh.length);
    for (const u of fresh) { const t = await (await fetch(u)).text(); const name = u.split('/').pop().split('?')[0]; fs.writeFileSync('site-js/' + name, t); console.log(name.padEnd(30), String(t.length).padStart(8), /metas|durationMs|RBRP|frcreplay/.test(t) ? '<-- replay code' : ''); }
    console.log('screen text:', (await s.ev(`document.body.innerText.slice(0,300).replace(/\s+/g,' ')`)));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
