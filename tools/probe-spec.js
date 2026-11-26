'use strict';
// Capture what the main thread sends the physics worker (the resolved robot spec) for the custom robot and print the interesting parts.   node tools/probe-spec.js [robotText=NIX]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CAP = `(function(){ if (typeof WorkerGlobalScope === 'undefined' || !(self instanceof WorkerGlobalScope)) return; self.__msgs = []; self.addEventListener('message', function(e){ if (self.__msgs.length < 8) self.__msgs.push(e.data); }, true); })();`;
const WANT = process.argv[2] || 'NIX';
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE, CAP].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(1200);
    const pick = () => s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /10989/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); all[0].scrollIntoView({block:'center'}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    await pick(); await sleep(500); const c = await pick(); if (c) await s.realClick(c.x, c.y); await sleep(800);
    const d = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`); if (d) await s.realClick(d.x, d.y);
    await sleep(800); await s.toMatch({ timeoutMs: 90000 }); await sleep(3000);
    const out = await s.workerEval(`(function(){ var m = self.__msgs||[]; var res = m.map(function(x,i){ var k = x && typeof x === 'object' ? Object.keys(x).slice(0,12) : typeof x; return i + ': ' + JSON.stringify(k); }); return JSON.stringify(res); })()`); console.log('worker received messages (keys):', out[0] && out[0].value);
    const spec = await s.workerEval(`(function(){ function find(o, d){ if(!o||typeof o!=='object'||d>5) return null; if(o.number===10989 && o.shooter) return o; for (var k in o){ var r=find(o[k], d+1); if(r) return r; } return null; } var m=self.__msgs||[]; for (var i=0;i<m.length;i++){ var r=find(m[i],0); if(r){ return JSON.stringify({ i:i, keys:Object.keys(r), spread:r.shooter.spread, minOmega:r.shooter.minOmega, fireRate:r.shooter.fireRate, driveFeel:r.drive.feel, pushShare:r.drive.pushShare, wheelMu:r.drive.wheelMu, maxSpeed:r.drive.maxSpeed, mass:r.mass && Object.keys(r.mass).length ? Object.fromEntries(Object.entries(r.mass).map(function(e){return [e[0], e[1] && e[1].mass];})) : r.mass, hopperCap:r.hopper && r.hopper.capacity, brain:r.brain && r.brain.kind }); } } return 'spec not found'; })()`);
    console.log('resolved spec:', (spec[0] && spec[0].value || '').slice(0, 2600));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
