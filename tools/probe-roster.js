// Load the patched game (asset cache) and print the custom-robot build errors and the roster numbers.   node tools/probe-roster.js
const { launch } = require('./rebuilt-session');
(async () => { const s = await launch({ size: '900,700' }); try { await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await new Promise(r => setTimeout(r, 3000)); await s.ev("(function(){var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b&&b.click();})()"); await new Promise(r => setTimeout(r, 6000)); console.log('TEXT', (await s.ev('document.body.innerText')).replace(/s+/g,' ').slice(0,600));
  console.log(await s.ev(`JSON.stringify({errors:(globalThis.__nixMods||{}).errors,chunks:Object.keys((globalThis.__nixMods||{}).chunks||{}),roster:(globalThis.__nixRoster||[]).map(function(e){return e.number})})`));
} finally { s.close(); } process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
