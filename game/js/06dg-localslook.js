/* =========================================================================
   LVS.LocalsLook — 💇 what sets the residents of the real places apart from
   one another, seen from near
   Used by js/06d-population.js (embody → wear) and js/06de-localsdraw.js
   (each frame → keep), for people with R.loc only: at home nothing changes.
   - Hair. The base bodies wear a smooth cap of hair, one hard edge round it.
     Here it is drawn in a few layers, each a little farther out, with fewer
     strands in each: a head of short hair with a soft hairline. The cap's own
     picture coordinates run round the head (u) and from the crown to the
     hairline (v), which is the way hair lies. The layers of one head shape
     are one mesh, shared by all who have that shape.
   - Shirts have a button strip, buttons and a pocket; police khaki also a
     belt, flaps on the pockets and shoulders and a badge (drawn by the clothes'
     shader, js/05b-wardrobe.js uPrint 3 to 5, 10 and 11).
   - Whoever sleeps has a blanket; photographers, sweepers and whoever lends scarves
     have what they work with.
   - Children's tops and T-shirts: more colours, and prints of more than one kind.
   Everything goes by the person's seed: the same today and tomorrow.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.LocalsLook = (function () {
  var LAYERS = 6, mats = {};
  function hash(n) { var x = Math.sin(n * 91.17 + 47.3) * 43758.5453; return x - Math.floor(x); }

  /* ---------------- hair ---------------- */
  // the cap LAYERS times over; aL: which layer a corner belongs to, 0 (on the skin) to 1
  function layered(g) {
    if (g.userData.lvsHair) return g.userData.lvsHair; var n = g.attributes.position.count, h = new THREE.BufferGeometry(), I = g.index ? g.index.array : null, m = I ? I.length : n, ix = new Uint32Array(m * LAYERS), aL = new Float32Array(n * LAYERS), k, i;
    ["position", "normal", "uv", "skinIndex", "skinWeight"].forEach(function (nm) { var a = g.attributes[nm]; if (!a) return; var out = new a.array.constructor(n * LAYERS * a.itemSize); for (k = 0; k < LAYERS; k++) out.set(a.array.subarray ? a.array.subarray(0, n * a.itemSize) : a.array, k * n * a.itemSize); h.setAttribute(nm, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); });
    for (k = 0; k < LAYERS; k++) { for (i = 0; i < n; i++) aL[k * n + i] = k / (LAYERS - 1); for (i = 0; i < m; i++) ix[k * m + i] = (I ? I[i] : i) + k * n; }
    h.setAttribute("aL", new THREE.BufferAttribute(aL, 1)); h.setIndex(new THREE.BufferAttribute(ix, 1)); h.boundingSphere = g.boundingSphere ? g.boundingSphere.clone() : null; if (!h.boundingSphere) h.computeBoundingSphere(); h.boundingSphere.radius += 0.03;
    g.userData.lvsHair = h; g.addEventListener("dispose", function off() { g.removeEventListener("dispose", off); delete g.userData.lvsHair; h.dispose(); }); return h;
  }
  // top, side: how long it stands off the head there (m); thin: how much of it is gone; tone 0 to 2; grey 0 to 1
  function material(o) {
    var key = [o.top, o.side, o.thin, o.tone, o.grey, o.wave, o.edge].join("|"); if (mats[key]) return mats[key]; var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 }); m.name = "HairLayers"; m.userData.keep = true;
    var U = { hLen: { value: new THREE.Vector3(o.top, o.side, o.wave) }, hThin: { value: o.thin }, hEdge: { value: o.edge }, hGrey: { value: o.grey }, hCol: { value: new THREE.Color().setRGB.apply(new THREE.Color(), [[0.030, 0.022, 0.018], [0.022, 0.017, 0.015], [0.050, 0.031, 0.021]][o.tone]) } };
    m.onBeforeCompile = function (s) {
      Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; });
      s.vertexShader = "attribute float aL; uniform vec3 hLen; varying float hL; varying vec2 hUv; varying vec3 hN;\n" + s.vertexShader.replace("#include <begin_vertex>", "hL = aL; hUv = uv; hN = objectNormal; vec3 transformed = position; { float ed = clamp((1.0 - uv.y) * 4.5, 0.0, 1.0), up = smoothstep(0.15, 0.85, objectNormal.y), lock = 0.72 + 0.28 * sin(uv.x * 12.566 + uv.y * 7.0) * cos(uv.x * 31.4 - uv.y * 11.0); transformed += objectNormal * (0.0012 + mix(hLen.y, hLen.x, up) * aL * lock * (0.25 + 0.75 * ed)); }");
      s.fragmentShader = "uniform vec3 hLen, hCol; uniform float hThin, hGrey, hEdge; varying float hL; varying vec2 hUv; varying vec3 hN;\nfloat hh(vec2 p) { p = fract(p * vec2(0.1031, 0.11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }\n" + s.fragmentShader
        .replace("#include <color_fragment>", "#include <color_fragment>\n { float v = hUv.y, u = hUv.x + hLen.z * 0.05 * sin(v * 17.0 + hUv.x * 5.0) + 0.012 * sin(v * 41.0); float c = u * 62.0, id = floor(c), r = hh(vec2(id, 3.0)), r2 = hh(vec2(id, 8.0)), seg = hh(vec2(id, floor(v * 9.0 + r * 5.0))), far = clamp(fwidth(c) * 0.7 - 0.25, 0.0, 1.0);\n" +
          "  float ed = 1.0 - v, broad = 0.5 + 0.5 * sin(u * 3.1 + 1.0) * cos(u * 7.7), gone = step(ed, 0.015 + 0.05 * hEdge * broad + (0.03 + 0.12 * hEdge) * r * r2 + 0.03 * hEdge * seg + 0.09 * hEdge * smoothstep(0.35, 0.8, abs(hN.x)) * smoothstep(0.1, 0.5, hN.z)); float bare = step(r2, hThin); if (gone > 0.5 || bare * step(0.01, hL) > 0.5) discard; if (hL > 0.01 && hL > (0.30 + 0.85 * mix(r, 0.62, far * 0.6)) * (0.55 + 0.45 * seg) + 0.12) discard;\n" +
          "  if (hL > 0.01 && abs(fract(c) - 0.5) > 0.5 - 0.22 * hL * (1.0 - far)) discard;\n" +
          "  vec3 k = mix(hCol, vec3(0.20, 0.195, 0.185), clamp(hGrey * (0.72 + 0.5 * r), 0.0, 1.0)); k *= mix(0.62 + 0.8 * r2, 1.0, far) * (0.40 + 0.75 * hL) * (0.85 + 0.3 * seg); diffuseColor.rgb = k * 1.5; }");
    };
    m.customProgramCacheKey = function () { return "lvs-hairlayers-1"; }; return (mats[key] = m);
  }
  function kindOf(R) {
    var a = LVS.Society && LVS.Society.ageOf ? LVS.Society.ageOf(R) : 30, s = R.seed, boyish = R.kind === "man" || R.kind === "boy", q = function (L, n) { return L[Math.floor(hash(s * n) * L.length)]; }; if (!(a > 0)) a = 30;
    return { edge: boyish ? 1 : 0.15, top: boyish ? a > 60 ? 0.007 : q([0.022, 0.030, 0.015, 0.036], 1.3) : 0.006, side: boyish ? a > 60 ? 0.005 : q([0.007, 0.012, 0.006], 2.1) : 0.0045, thin: boyish && a > 45 ? a > 60 ? 0.45 : 0.2 : 0, tone: R.grey ? 0 : q([0, 1, 0, 2], 3.7), grey: R.grey || a > 62 ? 0.85 : a > 50 ? 0.35 : a > 43 ? 0.12 : 0, wave: boyish ? q([0, 1, 2.5], 4.9) : 0.3 };
  }
  /* ---------------- what outdoor work is done with ---------------- */
  // a photographer's camera on its strap, a sweeper's broom, a stool with a basket of scarves to lend: held or beside them while at work
  var tools = {};
  function part(g, x, y, z, rx, ry, rz) { var m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); return g; }
  function plastic(c, r, two) { var k = "p" + c + "|" + r; if (!mats[k]) { mats[k] = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: r, side: two ? THREE.DoubleSide : THREE.FrontSide }); mats[k].userData.keep = true; } return mats[k]; }
  function tool(k) {                                       // [[geometry, material] ..], for somebody 1.7 m tall
    if (tools[k]) return tools[k]; var L = [], i, a, B = THREE.BoxGeometry, C = THREE.CylinderGeometry, black = plastic(0x17181b, 0.5);
    if (k === "camera") {
      L.push([part(new B(0.135, 0.088, 0.055), 0, 1.2, 0.205), black], [part(new B(0.05, 0.03, 0.045), 0, 1.255, 0.205), black], [part(new C(0.036, 0.034, 0.075, 18), 0, 1.196, 0.265, Math.PI / 2), black], [part(new C(0.029, 0.029, 0.004, 18), 0, 1.196, 0.304, Math.PI / 2), plastic(0x29405e, 0.1)], [part(new C(0.011, 0.011, 0.012, 10), -0.048, 1.25, 0.205), plastic(0xb8bcc2, 0.35)]);
      [-1, 1].forEach(function (e) { var q = new THREE.CatmullRomCurve3([[0.068, 1.225, 0.2], [0.085, 1.33, 0.165], [0.082, 1.42, 0.085], [0.06, 1.462, 0]].map(function (p) { return new THREE.Vector3(p[0] * e, p[1], p[2]); })); L.push([new THREE.TubeGeometry(q, 12, 0.007, 5), black]); });
    } else if (k === "broom") {
      L.push([part(new C(0.012, 0.014, 1.15, 8), 0.235, 0.86, 0.225, 0.16), plastic(0xa8814e, 0.8)], [part(new C(0.02, 0.026, 0.09, 8), 0.235, 0.3, 0.135, 0.16), plastic(0x8f2f2a, 0.7)]);
      for (i = 0; i < 26; i++) { a = i * 2.4; var r = 0.02 + 0.075 * Math.sqrt(i / 26); L.push([part(new C(0.004, 0.0022, 0.3, 4), 0.235 + Math.cos(a) * r * 0.6, 0.15, 0.11 + Math.sin(a) * r * 0.5, 0.16 + Math.sin(a) * r * 2.2, 0, -Math.cos(a) * r * 2.2), plastic(0xc9ab63, 0.9)]); }
    } else {
      L.push([part(new C(0.2, 0.2, 0.035, 24), 0.62, 0.52, 0.12), plastic(0x7a5232, 0.7)], [part(new C(0.24, 0.18, 0.15, 24, 1, true), 0.62, 0.61, 0.12), plastic(0xb98d52, 0.9, true)]); for (i = 0; i < 3; i++) { a = i * 2.09; L.push([part(new C(0.016, 0.02, 0.52, 8), 0.62 + Math.cos(a) * 0.14, 0.255, 0.12 + Math.sin(a) * 0.14), plastic(0x7a5232, 0.7)]); }
      [0xe08a2c, 0x24538a, 0xf0ead8, 0xe08a2c, 0xc9a23a, 0x24538a, 0xe08a2c].forEach(function (c, i) { a = i * 0.9; L.push([part(new B(0.2, 0.026, 0.13), 0.62 + Math.cos(a) * 0.05, 0.6 + i * 0.023, 0.12 + Math.sin(a) * 0.05, 0.06 * Math.sin(a * 3), a, 0.05 * Math.cos(a * 2)), plastic(c, 0.9)]); });
    }
    var by = new Map(); L.forEach(function (q) { var g = q[0].index ? q[0].toNonIndexed() : q[0]; if (!by.has(q[1])) by.set(q[1], []); by.get(q[1]).push(g); });
    L = []; by.forEach(function (G, m) { var n = 0, o = new THREE.BufferGeometry(); G.forEach(function (g) { n += g.attributes.position.count; }); ["position", "normal"].forEach(function (nm) { var A = new Float32Array(n * 3), at = 0; G.forEach(function (g) { A.set(g.attributes[nm].array, at); at += g.attributes[nm].array.length; }); o.setAttribute(nm, new THREE.BufferAttribute(A, 3)); }); o.userData.keep = true; L.push([o, m]); }); return (tools[k] = L);
  }
  function works(R) {
    var w = R.act === "work" && !R.trip2 && !R.played && !R.rec && !R.lie && R.job ? R.job.what : "", k = /photograph/.test(w) ? "camera" : /^sweeping/.test(w) ? "broom" : /scarves/.test(w) ? "scarves" : "", m = R._tool; if (m && (m.userData.k !== k || m.parent !== R.root)) { if (m.parent) m.parent.remove(m); R._tool = m = null; } if (!k || m || !R.root) return;
    m = R._tool = new THREE.Group(); m.name = "tool-" + k; m.userData.k = k; m.userData.noEdit = true; tool(k).forEach(function (q) { var o = new THREE.Mesh(q[0], q[1]); o.castShadow = true; o.userData.noEdit = true; m.add(o); }); m.scale.setScalar(LVS.Population.KINDS[LVS.Population.formOf(R)].h * R.height / 1.7 / R.root.scale.y); R.root.add(m);
  }

  // once a frame: the head may have been given another shape (js/09c-look.js), the hair goes with it
  function keep(R) {
    tuck(R); works(R); var L = R._hair; if (!L || L.root !== R.root) return; for (var i = 0; i < L.of.length; i++) { var q = L.of[i]; if (q.cap.geometry !== q.g) { q.g = q.cap.geometry; q.mesh.geometry = layered(q.g); } if (q.cap.visible) q.cap.visible = false; }
  }
  /* The base bodies' picture has the scalp painted on with one straight edge, which is what looked like a cap, and the children's
     a bright vest: a copy with the hairline drawn back and softened, and the vest white. One copy a picture, however many wear it */
  var skins = new Map();
  function soft(tex, mild, grey) {
    var im = tex.image, n = im && im.width, id = tex.uuid + (mild ? "m" : "") + (grey ? "g" : ""), q = skins.get(id), cv, g, D, d, x, y, i, b; if (q !== undefined) return q; if (!n || im.height !== n || typeof document === "undefined") return tex; cv = document.createElement("canvas"); cv.width = cv.height = n; g = cv.getContext("2d", { willReadFrequently: true });
    try { g.drawImage(im, 0, 0); D = g.getImageData(0, 0, n, n); } catch { skins.set(id, tex); return tex; } d = D.data;
    for (i = 0; i < d.length; i += 4) { if (d[i + 2] > d[i + 1] * 1.12 && (d[i + 2] > d[i] || d[i] > d[i + 1] * 1.6) && (i / 4) % n < n * 0.655) { b = Math.min(1, 0.8 + (d[i] + d[i + 1] + d[i + 2]) / 2600); d[i] = 236 * b; d[i + 1] = 234 * b; d[i + 2] = 226 * b; } }
    var x0 = Math.floor(n * 0.665), x1 = Math.floor(n * 0.9), W = Math.floor(n * (mild ? 0.05 : 0.034));
    for (y = Math.floor(n * 0.19); y < n * 0.85; y++) {
      var e = -1, on = false; for (x = x0; x < x1; x++) { i = (y * n + x) * 4; b = d[i] + d[i + 1] + d[i + 2]; if (b < 235) { on = true; e = x; } else if (on && x - e > 5) break; } if (e < 0) continue; var s = 0, h = 0; for (x = e + 5; x < e + 15 && x < n; x++) { i = (y * n + x) * 4; b = d[i] + d[i + 1] + d[i + 2]; if (b > h) { h = b; s = i; } } var r = d[s], c = d[s + 1], l = d[s + 2], w = mild ? W * (0.85 + 0.3 * hash(y * 0.37)) : W * (0.6 + 0.8 * hash(Math.floor(y / 3) * 1.7) * hash(y * 0.37));
      if (grey) for (x = Math.floor(n * 0.63); x <= e; x++) { i = (y * n + x) * 4; b = (d[i] + d[i + 1] + d[i + 2]) / 3; if (b < 90) { d[i] = 70 + b * 1.1; d[i + 1] = 68 + b * 1.1; d[i + 2] = 65 + b * 1.1; } }
      for (x = Math.max(x0, e - Math.floor(w)); x <= e + 10; x++) { i = (y * n + x) * 4; var t = Math.max(0, Math.min(1, (x - e + w) / w)); t = t * t * (3 - 2 * t); d[i] += (r - d[i]) * t; d[i + 1] += (c - d[i + 1]) * t; d[i + 2] += (l - d[i + 2]) * t; }
    }
    g.putImageData(D, 0, 0); q = new THREE.CanvasTexture(cv); ["flipY", "colorSpace", "encoding", "wrapS", "wrapT", "anisotropy", "minFilter", "magFilter", "channel"].forEach(function (k) { if (tex[k] !== undefined) q[k] = tex[k]; }); q.needsUpdate = true; skins.set(id, q); return q;
  }
  function hair(R, rig) {
    var L = [], K = kindOf(R), fem = R.kind === "woman" || R.kind === "girl", k = null; rig.root.traverse(function (o) { if (o.isSkinnedMesh && o.material && /^HairShell/.test(o.material.name || "") && o.geometry.attributes.uv) L.push(o); }); if (!L.length) { R._hair = null; return; } rig.root.traverse(function (o) { var m = o.isSkinnedMesh && !o.userData.isCloth && o.material; if (m && m.name === "Skin" && m.map) m.map = soft(m.map, fem, K.grey > 0.6); }); k = material(K);
    R._hair = { root: rig.root, of: L.map(function (cap) { var m = new THREE.SkinnedMesh(layered(cap.geometry), k); m.name = "hair-layers"; m.userData.noEdit = true; m.frustumCulled = false; m.castShadow = true; m.bind(cap.skeleton, cap.bindMatrix); m.position.copy(cap.position); m.quaternion.copy(cap.quaternion); m.scale.copy(cap.scale); cap.parent.add(m); cap.visible = false; if (R.meshes) R.meshes.push(m); return { cap: cap, g: cap.geometry, mesh: m }; }) };
  }

  /* ---------------- clothes ---------------- */
  var KID = [[0x2f6f9f, 0xe9e4d4], [0xa8443c, 0xf1e7d0], [0x3f7a55, 0xe8cf7a], [0xd9a441, 0x3b4256], [0x6b5a8f, 0xe6d9ea], [0xe7e3d6, 0x39506e], [0x3c4a63, 0xd98f4e], [0xc77b8f, 0xf4ece0], [0x7f9f86, 0x2f3f4c], [0x8a5a3c, 0xeedfc0], [0x5f9aa6, 0xf2efe4], [0x9c2f4a, 0xd9c08a]];
  function set(m, f) { if (m.userData.garment) f(m.userData.garment); }
  function clothes(R, rig) {
    var O = LVS.Population.OUTFITS[R.kind][R.outfit]; if (!O || O.pieces.length < 1) return; var kid = R.kind === "boy" || R.kind === "girl", c = KID[Math.floor(hash(R.seed * 7.7) * KID.length)], pr = [1, 2, 3, 4, 5, 3, 4][Math.floor(hash(R.seed * 5.9) * 7)], uni = O.name === "Police khaki", shirt = /^(Shirt & trousers|Half sleeves)$/.test(O.name);
    rig.root.traverse(function (o) {
      if (!o.userData.isCloth || !o.material || !o.material.userData.garment) return; var p = O.pieces[o.userData.piece] || {}, col = null, c2 = null; if (kid && (p.pal === "kidTee" || p.pal === "frock")) { col = c[0]; c2 = c[1]; } if (uni && p.kind === "top") { col = 0x8f7a4c; c2 = 0x7d6a42; } if (uni && p.kind === "bottom") { col = 0x7d6a42; c2 = 0x3a2212; }
      if (col === null && !(p.kind === "top" && (p.print === 1 || shirt))) return; o.material = LVS.Wardrobe.tintGarment(o.material, col, c2);
      set(o.material, function (u) { if (p.kind === "top") u.uPrint.value = uni ? 11 : shirt ? 10 : p.print === 1 ? pr : u.uPrint.value; else if (uni && p.kind === "bottom") u.uPrint.value = 12; });
    });
  }
  // the skin of the bodies that come with their own (naina …) is painted cool, violet in a shade: warmer here
  function warm(R, rig) {
    var K = LVS.Population.KINDS[LVS.Population.formOf(R)]; if (!K || !K.ownBody) return;
    rig.root.traverse(function (o) { var m = o.isMesh && o.material; if (m && /^Skin/.test(m.name || "") && !m.userData.warm) { m.userData.warm = true; m.color.multiply(new THREE.Color().setRGB(1.06, 0.93, 0.8)); } });
  }
  function wear(R, rig) { hair(R, rig); warm(R, rig); clothes(R, rig); }

  /* ---------------- under a blanket ---------------- */
  // whoever sleeps has one drawn up to the chest; it hangs on their body (its y runs from the feet to the head, its z up), so it comes and goes with them
  var cover = null, BLANKET = [0x7a2f38, 0x2f4a6b, 0x40624a, 0xb08a4a, 0x5b3f63, 0x8c8a80];
  function blanket() {
    if (cover) return cover; var nu = 18, nv = 26, P = [], N = [], I = [], i, j; for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      var u = i / nu * 2 - 1, v = j / nv, a = Math.abs(u), body = Math.pow(Math.max(0, 1 - a * a * 1.35), 0.6), y = 0.03 + body * (0.115 + 0.035 * Math.sin(v * 3.1) + (v < 0.16 ? 0.075 * (1 - v / 0.16) : 0)) + 0.006 * Math.sin(v * 34 + u * 5) + 0.008 * Math.sin(u * 11 + v * 9); if (a > 0.9) y -= (a - 0.9) * 0.5; if (j === nv) y -= 0.02; if (j === 0) y = Math.min(y, 0.12);
      P.push(u * 0.27 * (1 + 0.05 * Math.sin(v * 13)), v * 0.8 - 0.075, y); var s = v > 0.93 || v > 0.86 && v < 0.89 ? 1.9 : v < 0.05 ? 0.6 : 1; N.push(s, s, s); }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    cover = new THREE.BufferGeometry(); cover.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); cover.setAttribute("color", new THREE.Float32BufferAttribute(N, 3)); cover.setIndex(I); cover.computeVertexNormals(); cover.userData.keep = true; return cover;
  }
  function tuck(R) {
    var on = R.pose === "sleep" && !!R.lie && R.state === "stay" && R.act === "sleep" && !R.played, m = R._cover; if (m && (!on || !R.root || m.parent !== R.root)) { if (m.parent) m.parent.remove(m); R._cover = null; m = null; } if (!on || !R.root) return; if (m) { lies(R, m); return; }
    var c = Math.floor(hash(R.seed * 8.3) * BLANKET.length), k = "b" + c; if (!mats[k]) { mats[k] = new THREE.MeshStandardMaterial({ color: new THREE.Color(BLANKET[c]).convertSRGBToLinear(), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }); mats[k].userData.keep = true; }
    m = R._cover = new THREE.Mesh(blanket(), mats[k]); m.name = "blanket"; m.userData.noEdit = true; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; R.root.add(m); lies(R, m);
  }
  // (some bodies lie down by turning over whole, others move only their bones: it is laid out from where the bed is)
  var A4, B4; function lies(R, m) { if (!A4) { A4 = new THREE.Matrix4(); B4 = new THREE.Matrix4(); } var h = LVS.Population.KINDS[LVS.Population.formOf(R)].h * R.height, c = Math.cos(R.yaw), s = Math.sin(R.yaw), own = LVS.Population.KINDS[LVS.Population.formOf(R)].ownBody ? 1.45 : 1; R.root.updateMatrix(); A4.copy(R.root.matrix).invert(); B4.set(c * h, -s * h, 0, R.x, 0, 0, h * own, R.floorY + R.lie, -s * h, -c * h, 0, R.z, 0, 0, 0, 1); m.matrix.multiplyMatrices(A4, B4); }
  return { wear: wear, keep: keep, _mats: mats };
})();
