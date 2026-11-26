'use strict';
// Debug: open the robot picker and show what it lists and any page errors.   node tools/dbg-picker.js
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' }); const logs = [];
  s.on('Runtime.exceptionThrown', p => logs.push('EXC ' + JSON.stringify(p.exceptionDetails && (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text)).slice(0, 700)));
  s.on('Runtime.consoleAPICalled', p => { if (p.type === 'error' || p.type === 'warning') logs.push(p.type + ' ' + p.args.map(a => a.value || a.description || '').join(' ').slice(0, 400)); });
  await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
  await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(6000);
  const t = await s.ev('document.body.innerText');
  console.log('FULL:', t.replace(/\s+/g, ' ').slice(0, 700));
  console.log('has 10989:', /10989/.test(t), 'has 484:', /\b484\b/.test(t), 'has Bruiser:', /Bruiser/.test(t));
  { const i = t.indexOf('Bruiser'); console.log('AROUND:', JSON.stringify(t.slice(Math.max(0, i - 90), i + 90))); }
  console.log('NIXPOST:', JSON.stringify(await s.ev('String(globalThis.__nixdbg && 1)')));
  console.log(logs.slice(0, 3).join('\n'));
  s.close(); process.exit(0);
})();
