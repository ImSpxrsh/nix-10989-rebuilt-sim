'use strict';
// Replays one of your recorded demos (its keys) in the sim and logs the physics state.   node tools/replay-demo.js m3 [tag=demo1] [k=1]
// Output: results/demos/<tag>/<m>.state.jsonl (about 4 samples per second) and a printed summary of pile and hopper over the match.
const fs = require('fs'), path = require('path');
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), AGENT = require('./agent-page'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const m = process.argv[2] || 'm3', tag = process.argv[3] || 'demo1', K = +(process.argv[4] || 1);
const D = path.join(__dirname, '..', 'results', 'demos', tag);
const L = fs.readFileSync(path.join(D, m + '.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const H = L.filter(x => x.hud && x.hud.started), t0 = H[0].t, tEnd = H[H.length - 1].t;
const NAME = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyJ: 'j', KeyK: 'k', KeyL: 'l', ShiftLeft: 'shift', Space: 'space' };
const open = {}, sched = [];
for (const e of L) { const n = NAME[e.code]; if (!n || e.t < t0 - 2000) continue; if (e.ev === 'down') open[n] = e.t; else if (e.ev === 'up' && open[n] != null) { sched.push([(open[n] - t0) / 1000, (e.t - t0) / 1000, [n]]); delete open[n]; } }
for (const n in open) sched.push([(open[n] - t0) / 1000, (tEnd - t0) / 1000, [n]]);
const sum = JSON.parse(fs.readFileSync(path.join(D, m + '.summary.json'), 'utf8'));
const HUB = [-4.24, 0];                                                             // blue hub centre in field-centred metres (4.03 m from the blue wall at x = -8.27)
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE, AGENT].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    if (sum.pose && sum.pose !== 'default') console.log('start pose set:', JSON.stringify(await s.setStartPose(sum.pose)));
    const out = fs.createWriteStream(path.join(D, m + '.state.jsonl')); let go = false;
    await s.toMatch({ timeoutMs: 90000, onMatchScreen: async () => { await s.ev(`__ag.stop && __ag.stop(); __ag.schedule(${JSON.stringify(sched)}); __ag.arm(); true`); if (K !== 1) await s.setK(K); go = true; } });
    const rows = []; let last = -1;
    for (;;) {
      if ((await s.screen()) === 'results') break;
      const st = await s.getState(); if (st && st.elapsed !== last && st.phase !== "pre") { last = st.elapsed; const f = st.fuel, near = r => { let c = 0; for (let i = 0; i < f.length; i += 3) if (Math.hypot(f[i] - HUB[0], f[i + 2] - HUB[1]) < r && f[i + 1] < 0.5) c++; return c; };
        const row = { clock: st.elapsed, phase: st.phase, pos: st.pos, hopper: st.hopper, hub: st.hubBlue, score: st.score.blue.total, pile15: near(1.5), pile3: near(3), pile5: near(5), gate: st.gate }; rows.push(row); out.write(JSON.stringify(Object.assign({}, row, { fuel: st.fuel })) + '\n'); }
      await sleep(Math.max(60, 250 / K));
    }
    out.end(); const fin = await s.summary();
    console.log(`${m}: replayed ${sched.length} key holds; recorded you ${sum.sum.you}, replay you ${fin && fin.you} (fed ${fin && fin.fed}); samples ${rows.length}`);
    const pick = []; for (let t = 5; t < 166; t += 10) { const r = rows.find(x => x.clock >= t); if (r) pick.push(r); }
    console.log('clock phase hopper pile<1.5m pile<3m pile<5m hubOn score'); for (const r of pick) console.log(String(r.clock.toFixed(0)).padStart(4), r.phase.padEnd(10), String(r.hopper).padStart(3), String(r.pile15).padStart(5), String(r.pile3).padStart(5), String(r.pile5).padStart(5), r.hub ? ' on' : 'off', String(r.score).padStart(5));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
