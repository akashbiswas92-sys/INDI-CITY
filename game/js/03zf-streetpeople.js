/* =========================================================================
   LVS.StreetPeople — 🚶 the people of the real streets, many at a time
   Office shirts, kurtas, sarees, kurtis, school children: nine bodies in three
   finenesses and sixteen faces (tools/people → assets/city/people.bin), whose
   clothes and skin get their colours here. The graphics card bends them: every
   pose of every body lies in one small picture, so forty people cost the
   processor no more than forty numbers, and each kind is one draw.
   A step moves a body exactly as far as its feet do, so nobody slides.
     var C = LVS.StreetPeople.crowd(group);
     C.begin(camera, draw); C.add(person, x, y, z, yaw, move, phase, noShade, lie); C.end();      lie 0..1: down on their back, feet at x, z
   person: { kind, face, top, bottom, trim: [r, g, b], skin, size, wide,
             umbrella, tote, backpack, helmet,
             holy: "rumal" | "veil" (their head is covered with it, in the colour scarf, and their feet are bare) }
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.StreetPeople = (function () {
  var data = null, wait = null, mats = null, POSE = { value: null }, SB = { value: null }, SH = { value: null }, WET = { value: 0 }, NEAR = 10, MID = 28;
  function base() { return (LVS.assetBase ? LVS.assetBase() : "") + "assets/city/"; }
  function picture(n) { return new Promise(function (ok, no) { new THREE.TextureLoader().load(base() + n, function (t) { t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = 4; ok(t); }, undefined, no); }); }
  function load() {
    return wait || (wait = Promise.all([import("three/addons/libs/meshopt_decoder.module.js").then(function (m) { return m.MeshoptDecoder.ready.then(function () { return m.MeshoptDecoder; }); }), fetch(base() + "people.bin").then(function (r) { if (!r.ok) throw new Error("people " + r.status); return r.arrayBuffer(); }), picture("people-body.webp"), picture("people-head.webp"), fetch(base() + "people-moves.bin").then(function (r) { if (!r.ok) throw new Error("moves " + r.status); return r.arrayBuffer(); })]).then(function (a) {
      var DEC = a[0], buf = a[1], n = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), at = 8 + n, nb = H.main.length, out = { kinds: {}, props: {}, names: [], main: H.main }, i, k;
      SB.value = a[2]; SH.value = a[3];
      var raw = new Uint8Array(H.rows * nb * 16); DEC.decodeGltfBuffer(raw, H.rows * nb, 16, new Uint8Array(a[4], 0, H.poseLen), "ATTRIBUTES"); var s16 = new Int16Array(raw.buffer), f = new Float32Array(s16.length);
      for (i = 0; i < s16.length; i += 8) { for (k = 0; k < 3; k++) f[i + k] = s16[i + k] / H.scale; for (k = 4; k < 8; k++) f[i + k] = s16[i + k] / 32767; }
      var t = new THREE.DataTexture(f, nb * 2, H.rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; POSE.value = t; out.pose = f; out.nb = nb;
      H.people.forEach(function (p) { out.names.push(p.n); out.kinds[p.n] = { name: p.n, female: p.f, h: p.h, row: p.row, moves: p.moves, at: p.at, lod: p.lod.map(function (L) { return geo(DEC, buf, at, L, H.scale); }) }; });
      Object.keys(H.props).forEach(function (n) { out.props[n] = { at: H.props[n].at, lod: H.props[n].lod.map(function (L) { return geo(DEC, buf, at, L, H.scale); }) }; });
      young(out.kinds.boy, 1.03, 0); young(out.kinds.girl, 1.0, 0); var B = out.kinds.kurti; out.kinds.plain = Object.assign({}, B, { name: "plain", lod: B.lod.map(function (g) { return g.clone(); }) }); young(out.kinds.plain, 1.16, 1);
      data = out; return out;
    }).catch(function (e) { wait = null; throw e; }));
  }
  function geo(DEC, buf, at, L, unit) {
    var src = new Uint8Array(L.v * 24), idx = new Uint16Array(L.i), i, j; DEC.decodeGltfBuffer(src, L.v, 24, new Uint8Array(buf, at + L.at, L.va), "ATTRIBUTES"); DEC.decodeGltfBuffer(new Uint8Array(idx.buffer), L.i, 2, new Uint8Array(buf, at + L.ib, L.ia), "TRIANGLES");
    var p16 = new Int16Array(src.buffer), u16 = new Uint16Array(src.buffer), pos = new Float32Array(L.v * 3), nor = new Int8Array(L.v * 4), uv = new Uint16Array(L.v * 2), bone = new Uint8Array(L.v * 4), fx = new Uint8Array(L.v * 4);
    for (i = 0; i < L.v; i++) { for (j = 0; j < 3; j++) pos[i * 3 + j] = p16[i * 12 + j] / unit; for (j = 0; j < 4; j++) { nor[i * 4 + j] = src[i * 24 + 8 + j]; bone[i * 4 + j] = src[i * 24 + 16 + j]; fx[i * 4 + j] = src[i * 24 + 20 + j]; } uv[i * 2] = u16[i * 12 + 6]; uv[i * 2 + 1] = u16[i * 12 + 7]; }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true)); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true)); g.setAttribute("aBone", new THREE.BufferAttribute(bone, 4, false)); g.setAttribute("aFx", new THREE.BufferAttribute(fx, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); return g;
  }

  // 🧒 the bodies were a grown-up's made small: a child has a wide, short head with a small nose and jaw on a narrow chest (flat: a girl
  // without a headscarf wears the kurti of the women, "plain" is it as a child's)
  function young(K, big, flat) {
    var m = K.h / 1.26, P0 = K.lod[0].attributes.position.array, F0 = K.lod[0].attributes.aFx.array, B0 = K.lod[0].attributes.aBone.array, top = -9, zf = -9, zb = 9, y0, z0, i; for (i = 0; i < P0.length / 3; i++) if (F0[i * 4 + 1] === 1 && B0[i * 4] === 5) { top = Math.max(top, P0[i * 3 + 1]); if (P0[i * 3 + 1] > K.h - 0.1 * m) { zf = Math.max(zf, P0[i * 3 + 2]); zb = Math.min(zb, P0[i * 3 + 2]); } }
    y0 = top - 0.2 * m; z0 = (zf + zb) / 2; function soft(a, b, v) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }
    K.lod.forEach(function (g) {
      var P = g.attributes.position.array, N = g.attributes.normal.array, F = g.attributes.aFx.array, k, x, y, z, t, l, c;
      for (k = 0; k < P.length / 3; k++) {
        x = P[k * 3]; y = P[k * 3 + 1]; z = P[k * 3 + 2]; if (F[k * 4 + 1] === 1) {
          t = soft(y0 - 0.035 * m, y0 + 0.03 * m, y); if (!t) continue; l = z0 + 0.052 * m; if (z > l) z = l + (z - l) * (1 - 0.45 * t);      // (nose and chin)
          c = y - y0; c = c < 0.075 * m ? c * 0.82 : c - 0.0135 * m; P[k * 3] = x * (1 + (0.15 * big + big - 1) * t); P[k * 3 + 1] = y + (y0 + c * big - y) * t; P[k * 3 + 2] = z + (z - z0) * (big - 1) * t;
        } else if (flat && y > 0.98 * m / 1.278 && z > 0.02 && Math.abs(x) < 0.2) { t = soft(0.8 * m, 0.86 * m, y) * (1 - soft(1.02 * m, 1.06 * m, y)); if (!t) continue; c = 1 - 0.62 * t; l = 0.03; if (z > l) { P[k * 3 + 2] = l + (z - l) * c; x = N[k * 4]; y = N[k * 4 + 1]; z = N[k * 4 + 2] / c; l = 127 / (Math.hypot(x, y, z) || 1); N[k * 4] = x * l; N[k * 4 + 1] = y * l; N[k * 4 + 2] = z * l; } }
      }
    });
  }

  /* 🙏 a cloth over the head, cut from the head (and hair) of each body itself and laid 1 cm over it, so it fits and moves
     with it: a square tied round the hair, or the end of the dupatta or saree drawn over it. The face is left out */
  function cloth(K, q, how) {
    var id = how + q; if (K[id]) return K[id]; var g0 = K.lod[q], P = g0.attributes.position.array, N = g0.attributes.normal.array, F = g0.attributes.aFx.array, B = g0.attributes.aBone.array, I = g0.index.array, top = 0, zf = -9, zb = 9, i, j, m = K.h / 1.7;
    for (i = 0; i < P.length / 3; i++) if (F[i * 4 + 1] === 1) top = Math.max(top, P[i * 3 + 1]); for (i = 0; i < P.length / 3; i++) if (F[i * 4 + 1] === 1 && P[i * 3 + 1] > top - 0.12 * m) { zf = Math.max(zf, P[i * 3 + 2]); zb = Math.min(zb, P[i * 3 + 2]); }
    function over(v) { var y = top - P[v * 3 + 1], z = (P[v * 3 + 2] - zb) / (zf - zb), low = how === "veil" ? z > 0.62 ? 0.045 : z > 0.5 ? 0.045 + (0.62 - z) * 2.2 : 0.5 : z > 0.6 ? 0.068 : 0.068 + (0.6 - z) * 0.17; return F[v * 4 + 1] === 1 && y < low * m; }
    var map = {}, L = [], ix = []; for (i = 0; i < I.length; i += 3) { if (!over(I[i]) || !over(I[i + 1]) || !over(I[i + 2])) continue; for (j = 0; j < 3; j++) { var v = I[i + j]; if (map[v] === undefined) { map[v] = L.length; L.push(v); } ix.push(map[v]); } }
    var n = L.length, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), bone = new Uint8Array(n * 4), fx = new Uint8Array(n * 4);
    L.forEach(function (v, k) { var a = Math.atan2(P[v * 3], P[v * 3 + 2] - (zf + zb) / 2), e = (0.011 + 0.0025 * Math.sin(a * 9 + P[v * 3 + 1] * 60)) * m; for (var c = 0; c < 3; c++) pos[k * 3 + c] = P[v * 3 + c] + N[v * 4 + c] / 127 * e; for (c = 0; c < 4; c++) { nor[k * 4 + c] = N[v * 4 + c]; bone[k * 4 + c] = B[v * 4 + c]; } bone[k * 4 + 3] = 1; fx[k * 4] = 205 + 50 * Math.sin(a * 9 + P[v * 3 + 1] * 60 + 1.2) | 0; fx[k * 4 + 1] = 2; });
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true)); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true)); g.setAttribute("aBone", new THREE.BufferAttribute(bone, 4, false)); g.setAttribute("aFx", new THREE.BufferAttribute(fx, 4, true)); g.setIndex(ix); g.boundingSphere = g0.boundingSphere; return (K[id] = g);
  }

  /* ---------------- bending and dressing them ---------------- */
  var HEADV = "uniform highp sampler2D pPose; attribute vec4 aBone, aFx, iPose, iTop, iBot, iTrim, iAt; attribute vec2 aUv;\n" +
    "vec3 pTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }\n" +
    "void pBone(float b, float r, inout vec3 p, inout vec3 n) { ivec2 c = ivec2(int(b + 0.5) * 2, int(r + 0.5)); vec4 q = texelFetch(pPose, c + ivec2(1, 0), 0); p = pTurn(q, p) + texelFetch(pPose, c, 0).xyz; n = pTurn(q, n); }\n" +
    "void pBend(inout vec3 P, inout vec3 N) { vec3 at = vec3(0.0), n0 = N, p0 = P; if (iAt.w > 0.5) { p0 = iAt.xyz + (iAt.w > 1.5 ? P : vec3(0.0)); } float w = aBone.z / 255.0; vec3 pa = p0, na = n0, pb = p0, nb = n0; pBone(aBone.x, iPose.x, pa, na); pBone(aBone.x, iPose.y, pb, nb); vec3 p = mix(pa, pb, iPose.z), n = mix(na, nb, iPose.z);\n" +
    " if (w < 0.995) { pa = p0; na = n0; pb = p0; nb = n0; pBone(aBone.y, iPose.x, pa, na); pBone(aBone.y, iPose.y, pb, nb); p = mix(mix(pa, pb, iPose.z), p, w); n = mix(mix(na, nb, iPose.z), n, w); }\n" +
    " if (iAt.w > 0.5 && iAt.w < 1.5) { p += P; n = n0; } P = p; N = normalize(n); }\n";
  function material() {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = function (s) {
      s.uniforms.pPose = POSE; s.uniforms.pBody = SB; s.uniforms.pHead = SH; s.uniforms.pWet = WET;
      s.vertexShader = HEADV + "varying vec2 vU; varying vec3 vP; varying vec2 vF; flat varying vec3 vT, vB, vR; flat varying float vS, vG, vH;\n" + s.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n vec3 pP = position; pBend(pP, objectNormal);")
        .replace("#include <begin_vertex>", "vec3 transformed = pP; vU = aUv; if (aFx.y * 255.0 > 0.5 && aFx.y * 255.0 < 1.5) vU = (aUv + vec2(mod(iBot.w, 4.0), floor(iBot.w * 0.25))) * 0.25; vP = position; vF = aFx.xy * vec2(1.0, 255.0); vT = iTop.rgb; vB = iBot.rgb; vR = iTrim.rgb; vS = iTop.w; vG = aBone.w; vH = iTrim.w;");
      s.fragmentShader = "uniform sampler2D pBody, pHead; uniform float pWet; varying vec2 vU; varying vec3 vP; varying vec2 vF; flat varying vec3 vT, vB, vR; flat varying float vS, vG, vH;\n" + s.fragmentShader
        .replace("#include <color_fragment>", "vec3 pTone = mix(vec3(0.50, 0.275, 0.165), vec3(0.17, 0.082, 0.045), vS); float pSkin = 0.0;\n" +
          " if (vF.y < 0.5) { vec3 pT = texture2D(pBody, vU).rgb; float pD = pT.r * 2.0, pTop = pT.b; pSkin = pT.g; float pLow = clamp(1.0 - pTop - pSkin, 0.0, 1.0); diffuseColor.rgb = pTone * pow(pD, 1.5) * pSkin + (vT * pTop + vB * pLow) * pD * pD; if (vH > 0.5 && vP.y < 0.085) { pSkin = 1.0; diffuseColor.rgb = pTone * (0.62 + 0.5 * clamp(pD, 0.0, 1.0)); } }\n" +
          " else if (vF.y < 1.5) { vec4 pT = texture2D(pHead, vU); vec3 pD = pT.rgb * 2.0; pSkin = clamp(1.0 - abs(pT.a - 0.5) * 4.0, 0.0, 1.0); diffuseColor.rgb = mix(pT.rgb * pT.rgb * 0.9, pTone * pow(max(pD, 0.0), vec3(1.5)), pSkin); diffuseColor.rgb = mix(diffuseColor.rgb, vT * pD * pD, clamp(pT.a * 4.0 - 3.0, 0.0, 1.0)); }\n" +
          " else diffuseColor.rgb = vG < 1.5 ? vT : vG < 2.5 ? vB : vG < 3.5 ? vR : vec3(0.012);\n diffuseColor.rgb *= vF.x;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vG > 3.5 && vG < 4.5 ? 0.15 : mix(0.86, 0.52, pSkin);")
        .replace("#include <aomap_fragment>", "float pAo = gl_FrontFacing ? 1.0 : 0.6; reflectedLight.indirectDiffuse *= pAo; reflectedLight.indirectSpecular *= 0.5;");
    };
    m.customProgramCacheKey = function () { return "streetpeople"; }; return m;
  }
  function depth() {
    var m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = function (s) { s.uniforms.pPose = POSE; s.vertexShader = HEADV + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position, pN = normal; pBend(transformed, pN);"); }; m.customProgramCacheKey = function () { return "streetpeopled"; }; return m;
  }
  function blot() { var c = document.createElement("canvas"); c.width = c.height = 32; var g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, "rgba(0,0,0,.62)"); r.addColorStop(0.5, "rgba(0,0,0,.34)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
  var ATT = ["iPose", "iTop", "iBot", "iTrim", "iAt"];
  function crowd(group) {
    if (!mats) mats = { body: material(), depth: depth(), blot: blot() };
    var M = {}, cx = 0, cy = 0, cz = 0, fx = 0, fz = 0, D = 1, far = 130, drawn = 0, n = 0, pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dark = new THREE.InstancedMesh(pg, mats.blot, 160), none = [0, 0, 0, 0], tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0];
    dark.frustumCulled = false; dark.count = 0; dark.userData.noEdit = true; dark.renderOrder = -1; group.add(dark);
    function mesh(id, g0, cap, q) {
      var g = new THREE.BufferGeometry(); Object.keys(g0.attributes).forEach(function (a) { g.setAttribute(a, g0.attributes[a]); }); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; ATT.forEach(function (a) { g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); });
      var m = new THREE.InstancedMesh(g, mats.body, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = q === 0; m.receiveShadow = true; m.customDepthMaterial = mats.depth; m.userData.noEdit = true; m.userData.sharedGeo = true; m.userData.cap = cap; group.add(m); m.updateMatrixWorld(true); M[id] = m; return m;
    }
    function put(id, g0, q, x, y, z, yaw, s, pose, p, at, wide, lie) {
      var m = M[id] || mesh(id, g0, 12, q), i, a; if (m.count >= m.userData.cap) { var o = m; m = mesh(id, g0, o.userData.cap * 2, q); m.instanceMatrix.array.set(o.instanceMatrix.array); ATT.forEach(function (k) { m.geometry.attributes[k].array.set(o.geometry.attributes[k].array); }); m.count = o.count; drop(o); }
      i = m.count++; var f = s * (wide || 1), c = Math.cos(yaw) * f, n = Math.sin(yaw) * f; a = m.instanceMatrix.array; i *= 16; a[i] = c; a[i + 1] = 0; a[i + 2] = -n; a[i + 3] = 0; a[i + 4] = 0; a[i + 5] = s; a[i + 6] = 0; a[i + 7] = 0; a[i + 8] = n; a[i + 9] = 0; a[i + 10] = c; a[i + 11] = 0; a[i + 12] = x; a[i + 13] = y; a[i + 14] = z; a[i + 15] = 1; if (lie) { var u = Math.sin(lie * Math.PI / 2), v = Math.cos(lie * Math.PI / 2); a[i + 4] = -Math.sin(yaw) * u * s; a[i + 5] = v * s; a[i + 6] = -Math.cos(yaw) * u * s; a[i + 8] = n * v; a[i + 9] = u * f; a[i + 10] = c * v; } i /= 4;
      var A = m.geometry.attributes; w(A.iPose.array, i, pose, pose[3]); w(A.iTop.array, i, p.top, p.skin); w(A.iBot.array, i, p.bottom, p.face || 0); w(A.iTrim.array, i, p.trim || p.bottom, p.holy ? 1 : 0); w(A.iAt.array, i, at, at[3]);
    }
    function w(a, i, v, l) { a[i] = v[0]; a[i + 1] = v[1]; a[i + 2] = v[2]; a[i + 3] = l; }
    function drop(m) { group.remove(m); m.dispose(); ATT.forEach(function (k) { m.geometry.deleteAttribute(k); }); m.geometry.dispose(); }
    var bagIn = [0.10, 0.02, 0.02, 0.01], pc = { top: null, bottom: null, trim: null, skin: 0 };
    return {
      begin: function (cam, draw) { var e = cam.matrixWorld.elements; group.updateWorldMatrix(true, false); var gm = group.matrixWorld.elements; cx = e[12] - gm[12]; cy = e[13]; cz = e[14] - gm[14]; var l = Math.hypot(e[8], e[10]) || 1; fx = -e[8] / l; fz = -e[10] / l; if (Math.abs(e[9]) > 0.8) fx = fz = 0; D = 0.75 + 0.35 * (draw || 1); drawn = 0; n = 0; Object.keys(M).forEach(function (k) { M[k].count = 0; }); },
      add: function (p, x, y, z, yaw, move, phase, noShade, lie) {
        var K = data && data.kinds[p.kind]; if (!K) return false; var dx = x - cx, dz = z - cz, dy = y + 1 - cy, d = Math.sqrt(dx * dx + dz * dz + dy * dy * 0.6); if (d > far) return false; if ((fx || fz) && dx * fx + dz * fz < -2 && d > 3 && !(d < 20 && D > 1)) return false;
        var v = K.moves[move] || K.moves.idle, f = (phase - Math.floor(phase)) * v[1], a = Math.floor(f) % v[1], q = d < NEAR * D ? 0 : d < MID * D ? 1 : 2, s = p.size || 1; tmp[0] = K.row + v[0] + a; tmp[1] = K.row + v[0] + (a + 1) % v[1]; tmp[2] = f - Math.floor(f); tmp[3] = 0;
        put(p.kind + q, K.lod[q], q, x, y, z, yaw, s, tmp, p, none, p.wide, lie); drawn++; if (p.holy) { pc.top = pc.bottom = pc.trim = p.scarf || p.bottom; put(p.kind + p.holy + q, cloth(K, q, p.holy), q, x, y, z, yaw, s, tmp, pc, none, p.wide, lie); }
        if (d < 60 * D) { if (p.umbrella) thing("umbrella", p.umbrella, 1); if (p.tote) thing("tote", p.tote, 1); if (p.backpack) thing("backpack", p.backpack, 2); } if (p.helmet && d < 80 * D) thing("helmet", p.helmet, 2);
        if (!noShade && d < 45 && n < 160) { var j = n++ * 16, A = dark.instanceMatrix.array; for (var i = 0; i < 16; i++) A[j + i] = 0; A[j] = 0.85; A[j + 5] = 1; A[j + 10] = 0.85; A[j + 12] = x; A[j + 13] = y + 0.02; A[j + 14] = z; A[j + 15] = 1; } return true;
        function thing(nm, col, how) { var T = data.props[nm], at = K.at[T.at]; tmp2[0] = at[0]; tmp2[1] = at[1]; tmp2[2] = at[2]; tmp2[3] = how; pc.top = col; pc.bottom = col; pc.trim = p.trim || bagIn; put(nm + (q ? 1 : 0), T.lod[q ? 1 : 0], q, x, y, z, yaw, s, tmp, pc, tmp2, how === 1 ? 1 : p.wide, lie); }
      },
      end: function () { dark.count = n; dark.visible = n > 0; up(dark.instanceMatrix, n * 16); Object.keys(M).forEach(function (k) { var m = M[k]; m.visible = m.count > 0; if (!m.count) return; up(m.instanceMatrix, m.count * 16); ATT.forEach(function (a) { up(m.geometry.attributes[a], m.count * 4); }); }); WET.value = LVS.Climate && LVS.Climate.wet ? LVS.Climate.wet() : 0; },
      stats: function () { var t = 0, c = 0; Object.keys(M).forEach(function (k) { var m = M[k]; if (m.count) { c++; t += m.count * m.geometry.index.count / 3; } }); return { calls: c + 1, tris: t, drawn: drawn }; },
      far: function (v) { if (v) far = v; return far; }, dispose: function () { Object.keys(M).forEach(function (k) { drop(M[k]); }); M = {}; group.remove(dark); dark.dispose(); pg.dispose(); }
    };
    function up(a, c) { a.clearUpdateRanges(); a.addUpdateRange(0, c); a.needsUpdate = true; }
  }

  /* ---------------- who they are ---------------- */
  function rgb(h) { var c = [h >> 16, h >> 8, h].map(function (v) { return Math.pow((v & 255) / 255, 2.2) * 1.1; }), l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return c.map(function (v) { return v * 0.78 + l * 0.22; }); }      // worn and washed, not fresh from the shop
  // (no shirt the colour of skin: from across the street its wearer looked bare)
  var SHIRT = [0xe4e4de, 0xb9cbe0, 0x8ea8c6, 0x5f9a93, 0xa3b89a, 0x4e6785, 0xb3a4d4, 0x7b3f3a, 0x35506b, 0x9fb0ba, 0x6f8f86, 0x9c2f3b, 0x8d8f94, 0x5b4a6b].map(rgb), TROUSER = [0x23252b, 0x3a3f4a, 0x5d5346, 0x2c3a52, 0x74695a, 0x453a33].map(rgb), KURTA = [0xe6dfcc, 0x9cbf9a, 0xe08a1c, 0x7d9bb0, 0x8c3b34, 0x5f7d62, 0x8a7ca0, 0x3f5670, 0x7f95a6].map(rgb), PYJ = [0xe8e4d8, 0xd9d3c4, 0x4a4640].map(rgb),
    SAREE = [0xb3203a, 0x1f7a5c, 0xd9771e, 0x6b2f86, 0x1f5fa8, 0xd8b23a, 0xc94f7c, 0x2c8f94, 0x8e1f2b, 0xe7d9c0].map(rgb), GOLD = [0xc9992e, 0xb48628, 0xd8c07a, 0x7a1626].map(rgb), KURTI = [0xc0392b, 0x2d8f7b, 0xe09a2b, 0x7b4397, 0x2f6fb3, 0xd46a8b, 0xf0e6d2, 0x3a7d44].map(rgb), UMB = [0x15161a, 0x15161a, 0x1c2340, 0x6d1f2a, 0x2a5b4d].map(rgb), BAG = [0xd6c8a4, 0x7a4b2a, 0x233a5e, 0x9a2f2f, 0x3f5b3a].map(rgb), HELM = [0x16171a, 0xe5e5e0, 0xa01c1c, 0x1f3f7a].map(rgb);
  function pick(R, a) { return a[R() * a.length | 0]; }
  /* someone of the street: R = a random source, city = the place, o: { male, rider, child } */
  // faces of the sheet of heads that go with a head of hair: men any of eight, a bun, long hair, a ponytail, the children
  var FACES = { saree: [10, 11], kurti: [12, 13], tee: [8, 9], boy: [14], girl: [15] }, MEN = [0, 1, 2, 3, 4, 5, 6, 7];
  function dress(p, R) { p.face = pick(R, FACES[p.kind] || MEN); return p; }
  function person(R, city, o) {
    o = o || {}; var north = city === "amritsar" || city === "jaipur" || city === "varanasi", t = R(), female = o.male ? false : o.female || R() < 0.42, p = { skin: 0.12 + R() * 0.75, size: 0.92 + R() * 0.14, wide: 0.94 + R() * 0.2 }, k, L;
    if (!o.rider && !o.adult && t < 0.07) { p.kind = R() < 0.5 ? "boy" : "girl"; p.top = pick(R, SHIRT); p.bottom = pick(R, TROUSER); if (p.kind === "girl") { p.top = pick(R, KURTI); p.bottom = p.top; } p.trim = p.top; if (R() < 0.5) p.backpack = pick(R, BAG); return dress(p, R); }
    if (female) {
      t = R(); L = (north ? [0.5, 0.85] : [0.4, 0.8]); if (!o.rider && !o.plain && t < L[0]) { p.kind = "saree"; p.bottom = pick(R, SAREE); p.top = R() < 0.5 ? pick(R, GOLD) : p.bottom.map(function (v) { return v * 0.55; }); p.trim = pick(R, GOLD); }
      else if (!o.rider && !o.plain && t < L[1]) { p.kind = "kurti"; p.top = pick(R, KURTI); p.bottom = R() < 0.5 ? pick(R, PYJ) : pick(R, KURTI); p.trim = p.bottom; } else { p.kind = "tee"; p.top = pick(R, R() < 0.5 ? KURTI : SHIRT); p.bottom = pick(R, TROUSER); p.trim = p.bottom; }
      if (R() < 0.45) p.tote = pick(R, BAG); p.size *= 0.99;
    } else {
      t = R(); k = north ? 0.36 : 0.17; if (t < k && !o.rider && !o.plain) { p.kind = "kurta"; p.top = pick(R, KURTA); p.bottom = R() < 0.35 ? p.top : pick(R, PYJ); } else { p.kind = t < k + (1 - k) * 0.36 ? "shirt" : t < k + (1 - k) * 0.68 ? "office" : "polo"; p.top = pick(R, p.kind === "polo" ? SHIRT.concat(KURTI) : SHIRT); p.bottom = pick(R, TROUSER); }
      p.trim = p.bottom; if (R() < 0.28) p.backpack = pick(R, BAG.concat(TROUSER)); else if (R() < 0.15) p.tote = pick(R, BAG);
    }
    p.brolly = pick(R, UMB); if (o.rider) { p.size = 1; p.wide = 1; } if (o.rider) { p.tote = p.backpack = null; if (R() < 0.7) p.helmet = pick(R, HELM); } return dress(p, R);
  }
  return { load: load, ready: function () { return !!data; }, crowd: crowd, person: person, stride: function (k, m) { var v = data && data.kinds[k] && data.kinds[k].moves[m]; return v && v[2] || 1.4; }, kind: function (k) { return data && data.kinds[k]; }, names: function () { return data ? data.names : []; } };
})();
