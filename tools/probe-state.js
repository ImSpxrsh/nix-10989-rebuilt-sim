'use strict';
// What does the game's worker post to the page each frame?   node tools/probe-state.js
// Wraps postMessage inside the worker (training-side hook) and reports the shapes of the messages and a sample of the match state.
const { launch } = require('./rebuilt-session');
const clock = require('./clock-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HOOK = `(function(){
  var shapes = {}, n = 0; self.__n = 0; self.__shapes = shapes;
  var sh = function(v, d){ if (v === null) return 'null'; var t = typeof v; if (t !== 'object') return t; if (ArrayBuffer.isView(v)) return v.constructor.name + '[' + v.length + ']'; if (v instanceof ArrayBuffer) return 'AB' + v.byteLength; if (Array.isArray(v)) return 'arr' + v.length + (v.length && d > 0 ? '<' + sh(v[0], d - 1) + '>' : ''); if (d <= 0) return '{..}'; var o = {}; for (var k in v) o[k] = sh(v[k], d - 1); return o; };
  var wrap = function(obj){ var orig = obj.postMessage; obj.postMessage = function(m){ self.__n++; try { var key = JSON.stringify(sh(m, 3)).slice(0, 1500); if (!shapes[key]) shapes[key] = { first: self.__n, count: 0 }; shapes[key].count++; self.__last = m; } catch (e) { } return orig.apply(this, arguments); }; };
  wrap(self);
})();`;
(async () => {
  const s = await launch({ size: '900,600', hook: clock + '\n' + HOOK });
  try {
    await s.goHome(); const r = await s.toMatch({ timeoutMs: 60000 }); console.log('match started:', r.ok); await sleep(6000);
    const sh = await s.workerEval('JSON.stringify({n: self.__n, shapes: self.__shapes})');
    for (const w of sh) { console.log('worker', w.url, w.err || ''); if (w.value) { const o = JSON.parse(w.value); console.log(' messages:', o.n); for (const [k, v] of Object.entries(o.shapes).slice(0, 6)) console.log('  x' + v.count, k.slice(0, 900)); } }
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
