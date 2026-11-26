'use strict';
// What does a robot definition in the site's bundle look like, and where is the roster built?   node tools/robot-shape.js [chunk] [anchor]
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'site-js', process.argv[2] || '2p1v4ku4-wni6.js'), anchor = process.argv[3] || 'eq={number:2910';
const s = fs.readFileSync(file, 'utf8'), i = s.indexOf(anchor);
if (i < 0) { console.log('anchor not found'); process.exit(1); }
const start = s.indexOf('{', i); let depth = 0, k = start, keyStart = start + 1, inStr = null; const keys = [];
for (; k < s.length; k++) {
  const c = s[k];
  if (inStr) { if (c === '\\') k++; else if (c === inStr) inStr = null; continue; }
  if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
  if (c === '{' || c === '[' || c === '(') depth++;
  else if (c === '}' || c === ']' || c === ')') { depth--; if (depth === 0) break; }
  else if (c === ',' && depth === 1) { keys.push(s.slice(keyStart, k).split(':')[0].trim()); keyStart = k + 1; }
}
keys.push(s.slice(keyStart, k).split(':')[0].trim());
console.log('object', k - start, 'chars; top-level keys:', keys.join(', '));
const name = anchor.split('=')[0], re = new RegExp('[^a-zA-Z0-9_$]' + name.replace(/\$/g, '\\$') + '[^a-zA-Z0-9_$]', 'g'); let m, n = 0;
while ((m = re.exec(s)) && n < 12) { n++; if (m.index > i + 100) console.log('REF @' + m.index + ':', s.slice(m.index - 100, m.index + 140).replace(/\s+/g, ' ')); }
console.log('--- after the object:', s.slice(k + 1, k + 700).replace(/\s+/g, ' '));
const nums = [...s.matchAll(/\{number:(\d+),shownAs/g)].map(x => x[1] + '@' + x.index); console.log('robot objects (number@offset):', nums.join(' '));
