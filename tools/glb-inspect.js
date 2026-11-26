'use strict';
// Read the JSON chunk of a GLB (not the binary data) and describe the node tree.   node tools/glb-inspect.js <file.glb> [depth=3]
const fs = require('fs');
const f = process.argv[2], depth = +(process.argv[3] || 3), fd = fs.openSync(f, 'r'), head = Buffer.alloc(20); fs.readSync(fd, head, 0, 20, 0);
if (head.toString('ascii', 0, 4) !== 'glTF') { console.log('not a GLB'); process.exit(1); }
const jlen = head.readUInt32LE(12), jb = Buffer.alloc(jlen); fs.readSync(fd, jb, 0, jlen, 20); const g = JSON.parse(jb.toString('utf8'));
console.log(`GLB ${(fs.statSync(f).size / 1e6).toFixed(0)} MB | nodes ${g.nodes.length}, meshes ${(g.meshes || []).length}, materials ${(g.materials || []).length}, scenes ${(g.scenes || []).length} | generator: ${g.asset && g.asset.generator}`);
let tris = 0; for (const m of g.meshes || []) for (const p of m.primitives) tris += (p.indices != null ? g.accessors[p.indices].count : g.accessors[p.attributes.POSITION].count) / 3; console.log('triangles (mesh data, unique meshes):', Math.round(tris));
const roots = g.scenes[g.scene || 0].nodes; console.log('scene roots:', roots.length);
const show = (i, d, pre) => { const n = g.nodes[i]; if (d > depth) return; const kids = n.children || []; console.log(pre + (n.name || '(unnamed)') + (n.mesh != null ? ' [mesh]' : '') + (kids.length ? ` (${kids.length} children)` : '') + (n.translation ? ' t=' + n.translation.map(v => +v.toFixed(3)).join(',') : '') + (n.matrix ? ' matrix' : '')); const shown = d < 2 ? kids : kids.slice(0, 6); for (const c of shown) show(c, d + 1, pre + '  '); if (shown.length < kids.length) console.log(pre + `  ... ${kids.length - shown.length} more`); };
for (const r of roots.slice(0, 8)) show(r, 0, '');
const names = g.nodes.map(n => n.name || ''); const hw = names.filter(n => /BHCS|SHCS|FHCS|screw|bearing|spacer|washer|nut/i.test(n)).length; console.log(`named nodes ${names.filter(Boolean).length}, hardware-looking names ${hw}`);
const uniq = new Set(names.map(n => n.replace(/\s*\(\d+\)\s*$/, '').replace(/<\d+>$/, ''))); console.log('distinct names (copies merged):', uniq.size);
