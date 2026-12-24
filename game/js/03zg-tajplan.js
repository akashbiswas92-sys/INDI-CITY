/* =========================================================================
   LVS.TajPlan — 📐 the grand hotel's floors, as plain data
   Three buildings of the map that touch: P the palace (6 storeys, C-shaped),
   L the sea-side lobby (2 storeys), T the tower (20 storeys). Everything is
   in metres in one frame: X south along the sea front from the palace's
   north-east corner, Z inland from the sea; storeys are 3.2 m.
   storey(b, k) → { halls, wells, walls, rails, opens, rooms, items, segs,
   lamps, hots }: halls are the rectangles you walk in (their outline makes
   the walls, a well beside one makes a railing), rooms are the guest rooms
   (laid out by js/03zg-tajrooms.js), segs what a body bumps into.
   stairY(b, X, Z, lim): the height of the grand stairs there.
   No THREE and no page: the whole hotel can be checked by itself.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.TajPlan = (function () {
  var FH = 3.2, CE = 3.04, PI = Math.PI, AN = 113.1107 * PI / 180, CA = Math.cos(AN), SA = Math.sin(AN), OX = 109.3, OZ = 49.1, abs = Math.abs, max = Math.max, min = Math.min, NF = { P: 6, L: 2, T: 20 };
  function toLocal(x, z) { x -= OX; z -= OZ; return [x * CA + z * SA, z * CA - x * SA]; }
  function toPlace(X, Z) { return [OX + X * CA - Z * SA, OZ + X * SA + Z * CA]; }

  /* ---------------- the fixed points of the plan ---------------- */
  var Q0 = 10.9, Q1 = 13.1, G = { x0: 48.85, x1: 61.6, z1: 25.2, w0: 50.75, w1: 59.9, wz: 23.2 }, ST = { x: 55.3, foot: 20.6, top: 17.2, back: 15.3, r: 0.16, t: 0.34 }, FL = { z0: 14.1, z1: 22.2, a: 17.6, b: 18.7, t: 0.35 };
  var S = { a0: 94.1, a1: 96.3, b0: 100, b1: 102.2, z0: 15.5, z1: 70.5, br: [[32, 34.2], [51, 53.2]] }, LS = { x: -19, top: 31.2, n: 16, l: 4.7, bow: 0.9, w: 2.2, sp: 0.26 }, COF = { x: -18.75, z: 18.2, rx: 7.3, rz: 6.2, h: 4.55 };
  // openings between the buildings: [building, building, X, Z, half width, along]
  var LINKS = [{ a: "L", b: "P", x: -0.12, z: 23.75, w: 1.3, n: [1, 0] }, { a: "L", b: "T", x: -9.35, z: 45.5, w: 1.05, n: [-1, 0] }];
  function hw(Z) { return LS.w + max(0, LS.top - Z) * LS.sp; }

  function stairY(b, X, Z, lim) {
    var best = null, i, y; function c(v) { if (v <= lim && (best === null || v > best)) best = v; }
    if (b === "P" && X > ST.x - 3.25 && X < G.x1 && Z > Q1 && Z < G.wz) {
      var d = abs(X - ST.x); if (d <= 1.35 && Z >= ST.top && Z <= ST.foot) c(Math.ceil((ST.foot - Z) / ST.t - 1e-6) * ST.r); if (d <= 3.25 && Z >= ST.back && Z <= ST.top) c(1.6); if (d >= 1.4 && d <= 3.25) { if (Z >= ST.top && Z <= ST.foot) c(1.6 + Math.ceil((Z - ST.top) / ST.t - 1e-6) * ST.r); else if (Z > ST.foot) c(FH); }
      if (X >= G.w1 && Z >= FL.z0 && Z <= FL.z1) for (i = 1; i < 5; i++) { y = Z < FL.a ? Math.ceil((Z - FL.z0) / FL.t) * 0.16 : Z <= FL.b ? 1.6 : 1.6 + Math.ceil((Z - FL.b) / FL.t - 1e-6) * 0.16; c(i * FH + min(FH, y)); }
    } else if (b === "L" && Z <= LS.top && Z > 24) { var h = hw(Z), dx = abs(X - LS.x); if (dx <= h) { var t = (LS.top - Z) / (LS.l + LS.bow * (1 - dx * dx / h / h)); if (t < 1) c(Math.ceil((1 - t) * LS.n - 1e-6) / LS.n * FH); } }
    return best;
  }
  // where storey k has no floor
  function hole(b, k, X, Z) {
    if (!k) return false; if (b === "P") { if (X > G.w0 && X < G.w1 && Z > Q1 && Z < G.wz) return true; if (X >= G.w1 && X < G.x1 && Z > FL.z0 && Z < FL.z1) return true; if (X > S.a1 && X < S.b0 && Z > S.z0 && Z < S.z1) return !S.br.some(function (q) { return Z > q[0] && Z < q[1]; }); return false; }
    if (b === "L") return Z > 25.6 && Z < LS.top && abs(X - LS.x) < 3.95 || X > -27.2 && X < -10.3 && Z > 10.9 && Z < 25.6; return false;
  }

  function has(P, x, z) { var r = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; }
  // the floor at X, Z for one whose knees are below lim, storeys and grand stairs (not the service stairs)
  function floorAt(b, ring, X, Z, lim) { var best = stairY(b, X, Z, lim), k = min(NF[b], Math.floor(lim / FH + 1e-6)); if (!has(ring, X, Z)) return null; for (; k >= 0; k--) if (k === NF[b] || !hole(b, k, X, Z)) { if (best === null || k * FH > best) best = k * FH; break; } return best; }
  // the sill of a way from one building into the next
  function sill(X, Z) { return LINKS.some(function (l) { return abs((X - l.x) * l.n[0] + (Z - l.z) * l.n[1]) < 0.45 && abs((X - l.x) * l.n[1] - (Z - l.z) * l.n[0]) < l.w; }); }
  // the windows of storey k: the bays the front was painted with, none where another part of the hotel stands against it
  function windows(b, k, rings, door, own) {
    var P = rings[b], L = []; P.forEach(function (a, i) {
      var q = P[(i + 1) % P.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 1.6) return; var dx = (q[0] - a[0]) / l, dz = (q[1] - a[1]) / l, nx = dz, nz = -dx, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; if (has(P, mx + nx * 0.1, mz + nz * 0.1)) { nx = -nx; nz = -nz; }
      var W = own && own(k, i, l), n = Math.round(l / 3.2), j; if (!W) for (W = [], j = 0; j < n; j++) W.push({ c: (j + 0.5) * l / n, w: b === "T" ? 1.6 : 1.4, y0: b === "T" ? 0.75 : 0.45, y1: b === "T" ? 2.3 : 2.55 });      // (rec.win tells the front's own)
      W.forEach(function (w) { var x = a[0] + dx * w.c, z = a[1] + dz * w.c; if (!k && Math.hypot(x - door[0], z - door[1]) < (b === "T" ? 1.6 : 2.7)) return; if (["P", "L", "T"].some(function (o) { return o !== b && k < NF[o] && [0.6, 2].some(function (d) { return has(rings[o], x + nx * d, z + nz * d); }); })) return; L.push({ x: x, z: z, nx: nx, nz: nz, w: w.w, y0: w.y0, y1: w.y1 }); });
    }); return L;
  }

  /* ---------------- halls ---------------- */
  function rc(x0, x1, z0, z1, st, o) { var r = { x0: x0, x1: x1, z0: z0, z1: z1, st: st }; for (var i in o) r[i] = o[i]; return r; }
  function halls(b, k) {
    var L = [], odd = k % 2, main = odd ? "arch" : "white";
    if (b === "P") {
      L.push(rc(k ? 0.35 : 13.2, G.x0, Q0, Q1, main, { ch: "A", ax: "x" }), rc(G.x0, G.x1, Q0, Q1, "stair", { ch: "G", ax: "x" }), rc(G.x1, 111, Q0, Q1, main, { ch: "B", ax: "x" }), rc(43.3, 49.8, 3.72, Q0, "lift", { ch: "A", ax: "z" }));
      if (k) {
        L.push(rc(10.3, 12.5, Q1, 62.85, main, { ch: "A", ax: "z" }), rc(G.x0, G.w0, Q1, G.z1, "stair", { ch: "G" }), rc(G.w0, G.x1, G.wz, G.z1, "stair", { ch: "G" }), rc(G.w1, G.x1, Q1, FL.z0, "stair", { ch: "G" }), rc(G.w1, G.x1, FL.z1, G.wz, "stair", { ch: "G" }), rc(G.w0, G.w1, Q1, G.wz, "stair", { ch: "G", well: "iron" }), rc(G.w1, G.x1, FL.z0, FL.z1, "stair", { ch: "G", well: "flight" }));
        L.push(rc(S.a0, S.b1, Q1, S.z0, "gallery", { ch: "S" }), rc(S.a0, S.a1, S.z0, S.z1, "gallery", { ch: "S", ax: "z" }), rc(S.b0, S.b1, S.z0, S.z1, "gallery", { ch: "S", ax: "z" }), rc(S.a0, S.b1, S.z1, 74.85, "gallery", { ch: "S" }));
        S.br.forEach(function (q) { L.push(rc(S.a1, S.b0, q[0], q[1], "gallery", { ch: "S", bridge: 1 })); }); [[S.z0, S.br[0][0]], [S.br[0][1], S.br[1][0]], [S.br[1][1], S.z1]].forEach(function (q) { L.push(rc(S.a1, S.b0, q[0], q[1], "gallery", { ch: "S", well: "balus" })); });
      } else {
        L.push(rc(0.2, G.x0, 22.5, 25.1, "arch", { ch: "C", ax: "x" }), rc(G.x0, G.x1, Q1, G.z1, "stair", { ch: "G" }), rc(G.x1, S.a0, 22.5, 25.1, "arch", { ch: "B", ax: "x" }), rc(S.a0, S.b1, Q1, 74.85, "court", { ch: "S", ax: "z" }));
        L.push(rc(29.4, 43.1, 0.45, 10.75, "lounge", { ch: "lounge", iso: 1 }), rc(50, 83.8, 0.4, 10.75, "dining", { ch: "dining", iso: 1 }), rc(84.6, 93.95, 27.2, 42, "library", { ch: "library", iso: 1 }));
      }
    } else if (b === "L") {
      if (!k) L.push(rc(-28.7, -10.35, 2.65, 34.2, "lobby", { ch: "main" }), rc(-31.4, -28.7, 5, 6.95, "lobby", { ch: "main" }), rc(-31.4, -28.7, 11.2, 34.2, "lobby", { ch: "main" }), rc(-10.35, -9.1, 17.05, 34.2, "arcade", { ch: "arcade" }), rc(-9.1, -0.45, 17.05, 62.8, "arcade", { ch: "arcade", ax: "z" }));
      else L.push(rc(-28.7, -10.3, 2.65, 10.75, "tea", { ch: "tea" }), rc(-31.4, -28.7, 5, 6.95, "tea", { ch: "tea" }), rc(-28.7, -27.3, 10.75, 11.2, "tea", { ch: "tea" }), rc(-31.4, -27.3, 11.2, 25.6, "tea", { ch: "tea" }), rc(-31.4, LS.x - 3.95, 25.6, LS.top, "tea", { ch: "tea" }), rc(LS.x + 3.95, -10.3, 25.6, LS.top, "tea", { ch: "tea" }), rc(-31.4, -10.3, LS.top, 34.2, "tea", { ch: "tea" }), rc(LS.x - 3.95, LS.x + 3.95, 25.6, LS.top, "tea", { ch: "tea", well: "brass" }));
    } else {
      L.push(rc(-42.2, -9.75, 44.4, 46.6, "modern", { ch: "all", ax: "x" }), rc(-28, -25.6, 46.6, 62.5, "modern", { ch: "all", ax: "z" }), rc(-42.3, -28, 59.25, 62.5, "modern", { ch: "all", ax: "x" })); if (!k) L.push(rc(-42.2, -20, 34.95, 44.4, "modern", { ch: "all" }));
    }
    return L;
  }
  // [x, z, width, height, kind, along] doorways and archways between halls, or to the service stairs and lift
  function ways(b, k) {
    var L = [], g = k ? 0 : 1; function w(x, z, wd, h, kind, ax) { L.push({ x: x, z: z, w: wd, h: h, k: kind, ax: ax }); }
    if (b === "P") { w(47.44, 3.72, 1.14, 2.2, "lift", "x"); w(g ? 44.52 : 45.14, 3.72, g ? 1.16 : 2.3, 2.3, "shaft", "x"); if (g) { w(36.2, 10.85, 1.9, 2.4, "arch", "x"); w(56, 10.85, 1.9, 2.4, "arch", "x"); w(74, 10.85, 1.9, 2.4, "arch", "x"); w(94, 34.6, 1.7, 2.4, "arch", "z"); w(0.05, 23.75, 2.6, 2.25, "link", "z"); w(55.21, 25.3, 1.9, 2.25, "out", "x"); } }
    else if (b === "L") { w(-29.44, 7, 1.16, 2.3, "shaft", "x"); if (k) L[0] = { x: -30.1, z: 7, w: 2.3, h: 2.3, k: "shaft", ax: "x" }; else { w(-0.3, 23.75, 2.6, 2.25, "link", "z"); w(-9.2, 45.5, 2.1, 2.25, "link", "z"); w(-19.43, 2.5, 2.6, 2.25, "out", "x"); } }
    else { w(-39.05, 59.2, 1.14, 2.2, "lift", "x"); w(g ? -41.97 : -41.35, 59.2, g ? 1.16 : 2.3, 2.3, "shaft", "x"); if (g) { w(-9.5, 45.5, 2.1, 2.25, "link", "z"); w(-42.4, 36.02, 1.2, 2.25, "out", "z"); } }
    return L;
  }
  // the outline of the halls: walls where nothing adjoins, a railing beside a well
  function outline(H) {
    var walls = [], rails = [];
    H.forEach(function (r) {
      [["x", r.x0, 1, r.z0, r.z1], ["x", r.x1, -1, r.z0, r.z1], ["z", r.z0, 1, r.x0, r.x1], ["z", r.z1, -1, r.x0, r.x1]].forEach(function (s) {
        var ax = s[0], at = s[1], sg = s[2], free = [[s[3], s[4]]], o = at - sg * 0.02;
        H.forEach(function (q) { if (q === r || q.iso || r.iso) return; var lo = ax === "x" ? q.x0 : q.z0, hi = ax === "x" ? q.x1 : q.z1, a = ax === "x" ? q.z0 : q.x0, c = ax === "x" ? q.z1 : q.x1; if (o < lo - 0.011 || o > hi + 0.011) return;
          free = free.reduce(function (L, f) { var m = max(f[0], a), n = min(f[1], c); if (n - m < 0.01) { L.push(f); return L; } if (m - f[0] > 0.01) L.push([f[0], m]); if (f[1] - n > 0.01) L.push([n, f[1]]); if (q.well && !r.well) rails.push(line(ax, at, sg, m, n, { kind: q.well, r: r })); return L; }, []); });
        free.forEach(function (f) { walls.push(line(ax, at, sg, f[0], f[1], { r: r })); });
      });
    });
    return { walls: walls, rails: rails };
  }
  // a → b with the hall on the side its normal points to; seen from there a is on the left
  function line(ax, at, sg, m, n, o) { var nx = ax === "x" ? sg : 0, nz = ax === "x" ? 0 : sg, dx = nz, dz = -nx, up = dx + dz > 0, a = up ? m : n, b = up ? n : m; o.ax = ax === "x" ? at : a; o.az = ax === "x" ? a : at; o.bx = ax === "x" ? at : b; o.bz = ax === "x" ? b : at; o.nx = nx; o.nz = nz; o.dx = dx; o.dz = dz; o.l = n - m; o.opens = []; return o; }
  // how far along a wall a point is, or null if it isn't on it
  function along(w, x, z, off) { var s = (x - w.ax) * w.dx + (z - w.az) * w.dz, d = abs((x - w.ax) * w.nx + (z - w.az) * w.nz); return d < (off || 0.35) && s > -0.01 && s < w.l + 0.01 ? s : null; }

  /* ---------------- guest rooms ---------------- */
  function steps(a, w, i0, i1) { var L = []; for (var i = i0; i <= i1; i++) L.push(a + w * i); return L; }
  var FACE = { E: { ry: PI, x: [-1, 0], z: [0, -1] }, W: { ry: 0, x: [1, 0], z: [0, 1] }, S: { ry: PI / 2, x: [0, -1], z: [1, 0] }, N: { ry: -PI / 2, x: [0, 1], z: [-1, 0] } };
  var ROWS = {
    P: [["E", steps(0, 3.084, 0, 13), 10.74, 0.3, 0], ["E", steps(49.797, 3.2386, 0, 19), 10.74, 0.3, 8], ["W", steps(26.17, 3.2244, 0, 7), 13.26, 24.95, 0], ["W", steps(61.64, 3.2244, 0, 7), 13.26, 24.95, 2], ["N", steps(15.77, 3.154, 0, 15), 10.14, 0.3, 6], ["S", steps(25.146, 3.1686, 0, 12), 12.66, 25.75, 9], ["N", steps(25.6, 3.3028, 0, 15), 93.94, 84.5, 6], ["S", steps(15.7, 3.141, 0, 19), 102.36, 110.9, 8]],
    T: [["E", steps(-42.53, 3.313, 0, 10), 44.24, 35.0, 9], ["N", steps(47.15, 3.2, 0, 2), -28.16, -42.15, 9], ["S", steps(47.34, 3.14, 0, 4), -25.44, -9.95, 9], ["W", steps(-42.7, 2.8, 0, 4), 62.66, 72.45, 9]], L: []
  };
  function rooms(b, k, wins) {
    var L = [], no = 0; if (!k) return L;
    ROWS[b].forEach(function (R, ri) {
      var F = FACE[R[0]], B = R[1], n = B.length - 1, alongX = F.x[0] !== 0, i = 0, g = 0, odd = n % 2;
      while (i < n) {
        var m = odd && (g === R[4] || i + 3 === n && R[4] > g) ? 3 : 2; if (i + m > n) m = n - i; var a = max(B[i], alongX && b === "P" ? 0.35 : -99) + 0.06, c = min(B[i + m], alongX && b === "P" ? 110.95 : b === "P" ? 74.9 : 999) - 0.06; i += m; g++; no++;
        var W = c - a, D = abs(R[3] - R[2]), up = F.x[0] + F.x[1] > 0, x0 = up ? a : c, ox = alongX ? x0 : R[2], oz = alongX ? R[2] : x0, win = [];
        wins.forEach(function (w) { if (w.nx * F.z[0] + w.nz * F.z[1] < 0.9) return; var dx = w.x - ox, dz = w.z - oz, u = dx * F.x[0] + dz * F.x[1], v = dx * F.z[0] + dz * F.z[1]; if (v > D - 0.4 && v < D + 1.6 && u > w.w / 2 + 0.12 && u < W - w.w / 2 - 0.12) win.push({ x: u, w: w.w, y0: w.y0, y1: w.y1, v: v }); }); if (!win.length) continue;
        var seed = k * 53 + ri * 11 + no, q = no % 7, ty = D > 12 || m > 2 ? "suite" : q === 2 ? "twin" : q === 5 ? "deluxe" : "double", flip = g % 2 === 0, dx0 = flip ? W - 0.95 : 0.95;
        L.push({ id: b + k + "." + no, b: b, k: k, no: k * 100 + no, ry: F.ry, x: ox, z: oz, fx: F.x, fz: F.z, W: W, D: D, type: ty, seed: seed, bath: (no + k * 3) % 7, flip: flip, win: win, door: { x: ox + F.x[0] * dx0 - F.z[0] * 0.08, z: oz + F.x[1] * dx0 - F.z[1] * 0.08, ax: alongX ? "x" : "z" } });
      }
    });
    return L;
  }
  function room(r) { return r.plan || (r.plan = LVS.TajRooms.plan({ W: r.W, D: r.D, type: r.type, seed: r.seed, bath: r.bath, flip: r.flip, win: r.win.map(function (w) { return { x: r.flip ? r.W - w.x : w.x, w: w.w, y0: w.y0, y1: w.y1 }; }) })); }
  function inRoom(r, X, Z) { var dx = X - r.x, dz = Z - r.z, u = dx * r.fx[0] + dz * r.fx[1], v = dx * r.fz[0] + dz * r.fz[1]; return u > -0.05 && u < r.W + 0.05 && v > -0.1 && v < r.D + 0.3 ? [u, v] : null; }
  function fromRoom(r, u, v) { return [r.x + u * r.fx[0] + v * r.fz[0], r.z + u * r.fx[1] + v * r.fz[1]]; }

  /* ---------------- what stands in the halls ---------------- */
  function furnish(b, k, D) {
    var ch = "", it = D.items, lamps = D.lamps, segs = D.segs;
    function put(n, x, z, ry, v, y, s) { it.push({ n: n, x: x, y: y || 0, z: z, ry: ry || 0, v: v || 0, s: s, ch: ch }); }
    function bump(x0, z0, x1, z1, t, h) { segs.push([x0, z0, x1, z1, t, h]); } function post(x, z, t, h) { bump(x - 0.01, z, x + 0.01, z, t, h || 2.6); }
    function lamp(x, y, z, a, r) { lamps.push([x, y, z, a, r, ch]); } function hot(x, z, label, kk, sit, r) { D.hots.push({ x: x, z: z, label: label, k: kk, sit: sit, r: r || 1.1 }); }
    var free = function (x, z, m) { return !D.doors.some(function (d) { return Math.hypot(d.x - x, d.z - z) < m; }); };
    function seat(n, x, z, ry, v, w, back) {      // back: you come to it from behind (it is drawn up to a table)
      put(n, x, z, ry, v); var c = Math.cos(ry), s = Math.sin(ry), d = n === "wicker" || n === "armchair" || n === "tub-chair" ? 0.38 : n === "chair" ? 0.25 : 0.48, h = max(0, (w || 0.7) / 2 - 0.3); bump(x + s * d - c * h - 0.01, z + c * d + s * h, x + s * d + c * h, z + c * d - s * h, n === "chair" ? 0.22 : 0.32, 0.8); var o = back ? n === "chair" ? -0.42 : -0.55 : d + 0.75; hot(x + s * o, z + c * o, "🪑 SIT DOWN", "sit", [x + s * d, z + c * d, ry], 0.9); }
    // a passage: arches, lamps, sconces and pictures where no door is in the way
    D.halls.forEach(function (H) {
      if (!H.ax || H.well || H.st === "lift" || H.st === "arcade") return; ch = H.ch; var X = H.ax === "x", a = X ? H.x0 : H.z0, e = X ? H.x1 : H.z1, m = X ? (H.z0 + H.z1) / 2 : (H.x0 + H.x1) / 2, w = X ? H.z1 - H.z0 : H.x1 - H.x0, P = function (s, o) { return X ? [s, m + o] : [m + o, s]; }, s, q, last = a, gap = H.st === "arch" ? 6.3 : 5, n = max(1, Math.round((e - a) / gap)), i, arcs = [];
      if (H.st === "arch") { for (i = 0; i <= n; i++) { var g0 = a + (e - a) * i / n, b0 = null; for (s = -2.4; s <= 2.4; s += 0.1) { q = g0 + s; if (q < a + 0.2 || q > e - 0.2) continue; if ([-1, 1].every(function (d) { var p = P(q, d * w / 2); return free(p[0], p[1], 0.82) && !D.opens.some(function (o) { return Math.hypot(o.x - p[0], o.z - p[1]) < o.w / 2 + 0.3; }) && !D.halls.some(function (h2) { return h2 !== H && !h2.iso && (X ? q > h2.x0 - 0.25 && q < h2.x1 + 0.25 && (abs(h2.z0 - H.z1) < 0.1 || abs(h2.z1 - H.z0) < 0.1) : q > h2.z0 - 0.25 && q < h2.z1 + 0.25 && (abs(h2.x0 - H.x1) < 0.1 || abs(h2.x1 - H.x0) < 0.1)); }); }) && (b0 === null || abs(s) < abs(b0))) b0 = s; } if (b0 !== null && g0 + b0 - last > (arcs.length ? 3 : -1)) { arcs.push(g0 + b0); last = g0 + b0; } } H.arcs = arcs; }
      if (H.st === "court") { for (s = 17; s < 73; s += 3.05) [-1, 1].forEach(function (d) { var p = P(s, d * w / 2); if (free(p[0], p[1], 1.6) && (d > 0 || s < 22 || s > 25.5)) put("pic", p[0], p[1], d > 0 ? -PI / 2 : PI / 2, 16 + Math.round(s * 7) % 8, 1.65, 1.5); }); return; }
      var S0 = H.st === "arch" ? arcs.slice(1).map(function (v, j) { return (v + arcs[j]) / 2; }) : steps(a + (e - a) / n / 2, (e - a) / n, 0, n - 1); H.mid = S0;
      S0.forEach(function (v, j) { q = P(v, 0); if (H.st === "arch") { put("chandelier", q[0], q[1], X ? 0 : PI / 2, 0, CE); lamp(q[0], 2.4, q[1], 1.05, 1.9); } else if (H.st === "white") { put("lantern", q[0], q[1], 0, 0, CE); lamp(q[0], 2.4, q[1], 1, 1.9); } else if (H.st === "stair") { if (k) put("spot", q[0], q[1], 0, 0, CE); lamp(q[0], 2.6, q[1], 0.7, 1.6); } else if (H.st === "gallery") { put("lantern", q[0], q[1], 0, 0, CE); lamp(q[0], 2.35, q[1], 0.95, 1.7); } else { put("spot", q[0] - 0.5, q[1], 0, 0, CE); put("spot", q[0] + 0.5, q[1], 0, 0, CE); lamp(q[0], 2.75, q[1], 0.9, 1.7); }
        [-1, 1].forEach(function (d) { [-1.6, 0, 1.6].forEach(function (o, oi) { var p = P(v + o, d * w / 2), wl = D.walls.filter(function (f) { return f.r === H && along(f, p[0], p[1], 0.05) !== null && along(f, p[0], p[1], 0.05) > 0.5 && along(f, p[0], p[1], 0.05) < f.l - 0.5; })[0]; if (!wl || !free(p[0], p[1], 1.25) || wl.opens.some(function (f) { return abs(f.s - along(wl, p[0], p[1], 0.05)) < f.w / 2 + 0.75; })) return; var ry = Math.atan2(wl.nx, wl.nz);
          if (H.st === "arch" ? oi === 1 : H.st === "modern" && oi === 1 && j % 2) { put("sconce", p[0], p[1], ry, H.st === "arch" ? 2 : 3, 1.75); lamp(p[0] + wl.nx * 0.25, 1.9, p[1] + wl.nz * 0.25, 0.42, 0.9); } else if (H.st !== "arch" && H.st !== "stair" && !(H.st === "white" && oi === 1 && d > 0)) put("pic", p[0], p[1], ry, ((j * 3 + oi + d + k * 5 + 40) % 8) + (H.st === "white" ? 16 : 8), 1.6); }); }); });
    });
    if (b === "P") {
      ch = "A"; put("chandelier", 46.55, 7.4, 0, 1, CE); lamp(46.55, 2.2, 7.4, 1.3, 2.3); lamp(46.5, 2.4, 4.6, 0.6, 1.5); put("spot", 45.1, 4.5, 0, 0, CE); put("spot", 47.44, 4.5, 0, 0, CE); [[43.3, PI / 2], [49.8, -PI / 2]].forEach(function (q, i) { var sg = i ? -1 : 1; put("sofaS", q[0] + sg * 0.03, 7.4, q[1], i + 1); bump(q[0] + sg * 0.45, 7, q[0] + sg * 0.45, 7.8, 0.36, 0.8); hot(q[0] + sg * 1.5, 7.4, "🛋 SIT DOWN", "sit", [q[0] + sg * 0.55, 7.2, q[1]]); put("pic", q[0], 7.4, q[1], 3 + i + k % 3, 1.75); put("roundT", q[0] + sg * 0.6, 5.2, 0, 1, 0, 0.8); put("vase", q[0] + sg * 0.6, 5.2, 0, k + i, 0.59, 1.2); post(q[0] + sg * 0.6, 5.2, 0.3, 1); put("palm", q[0] + sg * 0.62, 10.05, 0, i); post(q[0] + sg * 0.62, 10.05, 0.25, 1.4); }); put("sign", 47.44, 3.72, 0, 1, 2.74);
      // the grand staircase hall
      ch = "G"; [[G.x0, 15.6, 1], [G.x0, 20.4, 1]].forEach(function (q) { if (!k) return; put("sconce", q[0], q[1], PI / 2, 4, 1.8); lamp(q[0] + 0.3, 1.9, q[1], 0.6, 1.5); }); [15.6, 20.6].forEach(function (z) { put("sconce", G.x1, z, -PI / 2, 4, k ? 2.6 : 1.9); lamp(G.x1 - 0.35, k ? 2.7 : 2.1, z, 0.85, 2); });
      if (k) { [51.9, 55.3, 58.7].forEach(function (x) { put("spot", x, 24.2, 0, 0, CE); lamp(x, 2.7, 24.3, 0.65, 1.6); }); [15, 18.2, 21.4].forEach(function (z) { put("spot", 49.8, z, 0, 0, CE); }); put("abstract", G.x0, 18, PI / 2, 0, 1.75); if (k === 5) lamp(55.3, 6, 18.1, 2.2, 4); }
      else { [[50.1, 14.2], [60.6, 14.2], [50.1, 21.2], [60.6, 21.2]].forEach(function (q, i) { put("palm", q[0], q[1], 0, i); post(q[0], q[1], 0.28, 1.4); }); [[49.9, 16.4, 1], [49.9, 19.4, 1]].forEach(function (q) { lamp(q[0], 2.5, q[1], 0.6, 1.8); }); lamp(55.3, 3.4, 18, 1.3, 3.6); put("mirror", G.x0, 18, PI / 2, 3, 1.7, 1.25); }
      ch = "S"; var i, z;
      if (k) { S.br.forEach(function (q) { put("lantern", 98.15, (q[0] + q[1]) / 2, 0, 0, CE); lamp(98.15, 2.3, (q[0] + q[1]) / 2, 0.8, 1.7); }); [[98.15, 14.3], [98.15, 72.6]].forEach(function (q) { put("lantern", q[0], q[1], 0, 1, CE); lamp(q[0], 2.2, q[1], 1, 2.1); }); put("sofa", 98.15, 74.8, PI, 2); bump(97.5, 74.3, 98.8, 74.3, 0.42, 0.8); hot(98.15, 73.2, "🛋 SIT DOWN", "sit", [97.8, 74.25, PI]); [96, 100.3].forEach(function (x, j) { put("palm", x, 74.2, 0, j); post(x, 74.2, 0.26, 1.4); }); }
      else {
        [[S.z0, S.br[0][0]], [S.br[0][1], S.br[1][0]], [S.br[1][1], S.z1]].forEach(function (q) { var n = Math.round((q[1] - q[0]) / 3); for (var j = 0; j <= n; j++) D.posts.push([0, q[0] + (q[1] - q[0]) * j / n]); }); D.posts.forEach(function (q) { [S.a1, S.b0].forEach(function (x) { put("column", x, q[1], 0, 0); post(x, q[1], 0.13); }); });
        for (i = 0; i < 9; i++) { z = 19 + i * 6.1; if (abs(z - 23.8) < 1.6) continue; put("roundT", 98.15, z, 0, i % 2); post(98.15, z, 0.42, 0.8); put("vase", 98.15, z, i, i, 0.74, 1.15); [0, 1, 2, 3].forEach(function (j) { if (j % 2 && i % 2) return; var an = j * PI / 2 + 0.785, x1 = 98.15 + Math.sin(an) * 1.28, z1 = z + Math.cos(an) * 1.28; seat("chair", x1, z1, an + PI, (i + j) % 3 ? 0 : 7, 0, true); }); put("lantern", 98.15, z + 3, 0, 1, CE + 0); it.pop(); lamp(98.15, 2.6, z, 0.75, 2.6); [94.75, 101.55].forEach(function (x, j) { if (!free(x, z + 3, 1.6) || !j && abs(z + 3 - 34.6) < 1.8 || abs(z + 3 - 23.75) < 2) return; put("palm", x, z + 3, i, (i + j) % 2); post(x, z + 3, 0.26, 1.4); }); [95.2, 101.1].forEach(function (x) { put("lantern", x, z, 0, 0, CE); lamp(x, 2.3, z, 0.75, 1.7); }); } }
      if (!k) grounds(put, bump, post, lamp, hot, seat, function (c) { ch = c; });
    } else if (b === "L") lobby(k, put, bump, post, lamp, hot, seat, function (c) { ch = c; }, D);
    else { ch = "all"; if (!k) {                // the tower's lobby: two companies on carpets, flowers between them, the concierge at the end
        [-37, -27].forEach(function (cx, g) { D.rugs.push(["all", "persian", cx, 39.7, 3.1, 2.7]); [[37.2, 0], [42.2, PI]].forEach(function (q, i) { var f = i ? -1 : 1; put("sofa", cx, q[0], q[1], (g * 2 + i) % 2 ? 0 : 5); bump(cx - 0.6, q[0] + f * 0.48, cx + 0.6, q[0] + f * 0.48, 0.42, 0.8); hot(cx + 0.9, q[0] + f * 1.35, "🛋 SIT DOWN", "sit", [cx - 0.4, q[0] + f * 0.55, q[1]]); [-1, 1].forEach(function (e) { if (i && e > 0) return; put("sideT", cx + e * 1.4, q[0] + f * 0.4, 0, 1); put("lampT", cx + e * 1.4, q[0] + f * 0.4, 0, 2, 0.55, 1.05); post(cx + e * 1.4, q[0] + f * 0.4, 0.22, 0.9); lamp(cx + e * 1.4, 1.2, q[0] + f * 0.4, 0.6, 1.1); }); });
          put("coffee", cx, 39.7, 0, 1, 0, 1.15); bump(cx - 0.35, 39.7, cx + 0.35, 39.7, 0.34, 0.5); put("vase", cx, 39.7, 0, g ? 2 : 1, 0.483); [-1, 1].forEach(function (e) { seat("armchair", cx + e * 2.3, 39.7, -e * PI / 2, g ? 5 : 1); }); });
        put("roundT", -32, 39.7, 0, 1, 0, 1.3); post(-32, 39.7, 0.62, 1); put("vase", -32, 39.7, 0, 0, 0.962, 2.2); put("concierge", -20.05, 39.7, -PI / 2, 0); bump(-20.6, 38.4, -20.6, 41, 0.3, 1.1); hot(-22, 39.7, "🛎 ASK THE CONCIERGE", "porter", null, 1.3); lamp(-21, 2.2, 39.7, 1, 1.8); put("sign", -20.02, 39.7, -PI / 2, 7, 2.2); put("sign", -21, 45.5, PI / 2, 13, 2.5); put("sign", -26.8, 47.2, 0, 11, 2.5); put("sign", -39.05, 59.25, 0, 1, 2.74);
        [[-41.5, 43.6], [-20.8, 36], [-20.8, 43.4], [-41.5, 38.4], [-32, 35.7]].forEach(function (q, i) { put("palm", q[0], q[1], i, i % 2); post(q[0], q[1], 0.28, 1.4); }); [[-37, 38], [-31, 38], [-25, 38], [-37, 42], [-31, 42], [-25, 42]].forEach(function (q) { put("chandelier", q[0], q[1], 0, 2, CE); lamp(q[0], 2.6, q[1], 0.95, 2.3); }); } else { put("vase", -33.5, 59.62, 0, k, 0.715, 1.2); put("night", -33.5, 59.27, 0, 0); bump(-33.6, 59.5, -33.4, 59.5, 0.25, 0.7); } }
  }
  // the palace's ground floor: the panelled lounge, the restaurant, the library bar, the passage by the court
  function grounds(put, bump, post, lamp, hot, seat, at) {
    at("C"); put("sign", 0.2, 23.75, PI / 2, 3, 2.5); put("sign", 48.3, 23.8, PI / 2, 12, 2.5); at("lounge"); var x = 36.25, z = 5.4, i; put("chandelier", x, z, 0, 1, 3.28); lamp(x, 2.3, z, 1.5, 2.8); put("abstract", 43.1, z, -PI / 2, 0, 1.75); put("chester", 43.05, z, -PI / 2, 0); bump(42.55, z - 0.65, 42.55, z + 0.65, 0.42, 0.8); hot(41.5, z, "🛋 SIT DOWN", "sit", [42.45, z + 0.35, -PI / 2]); [-1, 1].forEach(function (s) { put("roundT", 42.65, z + s * 1.65, 0, 1, 0, 0.78); put("lampT", 42.65, z + s * 1.65, 0, 2, 0.58, 1.1); post(42.65, z + s * 1.65, 0.3, 1); lamp(42.6, 1.15, z + s * 1.65, 0.7, 1.1); seat("armchair", 40.35, z + s * 2.3, s > 0 ? PI + 0.5 : -0.5, 5); });
    put("coffee", 40.7, z, PI / 2, 1); bump(40.7, z - 0.3, 40.7, z + 0.3, 0.3, 0.5); put("vase", 40.7, z, 0, 0, 0.42);
    put("chester", 29.45, z, PI / 2, 0); bump(29.95, z - 0.65, 29.95, z + 0.65, 0.42, 0.8); hot(31, z, "🛋 SIT DOWN", "sit", [30.05, z - 0.35, PI / 2]); [-1, 1].forEach(function (s) { seat("armchair", 31.5, z + s * 2.2, s > 0 ? PI - 0.5 : 0.5, 1); put("palm", 30.1, z + s * 4.3, 0, 0); post(30.1, z + s * 4.3, 0.28, 1.4); put("sconce", 29.45, z + s * 2.4, PI / 2, 2, 1.85); lamp(29.8, 1.9, z + s * 2.4, 0.5, 1.2); }); put("roundT", 31.7, z, 0, 0, 0, 0.75); post(31.7, z, 0.3, 0.8); put("vase", 31.7, z, 0, 2, 0.555);
    // the company under the chandelier: a chesterfield, a low table, four chairs drawn up to it, lamps at its ends
    put("chester", x, 2.75, 0, 0); bump(x - 0.65, 3.25, x + 0.65, 3.25, 0.42, 0.8); hot(x - 1, 4.15, "🛋 SIT DOWN", "sit", [x - 0.35, 3.33, 0]); put("coffee", x, 5.05, 0, 1, 0, 1.15); bump(x - 0.35, 5.05, x + 0.35, 5.05, 0.34, 0.5); put("vase", x, 5.05, 0, 0, 0.483); [-1, 1].forEach(function (s) { put("roundT", x + s * 1.6, 3.05, 0, 0, 0, 0.75); put("lampT", x + s * 1.6, 3.05, 0, 2, 0.555, 1.1); post(x + s * 1.6, 3.05, 0.3, 1); lamp(x + s * 1.6, 1.15, 3.1, 0.7, 1.1); seat("armchair", x + s * 2.35, 5.05, -s * PI / 2, 1); seat("armchair", x + s * 0.85, 7.45, PI, 0); }); put("buffet", 40.6, 10.7, PI, 0); bump(39.7, 10.4, 41.5, 10.4, 0.3, 0.95); put("mirror", 40.6, 10.72, PI, 3, 1.75);
    [[33, 2.3], [39.5, 2.3], [33, 8.5], [39.5, 8.5]].forEach(function (q) { lamp(q[0], 2.7, q[1], 0.35, 2); });
    at("dining"); for (i = 0; i < 9; i++) [2.6, 5.7].forEach(function (zz, j) { var xx = 52.3 + i * 3.6; put("dineT", xx, zz, i % 2 ? 0 : PI / 2, i % 2 ? 1 : 4); post(xx, zz, 0.42, 0.8); [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (q, m) { if (m > 1 && i % 2) return; var ax = xx + q[0] * 0.8, az = zz + q[1] * 0.8, ry = Math.atan2(-q[0], -q[1]); put("chair", ax, az, ry, 8 + (i + j) % 3 * 2); post(ax + Math.sin(ry) * 0.22, az + Math.cos(ry) * 0.22, 0.2, 0.9); }); hot(xx + 1.8, zz, "🍽 DINE · ₹650", "eat", [xx, zz + 0.62, PI], 1.2); });
    [55.9, 63.1, 70.3, 77.5].forEach(function (xx, j) { put("chandelier", xx, 4.2, 0, j % 2 ? 0 : 1, CE); lamp(xx, 2.3, 4.2, 1.25, 2.6); }); [[60, 10.7], [68, 10.7], [80, 10.7]].forEach(function (q, j) { put("buffet", q[0], q[1], PI, j); bump(q[0] - 0.9, 10.38, q[0] + 0.9, 10.38, 0.3, 0.95); put("pic", q[0], 10.75, PI, 3 + j + 16, 1.85, 1.3); lamp(q[0], 1.9, 10, 0.55, 1.4); }); [[50.6, 9.9], [83.2, 9.9], [50.6, 0.95], [83.2, 0.95]].forEach(function (q, j) { put("palm", q[0], q[1], j, j); post(q[0], q[1], 0.28, 1.4); }); [3, 7.6].forEach(function (zz) { [[50, PI / 2], [83.8, -PI / 2]].forEach(function (q) { put("sconce", q[0], zz, q[1], 0, 1.85); lamp(q[0] + (q[0] < 60 ? 0.3 : -0.3), 1.9, zz, 0.5, 1.2); }); }); put("pic", 50, 5.3, PI / 2, 19, 1.75, 1.6); put("pic", 83.8, 5.3, -PI / 2, 20, 1.75, 1.6);
    at("library"); [28.4, 30.2, 32, 37.4, 39.2, 41].forEach(function (zz, j) { put("shelf", 84.62, zz, PI / 2, j); bump(84.8, zz - 0.8, 84.8, zz + 0.8, 0.2, 2.5); }); put("chester", 86.9, 30, PI / 2, 0); bump(87.38, 29.35, 87.38, 30.65, 0.42, 0.8); hot(88.5, 30, "📖 READ BY THE LAMP", "sit", [87.45, 29.7, PI / 2]); seat("armchair", 90.6, 29, -PI / 2 + 0.3, 0); seat("armchair", 90.6, 31, -PI / 2 - 0.3, 6); put("coffee", 88.9, 31.7, 0, 1); bump(88.6, 31.7, 89.2, 31.7, 0.3, 0.5); put("lampF", 87.2, 31.9, 0, 0); lamp(87.2, 1.5, 31.9, 0.8, 1.3); post(87.2, 31.9, 0.15, 1.6);
    seat("tub-chair", 87.6, 37.5, PI / 2, 6); seat("tub-chair", 87.6, 39.7, PI / 2, 6); put("roundT", 89.3, 38.6, 0, 0); post(89.3, 38.6, 0.42, 0.8); put("lampT", 89.3, 38.6, 0, 2, 0.74, 1.1); lamp(89.3, 1.3, 38.6, 0.7, 1.2); seat("tub-chair", 91.1, 38.6, -PI / 2, 5); put("chandelier", 89.2, 31, 0, 1, CE); put("chandelier", 89.2, 38.6, 0, 1, CE); lamp(89.2, 2.3, 31, 1.1, 2.4); lamp(89.2, 2.3, 38.6, 1.1, 2.4); put("buffet", 91, 41.95, PI, 1); bump(90.1, 41.6, 91.9, 41.6, 0.3, 0.95); put("abstract", 89.3, 27.2, 0, 0, 1.75);
  }
  // the lobby by the sea, the arcade to the palace, the tea lounge upstairs
  function lobby(k, put, bump, post, lamp, hot, seat, at, D) {
    var cx = COF.x, cz = COF.z, i, a, x, z;
    if (!k) {
      at("main"); put("mural", -31.36, 18.2, PI / 2, 0); put("reception", -30.15, 18.2, PI / 2, 0); bump(-29.3, 14.2, -29.3, 22.2, 0.42, 1.15); bump(-31.3, 13.95, -29.5, 13.95, 0.06, 2.8); bump(-31.3, 22.45, -29.5, 22.45, 0.06, 2.8); [15.3, 17.2, 19.2, 21.1].forEach(function (q) { hot(-27.9, q, "🛎 CHECK IN · ₹900 a night", "checkin", null, 1.15); lamp(-29.3, 2.4, q, 0.7, 1.4); });
      put("banquette", cx, cz, 0, 0); for (i = 0; i < 6; i++) { a = i * PI / 3; bump(cx + Math.sin(a) * 0.95, cz + Math.cos(a) * 0.95, cx + Math.sin(a + PI / 3) * 0.95, cz + Math.cos(a + PI / 3) * 0.95, 0.62, 1.2); } [0.785, 2.356, 3.927, 5.498].forEach(function (q) { hot(cx + Math.sin(q) * 2.4, cz + Math.cos(q) * 2.4, "🛋 SIT BY THE FLOWERS", "sit", [cx + Math.sin(q) * 1.35, cz + Math.cos(q) * 1.35, q]); });
      // groups of seats round the edge of the great carpet
      [[-23.4, 14.2, 0.9], [-14.1, 14.2, -0.9], [-23.4, 22.2, 2.25], [-14.1, 22.2, -2.25]].forEach(function (q, j) { var c = Math.cos(q[2]), s = Math.sin(q[2]), W = function (u, v) { return [q[0] + u * c + v * s, q[1] - u * s + v * c]; }, p = W(0, -1.5); put("sofa", p[0], p[1], q[2], [0, 1, 1, 0][j]); var e = W(-0.62, -1.02), f = W(0.62, -1.02); bump(e[0], e[1], f[0], f[1], 0.42, 0.8); p = W(0.4, -0.95); var h = W(0.4, 0.5); hot(h[0], h[1], "🛋 SIT DOWN", "sit", [p[0], p[1], q[2]]); p = W(0, 0.12); put("coffee", p[0], p[1], q[2], j % 2); e = W(-0.3, 0.12); f = W(0.3, 0.12); bump(e[0], e[1], f[0], f[1], 0.3, 0.5); put("vase", p[0], p[1], 0, j, 0.42); [-1, 1].forEach(function (d) { p = W(d * 1.45, -1.15); put("sideT", p[0], p[1], 0, 1); post(p[0], p[1], 0.22, 0.9); put("lampT", p[0], p[1], 0, 1, 0.55, 1.05); lamp(p[0], 1.25, p[1], 0.75, 1.25); p = W(d * 1.75, 0.15); seat("armchair", p[0], p[1], q[2] - d * 1.4, d > 0 ? 6 : 0); }); });
      [[-27.2, 12.1], [-27.2, 24.3], [-10.95, 12.1], [-10.95, 24.3], [-23.4, 5.4], [-15.4, 5.4]].forEach(function (q) { put("column", q[0], q[1], 0, 2); bump(q[0] - 0.12, q[1], q[0] + 0.12, q[1], 0.36, 3); lamp(q[0] + (q[0] < cx ? 0.7 : -0.7), 2.5, q[1], 0.5, 1.2); });
      [[-2.7, -1.6], [2.7, -1.6], [0, 0.2], [-2.7, 2], [2.7, 2]].forEach(function (q, j) { put("chandelier", cx + q[0], cz + q[1], 0, 2, COF.h - 0.05, j === 2 ? 1.7 : 1.35); lamp(cx + q[0], 3.3, cz + q[1], 1.05, 2.9); });
      for (i = 0; i < 5; i++) for (a = 0; a < 2; a++) { x = -26.6 + i * 3.9; z = a ? 28.4 : 8.6; if (a && abs(x + 19) < 4) continue; put("spot", x, z, 0, 0, CE); put("spot", x, z + 1.2, 0, 0, CE); lamp(x, 2.8, z + 0.6, 0.62, 2); } [-24, -19.4, -15].forEach(function (q) { put("chandelier", q, 4.7, 0, 2, CE, 0.9); lamp(q, 2.6, 4.7, 0.95, 2.1); });
      // the porters' desk just inside, palms either side of the way in
      put("desk", -14.2, 3.1, 0, 1); bump(-14.7, 3.4, -13.7, 3.4, 0.27, 0.8); hot(-14.2, 4.4, "🧳 ASK THE PORTER", "porter", null, 1.2); lamp(-14.6, 1.3, 3.4, 0.6, 1.1); [[-22.3, 3.4], [-16.6, 3.4], [-11, 9.2], [-28.2, 12.6], [-28.2, 24.6], [-23.9, 33.6], [-14.1, 33.6]].forEach(function (q, j) { put("palm", q[0], q[1], j, 1); post(q[0], q[1], 0.28, 1.4); }); [7.4, 14.6].forEach(function (q, j) { put("pic", -10.36, q, -PI / 2, 19 + j, 1.75, 1.5); });
      // glass lanterns in a ring over the round stair
      for (i = 0; i < 12; i++) { a = i / 12 * 2 * PI; x = LS.x + Math.sin(a) * (i % 2 ? 2.7 : 1.5); z = 28.4 + Math.cos(a) * (i % 2 ? 2 : 1.1); put("lantern", x, z, a, 1, 6.2 - (i % 3) * 0.28); } lamp(LS.x - 1.4, 4.7, 28.4, 1.2, 3); lamp(LS.x + 1.4, 4.7, 28.4, 1.2, 3); [[-11.2, 30.6], [-27, 30.6]].forEach(function (q, j) { put("roundT", q[0], q[1], 0, 1); post(q[0], q[1], 0.42, 0.8); put("vase", q[0], q[1], 0, j * 2, 0.74, 1.9); lamp(q[0], 2.5, q[1], 0.7, 2); });
      at("arcade"); put("sign", -0.45, 23.75, -PI / 2, 4, 2.5); put("sign", -9.1, 45.5, PI / 2, 5, 2.5); for (i = 0; i < 12; i++) { z = 18.9 + i * 3.8; D.arc.push(z); [-7.2, -2.35].forEach(function (q, j) { put("column", q, z, 0, 1); post(q, z, 0.3); }); if (i < 11) { x = z + 1.9; put("lantern", -4.78, x, 0, 1, CE); lamp(-4.78, 2.2, x, 1.05, 2.2); if (abs(x - 23.75) > 1.5 && abs(x - 45.5) > 1.7) { put("palm", -8.35, x - 0.5, i, i % 2); post(-8.35, x - 0.5, 0.28, 1.4); if (x > 26) { seat("wicker", -1.0, x + 0.55, -PI / 2, i); seat("wicker", -1.0, x - 0.95, -PI / 2, i + 1); put("sideT", -0.95, x - 0.2, 0, 0); post(-0.95, x - 0.2, 0.2, 0.6); } } } } put("abstract", -4.78, 62.78, PI, 0, 1.8); lamp(-4.78, 2.2, 61.6, 0.8, 1.6);
    } else {
      at("tea"); [[-26.3, 4.6], [-22.9, 4.6], [-19.4, 4.6], [-15.9, 4.6], [-12.4, 4.6], [-24.6, 8.4], [-20.8, 8.4], [-17, 8.4], [-13.2, 8.4]].forEach(function (q, j) { put("roundT", q[0], q[1], 0, 1, 0, 0.9); post(q[0], q[1], 0.36, 0.8); put("vase", q[0], q[1], 0, j, 0.666, 0.7); [0, 1, 2].forEach(function (m) { var an = m * 2.094 + j, X = q[0] + Math.sin(an) * 1.25, Z = q[1] + Math.cos(an) * 1.25; seat(j % 2 ? "wicker" : "tub-chair", X, Z, an + PI, (j + m) % 5, 0, true); }); hot(q[0], q[1] + 1.2, "🫖 HIGH TEA · ₹300", "tea", [q[0] + Math.sin(j) * 0.9, q[1] + Math.cos(j) * 0.9, j + PI], 0.8); });
      [-25, -19.4, -13.8].forEach(function (q) { put("chandelier", q, 6.6, 0, 1, CE); lamp(q, 2.2, 6.6, 1.2, 2.6); }); put("buffet", -19, 10.72, PI, 0); bump(-19.9, 10.4, -18.1, 10.4, 0.3, 0.95); put("mirror", -19, 10.74, PI, 3, 1.8); [-24, -14].forEach(function (q) { put("sconce", q, 10.74, PI, 2, 1.85); lamp(q, 1.9, 10.4, 0.5, 1.2); });
      for (i = 0; i < 4; i++) { z = 12.8 + i * 3.6; put("lantern", -29.4, z, 0, 0, CE); lamp(-29.4, 2.3, z, 0.95, 1.8); put("pic", -31.4, z, PI / 2, 16 + i, 1.65, 1.2); put("pic", -27.32, z + 1, -PI / 2, 20 + i, 1.65); } [-28, -23.4, -14.6, -11.8].forEach(function (q) { put("lantern", q, 32.7, 0, 0, CE); lamp(q, 2.3, 32.6, 0.8, 1.8); }); [-16.8, -21.2].forEach(function (q, j) { put("palm", q, 33.6, 0, j); post(q, 33.6, 0.28, 1.4); }); put("abstract", -19, 34.18, PI, 0, 1.75); [[-29.4, 28.4], [-12.4, 28.4]].forEach(function (q, j) { put("sofaS", q[0], q[1] - 0.4, j ? -PI / 2 : PI / 2, j + 3); var s = j ? -1 : 1; bump(q[0] + s * 0.45, q[1] - 0.8, q[0] + s * 0.45, q[1], 0.36, 0.8); hot(q[0] + s * 1.4, q[1] - 0.4, "🛋 SIT DOWN", "sit", [q[0] + s * 0.55, q[1] - 0.4, j ? -PI / 2 : PI / 2]); lamp(q[0], 2.4, q[1], 0.7, 2); });
      lamp(LS.x, 2.3, 28.4, 0.9, 3);
    }
  }

  /* ---------------- a storey put together ---------------- */
  var made = {};
  // wins: the outside windows of this storey: [{ x, z (their middle), nx, nz (outwards), w, y0, y1 }]
  function storey(b, k, wins) {
    var id = b + k, D = made[id]; if (D) return D; var H = halls(b, k), O = outline(H); D = made[id] = { b: b, k: k, halls: H.filter(function (h) { return !h.well; }), wells: H.filter(function (h) { return h.well; }), walls: O.walls, rails: O.rails, opens: ways(b, k), rooms: rooms(b, k, wins), items: [], segs: [], lamps: [], hots: [], rugs: [], arc: [], posts: [], wins: wins };
    D.doors = D.rooms.map(function (r) { return r.door; }).concat(D.opens.map(function (o) { return { x: o.x, z: o.z }; }));
    D.walls.forEach(function (w) {
      D.opens.forEach(function (o) { var s = along(w, o.x, o.z, 0.36); if (s !== null && (o.ax === "x") === (w.nx === 0)) w.opens.push({ s: s, w: o.w, y0: 0, y1: o.h, k: o.k }); }); D.rooms.forEach(function (r) { var s = along(w, r.door.x, r.door.z); if (s !== null && (r.door.ax === "x") === (w.nx === 0)) w.opens.push({ s: s, w: 1.1, y0: 0, y1: 2.15, k: "room", r: r }); });
      if (!w.r.well) wins.forEach(function (q) { if (q.nx * w.nx + q.nz * w.nz > -0.9) return; var s = along(w, q.x, q.z, 1.05); if (s !== null && s > q.w / 2 && s < w.l - q.w / 2) w.opens.push({ s: s, w: q.w, y0: q.y0, y1: q.y1, k: "win", d: abs((q.x - w.ax) * w.nx + (q.z - w.az) * w.nz) }); }); w.opens.sort(function (p, q) { return p.s - q.s; });
    });
    furnish(b, k, D); hang(D); return D;
  }
  // what hangs on a wall keeps clear of windows, curtains and doors: moved along to the nearest free place, or left out
  var HW = { pic: 0.46, abstract: 0.66, mirror: 0.5, sconce: 0.22 };
  function hang(D) {
    D.items = D.items.filter(function (q) {
      var hw = HW[q.n]; if (!hw || !q.y) return true; hw *= q.s || 1; var W = null, s = 0; D.walls.forEach(function (w) { if (W || w.r.ch !== q.ch || w.nx * Math.sin(q.ry) + w.nz * Math.cos(q.ry) < 0.9) return; var t = along(w, q.x, q.z, 0.12); if (t !== null) { W = w; s = t; } }); if (!W) return true;
      function ok(t) { return t > hw && t < W.l - hw && !W.opens.some(function (o) { return abs(o.s - t) < o.w / 2 + hw + (o.k === "win" ? 0.42 : 0.14); }); } if (ok(s)) return true; for (var d = 0.1; d < 1.5; d += 0.1) for (var e = -1; e < 2; e += 2) if (ok(s + e * d) && !D.items.some(function (p) { return p !== q && HW[p.n] && p.y && Math.hypot(p.x - q.x - W.dx * e * d, p.z - q.z - W.dz * e * d) < hw + HW[p.n]; })) { q.x += W.dx * e * d; q.z += W.dz * e * d; return true; } return false;
    });
  }
  /* what a body meets on a storey: [x0, z0, x1, z1, thickness, from, to, low] heights above that storey's floor */
  function solid(D) {
    var L = [], b = D.b, k = D.k; function add(x0, z0, x1, z1, t, y0, y1, low) { L.push([x0, z0, x1, z1, t, y0, y1, low || 0]); }
    D.walls.forEach(function (w) { var s0 = 0; function go(a, c) { if (c - a > 0.02) add(w.ax + w.dx * a - w.nx * 0.05, w.az + w.dz * a - w.nz * 0.05, w.ax + w.dx * c - w.nx * 0.05, w.az + w.dz * c - w.nz * 0.05, 0.06, -0.2, CE); } w.opens.forEach(function (o) { if (o.k === "win") return; go(s0, o.s - o.w / 2); s0 = o.s + o.w / 2; }); go(s0, w.l); });
    D.rails.forEach(function (w) { if (w.kind === "flight") { if (w.nx === 0 && (w.nz > 0 ? k < 2 : k === 5)) add(w.ax, w.az, w.bx, w.bz, 0.06, -0.2, 2.6, 1); return; } if (w.kind === "brass" && w.az === LS.top && w.nz) { add(LS.x - 3.95, w.az, LS.x - LS.w, w.az, 0.06, -0.2, 2.6, 1); add(LS.x + LS.w, w.az, LS.x + 3.95, w.az, 0.06, -0.2, 2.6, 1); return; }
      if (k === 1 && b === "P" && w.kind === "iron" && w.az === G.wz && w.nz > 0) { var X = ST.x; [[G.w0, X - 3.25], [X - 1.4, X + 1.4], [X + 3.25, G.w1]].forEach(function (q) { add(q[0], G.wz, q[1], G.wz, 0.06, -0.2, 2.6, 1); }); return; }
      add(w.ax, w.az, w.bx, w.bz, 0.06, -0.2, 2.6, 1); });
    D.segs.forEach(function (s) { add(s[0], s[1], s[2], s[3], s[4], -0.2, s[5] || 2.6, 1); });
    D.rooms.forEach(function (r) { var p = room(r); p.segs.forEach(function (s) { var a = fromRoom(r, s[0], s[1]), c = fromRoom(r, s[2], s[3]); add(a[0], a[1], c[0], c[1], s[4], -0.2, s[5] || CE, s[5] ? 1 : 0); }); });
    if (b === "P" && !k) { var x = ST.x, y, i; [-1, 1].forEach(function (s) { for (i = 0; i < 5; i++) { y = 1.6 + (i + 1) * 0.32; add(x + s * 1.375, ST.top + i * 0.68, x + s * 1.375, ST.top + (i + 1) * 0.68, 0.03, -0.2, 5.4, 1); add(x + s * 3.25, ST.top + i * 0.68, x + s * 3.25, ST.top + (i + 1) * 0.68, 0.06, -0.2, y + 2.4, 1); } add(x + s * 3.25, ST.back, x + s * 3.25, ST.top, 0.06, -0.2, 4, 1); add(x + s * 1.4, ST.foot, x + s * 3.25, ST.foot, 0.04, -0.2, 2.9, 1); [1.4, 3.25].forEach(function (d) { add(x + s * d, ST.foot, x + s * d, G.wz, 0.06, 3, 5.8, 1); }); }); add(x - 3.25, ST.back, x + 3.25, ST.back, 0.06, -0.2, 4, 1); }
    if (b === "P" && k && k < 5) for (i = 0; i < 9; i++) { var z = FL.z0 + i * 0.9; y = stairY("P", G.w1 + 0.5, z + 0.45, k * FH + FH) - k * FH; add(G.w1, z, G.w1, z + 0.9, 0.06, y - 0.6, y + 2.6, 1); }
    if (b === "L" && !k) { [-1, 1].forEach(function (s) { for (i = 0; i < 6; i++) { var a = LS.top - i * 0.95, c = a - 0.95; if (i === 5) return; y = (1 - (i + 0.5) / 6) * FH; add(LS.x + s * hw(a), a, LS.x + s * hw(c), c, 0.06, -0.2, y + 2.4, 1); } }); add(LS.x - LS.w, LS.top, LS.x + LS.w, LS.top, 0.04, -0.2, 2.9, 1); }
    return L;
  }
  return { FH: FH, CE: CE, NF: NF, AN: AN, O: [OX, OZ], G: G, ST: ST, FL: FL, S: S, LS: LS, COF: COF, Q0: Q0, Q1: Q1, LINKS: LINKS, hw: hw, toLocal: toLocal, toPlace: toPlace, stairY: stairY, hole: hole, storey: storey, solid: solid, room: room, windows: windows, sill: sill, floorAt: floorAt, has: has, inRoom: inRoom, fromRoom: fromRoom, along: along, steps: steps, forget: function () { made = {}; } };
})();
