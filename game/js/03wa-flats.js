/* =========================================================================
   LVS.Flats — 🏢 real homes inside the buildings of the real places
   A storey becomes a lobby (joining the entrance, the stairs and the lift)
   and flats around it: 1 RK, 1, 2, 3 and 4 BHK by the room there is. Every
   flat has a hall, a kitchen, its bedrooms and bathrooms; from 2 BHK up the
   master bedroom has a bathroom of its own beside the common one. A small
   house is one home over all its storeys: living below, sleeping above.

   This file only PLANS: no THREE, no DOM, so tests/flats.test.cjs can check
   every building of every city in Node. js/03wc-flatdraw.js draws the plan.
   How: the storey is laid on a 25 cm grid turned to the building's main axis.
   The lobby is a corridor walked between the ways in; what is left is cut in
   two and in two again until each piece is a flat, and each flat likewise into
   rooms, many ways, keeping the best. A room the hall doesn't touch gets a
   passage. Then furniture against the walls, and a 0.7 m wide walker must
   still get everywhere: what stands in its way goes.

   plan({ ring, holes, shaft, lift, doors, fl, k, seed, shop }) →
     { walls: [{ a, b, t }], doors: [{ x, z, a, w, type }], rooms: [{ type, flat,
       poly, floor, tint }], flats: [{ id, no, bhk, area }], items: [{ name, x, y,
       z, ry, variant }], windows, faces, lights, signs }, or null: no homes here
   steps(o) → a generator doing the same a flat at a time (for the game).
   ========================================================================= */
"use strict";
if (typeof window === "undefined") self.window = self;      // (the plans are made in a worker: src/flat-worker.js)
window.LVS = window.LVS || {};

LVS.Flats = (function () {
  var Q = 0.25, T = 0.05, RT = 0.06, BODY = 0.35, WIDE = 0.39, DOOR = 1.0;     // grid, half a wall, half an outer wall, the walker (and a little to spare), a doorway
  // how big things are, until js/03wb-fittings.js says better
  var SIZE = {
    bed_double: [1.65, 2.05, 1.1, 1, 1], bed_single: [0.95, 2, 0.9, 1, 1], bunk: [1, 2.05, 1.7, 1, 1], cot_charpai: [0.95, 1.9, 0.5, 1, 1], wardrobe: [1.2, 0.6, 2.1, 1, 1], wardrobe_sliding: [1.8, 0.62, 2.2, 1, 1], nightstand: [0.45, 0.4, 0.5, 1, 1], dresser_mirror: [1, 0.45, 1.7, 1, 1], study_desk: [1.1, 0.6, 0.76, 1, 1], office_chair: [0.55, 0.55, 0.95, 0, 1], bookshelf: [0.9, 0.32, 1.9, 1, 1],
    sofa3: [2, 0.9, 0.85, 1, 1], sofa2: [1.5, 0.9, 0.85, 1, 1], armchair: [0.85, 0.85, 0.9, 0, 1], coffee_table: [1, 0.55, 0.42, 0, 1], tv_unit: [1.6, 0.4, 1.5, 1, 1], dining4: [1.2, 0.8, 0.75, 0, 1], dining6: [1.7, 0.9, 0.75, 0, 1], dining_chair: [0.45, 0.5, 0.95, 0, 1], shoe_rack: [0.8, 0.32, 0.9, 1, 1], pooja: [0.6, 0.4, 1.6, 1, 1], rug: [2, 1.4, 0.01, 0, 0], ceiling_fan: [1.2, 1.2, 0.4, 0, 0], wall_ac: [0.9, 0.22, 0.3, 1, 0], curtain_window: [1.5, 0.12, 2.2, 1, 0], picture: [0.7, 0.04, 0.5, 1, 0], clock: [0.3, 0.05, 0.3, 1, 0], tube_light: [1.2, 0.08, 0.1, 1, 0],
    kitchen_counter: [1, 0.6, 0.86, 1, 1], kitchen_sink: [1, 0.6, 1.1, 1, 1], kitchen_hob: [1, 0.6, 1.1, 1, 1], kitchen_corner: [0.6, 0.6, 0.86, 1, 1], kitchen_wall_cab: [1, 0.35, 2.1, 1, 0], chimney_hood: [0.6, 0.45, 2.3, 1, 0], fridge: [0.62, 0.65, 1.6, 1, 1], washing_machine: [0.6, 0.6, 0.9, 1, 1], water_filter: [0.3, 0.25, 1.6, 1, 0], gas_cylinder: [0.32, 0.32, 0.6, 0, 1],
    wc_western: [0.4, 0.68, 0.8, 1, 1], wc_indian: [0.5, 0.62, 0.05, 1, 0], washbasin: [0.5, 0.42, 1.9, 1, 1], shower: [0.8, 0.5, 2.1, 1, 0], bucket_mug: [0.35, 0.35, 0.35, 0, 0], geyser: [0.4, 0.4, 0.5, 1, 0], towel_rail: [0.6, 0.1, 0.1, 1, 0], exhaust_fan: [0.3, 0.1, 0.3, 1, 0], door_wood: [1, 0.9, 2.1, 1, 0], door_main: [1.1, 1, 2.1, 1, 0], doormat: [0.7, 0.45, 0.02, 0, 0], plant: [0.4, 0.4, 0.9, 0, 1],
    meters: [1.1, 0.16, 1.9, 1, 0], notice: [0.9, 0.05, 1.9, 1, 0]      // (on a lobby's wall: drawn by js/03wc-flatdraw.js)
  };
  // what hangs or stands from where to where (metres above the floor); all else stands from the floor to its height
  var SPAN = { wall_ac: [2.3, 2.75], tube_light: [2.36, 2.55], clock: [1.8, 2.2], picture: [1.13, 1.75], geyser: [1.85, 2.55], towel_rail: [0.75, 1.42], exhaust_fan: [2.2, 2.6], water_filter: [1.0, 1.9], kitchen_wall_cab: [1.42, 2.25], chimney_hood: [1.45, 2.65], curtain_window: [0, 2.46], shower: [0.05, 2.2], ceiling_fan: [2.4, 3.1], meters: [1.1, 2.2], notice: [1.1, 1.9] };
  function span(n, h) { return SPAN[n] || [0, h]; }
  function size(n) { var F = LVS.Fittings && LVS.Fittings.NAMES && LVS.Fittings.NAMES[n], s = SIZE[n]; return F ? { w: F.w, d: F.d, h: F.h, wall: !!F.wall, solid: !!F.solid } : { w: s[0], d: s[1], h: s[2], wall: !!s[3], solid: !!s[4] }; }
  function rng(s) { s = Math.max(1, Math.abs(Math.round(s)) % 2147483646); return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // how much looking for a better plan a storey may cost (counted, not timed, so a plan never depends on the phone)
  var work = 0, WORK = 45e6, until = 0; function spend(n) { work += n; } function over() { return work > until; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function has(P, x, y) { var r = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; }
  function segD2(ax, ay, bx, by, x, y) { var dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = ax + dx * t - x, ey = ay + dy * t - y; return ex * ex + ey * ey; }
  var DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

  /* ================= the storey on its grid ================= */
  function axis(rings) {                          // the direction most of the outline runs in
    var E = [], best = 0, bw = -1; rings.forEach(function (P) { for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.3) E.push([((Math.atan2(b[1] - a[1], b[0] - a[0]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), l]); } });
    E.forEach(function (e) { var w = 0; E.forEach(function (f) { var d = Math.abs(e[0] - f[0]); d = Math.min(d, Math.PI / 2 - d); if (d < 0.09) w += f[1] * (1 - d * 4); }); w += e[1] * 0.02; if (w > bw) { bw = w; best = e[0]; } }); return best;
  }
  function storey(o) {
    var rings = [o.ring].concat(o.holes || []), th = axis(rings), c = Math.cos(th), s = Math.sin(th), x0 = o.ring[0][0], z0 = o.ring[0][1], G = { o: o, th: th };
    G.L = function (x, z) { x -= x0; z -= z0; return [x * c + z * s, z * c - x * s]; }; G.W = function (u, v) { return [x0 + u * c - v * s, z0 + u * s + v * c]; };
    G.dirL = function (x, z) { return [x * c + z * s, z * c - x * s]; }; G.dirW = function (u, v) { return [u * c - v * s, u * s + v * c]; };
    G.rings = rings.map(function (P) { return P.map(function (q) { q = G.L(q[0], q[1]); return [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4]; }); }); G.E = [];
    var b = [1e9, 1e9, -1e9, -1e9], off = [[0, 0], [0, 0]], i, j, k;
    G.rings.forEach(function (P, ri) { for (i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); if (l < 0.01) continue; G.E.push([p[0], p[1], q[0], q[1], ri, ri > (o.holes || []).length - (o.wells || 0)]); var t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; if (Math.abs(t[0]) < 0.03 && l > off[0][0]) off[0] = [l, (p[0] + q[0]) / 2]; if (Math.abs(t[1]) < 0.03 && l > off[1][0]) off[1] = [l, (p[1] + q[1]) / 2]; } });
    // the grid's lines lie on the longest wall each way
    G.u0 = off[0][1] - Math.ceil((off[0][1] - b[0]) / Q + 2) * Q; G.v0 = off[1][1] - Math.ceil((off[1][1] - b[1]) / Q + 2) * Q; G.nx = Math.ceil((b[2] - G.u0) / Q) + 3; G.ny = Math.ceil((b[3] - G.v0) / Q) + 3;
    var n = G.n = G.nx * G.ny; G.at = function (u, w) { var a = Math.floor((u - G.u0) / Q), d = Math.floor((w - G.v0) / Q); return a < 0 || d < 0 || a >= G.nx || d >= G.ny ? -1 : d * G.nx + a; }; G.inn = new Uint8Array(n); G.edge = new Uint8Array(n);
    for (j = 0; j < G.ny; j++) { var v = G.v0 + (j + 0.5) * Q, X = []; for (k = 0; k < G.E.length; k++) { var e = G.E[k]; if ((e[1] > v) !== (e[3] > v)) X.push(e[0] + (e[2] - e[0]) * (v - e[1]) / (e[3] - e[1])); } X.sort(function (p, q) { return p - q; }); for (k = 0; k + 1 < X.length; k += 2) for (i = Math.max(0, Math.ceil((X[k] - G.u0) / Q - 0.5)); i < G.nx && G.u0 + (i + 0.5) * Q < X[k + 1]; i++) G.inn[j * G.nx + i] = 1; }
    G.E.forEach(function (e) { var l = Math.hypot(e[2] - e[0], e[3] - e[1]), m = Math.ceil(l / 0.06); for (var t = 0; t <= m; t++) { var c0 = G.at(e[0] + (e[2] - e[0]) * t / m, e[1] + (e[3] - e[1]) * t / m); if (c0 >= 0) G.edge[c0] = 1; } });
    // stairs and lift
    function rect(x, z, a, w, l) { var p = G.L(x, z), d = G.dirL(Math.cos(a), Math.sin(a)), r = { x: p[0], y: p[1], dx: d[0], dy: d[1], w: w, l: l }; r.F = function (u, v) { return [r.x - r.dy * u + r.dx * v, r.y + r.dx * u + r.dy * v]; }; r.inv = function (x, y) { x -= r.x; y -= r.y; return [-r.dy * x + r.dx * y, r.dx * x + r.dy * y]; }; r.has = function (x, y, m) { var q = r.inv(x, y); return Math.abs(q[0]) <= w / 2 + m && q[1] >= -m && q[1] <= l + m; }; return r; }
    G.core = []; if (o.shaft) G.core.push(G.shaft = rect(o.shaft.x, o.shaft.z, o.shaft.a, o.shaft.w, o.shaft.l)); if (o.lift) G.core.push(G.lift = rect(o.lift.x, o.lift.z, o.lift.a, 1.8, 1.8));
    G.core.forEach(function (r) { for (j = 0; j < G.ny; j++) for (i = 0; i < G.nx; i++) if (r.has(G.u0 + (i + 0.5) * Q, G.v0 + (j + 0.5) * Q, 0.02) && G.inn[j * G.nx + i]) G.inn[j * G.nx + i] = 2; });
    G.fl = new Int16Array(n).fill(-1); G.lab = new Int16Array(n).fill(-1); G.hub = new Uint8Array(n); G.shut = new Uint8Array(n); G.rooms = []; G.flats = []; G.d4 = [1, G.nx, -1, -G.nx]; return G;      // whose cell it is, which room, and the rooms and flats themselves
  }
  function cu(G, c) { return G.u0 + (c % G.nx + 0.5) * Q; }
  function cv(G, c) { return G.v0 + (Math.floor(c / G.nx) + 0.5) * Q; }
  function edgeD(G, x, y, lim) { var m = lim * lim, i, e; for (i = 0; i < G.E.length; i++) { e = G.E[i]; m = Math.min(m, segD2(e[0], e[1], e[2], e[3], x, y)); } for (i = 0; i < G.core.length; i++) { var r = G.core[i], q = r.inv(x, y), a = Math.max(0, Math.abs(q[0]) - r.w / 2), b = Math.max(0, -q[1], q[1] - r.l); m = Math.min(m, a * a + b * b); } return Math.sqrt(m); }

  /* ================= the lobby ================= */
  // the ways in: a patch of floor before each, and the spot one must be able to stand on
  function waysIn(G) {
    var o = G.o, W = [], i, j; function patch(F, u0, u1, v0, v1, spots, what) { var L = []; for (j = 0; j < G.ny; j++) for (i = 0; i < G.nx; i++) { var c = j * G.nx + i; if (G.inn[c] !== 1) continue; var q = F(G.u0 + (i + 0.5) * Q, G.v0 + (j + 0.5) * Q); if (q[0] >= u0 && q[0] <= u1 && q[1] >= v0 && q[1] <= v1) L.push(c); } W.push({ cells: L, spots: spots, what: what }); }
    (o.doors || []).forEach(function (d) { if ((d.k || 0) !== o.k) return; var p = G.L(d.x, d.z), n = G.dirL(-d.nx, -d.nz); G.entry = G.entry || { x: p[0], y: p[1], nx: n[0], ny: n[1] }; patch(function (x, y) { x -= p[0]; y -= p[1]; return [-n[1] * x + n[0] * y, n[0] * x + n[1] * y]; }, -0.7, 0.7, 0, 1.4, [[p[0] + n[0] * 0.7, p[1] + n[1] * 0.7]], "door"); });
    var s = G.shaft, l = G.lift; if (s) patch(s.inv, -s.w / 2 - 0.06, s.w / 2 + 0.06, -1.3, 0, [s.F(-s.w / 4, -0.62), s.F(s.w / 4, -0.62)], "stairs"); if (l) patch(l.inv, -0.9, 0.9, -1.3, 0, [l.F(0, -0.62)], "lift"); return W;
  }
  // cheapest walk from any of A to any of B: { cost(cell) (0 = no), turn }; the path, or null
  function walkTo(G, A, B, cost, turn) {
    var n = G.n * 4, D = G.wD || (G.wD = new Float64Array(n)), from = G.wF || (G.wF = new Int32Array(n)), goal = new Uint8Array(G.n), C = new Float32Array(G.n).fill(-1), V = [], K = [], m = 0, i, d, end = -1; D.fill(1e9); from.fill(-1); var bx = [1e9, 1e9, -1, -1]; B.forEach(function (c) { goal[c] = 1; var x = c % G.nx, y = c / G.nx | 0; if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y; });
    function ahead(c) { var x = c % G.nx, y = c / G.nx | 0; return Math.max(0, bx[0] - x, x - bx[2]) + Math.max(0, bx[1] - y, y - bx[3]); }      // no step costs less than 1
    function push(s, v) { var k = m++; while (k) { var p = (k - 1) >> 1; if (V[p] <= v) break; V[k] = V[p]; K[k] = K[p]; k = p; } V[k] = v; K[k] = s; }
    A.forEach(function (c) { if (cost(c)) for (d = 0; d < 4; d++) { D[c * 4 + d] = 0; push(c * 4 + d, ahead(c)); } });
    while (m) {
      var hv = V[0], s = K[0]; if (--m) { var v0 = V[m], s0 = K[m], k = 0; for (;;) { var a = 2 * k + 1; if (a >= m) break; if (a + 1 < m && V[a + 1] < V[a]) a++; if (V[a] >= v0) break; V[k] = V[a]; K[k] = K[a]; k = a; } V[k] = v0; K[k] = s0; }
      var c = s >> 2, d0 = s & 3; if (hv > D[s] + ahead(c) + 1e-6) continue; if (goal[c]) { end = s; break; }
      for (d = 0; d < 4; d++) { if (d === (d0 + 2) % 4) continue; var e = c + G.d4[d]; if (e < 0 || e >= G.n) continue; var w = C[e]; if (w < 0) w = C[e] = cost(e) || 0; if (!w) continue; var v = D[s] + w + (d === d0 ? 0 : turn), t = e * 4 + d; if (v < D[t] - 1e-6) { D[t] = v; from[t] = s; push(t, v + ahead(e)); } }
    }
    if (end < 0) return null; var P = []; for (i = end; i >= 0; i = from[i]) P.push(i >> 2); return P.reverse();
  }
  function brush(G, P, r, fn) { P.forEach(function (c) { for (var j = -Math.floor(r); j <= r + 0.5; j++) for (var i = -Math.floor(r); i <= r + 0.5; i++) { var e = c + j * G.nx + i; if (G.inn[e] === 1) fn(e); } }); }
  function clearance(G) { if (G.free) return G.free; G.free = new Float32Array(G.n); for (var c = 0; c < G.n; c++) if (G.inn[c] === 1) { var near = false; for (var j = -2; j <= 2 && !near; j++) for (var i = -2; i <= 2; i++) { var e = c + j * G.nx + i; if (G.inn[e] !== 1 || G.edge[e]) { near = true; break; } } G.free[c] = near ? edgeD(G, cu(G, c), cv(G, c), 1) : 1; } return G.free; }
  // join the ways in; false when there's no way through
  function join(G, W, set, wide, hug) {             // hug: the way keeps to the walls, and leaves the corners' room to the rooms
    var F = clearance(G), i, all = []; W[0].cells.forEach(function (c) { set(c); all.push(c); });
    for (i = 1; i < W.length; i++) { var P = null; [0.62, 0.43, 0.38, 0.3].some(function (m) { P = walkTo(G, all, W[i].cells, function (c) { return G.inn[c] === 1 && F[c] >= m ? (hug && edgeD(G, cu(G, c), cv(G, c), 1) > 0.8 ? 2.6 : 1) : 0; }, 2); return P; }); if (!P) return false; W[i].cells.forEach(function (c) { set(c); all.push(c); }); brush(G, P, wide || 2, function (c) { set(c); all.push(c); }); }
    return true;
  }
  // what a body can walk to from the way in, with a margin round it; the rest of the storey is behind walls nobody can pass
  function reach(G, w) {
    var F = clearance(G), on = new Uint8Array(G.n), f = flood(G, w.cells.filter(function (c) { return F[c] >= 0.41 && w.spots.some(function (p) { return Math.hypot(cu(G, c) - p[0], cv(G, c) - p[1]) < 0.45; }); }), function (c) { return G.inn[c] === 1 && F[c] >= 0.41; }); brush(G, f.L, 2, function (c) { on[c] = 1; }); for (var c = 0; c < G.n; c++) if (G.inn[c] === 1 && !on[c]) G.shut[c] = 1; return all(G, function (e) { return on[e] === 1; });
  }
  function flood(G, starts, ok) { var D = new Int32Array(G.n).fill(-1), L = [], i = 0; starts.forEach(function (c) { if (D[c] < 0) { D[c] = 0; L.push(c); } }); while (i < L.length) { var c = L[i++]; for (var d = 0; d < 4; d++) { var e = c + G.d4[d]; if (D[e] < 0 && ok(e)) { D[e] = D[c] + 1; L.push(e); } } } return { D: D, L: L }; }
  // corridors reach into a big storey, until no corner is far from one
  function corridors(G, lobby, lim, back) {
    var ed = flood(G, all(G, function (c) { return G.inn[c] === 1 && (!G.inn[c + 1] || !G.inn[c - 1] || !G.inn[c + G.nx] || !G.inn[c - G.nx]); }), function (c) { return G.inn[c] === 1; }).D, F = clearance(G);
    for (var t = 0; t < 24; t++) {
      var f = flood(G, lobby(), function (c) { return G.fl[c] === -1 && G.inn[c] === 1; }), far = f.L[f.L.length - 1]; if (f.D[far] < lim) return;
      var P = null; [0.62, 0].some(function (m) { P = walkTo(G, G.spine.filter(function (c) { return F[c] >= m; }), [far], function (c) { return G.inn[c] === 1 && (F[c] >= m || G.fl[c] !== 0) && 1 + 2.5 * Math.max(0, 28 - ed[c]) / 28 + (F[c] < 0.7 ? 6 : 0); }, 6); return P; }); if (!P || P.length < back + 4) return; P = P.slice(0, P.length - back); G.spine = G.spine.concat(P); brush(G, P, G.wide, function (c) { G.fl[c] = 0; });
    }
  }
  function all(G, ok) { var L = []; for (var c = 0; c < G.n; c++) if (ok(c)) L.push(c); return L; }
  function frontageOf(G, L) { var t = new Int8Array(G.n); L.forEach(function (c) { t[c] = 1; }); return frontage(G, L, t, 1); }
  function pieces(G, cells) { var on = new Uint8Array(G.n), out = []; cells.forEach(function (c) { on[c] = 1; }); cells.forEach(function (s) { if (on[s] !== 1) return; var L = [s], i = 0; on[s] = 2; while (i < L.length) { var c = L[i++]; for (var d = 0; d < 4; d++) { var e = c + G.d4[d]; if (on[e] === 1) { on[e] = 2; L.push(e); } } } out.push(L); }); return out.sort(function (a, b) { return b.length - a.length; }); }
  // the longest straight stretch a piece shares with the lobby, in cells
  function front(G, c, d) { var k = G.d4[d]; return G.hub[c + k] === 1 && G.hub[c + 2 * k] === 1 && G.hub[c + 3 * k] === 1; }
  function frontage(G, cells, on, id) {
    var best = 0, F = clearance(G); function ok(c, d) { var k = G.d4[d]; return on[c] === id && on[c - k] === id && on[c - 2 * k] === id && F[c] > 0.36 && front(G, c, d); }
    cells.forEach(function (c) { for (var d = 0; d < 4; d++) { if (G.hub[c + G.d4[d]] !== 1) continue; var st = G.d4[(d + 1) % 4]; if (!ok(c, d) || ok(c - st, d)) continue; var n = 1, e = c + st; while (ok(e, d)) { n++; e += st; } if (n > best) best = n; } }); return best;
  }
  function hub(G) { G.hub.fill(0); roomy(G, all(G, function (c) { return G.fl[c] === 0; }), 4).L.forEach(function (c) { G.hub[c] = 1; }); }
  // the part of a region a metre-square body can roam as one; what's left over
  function roomy(G, cells, z) {
    var on = roomy.on && roomy.on.length === G.n ? roomy.on : (roomy.on = new Uint8Array(G.n)), W = G.nx, fits = [], k, x, y; on.fill(0); cells.forEach(function (c) { on[c] = 1; });
    cells.forEach(function (c) { for (y = 0; y < z; y++) for (x = 0; x < z; x++) if (!on[c + y * W + x]) return; fits.push(c); }); if (!fits.length) return { L: [], rest: cells }; var best = null; pieces(G, fits).forEach(function (P) { var m = {}, L = []; for (k = 0; k < P.length; k++) for (y = 0; y < z; y++) for (x = 0; x < z; x++) { var e = P[k] + y * W + x; if (!m[e]) { m[e] = 1; L.push(e); } } if (!best || L.length > best.length) best = L; });
    var B = {}; best.forEach(function (c) { B[c] = 1; }); return { L: best, rest: cells.filter(function (c) { return !B[c]; }) };
  }
  function give(G, cells) { pieces(G, cells).forEach(function (L) { var t = L.some(function (c) { return G.d4.some(function (d) { return G.fl[c + d] === 0; }); }); L.forEach(function (c) { G.fl[c] = t ? 0 : 999; G.lab[c] = -1; }); }); }      // to the lobby, or a walled-up duct
  // cut a region into n flats, each with a front on the lobby
  function share(G, cells, n, R, out) {
    if (n < 2 || cells.length < 640) { out.push(cells); return; }
    var on = share.on && share.on.length === G.n ? share.on : (share.on = new Int8Array(G.n)), best = null, i, ax; on.fill(0); cells.forEach(function (c) { on[c] = 1; });
    for (ax = 0; ax < 2; ax++) {
      var h = new Int32Array(ax ? G.ny : G.nx), lo = 1e9, hi = -1; cells.forEach(function (c) { var k = ax ? c / G.nx | 0 : c % G.nx; h[k]++; if (k < lo) lo = k; if (k > hi) hi = k; }); var nn = n > 2 ? [Math.floor(n / 2), Math.ceil(n / 2)] : [1];
      var gl = glass(G); nn.forEach(function (n1) { [-0.12, -0.05, 0, 0.05, 0.12].forEach(function (jit) {
        var want = cells.length * clamp(n1 / n + jit, 0.12, 0.88), s = 0, k = lo; while (k < hi && s + h[k] < want) s += h[k++]; if (k <= lo + 11 || k >= hi - 10) return;
        cells.forEach(function (c) { on[c] = (ax ? c / G.nx | 0 : c % G.nx) < k ? 1 : 2; }); var a = frontage(G, cells, on, 1), b = frontage(G, cells, on, 2); if (a < 5 || b < 5) return; var ga = 0, gb = 0; cells.forEach(function (c) { if (gl[c]) { if (on[c] === 1) ga++; else gb++; } });
        var w = hi - lo, cross = 0; cells.forEach(function (c) { if ((ax ? c / G.nx | 0 : c % G.nx) === k && on[c - (ax ? G.nx : 1)] === 1) cross++; });
        var sc = -cross * 1.2 - Math.abs(jit) * 60 + Math.min(12, a) + Math.min(12, b) + w * 0.12 + R() * 8 + 1.6 * Math.min(14, ga, gb); if (!best || sc > best.sc) best = { sc: sc, ax: ax, k: k, n1: n1 };
      }); });
    }
    if (!best) { out.push(cells); return; } var A = [], B = []; cells.forEach(function (c) { ((best.ax ? c / G.nx | 0 : c % G.nx) < best.k ? A : B).push(c); });
    // scraps cut off go to the other side
    var pa = pieces(G, A), pb = pieces(G, B); function main(p) { p.forEach(function (L) { L.f = 0; on.fill(0); L.forEach(function (c) { on[c] = 1; }); L.f = frontage(G, L, on, 1); }); p.sort(function (x, y) { return (y.f >= 5) - (x.f >= 5) || y.length - x.length; }); return p[0]; }
    var ma = main(pa), mb = main(pb); if (ma.f < 5 || mb.f < 5) { out.push(cells); return; } A = ma.slice(); B = mb.slice(); pa.slice(1).forEach(function (L) { B = B.concat(L); }); pb.slice(1).forEach(function (L) { A = A.concat(L); });
    if (pieces(G, A).length > 1 || pieces(G, B).length > 1) { A = ma; B = mb; pa.slice(1).concat(pb.slice(1)).forEach(function (L) { var t = pieces(G, A.concat(L)).length === 1 ? A : B; if (t === A) A = A.concat(L); else if (pieces(G, B.concat(L)).length === 1) B = B.concat(L); else L.forEach(function (c) { G.fl[c] = 0; }); }); }
    share(G, A, best.n1, R, out); share(G, B, n - best.n1, R, out);
  }

  /* ================= one flat, cut into rooms ================= */
  // units: 0 the hall, then { t: "bed" | "kitchen" | "bath", w: wanted m², own: a bathroom of its own }
  function programme(A, bhk, mode, bath) {
    var U = [], i, w; if (mode === "up") {      // the upper storeys of a small house
      U.push({ t: "landing", w: clamp(A * 0.14, 2.5, 7) }); w = A - U[0].w - (bath ? clamp(A * 0.14, 2.2, 3.6) : 0); for (i = 0; i < bhk; i++) U.push({ t: "bed", w: w / bhk }); if (bath) U.push({ t: "bath", w: clamp(A * 0.14, 2.2, 3.6) }); return U;
    }
    if (mode === "low") { U.push({ t: "hall", w: A * 0.55 }); if (bhk > 0) U.push({ t: "kitchen", w: clamp(A * 0.25, 4, 9) }); U.push({ t: "bath", w: clamp(A * 0.14, 2.1, 3.6) }); return U; }
    var own = bhk < 2 ? 0 : bhk < 3 ? 1 : bhk - 1; if (bhk === 1 && A > 47) own = 1;
    if (bhk <= 0) { U.push({ t: "hall", w: A * 0.6 }); if (bhk === 0) U.push({ t: "kitchen", w: clamp(A * 0.2, 3.8, 7) }); U.push({ t: "bath", w: clamp(A * 0.13, 2.1, 3.6) }); return U; }
    var k = clamp(A * 0.11, 4.4, 11), b = clamp(A * 0.05, 2.8, 4.2), h = A * [0, 0.38, 0.34, 0.31, 0.3][bhk]; U.push({ t: "hall", w: h }, { t: "kitchen", w: k }, { t: "bath", w: b }); w = (A - h - k - b) / (bhk + own * 0.25); for (i = 0; i < bhk; i++) U.push({ t: "bed", w: w * (i ? 0.95 : 1.1) + (i < own ? 2.6 : 0), own: i < own }); return U;
  }
  function sub(G, cells, f) {
    var a = [1e9, 1e9, -1, -1]; cells.forEach(function (c) { var i = c % G.nx, j = c / G.nx | 0; if (i < a[0]) a[0] = i; if (j < a[1]) a[1] = j; if (i > a[2]) a[2] = i; if (j > a[3]) a[3] = j; });
    var S = { W: a[2] - a[0] + 3, H: a[3] - a[1] + 3, i0: a[0] - 1, j0: a[1] - 1, f: f }; S.n = S.W * S.H; S.lab = new Int8Array(S.n); S.ex = new Uint8Array(S.n); S.lb = new Uint8Array(S.n); S.m = new Uint8Array(S.n); S.d = [1, S.W, -1, -S.W]; S.big = function (s) { return (S.j0 + (s / S.W | 0)) * G.nx + S.i0 + s % S.W; }; S.small = function (c) { return ((c / G.nx | 0) - S.j0) * S.W + c % G.nx - S.i0; };
    S.cells = Int32Array.from(cells, S.small); S.cells.forEach(function (s, k) { S.m[s] = 1; for (var d = 0; d < 4; d++) { var e = cells[k] + G.d4[d]; if (G.inn[e] === 0) { if (glass(G)[cells[k]]) S.ex[s] |= 1 << d; } else if (front(G, cells[k], d)) S.lb[s] |= 1 << d; } });
    S.sum = new Int32Array(S.n); return S;
  }
  // straight stretches where a meets others: fn(b, first cell, direction, step, length)
  // (only where both rooms are at least 75 cm deep there: a door needs somewhere to go)
  function deep(S, c, d, a, b) { var L = S.lab, k = S.d[d]; return L[c] === a && L[c + k] === b && L[c - k] === a && L[c - 2 * k] === a && L[c + 2 * k] === b && L[c + 3 * k] === b; }
  function meets(S, a, fn) { var L = S.lab; for (var k = 0; k < S.cells.length; k++) { var c = S.cells[k]; if (L[c] !== a) continue; for (var d = 0; d < 4; d++) { var b = L[c + S.d[d]]; if (b === a || b < 0 || !S.m[c + S.d[d]]) continue; var st = d & 1 ? 1 : S.W; if (!deep(S, c, d, a, b) || deep(S, c - st, d, a, b)) continue; var n = 1, e = c + st; while (deep(S, e, d, a, b)) { n++; e += st; } fn(b, c, d, st, n); } } }
  function touching(S, a) { var B = new Int16Array(24); meets(S, a, function (b, c, d, st, n) { if (n > B[b]) B[b] = n; }); return B; }
  // the biggest rectangle inside a room, in cells
  function inner(S, id, bx) {
    var L = S.lab, W = S.W, h = S.hh || (S.hh = new Int16Array(W + 1)), sa = S.sa || (S.sa = new Int16Array(W + 2)), sv = S.sv || (S.sv = new Int16Array(W + 2)), b = { n: 0, w: 0, h: 0, i: 0, j: 0 }, i, j, y0 = bx ? bx[1] : 0, y1 = bx ? bx[3] + 1 : S.H, x0 = bx ? bx[0] : 0, x1 = bx ? bx[2] + 1 : W, sn, q; h.fill(0);
    for (j = y0; j < y1; j++) { sn = 0; for (i = x0; i <= x1; i++) { var v = i < x1 ? (L[j * W + i] === id && S.m[j * W + i] ? ++h[i] : (h[i] = 0)) : 0, at = i; while (sn && sv[sn - 1] >= v) { sn--; var tv = sv[sn], w = i - sa[sn], s = w < tv ? w : tv; q = w * tv * (s < 8 ? 0.55 + s * 0.05 : 1); if (q > b.n) { b.n = q; b.w = w; b.h = tv; b.i = sa[sn]; b.j = j - tv + 1; } at = sa[sn]; } if (v) { sa[sn] = at; sv[sn++] = v; } } }
    return b;
  }
  // every room in one piece: scraps join a neighbour
  function mend(S, seed, nl) {
    var L = S.lab, C = S.comp || (S.comp = new Int16Array(S.n)), Z = [], k, c, d, n = 0, best = new Int32Array(24), bi = new Int32Array(24).fill(-1); C.fill(-1); if (!S.st) S.st = new Int32Array(S.n);
    for (k = 0; k < S.cells.length; k++) { var s = S.cells[k]; if (C[s] >= 0 || L[s] < 0) continue; var q = S.st, a = 0, e = 0, id = L[s], sd = false; q[e++] = s; C[s] = n; while (a < e) { c = q[a++]; if (c === seed) sd = true; for (d = 0; d < 4; d++) { var x = c + S.d[d]; if (S.m[x] && L[x] === id && C[x] < 0) { C[x] = n; q[e++] = x; } } } if (id === 0 ? sd : e > best[id]) { best[id] = e; bi[id] = n; } n++; }
    for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; if (L[c] < 0 || C[c] !== bi[L[c]]) Z.push(c); } if (!Z.length) return false; Z.forEach(function (z) { L[z] = -2; });
    for (var t = 0; t < 60 && Z.length; t++) { var N = [], set = []; Z.forEach(function (z) { var V = [0, 0, 0, 0], g = -1, gv = 0; for (d = 0; d < 4; d++) { var l = S.m[z + S.d[d]] ? L[z + S.d[d]] : -1; if (l < 0) continue; var v = 0; for (var u = 0; u < 4; u++) if (S.m[z + S.d[u]] && L[z + S.d[u]] === l) v++; if (v > gv) { gv = v; g = l; } } if (g >= 0) set.push(z, g); else N.push(z); }); for (k = 0; k < set.length; k += 2) L[set[k]] = set[k + 1]; if (!set.length) break; Z = N; } return true;
  }
  // no thin strips: what no square metre (three quarters, in a tiny home) of its own room covers goes next door
  function smooth(S, seed, z) {
    var L = S.lab, W = S.W, V = S.c2 || (S.c2 = new Uint8Array(S.n)), k, c, x, y, l; for (k = 0; k < S.cells.length; k++) V[S.cells[k]] = 0;
    for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; l = L[c]; var ok = true; for (y = 0; y < z && ok; y++) for (x = 0; x < z; x++) if (L[c + y * W + x] !== l || !S.m[c + y * W + x]) { ok = false; break; } if (ok) for (y = 0; y < z; y++) for (x = 0; x < z; x++) V[c + y * W + x] = 1; }
    var ch = []; for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; if (V[c]) continue; for (var d = 0; d < 4; d++) { var e = c + S.d[d]; if (S.m[e] && V[e] && L[e] !== L[c] && !S.keep[c]) { ch.push(c, L[e]); break; } } } for (k = 0; k < ch.length; k += 2) L[ch[k]] = ch[k + 1]; mend(S, seed); return ch.length;
  }
  function cutUp(S, cells, U, door, R) {          // guillotine; the hall (first in U) keeps the front door
    if (U.length === 1) { for (var q = 0; q < cells.length; q++) S.lab[cells[q]] = U[0].id; return true; }
    var m = 1 + (R() * (U.length - 1) | 0), A = U.slice(0, m), B = U.slice(m), wa = 0, wb = 0, i, W = S.W; A.forEach(function (u) { wa += u.w; }); B.forEach(function (u) { wb += u.w; });
    var a = [1e9, 1e9, -1, -1]; for (i = 0; i < cells.length; i++) { var x = cells[i] % W, y = cells[i] / W | 0; if (x < a[0]) a[0] = x; if (y < a[1]) a[1] = y; if (x > a[2]) a[2] = x; if (y > a[3]) a[3] = y; }
    var h = S.hist || (S.hist = new Int32Array(S.W + S.H + 4)); for (var t = 0; t < 3; t++) {
      var ax = R() < (a[3] - a[1] > a[2] - a[0] ? 0.8 : 0.2) ? 1 : 0, lo = a[ax], hi = a[ax + 2], k; h.fill(0, 0, hi - lo + 2); if (ax) for (i = 0; i < cells.length; i++) h[(cells[i] / W | 0) - lo]++; else for (i = 0; i < cells.length; i++) h[cells[i] % W - lo]++;
      var low = R() < 0.5, dm = null; if (U[0].id === 0) { dm = ax ? [door.y0, door.y1] : [door.x0, door.x1]; if (t === 0) low = dm[0] - lo < hi - dm[1]; }
      var want = cells.length * (low ? wa : wb) / (wa + wb), s = 0; for (k = lo; k <= hi && s + h[k - lo] * 0.5 < want; k++) s += h[k - lo];
      var ka = 0, kb = 0; A.forEach(function (u) { ka = Math.max(ka, (S.N[u.t] || S.N.hall)[0]); }); B.forEach(function (u) { kb = Math.max(kb, (S.N[u.t] || S.N.hall)[0]); }); if (!low) { s = ka; ka = kb; kb = s; } if (hi + 1 - lo < ka + kb) continue; k += Math.round((R() - 0.5) * 2.4); k = clamp(k, lo + ka, hi + 1 - kb);      // (each side at least as wide as its widest-needed room)
      if (dm) { if (low && k <= dm[1]) k = dm[1] + 1; if (!low && k > dm[0]) k = dm[0]; } if (k < lo + ka || k > hi + 1 - kb) continue;
      var np = 0; for (i = lo; i < k; i++) np += h[i - lo]; var nn = cells.length - np; if (np < 20 || nn < 20) continue; var P = new Int32Array(np), N = new Int32Array(nn), p0 = 0, n0 = 0, kw = k * W; if (ax) for (i = 0; i < cells.length; i++) { if (cells[i] < kw) P[p0++] = cells[i]; else N[n0++] = cells[i]; } else for (i = 0; i < cells.length; i++) { if (cells[i] % W < k) P[p0++] = cells[i]; else N[n0++] = cells[i]; }
      if (!low) { var z = P; P = N; N = z; } return cutUp(S, P, A, door, R) && cutUp(S, N, B, door, R);
    } return false;
  }
  // a passage from the hall to a room that doesn't touch it
  function passage(S, X, wd) {
    var W = S.W, L = S.lab, n = S.n, k, c, d, I = S.fit && S.fit[wd]; if (!I) { S.fit = S.fit || {}; I = S.fit[wd] = new Uint8Array(n); for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; var ok = 1; for (var y = 0; y < wd && ok; y++) for (var x = 0; x < wd; x++) if (!S.m[c + y * W + x]) { ok = 0; break; } I[c] = ok; } }
    function count(p, id) { var s = 0; for (var y = 0; y < wd; y++) for (var x = 0; x < wd; x++) if (L[p + y * W + x] === id) s++; return s; }
    var D = S.bd || (S.bd = new Int16Array(n)), q = S.st, a = 0, e = 0, end = -1; D.fill(-1); for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; if (L[c] === 0 && I[c] && count(c, 0) === wd * wd) { D[c] = 0; q[e++] = c; } }
    while (a < e) { c = q[a++]; if (L[c] === X || L[c + wd - 1] === X || L[c + (wd - 1) * W] === X) if (count(c, X) >= wd) { end = c; break; } for (d = 0; d < 4; d++) { var g = c + S.d[d]; if (I[g] && D[g] < 0) { D[g] = D[c] + 1; q[e++] = g; } } } if (end < 0) return false;
    var last = -1; c = end; while (D[c] > 0) { for (var yy = 0; yy < wd; yy++) for (var xx = 0; xx < wd; xx++) { var p = c + yy * W + xx; if (L[p] !== X) L[p] = 0; } var pick = -1; if (last >= 0 && D[c + S.d[last]] === D[c] - 1 && I[c + S.d[last]]) pick = last; else for (d = 0; d < 4; d++) if (I[c + S.d[d]] && D[c + S.d[d]] === D[c] - 1) { pick = d; break; } last = pick; c += S.d[pick]; } return true;
  }
  var CUTS = [[6, 8], [8, 6], [6, 9], [9, 6], [7, 8], [8, 7], [6, 7], [7, 6], [7, 7]], TINY = [[5, 8], [8, 5], [5, 7], [7, 5], [5, 6], [6, 5]];
  // a bathroom cut from the corner of a room; it must still leave a good room with its door
  function corner(S, id, nid, need, o, R) {
    var L = S.lab, W = S.W, best = null, sv = [], bx = [1e9, 1e9, -1, -1], k, c; for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; if (L[c] === id) { sv.push(c); var X = c % W, Y = c / W | 0; if (X < bx[0]) bx[0] = X; if (Y < bx[1]) bx[1] = Y; if (X > bx[2]) bx[2] = X; if (Y > bx[3]) bx[3] = Y; } } var r = inner(S, id, bx);
    function hold(a) { var m = 0; for (var q = 0; q < sv.length; q++) { var c = sv[q]; if (L[c] !== a) continue; for (var d = 0; d < 4; d++) { if (L[c + S.d[d]] !== 0) continue; var st = d & 1 ? 1 : W; if (!deep(S, c, d, a, 0) || deep(S, c - st, d, a, 0)) continue; var n = 1, e = c + st; while (deep(S, e, d, a, 0)) { n++; e += st; } if (n > m) m = n; } } return m; }
    if (Math.max(r.w, r.h) < need[1] || Math.min(r.w, r.h) < need[0]) return false;
    (o.tiny ? CUTS.concat(TINY) : CUTS).forEach(function (z) { if (R() < 0.45 && best || z[0] > r.w || z[1] > r.h) return; for (var q = 0; q < 4; q++) spot(q & 1 ? r.i + r.w - z[0] : r.i, q & 2 ? r.j + r.h - z[1] : r.j, z, q); });
    // in a small house, anywhere it can be pushed into a corner
    if (o.tiny && id === 0) for (var t = 0; t < 90; t++) { var z = R() < 0.5 ? CUTS[R() * CUTS.length | 0] : TINY[R() * TINY.length | 0], c0 = sv[R() * sv.length | 0], q0 = R() * 4 | 0, X0 = c0 % W, Y0 = c0 / W | 0, dx = q0 & 1 ? 1 : -1, dy = q0 & 2 ? 1 : -1; for (k = 0; k < 40; k++) { var a = L[Y0 * W + X0 + dx] === id, b = L[(Y0 + dy) * W + X0] === id; if (!a && !b) break; if (a && (!b || R() < 0.5)) X0 += dx; else Y0 += dy; } spot(q0 & 1 ? X0 - z[0] + 1 : X0, q0 & 2 ? Y0 - z[1] + 1 : Y0, z, q0, 1); }
    function spot(x0, y0, z, q, all) {
      var x1 = x0 + z[0], y1 = y0 + z[1], n = 0, ex = 0, bad = false; if (all) { for (var yy = y0; yy < y1; yy++) for (var xx = x0; xx < x1; xx++) if (L[yy * W + xx] !== id || S.keep[yy * W + xx]) return; }
      for (k = 0; k < sv.length; k++) { c = sv[k]; var x = c % W, y = c / W | 0, inx = x >= x0 && x < x1 || (q & 1 ? x >= x1 && x < x1 + 3 : x < x0 && x >= x0 - 3), iny = y >= y0 && y < y1 || (q & 2 ? y >= y1 && y < y1 + 3 : y < y0 && y >= y0 - 3); if (inx && iny) { if (S.keep[c]) { bad = true; break; } L[c] = nid; n++; if (S.ex[c]) ex++; } }
      if (!bad && n < 80) { mendOne(S, id, nid, sv); var i2 = inner(S, id, bx), s = Math.min(i2.w, i2.h), l = Math.max(i2.w, i2.h); if (s >= need[0] && l >= need[1] && (id === 0 ? hold(nid) : o.com ? Math.min(hold(nid), hold(id)) : hold(id)) >= 4) { var exb = 0; for (k = 0; k < sv.length; k++) if (L[sv[k]] === id && S.ex[sv[k]]) exb++; var sc = Math.min(14, s) * 2 + Math.min(17, l) + i2.w * i2.h * 0.05 + Math.min(8, exb) + (ex ? 1.5 : 0) - Math.abs(n - 48) * 0.1 - Math.max(0, 34 - n) * 0.8 - (Math.min(x1 - x0, y1 - y0) < 5 ? 5 : 0) + R() * (o.tiny ? 9 : 2); if (!best || sc > best.sc) best = { sc: sc, L: sv.map(function (e) { return L[e]; }) }; } }
      for (k = 0; k < sv.length; k++) L[sv[k]] = id;
    }
    if (!best) return false; for (k = 0; k < sv.length; k++) L[sv[k]] = best.L[k]; return true;
  }
  function mendOne(S, id, nid, sv) {              // what's left of the room, if the cut broke it: the small bit goes to the bathroom
    var L = S.lab, big = null, k, C = S.c2 || (S.c2 = new Uint8Array(S.n)); for (k = 0; k < sv.length; k++) C[sv[k]] = 0; var P = [];
    for (k = 0; k < sv.length; k++) { var s = sv[k]; if (L[s] !== id || C[s]) continue; var q = [s], a = 0; C[s] = 1; while (a < q.length) { var c = q[a++]; for (var d = 0; d < 4; d++) { var x = c + S.d[d]; if (S.m[x] && L[x] === id && !C[x]) { C[x] = 1; q.push(x); } } } P.push(q); if (!big || q.length > big.length) big = q; }
    if (P.length > 1) P.forEach(function (q) { if (q !== big) q.forEach(function (c) { L[c] = nid; }); });
  }
  // least size of each room in cells [short, long] (kinder: for very small houses)
  var LEAST = { hall: [10, 12], landing: [4, 5], bed: [10, 11], kitchen: [7, 8], bath: [6, 7] }, KIND = { hall: [7, 8], landing: [3, 4], bed: [8, 9], kitchen: [6, 7], bath: [5, 6] };
  function judge(S, types, U, tiny) {
    var sc = 0, k, c, n = new Int32Array(24), ex = new Int32Array(24), N = tiny ? KIND : LEAST, T0 = touching(S, 0); for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; n[S.lab[c]]++; if (S.ex[c]) ex[S.lab[c]]++; }
    for (k = 0; k < types.length; k++) {
      var t = types[k].t, r = inner(S, k), a = Math.min(r.w, r.h), b = Math.max(r.w, r.h), m = N[t] || N.hall; types[k].r = r; types[k].ex = ex[k]; types[k].n = n[k]; if (!n[k] || a < m[0] || b < m[1]) return -1e9; if (k && T0[k] < 4 && !(types[k].of && touching(S, types[k].of)[k] >= 4)) return -1e9;
      var waste = n[k] - r.w * r.h, u = U[k] && U[k].w * 16 || 0;
      if (t === "bed") sc -= 3 * Math.max(0, 12 - a) + 2 * Math.max(0, 14 - b) + 0.12 * waste + (ex[k] < 3 ? 30 : 0) + 1.5 * Math.max(0, b - 2 * a);
      else if (t === "kitchen") sc -= 3 * Math.max(0, 8 - a) + 2 * Math.max(0, 10 - b) + 0.12 * waste + (ex[k] < 2 ? 5 : 0) + 0.06 * Math.max(0, n[k] - 176);
      else if (t === "bath") sc -= 3 * Math.max(0, 6 - a) + (a < 5 ? 12 : 0) + (b < 6 ? 8 : 0) + Math.max(0, 8 - b) + 0.15 * waste + (ex[k] < 1 ? 1 : 0) + 0.15 * Math.max(0, n[k] - 72) + 1.5 * Math.max(0, b - 2 * a);
      else sc -= (t === "hall" ? 2 * Math.max(0, 13 - a) + Math.max(0, 16 - b) + 0.05 * waste + (ex[k] < 3 ? 24 : 0) + 1.2 * Math.max(0, b - 2.2 * a) : 0.02 * n[k]);
      if (u && t !== "bath") sc -= 0.03 * Math.abs(n[k] - u);
    } return sc;
  }
  var EXR = new Int32Array(128);
  /* the best few ways to lay out a flat. doors: [{ x0, y0, x1, y1, c, d }] patches just inside a possible front door; must: cells the hall keeps */
  function layouts(S, U0, doors, must, R, tries, tiny) {
    var quick = tries < 30, best = [], pre = [], t, k, N = tiny ? KIND : LEAST, wd = S.cells.length > 1300 ? 5 : 4, zz = tiny ? 3 : 4, bath = -1; S.N = N; S.keep = new Uint8Array(S.n); if (S.exn === undefined) { S.exn = 0; for (k = 0; k < S.cells.length; k++) if (S.ex[S.cells[k]]) S.exn++; } if (!doors.length) return best; U0.forEach(function (u, i) { u.id = i; if (u.t === "bath") bath = i; });
    function keepOf(door) { S.keep.fill(0); for (var y = door.y0; y <= door.y1; y++) for (var x = door.x0; x <= door.x1; x++) if (S.m[y * S.W + x]) S.keep[y * S.W + x] = 1; must.forEach(function (c) { S.keep[c] = 1; }); }
    // first many rough cuts: only how good the big rooms could be
    var arr = S.cells; for (t = 0; t < tries; t++) {
      if (t > (quick ? 6 : 14) && pre.length > (quick ? 2 : 4) && pre[2].sc > -5) break; var door = doors[R() * doors.length | 0], how = bath < 0 ? 0 : U0[0].t === "landing" ? (R() < 0.6 ? 1 : 0) : R() < (tiny ? 0.75 : 0.5) ? 1 : 0; keepOf(door);
      var rest = U0.filter(function (u, i) { return i && !(how && i === bath); }); for (k = rest.length - 1; k > 0; k--) { var j = R() * (k + 1) | 0, z = rest[k]; rest[k] = rest[j]; rest[j] = z; }
      S.lab.fill(-1); if (rest.length && (U0[0].t === "landing" ? R() < 0.7 : tiny && R() < 0.25)) { var c1 = arr.filter(function (c) { return !S.keep[c]; }); if (c1.length < 60 || !cutUp(S, c1, rest, null, R)) continue; } else if (!cutUp(S, arr, [U0[0]].concat(rest), door, R)) continue;      // (round the stairs' landing, or anywhere) EXR.fill(0); for (k = 0; k < arr.length; k++) { if (S.keep[arr[k]]) S.lab[arr[k]] = 0; if (S.ex[arr[k]]) EXR[S.lab[arr[k]]]++; } spend(arr.length);
      var ok = true, T0 = touching(S, 0), sc = 0; for (k = 0; k < U0.length && ok; k++) { if (how && k === bath) continue; var u0 = U0[k], r0 = inner(S, k), mn = N[u0.t], sh = Math.min(r0.w, r0.h), lg = Math.max(r0.w, r0.h), ow = u0.own ? 5 : 0; if (sh < mn[0] || lg < mn[1] + ow) ok = false; if (u0.t === "bed") sc -= 3 * Math.max(0, 12 - sh) + 2 * Math.max(0, 14 + ow - lg); else if (u0.t === "kitchen") sc -= 3 * Math.max(0, 8 - sh) + Math.max(0, lg - 16); else if (u0.t === "bath") sc -= 3 * Math.max(0, 6 - sh) + 1.5 * Math.max(0, lg - 12); else sc -= Math.max(0, 13 - sh) + Math.max(0, 16 - lg); if (EXR[k] < 3 && S.exn > 2) sc -= u0.t === "bed" ? 22 : u0.t === "hall" ? 16 : u0.t === "kitchen" ? 5 : 0; if (k && T0[k] < 4) sc -= 6; if (T0[k] < 4 && k && u0.t === "bath" && tiny) sc -= 8; }
      if (!ok) continue; if (pre.length < 12 || sc > pre[pre.length - 1].sc) { pre.push({ sc: sc, lab: S.lab.slice(), door: door, how: how, rest: rest }); pre.sort(function (a, b) { return b.sc - a.sc; }); if (pre.length > 12) pre.pop(); }
    }
    // then the promising ones in full: passages, bathrooms, and a proper look
    for (t = 0; t < pre.length; t++) {
      if (t > (quick ? 1 : 4) && best.length && best[0].sc > (over() ? -60 : -14) || best.length > 2 && pre[t].sc < best[2].sc) break; var P = pre[t], types = U0.map(function (u) { return { t: u.t, own: u.own, id: u.id }; }), lack, p; door = P.door; ok = true; keepOf(door); S.lab.set(P.lab); mend(S, door.c);
      for (p = 0; p < 3 && ok; p++) { T0 = touching(S, 0); lack = P.rest.filter(function (u) { return T0[u.id] < 4; }); if (!lack.length) break; if (p === 2) ok = false; for (k = 0; k < lack.length && ok; k++) if (touching(S, 0)[lack[k].id] < 4 && !passage(S, lack[k].id, wd) && !(wd > 4 && passage(S, lack[k].id, 4))) ok = false; mend(S, door.c); } if (!ok) continue; smooth(S, door.c, zz); smooth(S, door.c, zz);
      if (P.how) { var from = P.rest.filter(function (u) { return u.t !== "bath"; }); from.sort(function (a, b) { return b.w - a.w; }); from = R() < 0.5 ? [U0[0]].concat(from) : from.concat([U0[0]]); ok = false; for (k = 0; k < from.length && k < 3 && !ok; k++) ok = corner(S, from[k].id, bath, N[from[k].t], { com: 1, tiny: tiny }, R); if (!ok) continue; }
      for (k = 1; k < U0.length && ok; k++) if (types[k].own) { var id = types.length; if (corner(S, k, id, N.bed, {}, R)) types.push({ t: "bath", of: k, id: id }); else ok = false; } if (!ok) continue;
      smooth(S, door.c, zz); smooth(S, door.c, zz); if (mend(S, door.c) || true) { for (k = 0; k < S.cells.length && S.lab[S.cells[k]] >= 0; k++); if (k < S.cells.length) continue; }
      sc = judge(S, types, U0, tiny); if (sc < -1e8) continue; var twin = -1; best.forEach(function (b, i) { for (var q = 0, df = 0; q < S.cells.length; q++) if (b.lab[S.cells[q]] !== S.lab[S.cells[q]]) df++; if (df < 14 && b.types.length === types.length) twin = i; }); if (twin >= 0) { if (best[twin].sc >= sc) continue; best.splice(twin, 1); } best.push({ sc: sc, lab: S.lab.slice(), types: types, door: door, keep: S.keep.slice() }); best.sort(function (a, b) { return b.sc - a.sc; }); if (best.length > (tiny ? 7 : 3)) best.pop();
    } return best;
  }

  // rooms that came out too big give up a piece (returned step by step, so that if the last of them won't do, the ones before may): another bedroom if there's a window for it, a study, a puja room, a store, a wardrobe
  var CAP = { hall: 34, landing: 9, bed: 17.5, kitchen: 11.5, bath: 6, study: 15, store: 7, dressing: 8, pooja: 6 };
  function cover(S, id, z) {                      // how many cells of a room lie in some z by z square of it (so passages don't count)
    var L = S.lab, W = S.W, D = S.dp || (S.dp = new Uint8Array(S.n)), V = S.c2 || (S.c2 = new Uint8Array(S.n)), k, c, x, y, n = 0; for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; D[c] = V[c] = 0; }
    for (y = 1; y < S.H; y++) for (x = 1; x < W; x++) { c = y * W + x; if (S.m[c] && L[c] === id) { var a = D[c - 1], b = D[c - W], e = D[c - W - 1]; a = (a < b ? a : b); D[c] = (a < e ? a : e) + 1; if (D[c] >= z) for (var j = 0; j < z; j++) for (var i = 0; i < z; i++) V[c - j * W - i] = 1; } else D[c] = 0; }
    for (k = 0; k < S.cells.length; k++) n += V[S.cells[k]]; return n;
  }
  function trim(S, B, R, want, home) {
    var L = S.lab, W = S.W, T = B.types.map(function (t) { return Object.assign({}, t); }), k, c, x, y, q; L.set(B.lab); var steps = [B], beds = 0, own = false, com = false; T.forEach(function (t) { if (t.t === "bed") beds++; if (t.t === "bath") { if (t.of) own = true; else com = true; } });
    for (var turn = 0; turn < 12 && T.length < 21; turn++) {
      var pick = -1, most = 1.1; for (k = 0; k < T.length; k++) if (!T[k].full) { q = cover(S, k, T[k].t === "bath" ? 4 : 7) / 16 / (k === 0 && beds < want && !home ? 21 : CAP[T[k].t] || 20); if (q > most) { most = q; pick = k; } } if (pick < 0) break;
      var t = T[pick], cap = (pick === 0 && beds < want && !home ? 21 : CAP[t.t]) * 16, sv = [], bx = [1e9, 1e9, -1, -1], nid = T.length, ex0 = 0; for (k = 0; k < S.cells.length; k++) { c = S.cells[k]; if (L[c] !== pick) continue; sv.push(c); if (S.ex[c]) ex0++; x = c % W; y = c / W | 0; if (x < bx[0]) bx[0] = x; if (y < bx[1]) bx[1] = y; if (x > bx[2]) bx[2] = x; if (y > bx[3]) bx[3] = y; }
      var kids = []; T.forEach(function (o, i) { if (i !== pick && (o.of === undefined ? 0 : o.of) === pick) kids.push(i); }); var N = LEAST[t.t] || [8, 8], best = null, n = sv.length, bw = bx[2] - bx[0] + 1, bh = bx[3] - bx[1] + 1, up = t.of === undefined ? 0 : t.of; if (home) N = KIND[t.t] || N;
      for (var tr = 0; tr < (n > 640 ? 120 : 70); tr++) {
        // half of them the end of the room, wall to wall; half a corner of it
        var full = tr % 2 === 0, ax = R() < 0.5, w = full && ax ? bw : 5 + (R() * Math.min(16, bw - 4) | 0), h = full && !ax ? bh : 5 + (R() * Math.min(16, bh - 4) | 0), g = R() * 4 | 0, x0 = g & 1 ? bx[2] - w + 1 : bx[0], y0 = g & 2 ? bx[3] - h + 1 : bx[1], m = 0, ex = 0, bad = false; if (w * h < 30 || w * h > 700) continue; spend(n * 4);
        for (k = 0; k < n; k++) { c = sv[k]; x = c % W; y = c / W | 0; if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) continue; if (S.keep[c]) { bad = true; break; } L[c] = nid; m++; if (S.ex[c]) ex++; }
        if (!bad && m >= 30 && n - m >= N[0] * N[1]) {
          var a = inner(S, nid, bx), b = inner(S, pick, bx), s = Math.min(a.w, a.h), l = Math.max(a.w, a.h), one = m - a.w * a.h; if (s >= 5 && l >= 6 && one < 0.12 * m + 4 && Math.min(b.w, b.h) >= N[0] && Math.max(b.w, b.h) >= N[1]) {
            var tp = touching(S, pick), t0 = pick ? touching(S, 0) : tp, ok = pick === 0 || (up ? touching(S, up) : t0)[pick] >= 4; if (ok) ok = kids.every(function (i) { return tp[i] >= 4; }) && (t0[nid] >= 4 || tp[nid] >= 4) && whole(S, sv, pick, n - m);
            if (ok) {
              var see = ex >= 3, kind = (see || beds < 1 && want > 0 && !home) && t0[nid] >= 4 && s >= (home ? 9 : beds < 1 ? 10 : 11) && l >= 11 && beds < want && com && (beds < 1 || own || home) ? "bed" : s >= 8 && l >= 9 && m >= 100 ? "study" : t.t === "bed" ? "dressing" : t.t === "hall" && m < 90 && !T.some(function (o) { return o.t === "pooja"; }) ? "pooja" : "store", lim = (CAP[kind] || 8) * 16;
              var sc = -Math.max(0, n - m - cap) - 1.6 * Math.max(0, m - lim) - one * 0.6 - 0.25 * (n - m - b.w * b.h) + (kind === "bed" ? 60 : 0) - (kind === "study" && !see ? 45 : 0) - (ex0 >= 3 && ex0 - ex < 3 && t.t !== "bath" ? 90 : 0) - (ex && !/bed|study/.test(kind) ? 14 : 0) - 0.35 * Math.max(0, cap * 0.7 - (n - m)) - 3 * Math.max(0, Math.max(b.w, b.h) - 2 * Math.min(b.w, b.h)) - 2 * Math.max(0, l - 2 * s) + (t0[nid] >= 4 ? 8 : 0) + R() * 4;
              if (!best || sc > best.sc) best = { sc: sc, kind: kind, of: t0[nid] >= 4 ? undefined : pick, L: sv.map(function (e) { return L[e]; }) };
            }
          }
        }
        for (k = 0; k < n; k++) L[sv[k]] = pick;
      }
      if (!best || best.sc < -120 - Math.max(0, n - cap) * 0.8) { t.full = true; continue; } for (k = 0; k < n; k++) L[sv[k]] = best.L[k]; T.push({ t: best.kind, id: nid, of: best.of, add: true }); if (best.kind === "bed") beds++; steps.push({ sc: B.sc, lab: L.slice(), types: T.map(function (o) { return Object.assign({}, o); }), door: B.door, keep: B.keep });
    }
    return steps;
  }
  function whole(S, sv, id, n) {                  // is what's left still one piece?
    var L = S.lab, C = S.c2 || (S.c2 = new Uint8Array(S.n)), q = [], a = 0, k; for (k = 0; k < sv.length; k++) { C[sv[k]] = 0; if (!q.length && L[sv[k]] === id) { q.push(sv[k]); } } C[q[0]] = 1; while (a < q.length) { var c = q[a++]; for (var d = 0; d < 4; d++) { var x = c + S.d[d]; if (S.m[x] && L[x] === id && !C[x]) { C[x] = 1; q.push(x); } } } return q.length === n;
  }

  /* ================= walls, doorways and the faces a room sees ================= */
  // the part of a straight line that is inside the building and outside the stairs and the lift
  function within(G, ax, ay, bx, by) {
    var cut = [0, 1], out = [], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); function x(px, py, qx, qy) { var ex = qx - px, ey = qy - py, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) return; var t = ((px - ax) * ey - (py - ay) * ex) / d, u = ((px - ax) * dy - (py - ay) * dx) / d; if (t > 0 && t < 1 && u >= -1e-6 && u <= 1 + 1e-6) cut.push(t); }
    G.E.forEach(function (e) { x(e[0], e[1], e[2], e[3]); }); G.core.forEach(function (r) { var c = [r.F(-r.w / 2, -0.1), r.F(r.w / 2, -0.1), r.F(r.w / 2, r.l), r.F(-r.w / 2, r.l)]; for (var i = 0; i < 4; i++) x(c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1]); });
    cut.sort(function (a, b) { return a - b; }); for (var i = 0; i + 1 < cut.length; i++) { if ((cut[i + 1] - cut[i]) * l < 0.015) continue; var t = (cut[i] + cut[i + 1]) / 2, mx = ax + dx * t, my = ay + dy * t; if (!inside(G, mx, my) || G.core.some(function (r) { var q = r.inv(mx, my); return Math.abs(q[0]) < r.w / 2 - 0.001 && q[1] > -0.099 && q[1] < r.l - 0.001; })) continue; if (out.length && Math.abs(out[out.length - 1][1] - cut[i]) < 1e-6) out[out.length - 1][1] = cut[i + 1]; else out.push([cut[i], cut[i + 1]]); } return out;
  }
  function inside(G, x, y) { if (!has(G.rings[0], x, y)) return false; for (var i = 1; i < G.rings.length; i++) if (has(G.rings[i], x, y)) return false; return true; }
  function roomAt(G, x, y) { var c = G.at(x, y); if (c < 0) return -1; if (G.lab[c] >= 0) return G.lab[c]; var b = -1, bd = 0.2; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var e = c + j * G.nx + i; if (e < 0 || e >= G.n || G.lab[e] < 0) continue; var d = Math.max(Math.abs(cu(G, e) - x), Math.abs(cv(G, e) - y)) - Q / 2; if (d < bd) { bd = d; b = G.lab[e]; } } return b; }
  function bounds(G, f) { var a = [1e9, 1e9, -1, -1]; for (var c = 0; c < G.n; c++) if (G.fl[c] === f) { var i = c % G.nx, j = c / G.nx | 0; if (i < a[0]) a[0] = i; if (j < a[1]) a[1] = j; if (i > a[2]) a[2] = i; if (j > a[3]) a[3] = j; } return a; }
  // f: which flat (0: the lobby). doors: { x, y, ox (1: in a wall along u), w }. Gives F.segs (what you bump into) and F.faces (what each room sees)
  function wallsOf(G, f, doors, box) {
    var b = box || bounds(G, f), segs = [], every = [], faces = [], o, i, j; function key(c) { return G.inn[c] !== 1 ? -1 : G.fl[c] === f ? G.lab[c] : 10000 + G.fl[c]; }
    for (o = 0; o < 2; o++) for (var line = b[o]; line <= b[o + 2] + 1; line++) {      // o 0: lines of constant u, running in v
      var lo = b[1 - o] - 1, hi = b[3 - o] + 2, run = null; for (j = lo; j <= hi; j++) {
        var c = o ? line * G.nx + j : j * G.nx + line, p = c - (o ? G.nx : 1), A = key(p), B = key(c), ok = A >= 0 && B >= 0 && A !== B && (A < 10000 || B < 10000); if (run && (!ok || A !== run.A || B !== run.B)) { emit(run, j); run = null; } if (ok && !run) run = { A: A, B: B, s: j, line: line, o: o };
      }
    }
    function emit(r, e) {
      var at = (r.o ? G.v0 : G.u0) + r.line * Q, s0 = (r.o ? G.u0 : G.v0) + r.s * Q, s1 = (r.o ? G.u0 : G.v0) + e * Q, st = r.o ? 1 : G.nx, c0 = r.o ? r.line * G.nx + r.s : r.s * G.nx + r.line, c1 = r.o ? r.line * G.nx + e : e * G.nx + r.line, pp = r.o ? G.nx : 1, m0 = s0 + Q * 0.5, m1 = s1 - Q * 0.5;
      if (G.inn[c0 - st] !== 1 || G.inn[c0 - st - pp] !== 1) s0 -= 2 * Q; if (G.inn[c1] !== 1 || G.inn[c1 - pp] !== 1) s1 += 2 * Q; var P = r.o ? [s0, at, s1, at] : [at, s0, at, s1], K = within(G, P[0], P[1], P[2], P[3]), L = s1 - s0;
      K.forEach(function (k) {
        var a = s0 + k[0] * L, z = s0 + k[1] * L; if (z < m0 || a > m1) return; var D = doors.filter(function (d) { return d.o === r.o && Math.abs((r.o ? d.y : d.x) - at) < 0.02 && (r.o ? d.x : d.y) > a && (r.o ? d.x : d.y) < z; }).map(function (d) { var q = r.o ? d.x : d.y; return [q - d.w / 2, q + d.w / 2, d]; }).sort(function (x, y) { return x[0] - y[0]; });
        var at0 = a, j0 = false; D.concat([[z, z, null]]).forEach(function (d) { if (d[0] - at0 > 0.01) piece(at0, d[0], j0, !!d[2], 0); if (d[2]) piece(d[0], d[1], true, true, d[2]); at0 = d[1]; j0 = true; });
        // does the room go on past the end of this wall? then the wall turns a corner there; otherwise it ends just behind the wall it meets
        function more(s, sd, id) { var t = at + sd * Q / 2, c = r.o ? G.at(s, t) : G.at(t, s); return c >= 0 && (G.lab[c] === id || G.inn[c] === 2); }
        function piece(x, y, ja, jb, door) {
          if (!door) every.push(r.o ? [x, at, y, at] : [at, x, at, y]); if (!door && (r.A < 10000 && r.B < 10000 || Math.max(r.A, r.B) - 10000 === 0 || Math.max(r.A, r.B) - 10000 > f) && (f || Math.max(r.A, r.B) === 10999)) segs.push(r.o ? [x, at, y, at] : [at, x, at, y]);
          [[r.A, -1], [r.B, 1]].forEach(function (q) { if (q[0] >= 10000) return; var n = r.o ? [0, q[1]] : [q[1], 0], ea = ja ? 0.003 : more(x - Q / 2, q[1], q[0]) ? T : 0.012 - T, eb = jb ? 0.003 : more(y + Q / 2, q[1], q[0]) ? T : 0.012 - T, F = { room: q[0], nx: n[0], ny: n[1], kind: "wall", y0: door ? door.h : 0, ja: ja, jb: jb, off: T }; if (r.o) { F.ax = x - ea; F.bx = y + eb; F.ay = F.by = at + q[1] * T; } else { F.ay = x - ea; F.by = y + eb; F.ax = F.bx = at + q[1] * T; } F.ta = ea; F.tb = eb; faces.push(F); });
        }
      });
    }
    // the outer walls, and the backs of the stairs and the lift
    function along(ax, ay, bx, by, nx, ny, off, kind) {
      var l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / 0.125)), dx = (bx - ax) / l, dy = (by - ay) / l, r0 = -1, s0 = 0; for (i = 0; i <= n; i++) {
        var s = (i + 0.5) * l / n, r = -1; if (i < n) { var x = ax + dx * s + nx * 0.13, y = ay + dy * s + ny * 0.13, ce = G.at(x, y); if (ce >= 0 && !(kind === "out" && G.core.some(function (q) { return q.has(x, y, 0); }))) { r = roomAt(G, x, y); if (r >= 0 && G.rooms[r].fl !== f) r = -1; } }
        if (r === r0) continue; var s1 = i * l / n; if (r0 >= 0 && s1 - s0 > 0.05) faces.push({ room: r0, nx: nx, ny: ny, kind: kind, y0: 0, off: off, ax: ax + dx * s0 + nx * off, ay: ay + dy * s0 + ny * off, bx: ax + dx * s1 + nx * off, by: ay + dy * s1 + ny * off, ta: 0, tb: 0 }); r0 = r; s0 = s1;
      }
    }
    var X = [G.u0 + b[0] * Q - 0.3, G.v0 + b[1] * Q - 0.3, G.u0 + (b[2] + 1) * Q + 0.3, G.v0 + (b[3] + 1) * Q + 0.3]; function far(e) { return Math.max(e[0], e[2]) < X[0] || Math.min(e[0], e[2]) > X[2] || Math.max(e[1], e[3]) < X[1] || Math.min(e[1], e[3]) > X[3]; }
    G.E.forEach(function (e) {
      if (far(e)) return; var l = Math.hypot(e[2] - e[0], e[3] - e[1]), nx = -(e[3] - e[1]) / l, ny = (e[2] - e[0]) / l; if (!inside(G, (e[0] + e[2]) / 2 + nx * 0.02, (e[1] + e[3]) / 2 + ny * 0.02)) { nx = -nx; ny = -ny; }
      // the entrance is a gap in it
      var d = G.o.doors && G.entry && segD2(e[0], e[1], e[2], e[3], G.entry.x, G.entry.y) < 0.02 && Math.abs(G.entry.nx * nx + G.entry.ny * ny) > 0.9 ? ((G.entry.x - e[0]) * (e[2] - e[0]) + (G.entry.y - e[1]) * (e[3] - e[1])) / l : -1, ux = (e[2] - e[0]) / l, uy = (e[3] - e[1]) / l;
      if (d < 0) along(e[0], e[1], e[2], e[3], nx, ny, RT, "out"); else { var n0 = faces.length; if (d > 0.62) along(e[0], e[1], e[0] + ux * (d - 0.6), e[1] + uy * (d - 0.6), nx, ny, RT, "out"); if (l - d > 0.62) along(e[0] + ux * (d + 0.6), e[1] + uy * (d + 0.6), e[2], e[3], nx, ny, RT, "out"); for (var q = n0; q < faces.length; q++) faces[q].noWin = true; n0 = faces.length; along(e[0] + ux * (d - 0.6), e[1] + uy * (d - 0.6), e[0] + ux * (d + 0.6), e[1] + uy * (d + 0.6), nx, ny, RT, "out"); for (q = n0; q < faces.length; q++) { faces[q].y0 = 2.25; faces[q].noWin = true; } }
    });
    G.core.forEach(function (r) { var h = r.w / 2, c = [r.F(-h, 0), r.F(h, 0), r.F(h, r.l), r.F(-h, r.l)]; [[1, 2], [2, 3], [3, 0]].forEach(function (k) { var a = c[k[0]], z = c[k[1]], l = Math.hypot(z[0] - a[0], z[1] - a[1]), nx = (z[1] - a[1]) / l, ny = -(z[0] - a[0]) / l, m = r.inv((a[0] + z[0]) / 2 + nx * 0.1, (a[1] + z[1]) / 2 + ny * 0.1); if (Math.abs(m[0]) < h && m[1] > 0 && m[1] < r.l) { nx = -nx; ny = -ny; } along(a[0], a[1], z[0], z[1], nx, ny, 0.055, "core"); }); });
    // where two walls of a room stand at an angle, both run on to the corner (a hair past it), so no slit is left there
    var long = faces.filter(function (w) { return !w.y0 && Math.hypot(w.bx - w.ax, w.by - w.ay) > 0.03; }).map(function (w) { var l = Math.hypot(w.bx - w.ax, w.by - w.ay); return { w: w, l: l, ax: w.ax, ay: w.ay, ux: (w.bx - w.ax) / l, uy: (w.by - w.ay) / l, e: [0, 0] }; });
    long.forEach(function (p) {
      [0, 1].forEach(function (end) {
        if (p.w.kind === "wall" && (end ? p.w.jb : p.w.ja)) return; var best = 1; long.forEach(function (q) {
          if (q === p || q.w.room !== p.w.room) return; var d = p.ux * q.uy - p.uy * q.ux; if (Math.abs(d) < 0.17) return; var x = q.ax - p.ax, y = q.ay - p.ay, t = (x * q.uy - y * q.ux) / d, v = (x * p.uy - y * p.ux) / d, over = end ? t - p.l : -t; if (over > -0.004 && over < 0.2 && over < best && v > -0.2 && v < q.l + 0.2) best = over;
        }); if (best < 1) p.e[end] = Math.max(0, best) + 0.0015;
      });
    });
    long.forEach(function (p) { p.w.ax -= p.ux * p.e[0]; p.w.ay -= p.uy * p.e[0]; p.w.bx += p.ux * p.e[1]; p.w.by += p.uy * p.e[1]; });
    faces.forEach(function (w) { w.l = Math.hypot(w.bx - w.ax, w.by - w.ay); w.ux = (w.bx - w.ax) / (w.l || 1); w.uy = (w.by - w.ay) / (w.l || 1); w.wins = []; }); return { segs: segs, every: every, faces: faces.filter(function (w) { return w.l > 0.03; }) };
  }
  // where a door goes in the wall two rooms share: near a corner, clear of the outer wall
  function doorIn(G, S, a, b, R, type, avoid) {
    var best = null; meets(S, a, function (x, c, d, st, n) { if (x !== b || n < 4) return; for (var k = 0; k + 4 <= n; k++) {
      var g = S.big(c), i = g % G.nx, j = g / G.nx | 0, o = d & 1, cx, cy; if (o) { cx = G.u0 + (i + k + 2) * Q; cy = G.v0 + (j + (d === 1 ? 1 : 0)) * Q; } else { cx = G.u0 + (i + (d === 0 ? 1 : 0)) * Q; cy = G.v0 + (j + k + 2) * Q; }
      var hx = o ? 0.5 : 0, hy = o ? 0 : 0.5, e = Math.min(edgeD(G, cx - hx, cy - hy, 1), edgeD(G, cx + hx, cy + hy, 1)), sc = -Math.min(k, n - 4 - k) * 1.2 + (n >= 5 ? 2 : 0) + R() * 1.5 - (e < 0.07 ? 30 : 0) - (edgeD(G, cx, cy, 1) < 0.45 ? 30 : 0); avoid.forEach(function (q) { if (Math.hypot(q.x - cx, q.y - cy) < 1.05) sc -= 12; if (q.type === "main" && type === "bath" && Math.hypot(q.x - cx, q.y - cy) < 2.2) sc -= 5; });
      if (!best || sc > best.sc) best = { sc: sc, x: cx, y: cy, o: o, nx: DX[d], ny: DY[d], w: DOOR, h: 2.1, type: type };
    } }); return best;
  }
  // the building's own windows (the same rule as its outside: a bay every 3.2 m or so, 1.24 m wide, sill at 0.92, head at 2.18,
  // none near a door); a room gets the part of them that falls in its stretch of the wall
  function bays(G) {
    var B = []; G.E.forEach(function (e, i) {
      var l = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.round(l / 3.2), ux = (e[2] - e[0]) / l, uy = (e[3] - e[1]) / l, L = [], z; if (e[5]) { if (l > 1.6) L.push({ c: l / 2, w: 1.24, y0: 0.92, y1: 2.18 }); } else if (G.o.win) L = G.o.win[i] || []; else for (z = 0; z < n; z++) L.push({ c: (z + 0.5) * l / n, w: 1.24, y0: 0.92, y1: 2.18 });
      L.forEach(function (w) { var x = e[0] + ux * w.c, y = e[1] + uy * w.c, q = G.W(x, y); if (G.o.doors.some(function (d) { return (d.k || 0) === G.o.k && Math.hypot(d.x - q[0], d.z - q[1]) < 1.5; })) return; B.push({ x: x, y: y, ux: ux, uy: uy, w: w.w, y0: w.y0, y1: w.y1, shut: !!w.shut, well: !!e[5] }); });
    }); return B;
  }
  function glass(G) {                             // the cells just inside a window
    if (G.glass) return G.glass; G.glass = new Uint8Array(G.n); if (!G.bays) G.bays = bays(G); G.bays.forEach(function (b) { for (var t = -b.w / 2 + 0.1; t < b.w / 2; t += 0.12) for (var d = -0.3; d < 0.32; d += 0.1) { var c = G.at(b.x + b.ux * t - b.uy * d, b.y + b.uy * t + b.ux * d); if (c >= 0 && G.inn[c] === 1) G.glass[c] = 1; } }); return G.glass;
  }
  function windows(G, F) {
    if (!G.bays) G.bays = bays(G); F.faces.forEach(function (w) {
      if (w.kind !== "out" || w.y0 || w.l < 0.4) return; G.bays.forEach(function (b) {
        var dx = b.x - w.ax, dy = b.y - w.ay; if (Math.abs(b.ux * w.uy - b.uy * w.ux) > 0.02 || Math.abs(dx * w.nx + dy * w.ny + RT) > 0.05) return; var c = dx * w.ux + dy * w.uy, a = Math.max(0.05, c - b.w / 2), z = Math.min(w.l - 0.05, c + b.w / 2); if (z - a < 0.32) return;
        var q = G.W(b.x - w.nx * 0.9, b.y - w.ny * 0.9), shut = !!G.o.near && G.o.near.some(function (N) { return has(N, q[0], q[1]); }); w.wins.push({ s: (a + z) / 2, w: z - a, y0: b.y0, y1: b.y1, shut: shut || b.shut, well: b.well || undefined });
      });
    });
  }

  /* ================= furniture ================= */
  function R4(x, y, nx, ny, hw, hd) { return { x: x, y: y, nx: nx, ny: ny, hw: hw, hd: hd }; }
  function meet(a, b, m) {                        // do two standing rectangles overlap (or come nearer than m)?
    var dx = b.x - a.x, dy = b.y - a.y, c = Math.abs(a.nx * b.nx + a.ny * b.ny), s = Math.abs(a.nx * b.ny - a.ny * b.nx);
    if (Math.abs(dx * a.nx + dy * a.ny) >= a.hd + b.hd * c + b.hw * s + m) return false; if (Math.abs(-dx * a.ny + dy * a.nx) >= a.hw + b.hw * c + b.hd * s + m) return false;
    if (Math.abs(dx * b.nx + dy * b.ny) >= b.hd + a.hd * c + a.hw * s + m) return false; return Math.abs(-dx * b.ny + dy * b.nx) < b.hw + a.hw * c + a.hd * s + m;
  }
  function pierced(r, w) {                        // does a wall run through the rectangle?
    var hw = r.hw - 0.012, hd = r.hd - 0.012, a = [w.ax - r.x, w.ay - r.y], b = [w.bx - r.x, w.by - r.y], t0 = 0, t1 = 1, P = [[-a[0] * r.ny + a[1] * r.nx, -b[0] * r.ny + b[1] * r.nx, hw], [a[0] * r.nx + a[1] * r.ny, b[0] * r.nx + b[1] * r.ny, hd]];
    for (var i = 0; i < 2; i++) { var p = P[i][0], q = P[i][1], h = P[i][2], d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= h) return false; continue; } var u = (-h - p) / d, v = (h - p) / d; if (u > v) { var t = u; u = v; v = t; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false; } return true;
  }
  function Furnisher(G, F, R) {
    var K = { items: F.items = [] };
    // clash: does something else of the room fill that part of the wall (or the open door's leaf stand there)? y0…y1 above the floor
    function clash(r, m, y0, y1, gap) { var i; if (y0 < 2.1) for (i = 0; i < m.leaf.length; i++) if (meet(r, m.leaf[i], 0.015)) return true; for (i = 0; i < K.items.length; i++) { var e = K.items[i]; if (e.room !== m.id || e.off || e.y1 <= y0 || e.y0 >= y1 || e.name === "rug") continue; if (meet(r, e.r, gap === undefined ? 0.02 : gap)) return true; } return false; }
    K.clash = clash;
    function free(r, m, o) { var i; if (m.ban && r.hw * r.hd > 0.4 && m.ban.some(function (q) { return Math.hypot(q[0] - r.x, q[1] - r.y) < 1; })) return false; if (roomAt(G, r.x, r.y) !== m.id || roomAt(G, r.x + r.nx * r.hd * 0.8, r.y + r.ny * r.hd * 0.8) !== m.id) return false; for (i = 0; i < m.faces.length; i++) if (!m.faces[i].y0 && pierced(r, m.faces[i])) return false; if (!o.flat) for (i = 0; i < m.leaf.length; i++) if (meet(r, m.leaf[i], 0.01)) return false; if (!o.low) for (i = 0; i < m.zones.length; i++) if (meet(r, m.zones[i], 0)) return false; for (i = 0; i < m.set.length; i++) { var e = m.set[i]; if (!(o.over && e.low) && meet(r, e, e.gap || 0.01)) return false; } return true; }
    K.free = free;
    K.add = function (m, name, r, o) { o = o || {}; var s = o.size || size(name); K.items.push({ name: name, x: o.mid ? r.x : r.x - r.nx * r.hd, y: o.mid ? r.y : r.y - r.ny * r.hd, h: o.h || 0, nx: r.nx, ny: r.ny, room: m.id, r: r, y0: (o.span || span(name, s.h))[0], y1: (o.span || span(name, s.h))[1], ww: o.ww, sill: o.edge, solid: s.solid && !o.soft, opt: o.opt || 0, tall: s.h, v: o.v, flip: o.flip }); if (!o.ghost) { r.low = !!o.under || s.h < 0.1; r.it = K.items[K.items.length - 1]; m.set.push(r); } return r; };
    /* the best spot against a wall. score(s along the wall, wall, rectangle) → number, or null: not there */
    K.wall = function (m, name, o) {
      o = o || {}; var s = size(name), best = null, w0 = o.w || s.w, d0 = o.d || s.d, sp = o.span || span(name, s.h), hung = !!SPAN[name], bare = o.sill === undefined ? 0.05 : o.sill; m.faces.forEach(function (f) {
        if (f.y0 || f.l < w0 + 0.02) return; var n = Math.max(1, Math.ceil((f.l - w0) / 0.25)); for (var i = 0; i <= n; i++) {
          var at = w0 / 2 + (f.l - w0) * i / n, tall = sp[1]; if ((hung || tall > 1.2) && f.wins.some(function (q) { return tall > q.y0 + 0.05 && sp[0] < q.y1 + 0.08 && Math.abs(q.s - at) < (q.w + w0) / 2 - (hung ? -0.06 : 0.05); })) continue;
          var r = R4(f.ax + f.ux * at + f.nx * (d0 / 2 + 0.015), f.ay + f.uy * at + f.ny * (d0 / 2 + 0.015), f.nx, f.ny, w0 / 2, d0 / 2); r.s = at; r.f = f; var sc = (o.score ? o.score(at, f, r) : -Math.min(at, f.l - at)); if (sc === null) continue; sc += R() * (o.jit || 0.6); if (best && sc <= best.sc) continue; if (o.hang ? roomAt(G, r.x, r.y) !== m.id || clash(r, m, sp[0], sp[1]) || m.faces.some(function (g) { return !g.y0 && pierced(r, g); }) : !free(r, m, o) || tall > 1.2 && !o.over && clash(r, m, Math.max(sp[0], 1), sp[1], 0)) continue; if (o.front) { var q = R4(r.x + r.nx * (r.hd + o.front / 2), r.y + r.ny * (r.hd + o.front / 2), r.nx, r.ny, Math.min(r.hw, 0.35), o.front / 2 - 0.02); if (m.set.some(function (e) { return !e.low && meet(q, e, 0); }) || m.faces.some(function (g) { return !g.y0 && pierced(q, g); })) continue; }
          best = { sc: sc, r: r }; } }); if (!best) return null; if (o.dry) return best.r; return K.add(m, name, best.r, o);
    };
    // how far one can look straight out from a wall
    K.depth = function (m, x, y, nx, ny) { var b = 30; m.faces.forEach(function (f) { if (f.y0) return; var ex = f.bx - f.ax, ey = f.by - f.ay, d = nx * ey - ny * ex; if (Math.abs(d) < 1e-9) return; var t = ((f.ax - x) * ey - (f.ay - y) * ex) / d, u = ((f.ax - x) * ny - (f.ay - y) * nx) / d; if (t > 0.05 && t < b && u >= 0 && u <= 1) b = t; }); return b; };
    return K;
  }
  function nearDoor(m, r) { var b = 9; m.doors.forEach(function (d) { b = Math.min(b, Math.hypot(d.x - r.x, d.y - r.y)); }); return b; }
  function side(r, u, v, hw, hd, turn) {          // a rectangle beside another: u along its width, v out from its middle
    var x = r.x - r.ny * u + r.nx * v, y = r.y + r.nx * u + r.ny * v, n = turn === 2 ? [-r.nx, -r.ny] : turn === 1 ? [-r.ny, r.nx] : turn === 3 ? [r.ny, -r.nx] : [r.nx, r.ny]; return R4(x, y, n[0], n[1], hw, hd);
  }
  // a picture over the bed or the sofa, if that bit of wall is free
  function art(K, m, b, v) { var r = R4(b.x - b.nx * (b.hd - 0.02), b.y - b.ny * (b.hd - 0.02), b.nx, b.ny, 0.35, 0.02); var win = m.faces.some(function (f) { return Math.abs((r.x - f.ax) * f.nx + (r.y - f.ay) * f.ny) < 0.15 && f.nx * r.nx + f.ny * r.ny > 0.9 && f.wins.some(function (w) { return Math.abs((r.x - f.ax) * f.ux + (r.y - f.ay) * f.uy - w.s) < w.w / 2 + 0.42 && w.y1 > 1.1; }); }); if (!win && !K.clash(r, m, 1.13, 1.75)) K.add(m, "picture", r, { h: 1.45, ghost: 1, v: v }); }
  function bedroom(G, K, m, nth, R, small) {
    var kids = nth > 0 && R() < 0.65, want = small ? ["bed_double", "bed_single", "cot_charpai"] : kids ? (m.n > 200 && R() < 0.5 ? ["bunk", "bed_single", "cot_charpai"] : ["bed_single", "cot_charpai"]) : ["bed_double", "bed_single", "cot_charpai"], b = null, big, v = R() * 6 | 0; m.kids = kids;
    want.some(function (n) { var s = size(n); big = n === "bed_double"; b = K.wall(m, n, { v: v, front: big ? 0.45 : 0, score: function (at, f, r) { var win = f.wins.some(function (q) { return Math.abs(q.s - at) < 0.9; }) ? -1.2 : 0, c = big ? -Math.abs(at - f.l / 2) * 0.8 + (Math.min(at, f.l - at) > s.w / 2 + 0.5 ? 2.5 : 0) : -Math.min(at, f.l - at) * 1.5; return c + win + Math.min(3, nearDoor(m, r)) * 1.2 - (f.kind === "wall" ? 0 : 0.2); } }); return b; });
    if (!b && small) { b = K.wall(m, "cot_charpai", { v: v, low: 1 }); } if (!b) return false; b.it.opt = 0;
    if (big) { var ns = size("nightstand"); [-1, 1].forEach(function (g) { var q = side(b, g * (b.hw + ns.w / 2 + 0.04), -b.hd + ns.d / 2, ns.w / 2, ns.d / 2); if (K.free(q, m, {})) K.add(m, "nightstand", q, { opt: 5, v: v }); }); }
    K.wall(m, m.n > 230 ? "wardrobe_sliding" : "wardrobe", { opt: 1, v: v, front: 0.62, score: function (at, f) { return -Math.min(at - 0, f.l - at) * 0.8; } }) || K.wall(m, "wardrobe", { opt: 1, v: v, front: 0.5 });
    if (kids) { if (m.n > 190 && want[0] !== "bunk") K.wall(m, "bed_single", { opt: 3, v: v, front: 0.4, score: function (at, f) { return -Math.min(at, f.l - at); } }); }
    if (kids || m.n > 260) { var k = K.wall(m, "study_desk", { opt: 2, v: v, front: 0.75, score: function (at, f) { return f.wins.some(function (q) { return Math.abs(q.s - at) < 0.6; }) ? 1.5 : 0; } }), cs = size("office_chair"); if (k) { var ch = side(k, 0, k.hd + cs.d / 2 - 0.14, cs.w / 2, cs.d / 2, 2); k.low = true; if (K.free(ch, m, { over: 1 })) K.add(m, "office_chair", ch, { mid: 1, opt: 6, v: v }); k.low = false; } if (kids && m.n > 170) K.wall(m, "bookshelf", { opt: 4, v: v, front: 0.5 }); }
    if (!kids) K.wall(m, "dresser_mirror", { opt: 2, v: v, front: 0.65, score: function (at, f) { return -Math.min(at, f.l - at) * 0.4; } }); if (m.n > 330 && !kids) K.wall(m, "tv_unit", { opt: 5, v: v, score: function (at, f, r) { return r.nx * b.nx + r.ny * b.ny < -0.9 ? 2 - Math.abs((r.x - b.x) * b.ny - (r.y - b.y) * b.nx) : null; } });
    var rg = size("rug"), rr = side(b, 0, b.hd * 0.55, rg.w / 2, rg.d / 2); if (big && K.free(rr, m, { over: 1, low: 1 }) === false) rr = side(b, 0, b.hd * 0.3, rg.w / 2, rg.d / 2); if (big && m.faces.every(function (f) { return f.y0 || !pierced(rr, f); })) K.add(m, "rug", rr, { mid: 1, ghost: 1, v: v });
    if (big) art(K, m, b, v); return true;
  }
  function kitchenette(G, K, m, R, full) {        // a run of one-metre units with the sink and the hob
    var d = size("kitchen_sink").d, best = null, v = R() * 6 | 0; function run(n) { m.faces.forEach(function (f) { if (f.y0 || f.l < n) return; var st = Math.max(1, Math.ceil((f.l - n) / 0.25)); for (var i = 0; i <= st; i++) { var at = n / 2 + (f.l - n) * i / st, r = R4(f.ax + f.ux * at + f.nx * (d / 2 + 0.015), f.ay + f.uy * at + f.ny * (d / 2 + 0.015), f.nx, f.ny, n / 2, d / 2); if (K.depth(m, f.ax + f.ux * at, f.ay + f.uy * at, f.nx, f.ny) < d + 0.72 || !K.free(r, m, {}) || f.wins.some(function (z) { return z.y0 < 0.86 && Math.abs(z.s - at) < (z.w + n) / 2; })) continue; var sc = n * 2.2 + (f.wins.length ? 1.2 : 0) - Math.min(at - n / 2, f.l - at - n / 2) + R() * 0.8 + Math.min(2, nearDoor(m, r)) * 0.5; if (!best || sc > best.sc) { r.f0 = f; best = { sc: sc, r: r, n: n, f: f, at: at }; } } }); }
    for (var n = full ? 4 : 2; n >= 2 && !best; n--) run(n); var pair = null; if (!best) { run(1); if (!best) return false; pair = best; best = null; }
    function unit(name, r, i, n0, o) { var q = side(r, (i - (n0 - 1) / 2), 0, 0.5, d / 2); q.gap = 0.005; var f = r.f0; return K.add(m, name, q, { v: v, edge: !!f && f.wins.some(function (z) { return Math.abs((q.x - f.ax) * f.ux + (q.y - f.ay) * f.uy - z.s) < z.w / 2 + 0.5; }) }); }      // (under a window: no tiles standing up behind it)
    if (pair) { unit("kitchen_sink", pair.r, 0, 1); run(1); if (!best) return false; unit("kitchen_hob", best.r, 0, 1); } else {
      var names = { 2: ["kitchen_sink", "kitchen_hob"], 3: ["kitchen_sink", "kitchen_counter", "kitchen_hob"], 4: ["kitchen_counter", "kitchen_sink", "kitchen_counter", "kitchen_hob"] }[best.n], w = best.f.wins[0], sa = 0; if (R() < 0.5 || w) { var rev = names.slice().reverse(), at = function (L) { return best.at + (best.r.f ? 0 : 0) + (L.indexOf("kitchen_sink") - (best.n - 1) / 2) * SG; }, SG = best.f.ux * -best.r.ny + best.f.uy * best.r.nx > 0 ? 1 : -1; if (!w || Math.abs(at(rev) - w.s) < Math.abs(at(names) - w.s)) names = rev; sa = SG; }
      names.forEach(function (nm, i) { unit(nm, best.r, i, best.n); }); var SGN = sa || (best.f.ux * -best.r.ny + best.f.uy * best.r.nx > 0 ? 1 : -1);
      names.forEach(function (nm, i) { var u = i - (best.n - 1) / 2, s = best.at + u * SGN, q = side(best.r, u, 0, 0.5, d / 2); if (best.f.wins.some(function (z) { return Math.abs(z.s - s) < z.w / 2 + 0.5; })) return; if (nm === "kitchen_hob" && full) K.add(m, "chimney_hood", q, { ghost: 1, v: v }); else if (!K.clash(R4(q.x - q.nx * 0.14, q.y - q.ny * 0.14, q.nx, q.ny, 0.48, 0.15), m, 1.5, 2.2)) K.add(m, "kitchen_wall_cab", q, { ghost: 1, v: v }); });
    }
    if (full) { K.wall(m, "fridge", { opt: 1, v: v, front: 0.5 }); K.wall(m, "water_filter", { h: 1.4, ghost: 1, hang: 1, v: v, jit: 0.2 }); K.wall(m, "gas_cylinder", { opt: 6, v: v }); if (m.n > 150) K.wall(m, "washing_machine", { opt: 3, v: v, front: 0.45 }); if (m.n > 190) { if (!K.wall(m, "kitchen_counter", { opt: 2, v: v, front: 0.7 })) K.wall(m, "bookshelf", { opt: 4, v: v }); } } else K.wall(m, "gas_cylinder", { opt: 6, v: v });
    return true;
  }
  // small rooms: every pair of places for the wc and the basin, until one lets you in and reach both
  function bathroom(G, K, m, R, tiny) {
    var wn = tiny && R() < 0.7 ? "wc_indian" : "wc_western", W = [], B = [], v = R() * 6 | 0, dr = m.doors[0], pt = []; function spots(name, L, d0) { var s = size(name); m.faces.forEach(function (f) { if (f.y0 || f.l < s.w + 0.02) return; var n = Math.max(1, Math.ceil((f.l - s.w) / 0.2)); for (var i = 0; i <= n; i++) { var at = s.w / 2 + (f.l - s.w) * i / n, r = R4(f.ax + f.ux * at + f.nx * (s.d / 2 + 0.01), f.ay + f.uy * at + f.ny * (s.d / 2 + 0.01), f.nx, f.ny, s.w / 2, s.d / 2); if (!K.free(r, m, { low: 1 })) continue; var dd = Math.hypot(r.x - dr.x, r.y - dr.y); if (dd < d0) continue; L.push([r, dd * (name === "washbasin" ? -0.2 : 1) - (name === "washbasin" && f.wins.some(function (q) { return Math.abs(q.s - at) < (q.w + s.w) / 2; }) ? 4 : 0) + R() * 0.4]); } }); L.sort(function (a, b) { return b[1] - a[1]; }); }
    spots(wn, W, 0.6); if (!W.length) { wn = "wc_indian"; spots(wn, W, 0.5); } spots("washbasin", B, 0.45); var q = m.r, x, y, st = 0.1;
    for (x = q.x0 - 0.4; x <= q.x1 + 0.4; x += st) for (y = q.y0 - 0.4; y <= q.y1 + 0.4; y += st) pt.push([x, y, 0]); var nx = Math.floor((q.x1 - q.x0 + 0.8) / st + 1e-6) + 1, ny = pt.length / nx; ny = Math.round(ny); if (nx * ny !== pt.length) { ny = 0; for (var i0 = 0; i0 < pt.length && pt[i0][0] === pt[0][0]; i0++) ny++; nx = pt.length / ny; }
    pt.forEach(function (p) { p[2] = 1; if (roomAt(G, p[0], p[1]) !== m.id && Math.hypot(p[0] - dr.x, p[1] - dr.y) > 0.3) { p[2] = 0; return; } for (var i = 0; i < m.faces.length; i++) { var f = m.faces[i]; if (!f.y0 && segD2(f.ax, f.ay, f.bx, f.by, p[0], p[1]) < 0.1225 + 0.002) { p[2] = 0; return; } } });
    var ws = size(wn).solid, bs = size("washbasin").solid; function gap(r, p) { var a = Math.max(0, Math.abs(-(p[0] - r.x) * r.ny + (p[1] - r.y) * r.nx) - r.hw), b = Math.max(0, Math.abs((p[0] - r.x) * r.nx + (p[1] - r.y) * r.ny) - r.hd); return a * a + b * b; }
    function tryPair(w, b) {
      var ok = pt.map(function (p) { return p[2] && (!ws || gap(w, p) > 0.13) && (!bs || gap(b, p) > 0.13) ? 1 : 0; }), s = -1, sd = 0.75; pt.forEach(function (p, i) { if (ok[i]) { var d = Math.hypot(p[0] - dr.x - m.dn[0] * 0.3, p[1] - dr.y - m.dn[1] * 0.3); if (d < sd) { sd = d; s = i; } } }); if (s < 0) return false; var L = [s], a = 0, gw = false, gb = false, fw = [w.x + w.nx * w.hd, w.y + w.ny * w.hd], fb = [b.x + b.nx * b.hd, b.y + b.ny * b.hd]; ok[s] = 2;
      while (a < L.length) { var i = L[a++], p = pt[i]; if (Math.hypot(p[0] - fw[0], p[1] - fw[1]) < 0.75) gw = true; if (Math.hypot(p[0] - fb[0], p[1] - fb[1]) < 0.7) gb = true; if (gw && gb && a > 3) return true; if (i % ny && ok[i - 1] === 1) { ok[i - 1] = 2; L.push(i - 1); } if (i % ny < ny - 1 && ok[i + 1] === 1) { ok[i + 1] = 2; L.push(i + 1); } if (ok[i - ny] === 1) { ok[i - ny] = 2; L.push(i - ny); } if (ok[i + ny] === 1) { ok[i + ny] = 2; L.push(i + ny); } } return false;
    }
    var tries = 0, done = null; for (var i = 0; i < W.length && !done && tries < 220; i += W.length > 24 ? 2 : 1) for (var j = 0; j < B.length; j++) { if (meet(W[i][0], B[j][0], 0.03)) continue; if (++tries > 220) break; if (tryPair(W[i][0], B[j][0])) { done = [W[i][0], B[j][0]]; break; } } if (!done) return false;
    K.add(m, wn, done[0], { v: v }); K.add(m, "washbasin", done[1], { v: v }); var far = function (at, f, r) { return Math.min(3, nearDoor(m, r)) - Math.min(at, f.l - at) * 0.5; }, sh = null, rest = [0.6, 2.2];
    [[0.9, 0.9], [0.9, 0.55], [0.9, 0.3], [0.6, 0.3], [0.45, 0.3]].some(function (z, i) { return (sh = i ? K.wall(m, "shower", { v: v * 2, w: z[0], d: z[1], hang: 1, span: i > 1 ? [0.9, 2.2] : rest, under: 1, score: far }) : K.wall(m, "shower", { v: v * 2, low: 1, over: 1, under: 1, sill: 0.4, score: far })); });      // (the wall it hangs on is what counts: the whole floor is wet)
    if (!sh) return false;
    m.shower = sh; if (sh) { var g = side(sh, sh.hw * 0.3, sh.hd * 0.2, 0.18, 0.18); if (!m.set.some(function (e) { return e !== sh && meet(e, g, 0); }) && m.faces.every(function (f) { return !pierced(g, f); })) K.add(m, "bucket_mug", g, { mid: 1, ghost: 1, v: v }); }
    K.wall(m, "geyser", { h: 2.2, ghost: 1, hang: 1, v: v }); K.wall(m, "towel_rail", { h: 1.3, ghost: 1, hang: 1, v: v }); K.wall(m, "exhaust_fan", { h: 2.4, ghost: 1, hang: 1, v: v, score: function (at, f) { return f.kind === "out" ? 2 : 0; } }); return true;
  }
  function hall(G, K, m, R, F) {
    var v = R() * 6 | 0, n = m.n, solo = F.bhk <= 0 && !F.house, sofa = null, dp; if (F.studio) { if (!kitchenette(G, K, m, R, false)) return false; }
    if (solo || F.house && F.one && F.bhk <= 0) { var b = K.wall(m, n > 170 ? "bed_double" : "bed_single", { opt: 0, v: v, score: function (at, f, r) { return -Math.min(at, f.l - at) + Math.min(3, nearDoor(m, r)) * 1.5; } }) || K.wall(m, "bed_single", { v: v, score: function (at, f, r) { return -Math.min(at, f.l - at) + Math.min(3, nearDoor(m, r)); } }) || K.wall(m, "cot_charpai", { v: v }); if (!b && F.bhk <= 0 && !F.tiny) return false; if (b) b.it.opt = F.tiny ? 9 : 1; }
    var kinds = n > 330 ? ["sofa3", "sofa2"] : n > 130 ? ["sofa3", "sofa2", "armchair"] : ["sofa2", "armchair"]; if (solo && n < 200) kinds = n > 130 ? ["sofa2", "armchair"] : [];
    kinds.some(function (k) { sofa = K.wall(m, k, { opt: 1, v: v, score: function (at, f, r) { dp = K.depth(m, r.x, r.y, f.nx, f.ny); if (dp < 1.6) return null; return Math.min(4.2, dp) - Math.max(0, dp - 4.5) * 0.7 + Math.min(2.5, nearDoor(m, r)) * 0.8 - Math.min(at, f.l - at) * 0.3 + (f.wins.length ? 0.4 : 0); }, front: 0.7 }); return sofa; });
    if (sofa) {
      dp = K.depth(m, sofa.x, sofa.y, sofa.nx, sofa.ny); K.wall(m, "tv_unit", { opt: 2, v: v, jit: 0.1, score: function (at, f, r) { if (r.nx * sofa.nx + r.ny * sofa.ny > -0.9) return null; var u = Math.abs((r.x - sofa.x) * sofa.ny - (r.y - sofa.y) * sofa.nx), o = (r.x - sofa.x) * sofa.nx + (r.y - sofa.y) * sofa.ny; return u > 1.3 || o < 1.2 ? null : 3 - u; } }) || K.wall(m, "tv_unit", { opt: 2, v: v, front: 0.4 });
      var c = size("coffee_table"), q = side(sofa, 0, sofa.hd + 0.38 + c.d / 2, c.w / 2, c.d / 2); if (dp > 2.6 && K.free(q, m, {})) K.add(m, "coffee_table", q, { mid: 1, opt: 5, v: v }); var g = size("rug"), rq = side(sofa, 0, sofa.hd + 0.15 + g.d / 2, g.w / 2, g.d / 2); if (dp > 2.6 && m.faces.every(function (f) { return f.y0 || !pierced(rq, f); }) && K.free(rq, m, { over: 1 })) { K.add(m, "rug", rq, { mid: 1, ghost: 1, v: v }); }
      if (n > 260) { var a = size("armchair"); [1, 3].forEach(function (t) { var sg = t === 1 ? 1 : -1, e = side(sofa, sg * (sofa.hw + a.d / 2 + 0.25), sofa.hd + a.w / 2 + 0.1, a.w / 2, a.d / 2, t === 1 ? 3 : 1); if (K.free(e, m, {}) && K.depth(m, e.x, e.y, -e.nx, -e.ny) > a.d / 2 + 0.05) K.add(m, "armchair", e, { mid: !size("armchair").wall, opt: 4, v: v }); }); }
      art(K, m, sofa, v + 1);
    }
    if (n > 150 && !(solo && n < 230)) dining(G, K, m, R, n > 420 && F.bhk > 2 ? "dining6" : "dining4", v);
    var dr = m.doors.filter(function (d) { return d.type === "main"; })[0] || m.doors[0]; if (dr) K.wall(m, "shoe_rack", { opt: 6, v: v, front: 0.4, score: function (at, f, r) { return -Math.hypot(r.x - dr.x, r.y - dr.y); } });
    if (n > 110) K.wall(m, "pooja", { opt: 5, v: v, front: 0.45, score: function (at, f, r) { return nearDoor(m, r) * 0.5 - Math.min(at, f.l - at); } }); if (n > 240) K.wall(m, "bookshelf", { opt: 6, v: v, front: 0.45 }); if (n > 180) { K.wall(m, "plant", { opt: 7, v: v, score: function (at, f) { return -Math.min(at, f.l - at) * 2; } }); }
    // a big hall: a second sitting place, and things along the walls, spread out
    if (n > 420) { var more = n > 900 ? ["sofa2", "bookshelf", "armchair", "plant", "study_desk", "armchair", "plant", "bookshelf", "sofa2", "plant"] : n > 620 ? ["sofa2", "plant", "armchair", "bookshelf"] : ["armchair", "plant"]; more.forEach(function (nm, i) { K.wall(m, nm, { opt: 8, v: v + i, front: 0.6, score: function (at, f, r) { var d = 6; m.set.forEach(function (e) { d = Math.min(d, Math.hypot(e.x - r.x, e.y - r.y)); }); return d + Math.min(2, nearDoor(m, r)); } }); }); }
    K.wall(m, "clock", { h: 2, ghost: 1, hang: 1, v: v, w: 0.4, score: function (at, f) { return f.l * 0.3; } }); return true;
  }
  function dining(G, K, m, R, name, v) {
    var s = size(name), whole = s.d >= 1.25, best = null, c = size("dining_chair"), q = m.r, x, y, t, need = whole ? 0 : c.d - 0.15; for (x = q.x0 + 0.4; x < q.x1; x += 0.25) for (y = q.y0 + 0.4; y < q.y1; y += 0.25) for (t = 0; t < 2; t++) {
      var r = R4(x, y, t ? 1 : 0, t ? 0 : 1, s.w / 2, s.d / 2 + need), nd = nearDoor(m, r); if (nd < 1.3) continue; var wd = 9; m.faces.forEach(function (f) { if (!f.y0) wd = Math.min(wd, Math.sqrt(segD2(f.ax, f.ay, f.bx, f.by, x, y))); }); var sc = -wd + Math.min(2.5, nd) * 0.4 + R() * 0.3; if (best && sc <= best.sc || !K.free(r, m, {})) continue; var ring = R4(x, y, r.nx, r.ny, r.hw + 0.3, r.hd + 0.3); if (m.set.filter(function (e) { return !e.low && meet(ring, e, 0); }).length > 1) sc -= 1; if (!best || sc > best.sc) best = { sc: sc, r: r }; }
    if (!best) return; var b = R4(best.r.x, best.r.y, best.r.nx, best.r.ny, s.w / 2, s.d / 2); K.add(m, name, b, { mid: 1, opt: 3, v: v }); if (whole) return; var n = s.w > 1.4 ? 3 : 2; b.gap = -0.3; [-1, 1].forEach(function (g) { for (var i = 0; i < n; i++) { var u = (i - (n - 1) / 2) * (s.w - 0.1) / n, e = side(b, u, g * (s.d / 2 + c.d / 2 - 0.15), c.w / 2 - 0.01, c.d / 2, g > 0 ? 2 : 0); if (K.free(e, m, {})) K.add(m, "dining_chair", e, { mid: 1, opt: 4, v: v }); } }); b.gap = 0;
  }
  function study(G, K, m, R) {
    var v = R() * 6 | 0, k = K.wall(m, "study_desk", { opt: 1, v: v, front: 0.75, score: function (at, f) { return f.wins.some(function (q) { return Math.abs(q.s - at) < 0.6; }) ? 1.5 : 0; } }), cs = size("office_chair"); if (k) { var ch = side(k, 0, k.hd + cs.d / 2 - 0.14, cs.w / 2, cs.d / 2, 2); k.low = true; if (K.free(ch, m, { over: 1 })) K.add(m, "office_chair", ch, { mid: 1, opt: 6, v: v }); k.low = false; }
    K.wall(m, "bookshelf", { opt: 3, v: v, front: 0.5 }); if (m.n > 130) K.wall(m, "cot_charpai", { opt: 4, v: v, front: 0.4 }) || K.wall(m, "armchair", { opt: 5, v: v, front: 0.4 }); if (m.n > 170) K.wall(m, "bookshelf", { opt: 5, v: v + 1, front: 0.5 }); if (m.n > 210) K.wall(m, "armchair", { opt: 6, v: v, front: 0.5 }); if (m.n > 150) K.wall(m, "plant", { opt: 7, v: v }); return true;
  }
  function landing(G, K, m, R) { var v = R() * 6 | 0; if (m.n > 150) { K.wall(m, "sofa2", { opt: 2, v: v, front: 0.6 }) || K.wall(m, "armchair", { opt: 2, v: v, front: 0.5 }); K.wall(m, "bookshelf", { opt: 4, v: v, front: 0.45 }); } K.wall(m, "shoe_rack", { opt: 6, v: v, front: 0.4 }); if (m.n > 80) K.wall(m, "plant", { opt: 7, v: v }); return true; }
  function store(G, K, m, R) {                    // shelves, trunks' worth of cupboards, the washing machine
    var v = R() * 6 | 0; K.wall(m, "bookshelf", { opt: 2, v: v, front: 0.45 }); K.wall(m, "washing_machine", { opt: 3, v: v, front: 0.45 }); if (m.n > 60) K.wall(m, "wardrobe", { opt: 4, v: v, front: 0.45 }); K.wall(m, "gas_cylinder", { opt: 6, v: v }); if (m.n > 90) K.wall(m, "bookshelf", { opt: 5, v: v + 1, front: 0.45 }); return true;
  }
  function pooja(G, K, m, R) {
    var v = R() * 6 | 0, r = K.wall(m, "pooja", { opt: 1, v: v, front: 0.5, score: function (at, f, r) { return nearDoor(m, r) - Math.abs(at - f.l / 2) * 0.8; } }); if (m.n > 50) K.wall(m, "plant", { opt: 5, v: v }); if (r && m.n > 60) K.wall(m, "shoe_rack", { opt: 6, v: v, front: 0.4 }); return true;
  }
  function dressing(G, K, m, R) {
    var v = R() * 6 | 0; K.wall(m, "wardrobe_sliding", { opt: 1, v: v, front: 0.55 }) || K.wall(m, "wardrobe", { opt: 1, v: v, front: 0.5 }); K.wall(m, "dresser_mirror", { opt: 2, v: v, front: 0.55 }); if (m.n > 70) K.wall(m, "wardrobe", { opt: 3, v: v, front: 0.5 }); return true;
  }
  // first of all, the curtains: what else hangs on the wall keeps clear of them
  function drapes(G, K, m, R) {
    if (!/^(bed|hall|landing|study)$/.test(m.t)) return; var v = R() * 6 | 0; m.faces.forEach(function (f) { f.wins.forEach(function (w, i) {
      if (w.shut || w.well) return; var room = Math.min(w.s, f.l - w.s) - 0.03; f.wins.forEach(function (q, j) { if (j !== i) room = Math.min(room, Math.abs(q.s - w.s) / 2 - 0.02 + (w.w - q.w) / 4); }); var ww = Math.min(w.w + 0.06, room / 0.985 * 1.3), hw = ww / 1.3 * 0.985, up = clamp(w.y1 + 0.12 - 2.36, 0, 0.5); if (ww < w.w * 0.62) return; var cr = R4(f.ax + f.ux * w.s + f.nx * 0.1, f.ay + f.uy * w.s + f.ny * 0.1, f.nx, f.ny, hw, 0.1); if (m.leaf.some(function (l) { return meet(cr, l, 0); })) return;      // (a door swings there)
     
      K.add(m, "curtain_window", cr, { h: up, ghost: 1, v: v, ww: ww, span: [up, 2.46 + up] });
    }); });
  }
  // lights, fans, cool air: nothing you can bump into
  function finish(G, K, m, R) {
    var r = m.r, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, a = Math.max(r.x1 - r.x0, r.y1 - r.y0), b = Math.min(r.x1 - r.x0, r.y1 - r.y0), H = G.o.H, two = m.t !== "bath" && a > 5.4 && a > b * 1.35, P = two ? [-0.25, 0.25].map(function (k) { return r.x1 - r.x0 > r.y1 - r.y0 ? [cx + k * a, cy] : [cx, cy + k * a]; }) : [[cx, cy]], v = R() * 6 | 0; m.lights = P;
    if ((m.t === "bed" || m.t === "hall" || m.t === "study") && b > 1.9) P.forEach(function (p) { K.add(m, "ceiling_fan", R4(p[0], p[1], 0, 1, 0.3, 0.3), { mid: 1, h: H, ghost: 1, v: v }); });
    if (m.t !== "landing" && m.t !== "bath" && b > 1.5) K.wall(m, "tube_light", { h: 2.45, ghost: 1, hang: 1, v: v, score: function (at, f) { return -Math.abs(at - f.l / 2) * 0.3 + f.l * 0.1; } });
    if ((m.t === "bed" && (F0(m) || R() < 0.4)) || m.t === "hall" && m.n > 330) K.wall(m, "wall_ac", { h: 2.52, ghost: 1, hang: 1, v: v, score: function (at, f) { return (f.kind === "out" ? 1 : 0) - Math.abs(at - f.l / 2) * 0.2; } });
  }
  function F0(m) { return m.n > 150; }

  /* ================= can you walk it? ================= */
  // a 0.7 m wide walker from the start: which rooms, fixtures and corners can't be reached. solids: rectangles
  function walk(G, F, starts, g) {
    var b = F.box, x0 = G.u0 + (b[0] - 1) * Q, y0 = G.v0 + (b[1] - 1) * Q, nx = Math.ceil((b[2] - b[0] + 3) * Q / g), ny = Math.ceil((b[3] - b[1] + 3) * Q / g), S = new Uint8Array(nx * ny); function hit(ax, ay, bx, by, r) { var i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - r - x0) / g)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + r - x0) / g)), j0 = Math.max(0, Math.ceil((Math.min(ay, by) - r - y0) / g)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by) + r - y0) / g)), rr = r * r - 1e-6; for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) if (!S[j * nx + i] && segD2(ax, ay, bx, by, x0 + i * g, y0 + j * g) < rr) S[j * nx + i] = 1; }
    var WD = F.wide || WIDE; if (F.base && F.base.length === S.length) S.set(F.base); else { F.all.forEach(function (s) { hit(s[0], s[1], s[2], s[3], WD + T); }); F.ringSegs.forEach(function (s) { hit(s[0], s[1], s[2], s[3], WD + RT); }); F.base = S.slice(); }
    F.items.forEach(function (it) { if (!it.solid || it.off) return; solidOf(it.r).forEach(function (s) { hit(s[0], s[1], s[2], s[3], WD + s[4]); }); var r = it.r, m = Math.max(r.hw, r.hd) + 0.1; for (var j = Math.max(0, Math.floor((r.y - m - y0) / g)); j < ny && y0 + j * g < r.y + m; j++) for (var i = Math.max(0, Math.floor((r.x - m - x0) / g)); i < nx && x0 + i * g < r.x + m; i++) { var dx = x0 + i * g - r.x, dy = y0 + j * g - r.y; if (Math.abs(dx * r.nx + dy * r.ny) < r.hd && Math.abs(-dx * r.ny + dy * r.nx) < r.hw) S[j * nx + i] = 1; } });
    spend(nx * ny); var L = [], a = 0; starts.forEach(function (p) { var bi = -1, bd = 0.09; for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { var u = Math.round((p[0] - x0) / g) + i, w = Math.round((p[1] - y0) / g) + j; if (u < 0 || w < 0 || u >= nx || w >= ny || S[w * nx + u] === 1) continue; var d = Math.pow(x0 + u * g - p[0], 2) + Math.pow(y0 + w * g - p[1], 2); if (d < bd) { bd = d; bi = w * nx + u; } } if (bi >= 0 && !S[bi]) { S[bi] = 2; L.push(bi); } });
    while (a < L.length) { var c = L[a++], i = c % nx; if (i && !S[c - 1]) { S[c - 1] = 2; L.push(c - 1); } if (i < nx - 1 && !S[c + 1]) { S[c + 1] = 2; L.push(c + 1); } if (c >= nx && !S[c - nx]) { S[c - nx] = 2; L.push(c - nx); } if (c + nx < S.length && !S[c + nx]) { S[c + nx] = 2; L.push(c + nx); } }
    var bad = {}, seen = {}, lost = {}; for (var j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var k = S[j * nx + i]; if (k === 1) continue; var ce = G.at(x0 + i * g, y0 + j * g); if (ce < 0 || G.fl[ce] !== F.f || G.inn[ce] !== 1) continue; if (k === 2) seen[G.lab[ce]] = (seen[G.lab[ce]] || 0) + 1; else lost[G.lab[ce]] = (lost[G.lab[ce]] || 0) + 1; }
    F.rooms.forEach(function (m) { if ((seen[m.id] || 0) < 6) { bad[m.id] = "no way in"; var up = F.rooms[m.of || 0]; if (m !== up && !bad[up.id]) bad[up.id] = "in the way"; } else if ((lost[m.id] || 0) * g * g > (F.items.length ? 2.2 : 0.5)) bad[m.id] = "a corner shut off"; });
    F.items.forEach(function (it) { if (it.off || !USE[it.name] || bad[it.room]) return; var r = it.r, fx = r.x + r.nx * r.hd, fy = r.y + r.ny * r.hd, ok = false, big = it.name.indexOf("bed") === 0 || it.name === "bunk" || it.name === "cot_charpai"; for (var j = -9; j <= 9 && !ok; j++) for (var i = -9; i <= 9 && !ok; i++) { var u = Math.round((fx - x0) / g) + i, w = Math.round((fy - y0) / g) + j; if (u >= 0 && w >= 0 && u < nx && w < ny && S[w * nx + u] === 2 && Math.hypot(x0 + u * g - fx, y0 + w * g - fy) < (big ? 1.5 : 0.78) && G.lab[G.at(x0 + u * g, y0 + w * g)] === it.room) ok = true; } if (!ok) bad[it.room] = "can't reach the " + it.name; });
    return { S: S, nx: nx, ny: ny, bad: bad, n: Object.keys(bad).length, near: function (c, r, v) { var i0 = Math.round((cu(G, c) - x0) / g), j0 = Math.round((cv(G, c) - y0) / g), m = Math.ceil(r / g); for (var j = -m; j <= m; j++) for (var i = -m; i <= m; i++) if (i * i + j * j <= m * m && S[(j0 + j) * nx + i0 + i] === v) return true; return false; }, at: function (p) { for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { var u = Math.round((p[0] - x0) / g) + i, w = Math.round((p[1] - y0) / g) + j; if (u >= 0 && w >= 0 && u < nx && w < ny && S[w * nx + u] === 2 && Math.hypot(x0 + u * g - p[0], y0 + w * g - p[1]) < 0.17) return true; } return false; } };
  }
  var USE = { wc_western: 1, wc_indian: 1, washbasin: 1, kitchen_sink: 1, kitchen_hob: 1, bed_double: 1, bed_single: 1, bunk: 1, cot_charpai: 1 };
  // what a piece of furniture is to someone walking: capsules [ax, ay, bx, by, radius] in its rectangle
  function solidOf(r) { var t = Math.min(0.06, r.hw * 0.4, r.hd * 0.4), w = r.hw - t, d = r.hd - t, tx = -r.ny, ty = r.nx, p = function (u, v) { return [r.x + tx * u + r.nx * v, r.y + ty * u + r.ny * v]; }, a = p(-w, -d), b = p(w, -d), c = p(w, d), e = p(-w, d); return [[a[0], a[1], b[0], b[1], t], [b[0], b[1], c[0], c[1], t], [c[0], c[1], e[0], e[1], t], [e[0], e[1], a[0], a[1], t]]; }

  /* ================= light wells ================= */
  // in the middle of a deep building, where no window is near: an open shaft of two or three metres that kitchens, baths and back rooms look into
  function wells(o) {
    var G = storey(o), n = 0, c, W = waysIn(G), out = [], lit0; for (c = 0; c < G.n; c++) if (G.inn[c] === 1) n++; if (n < 220 * 16 || !W.length) return o; G.o.doors = o.doors || []; lit0 = glass(G); var src = all(G, function (e) { return lit0[e] === 1; }), way = all(G, function (e) { return W.some(function (w) { return w.cells.indexOf(e) >= 0; }); }), F, i, j;
    // how far every cell is from a wall, the stairs, the lift, the way to them and other wells, in cells
    function room() { var D = new Int16Array(G.n).fill(-1), L = [], a = 0; for (c = 0; c < G.n; c++) if (G.inn[c] !== 1) { D[c] = 0; L.push(c); } way.forEach(function (e) { D[e] = 0; L.push(e); }); while (a < L.length) { var e = L[a++], x = e % G.nx, y = e / G.nx | 0; for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) { if (x + i < 0 || y + j < 0 || x + i >= G.nx || y + j >= G.ny) continue; var f = e + j * G.nx + i; if (D[f] < 0) { D[f] = D[e] + 1; L.push(f); } } } return D; }
    for (var t = 0; t < 14; t++) {
      F = flood(G, src, function (e) { return G.inn[e] === 1; }); var D = room(), best = null; F.L.forEach(function (e) { if (F.D[e] < 23) return; var x = e % G.nx, y = e / G.nx | 0; if ((x + y) % 2) return; [[6, 8], [8, 6], [5, 5]].forEach(function (z) { if (x - z[0] < 1 || y - z[1] < 1 || x + z[0] >= G.nx || y + z[1] >= G.ny) return; var m = Math.min(D[e - z[0] - z[1] * G.nx], D[e + z[0] - z[1] * G.nx], D[e - z[0] + z[1] * G.nx], D[e + z[0] + z[1] * G.nx], D[e - z[0]], D[e + z[0]], D[e - z[1] * G.nx], D[e + z[1] * G.nx], D[e]); if (m < 9) return; var sc = F.D[e] + z[0] * z[1] * 0.25; if (!best || sc > best.sc) best = { sc: sc, x: x, y: y, z: z }; }); });
      if (!best) break; var x0 = best.x - best.z[0], x1 = best.x + best.z[0], y0 = best.y - best.z[1], y1 = best.y + best.z[1], u0 = G.u0 + x0 * Q, u1 = G.u0 + x1 * Q, v0 = G.v0 + y0 * Q, v1 = G.v0 + y1 * Q; out.push([[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(function (q) { return G.W(q[0], q[1]); }));
      for (j = y0; j < y1; j++) for (i = x0; i < x1; i++) G.inn[j * G.nx + i] = 0; for (j = y0 - 1; j <= y1; j++) for (i = x0 - 1; i <= x1; i++) if (G.inn[j * G.nx + i] === 1) src.push(j * G.nx + i);
    }
    return out.length ? Object.assign({}, o, { holes: (o.holes || []).concat(out), wells: out.length, wellRings: out }) : o;
  }

  /* ================= a whole storey ================= */
  var PAINT = { study: [0xe6ddc8, 0xd8ddd4, 0xe9e0d2], store: [0xe9e4d8, 0xe4e4de], dressing: [0xe8dfd0, 0xe4dcea], pooja: [0xf3e2b8, 0xf6e7cf], hall: [0xf2e8d5, 0xf4efe6, 0xe9e3d3, 0xf0e2c6, 0xe6ebe4], landing: [0xf2e8d5, 0xf4efe6, 0xe9e3d3], bed: [0xd9e4ea, 0xe8dfd0, 0xdfe7d8, 0xf0dcd0, 0xe4dcea, 0xf3e9cf, 0xcfdde0], kitchen: [0xf4efe2, 0xf6f1e0, 0xeef0e6], bath: [0xf3f4f2, 0xeef3f4], lobby: [0xece4d2, 0xe6e6de, 0xefe6d0] };
  function doorPatches(G, S) {                    // everywhere the flat's front door could be
    var L = []; for (var k = 0; k < S.cells.length; k++) { var c = S.cells[k]; if (!S.lb[c]) continue; for (var d = 0; d < 4; d++) { if (!(S.lb[c] >> d & 1)) continue; var st = d & 1 ? 1 : S.W, n = 1; while (n < 4 && S.m[c + st * n] && S.lb[c + st * n] >> d & 1) n++; if (n < 4) continue;
      var inw = S.d[(d + 2) % 4], ok = true; for (var a = 0; a < 4 && ok; a++) for (var b = 0; b < 3; b++) if (!S.m[c + st * a + inw * b]) { ok = false; break; } if (!ok) continue;
      var g = S.big(c), i = g % G.nx, j = g / G.nx | 0, o = d & 1, x, y; if (o) { x = G.u0 + (i + 2) * Q; y = G.v0 + (j + (d === 1 ? 1 : 0)) * Q; } else { x = G.u0 + (i + (d === 0 ? 1 : 0)) * Q; y = G.v0 + (j + 2) * Q; } if (edgeD(G, x, y, 1) < 0.46) continue;
      var c1 = c + st * 3 + inw * 3, x0 = Math.min(c % S.W, c1 % S.W), x1 = Math.max(c % S.W, c1 % S.W), y0 = Math.min(c / S.W | 0, c1 / S.W | 0), y1 = Math.max(c / S.W | 0, c1 / S.W | 0); L.push({ x0: x0, x1: x1, y0: y0, y1: y1, c: c + st + inw, x: x, y: y, o: o, nx: -DX[d], ny: -DY[d], w: DOOR, h: 2.1, type: "main" }); } } return L;
  }
  function ladder(A, mode, one) {
    var L = [], b; function add(m, n, tiny, studio, bhk) { L.push({ U: programme(A, n, m), tiny: tiny, studio: studio, bhk: bhk }); }
    if (mode === "up") { for (b = A > 44 ? 3 : A > 24 ? 2 : 1; b; b--) L.push({ U: programme(A, b, "up", true), tiny: false }, { U: programme(A, b, "up", true), tiny: true }); L.push({ U: programme(A, 1, "up", false), tiny: true }); if (A < 14) L.push({ U: [{ t: "bed", w: A }], tiny: true }); else L.push({ U: [{ t: "landing", w: A }], tiny: true, bare: true }); return L; }
    if (mode === "low" && !one) { if (A > 13) { add("low", 1, false, false, 0); add("low", 1, true, false, 0); } add("low", 0, false, true, 0); add("low", 0, true, true, 0); L.push({ U: [{ t: "hall", w: A }], tiny: true, studio: true, bhk: 0, bare: true }); return L; }
    for (b = A > 118 ? 4 : A > 82 ? 3 : A > 52 ? 2 : A > 29 ? 1 : 0; b >= 0; b--) { if (b > 0 || A > 15) add("flat", b, false, false, b); if (b === 1 && A > 24 || b === 0 && A > 12 || b === 2 && A > 45) add("flat", b, true, false, b); } add("flat", -1, false, true, -1); add("flat", -1, true, true, -1); if (one) L.push({ U: [{ t: "hall", w: A }], tiny: true, studio: true, bhk: -1, bare: true }); return L;
  }
  function settle(G, F, S, B, step, R) {          // rooms → walls → furniture → walk
    var o = G.o, base = F.r0 === undefined ? (F.r0 = G.rooms.length) : F.r0, k; G.rooms.length = base; F.rooms = []; F.studio = step.studio; F.tiny = step.tiny; F.bhk = B.types.filter(function (t) { return t.t === "bed"; }).length || (step.bhk === undefined ? 0 : Math.min(0, step.bhk)); F.base = null; F.wc = null;
    B.types.forEach(function (t, i) { var r = inner1(S, B, i), m = { id: base + i, fl: F.f, t: t.t, n: 0, of: t.of, r: { x0: G.u0 + (S.i0 + r.i) * Q, y0: G.v0 + (S.j0 + r.j) * Q, x1: G.u0 + (S.i0 + r.i + r.w) * Q, y1: G.v0 + (S.j0 + r.j + r.h) * Q }, zones: [], faces: [], doors: [], set: [], leaf: [], dn: [0, 0] }; F.rooms.push(m); G.rooms.push(m); });
    for (k = 0; k < S.cells.length; k++) { var s = S.cells[k]; G.lab[S.big(s)] = base + B.lab[s]; F.rooms[B.lab[s]].n++; } S.lab.set(B.lab);
    F.doors = []; if (B.door.type === "main") { F.doors.push(F.main = B.door); link(F.rooms[0], B.door, 1); }
    for (k = 1; k < B.types.length; k++) { var from = B.types[k].of || 0, d = doorIn(G, S, from, k, R, B.types[k].t === "bath" ? "bath" : B.types[k].t === "kitchen" ? "kitchen" : "room", F.doors); if (!d || d.sc < -25) return false; d.to = base + k; F.doors.push(d); link(F.rooms[from], d, -1); link(F.rooms[k], d, 1); }
    function link(m, e, sg) { m.doors.push({ x: e.x, y: e.y, type: e.type }); if (!m.dn[0] && !m.dn[1]) m.dn = [e.nx * sg, e.ny * sg]; m.zones.push(R4(e.x + e.nx * sg * 0.46, e.y + e.ny * sg * 0.46, e.nx, e.ny, 0.52, 0.42)); }
    if (F.house) F.ways.forEach(function (w) { var m = F.rooms[0]; m.zones.push(w.zone); if (w.what === "door") { m.doors.unshift({ x: G.entry.x, y: G.entry.y, type: "main" }); m.dn = [G.entry.nx, G.entry.ny]; } else if (!m.doors.length) { m.doors.push({ x: w.spots[0][0], y: w.spots[0][1], type: "main" }); } });
    // no wall between the foot of the stairs (or the lift) and where you step off
    if (F.house && F.ways.some(function (w) { return w.what !== "door" && w.spots.some(function (p) { var id = G.at(p[0], p[1]); id = id < 0 ? -1 : G.lab[id]; return w.cells.some(function (c) { return G.lab[c] !== id && Math.hypot(cu(G, c) - p[0], cv(G, c) - p[1]) < 0.75; }); }); })) { F.why = "a wall before the stairs"; return false; }
    var X = wallsOf(G, F.f, F.doors, F.box); F.segs = X.segs; F.all = X.every; F.faces = X.faces; X.faces.forEach(function (f) { if (G.rooms[f.room]) G.rooms[f.room].faces.push(f); }); windows(G, F);
    F.doors.forEach(function (d) { hang(G, F, d, d.type === "bath" && F.rooms[d.to - base].n < 58 || d.type === "kitchen" && F.rooms[d.to - base].n < 74); });
    var st = F.house ? [F.ways[0].spots[0]] : [[B.door.x, B.door.y]]; F.items = []; var w = walk(G, F, st, 0.125); if (w.n) { F.why = "bare: " + JSON.stringify(w.bad); if (!F.dead) { var kk, only = true; for (kk in w.bad) if (w.bad[kk] !== "a corner shut off") only = false; if (only) F.dead = all(G, function (c) { return G.fl[c] === F.f && (!w.near(c, 0.62, 2) || w.near(c, 0.09, 0)); }); } return false; }
    var redo = null, K = Furnisher(G, F, R); for (var t = 0; t < (over() ? 3 : 7); t++) {      // (only the rooms that went wrong are done over)
      F.items = K.items = K.items.filter(function (it) { return redo && !redo[it.room]; }); if (redo) F.items.forEach(function (it) { it.off = false; }); var nb = 0, now = redo, ok = F.rooms.every(function (m) { if (m.t === "bed") nb++; if (now && !now[m.id]) return true; m.set = []; redo = redo || {}; redo[m.id] = 1; drapes(G, K, m, R); var fine = EXTRA[m.t] ? EXTRA[m.t](G, K, m, R) : m.t === "bath" ? bathroom(G, K, m, R, F.tiny) : m.t === "kitchen" ? kitchenette(G, K, m, R, true) : m.t === "bed" ? bedroom(G, K, m, nb - 1, R, F.tiny) : m.t === "landing" ? landing(G, K, m, R) : hall(G, K, m, R, F);
        // no room for it all: the door hung the other way, and the room again
        if (!fine && F.doors.some(function (d) { return d.to === m.id; })) for (var h = 0; h < 3 && !fine; h++) { F.doors.forEach(function (d) { if (d.to === m.id) hang(G, F, d, h === 1 ? !d.out : d.out, h !== 1); }); m.set = []; F.items = K.items = K.items.filter(function (it) { return it.room !== m.id; }); drapes(G, K, m, R); fine = EXTRA[m.t] ? true : m.t === "bath" ? bathroom(G, K, m, R, F.tiny) : m.t === "kitchen" ? kitchenette(G, K, m, R, true) : m.t === "bed" ? bedroom(G, K, m, nb - 1, R, F.tiny) : false; } if (!fine) F.short = m.t + " of " + (m.n >> 4) + " m²"; return fine; }); if (F.doors.some(function (d) { return d.type === "main" && d.bad; })) { ok = false; F.short = "hall: its front door can't open"; } F.rooms.forEach(function (m) { if (m.leaf.length) F.items = K.items = K.items.filter(function (it) { if (it.room !== m.id || it.y0 > 2.05 || /^(rug|doormat|ceiling_fan|bucket_mug)$/.test(it.name) || !m.leaf.some(function (l) { return meet(it.r, l, 0); })) return true; if (it.solid && !it.opt && it.name !== "curtain_window") { ok = false; F.short = m.t + " behind its door"; } return false; }); }); if (!ok) { F.why = "no room to furnish a " + F.short; if (t > (over() ? 0 : 2)) return false; redo = null; continue; }
      F.rooms.forEach(function (m) { if (!now || now[m.id]) finish(G, K, m, R); });
      for (var q = 0; q < 26; q++) { w = walk(G, F, st, 0.125); if (F.house && F.ways.some(function (z) { return !reached(z) || !z.spots.every(w.at); })) w.bad[F.rooms[0].id] = "the way through", w.n++; if (!w.n) return true; var gone = null; F.items.forEach(function (it) { if (!it.off && it.solid && it.opt && w.bad[it.room] && (!gone || it.opt > gone.opt)) gone = it; }); if (!gone) { F.why = JSON.stringify(w.bad); redo = w.bad; F.items.forEach(function (it) { if (!it.off && /^(bed|bunk|cot|sofa)/.test(it.name) && w.bad[it.room]) { var m = G.rooms[it.room]; (m.ban = m.ban || []).push([it.r.x, it.r.y]); } }); break; } gone.off = true; if (gone.name === "study_desk" || gone.name.indexOf("dining") === 0) F.items.forEach(function (it) { if (it.room === gone.room && (it.name === "office_chair" && gone.name === "study_desk" || it.name === "dining_chair" && gone.name !== "dining_chair")) it.off = true; }); }
    } return false;
    function reached(z) { return z.spots.every(function (p) { return F.items.every(function (it) { return it.off || !it.solid || rd(it.r, p) > 0.37; }); }); }
  }
  // which side a door is hung on, and where its leaf then stands: open against the nearest wall, out of the way (out: it opens the other way)
  function hang(G, F, d, out, other) {
    F.rooms.forEach(function (m) { m.leaf = m.leaf.filter(function (l) { return l.d !== d; }); }); var best = null, inn = F.rooms.filter(function (m) { return m.id === (d.to === undefined ? F.rooms[0].id : d.to); })[0], outer = F.rooms[inn.of || 0];
    (d.type === "main" ? [-1] : other ? [d.right ? -1 : 1] : [-1, 1]).forEach(function (g) {
      var m = out ? outer : inn, nx = out ? -d.nx : d.nx, ny = out ? -d.ny : d.ny, r = R4(d.x + ny * g * 0.45 + nx * 0.5, d.y - nx * g * 0.45 + ny * 0.5, nx, ny, 0.085, 0.42), sc = R4SC(r); function R4SC(r) { var b = 1.2; m.faces.forEach(function (f) { if (f.y0) return; if (pierced(r, f)) b += 6; var t = (r.x - f.ax) * f.ux + (r.y - f.ay) * f.uy, e = Math.abs((r.x - f.ax) * f.nx + (r.y - f.ay) * f.ny); if (Math.abs(f.nx * nx + f.ny * ny) < 0.3 && t > -0.1 && t < f.l + 0.1) b = Math.min(b, b > 5 ? b : e); }); m.zones.forEach(function (z) { if (Math.hypot(z.x - d.x, z.y - d.y) > 0.6 && meet(r, z, 0)) b += 3; }); m.leaf.forEach(function (l) { if (meet(r, l, 0.02)) b += 3; }); (F.items || []).forEach(function (it) { if (it.room === m.id && it.solid && !it.off && meet(r, it.r, 0.01)) b += 4; }); return b; }
      if (!best || sc < best.sc) best = { sc: sc, r: r, m: m, g: g };
    }); d.out = out; d.bad = best.sc >= 6; d.right = best.g > 0; best.r.d = d; best.m.leaf.push(best.r);
  }
  var EXTRA = { study: study, store: store, pooja: pooja, dressing: dressing };
  function rd(r, p) { var a = Math.max(0, Math.abs(-(p[0] - r.x) * r.ny + (p[1] - r.y) * r.nx) - r.hw), b = Math.max(0, Math.abs((p[0] - r.x) * r.nx + (p[1] - r.y) * r.ny) - r.hd); return Math.hypot(a, b); }
  function inner1(S, B, i) { S.lab.set(B.lab); return inner(S, i); }

  function* steps(o) {                            // another way of sharing the storey out, if some piece of it came to nothing
    var best = null; o.H = o.H || 3.04; work = 0; until = 0; o = wells(o); for (var t = 0; t < 16; t++) { var r = yield* attempt(o, t); if (!r) return null; r.sc = r.lost * 1e6 + r.waste + (r.flats.length ? 0 : 1e5) + (r.flats[0] && r.flats[0].house && o.k <= (o.shop ? 1 : 0) && !r.flats[0].rooms.some(function (m) { return m.t === "bath"; }) ? 5000 : 0); if (!best || r.sc < best.sc) best = r; if (work > WORK * 0.4 || r.sc < 320 + r.G.n * 0.04 || t >= (r.G.n > 16000 ? 1 : r.G.n > 7000 ? 3 : best.sc >= 5000 && best.sc < 6000 ? 15 : 6)) break; } if (!best.flats.length && !best.G.lift) { r = yield* attempt(o, 0, true); if (r && r.flats.length) best = r; } return finishPlan(best.G, best);
  }
  function* attempt(o, salt, whole, salt2) {        // whole: one home of the lot, stairs and all
    var G = storey(o), W = waysIn(G), c, n = 0, seed = (o.seed || 1) * 7 + (o.k ? 131 : 17) + salt * 1009, R = rng(seed), ks = o.shop ? 1 : 0, A = 0; if (!W.length || !W[0].cells.length) return null;
    for (c = 0; c < G.n; c++) if (G.inn[c]) n++; A = n * Q * Q; G.W0 = W; W.forEach(function (w) { var s = G.shaft, l = G.lift, e = G.entry; if (w.what === "door") w.zone = R4(e.x + e.nx * 0.65, e.y + e.ny * 0.65, e.nx, e.ny, 0.6, 0.65); else { var r = w.what === "stairs" ? s : l, p = r.F(0, -0.58); w.zone = R4(p[0], p[1], r.dx, r.dy, r.w / 2, 0.55); } });
    // edges a walker meets that are there anyway
    G.ringSegs = []; G.E.forEach(function (e) { var l = Math.hypot(e[2] - e[0], e[3] - e[1]), E = G.entry, d = E && segD2(e[0], e[1], e[2], e[3], E.x, E.y) < 0.02 ? ((E.x - e[0]) * (e[2] - e[0]) + (E.y - e[1]) * (e[3] - e[1])) / l : -1, ux = (e[2] - e[0]) / l, uy = (e[3] - e[1]) / l; if (d < 0.5 || d > l - 0.5) { G.ringSegs.push(e); return; } if (d > 0.62) G.ringSegs.push([e[0], e[1], e[0] + ux * (d - 0.6), e[1] + uy * (d - 0.6)]); if (l - d > 0.62) G.ringSegs.push([e[0] + ux * (d + 0.6), e[1] + uy * (d + 0.6), e[2], e[3]]); });
    G.core.forEach(function (r) { var h = r.w / 2, a = r.F(-h, 0), b = r.F(h, 0), z = r.F(h, r.l), y = r.F(-h, r.l); G.ringSegs.push([a[0], a[1], y[0], y[1]], [y[0], y[1], z[0], z[1]], [z[0], z[1], b[0], b[1]]); if (r === G.lift) G.ringSegs.push([a[0], a[1], b[0], b[1]]); else if (!o.k) { var m = r.F(0, 0); G.ringSegs.push([m[0], m[1], b[0], b[1]]); } });
    var single = !G.shaft || o.fl === 1, RCH = reach(G, W[0]), free = RCH.length * Q * Q, house = whole || (single ? A <= 190 : free < (G.lift ? 30 : 56)), flats = [], out = { flats: flats, lost: 0, waste: 0, G: G };
    if (house && RCH.length < 80) return null;      // hardly a step beyond the door
    if (house) {
      var must = [], on = new Uint8Array(G.n); G.fl.fill(-1); if (!join(G, W, function (e) { if (!on[e]) { on[e] = 1; must.push(e); } }, salt % 4 > 1 ? 1 : 2, salt % 2)) out.lost += 1; var cells = RCH, pc = pieces(G, cells); if (pc.length > 1) { cells = pc.filter(function (L) { return L.indexOf(W[0].cells[0]) >= 0; })[0]; } all(G, function (e) { return G.inn[e] === 1; }).forEach(function (e) { G.fl[e] = 999; }); cells.forEach(function (e) { G.fl[e] = 1; });
      var S = sub(G, cells, 1), F = { f: 1, house: true, one: single || whole || o.fl - ks === 1, box: bounds(G, 1), ways: W, ringSegs: G.ringSegs }; must = must.filter(function (e) { return G.fl[e] === 1; });
      var w0 = W[0].cells.map(S.small), x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; w0.forEach(function (s) { x0 = Math.min(x0, s % S.W); x1 = Math.max(x1, s % S.W); y0 = Math.min(y0, s / S.W | 0); y1 = Math.max(y1, s / S.W | 0); }); var patch = [{ x0: x0, x1: x1, y0: y0, y1: y1, c: w0[w0.length >> 1], type: "way" }]; F.dc = W[0].cells[w0.length >> 1];
      if (!fit(G, F, S, patch, must.map(S.small), ladder(cells.length * Q * Q, single || whole ? "flat" : o.k > ks ? "up" : "low", F.one), rng(seed + 5))) { out.waste += cells.length; out.why = F.why; } else flats.push(F);
    } else {
      W.forEach(function (w) { w.cells.forEach(function (e) { G.fl[e] = 0; }); }); G.wide = A > 420 ? 3 : A > 200 ? 2.5 : 2; if (!join(G, W, function (e) { G.fl[e] = 0; }, G.wide)) out.lost += 1; G.spine = []; W.forEach(function (w) { G.spine = G.spine.concat(w.cells); }); brush(G, all(G, function (e) { return G.fl[e] === 0; }), 2, function (e) { if (!G.shut[e]) G.fl[e] = 0; }); for (c = 0; c < G.n; c++) if (G.shut[c]) G.fl[c] = 999; var rest = function (e) { return G.inn[e] === 1 && G.fl[e] === -1; }, lob = function () { return all(G, function (e) { return G.fl[e] === 0; }); };
      if (all(G, rest).length * Q * Q > 170) corridors(G, lob, 38, 24); hub(G); yield 0;
      var parts = [], mean = [44, 52, 64, 68, 84, 104, 134, 146][R() * 8 | 0]; pieces(G, all(G, rest)).forEach(function (L) { var a = L.length * Q * Q, t = new Int8Array(G.n); L.forEach(function (e) { t[e] = 1; }); var big = a > 13 ? roomy(G, L, 9).L : []; if (big.length < 160) big = L; if (a > 13 && frontageOf(G, roomy(G, big, 5).L) < 4) {      // the lobby doesn't reach it: a stub of corridor does
          var F1 = clearance(G), deep1 = big.filter(function (e) { return F1[e] >= 0.7; }), fd = flood(G, lob(), function (e) { return G.inn[e] === 1 && G.fl[e] === -1; }).D, d0 = deep1.reduce(function (m, e) { return fd[e] > 0 ? Math.min(m, fd[e]) : m; }, 1e9), on = deep1.filter(function (e) { return fd[e] >= d0 + 7; }), P1 = deep1.length ? walkTo(G, G.spine.filter(function (e) { return F1[e] >= 0.6; }), on.length ? on : deep1, function (e) { return G.inn[e] === 1 ? F1[e] < 0.5 ? 4 : 1 : 0; }, 3) : null; if (P1) { G.spine = G.spine.concat(P1); brush(G, P1, G.wide, function (e) { G.fl[e] = 0; }); hub(G); L = L.filter(function (e) { return G.fl[e] !== 0; }); if (!L.length) return; a = L.length * Q * Q; t.fill(0); L.forEach(function (e) { t[e] = 1; }); } }
        if (a < 8 || frontage(G, L, t, 1) < 4) { if (a > 13) { out.waste += L.length; out.why = "no front on the lobby"; } L.forEach(function (e) { G.fl[e] = 0; }); return; } var N = Math.max(1, Math.round(a / mean)); if (a / N > 185) N++; share(G, L, N, R, parts); }); yield 0;
      function sound(L) { var r = roomy(G, L, 4).L; return r.length > 300 && frontageOf(G, r) >= 4; }
      var left = []; parts = parts.map(function (L) { var r = roomy(G, L, 5), cut = []; for (var z = 0; z < 2 && r.L.length > 99 && r.rest.length > 200 && frontageOf(G, r.L) < 4; z++) { cut = cut.concat(r.L); r = roomy(G, r.rest, 5); } r.rest = r.rest.concat(cut); if (r.L.length < 100 || frontageOf(G, r.L) < 4) { left.push(L); if (L.length > 200) out.waste += L.length; return null; } if (r.rest.length) left.push(r.rest); return r.L; }).filter(Boolean); left.forEach(function (L) { give(G, L); });
      parts.forEach(function (L, i) { L.forEach(function (e) { G.fl[e] = i + 1; }); }); G.quick = parts.length > 14; G.many = parts.length;
      var from = 0; for (var pass = 0; pass < 2; pass++) { if (pass) { if (salt2) break; from = parts.length; prune(G, W, flats, A).forEach(function (L) { parts.push(L); L.forEach(function (e) { G.fl[e] = parts.length; }); }); if (parts.length === from) break; } for (var i = from; i < parts.length; i++) { var P = parts[i], s1 = sub(G, P, i + 1), f1 = { f: i + 1, box: bounds(G, i + 1), ringSegs: G.ringSegs, ways: [] }; if (fit(G, f1, s1, doorPatches(G, s1), [], ladder(P.length * Q * Q, "flat"), rng(seed + 97 * i + 5))) { var two = []; if (P.length > 1240 && P.length * Q * Q > [38, 62, 98, 145, 215][Math.max(0, Math.min(4, f1.bhk))]) share(G, P, 2, R, two); if (two.length !== 2 || !two.every(sound)) { flats.push(f1); yield 1; continue; } } else two = []; { var tw = two; if (!tw.length && P.length > 1000) share(G, P, 2, R, tw); if (!tw.every(sound)) tw = [];      // no home of that size fits, or too few rooms for it: two smaller ones
        if (tw.length !== 2 && P.length > 1200 && !P.near) {      // a long arm the lobby only touches at one end: the end of it is a flat, the rest stays shut
          var dn = doorPatches(G, s1).map(function (d) { return s1.big(d.c); }), near = dn.length ? flood(G, dn, function (e) { return G.fl[e] === i + 1; }).L.slice(0, 1100) : []; if (near.length === 1100) { var nr = roomy(G, near, 5).L, sq = new Uint8Array(G.n); nr.forEach(function (e) { sq[e] = 1; }); P.forEach(function (e) { G.lab[e] = -1; if (!sq[e]) G.fl[e] = 999; }); out.waste += P.length - nr.length; nr.near = true; parts[i] = nr; G.rooms.length = f1.r0 === undefined ? G.rooms.length : f1.r0; i--; continue; }
        }
         if (tw.length === 2) { P.forEach(function (e) { G.fl[e] = -1; G.lab[e] = -1; }); tw.forEach(function (L, q) { var r = roomy(G, L, 4), id = q ? parts.length + 1 : i + 1; if (r.L.length < 100) { give(G, L); return; } if (r.rest.length) give(G, r.rest); r.L.forEach(function (e) { G.fl[e] = id; }); parts[id - 1] = r.L; }); G.rooms.length = f1.r0 === undefined ? G.rooms.length : f1.r0; i--; continue; } out.waste += P.length; out.why = f1.why; give(G, P); G.rooms.length = f1.r0 === undefined ? G.rooms.length : f1.r0; } yield 1; } if (pass) G.lobby0.forEach(function (e) { if (G.fl[e] === 0) G.fl[e] = 999; }); }
      // the lobby itself
      var m = { id: G.rooms.length, fl: 0, t: "lobby", n: 0, faces: [], doors: [], zones: [], set: [], leaf: [], lights: [] }, lc = lob(); G.rooms.push(m); lc.forEach(function (e) { G.lab[e] = m.id; m.n++; }); var X = wallsOf(G, 0, flats.map(function (f) { var d = f.main; return { x: d.x, y: d.y, o: d.o, w: d.w, h: d.h, nx: -d.nx, ny: -d.ny, type: "main" }; })); G.lobby = m; m.faces = X.faces; var LF = { faces: X.faces, segs: [], rooms: [m], f: 0, items: [], box: bounds(G, 0) }; windows(G, LF); G.LF = LF;
      LF.all = X.every.concat(flats.map(function (f) { var d = f.main, x = d.x + d.nx * 0.6, y = d.y + d.ny * 0.6; return [x + d.ny * 0.6, y - d.nx * 0.6, x - d.ny * 0.6, y + d.nx * 0.6]; }));      // (up to the front doors, not round through somebody's flat)
      LF.ringSegs = G.ringSegs; LF.wide = 0.36; var lw = walk(G, LF, [W[0].spots[0]], G.n < 6000 ? 0.0625 : 0.125), stuck = []; W.forEach(function (w) { if (!w.spots.every(function (p) { return lw.at(p); })) stuck.push(w.what); }); flats.forEach(function (f) { if (!lw.at([f.main.x, f.main.y])) stuck.push(f.f); }); if (stuck.length && G.lobby0 && !salt2) return yield* attempt(o, salt, whole, 1); if (stuck.length) { out.lost += stuck.length; out.why = "lobby: no way to " + stuck.join(", "); }
      // what stands about in it, as long as everybody still gets everywhere
      if (!stuck.length) {
        var LK = Furnisher(G, LF, rng(seed + 77)), rv = seed % 6, dz = flats.map(function (f) { return f.main; }); m.doors = dz.map(function (d) { return { x: d.x, y: d.y, type: "main" }; }); W.forEach(function (w) { m.zones.push(w.zone); }); dz.forEach(function (d) { m.zones.push(R4(d.x - d.nx * 0.6, d.y - d.ny * 0.6, d.nx, d.ny, 0.6, 0.6)); });
        LK.wall(m, "meters", { ghost: 1, hang: 1, score: function (at, f, r) { return f.kind === "out" ? null : -Math.hypot(r.x - W[0].spots[0][0], r.y - W[0].spots[0][1]) * 0.3 - (nearDoor(m, r) < 1.2 ? 9 : 0); } }); if (m.n > 200) LK.wall(m, "notice", { ghost: 1, hang: 1, v: rv, score: function (at, f, r) { return f.kind === "out" ? null : -Math.hypot(r.x - W[0].spots[0][0], r.y - W[0].spots[0][1]) * 0.3 - (nearDoor(m, r) < 1.2 ? 9 : 0); } });
        dz.forEach(function (d, i) { if (i > 11) return; if (i % 3 < 2) LK.wall(m, "shoe_rack", { v: rv + i, front: 0.95, score: function (at, f, r) { var e = Math.hypot(r.x - d.x, r.y - d.y); return e > 1.9 ? null : -e; } }); else LK.wall(m, "plant", { v: rv + i, front: 0.95, score: function (at, f, r) { var e = Math.hypot(r.x - d.x, r.y - d.y); return e > 1.7 ? null : -e; } }); });
        for (var go = 0; go < 3; go++) { LF.base = null; LF.wide = 0.385; var l2 = walk(G, LF, [W[0].spots[0]], 0.0625), shut = flats.filter(function (f) { return !l2.at([f.main.x, f.main.y]) || !l2.at([f.main.x - f.main.nx * 0.4, f.main.y - f.main.ny * 0.4]); }).map(function (f) { return f.main; }), all1 = go > 1 || !W.every(function (w) { return w.spots.every(l2.at); }); if (!shut.length && !all1) break; LF.items = LF.items.filter(function (it) { return !(it.solid && (all1 || shut.some(function (d) { return Math.hypot(d.x - it.x, d.y - it.y) < 2.6; }))); }); }
      }
      lc.forEach(function (e) { var x = cu(G, e), y = cv(G, e); if (clearance(G)[e] > 0.5 && m.lights.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > 4; })) m.lights.push([x, y]); }); if (!m.lights.length) m.lights.push([cu(G, lc[lc.length >> 1]), cv(G, lc[lc.length >> 1])]);
    }
    return out;
  }
  /* the lobby is as big as it needs to be: the ways between the entrance, the stairs, the lift and the front doors. What it had
     beyond that is given back: pieces big enough for another flat, and the rest walled up */
  function prune(G, W, flats, A) {
    var c, n = 0, fl = G.fl; for (c = 0; c < G.n; c++) if (fl[c] === 0) n++; if (n * Q * Q < Math.max(11, A * 0.115)) return []; var F = clearance(G), keep = new Uint8Array(G.n), path = W[0].cells.slice(), D = flood(G, all(G, function (e) { return fl[e] === 0 && G.d4.some(function (d) { return fl[e + d] !== 0; }); }), function (e) { return fl[e] === 0; }).D;
    function add(e) { if (fl[e] === 0) keep[e] = 1; } W.forEach(function (w) { w.cells.forEach(add); }); var goals = W.slice(1).map(function (w) { return w.cells; });
    flats.forEach(function (f) { if (!f.main) return; var d = f.main, L = []; for (c = 0; c < G.n; c++) { if (fl[c] !== 0) continue; var x = cu(G, c) - d.x, y = cv(G, c) - d.y, out = -(x * d.nx + y * d.ny), u = Math.abs(-x * d.ny + y * d.nx); if (out > 0 && out < 1.3 && u < 0.65) { keep[c] = 1; if (out > 0.3 && u < 0.2) L.push(c); } } goals.push(L); });
    var done = goals.every(function (B) { var P = null; if (!B.length) return false; [0.62, 0.43, 0.38, 0.3].some(function (m) { P = walkTo(G, path, B, function (e) { return fl[e] === 0 && F[e] >= m ? 1 + Math.max(0, 2 - D[e]) * 1.5 : 0; }, 2); return P; }); if (!P) return false; path = path.concat(P); brush(G, P, G.wide, add); return true; }); if (!done) return [];
    var K = all(G, function (e) { return keep[e] === 1; }), r = roomy(G, K, 4); r.rest.forEach(function (e) { if (!W.some(function (w) { return w.cells.indexOf(e) >= 0; })) keep[e] = 0; }); var off = all(G, function (e) { return fl[e] === 0 && !keep[e]; }); if (off.length < 30) return [];
    G.lobby0 = off; off.forEach(function (e) { fl[e] = 999; }); hub(G); var parts = []; pieces(G, off).forEach(function (L) { if (L.length < 330) return; var q = roomy(G, L, 6); if (q.L.length > 320 && frontageOf(G, q.L) >= 5) parts.push(q.L); }); return parts;
  }
  // a corner nobody can get into is walled up, and the flat is laid out again without it
  function fit(G, F, S, doors, must, L, R) {
    until = work + (F.house ? 5e6 : clamp(WORK / (G.many || 1), 1.6e6, 8e6));      // (each flat its share of the search)
    for (var t = 0; t < 3; t++) {
      if (fitIn(G, F, S, doors, must, L, R)) return true; var D = F.dead; F.dead = null; if (!D || !D.length || D.length > S.cells.length * 0.3) return false; D.forEach(function (c) { G.fl[c] = 999; G.lab[c] = -1; }); var C = all(G, function (c) { return G.fl[c] === F.f; }), q = pieces(G, C).sort(function (a, b) { return b.length - a.length; }); q.slice(1).forEach(function (P) { P.forEach(function (c) { G.fl[c] = 999; G.lab[c] = -1; }); }); C = q[0]; var bm = must.map(S.big); S = sub(G, C, F.f); must = bm.filter(function (c) { return G.fl[c] === F.f; }).map(S.small); if (F.house) { if (must.length < bm.length) return false; var d = doors[0], a = F.dc; doors = [{ x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1, c: S.small(a), type: "way" }]; } else doors = doorPatches(G, S);
    } return false;
  }
  function fitIn(G, F, S, doors, must, L, R) {
    if (!doors.length) { F.why = "no front door"; return false; } if (F.r0 === undefined) F.r0 = G.rooms.length; G.rooms.length = F.r0; for (var i = 0; i < L.length; i++) { var st = L[i], B = layouts(S, st.U, doors, must, R, over() ? 14 : G.quick ? 26 : S.cells.length > 900 ? 90 : 60, st.tiny); if (!B.length) { F.why = "no layout"; continue; } var k = 0; for (k = 0; k < Math.min(st.tiny && F.house ? 7 : 3, B.length); k++) { var A = S.cells.length / 16, want = F.house ? 4 : Math.min(4, A > 118 ? 4 : A > 82 ? 3 : A > 52 ? 2 : 1), ok1 = false; for (var g = 0; g < (over() ? 1 : 2) && !ok1; g++) { var T = trim(S, B[k], R, want, F.house), n = T.length - 1, last = -1; [n, n - 1, Math.round(n * 0.6), Math.round(n * 0.3), 0].forEach(function (q) { if (ok1 || q < 0 || q === last || q === 0 && g < 1 && n && !over()) return; last = q; ok1 = settle(G, F, S, T[q], st, R); }); if (!n) break; } if (ok1) { F.sc = B[k].sc; return true; } } } return false;
  }
  function finishPlan(G, out) {
    var o = G.o, P = { walls: [], doors: [], rooms: [], flats: [], items: [], windows: [], faces: [], lights: [], signs: [], wells: o.wellRings || [], lost: out.lost, waste: out.waste * Q * Q, why: out.why, G: G }, W = G.W, D = G.dirW, pre = o.k ? String(o.k) : "G"; function ang(nx, ny) { var d = D(nx, ny); return Math.atan2(d[0], d[1]); }
    var sets = out.flats.slice(); if (G.LF) sets.push(G.LF);
    function stand(F) {
      F.items = F.items.filter(function (it) { return !it.off && !(it.y0 < 2.05 && /pooja|mandir|desk|chair|table|shelf|rack|plant|sofa|cab|dresser|night|curtain|tv_/.test(it.name) && F.rooms.some(function (m) { return m.leaf.some(function (l) { return meet(it.r, l, 0); }); })); }); F.items.forEach(function (it) { var p = W(it.x, it.y), c = W(it.r.x, it.r.y); it.w = { name: it.name, x: p[0], y: it.h, z: p[1], ry: ang(it.nx, it.ny), variant: it.v || 0, room: it.room, flat: F.f, cx: c[0], cz: c[1], solid: it.solid, hw: it.r.hw, hd: it.r.hd, w: it.ww, sill: it.sill || undefined, segs: it.solid ? solidOf(it.r).map(function (s) { var a = W(s[0], s[1]), b = W(s[2], s[3]); return [a[0], a[1], b[0], b[1], s[4]]; }) : null }; P.items.push(it.w); });
    }
    out.flats.forEach(function (F, i) {
      var no = F.house ? "" : pre + (i < 9 ? "0" : "") + (i + 1), beds = F.rooms.filter(function (m) { return m.t === "bed"; }).length, n = 0; F.rooms.forEach(function (m) { n += m.n; }); P.flats.push({ id: F.f, no: no, bhk: beds, area: +(n * Q * Q).toFixed(1), home: !!F.house, studio: !!F.studio, study: F.rooms.filter(function (m) { return m.t === "study"; }).length, name: beds ? beds + " BHK" + (beds < 4 && F.rooms.some(function (m) { return m.t === "study"; }) ? " + study" : "") : F.studio || n > 36 * 16 ? "Studio" : "1 RK" });
      F.segs.forEach(function (s) { P.walls.push({ a: W(s[0], s[1]), b: W(s[2], s[3]), t: T }); }); F.doors.forEach(function (d) { var p = W(d.x, d.y); P.doors.push({ x: p[0], z: p[1], a: ang(d.nx, d.ny), w: d.w, h: d.h, type: d.type, flat: F.f }); });
      if (F.main) { var d = F.main, q = W(d.x - d.nx * (T + 0.012), d.y - d.ny * (T + 0.012)), n0 = D(-d.nx, -d.ny); P.signs.push({ x: q[0], z: q[1], nx: n0[0], nz: n0[1], text: no, flat: F.f }); }
      stand(F);
      F.doors.forEach(function (d) { var sw = d.type === "main" ? "door_main" : d.right ? "door_right" : "door_wood", p = W(d.x, d.y), sg = d.out ? -1 : 1; P.items.push({ name: sw, x: p[0], y: 0, z: p[1], ry: ang(d.nx * sg, d.ny * sg), w: d.w, variant: d.type === "bath" ? 1 : 0, room: d.to === undefined ? F.rooms[0].id : d.to, flat: F.f, door: true }); });
      if (F.main) { var mt = W(F.main.x - F.main.nx * 0.45, F.main.y - F.main.ny * 0.45); P.items.push({ name: "doormat", x: mt[0], y: 0, z: mt[1], ry: ang(-F.main.nx, -F.main.ny), variant: i, room: G.lobby.id, flat: F.f }); }
    });
    if (G.LF) stand(G.LF);
    var R = rng((o.seed || 1) * 3 + 11); sets.forEach(function (F) { var hallTint = null; F.rooms.forEach(function (m) { var L = PAINT[m.t] || PAINT.hall, tint = L[R() * L.length | 0], r = m.r; if (m.t === "hall") hallTint = tint; var c = r && [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(function (q) { return W(q[0], q[1]); }); P.rooms.push({ id: m.id, type: m.t, flat: m.fl, rect: c, poly: c, floor: m.t === "bath" ? "tiles" : m.t === "kitchen" ? "tiles" : m.t === "lobby" ? "terrazzo" : (m.t === "bed" || m.t === "study" || m.t === "dressing") && (o.seed | 0) % 3 === 0 ? "wood" : "terrazzo", tint: tint, area: m.n * Q * Q, of: m.of, lights: m.lights.map(function (q) { return W(q[0], q[1]); }) }); });
      F.faces.forEach(function (f) { var a = W(f.ax, f.ay), b = W(f.bx, f.by), n = D(f.nx, f.ny); P.faces.push({ a: a, b: b, n: n, l: f.l, room: f.room, kind: f.kind, y0: f.y0, ja: f.ja, jb: f.jb, ta: f.ta, tb: f.tb, wins: f.wins, off: f.off }); f.wins.forEach(function (w) { P.windows.push({ x: a[0] + (b[0] - a[0]) * w.s / f.l, z: a[1] + (b[1] - a[1]) * w.s / f.l, nx: n[0], nz: n[1], w: w.w, y0: w.y0, y1: w.y1, room: f.room, shut: w.shut }); }); }); });
    P.rooms.sort(function (a, b) { return a.id - b.id; }); return P;
  }
  /* what the game needs of a plan, in plain arrays (it comes from a worker): walls, faces and furniture in world metres, and the
     floor's grid with a room in each cell */
  function pack(P) {
    if (!P) return null; var G = P.G, c, lab = G.lab.slice(), pl = new Uint8Array(G.n); for (c = 0; c < G.n; c++) { if (G.inn[c] !== 1) lab[c] = -1; if (G.inn[c] === 1 && !G.edge[c]) pl[c] = 1; if (G.inn[c] === 0 && G.edge[c]) { var x = cu(G, c), y = cv(G, c); if (!G.core.some(function (r) { return r.has(x, y, 0); })) lab[c] = roomAt(G, x, y); } }
    return { wells: P.wells, walls: P.walls, rooms: P.rooms, flats: P.flats, items: P.items, faces: P.faces, windows: P.windows, doors: P.doors, signs: P.signs, waste: P.waste, lost: P.lost,
      grid: { lab: lab, whole: pl, nx: G.nx, ny: G.ny, u0: G.u0, v0: G.v0, th: G.th, x0: G.o.ring[0][0], z0: G.o.ring[0][1], E: G.E, core: G.core.map(function (r) { return [r.x, r.y, r.dx, r.dy, r.w, r.l]; }) } };
  }
  // a building whose name says it is something else
  var OTHER = /palace|headquarter|police(?! (colony|quarters|line))|department|depot|school|scool|college|universit|\boffice\b|assurance|\bbank\b|hotel|guest ?house|nursing|hospital|pumping|station|organi[sz]ation|diocese|chandra mahal|diwan|gallery|dham\b|observator|sarai|langar|niwas|deposit|temple|museum|library|theatre|cinema/i;
  function other(name) { return !!name && OTHER.test(name); }
  // the same number for the same building, wherever its map is put down
  function seedOf(id) { var h = 7; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000003; return h + 1; }
  function plan(o) { var g = steps(o), r; do r = g.next(); while (!r.done); return r.value; }
  function roomOf(P, x, z) { var q = P.G.L(x, z), r = roomAt(P.G, q[0], q[1]); return r < 0 ? null : P.rooms[r]; }

  return { _work: function () { return work; }, plan: plan, steps: steps, pack: pack, seedOf: seedOf, other: other, roomOf: roomOf, roomAt: roomAt, inside: inside, size: size, span: span, SIZE: SIZE, Q: Q, T: T };
})();
