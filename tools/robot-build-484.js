'use strict';
/*
 * Split Team 484's "V2 Assembly.glb" (Onshape, one assembly, part positions kept) into mechanism groups for the sim renderer.
 *   node tools/robot-build-484.js <V2 Assembly.glb> [outDir=mods/preview-484]
 * The CAD frame is kept (mm): +y is the intake side (front), +x is the robot's right, +z is up, floor at z = 0, origin at the robot centre.
 * Groups: body, bumper, glass, swerve{1-4}_steer / _wheel, turret (rotates with the turret), hood, shooter_wheel_N, hood_roller_N,
 * intake_arm_upper / intake_arm_lower (four-bar links), intake_front (coupler frame), intake_roller_1, agitator_wheel_N, kicker_wheel_N.
 * Hardware is dropped by name; every other part is simplified by vertex clustering (same scheme as robot-build.js).
 * Output: robot.json (groups, spinner axes, swerve centres, pivots) + robot.bin.
 */
const fs = require('fs'), path = require('path');
const IN = process.argv[2], OUT = process.argv[3] || path.join(__dirname, '..', 'mods', 'preview-484');
if (!IN) { console.error('usage: node tools/robot-build-484.js <V2 Assembly.glb> [outDir]'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const buf = fs.readFileSync(IN), jlen = buf.readUInt32LE(12), g = JSON.parse(buf.toString('utf8', 20, 20 + jlen)), binOff = 20 + jlen + 8;
const HW = /BHCS|SHCS|FHCS|button head|screw|bolt|washer|\bnut\b|locknut|spacer|rivet|retaining ring|e-clip|snap ring|set screw|\bpin\b|bushing|zip tie|wire|cable|connector|\bplug\b|shaft collar|\bkey\b|shim|bearing/i;
const KEEP = /pulley|belt|flywheel/i;
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(ai) { const a = g.accessors[ai], bv = g.bufferViews[a.bufferView], [T, sz] = COMP[a.componentType], nc = NC[a.type], stride = bv.byteStride || sz * nc, start = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * nc);
  if (stride === sz * nc && start % sz === 0) out.set(new T(buf.buffer, buf.byteOffset + start, a.count * nc)); else for (let i = 0; i < a.count; i++) for (let c = 0; c < nc; c++) out[i * nc + c] = new T(buf.buffer.slice(buf.byteOffset + start + i * stride + c * sz, buf.byteOffset + start + i * stride + (c + 1) * sz))[0];
  return out; }
const meshCache = new Map();
function meshData(mi) { let m = meshCache.get(mi); if (m) return m; m = g.meshes[mi].primitives.map(p => { const pos = accessor(p.attributes.POSITION), idx = p.indices != null ? accessor(p.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    const mt = p.material != null ? g.materials[p.material] : null, c = (mt && mt.pbrMetallicRoughness && mt.pbrMetallicRoughness.baseColorFactor) || [0.6, 0.6, 0.6, 1]; return { pos, idx, color: c.slice(0, 3).map(v => Math.round(v * 255)), alpha: c[3] }; }); meshCache.set(mi, m); return m; }
const groups = new Map(); const grp = name => { if (!groups.has(name)) groups.set(name, { name, pos: [], col: [], mat: [], pid: [], idx: [], nv: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], parts: 0 }); return groups.get(name); };
const stats = { hw: 0, parts: 0, src: 0, out: 0 };
const partNames = [];
function addPart(G, prims, W, matCode, pid) {
  const wp = prims.map(pr => { const p = pr.pos, o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; o[i] = (W[0] * x + W[4] * y + W[8] * z + W[12]) * 1000; o[i + 1] = (W[1] * x + W[5] * y + W[9] * z + W[13]) * 1000; o[i + 2] = (W[2] * x + W[6] * y + W[10] * z + W[14]) * 1000; } return o; });
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of wp) for (let i = 0; i < o.length; i += 3) for (let a = 0; a < 3; a++) { const v = o[i + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
  const dm = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], size = Math.max(...dm), thin = Math.min(...dm), cell = Math.max(0.6, Math.min(size / 55, thin * 0.6, size / thin > 5 ? Math.max(0.6, thin * 0.05) : 1e9)); G.parts++; stats.parts++;
  const partTris = prims.reduce((q, r) => q + r.idx.length / 3, 0);
  prims.forEach((pr, k) => { const cellP = partTris <= 9000 ? 0.02 : cell; const o = wp[k], map = new Map(), remap = new Int32Array(o.length / 3); let nv = 0; const sums = [];
    for (let i = 0; i < o.length; i += 3) { const key = Math.floor(o[i] / cellP) + 1e6 * Math.floor(o[i + 1] / cellP) + 1e12 * Math.floor(o[i + 2] / cellP); let id = map.get(key); if (id === undefined) { id = nv++; map.set(key, id); sums.push(0, 0, 0, 0); } remap[i / 3] = id; sums[id * 4] += o[i]; sums[id * 4 + 1] += o[i + 1]; sums[id * 4 + 2] += o[i + 2]; sums[id * 4 + 3]++; }
    const base = G.nv; for (let v = 0; v < nv; v++) { const c = sums[v * 4 + 3], x = sums[v * 4] / c, y = sums[v * 4 + 1] / c, z = sums[v * 4 + 2] / c; G.pos.push(x, y, z); G.col.push(pr.color[0], pr.color[1], pr.color[2]); G.mat.push(matCode); G.pid.push(pid); for (let a = 0; a < 3; a++) { const val = [x, y, z][a]; if (val < G.box[a]) G.box[a] = val; if (val > G.box[a + 3]) G.box[a + 3] = val; } }
    G.nv += nv; stats.src += pr.idx.length / 3;
    for (let i = 0; i < pr.idx.length; i += 3) { const a = remap[pr.idx[i]], c1 = remap[pr.idx[i + 1]], d = remap[pr.idx[i + 2]]; if (a !== c1 && c1 !== d && a !== d) { G.idx.push(base + a, base + c1, base + d); stats.out++; } } });
}
// ---- classification ----
const spinN = {}; const spin = pre => pre + '_' + (spinN[pre] = (spinN[pre] || 0) + 1);
function classify(path, name, bx) {
  const top = path[1] || '', sub = path[2] || '';
  if (/^SDS MK4i <(\d)>/.test(top)) { const k = +/<(\d)>/.exec(top)[1];
    if (/MK4 Line Turret Assembly/.test(path.join('>'))) return /Wheel, SDS|Tread/.test(name) ? 'swerve' + k + '_wheel' : 'swerve' + k + '_steer';
    return 'body'; }
  if (/^Turret & Hooded Shooter/.test(top)) {
    if (/^Hooded Shooter/.test(sub)) {
      if (/^Rack$|Hood Plate|Hood 14t|Hood Gearys|Gear Cover/.test(name)) return 'hood';
      if (/^\d+ t flywheel$/.test(name)) return 'turret';                                // 105-tooth timing belts: they move with the turret but are not wheels
      if (/Solid Urethane/.test(name)) return spin('shooter_urethane');
      if (/Flywheel|flywheel/.test(name)) return spin('shooter_wheel');
      if (/Sushi Roller/.test(name)) return spin('hood_roller');
      if (/^Static Side|Kraken|Pinion|Motor Spacer|Climber/.test(name)) return 'turret';
      if ((bx[2] + bx[5]) / 2 >= 540) return 'hood';                       // everything up in the hood region (roller shafts, pulleys, belt) moves with the hood
      return 'turret'; }
    return bx[2] >= 370 ? 'turret' : 'body'; }
  if (/^Intake assembly/.test(top)) {
    if (/^arm upper$/.test(name)) return 'intake_arm_upper';
    if (/^arm lower$/.test(name)) return 'intake_arm_lower';
    if (/^Part 14$|MAXSpline/.test(name) && bx[1] > 500) return 'intake_roller_1';
    return bx[1] >= 300 ? 'intake_front' : 'body'; }
  if (/^Agitator/.test(top)) return /Compliant Wheel/.test(name) ? spin('agitator_wheel') : 'body';
  if (/^main assembly/.test(top) && /^Assembly 2/.test(sub)) return /Squish Wheel/.test(name) ? spin('kicker_wheel') : 'body';
  if (/^main assembly/.test(top) && /^Assembly 1/.test(sub) && /Pulley/.test(name)) return spin('bed_pulley');
  if (/^bumper$/.test(name)) return 'bumper';
  if (/^wall (left|right)$|Polycarb/.test(name)) return 'glass';
  return 'body';
}
const kept = [];
function walk(i, M, pth) {
  const n = g.nodes[i], W = mul(M, trs(n)), nm = (n.name || '').replace(/^occurrence of /, '');
  if (n.mesh != null) {
    const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION]; for (let k = 0; k < 8; k++) { const v = [k & 1 ? pa.max[0] : pa.min[0], k & 2 ? pa.max[1] : pa.min[1], k & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = (W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]) * 1000; if (x < bx[a]) bx[a] = x; if (x > bx[a + 3]) bx[a + 3] = x; } } }
    if (/FRC Game Piece/i.test(nm)) { stats.hw++; return; }
    if (HW.test(nm) && !KEEP.test(nm) && !/^Wheel, SDS/.test(nm)) { stats.hw++; return; }
    kept.push({ mi: n.mesh, W, nm, path: pth, bx }); }
  for (const c of n.children || []) walk(c, W, n.name && !/^occurrence of/.test(n.name) && (n.children || []).length ? pth.concat(n.name) : pth);
}
const t0 = Date.now();
walk(g.scenes[g.scene || 0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], []);
// stable order so spinner numbering is repeatable: by position
kept.sort((a, b) => a.bx[0] - b.bx[0] || a.bx[1] - b.bx[1] || a.bx[2] - b.bx[2]);
const where = {}; if (process.env.SPINNAMES) { const by = {}; for (const p of kept) { const gn = classify(p.path, p.nm, p.bx); if (/^(shooter|hood_roller|bed_pulley|kicker|agitator|intake_roller)/.test(gn)) (by[gn] = by[gn] || []).push(p.nm); } console.log(JSON.stringify(by, null, 1)); } if (process.env.BELTS) for (const p of kept) if (/belt|t flywheel/i.test(p.nm)) console.log("belt", JSON.stringify(p.nm), "->", classify(p.path, p.nm, p.bx));
const FORCE = { 181: "hood", 81: "hood", 86: "hood", 277: "turret" };                    // user corrections by part id (the id shown in the viewer)
let pi = -1;
for (const p of kept) { pi++; const gname = FORCE[pi] || classify(p.path, p.nm, p.bx); where[gname] = (where[gname] || 0) + 1; const pr = meshData(p.mi); const glass = gname === 'glass'; partNames.push((p.path[2] ? p.path[2] + " > " : "") + p.nm); addPart(grp(gname), pr, p.W, glass ? 1 : 0, partNames.length - 1); }
// ---- axes: principal axes of each spinner / swerve group from its vertices ----
function pca(G) { const n = G.nv; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += G.pos[3 * i]; cy += G.pos[3 * i + 1]; cz += G.pos[3 * i + 2]; } cx /= n; cy /= n; cz /= n;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i++) { const d = [G.pos[3 * i] - cx, G.pos[3 * i + 1] - cy, G.pos[3 * i + 2] - cz]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]; }
  const A = C.map(r => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 30; it++) { let p = 0, q = 1, mx = 0; for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (Math.abs(A[a][b]) > mx) { mx = Math.abs(A[a][b]); p = a; q = b; } if (mx < 1e-9) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th); for (let k = 0; k < 3; k++) { const kp = A[k][p], kq = A[k][q]; A[k][p] = c * kp - s * kq; A[k][q] = s * kp + c * kq; } for (let k = 0; k < 3; k++) { const pk = A[p][k], qk = A[q][k]; A[p][k] = c * pk - s * qk; A[q][k] = s * pk + c * qk; } for (let k = 0; k < 3; k++) { const kp = V[k][p], kq = V[k][q]; V[k][p] = c * kp - s * kq; V[k][q] = s * kp + c * kq; } }
  const ev = [0, 1, 2].map(i => ({ l: A[i][i], v: [V[0][i], V[1][i], V[2][i]] })).sort((a, b) => a.l - b.l);
  return { centre: [cx, cy, cz].map(v => +v.toFixed(1)), thin: ev[0].v.map(v => +v.toFixed(4)), long: ev[2].v.map(v => +v.toFixed(4)) }; }

// ---- hood pivot: the hood rotates on the shooter axle = the common axis of the two 3-inch urethane wheels ----
let hoodPivot = null;
{ const ws = [...groups.values()].filter(G => /^shooter_urethane/.test(G.name)).map(G => pca(G));
  if (ws.length) { const c = [0, 1, 2].map(i => ws.reduce((q, w) => q + w.centre[i], 0) / ws.length), ref = ws[0].thin; let ax = [0, 0, 0]; for (const w of ws) { const sgn = (w.thin[0] * ref[0] + w.thin[1] * ref[1] + w.thin[2] * ref[2]) < 0 ? -1 : 1; for (let i = 0; i < 3; i++) ax[i] += sgn * w.thin[i]; } const L = Math.hypot(...ax); ax = ax.map(v => +(v / L).toFixed(4));
    hoodPivot = { centre: c.map(v => +v.toFixed(1)), axis: ax, wheels: ws.map(w => w.centre), note: 'midpoint and common axis of the two 3-inch urethane wheels (the shooter axle)' }; console.log('hood pivot (shooter axle):', JSON.stringify(hoodPivot)); } }

function bestAxis(G, forced) { const pc = pca(G), n = pc.thin, u = pc.long, mid = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; const cands = forced ? [forced] : [n, mid, u]; let best = null;
  for (const ax of cands) { const a1 = Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; let e1 = [ax[1] * a1[2] - ax[2] * a1[1], ax[2] * a1[0] - ax[0] * a1[2], ax[0] * a1[1] - ax[1] * a1[0]]; const l1 = Math.hypot(...e1); e1 = e1.map(v => v / l1); const e2 = [ax[1] * e1[2] - ax[2] * e1[1], ax[2] * e1[0] - ax[0] * e1[2], ax[0] * e1[1] - ax[1] * e1[0]];
    const q = [], c0 = pc.centre; let along = 0; for (let i = 0; i < G.nv; i++) { const d = [G.pos[3 * i] - c0[0], G.pos[3 * i + 1] - c0[1], G.pos[3 * i + 2] - c0[2]]; q.push([d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2], d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2]]); along += d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]; } along /= G.nv;
    let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0, N = q.length; for (const [x, y] of q) { const z = x * x + y * y; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; sz += z; sxz += x * z; syz += y * z; }
    const det = (a, b, c, d, e, f, g, h, i) => a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), D = det(sxx, sxy, sx, sxy, syy, sy, sx, sy, N); if (!isFinite(D) || Math.abs(D) < 1e-9) continue;
    const A = det(sxz, sxy, sx, syz, syy, sy, sz, sy, N) / D / 2, B2 = det(sxx, sxz, sx, sxy, syz, sy, sx, sz, N) / D / 2, r = Math.sqrt(Math.max(1e-9, det(sxx, sxy, sz, sxy, syy, syz, sx, sy, sz) / D + A * A + B2 * B2));
    let v = 0; for (const [x, y] of q) { const dd = Math.hypot(x - A, y - B2); v += (dd - r) * (dd - r); } const score = Math.sqrt(v / N) / r;
    if (!best || score < best.score) best = { score, axis: ax, centre: [c0[0] + along * ax[0] + A * e1[0] + B2 * e2[0], c0[1] + along * ax[1] + A * e1[1] + B2 * e2[1], c0[2] + along * ax[2] + A * e1[2] + B2 * e2[2]], radius: r }; }
  return best || { score: 1, axis: n, centre: pc.centre, radius: 0 }; }
const P_RING = [-168.5, -129];
const spinners = {}; for (const G of groups.values()) if (/^(shooter_wheel|shooter_urethane|hood_roller|intake_roller|agitator_wheel|kicker_wheel|bed_pulley|swerve\d_wheel)/.test(G.name)) { const pc = pca(G), ba = bestAxis(G, /^(shooter_wheel|hood_roller)/.test(G.name) && hoodPivot ? hoodPivot.axis : null); spinners[G.name] = { centre: ba.centre.map(v => +v.toFixed(1)), axis: ba.axis.map(v => +v.toFixed(4)), radiusMm: +ba.radius.toFixed(1), fit: +ba.score.toFixed(3), thin: pc.thin, long: pc.long }; }
const swerve = {}; for (const G of groups.values()) { const m = /^swerve(\d)_steer$/.exec(G.name); if (m) { const wg = groups.get('swerve' + m[1] + '_wheel'); swerve[m[1]] = { steerCentre: pca(G).centre, wheel: wg ? pca(wg) : null }; } }

// ---- game-frame geometry: everything the game spec and the renderer need, computed once from the CAD ----
// CAD frame: +y front (intake side), +x right, +z up, mm. Game frame (m): intake side is -x, y up, left is +z, origin at the bumper centre on the floor.
// game = ( -(y - cy), z, -(x - cx) ) / 1000, a proper rotation (no mirroring).
const gm = (() => {
  const bb = groups.get('bumper').box, cx = (bb[0] + bb[3]) / 2, cy = (bb[1] + bb[4]) / 2, M = p => [-(p[1] - cy) / 1000, p[2] / 1000, -(p[0] - cx) / 1000], D = d => [-d[1], d[2], -d[0]];
  const r = (v, n = 4) => +v.toFixed(n), rv = (a, n) => a.map(v => r(v, n));
  const out = { centreCad: [r(cx, 1), r(cy, 1)], note: 'game = (-(y-cy), z, -(x-cx)) / 1000' };
  // swerve modules, named like the base robot's joints: name sign convention of the base: F -> +x, L -> -z
  out.modules = Object.keys(swerve).map(k => { const w = swerve[k].wheel, p = M(w.centre), nm = (p[0] > 0 ? 'F' : 'B') + (p[2] < 0 ? 'L' : 'R'); return { k: +k, name: nm, steer: rv([p[0], 0, p[2]]), wheelHeight: r(p[1]), wheelAxis: rv(D(w.thin), 4) }; });
  const tg = groups.get('turret'); const ring = P_RING;                                                  // turret ring centre in CAD (Big Pulley 3D Print)
  const tp = M([ring[0], ring[1], 378]);
  out.turret = { pivot: rv(tp) };
  // shooter axle and the direction the ball leaves: from the axle toward the hood, flattened onto the floor plane and made perpendicular to the axle
  const ax = hoodPivot.axis, ac = hoodPivot.centre, hb = groups.get('hood').box, hc = [(hb[0] + hb[3]) / 2, (hb[1] + hb[4]) / 2, (hb[2] + hb[5]) / 2];
  let e = [hc[0] - ac[0], hc[1] - ac[1], 0]; const dot = e[0] * ax[0] + e[1] * ax[1]; e = [e[0] - dot * ax[0], e[1] - dot * ax[1], 0]; const el = Math.hypot(e[0], e[1]); e = e.map(v => v / el);
  const eg = D(e), th0 = Math.atan2(-eg[2] * 0 + (-eg[2]), 1) ;                                          // placeholder, replaced below
  // rotation about the vertical (game y) that sends the exit direction to +x (the base robot shoots out of its back at turret angle 0)
  const exitG = [eg[0], eg[2]]; const ang = Math.atan2(exitG[1], exitG[0]);                               // angle of the exit direction in the x-z plane
  // rotation by theta about y maps (x,z) -> (x cos + z sin, -x sin + z cos); we need it to send (cos a, sin a) to (1, 0): theta = a
  const theta = ang + Math.PI;                                                                           // flipped 180 degrees: the model's ball exit must point the way the game's turret shoots
  const rot = (p, c) => { const dx = p[0] - c[0], dz = p[2] - c[2], co = Math.cos(theta), si = Math.sin(theta); return [c[0] + dx * co + dz * si, p[1], c[2] - dx * si + dz * co]; };
  const axG = M(ac), axR = rot(axG, tp);
  out.turret.alignDeg = r(theta * 180 / Math.PI, 3); out.turret.exitCad = rv(e, 4);
  const rl = Object.keys(spinners).filter(n => /^hood_roller/.test(n)).map(n => spinners[n].centre), rc = [0, 1, 2].map(i => rl.reduce((a, c) => a + c[i], 0) / (rl.length || 1)), rcG = rot(M(rc), tp);
  out.shooter = { rollersAligned: rv(rcG), axleGame: rv(axG), axleAligned: rv(axR), axisCad: rv(ax, 4), axisGame: rv(D(ax), 4) };
  // four-bar intake: ends of the two arms (long axis in the y-z plane); pivot = the end nearer the robot
  const arm = name => { const G = groups.get(name), pts = []; for (let i = 0; i < G.nv; i++) pts.push([G.pos[3 * i + 1], G.pos[3 * i + 2]]);
    const c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length]; let sxx = 0, sxy = 0, syy = 0; for (const p of pts) { const dx = p[0] - c[0], dz = p[1] - c[1]; sxx += dx * dx; sxy += dx * dz; syy += dz * dz; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), u = [Math.cos(th), Math.sin(th)]; let lo = 1e9, hi = -1e9; for (const p of pts) { const t = (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const A = [c[0] + lo * u[0], c[1] + lo * u[1]], B = [c[0] + hi * u[0], c[1] + hi * u[1]]; const near = A[0] < B[0] ? [A, B] : [B, A]; return { pivot: rv(near[0], 1), tip: rv(near[1], 1), lengthMm: r(hi - lo, 1) }; };
  out.fourbar = { upper: arm('intake_arm_upper'), lower: arm('intake_arm_lower'), stowDeg: 99.74, note: 'pivot/tip in CAD (y, z) mm; both arms rotate about the CAD x axis through the pivot' };
  return out; })();
console.log(`built in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${stats.parts} parts kept, ${stats.hw} hardware parts dropped, ${(stats.src / 1e6).toFixed(2)} M source tris -> ${(stats.out / 1e3).toFixed(0)} k`);
// ---- write ----
const meta = { game: gm, partNames, hoodPivot, units: 'mm', frame: '+y front (intake side), +x right, +z up, floor z=0, origin at robot centre (CAD frame of V2 Assembly.glb)', spinners, swerve, groups: [] }; const chunks = []; let off = 0;
for (const G of groups.values()) { const pos = Float32Array.from(G.pos), col = Uint8Array.from(G.col), mat = Uint8Array.from(G.mat), idx = Uint32Array.from(G.idx); const pad = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const p = (4 - b.length % 4) % 4; return p ? Buffer.concat([b, Buffer.alloc(p)]) : b; };
  const bp = pad(pos), bc = pad(col), bm = pad(mat), bi = pad(idx), bpid = pad(Uint16Array.from(G.pid)); meta.groups.push({ name: G.name, vertices: G.nv, triangles: idx.length / 3, parts: G.parts, box: G.box.map(v => +v.toFixed(1)), pos: off, col: off + bp.length, mat: off + bp.length + bc.length, idx: off + bp.length + bc.length + bm.length, pid: off + bp.length + bc.length + bm.length + bi.length }); chunks.push(bp, bc, bm, bi, bpid); off += bp.length + bc.length + bm.length + bi.length + bpid.length; }
fs.writeFileSync(path.join(OUT, 'robot.bin'), Buffer.concat(chunks)); fs.writeFileSync(path.join(OUT, 'robot.json'), JSON.stringify(meta));
console.log(`wrote ${OUT}\\robot.bin ${(off / 1e6).toFixed(1)} MB`);
for (const G of meta.groups.sort((a, b) => b.triangles - a.triangles)) console.log('  ', G.name.padEnd(20), String(G.triangles).padStart(8), 'tris', String(G.parts).padStart(5), 'parts');
