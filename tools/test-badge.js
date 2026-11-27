'use strict';
// Loads the game through the extension stubs (NIX_STUB_DIR) plus the guard/badge script and shows the badge.   NIX_STUB_DIR=... node tools/test-badge.js [shotName]
const fs = require('fs'), path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const s = await launch({ size: '1280,720', hook: fs.readFileSync(path.join(__dirname, 'nix-guard.js'), 'utf8') });
  await s.goHome(); await new Promise(r => setTimeout(r, 9000));
  console.log('BADGE:', await s.ev("(function(){var b=document.getElementById('nix-mods-badge');return b?b.textContent+' | '+b.style.left+','+b.style.top:'none'})()"));
  console.log('DBG:', await s.ev("JSON.stringify([String(window.__nixBadge), String(window.__nixGuard), document.body ? document.body.children.length : -1, [].slice.call(document.querySelectorAll('div')).filter(function(d){return d.id}).map(function(d){return d.id}).slice(0,6)])"));
  console.log('STATUS:', await s.ev('JSON.stringify(window.__nixMods)'));
  const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 720, height: 90, scale: 2 } }); fs.writeFileSync(path.join(__dirname, '..', 'shots', (process.argv[2] || 'badge') + '.png'), Buffer.from(r.data, 'base64'));
  s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
