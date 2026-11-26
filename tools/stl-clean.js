'use strict';
/*
 * Split a big binary STL into connected pieces and report them.   node tools/stl-clean.js <in.stl> [out-dir]
 * Vertices are welded at 0.01 mm (units as exported), triangles that share a vertex belong to one piece. Prints the biggest pieces with
 * triangle counts and bounding boxes, and writes pieces.json (every piece: tris, bbox) to out-dir (default mods/stl).
 * It does not delete anything: the cleaned STL comes from stl-keep.js once we know which pieces are the robot.
 */
const fs = require('fs'), path = require('path');
const IN = process.argv[2], OUT = process.argv[3] || path.join(__dirname, '..', 'mods', 'stl');
fs.mkdirSync(OUT, { recursive: true });
const buf = fs.readFileSync(IN), n = buf.readUInt32LE(80), Q = 100;                 // 0.01 mm grid
const SIZE = 1 << 24, MASK = SIZE - 1, keys = new Int32Array(SIZE * 3), ids = new Int32Array(SIZE).fill(-1), vx = [], tri = new Int32Array(n * 3);
let nv = 0; const xs = [], ys = [], zs = [];
function vid(x, y, z) {
  const a = Math.round(x * Q), b = Math.round(y * Q), c = Math.round(z * Q);
  let h = ((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0) & MASK;
  for (;;) { const id = ids[h]; if (id < 0) { ids[h] = nv; keys[h * 3] = a; keys[h * 3 + 1] = b; keys[h * 3 + 2] = c; xs.push(x); ys.push(y); zs.push(z); return nv++; } if (keys[h * 3] === a && keys[h * 3 + 1] === b && keys[h * 3 + 2] === c) return id; h = (h + 1) & MASK; }
}
for (let i = 0; i < n; i++) { const o = 84 + i * 50 + 12; for (let v = 0; v < 3; v++) tri[i * 3 + v] = vid(buf.readFloatLE(o + v * 12), buf.readFloatLE(o + v * 12 + 4), buf.readFloatLE(o + v * 12 + 8)); }
console.log(`${n} triangles, ${nv} unique vertices after welding`);
const parent = new Int32Array(nv); for (let i = 0; i < nv; i++) parent[i] = i;
const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
for (let i = 0; i < n; i++) { const a = find(tri[i * 3]), b = find(tri[i * 3 + 1]), c = find(tri[i * 3 + 2]); if (a !== b) parent[b] = a; const a2 = find(a), c2 = find(c); if (a2 !== c2) parent[c2] = a2; }
const comp = new Map();
for (let i = 0; i < n; i++) { const r = find(tri[i * 3]); let c = comp.get(r); if (!c) { c = { id: r, tris: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; comp.set(r, c); } c.tris++;
  for (let v = 0; v < 3; v++) { const k = tri[i * 3 + v], x = xs[k], y = ys[k], z = zs[k]; if (x < c.box[0]) c.box[0] = x; if (y < c.box[1]) c.box[1] = y; if (z < c.box[2]) c.box[2] = z; if (x > c.box[3]) c.box[3] = x; if (y > c.box[4]) c.box[4] = y; if (z > c.box[5]) c.box[5] = z; } }
const list = [...comp.values()].sort((a, b) => b.tris - a.tris).map(c => ({ id: c.id, tris: c.tris, box: c.box.map(v => +v.toFixed(1)) }));
fs.writeFileSync(path.join(OUT, 'pieces.json'), JSON.stringify(list));
const total = list.reduce((s, c) => s + c.tris, 0);
console.log(`${list.length} connected pieces. Biggest 30 (tris, share, size x y z mm, min corner):`);
for (const c of list.slice(0, 30)) console.log(String(c.tris).padStart(8), (c.tris / total * 100).toFixed(1).padStart(5) + '%', [c.box[3] - c.box[0], c.box[4] - c.box[1], c.box[5] - c.box[2]].map(v => v.toFixed(0).padStart(5)).join(' x '), ' at', c.box.slice(0, 3).map(v => v.toFixed(0)).join(','));
const small = list.filter(c => c.tris < 200).length; console.log(`pieces under 200 triangles: ${small} (${list.filter(c => c.tris < 200).reduce((s, c) => s + c.tris, 0)} triangles)`);
