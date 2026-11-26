const path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const ext = path.join(__dirname, '..', 'mods', 'extension');
  const s = await launch({ cache: false, flags: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + ext, '--load-extension=' + ext] });
  await new Promise(r => setTimeout(r, 3000));
  const t = await s.send('Target.getTargets'); console.log(t.targetInfos.map(x => x.type + ' ' + x.url.slice(0, 90)).join('\n'));
  await s.goHome(); await new Promise(r => setTimeout(r, 5000));
  console.log('patched?', await s.ev('fetch("/_next/static/chunks/2x85558l3_2o6.js").then(r=>r.text()).then(t=>t.includes("10989")+" "+t.length)'));
  console.log(await s.ev('performance.getEntriesByType("resource").filter(function(r){return /chrome-extension|85558/.test(r.name)}).map(function(r){return r.name.slice(0,100)}).join(" | ")'));
  s.close(); process.exit(0);
})();
