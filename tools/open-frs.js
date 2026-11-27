'use strict';
// One-click launcher: opens the FRS sim in Edge with the mods extension loaded (profile kept in %LOCALAPPDATA%\FRS-Mods-Profile), then exits.
//   node tools/open-frs.js
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const BROWSERS = [process.env.BROWSER_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].filter(Boolean);
const exe = BROWSERS.find(b => fs.existsSync(b)), EXT = path.resolve(__dirname, '..', 'mods', 'extension');
if (!exe) { console.error('Microsoft Edge not found (current Chrome blocks loading extensions from the command line).'); process.exit(1); }
if (!fs.existsSync(path.join(EXT, 'manifest.json'))) { console.error('mods/extension is missing: run  node tools/build-diff-extension.js  first.'); process.exit(1); }
const prof = path.join(process.env.LOCALAPPDATA || require('os').tmpdir(), 'FRS-Mods-Profile'); fs.mkdirSync(prof, { recursive: true });
const ch = spawn(exe, ['--user-data-dir=' + prof, '--no-first-run', '--no-default-browser-check', '--disable-features=DisableLoadExtensionCommandLineSwitch', '--load-extension=' + EXT, '--disable-extensions-except=' + EXT, 'https://rebuilt.frsim.com/'], { stdio: 'ignore', detached: true });
ch.unref(); console.log('FRS opened in Edge with the mods extension (profile ' + prof + ')');
