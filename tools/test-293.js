'use strict';
// Pick the custom robot in the patched game, start a match and drive: which robot is it, and how fast does it go?   node tools/test-custom.js [teamText=NIX]
const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WANT = process.argv[2] || 'BLAST', NUM = process.argv[3] || '10989';
(async () => {
  const s = await launch({ size: '1100,760', hook: [CLOCK, STATE, 'globalThis.__spkMarkers = true;'].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1200);
    await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^change$/i.test(x.innerText.trim());})[0]; b.click(); })()`); await sleep(6000);
    // find the NIX card (the smallest element mentioning 10989 and NIX), scroll it into view and press it with a real mouse click
    const pos = await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); if(!all.length) return null; all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var e=all[0]; e.scrollIntoView({block:'center'}); var r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:(e.innerText||'').replace(/\s+/g,' ')}; })()`);
    await sleep(500); const pos2 = pos && await s.ev(`(function(){ var all=[].slice.call(document.querySelectorAll('button,[role=button],a,div')).filter(function(e){ var t=e.innerText||''; return /${WANT}/.test(t) && /${NUM}/.test(t) && t.length < 140; }); all.sort(function(a,b){return (a.innerText||'').length-(b.innerText||'').length;}); var r=all[0].getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    const picked = pos2 ? (await s.realClick(pos2.x, pos2.y), 'real click at ' + Math.round(pos2.x) + ',' + Math.round(pos2.y) + ' on "' + pos.t + '"') : 'no card';
    console.log('pick:', picked); await sleep(800);
    console.log('spec panel:', (await s.ev('document.body.innerText')).replace(/\s+/g,' ').replace(/^.*?Spec /,'Spec ').slice(0,330));
    const drive = await s.ev(`(function(){ var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return /^drive /i.test((x.innerText||'').trim());})[0]; if(!b) return null; var r=b.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,t:b.innerText}; })()`);
    console.log('drive button:', drive && drive.t); if (drive) await s.realClick(drive.x, drive.y); await sleep(1200);
    await sleep(2500);
    const crop = async (name, x, y, w, h) => { const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 3 } }); require('fs').writeFileSync('shots/' + name + '.png', Buffer.from(r.data, 'base64')); };
    const r = await s.toMatch({ timeoutMs: 90000 }); console.log('match started:', r.ok);
    for (let i = 0; i < 60; i++) { const st = await s.getState(); if (st && st.phase === 'auto' && st.elapsed > 1.5) break; await sleep(200); }
    await sleep(1500); await crop('s293-a-start', 380, 250, 340, 240);
    await s.down('space'); for (let k = 0; k < 6; k++) { await sleep(700); const st = await s.getState(); console.log('SHOOT', k, await s.ev('JSON.stringify([globalThis.__spkStatus.yawDeg, globalThis.__spkStatus.ph])'), 'hop', st.hopper, 'blue', st.score && st.score.blue && st.score.blue.autoFuel); if (k === 1) await crop('s293-c-shoot', 300, 200, 480, 330); if (k === 4) await crop('s293-d-shoot2', 300, 200, 480, 330); } await s.up('space');
    await s.down('shift'); await s.down('s'); await sleep(1500); await crop('s293-b-intake', 300, 200, 480, 330); await s.up('s'); await s.up('shift');
    console.log('AIM', await s.ev("(function(){var R=globalThis.__spkR;var tp=null;R.root.traverse(function(o){if(!tp&&o.name==='part:turret')tp=o;});if(!tp)return 'no turret part';tp.updateMatrixWorld(true);var e=tp.matrixWorld.elements;var px=e[12],pz=e[14];var out=[];[-4.24,4.24].forEach(function(hx){var dx=hx-px,dz=0-pz,L=Math.hypot(dx,dz);var ax=(e[0]*dx+e[2]*dz)/L;out.push({hub:hx,dotPlusX:+ax.toFixed(2)});});return JSON.stringify({pos:[+px.toFixed(2),+pz.toFixed(2)],out:out});})()"));
    console.log('TIMING', await s.ev('JSON.stringify([globalThis.__spkStatus.loadMs, globalThis.__spkStatus.buildMs, globalThis.__spkStatus.firstBuildMs])'));
    console.log('NONPART', await s.ev("(function(){var R=globalThis.__spkR;if(!R)return 'no R';var out=[];R.parts[0].children.forEach(function(ch){if(R.parts.indexOf(ch)>=0)return;var n=0,mesh=0,vis=0,names=[];ch.traverse(function(o){n++;if(o.isMesh){mesh++;if(o.visible)vis++;if(o.name)names.push(o.name)}});out.push((ch.name||'?')+' '+ch.type+' objs '+n+' meshes '+mesh+' visible '+vis+' ['+names.slice(0,4).join(',')+']');});R.root.children.forEach(function(ch){if(ch===R.parts[0])return;out.push('ROOT '+(ch.name||'?')+' '+ch.type);});return out.join(' | ');})()"));
    console.log('MESHES', await s.ev("(function(){var R=globalThis.__spkR;var out=[];R.root.traverse(function(o){if(!o.isMesh||!o.geometry)return;var p=o.geometry.attributes&&o.geometry.attributes.position;var par=o.parent;var chain=[];while(par&&par!==R.root){chain.push(par.name||par.type);par=par.parent;}out.push((o.name||'?')+' v'+(p?p.count:0)+' <'+chain.slice(0,3).join('<')+'>'+(o.isInstancedMesh?' INST':''));});return out.filter(function(x){return !/bruiser/.test(x)}).slice(0,40).join(' | ');})()"));
    console.log('status', JSON.stringify(await s.ev('JSON.stringify(globalThis.__spkStatus)')));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
