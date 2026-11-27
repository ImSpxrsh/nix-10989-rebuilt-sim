const fs=require('fs');let s=fs.readFileSync(process.argv[2],'utf8');
const rep=(a,b)=>{if(!s.includes(a))throw new Error('miss: '+a.slice(0,60));s=s.split(a).join(b)};
s=s.replace(/^\/\*[\s\S]*?\*\/\n/,`/* Injected next to nix-render.js and bruiser-render.js into the game's robot-builder module by tools/mod-build.js. \`t\` is the game's three.js namespace there.
 * __spikePost(result, spec, alliance) is called (from __nixPost) for team 293 SPIKE. It hides the game's own meshes except its bumper and net, adds 293's CAD model,
 * and animates it from the game's joints every frame: swerve steer / wheel spin, corner-turret yaw, hood angle (about the flywheel axle), dropdown intake
 * (from the game's drawer slide), and the spins of the Dye Rotor, trigger roller, flywheel and intake rollers.
 * Geometry comes from the model file's "game" section (written by tools/robot-build-293.js): CAD mm -> game metres is
 *   game = ( (y - cy), z, (x - cx) ) / 1000   (CAD -y is the intake side; a proper rotation, no mirroring).
 * Generated from bruiser-render.js; edit tools/mk-spike-render.js's output by hand only if you mean to stop regenerating.
 */
`);
rep("'/__nix/robot-484.json'","'/__nix/robot-293.json'");rep("'/__nix/robot-484.bin'","'/__nix/robot-293.bin'");
rep("__nixModsSet('484',","__nixModsSet('293',");rep("G.name = 'bruiser-model'","G.name = 'spike-model'");rep("'bruiser model","'spike model");
rep("out[i * 3] = -(src[i * 3 + 1] - cy) / 1000; out[i * 3 + 1] = src[i * 3 + 2] / 1000; out[i * 3 + 2] = -(src[i * 3] - cx) / 1000;","out[i * 3] = (src[i * 3 + 1] - cy) / 1000; out[i * 3 + 1] = src[i * 3 + 2] / 1000; out[i * 3 + 2] = (src[i * 3] - cx) / 1000;");
rep("return V(-(p[1] - cy) / 1000, p[2] / 1000, -(p[0] - cx) / 1000); };","return V((p[1] - cy) / 1000, p[2] / 1000, (p[0] - cx) / 1000); };");
rep("return V(-d[1], d[2], -d[0]).normalize(); };","return V(d[1], d[2], d[0]).normalize(); };");
const a=s.indexOf('      // ---- bed pulleys'), b=s.indexOf('      var driver = G.children[0];');
let mid=s.slice(a,b);
const sw=mid.slice(mid.indexOf('      // ---- swerve modules ----'),mid.indexOf('      // ---- turret:'));
mid=`      // ---- Dye Rotor (spins about the vertical through its hub) and the trigger roller ----
      spinsOf(/^rotor/).forEach(function (n) { addSpin(G, n, ZERO, 'rotor', 1); });
      spinsOf(/^trigger_roller/).forEach(function (n) { addSpin(G, n, ZERO, 'feeder_roller_1'); });
`+sw+`      // ---- corner turret: yaw from the game's turret joint ----
      var T = V(GM.turret.pivot[0], GM.turret.pivot[1], GM.turret.pivot[2]), theta = GM.turret.alignDeg * Math.PI / 180;
      var Tg = new t.C9(); Tg.position.copy(T); G.add(Tg);
      var Al = new t.C9(); Al.rotation.y = theta; Tg.add(Al);
      add(Al, 'turret', neg(T));
      var axleCad = V(GM.shooter.axleGame[0], GM.shooter.axleGame[1], GM.shooter.axleGame[2]);
      var axleAxis = V(GM.shooter.axisGame[0], GM.shooter.axisGame[1], GM.shooter.axisGame[2]).normalize();
      spinsOf(/^shooter_wheel/).forEach(function (n) { addSpin(Al, n, T, 'flywheel'); });
      var Hd = new t.C9(); Hd.position.copy(axleCad).sub(T); Al.add(Hd);
      add(Hd, 'hood', neg(axleCad));
      var hoodSign = 1; { var hg = byName.hood; if (hg) { var hb = hg.box, hc = cad2g([(hb[0] + hb[3]) / 2, (hb[1] + hb[4]) / 2, (hb[2] + hb[5]) / 2]).sub(axleCad), dl = axleAxis.clone().cross(hc); hoodSign = dl.y >= 0 ? 1 : -1; } }
      var hoodRange = 20 * Math.PI / 180;                                                                   // 293's hood travels 25-45 deg (ShotData): 20 deg of swing
      // ---- dropdown intake: one rigid group pivoting about the game z axis through the pivot hubs; CAD pose = deployed ----
      var RAD = Math.PI / 180, IP = V(GM.intake.pivot[0], GM.intake.pivot[1], 0);
      var In = new t.C9(); In.position.copy(IP); G.add(In);
      add(In, 'intake', neg(IP));
      spinsOf(/^intake_roller/).forEach(function (n) { addSpin(In, n, IP, 'intake_roller'); });
      var setBar = function (pa) { In.rotation.z = -GM.intake.stowDeg * RAD * (1 - pa); };
`;
s=s.slice(0,a)+mid+s.slice(b);
rep("var pa = jointProgress('intake_slide', stSlide);","var pa = jointProgress('drawer', stSlide);");
fs.writeFileSync(process.argv[3],s);console.log('ok');
