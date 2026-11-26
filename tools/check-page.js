'use strict';
// Does the preview page's inline script parse?  node tools/check-page.js [file]   Reports the first syntax error and the lines around any string broken by a stray newline.
const fs = require('fs'), path = require('path');
const f = process.argv[2] || path.join(__dirname, '..', 'mods', 'preview', 'index.html'), s = fs.readFileSync(f, 'utf8');
const a = s.lastIndexOf('<script>') + 8, b = s.lastIndexOf('</script>'), code = s.slice(a, b);
try { new Function('return ' + code.trim().replace(/;$/, '')); console.log('inline script parses OK (' + code.length + ' chars)'); }
catch (e) { console.log('PARSE ERROR:', e.message); }
const lines = code.split('\n'), BS = String.fromCharCode(92);
lines.forEach((l, i) => {
  let q = 0; for (let k = 0; k < l.length; k++) { if (l[k] === BS) { k++; continue; } if (l[k] === "'") q++; }
  if (q % 2 === 1 && !l.trim().startsWith('//')) console.log('odd number of single quotes on script line ' + (i + 1) + ': ' + l.slice(0, 90) + ' ... ' + l.slice(-70));
});
