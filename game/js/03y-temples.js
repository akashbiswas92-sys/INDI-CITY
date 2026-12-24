/* =========================================================================
   LVS.Temples — 🛕 the real places' temples (js/03u-bharat.js)
   WHERE they stand and what they are called is real (Overture Maps: its
   places of worship, tied to the footprint they are in). HOW they look is
   built here from the northern (Nagara) form, not scanned or copied:
   over the sanctum a curving shikhara in offset, coursed planes with lesser
   spires on its sides, a ribbed amalaka, a golden kalash and a flag that
   follows the wind; over the hall in front a stepped roof; pillars, a
   lintel and a bell at the door; mouldings and niches on the walls.
   Kashi Vishwanath has its gilded spire and dome. Churches get steeples and
   tall windows, mosques domes and minarets, gurudwaras a fluted golden dome,
   chhatris and the Nishan Sahib. Insides: 03z-sacred.js
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Temples = (function () {
  var PAINT = { varanasi: [0xb5452f, 0xcfa06a, 0xe6dac2, 0xc8693a, 0xd8a93f], jaipur: [0xe9ddca, 0xc8745a, 0xdba878, 0xe3c79a], mumbai: [0xe9ddc6, 0xd98a4a] };
  function faith(n) { n = n || ""; return /church|cathedral|chapel/i.test(n) ? "church" : /masjid|mosque/i.test(n) ? "mosque" : /gurudwara|gurdwara|harmandir|akal takht/i.test(n) ? "gurudwara" : "temple"; }
  function height(B) { return { church: 7, mosque: 6 }[faith(B[3])] || 5; }
  function is(B) { return B[2] === 1; }
  function paint(key, B) { if (/Cathedral of the Holy Name/.test(B[3] || "")) return 0x8f8c84; var w = { church: 0xe8dcc2, mosque: 0xf3efe6, gurudwara: 0xf6f3ec }[faith(B[3])]; if (w) return w; if (/Kashi Vishwanath/.test(B[3] || "")) return 0xc27a48; var L = PAINT[key] || PAINT.varanasi, n = 0, s = B[3] || String(B[5]); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return L[n % L.length]; }

  /* ---------------- shapes ---------------- */
  function geo(tri) { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals(); return g; }
  function rings(list, cap) {                     // [[y, [x, z]...]...] joined up, flat faced
    var t = [], i, j; for (i = 0; i + 1 < list.length; i++) { var a = list[i], b = list[i + 1], n = a[1].length; for (j = 0; j < n; j++) { var p = a[1][j], q = a[1][(j + 1) % n], r = b[1][(j + 1) % n], s = b[1][j]; t.push(p[0], a[0], p[1], s[0], b[0], s[1], r[0], b[0], r[1], p[0], a[0], p[1], r[0], b[0], r[1], q[0], a[0], q[1]); } }
    if (cap) { var L = list[list.length - 1]; for (j = 1; j + 1 < L[1].length; j++) t.push(L[1][0][0], L[0], L[1][0][1], L[1][j + 1][0], L[0], L[1][j + 1][1], L[1][j][0], L[0], L[1][j][1]); } return t;
  }
  // the plan: a square whose sides step out twice towards the middle
  function ratha(w) { var S = [[-0.8, 0.8], [-0.56, 0.8], [-0.56, 0.91], [-0.29, 0.91], [-0.29, 1], [0.29, 1], [0.29, 0.91], [0.56, 0.91], [0.56, 0.8]], o = []; for (var k = 0; k < 4; k++) { var c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k]; S.forEach(function (q) { o.push([(q[0] * c + q[1] * s) * w, (-q[0] * s + q[1] * c) * w]); }); } return o; }
  function square(w) { return [[-w, w], [w, w], [w, -w], [-w, -w]]; }
  function spire(H, N, fine) {                    // half width 1, height H; each course a lip and a groove
    var L = [[0, (fine ? ratha : square)(1.06)], [H * 0.05, (fine ? ratha : square)(1.06)]]; for (var i = 0; i < N; i++) { var t = i / N, t2 = (i + 0.72) / N, f = function (v) { return 1 - 0.7 * Math.pow(v, 1.9) - 0.04 * v; }, y = function (v) { return H * (0.05 + 0.95 * v); }; L.push([y(t), (fine ? ratha : square)(f(t))], [y(t2), (fine ? ratha : square)(f(t2))], [y(t2), (fine ? ratha : square)(f(t2) * 0.93)]); } L.push([H, (fine ? ratha : square)(0.24)]); return rings(L, true);
  }
  function at(tri, x, y, z, s) { return tri.map(function (v, i) { return v * s + [x, y, z][i % 3]; }); }
  function amalaka(y, r) { var L = [[0, 0.7], [0.12, 1], [0.3, 1.06], [0.48, 1], [0.6, 0.7]].map(function (q) { var o = []; for (var i = 0; i < 24; i++) { var a = -i / 24 * Math.PI * 2, k = r * q[1] * (i % 2 ? 0.88 : 1); o.push([Math.cos(a) * k, Math.sin(a) * k]); } return [y + q[0] * r, o]; }); return rings(L, true); }
  function kalash() { return new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.09, 0.06], [0.2, 0.16], [0.24, 0.28], [0.17, 0.4], [0.07, 0.45], [0.13, 0.5], [0.05, 0.6], [0.02, 0.82], [0, 0.84]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 10); }
  function tower() { var t = spire(3.3, 9, true), m = spire(1.7, 4, false); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { t = t.concat(at(m, d[0] * 0.74, 0, d[1] * 0.74, 0.5), at(m, d[0] * 0.9, 0, d[1] * 0.9, 0.3)); }); [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (d) { t = t.concat(at(m, d[0] * 0.72, 0, d[1] * 0.72, 0.28)); }); return geo(t.concat(amalaka(3.3, 0.4))); }
  function stepped() { var L = []; for (var i = 0; i < 7; i++) { var w = 1.02 - i * 0.125, y = i * 0.15; L.push([y, square(w)], [y + 0.07, square(w)], [y + 0.15, square(w - 0.09)]); } return geo(rings(L, true).concat(amalaka(1.05, 0.2))); }
  function dome() { return new THREE.LatheGeometry([[1, 0], [1.05, 0.1], [1.05, 0.2], [0.98, 0.24], [1.02, 0.45], [0.95, 0.75], [0.76, 1.02], [0.46, 1.22], [0.2, 1.3], [0.26, 1.34], [0.2, 1.4], [0, 1.42]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 24); }
  function niche(rim) { var s = new THREE.Shape(), w = rim ? 0.46 : 0.33, h = rim ? 1.2 : 1.05; s.moveTo(-w, rim ? -0.1 : 0); s.lineTo(w, rim ? -0.1 : 0); s.lineTo(w, h); s.quadraticCurveTo(w * 0.8, h + w * 0.7, 0, h + w * 1.3); s.quadraticCurveTo(-w * 0.8, h + w * 0.7, -w, h); return new THREE.ExtrudeGeometry(s, { depth: rim ? 0.1 : 0.12, bevelEnabled: false, curveSegments: 4 }); }

  /* ---------------- a wall's mouldings (called for each stretch of a temple's outside wall) ---------------- */
  function bands(B, x1, z1, x2, z2, nx, nz, base, top, col, lintel) {
    [[base - 0.3, base + 0.35, 0.16], [base + 0.35, base + 0.5, 0.09], [base + 3.1, base + 3.25, 0.08], [top - 0.35, top - 0.12, 0.14], [top - 0.12, top + 0.08, 0.26]].forEach(function (b) {
      if (lintel && b[0] < base + 2.3) return; var l = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / l, uz = (z2 - z1) / l, o = b[2], ax = x1 - ux * o * 0.98, az = z1 - uz * o * 0.98, bx = x2 + ux * o * 0.98, bz = z2 + uz * o * 0.98, c = col; if (l < 0.3) return;
      function v(x, y, z, u, w) { return B.v(x, y, z, u, w, c); } var A = [ax + nx * o, az + nz * o], D = [bx + nx * o, bz + nz * o];
      B.quad(v(A[0], b[0], A[1], 0, 0), v(A[0], b[1], A[1], 0, b[1] - b[0]), v(D[0], b[1], D[1], l, b[1] - b[0]), v(D[0], b[0], D[1], l, 0)); [b[1], b[0]].forEach(function (y) { B.quad(v(ax, y, az, 0, 0), v(A[0], y, A[1], 0, o), v(D[0], y, D[1], l, o), v(bx, y, bz, l, 0)); });
      [[ax, az, A], [bx, bz, D]].forEach(function (e) { B.quad(v(e[0], b[0], e[1], 0, 0), v(e[0], b[1], e[1], 0, 1), v(e[2][0], b[1], e[2][1], o, 1), v(e[2][0], b[0], e[2][1], o, 0)); });
    });
  }

  /* ---------------- all of a place's temples at once ---------------- */
  function build(P, H) {                          // H: inst(list…), std, rock from 03u
    var I = LVS.Interiors, gold = H.std(P, 0xf0b32c, 0.24), stone = H.rock(0xffffff, 2), T = { tower: [], step: [], dome: [], kal: [], rim: [], dark: [], pil: [], lin: [], bell: [], gt: [], gd: [], pole: [], flag: [] }; gold.metalness = 0.85; P.temples = []; var rest = [];
    P.recs.forEach(function (R) {
      if (!R.temple) return; if (R.temple.faith !== "temple") { rest.push(R); return; } P.temples.push(R); var d = R.doors[0], a = Math.atan2(-d.nz, -d.nx), F = I.frame(d.x, d.z, a), ring = R.rings[0], pts = [], u, v, y = R.top, c = R.temple.col, yaw = Math.atan2(d.nx, d.nz), isKV = /Kashi Vishwanath/.test(R.name);
      ring.forEach(function (q) { var e = F.inv(q[0], q[1]); pts.push(e); }); var u0 = Math.min.apply(0, pts.map(function (q) { return q[0]; })), u1 = Math.max.apply(0, pts.map(function (q) { return q[0]; })), v1 = Math.max.apply(0, pts.map(function (q) { return q[1]; })), S = [];
      var st = Math.max(0.4, Math.min(1.2, (u1 - u0) / 24)); for (u = u0 + 0.2; u < u1; u += st) for (v = 0.3; v < v1; v += st) { var q = F(u, v); if (!I.has(ring, q[0], q[1])) continue; var e = I.dist(ring, q[0], q[1]); if (e > 0.7) S.push([u, v, e]); } if (!S.length) return;
      function best(cap, f) { var b = null, k = -1e9; S.forEach(function (s) { var w = f(s); if (w === null) return; w += Math.min(s[2], cap) * 2; if (w > k) { k = w; b = s; } }); return b; }
      function put(L, s, k, yy) { var q = F(s[0], s[1]); L.push([q[0] - P.ox, yy === undefined ? y : yy, q[1] - P.oz, k, yaw, c]); return q; }
      var A = best(4.2, function (s) { return s[1] * 0.12 - Math.abs(s[0]) * 0.03; }), k1 = Math.min(3.4, A[2] * 0.86), top = 3.3 + 0.24;
      put(isKV ? T.gt : T.tower, A, k1); put(T.kal, A, k1 * 0.75, y + k1 * top); var pq = F(A[0] + k1 * 0.12, A[1]); T.pole.push([pq[0] - P.ox, y + k1 * 3.2, pq[1] - P.oz, 1, 0]); T.flag.push([pq[0] - P.ox, y + k1 * 3.2 + 2.5, pq[1] - P.oz, 1, 0]);
      var M = best(3.2, function (s) { return Math.hypot(s[0] - A[0], s[1] - A[1]) < k1 * 1.12 + Math.min(3.2, s[2]) * 0.9 ? null : -s[1] * 0.1 - Math.abs(s[0]) * 0.05; });
      if (M) { var k2 = Math.min(3, M[2] * 0.86); put(isKV ? T.gd : T.step, M, k2); put(T.kal, M, k2 * 0.45, y + k2 * (isKV ? 1.4 : 1.15)); }
      if (isKV) { var N = best(1.6, function (s) { return Math.hypot(s[0] - A[0], s[1] - A[1]) < k1 * 1.1 + 1.6 || M && Math.hypot(s[0] - M[0], s[1] - M[1]) < k2 + 1.6 ? null : s[1] * 0.1; }); if (N) { put(T.tower, N, 1.4); put(T.kal, N, 1, y + 1.4 * top); } }
      // the doorway: two pillars, a lintel, a bell
      [-0.98, 0.98].forEach(function (s) { put(T.pil, [s, -0.24], 1, R.base); }); put(T.lin, [0, -0.24], 1, R.base); put(T.bell, [0, -0.3], 1, R.base + 2.62);
      // niches along the walls, clear of the door
      for (var i = 0; i < ring.length; i++) { var p = ring[i], r = ring[(i + 1) % ring.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.floor(l / 2.3), nx = (r[1] - p[1]) / l, nz = -(r[0] - p[0]) / l; if (I.has(ring, (p[0] + r[0]) / 2 + nx * 0.1, (p[1] + r[1]) / 2 + nz * 0.1)) { nx = -nx; nz = -nz; } for (var j = 0; j < Math.min(n, 14); j++) { var w = (j + 0.5) / n, x = p[0] + (r[0] - p[0]) * w, z = p[1] + (r[1] - p[1]) * w; if (Math.hypot(x - d.x, z - d.z) < 1.9) continue; var it = [x - P.ox, R.base + 0.95, z - P.oz, 1, Math.atan2(nx, nz), c]; T.rim.push(it); T.dark.push(it); } }
    });
    if (rest.length) others(P, H, rest, gold, stone); if (!P.temples.length) return;
    function mk(g, m, L, cast, tint) { var o = H.inst(P, g, m, L, cast); if (o && tint) { var cc = new THREE.Color(); L.forEach(function (l, i) { cc.setHex(l[5]); if (tint !== 1) cc.multiplyScalar(tint); o.setColorAt(i, cc); }); } return o; }
    function uv(g) { H.metres(g); return g; }
    mk(uv(tower()), stone, T.tower, true, 1); mk(uv(stepped()), stone, T.step, true, 1); mk(uv(tower()), gold, T.gt, true); mk(dome(), gold, T.gd, true); mk(kalash(), gold, T.kal, true);
    mk(uv(niche(true)), stone, T.rim, false, 1.12); mk(niche(false), H.std(P, 0x3a1712, 0.9), T.dark);
    var pl = new THREE.LatheGeometry([[0.2, 0], [0.2, 0.3], [0.14, 0.36], [0.15, 0.9], [0.19, 1], [0.15, 1.1], [0.13, 2], [0.19, 2.12], [0.13, 2.24], [0.24, 2.5], [0.24, 2.6]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 12); mk(uv(pl), stone, T.pil, true, 1.1); mk(uv(new THREE.BoxGeometry(2.7, 0.36, 0.56).translate(0, 2.78, 0)), stone, T.lin, true, 1);
    mk(new THREE.LatheGeometry([[0.13, -0.24], [0.1, -0.16], [0.075, -0.04], [0.02, 0], [0.012, 0.02], [0.012, 0.16]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 12), gold, T.bell);
    mk(new THREE.CylinderGeometry(0.025, 0.035, 2.6, 5).translate(0, 1.3, 0), H.std(P, 0x8a7a5a, 0.6), T.pole);
    var fl = new THREE.BufferGeometry(); fl.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.8, 0, 0.7, -0.2, 0.07, 0, -0.8, 0, 0.7, -0.62, 0.07, 0.7, -0.2, 0.07, 0.7, -0.2, 0.07, 0.7, -0.62, 0.07, 1.5, -0.42, -0.05], 3)); fl.computeVertexNormals(); P.flags = mk(fl, H.std(P, 0xff7a1a, 0.85, true), T.flag, true); P.flagAt = T.flag;
  }

  var D = null, rung = -99;
  function update(P) {
    var W = LVS.Climate ? LVS.Climate.wind() : { x: 1, z: 0, s: 2 }, st = LVS.State.state, t = st.elapsed, p = st.player; if (!P.flags) return; D = D || new THREE.Object3D();
    var a = Math.atan2(-W.z, W.x), k = Math.min(1, W.s / 5); P.flagAt.forEach(function (f, i) { D.position.set(f[0], f[1], f[2]); D.rotation.set(0, a + Math.sin(t * (4 + W.s * 0.7) + i) * (0.12 + 0.12 * k) + Math.sin(t * 1.3 + i * 2) * 0.12, -(1 - k) * 0.95 + Math.sin(t * 5 + i) * 0.05, "YXZ"); D.updateMatrix(); P.flags.setMatrixAt(i, D.matrix); }); P.flags.instanceMatrix.needsUpdate = true;
    if (t - rung > 12) P.temples.forEach(function (R) { var d = R.doors[0]; if (t - rung > 12 && Math.hypot(d.x - p.x, d.z - p.z) < 0.7 && Math.abs(p.y - R.base) < 1) { rung = t; bell(); } });
  }
  var ac = null;
  function bell() { try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; ac = ac || new (window.AudioContext || window.webkitAudioContext)(); [[1046, 0.09, 2.6], [2093 * 1.003, 0.05, 1.7], [2794, 0.035, 1.1], [4400, 0.015, 0.5]].forEach(function (q) { var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.frequency.value = q[0]; g.gain.setValueAtTime(q[1], n); g.gain.exponentialRampToValueAtTime(0.0001, n + q[2]); o.connect(g); g.connect(ac.destination); o.start(n); o.stop(n + q[2]); }); } catch (e) {} }

  /* ---------------- the other faiths' towers and domes ---------------- */
  var ONION = [[1, 0], [1.08, 0.04], [1.08, 0.14], [0.98, 0.18], [1.06, 0.45], [1.04, 0.7], [0.88, 1.02], [0.6, 1.3], [0.3, 1.5], [0.1, 1.66]];
  function flute(g, n, k) { var p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 - k * Math.abs(Math.sin(a * n / 2)); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g; }
  function sculpt(fn) { var s = LVS.Daily.pen(); fn(s); return LVS.Daily.bake(s); }
  var TOP = {
    dome: function (s) { s.lat("white", ONION, 0, 0, 0, 1, 1, 28).lat("gold", [[0.1, 1.64], [0.17, 1.72], [0.05, 1.8], [0.11, 1.87], [0.03, 1.95], [0, 2.2]], 0, 0, 0, 1, 1, 10); },
    minaret: function (s) { s.lat("white", [[0.95, 0], [0.95, 0.5], [0.75, 0.6], [0.66, 5], [0.95, 5.2], [1, 5.5], [0.62, 5.52], [0.52, 9], [0.8, 9.2], [0.85, 9.45], [0.4, 9.46]], 0, 0, 0, 1, 1, 14); for (var i = 0; i < 6; i++) s.tube("white", [[Math.cos(i * 1.047) * 0.5, 9.4, Math.sin(i * 1.047) * 0.5], [Math.cos(i * 1.047) * 0.5, 10.7, Math.sin(i * 1.047) * 0.5]], [0.06, 0.06], 1, 6); s.lat("white", ONION.map(function (q) { return [q[0] * 0.66, 10.7 + q[1] * 0.75]; }), 0, 0, 0, 1, 1, 16).tube("gold", [[0, 11.9, 0], [0, 12.6, 0]], [0.05, 0.01], 1, 6); },
    steeple: function (s) { s.box("cream", 0, 2.4, 0, 2.6, 4.8, 2.6).box("white", 0, 1.1, 0, 2.8, 0.18, 2.8).box("white", 0, 4.8, 0, 2.95, 0.25, 2.95); [[0, 1.31, 0], [1.31, 0, 1], [0, -1.31, 0], [-1.31, 0, 1]].forEach(function (q) { var g = new THREE.ShapeGeometry(LVS.Sacred.arch(0.55, 1.7), 6); g.rotateY(q[2] ? Math.PI / 2 : 0); s.add("dark", g.translate(q[0], 1.7, q[1])); for (var i = 0; i < 6; i++) s.box("cream", q[0] * 1.01, 1.9 + i * 0.28, q[1] * 1.01, q[2] ? 0.05 : 1.05, 0.05, q[2] ? 1.05 : 0.05); }); s.add("rose", new THREE.ConeGeometry(1.75, 5.6, 4).rotateY(Math.PI / 4).translate(0, 7.7, 0)); [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]].forEach(function (q) { s.add("white", new THREE.ConeGeometry(0.22, 1.2, 4).translate(q[0], 5.5, q[1])); }); s.box("gold", 0, 11.1, 0, 0.1, 1.5, 0.1).box("gold", 0, 11.35, 0, 0.8, 0.1, 0.1); },
    // the cathedral's: grey stone outlined in white, eight-sided stone spires with pinnacles
    spireg: function (s) { s.box("grey", 0, 3, 0, 2.6, 6, 2.6); [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (q) { s.box("grey", q[0] * 1.25, 2.9, q[1] * 1.25, 0.42, 5.8, 0.42).box("white", q[0] * 1.25, 5.85, q[1] * 1.25, 0.54, 0.14, 0.54); s.add("grey", new THREE.ConeGeometry(0.3, 1.7, 6).translate(q[0] * 1.25, 6.75, q[1] * 1.25)); }); [1.1, 3.2, 5.95].forEach(function (y) { s.box("white", 0, y, 0, 2.74, 0.16, 2.74); }); [[0, 1.31, 0], [1.31, 0, 1], [0, -1.31, 0], [-1.31, 0, 1]].forEach(function (q) { var g = new THREE.ShapeGeometry(LVS.Sacred.arch(0.72, 2.1), 6), h = new THREE.ShapeGeometry(LVS.Sacred.arch(0.5, 1.8), 6); if (q[2]) { g.rotateY(Math.PI / 2); h.rotateY(Math.PI / 2); } s.add("white", g.translate(q[0], 3.45, q[1])); s.add("dark", h.translate(q[0] * 1.015, 3.55, q[1] * 1.015)); });
      s.add("grey", new THREE.ConeGeometry(1.25, 7, 8).translate(0, 9.5, 0)); [0.25, 0.5].forEach(function (k) { s.add("white", new THREE.CylinderGeometry(1.25 * (1 - k) - 0.0, 1.25 * (1 - k) + 0.05, 0.12, 8).translate(0, 6 + 7 * k, 0)); }); s.box("gold", 0, 13.5, 0, 0.09, 1.2, 0.09).box("gold", 0, 13.65, 0, 0.6, 0.09, 0.09); },
    chhatri: function (s) { s.box("white", 0, 0.1, 0, 1.9, 0.2, 1.9); [[0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]].forEach(function (q) { s.lat("white", [[0.13, 0.2], [0.09, 0.35], [0.08, 1.4], [0.14, 1.6]], q[0], 0, q[1], 1, 1, 10); }); s.box("white", 0, 1.7, 0, 2.1, 0.16, 2.1).lat("white", ONION.map(function (q) { return [q[0] * 0.78, 1.78 + q[1] * 0.72]; }), 0, 0, 0, 1, 1, 18).lat("gold", [[0.08, 2.95], [0.13, 3.03], [0.03, 3.12], [0, 3.4]], 0, 0, 0, 1, 1, 8); },
    nishan: function (s) { s.lat("marble", [[0.7, 0], [0.7, 0.3], [0.45, 0.35], [0.4, 0.9], [0.2, 0.95]], 0, 0, 0, 1, 1, 14).tube("orange", [[0, 0.8, 0], [0, 11, 0]], [0.13, 0.09], 1, 9).tube("steel", [[0, 11, 0], [0, 11.7, 0]], [0.05, 0.01], 1, 6).ring("steel", 0, 11.35, 0, 0.16, 0.02); s.tube("orange", [[0.05, 10.6, 0], [0.7, 10.3, 0.05], [1.5, 10, -0.05]], [0.02, 0.02, 0.02], 6, 4); }
  };
  function gdome() { return flute(new THREE.LatheGeometry(ONION.concat([[0.16, 1.72], [0.05, 1.8], [0.12, 1.87], [0.03, 1.96], [0, 2.25]]).map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 64), 16, 0.06); }
  function others(P, H, list, gold, stone) {
    var I = LVS.Interiors, T = { dome: [], minaret: [], steeple: [], spireg: [], chhatri: [], nishan: [], gd: [], rim: [], pane: [], kal: [] }, GB = [], GN = [], GI = [];
    list.forEach(function (R) {
      var f = R.temple.faith, d = R.doors[0], F = I.frame(d.x, d.z, Math.atan2(-d.nz, -d.nx)), ring = R.rings[0], y = R.top, yaw = Math.atan2(d.nx, d.nz), S = [], us = ring.map(function (q) { return F.inv(q[0], q[1]); }), u, v, u0 = 1e9, u1 = -1e9, v1 = 0, harm = !!R.temple.mid, SF = R.shaft && I.frame(R.shaft.x, R.shaft.z, R.shaft.a); us.forEach(function (q) { u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v1 = Math.max(v1, q[1]); });
      var st = Math.max(0.4, Math.min(1.2, (u1 - u0) / 26)); for (u = u0 + 0.2; u < u1; u += st) for (v = 0.2; v < v1; v += st) { var q = F(u, v); if (!I.has(ring, q[0], q[1])) continue; var e = I.dist(ring, q[0], q[1]); if (R.shaft) { var hq = SF.inv(q[0], q[1]); if (Math.abs(hq[0]) < R.shaft.w / 2 + 0.6 && hq[1] > -1.4 && hq[1] < R.shaft.l + 0.6) e = 0; } if (e > 0.6) S.push([u, v, e]); } if (!S.length) return;
      function pick(fn) { var b = null, k = -1e9; S.forEach(function (s) { var w = fn(s); if (w !== null && w > k) { k = w; b = s; } }); return b; } function put(L, s, k, yy) { var q = F(s[0], s[1]); L.push([q[0] - P.ox, yy === undefined ? y : yy, q[1] - P.oz, k, yaw]); return s; } var taken = []; function clear(s, r) { return taken.every(function (t) { return Math.hypot(t[0] - s[0], t[1] - s[1]) > t[2] + r; }); } function take(s, r) { taken.push([s[0], s[1], r]); }
      if (f === "church") {
        var twin = /cathedral/i.test(R.name) ? [-1, 1] : [0]; twin.forEach(function (e) { var s = pick(function (s) { var w = Math.min(s[2], 1.6) / 1.35; return clear(s, 1.4) ? Math.min(1, w) * 6 - s[1] * 0.6 + (e ? e * s[0] * 0.35 : -Math.abs(s[0]) * 0.4) : null; }); if (s) { var k = Math.min(1.25, Math.max(0.45, s[2] / 1.35)); put(/Cathedral of the Holy Name/.test(R.name) ? T.spireg : T.steeple, s, k); take(s, 1.4 * k); } });
      } else if (f === "mosque") {
        for (var i = 0; i < 3; i++) { var s = pick(function (s) { var r = Math.min(3.6 - (i ? 1.1 : 0), s[2] * 0.85); return clear(s, r * 1.05) ? r * 3 - Math.abs(s[0]) * 0.03 : null; }); if (!s) break; var r = Math.min(3.6 - (i ? 1.1 : 0), s[2] * 0.85); if (r < 0.5) break; put(T.dome, s, r); take(s, r); }
        [-1, 1].forEach(function (e) { var s = pick(function (s) { return clear(s, 0.9) && s[2] > 0.65 ? e * s[0] - s[1] * 0.8 : null; }); if (s) { var k = Math.min(1, s[2] / 0.9 + 0.15, (R.top - R.base) / 6); put(T.minaret, s, k); take(s, 1); } });
      } else {
        var c = harm ? pick(function (s) { return -Math.hypot(s[0], s[1] - v1 / 2); }) : pick(function (s) { return Math.min(s[2], 4) * 3 - Math.abs(s[0]) * 0.05; }), k = Math.min(harm ? 4.2 : 3.6, c[2] * 0.8); put(T.gd, c, k); take(c, k);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (e) { var s = pick(function (s) { return clear(s, 1) && s[2] > 0.9 ? e[0] * s[0] + e[1] * s[1] : null; }); if (s) { put(T.chhatri, s, Math.min(1, s[2] / 1.05)); take(s, 1); } }); if (!harm) { var n = pick(function (s) { return clear(s, 0.7) ? -s[1] - Math.abs(s[0]) * 0.1 : null; }); if (n) put(T.nishan, n, 0.8); }
      }
      // tall windows and arches along the walls; on the Harmandir Sahib gilded copper above the marble
      var hs = { church: 2.1, mosque: 1.9, gurudwara: 1.5 }[f], gap = hs * 1.7;
      for (i = 0; i < ring.length; i++) {
        var p = ring[i], o = ring[(i + 1) % ring.length], l = Math.hypot(o[0] - p[0], o[1] - p[1]), m = Math.floor(l / gap), nx = (o[1] - p[1]) / l, nz = -(o[0] - p[0]) / l; if (l < 0.05) continue; if (I.has(ring, (p[0] + o[0]) / 2 + nx * 0.1, (p[1] + o[1]) / 2 + nz * 0.1)) { nx = -nx; nz = -nz; }
        for (var j = 0; j < Math.min(m, 30); j++) { var w = (j + 0.5) / m, x = p[0] + (o[0] - p[0]) * w, z = p[1] + (o[1] - p[1]) * w; if (!R.doors.some(function (e) { return Math.hypot(x - e.x, z - e.z) < 1 + hs * 0.6; })) { var it = [x - P.ox, R.base + 0.9, z - P.oz, hs, Math.atan2(nx, nz)]; T.rim.push(it); T.pane.push(it); } for (var fl = 1; fl < R.fl; fl++) { var i2 = [x - P.ox, R.base + fl * R.fh + 1, z - P.oz, 1.4, Math.atan2(nx, nz)]; if (!harm) T.rim.push(i2); T.pane.push(i2); } if (harm) T.kal.push([x - P.ox, y + 0.8, z - P.oz, 0.6, 0]); }
        if (harm) [[R.base + 3.6, y + 0.82, 0.07]].forEach(function (b) { var n = GB.length / 3; [[p, b[0]], [p, b[1]], [o, b[1]], [o, b[0]]].forEach(function (e) { GB.push(e[0][0] - P.ox + nx * b[2], e[1], e[0][1] - P.oz + nz * b[2]); GN.push(nx, 0, nz); }); GI.push(n, n + 1, n + 2, n, n + 2, n + 3); });
      }
    });
    T.rim.concat(T.pane).forEach(function (q, i) { if (i < T.rim.length || T.rim.indexOf(q) < 0) { q[0] += Math.sin(q[4]) * 0.02; q[2] += Math.cos(q[4]) * 0.02; } });
    var pm = LVS.Daily.paint(), glass = H.std(P, 0x161c26, 0.32); glass.emissive.setHex(0xffc27a); glass.emissiveIntensity = 0; P.lit.push(glass); Object.keys(TOP).forEach(function (k) { H.inst(P, sculpt(TOP[k]), pm, T[k], true); }); H.inst(P, gdome(), gold, T.gd, true); H.inst(P, kalash(), gold, T.kal); var ng = niche(true); H.metres(ng); H.inst(P, ng, stone, T.rim); H.inst(P, niche(false), glass, T.pane);
    if (GI.length) { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(GB, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(GN, 3)); g.setIndex(GI); var gm = H.std(P, 0xf0b32c, 0.3, true); gm.metalness = 0.8; var o = new THREE.Mesh(g, gm); o.castShadow = o.receiveShadow = true; o.userData.noEdit = true; P.group.add(o); }
  }
  // one of them by itself, for World Studio
  function piece(k) { var g, m = LVS.Daily.paint(), G = new THREE.Group(), s = 1; if (k === "tower" || k === "step") { g = k === "tower" ? tower() : stepped(); m = LVS.Sacred.mats().stone; s = 2; } else if (k === "gdome") { g = gdome(); m = LVS.Sacred.mats().gold; s = 2; } else { g = sculpt(TOP[k]); if (k === "dome") s = 2; } var o = new THREE.Mesh(g, m); o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; G.add(o); if (k === "tower") { var a = new THREE.Mesh(kalash(), LVS.Sacred.mats().gold); a.position.y = 7; a.scale.setScalar(1.5); G.add(a); } return G; }
  return { is: is, paint: paint, bands: bands, build: build, update: update, piece: piece, faith: faith, height: height };
})();
