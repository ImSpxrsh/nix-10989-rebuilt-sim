'use strict';
// Subassemblies of a GLB with world bounding boxes (accessor min/max through node matrices) and instanced triangle counts.
//   node tools/glb-tree.js <file.glb> [maxDepth=2]
const fs = require('fs');
const f = process.argv[2], maxDepth = +(process.argv[3] || 2), fd = fs.openSync(f, 'r'), head = Buffer.alloc(20); fs.readSync(fd, head, 0, 20, 0);
const jlen = head.readUInt32LE(12), jb = Buffer.alloc(jlen); fs.readSync(fd, jb, 0, jlen, 20); const g = JSON.parse(jb.toString('utf8'));
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function stats(i, M, acc) { const n = g.nodes[i], W = mul(M, trs(n));
  if (n.mesh != null) for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION]; acc.tris += (p.indices != null ? g.accessors[p.indices].count : pa.count) / 3; acc.parts++;
    if (pa.min) for (let c = 0; c < 8; c++) { const v = [c & 1 ? pa.max[0] : pa.min[0], c & 2 ? pa.max[1] : pa.min[1], c & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]; if (x < acc.box[a]) acc.box[a] = x; if (x > acc.box[a + 3]) acc.box[a + 3] = x; } } }
  for (const c of n.children || []) stats(c, W, acc); return acc; }
const fresh = () => ({ tris: 0, parts: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
const fmt = a => `${(a.tris / 1e3).toFixed(0).padStart(6)} k tris ${String(a.parts).padStart(4)} parts  box mm [${a.box.map(v => (v * 1000).toFixed(0)).join(', ')}]  size ${[a.box[3] - a.box[0], a.box[4] - a.box[1], a.box[5] - a.box[2]].map(v => (v * 1000).toFixed(0)).join('x')}`;
const root = g.scenes[g.scene || 0].nodes[0], all = stats(root, I, fresh()); console.log('ROBOT TOTAL', fmt(all));
const walk = (i, M, d) => { const n = g.nodes[i], W = mul(M, trs(n)); for (const c of n.children || []) { const cn = g.nodes[c]; if (!(cn.children || []).length || /^occurrence of/.test(cn.name || '') && cn.children.length === 1 && g.nodes[cn.children[0]].mesh != null) continue;
    const a = stats(c, W, fresh()); console.log('  '.repeat(d) + (cn.name || '?').slice(0, 44).padEnd(46 - d * 2) + fmt(a)); if (d + 1 < maxDepth) walk(c, W, d + 1); } };
walk(root, I, 1);
const loose = (g.nodes[root].children || []).filter(c => { const cn = g.nodes[c]; return /^occurrence of/.test(cn.name || ''); }).length; console.log('loose parts directly under the root:', loose);
