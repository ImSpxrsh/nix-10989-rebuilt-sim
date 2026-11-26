'use strict';
// Turns a demo recording into an action timeline.   node tools/demo-analyze.js [tag=demo1]
// Per match: how long each key was held per phase, the shoot bursts (start, length, drive keys around it), the intake runs, and the score.
const fs = require('fs'), path = require('path');
const tag = process.argv[2] || 'demo1', D = path.join(__dirname, '..', 'results', 'demos', tag);
const out = {};
for (const m of ['m1', 'm2', 'm3']) {
  const f = path.join(D, m + '.jsonl'); if (!fs.existsSync(f)) continue;
  const L = fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse);
  const H = L.filter(x => x.hud && x.hud.started), t0 = H[0].t, tEnd = H[H.length - 1].t;
  const phaseAt = t => { let r = H[0]; for (const h of H) if (h.t <= t) r = h; return r.hud.phase.replace(/scoring$/, ''); };
  const sec = t => +((t - t0) / 1000).toFixed(1);
  const iv = {}, open = {};                                           // key -> [[t0,t1]]
  for (const e of L) { if (e.ev === 'down') open[e.code] = e.t; else if (e.ev === 'up' && open[e.code] != null) { (iv[e.code] = iv[e.code] || []).push([open[e.code], e.t]); delete open[e.code]; } }
  for (const k in open) (iv[k] = iv[k] || []).push([open[k], tEnd]);
  const per = {};                                                      // phase -> key -> seconds held
  for (const k in iv) for (const [a, b] of iv[k]) for (let t = a; t < b; t += 250) { const p = phaseAt(t), key = k.replace('Key', '').replace('ShiftLeft', 'Shift'); ((per[p] = per[p] || {})[key] = (per[p][key] || 0) + 0.25); }
  const bursts = (iv.Space || []).filter(([a, b]) => b > a).map(([a, b]) => ({ at: sec(a), len: +((b - a) / 1000).toFixed(1), phase: phaseAt(a) }));
  const intake = (iv.ShiftLeft || []).map(([a, b]) => ({ at: sec(a), len: +((b - a) / 1000).toFixed(1) })).filter(x => x.len > 0.3);
  const sum = JSON.parse(fs.readFileSync(path.join(D, m + '.summary.json'), 'utf8'));
  const total = Math.max(1, (tEnd - t0) / 1000), held = k => Object.values(per).reduce((s, p) => s + (p[k] || 0), 0);
  out[m] = { you: sum.sum.you, fed: sum.sum.fed, accuracy: sum.sum.accuracy, start: sum.got, shootBursts: bursts.length, shootSeconds: +bursts.reduce((s, b) => s + b.len, 0).toFixed(1), meanBurst: +(bursts.reduce((s, b) => s + b.len, 0) / Math.max(1, bursts.length)).toFixed(2), intakeRuns: intake.length, intakeSeconds: +intake.reduce((s, b) => s + b.len, 0).toFixed(1), shareHeld: Object.fromEntries(['W', 'A', 'S', 'D', 'J', 'K', 'L', 'Shift', 'Space'].map(k => [k, +(held(k) / total).toFixed(2)])), perPhase: per, bursts, intake };
  console.log(`${m}: you ${sum.sum.you} (${sum.got}) | ${bursts.length} shoot bursts, ${out[m].shootSeconds}s total, mean ${out[m].meanBurst}s | ${intake.length} intake runs, ${out[m].intakeSeconds}s | key share of match:`, JSON.stringify(out[m].shareHeld));
}
fs.writeFileSync(path.join(D, 'timeline.json'), JSON.stringify(out, null, 1));
const first = out.m1; if (first) { console.log('\nm1 shoot bursts (match s, length, phase):'); console.log(first.bursts.map(b => `${b.at}s ${b.len}s ${b.phase}`).join(' | ')); }
