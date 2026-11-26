'use strict';
// Builds an MV3 Chrome extension (mods/extension) that swaps the game's patched chunks and the NIX model data in via declarativeNetRequest.
//   node tools/build-extension.js   then chrome://extensions > Developer mode > Load unpacked > mods/extension
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'mods', 'extension');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'files'), { recursive: true });
const rules = []; let id = 1;
const add = (urlFilter, file) => rules.push({ id: id++, priority: 1, action: { type: 'redirect', redirect: { extensionPath: '/files/' + file } }, condition: { urlFilter, resourceTypes: ['script', 'xmlhttprequest', 'other'], requestDomains: ['rebuilt.frsim.com'] } });
const pd = path.join(root, 'mods', 'patched');
for (const f of fs.readdirSync(pd)) { fs.copyFileSync(path.join(pd, f), path.join(out, 'files', f)); add('||rebuilt.frsim.com/_next/static/chunks/' + f, f); }
for (const f of ['robot.json', 'robot.bin']) { fs.copyFileSync(path.join(root, 'mods', fs.existsSync(path.join(root, 'mods', 'preview-lite', f)) ? 'preview-lite' : 'preview', f), path.join(out, 'files', f)); add('||rebuilt.frsim.com/__nix/' + f, f); }
fs.copyFileSync(path.join(__dirname, 'nix-guard.js'), path.join(out, 'guard.js'));
fs.writeFileSync(path.join(out, 'rules.json'), JSON.stringify(rules, null, 1));
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({
  manifest_version: 3, name: 'NIX 10989 robot mod for REBUILT sim', version: '0.1.0',
  description: 'Adds team 10989 NIX (Phoenix) as a selectable robot by swapping the game chunks for patched copies. Built for ONE game build; does nothing useful if the site updates.',
  content_scripts: [{ matches: ['https://rebuilt.frsim.com/*'], js: ['guard.js'], run_at: 'document_start', world: 'MAIN', all_frames: false }], permissions: ['declarativeNetRequest'], host_permissions: ['https://rebuilt.frsim.com/*'],
  declarative_net_request: { rule_resources: [{ id: 'nix', enabled: true, path: 'rules.json' }] },
  web_accessible_resources: [{ resources: ['files/*'], matches: ['https://rebuilt.frsim.com/*'] }]
}, null, 1));
const b = JSON.parse(fs.readFileSync(path.join(root, 'cache', 'build.json'), 'utf8')).build;
fs.writeFileSync(path.join(out, 'README.txt'), `Built for game build ${b}.\nLoad unpacked in chrome://extensions. Do not submit scores with the modded robot.\nIf the site updates, rerun tools/fetch-live.js, tools/mod-build.js, then this script.\n`);
console.log('extension in', out, rules.length, 'rules, build', b.slice(0, 8));
