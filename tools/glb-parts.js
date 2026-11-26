'use strict';
// List the parts of one subassembly (by name substring) that span the robot's width (long along y), with world boxes in mm.
//   node tools/glb-parts.js <file.glb> <subassembly name substring> [minYspanMm=300]
const fs = require('fs');
const f = process.argv[2], want = process.argv[3], minY = +(process.argv[4] || 300), fd = fs.openSync(f, 'r'), head = Buffer.alloc(20); fs.readSync(fd, head, 0, 20, 0);
const jlen = head.readUInt32LE(12), jb = Buffer.alloc(jlen); fs.readSync(fd, jb, 0, jlen, 20); const g = JSON.parse(jb.toString('utf8'));
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], rows = [];
function boxOf(i, M, b) { const n = g.nodes[i], W = mul(M, trs(n)); if (n.mesh != null) for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION]; if (pa.min) for (let c = 0; c < 8; c++) { const v = [c & 1 ? pa.max[0] : pa.min[0], c & 2 ? pa.max[1] : pa.min[1], c & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]; b[a] = Math.min(b[a], x); b[a + 3] = Math.max(b[a + 3], x); } } } for (const c of n.children || []) boxOf(c, W, b); }
function find(i, M, inside) { const n = g.nodes[i], W = mul(M, trs(n)), here = inside || (n.name || '').includes(want);
  if (here && (n.children || []).length && (n.name || '').startsWith('occurrence of') && g.nodes[n.children[0]].mesh != null) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; boxOf(i, M, b); rows.push({ name: (n.name || '').replace(/^occurrence of /, ''), box: b.map(v => v * 1000) }); return; }
  for (const c of n.children || []) find(c, W, here); }
find(g.scenes[g.scene || 0].nodes[0], I, false);
const HW = /BHCS|SHCS|FHCS|screw|bearing|spacer|washer|nut|rivet|plug|bushing|e-clip/i;
const sel = rows.filter(r => r.box[4] - r.box[1] > minY && (process.env.ONLY ? new RegExp(process.env.ONLY, 'i').test(r.name) : !HW.test(r.name))).sort((a, b) => a.box[0] - b.box[0]);
console.log(`${rows.length} parts in "${want}"; ${sel.length} span more than ${minY} mm in y (non-hardware):`);
for (const r of sel) console.log(' ', r.name.slice(0, 52).padEnd(54), 'x', r.box[0].toFixed(0), '..', r.box[3].toFixed(0), ' y', r.box[1].toFixed(0), '..', r.box[4].toFixed(0), ' z', r.box[2].toFixed(0), '..', r.box[5].toFixed(0), ' centre x,z', ((r.box[0] + r.box[3]) / 2).toFixed(0) + ',' + ((r.box[2] + r.box[5]) / 2).toFixed(0));
