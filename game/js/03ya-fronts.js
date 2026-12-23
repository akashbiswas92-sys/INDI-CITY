/* =========================================================================
   LVS.Fronts — 🏚 what the buildings of a real place look like from outside
   (used by build() in js/03u-bharat.js for Mumbai; another city joins by
   adding a line to CITY below)
   Every building is given a TYPE by its name, size, height and place, and
   keeps it all over: grey basalt with cream stone trim, old lime plaster with
   timber shutters, 1930s art deco, a chawl with railed galleries, a concrete
   block of the 1970s-90s, a tower; the Taj Mahal Palace has its own.
   How it is drawn, cheaply enough for a phone:
   - A wall is a few big quads with ONE material for the whole place. Each
     3.2 m bay of each storey looks up, in a small table (a texture), which
     picture of a picture-array it shows, so every window can differ.
     Paint, streaks of rain, mould, peeling and dirt are worked out in metres
     by the shader, so no two walls repeat.
   - Shops, arcades and galleries have real depth: the shader looks through
     the opening at a room behind the wall.
   - What sticks out (balconies, grilles, shutters, awnings, air
     conditioners, pipes, washing, goods hung at a shop) is real geometry
     near you, in one instanced draw a kind; far off the picture carries it.
   - Cornices, copings, roof sheds and tanks are always there, one mesh a tile.
   All shop names are invented.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Fronts = (function () {
  var CITY = { mumbai: true }, BW = 3.2, FH = 3.2, st = null;
  function rng(s) { s = Math.max(1, Math.abs(s | 0) % 2147483646); return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function cv(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function pause() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function wants(key) { return !!CITY[key]; }

  /* ---------------- the pictures: one bay by one storey each, drawn in metres, y up ---------------- */
  var LAYERS = [], IX = {}, S = 256, pen = null, R = rng(5);
  function layer(name, fn) { IX[name] = LAYERS.length; LAYERS.push(fn); }
  // four sheets at once: colour, how much of it is paint (tinted by the building), relief, and glass / lit / opening
  function Pen(s) {
    var q = this; q.s = s; q.g = ctx(s); q.m = ctx(s); q.b = ctx(s); q.a = ctx(s);
    function ctx(w) { return cv(w, w).getContext("2d", { willReadFrequently: true }); }
    q.all = [q.g, q.m, q.b, q.a]; q.all.forEach(function (c) { c.setTransform(s / BW, 0, 0, -s / BW, 0, s); });
  }
  Pen.prototype.clear = function () { this.box(0, 0, BW, BW, { c: "#f2f0ea", t: 1, h: 110, a: [0, 0] }); };
  Pen.prototype.path = function (fn, o) {          // o: c colour, t paint 0..1, h relief 0..255, a [glass, light]
    var q = this, k; function d(x, f) { x.beginPath(); fn(x); x.fillStyle = f; x.fill(); }
    d(q.g, o.c); d(q.m, "rgb(" + (k = Math.round((o.t || 0) * 255)) + "," + k + "," + k + ")"); if (o.h !== undefined) d(q.b, "rgb(" + o.h + "," + o.h + "," + o.h + ")"); d(q.a, "rgb(" + (o.a ? o.a[0] : 0) + "," + (o.a ? o.a[1] : 0) + ",0)");
  };
  Pen.prototype.box = function (x0, y0, x1, y1, o) { this.path(function (g) { g.rect(x0, y0, x1 - x0, y1 - y0); }, o); };
  Pen.prototype.shade = function (x0, y0, x1, y1, a0, a1, side) { var g = this.g, l = side ? g.createLinearGradient(x0, 0, x1, 0) : g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, "rgba(16,14,12," + a0 + ")"); l.addColorStop(1, "rgba(16,14,12," + a1 + ")"); g.fillStyle = l; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  Pen.prototype.lines = function (L, w, o) { var q = this; L.forEach(function (l) { var dx = l[2] - l[0], dy = l[3] - l[1], n = Math.hypot(dx, dy) || 1, ax = -dy / n * w / 2, ay = dx / n * w / 2; q.path(function (g) { g.moveTo(l[0] + ax, l[1] + ay); g.lineTo(l[2] + ax, l[3] + ay); g.lineTo(l[2] - ax, l[3] - ay); g.lineTo(l[0] - ax, l[1] - ay); }, o); }); };
  function archPath(x0, y0, x1, ys, k) { var r = (x1 - x0) / 2, cx = (x0 + x1) / 2; k = k === undefined ? 1 : k; return function (g) { g.moveTo(x0, y0); g.lineTo(x0, ys); if (g.ellipse) g.ellipse(cx, ys, r, r * k, 0, Math.PI, 0, true); g.lineTo(x1, y0); g.closePath(); }; }
  Pen.prototype.clip = function (fn, body) { this.all.forEach(function (g) { g.save(); g.beginPath(); fn(g); g.clip(); }); body(); this.all.forEach(function (g) { g.restore(); }); };
  function pick(a) { return a[R() * a.length | 0]; }
  function speck(p, n, a) { for (var i = 0; i < n; i++) { p.g.fillStyle = "rgba(" + (R() < 0.7 ? "40,34,28," : "255,250,238,") + a * R() + ")"; var r = 0.02 + R() * 0.12; p.g.beginPath(); p.g.ellipse(R() * BW, R() * BW, r, r * (0.5 + R()), R() * 3, 0, 7); p.g.fill(); } }
  function drips(p, x0, x1, y, n, len) { for (var i = 0; i < n; i++) { var x = x0 + R() * (x1 - x0), l = len * (0.3 + R() * 0.8), w = 0.02 + R() * 0.09; p.shade(x, y - l, x + w, y, 0, 0.15 + R() * 0.32); } }

  // rubble basalt with cream pointing, the same sheet behind every bay so the courses run on
  var STONES = null;
  function stones() {
    if (STONES) return STONES; var r = rng(77), y = 0, jx = function (v) { return (r() - 0.5) * v; }; STONES = [];
    while (y < BW - 0.05) { var h = Math.min(BW - y, 0.2 + r() * 0.17), x0 = r() * 0.4; if (BW - y - h < 0.12) h = BW - y; for (var x = x0; x < BW + x0 - 0.02;) { var w = Math.min(BW + x0 - x, 0.16 + r() * r() * 0.5), v = 104 + r() * 42, wm = r() * 12; STONES.push({ x: x, w: w, y: y, h: h, c: "rgb(" + (v + wm | 0) + "," + (v * 0.965 + wm * 0.7 | 0) + "," + (v * 0.89 | 0) + ")", b: 120 + r() * 70 | 0, q: [jx(0.05), jx(0.05), jx(0.05), jx(0.05), jx(0.04), jx(0.04), jx(0.04), jx(0.04)], s: r() * 1e6 | 0 }); x += w; } y += h; } return STONES;
  }
  var SHEET = null;                               // (drawn once, then stamped)
  function basalt(p, x0, y0, x1, y1) {
    if (!SHEET) { SHEET = new Pen(p.s); rubble(SHEET, 0, 0, BW, BW); }
    p.clip(function (g) { g.rect(x0, y0, x1 - x0, y1 - y0); }, function () { p.all.forEach(function (g, i) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(SHEET.all[i].canvas, 0, 0); g.restore(); }); });
  }
  function rubble(p, x0, y0, x1, y1) {
    p.clip(function (g) { g.rect(x0, y0, x1 - x0, y1 - y0); }, function () {
      p.box(x0, y0, x1, y1, { c: "#a3998a", h: 100 }); stones().forEach(function (s) { [0, -BW].forEach(function (d) { var j = 0.011, X = s.x + d + j, Y = s.y + j, U = s.x + d + s.w - j, V = s.y + s.h - j, q = s.q, r = rng(s.s); if (U < x0 || X > x1) return;
        p.path(function (g) { g.moveTo(X + 0.02, Y + q[0] * 0.3); g.lineTo((X + U) / 2, Y + Math.abs(q[4]) * 0.4); g.lineTo(U - 0.02, Y + Math.abs(q[1]) * 0.4); g.lineTo(U, Y + 0.03); g.lineTo(U - Math.abs(q[5]) * 0.4, (Y + V) / 2); g.lineTo(U - 0.01, V - 0.03); g.lineTo(U - 0.03, V - Math.abs(q[2]) * 0.4); g.lineTo((X + U) / 2, V - Math.abs(q[6]) * 0.3); g.lineTo(X + 0.03, V - Math.abs(q[3]) * 0.4); g.lineTo(X, V - 0.04); g.lineTo(X + Math.abs(q[7]) * 0.4, (Y + V) / 2); g.closePath(); }, { c: s.c, h: s.b });
        for (var i = 0; i < 9; i++) { var px = X + 0.02 + r() * (U - X - 0.05), py = Y + 0.02 + r() * (V - Y - 0.05), z = 0.012 + r() * 0.03, k = r() < 0.55; p.g.fillStyle = k ? "rgba(30,27,24," + r() * 0.32 + ")" : "rgba(235,225,205," + r() * 0.22 + ")"; p.g.fillRect(px, py, z * 1.6, z); p.b.fillStyle = k ? "rgba(60,60,60,.5)" : "rgba(220,220,220,.4)"; p.b.fillRect(px, py, z * 1.8, z); } }); });
    });
  }
  var WOOD = ["#5a4230", "#6b4d33", "#46584c", "#3f5a63", "#7a6a50", "#4d3a2e"], CLOTH = ["#b9a88a", "#8c4a42", "#5d7480", "#a9b2a0", "#c08f4a", "#d8d0c0", "#6d5a78"], IRON = "#2b2a29";
  // what you see in an opening: a dark room, curtains, something on the sill, panes, or shutters
  function inside(p, x0, y0, x1, y1, mode, frame, cols, arch) {
    var w = x1 - x0, h = y1 - y0, i, lit = mode === "shut" ? 0 : 1; frame = frame || "#6b5a45"; cols = cols || 2;
    if (mode === "shut") { louvre(p, x0, y0, (x0 + x1) / 2 - 0.01, y1, frame); louvre(p, (x0 + x1) / 2 + 0.01, y0, x1, y1, frame); }
    else if (mode === "ply") { p.box(x0, y0, x1, y1, { c: "#8d6c45", h: 80 }); p.shade(x0, y0, x1, y1, 0.05, 0.4); p.lines([[x0 + w * 0.5, y0, x0 + w * 0.5, y1]], 0.02, { c: "#5a4229", h: 60 }); }
    else {
      p.box(x0, y0, x1, y1, { c: "#1b1c1e", h: 40, a: [mode === "open" ? 0 : 235, 255] });
      var g = p.g, l = g.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, "#26292c"); l.addColorStop(0.55, mode === "open" ? "#17171a" : "#454f57"); l.addColorStop(1, "#1a1c1f"); g.fillStyle = l; g.fillRect(x0, y0, w, h);
      if (mode === "curtain" || mode === "half") { var c = pick(CLOTH), cw = mode === "half" ? w * 0.34 : w; for (i = 0; i < 9; i++) { p.a.fillStyle = "rgb(60,255,0)"; p.a.fillRect(x0, y0, cw, h); g.fillStyle = c; g.globalAlpha = 0.62 + 0.3 * (i % 2); g.fillRect(x0 + cw * i / 9, y0, cw / 9 + 0.01, h); g.globalAlpha = 1; } p.shade(x0, y0, x1, y1, 0.1, 0.42); }
      if (mode === "net") { g.fillStyle = "rgba(214,214,204,.5)"; g.fillRect(x0, y0, w, h * 0.62); }
      for (i = 0; i <= cols; i++) p.box(x0 + (w - 0.05) * i / cols, y0, x0 + (w - 0.05) * i / cols + 0.05, y1, { c: frame, h: 92 }); p.box(x0, y0, x1, y0 + 0.06, { c: frame, h: 92 }); p.box(x0, y0 + h * 0.68, x1, y0 + h * 0.68 + 0.045, { c: frame, h: 92 }); if (!arch) p.box(x0, y1 - 0.05, x1, y1, { c: frame, h: 92 });
    }
    p.shade(x0, y1 - 0.45, x1, y1, 0, 0.62); p.shade(x0, y0, x0 + 0.16, y1, 0.45, 0, true); p.shade(x1 - 0.1, y0, x1, y1, 0, 0.3, true); return lit;
  }
  function louvre(p, x0, y0, x1, y1, c) { p.box(x0, y0, x1, y1, { c: c, h: 105 }); for (var y = y0 + 0.08; y < y1 - 0.08; y += 0.075) { p.g.fillStyle = "rgba(0,0,0,.42)"; p.g.fillRect(x0 + 0.06, y, x1 - x0 - 0.12, 0.03); p.g.fillStyle = "rgba(255,240,215,.16)"; p.g.fillRect(x0 + 0.06, y + 0.03, x1 - x0 - 0.12, 0.018); } p.shade(x0, y0, x0 + 0.05, y1, 0.3, 0, true); }
  function bars(p, x0, y0, x1, y1, c, step, hz) { var L = [], x, y; for (x = x0; x <= x1 + 0.001; x += step) L.push([x, y0, x, y1]); for (y = y0; y <= y1 + 0.001; y += hz || (y1 - y0) / 2) L.push([x0, y, x1, y]); p.lines(L, 0.026, { c: c, h: 140 }); }
  function ac(p, x, y) { p.box(x, y, x + 0.82, y + 0.56, { c: "#cfccc2", h: 210 }); p.path(function (g) { g.arc(x + 0.3, y + 0.28, 0.21, 0, 7); }, { c: "#4a4c4d", h: 150 }); p.shade(x, y - 0.3, x + 0.82, y, 0, 0.5); drips(p, x, x + 0.8, y, 4, 0.8); }
  function trim(p, x0, y0, x1, y1, h) { p.box(x0, y0, x1, y1, { c: "#fbf6ea", t: 0.9, h: h || 175 }); }
  function under(p, x0, x1, y, d, a) { p.shade(x0, y - d, x1, y, 0, a); }
  function string(p) { trim(p, 0, 0, BW, 0.16, 190); under(p, 0, BW, BW, 0.5, 0.42); }      // the course at floor level, and the shade under the next one
  function railing(p, x0, x1, y0, y1, c) { bars(p, x0, y0, x1, y1, c, 0.12, y1 - y0); }

  function arched(p, mode, frame, stone) {
    if (stone) basalt(p, 0, 0, BW, BW); string(p); trim(p, 0.72, 0.78, 2.48, 0.95, 220); p.path(archPath(0.74, 0.95, 2.46, 1.86), { c: "#fbf6ea", t: 0.9, h: 185 }); p.lines([[0.86, 1.86, 0.74, 1.86], [2.46, 1.86, 2.34, 1.86]], 0.09, { c: "#d9cfb8", t: 0.7, h: 215 });
    p.path(function (g) { g.moveTo(1.49, 2.4); g.lineTo(1.71, 2.4); g.lineTo(1.77, 2.78); g.lineTo(1.43, 2.78); }, { c: "#fffaf0", t: 0.9, h: 235 });
    p.clip(archPath(0.98, 0.95, 2.22, 1.84), function () { inside(p, 0.98, 0.95, 2.22, 2.5, mode, frame, 2, true); }); under(p, 0.72, 2.48, 0.78, 0.4, 0.42); drips(p, 0.75, 2.45, 0.78, 5, 0.6);
  }
  function hooded(p, mode, frame, stone, ped) {     // a square-headed window under a hood on brackets, or a pediment
    if (stone) basalt(p, 0, 0, BW, BW); string(p); trim(p, 0.8, 0.72, 2.4, 2.5, 180); trim(p, 0.7, 0.7, 2.5, 0.86, 225);
    if (ped) { p.path(function (g) { g.moveTo(0.68, 2.5); g.lineTo(1.6, 2.92); g.lineTo(2.52, 2.5); }, { c: "#fffaf0", t: 0.9, h: 230 }); p.shade(1, 2.52, 2.2, 2.62, 0.25, 0.1); } else trim(p, 0.68, 2.46, 2.52, 2.62, 235);
    under(p, 0.8, 2.4, 2.5, 0.3, 0.5); inside(p, 1, 0.86, 2.2, 2.34, mode, frame); under(p, 0.7, 2.5, 0.7, 0.4, 0.45); drips(p, 0.72, 2.48, 0.7, 6, 0.55);
  }
  function french(p, near, stone, iron, frame) {    // a tall pair of doors to a balcony
    if (stone) basalt(p, 0, 0, BW, BW); string(p); p.path(archPath(0.86, 0.1, 2.34, 2), { c: "#fbf6ea", t: 0.9, h: 180 }); p.clip(archPath(1.02, 0.1, 2.18, 1.98), function () { inside(p, 1.02, 0.1, 2.18, 2.6, pick(["open", "glass", "half"]), frame, 2, true); }); p.shade(0, 0.1, BW, 1.1, 0.5, 0.05);
    if (!near) { p.box(0.1, 0, 3.1, 0.16, { c: "#d5cbb5", t: 0.7, h: 235 }); railing(p, 0.14, 3.06, 0.16, 1.05, iron ? IRON : "#5b4332"); }
  }
  function boxbal(p, near) {                        // an old timber balcony, boarded in and glazed
    string(p); if (near) { p.box(0.3, 0.1, 2.9, 2.7, { c: "#241d18", h: 60 }); return; } var w = "#5d4635"; p.box(0.1, 0.04, 3.1, 2.75, { c: w, h: 200 }); p.box(0.02, 2.62, 3.18, 2.82, { c: "#4a3a2e", h: 235 }); for (var i = 0; i < 4; i++) { var x = 0.2 + i * 0.72; inside(p, x, 1.12, x + 0.6, 2.5, pick(["glass", "curtain", "open", "shut"]), "#6e5540", 1); for (var y = 0.16; y < 1; y += 0.1) p.box(x, y, x + 0.6, y + 0.04, { c: "#3b2c22", h: 170 }); } p.shade(0.1, 2.2, 3.1, 2.62, 0, 0.45);
  }
  /* upper storeys */
  ["glass", "half", "open", "shut"].forEach(function (m) { layer("st_arch_" + m, function (p) { arched(p, m, pick(WOOD), true); }); });
  ["glass", "curtain", "shut", "ply"].forEach(function (m) { layer("st_ped_" + m, function (p) { hooded(p, m, pick(["#7a6248", "#5a4636"]), true, true); }); });
  layer("st_bal", function (p) { french(p, false, true, true, "#5a4636"); }); layer("st_bal_n", function (p) { french(p, true, true, true, "#5a4636"); });
  layer("st_blank", function (p) { basalt(p, 0, 0, BW, BW); string(p); });
  layer("st_pier", function (p) { basalt(p, 0, 0, BW, BW); string(p); trim(p, 1.1, 0.16, 2.1, 3.2, 215); p.shade(1, 0.16, 1.1, 3.2, 0, 0.35, true); });
  ["shut", "half", "open"].forEach(function (m) { layer("pl_arch_" + m, function (p) { arched(p, m, pick(WOOD), false); }); });
  ["shut", "glass", "curtain", "net"].forEach(function (m) { layer("pl_hood_" + m, function (p) { hooded(p, m, pick(WOOD), false, false); }); });
  layer("pl_bal", function (p) { french(p, false, false, false, "#4f6257"); }); layer("pl_bal_n", function (p) { french(p, true, false, false, "#4f6257"); });
  layer("pl_box", function (p) { boxbal(p, false); }); layer("pl_box_n", function (p) { boxbal(p, true); });
  // art deco: long low windows, bands, thin eyebrow ledges
  function deco(p, mode, near) {
    [[0.1, 0.2], [0.34, 0.4], [0.5, 0.56]].forEach(function (b) { p.box(0, b[0], BW, b[1], { c: "#cfc3a8", t: 0.8, h: 165 }); }); under(p, 0, BW, BW, 0.35, 0.3); p.box(0.3, 0.84, 2.9, 0.94, { c: "#fffbf0", t: 0.85, h: 220 });
    p.box(0.36, 0.94, 2.84, 2.36, { c: "#e6dcc6", t: 0.6, h: 95 }); inside(p, 0.42, 0.98, 2.78, 2.32, mode, pick(["#d9d2c2", "#5f6b66", "#7c5a40"]), 4); p.box(0.1, 2.42, 3.1, 2.56, { c: "#fffbf0", t: 0.85, h: 240 }); under(p, 0.1, 3.1, 2.42, 0.4, 0.6); under(p, 0.3, 2.9, 0.84, 0.3, 0.4); drips(p, 0.3, 2.9, 0.84, 6, 0.6);
    if (mode === "grille" && !near) grid(p);
  }
  function grid(p) { bars(p, 0.5, 0.8, 2.7, 2.4, "#4a4642", 0.13, 0.4); p.box(0.45, 0.74, 2.75, 0.84, { c: "#55504a", h: 200 }); }
  ["glass", "curtain", "half", "net"].forEach(function (m) { layer("de_win_" + m, function (p) { deco(p, m); }); });
  function decobal(p, near) { p.box(0, 0.1, BW, 2.5, { c: "#cdc2ac", t: 0.85, h: 70 }); inside(p, 0.8, 0.1, 2.4, 2.3, pick(["half", "open"]), "#6e5b47", 3); p.shade(0, 0.1, BW, 2.6, 0.2, 0.55); p.box(0, 2.5, BW, 2.66, { c: "#fffbf0", t: 0.85, h: 230 }); if (!near) { p.box(0.02, 0, 3.18, 0.86, { c: "#f6efdf", t: 1, h: 215 }); [0.22, 0.42, 0.62].forEach(function (y) { p.box(0.02, y, 3.18, y + 0.05, { c: "#a99c84", t: 0.8, h: 170 }); }); p.lines([[0.02, 1.02, 3.18, 1.02]], 0.05, { c: "#7b7f7d", h: 200 }); drips(p, 0, 3.2, 0.2, 5, 0.2); } }
  layer("de_bal", function (p) { decobal(p, false); }); layer("de_bal_n", function (p) { decobal(p, true); });
  // a chawl: an open gallery along the whole front, every home's door on it (the depth is worked out in the shader)
  function gallery(p, near, stuff) {
    p.box(0, 0, BW, BW, { c: "#cbbda2", t: 0.7, h: 150 }); p.box(0, 0.14, BW, 2.72, { c: "#120f0d", h: 30, a: [255, 0] }); p.box(0, 0, BW, 0.14, { c: "#8d8069", t: 0.4, h: 220 }); p.box(1.52, 0.14, 1.68, 2.72, { c: "#5f4733", h: 215 }); p.box(0, 2.62, BW, 2.76, { c: "#553f2e", h: 220 }); under(p, 0, BW, BW, 0.3, 0.4);
    if (near) return; for (var x = 0.06; x < BW; x += 0.13) p.box(x, 0.14, x + 0.05, 1.08, { c: "#6b513b", h: 200 }); p.box(0, 1.04, BW, 1.13, { c: "#5a4330", h: 225 });
    if (stuff) for (x = 0.2; x < 2.8; x += 0.34) if (R() < 0.75) { var h = 0.4 + R() * 0.4; p.box(x, 1.95 - h, x + 0.28, 1.95, { c: pick(["#b85a4a", "#d6cfc0", "#4a6d8c", "#c99b3f", "#7d8f6a", "#a86a86", "#e4ded0"]), h: 215 }); }
  }
  layer("ch_gal", function (p) { gallery(p, false); }); layer("ch_gal2", function (p) { gallery(p, false, true); }); layer("ch_gal_n", function (p) { gallery(p, true); });
  layer("ch_shut", function (p) { gallery(p, true); p.box(0.06, 0.14, 1.52, 2.62, { c: "#6d5a45", h: 190 }); p.box(1.68, 0.14, 3.14, 2.62, { c: "#59685f", h: 190 }); [0.14, 1.76].forEach(function (x) { inside(p, x, 1.15, x + 1.3, 2.45, pick(["glass", "net", "curtain"]), "#cfc8b6", 3); for (var y = 0.24; y < 1.05; y += 0.13) p.box(x, y, x + 1.3, y + 0.05, { c: "rgba(20,16,12,.5)", h: 160 }); }); });
  // concrete frame of the 1970s-90s
  function rcc(p, k, near) {
    p.box(0, 0, BW, 0.38, { c: "#c9c2b4", t: 0.55, h: 200 }); p.box(0, 0.38, 0.17, BW, { c: "#cfc8ba", t: 0.55, h: 195 }); p.box(3.03, 0.38, BW, BW, { c: "#cfc8ba", t: 0.55, h: 195 }); p.shade(0.17, 0.38, 0.3, BW, 0.3, 0, true); under(p, 0.17, 3.03, BW, 0.4, 0.45);
    if (k === "bal") { p.box(0.17, 0.38, 3.03, 2.9, { c: "#b3a892", t: 0.8, h: 60 }); inside(p, 0.5, 0.38, 1.4, 2.4, "half", "#7a6048", 1); inside(p, 1.8, 1.2, 2.7, 2.35, "net", "#8b8f8e", 2); p.shade(0.17, 0.38, 3.03, 2.9, 0.25, 0.6); if (!near) { p.box(0.1, 0.1, 3.1, 0.42, { c: "#bdb5a5", t: 0.6, h: 225 }); railing(p, 0.17, 3.03, 0.42, 1.25, "#4f5a5c"); } return; }
    if (k === "bath") { p.box(1.2, 1.7, 2, 2.4, { c: "#d8d2c4", t: 0.5, h: 180 }); p.box(1.27, 1.77, 1.93, 2.33, { c: "#7d8a8c", h: 70, a: [160, 200] }); for (var y = 1.8; y < 2.3; y += 0.1) p.box(1.27, y, 1.93, y + 0.03, { c: "#c4cac8", h: 130 }); if (!near) { p.box(0.55, 0, 0.67, BW, { c: "#7b7870", h: 230 }); p.box(2.5, 0, 2.6, BW, { c: "#8d8a82", h: 220 }); } drips(p, 0.3, 2.8, 1.9, 12, 1.6); return; }
    p.box(0.6, 0.94, 2.6, 2.34, { c: "#d9d2c2", t: 0.5, h: 130 }); inside(p, 0.68, 1, 2.52, 2.28, k === "enc" ? "glass" : pick(["glass", "curtain", "net", "half"]), "#a9adab", 3); trim(p, 0.42, 2.4, 2.78, 2.54, 235); under(p, 0.42, 2.78, 2.4, 0.45, 0.6); drips(p, 0.6, 2.6, 0.95, 9, 0.9); p.shade(0.6, 0.6, 2.6, 0.94, 0, 0.3);
    if (k === "gr" && !near) grid(p); if (k === "ac" && !near) ac(p, 1.9, 0.42);
  }
  layer("rc_win", function (p) { rcc(p, "win"); }); layer("rc_win2", function (p) { rcc(p, "win"); }); layer("rc_gr", function (p) { rcc(p, "gr"); }); layer("rc_gr_n", function (p) { rcc(p, "gr", true); }); layer("rc_ac", function (p) { rcc(p, "ac"); }); layer("rc_ac_n", function (p) { rcc(p, "ac", true); });
  layer("rc_bal", function (p) { rcc(p, "bal"); }); layer("rc_bal_n", function (p) { rcc(p, "bal", true); }); layer("rc_bath", function (p) { rcc(p, "bath"); }); layer("rc_bath_n", function (p) { rcc(p, "bath", true); });
  // a tower
  function tower(p, k) { p.box(0, 0, BW, 0.62, { c: "#ded9ce", t: 0.8, h: 190 }); inside(p, 0.1, 0.62, 3.1, 2.75, k ? "glass" : "net", "#5c6266", k ? 2 : 4); under(p, 0, BW, BW, 0.3, 0.35); if (k === 2) { p.box(0, 0.05, BW, 0.5, { c: "#e8e3d8", t: 0.8, h: 230 }); p.box(0, 0.5, BW, 1.15, { c: "#7f959c", h: 200, a: [170, 0] }); } drips(p, 0, BW, 0.6, 8, 0.6); }
  layer("to_a", function (p) { tower(p, 0); }); layer("to_b", function (p) { tower(p, 1); }); layer("to_c", function (p) { tower(p, 2); });
  // blind walls and wall tops
  layer("bl_a", function (p) { speck(p, 26, 0.12); under(p, 0, BW, BW, 0.12, 0.2); }); layer("bl_pipe", function (p) { speck(p, 20, 0.12); p.box(1.2, 0, 1.31, BW, { c: "#6f6a62", h: 225 }); p.box(1.95, 0, 2.03, BW, { c: "#847f76", h: 215 }); p.lines([[1.25, 2.2, 1.99, 2.5]], 0.08, { c: "#847f76", h: 215 }); p.shade(1.31, 0, 1.45, BW, 0.35, 0, true); drips(p, 1, 2.4, 2.5, 9, 2.4); });
  function par(p, k) {                              // the lowest 0.8 m only
    p.box(0, 0, BW, BW, { c: "#efe8d8", t: 1, h: 120 }); var x;
    if (k === 1) { p.box(0, 0.12, BW, 0.62, { c: "#2a2622", h: 40 }); for (x = 0.08; x < BW; x += 0.267) p.path(function (g) { g.ellipse(x + 0.09, 0.26, 0.085, 0.16, 0, 0, 7); g.rect(x + 0.05, 0.12, 0.08, 0.5); }, { c: "#efe8d6", t: 0.9, h: 190 }); p.box(2.98, 0, 3.2, 0.8, { c: "#efe8d6", t: 0.9, h: 200 }); }
    if (k === 2) for (x = 0.1; x < 3; x += 0.62) { p.box(x, 0.16, x + 0.5, 0.6, { c: "#d3c8b2", t: 0.9, h: 85 }); p.shade(x, 0.45, x + 0.5, 0.6, 0, 0.35); }
    drips(p, 0, BW, 0.78, 14, 0.7);
  }
  layer("pa_plain", function (p) { par(p, 0); }); layer("pa_bal", function (p) { par(p, 1); }); layer("pa_pan", function (p) { par(p, 2); });
  // the Taj: basalt, white-edged; arches below, balconied bays, small square lights at the top
  layer("tj_arch", function (p) { arched(p, "half", "#e9e3d5", true); }); layer("tj_glass", function (p) { arched(p, "glass", "#e9e3d5", true); });
  layer("tj_bal", function (p) { basalt(p, 0, 0, BW, BW); string(p); p.box(0.2, 0.1, 3, 2.7, { c: "#f4efe2", h: 190 }); [0.34, 1.24, 2.14].forEach(function (x) { p.clip(archPath(x, 0.1, x + 0.74, 2.05), function () { inside(p, x, 0.1, x + 0.74, 2.5, "glass", "#d9d2c0", 1, true); }); }); p.box(0.1, 0, 3.1, 0.95, { c: "#efe9da", h: 230 }); bars(p, 0.2, 0.14, 3, 0.8, "#8f8a7e", 0.12, 0.33); under(p, 0, BW, 2.9, 0.4, 0.3); });
  layer("tj_bal_n", function (p) { basalt(p, 0, 0, BW, BW); string(p); p.box(0.2, 0.1, 3, 2.7, { c: "#f4efe2", h: 190 }); [0.34, 1.24, 2.14].forEach(function (x) { p.clip(archPath(x, 0.1, x + 0.74, 2.05), function () { inside(p, x, 0.1, x + 0.74, 2.5, "glass", "#d9d2c0", 1, true); }); }); });
  layer("tj_top", function (p) { basalt(p, 0, 0, BW, BW); string(p); [0.5, 1.8].forEach(function (x) { p.box(x - 0.1, 0.75, x + 1, 2.45, { c: "#f4efe2", h: 190 }); inside(p, x, 0.85, x + 0.9, 2.35, "glass", "#d9d2c0", 2); }); p.box(0, 2.72, BW, 2.9, { c: "#f4efe2", h: 220 }); });
  /* ground floors. Opening: red 255 where the wall is open (these bays have a room behind them in the table) */
  function piers(p, w) { p.shade(w, 0, w + 0.14, 2.4, 0.4, 0, true); p.box(0, 0, w, BW, { c: "#e6ddcb", t: 0.9, h: 200 }); p.box(BW - w, 0, BW, BW, { c: "#e6ddcb", t: 0.9, h: 200 }); p.shade(0, 0, w, 0.7, 0.45, 0); p.shade(BW - w, 0, BW, 0.7, 0.45, 0); }
  function open(p, x0, y0, x1, y1) { p.box(x0, y0, x1, y1, { c: "#141210", h: 30, a: [255, 0] }); }
  function roller(p, x0, y0, x1, y1, c) { p.box(x0, y0, x1, y1, { c: c, h: 100 }); for (var y = y0; y < y1; y += 0.085) { p.g.fillStyle = "rgba(0,0,0,.34)"; p.g.fillRect(x0, y, x1 - x0, 0.03); p.g.fillStyle = "rgba(255,255,255,.2)"; p.g.fillRect(x0, y + 0.045, x1 - x0, 0.02); p.b.fillStyle = "#8c8c8c"; p.b.fillRect(x0, y + 0.03, x1 - x0, 0.04); } p.shade(x0, y1 - 0.5, x1, y1, 0, 0.45); p.shade(x0, y0, x1, y0 + 0.5, 0.35, 0); for (var i = 0; i < 12; i++) { p.g.fillStyle = "rgba(110,60,30," + R() * 0.3 + ")"; p.g.fillRect(x0 + R() * (x1 - x0), y0 + R() * R() * (y1 - y0), 0.05 + R() * 0.2, 0.04 + R() * 0.25); } }
  layer("sh_open", function (p) { open(p, 0.14, 0.1, 3.06, 2.5); piers(p, 0.14); p.box(0.14, 0, 3.06, 0.12, { c: "#6c675f", h: 190 }); p.box(0.14, 2.3, 3.06, 2.52, { c: "#5d6264", h: 160 }); });
  layer("sh_half", function (p) { open(p, 0.14, 0.1, 3.06, 2.5); roller(p, 0.14, 1.75, 3.06, 2.5, "#6f7f86"); piers(p, 0.14); p.box(0.14, 0, 3.06, 0.12, { c: "#6c675f", h: 190 }); });
  layer("sh_glass", function (p) { open(p, 0.14, 0.1, 1.05, 2.5); p.box(1.05, 0.1, 3.06, 0.55, { c: "#7b6a55", h: 150 }); open(p, 1.12, 0.55, 3, 2.42); p.lines([[1.08, 0.1, 1.08, 2.5], [2.05, 0.55, 2.05, 2.45], [3.02, 0.1, 3.02, 2.5]], 0.07, { c: "#b9bab6", h: 170 }); piers(p, 0.14); });
  layer("sh_roll", function (p) { roller(p, 0.14, 0.06, 3.06, 2.5, "#7c868a"); piers(p, 0.14); p.box(1.45, 0.22, 1.75, 0.34, { c: "#3b3c3c", h: 170 }); });
  layer("sh_roll2", function (p) { roller(p, 0.14, 0.06, 3.06, 2.5, "#4f6f86"); piers(p, 0.14); p.g.save(); p.g.scale(1, -1); p.g.fillStyle = "rgba(235,232,220,.75)"; p.g.font = "700 0.3px sans-serif"; p.g.textAlign = "center"; p.g.fillText("NO PARKING", 1.6, -1.35, 2.4); p.g.restore(); });
  // arcades of the colonial fronts: an open walk behind arches
  function arcade(p, stone) { if (stone) basalt(p, 0, 0, BW, BW); p.path(archPath(0.24, 0, 2.96, 1.5, 0.92), { c: "#fbf6ea", t: 0.8, h: 205 }); for (var i = 0; i < 9; i++) { var a = Math.PI * (i + 0.5) / 9; p.lines([[1.6 + Math.cos(a) * 1.13, 1.5 + Math.sin(a) * 1.02, 1.6 + Math.cos(a) * 1.36, 1.5 + Math.sin(a) * 1.25]], 0.02, { c: "#a89c84", t: 0.7, h: 150 }); } p.path(archPath(0.5, 0, 2.7, 1.5, 0.9), { c: "#141210", h: 30, a: [255, 0] }); trim(p, 0.1, 1.42, 0.5, 1.56, 225); trim(p, 2.7, 1.42, 3.1, 1.56, 225); trim(p, 0.06, 0, 0.5, 0.3, 215); trim(p, 2.7, 0, 3.14, 0.3, 215); p.shade(0, 0, BW, 0.6, 0.35, 0); trim(p, 0, 2.86, BW, 3.05, 215); }
  layer("ar_st", function (p) { arcade(p, true); }); layer("ar_pl", function (p) { arcade(p, false); });
  // off the main streets
  function low(p, k, stone) {
    if (stone) basalt(p, 0, 0, BW, BW); p.box(0, 0, BW, 0.5, { c: stone ? "#8d8678" : "#a0968a", t: 0.25, h: 170 }); p.shade(0, 0, BW, 0.6, 0.28, 0); under(p, 0, BW, BW, 0.3, 0.35);
    if (k === 0) { trim(p, 0.82, 0.86, 2.38, 2.42, 185); inside(p, 0.96, 1, 2.24, 2.3, pick(["glass", "net"]), "#6b5a45", 2); bars(p, 0.96, 1, 2.24, 2.3, IRON, 0.11, 0.43); under(p, 0.8, 2.4, 0.86, 0.3, 0.4); drips(p, 0.8, 2.4, 0.86, 7, 0.7); }
    if (k === 1) { trim(p, 0.86, 0.9, 2.34, 2.45, 185); inside(p, 1, 1, 2.2, 2.32, "shut", pick(WOOD)); drips(p, 0.8, 2.4, 0.9, 7, 0.7); }
    if (k === 2) { p.box(0.4, 0.05, 2.8, 2.4, { c: "#4c5a57", h: 60 }); p.lines([[1.6, 0.05, 1.6, 2.4]], 0.05, { c: "#2f3836", h: 120 }); bars(p, 0.46, 1.4, 2.74, 2.34, "#36413f", 0.12, 0.47); p.shade(0.4, 1.8, 2.8, 2.4, 0, 0.5); drips(p, 0.4, 2.8, 1.2, 8, 1); }
  }
  layer("gr_bar", function (p) { low(p, 0); }); layer("gr_shut", function (p) { low(p, 1); }); layer("gr_gate", function (p) { low(p, 2); }); layer("gr_blank", function (p) { low(p, 3); speck(p, 20, 0.12); }); layer("gs_bar", function (p) { low(p, 0, true); }); layer("gs_blank", function (p) { low(p, 3, true); });
  /* the rooms behind the openings, seen from the front. From IX.bk_walk on they run on sideways (no side walls) */
  function shop(p, wall, fn) { p.box(0, 0, BW, BW, { c: wall, h: 128 }); p.box(0, 0, BW, 0.25, { c: "#8b8272" }); fn(p.g, function (x, y, w, h, c) { p.g.fillStyle = c; p.g.fillRect(x, y, w, h); }); p.g.fillStyle = "#fffbe8"; p.g.fillRect(0.5, 2.72, 0.9, 0.05); p.g.fillRect(1.9, 2.72, 0.9, 0.05); p.shade(0, 0, BW, 1, 0.35, 0); for (var i = 0; i < 26; i++) { var q = R() * 2.4; p.shade(R() * 3, q, R() * 3, q + 0.3 + R() * 0.5, 0.0, 0.16 * R()); } }
  function hue(s, l, h) { var a = R(); if (h === undefined) h = a < 0.3 ? R() * 34 : a < 0.5 ? 38 + R() * 16 : a < 0.65 ? 205 + R() * 20 : a < 0.75 ? 100 + R() * 50 : a < 0.83 ? 330 + R() * 20 : -1; return h < 0 ? "hsl(40,14%," + (l + 28) + "%)" : "hsl(" + (h | 0) + "," + (s * (0.5 + R() * 0.5) | 0) + "%," + Math.min(86, l * (0.75 + R() * 0.6)) + "%)"; }      // tins and packets: reds, yellows, some blue, much off-white
  function shelves(b, y0, y1, step, item) { for (var y = y0; y < y1; y += step) { b(0.05, y - 0.05, 3.1, 0.05, "#6e5138"); b(0.05, y - 0.1, 3.1, 0.05, "rgba(0,0,0,.45)"); for (var x = 0.08; x < 3.05;) x += item(x, y, step); } }
  layer("bk_kirana", function (p) { shop(p, "#4d4034", function (g, b) { shelves(b, 0.95, 2.6, 0.33, function (x, y) { var w = 0.1 + R() * 0.14, h = 0.17 + R() * 0.12, c = hue(62, 48); for (var i = 0; i < 1 + R() * 3; i++) { b(x, y, w - 0.01, h, c); b(x, y + h * 0.35, w - 0.01, h * 0.25, "rgba(255,255,240,.75)"); x += w; } return 0.012; }); for (var i = 0; i < 6; i++) { b(0.1 + i * 0.5, 0.25, 0.44, 0.4, "#b59a6d"); g.fillStyle = pick(["#d8b06a", "#e6ddc8", "#8a5a34", "#c98a3a"]); g.beginPath(); g.ellipse(0.32 + i * 0.5, 0.65, 0.2, 0.09, 0, 0, 7); g.fill(); } }); });
  layer("bk_cloth", function (p) { shop(p, "#e2d6bd", function (g, b) { shelves(b, 1.35, 2.65, 0.4, function (x, y) { var c = hue(55, 42), i; for (i = 0; i < 5; i++) b(x, y + i * 0.06, 0.4, 0.052, i % 2 ? c : hue(50, 50)); return 0.44; }); for (var i = 0; i < 9; i++) { var c = hue(62, 40), x = 0.1 + i * 0.34; b(x, 0.3, 0.28, 0.95, c); b(x, 0.35, 0.28, 0.08, "#d9a942"); b(x + 0.18, 0.3, 0.03, 0.95, "rgba(0,0,0,.3)"); } }); });
  layer("bk_mobile", function (p) { shop(p, "#e9ecee", function (g, b) { for (var i = 0; i < 9; i++) for (var j = 0; j < 5; j++) { b(0.12 + i * 0.34, 1 + j * 0.34, 0.26, 0.29, hue(40, 55)); b(0.17 + i * 0.34, 1.04 + j * 0.34, 0.13, 0.2, "#20242a"); } b(0.05, 0.25, 3.1, 0.65, "#4a5a66"); b(0.1, 0.6, 3, 0.24, "#aebfc8"); }); });
  layer("bk_sweets", function (p) { shop(p, "#c9d3c2", function (g, b) { b(0.1, 0.25, 3, 0.95, "#8a3b2c"); for (var j = 0; j < 2; j++) for (var i = 0; i < 8; i++) { var c = pick(["#c98a28", "#d9caa6", "#a85a24", "#7f9a48", "#c9a544", "#8a4420"]), X = 0.16 + i * 0.365, Y = 0.5 + j * 0.36; b(X, Y, 0.33, 0.24, "#5b5148"); for (var q = 0; q < 24; q++) { b(X + 0.015 + (q % 6) * 0.052, Y + 0.02 + (q / 6 | 0) * 0.052, 0.044, 0.042, c); b(X + 0.015 + (q % 6) * 0.052, Y + 0.05 + (q / 6 | 0) * 0.052, 0.044, 0.012, "rgba(255,245,215,.4)"); } } b(0.1, 1.2, 3, 0.05, "#d9dcd8"); shelves(b, 1.65, 2.6, 0.45, function (x, y) { b(x, y, 0.16, 0.2 + R() * 0.08, pick(["#a83a32", "#c49a34", "#ddd6c6", "#4f7f5c", "#8a3f5c"])); b(x + 0.02, y + 0.07, 0.12, 0.07, "rgba(250,244,225,.8)"); return 0.18; }); }); });
  layer("bk_medical", function (p) { shop(p, "#eef0ec", function (g, b) { shelves(b, 0.7, 2.6, 0.24, function (x, y) { var w = 0.05 + R() * 0.1; b(x, y, w, 0.1 + R() * 0.08, pick(["#ffffff", "#d9e6ee", "#3f7fb0", "#d2574a", "#6fae86", "#e8c86a", "#c7d0d6"])); return w + 0.012; }); b(0.05, 0.25, 3.1, 0.45, "#3d7f6a"); }); });
  layer("bk_books", function (p) { shop(p, "#5b4a3a", function (g, b) { shelves(b, 0.35, 2.6, 0.32, function (x, y) { var w = 0.025 + R() * 0.04; b(x, y, w, 0.18 + R() * 0.08, hue(45, 30 + R() * 35)); return w + 0.004; }); }); });
  layer("bk_shoes", function (p) { shop(p, "#d8cfc0", function (g, b) { shelves(b, 0.5, 2.6, 0.27, function (x, y) { var c = pick(["#6b3f22", "#2b2623", "#a86f3c", "#c9453a", "#ddd6c8", "#3f5876"]); g.fillStyle = c; g.beginPath(); g.ellipse(x + 0.12, y + 0.05, 0.11, 0.05, 0.12, 0, 7); g.fill(); b(x + 0.16, y + 0.03, 0.06, 0.09, c); return 0.26; }); }); });
  layer("bk_cafe", function (p) { shop(p, "#b8a47e", function (g, b) { b(0.1, 1.6, 1.2, 0.85, "#2d2a27"); for (var i = 0; i < 6; i++) b(0.2, 1.7 + i * 0.12, 0.5 + R() * 0.4, 0.04, "#e8e2d0"); b(1.6, 1.5, 1.4, 0.05, "#5d4430"); for (i = 0; i < 9; i++) b(1.65 + i * 0.15, 1.55, 0.1, 0.24, hue(45, 45)); [[0.3, 0.7], [1.3, 0.7], [2.3, 0.7]].forEach(function (q) { b(q[0], q[1], 0.7, 0.06, "#e4dcca"); b(q[0] + 0.3, 0.1, 0.07, 0.6, "#3a3029"); b(q[0] - 0.12, 0.45, 0.05, 0.7, "#4b3524"); b(q[0] + 0.75, 0.45, 0.05, 0.7, "#4b3524"); }); }); });
  layer("bk_side", function (p) { shop(p, "#6e5d4a", function (g, b) { shelves(b, 0.7, 2.6, 0.36, function (x, y) { var w = 0.1 + R() * 0.14; b(x, y, w, 0.14 + R() * 0.14, hue(48, 44)); return w + 0.015; }); }); });
  function walk(p, wall, fn) { p.box(0, 0, BW, BW, { c: wall, h: 128 }); p.shade(0, 1.6, BW, BW, 0, 0.5); p.shade(0, 0, BW, 0.6, 0.4, 0); fn(); }
  function homeDoor(p, x, c, w) { p.box(x - 0.08, 0, x + 0.98, 2.2, { c: "#c9bfa9" }); p.box(x, 0, x + 0.9, 2.12, { c: c }); p.g.fillStyle = "rgba(0,0,0,.3)"; [[0.1, 0.2, 0.3, 0.7], [0.5, 0.2, 0.3, 0.7], [0.1, 1.1, 0.3, 0.8], [0.5, 1.1, 0.3, 0.8]].forEach(function (q) { p.g.fillRect(x + q[0], q[1], q[2], q[3]); }); if (w) { p.box(w, 0.95, w + 1, 2.05, { c: "#2a2c2e" }); for (var i = 0; i < 9; i++) { p.g.fillStyle = "#6a5a48"; p.g.fillRect(w + i * 0.12, 0.95, 0.03, 1.1); } p.g.fillStyle = "rgba(190,160,110,.55)"; p.g.fillRect(w, 1.1, 0.4, 0.9); } }
  layer("bk_walk", function (p) { walk(p, "#a8b49c", function () { homeDoor(p, 0.3, "#6b4a30", 1.75); }); }); layer("bk_walk2", function (p) { walk(p, "#b9a988", function () { homeDoor(p, 1.9, "#3f5f66", 0.4); p.g.fillStyle = "#c94a3a"; p.g.fillRect(1.5, 0.05, 0.2, 0.3); }); });
  layer("bk_arc", function (p) { walk(p, "#b7a88c", function () { p.box(0.7, 0.1, 2.5, 2.3, { c: "#33302b" }); homeDoor(p, 1.15, "#5b3f2a", 0); p.g.fillStyle = "#e8e2d2"; p.g.fillRect(0.3, 2.42, 1.5, 0.3); p.g.fillStyle = "#7a2f28"; p.g.fillRect(0.36, 2.48, 1.38, 0.18); }); }); layer("bk_arc2", function (p) { walk(p, "#9f9681", function () { p.box(0.4, 0.1, 2.8, 2.4, { c: "#5d686b" }); for (var y = 0.1; y < 2.4; y += 0.09) { p.g.fillStyle = "rgba(0,0,0,.3)"; p.g.fillRect(0.4, y, 2.4, 0.03); } }); });

  /* all of it packed into two picture-arrays: colour + paint, and relief + glass + light */
  var TEX = null, noise = null;
  async function textures() {
    if (TEX) return TEX; var N = LAYERS.length, big = LVS.Quality && LVS.Quality.effective() === "high", D = 128; S = big ? 512 : 256; if (big) D = 256;
    var col = new Uint8Array(S * S * 4 * N), dat = new Uint8Array(D * D * 4 * N), small = cv(D, D).getContext("2d", { willReadFrequently: true }), small2 = cv(D, D).getContext("2d", { willReadFrequently: true }), t0 = performance.now(); pen = new Pen(S); R = rng(9001);
    for (var n = 0; n < N; n++) {
      pen.clear(); LAYERS[n](pen); var a = pen.g.getImageData(0, 0, S, S).data, m = pen.m.getImageData(0, 0, S, S).data, o = n * S * S * 4, x, y, i, j;
      for (y = 0; y < S; y++) for (x = 0, i = y * S * 4, j = o + (S - 1 - y) * S * 4; x < S; x++, i += 4, j += 4) { col[j] = a[i]; col[j + 1] = a[i + 1]; col[j + 2] = a[i + 2]; col[j + 3] = m[i]; }
      small.drawImage(pen.b.canvas, 0, 0, D, D); small2.drawImage(pen.a.canvas, 0, 0, D, D); var h = small.getImageData(0, 0, D, D).data, e = small2.getImageData(0, 0, D, D).data; o = n * D * D * 4;
      for (y = 0; y < D; y++) for (x = 0; x < D; x++) { i = (y * D + x) * 4; var xl = Math.max(0, x - 1), xr = Math.min(D - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(D - 1, y + 1), dx = (h[(y * D + xr) * 4] - h[(y * D + xl) * 4]) / 70, dy = (h[(yu * D + x) * 4] - h[(yd * D + x) * 4]) / 70, l = Math.sqrt(dx * dx + dy * dy + 1); j = o + ((D - 1 - y) * D + x) * 4; dat[j] = (-dx / l * 0.5 + 0.5) * 255; dat[j + 1] = (-dy / l * 0.5 + 0.5) * 255; dat[j + 2] = e[i]; dat[j + 3] = e[i + 1]; }
      if (performance.now() - t0 > 180) { await pause(); t0 = performance.now(); }
    }
    function arr(d, s, srgb) { var t = new THREE.DataArrayTexture(d, s, s, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
    pen = SHEET = null; TEX = { col: arr(col, S, true), dat: arr(dat, D, false) }; return TEX;
  }
  // clouds at four grains in one small tile: broad stains, streaks, patches, dust
  function clouds() {
    if (noise) return noise; var N = 256, d = new Uint8Array(N * N * 4), ch, i, x, y, r = rng(321);
    for (ch = 0; ch < 4; ch++) { var A = new Float32Array(N * N), amp = 1, f = [4, 16, 8, 64][ch], sum = 0; for (var oc = 0; oc < 4 && f <= 128; oc++, f *= 2, amp *= 0.52) { var L = new Float32Array(f * f); for (i = 0; i < L.length; i++) L[i] = r(); sum += amp; for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = x * f / N, v = y * f / N, a = u | 0, b = v | 0, s = u - a, t = v - b; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); var a1 = (a + 1) % f, b1 = (b + 1) % f; A[y * N + x] += amp * ((L[b * f + a] * (1 - s) + L[b * f + a1] * s) * (1 - t) + (L[b1 * f + a] * (1 - s) + L[b1 * f + a1] * s) * t); } } for (i = 0; i < N * N; i++) d[i * 4 + ch] = Math.max(0, Math.min(255, (A[i] / sum - 0.5) * 390 + 128)); }
    noise = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 4; noise.needsUpdate = true; return noise;
  }

  /* ---------------- the wall material ---------------- */
  var VHEAD = "attribute vec4 aW; attribute vec4 aC; varying vec2 fU; varying vec4 fW; flat varying vec4 fC; varying vec3 fP; varying vec3 fN;\n";
  var FHEAD = "uniform highp sampler2DArray tCol; uniform highp sampler2DArray tDat; uniform highp sampler2D tTab; uniform sampler2D tNoi; uniform highp sampler2DArray sTex; uniform vec4 uNear; uniform vec3 uBk;\n" +
    "varying vec2 fU; varying vec4 fW; flat varying vec4 fC; varying vec3 fP; varying vec3 fN; vec3 gNor = vec3(0.0, 0.0, 1.0); float gRough = 0.92; float gMetal = 0.0; vec3 gGlow = vec3(0.0);\n";
  // fU: bays, storeys. fW: metres along, metres above the pavement, metres below the top, bay width. fC: where in the table, bays, storeys, seed (its whole part: how old, 0 new … 9)
  var BODY = [
    "{ vec3 paint = vColor.rgb; float age = floor(fC.w) / 9.0, seed = fract(fC.w) * 37.0;",
    " vec2 wm = vec2(fW.x + seed * 7.3, fP.y); if (fC.x < -0.5) wm = fP.xz;",
    " vec4 n1 = texture2D(tNoi, wm * vec2(0.017, 0.023) + seed), n2 = texture2D(tNoi, wm * vec2(0.31, 0.021) + seed * 1.7), n3 = texture2D(tNoi, wm * 0.11 + seed);",
    " float grain = dot(textureGrad(sTex, vec3(wm * 0.55, fC.x < -0.5 ? 8.0 : 6.0), dFdx(wm) * 0.55, dFdy(wm) * 0.55).rgb, vec3(0.6667));",
    " vec3 c; float mask = 1.0, hole = 0.0;",
    " if (fC.x < -0.5) {",                       // a flat roof: patched waterproofing, puddle marks, joints
    "  c = paint * (0.72 + 0.5 * n3.b) * mix(0.75, 1.15, n1.r); float pa = smoothstep(0.60, 0.64, texture2D(tNoi, wm * 0.043 + seed * 3.0).r); c = mix(c, c * vec3(0.62, 0.63, 0.66), pa); vec2 jt = abs(fract(wm / 3.6) - 0.5); c *= 1.0 - 0.25 * smoothstep(0.485, 0.497, max(jt.x, jt.y)); c = mix(c, vec3(0.055, 0.06, 0.045), 0.5 * smoothstep(0.55, 0.8, n3.r)); c *= 0.55 + 0.45 * grain;",
    " } else {",
    "  vec2 cell = vec2(clamp(floor(fU.x), 0.0, fC.y - 1.0), clamp(floor(fU.y), 0.0, fC.z - 1.0)); vec2 f = clamp(fU - cell, vec2(0.0), vec2(1.0)); int ti = int(fC.x + cell.y * fC.y + cell.x + 0.5);",
    "  vec4 tb = texelFetch(tTab, ivec2(ti & 255, ti >> 8), 0) * 255.0; float rnd = fract(tb.a * 0.618034 + cell.y * 0.37), flip = step(127.5, tb.a); f.x = mix(f.x, 1.0 - f.x, flip);",
    "  vec2 gx = dFdx(fU), gy = dFdy(fU); float lay = distance(fP, uNear.xyz) < uNear.w ? tb.g : tb.r;",
    "  vec4 a = textureGrad(tCol, vec3(f, lay), gx, gy), d = textureGrad(tDat, vec3(f, lay), gx, gy); mask = a.a; gNor = vec3((d.r * 2.0 - 1.0) * (1.0 - 2.0 * flip), d.g * 2.0 - 1.0, 0.0); gNor.z = sqrt(max(0.1, 1.0 - dot(gNor.xy, gNor.xy)));",
    "  float foot = step(fU.y, 0.0); a = mix(a, vec4(0.27, 0.255, 0.235, 0.0), foot); mask *= 1.0 - foot;",
    // the paint: faded unevenly, patched, peeling to grey render where the damp sits
    "  float damp = clamp(exp(-fW.z * 0.42) * 0.9 + exp(-fW.y * 1.1) * 0.55 + 0.5 * n1.g - 0.1, 0.0, 1.0) * age;",
    "  vec3 pc = paint * mix(0.74, 1.16, n1.r) * mix(vec3(1.0), vec3(1.05, 1.0, 0.9), n3.b); float ptch = smoothstep(0.66, 0.68, n1.b) * age; pc = mix(pc, pc * vec3(1.16, 1.12, 1.04) + 0.02, ptch * 0.6);",
    "  float peel = smoothstep(0.73, 0.76, n3.b * 0.72 + n2.b * 0.16 + damp * 0.3) * step(0.25, age); pc = mix(pc, vec3(0.29, 0.265, 0.235) * (0.7 + 0.5 * n3.a), peel);",
    "  c = a.rgb * mix(vec3(0.62), pc, mask) * (0.48 + 0.46 * grain);",
    // rain: black mould in streaks from the top and under every ledge
    "  float st = smoothstep(0.50, 0.86, n2.g * 0.75 + n2.r * 0.35 + damp * 0.22) * (0.2 + 0.8 * clamp(exp(-fW.z * 0.22) + 0.35 * f.y, 0.0, 1.0)); float dirt = clamp(st * (0.32 + 0.75 * age) + smoothstep(0.62, 1.05, damp + n3.r * 0.35) * 0.62, 0.0, 0.88);",
    "  float glass = 0.0; if (tb.b < 0.5) glass = d.b; dirt *= 1.0 - 0.75 * glass; c = mix(c, vec3(0.052, 0.05, 0.043) + c * 0.12, dirt); c *= mix(0.56, 1.0, smoothstep(0.0, 1.1, fW.y + n3.b * 0.5 - 0.2));",
    "  gRough = mix(0.93, 0.13, glass); gMetal = glass * 0.3; c = mix(c, c * 1.25 + 0.012, glass);",
    "  float lit = step(0.52, fract(rnd * 7.13)); gGlow = vec3(1.0, 0.72, 0.4) * mix(0.75, 1.15, rnd) * d.a * lit * step(tb.b, 0.5);",
    // through the opening: a box of a room, 1.7 m deep (a gallery: 1.25), no side walls where it runs on
    "  if (tb.b > 0.5) { hole = d.b; if (hole > 0.02) { vec3 T = normalize(vec3(fN.z, 0.0, -fN.x)), ray = normalize(fP + uBk - cameraPosition); float dn = -dot(ray, fN); if (dn > 0.02) {",
    "   bool walk = tb.b > WALK - 0.5; float dep = walk ? 1.25 : 1.7, cw = fW.w; vec2 p = vec2((fU.x - cell.x) * cw, clamp(fU.y - cell.y, 0.0, 1.0) * 3.2), v = vec2(dot(ray, T), ray.y) / dn; float t = dep; int side = 0;",
    "   float ty = v.y > 0.0 ? (2.8 - p.y) / v.y : (0.08 - p.y) / min(v.y, -1e-4); if (ty < t) { t = max(ty, 0.0); side = v.y > 0.0 ? 3 : 2; } if (!walk) { float tx = v.x > 0.0 ? (cw - 0.1 - p.x) / v.x : (0.1 - p.x) / min(v.x, -1e-4); if (tx < t) { t = max(tx, 0.0); side = 1; } }",
    "   vec2 q = p + v * t; vec3 r; vec2 bx = vec2(3.2 / cw, 1.0) * 0.0 + 1.0; if (side == 0) r = textureGrad(tCol, vec3(fract(q.x / cw + (walk ? 0.0 : floor(rnd * 8.0) * 0.125)), q.y / 3.2, tb.b), gx * bx * 1.3, gy * bx * 1.3).rgb; else if (side == 1) r = textureGrad(tCol, vec3(0.1 + t * 0.4, q.y / 3.2, SIDE), gx * 1.6, gy * 1.6).rgb * 0.7; else if (side == 2) r = vec3(0.30, 0.27, 0.23) * (0.6 + 0.6 * grain); else r = vec3(0.42, 0.4, 0.36);",
    "   float deep = t / dep; r *= walk ? mix(0.6, 0.34, deep) : mix(0.62, 0.92, deep) * (side == 3 ? 0.55 : 1.0); r *= mix(0.45, 1.0, smoothstep(0.0, 0.35, 1.0 - abs(q.y / 3.2 - 0.42) * 1.5)); c = mix(c, r, hole); gRough = 0.95; gNor = mix(gNor, vec3(0.0, 0.0, 1.0), hole); gGlow = (walk ? 0.25 * lit : 1.0) * r * hole * vec3(2.6, 2.2, 1.7); } } }",
    " }",
    " if (!gl_FrontFacing && fC.x > -0.5) { c = vec3(0.1); gGlow = vec3(0.0); } diffuseColor.rgb = c; }"
  ].join("\n");
  function wallMat(F) {
    var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
    F.uni = { tCol: { value: TEX.col }, tDat: { value: TEX.dat }, tTab: { value: null }, tNoi: { value: clouds() }, sTex: { value: LVS.Surface.tex() }, uNear: { value: new THREE.Vector4(0, 0, 0, 0) }, uBk: { value: new THREE.Vector3(F.P.ox, 0, F.P.oz) } };
    m.onBeforeCompile = function (s) {
      Object.keys(F.uni).forEach(function (k) { s.uniforms[k] = F.uni[k]; });
      s.vertexShader = VHEAD + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n fU = uv; fW = aW; fC = aC; fP = position; fN = normal;");
      s.fragmentShader = FHEAD + s.fragmentShader.replace("#include <color_fragment>", BODY.replace(/WALK/g, IX.bk_walk + ".0").replace(/SIDE/g, IX.bk_side + ".0"))
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = gMetal;")
        .replace("#include <normal_fragment_maps>", "if (fC.x > -0.5) { vec3 T = normalize(mat3(viewMatrix) * vec3(fN.z, 0.0, -fN.x)), U = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)); normal = normalize(T * gNor.x + U * gNor.y + normal * gNor.z); }")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= gGlow; ");
    };
    m.customProgramCacheKey = function () { return "fronts"; }; return m;
  }

  /* ---------------- geometry pens ---------------- */
  function WBuf() { this.p = []; this.u = []; this.c = []; this.w = []; this.k = []; this.i = []; this.n = []; this.roof = null; }
  WBuf.prototype.quad = function (P, n, col, U, W, K) { var b = this.p.length / 3; for (var i = 0; i < 4; i++) { this.p.push(P[i][0], P[i][1], P[i][2]); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); this.u.push(U[i][0], U[i][1]); this.w.push(W[i][0], W[i][1], W[i][2], W[i][3]); this.k.push(K[0], K[1], K[2], K[3]); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  // (the roof's polygon is laid by flat() of js/03u-bharat.js)
  WBuf.prototype.v = function (x, y, z, u, v, c) { this.p.push(x, y, z); this.n.push(0, 1, 0); this.c.push(c.r, c.g, c.b); this.u.push(0, 0); this.w.push(0, 0, 0, 3.2); this.k.push(-1, 1, 1, this.roof || 5.3); return this.p.length / 3 - 1; };
  WBuf.prototype.mesh = function (m) { if (!this.i.length) return null; var g = new THREE.BufferGeometry(), f = function (n, a, s) { g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); }; f("position", this.p, 3); f("normal", this.n, 3); f("uv", this.u, 2); f("color", this.c, 3); f("aW", this.w, 4); f("aC", this.k, 4); g.setIndex(this.i); g.computeBoundingSphere(); return own(new THREE.Mesh(g, m), true); };
  function own(m, cast) { m.castShadow = !!cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noEdit = true; return m; }
  var LAY = null;
  // solid pieces with the colour, the shade and the kind of surface in the corners
  function Pb() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.F = null; }
  function hx(h) { return typeof h === "number" ? new THREE.Color(h) : h; }
  Pb.prototype.face = function (P, col, kind, sh) {  // any flat polygon; sh: a shade for each corner
    col = hx(col); var b = this.p.length / 3, a = P[0], q = P[1], r = P[P.length - 1], ux = q[0] - a[0], uy = q[1] - a[1], uz = q[2] - a[2], vx = r[0] - a[0], vy = r[1] - a[1], vz = r[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, F = this.F, k = LAY[kind]; 
    for (var i = 0; i < P.length; i++) { var s = sh === undefined ? 1 : sh.length ? sh[i] : sh, e = P[i]; if (F) { this.p.push(F.x + F.c * e[0] + F.s * e[2], F.y + e[1], F.z - F.s * e[0] + F.c * e[2]); this.n.push((F.c * nx + F.s * nz) / l, ny / l, (F.c * nz - F.s * nx) / l); } else { this.p.push(e[0], e[1], e[2]); this.n.push(nx / l, ny / l, nz / l); } this.c.push(col.r * s, col.g * s, col.b * s); this.m.push(k); if (i > 1) this.i.push(b, b + i - 1, b + i); }
  };
  Pb.prototype.box = function (x0, x1, y0, y1, z0, z1, col, kind, o) { // o: "f" front only sides…; the back is left out unless o has "b"
    o = o || ""; var t = 1, u = 0.45, s0 = 0.62, s1 = 0.9, f0 = 0.8, f1 = 1;
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, kind, [f0, f0, f1, f1]); if (o.indexOf("s") < 0) { this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], col, kind, [s0, s0, s1, s1]); this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], col, kind, [s0, s0, s1, s1]); }
    if (o.indexOf("t") < 0) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], col, kind, t); if (o.indexOf("u") < 0) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], col, kind, u); if (o.indexOf("b") >= 0) this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], col, kind, [f0, f0, f1, f1]);
  };
  // a thin bar: two crossed strips seen from any side
  Pb.prototype.bar = function (a, b, w, col, kind) { var v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = Math.abs(v[1]) > Math.abs(v[0]) + Math.abs(v[2]), h = w / 2, A = up ? [[h, 0, 0], [0, 0, h]] : Math.abs(v[0]) > Math.abs(v[2]) ? [[0, h, 0], [0, 0, h]] : [[0, h, 0], [h, 0, 0]]; for (var i = 0; i < 2; i++) { var d = A[i]; this.face([[a[0] - d[0], a[1] - d[1], a[2] - d[2]], [a[0] + d[0], a[1] + d[1], a[2] + d[2]], [b[0] + d[0], b[1] + d[1], b[2] + d[2]], [b[0] - d[0], b[1] - d[1], b[2] - d[2]]], col, kind, i ? 0.75 : 1); } };
  Pb.prototype.tube = function (x, z, y0, y1, r, n, col, kind) { for (var i = 0; i < n; i++) { var a = i / n * 6.2832, b = (i + 1) / n * 6.2832, ca = Math.cos(a) * r, sa = Math.sin(a) * r, cb = Math.cos(b) * r, sb = Math.sin(b) * r; this.face([[x + cb, y0, z + sb], [x + ca, y0, z + sa], [x + ca, y1, z + sa], [x + cb, y1, z + sb]], col, kind, 0.8 + 0.2 * sa / r); } };
  Pb.prototype.disc = function (x, y, z, r, n, col, kind, up) { var P = []; for (var i = 0; i < n; i++) { var a = i / n * 6.2832; P.push(up ? [x + Math.cos(a) * r, y, z - Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]); } this.face(P, col, kind, 1); };
  Pb.prototype.geo = function () { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("aMat", new THREE.Float32BufferAttribute(this.m, 1)); g.setIndex(this.i); return g; };

  /* ---------------- what sticks out: one bay wide, the wall at z 0, the floor at y 0 ---------------- */
  var KIND = {}, KN = [], WH = 0xffffff, IRN = 0x24221f, RUST = 0x5a3a28, WD = 0x54402f;
  function kind(name, reach, shadow, fn) { KIND[name] = { reach: reach, shadow: shadow, fn: fn }; KN.push(name); }
  function clothes(b, y, z, n, seed) { var r = rng(seed), C = [0xb04a3a, 0xd9d2c0, 0x3f6a8f, 0xc7962f, 0x6f8a5c, 0x9c5f7f, 0xe6e0d2, 0x37507a]; b.bar([-1.4, y, z], [1.4, y, z], 0.015, 0x9a9488, "paint"); for (var i = 0; i < n; i++) { var x = -1.3 + i * 2.6 / n, w = 0.2 + r() * 0.16, h = 0.35 + r() * 0.45, c = C[r() * 8 | 0], k = r() * 0.06; b.face([[x, y - h, z + 0.05 + k], [x + w, y - h * (0.85 + r() * 0.2), z - 0.02], [x + w, y, z], [x, y, z]], c, "cloth", [0.75, 0.85, 1, 1]); } }
  kind("arch", 1, false, function (b) {             // the stone frame of an arched window: keystone, imposts, sill on brackets
    var n = 9, i, P = function (a, r, z) { return [Math.cos(a) * r, 1.86 + Math.sin(a) * r, z]; }; for (i = 0; i < n; i++) { var a = Math.PI * i / n, c = Math.PI * (i + 1) / n; b.face([P(a, 0.62, 0.1), P(a, 0.84, 0.1), P(c, 0.84, 0.1), P(c, 0.62, 0.1)], WH, "stone", 1); b.face([P(c, 0.62, 0), P(a, 0.62, 0), P(a, 0.62, 0.1), P(c, 0.62, 0.1)], WH, "stone", 0.45); b.face([P(a, 0.84, 0), P(c, 0.84, 0), P(c, 0.84, 0.1), P(a, 0.84, 0.1)], WH, "stone", 0.95); }
    [-1, 1].forEach(function (s) { b.box(s > 0 ? 0.62 : -0.84, s > 0 ? 0.84 : -0.62, 0.95, 1.86, 0, 0.1, WH, "stone", "tu"); b.box(s * 0.73 - 0.14, s * 0.73 + 0.14, 1.8, 1.92, 0, 0.16, WH, "stone"); b.box(s * 0.68 - 0.07, s * 0.68 + 0.07, 0.6, 0.8, 0, 0.14, WH, "stone", "t"); }); b.box(-0.9, 0.9, 0.79, 0.95, 0, 0.22, WH, "stone"); b.box(-0.11, 0.11, 2.42, 2.82, 0, 0.18, WH, "stone");
  });
  kind("hood", 1, false, function (b) {             // a square window's frame, sill, and a hood on scrolled brackets
    b.box(-0.8, -0.6, 0.86, 2.46, 0, 0.08, WH, "plaster", "tu"); b.box(0.6, 0.8, 0.86, 2.46, 0, 0.08, WH, "plaster", "tu"); b.box(-0.6, 0.6, 2.34, 2.46, 0, 0.08, WH, "plaster", "ts"); b.box(-0.9, 0.9, 0.7, 0.86, 0, 0.2, WH, "plaster"); b.box(-0.92, 0.92, 2.48, 2.6, 0, 0.34, WH, "plaster"); b.box(-0.86, 0.86, 2.6, 2.68, 0, 0.26, WH, "plaster", "u"); [-0.72, 0.72].forEach(function (x) { b.face([[x - 0.06, 2.12, 0.05], [x + 0.06, 2.12, 0.05], [x + 0.06, 2.48, 0.3], [x - 0.06, 2.48, 0.3]], WH, "plaster", [0.6, 0.6, 0.8, 0.8]); });
  });
  kind("ped", 1, false, function (b) { b.box(-0.8, -0.6, 0.86, 2.46, 0, 0.09, WH, "stone", "tu"); b.box(0.6, 0.8, 0.86, 2.46, 0, 0.09, WH, "stone", "tu"); b.box(-0.6, 0.6, 2.34, 2.46, 0, 0.09, WH, "stone", "ts"); b.box(-0.9, 0.9, 0.7, 0.86, 0, 0.2, WH, "stone"); b.box(-0.94, 0.94, 2.46, 2.56, 0, 0.26, WH, "stone"); b.face([[-0.9, 2.56, 0.12], [0.9, 2.56, 0.12], [0, 2.92, 0.12]], WH, "stone", 0.8); [-1, 1].forEach(function (s) { var P = [[0, 2.9, 0.26], [0, 3, 0.26], [s * 0.96, 2.62, 0.26], [s * 0.96, 2.54, 0.26]], Q = [[0, 3, 0.26], [0, 3, 0], [s * 0.96, 2.62, 0], [s * 0.96, 2.62, 0.26]]; if (s > 0) { P.reverse(); Q.reverse(); } b.face(P, WH, "stone", 1); b.face(Q, WH, "stone", 1); }); });
  kind("shut", 0.9, false, function (b) { [-1, 1].forEach(function (s) { var x0 = s * 0.62, x1 = s * 1.12, z0 = 0.1, z1 = 0.42; for (var j = 0; j < 7; j++) { var y = 0.92 + j * 0.2; b.face([[x0, y, z0], [x1, y, z1], [x1, y + 0.17, z1 - 0.03], [x0, y + 0.17, z0 - 0.03]], WH, "wood", [0.55, 0.6, 1, 1]); } [[x0, z0], [x1, z1]].forEach(function (q) { b.bar([q[0], 0.88, q[1]], [q[0], 2.32, q[1]], 0.07, WH, "wood"); }); }); });
  function slab(b, d, kindOf) { b.box(-1.5, 1.5, -0.02, 0.14, 0, d, WH, kindOf); b.box(-1.52, 1.52, 0.08, 0.16, 0, d + 0.05, WH, kindOf, "u"); }
  function brackets(b, d, X, c, k) { X.forEach(function (x) { for (var s = -1; s < 2; s += 2) { var P = [[x + s * 0.05, -0.62, 0], [x + s * 0.05, -0.34, d * 0.3], [x + s * 0.05, -0.02, d * 0.85], [x + s * 0.05, -0.02, 0]]; if (s < 0) P.reverse(); b.face(P, c, k, 0.62); } b.face([[x - 0.05, -0.62, 0], [x + 0.05, -0.62, 0], [x + 0.05, -0.34, d * 0.3], [x - 0.05, -0.34, d * 0.3]], c, k, 0.6); b.face([[x - 0.05, -0.34, d * 0.3], [x + 0.05, -0.34, d * 0.3], [x + 0.05, -0.02, d * 0.85], [x - 0.05, -0.02, d * 0.85]], c, k, 0.55); }); }
  function rail(b, d, y0, y1, step, c, k, w) { var x, z; for (x = -1.44; x <= 1.45; x += step) b.bar([x, y0, d], [x, y1, d], w, c, k); for (z = d - step; z > 0.05; z -= step) { b.bar([-1.46, y0, z], [-1.46, y1, z], w, c, k); b.bar([1.46, y0, z], [1.46, y1, z], w, c, k); } [y0 + 0.08, y1].forEach(function (y, i) { var t = i ? 0.07 : 0.03; b.box(-1.5, 1.5, y - t / 2, y + t / 2, d - t / 2, d + t / 2, c, k, "b"); [-1.46, 1.46].forEach(function (e) { b.bar([e, y, 0], [e, y, d], t, c, k); }); }); }
  kind("iron", 1.7, true, function (b) { var d = 0.85; slab(b, d, "stone"); brackets(b, d, [-1.2, 0, 1.2], WH, "stone"); rail(b, d - 0.05, 0.14, 1.06, 0.145, IRN, "metal", 0.022); for (var x = -1.3; x < 1.4; x += 0.435) b.disc(x, 0.6, d - 0.04, 0.1, 6, IRN, "metal"); });
  kind("timber", 1.7, true, function (b) { var d = 0.95; slab(b, d, "wood"); brackets(b, d, [-1.3, -0.45, 0.45, 1.3], WD, "wood"); rail(b, d - 0.05, 0.14, 1.04, 0.17, WD, "wood", 0.05); [-1.44, 0, 1.44].forEach(function (x) { b.box(x - 0.05, x + 0.05, 0.14, 2.55, d - 0.1, d, WD, "wood", "btu"); }); b.face([[-1.62, 2.42, d + 0.3], [1.62, 2.42, d + 0.3], [1.62, 2.8, 0], [-1.62, 2.8, 0]], 0x5f5348, "metal", 1); b.box(-1.62, 1.62, 2.3, 2.43, d + 0.27, d + 0.3, WD, "wood", "stub"); });
  kind("closed", 2, true, function (b) {            // the boarded timber balcony: slats, a row of windows, a little roof
    var d = 0.9, i, g = 0x1c1f21; brackets(b, d, [-1.3, -0.45, 0.45, 1.3], WD, "wood"); b.box(-1.5, 1.5, 0, 1.05, 0, d, WD, "wood", "t"); for (i = 0; i < 6; i++) b.box(-1.5, 1.5, 0.14 + i * 0.15, 0.19 + i * 0.15, d, d + 0.025, 0x3d2c20, "wood", "tus"); b.box(-1.44, 1.44, 1.05, 2.5, 0, d - 0.06, g, "paint", "tu"); for (i = 0; i <= 5; i++) { var x = -1.47 + i * 0.588; b.box(x - 0.035, x + 0.035, 1.05, 2.5, d - 0.06, d, 0x6a4f3a, "wood", "tu"); if (i % 3 !== 1 && i < 5) b.box(x + 0.05, x + 0.54, 1.1, 1.75, d - 0.05, d - 0.03, [0x73816f, 0xa39a86, 0x7c3f35][i % 3], "cloth", "tus"); } b.box(-1.5, 1.5, 1.78, 1.84, d - 0.05, d, 0x6a4f3a, "wood", "s"); b.box(-1.5, 1.5, 2.4, 2.56, 0, d + 0.02, WD, "wood"); b.face([[-1.68, 2.5, d + 0.3], [1.68, 2.5, d + 0.3], [1.68, 2.9, 0], [-1.68, 2.9, 0]], 0x6a4030, "metal", 1);
  });
  kind("deco", 1.8, true, function (b) {            // a deco balcony: a solid front with rounded ends, three ribs, a pipe rail
    var d = 0.95, L = [], i, a, rr = 0.5; for (i = 0; i <= 4; i++) { a = Math.PI * (1 - i / 8); L.push([-1.55 + rr + Math.cos(a) * rr, d - rr + Math.sin(a) * rr]); } for (i = 0; i <= 4; i++) { a = Math.PI * (0.5 - i / 8); L.push([1.55 - rr + Math.cos(a) * rr, d - rr + Math.sin(a) * rr]); } L.unshift([-1.55, 0]); L.push([1.55, 0]);
    for (i = 0; i < L.length - 1; i++) { var p = L[i], q = L[i + 1], F = function (y0, y1, o, s0, s1) { b.face([[p[0] * o, y0, p[1] * o], [q[0] * o, y0, q[1] * o], [q[0] * o, y1, q[1] * o], [p[0] * o, y1, p[1] * o]], WH, "plaster", [s0, s0, s1, s1]); }; F(-0.12, 0.82, 1, 0.72, 1); [0.12, 0.36, 0.6].forEach(function (y) { F(y, y + 0.07, 1.018, 0.8, 1); }); b.face([[q[0], 0.82, q[1]], [q[0] * 0.92, 0.82, q[1] * 0.88], [p[0] * 0.92, 0.82, p[1] * 0.88], [p[0], 0.82, p[1]]].reverse(), WH, "plaster", 1); b.bar([p[0], 1.02, p[1]], [q[0], 1.02, q[1]], 0.05, 0x8a8f8c, "metal"); if (i % 2) b.bar([p[0], 0.82, p[1]], [p[0], 1.02, p[1]], 0.04, 0x8a8f8c, "metal"); }
    b.face(L.map(function (q) { return [q[0], -0.12, q[1]]; }).reverse(), WH, "plaster", 0.42); b.face(L.map(function (q) { return [q[0], 0.06, q[1]]; }), 0x8d8474, "concrete", 0.6);
  });
  kind("brow", 1.4, false, function (b) { b.box(-1.6, 1.6, 2.44, 2.54, 0, 0.5, WH, "plaster", "s"); b.box(-1.3, 1.3, 0.8, 0.92, 0, 0.12, WH, "plaster"); });
  kind("corner", 2.2, true, function (b) {          // the curved balcony that turns a deco corner; z points out along the corner's bisector
    var r = 1.7, n = 12, i, a0 = -2.36, da = 4.72 / n, Q = function (i, k, y) { var a = a0 + i * da; return [Math.sin(a) * r * k, y, Math.cos(a) * r * k]; }; for (i = 0; i < n; i++) { [[-0.14, 0.86, 1, 0.7, 1], [0.12, 0.2, 1.012, 0.85, 1], [0.38, 0.46, 1.012, 0.85, 1]].forEach(function (e) { b.face([Q(i, e[2], e[0]), Q(i + 1, e[2], e[0]), Q(i + 1, e[2], e[1]), Q(i, e[2], e[1])], WH, "plaster", [e[3], e[3], e[4], e[4]]); }); b.face([Q(i, 1, 0.86), Q(i + 1, 1, 0.86), Q(i + 1, 0.92, 0.86), Q(i, 0.92, 0.86)], WH, "plaster", 1); b.face([Q(i, 0, -0.14), Q(i + 1, 1, -0.14), Q(i, 1, -0.14)], WH, "plaster", 0.42); b.face([Q(i, 0, 0.05), Q(i, 1, 0.05), Q(i + 1, 1, 0.05)], 0x8d8474, "concrete", 0.55); b.bar(Q(i, 0.97, 1.04), Q(i + 1, 0.97, 1.04), 0.05, 0x8a8f8c, "metal"); b.face([Q(i, 1.06, 2.62), Q(i + 1, 1.06, 2.62), Q(i + 1, 1.06, 2.74), Q(i, 1.06, 2.74)], WH, "plaster", 1); b.face([Q(i, 0, 2.62), Q(i + 1, 1.06, 2.62), Q(i, 1.06, 2.62)], WH, "plaster", 0.45); b.face([Q(i, 0, 2.74), Q(i, 1.06, 2.74), Q(i + 1, 1.06, 2.74)], WH, "plaster", 0.9); }
  });
  kind("gallery", 2, true, function (b) {           // a chawl's gallery: joists, floor edge, posts, turned rails, a carved fascia
    var d = 1.05, x; b.box(-1.6, 1.6, 0, 0.13, 0, d, WD, "wood", "s"); for (x = -1.2; x < 1.5; x += 0.8) b.box(x - 0.05, x + 0.05, -0.16, 0, 0, d - 0.05, 0x3f2f23, "wood", "t"); b.box(-0.06, 0.06, 0.13, 2.72, d - 0.14, d - 0.02, WD, "wood", "btu"); for (x = -1.52; x < 1.6; x += 0.16) b.bar([x, 0.13, d - 0.07], [x, 1.06, d - 0.07], 0.05, 0x6a4f3a, "wood"); b.box(-1.6, 1.6, 1.04, 1.13, d - 0.12, d - 0.02, WD, "wood", "bs"); b.box(-1.6, 1.6, 2.66, 2.84, d - 0.1, d, WD, "wood", "bs"); [-1, 1].forEach(function (s) { var P = [[0, 2.66, d - 0.08], [s * 0.42, 2.66, d - 0.08], [0, 2.2, d - 0.08]]; b.face(P, WD, "wood", 0.8); });
  });
  kind("eaves", 2, true, function (b) { b.face([[-1.6, 2.72, 1.5], [1.6, 2.72, 1.5], [1.6, 3.14, 0], [-1.6, 3.14, 0]], 0x7a4c38, "tiles", 1); b.face([[-1.6, 3.1, 0], [1.6, 3.1, 0], [1.6, 2.68, 1.5], [-1.6, 2.68, 1.5]], 0x4a372a, "wood", 0.5); b.box(-1.6, 1.6, 2.62, 2.74, 1.47, 1.5, WD, "wood", "stub"); });
  kind("grille", 1, false, function (b) {           // the iron box grille, with pots and tins on its shelf
    var d = 0.46, x, z, y; for (x = -1.1; x <= 1.11; x += 0.183) b.bar([x, 0.74, d], [x, 2.36, d], 0.02, WH, "metal"); for (z = 0.15; z < d; z += 0.155) { b.bar([-1.1, 0.74, z], [-1.1, 2.36, z], 0.02, WH, "metal"); b.bar([1.1, 0.74, z], [1.1, 2.36, z], 0.02, WH, "metal"); } for (y = 0.76; y < 2.4; y += 0.4) { b.bar([-1.1, y, d], [1.1, y, d], 0.03, WH, "metal"); b.bar([-1.1, y, 0], [-1.1, y, d], 0.03, WH, "metal"); b.bar([1.1, y, 0], [1.1, y, d], 0.03, WH, "metal"); } b.box(-1.12, 1.12, 0.7, 0.74, 0, d, 0x77716a, "metal", "s"); b.face([[-1.2, 2.34, d + 0.16], [1.2, 2.34, d + 0.16], [1.2, 2.5, 0], [-1.2, 2.5, 0]], 0x8f8a80, "metal", 1); b.tube(-0.75, 0.24, 0.74, 0.94, 0.1, 6, 0x9a4f30, "concrete"); [[-0.82, 1.14], [-0.66, 1.2], [-0.75, 1.3]].forEach(function (q) { b.face([[-0.75, 0.92, 0.24], [q[0] + 0.12, q[1], 0.34], [q[0], q[1] + 0.12, 0.2], [q[0] - 0.1, q[1] - 0.05, 0.12]], 0x3f6b2e, "cloth", 0.9); }); b.box(0.35, 0.62, 0.74, 1, 0.1, 0.32, 0x3b6e9a, "paint", "u"); b.box(0.7, 0.9, 0.74, 0.9, 0.12, 0.32, 0xb7a88c, "paint", "u");
  });
  kind("ac", 0.9, false, function (b) { b.box(-0.41, 0.41, 0.42, 0.98, 0.06, 0.42, 0xcfcbbf, "paint"); b.disc(-0.12, 0.7, 0.425, 0.22, 9, 0x2f3232, "metal"); b.bar([-0.32, 0.7, 0.43], [0.08, 0.7, 0.43], 0.02, 0xa9a69c, "metal"); b.bar([-0.12, 0.5, 0.43], [-0.12, 0.9, 0.43], 0.02, 0xa9a69c, "metal"); [-0.34, 0.34].forEach(function (x) { b.box(x - 0.02, x + 0.02, 0.38, 0.42, 0, 0.44, RUST, "metal"); }); b.bar([0.36, 0.9, 0.05], [0.42, 2.4, 0.05], 0.05, 0xb9b4a6, "cloth"); b.bar([0.3, 0.42, 0.1], [0.3, -0.9, 0.04], 0.025, 0x55534e, "paint"); });
  kind("pipe", 1, false, function (b) { b.tube(-1.05, 0.1, 0, 3.2, 0.055, 6, 0x6b655c, "metal"); [0.4, 1.9].forEach(function (y) { b.tube(-1.05, 0.1, y, y + 0.1, 0.075, 6, 0x55504a, "metal"); }); b.bar([0.95, 0, 0.06], [0.95, 3.2, 0.06], 0.06, 0x8a857b, "paint"); b.bar([-1, 2.3, 0.08], [0.95, 2.5, 0.06], 0.05, 0x8a857b, "paint"); });
  kind("dish", 0.9, false, function (b) { var n = 9, i, r = 0.36, C = [0.1, 1.55, 0.42]; for (i = 0; i < n; i++) { var a = i / n * 6.2832, c = (i + 1) / n * 6.2832; b.face([C, [C[0] + Math.cos(a) * r, C[1] + 0.1 + Math.sin(a) * r * 0.85, C[2] + 0.12 - Math.sin(a) * 0.2], [C[0] + Math.cos(c) * r, C[1] + 0.1 + Math.sin(c) * r * 0.85, C[2] + 0.12 - Math.sin(c) * 0.2]], 0xb9b6ad, "metal", [0.6, 1, 1]); } b.bar([0.1, 1.3, 0], [0.1, 1.55, 0.42], 0.05, 0x6d6a65, "metal"); b.bar([0.1, 1.38, 0.5], [0.12, 1.72, 0.86], 0.025, 0x6d6a65, "metal"); });
  kind("wash", 0.9, false, function (b) { clothes(b, 1.7, 0.95, 8, 11); }); kind("wash2", 0.9, false, function (b) { clothes(b, 0.55, 0.62, 7, 29); [-1.35, 1.35].forEach(function (x) { b.bar([x, 0.58, 0], [x, 0.55, 0.62], 0.025, RUST, "metal"); }); });
  kind("flatbal", 1.7, true, function (b) { var d = 1; b.box(-1.46, 1.46, 0, 0.3, 0, d, WH, "concrete"); rail(b, d - 0.06, 0.3, 1.24, 0.15, WH, "metal", 0.024); });
  kind("shade", 1.2, true, function (b) { b.box(-1.18, 1.18, 2.42, 2.5, 0, 0.55, WH, "concrete"); b.box(-1.02, 1.02, 0.86, 0.95, 0, 0.1, WH, "concrete"); });
  kind("tin", 1.3, true, function (b) { for (var i = 0; i < 12; i++) { var x = -1.35 + i * 0.225, k = i % 2 ? 0.02 : 0; b.face([[x, 2.3 + k, 0.8], [x + 0.225, 2.32 - k, 0.8], [x + 0.225, 2.7 - k, 0], [x, 2.68 + k, 0]], WH, "metal", [0.9, 0.9, i % 2 ? 0.8 : 1, i % 2 ? 0.8 : 1]); } [-1.2, 0, 1.2].forEach(function (x) { b.bar([x, 1.95, 0], [x, 2.32, 0.72], 0.04, RUST, "metal"); }); });
  kind("tajbal", 2.2, true, function (b) { var d = 1.05, x, w = 0xd8d2c2; brackets(b, d, [-1.3, -0.45, 0.45, 1.3], w, "stone"); b.box(-1.5, 1.5, -0.04, 0.16, 0, d, w, "stone"); b.box(-1.5, 1.5, 0.86, 0.98, d - 0.14, d, w, "stone", "b"); for (x = -1.4; x < 1.5; x += 0.2) b.bar([x, 0.16, d - 0.07], [x, 0.86, d - 0.07], 0.08, w, "stone"); [-1.44, 0, 1.44].forEach(function (e) { b.box(e - 0.07, e + 0.07, 0.16, 2.45, d - 0.14, d, w, "stone", "btu"); }); b.box(-1.56, 1.56, 2.45, 2.62, 0, d + 0.08, w, "stone"); b.face([[-1.6, 2.62, d + 0.14], [1.6, 2.62, d + 0.14], [1.6, 3, 0], [-1.6, 3, 0]], 0x7a4438, "tiles", 1); });
  // at the shops: steps and shutter box; a cloth awning; strings of goods; crates and tins at the foot
  kind("shopbox", 1, false, function (b) { b.box(-1.5, 1.5, 0, 0.13, 0, 0.3, 0x6c675d, "concrete"); [-1.53, 1.53].forEach(function (x) { b.box(x - 0.09, x + 0.09, 0, 2.5, 0, 0.09, 0xb9b0a0, "plaster", "tu"); }); b.box(-1.45, 1.45, 2.28, 2.52, 0, 0.2, 0x59605f, "metal"); });
  kind("awning", 1.6, true, function (b) { var n = 10, w = 3.1 / n; for (var i = 0; i < n; i++) { var x = -1.55 + i * w, c = i % 2 ? 0xe9e4d6 : WH; b.face([[x, 2.16, 1.15], [x + w, 2.16, 1.15], [x + w, 2.52, 0.12], [x, 2.52, 0.12]], c, "cloth", [0.95, 0.95, 0.8, 0.8]); b.face([[x, 1.99, 1.16], [x + w, 1.99, 1.16], [x + w, 2.16, 1.15], [x, 2.16, 1.15]], c, "cloth", 0.9); } [-1.5, 1.5].forEach(function (x) { b.bar([x, 2.1, 0], [x, 2.16, 1.12], 0.03, 0x6f6f6c, "metal"); }); });
  kind("tarp", 1.6, true, function (b) { for (var i = 0; i < 6; i++) { var x = -1.7 + i * 0.567, s = i % 2 ? 0.09 : 0, e = i % 2 ? 0 : 0.09; b.face([[x, 2.2 - s, 1.7], [x + 0.567, 2.2 - e, 1.7], [x + 0.567, 2.56 - e, 0], [x, 2.56 - s, 0]], WH, "cloth", [1, 0.9, 0.8, 0.9]); } [-1.6, 1.6].forEach(function (x) { b.bar([x, 2.5, 0], [x, 2.18, 1.66], 0.04, 0x8a6a44, "wood"); }); });
  kind("strings", 1, false, function (b) { var r = rng(41), C = [0xd07818, 0xd8a81c, 0xb03028, 0xc84f86, 0x2f7f4f, 0x3a6aa8, 0xd8d2c0, 0x7a3a8a]; for (var i = 0; i < 15; i++) { var x = -1.38 + i * 0.197, z = 0.22 + (i % 3) * 0.12, c = C[r() * 8 | 0], n = 3 + (r() * 3 | 0), y = 2.26; if (Math.abs(x) < 0.42 && n > 3) n = 2; for (var j = 0; j < n; j++) { var w = 0.055 + r() * 0.03; b.face([[x - w, y - 0.17, z], [x + w, y - 0.17, z], [x + w, y, z], [x - w, y, z]], j % 2 ? c : C[r() * 8 | 0], "cloth", [0.8, 0.8, 1, 1]); b.face([[x, y - 0.16, z - w], [x, y - 0.16, z + w], [x, y - 0.02, z + w], [x, y - 0.02, z - w]], c, "cloth", 0.7); y -= 0.19; } } b.bar([-1.42, 2.27, 0.3], [1.42, 2.27, 0.3], 0.03, 0x6f6f6c, "metal"); });
  kind("crates", 1, false, function (b) { var C = [0xc8791c, 0x9a2a20, 0x5f8a2c, 0xc9a83a, 0x7a4a2a, 0xd8cdb0], x, i; for (i = 0; i < 4; i++) { x = -1.35 + i * 0.44 + (i > 1 ? 1 : 0); b.box(x, x + 0.4, 0.12, 0.42, 0.02, 0.3, i % 2 ? 0x2f5f8f : 0x8a6a44, i % 2 ? "paint" : "wood", "t"); for (var k = 0; k < 8; k++) b.box(x + 0.03 + (k % 4) * 0.09, x + 0.11 + (k % 4) * 0.09, 0.4, 0.5, 0.05 + (k > 3 ? 0.12 : 0), 0.14 + (k > 3 ? 0.12 : 0), C[(i + (k % 3 ? 0 : 1)) % 6], "plaster", "u"); } });
  kind("porch", 1.3, true, function (b) { [-1, 1].forEach(function (s) { b.box(s * 0.76 - 0.13, s * 0.76 + 0.13, 0, 2.62, 0, 0.12, WH, "stone", "t"); b.box(s * 0.76 - 0.16, s * 0.76 + 0.16, 0, 0.3, 0, 0.16, WH, "stone"); b.box(s * 0.76 - 0.17, s * 0.76 + 0.17, 2.5, 2.64, 0, 0.18, WH, "stone"); }); b.box(-0.63, 0.63, 2.28, 2.62, 0, 0.06, WH, "stone", "ts"); b.box(-1.15, 1.15, 2.86, 2.98, 0, 0.62, WH, "concrete"); b.box(-0.9, 0.9, 2.64, 2.86, 0, 0.14, WH, "stone", "t"); });
  kind("jgrille", 1, false, function (b) { for (var x = -0.64; x <= 0.65; x += 0.128) b.bar([x, 0.98, 0.09], [x, 2.32, 0.09], 0.022, IRN, "metal"); [1.1, 1.65, 2.2].forEach(function (y) { b.bar([-0.64, y, 0.09], [0.64, y, 0.09], 0.03, IRN, "metal"); }); b.box(-0.86, 0.86, 0.84, 0.96, 0, 0.16, WH, "stone"); b.box(-0.9, 0.9, 2.42, 2.52, 0, 0.3, WH, "concrete"); });

  /* ---------------- the types ---------------- */
  // up: [far picture, near picture, how often, pieces…]; bal: which bays are balcony bays; edge: the profile of the top; led: a ledge at each floor
  var TINT = { stone: [0xe9dcc0, 0xe4d9c4, 0xddd2bb, 0xe8d6b2], old: [0xe3d3b0, 0xd9c49a, 0xdcb9a0, 0xd4cdbc, 0xc9b98e, 0xd8a892, 0xb9b8a0, 0xcfae80], deco: [0xeadfbf, 0xe8cf8e, 0xe0b8a4, 0xc3cfb4, 0xe6dfd0, 0xd8cda8, 0xe4c7a0] };
  TINT.chawl = [0xb9a888, 0xa9a792, 0xc4a27c, 0x9faea0, 0xc9b28c]; TINT.rcc = [0xcfbf9c, 0xc4b08a, 0xd8c08a, 0xa9b4ae, 0xcfa88e, 0xd9d0b8, 0xb5b09a, 0xc7b2a2]; TINT.tower = [0xd9d5ca, 0xcfc4b2, 0xc9ccca]; TINT.taj = [0xf2eee2];
  var AT = [["arch", 0, 0, 0]], HD = [["hood", 0, 0, 0]], PD = [["ped", 0, 0, 0]];
  var TYPE = {
    stone: { age: 5, up: [[["st_arch_glass", 0, 3], ["st_arch_half", 0, 2], ["st_arch_open", 0, 2], ["st_arch_shut", 0, 3]], [["st_ped_glass", 0, 3], ["st_ped_curtain", 0, 2], ["st_ped_shut", 0, 2], ["st_ped_ply", 0, 1]]], pc: [AT, PD], bal: [["st_bal", "st_bal_n", 1]], bp: [["iron", 0, 0, 0]], par: "pa_bal", corn: "big", blank: "st_blank", low: ["gs_bar", "gs_bar", "gs_blank"], arc: "ar_st" },
    old: { age: 8, up: [[["pl_arch_shut", 0, 3], ["pl_arch_half", 0, 2], ["pl_arch_open", 0, 2]], [["pl_hood_shut", 0, 3], ["pl_hood_glass", 0, 2], ["pl_hood_curtain", 0, 2], ["pl_hood_net", 0, 1]]], pc: [AT, HD], bal: [["pl_bal", "pl_bal_n", 3], ["pl_box", "pl_box_n", 2]], bp: [["timber", 0, 0, 0]], par: "pa_bal", corn: "big", blank: "bl_a", low: ["gr_bar", "gr_shut", "gr_gate", "gr_blank"], arc: "ar_pl" },
    deco: { age: 4, up: [[["de_win_glass", 0, 3], ["de_win_curtain", 0, 3], ["de_win_half", 0, 2], ["de_win_net", 0, 2]]], pc: [[["brow", 0, 0, 0]]], bal: [["de_bal", "de_bal_n", 1]], bp: [["deco", 0, 0, 0], ["brow", 0, 0, 0]], par: "pa_plain", corn: "deco", blank: "bl_a", low: ["gr_bar", "gr_bar", "gr_gate", "gr_blank"], arc: 0 },
    chawl: { age: 9, up: [[["pl_hood_shut", 0, 2], ["pl_hood_glass", 0, 2], ["pl_hood_net", 0, 2]]], pc: [HD], gal: 1, bal: [["pl_hood_shut", 0, 1]], bp: HD, par: "pa_plain", corn: "thin", blank: "bl_a", low: ["gr_bar", "gr_shut", "gr_gate", "gr_blank"], arc: 0 },
    rcc: { age: 7, up: [[["rc_win", 0, 2], ["rc_win2", 0, 2], ["rc_gr", "rc_gr_n", 4], ["rc_ac", "rc_ac_n", 3]]], pc: [[["shade", 0, 0, 0]]], bal: [["rc_bal", "rc_bal_n", 1]], bp: [["flatbal", 0, 0, 0]], par: "pa_plain", corn: "thin", blank: "bl_a", low: ["gr_bar", "gr_bar", "gr_gate", "gr_blank"], arc: 0 },
    tower: { age: 2, up: [[["to_a", 0, 2], ["to_b", 0, 2]]], pc: [[]], bal: [["to_c", 0, 1]], bp: [["flatbal", 0, 0, 0]], par: "pa_plain", corn: "thin", blank: "bl_a", low: ["gr_gate", "gr_blank"], arc: 0 },
    taj: { age: 2, up: [[["tj_arch", 0, 1], ["tj_glass", 0, 1]]], pc: [AT], bal: [["tj_bal", "tj_bal_n", 1]], bp: [["tajbal", 0, 0, 0]], par: "pa_bal", corn: "big", blank: "st_blank", low: ["ar_st"], arc: "ar_st" }
  };
  var TRADE = ["bk_kirana", "bk_mobile", "bk_cloth", "bk_kirana", "bk_medical", "bk_cafe", "bk_cloth", "bk_sweets", "bk_cafe", "bk_books", "bk_shoes", "bk_sweets", "bk_kirana", "bk_medical", "bk_mobile", "bk_kirana"], IRONS = [0x8a8a86, 0x6e4a36, 0xb9b5a8, 0x3f5a52, 0x55534e], SHUT = [0x7a5a3e, 0x53705f, 0x4f6e7a, 0x8a7a5c, 0x6a4a36, 0x5f7f76], AWN = [0x9a3b30, 0x2f6a55, 0x32588a, 0xb87f2a, 0x7a6a58, 0x8a8478], TIN = [0x7a5038, 0x8c8a86, 0x6d6f70, 0x945a3a, 0x3f6fa0];
  function wpick(L, r) { var s = 0, i; for (i = 0; i < L.length; i++) s += L[i][2]; r *= s; for (i = 0; i < L.length; i++) if ((r -= L[i][2]) < 0) return L[i]; return L[0]; }

  /* ---------------- one place's fronts ---------------- */
  async function begin(P) {
    LAY = LVS.Surface.LAY; st = LVS.State.state; await textures(); var F = P.fronts = { P: P, tiles: {}, tab: [], bk: {}, signs: [], occ: null, far: [] };
    var c = cv(1600, 1600), g = c.getContext("2d", { willReadFrequently: true }); g.setTransform(2, 0, 0, 2, 800, 800); g.fillStyle = "#fff"; P.data.b.forEach(function (b) { b = LVS.Objects.building(P.key, b); if (!b) return; var r = b[0][0]; g.beginPath(); for (var i = 0; i < r.length; i += 2) g[i ? "lineTo" : "moveTo"](r[i] / 10, r[i + 1] / 10); g.fill(); }); await pause();
    for (var y = 0, o = F.occ = new Uint8Array(2560000); y < 1600; y += 200) { var d = g.getImageData(0, y, 1600, 200).data; for (var i = 0; i < 320000; i++) o[y * 1600 + i] = d[i * 4 + 3] > 127 ? 1 : 0; } c.width = 1;
    F.wall = wallMat(F); F.solid = LVS.Surface.dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, color: 0x9c9c9c })); P.own.push(F.wall, F.solid); return F;
  }
  function full(F, x, z) { var i = Math.floor((x + 400) * 2), j = Math.floor((z + 400) * 2); return i >= 0 && j >= 0 && i < 1600 && j < 1600 && F.occ[j * 1600 + i] === 1; }
  function tile(F, x, z) { var k = Math.floor(x / 200) + "," + Math.floor(z / 200); return F.tiles[k] || (F.tiles[k] = { w: new WBuf(), s: new Pb() }); }
  /* what a building is: m { x, z (its middle), area, fl, base, top, taj, id } */
  function building(F, rec, m) {
    var h = 7; for (var i = 0; i < m.id.length; i++) h = (h * 31 + m.id.charCodeAt(i)) % 2147483629; var r = rng(h + 11), n = rec.name || "", q, k; r(); r(); q = r();
    if (m.taj) k = "taj"; else if (m.fl >= 9) k = /College/.test(n) ? "rcc" : "tower"; else if (/Baug|Trust|Court|Regal|Villa/.test(n)) k = "deco"; else if (/Apart|Police|Atomic|Q Block|Depot|Colony/.test(n)) k = "rcc"; else if (/Yacht|Dhanraj|Electric|Clark|Archbishop|School|York|Majestic/.test(n)) k = "stone";
    else if (m.fl <= 2) k = q < 0.6 ? "old" : "rcc"; else if (m.fl >= 6) k = q < 0.36 ? "rcc" : q < 0.62 ? "deco" : q < 0.82 ? "old" : "stone"; else if (m.x > -130 && m.z < 190) k = q < 0.36 ? "stone" : q < 0.68 ? "old" : q < 0.84 ? "chawl" : q < 0.93 ? "deco" : "rcc"; else k = q < 0.3 ? "deco" : q < 0.54 ? "old" : q < 0.72 ? "chawl" : q < 0.9 ? "rcc" : "stone";
    if (k === "chawl" && m.area > 1500) k = "old"; var T = TYPE[k], tint = new THREE.Color(TINT[k][r() * TINT[k].length | 0]); var hs = {}; tint.getHSL(hs); tint.setHSL(hs.h, Math.min(1, hs.s * 1.25), hs.l).multiplyScalar(0.56 + r() * 0.12); var step = k === "rcc" ? 3 : k === "tower" ? 3 : k === "taj" ? 4 : 3 + (r() * 2 | 0), age = Math.max(0, Math.min(9, T.age + Math.round(r() * 3 - 1.5)));
    var b = { k: k, T: T, tint: tint, seed: age + 0.05 + r() * 0.85, r: r, rec: rec, m: m, step: step, off: r() * step | 0, order: r() * 2 | 0, shut: SHUT[r() * SHUT.length | 0], iron: IRONS[r() * IRONS.length | 0], shops: r() < 0.86, roof: new THREE.Color([0x8f877a, 0x7f6f5e, 0x9c968a, 0x8a5a44, 0x6d6a66, 0x77745f, 0xa3947c, 0x7d6656][r() * 8 | 0]).multiplyScalar(0.36), use: rec.use, wide: 1 }; rec.front = k; b.wood = new THREE.Color(b.shut).multiplyScalar(0.9); return b;
  }
  // a piece at (x, z) on a wall facing (nx, nz)
  function add(F, k, x, y, z, nx, nz, sx, c) { var key = Math.floor(x / 16) + "," + Math.floor(z / 16), B = F.bk[key] || (F.bk[key] = { x: (Math.floor(x / 16) + 0.5) * 16, z: (Math.floor(z / 16) + 0.5) * 16, y0: 1e9, y1: -1e9, L: {} }), L = B.L[k] || (B.L[k] = []); L.push(x, y, z, nx, nz, sx, c.r, c.g, c.b); }
  var ONE = null;
  /* one wall from a to b (its outside to the left of… n points out). e: { nx, nz, l, street, ground(x, z), cuts, dh } */
  function edge(F, b, a, c, e) {
    ONE = ONE || new THREE.Color(1, 1, 1); var l = e.l, m = b.m, fl = m.fl, base = m.base, top = m.top, T = b.T, r = b.r, W = tile(F, m.x, m.z).w, n = l < 1.5 ? 1 : Math.max(1, Math.round(l / BW)), w = l < 1.5 ? BW : l / n, off = F.tab.length / 4, rx = e.nz, rz = -e.nx, i, f, X = function (s) { return c.x + rx * s; }, Z = function (s) { return c.y + rz * s; };   // s from b (c), to the right as you face the wall
    var free = [], tall = []; for (i = 0; i < n; i++) { var s = Math.min(l / 2, w / 2) + i * w, ok = l >= 1.5; for (var j = -1; j < 2 && ok; j++) if (full(F, X(s + j * w * 0.36) + e.nx * 0.9, Z(s + j * w * 0.36) + e.nz * 0.9)) ok = false; free.push(ok); tall.push(ok && !full(F, X(s) + e.nx * 2, Z(s) + e.nz * 2)); }
    var doors = []; b.rec.doors.forEach(function (d) { if (d.k) return; var dx = d.x - F.P.ox - c.x, dz = d.z - F.P.oz - c.y, s = dx * rx + dz * rz; if (Math.abs(dx * e.nx + dz * e.nz) < 0.12 && s > 0.4 && s < l - 0.4) doors.push(s); });
    var nearDoor = function (i, pad) { return doors.some(function (s) { return s + pad > i * w && s - pad < (i + 1) * w; }); }, shop = e.street && l > 2.4 && b.k !== "taj" && b.shops, big = l > 5, gal = T.gal && big && (e.street || l > 9), arc = T.arc && big && (b.k === "taj" || r() < 0.55), run = 0, sg = null, spare = n % b.step, cols = [];
    if (shop) b.rec.shop = true; for (i = 0; i < n; i++) cols.push(n > 2 && (i + b.off) % b.step === (b.step >> 1));
    function put(L, R0, B0, A) { F.tab.push(L, R0 === 0 ? L : R0, B0, A); }
    for (f = 0; f <= fl; f++) for (i = 0; i < n; i++) {
      var A = (r() * 127 | 0) + (r() < 0.5 && f ? 128 : 0), cx = X((i + 0.5) * w), cz = Z((i + 0.5) * w), y = base + f * FH, sx = w / BW, P = function (k, col, dx, yy, s2) { var px = X((i + 0.5) * w + (dx || 0)), pz = Z((i + 0.5) * w + (dx || 0)); add(F, k, px, yy === undefined ? y : yy, pz, e.nx, e.nz, s2 || sx, col || b.tint); }, L;
      if (f === fl) { put(IX[T.par], 0, 0, A & 127); continue; }
      if (!free[i]) { L = l < 1.5 ? T.blank : r() < 0.2 ? "bl_pipe" : T.blank; put(IX[L], 0, 0, A & 127); if (L === "bl_pipe" && l >= 1.5) P("pipe", ONE); continue; }
      if (f === 0) {
        A &= 127; if (nearDoor(i, b.use ? 1.42 : 0.85)) { put(IX[b.k === "stone" || b.k === "taj" ? "gs_blank" : "gr_blank"], 0, 0, A); continue; }
        if (shop) {
          if (arc) { if (!run || !sg.back) { sg = { name: r() * 32 | 0 }; sg.back = r() < 0.75 ? IX[TRADE[sg.name % 16]] : IX[r() < 0.5 ? "bk_arc" : "bk_arc2"]; } put(IX[T.arc], 0, sg.back, A); if (sg.back < IX.bk_walk && r() < 0.5) P("crates", ONE, 0, y - 0.1, 0.6); } else { L = wpick([["sh_open", 0, 6], ["sh_half", 0, 1], ["sh_glass", 0, 2], ["sh_roll", 0, 1.3], ["sh_roll2", 0, 0.7]], r()); var deep = L[0].indexOf("roll") < 0; if (!run) { run = 1 + (r() * 2.4 | 0); sg = { from: i, awn: r(), col: new THREE.Color(AWN[r() * AWN.length | 0]).multiplyScalar(0.8), name: r() * 32 | 0, dress: r() }; sg.back = IX[TRADE[sg.name % 16]]; } put(IX[L[0]], 0, deep ? sg.back : 0, A); P("shopbox", ONE); if (deep && sg.dress < 0.62 && L[0] === "sh_open") P("strings", ONE); if (deep && sg.dress > 0.35 && L[0] !== "sh_glass") P("crates", ONE); if (tall[i]) { if (sg.awn < 0.36) P("awning", sg.col); else if (sg.awn < 0.5) P("tarp", new THREE.Color(sg.awn < 0.45 ? 0x2a5f9a : 0x6a6a62).multiplyScalar(0.8)); } run--; }
          if (arc) { if (!run) { run = 1 + (r() * 2.4 | 0); sg.from = i; } run--; }
          var last = i === n - 1 || nearDoor(i + 1, b.use ? 1.42 : 0.85) || !free[i + 1]; if (!run || last) { sign(F, sg, X, Z, sg.from * w + 0.1, (i + 1) * w - 0.1, base, e, arc, r); run = 0; } continue;
        }
        if (arc) { put(IX[T.arc], 0, IX[r() < 0.5 ? "bk_arc" : "bk_arc2"], A); continue; }
        L = l < 2.4 ? T.low[T.low.length - 1] : T.low[r() * T.low.length | 0]; put(IX[L], 0, 0, A); if (L === "gr_bar" || L === "gs_bar") P("jgrille"); continue;
      }
      var bal = cols[i] && tall[i];
      if (gal && tall[i]) { L = r(); if (L < 0.16) { put(IX.ch_shut, 0, 0, A & 127); P("gallery", ONE, 0, y); } else { var w2 = L < 0.5; put(IX[w2 ? "ch_gal2" : "ch_gal"], IX.ch_gal_n, IX[r() < 0.5 ? "bk_walk" : "bk_walk2"], A & 127); P("gallery", ONE); if (w2) P("wash", ONE); } if (f === fl - 1) P("eaves", ONE); if (r() < 0.05) P("dish", ONE); continue; }
      if (b.k === "taj") { if (f === fl - 1) { put(IX.tj_top, 0, 0, A); continue; } bal = bal && f < fl - 1; }
      if (bal) { L = wpick(T.bal, b.k === "old" ? (b.off % 3 === 0 ? 0.99 : 0.1) : r()); put(IX[L[0]], L[1] ? IX[L[1]] : 0, 0, A); if (L[0] === "pl_box") P("closed", ONE); else T.bp.forEach(function (q) { P(q[0], q[0] === "flatbal" ? new THREE.Color(b.tint).lerp(new THREE.Color(0.4, 0.39, 0.36), 0.5) : null); }); if (r() < 0.22 && b.k !== "stone" && b.k !== "tower" && b.k !== "taj") P("wash", ONE); if (r() < 0.1 && b.k === "rcc") P("dish", ONE); continue; }
      if (b.k === "rcc" && n > 3 && (i + b.off) % 5 === 0) { put(IX.rc_bath, IX.rc_bath_n, 0, A & 127); P("pipe", ONE); continue; }
      var g = (f + b.order) % T.up.length; L = wpick(T.up[g], r()); put(IX[L[0]], L[1] ? IX[L[1]] : 0, 0, L[1] ? A & 127 : A); T.pc[g].forEach(function (q) { P(q[0]); });
      if (/_(half|open|glass|curtain|net)$/.test(L[0]) && (b.k === "old" || b.k === "chawl" || b.k === "stone") && r() < 0.55) P("shut", b.wood);
      if (L[0] === "rc_gr" || ((b.k === "deco" || b.k === "old" || b.k === "chawl") && r() < (b.k === "deco" ? 0.24 : 0.1) && tall[i])) P("grille", new THREE.Color(b.iron).multiplyScalar(0.7)); else if (L[0] === "rc_ac") P("ac", ONE, 0.7 * sx, y, 1); else if (b.k !== "taj" && b.k !== "tower") { if (r() < 0.13) P("ac", ONE, 0.75 * sx * (r() < 0.5 ? -1 : 1), y, 1); if (r() < 0.045) P("dish", ONE, 0.5, y, 1); if (tall[i] && r() < (b.k === "stone" ? 0.05 : 0.13)) P("tin", new THREE.Color(TIN[r() * TIN.length | 0]).multiplyScalar(0.75)); if (tall[i] && r() < 0.07 && b.k !== "stone") P("wash2", ONE); }
    }
    doors.forEach(function (s) { if (!b.use) add(F, "porch", X(s), base, Z(s), e.nx, e.nz, 1, b.tint); });
    var K = [off, n, fl + 1, b.seed], N = [e.nx, 0, e.nz], q = function (s1, s2, y1, y2) { if (y2 - y1 < 0.01) return; var V = function (s, yy) { return [X(s), yy, Z(s)]; }, h1 = e.ground(X(s1), Z(s1)), h2 = e.ground(X(s2), Z(s2)), U = function (s, yy) { return [s / w, (yy - base) / FH]; }, D = function (s, yy, h) { return [s, yy - h, top + 0.8 - yy, w]; }; W.quad([V(s1, y1), V(s2, y1), V(s2, y2), V(s1, y2)], N, b.tint, [U(s1, y1), U(s2, y1), U(s2, y2), U(s1, y2)], [D(s1, y1, h1), D(s2, y1, h2), D(s2, y2, h2), D(s1, y2, h1)], K); };
    e.cuts.forEach(function (t) { var s1 = l - t[7], s2 = l - t[6]; if (t[4] === null) q(s1, s2, e.g0, base + FH); else { q(s1, s2, base + e.dh, base + FH); q(s1, s2, e.g0, base); } }); q(0, l, base + FH, top + 0.8);
  }
  function pick1(a, r) { return a[r() * a.length | 0]; }
  function sign(F, sg, X, Z, s0, s1, base, e, arc, r) { if (s1 - s0 < 1.2) return; F.signs.push({ x: X((s0 + s1) / 2), z: Z((s0 + s1) / 2), w: s1 - s0, y: base + (arc ? 2.62 : 2.5), h: arc ? 0.5 : 0.62 + r() * 0.16, nx: e.nx, nz: e.nz, n: sg.name, o: arc ? 0.16 : 0.24, tilt: r() < 0.4 ? 0.1 : 0.03, r: r(), arc: arc }); }

  /* round the whole outline: cornice, coping, ledges at the floors; the corners of the deco ones; what stands on the roof */
  function strip(B, ring, prof, y, col, kind) {     // prof: [out, up] from the lowest; mitred
    var n = ring.length, M = [], i; for (i = 0; i < n; i++) { var a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n], d1 = b.distanceTo(a) || 1, d2 = c.distanceTo(b) || 1, n1 = [(b.y - a.y) / d1, -(b.x - a.x) / d1], n2 = [(c.y - b.y) / d2, -(c.x - b.x) / d2], mx = n1[0] + n2[0], mz = n1[1] + n2[1], k = 2 / Math.max(0.7, mx * mx + mz * mz); M.push([b.x, b.y, mx * k, mz * k]); }
    for (i = 0; i < n; i++) { var p = M[i], q = M[(i + 1) % n]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3) continue; for (var j = 0; j + 1 < prof.length; j++) { var u = prof[j], v = prof[j + 1], P = function (m, w) { return [m[0] + m[2] * w[0], y + w[1], m[1] + m[3] * w[0]]; }, dn = v[0] > u[0] + 0.02 && Math.abs(v[1] - u[1]) < 0.12, s = dn ? 0.42 : v[0] < u[0] - 0.02 ? 1 : 0.94; B.face([P(q, u), P(p, u), P(p, v), P(q, v)], col, kind, s); } }
  }
  var CORN = { big: [[0, -0.34], [0.1, -0.3], [0.12, -0.14], [0.44, -0.08], [0.46, 0.12], [0, 0.16]], deco: [[0, -0.12], [0.55, -0.12], [0.55, 0], [0, 0.02]], thin: [[0, -0.08], [0.16, -0.08], [0.16, 0.04], [0, 0.06]] };
  function crown(F, b, rings, rnd) {
    var m = b.m, t = tile(F, m.x, m.z).s, k = b.k, top = m.top, tc = b.tint.clone().multiplyScalar(1.5), con = new THREE.Color(0x8d887c), pr = CORN[b.T.corn], i, f; t.F = null; if (k === "stone" || k === "taj") tc = new THREE.Color(k === "taj" ? 0xe6e0d0 : 0xcfc2a4);
    rings.forEach(function (R0, h) { strip(t, R0, h ? CORN.thin : pr, top, h ? con : tc, "plaster"); strip(t, R0, [[0.05, 0.74], [0.07, 0.86], [-0.2, 0.86], [-0.2, 0]], top, h ? con : tc.clone().lerp(con, 0.55).multiplyScalar(0.62), "concrete"); });
    var led = { stone: [[0, 0], [0.17, 0.06], [0, 0.24]], old: [[0, 0], [0.18, 0.06], [0, 0.24]], taj: [[0, 0], [0.2, 0.04], [0.2, 0.2], [0, 0.24]], deco: [[0, 0.06], [0.11, 0.1], [0, 0.24]] }[k]; if (led) for (f = 1; f < m.fl; f++) strip(t, rings[0], led, m.base + f * FH, tc, "plaster");
    if (k === "deco") { var o = rings[0], n = o.length; for (i = 0; i < n; i++) { var A = o[(i + n - 1) % n], B = o[i], C = o[(i + 1) % n], d1 = B.distanceTo(A), d2 = C.distanceTo(B); if (d1 < 5 || d2 < 5) continue; var n1 = [(B.y - A.y) / d1, -(B.x - A.x) / d1], n2 = [(C.y - B.y) / d2, -(C.x - B.x) / d2], cr = (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x), dt = n1[0] * n2[0] + n1[1] * n2[1]; if (cr <= 0 || Math.abs(dt) > 0.35) continue; var bx = n1[0] + n2[0], bz = n1[1] + n2[1], bl = Math.hypot(bx, bz); bx /= bl; bz /= bl; if (full(F, B.x + bx * 2, B.y + bz * 2) || full(F, B.x + n1[0] * 2, B.y + n1[1] * 2) || full(F, B.x + n2[0] * 2, B.y + n2[1] * 2)) continue; for (f = 1; f < m.fl; f++) add(F, "corner", B.x, m.base + f * FH, B.y, bx, bz, 1, b.tint); } }
  }
  function inP(o, x, z) { var r = false; for (var i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i].y > z) !== (o[j].y > z) && x < (o[j].x - o[i].x) * (z - o[i].y) / (o[j].y - o[i].y) + o[i].x) r = !r; return r; }
  // sheds of rusted tin and blue tarpaulin on posts, water tanks, dishes, old timber: clear of the stair's little house
  function roofs(F, b, rings, tank) {
    var m = b.m, r = b.r, rec = b.rec, P = F.P, t = tile(F, m.x, m.z).s, o = rings[0], y = m.top, posts = [], i; if (m.area < 60 || m.taj) return; var bi = 0, bl = 0; for (i = 0; i < o.length; i++) { var d = o[i].distanceTo(o[(i + 1) % o.length]); if (d > bl) { bl = d; bi = i; } } var p = o[bi], q = o[(bi + 1) % o.length], yaw = Math.atan2(-(q.y - p.y), q.x - p.x), c = Math.cos(yaw), s = Math.sin(yaw), box = [1e9, -1e9, 1e9, -1e9]; o.forEach(function (v) { box[0] = Math.min(box[0], v.x); box[1] = Math.max(box[1], v.x); box[2] = Math.min(box[2], v.y); box[3] = Math.max(box[3], v.y); });
    var used = [], shaft = rec.shaft && [rec.shaft.x - P.ox, rec.shaft.z - P.oz]; if (tank) used.push([tank[0], tank[2], 1.6]); if (shaft) { var ff = LVS.Interiors.frame(shaft[0], shaft[1], rec.shaft.a), mid = ff(0, rec.shaft.l / 2), ex = ff(0, -1.4); used.push([mid[0], mid[1], rec.shaft.l / 2 + 1], [ex[0], ex[1], 1.4]); }
    function spot(w, d) { for (var k = 0; k < 14; k++) { var x = box[0] + r() * (box[1] - box[0]), z = box[2] + r() * (box[3] - box[2]), rr = Math.hypot(w, d) / 2, ok = !used.some(function (u) { return Math.hypot(u[0] - x, u[1] - z) < u[2] + rr; }); for (var e = 0; e < 9 && ok; e++) { var u = (e % 3 - 1) * (w / 2 + 0.7), v = ((e / 3 | 0) - 1) * (d / 2 + 0.7), X = x + u * c + v * s, Z = z - u * s + v * c; if (!rings.every(function (R0, h) { return inP(R0, X, Z) === !h; })) ok = false; } if (ok) { used.push([x, z, rr]); t.F = { x: x, y: y, z: z, c: c, s: s }; return [x, z]; } } return null; }
    function W2(at, u, v) { return [at[0] + u * c + v * s + P.ox, at[1] - u * s + v * c + P.oz]; }
    var n = Math.min(7, 2 + (m.area / 170 | 0)), chance = b.k === "tower" ? 0.2 : b.k === "stone" ? 0.55 : 0.8; for (var k = 0; k < n; k++) {
      if (r() < chance) { var w = 3 + r() * Math.min(8, Math.sqrt(m.area) * 0.42), d = 2.8 + r() * 3.4, at = spot(w, d), blue = r() < 0.4, cl = new THREE.Color(blue ? [0x1a5fc0, 0x2470cc, 0x1f5f9c][r() * 3 | 0] : [0x7d4024, 0x8d8a84, 0x66625c, 0x9a5230, 0x55524d, 0x6e3a26][r() * 6 | 0]).multiplyScalar(0.8), h = 2.35 + r() * 0.3; if (!at) continue; var N = blue ? 5 : Math.round(w / 0.42); 
        for (i = 0; i < N; i++) { var x0 = -w / 2 + i * w / N, x1 = x0 + w / N, sg = blue ? (i % 2 ? 0.1 : 0) : 0, sh = blue ? 1 : i % 2 ? 0.78 : 1; t.face([[x0, h + sg, d / 2 + 0.2], [x1, h + (blue ? 0.1 - sg : 0), d / 2 + 0.2], [x1, h + 0.5 + (blue ? 0.1 - sg : 0), -d / 2 - 0.2], [x0, h + 0.5 + sg, -d / 2 - 0.2]], cl, blue ? "cloth" : "metal", sh); }
        [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(function (e) { var px = e[0] * (w / 2 - 0.1), pz = e[1] * d / 2; t.bar([px, 0, pz], [px, h + (e[1] < 0 ? 0.48 : 0.02), pz], 0.09, 0x5a4632, "wood"); posts.push(W2(at, px, pz)); }); if (r() < 0.5) { t.box(-w / 2, w / 2, 0, 1.1, -d / 2, -d / 2 + 0.06, [0x7d4a30, 0x8d8a84, 0x4f6a72][r() * 3 | 0], "metal", "b"); posts.push(W2(at, -w / 2, -d / 2).concat(W2(at, w / 2, -d / 2))); }
      }
    }
    for (k = 0; k < 1 + (m.area / 400 | 0); k++) { at = spot(2.2, 1.6); if (at) { var big = r() < 0.5; if (big) { t.box(-1.1, 1.1, 0.4, 1.7, -0.8, 0.8, 0x8d887c, "concrete", "bu"); t.box(-1.2, 1.2, 1.7, 1.8, -0.9, 0.9, 0x7a756a, "concrete", "bu"); [-0.9, 0.9].forEach(function (x) { t.box(x - 0.12, x + 0.12, 0, 0.4, -0.7, 0.7, 0x77726a, "concrete", "tb"); }); posts.push(W2(at, -1.1, 0).concat(W2(at, 1.1, 0), 0.8)); } else { [-0.6, 0.6].forEach(function (x) { t.tube(x, 0, 0.1, 1.15, 0.5, 9, 0x1b1c1e, "paint"); t.tube(x, 0, 1.15, 1.32, 0.28, 7, 0x1b1c1e, "paint"); t.disc(x, 1.15, 0, 0.5, 9, 0x26282a, "paint", true); t.disc(x, 1.32, 0, 0.28, 7, 0x26282a, "paint", true); }); posts.push(W2(at, -0.6, 0).concat(W2(at, 0.6, 0), 0.5)); } } }
    if (r() < 0.6) { at = spot(0.8, 0.8); if (at) { t.bar([0, 0, 0], [0, 0.9, 0], 0.06, 0x6d6a65, "metal"); for (i = 0; i < 9; i++) { var a = i / 9 * 6.2832, a2 = (i + 1) / 9 * 6.2832; t.face([[0, 0.95, 0], [Math.cos(a) * 0.42, 1.2 + Math.sin(a) * 0.36, 0.14 - Math.sin(a) * 0.16], [Math.cos(a2) * 0.42, 1.2 + Math.sin(a2) * 0.36, 0.14 - Math.sin(a2) * 0.16]], 0xb9b6ad, "metal", [0.6, 1, 1]); } posts.push(W2(at, 0, 0)); } }
    t.F = null; if (posts.length) { var ex0 = rec.extra; rec.extra = function (W) { if (ex0) ex0(W); posts.forEach(function (q) { W(q[0], q[1], q.length > 3 ? q[2] : q[0] + 0.02, q.length > 3 ? q[3] : q[1], y, y + (q.length > 3 ? 1.2 : 2.2), q[4] || 0.06); }); }; }
  }

  /* ---------------- the boards over the shops ---------------- */
  var NAME = [["MOTIBAUG GENERAL STORES", "मोतीबाग जनरल स्टोअर्स", 0], ["RAFTAAR MOBILE POINT", "मोबाईल रिपेअरिंग • RECHARGE", 1], ["SITARA TAILORS", "ستارہ ٹیلرز", 2], ["CHIMANBAI MASALA BHANDAR", "चिमणबाई मसाला भांडार", 3], ["SAGARIKA MEDICAL", "सागरिका मेडिकल • CHEMIST", 4], ["DARYA CAFE", "دریا کیفے • SNACKS & TEA", 5], ["NAVLAI SAREES", "नवलाई साडी सेंटर", 6], ["BATATA KATTA", "बटाटा वडा • वडा पाव", 3], ["ZULFI HAIR SALOON", "زلفی ہیئر سیلون", 7], ["PATANG BOOKS & XEROX", "XEROX • LAMINATION • STATIONERY", 1], ["CHAPPAL KATTA", "चप्पल कट्टा • FOOTWEAR", 2], ["GULMOHUR SWEETS", "गुलमोहर मिठाई", 0], ["ABBA & SONS HARDWARE", "PAINTS • PIPES • TOOLS", 5], ["LAL DARWAJA OPTICS", "चष्मे • EYE TESTING", 4], ["JHILMIL BANGLES", "झिलमिल बांगड्या", 6], ["COLABA CURIOS", "BRASS • SHAWLS • ANTIQUES", 7]];
  var STY = [["#7d1f1c", "#f3d9a0"], ["#1d3f7a", "#ffffff"], ["#e9e2cf", "#8a1c1c"], ["#c9731a", "#fff6df"], ["#1d6a4c", "#ffffff"], ["#23211f", "#d8b365"], ["#7a2358", "#ffe9b0"], ["#e8dfc4", "#234a78"]];
  function boards() {
    var c = cv(1024, 1024), g = c.getContext("2d"), r = rng(515); g.textAlign = "center"; g.textBaseline = "middle";
    function one(x, y, w, h, n, k) {
      var s = STY[(n[2] + k * 3) % 8], i; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s[0]; g.fillRect(x, y, w, h); if (r() < 0.5) { g.fillStyle = s[1]; g.globalAlpha = 0.9; g.fillRect(x, y + h * 0.7, w, h * 0.3); g.globalAlpha = 1; } else { g.strokeStyle = s[1]; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, w - 6, h - 6); }
      g.fillStyle = s[1]; var f = h * 0.52; do { g.font = "800 " + f + "px 'Noto Sans','Arial Narrow',system-ui,sans-serif"; f -= 1; } while (f > 7 && g.measureText(n[0]).width > w - 14); g.fillText(n[0], x + w / 2, y + h * 0.38); g.fillStyle = g.globalAlpha === 1 && r() < 2 ? s[1] : s[0]; f = h * 0.24; g.font = "700 " + f + "px 'Noto Sans Devanagari','Noto Nastaliq Urdu','Noto Naskh Arabic','Nirmala UI',system-ui,sans-serif"; var tw = Math.min(w - 12, g.measureText(n[1]).width); g.fillStyle = s[0]; g.fillRect(x + (w - tw) / 2 - 5, y + h * 0.69, tw + 10, h * 0.3); g.fillStyle = s[1]; g.fillText(n[1], x + w / 2, y + h * 0.84, w - 12);
      for (i = 0; i < 14; i++) { g.fillStyle = "rgba(30,24,18," + r() * 0.22 + ")"; g.fillRect(x + r() * w, y, 1 + r() * 5, h * (0.3 + r() * 0.7)); } var l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, "rgba(20,16,12,.42)"); l.addColorStop(0.25, "rgba(20,16,12,.08)"); l.addColorStop(1, "rgba(20,16,12,.2)"); g.fillStyle = l; g.fillRect(x, y, w, h); g.restore();
    }
    for (var i = 0; i < 16; i++) one(i % 2 * 512, (i >> 1) * 64, 512, 64, NAME[i], 0); for (i = 0; i < 32; i++) one(i % 4 * 256, 512 + (i >> 2) * 64, 256, 64, NAME[(i * 5 + 3) % 16], i < 16 ? 1 : 2);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function signMesh(F) {
    if (!F.signs.length) return; var p = [], n = [], u = [], c = [], ix = [], t = boards(); F.signs.forEach(function (s) {
      var wide = s.w / s.h > 5.6, k = wide ? s.n % 16 : 16 + (s.n % 16 + 13) * 13 % 16 + (s.n & 16), U0 = wide ? k % 2 * 0.5 : (k - 16) % 4 * 0.25, V1 = 1 - (wide ? (k >> 1) * 0.0625 : 0.5 + ((k - 16) >> 2) * 0.0625), uw = wide ? 0.5 : 0.25, rx = s.nz, rz = -s.nx, h = s.w / 2;
      function q(P, N, U, sh) { var b = p.length / 3; P.forEach(function (e, i) { p.push(s.x + rx * e[0] + s.nx * e[2], s.y + e[1], s.z + rz * e[0] + s.nz * e[2]); n.push(N[0] * rx + N[2] * s.nx, N[1], N[0] * rz + N[2] * s.nz); u.push(U0 + uw * U[i][0], V1 - 0.0625 * (1 - U[i][1])); c.push(sh, sh, sh); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      var o = s.o, o2 = o + s.tilt, H = s.h, d = [0.02, 0.5], e2 = [0.04, 0.96]; q([[-h, 0, o], [h, 0, o], [h, H, o2], [-h, H, o2]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 1); q([[-h, 0, 0], [h, 0, 0], [h, 0, o], [-h, 0, o]], [0, -1, 0], [d, d, d, d], 0.35); q([[-h, H, o2], [h, H, o2], [h, H, 0], [-h, H, 0]], [0, 1, 0], [d, d, d, d], 0.8); q([[-h, 0, 0], [-h, 0, o], [-h, H, o2], [-h, H, 0]], [-1, 0, 0], [d, d, d, d], 0.6); q([[h, 0, o], [h, 0, 0], [h, H, 0], [h, H, o2]], [1, 0, 0], [d, d, d, d], 0.6);
      if (!s.arc && s.r < 0.3) { k = 16 + (s.n * 7 + 5) % 32; U0 = (k - 16) % 4 * 0.25; V1 = 1 - (0.5 + ((k - 16) >> 2) * 0.0625); uw = 0.25; var x = -h + 0.12, z0 = 0.32, z1 = 1.15, y0 = H + 0.15, y1 = y0 + 0.42; q([[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.95); q([[x - 0.06, y0, z0], [x - 0.06, y0, z1], [x - 0.06, y1, z1], [x - 0.06, y1, z0]], [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.95); q([[x - 0.06, y0, z1], [x, y0, z1], [x, y1, z1], [x - 0.06, y1, z1]], [0, 0, 1], [e2, e2, e2, e2], 0.6); }      // a small board hung out over the pavement
    });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeBoundingSphere();
    var m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, color: 0x9a9a9a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }); F.P.own.push(m, t); F.P.lit.push(m); F.P.group.add(own(new THREE.Mesh(g, m), true));
  }

  /* the plain blocks beyond the edge of the square, in the same fronts: list of [x, y, z, scale, yaw] */
  function beyond(F, list) {
    var r = rng(808), rows = []; ["rcc", "deco", "old", "rcc", "tower", "deco"].forEach(function (k) { var T = TYPE[k], o = F.tab.length / 4; for (var f = 0; f < 5; f++) for (var i = 0; i < 8; i++) { var L = f === 4 ? T.par : f === 0 ? T.low[0] : i % 4 === 2 ? T.bal[0][0] : wpick(T.up[0], r())[0]; F.tab.push(IX[L], IX[L], 0, r() * 255 | 0); } rows.push([o, k]); });
    var W = {}; list.forEach(function (q) { var K = rows[r() * rows.length | 0], c = new THREE.Color(pick1(TINT[K[1]], r)).multiplyScalar(0.55 + r() * 0.1), s = q[3] * (0.8 + r() * 0.4), hw = 12 * q[3], hd = 10.5 * q[3], H = 13.6 * s, y = q[1], co = Math.cos(q[4]), si = Math.sin(q[4]), P = function (u, yy, v) { return [q[0] + u * co + v * si, yy, q[2] - u * si + v * co]; }, w = W[(q[0] > 0 ? 1 : 0) + (q[2] > 0 ? 2 : 0)] || (W[(q[0] > 0 ? 1 : 0) + (q[2] > 0 ? 2 : 0)] = new WBuf()), sd = 6 + r() * 0.9;
      [[0, 1, hw, hd], [1, 0, hd, hw], [0, -1, hw, hd], [-1, 0, hd, hw]].forEach(function (e) { var A = function (t, yy) { return P(e[0] * e[3] + e[1] * t * e[2], yy, e[1] * e[3] - e[0] * t * e[2]); }, L = e[2] * 2, D = function (s0, yy) { return [s0, yy - y, y + H - yy, L / 8]; }; w.quad([A(-1, y - 2), A(1, y - 2), A(1, y + H), A(-1, y + H)], [e[0] * co + e[1] * si, 0, e[1] * co - e[0] * si], c, [[0, -0.5], [8, -0.5], [8, 4.25], [0, 4.25]], [D(0, y - 2), D(L, y - 2), D(L, y + H), D(0, y + H)], [K[0], 8, 5, sd]); });
      var b = w.p.length / 3; w.roof = sd; [[-1, -1], [-1, 1], [1, 1], [1, -1]].forEach(function (e) { var a = P(e[0] * hw, y + H - 0.4, e[1] * hd); w.v(a[0], a[1], a[2], 0, 0, new THREE.Color(0.32, 0.3, 0.27)); }); w.i.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    Object.keys(W).forEach(function (k) { F.far.push(W[k]); });
  }

  async function finish(F) {
    var P = F.P, G = P.group, k; for (k in F.tiles) { var t = F.tiles[k], m = t.w.mesh(F.wall); if (m) G.add(m); if (t.s.i.length) { var g = t.s.geo(); g.computeBoundingSphere(); G.add(own(new THREE.Mesh(g, F.solid), true)); } } F.far.forEach(function (w) { var m = w.mesh(F.wall); m.castShadow = false; G.add(m); }); F.tiles = F.far = null; await pause();
    var n = Math.ceil(F.tab.length / 4 / 256), d = new Uint8Array(n * 1024); d.set(F.tab); var tt = new THREE.DataTexture(d, 256, n, THREE.RGBAFormat); tt.needsUpdate = true; F.uni.tTab.value = tt; F.tab = null; P.own.push(tt); P.lit.push(F.wall); signMesh(F); await pause();
    // the pieces near you: how many of each there can be, filled in as you move
    F.im = {}; KN.forEach(function (k) { var K = KIND[k]; if (!K.geo) { var b = new Pb(); K.fn(b); K.geo = b.geo(); K.tris = b.i.length / 3; } }); F.list = []; F.max = {}; Object.keys(F.bk).forEach(function (q) { var B = F.bk[q]; Object.keys(B.L).forEach(function (k) { var A = B.L[k] = new Float32Array(B.L[k]); F.max[k] = (F.max[k] || 0) + A.length / 9; }); F.list.push(B); }); F.bk = null; F.occ = null;
    KN.forEach(function (k) { if (!F.max[k]) return; var K = KIND[k], cap = Math.min(F.max[k], 420), m = new THREE.InstancedMesh(K.geo, F.solid, cap); m.userData.noEdit = m.userData.sharedGeo = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.count = 0; m.frustumCulled = false; m.castShadow = K.shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; G.add(m); F.im[k] = m; });
    F.at = null; F.k = 1;
  }

  /* ---------------- each frame: the pieces round you, those on walls that face you ---------------- */
  var DIR = null;
  function update(P) {
    var F = P.fronts; if (!F || !F.im) return; DIR = DIR || new THREE.Vector3(); var cam = st.camera, x = cam.position.x - P.ox, y = cam.position.y, z = cam.position.z - P.oz, low = !st.renderer.shadowMap.enabled; cam.getWorldDirection(DIR); var yaw = Math.atan2(DIR.x, DIR.z);
    if (F.at && Math.hypot(x - F.at[0], y - F.at[1], z - F.at[2]) < 4 && F.at[4] === low) { var dy = Math.abs(yaw - F.at[3]); if (dy > Math.PI) dy = 6.2832 - dy; if (dy < 0.35 || !low) return; }
    F.at = [x, y, z, yaw, low]; var R = (low ? 43 : 74) * F.k, budget = low ? 60000 : 190000, n = {}, k, q = [], i, tris = 0, fx = Math.sin(yaw), fz = Math.cos(yaw), cone = low && Math.abs(DIR.y) < 0.7; F.uni.uNear.value.set(x, y, z, R);
    for (k in F.im) n[k] = 0; for (i = 0; i < F.list.length; i++) { var B = F.list[i], d = Math.hypot(B.x - x, B.z - z); if (d < R * 2.2 + 12) q.push([d, B]); } q.sort(function (a, b) { return a[0] - b[0]; });
    for (i = 0; i < q.length; i++) { var L = q[i][1].L; for (k in L) { var A = L[k], K = KIND[k], m = F.im[k], M = m.instanceMatrix.array, C = m.instanceColor.array, c = n[k], r2 = R * K.reach, cap = C.length / 3; if (q[i][0] - 12 > r2) continue; r2 *= r2; for (var j = 0; j < A.length && c < cap; j += 9) { var ex = x - A[j], ey = y - A[j + 1], ez = z - A[j + 2], h2 = ex * ex + ez * ez; if (h2 + ey * ey > r2 || ex * A[j + 3] + ez * A[j + 4] < -0.4) continue; if (cone && h2 > 80) { var f = -(ex * fx + ez * fz); if (f < 0 || f * f < h2 * 0.09) continue; } var o = c * 16, s = A[j + 5], nx = A[j + 3], nz = A[j + 4]; M[o] = nz * s; M[o + 1] = 0; M[o + 2] = -nx * s; M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 8] = nx; M[o + 9] = 0; M[o + 10] = nz; M[o + 12] = A[j]; M[o + 13] = A[j + 1]; M[o + 14] = A[j + 2]; M[o + 15] = 1; o = c * 3; C[o] = A[j + 6]; C[o + 1] = A[j + 7]; C[o + 2] = A[j + 8]; c++; tris += K.tris; } n[k] = c; } if (tris > budget) break; }
    for (k in F.im) { m = F.im[k]; m.count = n[k]; m.visible = n[k] > 0; if (n[k]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[k] * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n[k] * 3); m.instanceColor.needsUpdate = true; } } F.tris = tris;
    if (tris > budget) F.k = Math.max(0.5, F.k * 0.9); else if (tris < budget * 0.6 && F.k < 1) F.k = Math.min(1, F.k * 1.05);
  }
  function unload(P) { P.fronts = null; if (TEX) { TEX.col.dispose(); TEX.dat.dispose(); } if (noise) noise.dispose(); Object.keys(KIND).forEach(function (k) { if (KIND[k].geo) KIND[k].geo.dispose(); }); }
  // a panelled pair of leaves, for the front doors
  function leaf() { LAY = LVS.Surface.LAY; var b = new Pb(), W = 0xffffff; b.box(-0.6, 0.6, 0, 2.25, -0.03, 0.015, W, "wood", "b"); [-1, 1].forEach(function (s) { [[0.12, 0.72], [0.84, 1.28], [1.4, 2.1]].forEach(function (y) { var x0 = s > 0 ? 0.07 : -0.53, x1 = s > 0 ? 0.53 : -0.07; b.box(x0, x1, y[0], y[1], 0.015, 0.035, new THREE.Color(0.72, 0.72, 0.72), "wood", "u"); }); }); b.box(-0.012, 0.012, 0, 2.25, 0.015, 0.022, 0x3a3a3a, "wood", "tus"); b.box(0.04, 0.09, 1, 1.18, 0.015, 0.07, 0xc9a24a, "metal"); return b.geo(); }
  return { leaf: leaf, wants: wants, begin: begin, building: building, edge: edge, crown: crown, roofs: roofs, beyond: beyond, finish: finish, update: update, unload: unload, buf: function (F, b) { var w = tile(F, b.m.x, b.m.z).w; w.roof = b.seed; return w; }, TYPE: TYPE, Pen: Pb, strip: strip, _tris: function (P) { return P.fronts && P.fronts.tris; } };
})();
