'use strict';
/*
 * Demonstration recorder: opens ONE normal window, shows the instructions on screen, and records you playing.
 *   FRC_VISIBLE=1 node tools/demo.js [--tag demo1] [--matches 3]
 * Per match it records (to results/demos/<tag>/): every key you press and release (and any gamepad axes) with timestamps, the HUD (phase, clock,
 * alliance score) twice a second, a small screenshot once a second, and the "Your score" summary at the end. Nothing is submitted anywhere.
 * Before each match the script sets the start spot on the Single Player map (y + heading), then waits for you to click "I'm ready".
 */
const fs = require('fs'), path = require('path');
const { launch } = require('./rebuilt-session'), STATE = require('./state-hook');
const HUB = [-4.24, 0];   // blue hub centre, field-centred metres
const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TAG = arg('tag', 'demo1'), MATCHES = +arg('matches', 3);
const DIR = path.join(__dirname, '..', 'results', 'demos', TAG), FR = path.join(DIR, 'frames'); fs.mkdirSync(FR, { recursive: true });
// start spots: the default one first, then two others (x is fixed by the game; y in metres from the top of the map, heading = the map's marker angle)
const POSES = [null, { xm: 3.5, ym: 6.0, deg: -45 }, { xm: 3.5, ym: 2.0, deg: -135 }];

const OVERLAY = (title, lines, button) => `(function(){
  var id='__demo'; var o=document.getElementById(id); if(!o){ o=document.createElement('div'); o.id=id; document.documentElement.appendChild(o); }
  o.style.cssText='position:fixed;right:12px;top:70px;z-index:2147483647;width:330px;background:rgba(15,18,24,.94);color:#f2f4f7;border:1px solid #fbbf24;border-radius:10px;padding:12px 14px;font:13px/1.45 system-ui,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5)';
  o.innerHTML='<div style="font-weight:700;font-size:15px;color:#fbbf24;margin-bottom:6px">'+${JSON.stringify(title)}+'</div>'+${JSON.stringify(lines.map(l => '<div style="margin:3px 0">' + l + '</div>').join(''))}+${JSON.stringify(button ? '<button id="__demo_go" style="margin-top:10px;width:100%;padding:9px;border:0;border-radius:7px;background:#fbbf24;color:#111;font-weight:700;font-size:14px;cursor:pointer">' + button + '</button>' : '')};
  window.__demoGo=false; var b=document.getElementById('__demo_go'); if(b) b.onclick=function(){ window.__demoGo=true; o.style.display='none'; };
})()`;
const HIDE = `(function(){var o=document.getElementById('__demo'); if(o) o.style.display='none';})()`;
const RECORDER = `(function(){ if(window.__recOn) return; window.__recOn=true; window.__rec=[];
  var p=function(t,e){ window.__rec.push({t:Date.now(),ev:t,code:e.code,key:e.key}); };
  addEventListener('keydown',function(e){ if(!e.repeat) p('down',e); },true); addEventListener('keyup',function(e){ p('up',e); },true);
  setInterval(function(){ var g=(navigator.getGamepads&&navigator.getGamepads())||[]; for(var i=0;i<g.length;i++){ var d=g[i]; if(d&&d.connected) window.__rec.push({t:Date.now(),ev:'pad',axes:d.axes.map(function(a){return +a.toFixed(2);}),btn:d.buttons.map(function(b){return b.pressed?1:0;}).join('')}); } },100);
})()`;
const DRAIN = `(function(){ var r=window.__rec||[]; window.__rec=[]; return r; })()`;

(async () => {
  const s = await launch({ size: '1280,800', hook: STATE });
  console.log('window open. Output: ' + DIR);
  try {
    for (let m = +arg('first', 1) - 1; m < MATCHES; m++) {
      const pose = POSES[m % POSES.length], name = 'm' + (m + 1), logf = path.join(DIR, name + '.jsonl'); fs.writeFileSync(logf, '');
      await s.goHome(); await s.toMatch({ stopAt: 'setup', timeoutMs: 60000 }); await sleep(1500);
      let got = 'default start'; if (pose) { const r = await s.setStartPose(pose); got = `start y ${r.ym} m, heading ${r.deg} deg`; }
      await s.ev(RECORDER);
      await s.ev(OVERLAY(`Match ${m + 1} of ${MATCHES}`, [
        'Play the way you normally would. It does <b>not</b> need to be your best.',
        'Keys: <b>W A S D</b> move, <b>J K</b> turn, <b>Shift</b> intake, <b>Space</b> shoot.',
        'Intake fuel, bring it into <b>your own zone</b>, then shoot. Shots from outside the zone are sent back.',
        'Start spot for this match: <b>' + got + '</b> (already set; do not touch the map or any settings).',
        'Click the button below; the match starts by itself. Play it to the end, do not leave early.',
      ], "I'm ready: start the match"));
      while (!(await s.ev('window.__demoGo === true'))) await sleep(300);
      await s.toMatch({ timeoutMs: 90000 }); await s.ev(HIDE);
      console.log(`match ${m + 1}: started (${got})`);
      let lastShot = 0;
      for (;;) {
        const scr = await s.screen(); const h = await s.hud(), t = Date.now();
        const rec = await s.ev(DRAIN).catch(() => []);
        const out = rec.map(x => JSON.stringify(x)); if (h) out.push(JSON.stringify({ t, hud: h }));
        const st = await s.getState().catch(() => null);                      // training-only state: robot, hopper, hubs, score and the fuel (fuel positions every 2nd sample)
        if (st) { const f = st.fuel, near = r => { let c = 0; for (let i = 0; i < f.length; i += 3) if (Math.hypot(f[i] - HUB[0], f[i + 2] - HUB[1]) < r && f[i + 1] < 0.5) c++; return c; }; st.n2 = (st.n2 || 0); out.push(JSON.stringify({ t, st: { el: st.elapsed, phase: st.phase, pos: st.pos, quat: st.quat, vel: st.vel, hopper: st.hopper, gate: st.gate, hub: st.hubBlue, score: st.score.blue.total, drv: st.drv, pile15: near(1.5), pile3: near(3), pile5: near(5), fuel: (Math.round(t / 500) % 4 === 0) ? f : undefined } })); } if (out.length) fs.appendFileSync(logf, out.join('\n') + '\n');
        if (process.argv.includes('--shots') && t - lastShot > 1000 && scr === 'match') { lastShot = t; try { const r = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 40 }); fs.writeFileSync(path.join(FR, name + '_' + t + '.jpg'), Buffer.from(r.data, 'base64')); } catch (e) { } }
        if (scr === 'results') break;
        await sleep(500);
      }
      await sleep(1200); const sum = await s.summary(); fs.writeFileSync(path.join(DIR, name + '.summary.json'), JSON.stringify({ pose: pose || 'default', got, sum }, null, 1));
      console.log(`match ${m + 1}: done, your score ${sum && sum.you}`);
      await s.ev(OVERLAY(m + 1 < MATCHES ? `Match ${m + 1} done: your score ${sum && sum.you}` : 'All done: thank you!', [m + 1 < MATCHES ? 'The next match is set up in about 20 seconds. Take a breather; I will show the instructions again before it starts.' : 'You can close this window.'], null));
      await sleep(m + 1 < MATCHES ? 20000 : 3000);
    }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
