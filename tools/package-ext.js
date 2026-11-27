'use strict';
// Pack mods/extension into mods/nix-extension.zip (for "Load unpacked") and mods/extension.crx (signed with mods/extension.pem). Windows + Edge.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const mods = path.join(__dirname, '..', 'mods'), ext = path.join(mods, 'extension'), zip = path.join(mods, 'nix-extension.zip'), crx = path.join(mods, 'extension.crx'), pem = path.join(mods, 'extension.pem');
const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map(v => process.env[v] && path.join(process.env[v], 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(p => p && fs.existsSync(p));
execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${ext}\*' -DestinationPath '${zip}' -Force`], { stdio: 'inherit' });
fs.rmSync(crx, { force: true });
if (!edge || !fs.existsSync(pem)) console.warn('skipped the .crx: ' + (!edge ? 'Edge not found' : 'no mods/extension.pem'));
else execFileSync(edge, ['--pack-extension=' + ext, '--pack-extension-key=' + pem, '--no-message-box', '--user-data-dir=' + path.join(os.tmpdir(), 'nix-pack-profile')], { stdio: 'inherit' });
for (const f of [zip, crx]) if (fs.existsSync(f)) console.log(path.basename(f).padEnd(18), (fs.statSync(f).size / 1e6).toFixed(1) + ' MB');
