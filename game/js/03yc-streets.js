/* =========================================================================
   LVS.Streets — 🛣 the ground, the roads, the trees, the street furniture and
   the air of the real places (js/03u-bharat.js), as you find them in Mumbai
   - Ground: tar with patches, cracks, oil and dust at its edges; wavy paving
     blocks; the Gateway's plaza in stone slabs; cement yards, worn lawns. No
     picture is seen to repeat: each is laid twice at two scales and mixed by
     soft noise, and every slab has a tone of its own.
   - A map of the whole place, one point a metre ("field"), holds how near the
     kerb is, the lamps' pools of light, the shade under the trees and the
     dirt where walls meet the ground: Low graphics has no shadows, so they are
     painted in here.
   - Lines, stop lines, zebras, arrows, manholes, patches, fallen leaves: flat
     pictures laid on the ground, one drawing for each 200 m square.
   - Trees: rain trees that reach over the road, banyans with hanging roots,
     ashokas, figs, coconut and royal palms, of trunk, limbs and sprays of real
     leaves. Near you each is a full tree; the rest are one light mesh a square.
     Each stays an object of its own for 🧩 Objects (the ids are the old ones).
   - Furniture: lamp posts, railings, bollards and chains, planted medians,
     name boards, hoardings (the brands are invented), bins, handcarts, stalls.
   - Beyond the edge: the city goes on, storey by storey, into the haze, and the
     sea to the horizon; the haze is the colour of the sky it meets.
   Pictures: assets/bharat/street/, made by tools/bharat/streets.py.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Streets = (function () {
  var N = 800, BASE = "assets/bharat/street/", tl = null, tex = {}, T = null;
  var U = { uNight: { value: 0 }, uShade: { value: 0.6 }, uT: { value: 0 }, uWind: { value: null }, uLod: { value: null }, uNoise: { value: null } };
  // the look of each city's ground: tones of the paving, the open ground, its slabs
  var LOOK = {
    mumbai: { pave: [[0.74, 0.72, 0.67], [0.70, 0.47, 0.38]], yard: [0.60, 0.56, 0.49], earth: 0.35, slab: [[0.80, 0.73, 0.61], [0.60, 0.59, 0.57]], band: [0.34, 0.33, 0.33], turn: 0.661, kerb: 1, ang: 0.36, dust: [0.42, 0.36, 0.28] },
    jaipur: { pave: [[0.86, 0.66, 0.54], [0.78, 0.55, 0.45]], yard: [0.78, 0.62, 0.48], earth: 0.6, slab: [[0.86, 0.66, 0.54], [0.80, 0.60, 0.48]], band: [0.55, 0.36, 0.30], turn: 0, kerb: 1, ang: 0.1, dust: [0.60, 0.45, 0.32] },
    varanasi: { pave: [[0.74, 0.65, 0.52], [0.68, 0.57, 0.46]], yard: [0.62, 0.55, 0.45], earth: 0.55, slab: [[0.76, 0.66, 0.52], [0.66, 0.58, 0.48]], band: [0.42, 0.36, 0.30], turn: 0.2, kerb: 0, ang: 0.2, dust: [0.50, 0.42, 0.32] },
    amritsar: { pave: [[0.98, 0.96, 0.92], [0.90, 0.88, 0.85]], yard: [0.68, 0.61, 0.52], earth: 0.4, slab: [[0.98, 0.96, 0.92], [0.92, 0.89, 0.84]], band: [0.30, 0.28, 0.27], turn: 0, kerb: 0, ang: 0, dust: [0.52, 0.45, 0.36], marble: true }
  };
  // open ground laid in slabs: the Gateway's forecourt and its two moles
  var PLAZA = { mumbai: [[143, -90], [152, -100], [183, -70], [194, -48], [262, -52], [262, 96], [100, 84], [126, 50], [137, 12], [131, 0], [180, -33]] };
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function hash(x, z) { var h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h); }
  function within(L, x, z) { var r = false; for (var i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i][1] > z) !== (L[j][1] > z) && x < (L[j][0] - L[i][0]) * (z - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) r = !r; return r; }
  function plaza(P, x, z) { return !!PLAZA[P.key] && within(PLAZA[P.key], x, z); }
  var lastP = 0; function pause() { if (performance.now() - lastP < 60) return Promise.resolve(); return new Promise(function (r) { setTimeout(function () { lastP = performance.now(); r(); }, 0); }); }      // a breath for the picture, not more often than needed
  function pic(url, o) {                          // a picture, loaded once and kept
    if (tex[url]) return tex[url]; o = o || {}; tl = tl || new THREE.TextureLoader(); var t = tex[url] = tl.load((LVS.assetBase ? LVS.assetBase() : "") + url); t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (!o.raw) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso || 4; return t;
  }

  /* ---------------- the field: one point a metre ---------------- */
  function blur(A, r) {                           // a box blur, twice: soft enough
    var B = new Float32Array(N * N), k = 1 / (2 * r + 1), p, q, s, i, j;
    for (p = 0; p < 2; p++) {
      for (j = 0; j < N; j++) { s = 0; for (i = -r; i <= r; i++) s += A[j * N + Math.max(0, i)]; for (i = 0; i < N; i++) { B[j * N + i] = s * k; s += A[j * N + Math.min(N - 1, i + r + 1)] - A[j * N + Math.max(0, i - r)]; } }
      for (i = 0; i < N; i++) { s = 0; for (j = -r; j <= r; j++) s += B[Math.max(0, j) * N + i]; for (j = 0; j < N; j++) { A[j * N + i] = s * k; q = Math.min(N - 1, j + r + 1); s += B[q * N + i] - B[Math.max(0, j - r) * N + i]; } }
    }
    return A;
  }
  function stamp(A, x, z, r, v, soft) { var ci = x + 400, cj = z + 400; for (var j = Math.max(0, Math.floor(cj - r)); j <= Math.min(N - 1, cj + r); j++) for (var i = Math.max(0, Math.floor(ci - r)); i <= Math.min(N - 1, ci + r); i++) { var d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / r; if (d >= 1) continue; var k = v * Math.min(1, (1 - d) * (soft || 1)); A[j * N + i] = 1 - (1 - A[j * N + i]) * (1 - k); } }
  async function field(P) {
    var D = P.data, road = new Float32Array(N * N), lamp = new Float32Array(N * N), wall = new Float32Array(N * N), shade = new Float32Array(N * N), i, j, k, c = document.createElement("canvas"), g; c.width = c.height = N; g = c.getContext("2d", { willReadFrequently: true });
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) { k = (j * 2) * 1600 + i * 2; road[j * N + i] = ((P.kind[k] === 1) + (P.kind[k + 1] === 1) + (P.kind[k + 1600] === 1) + (P.kind[k + 1601] === 1)) / 4; }
    g.fillStyle = "#fff"; D.b.forEach(function (b) { var B = LVS.Objects.building(P.key, b); if (!B) return; g.beginPath(); B[0].forEach(function (r) { for (var n = 0; n < r.length; n += 2) g[n ? "lineTo" : "moveTo"](r[n] / 10 + 400, r[n + 1] / 10 + 400); g.closePath(); }); g.fill("evenodd"); });
    var px = g.getImageData(0, 0, N, N).data; P.solid = new Uint8Array(N * N); for (i = 0; i < N * N; i++) { wall[i] = px[i * 4] / 255; P.solid[i] = px[i * 4] > 100 ? 1 : 0; }
    await pause(); P.flora = flora(P); blur(road, 1); blur(wall, 1); await pause();
    P.flora.forEach(function (t) { var f = KIND[t.k]; stamp(shade, t.x + t.cx * 0.8, t.z + t.cz * 0.8, f.r * t.s * 1.1, f.dark, 1.7); });
    D.lamps.forEach(function (l) { var a = l[2] / 100, x = l[0] / 10 + Math.sin(a) * 1.6, z = l[1] / 10 + Math.cos(a) * 1.6; stamp(lamp, x, z, 25, 0.5, 1); stamp(lamp, x, z, 5, 0.4, 1); });
    var F = new Uint8Array(N * N * 4); for (i = 0; i < N * N; i++) { F[i * 4] = road[i] * 255; F[i * 4 + 1] = lamp[i] * 255; F[i * 4 + 2] = wall[i] * 255; F[i * 4 + 3] = shade[i] * 255; }
    P.field = new THREE.DataTexture(F, N, N); P.field.magFilter = P.field.minFilter = THREE.LinearFilter; P.field.needsUpdate = true; P.own.push(P.field); await pause();
  }

  /* ---------------- ground materials ---------------- */
  var HEAD = "uniform sampler2D uField, uNoise, uMap2, uNor; uniform float uNight, uShade, uT; varying vec3 vP;\nvec2 gUV = vec2(0.0); vec3 gNx = vec3(0.0); vec4 fd, n1, n2;\nmat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }\nfloat h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }\nfloat dap(vec2 q) { vec2 i = floor(q), f = fract(q) - 0.5; float h = h21(i); return (1.0 - smoothstep(0.08, 0.36, length(f - (vec2(h, fract(h * 7.3)) - 0.5) * 0.35))) * step(0.45, fract(h * 13.1)); }\n";      // (dap: round spots of sun between the leaves)
  var FIELD = " vec2 p = vP.xz; fd = texture2D(uField, p / 800.0 + 0.5); n1 = texture2D(uNoise, p / 83.0); n2 = texture2D(uNoise, p.yx / 17.3 + 0.31); vec3 g = vec3(1.0);\n";
  // what the field says: dirt and dimness at the walls, dappled shade under the trees
  var LIT = " g *= 1.0 - 0.6 * smoothstep(0.02, 0.5, fd.b); { vec2 sw = p + vec2(sin(uT * 0.5), cos(uT * 0.4)) * 0.03; float dp = max(dap(sw * 1.35), dap(rot(0.7) * sw * 2.6)) * smoothstep(0.42, 0.6, n2.r) * (1.0 - smoothstep(0.25, 0.9, length(fwidth(p)))) * 0.75; g *= 1.0 - uShade * smoothstep(0.02, 0.6, fd.a) * (1.0 - dp); }\n";
  var BODY = {
    road: "vec3 a = texture2D(map, p / 5.0).rgb, b = texture2D(map, rot(0.9) * p / 7.9 + 0.37).rgb; g = mix(a, b, smoothstep(0.4, 0.6, n2.r)); { float m = dot(g, vec3(0.333)); g = mix(vec3(0.068), g, 0.55); } g *= 1.12 * mix(0.76, 1.2, smoothstep(0.25, 0.75, n1.r));\n" +
      " float nw = smoothstep(0.585, 0.625, n1.g + (n2.b - 0.5) * 0.05); g *= 1.0 - 0.2 * nw; float e = 1.0 - smoothstep(0.5, 1.0, fd.r); g *= mix(1.0, 0.9 + 0.35 * n2.g, 0.8); g = mix(g, DUST * (0.5 + 0.7 * n2.a), e * (0.35 + 0.6 * smoothstep(0.4, 0.62, n2.g)) * 0.75); g = mix(g, g * vec3(1.08, 1.0, 0.9), 0.6); gUV = p / 5.0; gNx = vec3(1.0, 0.0, 0.5);\n",
    pave: "vec2 q = rot(ANG) * p; gUV = q / 1.6; vec3 a = texture2D(map, gUV).rgb; float z = smoothstep(0.497, 0.503, texture2D(uNoise, p / 211.0 + 0.13).r); vec3 tn = mix(PA, PB, z); g = a * tn * 1.2; g *= mix(0.78, 1.16, n1.r) * mix(0.8, 1.15, n2.g); g = mix(g, DUST * 0.6, 0.55 * smoothstep(0.53, 0.72, n2.r)); g *= 1.0 - 0.4 * smoothstep(0.6, 0.7, n1.b * 0.5 + n2.a * 0.5); gNx = vec3(cos(ANG), sin(ANG), 0.9);\n",
    slab: "vec2 q = rot(ANG) * p; vec2 s = q / SIZE, w = fwidth(q); float ry = floor(s.y); s.x += 0.5 * mod(ry, 2.0); vec2 id = floor(s), f = s - id, e2 = min(f, 1.0 - f) * SIZE; float d = min(e2.x, e2.y), wd = max(w.x, w.y), h = h21(id), h2 = h21(id + 7.3);\n" +
      " vec3 tn = mix(PA, PB, step(0.6, h2)) * (0.88 + 0.22 * h); float bn = step(mod(ry, 14.0), 0.5) + step(mod(floor(q.x / SIZE.x + 0.25), 12.0), 0.5); tn = mix(tn, BAND * (0.85 + 0.3 * h), min(1.0, bn) * BANDS); gUV = q / 2.1 + vec2(h, h2) * 5.0; vec3 a = textureGrad(map, gUV, dFdx(q / 2.1), dFdy(q / 2.1)).rgb; a = mix(vec3(0.33), a, 0.6); g = a * tn * 1.2; float jt = (1.0 - smoothstep(0.004, 0.011 + wd, d)) * (1.0 - smoothstep(0.03, 0.16, wd)); g *= mix(0.74, 1.14, n1.r) * mix(0.82, 1.12, n2.r); g = mix(g, DUST * 0.55, 0.42 * smoothstep(0.52, 0.72, n2.g)); g *= 1.0 - 0.3 * smoothstep(0.55, 0.62, n1.b * 0.6 + n2.b * 0.4); g *= 1.0 - 0.72 * jt; gNx = vec3(cos(ANG), sin(ANG), 0.5);\n",
    yard: "vec3 c = texture2D(map, p / 2.7).rgb * 0.6 + texture2D(map, rot(1.1) * p / 9.1).rgb * 0.4; c *= YARD * 1.15; vec2 q = rot(ANG) * p / 3.2, f = fract(q), w = fwidth(q); float d = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); float jt = (1.0 - smoothstep(0.003, 0.007 + max(w.x, w.y), d)) * (1.0 - smoothstep(0.02, 0.12, max(w.x, w.y))); c *= (0.86 + 0.24 * h21(floor(q))) * (1.0 - 0.55 * jt);\n" +
      " vec3 s = mix(texture2D(uMap2, p / 4.3).rgb, texture2D(uMap2, rot(0.7) * p / 11.9).rgb, 0.45) * 1.3 * YARD / 0.45; float k = smoothstep(0.49, 0.53, n1.g * 0.55 + n2.r * 0.45 + (EARTH - 0.5) * 0.24 + fd.a * 0.05); g = mix(c, s, k); g *= mix(0.72, 1.2, n1.r) * mix(0.82, 1.14, n2.g); g = mix(g, vec3(0.055, 0.075, 0.025), 0.75 * smoothstep(0.05, 0.3, fd.b) * smoothstep(0.52, 0.62, n2.b)); gUV = p / 2.7; gNx = vec3(1.0, 0.0, 0.6);\n",
    green: "vec3 a = mix(texture2D(map, p / 3.3).rgb, texture2D(map, rot(1.3) * p / 8.7).rgb, 0.45), s = mix(texture2D(uMap2, p / 4.1).rgb, texture2D(uMap2, rot(0.7) * p / 10.3).rgb, 0.5) * vec3(0.95, 0.82, 0.68); a *= vec3(0.62, 0.86, 0.42) * mix(0.7, 1.25, n1.r); float k = smoothstep(0.46, 0.56, n1.g * 0.5 + n2.r * 0.5 + fd.a * 0.07 - 0.02); g = mix(a, s, k * 0.92) * mix(0.8, 1.15, n2.g) * 1.15; gUV = p / 4.0; gNx = vec3(1.0, 0.0, 0.0);\n",
    // the kerb: colour = (its paint: 0 none, 1 white, 2 yellow; a way along it in metres)
    kerb: "vec2 kq = p * 0.45 + vP.y * vec2(0.9, 0.6); g = texture2D(map, kq).rgb * vec3(1.05, 1.0, 0.92); float ln = min(fract(vKerb.y), 1.0 - fract(vKerb.y)); if (vKerb.x > 0.5) { vec3 pt = mix(vec3(0.045), vKerb.x > 1.5 ? vec3(0.62, 0.38, 0.03) : vec3(0.62, 0.60, 0.55), step(0.5, fract(vKerb.y * 0.5))); g = mix(g, pt, smoothstep(0.30, 0.42, texture2D(uNoise, kq * 1.4).b * 0.6 + n2.a * 0.4) * 0.92); } g *= mix(0.75, 1.1, n2.g) * (0.55 + 0.45 * smoothstep(0.0, 0.03, ln));\n"
  };
  function v3(a) { return "vec3(" + a.map(function (v) { return (v * v).toFixed(4); }).join(",") + ")"; }     // (the tones above are as the eye sees them)
  function mat(P, kind, o) {
    o = o || {}; var L = LOOK[P.key], m = new THREE.MeshStandardMaterial({ map: pic(o.map), roughness: 1, metalness: 0 }), slab = kind === "slab", key = "street-" + kind + P.key + (o.fine || "");
    var defs = "#define DUST " + v3(L.dust) + "\n#define PA " + v3(slab ? L.slab[0] : L.pave[0]) + "\n#define PB " + v3(slab ? L.slab[1] : L.pave[1]) + "\n#define BAND " + v3(L.band) + "\n#define BANDS " + (o.fine ? "0.0" : "0.85") + "\n#define YARD " + v3(L.yard) + "\n#define EARTH " + L.earth.toFixed(2) + "\n#define SIZE vec2(" + (o.fine ? "0.9, 0.9" : "1.2, 0.6") + ")\n#define ANG " + (slab ? L.turn : L.ang).toFixed(3) + "\n";
    var u = { uField: { value: P.field }, uMap2: { value: o.map2 ? pic(o.map2) : null }, uNor: { value: o.nor ? pic(o.nor, { raw: true }) : null } };
    m.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, u, U); var k = kind === "kerb";
      s.vertexShader = (k ? "attribute vec2 aKerb; varying vec2 vKerb;\n" : "") + "varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position;" + (k ? " vKerb = aKerb;" : ""));
      s.fragmentShader = defs + (k ? "varying vec2 vKerb;\n" : "") + HEAD + s.fragmentShader.replace("#include <map_fragment>", "{" + FIELD + BODY[kind] + LIT + " diffuseColor.rgb *= g; }")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(8.5, 5.9, 3.3) * fd.g * uNight;")
        .replace("#include <normal_fragment_maps>", o.nor ? "{ vec2 nt = (texture2D(uNor, gUV).xy * 2.0 - 1.0) * gNx.z; vec3 wn = vec3(gNx.x * nt.x + gNx.y * nt.y, 1.0, -gNx.y * nt.x - gNx.x * nt.y); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }" : "");
    };
    m.customProgramCacheKey = function () { return key; }; P.own.push(m); return m;
  }

  /* ---------------- how high the ground really is drawn ---------------- */
  // (the ground is flat triangles between corners 20 m apart: what lies on it must follow them, not the smooth land)
  function Height() { this.c = {}; }
  Height.prototype.add = function (B) { for (var i = 0; i < B.i.length; i += 3) { var t = [B.i[i] * 3, B.i[i + 1] * 3, B.i[i + 2] * 3].map(function (k) { return [B.p[k], B.p[k + 1], B.p[k + 2]]; }), x0 = Math.min(t[0][0], t[1][0], t[2][0]), x1 = Math.max(t[0][0], t[1][0], t[2][0]), z0 = Math.min(t[0][2], t[1][2], t[2][2]), z1 = Math.max(t[0][2], t[1][2], t[2][2]); for (var a = Math.floor(x0 / 5); a <= Math.floor(x1 / 5); a++) for (var b = Math.floor(z0 / 5); b <= Math.floor(z1 / 5); b++) (this.c[a * 1000 + b] || (this.c[a * 1000 + b] = [])).push(t); } };
  Height.prototype.at = function (x, z, or) { var L = this.c[Math.floor(x / 5) * 1000 + Math.floor(z / 5)], best = null; if (L) for (var i = 0; i < L.length; i++) { var t = L[i], a = t[0], b = t[1], c = t[2], d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; var u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < -0.001 || v < -0.001 || u + v > 1.001) continue; var y = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (best === null || y > best) best = y; } return best === null ? or : best; };

  /* ---------------- flat pictures on the ground ---------------- */
  var CELL = { white: [0, 0, 64, 256], yellow: [64, 0, 64, 256], zebra: [128, 0, 128, 256], arrow: [256, 0, 96, 256], turn: [352, 0, 128, 256], crack: [480, 0, 256, 256], crack2: [736, 0, 256, 256], tar: [0, 256, 256, 192], trench: [256, 256, 256, 96], strip: [256, 352, 256, 96], oil: [512, 256, 192, 192], oil2: [704, 256, 192, 192], paan: [896, 256, 128, 128], shadow: [768, 840, 128, 128], manhole: [0, 448, 192, 192], drain: [192, 448, 256, 192], leaves: [448, 448, 256, 192], leaves2: [704, 448, 256, 192], litter: [0, 640, 256, 192], dust: [256, 640, 256, 192], pit: [512, 640, 192, 192], broken: [704, 640, 256, 192], slow: [0, 840, 256, 180], bus: [256, 840, 224, 180] };
  function Decals(P) { this.P = P; this.t = {}; }
  // cell laid w across and l along the way (sin yaw, cos yaw) points
  Decals.prototype.put = function (cell, x, z, w, l, yaw, tone) {
    if (Math.abs(x) > 397 || Math.abs(z) > 397) return; var k = Math.floor(x / 200) + "," + Math.floor(z / 200), B = this.t[k] || (this.t[k] = new T.Buf()), C = CELL[cell], nw = Math.max(1, Math.ceil(w / 2.6)), nl = Math.max(1, Math.ceil(l / 2.6)), s = Math.sin(yaw), c = Math.cos(yaw), P = this.P, b = B.p.length / 3, e = 1.5, col = tone || WHITE;
    for (var j = 0; j <= nl; j++) for (var i = 0; i <= nw; i++) { var a = (i / nw - 0.5) * w, d = (j / nl - 0.5) * l, px = x + c * a + s * d, pz = z - s * a + c * d; B.v(px, P.H.at(px, pz, T.at0(P, px + P.ox, pz + P.oz)) + 0.012, pz, (C[0] + e + (C[2] - 2 * e) * (1 - i / nw)) / 1024, 1 - (C[1] + e + (C[3] - 2 * e) * (1 - j / nl)) / 1024, col); }
    for (j = 0; j < nl; j++) for (i = 0; i < nw; i++) { var q = b + j * (nw + 1) + i; B.quad(q, q + nw + 1, q + nw + 2, q + 1); }
  };
  Decals.prototype.done = function () {
    var P = this.P, m = new THREE.MeshStandardMaterial({ map: pic(BASE + "decals.webp", { clamp: true, aniso: 8 }), transparent: true, depthWrite: false, roughness: 0.95, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), u = { uField: { value: P.field } };
    m.onBeforeCompile = function (s) { Object.assign(s.uniforms, u, U); s.vertexShader = "varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position;"); s.fragmentShader = HEAD.replace(", uMap2, uNor", "") + s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n if (diffuseColor.a < 0.03) discard; {" + FIELD + LIT + " diffuseColor.rgb *= g; }").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(8.5, 5.9, 3.3) * fd.g * uNight;"); };
    m.customProgramCacheKey = function () { return "street-decal"; }; P.own.push(m); P.wet.push(m);
    var t = this.t; Object.keys(t).forEach(function (k) { var q = t[k].mesh(m); if (q) { q.renderOrder = 1; q.castShadow = false; P.group.add(q); } });
  };
  var WHITE = null;

  /* ---------------- the roads: where they run, where they meet ---------------- */
  function roads(P) {                             // → [{ L: [[x, z]…], w, c, name, len }], cut to the square
    return P.data.roads.map(function (r) { var L = [], q = r[0], n = 0; for (var i = 0; i < q.length; i += 2) { L.push([q[i] / 10, q[i + 1] / 10]); if (i) n += Math.hypot(L[i / 2][0] - L[i / 2 - 1][0], L[i / 2][1] - L[i / 2 - 1][1]); } return { L: L, w: r[1] / 10, c: r[2], name: r[3], len: n }; });
  }
  function along(R, s) { var L = R.L, i, l; for (i = 1; i < L.length; i++) { l = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (s <= l || i === L.length - 1) { var t = Math.min(1, s / (l || 1)); return { x: L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, z: L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t, tx: (L[i][0] - L[i - 1][0]) / (l || 1), tz: (L[i][1] - L[i - 1][1]) / (l || 1) }; } s -= l; } return null; }
  function reach(P, x, z, nx, nz, max) { for (var d = 0.5; d < max; d += 0.5) if (T.kindAt(P, x + nx * d, z + nz * d) !== 1) return d - 0.25; return max; }
  function into(P, x, z) { return Math.abs(x) < 396 && Math.abs(z) < 396; }
  // every 1.5 m of every carriageway: how far the tar goes either side, and the other half of a divided road
  function survey(P) {
    var R0 = roads(P), wide = R0.some(function (r) { return r.w >= 6; }) ? 6 : 4.5, R = R0.filter(function (r) { return r.w >= wide; }), S = [], G = {}, k;
    R.forEach(function (r, ri) { r.S = []; for (var s = 0.75; s < r.len; s += 1.5) { var a = along(r, s); a.r = ri; a.s = s; a.in = into(P, a.x, a.z); a.a = a.in ? reach(P, a.x, a.z, a.tz, -a.tx, 14) : 0; a.b = a.in ? reach(P, a.x, a.z, -a.tz, a.tx, 14) : 0; r.S.push(a); S.push(a); k = Math.floor(a.x / 15) + "," + Math.floor(a.z / 15); (G[k] || (G[k] = [])).push(a); } });      // a: to the left of the way it was drawn, b: to its right
    S.forEach(function (a) { var ci = Math.floor(a.x / 15), cj = Math.floor(a.z / 15), bl = 1.2; for (var i = ci - 1; i <= ci + 1; i++) for (var j = cj - 1; j <= cj + 1; j++) (G[i + "," + j] || []).forEach(function (b) { if (b.r === a.r || Math.abs(a.tx * b.tx + a.tz * b.tz) < 0.95) return; var dx = b.x - a.x, dz = b.z - a.z, lo = Math.abs(dx * a.tx + dz * a.tz), la = dx * a.tz - dz * a.tx; if (Math.abs(la) < 5 || Math.abs(la) > 13 || lo > bl) return; bl = lo; a.twin = b; a.side = la > 0 ? 1 : -1; a.gap = Math.abs(la); }); });
    S.forEach(function (a) { var h = R[a.r].w / 2, l = a.twin && a.side > 0, r = a.twin && a.side < 0; a.open = !a.in || (!l && a.a > h + 1.4) || (!r && a.b > h + 1.4); });
    return R;
  }
  // the mouths of a road at its junctions
  function mouths(P, R) {
    var M = [];
    R.forEach(function (r, ri) { [0, 1].forEach(function (end) {
      var e = r.L[end ? r.L.length - 1 : 0]; if (!into(P, e[0], e[1]) || r.len < 26) return; var n = 0, big = 0;
      R.forEach(function (o, oi) { if (oi === ri) return; var near = o.S.some(function (q) { return Math.hypot(q.x - e[0], q.z - e[1]) < 6; }), q = o.S[0]; if (!near || !q) return; var p = o.S.reduce(function (b, c) { return Math.hypot(c.x - e[0], c.z - e[1]) < Math.hypot(b.x - e[0], b.z - e[1]) ? c : b; }), m = r.S[end ? r.S.length - 1 : 0]; if (Math.abs(p.tx * m.tx + p.tz * m.tz) < 0.8) { n++; big = Math.max(big, o.w); } });
      if (!n) return; for (var i = 0; i < 18; i++) { var a = r.S[end ? r.S.length - 1 - i : i]; if (!a) return; if (a.open) continue; if (r.len - i * 1.5 < 18) return; M.push({ r: r, i: end ? r.S.length - 1 - i : i, dir: end ? -1 : 1, big: big }); return; }
    }); });
    return M;
  }
  function marks(P, D) {
    var R = P.roads = survey(P), M = P.mouths = mouths(P, R), keep = [], rn = rnd(808), city = P.key !== "varanasi"; P.medians = [];
    function yawOf(a) { return Math.atan2(a.tx, a.tz); }
    if (city) M.forEach(function (m) {
      if (m.r.w < 7 && m.big < 7.5) return; var S = m.r.S, q = S[m.i + m.dir * 2], st = S[m.i + m.dir * 5], ar = S[m.i + m.dir * 10]; if (!q || !st || q.open || st.open) return;
      if (keep.some(function (k) { return Math.hypot(k.x - q.x, k.z - q.z) < 5; })) return; keep.push({ x: q.x, z: q.z }, { x: st.x, z: st.z }); m.at = q; m.stop = st;
      var h = m.r.w / 2, L = q.twin && q.side > 0 ? q.gap / 2 - 0.5 : q.a, B = q.twin && q.side < 0 ? q.gap / 2 - 0.5 : q.b, y = yawOf(q); for (var o = -B + 0.45; o < L - 0.4; o += 0.95) D.put("zebra", q.x + q.tz * o, q.z - q.tx * o, 0.5, 3, y);
      // you stop on the left of the road, coming to the junction
      var to = -m.dir, whole = !!st.twin, lo = whole ? -B : to > 0 ? 0.1 : -B, hi = whole ? L : to > 0 ? L : -0.1, mid = (lo + hi) / 2, wd = hi - lo - 0.5; if (wd > 1) D.put("white", st.x + st.tz * mid, st.z - st.tx * mid, wd, 0.34, y); 
      if (ar && !ar.open && m.r.w >= 7.5) { D.put(rn() < 0.6 ? "arrow" : "turn", ar.x + ar.tz * mid, ar.z - ar.tx * mid, 0.9, 3.2, y + (to > 0 ? 0 : Math.PI)); keep.push({ x: ar.x, z: ar.z }); }
    });
    function free(a, r) { return !keep.some(function (k) { return Math.abs(k.x - a.x) < r && Math.abs(k.z - a.z) < r; }); }
    R.forEach(function (r) {
      var big = r.w >= 7.5, n = 0, run = null;
      r.S.forEach(function (a, i) {
        if (a.open) { run = null; return; } var y = yawOf(a);
        if (city && i % (big ? 4 : 5) === 0 && free(a, 3.4)) D.put("white", a.x, a.z, 0.14, big ? 2.6 : 1.6, y);
        if (city && big && r.c !== "service") [1, -1].forEach(function (s) { if (a.twin && a.side === s) return; var e = s > 0 ? a.a : a.b; if (Math.abs(e - r.w / 2) > 1.1) return; D.put("yellow", a.x + a.tz * s * (e - 0.38), a.z - a.tx * s * (e - 0.38), 0.12, 1.56, y); });
        if (a.twin && a.r < a.twin.r && !a.twin.open && free(a, 4.5)) { var mx = (a.x + a.twin.x) / 2, mz = (a.z + a.twin.z) / 2; if (!run || run.r !== a.twin.r) P.medians.push(run = { r: a.twin.r, L: [] }); run.L.push([mx, mz, a.tx, a.tz]); } else if (a.twin) run = null;
        if (i % 40 === 21 && big && rn() < 0.4) D.put(rn() < 0.7 ? "slow" : "bus", a.x + a.tz * r.w * 0.24, a.z - a.tx * r.w * 0.24, 1.9, 2.6, y);
        n++;
      });
    });
    P.medians = P.medians.filter(function (m) { return m.L.length > 5; });
    return R;
  }
  function wear(P, D) {                           // patches, cracks, oil, covers, leaves
    var rn = rnd(515), C = new THREE.Color();
    function tone(k) { return C.setRGB(k, k, k); }
    P.roads.forEach(function (r) {
      r.S.forEach(function (a, i) {
        if (!a.in) return; var y = Math.atan2(a.tx, a.tz), w = Math.min(a.a, r.w / 2), v = Math.min(a.b, r.w / 2), o = -v + rn() * (w + v), k = rn(), at = function (o) { return [a.x + a.tz * o, a.z - a.tx * o]; }, q = at(o * 0.75);
        if (k < 0.045) D.put("tar", q[0], q[1], 1 + rn() * 1.6, 1.2 + rn() * 3, y + (rn() - 0.5) * 0.1, tone(0.75 + rn() * 0.6)); else if (k < 0.065) D.put("strip", a.x, a.z, w + v - 0.6, 0.7 + rn() * 0.4, y, tone(0.8 + rn() * 0.5)); else if (k < 0.08) D.put("trench", q[0], q[1], 5 + rn() * 5, 0.6, y + Math.PI / 2, tone(0.9)); 
        else if (k < 0.15) D.put(rn() < 0.5 ? "crack" : "crack2", q[0], q[1], 2.4 + rn() * 2.4, 2.4 + rn() * 2.4, rn() * 6.3); else if (k < 0.25) D.put(rn() < 0.5 ? "oil" : "oil2", q[0], q[1], 0.8 + rn() * 1.5, 1 + rn() * 2.6, y); else if (k < 0.275) D.put("manhole", q[0], q[1], 0.78, 0.78, y);
        if (rn() < 0.3) { var s = rn() < 0.5 ? 1 : -1, e = s > 0 ? a.a : a.b; if (e < r.w / 2 + 1.2) { q = at(s * (e - 0.45)); D.put(rn() < 0.75 ? "dust" : rn() < 0.5 ? "litter" : "leaves", q[0], q[1], 0.9, 1.6 + rn() * 1.8, y, tone(0.8)); if (rn() < 0.12) { q = at(s * (e - 0.32)); D.put("drain", q[0], q[1], 0.45, 0.7, y); } } }
      });
    });
    for (var n = 0; n < 2600; n++) {
      var x = rn() * 780 - 390, z = rn() * 780 - 390, k = T.kindAt(P, x, z), y = rn() * 6.3, h = rn(); if (P.solid[(z + 400 | 0) * N + (x + 400 | 0)] || T.shoreD(P, x, z) < 1.5) continue;
      if (k === 2) { if (T.kindAt(P, x + 0.8, z) !== 2 || T.kindAt(P, x, z + 0.8) !== 2 || T.kindAt(P, x - 0.8, z) !== 2 || T.kindAt(P, x, z - 0.8) !== 2) continue; if (h < 0.22) D.put("broken", x, z, 1.3, 1.3, y); else if (h < 0.35) D.put("paan", x, z, 0.5, 0.5, y); else if (h < 0.6) D.put("oil2", x, z, 1, 1.3, y, tone(1.6)); else if (h < 0.75) D.put("drain", x, z, 0.6, 0.9, LOOK[P.key].ang); else if (h < 0.85) D.put("litter", x, z, 0.9, 0.8, y); }
      else if (k === 0) { var pz = plaza(P, x, z); if (pz) { if (h < 0.35) D.put("oil", x, z, 1.5 + rn() * 3, 1.5 + rn() * 3, y, tone(2.2)); else if (h < 0.5) D.put("crack", x, z, 2.5, 2.5, y); else if (h < 0.62) D.put("drain", x, z, 0.5, 1.6, LOOK[P.key].turn + (rn() < 0.5 ? 0 : Math.PI / 2)); else if (h < 0.75) D.put("dust", x, z, 2.4, 2, y); } else if (h < 0.25) D.put("crack2", x, z, 2.5 + rn() * 2, 2.5 + rn() * 2, y); else if (h < 0.42) D.put("oil2", x, z, 1 + rn() * 2, 1 + rn() * 2, y); else if (h < 0.52) D.put("tar", x, z, 1.4, 2, y, tone(1.9)); else if (h < 0.6) D.put("manhole", x, z, 0.7, 0.7, y); }
    }
    P.flora.forEach(function (t) { if (t.kind === 2 || t.kind === 0 && !plaza(P, t.x, t.z)) D.put("pit", t.x, t.z, t.k === "banyan" ? 2.4 : 1.25, t.k === "banyan" ? 2.4 : 1.25, t.sq); else D.put("shadow", t.x, t.z, 1.9, 1.9, 0); if (KIND[t.k].leafy) for (var i = 0; i < 2; i++) { var a = rn() * 6.3, d = 1 + rn() * KIND[t.k].r * 0.7; D.put(rn() < 0.5 ? "leaves" : "leaves2", t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 1.6 + rn(), 1.4 + rn(), rn() * 6.3); } });
  }

  /* ---------------- laying the ground ---------------- */
  async function ground(P, tool) {
    T = tool; WHITE = WHITE || new THREE.Color(1, 1, 1); if (!U.uWind.value) { U.uWind.value = new THREE.Vector2(); U.uLod.value = new THREE.Vector3(0, 0, 0); } U.uNoise.value = pic(BASE + "noise.png", { raw: true });
    await field(P); var L = LOOK[P.key], D = P.data, y = function (x, z) { return T.landY(P, x, z); }, yp = function (x, z) { return y(x, z) + 0.12; };
    var road = mat(P, "road", { map: BASE + "asphalt.jpg", nor: "assets/world/asphalt_nor.jpg" }), pave = L.marble ? mat(P, "slab", { map: BASE + "stone.jpg", nor: BASE + "stone_nor.jpg", fine: 1 }) : mat(P, "pave", { map: BASE + "paver.jpg", nor: BASE + "paver_nor.jpg" }), slab = mat(P, "slab", { map: BASE + "stone.jpg", nor: BASE + "stone_nor.jpg" }), yard = mat(P, "yard", { map: BASE + "stone.jpg", map2: "assets/world/sand_diff.jpg", nor: BASE + "stone_nor.jpg" }), green = mat(P, "green", { map: "assets/nature/leafy_grass_diff.jpg", map2: "assets/world/sand_diff.jpg" }), kerb = mat(P, "kerb", { map: BASE + "stone.jpg" }); kerb.side = THREE.DoubleSide;
    P.wet.push(road, pave, slab, yard, kerb); P.H = new Height();
    [["road", road, y], ["pave", pave, yp], ["green", green, y], ["ground", yard, y], ["plaza", slab, y]].forEach(function (l) {
      var tiles = {}, pl = l[0] === "plaza"; if (pl && !PLAZA[P.key]) return;
      D.layers[pl ? "ground" : l[0]].forEach(function (rs) { if (pl || l[0] === "ground") { var cx = 0, cz = 0, n = rs[0].length / 2; for (var i = 0; i < n; i++) { cx += rs[0][i * 2] / 10 / n; cz += rs[0][i * 2 + 1] / 10 / n; } if (plaza(P, cx, cz) !== pl) return; } var k = Math.floor(rs[0][0] / 2000) + "," + Math.floor(rs[0][1] / 2000); T.flat(tiles[k] || (tiles[k] = new T.Buf()), rs, l[2]); });
      Object.keys(tiles).forEach(function (k) { P.H.add(tiles[k]); var m = tiles[k].mesh(l[1]); if (m) P.group.add(m); });
    });
    await pause(); kerbs(P, kerb, yp); await pause();
    var dc = new Decals(P); marks(P, dc); await pause(); wear(P, dc); dc.done(); await pause();
  }
  function kerbs(P, m, yp) {
    var B = {}, L = LOOK[P.key];
    P.data.kerb.forEach(function (r) {
      var o = T.pts(r), s = 0; for (var i = 0; i < o.length; i++) {
        var a = o[i], b = o[(i + 1) % o.length], l = a.distanceTo(b); if (l < 0.02) continue; var tx = (b.x - a.x) / l, tz = (b.y - a.y) / l, mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2, sd = T.kindAt(P, mx + tz * 0.45, mz - tx * 0.45) === 2 ? 1 : -1, nx = tz * sd, nz = -tx * sd, out = T.kindAt(P, mx - nx * 0.7, mz - nz * 0.7), h = hash(Math.floor(mx / 60), Math.floor(mz / 60)), pt = out === 1 && L.kerb && h > 0.3 ? h > 0.62 ? 1 : 2 : 0, n = Math.max(1, Math.ceil(l / 10));
        var k = (mx < 0 ? 0 : 1) + (mz < 0 ? 0 : 2), K = B[k] || (B[k] = { b: new T.Buf(), a: [] }), q = K.b, V = function (x, y, z) { K.a.push(pt, 0); return q.v(x, y, z, 0, 0); };
        for (var j = 0; j < n; j++) {
          var x0 = a.x + tx * l * j / n, z0 = a.y + tz * l * j / n, x1 = a.x + tx * l * (j + 1) / n, z1 = a.y + tz * l * (j + 1) / n, y0 = P.H.at(x0 + nx * 0.05, z0 + nz * 0.05, yp(x0, z0)), y1 = P.H.at(x1 + nx * 0.05, z1 + nz * 0.05, yp(x1, z1)), e = K.a.length, u0 = s + l * j / n, u1 = s + l * (j + 1) / n, w = out === 1 ? 0.17 : 0.09, up = 0.018;
          q.quad(V(x0, y0 - 0.24, z0), V(x1, y1 - 0.24, z1), V(x1, y1 + up, z1), V(x0, y0 + up, z0)); q.quad(V(x0, y0 + up, z0), V(x1, y1 + up, z1), V(x1 + nx * w, y1 + up, z1 + nz * w), V(x0 + nx * w, y0 + up, z0 + nz * w));
          [u0, u1, u1, u0, u0, u1, u1, u0].forEach(function (u, c) { K.a[e + c * 2 + 1] = u; });
        }
        s += l;
      }
    });
    Object.keys(B).forEach(function (k) { var g = B[k].b.mesh(m); if (!g) return; g.geometry.setAttribute("aKerb", new THREE.Float32BufferAttribute(B[k].a, 2)); P.group.add(g); });
  }

  /* ---------------- trees ---------------- */
  // r: the crown, in metres; dark: how much shade it gives; far: how tall it is
  var KIND = { rain: { r: 7, dark: 0.75, trunk: 0.42, name: "Rain tree", leafy: true, h: 11 }, rain2: { r: 6.2, dark: 0.75, trunk: 0.38, name: "Gulmohar", leafy: true, h: 9 }, banyan: { r: 6, dark: 0.95, trunk: 0.75, name: "Banyan", leafy: true, h: 11 }, fig: { r: 3, dark: 0.75, trunk: 0.24, name: "Fig tree", leafy: true, h: 7 }, ashoka: { r: 1.4, dark: 0.7, trunk: 0.2, name: "Ashoka", leafy: true, h: 10 }, coconut: { r: 3.4, dark: 0.3, trunk: 0.24, name: "Coconut palm", h: 11 }, royal: { r: 2.6, dark: 0.3, trunk: 0.32, name: "Royal palm", h: 12 } };
  // what grows where: by the room there is between the walls
  function flora(P) {
    var D = P.data, coast = P.key === "mumbai", doors = [], out = []; D.b.forEach(function (b) { doors.push([b[5][0] / 100, b[5][1] / 100]); });
    function solid(x, z) { var i = x + 400 | 0, j = z + 400 | 0; return i >= 0 && j >= 0 && i < N && j < N && P.solid[j * N + i]; }
    D.trees.forEach(function (t, i) {
      var x0 = t[0] / 10, z0 = t[1] / 10, id = P.key + ":g" + t[0] + "_" + t[1], w = LVS.Objects.tweak(id, x0, z0, 0), h = hash(t[0], t[1]), h2 = hash(t[1], t[0] + 5), x = w ? w.x : x0, z = w ? w.z : z0, mn = 9, sx = 0, sz = 0, a, d;
      for (a = 0; a < 16; a++) { var c = Math.cos(a * Math.PI / 8), s = Math.sin(a * Math.PI / 8); for (d = 1; d < 9 && !solid(x + c * d, z + s * d); d += 0.75); mn = Math.min(mn, d); sx += c * d; sz += s * d; }
      var kind = T.kindAt(P, x, z), sea = coast && T.shoreD(P, x, z) < 40, dd = 99, k; doors.forEach(function (q) { dd = Math.min(dd, Math.hypot(q[0] - x, q[1] - z)); });
      if (sea) k = h < 0.62 ? "coconut" : h < 0.8 ? "royal" : "fig"; else if (mn < 2.7) k = h < 0.5 ? "ashoka" : h < 0.68 ? "royal" : "fig"; else if (mn < 4.6) k = h < 0.3 ? "ashoka" : h < 0.46 && coast ? "coconut" : h < 0.72 ? "fig" : "rain2"; else k = h < 0.36 ? "rain" : h < 0.58 ? "rain2" : h < 0.72 && dd > 6 ? "banyan" : h < 0.8 ? (coast ? "royal" : "ashoka") : h < 0.88 && coast ? "coconut" : "fig";
      var K = KIND[k], room = k === "fig" ? Math.min(1.25, Math.max(0.62, mn / 3)) : k === "rain" || k === "rain2" || k === "banyan" ? Math.min(1.12, Math.max(0.62, (mn + 2) / 8.6)) : 0.85 + 0.35 * h2, l = Math.hypot(sx, sz), yaw = l > 6 ? Math.atan2(-sz, sx) : i * 2.4, lean = k.indexOf("rain") === 0 ? 1.9 * room : 0;        // the crown leans to the open side: out over the road
      var o = { id: id, name: K.name, cat: "tree", x: x + P.ox, z: z + P.oz, x0: x0 + P.ox, z0: z0 + P.oz, y: T.landY(P, x0, z0), r: 0.8, h: K.h * room, how: "place" }; P.objs.push(o); if (!w) return;
      out.push({ k: k, kind: kind, x: x, z: z, y: T.landY(P, x, z) - 0.05 + (w.dy || 0), s: room * w.s * (0.92 + h2 * 0.16), yaw: yaw + w.yaw + (h2 - 0.5) * 0.9, sq: LOOK[P.key].ang, cx: Math.cos(yaw) * lean, cz: -Math.sin(yaw) * lean, tone: [0.82 + h2 * 0.34, 0.86 + h * 0.26, 0.8 + h2 * 0.2] });
      P.cols.push(LVS.Physics.addCircle(x + P.ox, z + P.oz, Math.max(0.2, K.trunk * room), "tree"));
    });
    return out;
  }
  // geometry, built up by hand: tubes for wood, cards for leaves; places on the sheet in pixels
  var AT = { rain: [0, 0, 512, 512], fig: [512, 0, 512, 512], ashoka: [0, 512, 256, 512], frond: [256, 512, 256, 512], bark: [512, 512, 256, 512], palm: [768, 512, 128, 512], roots: [896, 512, 128, 512] };
  function Geo() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  Geo.prototype.v = function (x, y, z, nx, ny, nz, u, v, k) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); if (k.length) this.c.push(k[0], k[1], k[2]); else this.c.push(k, k, k); return this.p.length / 3 - 1; };
  Geo.prototype.tube = function (L, R, n, cell, k) {                 // through the points L, as thick as R
    var A = AT[cell], b = this.p.length / 3, i, j; for (i = 0; i < L.length; i++) { var p = L[i], q = L[Math.min(L.length - 1, i + 1)], o = L[Math.max(0, i - 1)], t = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(), s = new THREE.Vector3(0, 0, 1).cross(t); if (s.lengthSq() < 0.01) s.set(1, 0, 0); s.normalize(); var f = t.clone().cross(s); for (j = 0; j <= n; j++) { var a = j / n * 6.2832, c = Math.cos(a), d = Math.sin(a), nx = s.x * c + f.x * d, ny = s.y * c + f.y * d, nz = s.z * c + f.z * d; this.v(p[0] + nx * R[i], p[1] + ny * R[i], p[2] + nz * R[i], nx, ny, nz, (A[0] + 3 + (A[2] - 6) * j / n) / 1024, 1 - (A[1] + 3 + (A[3] - 6) * (i % 2)) / 1024, k === undefined ? 1 : k); } }
    for (i = 0; i < L.length - 1; i++) for (j = 0; j < n; j++) { var e = b + i * (n + 1) + j; this.i.push(e, e + 1, e + n + 2, e, e + n + 2, e + n + 1); }
  };
  var M4 = null, V = null, E = null;
  Geo.prototype.card = function (c, w, h, rx, ry, rz, cell, from, k, flat) { // a spray of leaves; lit as part of the round crown, not as a flat sheet
    M4 = M4 || new THREE.Matrix4(); V = V || new THREE.Vector3(); E = E || new THREE.Euler(); M4.makeRotationFromEuler(E.set(rx, ry, rz, "YXZ")); var A = AT[cell], b = this.p.length / 3, self = this;
    [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(function (q) { V.set(q[0] * w, q[1] * h, 0).applyMatrix4(M4); var x = c[0] + V.x, y = c[1] + V.y, z = c[2] + V.z, dx = x - from[0], dy = (y - from[1]) * (flat || 1.2), dz = z - from[2], l = Math.hypot(dx, dy, dz) || 1; self.v(x, y, z, dx / l, dy / l, dz / l, (A[0] + 2 + (A[2] - 4) * (q[0] + 0.5)) / 1024, 1 - (A[1] + 2 + (A[3] - 4) * (0.5 - q[1])) / 1024, k); }); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  Geo.prototype.done = function () { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; };
  function spread(seed, o, far) {                  // a crown on spreading limbs: rain tree, gulmohar, fig, banyan
    var R = rnd(seed), G = new Geo(), H = o.h, y0 = o.fork, Rr = o.r, lean = o.lean || 0, i, t, a; for (i = 0; i < 5; i++) R();
    var tx = lean * 0.18, top = [tx, y0, 0]; G.tube([[0, -0.3, 0], [0.02, 0.35, 0], [tx * 0.5, y0 * 0.55, 0.05], top], [o.t * 1.7, o.t * 1.12, o.t * 0.92, o.t * 0.86], far ? 4 : 8, "bark", 0.8);
    if (o.roots && !far) for (i = 0; i < 6; i++) { a = i * 1.05; var rr = o.t * 0.8; G.tube([[Math.cos(a) * rr * 1.9, -0.3, Math.sin(a) * rr * 1.9], [Math.cos(a) * rr, 1.1, Math.sin(a) * rr], [Math.cos(a + 0.4) * rr * 0.8 + tx, y0 + 0.3, Math.sin(a + 0.4) * rr * 0.8]], [o.t * 0.42, o.t * 0.34, o.t * 0.3], 5, "bark", 0.72); }
    var limbs = far ? 0 : o.limbs, tips = []; function rad(a) { return Rr * (1 + 0.24 * Math.cos(a) * (lean ? 1 : 0)); }
    for (i = 0; i < limbs; i++) {
      a = i / limbs * 6.2832 + R() * 0.7; var q = rad(a) * (0.72 + R() * 0.16), hh = y0 + (H - y0) * (0.5 + R() * 0.28), L = [], S = []; for (t = 0; t <= 4; t++) { var u = t / 4, w = (R() - 0.5) * 0.5 * u; L.push([tx + lean * u + Math.cos(a) * q * Math.pow(u, 1.15) - Math.sin(a) * w, y0 - 0.35 + (hh - y0 + 0.35) * (1 - Math.pow(1 - u, 1.7)), Math.sin(a) * q * Math.pow(u, 1.15) + Math.cos(a) * w]); S.push(o.t * (0.56 - 0.44 * u)); }
      G.tube(L, S, 5, "bark", 0.62); tips.push(L[4], L[3]); for (t = 0; t < 2; t++) { var p = L[2 + t], b = a + (t ? -0.8 : 0.8) + R() * 0.3, e = [p[0] + Math.cos(b) * q * 0.36, p[1] + (H - p[1]) * 0.45, p[2] + Math.sin(b) * q * 0.36]; G.tube([p, [(p[0] + e[0]) / 2, p[1] + (e[1] - p[1]) * 0.65, (p[2] + e[2]) / 2], e], [o.t * 0.24, o.t * 0.16, o.t * 0.07], 4, "bark", 0.6); tips.push(e); }
    }
    var from = [lean, H - o.deep * 1.7, 0], n = far ? o.far : o.n, size = o.card * (far ? 1.75 : 1);
    for (i = 0; i < n; i++) {
      var c; if (i < tips.length && !far) c = [tips[i][0], tips[i][1] + 0.35, tips[i][2]]; else { a = i * 2.39996; t = Math.sqrt((i + 0.5) / n) * (far ? 0.86 : 1); var under = R(); c = [lean + Math.cos(a) * rad(a) * t, H - 0.5 - o.deep * (t * t * 0.62 + under * (o.round ? 0.62 : 0.32)), Math.sin(a) * rad(a) * t]; }
      var up = (c[1] - (H - o.deep * 1.35)) / (o.deep * 1.35), ed = Math.hypot(c[0] - lean, c[2]) / Rr, k = (0.40 + 0.62 * Math.max(0, Math.min(1, up)) + 0.14 * ed) * (0.84 + R() * 0.3), sz = size * (0.82 + R() * 0.36), st = i % 3 === 0;
      G.card(c, sz, sz, st ? (R() - 0.5) * 0.7 : -Math.PI / 2 + (R() - 0.5) * 1.7, R() * 6.28, R() * 6.28, o.leaf, from, k, 1.3);
    }
    for (i = 0; i < (far ? 3 : 5); i++) { a = i * 2.39996; t = Rr * 0.2 * (0.4 + i * 0.2); G.card([lean + Math.cos(a) * t, H - 0.35 - i * 0.12, Math.sin(a) * t], size * 1.05, size * 1.05, -Math.PI / 2 + (R() - 0.5) * 0.5, R() * 6.28, R() * 6.28, o.leaf, from, 0.95 + R() * 0.1, 1.3); }      // (the top closed: these are seen from roofs)
    if (o.roots && !far) { for (i = 0; i < 12; i++) { a = i * 0.55 + R(); t = 0.9 + R() * Rr * 0.62; G.card([Math.cos(a) * t, y0 + 0.75 - R() * 0.5, Math.sin(a) * t], 0.9 + R() * 0.5, 3 + R() * 1.2, 0, R() * 3.14, 0, "roots", [0, 2, 0], 0.7); } for (i = 0; i < 4; i++) { a = i * 1.6 + 0.7; t = 1.5 + R() * 1.3; G.tube([[Math.cos(a) * t, -0.2, Math.sin(a) * t], [Math.cos(a) * t * 0.96, 2.2, Math.sin(a) * t * 0.96], [Math.cos(a) * t * 0.9, y0 + 1.6, Math.sin(a) * t * 0.9]], [0.1, 0.06, 0.08], 4, "bark", 0.7); } }
    return G;
  }
  function column(seed, far) {                    // the ashoka: a narrow green steeple of hanging leaves
    var R = rnd(seed), G = new Geo(), H = 10, n = far ? 16 : 58, i; G.tube([[0, -0.3, 0], [0, 2, 0.03], [0.04, H * 0.8, 0]], [0.17, 0.13, 0.04], far ? 3 : 6, "bark", 0.8);
    for (i = 0; i < n; i++) { var t = (i + 0.5) / n, y = 1.7 + (H - 2.2) * t, r = 1.02 * Math.pow(Math.sin(Math.min(1, 0.16 + t * 0.9) * 3.0), 0.5) * (1 - t * 0.5), a = i * 2.39996, w = (far ? 2.0 : 1.35) * (1.05 - t * 0.4); G.card([Math.cos(a) * r * 0.62, y, Math.sin(a) * r * 0.62], w, w * 1.75, 0.16 + R() * 0.2, Math.PI / 2 - a, (R() - 0.5) * 0.3, "ashoka", [0, y - 0.4, 0], (0.62 + 0.4 * t) * (0.8 + R() * 0.35), 1); }
    return G;
  }
  function palm(seed, royal, far) {
    var R = rnd(seed), G = new Geo(), H = royal ? 9 : 8.6, bend = royal ? 0.1 : 1.5, L = [], S = [], n = far ? 3 : 8, i, f, s; for (i = 0; i <= n; i++) { var t = i / n; L.push([bend * t * t, -0.2 + (H + 0.2) * t, 0]); S.push(royal ? 0.24 + 0.07 * Math.sin(t * 3) - 0.09 * t : 0.17 - 0.05 * t + (i === 0 ? 0.1 : 0)); }
    G.tube(L, S, far ? 4 : 8, "palm", royal ? 1.12 : 0.82); var top = L[n]; if (royal) { G.tube([top, [top[0], H + 0.8, 0], [top[0], H + 1.7, 0]], [0.17, 0.15, 0.06], far ? 4 : 7, "palm", [0.42, 0.62, 0.24]); top = [top[0], H + 1.45, 0]; }
    var nf = far ? 8 : royal ? 13 : 17, seg = far ? 2 : 5, A = AT.frond;
    for (f = 0; f < nf; f++) {
      var a = f * 2.39996, age = f / nf, len = (royal ? 3.1 : 3.9) * (0.85 + R() * 0.3), up = royal ? 1.15 - age * 1.0 : 1.05 - age * 1.35, w = (royal ? 0.95 : 0.82) * (far ? 1.25 : 1), ca = Math.cos(a), sa = Math.sin(a), b = G.p.length / 3, d = 0, y = 0, k = (0.62 + 0.45 * (1 - age)) * (0.85 + R() * 0.25);
      for (s = 0; s <= seg; s++) { var v = s / seg, an = up - v * (royal ? 1.5 : 1.75); if (s) { d += Math.cos(an) * len / seg; y += Math.sin(an) * len / seg; } var py = 1 - (A[1] + 4 + (A[3] - 8) * (1 - v)) / 1024, dr = 0.34 * w * (0.4 + v);        // the leaflets hang from the rib: two halves folded down
        [[-w, -dr, A[0] + 3], [0, 0, A[0] + 128], [w, -dr, A[0] + 253]].forEach(function (q) { G.v(top[0] + ca * d - sa * q[0], top[1] + y + q[1], sa * d + ca * q[0], ca * 0.25 - sa * q[0] * 0.4, 0.9, sa * 0.25 + ca * q[0] * 0.4, q[2] / 1024, py, k); }); }
      for (s = 0; s < seg; s++) { var e = b + s * 3; G.i.push(e, e + 1, e + 4, e, e + 4, e + 3, e + 1, e + 2, e + 5, e + 1, e + 5, e + 4); }
    }
    if (!royal && !far) for (i = 0; i < 6; i++) { var o = new THREE.IcosahedronGeometry(0.14, 0), op = o.attributes.position, on = o.attributes.normal; for (s = 0; s < op.count; s++) { G.i.push(G.v(top[0] + Math.cos(i * 1.05) * 0.26 + op.getX(s), top[1] - 0.24 - (i % 2) * 0.12 + op.getY(s) * 1.2, Math.sin(i * 1.05) * 0.26 + op.getZ(s), on.getX(s), on.getY(s), on.getZ(s), 0.8, 0.3, i % 3 ? [0.4, 0.5, 0.16] : [0.55, 0.42, 0.2])); } o.dispose(); }
    return G;
  }
  var GROW = {
    rain: function (f) { return spread(11, { h: 10.5, fork: 3.3, r: 6.6, t: 0.4, limbs: 6, n: 84, far: 24, card: 3.1, deep: 2.9, lean: 1.9, leaf: "rain" }, f); }, rain2: function (f) { return spread(29, { h: 8.6, fork: 2.9, r: 5.8, t: 0.34, limbs: 5, n: 66, far: 20, card: 2.9, deep: 2.5, lean: 1.9, leaf: "rain" }, f); },
    banyan: function (f) { return spread(47, { h: 10.4, fork: 3.4, r: 5.6, t: 0.5, limbs: 6, n: 104, far: 26, card: 2.7, deep: 5, leaf: "fig", roots: true, round: true }, f); }, fig: function (f) { return spread(71, { h: 6.4, fork: 2.5, r: 2.5, t: 0.17, limbs: 4, n: 44, far: 13, card: 1.9, deep: 3.1, leaf: "fig", round: true }, f); },
    ashoka: function (f) { return column(5, f); }, coconut: function (f) { return palm(9, false, f); }, royal: function (f) { return palm(17, true, f); }
  };
  function leafMat(P, far) {
    var m = new THREE.MeshStandardMaterial({ map: pic(BASE + "trees.webp", { clamp: true, aniso: 2 }), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 1, metalness: 0 });
    m.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, U);
      s.vertexShader = "uniform float uT; uniform vec2 uWind; uniform vec3 uLod; varying float vLeaf;" + (far ? " attribute vec3 aB;" : "") + "\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n { vec2 ip = " + (far ? "aB.xy; float yy = transformed.y - aB.z;" : "vec2(0.0); float yy = transformed.y;\n#ifdef USE_INSTANCING\n ip = instanceMatrix[3].xz;\n#endif\n") + "; float up = max(0.0, yy - 2.0), sw = up * 0.011 * (0.5 + 0.22 * length(uWind)); vLeaf = uv.x < 0.5 || uv.y > 0.5 ? 1.0 : 0.0; float ph = ip.x * 0.31 + ip.y * 0.17; transformed.x += sin(uT * 1.1 + ph) * sw; transformed.z += cos(uT * 0.9 + ph * 1.3) * sw * 0.8; transformed.xyz += vLeaf * 0.035 * (0.6 + 0.2 * length(uWind)) * vec3(sin(uT * 3.1 + position.y * 2.3 + position.z * 1.7), sin(uT * 2.7 + position.x * 2.1), cos(uT * 2.9 + position.x * 1.9 + position.y));" +
        (far ? " if (distance(aB.xy, uLod.xy) < uLod.z) transformed = vec3(0.0); " : "") + " }");
      s.fragmentShader = "uniform float uNight; varying float vLeaf;\n" + s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n { vec2 ts = vMapUv * 1024.0; float lod = 0.5 * log2(max(dot(dFdx(ts), dFdx(ts)), dot(dFdy(ts), dFdy(ts)))); diffuseColor.a *= 1.0 + 0.32 * max(0.0, lod); diffuseColor.rgb *= vLeaf > 0.5 ? vec3(0.60, 0.655, 0.58) : vec3(0.60); }")      // (small pictures of leaves thin out: keep them full)
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.specularColor = vec3(0.0); material.specularColorBlended = vec3(0.0); material.specularF90 = 0.0;")      // (a leaf seen edge-on is not a mirror of the sky)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vLeaf * vec3(0.09, 0.11, 0.04) * (1.0 - uNight);");
    };
    m.customProgramCacheKey = function () { return "street-tree" + (far ? "F" : "N"); }; P.own.push(m); return m;
  }
  async function trees(P) {
    if (P.dead) return; var nm = leafMat(P, false), fm = leafMat(P, true), tiles = {}, kinds = Object.keys(GROW);
    for (var ki = 0; ki < kinds.length; ki++) {
      var k = kinds[ki], L = P.flora.filter(function (t) { return t.k === k; }); if (!L.length) continue; var g = GROW[k](false).done(), F = GROW[k](true), nv = F.p.length / 3; g.computeBoundingSphere();
      near(P, g, nm, L.map(function (t) { return { x: t.x, y: t.y, z: t.z, s: t.s, ry: t.yaw, c: t.tone }; }), 0, true);
      L.forEach(function (t) { var key = Math.floor(t.x / 200) + "," + Math.floor(t.z / 200), B = tiles[key] || (tiles[key] = { L: [], v: 0, i: 0 }); B.L.push([t, F]); B.v += nv; B.i += F.i.length; });
      await pause(); if (P.dead) return;
    }
    var ks = Object.keys(tiles); for (ki = 0; ki < ks.length; ki++) {
      var B = tiles[ks[ki]], p = new Float32Array(B.v * 3), n = new Float32Array(B.v * 3), u = new Float32Array(B.v * 2), col = new Float32Array(B.v * 3), at = new Float32Array(B.v * 3), ix = new Uint32Array(B.i), v = 0, e = 0;
      B.L.forEach(function (q) {
        var t = q[0], F = q[1], c = Math.cos(t.yaw), s = Math.sin(t.yaw), m = F.p.length / 3, i, j; for (i = 0; i < F.i.length; i++) ix[e++] = v + F.i[i];
        for (i = 0; i < m; i++, v++) { j = i * 3; var x = F.p[j], z = F.p[j + 2], w = v * 3; p[w] = t.x + (x * c + z * s) * t.s; p[w + 1] = t.y + F.p[j + 1] * t.s; p[w + 2] = t.z + (z * c - x * s) * t.s; n[w] = F.n[j] * c + F.n[j + 2] * s; n[w + 1] = F.n[j + 1]; n[w + 2] = F.n[j + 2] * c - F.n[j] * s; u[v * 2] = F.u[i * 2]; u[v * 2 + 1] = F.u[i * 2 + 1]; col[w] = F.c[j] * t.tone[0]; col[w + 1] = F.c[j + 1] * t.tone[1]; col[w + 2] = F.c[j + 2] * t.tone[2]; at[w] = t.x; at[w + 1] = t.z; at[w + 2] = t.y; }
      });
      g = new THREE.BufferGeometry(); [["position", p, 3], ["normal", n, 3], ["uv", u, 2], ["color", col, 3], ["aB", at, 3]].forEach(function (a) { g.setAttribute(a[0], new THREE.BufferAttribute(a[1], a[2])); }); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); var o = new THREE.Mesh(g, fm); o.matrixAutoUpdate = false; o.userData.noEdit = true; P.group.add(o);
    }
  }

  /* ---------------- things drawn only near you ---------------- */
  // list: { x, y, z, s, ry, c }; R 0: as far as the trees go
  var DUM = null;
  function near(P, geo, mat, list, R, cast) {
    if (!list.length) { geo.dispose(); return null; } DUM = DUM || new THREE.Object3D(); var im = new THREE.InstancedMesh(geo, mat, list.length), C = new THREE.Color(); im.count = 0; im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = true; im.userData.noEdit = true; im.userData.near = true; im.raycast = function () {};
    list.forEach(function (l) { DUM.position.set(l.x, l.y, l.z); DUM.rotation.set(0, l.ry || 0, 0); DUM.scale.setScalar(l.s || 1); DUM.updateMatrix(); l.m = DUM.matrix.toArray(); }); if (list[0].c) im.setColorAt(0, C.setRGB(1, 1, 1));
    P.group.add(im); (P.nears || (P.nears = [])).push({ im: im, L: list, R: R }); return im;
  }
  function sift(P, force) {
    var c = LVS.State.state.camera.position, x = c.x - P.ox, z = c.z - P.oz, q = LVS.Quality ? LVS.Quality.draw() : 1, R = 30 + 80 * q; if (!force && P.lx !== undefined && Math.hypot(x - P.lx, z - P.lz) < 2.5 && P.lr === R) return; P.lx = x; P.lz = z; P.lr = R; U.uLod.value.set(x, z, R);
    (P.nears || []).forEach(function (n) { var r = n.R ? n.R * (0.55 + 0.45 * q) : R, k = 0, A = n.im.instanceMatrix.array, K = n.im.instanceColor && n.im.instanceColor.array; n.L.forEach(function (l) { var dx = l.x - x, dz = l.z - z; if (dx * dx + dz * dz >= r * r) return; A.set(l.m, k * 16); if (K) { K[k * 3] = l.c[0]; K[k * 3 + 1] = l.c[1]; K[k * 3 + 2] = l.c[2]; } k++; }); n.im.count = k; n.im.visible = k > 0; n.im.instanceMatrix.needsUpdate = true; if (K) n.im.instanceColor.needsUpdate = true; });
  }

  /* ---------------- street furniture ---------------- */
  // many small coloured pieces made into one: the colour is in the corners, darker towards the ground
  function Kit() { this.p = []; this.n = []; this.c = []; }
  Kit.prototype.add = function (g, col, x, y, z, rx, ry, rz) {
    if (g.type === "IcosahedronGeometry") g.setAttribute("normal", g.attributes.position.clone());      // fruit is round
    if (g.index) g = g.toNonIndexed(); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x || 0, y || 0, z || 0); var P = g.attributes.position, M = g.attributes.normal, C = new THREE.Color(col).convertSRGBToLinear(); for (var i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(M.getX(i), M.getY(i), M.getZ(i)); var k = (0.72 + 0.28 * Math.min(1, Math.max(0, P.getY(i)) / 0.8)) * (M.getY(i) < -0.5 ? 0.5 : 1); this.c.push(C.r * k, C.g * k, C.b * k); } g.dispose(); return this;
  };
  Kit.prototype.box = function (w, h, d, col, x, y, z, ry, rx, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, rx, ry, rz); };
  Kit.prototype.cyl = function (r0, r1, h, n, col, x, y, z, rx, rz, open) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n, 1, !!open), col, x, y + (rx || rz ? 0 : h / 2), z, rx, 0, rz); };
  Kit.prototype.rod = function (a, b, r, n, col) { var d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(g, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
  Kit.prototype.done = function () { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; };
  function wheel(K, r, x, z, col) { K.add(new THREE.TorusGeometry(r, 0.035, 4, 14), 0x1b1a19, x, r + 0.03, z); for (var i = 0; i < 6; i++) { var a = i * Math.PI / 6, c = Math.cos(a) * r, s = Math.sin(a) * r; K.rod([x - c, r + 0.03 - s, z], [x + c, r + 0.03 + s, z], 0.013, 3, col); } K.cyl(0.06, 0.06, 0.1, 6, 0x2a2724, x, r + 0.03, z, Math.PI / 2); }
  var MAKE = {
    lamp: function (K) { K.box(0.5, 0.16, 0.5, 0x8d8a82, 0, 0, 0); K.cyl(0.105, 0.055, 7.6, 6, 0x8f9496, 0, 0.1, 0, 0, 0, true); var q = [[0, 7.6, 0], [0, 8.25, 0.35], [0, 8.55, 1.05], [0, 8.6, 1.75]]; for (var i = 0; i < 3; i++) K.rod(q[i], q[i + 1], 0.036, 4, 0x8f9496); K.box(0.24, 0.12, 0.68, 0x565a5c, 0, 8.5, 1.95); K.box(0.22, 0.5, 0.13, 0x6f7678, 0, 1.0, 0.06); },
    bollard: function (K) { K.cyl(0.13, 0.12, 0.1, 8, 0x17181a, 0, 0, 0); K.cyl(0.085, 0.07, 0.72, 8, 0x1c1d20, 0, 0.1, 0, 0, 0, true); K.cyl(0.1, 0.1, 0.05, 8, 0xa9812c, 0, 0.72, 0); K.add(new THREE.SphereGeometry(0.1, 8, 5), 0x1c1d20, 0, 0.93, 0); },
    chain: function (K) { for (var i = 0; i < 6; i++) { var y = function (t) { return 0.7 - 0.24 * Math.sin(t * Math.PI); }, a = i / 6, b = (i + 1) / 6; K.rod([0, y(a), a * 2], [0, y(b), b * 2], 0.018, 3, 0x232426); } },
    rail: function (K) { var c = 0xa8abab; [-1, 1].forEach(function (s) { K.rod([0, 0, s], [0, 1.08, s], 0.032, 5, c); }); [0.2, 0.98].forEach(function (y) { K.rod([0, y, -1], [0, y, 1], 0.024, 4, c); }); for (var i = 1; i < 10; i++) K.rod([0, 0.2, -1 + i * 0.2], [0, 0.98, -1 + i * 0.2], 0.011, 3, c); },
    fence: function (K) { var c = 0x3f5a44; [-1.25, 1.25].forEach(function (s) { K.box(0.09, 1.15, 0.09, 0x8b8579, 0, 0, s); }); [0.38, 1.0].forEach(function (y) { K.rod([0, y, -1.25], [0, y, 1.25], 0.02, 3, c); }); for (var i = 1; i < 12; i++) K.rod([0, 0.3, -1.25 + i * 0.208], [0, 1.12, -1.25 + i * 0.208], 0.012, 3, c); K.box(0.16, 0.3, 2.5, 0x8b8579, 0, 0, 0); },
    bins: function (K) { [[-0.3, 0x2c6b3b], [0.3, 0x2a5590]].forEach(function (b) { K.cyl(0.19, 0.235, 0.62, 10, b[1], b[0], 0.22, 0); K.cyl(0.25, 0.25, 0.04, 10, 0x34383a, b[0], 0.84, 0); K.cyl(0.24, 0.1, 0.12, 10, b[1], b[0], 0.88, 0); }); K.rod([-0.62, 0, 0], [-0.62, 1.05, 0], 0.025, 5, 0x55595a); K.rod([0.62, 0, 0], [0.62, 1.05, 0], 0.025, 5, 0x55595a); K.rod([-0.62, 0.78, 0], [0.62, 0.78, 0], 0.02, 4, 0x55595a); },
    pillar: function (K) { K.box(0.95, 0.18, 0.5, 0x8f8a80, 0, 0, 0); K.box(0.85, 1.2, 0.4, 0x6d7a70, 0, 0.18, 0); K.box(0.95, 0.06, 0.5, 0x5b655d, 0, 1.38, 0); K.box(0.02, 1.05, 0.01, 0x2f3632, 0, 0.26, 0.205); K.box(0.16, 0.16, 0.012, 0xb99a2a, 0.22, 0.95, 0.205); K.box(0.05, 0.1, 0.03, 0x2f3632, 0.06, 0.7, 0.21); },
    handcart: function (K) { [-0.42, 0.42].forEach(function (z) { K.box(2.5, 0.09, 0.08, 0x6f4e30, 0, 0.88, z); }); for (var i = 0; i < 9; i++) K.box(0.24, 0.035, 1.0, [0x8a6a45, 0x79593a, 0x957550][i % 3], -1.08 + i * 0.27, 0.97, 0); wheel(K, 0.44, -0.55, 0.56, 0x7d5b34); wheel(K, 0.44, 0.5, 0.56, 0x7d5b34); wheel(K, 0.44, -0.55, -0.56, 0x7d5b34); wheel(K, 0.44, 0.5, -0.56, 0x7d5b34); [-0.38, 0.38].forEach(function (z) { K.rod([1.25, 0.92, z], [1.95, 1.0, z], 0.03, 4, 0x6f4e30); }); K.rod([1.9, 1.0, -0.4], [1.9, 1.0, 0.4], 0.028, 4, 0x6f4e30); K.box(0.7, 0.25, 0.55, 0x9a8b6d, -0.5, 1.0, 0.05, 0.2); K.box(0.6, 0.2, 0.5, 0x8d7d60, -0.45, 1.25, 0, -0.15); },
    stall: function (K, v) {                       // a barrow under a faded awning: fruit, garlands and toys, or green coconuts
      var R = rnd(77 + v * 13), i, j; for (i = 0; i < 3; i++) R(); K.box(2.0, 0.07, 1.05, 0x7d5d3c, 0, 0.8, 0); K.box(2.04, 0.13, 0.03, 0x5d4229, 0, 0.8, 0.53); K.box(2.04, 0.13, 0.03, 0x5d4229, 0, 0.8, -0.53); K.box(0.03, 0.13, 1.05, 0x5d4229, 1.01, 0.8, 0); K.box(0.03, 0.13, 1.05, 0x5d4229, -1.01, 0.8, 0); K.box(1.9, 0.42, 0.03, [0x6e2a35, 0x2b4a60, 0x35553a][v], 0, 0.36, 0.5); wheel(K, 0.3, -0.62, 0.42, 0x3a3a3a); wheel(K, 0.3, -0.62, -0.42, 0x3a3a3a); [-0.4, 0.4].forEach(function (z) { K.box(0.06, 0.8, 0.06, 0x5d4229, 0.8, 0, z); });
      if (v === 0) [[0xb5551a, 0.075], [0x9a2620, 0.07], [0x7c8f35, 0.08], [0xb58f22, 0.075], [0x6b2436, 0.05]].forEach(function (f, n) { for (i = 0; i < 15; i++) { var a = i * 2.4, d = 0.036 * i * (i < 10 ? 1 : 0.55), h = i < 10 ? 0 : 0.085; K.add(new THREE.IcosahedronGeometry(f[1], 0), new THREE.Color(f[0]).multiplyScalar(0.8 + R() * 0.4), -0.78 + n * 0.39 + Math.cos(a) * d * 0.55, 0.93 + h + (0.36 - d) * 0.22, Math.sin(a) * d * 1.05); } });
      else if (v === 1) { for (i = 0; i < 26; i++) K.box(0.05 + R() * 0.06, 0.45 + R() * 0.35, 0.05, [0xb26a1c, 0xa3262c, 0xb58d1e, 0x7a2f62, 0x2f6a5a][i % 5], -0.95 + i * 0.075, 1.35 - R() * 0.12, 0.5); for (i = 0; i < 16; i++) K.box(0.2, 0.05 + R() * 0.12, 0.26, [0x7a2f62, 0x2f6a5a, 0xa3262c, 0x31538a, 0xa9823c][i % 5], -0.84 + (i % 8) * 0.24, 0.87, i < 8 ? -0.2 : 0.18, R() - 0.5); }
      else { for (j = 0; j < 3; j++) for (i = 0; i < 9 - j * 2; i++) for (var q = 0; q < 2; q++) K.add(new THREE.IcosahedronGeometry(0.115, 1).scale(1, 1.2, 1), new THREE.Color([0x5f7a2c, 0x6e8436, 0x7d7a34][(i + j) % 3]).multiplyScalar(0.85 + R() * 0.3), -0.84 + j * 0.2 + i * 0.21, 0.98 + j * 0.18, -0.2 + q * 0.26); K.box(0.4, 0.5, 0.34, 0xa03a2a, 1.3, 0, 0.1); }
      var T0 = [0x6d5a7e, 0x3c6b93, 0xa6783a][v]; [[-1.1, 0.62], [1.1, 0.62], [-1.1, -0.6], [1.1, -0.6]].forEach(function (p) { K.rod([p[0] * 0.92, 0.8, p[1] * 0.82], [p[0], p[1] > 0 ? 2.12 : 2.42, p[1]], 0.02, 4, 0x8a7350); });
      var g = new THREE.PlaneGeometry(2.7, 1.75, 6, 4), P = g.attributes.position; for (i = 0; i < P.count; i++) { var x = P.getX(i), y = P.getY(i); P.setZ(i, -0.13 * (1 - Math.pow(Math.abs(x) / 1.35, 2)) + R() * 0.05 - (Math.abs(y) > 0.8 ? 0.1 : 0)); } g.rotateX(-Math.PI / 2 + 0.24); g.computeVertexNormals(); K.add(g, new THREE.Color(T0).multiplyScalar(0.8), 0, 2.32, 0.05); g = new THREE.PlaneGeometry(2.7, 0.2, 12, 1); P = g.attributes.position; for (i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setY(i, -0.06 - (i % 2) * 0.09); K.add(g, new THREE.Color(T0).multiplyScalar(0.66), 0, 1.98, 0.93);
    },
    crates: function (K) { [[0, 0, 0, 0.1], [0.62, 0, 0.06, -0.2], [0.24, 0.36, 0.02, 0.35]].forEach(function (c, i) { for (var y = 0; y < 3; y++) { [-0.2, 0.2].forEach(function (z) { K.box(0.56, 0.085, 0.022, i % 2 ? 0x8a6d47 : 0x9c7d54, c[0], c[1] + 0.02 + y * 0.115, c[2] + z, 0); }); [-0.27, 0.27].forEach(function (x) { K.box(0.022, 0.085, 0.4, 0x84683f, c[0] + x, c[1] + 0.02 + y * 0.115, c[2]); }); } K.box(0.54, 0.02, 0.4, 0x5b4730, c[0], c[1] + 0.02, c[2]); }); K.cyl(0.13, 0.17, 0.3, 10, 0x35608e, -0.6, 0, 0.1, 0, 0, true); K.cyl(0.13, 0.13, 0.02, 10, 0x23405f, -0.6, 0.02, 0.1); }
  };
  function kitMat(P, two) { var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }); if (two) m.side = THREE.DoubleSide; P.own.push(m); return LVS.Surface.dress(m, "metal"); }
  // pictures with words: invented adverts, and the names of the streets
  var HINDI = { "Shahid Bhagat Singh Marg": "शहीद भगत सिंग मार्ग", "Shahid Bhagat Singh Road": "शहीद भगत सिंग मार्ग", "Mahatma Gandhi Road": "महात्मा गांधी मार्ग", "Madame Cama Road": "मादाम कामा मार्ग", "Nathalal M. Parikh Road": "नाथालाल पारीख मार्ग", "BEST Marg": "बेस्ट मार्ग", "Cooperage Road": "कूपरेज मार्ग" };
  function boards(P, names) {
    var c = document.createElement("canvas"), g, R = rnd(31), i; c.width = c.height = 1024; g = c.getContext("2d"); g.textAlign = "center"; g.textBaseline = "middle"; var F = "'Noto Sans Devanagari','Nirmala UI',system-ui,sans-serif";
    var A = [["#f3efe4", "#8c1f2b", "MONSOON CHAI", "ek cup, poori baarish", "#c98a2b"], ["#123a5a", "#f4f1e8", "Sagar Mobile", "Full network. Even at sea.", "#e8b23a"], ["#d9a41f", "#2a1a12", "KOLI MASALA", "ghar jaisa swaad", "#8c2f1c"], ["#eae6dc", "#1d5a48", "Hariyali Homes", "2 & 3 BHK · Colaba to Karjat", "#7fa58d"], ["#7c1d33", "#f8e9c8", "NAVRANG SAREES", "Wedding season sale", "#d8a24a"], ["#dfe7ea", "#23486b", "Dr. Joshi Dental", "Hanso zara khulke", "#6fa6b8"]];
    A.forEach(function (a, n) { var x = n % 2 * 512, y = (n >> 1) * 256, q = g.createLinearGradient(x, y, x + 512, y + 256); q.addColorStop(0, a[0]); q.addColorStop(1, a[4]); g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.fillStyle = q; g.fillRect(x, y, 512, 256); g.fillStyle = a[4]; g.globalAlpha = 0.6; g.beginPath(); g.arc(x + 420, y + 190, 150, 0, 7); g.fill(); g.globalAlpha = 0.25; g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 420, y + 150, 90, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = a[1]; g.font = "800 52px " + F; g.textAlign = "left"; g.fillText(a[2], x + 28, y + 100, 440); g.font = "500 26px " + F; g.fillText(a[3], x + 30, y + 156, 380); g.restore(); });
    g.textAlign = "center"; for (i = 0; i < 8; i++) { var nx = i % 2 * 512, ny = 768 + (i >> 1) * 64, s = names[i % Math.max(1, names.length)] || "", h = P.key === "mumbai" && HINDI[s]; g.fillStyle = "#1c4f8f"; g.fillRect(nx, ny, 512, 64); g.strokeStyle = "#f2f2ee"; g.lineWidth = 3; g.strokeRect(nx + 5, ny + 5, 502, 54); g.fillStyle = "#f6f6f2"; if (h) { g.font = "700 22px " + F; g.fillText(h, nx + 256, ny + 21, 480); g.font = "600 19px " + F; g.fillText(s.toUpperCase(), nx + 256, ny + 45, 480); } else { g.font = "700 27px " + F; g.fillText(s.toUpperCase(), nx + 256, ny + 33, 480); } }
    for (i = 0; i < 900; i++) { g.fillStyle = "rgba(60,48,36," + R() * 0.09 + ")"; g.fillRect(R() * 1024, R() * 1024, 2 + R() * 5, 8 + R() * 46); }      // sun and rain
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; P.own.push(t); return t;
  }
  function walkway(P, x, z, r) { var i = x + 400 | 0, j = z + 400 | 0, D = P.data; if (i < 2 || j < 2 || i > N - 3 || j > N - 3) return true; if (!P.gates) { P.gates = D.b.map(function (b) { return [b[5][0] / 100, b[5][1] / 100]; }); (P.recs || []).forEach(function (r) { (r.doors || []).forEach(function (q) { P.gates.push([q.x - P.ox + q.nx, q.z - P.oz + q.nz]); }); }); } return P.gates.some(function (d) { return Math.hypot(d[0] - x, d[1] - z) < (r || 3); }); }
  function clear(P, x, z, r) { return into(P, x, z) && !P.solid[(z + 400 | 0) * N + (x + 400 | 0)] && T.shoreD(P, x, z) > 0.6 && !LVS.Physics.resolveCircle(x + P.ox, z + P.oz, r).hit; }
  async function furniture(P) {
    var D = P.data, PH = LVS.Physics, L = {}, R = rnd(2024), km = kitMat(P, true), at = function (x, z) { return P.H.at(x, z, T.at0(P, x + P.ox, z + P.oz)); }, SK = new Kit(), i, j, k; T.H = P.H;
    function put(kind, x, z, ry, s) { (L[kind] || (L[kind] = [])).push({ x: x, y: at(x, z), z: z, ry: ry || 0, s: s || 1 }); }
    function solid(x, z, r, h) { P.cols.push(PH.addCircle(x + P.ox, z + P.oz, r, "prop", h)); }
    function thin(a, b, h) { var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.05, nz = dx / l * 0.05; P.cols.push(PH.addPoly([[[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]].map(function (q) { return [q[0] + P.ox, q[1] + P.oz]; })], "prop", h)); }
    // lamp posts
    var lamps = D.lamps.map(function (l) { return [l[0] / 10, at(l[0] / 10, l[1] / 10), l[1] / 10, 1, l[2] / 100]; }), K, LQ = quarters(lamps); LQ.forEach(function (q) { K = new Kit(); MAKE.lamp(K); T.inst(P, K.done(), km, q, true); }); lamps.forEach(function (l) { solid(l[0], l[2], 0.14, 0); });
    P.lampMat = T.std(P, 0xfff0cc, 0.5); P.lampMat.emissive.setHex(0xffc56e); P.lampMat.emissiveIntensity = 0; LQ.forEach(function (q) { T.inst(P, new THREE.PlaneGeometry(0.2, 0.52).rotateX(Math.PI / 2).translate(0, 8.48, 1.98), P.lampMat, q); });
    // a soft glow round each lamp after dark
    var gc = document.createElement("canvas"), gx = gc.getContext("2d"), gp = [], gg = new THREE.BufferGeometry(), gr; gc.width = gc.height = 64; gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,244,214,1)"); gr.addColorStop(0.1, "rgba(255,216,150,0.75)"); gr.addColorStop(0.35, "rgba(255,176,90,0.16)"); gr.addColorStop(1, "rgba(255,160,70,0)"); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
    lamps.forEach(function (l) { gp.push(l[0] + Math.sin(l[4]) * 1.98, l[1] + 8.44, l[2] + Math.cos(l[4]) * 1.98); }); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
    var gt = new THREE.CanvasTexture(gc), pm = new THREE.PointsMaterial({ map: gt, size: 4.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); P.own.push(gt, pm); P.glow = new THREE.Points(gg, pm); P.glow.visible = false; P.group.add(P.glow);
    // the wires: from post to post on the same side of the street, sagging, in twos and threes
    var W = []; lamps.forEach(function (a, i) { var best = null, bd = 60; lamps.forEach(function (b, j) { if (j <= i) return; var d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > bd || d < 12) return; var u = Math.abs((b[0] - a[0]) * Math.sin(a[4]) + (b[2] - a[2]) * Math.cos(a[4])) / d; if (u > 0.3 || Math.cos(a[4] - b[4]) < 0.7) return; for (var t = 0.1; t < 0.95; t += 0.1) if (P.solid[(a[2] + (b[2] - a[2]) * t + 400 | 0) * N + (a[0] + (b[0] - a[0]) * t + 400 | 0)]) return; bd = d; best = b; }); if (!best || hash(a[0], a[2]) < 0.25) return; for (var w = 0; w < 3; w++) for (var s = 0; s < 8; s++) [s, s + 1].forEach(function (t) { t /= 8; W.push(a[0] + (best[0] - a[0]) * t, a[1] + 7.3 - w * 0.22 + (best[1] - a[1]) * t - Math.sin(t * Math.PI) * (0.5 + w * 0.22), a[2] + (best[2] - a[2]) * t + w * 0.05); }); });
    var wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(W, 3)); var wm = new THREE.LineBasicMaterial({ color: 0x1d1d1f }); P.own.push(wm); P.group.add(new THREE.LineSegments(wg, wm)); await pause();
    // medians: a painted kerb with earth and a hedge, small palms along it; gaps to cross by
    var MB = new T.Buf(), KA = [], TOP = new T.Buf(), hedge = [], mk = null;
    P.medians.forEach(function (m, mi) {
      var h = 0.24, w = 0.42; for (i = 0; i + 1 < m.L.length; i++) { var a = m.L[i], b = m.L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 4 || (i + 6) % 26 < 2 || walkway(P, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4)) continue; var s = i * 1.5, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, q = function (p, o, y) { return [p[0] + tz * o, at(p[0], p[1]) + y, p[1] - tx * o]; };
        [[-w, 1], [w, -1]].forEach(function (e) { var c = [q(a, e[0], -0.05), q(b, e[0], -0.05), q(b, e[0], h), q(a, e[0], h), q(b, e[0] + e[1] * 0.12, h), q(a, e[0] + e[1] * 0.12, h)], V = function (n, u) { KA.push(mi % 3 === 2 ? 1 : 2, u); return MB.v(c[n][0], c[n][1], c[n][2], 0, 0); }; MB.quad(V(0, s), V(1, s + l), V(2, s + l), V(3, s)); MB.quad(V(3, s), V(2, s + l), V(4, s + l), V(5, s)); });
        var o = w - 0.12, v = [q(a, -o, h - 0.04), q(b, -o, h - 0.04), q(b, o, h - 0.04), q(a, o, h - 0.04)].map(function (p) { return TOP.v(p[0], p[1], p[2], 0, 0); }); TOP.quad(v[0], v[3], v[2], v[1]);
        var ends = i === 0 || i + 2 === m.L.length || (i + 5) % 26 < 2 || (i + 7) % 26 < 2; if (ends) [[a, b]].forEach(function (p) { var e = (i + 5) % 26 < 2 || i + 2 === m.L.length ? p[1] : p[0], c = [q(e, -w, -0.05), q(e, w, -0.05), q(e, w, h), q(e, -w, h)], V = function (n) { KA.push(2, 0.2); return MB.v(c[n][0], c[n][1], c[n][2], 0, 0); }; MB.quad(V(0), V(1), V(2), V(3)); });
        hedge.push({ x: (a[0] + b[0]) / 2, y: at(a[0], a[1]) + h - 0.06, z: (a[1] + b[1]) / 2, ry: Math.atan2(tx, tz) + (R() < 0.5 ? Math.PI : 0), s: 0.8 + R() * 0.45, c: [0.8 + R() * 0.4, 0.85 + R() * 0.3, 0.8] }); solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.55, 0.3); }
    });
    P.wet.forEach(function (m) { if (m.side === THREE.DoubleSide && !mk) mk = m; }); var mm = MB.mesh(mk); if (mm) { mm.geometry.setAttribute("aKerb", new THREE.Float32BufferAttribute(KA, 2)); P.group.add(mm); mm = TOP.mesh(T.std(P, 0x2f2116, 1, true, "concrete")); P.group.add(mm); }
    var HG = new Geo(), rr = rnd(9); for (i = 0; i < 9; i++) HG.card([(rr() - 0.5) * 0.35, 0.36 + rr() * 0.22, -0.75 + i * 0.19], 0.75 + rr() * 0.3, 0.7 + rr() * 0.25, (rr() - 0.5) * 0.9, i % 3 ? Math.PI / 2 + (rr() - 0.5) : rr() * 3, rr() * 6, i % 2 ? "fig" : "rain", [0, 0, -0.75 + i * 0.19], 0.6 + rr() * 0.45); near(P, HG.done(), leafMat(P, false), hedge, 85, false);
    // railings along the footpaths at the big crossings, a name board at the corner
    var nr = 0, NB = [], names = []; P.roads.slice().sort(function (a, b) { return b.w * 100 + b.len - a.w * 100 - a.len; }).forEach(function (r) { if (r.name && r.name.length < 34 && names.indexOf(r.name) < 0 && names.length < 8) names.push(r.name); });
    P.mouths.forEach(function (m, n) {
      if (!m.at) return; [1, -1].forEach(function (s) {
        if (m.at.twin && m.at.side === s) return; for (i = 7; i < 15; i++) { var a = m.r.S[m.i + m.dir * i], b = m.r.S[m.i + m.dir * (i + 1.0)]; if (!a || !b || a.open || b.open || nr > 110) break; if (i % 4 === 3) { i += 0; } var e = (s > 0 ? a.a : a.b) + 0.42, x = a.x + a.tz * s * e, z = a.z - a.tx * s * e; if (T.kindAt(P, x, z) !== 2 || walkway(P, x, z, 3.4) || !clear(P, x, z, 0.35)) continue; put("rail", x, z, Math.atan2(a.tx, a.tz), 1); L.rail[L.rail.length - 1].sq = 1; thin([x - a.tx * 0.8, z - a.tz * 0.8], [x + a.tx * 0.8, z + a.tz * 0.8], 1.05); nr++; }
        var q = m.r.S[m.i + m.dir * 5], k2 = names.indexOf(m.r.name); if (!q || k2 < 0 || (n + (s > 0 ? 1 : 0)) % 2) return; var o = (s > 0 ? q.a : q.b) + 1.1, bx = q.x + q.tz * s * o, bz = q.z - q.tx * s * o; if (T.kindAt(P, bx, bz) !== 2 || walkway(P, bx, bz, 2.4) || !clear(P, bx, bz, 0.5) || NB.some(function (b) { return Math.hypot(b[0] - bx, b[1] - bz) < 25; })) return; NB.push([bx, bz, Math.atan2(q.tx, q.tz) + Math.PI / 2, k2]); solid(bx, bz, 0.5, 0); });
    });
    // bollards and chains where the plaza meets the road; a fence round the greens
    var nb = 0; if (PLAZA[P.key]) P.roads.forEach(function (r) { [1, -1].forEach(function (s) { var c = 0, last = null; for (i = 0; i < r.S.length; i++) { var a = r.S[i], b = (s > 0 ? a.a : a.b) + 2.5, x = a.x + a.tz * s * b, z = a.z - a.tx * s * b; if (!a.in || a.open || !plaza(P, x + a.tz * s, z - a.tx * s) || !clear(P, x, z, 0.3)) { last = null; continue; } if (last && Math.hypot(last[0] - x, last[1] - z) < 1.9) continue; if (last && c % 10 !== 9 && Math.hypot(last[0] - x, last[1] - z) < 4) { var d = Math.hypot(last[0] - x, last[1] - z); put("chain", last[0], last[1], Math.atan2(x - last[0], z - last[1]), 1); L.chain[L.chain.length - 1].sz = d / 2; } put("bollard", x, z); solid(x, z, 0.13, 0.9); nb++; c++; last = [x, z]; } }); });
    if (P.key === "mumbai") { var rg = [[178, 47], [205, 84], [243, 58], [222, 28]]; rg.forEach(function (a, n) { var b = rg[(n + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.floor(l / 2.2), y = Math.atan2(b[0] - a[0], b[1] - a[1]); for (i = 0; i < m; i++) { var x = a[0] + (b[0] - a[0]) * i / m, z = a[1] + (b[1] - a[1]) * i / m, mid = Math.abs(i - m / 2) < 3; if (T.shoreD(P, x, z) < 1 || !clear(P, x, z, 0.25)) continue; put("bollard", x, z); solid(x, z, 0.13, 0.9); if (!mid && i < m - 1) { put("chain", x, z, y); L.chain[L.chain.length - 1].sz = l / m / 2; } } }); }
    var ed = {}; D.layers.green.forEach(function (rs) { rs.forEach(function (r) { for (i = 0; i < r.length; i += 2) { var j2 = (i + 2) % r.length, a = [r[i] / 10, r[i + 1] / 10], b = [r[j2] / 10, r[j2 + 1] / 10], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; if (l < 2.5 || a[0] === b[0] && a[0] % 20 === 0 || a[1] === b[1] && a[1] % 20 === 0) continue; for (var s = 1.25; s < l - 1.2; s += 2.5) { var x = a[0] + tx * s, z = a[1] + tz * s, g1 = T.kindAt(P, x + tz * 0.9, z - tx * 0.9), g2 = T.kindAt(P, x - tz * 0.9, z + tx * 0.9); if (g1 === 3 && g2 === 3) continue; var q = Math.floor((x * tx + z * tz) / 2.5); if (((q % 9) + 9) % 9 < 2 || walkway(P, x, z, 5) || !clear(P, x, z, 0.4) || ed[Math.round(x) + "," + Math.round(z)]) continue; if ([g1, g2].indexOf(2) >= 0 && hash(Math.floor(x / 9), Math.floor(z / 9)) < 0.25) continue; ed[Math.round(x) + "," + Math.round(z)] = 1; put("fence", x, z, Math.atan2(tx, tz)); thin([x - tx * 1.2, z - tz * 1.2], [x + tx * 1.2, z + tz * 1.2], 1.1); } } }); });
    await pause();
    // stalls by the busy footpaths, bins, feeder pillars, handcarts at rest
    var spots = [], tries = 0; P.stalls = []; while (P.stalls.length < 30 && tries++ < 6000) { var x = R() * 760 - 380, z = R() * 760 - 380; if (T.kindAt(P, x, z) !== 2 || D.ghat && T.shoreD(P, x, z) < 40) continue; var nx = 0, nz = 0, c = 0; for (j = 0; j < 16; j++) { var ca = Math.cos(j * 0.3927), sa = Math.sin(j * 0.3927); if (T.kindAt(P, x + ca * 2.2, z + sa * 2.2) === 1) { nx += ca; nz += sa; c++; } } if (c < 4 || c > 8 || walkway(P, x, z, 4) || !clear(P, x, z, 1.15) || P.stalls.some(function (s) { return Math.hypot(s.x - x, s.z - z) < 14; })) continue; var ry = Math.atan2(-nx, -nz); P.stalls.push({ x: x, z: z, ry: ry }); put("stall" + P.stalls.length % 3, x, z, ry); solid(x, z, 0.8, 0); solid(x + Math.cos(ry) * 0.75, z - Math.sin(ry) * 0.75, 0.55, 0); solid(x - Math.cos(ry) * 0.75, z + Math.sin(ry) * 0.75, 0.55, 0); if (P.stalls.length % 2) { var bx = x + Math.cos(ry) * 1.9, bz = z - Math.sin(ry) * 1.9; if (T.kindAt(P, bx, bz) === 2 && clear(P, bx, bz, 0.4) && !walkway(P, bx, bz, 2.6)) { put("crates", bx, bz, ry + 0.2); solid(bx, bz, 0.5, 0.7); } } }
    [["bins", 26, 0.5], ["pillar", 14, 0.5], ["handcart", 9, 1.1]].forEach(function (q) { var n = 0, t = 0; while (n < q[1] && t++ < 900) { var r = P.roads[R() * P.roads.length | 0]; if (!r) break; var a = r.S[R() * r.S.length | 0], s = R() < 0.5 ? 1 : -1; if (!a || a.open || a.twin && a.side === s) continue; var e = (s > 0 ? a.a : a.b) + (q[0] === "handcart" ? 1.0 : 0.7), x = a.x + a.tz * s * e, z = a.z - a.tx * s * e; if (T.kindAt(P, x, z) !== 2 || walkway(P, x, z, 3.4) || !clear(P, x, z, q[2] + 0.1)) continue; var ry = Math.atan2(-a.tz * s, a.tx * s); put(q[0], x, z, ry); if (q[0] === "handcart") [-0.7, 0, 0.7].forEach(function (d) { solid(x + Math.cos(ry) * d, z - Math.sin(ry) * d, 0.5, 0); }); else solid(x, z, q[2], 0); n++; } });
    // hoardings: on posts by the main roads, well clear of the houses
    var HB = [], tr = 0; while (HB.length < (P.key === "varanasi" ? 2 : 6) && tr++ < 5000) { var r = P.roads[R() * P.roads.length | 0]; if (!r) break; if (r.w < 7) continue; var a = r.S[R() * r.S.length | 0]; if (!a || a.open) continue; var s = R() < 0.5 ? 1 : -1, e = (s > 0 ? a.a : a.b) + 4.6; x = a.x + a.tz * s * e; z = a.z - a.tx * s * e; if (T.kindAt(P, x, z) === 1 || HB.some(function (h) { return Math.hypot(h[0] - x, h[1] - z) < 90; }) || walkway(P, x, z, 7) || P.flora.some(function (t) { return Math.hypot(t.x - x, t.z - z) < KIND[t.k].r * t.s + 3.4; })) continue; var y0 = Math.atan2(a.tx, a.tz) + s * 0.35, ok = true; for (j = -4; j <= 4; j++) { var ox = x + Math.cos(y0) * j * 0.8, oz = z - Math.sin(y0) * j * 0.8; if (!into(P, ox, oz) || P.solid[(oz + 400 | 0) * N + (ox + 400 | 0)] || T.kindAt(P, ox, oz) === 1 || T.shoreD(P, ox, oz) < 1) ok = false; } if (!ok || !clear(P, x + Math.cos(y0) * 2, z - Math.sin(y0) * 2, 0.4) || !clear(P, x - Math.cos(y0) * 2, z + Math.sin(y0) * 2, 0.4)) continue; HB.push([x, z, y0, HB.length % 6]); }
    var BB = new T.Buf(), bt = boards(P, names); function panel(x, y, z, ry, w, h, u) { var c = Math.cos(ry), s = Math.sin(ry); [0, Math.PI].forEach(function (f) { var d = f ? -1 : 1, off = 0.045, q = [[-w / 2, 0, 0, 0], [w / 2, 0, 1, 0], [w / 2, h, 1, 1], [-w / 2, h, 0, 1]].map(function (p) { var a = p[0] * d; return BB.v(x + c * a + s * off * d, y + p[1], z - s * a + c * off * d, (u[0] + 2 + (u[2] - 4) * p[2]) / 1024, 1 - (u[1] + 2 + (u[3] - 4) * (1 - p[3])) / 1024); }); BB.quad(q[0], q[1], q[2], q[3]); }); }
    HB.forEach(function (h) { var y = at(h[0], h[1]), c = Math.cos(h[2]), s = Math.sin(h[2]); [-2, 2].forEach(function (o) { SK.cyl(0.13, 0.1, 7, 6, 0x5b6164, h[0] + c * o - s * 0.16, y, h[1] - s * o - c * 0.16); solid(h[0] + c * o, h[1] - s * o, 0.2, 0); }); SK.box(6.3, 3.3, 0.07, 0x3c4042, h[0], y + 3.75, h[1], h[2]); for (var o = -2.4; o < 3; o += 1.6) SK.rod([h[0] + c * o + s * 0.1, y + 7.05, h[1] - s * o + c * 0.1], [h[0] + c * o + s * 0.8, y + 7.3, h[1] - s * o + c * 0.8], 0.025, 4, 0x3c4042); panel(h[0], y + 3.9, h[1], h[2], 6, 3, [h[3] % 2 * 512, (h[3] >> 1) * 256, 512, 256]); });
    NB.forEach(function (b) { var y = at(b[0], b[1]), c = Math.cos(b[2]), s = Math.sin(b[2]); [-0.8, 0.8].forEach(function (o) { SK.rod([b[0] + c * o, y, b[1] - s * o], [b[0] + c * o, y + 2.45, b[1] - s * o], 0.035, 5, 0xb9b9b4); }); SK.box(1.96, 0.3, 0.05, 0x1c4f8f, b[0], y + 2.12, b[1], b[2]); panel(b[0], y + 2.135, b[1], b[2], 1.92, 0.27, [b[3] % 2 * 512, 768 + (b[3] >> 1) * 64, 512, 64]); });
    var bm = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6, color: 0xb4b4b4 }); P.own.push(bm); mm = BB.mesh(bm); if (mm) P.group.add(mm); if (SK.p.length) { mm = new THREE.Mesh(SK.done(), km); mm.userData.noEdit = true; mm.castShadow = true; P.group.add(mm); }
    await pause(); if (P.key === "mumbai") seawall(P, at, solid);
    // each kind once, drawn near you
    [["bollard", 90], ["chain", 60], ["rail", 85], ["fence", 85], ["bins", 60], ["pillar", 80], ["handcart", 90], ["stall0", 100, 0, "stall"], ["stall1", 100, 1, "stall"], ["stall2", 100, 2, "stall"], ["crates", 55]].forEach(function (q) { if (!L[q[0]]) return; var K = new Kit(); MAKE[q[3] || q[0]](K, q[2]); near(P, K.done(), km, L[q[0]], q[1], q[0].indexOf("stall") === 0 || q[0] === "handcart"); });
    P.nears.forEach(function (n) { n.L.forEach(function (l) { if (!l.sz) return; for (var i = 8; i < 11; i++) l.m[i] *= l.sz; }); }); void k; void spots; void nb;
  }
  // a list of places in four parts, so what is behind you isn't drawn
  function quarters(L) { var Q = [[], [], [], []]; L.forEach(function (l) { Q[(l[0] < 0 ? 0 : 1) + (l[2] < 0 ? 0 : 2)].push(l); }); return Q.filter(function (q) { return q.length; }); }
  // the promenade's edge: a low stone wall to sit on, with openings, and dark rocks at its foot
  function seawall(P, at, solid) {
    var B = new T.Buf(), rocks = [], R = rnd(63), km = T.rock(0xb9a888, 2.2), run = 0;
    P.data.shore.forEach(function (L) { var o = T.pts(L); for (var i = 0; i + 1 < o.length; i++) { var a = o[i], b = o[i + 1], l = a.distanceTo(b); if (l < 0.3) continue; var tx = (b.x - a.x) / l, tz = (b.y - a.y) / l, sd = T.shoreD(P, (a.x + b.x) / 2 + tz * 2, (a.y + b.y) / 2 - tx * 2) > 0 ? 1 : -1, nx = tz * sd, nz = -tx * sd, n = Math.max(1, Math.round(l / 2)); if (!isFinite(l)) continue;
      for (var j = 0; j < n; j++) { run++; var s0 = l * j / n, s1 = l * (j + 1) / n, p = [a.x + tx * s0, a.y + tz * s0], q = [a.x + tx * s1, a.y + tz * s1], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (Math.abs(mx) > 396 || Math.abs(mz) > 396) continue; var pz = plaza(P, mx + nx * 3, mz + nz * 3);
        if (!pz) for (var r = 0; r < 3; r++) { var d = 0.4 + R() * 4.2; rocks.push([mx + tx * (R() - 0.5) * 2 - nx * d, 0.75 - d * 0.32 + R() * 0.25, mz + tz * (R() - 0.5) * 2 - nz * d, 0.6 + R() * 0.75, R() * 6.3]); }
        if (run % 15 < 2 || !clear(P, mx + nx * 0.3, mz + nz * 0.3, 0.2) || T.kindAt(P, mx + nx, mz + nz) === 1) continue; var h = 0.62, w = 0.46, y0 = at(p[0] + nx * 0.4, p[1] + nz * 0.4), y1 = at(q[0] + nx * 0.4, q[1] + nz * 0.4), V = function (e, o, y, u, v) { return B.v(e[0] + nx * o, y, e[1] + nz * o, u, v); };
        B.quad(V(p, 0, y0 - 0.3, s0, 0), V(q, 0, y1 - 0.3, s1, 0), V(q, 0, y1 + h, s1, 1), V(p, 0, y0 + h, s0, 1)); B.quad(V(q, w, y1 - 0.3, s1, 0), V(p, w, y0 - 0.3, s0, 0), V(p, w, y0 + h, s0, 1), V(q, w, y1 + h, s1, 1)); B.quad(V(p, 0, y0 + h, s0, 0), V(q, 0, y1 + h, s1, 0), V(q, w, y1 + h, s1, 0.5), V(p, w, y0 + h, s0, 0.5)); [[p, y0], [q, y1]].forEach(function (e) { B.quad(V(e[0], 0, e[1] - 0.3, 0, 0), V(e[0], w, e[1] - 0.3, w, 0), V(e[0], w, e[1] + h, w, 1), V(e[0], 0, e[1] + h, 0, 1)); });
        solid(p[0] + nx * 0.23, p[1] + nz * 0.23, 0.32, 0.6); solid(mx + nx * 0.23, mz + nz * 0.23, 0.32, 0.6); } } });
    var m = B.mesh(km, { cast: true }); if (m) P.group.add(m); if (!rocks.length) return;
    var g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, c = []; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.7 + 0.5 * hash(Math.round(x * 50), Math.round(y * 50 + z * 90)); p.setXYZ(i, x * k * 1.1, y * k * 0.72, z * k); } g.computeVertexNormals(); var nm = g.attributes.normal, S = {}; for (i = 0; i < p.count; i++) { k = Math.round(p.getX(i) * 99) + "," + Math.round(p.getY(i) * 99) + "," + Math.round(p.getZ(i) * 99); c.push(k); S[k] = S[k] || [0, 0, 0]; S[k][0] += nm.getX(i); S[k][1] += nm.getY(i); S[k][2] += nm.getZ(i); } for (i = 0; i < p.count; i++) { k = S[c[i]]; var l = Math.hypot(k[0], k[1], k[2]); nm.setXYZ(i, nm.getX(i) * 0.25 + k[0] / l * 0.75, nm.getY(i) * 0.25 + k[1] / l * 0.75, nm.getZ(i) * 0.25 + k[2] / l * 0.75); }      // worn round, not cut
    var rm = T.std(P, 0x3d3833, 0.95, false, "stone"); 
    var fr = quarters(rocks.map(function (r) { return [r[0], r[1], r[2], r[3] * 0.86, r[4]]; })); fr.forEach(function (q) { T.inst(P, new THREE.IcosahedronGeometry(1, 0).scale(1, 0.66, 0.9), rm, q); });      // far off: simple ones; near you the shaped ones over them
    near(P, g, rm, rocks.map(function (r) { return { x: r[0], y: r[1], z: r[2], s: r[3], ry: r[4] }; }), 105, false);
  }

  /* ---------------- beyond the edge ---------------- */
  async function beyond(P) {
    var L = [], R = rnd(99), S = LOOK[P.key], mum = P.key === "mumbai", ex, ez, i, sea = function (x, z) { return T.shoreD(P, x, z); };
    function house(x, z, w, d, h, ry, k) { L.push([x, Math.max(0.5, T.landY(P, x, z)) - 1.5, z, w, h + 1.5, d, ry, k]); }
    for (ex = -900; ex <= 900; ex += 34) for (ez = -900; ez <= 900; ez += 34) { var m = Math.max(Math.abs(ex), Math.abs(ez)), x = ex + R() * 12 - 6, z = ez + R() * 12 - 6; if (m < 424 || sea(x, z) < (m > 480 ? 26 : 34) || R() < 0.12) continue; var tall = mum && R() < 0.07; house(x, z, 13 + R() * 13, 12 + R() * 12, tall ? 38 + R() * 36 : (mum ? 11 : 6) + R() * (mum ? 15 : 8), Math.floor(R() * 3) * 0.5 + 0.2, R() * 4 | 0); }
    for (ex = -2000; ex <= 2000; ex += 72) for (ez = -2000; ez <= 2000; ez += 72) { m = Math.max(Math.abs(ex), Math.abs(ez)); x = ex + R() * 40 - 20; z = ez + R() * 40 - 20; if (m < 930 || sea(x, z) < 40 || R() < 0.15) continue; var t = mum ? Math.sin(ex * 0.0031 + 1) * Math.cos(ez * 0.0027) + (R() - 0.5) * 0.9 : -1; if (t > 0.55) house(x, z, 20 + R() * 14, 18 + R() * 12, 60 + R() * R() * 170, R() * 0.6, R() < 0.3 ? 3 : R() * 3 | 0); else house(x, z, 30 + R() * 26, 26 + R() * 22, (mum ? 16 : 8) + R() * (mum ? 26 : 9), R() * 1.5, R() * 3 | 0); }
    var sm = new THREE.MeshStandardMaterial({ map: pic(BASE + "skyline.jpg", { aniso: 1 }), roughness: 0.95, color: mum ? 0x9d968c : new THREE.Color(S.yard[0] * S.yard[0], S.yard[1] * S.yard[1], S.yard[2] * S.yard[2]).multiplyScalar(1.5) });
    sm.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, U); s.vertexShader = "attribute vec4 aDim; varying vec3 vB; varying vec3 vO; varying vec4 vD;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vB = position; vO = normal; vD = aDim;");
      s.fragmentShader = "uniform float uNight; varying vec3 vB; varying vec3 vO; varying vec4 vD; vec2 kc = vec2(0.0); float kw = 0.0;\nfloat kh(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }\n" + s.fragmentShader.replace("#include <map_fragment>", " { bool side = abs(vO.y) < 0.5; vec2 b = vec2(abs(vO.x) > 0.5 ? (vB.z + 0.5) * vD.z : (vB.x + 0.5) * vD.x, vB.y * vD.y) / vec2(12.8, 12.8); vec2 gx = dFdx(b) * 0.5, gy = dFdy(b) * 0.5; if (side) { vec2 q = vec2(mod(vD.w, 2.0), floor(vD.w / 2.0)); vec2 f = clamp(fract(b), 0.01, 0.99); vec3 t = textureGrad(map, vec2((q.x + f.x) * 0.5, 1.0 - (q.y + 1.0 - f.y) * 0.5), gx, gy).rgb; kc = floor(b * 4.0) + vD.xz; vec2 w = fract(b * 4.0); kw = step(0.24, w.x) * step(w.x, 0.76) * step(0.25, w.y) * step(w.y, 0.75) * (1.0 - smoothstep(0.03, 0.12, max(abs(gx.x) + abs(gy.x), abs(gx.y) + abs(gy.y)))) + 0.27 * smoothstep(0.03, 0.12, max(abs(gx.x) + abs(gy.x), abs(gx.y) + abs(gy.y))); diffuseColor.rgb *= t * (0.8 + 0.35 * fract(vD.x * 7.3 + vD.y)) * (0.72 + 0.28 * smoothstep(0.0, 14.0, vB.y * vD.y)); } else diffuseColor.rgb *= vec3(0.30, 0.285, 0.26) * (0.8 + 0.5 * fract(vD.x * 3.7)); }")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.68, 0.34) * uNight * kw * step(0.62, kh(kc)) * 0.55;");
    };
    sm.customProgramCacheKey = function () { return "street-skyline"; }; P.own.push(sm);
    // in nine parts, so what is behind you isn't drawn
    var parts = {}, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); L.slice().forEach(function (b) { var o = Math.max(Math.abs(b[0]), Math.abs(b[2])); if (b[4] > 34 || b[7] === 1 && o < 620) { var c = Math.cos(b[6]), s = Math.sin(b[6]); L.push([b[0] + c * b[3] * 0.12, b[1] + b[4] - 0.1, b[2] - s * b[3] * 0.12, b[3] * 0.34, b[4] > 60 ? 7 : 3, b[5] * 0.4, b[6], b[7]]); } });
    L.forEach(function (b) { var k = Math.floor((b[0] + 2100) / 1400) + "," + Math.floor((b[2] + 2100) / 1400); (parts[k] || (parts[k] = [])).push(b); });
    Object.keys(parts).forEach(function (k) { var A = parts[k], g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), dm = new Float32Array(A.length * 4), im = new THREE.InstancedMesh(g, sm, A.length); A.forEach(function (b, n) { M.compose(new THREE.Vector3(b[0], b[1], b[2]), q.setFromAxisAngle(up, b[6]), new THREE.Vector3(b[3], b[4], b[5])); im.setMatrixAt(n, M); dm.set([b[3], b[4], b[5], b[7]], n * 4); }); g.setIndex(Array.prototype.slice.call(g.index.array).filter(function (_, n) { return n < 18 || n >= 24; })); g.setAttribute("aDim", new THREE.InstancedBufferAttribute(dm, 4)); im.computeBoundingSphere(); im.userData.noEdit = true; P.group.add(im); });
    await pause();
    // the land under it, and the sea on to the horizon
    var G = new T.Buf(), gy = function (a, b) { return Math.max(1.5, T.landY(P, a, b)) - 0.06; }, C = new THREE.Color(), W = new T.Buf();
    for (ex = -2800; ex < 2800; ex += 80) for (ez = -2800; ez < 2800; ez += 80) {
      if (ex >= -400 && ex < 400 && ez >= -400 && ez < 400) continue; var s = sea(ex + 40, ez + 40), far = Math.max(Math.abs(ex + 40), Math.abs(ez + 40)); if (s < 8) continue; if (far > 2100 && (ex / 80 + ez / 80) % 2) { /* the far land in bigger steps would show: keep them all */ }
      var k = 0.8 + R() * 0.35, gr = R() < 0.22; C.setRGB((gr ? 0.10 : 0.19) * k, (gr ? 0.13 : 0.175) * k, (gr ? 0.05 : 0.15) * k); G.quad(G.v(ex, gy(ex, ez), ez, 0, 0, C), G.v(ex, gy(ex, ez + 80), ez + 80, 0, 1, C), G.v(ex + 80, gy(ex + 80, ez + 80), ez + 80, 1, 1, C), G.v(ex + 80, gy(ex + 80, ez), ez, 1, 0, C));
    }
    var gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); P.own.push(gm); var o = G.mesh(gm); if (o) P.group.add(o);
    if (P.waterMat) { P.waterMat.uniforms.uHorizon.value.copy = function (c) { return this.setRGB(Math.pow(c.r, 2.2), Math.pow(c.g, 2.2), Math.pow(c.b, 2.2)); };      // (it mirrors the haze: as light, not as seen)
      for (ex = -1480; ex < 1480; ex += 80) for (ez = -1480; ez < 1480; ez += 80) { if (Math.max(Math.abs(ex + 40), Math.abs(ez + 40)) < 480 || sea(ex + 40, ez + 40) >= 8) continue; W.quad(W.v(ex, 0, ez, 0, 0), W.v(ex, 0, ez + 80, 0, 1), W.v(ex + 80, 0, ez + 80, 1, 1), W.v(ex + 80, 0, ez, 1, 0)); }
      for (ex = -2900; ex < 2900; ex += 200) for (ez = -2900; ez < 2900; ez += 200) { if (Math.max(Math.abs(ex + 100), Math.abs(ez + 100)) < 1500 || sea(ex + 100, ez + 100) >= 8) continue; W.quad(W.v(ex, -0.02, ez, 0, 0), W.v(ex, -0.02, ez + 200, 0, 1), W.v(ex + 200, -0.02, ez + 200, 1, 1), W.v(ex + 200, -0.02, ez, 1, 0)); } o = W.mesh(P.waterMat); if (o) { o.receiveShadow = false; o.geometry.setAttribute("aDepth", new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count).fill(8), 1)); P.group.add(o); } }
    void i;
  }

  /* ---------------- the air: called after js/03v-climate.js has set the light ---------------- */
  var A1 = null, A2 = null;
  function here() { var B = LVS.Bharat; return !!(B && B.current()); }
  /* f: day 0..1; n: the weather now; gl: how dark the rain cloud makes it */
  function light(f, sun, sc, ren, n, gl, sy) {
    if (!here() || !sc.fog || sc.fog.density === 0.09) return; A1 = A1 || new THREE.Color(); A2 = A2 || new THREE.Color(); var low = f > 0.1 ? Math.max(0, Math.min(1, (0.62 - sy) / 0.42)) : 0, k = (0.12 + 0.88 * f) * (1 - 0.3 * gl), cloud = Math.min(1, n.c * 0.8 + n.r);
    // (the fog's colour goes on the screen as it is, so these are colours as seen; the sky takes the same: js/03v-climate.js)
    // milky warm haze by day, copper when the sun is low, grey under cloud, blue-black at night
    A1.setRGB(0.755, 0.785, 0.805); A2.setRGB(0.90, 0.73, 0.56); A1.lerp(A2, low * 0.72 * (1 - cloud * 0.7)); A2.setRGB(0.60, 0.63, 0.655); A1.lerp(A2, cloud * 0.85); if (n.d > 0) { A2.setRGB(0.76, 0.60, 0.42); A1.lerp(A2, Math.min(1, n.d)); } A1.multiplyScalar(k); A2.setRGB(0.095, 0.11, 0.165); A1.lerp(A2, 1 - Math.min(1, f * 1.6)); sc.fog.color.copy(A1);
    sc.fog.density = 0.00125 + n.f * (n.f > 0.012 ? 1 : 0.42) + 0.00012 * low;
    if (sun && f > 0.12) { A2.setRGB(1, 0.90 - 0.24 * low, 0.74 - 0.42 * low); sun.color.lerp(A2, 0.75); sun.intensity *= 1.16; }
    if (sc.environmentIntensity !== undefined) sc.environmentIntensity *= 0.80;
  }
  function update(P, dt) {
    var C = LVS.Climate, w = C ? C.wind() : { x: 1, z: 0 }; U.uT.value += dt; U.uWind.value.set(w.x, w.z); U.uNight.value = C ? Math.pow(C.night(), 1.5) : 0; U.uShade.value = (LVS.State.state.renderer.shadowMap.enabled ? 0.3 : 0.66) * (1 - 0.7 * (C ? C.gloom() : 0)) * (1 - 0.6 * U.uNight.value);
    sift(P); if (P.glow) { P.glow.visible = U.uNight.value > 0.06; P.glow.material.opacity = Math.min(1, U.uNight.value * 1.2); }
  }
  /* where loose things may lie: beside the stalls near you, a football on a green */
  function loose() {
    var P = LVS.Bharat && LVS.Bharat._cur(), st = LVS.State.state, L = []; if (!P || !P.stalls) return L; var px = st.player.x - P.ox, pz = st.player.z - P.oz, S = P.stalls.slice().sort(function (a, b) { return Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz); });
    S.slice(0, 5).forEach(function (s, i) { var k = ["crate", "bucket", "pot", "crate", "bucket"][i], c = Math.cos(s.ry), n = Math.sin(s.ry); L.push([k, s.x + P.ox - c * 1.75 + n * 0.35, s.z + P.oz + n * 1.75 + c * 0.35]); });
    var G = P.objs.filter(function (o) { return o.cat === "tree"; }).filter(function (o) { return T.kindAt(P, o.x - P.ox + 3, o.z - P.oz) === 3 && T.kindAt(P, o.x - P.ox + 6, o.z - P.oz) === 3; }).sort(function (a, b) { return Math.hypot(a.x - st.player.x, a.z - st.player.z) - Math.hypot(b.x - st.player.x, b.z - st.player.z); })[0]; if (G) L.push(["ball", G.x + 3.4, G.z]); return L;
  }
  return { U: U, ground: ground, furniture: furniture, trees: trees, beyond: beyond, light: light, update: update, loose: loose, here: here, KIND: KIND };
})();
