const { launch } = require('./rebuilt-session'), CLOCK = require('./clock-hook'), STATE = require('./state-hook');
(async () => { const s = await launch({ hook: [CLOCK, STATE].join(';\n') });
  await s.goHome(); await s.toMatch({ timeoutMs: 90000 }); await new Promise(r => setTimeout(r, 3000));
  const st = await s.getState(); console.log(JSON.stringify(st.hubBlue).slice(0,300), JSON.stringify(st.hubRed).slice(0,300), JSON.stringify(st.pos));
  console.log(JSON.stringify((await s.workerEval('JSON.stringify({alliance:self.__st.meta.robots[0].alliance, keys:Object.keys(self.__st.meta), hubs:self.__st.meta.hubs})'))[0].value).slice(0,500));
  s.close(); process.exit(0); })();
