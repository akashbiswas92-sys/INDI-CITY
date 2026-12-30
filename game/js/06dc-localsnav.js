/* =========================================================================
   LVS.LocalsNav — 🧭 the ways of the residents of the real places: along
   the footpaths, up the stairs, through a flat, across a shop
   No THREE and no DOM here, so it runs in Node too (tests/localsnav.test.cjs).
   What each function gives is written in the contract at the top of
   js/06dd-locals.js. In short:
   - OUT OF DOORS the footpaths come from a file (street), and the way from
     door to door is searched on them (route), in place coordinates;
   - INDOORS both a storey of flats (storey) and any other floor (floor) are
     a fine grid laid over the walls that stand there now, rec.walls: the very
     walls the player bumps into, so furniture you have moved is in it too.
     It is laid a little at a time (more), and a way keeps to the middle of
     doors and passages. Nothing here ever asks the planner for a plan;
   - every bed, sofa, dining chair, stove, desk and bathroom door of a flat is
     a SPOT to use, with the place on the floor one gets to it from (spots);
   - between storeys the way is known without any plan (stairs).
   ========================================================================= */
"use strict";
var LVS = globalThis.LVS || (globalThis.LVS = {});

LVS.LocalsNav = (function () {
  var BODY = 0.26, WIDE = 0.46, HEAD = 1.62, R2 = Math.SQRT2;      // a body's half width, the elbow room it likes, how tall a spot takes you to be
  function now() { return typeof performance === "undefined" ? Date.now() : performance.now(); }
  function segD(ax, az, bx, bz, x, z) { var dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }
  function crosses(ax, az, bx, bz, cx, cz, dx, dz) { var d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(d) < 1e-9) return false; var t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d; return t > 0 && t < 1 && u >= 0 && u <= 1; }
  function frame(q) { var c = Math.cos(q.a), s = Math.sin(q.a); function F(u, v) { return [q.x - s * u + c * v, q.z + c * u + s * v]; } F.inv = function (x, z) { x -= q.x; z -= q.z; return [-s * x + c * z, c * x + s * z]; }; return F; }

  /* a heap of numbers, the smallest first: for both searches */
  function Heap() { this.v = []; this.k = []; this.n = 0; }
  Heap.prototype.put = function (k, v) { var i = this.n++, V = this.v, K = this.k; while (i) { var p = (i - 1) >> 1; if (V[p] <= v) break; V[i] = V[p]; K[i] = K[p]; i = p; } V[i] = v; K[i] = k; };
  Heap.prototype.take = function () { var V = this.v, K = this.k, out = K[0], m = --this.n, v = V[m], k = K[m], i = 0; this.at = V[0]; for (;;) { var a = 2 * i + 1; if (a >= m) break; if (a + 1 < m && V[a + 1] < V[a]) a++; if (V[a] >= v) break; V[i] = V[a]; K[i] = K[a]; i = a; } V[i] = v; K[i] = k; return out; };

  /* ================= the footpaths ================= */
  var net = null;
  function street(json) {                          // null: none (another place, whose own aren't here yet)
    if (!json) net = null; if (!json || json.v !== 1 || !json.nodes || !json.edges) return false; if (net && net.json === json) return true;
    var n = json.nodes.length / 2, X = new Float64Array(n), Z = new Float64Array(n), L = [], E = [], i, a, b; for (i = 0; i < n; i++) { X[i] = json.nodes[i * 2] / 10; Z[i] = json.nodes[i * 2 + 1] / 10; L.push([]); }
    for (i = 0; i + 2 < json.edges.length; i += 3) { a = json.edges[i]; b = json.edges[i + 1]; if (a < 0 || b < 0 || a >= n || b >= n || a === b) continue; var e = [a, b, !!json.edges[i + 2], Math.hypot(X[a] - X[b], Z[a] - Z[b])]; L[a].push([b, e[3], e[2]]); L[b].push([a, e[3], e[2]]); E.push(e); }
    net = { json: json, n: n, X: X, Z: Z, L: L, E: E, doors: json.doors || {}, len: json.len || {}, memo: new Map(), tag: [], D: new Float64Array(n + 2), from: new Int32Array(n + 2) }; return true;
  }
  // a building's street door, from its id (place + ":b" + cm + "_" + cm), in place coordinates
  function doorAt(rec) { var q = /:b(-?\d+)_(-?\d+)$/.exec(rec || ""); return q ? { x: q[1] / 100, z: q[2] / 100 } : null; }
  // the ways on to the net from an end: [[node, metres, x, z (where on the footpath), crossing], ...]
  function onto(N, q) {
    if (q.rec && N.doors[q.rec] !== undefined) { var k = N.doors[q.rec], d = doorAt(q.rec) || { x: N.X[k], z: N.Z[k] }; return { x: d.x, z: d.z, L: [[k, Math.hypot(d.x - N.X[k], d.z - N.Z[k]), d.x, d.z, false]] }; }
    var p = q.rec ? doorAt(q.rec) : q; if (!p || typeof p.x !== "number") return null; var best = null, bd = 60, i; for (i = 0; i < N.E.length; i++) { var e = N.E[i]; if (e[2]) continue; var ax = N.X[e[0]], az = N.Z[e[0]], dx = N.X[e[1]] - ax, dz = N.Z[e[1]] - az, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1))), x = ax + dx * t, z = az + dz * t, m = Math.hypot(x - p.x, z - p.z); if (m < bd) { bd = m; best = { e: e, t: t, x: x, z: z }; } }
    return best && { x: p.x, z: p.z, e: best.e, t: best.t, L: [[best.e[0], bd + best.t * best.e[3], best.x, best.z, false], [best.e[1], bd + (1 - best.t) * best.e[3], best.x, best.z, false]] };
  }
  function route(a, b) {
    var N = net, id; if (!N || !a || !b) return null; id = [a, b].map(function (q) { return q.rec || Math.round(q.x * 4) + "," + Math.round(q.z * 4); }).join("|"); if (N.memo.has(id)) return N.memo.get(id);
    var r = search(N, onto(N, a), onto(N, b)); if (N.memo.size > 400) N.memo.delete(N.memo.keys().next().value); N.memo.set(id, r); return r;
  }
  function search(N, A, B) {
    if (!A || !B) return null; var D = N.D, F = N.from, H = new Heap(), i, end = -1, best = 1e9, goal = {}, pts, g; D.fill(1e9); F.fill(-1);
    var by = Math.hypot(A.x - B.x, A.z - B.z) < 1.5; if (by || A.e && A.e === B.e) { pts = [{ x: A.x, z: A.z, cross: false }]; if (!by) pts.push({ x: A.L[0][2], z: A.L[0][3], cross: false }, { x: B.L[0][2], z: B.L[0][3], cross: false }); pts.push({ x: B.x, z: B.z, cross: false }); return done(pts); }      // along one stretch of footpath
    B.L.forEach(function (q) { if (goal[q[0]] === undefined || goal[q[0]][1] > q[1]) goal[q[0]] = q; }); A.L.forEach(function (q) { if (q[1] < D[q[0]]) { D[q[0]] = q[1]; F[q[0]] = -1; H.put(q[0], q[1] + Math.hypot(N.X[q[0]] - B.x, N.Z[q[0]] - B.z)); } });
    while (H.n) { var c = H.take(); if (H.at >= best) break; if (H.at > D[c] + Math.hypot(N.X[c] - B.x, N.Z[c] - B.z) + 1e-6) continue; if (goal[c] && D[c] + goal[c][1] < best) { best = D[c] + goal[c][1]; end = c; } for (i = 0; i < N.L[c].length; i++) { var e = N.L[c][i], v = D[c] + e[1] + (e[2] ? 4 : 0); if (v < D[e[0]] - 1e-9) { D[e[0]] = v; F[e[0]] = c; H.put(e[0], v + Math.hypot(N.X[e[0]] - B.x, N.Z[e[0]] - B.z)); } } }
    if (end < 0) return null; var P = []; for (i = end; i >= 0; i = F[i]) P.push(i); P.reverse(); pts = [{ x: A.x, z: A.z, cross: false }]; g = A.L.filter(function (q) { return q[0] === P[0]; }).sort(function (p, q) { return p[1] - q[1]; })[0]; if (A.e) pts.push({ x: g[2], z: g[3], cross: false });
    P.forEach(function (c, k) { pts.push({ x: N.X[c], z: N.Z[c], cross: k > 0 && N.L[P[k - 1]].some(function (e) { return e[0] === c && e[2]; }) }); }); g = goal[end]; if (B.e) pts.push({ x: g[2], z: g[3], cross: false }); pts.push({ x: B.x, z: B.z, cross: false }); return done(pts);
    function done(L) { var out = [L[0]], len = 0; for (var k = 1; k < L.length; k++) { var o = out[out.length - 1], m = Math.hypot(L[k].x - o.x, L[k].z - o.z); if (m < 0.05 && k < L.length - 1 && !L[k].cross) continue; len += m; out.push(L[k]); } return { pts: out, len: len }; }
  }
  function length(id, what) { var q = net && net.len[id]; return q && typeof q[what] === "number" ? q[what] : null; }

  /* ================= a floor, laid out as a grid ================= */
  function has(P, x, z) { var r = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; }
  function wallsOf(rec, y, b) {                   // what stands in a body's way at this height
    var L = (rec.walls || []).slice(); if (rec.near) { var set = new Set(L); for (var i = Math.floor(b[0] / 2); i <= Math.floor(b[2] / 2); i++) for (var j = Math.floor(b[1] / 2); j <= Math.floor(b[3] / 2); j++) rec.near(i * 2 + 1, j * 2 + 1, y).forEach(function (w) { set.add(w); }); L = Array.from(set); }
    return L.filter(function (w) { return w.on !== false && w.y0 < y + 1.45 && w.y1 > y + 0.06; });
  }
  // soft: [ax, az, bx, bz] to be walked round if there's room (door leaves standing open)
  function Grid(rec, k, soft) {
    var y = rec.base + k * rec.fh, ring = rec.ringAt ? rec.ringAt(k) : rec.rings[0], holes = rec.rings.slice(1), b = [1e9, 1e9, -1e9, -1e9], S = { y: y, k: k, done: false }, W, g, nx, nz, n, D, I, C, cost, from, stamp, tag = 0, tall, F0 = rec.shaft && frame(rec.shaft), F1 = rec.lift && frame(rec.lift);
    ring.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); });
    function* lay() {
      var i, j, t, area = (b[2] - b[0]) * (b[3] - b[1]); g = S.cell = area > 2600 ? 0.2 : area > 1100 ? 0.15 : 0.125; nx = Math.ceil((b[2] - b[0]) / g) + 1; nz = Math.ceil((b[3] - b[1]) / g) + 1; n = nx * nz; D = new Uint8Array(n); I = new Uint8Array(n); W = wallsOf(rec, y, b); tall = W.filter(function (w) { return w.y1 > y + 2.3; }); yield 0;
      for (j = 0; j < nz; j++) {                  // the floor itself, row by row
        var z = b[1] + j * g + 1e-5, X = []; [ring].concat(holes).forEach(function (R) { for (i = 0, t = R.length - 1; i < R.length; t = i++) if ((R[i][1] > z) !== (R[t][1] > z)) X.push((R[t][0] - R[i][0]) * (z - R[i][1]) / (R[t][1] - R[i][1]) + R[i][0]); }); X.sort(function (p, q) { return p - q; });
        for (t = 0; t + 1 < X.length; t += 2) for (i = Math.max(0, Math.ceil((X[t] - b[0]) / g)); i < nx && b[0] + i * g < X[t + 1]; i++) { var x = b[0] + i * g, q = F0 && F0.inv(x, z); if (q && Math.abs(q[0]) < rec.shaft.w / 2 && q[1] > 0 && q[1] < rec.shaft.l) continue; q = F1 && F1.inv(x, z); if (q && Math.abs(q[0]) < 0.9 && q[1] > 0 && q[1] < 1.8) continue; I[j * nx + i] = 1; D[j * nx + i] = 100; } if (j % 4 === 3) yield 1;
      }
      for (t = 0; t < W.length; t++) { put(W[t].ax, W[t].az, W[t].bx, W[t].bz, W[t].t || 0, 0); if (t % 4 === 3) yield 2; } if (soft) soft.forEach(function (q) { put(q[0], q[1], q[2], q[3], 0, BODY * 100 + 1); }); yield 3;
      // the floor one can walk to: from the stairs, the lift, the street door
      C = new Uint8Array(n); var from0 = [], K = []; if (!k) rec.doors.forEach(function (d) { if (!(d.k || 0)) from0.push([d.x - d.nx * 0.7, d.z - d.nz * 0.7]); }); if (F0) from0.push(F0(-rec.shaft.w / 4, -0.62)); if (F1) from0.push(F1(0, -0.62)); S.ways = from0;
      from0.forEach(function (p) { var c = seek(p[0], p[1], 0.6, null, true); if (c >= 0 && !C[c]) { C[c] = 1; K.push(c); } }); if (!K.length) { for (i = 0, t = -1; i < n; i++) if (D[i] >= BODY * 100 && (t < 0 || D[i] > D[t])) t = i; if (t >= 0) { C[t] = 1; K.push(t); } }      // (none: the roomiest place there is)
      t = 0; while (K.length) { var c = K.pop(); [c - 1, c + 1, c - nx, c + nx].forEach(function (e) { if (e >= 0 && e < n && !C[e] && D[e] >= BODY * 100) { C[e] = 1; K.push(e); } }); if (!(++t % 1000)) yield 4; }
      cost = new Float32Array(n); from = new Int32Array(n); stamp = new Int32Array(n);
    }
    function put(ax, az, bx, bz, t, least) { var r = 1 + t, i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - b[0]) / g)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + r - b[0]) / g)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - b[1]) / g)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + r - b[1]) / g)); for (var j = j0; j <= j1; j++) {
      var z = b[1] + j * g, m0 = i0, m1 = i1; if (Math.abs(bz - az) > 0.5) { var q0 = Math.max(0, Math.min(1, (z - r - az) / (bz - az))), q1 = Math.max(0, Math.min(1, (z + r - az) / (bz - az))), xa = ax + (bx - ax) * q0, xb = ax + (bx - ax) * q1; m0 = Math.max(i0, Math.floor((Math.min(xa, xb) - r - b[0]) / g)); m1 = Math.min(i1, Math.ceil((Math.max(xa, xb) + r - b[0]) / g)); }      // (a long slanting wall: only the part of the row near it)
      for (var i = m0; i <= m1; i++) { var c = j * nx + i; if (!I[c]) continue; var d = Math.max(least, Math.floor((segD(ax, az, bx, bz, b[0] + i * g, b[1] + j * g) - t) * 100)); if (d < D[c]) D[c] = d; }
    } }
    function cellX(c) { return b[0] + c % nx * g; } function cellZ(c) { return b[1] + Math.floor(c / nx) * g; }
    function room(x, z) { var i = Math.round((x - b[0]) / g), j = Math.round((z - b[1]) / g); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : D[j * nx + i]; }
    // the nearest cell a body can stand on (and walk to), on this side of the walls
    function seek(x, z, m, ok, any) {
      var i0 = Math.round((x - b[0]) / g), j0 = Math.round((z - b[1]) / g), r = Math.ceil(m / g), L = [], i, j, c, d; for (j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j0 + r); j++) for (i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) { c = j * nx + i; if (D[c] < BODY * 100 || !any && !C[c]) continue; d = Math.hypot(b[0] + i * g - x, b[1] + j * g - z); if (d <= m) L.push([d, c]); }
      L.sort(function (p, q) { return p[0] - q[0]; }); var N = tall.filter(function (w) { return segD(w.ax, w.az, w.bx, w.bz, x, z) < m + 0.1; }); for (i = 0; i < L.length; i++) { c = L[i][1]; if (ok && !ok(cellX(c), cellZ(c))) continue; if (any || !N.some(function (w) { return segD(w.ax, w.az, w.bx, w.bz, x, z) > 0.12 && crosses(x, z, cellX(c), cellZ(c), w.ax, w.az, w.bx, w.bz); })) return c; } return -1;
    }
    S.near = function (p, m, ok) { if (!S.done) return null; var c = seek(p.x, p.z, m || 1.6, ok); return c < 0 ? null : { x: cellX(c), z: cellZ(c) }; };
    // how far from the walls (metres, 1 at most); 0: in one, or not on this floor
    S.room = function (x, z) { return S.done ? room(x, z) / 100 : 0; };
    S.free = function (x, z) { var i = Math.round((x - b[0]) / g), j = Math.round((z - b[1]) / g); return S.done && i >= 0 && j >= 0 && i < nx && j < nz && !!C[j * nx + i]; };
    function straight(x0, z0, x1, z1, least) { var l = Math.hypot(x1 - x0, z1 - z0), m = Math.ceil(l / (g * 0.7)); for (var t = 1; t < m; t++) if (room(x0 + (x1 - x0) * t / m, z0 + (z1 - z0) * t / m) < least) return false; return true; }
    S.straight = function (a, e) { return S.done && straight(a.x, a.z, e.x, e.z, BODY * 100); };
    S.path = function (a, e) {
      if (!S.done || !a || !e) return null; var s = seek(a.x, a.z, 1.6), t = seek(e.x, e.z, 1.6), H, c, i; if (s < 0 || t < 0) return null; if (S.free(a.x, a.z)) a = { x: a.x, z: a.z }; else a = { x: cellX(s), z: cellZ(s) }; e = S.free(e.x, e.z) ? { x: e.x, z: e.z } : { x: cellX(t), z: cellZ(t) }; if (s === t) return [a, e];
      H = new Heap(); tag++; stamp[s] = tag; cost[s] = 0; from[s] = -1; var tx = t % nx, tz = Math.floor(t / nx), far = function (c) { var x = Math.abs(c % nx - tx), z = Math.abs(Math.floor(c / nx) - tz); return x > z ? x + (R2 - 1) * z : z + (R2 - 1) * x; }; H.put(s, far(s));
      while (H.n) { c = H.take(); if (c === t) break; if (H.at > cost[c] + far(c) + 1e-3) continue; for (i = 0; i < 8; i++) { var dx = i < 4 ? (i & 1 ? 0 : i - 1) : (i & 1 ? 1 : -1), dz = i < 4 ? (i & 1 ? i - 2 : 0) : (i < 6 ? -1 : 1), f = c + dz * nx + dx; if (!C[f] || dx && dz && (!C[c + dx] || !C[c + dz * nx])) continue; var w = (dx && dz ? R2 : 1) * (D[f] < WIDE * 100 ? 1 + (WIDE * 100 - D[f]) * 0.12 : 1), v = cost[c] + w; if (stamp[f] !== tag || v < cost[f] - 1e-4) { stamp[f] = tag; cost[f] = v; from[f] = c; H.put(f, v + far(f)); } } }
      if (stamp[t] !== tag) return null; var P = []; for (c = t; c >= 0; c = from[c]) P.push(c); P.reverse(); var pts = P.map(function (q) { return { x: cellX(q), z: cellZ(q), d: D[q] }; }); pts[0].x = a.x; pts[0].z = a.z; pts[pts.length - 1].x = e.x; pts[pts.length - 1].z = e.z;
      // round no more corners than there are; as far from the walls as the way itself kept
      var out = [a]; i = 0; while (i < pts.length - 1) { var j = Math.min(pts.length - 1, i + 90), best = i + 1; for (; j > i + 1; j -= j - i > 24 ? 4 : 1) { var least = WIDE * 100; for (var u = i; u <= j; u++) if (pts[u].d < least) least = pts[u].d; if (straight(pts[i].x, pts[i].z, pts[j].x, pts[j].z, Math.max(BODY * 100, least - 3))) { best = j; break; } } i = best; out.push({ x: pts[i].x, z: pts[i].z }); } return out;
    };
    /* a place of work behind a counter that stands against the wall, all closed in: round the nearer free end of it.
       { pts: [from the floor …, the post], tight: how much of a body's width there isn't room for, at the narrowest } */
    S.behind = function (q) {
      if (!S.done) return null; if (S.free(q.x, q.z)) return { pts: [{ x: q.x, z: q.z }], tight: 0 }; var fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), best = null, n0 = S.near(q, 0.75); if (n0) best = { pts: [n0, { x: q.x, z: q.z }], tight: q.sit ? 0 : 0.2 };
      if (!best) [1, -1].forEach(function (e) { [1.08, 1.3].forEach(function (u) {
        var A = { x: q.x + fz * e * u, z: q.z - fx * e * u }, B = { x: A.x + fx * 0.55, z: A.z + fz * 0.55 }, N = S.near({ x: A.x + fx * 1.05, z: A.z + fz * 1.05 }, 0.7), P, t = 0, i, j; if (!N) return; P = [N, B, A, { x: q.x, z: q.z }]; if (!has(ring, A.x, A.z)) return;
        for (i = 1; i < 4; i++) { var a = P[i - 1], c = P[i]; if (tall.some(function (w) { return crosses(a.x, a.z, c.x, c.z, w.ax, w.az, w.bx, w.bz); })) return; for (j = 0; j < 8 && i < 3; j++) { var x = a.x + (c.x - a.x) * j / 7, z = a.z + (c.z - a.z) * j / 7; W.forEach(function (w) { var d = BODY + (w.t || 0) - segD(w.ax, w.az, w.bx, w.bz, x, z); if (d > t) t = d; }); } }
        if (!best || t < best.tight - 0.01) best = { pts: P, tight: t };
      }); }); return best;
    };
    var run = lay(); S.more = function (ms) { if (S.done) return true; var t0 = now(); do if (run.next().done) { S.done = true; run = null; return true; } while (now() - t0 < (ms === undefined ? 3 : ms)); return false; };
    return S;
  }

  /* ================= a storey of flats ================= */
  // (all looked at in the game with a grown-up on each piece, from above and from the side)
  // body on a bed, from the wall end: where the top of the head goes (h), how high the mattress (lie). On a seat: how far out, how high
  var BED = {
    bed_double: { lie: 0.58, h: 0.2, u: [-0.39, 0.39] }, bed_single: { lie: 0.58, h: 0.2, u: [0] }, bunk: { lie: 0.51, h: 0.18, u: [0] }, cot_charpai: { lie: 0.44, h: 0.12, u: [0], turn: true }      // (its bolster is at the foot end, away from the wall)
  }, SEAT = {
    sofa3: { n: 3, w: 2.02, v: 0.5, seat: 0.44 }, sofa2: { n: 2, w: 1.46, v: 0.5, seat: 0.44 }, armchair: { n: 1, w: 0.84, v: 0.46, seat: 0.44 }
  }, HOB = 0.86, FLOOR = 0.07;
  function storey(rec, k) {
    var Q = rec && rec.fd && rec.fd[k]; if (!Q || !Q.ready || !Q.P || !Q.P.rooms || !Q.P.rooms.length || !Q.P.grid || !rec.walls) return null; if (Q.nav && Q.nav.P === Q.P) return Q.nav;
    var P = Q.P, G = P.grid, c = Math.cos(G.th), s = Math.sin(G.th), leaves = P.items.filter(function (it) { return it.door; }).map(function (it) { var g = it.name === "door_right" ? 0.45 : -0.45, a = at(it, g, 0.08), b = at(it, g, 0.92); return [a.x, a.z, b.x, b.z]; }), S = Grid(rec, k, leaves), memo = {};
    function lab(x, z) { x -= G.x0; z -= G.z0; var i = Math.floor((x * c + z * s - G.u0) * 4), j = Math.floor((z * c - x * s - G.v0) * 4); return i < 0 || j < 0 || i >= G.nx || j >= G.ny ? -1 : G.lab[j * G.nx + i]; }
    S.P = P; S.flats = P.flats; S.roomAt = function (p) { var r = lab(p.x, p.z); return r < 0 ? null : P.rooms[r] || null; }; S.flatAt = function (p) { var r = S.roomAt(p); return r && r.flat || 0; };
    S.spots = function (flat) { if (!S.done) return null; return memo[flat] || (memo[flat] = spots(P, S, flat, lab)); };
    S.meal = function (flat, n) { if (!S.done) return null; var id = flat + "f" + n; return id in memo ? memo[id] : (memo[id] = sitting(P, S, flat, n, lab, leaves.concat(P.items.filter(function (it) { return it.name === "curtain_window"; }).map(function (it) { var a = at(it, -0.6, 0.1), b = at(it, 0.6, 0.1); return [a.x, a.z, b.x, b.z]; })))); };
    S.door = function (flat) { var d = P.doors.filter(function (q) { return q.type === "main" && q.flat === flat; })[0]; return d ? sides(d, function (p) { return S.flatAt(p) === flat; }) : null; };      // its front door: { x, z, inn, out }
    return (Q.nav = S);
  }
  // a point of a piece: u to its left, v out from its origin, as js/03wb-fittings.js builds it
  function at(it, u, v) { var c = Math.cos(it.ry), s = Math.sin(it.ry), m = it.s || 1, mid = it.name === "cot_charpai", x = mid ? it.cx : it.x, z = mid ? it.cz : it.z; return { x: x + (u * c + v * s) * m, z: z + (v * c - u * s) * m }; }
  function sides(d, isIn) { var s = Math.sin(d.a), c = Math.cos(d.a), a = { x: d.x + s * 0.6, z: d.z + c * 0.6 }, b = { x: d.x - s * 0.6, z: d.z - c * 0.6 }, t = isIn(a); return { x: d.x, z: d.z, w: d.w, inn: t ? a : b, out: t ? b : a, yaw: Math.atan2((t ? 1 : -1) * s, (t ? 1 : -1) * c) }; }      // (yaw: looking in)
  function spots(P, S, flat, lab) {
    var out = { bed: [], sofa: [], eat: [], cook: [], desk: [], wash: [], idle: [] }, rooms = {}, main = null; P.rooms.forEach(function (r) { if (r.flat === flat) { rooms[r.id] = r; if (!main && r.type === "hall") main = r; } }); if (!main) main = P.rooms.filter(function (r) { return r.flat === flat; }).sort(function (a, b) { return b.area - a.area; })[0];
    function add(L, p, yaw, o, key) {             // only what can be got to; from: where one stands before and after
      var r = P.rooms[o.room], c = o.c || p, f = S.near(c, o.m || 1.7, r ? function (x, z) { return lab(x, z) === r.id; } : null) || S.near(c, 1.2); if (!f) return null; var q = { x: p.x, z: p.z, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), key: key, kind: o.kind, room: o.room, from: f }; ["lie", "seat", "head", "two", "child", "item", "inn", "door", "food", "top"].forEach(function (n) { if (o[n] !== undefined) q[n] = o[n]; }); L.push(q); return q;
    }
    P.items.forEach(function (it, i) {
      if (it.flat !== flat || it.hide || !rooms[it.room]) return; var m = it.s || 1, up = it.dy || 0, B = BED[it.name], A = SEAT[it.name], e, j;
      if (B) B.u.forEach(function (u, n) { var h = at(it, u, B.turn ? it.hd / m - B.h : B.h), p = at(it, u, B.turn ? it.hd / m - B.h - HEAD / m : B.h + HEAD / m); add(out.bed, p, it.ry + (B.turn ? Math.PI : 0), { room: it.room, kind: it.name, lie: B.lie * m + up, head: h, c: at(it, u, B.turn ? 0.1 : it.hd / m + 0.1), two: B.u.length > 1, item: i }, i + ":" + n); });
      else if (A) for (j = 0; j < A.n; j++) add(out.sofa, at(it, (j - (A.n - 1) / 2) * (A.w - 0.34) / A.n, A.v), it.ry, { room: it.room, kind: it.name, seat: A.seat * m + up, item: i }, i + ":" + j);
      else if (/^dining[46]$/.test(it.name) && !P.items.some(function (q) { return q.name === "dining_chair" && !q.hide && q.room === it.room && Math.hypot(q.cx - it.cx, q.cz - it.cz) < 1.8; })) { var W = it.name === "dining6" ? 1.68 : 1.18, nn = it.name === "dining6" ? 3 : 2; for (e = -1; e < 2; e += 2) for (j = 0; j < nn; j++) add(out.eat, at(it, (j + 0.5 - nn / 2) * (W - 0.1) / nn, e * 0.53), it.ry + (e > 0 ? Math.PI : 0), { room: it.room, kind: it.name, seat: 0.47 * m + up, item: i, food: "table", top: 0.767 * m + up }, i + ":" + (e > 0 ? j : nn + j)); }
      else if (it.name === "dining_chair") add(out.eat, at(it, 0, 0), it.ry, { room: it.room, kind: it.name, seat: 0.47 * m + up, item: i, food: "lap" }, i + ":0");
      else if (it.name === "office_chair") add(out.desk, at(it, 0, 0), it.ry, { room: it.room, kind: it.name, seat: 0.5 * m + up, item: i }, i + ":0");
      else if (it.name === "kitchen_hob" || it.name === "kitchen_sink") { var hv = [HOB, 0.78, 0.7].filter(function (v) { var q = at(it, 0, v / m); return lab(q.x, q.z) === it.room; })[0], ck = hv && add(out.cook, at(it, 0, hv / m), it.ry + Math.PI, { room: it.room, kind: it.name, item: i }, i + ":0"); if (ck && S.free(ck.x, ck.z)) ck.from = { x: ck.x, z: ck.z }; }
    });
    out.cook.sort(function (a, b) { return a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0; });      // (the hob before the sink)
    P.doors.forEach(function (d, i) { if (d.flat !== flat || d.type !== "bath") return; var D = sides(d, function (p) { var r = P.rooms[lab(p.x, p.z)]; return !!r && r.type === "bath"; }), r = lab(D.out.x, D.out.z), b = lab(D.inn.x, D.inn.z), w = P.items.filter(function (q) { return q.room === b && q.name === "washbasin"; })[0], n = S.near(w ? at(w, 0, 0.8) : D.inn, 1.6, function (x, z) { return lab(x, z) === b; }) || D.inn; add(out.wash, D.out, D.yaw, { room: r < 0 ? undefined : r, kind: "bath", m: 0.6, inn: n, door: { x: d.x, z: d.z, a: d.a, w: d.w } }, "w" + i); });
    if (main) idle(out.idle); return out;
    function idle(L) {                            // places to stand about in the living room, apart from each other
      var F = P.faces.filter(function (f) { return f.room === main.id; }), x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, C = [], cx = 0, cz = 0; F.forEach(function (f) { [f.a, f.b].forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }); });
      for (var z = z0; z < z1; z += 0.3) for (var x = x0; x < x1; x += 0.3) if (lab(x, z) === main.id && S.free(x, z)) { C.push({ x: x, z: z, d: S.room(x, z) }); cx += x; cz += z; } if (!C.length) return; cx /= C.length; cz /= C.length;
      var DR = P.doors.filter(function (d) { return d.flat === flat; }); C.forEach(function (q) { q.w = Math.min(q.d, 0.75) - (DR.some(function (d) { return Math.hypot(d.x - q.x, d.z - q.z) < 0.9; }) ? 0.5 : 0); });      // (not in a doorway)
      while (L.length < 6 && C.length) { C.sort(function (a, b) { return b.w - a.w; }); var q = C[0]; if (L.length && q.w < 0.3) break; L.push({ x: q.x, z: q.z, yaw: Math.hypot(cx - q.x, cz - q.z) > 0.4 ? Math.atan2(cx - q.x, cz - q.z) : 0, key: "i" + L.length, kind: "idle", room: main.id, from: { x: q.x, z: q.z } }); C = C.filter(function (e) { return Math.hypot(e.x - q.x, e.z - q.z) >= 0.8; }); }
    }
  }
  /* a meal on the floor for n people: a mat in the living room (else a bedroom) with room for all of them, in two rows facing
     each other or in one, off the furniture, the doorways and the open doors. → spots, each with .mat { x, z, yaw, w, d, v: where
     the pots stand }, or null */
  function sitting(P, S, flat, n, lab, leaves) {
    var R = P.rooms.filter(function (r) { return r.flat === flat && /^(hall|bed|master)/.test(r.type); }).sort(function (a, b) { return (b.type === "hall") - (a.type === "hall") || b.area - a.area; }), D = P.doors.filter(function (d) { return d.flat === flat; }), best = null, SIDE = 0.7;
    var ways = []; if (n > 2) ways.push([Math.ceil(n / 2), 2]); ways.push([n, 1]); if (n === 2) ways.push([1, 2]);
    R.some(function (r) {
      var F = P.faces.filter(function (f) { return f.room === r.id; }), x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; F.forEach(function (f) { [f.a, f.b].forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }); });
      ways.some(function (W) {
        var w = W[0] * SIDE + 0.1, d = W[1] > 1 ? 2.4 : 1.45; for (var t = 0; t < (W[1] > 1 ? 2 : 4); t++) { var a = P.grid.th + t * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); for (var z = z0; z < z1; z += 0.2) for (var x = x0; x < x1; x += 0.2) { var k = fit(x, z, c, s, w, d, r, W); if (k > 0 && (!best || k > best.k + 0.01)) best = { k: k, x: x, z: z, yaw: a, c: c, s: s, w: w, d: d, W: W, r: r }; } } return !!best;
      }); return !!best;
    });
    function fit(x, z, c, s, w, d, r, W) {           // how much room there is round it; 0: none
      var least = 1, i, j, e, nu = Math.ceil(w / 0.22), nv = Math.ceil(d / 0.22); if (lab(x, z) !== r.id || S.room(x, z) < 0.1) return 0;
      for (e = 0; e < W[1]; e++) for (i = 0; i < W[0]; i++) { var a = (i + 0.5 - W[0] / 2) * SIDE, b = W[1] > 1 ? e ? 0.9 : -0.9 : -0.4, h = b + (e ? -0.6 : 0.6); if (S.room(x + a * c + b * s, z - a * s + b * c) < 0.24 || S.room(x + a * c + h * s, z - a * s + h * c) < 0.1) return 0; }
      for (i = 0; i <= nu; i++) for (j = 0; j <= nv; j++) { var u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d, X = x + u * c + v * s, Z = z - u * s + v * c; if (lab(X, Z) !== r.id) return 0; var m = S.room(X, Z); if (m < 0.04) return 0; if (m < least) least = m; if (D.some(function (q) { return Math.hypot(q.x - X, q.z - Z) < 0.6; }) || leaves.some(function (q) { return segD(q[0], q[1], q[2], q[3], X, Z) < 0.12; })) return 0; } return least;
    }
    if (!best) return null; var L = [], M = { x: best.x, z: best.z, yaw: best.yaw, w: best.w, d: best.d, v: best.W[1] > 1 ? 0 : 0.5 }, u, v, e, i;
    for (i = 0; i < n; i++) { e = best.W[1] > 1 && i % 2 ? 1 : -1; var row = best.W[1] > 1 ? i % 2 ? Math.floor(n / 2) : Math.ceil(n / 2) : n, j = best.W[1] > 1 ? i >> 1 : i; u = (j + 0.5 - row / 2) * SIDE; v = best.W[1] > 1 ? e * 0.9 : -0.4; var X = best.x + u * best.c + v * best.s, Z = best.z - u * best.s + v * best.c, f = S.near({ x: X - Math.sin(best.yaw) * -e * 0.3, z: Z - Math.cos(best.yaw) * -e * 0.3 }, 1.4, function (x, z) { return lab(x, z) === best.r.id; }) || S.near({ x: X, z: Z }, 1.4); if (!f) return null; L.push({ x: X, z: Z, yaw: Math.atan2(Math.sin(best.yaw + (e > 0 ? Math.PI : 0)), Math.cos(best.yaw + (e > 0 ? Math.PI : 0))), key: "meal:" + i, kind: "floor", room: best.r.id, seat: FLOOR, from: f, food: "floor", mat: M }); }
    return L;
  }
  // the same spot for somebody of another height (metres): the head stays on the pillow
  function lay(q, tall) { if (!q.head) return { x: q.x, z: q.z }; return { x: q.head.x + Math.sin(q.yaw) * tall, z: q.head.z + Math.cos(q.yaw) * tall }; }

  /* ================= any other floor ================= */
  var floors = typeof WeakMap === "undefined" ? null : new WeakMap();
  function floor(rec, k) {                        // good until the building closes (rec.walls is another list then)
    if (!rec || !rec.walls || rec.solve || !rec.fl || k < 0 || k >= rec.fl) return null; var L = floors.get(rec.walls); if (!L) floors.set(rec.walls, L = {}); if (L[k]) return L[k];
    var S = L[k] = Grid(rec, k); S.roomAt = function () { return null; }; S.flatAt = function () { return 0; }; return S;
  }

  /* ================= between storeys ================= */
  // up by the left flight to the half landing, back by the right one, and across to the next flight
  function stairs(rec, k0, k1) {
    var s = rec && rec.shaft; if (!s || k0 < 0 || k1 < 0 || k0 >= rec.fl || k1 >= rec.fl) return null; var F = frame(s), run = s.l - 1, w = s.w / 4, L = [], k, up = k1 > k0; if (k0 === k1) return L;
    function p(u, v, h) { var q = F(u, v); L.push({ x: q[0], y: rec.base + h * rec.fh, z: q[1], leg: true }); }
    for (k = Math.min(k0, k1); k < Math.max(k0, k1); k++) { p(-w, -0.6, k); p(-w, 0, k); p(-w, run, k + 0.5); p(-w, run + 0.5, k + 0.5); p(w, run + 0.5, k + 0.5); p(w, run, k + 0.5); p(w, 0, k + 1); p(w, -0.6, k + 1); } return up ? L : L.reverse();
  }
  // the street door of a building: a step inside it, a step outside
  function entry(rec) { var d = rec.doors[0]; return { x: d.x, z: d.z, inn: { x: d.x - d.nx * 0.7, z: d.z - d.nz * 0.7 }, out: { x: d.x + d.nx * 0.9, z: d.z + d.nz * 0.9 }, yaw: Math.atan2(-d.nx, -d.nz) }; }

  /* ================= who lives behind which door ================= */
  // (with flats to spare they choose one with beds enough, a sofa being one, with somewhere to sit, and rather one with a table to eat at)
  var SITS = /^(sofa|armchair|diwan)/, TABLE = /^dining/;
  function match(P, families) {
    function count(q, re) { return (P.items || []).filter(function (it) { return it.flat === q.id && !it.hide && re.test(it.name); }).length; }
    // how many of them would have nowhere to sleep: a couple shares a double bed, everybody else wants something of their own
    function short(f, q) { if (!f.members) return 0; var n = f.members.length; if (f.pair && f.pair.length === 2 && count(q, /^bed_double/)) n--; return Math.max(0, n - count(q, /^(bed_|bunk$|cot_|sofa[23])/)); }
    function cost(f, q) { var want = f.bhk !== undefined ? f.bhk : f.home && f.home.bhk !== undefined ? f.home.bhk : 1, c = q.bhk < want ? (want - q.bhk) * 20 : (q.bhk - want) * 10; return more ? c + short(f, q) * 30 + (count(q, SITS) ? count(q, TABLE) ? 0 : 3 : 12) : c; }
    var free = P && P.flats ? P.flats.slice() : [], fams = families || [], more = free.length > fams.length, out = {}, C, best = 1e9, pick = [], cur = [], used = {}; free.sort(function (a, b) { return a.id - b.id; }); C = fams.map(function (f) { return free.map(function (q) { return cost(f, q); }); });
    // the best for all of them together, not first come first served (seldom more than five families to a storey)
    (function go(i, sum) { if (sum >= best) return; if (i >= fams.length || i >= free.length) { best = sum; pick = cur.slice(); return; } C[i].map(function (c, j) { return j; }).sort(function (a, b) { return C[i][a] - C[i][b] || a - b; }).forEach(function (j) { if (used[j]) return; used[j] = 1; cur[i] = j; go(i + 1, sum + C[i][j]); used[j] = 0; }); })(0, 0);
    pick.forEach(function (j, i) { out[fams[i].id] = free[j].id; }); return out;
  }
  // where their name goes: beside the front door at eye height, on the side with a wall to hang it on; else over the number above it
  function plates(rec, k, families) {
    var Q = rec && rec.fd && rec.fd[k], P = Q && Q.ready && Q.P, M; if (!P || !P.signs) return []; M = match(P, families); return (families || []).map(function (f) {
      var id = M[f.id], g = P.signs.filter(function (q) { return q.flat === id; })[0], d = P.doors.filter(function (q) { return q.flat === id && q.type === "main"; })[0]; if (id === undefined || !g || !d) return null; var tx = g.nz, tz = -g.nx, best = null;
      [1, -1, 1.35, -1.35].forEach(function (e) { if (best) return; var u = (e > 0 ? 1 : -1) * (d.w / 2 + 0.24 + (Math.abs(e) - 1)), x = g.x + tx * u, z = g.z + tz * u; if (!P.faces.some(function (q) { var l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), t = ((x - q.a[0]) * (q.b[0] - q.a[0]) + (z - q.a[1]) * (q.b[1] - q.a[1])) / l; var m = P.rooms[q.room]; return !q.y0 && m && !m.flat && q.n[0] * g.nx + q.n[1] * g.nz > 0.97 && t > 0.18 && t < l - 0.18 && segD(q.a[0], q.a[1], q.b[0], q.b[1], x, z) < 0.12; })) return; if (P.items.some(function (q) { return !q.flat && !q.hide && (/^(meters|notice)$/.test(q.name) || q.solid && (LVS.Fittings && LVS.Fittings.NAMES[q.name] || { h: 1 }).h > 1.4) && Math.hypot(q.cx - x, q.cz - z) < q.hw + 0.25; })) return; best = [x, z, 1.5]; });
      if (!best) best = [g.x, g.z, 2.8]; return { flat: id, family: f.id, text: String(f.surname || "").toUpperCase(), x: best[0], y: rec.base + k * rec.fh + best[2], z: best[1], nx: g.nx, nz: g.nz };
    }).filter(Boolean);
  }

  return { street: street, route: route, length: length, storey: storey, floor: floor, stairs: stairs, match: match, lay: lay, entry: entry, plates: plates, BED: BED, SEAT: SEAT, BODY: BODY };
})();
