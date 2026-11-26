'use strict';
// Read-only look at the Single Player setup screen: where is the start-spot map and its marker?   node tools/explore-setup.js
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  try {
    await s.goHome(); const r0 = await s.toMatch({ stopAt: 'setup', timeoutMs: 40000 }); console.log('reached setup:', r0.ok); await sleep(1500);
    console.log('screen:', await s.screen());
    await s.shot('shots/setup-1.png');
    const info = await s.ev(`(function(){
      var lab=[...document.querySelectorAll('*')].find(function(e){return e.children.length===0&&/^starting spot$/i.test((e.textContent||'').trim())});
      var root=lab&&lab.closest('section,div'); var out={label:!!lab};
      var cands=[...document.querySelectorAll('svg,canvas,[draggable=true],[role=slider],[class*=field],[class*=map],[class*=spot],[class*=marker],[class*=start]')].map(function(e){var r=e.getBoundingClientRect();return {tag:e.tagName,cls:String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).slice(0,60),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}}).filter(function(c){return c.w>40&&c.h>40});
      out.cands=cands.filter(function(c){return !/tg-/.test(c.cls)}).slice(0,16); out.rootHtml=root?root.outerHTML.slice(0,1800):null; return out; })()`);
    console.log(JSON.stringify(info, null, 1));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
