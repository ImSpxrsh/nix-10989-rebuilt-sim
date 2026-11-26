'use strict';
// One teacher episode with the tuned params, logging hopper/score every tick to compare throughput with the human demos.   node tools/teacher-trace.js [best.json] [k]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook'), { playEpisode } = require('./teacher');
const P = require('fs').existsSync(process.argv[2] || '') ? JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')).P : undefined, k = +(process.argv[3] || 3);
(async () => {
  const s = await launch({ size: '480,320', hook: [CLOCK, STATE].join(';\n') }), rows = [];
  try {
    const r = await playEpisode(s, P, { k, log: l => rows.push(l) });
    console.log('you', r.summary.you, 'acc', r.summary.accuracy, 'ticks', rows.length, 'collect', r.collectTicks, 'return', r.returnTicks, 'shoot', r.shootTicks);
    let drops = [], modeTime = {}; for (let i = 1; i < rows.length; i++) { const dt = rows[i].t - rows[i - 1].t, dh = rows[i - 1].hop - rows[i].hop; modeTime[rows[i].mode] = (modeTime[rows[i].mode] || 0) + dt; if (dh > 0 && dt > 0.05) drops.push(dh / dt); }
    drops.sort((a, b) => b - a); console.log('seconds per mode', JSON.stringify(Object.fromEntries(Object.entries(modeTime).map(([a, b]) => [a, +b.toFixed(0)]))), '| hopper drop rate median', (drops[drops.length >> 1] || 0).toFixed(1), 'p90', (drops[Math.floor(drops.length * 0.1)] || 0).toFixed(1), '| max hopper', Math.max(...rows.map(x => x.hop)));
    const seq = []; let last = ''; for (const r2 of rows) { if (r2.mode !== last) { seq.push(r2.t.toFixed(0) + r2.mode[0] + r2.hop); last = r2.mode; } } console.log('mode changes (time, mode, hopper):', seq.slice(0, 60).join(' '));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
