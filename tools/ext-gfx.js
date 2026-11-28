// Graphics settings for the optional graphics overhaul (docs/GRAPHICS-PLAN.md, phase 0 + 1).
// Runs in the page (inside guard.js, before the game) and exposes globalThis.__nixGfx, which the game patches read.
// Sources, lowest priority first: built-in defaults, localStorage.nixGfx, <html data-nix-gfx> (written by the mod menu / bridge).
// Default is off: with Graphics off (or Mods off) the game renders exactly as it did before.
(function () {
  'use strict';
  var G = typeof globalThis !== 'undefined' ? globalThis : self;
  if (G.__nixGfx) return;

  var DEF = {
    on: false,
    preset: 'golden',
    // sun: azimuth from the game's own list, elevation in degrees for the visible disc and the shadow light
    azimuth: 45,
    sunElevDeg: 4,
    shadowElevDeg: 15,
    sunColor: '#ffb066',
    sunIntensity: 2.6,
    // sky shader
    skyTop: '#2f5d99',
    skyHorizon: '#ffc48a',
    skyGlow: 0.8,
    // atmosphere
    fogColor: '#e3bd97',
    fogNear: 45,
    fogFar: 140,
    // fill lighting
    hemiSky: '#d9e6ff',
    hemiGround: '#6b5240',
    hemiInt: 0.55,
    ambient: 0.28,
    // rendering
    toneMapping: 7,       // three.js: 0 none, 1 linear, 2 reinhard, 3 cineon, 4 ACES Filmic, 6 AgX, 7 Neutral
    exposure: 1.05,
    envIntensity: 0.6,
    groundColor: '#97897a',
    groundRough: 0.5
  };

  var PRESETS = G.__nixGfxPresets || {};   // tools/gfx-presets.js, inlined before this file in guard.js

  function copy(o) { var r = {}; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r[k] = o[k]; return r; }
  function merge(into, from) { if (!from || typeof from !== 'object') return into; for (var k in from) if (Object.prototype.hasOwnProperty.call(from, k)) into[k] = from[k]; return into; }
  function core(o) { var c = copy(o || {}); delete c.rev; return c; }
  function readStorage() { try { var raw = localStorage.getItem('nixGfx'); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function readAttr() { try { var a = document.documentElement && document.documentElement.getAttribute('data-nix-gfx'); return a ? JSON.parse(a) : null; } catch (e) { return null; } }
  // attribute wins over localStorage (the mod menu writes chrome.storage, the bridge mirrors it to the attribute)
  function read() { return merge(merge(copy(DEF), readStorage()), readAttr()); }

  var cur = read();
  cur.rev = 0;
  G.__nixGfx = cur;
  G.__nixGfxDefaults = DEF;
  G.__nixGfxPresets = PRESETS;

  function apply(next, persist) {
    var o = copy(DEF);
    merge(o, next || {});
    o.rev = (G.__nixGfx && G.__nixGfx.rev || 0) + 1;
    G.__nixGfx = o;
    if (persist) { try { localStorage.setItem('nixGfx', JSON.stringify(core(o))); } catch (e) { } }
    try { G.dispatchEvent(new CustomEvent('nix-gfx', { detail: o })); } catch (e) { }
    return o;
  }
  // dev / test API: __nixGfxSet({ on:true, ... }) merges a patch and stores it for the next load
  G.__nixGfxSet = function (patch) { return apply(merge(core(G.__nixGfx), patch), true); };
  G.__nixGfxPreset = function (name) {
    if (!PRESETS[name]) return G.__nixGfx;
    var p = copy(PRESETS[name]); p.preset = name;
    return apply(merge(core(DEF), p), true);
  };
  G.__nixGfxReset = function () { return apply(copy(DEF), true); };

  // follow the attribute (mod menu) and localStorage (dev API) without reloading; a change bumps rev so patched
  // components that keep a memo can pick it up on their next render
  var last = JSON.stringify(core(cur));
  setInterval(function () {
    var next = read(), key = JSON.stringify(core(next));
    if (key === last) return;
    last = key;
    apply(next, false);
  }, 800);
})();
