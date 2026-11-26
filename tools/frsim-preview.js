'use strict';
// Opens ONE visible game window with the NIX mod loaded and leaves it open for you to play.   FRC_VISIBLE=1 node tools/frsim-preview.js
// It only opens the game's home page; you pick the robot yourself. It stays alive until you close the window. Nothing is submitted anywhere.
const { launch } = require('./rebuilt-session');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = await launch({ size: '1280,800' });
  await s.goHome();
  console.log('ready: game open, pick NIX (10989) from Change robot');
  for (;;) { await sleep(3000); try { await s.ev('1'); } catch (e) { break; } }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
