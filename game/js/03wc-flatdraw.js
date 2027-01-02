/* =========================================================================
   LVS.FlatDraw — 🛋 the flats inside the residential buildings, to look at
   js/03wa-flats.js says where the rooms, doors and furniture of a storey go;
   this builds them round you and takes them down again (js/03w-interiors.js
   calls it for every building you are near):
   - painted walls with skirting, tiled bathrooms and kitchens, floors and
     ceilings, windows with a frame, a grille and a sill. Through them you see the city
     itself; where a front has no glass of its own, a street painted for the storey;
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
  var st = null, mats = null, H = 3.04, UP = 0.012, U = { uDay: { value: null }, uLamp: { value: null }, uSky: { value: null }, uHor: { value: null }, uNight: { value: 0 }, uTown: { value: null }, uTown2: { value: null }, uTownK: { value: 0 } }, hood = null, tick = 0, said = "";
  // kinds of surface, for the shader
  var PAINT = 0, VITRI = 1, TERR = 2, WOOD = 3, WALLT = 4, BATHF = 5, TRIM = 6, VIEW = 7, GLOW = 8, CEIL = 9, FROST = 10;
  function is(R) { return !!(LVS.Flats && LVS.FlatPlanner && R.kind === 0 && !R.use && !LVS.Flats.other(R.name) && !R.temple && !R.ringAt && !R.solve && !R.ground && !R.bare && R.fl); }
  function at(R, k) { return is(R) && !(R.shop && k === 0); }

  /* ---------------- how it looks ---------------- */
  function setup() {
    if (mats) return; U.uDay.value = new THREE.Color(1, 1, 1); U.uTown.value = new THREE.Color(); U.uTown2.value = new THREE.Color(); U.uLamp.value = new THREE.Color(1, 0.86, 0.68); U.uSky.value = new THREE.Color(0.6, 0.75, 0.95); U.uHor.value = new THREE.Color(0.85, 0.88, 0.9);
    var room = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); room.name = "flat-room"; var tex = LVS.Surface.tex();
    room.onBeforeCompile = function (s) {
      Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; }); s.uniforms.sTex = { value: tex };
      s.vertexShader = "attribute vec3 aL; attribute vec3 aC; attribute vec2 aU; attribute float aM; varying vec3 vL; varying vec3 vC; varying vec2 vU; varying vec3 vP; varying vec3 vN; flat varying float vM;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vL = aL; vC = aC; vU = aU; vM = aM; vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal;");
      s.fragmentShader = "uniform highp sampler2DArray sTex; uniform vec3 uDay; uniform vec3 uLamp; uniform vec3 uSky; uniform vec3 uHor; uniform float uNight; uniform vec3 uTown; uniform vec3 uTown2; uniform float uTownK; varying vec3 vL; varying vec3 vC; varying vec2 vU; varying vec3 vP; varying vec3 vN; flat varying float vM;\n" +
        "float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n" +
        "vec3 ph(float l, vec2 u) { return texture(sTex, vec3(u, l)).rgb * 2.0; }\n" +
        "float grout(vec2 u, vec2 z, float w) { vec2 g = (0.5 - abs(fract(u / z) - 0.5)) * z, f = fwidth(u) + 1e-5; vec2 q = smoothstep(vec2(w) - f, vec2(w) + f, g); return mix(min(q.x, q.y), 1.0, clamp((max(f.x, f.y) - 0.02) * 16.0, 0.0, 0.85)); }\n" +
        // the city from the window: sky, haze, two rows of houses, the ground
        "vec3 view(vec3 d, float up) { d = normalize(d); float a = atan(d.z, d.x), e = d.y + 0.05 * up; vec3 c = mix(uHor, uSky, smoothstep(0.0, 0.5, e)); vec2 cl = vec2(a * 2.2, e * 5.0); float cn = texture(sTex, vec3(cl * 0.21, 6.0)).r; c = mix(c, uHor * 1.04, smoothstep(0.42, 0.62, cn) * 0.5); for (int i = 0; i < 3; i++) { float f = float(i), n = 11.0 - 3.6 * f, x = (a + f * 1.7) * n, q = floor(x), r = h21(vec2(q, f + 3.0)), w1 = 0.62 + 0.38 * h21(vec2(q, f + 11.0)), h = 0.02 + (0.05 + 0.11 * f) * r * r + 0.03 * f * r; float in1 = step(fract(x), w1), m = in1 * (1.0 - smoothstep(h - 0.002, h + 0.002, e)); vec3 b = mix(mix(vec3(0.50, 0.41, 0.33), vec3(0.58, 0.55, 0.50), h21(vec2(q, f))), vec3(0.42, 0.50, 0.52), step(0.78, h21(vec2(q + 5.0, f)))) * (0.8 + 0.4 * h21(vec2(q + 7.0, f))) * uHor; b *= 0.72 + 0.28 * step(fract(x), w1 * 0.66); vec2 cell = vec2(fract(x) / w1 * (3.0 + floor(4.0 * r)), (h - e) * (34.0 - 9.0 * f)); vec2 g = fract(cell); float win = step(0.25, g.x) * step(g.x, 0.75) * step(0.3, g.y) * step(g.y, 0.78); float lt = step(0.6, h21(floor(cell) + q)); b = mix(b * (1.0 - 0.5 * win), b * 0.8 + vec3(1.0, 0.72, 0.36) * win * lt, uNight); b *= 1.0 - 0.18 * step(0.9, g.y); c = mix(c, mix(b, uHor, 0.66 - 0.25 * f), m); } float tr = 0.012 + 0.03 * texture(sTex, vec3(a * 1.3, 0.3, 8.0)).r + 0.012 * sin(a * 31.0) * sin(a * 17.0); c = mix(c, mix(vec3(0.10, 0.17, 0.07), vec3(0.21, 0.29, 0.13), smoothstep(0.32, 0.62, texture(sTex, vec3(a * 2.6, e * 2.6, 8.0)).r + 0.25 * texture(sTex, vec3(a * 9.0, e * 9.0, 1.0)).r)) * uHor, 1.0 - smoothstep(tr - 0.006, tr + 0.006, e)); float gr = 1.0 - smoothstep(-0.16, -0.08, d.y); c = mix(c, vec3(0.36, 0.33, 0.29) * uHor, gr); return c; }\n" +
        // the other side of the street, ten metres off, and the street below, seen from this height (o: from the window, n: out, hg: over the ground)
        "vec3 road(vec3 d, vec3 n, vec3 o, float hg) { vec3 c = view(d, 1.0); float dn = dot(d, n); if (dn < 0.02) return c; vec3 tn = vec3(-n.z, 0.0, n.x); float t = 11.0 / dn, y = hg + d.y * t, x = dot(o + d * t, tn); float q = floor(x / 7.0), fx = fract(x / 7.0) * 7.0, r = h21(vec2(q, floor(dot(o, n) * 0.2) + 2.0)), hh = 3.3 * (1.0 + floor(r * 3.2)) + 0.7, fog = 0.06; vec3 b;\n" +
        " if (y > 0.0 && y < hh && fx < 6.75) { float st = floor(y / 3.3), sy = fract(y / 3.3) * 3.3; b = r > 0.75 ? vec3(0.60, 0.50, 0.36) : r > 0.5 ? vec3(0.52, 0.56, 0.52) : r > 0.25 ? vec3(0.66, 0.62, 0.54) : vec3(0.56, 0.40, 0.33); if (uTownK > 0.0) b = mix(b, mix(uTown, uTown2, step(0.62, fract(r * 5.7))) * (0.86 + 0.3 * fract(r * 13.0)), uTownK); b *= 0.82 + 0.36 * texture(sTex, vec3(x * 0.13, y * 0.13, 6.0)).r; b *= 1.0 - 0.3 * smoothstep(1.4, 0.0, y); float wx = abs(fract(fx / 2.25) * 2.25 - 1.12), id = h21(vec2(q * 7.0 + floor(fx / 2.25), st)); if (y > hh - 0.7) b *= 0.86 + 0.2 * step(0.12, abs(y - hh + 0.35)); else if (st < 0.5) { float dr = step(wx, 0.95) * step(sy, 2.5); vec3 sh = id > 0.6 ? vec3(0.20, 0.26, 0.30) : id > 0.3 ? vec3(0.30, 0.20, 0.13) : vec3(0.42, 0.42, 0.40); if (uTownK > 0.0 && id > 0.38) { vec2 gq = vec2(floor(x * 5.1), floor(sy * 3.4)); float gr = h21(gq + q); vec3 gc = gr > 0.75 ? vec3(0.55, 0.16, 0.12) : gr > 0.5 ? vec3(0.62, 0.45, 0.12) : gr > 0.25 ? vec3(0.14, 0.33, 0.28) : vec3(0.50, 0.44, 0.38); sh = mix(vec3(0.07, 0.055, 0.045), gc * (0.10 + 0.16 * fract(gr * 9.0)), step(0.2, fract(x * 5.1)) * step(fract(sy * 3.4), 0.25 + 0.6 * fract(gr * 31.0)) * step(sy, 2.0)) + vec3(0.5, 0.34, 0.16) * uNight; b = mix(b, sh, dr); } else b = mix(b, (uTownK > 0.0 ? mix(sh, uTown2 * 0.45, 0.5) : sh) * (0.7 + 0.5 * step(0.5, fract(sy * 7.0))), dr); b *= 1.0 - 0.45 * step(2.5, sy) * step(sy, 2.75); } else { float fr = step(wx, 0.62) * step(0.85, sy) * step(sy, 2.35), gl = step(wx, 0.53) * step(0.95, sy) * step(sy, 2.25) * step(0.04, abs(wx)); b = mix(b, vec3(0.30, 0.22, 0.16), fr); b = mix(b, id > 0.7 ? vec3(0.34, 0.30, 0.22) : vec3(0.10, 0.13, 0.16) + 0.12 * uHor, gl); b = mix(b, vec3(1.9, 1.35, 0.7), gl * uNight * step(0.45, id)); b *= 1.0 - 0.4 * step(2.42, sy) * step(sy, 2.55) * step(wx, 0.8); } b *= 1.0 - 0.25 * step(3.18, sy); c = mix(b * (uHor * 0.92 + 0.02 + vec3(0.16, 0.12, 0.07) * uNight * (0.5 + smoothstep(6.0, 0.0, y))), uHor, fog); }\n" +
        " else if (y <= 0.0 && d.y < -0.001) { t = -hg / d.y; float z = dn * t; vec3 p = o + d * t; float g = texture(sTex, vec3(p.xz * 0.35, 1.0)).r; b = z < 1.6 || z > 9.0 ? vec3(0.42, 0.39, 0.35) : vec3(0.17, 0.165, 0.16); b *= 0.7 + 0.6 * g; if (abs(z - 5.3) < 0.07) b = mix(b, vec3(0.55), step(0.5, fract(dot(p, tn) / 4.0))); if (abs(z - 1.6) < 0.09 || abs(z - 9.0) < 0.09) b *= 1.5; c = b * (uHor + vec3(0.26, 0.18, 0.09) * uNight); } return c; }\n" +
        s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n { float m = floor(vM + 0.5); vec3 c = vC, V = normalize(cameraPosition - vP); float nv = abs(dot(normalize(vN), V)), sh = 0.0; vec3 L = (vec3(0.07) + vL.x * uDay + vL.y * uLamp) * vL.z;\n" +
          "if (m < 0.5) { c *= mix(vec3(1.0), ph(6.0, vU * 0.6), 0.45); }\n" +
          "else if (m < 1.5) { vec2 q = floor(vU / 0.6); float g = grout(vU, vec2(0.6), 0.0016); c *= mix(vec3(1.0), ph(2.0, vU * 0.42 + h21(q) * 7.0), 0.55) * (0.965 + 0.07 * h21(q)); c = mix(c * 0.62, c, g); sh = 0.42; }\n" +
          "else if (m < 2.5) { vec3 t = ph(8.0, vU * 2.6); vec2 q = floor(vU / 0.3); float g = grout(vU, vec2(1.2), 0.002); vec2 p = vU * 38.0, k = floor(p); float sp = h21(k), an = sp * 40.0; vec2 e = fract(p) - 0.5 - (vec2(h21(k + 3.0), h21(k + 9.0)) - 0.5) * 0.4; e = vec2(e.x * cos(an) - e.y * sin(an), e.x * sin(an) + e.y * cos(an)) * vec2(1.0, 1.0 + sp); float fd = clamp(1.0 - length(fwidth(vU)) * 30.0, 0.0, 1.0), z = 0.14 + 0.2 * h21(k + 5.0), ch = 1.0 - smoothstep(z - 0.07, z + 0.03, length(e)); vec3 cc = sp > 0.72 ? vec3(0.55, 0.50, 0.46) : sp > 0.5 ? vec3(1.12) : sp > 0.34 ? vec3(0.86, 0.72, 0.60) : vec3(0.92); c *= mix(vec3(1.0), t, 0.3) * mix(vec3(0.955), mix(vec3(1.0), cc, ch), fd); c = mix(c * 0.7, c, g); sh = 0.3; }\n" +
          "else if (m < 3.5) { float r = floor(vU.y / 0.14); vec2 q = vec2(floor((vU.x + h21(vec2(r, 1.0)) * 1.8) / 1.8), r); float g = grout(vec2(vU.x + h21(vec2(r, 1.0)) * 1.8, vU.y), vec2(1.8, 0.14), 0.0012); c *= ph(0.0, vec2(vU.y, vU.x) * 0.8 + h21(q) * 5.0) * (0.85 + 0.3 * h21(q)); c = mix(c * 0.5, c, g); sh = 0.2; }\n" +
          "else if (m < 4.5) { vec2 z = vec2(0.3, 0.45), q = floor(vU / z); float g = grout(vU, z, 0.0018); float band = step(2.5, q.y) * step(q.y, 3.5); c = mix(c, c * vec3(0.72, 0.80, 0.84), band); c *= mix(vec3(1.0), ph(2.0, vU * 0.7 + h21(q) * 9.0), 0.4) * (0.97 + 0.05 * h21(q)); c = mix(c * 0.72, c, g); sh = 0.34; }\n" +
          "else if (m < 5.5) { vec2 q = floor(vU / 0.3); float g = grout(vU, vec2(0.3), 0.003); c *= mix(vec3(1.0), ph(1.0, vU * 0.9 + h21(q) * 3.0), 0.5) * (0.95 + 0.09 * h21(q)); c = mix(c * 0.6, c, g); sh = 0.2; }\n" +
          "else if (m < 6.5) { sh = 0.12; }\n" +
          "else if (m < 7.5) { float n = 1.0 - nv; c = road(-V, -normalize(vN), vP, vP.y - vC.r) * vec3(0.88, 0.95, 0.93) * (1.0 - 0.45 * n * n) * (1.0 - 0.25 * uNight) + uLamp * (0.012 + 0.16 * n * n * n) * vec3(0.95, 0.97, 1.0); L = vec3(1.0); }\n" +
          "else if (m < 8.5) { L = vec3(1.0); c = vC * (0.80 + 0.45 * uNight); }\n" +
          "else if (m < 9.5) { c *= mix(vec3(1.0), ph(6.0, vU * 0.5), 0.2); }\n" +
          "else { float s = fract(vU.y / 0.09); c = mix(uHor * 0.55, uHor, smoothstep(0.0, 0.8, s)) * vec3(0.92, 0.98, 1.0) * mix(1.0, 0.75 + 0.5 * texture(sTex, vec3(vU * 0.5, 6.0)).r, vC.g) * (0.35 + 0.65 * vC.r) + uLamp * uNight * 0.12; L = vec3(1.0); }\n" +
          "vec3 o = c * L; if (sh > 0.0) { float f = pow(1.0 - nv, 4.0); o = mix(o, (vL.x * uDay * 1.25 + vL.y * uLamp * 0.8) * vL.z, sh * f + sh * 0.05); } diffuseColor.rgb = o; }");
    };
    room.customProgramCacheKey = function () { return "flat-room"; };
    var shade = new THREE.MeshBasicMaterial({ color: 0x120c08, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); shade.name = "flat-shade";
    var cv = document.createElement("canvas"); cv.width = 512; cv.height = 64; var g = cv.getContext("2d"); g.fillStyle = "#3b2a1c"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#f3d98b"; g.font = "700 46px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; CH.split("").forEach(function (c, i) { g.fillText(c, (i + 0.5) * 32, 34); }); var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    mats = { room: room, shade: shade, sign: new THREE.MeshBasicMaterial({ map: t, vertexColors: true }) };
  }
  var CH = "0123456789GBHK ";
  // the houses over the way in a real city are painted in its colours, their shops open: [most, some, how much]
  var TOWN = { jaipur: [0xa85c48, 0xb8765a, 0.92], varanasi: [0xa88850, 0x7f9488, 0.8], amritsar: [0x92523e, 0xb8a67e, 0.85], mumbai: [0x9c8a6c, 0x8c6448, 0.5] }, townOf = "";
  function town() { var k = LVS.Bharat && LVS.Bharat.current ? LVS.Bharat.current() || "" : "", t; if (k === townOf) return; townOf = k; t = TOWN[k]; U.uTownK.value = t ? t[2] : 0; if (t) { U.uTown.value = new THREE.Color(t[0]); U.uTown2.value = new THREE.Color(t[1]); } }
  function light() {                              // the hour and the weather
    var C = LVS.Climate, n = C ? C.night() : 0, d = 1 - n, cl = C && C.cloud ? C.cloud() : 0; if (!(cl >= 0)) cl = 0; U.uNight.value = n; town(); U.uDay.value.setRGB(1.02, 0.99, 0.94).multiplyScalar(0.03 + (0.84 - 0.25 * cl) * d); U.uLamp.value.setRGB(1, 0.84, 0.62).multiplyScalar(0.42 + 1.12 * n);
    U.uSky.value.setRGB(0.02 + 0.40 * d, 0.03 + 0.60 * d, 0.08 + 0.84 * d); U.uHor.value.setRGB(0.05 + 0.86 * d, 0.05 + 0.86 * d, 0.09 + 0.82 * d); if (cl > 0) { U.uSky.value.lerp(new THREE.Color(0.62 * d, 0.66 * d, 0.7 * d), cl * 0.8); }
  }

  // the same panes for the windows of shops, schools and workshops (js/03w-interiors.js), all of a building in one drawing. Q: { a: [x, z], b: [x, z], y0, y1, n: [nx, nz] into the room, g: the ground's height }
  function panes(Q, ox, oz) {
    var b = Buf(); Q.forEach(function (q) { var i = b.m.length; [[q.a, q.y0, 0], [q.b, q.y0, 1], [q.b, q.y1, 1], [q.a, q.y1, 0]].forEach(function (c) { b.p.push(c[0][0], c[1], c[0][1]); b.n.push(q.n[0], 0, q.n[1]); b.c.push(q.g, 0, 0); b.l.push(1, 1, 1); b.u.push(c[2], c[1]); b.m.push(VIEW); }); b.i.push(i, i + 1, i + 2, i, i + 2, i + 3); });
    var m = new THREE.Mesh(geo(b, ox, oz), mats.room); m.name = "window-glass"; m.userData.noEdit = true; return m;
  }

  /* ---------------- the shell of one home (or of the lobby) ---------------- */
  function Buf() { return { p: [], n: [], c: [], l: [], u: [], m: [], i: [] }; }
  function geo(b, ox, oz) {
    var g = new THREE.BufferGeometry(), i, P = new Float32Array(b.p); for (i = 0; i < P.length; i += 3) { P[i] = b.p[i] - ox; P[i + 2] = b.p[i + 2] - oz; } g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); if (b.l.length) { g.setAttribute("aC", new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute("aL", new THREE.Float32BufferAttribute(b.l, 3)); g.setAttribute("aU", new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute("aM", new THREE.Float32BufferAttribute(b.m, 1)); } else { g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, b.c.length / (b.p.length / 3))); if (b.u.length) g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2)); } g.setIndex(b.i); return g;
  }
  var tmp = null; function col(h) { tmp = tmp || new THREE.Color(); tmp.setHex(h); return [tmp.r, tmp.g, tmp.b]; }
  // what falls on a point: from the room's windows, and from its lights
  function lit(I, x, y, z, nx, ny, nz) {
    var a = I.amb, b = 0.3, i, w, dx, dy, dz, d2, d, c; for (i = 0; i < I.win.length; i++) { w = I.win[i]; dx = w.x - x; dy = w.y - y; dz = w.z - z; d2 = dx * dx + dy * dy + dz * dz; d = Math.sqrt(d2) + 1e-4; c = Math.max(0, -(dx * w.nx + dz * w.nz) / d); a += w.A * (0.25 + 0.75 * c) * Math.max(0.12, (dx * nx + dy * ny + dz * nz) / d) / (d2 + 1.1) * 0.75; }
    for (i = 0; i < I.lamps.length; i++) { w = I.lamps[i]; dx = w[0] - x; dy = H - 0.25 - y; dz = w[1] - z; d2 = dx * dx + dy * dy + dz * dz; if (d2 > 60) continue; d = Math.sqrt(d2) + 1e-4; b += Math.max(0.16, (dx * nx + dy * ny + dz * nz) / d) * 3.1 / (d2 + 2.4); } return [Math.min(1.15, a), Math.min(1.25, b)];
  }
  var FLOORS = { hall: [0xe9e2d4, 0xefe9df, 0xdcd3c4, 0xe6dcc8], wood: [0xb98d62, 0xa87b52], bath: [0xc9c5bb, 0xb7bdbf, 0xcfc4b2], kitchen: [0xe3dccd, 0xd9d4c8], lobby: [0xcfc6b4, 0xc7bfb0] };
  function shell(P, F, y0, R, k) {
    var b = Buf(), s = Buf(), rooms = {}, gr = P.grid, seed = R.seed0 || 1, C = Math.cos(gr.th), S = Math.sin(gr.th), base = y0;
    function v(x, y, z, n, c, L, u, w, m) { b.p.push(x, y, z); b.n.push(n[0], n[1], n[2]); b.c.push(c[0], c[1], c[2]); b.l.push(L[0], L[1], L[2]); b.u.push(u, w); b.m.push(m); return b.m.length - 1; }
    function qi(a, c, d, e) { b.i.push(a, c, d, a, d, e); }
    function sv(x, y, z, a) { s.p.push(x, y, z); s.n.push(0, 1, 0); s.c.push(1, 1, 1, a); return s.p.length / 3 - 1; }
    P.rooms.forEach(function (r) { if (r.flat !== F) return; var I = rooms[r.id] = { r: r, win: [], lamps: r.lights || [], amb: 0.05, c: col(r.tint) }; P.windows.forEach(function (w) { if (w.room === r.id) I.win.push({ x: w.x, z: w.z, y: (w.y0 + w.y1) / 2, nx: w.nx, nz: w.nz, A: w.w * (w.y1 - w.y0) * (w.shut ? 0.18 : w.well ? 0.45 : 1) }); }); var A = 0; I.win.forEach(function (w) { A += w.A; }); I.amb += Math.min(0.42, A / Math.max(6, r.area) * 1.5); });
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
      var grid = ys.map(function (y) { return xs.map(function (x) { if (x === 0 && !e0) x = -0.004; else if (x === f.l && !e1) x += 0.004; var X = f.a[0] + t[0] * x, Z = f.a[1] + t[1] * x, o = lit(I, X, y, Z, n[0], 0, n[2]), ao = (1 - 0.4 * Math.exp(-y / 0.14)) * (1 - 0.36 * Math.exp(-(H - y) / 0.3)); if (e0) ao *= 1 - 0.42 * Math.exp(-x / 0.26); if (e1) ao *= 1 - 0.42 * Math.exp(-(f.l - x) / 0.26); return [X, Z, o[0], o[1], ao]; }); });
      for (j = 0; j < ys.length - 1; j++) for (i = 0; i < xs.length - 1; i++) {
        var xm = (xs[i] + xs[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2; if (f.wins.some(function (w) { return Math.abs(xm - w.s) < w.w / 2 && ym > w.y0 && ym < w.y1; })) continue;
        var tile = r.type === "bath" && ym < 2.1 || r.type === "kitchen" && ym > 0.84 && ym < 1.5, m = tile ? WALLT : PAINT, cc = tile ? BT[(seed + F) % BT.length] : r.type === "bath" ? [0.9, 0.9, 0.88] : r.type === "lobby" && ym < 1.14 ? ym > 1.06 ? [0.24, 0.16, 0.12] : DADO[seed % DADO.length] : c, q = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(function (e) { var g = grid[e[0]][e[1]]; return v(g[0], base + ys[e[0]], g[1], n, cc, [g[2], g[3], g[4]], xs[e[1]], ys[e[0]], m); }); qi(q[0], q[1], q[2], q[3]);
      }
      if (!f.y0 && r.type !== "bath" && f.l > 0.05) bar(f, 0, f.l, 0.013, 0.1, 0, 0.012, r.type === "lobby" ? [0.33, 0.25, 0.21] : (seed + F) % 2 ? [0.5, 0.42, 0.34] : [0.78, 0.74, 0.68], I);
      if (!f.y0) { var A = function (x, d) { return [f.a[0] + t[0] * x + n[0] * d, f.a[1] + t[1] * x + n[2] * d]; }; [[0, 0.36, 0.34], [H - 0.02, 0.3, 0.2]].forEach(function (z) { var a = A(0, 0), d = A(f.l, 0), e = A(f.l, z[1]), g = A(0, z[1]), yy = base + (z[0] || 0.016), o = sv(a[0], yy, a[1], z[2]); sv(d[0], yy, d[1], z[2]); sv(e[0], yy, e[1], 0); sv(g[0], yy, g[1], 0); s.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }); }
      f.wins.forEach(function (w) {               // a window: the pane set back, frame, sash bar, grille and sill
        var s0 = w.s - w.w / 2, s1 = w.s + w.w / 2, fr = (seed + F) % 3 ? [0.42, 0.27, 0.16] : [0.86, 0.86, 0.84], dp = -0.045, A = function (x, d) { return [f.a[0] + t[0] * x + n[0] * d, f.a[1] + t[1] * x + n[2] * d]; }, p = [A(s0, dp), A(s1, dp)], up = [R.base - (R.fl > 6 ? 0.4 : 0.15), 0, 0], thru = !!R.glazed, m = w.shut || w.well || r.type === "bath" ? FROST : VIEW, tone = w.shut ? [0.25, 0, 0] : m === FROST ? [w.well ? 0.6 : 1, w.well ? 1 : 0, 0] : up; if (m !== VIEW || !thru) qi(v(p[0][0], base + w.y0, p[0][1], n, tone, [1, 1, 1], 0, w.y0, m), v(p[1][0], base + w.y0, p[1][1], n, tone, [1, 1, 1], 1, w.y0, m), v(p[1][0], base + w.y1, p[1][1], n, tone, [1, 1, 1], 1, w.y1, m), v(p[0][0], base + w.y1, p[0][1], n, tone, [1, 1, 1], 0, w.y1, m));
        bar(f, s0 - 0.05, s0 + 0.03, w.y0 - 0.05, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s1 - 0.03, s1 + 0.05, w.y0 - 0.05, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s0, s1, w.y1 - 0.03, w.y1 + 0.05, dp, 0.022, fr, I); bar(f, s0, s1, w.y0 - 0.05, w.y0 + 0.03, dp, 0.022, fr, I); if (m === FROST && !w.well) return;
        if (w.w > 0.8) bar(f, w.s - 0.022, w.s + 0.022, w.y0, w.y1, dp, 0.008, fr, I); for (var g = 1; g < 7; g++) bar(f, s0, s1, w.y0 + (w.y1 - w.y0) * g / 7 - 0.006, w.y0 + (w.y1 - w.y0) * g / 7 + 0.006, dp + 0.012, dp + 0.022, [0.14, 0.14, 0.15], I);
        if (r.type !== "kitchen") bar(f, s0 - 0.1, s1 + 0.1, w.y0 - 0.075, w.y0 - 0.04, 0, 0.11, [0.55, 0.53, 0.5], I);
      });
    });
    // floors and ceilings, a square metre at a time where they're whole; at the edges, clipped to the building
    var done = new Uint8Array(gr.nx * gr.ny), W = gr.nx, c0, i, j;
    function flat(I, pts, type, cc) {             // pts in the plan's own metres, any convex shape
      var fl = [], ce = []; pts.forEach(function (q) { var g = world(q[0], q[1]), a = lit(I, g[0], 0, g[1], 0, 1, 0), e = lit(I, g[0], H, g[1], 0, -1, 0); fl.push(v(g[0], base + UP, g[1], [0, 1, 0], cc, [a[0] * 1.05, a[1], 0.97], q[0], q[1], type)); ce.push(v(g[0], base + H - UP, g[1], [0, -1, 0], [0.93, 0.92, 0.89], [e[0] * 0.9 + I.amb * 0.5, e[1] * 0.95 + 0.2, 1], q[0], q[1], CEIL)); });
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
      var x = L[0][0] + 0.125, y = L[0][1] + 0.125; gr.E.forEach(function (e) { if (Math.min(e[0], e[2]) > x + 0.13 || Math.max(e[0], e[2]) < x - 0.13 || Math.min(e[1], e[3]) > y + 0.13 || Math.max(e[1], e[3]) < y - 0.13) return; var l = Math.hypot(e[2] - e[0], e[3] - e[1]), nx = -(e[3] - e[1]) / l, ny = (e[2] - e[0]) / l; if (Math.abs((x - e[0]) * nx + (y - e[1]) * ny) > 0.18) return; if (e[4] === undefined || e[5]) return; L = half(L, e[0] + nx * 0.03, e[1] + ny * 0.03, nx, ny); });
      gr.core.forEach(function (r) { var dx = x - r[0], dy = y - r[1], a = -r[3] * dx + r[2] * dy, d = r[2] * dx + r[3] * dy, h = r[4] / 2; if (Math.abs(a) > h + 0.2 || d < -0.2 || d > r[5] + 0.2) return; var S4 = [[-d, -r[2], -r[3], 0, 0], [d - r[5], r[2], r[3], 0, r[5]], [a - h, -r[3], r[2], h, 0], [-a - h, r[3], -r[2], -h, 0]].sort(function (p, q) { return q[0] - p[0]; })[0]; L = half(L, r[0] - r[3] * S4[3] + r[2] * S4[4], r[1] + r[2] * S4[3] + r[3] * S4[4], S4[1], S4[2]); }); return L;
    }
    // in the lobby: the electricity meters, the notice board, the steel frame round the lift
    if (!F && rooms[Object.keys(rooms)[0]]) {
      var IL = rooms[Object.keys(rooms)[0]], on = function (x, z, nx, nz) { return { a: [x, z], n: [nx, nz], t: [nz, -nx] }; };
      P.items.forEach(function (it) {
        if (it.flat || it.hide || it.name !== "meters" && it.name !== "notice") return; var f = on(it.x, it.z, Math.sin(it.ry), Math.cos(it.ry)), i, x, y, I2 = near(IL, it.x, it.z);
        if (it.name === "notice") { bar(f, -0.45, 0.45, 1.15, 1.85, 0.004, 0.03, [0.34, 0.22, 0.13], I2); bar(f, -0.41, 0.41, 1.19, 1.81, 0.028, 0.034, [0.16, 0.34, 0.24], I2); [[-0.33, 1.5, 0.2, 0.26, 0], [-0.08, 1.45, 0.2, 0.3, 1], [0.17, 1.52, 0.17, 0.22, 2], [-0.3, 1.24, 0.24, 0.17, 1], [0.05, 1.23, 0.28, 0.18, 0]].forEach(function (q) { bar(f, q[0], q[0] + q[2], q[1], q[1] + q[3], 0.032, 0.037, [[0.92, 0.9, 0.82], [0.9, 0.82, 0.5], [0.72, 0.84, 0.9]][q[4]], I2); for (i = 1; i < 5; i++) bar(f, q[0] + 0.02, q[0] + q[2] - (i % 3 ? 0.03 : 0.08), q[1] + q[3] * i / 5.5, q[1] + q[3] * i / 5.5 + 0.008, 0.036, 0.0385, [0.3, 0.3, 0.34], I2); }); return; }
        bar(f, -0.55, 0.55, 1.12, 2.16, 0.004, 0.02, [0.36, 0.25, 0.16], I2); var n = Math.min(10, Math.max(4, P.flats.length + 1)), per = 5; for (i = 0; i < n; i++) { x = -0.42 + (i % per) * 0.21; y = 1.68 - Math.floor(i / per) * 0.46; bar(f, x - 0.075, x + 0.075, y, y + 0.27, 0.018, 0.12, [0.72, 0.71, 0.66], I2); bar(f, x - 0.05, x + 0.05, y + 0.12, y + 0.21, 0.119, 0.124, [0.12, 0.13, 0.14], I2); bar(f, x - 0.035, x + 0.035, y + 0.15, y + 0.185, 0.123, 0.126, [0.85, 0.85, 0.8], I2); bar(f, x - 0.02, x + 0.02, y + 0.035, y + 0.075, 0.119, 0.128, i % 3 ? [0.1, 0.1, 0.1] : [0.6, 0.12, 0.08], I2); bar(f, x - 0.008, x + 0.008, y - 0.12, y, 0.02, 0.036, [0.2, 0.2, 0.2], I2); }
        bar(f, -0.53, 0.53, 2.05, 2.075, 0.02, 0.045, [0.2, 0.2, 0.2], I2);
      });
      if (R.lift && R.lift.F) { var o0 = R.lift.F(0, 0), o1 = R.lift.F(0, -1), nx = o1[0] - o0[0], nz = o1[1] - o0[1], lf = on(o0[0] + nx * 0.04, o0[1] + nz * 0.04, nx, nz), I3 = near(IL, o1[0], o1[1]), st1 = [0.62, 0.63, 0.65]; bar(lf, -0.68, -0.56, 0, 2.32, 0, 0.075, st1, I3); bar(lf, 0.56, 0.68, 0, 2.32, 0, 0.075, st1, I3); bar(lf, -0.68, 0.68, 2.2, 2.32, 0, 0.075, st1, I3); bar(lf, -0.16, 0.16, 2.36, 2.48, 0, 0.05, [0.08, 0.08, 0.09], I3); bar(lf, -0.03, 0.03, 2.39, 2.45, 0.049, 0.054, [1.6, 0.35, 0.1], I3, GLOW); bar(lf, 0.74, 0.86, 1.05, 1.3, 0, 0.025, st1, I3); bar(lf, 0.785, 0.815, 1.19, 1.22, 0.024, 0.032, [1.5, 1.1, 0.4], I3, GLOW); }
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
      if (!s.text) return; var f = P.flats.filter(function (q) { return q.id === s.flat; })[0], T = [s.text, f.name === "Studio" ? "" : f.bhk ? f.bhk + " BHK" : "1 RK"], tx = -s.nz, tz = s.nx, d = [s.nx, 0, s.nz]; tx = s.nz; tz = -s.nx; [[T[0], 0.085, 0.15, 2.5], [T[1].replace("R", "B"), 0.045, 0.075, 2.375]].forEach(function (q) { if (!q[0] || !f.bhk && q[3] < 2.4) return; var n = q[0].length; for (var i = 0; i < n; i++) { var u = CH.indexOf(q[0][i]) / 16, x0 = (i - n / 2) * q[1], x1 = x0 + q[1], o = b.p.length / 3; [[x0, 0, u, 0], [x1, 0, u + 1 / 16, 0], [x1, q[2], u + 1 / 16, 1], [x0, q[2], u, 1]].forEach(function (e) { b.p.push(s.x + tx * e[0] + s.nx * 0.012, y0 + q[3] + e[1] - (q[3] > 2.4 ? 0.02 : 0), s.z + tz * e[0] + s.nz * 0.012); b.n.push(d[0], 0, d[2]); b.c.push(0.9, 0.9, 0.9); b.u.push(e[2], e[3]); }); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } });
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
    var low = R.shop ? 1 : 0, key = k <= low ? k : R.win ? alike(R, k, low) : low + 1 + (k - low - 1) % 2, C = R.flatPlans || (R.flatPlans = {}); function give(p) { done(p && k !== key ? own(R, renumber(p, key, k), k) : p); }
    if (C[key] !== undefined) { if (C[key] && C[key].wait) C[key].wait.push(give); else give(C[key]); return; } var w = C[key] = { wait: [give] }; LVS.FlatPlanner.ask(input(R, key), function (p) { C[key] = p; keep(R, key); w.wait.forEach(function (f) { f(p); }); });
  }
  // a storey whose windows stand where another's do has the same homes behind them (one plan for both)
  function alike(R, k, low) {
    var S = R.winSig || (R.winSig = {}), i; function sig(j) { return S[j] || (S[j] = JSON.stringify(told(R, j).map(function (L) { return L.map(function (w) { return [Math.round(w.c * 10), Math.round(w.w * 10), Math.round(w.y0 * 20), Math.round(w.y1 * 20)]; }); })) + input(R, j).near.length); }
    for (i = low + 1; i < k; i++) if (sig(i) === sig(k)) return i; return k;
  }
  // … but which shutters are closed is each storey's own
  function own(R, p, k) {
    if (typeof R.win !== "function") return p; var L = [], t = told(R, k), n = 0; R.rings.forEach(function (P) { P.forEach(function (a, i) { var b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= 0.01) (t[n++] || []).forEach(function (w) { L.push([a[0] + (b[0] - a[0]) * w.c / l, a[1] + (b[1] - a[1]) * w.c / l, w.shut]); }); }); });
    function set(w, x, z) { if (w.well) return w; var q = null, d = 0.5; L.forEach(function (e) { var f = Math.hypot(e[0] - x, e[1] - z); if (f < d) { d = f; q = e; } }); return q && !!w.shut !== q[2] ? Object.assign({}, w, { shut: q[2] }) : w; }
    return Object.assign({}, p, { windows: p.windows.map(function (w) { return set(w, w.x, w.z); }), faces: p.faces.map(function (f) { return f.wins.length ? Object.assign({}, f, { wins: f.wins.map(function (w) { return set(w, f.a[0] + (f.b[0] - f.a[0]) * w.s / f.l, f.a[1] + (f.b[1] - f.a[1]) * w.s / f.l); }) }) : f; }) });
  }
  function renumber(p, a, b) { function no(t) { return t ? b + t.slice(String(a).length) : t; } return Object.assign({}, p, { flats: p.flats.map(function (f) { return Object.assign({}, f, { no: no(f.no) }); }), signs: p.signs.map(function (q) { return Object.assign({}, q, { text: no(q.text) }); }) }); }
  // the ground floor of the nearest building ahead of you, while you walk up to it; a big one takes a few seconds
  function ahead(recs, x, z) {
    var b = null, bd = 28; recs.forEach(function (R) { if (!is(R) || R.flatPlans && R.flatPlans[at(R, 0) ? 0 : 1] !== undefined || !at(R, 0) && R.fl < 2) return; var q = R.doors[0], d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = R; } }); if (b) plans(b, at(b, 0) ? 0 : 1, function () { });
  }
  var kept = []; function keep(R, key) { kept.push([R, key]); if (kept.length > 24) { var o = kept.shift(); if (o[0].flatPlans && !(o[0].fd && o[0].fd[o[1]])) delete o[0].flatPlans[o[1]]; } }
  // at most eight buildings have their real glass at once: the one you are in always, before one you only stand near
  function glass(R, x, z) {
    if (typeof R.glaze !== "function" || R.glazed) return; var L = LVS.Interiors.live(), far1 = null, d1 = -1; R.glaze(true); if (R.glazed) { fresh(R); return; }
    L.forEach(function (Q) { if (Q === R || !Q.glazed) return; var d = LVS.Interiors.dist(Q.rings[0], x, z); if (d > d1) { d1 = d; far1 = Q; } }); if (!far1) return; far1.glaze(false); R.glaze(true); fresh(far1); fresh(R);
  }
  function fresh(R) { Object.keys(R.fd || {}).forEach(function (k) { R.fd[k].units.forEach(function (u) { if (!u.on) return; (u.m || []).forEach(function (m) { m.geometry.dispose(); if (m.parent) m.parent.remove(m); }); u.m = []; u.on = false; }); }); }
  // where you look on from: the resident you watch in a real place, else you yourself
  function eye() { return LVS.Bharat && LVS.Bharat.eye ? LVS.Bharat.eye() : st.player; }
  function inside(R, q) { q = q || eye(); return LVS.Interiors.has(R.rings[0], q.x, q.z); }
  function load(R, k) {
    var D = R.fd || (R.fd = {}); if (D[k]) return; var S = D[k] = { k: k, units: [], walls: [], objs: [], G: null }; plans(R, k, function (P) { if (R.fd !== D || D[k] !== S || !R.group) return; S.P = P; S.ready = true; if (P) begin(R, S); if (k + 1 < R.fl && inside(R)) plans(R, k + 1, function () { }); });
  }
  function begin(R, S) {
    var P = S.P, y = R.base + S.k * R.fh, ids = {}; if (!P.flats.length && !P.rooms.length) return; S.G = new THREE.Group(); S.G.name = "flats"; S.ox = R.rings[0][0][0]; S.oz = R.rings[0][0][1]; R.group.add(S.G);
    function wl(a, b, c, d, t, h) { var w = { ax: a, az: b, bx: c, bz: d, y0: y - 0.1, y1: y + (h || R.fh - 0.2), t: t, on: true }; S.walls.push(w); R.walls.push(w); return w; }
    P.walls.forEach(function (w) { wl(w.a[0], w.a[1], w.b[0], w.b[1], w.t); });
    (P.wells || []).forEach(function (L) { L.forEach(function (a, i) { var b = L[(i + 1) % L.length]; wl(a[0], a[1], b[0], b[1], 0.08); }); });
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
    var p = st.player, y = R.base + S.k * R.fh; if (p.inVehicle || Math.abs(p.y - y) > 1.2 || !inside(R, p)) return; var L = S.walls.filter(function (w) { return Math.min(w.ax, w.bx) < p.x + 6 && Math.max(w.ax, w.bx) > p.x - 6 && Math.min(w.az, w.bz) < p.z + 6 && Math.max(w.az, w.bz) > p.z - 6; });
    function clear(x, z) { return L.every(function (w) { var dx = w.bx - w.ax, dz = w.bz - w.az, t = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - w.ax - dx * t, z - w.az - dz * t) > 0.36 + w.t; }) && !S.P.items.some(function (it) { if (!it.solid || it.hide) return false; var c = Math.cos(it.ry), s = Math.sin(it.ry), a = x - it.cx, b = z - it.cz; return Math.abs(a * c - b * s) < it.hw + 0.3 && Math.abs(a * s + b * c) < it.hd + 0.3; }); }
    if (clear(p.x, p.z)) return; var g = S.P.grid, C = Math.cos(g.th), s = Math.sin(g.th), a = p.x - g.x0, b = p.z - g.z0, i0 = Math.floor((a * C + b * s - g.u0) * 4), j0 = Math.floor((b * C - a * s - g.v0) * 4), best = null; for (var j = j0 - 16; j <= j0 + 16; j++) for (var i = i0 - 16; i <= i0 + 16; i++) { if (i < 0 || j < 0 || i >= g.nx || j >= g.ny || g.lab[j * g.nx + i] < 0) continue; var d = Math.hypot(i - i0, j - j0); if (best && d >= best[0]) continue; var u = g.u0 + (i + 0.5) / 4, v = g.v0 + (j + 0.5) / 4, x = g.x0 + u * C - v * s, z = g.z0 + u * s + v * C; if (clear(x, z)) best = [d, x, z]; }
    if (best) { p.x = best[1]; p.z = best[2]; LVS.Interiors.note(); }
  }
  var LABEL = { bed_double: "Double bed", bed_single: "Single bed", bunk: "Bunk bed", cot_charpai: "Charpai", wardrobe: "Wardrobe", wardrobe_sliding: "Sliding wardrobe", nightstand: "Bedside table", dresser_mirror: "Dressing table", study_desk: "Desk", office_chair: "Desk chair", bookshelf: "Bookshelf", sofa3: "Sofa", sofa2: "Two-seat sofa", armchair: "Armchair", coffee_table: "Coffee table", tv_unit: "Television", dining4: "Dining table", dining6: "Dining table", dining_chair: "Dining chair", shoe_rack: "Shoe rack", pooja: "Pooja shelf", kitchen_counter: "Kitchen counter", kitchen_corner: "Kitchen counter", kitchen_sink: "Kitchen sink", kitchen_hob: "Gas hob", fridge: "Fridge", washing_machine: "Washing machine", gas_cylinder: "Gas cylinder", wc_western: "Toilet", wc_indian: "Indian toilet", washbasin: "Washbasin", plant: "Plant" };
  function drop(R, k) {
    var S = R.fd && R.fd[k]; if (!S) return; delete R.fd[k]; S.units.forEach(bare); S.units.forEach(function (u) { (u.m || []).forEach(function (m) { m.geometry.dispose(); }); }); if (S.sign) S.sign.geometry.dispose(); if (S.plate) { S.plate.geometry.dispose(); S.plate.material.map.dispose(); S.plate.material.dispose(); } if (S.G && S.G.parent) S.G.parent.remove(S.G);
    if (R.walls && S.walls.length) R.walls = R.walls.filter(function (w) { return S.walls.indexOf(w) < 0; }); if (R.objs && S.objs.length) R.objs = R.objs.filter(function (o) { return S.objs.indexOf(o) < 0; });
  }
  function bare(u) { if (u.fit) { u.fit.userData.dispose(); if (u.fit.parent) u.fit.parent.remove(u.fit); u.fit = null; } }
  function far(u, x, z) { return Math.hypot(Math.max(0, u.b[0] - x, x - u.b[2]), Math.max(0, u.b[1] - z, z - u.b[3])); }
  function build(R, S, u) {
    var y = R.base + S.k * R.fh, b = shell(S.P, u.id, y, R, S.k); u.on = true; u.m = []; [[b.room, mats.room], [b.shade, mats.shade]].forEach(function (q) { if (!q[0].i.length) return; var m = new THREE.Mesh(geo(q[0], S.ox, S.oz), q[1]); m.userData.noEdit = true; if (q[1] === mats.shade) m.renderOrder = 1; S.G.add(m); u.m.push(m); });
  }
  // a home without a Hindu shrine (plain: true in js/06db-localsdata.js): a plant stands there, on its whole storey.
  // And no second pillow leaning on the double beds where somebody really sleeps: it would lie on their face
  function lived(R, k) { var D = LVS.LocalsData && LVS.LocalsData[String(R.id).split(":")[0]]; return D ? D.families.filter(function (F) { return F.k === k && D.homes[F.home].rec === R.id; }) : []; }
  function furnish(R, S, u) {
    var fam = lived(R, S.k), no = fam.some(function (F) { return F.plain; });
    var y = R.base + S.k * R.fh, L = []; var hx = eye().x, hz = eye().z; u.at = [hx, hz]; S.P.items.forEach(function (it) { if (no && it.name === "pooja") it = Object.assign({}, it, { name: "plant" }); else if (fam.length && it.name === "bed_double" && it.variant % 2 === 0) it = Object.assign({}, it, { variant: it.variant + 1 }); var front = it.name === "door_main" || it.name === "doormat"; if ((front ? S.P.lob : it.flat) !== u.id || it.hide || front && !u.id && Math.hypot(it.x - hx, it.z - hz) > 17) return; var Z = LVS.Fittings.NAMES[it.name], mid = it.solid && Z && !Z.wall;      // (what stands free, a charpai, a plant, is built round its middle, also when it was put against a wall)
      L.push({ name: it.sill && LVS.Fittings.NAMES[it.name + "_sill"] ? it.name + "_sill" : it.name, x: mid ? it.cx : it.x, y: y + (it.y || 0) + (it.dy || 0) + (/rug|doormat/.test(it.name) ? 0.016 : it.y ? 0 : 0.008), z: mid ? it.cz : it.z, ry: it.ry, variant: it.variant, w: it.w, s: it.s }); });
    u.fit = LVS.Fittings.place(L, S.ox, S.oz, { later: true }); S.G.add(u.fit);
  }
  // one step for a building you're near; the most pressing thing first
  function step(R, x, y, z, inside, fast) {
    if (!R.group || !is(R)) return false; var D = R.fd || (R.fd = {}), h = (y - R.base + 0.35) / R.fh, kp = Math.max(0, Math.min(R.fl - 1, Math.floor(h))), want = [kp], k, i, on = false; if (inside && R.shaft && R.shaft.F) { var q = R.shaft.F.inv(x, z); on = Math.abs(q[0]) < R.shaft.w / 2 && q[1] > -0.4 && q[1] < R.shaft.l; } if (on && h - Math.floor(h) > 0.2 && kp + 1 < R.fl) want.push(kp + 1); if (R.lift && R.lift.to !== undefined && inside && R.lift.at === -1) { want = [R.lift.to]; if (D[kp]) want.push(kp); } if (y > R.top + 1.5 && !on) want = []; if (inside) glass(R, x, z);
    want = want.filter(function (e) { return at(R, e); }); want.forEach(function (e) { load(R, e); }); for (k in D) if (want.indexOf(+k) < 0 && (Math.abs(+k - kp) > 1 || !on && +k !== kp)) drop(R, +k);
    for (i = 0; i < want.length; i++) {
      var S = D[want[i]]; if (!S || !S.ready || !S.G) continue; if (S.plate === undefined) S.plate = plates(R, S); var L = S.units.map(function (u) { return [far(u, x, z) + (u.id ? 0.3 : 0), u]; }).sort(function (a, b) { return a[0] - b[0]; }), n = 0, did = false, hm = want[i] === kp ? home(R, x, y, z) : null, here = hm && hm.flat ? hm.flat.id : 0;
      for (var j = 0; j < L.length; j++) { var d = L[j][0], u = L[j][1]; if (!u.on && d < 24) { build(R, S, u); if (!fast) return true; did = true; } if (!LVS.Fittings) continue; var need = u.id ? here ? u.id === here : n < 1 && d < 4.5 : d < 20; if (u.id && need) n++; if (u.fit && !u.id && Math.hypot(u.at[0] - x, u.at[1] - z) > 6) { var old = u.fit; u.fit = null; furnish(R, S, u); setTimeout(function () { old.userData.dispose(); if (old.parent) old.parent.remove(old); }, 500); if (!fast) return true; } if (need && !u.fit) { furnish(R, S, u); if (!fast) return true; did = true; } else if (u.fit && !need && (d > 6 || here)) bare(u); }
      if (did) return true;
    } return false;
  }
  // the home you're in: "Flat 203 · 2 BHK"
  function home(R, x, y, z) {
    var k = Math.floor((y - R.base + 0.35) / R.fh), S = R.fd && R.fd[k]; if (!S || !S.P || !S.P.flats.length) return null; var g = S.P.grid, a = x - g.x0, b = z - g.z0, C = Math.cos(g.th), s = Math.sin(g.th), i = Math.floor((a * C + b * s - g.u0) * 4), j = Math.floor((b * C - a * s - g.v0) * 4), r = i < 0 || j < 0 || i >= g.nx || j >= g.ny ? null : S.P.rooms[g.lab[j * g.nx + i]]; if (!r) return null; var f = S.P.flats.filter(function (q) { return q.id === r.flat; })[0]; return { room: r.type, flat: f || null, text: f ? (f.home ? "House" + (R.name ? " · " + R.name : "") : "Flat " + f.no + " · " + f.name) : "" };
  }
  // the name of a house with residents is the one they give it (js/06db-localsdata.js), as in 👥 Cast
  function house(W) { var F = LVS.Locals && LVS.Locals.families && LVS.Locals.families().filter(function (q) { return q.home.building.rec === W.id; })[0]; return F ? F.home.label.split(", ")[1] : ""; }
  function update(dt, live, recs) {
    if (!mats) return; tick -= dt; var p = eye(), me = p !== st.player, i; if (p.inVehicle) return; light(); for (i = 0; i < live.length; i++) if (!(me && LVS.Interiors.dist(live[i].rings[0], p.x, p.z) > 14.5 && !inside(live[i], p)) && step(live[i], p.x, p.y, p.z, LVS.Interiors.has(live[i].rings[0], p.x, p.z), false)) break;
    if (tick > 0) return; tick = 0.4; ahead(recs, p.x, p.z); var W = LVS.Interiors.where(), h = W && is(W) ? home(W, p.x, p.y, p.z) : null, t = h && h.flat ? h.text + (house(W) ? " · " + house(W) : W.name && !h.flat.home ? " · " + W.name : "") : ""; hood = h; if (t !== said) { said = t; if (t && !h.flat.home && window.showToast) window.showToast("🏠 " + t, 2200); }
  }
  /* ---------------- looking over your shoulder in small rooms ----------------
     the camera stays in the room you are in, at the height of your eyes, a step behind and a little to the right; it is drawn in
     by walls and furniture, and where there's no room for that at all you look through your own eyes */
  var arm = 0, eyes = false;
  function camera(cam, yaw, tilt, zoom) {
    var p = eye(); if (p !== st.player) return beside(cam, p, yaw, tilt, zoom); var W = LVS.Interiors.where(), S = W && is(W) && W.fd ? W.fd[Math.floor((p.y - W.base + 0.35) / W.fh)] : null, g = S && S.P && S.P.grid; if (!g) { arm = 0; return null; }
    var C = Math.cos(g.th), s = Math.sin(g.th), id = lab(p.x, p.z); if (id < 0) return null; function lab(x, z) { x -= g.x0; z -= g.z0; var i = Math.floor((x * C + z * s - g.u0) * 4), j = Math.floor((z * C - x * s - g.v0) * 4); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? -1 : g.lab[j * g.nx + i]; }
    var hs = p.root ? p.root.scale.y / 0.97 : 1, fy = W.base + S.k * W.fh, ey = p.y + 1.56 * hs, bx = -Math.sin(yaw), bz = -Math.cos(yaw), rx = bz, rz = -bx, want = Math.max(1.1, Math.min(2.4, 1.75 * zoom)), pit = Math.max(-0.5, Math.min(0.9, tilt || 0)), best = 0, side = 0;
    function open(x, z, y) { return LVS.Interiors.clear(p.x, ey, p.z, x, y, z); }
    // over the right shoulder, else the left, else straight behind
    [0.34, -0.34, 0].forEach(function (o) { if (best > 1.1) return; var a = 0; for (var t = 0.1; t <= want + 0.16; t += 0.08) { var k = Math.min(1, t / 0.7) * o, x = p.x + bx * t + rx * k, z = p.z + bz * t + rz * k, y = ey + 0.12 + Math.sin(pit) * t; if (lab(x, z) !== id || lab(x + rx * 0.12, z + rz * 0.12) !== id || lab(x - rx * 0.12, z - rz * 0.12) !== id || open(x + rx * 0.14, z + rz * 0.14, y) < 1 || open(x - rx * 0.14, z - rz * 0.14, y) < 1) break; a = t; } a = Math.max(0, a - 0.14); if (a > best + (o ? 0 : 0.25)) { best = a; side = o; } });
    best = Math.min(best, want); if (eyes ? best < 0.95 : best < 0.72) { eyes = true; arm = 0.7; } else eyes = false; arm = best < arm ? best : arm + (best - arm) * 0.12; if (cam.fov !== 66) { cam.fov = 66; cam.updateProjectionMatrix(); }
    if (eyes) { cam.position.set(p.x - bx * 0.2, ey + 0.02, p.z - bz * 0.2); return { x: p.x - bx * 3, y: ey - (tilt || 0) * 2.2 - 0.3, z: p.z - bz * 3 }; }
    var kk = Math.min(1, arm / 0.7) * side, cy = Math.max(fy + 0.35, Math.min(fy + H - 0.22, ey + 0.12 + Math.sin(pit) * arm)); cam.position.set(p.x + bx * arm + rx * kk, cy, p.z + bz * arm + rz * kk); return { x: p.x - bx * 2.2 + rx * kk, y: ey - 0.28 - Math.sin(pit) * 2.2, z: p.z - bz * 2.2 + rz * kk };
  }
  /* somebody else at home, the one you watch: from the side you turned to if there is room, else from the nearest side where there
     is; always from the room they are in. Lying or sitting, they are looked down on, whatever stands behind them */
  var turn = 0, look = null;
  // does a door standing open (L: [[ax, az, bx, bz] ..]) hide b from a, or is it right before a's eyes?
  function leaves(L, ax, az, bx, bz, m) {
    return L.some(function (q) {
      var x = bx - ax, z = bz - az, ex = q[2] - q[0], ez = q[3] - q[1], d = x * ez - z * ex, px = q[0] - ax, pz = q[1] - az, t, u; if (Math.abs(d) > 1e-6) { t = (px * ez - pz * ex) / d; u = (px * z - pz * x) / d; if (t > 0 && t < 1 && u > -m && u < 1 + m) return true; }
      u = Math.max(0, Math.min(1, -(px * ex + pz * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(px + ex * u, pz + ez * u) < 0.3 + m; });
  }
  function beside(cam, p, yaw, tilt, zoom) {
    var W = LVS.Interiors.where(), k = W ? Math.floor((p.y - W.base + 0.35) / W.fh) : 0, S = W && is(W) && W.fd ? W.fd[k] : null, g = S && S.P && S.P.grid, Q = LVS.Locals && LVS.Locals.watched && LVS.Locals.watched(); if (!g) { arm = 0; look = null; return about(cam, p, W, Q, yaw, tilt, zoom); } if (Q && Q.lie && Q.state === "stay") p = { x: p.x - Math.sin(Q.yaw) * 0.7, y: p.y, z: p.z - Math.cos(Q.yaw) * 0.7 };      // (lying, they are where their feet are: look at the middle of them)
    var C = Math.cos(g.th), s = Math.sin(g.th), id = lab(p.x, p.z), low = Q && !(Q.vx || Q.vz) && Q.state === "stay" ? Q.lie ? 2 : Q.seatH ? 1 : 0 : 0, fy = W.base + S.k * W.fh, ey = fy + (low === 2 ? 1.85 : 1.62), want = Math.max(1.3, Math.min(2.8, 2.15 * zoom)), pit = Math.max(-0.4, Math.min(0.8, tilt || 0)), i, a, m, best = -9, to = 0; if (id < 0) { arm = 0; look = null; return about(cam, p, W, Q, yaw, tilt, zoom); } seen = null;
    function lab(x, z) { x -= g.x0; z -= g.z0; var i = Math.floor((x * C + z * s - g.u0) * 4), j = Math.floor((z * C - x * s - g.v0) * 4); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? -1 : g.lab[j * g.nx + i]; }
    if (!S.leaf) S.leaf = S.P.items.filter(function (it) { return it.door; }).map(function (it) { var g = it.name === "door_right" ? 0.45 : -0.45, c = Math.cos(it.ry), e = Math.sin(it.ry); return [it.x + g * c, it.z - g * e, it.x + g * c + 0.95 * e, it.z - g * e + 0.95 * c]; }).concat(S.P.items.filter(function (it) { return it.name === "curtain_window" && !it.hide; }).map(function (it) { var h = (it.w || 1.3) / 2, c = Math.cos(it.ry), e = Math.sin(it.ry); return [it.x - h * c + 0.17 * e, it.z + h * e + 0.17 * c, it.x + h * c + 0.17 * e, it.z - h * e + 0.17 * c]; }));      // the doors standing open and the curtains: not in anybody's way, but in the way of a look
    function past(q, x, z) { var ax = q[0] - p.x, az = q[1] - p.z, ex = q[2] - q[0], ez = q[3] - q[1], d = x * ez - z * ex; if (Math.abs(d) < 1e-6) return 9; var t = (ax * ez - az * ex) / d, u = (ax * z - az * x) / d; return t > 0 && u > -0.12 && u < 1.12 ? t : 9; }      // how far off along (x, z) a door leaf is
    // how far off the camera may stand on that side: within their room; where that is no distance (a doorway, a passage), through to the next
    function room(a) { var x = -Math.sin(a), z = -Math.cos(a), f = LVS.Interiors.clear(p.x, ey, p.z, p.x + x * (want + 0.2), ey + 0.15, p.z + z * (want + 0.2)) * (want + 0.2), t = 0.15; while (t < f && lab(p.x + x * t, p.z + z * t) === id) t += 0.15; if (t < 1.4) t = f; S.leaf.forEach(function (q) { f = Math.min(f, past(q, x, z)); }); return Math.max(0, Math.min(want, Math.min(t, f) - 0.22)); }
    function half(a) {                                // what would hide some of them: a corner of the wall, a wardrobe
      var x = -Math.sin(a), z = -Math.cos(a), l = Math.max(0.35, room(a)), y1 = fy + (low === 2 ? Q.lie + 0.25 : low ? 0.95 : 1.1), y2 = ey + 0.1, n = 0, w = low === 2 ? 0.5 : 0.2; [w, 0, -w].forEach(function (o) { if (LVS.Interiors.clear(p.x + z * o, y1, p.z - x * o, p.x + x * l + z * 0.1 * Math.sign(o), y2, p.z + z * l - x * 0.1 * Math.sign(o)) < 0.99 || leaves(S.leaf, p.x + x * l, p.z + z * l, p.x + z * o, p.z - x * o, 0.05)) n++; }); return n; }
    if (!look || look.id !== id || look.k !== S.k || look.R !== Q || (look.n = (look.n + 1) % 8) === 0) { for (i = 0; i < 16; i++) { a = i / 16 * Math.PI * 2; a = Math.atan2(Math.sin(a), Math.cos(a)); m = Math.min(room(yaw + a), 1.9) - half(yaw + a) * 0.6 - Math.abs(a) * 0.22 + (look && Math.abs(Math.atan2(Math.sin(a - turn), Math.cos(a - turn))) < 0.3 ? 0.35 : 0); if (m > best) { best = m; to = a; } } if (!look || look.id !== id || look.k !== S.k || look.R !== Q) { turn = to; arm = 0; } look = { id: id, k: S.k, R: Q, n: 1, to: to }; }
    turn += Math.atan2(Math.sin(look.to - turn), Math.cos(look.to - turn)) * 0.12; a = yaw + turn; m = room(a); arm = m < arm || !arm ? m : arm + (m - arm) * 0.12; var r = Math.max(0.35, arm); if (cam.fov !== 66) { cam.fov = 66; cam.updateProjectionMatrix(); }
    cam.position.set(p.x - Math.sin(a) * r, Math.max(fy + 0.5, Math.min(fy + H - 0.25, ey + 0.1 + (low ? 0.15 : 0) + Math.sin(pit) * r)), p.z - Math.cos(a) * r); return { x: p.x, y: fy + (low === 2 ? Q.lie + 0.15 : low ? 0.85 : 1.15), z: p.z };
  }

  /* … and on the stairs, in a stair hall, a lobby or a shop, where there is no plan of rooms. On a flight: from the landing they are
     coming to, along the flight, then from the next one. Elsewhere: from the side with the freest view, never through a wall */
  var seen = null;
  function about(cam, p, W, Q, yaw, tilt, zoom) {
    if (!W || !Q || Q.hidden || !W.fh) { seen = null; return null; } var s = W.shaft, F = s && s.F, q = F ? F.inv(p.x, p.z) : null, I = LVS.Interiors, i, a, m, x, z, y, ring = W.ringAt ? W.ringAt(Math.max(0, Math.min(W.fl - 1, Math.floor((p.y - W.base + 0.3) / W.fh)))) : W.rings[0];
    if (!seen || seen.R !== Q || seen.W !== W) seen = { R: Q, W: W, n: null, turn: 0, to: 0, c: 0, arm: 0, was: 0 }; function clear(X, Y, Z) { return (I.clear(X, Y, Z, p.x, p.y + 1.5, p.z) >= 0.99 ? 1 : 0) + (I.clear(X, Y, Z, p.x, p.y + 0.95, p.z) >= 0.99 ? 1 : 0); } function wide() { if (cam.fov !== 66) { cam.fov = 66; cam.updateProjectionMatrix(); } }
    if (q && Math.abs(q[0]) < s.w / 2 + 0.05 && q[1] > -0.15 && q[1] < s.l + 0.1) {
      var h = W.fh / 2, t = (p.y - W.base) / h, n0 = Math.floor(t + 0.04), e = F.inv(p.x + Q.vx, p.z + Q.vz)[1] - q[1], best = null, bs = -9;
      [n0 - 1, n0, n0 + 1, n0 + 2].forEach(function (n) {          // (n: landings, two to a storey; the odd ones are half way up, at the far end)
        if (n < 0 || n > W.fl * 2 - 2) return; var far = n & 1, low = n < t - 0.02 ? n : n - 1, side = low & 1 ? 1 : -1, v = far ? s.l - 0.32 : -1.05, o = F(side * s.w / 4, v), Y = W.base + n * h + 1.72, d = Math.hypot(o[0] - p.x, o[1] - p.z), c = clear(o[0], Y, o[1]); if (!I.has(ring, o[0], o[1]) || Math.abs(n - t) > 1.35) return;
        var sc = c * 2 + Math.min(d, 2.6) * 0.8 - (d < 1.1 ? 3 : 0) + (seen.n === n ? q[1] < 0.3 ? 5 : 1 : 0) + ((far ? e : -e) > 0.1 ? 0.5 : 0) - (Math.abs(n - t) > 1.02 ? 1.5 : 0); if (sc > bs) { bs = sc; best = [o[0], Y, o[1], n]; } });      // (at the foot of a flight, about to step off it, the view is kept: not two cuts within a second)
      if (best) { seen.n = best[3]; seen.arm = 0; wide(); cam.position.set(best[0], best[1], best[2]); return { x: p.x, y: p.y + 1, z: p.z }; }
    }
    if (!W.ajar) W.ajar = (W.doors || []).filter(function (d) { return !d.glass; }).map(function (d) { var f = I.frame(d.x, d.z, Math.atan2(-d.nz, -d.nx)), o = f(-0.6, 0.05), e = f(-0.6, 1.12); return [o[0], o[1], e[0], e[1], d.k || 0]; });      // (its doors stand open)
    var K = Math.max(0, Math.floor((p.y - W.base + 0.35) / W.fh)), ajar = W.ajar.filter(function (q) { return q[4] === K; });      // (only those of this storey: the street door is in nobody's way three floors up)
    seen.n = null; var want = Math.max(1.6, Math.min(3.4, 2.7 * zoom)), ey = p.y + 1.62, pit = Math.max(-0.4, Math.min(0.8, tilt || 0));
    function room(a) { var X = -Math.sin(a), Z = -Math.cos(a), f = I.clear(p.x, ey, p.z, p.x + X * (want + 0.25), ey + 0.1, p.z + Z * (want + 0.25)) * (want + 0.25), t, r; for (t = 0.4; t < f; t += 0.3) { if (!I.has(ring, p.x + X * t, p.z + Z * t)) break; r = F ? F.inv(p.x + X * t, p.z + Z * t) : null; if (r && Math.abs(r[0]) < s.w / 2 + 0.1 && r[1] > -0.1 && r[1] < s.l + 0.1) break; } r = Math.max(0, Math.min(want, Math.min(t, f) - 0.25)); while (r > 0.6 && tight(p.x + X * r, p.z + Z * r, X, Z)) r -= 0.15; return r; }
    // along a wall there may be room enough and the wall still right beside the lens: a hand's breadth is kept on either side
    function tight(x, z, X, Z) { return [0.28, -0.28].some(function (o) { return !I.has(ring, x + Z * o, z - X * o) || I.clear(x, ey, z, x + Z * o, ey + 0.05, z - X * o) < 0.99; }); }
    function hid(a) { var X = -Math.sin(a), Z = -Math.cos(a), l = Math.max(0.35, room(a)), n = 0; [0.2, 0, -0.2].forEach(function (o) { if (I.clear(p.x + Z * o, p.y + 1, p.z - X * o, p.x + X * l, ey + 0.1, p.z + Z * l) < 0.99 || leaves(ajar, p.x + X * l, p.z + Z * l, p.x + Z * o, p.z - X * o, 0.35)) n++; }); return n; }
    var now = room(yaw + seen.turn) < 0.6 || hid(yaw + seen.turn) > 1 ? seen.was + 1 : 0; seen.was = now; if (!seen.arm || now > 8 || (seen.c = (seen.c + 1) % 10) === 0) { var top = -9; for (i = 0; i < 16; i++) { a = Math.atan2(Math.sin(i / 8 * Math.PI), Math.cos(i / 8 * Math.PI)); m = Math.min(room(yaw + a), 2.3) - hid(yaw + a) * 0.7 - Math.abs(a) * 0.15 + (seen.arm && Math.abs(Math.atan2(Math.sin(a - seen.turn), Math.cos(a - seen.turn))) < 0.3 ? 0.45 : 0); if (m > top) { top = m; seen.to = a; } } if (!seen.arm || now > 8) { seen.turn = seen.to; seen.was = 0; seen.arm = 0; } }
    seen.turn += Math.atan2(Math.sin(seen.to - seen.turn), Math.cos(seen.to - seen.turn)) * 0.1; a = yaw + seen.turn; m = room(a); seen.arm = m < seen.arm || !seen.arm ? m : seen.arm + (m - seen.arm) * 0.1; m = Math.max(0.35, seen.arm); wide(); y = Math.min(p.y + Math.max(2.1, W.fh - 0.4), ey + 0.15 + Math.sin(pit) * m); x = p.x - Math.sin(a) * m; z = p.z - Math.cos(a) * m; cam.position.set(x, Math.max(p.y + 0.4, y), z); return { x: p.x, y: p.y + 1.1, z: p.z };
  }

  /* ---------------- the names by the doors ----------------
     a brass plate with the family's name beside the front door of every flat with residents (js/06dd-locals.js says which):
     one mesh a storey, its letters in one small picture, gone with the storey */
  function plates(R, S) {
    var L = LVS.Locals && LVS.Locals.plates ? LVS.Locals.plates(R, S.k) : null; if (!L || !L.length) return null; var n = Math.min(16, L.length), cv = document.createElement("canvas"), b = Buf(), W = 0.3, T = 0.1; cv.width = 384; cv.height = 128 * n; var g = cv.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle";
    L.slice(0, n).forEach(function (q, i) {
      var y = i * 128, gr = g.createLinearGradient(0, y, 384, y + 128), sz = 58; gr.addColorStop(0, "#d2ab5c"); gr.addColorStop(0.45, "#ecd08c"); gr.addColorStop(1, "#b98d42"); g.fillStyle = gr; g.fillRect(0, y, 384, 128); g.strokeStyle = "#5d4117"; g.lineWidth = 4; g.strokeRect(12, y + 12, 360, 104); g.fillStyle = "#6a4c1e"; [[26, 26], [358, 26], [26, 102], [358, 102]].forEach(function (e) { g.beginPath(); g.arc(e[0], y + e[1], 5, 0, 7); g.fill(); });
      do g.font = "700 " + sz + "px Georgia, serif"; while (g.measureText(q.text).width > 312 && (sz -= 3) > 18); g.fillStyle = "#2a1a0a"; g.fillText(q.text, 192, y + 67);
      var tx = q.nz, tz = -q.nx, v0 = 1 - (i + 1) / n, v1 = 1 - i / n; function box(d0, d1, w, h, face, c) { var A = function (u, v, d) { return [q.x + tx * u + q.nx * d, q.y + v, q.z + tz * u + q.nz * d]; }, P = function (c4, uv, col, nn) { var o = b.p.length / 3; c4.forEach(function (e, j) { b.p.push(e[0], e[1], e[2]); b.n.push(nn[0], nn[1], nn[2]); b.c.push(col, col * 0.98, col * 0.94); b.u.push(uv[j][0], uv[j][1]); }); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
        var e = [[0.01, v0 + 0.01], [0.02, v0 + 0.01], [0.02, v0 + 0.02 / n], [0.01, v0 + 0.02 / n]]; if (face) P([A(-w, -h, d1), A(w, -h, d1), A(w, h, d1), A(-w, h, d1)], [[0, v0], [1, v0], [1, v1], [0, v1]], c, [q.nx, 0, q.nz]);
        P([A(-w, h, d1), A(w, h, d1), A(w, h, d0), A(-w, h, d0)], e, c * 1.05, [0, 1, 0]); P([A(-w, -h, d0), A(w, -h, d0), A(w, -h, d1), A(-w, -h, d1)], e, c * 0.5, [0, -1, 0]); P([A(w, -h, d1), A(w, -h, d0), A(w, h, d0), A(w, h, d1)], e, c * 0.75, [tx, 0, tz]); P([A(-w, -h, d0), A(-w, -h, d1), A(-w, h, d1), A(-w, h, d0)], e, c * 0.75, [-tx, 0, -tz]); }
      box(0.002, 0.016, W / 2, T / 2, true, 0.86);
    });
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; var m = new THREE.Mesh(geo(b, S.ox, S.oz), new THREE.MeshBasicMaterial({ map: t, vertexColors: true })); m.name = "name-plates"; m.userData.noEdit = true; S.G.add(m); return m;
  }
  function opened(R) { if (!is(R)) return; R.seed0 = LVS.Flats.seedOf(R.id || "home"); R.fd = {}; }
  function closed(R) { if (R.fd) { Object.keys(R.fd).forEach(function (k) { drop(R, +k); }); R.fd = null; } }
  return { init: function (s) { st = s; setup(); light(); if (LVS.Fittings) setTimeout(function () { LVS.Fittings.ready(); }, 9000); }, is: is, at: at, update: update, opened: opened, closed: closed, step: step, home: home, panes: panes, now: function () { return hood; }, camera: camera, ready: function (R, k) { var S = R.fd && R.fd[k]; return !at(R, k) || !!(S && S.ready); }, plans: plans, _shell: shell };
})();
