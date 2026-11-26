'use strict';
// Flatten a GLB assembly into leaf parts (world boxes, triangle counts, path of subassemblies) and summarise them by name.
//   node tools/glb-dump.js <file.glb> <out.json> [minTris=0]
// out.json = [{path:[names...], name, tris, box:[x0,y0,z0,x1,y1,z1] in mm, mat:[16 world matrix], mesh}]
const fs = require('fs');
const f = process.argv[2], out = process.argv[3], minTris = +(process.argv[4] || 0);
const fd = fs.openSync(f, 'r'), head = Buffer.alloc(20); fs.readSync(fd, head, 0, 20, 0);
const jlen = head.readUInt32LE(12), jb = Buffer.alloc(jlen); fs.readSync(fd, jb, 0, jlen, 20); const g = JSON.parse(jb.toString('utf8'));
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const trs = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0,
    (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const parts = [];
function walk(i, M, path) {
  const n = g.nodes[i], W = mul(M, trs(n)), nm = n.name || '';
  if (n.mesh != null) {
    let tris = 0; const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of g.meshes[n.mesh].primitives) {
      const pa = g.accessors[p.attributes.POSITION]; tris += (p.indices != null ? g.accessors[p.indices].count : pa.count) / 3;
      if (pa.min) for (let c = 0; c < 8; c++) { const v = [c & 1 ? pa.max[0] : pa.min[0], c & 2 ? pa.max[1] : pa.min[1], c & 4 ? pa.max[2] : pa.min[2]]; for (let a = 0; a < 3; a++) { const x = W[a] * v[0] + W[4 + a] * v[1] + W[8 + a] * v[2] + W[12 + a]; box[a] = Math.min(box[a], x); box[a + 3] = Math.max(box[a + 3], x); } }
    }
    if (tris >= minTris) parts.push({ path, name: nm, tris, box: box.map(v => +(v * 1000).toFixed(1)), mat: W, mesh: n.mesh });
  }
  for (const c of n.children || []) walk(c, W, nm && !/^occurrence of/.test(nm) && (n.children || []).length ? path.concat(nm) : path);
}
walk(g.scenes[g.scene || 0].nodes[0], I, []);
fs.writeFileSync(out, JSON.stringify(parts));
console.log('leaf parts', parts.length, 'tris', Math.round(parts.reduce((a, p) => a + p.tris, 0) / 1e3) + 'k', '->', out);
