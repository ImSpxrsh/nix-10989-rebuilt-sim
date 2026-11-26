'use strict';
// Is the game the SAME game at high speed?   node tools/test-fidelity.js [k list, default 1,4,16,32] [repeats=3]
// A program that drives, collects and shoots (its "fed" count depends on real physics: how much fuel got picked up and thrown) is played
// repeatedly at several speeds. Identical results across speeds mean results measured at speed can be trusted.
const { createFleet } = require('./fleet');
(async () => {
  const KS = (process.argv[2] || '1,4,16,32').split(',').map(Number), R = +(process.argv[3] || 3);
  const prog = { sched: [[0, 3, ['space']], [3, 12, ['shift', 'w']], [12, 15, ['j']], [15, 21, ['shift', 'w']], [21, 24, ['l']], [24, 33, ['space']], [33, 40, ['shift', 's']], [40, 48, ['shift', 'w']], [48, 60, ['space']]] };
  const fleet = await createFleet({ n: R, k: 4, noDraw: false, log: m => console.log('  ' + m) });
  try {
    for (const k of KS) {
      const res = await fleet.evaluate(Array.from({ length: R }, () => prog), k);
      console.log(`k=${String(k).padStart(2)}: ` + res.map(r => r.ok ? `you ${r.you} fed ${r.fed} acc ${r.accuracy} alliance ${(r.allianceTotal || [])[0]}` : 'FAILED').join(' | '));
    }
  } finally { fleet.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
