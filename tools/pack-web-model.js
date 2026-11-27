'use strict';
// Packs the subsystem-split CAD (robot.json + robot.bin from tools/robot-build.js) for the website: positions quantised to 16 bits per axis inside each group's box,
// everything gzipped. Output: <outDir>/phoenix.bin.gz and phoenix.json.
//   node tools/pack-web-model.js <inDir> <outDir>
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const IN = path.resolve(process.argv[2]), OUT = path.resolve(process.argv[3]); fs.mkdirSync(OUT, { recursive: true });
const meta = JSON.parse(fs.readFileSync(path.join(IN, 'robot.json'), 'utf8')), bin = fs.readFileSync(path.join(IN, 'robot.bin'));
const pad4 = b => { const p = (4 - b.length % 4) % 4; return p ? Buffer.concat([b, Buffer.alloc(p)]) : b; };
const chunks = []; let off = 0; const groups = [];
for (const g of meta.groups) {
  const n = g.vertices, pos = new Float32Array(bin.buffer, bin.byteOffset + g.pos, n * 3);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const v = pos[i * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  const q = new Uint16Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const sp = hi[a] - lo[a] || 1; q[i * 3 + a] = Math.round((pos[i * 3 + a] - lo[a]) / sp * 65535); }
  const bp = pad4(Buffer.from(q.buffer)), bc = pad4(Buffer.from(bin.buffer, bin.byteOffset + g.col, n * 3)), bm = pad4(Buffer.from(bin.buffer, bin.byteOffset + g.mat, n)), bi = Buffer.from(bin.buffer, bin.byteOffset + g.idx, g.triangles * 12);
  groups.push({ name: g.name, vertices: n, triangles: g.triangles, lo, hi, pos: off, col: off + bp.length, mat: off + bp.length + bc.length, idx: off + bp.length + bc.length + bm.length });
  chunks.push(bp, bc, bm, bi); off += bp.length + bc.length + bm.length + bi.length;
}
const raw = Buffer.concat(chunks), gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(path.join(OUT, 'phoenix.bin.gz'), gz); fs.writeFileSync(path.join(OUT, 'phoenix.json'), JSON.stringify({ units: 'mm', frame: meta.frame, groups }));
console.log('raw', (raw.length / 1e6).toFixed(1), 'MB -> gzip', (gz.length / 1e6).toFixed(1), 'MB;', groups.length, 'groups');
