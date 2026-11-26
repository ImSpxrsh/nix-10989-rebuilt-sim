'use strict';
/*
 * Draw-call skipping (page only). The game's physics and clock run independently of rendering, so a bot that does not look at the picture
 * (the open-loop search) can switch rendering off, and one that samples the picture every N frames can skip the rest:
 *     __draw.skip = true            skip every draw / clear call (no GPU work, the HUD and the simulation carry on)
 *     __draw.every = 8              draw only every 8th animation frame
 * The calls are skipped at the WebGL API, so nothing about the page's own code has to change. __draw.issued / __draw.skipped count them.
 */
module.exports = `(function(){
  if (typeof WebGL2RenderingContext === 'undefined' || window.__draw) return;
  var D = window.__draw = { skip: false, every: 1, n: 0, issued: 0, skipped: 0 };
  var raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function(cb){ return raf(function(t){ D.n++; cb(t); }); };
  function off(){ return D.skip || (D.every > 1 && (D.n % D.every) !== 0); }
  var names = ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements','clear','clearBufferfv','clearBufferiv','clearBufferuiv','clearBufferfi','blitFramebuffer'];
  [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype].forEach(function(P){
    names.forEach(function(name){ var o = P[name]; if (!o) return; P[name] = function(){ if (off()) { D.skipped++; return; } D.issued++; return o.apply(this, arguments); }; });
  });
})();`;
