/* =========================================================================
   LVS.Blocks — 🏢 real buildings, every storey of them
   ---------------------------------------------------------------------------
   The seafront row, the islands' apartment blocks and office towers are
   built here, storey by storey:
   - outer walls with real window openings: a glazed pane in an aluminium
     frame, a sill outside, balconies on the upper floors of homes;
   - a main door (a real leaf on a hinge, js/03k-doors.js) into the stair
     hall, the shop's open front with its shutter rolled up and its sign;
   - a staircase that turns at every landing, from the ground floor up to
     the roof terrace (and a lift, 🛗 js/03m-storeys.js, in the wide ones);
   - floors with tiles, ceilings with lights, and on every storey one or two
     homes, 1 RK to 4 BHK, laid out and furnished by js/03ye-homes.js (or
     open-plan offices with desks);
   - on the seafront (o.deco) the fronts of old Bombay: rounded balconies,
     bands and fins, railings, sun shades, grilles, AC boxes, drainpipes,
     tanks and tin sheds on the roofs. All outside walls are weathered by
     LVS.Bayfront.skin (js/03yd-bayfront.js).
   Far away a block is one simple mesh (its outside, windows dark); near
   it, its storeys (each storey is its own few meshes, so when you look
   down from above, 📷 Top, the ones over your storey lift away).
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.Blocks = (function () {
  var all = [], M = null, cur = null, shown = null, acc = 0, nid = 0;
  var T = 0.25;                                // outer wall thickness

  /* ---------------- materials ---------------- */
  function canvasTex(w, h, draw, rep) {
    var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function mats() {
    if (M) return M;
    var r = 9; function R() { r = (r * 16807) % 2147483647; return r / 2147483647; }
    // a plaster grain: everything opaque is vertex colour × this
    var grain = canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = "#f2f2f2"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 9000; i++) { var v = 224 + Math.floor(R() * 31); g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (0.25 + R() * 0.3) + ")"; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    });
    var tiles = canvasTex(256, 256, function (g, w, h) {
      var s = w / 4;
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var v = 225 + Math.floor(R() * 25); g.fillStyle = "rgb(" + v + "," + v + "," + (v - 6) + ")"; g.fillRect(i * s, j * s, s, s);
        for (var q = 0; q < 40; q++) { g.fillStyle = "rgba(150,140,130,0.12)"; g.fillRect(i * s + R() * s, j * s + R() * s, 2 + R() * 6, 1); } }
      g.strokeStyle = "rgba(90,80,70,0.34)"; g.lineWidth = 1.5; for (var k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, h); g.stroke(); g.beginPath(); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
    });
    M = {
      op: LVS.Bayfront.skin(new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 0.86 })),
      fl: new THREE.MeshStandardMaterial({ color: 0xb8b3a9, vertexColors: true, map: tiles, roughness: 0.5 }),
      gl: LVS.Bayfront.glass(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.45, transparent: true, depthWrite: false, envMapIntensity: 1.7, side: THREE.DoubleSide })),
      lamp: new THREE.MeshBasicMaterial({ color: 0xfff4dc })
    };
    M.gl.userData.glass = true; M.gl.name = "block-glass";
    return M;
  }
  var signCache = {};
  function signMat(text, bg, fg) {
    var k = text + bg + fg; if (signCache[k]) return signCache[k];
    var t = canvasTex(512, 96, function (g, w, h) {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(0, 0, w, 10);
      g.fillStyle = fg; g.font = "bold 46px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 3, w - 30);
    });
    return (signCache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x222222, emissiveMap: t }));
  }

  /* ---------------- geometry: boxes in the building's own frame (front at +z) ---------------- */
  var col = null;
  // s: what it is, for the weathering shader (0 inside, 1 painted outside, 2 a window from outside, 2.5 lit at night, 3 metal, cloth, plastic)
  function Acc(s) { return { p: [], n: [], c: [], u: [], k: [], s: s || 0 }; }
  function vtx(A, x, y, z, n, r, g, b, u, v) { A.p.push(x, y, z); A.n.push(n[0], n[1], n[2]); A.c.push(r, g, b); A.u.push(u, v); A.k.push(A.s); }
  // four corners, anticlockwise from outside
  function quad(A, a, b, c, d, hex, dim) {
    if (!col) col = new THREE.Color(); col.setHex(hex); var m = dim || 1, X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], P = d[0] - a[0], Q = d[1] - a[1], R = d[2] - a[2], n = [Y * R - Z * Q, Z * P - X * R, X * Q - Y * P], l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    [a, b, c, a, c, d].forEach(function (v) { vtx(A, v[0], v[1], v[2], n, col.r * m, col.g * m, col.b * m, (v[0] + v[2]) * 0.5, v[1] * 0.5); });
  }
  function as(A, s, f) { var o = A.s; A.s = s; f(); A.s = o; }
  // faces: "+x-x+y-y+z-z" (all by default)
  // (written out face by face, with no arrays made per call: a city's blocks call it some hundred thousand times;
  //  the corners, their order, normals and uv are exactly those of the table it replaced)
  function bv(A, x, y, z, nx, ny, nz, uvS) {
    A.p.push(x, y, z); A.n.push(nx, ny, nz); A.c.push(col.r, col.g, col.b); A.k.push(A.s);
    // uv: metres, from the face's own plane
    if (ny) A.u.push(x * uvS, z * uvS); else if (nx) A.u.push(z * uvS, y * uvS); else A.u.push(x * uvS, y * uvS);
  }
  // one face: corners a b c d, as the two triangles a b c, a c d
  function bf(A, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, uvS) {
    bv(A, ax, ay, az, nx, ny, nz, uvS); bv(A, bx, by, bz, nx, ny, nz, uvS); bv(A, cx, cy, cz, nx, ny, nz, uvS);
    bv(A, ax, ay, az, nx, ny, nz, uvS); bv(A, cx, cy, cz, nx, ny, nz, uvS); bv(A, dx, dy, dz, nx, ny, nz, uvS);
  }
  function box(A, hex, x0, x1, y0, y1, z0, z1, faces, uvS) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    faces = faces || "+x-x+y-y+z-z"; uvS = uvS || 0.5;
    if (!col) col = new THREE.Color();
    col.setHex(hex);
    if (faces.indexOf("+x") >= 0) bf(A, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0, uvS);
    if (faces.indexOf("-x") >= 0) bf(A, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0, uvS);
    if (faces.indexOf("+z") >= 0) bf(A, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1, uvS);
    if (faces.indexOf("-z") >= 0) bf(A, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1, uvS);
    if (faces.indexOf("+y") >= 0) bf(A, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 1, 0, uvS);
    if (faces.indexOf("-y") >= 0) bf(A, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, 0, -1, 0, uvS);
  }
  function cyl(A, hex, x, y0, y1, z, r, seg) {
    var g = new THREE.CylinderGeometry(r, r, y1 - y0, seg || 12).toNonIndexed(); g.translate(x, (y0 + y1) / 2, z);
    if (!col) col = new THREE.Color(); col.setHex(hex);
    var P = g.attributes.position, N = g.attributes.normal;
    for (var i = 0; i < P.count; i++) { A.p.push(P.getX(i), P.getY(i), P.getZ(i)); A.n.push(N.getX(i), N.getY(i), N.getZ(i)); A.c.push(col.r, col.g, col.b); A.u.push(P.getX(i) * 0.5, P.getY(i) * 0.5); A.k.push(A.s); }
  }
  function geo(A) {
    if (!A.p.length) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(A.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(A.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(A.u, 2)); g.setAttribute("aSkin", new THREE.Float32BufferAttribute(A.k, 1));
    g.computeBoundingSphere(); return g;
  }
  function mesh(A, m, shadow) { var g = geo(A); if (!g) return null; var o = new THREE.Mesh(g, m); o.castShadow = !!shadow; o.receiveShadow = true; o.userData.noEdit = true; o.userData.blk = 1; return o; }
  // several accumulators one after the other, straight into typed arrays (the same numbers as before, without the copying
  // one element at a time into a new list; geo() takes these as they are)
  function joinAcc(list) {
    var o = { s: 0 };
    ["p", "n", "c", "u", "k"].forEach(function (f) {
      var len = 0; list.forEach(function (A) { if (A) len += A[f].length; });
      var a = new Float32Array(len), at = 0; list.forEach(function (A) { if (A) { a.set(A[f], at); at += A[f].length; } });
      o[f] = a;
    });
    return o;
  }

  /* ---------------- the building's frame -> the world ---------------- */
  function toW(B, lx, lz) { return { x: B.x + lx * B.c + lz * B.s, z: B.z - lx * B.s + lz * B.c }; }
  function rectW(B, x0, x1, z0, z1) { var a = toW(B, x0, z0), b = toW(B, x1, z1); return [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)]; }
  function solid(B, x0, x1, z0, z1, lv, cat, h) { var r = rectW(B, x0, x1, z0, z1); B.cols.push(LVS.Physics.addRect(r[0], r[1], r[2], r[3], cat || "building", h || 0, lv || 0)); }
  function floorAt(B, x0, x1, z0, z1, y, lv) {
    var r = rectW(B, x0, x1, z0, z1);
    if (!lv && B.o.ground0) B.o.ground0(r[0], r[1], r[2], r[3], y);
    else if (!lv && B.isl && LVS.Settlements && LVS.Settlements.addGround) B.grounds.push(LVS.Settlements.addGround(r[0], r[1], r[2], r[3], y));
    else B.floors.push(LVS.Physics.addFloor(r[0], r[1], r[2], r[3], y, lv || 0));
  }
  function ramp(B, x0, x1, z0, z1, dirLocal, y0, y1, lo, hi, steps) {
    var r = rectW(B, x0, x1, z0, z1), ax = B.q % 2 === 0 ? "z" : "x", flip = B.q === 2 || B.q === 3;
    B.ramps.push(LVS.Physics.addRamp(r[0], r[1], r[2], r[3], ax, flip ? -dirLocal : dirLocal, y0, y1, lo, hi, steps));
  }
  // a door leaf on a hinge (js/03k-doors.js): local hinge point, the way it runs shut (unit, local), the way it swings (local)
  function door(B, hx, hz, rx, rz, sx, sz, w, h, y, front, colr, lv) {
    var hw = toW(B, hx, hz), run = [rx * B.c + rz * B.s, -rx * B.s + rz * B.c], sw = [sx * B.c + sz * B.s, -sx * B.s + sz * B.c];
    B.doors.push({ kind: "door", b: null, x: hw.x, z: hw.z, y0: y, h: h, w: w, yaw: Math.atan2(-run[1], run[0]), swing: (run[0] * sw[1] - run[1] * sw[0]) > 0 ? -1 : 1, col: colr || "#6b4428", front: !!front, block: B.id, lv: lv || 0 });
  }
  function rectMinus(x0, x1, z0, z1, holes) {
    var xs = [x0, x1], zs = [z0, z1];
    holes.forEach(function (h) { [h[0], h[1]].forEach(function (v) { if (v > x0 && v < x1) xs.push(v); }); [h[2], h[3]].forEach(function (v) { if (v > z0 && v < z1) zs.push(v); }); });
    xs.sort(function (a, b) { return a - b; }); zs.sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < xs.length - 1; i++) for (var j = 0; j < zs.length - 1; j++) {
      var cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
      if (holes.some(function (h) { return cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3]; })) continue;
      out.push([xs[i], xs[i + 1], zs[j], zs[j + 1]]);
    }
    return out;
  }
  function rnd(seed) { var s = (Math.floor(seed) % 2147483646) + 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ---------------- a wall with its openings ---------------- */
  // along local x (at z = zf, outward +1/-1) or along local z (at x = xf); openings [{a, b, y0, y1, kind: "win"|"door"|"open", bath, bay}]
  // inside: [{ a, b, col }]: the rooms along it and their paint. style: { chajja, grille, ac } (the seafront's fronts)
  function wallRun(B, S, axis, fixed, out, a0, a1, y, top, ops, lv, paint, trim, inside, style) {
    var t0 = out > 0 ? fixed : fixed - T, t1 = out > 0 ? fixed + T : fixed, fo = out > 0 ? t1 : t0;
    var OF = (out > 0 ? "+" : "-") + (axis === "x" ? "z" : "x"), SD = axis === "x" ? "+x-x" : "+z-z", rr = rnd((B.o.seed || 1) * 31 + lv * 7 + (axis === "x" ? 1 : 2) + (out > 0 ? 3 : 0));
    function bx(A, hex, u0, u1, v0, v1, w0, w1, faces) { if (axis === "x") box(A, hex, u0, u1, v0, v1, w0, w1, faces); else box(A, hex, w0, w1, v0, v1, u0, u1, faces); }
    // d0..d1: how far it stands out from the wall's face
    function outb(A, hex, u0, u1, v0, v1, d0, d1, faces) { bx(A, hex, u0, u1, v0, v1, out > 0 ? fo + d0 : fo - d1, out > 0 ? fo + d1 : fo - d0, faces); }
    function sol(u0, u1) { if (u1 - u0 < 0.02) return; if (axis === "x") solid(B, u0, u1, t0, t1, lv); else solid(B, t0, t1, u0, u1, lv); }
    function inn(u0, u1, v0, v1) { (inside || [{ a: a0, b: a1, col: 0xd9d1c0 }]).forEach(function (r) { var a = Math.max(u0, r.a), b = Math.min(u1, r.b); if (b - a > 0.01) pane(S.inn, axis, fixed, -out, a, b, v0, v1, r.col, r.a, r.b, y, top); }); }
    ops = ops.slice().sort(function (p, q) { return p.a - q.a; });
    var at = a0, run0 = a0;
    bx(B.farW, paint, a0, a1, y, top, t0, t1, OF);                                      // far away: a plain wall, the panes on it
    ops.forEach(function (o) {
      bx(S.ext, paint, at, o.a, y, top, t0, t1, OF); inn(at, o.a, y, top);
      bx(S.ext, paint, o.a, o.b, o.y1, top, t0, t1, OF + "-y"); inn(o.a, o.b, o.y1, top);
      bx(S.ext, paint, o.a - 0.01, o.a, o.y0, o.y1, t0, t1, SD); bx(S.ext, paint, o.b, o.b + 0.01, o.y0, o.y1, t0, t1, SD);        // the reveals
      if (o.kind === "win") {
        bx(S.ext, paint, o.a, o.b, y, o.y0, t0, t1, OF); bx(S.inn, 0xcfc7b8, o.a - 0.04, o.b + 0.04, o.y0 - 0.03, o.y0, out > 0 ? t0 - 0.05 : t0, out > 0 ? t1 : t1 + 0.05, "+x-x+y+z-z"); inn(o.a, o.b, y, o.y0);
        sol(run0, o.b); run0 = o.b;                                     // a window: still a wall to walk into
        // the pane, set back in the reveal; the frame; the sill outside
        var gm = out > 0 ? fixed + T * 0.45 : fixed - T * 0.45, lit = rr() < 0.55, cu = [0x0d1114, 0x12171a, 0x0d1114, 0x2d2a24, 0x39332a, 0x26201c, 0x1c2a2c, 0x33281c][Math.floor(rr() * 8)], hw = (o.a + o.b) / 2, open = rr();
        S.gl.s = B.farGl.s = lit ? 2.5 : 2;
        bx(S.gl, o.bath ? 0x6f7a7a : [0x26302f, 0x1c3a2c, 0x1b2f40, 0x3c2a18][B.id % 4], o.a, o.b, o.y0, o.y1, gm, gm + 0.001, OF);
        // from outside each pane is its own dark: a curtain half drawn, a sash slid open
        var fg = B.farGl.c.length; outb(B.farGl, 0, o.a, o.b, o.y0, o.y1, 0.02, 0.045, OF); for (var fi = fg; fi < B.farGl.c.length; fi += 3) { B.farGl.c[fi] = 0.1 + 0.25 * (B.id % 4); B.farGl.c[fi + 1] = (B.farGl.p[fi + 1] - y) / 4; B.farGl.c[fi + 2] = open; }
        if (!o.bath && cu > 0x200000) { B.farGl.s = 3; bx(S.inn, cu, open < 0.5 ? o.a : hw, open < 0.5 ? hw : o.b, o.y0 + (open < 0.25 ? 0.5 : 0), o.y1, out > 0 ? t0 : t1 - 0.02, out > 0 ? t0 + 0.02 : t1, OF); }
        if (!o.bath && cu > 0x200000) outb(B.farGl, cu, open < 0.5 ? o.a : hw, open < 0.5 ? hw : o.b, o.y0 + (open < 0.25 ? 0.5 : 0), o.y1, 0.045, 0.055, OF);
        var fr = B.o.frame || (style ? [0x4d3a29, 0xa9aaa4, 0x5e6a5c][B.id % 3] : 0xb9bab6), e = 0.05, f0 = gm - 0.04, f1 = gm + 0.04;
        S.dec.s = S.ext.s = 3;
        bx(S.ext, fr, o.a, o.b, o.y0, o.y0 + e, f0, f1); bx(S.ext, fr, o.a, o.b, o.y1 - e, o.y1, f0, f1);
        bx(S.ext, fr, o.a, o.a + e, o.y0, o.y1, f0, f1); bx(S.ext, fr, o.b - e, o.b, o.y0, o.y1, f0, f1);
        B.farGl.s = 3; if (o.b - o.a > 1.1) { bx(S.ext, fr, hw - e / 2, hw + e / 2, o.y0, o.y1, f0, f1); outb(B.farGl, fr, hw - 0.035, hw + 0.035, o.y0, o.y1, 0.05, 0.06, OF); }     // the middle mullion: two casements
        if (o.y1 - o.y0 > 1.2 && style) bx(S.ext, fr, o.a, o.b, o.y1 - 0.45, o.y1 - 0.41, f0, f1);
        if (style && !o.bay && style.grille && rr() < 0.7) {               // an iron grille standing out from the wall: pots and buckets live in it
          var gh = [0x2a2a29, 0x5a4a3a, 0x9a9a92][B.id % 3], gd = style.grille === 2 ? 0.34 : 0.09; for (var gi = 0; gi <= 8; gi++) { var gu = o.a - 0.04 + (o.b - o.a + 0.08) * gi / 8; outb(S.ext, gh, gu - 0.008, gu + 0.008, o.y0 - 0.02, o.y1, gd - 0.016, gd, OF + SD); }
          for (gi = 0; gi < 4; gi++) outb(S.ext, gh, o.a - 0.04, o.b + 0.04, o.y0 + (o.y1 - o.y0) * gi / 3 - 0.01, o.y0 + (o.y1 - o.y0) * gi / 3 + 0.01, gi === 0 && gd > 0.2 ? 0 : gd - 0.02, gd, OF + "+y-y"); if (gd > 0.2) { outb(S.ext, 0x4a3a30, o.a + 0.1, o.a + 0.32, o.y0, o.y0 + 0.2, 0.08, 0.28); outb(S.ext, 0x3a4d26, o.a + 0.04, o.a + 0.4, o.y0 + 0.2, o.y0 + 0.48, 0.05, 0.31); }
        }
        S.dec.s = S.ext.s = 1;
        outb(S.dec, trim, o.a - 0.08, o.b + 0.08, o.y0 - 0.07, o.y0, 0, 0.09, OF + "+y-y");
        if (style && style.chajja && !o.bay && !o.bath) { outb(S.dec, trim, o.a - 0.2, o.b + 0.2, o.y1 + 0.03, o.y1 + 0.10, 0, 0.46, OF + SD + "+y-y"); if (B.farAO) outb(B.farAO, 0x55504a, o.a - 0.12, o.b + 0.12, o.y1 - 0.16, o.y1 + 0.03, 0.055, 0.06, OF); }      // the sun shade
        else outb(S.dec, trim, o.a - 0.06, o.b + 0.06, o.y1, o.y1 + 0.1, 0, 0.05, OF + "+y-y");   // the lintel
        if (style && !o.bath && !(lv === 1 && axis === "x" && out > 0 && B.o.ground === "shop") && rr() < style.ac) acBox(S.dec, function (h, u0, u1, v0, v1, d0, d1, f) { outb(S.dec, h, u0, u1, v0, v1, d0, d1, f); }, rr() < 0.5 ? o.a + 0.1 : o.b - 0.9, o.y0 - 0.72, OF, SD);
      } else {
        if (o.kind === "door" || o.kind === "open") { B.farGl.s = 2.8; outb(B.farGl, 0x14110e, o.a, o.b, y, o.y1, 0.02, 0.04, OF); }
        sol(run0, o.a); run0 = o.b;                                     // a door or an open front: a gap
      }
      at = o.b;
    });
    bx(S.ext, paint, at, a1, y, top, t0, t1, OF); inn(at, a1, y, top);
    sol(run0, a1);
  }
  // the outdoor half of an air conditioner on its bracket, its fan, its pipe, the streak it leaves
  function acBox(A, b, u, v, OF, SD) { var s = A.s; A.s = 3; b(0xa7a79f, u, u + 0.8, v, v + 0.56, 0.05, 0.36, OF + SD + "+y-y"); b(0x23262a, u + 0.07, u + 0.52, v + 0.06, v + 0.50, 0.36, 0.365, OF); b(0x8c8c86, u + 0.26, u + 0.33, v + 0.06, v + 0.5, 0.365, 0.37, OF); b(0x3a3a3a, u + 0.04, u + 0.76, v - 0.05, v, 0, 0.36, OF + "-y"); A.s = 1; b(0x4a453d, u + 0.5, u + 0.56, v - 0.9, v, 0.004, 0.006, OF); A.s = s; }
  // a painted wall seen from inside a room, darker where it meets the floor, the ceiling and the next wall (r0..r1: the wall's whole run)
  function pane(A, axis, at, face, u0, u1, v0, v1, hex, r0, r1, y, top) {
    var U = [u0], V = [v0], i, j; [r0 + 0.45, r1 - 0.45].forEach(function (q) { if (q > u0 + 0.05 && q < u1 - 0.05) U.push(q); }); [y + 0.09, y + 0.45, top - 0.4].forEach(function (q) { if (q > v0 + 0.03 && q < v1 - 0.03) V.push(q); }); U.push(u1); V.push(v1); U.sort(function (p, q) { return p - q; }); V.sort(function (p, q) { return p - q; });
    if (!col) col = new THREE.Color(); col.setHex(hex); var c = [col.r * 0.86, col.g * 0.86, col.b * 0.86], n = axis === "x" ? [0, 0, face] : [face, 0, 0], flip = axis === "x" ? face > 0 : face < 0;
    function sh(u, v) { var a = Math.min(1, Math.min(u - r0, r1 - u) / 0.45), b = Math.min(1, (v - y) / 0.45), d = Math.min(1, (top - v) / 0.4); return (0.80 + 0.20 * Math.max(0, a)) * (0.74 + 0.26 * Math.max(0, b)) * (0.84 + 0.16 * Math.max(0, d)); }
    for (i = 0; i < U.length - 1; i++) for (j = 0; j < V.length - 1; j++) { var skirt = V[j + 1] <= y + 0.0901, q = [[U[i], V[j]], [U[i + 1], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j + 1]]]; if (!flip) q.reverse(); q.forEach(function (e) { var s = sh(e[0], e[1]) * (skirt ? 0.55 : 1); if (axis === "x") vtx(A, e[0], e[1], at, n, c[0] * s, c[1] * s, c[2] * s, e[0] * 0.5, e[1] * 0.5); else vtx(A, at, e[1], e[0], n, c[0] * s, c[1] * s, c[2] * s, e[0] * 0.5, e[1] * 0.5); }); }
  }
  // windows along a stretch, moved or narrowed to miss the points to keep clear (partitions, doors); small and high in a bathroom
  function windows(a0, a1, y, fh, keep, wide, baths) {
    var len = a1 - a0, n = Math.max(1, Math.floor(len / (wide ? 2.0 : 2.8))), ww = wide ? Math.min(1.8, len / n - 0.25) : Math.min(1.5, len / n - 0.9), out = [];
    for (var i = 0; i < n; i++) {
      var c0 = a0 + (i + 0.5) * len / n, got = null;
      [1, 0.75, 0.5].some(function (f) { return [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1].some(function (s) {
        if (wide && (s || f < 1)) return false; var a = c0 + s - ww * f / 2, b = c0 + s + ww * f / 2;
        if (a < a0 + 0.35 || b > a1 - 0.35 || (out.length && a < out[out.length - 1].b + 0.45) || keep.some(function (k) { return k[0] < b + 0.2 && k[1] > a - 0.2; })) return false; got = [a, b]; return true;
      }); });
      if (!got) continue; var m = (got[0] + got[1]) / 2, bath = (baths || []).some(function (k) { return m > k[0] && m < k[1]; });
      if (bath) out.push({ a: m - 0.32, b: m + 0.32, y0: y + 1.6, y1: y + 2.2, kind: "win", bath: true });
      else out.push({ a: got[0], b: got[1], y0: y + (wide ? 0.55 : 0.9), y1: y + Math.min(fh - 0.45, wide ? fh - 0.4 : 2.35), kind: "win" });
    }
    return out;
  }

  // the same along a wall of a home, room by room: every room on it has its own (L: the rooms along it; between the homes and the hall, as before)
  function roomWindows(L, a0, a1, y, fh, keep, homes) {
    if (!homes) return windows(a0, a1, y, fh, keep, false, []); var out = [];
    L.forEach(function (r, i) { var a = i ? r.a : a0, b = i < L.length - 1 ? r.b : a1; if (b - a < 1.0) return; windows(a, b, y, fh, keep, false, r.bath ? [[a, b]] : []).forEach(function (w, j) { if (!r.bath || !j) out.push(w); }); });
    return out;
  }

  /* ---------------- the seafront's fronts (o.deco: the building's place in the row) ---------------- */
  // paint, trim, the bands
  var DECO = [[0xd8c391, 0xb3905c, 0x7d5a38], [0xcf9f8e, 0xdccfb4, 0x8a5148], [0xd9ceb2, 0xa99a7c, 0x6f6552], [0xa9b996, 0xd6cfb0, 0x5f7355], [0xd2a95c, 0xe0d3b0, 0x8c5a2c], [0xc7bda6, 0x8f9a94, 0x55625f], [0xd6b89c, 0xc9bfa6, 0x7c4c3a], [0xb7c0b4, 0xdcd6c4, 0x64786f]];
  // a balcony along the front from x0 to x1, its corners rounded by rl and rr; rail: iron bars, else a solid parapet with bands
  function balcony(A, x0, x1, zf, y, dep, rl, rr, paint, trim, band, rail) {
    var pts = [], n = 5, i; if (rl) for (i = 0; i <= n; i++) { var t = i / n * Math.PI / 2; pts.push([x0 + rl - Math.cos(t) * rl, zf + dep - rl + Math.sin(t) * rl]); } else pts.push([x0, zf], [x0, zf + dep]); if (rl) pts.unshift([x0, zf]);
    if (rr) { for (i = 0; i <= n; i++) { t = i / n * Math.PI / 2; pts.push([x1 - rr + Math.sin(t) * rr, zf + dep - rr + Math.cos(t) * rr]); } pts.push([x1, zf]); } else pts.push([x1, zf + dep], [x1, zf]);
    var h = rail ? 0.98 : 0.92;
    for (i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) continue; var nx = (b[1] - a[1]) / -L, nz = (b[0] - a[0]) / L;
      function strip(v0, v1, d, hex, dim) { quad(A, [a[0] + nx * d, y + v0, a[1] + nz * d], [b[0] + nx * d, y + v0, b[1] + nz * d], [b[0] + nx * d, y + v1, b[1] + nz * d], [a[0] + nx * d, y + v1, a[1] + nz * d], hex, dim); }
      strip(-0.16, rail ? 0.02 : h, 0, paint);
      if (rail) { A.s = 3; var m = Math.max(1, Math.round(L / 0.16)); for (var j = 0; j < m; j++) { var f = j / m, bx = a[0] + (b[0] - a[0]) * f, bz = a[1] + (b[1] - a[1]) * f, ux = (b[0] - a[0]) / L * 0.018, uz = (b[1] - a[1]) / L * 0.018; quad(A, [bx, y, bz], [bx + ux, y, bz + uz], [bx + ux, y + h, bz + uz], [bx, y + h, bz], band); } strip(h - 0.05, h, 0.02, band); strip(h * 0.62, h * 0.62 + 0.025, 0.01, band); strip(0.06, 0.09, 0.01, band); A.s = 1; }
      else {
        [0.18, 0.42, 0.66].forEach(function (v) { strip(v, v + 0.07, 0.035, trim); }); quad(A, [b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], paint, 0.6);
        quad(A, [a[0] + nx * 0.05, y + h, a[1] + nz * 0.05], [b[0] + nx * 0.05, y + h, b[1] + nz * 0.05], [b[0] - nx * 0.1, y + h + 0.02, b[1] - nz * 0.1], [a[0] - nx * 0.1, y + h + 0.02, a[1] - nz * 0.1], trim); strip(h - 0.09, h, 0.05, trim);
      }
      quad(A, [b[0], y - 0.16, b[1]], [a[0], y - 0.16, a[1]], [a[0], y - 0.16, zf], [b[0], y - 0.16, zf], trim, 0.42);      // its underside, in shade
      quad(A, [a[0], y - 0.02, a[1]], [b[0], y - 0.02, b[1]], [b[0], y - 0.02, zf], [a[0], y - 0.02, zf], trim, 0.62);
    }
  }
  // what a front is given on storey k ≥ 1; the windows behind balconies are doors to them
  function dress(B, S, k, y, top, ops, P) {
    var A = S.dec, zf = B.o.d / 2, st = B.deco, R = rnd(B.o.seed * 71 + k * 13), wins = ops.filter(function (o) { return !o.bath; }), m = wins.length, x0 = -B.o.w / 2, x1 = B.o.w / 2;
    function open(o) { o.bay = true; o.y0 = y + 0.12; o.y1 = y + 2.3; }
    function enclose(a, b, dep) {                                       // closed in with sliding panes years ago
      var z = zf + dep - 0.02, n = Math.max(2, Math.round((b - a) / 0.85)); A.s = R() < 0.5 ? 2.5 : 2; quad(A, [a, y + 0.93, z], [b, y + 0.93, z], [b, top - 0.12, z], [a, top - 0.12, z], 0); for (var q = A.c.length - 18, tb = 0.1 + 0.25 * (B.id % 4), ch = R(); q < A.c.length; q += 3) { A.c[q] = tb; A.c[q + 1] = (A.p[q + 1] - y) / 4; A.c[q + 2] = ch; } A.s = 3; for (var i = 0; i <= n; i++) { var u = a + (b - a) * i / n; box(A, 0x8f918c, u - 0.025, u + 0.025, y + 0.93, top - 0.1, z, z + 0.03, "+z+x-x"); } box(A, 0x8f918c, a, b, top - 0.16, top - 0.08, zf, z + 0.04, "+z-y+x-x"); A.s = 1;
    }
    function washing(a, b, dep) { if (R() < 0.45) return; A.s = 3; var u = a + 0.15, z = zf + dep + 0.12; while (u < b - 0.4) { var w = 0.3 + R() * 0.45, h = 0.45 + R() * 0.6, c = [0x8a2f2a, 0xb9b3a4, 0x2f4f7a, 0xb8862a, 0x3f6a4a, 0x7a3f62, 0xa9a79e][Math.floor(R() * 7)]; quad(A, [u, y + 0.95 - h, z], [u + w, y + 0.95 - h, z + 0.03], [u + w, y + 0.97, z - 0.04], [u, y + 0.97, z - 0.04], c); u += w + 0.05 + R() * 0.3; } A.s = 1; }
    if (k < 2) { box(A, P[1], x0 - 0.05, x1 + 0.05, y - 0.12, y + 0.03, zf, zf + 0.4, "+z+x-x+y-y"); }
    if (st === 0) {                                                       // streamline: long rounded balconies either side of a finned middle
      if (k > 1 && m > 3) {
        var L = [wins[0], wins[1]], Q = [wins[m - 2], wins[m - 1]]; [[L, 1], [Q, -1]].forEach(function (e, i) { e[0].forEach(open); var a = i ? e[0][0].a - 0.45 : x0 - 0.02, b = i ? x1 + 0.02 : e[0][1].b + 0.45; balcony(A, a, b, zf, y, 1.15, i ? 0.25 : 0.95, i ? 0.95 : 0.25, P[0], P[1], P[2]); if (R() < 0.3) enclose(a + 0.95, b - 0.95, 1.15); else washing(a + 1, b - 1, 1.15); });
      }
      box(A, P[1], x0 - 0.04, x1 + 0.04, top - 0.08, top + 0.02, zf, zf + 0.12, "+z+x-x+y-y");
    } else if (st === 1) {                                                // older: pilasters, cornices, iron railings, shutters
      for (var i = 0; i < m; i++) {
        var o = wins[i]; if (k > 1 && (i % 2 === 0) !== (B.id % 2 === 0)) { open(o); balcony(A, o.a - 0.42, o.b + 0.42, zf, y, 0.95, 0, 0, P[1], P[1], P[2], true); washing(o.a - 0.4, o.b + 0.4, 0.9); A.s = 1; [o.a - 0.3, o.b + 0.18].forEach(function (u) { quad(A, [u, y - 0.16, zf + 0.85], [u + 0.12, y - 0.16, zf + 0.85], [u + 0.12, y - 0.75, zf], [u, y - 0.75, zf], P[1], 0.6); }); }
        A.s = 3; [[o.a - 0.52, 1], [o.b + 0.06, 0]].forEach(function (e) { box(A, P[2], e[0], e[0] + 0.46, o.y0, o.y1, zf, zf + 0.05, "+z+x-x"); for (var j = 1; j < 7; j++) quad(A, [e[0] + 0.05, o.y0 + (o.y1 - o.y0) * j / 7, zf + 0.052], [e[0] + 0.41, o.y0 + (o.y1 - o.y0) * j / 7, zf + 0.052], [e[0] + 0.41, o.y0 + (o.y1 - o.y0) * j / 7 + 0.03, zf + 0.052], [e[0] + 0.05, o.y0 + (o.y1 - o.y0) * j / 7 + 0.03, zf + 0.052], 0x1c1712); }); A.s = 1;       // louvred shutters, folded back
        if (i < m - 1) { var px = (o.b + wins[i + 1].a) / 2; box(A, P[1], px - 0.2, px + 0.2, y, top, zf, zf + 0.1, "+z+x-x"); }
        box(A, P[1], o.a - 0.3, o.b + 0.3, o.y1 + 0.2, o.y1 + 0.3, zf, zf + 0.22, "+z+x-x+y-y"); 
      }
      box(A, P[1], x0 - 0.05, x1 + 0.05, top - 0.02, top + 0.10, zf, zf + 0.3, "+z+x-x+y-y"); box(A, P[1], x0, x1, top - 0.14, top - 0.02, zf, zf + 0.15, "+z-y");
    } else {                                                              // the sixties: a gallery on every floor, piers between, much of it closed in since
      if (k > 1 && m > 2) { wins.slice(0, m).forEach(open); balcony(A, x0 + 0.3, x1 - 0.3, zf, y, 1.05, 0, 0, P[0], P[1], P[2], B.id % 2 === 0); for (i = 0; i < m; i++) { var c0 = i ? (wins[i - 1].b + wins[i].a) / 2 : x0 + 0.3, c1 = i < m - 1 ? (wins[i].b + wins[i + 1].a) / 2 : x1 - 0.3; box(A, P[1], c0 - 0.08, c0 + 0.08, y - 0.1, top, zf, zf + 1.12, "+z+x-x"); if (R() < 0.38) enclose(c0 + 0.08, c1 - 0.08, 1.05); else washing(c0 + 0.1, c1 - 0.1, 1.05); } box(A, P[1], x1 - 0.38, x1 - 0.22, y - 0.1, top, zf, zf + 1.12, "+z+x-x"); }
    }
    // drainpipes down the front
    A.s = 3; [x0 + 0.12, x1 - 0.2].forEach(function (u, i) { if ((B.id + i) % 3) box(A, 0x4f4a42, u, u + 0.09, y - 0.25, top + 0.25, zf + 0.02, zf + 0.11, "+z+x-x"); }); A.s = 1;
  }
  // the top of a seafront house: a stepped front with its name, tanks, a tin shed, dishes
  function crown(B, S, y, P) {
    var A = S.dec, zf = B.o.d / 2, x0 = -B.o.w / 2, x1 = B.o.w / 2, I = B.I, R = rnd(B.o.seed * 17 + 3), H = LVS.Bayfront && LVS.Bayfront.signs;
    function step(a, b, h, d) { box(A, P[0], a, b, y + 1.0, y + h, zf - 0.2, zf + d, "+z-z+x-x"); box(A, P[1], a - 0.05, b + 0.05, y + h, y + h + 0.09, zf - 0.25, zf + d + 0.05); }
    if (B.deco === 0) { step(-3.3, 3.3, 1.45, 0.06); step(-2.2, 2.2, 2.05, 0.12); for (var f = -1; f <= 1; f++) box(A, P[1], f * 0.8 - 0.09, f * 0.8 + 0.09, B.ys[1] + 0.8, y + 2.6 - Math.abs(f) * 0.25, zf + 0.12, zf + 0.42, "+z+x-x+y"); if (H) H.name(function (x, z) { return toW(B, x, z); }, B.o.seed, -2.05, -1.0 + 0.0 + 3.05, y + 1.12, y + 1.62, zf + 0.44); }
    else if (B.deco === 1) { step(-2.6, 2.6, 1.7, 0.08); box(A, P[1], x0 - 0.15, x1 + 0.15, y - 0.12, y + 0.06, zf, zf + 0.5, "+z+x-x+y-y"); for (var u = x0 + 0.4; u < x1; u += 0.62) box(A, P[1], u, u + 0.16, y - 0.36, y - 0.12, zf, zf + 0.32, "+z+x-x-y"); if (H) H.name(function (x, z) { return toW(B, x, z); }, B.o.seed, -1.5, 1.5, y + 1.05, y + 1.6, zf + 0.1); }
    else if (H) H.name(function (x, z) { return toW(B, x, z); }, B.o.seed, x1 - 4.2, x1 - 1.2, y + 0.25, y + 0.85, zf + 0.03);
    // a tin roof over part of the terrace (blue sheets, or rust)
    var sx1 = I.x1 - 0.25, sx0 = sx1 - 4.6 - R() * 1.6, sz0 = I.z0 + 0.3, sz1 = sz0 + 4 + R() * 1.6, tin = [0x2f5f86, 0x6e4a34, 0x7f8486, 0x35698a][B.id % 4], n = 22; A.s = 3;
    if (B.id % 4 !== 3) { for (var i = 0; i < n; i++) { var a = sx0 + (sx1 - sx0) * i / n, b = sx0 + (sx1 - sx0) * (i + 1) / n, d = i % 2 ? 0.05 : 0, e = i % 2 ? 0 : 0.05; quad(A, [a, y + 2.35 + d, sz1], [b, y + 2.35 + e, sz1], [b, y + 2.85 + e, sz0], [a, y + 2.85 + d, sz0], tin, 0.8 + 0.2 * R()); quad(A, [b, y + 2.33 + e, sz1], [a, y + 2.33 + d, sz1], [a, y + 2.83 + d, sz0], [b, y + 2.83 + e, sz0], tin, 0.35); }
      [[sx0 + 0.1, sz1 - 0.1], [sx1 - 0.1, sz1 - 0.1], [sx0 + 0.1, sz0 + 0.1], [sx1 - 0.1, sz0 + 0.1]].forEach(function (q) { box(A, 0x5a5650, q[0] - 0.04, q[0] + 0.04, y, y + 2.4, q[1] - 0.04, q[1] + 0.04, "+x-x+z-z"); }); }
    // tanks on the stair head, a dish or two on the parapet, aerials
    var hy = y + 2.65; [[I.x0 + 0.8, I.z0 + 1.0, 0x17181a], [I.x0 + 0.85, I.z0 + 2.7, B.id % 2 ? 0x17181a : 0x3a4f66]].forEach(function (q) { cyl(A, q[2], q[0], hy, hy + 1.15, q[1], 0.62, 12); cyl(A, q[2], q[0], hy + 1.15, hy + 1.28, q[1], 0.24, 8); });
    for (i = 0; i < 3; i++) { var dx = x0 + 1 + R() * (x1 - x0 - 2), dz = zf - 0.12, c = [dx, y + 1.55, dz], N = 10; box(A, 0x5a5a5a, dx - 0.02, dx + 0.02, y + 1.05, y + 1.55, dz - 0.02, dz + 0.02, "+x-x+z-z"); if (Math.abs(dx) < 3.4) continue; for (var j = 0; j < N; j++) { var t0 = j / N * 6.283, t1 = (j + 1) / N * 6.283; var d0 = [dx + Math.cos(t0) * 0.36, y + 1.6 + Math.sin(t0) * 0.33, dz + 0.16], d1 = [dx + Math.cos(t1) * 0.36, y + 1.6 + Math.sin(t1) * 0.33, dz + 0.16]; quad(A, d0, d1, c, c, 0xc4c4bc); quad(A, d1, d0, c, c, 0x9a9a92); } }
    A.s = 1;
  }

  /* ---------------- making one ---------------- */
  /* o: { x, z: its middle; y: the ground there; w: across its front, d: front to back; floors: storeys
     (the ground floor counts); fh: storey height; face: "+x" | "-x" | "+z" | "-z" (where the front looks);
     paint, trim; ground: "shop" | "home" | "office"; style: "flats" | "office"; shop: [name, bg, fg];
     awning: colour; balconies: true; lift: true | false (auto); ground0: f(x0, x1, z0, z1, y) for the
     ground floor's footing; scene: where it goes (default the game's scene) } */
  function make(o) {
    mats();
    var q = { "+z": 0, "+x": 1, "-z": 2, "-x": 3 }[o.face || "+z"], yaw = q * Math.PI / 2;
    var B = { id: ++nid, o: o, x: o.x, z: o.z, y0: o.y || 0, q: q, yaw: yaw, c: Math.cos(yaw), s: Math.sin(yaw), isl: o.z < -211 || o.x > 55,
      cols: [], floors: [], grounds: [], ramps: [], doors: [], st: [], farGl: Acc(2), farW: Acc(1), farAO: Acc(1), deco: o.deco === undefined ? -1 : [0, 2, 1, 0, 1, 2][o.deco % 6], homes: [], hw: o.w / 2, hd: o.d / 2 };
    var R = rnd((o.seed || 1) * 977 + 13);
    var n = Math.max(1, o.floors | 0), fh = o.fh || 3.1, office = o.style === "office";
    var paint = o.paint === undefined ? 0xe8dcc6 : o.paint, trim = o.trim === undefined ? 0xf3efe6 : o.trim, PL = null, style = null;
    if (B.deco >= 0) { PL = DECO[(o.deco * 3 + 1) % DECO.length]; paint = PL[0]; trim = PL[1]; style = { chajja: true, grille: B.deco === 2 ? 2 : 1, ac: 0.42 }; }
    var I = { x0: -o.w / 2 + T, x1: o.w / 2 - T, z0: -o.d / 2 + T, z1: o.d / 2 - T }, W = I.x1 - I.x0, D = I.z1 - I.z0;
    B.I = I; B.n = n; B.fh = fh;
    var ys = []; for (var k = 0; k <= n; k++) ys.push(B.y0 + 0.15 + k * fh); B.ys = ys;      // ys[n]: the roof terrace
    // the stair core, back left: two flights side by side, a landing behind them
    var sw = W < 9 ? 1.0 : 1.1, landing = 1.15, run = Math.min(fh / 0.6, D - landing - 2.6);
    // a string course round the building at a floor's height (a ring: indoors the ceiling is over you, not its underside)
    function band(A, hex, d, y0, y1) { var X = o.w / 2, Z = o.d / 2; box(A, hex, -X - d, X + d, y0, y1, Z - T, Z + d, "+x-x+z-y+y"); box(A, hex, -X - d, X + d, y0, y1, -Z - d, -Z + T, "+x-x-z-y+y"); box(A, hex, X - T, X + d, y0, y1, -Z + T, Z - T, "+x-y+y"); box(A, hex, -X - d, -X + T, y0, y1, -Z + T, Z - T, "-x-y+y"); }
    var C = { ax0: I.x0 + 0.12, ax1: I.x0 + 0.12 + sw, bx0: I.x0 + 0.22 + sw, bx1: I.x0 + 0.22 + 2 * sw, zb: I.z0 + landing, zf: I.z0 + landing + run };
    var wantLift = o.lift !== undefined ? o.lift : (n >= 5 && W >= 12);
    var lift = wantLift ? { x0: C.bx1 + 0.3, x1: C.bx1 + 2.1, z0: I.z0 + 0.15, z1: I.z0 + 1.95 } : null;
    var S0 = (lift ? lift.x1 + 0.2 : C.bx1 + 0.15);                 // the stair hall's side wall (the flat beyond)
    var hall = { x0: I.x0, x1: S0 };
    B.core = C; B.lift = null;
    var flat = { x0: S0 + 0.06, x1: I.x1 }, zm = I.z0 + D * 0.52, xm = flat.x0 + (flat.x1 - flat.x0) * 0.45;
    var mainX = (I.x0 + Math.min(S0, I.x0 + 2.6)) / 2;                // the main door: at the hall's front
    var flatDoorZ = Math.min(I.z1 - 1.0, C.zf + 0.7);                // the flat's door: off the landing in front of the stairs
    var shopFront = o.ground === "shop";
    var outRoof = ys[n];

    // the homes of its storeys (js/03ye-homes.js): the same rooms on every storey, as built; and the paint of the rooms along a wall
    var HF = { x0: S0 + 0.12, x1: I.x1, z0: I.z0, z1: I.z1, dz: flatDoorZ, seed: (o.seed || 1) + (o.deco || 0) }, tintOf = [0xe6d9bf, 0xcfdcd2, 0xe3cfca, 0xd3d8e2, 0xe8dcb8, 0xe4e0d6], HALLC = 0xd9cdb4;
    function rooms(H, ax, at, from, to, def) { var L = []; if (H) H.rooms.forEach(function (r) { r.rects.forEach(function (q) { if (Math.abs((ax === "x" ? (at > 0 ? q[1] : q[0]) : (at > 0 ? q[3] : q[2])) - at) < 0.03) L.push({ a: ax === "x" ? q[2] : q[0], b: ax === "x" ? q[3] : q[1], col: r.col, bath: r.type === "bath" }); }); }); L.sort(function (p, q) { return p.a - q.a; }); var o2 = [], u = from; L.forEach(function (r) { if (r.a > u + 0.03) o2.push({ a: u, b: r.a, col: def }); o2.push(r); u = r.b; }); if (u < to - 0.03) o2.push({ a: u, b: to, col: def }); return o2; }
    function cuts(L) { var o2 = []; L.forEach(function (r, i) { if (i) o2.push([r.a - 0.08, r.a + 0.08]); }); return o2; }
    function baths(L) { return L.filter(function (r) { return r.bath; }).map(function (r) { return [r.a, r.b]; }); }

    for (k = 0; k <= n; k++) {
      var S = { ext: Acc(1), dec: Acc(1), inn: Acc(), fl: Acc(), gl: Acc(), ce: Acc(), lamps: Acc() }, y = ys[k], top = k < n ? ys[k + 1] - 0.25 : y;
      B.st.push(S);
      var holes = [];
      if (k > 0) holes.push((k - 1) % 2 === 0 ? [C.ax0 - 0.02, C.ax1 + 0.02, C.zb, C.zf] : [C.bx0 - 0.02, C.bx1 + 0.02, C.zb, C.zf]);
      if (k > 0 && lift && k < n) holes.push([lift.x0, lift.x1, lift.z0, lift.z1]);
      // the floor: tiles on a slab (the slab's underside is the ceiling of the storey below)
      rectMinus(I.x0, I.x1, I.z0, I.z1, holes).forEach(function (r) {
        box(S.fl, k === n ? 0xb9b2a6 : (k === 0 && shopFront ? 0xa39b8a : 0xd6cfc0), r[0], r[1], y - 0.03, y, r[2], r[3], "+y");
        if (k > 0) box(B.st[k - 1].ce, 0xf4f2ec, r[0], r[1], y - 0.25, y - 0.03, r[2], r[3], "-y+x-x+z-z");
      });
      if (k === 0) box(S.ext, 0x9c968c, -o.w / 2 - 0.3, o.w / 2 + 0.3, B.y0 - 2.0, y - 0.03, -o.d / 2 - 0.3, o.d / 2 + 0.3, "+x-x+z-z+y");        // the plinth
      if (k === 0) box(B.farW, 0x9c968c, -o.w / 2 - 0.3, o.w / 2 + 0.3, B.y0 - 2.0, y - 0.03, -o.d / 2 - 0.3, o.d / 2 + 0.3, "+x-x+z-z+y");
      floorAt(B, I.x0, I.x1, I.z0, I.z1, y, k);
      if (k === n) {
        // ---- the roof terrace: a parapet, the water tank, the stair head ----
        box(S.dec, 0xb5aea2, -o.w / 2, o.w / 2, y - 0.25, y - 0.03, -o.d / 2, o.d / 2, "+x-x+z-z");
        box(B.st[n - 1].ce, 0xf4f2ec, I.x0, I.x1, y - 0.25, y - 0.24, I.z0, I.z1, "-y");
        [[-o.w / 2, o.w / 2, -o.d / 2, -o.d / 2 + 0.2], [-o.w / 2, o.w / 2, o.d / 2 - 0.2, o.d / 2], [-o.w / 2, -o.w / 2 + 0.2, -o.d / 2, o.d / 2], [o.w / 2 - 0.2, o.w / 2, -o.d / 2, o.d / 2]].forEach(function (p) {
          box(S.dec, paint, p[0], p[1], y - 0.25, y + 1.0, p[2], p[3]); box(S.dec, trim, p[0] - 0.04, p[1] + 0.04, y + 1.0, y + 1.08, p[2] - 0.04, p[3] + 0.04); solid(B, p[0], p[1], p[2], p[3], n, "building", 1.05);
        });
        // the stair head: a room over the stairs with its door to the terrace
        var hx1 = C.bx1 + 0.15, hz1 = C.zf + 0.9, hh = 2.5;
        box(S.dec, paint, I.x0 - 0.05, hx1 + 0.12, y, y + hh, I.z0 - 0.05, I.z0 + 0.07); solid(B, I.x0, hx1 + 0.12, I.z0 - 0.05, I.z0 + 0.07, n);
        box(S.dec, paint, I.x0 - 0.05, I.x0 + 0.07, y, y + hh, I.z0, hz1); solid(B, I.x0 - 0.05, I.x0 + 0.07, I.z0, hz1, n);
        box(S.dec, paint, hx1, hx1 + 0.12, y, y + hh, I.z0, hz1); solid(B, hx1, hx1 + 0.12, I.z0, hz1, n);
        box(S.dec, paint, I.x0 - 0.05, hx1 + 0.12, y + 2.15, y + hh, hz1 - 0.12, hz1);
        box(S.dec, paint, I.x0 - 0.05, I.x0 + 0.35, y, y + 2.15, hz1 - 0.12, hz1); solid(B, I.x0 - 0.05, I.x0 + 0.35, hz1 - 0.12, hz1, n);
        box(S.dec, 0x8f897f, I.x0 - 0.15, hx1 + 0.22, y + hh, y + hh + 0.15, I.z0 - 0.15, hz1 + 0.1);
        door(B, hx1, hz1 - 0.06, -1, 0, 0, 1, hx1 - I.x0 - 0.4, 2.1, y, false, "#5b5f66", n);
        var tx = Math.min(I.x1 - 1.2, hx1 + 2.2 + R() * Math.max(0.1, I.x1 - hx1 - 4)), tz = I.z0 + 1.3 + R() * 1.5;
        as(S.dec, 3, function () { cyl(S.dec, 0x1c1c1c, tx, y, y + 1.4, tz, 0.75, 14); }); B.cols.push(LVS.Physics.addCircle(toW(B, tx, tz).x, toW(B, tx, tz).z, 0.8, "prop", 1.4));
        if (I.x1 - I.x0 > 7) for (var ac2 = 0; ac2 < 2; ac2++) { var acx = I.x1 - 1.0 - ac2 * 1.3; box(S.dec, 0xd9d9d6, acx - 0.45, acx + 0.45, y, y + 0.65, I.z1 - 1.2, I.z1 - 0.6); }
        // a clothes line, a chair (people use their roofs)
        box(S.dec, 0x777777, I.x1 - 5.5, I.x1 - 5.46, y, y + 1.7, I.z1 - 2.5, I.z1 - 2.46); box(S.dec, 0x777777, I.x1 - 1.04, I.x1 - 1.0, y, y + 1.7, I.z1 - 2.5, I.z1 - 2.46);
        box(S.dec, 0xdddddd, I.x1 - 5.46, I.x1 - 1.04, y + 1.66, y + 1.68, I.z1 - 2.49, I.z1 - 2.47);
        if (PL) crown(B, S, y, PL); box(B.farW, 0x8f897f, I.x0, I.x1, y - 0.03, y - 0.01, I.z0, I.z1, "+y");
        continue;
      }
      // ---- the outer walls ----
      var H = !office && !(k === 0 && shopFront) && LVS.Homes ? LVS.Homes.plan({ x0: HF.x0, x1: HF.x1, z0: HF.z0, z1: HF.z1, dz: HF.dz, seed: HF.seed, k: k }) : null; B.homes[k] = H;
      if (H) H.rooms.forEach(function (r, i) { r.col = r.type === "bath" ? 0xdfe4e2 : r.type === "kitchen" ? 0xe2ddcf : r.type === "living" || r.type === "passage" || r.type === "studio" ? tintOf[(B.id + k * 5 + r.flat) % 6] : tintOf[(B.id + k * 5 + r.flat + i) % 6]; });
      var isSh = k === 0 && shopFront, inC = isSh ? 0xcfc4aa : office ? 0xd8dadb : HALLC, yb = y - (k ? 0 : 0.03);
      var rf = rooms(H, "z", I.z1, I.x0, I.x1, inC), rk = rooms(H, "z", I.z0, I.x0, I.x1, inC), rr = rooms(H, "x", I.x1, I.z0, I.z1, inC), keepS = [S0 - 0.08, S0 + 0.16];
      if (!H) { rf = [{ a: I.x0, b: S0, col: HALLC }, { a: S0, b: I.x1, col: inC }]; rk = rf.slice(); }
      var front = [], keepF = [keepS].concat(cuts(rf));
      if (k === 0) {
        front.push({ a: mainX - 0.6, b: mainX + 0.6, y0: y, y1: y + 2.2, kind: "door" });
        if (shopFront) front.push({ a: S0 + 0.45, b: I.x1 - 0.45, y0: y, y1: y + 2.75, kind: "open" });
        else front = front.concat(windows(S0 + 0.2, I.x1, y, fh, keepF, office, baths(rf)));
      } else front = windows(I.x0 - T, I.x1 + T, y, fh, keepF, office, baths(rf));
      if (PL && k > 0) dress(B, S, k, y, top, front, PL);
      var keepB = [keepS, [C.ax0 - 0.2, C.bx1 + 0.2]].concat(cuts(rk)), wb = office ? windows(I.x0 - T, I.x1 + T, y, fh, keepB, true, []) : roomWindows(rk, I.x0 - T, I.x1 + T, y, fh, keepB, H), wr = office ? windows(I.z0, I.z1, y, fh, cuts(rr), true, []) : roomWindows(rr, I.z0, I.z1, y, fh, cuts(rr), H);
      // (the walls' ends reach the corners outside; inside they stop at the rooms)
      wallRun(B, S, "x", I.z1, 1, I.x0 - T, I.x1 + T, yb, top, front, k, paint, trim, rf, style);
      wallRun(B, S, "x", I.z0, -1, I.x0 - T, I.x1 + T, yb, top, wb, k, paint, trim, rk, style);
      wallRun(B, S, "z", I.x0, -1, I.z0, I.z1, yb, top, windows(I.z0, I.z1, y, fh, [[C.zb - 0.4, C.zf + 0.3]], office), k, paint, trim, [{ a: I.z0, b: I.z1, col: HALLC }], style);
      wallRun(B, S, "z", I.x1, 1, I.z0, I.z1, yb, top, wr, k, paint, trim, rr, style);
      if (H) H.wins = front.map(function (w) { return { w: w, x: (w.a + w.b) / 2, z: I.z1 - 0.01, ry: Math.PI }; }).concat(wb.map(function (w) { return { w: w, x: (w.a + w.b) / 2, z: I.z0 + 0.01, ry: 0 }; }), wr.map(function (w) { return { w: w, x: I.x1 - 0.01, z: (w.a + w.b) / 2, ry: -Math.PI / 2 }; }));
      // the band between storeys, outside
      if (!PL || k === 0) band(S.dec, trim, 0.08, top - 0.05, top + 0.22);
      else band(S.dec, B.deco === 0 ? trim : paint, 0.03, top - 0.05, top + 0.2);
      // ---- the stairs: flight k rises from storey k to k + 1 ----
      var A2 = k % 2 === 0, sx0 = A2 ? C.ax0 : C.bx0, sx1 = A2 ? C.ax1 : C.bx1, steps = Math.max(8, Math.round(fh / 0.17)), sd = run / steps, rise = fh / steps;
      for (var s = 0; s < steps; s++) {
        var za = A2 ? C.zf - (s + 1) * sd : C.zb + s * sd;
        box(S.inn, 0xcfc8bb, sx0, sx1, y + s * rise, y + (s + 1) * rise, za, za + sd);
        box(S.inn, 0x6e6255, sx0, sx1, y + (s + 1) * rise - 0.012, y + (s + 1) * rise + 0.004, A2 ? za : za + sd - 0.035, A2 ? za + 0.035 : za + sd);
      }
      ramp(B, sx0, sx1, C.zb, C.zf, A2 ? -1 : 1, y, ys[k + 1], k, k + 1, steps);
      [sx0 + 0.03, sx1 - 0.03].forEach(function (hx) {
        var a = [hx, y + 0.95, A2 ? C.zf : C.zb], b = [hx, ys[k + 1] + 0.95, A2 ? C.zb : C.zf], m = 12;
        for (var i = 0; i < m; i++) { var t = i / m, t2 = (i + 1) / m; box(S.inn, 0x3d3f43, hx - 0.025, hx + 0.025, a[1] + (b[1] - a[1]) * t - 0.02, a[1] + (b[1] - a[1]) * t2 + 0.02, Math.min(a[2] + (b[2] - a[2]) * t, a[2] + (b[2] - a[2]) * t2), Math.max(a[2] + (b[2] - a[2]) * t, a[2] + (b[2] - a[2]) * t2)); }
      });
      // the guards (no walking off the landing into a flight): as in the civic buildings
      var activeFront = k === 0 || k % 2 === 0, gz = activeFront ? [C.zb - 0.12, C.zb] : [C.zf, C.zf + 0.12];
      solid(B, C.ax0, C.bx1, gz[0], gz[1], k);
      solid(B, C.ax1 + 0.01, C.bx0 - 0.01, C.zb + 0.25, C.zf - 0.25, k);
      box(S.inn, 0x8a847a, C.ax1 + 0.01, C.bx0 - 0.01, y, y + 1.0, C.zb + 0.25, C.zf - 0.25);
      solid(B, C.bx1, C.bx1 + 0.1, C.zb + 0.2, C.zf, k);
      box(S.inn, 0x8a847a, C.bx1, C.bx1 + 0.08, y, y + 1.0, C.zb + 0.2, C.zf); box(S.inn, 0x3d3f43, C.bx1 - 0.02, C.bx1 + 0.1, y + 0.98, y + 1.04, C.zb + 0.2, C.zf);
      if (k > 0) { box(S.inn, 0x3d3f43, C.ax0, C.bx1, y + 0.98, y + 1.04, gz[0], gz[1]); for (var bxp = C.ax0; bxp <= C.bx1; bxp += 0.22) box(S.inn, 0x3d3f43, bxp, bxp + 0.02, y, y + 1.0, gz[0], gz[1]); }
      // the lift shaft
      if (lift) {
        var lw = 0xa7aeb6;
        box(S.inn, lw, lift.x0 - 0.1, lift.x0, y, top, lift.z0, lift.z1); box(S.inn, lw, lift.x1, lift.x1 + 0.1, y, top, lift.z0, lift.z1); box(S.inn, lw, lift.x0 - 0.1, lift.x1 + 0.1, y, top, lift.z0 - 0.1, lift.z0);
        box(S.inn, lw, lift.x0, lift.x0 + 0.35, y, top, lift.z1, lift.z1 + 0.1); box(S.inn, lw, lift.x1 - 0.35, lift.x1, y, top, lift.z1, lift.z1 + 0.1); box(S.inn, lw, lift.x0, lift.x1, y + 2.4, top, lift.z1, lift.z1 + 0.1);
        box(S.inn, 0xdfe3e6, lift.x1 + 0.12, lift.x1 + 0.15, y + 1.1, y + 1.3, lift.z1 - 0.05, lift.z1 + 0.05);
        solid(B, lift.x0 - 0.1, lift.x0, lift.z0, lift.z1, k); solid(B, lift.x1, lift.x1 + 0.1, lift.z0, lift.z1, k); solid(B, lift.x0, lift.x1, lift.z0 - 0.1, lift.z0, k);
        solid(B, lift.x0, lift.x0 + 0.35, lift.z1, lift.z1 + 0.1, k); solid(B, lift.x1 - 0.35, lift.x1, lift.z1, lift.z1 + 0.1, k);
      }
      // ---- the hall's wall, and what's beyond it ----
      var pw = 0xf1ede4, ph = top - y;
      if (!office) {
        var dz0 = flatDoorZ - 0.5, dz1 = flatDoorZ + 0.5, isShop = k === 0 && shopFront;
        if (H) homeWalls(B, S, H, k, y, top, S0);
        // hall | flat (or shop): a door off the landing to the flat; the shop is its own (no door)
        else {
        box(S.inn, pw, S0, S0 + 0.12, y, top, I.z0, isShop ? I.z1 : dz0); solid(B, S0, S0 + 0.12, I.z0, isShop ? I.z1 : dz0, k);
        if (!isShop) {
          box(S.inn, pw, S0, S0 + 0.12, y, top, dz1, I.z1); solid(B, S0, S0 + 0.12, dz1, I.z1, k);
          box(S.inn, pw, S0, S0 + 0.12, y + 2.1, top, dz0, dz1);
          box(S.inn, 0x5a3a22, S0 - 0.02, S0 + 0.14, y + 2.1, y + 2.16, dz0, dz1);
          door(B, S0 + 0.06, dz0, 0, 1, 1, 0, 1.0, 2.1, y, true, ["#6b4428", "#7a2a14", "#4f5a35", "#2f4a63"][(k + B.id) % 4], k);
          // a name plate and a bell
          box(S.inn, 0xd8c070, S0 - 0.02, S0, y + 1.45, y + 1.6, dz1 + 0.1, dz1 + 0.35);
        } else shopRoom(B, S, y, top, { x0: S0 + 0.12, x1: I.x1, z0: I.z0, z1: I.z1 }, R);
        }
      } else officeFloor(B, S, k, y, top, { x0: S0 + 0.12, x1: I.x1, z0: I.z0, z1: I.z1 }, R, C);
      if (office) { box(S.inn, 0xd4d7da, S0, S0 + 0.1, y, top, I.z0, C.zf + 0.3); solid(B, S0, S0 + 0.1, I.z0, C.zf + 0.3, k); }
      // lights in the ceiling (the homes have their own)
      if (!H) for (var lx = I.x0 + 1.6; lx < I.x1 - 0.8; lx += 3.2) for (var lz = I.z0 + 1.6; lz < I.z1 - 0.8; lz += 3.2) {
        if (lx < S0 + 0.4 && lz < C.zf + 0.6) continue;
        box(S.lamps, 0xffffff, lx - 0.3, lx + 0.3, top - 0.27, top - 0.25, lz - 0.3, lz + 0.3, "-y");
      }
    }
    // ---- the ground floor's front: the main door's frame and canopy, the shop's shutter and sign, an awning ----
    var G = B.st[0], y0 = ys[0];
    box(G.dec, 0x5a3a22, mainX - 0.7, mainX + 0.7, y0 + 2.2, y0 + 2.3, I.z1 + T, I.z1 + T + 0.05);
    box(G.dec, 0x8f897f, mainX - 0.9, mainX + 0.9, y0 + 2.5, y0 + 2.62, I.z1 + T, I.z1 + T + 0.9);
    box(G.dec, 0xb9b2a6, mainX - 0.8, mainX + 0.8, B.y0 - 0.2, y0 - 0.03, I.z1 + T, I.z1 + T + 0.6);
    door(B, mainX - 0.6, I.z1, 1, 0, 0, -1, 1.2, 2.2, y0, true, "#4a2f1c");
    if (shopFront) {
      var sx0b = S0 + 0.45, sx1b = I.x1 - 0.45;
      box(G.dec, 0x8c9196, sx0b, sx1b, y0 + 2.75, y0 + 3.1, I.z1 + T, I.z1 + T + 0.12);                  // the rolled-up shutter
      for (var gg = 0; gg < 4; gg++) box(G.dec, 0x6f757a, sx0b, sx1b, y0 + 2.8 + gg * 0.08, y0 + 2.81 + gg * 0.08, I.z1 + T + 0.12, I.z1 + T + 0.13);
      if (PL && LVS.Bayfront && LVS.Bayfront.signs) {                   // the seafront's signboards are drawn together (js/03yd-bayfront.js)
        box(G.dec, 0x2b2622, sx0b - 0.35, sx1b + 0.35, y0 + 2.98, y0 + 3.86, I.z1 + T + 0.08, I.z1 + T + 0.2); LVS.Bayfront.signs.fascia(function (x, z) { return toW(B, x, z); }, o.deco, sx0b - 0.3, sx1b + 0.3, y0 + 3.02, y0 + 3.82, I.z1 + T + 0.21);
      } else if (o.shop) {
        var sg = new THREE.PlaneGeometry(Math.min(sx1b - sx0b + 0.6, 9), 0.7); sg.translate((sx0b + sx1b) / 2, y0 + 3.45, I.z1 + T + 0.06);
        var sm = new THREE.Mesh(sg, signMat(o.shop[0], o.shop[1] || "#1f5f8b", o.shop[2] || "#ffffff")); sm.userData.noEdit = true; B.sign = sm;
      }
      if (o.awning !== undefined && o.awning !== null) {
        var aw = Acc(3), AD = 1.9, ay = y0 + 2.95, ay2 = ay - 0.65;
        for (var ai = 0; ai < 10; ai++) {               // canvas in stripes, sloping out over the shop
          var a0 = sx0b + (sx1b - sx0b) * ai / 10, a1 = sx0b + (sx1b - sx0b) * (ai + 1) / 10, c0 = PL ? (o.deco % 2 ? o.awning : ai % 2 ? 0xa89f8c : o.awning) : ai % 2 ? 0xf4f0e6 : o.awning;
          var pz = I.z1 + T + 0.05;
          var P = [a0, ay, pz, a1, ay, pz, a1, ay2, pz + AD, a0, ay, pz, a1, ay2, pz + AD, a0, ay2, pz + AD];
          col.setHex(c0);
          for (var vi = 0; vi < 6; vi++) { aw.p.push(P[vi * 3], P[vi * 3 + 1], P[vi * 3 + 2]); aw.n.push(0, 0.95, 0.3); aw.c.push(col.r, col.g, col.b); aw.k.push(3); aw.u.push(P[vi * 3] * 0.5, P[vi * 3 + 2] * 0.5); }
          for (vi = 5; vi >= 0; vi--) { aw.p.push(P[vi * 3], P[vi * 3 + 1] - 0.01, P[vi * 3 + 2]); aw.n.push(0, -0.95, -0.3); aw.c.push(col.r * 0.8, col.g * 0.8, col.b * 0.8); aw.k.push(3); aw.u.push(P[vi * 3] * 0.5, P[vi * 3 + 2] * 0.5); }     // its underside
          box(aw, c0, a0, a1, ay2 - 0.3, ay2, pz + AD - 0.01, pz + AD);
        }
        for (var rb = 0; rb <= 4; rb++) { var rx = sx0b + (sx1b - sx0b) * rb / 4; box(aw, 0x4a4d52, rx - 0.025, rx + 0.025, ay2 - 0.04, ay, I.z1 + T, I.z1 + T + AD); }
        G.awn = aw;
      }
      // the shop's door point (residents and the shopkeeper)
      B.shopDoor = toW(B, (sx0b + sx1b) / 2, I.z1 + 0.6);
    }
    // a name across the front (offices)
    if (o.sign && !shopFront) {
      var sg2 = new THREE.PlaneGeometry(Math.min(o.w - 1.5, 12), 0.6); sg2.translate(0, ys[1] - 0.62, I.z1 + T + 0.1);
      var sm2 = new THREE.Mesh(sg2, signMat(o.sign, "#14324a", "#e8f4ff")); sm2.userData.noEdit = true; B.sign = sm2;
    }
    // steps down to the street where the ground in front lies lower (a sloping plot)
    var fg = null, I2 = LVS.Islands;
    if (B.isl && I2 && I2.islandY) { var fw = toW(B, 0, o.d / 2 + 2.5); fg = I2.islandY(fw.x, fw.z); }
    if (o.frontY !== undefined) fg = o.frontY;
    if (fg !== null && fg !== undefined && y0 - fg > 0.25) {
      var drop = Math.min(4, y0 - fg), nst = Math.max(2, Math.round(drop / 0.17)), sdp = 0.3, zz0 = o.d / 2 + 0.3, zz1 = zz0 + nst * sdp;
      for (var si = 0; si < nst; si++) box(G.dec, 0xb3ada2, -o.w / 2, o.w / 2, y0 - drop - 1, y0 - (si + 1) * drop / nst + drop / nst - 0.03, zz0 + si * sdp, zz0 + (si + 1) * sdp, "+y+z-x+x");
      box(G.dec, 0xb3ada2, -o.w / 2, o.w / 2, y0 - drop - 1, y0 - 0.03, o.d / 2, zz0, "+y-x+x");
      floorAt(B, -o.w / 2, o.w / 2, o.d / 2, zz0, y0, 0);
      ramp(B, -o.w / 2, o.w / 2, zz0, zz1, 1, y0, y0 - drop, 0, 0, nst);
    }
    B.mainDoor = toW(B, mainX, I.z1 + 1.2);
    B.shopRect = rectW(B, S0 + 0.12, I.x1, I.z0, I.z1);
    // the lift (🛗 js/03m-storeys.js) — it goes from the ground floor to the top storey
    if (lift && LVS.Storeys && LVS.Storeys.addLift) {
      var lc = toW(B, (lift.x0 + lift.x1) / 2, (lift.z0 + lift.z1) / 2), lr = rectW(B, lift.x0, lift.x1, lift.z0, lift.z1);
      B.lift = LVS.Storeys.addLift({ b: { idx: "block-" + B.id }, lift: { minX: lr[0], maxX: lr[1], minZ: lr[2], maxZ: lr[3], x: lc.x, z: lc.z }, ys: ys.slice(0, n), up: n - 1, yaw: yaw });
    }
    build3d(B);
    if (LVS.Doors && LVS.Doors.add) LVS.Doors.add(B.doors);
    all.push(B);
    return B;
  }

  /* ---------------- the homes of a storey: walls painted room by room, doors, floors; furniture comes when you're in (drawHome) ---------------- */
  function homeWalls(B, S, H, k, y, top, S0) {
    var A = S.inn, DH = 2.1, HALLC = 0xd9cdb4, leaf = ["#6b4428", "#7a2a14", "#4f5a35", "#2f4a63"][(k + B.id) % 4], inner = ["#8a6040", "#a9a294", "#75513a"][B.id % 3];
    H.walls.forEach(function (w) {
      var t = w.outer ? 0.06 : 0.05, at = w.outer ? w.at - 0.06 : w.at, cl = w.lo >= 0 ? H.rooms[w.lo].col : HALLC, ch = w.hi >= 0 ? H.rooms[w.hi].col : HALLC, ax = w.ax === "x" ? "z" : "x", u = w.a;
      function part(a, b, v0, v1) { if (b - a < 0.005) return; pane(A, ax, at - t, -1, a, b, v0, v1, cl, w.a, w.b, y, top); pane(A, ax, at + t, 1, a, b, v0, v1, ch, w.a, w.b, y, top); }
      function sol(a, b) { if (b - a < 0.02) return; if (w.ax === "x") solid(B, at - t, at + t, a, b, k); else solid(B, a, b, at - t, at + t, k); }
      w.gaps.forEach(function (g) {
        part(u, g.a, y, top); sol(u, g.a); part(g.a, g.b, y + DH, top);
        // the frame: teak or paint, standing a little out of the wall
        var fr = w.outer ? 0x4a2f1c : 0x6d5842, e = 0.06; [[g.a - 0.05, g.a + 0.03, y, y + DH + 0.04], [g.b - 0.03, g.b + 0.05, y, y + DH + 0.04], [g.a - 0.05, g.b + 0.05, y + DH - 0.02, y + DH + 0.06]].forEach(function (f) { if (w.ax === "x") box(A, fr, at - t - 0.015, at + t + 0.015, f[2], f[3], f[0], f[1]); else box(A, fr, f[0], f[1], f[2], f[3], at - t - 0.015, at + t + 0.015); });
        u = g.b;
      });
      part(u, w.b, y, top); sol(u, w.b);
      // tiles to door height where a bathroom is behind it
      [[w.lo, -1], [w.hi, 1]].forEach(function (s) { if (s[0] < 0 || H.rooms[s[0]].type !== "bath") return; var p = w.a; w.gaps.concat([{ a: w.b, b: w.b }]).forEach(function (g) { tiles(S.fl, ax, at + s[1] * (t + 0.006), s[1], p, g.a, y, y + 2.1, B.id + k); p = g.b; }); });
    });
    // the outer walls' bathrooms
    H.rooms.forEach(function (r) { if (r.type !== "bath" && r.type !== "kitchen") return; r.rects.forEach(function (q) { var I = B.I, v = r.type === "bath" ? [y, y + 1.55] : [y + 0.88, y + 1.5]; if (Math.abs(q[2] - I.z0) < 0.03) tiles(S.fl, "x", I.z0 + 0.006, 1, q[0], q[1], v[0], r.type === "bath" ? v[1] : y + 0.89, B.id + k); if (Math.abs(q[3] - I.z1) < 0.03) tiles(S.fl, "x", I.z1 - 0.006, -1, q[0], q[1], v[0], r.type === "bath" ? v[1] : y + 0.89, B.id + k); if (Math.abs(q[1] - I.x1) < 0.03) tiles(S.fl, "z", I.x1 - 0.006, -1, q[2], q[3], v[0], r.type === "bath" ? v[1] : y + 0.89, B.id + k); }); });
    // floors: each room its own tiles, darker at the walls
    H.rooms.forEach(function (r) {
      var c = r.type === "bath" ? 0x9fa9a6 : r.type === "kitchen" ? 0xb9ae98 : /bed|master/.test(r.type) ? 0xc9bfac : 0xd8cfbd;
      r.rects.forEach(function (q) {
        var xs = [q[0], Math.min(q[0] + 0.4, (q[0] + q[1]) / 2), Math.max(q[1] - 0.4, (q[0] + q[1]) / 2), q[1]], zs = [q[2], Math.min(q[2] + 0.4, (q[2] + q[3]) / 2), Math.max(q[3] - 0.4, (q[2] + q[3]) / 2), q[3]], us = r.type === "bath" ? 1.4 : 0.42;
        function wl(ax, at, c0) { return r.rects.length === 1 || !r.rects.some(function (e) { return e !== q && (ax === "x" ? Math.abs((at === q[0] ? e[1] : e[0]) - at) < 0.02 && c0 > e[2] && c0 < e[3] : Math.abs((at === q[2] ? e[3] : e[2]) - at) < 0.02 && c0 > e[0] && c0 < e[1]); }); }
        col.setHex(c); var b = [col.r, col.g, col.b]; function v(i, j) { var s = ((i === 0 && wl("x", q[0], zs[j] + (j ? -0.05 : 0.05))) || (i === 3 && wl("x", q[1], zs[j] + (j ? -0.05 : 0.05))) ? 0.72 : 1) * ((j === 0 && wl("z", q[2], xs[i] + (i ? -0.05 : 0.05))) || (j === 3 && wl("z", q[3], xs[i] + (i ? -0.05 : 0.05))) ? 0.72 : 1); vtx(S.fl, xs[i], y + 0.004, zs[j], [0, 1, 0], b[0] * s, b[1] * s, b[2] * s, xs[i] * us, zs[j] * us); }
        for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) { v(i, j + 1); v(i + 1, j + 1); v(i + 1, j); v(i, j + 1); v(i + 1, j); v(i, j); }
      });
    });
    H.doors.forEach(function (d) {
      if (d.open || d.lo === undefined) return; var h0 = d.c - d.w / 2;
      if (d.ax === "x") door(B, d.front ? d.at - 0.06 : d.at, h0, 0, 1, d.front || H.rooms[d.hi] && H.rooms[d.hi].type !== "passage" ? 1 : -1, 0, d.w, 2.08, y, !!d.front, d.front ? leaf : inner, k); else door(B, h0, d.at, 1, 0, 0, H.rooms[d.hi] && /passage|living|studio/.test(H.rooms[d.hi].type) ? -1 : 1, d.w, 2.08, y, false, inner, k);
      if (d.front) box(A, 0xb08d3c, S0 - 0.02, S0, y + 1.45, y + 1.58, d.c + d.w / 2 + 0.12, d.c + d.w / 2 + 0.42);          // the name plate
    });
    H.items.forEach(function (i) { if (i.box) solid(B, i.box[0], i.box[1], i.box[2], i.box[3], k, i.h < 1.2 ? "prop" : undefined, i.h < 1.2 ? i.h : 0); });
    H.y = y; H.top = top;
  }
  function tiles(A, axis, at, face, u0, u1, v0, v1, seed) {
    if (u1 - u0 < 0.02 || v1 - v0 < 0.02) return; if (!col) col = new THREE.Color(); var T2 = [0xc9d6d6, 0xd9d2c0, 0xc4cfc0, 0xd6c8c4][seed % 4], n = axis === "x" ? [0, 0, face] : [face, 0, 0], flip = axis === "x" ? face > 0 : face < 0, q = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]; col.setHex(T2); if (!flip) q.reverse();
    q.forEach(function (e) { var s = 0.8 * (e[1] === v0 ? 0.75 : 1); if (axis === "x") vtx(A, e[0], e[1], at, n, col.r * s, col.g * s, col.b * s, e[0], e[1]); else vtx(A, at, e[1], e[0], n, col.r * s, col.g * s, col.b * s, e[0], e[1]); });
  }
  // plain pieces, where js/03wb-fittings.js isn't there: a legible bed, sofa, WC… of a few boxes
  function plainHome(H) {
    var A = Acc(); H.items.forEach(function (it) {
      var c = Math.cos(it.ry), s = Math.sin(it.ry), y = H.y, W = LVS.Homes.SIZE[it.name]; if (!W && !/fan|hood|wall_cab|picture|rug/.test(it.name)) return; var w = W ? W[0] : 1, d = W ? W[1] : 0.35;
      function b(hex, x0, x1, y0, y1, z0, z1) { var a = [it.x + x0 * c + z0 * s, it.z - x0 * s + z0 * c], e = [it.x + x1 * c + z1 * s, it.z - x1 * s + z1 * c]; box(A, hex, Math.min(a[0], e[0]), Math.max(a[0], e[0]), y + y0, y + y1, Math.min(a[1], e[1]), Math.max(a[1], e[1])); }
      var h = w / 2, wd = [0x5a3a22, 0x7a5232, 0x3f2a1a][it.variant % 3], cl = [0x7a3a32, 0x35506a, 0x5a6240, 0x8a6a3a][it.variant % 4];
      if (/^bed_/.test(it.name)) { b(wd, -h, h, 0, 0.3, 0.05, d); b(wd, -h, h, 0, 1.0, 0, 0.06); b(0xd8d3c6, -h + 0.04, h - 0.04, 0.3, 0.5, 0.08, d - 0.03); b(cl, -h + 0.02, h - 0.02, 0.44, 0.53, 0.75, d - 0.01); b(0xe6e2d8, -h + 0.12, -0.06, 0.5, 0.62, 0.14, 0.5); if (w > 1.2) b(0xe6e2d8, 0.06, h - 0.12, 0.5, 0.62, 0.14, 0.5); }
      else if (/^sofa|armchair/.test(it.name)) { b(cl, -h, h, 0.08, 0.42, 0.1, d); b(cl, -h, h, 0.4, 0.85, 0, 0.24); b(cl, -h, -h + 0.18, 0.4, 0.62, 0, d); b(cl, h - 0.18, h, 0.4, 0.62, 0, d); }
      else if (/wardrobe|bookshelf|shoe|pooja|nightstand|fridge|washing/.test(it.name)) { var k = /fridge|washing/.test(it.name) ? 0xb9bcbd : wd, H2 = W[2]; b(k, -h, h, 0, H2, 0, d - 0.02); b(0x1a1511, -0.006, 0.006, 0.08, H2 - 0.04, d - 0.02, d - 0.015); b(0xc0a060, 0.03, 0.05, H2 * 0.45, H2 * 0.52, d - 0.02, d); }
      else if (/tv_unit/.test(it.name)) { b(wd, -h, h, 0.1, 0.48, 0, d); b(0x08090b, -0.6, 0.6, 0.56, 1.24, 0.14, 0.18); }
      else if (/coffee|dining|study|dresser/.test(it.name)) { var th = W[2], z0 = /study|dresser/.test(it.name) ? 0 : -d / 2, z1 = z0 + (/dining/.test(it.name) ? d - 0.5 : d); if (/dining/.test(it.name)) { z0 += 0.25; z1 = -z0; } if (/dresser/.test(it.name)) { th = 0.75; b(0x9fb0b4, -h + 0.1, h - 0.1, 0.8, 1.65, 0.01, 0.03); } b(wd, -h, h, th - 0.04, th, z0, z1); [[-h + 0.05, z0 + 0.05], [h - 0.05, z0 + 0.05], [-h + 0.05, z1 - 0.05], [h - 0.05, z1 - 0.05]].forEach(function (l) { b(wd, l[0] - 0.025, l[0] + 0.025, 0, th - 0.04, l[1] - 0.025, l[1] + 0.025); });
        if (/dining/.test(it.name)) [-0.3, 0.3].forEach(function (u) { [-1, 1].forEach(function (e) { var z = e * (z1 + 0.05); b(wd, u - 0.2, u + 0.2, 0.42, 0.46, z - 0.18, z + 0.18); b(wd, u - 0.2, u + 0.2, 0.46, 0.9, e > 0 ? z + 0.15 : z - 0.18, e > 0 ? z + 0.18 : z - 0.15); b(wd, u - 0.16, u + 0.16, 0, 0.42, z - 0.14, z + 0.14); }); }); }
      else if (/^kitchen_(c|s|h)/.test(it.name)) { b(0x8a7a68, -h, h, 0.08, 0.84, 0, 0.58); b(0x26262a, -h, h, 0.84, 0.88, 0, 0.62); if (/sink/.test(it.name)) b(0xa9adb0, -0.3, 0.3, 0.875, 0.885, 0.1, 0.5); if (/hob/.test(it.name)) { b(0x101114, -0.33, 0.33, 0.88, 0.94, 0.12, 0.5); } }
      else if (/wall_cab/.test(it.name)) b(0xb8ab92, -0.5, 0.5, 1.45, 2.1, 0, 0.34); else if (/hood/.test(it.name)) b(0x8f9396, -0.3, 0.3, 1.55, 1.7, 0, 0.45);
      else if (/wc_/.test(it.name)) { b(0xe6e8e6, -0.19, 0.19, 0, 0.4, 0.16, 0.66); b(0xe6e8e6, -0.2, 0.2, 0.4, 0.8, 0, 0.17); b(0xf0f0ee, -0.19, 0.19, 0.4, 0.43, 0.17, 0.66); } else if (/washbasin/.test(it.name)) { b(0xe6e8e6, -0.25, 0.25, 0.76, 0.88, 0, 0.42); b(0xe6e8e6, -0.08, 0.08, 0, 0.76, 0.08, 0.24); b(0x9fb0b4, -0.25, 0.25, 1.2, 1.8, 0, 0.02); } else if (/shower/.test(it.name)) { b(0xa9adb0, -0.015, 0.015, 1.0, 2.1, 0.02, 0.05); b(0xa9adb0, -0.09, 0.09, 2.06, 2.1, 0.2, 0.38); }
      else if (/rug/.test(it.name)) b(cl, -0.95, 0.95, 0.004, 0.012, -0.65, 0.65); else if (/picture/.test(it.name)) b(0x5a4632, -0.28, 0.28, 1.35, 1.85, 0, 0.03);
      else if (/fan/.test(it.name)) { box(A, 0x5c5a55, it.x - 0.02, it.x + 0.02, H.top - 0.3, H.top, it.z - 0.02, it.z + 0.02); box(A, 0xb5b0a4, it.x - 0.6, it.x + 0.6, H.top - 0.32, H.top - 0.30, it.z - 0.06, it.z + 0.06); box(A, 0xb5b0a4, it.x - 0.06, it.x + 0.06, H.top - 0.32, H.top - 0.30, it.z - 0.6, it.z + 0.6); }
    });
    var g = new THREE.Group(), m = mesh(A, M.op, true); if (m) g.add(m); g.userData.dispose = function () { if (m) m.geometry.dispose(); }; return g;
  }
  // the furniture of storey k of the block you're in (one storey at a time)
  function drawHome(B, k) {
    if (B && B.homeAt === k && B.homeG) return;
    if (shown && shown.homeG) { if (shown.homeG.parent) shown.homeG.parent.remove(shown.homeG); if (shown.homeG.userData.dispose) shown.homeG.userData.dispose(); shown.homeG = null; shown.homeAt = -1; shown = null; }
    var H = B && B.homes[k]; if (!H) return;
    var ws = H.wins.filter(function (w) { if (w.w.bath) return false; var r = H.rooms.filter(function (q) { return q.rects.some(function (e) { return w.x > e[0] - 0.1 && w.x < e[1] + 0.1 && w.z > e[2] - 0.1 && w.z < e[3] + 0.1; }); })[0]; if (!r || /kitchen|bath|passage/.test(r.type)) return false; w.v = r.flat * 2 + B.id + k; return !H.items.some(function (i) { return i.box && i.h > 1.2 && w.x > i.box[0] - 0.75 && w.x < i.box[1] + 0.75 && w.z > i.box[2] - 0.75 && w.z < i.box[3] + 0.75; }); });
    var g = LVS.Homes.draw(H, H.y, H.top, ws) || plainHome(H); g.traverse(function (m) { if (m.isMesh) m.userData.noEdit = true; }); B.levels[k].add(g); B.homeG = g; B.homeAt = k; shown = B;
  }
  // a shop on the ground floor: shelves, a counter, sacks (the islands' shops furnish their own: js/03h-settlements.js)
  function shopRoom(B, S, y, top, F, R) {
    var A = S.inn, I = B.I;
    box(A, 0xe6dfcf, F.x0, F.x1, y, top, I.z0, I.z0 + 0.01, "+z"); box(A, 0xe6dfcf, I.x1 - 0.01, I.x1, y, top, I.z0, I.z1, "-x");
    if (B.o.furnishShop === false) return;
    if (B.deco >= 0 && LVS.Bayfront && LVS.Bayfront.signs) { seaShop(B, S, y, top, F, R); return; }
    var cols = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0xe67e22, 0x8e44ad, 0xecf0f1];
    for (var sx = F.x0 + 0.3; sx < F.x1 - 1.0; sx += 1.6) {
      box(A, 0x6b5a48, sx, sx + 1.4, y, y + 2.2, I.z0 + 0.05, I.z0 + 0.45);
      for (var r = 0; r < 4; r++) { box(A, 0x8a7560, sx, sx + 1.4, y + 0.3 + r * 0.5, y + 0.33 + r * 0.5, I.z0 + 0.05, I.z0 + 0.5);
        for (var q = 0; q < 4; q++) box(A, cols[Math.floor(R() * cols.length)], sx + 0.08 + q * 0.33, sx + 0.3 + q * 0.33, y + 0.33 + r * 0.5, y + 0.6 + r * 0.5, I.z0 + 0.12, I.z0 + 0.4); }
    }
    solid(B, F.x0 + 0.3, F.x1 - 0.3, I.z0 + 0.05, I.z0 + 0.5, 0);
    var cz = I.z0 + 2.0, c0 = F.x0 + 0.6, c1 = Math.min(F.x1 - 1.2, c0 + 3.0);
    box(A, 0x7a5a3a, c0, c1, y, y + 0.95, cz, cz + 0.6); box(A, 0x2a2a2a, c0 - 0.02, c1 + 0.02, y + 0.95, y + 1.0, cz - 0.02, cz + 0.62);
    solid(B, c0, c1, cz, cz + 0.6, 0, "prop", 1.0);
    B.shopPost = toW(B, (c0 + c1) / 2, cz - 0.6);
    for (var sk = 0; sk < 3; sk++) { var px = F.x1 - 0.8 - sk * 0.7; box(A, 0xd9c9a0, px - 0.3, px + 0.3, y, y + 0.65, I.z1 - 1.3, I.z1 - 0.8); }
  }
  // the seafront's shops: walls of goods (drawn once for the row, js/03yd-bayfront.js), a glass counter near the street, a rack down
  // the middle, what each trade keeps on its floor; behind a partition the store room. A chemist, a jeweller, a dress shop: glass in front
  function seaShop(B, S, y, top, F, R) {
    var A = S.inn, I = B.I, H = LVS.Bayfront.signs, dk0 = B.o.deco % 12, trade = dk0 % 6, kind = [2, 2, 3, 0, 1, 4][trade], tw = function (x, z) { return toW(B, x, z); }, h = 2.45, zp = I.z1 - 7.2, zb = zp + 0.44, xr = I.x1 - 0.36, xl = F.x0 + 0.36, WD = 0x4a3a2c, cafe = kind === 2;
    if (dk0 === 9) kind = 5;
    function left(q, p) { return tw(p, -q); } function right(q, p) { return tw(p, q); }
    // the partition, with the store's door in it
    var g0 = F.x0 + 0.5, g1 = g0 + 0.9, pc = [0xcbb98f, 0xb9c4ae, 0xd3bfae, 0xc9bb98, 0xc6cfcd, 0xb79a8c][trade]; [[F.x0, g0, y], [g0, g1, y + 2.1], [g1, F.x1, y]].forEach(function (q) { box(A, pc, q[0], q[1], q[2], top, zp - 0.05, zp + 0.05); if (q[2] === y) solid(B, q[0], q[1], zp - 0.05, zp + 0.05, 0); });
    [[g0 - 0.05, g0], [g1, g1 + 0.05]].forEach(function (q) { box(A, 0x5a4632, q[0], q[1], y, y + 2.12, zp - 0.07, zp + 0.07); }); box(A, 0x5a4632, g0 - 0.05, g1 + 0.05, y + 2.08, y + 2.14, zp - 0.07, zp + 0.07); door(B, g0, zp, 1, 0, 0, -1, 0.9, 2.08, y, false, "#7b6a55", 0);
    for (var c = 0; c < 9; c++) { var cx = F.x0 + 3 + (c % 5) * 1.25 + R() * 0.3, cy = c > 4 ? 0.46 : 0, cs = 0.46; box(A, [0x9c7b52, 0xa88659, 0x8d6e49][c % 3], cx, cx + 0.62, y + cy, y + cy + cs, I.z0 + 0.3, I.z0 + 0.8); box(A, 0xc4b48e, cx + 0.27, cx + 0.35, y + cy + cs, y + cy + cs + 0.003, I.z0 + 0.3, I.z0 + 0.8, "+y"); } solid(B, F.x0 + 3, F.x0 + 8.9, I.z0 + 0.3, I.z0 + 0.8, 0, "prop", 0.9);
    H.shelf(tw, kind, g1 + 0.15, F.x1 - 0.05, y + 0.02, y + h, cafe ? zp + 0.06 : zb);
    if (!cafe) {
      box(A, WD, g1 + 0.1, F.x1, y + h, y + h + 0.05, zp, zb + 0.02); box(A, WD, g1 + 0.1, g1 + 0.15, y, y + h, zp, zb + 0.02); solid(B, g1 + 0.1, F.x1, zp, zb, 0);
      H.shelf(right, kind, zb + 0.05, I.z1 - 1.6, y + 0.02, y + h, xr); box(A, WD, xr, I.x1, y, y + h + 0.05, I.z1 - 1.6, I.z1 - 1.56); box(A, WD, xr - 0.02, I.x1, y + h, y + h + 0.05, zb, I.z1 - 1.56); solid(B, xr, I.x1, zb, I.z1 - 1.56, 0);
      H.shelf(left, kind, -(I.z1 - 1.6), -(zp + 1.25), y + 0.02, y + h, xl); box(A, WD, F.x0, xl, y, y + h + 0.05, I.z1 - 1.6, I.z1 - 1.56); box(A, WD, F.x0, xl, y, y + h + 0.05, zp + 1.2, zp + 1.25); box(A, WD, F.x0, xl + 0.02, y + h, y + h + 0.05, zp + 1.2, I.z1 - 1.56); solid(B, F.x0, xl, zp + 1.2, I.z1 - 1.56, 0);
    } else { H.shelf(right, kind, zp + 0.1, I.z1 - 0.1, y + 0.02, y + h, I.x1 - 0.03); H.shelf(left, kind, -(I.z1 - 0.1), -(zp + 1.2), y + 0.02, y + h, F.x0 + 0.03); }
    // over the shelves: a painted band; a beam across the ceiling
    box(A, [0x7d1f1a, 0x24533f, 0x5b2f52, 0x8a5a1c, 0x1f5a4a, 0x3a1a22][trade], F.x0 + 0.01, F.x1 - 0.01, y + h + 0.06, y + h + 0.16, zp + 0.05, zp + 0.07, "+z");
    var cz = I.z1 - (cafe ? 4.4 : 3.1), c0 = F.x0 + (cafe ? 0.4 : 1.0), c1 = c0 + (cafe ? 2.8 : 3.2);
    // the counter: a glass front with a lit shelf in it, a steel or stone top
    box(A, 0x53402e, c0, c1, y, y + 0.32, cz, cz + 0.62); box(A, 0x18130f, c0 + 0.03, c1 - 0.03, y + 0.32, y + 0.88, cz + 0.05, cz + 0.56); box(A, 0x7b7469, c0 - 0.03, c1 + 0.03, y + 0.9, y + 0.95, cz - 0.03, cz + 0.65); box(A, 0x8b8d8e, c0 + 0.03, c1 - 0.03, y + 0.6, y + 0.615, cz + 0.05, cz + 0.6);
    var G2 = [0x9a2a22, 0xb98a2a, 0x2f5f86, 0x3f6a3a, 0xc9c0a8, 0x7a4a2a], GJ = [0xc99a34, 0xb98526, 0xd6b25a, 0xc9c0a8], GC = kind === 4 ? GJ : G2;
    for (var g = 0; g < 14; g++) { var gx = c0 + 0.1 + g * (c1 - c0 - 0.3) / 14, gh = kind === 4 ? 0.3 : 1; box(A, GC[Math.floor(R() * GC.length)], gx, gx + 0.15, y + 0.615, y + 0.615 + (0.085 + R() * 0.12) * gh, cz + 0.4, cz + 0.58, "+x-x+y+z"); box(A, GC[Math.floor(R() * GC.length)], gx, gx + 0.13, y + 0.33, y + 0.33 + (0.09 + R() * 0.12) * gh, cz + 0.4, cz + 0.6, "+x-x+y+z"); }
    as(S.gl, 2, function () { box(S.gl, 0x26302f, c0 + 0.02, c1 - 0.02, y + 0.33, y + 0.89, cz + 0.615, cz + 0.618, "+z"); });
    box(A, 0x3a3d3f, c0 + 0.2, c0 + 0.5, y + 0.95, y + 1.02, cz + 0.15, cz + 0.45); box(A, 0x8f9396, c0 + 0.24, c0 + 0.46, y + 1.02, y + 1.05, cz + 0.18, cz + 0.42); if (kind !== 4) [0, 1, 2, 3].forEach(function (j) { cyl(A, [0x8a3a22, 0xb98a3a, 0x6a4a2a, 0x9aa09c][j], c1 - 0.25 - j * 0.2, y + 0.95, y + 1.17, cz + 0.3, 0.075, 9); cyl(A, 0x5c1f1a, c1 - 0.25 - j * 0.2, y + 1.17, y + 1.2, cz + 0.3, 0.06, 9); });
    solid(B, c0, c1, cz, cz + 0.6, 0, "prop", 1.0); B.shopPost = toW(B, (c0 + c1) / 2, cz - 0.6);
    var L = B.shopItems = [], mx = (F.x0 + F.x1) / 2; [mx - 2.6, mx + 2.6].forEach(function (x) { L.push({ name: "ceiling_fan", x: x, y: top, z: I.z1 - 3.4, ry: x, variant: 0 }); }); L.push({ name: "clock", x: g1 + 0.6, y: y, z: zp + (cafe ? 0.07 : 0.46), ry: 0, variant: 0 });
    if (kind !== 4) { L.push({ name: "bottle_cooler", x: xr - (cafe ? 0.1 : 0.5), y: y, z: I.z1 - 1.05 + (cafe ? -0.4 : 0), ry: -Math.PI / 2, variant: 0 }); solid(B, xr - (cafe ? 0.8 : 1.2), xr - (cafe ? 0.1 : 0.5), I.z1 - 1.4 + (cafe ? -0.4 : 0), I.z1 - 0.7 + (cafe ? -0.4 : 0), 0); box(A, 0x8d9296, xr - (cafe ? 0.7 : 1.1), xr - (cafe ? 0.12 : 0.52), y + 0.02, y + 1.9, I.z1 - 1.34 + (cafe ? -0.4 : 0), I.z1 - 0.76 + (cafe ? -0.4 : 0), "+z-z+y"); }
    if (cafe) {                                                                             // marble-topped tables and bentwood chairs on a chequered floor
      for (var fx = 0; F.x0 + fx * 0.62 < F.x1 - 0.05; fx++) for (var fz = 0; zp + 0.06 + fz * 0.62 < I.z1 - 0.05; fz++) box(S.fl, (fx + fz) % 2 ? 0x4c4740 : 0xa89f8c, F.x0 + fx * 0.62, Math.min(F.x1, F.x0 + fx * 0.62 + 0.62), y + 0.002, y + 0.004, zp + 0.06 + fz * 0.62, Math.min(I.z1, zp + 0.68 + fz * 0.62), "+y");
      for (var t = 0; t < 3; t++) for (var u = 0; u < 3; u++) {
        var tx = F.x0 + 4.7 + u * 2.7, tz = I.z1 - 1.4 - t * 1.85; if (tx > F.x1 - 1.4 || Math.abs(tx - mx) < 1.0 && t === 0 || t === 0 && u === 2) continue; box(A, 0xb7b2a6, tx - 0.5, tx + 0.5, y + 0.71, y + 0.74, tz - 0.33, tz + 0.33); cyl(A, 0x2a2a2a, tx, y, y + 0.71, tz, 0.035, 8); cyl(A, 0x2a2a2a, tx, y, y + 0.03, tz, 0.22, 10); solid(B, tx - 0.5, tx + 0.5, tz - 0.33, tz + 0.33, 0, "prop", 0.76);
        cyl(A, 0x9aa3a4, tx - 0.1, y + 0.74, y + 0.90, tz - 0.12, 0.035, 8); cyl(A, 0x8a3a22, tx + 0.05, y + 0.74, y + 0.88, tz - 0.16, 0.03, 8); if (R() < 0.6) [-0.28, 0.28].forEach(function (e) { cyl(A, 0xc9c6bc, tx + e, y + 0.74, y + 0.75, tz + 0.06, 0.085, 12); cyl(A, 0x7a4a26, tx + e, y + 0.75, y + 0.80, tz + 0.06, 0.033, 9); });
        [-0.72, 0.72].forEach(function (e) { cyl(A, 0x4a2c18, tx + e, y + 0.43, y + 0.46, tz, 0.19, 12); [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].forEach(function (l) { box(A, 0x3a2414, tx + e + l[0] - 0.013, tx + e + l[0] + 0.013, y, y + 0.43, tz + l[1] - 0.013, tz + l[1] + 0.013); }); var bx = tx + e * 1.22; [-0.15, 0.15].forEach(function (z) { box(A, 0x3a2414, bx - 0.013, bx + 0.013, y + 0.43, y + 0.88, tz + z - 0.013, tz + z + 0.013); }); box(A, 0x4a2c18, bx - 0.015, bx + 0.015, y + 0.8, y + 0.9, tz - 0.17, tz + 0.17); });
      }
      cyl(A, 0x8f9396, c0 + 1.0, y + 0.95, y + 1.4, cz + 0.32, 0.17, 14); cyl(A, 0x6f7376, c0 + 1.0, y + 1.4, y + 1.46, cz + 0.32, 0.12, 12); cyl(A, 0x8f9396, c0 + 1.45, y + 0.95, y + 1.12, cz + 0.32, 0.14, 12);      // the urn, the milk
      [0.25, 0.75].forEach(function (e) { L.push({ name: "picture", x: g1 + 0.15 + (F.x1 - g1) * e, y: y + 0.25, z: zp + 0.07, ry: 0, variant: Math.round(e * 9) + dk0 }); });
      return;
    }
    // the middle of the shop: a rack you walk round, or low tables stacked with cloth, or the jeweller's cases
    if (kind === 0 || kind === 5 || kind === 1) for (var m = 0; m < 2; m++) {
      var r0 = F.x0 + 5.7, r1 = F.x1 - 2.3, rz = zb + 1.35 + m * 1.75, rh = 1.42; if (kind === 1 && m) break; box(A, WD, r0 - 0.03, r1 + 0.03, y, y + rh + 0.03, rz - 0.03, rz + 0.03); box(A, WD, r0 - 0.03, r1 + 0.03, y + rh, y + rh + 0.04, rz - 0.28, rz + 0.28); [r0 - 0.03, r1].forEach(function (x) { box(A, WD, x, x + 0.03, y, y + rh, rz - 0.28, rz + 0.28); });
      H.shelf(tw, kind, r0, r1, y + 0.05, y + rh, rz + 0.25, false, 4); H.shelf(function (q, p) { return tw(-q, -p); }, kind, -r1, -r0, y + 0.05, y + rh, -(rz - 0.25), false, 4); solid(B, r0 - 0.03, r1 + 0.03, rz - 0.28, rz + 0.28, 0, "prop", 1.45);
      if (kind === 1) { L.push({ name: "sofa2", x: r0 + 1.5, y: y, z: rz + 0.35, ry: 0, variant: 1 }); solid(B, r0 + 0.7, r0 + 2.3, rz + 0.3, rz + 1.2, 0, "prop", 0.6); }
    }
    if (kind === 0 || kind === 5) for (var sk = 0; sk < 5; sk++) { var px = F.x1 - 2.1 - sk * 0.62, pz = I.z1 - 0.85; cyl(A, 0x9a8a62, px, y, y + 0.46, pz, 0.25, 10); cyl(A, 0xb0a078, px, y + 0.46, y + 0.55, pz, 0.27, 10); cyl(A, [0xb98a2a, 0xa9502a, 0xc9bfa0, 0x5f7a3a, 0x6a4a2a][sk], px, y + 0.545, y + 0.56, pz, 0.23, 10); B.cols.push(LVS.Physics.addCircle(toW(B, px, pz).x, toW(B, px, pz).z, 0.25, "prop", 0.56)); }      // open sacks of dal, chillies, rice
    if (kind === 3 || kind === 4) for (var dk = 0; dk < 4; dk++) {
      var dx = F.x0 + 6.0 + (dk % 2) * 2.9, dz = I.z1 - 2.5 - (dk >> 1) * 2.0; if (dx > F.x1 - 1.9) continue; box(A, 0x5b4632, dx - 0.7, dx + 0.7, y + 0.66, y + 0.70, dz - 0.4, dz + 0.4); [[-0.64, -0.34], [0.64, -0.34], [-0.64, 0.34], [0.64, 0.34]].forEach(function (l) { box(A, 0x3c2d1f, dx + l[0] - 0.03, dx + l[0] + 0.03, y, y + 0.66, dz + l[1] - 0.03, dz + l[1] + 0.03); }); box(A, 0x4b3926, dx - 0.64, dx + 0.64, y + 0.2, y + 0.23, dz - 0.35, dz + 0.35); solid(B, dx - 0.7, dx + 0.7, dz - 0.4, dz + 0.4, 0, "prop", 0.8);
      if (kind === 4) { box(A, 0x2a1018, dx - 0.64, dx + 0.64, y + 0.70, y + 0.73, dz - 0.35, dz + 0.35); for (var j2 = 0; j2 < 10; j2++) { var jx = dx - 0.55 + (j2 % 5) * 0.26, jz = dz - 0.2 + (j2 >> 2 & 1) * 0.3; cyl(A, 0x1c0b10, jx, y + 0.73, y + 0.75 + R() * 0.05, jz, 0.06, 10); cyl(A, GJ[j2 % 3], jx, y + 0.78, y + 0.79, jz, 0.045, 10); } as(S.gl, 2, function () { box(S.gl, 0x26302f, dx - 0.68, dx + 0.68, y + 0.72, y + 0.98, dz - 0.38, dz + 0.38, "+x-x+z-z+y"); }); continue; }
      for (var a1 = 0; a1 < 5; a1++) for (var b1 = 0; b1 < 2; b1++) { var ux = dx - 0.62 + a1 * 0.25, uz = dz - 0.33 + b1 * 0.34, n1 = 2 + Math.floor(R() * 4); for (var e1 = 0; e1 < n1; e1++) { var o1 = R() * 0.012; box(A, G2[Math.floor(R() * 6)], ux + o1, ux + 0.2 + o1, y + 0.7 + e1 * 0.035, y + 0.732 + e1 * 0.035, uz, uz + 0.28, "+x-x+y+z-z"); } }
    }
    // glass across the front, a way in through the middle
    if (kind === 1 || kind === 4 || dk0 === 8) {
      var s0 = F.x0 + 0.33, s1 = F.x1 - 0.45, md = (s0 + s1) / 2, gz = I.z1 + 0.09, FR = kind === 4 ? 0x9a7a3a : 0x8d9296;
      [[s0, md - 0.85], [md + 0.85, s1]].forEach(function (q) {
        solid(B, q[0], q[1], gz - 0.04, gz + 0.04, 0); S.gl.s = 2; box(S.gl, [0x26302f, 0x1c3a2c, 0x1b2f40, 0x3c2a18][B.id % 4], q[0], q[1], y + 0.3, y + 2.72, gz, gz + 0.001, "+z"); S.ext.s = 3; box(S.ext, 0x4a4540, q[0], q[1], y, y + 0.3, gz - 0.05, gz + 0.05); box(S.ext, FR, q[0], q[1], y + 0.3, y + 0.35, gz - 0.03, gz + 0.03); box(S.ext, FR, q[0], q[1], y + 2.68, y + 2.75, gz - 0.03, gz + 0.03);
        var np = Math.round((q[1] - q[0]) / 1.5); for (var e = 0; e <= np; e++) { var ex = q[0] + (q[1] - q[0]) * e / np; box(S.ext, FR, ex - 0.025, ex + 0.025, y + 0.3, y + 2.7, gz - 0.03, gz + 0.03); } S.ext.s = 1;
      }); S.ext.s = 3; box(S.ext, FR, md - 0.85, md + 0.85, y + 2.3, y + 2.36, gz - 0.03, gz + 0.03); S.ext.s = 1; S.gl.s = 2; box(S.gl, 0x26302f, md - 0.85, md + 0.85, y + 2.36, y + 2.72, gz, gz + 0.001, "+z");
    }
  }
  // a shop's fans, cooler, clock: LVS.Fittings, while you're at its door or in it (one shop at a time)
  var shopOn = null, shopG = null;
  function drawShop(B) {
    if (shopOn === B) return; if (shopG) { if (shopG.parent) shopG.parent.remove(shopG); if (shopG.userData.dispose) shopG.userData.dispose(); shopG = null; } shopOn = B; var F = LVS.Fittings; if (!B || !F || !F.place) return;
    try { shopG = F.place(B.shopItems.filter(function (i) { return !F.NAMES || F.NAMES[i.name]; }), 0, 0); } catch (e) { if (window.console) console.warn("Shop:", e && e.message); return; }
    shopG.traverse(function (m) { if (m.isMesh) m.userData.noEdit = true; }); B.levels[0].add(shopG);
  }
  // an open-plan office floor: rows of desks with screens and chairs, a meeting table by the windows
  function officeFloor(B, S, k, y, top, F, R, C) {
    var A = S.inn, I = B.I;
    if (k === 0) {
      var rx = (F.x0 + F.x1) / 2;
      box(A, 0x8a6440, rx - 1.6, rx + 1.6, y, y + 1.05, I.z1 - 3.2, I.z1 - 2.6); box(A, 0xeeeeee, rx - 1.65, rx + 1.65, y + 1.05, y + 1.1, I.z1 - 3.25, I.z1 - 2.55);
      solid(B, rx - 1.6, rx + 1.6, I.z1 - 3.2, I.z1 - 2.6, 0, "prop", 1.1);
      B.shopPost = toW(B, rx, I.z1 - 3.7);
      return;
    }
    for (var dz = I.z0 + 1.6; dz < I.z1 - 1.5; dz += 2.6) for (var dx = F.x0 + 1.0; dx < F.x1 - 1.2; dx += 2.8) {
      if (dx < C.bx1 + 2 && dz < C.zf + 0.8) continue;
      box(A, 0xf2f2ee, dx - 0.7, dx + 0.7, y + 0.73, y + 0.77, dz - 0.4, dz + 0.4); box(A, 0x2a2e33, dx - 0.04, dx + 0.04, y, y + 0.73, dz - 0.04, dz + 0.04);
      box(A, 0x15181c, dx - 0.3, dx + 0.3, y + 0.8, y + 1.15, dz - 0.25, dz - 0.22); box(A, 0x2a2e33, dx - 0.03, dx + 0.03, y + 0.77, y + 0.8, dz - 0.25, dz - 0.2);
      box(A, 0x222831, dx - 0.25, dx + 0.25, y + 0.45, y + 0.5, dz + 0.45, dz + 0.95); box(A, 0x222831, dx - 0.25, dx + 0.25, y + 0.5, y + 1.0, dz + 0.9, dz + 0.95);
      solid(B, dx - 0.7, dx + 0.7, dz - 0.4, dz + 0.4, k, "prop", 0.77);
    }
  }

  /* ---------------- meshes: storeys near, one shape far ---------------- */
  function build3d(B) {
    var g = new THREE.Group(); g.name = "block-" + B.id; g.position.set(B.x, 0, B.z); g.rotation.y = B.yaw; g.userData.noEdit = true;
    var near = new THREE.Group(); near.visible = false; g.add(near);
    B.levels = [];
    B.st.forEach(function (S, k) {
      var L = new THREE.Group(); L.name = "storey-" + k;
      var op = mesh(joinAcc([S.ext, S.dec, S.inn, S.awn]), M.op, true); if (op) L.add(op);
      var fl = mesh(S.fl, M.fl); if (fl) L.add(fl);
      var gl = mesh(S.gl, M.gl); if (gl) { gl.castShadow = false; gl.renderOrder = 2; L.add(gl); }
      var ce = mesh(joinAcc([S.ce]), M.op); var lm = mesh(S.lamps, M.lamp);
      var Cg = new THREE.Group(); if (ce) Cg.add(ce); if (lm) Cg.add(lm); L.add(Cg); L.userData.ceil = Cg;
      near.add(L); B.levels.push(L);
    });
    // far: the outside only, the windows dark
    var far = mesh(joinAcc([B.farW, B.farGl, B.farAO].concat(B.st.map(function (S) { return S.dec; }), B.st.map(function (S) { return S.awn; }))), M.op, true);
    if (far) g.add(far);
    if (B.sign) g.add(B.sign);
    B.group = g; B.near = near; B.far = far;
    // the accumulators aren't needed now
    B.st.forEach(function (S) { delete S.ext; delete S.dec; delete S.inn; delete S.fl; delete S.gl; delete S.ce; delete S.lamps; delete S.awn; }); B.farGl = B.farW = B.farAO = null;
    if (B.o.scene !== false) (B.o.scene || LVS.State.state.scene).add(g);
  }
  function unmake(B) {
    if (!B) return;
    if (shown === B) drawHome(null); if (shopOn === B) drawShop(null);
    B.cols.forEach(function (c) { if (c) LVS.Physics.remove(c); });
    B.floors.forEach(function (c) { LVS.Physics.remove(c); });
    B.ramps.forEach(function (c) { LVS.Physics.remove(c); });
    B.grounds.forEach(function (f) { if (LVS.Settlements && LVS.Settlements.removeGround) LVS.Settlements.removeGround(f); });
    if (B.lift && LVS.Storeys && LVS.Storeys.removeLift) LVS.Storeys.removeLift(B.lift);
    if (LVS.Doors && LVS.Doors.remove) LVS.Doors.remove(B.id);
    if (B.group.parent) B.group.parent.remove(B.group);
    B.group.traverse(function (m) { if (m.isMesh && m.geometry) m.geometry.dispose(); });
    all = all.filter(function (q) { return q !== B; });
    if (cur === B) cur = null;
  }

  /* ---------------- which storeys show ---------------- */
  function inside(B, x, z, y) {
    var dx = x - B.x, dz = z - B.z, lx = dx * B.c - dz * B.s, lz = dx * B.s + dz * B.c;
    return lx > B.I.x0 - 0.05 && lx < B.I.x1 + 0.05 && lz > B.I.z0 - 0.05 && lz < B.I.z1 + 0.1 && y > B.ys[0] - 1.2 && y < B.ys[B.n] + 2.6;
  }
  function lvl(B, p) { var k = 0; while (k < B.n && B.ys[k + 1] < p.y + 0.6) k++; return k; }
  function update(dt) {
    var st = LVS.State && LVS.State.state; if (!st || !st.camera || !all.length) return;
    var p = st.player, cam = st.camera.position;
    var inB = null;
    if (!p.inVehicle) for (var i = 0; i < all.length; i++) if (Math.abs(all[i].x - p.x) < 30 && Math.abs(all[i].z - p.z) < 30 && inside(all[i], p.x, p.z, p.y)) { inB = all[i]; break; }
    cur = inB; if (inB ? inB.homeAt !== lvl(inB, p) || !inB.homeG : shown) drawHome(inB, inB ? lvl(inB, p) : -1);
    if (acc + dt >= 0.25) { var sb = null, sd = 15; if (!p.lv) all.forEach(function (q) { if (!q.shopItems) return; var w = toW(q, 0, q.hd - 2.5), e = Math.hypot(w.x - p.x, w.z - p.z) - 4; if (e < sd) { sd = e; sb = q; } }); drawShop(sb); }
    acc += dt;
    var lv = p.lv || 0, top = st.camMode === 3, now = performance.now() / 1000;
    for (var j = 0; j < all.length; j++) {
      var B = all[j];
      if (B !== inB && acc < 0.25 && !B.was) continue;
      var d = Math.hypot(B.x - cam.x, B.z - cam.z) - Math.max(B.hw, B.hd), dq = LVS.Quality ? LVS.Quality.draw() : 1;
      var near = d < 55 * Math.max(0.7, Math.min(1.4, dq)) || B === inB;
      B.near.visible = near; if (B.far) B.far.visible = !near; if (B.sign) B.sign.visible = d < 260;
      // 📱 Memory saver: storeys you left behind a while ago leave the graphics card (they are sent
      // again, from the shapes kept here, when you come near)
      if (near) { B.nearAt = now; B.nearUp = true; }
      else if (B.nearUp && now - (B.nearAt || 0) > 40 && LVS.MemSaver && LVS.MemSaver.on()) {
        B.nearUp = false;
        B.near.traverse(function (o) { if (o.isMesh && o.userData.blk && o.geometry) o.geometry.dispose(); });
      }
      B.group.visible = d < 1400 * dq;
      if (near) B.levels.forEach(function (L, k) {
        var show = B !== inB || !top || k <= lv;          // from above (📷 Top) the storeys over you lift away
        L.visible = show;
        if (L.userData.ceil) L.userData.ceil.visible = !(B === inB && k === lv && top);
      });
      B.was = B === inB;
    }
    if (acc >= 0.25) acc = 0;
  }

  return { make: make, unmake: unmake, update: update, indoor: function () { return cur; }, list: function () { return all; } };
})();
