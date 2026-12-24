/* =========================================================================
   LVS.Bayfront — 🌊 the seafront made to look like Bombay's
   ---------------------------------------------------------------------------
   The home world's seafront (js/03-world.js lays it out, js/03t-blocks.js
   builds its houses, js/03s-flyover.js its viaduct) gets from here:
   - weather: one small picture of rain streaks, damp patches and grain that
     every outside wall, the viaduct and the tetrapods read in the shader, in
     metres, so nothing repeats and nothing looks freshly painted;
   - the road and the walk: the scans without their tiling, lane
     lines, zebra crossings, stop lines and arrows worn by traffic, tar
     patches, wheel tracks, black-and-yellow kerbs;
   - tetrapods packed against the sea wall, the wall itself one long parapet
     you can sit on, planted median, double-armed lamps down the walk with
     their glow at night (the Queen's Necklace), coconut palms and rain trees;
   - signboards in Devanagari and English and the shops' stocked shelves, all
     drawn here (every name is invented), each a single mesh for the row;
   - black-and-yellow taxis at the kerb: LVS.CityLife.carModel("taxi")
     ({ geometry, material }) when that module is there, else the one here;
   - the rest of the city across the water: towers fading into the haze.
   Everything is instanced or merged; low graphics has no shadows, so the dark
   where things meet the ground is drawn in.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Bayfront = (function () {
  var st = null, G = null, U = { uNight: { value: 0 }, uWet: { value: 0 }, tWx: { value: null }, tPaint: { value: null } }, glow = null, pools = null, sky = null, M = null;
  var seats = [];
  function rnd(seed) { var s = (Math.floor(seed) % 2147483646) + 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function canvas(w, h, draw, srgb) {
    var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ---------------- weather: r rain streaks, g damp patches, b grain (tiles) ---------------- */
  function weather() {
    if (U.tWx.value) return U.tWx.value;
    var N = 256, R = rnd(77), L = {};
    function lat(p, q, k) { var id = p + "," + q + "," + k; if (!L[id]) { var a = new Float32Array(p * q); for (var i = 0; i < a.length; i++) a[i] = R(); L[id] = a; } return L[id]; }
    function noise(x, y, p, q, k) {            // value noise, p × q cells over the tile
      var a = lat(p, q, k), fx = x / N * p, fy = y / N * q, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      var i1 = (i + 1) % p, j1 = (j + 1) % q; i %= p; j %= q;
      return (a[j * p + i] * (1 - u) + a[j * p + i1] * u) * (1 - v) + (a[j1 * p + i] * (1 - u) + a[j1 * p + i1] * u) * v;
    }
    var d = new Uint8Array(N * N * 4);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var s = noise(x, y, 64, 3, 0) * 0.45 + noise(x, y, 24, 2, 1) * 0.35 + noise(x, y, 128, 6, 2) * 0.2;
      var b = noise(x, y, 4, 4, 3) * 0.42 + noise(x, y, 9, 9, 4) * 0.28 + noise(x, y, 21, 21, 5) * 0.18 + noise(x, y, 48, 48, 6) * 0.12;
      var g = noise(x, y, 100, 100, 7) * 0.5 + R() * 0.5, o = (y * N + x) * 4;
      d[o] = s * 255; d[o + 1] = b * 255; d[o + 2] = g * 255; d[o + 3] = 255;
    }
    var t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
    return (U.tWx.value = t);
  }

  /* ---------------- one material for everything built: attribute aSkin says what it is ----------------
     0 inside (left alone)   1 weathered paint, plaster, concrete (1.2: its colour is linear already)   2 a window seen from outside, the room behind it (+0.5: lit at night; +0.8: plain dark glass)
     3 painted metal, cloth, plastic   4 a lamp's lens */
  var VP = "attribute float aSkin; varying float vSk; varying vec3 vBW, vBN;\n";
  var VM = "\n vec4 bwp = vec4(transformed, 1.0); vec3 bwn = objectNormal;\n#ifdef USE_INSTANCING\n bwp = instanceMatrix * bwp; bwn = mat3(instanceMatrix) * bwn;\n#endif\n vBW = (modelMatrix * bwp).xyz; vBN = normalize(mat3(modelMatrix) * bwn); vSk = aSkin;";
  var FP = "varying float vSk; varying vec3 vBW, vBN; uniform sampler2D tWx; uniform float uNight; vec3 bGlow = vec3(0.0);\n";
  function skin(m) {
    if (m.userData.bay) return m; m.userData.bay = true; weather();
    m.onBeforeCompile = function (s) {
      s.uniforms.tWx = U.tWx; s.uniforms.uNight = U.uNight;
      s.vertexShader = VP + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>" + VM);
      s.fragmentShader = FP + s.fragmentShader.replace("#include <color_fragment>", ["#include <color_fragment>",
        "if (vSk < 1.1 || vSk > 2.9) diffuseColor.rgb = pow(diffuseColor.rgb, vec3(vSk < 0.5 ? 1.5 : 1.95));",       // the palettes are picked by eye, on a screen
        "#ifdef USE_MAP\n if (vSk < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, pow(vColor.rgb * 0.95, vec3(1.5)), 0.72);\n#endif",      // (indoors the grain is hardly there)
        "if (vSk < 0.5 && vBN.y < -0.7) { bGlow = diffuseColor.rgb * vec3(0.50, 0.49, 0.48) * (1.0 - 0.5 * uNight); diffuseColor.rgb *= 0.3; }",
        "if (vSk > 0.5) {",
        " vec3 an = abs(vBN); float bu = an.x > an.z ? vBW.z : vBW.x;",
        " if (vSk < 1.5) {",
        "  vec3 w1 = texture2D(tWx, vec2(bu * 0.105, vBW.y * 0.031 + bu * 0.002)).rgb, w2 = texture2D(tWx, (an.y > 0.6 ? vBW.xz : vec2(bu, vBW.y)) * 0.047).rgb;",
        "  vec3 d = diffuseColor.rgb * 0.95 * mix(0.80, 1.16, w2.g); float up = an.y > 0.6 ? 0.0 : 1.0;",
        "  d = mix(d, d * vec3(0.42, 0.40, 0.37), smoothstep(0.50, 0.74, w1.r) * up * (vSk > 1.1 ? 0.34 : 0.62)); if (vSk > 1.1) d *= 1.22;",                        // rain streaks
        "  d = mix(d, vec3(dot(d, vec3(0.33))) * vec3(0.66, 0.62, 0.55), smoothstep(0.52, 0.70, w2.g) * 0.55);",      // damp and soot
        "  d = mix(d, d * 1.28, smoothstep(0.60, 0.68, texture2D(tWx, vec2(bu, vBW.y) * 0.19 + 0.4).g) * 0.35 * up);",  // patched and repainted
        "  d *= mix(vec3(0.50, 0.44, 0.38), vec3(1.0), clamp(vBW.y * 0.8 + w2.g - 0.1, 0.0, 1.0));",                    // street dirt at the foot
        "  if (vSk > 1.1 && vBN.y < -0.7) { d = vec3(0.30, 0.29, 0.27) * (0.8 + 0.3 * w2.g); bGlow = vec3(0.24, 0.235, 0.22) * (1.0 - 0.6 * uNight); }",      // a slab from below: the ceiling
        "  if (vBW.x > 16.3 && vBW.x < 26.0 && vBW.y < 1.2) d = mix(d * vec3(0.36, 0.40, 0.30), d, smoothstep(0.10, 0.80, vBW.y + (w2.g - 0.5) * 0.9));",       // the tide's mark on the tetrapods
        "  diffuseColor.rgb = d;",
        " } else if (vSk < 2.9) {",
        "  vec3 gv = normalize(vBW - cameraPosition), gn = normalize(vBN); float fr = pow(1.0 - abs(dot(gv, gn)), 3.0);",
        "  if (vSk < 2.65) {",                                                                                      // a room behind the pane, worked out from the ray: no geometry (vColor: glass tint, height over its floor / 4, chance)
        "   vec3 gt = vec3(gn.z, 0.0, -gn.x); vec3 rd = vec3(dot(gv, gt), gv.y, max(0.02, -dot(gv, gn))); float gu = dot(vBW, gt) / 3.2, ch = fract(vColor.b * 7.31); vec2 gp = vec2(fract(gu) * 3.2, vColor.g * 4.0);",
        "   float tx = (rd.x > 0.0 ? 3.2 - gp.x : -gp.x) / (abs(rd.x) < 1e-3 ? 1e-3 : rd.x), ty = (rd.y > 0.0 ? 2.85 - gp.y : -gp.y) / (abs(rd.y) < 1e-3 ? 1e-3 : rd.y), tz = 3.6 / rd.z, te = min(tz, min(abs(tx), abs(ty)));",
        "   vec3 wall = mix(vec3(0.34, 0.31, 0.25), ch < 0.33 ? vec3(0.22, 0.30, 0.30) : ch < 0.66 ? vec3(0.36, 0.26, 0.20) : vec3(0.30, 0.33, 0.24), 0.6);",
        "   vec3 rc = te == tz ? wall : te == abs(ty) ? (rd.y > 0.0 ? vec3(0.38) : vec3(0.20, 0.17, 0.14)) : wall * 0.72; vec3 hp = vec3(gp, 0.0) + rd * te;",
        "   if (te == tz && hp.x > 0.9 && hp.x < 1.8 && hp.y < 2.1) rc = vec3(0.11, 0.07, 0.045);",                   // a door, a cupboard along the side
        "   if (te != tz && te != abs(ty) && hp.z > 1.7 && hp.z < 3.0 && hp.y < 1.9) rc = vec3(0.13, 0.085, 0.055);",
        "   rc *= 0.16 + 0.62 * exp(-hp.z * 0.62); float lit = step(2.25, vSk) * uNight; bGlow = rc * vec3(1.0, 0.72, 0.38) * lit * 5.0;",
        "   vec3 tint = vColor.r < 0.2 ? vec3(0.86, 0.93, 0.91) : vColor.r < 0.45 ? vec3(0.62, 0.84, 0.72) : vColor.r < 0.7 ? vec3(0.62, 0.76, 0.90) : vec3(0.90, 0.74, 0.54); diffuseColor.rgb = rc * tint * 0.8; bGlow *= tint;",
        "  }",
        "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.42, 0.50) * (1.0 - 0.85 * uNight), 0.10 + 0.6 * fr);",
        " } else if (vSk > 3.5) bGlow = vec3(1.0, 0.80, 0.48) * uNight * 5.0;",
        " else diffuseColor.rgb *= 0.95;",
        "}"].join("\n"))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n if (vSk > 1.5 && vSk < 2.9) roughnessFactor = vSk > 2.65 ? 0.04 : 0.12;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += bGlow;");
    };
    m.customProgramCacheKey = function () { return "bay-skin"; };
    return m;
  }
  // plaster and tiles in a room: their picture softened, with the light a room throws back (no shadows or bounce on phones)
  function indoor(m) {
    if (m.userData.bay) return m; m.userData.bay = true;
    m.onBeforeCompile = function (s) {
      s.uniforms.uNight = U.uNight;
      s.fragmentShader = "uniform float uNight;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n#ifdef USE_MAP\n float il = dot(diffuseColor.rgb, vec3(0.3333)) / max(0.02, dot(vColor.rgb, vec3(0.3333))); diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * mix(0.72, clamp(il, 0.3, 1.0), 0.35), 0.75);\n#endif")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.20, 0.155) * (1.0 - 0.55 * uNight);");
    };
    m.customProgramCacheKey = function () { return "bay-indoor"; };
    return m;
  }
  // window glass near you: tinted, seen through, the sky in it at a glancing look
  function glass(m) {
    weather();
    m.onBeforeCompile = function (s) {
      s.uniforms.uNight = U.uNight; s.vertexShader = "attribute float aSkin; varying float vSk;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vSk = aSkin;");
      s.fragmentShader = "varying float vSk; uniform float uNight;\n" + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n float gf = pow(1.0 - abs(normalize(vNormal).z), 3.0); diffuseColor.a = gl_FrontFacing ? 0.42 + 0.45 * gf : 0.15 + 0.5 * gf;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n if (gl_FrontFacing) totalEmissiveRadiance += vec3(1.0, 0.66, 0.30) * uNight * step(2.25, vSk) * 0.9;");
    };
    m.customProgramCacheKey = function () { return "bay-glass"; };
    return m;
  }

  /* ---------------- building shapes: triangles with colour and aSkin ---------------- */
  var _c = null;
  function rgb(hex) { if (!_c) _c = new THREE.Color(); _c.set(hex); return [_c.r, _c.g, _c.b]; }
  function Kit() { this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; }
  Kit.prototype.tri = function (a, b, c, col, sk, na, nb, nc) {
    if (!na) { var x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = c[0] - a[0], Y = c[1] - a[1], Z = c[2] - a[2], nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X, l = Math.hypot(nx, ny, nz) || 1; na = nb = nc = [nx / l, ny / l, nz / l]; }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    for (var i = 0; i < 3; i++) { this.c.push(col[0], col[1], col[2]); this.k.push(sk); this.u.push(0, 0); }
  };
  Kit.prototype.quad = function (a, b, c, d, col, sk) { this.tri(a, b, c, col, sk); this.tri(a, c, d, col, sk); };
  // faces as "+x-x+y-y+z-z"; the underside is dark (no shadows on low)
  Kit.prototype.box = function (x0, x1, y0, y1, z0, z1, hex, sk, faces) {
    var f = faces || "+x-x+y-y+z-z", c = rgb(hex), dk = [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5];
    if (f.indexOf("+x") >= 0) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, sk);
    if (f.indexOf("-x") >= 0) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, sk);
    if (f.indexOf("+z") >= 0) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, sk);
    if (f.indexOf("-z") >= 0) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, sk);
    if (f.indexOf("+y") >= 0) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, sk);
    if (f.indexOf("-y") >= 0) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], dk, sk);
  };
  // a round bar through points [x, y, z, r], n sides, smooth
  Kit.prototype.tube = function (pts, n, hex, sk, sh) {
    var c = typeof hex === "object" ? hex : rgb(hex), rings = pts.map(function (q, i) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      var e = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(d, e).normalize(), v = new THREE.Vector3().crossVectors(d, u), out = [];
      for (var k = 0; k <= n; k++) { var t = k / n * Math.PI * 2, nn = [u.x * Math.cos(t) + v.x * Math.sin(t), u.y * Math.cos(t) + v.y * Math.sin(t), u.z * Math.cos(t) + v.z * Math.sin(t)]; out.push({ p: [q[0] + nn[0] * q[3], q[1] + nn[1] * q[3], q[2] + nn[2] * q[3]], n: nn }); }
      return out;
    });
    for (var i = 0; i < rings.length - 1; i++) { var s = sh ? sh(i / rings.length) : 1, cc = [c[0] * s, c[1] * s, c[2] * s];
      for (var k = 0; k < n; k++) { var A = rings[i][k], B = rings[i][k + 1], C = rings[i + 1][k + 1], D = rings[i + 1][k]; this.tri(A.p, B.p, C.p, cc, sk, A.n, B.n, C.n); this.tri(A.p, C.p, D.p, cc, sk, A.n, C.n, D.n); } }
  };
  Kit.prototype.geo = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("aSkin", new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere(); return g;
  };
  function mat() { return M || (M = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }))); }
  function put(kit, shadow) { if (!kit.p.length) return null; var m = new THREE.Mesh(kit.geo(), mat()); m.castShadow = shadow !== false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noEdit = true; G.add(m); return m; }
  // the same thing many times: list [{ x, y, z, ry, rx, rz, s, sx, sy, sz, col }], one draw per 100 m of seafront (tiles) or one in all
  function many(geo, m, list, tile, shadow) {
    var by = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), out = [];
    list.forEach(function (o) { var k = tile ? Math.floor((o.z + 1000) / tile) : 0; (by[k] = by[k] || []).push(o); });
    Object.keys(by).forEach(function (k) {
      var L = by[k], im = new THREE.InstancedMesh(geo, m, L.length);
      L.forEach(function (o, i) {
        var z = o.s || 1; q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ")); m4.compose(p.set(o.x, o.y || 0, o.z), q, s.set(z * (o.sx || 1), z * (o.sy || 1), z * (o.sz || 1))); im.setMatrixAt(i, m4);
        if (o.col !== undefined) im.setColorAt(i, typeof o.col === "number" && o.col <= 2 ? c.setRGB(o.col, o.col, o.col) : c.set(o.col));
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = shadow !== false; im.receiveShadow = true; im.userData.noEdit = true; if (m.userData.depth) im.customDepthMaterial = m.userData.depth; G.add(im); out.push(im);
    });
    return out;
  }

  /* ---------------- the ground: scans without their tiling, and what traffic and feet do to them ---------------- */
  // 18 m of road across, 40 m along: a crossing every 40 m where the divider has its gap (left-hand traffic)
  function paintTex() {
    return U.tPaint.value || (U.tPaint.value = canvas(512, 1024, function (g, w, h) {
      var kx = w / 18, kz = h / 40; function R(x0, x1, z0, z1, c) { g.fillStyle = c || "#e9e6da"; g.fillRect((x0 + 9) * kx, z0 * kz, (x1 - x0) * kx, (z1 - z0) * kz); }
      g.clearRect(0, 0, w, h);
      [-4.5, 4.5].forEach(function (x) { for (var z = 6.5; z < 34; z += 9) R(x - 0.07, x + 0.07, z, z + 3); });
      [[-8.55, -8.43], [8.43, 8.55]].forEach(function (e) { R(e[0], e[1], 3.4, 36.6); });
      [[-0.82, -0.7], [0.7, 0.82]].forEach(function (e) { R(e[0], e[1], 3.4, 36.6, "#d9a72a"); });
      for (var x = -8.5; x < 8.4; x += 0.95) { R(x, x + 0.5, 0, 1.75); R(x, x + 0.5, 38.25, 40); }
      R(0.7, 8.4, 3.0, 3.35); R(-8.4, -0.7, 36.65, 37.0);                       // stop lines
      [[2.4, 7.5, 1], [6.5, 7.5, 1], [-2.4, 32.5, -1], [-6.5, 32.5, -1]].forEach(function (a) {      // arrows, the way each side drives
        var X = (a[0] + 9) * kx, Z = a[1] * kz, s = a[2]; g.fillStyle = "#e9e6da"; g.fillRect(X - 0.08 * kx, Math.min(Z, Z + s * 2.6 * kz), 0.16 * kx, 2.6 * kz);
        g.beginPath(); g.moveTo(X, Z - s * 1.3 * kz); g.lineTo(X - 0.42 * kx, Z + s * 0.15 * kz); g.lineTo(X + 0.42 * kx, Z + s * 0.15 * kz); g.fill();
      });
      g.globalCompositeOperation = "destination-out"; var Q = rnd(5);           // worn thin, chipped
      for (var i = 0; i < 5200; i++) { g.fillStyle = "rgba(0,0,0," + (0.25 + Q() * 0.6).toFixed(2) + ")"; g.fillRect(Q() * w, Q() * h, 1 + Q() * 3, 1 + Q() * 6); }
      g.globalCompositeOperation = "source-over";
    }));
  }
  // square slabs worked out from where you are: size d, joints that fade before they shimmer, each slab its own grey
  var SLAB = "vec3 wn = normalize(cross(dFdx(vGW), dFdy(vGW))); vec2 sp = abs(wn.y) > 0.5 ? vGW.xz : vec2(vGW.x + vGW.z, vGW.y - 0.03); vec2 sq = sp / SD; sq.x += 0.5 * mod(floor(sq.y), 2.0) * SB; vec2 sf = abs(fract(sq) - 0.5), sw = fwidth(sp / SD); float far = clamp(1.0 - (max(sw.x, sw.y) - 0.10) / 0.35, 0.0, 1.0), jt = max(smoothstep(0.5 - 0.013 - sw.x, 0.5 - 0.006, sf.x), smoothstep(0.5 - 0.013 - sw.y, 0.5 - 0.006, sf.y)) * far; float id = fract(sin(dot(floor(sq), vec2(12.99, 78.23))) * 43758.5);" +
    "vec3 n1 = texture2D(tWx, vGW.xz * 0.031).rgb, n2 = texture2D(tWx, vGW.xz * 0.19).rgb, n3 = texture2D(tWx, vGW.xz * 0.9).rgb; ";
  var FEET = "c *= mix(0.80, 1.10, n1.g) * mix(0.90, 1.08, n3.g); c = mix(c, c * 0.62, smoothstep(0.56, 0.70, n2.g) * 0.5); c *= 1.0 - 0.42 * jt;";
  var GROUND = {
    road: ["vec3 t0 = texture2D(map, vMapUv).rgb, t1 = texture2D(map, vMapUv * 0.271 + 0.37, 1.0).rgb; vec3 c = mix(t0, vec3(dot(t0, vec3(0.333))), 0.6) * 0.55 + t1 * 0.45;",
      "float ax = abs(vGW.x); vec3 n1 = texture2D(tWx, vGW.xz * 0.0137).rgb, n2 = texture2D(tWx, vGW.zx * vec2(0.11, 0.061)).rgb;",
      "c = mix(vec3(0.115, 0.115, 0.118), c, 0.48) * mix(0.78, 1.34, n1.g);",
      "float ln = ax < 4.5 ? abs(ax - 2.55) : abs(ax - 6.5); c *= 1.0 - 0.17 * smoothstep(0.45, 0.0, abs(ln - 0.78));",                      // where wheels run
      "c = mix(c, vec3(0.045), 0.42 * smoothstep(0.5, 0.0, ln) * smoothstep(0.42, 0.72, n2.g));",                                            // oil down the middle of the lanes
      "float pt = texture2D(tWx, vGW.zx * vec2(0.021, 0.017) + 0.61).g; c = mix(c, c * 0.62, smoothstep(0.575, 0.585, pt)); c = mix(c, vec3(0.05), smoothstep(0.012, 0.0, abs(pt - 0.58)) * 0.6);",   // tar patches and their seams
      "c = mix(c, vec3(0.235, 0.205, 0.165), smoothstep(7.6, 9.0, ax) * (0.35 + 0.5 * n2.g)); c *= 1.0 - 0.45 * smoothstep(8.75, 9.05, ax); c = mix(c, vec3(0.2, 0.175, 0.14), smoothstep(1.4, 0.45, ax) * 0.45);",      // dust in the gutters and by the divider
      "vec4 pm = texture2D(tPaint, vec2(vGW.x / 18.0 + 0.5, 1.0 - vGW.z / 40.0)); if (abs(vGW.z) < 190.0) c = mix(c, pm.rgb * 0.50 * mix(0.75, 1.1, n1.g), pm.a * (0.86 - 0.5 * smoothstep(0.45, 0.7, n2.g)));",
      "diffuseColor.rgb *= c;"],
    walk: ["float ax = abs(vGW.x);", SLAB.replace(/SD/g, "(vGW.x > 0.0 ? 0.6 : 0.4)").replace("SB", "(vGW.x > 0.0 ? 0.0 : 1.0)"),
      "vec3 c = mix(vGW.x > 0.0 ? vec3(0.300, 0.275, 0.240) : vec3(0.255, 0.215, 0.180), vGW.x > 0.0 ? vec3(0.255, 0.228, 0.195) : vec3(0.215, 0.165, 0.130), step(0.62, id) * far + 0.38 * (1.0 - far)); c *= 1.0 + (id - 0.5) * 0.12 * far;", FEET,      // two scales of tint; years of feet, spills
      "float bd = vGW.x > 0.0 ? smoothstep(0.02, 0.0, abs(abs(ax - 12.4) - 2.1) - 0.13) : 0.0; bd = max(bd, vGW.x > 0.0 && ax > 10.4 && ax < 14.4 ? step(abs(fract(vGW.z / 8.0) - 0.5), 0.02) : 0.0); c = mix(c, c * vec3(0.55, 0.50, 0.46), bd * 0.8);",    // darker bands laid in the walk
      "c *= 1.0 - 0.4 * smoothstep(15.0, 15.5, ax);",
      "if (ax < 9.34) { float kb = step(0.5, fract(vGW.z * 0.55)); vec3 kc = mix(vec3(0.030), vec3(0.50, 0.33, 0.025), kb); c = mix(kc, vec3(0.17, 0.15, 0.13), smoothstep(0.42, 0.72, n2.g + 0.25 * n1.g) * 0.55 + 0.06); if (ax > 9.31) c *= 0.5; }",
      "diffuseColor.rgb *= c;"],
    // the district's footpaths and streets (js/03b-city.js), and its kerbs
    pave: [SLAB.replace(/SD/g, "0.4").replace("SB", "1.0"), "vec3 c = mix(vec3(0.265, 0.225, 0.190), vec3(0.225, 0.172, 0.135), step(0.62, id) * far + 0.38 * (1.0 - far)); c *= 1.0 + (id - 0.5) * 0.12 * far;", FEET,
      "if (abs(wn.y) < 0.5) c = vec3(0.21, 0.20, 0.18) * mix(0.6, 1.15, n2.g) * (1.0 - 0.5 * step(abs(fract((vGW.x + vGW.z) / 1.1) - 0.5), 0.012));", "diffuseColor.rgb *= c;"],
    lane: ["vec3 t0 = texture2D(map, vMapUv).rgb, t1 = texture2D(map, vMapUv, 3.5).rgb; vec3 n1 = texture2D(tWx, vGW.xz * 0.0137).rgb, n2 = texture2D(tWx, vGW.zx * vec2(0.11, 0.061)).rgb;",
      "vec3 c = mix(t1, t0, 0.35); c = mix(vec3(0.112, 0.112, 0.115), vec3(dot(c, vec3(0.333))), 0.42) * mix(0.78, 1.32, n1.g);",
      "float pt = texture2D(tWx, vGW.zx * vec2(0.021, 0.017) + 0.61).g; c = mix(c, c * 0.62, smoothstep(0.575, 0.585, pt)); c = mix(c, vec3(0.05), smoothstep(0.012, 0.0, abs(pt - 0.58)) * 0.6); c = mix(c, vec3(0.2, 0.175, 0.14), smoothstep(0.55, 0.8, n2.g) * 0.4);", "diffuseColor.rgb *= c;"],
    land: ["vec3 t0 = texture2D(map, vMapUv).rgb, t2 = texture2D(map, vMapUv, 3.5).rgb; vec3 n1 = texture2D(tWx, vGW.xz * 0.019).rgb; diffuseColor.rgb *= mix(t0, t2, 0.6) * vec3(1.0, 0.94, 0.85) * mix(0.6, 1.15, n1.g);"]
  };
  function ground(m, kind) {
    if (!m || m.userData.bay) return m; m.userData.bay = true; weather(); if (kind === "road") paintTex();
    var old = m.onBeforeCompile;
    m.onBeforeCompile = function (s, r) {
      if (old) old.call(m, s, r); s.uniforms.tWx = U.tWx; s.uniforms.tPaint = U.tPaint;
      s.vertexShader = "varying vec3 vGW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = "varying vec3 vGW; uniform sampler2D tWx, tPaint;\n" + s.fragmentShader.replace("#include <map_fragment>", "#ifdef USE_MAP\n{ " + GROUND[kind].join("\n") + " }\n#endif");
      if (kind !== "land") {                                                    // rain: dark and dull, bright only where water stands
        s.uniforms.uWet = U.uWet; if (kind === "walk" || kind === "pave") s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "");
        s.fragmentShader = "uniform float uWet; float pud;\n" + s.fragmentShader.replace("#include <roughnessmap_fragment>", "float roughnessFactor = " + (kind === "road" || kind === "lane" ? "0.94" : "0.90") + ";\n pud = smoothstep(0.50, 0.60, texture2D(tWx, vGW.xz * 0.043 + 0.27).g * 0.7 + texture2D(tWx, vGW.xz * 0.21).g * 0.3); roughnessFactor = mix(roughnessFactor, mix(0.72, 0.10, pud), uWet); diffuseColor.rgb *= 1.0 - uWet * 0.15 * pud;")
          .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, vec3(dot(reflectedLight.indirectSpecular, vec3(0.3, 0.5, 0.2))) * mix(0.30, 1.0, pud), uWet);");
      }
    };
    m.customProgramCacheKey = function () { return "bay-ground-" + kind; };
    return m;
  }

  /* ---------------- signboards and stocked shelves (all names invented) ---------------- */
  // in the order of the row's shops: hotel, tea, bazaar, general store, chemist, jeweller; two sets
  var SIGNS = [
    ["होटल सागर", "HOTEL SAGAR", "Pure Veg · Family Room", "#7d1414", "#f6e3b4"], ["अमृत चाय", "AMRUT TEA HOUSE", "Irani Chai · Bun Maska", "#1c4a34", "#f3efe0"], ["मुंबई बाज़ार", "MUMBAI BAZAAR", "Sarees · Bags · Gifts", "#e8e2d2", "#9c1c1c"],
    ["शिवम किराना", "SHIVAM GENERAL STORES", "Dal · Atta · Masala", "#d8b02a", "#4a1410"], ["जीवन मेडिकल", "JEEVAN CHEMIST", "24 Hours · Home Delivery", "#f0f0ea", "#0f6a3c"], ["लक्ष्मी ज्वेलर्स", "LAXMI JEWELLERS", "Gold · Silver · Since 1956", "#3a0f22", "#e2be62"],
    ["सी व्यू कैफ़े", "SEA VIEW CAFE", "Thali · Dosa · Juice", "#17355c", "#f2ead2"], ["गणेश टी", "GANESH TEA STALL", "Cutting ₹10 · Vada Pav", "#a5421a", "#fff0d0"], ["फ़ैशन गली", "FASHION GULLY", "Kurtis · Jeans · Footwear", "#22242a", "#eec9d2"],
    ["पटेल स्टोर्स", "PATEL PROVISIONS", "Dry Fruit · Snacks · Cold Drinks", "#2a5a2a", "#f5e9a8"], ["सेहत फ़ार्मेसी", "SEHAT PHARMACY", "Medicines · Surgicals", "#0f4d7a", "#ffffff"], ["रत्ना ज्वेलर्स", "RATNA & SONS", "Diamonds · 916 Hallmark", "#e6dcc6", "#6a4310"]];
  var NAMES = [["शांति निवास", "SHANTI NIWAS · 1938"], ["सागर दर्शन", "SAGAR DARSHAN"], ["किरण महल", "KIRAN MAHAL"], ["आनंद भवन", "ANAND BHAVAN"], ["मोती कुंज", "MOTI KUNJ"], ["नील तरंग", "NEEL TARANG"], ["सूर्य लोक", "SURYA LOK"], ["रजनी विला", "RAJNI VILLA"]];
  var sq = [], shq = [];                   // quads waiting for the row's two meshes
  function signTex() {
    return canvas(1024, 1024, function (g, w) {
      var Q = rnd(3); g.textBaseline = "middle";
      SIGNS.forEach(function (S, i) {
        var y = i * 76, h = 76; g.fillStyle = S[3]; g.fillRect(0, y, w, h);
        var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "rgba(255,255,255,0.10)"); gr.addColorStop(0.5, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.28)"); g.fillStyle = gr; g.fillRect(0, y, w, h);
        g.fillStyle = S[4]; g.textAlign = "left"; g.font = "700 45px 'Noto Sans Devanagari','Nirmala UI',sans-serif"; g.fillText(S[0], 26, y + 40, 300);
        g.font = (i % 3 ? "800 41px 'Arial Narrow','Roboto Condensed',sans-serif" : "700 42px Georgia,'Noto Serif',serif"); g.textAlign = "center"; g.fillText(S[1], 560, y + 31, 440); g.font = "500 17px sans-serif"; g.fillText(S[2], 560, y + 62, 420);
        g.strokeStyle = S[4]; g.lineWidth = 2; g.globalAlpha = 0.7; g.strokeRect(5, y + 5, w - 10, h - 10); g.strokeRect(815, y + 12, 192, h - 24); g.globalAlpha = 1; g.font = "600 18px sans-serif"; g.fillText("☎ 22" + (i + 4) + "0 " + (1207 + i * 613), 911, y + 28); g.font = "500 15px sans-serif"; g.fillText("Shop No. " + (i + 1) + ", Sea Face", 911, y + 52);
        for (var k = 0; k < 26; k++) { g.fillStyle = "rgba(50,40,28," + (0.05 + Q() * 0.14).toFixed(2) + ")"; g.fillRect(Q() * w, y, 1 + Q() * 5, h * (0.3 + Q() * 0.7)); }        // rain and dust
      });
      NAMES.forEach(function (S, i) {
        var x = i % 4 * 256, y = 912 + (i >> 2) * 56; g.fillStyle = ["#c9b894", "#b7a98c", "#cbbf9f", "#a99b80"][i % 4]; g.fillRect(x, y, 256, 56); g.fillStyle = "#3a2a1c"; g.textAlign = "center"; g.font = "700 22px 'Noto Sans Devanagari','Nirmala UI',sans-serif"; g.fillText(S[0], x + 128, y + 17, 240); g.font = "700 18px Georgia,serif"; g.fillText(S[1], x + 128, y + 41, 236);
      });
    });
  }
  // what stands on the shelves: six walls of goods, 512 x 341 each, seven shelves high
  function shelfTex() {
    return canvas(1024, 1024, function (g) {
      var Q = rnd(21), H = 1024 / 3, P = H / 7, PACK = ["#b3261e", "#d98a1c", "#e3c13a", "#2f7a3c", "#2b5c9c", "#6b2f7a", "#d9d4c4", "#8a4a22", "#1e6f74", "#c44d6a"], MED = ["#e8ece9", "#cfdde6", "#dfe6cf", "#e9d3cf", "#7fa7c4", "#f0ead0", "#9cbf9a"];
      function pick(L) { return L[Math.floor(Q() * L.length)]; }
      function cell(k, back, board, post, fill) {
        var ox = k % 2 * 512, oy = (k >> 1) * H; g.save(); g.beginPath(); g.rect(ox, oy, 512, H); g.clip(); g.fillStyle = back; g.fillRect(ox, oy, 512, H + 1);
        for (var r = 0; r < 7; r++) {
          var y = oy + r * P, base = y + P - 5; g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(ox, y, 512, P); fill(ox, y, base, r);
          var sh = g.createLinearGradient(0, y, 0, y + 20); sh.addColorStop(0, "rgba(0,0,0,0.65)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sh; g.fillRect(ox, y, 512, 20); g.fillStyle = board; g.fillRect(ox, base, 512, 5); g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(ox, base + 4, 512, 2);
        }
        [0, 169, 338, 507].forEach(function (x) { g.fillStyle = post; g.fillRect(ox + x, oy, 5, H + 1); }); g.restore();
      }
      function goods(cols, wide, tall, odd) {
        return function (ox, y, base) {
          for (var x = ox + 6; x < ox + 504;) {
            var w = wide * (0.7 + Q() * 0.8), h = tall * (0.62 + Q() * 0.38), same = 2 + Math.floor(Q() * 4), c = pick(cols), kind = Q(), c2 = pick(["#f2ead2", "#ffffff", "#f3d24a", "#1b1b1b", "#d8372c"]);
            for (var s = 0; s < same && x + w < ox + 508; s++) {
              var hh = h - Q() * 1.5; g.fillStyle = c;
              if (kind < odd) { g.fillRect(x + w * 0.1, base - hh * 0.72, w * 0.8, hh * 0.72); g.fillRect(x + w * 0.34, base - hh, w * 0.32, hh * 0.4); g.fillStyle = c2; g.fillRect(x + w * 0.1, base - hh * 0.5, w * 0.8, hh * 0.22); g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(x + w * 0.2, base - hh * 0.7, w * 0.1, hh * 0.66); }
              else if (kind < odd + 0.25) { g.beginPath(); g.moveTo(x + w * 0.06, base); g.quadraticCurveTo(x, base - hh * 0.5, x + w * 0.14, base - hh); g.lineTo(x + w * 0.86, base - hh * 0.98); g.quadraticCurveTo(x + w, base - hh * 0.5, x + w * 0.94, base); g.fill(); g.fillStyle = c2; g.beginPath(); g.ellipse(x + w / 2, base - hh * 0.55, w * 0.32, hh * 0.18, -0.2, 0, 7); g.fill(); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + w * 0.1, base - hh, w * 0.8, 2); }
              else { g.fillRect(x, base - hh, w - 1, hh); g.fillStyle = c2; g.fillRect(x + w * 0.14, base - hh * 0.7, w * 0.66, hh * 0.2); g.fillStyle = "rgba(20,14,10,0.45)"; g.fillRect(x + w * 0.2, base - hh * 0.38, w * 0.5, 1.5); g.fillRect(x + w * 0.2, base - hh * 0.26, w * 0.4, 1.5); }
              g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + w * 0.84, base - hh, w * 0.16, hh); x += w;
            }
            x += Q() < 0.12 ? 9 : 0.6;
          }
        };
      }
      cell(0, "#5b4a39", "#8d7355", "#6f583f", goods(PACK, 17, 36, 0.12));
      cell(1, "#a9aca6", "#c9c6bc", "#b9b6ac", goods(MED, 11, 30, 0.22));
      // a tea house: old tiles to the shoulder, cream above, a rate board, a mirror
      var ty = H; g.fillStyle = "#b6a883"; g.fillRect(0, ty, 512, H); for (var i = 0; i < 26; i++) for (var j = 0; j < 9; j++) { g.fillStyle = (i + j) % 2 ? "rgba(44,86,72,0.75)" : "rgba(226,218,196,0.8)"; g.fillRect(i * 20, ty + H - 180 + j * 20, 19, 19); } g.fillStyle = "#6d2f22"; g.fillRect(0, ty + H - 187, 512, 7);
      g.fillStyle = "#1d221e"; g.fillRect(40, ty + 24, 190, 122); g.strokeStyle = "#7a5530"; g.lineWidth = 6; g.strokeRect(40, ty + 24, 190, 122); g.fillStyle = "#ece6d2"; g.font = "600 16px 'Noto Sans Devanagari',sans-serif"; ["चाय ........ 10", "कॉफ़ी ....... 20", "वडा पाव .... 18", "बन मस्का ... 30", "थाली ...... 110"].forEach(function (t, k) { g.fillText(t, 56, ty + 48 + k * 22); });
      g.fillStyle = "#7f9194"; g.fillRect(290, ty + 26, 150, 112); g.fillStyle = "rgba(255,255,255,0.22)"; g.beginPath(); g.moveTo(300, ty + 134); g.lineTo(370, ty + 30); g.lineTo(400, ty + 30); g.lineTo(330, ty + 134); g.fill(); g.strokeStyle = "#5a3a1e"; g.strokeRect(290, ty + 26, 150, 112);
      // cloth: folded piles, bolts on end
      cell(3, "#3b2a24", "#80613f", "#5d452e", function (ox, y, base, r) { var CL = ["#a3264a", "#c98f2a", "#2a6a72", "#74307a", "#d9c7a0", "#b5452a", "#31406e", "#3f6a3a", "#c06a86"]; for (var x = ox + 8; x < ox + 500;) { var w = 30 + Q() * 16; if (r % 3 === 1) { w = 11; g.fillStyle = pick(CL); g.fillRect(x, base - 40, w - 1, 40); g.fillStyle = "rgba(255,220,140,0.6)"; g.fillRect(x, base - 12, w - 1, 3); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + w - 4, base - 40, 3, 40); } else for (var n = 0, yy = base; n < 5 + Q() * 3; n++) { yy -= 5; g.fillStyle = pick(CL); g.fillRect(x, yy, w - 2, 4.6); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x, yy, w - 2, 1); g.fillStyle = "rgba(240,200,90,0.5)"; g.fillRect(x + w * 0.62, yy, 2, 4.6); } x += w + (Q() < 0.2 ? 8 : 0); } });
      // jewellery on dark velvet, lit from above
      cell(4, "#2a0f18", "#8a6a34", "#6a4c22", function (ox, y, base, r) { for (var x = ox + 14; x < ox + 490; x += 34) { g.fillStyle = "#14070c"; g.beginPath(); g.moveTo(x + 3, base); g.lineTo(x + 7, base - 34); g.lineTo(x + 23, base - 34); g.lineTo(x + 27, base); g.fill(); g.strokeStyle = pick(["#e2b84a", "#d9a532", "#f0d488", "#d8d8d2"]); g.lineWidth = 2; var n = 1 + (r + x | 0) % 3; for (var k = 0; k < n; k++) { g.beginPath(); g.ellipse(x + 15, base - 31, 6 + k * 1.5, 12 + k * 6, 0, 0.1, 3.04); g.stroke(); } g.fillStyle = pick(["#b3261e", "#2f7a5c", "#e8e4da", "#e2b84a"]); g.beginPath(); g.arc(x + 15, base - 18 + n * 5, 2.6, 0, 7); g.fill(); } });
      cell(5, "#4d4a42", "#96805d", "#76603f", goods(["#7a2a16", "#2f6a34", "#d98a1c", "#e0dccb", "#b3261e", "#274a7a", "#5a3a1c", "#c9a23a"], 15, 38, 0.55));
    });
  }
  // a flat board standing at (x0..x1, y0..y1) in a building's own frame; toW gives world x, z
  function board(list, toW, x0, x1, y0, y1, z, uv, flip) {
    var a = toW(x0, z), b = toW(x1, z), A = [a.x, y0, a.z], B = [b.x, y0, b.z], C = [b.x, y1, b.z], D = [a.x, y1, a.z]; if (flip) { var t = A; A = B; B = t; t = C; C = D; D = t; }
    list.push([A, B, C, D, uv]);
  }
  var signs = {
    // the shop's fascia: number i of the row
    fascia: function (toW, i, x0, x1, y0, y1, z) { var k = i % 12; board(sq, toW, x0, x1, y0, y1, z, [0, 1 - (k * 76 + 76) / 1024, 1, 1 - k * 76 / 1024]); },
    name: function (toW, i, x0, x1, y0, y1, z) { var k = i % 8, u = k % 4 / 4, v = 912 + (k >> 2) * 56; board(sq, toW, x0, x1, y0, y1, z, [u, 1 - (v + 56) / 1024, u + 0.25, 1 - v / 1024]); },
    // a wall of goods: kind 0 packets, 1 medicines, 2 tea house, 3 cloth, 4 jewellery (along local x at z, or along local z at x),
    // 5 a provision store's bottles and tins; rows: only the lowest of its seven shelves
    shelf: function (toW, kind, x0, x1, y0, y1, z, side, rows) {
      var u = kind % 2 / 2, v = 1 - ((kind >> 1) + 1) / 3, n = Math.max(1, Math.round((x1 - x0) / 3.2)), e = 0.002;
      for (var k = 0; k < n; k++) { var a = x0 + (x1 - x0) * k / n, b = x0 + (x1 - x0) * (k + 1) / n; board(shq, side ? function (p, q) { return toW(q, -p); } : toW, a, b, y0, y1, z, [u + e, v + e, u + 0.5 - e, v + (rows || 7) / 21 - e]); }
    }
  };
  function boards() {
    [[sq, signTex(), 1], [shq, shelfTex(), 0]].forEach(function (E) {
      if (!E[0].length) return; var p = [], n = [], u = [];
      E[0].forEach(function (q) {
        var a = q[0], b = q[1], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z), nn = [-z / l, 0, x / l], t = q[4]; [[0, t[0], t[1]], [1, t[2], t[1]], [2, t[2], t[3]], [0, t[0], t[1]], [2, t[2], t[3]], [3, t[0], t[3]]].forEach(function (k) { p.push.apply(p, q[k[0]]); n.push.apply(n, nn); u.push(k[1], k[2]); });
      });
      var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
      E[1].wrapS = E[1].wrapT = THREE.ClampToEdgeWrapping;
      var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: E[1], roughness: 0.7, color: E[2] ? 0xb8b8b8 : 0x8a8a8a, emissive: 0xffe6c0, emissiveMap: E[1], emissiveIntensity: 0 })); m.userData.noEdit = true; m.userData.lit = E[2] ? 1.3 : 0.6; G.add(m); lits.push(m);
    });
    sq = []; shq = [];
  }
  var lits = [];

  /* ---------------- plants: fronds and leaves cut out of one picture, bark beside them ---------------- */
  var leafT = null, green = null, wind = null;
  function plantTex() {
    return leafT || (leafT = canvas(1024, 512, function (g, w, h) {
      var Q = rnd(9); g.clearRect(0, 0, w, h); g.lineCap = "round";
      // a frond (0..256): narrow leaflets off a midrib, hanging a little, some torn
      for (var y = 6; y < 500; y += 3.4) {
        var t = y / 500, L = 118 * Math.pow(Math.sin(Math.min(1, 0.12 + t * 0.95) * Math.PI), 0.6) * (1 - t * 0.2);
        [-1, 1].forEach(function (s) {
          if (Q() < 0.05) return; var sh = 0.62 + Q() * 0.5, ye = Q() < 0.1 ? 34 : 0, len = L * (0.86 + Q() * 0.14);
          g.strokeStyle = "rgb(" + Math.round((62 + ye) * sh) + "," + Math.round((92 + ye * 0.5) * sh) + "," + Math.round(30 * sh) + ")"; g.lineWidth = 3.1 * (1 - t * 0.35);
          g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + s * len * 0.5, y + 7, 128 + s * len, Math.min(508, y + 30)); g.stroke();
        });
      }
      g.strokeStyle = "#8d8a4c"; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 500); g.stroke();
      // leafy twigs (256..768): a loose clump, ragged at the edge
      function leaf(x, y, l, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill(); g.restore(); }
      for (var tw = 0; tw < 58; tw++) { var a0 = Q() * 6.28, r0 = 40 + Q() * 190; g.strokeStyle = "#4b3d2a"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(512, 256); g.quadraticCurveTo(512 + Math.cos(a0 + 0.3) * r0 * 0.5, 256 + Math.sin(a0 + 0.3) * r0 * 0.5, 512 + Math.cos(a0) * r0, 256 + Math.sin(a0) * r0); g.stroke(); }
      for (var i = 0; i < 1500; i++) {
        var a = Q() * 6.28, r = Math.pow(Q(), 0.55) * 238 * (0.80 + 0.2 * Math.sin(a * 5 + 1) * Math.sin(a * 3)), x = 512 + Math.cos(a) * r, yy = 256 + Math.sin(a) * r, b = 0.5 + Q() * 0.6 - (yy - 256) / 900, yl = Q() < 0.06 ? 50 : 0;
        leaf(x, yy, 6.5 + Q() * 7, Q() * 6.28, "rgb(" + Math.round((48 + yl) * b) + "," + Math.round((76 + yl * 0.6) * b) + "," + Math.round(27 * b) + ")");
      }
      // bark: ringed palm (768..896), furrowed tree (896..1024)
      for (var yb = 0; yb < h; yb++) { var v = 104 + 26 * Math.sin(yb * 0.42) + Q() * 20; g.fillStyle = "rgb(" + (v | 0) + "," + (v * 0.92 | 0) + "," + (v * 0.8 | 0) + ")"; g.fillRect(768, yb, 128, 1); }
      g.fillStyle = "#5d5041"; g.fillRect(896, 0, 128, h); for (var k = 0; k < 900; k++) { var q = 50 + Q() * 70; g.fillStyle = "rgba(" + (q | 0) + "," + (q * 0.87 | 0) + "," + (q * 0.72 | 0) + ",0.5)"; g.fillRect(896 + Q() * 126, Q() * h, 1 + Q() * 3, 14 + Q() * 60); }
    }));
  }
  function plantMat() {
    if (green) return green; var t = plantTex(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    green = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 1, envMapIntensity: 0.35 }); wind = { t: { value: 0 }, w: { value: new THREE.Vector2(1, 0.4) } };
    green.onBeforeCompile = function (s) {
      s.uniforms.bT = wind.t; s.uniforms.bW = wind.w;
      s.vertexShader = "attribute float aSway; uniform float bT; uniform vec2 bW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec2 ip = instanceMatrix[3].xz;\n#else\n vec2 ip = vec2(0.0);\n#endif\n float ph = ip.x * 0.31 + ip.y * 0.17 + position.x * 0.5 + position.z * 0.3;\n transformed += aSway * vec3(sin(bT * 1.3 + ph) * 0.07 + bW.x * 0.012, sin(bT * 1.9 + ph * 1.7) * 0.05, cos(bT * 1.1 + ph) * 0.06 + bW.y * 0.012);");
      s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;").replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n reflectedLight.directSpecular *= 0.0; { float dl = dot(reflectedLight.directDiffuse, vec3(0.333)), mx = 0.34 * dot(diffuseColor.rgb, vec3(1.0)); reflectedLight.directDiffuse *= min(1.0, mx / max(dl, 1e-4)); }");   // (a leaf never bleaches, however low the sun); leaves are lit as part of the crown, from either side
    };
    green.customProgramCacheKey = function () { return "bay-plant"; };
    green.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.42, side: THREE.DoubleSide });
    return green;
  }
  function PK() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; }
  PK.prototype.v = function (p, n, u, v, c, s) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.s.push(s); };
  PK.prototype.geo = function () {
    var g = new THREE.BufferGeometry(); [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3], ["aSway", this.s, 1]].forEach(function (a) { g.setAttribute(a[0], new THREE.Float32BufferAttribute(a[1], a[2])); });
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  };
  // a trunk or branch through [x, y, z, r]; u0..u1 is its strip of bark in the picture
  PK.prototype.limb = function (pts, n, u0, u1, vs, shade) {
    var self = this, R = pts.map(function (q, i) { var o = []; for (var k = 0; k <= n; k++) { var a = k / n * 6.2832; o.push([[q[0] + Math.cos(a) * q[3], q[1], q[2] + Math.sin(a) * q[3]], [Math.cos(a), 0.05, Math.sin(a)], u0 + (u1 - u0) * k / n, i * vs]); } return o; });
    for (var i = 0; i < R.length - 1; i++) for (var k = 0; k < n; k++) [R[i][k], R[i + 1][k], R[i + 1][k + 1], R[i][k], R[i + 1][k + 1], R[i][k + 1]].forEach(function (e) { var s = shade ? shade(e[0][1]) : 1; self.v(e[0], e[1], e[2], e[3] % 1.0001, [s, s, s], 0); });
  };
  function palmGeo(seed, lean) {
    var Q = rnd(seed), K = new PK(), H = 7.6 + Q() * 2.4, a = Q() * 6.28, pts = [], n = 9;
    for (var i = 0; i <= n; i++) { var t = i / n, b = lean * (t * t * 0.7 + t * 0.3); pts.push([Math.cos(a) * b, H * t, Math.sin(a) * b, (0.17 - 0.06 * t) * (1 + 0.9 * Math.pow(1 - t, 9))]); }
    K.limb(pts, 7, 0.752, 0.873, 0.11, function (y) { return 0.62 + 0.38 * Math.min(1, y / 2) - (y > H - 0.8 ? 0.25 : 0); });
    var top = pts[n], N = 21;
    for (var f = 0; f < N; f++) {
      // young fronds stand, old ones hang down and brown
      var age = f / N, an = f * 2.39996 + Q() * 0.3, el = 1.25 - age * 1.75 + Q() * 0.12, len = (3.0 + Q() * 0.7) * (0.82 + 0.3 * Math.sin(age * 3.1)), W = 0.62, S = 6, P = [], x = 0.08, y = 0, ang = el;
      for (var s = 0; s <= S; s++) { P.push([x, y, ang]); x += Math.cos(ang) * len / S; y += Math.sin(ang) * len / S; ang -= (0.30 + age * 0.10) * (0.6 + s * 0.16); }
      var ca = Math.cos(an), sa = Math.sin(an), dead = age > 0.9 ? 1 : 0;
      for (s = 0; s < S; s++) [-1, 1].forEach(function (sd) {
        function pt(k, side) { var q = P[k], w = side ? W * Math.sin(Math.min(1, 0.25 + k / S) * 2.6) + 0.06 : 0, dr = side ? -w * 0.42 : 0; return [top[0] + ca * (q[0] - Math.sin(q[2]) * dr) - sa * sd * w, top[1] + q[1] + dr * Math.cos(q[2]), top[2] + sa * (q[0] - Math.sin(q[2]) * dr) + ca * sd * w]; }
        function vert(k, side) { var q = pt(k, side), t = k / S, sh = (0.50 + 0.62 * t) * (0.80 + 0.28 * (1 - age)) * (side ? 1 : 0.9), nn = [ca * 0.35 - sa * sd * 0.25 * side, 0.9, sa * 0.35 + ca * sd * 0.25 * side]; K.v(q, nn, 0.125 + sd * side * 0.118, 1 - 0.01 - t * 0.965, dead ? [sh * 1.7, sh * 1.0, sh * 0.8] : [sh, sh, sh * 0.95], t * t * 1.5); }
        [[s, 0], [s, 1], [s + 1, 1], [s, 0], [s + 1, 1], [s + 1, 0]].forEach(function (e) { vert(e[0], e[1]); });
      });
    }
    // the nuts, tucked under the crown
    for (var c = 0; c < 6; c++) { var nx = top[0] + Math.cos(c * 1.05) * 0.24, nz = top[2] + Math.sin(c * 1.05) * 0.24, ny = top[1] - 0.16 - (c % 2) * 0.12, g = new THREE.OctahedronGeometry(0.13, 1), gp = g.attributes.position; for (var gi = 0; gi < gp.count; gi++) K.v([nx + gp.getX(gi), ny + gp.getY(gi) * 1.2, nz + gp.getZ(gi)], [gp.getX(gi) * 7, gp.getY(gi) * 7, gp.getZ(gi) * 7], 0.94, 0.5, [0.75, 0.85, 0.32], 0); g.dispose(); }
    return K.geo();
  }
  // a street tree: spread 0.6 (almond, upright) .. 1.4 (rain tree, a wide umbrella)
  function treeGeo(seed, spread, tall) {
    var Q = rnd(seed), K = new PK(), H = tall * 0.40, lx = (Q() - 0.5) * 0.7, lz = (Q() - 0.5) * 0.7, C = [];
    K.limb([[0, -0.1, 0, 0.46], [lx * 0.1, 0.35, lz * 0.1, 0.27], [lx * 0.5, H * 0.55, lz * 0.5, 0.22], [lx, H, lz, 0.19]], 8, 0.882, 0.998, 0.33, function (y) { return 0.55 + 0.3 * Math.min(1, y); });
    var nb = 6;
    for (var b = 0; b < nb; b++) {
      var a = b / nb * 6.28 + Q() * 0.7, r = (1.5 + Q() * 0.9) * spread, up = tall * (0.27 + Q() * 0.16), e = [lx + Math.cos(a) * r, H + up, lz + Math.sin(a) * r];
      K.limb([[lx, H - 0.25, lz, 0.13], [lx + (e[0] - lx) * 0.45, H + up * 0.45, lz + (e[2] - lz) * 0.45, 0.085], [e[0], e[1], e[2], 0.035]], 4, 0.882, 0.998, 0.5, function () { return 0.5; });
      C.push([e[0], e[1], e[2], (1.15 + Q() * 0.5) * (0.75 + spread * 0.25)]); C.push([lx + Math.cos(a + 0.5) * r * 0.45, H + up * 1.22, lz + Math.sin(a + 0.5) * r * 0.45, 1.25]);
    }
    C.push([lx, H + tall * 0.42, lz, 1.4]);
    var mid = [lx, H + tall * 0.18, lz], topY = 0, low = 1e9; C.forEach(function (c) { topY = Math.max(topY, c[1] + c[3]); low = Math.min(low, c[1] - c[3]); });
    C.forEach(function (c) {
      for (var k = 0; k < 17; k++) {
        var th = Q() * 6.28, ph = Math.acos(1 - 1.75 * Q()), rr = c[3] * (0.55 + 0.45 * Q()), p = [c[0] + Math.sin(ph) * Math.cos(th) * rr, c[1] + Math.cos(ph) * rr * 0.75, c[2] + Math.sin(ph) * Math.sin(th) * rr], z = 0.62 + Q() * 0.42;
        var n = new THREE.Vector3(p[0] - mid[0], (p[1] - mid[1]) * 1.5 + 0.4, p[2] - mid[2]).normalize(), ax = new THREE.Vector3(Q() - 0.5, Q() - 0.5, Q() - 0.5).normalize(), uu = new THREE.Vector3().crossVectors(n, ax).normalize(), vv = new THREE.Vector3().crossVectors(new THREE.Vector3().copy(n).lerp(ax, 0.45).normalize(), uu).normalize();
        var out = Math.hypot(p[0] - lx, p[2] - lz) / (3 * spread), sh = Math.max(0.34, Math.min(1.12, 0.30 + 0.62 * (p[1] - low) / (topY - low) + 0.25 * Math.min(1, out))) * (0.86 + Q() * 0.26), hue = Q();
        var cl = [sh * (0.95 + 0.25 * hue), sh, sh * 0.9], q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
        q.forEach(function (e) { K.v([p[0] + (uu.x * e[0] + vv.x * e[1]) * z, p[1] + (uu.y * e[0] + vv.y * e[1]) * z, p[2] + (uu.z * e[0] + vv.z * e[1]) * z], [n.x, n.y, n.z], 0.5 + e[0] * 0.235, 0.5 + e[1] * 0.47, cl, 0.9); });
      }
    });
    return K.geo();
  }
  // the median's planting: a rough hedge, a metre at a time
  function hedgeGeo(seed) {
    var Q = rnd(seed), K = new PK();
    for (var k = 0; k < 13; k++) { var x = (Q() - 0.5) * 0.34, z = (Q() - 0.5) * 1.9, y = 0.18 + Q() * 0.34, a = Q() * 3.14, s = 0.34 + Q() * 0.2, sh = 0.45 + y * 0.9; [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (e) { K.v([x + Math.cos(a) * e[0] * s * 0.62, y + e[1] * s, z + Math.sin(a) * e[0] * s], [Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3], 0.5 + e[0] * 0.235, 0.5 + e[1] * 0.47, [sh, sh, sh * 0.9], 0.15); }); }
    return K.geo();
  }

  /* ---------------- lamps: a tapering pole, two arms curving out over road and walk ---------------- */
  function lampGeo() {
    var K = new Kit(), c = 0x59605f;
    K.box(-0.17, 0.17, 0, 0.55, -0.17, 0.17, 0x4b5150, 3, "+x-x+y+z-z"); K.tube([[0, 0.5, 0, 0.095], [0, 4.5, 0, 0.075], [0, 7.4, 0, 0.055]], 7, c, 3);
    [-1, 1].forEach(function (s) {
      var p = []; for (var i = 0; i <= 6; i++) { var t = i / 6 * 1.5; p.push([s * 1.75 * (1 - Math.cos(t)), 7.3 + 1.25 * Math.sin(t), 0, 0.045 - i * 0.002]); } K.tube(p, 5, c, 3);
      var hx = s * 1.68; K.box(Math.min(hx, hx + s * 0.62), Math.max(hx, hx + s * 0.62), 8.47, 8.60, -0.13, 0.13, 0x767c7a, 3, "+x-x+y+z-z"); K.box(Math.min(hx, hx + s * 0.62) + 0.04, Math.max(hx, hx + s * 0.62) - 0.04, 8.44, 8.47, -0.10, 0.10, 0xffffff, 4, "-y+z-z");
    });
    return K.geo();
  }
  function radial(stops) { return canvas(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(function (s) { r.addColorStop(s[0], s[1]); }); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); }
  function lamps(list) {
    many(lampGeo(), mat(), list, 0, false);
    var p = []; list.forEach(function (o) { [-1.98, 1.98].forEach(function (d) { p.push(o.x + d, (o.y || 0) + 8.4, o.z); }); });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    glow = new THREE.Points(g, new THREE.PointsMaterial({ map: radial([[0, "rgba(255,240,205,1)"], [0.12, "rgba(255,214,140,0.85)"], [0.4, "rgba(255,180,90,0.22)"], [1, "rgba(255,160,70,0)"]]), size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
    glow.userData.noEdit = true; glow.visible = false; glow.raycast = function () {}; G.add(glow);
    var pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    pools = many(pg, new THREE.MeshBasicMaterial({ map: radial([[0, "rgba(255,206,130,0.55)"], [0.5, "rgba(255,190,110,0.20)"], [1, "rgba(255,180,100,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      list.reduce(function (a, o) { a.push({ x: o.x - 3.4, y: 0.035, z: o.z, sx: 11, sz: 17 }, { x: o.x + 3.2, y: 0.2, z: o.z, sx: 7, sz: 15 }); return a; }, []), 0, false)[0];
    pools.visible = false; pools.receiveShadow = false; pools.renderOrder = 3; pools.raycast = function () {};
  }
  // soft dark where things stand: [{ x, y, z, sx, sz }]
  function contacts(list) {
    var pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    many(pg, new THREE.MeshBasicMaterial({ map: radial([[0, "rgba(12,10,8,0.62)"], [0.45, "rgba(12,10,8,0.42)"], [1, "rgba(12,10,8,0)"]]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), list, 0, false).forEach(function (m) { m.receiveShadow = false; m.renderOrder = 1; m.raycast = function () {}; });
  }

  /* ---------------- the city across the water ---------------- */
  // far off all round: a band of towers no thicker than the haze (one draw)
  function skyline() {
    var t = canvas(1024, 128, function (g, w, h) {
      var Q = rnd(31); g.clearRect(0, 0, w, h);
      for (var layer = 0; layer < 3; layer++) for (var x = 0; x < w;) {
        var bw = 3 + Q() * (layer === 0 ? 9 : 13), hill = 0.55 + 0.45 * Math.sin(x / w * 12.566 + 1) * Math.sin(x / w * 6.283), bh = (layer === 0 ? 26 + Math.pow(Q(), 3) * 84 : layer === 1 ? 14 + Q() * 28 : 6 + Q() * 10) * hill + 3;
        var a = layer === 0 ? 105 : layer === 1 ? 165 : 215; g.fillStyle = "rgb(" + a + "," + Math.round(Q() * 90) + ",0)"; g.fillRect(x, h - bh, bw, bh);
        if (layer === 0 && bh > 60 && Q() < 0.5) { g.fillRect(x + bw / 2, h - bh - 8, 1, 8); g.fillStyle = "rgb(" + a + ",255,0)"; g.fillRect(x + bw / 2 - 1, h - bh - 9, 2, 2); }
        for (var y = h - bh + 2; y < h - 2; y += 3) for (var q = x + 1; q < x + bw - 1; q += 3) if (Q() < (layer === 0 ? 0.26 : 0.16)) { g.fillStyle = "rgb(" + a + "," + Math.round(Q() * 90) + ",255)"; g.fillRect(q, y, 1 + (Q() < 0.35), 1); }
        x += bw + (Q() < 0.3 ? Q() * 14 : 0);
      }
    }, false);
    t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    var geo = new THREE.CylinderGeometry(2350, 2350, 330, 64, 1, true); geo.translate(0, 160, 0);
    sky = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { t: { value: t }, fog: { value: new THREE.Color() }, night: U.uNight },
      vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 u; uniform sampler2D t; uniform vec3 fog; uniform float night; void main() { vec4 s = texture2D(t, vec2(u.x * 7.0, u.y)); if (s.a < 0.3) discard; vec2 wp = vec2(u.x * 7168.0, u.y * 128.0) / vec2(4.5, 3.6), wi = floor(wp), wf = abs(fract(wp) - 0.5); float wh = fract(sin(dot(wi, vec2(12.99, 78.23))) * 43758.5), lit = step(wh, s.r > 0.55 ? 0.12 : 0.26) * step(wf.x, 0.30) * step(wf.y, 0.27) * step(0.9, s.a); float k = (0.12 + 0.34 * s.r) * (1.0 - smoothstep(0.6, 0.02, u.y) * 0.75); vec3 b = mix(vec3(0.30, 0.34, 0.41), vec3(0.44, 0.42, 0.40), min(1.0, s.g * 2.5)); vec3 c = mix(fog, b, k); c = mix(c, vec3(0.006, 0.008, 0.013) + fog * 0.16, night); vec3 lc = mix(vec3(1.0, 0.62, 0.28), vec3(0.85, 0.90, 1.0), step(0.19, wh)); float up = smoothstep(0.02, 0.10, u.y); c += lc * night * lit * (0.40 + 0.6 * fract(wh * 91.7)) * mix(0.5, 1.0, up) + vec3(1.0, 0.05, 0.03) * night * 1.2 * smoothstep(0.5, 0.9, s.g); gl_FragColor = vec4(c, s.a);\n#include <colorspace_fragment>\n}" }));
    sky.name = "bay-skyline"; sky.frustumCulled = false; sky.renderOrder = -9; sky.raycast = function () {}; sky.userData.noEdit = true; G.add(sky);
  }
  // nearer, over the creek to the west and round the bay to the south: real blocks and towers, half in the haze
  function reclaimed() {
    var Q = rnd(101), L = [], geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    var tint = [0xc9bda4, 0xb9ac98, 0xd2c8b4, 0xa9a59c, 0xbfae8c, 0x9fa9ad, 0xc4a78f, 0x8f9a9e];
    function plot(x0, x1, z0, z1, n) {
      for (var i = 0; i < n; i++) {
        var tower = Q() < 0.24, w = tower ? 16 + Q() * 14 : 14 + Q() * 22, d = tower ? 16 + Q() * 12 : 12 + Q() * 16, h = tower ? 42 + Math.pow(Q(), 2) * 70 : 12 + Q() * 20;
        var o = { x: x0 + Q() * (x1 - x0), y: 1, z: z0 + Q() * (z1 - z0), ry: (Q() - 0.5) * 0.5, sx: w, sy: h, sz: d, col: tint[Math.floor(Q() * 8)] }; L.push(o);
        if (tower && Q() < 0.6) L.push({ x: o.x, y: h, z: o.z, ry: o.ry, sx: w * 0.5, sy: 5 + Q() * 8, sz: d * 0.5, col: 0x9a948a });
      }
    }
    plot(-980, -330, -660, 660, 150); plot(-300, 60, 490, 860, 46);
    var m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    m.onBeforeCompile = function (s) {
      s.uniforms.uNight = U.uNight; s.vertexShader = "varying vec3 vTo, vTs, vTn;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vTs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vTo = position * vTs; vTn = normal;");
      s.fragmentShader = "varying vec3 vTo, vTs, vTn; uniform float uNight; vec3 tG;\nfloat th(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }\n" + s.fragmentShader.replace("#include <color_fragment>", ["#include <color_fragment>", "diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.0)) * 0.85; tG = vec3(0.0);",
        "if (abs(vTn.y) < 0.5) { float u = abs(vTn.x) > 0.5 ? vTo.z : vTo.x; vec2 g = vec2(u / 3.6, vTo.y / 3.2), i = floor(g), f = fract(g); float w = step(0.18, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.78), bal = step(f.y, 0.12); float id = th(i + floor(vTs.xy)); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.25 * bal), vec3(0.055, 0.07, 0.085) * (0.7 + id), w * 0.85); tG = vec3(1.0, 0.68, 0.34) * w * step(0.62, id) * uNight * 0.9; }"].join("\n"))
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += tG;")
        .replace("#include <fog_fragment>", "#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.42 * (1.0 - uNight));\n gl_FragColor.rgb *= 1.0 - 0.45 * uNight; gl_FragColor.rgb += tG * 0.8;\n#endif");      // sea haze between
    };
    m.customProgramCacheKey = function () { return "bay-far"; };
    many(geo, m, L, 0, false).forEach(function (im) { im.raycast = function () {}; });
    // the shore they stand on, trees along it
    var K = new Kit(); K.box(-1010, -300, -3, 1.4, -680, 680, 0x6d6a55, 1, "+x+y+z-z"); K.box(-330, 90, -3, 1.4, 455, 890, 0x6d6a55, 1, "+x-x+y-z"); var R = rnd(8);
    for (var z = -670; z < 670; z += 14) { var h = 4 + R() * 6; K.box(-316 - R() * 6, -304, 1, 1 + h, z, z + 15, R() < 0.5 ? 0x3c4a2b : 0x47522f, 1, "+x+y+z-z"); }
    for (var x = -320; x < 80; x += 14) { var h2 = 4 + R() * 6; K.box(x, x + 15, 1, 1 + h2, 460, 470 + R() * 6, R() < 0.5 ? 0x3c4a2b : 0x47522f, 1, "+x-x+y-z"); }
    put(K, false).raycast = function () {};
  }

  /* ---------------- 🚕 kaali-peeli at the kerb ---------------- */
  // the old three-box saloon: black below the windows, yellow above, chrome, round lamps, a meter's worth of dents
  // plain: a private car of the same make (white, to be tinted), without the lamp and the carrier
  function taxiGeo(plain) {
    var K = new Kit(), BL = plain ? 0xe8e6e0 : 0x1c1d20, YE = plain ? 0xe8e6e0 : 0xf0b41c, CH = 0xb9bcbd, GL = 0x0b0e11, i, k;
    // the body, one smooth shell: at each station half its width, its foot, its top; the foot rises over the wheels
    var S = [[-1.95, 0.60, 0.46, 0.76], [-1.90, 0.70, 0.40, 0.86], [-1.72, 0.755, 0.34, 0.905], [-1.58], [-1.50], [-1.36], [-1.22], [-1.08], [-0.94], [-0.86], [0.92], [1.00], [1.14], [1.28], [1.42], [1.56], [1.64], [1.80, 0.735, 0.38, 0.83], [1.90, 0.70, 0.41, 0.79], [1.95, 0.62, 0.46, 0.72]], cb = rgb(BL), ct = plain ? cb : rgb(0x26272b), cy = rgb(YE), RG = [];
    S.forEach(function (e) {
      var z = e[0], f = Math.max(0, (z - 0.7) / 1.1), w = e[1] || 0.78 - 0.04 * f, y0 = e[2] || 0.31 + 0.05 * f, y1 = e[3] || (z < 0 ? 0.93 - 0.02 * Math.max(0, -1 - z) : 0.93 - 0.095 * Math.min(1, f)), ar = y0;
      [1.28, -1.22].forEach(function (c) { var d = Math.abs(z - c); if (d < 0.35) ar = Math.max(ar, 0.29 + Math.sqrt(0.1225 - d * d)); });
      var h = y1 - ar, half = [[w * 0.90, ar], [w * 0.985, ar + h * 0.10], [w, ar + h * 0.55], [w * 0.99, y1 - Math.min(0.10, h * 0.35)], [w * 0.95, y1 - 0.03], [w * 0.84, y1 + 0.004], [w * 0.45, y1 + 0.018], [0, y1 + 0.024]], q = half.slice(); for (var m = 6; m >= 0; m--) q.push([-half[m][0], half[m][1]]); RG.push({ z: z, q: q });
    });
    function nr(i, j) { var A = RG[Math.max(0, i - 1)], B = RG[Math.min(RG.length - 1, i + 1)], p = RG[i].q, a = p[Math.max(0, j - 1)], b = p[Math.min(14, j + 1)], tx = b[0] - a[0], ty = b[1] - a[1], ux = B.q[j][0] - A.q[j][0], uy = j > 1 && j < 13 ? B.q[j][1] - A.q[j][1] : 0, uz = B.z - A.z, nx = ty * uz, ny = -tx * uz, nz = tx * uy - ty * ux, l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; }
    for (i = 0; i < RG.length - 1; i++) for (k = 0; k < 14; k++) {
      var P = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]].map(function (e) { var g = RG[e[0]]; return { p: [g.q[e[1]][0], g.q[e[1]][1], g.z], n: nr(e[0], e[1]) }; }), c = k > 3 && k < 10 ? ct : cb;
      K.tri(P[0].p, P[1].p, P[2].p, c, 3, P[0].n, P[1].n, P[2].n); K.tri(P[0].p, P[2].p, P[3].p, c, 3, P[0].n, P[2].n, P[3].n);
    }
    [0, RG.length - 1].forEach(function (e) { var g = RG[e]; for (k = 0; k < 14; k++) { var a = [g.q[k][0], g.q[k][1], g.z], b = [g.q[k + 1][0], g.q[k + 1][1], g.z], o = [0, 0.6, g.z]; if (e) K.tri(o, a, b, cb, 3); else K.tri(o, b, a, cb, 3); } });
    // the cabin: [half width, y, z of the back, z of the front]
    var G = [[0.71, 0.91, -1.22, 0.86], [0.60, 1.36, -0.92, 0.32], [0.54, 1.425, -0.84, 0.22], [0, 1.455, -0.80, 0.18]];
    for (i = 0; i < 3; i++) { var a = G[i], b = G[i + 1]; K.quad([a[0], a[1], a[3]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1], b[3]], cy, 3); K.quad([-a[0], a[1], a[2]], [-a[0], a[1], a[3]], [-b[0], b[1], b[3]], [-b[0], b[1], b[2]], cy, 3); K.quad([-a[0], a[1], a[3]], [a[0], a[1], a[3]], [b[0], b[1], b[3]], [-b[0], b[1], b[3]], cy, 3); K.quad([a[0], a[1], a[2]], [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]], cy, 3); }
    // glass: set a hair proud of the pillars
    function at(u, v, side) { var w = G[0][0] + (G[1][0] - G[0][0]) * v + 0.006, zb = G[0][2] + (G[1][2] - G[0][2]) * v, zf = G[0][3] + (G[1][3] - G[0][3]) * v; return [side * w, 0.91 + 0.45 * v, zb + (zf - zb) * u]; }
    var g = rgb(GL); [[0.10, 0.47], [0.53, 0.93]].forEach(function (u) { K.quad(at(u[1], 0.08, 1), at(u[0], 0.08, 1), at(u[0], 0.9, 1), at(u[1], 0.9, 1), g, 2.8); K.quad(at(u[0], 0.08, -1), at(u[1], 0.08, -1), at(u[1], 0.9, -1), at(u[0], 0.9, -1), g, 2.8); });
    function ws(u, v, f) { var w = (G[0][0] + (G[1][0] - G[0][0]) * v) * u, z = f ? G[0][3] + (G[1][3] - G[0][3]) * v + 0.008 : G[0][2] + (G[1][2] - G[0][2]) * v - 0.008; return [w, 0.91 + 0.45 * v, z]; }
    K.quad(ws(-0.88, 0.08, 1), ws(0.88, 0.08, 1), ws(0.86, 0.9, 1), ws(-0.86, 0.9, 1), g, 2.8); K.quad(ws(0.86, 0.12, 0), ws(-0.86, 0.12, 0), ws(-0.84, 0.88, 0), ws(0.84, 0.88, 0), g, 2.8);
    // bumpers, grille, lamps, plates, the beltline, handles, mirrors, the lamp and the carrier on the roof
    [1, -1].forEach(function (e) { K.box(-0.60, 0.60, 0.43, 0.52, Math.min(e * 1.93, e * 2.02), Math.max(e * 1.93, e * 2.02), CH, 3); [-1, 1].forEach(function (d) { K.tube([[d * 0.60, 0.475, e * 1.975, 0.047], [d * 0.70, 0.475, e * 1.95, 0.047], [d * 0.755, 0.475, e * 1.86, 0.045], [d * 0.765, 0.475, e * 1.70, 0.03]], 6, CH, 3); }); }); K.box(-0.44, 0.44, 0.56, 0.72, 1.95, 1.965, 0x0c0c0d, 3, "+z"); for (i = 0; i < 4; i++) K.box(-0.44, 0.44, 0.575 + i * 0.04, 0.585 + i * 0.04, 1.965, 1.97, CH, 3, "+z");
    [-1, 1].forEach(function (e) { K.tube([[e * 0.55, 0.65, 1.93, 0.085], [e * 0.55, 0.65, 1.975, 0.085], [e * 0.55, 0.65, 1.985, 0.001]], 10, 0xd8d4c4, 3); K.box(e * 0.56 - 0.07, e * 0.56 + 0.07, 0.58, 0.74, -1.97, -1.95, 0x8a1712, 3, "-z"); K.box(e * 0.785 - 0.004, e * 0.785 + 0.004, 0.72, 0.735, -1.8, 1.7, CH, 3, e > 0 ? "+x" : "-x"); [-0.55, 0.25].forEach(function (z) { K.box(e * 0.79 - 0.012, e * 0.79 + 0.012, 0.79, 0.81, z, z + 0.13, CH, 3); }); K.box(e * 0.84 - 0.06, e * 0.84 + 0.06, 0.96, 1.06, 0.66, 0.70, 0x17181a, 3); if (!plain) K.box(e * 0.50 - 0.012, e * 0.50 + 0.012, 1.44, 1.53, -0.75, 0.12, 0x4a4c4e, 3); });
    K.box(-0.2, 0.2, 0.44, 0.54, 2.02, 2.025, 0xd9b23a, 3, "+z"); K.box(-0.2, 0.2, 0.56, 0.66, -1.965, -1.96, 0xd9b23a, 3, "-z"); if (!plain) [-0.6, -0.3, 0.0].forEach(function (z) { K.box(-0.5, 0.5, 1.505, 1.525, z, z + 0.03, 0x4a4c4e, 3); }); if (!plain) K.box(-0.16, 0.16, 1.45, 1.55, 0.06, 0.18, 0xd8c98a, 3);
    // wheels: a closed black tyre, a pressed grey rim set into it, a chrome cap; the arch dark behind them
    function wheel(x, z, e) {
      var prof = [[-0.16, 0.20, 0x0a0a0a], [-0.16, 0.275, 0x101011], [-0.13, 0.29, 0x0d0d0e], [0.0, 0.29, 0x141415], [0.02, 0.27, 0x141415], [0.02, 0.195, 0x55585a], [-0.015, 0.185, 0x77797b], [-0.02, 0.085, 0xb4b7b9], [0.012, 0.06, 0xb4b7b9], [0.018, 0.0, 0]], N = 11;
      for (var j = 0; j < prof.length - 1; j++) { var a = prof[j], b = prof[j + 1], dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr), c = rgb(a[2]);
        for (var t = 0; t < N; t++) { var q = [[a, t], [b, t], [b, t + 1], [a, t + 1]].map(function (v) { var th = v[1] / N * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th); return { p: [x + e * v[0][0], 0.29 + v[0][1] * sn, z + v[0][1] * cs], n: [e * -dr / l, dx / l * sn, dx / l * cs] }; }); if (e < 0) q.reverse(); K.tri(q[0].p, q[1].p, q[2].p, c, 3, q[0].n, q[1].n, q[2].n); if (b[1] > 0) K.tri(q[0].p, q[2].p, q[3].p, c, 3, q[0].n, q[2].n, q[3].n); } }
    }
    [1.28, -1.22].forEach(function (z) { [-1, 1].forEach(function (e) { wheel(e * 0.735, z, e); }); K.box(-0.56, 0.56, 0.22, 0.62, z - 0.36, z + 0.36, 0x050505, 3, "+x-x"); });
    K.box(-0.68, 0.68, 0.2, 0.42, -0.86, 0.92, 0x070707, 3, "+x-x-y");
    return K.geo();
  }
  function rank() {
    var L = [], Q = rnd(17);
    // in front of the houses, never at a crossing (z = 0, 40, …) or an alley (z = 10, 30, …), nor where the cars, buses, autos and jeeps of js/04d-traffic.js park
    [[-1, 20], [-1, 60], [-1, 100], [-1, 140], [-1, 180], [1, -60], [1, -100], [1, -140], [1, 60], [1, 100], [1, 140], [1, -180]].forEach(function (g) { [-5.1, 0, 5.1].forEach(function (d) { if (Q() < 0.22) return; L.push({ x: g[0] * (8.05 + Q() * 0.12), y: 0, z: g[1] + d + (Q() - 0.5) * 0.3, ry: g[0] < 0 ? 0 : Math.PI, col: 0.85 + Q() * 0.15 }); }); });
    L.forEach(function (o) { LVS.Physics.addBox(o.x, o.z, 1.75, 4.0, "prop", 1.5); });
    contacts(L.map(function (o) { return { x: o.x, y: 0.03, z: o.z, sx: 2.9, sz: 5.6 }; }));
    var CL = LVS.CityLife, own = null; try { own = CL && CL.carModel ? CL.carModel("taxi") : null; } catch (e) { own = null; }
    // (another module's taxi, if there is one: { geometry, material }, or a promise of it; js/03yf-seatraffic.js drives the rest of the road)
    Promise.resolve(own).then(function (o) {
      var ok = o && o.geometry && o.geometry.isBufferGeometry && o.material && o.geometry.attributes.position.count < 9000, cm = skin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 })), tg = ok ? o.geometry : taxiGeo(), tm = ok ? o.material : cm, M2 = many(tg, tm, L, 200);
      if (LVS.SeaTraffic) LVS.SeaTraffic.init(st, G, { rank: L, rankMeshes: M2, taxi: tg, car: taxiGeo(true), mat: tm, carMat: cm });
    }).catch(function (e) { if (window.console) console.warn("Bayfront taxis:", e && e.message); });
  }

  /* ---------------- the lot ---------------- */
  function inGap(z, w) { return Math.abs(((z % 40) + 40 + 20) % 40 - 20) < w; }
  function build(scene, state, refs) {
    st = state; G = new THREE.Group(); G.name = "bayfront"; G.userData.noEdit = true; scene.add(G);
    var PH = LVS.Physics, Q = rnd(41), dark = [];
    ground(refs.road.material, "road"); ground(refs.paverMat, "walk"); ground(refs.baseGround.material, "land");
    // paving from the footpath to the shop fronts, at the alleys' level
    var fg = new THREE.PlaneGeometry(2.9, 380); fg.rotateX(-Math.PI / 2); var fu = fg.attributes.uv; for (var i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) * 0.45, fu.getY(i) * 0.905); var fp = new THREE.Mesh(fg, refs.paverMat); fp.position.set(-16.9, 0.012, 0); fp.receiveShadow = true; fp.userData.noEdit = true; G.add(fp);

    // the parapet: one long low wall, its top broad and rounded, open at each crossing
    var W = new Kit(), K = new Kit();
    for (var g0 = -200; g0 < 200; g0 += 40) {
      var a = Math.max(-191.8, g0 + 2.2), b = Math.min(191.8, g0 + 37.8), pr = [[0.27, 0], [0.27, 0.66], [0.34, 0.69], [0.34, 0.80], [0.27, 0.86], [-0.27, 0.86], [-0.34, 0.80], [-0.34, 0.69], [-0.27, 0.66], [-0.27, 0]], cw = rgb(0xb5ab9b), dk = rgb(0x8a8174);
      for (var j = 0; j < pr.length - 1; j++) for (var z = a; z < b - 0.01; z += (b - a) / 4) { var z1 = z + (b - a) / 4, p = pr[j], q = pr[j + 1]; W.quad([15.8 + p[0], p[1], z1], [15.8 + p[0], p[1], z], [15.8 + q[0], q[1], z], [15.8 + q[0], q[1], z1], j === 0 || j === 8 ? dk : cw, 1); }
      W.box(15.46, 16.14, 0, 0.86, a - 0.06, a, 0xb5ab9b, 1, "-z"); W.box(15.46, 16.14, 0, 0.86, b, b + 0.06, 0xb5ab9b, 1, "+z");
      [a + 0.2, b - 0.2].forEach(function (z) { W.box(15.4, 16.2, 0, 1.02, z - 0.34, z + 0.34, 0xb5ab9b, 1, "+x-x+z-z"); W.box(15.34, 16.26, 1.02, 1.10, z - 0.4, z + 0.4, 0xc0b6a5, 1, "+x-x+z-z+y-y"); });        // a post at each end
      if (a < b) seats.push([a + 0.4, b - 0.4]);
      // the median: painted kerbs with earth between, planted between the piers
      {
        for (var kz = g0 + 2.3; kz < g0 + 37.2; kz += 0.885) { var kc = Math.round((kz - g0) / 0.885) % 2 ? 0xc79a1c : 0x1b1a19; K.box(-0.45, 0.45, 0, 0.40, kz, kz + 0.885, kc, 1, "+x-x"); K.box(0.30, 0.45, 0, 0.40, kz, kz + 0.885, kc, 1, "+y"); K.box(-0.45, -0.30, 0, 0.40, kz, kz + 0.885, kc, 1, "+y"); }
        K.box(-0.30, 0.30, 0, 0.33, g0 + 2.3, g0 + 37.7, 0x4a3b2a, 1, "+y"); K.box(-0.45, 0.45, 0, 0.40, g0 + 2.3, g0 + 37.7, 0x1b1a19, 1, "+z-z");
      }
    }
    put(W); put(K, false);
    var hedge = []; for (var hz = -186; hz < 187; hz += 1.7) { if (inGap(hz, 5.2) || Math.abs(((hz % 20) + 20) % 20 - 10) < 1.9 || Q() < 0.08) continue; hedge.push({ x: 0, y: 0.32, z: hz, ry: Q() < 0.5 ? 0 : Math.PI, s: 0.85 + Q() * 0.45, col: 0.8 + Q() * 0.3 }); }
    many(hedgeGeo(4), plantMat(), hedge, 100, false);

    // tetrapods, tipped one on another all along the wall's foot
    var T = new Kit(), dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], cT = rgb(0x8b8378);
    dirs.forEach(function (d) { var l = Math.sqrt(3), n = [d[0] / l, d[1] / l, d[2] / l]; T.tube([[0, 0, 0, 0.40], [n[0] * 0.95, n[1] * 0.95, n[2] * 0.95, 0.225], [n[0] * 1.06, n[1] * 1.06, n[2] * 1.06, 0.15], [n[0] * 1.09, n[1] * 1.09, n[2] * 1.09, 0.001]], 7, cT, 1); });
    var tets = [];
    for (var row = 0; row < 4; row++) for (var tz = -191; tz < 191; tz += 1.5) {
      var zz = tz + (Q() - 0.5) * 0.7 + (row % 2) * 0.75; if (inGap(zz, 3.1)) continue; var up = row === 3 ? 1 : 0; if (up && Q() < 0.35) continue;
      tets.push({ x: (up ? 17.6 : 17.05 + row * 1.25) + (Q() - 0.5) * 0.5, y: up ? 1.0 + Q() * 0.15 : 0.32 + Q() * 0.22 - row * 0.08, z: zz, rx: Q() * 6.28, ry: Q() * 6.28, rz: Q() * 6.28, s: 0.86 + Q() * 0.2, col: up ? 0.95 + Q() * 0.2 : 0.62 + Q() * 0.3 });
    }
    for (var tn = 0; tn < T.p.length; tn += 3) {                                  // the arms run into one another: no hard seams at the middle
      var px = T.p[tn], py = T.p[tn + 1], pw = T.p[tn + 2], pl = Math.hypot(px, py, pw), bl = Math.max(0, 1 - pl / 0.62) * 2.2; if (bl <= 0) continue;
      var ax = T.n[tn] + px / pl * bl, ay = T.n[tn + 1] + py / pl * bl, az = T.n[tn + 2] + pw / pl * bl, al = Math.hypot(ax, ay, az); T.n[tn] = ax / al; T.n[tn + 1] = ay / al; T.n[tn + 2] = az / al;
    }
    many(T.geo(), mat(), tets, 96, false);
    for (g0 = -200; g0 < 200; g0 += 40) for (var cz = g0 + 5.4; cz < g0 + 35; cz += 4.9) if (Math.abs(cz) < 190) PH.addBox(18.05, cz, 3.2, 4.9, "prop", 1.15);     // hopped over from the wall, not walked through

    // lamps every 20 m along the edge of the walk; the glow that makes the necklace
    var L = []; for (var lz = -190; lz <= 190; lz += 20) { L.push({ x: 9.72, y: 0.17, z: lz }); PH.addCircle(9.72, lz, 0.17); dark.push({ x: 9.72, y: 0.185, z: lz, sx: 1.0, sz: 1.0 }); }
    lamps(L);

    // palms and trees on the walk, rain trees on the shop side; where the old ones stood, so nobody's way changes
    var palms = [[], [], []], trees = [[], []];
    for (var pz = -176; pz <= 176; pz += 16) {
      var n = Math.round((pz + 176) / 16);
      if (n % 3 === 2) { trees[1].push({ x: 10.2, y: 0.15, z: pz, ry: Q() * 6.28, s: 0.72 + Q() * 0.14 }); dark.push({ x: 10.2, y: 0.19, z: pz, sx: 5, sz: 5 }); }
      else { palms[n % 3 + (n % 2)].push({ x: 10.2, y: 0.1, z: pz, ry: Q() * 6.28, s: 0.86 + Q() * 0.26 }); dark.push({ x: 10.2, y: 0.19, z: pz, sx: 2.4, sz: 2.4 }); }
      if (pz + 8 <= 176) { trees[n % 2].push({ x: -10.0, y: 0.12, z: pz + 8, ry: Q() * 6.28, s: 0.88 + Q() * 0.22, col: 0.85 + Q() * 0.2 }); dark.push({ x: -10.0, y: 0.19, z: pz + 8, sx: 6.5, sz: 6.5 }); }
    }
    palms.forEach(function (l, k) { if (l.length) many(palmGeo(11 + k * 7, 0.4 + k * 0.7), plantMat(), l, 200); });
    trees.forEach(function (l, k) { if (l.length) many(treeGeo(23 + k * 5, k ? 0.8 : 1.2, k ? 6.6 : 7.4), plantMat(), l, 200); });
    // the dark under the parapet, the houses and the shop awnings
    for (z = -190; z < 190; z += 9.5) dark.push({ x: 15.4, y: 0.186, z: z + 4.7, sx: 1.3, sz: 13 });
    for (z = -180; z <= 180; z += 20) dark.push({ x: -17.6, y: 0.03, z: z, sx: 4.6, sz: 21 });
    contacts(dark);
    skyline(); reclaimed(); boards(); rank();
    if (LVS.Civic && LVS.Civic.provide) LVS.Civic.provide(sit); else setTimeout(function () { if (LVS.Civic && LVS.Civic.provide) LVS.Civic.provide(sit); }, 3000);
  }
  // 🧱 the parapet is there to be sat on, facing the sea
  function sit(p, best) {
    if (!p || p.inVehicle || p.swim || p.lv) return null; var d = Math.abs(p.x - 15.8); if (d > 1.2 || d >= best || p.y > 1.2) return null;
    if (!seats.some(function (s) { return p.z > s[0] && p.z < s[1]; })) return null;
    return { d: d, label: "🪑 SIT ON THE WALL", act: function () { LVS.Civic.useAt({ x: 15.85, z: p.z, y: 0.17, yaw: Math.PI / 2, h: 0.70, pose: "tv", dur: Infinity, msg: "Move to get up" }); } };
  }

  // 👛 what the city's bonus is now: someone's dropped wallet, a note showing
  function wallet() {
    var K = new Kit(); K.box(-0.075, 0.075, 0, 0.022, -0.055, 0.055, 0x4a2a18, 3, "+x-x+y+z-z"); K.box(-0.07, 0.07, 0.022, 0.026, -0.05, 0.085, 0x9a8f6a, 3, "+x-x+y+z"); K.box(-0.075, 0.075, 0.026, 0.045, -0.055, 0.03, 0x5a3420, 3, "+x-x+y+z-z");
    return { geo: K.geo(), mat: mat() };
  }
  // a fishing boat riding at anchor, its cabin, nets and flags
  function boat(i) {
    var K = new Kit(), col = [0x2a4f7a, 0x8a2f26, 0x2f6a52, 0xb98a2a][i % 4], L = 5.2, N = 10, rows = [];
    for (var k = 0; k <= N; k++) { var t = k / N * 2 - 1, w = 1.0 * Math.pow(1 - Math.pow(Math.abs(t), t > 0 ? 2.2 : 5), 0.7) + 0.03, sh = 0.75 + 0.55 * Math.pow(Math.max(0, t), 2) + 0.15 * t * t; rows.push([[0, -0.25, t * L / 2], [w * 0.62, -0.1, t * L / 2], [w * 0.94, sh * 0.6, t * L / 2], [w, sh, t * L / 2]]); }
    for (k = 0; k < N; k++) for (var s = 0; s < 3; s++) { var a = rows[k], b = rows[k + 1], hx = rgb(s === 2 ? 0xc9c0a8 : s ? col : 0x3a2f28); K.quad([a[s][0], a[s][1], a[s][2]], [a[s + 1][0], a[s + 1][1], a[s + 1][2]], [b[s + 1][0], b[s + 1][1], b[s + 1][2]], [b[s][0], b[s][1], b[s][2]], hx, 1); K.quad([-b[s][0], b[s][1], b[s][2]], [-b[s + 1][0], b[s + 1][1], b[s + 1][2]], [-a[s + 1][0], a[s + 1][1], a[s + 1][2]], [-a[s][0], a[s][1], a[s][2]], hx, 1); }
    for (k = 0; k < N; k++) { a = rows[k][3]; b = rows[k + 1][3]; K.quad([-a[0], 0.55, a[2]], [-b[0], 0.55, b[2]], [b[0], 0.55, b[2]], [a[0], 0.55, a[2]], rgb(0x6a5138), 1); }
    K.box(-0.6, 0.6, 0.55, 1.75, -1.9, -0.6, 0xc9c2b0, 1); K.box(-0.72, 0.72, 1.75, 1.83, -2.05, -0.4, col, 3); K.box(-0.4, 0.4, 1.2, 1.6, -0.6, -0.59, 0x10161a, 2, "+z"); K.tube([[0, 0.5, 0.3, 0.05], [0, 4.1, 0.3, 0.03]], 6, 0x5a4028, 3); K.tube([[0, 1.3, 0.3, 0.03], [0, 2.4, 2.3, 0.02]], 5, 0x5a4028, 3);
    K.quad([0.01, 3.3, 0.28], [0.01, 3.3, -0.4], [0.01, 3.75, -0.42], [0.01, 3.75, 0.28], rgb(0xb5562a), 3); K.quad([-0.01, 3.75, 0.28], [-0.01, 3.75, -0.42], [-0.01, 3.3, -0.4], [-0.01, 3.3, 0.28], rgb(0xb5562a), 3); K.box(-0.5, 0.5, 0.55, 0.85, 0.7, 1.5, 0x2f6a6a, 3); 
    var g = new THREE.Group(), m = new THREE.Mesh(K.geo(), mat()); m.castShadow = true; g.add(m); return g;
  }
  // the bus shelter: steel posts, a curved roof, a perforated bench, a lit panel at one end
  function shelter() {
    var K = new Kit(), c = 0x555b5c, i, z;
    [-2.9, 0, 2.9].forEach(function (z) { K.box(0.62, 0.74, 0, 2.45, z - 0.06, z + 0.06, c, 3, "+x-x+z-z"); K.tube([[0.68, 2.4, z, 0.045], [0.35, 2.62, z, 0.045], [-0.9, 2.68, z, 0.035]], 6, c, 3); });
    for (i = 0; i < 6; i++) { var x0 = 0.85 - i * 0.32, x1 = x0 - 0.32, y0 = 2.62 + 0.14 * Math.sin(i / 6 * 3), y1 = 2.62 + 0.14 * Math.sin((i + 1) / 6 * 3), cr = rgb(0x7a2a22); K.quad([x1, y1, 3.3], [x0, y0, 3.3], [x0, y0, -3.3], [x1, y1, -3.3], cr, 3); K.quad([x1, y1 - 0.05, -3.3], [x0, y0 - 0.05, -3.3], [x0, y0 - 0.05, 3.3], [x1, y1 - 0.05, 3.3], [0.2, 0.19, 0.18], 3); }
    K.box(-1.1, 0.86, 2.55, 2.63, -3.32, -3.28, 0x8f9492, 3); K.box(-1.1, 0.86, 2.55, 2.63, 3.28, 3.32, 0x8f9492, 3); K.box(-1.09, -1.05, 2.5, 2.72, -3.3, 3.3, 0xb98a1c, 3);
    for (i = 0; i < 4; i++) K.box(0.08 + i * 0.1, 0.15 + i * 0.1, 0.45, 0.48, -2.6, 1.6, 0x8b9091, 3); [-2.3, -0.5, 1.3].forEach(function (z) { K.box(0.1, 0.46, 0.40, 0.45, z - 0.03, z + 0.03, c, 3); K.box(0.25, 0.31, 0, 0.4, z - 0.03, z + 0.03, c, 3); });
    K.box(0.60, 0.64, 0.9, 2.1, -2.8, -0.1, 0x9aa6a4, 3, "+x-x+y+z-z"); K.box(-0.5, 0.55, 0.35, 2.2, 2.55, 2.72, 0x3a3e40, 3); K.box(-0.42, 0.47, 0.45, 2.1, 2.54, 2.55, 0xb7a888, 2.5, "-z"); K.box(-0.42, 0.47, 0.45, 2.1, 2.72, 2.73, 0x7a2f2a, 2.5, "+z");
    var g = new THREE.Group(), m = new THREE.Mesh(K.geo(), mat()); m.castShadow = true; m.receiveShadow = true; g.add(m); return g;
  }
  // loose footballs, pots, crates and buckets: kept by the shop walls and on the sand, not in the road (js/03v-climate.js)
  function loose(i) { var k = i % 4; return k === 0 ? { x: 27 + i, z: -14 + i * 5 } : { x: -17.1 - (k === 2 ? 0.1 : 0), z: [0, 8.9, 10.9, 9.9][k] + Math.floor(i / 4) * 20 - 40 }; }

  // how high a camera at (x, z) may go: the underside of the bus shelter's roof, or anything
  function roofAt(x, z) { return x > 11.4 && x < 13.6 && z > -25.4 && z < -18.6 ? 2.45 : 1e9; }
  function update(dt) {
    if (!G || !st) return;
    var n = LVS.Climate && LVS.Climate.night ? LVS.Climate.night() : 0; n = Math.max(0, Math.min(1, (n - 0.35) / 0.45)); U.uNight.value = n; U.uWet.value = LVS.Climate && LVS.Climate.wet ? LVS.Climate.wet() : 0;
    if (sky && st.scene.fog) sky.material.uniforms.fog.value.copy(st.scene.fog.color);
    if (glow) { glow.visible = pools.visible = n > 0.02; glow.material.opacity = n; pools.material.opacity = n; }
    lits.forEach(function (m) { m.material.emissiveIntensity = n * m.userData.lit; });
    if (wind) { wind.t.value += dt; var w = LVS.Climate && LVS.Climate.wind ? LVS.Climate.wind() : null; if (w) wind.w.value.set(w.x, w.z); }
  }
  // one street tree for the district's footpaths and park (js/03b-city.js): parts as its props want them
  function cityTree() { return [{ geo: treeGeo(61, 1.1, 7.6), mat: plantMat() }]; }

  return { build: build, update: update, skin: skin, indoor: indoor, glass: glass, ground: ground, signs: signs, roofAt: roofAt, wallet: wallet, boat: boat, shelter: shelter, loose: loose, cityTree: cityTree, Kit: Kit, mat: mat, uniforms: U, group: function () { return G; } };
})();
