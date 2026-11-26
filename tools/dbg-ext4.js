const path = require('path'), { launch } = require('./rebuilt-session');
(async () => {
  const ext = path.join(__dirname, '..', 'mods', 'extension');
  const s = await launch({ cache: false, flags: ['--enable-unsafe-extension-debugging'] });
  try { console.log(JSON.stringify(await s.send('Extensions.loadUnpacked', { path: ext }))); } catch (e) { console.log('err', String(e.message || e).slice(0, 300)); }
  s.close(); process.exit(0);
})();
