'use strict';
// Survey of the CAD export: per subsystem, part counts, triangles, bounding box (are parts in one shared frame?), hardware vs structure.
//   node tools/gltf-survey.js [subsystem...]       reads mods/raw/<subsystem>/*.gltf (JSON only, buffers are not decoded)
const fs = require('fs'), path = require('path');
const RAW = path.join(__dirname, '..', 'mods', 'raw');
const HW = /BHCS|SHCS|FHCS|screw|bolt|nut\b|nut strip|washer|bearing|spacer|rivet|standoff|retaining|e-clip|circlip|set screw|shaft collar|zip|wire|cable|snap ring|pin\b|hex bore|key|bushing|lock/i;
const mat = m => { if (!m) return null; const r = new Float64Array(m); return r; };
function mul(a, b) { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; }
function trs(n) { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], [x, y, z, w] = q;
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; }
function survey(file) {
  const g = JSON.parse(fs.readFileSync(file, 'utf8')); let tris = 0, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], meshes = 0; const colors = new Set();
  const roots = (g.scenes && g.scenes[g.scene || 0] ? g.scenes[g.scene || 0].nodes : g.nodes.map((_, i) => i)) || [];
  const walk = (i, M) => { const n = g.nodes[i], W = mul(M, trs(n)); if (n.mesh != null) { meshes++; for (const p of g.meshes[n.mesh].primitives) { const pa = g.accessors[p.attributes.POSITION], ia = p.indices != null ? g.accessors[p.indices].count : pa.count; tris += ia / 3;
        if (pa.min && pa.max) for (const cx of [0, 1]) for (const cy of [0, 1]) for (const cz of [0, 1]) { const v = [cx ? pa.max[0] : pa.min[0], cy ? pa.max[1] : pa.min[1], cz ? pa.max[2] : pa.min[2]]; const x = W[0] * v[0] + W[4] * v[1] + W[8] * v[2] + W[12], y = W[1] * v[0] + W[5] * v[1] + W[9] * v[2] + W[13], z = W[2] * v[0] + W[6] * v[1] + W[10] * v[2] + W[14]; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], x); box[4] = Math.max(box[4], y); box[5] = Math.max(box[5], z); }
        if (p.material != null && g.materials[p.material]) { const c = g.materials[p.material].pbrMetallicRoughness; if (c && c.baseColorFactor) colors.add(c.baseColorFactor.slice(0, 3).map(v => +v.toFixed(2)).join(',')); } } }
    for (const c of n.children || []) walk(c, W); };
  for (const r of roots) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { tris: Math.round(tris), box, meshes, colors: [...colors].slice(0, 3), up: g.asset && g.asset.generator };
}
module.exports = { survey, HW };
if (require.main === module) {
const subs = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(RAW);
const all = {};
for (const sub of subs) {
  const dir = path.join(RAW, sub); if (!fs.existsSync(dir)) continue; const files = fs.readdirSync(dir).filter(f => f.endsWith('.gltf'));
  let tris = 0, hwTris = 0, hw = 0, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], fail = 0; const structure = [];
  for (const f of files) { let r; try { r = survey(path.join(dir, f)); } catch (e) { fail++; continue; }
    const isHw = HW.test(f); tris += r.tris; if (isHw) { hw++; hwTris += r.tris; } else structure.push({ f: f.replace(/\.gltf$/, '').slice(0, 70), tris: r.tris, box: r.box.map(v => +v.toFixed(3)) });
    for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], r.box[i]); box[i + 3] = Math.max(box[i + 3], r.box[i + 3]); } }
  all[sub] = { files: files.length, fail, hardware: hw, tris, hwTris, box: box.map(v => +v.toFixed(3)), structure };
  console.log(`${sub}: ${files.length} parts (${hw} look like hardware, ${fail} unreadable) | ${(tris / 1e6).toFixed(2)} M triangles (hardware ${(hwTris / 1e6).toFixed(2)} M) | box [${box.map(v => v.toFixed(2)).join(', ')}] (glTF units, usually metres)`);
}
fs.writeFileSync(path.join(__dirname, '..', 'mods', 'survey.json'), JSON.stringify(all));

}
