const path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const ext = path.join(__dirname, '..', 'mods', 'extension');
  const s = await launch({ cache: false, flags: ['--disable-features=DisableLoadExtensionCommandLineSwitch', '--disable-extensions-except=' + ext, '--load-extension=' + ext] });
  await s.send('Page.navigate', { url: 'chrome://extensions' }); await new Promise(r => setTimeout(r, 3000));
  console.log(await s.ev('chrome.developerPrivate.getExtensionsInfo({includeDisabled:true,includeTerminated:true}).then(function(a){return JSON.stringify(a.map(function(e){return {n:e.name,s:e.state,id:e.id,err:(e.manifestErrors||[]).map(function(x){return x.message}),dis:e.disableReasons,w:(e.runtimeWarnings||[])}}))})'));
  s.close(); process.exit(0);
})();
