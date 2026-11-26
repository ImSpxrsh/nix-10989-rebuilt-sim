'use strict';
// Training-only: inside the game's worker, keep the latest physics frame (what the worker posts to the page) in self.__st.
// self.__st = { meta, fuel: Float32Array(504*3 xyz, field-centred metres) }. Read it with session.workerEval / session.getState().
module.exports = `(function(){ if (typeof WorkerGlobalScope === 'undefined' || !(self instanceof WorkerGlobalScope)) return; var o = self.postMessage; self.__nst = 0;
  self.postMessage = function(m){ try { if (m && m.meta && m.buf) { self.__nst++; self.__st = { meta: m.meta, fuel: new Float32Array(m.buf, 0, (m.meta.fuelCount || 504) * 3).slice() }; } } catch (e) { } return o.apply(this, arguments); }; })();`;
