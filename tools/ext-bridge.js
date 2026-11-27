// Runs in the extension's isolated world: copies the mod menu's settings into an attribute on <html> so the page-side guard (MAIN world) can read them.
// The site re-renders its root element and can drop foreign attributes, so the attribute is put back every second.
(function () {
  var KEY = 'nixSettings', DEF = { badge: true, phoenix: true, bruiser: true, spike: true }, cur = DEF;
  function apply(s) { if (s) cur = Object.assign({}, DEF, s); try { var h = document.documentElement, v = JSON.stringify(cur); if (h.getAttribute('data-nix-settings') !== v) h.setAttribute('data-nix-settings', v); h.setAttribute('data-nix-ext-id', chrome.runtime.id); } catch (e) { } }
  apply(DEF);
  try {
    chrome.storage.local.get(KEY, function (r) { apply(r && r[KEY]); });
    chrome.storage.onChanged.addListener(function (c, area) { if (area === 'local' && c[KEY]) apply(c[KEY].newValue); });
  } catch (e) { }
  setInterval(apply, 1000);
})();
