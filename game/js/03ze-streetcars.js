/* =========================================================================
   LVS.StreetCars — 🚕 what drives, stands and is pushed along the real streets
   Kaali-peeli taxis, hatchbacks, sedans, SUVs, buses, a school bus, a tarp-
   covered tempo, scooters, motorcycles, auto-rickshaws and a handcart, all
   modelled in numbers (tools/vehicles/build.py → assets/city/vehicles-*.bin):
   invented makes, plates and lettering.
   - One file, one paint. A vehicle is a single mesh whose corners say what they
     are (paint, glass, lamp, rubber …), how much light reaches them, and which
     wheel they turn with, so a whole kind of vehicle is one draw however many
     there are, wheels rolling and steering included.
   - Three versions of each: close by (glass you see through, somebody at the
     wheel), across the road, far off.
     var F = LVS.StreetCars.fleet(group);
     F.begin(camera, draw); F.add(kind, x, y, z, yaw, look); F.end(); F.dispose();
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.StreetCars = (function () {
  var kinds = null, wait = null, mats = null, sheet = null, BS = { value: null }, LIT = { value: 0 }, WET = { value: 0 };
  var NEAR = 17, MID = 46;

  /* ---------------- the models ---------------- */
  function load() {
    var out = {};
    return wait || (wait = import("three/addons/libs/meshopt_decoder.module.js").then(function (m) { return m.MeshoptDecoder.ready.then(function () { return m.MeshoptDecoder; }); }).then(function (DEC) {
      return ["cars", "cars2", "heavy", "light"].reduce(function (before, f) {          // one file after the other, a breath between: opening them must not be felt
        return before.then(function () { return fetch((LVS.assetBase ? LVS.assetBase() : "") + "assets/city/vehicles-" + f + ".bin"); }).then(function (r) { if (!r.ok) throw new Error("vehicles " + r.status); return r.arrayBuffer(); }).then(function (buf) {
          var n = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
          return Object.keys(H).reduce(function (p, k) { return p.then(function () { var h = H[k], b = h.box, unit = Math.max.apply(null, b.map(Math.abs)) < 16 ? 1 / 2000 : 1 / 1000; out[k] = { name: k, box: b, axles: h.axles, R: h.R, track: h.track, len: b[5] - b[2], wid: b[3] - b[0], cz: (b[5] + b[2]) / 2, lod: h.lod.map(function (L, q) { return geo(DEC, buf, 8 + n, L, unit, q === 0); }) }; return new Promise(function (ok) { setTimeout(ok, 4); }); }); }, Promise.resolve());
        });
      }, Promise.resolve());
    }).then(function () { kinds = out; return out; }).catch(function (e) { wait = null; throw e; }));
  }
  function geo(DEC, buf, at, L, unit, split) {
    var src = new Uint8Array(L.v * 24), idx = new Uint16Array(L.i), i, j; DEC.decodeGltfBuffer(src, L.v, 24, new Uint8Array(buf, at + L.at, L.va), "ATTRIBUTES"); DEC.decodeGltfBuffer(new Uint8Array(idx.buffer), L.i, 2, new Uint8Array(buf, at + L.ib, L.ia), "TRIANGLES");
    var p16 = new Int16Array(src.buffer), pos = new Float32Array(L.v * 3), nor = new Int8Array(L.v * 4), col = new Uint8Array(L.v * 4), fin = new Uint8Array(L.v * 4), uv = new Uint16Array(L.v * 2);
    for (i = 0; i < L.v; i++) { for (j = 0; j < 3; j++) pos[i * 3 + j] = p16[i * 12 + j] * unit; for (j = 0; j < 4; j++) { nor[i * 4 + j] = src[i * 24 + 8 + j]; col[i * 4 + j] = src[i * 24 + 12 + j]; fin[i * 4 + j] = src[i * 24 + 16 + j]; } uv[i * 2] = p16[i * 12 + 10]; uv[i * 2 + 1] = p16[i * 12 + 11]; }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true)); g.setAttribute("aCol", new THREE.BufferAttribute(col, 4, true)); g.setAttribute("aFin", new THREE.BufferAttribute(fin, 4, true)); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true));
    if (split) {                    // close by, the panes are drawn after the rest, so you see in
      var a = [], b = []; for (i = 0; i < idx.length; i += 3) ((fin[idx[i] * 4 + 3] & 7) === 5 ? b : a).push(idx[i], idx[i + 1], idx[i + 2]);
      idx.set(a, 0); idx.set(b, a.length); if (b.length) { g.addGroup(0, a.length, 0); g.addGroup(a.length, b.length, 1); }
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); return g;
  }

  /* ---------------- lettering: number plates, the taxi lamp, the boards on buses ---------------- */
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  var CITY = { mumbai: "MH 01", jaipur: "RJ 14", varanasi: "UP 65", amritsar: "PB 02" }, city = "mumbai";
  function lettering(key) {
    if (sheet && city === key) return sheet; city = key || city;
    var c = document.createElement("canvas"); c.width = 1024; c.height = 1024; var g = c.getContext("2d"), R = rng(6113), L = "ABCDEFGHJKLMNPRSTUVWXYZ"; g.fillStyle = "#ddd"; g.fillRect(0, 0, 1024, 1024); g.textAlign = "center"; g.textBaseline = "middle";
    for (var i = 0; i < 24; i++) {           // the first twelve private (white), the rest for hire (yellow)
      var x = i % 4 * 256, y = (i >> 2) * 64; g.fillStyle = i < 12 ? "#e9e9e2" : "#e9b91c"; g.fillRect(x, y, 256, 64); g.strokeStyle = "#222"; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 248, 56); g.fillStyle = "#1d4fa0"; g.fillRect(x + 9, y + 14, 12, 36); g.fillStyle = "#101010"; g.font = "700 33px 'DIN Alternate','Arial Narrow',Arial,sans-serif";
      g.fillText((CITY[city] || "MH 01") + " " + L[R() * 23 | 0] + L[R() * 23 | 0] + " " + (1000 + R() * 8999 | 0), x + 137, y + 34, 222);
    }
    function sign(x, y, w, h, bg, fg, font, t) { g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; g.font = font; g.fillText(t, x + w / 2, y + h / 2 + 2, w - 14); }
    sign(0, 384, 256, 64, "#f7f1da", "#b3151b", "800 46px Arial,sans-serif", "TAXI");
    sign(256, 384, 256, 64, "#f2f2ee", "#14408c", "800 42px Arial,sans-serif", "A/C TAXI");
    sign(512, 384, 512, 64, "#101312", "#ffb52a", "700 44px Arial,sans-serif", { mumbai: "7  कुलाबा  COLABA", jaipur: "3  बड़ी चौपड़  BADI CHAUPAR", varanasi: "9  गोदौलिया  GODOWLIA", amritsar: "5  ਹਾਲ ਗੇਟ  HALL GATE" }[city]);
    sign(0, 448, 512, 64, "#e2a617", "#111", "800 48px Arial,sans-serif", "SCHOOL BUS");
    sign(512, 448, 512, 64, "#e2a617", "#111", "700 36px 'Noto Sans Devanagari',Arial,sans-serif", "GYANDEEP VIDYALAYA  ज्ञानदीप");
    sign(0, 512, 512, 64, "#a01712", "#f4e6c0", "700 40px Arial,sans-serif", "SAGAR CITY TRANSPORT");
    sign(512, 512, 512, 64, "#1d3f86", "#ffd64a", "800 40px Arial,sans-serif", "HORN  OK  PLEASE");
    sign(0, 704, 256, 64, "#8d1420", "#ffd64a", "700 40px 'Noto Sans Devanagari',Arial,sans-serif", "शुभ यात्रा");
    sign(256, 704, 256, 64, "#f3f0e2", "#1c1c1c", "700 21px Arial,sans-serif", "FARE BY METER ONLY"); g.fillStyle = "#b3151b"; g.fillRect(256, 704, 256, 12);
    sign(512, 704, 512, 64, "#e9b91c", "#141414", "800 38px Arial,sans-serif", "KEEP SAFE DISTANCE");
    sign(0, 768, 512, 64, "#8c1410", "#f4e6c0", "700 32px 'Noto Sans Devanagari',Arial,sans-serif", "SEATS 40   STANDING 18");
    // an advertising panel for a bus's side: invented tea
    var gr = g.createLinearGradient(0, 576, 1024, 640); gr.addColorStop(0, "#0c5b46"); gr.addColorStop(1, "#13906a"); g.fillStyle = gr; g.fillRect(0, 576, 1024, 128); g.fillStyle = "#fff4d0"; g.font = "800 74px Georgia,serif"; g.fillText("Suhana Chai", 330, 640); g.fillStyle = "#ffce3a"; g.font = "600 40px 'Noto Sans Devanagari',Arial,sans-serif"; g.fillText("सुबह की पहली चुस्की", 760, 640); g.fillStyle = "#b8451e"; g.beginPath(); g.arc(60, 640, 40, 0, 7); g.fill();
    if (!sheet) { sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4; sheet.flipY = false; } else sheet.image = c;
    sheet.needsUpdate = true; return sheet;
  }

  /* ---------------- the paint: every surface of a vehicle in one shader ---------------- */
  function material(glass) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, transparent: !!glass, depthWrite: !glass }); if (glass) m.side = THREE.DoubleSide;
    m.onBeforeCompile = function (s) {
      s.uniforms.cTxt = BS; s.uniforms.cLit = LIT; s.uniforms.cWet = WET;
      s.vertexShader = "attribute vec4 aCol, aFin; attribute vec2 aUv; attribute vec4 iTint, iLook, iAxle, iDent; varying vec4 vC; varying vec3 vF; varying vec2 vU; varying vec3 vO; flat varying float vK, vS;\n" + s.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n float cCode = floor(aFin.w * 255.0 + 0.5), cPart = floor(cCode / 8.0); vK = cCode - cPart * 8.0; vec3 cAt = vec3(0.0); mat3 cTurn = mat3(1.0); bool cWheel = cPart > 0.5 && cPart < 2.5;\n" +
          " if (cWheel) { float a = iLook.x, c = cos(a), n = sin(a); cTurn = mat3(1.0, 0.0, 0.0, 0.0, c, n, 0.0, -n, c); cAt = vec3(iAxle.w < 0.01 ? 0.0 : sign(position.x) * iAxle.w, iAxle.z, cPart < 1.5 ? iAxle.x : iAxle.y); if (cPart < 1.5) { float d = iLook.y, e = cos(d), f = sin(d); cTurn = mat3(e, 0.0, -f, 0.0, 1.0, 0.0, f, 0.0, e) * cTurn; } objectNormal = cTurn * objectNormal; }\n" +
          " if (cPart > 3.5) { float d = iLook.y, e = cos(d), f = sin(d); cTurn = mat3(e, 0.0, -f, 0.0, 1.0, 0.0, f, 0.0, e); cAt = vec3(0.0, 0.0, iAxle.x - 0.12); objectNormal = cTurn * objectNormal; }\n" +
          // the worst knock it had (js/04j-dents.js): the metal pushed in there, creased
          " vec3 cDq = position - iDent.xyz, cDn = normalize(vec3(-iDent.x * 1.7, 0.0, -iDent.z * 0.6) + 0.0001); float cDs = 0.0; if (iDent.w > 0.0 && !cWheel) { float dc = 1.0 + 0.3 * sin(cDq.y * 13.0 + (cDq.x - cDq.z) * 9.0); cDs = iDent.w * exp(-dot(cDq, cDq) * 6.5) * dc; objectNormal = normalize(objectNormal + cDq * 13.0 * cDs * dot(objectNormal, cDn)); }")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n if (cWheel || cPart > 3.5) transformed = cTurn * (transformed - cAt) + cAt; if (cPart > 2.5 && cPart < 3.5 && mod(iLook.z, 2.0) < 0.5) transformed = vec3(0.0, 0.6, 0.0);\n transformed += cDn * cDs; vC = vec4(aCol.rgb * aCol.rgb, aCol.a); vC.rgb *= mix(vec3(1.0), iTint.rgb, aCol.a); vF = aFin.xyz; vO = position; vS = iLook.z; vU = aUv; if (vK > 5.5 && aUv.x < 0.251 && aUv.y < 0.063) vU += vec2(mod(iLook.w, 4.0) * 0.25, floor(iLook.w / 4.0) * 0.0625);");
      s.fragmentShader = "uniform sampler2D cTxt; uniform float cLit, cWet; varying vec4 vC; varying vec3 vF; varying vec2 vU; varying vec3 vO; flat varying float vK, vS;\n" + s.fragmentShader
        .replace("#include <color_fragment>", "diffuseColor.rgb = vC.rgb; if (vK > 5.5) { vec3 t = texture2D(cTxt, vU).rgb; diffuseColor.rgb = t * 0.6; }\n" +
          " float cRun = sin(vO.z * 9.0 + vO.x * 5.0) * sin(vO.z * 23.0 + 1.7) * 0.5 + 0.5, cDust = smoothstep(0.62 + 0.3 * cRun, 0.1, vO.y) * (0.5 + 0.3 * fract(sin(floor(vS / 32.0) * 12.9) * 43.7)) * (0.4 + 0.6 * smoothstep(0.02, 0.3, vC.g)) * (vK > 0.5 ? 0.35 : 1.0) * (1.0 - 0.7 * cWet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.165, 0.125), cDust); diffuseColor.rgb *= 0.35 + 0.65 * vF.z;" + (glass ? " float cG = floor(vS / 32.0); diffuseColor.rgb = (cG < 3.0 ? vec3(0.035, 0.062, 0.05) : cG < 6.0 ? vec3(0.04, 0.052, 0.062) : vec3(0.07, 0.05, 0.034)); diffuseColor.a = 0.34;" : ""))
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vF.x + cDust * 0.7, 0.04, 1.0);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vF.y * (1.0 - cDust);")
        .replace("#include <emissivemap_fragment>", "float cB = floor(vS); if (vK > 0.5 && vK < 1.5) totalEmissiveRadiance = vec3(1.0, 0.93, 0.8) * (mod(floor(cB / 2.0), 2.0) * cLit * 2.6 + 0.03); else if (vK > 1.5 && vK < 2.5) totalEmissiveRadiance = vec3(1.0, 0.03, 0.02) * (mod(floor(cB / 4.0), 2.0) * 0.9 + mod(floor(cB / 2.0), 2.0) * cLit * 0.5); else if (vK > 2.5 && vK < 3.5) { float sd = vO.x > 0.0 ? 8.0 : 16.0; totalEmissiveRadiance = vec3(1.0, 0.36, 0.02) * mod(floor(cB / sd), 2.0) * 1.4; } else if (vK > 5.5) totalEmissiveRadiance = diffuseColor.rgb * cLit * 0.5;")
        .replace("#include <aomap_fragment>", "float cAo = vF.z; reflectedLight.indirectDiffuse *= cAo; reflectedLight.indirectSpecular *= smoothstep(0.05, 0.75, cAo); reflectedLight.directDiffuse *= mix(0.45, 1.0, cAo); reflectedLight.directSpecular *= smoothstep(0.2, 0.7, cAo);\n" +
          // the bright sky low over the street would turn black paint white: a car never shows more of it than this, and less the further off it stands
          " if (vF.y < 0.4 && (vK < 0.5 || vK > 5.5)) { float cL = dot(vC.rgb, vec3(0.3, 0.6, 0.1)), cMost = (0.018 + 0.16 * cL) + (0.075 + 0.05 * cL) * (1.0 - smoothstep(7.0, 30.0, length(vViewPosition))); vec3 cI = reflectedLight.indirectSpecular; float cM = max(cI.r, max(cI.g, cI.b)); reflectedLight.indirectSpecular = cI * cMost / (cMost + cM); vec3 cS = reflectedLight.directSpecular; cM = max(cS.r, max(cS.g, cS.b)); reflectedLight.directSpecular = cS * cMost * 5.0 / (cMost * 5.0 + cM); }")
        .replace("#include <opaque_fragment>", (glass ? "float cFr = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0); diffuseColor.a = mix(diffuseColor.a, 0.94, cFr * cFr * cFr); outgoingLight = outgoingLight / max(0.3, diffuseColor.a) * mix(1.0, diffuseColor.a, 0.45);" : "") + "\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = function () { return "streetcar" + (glass ? "g" : ""); }; m.userData.keep = true; return m;
  }
  function materials() { if (mats) return mats; BS.value = lettering(); mats = { body: material(false), glass: material(true), shade: shade(), pool: pool() }; return mats; }
  // the soft dark under a car (Low graphics have no other shadow)
  function shade() {
    var c = document.createElement("canvas"); c.width = 64; c.height = 128; var g = c.getContext("2d"), im = g.createImageData(64, 128); for (var j = 0; j < 128; j++) for (var i = 0; i < 64; i++) { var x = Math.abs(i / 31.5 - 1), y = Math.abs(j / 63.5 - 1), f = function (t, e) { t = Math.max(0, Math.min(1, (1 - t) / e)); return t * t * (3 - 2 * t); }; im.data[(j * 64 + i) * 4 + 3] = 200 * f(x, 0.5) * f(y, 0.25); } g.putImageData(im, 0, 0);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }

  // what the headlamps throw on the road at night
  function pool() {
    var c = document.createElement("canvas"); c.width = 64; c.height = 128; var g = c.getContext("2d"), im = g.createImageData(64, 128); for (var j = 0; j < 128; j++) for (var i = 0; i < 64; i++) { var t = 1 - j / 127, w = 0.3 + 0.7 * t, x = Math.abs(i / 31.5 - 1) / w, v = Math.max(0, 1 - x * x) * Math.min(1, t * 7) * Math.pow(1 - t, 1.5), k = (j * 64 + i) * 4; im.data[k] = 255 * v; im.data[k + 1] = 232 * v; im.data[k + 2] = 190 * v; im.data[k + 3] = 255; } g.putImageData(im, 0, 0);
    var t0 = new THREE.CanvasTexture(c); t0.colorSpace = THREE.SRGBColorSpace; t0.flipY = false; return new THREE.MeshBasicMaterial({ map: t0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  }

  /* ---------------- a street's worth of them ---------------- */
  function mesh(k, q, cap) {
    var K = kinds[k], base = K.lod[Math.min(q, K.lod.length - 1)], g = new THREE.BufferGeometry(); Object.keys(base.attributes).forEach(function (a) { g.setAttribute(a, base.attributes[a]); }); g.setIndex(base.index); base.groups.forEach(function (r) { g.addGroup(r.start, r.count, r.materialIndex); }); g.boundingSphere = base.boundingSphere;
    var ax = new Float32Array(cap * 4); for (var i = 0; i < cap; i++) ax.set([K.axles[0], K.axles[1], K.R, K.track], i * 4);
    g.setAttribute("iTint", new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("iLook", new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("iAxle", new THREE.InstancedBufferAttribute(ax, 4)); g.setAttribute("iDent", new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
    var m = new THREE.InstancedMesh(g, base.groups.length ? [mats.body, mats.glass] : mats.body, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = q < 2; m.receiveShadow = true; m.userData.noEdit = true; m.userData.sharedGeo = true; m.userData.cap = cap; return m;
  }
  function fleet(group) {
    materials(); var M = {}, dark = null, n = 0, cx = 0, cy = 0, cz = 0, fx = 0, fz = 1, D = 1, cap0 = 160, E = new THREE.Matrix4(), e = E.elements, far = 150, drawn = 0;
    var pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); dark = new THREE.InstancedMesh(pg, mats.shade, cap0); dark.frustumCulled = false; dark.count = 0; dark.renderOrder = -1; dark.userData.noEdit = true; dark.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(dark);
    var beam = new THREE.InstancedMesh(pg, mats.pool, 40), nb = 0; beam.frustumCulled = false; beam.count = 0; beam.visible = false; beam.userData.noEdit = true; beam.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(beam);
    function set(m, i, x, y, z, yaw, pitch, roll, sx, sy, sz) {
      var c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch), u = Math.cos(roll), v = Math.sin(roll);      // yaw, then nose up or down, then lean
      e[0] = (c * u + s * b * v) * sx; e[1] = a * v * sx; e[2] = (-s * u + c * b * v) * sx; e[4] = (-c * v + s * b * u) * sy; e[5] = a * u * sy; e[6] = (s * v + c * b * u) * sy; e[8] = s * a * sz; e[9] = -b * sz; e[10] = c * a * sz; e[12] = x; e[13] = y; e[14] = z; E.toArray(m.instanceMatrix.array, i * 16);
    }
    return {
      begin: function (cam, draw) { var w = cam.matrixWorld.elements; group.updateWorldMatrix(true, false); var gm = group.matrixWorld.elements; cx = w[12] - gm[12]; cy = w[13]; cz = w[14] - gm[14]; var l = Math.hypot(w[8], w[10]) || 1; fx = -w[8] / l; fz = -w[10] / l; D = 0.75 + 0.35 * (draw || 1); if (Math.abs(w[9]) > 0.8) fx = fz = 0; n = 0; nb = 0; drawn = 0; Object.keys(M).forEach(function (k) { M[k].count = 0; }); },
      /* look: { tint: [r, g, b], spin, steer, driver, lights, brake, left, right, plate, pitch, roll, grime } */
      add: function (k, x, y, z, yaw, o) {
        var K = kinds[k]; if (!K) return false; var dx = x - cx, dz = z - cz, d = Math.sqrt(dx * dx + dz * dz + (cy - y) * (cy - y) * 0.6), r = K.len * 0.6; if (d > far) return false; if ((fx || fz) && dx * fx + dz * fz < -r - 1 && d > r + 4 && !(d < 26 && D > 1)) return false;
        var q = d < NEAR * D ? 0 : d < MID * D ? 1 : 2, id = k + q, m = M[id]; if (!m) { m = M[id] = mesh(k, q, q === 0 ? 10 : 24); group.add(m); m.updateMatrixWorld(true); }
        if (m.count >= m.userData.cap) { if (q === 0) return false; var b = mesh(k, q, m.userData.cap * 2); ["instanceMatrix"].forEach(function (a) { b[a].array.set(m[a].array); }); ["iTint", "iLook", "iDent"].forEach(function (a) { b.geometry.attributes[a].array.set(m.geometry.attributes[a].array); }); b.count = m.count; group.remove(m); m.dispose(); m.geometry.dispose(); group.add(b); b.updateMatrixWorld(true); M[id] = m = b; }
        var i = m.count++, t = o.tint, T = m.geometry.attributes.iTint.array, L = m.geometry.attributes.iLook.array; set(m, i, x, y, z, yaw, o.pitch || 0, o.roll || 0, 1, 1, 1);
        T[i * 4] = t ? t[0] : 1; T[i * 4 + 1] = t ? t[1] : 1; T[i * 4 + 2] = t ? t[2] : 1; L[i * 4] = o.spin || 0; L[i * 4 + 1] = o.steer || 0; L[i * 4 + 2] = (o.driver ? 1 : 0) + (o.lights ? 2 : 0) + (o.brake ? 4 : 0) + (o.left ? 8 : 0) + (o.right ? 16 : 0) + 32 * (o.grime || 0); L[i * 4 + 3] = o.plate || 0; var W = m.geometry.attributes.iDent.array, dn = o.dent; for (var w4 = 0; w4 < 4; w4++) { if (dn || W[i * 4 + 3]) m.userData.dn = true; W[i * 4 + w4] = dn ? dn[w4] : 0; }
        if (n < cap0 && d < 90 && !o.noShade) { var c = Math.cos(yaw), s = Math.sin(yaw); set(dark, n++, x + s * K.cz, y + 0.025, z + c * K.cz, yaw, o.pitch || 0, 0, K.wid * (K.track < 0.01 ? 0.8 : 1.12), 1, K.len * 1.06); }
        if (o.lights && nb < 40 && d < 80 && LIT.value > 0.2) { var bw = Math.max(1.7, K.wid * 1.5), bz = K.cz + K.len / 2 + 4.2; set(beam, nb++, x + Math.sin(yaw) * bz, y + 0.035, z + Math.cos(yaw) * bz, yaw, o.pitch || 0, 0, bw, 1, 8.6); }
        drawn++; return true;
      },
      end: function () {
        dark.count = n; dark.visible = n > 0; dark.instanceMatrix.needsUpdate = true; beam.count = nb; beam.visible = nb > 0; beam.instanceMatrix.needsUpdate = nb > 0; mats.pool.opacity = 0.5 * LIT.value;
        Object.keys(M).forEach(function (k) { var m = M[k]; m.visible = m.count > 0; if (!m.count) return; up(m.instanceMatrix, m.count * 16); up(m.geometry.attributes.iTint, m.count * 4); up(m.geometry.attributes.iLook, m.count * 4); if (m.userData.dn) { m.userData.dn = false; up(m.geometry.attributes.iDent, m.count * 4); } });
        LIT.value = LVS.Climate && LVS.Climate.night ? LVS.Climate.night() : 0; WET.value = LVS.Climate && LVS.Climate.wet ? LVS.Climate.wet() : 0;
      },
      far: function (v) { if (v) far = v; return far; }, drawn: function () { return drawn; }, stats: function () { var t = 0, c = 0; Object.keys(M).forEach(function (k) { var m = M[k]; if (m.count) { c += m.geometry.groups.length || 1; t += m.count * m.geometry.index.count / 3; } }); return { calls: c + 1, tris: t, drawn: drawn }; },
      dispose: function () { Object.keys(M).forEach(function (k) { group.remove(M[k]); M[k].dispose(); ["iTint", "iLook", "iAxle", "iDent"].forEach(function (a) { M[k].geometry.deleteAttribute(a); }); M[k].geometry.dispose(); }); M = {}; group.remove(dark); dark.dispose(); group.remove(beam); beam.dispose(); pg.dispose(); }
    };
    function up(a, c) { a.clearUpdateRanges(); a.addUpdateRange(0, c); a.needsUpdate = true; }
  }
  return { load: load, fleet: fleet, lettering: lettering, kind: function (k) { return kinds && kinds[k]; }, ready: function () { return !!kinds; }, names: function () { return kinds ? Object.keys(kinds) : []; } };
})();
