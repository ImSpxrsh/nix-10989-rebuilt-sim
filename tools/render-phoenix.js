'use strict';
// Renders the website's turntable frames from the subsystem-split CAD: transparent WebP, written to the binder repo.
//   RENDERSPLIT=1 node tools/robot-build.js "" mods/render-split   (once)   then   node tools/render-phoenix.js [outDir] [only]
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { launch } = require('./rebuilt-session');
const OUT = path.resolve(process.argv[2] || 'C:/coding-project/10989-binder/assets/render'), ONLY = process.argv[3] || '';
fs.mkdirSync(OUT, { recursive: true });
const VIEWS = {
  hero:   { names: ['.*'], n: 36, w: 1500, h: 950, elev: 20, margin: 0.86, start: -35 },
  drive:  { names: ['drive', 'body', 'swerve[1-4]'], n: 12, w: 1200, h: 800, elev: 24, margin: 0.86, start: -35 },
  swerve: { names: ['swerve1'], n: 12, w: 1000, h: 800, elev: 20, margin: 0.86, start: -35 },
  intake: { names: ['intake', 'intake_arm', 'intake_glass'], n: 12, w: 1200, h: 800, elev: 22, margin: 0.86, start: -35 },
  hopper: { names: ['hopper', 'hopper_glass', 'hopper_slide_glass'], n: 12, w: 1200, h: 800, elev: 24, margin: 0.86, start: -35 },
  shooter:{ names: ['shooter'], n: 12, w: 1200, h: 800, elev: 22, margin: 0.86, start: -35 },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'preview-server.js'), '8805', path.resolve(__dirname, '..', 'mods', 'render-split')], { stdio: 'ignore' }); await sleep(1200);
  const s = await launch({ size: '1600,1000', cache: false });
  try {
    await s.send('Page.navigate', { url: 'http://localhost:8805/' });
    for (let i = 0; i < 120 && !(await s.ev('!!window.__ready').catch(() => false)); i++) await sleep(500);
    console.log('groups:', await s.ev('JSON.stringify(window.__groups)'));
    for (const [name, v] of Object.entries(VIEWS)) {
      if (ONLY && ONLY !== name) continue;
      for (let k = 0; k < v.n; k++) {
        const angle = v.start + (360 / v.n) * k;
        const r = await s.ev(`setView(${JSON.stringify({ names: v.names, angle, elev: v.elev, w: v.w, h: v.h, margin: v.margin })})`); if (r !== 'ok') { console.log(name, r); break; }
        await sleep(120);
        const url = await s.ev("snap('image/webp', 0.86)"); fs.writeFileSync(path.join(OUT, `${name}-${String(k).padStart(2, '0')}.webp`), Buffer.from(url.split(',')[1], 'base64'));
      }
      console.log('rendered', name, v.n);
    }
  } finally { s.close(); srv.kill(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
