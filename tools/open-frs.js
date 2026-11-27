'use strict';
// One-click launcher: opens the FRS sim in Edge with the mods extension loaded (profile kept in %LOCALAPPDATA%\FRS-Mods-Profile), then exits.
//   node tools/open-frs.js
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const BROWSERS = [process.env.BROWSER_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].filter(Boolean);
const exe = BROWSERS.find(b => fs.existsSync(b)), EXT = path.resolve(__dirname, '..', 'mods', 'extension');
if (!exe) { console.error('Microsoft Edge not found (current Chrome blocks loading extensions from the command line).'); process.exit(1); }
if (!fs.existsSync(path.join(EXT, 'manifest.json'))) { console.error('mods/extension is missing: run  node tools/build-diff-extension.js  first.'); process.exit(1); }
// a fresh profile every time: Edge disables a command-line extension that a saved profile has already seen (disable reason 'developer extension'), and a saved profile also keeps the site's service worker
const runs = path.join(process.env.LOCALAPPDATA || require('os').tmpdir(), 'FRS-Mods-Runs'); fs.mkdirSync(runs, { recursive: true });
try { for (const d of fs.readdirSync(runs)) { const p = path.join(runs, d); if (Date.now() - fs.statSync(p).mtimeMs > 24 * 3600e3) { try { fs.rmSync(p, { recursive: true, force: true }); } catch (e) { } } } } catch (e) { }
const prof = path.join(runs, 'run-' + Date.now()); fs.mkdirSync(prof, { recursive: true });
const dbg = process.env.FRS_DEBUG_PORT ? ['--remote-debugging-port=' + process.env.FRS_DEBUG_PORT] : [];
const ch = spawn(exe, [...dbg, '--user-data-dir=' + prof, '--no-first-run', '--no-default-browser-check', '--disable-features=DisableLoadExtensionCommandLineSwitch', '--load-extension=' + EXT, '--disable-extensions-except=' + EXT, '--disable-sync', '--start-maximized', '--hide-crash-restore-bubble', '--disable-features=msEdgeWelcomePage,msImplicitSignin,msEdgeSidebarV2,msUndersideButton,EdgeShoppingAssistantEnabled,msEdgeCopilotSidePane', ...(process.env.FRS_TABS ? ['https://rebuilt.frsim.com/'] : ['--app=https://rebuilt.frsim.com/'])], { stdio: 'ignore', detached: true });
ch.unref(); console.log('FRS opened in Edge with the mods extension (profile ' + prof + ')');
