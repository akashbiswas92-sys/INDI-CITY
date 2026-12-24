/* =========================================================================
   LVS.Rooms — 🛏 the upper floors of hotels divided into guest rooms, each
   with its own bathroom, and the floors of hospitals into wards
   plan(R, k, kind, A) → [rooms]: along the building's own walls, one window
   (a guest room) or two (a ward) each; never over the stairs, the lift, a
   door or the way past them, and only where its door can be walked to.
   build(...) puts up the walls (to see and to bump into) and says what
   stands in each room; the furniture itself (js/03wb-fittings.js) is drawn
   only for the rooms near you on your own storey (update()).
   Called by js/03zb-daily.js. A: what js/03w-interiors.js kit() offers.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Rooms = (function () {
  var PI = Math.PI, T = 0.05, DOOR = 0.45, NEAR = 11, FAR = 15, MOST = { low: 4, medium: 5 };
  var KIND = { hotel: { min: 2.85, max: 5.8, deep: [5.6, 4.75] }, health: { bays: 2, min: 5, max: 8.4, deep: [5.7] } };

  /* where rooms fit on storey k. A room: { W, D, at(u, v) → [x, z], ry } u along the window wall, v inwards */
  function plan(R, k, kind, A) {
    var Q = KIND[kind], ring = A.ring, out = [], I = LVS.Interiors, edges = [], d0 = R.doors[0]; if (!Q) return out;
    ring.forEach(function (a, i) { var b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > Q.min + 0.3) edges.push({ a: a, b: b, l: l }); }); edges.sort(function (p, q) { return q.l - p.l; });
    function inside(q, x, z, m, back) { var dx = x - q.x, dz = z - q.z, u = dx * q.c - dz * q.s, v = dx * q.s + dz * q.c; return u > -m && u < q.W + m && v > -m && v < q.D + (back || 0) + m; }
    var way = []; if (R.shaft) way.push(R.shaft.F(-R.shaft.w / 4, -0.7), R.shaft.F(R.shaft.w / 4, -0.7)); if (R.lift) way.push(R.lift.F(0, -0.7));      // room to step off the stairs and out of the lift
    edges.forEach(function (e) {
      var ux = (e.b[0] - e.a[0]) / e.l, uz = (e.b[1] - e.a[1]) / e.l, nx = -uz, nz = ux, mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2; if (!I.has(ring, mx + nx * 0.15, mz + nz * 0.15)) { nx = -nx; nz = -nz; }
      var fwd = ux * nz - uz * nx > 0, o = fwd ? e.a : e.b, n = Math.max(1, Math.round(e.l / 3.2)), bay = e.l / n, B = Q.bays || (bay < Q.min ? 2 : 1); if (B * bay > Q.max) B = 1; if (B * bay < Q.min) return;
      Q.deep.forEach(function (deep) { if (out.length > 1 && deep !== Q.deep[0] && out[0].D !== deep) return; for (var i = 0; i + B <= n; i++) {
        var ry = Math.atan2(nx, nz), q = { W: bay * B, D: deep, c: Math.cos(ry), s: Math.sin(ry), ry: ry, bay: bay, bays: B }; q.x = o[0] + q.c * i * bay; q.z = o[1] - q.s * i * bay; q.at = (function (q) { return function (u, v) { if (q.flip) u = q.W - u; return [q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c]; }; })(q);
        var ok = !way.some(function (w) { return inside(q, w[0], w[1], 0.75); }), u, v, p; for (v = 0.3; ok && v < q.D + 1.25; v += 0.45) for (u = 0.3; ok && u <= q.W - 0.25; u += (q.W - 0.6) / Math.ceil((q.W - 0.6) / 0.5)) { p = q.at(u, v); if (!A.ok(p[0], p[1], 0.2)) ok = false; else if (out.some(function (r) { return inside(r, p[0], p[1], 0.04, v < q.D ? 1.2 : 0); })) ok = false; }
        if (ok && !k) { p = q.at(q.W / 2, q.D / 2); if (Math.hypot(p[0] - d0.x, p[1] - d0.z) < 8.5) ok = false; }      // (on the ground floor, room for the way in)
        if (ok) { p = q.at(-0.6, q.D / 2); u = q.at(q.W + 0.6, q.D / 2); q.end = !A.ok(p[0], p[1], 0.05) || !A.ok(u[0], u[1], 0.05); q.flip = q.end && !A.ok(p[0], p[1], 0.05); out.push(q); i += B - 1; }      // (a room at the corner is laid out the other way round, its bed and bath on the inner wall)
      } });
    });
    out.forEach(function (q) { q.has = function (x, z, m) { return inside(q, x, z, m || 0); }; }); return out;
  }

  /* what is left in the middle of a deep building: closed blocks (stores, linen, lifts' machinery) with a corridor all round.
     As plain rectangles, the largest first: [{ W, D, at, ry }] */
  function blocks(R, k, A, L) {
    var same = k && !R.ringAt; if (same && R.blk && R.blk.g === R.group) return R.blk; var ring = A.ring, out = [], e = null, d0 = R.doors[0], g = 0.6, i, j; out.g = R.group; ring.forEach(function (a, i) { var b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!e || l > e.l) e = { l: l, ry: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }; });
    var c = Math.cos(e.ry), s = Math.sin(e.ry), o = ring[0], b = [1e9, -1e9, 1e9, -1e9]; ring.forEach(function (q) { var x = q[0] - o[0], z = q[1] - o[1], u = x * c - z * s, v = x * s + z * c; b[0] = Math.min(b[0], u); b[1] = Math.max(b[1], u); b[2] = Math.min(b[2], v); b[3] = Math.max(b[3], v); });
    function P(u, v) { return [o[0] + u * c + v * s, o[1] - u * s + v * c]; } var nu = Math.floor((b[1] - b[0]) / g), nv = Math.floor((b[3] - b[2]) / g), M = new Uint8Array(nu * nv);
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var p = P(b[0] + (i + 0.5) * g, b[2] + (j + 0.5) * g), x = p[0], z = p[1]; if (A.ok(x, z, 2) && A.ok(x + 1.1, z, 0.1) && A.ok(x - 1.1, z, 0.1) && A.ok(x, z + 1.1, 0.1) && A.ok(x, z - 1.1, 0.1) && !L.some(function (q) { return q.has(x, z, 1.9); }) && (k || Math.hypot(x - d0.x, z - d0.z) > 7.5)) M[j * nu + i] = 1; }
    for (var turn = 0; turn < 5; turn++) {
      var H = new Uint16Array(nu), best = null; for (j = 0; j < nv; j++) { for (i = 0; i < nu; i++) H[i] = M[j * nu + i] ? H[i] + 1 : 0; for (i = 0; i < nu; i++) { var h = H[i]; for (var w = i; h && w < nu && H[w]; w++) { h = Math.min(h, H[w]); var n = (w - i + 1) * h; if (h > 2 && w - i > 1 && (!best || n > best.n)) best = { n: n, u: i, w: w - i + 1, v: j - h + 1, h: h }; } } }
      if (!best || best.n < 15) break; (function (q) { var U = b[0] + q.u * g, V = b[2] + q.v * g; out.push({ W: q.w * g, D: q.h * g, ry: e.ry, at: function (u, v) { return P(U + u, V + v); } }); })(best);
      for (j = Math.max(0, best.v - 3); j < Math.min(nv, best.v + best.h + 3); j++) for (i = Math.max(0, best.u - 3); i < Math.min(nu, best.u + best.w + 3); i++) M[j * nu + i] = 0;
    }
    if (same) R.blk = out; return out;
  }
  function closed(R, k, kind, A, s, y, top) {
    var F = LVS.Fittings; blocks(R, k, A, this).forEach(function (q, n) {
      var m = q.at(q.W / 2, q.D / 2), C = [q.at(0, 0), q.at(q.W, 0), q.at(q.W, q.D), q.at(0, q.D)]; s.box("cream", m[0] - A.ox, (y + top) / 2, m[1] - A.oz, q.W, top - y, q.D, q.ry); C.forEach(function (a, i) { var b = C[(i + 1) % 4]; A.wall(a[0], a[1], b[0], b[1], y - 0.1, top, 0.02); });
      [[0, 0, 1, 0, PI, q.W], [0, q.D, 1, 0, 0, q.W], [0, 0, 0, 1, -PI / 2, q.D], [q.W, 0, 0, 1, PI / 2, q.D]].forEach(function (f, i) {
        var r = Math.max(1, Math.floor(f[5] / 2.6)), room = { R: R, y: y, at: q.at(f[0] + f[2] * f[5] / 2, f[1] + f[3] * f[5] / 2), list: [], G: null }; for (var j = 0; j < Math.min(r, 6); j++) { var a = f[5] * (j + 0.5) / Math.min(r, 6), p = q.at(f[0] + f[2] * a, f[1] + f[3] * a), name = (j + i + n) % 2 ? "picture" : "door_shut", hy = F.NAMES[name].y || 0; if (f[5] < 1.6) continue; room.list.push({ name: name, variant: name === "picture" ? j + i : kind === "health" ? 2 : 1, m: F.matrix(p[0] - A.ox, y + hy, p[1] - A.oz, q.ry + f[4]) }); }
        if (room.list.length) R.suites.push(room);
      });
    });
  }

  /* the walls of one room: [u0, v0, u1, v1, doorway's middle?, its half width] */
  function wallsOf(kind, q) {
    var W = q.W, D = q.D, BV = D - BL, BD = D - 0.74, L = [[T / 2, 0, T / 2, D - T], [W - T / 2, 0, W - T / 2, D - T]];
    if (kind === "hotel") { L.push([0, D - T / 2, W, D - T / 2, q.door, DOOR], [BW, BV, BW, D - T, BD - BV, DOOR], [0, BV, BW, BV]); } else L.push([0, D - T / 2, W, D - T / 2, W / 2, 0.85]);
    return L;
  }
  var BW = 1.75, BL = 1.88;            // the bathroom: its width and length
  /* what stands in it: [name or kind, u, v, turn, variant, own object?] */
  function fill(kind, q, n) {
    var W = q.W, D = q.D, L = [], i, BV = D - BL, BD = D - 0.74, small = D < 5, bed = small ? 1.17 : 1.95;
    if (kind === "hotel") {
      if (!q.end) L.push(["picture", W - T, small ? 1.3 : 2.35, -PI / 2, n]);
      L.push(["bed", T + 0.13, bed, PI / 2, n, 1], ["=wardrobe", 0.82, BV - 0.06, PI, n >> 1, 1], small ? ["nightstand", W - T - 0.02, 0.36, -PI / 2, n] : ["=armchair", W - T - 0.02, 0.98, -PI / 2, n >> 1, 1]);
      L.push(["curtain_window", W / 2, 0.08, 0, n], ["wall_ac", W - T, small ? 2.3 : 3.3, -PI / 2, 0], ["ceiling_fan", W / 2 + 0.2, bed, 0, 0], ["door_wood", q.door, D - T, PI, n % 2], ["doormat", q.door, D + 0.35, PI, 0]);
      L.push(["door_right", BW, BD, -PI / 2, 2], ["wc_western", T, BV + 0.52, PI / 2, 0], ["washbasin", 1.28, BV + T, 0, n], ["shower", T, BV + 1.36, PI / 2, 0], ["geyser", T, BV + 0.52, PI / 2, 0], ["towel_rail", 1.3, D - T, PI, n]); return L;
    }
    var nb = Math.max(1, Math.floor((W - 0.16) / 2.12)), g = (W - 0.16) / nb, side = W / 2 - 0.85; for (i = 0; i < nb; i++) { L.push(["ward", 0.08 + (i + 0.5) * g + 0.24, 0.13, 0, n + i, 1]); if (i) L.push(["ward_curtain", 0.08 + i * g, 0.1, 0, n]); } if (side > 2.12) [side / 2 + 0.04, W - side / 2 - 0.04].forEach(function (u) { L.push(["ward", u - 0.24, D - T - 0.07, PI, n, 1]); });
    L.push(["washbasin", T, D / 2 + 0.02, PI / 2, 0], ["clock", W / 2 + 1.2, D - T, PI, 0], ["tube_light", T, D / 2, PI / 2, 0], ["ceiling_fan", W / 2, D / 2, 0, 0]); return L;
  }

  /* s: the pen the walls are drawn with; mk(kind, x, z, ry, false, id, room) makes a piece you can move. Returns the rooms made */
  function build(R, k, kind, A, s, mk) {
    var L = plan(R, k, kind, A), y = A.y, top = y + R.fh - 0.16, F = LVS.Fittings; if (!L.length || !F) return []; if (R.suitesOf !== R.group) { R.suitesOf = R.group; R.suites = []; }
    L.forEach(function (q) { q.door = (BW + q.W) / 2; q.col = []; wallsOf(kind, q).forEach(function (w) { var l = Math.hypot(w[2] - w[0], w[3] - w[1]), P = function (t) { return q.at(w[0] + (w[2] - w[0]) * t / l, w[1] + (w[3] - w[1]) * t / l); }; (w[4] === undefined ? [[0, l]] : [[0, w[4] - w[5]], [w[4] + w[5], l]]).forEach(function (g) { var a = P(g[0]), b = P(g[1]); q.col.push(A.wall(a[0], a[1], b[0], b[1], y - 0.1, top, T)); }); }); });
    // only rooms you can walk into
    function off(q) { q.col.forEach(function (w) { w.on = false; }); } function ways() { return A.reach(L.map(function (q) { return q.at(kind === "hotel" ? q.door : q.W / 2, q.D - 0.75); })); }
    var way = ways(), f0 = R.shaft && R.shaft.F(0, -0.7); for (var turn = 0; f0 && turn < 3 && L.length > 1 && !way.some(Boolean); turn++) { L.sort(function (p, q) { function d(r) { var m = r.at(r.W / 2, r.D / 2); return Math.hypot(m[0] - f0[0], m[1] - f0[1]); } return d(p) - d(q); }); off(L.shift()); way = ways(); }      // (the one that shuts the stairs in gives way)
    L = L.filter(function (q, i) { if (way[i]) return true; off(q); return false; });
    L.forEach(function (q, n) {
      var t = A.ox, tz = A.oz, seed = Math.round(Math.abs(q.x * 3 + q.z * 5)), room = { R: R, y: y, at: q.at(q.W / 2, q.D / 2), list: [], G: null, q: q }, box = function (c, u0, v0, u1, v1, y0, y1) { var p = q.at((u0 + u1) / 2, (v0 + v1) / 2); s.box(c, p[0] - t, (y0 + y1) / 2, p[1] - tz, Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), q.ry); };
      wallsOf(kind, q).forEach(function (w) {
        var along = w[2] > w[0] + 1e-3 && Math.abs(w[3] - w[1]) < 1e-3, l = along ? w[2] - w[0] : w[3] - w[1], put = function (a, b, y0, y1) { if (b - a < 0.02) return; a -= 0.003; b += 0.003; if (along) box("cream", w[0] + a, w[1] - T / 2, w[0] + b, w[1] + T / 2, y0, y1); else box("cream", w[0] - T / 2, w[1] + a, w[0] + T / 2, w[1] + b, y0, y1); };
        if (w[4] === undefined) put(0, l, y, top); else { put(0, w[4] - w[5], y, top); put(w[4] + w[5], l, y, top); put(w[4] - w[5], w[4] + w[5], y + (kind === "hotel" ? 2.1 : 2.3), top); }
      });
      if (kind === "hotel") {      // the bathroom: tiled floor and walls to 2.1 m
        var h = y + 2.1, e = 0.012, BV = q.D - BL, BD = q.D - 0.74; box("tile", T, BV + T / 2, BW - T / 2, q.D - T, y, y + 0.014); box("tile", T, BV + T / 2, BW - T / 2, BV + T / 2 + e, y, h); box("tile", T, q.D - T - e, BW - T / 2, q.D - T, y, h); box("tile", T, BV + T / 2, T + e, q.D - T, y, h); box("tile", BW - T / 2 - e, BV + T / 2, BW - T / 2, BD - DOOR - 0.05, y, h); box("tile", BW - T / 2 - e, BD + DOOR + 0.05, BW - T / 2, q.D - T, y, h);
      }
      fill(kind, q, seed + n).forEach(function (e, i) {
        var p = q.at(e[1], e[2]), ry = q.ry + (q.flip ? -e[3] : e[3]); if (e[5]) { mk(e[0], p[0], p[1], ry, false, "r" + n + "." + i, room); return; } var N = F.NAMES[e[0]], hy = N.y !== undefined ? N.y : 0; if (e[0] === "ceiling_fan") hy = top - y; if (hy > top - y - 0.15 && e[0] !== "ceiling_fan") return;
        room.list.push({ name: e[0], variant: e[4], m: F.matrix(p[0] - A.ox, y + hy, p[1] - A.oz, ry) });
        if (N.solid) { var c = Math.cos(ry), z = Math.sin(ry), r = Math.min(N.w, N.d) / 2 * 0.85, m = N.d / 2, x = Math.max(0, N.w / 2 - r); A.wall(p[0] + m * z - x * c, p[1] + m * c + x * z, p[0] + m * z + x * c + 1e-3, p[1] + m * c - x * z, y - 0.1, y + N.h, r); }
      });
      R.suites.push(room); });
    if (L.length) closed.call(L, R, k, kind, A, s, y, top);
    L.ways = ways; return L;
  }

  /* the nearest rooms' furniture, a step at a time */
  var wait = 0;
  function update(dt) {
    if ((wait -= dt) > 0) return; wait = 0.2; var p = LVS.State.state.player, L = [], F = LVS.Fittings; LVS.Interiors.live().forEach(function (R) {
      if (!R.suites || !R.group || R.suitesOf !== R.group) return; R.suites.forEach(function (q) { var d = Math.abs(q.y - p.y) < 1.9 ? Math.hypot(q.at[0] - p.x, q.at[1] - p.z) : 1e9; if (q.G && d > FAR) { q.G.userData.dispose(); q.G = null; } if (d < NEAR || q.G) L.push([d, q]); });
    });
    var most = MOST[LVS.Quality.effective()] || 6; L.sort(function (a, b) { return a[0] - b[0]; }); var i = 0; L.forEach(function (e) { var q = e[1]; if (q.q) i++; if (i > most && q.q) { if (q.G) { q.G.userData.dispose(); q.G = null; } } else if (!q.G && q.list.length) { q.G = F.batch(q.list, { later: true }); q.R.group.add(q.G); } });
  }
  return { build: build, plan: plan, update: update };
})();
