(function () {
  // SPIKE (293) is on by default (turn it off in the mod menu)
  var KEY = 'nixSettings', DEF = { badge: true, phoenix: true, bruiser: true, spike: true, mods: true }, $ = function (id) { return document.getElementById(id); };
  var GKEY = 'nixGfx', GPRESETS = window.__nixGfxPresets || {};   // tools/gfx-presets.js
  var SITE = /^https:\/\/rebuilt\.frsim\.com\//, chrome_ = typeof chrome !== 'undefined' && chrome.storage ? chrome : null;
  function tab() { return new Promise(function (res) { chrome.tabs.query({ active: true, currentWindow: true }, function (t) { res(t && t[0]); }); }); }
  function load() { return new Promise(function (res) { chrome.storage.local.get([KEY, 'nixUpdate', GKEY], function (r) { var v = r && r[KEY]; if (v && !(v.v >= 2)) { if (v.spike === false) v.spike = true; v.v = 2; save(v); }   // same one-time migration as bridge.js
    res({ s: Object.assign({}, DEF, v, { v: 2 }), up: r && r.nixUpdate, g: r && r[GKEY] }); }); }); }
  function save(s) { var o = {}; o[KEY] = s; chrome.storage.local.set(o); }
  function saveGfx(g) { var o = {}; o[GKEY] = g; chrome.storage.local.set(o); }
  var changed = function () { $('hint').classList.add('show'); };
  var dim = function () { ['phoenix', 'bruiser', 'spike'].forEach(function (k) { $(k).closest('.robot').classList.toggle('off', !$(k).checked || !$('master').checked); }); };
  var cmp = function (a, b) { a = String(a).replace(/^v/, '').split('.').map(Number); b = String(b).replace(/^v/, '').split('.').map(Number); for (var i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); } return 0; };
  // status card: one line per patched part or model, with a mark
  function setStatus(k, text, lines) {
    var el = $('status'); el.className = k + (el.classList.contains('open') ? ' open' : ''); $('stext').textContent = text;
    var d = $('lines'); d.innerHTML = '';
    (lines || []).forEach(function (l) {
      var m = /^(OK|ERROR|UPDATE|rules:)\s*(.*)$/.exec(l), row = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span');
      var kind = m ? m[1] : '', rest = m ? m[2] : l;
      row.className = 'ln ' + (kind === 'OK' ? 'y' : kind === 'ERROR' ? 'n' : 'i'); b.textContent = kind === 'OK' ? 'OK' : kind === 'ERROR' ? '!!' : '--';
      if (kind === 'rules:') rest = 'Rules: ' + rest;
      var f = /^([\w-]+\.js)(.*)$/.exec(rest); if (f) { var c = document.createElement('span'); c.className = 'code'; c.textContent = f[1]; sp.appendChild(c); sp.appendChild(document.createTextNode(f[2])); } else sp.textContent = rest;
      row.appendChild(b); row.appendChild(sp); d.appendChild(row);
    });
    if (!d.children.length) d.innerHTML = '<div class="ln i"><b>--</b><span>No details yet.</span></div>';
  }
  async function init() {
    var ver = chrome.runtime.getManifest().version; $('ver').textContent = 'v' + ver + ' / REBUILT';
    var L = await load(), s = L.s;
    if (L.up && L.up.tag && cmp(L.up.tag, ver) > 0) { var u = $('update'); u.textContent = L.up.tag + ' →'; u.href = L.up.url; u.style.display = 'inline-flex'; }
    ['badge', 'phoenix', 'bruiser', 'spike'].forEach(function (k) { $(k).checked = s[k] !== false; $(k).onchange = function () { s[k] = $(k).checked; save(s); changed(); dim(); }; });
    // graphics overhaul: on/off plus a named look (the values the page-side tools/ext-gfx.js reads)
    var g = Object.assign({ on: false, preset: 'golden' }, L.g || {});
    $('gfx').checked = !!g.on; $('gfxpreset').value = g.preset || 'golden';
    $('gfx').onchange = function () {
      g = $('gfx').checked ? Object.assign({ on: true }, GPRESETS[$('gfxpreset').value]) : Object.assign({}, g, { on: false });
      saveGfx(g); changed();
    };
    $('gfxpreset').onchange = function () { g = Object.assign({}, GPRESETS[$('gfxpreset').value]); saveGfx(g); $('gfx').checked = true; changed(); };
    var en = await chrome.declarativeNetRequest.getEnabledRulesets(); $('master').checked = s.mods !== false && en.indexOf('nix') >= 0;
    $('master').onchange = async function () { s.mods = $('master').checked; save(s); await chrome.declarativeNetRequest.updateEnabledRulesets(s.mods ? { enableRulesetIds: ['nix'] } : { disableRulesetIds: ['nix'] }); changed(); dim(); };
    dim();
    $('status').onclick = function () { var o = !$('status').classList.contains('open'); $('status').classList.toggle('open', o); $('detail').classList.toggle('open', o); };
    var t = await tab();
    $('reload').onclick = function () { if (t && SITE.test(t.url || '')) chrome.tabs.reload(t.id, { bypassCache: true }); else chrome.tabs.create({ url: 'https://rebuilt.frsim.com/' }); window.close(); };
    $('open').onclick = function () { chrome.tabs.create({ url: 'https://rebuilt.frsim.com/' }); window.close(); };
    if (!t || !SITE.test(t.url || '')) { setStatus('warn', 'Open rebuilt.frsim.com to see the status', []); return; }
    try {
      var r = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: function () { return document.documentElement.getAttribute('data-nix-status'); } });
      var st = r && r[0] && r[0].result ? JSON.parse(r[0].result) : null;
      if (st) setStatus(st.k, st.t, st.d || []); else setStatus('warn', 'No status from the page yet: reload it', []);
    } catch (e) { setStatus('warn', 'Could not read the page status', [String(e && e.message || e)]); }
  }
  if (chrome_) init();
})();
