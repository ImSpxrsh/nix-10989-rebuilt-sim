'use strict';
// Print selected physics-spec keys of a robot object from the site's bundle.   node tools/robot-spec.js <team> [keys...]
const fs = require('fs'), path = require('path');
const team = process.argv[2] || '2910', want = process.argv.length > 3 ? process.argv.slice(3) : ['mass', 'drive', 'hull', 'reach', 'intake', 'hopper', 'feed', 'shooter', 'spin'];
const file = path.join(__dirname, '..', process.env.SRC_CHUNK || 'site-js-live/2x85558l3_2o6.js'), s = fs.readFileSync(file, 'utf8');
const i = s.indexOf('{number:' + team + ','); if (i < 0) { console.log('no robot object for', team); process.exit(1); }
const BS = String.fromCharCode(92);
function scan(str, start, stopAtComma) {
  let d = 0, inS = null;
  for (let k = start; k < str.length; k++) {
    const c = str[k];
    if (inS) { if (c === BS) k++; else if (c === inS) inS = null; continue; }
    if (c === '"' || c === "'" || c === '`') { inS = c; continue; }
    if (c === '{' || c === '[' || c === '(') d++;
    else if (c === '}' || c === ']' || c === ')') { d--; if (stopAtComma ? d < 0 : d === 0) return k; }
    else if (stopAtComma && c === ',' && d === 0) return k;
  }
  return str.length - 1;
}
const obj = s.slice(i, scan(s, i, false) + 1); console.log('team', team, 'object', obj.length, 'chars');
for (const key of want) {
  const m = new RegExp('[,{]' + key + ':').exec(obj); if (!m) { console.log(' ', key.padEnd(8), '(not found)'); continue; }
  const a = m.index + 1 + key.length + 1; console.log(' ', key.padEnd(8), obj.slice(a, scan(obj, a, true)).slice(0, 420));
}
