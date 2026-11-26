'use strict';
/*
 * Learning by playing: a cross-entropy search over timed key programs, run on the fleet, rewarded by the BOT's own score.
 *   node tools/cem-search.js [--tag name] [--n 8] [--k 4] [--pop 40] [--gens 200] [--cycles 8] [--resume] [--cctv 8790]
 * Instances are headless; --cctv opens the live dashboard on that port (streams only while its tab is focused). --daemon <url> plays on the warm
 * browsers of a running tools/fleetd.js instead of spawning any; --nodraw skips all WebGL drawing (this search never looks at the picture).
 *
 * The program has the shape the game rewards: shoot the preloaded fuel first, then repeat a cycle
 *   turn A -> drive + intake (Shift) -> strafe -> turn B -> drive back into your zone -> hold Space (auto-aim has a delay, then it fires)
 * (fuel shot from outside your own zone is sent back and scores nothing). Every number of the cycle is a parameter: the key used for each
 * turn (none / J / K / L), how long each segment is held, which way it strafes, whether it returns forwards or backwards. CEM keeps a
 * distribution over all of them (categorical frequencies and Gaussians), samples `pop` programs per generation, plays them on the fleet,
 * and moves the distribution toward the best 20%. Reward = "You" on the post-match summary (the in-game human player's points are not
 * counted). Each generation is saved, so a run resumes with --resume; results/<tag>/best.json always holds the best program so far.
 */
const fs = require('fs'), path = require('path');
const { createFleet } = require('./fleet');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TAG = arg('tag', 'cem1'), N = +arg('n', 8), K = +arg('k', 4), POP = +arg('pop', 40), GENS = +arg('gens', 200), C = +arg('cycles', 8), RESUME = process.argv.includes('--resume');
const DIR = path.join(__dirname, '..', 'results', TAG); fs.mkdirSync(DIR, { recursive: true });

// ---- the parameterisation ----
const TURN = ['', 'j', 'k', 'l'], STRAFE = ['', 'a', 'd'], RET = ['w', 's'];
const CONT = [['tA', 0, 2.5], ['f', 0, 9], ['sd', 0, 2], ['tB', 0, 2.5], ['r', 0, 9], ['h', 0.5, 7]];   // durations in game seconds: [name, min, max]
const CATS = [['tAk', TURN.length], ['sk', STRAFE.length], ['tBk', TURN.length], ['rk', RET.length]];
const mulberry = seed => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const normal = rnd => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function freshDist() {
  const d = { h0: { mu: 4, sd: 1.5 }, cyc: [] };
  for (let c = 0; c < C; c++) {
    const cy = {}; CONT.forEach(([n, lo, hi]) => { cy[n] = { mu: (lo + hi) / 2 * (n === 'f' || n === 'r' ? 0.7 : 0.6), sd: (hi - lo) / 3 }; });
    CATS.forEach(([n, m]) => { cy[n] = Array.from({ length: m }, (_, i) => (n === 'rk' ? (i === 0 ? 0.85 : 0.15) : n === 'sk' ? (i === 0 ? 0.6 : 0.2) : (i === 0 ? 0.4 : 0.2))); });
    d.cyc.push(cy);
  }
  return d;
}
function sample(d, rnd) {
  const genes = { h0: clamp(d.h0.mu + d.h0.sd * normal(rnd), 0, 8), cyc: [] };
  for (const cy of d.cyc) {
    const g = {}; CONT.forEach(([n, lo, hi]) => { g[n] = clamp(cy[n].mu + cy[n].sd * normal(rnd), lo, hi); });
    CATS.forEach(([n]) => { let r = rnd(), i = 0; const p = cy[n]; while (i < p.length - 1 && (r -= p[i]) > 0) i++; g[n] = i; });
    genes.cyc.push(g);
  }
  return genes;
}
function toProgram(genes) { // genes -> a key schedule [[t0, t1, [keys]], ...] in game seconds from the start of Auto
  const sched = []; let t = 0; const seg = (d, keys) => { if (d > 0.05) { sched.push([t, t + d, keys]); t += d; } };
  seg(genes.h0, ['space']);
  for (const g of genes.cyc) {
    if (TURN[g.tAk]) seg(g.tA, [TURN[g.tAk]]);
    seg(g.f, ['shift', 'w']);
    if (STRAFE[g.sk]) seg(g.sd, ['shift', STRAFE[g.sk]]);
    if (TURN[g.tBk]) seg(g.tB, [TURN[g.tBk]]);
    seg(g.r, [RET[g.rk]]);
    seg(g.h, ['space']);
  }
  return { sched, genes, length: t };
}
function refit(d, elites, alpha = 0.7) {
  const m = x => x.reduce((a, b) => a + b, 0) / x.length, sdv = (x, mu) => Math.sqrt(m(x.map(v => (v - mu) ** 2)));
  const upd = (cur, vals, lo, hi) => { const mu = m(vals), sd = Math.max(0.12, sdv(vals, mu)); return { mu: alpha * mu + (1 - alpha) * cur.mu, sd: Math.max(0.12, alpha * sd + (1 - alpha) * cur.sd) }; };
  d.h0 = upd(d.h0, elites.map(e => e.genes.h0));
  d.cyc.forEach((cy, c) => {
    CONT.forEach(([n, lo, hi]) => { cy[n] = upd(cy[n], elites.map(e => e.genes.cyc[c][n]), lo, hi); });
    CATS.forEach(([n, mm]) => { const f = Array(mm).fill(0.02); elites.forEach(e => { f[e.genes.cyc[c][n]] += 1; }); const s = f.reduce((a, b) => a + b, 0); cy[n] = cy[n].map((p, i) => alpha * (f[i] / s) + (1 - alpha) * p); });
  });
}

(async () => {
  const stFile = path.join(DIR, 'state.json');
  let st = RESUME && fs.existsSync(stFile) ? JSON.parse(fs.readFileSync(stFile, 'utf8')) : { gen: 0, dist: freshDist(), best: null, seed: Date.now() % 100000 };
  const rnd = mulberry(st.seed + st.gen * 7919);
  // --daemon http://127.0.0.1:7777 uses the warm browsers of a running fleetd (nothing is spawned here); otherwise a fleet is created in this process
  const DAEMON = arg('daemon', ''), noDraw = process.argv.includes('--nodraw');
  const fleet = DAEMON
    ? { evaluate: async (programs, kk) => { const r = await fetch(DAEMON + '/evaluate', { method: 'POST', body: JSON.stringify({ programs: programs.map(p => ({ sched: p.sched })), k: kk, noDraw }) }); if (!r.ok) throw new Error('daemon: ' + r.status); return r.json(); }, close() { } }
    : await createFleet({ n: N, k: K, cctv: +arg('cctv', 0), noDraw, log: m => console.log('  ' + m) });
  console.log(`CEM ${TAG}: ${N} instances at ${K}x, population ${POP}, ${C} cycles, starting at generation ${st.gen}`);
  try {
    for (; st.gen < GENS; st.gen++) {
      const t0 = Date.now(), progs = Array.from({ length: POP }, () => toProgram(sample(st.dist, rnd)));
      const res = await fleet.evaluate(progs, K);
      const ok = progs.map((p, i) => ({ p, genes: p.genes, r: res[i], fit: res[i].ok ? res[i].you : null })).filter(x => x.fit != null);
      if (ok.length < Math.max(4, POP / 4)) { console.log(`gen ${st.gen}: only ${ok.length}/${POP} episodes finished; skipping the update`); continue; }
      ok.sort((a, b) => b.fit - a.fit);
      const elites = ok.slice(0, Math.max(3, Math.round(ok.length * 0.2)));
      refit(st.dist, elites);
      const mean = ok.reduce((a, x) => a + x.fit, 0) / ok.length, top = ok[0];
      if (!st.best || top.fit > st.best.score) { st.best = { score: top.fit, gen: st.gen, sched: top.p.sched, summary: top.r }; fs.writeFileSync(path.join(DIR, 'best.json'), JSON.stringify(st.best, null, 1)); }
      const rec = { gen: st.gen, ok: ok.length, mean: +mean.toFixed(1), best: top.fit, eliteMean: +(elites.reduce((a, x) => a + x.fit, 0) / elites.length).toFixed(1), fed: +(ok.reduce((a, x) => a + (x.r.fed || 0), 0) / ok.length).toFixed(1), alliance: +(ok.reduce((a, x) => a + ((x.r.allianceTotal || [0])[0] || 0), 0) / ok.length).toFixed(1), seconds: Math.round((Date.now() - t0) / 1000), bestEver: st.best.score };
      fs.appendFileSync(path.join(DIR, 'history.jsonl'), JSON.stringify(rec) + '\n'); fs.writeFileSync(stFile, JSON.stringify(Object.assign({}, st, { gen: st.gen + 1 })));
      console.log(`gen ${rec.gen}: ${rec.ok}/${POP} ok | mean ${rec.mean} | elite ${rec.eliteMean} | best ${rec.best} | best ever ${rec.bestEver} | avg fed ${rec.fed} | ${rec.seconds}s`);
    }
  } finally { fleet.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
