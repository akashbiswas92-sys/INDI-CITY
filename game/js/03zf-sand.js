/* =========================================================================
   LVS.Sand — 🏖 every beach is sand to look at and sand underfoot
   LOOK. The seafront beach and the strip north of it are one height field:
   a sloping foreshore, a low berm, dunes and hollows behind it. A scanned sand
   (Poly Haven, CC0) is laid over it at two scales and angles, with wind ripples,
   trodden patches, a damp band and a wrack line of shells and weed. Waves run up
   it (one clock for the picture and the physics), leave it dark and shiny, and
   it dries again. The ripples are in the light itself, so they show on Low too.
   FEEL. Everything asks one function:
     LVS.Sand.at(x, z) -> null (no sand) or { wet 0..1, soft 0..1, depth }
   depth: how far a foot sinks, in metres. From it come slower steps, lower jumps,
   tyres that labour, balls that stop dead, and prints. A print, a tyre track or a
   dent is a small tile that re-lights the sand below it by its own relief: all of
   them are one ring of tiles in one draw call. A wave wipes them out, time wears
   them away.
   Hooks: js/03-world.js (the beach), 03-physics.js + 03d-islands.js (heights),
   03r-terrain.js (island shores), 12-main.js, 06*, 04-vehicles.js, 03v-climate.js.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Sand = (function () {
  var st = null, scene = null, T = null, U = null;
  var Z0 = -470, ZC = -210, Z1 = 210, ZE = 218, X0 = 16, X1 = 66, LEVEL = -0.1;      // north end, where the city's own beach begins, south end (and how far its bed runs on under the sea); the water's level

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function hash(i, j) { var s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  }

  /* ---------------- the lie of the sand ---------------- */
  function shoreX(z) { return 51 + 2.6 * Math.sin(z * 0.043 + 0.7) + 1.4 * Math.sin(z * 0.11 + 2.1) + 0.6 * Math.sin(z * 0.29 + 0.3); }      // (as in js/03-world.js)
  // metres inland from the waterline (below 0: out in the water)
  function inland(x, z) {
    var a = Math.min(shoreX(z) - x, z - Z0 - 5), b = Z1 - 3 + 1.1 * Math.sin(x * 0.21 + 1) + 0.6 * Math.sin(x * 0.53) - z; if (b - a > 14) return a;
    var h = clamp(0.5 + 0.5 * (b - a) / 14, 0, 1); return a * h + b * (1 - h) - 14 * h * (1 - h) * 0.5;      // the south end: the shore curves round into the sea
  }
  function shape(x, z) {
    var d = inland(x, z);
    if (d < 0) return Math.max(-4, LEVEL + d * 0.3);
    var y = LEVEL + 0.37 * (1 - Math.exp(-d / 6.2)) + 0.018 * Math.sin(z * 0.37 + 1) * sm(0.5, 3, d) * sm(9, 6, d);      // the foreshore, with cusps
    y -= 0.1 * sm(11, 22, d);                                                                                           // the berm falls away behind
    var dune = sm(8, 14, d) * sm(18.5, 24, x);
    y += dune * (0.2 * (vnoise(x * 0.13 + 7, z * 0.095) - 0.42) + 0.1 * (vnoise(x * 0.3, z * 0.24 + 31) - 0.5));
    var foot = z > ZC ? 0.09 : -0.02, k = sm(23.5, 17.5, x) * sm(0, 5, d);                                                             // it meets the promenade, or the grass, at their feet
    return Math.max(-0.02 - 0.08 * sm(8, 0, d), y * (1 - k) + foot * k);
  }
  // the drawn triangles are also the ground you stand on: feet and prints lie exactly on them
  var grids = null;
  function grid(x0, x1, nx, z0, z1, nz) {
    var g = { x0: x0, z0: z0, nx: nx, nz: nz, dx: (x1 - x0) / nx, dz: (z1 - z0) / nz, Y: new Float32Array((nx + 1) * (nz + 1)) };
    for (var j = 0; j <= nz; j++) for (var i = 0; i <= nx; i++) g.Y[j * (nx + 1) + i] = shape(x0 + i * g.dx, z0 + j * g.dz);
    return g;
  }
  function build0() { if (!grids) grids = { c: grid(X0, X1, 62, ZC, ZE, 256), n: grid(17.6, X1, 40, Z0, ZC, 100) }; return grids; }
  function height(x, z) {
    build0(); var g = z >= ZC ? grids.c : grids.n, fx = clamp((x - g.x0) / g.dx, 0, g.nx - 1e-4), fz = clamp((z - g.z0) / g.dz, 0, g.nz - 1e-4);
    var i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * (g.nx + 1) + i, Y = g.Y, a = Y[k], b = Y[k + g.nx + 1], c = Y[k + g.nx + 2], d = Y[k + 1];
    return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c);
  }
  // the strip north of the city, from the grass to wading depth
  function north(x, z) { return z <= ZC && z >= Z0 + 2 && x >= 18 && x <= shoreX(z) + 3 && inland(x, z) > -3; }
  function meshOf(g) {
    var n = (g.nx + 1) * (g.nz + 1), P = new Float32Array(n * 3), S = new Float32Array(n * 2), uv = new Float32Array(n * 2), I = [], w = g.nx + 1, Y = g.Y;
    for (var j = 0; j <= g.nz; j++) for (var i = 0; i <= g.nx; i++) {
      var k = j * w + i, x = g.x0 + i * g.dx, z = g.z0 + j * g.dz;
      if (i === g.nx) x = 215; if (z > ZE - 0.1) z = 320;      // the last strip is the sea bed running on out, so you never look under the beach's edge through the shallows
      P[k * 3] = x; P[k * 3 + 1] = Y[k]; P[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = z;
      // baked shade: hollows a little darker, crests a little lighter, dark under the sea wall
      var a = 0; [[-2, 0], [2, 0], [0, -1], [0, 1]].forEach(function (o) { var ii = clamp(i + o[0], 0, g.nx), jj = clamp(j + o[1], 0, g.nz); a += Y[jj * w + ii] / 4; });
      var d = inland(x, z), ao = clamp(1 - Math.max(-0.02, a - Y[k]) * 5.5 * sm(2, 6, d), 0.72, 1.08); if (z > ZC) ao *= 0.72 + 0.28 * sm(16, 18, x);
      S[k * 2] = d; S[k * 2 + 1] = ao;
      if (i < g.nx && j < g.nz) I.push(k, k + w, k + 1, k + w, k + w + 1, k + 1);
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setAttribute("aS", new THREE.BufferAttribute(S, 2)); geo.setIndex(I); geo.computeVertexNormals(); return geo;
  }

  /* ---------------- the waves: one clock for the picture and the physics ----------------
     A wave runs up every WT seconds, slowing as it climbs, then slides back; each reaches
     its own height. The numbers below are written twice, here and in the GLSL: keep them alike. */
  var WT = 8, reachK = 1, now = 0;
  function lag(z) { return 2.2 * Math.sin(z * 0.021 + 0.4) + 0.9 * Math.sin(z * 0.057 + 2); }
  function reach(n, z) { return 4.4 * reachK * (0.64 + 0.36 * Math.sin(n * 2.4)) * (1 + 0.16 * Math.sin(z * 0.33 + n * 1.7) + 0.09 * Math.sin(z * 0.83 - n * 2.3)); }
  function run(z, t) { var q = ((t === undefined ? now : t) - lag(z)) / WT, k = Math.floor(q), f = q - k, R = reach(((k % 64) + 64) % 64, z); return f < 0.3 ? R * Math.sin(f / 0.3 * 1.5708) : R * (1 - 1.15 * Math.pow((f - 0.3) / 0.7, 1.6)); }
  // how wet the last few waves left a spot (1: under water now, drying over ~10 s)
  function washWet(d, z, t) {
    var q = ((t === undefined ? now : t) - lag(z)) / WT, k = Math.floor(q), f = q - k, w = run(z, t) > d ? 1 : 0;
    for (var j = 0; j < 3 && w < 1; j++) {
      var R = reach((((k - j) % 64) + 64) % 64, z); if (d > R) continue;
      var off = 0.3 + 0.7 * Math.pow(Math.max(0, 1 - d / R) / 1.15, 0.625), age = (f + j - off) * WT; if (age > 0) w = Math.max(w, Math.exp(-age / 10) * sm(0, 0.5, R - d));
    }
    return w;
  }
  var WASH = [
    "uniform float uT, uReach;",
    "float sLag(float z) { return 2.2 * sin(z * 0.021 + 0.4) + 0.9 * sin(z * 0.057 + 2.0); }",
    "float sReach(float n, float z) { return 4.4 * uReach * (0.64 + 0.36 * sin(n * 2.4)) * (1.0 + 0.16 * sin(z * 0.33 + n * 1.7) + 0.09 * sin(z * 0.83 - n * 2.3)); }",
    // x: how far up the water is now, y: phase of the wave, z: its number, w: how high it reaches
    "vec4 sRun(float z) { float q = (uT - sLag(z)) / 8.0, k = floor(q), f = q - k; float n = mod(k, 64.0), R = sReach(n, z); return vec4(f < 0.3 ? R * sin(f / 0.3 * 1.5708) : R * (1.0 - 1.15 * pow((f - 0.3) / 0.7, 1.6)), f, n, R); }",
    "float sOne(float d, float R, float a) { if (d > R) return 0.0; float age = (a - 0.3 - 0.7 * pow(max(0.0, 1.0 - d / R) / 1.15, 0.625)) * 8.0; return age > 0.0 ? exp(-age / 10.0) * smoothstep(0.0, 0.5, R - d) : 0.0; }",
    "float sWet(float d, float z, vec4 r) { if (d > 7.5 * uReach) return 0.0; if (r.x > d) return 1.0; return max(sOne(d, r.w, r.y), max(sOne(d, sReach(mod(r.z + 63.0, 64.0), z), r.y + 1.0), sOne(d, sReach(mod(r.z + 62.0, 64.0), z), r.y + 2.0))); }"].join("\n");

  /* ---------------- pictures made here: wind ripples and trodden sand (light directions + height), noise, foam lace ---------------- */
  function perNoise(P, seed) {       // smooth noise that repeats after P cells
    return function (x, y) {
      var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      function h(a, b) { return hash(((a % P) + P) % P + seed, ((b % P) + P) % P + seed * 1.7); }
      return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
    };
  }
  function relief(N, metres, hf, alpha) {     // hf(u, v) in metres of height, u and v in 0..1
    var H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), lo = 1e9, hi = -1e9, i, j, k;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) { var h = H[j * N + i] = hf((i + 0.5) / N, (j + 0.5) / N); if (h < lo) lo = h; if (h > hi) hi = h; }
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var e = 2 * metres / N, gx = (H[j * N + (i + 1) % N] - H[j * N + (i + N - 1) % N]) / e, gz = (H[((j + 1) % N) * N + i] - H[((j + N - 1) % N) * N + i]) / e, l = Math.sqrt(gx * gx + gz * gz + 1);
      k = (j * N + i) * 4; D[k] = 127.5 - gx / l * 127; D[k + 1] = 127.5 - gz / l * 127; D[k + 2] = (H[j * N + i] - lo) / (hi - lo) * 255; D[k + 3] = clamp(alpha((i + 0.5) / N, (j + 0.5) / N), 0, 1) * 255;
    }
    var t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function tex() {
    if (T) return T; var t0 = performance.now();
    var n4 = perNoise(4, 3), n9 = perNoise(9, 17), n40 = perNoise(40, 5), n5 = perNoise(5, 41), n13 = perNoise(13, 23), n30 = perNoise(30, 71), i, dents = [];
    // ripples: crests that wander, fork and fade; steep on the lee side
    var rip = relief(256, 2, function (u, v) {
      var w = v * 18 + (n4(u * 4, v * 4) - 0.5) * 2.6 + (n9(u * 9, v * 9) - 0.5) * 1.1, f = w - Math.floor(w), a = f < 0.68 ? f / 0.68 : (1 - f) / 0.32;
      return a * a * (3 - 2 * a) * 0.011 * (0.45 + 0.75 * n5(u * 5, v * 5)) + n40(u * 40, v * 40) * 0.0022;
    }, function (u, v) { return n4(u * 4, v * 4) * 0.55 + n9(u * 9 + 3, v * 9) * 0.3 + n30(u * 30, v * 30) * 0.15; });
    // trodden: overlapping old footmarks worn round
    for (i = 0; i < 90; i++) { var a = hash(i, 1) * 6.283; dents.push([hash(i, 2), hash(i, 3), Math.cos(a), Math.sin(a), 0.05 + hash(i, 4) * 0.035, 0.35 + hash(i, 5) * 0.8]); }
    function wrap(q) { return q - Math.round(q); }
    var C = 12, cells = []; for (i = 0; i < C * C; i++) { var ci = i % C, cj = (i - ci) / C; cells.push(hash(ci, cj + 90) < 0.3 ? null : [0.1 + 0.8 * hash(ci, cj + 40), 0.1 + 0.8 * hash(ci + 60, cj), 0.4 * hash(ci + 9, cj + 9)]); }
    var tr = relief(256, 2.8, function (u, v) {
      var h = n13(u * 13, v * 13) * 0.02 + n30(u * 30, v * 30) * 0.008 + n40(u * 40, v * 40) * 0.003, wx = (n13(v * 13, u * 13) - 0.5) * 0.07, wz = (n13(u * 13 + 5, v * 13) - 0.5) * 0.07;
      for (var k = 0; k < dents.length; k++) { var q = dents[k], x = wrap(u - q[0]) * 2.8 + wx, z = wrap(v - q[1]) * 2.8 + wz; if (x * x + z * z > 0.12) continue; var l = (x * q[2] + z * q[3]) / (q[4] * 1.9), s = (z * q[2] - x * q[3]) / q[4], r = l * l + s * s; h += q[5] * (r < 1.6 ? -0.02 * (1 - r / 1.6) * (1 - r / 1.6) : 0) + q[5] * 0.004 * Math.exp(-(r - 1.7) * (r - 1.7) * 2.2); }
      return h;
    }, function (u, v) {     // the lace of foam: bubbles from a finger to a hand across, their walls thin and broken, froth inside some
      var x = u * C + (n30(u * 30, v * 30) - 0.5) * 0.5, y = v * C + (n30(v * 30 + 7, u * 30) - 0.5) * 0.5, i0 = Math.floor(x), j0 = Math.floor(y), a = 9, b = 9, c;
      for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { var p = ((i0 + i) % C + C) % C, q = ((j0 + j) % C + C) % C; c = cells[q * C + p]; if (!c) continue; var dx = i0 + i + c[0] - x, dy = j0 + j + c[1] - y, d = Math.sqrt(dx * dx + dy * dy) - c[2]; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      return (1 - sm(0.02, 0.22, b - a)) * (0.35 + 0.9 * n13(u * 13, v * 13)) + 0.42 * n40(u * 40 + 3, v * 40) * n9(u * 9 + 5, v * 9 + 2);
    });
    var tl = new THREE.TextureLoader(); function pic(f) { var t = tl.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
    made += performance.now() - t0; return (T = { rip: rip, tr: tr, sand: LVS.Terrain && LVS.Terrain.scan ? LVS.Terrain.scan("damp_beach_sand") : pic("assets/nature/damp_beach_sand_diff.jpg"), peb: pic("assets/world/sand_diff.jpg") });
  }
  function uniforms() {
    if (!U) { var x = tex(); U = { uT: { value: 0 }, uReach: { value: 1 }, uRain: { value: 0 }, uDrift: { value: 0 }, uDay: { value: 1 }, uSky: { value: new THREE.Color(0.6, 0.7, 0.8) }, uZen: { value: new THREE.Color(0.2, 0.42, 0.75) }, uWind: { value: new THREE.Vector2(1, 0) }, uBlow: { value: 0 }, sRip: { value: x.rip }, sTr: { value: x.tr }, sSand: { value: x.sand }, sPeb: { value: x.peb } }; }
    return U;
  }

  /* ---------------- the sand's own shading, on a standard material ---------------- */
  var DRY = "vec3(0.30, 0.228, 0.148)", AVG = "vec3(0.153, 0.117, 0.074)";
  function material(over) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), V = uniforms();
    if (over) { m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -3; }
    m.onBeforeCompile = function (s) {
      Object.keys(V).forEach(function (k) { s.uniforms[k] = V[k]; });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aS; varying vec3 vSW; varying vec2 vSA;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz; vSA = aS;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW; varying vec2 vSA; uniform float uRain, uDrift, uBlow, uDay; uniform vec3 uSky, uZen; uniform vec2 uWind; uniform sampler2D sRip, sTr, sSand, sPeb;\nvec3 sNW; float sFilm;\n" + WASH)
        .replace("#include <map_fragment>", [
          "{ vec2 p = vSW.xz; float d = vSA.x;",
          "  float m1 = texture2D(sRip, p * 0.0113 + 0.13).a; vec4 rb = texture2D(sRip, vec2(p.y, -p.x) * 0.0437);",
          "  vec3 g = mix(texture2D(sSand, p * 0.29).rgb, texture2D(sSand, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.117 + 0.37).rgb, 0.5);",
          "  g = pow(g / " + AVG + ", vec3(0.85));",
          "  float city = smoothstep(-212.0, -205.0, p.y), wr = d - 6.4 - 0.9 * sin(p.y * 0.21) - (m1 - 0.5) * 3.0;",
          // wet: the last waves, the damp that never quite dries low down, rain
          "  vec4 r = sRun(p.y); float ww = sWet(d, p.y, r), damp = 1.0 - smoothstep(1.0, 6.0, d + (m1 - 0.5) * 3.5);",
          "  float wet = max(ww, damp * 0.62), pool = uRain * smoothstep(0.52, 0.78, m1 * 0.35 + texture2D(sRip, p * 0.13 + 0.3).a * 0.4 + texture2D(sRip, p.yx * 0.41).a * 0.25) * smoothstep(3.0, 7.0, d); sFilm = max(ww, uRain * 0.5 + pool * 0.42);",
          // where people walk the ripples are trodden out
          "  float path = smoothstep(27.0, 19.0, p.x) * city, tread = clamp(max(path, smoothstep(0.56, 0.68, rb.a)) * smoothstep(7.0, 9.5, d), 0.0, 1.0);",
          "  float rk = smoothstep(6.2, 10.0, d) * (1.0 - tread) * mix(0.15, 1.0, smoothstep(0.36, 0.62, m1 * 0.4 + rb.a * 0.6)) * (1.0 - 0.35 * uRain);",
          "  vec2 q = vec2(0.94 * p.x + 0.34 * p.y, 0.94 * p.y - 0.34 * p.x); vec4 r1 = texture2D(sRip, q * 0.62 + vec2(m1, rb.a) * 0.55), r2 = texture2D(sRip, vec2(q.y, q.x) * 0.071 + 0.5), t1 = texture2D(sTr, p * 0.357 + m1 * 0.3);",
          "  vec2 a = (r1.rg * 2.0 - 1.0) * rk * 0.8, b = (r2.rg * 2.0 - 1.0) * 0.5 * smoothstep(5.0, 9.0, d); a = vec2(0.94 * a.x - 0.34 * a.y, 0.94 * a.y + 0.34 * a.x);",
          "  a += b.yx + (t1.rg * 2.0 - 1.0) * tread * 0.95; sNW = vec3(a.x, 0.0, a.y);",
          "  float hh = mix(0.5, r1.b, rk) * mix(1.0, 0.72 + 0.5 * t1.b, tread);",
          "  vec3 c = " + DRY + " * g * (0.74 + 0.52 * m1) * (0.86 + 0.28 * hh); c = mix(c, c * vec3(1.05, 0.98, 0.88), rb.a);",
          // grit and broken shell along the tide line and in patches
          "  float pk = max(exp(-wr * wr * 0.5) * 0.75, smoothstep(0.6, 0.74, 1.0 - m1) * smoothstep(8.0, 12.0, d) * 0.6); if (pk > 0.02) { vec3 pe = texture2D(sPeb, p * 0.41).rgb; c = mix(c, pe * 2.1, pk * smoothstep(0.35, 0.65, rb.a * 0.6 + r2.a * 0.4)); }",
          "  c *= mix(vec3(1.0), vec3(0.47, 0.445, 0.43), wet) * mix(vec3(1.0), vec3(0.62, 0.60, 0.585), uRain * (1.0 - wet)) * (1.0 - 0.18 * pool);",
          "  c = mix(c, c * vec3(0.55, 0.95, 0.95) + vec3(0.0, 0.05, 0.06), smoothstep(0.0, -4.0, d));",
          // a thin drift of dry sand running with the wind
          "  vec2 wd = vec2(dot(p, uWind), dot(p, vec2(-uWind.y, uWind.x))); if (uDrift > 0.01) { float s1 = texture2D(sRip, vec2(wd.x * 0.03 - uBlow * 0.03, wd.y * 0.13)).a, s2 = texture2D(sRip, vec2(wd.x * 0.07 - uBlow * 0.09, wd.y * 0.31 + 0.4)).a; c = mix(c, " + DRY + " * 1.25, smoothstep(0.52, 0.72, s1 * 0.55 + s2 * 0.45) * uDrift * 0.75 * smoothstep(2.0, 6.0, d) * (1.0 - wet * 0.6)); }",
          "  diffuseColor.rgb = c * vSA.y;",
          over ? "  float sp = texture2D(sRip, p * 0.23).a * 0.45 + texture2D(sRip, p.yx * 0.83).a * 0.3 + texture2D(sTr, p * 0.71).b * 0.25; diffuseColor.a = smoothstep(vSA.x - 0.10, vSA.x + 0.07, sp) * 0.97; sFilm *= 0.4;" : "",
          "}"].join("\n"))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.97, 0.27, smoothstep(0.25, 0.95, sFilm));")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec3 nW = (vec4(normal, 0.0) * viewMatrix).xyz; nW = normalize(nW + sNW * (1.0 - 0.88 * sFilm)); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }")
        // a film of water on the sand is a mirror at a low angle: the sky lies in it, and goes as it dries
        .replace("#include <opaque_fragment>", "{ float gl = smoothstep(0.38, 0.95, sFilm); if (gl > 0.003) { vec3 vw = normalize(cameraPosition - vSW), nn = (vec4(normal, 0.0) * viewMatrix).xyz; vec3 rr = reflect(-vw, nn); float fr = 0.05 + 0.85 * pow(1.0 - max(dot(nn, vw), 0.0), 3.2); outgoingLight = mix(outgoingLight, mix(uSky, uZen, pow(clamp(rr.y, 0.0, 1.0), 0.5)) * 0.95, min(fr * gl, 0.8)); } }\n#include <opaque_fragment>");
      if (over) s.fragmentShader = s.fragmentShader.replace("float d = vSA.x;", "float d = 30.0;");
    };
    m.customProgramCacheKey = function () { return "lvs-sand" + (over ? "-over" : ""); };
    return m;
  }
  var mat = null;
  function cityMesh() { build0(); mat = mat || material(); var m = new THREE.Mesh(meshOf(grids.c), mat); m.receiveShadow = true; m.name = "beach"; return m; }
  function northMesh() { build0(); mat = mat || material(); var m = new THREE.Mesh(meshOf(grids.n), mat); m.receiveShadow = true; m.name = "beach-north"; return m; }

  /* ---------------- the wash: a thin sheet of water and foam running up the sand, and the breakers behind it ---------------- */
  var wash = null;
  function washMesh() {
    var D = [-11, -8, -5.5, -3.5, -2, -0.8, 0.3, 1.6, 3, 4.6, 6.4], w = D.length, P = [], A = [], I = [], xe = shoreX(204) - 7;
    function strip(n, put) {
      var k0 = P.length / 3; for (var j = 0; j <= n; j++) for (var i = 0; i < w; i++) { var q = put(j / n, D[i]), a = inland(q[0], q[1]); P.push(q[0], a > 0 ? height(q[0], q[1]) + 0.022 : LEVEL + 0.05 - a * 0.012, q[1]); A.push(a); if (i < w - 1 && j < n) { var k = k0 + j * w + i; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
    }
    strip(332, function (t, d) { var z = Z0 + 5 + (Z1 - 5 - Z0) * t; return [shoreX(z) - d, z]; });
    strip(14, function (t, d) { return [xe + (X0 - xe) * t, Math.min(Z1 + 7, Z1 - 3.2 - d)]; });      // round the south end
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("aD", new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeBoundingSphere();
    var V = uniforms(), u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]); ["uT", "uReach", "sTr", "sRip", "uDay", "uSky"].forEach(function (k) { u[k] = V[k]; });
    var m = new THREE.ShaderMaterial({ uniforms: u, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "attribute float aD; varying float vD; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vD = aD; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}",
      fragmentShader: "varying float vD; varying vec3 vW; uniform float uDay; uniform vec3 uSky; uniform sampler2D sTr, sRip;\n#include <fog_pars_fragment>\n" + WASH + "\nvoid main() {\n" +
        "  vec2 p = vW.xz; vec4 r = sRun(p.y); float d = vD + (texture2D(sRip, p * 0.31).a - 0.5) * 0.75 + (texture2D(sRip, p.yx * 0.9).a - 0.5) * 0.18, in1 = r.x - d; float back = smoothstep(0.3, 1.0, r.y);\n" +
        // how strong the foam is changes along the shore and from wave to wave; the lace rides on the water and is drawn out as it slides back
        "  float al = 0.35 + 0.95 * smoothstep(0.32, 0.66, texture2D(sRip, vec2(p.y * 0.023 + r.z * 0.37, r.z * 0.21)).a); vec2 fp = vec2(p.x * mix(1.0, 0.5, back) + r.x * 0.5, p.y);\n" +
        "  float l1 = texture2D(sTr, fp * 0.47).a, l2 = texture2D(sTr, mat2(0.8, 0.6, -0.6, 0.8) * fp * 0.86 + 0.3).a, fine = texture2D(sTr, p.yx * 1.9 + r.x * 0.2).a, lace = l1 * 0.72 + l2 * 0.5 + fine * 0.12;\n" +
        "  float film = smoothstep(0.0, 0.25, in1) * smoothstep(-1.2, 0.4, vD), w = mix(0.5, 0.2, back) * al + 0.04;\n" +
        // dense and bubbly only at the lip of the running water; behind it the lace thins away to nothing
        "  float lip = smoothstep(0.0, 0.05, in1) * (1.0 - smoothstep(w * 0.35, w, in1)), foam = lip * mix(0.62 + 0.5 * lace, smoothstep(0.15, 0.6, lace) * 0.8, back);\n" +
        "  float thr = mix(0.34, 1.15, clamp(in1 / (mix(2.6, 1.7, back) * al + 0.2), 0.0, 1.0)); foam += film * smoothstep(thr, thr + 0.32, lace) * mix(0.75, 0.5, back) * smoothstep(-0.6, 0.6, vD);\n" +
        // the next wave coming in: a crest that whitens as it breaks, torn foam trailing behind it
        "  float c1 = mix(-12.0, 0.3, r.y) + (texture2D(sRip, p * 0.11).a - 0.5) * 1.1, b1 = c1 - vD, grow = smoothstep(0.15, 0.75, r.y) * (0.4 + 0.6 * al), tr = smoothstep(0.0, 0.12, b1);\n" +
        "  foam += step(vD, 0.6) * grow * tr * ((1.0 - smoothstep(0.12, 0.42, b1)) * (0.4 + 0.75 * lace) + smoothstep(mix(0.3, 1.2, clamp(b1 / 2.4, 0.0, 1.0)), 1.25, lace) * 0.8 * (1.0 - smoothstep(1.2, 2.6, b1)));\n" +
        "  foam += smoothstep(0.6, 1.05, lace) * 0.3 * smoothstep(-6.0, -2.0, vD) * step(vD, 0.0) * smoothstep(0.5, 0.66, texture2D(sRip, p * 0.05 + 0.01 * uT).a);\n" +
        "  vec3 V = normalize(cameraPosition - vW); float F = 0.05 + 0.75 * pow(1.0 - max(V.y, 0.0), 4.0);\n" +
        "  foam = clamp(foam, 0.0, 1.0); float a = film * (0.10 + 0.45 * F); vec3 col = uSky * (0.35 + 0.65 * uDay);\n" +
        "  vec3 fc = vec3(0.95, 0.98, 1.0) * (0.10 + (0.85 + 0.25 * fine) * uDay); col = mix(col, max(fc, col * 1.2 + 0.02), foam); a = max(a, foam * 0.92); if (a < 0.01) discard; gl_FragColor = vec4(col, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}" });
    wash = new THREE.Mesh(g, m); wash.renderOrder = 2; wash.name = "wash"; wash.userData.noEdit = true; wash.raycast = function () {}; return wash;
  }
  // the shallows off the north strip (js/03f-water.js puts its sea there)
  function shallows(matl) {
    function pane(x0, x1, nx, z0, z1, nz) { var g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, -0.09, (z0 + z1) / 2); return g; }
    var g = THREE.BufferGeometryUtils.mergeGeometries([pane(44, 90, 23, -471, -209, 40), pane(20, 42, 11, 199, 235, 18), pane(42, 96, 18, 210, 235, 12)]), P = g.attributes.position, d = new Float32Array(P.count);      // north; and round the city beach's south end
    for (var i = 0; i < P.count; i++) d[i] = depthAt(P.getX(i), P.getZ(i)); g.setAttribute("aDepth", new THREE.BufferAttribute(d, 1));
    var m = new THREE.Mesh(g, matl); m.name = "north-shallows"; m.userData.noEdit = true; m.userData.water = true; return m;
  }
  function depthAt(x, z) { return Math.max(-2, -inland(x, z) * 0.3); }      // (below 0 on land, so the waterline runs where it should between the corners of the sea's big triangles)

  /* ---------------- sand blown over the promenade's edge ---------------- */
  // a drift against the foot of the wall, thin tongues of it out over the paving; at each gap it fills the step and fans out
  function blown() {
    var X = [12.9, 13.8, 14.5, 14.95, 15.25, 15.5, 15.75, 16.2, 16.9], w = X.length, PH = LVS.Physics, Z = [], G = [], P = [], A = [], uv = [], I = [], z, i, j;
    function open(q) { return !PH.resolveCircle(15.8, q, 0.1).hit; }
    for (z = -194; z <= 194; z += open(z) || open(z + 1) || open(z - 1) ? 0.5 : 1.4) { Z.push(z); G.push((open(z) + open(z + 0.6) + open(z - 0.6) + open(z + 1.2) + open(z - 1.2)) / 5); }
    for (j = 0; j < Z.length; j++) for (i = 0; i < w; i++) {
      z = Z[j]; var x = X[i], g = G[j], m = 0.15 + 0.85 * sm(0.25, 0.8, vnoise(z * 0.17, 3) * 0.7 + vnoise(z * 0.6, 8) * 0.3), out = Math.max(0, 15.5 - x), L = (0.45 + 1.1 * m) * (1 - g) + 2.5 * g, y, t;
      if (x <= 15.5) { y = PH.groundY(x, z) + 0.006 + (0.015 + 0.10 * m) * (1 - g) * Math.exp(-out / 0.2) + 0.028 * g * Math.exp(-out / 0.9); t = 0.05 + 0.75 * out / L; }
      else { y = Math.max(PH.groundY(x, z), height(Math.max(16, x), z)) + 0.028 * sm(16.9, 15.9, x) + 0.006; t = i === w - 1 ? 1.1 : -0.1; }
      P.push(x, y, z); uv.push(x, z); A.push(clamp(t, -0.1, 1.1), 1 - 0.3 * (1 - g) * Math.exp(-out / 0.12));
      if (i < w - 1 && j < Z.length - 1 && (i < 5 || g > 0 && G[j + 1] > 0)) { var k = j * w + i; I.push(k, k + w, k + 1, k + w, k + w + 1, k + 1); }
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("aS", new THREE.Float32BufferAttribute(A, 2)); geo.setIndex(I); geo.computeVertexNormals();
    var mesh = new THREE.Mesh(geo, material(true)); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = "blown-sand"; mesh.userData.noEdit = true; mesh.raycast = function () {}; scene.add(mesh);
  }
  // the step from the promenade down to the sand, in the wall's gaps
  function sill(x, z) { return 0.17 + (height(16, z) - 0.17) * clamp((x - 15.5) / 0.45, 0, 1); }

  /* ---------------- the wrack line: shells, weed, twigs and a little litter, only near you ---------------- */
  var wrack = null, wrackZ = 1e9, WN = 9000;
  function wrackAt(z, x) {
    if (!wrack) {
      var g0 = new THREE.BufferGeometry(); ["position", "normal", "color"].forEach(function (k) { var a = new THREE.BufferAttribute(new Float32Array(WN * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g0.setAttribute(k, a); });
      wrack = new THREE.Mesh(g0, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); wrack.name = "wrack"; wrack.userData.noEdit = true; wrack.receiveShadow = true; wrack.raycast = function () {}; scene.add(wrack);
    }
    var on = x > 15 && z < Z1 + 40 && z > Z0 - 40; wrack.visible = on; if (!on || Math.abs(z - wrackZ) < 9) return; wrackZ = z;
    var g = wrack.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, n = 0;
    function tri(a, b, c, col) {
      if (n > WN - 3) return; var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; if (ny < 0) l = -l;
      (ny < 0 ? [a, c, b] : [a, b, c]).forEach(function (q, i) { var k = (n + i) * 3; P[k] = q[0]; P[k + 1] = q[1]; P[k + 2] = q[2]; N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l; var f = q[3] === undefined ? 1 : q[3]; C[k] = col[0] * f; C[k + 1] = col[1] * f; C[k + 2] = col[2] * f; }); n += 3;
    }
    var step = 0.2, j0 = Math.ceil((z - 26) / step), j1 = Math.floor((z + 26) / step);
    for (var j = j0; j <= j1; j++) {
      var r = function (k) { return hash(j, k + 50); }, zz = (j + r(1)) * step; if (zz > Z1 - 16 || zz < Z0 + 8) continue; var heap = vnoise(zz * 0.55, 21) * 0.65 + vnoise(zz * 1.9, 4) * 0.35; if (r(33) > sm(0.40, 0.66, heap) + 0.07) continue; if (LVS.Ferry && LVS.Ferry.pierY && LVS.Ferry.pierY(shoreX(zz) - 6, zz) !== null) continue;
      var line = 6.2 + 0.9 * Math.sin(zz * 0.21) + (vnoise(zz * 0.4, 9) - 0.5) * 1.2, d = r(2) < 0.72 ? line + (r(3) - 0.5) * 0.75 : r(3) < 0.5 ? 1 + r(4) * 5 : line + r(4) * r(4) * 9, xx = shoreX(zz) - d, a = r(5) * 6.283, ca = Math.cos(a), sa = Math.sin(a), y = height(xx, zz) - 0.002, t = r(6), i;
      var at = function (u, h, v, f) { return [xx + u * ca - v * sa, y + h, zz + u * sa + v * ca, f]; };
      if (t < 0.42) {                                             // a shell: a ribbed, domed fan
        var s = 0.018 + r(7) * 0.028, pal = [[0.72, 0.62, 0.5], [0.62, 0.4, 0.32], [0.78, 0.74, 0.68], [0.4, 0.34, 0.32]][Math.floor(r(8) * 4)], hinge = at(0, 0.002, -s, 0.55), mid = [], rim = [];
        for (i = 0; i <= 6; i++) { var b = -1.25 + i * 0.4167, rr = i % 2 ? 1 : 0.93; mid.push(at(Math.sin(b) * s * 0.62, s * 0.42 * rr, -s + Math.cos(b) * s * 1.05, i % 2 ? 1 : 0.7)); rim.push(at(Math.sin(b) * s * 1.05 * rr, 0, -s + Math.cos(b) * s * 1.95 * rr, i % 2 ? 0.85 : 0.6)); }
        for (i = 0; i < 6; i++) { tri(hinge, mid[i], mid[i + 1], pal); tri(mid[i], rim[i], rim[i + 1], pal); tri(mid[i], rim[i + 1], mid[i + 1], pal); }
      } else if (t < 0.9) {                                       // weed: a tangle of curling ribbons; now and then a twig
        var twig = r(9) < 0.25, wc = twig ? [0.2, 0.14, 0.09] : r(8) < 0.6 ? [0.135, 0.085, 0.04] : [0.115, 0.10, 0.045], strands = twig ? 1 : 3;
        for (var q = 0; q < strands; q++) {
          var px = (r(10 + q) - 0.5) * 0.07, pz = (r(14 + q) - 0.5) * 0.07, h2 = r(18 + q) * 6.283, bw = twig ? 0.004 : 0.006 + 0.008 * r(22 + q), len = twig ? 0.055 : 0.035, pv = null;
          for (i = 0; i <= 4; i++) { var L = [at(px - Math.sin(h2) * bw, twig ? 0.008 : 0.003 + 0.018 * r(26 + q * 5 + i), pz + Math.cos(h2) * bw, 0.8 + 0.5 * r(40 + i)), at(px + Math.sin(h2) * bw, 0.002 + (twig ? 0 : 0.01 * r(46 + q * 5 + i)), pz - Math.cos(h2) * bw, 0.7)]; if (pv) { tri(pv[0], pv[1], L[0], wc); tri(pv[1], L[1], L[0], wc); } pv = L; px += Math.cos(h2) * len; pz += Math.sin(h2) * len; h2 += twig ? 0.12 : (r(60 + q * 5 + i) - 0.5) * 2.2; }
        }
      } else if (t < 0.965) {                                     // a pebble
        var sz = 0.012 + 0.022 * r(7), gc = [0.3 + 0.2 * r(8), 0.28 + 0.17 * r(8), 0.25 + 0.14 * r(8)], top = at(0, sz * 0.9, 0, 1); for (i = 0; i < 6; i++) tri(at(Math.cos(i * 1.047) * sz * 1.4, 0, Math.sin(i * 1.047) * sz, 0.6), at(Math.cos(i * 1.047 + 1.047) * sz * 1.4, 0, Math.sin(i * 1.047 + 1.047) * sz, 0.6), top, gc);
      } else {                                                    // litter: a crumpled wrapper, or a bottle top
        var lc = [[0.55, 0.06, 0.05], [0.05, 0.16, 0.42], [0.6, 0.58, 0.55], [0.55, 0.38, 0.04]][Math.floor(r(8) * 4)];
        if (r(9) < 0.5) for (i = 0; i < 8; i++) tri(at(Math.cos(i * 0.785) * 0.016, 0.008, Math.sin(i * 0.785) * 0.016, 0.8), at(Math.cos(i * 0.785 + 0.785) * 0.016, 0.008, Math.sin(i * 0.785 + 0.785) * 0.016, 0.8), at(0, 0.01, 0, 1), lc);
        else { var W = function (a1, b1) { return at((a1 - 1) * 0.045, 0.004 + 0.022 * r(30 + a1 * 3 + b1), (b1 - 1) * 0.03, 0.75 + 0.5 * r(40 + a1 * 3 + b1)); }; for (i = 0; i < 2; i++) for (var e = 0; e < 2; e++) { tri(W(i, e), W(i + 1, e), W(i, e + 1), lc); tri(W(i + 1, e), W(i + 1, e + 1), W(i, e + 1), lc); } }
      }
    }
    g.setDrawRange(0, n); ["position", "normal", "color"].forEach(function (k) { g.attributes[k].needsUpdate = true; }); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(shoreX(z) - 8, 0, z), 34);
  }

  /* ---------------- is there sand here? ---------------- */
  var cache = new Map(), cacheFor = null;
  // on the islands and in the real places the ground under a spot doesn't change: worked out once a metre
  function still(x, z, far) {
    var key = Math.floor(x) * 100003 + Math.floor(z), id = far ? LVS.Bharat.current() : "islands"; if (cacheFor !== id || cache.size > 6000) { cache.clear(); cacheFor = id; }
    var v = cache.get(key); if (v !== undefined) return v; v = null; var cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
    if (far) {                   // Jaipur's and Varanasi's streets: bare sandy earth between the paving
      var P = LVS.Bharat._cur(), i = Math.floor((cx - P.ox + 400) * 2), j = Math.floor((cz - P.oz + 400) * 2);
      if ((P.key === "jaipur" || P.key === "varanasi") && i >= 0 && j >= 0 && i < 1600 && j < 1600 && !P.kind[j * 1600 + i] && !LVS.Physics.resolveCircle(cx, cz, 0.1).hit) v = { soft: 0.16, h: 9, earth: true };
    } else {
      var I = LVS.Islands; if (!I || !I.ready || !I.ready()) return null;      // (not kept: they are still loading)
      var h = I.islandY(cx, cz), hx = I.islandY(cx + 1.5, cz), hz = I.islandY(cx, cz + 1.5), S = LVS.Settlements, L = LVS.IslandLife;
      if (h !== null && h >= I.COAST && hx !== null && hz !== null && !I.roadAt(cx, cz) && !(S && S.ground && S.ground(cx, cz) !== null) && !(I.onBridge && I.onBridge(cx, cz)) && !(LVS.Ferry && LVS.Ferry.pierY && LVS.Ferry.pierY(cx, cz) !== null)) {
        var flat = sm(0.5, 0.25, Math.hypot(hx - h, hz - h) / 1.5), shore = sm(2.1, 1.3, h) * flat, C = L && L.cells && L.cells().CELL, k = C ? L.cellOf(cx, cz) : -1, tan = k >= 0 && C[k] === 1 && !L.inTown(cx, cz) ? 0.6 * flat : 0, s = Math.max(shore, tan);
        if (s > 0.08) v = { soft: s, h: h };
      }
    }
    cache.set(key, v); return v;
  }
  function rain() { return LVS.Climate ? LVS.Climate.wet() : 0; }
  function at(x, z) {
    var wet, soft, d;
    if (z < -2700) { if (!(LVS.Bharat && LVS.Bharat.current())) return null; d = still(x, z, true); if (!d) return null; wet = rain(); return { wet: wet, soft: d.soft * (1 - 0.5 * wet), depth: 0.004 }; }
    if (x > 15.9 && z >= Z0 && z < Z1 && x < 62) {
      if (z > ZC ? x > shoreX(z) + 3 : !north(x, z)) { if (x < 56) return null; }
      else {
        if (z <= ZC && (LVS.Islands && LVS.Islands.onBridge && LVS.Islands.onBridge(x, z) || LVS.Ferry && LVS.Ferry.pierY && LVS.Ferry.pierY(x, z) !== null)) return null;
        d = inland(x, z); wet = d < 0 ? 1 : Math.max(washWet(d, z), 0.62 * sm(6, 1, d)); soft = sm(2.5, 7.5, d);
        if (z > ZC) soft *= (1 - 0.3 * sm(22, 17, x)) * sm(15.8, 16.8, x);                                                       // trodden firmer by the promenade
        var rn = rain(); soft *= 1 - 0.55 * rn; wet = Math.max(wet, 0.9 * rn);
        return { wet: wet, soft: soft, depth: (0.011 + 0.034 * soft) * (z > ZC ? sm(15.8, 16.4, x) : 1) };
      }
    }
    if (z > -212 && x < 56) return null;
    d = still(x, z, false); if (!d) return null; var r2 = rain(); wet = Math.max(sm(0.6, 0.1, d.h), 0.9 * r2); soft = d.soft * (1 - 0.8 * wet);
    return { wet: wet, soft: soft, depth: 0.008 + 0.03 * soft };
  }

  /* ---------------- what the others ask ---------------- */
  function sink(x, z, k) { if (x < 15.9 && z > -212) return 0; var s = at(x, z); return s ? s.depth * (k || 1) : 0; }                      // how much lower feet stand
  function pace(x, z, running) { if (x < 15.9 && z > -212) return 1; var s = at(x, z); return s ? 1 - (running ? 0.35 : 0.25) * s.soft - 0.03 * s.wet * (1 - s.soft) : 1; }      // × your speed
  function spring() { var p = st && st.player, s = p && !p.inVehicle && !(p.lv > 0) ? at(p.x, p.z) : null; return s ? 1 - 0.065 * s.soft : 1; }        // × a jump's take-off
  /* a driven vehicle: the sand drags at it, never quite as hard as its engine pulls (it labours, it is never stuck) */
  function drag(c, v, gas, acc, dt) {
    var m = c.mesh.position, s = at(m.x, m.z); if (!s || Math.abs(v) < 0.02) return v; var k = 0.25 + 0.75 * s.soft, a = k * (1.7 + 0.3 * Math.abs(v)); if (Math.abs(v) < 6) a = Math.min(a, acc * 0.6); if (gas) a = Math.min(a, acc * 0.95);
    return v - Math.sign(v) * Math.min(Math.abs(v), a * dt);
  }
  function grip(c) { var m = c.mesh.position, s = at(m.x, m.z); return s ? 1 - 0.4 * s.soft - 0.12 : 1; }
  function carEdge(z) { return z > -205 && z < 205 ? shoreX(z) - 0.5 : 15; }      // a car may come down through the gaps in the sea wall as far as the water's edge

  /* ---------------- prints: one ring of little tiles that re-light the sand under them ---------------- */
  var N = 1500, NF = 800, S = 14, ring = null, arr = null, next = [0, NF], info = [], stats = { stamped: 0, washed: 0, aged: 0 }, wild = [];
  var KIND = { shoe: 0, bare: 1, tyre: 2, scuff: 3, dent: 4, groove: 5 }, SIZE = [[0.088, 0.19], [0.088, 0.17], [0.17, 0.25], [0.24, 0.42], [0.17, 0.17], [0.075, 0.125]];    // half width, half length of each tile (m)
  var SHOE = [[0, -0.104, 0.034], [0.004, -0.035, 0.026], [0.003, 0.055, 0.043], [-0.007, 0.1, 0.034]];      // x, y, radius
  // height of a print in units of its own depth: −1 at the bottom, a little above 0 on the pushed-up rim. x across, y along (m)
  function printH(kind, x, y, crisp) {
    var e = crisp ? 0.005 : 0.012, inn, r, h, n = (hash(Math.round(x * 700), Math.round(y * 700)) - 0.5) * (crisp ? 0.02 : 0.03) + (vnoise(x * 90 + 5, y * 90 + kind * 9) - 0.5) * (crisp ? 0.08 : 0.16);
    function dish(dist, deep) { return -deep * sm(e, -e * 1.4, dist) + (crisp ? 0.16 : 0.42) * Math.exp(-Math.pow((dist - e * 1.9) / (e * 1.5), 2)); }      // dist < 0 inside
    if (kind === 0) {
      inn = 1; SHOE.forEach(function (q, i) {        // round pads run together: heel, arch, ball, toe
        var p = SHOE[i + 1]; if (!p) return; var dx = p[0] - q[0], dy = p[1] - q[1], t = clamp(((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - q[0] - dx * t, y - q[1] - dy * t) - q[2] - (p[2] - q[2]) * t;
        var b = clamp(0.5 + 0.5 * (inn - d) / 0.012, 0, 1); inn = inn + (d - inn) * b - 0.012 * b * (1 - b);
      });
      h = dish(inn, y > -0.06 && y < 0.015 ? 0.8 : 1);
      if (inn < -0.004 && crisp) h += 0.28 * (Math.sin(y * 420 + Math.abs(x) * 160) > 0.2 ? 1 : 0) * (y > -0.05 && y < 0.02 ? 0.3 : 1);
    } else if (kind === 1) {
      inn = 1; [[0, -0.088, 0.030, 0.036], [0.012, -0.03, 0.017, 0.055], [0.003, 0.04, 0.041, 0.034], [-0.024, 0.096, 0.013, 0.016], [-0.003, 0.101, 0.009, 0.012], [0.013, 0.096, 0.008, 0.011], [0.027, 0.087, 0.0075, 0.010], [0.039, 0.075, 0.007, 0.009]].forEach(function (q) { r = Math.hypot((x - q[0]) / q[2], (y - q[1]) / q[3]); inn = Math.min(inn, (r - 1) * Math.min(q[2], q[3])); });
      e *= 0.7; h = dish(inn, 1);
    } else if (kind === 2) {
      inn = Math.abs(x) - 0.095; h = dish(inn, 0.9); if (inn < -0.006) h += (crisp ? 0.42 : 0.2) * sm(-0.1, 0.5, Math.sin((y * 16 + Math.abs(x) * 9) * 6.2832)) * (Math.abs(x) > 0.012 ? 1 : 0);
      n = (vnoise(x * 60 + 3, Math.abs(y) * 60) - 0.5) * 0.3;
    } else if (kind === 3) {
      r = Math.hypot(x / 0.18, y / 0.33) + (vnoise(x * 14, y * 9) - 0.5) * 0.5; h = -0.8 * sm(1.02, 0.45, r) * (0.65 + 0.7 * vnoise(x * 55, y * 5)) + 0.4 * Math.exp(-Math.pow((r - 1.02) / 0.13, 2)); n *= 1.6;
    } else if (kind === 4) { r = Math.hypot(x, y) / 0.1; h = -sm(1, 0.1, r) + 0.42 * Math.exp(-Math.pow((r - 1.15) / 0.2, 2)); }
    else { r = Math.abs(x) / 0.035; h = -0.85 * sm(1, 0.1, r) + 0.35 * Math.exp(-Math.pow((r - 1.2) / 0.25, 2)); n = (vnoise(x * 80 + 3, Math.abs(y) * 80) - 0.5) * 0.3; }
    return h + n * (inn === undefined ? sm(1.5, 1, r) : sm(0.03, 0.002, inn));
  }
  function atlas() {
    var C = 96, W = C * 6, H = C * 2, D = new Uint8Array(W * H * 4), h = new Float32Array(C * C);
    for (var row = 0; row < 2; row++) for (var k = 0; k < 6; k++) {
      var hw = SIZE[k][0], hl = SIZE[k][1], deep = row ? 0.011 : 0.026, i, j;
      for (j = 0; j < C; j++) for (i = 0; i < C; i++) h[j * C + i] = printH(k, ((i + 0.5) / C * 2 - 1) * hw, ((j + 0.5) / C * 2 - 1) * hl, !!row);
      for (j = 0; j < C; j++) for (i = 0; i < C; i++) {
        var gx = (h[j * C + Math.min(C - 1, i + 1)] - h[j * C + Math.max(0, i - 1)]) * deep / (4 * hw / C), gy = (h[Math.min(C - 1, j + 1) * C + i] - h[Math.max(0, j - 1) * C + i]) * deep / (4 * hl / C), l = Math.sqrt(1 + gx * gx + gy * gy);
        var u = Math.abs((i + 0.5) / C * 2 - 1), v = k === 2 || k === 5 ? 0 : Math.abs((j + 0.5) / C * 2 - 1), a = sm(0.98, 0.8, u) * sm(0.98, 0.84, v), o = ((row * C + j) * W + k * C + i) * 4;
        D[o] = 127.5 - gx / l * 127; D[o + 1] = 127.5 - gy / l * 127; D[o + 2] = clamp(h[j * C + i] * 0.5 + 0.5, 0, 1) * 255; D[o + 3] = a * 255;
      }
    }
    var t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function makeRing() {
    var g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 0;
    arr = new THREE.InstancedInterleavedBuffer(new Float32Array(N * S), S, 1); arr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("a0", new THREE.InterleavedBufferAttribute(arr, 4, 0)); g.setAttribute("a1", new THREE.InterleavedBufferAttribute(arr, 4, 4)); g.setAttribute("a2", new THREE.InterleavedBufferAttribute(arr, 4, 8)); g.setAttribute("a3", new THREE.InterleavedBufferAttribute(arr, 2, 12));
    // the tile multiplies what is already drawn (0.5 leaves it alone): light on the raised side, dark in the hollow
    var m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSunI: { value: 1 }, uFog: { value: 0.0012 }, uDim: { value: 0 }, tA: { value: atlas() } },
      vertexShader: "attribute vec4 a0, a1, a2; attribute vec2 a3; uniform float uNow, uFog; varying vec2 vU; varying vec3 vR, vF, vN; varying float vK, vS, vW;\nvoid main() { vec3 F = vec3(sin(a0.w), 0.0, cos(a0.w)), R = vec3(F.z, 0.0, -F.x); R.y = a2.w * R.x + a3.x * R.z; F.y = a2.w * F.x + a3.x * F.z;\n" +
        " vec3 w = a0.xyz + R * position.x * abs(a1.x) + F * position.z * a1.y; vR = R * sign(a1.x); vF = F; vN = normalize(vec3(-a2.w, 1.0, -a3.x)); vU = vec2(position.x * sign(a1.x), position.z); vK = a1.z; vW = a1.w;\n" +
        " float dist = distance(w, cameraPosition), age = uNow - a3.y; vS = a2.z * clamp((a2.x - uNow) / a2.y, 0.0, 1.0) * (1.0 - smoothstep(35.0, 60.0, dist)) * exp(-uFog * uFog * dist * dist);\n" +
        " if (vS <= 0.003 || age < -0.5) w = vec3(0.0, -1e4, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }",
      fragmentShader: "varying vec2 vU; varying vec3 vR, vF, vN; varying float vK, vS, vW; uniform sampler2D tA; uniform vec3 uSun; uniform float uSunI, uDim;\nvoid main() { vec2 q = clamp(vU * 0.5 + 0.5, 0.012, 0.988); vec2 u = vec2((vK + q.x) / 6.0, q.y * 0.5); vec4 t = mix(texture2D(tA, u), texture2D(tA, u + vec2(0.0, 0.5)), vW);\n" +
        " vec2 g = (t.rg * 2.0 - 1.0) * 1.25; vec3 n = normalize(vN + vR * g.x + vF * g.y); float amb = 0.34, l0 = amb + uSunI * max(dot(vN, uSun), 0.0), l1 = amb * (1.0 + 0.5 * dot(n.xz, vec2(0.3, -0.5))) + uSunI * max(dot(n, uSun), 0.0);\n" +
        " float h = t.b * 2.0 - 1.0, k = l1 / l0 * (1.0 - (0.34 + 0.34 * uDim) * clamp(-h, 0.0, 1.0)) * (1.0 + (0.06 + 0.7 * uDim) * clamp(h, 0.0, 1.0)); k = pow(max(k, 0.02), 0.4545); gl_FragColor = vec4(vec3(0.5) + vec3(clamp(k, 0.25, 1.4) * 0.5 - 0.5) * t.a * vS, 1.0); }" });
    ring = new THREE.Mesh(g, m); ring.frustumCulled = false; ring.renderOrder = 1; ring.name = "sand-prints"; ring.userData.noEdit = true; ring.raycast = function () {}; ring.visible = false; scene.add(ring);
  }
  /* o: { kind, x, z, yaw, left, s size ×, w width ×, len metres (tyres), k strength, life } */
  function stamp(o) {
    var s = o.at || at(o.x, o.z); if (!s || !scene) return -1; if (!ring) makeRing();
    var home = o.z > Z0 - 1 && o.x < 62 && (o.z > ZC || north(o.x, o.z)), d = home ? inland(o.x, o.z) : 99; if (home && d < Math.max(0.2, run(o.z))) return -1;      // under water
    var kind = KIND[o.kind] === undefined ? 0 : KIND[o.kind], part = kind === 2 ? 1 : 0, i = next[part], z = SIZE[kind], life = o.life || (kind === 2 ? 150 : 100), y, gx, gz, G = LVS.Physics.groundY, k = i * S, A = arr.array;
    next[part] = part ? (i + 1 >= N ? NF : i + 1) : (i + 1 >= NF ? 0 : i + 1);
    if (home) { y = height(o.x, o.z); gx = (height(o.x + 0.15, o.z) - height(o.x - 0.15, o.z)) / 0.3; gz = (height(o.x, o.z + 0.15) - height(o.x, o.z - 0.15)) / 0.3; }
    else { y = G(o.x, o.z); gx = clamp((G(o.x + 0.3, o.z) - G(o.x - 0.3, o.z)) / 0.6, -0.6, 0.6); gz = clamp((G(o.x, o.z + 0.3) - G(o.x, o.z - 0.3)) / 0.6, -0.6, 0.6); }
    if (!isFinite(y + gx + gz + o.yaw)) return -1;
    var w = clamp(s.wet * 1.3 - 0.15, 0, 1), str = (o.k || 1) * (0.45 + 0.55 * Math.max(s.soft, w * 0.9)) * (s.depth < 0.006 ? 0.55 : 1), sc = o.s || 1, hw = z[0] * sc * (o.w || 1);
    [o.x, y + (home ? 0.006 : 0.025), o.z, o.yaw, o.left ? -hw : hw, o.len ? o.len / 2 : z[1] * sc, kind, w, now + life, life * 0.55, str, gx, gz, now].forEach(function (v, q) { A[k + q] = v; });
    arr.addUpdateRange(k, S); arr.needsUpdate = true; ring.visible = true; ring.geometry.instanceCount = Math.max(ring.geometry.instanceCount, i + 1);
    info[i] = { x: o.x, z: o.z, d: d, kind: o.kind, t: now, end: now + life, who: o.who, left: !!o.left, yaw: o.yaw }; stats.stamped++; return i;
  }
  function kill(i, dt) { arr.array[i * S + 8] = now + dt; arr.array[i * S + 9] = dt; arr.addUpdateRange(i * S, S); arr.needsUpdate = true; info[i] = null; }
  var sweepI = 0;
  function sweep() {        // a third of the ring each frame: waves wipe, old ones go
    if (!ring) return; var n = ring.geometry.instanceCount;
    for (var c = 0; c < Math.ceil(n / 3); c++) { var i = sweepI++ % n, q = info[i]; if (!q) continue; if (now >= q.end) { info[i] = null; stats.aged++; } else if (q.d < 7 && run(q.z) > q.d + 0.1) { kill(i, 0.35); stats.washed++; } }
  }
  function prints() { return info.filter(function (q) { return q && now < q.end; }); }

  /* ---------------- sand in the air: kicked up, thrown by tyres, lifted by the wind ---------------- */
  var PN = 220, dust = null, D = [], di = 0, alive = 0;
  function makeDust() {
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); g.setAttribute("q", new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
    for (var i = 0; i < PN; i++) D.push({ t: 1, life: 0 });
    // a cloud: lit on the side the sun is on, darker on the other, ragged; a grain (seed below 0): small, solid
    dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 600 }, lit: { value: 1 }, uS: { value: new THREE.Vector3(0, 1, 0) }, sRip: { value: tex().rip } },
      vertexShader: "attribute vec3 q; uniform float px; varying float a, sd; void main() { vec4 v = viewMatrix * vec4(position, 1.0); sd = q.z; a = q.y * smoothstep(0.3, 1.2, -v.z); gl_Position = q.y > 0.0 ? projectionMatrix * v : vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = clamp(px * q.x / max(0.3, -v.z), sd < 0.0 ? 1.6 : 1.0, 420.0); }",
      fragmentShader: "varying float a, sd; uniform float lit; uniform vec3 uS; uniform sampler2D sRip; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), k = a; vec3 c = vec3(0.30, 0.23, 0.15); if (sd < 0.0) { if (r > 1.0) discard; } else { float n = texture2D(sRip, gl_PointCoord * 0.3 + sd).a * 0.6 + texture2D(sRip, gl_PointCoord * 0.9 + sd).a * 0.4; k *= smoothstep(1.0, 0.15, r + (n - 0.5) * 1.5); vec3 nn = vec3(p.x, -p.y, sqrt(max(0.0, 1.0 - r * r))); c = vec3(0.70, 0.60, 0.46) * clamp(0.80 + 0.45 * dot(nn, uS) + (n - 0.5) * 0.3, 0.62, 1.3); } if (k < 0.01) discard; gl_FragColor = vec4(c * lit, k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
    dust.frustumCulled = false; dust.visible = false; dust.renderOrder = 18; dust.name = "sand-dust"; dust.userData.noEdit = true; dust.raycast = function () {}; scene.add(dust);
  }
  function puff(x, y, z, n, k, vx, vz) {     // n puffs, k how hard; vx, vz the way they are thrown; with every puff a few grains
    if (!scene) return; if (!dust) makeDust();
    for (var i = 0; i < n * 2; i++) {
      var a = Math.random() * 6.283, grain = i >= n, s = (0.2 + Math.random() * 0.7) * k, q = D[di++ % PN], th = 0.5 + 0.7 * Math.random(); q.x = x + Math.cos(a) * 0.07; q.y = y + 0.03; q.z = z + Math.sin(a) * 0.07; q.t = 0; q.f = y; q.sd = grain ? -1 : Math.random();
      q.vx = Math.cos(a) * s + (vx || 0) * th; q.vz = Math.sin(a) * s + (vz || 0) * th;
      if (grain) { q.vy = (1.1 + Math.random() * 1.3) * k; q.life = 0.35 + 0.3 * Math.random(); q.s = 0.012 + 0.014 * Math.random(); q.a = 0.95; q.g = 9.8; }
      else { q.vy = (0.9 + Math.random() * 0.9) * k; q.life = 0.75 + Math.random() * 0.6; q.s = 0.26 + 0.18 * Math.random(); q.a = 0.85; q.g = 1.5; }
    }
  }
  function drift(W, dt) {     // the wind lifting it off the dry sand around you
    var p = st.player, k = uniforms().uDrift.value; if (k < 0.05 || Math.random() > dt * 26 * k) return; var a = Math.random() * 6.283, r = 2 + Math.random() * 11, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, s = at(x, z); if (!s || s.soft < 0.5) return;
    if (!dust) makeDust(); var q = D[di++ % PN], y = LVS.Physics.groundY(x, z); q.x = x; q.y = y + 0.05; q.z = z; q.vx = W.x * 0.7; q.vz = W.z * 0.7; q.vy = 0.12; q.t = 0; q.life = 1.1; q.s = 0.35 + Math.random() * 0.4; q.a = 0.2; q.g = 0.05; q.f = y; q.sd = Math.random();
  }
  function stepDust(dt) {
    if (!dust) return; alive = 0; var P = dust.geometry.attributes.position.array, Q = dust.geometry.attributes.q.array, W = LVS.Climate ? LVS.Climate.wind() : { x: 0, z: 0 };
    for (var i = 0; i < PN; i++) { var q = D[i]; if (q.t >= q.life) { Q[i * 3 + 1] = 0; continue; } alive++; q.t += dt; q.vy -= q.g * dt; var gr = q.sd < 0, f = Math.pow(gr ? 0.6 : 0.09, dt); if (!gr) q.vy *= Math.pow(0.2, dt); q.vx = W.x * 0.3 * (1 - f) + q.vx * f; q.vz = W.z * 0.3 * (1 - f) + q.vz * f; q.x += q.vx * dt; q.y = Math.max(q.f + 0.01, q.y + q.vy * dt); q.z += q.vz * dt; var u = Math.min(1, q.t / q.life); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Q[i * 3] = gr ? q.s : q.s * (0.6 + 2.3 * Math.sqrt(u)); Q[i * 3 + 1] = q.a * (gr ? 1 : (1 - u) * Math.min(1, u * 8 + 0.3)); Q[i * 3 + 2] = q.sd; }
    dust.visible = alive > 0; if (!alive && !dust.userData.dirty) return; dust.userData.dirty = alive > 0; dust.geometry.attributes.position.needsUpdate = dust.geometry.attributes.q.needsUpdate = true;
    dust.material.uniforms.px.value = st.renderer.domElement.height; dust.material.uniforms.lit.value = 0.1 + 0.95 * uniforms().uDay.value; var sun = LVS.World.sun(); if (sun) dust.material.uniforms.uS.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(st.camera.matrixWorldInverse);
  }

  /* ---------------- whose feet ---------------- */
  var feet = new WeakMap(), v1 = null, v2 = null;
  function findFeet(root, rig) {
    var F = { L: null, R: null }, B = rig && rig.bones;
    if (B && B[19] && B[20] && B[19].isBone) { F.L = [B[19], B[21]]; F.R = [B[20], B[22]]; return F; }
    root.traverse(function (o) { if (!o.isBone || !/foot|ankle/i.test(o.name) || /toe|end|ik|ctrl|roll/i.test(o.name)) return; var l = /left|(^|[^a-z])l([^a-z]|$)|_l$|\.l$|L$/.test(o.name), k = l ? "L" : "R"; if (!F[k]) F[k] = [o, o.children.filter(function (c) { return c.isBone; })[0]]; });
    return F.L && F.R ? F : null;
  }
  // the clothes she has on say whether there are shoes (js/05b-wardrobe.js); a body with nothing to take off keeps its own
  function shod(rig) { return !rig || !rig._cloth || rig._cloth.some(function (c) { return c.userData.pieceKind === "shoes"; }); }
  // where a sole is now, and which way it points: { x, z, h: the ankle's height, yaw }
  function sole(B, yaw, hs) {
    v1 = v1 || new THREE.Vector3(); v2 = v2 || new THREE.Vector3(); B[0].getWorldPosition(v1); var y = yaw;
    if (B[1]) { B[1].getWorldPosition(v2); if (Math.hypot(v2.x - v1.x, v2.z - v1.z) > 0.03) { y = Math.atan2(v2.x - v1.x, v2.z - v1.z); if (Math.cos(y - yaw) < 0.3) y = yaw; } }
    return { x: v1.x + Math.sin(y) * 0.075 * hs, z: v1.z + Math.cos(y) * 0.075 * hs, h: v1.y, yaw: y };
  }
  // one person for one frame: b = { root, rig, x, z, y, yaw, run, lying, seed }
  function walker(key, b, dt) {
    var W = feet.get(key), p0 = [b.x, b.z];
    if (!W || W.root !== b.root) { feet.set(key, W = { root: b.root, x: b.x, z: b.z, F: b.root ? findFeet(b.root, b.rig) : null, L: { rest: 9, still: 0, lx: 1e9, lz: 1e9 }, R: { rest: 9, still: 0, lx: 1e9, lz: 1e9 }, since: 0, odd: false, lie: false, lx: b.x, lz: b.z, bare: false, bt: 0, n: 0 }); }
    var mv = Math.hypot(b.x - W.x, b.z - W.z), jump = mv > 3, p0x = W.x, p0z = W.z; W.x = b.x; W.z = b.z; if (jump) { W.since = 0; W.lx = b.x; W.lz = b.z; return; }
    var s = at(b.x, b.z); if (!s) { W.since = 0; W.lie = b.lying; return; }
    if ((W.bt -= dt) < 0) { W.bt = 3; W.bare = !shod(b.rig); }
    var hs = b.root ? clamp(b.root.scale.y / 0.97, 0.4, 1.3) : 1;
    // fallen, sliding or rolling: a scuff as long as the body, and more as it moves
    if (b.lying) { if (!W.lie || Math.hypot(b.x - W.lx, b.z - W.lz) > 0.4) { var by = b.yaw, c = b.back ? -0.8 : 0; stamp({ kind: "scuff", x: b.x + Math.sin(by) * c * hs, z: b.z + Math.cos(by) * c * hs, yaw: by, s: 1.9 * hs, w: 0.75, k: 1.1, at: s, who: b.id }); W.lx = b.x; W.lz = b.z; if (!W.lie) puff(b.x, b.y, b.z, 14, 1.3); } W.lie = true; return; }
    W.lie = false; W.since += mv;
    function put(side, x, z, yaw, k) {
      var q = at(x, z); if (!q) return; var l = side === "L"; W[side].lx = x; W[side].lz = z; W.since = 0; W.lx = x; W.lz = z; W.odd = l; W.n++;
      stamp({ kind: W.bare ? "bare" : "shoe", x: x, z: z, yaw: yaw, left: l, s: hs * (b.run ? 1.08 : 1), w: b.run ? 1.08 : 1, k: k || (b.run ? 1.2 : 1), at: q, who: b.id });
      if (b.run && q.soft > 0.3) puff(x, b.y + 0.06, z, 7, 1.05, -Math.sin(b.yaw) * 1.1, -Math.cos(b.yaw) * 1.1);
      if (b.step) b.step(q);
    }
    if (W.F && b.near && dt < 0.12) {
      // a swinging foot goes ahead faster than the body; the moment it stops on the sand while the body goes on, it has been put down
      var bv = mv / dt, ux = mv > 1e-4 ? (b.x - p0x) / mv : 0, uz = mv > 1e-4 ? (b.z - p0z) / mv : 0;
      ["L", "R"].forEach(function (k) {
        var f = W[k], q = sole(W.F[k], b.yaw, hs), fresh = f.px === undefined, fx = fresh ? 0 : (q.x - f.px) / dt, fz = fresh ? 0 : (q.z - f.pz) / dt, h = q.h - b.y, v = fx * ux + fz * uz, all = Math.hypot(fx, fz); f.px = q.x; f.pz = q.z; if (fresh) return;
        f.rest = Math.min(h, f.rest + dt * 0.05); f.still = all < 0.25 ? f.still + dt : 0;
        if (bv > 0.4) { if (v > bv * 1.15) { f.swing = true; f.low = 1e9; return; } if (!f.swing || h > f.rest + 0.07) return; if (v > bv * 0.3 && v < f.low) { f.low = v; return; } }      // (still slowing down: a frame more)
        else if (f.still < 0.12 || h > f.rest + 0.04 || Math.hypot(q.x - f.lx, q.z - f.lz) < 0.16) return;         // standing: once in each new place
        f.swing = false; put(k, q.x, q.z, q.yaw, b.landed ? 1.5 : 0);
      });
      return;
    }
    // no feet to follow (far off, or a simple body, or frames too slow to catch the step): left and right by the length of a stride
    var str = (b.run ? 1.15 : 0.68) * hs; if (W.since >= str) { var side = W.odd ? "R" : "L", o = (W.odd ? -1 : 1) * 0.085 * hs; put(side, p0[0] + Math.cos(b.yaw) * o, p0[1] - Math.sin(b.yaw) * o, b.yaw); }
  }

  /* ---------------- wheels ---------------- */
  function wheels(c, dt, cx, cz) {
    var m = c.mesh.position, V = c._sandW; if (Math.abs(m.x - cx) + Math.abs(m.z - cz) > 90 || m.x < 15 && m.z > -212) { c._sandW = null; return; }
    var fp = LVS.Vehicles.footprint ? LVS.Vehicles.footprint(c) : { hx: 0.8, hz: 2, cz: 0 }, s = at(m.x, m.z); if (!s) { c._sandW = null; return; }
    var hw = Math.max(0.45, fp.hx * 0.82), back = fp.cz - fp.hz * 0.62, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), P = [-1, 1].map(function (q) { return [m.x + sy * back + cy * q * hw, m.z + cy * back - sy * q * hw]; });
    if (!V) { c._sandW = { P: P, t: 0 }; return; }
    for (var i = 0; i < 2; i++) {
      var a = V.P[i], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.48) continue; if (l > 6) { V.P[i] = b; continue; }
      var n = Math.max(1, Math.round(l / 0.5)); for (var k = 0; k < n; k++) stamp({ kind: "tyre", x: a[0] + dx * (k + 0.5) / n, z: a[1] + dz * (k + 0.5) / n, yaw: Math.atan2(dx, dz), len: l / n * 1.03, w: c.auto ? 0.6 : 1, k: 1.15, who: c });
      V.P[i] = b;
    }
    // tyres pulling hard, or going fast, throw a tail of it up behind
    var av = Math.abs(c.speed), pull = c.isPlayer && (st.gas || st.keys && st.keys.KeyW) ? Math.max(0, 1 - av / 12) : 0; V.t += dt * (av * 0.9 + pull * 11) * s.soft;
    if (V.t > 1) { V.t = Math.min(1, V.t - 1); P.forEach(function (q) { puff(q[0], m.y, q[1], 2, 1 + Math.min(1.1, av * 0.07) + pull * 0.7, -sy * (av * 0.12 + pull * 3.5), -cy * (av * 0.12 + pull * 3.5)); }); }
  }

  /* ---------------- loose things (js/03v-climate.js LVS.Props, the ball of js/06z-skills.js) ---------------- */
  // touching down with vy: how lively the bounce is (×), how much harder it is to roll (m/s² more), how far it settles in
  function loose(o, r, vy) {
    if (o.x < 15.9 && o.z > -212) return null; var s = at(o.x, o.z); if (!s || s.depth < 0.006) return null; var k = clamp(s.soft + 0.25 * (1 - s.soft), 0, 1), sp = Math.hypot(o.vx || 0, o.vz || 0), sc = clamp(r / 0.1, 0.5, 2.2);
    if (vy < -1.2) { stamp({ kind: "dent", x: o.x, z: o.z, yaw: 0, s: sc, k: Math.min(1.2, 0.5 - vy * 0.12), at: s }); if (s.soft > 0.3 && vy < -2.5) puff(o.x, o.y - r, o.z, 5, 0.7); o._sx = o.x; o._sz = o.z; }
    else if (sp > 0.25) { var dx = o.x - (o._sx === undefined ? o.x - 9 : o._sx), dz = o.z - (o._sz === undefined ? o.z : o._sz), l = Math.hypot(dx, dz); if (l > 0.24) { if (l < 0.8) stamp({ kind: "groove", x: o.x - dx / 2, z: o.z - dz / 2, yaw: Math.atan2(dx, dz), len: l * 1.04, w: sc, k: 0.9, at: s }); o._sx = o.x; o._sz = o.z; } }
    return { e: 0.45 - 0.33 * k, roll: 5.2 * k, sink: Math.min(r * 0.35, s.depth * 0.6) };
  }

  /* ---------------- each frame ---------------- */
  var ready = false, air = null, ms = 0, made = 0;
  function start() {
    ready = true; build0(); blown();
  }
  function update(dt) {
    if (!st || !scene) return; var t0 = performance.now(), p = st.player, C = LVS.Climate, V = uniforms(), W = C ? C.wind() : { x: 0, z: 0, s: 0 }, wet = rain(); if (!ready) start();
    now = st.elapsed; reachK += (clamp(0.86 + W.s * 0.03, 0.86, 1.2) - reachK) * Math.min(1, dt * 0.2);
    V.uT.value = now % (WT * 64); V.uReach.value = reachK; V.uRain.value = wet; var dk = clamp((W.s - 4.5) / 6, 0, 1) * (1 - Math.min(1, wet * 2)); V.uDrift.value += (dk - V.uDrift.value) * Math.min(1, dt); V.uBlow.value = (V.uBlow.value + W.s * dt) % 3000; if (W.s > 0.01) V.uWind.value.set(W.x / W.s, W.z / W.s);
    var oc = st.worldRefs && st.worldRefs.ocean && st.worldRefs.ocean.material.uniforms; if (oc && oc.uDay) { V.uDay.value = oc.uDay.value * (C ? 1 - 0.5 * C.gloom() : 1); V.uSky.value.copy(oc.uHorizon.value); V.uZen.value.copy(oc.uZenith.value).lerp(oc.uHorizon.value, Math.max(wet, C ? C.gloom() : 0)); }
    if (ring) { var u = ring.material.uniforms, sun = LVS.World.sun(); u.uNow.value = now; if (sun) { u.uSun.value.copy(sun.position).sub(sun.target.position).normalize(); u.uSunI.value = sun.intensity / (1.55 * Math.PI); } u.uFog.value = scene.fog ? scene.fog.density : 0; u.uDim.value = Math.max(wet * 0.9, 1 - V.uDay.value); }
    var c = p.inVehicle, px = c ? c.mesh.position.x : p.x, pz = c ? c.mesh.position.z : p.z; wrackAt(pz, px);
    // you
    if (!c && !p.swim && !p.ferry && !p.climbing && !(p.lv > 0) && !st.away) {
      if (p.onGround) {
        var on = at(p.x, p.z), hr = p.humanRig, me = LVS.Fight && LVS.Fight._me, landed = !!air && air.v < -2;
        if (landed && on) { st._sandLand = { t: now + 0.1, k: 1.5 }; puff(p.x, p.y + on.depth, p.z, Math.min(16, 5 + Math.round(-air.v * 1.6)), 1 + Math.min(1.2, -air.v * 0.12)); }
        // both feet pressed in deep, where they came down (a moment later, when the legs have straightened)
        if (st._sandLand && now >= st._sandLand.t) { st._sandLand = null; if (on && p.root) { var FW = feet.get(p), FF = FW && FW.root === p.root ? FW.F : findFeet(p.root, hr ? null : p.rig), fs = clamp(p.root.scale.y / 0.97, 0.4, 1.3); ["L", "R"].forEach(function (k) {
          var l = k === "L", q = FF ? sole(FF[k], p.yaw, fs) : { x: p.x + Math.cos(p.yaw) * (l ? 0.1 : -0.1), z: p.z - Math.sin(p.yaw) * (l ? 0.1 : -0.1), h: p.y, yaw: p.yaw }; if (q.h > p.y + 0.22) return;
          stamp({ kind: FW && FW.bare ? "bare" : "shoe", x: q.x, z: q.z, yaw: q.yaw, left: l, s: fs, w: 1.12, k: 1.5, who: "you" }); if (FW) { FW[k].lx = q.x; FW[k].lz = q.z; } }); } }
        air = null; if (on || feet.has(p)) walker(p, { id: "you", root: p.root, rig: hr ? null : p.rig, x: p.x, z: p.z, y: p.y, yaw: p.yaw, run: st._sandRun, near: true, lying: !!(me && me.down) || !!p._lying }, dt);
      } else air = { v: p.vy };
    } else air = null;
    // the others, near you
    var n = 0, far2 = 900;
    (st.residents || []).forEach(function (R) { if (n > 14 || !R.root || !R.root.visible || R.played || R.ride || R.swim || R.x < 15.9 && R.z > -212) return; var d2 = (R.x - px) * (R.x - px) + (R.z - pz) * (R.z - pz); if (d2 > far2 || R.lie || R.seatH) return; n++; walker(R, { id: R.id || R.first, root: R.root, rig: R.rig, x: R.x, z: R.z, y: R.y, yaw: R.yaw, run: (R.ctlSpeed || R.speed || 0) > 2.6, near: d2 < 300, lying: (R.ctlLie || 0) > 0.7, back: true }, dt); });
    (st.peds || []).forEach(function (q) { if (n > 14 || q.off && !q.ko || !q.mesh || !q.mesh.visible || q.kind !== "walk" || q.x < 15.9 && q.z > -212) return; var d2 = (q.x - px) * (q.x - px) + (q.z - pz) * (q.z - pz); if (d2 > far2) return; n++; walker(q, { id: q.name, root: q.mesh, rig: q.cust ? q.cust.rig : null, x: q.x, z: q.z, y: q.mesh.position.y, yaw: q.mesh.rotation.y, run: Math.hypot(q.vx || 0, q.vz || 0) > 2.6, near: d2 < 300, lying: !!q.ko, back: true }, dt); });
    (st.cars || []).forEach(function (q) { if (q.mesh && !q.sunk && !q.onFerry) wheels(q, dt, px, pz); });
    sweep(); drift(W, dt); stepDust(dt); ms += (performance.now() - t0 - ms) * 0.05;
  }
  function init(state) { st = state; scene = st.scene; var t = performance.now(); makeRing(); made += performance.now() - t; }

  return { at: at, height: height, inland: inland, north: north, sink: sink, pace: pace, spring: spring, drag: drag, grip: grip, carEdge: carEdge, loose: loose, stamp: stamp, puff: puff, run: run, washWet: washWet,
    cityMesh: cityMesh, northMesh: northMesh, washMesh: washMesh, shallows: shallows, depthAt: depthAt, sill: sill, ripples: function () { return tex().rip; }, uniforms: uniforms, init: init, update: update, prints: prints,
    stats: function () { return { stamped: stats.stamped, washed: stats.washed, aged: stats.aged, live: prints().length, max: N, dust: alive, ms: ms, made: made }; } };
})();
