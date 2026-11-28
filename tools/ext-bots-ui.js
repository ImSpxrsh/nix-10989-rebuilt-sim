// Bots panel for the singleplayer setup screen (page side, bundled after ext-bots.js): a BOTS button in the bottom bar (a clone of the RULES button, so it
// looks like the game's own) that opens a panel to pick the bots on your alliance and on the opposing alliance. Config lives in window.__nixBots.
(function () {
  'use strict';
  if (!window.__nixBots || window.__nixBotsUI) return; window.__nixBotsUI = 1;
  var MAX = { mine: 2, theirs: 3 }, B = window.__nixBots, btn = null, panel = null, adding = null, query = '';
  var css = '#nix-bots-panel{position:fixed;inset:0;z-index:2147483000;background:rgba(5,6,8,.72);display:none;align-items:center;justify-content:center;font:500 13px/1.4 NixArchivo,"Segoe UI",system-ui,sans-serif;color:#f2f2f0}' +
    '#nix-bots-panel.open{display:flex}#nix-bots-panel *{box-sizing:border-box}' +
    '.nb-card{width:min(680px,94vw);max-height:88vh;overflow:auto;background:#0c0c0d;border:1px solid #28282c;padding:0}' +
    '.nb-head{display:flex;align-items:stretch;border-bottom:1px solid #28282c}.nb-head h3{margin:0;flex:1;padding:14px 16px;font:800 17px/1.1 NixArchivo,sans-serif;letter-spacing:.03em;text-transform:uppercase}' +
    '.nb-x{width:48px;border:0;border-left:1px solid #28282c;background:#151517;color:#f2f2f0;font:700 16px NixArchivo,sans-serif;cursor:pointer}.nb-x:hover{background:#1c1c1f}' +
    '.nb-sub{padding:10px 16px;color:#8a8a90;font:500 12px/1.45 ui-monospace,Consolas,monospace;border-bottom:1px solid #28282c}' +
    '.nb-on{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #28282c}.nb-on b{font:700 13px NixArchivo,sans-serif}' +
    '.nb-cols{display:grid;grid-template-columns:1fr 1fr}@media(max-width:620px){.nb-cols{grid-template-columns:1fr}}' +
    '.nb-col{padding:14px 16px 16px}.nb-col+.nb-col{border-left:1px solid #28282c}.nb-col h4{margin:0 0 10px;font:700 11px/1 ui-monospace,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:#8a8a90;display:flex;justify-content:space-between}' +
    '.nb-row{display:flex;align-items:stretch;border:1px solid #28282c;background:#151517;margin-bottom:6px}.nb-row .n{width:64px;display:grid;place-items:center;font:700 14px ui-monospace,Consolas,monospace;color:#fff;background:var(--c)}' +
    '.nb-row .t{flex:1;min-width:0;padding:7px 10px}.nb-row .t b{display:block;font:700 13px/1.2 NixArchivo,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nb-row .t small{display:block;color:#8a8a90;font:500 11px/1.3 ui-monospace,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.nb-row button{width:38px;border:0;border-left:1px solid #28282c;background:transparent;color:#8a8a90;cursor:pointer;font:700 14px NixArchivo,sans-serif}.nb-row button:hover{background:#1c1c1f;color:#f87171}' +
    '.nb-add{width:100%;padding:10px;border:1px dashed #3a3a40;background:transparent;color:#facc15;font:700 12px ui-monospace,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}.nb-add:hover{background:#151517;border-color:#facc15}.nb-add[disabled]{opacity:.35;cursor:default}' +
    '.nb-pick{border:1px solid #facc15;background:#111113;margin-top:6px}.nb-pick input{width:100%;border:0;border-bottom:1px solid #28282c;background:#151517;color:#f2f2f0;padding:9px 11px;font:500 13px NixArchivo,sans-serif;outline:0}' +
    '.nb-list{max-height:220px;overflow:auto}.nb-item{display:flex;gap:10px;align-items:baseline;padding:7px 11px;cursor:pointer;border-top:1px solid #1c1c1f}.nb-item:first-child{border-top:0}.nb-item:hover{background:#1c1c1f}.nb-item b{width:54px;flex:none;font:700 12px ui-monospace,Consolas,monospace;color:#facc15}.nb-item span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nb-item small{color:#55555b;font:500 10px ui-monospace,Consolas,monospace}' +
    '.nb-foot{padding:11px 16px;border-top:1px solid #28282c;color:#55555b;font:500 11px/1.4 ui-monospace,Consolas,monospace}' +
    '.nb-sw{appearance:none;width:42px;height:22px;background:#1c1c1f;border:1px solid #3a3a40;position:relative;cursor:pointer;flex:none}.nb-sw::after{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;background:#8a8a90;transition:transform .2s}.nb-sw:checked{background:#4ade80;border-color:#4ade80}.nb-sw:checked::after{transform:translateX(20px);background:#0c0c0d}';
  var st = document.createElement('style'); st.id = 'nix-bots-style'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var settings = function () { try { return JSON.parse(document.documentElement.getAttribute('data-nix-settings') || '{}'); } catch (e) { return {}; } };
  var roster = function () {
    var s = settings(), hide = { 10989: s.phoenix === false, 484: s.bruiser === false, 293: s.spike !== true }, seen = {};
    return (window.__nixRoster || []).filter(function (r) { if (!r || !r.number || seen[r.number] || hide[r.number]) return false; seen[r.number] = 1; return true; }).sort(function (a, b) { return a.number - b.number; });
  };
  var info = function (n) { var r = (window.__nixRoster || []).filter(function (x) { return x && x.number === n; })[0]; return { name: r ? (r.name || r.robotName || '') : '', region: r && r.region || '' }; };
  var used = function () { var c = B.cfg(); return c.mine.concat(c.theirs); };

  var render = function () {
    if (!panel) return; var c = B.cfg(), card = panel.firstChild; card.innerHTML = '';
    var head = el('div', 'nb-head'); head.appendChild(el('h3', null, 'Bots')); var x = el('button', 'nb-x', '✕'); x.onclick = function () { panel.classList.remove('open'); }; head.appendChild(x); card.appendChild(head);
    card.appendChild(el('div', 'nb-sub', 'AI robots that drive themselves (the FRSim AI by tdizzy56). Results are not submitted while bots are on.'));
    var on = el('div', 'nb-on'); on.appendChild(el('b', null, 'Bots on')); var sw = el('input', 'nb-sw'); sw.type = 'checkbox'; sw.checked = !!c.on; sw.onchange = function () { var k = B.cfg(); k.on = sw.checked; B.save(); refresh(); }; on.appendChild(sw); card.appendChild(on);
    var cols = el('div', 'nb-cols');
    [['mine', 'Your alliance', '#2563eb'], ['theirs', 'Opponents', '#dc2626']].forEach(function (d) {
      var key = d[0], col = el('div', 'nb-col'), h = el('h4', null, d[1]); h.appendChild(el('span', null, c[key].length + '/' + MAX[key])); col.appendChild(h);
      c[key].forEach(function (team, i) {
        var row = el('div', 'nb-row'), n = el('div', 'n', String(team)), t = el('div', 't'), inf = info(team), rm = el('button', null, '✕');
        n.style.setProperty('--c', d[2]); t.appendChild(el('b', null, inf.name || 'Team ' + team)); t.appendChild(el('small', null, inf.region)); rm.title = 'Remove'; rm.onclick = function () { var k = B.cfg(); k[key].splice(i, 1); B.save(); refresh(); };
        row.appendChild(n); row.appendChild(t); row.appendChild(rm); col.appendChild(row);
      });
      var add = el('button', 'nb-add', '+ Add bot'); add.disabled = c[key].length >= MAX[key]; add.onclick = function () { adding = adding === key ? null : key; query = ''; render(); }; col.appendChild(add);
      if (adding === key) {
        var pick = el('div', 'nb-pick'), inp = el('input'); inp.placeholder = 'Search team number or name'; inp.value = query; var list = el('div', 'nb-list');
        var fill = function () { list.innerHTML = ''; var q = query.trim().toLowerCase(), taken = used(), n = 0;
          roster().forEach(function (r) { var nm = String(r.name || r.robotName || ''); if (taken.indexOf(r.number) >= 0) return; if (q && String(r.number).indexOf(q) < 0 && nm.toLowerCase().indexOf(q) < 0) return; if (n++ > 60) return;
            var it = el('div', 'nb-item'); it.appendChild(el('b', null, String(r.number))); it.appendChild(el('span', null, nm)); it.appendChild(el('small', null, r.region || ''));
            it.onclick = function () { var k = B.cfg(); if (k[key].length < MAX[key]) { k[key].push(r.number); k.on = true; B.save(); } adding = null; refresh(); }; list.appendChild(it); });
          if (!n) list.appendChild(el('div', 'nb-item', 'No match')); };
        inp.oninput = function () { query = inp.value; fill(); }; pick.appendChild(inp); pick.appendChild(list); col.appendChild(pick); fill(); setTimeout(function () { inp.focus(); }, 0);
      }
      cols.appendChild(col);
    });
    card.appendChild(cols); card.appendChild(el('div', 'nb-foot', 'Bots start beside you and across the field. Changes apply to the next match you start. Singleplayer only.'));
  };
  var refresh = function () { render(); label(); };
  var label = function () { if (!btn) return; var c = B.cfg(), n = c.mine.length + c.theirs.length; btn.textContent = n && c.on ? 'BOTS · ' + c.mine.length + '+' + c.theirs.length : 'BOTS'; };

  var find = function (re) { var b = [].slice.call(document.querySelectorAll('button')); for (var i = 0; i < b.length; i++) if (re.test((b[i].innerText || '').trim()) && b[i].offsetParent) return b[i]; return null; };
  var tick = function () {
    try {
      var rules = find(/^rules$/i), start = find(/^start match$/i), setup = !!rules && !!start && /single\s*player/i.test(document.body.innerText || '');
      var off = false; try { off = localStorage.getItem('nixModsOff') === '1'; } catch (e) { }
      if (!setup || off) { if (btn) btn.style.display = 'none'; if (panel) panel.classList.remove('open'); return; }
      if (!btn || !btn.isConnected) {
        btn = rules.cloneNode(true); btn.id = 'nix-bots-btn'; btn.removeAttribute('disabled'); btn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (!panel) { panel = el('div'); panel.id = 'nix-bots-panel'; panel.appendChild(el('div', 'nb-card')); panel.addEventListener('mousedown', function (ev) { if (ev.target === panel) panel.classList.remove('open'); }); document.documentElement.appendChild(panel); } render(); panel.classList.add('open'); };
        document.documentElement.appendChild(btn); label();
      }
      var r = rules.getBoundingClientRect(); btn.style.cssText = 'position:fixed;z-index:2147482000;display:block;left:' + Math.round(r.left - r.width - 8) + 'px;top:' + Math.round(r.top) + 'px;width:' + Math.round(r.width) + 'px;height:' + Math.round(r.height) + 'px;margin:0';
      label();
    } catch (e) { }
  };
  setInterval(tick, 400);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel && panel.classList.contains('open')) { panel.classList.remove('open'); e.stopPropagation(); } }, true);
})();
