// Bots in singleplayer (page side, MAIN world; bundled into guard.js after nix-guard.js).
//  - config: which teams are bots on your alliance and on the opposing alliance (localStorage "nixBots": {on, mine:[teams], theirs:[teams]})
//  - the game's physics worker is told about them: our Worker wrapper (nix-guard.js) calls __nixBotsHook(worker), which adds
//    `nixBots` [{team, alliance, start}] to the worker's prepare/create messages and `nixBotIn` {robotId: input} to its input messages.
//    The patches in tools/mod-build.js ("bots in singleplayer") add those robots to the match and feed their inputs to the engine.
//  - the runtime below computes each bot's input every frame from the game's view (window.__nixGame.view).
(function () {
  'use strict';
  if (window.__nixBots) return;
  var F = 16.540988, Y = 8.069326, KEY = 'nixBots', DEF = { on: false, mine: [], theirs: [] };
  var load = function () { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return Object.assign({}, DEF, c || {}); } catch (e) { return Object.assign({}, DEF); } };
  var cfg = load();
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } };
  var count = function () { return cfg.on ? cfg.mine.length + cfg.theirs.length : 0; };
  var modsOff = function () { try { return localStorage.getItem('nixModsOff') === '1'; } catch (e) { return false; } };

  // where the bots start: the same-alliance ones beside you (alternating sides), the opposing ones on the mirrored side of the field
  var starts = function (alliance, start) {
    var s = start || { fx: 1.5, fy: Y / 2, headingDeg: alliance === 'blue' ? 0 : 180 }, out = [], used = [s.fy];
    var spot = function (base, k) { var step = 1.7, sgn = k % 2 ? -1 : 1, y = base + sgn * step * Math.ceil((k + 1) / 2); y = Math.max(0.95, Math.min(Y - 0.95, y)); while (used.some(function (u) { return Math.abs(u - y) < 1.2; })) y = y > Y / 2 ? y - 1.3 : y + 1.3; used.push(y); return y; };
    cfg.mine.forEach(function (team, k) { out.push({ team: team, alliance: alliance, start: { fx: s.fx, fy: spot(s.fy, k), headingDeg: s.headingDeg } }); });
    var other = alliance === 'blue' ? 'red' : 'blue', mf = F - s.fx, mh = ((s.headingDeg + 180 + 540) % 360) - 180; used = [];
    cfg.theirs.forEach(function (team, k) { out.push({ team: team, alliance: other, start: { fx: mf, fy: spot(Y - s.fy, k), headingDeg: mh } }); });
    return out;
  };

  var inputs = null;           // {robotId: input} for the bots, refreshed every frame
  window.__nixBotsHook = function (w) {
    var pm = w.postMessage;
    w.postMessage = function (m, t) {
      try {
        if (m && !modsOff() && count() > 0) {
          if (m.t === 'prepare' || m.t === 'create') { m.nixBots = starts(m.alliance, m.start); window.__nixActive = true; }
          else if (m.t === 'input' && inputs) m.nixBotIn = inputs;
        }
      } catch (e) { }
      return pm.call(w, m, t);
    };
  };

  // ---- runtime ----
  var driver = null;           // set by the AI host (ext-bots-ai.js); until then a bot just sits
  var tick = function () {
    requestAnimationFrame(tick);
    try {
      var g = window.__nixGame, v = g && g.view;
      if (!v || !v.robots || !count() || modsOff()) { inputs = null; return; }
      var out = {}, any = false;
      for (var i = 0; i < v.robots.length; i++) { var r = v.robots[i]; if (r.id === (g.localId || 0) || r.local) continue; out[r.id] = driver ? driver(v, r, g) : { x: 0, y: 0, turn: 0 }; any = true; }
      inputs = any ? out : null;
    } catch (e) { try { (window.__nixMods.errors || []).push('bots: ' + String(e && e.message || e)); } catch (x) { } }
  };
  requestAnimationFrame(tick);

  window.__nixBots = {
    cfg: function () { return cfg; }, set: function (c) { cfg = Object.assign({}, DEF, c); save(); }, save: save, count: count,
    setDriver: function (d) { driver = d; }, starts: starts, inputs: function () { return inputs; }
  };
})();
