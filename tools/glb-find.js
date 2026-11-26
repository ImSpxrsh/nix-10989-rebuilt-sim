'use strict';
// Find parts by name regex and show their materials.   node tools/glb-find.js "<regex>" [file.glb]
const fs = require('fs');
const re = new RegExp(process.argv[2], 'i'), f = process.argv[3] || 'mods/raw/assembly/Rebuild.glb', buf = fs.readFileSync(f), jl = buf.readUInt32LE(12), g = JSON.parse(buf.toString('utf8', 20, 20 + jl));
const out = new Map();
function walk(i, path) { const n = g.nodes[i], name = (n.name || '').replace(/^occurrence of /, '');
  if (n.mesh != null && re.test(name)) { const pr = g.meshes[n.mesh].primitives, mats = pr.map(p => { const m = p.material != null ? g.materials[p.material] : null, pb = m && m.pbrMetallicRoughness || {}; const c = (pb.baseColorFactor || [1, 1, 1, 1]).slice(0, 4).map(v => +v.toFixed(2)).join(','); return c + (pb.baseColorTexture ? ' TEX' : '') + (m && m.alphaMode && m.alphaMode !== 'OPAQUE' ? ' ' + m.alphaMode : '') + (p.attributes.COLOR_0 != null ? ' VCOL' : '') + (p.attributes.TEXCOORD_0 != null ? ' UV' : ''); });
    const key = path.slice(-3).join(' > ') + ' | ' + name.slice(0, 50) + ' | ' + [...new Set(mats)].slice(0, 4).join(' / '); out.set(key, (out.get(key) || 0) + 1); return; }
  for (const c of n.children || []) walk(c, path.concat((n.name || '').replace(/^occurrence of /, '').slice(0, 24))); }
walk(g.scenes[0].nodes[0], []);
for (const [k, v] of [...out].slice(0, 40)) console.log(String(v).padStart(3) + ' x ' + k);
console.log('distinct:', out.size);
