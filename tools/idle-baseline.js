'use strict';
// What does the game score with NO bot input (the in-game human player alone)?   node tools/idle-baseline.js [instances=6] [k=16]
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const N = +(process.argv[2] || 6), K = +(process.argv[3] || 16);
  const sessions = await Promise.all(Array.from({ length: N }, (_, i) => launch({ headed: true, hook: HOOK, size: '480,320', flags: ['--window-position=' + (20 + i * 45) + ',' + (20 + i * 35)] })));
  try {
    await Promise.all(sessions.map(async s => { await s.goHome(); const r = await s.toMatch({ timeoutMs: 90000 }); if (!r.ok) throw new Error('no match'); }));
    await Promise.all(sessions.map(s => s.setK(K)));
    const best = sessions.map(() => ({ blue: 0, red: 0, last: null })); const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      let alive = 0;
      await Promise.all(sessions.map(async (s, i) => { const h = await s.hud().catch(() => null); if (h) { alive++; best[i].last = h; best[i].blue = Math.max(best[i].blue, h.blue); best[i].red = Math.max(best[i].red, h.red); } }));
      if (!alive) break; await sleep(100);
    }
    console.log('idle (no keys) final scores, blue:', best.map(b => b.blue).join(' '), '| red:', best.map(b => b.red).join(' '), '| last phase seen:', best.map(b => b.last && b.last.phase).join(','));
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length; console.log('mean blue', mean(best.map(b => b.blue)).toFixed(1), '| mean red', mean(best.map(b => b.red)).toFixed(1), '| real seconds', ((Date.now() - t0) / 1000).toFixed(0));
  } finally { sessions.forEach(s => s.close()); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
