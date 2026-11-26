'use strict';
/*
 * The in-page agent: runs INSIDE the game page, so it acts on the game's own clock (the page's performance.now is the hooked, scaled
 * one) and needs no round trip per decision. At 16x speed that matters: a round trip over the DevTools protocol takes longer than a
 * whole decision interval.
 *
 *   __ag.setKeys(['w','shift'])            hold exactly this set of keys (synthetic key events on the canvas; they bubble to document/window)
 *   __ag.schedule([[t0, t1, [keys]], ...]) hold keys between game seconds t0 and t1 (counted from __ag.start())
 *   __ag.start(), __ag.stop()
 * Later: __ag.policy = fn(features, t) -> keys, with the frame-grab and vision features below. No game state is read here, only pixels.
 */
module.exports = `(function(){
  if (window.__ag) return;
  var CODES = { w: ['w','KeyW',87], a: ['a','KeyA',65], s: ['s','KeyS',83], d: ['d','KeyD',68], j: ['j','KeyJ',74], k: ['k','KeyK',75], l: ['l','KeyL',76], shift: ['Shift','ShiftLeft',16], space: [' ','Space',32] };
  var held = {}, ag = window.__ag = { t0: null, running: false, sched: [], policy: null, log: [] };
  function target(){ return document.querySelector('canvas') || document.body; }
  function fire(type, name){ var c = CODES[name], e = new KeyboardEvent(type, { key: c[0], code: c[1], keyCode: c[2], which: c[2], bubbles: true, cancelable: true, shiftKey: name === 'shift' }); target().dispatchEvent(e); }
  ag.setKeys = function(list){ var want = {}; (list || []).forEach(function(n){ want[n] = 1; });
    Object.keys(held).forEach(function(n){ if (!want[n]) { fire('keyup', n); delete held[n]; } });
    Object.keys(want).forEach(function(n){ if (!held[n]) { fire('keydown', n); held[n] = 1; } }); };
  ag.held = function(){ return Object.keys(held); };
  ag.schedule = function(list){ ag.sched = list.slice(); };
  ag.now = function(){ return ag.t0 == null ? 0 : (performance.now() - ag.t0) / 1000; };
  function frame(){
    if (!ag.running) return; var t = ag.now(), keys = null;
    if (ag.policy) { try { keys = ag.policy(t); } catch (e) { ag.log.push(String(e).slice(0, 120)); } }
    else { keys = []; for (var i = 0; i < ag.sched.length; i++) if (t >= ag.sched[i][0] && t < ag.sched[i][1]) keys = keys.concat(ag.sched[i][2]); }
    ag.setKeys(keys); requestAnimationFrame(frame);
  }
  // ---- a fake standard gamepad: the game reads navigator.getGamepads(), so analog sticks and buttons can be driven directly ----
  var pad = ag.pad = { id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    axes: [0, 0, 0, 0], buttons: [] };
  for (var bi = 0; bi < 17; bi++) pad.buttons.push({ pressed: false, touched: false, value: 0 });
  var realGetPads = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : function(){ return []; };
  ag.usePad = false;
  navigator.getGamepads = function(){ return ag.usePad ? [pad, null, null, null] : realGetPads(); };
  // lx, ly: left stick (-1..1, ly -1 = up); rx, ry: right stick; down: list of button indices held (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT)
  ag.setPad = function(lx, ly, rx, ry, down){
    if (!ag.usePad) { ag.usePad = true; try { window.dispatchEvent(new GamepadEvent('gamepadconnected', { gamepad: pad })); } catch (e) { var ev = new Event('gamepadconnected'); ev.gamepad = pad; window.dispatchEvent(ev); } }
    pad.axes[0] = lx || 0; pad.axes[1] = ly || 0; pad.axes[2] = rx || 0; pad.axes[3] = ry || 0;
    var d = {}; (down || []).forEach(function(i){ d[i] = 1; });
    for (var i = 0; i < pad.buttons.length; i++) { pad.buttons[i].pressed = !!d[i]; pad.buttons[i].touched = !!d[i]; pad.buttons[i].value = d[i] ? 1 : 0; }
    pad.timestamp = performance.now();
  };
  ag.padOff = function(){ ag.setPad(0, 0, 0, 0, []); ag.usePad = false; };
  ag.start = function(){ ag.t0 = performance.now(); ag.running = true; requestAnimationFrame(frame); };
  // arm(): call it as soon as the match screen is up; game time zero is the first frame on which the HUD reads Auto, so every episode
  // starts on the same tick (to one frame) whatever the delays around it
  ag.arm = function(){ ag.t0 = null; ag.running = true; ag.setKeys([]); requestAnimationFrame(waitAuto); };
  function waitAuto(){ if (!ag.running) return; var h = document.querySelector('header'); if (h && /Auto/.test(h.textContent || '')) { ag.t0 = performance.now(); requestAnimationFrame(frame); } else requestAnimationFrame(waitAuto); }
  ag.stop = function(){ ag.running = false; ag.setKeys([]); };
})();`;
