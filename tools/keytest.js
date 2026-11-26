'use strict';
// Which keys do what?  node tools/keytest.js   (real time, k=1). Saves screenshots to shots/ and prints the HUD score around each test.
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ headed: true, size: '640,480' });
  try {
    await s.goHome(); const r = await s.toMatch({}); console.log('match started', r.ok);
    await sleep(500);
    const snap = async n => { await s.shot('shots/key-' + n + '.png'); const h = await s.hud(); console.log(n.padEnd(14), 'hud', h && (h.phase + ' ' + h.timer + ' red ' + h.red + ' blue ' + h.blue)); };
    await snap('0-start');
    for (const [name, keys, ms] of [['1-W-forward', ['w'], 1500], ['2-S-back', ['s'], 1500], ['3-A-left', ['a'], 1200], ['4-D-right', ['d'], 1200], ['5-J-turn', ['j'], 1000], ['6-K-turn', ['k'], 1000], ['7-L-turn', ['l'], 1000], ['8-shift-intake', ['shift', 'w'], 1500], ['9-space-shoot', ['space'], 1500]]) {
      await s.setKeys(keys); await sleep(ms); await s.setKeys([]); await sleep(250); await snap(name);
    }
  } finally { await s.releaseAll().catch(() => { }); s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
