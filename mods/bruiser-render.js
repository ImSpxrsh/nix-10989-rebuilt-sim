/* Injected next to nix-render.js into the game's robot-builder module by tools/mod-build.js. `t` is the game's three.js namespace there.
 * __bruPost(result, spec, alliance) is called (from __nixPost) for team 484. It hides the game's own meshes except its bumper group (alliance colour and
 * the number 484 keep working), adds the CAD model of Bruiser, and animates it from the game's own joints, read every frame:
 *   swerve steer / wheel spin, turret yaw, hood angle, intake slide (drives the four-bar), and the roller spins.
 * Geometry comes from the model file's "game" section (written by tools/robot-build-484.js): CAD mm -> game metres is
 *   game = ( -(y - cy), z, -(x - cx) ) / 1000   (CAD +y is the intake side; a proper rotation, no mirroring).
 */
var __bruP = null, __bruGeo = {}, __bruLut = (function () { var a = new Float32Array(256); for (var i = 0; i < 256; i++) a[i] = Math.pow(i / 255, 2.2); return a; })();
function __bruLoad() { if (!__bruP) __bruP = Promise.all([fetch('/__nix/robot-484.json').then(function (r) { return r.json(); }), fetch('/__nix/robot-484.bin').then(function (r) { return r.arrayBuffer(); })]).then(function (a) { return { m: a[0], b: a[1] }; }); return __bruP; }
function __bruPost(R, c, H) {
  try {
    var G = new t.C9(); G.name = 'bruiser-model'; R.parts[0].add(G); globalThis.__bruR = R;
    var inG = function (o) { while (o) { if (o === G) return true; o = o.parent; } return false; };
    // the game's bumper is a group of meshes under the chassis part that is not itself one of the robot's parts: keep it visible
    var idx0 = function (n) { for (var i = 0; i < c.parts.length; i++) if (c.parts[i].name === n) return i; return -1; };
    var gameBumper = idx0('bumpers') >= 0 ? R.parts[idx0('bumpers')] : null;                      // the game's own bumper part (alliance colour and the number live here)
    var netPart = idx0('net') >= 0 ? R.parts[idx0('net')] : null;                                         // Bruiser has a net over its hopper: keep the game's net visible
    var inNet = function (o) { if (o.name === "hopper netting") return true; while (o) { if (o === netPart) return true; o = o.parent; } return false; };   // the net is a mesh named "hopper netting"
    var inBumper = function (o) { while (o) { if (o === gameBumper) return true; o = o.parent; } return false; };
    var hideGame = function () { R.root.traverse(function (o) { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && !inG(o) && !inBumper(o) && !inNet(o)) { o.visible = false; o.layers.disableAll(); o.layers.enable(31); } }); };
    hideGame();
    var idx = function (n) { for (var i = 0; i < c.parts.length; i++) if (c.parts[i].name === n) return i; return -1; };
    var jointProgress = function (name, st) {
      var i = idx(name); if (i < 0) return null; var j = c.joints && c.joints[i] && c.joints[i].joint; if (!j || j.type === 'fixed') return null; var lo = j.range[0], hi = j.range[1]; if (!(hi > lo) || !isFinite(hi - lo)) return null;
      var o = R.parts[i], ax = j.axis, ang;
      if (j.type === 'revolute') { var q = o.quaternion, s = q.w < 0 ? -1 : 1; ang = 2 * Math.atan2(s * (q.x * ax[0] + q.y * ax[1] + q.z * ax[2]), s * q.w); } else { var p = o.position, og = j.origin; ang = (p.x - og[0]) * ax[0] + (p.y - og[1]) * ax[1] + (p.z - og[2]) * ax[2]; }
      var v = (ang - lo) / (hi - lo); if (st.rest === undefined) st.rest = v; var far = st.rest < 0.5 ? 1 : 0; return Math.min(1, Math.abs(v - st.rest) / Math.max(1e-6, Math.abs(far - st.rest)));
    };
    var yawOf = function (name) { var i = idx(name); if (i < 0) return 0; var q = R.parts[i].quaternion, s = q.w < 0 ? -1 : 1; return 2 * Math.atan2(s * q.y, s * q.w); };
    var spinAngle = function (name) { var i = idx(name); if (i < 0) return null; var q = R.parts[i].quaternion, j = c.joints && c.joints[i] && c.joints[i].joint, ax = (j && j.axis) || [0, 0, 1], s = q.w < 0 ? -1 : 1; return 2 * Math.atan2(s * (q.x * ax[0] + q.y * ax[1] + q.z * ax[2]), s * q.w); };
    var wrap = function (d) { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    var __t0b = performance.now();
    __bruLoad().then(function (d) {
      var __tLoaded = performance.now();
      var M = d.m, B = d.b, GM = M.game, byName = {}; M.groups.forEach(function (g) { byName[g.name] = g; });
      var Std = __nixStdClass(); if (!Std) { __nixModsSet('484', 'failed: MeshStandardMaterial not found'); console.warn('bruiser model: MeshStandardMaterial not found'); return; }
      __nixModsSet('484', 'ok');
      var cx = GM.centreCad[0], cy = GM.centreCad[1];
      var V = function (x, y, z) { return new t.cE(x, y, z); };
      var mainMat = new Std({ vertexColors: true, roughness: 0.55, metalness: 0.2, flatShading: true, side: 2 });
      mainMat.onBeforeCompile = function (sh) {
        sh.uniforms.uNoEnv = { value: 0 }; mainMat.userData.uni = sh.uniforms;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNoEnv;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, min(metalnessFactor, 0.2), uNoEnv);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.85 * uNoEnv;');
      };
      var glassMat = new Std({ color: 0xd6ecf6, transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
      var toGame = function (g) { var n = g.vertices, src = new Float32Array(B, g.pos, n * 3), out = new Float32Array(n * 3); for (var i = 0; i < n; i++) { out[i * 3] = -(src[i * 3 + 1] - cy) / 1000; out[i * 3 + 1] = src[i * 3 + 2] / 1000; out[i * 3 + 2] = -(src[i * 3] - cx) / 1000; } return out; };
      var mesh = function (g) {
        var geo = __bruGeo[g.name];                                                                           // geometry is built once and shared by every robot build (picker preview, match, replay)
        if (!geo) {
          geo = new t.ld(); geo.setAttribute('position', new t.f5(toGame(g), 3));
          var cu = new Uint8Array(B, g.col, g.vertices * 3), cf = new Float32Array(g.vertices * 3), lut = __bruLut; for (var ci = 0; ci < cf.length; ci++) cf[ci] = lut[cu[ci]];
          geo.setAttribute('color', new t.f5(cf, 3)); geo.setIndex(new t.f5(new Uint32Array(B, g.idx, g.triangles * 3), 1));
          if (g.name === 'glass') geo.computeVertexNormals();                                                   // everything else is flat shaded: no normals needed
          __bruGeo[g.name] = geo;
        }
        var glass = g.name === 'glass'; var m = new t.kE(geo, glass ? glassMat : mainMat); if (glass) m.renderOrder = 2; else { m.castShadow = true; m.receiveShadow = true; } m.frustumCulled = false; return m;
      };
      var cad2g = function (p) { return V(-(p[1] - cy) / 1000, p[2] / 1000, -(p[0] - cx) / 1000); };       // CAD mm point -> game metres
      var dir2g = function (d) { return V(-d[1], d[2], -d[0]).normalize(); };                              // CAD direction -> game direction
      var neg = function (v) { return v.clone().multiplyScalar(-1); };
      var add = function (parent, name, off) { var g = byName[name]; if (!g) return null; var m = mesh(g); if (off) m.position.copy(off); parent.add(m); return m; };
      var spinners = [];                                                                                    // { grp, ax(Vector3), src (game part name), sign, acc, last }
      var addSpin = function (parent, name, parentOrigin, src, sign) {
        var sp = M.spinners && M.spinners[name], g = byName[name]; if (!sp || !g) return;
        var ctr = cad2g(sp.centre), p = new t.C9(); p.position.copy(ctr).sub(parentOrigin); var m = mesh(g); m.position.copy(neg(ctr)); p.add(m); parent.add(p);
        spinners.push({ grp: p, ax: dir2g(sp.axis), src: src, sign: sign || -1, acc: 0, last: null });
      };
      var spinsOf = function (re) { return M.groups.map(function (g) { return g.name; }).filter(function (n) { return re.test(n); }); };
      var ZERO = V(0, 0, 0);
      if (globalThis.__bruMarkers) { [[-0.7, 0xff0000], [0.7, 0x00ff00]].forEach(function (q) { var mk = new t.kE(new t.o1(0.05, 0.05, 0.6, 12), new Std({ color: q[1], emissive: q[1] })); mk.position.set(q[0], 0.3, 0); G.add(mk); }); var ml = new t.kE(new t.o1(0.05, 0.05, 0.6, 12), new Std({ color: 0x0000ff, emissive: 0x0000ff })); ml.position.set(0, 0.3, 0.6); G.add(ml); }
      // ---- static: body, glass ----
      add(G, 'body'); add(G, 'glass');
      // ---- bed pulleys, kickers, agitator: spin in place, driven by the game's floor / feed / conveyor rollers ----
      spinsOf(/^bed_pulley/).forEach(function (n) { addSpin(G, n, ZERO, 'floor_roller_1'); });
      spinsOf(/^kicker_wheel/).forEach(function (n) { addSpin(G, n, ZERO, 'feed_wheels'); });
      spinsOf(/^agitator_wheel/).forEach(function (n) { addSpin(G, n, ZERO, 'conveyor_wheel'); });
      // ---- swerve modules ----
      var swerves = [];
      GM.modules.forEach(function (mo) {
        var si = idx('swerve_' + mo.name + '_steer'), wi = idx('swerve_' + mo.name + '_wheel'), gs = byName['swerve' + mo.k + '_steer'], gw = byName['swerve' + mo.k + '_wheel']; if (si < 0 || wi < 0 || !gs || !gw) return;
        var cen = V(mo.steer[0], 0, mo.steer[2]), S = new t.C9(); S.position.copy(cen); G.add(S);
        var sm = mesh(gs); sm.position.copy(neg(cen)); S.add(sm);
        var Wg = new t.C9(); Wg.position.set(0, mo.wheelHeight, 0); S.add(Wg); var wm = mesh(gw); wm.position.copy(neg(cen)).sub(V(0, mo.wheelHeight, 0)); Wg.add(wm);
        var axG = V(mo.wheelAxis[0], mo.wheelAxis[1], mo.wheelAxis[2]).normalize();
        var align = Math.atan(-axG.x / (Math.abs(axG.z) < 1e-6 ? 1e-6 : axG.z));                            // turn the CAD module so its axle lies along the robot's lateral axis at zero steer
        var jx = c.joints && c.joints[wi] && c.joints[wi].joint, ga = (jx && jx.axis) || [0, 0, 1];
        var ca = Math.cos(align), sa = Math.sin(align), rx = axG.x * ca + axG.z * sa, rz = -axG.x * sa + axG.z * ca, sgn = (rx * ga[0] + axG.y * ga[1] + rz * ga[2]) < 0 ? -1 : 1;
        swerves.push({ S: S, Wg: Wg, ax: axG.clone().multiplyScalar(sgn), align: align, si: si, wi: wi, last: null, acc: 0 });
      });
      // ---- turret: yaw from the game's turret joint; our CAD pose is turned by alignDeg so the ball leaves out of the back at yaw 0, like the base robot ----
      var T = V(GM.turret.pivot[0], GM.turret.pivot[1], GM.turret.pivot[2]), theta = GM.turret.alignDeg * Math.PI / 180;
      var Tg = new t.C9(); Tg.position.copy(T); G.add(Tg);
      var Al = new t.C9(); Al.rotation.y = theta; Tg.add(Al);
      add(Al, 'turret', neg(T));
      var axleCad = V(GM.shooter.axleGame[0], GM.shooter.axleGame[1], GM.shooter.axleGame[2]);                // axle point in the CAD-pose game frame (before alignment)
      // the CAD-pose game position of the axle is stored before alignment; the aligned one is in axleAligned
      var axleAxis = V(GM.shooter.axisGame[0], GM.shooter.axisGame[1], GM.shooter.axisGame[2]).normalize();
      spinsOf(/^shooter_(wheel|urethane)/).forEach(function (n) { addSpin(Al, n, T, 'shooter_wheel'); });
      var Hd = new t.C9(); Hd.position.copy(axleCad).sub(T); Al.add(Hd);
      add(Hd, 'hood', neg(axleCad));
      spinsOf(/^hood_roller/).forEach(function (n) { addSpin(Hd, n, axleCad, 'backspin_wheels', 1); });
      // which way is "up" for the hood: rotate the hood's centroid about the axle and see whether it rises
      var hoodSign = 1; { var hg = byName.hood; if (hg) { var hb = hg.box, hc = cad2g([(hb[0] + hb[3]) / 2, (hb[1] + hb[4]) / 2, (hb[2] + hb[5]) / 2]).sub(axleCad), dl = axleAxis.clone().cross(hc); hoodSign = dl.y >= 0 ? 1 : -1; } }
      var hoodRange = (function () { var i = idx('hood'); var j = i >= 0 && c.joints[i] && c.joints[i].joint; return j && isFinite(j.range[1] - j.range[0]) ? j.range[1] - j.range[0] : 34 * Math.PI / 180; })();
      // ---- intake four-bar, driven by the game's intake slide ----
      var fb = GM.fourbar, RAD = Math.PI / 180;
      var armGroup = function (name, ar) { var P = cad2g([0, ar.pivot[0], ar.pivot[1]]); P.z = 0; var grp = new t.C9(); grp.position.copy(P); G.add(grp); var g = byName[name]; if (g) { var m = mesh(g); m.position.copy(neg(P)); grp.add(m); } return { grp: grp, P: P, Tip: (function () { var q = cad2g([0, ar.tip[0], ar.tip[1]]); q.z = 0; return q; })() }; };
      var aU = armGroup('intake_arm_upper', fb.upper), aL = armGroup('intake_arm_lower', fb.lower);
      var Fr = new t.C9(); Fr.position.copy(aL.Tip); G.add(Fr);
      add(Fr, 'intake_front', neg(aL.Tip));
      spinsOf(/^intake_roller/).forEach(function (n) { addSpin(Fr, n, aL.Tip, 'intake_roller_lower'); });
      var rot2 = function (v, a) { var ca = Math.cos(a), sa = Math.sin(a); return [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca]; };
      var setBar = function (pa) {
        var a = -fb.stowDeg * RAD * (1 - pa);                                                                // stowed = arms swung up and back, deployed = the CAD pose
        aU.grp.rotation.z = a; aL.grp.rotation.z = a;
        var tl = rot2([aL.Tip.x - aL.P.x, aL.Tip.y - aL.P.y], a), tu = rot2([aU.Tip.x - aU.P.x, aU.Tip.y - aU.P.y], a);
        var Tl2 = [aL.P.x + tl[0], aL.P.y + tl[1]], Tu2 = [aU.P.x + tu[0], aU.P.y + tu[1]];
        var beta = Math.atan2(Tu2[1] - Tl2[1], Tu2[0] - Tl2[0]) - Math.atan2(aU.Tip.y - aL.Tip.y, aU.Tip.x - aL.Tip.x);
        Fr.position.set(Tl2[0], Tl2[1], aL.Tip.z); Fr.rotation.z = beta;
      };
      var driver = G.children[0]; var nFrame = 0, tPrev = 0, t0v = performance.now(), seenPose = false, stSlide = {}, stHood = {};
      driver.onBeforeRender = function (renderer, scene) {
        if (mainMat.userData.uni) mainMat.userData.uni.uNoEnv.value = (scene && scene.environment) ? 0 : 1;
        var now = performance.now(); if (now - tPrev < 4) return; tPrev = now; if ((++nFrame % 20) === 1) hideGame();                     // the net and other late-built game meshes appear after the first frame
        Tg.rotation.y = yawOf('turret'); if (globalThis.__bruStatus) { globalThis.__bruStatus.yawDeg = +(Tg.rotation.y * 180 / Math.PI).toFixed(1); }
        var ph = jointProgress('hood', stHood); Hd.quaternion.setFromAxisAngle(axleAxis, hoodSign * (ph === null ? 0 : ph) * hoodRange);
        var pa = jointProgress('intake_slide', stSlide); if (globalThis.__bruStatus) { globalThis.__bruStatus.pa = pa; globalThis.__bruStatus.ph = ph; } if (pa !== null && pa > 0.02) seenPose = true; if (!seenPose && now - t0v > 900) pa = 1;   // setup preview: show the intake out
        setBar(pa === null ? 1 : pa);
        swerves.forEach(function (w) {
          var q = R.parts[w.si].quaternion, sg = q.w < 0 ? -1 : 1; w.S.rotation.y = w.align + 2 * Math.atan2(sg * q.y, sg * q.w);
          var a3 = spinAngle(c.parts[w.wi].name); if (a3 !== null) { if (w.last !== null) w.acc += wrap(a3 - w.last); w.last = a3; }
          w.Wg.quaternion.setFromAxisAngle(w.ax, w.acc);
        });
        spinners.forEach(function (s) { var a2 = spinAngle(s.src); if (a2 === null) return; if (s.last !== null) s.acc += wrap(a2 - s.last); s.last = a2; s.grp.quaternion.setFromAxisAngle(s.ax, s.sign * s.acc); });
      };
      globalThis.__bruStatus = { loadMs: Math.round(__tLoaded - __t0b), buildMs: Math.round(performance.now() - __tLoaded), firstBuildMs: (globalThis.__bruStatus && globalThis.__bruStatus.firstBuildMs) || Math.round(performance.now() - __tLoaded), swerves: swerves.length, spinners: spinners.length, hoodSign: hoodSign, hoodRangeDeg: hoodRange / RAD };
    }).catch(function (e) { __nixModsSet('484', 'failed: ' + String(e && e.message || e)); console.warn('bruiser model failed', e); });
  } catch (e) { console.warn('bruiser model setup failed', e); }
  return R;
}
