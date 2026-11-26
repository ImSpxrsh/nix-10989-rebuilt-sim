'use strict';
// Opens ONE visible game window with the custom robot (10989 NIX) already chosen, and leaves it open for you to play.   FRC_VISIBLE=1 node tools/frsim-preview.js
// It stays alive until you close the window. Nothing is submitted anywhere.
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WANT = process.env.PREVIEW_ROBOT || 'NIX';
(async () => {
  const s = await launch({ size: '1280,800' });
  await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
  await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; if(b) b.click(); })()`); await sleep(1200);
  const pick = () => s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /10989/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); all[0].scrollIntoView({block:'center'}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await pick(); await sleep(500); const c = await pick(); if (c) await s.realClick(c.x, c.y); await sleep(900);
  const d = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:b.innerText}; })()`);
  if (d) await s.realClick(d.x, d.y); await sleep(1000);
  console.log('ready: ' + (await s.ev('document.body.innerText.slice(0,120)')).replace(/\s+/g, ' '));
  for (;;) { await sleep(3000); try { await s.ev('1'); } catch (e) { break; } }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
