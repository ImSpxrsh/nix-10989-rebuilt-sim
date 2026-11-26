const { launch } = require('./rebuilt-session');
(async () => { const s = await launch({}); const logs = []; s.on('Runtime.consoleAPICalled', p => logs.push(p.args.map(a => a.value || '').join(' ')));
  await s.goHome(); await new Promise(r => setTimeout(r, 5000));
  console.log('home loaded:', (await s.ev('document.body.innerText')).slice(0, 80).replace(/\s+/g, ' '));
  console.log(logs.filter(l => /nix/.test(l)).join('\n')); s.close(); process.exit(0); })();
