'use strict';
// Can game time run faster than real time?   node tools/probe-speed.js [k list, default 1,2,4,8]
// Uses the session module (robust start), hooks the page and the worker, then measures game seconds per real second at each factor.
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook') + ';' + require('./draw-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const KS = (process.argv[2] || '1,2,4,8').split(',').map(Number);
  const s = await launch({ headed: !process.env.HEADLESS, hook: HOOK, size: process.env.SIZE || '900,700', flags: (process.env.FLAGS || '').split(' ').filter(Boolean) });
  console.log('config: size', process.env.SIZE || '900,700', '| flags', process.env.FLAGS || '(none)', '| headless', !!process.env.HEADLESS);
  try {
    // elapsed game seconds from the HUD: Auto counts 20 -> 0; teleop phases show the teleop clock 140 -> 0 (the 3 s gap after auto is not shown)
    const elapsed = h => (/^Auto$/i.test(h.phase) ? 20 - h.secs : /^(Transition|Shift|End)/i.test(h.phase) ? 23 + (140 - h.secs) : null);
    for (const k of KS) {
      try {
        await s.goHome(); await s.setK(1);
        const r = await s.toMatch({ timeoutMs: 60000 });
        if (!r.ok) { console.log(`k=${k}: could not start a match`); continue; }
        if (process.env.NODRAW) await s.ev('__draw.skip = true; true');   // blind mode: no draw calls at all
        await s.setK(k);
        const pts = []; const t0 = Date.now();
        while (Date.now() - t0 < 6000) { const h = await s.hud().catch(() => null); const e = h && elapsed(h); if (e != null) pts.push([(Date.now() - t0) / 1000, e]); await sleep(50); }
        const n = pts.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; pts.forEach(([x, y]) => { sx += x; sy += y; sxx += x * x; sxy += x * y; });
        const slope = n > 3 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : null;
        console.log(`k=${k}: ${n} samples, game time ${pts[0] && pts[0][1].toFixed(0)}s -> ${pts[n - 1] && pts[n - 1][1].toFixed(0)}s  =>  ${slope == null ? 'n/a' : slope.toFixed(2)} game s per real s`);
      } catch (e) { console.log(`k=${k}: error ${String(e.message).slice(0, 80)}`); }
    }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
