// Colour rules for the SPIKE (293) model. Shared by the viewer (index.html) and tools/recolour-293.js.
// A rule matches when EVERY field it has matches: part (regex on "Assembly > part name", case-insensitive), group (regex on the group name), pids (list of part ids).
// Rules apply in order and LATER rules win: general rules first, exceptions last.
// keep: true restores the model's own colour (used for the generated motor/electronics stand-ins).
// Effects: color "#rrggbb" | mul (multiply the colour so far).
// zone: {axis: "x"|"y"|"z"|"long"|"short", from: 0-1, to: 0-1} limits a rule to a slice of the part's own bounding box (a band on a motor, a label on the battery).
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.Colours293 = f(); })(this, function () {
  const hex = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) || 0); };
  function compile(rules) { return rules.map(r => { let part = null, group = null, bad = false; try { part = r.part ? new RegExp(r.part, 'i') : null; group = r.group ? new RegExp(r.group) : null; } catch (e) { bad = true; } return { r, part, group, pids: r.pids ? new Set(r.pids) : null, bad, col: r.color ? hex(r.color) : null }; }); }
  // the rules that apply to one part (cache this per part id)
  function partRules(comp, partName, group, pid) { return comp.filter(c => !c.bad && (c.part || c.group || c.pids) && (!c.part || c.part.test(partName)) && (!c.group || c.group.test(group)) && (!c.pids || c.pids.has(pid))); }
  // colour of one vertex: base [r,g,b] 0-255, p = [x,y,z], box = [minx,miny,minz,maxx,maxy,maxz] of its part
  function shade(list, base, p, box) {
    let col = base;
    for (const c of list) {
      const z = c.r.zone;
      if (z && box) { const d = [box[3] - box[0], box[4] - box[1], box[5] - box[2]]; let a = { x: 0, y: 1, z: 2 }[z.axis];
        if (a === undefined) { const o = [0, 1, 2].sort((i, j) => d[i] - d[j]); a = z.axis === 'short' ? o[0] : o[2]; }
        const tt = d[a] > 1e-6 ? (p[a] - box[a]) / d[a] : 0.5; if (tt < (z.from || 0) || tt > (z.to == null ? 1 : z.to)) continue; }
      if (c.r.keep) { col = base; continue; } if (c.col) col = c.col; if (c.r.mul != null) col = col.map(v => v * c.r.mul);
    }
    return col;
  }
  return { hex, compile, partRules, shade };
});
