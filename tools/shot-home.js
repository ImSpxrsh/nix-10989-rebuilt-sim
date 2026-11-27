const { launch } = require('./rebuilt-session');
(async () => { const s = await launch({ size: '1280,720' }); await s.goHome(); await new Promise(r => setTimeout(r, 5000));
  const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 640, height: 120, scale: 2 } }); require('fs').writeFileSync('shots/home-nav.png', Buffer.from(r.data, 'base64'));
  console.log(await s.ev("JSON.stringify([].slice.call(document.querySelectorAll('header,nav,a')).slice(0,8).map(function(e){var b=e.getBoundingClientRect();return [e.tagName,(e.innerText||'').slice(0,20),Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]}))"));
  s.close(); process.exit(0); })();
