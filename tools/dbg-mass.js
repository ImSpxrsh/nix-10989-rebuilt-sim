const { launch } = require('./rebuilt-session');
(async () => { const s = await launch({ size: '900,600' }); try { await s.goHome(); await new Promise(r => setTimeout(r, 2500)); console.log(JSON.stringify(await s.ev('globalThis.__nixdbg')).slice(0, 700)); } finally { s.close(); } process.exit(0); })();
