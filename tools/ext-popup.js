(function () {
  var KEY = 'nixSettings', DEF = { badge: true, phoenix: true, bruiser: true, spike: true }, $ = function (id) { return document.getElementById(id); };
  var SITE = /^https:\/\/rebuilt\.frsim\.com\//;
  function tab() { return new Promise(function (res) { chrome.tabs.query({ active: true, currentWindow: true }, function (t) { res(t && t[0]); }); }); }
  function load() { return new Promise(function (res) { chrome.storage.local.get(KEY, function (r) { res(Object.assign({}, DEF, r && r[KEY])); }); }); }
  function save(s) { var o = {}; o[KEY] = s; chrome.storage.local.set(o); }
  async function init() {
    var s = await load();
    ['badge', 'phoenix', 'bruiser', 'spike'].forEach(function (k) { $(k).checked = s[k] !== false; $(k).onchange = function () { s[k] = $(k).checked; save(s); }; });
    var en = await chrome.declarativeNetRequest.getEnabledRulesets(); $('master').checked = en.indexOf('nix') >= 0;
    $('master').onchange = async function () { await chrome.declarativeNetRequest.updateEnabledRulesets($('master').checked ? { enableRulesetIds: ['nix'] } : { disableRulesetIds: ['nix'] }); try { var cs = (await chrome.storage.local.get('nixSettings')).nixSettings || {}; cs.mods = $('master').checked; await chrome.storage.local.set({ nixSettings: cs }); } catch (e) { } setStatus($('master').checked ? 'warn' : 'warn', $('master').checked ? 'Mods on: reload the page to apply' : 'Mods off: reload the page to apply', ''); };
    var t = await tab();
    $('reload').onclick = function () { if (t && SITE.test(t.url || '')) chrome.tabs.reload(t.id, { bypassCache: true }); else chrome.tabs.create({ url: 'https://rebuilt.frsim.com/' }); window.close(); };
    $('open').onclick = function () { chrome.tabs.create({ url: 'https://rebuilt.frsim.com/' }); window.close(); };
    if (!t || !SITE.test(t.url || '')) { setStatus('warn', 'Open rebuilt.frsim.com to see the mod status', ''); return; }
    try {
      var r = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: function () { return document.documentElement.getAttribute('data-nix-status'); } });
      var st = r && r[0] && r[0].result ? JSON.parse(r[0].result) : null;
      if (st) setStatus(st.k, st.t, (st.d || []).join('\n')); else setStatus('warn', 'No status from the page yet: reload it', '');
    } catch (e) { setStatus('warn', 'Could not read the page status', String(e && e.message || e)); }
  }
  function setStatus(k, text, detail) { var el = $('status'); el.className = k; el.textContent = text; var d = $('detail'); d.textContent = detail || ''; d.style.display = detail ? 'block' : 'none'; }
  init();
})();
