'use strict';
// Builds the browser extension. It carries only our edits, never the game's own files.
//   node tools/build-diff-extension.js   (normally run through tools/build-all.js)
//
// How it works
//  1. mod-build.js writes patched copies of the game's chunks into mods/patched (used here only as the target).
//  2. For every patched chunk this script diffs original -> patched and keeps just the edits, each with enough surrounding
//     text to be found again. tools/ext-autopatch.js adds a "by shape" form of each edit (short minified names become
//     wildcards) so it still matches after the game is rebuilt and renamed.
//  3. The edits are bundled into guard.js. In the page, guard.js hooks the game's module loader (globalThis.TURBOPACK) and
//     patches each module as it registers. Rules published in dist/patches.json (RELEASE=1) replace the bundled ones
//     when they were built for the same extension version. Anything not found leaves the game unmodified.
//  Env: NO293=1 leaves SPIKE (293) out, EXT_VERSION sets the version, RELEASE=1 also writes dist/patches.json.
const fs = require('fs'), path = require('path'), vm = require('vm'), AP = require('./ext-autopatch');
const root = path.join(__dirname, '..');
const SRC = path.join(root, process.env.SRC_DIR || 'site-js-live'), PATCHED = path.join(root, 'mods', 'patched');
const OUT = path.join(root, 'mods', 'extension');
const K = 64, CTX0 = 40, MERGE = 120;

// edits between a and b: [{i, del, ins}] by resyncing on 64-character windows of a found in b
function diff(a, b) {
  const edits = []; let i = 0, j = 0;
  for (;;) {
    while (i < a.length && j < b.length && a.charCodeAt(i) === b.charCodeAt(j)) { i++; j++; }
    if (i >= a.length && j >= b.length) break;
    let done = false;
    for (let d = 0; d <= a.length - i && !done; d++) {
      const w = a.substr(i + d, K);
      if (w.length < K) { edits.push({ i, del: a.slice(i), ins: b.slice(j) }); i = a.length; j = b.length; done = true; break; }
      const k = b.indexOf(w, j);
      if (k >= 0) { edits.push({ i, del: a.slice(i, i + d), ins: b.slice(j, k) }); i += d; j = k; done = true; }
      if (d > 20000) throw new Error('diff: no resync within 20000 characters at ' + i);
    }
  }
  return edits;
}
// merge near edits, then give each edit unique context
function contexted(a, edits) {
  const merged = [];
  for (const e of edits) {
    const last = merged[merged.length - 1];
    if (last && e.i - (last.i + last.del.length) < MERGE) { const gap = a.slice(last.i + last.del.length, e.i); last.del += gap + e.del; last.ins += gap + e.ins; } else merged.push({ ...e });
  }
  return merged.map(e => {
    for (let c = CTX0; ; c += 40) {
      const f = a.slice(Math.max(0, e.i - c), e.i + e.del.length + c);
      const n = a.split(f).length - 1;
      if (n === 1) return { f, r: a.slice(Math.max(0, e.i - c), e.i) + e.ins + a.slice(e.i + e.del.length, e.i + e.del.length + c) };
      if (c > 4000) throw new Error('edit at ' + e.i + ' has no unique context');
    }
  });
}
function apply(t, edits) {
  const pos = edits.map(e => { const i = t.indexOf(e.f); if (i < 0 || t.indexOf(e.f, i + 1) >= 0) throw new Error('anchor not found exactly once'); return { i, e }; }).sort((x, y) => x.i - y.i);
  for (let k = 1; k < pos.length; k++) if (pos[k].i < pos[k - 1].i + pos[k - 1].e.f.length) throw new Error('overlapping edits');
  let out = '', at = 0; for (const p of pos) { out += t.slice(at, p.i) + p.e.r; at = p.i + p.e.f.length; } return out + t.slice(at);
}


fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'files'), { recursive: true });
const rules = []; let id = 1, total = 0;
const rule = (regex, file, types) => rules.push({ id: id++, priority: 1, action: { type: 'redirect', redirect: { extensionPath: '/files/' + file } }, condition: { regexFilter: regex, resourceTypes: types, requestDomains: ['rebuilt.frsim.com'] } });
// load a chunk the way the browser does and return its module functions' sources
const factories = text => { const box = { TURBOPACK: [] }; box.globalThis = box; vm.runInNewContext(text, box); const out = []; for (const c of box.TURBOPACK) for (const x of c) if (typeof x === 'function') out.push(x.toString()); return out; };
const VERSION = process.env.EXT_VERSION || '0.5.0', sets = [];
for (const f of fs.readdirSync(PATCHED)) {
  const a = fs.readFileSync(path.join(SRC, f), 'utf8'), b = fs.readFileSync(path.join(PATCHED, f), 'utf8');
  const edits = contexted(a, diff(a, b));
  if (apply(a, edits) !== b) throw new Error(f + ': applying the edits to the original does not give the patched file');
  const made = edits.map(e => AP.make(e.f, e.r, a));
  // the fuzzy form must find the same single spot in today's file and give the same replacement
  for (const e of made) { const re = new RegExp(e.rx, 'g'); const hits = [...a.matchAll(re)]; if (hits.length !== 1) { console.warn('  ' + f + ': an edit has no unique fuzzy form; it will only match exactly'); e.rx = ''; continue; } const rep = e.rt.replace(/\u0001(\d+)\u0001/g, (_, k) => hits[0][+k]); if (rep !== e.r) throw new Error(f + ': fuzzy replacement differs from the exact one'); }
  // run the browser path: patch each module function on its own, and compare with the patched file's functions
  const fa = factories(a), fb = factories(b), done = {};
  const got = fa.map(src => { const res = AP.applyAll(src, made, done); if (!res) return src; res.found.forEach(k => { done[k] = 1; }); return res.out; });
  if (Object.keys(done).length !== made.length) throw new Error(f + ': ' + (made.length - Object.keys(done).length) + ' edit(s) are not inside a single module');
  if (got.length !== fb.length || got.some((x, k) => x !== fb[k])) throw new Error(f + ': patching module by module does not give the patched file');
  sets.push({ label: f, edits: made });
  console.log(f.padEnd(24), edits.length + ' edits, verified module by module (exact and by shape)');
}
const build = JSON.parse(fs.readFileSync(path.join(root, 'cache', 'build.json'), 'utf8')).build;
const patches = { format: 1, ext: VERSION, build, sets };
fs.writeFileSync(path.join(OUT, 'patches.json'), JSON.stringify(patches));
if (process.env.RELEASE) { fs.mkdirSync(path.join(root, 'dist'), { recursive: true }); fs.writeFileSync(path.join(root, 'dist', 'patches.json'), JSON.stringify(patches)); console.log('wrote dist/patches.json (published patch rules)'); }
total = JSON.stringify(patches).length;
// model data (the team's CAD, full detail)
for (const f of ['robot.json', 'robot.bin']) { fs.copyFileSync(path.join(root, 'mods', 'preview', f), path.join(OUT, 'files', f)); rule('^https://rebuilt\\.frsim\\.com/__nix/' + f.replace(/\./g, '\\.') + '$', f, ['xmlhttprequest', 'other']); }
// Team 484 Bruiser's model data (mods/preview-484, built by tools/robot-build-484.js) is served as /__nix/robot-484.json|bin
for (const tm of process.env.NO293 ? ['484'] : ['484', '293']) for (const f of ['json', 'bin']) { const name = 'robot-' + tm + '.' + f; fs.copyFileSync(path.join(root, 'mods', 'preview-' + tm, 'robot.' + f), path.join(OUT, 'files', name)); rule('^https://rebuilt\\.frsim\\.com/__nix/' + name.replace(/\./g, '\\.') + '$', name, ['xmlhttprequest', 'other']); }
{ const eng = fs.readFileSync(path.join(__dirname, 'ext-autopatch.js'), 'utf8'), hook = fs.readFileSync(path.join(__dirname, 'ext-hook.js'), 'utf8'); fs.writeFileSync(path.join(OUT, 'guard.js'), 'var __nixBundled = ' + JSON.stringify(patches) + ';\n' + eng + '\n' + hook + '\nvar __nixWorkerSrc = ' + JSON.stringify(fs.readFileSync(path.join(__dirname, 'ext-worker-shim.js'), 'utf8') + '\n' + eng + '\n' + hook) +';\n' + fs.readFileSync(path.join(__dirname, 'nix-guard.js'), 'utf8')); }
for (const [from, to] of [['ext-bridge.js', 'bridge.js'], ['ext-popup.html', 'popup.html'], ['ext-popup.js', 'popup.js']]) fs.copyFileSync(path.join(__dirname, from), path.join(OUT, to));
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true }); for (const ff of fs.readdirSync(path.join(__dirname, 'fonts'))) fs.copyFileSync(path.join(__dirname, 'fonts', ff), path.join(OUT, 'fonts', ff));   // Inter, Space Grotesk, JetBrains Mono (OFL) for the mod menu
fs.writeFileSync(path.join(OUT, 'rules.json'), JSON.stringify(rules, null, 1));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
  manifest_version: 3, name: process.env.NO293 ? 'FRS Mods: Phoenix (10989) and Bruiser (484)' : 'FRS Mods: Phoenix (10989), Bruiser (484) and SPIKE (293)', version: VERSION,
  description: 'Adds team 10989 BLAST Robotics Phoenix as a selectable robot. Carries only edits, downloads the game files from the site and patches them in your browser. Patches the game as it loads and keeps working across small game updates.',
  content_scripts: [{ matches: ['https://rebuilt.frsim.com/*'], js: ['guard.js'], run_at: 'document_start', world: 'MAIN', all_frames: false }, { matches: ['https://rebuilt.frsim.com/*'], js: ['bridge.js'], run_at: 'document_start', all_frames: false }],
  action: { default_title: 'FRS Mods', default_popup: 'popup.html' },
  permissions: ['declarativeNetRequest', 'storage', 'scripting'], host_permissions: ['https://rebuilt.frsim.com/*'],
  declarative_net_request: { rule_resources: [{ id: 'nix', enabled: true, path: 'rules.json' }] },
  web_accessible_resources: [{ resources: ['files/*', 'fonts/*'], matches: ['https://rebuilt.frsim.com/*'] }]
}, null, 1));
fs.writeFileSync(path.join(OUT, 'README.txt'), `Built for game build ${build}.\nLoad unpacked in chrome://extensions. Do not submit scores with the modded robot.\nContains only edits to the game's files (no copy of them); the files are downloaded from the site and patched in the browser.\n`);
console.log('extension in', OUT, '|', rules.length, 'rules | patch rules', (total / 1024).toFixed(0), 'KB | build', build.slice(0, 8));
