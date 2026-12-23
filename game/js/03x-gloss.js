/* =========================================================================
   LVS.Gloss — 🪞 true reflections in wet streets, polished floors and water
   The scene is drawn once more from below the ground (the mirror image of
   the camera), small, and the shiny surfaces lay it over themselves:
   strongest at a low angle, broken up by their own bumps, in puddles where
   it has rained. One level plane at a time: the floor you are on indoors,
   else the wet street, else the water when you are near it.
   Costs a second, smaller drawing of the scene, so: never on Low graphics,
   every other frame on Medium, every frame on High; and only when there is
   something to reflect. Off in the India panel. (Mirrors and shop glass:
   js/03l-reflect.js; window panes reflect the sky by themselves.)
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Gloss = (function () {
  var st = null, on = true, rt = null, black = null, cam = null, n = 0, count = 0, done = new WeakSet();
  var U = { gTex: { value: null }, gMat: { value: null }, gY: { value: 0 }, gWet: { value: 0 }, gFloor: { value: 0 }, gWater: { value: 0 } };
  var SIZE = { low: 0, medium: 0.35, high: 0.6 };
  try { on = localStorage.getItem("lvs-gloss") !== "off"; } catch (e) {}
  function ready() { if (!black) { black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; U.gTex.value = black; U.gMat.value = new THREE.Matrix4(); } return U; }

  /* let a standard material show it; kind "wet": as wet as the street is, "floor": always a little */
  function add(m, kind) {
    if (!m || !m.isMeshStandardMaterial || done.has(m)) return m; done.add(m); ready();
    var old = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : "";
    m.onBeforeCompile = function (s, r) {
      if (old) old.call(m, s, r); Object.keys(U).forEach(function (k) { s.uniforms[k] = U[k]; });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform mat4 gMat; varying vec4 vGl; varying vec3 vGw;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 gwp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ngwp = instanceMatrix * gwp;\n#endif\ngwp = modelMatrix * gwp; vGw = gwp.xyz; vGl = gMat * gwp;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D gTex; uniform float gY, gWet, gFloor; varying vec4 vGl; varying vec3 vGw;\nfloat gH(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }\nfloat gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); }")
        .replace("#include <opaque_fragment>", "float gA = " + (kind === "floor" ? "gFloor" : "gWet") + " * (1.0 - smoothstep(0.35, 1.6, abs(vGw.y - gY)));\nif (gA > 0.01 && vGl.w > 0.0) {\n  float gF = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), nonPerturbedNormal)), 0.0, 1.0), 3.0);\n  vec2 gB = (normal - nonPerturbedNormal).xy;\n" +
          (kind === "floor" ? "  gA *= 0.07 + 0.38 * gF; gB *= 0.02;\n" : "  float gP = smoothstep(0.42, 0.62, gN(vGw.xz * 0.35) * 0.65 + gN(vGw.xz * 1.3) * 0.35); gA *= mix(0.12 + 0.35 * gF, 0.35 + 0.6 * gF, gP); gB *= mix(0.09, 0.012, gP);\n") +
          "  outgoingLight = mix(outgoingLight, texture2D(gTex, vGl.xy / vGl.w + gB).rgb, clamp(gA, 0.0, 0.9));\n}\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = function () { return key + "gloss-" + kind; }; m.needsUpdate = true; return m;
  }

  var tmp = null;
  function draw(y) {
    var R = st.renderer, c = st.camera, w = Math.max(64, Math.round(R.domElement.width * SIZE[LVS.Quality.effective()])), h = Math.max(64, Math.round(R.domElement.height * SIZE[LVS.Quality.effective()]));
    if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    if (!cam) { cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false; tmp = { p: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3(), t: new THREE.Vector3(), pl: new THREE.Plane(), v: new THREE.Vector4(), q: new THREE.Vector4(), n: new THREE.Vector3(0, 1, 0) }; }
    c.updateMatrixWorld(); var t = tmp, e = c.matrixWorld.elements;
    t.p.setFromMatrixPosition(c.matrixWorld); if (t.p.y < y + 0.05) return false; t.d.set(-e[8], -e[9], -e[10]); t.u.set(e[4], e[5], e[6]);
    t.p.y = 2 * y - t.p.y; t.d.y *= -1; t.u.y *= -1; cam.position.copy(t.p); cam.up.copy(t.u).negate(); cam.up.multiplyScalar(-1); cam.lookAt(t.t.copy(t.p).add(t.d)); cam.updateMatrix(); cam.updateMatrixWorld(true);
    cam.near = c.near; cam.far = c.far; cam.projectionMatrix.copy(c.projectionMatrix);
    U.gMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // cut at the plane: nothing below the ground gets into the picture
    t.pl.setFromNormalAndCoplanarPoint(t.n, t.t.set(0, y + 0.02, 0)); t.pl.applyMatrix4(cam.matrixWorldInverse); t.v.set(t.pl.normal.x, t.pl.normal.y, t.pl.normal.z, t.pl.constant);
    var m = cam.projectionMatrix.elements; t.q.set((Math.sign(t.v.x) + m[8]) / m[0], (Math.sign(t.v.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); t.v.multiplyScalar(2 / t.v.dot(t.q)); m[2] = t.v.x; m[6] = t.v.y; m[10] = t.v.z + 1; m[14] = t.v.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    var was = R.getRenderTarget(), au = R.shadowMap.autoUpdate; U.gTex.value = black; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear();
    try { R.render(st.scene, cam); } finally { R.setRenderTarget(was); R.shadowMap.autoUpdate = au; U.gTex.value = rt.texture; }
    count++; return true;
  }
  function off() { U.gWet.value = U.gFloor.value = U.gWater.value = 0; }
  function update() {                             // after the camera is placed, before the frame is drawn
    if (!st) return; ready(); var q = LVS.Quality.effective(), p = st.player, B = LVS.Bharat, C = LVS.Climate; if (!on || !SIZE[q]) return off();
    var W = LVS.Interiors.where(), wet = C ? C.wet() : 0, y, k;
    if (W) { k = "gFloor"; y = W.base + Math.max(0, Math.min(W.fl - 1, Math.floor((p.y - W.base + 0.4) / W.fh))) * W.fh; }
    else if (B && B.shore() < 130 && st.camera.position.y > 0.3 && (wet < 0.1 || B.shore() < 25)) { k = "gWater"; y = 0; }
    else if (wet >= 0.1 && !p.swim && (!C.indoors || !C.indoors())) { k = "gWet"; y = LVS.Physics.groundY(p.x, p.z, 0, p.y); if (p.y - y > 6) return off(); }
    else return off();
    var same = U[k].value > 0 && Math.abs(U.gY.value - y) < 0.5; off(); U.gY.value = y;
    if (q === "high" || !same || n++ % 2 === 0) { if (!draw(y)) return; }
    U[k].value = k === "gWet" ? Math.min(1, wet * 1.2) : 1;
  }
  function set(v) { on = v; try { localStorage.setItem("lvs-gloss", v ? "on" : "off"); } catch (e) {} }
  return { init: function (s) { st = s; ready(); }, add: add, update: update, set: set, on: function () { return on; }, uniforms: ready, drawn: function () { return count; } };
})();
