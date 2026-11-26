'use strict';
// Plays ONE match with the tuned teacher bot (real speed) and looks for the game's own replay export on the results / Replays screens.
//   NOPATCH=1 node tools/replay-run.js [paramsFile=results/t2/best.json]
const fs = require('fs'), path = require('path');
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook'), { playEpisode } = require('./teacher');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const paramsFile = path.resolve(process.argv[2] || path.join(__dirname, '..', 'results', 't2', 'best.json'));
const DL = path.resolve(__dirname, '..', 'results', 'replays'); fs.mkdirSync(DL, { recursive: true });
(async () => {
  const P = JSON.parse(fs.readFileSync(paramsFile, 'utf8')).P;
  const s = await launch({ size: '1280,800', hook: [CLOCK, STATE].join(';\n') });
  await s.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL }).catch(e => console.log('download behavior:', e.message));
  try {
    const r = await playEpisode(s, P, { k: 1, log: l => { if (l.t % 20 < 0.3) console.log('  ', JSON.stringify({ t: l.t, mode: l.mode, hop: l.hop })); } });
    console.log('summary', JSON.stringify(r.summary));
    await sleep(1500);
    console.log('RESULTS SCREEN:', (await s.ev('document.body.innerText')).replace(/\s+/g, ' ').slice(0, 700));
    console.log('BUTTONS:', JSON.stringify(await s.ev(`[].slice.call(document.querySelectorAll('button,a,[role=button]')).map(function(b){return (b.innerText||b.getAttribute('aria-label')||'').trim()}).filter(Boolean)`)));
    await s.shot('shots/replay-run-results.png');
    const pos = await s.ev('(function(){var b=[].slice.call(document.querySelectorAll("button")).filter(function(x){return /^save file$/i.test((x.innerText||"").trim())})[0]; if(!b) return null; b.scrollIntoView({block:"center"}); var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    if (!pos) console.log('no SAVE FILE button'); else { const b0 = new Set(fs.readdirSync(DL)); await s.realClick(pos.x, pos.y); let got = null; for (let i = 0; i < 40 && !got; i++) { await sleep(500); got = fs.readdirSync(DL).find(f => !b0.has(f) && !/.crdownload$/.test(f)); } console.log('saved:', got ? path.join(DL, got) + ' ' + fs.statSync(path.join(DL, got)).size + ' bytes' : 'nothing appeared in ' + DL); }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
