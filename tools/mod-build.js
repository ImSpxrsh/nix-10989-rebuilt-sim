'use strict';
/*
 * Builds the patched game chunk that adds the custom robot (team 10989) to the single-player roster.   node tools/mod-build.js
 * Reads site-js/2p1v4ku4-wni6.js (the chunk that holds every robot definition and the roster) and writes mods/patched/2p1v4ku4-wni6.js.
 * tools/asset-cache.js serves that file in place of the live one, in the browsers this project launches (nobody else's, nothing is uploaded).
 *
 * Patches (each is asserted, so a changed game build fails loudly instead of silently patching nothing):
 *   1. the roster's allowed-teams list gets 10989;
 *   2. after the roster has been normalised, a robot built from 2910's normalised spec is pushed, with team 10989's own name and numbers.
 */
const fs = require('fs'), path = require('path');
const SRCDIR = path.join(__dirname, '..', process.env.SRC_DIR || 'site-js-live'), OUT = path.join(__dirname, '..', 'mods', 'patched');
const FILES = fs.readdirSync(SRCDIR).filter(f => f.endsWith('.js'));
// find the one chunk that contains an anchor (chunk file names change with every game build; the code text does not, unless the game changed that code)
function chunkWith(anchor, what) { const hit = FILES.filter(f => fs.readFileSync(path.join(SRCDIR, f), 'utf8').includes(anchor)); if (hit.length !== 1) throw new Error(`chunk for "${what}": expected 1 file, found ${hit.length}`); return hit[0]; }
fs.mkdirSync(OUT, { recursive: true }); for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));   // stale patched chunks from an older build must not linger
fs.mkdirSync(OUT, { recursive: true });
const ROSTER = chunkWith('eu=[2910,7558,', 'roster'); let s = fs.readFileSync(path.join(SRCDIR, ROSTER), 'utf8'); console.log('roster chunk:', ROSTER);
const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mods', 'robot-overrides.json'), 'utf8'));
function patch(find, repl, what) { const n = s.split(find).length - 1; if (n !== 1) throw new Error(`patch "${what}": expected 1 match, found ${n}`); s = s.replace(find, () => repl); console.log('patched:', what); }

// 1. allowed teams
patch('eu=[2910,7558,', 'eu=[484,10989,2910,7558,', 'roster allow-list');
// 2. the robot itself
const D = '$';
const tail = 'en.forEach((e,a,o)=>o[a]={...e,skins:(0,' + D + '.R)(e.skins)}),en.forEach((e,a,o)=>o[a]=e);';
const custom = `;en.push((()=>{let b=en.find(e=>e.number===${spec.baseTeam||2910}),o=${JSON.stringify(spec)},sc=(v,f)=>Array.isArray(v)?v.map(x=>sc(x,f)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='mass'&&typeof x==='number'?x*f:k==='inertia'&&Array.isArray(x)?x.map(y=>y*f):sc(x,f)])):v;` +
  `globalThis.__nixdbg={keys:Object.keys(b.mass||{}),m:b.mass&&b.mass.mass,t:typeof b.mass,drv:Object.keys(b.drive).join(','),mu:b.drive.wheelMu,ps:b.drive.pushShare,dr:b.drive.driveRatio,wr:b.drive.wheelRadius};return {...b,look:{...b.look,numberAs:{...b.look.numberAs,number:10989}},number:10989,shownAs:{number:10989,version:o.version||''},name:o.name,robotName:o.robotName,region:o.region,colors:o.colors,` +
  `mass:sc(b.mass,o.massKg/b.mass.mass),drive:{...b.drive,feel:o.drive.feel,maxSpeed:o.drive.feel.maxSpeed,driveRatio:o.drive.driveRatio||b.drive.driveRatio,steerRatio:o.drive.steerRatio||b.drive.steerRatio,drive:{...b.drive.drive,...(o.drive.motor||{})},steer:{...b.drive.steer,...(o.drive.steer||{})}},intake:{...b.intake,...o.intake,surfaceSpeed:o.surfaceSpeed||b.intake.surfaceSpeed,arm:{...b.intake.arm,range:[0,(o.armRangeDeg||114.3)*Math.PI/180],downDeg:o.armDownDeg||b.intake.arm.downDeg,cruise:o.armCruise||b.intake.arm.cruise,accel:o.armAccel||b.intake.arm.accel}},feed:{...b.feed,...o.feed},bumper:o.bumper?{...b.bumper,...o.bumper}:b.bumper,brain:o.brain?{...en.find(e=>e.number===60026).brain,...o.brain}:b.brain,hopper:{...b.hopper,capacity:o.hopperCapacity||b.hopper.capacity,...(o.hopperWidthScale?{halfWide:b.hopper.halfWide*o.hopperWidthScale,narrow:b.hopper.narrow&&{...b.hopper.narrow,half:b.hopper.narrow.half*o.hopperWidthScale}}:{}),...(o.hopperSpillFrom?{spill:!0,spillFrom:o.hopperSpillFrom,roofMat:void 0,net:void 0}:{})},shooter:{...b.shooter,...o.shooter,ratio:b.shooter.ratio*(o.powerScale||1),hood:{...b.shooter.hood,range:[0,(o.hoodTravelDeg||40)*Math.PI/180],cruise:o.hoodCruise||b.shooter.hood.cruise,accel:o.hoodAccel||b.shooter.hood.accel},motors:{...b.shooter.motors,...(o.shooterMotors||{})}}}})())`;

// ---- team 484 Bruiser: built from 2056's spec (turret robot of the same size); its geometry (module positions, turret pivot, shooter axle) comes from the CAD build ----
const spec484 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mods', 'robot-overrides-484.json'), 'utf8'));
const G484 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mods', 'preview-484', 'robot.json'), 'utf8')).game;
const custom484 = `;en.push((()=>{let b=en.find(e=>e.number===2056),o=${JSON.stringify(spec484)},G=${JSON.stringify(G484)},sc=(v,f)=>Array.isArray(v)?v.map(x=>sc(x,f)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='mass'&&typeof x==='number'?x*f:k==='inertia'&&Array.isArray(x)?x.map(y=>y*f):sc(x,f)])):v;` +
  `let T=G.turret.pivot,A=G.shooter.axleAligned,R=G.shooter.rollersAligned,mod=n=>G.modules.find(m=>m.name===n),sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];` +
  `let jn=b.joints.map(j=>{let n=j.name,m;if(m=/^swerve_(..)_steer$/.exec(n))return {...j,joint:{...j.joint,origin:mod(m[1]).steer}};if(m=/^swerve_(..)_wheel$/.exec(n))return {...j,joint:{...j.joint,origin:[0,mod(m[1]).wheelHeight,0]}};` +
  `if(n==='turret')return {...j,joint:{...j.joint,origin:T,range:[-Math.PI,Math.PI]}};if(n==='shooter_wheel'||n==='hood')return {...j,joint:{...j.joint,origin:sub(A,T)}};if(n==='backspin_wheels')return {...j,joint:{...j.joint,origin:sub(R,A)}};return j;});` +
  `return {...b,joints:jn,parts:b.parts,look:{...b.look,team:484,numberAs:{number:484}},bumperNumber:void 0,number:484,shownAs:{number:484,version:''},name:o.name,robotName:o.robotName,region:o.region,` +
  `mass:sc(b.mass,o.massKg/b.mass.mass),frame:{length:o.frame.length,width:o.frame.width},bumper:{...b.bumper,length:o.bumper.length,width:o.bumper.width},` +
  `drive:{...b.drive,modules:[[G.modules[3].steer[0],G.modules[1].steer[2]],[G.modules[3].steer[0],-G.modules[1].steer[2]],[-G.modules[3].steer[0],G.modules[1].steer[2]],[-G.modules[3].steer[0],-G.modules[1].steer[2]]],maxSpeed:o.drive.feel.maxSpeed,feel:{...b.drive.feel,maxSpeed:o.drive.feel.maxSpeed}},` +
  `intake:{...b.intake,rate:o.intake.rate},feed:{...b.feed,lanes:[T[2]],places:b.feed.places.map(p=>[p[0]+T[0]-.13335,p[1],-p[2]])},` +
  `hopper:{...b.hopper,capacity:o.hopperCapacity,safeSpot:[b.hopper.safeSpot[0],b.hopper.safeSpot[1],-b.hopper.safeSpot[2]],net:{...b.hopper.net,covers:b.hopper.net.covers.map((c,k)=>k===0?{...c,circle:[T[0],T[2],c.circle[2]]}:(c.z?{...c,z:[-c.z[1],-c.z[0]]}:c))}},` +
  `brain:{...b.brain,...(o.brain||{})},...(o.trenchCut?{trenchCut:o.trenchCut}:{}),shooter:{...b.shooter,axis:[A[0],A[1]],fireRate:o.shooter.fireRate,turret:{...b.shooter.turret,pivot:[T[0],T[2]],range:[-Math.PI,Math.PI]}}};})());`;
const wrapTry = x => 'try{' + x.replace(/^;/, '') + '}catch(e){(globalThis.__nixMods=globalThis.__nixMods||{chunks:{},models:{},errors:[]}).errors.push(String(e&&e.message||e));try{console.warn("[nix] a custom robot failed to build:",e)}catch(x){}}';
patch(tail, tail + wrapTry(custom) + ';' + wrapTry(custom484) + ';', 'custom robots 10989 and 484');
fs.writeFileSync(path.join(OUT, ROSTER), s);
// the spec panel (chunk 0rqolpxmcn8e6.js): shoot-on-move is derived from the AI brain; show the robot's own number for 10989
{ const pn = chunkWith('moving:"generic"===e.brain.kind&&void 0!==e.brain.shownOnMove', 'spec panel'); let t = fs.readFileSync(path.join(SRCDIR, pn), 'utf8'); const find = 'moving:"generic"===e.brain.kind&&void 0!==e.brain.shownOnMove', n = t.split(find).length - 1; if (n !== 1) throw new Error('panel patch: expected 1 match, found ' + n);
  t = t.replace(find, () => 'moving:e.number===10989?' + (spec.shootOnMovePct / 100) + ':"generic"===e.brain.kind&&void 0!==e.brain.shownOnMove'); fs.writeFileSync(path.join(OUT, pn), t); console.log('patched: spec panel shoot-on-move (' + pn + ')'); }
// the robot builder (chunk 2ljj0tdpkjpca.js, module 71568): inject mods/nix-render.js and wrap the builder's return value
{ const bn = chunkWith('e.s(["k",0,function(e,c,h){let d=new Map(c.parts', 'robot builder'); let t = fs.readFileSync(path.join(SRCDIR, bn), 'utf8'); const inj = fs.readFileSync(path.join(__dirname, '..', 'mods', 'nix-render.js'), 'utf8') + String.fromCharCode(10) + fs.readFileSync(path.join(__dirname, '..', 'mods', 'bruiser-render.js'), 'utf8');
  const rep = (find, to, what) => { const n = t.split(find).length - 1; if (n !== 1) throw new Error(`builder patch "${what}": expected 1 match, found ${n}`); t = t.replace(find, () => to); console.log('patched:', what); };
  rep('e.s(["k",0,function(e,c,h){let d=new Map(c.parts', inj + '\ne.s(["k",0,function(e,c,h){let d=new Map(c.parts', 'inject renderer');
  rep('let Y=new Map;return{root:y,parts:M,', 'let Y=new Map;return __nixPost({root:y,parts:M,', 'wrap builder return (open)');
  rep('j?.traverse(e=>e.isMesh&&e.geometry.dispose())}}},"z"', 'j?.traverse(e=>e.isMesh&&e.geometry.dispose())}},c,h)},"z"', 'wrap builder return (close)');
  fs.writeFileSync(path.join(OUT, bn), t); }

// distance rules for 10989: accuracy falls off linearly from range.fromM to range.maxM (extra random turn wobble + occasional dropped trigger), and beyond maxM the shooter cannot fire
function nixRange(t) {
  const R = spec.range || { fromM: 3, maxM: 4, hubX: 4.24 };
  const helper = 'globalThis.__nixShot=function(e,k){if(e&&e.team===484)globalThis.__nixActive=true;if(!e||e.team!==10989)return 0;globalThis.__nixActive=true;var hx=(e.alliance=="blue"?-1:1)*' + R.hubX + ',d=Math.hypot(e.pos[0]-hx,e.pos[2]);globalThis.__nixDist=d;var u=Math.min(1,Math.max(0,(d-' + R.fromM + ')/(' + R.maxM + '-' + R.fromM + ')));return u};';
  const f1 = 'turn:s,intake:m,score:w,', f2 = '{input:{x:n,y:a,';
  if (t.split('{input:{x:n,y:a,turn:s,intake:m,score:w,').length !== 2) throw new Error('range patch: input anchor not unique');
  t = t.replace('{input:{x:n,y:a,turn:s,intake:m,score:w,', () => '{input:{x:n,y:a,turn:s,intake:m,score:w&&!(performance.now()%600/600>1-.6*globalThis.__nixShot(e,"u")),');
  return helper + ';' + t;
}

// Team 10989's shot power stops growing at range.maxM: its brain is 2910's program, whose shot rpm is a table of distance to the hub. Past maxM the rpm stays at the maxM value, so far shots fall short.
{ const bc = chunkWith('setShotConditions(t,e){this.flywheel.desiredRpm=t,this.hood.desired=e}', 'superstructure'); let t = fs.readFileSync(path.join(SRCDIR, bc), 'utf8'); const R = spec.range || { maxM: 4 };
  const a1 = 'this.hub=i.R[e]}', a2 = 'setShotConditions(t,e){this.flywheel.desiredRpm=t,'; if (t.split(a1).length !== 2 || t.split(a2).length !== 2) throw new Error('power cap: anchors not unique');
  t = t.replace(a1, () => 'this.hub=i.R[e],this.nixCap=t.number===10989}').replace(a2, () => 'setShotConditions(t,e){if(this.nixCap){let c=u(' + R.maxM + ')*(1+i.b/100);t>c&&(t=c)}this.flywheel.desiredRpm=t,');
  fs.writeFileSync(path.join(OUT, bc), t); console.log('patched: shot power cap at ' + R.maxM + ' m (' + bc + ')'); }
// the player-input chunk: per-team 'shooting limits' (speed and turn percent while the shoot key is held). Team 10989 defaults to the code's kShootDriveScale.
{ const ib = chunkWith('function b(e){return g()[String(e)]??h}', 'shooting limit'); let t = fs.readFileSync(path.join(SRCDIR, ib), 'utf8'); const find = 'function b(e){return g()[String(e)]??h}', n = t.split(find).length - 1; if (n !== 1) throw new Error('shoot-limit patch: expected 1 match, found ' + n);
  t = t.replace(find, () => 'function b(e){return g()[String(e)]??(e===10989?{speed:' + spec.shootLimit.speed + ',turn:' + spec.shootLimit.turn + '}:h)}'); t = nixRange(t); fs.writeFileSync(path.join(OUT, ib), t); console.log('patched: shooting limit for 10989 (' + ib + ')'); }
console.log('wrote', path.join(OUT, ROSTER), (s.length / 1e6).toFixed(2), 'MB');
