'use strict';
// The start-spot map: what is inside it, and does a drag (and holding J/L) move / turn the marker?   node tools/explore-setup2.js
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 40000 }); await sleep(1500);
    const svg = await s.ev(`(function(){var v=document.querySelector('svg.touch-none');var r=v.getBoundingClientRect();
      var kids=[...v.querySelectorAll('*')].map(function(e){var b=e.getBoundingClientRect();return {t:e.tagName,x:b.x,y:b.y,w:b.width,h:b.height,stroke:e.getAttribute('stroke')||'',fill:e.getAttribute('fill')||'',st:(e.getAttribute('style')||'').slice(0,50),cur:getComputedStyle(e).cursor,pe:getComputedStyle(e).pointerEvents}});
      var mk=kids.filter(function(k){return k.w>18&&k.w<48&&k.h>18&&k.h<48&&/white|#fff|var\(--ink|currentColor|rgb\(255/i.test(k.stroke+k.fill+k.st)});
      return {box:{x:r.x,y:r.y,w:r.width,h:r.height},viewBox:v.getAttribute('viewBox'),markers:mk,anyGrab:kids.filter(function(k){return /grab|move|pointer/.test(k.cur)}).slice(0,5)}})()`);
    console.log(JSON.stringify(svg).slice(0, 1500));
    const m = (svg.markers && svg.markers[0]) || { x: 607, y: 195, w: 30, h: 30 };
    const x0 = m.x + m.w / 2, y0 = m.y + m.h / 2, x1 = 520, y1 = 330;               // toward the blue wall, mid field
    const mouse = (type, x, y, b) => s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: b });
    await mouse('mouseMoved', x0, y0, 0); await mouse('mousePressed', x0, y0, 1);
    for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10, 1); await sleep(40); }
    await s.down('j'); await sleep(700); await s.up('j');                              // hold J while holding the marker
    await mouse('mouseReleased', x1, y1, 0); await sleep(500); await s.shot('shots/setup-after-drag-J.png');
    console.log('dragged marker from', Math.round(x0), Math.round(y0), 'to', x1, y1);
    await s.down('l'); await sleep(900); await s.up('l'); await sleep(400); await s.shot('shots/setup-after-L.png');   // L with the mouse released: does it still turn?
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
