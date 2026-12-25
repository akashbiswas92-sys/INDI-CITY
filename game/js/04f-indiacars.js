/* =========================================================================
   🚗🚓🚑🚌 The four-wheelers of LVS.Fleet (js/04e-indiafleet.js), after the
   photos: hatchback, saloon, electric fastback, compact SUV, big SUV, the
   square jeep-like ones, MPV, pick-up, Ambassador, the old and new kaali-
   peeli, police cars of four cities, an army jeep, two ambulances, and
   buses (Delhi's low-floor, electric, Kolkata's painted one, a coach, a
   country bus).
   A body is one smooth skin worked out from a few curves along its length
   (height, waist, width…); lamps, grilles, handles, glass and door lines
   are laid on that skin, so everything follows its shape.
   ========================================================================= */
"use strict";
(function () {
  var FL = LVS.Fleet, K = FL.kit, cv = K.cv, lerp = K.lerp, clamp = K.clamp, sstep = K.sstep, grid = K.grid, normals = K.normals;
  var PROF = [[0, 0.9], [0.06, 0.955], [0.2, 0.985], [0.42, 1], [0.66, 0.995], [0.72, 0.99], [0.8, 0.965], [1, 0.945]];

  var CR = 0.79;                                  // where the shoulder line runs, sill 0 … waist 1
  // the curves of a modern car, sharpened: full width nearly to the ends (the nose bows instead), a higher, blunter bonnet edge
  function dress(S) {
    S.dressed = 1; var L2 = S.L / 2, W = Math.max.apply(null, S.wid.map(function (q) { return q[1]; })), g = S.gA, up = S.brow === undefined ? 0.05 : S.brow;
    S.wid = S.wid.map(function (q) { var e = (Math.abs(q[0]) - (L2 - 0.75)) / 0.75; return e > 0 ? [q[0], Math.max(q[1], W * (q[0] > 0 ? 1 - 0.13 * e * e : 1 - 0.09 * e * e) - (e > 0.98 ? 0.035 : 0))] : q; });
    function lift(k) { return k.map(function (q) { return q[0] > g ? [q[0], q[1] + up * sstep(g, L2 - 0.2, q[0])] : q; }); }
    S.top = lift(S.top); S.belt = lift(S.belt);
  }

  /* ---------------- the skin ---------------- */
  function Skin(S) {
    var o = this, L2 = S.L / 2; this.S = S;
    var mod = S.mod = S.mod === undefined ? S.kx === undefined && !S.prof : S.mod;       // a modern, sculpted body (the square old ones keep their flat sheets)
    if (mod && !S.dressed) dress(S);
    var top = cv(S.top), belt = cv(S.belt), wid = cv(S.wid), bot = cv(S.bot), prof = cv(S.prof || PROF), nose = cv(S.nose || 0), tail = cv(S.tail || 0), crown = cv(S.crown || 0.07), tum = S.tum === undefined ? 0.36 : S.tum, pB = prof(1), P = 2.6, Q = S.q || 2, kx = S.kx === undefined ? 0.27 : S.kx, kr = S.kr === undefined ? 0.15 : S.kr;
    this.top = top; this.belt = belt; this.wid = wid; this.bot = bot; this.R = S.R; this.ra = S.ra || S.R + 0.055;
    this.cant = function (z) { return Math.max(belt(z) + 0.004, top(z) - crown(z)); };
    var cant = this.cant;
    var arcs = [S.axF, S.axR].concat(S.axM ? [S.axM] : []), ra0 = this.ra, scl = mod ? S.sculpt === undefined ? 1 : S.sculpt : 0;
    // the side: a hard shoulder line with a hollow under it, the sill tucked in, the metal swelling round the wheels
    this.xs = function (y, z) {
      var t = clamp((y - bot(z)) / (belt(z) - bot(z)), 0, 1), x = wid(z) * prof(t); if (!scl) return x;
      var end = sstep(L2, L2 - 0.5, Math.abs(z)), h = t < CR ? -0.021 * Math.pow(sstep(CR - 0.34, CR, t) * (1 - sstep(CR - 0.1, CR, t)) * 2.1, 1) - 0.012 * sstep(0.1, 0.3, t) * (1 - sstep(0.3, 0.62, t)) : -0.016 * sstep(CR, CR + 0.05, t) * (1 - sstep(0.93, 1, t));
      var f = 0; arcs.forEach(function (az) { var d = Math.hypot(z - az, y - S.R); f = Math.max(f, 1 - sstep(ra0 + 0.025, ra0 + 0.17, d)); });
      return x + scl * (h * end * (1 - f) + 0.014 * f);
    };
    var bulge = S.bulge || 0.012;
    this.xu = function (y, z) { var b = belt(z), c = cant(z), t = clamp((y - b) / Math.max(0.05, c - b), 0, 1); return wid(z) * pB - tum * (y - b) + (c - b > 0.15 ? bulge * Math.sin(t * Math.PI) : 0); };
    this.xc = function (z) { return o.xu(cant(z), z); };
    // the bonnet is flatter than the roof, with a raised middle between two creases
    var PZ = function (z) { return mod && z > S.gA ? lerp(P, 4.2, sstep(S.gA, S.gA + 0.22, z)) : P; };
    this.yr = function (s, z) {
      var c = cant(z), y = c + Math.max(0, top(z) - c) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), PZ(z))), 1 / Q); if (!mod || z <= S.gA) return y; var a = Math.abs(s), k = sstep(S.gA, S.gA + 0.25, z) * sstep(L2 - 0.03, L2 - 0.4, z);
      return y + k * scl * (0.011 * (1 - sstep(0.52, 0.6, a)) - 0.007 * sstep(0.6, 0.66, a) * (1 - sstep(0.7, 0.92, a)));
    };
    this.half = function (y, z) { if (y > top(z) || y < bot(z) - 1e-6) return -1; if (y <= belt(z)) return o.xs(y, z); var c = cant(z); if (y <= c) return o.xu(y, z); var k = clamp((y - c) / Math.max(1e-5, top(z) - c), 0, 1); return o.xc(z) * Math.pow(Math.max(0, 1 - Math.pow(k, Q)), 1 / PZ(z)); };
    var f0 = S.axF + this.ra + 0.02, r0 = S.axR - this.ra - 0.02;
    // the ends lean and bow: the bumper stands out, the bonnet's edge draws back, seen from above it curves
    this.warp = function (x, y, z) { if (z > f0) { var a = (z - f0) / (L2 - f0); a = a * a * (3 - 2 * a); return z + a * (nose(y) - kx * x * x); } if (z < r0) { var b = (r0 - z) / (r0 + L2); b = b * b * (3 - 2 * b); return z - b * (tail(y) - kr * x * x); } return z; };
    this.front = function (x, y) { var a = mod ? L2 - 0.32 : 0, b = L2, ax = Math.abs(x), k; if (o.half(y, L2 - 1e-4) >= ax) return o.warp(x, y, L2); for (k = 0; k < 15; k++) { var m = (a + b) / 2; if (o.half(y, m) >= ax) a = m; else b = m; } return o.warp(x, y, a); };
    this.back = function (x, y) { var a = mod ? 0.12 - L2 : 0, b = -L2, ax = Math.abs(x), k; if (o.half(y, -L2 + 1e-4) >= ax) return o.warp(x, y, -L2); for (k = 0; k < 15; k++) { var m = (a + b) / 2; if (o.half(y, m) >= ax) a = m; else b = m; } return o.warp(x, y, a); };
    this.side = function (z, y) { var q = z, x = 0; for (var k = 0; k < 4; k++) { x = Math.max(0, o.half(y, q)); q = clamp(q + z - o.warp(x, y, q), -L2, L2); } return Math.max(0, o.half(y, q)); };
    // the stations along the body
    var Z = [], i, n = K.hd() ? 60 : 14, hd = K.hd();
    for (i = 0; i <= n; i++) Z.push(L2 * Math.sin((i / n - 0.5) * Math.PI));
    [S.gA, S.gR, S.rR, S.gC].concat(S.keys || []).forEach(function (z) { if (z !== undefined) Z.push(z); });
    for (i = 1; i < (hd ? 8 : 4); i++) { Z.push(lerp(S.gA, S.gR, i / (hd ? 8 : 4))); Z.push(lerp(S.gC, S.rR, i / (hd ? 8 : 4))); }
    var na = hd ? 22 : 10, ra = this.ra; [S.axF, S.axR].concat(S.axM ? [S.axM] : []).forEach(function (az) { for (var j = 0; j <= na; j++) Z.push(az - ra * Math.cos(j / na * Math.PI)); Z.push(az - ra - 0.0009, az + ra + 0.0009); });
    Z.sort(function (a, b) { return a - b; });
    // (a key line wins over a neighbour a hair away)
    var keep = [S.gA, S.gR, S.rR, S.gC, S.axF - ra, S.axF + ra, S.axR - ra, S.axR + ra, S.axF - ra - 0.0009, S.axF + ra + 0.0009, S.axR - ra - 0.0009, S.axR + ra + 0.0009, -L2, L2]; if (S.axM) keep.push(S.axM - ra, S.axM + ra, S.axM - ra - 0.0009, S.axM + ra + 0.0009);
    function key(z) { return keep.some(function (q) { return Math.abs(q - z) < 1e-7; }); }
    var out = []; Z.forEach(function (z) { var l = out[out.length - 1]; if (out.length && z - l < 0.012) { if (z - l < 1e-7) return; if (key(z)) { if (!key(l)) out.pop(); } else return; } out.push(z); }); this.Z = out;
    var AX = [S.axF, S.axR].concat(S.axM ? [S.axM] : []), flat = S.archTop || 1;
    this.low = function (z) { var b = bot(z); AX.forEach(function (az) { var d = Math.abs(z - az); if (d <= ra + 1e-7) b = Math.max(b, S.R + Math.pow(Math.max(0, 1 - Math.pow(d / ra, 2 / flat)), flat / 2) * ra * (S.archH || 1)); }); return b; };
  }
  Skin.prototype.at = function (x, y, z) { return [x, y, this.warp(x, y, z)]; };
  // stations between two z
  Skin.prototype.zs = function (a, b) { return this.Z.filter(function (z) { return z >= a - 1e-7 && z <= b + 1e-7; }); };

  // a strip of the top skin between s0 and s1 (0 the middle, ±1 the edge), over stations zs; inset pushes it in
  function topStrip(sk, zs, ss, inset) { inset = inset || 0; return grid(zs.length - 1, ss.length - 1, function (_a, _b, i, j) { var z = zs[i], s = ss[j]; return sk.at(sk.xc(z) * s * (1 - inset * 0.6), sk.yr(s, z) - inset, z); }); }
  function range(a, b, n, ease) { var o = []; for (var i = 0; i <= n; i++) { var t = i / n; if (ease) t = 0.5 - 0.5 * Math.cos(t * Math.PI); o.push(lerp(a, b, t)); } return o; }

  /* a patch laid on the skin: fn(a, b) → point; Q its four corners (a, b) [low-left, low-right, up-right, up-left] */
  function patch(fn, Q, o) {
    o = o || {}; var hd = K.hd(), nx = o.nx || (hd ? 12 : 4), ny = o.ny || (hd ? 6 : 2), rd = o.r === undefined ? 0.25 : o.r, off = o.off === undefined ? 0.004 : o.off, e = 0.004;
    function ab(u, v) { var q = rd ? K.squircle(u, v, rd) : [u, v]; u = q[0]; v = q[1]; return [lerp(lerp(Q[0][0], Q[1][0], u), lerp(Q[3][0], Q[2][0], u), v), lerp(lerp(Q[0][1], Q[1][1], u), lerp(Q[3][1], Q[2][1], u), v)]; }
    function pt(u, v, d) { var c = ab(u, v), p = fn(c[0], c[1]), a = fn(c[0] + e, c[1]), b = fn(c[0], c[1] + e), ax = a[0] - p[0], ay = a[1] - p[1], az = a[2] - p[2], bx = b[0] - p[0], by = b[1] - p[1], bz = b[2] - p[2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; if (x * o.dir[0] + y * o.dir[1] + z * o.dir[2] < 0) l = -l; return [p[0] + x / l * d, p[1] + y / l * d, p[2] + z / l * d]; }
    // which way round: the same side as dir
    var a = pt(0.5, 0.5, off), b = pt(0.6, 0.5, off), c = pt(0.5, 0.6, off), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    var fl = (uy * wz - uz * wy) * o.dir[0] + (uz * wx - ux * wz) * o.dir[1] + (ux * wy - uy * wx) * o.dir[2] < 0, L = [];
    if (o.ring) {       // only its rim, ring wide (a share of its size)
      var m = hd ? 40 : 16, rg = o.ring, ry = o.ringY || rg; L.push(grid(m, 1, function (t, k) { var s = (t * 4) % 4, q = s < 1 ? [s, 0] : s < 2 ? [1, s - 1] : s < 3 ? [3 - s, 1] : [0, 4 - s]; if (k) { var z = K.squircle(q[0], q[1], o.in === undefined ? 0.3 : o.in); q = [lerp(0.5, z[0], 1 - rg), lerp(0.5, z[1], 1 - ry)]; } return pt(q[0], q[1], off); }, !fl)); return normals(L[0], 50);
    }
    L.push(grid(nx, ny, function (u, v) { return pt(u, v, off); }, fl));
    if (o.skirt) { var n2 = hd ? 28 : 10; L.push(grid(n2, 1, function (t, k) { var s = (t * 4) % 4, q = s < 1 ? [s, 0] : s < 2 ? [1, s - 1] : s < 3 ? [3 - s, 1] : [0, 4 - s]; return pt(q[0], q[1], k ? off - o.skirt : off); }, fl)); }
    return normals(K.join(L), 40);
  }
  // (never farther round the corner than a hand's length: beyond it the lamp ends at the edge)
  function edge(sk, x, y, s) { var in0 = sk.S.mod && s < 0 ? 0.1 : 0.3; if (y > sk.cant(s * (sk.S.L / 2 - in0)) - 0.02) return x; var h = sk.half(Math.min(y, sk.top(s * (sk.S.L / 2 - in0)) - 0.001), s * (sk.S.L / 2 - in0)); return h > 0 ? clamp(x, -h + 0.002, h - 0.002) : x; }
  function fF(sk) { return function (x, y) { x = edge(sk, x, y, 1); return [x, y, sk.front(x, y)]; }; }
  function fB(sk) { return function (x, y) { x = edge(sk, x, y, -1); return [x, y, sk.back(x, y)]; }; }
  function fS(sk, sd) { return function (z, y) { return [sd * sk.side(z, y), y, z]; }; }
  function fT(sk) { return function (x, z) { var c = Math.max(0.05, sk.xc(z)); return [x, sk.yr(clamp(x / c, -1, 1), z), sk.warp(x, sk.top(z), z)]; }; }
  function rectQ(x0, x1, y0, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  function mirror(Q) { return Q.map(function (q) { return [-q[0], q[1]]; }); }
  // a thin line on the skin through points (door gaps, creases, bands)
  function line(fn, pts, w, dir, off) {
    var n = K.hd() ? 9 : 2, all = [], i; for (i = 0; i < pts.length - 1; i++) for (var k = 0; k < n; k++) all.push([lerp(pts[i][0], pts[i + 1][0], k / n), lerp(pts[i][1], pts[i + 1][1], k / n)]); all.push(pts[pts.length - 1]);
    off = Math.max(off || 0.0025, 0.0045); var g = grid(all.length - 1, 1, function (_a, _b, a, b) { var p = all[Math.max(0, a - 1)], q = all[Math.min(all.length - 1, a + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, s = (b - 0.5) * w, r = fn(all[a][0] - dy / l * s, all[a][1] + dx / l * s); return [r[0] + dir[0] * off, r[1] + dir[1] * off, r[2] + dir[2] * off]; });
    var A = g.p, u = [A[6] - A[0], A[7] - A[1], A[8] - A[2]], v = [A[3] - A[0], A[4] - A[1], A[5] - A[2]]; if ((u[1] * v[2] - u[2] * v[1]) * dir[0] + (u[2] * v[0] - u[0] * v[2]) * dir[1] + (u[0] * v[1] - u[1] * v[0]) * dir[2] < 0) for (i = 0; i < g.i.length; i += 3) { var t = g.i[i + 1]; g.i[i + 1] = g.i[i + 2]; g.i[i + 2] = t; }
    return normals(g, 50);
  }

  /* ---------------- the body ---------------- */
  function body(B, S) {
    var sk = new Skin(S), hd = K.hd(), L2 = S.L / 2, zAll = sk.Z, paint = [], paint2 = [], parts, nr = hd ? 10 : 4, ns = hd ? 12 : 5;
    var ys = range(0, 1, ns).concat(hd ? (S.mod ? [0.03, 0.62, 0.7, 0.74, CR - 0.02, CR, CR + 0.012, CR + 0.035, 0.87, 0.97] : [0.03, 0.69, 0.74, 0.97]) : S.mod ? [CR] : []).sort(function (a, b) { return a - b; });
    // sides, sill to waist
    [-1, 1].forEach(function (sd) {
      paint.push(grid(zAll.length - 1, ys.length - 1, function (_a, _b, i, j) { var z = zAll[i], y = Math.max(sk.low(z), lerp(sk.bot(z), sk.belt(z), ys[j])); return sk.at(sd * sk.xs(y, z), y, z); }, sd > 0));
    });
    // bonnet, windscreen, roof, back window, boot
    var W = 0.925, half = range(0, W, nr).concat(hd && S.mod ? [0.52, 0.6, 0.66] : []).sort(function (a, b) { return a - b; }).concat([lerp(W, 1, 0.35), lerp(W, 1, 0.65), lerp(W, 1, 0.85), 1]), full = half.slice().reverse().map(function (s) { return -s; }).concat(half.slice(1)), mid = range(-W, W, nr * 2), eR = half.filter(function (s) { return s >= W - 1e-9; }), eL = eR.slice().reverse().map(function (s) { return -s; });
    var roofTo = S.two ? paint2 : paint, noRoof = S.pickup || S.open;
    if (S.gA < L2 - 0.005) paint.push(topStrip(sk, sk.zs(S.gA, L2), full));
    // the bonnet's flanks between the waist and its edge
    function flank(z0, z1, to) { var zs = sk.zs(z0, z1); if (zs.length < 2) return; [-1, 1].forEach(function (sd) { to.push(grid(zs.length - 1, 3, function (_a, b, i) { var z = zs[i], y = lerp(sk.belt(z), sk.cant(z), b); return sk.at(sd * sk.xu(y, z), y, z); }, sd > 0)); }); }
    flank(S.gA, L2, paint); if (S.gC > -L2 + 0.005) { flank(-L2, S.gC, paint); paint.push(topStrip(sk, sk.zs(-L2, S.gC), full)); }
    var pil = S.pillar || "paint", pilTo = pil === "paint" ? roofTo : (parts = []), zw = sk.zs(S.gR, S.gA), zr = sk.zs(S.rR, S.gR), zb = sk.zs(S.gC, S.rR);
    pilTo.push(topStrip(sk, zw, eR), topStrip(sk, zw, eL));
    B.put(normals(topStrip(sk, zw, mid), 60), "glass:" + (S.tintF || 0.34));
    roofTo.push(topStrip(sk, zr, full)); void noRoof;
    if (S.backGlass === false) roofTo.push(topStrip(sk, zb, full)); else { roofTo.push(topStrip(sk, zb, eR), topStrip(sk, zb, eL)); B.put(normals(topStrip(sk, zb, mid), 60), "glass:" + Math.min(0.86, (S.tint || 0.45) + 0.26)); }
    // black edge painted round the screens
    var fw = function (s, z) { return sk.at(sk.xc(z) * s, sk.yr(s, z), z); };
    B.put(patch(fw, [[-W, S.gA], [W, S.gA], [W, S.gR], [-W, S.gR]], { dir: [0, 0.6, 0.8], ring: 0.055, ringY: 0.12, off: 0.003, in: 0.12 }), "gloss");
    if (S.backGlass !== false) B.put(patch(fw, [[-W, S.gC], [W, S.gC], [W, S.rR], [-W, S.rR]], { dir: [0, 0.5, -0.86], ring: 0.07, ringY: 0.16, off: 0.003, in: 0.2 }), "gloss");
    // the ends: nose and tail closed, bowed as seen from above
    [[L2, 1], [-L2, -1]].forEach(function (E) {
      var z = E[0], rows = ys.map(function (t) { var y = lerp(sk.bot(z), sk.belt(z), t); return [sk.xs(y, z), y]; }); rows.push([sk.xu(sk.cant(z), z), sk.cant(z)]); half.slice().reverse().slice(1).forEach(function (s) { rows.push([sk.xc(z) * s, sk.yr(s, z)]); });
      paint.push(grid(rows.length - 1, hd ? 12 : 4, function (_a, b, i) { return sk.at(rows[i][0] * (b * 2 - 1), rows[i][1], z); }, E[1] > 0));
    });
    // the wheel arches turn in, and dark liners behind them
    [S.axF, S.axR].concat(S.axM ? [S.axM] : []).forEach(function (az) {
      var n = hd ? 22 : 10; [-1, 1].forEach(function (sd) {
        paint.push(grid(n, 1, function (a, b) { var z = az - sk.ra * Math.cos(a * Math.PI), y = sk.low(z); return [sd * (sk.xs(y, z) - b * 0.045), y + b * 0.004, z]; }, sd < 0));
        B.put(normals(grid(n, 2, function (a, b) { var z = az - sk.ra * Math.cos(a * Math.PI), y = sk.low(z), x = b < 0.75 ? lerp(sk.xs(y, z) - 0.03, sk.wid(z) - S.tw - 0.16, b / 0.5) : 0; if (b > 0.75) { x = sk.wid(z) - S.tw - 0.16; y = S.R; } return [sd * x, y + (b > 0.75 ? 0 : 0.006), z]; }, sd < 0), 40), "black");
      });
    });
    B.put(normals(K.join(paint), 34), "paint"); if (paint2.length) B.put(normals(K.join(paint2), 40), "paint2"); if (parts) B.put(normals(K.join(parts), 40), pil);
    // the floor and what hangs under it
    var fy = S.bot0 || sk.bot(0), wi = sk.wid(0) - S.tw - 0.15; B.put(K.box(wi * 2, 0.05, S.L * 0.93), "black", 0, fy + 0.05, 0);
    var uz = zAll.filter(function (_z, i) { return i % 2 === 0 || i === zAll.length - 1; }); B.put(normals(grid(uz.length - 1, 2, function (_a, b, i) { var z = uz[i], arch = sk.low(z) > sk.bot(z) + 0.01, w = arch ? wi : Math.max(0.1, sk.xs(sk.bot(z), z) - 0.004); return sk.at((b * 2 - 1) * w, sk.bot(z) + 0.004, z); }, true), 40), "black");
    if (hd) { if (!S.ev) B.put(K.tube([[0.3, fy - 0.01, 0.4], [0.32, fy - 0.02, -L2 * 0.6], [S.W * 0.55, fy, -L2 + 0.12], [S.W * 0.55, fy, -L2 - 0.0]], 0.026, 8), "rust"); B.put(K.cyl(0.05, S.W * 1.4, 10), "iron", 0, S.R, S.axR); [S.axF, S.axR].forEach(function (a) { B.two(K.cyl(0.06, 0.2, 10), "iron", S.W * 0.55, S.R, a); }); }
    side(B, S, sk); return sk;
  }

  /* the glasshouse: S.win = the slanting lines [z at the waist, z at the roof], and what's between them (glass, paint, black) */
  function side(B, S, sk) {
    var hd = K.hd(), L = S.win, tint = S.tint || 0.45, roofTo = S.two ? "paint2" : "paint";
    function P(l, v, end) {
      var yb = sk.belt(l[0]), yt = sk.cant(l[1]); if (!end) return [lerp(l[0], l[1], v), lerp(yb, yt, v)];
      var h = kink(l); if (v <= h) return [l[0], lerp(yb, sk.cant(l[0]), h ? v / h : 1)]; var z = lerp(l[0], l[1], (v - h) / (1 - h)); return [z, sk.cant(z)];
    }
    // (the first and last line start at the waist, go up to the roof's edge, then follow it)
    function kink(l) { var yb = sk.belt(l[0]), y0 = sk.cant(l[0]), yt = sk.cant(l[1]); return y0 - yb < 0.012 ? 0 : clamp((y0 - yb) / Math.max(0.01, yt - yb), 0, 0.6); }
    [-1, 1].forEach(function (sd) {
      for (var i = 0; i < L.length - 1; i++) (function (a, b, kind, i) {
        var e0 = i === 0 ? 1 : 0, e1 = i === L.length - 2 && S.slope ? 1 : 0;
        function fn(u, v) { var p = P(a, v, e0), q = P(b, v, e1), z = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u); y += v * (sk.cant(z) - lerp(sk.cant(p[0]), sk.cant(q[0]), u)) * (v > 0.999 ? 1 : v); y += (1 - v) * (sk.belt(z) - lerp(sk.belt(p[0]), sk.belt(q[0]), u)) * (1 - v); return [sd * sk.xu(y, z), y, sk.warp(sk.xu(y, z), y, z)]; }
        var nu = hd ? Math.max(3, Math.ceil(Math.abs(a[0] - b[0]) / 0.14)) : 3, nv = hd ? 6 : 3, kk = e1 ? kink(b) : e0 ? kink(a) : 0, vs = range(0, 1, nv), n; if (kk) vs = vs.concat(kk).sort(function (q, w) { return q - w; }); n = normals(grid(nu, vs.length - 1, function (u, _v, _i, j) { return fn(u, vs[j]); }, sd < 0), 60);
        if (kind !== "glass") { B.put(n, kind === "paint" ? roofTo : kind === "body" ? "paint" : kind); return; }
        B.put(n, "glass:" + (i === 0 || S.clearSide ? Math.min(tint, 0.34) + 0.16 : Math.min(0.84, tint + 0.24))); var w = Math.abs(a[0] - b[0]), rg = clamp(0.055 / w, 0.03, 0.2);
        B.put(patch(fn, [[0, 0], [1, 0], [1, 1], [0, 1]], { dir: [sd, 0.2, 0], ring: rg, ringY: 0.13, off: 0.0035, in: S.winR === undefined ? 0.22 : S.winR }), S.frame || "gloss");
      })(L[i], L[i + 1], S.fill[i], i);
      // the waist strip under the glass
      B.put(line(fS(sk, sd), range(L[0][0] - 0.02, L[L.length - 1][0], 10).map(function (z) { return [z, sk.belt(z) - 0.004]; }), 0.02, [sd, 0, 0], 0.006), S.waist || "gloss");
    });
  }

  /* ---------------- things on the skin ---------------- */
  function doors(B, S, sk) {
    if (!K.hd()) return; [-1, 1].forEach(function (sd) {
      var f = fS(sk, sd), D = [sd, 0, 0], yS = sk.bot(0) + (S.sill || 0.1); (S.doors || []).forEach(function (d) {
        var z0 = d[0], z1 = d[1], g = "gap", aF = S.axF - sk.ra - 0.045, aR = S.axR + sk.ra + 0.045, bf = Math.min(z0 + (d[3] || 0), aF), mf = Math.min(z0 + (d[2] || 0), aF + 0.05), br = Math.max(z1 + (d[5] || 0), aR);  B.put(line(f, [[z0, sk.belt(z0)], [mf, lerp(sk.belt(z0), yS, 0.55)], [bf, yS + 0.05], [bf - 0.05, yS], [br + 0.05, yS + (d[4] || 0)], [br, yS + 0.05 + (d[4] || 0)], [lerp(br, z1, 0.6), lerp(yS, sk.belt(z1), 0.5)], [z1, sk.belt(z1)]], 0.0065, D), g);
        var hz = z1 + 0.17, hy = (S.handleY || 0.86) * sk.belt(hz); if (d[6] === 0) return; var x = sk.side(hz, hy);
        B.put(patch(f, rectQ(hz - 0.075, hz + 0.075, hy - 0.03, hy + 0.024), { dir: D, r: 0.7, off: 0.002 }), "black"); B.put(K.rbox(0.022, 0.026, 0.19, 0.009), S.handle || "paint", sd * (x + 0.022), hy + 0.004, hz);
      });
      if (!S.flat && !S.mod) B.put(line(f, [[S.gA + 0.02, sk.belt(S.gA) - 0.01], [Math.min(S.L / 2 - 0.35, S.axF + 0.4), sk.belt(Math.min(S.L / 2 - 0.35, S.axF + 0.4)) - 0.012]], 0.006, D), "gap");          // bonnet gap
      if (S.fuel !== false && sd > 0) B.put(patch(f, rectQ(S.axR - 0.1, S.axR + 0.08, sk.belt(S.axR) - 0.27, sk.belt(S.axR) - 0.1), { dir: D, ring: 0.04, r: 0.3, off: 0.002, in: 0.3 }), "black");
      if (S.crease && !S.mod) B.put(line(f, S.crease, 0.012, D, 0.003), "paint");
    });
  }
  function bend(a, b, c) { return range(0, 1, 6).map(function (t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }); }
  /* the joints between panels: bonnet, bumpers, boot or tailgate */
  function joints(B, S, sk) {
    if (!K.hd() || !S.mod || S.joints === false) return; var L2 = S.L / 2, T = fT(sk), U = [0, 1, 0], w = 0.006, zN = L2 - 0.16, F = fF(sk), Bk = fB(sk);
    // bonnet: across the back under the screen, down both sides, round the nose
    var pts = [], i, xe = function (z) { return sk.xc(z) * 0.93; }; for (i = 0; i <= 10; i++) { var z = lerp(S.gA + 0.05, zN, i / 10); pts.push([xe(z), z]); }
    var nose = range(1, -1, 14).map(function (s) { return [xe(zN) * s, zN + 0.05 * (1 - s * s)]; }); [1, -1].forEach(function (d) { B.put(line(T, pts.map(function (q) { return [q[0] * d, q[1]]; }), w, U, 0.003), "gap"); }); B.put(line(T, nose, w, U, 0.003), "gap"); B.put(line(T, range(1, -1, 10).map(function (s) { return [xe(S.gA + 0.05) * s, S.gA + 0.05]; }), 0.012, U, 0.003), "gap");
    // bumpers meet the wings in a line from the lamp down to the arch
    [1, -1].forEach(function (sd) {
      var f = fS(sk, sd), D = [sd, 0, 0], za = S.axF + sk.ra * 0.8, ya = sk.low(za) + 0.01, zl = L2 - 0.3, yl = lerp(sk.bot(zl), sk.belt(zl), 0.8); if (zl > za) B.put(line(f, bend([za, ya], [lerp(za, zl, 0.35), lerp(ya, yl, 0.95)], [zl, yl]), w, D, 0.003), "gap");
      var zb = S.axR - sk.ra * 0.8, yb = sk.low(zb) + 0.01, zt = -L2 + 0.26, yt = lerp(sk.bot(zt), sk.belt(zt), 0.62); if (zt < zb) B.put(line(f, bend([zb, yb], [lerp(zb, zt, 0.35), lerp(yb, yt, 1)], [zt, yt]), w, D, 0.003), "gap");
    });
    // the back: the bumper's top edge, and the lid's two sides
    var yb0 = lerp(sk.bot(-L2), sk.belt(-L2), 0.42), ye = sk.top(-L2 + 0.02) - 0.03, xb = sk.xs(yb0, -L2) * 0.97, bd = [0, 0, -1]; if (S.backJoint !== false) { B.put(line(Bk, range(-1, 1, 14).map(function (s) { return [s * xb, yb0]; }), w, bd, 0.004), "gap"); [1, -1].forEach(function (s) { B.put(line(Bk, [[s * xb * 0.8, yb0], [s * xb * 0.84, lerp(yb0, ye, 0.5)], [s * xb * 0.82, ye]], w, bd, 0.004), "gap"); }); }
    void F;
  }
  function mirrors(B, S, sk) {
    var z = S.gA - (S.mirZ === undefined ? 0.2 : S.mirZ), y = sk.belt(z) + (S.mirY === undefined ? 0.1 : S.mirY), x = sk.wid(z) * 0.95, big = S.mirBig || 1;
    B.two(K.rbox(0.1, 0.03, 0.05, 0.012), "black", x + 0.02, y - 0.07 * big, z); if (S.mirRound) { B.two(K.cyl(0.07, 0.03, 16), S.mirCol || "chrome", x + 0.1, y, z, 0, Math.PI / 2, 0); B.two(K.cyl(0.064, 0.004, 16), "mirror", x + 0.1, y, z - 0.017, 0, Math.PI / 2, 0); return; }
    B.two(K.rbox(0.19 * (big > 1 ? 0.95 : 1), 0.135 * big, 0.1, 0.04), S.mirCol || "paint", x + 0.13, y, z); B.two(K.rbox(0.165 * (big > 1 ? 0.95 : 1), 0.108 * big, 0.006, 0.003), "mirror", x + 0.132, y, z - 0.05); if (K.hd()) B.two(K.rbox(0.08, 0.014, 0.012, 0.005), "lampL", x + 0.17, y - 0.01, z + 0.05);
  }
  // a headlamp: a dark bowl, projectors, a light strip, a clear lens over all. Q its corners on the nose (left side of the car, +x)
  function headlamp(B, sk, Q, o) {
    o = o || {}; var f = fF(sk), D = [0, 0.1, 1];
    [Q, mirror(Q)].forEach(function (q, k) {
      var s = k ? -1 : 1; B.put(patch(f, q, { dir: D, off: 0.003, r: o.r }), o.bowl || "gloss");
      var cx = 0, cy = 0; Q.forEach(function (c) { cx += c[0] / 4; cy += c[1] / 4; }); var h = Math.abs(Q[3][1] - Q[0][1]), w = Math.abs(Q[1][0] - Q[0][0]);
      (o.eyes || [[-0.2, 0], [0.22, 0]]).forEach(function (e, j) { var x = cx + e[0] * w, y = cy + e[1] * h, r = (o.eyeR || 0.36) * h, z = sk.front(x, y); B.put(K.lathe([[r * 1.12, -0.01], [r * 1.12, 0.012], [r * 0.95, 0.012], [r * 0.6, -0.004], [0, -0.006]], K.hd() ? 22 : 10, 40), "bowl", s * x, y, z, 0, -Math.PI / 2, 0); B.put(K.ball(r * 0.62, r * 0.62, r * 0.4, K.hd() ? 8 : 4), j && o.turn ? "lampL" : "lampHead", s * x, y, z + 0.002); });
      if (o.drl) B.put(patch(f, k ? mirror(o.drl) : o.drl, { dir: D, off: 0.012, r: 0.5, skirt: 0.01 }), "drl");
      if (o.turnQ) B.put(patch(f, k ? mirror(o.turnQ) : o.turnQ, { dir: D, off: 0.01, r: 0.5, skirt: 0.01 }), k ? "lampR" : "lampL");
      if (K.hd()) B.put(patch(f, q, { dir: D, off: 0.02, r: o.r, skirt: 0.018 }), "clear");
    });
  }
  function round(B, sk, x, y, r, o) {        // a round lamp in a chrome ring
    o = o || {}; [-1, 1].forEach(function (s) { var z = sk.front(x, y) + (o.out || 0.005); B.put(K.lathe([[r * 1.2, -0.05], [r * 1.2, 0.01], [r * 1.05, 0.026], [r * 0.98, 0.012]], K.hd() ? 28 : 12, 40), o.ring || "chrome", s * x, y, z, 0, -Math.PI / 2, 0); B.put(K.lathe([[r, 0.008], [r * 0.6, -0.008], [r * 0.2, -0.014], [0, -0.014]], K.hd() ? 24 : 12, 50), "bowl", s * x, y, z, 0, -Math.PI / 2, 0); B.put(K.ball(r * 0.36, r * 0.36, r * 0.24, 8), o.lamp || "lampHead", s * x, y, z + 0.004); if (K.hd()) B.put(K.lathe([[r, 0.014], [r * 0.75, 0.034], [r * 0.4, 0.044], [0, 0.047]], 22, 60), "clear", s * x, y, z, 0, -Math.PI / 2, 0); });
  }
  function tailamp(B, sk, Q, o) {
    o = o || {}; var f = fB(sk), D = [0, 0, -1]; [Q, mirror(Q)].forEach(function (q, k) { B.put(patch(f, q, { dir: D, off: 0.014, r: o.r === undefined ? 0.3 : o.r, skirt: 0.018 }), "lampTail"); if (o.rev) B.put(patch(f, k ? mirror(o.rev) : o.rev, { dir: D, off: 0.017, r: 0.3 }), "lampRev"); if (o.turn) B.put(patch(f, k ? mirror(o.turn) : o.turn, { dir: D, off: 0.017, r: 0.3 }), k ? "lampR" : "lampL"); });
    if (o.sideQ) [-1, 1].forEach(function (s) { B.put(patch(fS(sk, s), o.sideQ, { dir: [s, 0, 0], off: 0.012, r: 0.3, skirt: 0.014 }), "lampTail"); });
  }
  function grille(B, sk, Q, o) {
    o = o || {}; var f = fF(sk), D = [0, 0, 1]; B.put(patch(f, Q, { dir: D, off: 0.004, r: o.r }), "black"); if (o.rim) B.put(patch(f, Q, { dir: D, off: 0.016, ring: o.rimW || 0.07, ringY: (o.rimW || 0.07) * 2.4, in: o.r || 0.25 }), o.rim);
    function at(u, v) { return [lerp(lerp(Q[0][0], Q[1][0], u), lerp(Q[3][0], Q[2][0], u), v), lerp(lerp(Q[0][1], Q[1][1], u), lerp(Q[3][1], Q[2][1], u), v)]; }
    var n = K.hd() ? o.n || 5 : Math.min(o.n || 5, 4), i, t, m = o.bar || "chrome"; for (i = 1; i <= n; i++) { t = i / (n + 1); var w = (o.w || 0.3) / (n + 1) / 2; if (o.v) B.put(patch(f, [at(t - w, 0.08), at(t + w, 0.08), at(t + w, 0.92), at(t - w, 0.92)], { dir: D, off: 0.02, r: 0.4, nx: 2, ny: 3, skirt: 0.018 }), m); else B.put(patch(f, [at(0.04, t - w), at(0.96, t - w), at(0.96, t + w), at(0.04, t + w)], { dir: D, off: 0.018, r: 0.1, nx: K.hd() ? 12 : 4, ny: 1, skirt: 0.016 }), m); }
    if (o.mesh && K.hd()) for (i = 0; i < 13; i++) { t = (i + 0.5) / 13; [[0, 0.09], [0.09, 0]].forEach(function (s) { B.put(patch(f, [at(clamp(t + s[0] - 0.05, 0, 1), 0.06), at(clamp(t + s[0] - 0.036, 0, 1), 0.06), at(clamp(t + s[1] - 0.036, 0, 1), 0.94), at(clamp(t + s[1] - 0.05, 0, 1), 0.94)], { dir: D, off: 0.01, r: 0, nx: 1, ny: 3 }), "clad"); }); }
    if (o.badge) { var c = at(0.5, o.badgeY || 0.55), z = sk.front(c[0], c[1]); B.put(K.lathe([[o.badge, 0], [o.badge, 0.018], [o.badge * 0.86, 0.026], [o.badge * 0.8, 0.018], [0, 0.018]], 24, 40), "chrome", c[0], c[1], z + 0.012, 0, -Math.PI / 2, 0, 1, 0.8, 1); }
  }
  function onF(B, sk, Q, m, o) { B.put(patch(fF(sk), Q, Object.assign({ dir: [0, 0, 1] }, o || {})), m); }
  function onB(B, sk, Q, m, o) { B.put(patch(fB(sk), Q, Object.assign({ dir: [0, 0, -1] }, o || {})), m); }
  function onS(B, sk, Q, m, o) { [-1, 1].forEach(function (s) { B.put(patch(fS(sk, s), Q, Object.assign({ dir: [s, 0, 0] }, o || {})), m); }); }
  // a piece of the livery picture laid on the skin: cell [u0, v0, u1, v1] (v up); it reads the right way on both sides
  function art(B, sk, at, Q, cell, o) {
    o = Object.assign({ r: 0, off: 0.006, nx: K.hd() ? 14 : 5, ny: 3 }, o || {}); function lay(f, dir, flip) { var q = patch(f, Q, Object.assign({ dir: dir }, o)); B.put(K.uv(q, cell, flip !== !!o.mirror), "art"); }
    if (at === "front") lay(fF(sk), [0, 0, 1], false); else if (at === "back") lay(fB(sk), [0, 0, -1], true); else if (at === "top") (cell = [cell[0], cell[3], cell[2], cell[1]], o.off = 0.012 + (o.lift || 0), o.ny = Math.max(o.ny, 8), o.nx = 18, lay(fT(sk), [0, 1, 0], false)); else { var over = function (s) { var f = fS(sk, s); return function (z, y) { return f(z, Math.max(y, sk.low(z) + 0.006)); }; }; if (at !== "right") lay(over(1), [1, 0, 0], true); if (at !== "left") lay(over(-1), [-1, 0, 0], false); }
  }
  // plain lettering or bands for a livery: rows of [text or null, background, ink, font size] → { canvas, cell(i) }
  function sheet(rows, w, h) { return function (canvas) { var c = canvas(w || 1024, (h || 128) * rows.length), g = c.getContext("2d"), H = h || 128, W = w || 1024; rows.forEach(function (r, i) { g.save(); g.beginPath(); g.rect(0, i * H, W, H); g.clip(); g.translate(0, i * H); if (r[1]) { g.fillStyle = r[1]; g.fillRect(0, 0, W, H); } if (typeof r[0] === "function") r[0](g, W, H); else if (r[0]) { g.fillStyle = r[2]; g.font = (r[4] || "800") + " " + (r[3] || H * 0.7) + "px 'Arial Narrow','Roboto Condensed',Arial,'Noto Sans Devanagari',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(r[0], W / 2, H / 2 + H * 0.04, W * 0.96); } g.restore(); }); return c; }; }
  function cell(i, n, u0, u1) { return [u0 || 0, 1 - (i + 1) / n + 0.002, u1 === undefined ? 1 : u1, 1 - i / n - 0.002]; }
  function plates(B, sk, yF, yB, o) {
    o = o || {}; var w = o.sq ? 0.17 : 0.25, h = o.sq ? 0.1 : 0.06, zf = sk.front(0, yF) + 0.034, zb = sk.back(o.xB || 0, yB) - 0.014, k = o.sq ? "plate2" : "plate"; zf = Math.max(zf, sk.front(w, yF) + 0.01) + (o.outF || 0); zb = Math.min(zb, sk.back(w, yB) - 0.01) - (o.outB || 0);
    B.put(K.rbox(0.53, 0.14, 0.014, 0.006), "black", 0, yF, zf - 0.007); B.put(K.quad(0.5, 0.12), "plate", 0, yF, zf + 0.002); B.put(K.rbox(w * 2 + 0.03, h * 2 + 0.02, 0.014, 0.006), "black", o.xB || 0, yB, zb + 0.007); B.put(K.quad(w * 2, h * 2), k, o.xB || 0, yB, zb - 0.002, 0, Math.PI, 0);
    if (K.hd()) [-0.09, 0.09].forEach(function (x) { B.put(K.rbox(0.05, 0.015, 0.03, 0.005), "lampRev", (o.xB || 0) + x, yB + h + 0.03, zb); });
  }
  function clad(B, S, sk, m, h) {            // black plastic round the wheels and along the sills
    m = m || "clad"; var ra = sk.ra, w = h || 0.055, n = K.hd() ? 26 : 12; [S.axF, S.axR].forEach(function (az) { [-1, 1].forEach(function (sd) {
      var f = fS(sk, sd); B.put(normals(grid(n, 3, function (a, b) { var t = a * Math.PI, r = ra - 0.004 + (b > 0.9 ? w : b > 0.5 ? w * 0.85 : 0), z = az - Math.cos(t) * r, y = Math.max(sk.bot(az) - 0.02, S.R + Math.sin(t) * r * (S.archH || 1)); var q = f(clamp(z, -S.L / 2 + 0.02, S.L / 2 - 0.02), Math.max(y, sk.bot(z) + 0.005)); return [q[0] + sd * (b > 0.9 ? 0.0 : b > 0.1 ? 0.016 : 0.016) * (b < 0.1 ? 1 : 1), y, z]; }, sd > 0), 40), m);
    }); });
    var y0 = sk.bot(0) + 0.004; onS(B, sk, rectQ(S.axR + ra + w * 0.6, S.axF - ra - w * 0.6, y0, y0 + (S.sill || 0.1) * 0.95), m, { r: 0, off: 0.012, skirt: 0.012, nx: 12, ny: 3 });
  }
  function rails(B, S, sk, m) { B.two(K.tube([[0, 0, 0], [0, 0.045, 0.09], [0, 0.05, 0.6], [0, 0.045, S.gR - S.rR - 0.32], [0, 0, S.gR - S.rR - 0.2]].map(function (q) { return [0, q[1], q[2]]; }), 0.014, 8), m || "satin", sk.xc((S.gR + S.rR) / 2) * 0.86, sk.yr(0.86, (S.gR + S.rR) / 2) - 0.002, S.rR + 0.1); }
  function wipers(B, S, sk) { if (!K.hd()) return; [[-0.55, 0.05], [0.1, 0.62]].forEach(function (w) { var a = [w[0], S.gA - 0.02], b = [w[1], S.gA - (S.gA - S.gR) * 0.2], f = function (s, z) { return sk.at(sk.xc(z) * s, sk.yr(s, z) + 0.016, z); }, p = f(a[0], a[1]), q = f(b[0], b[1]); B.put(K.tube([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.012, (p[2] + q[2]) / 2 + 0.006], q], 0.007, 5), "black"); }); }
  function fin(B, S, sk) { B.put(K.plate([[-0.09, 0], [0.09, 0], [-0.05, 0.05], [-0.085, 0.055]], 0.035, 40, 0.01), "gloss", 0, sk.top(S.rR + 0.2) - 0.004, S.rR + 0.2); }
  function beaconBar(B, x, y, z, w) {      // the light bar: red to the driver's left, blue to the right, white in the middle
    B.put(K.rbox(w, 0.035, 0.26, 0.012), "black", x, y + 0.03, z); B.two(K.rbox(0.03, 0.05, 0.05, 0.008), "steel", x + w * 0.38, y, z); [[1, "beaconR"], [-1, "beaconB"]].forEach(function (q) { B.put(K.rbox(w * 0.38, 0.09, 0.24, 0.03), q[1], x + q[0] * w * 0.3, y + 0.09, z); if (K.hd()) B.put(K.rbox(w * 0.39, 0.1, 0.25, 0.034), "clear", x + q[0] * w * 0.3, y + 0.09, z); }); B.put(K.rbox(w * 0.2, 0.085, 0.23, 0.02), "white", x, y + 0.088, z);
  }

  /* ---------------- the cabin ---------------- */
  var THEMES = { tan: { a: [0xa85f2e, 0, 0.5, 0], b: [0x8f4d22, 0, 0.55, 0], trim: "dash", liner: "liner", dashB: [0x9c5729, 0, 0.55, 0], accent: "wood" }, beige: { a: [0xc7bba4, 0, 0.62, 0], b: [0xafa189, 0, 0.7, 0], trim: [0xb8ab93, 0, 0.75, 0], liner: "liner", dashB: [0xb8ab93, 0, 0.75, 0], accent: "piano" }, black: { a: [0x1f2023, 0, 0.5, 0], b: [0x8e8f90, 0, 0.6, 0], trim: "dash", liner: "linerDark", dashB: "dashSoft", accent: "satin" }, grey: { a: [0x4e5157, 0, 0.8, 0], b: [0x3b3d42, 0, 0.85, 0], trim: "dash", liner: "liner", dashB: "dashSoft", accent: "satin" }, white: { a: [0xd6d3cc, 0, 0.5, 0], b: [0x44474f, 0, 0.6, 0], trim: "dash", liner: "liner", dashB: [0x5c6068, 0, 0.7, 0], accent: "piano" }, rexine: { a: [0x5a1c17, 0, 0.45, 0], b: [0x4b1713, 0, 0.5, 0], trim: "dash", liner: "liner", dashB: "dash", accent: "dash" }, brown: { a: [0x6b4a30, 0, 0.7, 0], b: [0x573b26, 0, 0.75, 0], trim: "dash", liner: "liner", dashB: "dash", accent: "wood" } };
  function seat(B, T, x, y, z, w, o) {      // y: the cushion's top where you sit, z: the hips
    o = o || {}; var hb = o.back || 0.6, rk = o.rake === undefined ? 0.3 : o.rake, a = T.a, b = T.b, yb = y - 0.02; B.put(K.rbox(w * 0.66, 0.13, 0.5, 0.045), a, x, y - 0.075, z + 0.14, -0.06, 0, 0); [-1, 1].forEach(function (s) { B.put(K.rbox(w * 0.2, 0.16, 0.5, 0.05), b, x + s * w * 0.41, y - 0.06, z + 0.14, -0.06, 0, 0); });
    var c = Math.cos(rk), n = Math.sin(rk), hy = hb / 2; B.put(K.rbox(w * 0.64, hb, 0.12, 0.05), a, x, yb + hy * c, z - 0.16 - hy * n, -rk, 0, 0); [-1, 1].forEach(function (s) { B.put(K.rbox(w * 0.19, hb * 0.86, 0.17, 0.055), b, x + s * w * 0.4, yb + hy * c * 0.92, z - 0.135 - hy * n * 0.92, -rk, 0, 0); });
    if (K.hd()) { for (var k = 0; k < (o.ribs || 4); k++) { var t = 0.2 + k * 0.17; B.put(K.rbox(w * 0.6, 0.008, 0.01, 0.003), b, x, yb + hb * t * c, z - 0.098 - hb * t * n, -rk, 0, 0); B.put(K.rbox(w * 0.6, 0.008, 0.01, 0.003), b, x, y - 0.008, z + 0.02 + k * 0.1); } B.put(K.rbox(w * 0.7, hb * 0.8, 0.03, 0.012), "dash", x, yb + hy * c, z - 0.235 - hy * n, -rk, 0, 0); }
    if (o.head !== false) { var hh = hb + 0.13; B.put(K.rbox(0.25, 0.17, 0.1, 0.045), a, x, yb + hh * c, z - 0.16 - hh * n, -rk * 0.6, 0, 0); if (K.hd()) [-0.055, 0.055].forEach(function (q) { B.put(K.cyl(0.006, 0.12, 6), "steel", x + q, yb + (hb + 0.02) * c, z - 0.16 - (hb + 0.02) * n, 0, 0, Math.PI / 2); }); }
    B.put(K.rbox(w * 0.7, Math.max(0.05, y - 0.13 - (o.floor || 0.3)), 0.4, 0.015), "dash", x, ((y - 0.13) + (o.floor || 0.3)) / 2, z + 0.12);
  }
  function bench(B, T, y, z, w, o) { o = o || {}; var n = o.n || 3, k, sw = w * 2 / n; for (k = 0; k < n; k++) seat(B, T, -w + sw * (k + 0.5), y, z, sw * 1.02, { back: o.back || 0.56, rake: o.rake === undefined ? 0.32 : o.rake, floor: o.floor, head: o.head, ribs: o.ribs }); }
  function cabin(B, S, sk, T, o) {
    if (!K.hd()) { return; } B.inside = 1;
    var fl = S.floor, zF = S.zF, zR = S.zR, y = S.seatY, zA = S.gA, wi = sk.wid(0) * 0.9, zEnd = S.zEnd === undefined ? S.gC + 0.05 : S.zEnd, i;
    // floor carpet, door cards (arm rest, inlay, pocket), sills, headlining, pillars' inside
    var zW = Math.min(zA + 0.1, wall(S)); B.put(K.box(wi * 2, 0.02, zW - zEnd), "carpet", 0, fl, (zW + zEnd) / 2); B.put(K.box(wi * 2.1, sk.belt(zW) - fl - 0.1, 0.02), "carpet", 0, (sk.belt(zW) + fl - 0.1) / 2, zW);
    var zs = range(zEnd, zA + 0.05, 14); [-1, 1].forEach(function (sd) {
      [[0, 0.42, T.trim], [0.42, 0.74, T.a], [0.74, 1.0, T.trim]].forEach(function (r) { B.put(normals(grid(zs.length - 1, 2, function (_a, b, i) { var z = zs[i], yy = lerp(Math.max(fl, sk.low(z) + 0.05 > sk.bot(z) + 0.06 ? sk.low(z) + 0.04 : 0), sk.belt(z) + 0.004, lerp(r[0], r[1], b)); return [sd * Math.max(0.3, Math.min(sk.xs(yy, clamp(z, -S.L / 2 + 0.3, S.L / 2)) - 0.065, wi + 0.02)), yy, z]; }, sd < 0), 40), r[2]); });
      B.put(normals(grid(zs.length - 1, 1, function (_a, b, i) { var z = zs[i]; return [sd * (sk.xs(sk.belt(z), z) - b * 0.075), sk.belt(z) + 0.004, z]; }, sd > 0), 40), T.trim);
      [zF, zR].forEach(function (z) { if (z === undefined || (z === zR && S.noRear)) return; var x = sk.xs(fl + 0.4, z) - 0.1; B.put(K.rbox(0.07, 0.05, 0.42, 0.02), T.a, sd * x, y + 0.17, z + 0.2); B.put(K.rbox(0.02, 0.02, 0.12, 0.006), "chrome", sd * (x + 0.015), y + 0.27, z + 0.34); B.put(K.rbox(0.025, 0.018, 0.5, 0.006), T.accent, sd * (x + 0.028), y + 0.3, z + 0.14); B.put(K.cyl(0.075, 0.012, 18), "black", sd * (x + 0.028), fl + 0.17, z + 0.45); });
      for (i = 0; i < S.win.length - 1; i++) if (S.fill[i] !== "glass") (function (a, b) { B.put(normals(grid(3, 4, function (u, v) { var z = lerp(lerp(a[0], a[1], v), lerp(b[0], b[1], v), u), yy = lerp(sk.belt(z), sk.cant(z), v); return [sd * (sk.xu(yy, z) - 0.05), yy, z]; }, sd > 0), 50), T.liner); })(S.win[i], S.win[i + 1]);
    });
    var zr = sk.zs(S.rR, S.gR); if (zr.length > 1) { var L = topStrip(sk, zr, range(-1, 1, 12), 0.045); for (i = 0; i < L.i.length; i += 3) { var t = L.i[i + 1]; L.i[i + 1] = L.i[i + 2]; L.i[i + 2] = t; } B.put(normals(L, 50), T.liner); }
    // seats
    var wx = S.seatX || wi * 0.46, sw = S.seatW || Math.min(0.54, wi * 0.72); [-1, 1].forEach(function (s) { seat(B, T, s * wx, y, zF, sw, { floor: fl, ribs: 5, back: S.backH || 0.6 }); }); if (zR !== undefined && !S.noRear) bench(B, T, S.seatYR || y + 0.02, zR, wi * 0.9, { floor: fl, n: S.nR || 3, back: S.backR || 0.54 }); (S.rows || []).forEach(function (r) { bench(B, T, r[1], r[0], wi * 0.88, { floor: fl, n: r[2] || 2, back: 0.5 }); });
    // belts
    [-1, 1].forEach(function (s) { var z = zF - 0.32, x = sk.xu(sk.belt(z) + 0.3, z) - 0.06; B.put(K.rbox(0.006, 0.55, 0.045, 0.002), "belt", s * x, sk.belt(z) + 0.06, z, 0.05, 0, 0); B.put(K.rbox(0.03, 0.06, 0.02, 0.006), "red", s * (wx - sw / 2 - 0.02), y - 0.02, zF - 0.02); });
    // the windscreen and back window pillars, lined inside
    [[S.gR, S.gA], S.backGlass === false ? null : [S.gC, S.rR]].forEach(function (q) { if (!q) return; var zz = sk.zs(q[0], q[1]); if (zz.length < 2) return; [[0.9, 0.94, 0.985], [-0.985, -0.94, -0.9]].forEach(function (ss) { var L = topStrip(sk, zz, ss, 0.03); for (i = 0; i < L.i.length; i += 3) { var t = L.i[i + 1]; L.i[i + 1] = L.i[i + 2]; L.i[i + 2] = t; } B.put(normals(L, 50), T.liner); }); });
    dash(B, S, sk, T, o || {}, wx, fl); B.inside = 0;
  }
  function wall(S) { return S.axF - (S.ra || S.R + 0.055) - 0.03; }      // the bulkhead, just behind the front wheels
  function dash(B, S, sk, T, o, wx, fl) {
    var zA = S.gA, yT = sk.belt(zA) + 0.015, zD = S.dashZ || zA - 0.12, d = 0.42, w = sk.wid(zD) * 0.9 - 0.02, y = S.seatY, dx = -wx;
    // its section, windscreen to knees, across the car
    var P = [[zA + 0.12, yT - 0.03], [zD - d * 0.35, yT], [zD - d * 0.62, yT - 0.025], [zD - d * 0.66, yT - 0.07], [zD - d * 0.56, yT - 0.12], [zD - d * 0.6, yT - 0.2], [zD - d * 0.45, yT - 0.32], [zD - d * 0.2, fl + 0.2]], zw = wall(S), ya = S.R + sk.ra + 0.03;
    if (zw < zA + 0.12) P.push([Math.min(zw, zD), fl + 0.12], [Math.min(zw, zD), Math.min(ya, yT - 0.06)], [zA + 0.12, Math.min(ya, yT - 0.06)]); else P.push([zA + 0.12, fl + 0.12]);
    B.put(K.plate(P, w * 2, 30, 0.01), "dash", 0, 0, 0); var zf = zD - d * 0.66;
    B.put(K.rbox(w * 1.9, 0.085, 0.03, 0.014), T.dashB, 0, yT - 0.14, zf + 0.035, 0.1, 0, 0); B.put(K.rbox(w * 1.88, 0.012, 0.02, 0.005), T.accent, 0, yT - 0.092, zf + 0.012);
    var ui = function (r, ww, h, x, yy, z, rx) { B.put(K.rbox(ww + 0.02, h + 0.02, 0.022, 0.008), "piano", x, yy, z + 0.012, -(rx || 0), 0, 0); B.put(K.quad(ww, h, r), "ui", x, yy + 0.0005, z - 0.0015, (rx || 0), Math.PI, 0); };
    var MAP = [0, 0.5, 0.5, 1], DIAL = [0.5, 0.5, 1, 1], AC = [0, 0.25, 0.5, 0.5], BTN = [0.5, 0.25, 1, 0.5], OLD = [0, 0, 0.56, 0.25];
    if (o.screen === "dual") { B.put(K.rbox(0.36, 0.15, 0.05, 0.02), "piano", dx, yT + 0.05, zf + 0.09); ui(DIAL, 0.27, 0.115, dx, yT + 0.055, zf + 0.06, 0.12); ui(MAP, 0.3, 0.125, dx + 0.36, yT + 0.05, zf + 0.055, 0.12); }
    else if (o.screen === "old") { B.put(K.rbox(0.44, 0.14, 0.12, 0.03), "dash", dx + 0.03, yT + 0.02, zf + 0.1); ui(OLD, 0.36, 0.1, dx + 0.03, yT + 0.02, zf + 0.035, 0.1); }
    else { B.put(K.rbox(0.36, 0.15, 0.2, 0.04), "dash", dx, yT + 0.03, zf + 0.15); ui(DIAL, 0.27, 0.11, dx, yT + 0.03, zf + 0.045, 0.14); ui(MAP, 0.24, 0.14, 0, yT + 0.03, zf + 0.03, 0.1); }
    if (o.screen !== "old") { ui(AC, 0.24, 0.052, 0, yT - 0.2, zf + 0.055, 0.1); ui(BTN, 0.24, 0.04, 0, yT - 0.255, zf + 0.07, 0.15); }
    // vents: slats in a frame
    (o.vents || [[-0.17, 0.05, 0.12], [0.17, 0.05, 0.12], [w - 0.1, 0.12, 0.06], [-w + 0.1, 0.12, 0.06]]).forEach(function (v) { B.put(K.rbox(v[1] + 0.02, v[2] + 0.02, 0.02, 0.01), "satin", v[0], yT - 0.12, zf + 0.016); B.put(K.rbox(v[1], v[2], 0.022, 0.006), "black", v[0], yT - 0.12, zf + 0.012); for (var k = 0; k < 3; k++) B.put(K.rbox(v[1] * 0.95, 0.005, 0.01, 0.002), "clad", v[0], yT - 0.12 + (k - 1) * v[2] * 0.28, zf + 0.0); });
    // console, gear lever, hand brake, arm rest, pedals, inside mirror, sun visors
    var cy = fl + 0.2, z1 = zf + 0.05, z0 = S.zF - 0.28; if (o.console !== false) { B.put(K.rbox(0.2, cy - fl, z1 - z0, 0.02), "dash", 0, (cy + fl) / 2, (z1 + z0) / 2); B.put(K.rbox(0.15, 0.012, 0.34, 0.005), T.accent, 0, cy + 0.004, z1 - 0.22); B.put(K.rbox(0.19, 0.09, 0.3, 0.03), T.a, 0, cy + 0.06, S.zF - 0.12); [0.035, -0.035].forEach(function (x) { B.put(K.cyl(0.032, 0.02, 14), "black", x, cy + 0.008, z1 - 0.33, 0, 0, Math.PI / 2); }); }
    var gz = z1 - 0.16, gy = o.console === false ? fl + 0.02 : cy, gh = o.console === false ? 0.42 : 0.15; B.put(K.lathe([[0.05, 0], [0.032, 0.05], [0.012, 0.075]], 12, 50), "dashSoft", 0, gy, gz, 0, 0, Math.PI / 2); B.put(K.tube([[0, gy, gz], [0, gy + gh * 0.6, gz - 0.01], [0, gy + gh, gz - 0.03]], 0.008, 8), "chrome"); B.put(K.rbox(0.045, 0.065, 0.05, 0.02), "gloss", 0, gy + gh + 0.02, gz - 0.034);
    B.put(K.rbox(0.03, 0.03, 0.24, 0.012), "black", -0.075, cy + 0.05, S.zF + 0.1, 0.25, 0, 0); [[0.06, 0.05], [-0.04, 0.06], [-0.13, 0.045]].forEach(function (p) { B.put(K.rbox(p[1], 0.07, 0.012, 0.004), "iron", dx + p[0], fl + 0.13, Math.min(zD, wall(S)) - 0.05, -0.5, 0, 0); });
    var zm = S.gR + 0.06, ym = sk.top(S.gR) - 0.13; B.put(K.rbox(0.22, 0.06, 0.025, 0.012), "black", 0, ym, zm); B.put(K.rbox(0.2, 0.048, 0.004, 0.002), "mirror", 0, ym, zm - 0.014); B.put(K.cyl(0.008, 0.07, 6), "black", 0, ym + 0.05, zm + 0.01, 0, 0, Math.PI / 2); B.two(K.rbox(0.36, 0.012, 0.14, 0.005), T.liner, wx, sk.top(S.gR) - 0.085, S.gR - 0.06, 0.1, 0, 0);
  }

  /* where people sit, from the shape: y the cushion, f the floor (js/04d-traffic.js) */
  function seatsOf(S, W) { var wx = S.seatX || W * 0.9 * 0.46, f = S.floor, o = { driver: { x: -wx, y: S.seatY, z: S.zF, f: f }, seats: [{ x: wx, y: S.seatY, z: S.zF, f: f }] }; if (S.zR !== undefined && !S.noRear) { var y = S.seatYR || S.seatY + 0.02; o.seats.push({ x: -wx, y: y, z: S.zR, f: f }, { x: wx, y: y, z: S.zR, f: f }); } (S.rows || []).forEach(function (r) { o.seats.push({ x: -wx, y: r[1], z: r[0], f: f }, { x: wx, y: r[1], z: r[0], f: f }); }); return o; }
  function wheels(S, W, o) { var tr = W - S.tw / 2 - (o.in || 0.012), out = []; [[S.axF, 1], [S.axR, 0]].concat(S.axM ? [[S.axM, 0]] : []).forEach(function (a) { [-1, 1].forEach(function (s) { out.push({ x: s * tr, z: a[0], R: S.R, w: S.tw, rim: S.rim, style: o.style || "twin", col: o.col || "alloy", front: a[1] }); }); }); return out; }
  function car(id, name, S, look, o) {
    o = o || {}; var W = Math.max.apply(null, typeof S.wid === "number" ? [S.wid] : S.wid.map(function (q) { return q[1]; })), st = seatsOf(S, W); S.W = W; S.H = Math.max.apply(null, S.top.map(function (q) { return q[1]; }));
    var zD = (S.dashZ || S.gA - 0.12) - 0.42 * 0.66, D = { id: id, name: name, kind: o.kind || "car", S: S, L: S.L, W: W, H: S.H, plate: o.plate, state: o.state, colors: o.colors, color2: o.color2, finish: o.finish, art: o.art, driver: st.driver, seats: o.seats || st.seats, door: o.door, radius: o.radius, phys: Object.assign({ m: 1150, hp: 88, top: 45, wb: S.axF - S.axR, cg: 0.55, grip: 0.95, roll: 1 }, o.phys || {}), wheels: wheels(S, W, o.wheel || {}), steerWheel: [st.driver.x, S.seatY + 0.33, Math.min(S.zF + 0.47, zD - 0.09), o.swTilt || 0.42], old: o.old, swR: o.swR, siren: o.siren, role: o.role, cat: "vehicle", icon: o.icon };
    D.build = function (B) { var sk = body(B, S); doors(B, S, sk); joints(B, S, sk); look(B, S, sk); if (o.mir !== false) mirrors(B, S, sk); wipers(B, S, sk); if (o.cabin) o.cabin(B, S, sk); else cabin(B, S, sk, THEMES[o.theme || "grey"], { screen: o.screen, vents: o.vents, console: o.console }); return { sk: sk }; };
    return FL.define(D);
  }
  LVS.FleetCar = { car: car, art: art, sheet: sheet, cell: cell, topStrip: topStrip, seatsOf: seatsOf, wheels: wheels, wall: wall, Skin: Skin, body: body, patch: patch, line: line, cabin: cabin, seat: seat, bench: bench, dash: dash, headlamp: headlamp, tailamp: tailamp, round: round, grille: grille, onF: onF, onB: onB, onS: onS, plates: plates, clad: clad, rails: rails, fin: fin, beaconBar: beaconBar, fF: fF, fB: fB, fS: fS, fT: fT, rectQ: rectQ, mirror: mirror, THEMES: THEMES, range: range, doors: doors, mirrors: mirrors, wipers: wipers };
})();
