/* =========================================================================
   LVS.FlatDraw — 🛋 the flats inside the residential buildings, to look at
   js/03wa-flats.js says where the rooms, doors and furniture of a storey go;
   this builds them round you and takes them down again (js/03w-interiors.js
   calls it for every building you are near):
   - painted walls with skirting, tiled bathrooms and kitchens, floors and
     ceilings, windows with a frame, a grille, a sill and the city outside;
   - the light is baked into the corners of each surface: what comes in at the
     windows (by the hour) and what the ceiling lights give (warm), darker in
     the corners and under the furniture. No shadow maps, so phones have it too;
   - furniture and sanitary ware from js/03wb-fittings.js, each solid piece in
     your way and an object of its own (js/03zc-objects.js);
   - only the storey you are on, and the next as you climb; the nearest homes
     are furnished, one a frame.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.FlatDraw = (function () {
  var st = null, mats = null, H = 3.04, UP = 0.012, U = { uDay: { value: null }, uLamp: { value: null }, uSky: { value: null }, uHor: { value: null }, uNight: { value: 0 } }, hood = null, tick = 0, said = "";
  // kinds of surface, for the shader
  var PAINT = 0, VITRI = 1, TERR = 2, WOOD = 3, WALLT = 4, BATHF = 5, TRIM = 6, VIEW = 7, GLOW = 8, CEIL = 9, FROST = 10;
  function is(R) { return !!(LVS.Flats && LVS.FlatPlanner && R.kind === 0 && !R.use && !LVS.Flats.other(R.name) && !R.temple && !R.ringAt && !R.solve && !R.ground && !R.bare && R.fl); }
  function at(R, k) { return is(R) && !(R.shop && k === 0); }

  /* ---------------- how it looks ---------------- */
  function setup() {
    if (mats) return; U.uDay.value = new THREE.Color(1, 1, 1); U.uLamp.value = new THREE.Color(1, 0.86, 0.68); U.uSky.value = new THREE.Color(0.6, 0.75, 0.95); U.uHor.value = new THREE.Color(0.85, 0.88, 0.9);
    var room = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); room.name = "flat-room"; var tex = LVS.Surface.tex();
    room.onBeforeCompile = function (s) {
      Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; }); s.uniforms.sTex = { value: tex };
      s.vertexShader = "attribute vec3 aL; attribute vec3 aC; attribute vec2 aU; attribute float aM; varying vec3 vL; varying vec3 vC; varying vec2 vU; varying vec3 vP; varying vec3 vN; flat varying float vM;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vL = aL; vC = aC; vU = aU; vM = aM; vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal;");
      s.fragmentShader = "uniform highp sampler2DArray sTex; uniform vec3 uDay; uniform vec3 uLamp; uniform vec3 uSky; uniform vec3 uHor; uniform float uNight; varying vec3 vL; varying vec3 vC; varying vec2 vU; varying vec3 vP; varying vec3 vN; flat varying float vM;\n" +
        "float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n" +
        "vec3 ph(float l, vec2 u) { return texture(sTex, vec3(u, l)).rgb * 2.0; }\n" +
        "float grout(vec2 u, vec2 z, float w) { vec2 g = (0.5 - abs(fract(u / z) - 0.5)) * z, f = fwidth(u) + 1e-5; vec2 q = smoothstep(vec2(w) - f, vec2(w) + f, g); return mix(min(q.x, q.y), 1.0, clamp((max(f.x, f.y) - 0.02) * 16.0, 0.0, 0.85)); }\n" +
        // the city from the window: sky, haze, two rows of houses, the ground
        "vec3 view(vec3 d, float up) { d = normalize(d); float a = atan(d.z, d.x), e = d.y + 0.05 * up; vec3 c = mix(uHor, uSky, smoothstep(0.0, 0.5, e)); vec2 cl = vec2(a * 2.2, e * 5.0); float cn = texture(sTex, vec3(cl * 0.21, 6.0)).r; c = mix(c, uHor * 1.04, smoothstep(0.42, 0.62, cn) * 0.5); for (int i = 0; i < 3; i++) { float f = float(i), n = 11.0 - 3.6 * f, x = (a + f * 1.7) * n, q = floor(x), r = h21(vec2(q, f + 3.0)), w1 = 0.62 + 0.38 * h21(vec2(q, f + 11.0)), h = 0.02 + (0.05 + 0.11 * f) * r * r + 0.03 * f * r; float in1 = step(fract(x), w1), m = in1 * (1.0 - smoothstep(h - 0.002, h + 0.002, e)); vec3 b = mix(mix(vec3(0.50, 0.41, 0.33), vec3(0.58, 0.55, 0.50), h21(vec2(q, f))), vec3(0.42, 0.50, 0.52), step(0.78, h21(vec2(q + 5.0, f)))) * (0.8 + 0.4 * h21(vec2(q + 7.0, f))) * uHor; b *= 0.72 + 0.28 * step(fract(x), w1 * 0.66); vec2 cell = vec2(fract(x) / w1 * (3.0 + floor(4.0 * r)), (h - e) * (34.0 - 9.0 * f)); vec2 g = fract(cell); float win = step(0.25, g.x) * step(g.x, 0.75) * step(0.3, g.y) * step(g.y, 0.78); float lt = step(0.6, h21(floor(cell) + q)); b = mix(b * (1.0 - 0.5 * win), b * 0.8 + vec3(1.0, 0.72, 0.36) * win * lt, uNight); b *= 1.0 - 0.18 * step(0.9, g.y); c = mix(c, mix(b, uHor, 0.66 - 0.25 * f), m); } float tr = 0.012 + 0.03 * texture(sTex, vec3(a * 1.3, 0.3, 8.0)).r + 0.012 * sin(a * 31.0) * sin(a * 17.0); c = mix(c, mix(vec3(0.10, 0.17, 0.07), vec3(0.21, 0.29, 0.13), smoothstep(0.32, 0.62, texture(sTex, vec3(a * 2.6, e * 2.6, 8.0)).r + 0.25 * texture(sTex, vec3(a * 9.0, e * 9.0, 1.0)).r)) * uHor, 1.0 - smoothstep(tr - 0.006, tr + 0.006, e)); float gr = 1.0 - smoothstep(-0.16, -0.08, d.y); c = mix(c, vec3(0.36, 0.33, 0.29) * uHor, gr); return c; }\n" +
        s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n { float m = floor(vM + 0.5); vec3 c = vC, V = normalize(cameraPosition - vP); float nv = abs(dot(normalize(vN), V)), sh = 0.0; vec3 L = (vec3(0.07) + vL.x * uDay + vL.y * uLamp) * vL.z;\n" +
          "if (m < 0.5) { c *= mix(vec3(1.0), ph(6.0, vU * 0.6), 0.45); }\n" +
          "else if (m < 1.5) { vec2 q = floor(vU / 0.6); float g = grout(vU, vec2(0.6), 0.0016); c *= mix(vec3(1.0), ph(2.0, vU * 0.42 + h21(q) * 7.0), 0.55) * (0.965 + 0.07 * h21(q)); c = mix(c * 0.62, c, g); sh = 0.42; }\n" +
          "else if (m < 2.5) { vec3 t = ph(8.0, vU * 2.6); vec2 q = floor(vU / 0.3); float g = grout(vU, vec2(1.2), 0.002); vec2 p = vU * 38.0, k = floor(p); float sp = h21(k), an = sp * 40.0; vec2 e = fract(p) - 0.5 - (vec2(h21(k + 3.0), h21(k + 9.0)) - 0.5) * 0.4; e = vec2(e.x * cos(an) - e.y * sin(an), e.x * sin(an) + e.y * cos(an)) * vec2(1.0, 1.0 + sp); float fd = clamp(1.0 - length(fwidth(vU)) * 30.0, 0.0, 1.0), z = 0.14 + 0.2 * h21(k + 5.0), ch = 1.0 - smoothstep(z - 0.07, z + 0.03, length(e)); vec3 cc = sp > 0.72 ? vec3(0.55, 0.50, 0.46) : sp > 0.5 ? vec3(1.12) : sp > 0.34 ? vec3(0.86, 0.72, 0.60) : vec3(0.92); c *= mix(vec3(1.0), t, 0.3) * mix(vec3(0.955), mix(vec3(1.0), cc, ch), fd); c = mix(c * 0.7, c, g); sh = 0.3; }\n" +
          "else if (m < 3.5) { float r = floor(vU.y / 0.14); vec2 q = vec2(floor((vU.x + h21(vec2(r, 1.0)) * 1.8) / 1.8), r); float g = grout(vec2(vU.x + h21(vec2(r, 1.0)) * 1.8, vU.y), vec2(1.8, 0.14), 0.0012); c *= ph(0.0, vec2(vU.y, vU.x) * 0.8 + h21(q) * 5.0) * (0.85 + 0.3 * h21(q)); c = mix(c * 0.5, c, g); sh = 0.2; }\n" +
          "else if (m < 4.5) { vec2 z = vec2(0.3, 0.45), q = floor(vU / z); float g = grout(vU, z, 0.0018); float band = step(2.5, q.y) * step(q.y, 3.5); c = mix(c, c * vec3(0.72, 0.80, 0.84), band); c *= mix(vec3(1.0), ph(2.0, vU * 0.7 + h21(q) * 9.0), 0.4) * (0.97 + 0.05 * h21(q)); c = mix(c * 0.72, c, g); sh = 0.34; }\n" +
          "else if (m < 5.5) { vec2 q = floor(vU / 0.3); float g = grout(vU, vec2(0.3), 0.003); c *= mix(vec3(1.0), ph(1.0, vU * 0.9 + h21(q) * 3.0), 0.5) * (0.95 + 0.09 * h21(q)); c = mix(c * 0.6, c, g); sh = 0.2; }\n" +
          "else if (m < 6.5) { sh = 0.12; }\n" +
          "else if (m < 7.5) { float n = 1.0 - nv; c = view(-V, vC.r) * vec3(0.88, 0.95, 0.93) * (1.0 - 0.45 * n * n) * (1.0 - 0.25 * uNight) + uLamp * (0.012 + 0.16 * n * n * n) * vec3(0.95, 0.97, 1.0); L = vec3(1.0); }\n" +
          "else if (m < 8.5) { L = vec3(1.0); c = vC * (0.80 + 0.45 * uNight); }\n" +
          "else if (m < 9.5) { c *= mix(vec3(1.0), ph(6.0, vU * 0.5), 0.2); }\n" +
          "else { float s = fract(vU.y / 0.09); c = mix(uHor * 0.55, uHor, smoothstep(0.0, 0.8, s)) * vec3(0.92, 0.98, 1.0) * (0.35 + 0.65 * vC.r) + uLamp * uNight * 0.12; L = vec3(1.0); }\n" +
          "vec3 o = c * L; if (sh > 0.0) { float f = pow(1.0 - nv, 4.0); o = mix(o, (vL.x * uDay * 1.25 + vL.y * uLamp * 0.8) * vL.z, sh * f + sh * 0.05); } diffuseColor.rgb = o; }");
    };
    room.customProgramCacheKey = function () { return "flat-room"; };
    var shade = new THREE.MeshBasicMaterial({ color: 0x120c08, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); shade.name = "flat-shade";
    var cv = document.createElement("canvas"); cv.width = 512; cv.height = 64; var g = cv.getContext("2d"); g.fillStyle = "#3b2a1c"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#f3d98b"; g.font = "700 46px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; CH.split("").forEach(function (c, i) { g.fillText(c, (i + 0.5) * 32, 34); }); var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    mats = { room: room, shade: shade, sign: new THREE.MeshBasicMaterial({ map: t, vertexColors: true }) };
  }
  var CH = "0123456789GBHK ";
  function light() {                              // the hour and the weather
    var C = LVS.Climate, n = C ? C.night() : 0, d = 1 - n, cl = C && C.cloud ? C.cloud() : 0; if (!(cl >= 0)) cl = 0; U.uNight.value = n; U.uDay.value.setRGB(1.02, 0.99, 0.94).multiplyScalar(0.03 + (0.84 - 0.25 * cl) * d); U.uLamp.value.setRGB(1, 0.84, 0.62).multiplyScalar(0.34 + 0.56 * n);
    U.uSky.value.setRGB(0.02 + 0.40 * d, 0.03 + 0.60 * d, 0.08 + 0.84 * d); U.uHor.value.setRGB(0.05 + 0.86 * d, 0.05 + 0.86 * d, 0.09 + 0.82 * d); if (cl > 0) { U.uSky.value.lerp(new THREE.Color(0.62 * d, 0.66 * d, 0.7 * d), cl * 0.8); }
  }

  /* ---------------- the shell of one home (or of the lobby) ---------------- */
  function Buf() { return { p: [], n: [], c: [], l: [], u: [], m: [], i: [] }; }
  function geo(b, ox, oz) {
    var g = new THREE.BufferGeometry(), i, P = new Float32Array(b.p); for (i = 0; i < P.length; i += 3) { P[i] = b.p[i] - ox; P[i + 2] = b.p[i + 2] - oz; } g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); if (b.l.length) { g.setAttribute("aC", new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute("aL", new THREE.Float32BufferAttribute(b.l, 3)); g.setAttribute("aU", new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute("aM", new THREE.Float32BufferAttribute(b.m, 1)); } else { g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, b.c.length / (b.p.length / 3))); if (b.u.length) g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2)); } g.setIndex(b.i); return g;
  }
  var tmp = null; function col(h) { tmp = tmp || new THREE.Color(); tmp.setHex(h); return [tmp.r, tmp.g, tmp.b]; }
  // what falls on a point: from the room's windows, and from its lights
  function lit(I, x, y, z, nx, ny, nz) {
    var a = I.amb, b = 0.2, i, w, dx, dy, dz, d2, d, c; for (i = 0; i < I.win.length; i++) { w = I.win[i]; dx = w.x - x; dy = w.y - y; dz = w.z - z; d2 = dx * dx + dy * dy + dz * dz; d = Math.sqrt(d2) + 1e-4; c = Math.max(0, -(dx * w.nx + dz * w.nz) / d); a += w.A * (0.25 + 0.75 * c) * Math.max(0.12, (dx * nx + dy * ny + dz * nz) / d) / (d2 + 1.1) * 0.75; }
    for (i = 0; i < I.lamps.length; i++) { w = I.lamps[i]; dx = w[0] - x; dy = H - 0.25 - y; dz = w[1] - z; d2 = dx * dx + dy * dy + dz * dz; if (d2 > 60) continue; d = Math.sqrt(d2) + 1e-4; b += Math.max(0.16, (dx * nx + dy * ny + dz * nz) / d) * 3.1 / (d2 + 2.4); } return [Math.min(1.15, a), Math.min(1.25, b)];
  }
  var FLOORS = { hall: [0xe9e2d4, 0xefe9df, 0xdcd3c4, 0xe6dcc8], wood: [0xb98d62, 0xa87b52], bath: [0xc9c5bb, 0xb7bdbf, 0xcfc4b2], kitchen: [0xe3dccd, 0xd9d4c8], lobby: [0xcfc6b4, 0xc7bfb0] };
  function shell(P, F, y0, R, k) {
    var b = Buf(), s = Buf(), rooms = {}, gr = P.grid, seed = R.seed0 || 1, C = Math.cos(gr.th), S = Math.sin(gr.th), base = y0;
    function v(x, y, z, n, c, L, u, w, m) { b.p.push(x, y, z); b.n.push(n[0], n[1], n[2]); b.c.push(c[0], c[1], c[2]); b.l.push(L[0], L[1], L[2]); b.u.push(u, w); b.m.push(m); return b.m.length - 1; }
    function qi(a, c, d, e) { b.i.push(a, c, d, a, d, e); }
    function sv(x, y, z, a) { s.p.push(x, y, z); s.n.push(0, 1, 0); s.c.push(1, 1, 1, a); return s.p.length / 3 - 1; }
    P.rooms.forEach(function (r) { if (r.flat !== F) return; var I = rooms[r.id] = { r: r, win: [], lamps: r.lights || [], amb: 0.05, c: col(r.tint) }; P.windows.forEach(function (w) { if (w.room === r.id) I.win.push({ x: w.x, z: w.z, y: (w.y0 + w.y1) / 2, nx: w.nx, nz: w.nz, A: w.w * (w.y1 - w.y0) * (w.shut ? 0.18 : 1) }); }); var A = 0; I.win.forEach(function (w) { A += w.A; }); I.amb += Math.min(0.42, A / Math.max(6, r.area) * 1.5); });
    function near(I, x, z) { if (I.lamps.length < 5) return I; var J = { win: I.win, amb: I.amb, lamps: I.lamps.filter(function (l) { return Math.hypot(l[0] - x, l[1] - z) < 7.5; }), r: I.r, c: I.c }; return J; }
    function roomAt(u, w) { var a = Math.floor((u - gr.u0) * 4), d = Math.floor((w - gr.v0) * 4); return a < 0 || d < 0 || a >= gr.nx || d >= gr.ny ? -1 : gr.lab[d * gr.nx + a]; }
    function local(x, z) { x -= gr.x0; z -= gr.z0; return [x * C + z * S, z * C - x * S]; } function world(u, w) { return [gr.x0 + u * C - w * S, gr.z0 + u * S + w * C]; }
    // a small straight box on a wall: from s0 to s1 along it, y0 to y1, d0 to d1 out
    function bar(f, s0, s1, ya, yb, d0, d1, c, I, m) {
      var A = function (t, d) { return [f.a[0] + f.t[0] * t + f.n[0] * d, f.a[1] + f.t[1] * t + f.n[1] * d]; }, n = [f.n[0], 0, f.n[1]], t = [f.t[0], 0, f.t[1]], q = [A(s0, d0), A(s1, d0), A(s1, d1), A(s0, d1)], mid = A((s0 + s1) / 2, d1 + 0.05), o = lit(I, mid[0], (ya + yb) / 2, mid[1], n[0], 0.3, n[2]); if (m === undefined) m = TRIM;
      function fc(a, e, nn, k1) { var L = [o[0] * k1, o[1] * k1, 1]; qi(v(a[0], base + ya, a[1], nn, c, L, 0, 0, m), v(e[0], base + ya, e[1], nn, c, L, 1, 0, m), v(e[0], base + yb, e[1], nn, c, L, 1, 1, m), v(a[0], base + yb, a[1], nn, c, L, 0, 1, m)); }
      function cap(y, up, k1) { var nn = [0, up, 0], L = [o[0] * k1, o[1] * k1, 1]; qi(v(q[0][0], base + y, q[0][1], nn, c, L, 0, 0, m), v(q[1][0], base + y, q[1][1], nn, c, L, 0, 0, m), v(q[2][0], base + y, q[2][1], nn, c, L, 0, 0, m), v(q[3][0], base + y, q[3][1], nn, c, L, 0, 0, m)); }
      fc(q[3], q[2], n, 1); if (yb - ya > 0.015 && s1 - s0 > 0.03) cap(yb, 1, 1.15); if (d1 - d0 > 0.03) cap(ya, -1, 0.55); if (d1 - d0 > 0.018) { fc(q[0], q[3], [-t[0], 0, -t[2]], 0.8); fc(q[1], q[2], t, 0.8); }
    }
    var longest = {}; P.faces.forEach(function (f) { if (rooms[f.room] && !f.y0 && (!longest[f.room] || f.l > longest[f.room].l + 0.05)) longest[f.room] = f; });
    P.faces.forEach(function (f) {
      var I0 = rooms[f.room]; if (!I0 || f.l < 0.02) return; var r = I0.r, t = [(f.b[0] - f.a[0]) / f.l, (f.b[1] - f.a[1]) / f.l], n = [f.n[0], 0, f.n[1]], I = near(I0, (f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2); f.t = t;
      var c = I.c.slice(), acc = longest[f.room] === f && (r.type === "bed" || r.type === "hall") && (seed + r.id) % 3 > 0; if (acc) { var ac = col([0x9fb4b0, 0xc9a27c, 0xa9b39a, 0xb9a5b0, 0xd0b277, 0x8fa6b8][(seed + r.id) % 6]); c = [ac[0], ac[1], ac[2]]; }
      var e0 = roomAt.apply(null, local(f.a[0] - t[0] * 0.17 + n[0] * 0.14, f.a[1] - t[1] * 0.17 + n[2] * 0.14)) !== f.room, e1 = roomAt.apply(null, local(f.b[0] + t[0] * 0.17 + n[0] * 0.14, f.b[1] + t[1] * 0.17 + n[2] * 0.14)) !== f.room;
      var xs = [0, f.l], ys = [0, 0.12, 0.45, 1.1, 2.1, H - 0.4, H], i, j; if (f.y0) ys = [f.y0, 2.6, H]; if (r.type === "lobby" && !f.y0) ys.push(1.06, 1.14); if (r.type === "kitchen" && !f.y0) ys.push(0.84, 1.5); if (f.l > 0.9) { xs.push(0.12, 0.42, f.l - 0.12, f.l - 0.42); var nn = Math.ceil((f.l - 0.84) / 1.1); for (i = 1; i < nn; i++) xs.push(0.42 + (f.l - 0.84) * i / nn); }
      f.wins.forEach(function (w) { xs.push(w.s - w.w / 2, w.s + w.w / 2); ys.push(w.y0, w.y1); }); function uniq(L) { L.sort(function (a, d) { return a - d; }); return L.filter(function (q, z) { return !z || q - L[z - 1] > 0.004; }); } xs = uniq(xs); ys = uniq(ys);
      var grid = ys.map(function (y) { return xs.map(function (x) { var X = f.a[0] + t[0] * x, Z = f.a[1] + t[1] * x, o = lit(I, X, y, Z, n[0], 0, n[2]), ao = (1 - 0.4 * Math.exp(-y / 0.14)) * (1 - 0.36 * Math.exp(-(H - y) / 0.3)); if (e0) ao *= 1 - 0.42 * Math.exp(-x / 0.26); if (e1) ao *= 1 - 0.42 * Math.exp(-(f.l - x) / 0.26); return [X, Z, o[0], o[1], ao]; }); });
      for (j = 0; j < ys.length - 1; j++) for (i = 0; i < xs.length - 1; i++) {
        var xm = (xs[i] + xs[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2; if (f.wins.some(function (w) { return Math.abs(xm - w.s) < w.w / 2 && ym > w.y0 && ym < w.y1; })) continue;
        var tile = r.type === "bath" && ym < 2.1 || r.type === "kitchen" && ym > 0.84 && ym < 1.5, m = tile ? WALLT : PAINT, cc = tile ? BT[(seed + F) % BT.length] : r.type === "bath" ? [0.9, 0.9, 0.88] : r.type === "lobby" && ym < 1.14 ? ym > 1.06 ? [0.24, 0.16, 0.12] : DADO[seed % DADO.length] : c, q = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(function (e) { var g = grid[e[0]][e[1]]; return v(g[0], base + ys[e[0]], g[1], n, cc, [g[2], g[3], g[4]], xs[e[1]], ys[e[0]], m); }); qi(q[0], q[1], q[2], q[3]);
      }
      if (!f.y0 && r.type !== "bath" && f.l > 0.05) bar(f, 0, f.l, 0.013, 0.1, 0, 0.012, r.type === "lobby" ? [0.33, 0.25, 0.21] : (seed + F) % 2 ? [0.5, 0.42, 0.34] : [0.78, 0.74, 0.68], I);
      if (!f.y0) { var A = function (x, d) { return [f.a[0] + t[0] * x + n[0] * d, f.a[1] + t[1] * x + n[2] * d]; }; [[0, 0.36, 0.34], [H - 0.02, 0.3, 0.2]].forEach(function (z) { var a = A(0, 0), d = A(f.l, 0), e = A(f.l, z[1]), g = A(0, z[1]), yy = base + (z[0] || 0.016), o = sv(a[0], yy, a[1], z[2]); sv(d[0], yy, d[1], z[2]); sv(e[0], yy, e[1], 0); sv(g[0], yy, g[1], 0); s.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }); }
      f.wins.forEach(function (w) {               // a window: the pane set back, frame, sash bar, grille and sill
        var s0 = w.s - w.w / 2, s1 = w.s + w.w / 2, fr = (seed + F) % 3 ? [0.42, 0.27, 0.16] : [0.86, 0.86, 0.84], dp = -0.045, A = function (x, d) { return [f.a[0] + t[0] * x + n[0] * d, f.a[1] + t[1] * x + n[2] * d]; }, p = [A(s0, dp), A(s1, dp)], up = [k > 0 ? 1 : 0, 0, 0], thru = typeof R.glaze === "function", m = w.shut || r.type === "bath" ? FROST : VIEW, tone = w.shut ? [0.25, 0, 0] : m === FROST ? [1, 0, 0] : up; if (m !== VIEW || !thru) qi(v(p[0][0], base + w.y0, p[0][1], n, tone, [1, 1, 1], 0, w.y0, m), v(p[1][0], base + w.y0, p[1][1], n, tone, [1, 1, 1], 1, w.y0, m), v(p[1][0], base + w.y1, p[1][1], n, tone, [1, 1, 1], 1, w.y1, m), v(p[0][0], base + w.y1, p[0][1], n, tone, [1, 1, 1], 0, w.y1, m));
        bar(f, s0 - 0.05, s0 + 0.03, w.y0 - 0.05, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s1 - 0.03, s1 + 0.05, w.y0 - 0.05, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s0, s1, w.y1 - 0.03, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s0, s1, w.y0 - 0.05, w.y0 + 0.03, dp, 0.022, fr, I); if (m === FROST) return;
        if (w.w > 0.8) bar(f, w.s - 0.022, w.s + 0.022, w.y0, w.y1, dp, 0.008, fr, I); for (var g = 1; g < 7; g++) bar(f, s0, s1, w.y0 + (w.y1 - w.y0) * g / 7 - 0.006, w.y0 + (w.y1 - w.y0) * g / 7 + 0.006, dp + 0.012, dp + 0.022, [0.14, 0.14, 0.15], I);
        if (r.type !== "kitchen") bar(f, s0 - 0.1, s1 + 0.1, w.y0 - 0.075, w.y0 - 0.04, 0, 0.11, [0.55, 0.53, 0.5], I);
      });
    });
    // floors and ceilings, a square metre at a time where they're whole; at the edges, clipped to the building
    var done = new Uint8Array(gr.nx * gr.ny), W = gr.nx, c0, i, j;
    function flat(I, pts, type, cc) {             // pts in the plan's own metres, any convex shape
      var fl = [], ce = []; pts.forEach(function (q) { var g = world(q[0], q[1]), a = lit(I, g[0], 0, g[1], 0, 1, 0), e = lit(I, g[0], H, g[1], 0, -1, 0); fl.push(v(g[0], base + UP, g[1], [0, 1, 0], cc, [a[0] * 1.05, a[1], 0.97], q[0], q[1], type)); ce.push(v(g[0], base + H - UP, g[1], [0, -1, 0], [0.93, 0.92, 0.89], [e[0] * 0.9 + I.amb * 0.5, e[1] * 0.7 + 0.16, 1], q[0], q[1], CEIL)); });
      for (var z = 1; z < pts.length - 1; z++) { b.i.push(fl[0], fl[z], fl[z + 1], ce[0], ce[z + 1], ce[z]); }
    }
    for (j = 0; j < gr.ny; j++) for (i = 0; i < W; i++) {
      c0 = j * W + i; var id = gr.lab[c0], I1 = rooms[id]; if (!I1 || done[c0]) continue; var ty = I1.r.type, fk = ty === "bath" ? BATHF : ty === "kitchen" ? VITRI : ty === "lobby" ? TERR : ty === "bed" && I1.r.floor === "wood" ? WOOD : (seed % 5 === 4 ? TERR : VITRI), pal = fk === WOOD ? FLOORS.wood : FLOORS[ty] || FLOORS.hall, cc0 = col(pal[(seed + (ty === "hall" || ty === "bed" ? 0 : id)) % pal.length]), u = gr.u0 + i / 4, w0 = gr.v0 + j / 4, g0 = world(u, w0), J = near(I1, g0[0], g0[1]);
      if (!gr.whole[c0]) { done[c0] = 1; var q0 = clip([[u, w0], [u + 0.25, w0], [u + 0.25, w0 + 0.25], [u, w0 + 0.25]]); if (q0.length > 2) flat(J, q0, fk, cc0); continue; }
      var a = 1, d = 1, x, y; function ok(z) { return gr.lab[z] === id && gr.whole[z] && !done[z]; } while (a < 4 && ok(c0 + a)) a++; grow: while (d < 4) { for (x = 0; x < a; x++) if (!ok(c0 + d * W + x)) break grow; d++; } for (y = 0; y < d; y++) for (x = 0; x < a; x++) done[c0 + y * W + x] = 1;
      flat(J, [[u, w0], [u + a / 4, w0], [u + a / 4, w0 + d / 4], [u, w0 + d / 4]], fk, cc0);
    }
    function half(L, px, py, nx, ny) { var o = []; L.forEach(function (q, z) { var e = L[(z + 1) % L.length], a = (q[0] - px) * nx + (q[1] - py) * ny, d = (e[0] - px) * nx + (e[1] - py) * ny; if (a >= 0) o.push(q); if (a * d < 0) { var h = a / (a - d); o.push([q[0] + (e[0] - q[0]) * h, q[1] + (e[1] - q[1]) * h]); } }); return o; }
    function clip(L) {
      var x = L[0][0] + 0.125, y = L[0][1] + 0.125; gr.E.forEach(function (e) { if (Math.min(e[0], e[2]) > x + 0.13 || Math.max(e[0], e[2]) < x - 0.13 || Math.min(e[1], e[3]) > y + 0.13 || Math.max(e[1], e[3]) < y - 0.13) return; var l = Math.hypot(e[2] - e[0], e[3] - e[1]), nx = -(e[3] - e[1]) / l, ny = (e[2] - e[0]) / l; if (Math.abs((x - e[0]) * nx + (y - e[1]) * ny) > 0.18) return; if (e[4] === undefined) return; L = half(L, e[0] + nx * 0.03, e[1] + ny * 0.03, nx, ny); });
      gr.core.forEach(function (r) { var dx = x - r[0], dy = y - r[1], a = -r[3] * dx + r[2] * dy, d = r[2] * dx + r[3] * dy, h = r[4] / 2; if (Math.abs(a) > h + 0.2 || d < -0.2 || d > r[5] + 0.2) return; var S4 = [[-d, -r[2], -r[3], 0, 0], [d - r[5], r[2], r[3], 0, r[5]], [a - h, -r[3], r[2], h, 0], [-a - h, r[3], -r[2], -h, 0]].sort(function (p, q) { return q[0] - p[0]; })[0]; L = half(L, r[0] - r[3] * S4[3] + r[2] * S4[4], r[1] + r[2] * S4[3] + r[3] * S4[4], S4[1], S4[2]); }); return L;
    }
    // the ceiling lights, and the shade under the furniture
    Object.keys(rooms).forEach(function (id) { var I = rooms[id], ty = I.r.type, z = ty === "bath" ? 0.09 : 0.15; I.lamps.forEach(function (l) { if (ty === "hall" || ty === "bed") return; var c1 = v(l[0], base + H - 0.05, l[1], [0, -1, 0], [1.3, 1.22, 1.02], [1, 1, 1], 0, 0, GLOW), p1 = null, f1 = null; for (var a = 0; a <= 10; a++) { var X = l[0] + Math.cos(a * Math.PI / 5) * z, Z = l[1] + Math.sin(a * Math.PI / 5) * z, q = v(X, base + H - 0.045, Z, [0, -1, 0], [1.2, 1.12, 0.92], [1, 1, 1], 0, 0, GLOW), e = v(l[0] + (X - l[0]) * 1.12, base + H - 0.012, l[1] + (Z - l[1]) * 1.12, [0, -1, 0], [0.8, 0.78, 0.74], [1, 1, 1], 0, 0, GLOW); if (p1 !== null) { b.i.push(c1, p1, q); qi(p1, q, e, f1); } p1 = q; f1 = e; } }); });
    P.items.forEach(function (it) { if (it.flat !== F || !it.solid || it.hide) return; var c = Math.cos(it.ry), e = Math.sin(it.ry), x = it.cx, z = it.cz, G = function (a, d) { return sv(x + a * c + d * e, base + 0.02, z - a * e + d * c, 0); }, inX = it.hw - 0.04, inZ = it.hd - 0.04, oX = it.hw + 0.13, oZ = it.hd + 0.13, q = [[-inX, -inZ], [inX, -inZ], [inX, inZ], [-inX, inZ]].map(function (p) { var z1 = G(p[0], p[1]); s.c[z1 * 4 + 3] = 0.5; return z1; }), o = [[-oX, -oZ], [oX, -oZ], [oX, oZ], [-oX, oZ]].map(function (p) { return G(p[0], p[1]); }); s.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); for (var z2 = 0; z2 < 4; z2++) { var z3 = (z2 + 1) % 4; s.i.push(o[z2], o[z3], q[z3], o[z2], q[z3], q[z2]); } });
    return { room: b, shade: s };
  }
  var DADO = [[0.42, 0.50, 0.44], [0.55, 0.42, 0.30], [0.38, 0.47, 0.54], [0.62, 0.50, 0.30]];      // the oil paint below hand height in a stair hall
  var BT = [[0.86, 0.9, 0.9], [0.92, 0.88, 0.8], [0.8, 0.87, 0.84], [0.9, 0.9, 0.9], [0.85, 0.83, 0.8]];
  function signs(P, y0, k) {                      // the number over each front door
    var b = Buf(); P.signs.forEach(function (s) {
      if (!s.text) return; var f = P.flats.filter(function (q) { return q.id === s.flat; })[0], T = [s.text, f.bhk ? f.bhk + " BHK" : "1 RK"], tx = -s.nz, tz = s.nx, d = [s.nx, 0, s.nz]; tx = s.nz; tz = -s.nx; [[T[0], 0.085, 0.15, 2.5], [T[1].replace("R", "B"), 0.045, 0.075, 2.375]].forEach(function (q) { if (!f.bhk && q[3] < 2.4) return; var n = q[0].length; for (var i = 0; i < n; i++) { var u = CH.indexOf(q[0][i]) / 16, x0 = (i - n / 2) * q[1], x1 = x0 + q[1], o = b.p.length / 3; [[x0, 0, u, 0], [x1, 0, u + 1 / 16, 0], [x1, q[2], u + 1 / 16, 1], [x0, q[2], u, 1]].forEach(function (e) { b.p.push(s.x + tx * e[0] + s.nx * 0.012, y0 + q[3] + e[1] - (q[3] > 2.4 ? 0.02 : 0), s.z + tz * e[0] + s.nz * 0.012); b.n.push(d[0], 0, d[2]); b.c.push(0.9, 0.9, 0.9); b.u.push(e[2], e[3]); }); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } });
    }); return b.i.length ? b : null;
  }

  /* ---------------- which storeys, which homes ---------------- */
  // a front that knows its own windows (R.win) tells us where they are, edge by edge, in the order of the planner's edges
  function told(R, k) {
    if (typeof R.win !== "function") return undefined; var out = []; R.rings.forEach(function (P) { P.forEach(function (a, i) { var b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= 0.01) out.push((R.win(k, a, b, l) || []).map(function (w) { return { c: w.c, w: w.w, y0: w.y0, y1: w.y1, shut: !!w.shut }; })); }); }); return out;
  }
  function input(R, k) {
    var P = LVS.Bharat._cur(), bx = R.box, near = []; ((P && P.recs) || []).forEach(function (Q) { var q = Q.box; if (Q === R || !q || Q.top < R.base + k * R.fh + 1.6 || q[0] > bx[1] + 1.5 || q[1] < bx[0] - 1.5 || q[2] > bx[3] + 1.5 || q[3] < bx[2] - 1.5) return; near.push(Q.rings[0]); });
    return { ring: R.rings[0], holes: R.rings.slice(1), fl: R.fl, k: k, shop: !!R.shop, H: H, win: told(R, k), near: near, doors: R.doors.map(function (d) { return { x: d.x, z: d.z, nx: d.nx, nz: d.nz, k: d.k || 0 }; }), shaft: R.shaft ? { x: R.shaft.x, z: R.shaft.z, a: R.shaft.a, w: R.shaft.w, l: R.shaft.l } : undefined, lift: R.lift ? { x: R.lift.x, z: R.lift.z, a: R.lift.a } : undefined, seed: LVS.Flats.seedOf(R.id || "home") };
  }
  // kept with the building; above the living rooms the storeys take turns between two layouts
  function plans(R, k, done) {
    var low = R.shop ? 1 : 0, key = k <= low || R.win ? k : low + 1 + (k - low - 1) % 2, C = R.flatPlans || (R.flatPlans = {}); function give(p) { done(p && k !== key ? renumber(p, key, k) : p); }
    if (C[key] !== undefined) { if (C[key] && C[key].wait) C[key].wait.push(give); else give(C[key]); return; } var w = C[key] = { wait: [give] }; LVS.FlatPlanner.ask(input(R, key), function (p) { C[key] = p; keep(R, key); w.wait.forEach(function (f) { f(p); }); });
  }
  function renumber(p, a, b) { function no(t) { return t ? b + t.slice(String(a).length) : t; } return Object.assign({}, p, { flats: p.flats.map(function (f) { return Object.assign({}, f, { no: no(f.no) }); }), signs: p.signs.map(function (q) { return Object.assign({}, q, { text: no(q.text) }); }) }); }
  // the ground floor of the nearest building ahead of you, while you walk up to it; a big one takes a few seconds
  function ahead(recs, x, z) {
    var b = null, bd = 28; recs.forEach(function (R) { if (!is(R) || R.flatPlans && R.flatPlans[at(R, 0) ? 0 : 1] !== undefined || !at(R, 0) && R.fl < 2) return; var q = R.doors[0], d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = R; } }); if (b) plans(b, at(b, 0) ? 0 : 1, function () { });
  }
  var kept = []; function keep(R, key) { kept.push([R, key]); if (kept.length > 24) { var o = kept.shift(); if (o[0].flatPlans && !(o[0].fd && o[0].fd[o[1]])) delete o[0].flatPlans[o[1]]; } }
  function inside(R) { return LVS.Interiors.has(R.rings[0], st.player.x, st.player.z); }
  function load(R, k) {
    var D = R.fd || (R.fd = {}); if (D[k]) return; var S = D[k] = { k: k, units: [], walls: [], objs: [], G: null }; plans(R, k, function (P) { if (R.fd !== D || D[k] !== S || !R.group) return; S.P = P; S.ready = true; if (P) begin(R, S); if (k + 1 < R.fl && inside(R)) plans(R, k + 1, function () { }); });
  }
  function begin(R, S) {
    var P = S.P, y = R.base + S.k * R.fh, ids = {}; if (!P.flats.length && !P.rooms.length) return; S.G = new THREE.Group(); S.G.name = "flats"; S.ox = R.rings[0][0][0]; S.oz = R.rings[0][0][1]; R.group.add(S.G);
    function wl(a, b, c, d, t, h) { var w = { ax: a, az: b, bx: c, bz: d, y0: y - 0.1, y1: y + (h || R.fh - 0.2), t: t, on: true }; S.walls.push(w); R.walls.push(w); return w; }
    P.walls.forEach(function (w) { wl(w.a[0], w.a[1], w.b[0], w.b[1], w.t); });
    var items = P.items.map(function (it, n) {      // where you've moved things to
      var q = Object.assign({}, it), id = R.id + ":" + S.k + ":h" + n; if (!it.solid && !/^(rug|picture|clock|wc_indian)$/.test(it.name) || !LVS.Fittings) return q; var t = LVS.Objects.tweak(id, it.cx, it.cz, 0), z = LVS.Fittings.NAMES[it.name] || { h: 1 }; var o = { id: id, name: (LABEL[it.name] || it.name.replace(/_/g, " ")) + (R.name ? " · " + R.name : ""), cat: "room", x: t ? t.x : it.cx, z: t ? t.z : it.cz, x0: it.cx, z0: it.cz, y: y, r: Math.max(0.35, Math.max(it.hw, it.hd)), h: z.h, how: "room", R: R }; S.objs.push(o); (R.objs || (R.objs = [])).push(o); if (!t) { q.hide = true; return q; }
      var c = Math.cos(t.yaw), s = Math.sin(t.yaw); function mv(x, zz) { x -= it.cx; zz -= it.cz; return [t.x + (x * c + zz * s) * t.s, t.z + (-x * s + zz * c) * t.s]; } var p = mv(it.x, it.z); if (t.yaw || t.s !== 1 || t.x !== it.cx || t.z !== it.cz || t.dy) { q.x = p[0]; q.z = p[1]; q.ry = it.ry + t.yaw; q.s = t.s; q.cx = t.x; q.cz = t.z; q.dy = t.dy; q.hw = it.hw * t.s; q.hd = it.hd * t.s; if (it.segs) q.segs = it.segs.map(function (g) { var a = mv(g[0], g[1]), b = mv(g[2], g[3]); return [a[0], a[1], b[0], b[1], g[4] * t.s]; }); }
      if (q.solid && q.segs) q.segs.forEach(function (g) { wl(g[0], g[1], g[2], g[3], g[4], Math.max(0.5, z.h * t.s) + (t.dy || 0)); }); return q;
    }); S.P = Object.assign({}, P, { items: items, lob: P.rooms.some(function (r) { return !r.flat; }) ? 0 : 1 });
    P.rooms.forEach(function (r) { var u = ids[r.flat]; if (!u) { u = ids[r.flat] = { id: r.flat, b: [1e9, 1e9, -1e9, -1e9], on: false, fit: null }; S.units.push(u); } });
    P.faces.forEach(function (f) { var r = P.rooms[f.room], u = r && ids[r.flat]; if (!u) return; [f.a, f.b].forEach(function (q) { u.b[0] = Math.min(u.b[0], q[0]); u.b[1] = Math.min(u.b[1], q[1]); u.b[2] = Math.max(u.b[2], q[0]); u.b[3] = Math.max(u.b[3], q[1]); }); });
    aside(R, S);
    var sg = signs(P, y, S.k); if (sg) { S.sign = new THREE.Mesh(geo(sg, S.ox, S.oz), mats.sign); S.sign.userData.noEdit = true; S.G.add(S.sign); }
  }
  // the rooms went up while you were standing there: if a wall or a bed came down on you, to the nearest free floor
  function aside(R, S) {
    var p = st.player, y = R.base + S.k * R.fh; if (p.inVehicle || Math.abs(p.y - y) > 1.2 || !inside(R)) return; var L = S.walls.filter(function (w) { return Math.min(w.ax, w.bx) < p.x + 6 && Math.max(w.ax, w.bx) > p.x - 6 && Math.min(w.az, w.bz) < p.z + 6 && Math.max(w.az, w.bz) > p.z - 6; });
    function clear(x, z) { return L.every(function (w) { var dx = w.bx - w.ax, dz = w.bz - w.az, t = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - w.ax - dx * t, z - w.az - dz * t) > 0.36 + w.t; }) && !S.P.items.some(function (it) { if (!it.solid || it.hide) return false; var c = Math.cos(it.ry), s = Math.sin(it.ry), a = x - it.cx, b = z - it.cz; return Math.abs(a * c - b * s) < it.hw + 0.3 && Math.abs(a * s + b * c) < it.hd + 0.3; }); }
    if (clear(p.x, p.z)) return; var g = S.P.grid, C = Math.cos(g.th), s = Math.sin(g.th), a = p.x - g.x0, b = p.z - g.z0, i0 = Math.floor((a * C + b * s - g.u0) * 4), j0 = Math.floor((b * C - a * s - g.v0) * 4), best = null; for (var j = j0 - 16; j <= j0 + 16; j++) for (var i = i0 - 16; i <= i0 + 16; i++) { if (i < 0 || j < 0 || i >= g.nx || j >= g.ny || g.lab[j * g.nx + i] < 0) continue; var d = Math.hypot(i - i0, j - j0); if (best && d >= best[0]) continue; var u = g.u0 + (i + 0.5) / 4, v = g.v0 + (j + 0.5) / 4, x = g.x0 + u * C - v * s, z = g.z0 + u * s + v * C; if (clear(x, z)) best = [d, x, z]; }
    if (best) { p.x = best[1]; p.z = best[2]; LVS.Interiors.note(); }
  }
  var LABEL = { bed_double: "Double bed", bed_single: "Single bed", bunk: "Bunk bed", cot_charpai: "Charpai", wardrobe: "Wardrobe", wardrobe_sliding: "Sliding wardrobe", nightstand: "Bedside table", dresser_mirror: "Dressing table", study_desk: "Desk", office_chair: "Desk chair", bookshelf: "Bookshelf", sofa3: "Sofa", sofa2: "Two-seat sofa", armchair: "Armchair", coffee_table: "Coffee table", tv_unit: "Television", dining4: "Dining table", dining6: "Dining table", dining_chair: "Dining chair", shoe_rack: "Shoe rack", pooja: "Pooja shelf", kitchen_counter: "Kitchen counter", kitchen_corner: "Kitchen counter", kitchen_sink: "Kitchen sink", kitchen_hob: "Gas hob", fridge: "Fridge", washing_machine: "Washing machine", gas_cylinder: "Gas cylinder", wc_western: "Toilet", wc_indian: "Indian toilet", washbasin: "Washbasin", plant: "Plant" };
  function drop(R, k) {
    var S = R.fd && R.fd[k]; if (!S) return; delete R.fd[k]; S.units.forEach(bare); S.units.forEach(function (u) { (u.m || []).forEach(function (m) { m.geometry.dispose(); }); }); if (S.sign) S.sign.geometry.dispose(); if (S.G && S.G.parent) S.G.parent.remove(S.G);
    if (R.walls && S.walls.length) R.walls = R.walls.filter(function (w) { return S.walls.indexOf(w) < 0; }); if (R.objs && S.objs.length) R.objs = R.objs.filter(function (o) { return S.objs.indexOf(o) < 0; });
  }
  function bare(u) { if (u.fit) { u.fit.userData.dispose(); if (u.fit.parent) u.fit.parent.remove(u.fit); u.fit = null; } }
  function far(u, x, z) { return Math.hypot(Math.max(0, u.b[0] - x, x - u.b[2]), Math.max(0, u.b[1] - z, z - u.b[3])); }
  function build(R, S, u) {
    var y = R.base + S.k * R.fh, b = shell(S.P, u.id, y, R, S.k); u.on = true; u.m = []; [[b.room, mats.room], [b.shade, mats.shade]].forEach(function (q) { if (!q[0].i.length) return; var m = new THREE.Mesh(geo(q[0], S.ox, S.oz), q[1]); m.userData.noEdit = true; if (q[1] === mats.shade) m.renderOrder = 1; S.G.add(m); u.m.push(m); });
  }
  function furnish(R, S, u) {
    var y = R.base + S.k * R.fh, L = []; var hx = st.player.x, hz = st.player.z; u.at = [hx, hz]; S.P.items.forEach(function (it) { var front = it.name === "door_main" || it.name === "doormat"; if ((front ? S.P.lob : it.flat) !== u.id || it.hide || front && !u.id && Math.hypot(it.x - hx, it.z - hz) > 17) return; L.push({ name: it.name, x: it.x, y: y + (it.y || 0) + (it.dy || 0) + (/rug|doormat/.test(it.name) ? 0.016 : it.y ? 0 : 0.008), z: it.z, ry: it.ry, variant: it.variant, w: it.w, s: it.s }); });
    u.fit = LVS.Fittings.place(L, S.ox, S.oz, { later: true }); S.G.add(u.fit);
  }
  // one step for a building you're near; the most pressing thing first
  function step(R, x, y, z, inside, fast) {
    if (!R.group || !is(R)) return false; var D = R.fd || (R.fd = {}), h = (y - R.base + 0.35) / R.fh, kp = Math.max(0, Math.min(R.fl - 1, Math.floor(h))), want = [kp], k, i, on = false; if (inside && R.shaft && R.shaft.F) { var q = R.shaft.F.inv(x, z); on = Math.abs(q[0]) < R.shaft.w / 2 && q[1] > -0.4 && q[1] < R.shaft.l; } if (on && h - Math.floor(h) > 0.2 && kp + 1 < R.fl) want.push(kp + 1); if (R.lift && R.lift.to !== undefined && inside && R.lift.at === -1) { want = [R.lift.to]; if (D[kp]) want.push(kp); } if (y > R.top + 1.5 && !on) want = [];
    want = want.filter(function (e) { return at(R, e); }); want.forEach(function (e) { load(R, e); }); for (k in D) if (want.indexOf(+k) < 0 && (Math.abs(+k - kp) > 1 || !on && +k !== kp)) drop(R, +k);
    for (i = 0; i < want.length; i++) {
      var S = D[want[i]]; if (!S || !S.ready || !S.G) continue; var L = S.units.map(function (u) { return [far(u, x, z) + (u.id ? 0.3 : 0), u]; }).sort(function (a, b) { return a[0] - b[0]; }), n = 0, did = false, hm = want[i] === kp ? home(R, x, y, z) : null, here = hm && hm.flat ? hm.flat.id : 0;
      for (var j = 0; j < L.length; j++) { var d = L[j][0], u = L[j][1]; if (!u.on && d < 24) { build(R, S, u); if (!fast) return true; did = true; } if (!LVS.Fittings) continue; var need = u.id ? here ? u.id === here : n < 1 && d < 4.5 : d < 20; if (u.id && need) n++; if (u.fit && !u.id && Math.hypot(u.at[0] - x, u.at[1] - z) > 6) { var old = u.fit; u.fit = null; furnish(R, S, u); setTimeout(function () { old.userData.dispose(); if (old.parent) old.parent.remove(old); }, 500); if (!fast) return true; } if (need && !u.fit) { furnish(R, S, u); if (!fast) return true; did = true; } else if (u.fit && !need && (d > 6 || here)) bare(u); }
      if (did) return true;
    } return false;
  }
  // the home you're in: "Flat 203 · 2 BHK"
  function home(R, x, y, z) {
    var k = Math.floor((y - R.base + 0.35) / R.fh), S = R.fd && R.fd[k]; if (!S || !S.P || !S.P.flats.length) return null; var g = S.P.grid, a = x - g.x0, b = z - g.z0, C = Math.cos(g.th), s = Math.sin(g.th), i = Math.floor((a * C + b * s - g.u0) * 4), j = Math.floor((b * C - a * s - g.v0) * 4), r = i < 0 || j < 0 || i >= g.nx || j >= g.ny ? null : S.P.rooms[g.lab[j * g.nx + i]]; if (!r) return null; var f = S.P.flats.filter(function (q) { return q.id === r.flat; })[0]; return { room: r.type, flat: f || null, text: f ? (f.home ? "House" + (R.name ? " · " + R.name : "") : "Flat " + f.no + " · " + f.name) : "" };
  }
  function update(dt, live, recs) {
    if (!mats) return; tick -= dt; var p = st.player, i; if (p.inVehicle) return; light(); for (i = 0; i < live.length; i++) if (step(live[i], p.x, p.y, p.z, LVS.Interiors.has(live[i].rings[0], p.x, p.z), false)) break;
    if (tick > 0) return; tick = 0.4; ahead(recs, p.x, p.z); var W = LVS.Interiors.where(), h = W && is(W) ? home(W, p.x, p.y, p.z) : null, t = h && h.flat ? h.text + (W.name && !h.flat.home ? " · " + W.name : "") : ""; hood = h; if (t !== said) { said = t; if (t && !h.flat.home && window.showToast) window.showToast("🏠 " + t, 2200); }
  }
  function opened(R) { if (!is(R)) return; R.seed0 = LVS.Flats.seedOf(R.id || "home"); R.fd = {}; }
  function closed(R) { if (R.fd) { Object.keys(R.fd).forEach(function (k) { drop(R, +k); }); R.fd = null; } }
  return { init: function (s) { st = s; setup(); light(); if (LVS.Fittings) setTimeout(function () { LVS.Fittings.ready(); }, 9000); }, is: is, at: at, update: update, opened: opened, closed: closed, step: step, home: home, now: function () { return hood; }, plans: plans, _shell: shell };
})();
