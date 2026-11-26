'use strict';
// Are episodes repeatable, and does a program score the same at 1x and at higher speed?   node tools/test-determinism.js [instances=4] [k=4]
// One fixed program is played several times at k=1 and at k. Same score each time = we can compare programs fairly and train at speed.
const { createFleet } = require('./fleet');
(async () => {
  const N = +(process.argv[2] || 4), K = +(process.argv[3] || 4);
  // shoot the preloaded fuel from the start position (inside our zone), wait, then a few drive-and-shoot cycles: a program that really scores
  const prog = { sched: [[0, 7, ['space']], [7, 9, ['shift', 'w']], [9, 12, ['j']], [12, 14, ['shift', 'w']], [14, 16, ['s']], [16, 24, ['space']]] };
  const fleet = await createFleet({ n: N, k: K, log: m => console.log('  ' + m) });
  try {
    const fast = await fleet.evaluate(Array.from({ length: N }, () => prog), K);
    console.log(`k=${K}, ${N} identical episodes:`, fast.map(r => r.ok ? `you ${r.you} fed ${r.fed} (alliance ${r.allianceTotal})` : 'FAILED').join(' | '));
    const slow = await fleet.evaluate([prog, prog], 1);
    console.log('k=1, 2 identical episodes:', slow.map(r => r.ok ? `you ${r.you} fed ${r.fed} (alliance ${r.allianceTotal}) in ${r.realS.toFixed(0)}s` : 'FAILED').join(' | '));
  } finally { fleet.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
