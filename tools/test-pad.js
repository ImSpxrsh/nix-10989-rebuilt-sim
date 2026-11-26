'use strict';
// Does the game take a (fake) gamepad, and which stick / button does what?   node tools/test-pad.js   (real time; screenshots in shots/)
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook'), AGENT = require('./agent-page');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ headed: true, hook: HOOK + ';' + AGENT, size: '640,480' });
  try {
    await s.goHome(); const r = await s.toMatch({ timeoutMs: 90000 }); console.log('match started', r.ok);
    await sleep(600);
    const snap = async n => { await s.shot('shots/pad-' + n + '.png'); const h = await s.hud(); console.log(n.padEnd(22), h && (h.phase + ' ' + h.timer + ' blue ' + h.blue)); };
    await snap('0-start');
    const tests = [['1-left-stick-up', [0, -1, 0, 0, []], 1500], ['2-left-stick-right', [1, 0, 0, 0, []], 1200], ['3-right-stick-right', [0, 0, 1, 0, []], 1000], ['4-right-stick-left', [0, 0, -1, 0, []], 1000], ['5-RT-button7', [0, 0, 0, 0, [7]], 1500], ['6-LT-button6', [0, 0, 0, 0, [6]], 1500], ['7-A-button0', [0, 0, 0, 0, [0]], 1200], ['8-RB-button5', [0, 0, 0, 0, [5]], 1200]];
    for (const [name, args, ms] of tests) { await s.ev(`__ag.setPad(${args[0]},${args[1]},${args[2]},${args[3]},${JSON.stringify(args[4])}); true`); await sleep(ms); await s.ev('__ag.setPad(0,0,0,0,[]); true'); await sleep(200); await snap(name); }
  } finally { await s.ev('__ag.padOff && __ag.padOff(); true').catch(() => { }); s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
