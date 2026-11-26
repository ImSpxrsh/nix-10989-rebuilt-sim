'use strict';
// Does toMatch() reach a running match from any starting point, repeatedly?   node tools/test-goto-match.js [rounds=3]
// Round 1 starts cold (menu). Later rounds start from: the Singleplayer setup screen, then the middle of a match, then a reload.
const { launch } = require('./rebuilt-session');
const rounds = +(process.argv[2] || 3);
(async () => {
  const s = await launch({ headed: true });
  try {
    await s.goHome();
    const results = [];
    for (let i = 1; i <= rounds; i++) {
      const how = ['cold start (menu)', 'from the setup screen', 'from the middle of a match', 'right after a reload'][(i - 1) % 4];
      if (i % 4 === 2) await s.ev(`__rb.click('^single\\\\s*player')`);                 // leave the browser on the setup screen
      if (i % 4 === 0) await s.goHome();
      const r = await s.toMatch({ log: m => console.log('   ' + m) });
      console.log(`round ${i} (${how}): ${r.ok ? 'OK' : 'FAILED'} in ${(r.ms / 1000).toFixed(1)}s, ${r.attempts} actions, canvas ${JSON.stringify(r.canvas)}`);
      results.push(r.ok);
      if (i % 4 === 3 && r.ok) { await new Promise(r2 => setTimeout(r2, 2000)); }   // the next round starts while this match is still running
    }
    console.log(results.every(Boolean) ? `ALL ${rounds} ROUNDS REACHED A RUNNING MATCH` : 'SOME ROUNDS FAILED');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
