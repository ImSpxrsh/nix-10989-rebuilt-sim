'use strict';
// Match CAD parts (glTF, per subsystem) to the pieces of the full-robot STL by triangle count and size, to recover each part's position.
//   node tools/stl-match.js [subsystem...]      uses mods/stl/pieces.json (from stl-clean.js) and mods/raw/<subsystem>/*.gltf
const fs = require('fs'), path = require('path'), { survey } = require('./gltf-survey');
const RAW = path.join(__dirname, '..', 'mods', 'raw'), pieces = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mods', 'stl', 'pieces.json'), 'utf8')).filter(c => c.box[3] - c.box[0] > 20);
const byTris = new Map(); for (const c of pieces) { if (!byTris.has(c.tris)) byTris.set(c.tris, []); byTris.get(c.tris).push(c); }
const TOL = +(process.env.TOL || 1.0);
const dims = b => [b[3] - b[0], b[4] - b[1], b[5] - b[2]];
const subs = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(RAW), out = {};
for (const sub of subs) {
  const dir = path.join(RAW, sub); let total = 0, exact = 0, near = 0, none = 0; const rows = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.gltf'))) {
    let r; try { r = survey(path.join(dir, f)); } catch (e) { continue; } total++;
    const d = dims(r.box).map(v => v * 1000).sort((a, b) => a - b), cands = (byTris.get(r.tris) || []).filter(c => { const e = dims(c.box).sort((a, b) => a - b); return e.every((v, i) => Math.abs(v - d[i]) < TOL); });
    if (cands.length >= 1) { exact++; rows.push({ f: f.slice(0, 60), unique: cands.length === 1, tris: r.tris, n: cands.length, glbBox: r.box.map(v => +(v * 1000).toFixed(2)), stlBox: cands[0].box }); } else if (r.tris > 0) { none++; }
  }
  out[sub] = rows; console.log(`${sub}: ${total} parts | size matches: ${exact} (unique ${rows.filter(x => x.unique).length}) | none: ${none}`);
}
fs.writeFileSync(path.join(__dirname, '..', 'mods', 'match.json'), JSON.stringify(out));
