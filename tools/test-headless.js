'use strict';
// Headless + CCTV check:   node tools/test-headless.js [instances=3]
//  1. no instance owns a top-level window (so nothing can reach the taskbar),
//  2. which GPU path the headless browsers use, and that matches start and run,
//  3. the CCTV stream follows the viewer's focus: frames flow only while a viewer reports "active", and stop when it does not.
const http = require('http'), { spawnSync } = require('child_process');
const { createFleet } = require('./fleet');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const windows = () => {
  const r = spawnSync('powershell', ['-NoProfile', '-Command', `$p = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -match 'rebuilt-' }; $w = @($p | ForEach-Object { (Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue).MainWindowHandle } | Where-Object { $_ -and $_ -ne 0 }); "$($p.Count) $($w.Count)"`], { encoding: 'utf8' });
  const [procs, wins] = r.stdout.trim().split(/\s+/).map(Number); return { procs, wins };
};
(async () => {
  const N = +(process.argv[2] || 3), PORT = 8799;
  const fleet = await createFleet({ n: N, k: 6, cctv: PORT, log: m => console.log('  ' + m) });
  try {
    const ok = await Promise.all(fleet.slots.map(sl => sl.s.toMatch({ timeoutMs: 90000 }).then(r => r.ok)));
    console.log('matches started headless:', ok.filter(Boolean).length + '/' + N);
    const w = windows(); console.log(`chrome processes of the fleet: ${w.procs}; top-level windows (taskbar candidates): ${w.wins}  ${w.wins === 0 ? 'OK' : 'PROBLEM'}`);
    console.log('renderer:', await fleet.slots[0].s.ev(`(function(){var g=document.createElement('canvas').getContext('webgl2');if(!g)return 'no webgl2';var e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'(hidden)';})()`));
    await Promise.all(fleet.slots.map(sl => sl.s.setK(6)));
    // CCTV: act as a viewer. Beat "active" -> frames must flow; stop beating -> they must stop.
    let frames = 0, infos = 0; const req = http.get({ host: '127.0.0.1', port: PORT, path: '/events' }, res => { res.on('data', d => { const t = d.toString(); frames += (t.match(/event: frame/g) || []).length; infos += (t.match(/event: info/g) || []).length; }); });
    const beat = active => new Promise(r => { const q = http.request({ host: '127.0.0.1', port: PORT, path: '/beat?id=t1&active=' + active, method: 'POST' }, rs => { rs.resume(); r(); }); q.on('error', r); q.end(); });
    const phase = async (label, active, ms) => { const f0 = frames, i0 = infos, t0 = Date.now(); while (Date.now() - t0 < ms) { await beat(active); await sleep(1000); } console.log(`viewer ${label}: ${frames - f0} frames, ${infos - i0} info updates in ${ms / 1000}s (server says streaming=${fleet.cam.isActive()})`); };
    await phase('focused', 1, 6000);
    await phase('NOT focused', 0, 8000);
    await phase('focused again', 1, 4000);
    req.destroy();
  } finally { fleet.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
