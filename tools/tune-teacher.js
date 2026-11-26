'use strict';
// Learning by playing: cross-entropy search over the teacher's parameters on parallel headless instances.
//   node tools/tune-teacher.js [--tag t1] [--n 6] [--k 3] [--pop 12] [--gens 20] [--resume]
// Fitness = "You" on the post-match summary. Saves results/<tag>/state.json, history.jsonl, best.json every generation.
const fs = require('fs'), path = require('path');
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook'), { playEpisode, DEFAULT } = require('./teacher');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TAG = arg('tag', 't1'), N = +arg('n', 6), K = +arg('k', 3), POP = +arg('pop', 12), GENS = +arg('gens', 20), RESUME = process.argv.includes('--resume'), RANDPOSE = process.argv.includes('--randpose'), INIT = arg('init', '');
const DIR = path.join(__dirname, '..', 'results', TAG); fs.mkdirSync(DIR, { recursive: true });
const RANGE = { capFull: [40, 54], lead: [0, 6], full: [12, 50], spotX: [-7.6, -4.6], spotZ: [0.4, 3.5], pre: [0, 3.5], post: [0, 4], dead: [0.1, 0.7], cluster: [0, 1], stopShoot: [0, 12], reach: [3, 12] };
const keys = Object.keys(RANGE), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const normal = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const seedP = Object.assign({}, DEFAULT, INIT && fs.existsSync(INIT) ? JSON.parse(fs.readFileSync(INIT, 'utf8')).P : {});     // --init results/t1/best.json starts the search from an earlier best
const fresh = () => Object.fromEntries(keys.map(k => [k, { mu: seedP[k], sd: (RANGE[k][1] - RANGE[k][0]) / (INIT ? 8 : 4) }]));
const randPose = () => ({ xm: 3.5, ym: 0.8 + Math.random() * 6.4, deg: -180 + Math.random() * 360 });
(async () => {
  const f = path.join(DIR, 'state.json'); let st = RESUME && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { gen: 0, dist: fresh(), best: null };
  const sessions = await Promise.all(Array.from({ length: N }, () => launch({ size: '480,320', hook: [CLOCK, STATE].join(';\n') })));
  console.log(`tune ${TAG}: ${N} instances at ${K}x, pop ${POP}, from generation ${st.gen}`);
  try {
    for (; st.gen < GENS; st.gen++) {
      const t0 = Date.now(), pop = Array.from({ length: POP }, (_, i) => i === 0 && st.best ? Object.assign({}, st.best.P) : Object.fromEntries(keys.map(k => [k, clamp(st.dist[k].mu + st.dist[k].sd * normal(), RANGE[k][0], RANGE[k][1])]))), res = new Array(POP).fill(null); let next = 0;
      await Promise.all(sessions.map(async (_, si) => { for (;;) { const i = next++; if (i >= POP) return; for (let tries = 0; tries < 3 && !res[i]; tries++) { try { const r = await playEpisode(sessions[si], pop[i], { k: K, pose: RANDPOSE ? randPose() : null }); if (r.summary && r.summary.you != null) res[i] = { you: r.summary.you, fed: r.summary.fed, acc: r.summary.accuracy }; } catch (e) { console.log(`  instance ${si} failed (${String(e.message).slice(0, 60)}): relaunching`); try { sessions[si].close(); } catch (e2) { } try { sessions[si] = await spawn(); } catch (e3) { await new Promise(r => setTimeout(r, 3000)); } } } } }));
      const ok = pop.map((P, i) => ({ P, r: res[i] })).filter(x => x.r).sort((a, b) => b.r.you - a.r.you);
      if (ok.length < 4) { console.log(`gen ${st.gen}: only ${ok.length} finished, skipped`); continue; }
      const el = ok.slice(0, Math.max(3, Math.round(ok.length * 0.25)));
      for (const k of keys) { const v = el.map(e => e.P[k]), mu = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length); st.dist[k] = { mu: 0.3 * st.dist[k].mu + 0.7 * mu, sd: Math.max((RANGE[k][1] - RANGE[k][0]) * 0.03, 0.3 * st.dist[k].sd + 0.7 * sd) }; }
      if (!st.best || ok[0].r.you > st.best.you) { st.best = { you: ok[0].r.you, P: ok[0].P, gen: st.gen, r: ok[0].r }; fs.writeFileSync(path.join(DIR, 'best.json'), JSON.stringify(st.best, null, 1)); }
      const mean = ok.reduce((a, x) => a + x.r.you, 0) / ok.length;
      fs.appendFileSync(path.join(DIR, 'history.jsonl'), JSON.stringify({ gen: st.gen, ok: ok.length, mean: +mean.toFixed(1), best: ok[0].r.you, bestEver: st.best.you, secs: Math.round((Date.now() - t0) / 1000), mu: Object.fromEntries(keys.map(k => [k, +st.dist[k].mu.toFixed(2)])) }) + '\n');
      fs.writeFileSync(f, JSON.stringify(Object.assign({}, st, { gen: st.gen + 1 })));
      console.log(`gen ${st.gen}: ${ok.length}/${POP} ok | mean ${mean.toFixed(0)} | best ${ok[0].r.you} (acc ${ok[0].r.acc}) | best ever ${st.best.you} | ${Math.round((Date.now() - t0) / 1000)}s`);
    }
  } finally { sessions.forEach(s => { try { s.close(); } catch (e) { } }); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
