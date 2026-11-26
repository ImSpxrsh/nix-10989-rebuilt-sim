const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), AGENT = require('./agent-page'), STATE = require('./state-hook');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '900,600', hook: [CLOCK, STATE, AGENT].join(';\n') });
  try {
    await s.goHome(); await s.toMatch({ timeoutMs: 60000 }); await sleep(4000);
    console.log(JSON.stringify(await s.workerEval('JSON.stringify({n: self.__nst, has: !!self.__st, keys: self.__st ? Object.keys(self.__st) : null})')));
    const st = await s.getState(); console.log('getState:', st ? Object.keys(st).join(',') : st, st && st.phase, st && st.elapsed);
    console.log(JSON.stringify(await s.workerEval('(function(){try{var s=self.__st,m=s.meta,r=m.robots[0];return JSON.stringify({a:m.hubs.blue.laneCounts,b:m.drivers[0],c:m.elapsed,d:s.fuel.length})}catch(e){return "ERR "+e.message}})()')).slice(0, 400));
  } finally { s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
