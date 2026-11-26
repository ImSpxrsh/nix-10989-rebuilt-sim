'use strict';
// Does the patched game offer the custom robot?   node tools/test-roster.js
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1500);
    const before = await s.ev('document.body.innerText.slice(0, 300)'); console.log('setup screen says:', JSON.stringify(before.replace(/\s+/g, ' ')).slice(0, 200));
    console.log('click CHANGE:', await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; if(!b) return 'no button'; b.click(); return 'clicked'; })()`));
    await sleep(1500);
    const txt = await s.ev('document.body.innerText'); console.log('picker mentions 10989:', /10989/.test(txt), '| mentions NIX:', /NIX/.test(txt), '| robots listed (team numbers):', (txt.match(/\b\d{3,5}\b/g) || []).slice(0, 40).join(' '));
    await s.shot('shots/roster-picker.png');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
