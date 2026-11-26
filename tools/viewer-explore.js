'use strict';
// Open the replay viewer (leaderboard -> WATCH #0), then press the named viewer controls one after another with a screenshot after each.
//   node tools/viewer-explore.js "2910 v2" "Video"        (names are the visible labels of the viewer's buttons)
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = s => s.ev(`document.body.innerText.replace(/\\s+/g,' ')`);
(async () => {
  const steps = process.argv.slice(2);
  const s = await launch({ headed: true, size: '1100,760' });
  try {
    await s.goHome(); await sleep(1500);
    await s.menuKeys(['down', 'down', 'down', 'down', 'enter']); await sleep(2500);
    const list = await s.ev(`[...document.querySelectorAll('button')].map(b=>({t:(b.innerText||'').trim(),r:b.getBoundingClientRect().toJSON()})).filter(b=>/^watch$/i.test(b.t))`);
    await s.realClick(list[0].r.x + list[0].r.width / 2, list[0].r.y + list[0].r.height / 2); await sleep(5000);
    const btnPos = label => s.ev(`(function(){var L=${JSON.stringify(label)}.toLowerCase();var bs=[...document.querySelectorAll('button,[role=button],[role=menuitem],[role=option],li,div,span')].filter(function(b){var r=b.getBoundingClientRect();return r.width>2&&r.height>2&&((b.innerText||b.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim().toLowerCase()===L)});if(!bs.length)return null;var r=bs[0].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    let n = 0;
    for (const label of steps) {
      const p = await btnPos(label); console.log(`click "${label}":`, p ? 'found' : 'NOT FOUND');
      if (p) { await s.realClick(p.x, p.y); await sleep(2500); }
      n++; await s.shot(`shots/viewer-step${n}.png`);
      console.log('  buttons:', JSON.stringify(await s.ev(`[...document.querySelectorAll('button,[role=button],[role=menuitem],[role=option]')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim()).filter(Boolean).slice(0,40)`)));
      console.log('  text:', (await text(s)).slice(0, 400));
    }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
