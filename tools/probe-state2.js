'use strict';
const { launch } = require('./rebuilt-session'); const clock = require('./clock-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HOOK = `(function(){ var o = self.postMessage; self.__n = 0; self.postMessage = function(m){ self.__n++; if (m && m.meta && m.buf) { self.__meta = m.meta; self.__buf = m.buf.slice(0); } return o.apply(this, arguments); }; })();`;
(async () => {
  const s = await launch({ size: '900,600', hook: clock + '\n' + HOOK });
  try {
    await s.goHome(); await s.toMatch({ timeoutMs: 60000 }); await sleep(5000);
    const r = await s.workerEval(`JSON.stringify({meta: self.__meta, floats: Array.from(new Float32Array(self.__buf, 0, Math.floor(self.__buf.byteLength/4))).slice(0, 80), len: self.__buf.byteLength})`);
    const o = JSON.parse(r[0].value); const m = o.meta;
    console.log('robots[0]:', JSON.stringify(m.robots[0]).slice(0, 1400));
    console.log('drivers[0]:', JSON.stringify(m.drivers[0]).slice(0, 400));
    console.log('hubs.blue:', JSON.stringify(m.hubs.blue).slice(0, 400)); console.log('clock', m.clock, 'matchTimer', m.matchTimer, 'phase', m.phase, 'fuelCount', m.fuelCount, 'buf bytes', o.len, 'bytes per fuel', (o.len / m.fuelCount).toFixed(2));
    console.log('first floats:', o.floats.map(v => +v.toFixed(2)).join(' '));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
