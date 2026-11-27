// Robot model files for the mod robots, served to the page at /__nix/<file> (the renderers fetch them there).
// The rules list each file with its size and content hash (rules.models). A file is downloaded once (from GitHub for a release,
// from the extension itself for a local build), checked, and kept in the browser's Cache Storage under its hash, so a new model
// arrives with new published rules and no reinstall. Runs in the page (MAIN world), after nix-guard.js.
(function () {
  'use strict';
  if (window.__nixModelsHook) return; window.__nixModelsHook = 1;
  var CACHE = 'nix-models', S = window.__nixMods = window.__nixMods || { chunks: {}, models: {}, errors: [] };
  var base = window.fetch, inflight = {};
  var rules = function () { try { return window.__nixPickRules ? window.__nixPickRules() : null; } catch (e) { return null; } };
  var urlOf = function (m) {
    if (!/^ext:/.test(m.url)) return m.url;
    var id = document.documentElement && document.documentElement.getAttribute('data-nix-ext-id');
    return id ? 'chrome-extension://' + id + '/' + m.url.slice(4) : null;
  };
  // drop cached files that the current rules no longer list
  var prune = function (c, R) { try { var keep = {}; Object.keys(R.models || {}).forEach(function (n) { keep[R.models[n].hash + '/' + n] = 1; }); c.keys().then(function (ks) { ks.forEach(function (k) { var p = new URL(k.url).pathname.slice(1); if (!keep[p]) c.delete(k); }); }); } catch (e) { } };
  var get = function (name) {
    var R = rules(), m = R && R.models && R.models[name];
    if (!m) return Promise.reject(new Error('not listed in the rules'));
    var key = 'https://nix-models.invalid/' + m.hash + '/' + name;
    if (inflight[key]) return inflight[key];
    var p = (window.caches ? caches.open(CACHE).catch(function () { return null; }) : Promise.resolve(null)).then(function (c) {
      return (c ? c.match(key) : Promise.resolve(null)).then(function (hit) {
        if (hit) return hit.arrayBuffer();
        var tries = 0, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
        var load = function () {
          var u = urlOf(m); if (!u) { if (++tries > 20) throw new Error('extension id not known'); return wait(250).then(load); }
          S.models['download ' + name] = 'downloading ' + (m.size / 1e6).toFixed(1) + ' MB';
          return base(u, { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('download failed (' + r.status + ')'); return r.arrayBuffer(); });
        };
        return load().then(function (b) {
          delete S.models['download ' + name];
          if (m.size && b.byteLength !== m.size) throw new Error('download was ' + b.byteLength + ' bytes, expected ' + m.size);
          if (c) c.put(key, new Response(b.slice(0), { headers: { 'content-type': 'application/octet-stream' } })).then(function () { prune(c, R); }).catch(function () { });
          return b;
        });
      });
    });
    inflight[key] = p; p.catch(function () { delete inflight[key]; });
    return p;
  };
  window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '', q = /^(?:https:\/\/rebuilt\.frsim\.com)?\/__nix\/([\w.-]+)$/.exec(u);
    if (q && (!init || !init.method || String(init.method).toUpperCase() === 'GET')) {
      var name = q[1];
      return get(name).then(function (b) { return new Response(b.slice(0), { status: 200, headers: { 'content-type': /\.json$/.test(name) ? 'application/json' : 'application/octet-stream' } }); },
        function (e) { delete S.models['download ' + name]; S.errors.push('model ' + name + ': ' + (e && e.message || e)); return new Response('', { status: 404 }); });
    }
    return base.apply(this, arguments);
  };
})();
