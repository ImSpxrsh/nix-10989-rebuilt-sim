'use strict';
// Selects Bruiser on the setup screen and prints any TRENCH note the setup screen shows.
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' }); await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
  await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(6000);
  const pos = await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /Bruiser/.test(t) && /484/.test(t) && t.length < 140; }); all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); if(!all.length) return null; all[0].scrollIntoView({block:'center'}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await sleep(500); const p2 = pos && await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /Bruiser/.test(t) && /484/.test(t) && t.length < 140; }); all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  if (p2) await s.realClick(p2.x, p2.y); await sleep(900);
  const d = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  if (d) await s.realClick(d.x, d.y); await sleep(2500);
  const t = await s.ev('document.body.innerText'); const i = t.search(/TRENCH/i);
  console.log('SETUP TEXT:', t.replace(/\s+/g, ' ').slice(0, 260)); console.log('TRENCH NOTE:', i >= 0 ? t.slice(Math.max(0, i - 40), i + 200).replace(/\s+/g, ' ') : 'none');
  await s.shot('shots/trench-setup.png'); s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
