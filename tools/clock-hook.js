'use strict';
// Test-only clock hook, injected into the page AND the game's worker before they run: one mutable factor g.__k scales performance.now,
// Date.now, setTimeout and setInterval (intervals are re-armed with the current factor). Used to find out whether game time can run fast.
module.exports = `(function(g){
  if (g.__hooked) return; g.__hooked = true; g.__k = 1;
  var rn = g.performance.now.bind(g.performance), rd = Date.now.bind(Date), virt = rn(), last = virt;
  function v(){ var r = rn(); virt += (r - last) * g.__k; last = r; return virt; }
  var d0 = rd(), v0 = virt; g.performance.now = v; Date.now = function(){ return d0 + (v() - v0); };
  var st = g.setTimeout.bind(g), ct = g.clearTimeout.bind(g), n = 1, live = {};
  g.setTimeout = function(f, t){ var a = Array.prototype.slice.call(arguments, 2); return st(function(){ if (typeof f === 'function') f.apply(null, a); }, (t || 0) / g.__k); };
  g.setInterval = function(f, t){ var a = Array.prototype.slice.call(arguments, 2), id = n++; (function arm(){ live[id] = st(function(){ if (!(id in live)) return; f.apply(null, a); if (id in live) arm(); }, (t || 0) / g.__k); })(); return id; };
  g.clearInterval = function(id){ if (id in live){ ct(live[id]); delete live[id]; } };
  g.__timers = 'hooked';
})(typeof self !== 'undefined' ? self : window);`;
