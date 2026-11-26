'use strict';
/*
 * The fleet: N parallel browser sessions that each play whole matches back to back, fast.
 *
 *   const fleet = await createFleet({ n: 8, k: 4 });
 *   const results = await fleet.evaluate(programs);     // programs: [{ sched: [[t0, t1, ['w','shift']], ...] }, ...]  -> [{ ok, you, auto, teleop, fed, tower, accuracy, fouls, allianceTotal }]
 *   await fleet.close();
 *
 * Each program is run by the in-page agent on the game's own clock (the page and the game's worker run k times faster). The agent is armed
 * as soon as the match screen appears and takes the first frame that reads "Auto" as game time zero, so every episode starts on the same
 * tick. The reward is the BOT's own score from the post-match summary ("Your score"), not the alliance total (the in-game human player adds
 * a few points of its own). A session whose browser dies is relaunched; an episode that fails is retried once, then reported ok:false.
 */
const { launch } = require('./rebuilt-session'), HOOK = require('./clock-hook'), AGENT = require('./agent-page'), DRAW = require('./draw-hook'), { startCctv } = require('./cctv');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Instances are HEADLESS by default (no windows ever appear on screen). FRC_HEADED=1 shows real windows. cctv: a port number turns on the
// CCTV dashboard (live feeds that stream only while its browser tab is focused).
// noDraw: skip every WebGL draw call during episodes (blind programs: no GPU work at all); settable later as fleet.noDraw.
async function createFleet({ n = 8, k = 4, size = '480,320', cctv = 0, noDraw = false, log = () => { } } = {}) {
  const fleetState = { noDraw };
  await require('./asset-cache').checkNow(log).catch(e => log('cache check skipped: ' + String(e.message).slice(0, 60))); // records the live build, or drops stale files if it changed
  const headed = !!process.env.FRC_HEADED;
  const slots = Array.from({ length: n }, (_, i) => ({ i, s: null, stats: { episodes: 0, lastYou: null, best: null } }));
  const cam = cctv ? startCctv(() => slots, { port: cctv, log }) : null;
  const spawn = async slot => {
    try { slot.s && slot.s.close(); } catch (e) { }
    slot.s = await launch({ headed, hook: HOOK + ';' + AGENT + ';' + DRAW, size, flags: headed ? ['--window-position=' + (10 + slot.i * 40) + ',' + (10 + slot.i * 30)] : [] });
    await slot.s.goHome(); if (cam) cam.attach(slot);
  };
  await Promise.all(slots.map(spawn));

  async function playOnce(slot, program, kk) {
    const s = slot.s;
    const r = await s.toMatch({ timeoutMs: 90000, onMatchScreen: async () => { await s.ev(`__ag.stop && __ag.stop(); __ag.schedule(${JSON.stringify(program.sched)}); __ag.arm(); window.__draw && (window.__draw.skip = ${!!fleetState.noDraw}); true`); await s.setK(kk); } });
    if (!r.ok) throw new Error('could not start a match');
    // the match is over when the results screen is up (a brief HUD gap between phases must not count); the real-time limit is generous
    const t0 = Date.now(), limit = (170 / kk) * 1000 * 1.8 + 30000; let done = false;
    while (Date.now() - t0 < limit) { const sc = await s.screen().catch(() => 'match'); if (sc === 'results') { done = true; break; } await sleep(100); }
    if (!done) throw new Error('match did not finish in time');
    await s.ev('__ag.stop(); true').catch(() => { });
    let sum = null; for (let i = 0; i < 40 && !sum; i++) { sum = await s.summary().catch(() => null); if (sum && sum.you == null) sum = null; if (!sum) await sleep(250); }
    await s.setK(1).catch(() => { }); await s.ev('window.__draw && (window.__draw.skip = false); true').catch(() => { });
    if (!sum) throw new Error('no summary screen');
    const st = slot.stats; st.episodes++; st.lastYou = sum.you; st.best = st.best == null ? sum.you : Math.max(st.best, sum.you);
    return Object.assign({ ok: true, realS: (Date.now() - t0) / 1000 }, sum);
  }
  async function playWithRetry(slot, program, kk) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await playOnce(slot, program, kk); }
      catch (e) { log(`slot ${slot.i}: ${String(e.message).slice(0, 80)} (attempt ${attempt + 1})`); try { await spawn(slot); } catch (e2) { log(`slot ${slot.i}: relaunch failed: ${String(e2.message).slice(0, 60)}`); } }
    }
    return { ok: false };
  }
  // run all programs, N at a time, each slot taking the next program when it is free
  async function evaluate(programs, kk = k) {
    const out = new Array(programs.length); let next = 0;
    await Promise.all(slots.map(async slot => { while (next < programs.length) { const j = next++; out[j] = await playWithRetry(slot, programs[j], kk); } }));
    return out;
  }
  return { slots, evaluate, k, cam, state: fleetState, close: () => { slots.forEach(sl => { try { sl.s.close(); } catch (e) { } }); cam && cam.close(); } };
}
module.exports = { createFleet };
