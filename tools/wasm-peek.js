'use strict';
// Plain-Node reader for a .wasm file (no tools to install): sections, imports, exports, the "name" custom section (function names), and printable strings from the data.
//   node tools/wasm-peek.js <file.wasm> [regex to search in names and strings, default hopper|capacity|roof|overflow|intake|fuel]
const fs = require('fs');
const f = process.argv[2], pat = new RegExp(process.argv[3] || 'hopper|capacity|roof|overflow|intake|spill|net', 'i'), b = fs.readFileSync(f);
let p = 8; const u32 = () => { let r = 0, s = 0, x; do { x = b[p++]; r |= (x & 0x7f) << s; s += 7; } while (x & 0x80); return r >>> 0; };
const str = () => { const n = u32(); const t = b.toString('utf8', p, p + n); p += n; return t; };
const secNames = { 0: 'custom', 1: 'type', 2: 'import', 3: 'function', 4: 'table', 5: 'memory', 6: 'global', 7: 'export', 8: 'start', 9: 'element', 10: 'code', 11: 'data', 12: 'datacount' };
const secs = []; while (p < b.length) { const id = b[p++], len = u32(), start = p; secs.push({ id, start, len, name: secNames[id] || id }); p = start + len; }
console.log('sections:', secs.map(s => `${s.name}(${(s.len / 1024).toFixed(0)}k)`).join(' '));
let nImports = 0;
for (const s of secs) {
  p = s.start;
  if (s.id === 2) { const n = u32(); const mods = {}; for (let i = 0; i < n; i++) { const m = str(), nm = str(), k = b[p++]; if (k === 0) { u32(); nImports++; } else if (k === 1) { p++; const fl = b[p++]; u32(); if (fl & 1) u32(); } else if (k === 2) { const fl = b[p++]; u32(); if (fl & 1) u32(); } else if (k === 3) { p += 2; } mods[m] = (mods[m] || 0) + 1; } console.log('imports:', n, JSON.stringify(mods)); }
  if (s.id === 7) { const n = u32(); const ex = []; for (let i = 0; i < n; i++) { const nm = str(); b[p++]; u32(); ex.push(nm); } console.log('exports (' + n + '):', ex.slice(0, 70).join(', ') + (n > 70 ? ' ...' : '')); const hit = ex.filter(x => pat.test(x)); if (hit.length) console.log('  matching:', hit.join(', ')); }
  if (s.id === 0) { const nm = str(); if (nm === 'name') { const end = s.start + s.len; while (p < end) { const sub = b[p++], sl = u32(), se = p + sl; if (sub === 1) { const n = u32(); const names = []; for (let i = 0; i < n; i++) { const idx = u32(); names.push([idx, str()]); } console.log('function names in the name section:', names.length); const hit = names.filter(x => pat.test(x[1])); console.log('  matching (' + hit.length + '):'); hit.slice(0, 80).forEach(x => console.log('   #' + x[0] + ' ' + x[1])); } p = se; } } else console.log('custom section:', nm, (s.len / 1024).toFixed(0) + 'k'); }
}
// printable strings (>= 6 chars) in the whole file
const strs = []; let cur = ''; for (let i = 0; i < b.length; i++) { const c = b[i]; if (c >= 32 && c < 127) cur += String.fromCharCode(c); else { if (cur.length >= 6) strs.push(cur); cur = ''; } }
const hit = strs.filter(x => pat.test(x)); console.log('printable strings:', strs.length, '| matching:', hit.length); hit.slice(0, 60).forEach(x => console.log('  ' + x.slice(0, 160)));
