// Runs first in the game's physics worker when the extension starts it from a blob: URL (see nix-guard.js).
// In a blob: worker, relative URLs can't be resolved (the game fetches its physics WebAssembly as "/_next/static/media/...wasm"),
// so resolve them against the site's origin, which is what the real worker would do.
(function () {
  'use strict';
  var E = self.__nixWorkerErrors = [];               // errors seen in this worker (read by the test tools)
  self.addEventListener('error', function (e) { E.push('error: ' + (e.message || e)); });
  self.addEventListener('unhandledrejection', function (e) { var r = e.reason; E.push('rejection: ' + (r && (r.stack || r.message) || r)); });
  var O = self.location.origin;                      // a blob: worker keeps the page's origin (https://rebuilt.frsim.com)
  var abs = function (u) { var s = String(u); return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : new URL(s, O + '/').toString(); };
  var of = self.fetch;
  if (of) self.fetch = function (input, init) {
    try { if (typeof input === 'string' || (input && !(typeof Request !== 'undefined' && input instanceof Request) && typeof input.toString === 'function')) input = abs(input); } catch (e) { }
    return of.call(this, input, init);
  };
  var X = self.XMLHttpRequest && self.XMLHttpRequest.prototype, xo = X && X.open;
  if (xo) X.open = function (m, u) { var a = Array.prototype.slice.call(arguments); try { a[1] = abs(u); } catch (e) { } return xo.apply(this, a); };
  var IS = self.importScripts;                        // the game's loader keeps its relative base path ("/_next/"), so its own loads need resolving too
  if (IS) self.importScripts = function () { return IS.apply(self, Array.prototype.map.call(arguments, abs)); };
  var W = self.Worker;
  if (W) { var NW = function (u, o) { try { u = abs(u && u.href ? u.href : u); } catch (e) { } return new W(u, o); }; NW.prototype = W.prototype; self.Worker = NW; }
})();
