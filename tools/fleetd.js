'use strict';
/*
 * The fleet daemon: browsers that are loaded once and kept warm. Searches connect to it instead of spawning anything.
 *   node tools/fleetd.js [--n 8] [--k 4] [--port 7777] [--cctv 8790] [--nodraw]
 *   POST /evaluate  { programs: [{sched}, ...], k, noDraw }  ->  [results]     (one evaluation at a time, others queue)
 *   GET  /status                                              ->  instances, episodes, cache hits, build
 *   POST /reload                                              ->  reload every instance (also done automatically after a new build)
 * Headless (no windows, nothing on the taskbar); assets from the local cache; the cache checks for a new game build every hour and the
 * instances reload when one appears, between evaluations.
 */
const http = require('http');
const { createFleet } = require('./fleet'), cache = require('./asset-cache');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('n', 8), K = +arg('k', 4), PORT = +arg('port', 7777), CCTV = +arg('cctv', 8790), NODRAW = process.argv.includes('--nodraw');
const log = m => console.log(new Date().toTimeString().slice(0, 8) + ' ' + m);
(async () => {
  const fleet = await createFleet({ n: N, k: K, cctv: CCTV, noDraw: NODRAW, log });
  let busy = false, needReload = false, queue = Promise.resolve(), episodes = 0;
  const reloadAll = async () => { needReload = false; log('reloading every instance for the new build'); await Promise.all(fleet.slots.map(sl => sl.s.goHome().catch(() => { }))); };
  cache.startUpdateWatcher({ log, onUpdate: () => { needReload = true; if (!busy) reloadAll(); } });
  const body = req => new Promise(r => { let t = ''; req.on('data', d => { t += d; if (t.length > 5e7) req.destroy(); }).on('end', () => { try { r(JSON.parse(t || '{}')); } catch (e) { r(null); } }); });
  http.createServer(async (req, res) => {
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    try {
      if (req.method === 'GET' && req.url === '/status') return send(200, { instances: N, k: K, busy, episodes, slots: fleet.slots.map(s => s.stats), cache: cache.stats(), build: (() => { try { return require('./asset-cache') && JSON.parse(require('fs').readFileSync(require('path').join(cache.DIR, 'build.json'), 'utf8')); } catch (e) { return null; } })() });
      if (req.method === 'POST' && req.url === '/reload') { queue = queue.then(reloadAll); await queue; return send(200, { ok: true }); }
      if (req.method === 'POST' && req.url === '/evaluate') {
        const b = await body(req); if (!b || !Array.isArray(b.programs)) return send(400, { error: 'programs[] required' });
        const job = queue.then(async () => { busy = true; try { fleet.state.noDraw = !!b.noDraw; const r = await fleet.evaluate(b.programs, b.k || K); episodes += r.length; return r; } finally { busy = false; if (needReload) await reloadAll(); } });
        queue = job.catch(() => { }); return send(200, await job);
      }
      send(404, { error: 'not found' });
    } catch (e) { send(500, { error: String(e.message).slice(0, 200) }); }
  }).listen(PORT, '127.0.0.1', () => log(`fleet daemon: ${N} headless instances at ${K}x on http://127.0.0.1:${PORT}; CCTV http://localhost:${CCTV}`));
  process.on('SIGINT', () => { fleet.close(); process.exit(0); });
})().catch(e => { console.error(e); process.exit(1); });
