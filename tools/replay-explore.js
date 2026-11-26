'use strict';
// Open the site's Replays screen with the keyboard (Down x4, Enter), upload the user's replay (their file, their offer) and see what
// the viewer shows.   node tools/replay-explore.js
const { launch } = require('./rebuilt-session');
const FILE = 'C:\\Users\\vivaa\\Downloads\\rebuilt-2026-11-03-1103-2910.frcreplay';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = s => s.ev(`document.body.innerText.replace(/\\s+/g,' ')`);
(async () => {
  const s = await launch({ headed: true, size: '1000,720' });
  try {
    await s.goHome(); await sleep(1500);
    await s.menuKeys(['down', 'down', 'down', 'down', 'enter']); await sleep(2500);       // SINGLEPLAYER, MULTIPLAYER, RANKED, LEADERBOARD, REPLAYS
    console.log('screen text:', (await text(s)).slice(0, 500));
    await s.shot('shots/replays-1.png');
    const doc = await s.send('DOM.getDocument', { depth: -1, pierce: true });
    const q = await s.send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: 'input[type=file]' });
    console.log('file inputs found:', q.nodeIds.length);
    if (q.nodeIds.length) {
      await s.send('DOM.setFileInputFiles', { files: [FILE], nodeId: q.nodeIds[0] }); await sleep(4000);
      console.log('after upload text:', (await text(s)).slice(0, 700));
      await s.shot('shots/replays-2.png');
      console.log('buttons:', JSON.stringify(await s.ev(`[...document.querySelectorAll('button,a,[role=button]')].map(b=>(b.innerText||'').replace(/\\s+/g,' ').trim()).filter(Boolean).slice(0,30)`)));
    }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
