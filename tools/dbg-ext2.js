const path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const ext = path.join(__dirname, '..', 'mods', 'extension');
  const s = await launch({ cache: false, flags: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + ext, '--load-extension=' + ext] });
  await new Promise(r => setTimeout(r, 3000));
  const t = (await s.send('Target.getTargets')).targetInfos.find(x => x.type === 'service_worker');
  const { sessionId } = await s.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const r = await s.send('Runtime.evaluate', { expression: 'Promise.all([chrome.declarativeNetRequest.getEnabledRulesets(), chrome.declarativeNetRequest.getDynamicRules()]).then(function(x){return JSON.stringify(x)}).catch(function(e){return String(e)})', awaitPromise: true, returnByValue: true }, sessionId);
  console.log(JSON.stringify(r.result || r).slice(0, 400));
  const r2 = await s.send('Runtime.evaluate', { expression: 'chrome.declarativeNetRequest.testMatchOutcome({url:"https://rebuilt.frsim.com/_next/static/chunks/2x85558l3_2o6.js",type:"script"}).then(function(x){return JSON.stringify(x)}).catch(function(e){return String(e)})', awaitPromise: true, returnByValue: true }, sessionId);
  console.log(JSON.stringify(r2.result || r2).slice(0, 400));
  s.close(); process.exit(0);
})();
