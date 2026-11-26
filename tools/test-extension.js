'use strict';
// Loads mods/extension into a fresh Chrome (no local game cache) and checks that NIX shows up in the robot picker.
const path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const ext = path.join(__dirname, '..', 'mods', 'extension');
  const s = await launch({ cache: false, size: '1100,760', flags: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + ext, '--load-extension=' + ext] });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 90000 }); await new Promise(r => setTimeout(r, 1500));
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b&&b.click(); })()`); await new Promise(r => setTimeout(r, 1500));
    const t = await s.ev('document.body.innerText'); console.log('NIX in picker:', /10989/.test(t) && /NIX/.test(t));
    await s.shot('shots/ext-picker.png');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
