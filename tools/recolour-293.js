'use strict';
// Bake mods/preview-293/colours-293.json into the SPIKE model's vertex colours (starts from robot.orig.bin, so it is repeatable).
//   node tools/recolour-293.js        then: node tools/mod-build.js / node tools/build-diff-extension.js
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..', 'mods', 'preview-293'), C = require(path.join(D, 'colours.js'));
const meta = JSON.parse(fs.readFileSync(path.join(D, 'robot.json'), 'utf8')), orig = path.join(D, 'robot.orig.bin');
if (!fs.existsSync(orig)) fs.copyFileSync(path.join(D, 'robot.bin'), orig);
const bin = fs.readFileSync(orig), comp = C.compile(JSON.parse(fs.readFileSync(path.join(D, 'colours-293.json'), 'utf8'))), hits = {};
const view = (g, k, T, n) => new T(bin.buffer.slice(bin.byteOffset + g[k], bin.byteOffset + g[k] + n * T.BYTES_PER_ELEMENT));
const box = {};
for (const g of meta.groups) { const pos = view(g, 'pos', Float32Array, g.vertices * 3), pid = view(g, 'pid', Uint16Array, g.vertices);
  for (let i = 0; i < g.vertices; i++) { const b = box[pid[i]] || (box[pid[i]] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let a = 0; a < 3; a++) { const v = pos[3 * i + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } } }
for (const g of meta.groups) {
  const col = new Uint8Array(bin.buffer, bin.byteOffset + g.col, g.vertices * 3), pos = view(g, 'pos', Float32Array, g.vertices * 3), pid = view(g, 'pid', Uint16Array, g.vertices), cache = new Map();
  for (let i = 0; i < g.vertices; i++) { const k = pid[i]; let L = cache.get(k); if (!L) { L = C.partRules(comp, meta.partNames[k] || '', g.name, k); cache.set(k, L); const h = L.length ? (L[L.length - 1].r.name || '?') : '(none)'; hits[h] = (hits[h] || 0) + 1; }
    const c = C.shade(L, [col[3 * i], col[3 * i + 1], col[3 * i + 2]], [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], box[k]); col[3 * i] = c[0]; col[3 * i + 1] = c[1]; col[3 * i + 2] = c[2]; }
}
fs.writeFileSync(path.join(D, 'robot.bin'), bin); console.log('recoloured; parts by last matching rule:', JSON.stringify(hits));
