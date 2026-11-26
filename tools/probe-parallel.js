'use strict';
// How many game instances can run at once, and what do they add up to?   node tools/probe-parallel.js [N list, default 1,2,4,6,8] [k, default 8]
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const elapsed = h => (/^Auto$/i.test(h.phase) ? 20 - h.secs : /^(Transition|Shift|End)/i.test(h.phase) ? 23 + (140 - h.secs) : null);
(async () => {
  const NS = (process.argv[2] || '1,2,4,6,8').split(',').map(Number), K = +(process.argv[3] || 8);
  for (const N of NS) {
    const t0 = Date.now(); let sessions = [];
    try {
      sessions = await Promise.all(Array.from({ length: N }, (_, i) => launch({ headed: true, hook: HOOK, size: '480,320', flags: ['--window-position=' + (20 + i * 45) + ',' + (20 + i * 35)] })));
      const ok = await Promise.all(sessions.map(async s => { await s.goHome(); const r = await s.toMatch({ timeoutMs: 90000 }); return r.ok; }));
      const ready = ok.filter(Boolean).length, tReady = ((Date.now() - t0) / 1000).toFixed(1);
      await Promise.all(sessions.map(s => s.setK(K)));
      const pts = sessions.map(() => []); const m0 = Date.now();
      while (Date.now() - m0 < 7000) { await Promise.all(sessions.map(async (s, i) => { const h = await s.hud().catch(() => null); const e = h && elapsed(h); if (e != null) pts[i].push([(Date.now() - m0) / 1000, e]); })); await sleep(60); }
      const rates = pts.map(p => { const n = p.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; p.forEach(([x, y]) => { sx += x; sy += y; sxx += x * x; sxy += x * y; }); return n > 3 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : 0; });
      const tot = rates.reduce((a, b) => a + b, 0);
      console.log(`N=${N}: ${ready}/${N} matches started (all up in ${tReady}s) | per-instance game s per real s: ${rates.map(r => r.toFixed(1)).join(' ')} | TOTAL ${tot.toFixed(1)} game s per real s = ${(tot / 166 * 3600).toFixed(0)} full matches per hour`);
    } catch (e) { console.log(`N=${N}: error ${String(e.message).slice(0, 100)}`); }
    finally { sessions.forEach(s => { try { s.close(); } catch (e) { } }); await sleep(2500); }
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
