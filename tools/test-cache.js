'use strict';
// Does the local cache work?   node tools/test-cache.js
// Three browsers load the site one after another: the first fills the cache (misses), the next two should be served from disk (hits),
// and /geo + telemetry must be answered locally. Prints load times and cache counters; every browser must still reach a running match.
const { launch } = require('./rebuilt-session'), cache = require('./asset-cache');
(async () => {
  console.log('build check:', JSON.stringify(await cache.checkNow(m => console.log('  ' + m))));
  for (let i = 1; i <= 3; i++) {
    const before = cache.stats(), t0 = Date.now();
    const s = await launch({}); let ok = false, tLoad = 0;
    try { await s.goHome(); tLoad = Date.now() - t0; const r = await s.toMatch({ timeoutMs: 60000 }); ok = r.ok; } finally { s.close(); }
    const a = cache.stats(), d = k => a[k] - before[k];
    console.log(`run ${i}: menu in ${(tLoad / 1000).toFixed(1)}s, match ${ok ? 'started' : 'FAILED'} after ${((Date.now() - t0) / 1000).toFixed(1)}s | hit ${d('hit')} miss ${d('miss')} blocked ${d('blocked')} faked ${d('faked')} passed ${d('passed')} | ${(d('bytesFromCache') / 1048576).toFixed(1)} MB from disk`);
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
