'use strict';
/*
 * Teacher v0: a state-driven controller (training only: it reads the physics state through the worker hook).  node tools/teacher.js [k=2] [matches=1]
 * Field frame (metres, field-centred): blue wall at x = -8.27, blue hub (-4.24, 0), W = +x, S = -x, D = +z, A = -z (drive is field-relative; heading only
 * matters for the intake side), Shift = intake, Space = shoot (auto-aim has a delay). Hub schedule (the bot is always the Auto winner):
 * active 0-20, 23-33, 58-83, 108-163 s of match time. Policy, re-decided about every 0.1 s of wall time:
 *   COLLECT  drive (all four keys, deadband) to the best loose fuel with Shift held; best = near the robot and in a cluster;
 *   RETURN   when the hopper is full enough, or nothing is left to collect, drive to the shooting spot inside the blue zone;
 *   SHOOT    on the spot, hold Space while the hub is (about to be) active; when the hub is inactive keep collecting (builds the pile) and wait.
 * Every number is in P so tools can tune them by playing (CEM).
 */
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ACTIVE = [[0, 20], [23, 33], [58, 83], [108, 163]];
const activeAt = t => ACTIVE.some(([a, b]) => t >= a && t < b);
const nextActive = t => { if (activeAt(t)) return 0; const w = ACTIVE.find(([a]) => a > t); return w ? w[0] - t : 1e9; };
const DEFAULT = { capFull: 50, lead: 1.5, full: 38, spotX: -5.8, spotZ: 1.8, pre: 1.8, post: 2.5, dead: 0.3, minLeft: 3, reach: 9, cluster: 0.35, stopShoot: 3 };

function pickTarget(st, P) {
  const f = st.fuel, x0 = st.pos[0], z0 = st.pos[2], pts = [];
  for (let i = 0; i < f.length; i += 3) { const x = f[i], y = f[i + 1], z = f[i + 2]; if (y < 0.4 && Math.hypot(x - x0, z - z0) > 0.7 && Math.abs(x) < 8.1 && Math.abs(z) < 3.9 && !BOXES.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) pts.push([x, z]); }
  let best = null, bs = 1e9;
  for (const [x, z] of pts) { const d = Math.hypot(x - x0, z - z0); if (d > P.reach * 2) continue; let near = 0; for (const [a, b] of pts) if (Math.hypot(a - x, b - z) < 0.6) near++; const sc = d - P.cluster * near; if (sc < bs) { bs = sc; best = { x, z, d, near }; } }
  return { target: best, count: pts.length };
}
const BOXES = [[-5.2, -3.3, -1.2, 1.2], [3.3, 5.2, -1.2, 1.2]];            // [x0, x1, z0, z1]: the two hubs plus the robot's own size
const hits = (a, b) => BOXES.some(([x0, x1, z0, z1]) => { for (let i = 0; i <= 14; i++) { const x = a[0] + (b[0] - a[0]) * i / 14, z = a[1] + (b[1] - a[1]) * i / 14; if (x > x0 && x < x1 && z > z0 && z < z1) return true; } return false; });
function steer(pos, goal) { if (!hits(pos, goal)) return goal; const side = pos[1] >= 0 ? 1 : -1; return Math.abs(pos[1]) < 1.5 ? [pos[0], side * 1.9] : [goal[0], pos[1]]; }   // clear the hub in z first, then go along x
const keysToward = (dx, dz, dead) => { const k = []; if (dx > dead) k.push('w'); else if (dx < -dead) k.push('s'); if (dz > dead) k.push('d'); else if (dz < -dead) k.push('a'); return k; };

async function playEpisode(s, P = DEFAULT, { k = 2, log = null, pose = null } = {}) {
  P = Object.assign({}, DEFAULT, P);
  const hist = []; let kick = 0, lastKick = null, mode = 'collect', target = null, lastPos = null, lastMove = 0, tTarget = 0, stats = { shootTicks: 0, collectTicks: 0, returnTicks: 0, maxHopper: 0 };
  await s.goHome();
  let startNote = null;
  if (pose) {                                                                  // the start map needs a big viewport; shrink back before the match
    await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await s.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false }); await sleep(900);
    try { startNote = await s.setStartPose(pose); } finally { await s.send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
  }
  await s.toMatch({ timeoutMs: 90000, onMatchScreen: async () => { if (k !== 1) await s.setK(k); } });
  for (;;) {
    if ((await s.screen()) === 'results') break;
    const st = await s.getState(); if (!st || st.phase === 'pre') { await sleep(50); continue; }
    const t = st.elapsed, hop = st.hopper, x = st.pos[0], z = st.pos[2]; stats.maxHopper = Math.max(stats.maxHopper, hop);
    const shootOk = activeAt(t + P.pre) || activeAt(t - P.post);
    const spot = [P.spotX, Math.sign(z || 1) * P.spotZ], dSpot = Math.hypot(x - spot[0], z - spot[1]);
    const view = pickTarget(st, P);
    const inactive = !shootOk, tNext = nextActive(t), travel = dSpot / 4 + 1;
    if (mode === 'collect' && hop > 0 && ((!inactive && (hop >= P.full || !view.target || (t < 2 && hop >= 8))) || (inactive && (hop >= P.capFull || !view.target || tNext <= travel + P.lead)))) mode = 'return';
    if (mode === 'return' && dSpot < 0.7) mode = 'shoot';
    if (mode === 'shoot' && (hop <= P.stopShoot || (inactive && hop < P.capFull && tNext > travel + P.lead + 1.5))) mode = 'collect';   // inactive hub and time to spare: go build the pile
    let keys = [];
    if (mode === 'collect') { stats.collectTicks++; if (!view.target) keys = keysToward(-1 - x, (z > 0 ? -1 : 1) * 1.5 - z, 0.6).concat('shift'); if (view.target) { if (!target || Math.hypot(target.x - x, target.z - z) < 0.5 || t - tTarget > 3) { target = view.target; tTarget = t; } { const g = steer([x, z], [target.x, target.z]); keys = keysToward(g[0] - x, g[1] - z, P.dead); keys.push('shift'); } } }
    else if (mode === 'return') { stats.returnTicks++; { const g = steer([x, z], spot); keys = keysToward(g[0] - x, g[1] - z, P.dead); if (hop < P.full) keys.push('shift'); } }
    else { stats.shootTicks++; keys = keysToward(spot[0] - x, spot[1] - z, 0.5); if (shootOk) keys.push('space'); if (hop < 45) keys.push('shift'); }
    // stuck: over the last 2.5 s of game time the robot moved less than 0.5 m although it was told to drive -> drop the target and nudge elsewhere
    hist.push([t, x, z]); while (hist.length && t - hist[0][0] > 2.5) hist.shift();
    if (hist.length > 8 && t - hist[0][0] > 2.3 && Math.max(...hist.map(h => Math.hypot(h[1] - x, h[2] - z))) < 0.5 && keys.some(q => 'wasd'.includes(q))) { target = null; hist.length = 0; lastKick = [['w', 's', 'a', 'd'][Math.floor(Math.random() * 4)]]; kick = t + 0.8; }
    if (t < kick) keys = ['shift'].concat(lastKick);
    await s.setKeys(keys);
    if (log) log({ t: +t.toFixed(1), mode, hop, pos: [+x.toFixed(1), +z.toFixed(1)], hub: st.hubBlue, keys: keys.join('') });
    await sleep(Math.max(30, 90 / k));
  }
  await s.releaseAll(); await sleep(1200);
  return Object.assign({ summary: await s.summary(), startNote }, stats);
}
module.exports = { playEpisode, DEFAULT };

if (require.main === module) (async () => {
  const k = +(process.argv[2] || 2), n = +(process.argv[3] || 1), POSE = process.argv[4] ? JSON.parse(process.argv[4]) : null;
  const s = await launch({ size: process.env.FRC_VISIBLE ? '1280,800' : '480,320', hook: [CLOCK, STATE].join(';\n') });
  const fs = require('fs'), BEST = process.env.TEACHER_PARAMS && fs.existsSync(process.env.TEACHER_PARAMS) ? JSON.parse(fs.readFileSync(process.env.TEACHER_PARAMS, 'utf8')).P : DEFAULT;
  try {
    for (let i = 0; i < n; i++) {
      let lastLog = -10; const r = await playEpisode(s, BEST, { k, pose: POSE, log: l => { if (l.t - lastLog >= 8) { lastLog = l.t; console.log('  ', JSON.stringify(l)); } } });
      const m = r.summary || {}; console.log(`episode ${i + 1}: you ${m.you} fed ${m.fed} accuracy ${m.accuracy} auto ${m.auto} teleop ${m.teleop} | ticks collect ${r.collectTicks} return ${r.returnTicks} shoot ${r.shootTicks}, max hopper ${r.maxHopper}`);
    }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
