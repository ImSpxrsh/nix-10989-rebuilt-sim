const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1100,760' });
  await s.goHome(); await sleep(2500);
  for (const k of ['down']) { await s.tap(k, 300); await sleep(600); }
  console.log('after down:', (await s.ev(`(function(){var a=document.activeElement;return (a&&a.innerText||'').slice(0,40)+' | '+[].slice.call(document.querySelectorAll('[aria-selected=true],[data-selected=true],[aria-current]')).map(function(e){return (e.innerText||'').slice(0,30)}).join(',')})()`)));
  await s.tap('enter'); await sleep(5000);
  console.log('MP:', (await s.ev('document.body.innerText')).replace(/\s+/g, ' ').slice(0, 800));
  s.close(); process.exit(0);
})();
