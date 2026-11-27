'use strict';
// Opens a VISIBLE Edge/Chrome window with a throwaway profile and mods/extension loaded from the command line (works where the browser still allows --load-extension).
//   node tools/open-with-extension.js [--headless-check]   prints what the mods badge says after the site has loaded
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const BROWSERS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const EXT = path.resolve(__dirname, '..', 'mods', 'extension'), PORT = 9333, which = process.env.BROWSER_EXE || BROWSERS.find(b => fs.existsSync(b));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'nix-ext-profile-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ch = spawn(which, ['--user-data-dir=' + prof, '--remote-debugging-port=' + PORT, '--no-first-run', '--no-default-browser-check', '--disable-features=DisableLoadExtensionCommandLineSwitch,ExtensionManifestV2Unsupported', '--load-extension=' + EXT, '--disable-extensions-except=' + EXT, 'https://rebuilt.frsim.com/'], { stdio: 'ignore', detached: true });
  ch.unref(); console.log('launched', path.basename(which), 'profile', prof);
  let page = null; for (let i = 0; i < 40 && !page; i++) { await sleep(500); try { const j = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); page = j.find(t => t.type === 'page' && /frsim/.test(t.url)); } catch (e) { } }
  if (!page) { console.log('no page target found'); return; }
  await sleep(10000);
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const call = (method, params) => new Promise(res => { const my = ++id; const h = e => { const m = JSON.parse(e.data); if (m.id === my) { ws.removeEventListener('message', h); res(m.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: my, method, params })); });
  const r = await call('Runtime.evaluate', { expression: "JSON.stringify({badge:(document.getElementById('nix-mods-badge')||{}).textContent||null, mods:window.__nixMods||null})", returnByValue: true });
  console.log('RESULT', r && r.result && r.result.value); ws.close();
})().catch(e => console.error(e));
