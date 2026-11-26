const { launch } = require('./rebuilt-session');
(async () => { const s = await launch({}); const logs = [];
  s.on('Runtime.exceptionThrown', p => logs.push('EXC ' + JSON.stringify(p.exceptionDetails && (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text)).slice(0, 400)));
  s.on('Runtime.consoleAPICalled', p => { if (p.type === 'error') logs.push('ERR ' + p.args.map(a => a.value || a.description || '').join(' ').slice(0, 300)); });
  await s.goHome(); await new Promise(r => setTimeout(r, 6000));
  console.log('home:', (await s.ev('document.body.innerText')).slice(0, 60).replace(/\s+/g, ' '));
  console.log(logs.slice(0, 8).join('\n')); s.close(); process.exit(0); })();
