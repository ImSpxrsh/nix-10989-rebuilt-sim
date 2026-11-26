(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  if (W.__nixLoader) return; W.__nixLoader = 1;
  const BASE = 'http://localhost:8802', log = (...a) => console.log('[nix]', ...a);
  const CHUNKS = __CHUNKS__, ROBOT_JSON = __ROBOT_JSON__;
  // model: robot.json is embedded; the 56 MB robot.bin comes from the local server through Tampermonkey (not blocked by the browser's local-network rules)
  let binP = null;
  const getBin = () => binP || (binP = new Promise((res, rej) => {
    if (typeof GM_xmlhttpRequest !== 'function') return rej(new Error('no GM_xmlhttpRequest'));
    GM_xmlhttpRequest({ method: 'GET', url: BASE + '/nix/robot.bin', responseType: 'arraybuffer', onload: r => r.status === 200 ? res(r.response) : rej(new Error('status ' + r.status)), onerror: rej });
  }));
  const of = W.fetch;
  W.fetch = function (i, o) {
    const s = typeof i === 'string' ? i : (i && i.url) || '', m = s.match(/\/__nix\/(robot\.(?:json|bin))/);
    if (!m) return of.call(this, i, o);
    if (m[1] === 'robot.json') return Promise.resolve(new W.Response(ROBOT_JSON, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    return getBin().then(b => new W.Response(b, { status: 200, headers: { 'Content-Type': 'application/octet-stream' } }), e => { log('robot.bin failed (is node tools/mod-server.js running?)', e); return new W.Response('', { status: 404 }); });
  };
  getBin().catch(() => { }); // start early
  // chunk swap: a chunk calls TURBOPACK.push([currentScript, ...]); for ours, run the embedded patched file instead and forward ITS entry
  let cap = null, cur = [];
  const intercept = (entry, pass) => {
    try {
      const s = entry && entry[0] && entry[0].src, m = s && s.match(/\/chunks\/([^/?#]+)$/);
      if (m && CHUNKS[m[1]] && !cap) { cap = {}; try { W.eval(CHUNKS[m[1]] + '\n//# sourceURL=nix-' + m[1]); } finally { const got = cap.entry; cap = null; if (got) { log('patched', m[1]); return pass(got); } } }
    } catch (e) { log('intercept failed', e); }
    return pass(entry);
  };
  cur.push = function (e) { return intercept(e, x => Array.prototype.push.call(cur, x)); };
  const wrap = o => { const p = o.push.bind(o); o.push = function (e) { return intercept(e, x => p(x)); }; return o; };
  Object.defineProperty(W, 'TURBOPACK', {
    configurable: true,
    get() { return cap ? { push(e) { cap.entry = e; return 1; } } : cur; },
    set(v) { cur = (v && !Array.isArray(v) && typeof v.push === 'function') ? wrap(v) : v; }
  });
  log('loader armed');
})();
