'use strict';
// How long does a WHOLE match take in real seconds at very high speed, with drawing on and off?   node tools/probe-finish.js [k list] [instances=1]
const { createFleet } = require('./fleet');
(async () => {
  const KS = (process.argv[2] || '16,32,64,128').split(',').map(Number), N = +(process.argv[3] || 1);
  const idle = { sched: [[0, 8, ['space']], [8, 10, ['shift', 'w']]] };
  const fleet = await createFleet({ n: N, k: 4, log: m => console.log('  ' + m) });
  try {
    for (const noDraw of [false, true]) {
      fleet.state.noDraw = noDraw;
      for (const k of KS) {
        const res = await fleet.evaluate(Array.from({ length: N }, () => idle), k);
        const ok = res.filter(r => r.ok), mean = ok.reduce((a, r) => a + r.realS, 0) / (ok.length || 1);
        console.log(`draw ${noDraw ? 'OFF' : 'on '} k=${String(k).padStart(3)}: ${ok.length}/${N} finished, ${mean.toFixed(1)} real s per 166 s match = ${(166 / mean).toFixed(1)}x effective`);
      }
    }
  } finally { fleet.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
