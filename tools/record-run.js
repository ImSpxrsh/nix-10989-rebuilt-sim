'use strict';
// Plays ONE match with the tuned teacher bot at real speed and records the screen to an mp4.
//   NOPATCH=1 node tools/record-run.js [paramsFile=results/t2/best.json] [outDir=results/record]
// Local only: the game runs from the local cache, nothing is signed in or submitted. Training-only state hook (the teacher reads physics state).
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook'), { playEpisode } = require('./teacher');
const paramsFile = path.resolve(process.argv[2] || path.join(__dirname, '..', 'results', 't2', 'best.json'));
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'results', 'record')), FR = path.join(OUT, 'frames');
fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
(async () => {
  const P = JSON.parse(fs.readFileSync(paramsFile, 'utf8')).P;
  const s = await launch({ size: '1280,720', hook: [CLOCK, STATE].join(';\n') });
  const frames = []; let n = 0;
  s.on('Page.screencastFrame', p => { const f = path.join(FR, 'f' + String(n).padStart(6, '0') + '.jpg'); fs.writeFileSync(f, Buffer.from(p.data, 'base64')); frames.push({ f, t: p.metadata.timestamp }); n++; s.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => { }); });
  await s.send('Page.startScreencast', { format: 'jpeg', quality: 72, everyNthFrame: 2 });
  let res;
  try { let last = -10; res = await playEpisode(s, P, { k: 1, log: l => { if (l.t - last >= 15) { last = l.t; console.log('  ', JSON.stringify(l)); } } }); }
  finally { await s.send('Page.stopScreencast').catch(() => { }); s.close(); }
  console.log('frames', frames.length, 'summary', JSON.stringify(res && res.summary));
  const list = frames.map((q, i) => `file '${q.f.replace(/\\/g, '/')}'\nduration ${Math.max(0.01, ((frames[i + 1] ? frames[i + 1].t : q.t + 0.05) - q.t)).toFixed(4)}`).join('\n') + `\nfile '${frames[frames.length - 1].f.replace(/\\/g, '/')}'\n`;
  fs.writeFileSync(path.join(OUT, 'list.txt'), list);
  const out = path.join(OUT, 'run.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-vf', 'fps=20,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '26', out], { encoding: 'utf8' });
  if (r.status !== 0) console.log('ffmpeg failed:', (r.stderr || '').slice(-400)); else { console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB'); fs.rmSync(FR, { recursive: true, force: true }); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
