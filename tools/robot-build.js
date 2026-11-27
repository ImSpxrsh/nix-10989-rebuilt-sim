'use strict';
/*
 * Build a light, grouped robot mesh from the CAD assembly GLB.   node tools/robot-build.js [Rebuild.glb] [outDir=mods/preview]
 * Parts are placed with their node matrices (the CAD frame, metres; written out in millimetres), hardware is dropped by name, parts are
 * assigned to mechanism groups (body, intake, hood, hopper_slide, one group per roller), and every part is simplified by vertex clustering
 * with a cell size that grows with the part (small parts keep their detail, big plates are reduced hard).
 * Output: robot.json (groups, pivots, counts) + robot.bin (positions f32, colours u8, indices u32 per group, back to back).
 */
const fs = require('fs'), path = require('path');
const IN = process.argv[2] || path.join(__dirname, '..', 'mods', 'raw', 'assembly', 'Rebuild.glb'), OUT = process.argv[3] || path.join(__dirname, '..', 'mods', 'preview');
fs.mkdirSync(OUT, { recursive: true });
const buf = fs.readFileSync(IN), jlen = buf.readUInt32LE(12), g = JSON.parse(buf.toString('utf8', 20, 20 + jlen)), binOff = 20 + jlen + 8;
if (g.extensionsUsed && g.extensionsUsed.length) console.log('extensions used:', g.extensionsUsed.join(', '));
const HW = /BHCS|SHCS|FHCS|button head|screw|bolt|washer|\bnut\b(?!\s+strip)|locknut|spacer|rivet|retaining ring|e-clip|snap ring|set screw|\bpin\b|bushing|zip tie|wire|cable|connector|\bplug\b|\bkey\b|shaft end/i;
const KEEP = /pulley|endcap|tube plug|hex adapter|belt/i, NOT_KEEP = /bearing|bushing|spacer|washer|screw|BHCS|SHCS|FHCS/i;     // look like hardware by name but are real mechanism parts
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(ai) { const a = g.accessors[ai], bv = g.bufferViews[a.bufferView], [T, sz] = COMP[a.componentType], nc = NC[a.type], stride = bv.byteStride || sz * nc, start = binOff + (bv.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * nc);
  if (stride === sz * nc && start % sz === 0) out.set(new T(buf.buffer, buf.byteOffset + start, a.count * nc)); else for (let i = 0; i < a.count; i++) for (let c = 0; c < nc; c++) out[i * nc + c] = new T(buf.buffer.slice(buf.byteOffset + start + i * stride + c * sz, buf.byteOffset + start + i * stride + (c + 1) * sz))[0];
  return out; }
const meshCache = new Map();
function meshData(mi) { let m = meshCache.get(mi); if (m) return m; m = g.meshes[mi].primitives.map(p => { const pos = accessor(p.attributes.POSITION), idx = p.indices != null ? accessor(p.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    const mt = p.material != null ? g.materials[p.material] : null, c = (mt && mt.pbrMetallicRoughness && mt.pbrMetallicRoughness.baseColorFactor) || [0.6, 0.6, 0.6, 1]; return { pos, idx, color: c.slice(0, 3).map(v => Math.round(v * 255)) }; }); meshCache.set(mi, m); return m; }
// ---- groups ----
const groups = new Map(); const grp = (name, extra) => { if (!groups.has(name)) groups.set(name, Object.assign({ name, pos: [], col: [], mat: [], idx: [], nv: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], parts: 0, srcTris: 0 }, extra || {})); return groups.get(name); };
const LITE = !!process.env.LITE;
const stats = { hardwareDropped: 0, hardwareTris: 0, parts: 0, srcTris: 0, outTris: 0 };
function addPart(G, prims, W, style, full, only) {
  if (only) prims = prims.filter(only); if (!prims.length) return;                      // transform, simplify by clustering, append
  const wp = prims.map(pr => { const p = pr.pos, o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; o[i] = (W[0] * x + W[4] * y + W[8] * z + W[12]) * 1000; o[i + 1] = (W[1] * x + W[5] * y + W[9] * z + W[13]) * 1000; o[i + 2] = (W[2] * x + W[6] * y + W[10] * z + W[14]) * 1000; } return o; });
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of wp) for (let i = 0; i < o.length; i += 3) for (let a = 0; a < 3; a++) { const v = o[i + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; }
  const dm = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], size = Math.max(...dm), thin = Math.min(...dm), cell = Math.max(0.8, Math.min(size / 40, thin * 0.6, size / thin > 5 ? Math.max(0.8, thin * 0.06) : 1e9)); G.parts++;      // long thin parts (tubes, rods) keep their profile
  const partTris = prims.reduce((q, r) => q + r.idx.length / 3, 0);
  prims.forEach((pr, k) => { const cellP = (full || partTris <= (LITE ? 400 : 6000)) ? 0.02 : (LITE ? Math.max(cell, size / 16) : cell); const o = wp[k], map = new Map(), remap = new Int32Array(o.length / 3); let nv = 0; const sums = [];
    for (let i = 0; i < o.length; i += 3) { const key = Math.floor(o[i] / cellP) + 1e6 * Math.floor(o[i + 1] / cellP) + 1e12 * Math.floor(o[i + 2] / cellP); let id = map.get(key); if (id === undefined) { id = nv++; map.set(key, id); sums.push(0, 0, 0, 0); } remap[i / 3] = id; sums[id * 4] += o[i]; sums[id * 4 + 1] += o[i + 1]; sums[id * 4 + 2] += o[i + 2]; sums[id * 4 + 3]++; }
    const st = style ? style(pr) : [0, pr.color]; const base = G.nv; for (let v = 0; v < nv; v++) { const c = sums[v * 4 + 3], x = sums[v * 4] / c, y = sums[v * 4 + 1] / c, z = sums[v * 4 + 2] / c; G.pos.push(x, y, z); G.col.push(st[1][0], st[1][1], st[1][2]); G.mat.push(st[0]); for (let a = 0; a < 3; a++) { const val = [x, y, z][a]; if (val < G.box[a]) G.box[a] = val; if (val > G.box[a + 3]) G.box[a + 3] = val; } }
    G.nv += nv; stats.srcTris += pr.idx.length / 3; G.srcTris += pr.idx.length / 3;
    for (let i = 0; i < pr.idx.length; i += 3) { const a = remap[pr.idx[i]], c1 = remap[pr.idx[i + 1]], d = remap[pr.idx[i + 2]]; if (a !== c1 && c1 !== d && a !== d) { G.idx.push(base + a, base + c1, base + d); stats.outTris++; } } });
}
// ---- classification by the exports the user made per subsystem: parts are matched by sorted dimensions (mm) ----
const { survey } = require('./gltf-survey');
const dimsOf = r => [r.box[3] - r.box[0], r.box[4] - r.box[1], r.box[5] - r.box[2]].map(v => v * 1000).sort((x, y) => x - y);
const zipDims = sub => { const dir = path.join(__dirname, '..', 'mods', 'raw', sub), out = []; try { for (const f of fs.readdirSync(dir)) { if (HW.test(f)) continue; out.push(dimsOf(survey(path.join(dir, f)))); } } catch (e) { console.log('missing export ' + sub); } return out; };
const SLIDE = zipDims('Hopper_Sliding'), ARM = zipDims('Intake'), TOL = 0.5;
const takeMatch = (pool, d, tol = TOL) => { const i = pool.findIndex(q => q.every((v, k) => Math.abs(v - d[k]) < tol)); if (i < 0) return false; pool.splice(i, 1); return true; };
const parts = [], rollerN = { intake: 0, shooter: 0, hood: 0 };
function walk(i, M, ctx) {
  const n = g.nodes[i], W = mul(M, trs(n)), name = n.name || '', c = Object.assign({}, ctx);
  if (/^Intake <1>$/.test(name)) c.sys = 'intake'; else if (/^Shooter <1>$/.test(name)) c.sys = 'shooter'; else if (/^Hopper <1>$/.test(name)) c.sys = 'hopper'; else if (/^Drive Train <1>$/.test(name)) c.sys = 'drive'; else if (/^Bumper/.test(name) && !ctx.sys) c.sys = 'bumper';
  if (/^Hood <1>$/.test(name)) c.hood = true;
  { const sm = /^SwerveX2 <(\d+)>$/.exec(name); if (sm) c.swv = +sm[1]; }
  if (/^X2i Top Plate Assembly/.test(name)) c.x2i = true;
  if (/^Tube Roller System/.test(name)) { if (c.hood) c.roller = 'hood_roller_' + (++rollerN.hood); else if (c.sys === 'intake' || c.sys === 'shooter') c.roller = c.sys + '_roller_' + (++rollerN[c.sys]); }
  if (n.mesh != null) {
    const part = name.replace(/^occurrence of /, ''); const pr = meshData(n.mesh);
    const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION]; for (let k = 0; k < 8; k++) { const v = [k & 1 ? pa.max[0] : pa.min[0], k & 2 ? pa.max[1] : pa.min[1], k & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = (W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]) * 1000; if (x < bx[a]) bx[a] = x; if (x > bx[a + 3]) bx[a + 3] = x; } } }
    const armFront = c.sys === 'intake' && !c.roller && bx[0] > 1650 && /plug/i.test(part);                  // the tube plugs on the arm's front stay (and move with it)
    if (HW.test(part) && !(KEEP.test(part) && !NOT_KEEP.test(part)) && !armFront) { stats.hardwareDropped++; for (const p of pr) stats.hardwareTris += p.idx.length / 3; return; }
    parts.push({ part, c, mi: n.mesh, W, box: bx, lum: 0, dims: [bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]].sort((x, y) => x - y) }); return;
  }
  for (const ch of n.children || []) walk(ch, W, c);
}
walk(g.scenes[g.scene || 0].nodes[0], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], {});
const rollerBox = {}; for (const p of parts) if (p.c.roller) { const r = rollerBox[p.c.roller] = rollerBox[p.c.roller] || [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let a = 0; a < 3; a++) { r[a] = Math.min(r[a], p.box[a]); r[a + 3] = Math.max(r[a + 3], p.box[a + 3]); } }
const armRollers = new Set(Object.keys(rollerBox).filter(k => k.startsWith('intake') && rollerBox[k][0] > 1650));      // the front roller rides on the pivoting arm
const isPlate = d => d[0] <= 8 && d[1] >= 150 && d[2] >= 150;                                                          // thin and wide: a sheet of polycarb or aluminium
const hop = parts.filter(p => p.c.sys === 'hopper');
const slideIdx = new Set(), slidePool = SLIDE.slice(); hop.forEach((p, i) => { if (!/nut strip/i.test(p.part) && takeMatch(slidePool, p.dims, 6)) slideIdx.add(i); });
let sc = [0, 0, 0, 0]; { let n = 0; for (const i of slideIdx) { const p = hop[i]; for (let a = 0; a < 3; a++) sc[a] += (p.box[a] + p.box[a + 3]) / 2; n++; } sc = sc.map(v => v / Math.max(1, n)); }
const nuts = hop.map((p, i) => ({ p, i })).filter(x => /nut strip/i.test(x.p.part)).sort((a, b) => dist(a.p) - dist(b.p)); function dist(p) { return Math.hypot((p.box[0] + p.box[3]) / 2 - sc[0], (p.box[1] + p.box[4]) / 2 - sc[1], (p.box[2] + p.box[5]) / 2 - sc[2]); }
nuts.slice(0, 4).forEach(x => slideIdx.add(x.i));                                                                         // the four nut strips nearest the sliding plates ride with them
const RBLACK = [24, 24, 27], isFly = p => [15.0, 88.9, 88.9].every((v, i) => Math.abs(p.dims[i] - v) < 1.5) && /^Part/.test(p.part);   // the flywheel disk on the shooter drum axis
const BLACK = [22, 22, 25], ANOD = [36, 37, 41], BRASS = [196, 154, 62], ALU = [201, 204, 209];
const lumOf = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255, greyish = c => Math.abs(c[0] - c[1]) < 16 && Math.abs(c[1] - c[2]) < 22;
// material class per vertex: 0 default, 1 metal (aluminium or steel), 2 anodised black, 3 black plastic or rubber, 4 brass, 7 bumper (tinted black, blue or red in the preview)
function styleOf(p, gname) { const nm = p.part;
  return pr => { const c = pr.color, L = lumOf(c);
    if (/^(shooter|hood)_roller_/.test(gname) && !/hex/i.test(nm)) return [3, RBLACK];                // drum, indexers and hood rollers: one flat black for tube and end caps alike (no mismatched coplanar surfaces)
    if (p.c.roller && /deadaxle tube/i.test(nm)) return [3, gname.startsWith('intake_roller') ? [243, 245, 247] : RBLACK];   // the roller tube itself: white plastic on the bed, flat black on the drum, indexers, hood and intake roller
    if (p.c.sys === 'intake' && [3.2, 306.9, 367.2].every((v, i) => Math.abs(p.dims[i] - v) < 1.2)) return [2, ANOD];     // the pocketed (lightened) aluminium intake plates: black anodised
    if (isSticker(p)) return [3, [250, 250, 250]];                                                 // the sticker: opaque white
    if (/WCP-0150/.test(nm)) {                                                                       // the Limelight
      if (Math.max(...p.dims) > 40) return [3, [24, 25, 28]];                                        // housing and face plate: black plastic
      if (c[1] > 200 && c[0] < 70 && c[2] < 70) return [5, [40, 255, 90]];                           // the six LEDs: green, lit (emissive in the preview)
      if (L > 0.8) return [3, [226, 229, 234]];                                                      // the engraved lettering: clear light grey on the black face
      return [0, c]; }       // the Limelight: the big housing and face plate are black plastic; the lens, LEDs and lettering (small parts) keep their colours                  // the Limelight: its body is matte plastic (not shiny metal); the small detail parts keep their colours                                                       // the Limelight (many small parts): original colours, no finish override
    if (isFly(p)) return [4, BRASS];                                                               // the flywheel
    if (/churro/i.test(nm)) return [1, ALU];                                                      // churros: plain aluminium
    if (/kraken/i.test(nm)) return [0, c];                                                       // original colours
    if (/radio|ziptie|zip tie/i.test(nm)) return [3, c[0] > 170 && c[1] < 60 ? c : BLACK];       // black plastic (a red LED stays red)
    if (/belt/i.test(nm)) return [3, BLACK];                                                     // every timing belt: black rubber
    if (/pocketed/i.test(nm) || (p.c.x2i && /base kit|plate/i.test(nm))) return [2, ANOD];       // pocketed parts and the X2i plates: black anodised
    if (/endcap.*tapped/i.test(nm)) return [3, RBLACK];                                      // 3D-printed black pulleys
    if (p.c.sys === 'bumper') { if (L > 0.8) return [0, c]; if (/angle|bracket|mount/i.test(nm)) return [1, ALU]; return [7, BLACK]; }
    if (greyish(c) && L > 0.3 && L <= 0.99) return [1, L > 0.75 ? ALU : c];                      // grey metals
    return [0, c]; }; }
const pulleys = {};
const slideBoxes = [], isSticker = p => p.c.sys === 'hopper' && Math.abs(p.dims[0] - 2.5) < 0.6 && Math.abs(p.dims[1] - 195.6) < 3 && Math.abs(p.dims[2] - 506) < 4;   // the front-most part of the robot (x 1805..1807)
const armPool = ARM.slice(), where = {}, SHOOTER_BELT = /90T/;
const swerveMeta = {};
function eigSmallest(C) { const A = C.map(r => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let it = 0; it < 40; it++) { let p = 0, q = 1, m = 0; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.abs(A[i][j]) > m) { m = Math.abs(A[i][j]); p = i; q = j; } if (m < 1e-12) break;
    const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), sn = Math.sin(th);
    for (let k = 0; k < 3; k++) { const kp = A[k][p], kq = A[k][q]; A[k][p] = c * kp - sn * kq; A[k][q] = sn * kp + c * kq; }
    for (let k = 0; k < 3; k++) { const pk = A[p][k], qk = A[q][k]; A[p][k] = c * pk - sn * qk; A[q][k] = sn * pk + c * qk; }
    for (let k = 0; k < 3; k++) { const kp = V[k][p], kq = V[k][q]; V[k][p] = c * kp - sn * kq; V[k][q] = sn * kp + c * kq; } }
  let mi = 0; for (let i = 1; i < 3; i++) if (A[i][i] < A[mi][mi]) mi = i; return [V[0][mi], V[1][mi], V[2][mi]]; }
parts.filter(q => q.c.swv && /Molded Wheel/i.test(q.part)).forEach(q => { const pts = []; for (const pr of meshData(q.mi)) for (let i = 0; i < pr.pos.length; i += 3) { const x = pr.pos[i], y = pr.pos[i + 1], z = pr.pos[i + 2], W = q.W; pts.push([(W[0] * x + W[4] * y + W[8] * z + W[12]) * 1000, (W[1] * x + W[5] * y + W[9] * z + W[13]) * 1000, (W[2] * x + W[6] * y + W[10] * z + W[14]) * 1000]); }
  const n = pts.length, m = [0, 1, 2].map(a => pts.reduce((t, v) => t + v[a], 0) / n), C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const v of pts) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (v[a] - m[a]) * (v[b] - m[b]) / n;
  const ax = eigSmallest(C); swerveMeta[q.c.swv] = { c: m.map(v => +v.toFixed(2)), axle: ax.map(v => +v.toFixed(4)) }; });
console.log('swerve wheels (CAD centre mm, axle):', JSON.stringify(swerveMeta));
const t0 = Date.now(); stats.parts = parts.length; { const f = parts.filter(isFly); console.log('flywheel candidates (15 x 88.9 mm disc):', f.length, f.map(q => q.part.slice(0, 30) + ' @ ' + [(q.box[0] + q.box[3]) / 2, (q.box[1] + q.box[4]) / 2, (q.box[2] + q.box[5]) / 2].map(v => v.toFixed(0)).join(',')).join(' | ')); }
parts.forEach(p => {
  if (p.c.sys === 'bumper' && /angle|bracket|mount/i.test(p.part)) return;                                   // the metal bracket inside the bumper that showed through the fabric
  if (p.c.sys === 'hopper' && /^Part/.test(p.part) && Math.max(...p.dims) < 15) return;                       // the stray 3D-printed spacer on the hopper
  const hi = hop.indexOf(p); let gname = 'body';
  if (p.c.swv && /Molded Wheel|45t Steel Bevel/i.test(p.part)) gname = 'swerve' + p.c.swv + '_wheel';
  else if (p.c.swv && /Wheel Fork|Bottom Support Plate|Bevel Gear Shaft|0\.500" ID x 1\.125" OD/i.test(p.part)) gname = 'swerve' + p.c.swv + '_steer';
  else if (p.c.roller && p.c.roller.startsWith('hood')) gname = p.c.roller;
  else if (p.c.hood || (p.c.sys === 'shooter' && SHOOTER_BELT.test(p.part) && /belt/i.test(p.part))) gname = 'hood';
  else if (p.c.roller && p.c.roller.startsWith('shooter')) gname = p.c.roller;
  else if (p.c.roller && armRollers.has(p.c.roller)) gname = 'arm' + p.c.roller.replace('intake', '');
  else if (p.c.roller) gname = p.c.roller;
  else if (p.c.sys === 'intake') { if (!/bearing/i.test(p.part) && takeMatch(armPool, p.dims)) gname = isPlate(p.dims) && p.dims[0] > 5 ? 'intake_glass' : 'intake_arm'; else if (p.box[0] > 1650) gname = 'intake_arm'; }
  else if (p.c.sys === 'hopper') { const sliding = slideIdx.has(hi), nut = /nut strip/i.test(p.part); gname = sliding ? (nut ? 'hopper_slide' : 'hopper_slide_glass') : (isPlate(p.dims) && !nut ? 'hopper_glass' : 'body'); }
  if (p.c.roller && /deadaxle tube/i.test(p.part)) gname += '_tube';
  if (/^intake_roller_\d+$/.test(gname) && /endcap/i.test(p.part) && /htd/i.test(p.part)) {                 // where the belt groove (the toothed flange) of each roller pulley is, along y
    const cx = (p.box[0] + p.box[3]) / 2, cz = (p.box[2] + p.box[5]) / 2, rs = [], ys = []; let rmax = 0;
    for (const pr of meshData(p.mi)) for (let i = 0; i < pr.pos.length; i += 3) { const x = pr.pos[i], y = pr.pos[i + 1], z = pr.pos[i + 2], W = p.W;
      const X = (W[0] * x + W[4] * y + W[8] * z + W[12]) * 1000, Y = (W[1] * x + W[5] * y + W[9] * z + W[13]) * 1000, Z = (W[2] * x + W[6] * y + W[10] * z + W[14]) * 1000, r = Math.hypot(X - cx, Z - cz); rs.push(r); ys.push(Y); if (r > rmax) rmax = r; }
    const top = ys.filter((_, i) => rs[i] > rmax - 0.8).sort((a, b) => a - b), cl = []; let st = top[0], pv = top[0];
    for (const y of top.concat([1e9])) { if (y - pv > 2.5) { cl.push({ y: +((st + pv) / 2).toFixed(1), w: +(pv - st).toFixed(1) }); st = y; } pv = y; }
    (pulleys[gname] = pulleys[gname] || []).push({ part: p.part.slice(0, 40), cx: +cx.toFixed(1), cz: +cz.toFixed(1), r: +rmax.toFixed(1), flanges: cl });
  }
  if (isSticker(p)) gname = 'hopper_slide';
  if (gname === 'hopper_slide' || gname === 'hopper_slide_glass') slideBoxes.push(p.box.map(v => +v.toFixed(1)));
  if (process.env.HOPDBG && p.c.sys === 'hopper') console.log('  HOP', gname.padEnd(20), p.part.slice(0, 40).padEnd(42), p.dims.map(v => v.toFixed(1)).join(' x '), 'at', [(p.box[0] + p.box[3]) / 2, (p.box[1] + p.box[4]) / 2, (p.box[2] + p.box[5]) / 2].map(v => v.toFixed(0)).join(','));
  if (process.env.ROLLERDBG && p.c.roller && /_(1|2|3|8)$/.test(p.c.roller)) console.log('  ROLLER', p.c.roller.padEnd(18), p.part.slice(0, 50).padEnd(52), p.dims.map(v => v.toFixed(1)).join(' x '), meshData(p.mi).reduce((q, r) => q + r.idx.length / 3, 0), 'tris');
  if (/hex|pulley|plug|endcap|belt/i.test(p.part)) { const k = (p.c.sys || '?') + ' | ' + gname + ' | ' + p.part.replace(/\(.*$/, '').trim().slice(0, 34); where[k] = (where[k] || 0) + 1; }
  if (process.env.DBG && (/kraken/i.test(p.part) || (p.c.sys === 'shooter' && !p.c.roller && !/pulley|gear|belt|endcap|plug|hex adapter|bearing|churro|nut|screw|BHCS|SHCS|FHCS|washer|spacer|motor/i.test(p.part)))) console.log('  DBG', (p.c.sys || '?').padEnd(8), gname.padEnd(18), p.part.slice(0, 44).padEnd(46), p.dims.map(v => v.toFixed(0)).join('x').padEnd(14), 'centre', [(p.box[0] + p.box[3]) / 2, (p.box[1] + p.box[4]) / 2, (p.box[2] + p.box[5]) / 2].map(v => v.toFixed(0)).join(','));
  if (process.env.RENDERSPLIT && p.c.sys !== 'bumper' && !/_glass$/.test(gname)) gname = p.c.swv ? 'swerve' + p.c.swv : (p.c.sys || 'frame');          // RENDERSPLIT=1: one group per subsystem (drive, intake, hopper, shooter) and one per swerve module, for the website renders
  const before = stats.outTris;
  if (p.c.sys === 'bumper') { const st = styleOf(p, 'bumper'); addPart(grp('bumper_fabric'), meshData(p.mi), p.W, st, true, pr => st(pr)[0] === 7); addPart(grp('bumper_marks'), meshData(p.mi), p.W, st, true, pr => st(pr)[0] !== 7); }
  else addPart(grp(gname), meshData(p.mi), p.W, styleOf(p, gname), /WCP-0150/.test(p.part)); const bn = p.part.replace(/\s*\(\d+\)$/, '').slice(0, 60); (global.__top = global.__top || {})[bn] = ((global.__top || {})[bn] || 0) + stats.outTris - before;
});

// ---- the arm's own Kraken: the arm has a 24t pulley + 1/2" hex adapter (8 mm SplineXS bore) at (x 1747, z 1447) on its +y side, belted to the front roller, but no motor in the CAD.
// The bed's Kraken X60 (shaft towards -y, body towards +y, axis at its box centre) is copied onto that axis, body starting at the arm plate's outer face (y 208), so it swings with the arm.
{ const k = parts.find(q => q.c.sys === 'intake' && /^Kraken X60 Brushless Motor/.test(q.part));
  if (k) { const cx = (k.box[0] + k.box[3]) / 2, cz = (k.box[2] + k.box[5]) / 2, AX = 1747, AZ = 1447, TIP = 196 + 6.35, y0 = k.box[1];     // the pulley sits just inboard of the arm plate, so the motor is on the inboard side: shaft tip at y 196 (inside the hex adapter, y 173..198), body towards -y
    const W = k.W.slice(), S = k.W;                                                                                        // a half-turn about the vertical axis through the shaft: x and y mirror, z stays
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) if ([0, 4, 8].includes(i) || [1, 5, 9].includes(i)) W[i] = -S[i];
    W[12] = -S[12] + (AX + cx) / 1000; W[13] = -S[13] + (TIP + y0) / 1000; W[14] = S[14] + (AZ - cz) / 1000;
    addPart(grp('intake_arm'), meshData(k.mi), W, styleOf(k, 'intake_arm'), false); console.log(`arm Kraken (flipped) on axis (${AX}, ${AZ}), shaft tip y ${TIP}, body y ${TIP - (k.box[4] - k.box[1])}..${TIP - 23}`); } }
// ---- the belly pan: "Part 2" (660 x 711 x 3 mm) of the Drive Train export is not in Rebuild.glb, so it is added from that export. Its local frame is centred with the 3 mm on z; local x (660) -> CAD y, local y (711) -> CAD x.
// The position is an estimate: centred on the frame, just under the bottom rails (rails z 1252..1303, the sister plate "Part 1" lies on them at z 1303).
{ const f = path.join(__dirname, '..', 'mods', 'raw', 'Drive_Train', 'Drive Train - Part 2.gltf');
  if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')), bb = Buffer.from(j.buffers[0].uri.split(',')[1], 'base64');
    const acc = ai => { const a = j.accessors[ai], bv = j.bufferViews[a.bufferView], [T, sz] = COMP[a.componentType], nc = NC[a.type], start = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * nc); const stride = bv.byteStride || sz * nc;
      for (let i = 0; i < a.count; i++) for (let c = 0; c < nc; c++) out[i * nc + c] = new T(bb.buffer.slice(bb.byteOffset + start + i * stride + c * sz, bb.byteOffset + start + i * stride + (c + 1) * sz))[0]; return out; };
    const prims = j.meshes[0].primitives.map(p => ({ pos: acc(p.attributes.POSITION), idx: p.indices != null ? acc(p.indices) : null, color: ALU }));
    for (const pr of prims) if (!pr.idx) pr.idx = Uint32Array.from({ length: pr.pos.length / 3 }, (_, i) => i);
    const BELLY_Z = +(process.env.BELLY_Z || 1249);                                                                            // mm, bottom face of the pan
    const W = [0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1.150, -0.1085, BELLY_Z / 1000, 1];                                          // column-major: local x -> +y, local y -> +x, local z -> +z
    addPart(grp('body'), prims, W, () => [2, ANOD], true); console.log('belly pan added: ' + prims.reduce((q, r) => q + r.idx.length / 3, 0) + ' triangles, z ' + BELLY_Z + '..' + (BELLY_Z + 3));
  } }
if (process.env.TOP) { console.log('top contributors (output triangles):'); for (const [k, v] of Object.entries(global.__top).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log('  ' + String(v).padStart(8) + '  ' + k); }
if (process.env.WHERE) for (const [k, v] of Object.entries(where).sort()) console.log('  ' + String(v).padStart(3) + ' x ' + k);
console.log(`built in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${stats.parts} parts kept, ${stats.hardwareDropped} hardware parts dropped (${(stats.hardwareTris / 1e6).toFixed(2)} M tris); ${(stats.srcTris / 1e6).toFixed(2)} M source tris -> ${(stats.outTris / 1e3).toFixed(0)} k`);
// ---- write ----
const meta = { units: 'mm', frame: '+x forward, +y left, +z up (CAD frame of Rebuild.glb)', slideBoxes, pulleys, swerve: swerveMeta, groups: [] }; const chunks = []; let off = 0;
for (const G of groups.values()) { const pos = Float32Array.from(G.pos), col = Uint8Array.from(G.col), mat = Uint8Array.from(G.mat), idx = Uint32Array.from(G.idx); const pad = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const p = (4 - b.length % 4) % 4; return p ? Buffer.concat([b, Buffer.alloc(p)]) : b; };
  const bp = pad(pos), bc = pad(col), bm = pad(mat), bi = pad(idx); meta.groups.push({ name: G.name, vertices: G.nv, triangles: idx.length / 3, parts: G.parts, box: G.box.map(v => +v.toFixed(1)), pos: off, col: off + bp.length, mat: off + bp.length + bc.length, idx: off + bp.length + bc.length + bm.length }); chunks.push(bp, bc, bm, bi); off += bp.length + bc.length + bm.length + bi.length; }
fs.writeFileSync(path.join(OUT, 'robot.bin'), Buffer.concat(chunks)); fs.writeFileSync(path.join(OUT, 'robot.json'), JSON.stringify(meta));
console.log(`wrote robot.bin ${(off / 1e6).toFixed(1)} MB`); for (const G of meta.groups.sort((a, b) => b.triangles - a.triangles)) console.log('  ', G.name.padEnd(18), String(G.triangles).padStart(8), 'tris', String(G.parts).padStart(5), 'parts');
