'use strict';
/*
 * Split Team 293's "Top Level Assembly.glb" (Onshape export) into mechanism groups for the sim renderer.
 *   node tools/robot-build-293.js <Top Level Assembly.glb> [outDir=mods/preview-293]
 * CAD frame (m in the file, mm here): -y is the intake side (front), -x is the robot's right, +z up, floor at z = 0.
 * Groups: body, glass, swerve{1-4}_steer / _wheel, turret (corner turret, yaws), hood (sliding-element hood, rotates on the flywheel axle),
 * shooter_wheel_1 (flywheel), trigger_roller_1, rotor_1 (the Dye Rotor fins + hub, spins about z), intake (dropdown, pivots), intake_roller_N.
 * The CAD carries few real colours, so colours are assigned by part name (see COLOURS).
 * Output: robot.json (groups, spinner axes, swerve centres, game-frame geometry) + robot.bin, same layout as robot-build-484.js.
 */
const fs = require('fs'), path = require('path');
const IN = process.argv[2], OUT = process.argv[3] || path.join(__dirname, '..', 'mods', 'preview-293');
if (!IN) { console.error('usage: node tools/robot-build-293.js <Top Level Assembly.glb> [outDir]'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const buf = fs.readFileSync(IN), jlen = buf.readUInt32LE(12), g = JSON.parse(buf.toString('utf8', 20, 20 + jlen)), binOff = 20 + jlen + 8;
const HW = /SHCS|FHCS|BHCS|screw|bolt|washer|\bnut\b|locknut|spacer|rivet|retaining ring|e-clip|snap ring|\bpin\b|bushing|zip tie|wire|cable|connector|\bplug\b|shaft collar|\bkey\b|shim|bearing|standoff|magnet|WAGO|91780A|91259A|5913K72|FR8ZZ|Flat point/i;
const KEEP = /pulley|belt|5913K61/i;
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
// ---- colours by part name (sRGB 0-255); null = keep the CAD colour ----
const ALU = [188, 191, 196], BLACK = [34, 34, 36], ORANGE = [236, 132, 28], TAN = [214, 190, 150], BLUE = [30, 78, 200], STEEL = [150, 152, 156];
const COLOURS = [
  [/Falcon|Kraken|Motor Block|Ring Gear Housing|Output Block|Flange Mount|belt|Belt|Colson|Tread|JE-PLG|Battery|Encoder|Breaker|MPM|PDH|Power Distribution/i, BLACK],
  [/^Tube$/, TAN], [/Foam|Backing|Bumper/i, BLUE],
  [/^3DP|^Fin$|Fin Hub|Hood Plate|Side Rail|^Ramp$|^Shell$|^Cover$|Sensor Mount|^Hub$|Base Guide|Motor Mount$|Ramp Connector/i, ORANGE],
  [/Shaft|Gear|Spur|Pulley|SetScrewHub|Flush Hub|Stability Rod/i, STEEL]];
const colourFor = (name, cad) => { if (/\(model\)$/.test(name)) return cad; for (const [re, c] of COLOURS) if (re.test(name)) return c; const grey = Math.abs(cad[0] - cad[1]) < 10 && Math.abs(cad[1] - cad[2]) < 10; return grey && cad[0] > 90 ? ALU : cad; };
const groups = new Map(); const grp = name => { if (!groups.has(name)) groups.set(name, { name, pos: [], col: [], mat: [], pid: [], idx: [], nv: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], parts: 0 }); return groups.get(name); };
const stats = { hw: 0, stray: 0, tiny: 0, parts: 0, src: 0, out: 0 };
const partNames = [];
// coarse > 1 simplifies harder (motors, swerve internals: lots of triangles nobody sees)
function addPart(G, prims, W, matCode, pid, name, coarse) {
  const wp = prims.map(pr => { const p = pr.pos, o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; o[i] = (W[0] * x + W[4] * y + W[8] * z + W[12]) * 1000; o[i + 1] = (W[1] * x + W[5] * y + W[9] * z + W[13]) * 1000; o[i + 2] = (W[2] * x + W[6] * y + W[10] * z + W[14]) * 1000; } return o; });
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of wp) for (let i = 0; i < o.length; i += 3) for (let a = 0; a < 3; a++) { const v = o[i + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
  const dm = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], size = Math.max(...dm), thin = Math.min(...dm), cell = coarse * Math.max(0.6, Math.min(size / 55, thin * 0.6, size / thin > 5 ? Math.max(0.6, thin * 0.05) : 1e9)); G.parts++; stats.parts++;
  const partTris = prims.reduce((q, r) => q + r.idx.length / 3, 0);
  prims.forEach((pr, k) => { const cellP = partTris <= 9000 && coarse === 1 ? 0.02 : cell; const o = wp[k], map = new Map(), remap = new Int32Array(o.length / 3); let nv = 0; const sums = []; const col = colourFor(name, pr.color);
    for (let i = 0; i < o.length; i += 3) { const key = Math.floor(o[i] / cellP) + 1e6 * Math.floor(o[i + 1] / cellP) + 1e12 * Math.floor(o[i + 2] / cellP); let id = map.get(key); if (id === undefined) { id = nv++; map.set(key, id); sums.push(0, 0, 0, 0); } remap[i / 3] = id; sums[id * 4] += o[i]; sums[id * 4 + 1] += o[i + 1]; sums[id * 4 + 2] += o[i + 2]; sums[id * 4 + 3]++; }
    const base = G.nv; for (let v = 0; v < nv; v++) { const c = sums[v * 4 + 3], x = sums[v * 4] / c, y = sums[v * 4 + 1] / c, z = sums[v * 4 + 2] / c; G.pos.push(x, y, z); G.col.push(col[0], col[1], col[2]); G.mat.push(matCode); G.pid.push(pid); for (let a = 0; a < 3; a++) { const val = [x, y, z][a]; if (val < G.box[a]) G.box[a] = val; if (val > G.box[a + 3]) G.box[a + 3] = val; } }
    G.nv += nv; stats.src += pr.idx.length / 3;
    for (let i = 0; i < pr.idx.length; i += 3) { const a = remap[pr.idx[i]], c1 = remap[pr.idx[i + 1]], d = remap[pr.idx[i + 2]]; if (a !== c1 && c1 !== d && a !== d) { G.idx.push(base + a, base + c1, base + d); stats.out++; } } });
}
// ---- classification ----
const spinN = {}; const spin = pre => pre + '_' + (spinN[pre] = (spinN[pre] || 0) + 1);
const HOOD = /162T Hood Plate|Side Rail|Stability Plate|Stability Rod|Shoulder Screw|^$/;
function classify(path, name, bx) {
  const P = path.join('>'), top = path[1] || '';
  let m;
  if ((m = /MK4 Swerve with CAN <(\d)>/.exec(P))) { const k = +m[1]; if (/Wheel Assembly/.test(P)) return 'swerve' + k + '_wheel'; if (/>Turret Assembly/.test(P)) return 'swerve' + k + '_steer'; return 'body'; }   // the MK4 "Turret Assembly" is the steering pulley, not the robot's turret
  if (/^FG Turret/.test(top)) return /^Inner race/.test(name) ? 'turret' : 'body';                     // fixed 84T gear, base plate and outer race stay on the chassis
  if (/^Rebuilt Shooter/.test(top)) {
    if (/Sliding Element Hood/.test(P) && HOOD.test(name)) return 'hood';
    if (/Flywheel Assembly>Wheel/.test(P) || /^Flywheel Outer$|^Wheel Shaft$|^SetScrewHub$|^5913K61$/.test(name) || (/30t Aluminum Pulley/.test(name) && bx[2] > 420)) return 'shooter_wheel_1';
    return 'turret'; }
  if (/Findexer Wall Assembly/.test(P) && /^Fin$|^Fin Hub$/.test(name)) return 'rotor_1';
  if (/Findexer Walls/.test(P) && /Wall$|Cutout$/.test(name)) return 'glass';
  if (/Triiger Ramp and Roller/.test(P) && /^Shell$|^Hub$|^Cover$|^Trigger Shaft$/.test(name)) return 'trigger_roller_1';
  if (/Dropdown Intake Assembly/.test(P)) {
    if (/^Clevis Support$/.test(name)) return 'body';
    if (/^Lever( Crossbar)?$/.test(name)) return 'intake_lever';                                         // the second stage: lever arms + crossbar, on the same pivot hubs
    if (/Bottom Roller Assy/.test(P) || (/^Tube$|^Flush Hub$|Hex Shaft With Shoulders/.test(name) && bx[2] < 220)) return 'intake_roller_1';
    if (/Top Roller Assy/.test(P) || /^Tube$|^Flush Hub$|Hex Shaft With Shoulders/.test(name)) return 'intake_roller_2';
    return 'intake'; }
  if (/Bumpers|Foam|Backing/.test(P + '>' + name)) return 'bumper';
  return 'body';
}
const COARSE = /Falcon|Kraken|Drive Motor|Turn Motor|MK4 Frame|Ring Gear Housing|JE-PLG|Electronics|Battery/i;
const kept = [];
function walk(i, M, pth) {
  const n = g.nodes[i], W = mul(M, trs(n)), nm = (n.name || '').replace(/^occurrence of /, '');
  if (n.mesh != null) {
    const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION]; for (let k = 0; k < 8; k++) { const v = [k & 1 ? pa.max[0] : pa.min[0], k & 2 ? pa.max[1] : pa.min[1], k & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = (W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]) * 1000; if (x < bx[a]) bx[a] = x; if (x > bx[a + 3]) bx[a + 3] = x; } } }
    if (/^Fuel$/i.test(nm)) { stats.hw++; return; }
    if (HW.test(nm) && !KEEP.test(nm) && !/Shoulder Screw/.test(nm)) { stats.hw++; return; }
    if (bx[0] < -480 || bx[3] > 480 || bx[1] < -700 || bx[4] > 480 || bx[2] < -20) { stats.stray++; return; }          // construction leftovers outside the robot
    if (Math.max(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]) < 4) { stats.tiny++; return; }                           // bearing balls and the like
    kept.push({ mi: n.mesh, W, nm, path: pth, bx }); }
  for (const c of n.children || []) walk(c, W, n.name && !/^occurrence of/.test(n.name) && (n.children || []).length ? pth.concat(n.name) : pth);
}
const t0 = Date.now();
walk(g.scenes[g.scene || 0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], []);
kept.sort((a, b) => a.bx[0] - b.bx[0] || a.bx[1] - b.bx[1] || a.bx[2] - b.bx[2]);
const FORCE = { 472: 'intake_roller_1', 481: 'intake_roller_2' };                                  // unnamed roller wheels the classifier left on the chassis                                                                                     // user corrections by part id (the id shown in the viewer)
const USE_STANDINS = false, REPL = USE_STANDINS ? /^(Falcon 500|Kraken X60 Brushless Motor|Kraken X60 293|Kraken X44 293|Robot Battery|Simplified PDH|120A Main Breaker|Simplified MPM)/ : /(?!)/, repl = [];
let pi = -1; const partBox = {}, partMod = {}, partNm = {};
for (const p of kept) { pi++; const gname = FORCE[pi] || classify(p.path, p.nm, p.bx); const pr = meshData(p.mi); partNames.push((p.path[2] ? p.path[2] + ' > ' : '') + p.nm);
  const coarse = COARSE.test(p.path.join('>') + '>' + p.nm) ? 2.5 : 1; partBox[pi] = p.bx; partMod[pi] = (/MK4 Swerve with CAN <(\d)>/.exec(p.path.join('>')) || [])[1]; partNm[pi] = p.nm; if (REPL.test(p.nm) && !(/Falcon/.test(p.nm) && Math.max(p.bx[3] - p.bx[0], p.bx[4] - p.bx[1], p.bx[5] - p.bx[2]) > 140)) repl.push({ gname, bx: p.bx, nm: p.nm, key: p.path.join('>') }); else addPart(grp(gname), pr, p.W, gname === 'glass' ? 1 : 0, partNames.length - 1, p.nm, coarse); if (/^Inner race/.test(p.nm)) addPart(grp('ring_probe'), pr, p.W, 0, 0, p.nm, 1); }
// ---- generated stand-ins: the CAD's motors and electronics are simplified to a few big triangles, so colour bands on them blur. Replace them with clean boxes and cylinders, one mesh per colour band. ----
{ const C = h => [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
  const BLACK = C('#1c1c1f'), SILVER = C('#aeb2b8'), GREY = C('#4a4b50'), RED = C('#c0302a'), WHITE = C('#e3e6ea'), ORANGE = C('#e0782a'), DARK = C('#2a2a2e');
  const prim = (pos, idx, col) => ({ pos: Float32Array.from(pos.map(v => v / 1000)), idx: Uint32Array.from(idx), color: col, alpha: 1 });
  const box = (a, b, col) => { const P = [], I = []; const F = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    for (const [u, v, w] of F) for (const s of [0, 1]) { const base = P.length / 3; const wv = s ? b[w] : a[w]; for (const [du, dv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = []; q[u] = du ? b[u] : a[u]; q[v] = dv ? b[v] : a[v]; q[w] = wv; P.push(q[0], q[1], q[2]); } I.push(base, base + 1, base + 2, base, base + 2, base + 3); }
    return prim(P, I, col); };
  const cyl = (ax, c, r, s0, s1, col, n = 28) => { const P = [], I = [], u = (ax + 1) % 3, v = (ax + 2) % 3; const pt = (ang, s, rr) => { const q = []; q[ax] = s; q[u] = c[u] + rr * Math.cos(ang); q[v] = c[v] + rr * Math.sin(ang); return q; };
    for (let k = 0; k < n; k++) { const a0 = 2 * Math.PI * k / n, a1 = 2 * Math.PI * (k + 1) / n, base = P.length / 3; [pt(a0, s0, r), pt(a1, s0, r), pt(a1, s1, r), pt(a0, s1, r)].forEach(q => P.push(...q)); I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      for (const s of [s0, s1]) { const b2 = P.length / 3; [pt(0, s, 0), pt(a0, s, r), pt(a1, s, r)].forEach(q => P.push(...q)); I.push(b2, b2 + 1, b2 + 2); } }
    return prim(P, I, col); };
  // bands along an axis of a box: [[from, to, colour], ...] as fractions
  const bandedBox = (b, ax, bands, inset = 0) => bands.map(([f0, f1, col], k) => { const a = b.slice(0, 3), z = b.slice(3); const L = z[ax] - a[ax]; a[ax] = b[ax] + f0 * L; z[ax] = b[ax] + f1 * L; if (inset && k % 2) for (let i = 0; i < 3; i++) if (i !== ax) { a[i] -= inset; z[i] += inset; } return box(a, z, col); });
  const motor = (b, bands) => { const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], ax = d.indexOf(Math.max(...d)), c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], o = [0, 1, 2].filter(i => i !== ax), r = Math.min(d[o[0]], d[o[1]]) / 2, lo = b[ax], L = d[ax];
    return bands.map(([f0, f1, col, rs]) => cyl(ax, c, r * (rs || 1), lo + f0 * L, lo + f1 * L, col)); };
  const longAx = b => { const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; return d.indexOf(Math.max(...d)); };
  // cluster the Falcon sub-parts into whole motors (boxes that touch)
  const fal = repl.filter(r => /Falcon/.test(r.nm)), used = new Set(), motors = [];
  for (let i = 0; i < fal.length; i++) { if (used.has(i)) continue; used.add(i); const b = fal[i].bx.slice(); let grew = true;
    while (grew) { grew = false; for (let j = 0; j < fal.length; j++) { if (used.has(j) || fal[j].key !== fal[i].key) continue; const q = fal[j].bx; if (q[0] <= b[3] + 3 && q[3] >= b[0] - 3 && q[1] <= b[4] + 3 && q[4] >= b[1] - 3 && q[2] <= b[5] + 3 && q[5] >= b[2] - 3) { for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], q[a]); b[a + 3] = Math.max(b[a + 3], q[a + 3]); } used.add(j); grew = true; } } }
    motors.push({ gname: fal[i].gname, bx: b, nm: 'Falcon 500' }); }
  const items = motors.concat(repl.filter(r => !/Falcon/.test(r.nm)));
  for (const it of items) { const b = it.bx; let prims;
    if (/Falcon/.test(it.nm)) prims = motor(b, [[0, 0.07, SILVER], [0.07, 0.82, BLACK], [0.82, 0.9, GREY, 1.01], [0.9, 1, BLACK]]);
    else if (/Kraken/.test(it.nm)) prims = motor(b, [[0, 0.08, SILVER], [0.08, 0.7, BLACK], [0.7, 0.76, ORANGE, 1.01], [0.76, 1, DARK]]);
    else if (/Battery/.test(it.nm)) { const t = b.slice(); t[5] = b[2] + 0.9 * (b[5] - b[2]); prims = bandedBox(t, 2, [[0, 0.3, BLACK], [0.3, 0.46, WHITE], [0.46, 0.54, RED], [0.54, 0.75, WHITE], [0.75, 1, BLACK]], 0.4);
      const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, w = (b[3] - b[0]) * 0.18, h = b[5] - t[5]; prims.push(box([cx - 2.2 * w, cy - w / 2, t[5]], [cx - 0.2 * w, cy + w / 2, t[5] + h], RED), box([cx + 0.2 * w, cy - w / 2, t[5]], [cx + 2.2 * w, cy + w / 2, t[5] + h], BLACK)); }
    else if (/PDH/.test(it.nm)) prims = bandedBox(b, longAx(b), [[0, 0.04, BLACK], [0.04, 0.2, RED], [0.2, 0.44, BLACK], [0.44, 0.56, WHITE], [0.56, 0.8, BLACK], [0.8, 0.96, RED], [0.96, 1, BLACK]], 0.4);
    else if (/Breaker/.test(it.nm)) { const t = b.slice(); t[5] = b[2] + 0.78 * (b[5] - b[2]); const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, w = Math.min(b[3] - b[0], b[4] - b[1]) * 0.22; prims = [box(t.slice(0, 3), t.slice(3), BLACK), box([cx - w, cy - w, t[5]], [cx + w, cy + w, b[5]], RED)]; }
    else prims = [box(b.slice(0, 3), b.slice(3), BLACK)];
    partNames.push(it.nm + ' (model)'); addPart(grp(it.gname), prims, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 0, partNames.length - 1, it.nm + ' (model)', 1); }
  console.log('stand-in models:', items.length, '(' + motors.length + ' Falcons)'); }
// ---- axes ----
function pca(G) { const n = G.nv; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += G.pos[3 * i]; cy += G.pos[3 * i + 1]; cz += G.pos[3 * i + 2]; } cx /= n; cy /= n; cz /= n;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < n; i++) { const d = [G.pos[3 * i] - cx, G.pos[3 * i + 1] - cy, G.pos[3 * i + 2] - cz]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]; }
  const A = C.map(r => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 30; it++) { let p = 0, q = 1, mx = 0; for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (Math.abs(A[a][b]) > mx) { mx = Math.abs(A[a][b]); p = a; q = b; } if (mx < 1e-9) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th); for (let k = 0; k < 3; k++) { const kp = A[k][p], kq = A[k][q]; A[k][p] = c * kp - s * kq; A[k][q] = s * kp + c * kq; } for (let k = 0; k < 3; k++) { const pk = A[p][k], qk = A[q][k]; A[p][k] = c * pk - s * qk; A[q][k] = s * pk + c * qk; } for (let k = 0; k < 3; k++) { const kp = V[k][p], kq = V[k][q]; V[k][p] = c * kp - s * kq; V[k][q] = s * kp + c * kq; } }
  const ev = [0, 1, 2].map(i => ({ l: A[i][i], v: [V[0][i], V[1][i], V[2][i]] })).sort((a, b) => a.l - b.l);
  return { centre: [cx, cy, cz].map(v => +v.toFixed(1)), thin: ev[0].v.map(v => +v.toFixed(4)), long: ev[2].v.map(v => +v.toFixed(4)) }; }
// circle fit of a group's vertices around a given axis (centre on the axis line)
function circleAbout(G, ax) { const pc = pca(G), a1 = Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; let e1 = [ax[1] * a1[2] - ax[2] * a1[1], ax[2] * a1[0] - ax[0] * a1[2], ax[0] * a1[1] - ax[1] * a1[0]]; const l1 = Math.hypot(...e1); e1 = e1.map(v => v / l1); const e2 = [ax[1] * e1[2] - ax[2] * e1[1], ax[2] * e1[0] - ax[0] * e1[2], ax[0] * e1[1] - ax[1] * e1[0]];
  const c0 = pc.centre, q = []; let along = 0; for (let i = 0; i < G.nv; i++) { const d = [G.pos[3 * i] - c0[0], G.pos[3 * i + 1] - c0[1], G.pos[3 * i + 2] - c0[2]]; q.push([d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2], d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2]]); along += d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]; } along /= G.nv;
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0, N = q.length; for (const [x, y] of q) { const z = x * x + y * y; sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y; sz += z; sxz += x * z; syz += y * z; }
  const det = (a, b, c, d, e, f, g, h, i) => a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), D = det(sxx, sxy, sx, sxy, syy, sy, sx, sy, N);
  const A = det(sxz, sxy, sx, syz, syy, sy, sz, sy, N) / D / 2, B2 = det(sxx, sxz, sx, sxy, syz, sy, sx, sz, N) / D / 2, r = Math.sqrt(Math.max(1e-9, det(sxx, sxy, sz, sxy, syy, syz, sx, sy, sz) / D + A * A + B2 * B2));
  let v = 0; for (const [x, y] of q) { const dd = Math.hypot(x - A, y - B2); v += (dd - r) * (dd - r); }
  return { centre: [c0[0] + along * ax[0] + A * e1[0] + B2 * e2[0], c0[1] + along * ax[1] + A * e1[1] + B2 * e2[1], c0[2] + along * ax[2] + A * e1[2] + B2 * e2[2]], radius: r, fit: Math.sqrt(v / N) / r }; }
function bestAxis(G, forced) { const pc = pca(G), n = pc.thin, u = pc.long, mid = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; let best = null;
  for (const ax of forced ? [forced] : [n, mid, u]) { const c = circleAbout(G, ax); if (!isFinite(c.fit)) continue; if (!best || c.fit < best.score) best = { score: c.fit, axis: ax, centre: c.centre, radius: c.radius }; }
  return best || { score: 1, axis: n, centre: pc.centre, radius: 0 }; }
const X = [1, 0, 0], Z = [0, 0, 1];
const FORCED_AXIS = { shooter_wheel_1: X, trigger_roller_1: X, intake_roller_1: X, intake_roller_2: X, rotor_1: Z };
const spinners = {}; for (const G of groups.values()) if (/^(shooter_wheel|trigger_roller|intake_roller|rotor|swerve\d_wheel)/.test(G.name)) { const pc = pca(G), ba = bestAxis(G, FORCED_AXIS[G.name]); spinners[G.name] = { centre: ba.centre.map(v => +v.toFixed(1)), axis: ba.axis.map(v => +v.toFixed(4)), radiusMm: +ba.radius.toFixed(1), fit: +ba.score.toFixed(3), thin: pc.thin, long: pc.long }; }
// the rotor's centre: its hub sits on the axis, so use the hub's x/y and not the fins' fit
const swerve = {}; for (const G of groups.values()) { const m = /^swerve(\d)_steer$/.exec(G.name); if (m) { const wg = groups.get('swerve' + m[1] + '_wheel'); swerve[m[1]] = { steerCentre: pca(G).centre, wheel: wg ? pca(wg) : null };
  // steering axis = centre of the Colson wheel (the group's PCA is pulled sideways by the bevel gear)
  let best = null; for (const k in partBox) if (partMod[k] === m[1] && /Colson/.test(partNm[k])) { const b = partBox[k], v = (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]); if (!best || v > best.v) best = { v, b }; }
  if (best && swerve[m[1]].wheel) { const b = best.b; swerve[m[1]].wheel.centre = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2].map(v => +v.toFixed(1)); swerve[m[1]].axisCad = swerve[m[1]].wheel.centre.slice(0, 2); const th = swerve[m[1]].wheel.thin, tl = Math.hypot(th[0], th[1]); swerve[m[1]].wheel.thin = [+(th[0] / tl).toFixed(4), +(th[1] / tl).toFixed(4), 0]; } } }
// turret ring: circle fit of the inner race about z (the probe group is not written out)
const ringFit = circleAbout(groups.get('ring_probe'), Z), TURRET_RING = [+ringFit.centre[0].toFixed(1), +ringFit.centre[1].toFixed(1)]; console.log('turret ring fit', TURRET_RING, 'r', ringFit.radius.toFixed(1), 'fit', ringFit.fit.toFixed(3));
const INTAKE_PIVOT = [-267, 225];                                                                       // CAD (y, z) mm: the pivot hubs behind the intake plates (y -280..-254, z 189..261)
// ---- game frame ----
// CAD: -y front, -x right, +z up (mm). Game (m): front is -x, y up, right is -z, origin at the bumper centre on the floor.
// game = ( (y - cy), z, (x - cx) ) / 1000 : a proper rotation (no mirroring).
const gm = (() => {
  const bb = groups.get('bumper').box, cx = (bb[0] + bb[3]) / 2, cy = (bb[1] + bb[4]) / 2, M = p => [(p[1] - cy) / 1000, p[2] / 1000, (p[0] - cx) / 1000], D = d => [d[1], d[2], d[0]];
  const r = (v, n = 4) => +v.toFixed(n), rv = (a, n) => a.map(v => r(v, n));
  const out = { centreCad: [r(cx, 1), r(cy, 1)], note: 'game = ((y-cy), z, (x-cx)) / 1000', bumperBox: bb.map(v => r(v, 1)) };
  out.modules = Object.keys(swerve).map(k => { const w = swerve[k].wheel, p = M(w.centre), nm = (p[0] > 0 ? 'F' : 'B') + (p[2] < 0 ? 'L' : 'R'); return { k: +k, name: nm, steer: rv([p[0], 0, p[2]]), wheelHeight: r(p[1]), wheelAxis: rv(D(w.thin), 4) }; });
  // turret: pivot = centre of the inner race (fit about z), at the race's height
  const tb = groups.get('turret').box; const raceZ = 337;
  const tp = M([TURRET_RING[0], TURRET_RING[1], raceZ]);
  out.turret = { pivot: rv(tp), ringCad: TURRET_RING, codeOffset: '293 code: TURRET_OFFSET_FROM_CENTER (-0.3, -0.2) m; the CAD ring is used' };
  // shooter: axle = flywheel axis; the ball leaves from the flywheel toward the hood, i.e. toward the hood plate's side of the axle
  const fw = spinners.shooter_wheel_1, ac = fw.centre, ax = fw.axis, hb = groups.get('hood').box, hc = [(hb[0] + hb[3]) / 2, (hb[1] + hb[4]) / 2, (hb[2] + hb[5]) / 2];
  let e = [hc[0] - ac[0], hc[1] - ac[1], 0]; const dot = e[0] * ax[0] + e[1] * ax[1]; e = [e[0] - dot * ax[0], e[1] - dot * ax[1], 0]; const el = Math.hypot(e[0], e[1]); e = e.map(v => v / el);
  const eg = D(e), ang = Math.atan2(eg[2], eg[0]);
  const theta = ang;                                                                                       // the game's turret (base 1323) shoots along its +x at yaw 0, checked in game (tools/test-293.js AIM probe)
  const rot = (p, c) => { const dx = p[0] - c[0], dz = p[2] - c[2], co = Math.cos(theta), si = Math.sin(theta); return [c[0] + dx * co + dz * si, p[1], c[2] - dx * si + dz * co]; };
  const axG = M(ac), axR0 = rot(axG, tp), axR = [2 * tp[0] - axR0[0], axR0[1], 2 * tp[2] - axR0[2]];   // the model is drawn turned a further 180 deg (alignDeg), so the physics axle goes on that side too
  out.turret.alignDeg = r(theta * 180 / Math.PI + 180, 3);                                                // render only: turned a further 180 deg after a visual check in game (the physics axle above keeps theta) out.turret.exitCad = rv(e, 4);
  out.shooter = { axleGame: rv(axG), axleAligned: rv(axR), axisCad: rv(ax, 4), axisGame: rv(D(ax), 4), flywheelRadiusMm: fw.radiusMm };
  const ro = spinners.rotor_1; out.rotor = { centre: rv(M(ro.centre)), radiusMm: ro.radiusMm };
  const tr = spinners.trigger_roller_1; out.trigger = { centre: rv(M(tr.centre)) };
  // dropdown intake: pivot axis along CAD x, through the pivot hubs at the back of the intake plates
  out.intake = { pivotCad: INTAKE_PIVOT, pivot: rv(M([0, INTAKE_PIVOT[0], INTAKE_PIVOT[1]])), stowDeg: 75, leverStowDeg: 75, note: 'rotates about game z through the pivot; CAD pose = deployed; intake_lever is the second stage on the same hubs' };
  return out; })();
console.log(`built in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${stats.parts} parts kept, ${stats.hw} hardware, ${stats.stray} stray, ${stats.tiny} tiny dropped, ${(stats.src / 1e6).toFixed(2)} M source tris -> ${(stats.out / 1e3).toFixed(0)} k`);
console.log('game:', JSON.stringify(gm));
const meta = { game: gm, partNames, units: 'mm', frame: '-y front (intake side), -x right, +z up, floor z=0 (CAD frame of Top Level Assembly.glb)', spinners, swerve, groups: [] }; const chunks = []; let off = 0;
groups.delete('ring_probe');
for (const G of groups.values()) { if (G.name === 'bumper') { meta.bumperBox = G.box; } const pos = Float32Array.from(G.pos), col = Uint8Array.from(G.col), mat = Uint8Array.from(G.mat), idx = Uint32Array.from(G.idx); const pad = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const p = (4 - b.length % 4) % 4; return p ? Buffer.concat([b, Buffer.alloc(p)]) : b; };
  const bp = pad(pos), bc = pad(col), bm = pad(mat), bi = pad(idx), bpid = pad(Uint16Array.from(G.pid)); meta.groups.push({ name: G.name, vertices: G.nv, triangles: idx.length / 3, parts: G.parts, box: G.box.map(v => +v.toFixed(1)), pos: off, col: off + bp.length, mat: off + bp.length + bc.length, idx: off + bp.length + bc.length + bm.length, pid: off + bp.length + bc.length + bm.length + bi.length }); chunks.push(bp, bc, bm, bi, bpid); off += bp.length + bc.length + bm.length + bi.length + bpid.length; }
fs.writeFileSync(path.join(OUT, 'robot.bin'), Buffer.concat(chunks)); fs.writeFileSync(path.join(OUT, 'robot.json'), JSON.stringify(meta)); fs.copyFileSync(path.join(OUT, 'robot.bin'), path.join(OUT, 'robot.orig.bin'));
console.log(`wrote ${OUT}\\robot.bin ${(off / 1e6).toFixed(1)} MB`);
for (const G of meta.groups.sort((a, b) => b.triangles - a.triangles)) console.log('  ', G.name.padEnd(20), String(G.triangles).padStart(8), 'tris', String(G.parts).padStart(5), 'parts');
