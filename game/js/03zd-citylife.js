/* =========================================================================
   LVS.CityLife — 🚕 life on the real streets: traffic, parked rows, people
   - Lanes from the map's own roads (js/03u-bharat.js): keep left, dual
     carriageways and circles one way, the narrow lanes of Colaba one way with
     a parked row at the kerb. Every two metres of lane is tried against walls,
     trees, posts and water before anybody drives there.
   - Vehicles follow each other, slow for bends, wait at red (the signals of
     js/03zb-daily.js), hold back until a junction and the road behind it are
     free, and stop for you and for people crossing.
   - People keep to the footpath, to the edge where there is none, look before
     they cross, stand at stalls and bus stops, sit on the sea wall, and put an
     umbrella up when it rains. (js/03ze, js/03zf draw them all.)
   - Everybody comes and goes out of sight. A parked car, scooter or taxi is
     yours to take, by the usual button.
   - A 108 ambulance on call (A.ems, js/06zd-emsplace.js): cars ahead of it pull to the kerb or hurry on, nobody drives into
     its junction, nothing new comes into its way. Your car can knock a grown-up passer-by down (A.down), never a child.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.CityLife = (function () {
  var st = null, A = null, strays = null, off = false, spent = 0, RANGE = 150;
  var MIX = {
    mumbai: [["taxi", 0.33], ["hatch", 0.16], ["sedan", 0.12], ["suv", 0.1], ["bike", 0.1], ["scooter", 0.08], ["bus", 0.05], ["truck", 0.03], ["school", 0.02], ["cart", 0.03]],
    jaipur: [["auto", 0.3], ["bike", 0.24], ["scooter", 0.16], ["hatch", 0.1], ["suv", 0.07], ["sedan", 0.05], ["truck", 0.03], ["bus", 0.03], ["cart", 0.02]],
    varanasi: [["auto", 0.34], ["bike", 0.32], ["scooter", 0.2], ["hatch", 0.05], ["cart", 0.06], ["truck", 0.03]], amritsar: [["auto", 0.32], ["bike", 0.26], ["scooter", 0.24], ["hatch", 0.08], ["suv", 0.04], ["cart", 0.04], ["truck", 0.02]]
  };
  var PAINT = [[0.62, 0.62, 0.6], [0.62, 0.62, 0.6], [0.6, 0.6, 0.6], [0.3, 0.31, 0.32], [0.3, 0.31, 0.32], [0.085, 0.09, 0.1], [0.085, 0.09, 0.1], [0.02, 0.02, 0.022], [0.2, 0.012, 0.012], [0.02, 0.045, 0.12], [0.34, 0.3, 0.24], [0.09, 0.012, 0.018]], TWO = [[0.015, 0.015, 0.017], [0.015, 0.015, 0.017], [0.25, 0.008, 0.01], [0.02, 0.06, 0.2], [0.35, 0.35, 0.35], [0.12, 0.13, 0.14], [0.5, 0.48, 0.42]];
  var NAME = { taxi: "taxi", hatch: "hatchback", sedan: "car", suv: "SUV", bus: "city bus", school: "school bus", truck: "small truck", auto: "auto-rickshaw", scooter: "scooter", bike: "motorcycle", cart: "handcart", cart2: "handcart" }, TWOW = { scooter: 1, bike: 1 }, WB = { bus: 5.4, school: 4.1, truck: 3.07, auto: 1.86, scooter: 1.22, bike: 1.28, cart: 1, cart2: 1 };
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mins() { return LVS.Population && LVS.Population.clock ? LVS.Population.clock.min : 720; }

  /* ---------------- lines you can travel along ---------------- */
  function line(pts) {                     // [[x, z], …] → evenly read by distance
    var n = pts.length, X = new Float32Array(n), Z = new Float32Array(n), S = new Float32Array(n), i, l = 0; for (i = 0; i < n; i++) { X[i] = pts[i][0]; Z[i] = pts[i][1]; if (i) l += hyp(X[i] - X[i - 1], Z[i] - Z[i - 1]); S[i] = l; } return { X: X, Z: Z, S: S, len: l, n: n };
  }
  function find(L, s) { var a = 0, b = L.n - 1; while (b - a > 1) { var m = (a + b) >> 1; if (L.S[m] <= s) a = m; else b = m; } return a; }
  function at(L, s, o) { s = clamp(s, 0, L.len); var i = Math.min(L.n - 2, find(L, s)), d = L.S[i + 1] - L.S[i] || 1e-6, t = (s - L.S[i]) / d; o.dx = (L.X[i + 1] - L.X[i]) / d; o.dz = (L.Z[i + 1] - L.Z[i]) / d; o.x = L.X[i] + (L.X[i + 1] - L.X[i]) * t; o.z = L.Z[i] + (L.Z[i + 1] - L.Z[i]) * t; return o; }
  function resample(p, step) { var L = line(p), n = Math.max(1, Math.round(L.len / step)), o = {}, r = []; for (var i = 0; i <= n; i++) { at(L, L.len * i / n, o); r.push([o.x, o.z]); } return r; }
  function kind(P, x, z) { var i = Math.floor((x + 400) * 2), j = Math.floor((z + 400) * 2); return i < 0 || j < 0 || i > 1599 || j > 1599 ? 9 : P.kind[j * 1600 + i]; }
  function hits(P, x, z, r) { return LVS.Physics.resolveCircle(x + P.ox, z + P.oz, r); }
  // where buildings stand, on the map's half-metre squares: true also of one whose inside is open just now
  function* footing(P) {
    var B = P.built = new Uint8Array(2560000), n = 0; for (var q = 0; q < P.recs.length; q++) {
      var r = P.recs[q].rings; if (!r || !r.length) continue; var z0 = 1e9, z1 = -1e9; r[0].forEach(function (v) { z0 = Math.min(z0, v[1]); z1 = Math.max(z1, v[1]); }); var j0 = Math.max(0, Math.ceil((z0 - P.oz + 400) * 2 - 0.5)), j1 = Math.min(1599, Math.floor((z1 - P.oz + 400) * 2 - 0.5));
      for (var j = j0; j <= j1; j++) { var z = (j + 0.5) / 2 - 400 + P.oz, X = []; r.forEach(function (R) { for (var i = 0; i < R.length; i++) { var a = R[i], b = R[(i + 1) % R.length]; if ((a[1] > z) !== (b[1] > z)) X.push((a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) - P.ox + 400) * 2); } }); X.sort(function (a, b) { return a - b; }); for (var k = 0; k + 1 < X.length; k += 2) B.fill(1, j * 1600 + clamp(Math.round(X[k]), 0, 1600), j * 1600 + clamp(Math.round(X[k + 1]), 0, 1600)); }
      if (++n % 60 === 0) yield;
    }
  }
  function built(P, x, z, r) { function b(u, v) { var i = Math.floor((u + 400) * 2), j = Math.floor((v + 400) * 2); return i >= 0 && j >= 0 && i < 1600 && j < 1600 && P.built[j * 1600 + i] === 1; } return b(x, z) || r > 0 && (b(x + r, z) || b(x - r, z) || b(x, z + r) || b(x, z - r)); }
  function shut(P, x, z) { return built(P, x, z, 0) || LVS.Physics.inPoly(x + P.ox, z + P.oz, 0.06); }      // a wall, or a plinth nobody may stand in
  function dry(P, x, z) { return Math.abs(x) > 399 || Math.abs(z) > 399 || LVS.Bharat.ground(x + P.ox, z + P.oz) !== null && !LVS.Islands.sea(x + P.ox, z + P.oz); }
  function high(P, x, z) { var y = LVS.Bharat.ground(clamp(x, -399, 399) + P.ox, clamp(z, -399, 399) + P.oz); return y === null || y === undefined ? 2.3 : y; }

  /* ---------------- the lanes ---------------- */
  // the narrow lanes round a school in an old quarter (`wait` in js/06db-localsdata.js: where grown-ups stand at its door) are for walking: cars that meet there
  // can neither pass each other nor get by the children. No traffic within 60 m on lanes under 4.6 m
  function atSchool(key, a) {
    var D = LVS.LocalsData && LVS.LocalsData[key], s = D && D.places.school, w = s && s.wait; if (!w) return false;
    for (var i = 2, k; i < a.length; i += 2) { var x = a[i - 2] / 10, z = a[i - 1] / 10, dx = a[i] / 10 - x, dz = a[i + 1] / 10 - z; for (k = 0; k < w.length; k++) { var t = Math.max(0, Math.min(1, ((w[k][0] - x) * dx + (w[k][1] - z) * dz) / (dx * dx + dz * dz || 1))); if (hyp(x + dx * t - w[k][0], z + dz * t - w[k][1]) < 60) return true; } }
    return false;
  }
  /* roads cut at their meeting points, each piece with a lane or two; done a few milliseconds at a time */
  function* lanes(P) {
    var R = P.data.roads, N = {}, key = function (x, z) { return x + "," + z; }, use = [], i, j, k, G = { segs: [], nodes: {}, roads: [] }, city = P.key;
    R.forEach(function (r, id) {
      var w = r[1] / 10, c = r[2]; if (c === "pedestrian" || c === "unknown" || c === "living_street" || c === "service" && city !== "x") return; if (w < 3.5 || w < 4.6 && atSchool(P.key, r[0])) return; var p = []; for (var q = 0; q < r[0].length; q += 2) p.push([r[0][q], r[0][q + 1]]);
      use.push({ id: id, p: p, w: w, c: c, name: r[3] || "" }); p.forEach(function (v) { var K = key(v[0], v[1]); (N[K] = N[K] || { x: v[0] / 10, z: v[1] / 10, n: 0, w: 0, ends: 0 }).n++; N[K].w = Math.max(N[K].w, w); }); N[key(p[0][0], p[0][1])].ends++; N[key(p[p.length - 1][0], p[p.length - 1][1])].ends++;
    });
    yield;
    // two carriageways of one road side by side: each runs one way, the way it was drawn
    use.forEach(function (r) { r.L = line(r.p.map(function (v) { return [v[0] / 10, v[1] / 10]; })); r.big = /primary|secondary|tertiary/.test(r.c); });
    var o = {}, u = {};
    for (i = 0; i < use.length; i++) {
      var a = use[i], hit = 0, tot = 0; if (!a.big) continue;
      for (var s = 3; s < a.L.len; s += 6) { at(a.L, s, o); tot++; for (j = 0; j < use.length; j++) { var b = use[j]; if (j === i || !b.big || b.w !== a.w && b.name !== a.name) continue; var got = false; for (k = 0; k < b.L.n - 1 && !got; k++) { var ex = b.L.X[k + 1] - b.L.X[k], ez = b.L.Z[k + 1] - b.L.Z[k], el = hyp(ex, ez) || 1; if ((ex * o.dx + ez * o.dz) / el > -0.75) continue; var t = clamp(((o.x - b.L.X[k]) * ex + (o.z - b.L.Z[k]) * ez) / el / el, 0, 1), qx = b.L.X[k] + ex * t, qz = b.L.Z[k] + ez * t, d = hyp(o.x - qx, o.z - qz); if (d > 5 && d < 32 && (qx - o.x) * -o.dz + (qz - o.z) * o.dx > d * 0.6) got = true; } if (got) { hit++; break; } } }
      a.oneway = tot && hit / tot > 0.5 || /circus|circle/i.test(a.name) || a.c === "primary" && !a.name; if (i % 12 === 11) yield;
    }
    // pieces between junctions
    var edges = [];
    use.forEach(function (r) { var from = 0; for (var q = 1; q < r.p.length; q++) if (q === r.p.length - 1 || N[key(r.p[q][0], r.p[q][1])].n > 1) { var pc = r.p.slice(from, q + 1), a = key(pc[0][0], pc[0][1]), b = key(pc[pc.length - 1][0], pc[pc.length - 1][1]); if (a !== b) edges.push({ r: r, a: a, b: b, p: pc.map(function (v) { return [v[0] / 10, v[1] / 10]; }), oneway: r.oneway }); from = q; } });
    var deg = {}; edges.forEach(function (e) { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1; });
    var rim = function (K) { var n = N[K]; return Math.abs(n.x) > 385 || Math.abs(n.z) > 385; };
    // the narrow streets: one way, with a row of parked cars; a street nobody could leave again goes both ways
    edges.forEach(function (e) { if (!e.oneway && !e.r.big && e.r.w <= 6.4 && city === "mumbai" && deg[e.a] > 1 && deg[e.b] > 1) { e.oneway = true; e.row = true; if (e.r.id % 2) { e.p.reverse(); var t = e.a; e.a = e.b; e.b = t; } } });
    for (var pass = 0; pass < 12; pass++) { var out = {}, inn = {}, chg = false; edges.forEach(function (e) { out[e.a] = (out[e.a] || 0) + 1; inn[e.b] = (inn[e.b] || 0) + 1; if (!e.oneway) { out[e.b] = (out[e.b] || 0) + 1; inn[e.a] = (inn[e.a] || 0) + 1; } }); edges.forEach(function (e) { if (e.row && (!out[e.b] || !inn[e.a])) { e.row = e.oneway = false; chg = true; } }); if (!chg) break; }
    yield;
    // lanes: moved over to the left of the way they go
    function lane(e, back, off, second) {
      var p = back ? e.p.slice().reverse() : e.p, A0 = back ? e.b : e.a, B0 = back ? e.a : e.b, q = resample(p, 2), n = q.length, r = [], cut = function (K) { return deg[K] < 2 ? 0.5 : deg[K] === 2 ? 1.5 : Math.max(4, N[K].w * 0.5 + 2.6); }, ca = cut(A0), cb = cut(B0), len = line(p).len; if (ca + cb > len * 0.7) { var f = len * 0.7 / (ca + cb); ca *= f; cb *= f; }
      var L0 = line(q), m = Math.max(1, Math.round((len - ca - cb) / 2)), bad = 0, y = [];
      for (var i = 0; i <= m; i++) {
        at(L0, ca + (len - ca - cb) * i / m, o); var x = o.x + o.dz * off, z = o.z - o.dx * off, inside = Math.abs(x) < 398 && Math.abs(z) < 398;
        if (inside) { var c = hits(P, x, z, 1.15); if (c.hit) { var mx = c.x - P.ox - x, mz = c.z - P.oz - z, ml = hyp(mx, mz); if (ml > 1.3) bad++; else { x += mx * 1.1; z += mz * 1.1; if (hits(P, x, z, 0.95).hit) bad++; } } if (!dry(P, x, z) || built(P, x, z, 0.6)) bad += 3; }
        r.push([x, z]);
      }
      if (bad) return null;
      for (var it = 0; it < 2; it++) for (i = 1; i < r.length - 1; i++) { r[i] = [(r[i - 1][0] + 2 * r[i][0] + r[i + 1][0]) / 4, (r[i - 1][1] + 2 * r[i][1] + r[i + 1][1]) / 4]; }
      if (r.some(function (v) { return Math.abs(v[0]) < 398 && Math.abs(v[1]) < 398 && built(P, v[0], v[1], 0.8); })) return null;
      var g = line(r); r.forEach(function (v) { y.push(high(P, v[0], v[1])); }); g.y = y;
      g.a = A0; g.b = B0; g.e = e; g.turn = false; g.next = []; g.wide = e.r.w >= 7.4; g.v = { primary: 9, secondary: 8, tertiary: 7 }[e.r.c] || 4.6; g.on = []; g.id = G.segs.length; g.second = !!second; g.w = { primary: 5, secondary: 4.5, tertiary: 3.4 }[e.r.c] || 0.8; G.segs.push(g); return g;
    }
    for (i = 0; i < edges.length; i++) {
      var e = edges[i], w = e.r.w; e.lanes = [];
      if (e.oneway) { if (e.row) e.lanes.push(lane(e, false, -0.55)); else if (w >= 8.5) { e.lanes.push(lane(e, false, w / 4 - 0.35), lane(e, false, -w / 4 + 0.1, true)); } else e.lanes.push(lane(e, false, w > 7 ? -0.2 : 0)); }
      else { var f = w < 4.6 ? 0.9 : Math.max(1.35, w / 4); e.lanes.push(lane(e, false, f), lane(e, true, f)); }
      e.lanes = e.lanes.filter(Boolean); if (i % 6 === 5) yield;
    }
    // the ways across a junction
    var ins = {}, outs = {}; G.segs.forEach(function (g) { (ins[g.b] = ins[g.b] || []).push(g); (outs[g.a] = outs[g.a] || []).push(g); });
    var keys = Object.keys(ins);
    for (i = 0; i < keys.length; i++) {
      var K = keys[i], nd = G.nodes[K] = { k: K, x: N[K].x, z: N[K].z, w: N[K].w, on: [], many: deg[K] > 2, sig: false };
      ins[K].forEach(function (g) { (outs[K] || []).forEach(function (h) {
        if (h.e === g.e) return; at(g, g.len, o); at(h, 0, u); var dot = o.dx * u.dx + o.dz * u.dz, d = hyp(u.x - o.x, u.z - o.z), left = o.dz * (u.x - o.x) - o.dx * (u.z - o.z); if (dot < -0.72 && d < 9) return; if (g.second !== h.second && h.e.lanes.length > 1 && h.e.oneway && g.e.oneway && g.e.lanes.length > 1 && dot > 0.8) return;
        if (h.e.oneway && h.e.lanes.length > 1 && dot < 0.8 && (left > 0) === h.second) return;
        var tn = d * 0.38 * (dot < 0 ? 1.3 : 1), c1 = [o.x + o.dx * tn, o.z + o.dz * tn], c2 = [u.x - u.dx * tn, u.z - u.dz * tn], n = Math.max(3, Math.ceil(d / 1.2)), p = [], ok = true;
        for (var q = 0; q <= n; q++) { var t = q / n, v = 1 - t, x = v * v * v * o.x + 3 * v * v * t * c1[0] + 3 * v * t * t * c2[0] + t * t * t * u.x, z = v * v * v * o.z + 3 * v * v * t * c1[1] + 3 * v * t * t * c2[1] + t * t * t * u.z; p.push([x, z]); if (q && q < n && Math.abs(x) < 398 && Math.abs(z) < 398 && (hits(P, x, z, 1.0).hit || built(P, x, z, 0.9) || !dry(P, x, z))) ok = false; }
        if (!ok) return; var T = line(p), curv = 0; for (q = 1; q < T.n - 1; q++) { var a1 = Math.atan2(T.X[q] - T.X[q - 1], T.Z[q] - T.Z[q - 1]), a2 = Math.atan2(T.X[q + 1] - T.X[q], T.Z[q + 1] - T.Z[q]), da = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))); curv = Math.max(curv, da / (T.S[q + 1] - T.S[q] || 1)); }
        T.v = clamp(Math.sqrt(1.9 / Math.max(0.004, curv)), 2.4, 9); T.y = p.map(function (v) { return high(P, v[0], v[1]); }); T.turn = true; T.side = Math.abs(o.dz * u.dx - o.dx * u.dz) < 0.35 && dot > 0 ? 0 : left > 0 ? 1 : -1; T.node = nd; T.from = g; T.next = [h]; T.on = []; T.id = G.segs.length; T.tight = curv > 0.16; T.curv = curv; T.w = 0; G.segs.push(T); g.next.push(T);
      }); });
      if (i % 5 === 4) yield;
    }
    // what leads nowhere is not driven into, unless it runs off the edge of the map
    G.segs.forEach(function (g) { g.rim = !g.turn && rim(g.b); g.start = !g.turn && rim(g.a); });
    for (pass = 0; pass < 40; pass++) { var died = 0; G.segs.forEach(function (g) { if (g.dead) return; g.next = g.next.filter(function (h) { return !h.dead; }); if (!g.next.length && !g.rim) { g.dead = true; died++; } }); if (!died) break; }
    G.segs = G.segs.filter(function (g) { return !g.dead; }); edges.forEach(function (e) { e.lanes = e.lanes.filter(function (g) { return !g.dead; }); });
    // signals: the approaches near one obey it
    G.segs.forEach(function (g) { if (g.turn || g.len < 12) return; at(g, g.len, o); g.axis = -1; (P.signals || []).forEach(function (q) { var nd = G.nodes[g.b]; if (hyp(q[0] - nd.x, q[2] - nd.z) < 24 && nd.many && hyp(q[0] - o.x, q[2] - o.z) < 24) { g.axis = Math.abs(o.dz) > 0.7 ? 0 : 1; nd.sig = true; } }); });
    (P.data.things || []).forEach(function (t) { if (t[0] !== "bus") return; var x = t[1] / 100, z = t[2] / 100, b = 9, L = null, S = 0; G.segs.forEach(function (g) { if (g.turn || !g.wide || g.second || g.len < 30) return; for (var s = 14; s < g.len - 8; s += 2) { at(g, s, o); var d = hyp(o.x - x, o.z - z); if (d < b && o.dz * (x - o.x) - o.dx * (z - o.z) > 0) { b = d; L = g; S = s; } } }); if (L) L.stop = S + 3; });
    G.drive = G.segs.filter(function (g) { return !g.turn && g.len > 8; }); G.edges = edges; G.N = N; G.deg = deg; G.use = use; return G;
  }
  // two ways across a junction that cannot be driven at once: how near their middles come, against how much room these two take
  function apart(a, b) {
    var K = "c" + b.id; if (a[K] !== undefined) return a[K]; var d = 99, i, j; if (a.next[0] === b.next[0]) d = 0; else for (i = 0; i < a.n && d; i++) for (j = 0; j < b.n; j++) d = Math.min(d, hyp(a.X[i] - b.X[j], a.Z[i] - b.Z[j])); a[K] = b["c" + a.id] = d; return d;
  }
  function cuts(t, m) { return Math.min(1.9, m.wb * m.wb * t.curv * 0.5) + (m.K.len > 5.6 ? 0.25 : 0); }      // a long one's tail runs inside its nose
  function clash(a, m, b, q) { return a !== b && a.from !== b.from && apart(a, b) < (m.K.wid + q.K.wid) / 2 + 0.3 + cuts(a, m) + cuts(b, q); }

  /* ---------------- parked rows ---------------- */
  function* park(P, G) {
    var R = rng(4099), L = [], o = {}, doors = [], keep = [], i, city = P.key; P.recs.forEach(function (r) { (r.doors || []).forEach(function (d) { if (!d.k) doors.push([d.x - P.ox, d.z - P.oz]); }); });
    (P.data.things || []).forEach(function (t) { keep.push([t[1] / 100, t[2] / 100, t[0] === "bus" ? 11 : t[0] === "signal" ? 5 : 3.4]); }); keep.push([P.def.spawn[0], P.def.spawn[1], 6]);
    var lots = {}; function near(x, z, r) { var a = lots[Math.round(x / 6) + "," + Math.round(z / 6)]; for (var ix = -1; ix < 2; ix++) for (var iz = -1; iz < 2; iz++) { a = lots[(Math.round(x / 6) + ix) + "," + (Math.round(z / 6) + iz)]; if (a) for (var q = 0; q < a.length; q++) if (hyp(a[q].x - x, a[q].z - z) < r + a[q].r) return true; } return false; }
    var lane = []; G.segs.forEach(function (g) { var hw = g.turn ? 0.95 : g.wide ? 1.36 : g.e.r.w >= 6.5 ? 1.25 : 1; for (var s = 0; s <= g.len; s += 1.5) { at(g, s, o); lane.push([o.x, o.z, hw, 0]); } });
    // and where tails swing in and long noses swing out as they turn
    G.segs.forEach(function (g) {
      if (!g.turn || g.curv < 0.01) return; var big = g.from.wide && g.next[0].wide && !g.tight, wb = big ? 5.4 : 2.7, hw = big ? 1.4 : 1, over = big ? 2.4 : 0.8, L = [[g.from, Math.max(0, g.from.len - 7), g.from.len], [g, 0, g.len], [g.next[0], 0, Math.min(9, g.next[0].len)]], bx = null, bz;
      L.forEach(function (q) { for (var s = q[1]; s <= q[2]; s += 0.7) { at(q[0], s, o); if (bx === null) { bx = o.x - o.dx * wb; bz = o.z - o.dz * wb; } var dx = o.x - bx, dz = o.z - bz, l = hyp(dx, dz) || 1; bx = o.x - dx / l * wb; bz = o.z - dz / l * wb; lane.push([bx, bz, hw, 1], [o.x + dx / l * over, o.z + dz / l * over, hw, 1]); } });
    }); var LG = {}; lane.forEach(function (v) { var k = Math.floor(v[0] / 4) + "," + Math.floor(v[1] / 4); (LG[k] = LG[k] || []).push(v); });
    function inlane(x, z, r, free) { var a = Math.floor(x / 4), b = Math.floor(z / 4); for (var ix = -1; ix < 2; ix++) for (var iz = -1; iz < 2; iz++) { var q = LG[(a + ix) + "," + (b + iz)]; if (q) for (var k = 0; k < q.length; k++) if (free ? hyp(q[k][0] - x, q[k][1] - z) < r + q[k][2] : !q[k][3] && hyp(q[k][0] - x, q[k][1] - z) < r) return true; } return false; }
    G.near = function (x, z, r) { return inlane(x, z, r); };
    var nodes = Object.keys(G.N).filter(function (K) { return G.N[K].n > 1; }).map(function (K) { return G.N[K]; }), served = P.data.roads.filter(function (r) { return r[2] !== "pedestrian" && r[1] >= 38; });
    for (i = 0; i < served.length; i++) {
      var r = served[i], pts = []; for (var q = 0; q < r[0].length; q += 2) pts.push([r[0][q] / 10, r[0][q + 1] / 10]); var C = line(pts), big = /primary|secondary/.test(r[2]); if (C.len < 16 || r[1] >= 110) continue;
      for (var side = -1; side < 2; side += 2) {
        if (city !== "mumbai" && R() < 0.2) continue; var s = 7 + R() * 4, block = null, left = 0;
        while (s < C.len - 7) {
          if (left <= 0) { block = (function (v) { return city === "mumbai" ? (v < 0.2 ? "taxi" : v < 0.33 ? "two" : v < 0.43 ? "gap" : "car") : v < 0.5 ? "two" : v < 0.62 ? "auto" : v < 0.8 ? "gap" : "car"; })(R()); left = block === "two" ? 5 + (R() * 9 | 0) : block === "gap" ? 1 + (R() * 3 | 0) : 2 + (R() * 5 | 0); }
          left--; if (block === "gap") { s += 5; continue; }
          var two = block === "two", k = two ? (R() < 0.55 ? "bike" : "scooter") : block === "taxi" ? "taxi" : block === "auto" ? "auto" : (function (v) { return v < 0.4 ? "hatch" : v < 0.68 ? "sedan" : v < 0.94 ? "suv" : "taxi"; })(R()), strip = two && city !== "mumbai", hw = strip ? 0.36 : two ? 0.95 : 0.92, step = strip ? 2.05 : two ? 0.85 : block === "auto" ? 3.2 : 4.75 + R() * 0.5, cx = s + step / 2; at(C, cx, o); var nx = o.dz * side, nz = -o.dx * side, half = 0;
          s += step; if (Math.abs(o.x) > 388 || Math.abs(o.z) > 388) continue; for (var h = 1; h < 9; h += 0.25) { if (kind(P, o.x + nx * h, o.z + nz * h) !== 1) break; half = h; } if (half < (strip ? 1 : 2) || half > 8.5) continue;
          var d = strip ? half + 0.62 : half - hw - 0.12, x = o.x + nx * d, z = o.z + nz * d, yaw = Math.atan2(o.dx * side, o.dz * side) + (R() - 0.5) * 0.04, rad = two ? 0.5 : 0.9; if (two && !strip) yaw -= Math.PI / 2; if (R() < (strip ? 0.72 : two ? 0.12 : big ? 0.5 : 0.16)) continue;
          if ( nodes.some(function (n) { return hyp(n.x - x, n.z - z) < n.w * 0.5 + 6; }) || doors.some(function (v) { return hyp(v[0] - x, v[1] - z) < (two ? 2.4 : 3.6); }) || keep.some(function (v) { return hyp(v[0] - x, v[1] - z) < v[2]; })) continue;
          if (strip) rad = 0.54; var ax = Math.sin(yaw), az = Math.cos(yaw), e = two ? 0.6 : 1.45, ok = true; [-e, 0, e].forEach(function (t) { var px = x + ax * t, pz = z + az * t; if (!ok || inlane(x + ax * t * (two ? 1.3 : 1.55), z + az * t * (two ? 1.3 : 1.55), two ? 0.5 : 1.16, true) || hits(P, px, pz, rad).hit || built(P, px, pz, rad) || !dry(P, px, pz) || near(px, pz, two ? 0.05 : 0.5)) ok = false; }); if (!ok) continue;
          var K = LVS.StreetCars.kind(k); if (!K) continue; var c = { k: k, x: x, z: z, yaw: yaw, y: 0, r: two ? 0.38 : 1.7, parked: true, look: { tint: two ? TWO[R() * TWO.length | 0] : k === "taxi" || k === "auto" ? null : PAINT[R() * PAINT.length | 0], plate: k === "taxi" || k === "auto" ? 12 + (R() * 12 | 0) : R() * 12 | 0, grime: R() * 8 | 0, steer: R() < 0.3 ? (R() - 0.5) * 0.5 : 0, spin: R() * 6, roll: two ? (R() < 0.5 ? 0.14 : 0.12) : 0, driver: k === "taxi" && R() < 0.3 } };
          settle(P, c); (lots[Math.round(x / 6) + "," + Math.round(z / 6)] = lots[Math.round(x / 6) + "," + Math.round(z / 6)] || []).push(c); L.push(c);
        }
      }
      if (i % 3 === 2) yield;
    }
    return L;
  }
  // how a standing vehicle meets the ground, and what a passer-by bumps into
  function settle(P, c) {
    var K = LVS.StreetCars.kind(c.k), s = Math.sin(c.yaw), z = Math.cos(c.yaw), a = K.axles[0], b = K.axles[1], y1 = high(P, c.x + s * a, c.z + z * a), y2 = high(P, c.x + s * b, c.z + z * b); c.look.pitch = Math.atan2(y2 - y1, a - b); c.y = y1 + (y2 - y1) * a / (a - b);
    c.cols = (TWOW[c.k] ? [[0.35, 0.3], [-0.4, 0.33]] : K.len > 5 ? [[0.4, 1], [0.2, 1], [0, 1], [-0.2, 1], [-0.4, 1]].map(function (v) { return [v[0] * (K.len - 1), K.wid * 0.42]; }) : [[K.len / 2 - 0.75, 0.8], [0.35, 0.85], [-0.35, 0.85], [-K.len / 2 + 0.75, 0.8]]).map(function (v) { var q = LVS.Physics.addCircle(c.x + s * v[0] + P.ox, c.z + z * v[0] + P.oz, v[1], "prop", 1.5); P.cols.push(q); return q; });
  }
  function unsettle(P, c) { (c.cols || []).forEach(function (q) { LVS.Physics.remove(q); var i = P.cols ? P.cols.indexOf(q) : -1; if (i >= 0) P.cols.splice(i, 1); }); c.cols = null; }

  /* ---------------- where people walk ---------------- */
  /* 🙏 inside a holy precinct (js/06db-localsdata.js holy): heads covered, feet bare, nothing carried. Nobody changes
     on the way in or out: who is in there stays there, who is outside passes by */
  function holy(key, x, z) { var h = LVS.LocalsData && LVS.LocalsData[key] && LVS.LocalsData[key].holy, c = false, i, j; if (!h) return false; for (i = 0, j = h.length - 2; i < h.length; j = i, i += 2) if ((h[i + 1] > z) !== (h[j + 1] > z) && x < (h[j] - h[i]) * (z - h[i + 1]) / (h[j + 1] - h[i + 1]) + h[i]) c = !c; return c; }
  var RUMAL = [[0.72, 0.22, 0.02], [0.78, 0.40, 0.05], [0.02, 0.05, 0.22], [0.72, 0.70, 0.62], [0.30, 0.03, 0.05]];
  function devout(p, r) { p.holy = p.kind === "saree" || p.kind === "kurti" || p.kind === "girl" ? "veil" : "rumal"; p.scarf = p.kind === "kurti" ? p.bottom : p.kind === "saree" ? p.bottom : RUMAL[r * RUMAL.length | 0]; p.tote = p.backpack = null; return p; }
  // not the same face, body or colour as somebody close by
  function other(L, n, at, make) { var w, t, i; for (t = 0; t < 7; t++) { w = make(); for (i = 0; i < n; i++) { var q = L[i]; if (!q.who || q === at || Math.abs(q.x - at.x) > 9 || Math.abs(q.z - at.z) > 9) continue; if (q.who.face === w.face || q.who.kind === w.kind && Math.abs(q.who.top[0] - w.top[0]) + Math.abs(q.who.top[1] - w.top[1]) + Math.abs(q.who.top[2] - w.top[2]) < 0.16) break; } if (i === n) return w; } return w; }
  function* walks(P, G) {
    var W = { ways: [], spots: [] }, o = {}, i, j, roads = P.data.roads, city = P.key;
    function free(x, z, r) { return Math.abs(x) < 392 && Math.abs(z) < 392 && !hits(P, x, z, r).hit && !built(P, x, z, r) && !LVS.Physics.inPoly(x + P.ox, z + P.oz, r) && dry(P, x, z); }
    function put(p) { if (p.length < 4) return; var g = line(p); if (g.len < 7) return; g.on = 0; g.id = W.ways.length; g.ends = [[], []]; g.holy = false; for (var u = 0; u < p.length && !g.holy; u++) g.holy = holy(city, p[u][0], p[u][1]); g.y = p.map(function (v) { return high(P, v[0], v[1]); }); W.ways.push(g); }
    for (i = 0; i < roads.length; i++) {
      var r = roads[i], pts = [], w = r[1] / 10; for (var q = 0; q < r[0].length; q += 2) pts.push([r[0][q] / 10, r[0][q + 1] / 10]); var C = line(pts), quiet = r[2] === "pedestrian" || r[2] === "unknown" || r[2] === "service" || r[2] === "living_street" || city !== "mumbai" && w < 5.2; if (C.len < 8) continue;
      for (var side = -1; side < 2; side += 2) {
        var run = [], lastd = null, n = Math.ceil(C.len / 1.6);
        for (j = 0; j <= n; j++) {
          at(C, C.len * j / n, o); var nx = o.dz * side, nz = -o.dx * side, half = 0, h; for (h = 0.5; h < 10; h += 0.5) { if (kind(P, o.x + nx * h, o.z + nz * h) !== 1) break; half = h; }
          var best = null, tries = half ? [half + 1.1, half + 0.75, half + 1.7, half + 2.3] : [w / 2 + 0.6, w / 2 - 0.4, 0.8, 0.4]; if (lastd !== null) tries.sort(function (a, b) { return Math.abs(a - lastd) - Math.abs(b - lastd); }); if (half) tries = tries.concat([half + 2.7, half + 3.1]); if (quiet) tries = tries.concat([Math.max(0.5, half - 0.45), Math.max(0.4, half - 1)]);
          for (q = 0; q < tries.length * 2 && best === null; q++) { var tq = tries[q % tries.length], x = o.x + nx * tq, z = o.z + nz * tq, kd = kind(P, x, z); if (kd === 9 || kd === 1 && !quiet || kd === 1 && G.near(x, z, 1.5)) continue; if (free(x, z, q < tries.length ? 0.62 : 0.42)) best = tq; }
          if (best !== null && lastd !== null && run.length && Math.abs(best - lastd) > 1.3) { var pv = run[run.length - 1]; if (!clear(pv[0], pv[1], o.x + nx * best, o.z + nz * best)) { put(run); run = []; } }
          if (best === null) { put(run); run = []; lastd = null; } else { run.push([o.x + nx * best, o.z + nz * best]); lastd = best; }
        }
        put(run); if ((i * 2 + side) % 3 === 0) yield;
      }
    }
    function clear(ax, az, bx, bz) { var l = hyp(bx - ax, bz - az), n = Math.ceil(l / 0.45); for (var k = 1; k < n; k++) if (!free(ax + (bx - ax) * k / n, az + (bz - az) * k / n, 0.36)) return false; return true; }
    W.clear = clear; W.free = free;
    // squares, temple courts, the ghats: a loose net of ways over open paved ground, away from the roads' own
    var taken = {}, sq = {}, gh = !!P.data.ghat, cell = 13; W.ways.forEach(function (g) { for (var k = 0; k < g.n; k++) taken[Math.floor(g.X[k] / 7) + "," + Math.floor(g.Z[k] / 7)] = 1; });
    function openAt(x, z) { return (kind(P, x, z) === 2 || gh && kind(P, x, z) !== 1 && LVS.Bharat.shore && !dry(P, x + 30, z) && dry(P, x + 2, z)) && !taken[Math.floor(x / 7) + "," + Math.floor(z / 7)] && free(x, z, 0.9); }
    for (i = -29; i < 30; i++) { for (j = -29; j < 30; j++) { var gx = i * cell + ((j * 7919) % 5) - 2, gz = j * cell + ((i * 6007) % 5) - 2; if (openAt(gx, gz)) sq[i + "," + j] = [gx, gz]; } yield; }
    for (i = -29; i < 30; i++) { for (j = -29; j < 30; j++) { var s0 = sq[i + "," + j]; if (s0) [[1, 0], [0, 1]].forEach(function (d) { var s1 = sq[(i + d[0]) + "," + (j + d[1])]; if (s1 && clear(s0[0], s0[1], s1[0], s1[1])) put(resample([s0, s1], 1.6)); }); } if (i % 4 === 0) yield; }
    // from one stretch to the next: round the corner, or across the road
    var E = [], grid = {}; W.ways.forEach(function (g) { E.push({ g: g, e: 0, x: g.X[0], z: g.Z[0] }, { g: g, e: 1, x: g.X[g.n - 1], z: g.Z[g.n - 1] }); });
    E.forEach(function (v) { var k = Math.floor(v.x / 16) + "," + Math.floor(v.z / 16); (grid[k] = grid[k] || []).push(v); });
    for (i = 0; i < E.length; i++) {
      var a = E[i], c = []; for (var ix = -1; ix < 2; ix++) for (var iz = -1; iz < 2; iz++) (grid[(Math.floor(a.x / 16) + ix) + "," + (Math.floor(a.z / 16) + iz)] || []).forEach(function (b) { if (b.g === a.g || b.g.holy !== a.g.holy) return; var d = hyp(b.x - a.x, b.z - a.z); if (d < 16) c.push([d, b]); });
      c.sort(function (p, q) { return p[0] - q[0]; }); for (j = 0; j < c.length && a.g.ends[a.e].length < 4 && j < 9; j++) { var b = c[j][1]; if (!clear(a.x, a.z, b.x, b.z)) continue; var road = 0, m = Math.ceil(c[j][0] / 0.7); for (q = 1; q < m; q++) if (kind(P, a.x + (b.x - a.x) * q / m, a.z + (b.z - a.z) * q / m) === 1) road++; a.g.ends[a.e].push({ g: b.g, e: b.e, cross: road * 0.7 > 2.6 }); } if (i % 14 === 13) yield;
    }
    // customers at the stalls, people waiting for a bus, somebody on the sea wall
    var R = rng(733), T = P.data.things || [];
    // nobody stands in the middle of where others walk, nor in anybody's arms
    var WG = {}; W.ways.forEach(function (g) { for (var s = 0; s <= g.len; s += 0.7) { at(g, s, o); var k = Math.floor(o.x / 2) + "," + Math.floor(o.z / 2); (WG[k] = WG[k] || []).push([o.x, o.z]); } });
    function onway(x, z, r) { for (var ix = -1; ix < 2; ix++) for (var iz = -1; iz < 2; iz++) { var q = WG[(Math.floor(x / 2) + ix) + "," + (Math.floor(z / 2) + iz)]; if (q) for (var k = 0; k < q.length; k++) if (hyp(q[k][0] - x, q[k][1] - z) < r) return true; } return false; }
    function stand(x, z, yaw, move, room, way) { if (!free(x, z, 0.32) || kind(P, x, z) === 1 || onway(x, z, way === undefined ? 0.55 : way) || W.spots.some(function (q) { return hyp(q.x - x, q.z - z) < (room || 0.62); })) return false; W.spots.push({ x: x, z: z, yaw: yaw, move: move }); return true; }
    T.forEach(function (t) { var x = t[1] / 100, z = t[2] / 100, a, b, k; if (/^cart/.test(t[0])) { a = t[3] / 100; for (k = 0; k < 5; k++) { b = a + [0.4, -0.45, 0.95, -1, 0][k] + (R() - 0.5) * 0.3; var far = k > 2 ? 2.35 : 1.75, px = x + Math.sin(b) * far, pz = z + Math.cos(b) * far; stand(px, pz, Math.atan2(x - px, z - pz), R() < 0.6 ? "talk" : "idle", 0.7, 0.4); } } else if (t[0] === "bus") for (k = 0; k < 14; k++) { a = R() * 6.28; b = 1.2 + R() * 2.2; stand(x + Math.sin(a) * b, z + Math.cos(a) * b, t[3] / 100 + (R() - 0.5) * 0.8, R() < 0.4 ? "phone" : "idle", 0.75, 0.45); } });
    // at the shops: somebody by the door, two talking in front of the window
    P.recs.forEach(function (r) {
      if (!r.shop || !r.doors || !r.doors.length || r.doors[0].k) return; var d = r.doors[0], x = d.x - P.ox, z = d.z - P.oz, nx = d.nx, nz = d.nz, l = hyp(nx, nz) || 1; nx /= l; nz /= l;
      [-9, -6, -3, 3, 6, 9].forEach(function (u) { if (R() < 0.3) return; var px = x - nz * u + nx * 0.65, pz = z + nx * u + nz * 0.65, f = Math.atan2(nx, nz); if (R() < 0.45) { if (stand(px - nz * 0.42, pz + nx * 0.42, Math.atan2(nz, -nx), "talk", 0.75, 0.5)) stand(px + nz * 0.42, pz - nx * 0.42, Math.atan2(-nz, nx), R() < 0.5 ? "talk" : "idle", 0.75, 0.5); } else stand(px, pz, f + (R() < 0.4 ? Math.PI : (R() - 0.5) * 1.4), R() < 0.35 ? "phone" : "idle", 0.75, 0.5); });
    });
    if (!P.data.ghat) (P.data.shore || []).forEach(function (Lz) {
      var p = []; for (var q = 0; q < Lz.length; q += 2) p.push([Lz[q] / 10, Lz[q + 1] / 10]); if (p.length < 2) return; var S = line(p), s = 4; while (s < S.len - 2) {
        at(S, s, o); s += R() < 0.4 ? 0.75 : 6 + R() * 26; if (Math.abs(o.x) > 385 || Math.abs(o.z) > 385) continue; var side = dry(P, o.x + o.dz * 1.2, o.z - o.dx * 1.2) ? 1 : -1, x = o.x + o.dz * side * 0.14, z = o.z - o.dx * side * 0.14; if (dry(P, o.x - o.dz * side * 1.5, o.z + o.dx * side * 1.5) || !free(x + o.dz * side * 0.5, z - o.dx * side * 0.5, 0.35)) continue; if (built(P, x, z, 0.5)) continue;
        W.spots.push({ x: x, z: z, yaw: Math.atan2(-o.dz * side, o.dx * side), move: "sit", y: high(P, o.x + o.dz * side * 0.5, o.z - o.dx * side * 0.5) });
      }
    });
    yield;
    // pairs who stopped for a word on the footpath
    W.ways.forEach(function (g) { if (R() < 0.45 || g.len < 12) return; at(g, g.len * (0.25 + R() * 0.5), o); for (var k = 0; k < 2; k++) { var e = (k ? -1 : 1) * 1.05, x = o.x + o.dz * e, z = o.z - o.dx * e, u = o.dx * 0.42, v = o.dz * 0.42; if (!stand(x + u, z + v, Math.atan2(-u, -v), "talk", 0.8, 0.6)) continue; if (!stand(x - u, z - v, Math.atan2(u, v), R() < 0.5 ? "talk" : "idle", 0.8, 0.6)) W.spots[W.spots.length - 1].move = "phone"; else if (R() < 0.35) stand(x + o.dz * e * 0.66, z - o.dx * e * 0.66, Math.atan2(-o.dz * e, o.dx * e), "idle", 0.6, 0.6); return; } });
    W.spots.forEach(function (s, k) { if (s.y === undefined) s.y = high(P, s.x, s.z); s.who = other(W.spots, k, s, function () { return LVS.StreetPeople.person(R, city, s.move === "sit" ? { adult: true, male: R() < 0.7, plain: true } : { adult: true }); }); s.ph = R(); s.hr = R(); if (s.move === "sit") s.who.tote = null; if (holy(city, s.x, s.z)) devout(s.who, s.hr); s.k = k; });
    return W;
  }

  /* ---------------- arriving and leaving ---------------- */
  function warm() { return Promise.all([LVS.StreetCars.load(), LVS.StreetPeople.load()]); }
  function slice(gen, ms) { var t = performance.now(), r; do { r = gen.next(); if (r.done) return r; } while (performance.now() - t < ms); return r; }
  function* lay(a) { var P = a.P; yield* footing(P); a.G = yield* lanes(P); a.parked = yield* park(P, a.G); a.W = yield* walks(P, a.G); a.ready = true; }
  /* the streets of a place come alive; resolves when they have (or after a while: nobody waits long for traffic) */
  function arrive(P) {
    if (!st || off) return Promise.resolve(false); if (A) leave(); var a = A = { P: P, ready: false, movers: [], walkers: [], down: [], ems: null, parked: [], t: 0, job: null, R: rng(90 + P.key.length * 7919), near: [], here: [], first: true };
    a.group = new THREE.Group(); a.group.name = "citylife"; a.group.userData.noEdit = true; P.group.add(a.group);
    var go = warm().then(function () { if (P.dead || A !== a) return false; LVS.StreetCars.lettering(P.key); a.cars = LVS.StreetCars.fleet(a.group); a.crowd = LVS.StreetPeople.crowd(a.group); a.cars.far(RANGE); a.crowd.far(100); a.job = lay(a);
      return new Promise(function (ok) { (function more() { if (P.dead || A !== a) return ok(false); if (!a.job) return ok(a.ready); var t = performance.now(), r = slice(a.job, a.shown ? 6 : 40); a.work = (a.work || 0) + performance.now() - t; if (r.done) { a.job = null; return ok(true); } setTimeout(more, 0); })(); }); }).catch(function (e) { if (window.console) console.warn("CityLife:", e.message); return false; });
    // behind the curtain nobody minds a longer breath; but nobody waits long for traffic either
    return Promise.race([go, new Promise(function (r) { setTimeout(function () { a.shown = true; r(false); }, 7000); })]);
  }
  function leave() {
    var a = A, p = st && st.player; if (!a) return; A = null; var mine = p && p.inVehicle && p.inVehicle.city ? p.inVehicle : null;
    a.near.forEach(function (c) { if (c.car && c.car !== mine) unlist(c); }); a.movers = []; a.walkers = []; a.down = []; a.ems = null; a.P.built = null; if (a.cars) a.cars.dispose(); if (a.crowd) a.crowd.dispose(); if (a.group.parent) a.group.parent.remove(a.group);
    if (strays) strays.list = strays.list.filter(function (c) { if (c.car === mine) return true; unlist(c); return false; });
  }

  /* ---------------- vehicles you can walk up to and take ---------------- */
  function enlist(c, ox, oz) {
    var K = LVS.StreetCars.kind(c.k), m = new THREE.Group(); m.name = "street-" + c.k; m.userData.noEdit = true; m.userData.wheels = []; m.position.set(c.x + ox, c.y, c.z + oz); m.rotation.y = c.yaw; st.scene.add(m);
    c.car = { mesh: m, enterable: c.parked && c.k !== "cart" && c.k !== "cart2", radius: Math.min(2.4, K.len * 0.42), desc: NAME[c.k], speed: 0, steer: 0, yaw: c.yaw, isPlayer: false, parked: true, city: c, _fp: { hx: K.wid * 0.46, hz: K.len * 0.48, cx: 0, cz: K.cz, sc: 1, n: 1, t: 0 } }; if (c.k === "auto") c.car.desc = "auto-rickshaw"; st.cars.push(c.car);
  }
  function unlist(c) { if (!c.car) return; var i = st.cars.indexOf(c.car); if (i >= 0) st.cars.splice(i, 1); if (c.car.mesh.parent) c.car.mesh.parent.remove(c.car.mesh); c.car = null; }
  var probe = 0;
  function reach(a, dt) {
    var p = st.player, mine = p.inVehicle && p.inVehicle.city ? p.inVehicle : null, px = p.x - a.P.ox, pz = p.z - a.P.oz, i;
    if (mine && (mine.city.parked || a.movers.indexOf(mine.city) >= 0)) take(a, mine.city); if ((probe -= dt) > 0) return; probe = 0.25; var want = [];
    function look(c) { if (hyp(c.x - px, c.z - pz) < (c.parked ? 9 : 14)) want.push(c); } if (!mine) for (i = 0; i < a.parked.length; i++) look(a.parked[i]); for (i = 0; i < a.movers.length; i++) look(a.movers[i]);
    a.near.forEach(function (c) { if (want.indexOf(c) < 0 && c.car && !c.car.isPlayer) unlist(c); }); want.forEach(function (c) { if (!c.car) enlist(c, a.P.ox, a.P.oz); }); a.near = want;
  }
  // you drive off in it: no longer part of the parked row
  function take(a, c) {
    unsettle(a.P, c); if (!c.parked) free(c); var i = a.parked.indexOf(c); if (i >= 0) a.parked.splice(i, 1); i = a.movers.indexOf(c); if (i >= 0) a.movers.splice(i, 1); i = a.near.indexOf(c); if (i >= 0) a.near.splice(i, 1); c.parked = false; c.look.driver = false; if (c.wd === undefined) c.wd = 0;
    if (!strays) { strays = { list: [], g: new THREE.Group(), F: null }; strays.g.name = "citylife-taken"; st.scene.add(strays.g); strays.F = LVS.StreetCars.fleet(strays.g); strays.F.far(170); } c.look.roll = 0; strays.list.push(c); c.car.onExit = function () { if (A && !A.P.dead) { c.x = c.car.mesh.position.x - A.P.ox; c.z = c.car.mesh.position.z - A.P.oz; } };
  }
  function mine(dt) {
    if (!strays) return; var F = strays.F, p = st.player; F.begin(st.camera, LVS.Quality.draw()); strays.list = strays.list.filter(function (c) {
      var v = c.car, m = v.mesh, d = hyp(m.position.x - p.x, m.position.z - p.z); if (!v.isPlayer && (d > 170 || !A && d > 60)) { unlist(c); return false; } v.enterable = !v.isPlayer; var K = LVS.StreetCars.kind(c.k), s = Math.sin(v.yaw), z = Math.cos(v.yaw), y1 = LVS.Physics.groundY(m.position.x + s * K.axles[0], m.position.z + z * K.axles[0]), y2 = LVS.Physics.groundY(m.position.x + s * K.axles[1], m.position.z + z * K.axles[1]), pt = Math.atan2(y2 - y1, K.axles[0] - K.axles[1]); if (Math.abs(pt) > 0.3) pt = 0;
      c.look.spin = ((c.look.spin || 0) + v.speed * dt / K.R) % 6283.185; c.look.steer = v.steer || 0; c.look.driver = false; c.look.pitch = (c.look.pitch || 0) + (pt - (c.look.pitch || 0)) * Math.min(1, dt * 8); c.look.brake = v.isPlayer && !!(st.brake || st.keys.KeyS || st.keys.Space); c.look.lights = v.isPlayer && night(); if (TWOW[c.k]) { var lean = v.isPlayer ? clamp(-v.speed * v.speed * Math.tan(v.steer || 0) / 12, -0.5, 0.5) : 0.13; c.look.roll = (c.look.roll || 0) + (lean - (c.look.roll || 0)) * Math.min(1, dt * 6); }
      F.add(c.k, m.position.x, m.position.y, m.position.z, v.yaw, c.look); return true;
    }); F.end(); if (!strays.list.length) { F.dispose(); st.scene.remove(strays.g); strays = null; }
  }
  function night() { return !!LVS.Climate && LVS.Climate.night() > 0.35; }

  /* ---------------- driving ---------------- */
  var O = {}, O2 = {};
  function seen(a, x, z) { var c = st.camera.matrixWorld.elements, dx = x + a.P.ox - c[12], dz = z + a.P.oz - c[14], d = hyp(dx, dz), l = hyp(c[8], c[10]) || 1; return d < 12 || (dx * -c[8] + dz * -c[10]) / l > d * 0.45 && !hid(a, c[12] - a.P.ox, c[14] - a.P.oz, x, z); }
  // a building stands between
  function hid(a, x0, z0, x, z) { var d = hyp(x - x0, z - z0), n = Math.ceil(d / 1.6), out = false; for (var i = 0; i < n; i++) { var b = built(a.P, x0 + (x - x0) * i / n, z0 + (z - z0) * i / n, 0); if (!b) out = true; else if (out) return true; } return false; }
  function choose(a) { var L = MIX[a.P.key] || MIX.mumbai, r = a.R(), i; for (i = 0; i < L.length; i++) if ((r -= L[i][1]) < 0) break; var k = L[Math.min(i, L.length - 1)][0], h = mins() / 60; if (k === "school" && (h < 6.5 || h > 17)) k = "hatch"; return k; }
  // the stretches within reach of you, looked up now and then
  function around(a, L, r, k) { var c = a[k], p = LVS.Bharat.eye(), x = p.x - a.P.ox, z = p.z - a.P.oz; if (c && a.t - c.t < 1.5 && hyp(c.x - x, c.z - z) < 12) return c.L; c = a[k] = { t: a.t, x: x, z: z, L: L.filter(function (g) { for (var i = 0; i < g.n; i += 3) if (hyp(g.X[i] - x, g.Z[i] - z) < r) return true; return hyp(g.X[g.n - 1] - x, g.Z[g.n - 1] - z) < r; }) }; return c.L; }
  function spawn(a, first) {
    var E = a.ems;
    var p = LVS.Bharat.eye(), px = p.x - a.P.ox, pz = p.z - a.P.oz, D = around(a, a.G.drive, 118, "nd"), t, g, s, k = choose(a), near = 0, i; for (i = 0; i < a.movers.length; i++) if (hyp(a.movers[i].x - px, a.movers[i].z - pz) < 62) near++; var want = near < a.quota && a.R() < 0.6, H = want ? around(a, a.G.drive, 58, "nh") : D; if (H.length) D = H;
    var K = LVS.StreetCars.kind(k), big = K.len > 5.6; if (!D.length) return false;
    for (t = 0; t < 22; t++) {      // most of them where you are: on your own road and round the next corner
      if (t === 12 && (big || !TWOW[k])) { k = MIX[a.P.key][1][0]; if (a.P.key === "mumbai" || !fits(k, { e: { r: { w: 0 } } })) k = a.R() < 0.5 ? "bike" : "scooter"; K = LVS.StreetCars.kind(k); big = false; }
      g = D[a.R() * D.length | 0]; if (E && E.at.has(g)) continue; if (a.R() * 5 > g.w * Math.min(1.6, g.len / 30) * (want ? 2 : 1) || big && !g.wide || !fits(k, g) || k === "cart" && g.v > 5) continue; s = 3 + a.R() * (g.len - 6); at(g, s, O); var d = hyp(O.x - px, O.z - pz); if (d > (want ? 66 : 125) || d < (first ? 14 : 24) || Math.abs(O.x) > 394 || Math.abs(O.z) > 394) continue; if (!first && (d < 112 && seen(a, O.x, O.z) || d < 40 && !hid(a, px, pz, O.x, O.z))) continue;
      if (a.movers.some(function (m) { return hyp(m.x - O.x, m.z - O.z) < 7 + (K.len + m.K.len) / 2; }) || E && hyp(E.x - O.x, E.z - O.z) < 16) continue; if (big && !roomy(g)) continue;
      var R = a.R, two = TWOW[k], m = { k: k, K: K, g: g, s: s, v: Math.min(g.v * 0.6, 4), a: 0, x: O.x, z: O.z, y: 0, yaw: Math.atan2(O.dx, O.dz), next: null, held: null, still: 0, stay: 0, lat: two ? side2(g, R) : 0, wb: WB[k] || K.axles[0] - K.axles[1], pace: 0.85 + R() * 0.3, look: { tint: two ? TWO[R() * TWO.length | 0] : k === "taxi" || k === "auto" || k === "bus" || k === "school" ? null : k === "truck" ? [0.55, 0.55, 0.52] : PAINT[R() * PAINT.length | 0], plate: k === "taxi" || k === "auto" || k === "bus" || k === "truck" || k === "school" ? 12 + (R() * 12 | 0) : R() * 12 | 0, driver: true, grime: R() * 8 | 0, spin: R() * 6, steer: 0 }, who: null, ph: R() };
      if (two) { m.who = LVS.StreetPeople.person(R, a.P.key, { rider: true, male: R() < 0.85 }); if (R() < 0.28) { m.back = LVS.StreetPeople.person(R, a.P.key, { rider: true, female: R() < 0.7 }); m.back.helmet = null; } } if (k === "cart") { m.who = LVS.StreetPeople.person(R, a.P.key, { male: true, adult: true, rider: true }); m.who.helmet = null; if (R() < 0.5) m.k = "cart2"; }
      m.rx = m.x - Math.sin(m.yaw) * m.wb; m.rz = m.z - Math.cos(m.yaw) * m.wb; plan(a, m); pose(a, m, 0); if (squeezed(a, m)) continue; a.movers.push(m); return true;
    } return false;
  }
  /* the ground a vehicle covers, and whether two of them cover the same */
  function foot(m, o, by) { var B = m.K.box; o.x = m.x; o.z = m.z; o.s = Math.sin(m.yaw); o.c = Math.cos(m.yaw); o.a = B[2] - (by || 0); o.b = B[5] + (by || 0); o.w = m.K.wid / 2 + (by || 0); return o; }
  function overlap(p, q) {
    var mp = (p.a + p.b) / 2, mq = (q.a + q.b) / 2, hp = (p.b - p.a) / 2, hq = (q.b - q.a) / 2, dx = q.x + q.s * mq - p.x - p.s * mp, dz = q.z + q.c * mq - p.z - p.c * mp, c = Math.abs(p.s * q.s + p.c * q.c), s = Math.abs(p.s * q.c - p.c * q.s);
    return Math.abs(dx * p.s + dz * p.c) < hp + hq * c + q.w * s && Math.abs(dx * p.c - dz * p.s) < p.w + hq * s + q.w * c && Math.abs(dx * q.s + dz * q.c) < hq + hp * c + p.w * s && Math.abs(dx * q.c - dz * q.s) < q.w + hp * s + p.w * c;
  }
  var F1 = {}, F2 = {}, F3 = {};
  function squeezed(a, m) { foot(m, F1, 0.3); return a.movers.some(function (q) { return q !== m && hyp(q.x - m.x, q.z - m.z) < 14 && overlap(F1, foot(q, F2)); }) || TWOW[m.k] !== 1 && a.parked.some(function (q) { if (hyp(q.x - m.x, q.z - m.z) > 9) return false; F3.K = LVS.StreetCars.kind(q.k); F3.x = q.x; F3.z = q.z; F3.yaw = q.yaw; return overlap(foot(m, F1), foot(F3, F2)); }); }
  // whoever stands across the way it is about to go, on whatever lane
  function across(a, m, reachM) {
    var n = 0, i, q, best = 99, B = m.K.box, ax = m.K.axles[0]; for (i = 0; i < a.movers.length; i++) { q = a.movers[i]; if (q === m) continue; var d = hyp(q.x - m.x, q.z - m.z); if (d > reachM + (m.K.len + q.K.len) * 0.62 + 1) continue; if (q.g === m.g && Math.abs(q.lat - m.lat) < 0.6) continue; NB[n++] = q; } if (a.ems && hyp(a.ems.x - m.x, a.ems.z - m.z) < reachM + 14) NB[n++] = a.ems; if (!n) return best;
    for (var ds = 0.35; ds < reachM && best === 99; ds += 0.8) {
      var g = m.g, s = m.s + ds, hop = 0; while (g && s > g.len && hop++ < 3) { s -= g.len; g = g.turn ? g.next[0] : g === m.g ? m.next : null; } if (!g) break; at(g, s, O2); F1.s = O2.dx; F1.c = O2.dz; F1.x = O2.x + O2.dz * m.lat - O2.dx * ax; F1.z = O2.z - O2.dx * m.lat - O2.dz * ax; F1.a = ax - 0.6; F1.b = B[5] + 0.2; F1.w = m.K.wid / 2 + 0.08;
      for (i = 0; i < n; i++) { q = NB[i]; if (overlap(F1, foot(q, F2))) { if (q.lost === m && q.n0 > m.n0 && ds > 0.5) continue; best = Math.max(0.05, ds - 0.35); m.lost = m.by = q; m.why = q.v < 0.3 && q.why && q.why !== "junction" ? q.why : "queue"; m.gapV = 0; break; } }
    } if (best === 99) m.lost = null; return best;
  }
  var NB = [];
  function side2(g, R) { return g.e.r.w < 6.5 ? 0 : 0.5 + R() * 0.35; }      // a two-wheeler keeps to the left of its lane, where there is room to
  function fits(k, g) { return TWOW[k] || k === "auto" || k === "cart" || g.e.r.w >= 4.6; }
  function roomy(g) { return g.next.some(function (t) { return !t.tight && t.next[0].wide; }); }
  function plan(a, m) { var g = m.g, L = g.next, big = m.K.len > 5.6; if (!L.length) { m.next = null; return; } if (big) { var w = L.filter(function (t) { return !t.tight && t.next[0].wide; }); if (w.length) L = w; } else if (!fits(m.k, { e: { r: { w: 0 } } })) { w = L.filter(function (t) { return fits(m.k, t.next[0]); }); if (w.length) L = w; } var tot = 0, i; L.forEach(function (t) { tot += t.next[0].w * (t.side ? 0.5 : 1) + 0.05; }); var r = a.R() * tot; for (i = 0; i < L.length - 1; i++) if ((r -= L[i].next[0].w * (L[i].side ? 0.5 : 1) + 0.05) < 0) break; m.next = L[i]; }
  function free(m) { if (m.held) { var i = m.held.on.indexOf(m); if (i >= 0) m.held.on.splice(i, 1); m.held = null; m.way = null; } }
  function gone(a, m) { free(m); unlist(m); var i = a.near.indexOf(m); if (i >= 0) a.near.splice(i, 1); }
  // are they waiting for one another in a ring? the one that came first is the one to undo it
  function ring(m) { var q = m.by, low = m.n0, k; for (k = 0; k < 10 && q && q.still > 2; k++) { if (q === m) return low === m.n0; low = Math.min(low, q.n0); q = q.by; } return false; }
  // may it go into the junction ahead?
  function mayGo(a, m, dist) {
    var g = m.g, t = m.next, n = t.node, E = a.ems; if (m.held === n && m.way === t) return true;
    if (E && E.siren && E.nodes.has(n) && !(E.at.has(g) && E.at.get(g) + m.s > E.S - 4)) { var en = E.nodes.get(n) - E.S; if (en > -8 && en < 12 + E.v * 3.5) { m.why = "siren"; m.by = null; return false; } }      // (an ambulance is coming through here)
    if (g.axis >= 0 && a.P.phase >= 0 && !m.urged) { var on = [[2, 0], [1, 0], [0, 2], [0, 1]][a.P.phase][g.axis]; if (on === 0 || on === 1 && dist > m.v * m.v / 5) { m.why = "red"; return false; } }
    if (!n.many) { m.held = null; return true; } var h = t.next[0], last = null, i, r = m.K.len + 1.6, jam = m.still > 5 && ring(m), patient = !jam && m.still < 14;
    for (i = 0; i < h.on.length; i++) if (!last || h.on[i].s < last.s) last = h.on[i]; if (last && patient && h.len > r + 2 && last.s - last.K.len < r && last.v < 2) { m.why = "full"; m.by = last; return false; }
    for (i = n.on.length - 1; i >= 0; i--) { var q = n.on[i]; if (q !== m && q.way && clash(t, m, q.way, q)) { if ((m.still > 7 || jam) && !q.g.turn && q.v < 0.2 && q.g.b === n.k) { free(q); q.still = 0; continue; } m.why = "junction"; m.by = q; return false; } }
    // whoever has waited long at another arm goes first
    if (!jam) for (i = 0; i < a.movers.length; i++) { q = a.movers[i]; if (q !== m && q.line && q.why === "junction" && q.next && q.next.node === n && q.still > 4 && q.still > m.still + 2 && clash(t, m, q.next, q)) { m.why = "junction"; m.by = q; return false; } }
    free(m); n.on.push(m); m.held = n; m.way = t; return true;
  }
  function ahead(a, m) {              // the nearest thing in its way, along the road: { gap, v }
    var g = m.g, s = m.s, best = 60, bv = 0, base = -s, hop = 0, i, q; m.why = "";
    while (g && base < 30 && hop < 4) { for (i = 0; i < g.on.length; i++) { q = g.on[i]; if (q === m) continue; var d = base + q.s - (hop === 0 && q.s < s ? 1e4 : 0); if (hop === 0 && q.s === s && q.n0 > m.n0) continue; if (d < 0) continue; if (TWOW[m.k] !== TWOW[q.k] && d < 5 && Math.abs(m.lat - q.lat) > 1.25) continue; var gap = d - q.tail - q.K.axles[0] - (m.nose - m.K.axles[0]); if (gap < best) { best = gap; bv = q.v; m.by = q; m.why = q.v < 0.3 && q.why && q.why !== "junction" ? q.why : "queue"; } } base += g.len; g = g.turn ? g.next[0] : g === m.g ? m.next : null; hop++; } m.gapV = bv; return best;
  }
  // you, and whoever is crossing: anything standing in the metres in front of the bonnet
  function blocked(a, m, reachM) {
    var s = Math.sin(m.yaw), c = Math.cos(m.yaw), best = 99, half = m.K.wid * 0.5 + 0.45, i;
    function test(x, z, r) { var dx = x - m.x, dz = z - m.z, f = dx * s + dz * c, l = Math.abs(dx * c - dz * s); if (f > 0 && f - m.nose - r < reachM && l < half + r + Math.max(0, f - 6) * 0.03) best = Math.min(best, f - m.nose - r); }
    var p = st.player, pv = p.inVehicle, x = p.x - a.P.ox, z = p.z - a.P.oz; if (pv && pv.mesh) { var f = pv._fp, L = f ? f.hz : 2; x = pv.mesh.position.x - a.P.ox; z = pv.mesh.position.z - a.P.oz; test(x, z, 0.9); test(x + Math.sin(pv.yaw) * L * 0.7, z + Math.cos(pv.yaw) * L * 0.7, 0.9); test(x - Math.sin(pv.yaw) * L * 0.7, z - Math.cos(pv.yaw) * L * 0.7, 0.9); } else if (Math.abs(p.y - m.y) < 2.5) test(x, z, 0.35);
    if (best < 99) m.why = "you"; if (strays) strays.list.forEach(function (q) { if (q.car && !q.car.isPlayer) test(q.car.mesh.position.x - a.P.ox, q.car.mesh.position.z - a.P.oz, 1.3); }); for (i = 0; i < a.cross.length; i++) { var w = a.cross[i], b0 = best; test(w.x, w.z, 0.4); if (best < b0) m.why = "person"; } return best;
  }
  // would it lie against the ambulance, e metres farther to its left?
  function touching(E, m, e) { if (hyp(E.x - m.x, E.z - m.z) > 9) return false; foot(m, F1); F1.x += F1.c * e; F1.z -= F1.s * e; foot(E, F2, 0.05); F2.a += 4; return overlap(F1, F2); }
  // do the two of them cover the same ground?
  function bump(E, m) { foot(E, F2, 0.02); F2.a = -E.tail; return overlap(foot(m, F1), F2); }
  function pose(a, m, dt) {
    var g = m.g; at(g, m.s, O); var x = O.x + O.dz * m.lat, z = O.z - O.dx * m.lat, i = Math.min(g.n - 2, find(g, m.s)), t = (m.s - g.S[i]) / (g.S[i + 1] - g.S[i] || 1), y = g.y[i] + (g.y[i + 1] - g.y[i]) * clamp(t, 0, 1);
    // the front axle is on the line, the rear one is drawn along behind it: that is how a vehicle turns
    var dx = x - m.rx, dz = z - m.rz, l = hyp(dx, dz) || 1; m.rx = x - dx / l * m.wb; m.rz = z - dz / l * m.wb; m.fx = x; m.fz = z; var yaw = Math.atan2(dx, dz), F = m.K.axles[0] * (m.wb / (m.K.axles[0] - m.K.axles[1] || 1)); m.yaw = yaw; m.x = x - Math.sin(yaw) * F; m.z = z - Math.cos(yaw) * F;
    var want = Math.atan2(O.dx, O.dz) - yaw; want = clamp(Math.atan2(Math.sin(want), Math.cos(want)), -0.6, 0.6); m.look.steer += (want - m.look.steer) * Math.min(1, dt * 7); var ry = high(a.P, m.rx, m.rz); m.look.pitch = clamp(Math.atan2(ry - y, m.wb), -0.2, 0.2) - clamp(m.a * 0.006, -0.02, 0.02); m.y = y + (ry - y) * F / m.wb; m.look.spin = (m.look.spin + m.v * dt / m.K.R) % 6283.185; m.nose = m.K.box[5]; m.tail = -m.K.box[2];
    if (m.latTo !== undefined && m.latTo !== m.lat && !(a.ems && touching(a.ems, m, m.latTo > m.lat ? 0.35 : -0.35))) m.lat += clamp(m.latTo - m.lat, -dt * 0.5, dt * 0.5);
    if (TWOW[m.k]) { var lean = clamp(-m.v * m.v * Math.tan(m.look.steer) / 10, -0.35, 0.35); m.look.roll = (m.look.roll || 0) + (lean - (m.look.roll || 0)) * Math.min(1, dt * 5); }
  }
  /* a siren behind: to the kerb where there is room for it to come by, else on, and quickly, and out of its way at the next
     corner. → how far behind the ambulance is, or -1 */
  function urged(a, m) {
    var E = a.ems, o = E && E.at.has(m.g) ? E.at.get(m.g) + m.s - E.S : -99; if (m.urged && E.siren && o > -9 && o < 0) return 0;      // (its tail is still beside them)
    if (o < 0 || o > 48 || !E.siren) { if (m.urged) { m.urged = false; m.latTo = TWOW[m.k] && !m.g.turn ? side2(m.g, a.R) : 0; } return -1; }
    m.urged = true; if (!m.g.turn && m.next && E.at.has(m.next) && m.g.len - m.s > 3 && m.turned !== m.g) { m.turned = m.g; var L = m.g.next.filter(function (t) { return !E.at.has(t) && fits(m.k, t.next[0]) && (m.K.len < 5.6 || !t.tight && t.next[0].wide); }); if (L.length && m.held !== m.next.node) m.next = L[a.R() * L.length | 0]; }
    if ((m.kerbT = (m.kerbT || 0) - (a.dt || 0)) < 0) { m.kerbT = 0.4; m.kerb = kerbside(a, m); } m.latTo = m.lat0 = m.kerb; return o;
  }
  // how far to the left there is road, with nobody parked on it
  function kerbside(a, m) {
    if (m.g.turn) return 0; var g = m.g, t, i, d, ok; for (t = 1.3; t > 0.5; t -= 0.2) {
      ok = true; for (d = 0; d < 7 && ok; d += 1.5) { at(g, Math.min(g.len, m.s + d), O2); var w = t + m.K.wid / 2 + 0.1; if (kind(a.P, O2.x + O2.dz * w, O2.z - O2.dx * w) !== 1) ok = false; F1.s = O2.dx; F1.c = O2.dz; F1.x = O2.x + O2.dz * t; F1.z = O2.z - O2.dx * t; F1.a = m.K.box[2]; F1.b = m.K.box[5]; F1.w = m.K.wid / 2 + 0.12; for (i = 0; i < a.parked.length && ok; i++) { var q = a.parked[i]; if (hyp(q.x - F1.x, q.z - F1.z) > 8) continue; F3.K = LVS.StreetCars.kind(q.k); F3.x = q.x; F3.z = q.z; F3.yaw = q.yaw; if (overlap(F1, foot(F3, F2))) ok = false; } }
      if (ok) return t; } return 0;
  }
  var cnt = 0;
  function drive(a, dt) {
    var M = a.movers, i, m, p = LVS.Bharat.eye(), px = p.x - a.P.ox, pz = p.z - a.P.oz, S = a.G.segs, dark = night(); for (i = 0; i < S.length; i++) if (S[i].on.length) S[i].on.length = 0; for (i = 0; i < M.length; i++) { if (M[i].n0 === undefined) M[i].n0 = cnt++; M[i].g.on.push(M[i]); }
    for (i = M.length - 1; i >= 0; i--) {
      m = M[i]; var g = m.g, d = hyp(m.x - px, m.z - pz), sir = a.ems ? urged(a, m) : m.urged ? (m.urged = false, m.latTo = TWOW[m.k] && !g.turn ? side2(g, a.R) : 0, -1) : -1; if (sir > 0 && d > 22 && !seen(a, m.x, m.z) || d > 168 || m.over || d > 122 && !seen(a, m.x, m.z) || m.still > (m.why === "red" ? 40 : 14) && d > 22 && !seen(a, m.x, m.z) || m.still > 70 && d > 40) { gone(a, m); M.splice(i, 1); continue; }
      var top = g.v * m.pace; if (m.k === "bus" || m.k === "school" || m.k === "truck") top *= 0.82; if (m.k === "cart" || m.k === "cart2") top = 1.05; if (m.v > 0.3) m.by = null; if (LVS.Climate && LVS.Climate.wet() > 0.4) top *= 0.85;
      if (sir === 0) top = 0.05; if (sir > 0) { var by = m.lat > 0.6 && a.ems.still < 2.5; top = by && sir < 26 ? 0.4 : Math.min(top * 1.7, 11); if (by && sir < 16) top = 0.05; }      // (it cannot come by all the same: on, then, to where it can)
      var left = g.len - m.s, acc = sir > 0 ? 2.6 : 1.7, brk = 2.4, gap = ahead(a, m), gv = m.gapV, want = top, B = blocked(a, m, 5 + m.v * m.v / 4.5); if (B < gap) { gap = B; gv = 0; } var why = m.why, X = across(a, m, 2.2 + m.v * 0.6 + m.v * m.v / 5); if (X < gap) { gap = X; gv = 0; } else { m.why = why; m.gapV = gv; }
      if (!g.turn && m.next) { var tv = Math.min(top, m.next.v), can = Math.sqrt(tv * tv + 2 * 1.7 * Math.max(0, left)); want = Math.min(want, can); var stop = left - (m.nose - m.K.axles[0]) - 0.4; m.line = false; if (left < 4 + m.v * m.v / 3.2 && m.held !== m.next.node && !(left < 0.8 && m.v > 1.5) && !mayGo(a, m, stop) && stop < gap) { gap = Math.max(0.02, stop); gv = 0; m.line = true; } } else if (g.turn) want = Math.min(want, Math.max(g.v * Math.min(1, m.pace), 2.2));
      if (m.k === "bus" && g.stop !== undefined && m.done !== g && m.s < g.stop) { var bs = g.stop - m.s + 1.7; if (bs < gap) { gap = bs; gv = 0; if (m.v < 0.12 && bs < 4.5) { m.why = "stop"; m.stay += dt; if (m.stay > 7) { m.stay = 0; m.done = g; } } } }      // a bus lets its people off
      // the driver: closes up to what is in front, keeps a second and a half behind it
      var s0 = m.line ? 0.5 : 1.7, sst = s0 + Math.max(0, m.v * 1.15 + m.v * (m.v - gv) / (2 * Math.sqrt(acc * brk))), A1 = acc * (1 - Math.pow(m.v / Math.max(0.3, want), 4) - Math.pow(sst / Math.max(0.15, gap), 2)); m.a = clamp(A1, -7.5, acc); if (gap < 0.25) m.a = -7.5; m.v = Math.max(0, m.v + m.a * dt); if (m.v < 0.05 && m.a < 0) m.v = 0; if (m.v > want * 1.25) m.v = Math.max(want, m.v - 5 * dt);
      m.still = m.v < 0.15 ? m.still + dt : Math.max(0, m.still - dt * 4); m.look.brake = m.a < -0.7 || m.v < 0.1; m.look.lights = dark; var turn = g.turn ? g.side : m.next && left < 25 ? m.next.side : 0, bl = (st.elapsed * 1.5 + (m.n0 % 7) / 7) % 1 < 0.5; m.look.left = turn > 0 && bl; m.look.right = turn < 0 && bl;
      if (m.why === "you" && m.still > 3.5 && (m.honk = (m.honk || 0) - dt) < 0 && d < 30) { m.honk = 4 + a.R() * 5; if (LVS.Audio && LVS.Audio.horn) LVS.Audio.horn(); }
      if (m.car) m.car.enterable = m.v < 0.2 && /taxi|hatch|sedan|suv|auto/.test(m.k);
      var E = a.ems, by = E ? hyp(E.x - m.x, E.z - m.z) : 99, on = by < 10 && bump(E, m), s1 = m.s, l1 = m.lat, x1 = m.rx, z1 = m.rz;
      m.s += m.v * dt; while (m.s >= m.g.len) { m.s -= m.g.len; if (m.g.turn) { m.g = m.g.next[0]; if (TWOW[m.k] && !m.urged) m.latTo = side2(m.g, a.R); plan(a, m); } else if (m.next) { if (m.next.node.many && m.held !== m.next.node) { free(m); m.next.node.on.push(m); m.held = m.next.node; m.way = m.next; } m.g = m.next; } else { m.over = true; m.s = m.g.len; break; } }
      if (m.held && !m.g.turn && m.held.k === m.g.a && m.s > m.tail + 1.2 + m.K.axles[0]) free(m); pose(a, m, dt);
      if (by < 10 && m.g === g && bump(E, m) && (!on || hyp(E.x - m.x, E.z - m.z) < by - 1e-4)) { m.s = s1; m.lat = l1; m.rx = x1; m.rz = z1; m.v = 0; m.why = "queue"; m.by = E; pose(a, m, 0); }      // (never into the ambulance, wherever on the road it is)
      if (m.car) { m.car.mesh.position.set(m.x + a.P.ox, m.y, m.z + a.P.oz); m.car.yaw = m.car.mesh.rotation.y = m.yaw; m.car.speed = m.v; }
    }
  }

  /* ---------------- walking ---------------- */
  function rain() { var k = LVS.Climate && LVS.Climate.kind ? LVS.Climate.kind() : "clear"; return LVS.Climate && LVS.Climate.KINDS[k] ? LVS.Climate.KINDS[k].r : 0; }
  function walker(a, first) {
    var p = LVS.Bharat.eye(), px = p.x - a.P.ox, pz = p.z - a.P.oz, t, g, s, near = 0, i; for (i = 0; i < a.walkers.length; i++) if (hyp(a.walkers[i].x - px, a.walkers[i].z - pz) < 30) near++; var want = near < a.crowded, W = around(a, a.W.ways, want ? 30 : 66, want ? "nc" : "nw"); if (!W.length) { W = around(a, a.W.ways, 85, "nw"); want = false; } if (!W.length) return false;
    for (t = 0; t < 20; t++) {      // most of them within a stone's throw of you
      g = W[a.R() * W.length | 0]; if (g.on > g.len / 4 + 1) continue; s = a.R() * g.len; at(g, s, O); var d = hyp(O.x - px, O.z - pz); if (d > (want ? 32 : 82) || d < (first ? 4 : 13) || !want && a.R() * 70 < d - 26 || !first && d < 70 && seen(a, O.x, O.z)) continue; if (a.walkers.some(function (q) { return hyp(q.x - O.x, q.z - O.z) < 1.1; }) || a.here.some(function (q) { return hyp(q.x - O.x, q.z - O.z) < 1; }) || locals().some(function (q) { return hyp(q.x - a.P.ox - O.x, q.z - a.P.oz - O.z) < 1; })) continue;
      var R = a.R, dir = R() < 0.5 ? 1 : -1, me = { x: O.x, z: O.z }, who = other(a.walkers, a.walkers.length, me, function () { return LVS.StreetPeople.person(R, a.P.key); }), w = { g: g, s: s, dir: dir, x: O.x, z: O.z, y: high(a.P, O.x, O.z), yaw: Math.atan2(O.dx * dir, O.dz * dir), v: 1, pace: 0.95 + R() * 0.5, off: (R() - 0.5) * 0.5, ph: R(), who: who, wait: 0, still: 0, go: null }; if (g.holy) { devout(who, w.ph); w.pace *= 0.75; } if (/boy|girl/.test(w.who.kind)) w.pace *= 0.95; w.size = (LVS.StreetPeople.kind(w.who.kind) || {}).h || 1.6; w.tr = w.off; g.on++; a.walkers.push(w); return true;
    } return false;
  }
  function onward(a, w) {               // at the end of a stretch: round a corner, over the road, or back
    var e = w.dir > 0 ? 1 : 0, L = w.g.ends[e], t; if (!L.length) { w.dir = -w.dir; w.off = -w.off; return; } var r = a.R(); t = L[Math.min(L.length - 1, r * r * L.length | 0)]; if (t.cross && L.length > 1 && a.R() < 0.45) t = L.filter(function (q) { return !q.cross; })[0] || t; w.go = { g: t.g, dir: t.e ? -1 : 1, s: t.e ? t.g.len : 0, x: t.g.X[t.e ? t.g.n - 1 : 0], z: t.g.Z[t.e ? t.g.n - 1 : 0], cross: t.cross, wait: t.cross, t: 0 };
  }
  function safe(a, w) {                 // look right, look left
    var t = w.go, dx = t.x - w.x, dz = t.z - w.z, l = hyp(dx, dz) || 1, need = l / 1.4 + 1; for (var i = 0; i <= a.movers.length; i++) { var m = a.movers[i] || a.ems; if (!m) break; var mx = m.x - w.x, mz = m.z - w.z, d = hyp(mx, mz); if (d > 45) continue; var s = Math.sin(m.yaw), c = Math.cos(m.yaw), k; if (m.v < 0.4) { for (k = 0.5; k < l; k += 0.7) { var x = w.x + dx * k / l - m.x, z = w.z + dz * k / l - m.z, f = x * s + z * c, q = Math.abs(x * c - z * s); if (f > -m.tail - 0.7 && f < m.nose + 0.7 && q < m.K.wid / 2 + 0.5) return false; } continue; } for (k = 0.5; k < l; k += 1) { x = w.x + dx * k / l - m.x; z = w.z + dz * k / l - m.z; f = x * s + z * c; q = Math.abs(x * c - z * s); if (f > -m.tail - 1 && f < m.nose + Math.max(5, m.v * need) && q < m.K.wid / 2 + 1) return false; } } return true;
  }
  // the residents of the place who are out of doors (js/06dd-locals.js; world coordinates)
  var NONE = [];
  function locals() { var L = LVS.Locals ? LVS.Locals.outdoor() : NONE, E = LVS.Emergency && LVS.Emergency.folk ? LVS.Emergency.folk() : NONE; return E.length ? L.concat(E) : L; }      // (and whoever lies hurt, and the ambulance's crew)
  /* your car among those on foot. At speed a grown-up is knocked down and hurt (js/06zc-emergency.js); a child never is, nor
     anybody at a crawl: they are put aside (js/00c-children.js) */
  function struck(a) {
    var c = st.player.inVehicle, cf = LVS.Collide && LVS.Collide.cfg && LVS.Collide.cfg(), sp = c ? Math.abs(c.speed || 0) : 0, i; if (!c || !c.mesh || sp < 0.4 || cf && !cf.vehicle.solid || !LVS.Vehicles.boxHit) return; var hard = sp > 6 && (!cf || cf.vehicle.strength > 0), p = c.mesh.position;
    for (i = a.walkers.length - 1; i >= 0; i--) one(a.walkers[i], a.walkers, null); for (i = a.here.length - 1; i >= 0; i--) if (a.here[i].move !== "sit") one(a.here[i], a.here, a.here[i]);
    function one(w, L, spot) {
      if (Math.abs(w.x + a.P.ox - p.x) > 8 || Math.abs(w.z + a.P.oz - p.z) > 8 || Math.abs((w.y || 0) - p.y) > 1.7) return; var h = LVS.Vehicles.boxHit(c, w.x + a.P.ox, w.z + a.P.oz, 0.27); if (!h) return; var who = { role: /boy|girl/.test(w.who.kind) ? "kid" : "adult" }, fx = Math.sin(c.yaw || 0), fz = Math.cos(c.yaw || 0);
      if (hard && LVS.Children.carHurts(who) && LVS.Children.mayBeHit(who)) { L.splice(L.indexOf(w), 1); if (spot) spot.held = true; else w.g.on--; down(a, w, spot, fx, fz, sp); c.speed *= 0.93; return; }
      var s = h.nx * fz - h.nz * fx >= 0 ? 1 : -1, t, e; for (t = 0; t < 2; t++, s = -s) { e = h.pen + 0.05 + (t ? c._fp ? c._fp.hx * 2 : 1.8 : 0); var ah = h.nx * fx + h.nz * fz > 0.35 || t, nx = ah ? fz * s : h.nx, nz = ah ? -fx * s : h.nz, x = w.x + nx * e, z = w.z + nz * e; if (!hits(a.P, x, z, 0.26).hit && !shut(a.P, x, z) && dry(a.P, x, z)) { w.x = x; w.z = z; return; } }
    }
  }
  /* somebody of the street lying there: { crowd, who, x, z (world), yaw, y, lie 0..1, hide } js/06zc-emergency.js moves them
     while it holds them (care); .up: they get to their feet and go on */
  function down(a, w, spot, fx, fz, sp) {
    var v = Math.min(1.2, sp * 0.05), x = w.x + fx * v, z = w.z + fz * v, V, k = Math.min(1, (sp - 5) / 11); if (hits(a.P, x, z, 0.26).hit || shut(a.P, x, z) || !dry(a.P, x, z)) { x = w.x; z = w.z; }
    V = { crowd: true, role: "adult", who: w.who, walker: spot ? null : w, spot: spot, x: x + a.P.ox, z: z + a.P.oz, yaw: w.yaw, y: w.y, lie: 0, t: 0, ctl: {}, care: false, up: false, hide: false }; w.who.umbrella = null; a.down.push(V); st.wanted = Math.min(3, (st.wanted || 0) + 1); st.wantedTimer = 0;
    if (LVS.Audio && LVS.Audio.thud) LVS.Audio.thud(); if (LVS.Blood) { LVS.Blood.hurt(V, V.x, V.z, fx, fz, k); LVS.Blood.pool(V, k); } if (LVS.Emergency) V.care = LVS.Emergency.hurt(V); return V;
  }
  function lying(a, dt) {
    for (var i = a.down.length - 1; i >= 0; i--) {
      var V = a.down[i]; V.t += dt; if (!V.care && V.t > 9) V.up = true; if (V.held) continue; V.lie = clamp(V.lie + (V.up ? -dt * 1.4 : dt * 2.8), 0, 1);
      var g = LVS.Physics.groundY, s = Math.sin(V.yaw), c = Math.cos(V.yaw), y = g(V.x, V.z), h = Math.max(y, g(V.x - s * 0.85, V.z - c * 0.85), g(V.x - s * 1.6, V.z - c * 1.6)); V.y = y + (h - y + 0.12) * V.lie; if (!V.up || V.lie > 0) continue;
      a.down.splice(i, 1); var w = V.walker || V.spot; w.x = V.x - a.P.ox; w.z = V.z - a.P.oz; w.yaw = V.yaw; if (V.spot) { w.held = false; a.here.push(w); } else { w.y = y; w.still = 0; w.go = null; w.g.on++; a.walkers.push(w); }
    }
  }
  // a passer-by who comes over to somebody lying at world x, z → { done } or null (nobody near with a free way to them)
  function aid(x, z) {
    var a = A, best = null, b = 26; if (!a || !a.ready) return null; x -= a.P.ox; z -= a.P.oz; a.walkers.forEach(function (w) { var d = hyp(w.x - x, w.z - z), i, n = Math.ceil(d / 0.5); if (d > b || d < 0.8 || /boy|girl/.test(w.who.kind) || w.aid || w.go && w.go.cross) return; for (i = 1; i < n; i++) { var u = w.x + (x - w.x) * i / n, v = w.z + (z - w.z) * i / n; if (hits(a.P, u, v, 0.27).hit || shut(a.P, u, v) || !dry(a.P, u, v) || Math.abs(high(a.P, u, v) - high(a.P, x, z)) > 1.2) return; } b = d; best = w; });
    if (!best) return null; best.go = null; return best.aid = { x: x, z: z, t: 0, w: best, done: false };
  }
  function aiding(a, w, dt) {
    var q = w.aid, dx = q.x - w.x, dz = q.z - w.z, d = hyp(dx, dz) || 1, yaw = Math.atan2(dx, dz), e = Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)), v = d > 0.75 ? Math.abs(e) > 0.8 ? 0.3 : 1.7 : 0; w.yaw += clamp(e, -dt * 5, dt * 5); w.v += clamp(v - w.v, -dt * 5, dt * 3); if (v === 0) w.v = 0; w.x += dx / d * w.v * dt; w.z += dz / d * w.v * dt; w.y += (high(a.P, w.x, w.z) - w.y) * Math.min(1, dt * 12); w.still = 0;
    w.move = w.v < 0.12 ? "idle" : "walk"; w.ph += w.v < 0.12 ? dt * 0.35 : w.v * dt / (LVS.StreetPeople.stride(w.who.kind, "walk") * (w.who.size || 1)); q.t += dt; if (!v && (q.at = (q.at || 0) + dt) > 3 || q.t > 40) { q.done = true; if (!q.at || q.at > 6) w.aid = null; }
  }
  // (for the tests)
  function knock(w, fx, fz, sp) { var a = A, i = a.walkers.indexOf(w); if (i < 0) return null; a.walkers.splice(i, 1); w.g.on--; return down(a, w, null, fx, fz, sp); }
  // gone, with the ambulance
  function taken(V) { var i = A ? A.down.indexOf(V) : -1; if (i >= 0) A.down.splice(i, 1); }
  function walk(a, dt) {
    var L = a.walkers, N = locals(), i, j, w, p = st.player, eye = LVS.Bharat.eye(), qx = p.x - a.P.ox, qz = p.z - a.P.oz, px = eye.x - a.P.ox, pz = eye.z - a.P.oz, wet = rain(), cp = st.camera.position, cx = cp.x - a.P.ox, cz = cp.z - a.P.oz; a.cross.length = 0; for (i = 0; i < N.length; i++) if (N[i].crossing) a.cross.push({ x: N[i].x - a.P.ox, z: N[i].z - a.P.oz });
    for (i = L.length - 1; i >= 0; i--) {
      w = L[i]; var d = hyp(w.x - px, w.z - pz), tx, tz; if (d > 102 || d > 72 && !seen(a, w.x, w.z) || w.still > 12 && !seen(a, w.x, w.z) && d > 14) { w.g.on--; L.splice(i, 1); continue; }
      if (w.aid) { aiding(a, w, dt); continue; }
      if (w.go) { tx = w.go.x; tz = w.go.z; w.go.t += dt; if (w.go.cross && !w.go.wait) a.cross.push(w); if (hyp(tx - w.x, tz - w.z) < 0.45) { w.g.on--; w.g = w.go.g; w.g.on++; w.dir = w.go.dir; w.s = w.go.s; w.go = null; } else if (w.go.wait) { if ((w.wait -= dt) < 0) { w.wait = 0.35 + a.R() * 0.3; if (safe(a, w)) w.go.wait = false; else if (w.go.t > 14 && a.R() < 0.2) { w.go = null; w.dir = -w.dir; } } } }
      if (!w.go) { at(w.g, w.s + w.dir * 1.3, O); tx = O.x + O.dz * w.off * w.dir; tz = O.z - O.dx * w.off * w.dir; if (w.dir > 0 ? w.s > w.g.len - 0.5 : w.s < 0.5) { onward(a, w); if (w.go) { tx = w.go.x; tz = w.go.z; } } }
      // whom to step round
      var dx = tx - w.x, dz = tz - w.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l, pace = w.pace * (wet > 0.3 && !w.who.brolly ? 1.2 : 1), side = 0, slow = 1; if (w.go && w.go.wait) pace = 0;
      { for (j = 0; j < L.length; j++) if (j !== i) { var q = L[j], ex = q.x - w.x, ez = q.z - w.z; if (ex > 2 || ex < -2 || ez > 2 || ez < -2) continue; meet(ex, ez, 0.62); } for (j = 0; j < a.here.length; j++) { q = a.here[j]; ex = q.x - w.x; ez = q.z - w.z; if (ex < 2 && ex > -2 && ez < 2 && ez > -2) meet(ex, ez, 0.66); } for (j = 0; j < N.length; j++) { ex = N[j].x - a.P.ox - w.x; ez = N[j].z - a.P.oz - w.z; if (ex < 2 && ex > -2 && ez < 2 && ez > -2) meet(ex, ez, 0.66); } if (p.inVehicle !== w) meet(qx - w.x, qz - w.z, 0.75); }
      function close(q, ox, oz) { var ex = nx - q.x + (ox || 0), ez = nz - q.z + (oz || 0); if (ex > 0.5 || ex < -0.5 || ez > 0.5 || ez < -0.5) return; var e = hyp(ex, ez) || 0.01; if (e < 0.5) { fx += ex / e * (0.55 - e) * 9 + uz * 0.4; fz += ez / e * (0.55 - e) * 9 - ux * 0.4; } }
      function meet(ex, ez, r) { var e = hyp(ex, ez); if (e > 1.9) return; var f = ex * ux + ez * uz, h = ex * uz - ez * ux; if (f > -0.1 && Math.abs(h) < r) { side += (h >= 0 ? -1 : 1) * (1 - e / 1.9) * 1.5; if (e < r) slow = Math.min(slow, 0.15); } else if (e < 0.4) side += h >= 0 ? -0.6 : 0.6; }
      side = clamp(side, -1.1, 1.1); ux += dz / l * side; uz -= dx / l * side; var yaw = Math.atan2(ux, uz), da = Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)); if (pace > 0 || w.go) w.yaw += clamp(da, -dt * 4.5, dt * 4.5); pace *= slow * clamp(1.25 - Math.abs(da) * 0.7, 0.15, 1); w.v += clamp(pace - w.v, -dt * 5, dt * 3); if (w.v < 0.03) w.v = 0;
      var ox = w.x, oz = w.z, nx = ox + Math.sin(w.yaw) * w.v * dt, nz = oz + Math.cos(w.yaw) * w.v * dt; if (d < 30 || (a.fr + i) % 2 === 0 || side) { var c = hits(a.P, nx, nz, 0.3); if (c.hit) { nx = c.x - a.P.ox; nz = c.z - a.P.oz; } if (!dry(a.P, nx, nz) || shut(a.P, nx, nz) && !shut(a.P, ox, oz)) { nx = ox; nz = oz; w.dir = -w.dir; w.go = null; } }
      // nobody steps off the kerb to let somebody by, and nobody walks through anybody
      { var ko = kind(a.P, nx, nz); if (ko === 1 && !w.go && kind(a.P, ox, oz) !== 1) { nx = ox; nz = oz; w.off *= 0.5; } var fx = 0, fz = 0; for (j = 0; j < L.length; j++) if (j !== i) close(L[j]); for (j = 0; j < a.here.length; j++) close(a.here[j]); for (j = 0; j < N.length; j++) close(N[j], a.P.ox, a.P.oz); if (fx || fz) { var fl = hyp(fx, fz), fm = Math.min(fl, 1.1) * dt / (fl || 1), gx = nx + fx * fm, gz = nz + fz * fm; if (!hits(a.P, gx, gz, 0.26).hit && !shut(a.P, gx, gz) && dry(a.P, gx, gz) && (kind(a.P, gx, gz) !== 1 || ko === 1)) { nx = gx; nz = gz; } else { nx = ox; nz = oz; } } }
      w.x = nx; w.z = nz; var went = hyp(nx - ox, nz - oz); w.still = went < 0.15 * dt && !(w.go && w.go.wait) ? w.still + dt : Math.max(0, w.still - dt); if (w.still > 3 && a.R() < dt) { w.go = null; w.dir = -w.dir; w.still = 1; }
      if (!w.go) { var ds = (nx - ox) * O.dx + (nz - oz) * O.dz; w.s = clamp(w.s + ds, 0, w.g.len); at(w.g, w.s, O2); if (hyp(O2.x - nx, O2.z - nz) > 2.6) { w.s = clamp(w.s + w.dir * 0.4 * dt, 0, w.g.len); } }
      if (d < 70 || (a.fr + i) % 4 === 0) { var y = high(a.P, nx, nz); w.y += (y - w.y) * Math.min(1, dt * 12); } w.move = w.v < 0.12 ? "idle" : wet > 0.25 && w.who.brolly && w.off > -0.22 ? "brolly" : w.who.tote ? "bag" : "walk"; w.who.umbrella = w.move === "brolly" || wet > 0.25 && w.off > -0.22 && w.v < 0.12 ? w.who.brolly : null; if (w.who.umbrella && w.v < 0.12) { w.move = "brolly"; } else if (w.move === "idle") w.ph += dt * 0.35; if (w.v >= 0.12) w.ph += went / (LVS.StreetPeople.stride(w.who.kind, w.move) * (w.who.size || 1));
    }
  }

  // those who stand and sit: the nearest of them, coming and going when you are not looking
  function standing(a, most) {
    var S = a.W.spots, e = LVS.Bharat.eye(), px = e.x - a.P.ox, pz = e.z - a.P.oz, h = mins() / 60, wet = rain(), few = h > 23.5 || h < 5 ? 0.08 : night() ? 0.4 : 0.9, i, m, L; if ((a.pick = (a.pick || 0) - a.dt) < 0) {
      a.pick = 0.4; L = []; for (i = 0; i < S.length; i++) { m = S[i]; m.d = hyp(m.x - px, m.z - pz); if (!m.held && m.d < 90 && m.hr < few && !(wet > 0.25 && m.move === "sit")) L.push(m); } L.sort(function (u, v) { return u.d - v.d; }); if (L.length > most) L.length = most;
      var keep = a.here.filter(function (q) { return !q.held && (L.indexOf(q) >= 0 || q.d < 60 && q.hr < few && seen(a, q.x, q.z)); }); L.forEach(function (q) { if (keep.length >= most + 4 || keep.indexOf(q) >= 0) return; if (!a.fresh && q.d < 55 && seen(a, q.x, q.z)) return; if (a.walkers.some(function (w) { return hyp(w.x - q.x, w.z - q.z) < 0.7; })) return; keep.push(q); }); a.here = keep; a.fresh = false;
    } a.stand = a.here.length; for (i = 0; i < a.here.length; i++) { m = a.here[i]; if (m.move !== "sit" && hyp(m.x - px, m.z - pz) < 0.9) { var x = m.x + (m.x - px) * 0.1, z = m.z + (m.z - pz) * 0.1; if (!hits(a.P, x, z, 0.28).hit) { m.x = x; m.z = z; } } m.who.umbrella = wet > 0.25 && m.hr < 0.6 ? m.who.brolly : null; }
  }

  /* ---------------- each frame ---------------- */
  var YOU = { kind: "tee", face: 8, top: [0.75, 0.75, 0.74], bottom: [0.12, 0.2, 0.36], trim: [0.1, 0.1, 0.1], skin: 0.3, size: 1, helmet: [0.55, 0.02, 0.03] };
  function draw(a) {
    var F = a.cars, C = a.crowd, q = LVS.Quality.draw(), i, m, wtime = st.elapsed; F.begin(st.camera, q); C.begin(st.camera, q);
    for (i = 0; i < a.parked.length; i++) { m = a.parked[i]; F.add(m.k, m.x, m.y, m.z, m.yaw, m.look); }
    for (i = 0; i < a.movers.length; i++) {
      m = a.movers[i]; F.add(m.k, m.x, m.y, m.z, m.yaw, m.look); if (!m.who) continue; var s = Math.sin(m.yaw), c = Math.cos(m.yaw), z;
      if (TWOW[m.k]) { z = m.k === "bike" ? [0.80, -0.26, 0.82, -0.62] : [0.745, -0.24, 0.775, -0.62]; var ro = m.look.roll || 0, sx = -Math.sin(ro) * 0.8; C.add(m.who, m.x + s * z[1] + c * sx, m.y + z[0], m.z + c * z[1] - s * sx, m.yaw, m.k === "bike" ? "ride" : "scoot", 0, true); if (m.back) C.add(m.back, m.x + s * z[3] + c * sx, m.y + z[2], m.z + c * z[3] - s * sx, m.yaw, "pillion", 0, true); }
      else { m.ph += m.v * (a.dt || 0) / 1.4; C.add(m.who, m.x - s * 1.72, m.y, m.z - c * 1.72, m.yaw, "push", m.ph); }
    }
    if (strays) strays.list.forEach(function (c) { var v = c.car; if (!v.isPlayer || !TWOW[c.k]) return; var g = v.mesh.position, s = Math.sin(v.yaw), k = Math.cos(v.yaw), b = c.k === "bike", z = b ? -0.26 : -0.24, l = -Math.sin(c.look.roll || 0) * 0.8; C.add(YOU, g.x - a.P.ox + s * z + k * l, g.y + (b ? 0.8 : 0.745), g.z - a.P.oz + k * z - s * l, v.yaw, b ? "ride" : "scoot", 0, true); });      // you, in the saddle
    for (i = 0; i < a.walkers.length; i++) { m = a.walkers[i]; C.add(m.who, m.x, m.y, m.z, m.yaw, m.move || "idle", m.ph); }
    for (i = 0; i < a.down.length; i++) { m = a.down[i]; if (!m.hide) C.add(m.who, m.x - a.P.ox, m.y, m.z - a.P.oz, m.yaw, "idle", 0.1, m.lie > 0.4, m.lie); }
    for (i = 0; i < a.here.length; i++) { m = a.here[i]; C.add(m.who, m.x, m.y, m.z, m.yaw, m.who.umbrella ? "brolly" : m.move, m.who.umbrella ? 0.1 : m.ph + wtime * (m.move === "talk" ? 0.3 : 0.36), m.move === "sit"); }
    if (LVS.Locals) LVS.Locals.draw(C, a.P.ox, a.P.oz);      // the residents far off, in the same crowd
    if (LVS.Classes) LVS.Classes.draw(C, a.P.ox, a.P.oz);      // and the children in class (js/03zk-classes.js)
    F.end(); C.end();
  }
  /* how many: more on a stronger machine, fewer at night and in a storm */
  function many() { var q = LVS.Quality.draw(), h = mins() / 60, k = h < 5 ? 0.25 : h < 7 ? 0.6 : h > 22.5 ? 0.5 : 1, w = rain() > 0.5 ? 0.6 : 1; return { cars: Math.round((32 + 14 * q) * k * (A && A.P.key !== "mumbai" ? 0.85 : 1)), folk: Math.max(0, Math.round((30 + 20 * q) * k * w) - locals().length), stand: Math.round(26 * (0.5 + 0.5 * k)), near: Math.round(17 * k), crowd: Math.round(11 * k * w) }; }
  function update(dt, P) {
    if (!st || !LVS.StreetCars.ready()) return; var t0 = performance.now();
    if (A && A.P === P && A.ready && !P.dead) {
      var a = A, n = many(), i; dt = Math.min(dt, 0.1); a.dt = dt; a.t += dt; a.fr = (a.fr || 0) + 1; a.cross = a.cross || []; a.quota = n.near; a.crowded = n.crowd;
      if (a.first) { a.first = false; a.fresh = true; a.pick = 0; standing(a, n.stand); for (i = 0; i < n.cars * 3 && a.movers.length < n.cars; i++) spawn(a, true); for (i = 0; i < n.folk * 3 && a.walkers.length < n.folk; i++) walker(a, true); }
      if (a.fr % 4 === 0 && a.movers.length < n.cars) spawn(a); if (a.fr % 3 === 0 && a.walkers.length < n.folk) walker(a);
      standing(a, n.stand); struck(a); walk(a, dt); lying(a, dt); drive(a, dt); reach(a, dt); draw(a);
    } mine(dt); spent = spent * 0.95 + (performance.now() - t0) * 0.05;
  }
  // may somebody cross from here to there now? (world coordinates)
  function mayCross(x0, z0, x1, z1) { var a = A; return !a || !a.ready || safe(a, { x: x0 - a.P.ox, z: z0 - a.P.oz, go: { x: x1 - a.P.ox, z: z1 - a.P.oz } }); }
  function init(s) { st = s; }
  // for the ambulance (js/06zd-emsplace.js)
  var KIT = { bump: bump, line: line, at: at, hits: hits, built: built, dry: dry, high: high, kind: kind, seen: seen, foot: foot, overlap: overlap };
  return { kit: KIT, aid: aid, taken: taken, _knock: knock, init: init, warm: warm, arrive: arrive, leave: leave, update: update, many: many, mayCross: mayCross, on: function (v) { off = !v; if (off) leave(); }, _: function () { return A; }, _strays: function () { return strays; }, cost: function () { return spent; } };
})();
