const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => { const s = await launch({ hook: [CLOCK, STATE].join(';\n') });
  await s.goHome(); await s.toMatch({ timeoutMs: 90000 });
  for (let i = 0; i < 60; i++) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(200); }
  await s.down('w'); await s.down('a');
  for (let k = 0; k < 3; k++) { await sleep(700);
    const m = await s.ev('JSON.stringify(globalThis.__sense?{pose:globalThis.__sense.pose,truePose:globalThis.__sense.truePose,tag:globalThis.__sense.tagSeen,vp:globalThis.__sense.visionPose,keys:Object.keys(globalThis.__sense)}:null)');
    const w = JSON.stringify((await s.workerEval('JSON.stringify(globalThis.__sense?{pose:globalThis.__sense.pose,truePose:globalThis.__sense.truePose,tag:globalThis.__sense.tagSeen}:null)')).map(x=>x.value));
    console.log('main', m, '\nworker', w); }
  s.close(); process.exit(0); })();
