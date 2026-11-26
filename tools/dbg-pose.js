const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 40000 }); await sleep(1200);
    const gs = `[].slice.call(document.querySelectorAll('svg.touch-none g[transform]')).map(function(e,i){var b=e.getBoundingClientRect();return i+':'+e.getAttribute('transform')+' w'+Math.round(b.width)+' poly'+!!e.querySelector('polygon')})`;
    console.log(JSON.stringify(await s.ev(gs)).slice(0,900));
    const m = await s.markerPose(); console.log('pose', JSON.stringify(m));
    const mouse = (t, x, y, b) => s.send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: b });
    for (const xm of [1, 2, 3, 5, 8, 12]) { const x = m.field.x + m.field.w * xm / 16.54, y = m.field.y + m.field.h * 4 / 8.07; await mouse('mouseMoved', x, y, 0); await mouse('mousePressed', x, y, 1); await sleep(150); await mouse('mouseReleased', x, y, 0); await sleep(200); const p = await s.markerPose(); console.log('click xm', xm, '->', p.xm.toFixed(2), p.ym.toFixed(2)); }
    await s.shot('shots/dbg-pose.png');
    await s.down('l'); await sleep(600); await s.up('l'); console.log('after L', (await s.markerPose()).deg);
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
