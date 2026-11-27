const { launch } = require('C:/coding-project/frc-bot-full/rebuilt-bot/tools/rebuilt-session');
(async()=>{const s=await launch({size:'900,700'});try{await s.goHome();await new Promise(r=>setTimeout(r,4000));
const j=await s.ev(`(function(){var r=globalThis.__nixRoster;if(!r)return 'none';var b=r.find(function(e){return e.number===1323});var seen=new WeakSet();return JSON.stringify(b,function(k,v){if(typeof v==='function')return 'fn';if(k==='parts'||k==='skins'||k==='look')return '[omitted]';if(v&&typeof v==='object'){if(seen.has(v))return '[dup]';seen.add(v)}return v})})()`);
require('fs').writeFileSync('C:/coding-project/frc-bot-full/rebuilt-bot/mods/spec-1323.json',j);console.log(j.length)}finally{s.close()}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
