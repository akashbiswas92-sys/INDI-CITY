/* =========================================================================
   LVS.Classes — 🏫 the classrooms of schools and colleges
   plan(R, k, A, pier) → [classes]: a blackboard on a wall between the
     windows, the teacher's table beside it and rows of wooden benches with
     their desks attached before it, all facing it. Only where the floor is
     clear: never across a doorway, the stairs, the lift or their ways.
   Charts, a map of the world, notices and what is chalked on the board are
   painted here on one picture (no brands), one draw a storey.
   seat(R, k, list): who sits where. Seats and boards the residents of the
     place need (js/06dd-locals.js) are left to them; on the others sit
     figures of the street crowd (js/03zf-streetpeople.js) while there is
     school. q.crowd marks those. A class fills or empties only while nobody
     is there to see it.
   Called by js/03zb-daily.js (furnish) and js/03zd-citylife.js (draw).
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Classes = (function () {
  var PI = Math.PI, MOST = { low: 12, medium: 30, high: 48 }, HOURS = [9.9, 14.5], ROW = 1.12, COL = 1.95, BW = 1.2;

  /* ---------------- where a class fits ---------------- */
  function plan(R, k, A, pier) {
    var out = [], best = [];
    [0.96, 0.72, 0].forEach(function (w0) { if (!best.length) A.slots(1.7).forEach(function (q) {      // (too little wall between the windows for a board: a smaller one, or one on legs before a window)
      var g = pier && w0 && pier(R, k, A, q.x, q.z, w0); if (g && g.no) return; if (g) q = { x: q.x + g.x, z: q.z + g.z, ry: q.ry }; var c = Math.cos(q.ry), s = Math.sin(q.ry), P = function (u, v) { return [q.x + u * c + v * s, q.z - u * s + v * c]; };
      function ok(u, v, m) { var p = P(u, v); return A.ok(p[0], p[1], m); }
      if (![-0.9, 0, 0.9].every(function (u) { return ok(u, 0.8, 0.3) && ok(u, 1.6, 0.3); })) return;
      [[0, -COL, COL, 2.75], [-COL / 2, COL / 2, -COL * 1.5, COL * 1.5, 2.75], [0, -COL, COL, 2.2], [-COL / 2, COL / 2, 2.2]].forEach(function (cols) {
        var L = [], v0 = cols.pop(); cols.forEach(function (u) { for (var r = 0; r < 4; r++) { var v = v0 + r * ROW; if (![[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]].every(function (e) { return ok(u + e[0], v + e[1], 0.22); })) break; L.push([u, v]); } });      // (a row behind another: nothing in between)
        if (L.length < 2) return; if (L.length > 12) L = L.sort(function (a, b) { return a[1] - b[1] || Math.abs(a[0]) - Math.abs(b[0]); }).slice(0, 12); var u0 = -1.2, u1 = 1.2, v1 = 0; L.forEach(function (e) { u0 = Math.min(u0, e[0] - 0.7); u1 = Math.max(u1, e[0] + 0.7); v1 = Math.max(v1, e[1] + 0.6); });
        best.push({ x: q.x, z: q.z, ry: q.ry, at: P, L: L, board: w0 > 0.9 || !pier ? "board" : w0 ? "board2" : "board3", n: L.length - Math.abs(cols[0]) * 0.1 - (v0 < 2.5 ? 1.2 : 0), side: ok(1.45, 1.2, 0.5) ? 1 : ok(-1.45, 1.2, 0.5) ? -1 : 0, box: [u0, u1, v1], has: function (x, z, m) { x -= q.x; z -= q.z; var u = x * c - z * s, v = x * s + z * c; return u > u0 - m && u < u1 + m && v > -m && v < v1 + m; } });
      });
    }); });
    best.sort(function (a, b) { return b.n - a.n; }); best.forEach(function (q) {
      if (out.length >= 3) return; var b = q.box, i, j; for (i = 0; i <= 8; i++) for (j = 0; j <= 8; j++) { var p = q.at(b[0] + (b[1] - b[0]) * i / 8, b[2] * j / 8); if (out.some(function (o) { return o.has(p[0], p[1], 0.6); })) return; } out.push(q);
    });
    return out;
  }

  /* ---------------- a small school divided by hand ----------------
     Its whole floor used to be one room with the stairs and a lift standing in it. In the frame of
     its front door (u along the front, v inwards): walls [u, v, u, v, doors along it], classes
     { u, v: the middle of the board; the class looks along +u }, and what stands by the walls
     [kind, u, v, the way it faces, free on the floor]. Every storey is the same. No lift: four
     storeys of a lane school have stairs only (js/03u-bharat.js leaves it out). */
  var DH = 2.12, SPLIT = { "amritsar:b-11238_-28898": {
    walls: [[-3.1, 0.05, -3.1, 13.55, [[2.3, 3.45], [8.6, 9.75]]], [-9.95, 6.36, -3.1, 6.36, []], [-9.98, 0.05, -9.98, 4.5, [[0.35, 1.35]]]],
    cls: [{ u: -9.88, v: 3.2 }, { u: -9.86, v: 10.05, outer: true }],
    things: [["map", -5, 6.27, [0, -1]], ["chart", -7.6, 6.27, [0, -1]], ["chart", -5, 6.45, [0, 1]], ["notice", -7.4, 6.45, [0, 1]], ["notice", -3.01, 5.1, [1, 0]], ["chart", -3.01, 11.6, [1, 0]], ["books", -8.6, 15.27, [0, -1]], ["books", -2.0, 13.47, [0, -1]], ["cooler", 0.35, 13.47, [0, -1]], ["books", -13.65, 1.5, [1, 0]], ["books", -12.6, 4.4, [0, -1]], ["tdesk", -11.7, 2.4, [1, 0], true]] } };
  function walls(R, A, s, L) {
    var d = R.doors[0], y = A.y, H = A.h, W = function (u, v) { return [d.x + u * d.nz - v * d.nx, d.z - u * d.nx - v * d.nz]; };
    L.forEach(function (w) {
      var a = W(w[0], w[1]), b = W(w[2], w[3]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, ry = Math.atan2(-uz, ux), at = 0, o0 = Math.abs(w[2] - w[0]) > Math.abs(w[3] - w[1]) ? w[0] : w[1];
      function bx(c, t0, t1, y0, y1, th, off) { var m = (t0 + t1) / 2, o = off || 0; s.box(c, a[0] + ux * m - uz * o - A.ox, y + (y0 + y1) / 2, a[1] + uz * m + ux * o - A.oz, t1 - t0, y1 - y0, th, ry); }
      function solid(t0, t1) { if (t1 - t0 < 0.05) return; bx("cream", t0, t1, 0, H, 0.12); bx("sky", t0, t1, 0.1, 1.05, 0.136); bx("teal", t0, t1, 1.05, 1.08, 0.14); bx("concrete", t0, t1, 0, 0.1, 0.15); A.wall(a[0] + ux * (t0 + 0.06), a[1] + uz * (t0 + 0.06), a[0] + ux * (t1 - 0.06), a[1] + uz * (t1 - 0.06), y - 0.1, y + H, 0.06); }
      w[4].forEach(function (g) {       // a doorway: its frame, the wall over it, the leaf folded back inside the class
        var t0 = g[0] - o0, t1 = g[1] - o0; solid(at, t0); at = t1; bx("cream", t0, t1, DH, H, 0.12); bx("wood", t0 - 0.01, t0 + 0.06, 0, DH, 0.18); bx("wood", t1 - 0.06, t1 + 0.01, 0, DH, 0.18); bx("wood", t0, t1, DH - 0.05, DH + 0.03, 0.18); bx("teal", t1 + 0.03, t1 + 0.98, 0.02, DH - 0.06, 0.04, 0.11); bx("brass", t1 + 0.85, t1 + 0.93, 0.98, 1.0, 0.09, 0.13);
      }); solid(at, l);
    });
  }
  /* Ground floors as wide as a market hall: walls that leave a room of a believable size by the street, with doors to what lies
     behind (stores, stairs). Same frame, same walls; nothing that stood there moves, only what would stand in a wall goes. */
  var ROOMY = {
    "jaipur:b19412_13940": [[-21.15, 8.1, -1.3, 8.1, [[-19, -17.9], [-9.9, -8.8], [-3.4, -2.3]]], [-1.3, 0.05, -1.3, 8.1, []], [1.1, 0.05, 1.1, 8.1, []], [1.1, 8.1, 8.6, 8.1, [[2.2, 3.3]]], [8.6, 0.05, 8.6, 8.1, []], [-8.05, 0.05, -8.05, 8.1, []], [-15, 0.05, -15, 8.1, []], [5.45, 16.7, 9.8, 16.7, [[7, 8.1]]]],
    "jaipur:b15610_13972": [[-8.5, 11, 12.45, 11, [[2.1, 3.2]]], [12.45, 0.05, 12.45, 11, [[5.7, 6.8]]]],
    "varanasi:b5032_21294": [[-4.45, 6.3, 11, 6.3, [[2, 3.1]]], [-4.45, 0.05, -4.45, 6.3, []]]
  };
  function divide(R, k, A, s) {
    var L = k ? null : ROOMY[R.id]; if (!L) return null; walls(R, A, s, L); var d = R.doors[0];
    return function (x, z, m) { var X = x - d.x, Z = z - d.z, u = X * d.nz - Z * d.nx, v = -X * d.nx - Z * d.nz; return L.some(function (w) { var a = w[2] - w[0], b = w[3] - w[1], t = Math.max(0, Math.min(1, ((u - w[0]) * a + (v - w[1]) * b) / (a * a + b * b))), along = Math.abs(a) > Math.abs(b) ? u : v; return Math.hypot(u - w[0] - a * t, v - w[1] - b * t) < m || w[4].some(function (g) { return along > g[0] - 0.3 && along < g[1] + 0.3 && Math.hypot(u - w[0] - a * t, v - w[1] - b * t) < 1.5; }); }); };
  }
  function split(R, k, A, s, pier) {
    var Q = SPLIT[R.id]; if (!Q) return null; walls(R, A, s, Q.walls); var d = R.doors[0], W = function (u, v) { return [d.x + u * d.nz - v * d.nx, d.z - u * d.nx - v * d.nz]; }, turn = function (u, v) { return Math.atan2(u * d.nz - v * d.nx, -u * d.nx - v * d.nz); }, y = A.y;
    // the same painted dado round the outer walls, under the windows
    A.ring.forEach(function (a, i) {
      var b = A.ring[(i + 1) % A.ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) return; var ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz, nz = ux, ry = Math.atan2(-uz, ux), at = 0.1; if (!LVS.Interiors.has(A.ring, (a[0] + b[0]) / 2 + nx * 0.2, (a[1] + b[1]) / 2 + nz * 0.2)) { nx = -nx; nz = -nz; }
      function dado(t0, t1) { if (t1 - t0 < 0.05) return; var m = (t0 + t1) / 2; [["sky", 0.1, 0.88, 0.02, 0.075], ["concrete", 0, 0.1, 0.03, 0.08]].forEach(function (q) { s.box(q[0], a[0] + ux * m + nx * q[4] - A.ox, y + (q[1] + q[2]) / 2, a[1] + uz * m + nz * q[4] - A.oz, t1 - t0, q[2] - q[1], q[3], ry); }); }
      R.doors.filter(function (e) { return (e.k || 0) === k; }).map(function (e) { var x = e.x - a[0], z = e.z - a[1]; return Math.abs(x * uz - z * ux) < 0.4 ? x * ux + z * uz : -9; }).filter(function (t) { return t > 0 && t < l; }).sort(function (p, q) { return p - q; }).forEach(function (t) { dado(at, t - 0.68); at = t + 0.68; }); dado(at, l - 0.1);
    });
    var cls = Q.cls.map(function (q) {
      var ry = turn(1, 0), c = Math.cos(ry), e = Math.sin(ry), p = W(q.u, q.v), kind = "board", g = q.outer && pier && pier(R, k, A, p[0], p[1], 0.96); if (g && g.no) { g = pier(R, k, A, p[0], p[1], 0.72); kind = "board2"; if (g && g.no) { g = null; kind = "board3"; } } if (g) p = [p[0] + g.x, p[1] + g.z];
      var P = function (u, v) { return [p[0] + u * c + v * e, p[1] - u * e + v * c]; }, side = -c * d.nx + e * d.nz > 0 ? 1 : -1, off = g ? (W(q.u, q.v)[0] - p[0]) * c - (W(q.u, q.v)[1] - p[1]) * e : 0, L = [];      // (the rows stand in the middle of the room, not of a board that had to move)
      [0, -COL, COL].forEach(function (u) { for (var r = 0; r < 3; r++) L.push([u + off, 2.75 + r * ROW]); });
      return { x: p[0], z: p[1], ry: ry, at: P, L: L, board: kind, n: L.length, side: side, box: [off - COL - 0.7, off + COL + 0.7, 5.6], has: function (x, z, m) { x -= p[0]; z -= p[1]; var u = x * c - z * e, v = x * e + z * c; return Math.abs(u - off) < COL + 0.7 + m && v > -m && v < 5.6 + m; } };
    });
    return { cls: cls, things: Q.things.map(function (q) { var p = W(q[1], q[2]); if (q[0] === "books" && pier) { var g = pier(R, k, A, p[0], p[1], 0.94); if (g && !g.no) p = [p[0] + g.x, p[1] + g.z]; else if (g) return null; } return { kind: q[0], x: p[0], z: p[1], ry: turn(q[3][0], q[3][1]), at: !!q[4] }; }).filter(Boolean) };
  }

  /* ---------------- the pieces ---------------- */
  var BOOK = ["navy", "maroon", "green", "tomato", "teal", "plum"], BAGS = ["blue", "tomato", "teal", "navy", "plum", "green"];
  // a desk and the bench joined to it by the same end boards, as in most schools: whoever sits there looks to -z
  function bench(s, n) {
    var i, W = BW, top = new THREE.BoxGeometry(W, 0.028, 0.36).rotateX(0.13).translate(0, 0.66, -0.2);
    [-1, 1].forEach(function (e) { var x = e * (W / 2 - 0.05); s.box("dark", x, 0.03, 0.02, 0.05, 0.06, 0.9).box("wood", x, 0.34, -0.2, 0.035, 0.6, 0.26).box("wood", x, 0.2, 0.26, 0.035, 0.36, 0.22).box("wood", x, 0.56, 0.42, 0.035, 0.44, 0.045); });
    s.add("wood", top).box("wood", 0, 0.688, -0.415, W, 0.022, 0.09).box("dark", 0, 0.701, -0.395, W - 0.1, 0.004, 0.016).box("wood", 0, 0.47, -0.2, W - 0.12, 0.018, 0.3).box("wood", 0, 0.4, -0.335, W - 0.12, 0.3, 0.018);      // the lid, its pen groove, the shelf for the books, the board before the knees
    s.box("wood", 0, 0.395, 0.18, W, 0.026, 0.13).box("wood", 0, 0.395, 0.325, W, 0.026, 0.13).box("wood", 0, 0.72, 0.425, W, 0.11, 0.022).box("wood", 0, 0.56, 0.425, W, 0.07, 0.02);
    [-0.28, 0.28].forEach(function (u, j) {
      var m = (n * 3 + j * 5) % 7, y = 0.676, t = function (k, w, h, d, z, ry, o) { s.add(k, new THREE.BoxGeometry(w, h, d).rotateY(ry).rotateX(0.13).translate(u + (o || 0), y + h / 2 + (z + 0.2) * -0.13, z)); };
      if (m < 5) { t("paper", 0.3, 0.008, 0.2, -0.17, 0.05 * (m - 2)); t("grey", 0.22, 0.009, 0.004, -0.2, 0.05 * (m - 2), 0.02); t("grey", 0.2, 0.009, 0.004, -0.16, 0.05 * (m - 2), 0.02); } if (m % 2) { t(BOOK[(n + j) % 6], 0.15, 0.028, 0.2, -0.22, 0.2, 0.23 * (j ? 1 : -1)); t(BOOK[(n + j + 2) % 6], 0.14, 0.05, 0.19, -0.22, 0.05, 0.23 * (j ? 1 : -1)); } if (m === 2 || m === 4) t(m > 2 ? "tomato" : "teal", 0.17, 0.025, 0.05, -0.31, 0.1);
      if (m > 0 && m < 6) { s.box(BOOK[(n + j * 3) % 6], u, 0.5, -0.2, 0.2, 0.04, 0.24).box(BOOK[(n + j) % 6], u + 0.01, 0.53, -0.2, 0.19, 0.025, 0.23); }
      if (m === 1 || m === 4 || m === 6) s.lat("glassy", [[0.028, 0], [0.03, 0.15], [0.014, 0.18], [0.014, 0.2]], u * 1.75, 0.68, -0.37, 1, 1, 9).lat("blue", [[0.017, 0.19], [0.017, 0.215], [0, 0.215]], u * 1.75, 0.68, -0.37, 1, 1, 8);
    });
    // a school bag on the floor by the bench, another hung on the end of the desk
    if (n % 3 !== 1) bag(s, n % 2 ? 0.75 : -0.75, 0.02, 0.36, BAGS[n % 6], 0.3); if (n % 4 === 2) bag(s, n % 2 ? -0.67 : 0.67, 0.2, -0.16, BAGS[(n + 3) % 6], PI / 2);
    i = PI; return [W / 2 + 0.02, 0.44, [0.28, 0.24, i], [-0.28, 0.24, i]];
  }
  function bag(s, x, y, z, k, ry) {
    var c = Math.cos(ry), d = Math.sin(ry), at = function (u, v) { return [x + u * c + v * d, z - u * d + v * c]; }, a = at(0, 0), f = at(0, 0.075), h = 0.34; s.ell(k, a[0], y + h * 0.42, a[1], 0.135, h * 0.42, 0.085, 0, ry).ell(k, a[0], y + h * 0.75, a[1], 0.12, h * 0.25, 0.075, 0, ry).box(k, a[0], y + 0.06, a[1], 0.24, 0.12, 0.14, ry).ell("ink", f[0], y + 0.12, f[1], 0.09, 0.085, 0.03, 0, ry);
    var p = at(-0.04, 0), q = at(0.04, 0); s.tube("ink", [[p[0], y + h * 0.95, p[1]], [a[0], y + h * 1.1, a[1]], [q[0], y + h * 0.95, q[1]]], [0.008, 0.008], 6, 5);
  }
  // the teacher's table (it faces the class, +z) with the register, chalk and a small globe; the chair behind it
  function table(s, n) {
    s.box("wood", 0, 0.755, 0, 1.2, 0.03, 0.62).box("wood", 0, 0.5, 0.27, 1.08, 0.48, 0.02).box("wood", -0.42, 0.66, -0.05, 0.3, 0.15, 0.5).box("brass", -0.42, 0.66, -0.305, 0.08, 0.015, 0.012); [[-0.55, -0.26], [0.55, -0.26], [-0.55, 0.26], [0.55, 0.26]].forEach(function (q) { s.box("dark", q[0], 0.37, q[1], 0.05, 0.74, 0.05); });
    s.box("maroon", -0.12, 0.785, -0.05, 0.34, 0.03, 0.24, 0.08).box("paper", -0.12, 0.79, -0.05, 0.325, 0.022, 0.235, 0.08).box("navy", -0.42, 0.79, 0.1, 0.2, 0.04, 0.26, -0.2).box("green", -0.42, 0.825, 0.1, 0.18, 0.03, 0.24, 0.1).box("paper", 0.18, 0.79, -0.12, 0.12, 0.035, 0.07); [0, 1, 2, 3].forEach(function (i) { s.box("white", 0.14 + i * 0.026, 0.812, -0.12, 0.012, 0.012, 0.06); });
    s.lat("dark", [[0.075, 0], [0.075, 0.012], [0.015, 0.03], [0.012, 0.08]], 0.42, 0.77, 0.04, 1, 1, 14).ell("blue", 0.42, 0.95, 0.04, 0.1, 0.1, 0.1).ell("lime", 0.445, 0.97, 0.065, 0.07, 0.065, 0.065).ell("lime", 0.385, 0.93, 0.005, 0.06, 0.07, 0.07).ring("brass", 0.42, 0.95, 0.04, 0.112, 0.005, 0, 0.4); s.lat("steel", [[0.03, 0], [0.034, 0.1]], 0.02, 0.77, 0.18, 1, 1, 10);
    if (!s.fit("dining_chair", 0.05, 0, -0.6, 0, n)) s.box("wood", 0.05, 0.45, -0.6, 0.42, 0.04, 0.42).box("wood", 0.05, 0.75, -0.8, 0.42, 0.5, 0.03); return [0.62, 0.42];
  }
  // the board: slate in a wooden frame, a ledge with chalk and a duster, the clock over it; what is written on it is a card
  function board(s, n, bare) {
    if (!bare && !s.prop("clock", 0.62, 2.36, 0.04, 0)) s.lat("white", [[0, 0], [0.15, 0], [0.15, 0.03]], 0.62, 2.3, 0.04, 1, 1, 18);
    s.box("wood", 0, 1.5, 0.025, 1.9, 1.02, 0.045); card(s, n % 2 ? "sums" : "words", 0, 1.5, 0.05, 1.8, 0.92); s.box("wood", 0, 0.975, 0.075, 1.82, 0.025, 0.13).box("dark", -0.6, 1.005, 0.085, 0.15, 0.035, 0.06).box("sheet", -0.6, 0.992, 0.085, 0.15, 0.012, 0.062); [0, 1, 2, 3, 4].forEach(function (i) { s.box(i % 3 ? "white" : i ? "yellow" : "pink", 0.2 + i * 0.09, 0.995, 0.09, 0.05, 0.012, 0.012, i * 0.7); }); return [0.95, 0.2];
  }
  function small(s, n) { var t = s.t.clone(); s.t.multiply(new THREE.Matrix4().makeTranslation(0, 0.36, 0).scale(new THREE.Vector3(0.75, 0.76, 1))); board(s, n); s.t.copy(t); return [0.72, 0.2]; }
  function legs(s, n) { var t = s.t.clone(), i; s.t.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.16)); board(s, n, true); s.t.copy(t); for (i = -1; i < 2; i += 2) s.box("wood", i * 0.86, 0.98, 0.15, 0.06, 1.96, 0.05).box("wood", i * 0.86, 0.04, 0.22, 0.06, 0.06, 0.42).box("dark", i * 0.86, 0.02, 0.4, 0.05, 0.04, 0.05); s.box("wood", 0, 0.42, 0.15, 1.7, 0.05, 0.03); return [0.95, 0.4]; }
  function framed(s, name, w, h, y, k) { s.box(k || "wood", 0, y, 0.012, w + 0.07, h + 0.07, 0.022); card(s, name, 0, y, 0.025, w, h); return [w / 2 + 0.04, 0.06]; }
  // paper on two rods, hung from a nail
  function chart(s, name, w, h) { var y = 1.62; [1, -1].forEach(function (e) { s.tube("dark", [[-w / 2 - 0.03, y + e * h / 2, 0.02], [w / 2 + 0.03, y + e * h / 2, 0.02]], [0.012, 0.012], 1, 6); }); s.tube("ink", [[-w * 0.35, y + h / 2, 0.015], [0, y + h / 2 + 0.11, 0.008], [w * 0.35, y + h / 2, 0.015]], [0.003, 0.003, 0.003], 2, 3); card(s, name, 0, y, 0.022, w, h); return [w / 2 + 0.04, 0.06]; }
  var FOUR = ["letters", "tables", "sky", "plant"];
  function pieces(IT, FREE) {
    IT.board = board; IT.board2 = small; IT.board3 = legs; FREE.bench2 = bench; FREE.tdesk = table; IT.map = function (s) { return chart(s, "world", 1.44, 0.9); }; IT.notice = function (s) { return framed(s, "notes", 1.28, 0.8, 1.5); };
    IT.chart = function (s, n) { chart2(s, FOUR[n % 4], -0.36); chart2(s, FOUR[(n + 1) % 4], 0.36); return [0.7, 0.06]; };
    function chart2(s, name, x) { var t = s.t.clone(); s.t.multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)); chart(s, name, 0.6, 0.84); s.t.copy(t); }
  }

  /* ---------------- the picture they are all on ---------------- */
  var CELL = { words: [0, 0, 512, 256], sums: [512, 0, 512, 256], world: [0, 256, 512, 320], notes: [512, 256, 512, 320], letters: [0, 576, 256, 358], tables: [256, 576, 256, 358], sky: [512, 576, 256, 358], plant: [768, 576, 256, 358] }, mat = null;
  function card(s, name, x, y, z, w, h) { (s.c || (s.c = [])).push([name, new THREE.Matrix4().makeTranslation(x, y, z).scale(new THREE.Vector3(w, h, 1)).premultiply(s.t)]); }
  // all the cards of a storey as one mesh
  function cards(L) {
    var P = [], N = [], U = [], I = [], v = new THREE.Vector3(), n = new THREE.Vector3(); L.forEach(function (q) { var c = CELL[q[0]], b = P.length / 3; n.set(0, 0, 1).transformDirection(q[1]); [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(function (e) { v.set(e[0], e[1], 0).applyMatrix4(q[1]); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push((c[0] + 1 + (e[0] + 0.5) * (c[2] - 2)) / 1024, 1 - (c[1] + 1 + (0.5 - e[1]) * (c[3] - 2)) / 1024); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); var m = new THREE.Mesh(g, picture()); m.receiveShadow = true; m.userData.noEdit = true; m.name = "class-cards"; return m;
  }
  function picture() {
    if (mat) return mat; var cv = document.createElement("canvas"), g; cv.width = cv.height = 1024; g = cv.getContext("2d"); Object.keys(CELL).forEach(function (k) { var c = CELL[k]; g.save(); g.beginPath(); g.rect(c[0], c[1], c[2], c[3]); g.clip(); g.translate(c[0], c[1]); PAINT[k](g, c[2], c[3]); g.restore(); });
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat = new THREE.MeshStandardMaterial({ map: t, color: 0xb4b4b4, roughness: 0.85 }); mat.name = "class-cards"; mat.userData.keep = true; return mat;
  }
  var FONT = "'Noto Sans Devanagari','Noto Sans',system-ui,sans-serif", HAND = "'Segoe Print','Comic Sans MS','Noto Sans Devanagari',cursive";
  function word(g, t, x, y, px, c, f, al) { g.fillStyle = c; g.font = (f || "600 ") + px + "px " + (f && f.indexOf("hand") === 0 ? "" : FONT); g.textAlign = al || "left"; g.textBaseline = "middle"; g.fillText(t, x, y); }
  function chalk(g, t, x, y, px, c, al) { g.fillStyle = c || "rgba(240,242,235,.88)"; g.font = "500 " + px + "px " + HAND; g.textAlign = al || "left"; g.textBaseline = "middle"; g.fillText(t, x, y); }
  function slate(g, w, h) { var i, r = rng(5); g.fillStyle = "#1d3b30"; g.fillRect(0, 0, w, h); for (i = 0; i < 26; i++) { var x = r() * w, y = r() * h, a = 40 + r() * 90, q = g.createRadialGradient(x, y, 2, x, y, a); q.addColorStop(0, "rgba(225,235,225,.055)"); q.addColorStop(1, "rgba(225,235,225,0)"); g.fillStyle = q; g.fillRect(x - a, y - a, a * 2, a * 2); } }      // (wiped with a duster many times)
  function line(g, L, c, w, shut) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); L.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (shut) g.closePath(); g.stroke(); }
  function sheet(g, w, h, c, title, tc) { g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = tc; g.lineWidth = 3; g.strokeRect(7, 7, w - 14, h - 14); word(g, title, w / 2, 28, 22, tc, "700 ", "center"); }
  function round(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // the lands, much simplified, as rings of [longitude, latitude]
  var LANDS = [[[-168, 66], [-125, 70], [-95, 72], [-80, 64], [-62, 58], [-66, 45], [-76, 35], [-81, 26], [-90, 30], [-97, 22], [-87, 15], [-80, 8], [-105, 20], [-117, 33], [-124, 47], [-150, 60]], [[-45, 60], [-22, 70], [-30, 82], [-60, 80], [-52, 68]], [[-80, 8], [-60, 9], [-35, -7], [-48, -27], [-64, -42], [-70, -54], [-74, -40], [-70, -18], [-81, -4]], [[-10, 36], [-9, 44], [2, 50], [8, 57], [6, 62], [22, 71], [60, 70], [100, 77], [140, 73], [178, 67], [160, 60], [140, 54], [128, 42], [121, 37], [121, 28], [108, 20], [106, 10], [100, 14], [103, 2], [96, 17], [88, 22], [80, 15], [77.5, 8], [73, 18], [67, 25], [57, 26], [51, 24], [58, 20], [44, 12], [35, 28], [34, 35], [26, 39], [18, 40], [12, 45], [3, 42]], [[-16, 14], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -5], [35, -22], [27, -34], [18, -34], [12, -16], [9, 4], [-8, 5]], [[114, -22], [131, -12], [142, -11], [153, -26], [148, -38], [131, -32], [116, -35]], [[96, 5], [106, -6], [116, -8], [106, -3]], [[110, 1], [118, 6], [117, -3], [111, -3]], [[131, 32], [141, 38], [143, 44], [138, 35]], [[-5, 50], [1, 52], [-3, 58], [-6, 56]], [[44, -16], [50, -15], [47, -25]], [[172, -35], [178, -38], [168, -46]], [[80, 9], [82, 7], [80, 6]], [[132, -2], [150, -9], [138, -7]]];
  var PAINT = {
    words: function (g, w, h) {
      slate(g, w, h); chalk(g, "आज का पाठ : पानी का चक्र", 24, 30, 23); chalk(g, "Date: Monday", w - 20, 26, 14, "rgba(240,242,235,.7)", "right"); line(g, [[22, 48], [w - 24, 47]], "rgba(240,242,235,.5)", 2);
      chalk(g, "1. The sun warms the sea.", 26, 78, 19); chalk(g, "2. Water rises as vapour.", 26, 108, 19); chalk(g, "3. It cools into clouds.", 26, 138, 19); chalk(g, "4. Rain fills the rivers.", 26, 168, 19); chalk(g, "Homework: draw it!", 26, 214, 20, "rgba(247,222,120,.9)");
      var y = "rgba(247,222,120,.9)", b = "rgba(160,205,235,.9)", i; g.strokeStyle = y; g.lineWidth = 2.5; g.beginPath(); g.arc(470, 84, 15, 0, 7); g.stroke(); for (i = 0; i < 8; i++) line(g, [[470 + Math.cos(i * 0.785) * 20, 84 + Math.sin(i * 0.785) * 20], [470 + Math.cos(i * 0.785) * 28, 84 + Math.sin(i * 0.785) * 28]], y, 2);
      g.strokeStyle = "rgba(240,242,235,.85)"; g.beginPath(); g.arc(330, 100, 13, 2, 5); g.arc(350, 90, 17, 3.4, 6); g.arc(373, 101, 13, 4.6, 7.8); g.closePath(); g.stroke(); for (i = 0; i < 4; i++) line(g, [[334 + i * 12, 124], [330 + i * 12, 140]], b, 2); line(g, [[300, 196], [330, 152], [352, 180], [372, 160], [400, 200]], "rgba(240,242,235,.8)", 2.5); g.strokeStyle = b; g.beginPath(); for (i = 0; i <= 40; i++) g.lineTo(396 + i * 2.6, 208 + Math.sin(i * 0.8) * 3); g.stroke(); line(g, [[446, 196], [444, 150]], b, 2); line(g, [[438, 160], [444, 148], [450, 160]], b, 2); chalk(g, "sea", 440, 228, 14, b);
    },
    sums: function (g, w, h) {
      slate(g, w, h); chalk(g, "गणित · Fractions", 24, 28, 23); line(g, [[22, 46], [w - 24, 46]], "rgba(240,242,235,.5)", 2); [["1", "2", "+", "1", "4", "=", "3", "4"], ["2", "3", "−", "1", "6", "=", "1", "2"]].forEach(function (q, j) { var y = 92 + j * 72; [[0, 40], [3, 118], [6, 196]].forEach(function (e) { chalk(g, q[e[0]], e[1], y - 15, 22, null, "center"); line(g, [[e[1] - 14, y + 1], [e[1] + 14, y]], "rgba(240,242,235,.85)", 2.5); chalk(g, q[e[0] + 1], e[1], y + 18, 22, null, "center"); }); chalk(g, q[2], 79, y, 24, null, "center"); chalk(g, "=", 157, y, 24, null, "center"); });
      chalk(g, "7 × 8 = 56", 270, 80, 22); chalk(g, "9 × 6 = 54", 270, 112, 22); chalk(g, "144 ÷ 12 = ?", 270, 144, 22, "rgba(247,222,120,.9)"); g.strokeStyle = "rgba(240,242,235,.85)"; g.lineWidth = 2.5; g.beginPath(); g.arc(452, 196, 36, 0, 7); g.stroke(); line(g, [[416, 196], [488, 196]], "rgba(240,242,235,.85)", 2.5); line(g, [[452, 160], [452, 232]], "rgba(240,242,235,.85)", 2.5); g.fillStyle = "rgba(235,150,160,.55)"; g.beginPath(); g.moveTo(452, 196); g.arc(452, 196, 34, -PI / 2, PI); g.fill(); line(g, [[290, 228], [370, 228], [290, 176]], "rgba(160,205,235,.9)", 2.5, true); chalk(g, "3", 278, 202, 16); chalk(g, "4", 328, 242, 16); chalk(g, "5", 340, 194, 16); chalk(g, "Copy into your notebooks", 24, 236, 16, "rgba(240,242,235,.75)");
    },
    world: function (g, w, h) {
      var X = function (l) { return 16 + (l + 180) / 360 * (w - 32); }, Y = function (l) { return 44 + (84 - l) / 144 * (h - 62); }, C = ["#d9b25f", "#e6e3d8", "#8db36a", "#cf8f6a", "#d8c25a", "#b68cc0"], i; g.fillStyle = "#e9dfc3"; g.fillRect(0, 0, w, h); g.fillStyle = "#9cc8d8"; g.fillRect(16, 44, w - 32, h - 62); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; for (i = -150; i < 180; i += 30) { g.beginPath(); g.moveTo(X(i), 44); g.lineTo(X(i), h - 18); g.stroke(); } for (i = -30; i < 84; i += 30) { g.beginPath(); g.moveTo(16, Y(i)); g.lineTo(w - 16, Y(i)); g.stroke(); }
      LANDS.forEach(function (L, j) { g.beginPath(); L.forEach(function (q, i) { var p = L[(i + 1) % L.length], x = X((q[0] + p[0]) / 2), y = Y((q[1] + p[1]) / 2); if (i) g.quadraticCurveTo(X(q[0]), Y(q[1]), x, y); else g.moveTo(x, y); }); g.quadraticCurveTo(X(L[0][0]), Y(L[0][1]), X((L[0][0] + L[1][0]) / 2), Y((L[0][1] + L[1][1]) / 2)); g.closePath(); g.fillStyle = C[j % 6]; g.fill(); g.strokeStyle = "rgba(70,60,45,.7)"; g.lineWidth = 1.4; g.stroke(); });
      line(g, [[16, Y(0)], [w - 16, Y(0)]], "rgba(180,50,40,.7)", 1.5); g.strokeStyle = "#5d4a2c"; g.lineWidth = 2; g.strokeRect(16, 44, w - 32, h - 62); word(g, "THE WORLD   संसार", w / 2, 24, 22, "#5d3a1c", "700 ", "center"); [["PACIFIC", -140, 5], ["ATLANTIC", -35, 25], ["INDIAN", 78, -22]].forEach(function (q) { word(g, q[0], X(q[1]), Y(q[2]), 11, "#2f6b86", "600 ", "center"); });
    },
    notes: function (g, w, h) {
      g.fillStyle = "#2f5a43"; g.fillRect(0, 0, w, h); var r = rng(9), i; for (i = 0; i < 900; i++) { g.fillStyle = "rgba(0,0,0," + r() * 0.09 + ")"; g.fillRect(r() * w, r() * h, 2, 2); } word(g, "सूचना · NOTICE BOARD", w / 2, 22, 20, "#f3e6b8", "700 ", "center");
      [["Time table", 24, 46, 150, 118, "#fbf8ec", 0], ["Sports day", 192, 44, 116, 146, "#f6d365", 0.03], ["Lost: 1 umbrella", 326, 52, 160, 88, "#fdfbf4", -0.02], ["Tree planting", 26, 186, 134, 112, "#cfe6c1", -0.03], ["Science fair", 182, 210, 146, 92, "#f5c6b8", 0.02], ["Holiday list", 346, 158, 136, 142, "#fbf8ec", 0.015]].forEach(function (q, j) { g.save(); g.translate(q[1], q[2]); g.rotate(q[6]); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(3, 4, q[3], q[4]); g.fillStyle = q[5]; g.fillRect(0, 0, q[3], q[4]); word(g, q[0], q[3] / 2, 18, 14, "#30221a", "700 ", "center"); g.fillStyle = "rgba(50,50,60,.55)"; if (j === 1) { round(g, 58, 84, 26, "#c8452a"); round(g, 58, 84, 16, "#f3e6c4"); } else if (j === 3) { g.fillStyle = "#6b4a2a"; g.fillRect(62, 74, 8, 30); round(g, 66, 62, 24, "#3f8a3f"); } else if (!j) { for (i = 0; i < 6; i++) for (var e = 0; e < 5; e++) { g.fillStyle = ["#d8e6f2", "#f7e3bd", "#dff0d4", "#f3d3d3"][(i * 3 + e) % 4]; g.fillRect(10 + i * 22, 34 + e * 16, 20, 14); } } else for (i = 0; i < (q[4] - 40) / 12; i++) g.fillRect(12, 36 + i * 12, (q[3] - 24) * (0.6 + r() * 0.4), 3); round(g, q[3] / 2, 4, 4, "#c02a2a"); g.restore(); });
    },
    letters: function (g, w, h) { sheet(g, w, h, "#fbf3d5", "वर्णमाला", "#8c2f1c"); ["अ", "आ", "इ", "ई", "उ", "ऊ", "ए", "ऐ", "ओ", "औ", "क", "ख", "ग", "घ", "च", "छ", "ज", "झ", "ट", "ठ"].forEach(function (c, i) { var x = 18 + i % 4 * 56, y = 50 + (i >> 2) * 59; g.fillStyle = ["#f6c9b0", "#cfe2b6", "#bcd9ea", "#f3dd94", "#dcc7e6"][(i + (i >> 2)) % 5]; g.fillRect(x, y, 52, 54); word(g, c, x + 26, y + 28, 30, "#33231a", "700 ", "center"); }); },
    tables: function (g, w, h) { sheet(g, w, h, "#e4eef6", "पहाड़े  2 – 9", "#1d4a78"); for (var i = 2; i < 10; i++) { var x = 14 + (i - 2) % 4 * 58, y = 48 + (i > 5 ? 152 : 0); g.fillStyle = i % 2 ? "#ffffff" : "#d3e2ef"; g.fillRect(x, y, 55, 146); for (var j = 1; j < 11; j++) word(g, i + "×" + j + "=" + i * j, x + 4, y + 10 + (j - 1) * 14, 10.5, j % 2 ? "#a02c22" : "#22405e", "700 "); } },
    sky: function (g, w, h) { sheet(g, w, h, "#0f1c3a", "सौर मंडल · Our Sun's family", "#f3d98b"); g.save(); g.beginPath(); g.rect(10, 44, w - 20, h - 54); g.clip(); var r = rng(3), i; for (i = 0; i < 70; i++) round(g, r() * w, r() * h, r() * 1.2, "rgba(255,255,255,.7)"); round(g, w / 2, h + 30, 78, "#f7b733"); round(g, w / 2, h + 30, 62, "#fde08a"); [["#b9a48c", 5], ["#e3c27a", 8], ["#4f8fd0", 8], ["#c8563a", 6], ["#d8a87a", 19], ["#e2c98f", 16], ["#9fd6d8", 11], ["#4b6fd0", 11]].forEach(function (q, i) { var R = 92 + i * 31, a = -PI / 2 + [0.5, -0.55, 0.2, -0.3, 0.34, -0.3, 0.27, -0.06][i], x = w / 2 + Math.cos(a) * R, y = h + 30 + Math.sin(a) * R; g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.beginPath(); g.arc(w / 2, h + 30, R, PI, 0); g.stroke(); round(g, x, y, q[1], q[0]); if (i === 5) { g.strokeStyle = "#cbb27a"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 27, 7, -0.3, 0, 7); g.stroke(); } }); g.restore(); },
    plant: function (g, w, h) { sheet(g, w, h, "#eef5e2", "पौधे के भाग · A plant", "#2f6b2c"); g.fillStyle = "#a9794a"; g.fillRect(12, 250, w - 24, h - 264); line(g, [[128, 250], [130, 190], [126, 130], [128, 96]], "#3f8a3f", 7); [[1, 200], [-1, 176], [1, 150]].forEach(function (q) { g.fillStyle = "#5aa84a"; g.beginPath(); g.moveTo(128, q[1]); g.quadraticCurveTo(128 + q[0] * 30, q[1] - 34, 128 + q[0] * 62, q[1] - 20); g.quadraticCurveTo(128 + q[0] * 36, q[1] + 8, 128, q[1]); g.fill(); }); for (var i = 0; i < 8; i++) round(g, 128 + Math.cos(i * 0.785) * 18, 84 + Math.sin(i * 0.785) * 18, 11, "#e0567a"); round(g, 128, 84, 11, "#f3c43a"); [[-1, 40], [1, 46], [-1, 72], [1, 66]].forEach(function (q) { line(g, [[128, 250], [128 + q[0] * q[1] * 0.4, 280], [128 + q[0] * q[1], 316 - q[1] * 0.3]], "#e8d7b0", 3); }); [["flower · फूल", 164, 74], ["leaf · पत्ती", 176, 164], ["stem · तना", 24, 214], ["root · जड़", 176, 330]].forEach(function (q) { word(g, q[0], q[1], q[2], 13, "#30402a", "700 "); }); }
  };
  function rng(s) { s = (s * 7919 + 13) % 2147483647 || 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ---------------- who sits there ---------------- */
  function rgb(h) { return [h >> 16, h >> 8, h].map(function (v) { return Math.pow((v & 255) / 255, 2.2); }); }
  var SHIRT = [0xf2f2ec, 0xe9edf2, 0xbcd0e6, 0xd8c6a0, 0xa9c0a4, 0xd9a9a9, 0xf0e3b0, 0x8fb0c8], DARK = [0x1f2a44, 0x2a3350, 0x3a3f4a, 0x5a4636], SAREE = [0xa03a4a, 0x2f7a6a, 0x3f5f9a, 0xb87a30];
  // most girls bareheaded with a plait, in a kurta and salwar; some with a scarf, of another colour than the kurta
  function girlOf(r, c, b) { var scarf = r() < 0.2, h = LVS.StreetPeople && LVS.StreetPeople.kind("kurti"), q = { kind: scarf ? "girl" : "kurti", face: scarf ? 15 : r() < 0.5 ? 12 : 13, top: scarf ? rgb([0x5f7fae, 0x7a9a86, 0xb08a9a][r() * 3 | 0]) : c, bottom: b, trim: b, skin: 0.2 + r() * 0.5, size: 0.96 + r() * 0.12, wide: 1 }; if (!scarf) q.size *= 1.24 / (h && h.h || 1.58); return q; }
  function seat(R, k, seats) {
    var L = LVS.Locals && LVS.Locals.schooled ? LVS.Locals.schooled(R.id, k) : { pupils: 0, teachers: 0 }, D = (R.pupils || (R.pupils = {}))[k] = { on: null, t: 0, who: [] }, r = rng(Math.round(Math.abs(R.doors[0].x * 3 + R.doors[0].z * 5)) + k * 31 + 1), all = seats.map(function (q, i) { q.crowd = false; return { q: q, i: i, h: r() }; }).sort(function (a, b) { return a.h - b.h; });
    var keep = L.pupils ? Math.min(all.length, L.pupils + 4) : 0, near = all.filter(function (e) { return !L.teachers || e.q.cls < L.teachers; }); near.slice(0, keep).forEach(function (e) { e.keep = true; });      // (left free for the children who live here, in the classes their teachers teach)
    all.forEach(function (e) { if (e.keep || e.h > (SPLIT[R.id] ? 0.7 : 0.86)) return; e.q.crowd = true; var girl = r() < 0.5, c = rgb(SHIRT[r() * SHIRT.length | 0]), b = rgb(DARK[r() * DARK.length | 0]); D.who.push({ x: e.q.x, z: e.q.z, y: e.q.y + (e.q.h || 0.41), yaw: e.q.yaw, move: "sit", who: girl ? girlOf(r, c, b) : { kind: "boy", face: 14, top: c, bottom: b, trim: b, skin: 0.25 + r() * 0.5, size: 0.96 + r() * 0.12, wide: 1 } }); });
    (R.posts || []).filter(function (q) { return q.k === k && /^board/.test(q.kind); }).forEach(function (q, i) { if (i < L.teachers) return; q.crowd = true; var w = r() < 0.6, c = rgb(SAREE[r() * 4 | 0]); D.who.unshift({ x: q.x, z: q.z, y: q.y, yaw: q.yaw, move: "talk", ph: r(), who: { kind: w ? "saree" : "office", face: w ? 10 : (r() * 8 | 0), top: w ? rgb(0xe4c980) : rgb(0xdfe6ee), bottom: w ? c : rgb(0x2c3a52), trim: rgb(0xc9992e), skin: 0.45, size: 1, wide: 1 } }); });
  }
  var hour = null;
  // into the street crowd: the classes of the storey you are on (or look in at from the street), in school hours
  function draw(C, ox, oz) {
    var e = LVS.Bharat.eye(), I = LVS.Interiors, P = LVS.Population, now = P.gameNow(), h = P.hourNow(), jump = hour === null || Math.abs(now - hour) > 20, want = h >= HOURS[0] && h < HOURS[1], most = MOST[LVS.Quality.effective()] || 16, i; hour = now;
    I.live().forEach(function (R) {
      if (!R.pupils || !R.group) return; var inn = I.has(R.ringAt ? R.ringAt(0) : R.rings[0], e.x, e.z), d = R.doors[0], near = inn || Math.hypot(d.x - e.x, d.z - e.z) < 18;
      Object.keys(R.pupils).forEach(function (k) { var D = R.pupils[k], y = R.base + k * R.fh; if (D.on === null || jump || !near) D.on = want; if (!D.on || Math.abs(y - e.y) > R.fh * 0.7 && !(+k === 0 && !inn)) return; for (i = 0; i < D.who.length && i < most; i++) { var q = D.who[i]; C.add(q.who, q.x - ox, q.y, q.z - oz, q.yaw, q.move, q.move === "talk" ? now * 0.3 + q.ph : 0, true); } });
    });
  }
  if (LVS.Daily && LVS.Daily._pieces) pieces(LVS.Daily._pieces.IT, LVS.Daily._pieces.FREE);
  return { plan: plan, split: split, divide: divide, small: function (id) { return !!SPLIT[id]; }, cards: cards, seat: seat, draw: draw };
})();
