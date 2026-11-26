'use strict';
// How do the keys move the robot?   node tools/probe-control.js
// Holds W, S, A, D, J, L for 1 s each in Auto (after a pause) and prints the change of position (field metres) and heading, plus speed.
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const yaw = q => 2 * Math.atan2(q[1], q[3]) * 180 / Math.PI;      // rotation about the vertical axis (robots are flat); quat = [x, y, z, w]
const wrap = d => ((d + 540) % 360) - 180;
(async () => {
  const s = await launch({ size: '480,320', hook: [CLOCK, STATE].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ timeoutMs: 60000 });
    while (true) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(150); }
    const run = async (key, ms) => {
      const a = await s.getState(); await s.down(key); await sleep(ms); const mid = await s.getState(); await s.up(key); await sleep(700); const b = await s.getState();
      const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2], dt = b.elapsed - a.elapsed, v = mid.vel;
      console.log(`${key.padEnd(5)} d(x,z)=(${dx.toFixed(2)}, ${dz.toFixed(2)}) m  heading ${yaw(a.quat).toFixed(0)} -> ${yaw(b.quat).toFixed(0)} (d ${wrap(yaw(b.quat) - yaw(a.quat)).toFixed(0)} deg)  vel while held (${v[0].toFixed(2)}, ${v[2].toFixed(2)}) m/s  hopper ${b.hopper}  [${dt.toFixed(1)}s game]`);
    };
    const st0 = await s.getState(); console.log('start pos', st0.pos.map(v => +v.toFixed(2)), 'heading', yaw(st0.quat).toFixed(0));
    await run('w', 700);                                                       // into open space first
    for (const k of ['a', 'd', 'a', 'd']) await run(k, 2000);
    await s.down('shift'); await run('a', 1500); await s.up('shift');
    await run('k', 1000); await run('j', 2000); await run('l', 2000);
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
