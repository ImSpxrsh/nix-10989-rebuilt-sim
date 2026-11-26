'use strict';
// Open the Leaderboard (keyboard), press WATCH on the first row that has it (the user's own replay is #2), and see what the replay
// viewer shows: is there an input (key / stick) overlay we can read?   node tools/watch-leaderboard.js [row index among WATCH buttons]
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = s => s.ev(`document.body.innerText.replace(/\\s+/g,' ')`);
(async () => {
  const which = +(process.argv[2] || 0);
  const s = await launch({ headed: true, size: '1100,760' });
  try {
    await s.goHome(); await sleep(1500);
    await s.menuKeys(['down', 'down', 'down', 'down', 'enter']); await sleep(2500);
    console.log('screen:', (await text(s)).slice(0, 160));
    const list = await s.ev(`[...document.querySelectorAll('button,a,[role=button]')].map((b,i)=>({i,t:(b.innerText||'').replace(/\\s+/g,' ').trim(),r:b.getBoundingClientRect().toJSON()})).filter(b=>/^watch$/i.test(b.t))`);
    console.log('WATCH buttons:', list.length);
    if (!list[which]) throw new Error('no WATCH button #' + which);
    const b = list[which]; await s.realClick(b.r.x + b.r.width / 2, b.r.y + b.r.height / 2);
    for (const t of [2, 6, 12]) { await sleep(t === 2 ? 2000 : t === 6 ? 4000 : 6000); await s.shot('shots/viewer-' + t + 's.png'); console.log(`--- viewer @${t}s text: ` + (await text(s)).slice(0, 600)); }
    console.log('buttons now:', JSON.stringify(await s.ev(`[...document.querySelectorAll('button,a,[role=button]')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim()).filter(Boolean).slice(0,40)`)));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
