'use strict';
// Builds mods/nix-mod.user.js (Tampermonkey) with the patched chunks and robot.json embedded.   node tools/build-userscript.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const chunks = {}; for (const f of fs.readdirSync(path.join(root, 'mods', 'patched'))) chunks[f] = fs.readFileSync(path.join(root, 'mods', 'patched', f), 'utf8');
const body = fs.readFileSync(path.join(__dirname, 'userscript-body.js'), 'utf8').replace('__CHUNKS__', () => JSON.stringify(chunks)).replace('__ROBOT_JSON__', () => JSON.stringify(fs.readFileSync(path.join(root, 'mods', 'preview', 'robot.json'), 'utf8')));
const head = `// ==UserScript==
// @name         NIX 10989 robot mod (REBUILT sim)
// @namespace    nix-mod
// @version      0.3
// @description  Adds team 10989 NIX as a robot. Patched game chunks are embedded; the model comes from node tools/mod-server.js. One game build only. Do not submit scores.
// @match        https://rebuilt.frsim.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      localhost
// ==/UserScript==
`;
fs.writeFileSync(path.join(root, 'mods', 'nix-mod.user.js'), head + body);
console.log('wrote mods/nix-mod.user.js', (fs.statSync(path.join(root, 'mods', 'nix-mod.user.js')).size / 1e6).toFixed(2), 'MB');
