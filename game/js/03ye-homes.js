/* =========================================================================
   LVS.Homes — 🚪 the flats of the seafront's and the islands' blocks
   ---------------------------------------------------------------------------
   Each storey of a block (js/03t-blocks.js) is a rectangle beside the stair
   hall. plan() cuts it into one or two homes: 1 RK, 1, 2, 3 or 4 BHK by the
   room there is. Every home has its hall, a kitchen of its own and bathrooms
   with a WC, a basin and a shower; from 2 BHK up the main bedroom has its own
   bathroom. Then furniture against the walls: nothing stands in a doorway,
   and a 0.7 m wide walker must still get from every door to every other, or
   the piece goes.
   plan() and look() know nothing of three.js (tested in Node).
   draw() puts LVS.Fittings (js/03wb-fittings.js) in a storey when you are on
   it, and frees them when you leave; without that module, plain pieces.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Homes = (function () {
  var BODY = 0.36, CELL = 0.12;
  // width, depth, height, stands on the floor (solid)
  var SIZE = {
    bed_double: [1.65, 2.1, 0.6, 1], bed_single: [0.95, 2.0, 0.6, 1], wardrobe: [1.25, 0.62, 2.1, 1], nightstand: [0.45, 0.4, 0.5, 1], dresser_mirror: [1.0, 0.48, 1.7, 1], study_desk: [1.1, 0.6, 0.76, 1], bookshelf: [0.95, 0.32, 1.95, 1], sofa3: [2.05, 0.9, 0.6, 1], sofa2: [1.5, 0.9, 0.6, 1], armchair: [0.84, 0.9, 0.6, 1],
    coffee_table: [1.15, 0.6, 0.42, 1], tv_unit: [1.65, 0.42, 0.55, 1], dining4: [1.2, 1.4, 0.76, 1], dining6: [1.7, 1.4, 0.76, 1], shoe_rack: [0.8, 0.34, 0.95, 1], pooja: [0.62, 0.42, 1.62, 1], kitchen_counter: [1, 0.62, 0.9, 1], kitchen_sink: [1, 0.62, 0.9, 1], kitchen_hob: [1, 0.62, 0.9, 1], fridge: [0.64, 0.68, 1.6, 1], washing_machine: [0.62, 0.62, 0.9, 1],
    wc_western: [0.48, 0.72, 0.8, 1], washbasin: [0.58, 0.48, 0.9, 1], shower: [0.9, 0.9, 2.1, 0], plant: [0.4, 0.4, 0.8, 0]
  };
  function rng(s) { s = Math.max(1, Math.abs(Math.round(s)) % 2147483646); return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ---------------- the rooms ---------------- */
  /* o: { x0, x1, z0, z1: the storey beside the hall (its wall at x0); dz: where the landing's door is; seed, k }
     → { rooms: [{ type, flat, rects: [[x0, x1, z0, z1]] }], doors: [{ ax, at, c, w, front, open }], flats: [{ bhk }] }
     a door in a wall of constant x has ax "x" (at = x, c = z); of constant z, ax "z" */
  function plan(o) {
    var P = { rooms: [], doors: [], flats: [], items: [] }, W = o.x1 - o.x0, D = o.z1 - o.z0, a = o.x0, b = o.x1, z0 = o.z0, z1 = o.z1, R = rng((o.seed || 1) * 104729 + 5), RF = rng((o.seed || 1) * 7919 + (o.k || 0) * 15485863 + 5); R(); R(); RF();       // the same rooms on every storey, furnished differently
    if (W < 3.2 || D < 4.2) return null;
    function flat(bhk) { P.flats.push({ bhk: bhk }); return P.flats.length - 1; }
    function room(f, type, rects) { P.rooms.push({ type: type, flat: f, rects: rects }); }
    function door(ax, at, c, w, extra) { var d = { ax: ax, at: at, c: c, w: w || 0.9 }; if (extra) for (var k in extra) d[k] = extra[k]; P.doors.push(d); }
    // living room the whole depth on the left, a strip of kitchen, passage and bathrooms, bedrooms on the right
    function column(y0, y1, entry) {
      var d = y1 - y0, big = d >= 7.2 && W >= 8.4, st = Math.min(2.4, W * 0.24 + 0.1), lw = Math.max(3.1, Math.min(4.6, W * 0.38)), s0 = a + lw, s1 = s0 + st, f = flat(big ? 2 : 1);
      room(f, "living", [[a, s0, y0, y1]]); door("x", a, entry, 1.0, { front: true });
      if (big) {
        var q = Math.min(y0 + d * 0.62, y1 - 2.74), m = q;                                              // the passage's middle; where the bedrooms part
        room(f, "kitchen", [[s0, s1, y0, q - 2.75]]); room(f, "bath", [[s0, s1, q - 2.75, q - 1.0]]); room(f, "passage", [[s0, s1, q - 1.0, q + 1.0]]); room(f, "bath", [[s0, s1, q + 1.0, y1]]);
        room(f, "bed", [[s1, b, y0, m - 0.02]]); room(f, "master", [[s1, b, m - 0.02, y1]]);
        door("x", s0, (y0 + q - 2.75) / 2, 0.9); door("x", s0, q, 1.1, { open: true }); door("z", q - 1.0, s0 + 0.56, 0.8, { bath: true }); door("x", s1, q - 0.5, 0.9); door("x", s1, q + 0.5, 0.86); door("x", s1, y1 - 0.56, 0.8, { bath: true });
      } else {
        var bd = Math.max(1.65, Math.min(1.9, d - 2.95)), kd = Math.max(1.9, d - bd - 1.05), p0 = y0 + bd, p1 = y1 - kd; if (o.front === false) { p0 = y0 + kd; p1 = y1 - bd; }
        if (o.front === false) { room(f, "kitchen", [[s0, s1, y0, p0]]); room(f, "bath", [[s0, s1, p1, y1]]); door("z", p1, s0 + 0.56, 0.8, { bath: true }); door("z", p0, (s0 + s1) / 2, 0.86); }
        else { room(f, "bath", [[s0, s1, y0, p0]]); room(f, "kitchen", [[s0, s1, p1, y1]]); door("z", p0, s0 + 0.56, 0.8, { bath: true }); door("z", p1, (s0 + s1) / 2, 0.86); }
        room(f, "passage", [[s0, s1, p0, p1]]); door("x", s0, (p0 + p1) / 2, Math.min(0.96, p1 - p0 - 0.1), { open: true });
        if (b - s1 > 5) { room(f, "master", [[s1, b - 1.7, y0, y1], [b - 1.7, b, y0 + 2.1, y1]]); room(f, "bath", [[b - 1.7, b, y0, y0 + 2.1]]); door("x", b - 1.7, y0 + 1.54, 0.8, { bath: true }); }
        else room(f, "master", [[s1, b, y0, y1]]);
        door("x", s1, (p0 + p1) / 2, 0.86);
      }
    }
    // a whole storey: living and dining in front, the kitchen and bedrooms round it, each its bathroom
    function whole(four) {
      var f = flat(four ? 4 : 3), kw = Math.max(2.6, W * 0.24), cb = 1.9, s0 = a + kw + cb, s1 = s0 + 1.25, zl = Math.min(o.dz - 0.8, z1 - 5.2), zk = z0 + Math.max(3.0, (zl - z0) * 0.55), zb = zl - 2.05, mid = Math.max(s1 + 0.45, a + kw + (W - kw) * 0.46);
      room(f, "living", [[a, s1, zl, z1], [a, a + kw, zk, zl]]); door("x", a, o.dz, 1.0, { front: true });
      room(f, "kitchen", [[a, a + kw, z0, zk]]); door("z", zk, a + kw * 0.68, 0.9);
      room(f, "bath", [[a + kw, s0, zb, zl]]); door("z", zl, a + kw + 0.56, 0.8, { bath: true });
      room(f, "passage", [[s0, s1, zb, zl]]); door("z", zl, (s0 + s1) / 2, 1.05, { open: true });
      room(f, "bed", [[a + kw, mid, z0, zb]]); door("z", zb, (s0 + Math.min(s1, mid)) / 2, 0.86);
      room(f, "bed", [[mid, b, z0, zb], [s1, b - 1.95, zb, zl]]); door("x", s1, zb + 0.75, 0.86); room(f, "bath", [[b - 1.95, b, zb, zl]]); door("x", b - 1.95, zl - 0.56, 0.8, { bath: true });
      if (!four) { room(f, "master", [[s1, b, zl + 2.3, z1], [s1, b - 1.95, zl, zl + 2.3]]); room(f, "bath", [[b - 1.95, b, zl, zl + 2.3]]); door("x", s1, zl + 0.75, 0.9); door("x", b - 1.95, zl + 1.74, 0.8, { bath: true }); }
      else {
        var m4 = s1 + (b - s1) * 0.48;
        room(f, "passage", [[s1, m4, zl, zl + 1.15]]); door("x", s1, zl + 0.575, 0.98, { open: true });
        room(f, "bed", [[s1, m4, zl + 3.2, z1], [s1, m4 - 1.75, zl + 1.15, zl + 3.2]]); door("z", zl + 1.15, s1 + 0.7, 0.86); room(f, "bath", [[m4 - 1.75, m4, zl + 1.15, zl + 3.2]]); door("x", m4 - 1.75, zl + 2.64, 0.8, { bath: true });
        room(f, "master", [[m4, b, zl + 2.3, z1], [m4, b - 1.95, zl, zl + 2.3]]); door("x", m4, zl + 0.575, 0.86); room(f, "bath", [[b - 1.95, b, zl, zl + 2.3]]); door("x", b - 1.95, zl + 1.74, 0.8, { bath: true });
      }
    }
    // small storeys: the living room across the front (or the back, where the landing is), the rest behind it
    function small() {
      var rk = W < 5.3, f = flat(rk ? 0 : 1), back = rk ? 2.4 : Math.max(2.9, Math.min(4.2, D * 0.45)), up = o.dz - z0 > back + 0.6, y0 = up ? z0 : z1 - back, y1 = up ? z0 + back : z1, w = up ? y1 : y0;
      if (!up && z1 - back < o.dz + 0.55) { room(f, "living", [[a, b, z0, z1]]); door("x", a, o.dz, 1.0, { front: true }); return; }
      door("x", a, o.dz, 1.0, { front: true });
      if (rk) { var c = b - Math.min(1.62, W * 0.48); room(f, "studio", [up ? [a, b, y1, z1] : [a, b, z0, y0]]); room(f, "bath", [[c, b, y0, y1]]); door("z", w, c + 0.56, 0.8, { bath: true }); room(f, "kitchen", [[a, c, y0, y1]]); door("z", w, (a + c) / 2, 0.9, { open: true }); }
      else { var k1 = a + Math.max(1.8, W * 0.30), k2 = k1 + Math.max(1.5, W * 0.2); room(f, "living", [up ? [a, b, y1, z1] : [a, b, z0, y0]]); room(f, "kitchen", [[a, k1, y0, y1]]); door("z", w, (a + k1) / 2, 0.86); room(f, "bath", [[k1, k2, y0, y1]]); door("z", w, k1 + 0.56, 0.8, { bath: true }); room(f, "master", [[k2, b, y0, y1]]); door("z", w, k2 + 0.65, 0.86); }
    }
    if (W >= 9.9 && D >= 11.2) {
      var cut = o.dz + 0.72, two = z1 - cut >= 4.3 && cut - z0 >= 6.4, kind = R();
      if (two && kind < 0.42) { column(z0, cut, o.dz); o.front = true; column(cut, z1, Math.min(z1 - 1.0, cut + 1.5)); }        // two homes on the landing
      else whole(W >= 12.2 && kind > 0.55);
    } else if (W >= 8.4 && D >= 6.4 && D <= 11.2) column(z0, z1, o.dz);
    else small();
    P.flats.forEach(function (f, i) { f.no = (o.k || 0) * 100 + i + 1; });
    P.walls = walls(P, o);
    furnish(P, o, RF);
    return P;
  }

  /* ---------------- the walls between: each stretch once, with what is on either side ---------------- */
  // → [{ ax, at, a, b, lo, hi, gaps: [{ a, b, y? }] }]   lo / hi: the rooms on the smaller / larger side (−1: the hall)
  function walls(P, o) {
    var L = { x: {}, z: {} };
    P.rooms.forEach(function (r, i) {
      r.rects.forEach(function (q) {
        [["x", q[0], q[2], q[3], 1], ["x", q[1], q[2], q[3], 0], ["z", q[2], q[0], q[1], 1], ["z", q[3], q[0], q[1], 0]].forEach(function (e) { var k = e[1].toFixed(2); (L[e[0]][k] = L[e[0]][k] || { at: e[1], s: [] }).s.push({ a: e[2], b: e[3], hi: e[4], r: i }); });
      });
    });
    var out = [];
    ["x", "z"].forEach(function (ax) {
      Object.keys(L[ax]).forEach(function (k) {
        var l = L[ax][k], cuts = [], lim = ax === "x" ? [o.x0, o.x1] : [o.z0, o.z1]; if (Math.abs(l.at - lim[1]) < 0.02 || ((ax === "z" || o.shell) && Math.abs(l.at - lim[0]) < 0.02)) return;      // the building's own walls
        var outer = ax === "x" && Math.abs(l.at - lim[0]) < 0.02;
        l.s.forEach(function (s) { cuts.push(s.a, s.b); }); cuts.sort(function (p, q) { return p - q; });
        var run = null;
        for (var i = 0; i < cuts.length - 1; i++) {
          if (cuts[i + 1] - cuts[i] < 0.02) continue; var c = (cuts[i] + cuts[i + 1]) / 2, lo = -1, hi = -1; l.s.forEach(function (s) { if (s.a < c && s.b > c) { if (s.hi) hi = s.r; else lo = s.r; } });
          if (lo === hi) { run = null; continue; }
          if (run && run.lo === lo && run.hi === hi && Math.abs(run.b - cuts[i]) < 0.02) run.b = cuts[i + 1]; else { run = { ax: ax, at: l.at, a: cuts[i], b: cuts[i + 1], lo: lo, hi: hi, outer: outer, gaps: [] }; out.push(run); }
        }
      });
    });
    P.doors.forEach(function (d) { out.forEach(function (w) { if (w.ax === d.ax && Math.abs(w.at - d.at) < 0.03 && d.c > w.a && d.c < w.b) { d.lo = w.lo; d.hi = w.hi; w.gaps.push({ a: d.c - d.w / 2, b: d.c + d.w / 2 }); } }); });
    out.forEach(function (w) { w.gaps.sort(function (p, q) { return p.a - q.a; }); });
    return out;
  }

  /* ---------------- the furniture ---------------- */
  function furnish(P, o, R) {
    var style = Math.floor(R() * 60);
    P.rooms.forEach(function (r, ri) {
      var q = r.rects[0], area = 0; r.rects.forEach(function (e) { area += (e[1] - e[0]) * (e[3] - e[2]); });
      var bb = [1e9, -1e9, 1e9, -1e9]; r.rects.forEach(function (e) { bb = [Math.min(bb[0], e[0]), Math.max(bb[1], e[1]), Math.min(bb[2], e[2]), Math.max(bb[3], e[3])]; });
      var nx = Math.ceil((bb[1] - bb[0]) / CELL), nz = Math.ceil((bb[3] - bb[2]) / CELL), solid = [], clear = [], pts = [], M = 0.06, floorG = null;
      function inside(x, z, m) { return r.rects.some(function (e, i) { return r.rects.length === 1 ? x > e[0] + m && x < e[1] - m && z > e[2] + m && z < e[3] - m : x >= e[0] && x <= e[1] && z >= e[2] && z <= e[3]; }) && (r.rects.length === 1 || !nearWall(x, z, m)); }
      function nearWall(x, z, m) { return P.walls.some(function (w) { if (w.lo !== ri && w.hi !== ri) return false; var u = w.ax === "x" ? x : z, v = w.ax === "x" ? z : x; return Math.abs(u - w.at) < m && v > w.a - m && v < w.b + m; }) || x < o.x0 + m || x > o.x1 - m || z < o.z0 + m || z > o.z1 - m; }
      P.doors.forEach(function (d) {
        if (d.lo !== ri && d.hi !== ri) return; var s = d.hi === ri ? 1 : -1, w = d.w / 2 + 0.08, dp = d.open ? 0.75 : d.bath && r.type === "bath" ? 0.9 : 0.98;
        clear.push(d.ax === "x" ? [Math.min(d.at, d.at + s * dp), Math.max(d.at, d.at + s * dp), d.c - w, d.c + w] : [d.c - w, d.c + w, Math.min(d.at, d.at + s * dp), Math.max(d.at, d.at + s * dp)]);
        pts.push(d.ax === "x" ? [d.at + s * 0.5, d.c] : [d.c, d.at + s * 0.5]);
      });
      function walk() {                                                              // can one still get from door to door?
        if (!pts.length) return true; var i, j, ok, seen = 0;
        if (!floorG) { floorG = new Uint8Array(nx * nz); for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) floorG[j * nx + i] = inside(bb[0] + (i + 0.5) * CELL, bb[2] + (j + 0.5) * CELL, M + BODY) ? 1 : 0; }
        ok = floorG.slice(); solid.forEach(function (s) { var i0 = Math.max(0, Math.floor((s[0] - BODY - bb[0]) / CELL + 0.5)), i1 = Math.min(nx, Math.ceil((s[1] + BODY - bb[0]) / CELL - 0.5)), j0 = Math.max(0, Math.floor((s[2] - BODY - bb[2]) / CELL + 0.5)), j1 = Math.min(nz, Math.ceil((s[3] + BODY - bb[2]) / CELL - 0.5)); for (var v = j0; v < j1; v++) for (var u = i0; u < i1; u++) ok[v * nx + u] = 0; });
        function cell(p) { return Math.max(0, Math.min(nz - 1, Math.floor((p[1] - bb[2]) / CELL))) * nx + Math.max(0, Math.min(nx - 1, Math.floor((p[0] - bb[0]) / CELL))); }
        function near(p) { var c = cell(p); for (var a = 0; a <= 2; a++) for (var u = -a; u <= a; u++) for (var v = -a; v <= a; v++) { var e = c + v * nx + u; if (ok[e]) return e; } return -1; }
        var goal = pts.map(near); if (goal.some(function (g) { return g < 0; })) return false; var Q = [goal[0]]; ok[goal[0]] = 2;
        while (Q.length) { var c = Q.pop(); seen++; [1, -1, nx, -nx].forEach(function (e) { if (ok[c + e] === 1) { ok[c + e] = 2; Q.push(c + e); } }); }
        r.free = seen * CELL * CELL; return goal.every(function (g) { return ok[g] === 2; });
      }
      function hit(b, L, m) { return L.some(function (s) { return b[0] < s[1] + m && b[1] > s[0] - m && b[2] < s[3] + m && b[3] > s[2] - m; }); }
      var FACE = { N: [0, 0, 1], S: [Math.PI, 0, -1], W: [Math.PI / 2, 1, 0], E: [-Math.PI / 2, -1, 0] };
      // a wall piece n on wall w ("N" the smaller z … ) of rect e, its middle at t along it
      function at(e, w, t, sz) { var h = sz[0] / 2, d = sz[1], g = M + 0.005; return w === "N" ? { x: t, z: e[2] + g, b: [t - h, t + h, e[2] + g, e[2] + g + d] } : w === "S" ? { x: t, z: e[3] - g, b: [t - h, t + h, e[3] - g - d, e[3] - g] } : w === "W" ? { x: e[0] + g, z: t, b: [e[0] + g, e[0] + g + d, t - h, t + h] } : { x: e[1] - g, z: t, b: [e[1] - g - d, e[1] - g, t - h, t + h] }; }
      function isWall(e, w, b) {                                                     // is there a wall, unbroken, behind it?
        var ax = w === "N" || w === "S" ? "z" : "x", f = w === "N" ? e[2] : w === "S" ? e[3] : w === "W" ? e[0] : e[1], u0 = ax === "z" ? b[0] : b[2], u1 = ax === "z" ? b[1] : b[3];
        if (Math.abs(f - (ax === "z" ? (w === "N" ? o.z0 : o.z1) : (w === "W" ? o.x0 : o.x1))) < 0.03 && (ax === "z" || w === "E" || o.shell)) return "out";
        return P.walls.some(function (l) { return l.ax === ax && Math.abs(l.at - f) < 0.03 && l.a < u0 + 0.05 && l.b > u1 - 0.05 && !l.gaps.some(function (g) { return g.a < u1 + 0.04 && g.b > u0 - 0.04; }); });
      }
      function spots(e, w, sz) { var a = (w === "N" || w === "S" ? e[0] : e[2]) + M + 0.02 + sz[0] / 2, b = (w === "N" || w === "S" ? e[1] : e[3]) - M - 0.02 - sz[0] / 2, L = [], n = Math.floor((b - a) / 0.12); for (var i = 0; i <= n; i++) L.push(a + i * 0.12); if (n >= 0) L.push(b); return { a: a, b: b, L: L }; }
      // the best place on the given walls; pull "mid" or "end"; room in front: front; or false
      function wall(name, ws, opt) {
        opt = opt || {}; var sz = SIZE[name], best = null, bs = 1e9; if (opt.w) sz = [opt.w, sz[1], sz[2], sz[3]];
        r.rects.forEach(function (e, ei) { ws.forEach(function (w, wi) {
          var S = spots(e, w, sz); S.L.forEach(function (t) {
            var A = at(e, w, t, sz), F = FACE[w], fr = opt.front || 0, zone = [A.b[0] + Math.min(0, F[1] * fr), A.b[1] + Math.max(0, F[1] * fr), A.b[2] + Math.min(0, F[2] * fr), A.b[3] + Math.max(0, F[2] * fr)];
            var sc = (opt.pull === "mid" ? Math.abs(t - (S.a + S.b) / 2) : Math.min(t - S.a, S.b - t)) + wi * (opt.order || 0.7) + ei * 1.5 + (opt.near ? Math.hypot(A.x - opt.near[0], A.z - opt.near[1]) : 0) + (opt.far ? -Math.hypot(A.x - opt.far[0], A.z - opt.far[1]) : 0); if (sc >= bs) return;
            if (hit(A.b, solid, 0.02) || hit(zone, solid, 0) || (sz[3] || opt.hang) && hit(A.b, clear, 0)) return; var wl = isWall(e, w, A.b); if (!wl || opt.tall && wl === "out" && opt.tall !== 2) return;
            bs = sc; best = { A: A, w: w, e: e, sz: sz, t: t };
          });
        }); });
        if (!best) return false; if (sz[3]) { solid.push(best.A.b); if (!walk()) { solid.pop(); return false; } }
        put(name, best.A.x, best.A.z, FACE[best.w][0], best.A.b, sz, opt); return best;
      }
      function put(name, x, z, ry, b, sz, opt) { P.items.push({ name: name, x: x, z: z, ry: ry, variant: opt && opt.v !== undefined ? opt.v : style + ri, room: ri, box: sz && sz[3] ? b : null, h: sz ? sz[2] : 0, top: opt && opt.top }); }
      function free(name, x, z, ry, opt) { var s = SIZE[name], t = Math.abs(Math.sin(ry)) > 0.5, w = (t ? s[1] : s[0]) / 2, d = (t ? s[0] : s[1]) / 2, b = [x - w, x + w, z - d, z + d]; if (![[b[0], b[2]], [b[1], b[2]], [b[0], b[3]], [b[1], b[3]]].every(function (c) { return inside(c[0], c[1], M); }) || hit(b, solid, opt && opt.gap || 0.02) || hit(b, clear, 0)) return false; solid.push(b); if (!walk()) { solid.pop(); return false; } put(name, x, z, ry, b, s, opt); return true; }
      function hang(name, w, e, t, v) { var A = at(e, w, t, [0.1, 0.1]); put(name, A.x, A.z, FACE[w][0], null, null, { v: v }); }
      function fan(e) { put("ceiling_fan", (e[0] + e[1]) / 2, (e[2] + e[3]) / 2, R(), null, null, { top: true, v: 0 }); }
      function light(e) { var m = [(e[0] + e[1]) / 2, (e[2] + e[3]) / 2]; ["N", "S", "W", "E"].some(function (w) { var ns = w === "N" || w === "S", t = ns ? m[0] : m[1]; if (isWall(e, w, at(e, w, t, [1.24, 0.1]).b) !== true) return false; hang("tube_light", w, e, t, 0); return true; }); }
      function behind(B) { return { N: "S", S: "N", W: "E", E: "W" }[B.w]; }
      // a bathroom: the shower a dry-walled corner of its own at the far end, the WC next, the basin by the door; one stands free before each of them
      function bath() {
        var dr = P.doors.filter(function (d) { return d.bath && (d.hi === ri || d.lo === ri); })[0], dp = dr ? (dr.ax === "x" ? [dr.at, dr.c] : [dr.c, dr.at]) : mid, WC = SIZE.wc_western, WB = SIZE.washbasin, got = null, ns = pts.length;
        function far(A) { return Math.hypot(A.x - dp[0], A.z - dp[1]); }
        function list(sz, ends, front) {
          var L = []; ALL.forEach(function (w) {
            var S = spots(q, w, sz), T = S.b < S.a - 0.001 ? [] : ends ? [S.a, S.b] : []; if (!ends) { for (var t = S.a; t < S.b; t += 0.16) T.push(t); if (S.b >= S.a) T.push(S.b); }
            T.forEach(function (t) { var A = at(q, w, t, sz), F = FACE[w], wl = isWall(q, w, A.b); if (!wl || hit(A.b, clear, ends ? 0.02 : 0)) return; L.push({ A: A, w: w, t: t, sz: sz, out: wl === "out", low: Math.abs(t - S.a) < 0.01, zone: [A.b[0] + Math.min(0, F[1] * front), A.b[1] + Math.max(0, F[1] * front), A.b[2] + Math.min(0, F[2] * front), A.b[3] + Math.max(0, F[2] * front)], p: [A.x + F[1] * (sz[1] + 0.40), A.z + F[2] * (sz[1] + 0.40)] }); });
          }); return L;
        }
        [[0.9, 0.9], [0.8, 0.8], [0.72, 0.72]].some(function (ss) {
          var Sh = list(ss, true, 0), C = list(WC, false, 0.36), W = list(WB, false, 0.34), all = [];
          Sh.forEach(function (s) { var cs = [(s.A.b[0] + s.A.b[1]) / 2, (s.A.b[2] + s.A.b[3]) / 2]; C.forEach(function (c) {
            if (hit(c.A.b, [s.A.b], 0.05) || hit(c.zone, [s.A.b], -0.12)) return; var cc = [(c.A.b[0] + c.A.b[1]) / 2, (c.A.b[2] + c.A.b[3]) / 2], ds = Math.hypot(cc[0] - cs[0], cc[1] - cs[1]); if (ds < 0.75) return;
            W.forEach(function (w) { if (hit(w.A.b, [s.A.b, c.A.b], 0.05) || hit(w.zone, [s.A.b, c.A.b], -0.1)) return; all.push([-1.3 * far(s.A) + 0.5 * ds + far(w.A) + (w.out ? 0.6 : 0) + (c.w === s.w ? -0.3 : 0), s, c, w]); });
          }); });
          all.sort(function (a, b) { return a[0] - b[0]; });
          for (var i = 0; i < all.length && i < 900 && !got; i += i < 60 ? 1 : 7) {
            var e = all[i], n = solid.length; solid.push(e[2].A.b, e[3].A.b); pts.push(e[2].p, e[3].p, [(e[1].A.b[0] + e[1].A.b[1]) / 2, (e[1].A.b[2] + e[1].A.b[3]) / 2]); if (walk()) got = e; else solid.length = n; pts.length = ns;
          }
          return got;
        });
        if (!got) { wall("wc_western", ALL, { far: dp, pull: "end" }); wall("washbasin", ALL, { near: dp }); r.tight = true; return; }
        var s = got[1], F = FACE[s.w], c = got[2], b = got[3], h = s.sz[0] / 2, cs = Math.cos(F[0]), sn = Math.sin(F[0]), side = (mid[0] - s.A.x) * cs - (mid[1] - s.A.z) * sn > 0 ? 1 : -1;        // side: which way, in the shower's own frame, the room is
        put("wc_western", c.A.x, c.A.z, FACE[c.w][0], c.A.b, WC, { v: style }); put("washbasin", b.A.x, b.A.z, FACE[b.w][0], b.A.b, WB, { v: style });
        // a glass screen on the room's side of it, where one can still step in past its end
        var gx = -0.45, g0 = [s.A.x + gx * cs + 0.02 * sn, s.A.z - gx * sn + 0.02 * cs], g1 = [s.A.x + gx * cs + 0.89 * sn, s.A.z - gx * sn + 0.89 * cs], gb = [Math.min(g0[0], g1[0]) - 0.02, Math.max(g0[0], g1[0]) + 0.02, Math.min(g0[1], g1[1]) - 0.02, Math.max(g0[1], g1[1]) + 0.02], glass = false;
        if (side < 0 && h > 0.44 && !hit(gb, solid, 0.03) && !hit(gb, clear, 0)) { solid.push(gb); pts.push(c.p, b.p, [(s.A.b[0] + s.A.b[1]) / 2 + F[1] * 0.1, (s.A.b[2] + s.A.b[3]) / 2 + F[2] * 0.1]); glass = walk(); pts.length = ns; if (!glass) solid.pop(); }
        put("shower", s.A.x, s.A.z, F[0], glass ? gb : null, glass ? [0, 0, 2, 1] : null, { v: glass ? 1 : 0 }); r.wet = s.A.b;
        put("geyser", s.A.x - side * 0.25 * cs, s.A.z + side * 0.25 * sn, F[0], null, null, { v: 0 });
        put("bucket_mug", s.A.x - side * (h - 0.24) * cs + (s.sz[1] - 0.24) * sn, s.A.z + side * (h - 0.24) * sn + (s.sz[1] - 0.24) * cs, F[0], null, null, {});
        // the towel rail: a wall with nothing before it, out of the wet
        var TR = [0.64, 0.12], best = null, bs = 1e9; ALL.forEach(function (w) { var S = spots(q, w, TR); for (var t = S.a; t <= S.b + 0.001; t += 0.1) { var A = at(q, w, t, TR); if (hit(A.b, [s.A.b, c.A.b, b.A.b], 0.04) || !isWall(q, w, A.b) || clear.some(function (k) { return hit(A.b, [k], 0) && Math.abs(A.x - dp[0]) + Math.abs(A.z - dp[1]) < 0.9; })) continue; var sc = Math.hypot(A.x - s.A.x, A.z - s.A.z) + (isWall(q, w, A.b) === "out" ? 0.5 : 0); if (sc < bs) { bs = sc; best = [w, t]; } } });
        if (best) hang("towel_rail", best[0], q, best[1], style);
      }
      var ALL = ["N", "W", "E", "S"], mid = [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2];
      if (r.type === "living" || r.type === "studio") {
        fan(q); light(q); var en = P.doors.filter(function (d) { return d.front && (d.hi === ri || d.lo === ri); })[0], tv = null, W = q[1] - q[0], D = q[3] - q[2], or = W < D ? ["W", "E"] : ["N", "S"], sofa = area > 11 ? "sofa3" : "sofa2";
        if (r.type === "studio") { wall("bed_single", ["N", "S", "E"], { v: style }); wall("wardrobe", ALL, { front: 0.6 }); }
        // the sofa and, across from it, the television, a table and a rug between them
        for (var tr = 0; tr < 2 && !tv; tr++) { var S = wall(sofa, tr ? [or[0]] : [or[1]], { pull: "mid", front: 0.95, far: r.rects.length > 1 ? null : null, near: [mid[0], q[3] - D * 0.35] }); if (!S) continue;
          var B = behind(S), F = FACE[S.w], tk = SIZE.tv_unit, best = null; [0, 0.24, -0.24, 0.48, -0.48, 0.8, -0.8, 1.2, -1.2].some(function (dd) { var A = at(S.e, B, S.t + dd, tk), sp = spots(S.e, B, tk); if (S.t + dd < sp.a || S.t + dd > sp.b || hit(A.b, solid, 0.02) || hit(A.b, clear, 0) || !isWall(S.e, B, A.b)) return false; solid.push(A.b); if (!walk()) { solid.pop(); return false; } best = A; put("tv_unit", A.x, A.z, FACE[B][0], A.b, tk, {}); return true; });
          tv = best || {}; var sx = S.A.x + F[1] * 1.55, sz = S.A.z + F[2] * 1.55; put("rug", sx, sz, F[1] ? Math.PI / 2 : 0, null, null, {}); free("coffee_table", sx, sz, F[1] ? Math.PI / 2 : 0, { gap: 0.3 });
          hang("picture", S.w, S.e, S.t, style); }
        // the dining table, clear of everything
        if (area > 13) { var tb = area > 26 ? "dining6" : "dining4", got = []; r.rects.forEach(function (e) { for (var x = e[0] + 1; x < e[1] - 0.9; x += 0.3) for (var z = e[2] + 1; z < e[3] - 0.9; z += 0.3) for (var t = 0; t < 2; t++) { var s = SIZE[tb], w = (t ? s[1] : s[0]) / 2, d = (t ? s[0] : s[1]) / 2, bx = [x - w, x + w, z - d, z + d]; if (hit(bx, solid, 0.62) || hit(bx, clear, 0) || ![[bx[0], bx[2]], [bx[1], bx[2]], [bx[0], bx[3]], [bx[1], bx[3]]].every(function (c) { return inside(c[0], c[1], 0.32); })) continue; var sc = z + (r.rects.length > 1 ? 0 : 0.2 * Math.abs(x - mid[0])); got.push([x, z, t, sc]); } }); got.sort(function (p, q) { return p[3] - q[3]; }); for (var gi = 0; gi < got.length && gi < 40; gi += 3) if (free(tb, got[gi][0], got[gi][1], got[gi][2] * Math.PI / 2, {})) break; }
        if (en) wall("shoe_rack", ALL, { near: en.ax === "x" ? [en.at, en.c] : [en.c, en.at] }); if (area > 14) wall("pooja", ["E", "N", "W", "S"], { far: mid, tall: 2 }); if (area > 20) wall("bookshelf", ALL, { tall: 1 }); if (area > 24) wall("armchair", ALL, {}); wall("plant", ["S", "N", "E"], { v: style });
      } else if (r.type === "bed" || r.type === "master") {
        fan(q); light(q); var one = r.type === "bed" && area < 9.5, bed = wall(one ? "bed_single" : "bed_double", ["E", "W", "N", "S"], { pull: Math.min(q[1] - q[0], q[3] - q[2]) < 3.3 ? "end" : "mid", order: 0.5, front: 0.5 }) || wall("bed_single", ALL, {});
        if (bed) { var ns = bed.sz[0] / 2 + 0.24; [-1, 1].forEach(function (s) { var A = at(bed.e, bed.w, bed.t + s * ns, SIZE.nightstand), sp = spots(bed.e, bed.w, SIZE.nightstand); if (bed.t + s * ns < sp.a || bed.t + s * ns > sp.b || hit(A.b, solid, 0) || hit(A.b, clear, 0)) return; solid.push(A.b); if (!walk()) { solid.pop(); return; } put("nightstand", A.x, A.z, FACE[bed.w][0], A.b, SIZE.nightstand, {}); }); if (isWall(bed.e, bed.w, bed.A.b) !== "out") hang("picture", bed.w, bed.e, bed.t, style + 1); }
        wall("wardrobe", ALL, { front: 0.55, tall: 1 }) || wall("wardrobe", ALL, { front: 0.4, tall: 2 }) || wall("wardrobe", ALL, { tall: 2 }); if (area > 13) wall("wardrobe", ALL, { front: 0.55, tall: 1 }); if (r.type === "master" && area > 10) wall("dresser_mirror", ALL, { front: 0.5, tall: 1 }); else if (area > 8) wall("study_desk", ALL, { front: 0.6 });
        if (r.type === "master") { var acw = ["N", "S", "E", "W"].filter(function (w) { return !bed || w !== bed.w; }).filter(function (w) { var A = at(q, w, w === "N" || w === "S" ? mid[0] : mid[1], [0.95, 0.24]); return isWall(q, w, A.b) === true; })[0]; if (acw) hang("wall_ac", acw, q, acw === "N" || acw === "S" ? mid[0] : mid[1], 0); }
      } else if (r.type === "kitchen") {
        // the platform along the longest free wall: hob, counter, sink; cupboards over it
        var run = null, KW = SIZE.kitchen_hob; [4, 3, 2, 1].some(function (n) { return ALL.some(function (w) { var S = spots(q, w, [n, KW[1]]); if (S.b < S.a) return false; return [S.a, S.b, (S.a + S.b) / 2].some(function (t) { var A = at(q, w, t, [n, KW[1]]); if (hit(A.b, clear, 0) || !isWall(q, w, A.b)) return false; solid.push(A.b); if (!walk()) { solid.pop(); return false; } run = { n: n, w: w, t: t }; return true; }); }); });
        if (run) { var set = [["kitchen_hob"], ["kitchen_hob", "kitchen_sink"], ["kitchen_hob", "kitchen_counter", "kitchen_sink"], ["kitchen_counter", "kitchen_hob", "kitchen_counter", "kitchen_sink"]][run.n - 1]; set.forEach(function (n, i) { var t = run.t + (i - (run.n - 1) / 2), A = at(q, run.w, t, KW); put(n, A.x, A.z, FACE[run.w][0], A.b, KW, {}); var cab = n === "kitchen_hob" ? "chimney_hood" : "kitchen_wall_cab"; if (n !== "kitchen_sink" || isWall(q, run.w, A.b) !== "out") put(cab, A.x, A.z, FACE[run.w][0], null, null, {}); }); }
        if (run && run.n === 1) wall("kitchen_sink", ALL, {}); if (run && run.n < 3 && area > 5) wall("kitchen_counter", ALL, {});
        wall("fridge", ALL, { tall: 2, front: 0.4 }); if (area > 6) wall("washing_machine", ALL, {}); put("tube_light", mid[0], q[2] + 0.08, 0, null, null, { v: 0 });
      } else if (r.type === "bath") {
        bath();
      }
      r.area = area;
    });
  }

  // rooms drawn up elsewhere (the upper storeys of js/03b-city.js), o.shell: all four sides are outer walls, with their doors out:
  // the walls between and the furniture for them
  function fit(P, o, seed, out) { P.walls = walls(P, o); P.doors = P.doors.concat(out); furnish(P, o, rng(seed * 7919 + 11)); return P; }

  /* ---------------- drawn: LVS.Fittings while you are on the storey ---------------- */
  // items in a block's own frame; g: the storey's group (at the block's middle, turned)
  function draw(P, y, top, wins) {
    var F = LVS.Fittings; if (!F || !F.place) return null;
    var L = P.items.map(function (i) { return { name: i.name, x: i.x, y: i.top ? top : y, z: i.z, ry: i.ry, variant: i.variant }; });
    (wins || []).forEach(function (w) { L.push({ name: "curtain_window", x: w.x, y: y, z: w.z, ry: w.ry, variant: w.v }); });
    P.doors.forEach(function (d) { if (d.front) L.push({ name: "doormat", x: d.at - 0.42, y: y, z: d.c, ry: Math.PI / 2, variant: P.flats.length }); });
    try { return F.place(L.filter(function (i) { return !F.NAMES || F.NAMES[i.name]; }), 0, 0); } catch (e) { if (window.console) console.warn("Homes:", e && e.message); return null; }
  }

  return { plan: plan, fit: fit, draw: draw, SIZE: SIZE };
})();
