'use strict';
// Launches via tools/open-frs.js with a debug port, then reads the mods badge; reloads the page (after the site's service worker has had time to install) and reads it again.
const { spawnSync } = require('child_process');
const PORT = 9355; const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const r = spawnSync('node', [require('path').join(__dirname, 'open-frs.js')], { env: Object.assign({}, process.env, { FRS_DEBUG_PORT: String(PORT) }), encoding: 'utf8' }); console.log(r.stdout.trim());
  await sleep(14000);
  const j = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const page = j.find(t => t.type === 'page' && /frsim/.test(t.url)); if (!page) { console.log('no page'); return; }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r)); let id = 0;
  const call = (method, params) => new Promise(res => { const my = ++id, h = e => { const m = JSON.parse(e.data); if (m.id === my) { ws.removeEventListener('message', h); res(m.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: my, method, params })); });
  const read = async () => (await call('Runtime.evaluate', { expression: "JSON.stringify({badge:(document.getElementById('nix-mods-badge')||{}).textContent||null,chunks:Object.keys((window.__nixMods||{chunks:{}}).chunks).length,sw:(navigator.serviceWorker&&navigator.serviceWorker.controller)?'controlled':'none'})", returnByValue: true })).result.value;
  console.log('FIRST LOAD ', await read());
  await call('Page.reload', {}); await sleep(14000); console.log('AFTER RELOAD', await read());
  await call('Page.reload', {}); await sleep(14000); console.log('RELOAD 2    ', await read());
  ws.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
