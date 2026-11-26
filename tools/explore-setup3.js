'use strict';
// Calibrate the start-spot map: where is the field rectangle, which element is the marker, how does its angle read, and does holding J / L
// turn it with the mouse held and with it released?   node tools/explore-setup3.js
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAGE = `(function(){
  var v = document.querySelector('svg.touch-none'); if (!v) return { err: 'no map' };
  var vb = v.getBoundingClientRect(), rects = [].slice.call(v.querySelectorAll('rect')).map(function(e){ var b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, area: b.width * b.height, ratio: b.width / b.height }; });
  var field = rects.filter(function(r){ return r.ratio > 1.9 && r.ratio < 2.2; }).sort(function(a, b){ return b.area - a.area; })[0] || null;
  var els = [].slice.call(v.querySelectorAll('*')).map(function(e, i){
    var b = e.getBoundingClientRect(), chain = [], n = e; while (n && n !== v) { var t = n.getAttribute && n.getAttribute('transform'); if (t) chain.push(t); n = n.parentNode; }
    return { i: i, tag: e.tagName, x: b.x, y: b.y, w: b.width, h: b.height, tf: getComputedStyle(e).transform, attr: chain.join(' | '), d: (e.getAttribute('d') || '').slice(0, 40) };
  }).filter(function(m){ return m.w > 6 && m.w < 90 && m.h > 6 && m.h < 90; });
  return { svg: { x: vb.x, y: vb.y, w: vb.width, h: vb.height }, field: field, els: els };
})()`;
const moved = (a, b) => a.els.map(e => { const o = b.els.find(x => x.i === e.i); return o && (Math.abs(o.x - e.x) > 3 || Math.abs(o.y - e.y) > 3 || o.attr !== e.attr || o.tf !== e.tf) ? { i: e.i, tag: e.tag, from: [Math.round(e.x), Math.round(e.y)], to: [Math.round(o.x), Math.round(o.y)], w: Math.round(o.w), h: Math.round(o.h), tf: o.tf, attr: o.attr } : null; }).filter(Boolean);
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 40000 }); await sleep(1500);
    const a = await s.ev(PAGE); if (!a.field) throw new Error('no field rect'); console.log('field rect (page px):', JSON.stringify({ x: Math.round(a.field.x), y: Math.round(a.field.y), w: Math.round(a.field.w), h: Math.round(a.field.h) }));
    const F = a.field, mouse = (type, x, y, b) => s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: b });
    const px = (xm, ym) => [F.x + F.w * xm / 16.54, F.y + F.h * ym / 8.07];            // field metres (from the blue wall, from the top edge) -> page pixels
    const [x1, y1] = px(2.0, 4.0);
    await mouse('mouseMoved', x1, y1, 0); await mouse('mousePressed', x1, y1, 1); await sleep(200);
    const b = await s.ev(PAGE); console.log('press at field (2.0 m, 4.0 m) moved:', JSON.stringify(moved(a, b)).slice(0, 700));
    await s.down('j'); await sleep(600); await s.up('j'); const c = await s.ev(PAGE); console.log('J 0.6 s, mouse HELD changed:', JSON.stringify(moved(b, c)).slice(0, 700));
    await mouse('mouseReleased', x1, y1, 0); await sleep(300);
    await s.down('l'); await sleep(600); await s.up('l'); const d = await s.ev(PAGE); console.log('L 0.6 s, mouse RELEASED changed:', JSON.stringify(moved(c, d)).slice(0, 700));
    await s.shot('shots/setup-calibrated.png');
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
