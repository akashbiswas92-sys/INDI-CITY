/* =========================================================================
   🔧 LVS.Garage — where a beaten-up vehicle is put right
   Two of the kind that stand by every Indian road: a motor garage under a
   corrugated iron roof on pipe posts, open to the street, beside City
   Hospital on the avenue; and a puncture-wala's stall further up. Brick and
   tin, a hand-painted board, tyres stacked and hung out as a sign, a tool
   board, bench and vice, a compressor, oil in the concrete.
   Drive in (or stand by your vehicle there) and ✋ USE: the mechanic comes
   over and beats the dents out one by one (js/04j-dents.js). The mechanics
   are residents with a job here (js/06d-population.js).
   Scans: assets/city/props/garage.glb (Poly Haven, CC0; tools/fetch-garage.mjs).
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Garage = (function () {
  // local: +z out to the road, x along it. rot in quarter turns, as in js/03b-city.js (1: the road is towards +x)
  function site(o) { var a = o.rot * Math.PI / 2; o.c = Math.round(Math.cos(a)); o.s = Math.round(Math.sin(a)); return o; }
  function W(G, x, z) { return { x: G.x + x * G.c + z * G.s, z: G.z - x * G.s + z * G.c }; }
  var LIST = [
    site({ id: "sai", name: "Sai Motor Garage", x: -54, z: 63.4, rot: 1, big: true, bay: [-1.9, 0.5], half: [2.1, 4.4], work: [1.9, -3.3, Math.PI], door: [0.6, 8.6], back: [3.2, -4.6] }),
    site({ id: "puncture", name: "Raju Puncture & Denting", x: -47.1, z: 110.6, rot: 1, big: false, bay: [0, 5.9], half: [4.2, 3.4], work: [1.2, 0.3, Math.PI], door: [0, 2.2], back: [-2.6, 0.2] })
  ];
  var st = null, ROOT = null, M = {}, jobs = [], built = false, props = null, sfx = null;
  // what js/06d-population.js needs to send someone to work here: a place with a way in
  function posts() {
    return LIST.map(function (G) {
      var d = W(G, G.door[0], G.door[1]), i = W(G, G.work[0], G.work[1] + 1.2), b = { ox: G.x, oz: G.z, c: G.c, s: G.s, rot: G.rot, kind: "garage", door: d, inside: i };
      return { place: { id: "garage-" + G.id, label: G.name, kind: "garage", x: d.x, z: d.z, building: b }, sd: { spot: G.work, pose: "cook", pref: "man" } };
    });
  }

  /* ---------------- building it ---------------- */
  function Bin() { this.p = []; this.n = []; this.u = []; this.c = []; }
  Bin.prototype.add = function (g, m, col, us) { var h = g.index ? g.toNonIndexed() : g; h.applyMatrix4(m); var P = h.attributes.position, N = h.attributes.normal, U = h.attributes.uv, c = new THREE.Color(col === undefined ? 0xffffff : col), i; for (i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.u.push(U ? U.getX(i) * (us ? us[0] : 1) : 0, U ? U.getY(i) * (us ? us[1] : 1) : 0); this.c.push(c.r, c.g, c.b); } };
  Bin.prototype.mesh = function (mat) { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); var m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.noEdit = true; return m; };
  function mat4(x, y, z, rx, ry, rz) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1)); }
  function box(B, x0, x1, y0, y1, z0, z1, col, us) { B.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat4((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), col, us); }
  function pipe(B, a, b, r, col) { var A = new THREE.Vector3().fromArray(a), C = new THREE.Vector3().fromArray(b), d = C.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 9), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); B.add(g, new THREE.Matrix4().compose(A.add(C).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), col); }
  // a sheet of corrugated iron w wide, l long, its waves really there
  function sheet(B, w, l, m, col, bent) { var n = Math.round(w / 0.019), g = new THREE.PlaneGeometry(w, l, n, 3), P = g.attributes.position, i; for (i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) / 0.076 * Math.PI * 2) * 0.009 + (bent ? Math.sin(P.getY(i) * 1.7 + P.getX(i)) * 0.02 : 0)); g.computeVertexNormals(); B.add(g, m, col, [w / 1.9, l / 1.9]); }
  function board(w, h, draw, px) { var c = document.createElement("canvas"); c.width = px || 1024; c.height = Math.round(c.width * h / w); draw(c.getContext("2d"), c.width, c.height); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide })); m.userData.noEdit = true; m.castShadow = true; return m; }
  // painted by hand: a drop shadow, a brush's uneven edge, weather
  function letters(g, s, x, y, px, col, sh, font) { g.font = (font || "900") + " " + px + "px 'Noto Sans Devanagari','Nirmala UI',Arial,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; if (sh) { g.fillStyle = sh; g.fillText(s, x + px * 0.055, y + px * 0.06); } g.fillStyle = col; g.fillText(s, x, y); g.strokeStyle = col; g.lineWidth = px * 0.018; g.strokeText(s, x, y); }
  function weather(g, w, h, n) { var i; for (i = 0; i < n; i++) { var x = Math.random() * w, q = g.createLinearGradient(0, 0, 0, h * (0.4 + Math.random() * 0.6)); q.addColorStop(0, "rgba(74,44,22,0.32)"); q.addColorStop(1, "rgba(74,44,22,0)"); g.fillStyle = q; g.fillRect(x, 0, 1 + Math.random() * 5, h); } for (i = 0; i < n * 9; i++) { g.fillStyle = "rgba(" + (Math.random() < 0.5 ? "90,60,40" : "210,200,180") + "," + Math.random() * 0.25 + ")"; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 4); } }
  function signBig(g, w, h) { g.fillStyle = "#e9b821"; g.fillRect(0, 0, w, h); g.fillStyle = "#a8161c"; g.fillRect(0, h * 0.72, w, h * 0.28); g.strokeStyle = "#17408f"; g.lineWidth = h * 0.05; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); letters(g, "साई मोटर गॅरेज", w * 0.5, h * 0.24, h * 0.27, "#a8161c", "#f7e9b0"); letters(g, "SAI MOTOR GARAGE", w * 0.5, h * 0.55, h * 0.24, "#17408f", "#f7e9b0"); letters(g, "DENTING · PAINTING · TINKERING · ALL CAR, BIKE & AUTO WORKS", w * 0.5, h * 0.845, h * 0.105, "#fff6d8"); weather(g, w, h, 34); }
  function signSmall(g, w, h) { g.fillStyle = "#1c5a9c"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4efe0"; g.fillRect(0, h * 0.66, w, h * 0.34); letters(g, "राजू पंक्चर", w * 0.5, h * 0.33, h * 0.38, "#ffe04a", "#0c2c52"); letters(g, "PUNCTURE · DENTING · HAWA", w * 0.5, h * 0.84, h * 0.17, "#a8161c"); weather(g, w, h, 26); }
  function signPainted(g, w, h) { g.fillStyle = "#f1ead6"; g.fillRect(0, 0, w, h); letters(g, "HORN OK", w / 2, h * 0.2, h * 0.17, "#a8161c"); letters(g, "डेंटिंग", w / 2, h * 0.45, h * 0.2, "#17408f"); letters(g, "पेंटिंग", w / 2, h * 0.68, h * 0.2, "#17408f"); letters(g, "कामगार हवा · कॅश फक्त", w / 2, h * 0.89, h * 0.085, "#222"); weather(g, w, h, 16); }
  function tools(g, w, h) {      // the pegboard: spanners in order of size, screwdrivers, pliers, hammers, each with its painted outline
    g.fillStyle = "#4b6a52"; g.fillRect(0, 0, w, h); var i; for (i = 0; i < 260; i++) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect((i % 26 + 0.5) * w / 26, ((i / 26 | 0) + 0.5) * h / 10, 2.5, 2.5); }
    function sp(x, y, l) { g.save(); g.translate(x, y); g.fillStyle = "#b9bcc0"; g.fillRect(-l * 0.045, 0, l * 0.09, l); g.beginPath(); g.arc(0, l, l * 0.115, 0, 7); g.arc(0, 0, l * 0.125, 0, 7); g.fill(); g.fillStyle = "#4b6a52"; g.beginPath(); g.arc(0, l, l * 0.06, 0, 7); g.fill(); g.fillRect(-l * 0.055, -l * 0.16, l * 0.11, l * 0.16); g.strokeStyle = "rgba(255,255,255,0.4)"; g.beginPath(); g.moveTo(-l * 0.03, l * 0.1); g.lineTo(-l * 0.03, l * 0.9); g.stroke(); g.restore(); }
    for (i = 0; i < 12; i++) sp(w * (0.05 + i * 0.044), h * 0.1, h * (0.36 - i * 0.018)); for (i = 0; i < 8; i++) { var x = w * (0.62 + i * 0.045); g.fillStyle = ["#c9241c", "#e2b01c", "#1d5fb0"][i % 3]; g.fillRect(x, h * 0.1, w * 0.017, h * 0.13); g.fillStyle = "#c4c7ca"; g.fillRect(x + w * 0.0065, h * 0.23, w * 0.004, h * (0.2 - i * 0.012)); }
    for (i = 0; i < 4; i++) { var y = w * (0.07 + i * 0.13); g.fillStyle = "#8a5a2c"; g.fillRect(y, h * 0.6, w * 0.013, h * 0.32); g.fillStyle = "#8d9094"; g.fillRect(y - w * 0.03, h * 0.57, w * 0.073, h * 0.075); } for (i = 0; i < 4; i++) { var q = w * (0.63 + i * 0.09); g.strokeStyle = i % 2 ? "#c9241c" : "#1d1d1f"; g.lineWidth = h * 0.028; g.beginPath(); g.moveTo(q, h * 0.62); g.quadraticCurveTo(q - w * 0.018, h * 0.78, q - w * 0.012, h * 0.92); g.moveTo(q, h * 0.62); g.quadraticCurveTo(q + w * 0.018, h * 0.78, q + w * 0.012, h * 0.92); g.stroke(); g.fillStyle = "#a9adb1"; g.fillRect(q - w * 0.008, h * 0.55, w * 0.016, h * 0.09); }
    weather(g, w, h, 12);
  }
  // what years of work leave on a concrete floor: a few old stains where engines have stood, soaked in and uneven at the edge, drips, faint tyre marks
  function oil(metres) {
    return function (g, w, h) {
      var m = w / metres, r = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(4711), big = metres > 6, i, k;
      function blot(x, y, R, a) { for (var k = 0; k < 26; k++) { var t = r() * 6.283, d = Math.sqrt(r()) * R * 0.75, b = R * (0.14 + r() * 0.34), X = x + Math.cos(t) * d, Y = y + Math.sin(t) * d * 0.8, q = g.createRadialGradient(X, Y, 0, X, Y, b); q.addColorStop(0, "rgba(22,18,14," + a * (0.5 + r() * 0.5) + ")"); q.addColorStop(0.6, "rgba(26,21,17," + a * 0.45 + ")"); q.addColorStop(1, "rgba(26,21,17,0)"); g.fillStyle = q; g.beginPath(); g.ellipse(X, Y, b, b * (0.55 + r() * 0.45), r() * 3, 0, 7); g.fill(); } }
      function drips(x, y, R, n) { for (var k = 0; k < n; k++) { var t = r() * 6.283, d = r() * R; g.fillStyle = "rgba(20,16,13," + (0.12 + r() * 0.26) + ")"; g.beginPath(); g.ellipse(x + Math.cos(t) * d, y + Math.sin(t) * d, m * (0.004 + r() * r() * 0.022), m * (0.004 + r() * r() * 0.016), t, 0, 7); g.fill(); } }
      if (big) [-0.74, 0.74].forEach(function (s) { for (k = 0; k < 5; k++) { g.strokeStyle = "rgba(18,16,15," + (0.035 + r() * 0.04) + ")"; g.lineWidth = m * (0.1 + r() * 0.07); g.beginPath(); var x = w / 2 + (-1.9 + s + (r() - 0.5) * 0.14) * m; g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 0.12 * m, h * 0.6, x + (r() - 0.5) * 0.1 * m, h * (0.16 + r() * 0.2)); g.stroke(); } });      // (in the bay, where they drive in)
      (big ? [[-1.85, 1.6, 0.34, 0.2], [-2.05, 0.2, 0.2, 0.15], [-1.5, -1.5, 0.26, 0.12], [2.3, -3.2, 0.24, 0.17], [3.1, 0.9, 0.2, 0.16], [0.5, 2.2, 0.13, 0.1]] : [[-1.2, -0.3, 0.2, 0.16], [0.4, 0.4, 0.13, 0.12]]).forEach(function (q) { var x = w / 2 + q[0] * m, y = h / 2 + q[1] * m; blot(x, y, q[2] * m, q[3]); drips(x, y, q[2] * m * 2.6, 34); });
      for (i = 0; i < (big ? 90 : 30); i++) { var a = 0.02 + r() * 0.04, R = m * (0.05 + r() * 0.35), x = r() * w, y = r() * h, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, "rgba(40,33,26," + a + ")"); q.addColorStop(1, "rgba(40,33,26,0)"); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }      // (dirt trodden in)
    };
  }
  function mats() {
    if (M.iron) return; var T = new THREE.TextureLoader(), base = (LVS.assetBase ? LVS.assetBase() : "") + "assets/city/"; function tx(f, srgb) { var t = T.load(base + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
    M.iron = new THREE.MeshStandardMaterial({ map: tx("iron_diff.jpg", true), vertexColors: true, roughness: 0.62, metalness: 0.35, side: THREE.DoubleSide });
    // rust: it starts at the nail holes and the cut ends and runs down the furrows
    M.iron.onBeforeCompile = function (s) {
      s.vertexShader = "varying vec3 vRp;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRp = position;");
      s.fragmentShader = ("varying vec3 vRp; float rh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), f.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + 1.0), f.x), f.y); }\n" + s.fragmentShader)
        .replace("#include <color_fragment>", "#include <color_fragment>\n vec2 rp = vec2(vRp.x + vRp.z, abs(vRp.y) > 2.9 ? vRp.z : vRp.y); float rr = rn(rp * vec2(1.3, 0.8) + 7.0) * 0.5 + rn(rp * vec2(26.0, 2.2)) * 0.3 + rn(rp * vec2(60.0, 40.0)) * 0.2; rr = smoothstep(0.5, 0.68, rr); diffuseColor.rgb = mix(diffuseColor.rgb * 0.8, mix(vec3(0.13, 0.045, 0.016), vec3(0.25, 0.1, 0.035), rn(rp * 31.0)), rr * 0.85);")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, rr);").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor *= 1.0 - rr;");
    };
    M.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }); if (LVS.Surface) LVS.Surface.dress(M.metal, "metal"); M.metal.color.setScalar(0.62);
    M.plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); if (LVS.Surface) LVS.Surface.dress(M.plain, "concrete"); M.plain.color.setScalar(0.4);
    M.tarp = new THREE.MeshStandardMaterial({ color: 0x1f5fae, roughness: 0.6, side: THREE.DoubleSide });
    M.glow = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0xe8f2ff, emissiveIntensity: 0.9 });
  }
  function solid(G, x0, x1, z0, z1, h) { var a = W(G, x0, z0), b = W(G, x1, z1); LVS.Physics.addRect(Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z), "building", h || 0); }
  function prop(G, name, x, y, z, ry, s, rx, rz) {
    var p = props && props[name]; if (!p) return null; var h = new THREE.Group(), c = p.clone(true), k = s || 1; if (!p.userData.c) { var bb = new THREE.Box3().setFromObject(p), v = bb.getCenter(new THREE.Vector3()); p.userData.c = [v.x, name === "old_tyre" ? v.y : bb.min.y, v.z]; } var o = p.userData.c; c.position.set(-o[0], -o[1], -o[2]);
    h.add(c); h.scale.setScalar(k); h.rotation.set(rx || 0, ry || 0, rz || 0, "YXZ"); h.position.set(x, y, z); h.traverse(function (q) { q.userData.noEdit = true; if (q.isMesh) q.castShadow = q.receiveShadow = true; }); G.g.add(h); return h;
  }
  function pile(G, x, z, n) { for (var i = 0; i < n; i++) prop(G, "old_tyre", x + (Math.sin(i * 7.3) * 0.03), 0.085 + i * 0.165, z + Math.cos(i * 5.1) * 0.03, i * 1.9, 1, Math.PI / 2); solid(G, x - 0.27, x + 0.27, z - 0.27, z + 0.27, n * 0.165); }
  function big(G) {
    var I = new Bin(), N = new Bin(), C = new Bin(), k, rs = [0xffffff, 0xd8c3ae, 0xc9a58c, 0xf0ede6, 0xb98d72];
    box(C, -4.35, 4.35, -0.12, 0.035, -4.9, 4.7, 0x57524b);                                                                    // the slab, stained
    var o = board(8.6, 9.5, oil(8.6), 1024); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.042, -0.1); o.material.transparent = true; o.material.depthWrite = false; o.material.polygonOffset = true; o.material.polygonOffsetFactor = -2; o.castShadow = false; o.receiveShadow = true; G.g.add(o);
    for (k = 0; k < 9; k++) for (var j = 0; j < 38; j++) box(C, -4.35 + j * 0.23 - (k % 2) * 0.1, -4.35 + j * 0.23 + 0.215 - (k % 2) * 0.1, 0.035 + k * 0.1, 0.125 + k * 0.1, -5.0, -4.85, [0x8e4a34, 0x7c3f2d, 0x9a5740][(j * 7 + k * 3) % 3]);        // a low brick wall behind, sheets above it
    box(C, -4.4, 4.4, 0.03, 0.95, -4.98, -4.88, 0x9d958a);
    for (k = 0; k < 9; k++) sheet(I, 1.02, 2.35, mat4(-3.96 + k * 0.99, 2.1, -4.86 - (k % 2) * 0.012, 0, 0, 0), rs[k * 3 % 5]);
    for (k = 0; k < 7; k++) { sheet(I, 1.02, 2.7, mat4(-4.36 - (k % 2) * 0.012, 1.45 + (k % 3) * 0.05, -4.35 + k * 0.99, 0, Math.PI / 2, 0), rs[(k * 2 + 1) % 5]); if (k < 4) sheet(I, 1.02, 2.7, mat4(4.36 + (k % 2) * 0.012, 1.45, -4.35 + k * 0.99, 0, Math.PI / 2, 0), rs[(k * 3 + 2) % 5]); }
    for (k = 0; k < 9; k++) for (j = 0; j < 4; j++) sheet(I, 1.06, 2.75, new THREE.Matrix4().multiplyMatrices(mat4(-4.0 + k * 1.0, 3.42 - 0.0 + (k % 2) * 0.012 + j * 0.012 - (j - 1.5) * -0.17, -3.75 + j * 2.5, 0.07 * 0, 0, 0), mat4(0, 0, 0, -Math.PI / 2 - 0.068, 0, (k * 5 % 3 - 1) * 0.004)), rs[(k * 2 + j * 3) % 5], true);        // the roof, falling to the back
    [[-4.3, 4.45], [4.3, 4.45], [0.85, 4.45], [-4.3, -4.8], [4.3, -4.8], [0.85, -4.8]].forEach(function (p) { pipe(N, [p[0], 0, p[1]], [p[0], p[1] > 0 ? 3.62 : 3.0, p[1]], 0.045, 0x3f5d74); });
    [-4.8, -1.7, 1.4, 4.45].forEach(function (z) { var y = 3.36 + z * 0.068 - 0.05; pipe(N, [-4.6, y, z], [4.6, y, z], 0.035, 0x5a4636); }); [-4.3, 0.85, 4.3].forEach(function (x) { pipe(N, [x, 3.0, -4.85], [x, 3.62, 4.45], 0.035, 0x5a4636); });
    // bench along the side wall, a shelf of tins over it, the tool board
    box(N, 1.1, 3.9, 0.86, 0.92, -4.75, -4.1, 0x5b5148); [[1.2, -4.65], [3.8, -4.65], [1.2, -4.2], [3.8, -4.2]].forEach(function (p) { box(N, p[0] - 0.03, p[0] + 0.03, 0.03, 0.86, p[1] - 0.03, p[1] + 0.03, 0x37434c); }); box(N, 1.15, 3.85, 0.3, 0.33, -4.7, -4.15, 0x5b5148); solid(G, 1.1, 3.9, -4.85, -4.1, 0.92);
    var tb = board(2.4, 1.05, tools); tb.position.set(2.5, 1.72, -4.79); G.g.add(tb);
    // a bonnet and a door leaning, waiting for paint
    [[-2.9, 0x6d1512, 0.05], [-1.55, 0x8b8f92, -0.06]].forEach(function (q) {
      var bn = new THREE.PlaneGeometry(1, 1, 16, 14), P = bn.attributes.position, i; for (i = 0; i < P.count; i++) { var u = P.getX(i) * 2, v = P.getY(i) * 2, w = 0.66 - 0.09 * (v + 1) - (v > 0.6 ? (v - 0.6) * (v - 0.6) * 0.5 : 0), e = 1 - Math.pow(Math.abs(u), 4); P.setXYZ(i, u * w, v * 0.52 + (1 - e) * (v > 0 ? -0.05 : 0.03), 0.1 * e - 0.05 * v * v + 0.018 * Math.exp(-Math.pow((Math.abs(u) - 0.55 + v * 0.12) * 14, 2))); }
      bn.computeVertexNormals(); N.add(bn, mat4(q[0], 0.55, -4.45, -0.27, 0.0, Math.PI + q[2]), q[1]);
    });
    
    var s = board(4.6, 1.15, signBig, 1024); s.position.set(-1.7, 4.25, 5.2); G.g.add(s); box(N, -4.02, 0.62, 3.65, 3.69, 5.13, 5.18, 0x3b3b3d); [[-3.7, 1], [0.3, 1]].forEach(function (p) { pipe(N, [p[0], 3.58, 5.14], [p[0], 4.8, 5.14], 0.022, 0x3b3b3d); pipe(N, [p[0], 4.6, 5.14], [p[0], 3.55, 3.9], 0.016, 0x3b3b3d); pipe(N, [p[0], 3.62, 4.45], [p[0], 3.62, 5.14], 0.02, 0x3b3b3d); });
    var s2 = board(0.95, 1.3, signPainted, 512); s2.position.set(-4.45, 1.75, 1.0); s2.rotation.y = -Math.PI / 2; G.g.add(s2);
    var tl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 8), M.glow); tl.rotation.z = Math.PI / 2; tl.position.set(-1.8, 3.12, -0.6); tl.userData.noEdit = true; G.g.add(tl); box(N, -2.4, -1.2, 3.14, 3.19, -0.64, -0.56, 0xe8e8e4); pipe(N, [-2.2, 3.19, -0.6], [-2.2, 3.36, -0.6], 0.005, 0x222222); pipe(N, [-1.4, 3.19, -0.6], [-1.4, 3.36, -0.6], 0.005, 0x222222);
    G.lamp = new THREE.PointLight(0xe8f0ff, 0, 11, 1.8); G.lamp.position.set(-1.6, 2.9, 0.2); G.g.add(G.lamp);
    [[I, M.iron], [N, M.metal], [C, M.plain]].forEach(function (q) { G.g.add(q[0].mesh(q[1])); });
    solid(G, -4.4, 4.4, -5.0, -4.8, 3); solid(G, -4.42, -4.3, -4.9, 2.1, 3); solid(G, 4.3, 4.42, -4.9, -0.9, 3); [[-4.3, 4.45], [4.3, 4.45], [0.85, 4.45]].forEach(function (p) { solid(G, p[0] - 0.06, p[0] + 0.06, p[1] - 0.06, p[1] + 0.06, 3); });
    LVS.Physics.addFloor(Math.min(W(G, -4.35, 0).x, W(G, 0, -4.9).x), Math.max(W(G, 4.35, 0).x, W(G, 0, 4.7).x), G.z - 4.35, G.z + 4.35, 0.185);
    furnish(G, function () {
      pile(G, 3.85, 3.7, 5); pile(G, 3.2, 3.95, 3); pile(G, 3.9, 3.0, 4); prop(G, "old_tyre", 2.5, 0.29, 4.0, 0.5, 1, -0.2); 
      [[-4.3, 2.5], [4.36, 2.35], [0.85, 2.6]].forEach(function (p, i) { prop(G, "old_tyre", p[0], p[1], 4.57, 0.05 * i, 0.95); });
      prop(G, "old_military_compressor", 3.55, 0.035, 0.6, Math.PI / 2, 0.8); solid(G, 2.85, 4.25, 0.1, 1.1, 1);
      prop(G, "metal_tool_chest", 1.75, 0.92, -4.42, 0.1, 1); prop(G, "bench_vice_01", 3.45, 0.92, -4.3, 0.3, 1.1); prop(G, "metal_toolbox", 2.6, 0.92, -4.45, -0.3); prop(G, "oil_tin", 3.0, 0.92, -4.6, 0.6); prop(G, "oil_tin", 3.15, 0.92, -4.55, 2); prop(G, "combination_wrench", 2.3, 0.925, -4.25, 1); prop(G, "metal_jerrycan", 1.5, 0.33, -4.45, 0.2); prop(G, "plastic_jerrycan", 2.1, 0.33, -4.45, 1.2); prop(G, "oil_tin", 3.2, 0.33, -4.4, 0); prop(G, "oil_tin", 3.4, 0.33, -4.5, 1);
      prop(G, "Barrel_01", 3.95, 0.035, -3.5, 0.4); prop(G, "Barrel_01", 3.95, 0.035, -2.8, 2.1); solid(G, 3.65, 4.25, -3.8, -2.5, 0.9); prop(G, "metal_stool_01", 2.7, 0.035, -2.9, 0.4, 0.62); prop(G, "metal_toolbox", 0.95, 0.09, 1.9, 0.8); prop(G, "combination_wrench", 0.75, 0.045, 1.4, 0.4); prop(G, "plastic_jerrycan", -4.0, 0.035, -4.2, 0.5); prop(G, "tire_pump", 2.4, 0.035, 3.2, 0.6);
    });
  }
  function small(G) {      // the puncture-wala: a lean-to of tin and a blue tarpaulin, a compressor and a tub of water
    var I = new Bin(), N = new Bin(), C = new Bin(), k; box(C, -2.6, 2.6, -0.1, 0.03, -1.1, 1.1, 0x57524b);
    var o = board(5, 2.1, oil(5), 1024); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.036, 0); o.material.transparent = true; o.material.depthWrite = false; o.material.polygonOffset = true; o.material.polygonOffsetFactor = -2; o.castShadow = false; G.g.add(o);
    for (k = 0; k < 5; k++) { sheet(I, 1.06, 2.1, mat4(-2.08 + k * 1.04, 1.08, -1.08 - (k % 2) * 0.012), [0xffffff, 0xc9a58c, 0xd8c3ae, 0xb98d72, 0xf0ede6][k]); sheet(I, 1.06, 2.3, new THREE.Matrix4().multiplyMatrices(mat4(-2.08 + k * 1.04, 2.28 + (k % 2) * 0.012, 0), mat4(0, 0, 0, -Math.PI / 2 - 0.13, 0, 0)), [0xb98d72, 0xf0ede6, 0xffffff, 0xd8c3ae, 0xc9a58c][k], true); }
    [[-2.5, -1], [2.5, -1], [-2.5, 1], [2.5, 1]].forEach(function (p) { pipe(N, [p[0], 0, p[1]], [p[0], 2.24 + p[1] * 0.13, p[1]], 0.035, 0x6b5a45); if (p[1] > 0) solid(G, p[0] - 0.05, p[0] + 0.05, 0.95, 1.05, 2); }); pipe(N, [-2.55, 2.36, 1], [2.55, 2.36, 1], 0.028, 0x6b5a45); pipe(N, [-2.55, 2.1, -1], [2.55, 2.1, -1], 0.028, 0x6b5a45);
    var tg = new THREE.PlaneGeometry(1.9, 1.5, 12, 10), P = tg.attributes.position; for (k = 0; k < P.count; k++) P.setZ(k, 0.03 + Math.sin(P.getX(k) * 5 + P.getY(k)) * 0.018 + Math.cos(P.getY(k) * 6) * 0.012); tg.computeVertexNormals(); var tp = new THREE.Mesh(tg, M.tarp); tp.rotation.x = -Math.PI / 2 - 0.13; tp.position.set(1.4, 2.32, 0.2); tp.castShadow = true; tp.userData.noEdit = true; G.g.add(tp);
    var s = board(2.9, 0.72, signSmall, 768); s.position.set(-0.7, 2.76, 1.04); G.g.add(s); pipe(N, [-2, 2.36, 1.02], [-2, 3.1, 1.02], 0.018, 0x3b3b3d); pipe(N, [0.6, 2.36, 1.02], [0.6, 3.1, 1.02], 0.018, 0x3b3b3d);
    var tub = new THREE.CylinderGeometry(0.36, 0.3, 0.26, 22, 1, true); N.add(tub, mat4(-1.0, 0.16, 0.55), 0x9aa3a8); M.tub = M.tub || new THREE.MeshStandardMaterial({ color: 0x2c3a3a, roughness: 0.08, metalness: 0.1 }); var wt = new THREE.Mesh(new THREE.CircleGeometry(0.34, 22), M.tub); wt.rotation.x = -Math.PI / 2; wt.position.set(-1, 0.24, 0.55); wt.userData.noEdit = true; G.g.add(wt);
    [[I, M.iron], [N, M.metal], [C, M.plain]].forEach(function (q) { G.g.add(q[0].mesh(q[1])); }); solid(G, -2.6, 2.6, -1.12, -1.02, 2);
    furnish(G, function () { pile(G, 2.2, 0.6, 5); pile(G, 2.15, -0.1, 3); prop(G, "old_tyre", -2.5, 1.75, 1.1, 0, 1); prop(G, "old_tyre", 2.5, 1.8, 1.1, 0, 1); prop(G, "old_tyre", 0.55, 0.12, 0.7, 0.2, 1, Math.PI / 2); prop(G, "old_military_compressor", -1.75, 0.03, -0.5, Math.PI / 2, 0.62); solid(G, -2.3, -1.2, -0.95, -0.1, 0.8); prop(G, "tire_pump", -0.35, 0.03, 0.75, 1); prop(G, "metal_stool_01", 0.2, 0.03, 0.1, 0, 0.45); prop(G, "metal_toolbox", 1.3, 0.09, 0.8, 0.4); prop(G, "metal_jerrycan", 0.9, 0.03, -0.75, 0.3); prop(G, "oil_tin", 1.3, 0.03, -0.8, 0); });
  }
  var wait = [];
  function furnish(G, f) { wait.push(f); }
  function load() {
    return LVS.ensureGLTFLoader().then(function () { return new Promise(function (ok, no) { new THREE.GLTFLoader().load((LVS.assetBase ? LVS.assetBase() : "") + "assets/city/props/garage.glb", ok, null, no); }); }).then(function (g) { props = {}; g.scene.updateMatrixWorld(true); g.scene.children.slice().forEach(function (o) { props[o.name] = o; o.traverse(function (q) { if (q.isMesh && LVS.Surface && LVS.Surface.of) q.userData.noEdit = true; }); }); return props; });
  }
  var loadP = null;
  function propsReady() { return loadP || (loadP = load().catch(function (e) { if (window.console) console.warn("Garage:", e && e.message); return {}; })); }
  function init(state) {
    if (built || !state.scene || !LVS.City || !LVS.City.places || !LVS.City.places().length) return; built = true; st = state; mats(); ROOT = new THREE.Group(); ROOT.name = "garages"; ROOT.userData.noEdit = true; st.scene.add(ROOT);
    LIST.forEach(function (G) { G.g = new THREE.Group(); G.g.name = "garage-" + G.id; G.g.userData.noEdit = true; G.g.position.set(G.x, 0.15, G.z); G.g.rotation.y = G.rot * Math.PI / 2; ROOT.add(G.g); (G.big ? big : small)(G); });
    propsReady().then(function () { wait.forEach(function (f) { f(); }); wait = []; });
    if (LVS.Civic && LVS.Civic.provide) LVS.Civic.provide(offer);
  }

  /* ---------------- the repair ---------------- */
  function clang(v) {
    try { sfx = sfx || new (window.AudioContext || window.webkitAudioContext)(); if (sfx.state === "suspended") sfx.resume(); var t = sfx.currentTime; [[1870, 0.16, 1], [2790, 0.1, 0.6], [4310, 0.06, 0.4], [310, 0.05, 1.2]].forEach(function (q) { var o = sfx.createOscillator(), g = sfx.createGain(); o.type = "triangle"; o.frequency.value = q[0] * (0.96 + Math.random() * 0.08); g.gain.setValueAtTime(v * q[2], t); g.gain.exponentialRampToValueAtTime(0.0001, t + q[1]); o.connect(g); g.connect(sfx.destination); o.start(t); o.stop(t + q[1]); }); } catch (e) {}
  }
  function at(G, x, z) { var dx = x - G.x, dz = z - G.z, lx = dx * G.c - dz * G.s, lz = dx * G.s + dz * G.c; return Math.abs(lx - G.bay[0]) < G.half[0] && Math.abs(lz - G.bay[1]) < G.half[1]; }
  function carHere(p) {
    for (var i = 0; i < LIST.length; i++) { var G = LIST[i]; if (Math.hypot(p.x - G.x, p.z - G.z) > 14) continue;
      if (p.inVehicle) { var m = p.inVehicle.mesh.position; if (at(G, m.x, m.z)) return { G: G, c: p.inVehicle, d: 0 }; continue; }
      var best = null; st.cars.forEach(function (c) { if (c.passing || !c.dents || !c.dents.length || c.traffic && c.traffic.driver) return; var q = c.mesh.position, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 2.6 + LVS.Vehicles.footprint(c).hz && at(G, q.x, q.z) && (!best || d < best.d)) best = { G: G, c: c, d: Math.min(d, 1.2) }; }); if (best) return best;
    } return null;
  }
  function busy(G) { return jobs.some(function (j) { return j.G === G; }); }
  function offer(p) {
    if (!st || st.away) return null; var h = carHere(p); if (!h || busy(h.G) || Math.abs(h.c.speed || 0) > 1) return null; var fee = LVS.Dents.worth(h.c); if (!fee) return null;
    return { d: h.d, label: "🔧 REPAIR ₹" + fee, act: function () { start(h.G, h.c, fee); } };
  }
  function mechanic(G) { var k = LIST.indexOf(G), P = LVS.Population; if (!P || !P.ready || !P.ready()) return null; return P.residents().filter(function (R) { return R.job && R.job.kind === "mechanic" && R.job.place && R.job.place.id === "garage-" + LIST[k].id && !R.played && !R.ctl && !R.ride && R.root; })[0] || null; }
  function start(G, c, fee) {
    if (busy(G) || !LVS.Civic.pay(fee)) return false; var R = mechanic(G), j = { G: G, c: c, R: R, t: 0, i: -1, x: c.mesh.position.x, z: c.mesh.position.z, yaw: c.mesh.rotation.y, path: [], fee: fee };
    if (R) {
      if (P_()._release) P_()._release(R); var b = W(G, G.back[0], G.back[1]); if (Math.hypot(R.x - G.x, R.z - G.z) > 12) { R.x = b.x; R.z = b.z; if (G.big) { b = W(G, 2.4, -3.2); R.x = b.x; R.z = b.z; } }       // off shift: called in
      R.talk = false; R.path = []; R.state = "ctl"; R.pose = null; R.seatH = 0; R.lie = 0; R.vx = R.vz = 0; R.ctl = { mode: "garage", ems: true, hp: 60, max: 60 }; R.ctlLie = 0; R.ctlClip = null; R.ctlMove = false; if (LVS.Talk && LVS.Talk.shout) LVS.Talk.shout(R, ["Ho jayega, sahab. Do minute.", "Arre, kisne thoka? Abhi theek kar deta hoon."][Math.random() * 2 | 0]);
    }
    c.held = j; jobs.push(j); next(j); return true;
  }
  function P_() { return LVS.Population; }
  function next(j) {      // the worst dent left; where to stand for it
    var c = j.c, L = c.dents || []; j.i++; j.d = L[0] || null; j.w = 0; j.at = false; if (!j.d) return; j.d0 = j.d.d; j.dur = Math.min(5, 1.8 + j.d.d * 14);
    var s = Math.sin(j.yaw), k = Math.cos(j.yaw), d = j.d, X = d.x - d.dx * 0.62, Z = d.z - d.dz * 0.62; j.to = { x: j.x + X * k + Z * s, z: j.z - X * s + Z * k }; j.look = { x: j.x + d.x * k + d.z * s, z: j.z - d.x * s + d.z * k }; j.low = d.y < 0.75;
    j.path = LVS.Emergency && LVS.Emergency.nav && j.R ? LVS.Emergency.nav(j.R.x, j.R.z, j.to.x, j.to.z, 0.24) || [j.to] : [j.to]; j.walkT = 0;
  }
  var ST = { hipsY: -0.05, spineX: 0.42, headPitch: 0.18, thLX: -0.35, shLX: 0.45, thRX: -0.2, shRX: 0.45, uArmLX: -0.95, fArmLX: -0.6, uArmRX: -0.7, fArmRX: -1.0 }, LOW = { hipsY: -0.34, spineX: 0.36, headPitch: 0.12, thLX: -1.75, shLX: 1.75, thRX: -0.55, shRX: 1.95, uArmLX: -1.0, fArmLX: -0.55, uArmRX: -0.7, fArmRX: -1.0 };
  function ham(b, dur) { function f(a, e) { return Object.assign({}, b, { uArmRX: a, fArmRX: e }); } return { pose: { frames: [f(-0.6, -1.9), f(-0.75, -1.65), f(-1.0, -0.55), f(-0.8, -1.2), f(-0.6, -1.9)], duration: dur, loop: true } }; }
  var CL = { hi: ham(ST, 0.62), lo: ham(LOW, 0.62) };
  function step(j, dt) {
    var c = j.c, R = j.R, G = j.G; j.t += dt; c.speed = 0; c.mesh.position.x = j.x; c.mesh.position.z = j.z; c.mesh.rotation.y = j.yaw; c.yaw = j.yaw;
    if (st.cars.indexOf(c) < 0) return finish(j);
    if (!j.d) { LVS.Dents.mend(c, 0); if (window.LVS.State.showOverlay) LVS.State.showOverlay("🔧 " + G.name + ": as good as new. ₹" + j.fee); return finish(j); }
    if (!j.at) { j.walkT += dt; if (!R || LVS.Emergency.walk(R, j.path, 1.5, dt) || j.walkT > 9) { j.at = true; if (R) { if (j.walkT > 9) { R.x = j.to.x; R.z = j.to.z; } R.ctlMove = false; } } return; }
    if (R) { R.face = Math.atan2(j.look.x - R.x, j.look.z - R.z); R.ctlMove = false; R.ctlClip = j.low ? CL.lo : CL.hi; R.ctlT = j.w; }
    var was = j.w; j.w += dt; if (Math.floor((was - 0.3) / 0.62) !== Math.floor((j.w - 0.3) / 0.62)) {         // each blow takes a little of it out
      var d2 = Math.hypot(st.camera.position.x - j.x, st.camera.position.z - j.z); if (d2 < 45) clang(0.05 * Math.min(1, 7 / Math.max(4, d2))); j.d.d = Math.max(0, j.d0 * (1 - j.w / j.dur)); LVS.Dents.refresh(c); }
    if (j.w >= j.dur) { var i = c.dents.indexOf(j.d); if (i >= 0) c.dents.splice(i, 1); LVS.Dents.refresh(c); next(j); }
  }
  // the panel hammer in their right hand, its head toward the metal
  function hammer(j) {
    var R = j.R, b = R && R.rig && R.rig.bones && R.rig.bones[R.rig.bones.length > 14 ? 14 : 8], on = !!(b && j.at && j.d && R.root && R.root.visible);
    if (!j.ham) { if (!on) return; j.ham = new THREE.Group(); j.ham.userData.noEdit = true; var w = new THREE.MeshStandardMaterial({ color: 0x8a5a2c, roughness: 0.7 }), s = new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.35, metalness: 0.8 }), h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.3, 10), w), k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 14), s); h.position.y = 0.09; k.position.y = 0.23; k.rotation.x = Math.PI / 2; [h, k].forEach(function (m) { m.castShadow = true; m.userData.noEdit = true; j.ham.add(m); }); j.ham.rotation.order = "YXZ"; st.scene.add(j.ham); }
    j.ham.visible = on; if (!on) return; b.getWorldPosition(j.ham.position); j.ham.position.x += Math.sin(R.yaw) * 0.06; j.ham.position.z += Math.cos(R.yaw) * 0.06; var q = ((j.w - 0.3) / 0.62 % 1 + 1) % 1; j.ham.rotation.set(0.75 - Math.sin(q * Math.PI) * 0.9, R.yaw, 0);
  }
  function finish(j) { if (j.ham) { st.scene.remove(j.ham); j.ham.children.forEach(function (m) { m.geometry.dispose(); m.material.dispose(); }); j.ham = null; } jobs.splice(jobs.indexOf(j), 1); if (j.c.held === j) delete j.c.held; if (j.R && j.R.ctl && j.R.ctl.mode === "garage") LVS.Emergency.free(j.R); }
  // a car left on the slab stands on it: its wheels and the shadow under it were down in the concrete when it hadn't been driven in
  var tick = 0;
  function ground() {
    st.cars.forEach(function (c) { if (c.isPlayer || c.sunk || !c.mesh) return; var m = c.mesh.position; for (var i = 0; i < LIST.length; i++) { var G = LIST[i]; if (!G.big || Math.abs(m.x - G.x) > 5 || Math.abs(m.z - G.z) > 5) continue; var y = LVS.Physics.groundY(m.x, m.z, 0, m.y); if (Math.abs(y - m.y) > 0.004 && Math.abs(y - m.y) < 0.4) { m.y = y; c.mesh.rotation.x = 0; } } });
  }
  function update(dt, state) {
    if (!built) { init(state); return; } jobs.slice().forEach(function (j) { step(j, dt); if (jobs.indexOf(j) >= 0) hammer(j); });
    if (tick++ % 6 === 0) ground();
    if (LIST[0].lamp) LIST[0].lamp.intensity = LVS.Climate && LVS.Climate.night() > 0.35 ? 9 : 0;
  }
  return { update: update, posts: posts, list: function () { return LIST; }, offer: offer, start: start, jobs: function () { return jobs; }, W: W, props: propsReady, sheet: sheet, Bin: Bin, mat4: mat4, box: box, pipe: pipe, board: board, letters: letters, mats: function () { mats(); return M; } };
})();
