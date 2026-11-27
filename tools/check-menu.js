'use strict';
// Launches FRS with the extension (debug port), checks the badge and the retry button, opens the popup (mod menu), flips a switch and checks the page sees it.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const PORT = 9366, sleep = ms => new Promise(r => setTimeout(r, ms));
async function cdp(wsUrl) { const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r)); let id = 0;
  const call = (method, params) => new Promise(res => { const my = ++id, h = e => { const m = JSON.parse(e.data); if (m.id === my) { ws.removeEventListener('message', h); res(m.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: my, method, params })); });
  return { call, ev: async x => (await call('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result.value, close: () => ws.close() }; }
(async () => {
  const r = spawnSync('node', [path.join(__dirname, 'open-frs.js')], { env: Object.assign({}, process.env, { FRS_DEBUG_PORT: String(PORT) }), encoding: 'utf8' }); const out = r.stdout.trim(); console.log(out);
  const prof = /profile (.+?)\)?$/.exec(out)[1].replace(/\)$/, ''); await sleep(14000);
  let targets = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); const page = targets.find(t => t.type === 'page' && /frsim/.test(t.url));
  const P = await cdp(page.webSocketDebuggerUrl);
  console.log('PAGE   ', await P.ev("JSON.stringify({badge:(document.getElementById('nix-mods-badge')||{}).textContent,retry:(document.getElementById('nix-mods-retry')||{}).textContent,settings:document.documentElement.getAttribute('data-nix-settings'),status:(document.documentElement.getAttribute('data-nix-status')||'').slice(0,60)})"));
  const id = await P.ev("document.documentElement.getAttribute('data-nix-ext-id')"); console.log('EXT ID ', id);
  const nt = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?chrome-extension://' + id + '/popup.html', { method: 'PUT' })).json(); await sleep(2500);
  const U = await cdp(nt.webSocketDebuggerUrl);
  console.log('POPUP  ', await U.ev("JSON.stringify({status:document.getElementById('status').textContent,master:document.getElementById('master').checked,phoenix:document.getElementById('phoenix').checked,bruiser:document.getElementById('bruiser').checked,badge:document.getElementById('badge').checked})"));
  await U.ev("(function(){var c=document.getElementById('phoenix');c.checked=false;c.dispatchEvent(new Event('change'));return 1})()"); await sleep(1500);
  console.log('PAGE after switching Phoenix off:', await P.ev("document.documentElement.getAttribute('data-nix-settings')"));
  U.close(); P.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
