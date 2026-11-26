const { launch } = require('./rebuilt-session');
(async () => {
  const s = await launch({ size: '900,700', hook: require('fs').readFileSync('mods/nix-mod.user.js', 'utf8') });
  const logs = []; s.on('Runtime.consoleAPICalled', p => logs.push(p.args.map(a => a.value || a.description).join(' ')));
  await s.goHome(); await new Promise(r => setTimeout(r, 6000));
  console.log('xhr', await s.ev('(function(){try{var x=new XMLHttpRequest();x.open("GET","http://localhost:8802/chunks/2z_zeaov00-2l.js",false);x.send();return x.status}catch(e){return String(e)}})()'), await s.ev('fetch("http://localhost:8802/nix/robot.json").then(r=>r.status).catch(e=>String(e))')); console.log('armed', await s.ev('String(globalThis.__nixLoader)'), '| TURBOPACK', await s.ev('Array.isArray(globalThis.TURBOPACK)?"array":typeof globalThis.TURBOPACK'));
  console.log(logs.filter(l => /nix/i.test(l)).slice(0, 12).join('\n'));
  s.close(); process.exit(0);
})();
