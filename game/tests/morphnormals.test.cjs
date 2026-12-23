/* LVS.MorphNormals (js/08f-morphnormals.js): the groin seam's normals in deep bends. A small skinned
   tube in two parts that share a seam ring, two bones (hips, thigh), a groin key and a breathing key,
   under a turned and moved parent. After a 120° bend the normals written, skinned the way the shader
   skins them, equal the smooth normals of the posed surface (welded across the parts, within 1e-3)
   and match across the seam; the CPU's posed points equal three.js's getVertexPosition; once a frame
   however often a body is drawn; enabled = false puts the file's normals back; nothing is set up while
   the keys are low or the body is far; off again when the keys drop and the hips are at rest.
   Run with: node tests/morphnormals.test.cjs (from the game/ folder) */
"use strict";
process.noDeprecation = true;
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
global.THREE = require("three");
// the browser's frames: the module counts them (requestAnimationFrame); each frame below may draw several passes
var rafCb = null, rafT = 0;
global.requestAnimationFrame = function (cb) { rafCb = cb; };
function nextFrame() { var cb = rafCb; rafCb = null; rafT += 16.7; if (cb) cb(rafT); }
eval(fs.readFileSync(path.join(__dirname, "..", "js", "08f-morphnormals.js"), "utf8"));
var MN = LVS.MorphNormals, T = THREE, fails = 0, checks = 0;
function ok(cond, label, extra) { checks++; if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (extra ? "  " + extra : "")); return cond; }
MN.holdMs = 0;

var SEG = 24, R = 0.1, STEP = 0.025;
// one part of the tube: rings from y0 to y1 (normals outwards, as a file has them)
function part(y0, y1, keys) {
  var pos = [], nrm = [], si = [], sw = [], idx = [], rings = Math.round((y1 - y0) / STEP) + 1;
  for (var r = 0; r < rings; r++) {
    var y = y0 + r * STEP;
    for (var s = 0; s < SEG; s++) {
      var a = s / SEG * Math.PI * 2;
      pos.push(Math.cos(a) * R, y, Math.sin(a) * R); nrm.push(Math.cos(a), 0, Math.sin(a));
      var wt = Math.min(1, Math.max(0, (0.62 - y) / 0.24));       // hips above, thigh below, blended in between
      si.push(0, 1, 0, 0); sw.push(1 - wt, wt, 0, 0);
    }
  }
  for (r = 0; r < rings - 1; r++) for (s = 0; s < SEG; s++) {
    var a0 = r * SEG + s, a1 = r * SEG + (s + 1) % SEG, b0 = a0 + SEG, b1 = a1 + SEG;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  var g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute("skinIndex", new T.Float32BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  var n = pos.length / 3, mp = [], d = {};
  keys.forEach(function (k, ki) {
    var D = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (k === "Fix_Sq_Groin.L") { var f = Math.max(0, 1 - Math.abs(y - 0.5) / 0.15); f *= f; D[i * 3] = x / R * 0.02 * f; D[i * 3 + 2] = z / R * 0.02 * f; }
      if (k === "Breath" && y > 0.55) D[i * 3 + 2] = 0.004 * (y - 0.55);
    }
    var at = new T.BufferAttribute(D, 3); at.name = k; mp.push(at); d[k] = ki;
  });
  g.morphAttributes.position = mp; g.morphTargetsRelative = true;
  var m = new T.SkinnedMesh(g, new T.MeshStandardMaterial());
  m.morphTargetDictionary = d; m.morphTargetInfluences = keys.map(function () { return 0; });
  return m;
}
var KEYS = ["Breath", "Fix_Sq_Groin.L", "Arm_Raise_L"];
function body() {
  var root = new T.Group(), hips = new T.Bone(), thigh = new T.Bone();
  root.rotation.set(0.2, 0.7, -0.1); root.position.set(100, 2, -50);
  hips.name = "hips"; thigh.name = "thighL"; hips.position.set(0, 1, 0); thigh.position.set(0, -0.5, 0); hips.add(thigh);
  var A = part(0.5, 1.0, KEYS), B = part(0.0, 0.5, ["Fix_Sq_Groin.L", "Breath"]);   // (the patch: its own key list, in its own order)
  root.add(hips, A, B); root.updateMatrixWorld(true);
  A.bind(new T.Skeleton([hips, thigh])); B.bind(new T.Skeleton([hips, thigh]));     // (one skeleton object per part, as GLTFLoader makes them)
  return { root: root, hips: hips, thigh: thigh, A: A, B: B, parts: [A, B] };
}
function setKey(b, k, v) { b.parts.forEach(function (m) { var i = m.morphTargetDictionary[k]; if (i !== undefined) m.morphTargetInfluences[i] = v; }); }

var renderer = { info: { render: { frame: 0 } } };
var scene = new T.Scene(), cam = new T.PerspectiveCamera();
function camAt(b, d) { b.root.updateMatrixWorld(true); var p = new T.Vector3().setFromMatrixPosition(b.A.matrixWorld); cam.position.set(p.x, p.y + 1, p.z + d); cam.updateMatrixWorld(true); }
// one frame: every part drawn (passes: how many times, as reflections or studio views draw again); returns the normal each part was drawn with
function frame(bodies, passes) {
  var seen = new Map();
  nextFrame();
  for (var ps = 0; ps < (passes || 1); ps++) {
    renderer.info.render.frame++;
    bodies.forEach(function (b) {
      b.root.updateMatrixWorld(true);
      b.parts.forEach(function (m) {
        m.skeleton.update();
        m.onBeforeRender(renderer, scene, cam, m.geometry, m.material, null);
        seen.set(m, m.geometry.attributes.normal);
        m.onAfterRender(renderer, scene, cam, m.geometry, m.material, null);
      });
    });
  }
  return seen;
}
function run(bodies, n, passes) { var s; for (var i = 0; i < n; i++) s = frame(bodies, passes); return s; }

// the reference: posed points (three.js's own), smooth normals welded across the parts by their rest place
function reference(b) {
  var acc = new Map(), keyOf = [], posed = [], v = new T.Vector3();
  b.parts.forEach(function (m, pi) {
    var P = m.geometry.attributes.position, n = P.count, pp = new Float32Array(n * 3), ko = [];
    for (var i = 0; i < n; i++) { m.getVertexPosition(i, v); pp[i * 3] = v.x; pp[i * 3 + 1] = v.y; pp[i * 3 + 2] = v.z; ko.push(P.getX(i).toFixed(5) + "," + P.getY(i).toFixed(5) + "," + P.getZ(i).toFixed(5)); }
    posed[pi] = pp; keyOf[pi] = ko;
    var I = m.geometry.index.array;
    for (var k = 0; k < I.length; k += 3) {
      var a = new T.Vector3().fromArray(pp, I[k] * 3), bb = new T.Vector3().fromArray(pp, I[k + 1] * 3), c = new T.Vector3().fromArray(pp, I[k + 2] * 3);
      var fn = bb.sub(a).cross(c.sub(a));
      for (var q = 0; q < 3; q++) { var key = ko[I[k + q]], s = acc.get(key) || new T.Vector3(); s.add(fn); acc.set(key, s); }
    }
  });
  return { normalOf: function (pi, i) { return acc.get(keyOf[pi][i]).clone().normalize(); }, posed: posed };
}
// what the shader makes of a bind normal: normalize(bindMatrixInverse * sum(w * boneMatrix) * bindMatrix * n)
function shaderNormal(m, i, n) {
  var S = new T.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0), e = S.elements, bm = m.skeleton.boneMatrices;
  for (var q = 0; q < 4; q++) { var w = m.geometry.attributes.skinWeight.getComponent(i, q); if (!w) continue; var o = m.geometry.attributes.skinIndex.getComponent(i, q) * 16; for (var r = 0; r < 16; r++) e[r] += w * bm[o + r]; }
  S.premultiply(m.bindMatrixInverse).multiply(m.bindMatrix);
  return new T.Vector3().copy(n).transformDirection(S);
}

// ---- 1. a deep bend: set up, then right
var b1 = body();
setKey(b1, "Fix_Sq_Groin.L", 1); setKey(b1, "Breath", 0.7);
b1.thigh.rotation.x = -120 * Math.PI / 180;
camAt(b1, 2);
var fileCopy = b1.parts.map(function (m) { return m.geometry.attributes.normal.array.slice(); });
var drawn = run([b1], 12);
var st = MN.stats();
ok(st.length === 1 && st[0].on && st[0].parts === 2, "set up and on after a few frames", JSON.stringify(st));
ok(drawn.get(b1.A) !== b1.A.geometry.attributes.normal && drawn.get(b1.B) !== b1.B.geometry.attributes.normal, "both parts drawn with the worked-out normals; the file's are back after the draw");
var ref = reference(b1), worst = 0, worstFile = 0, inRegion = 0, outside = 0, outsideSame = true, posErr = 0, fade = 0, fadeBad = 0;
b1.parts.forEach(function (m, pi) {
  var p = m._lvsMN, N = drawn.get(m).array, F = fileCopy[pi], n = m.geometry.attributes.position.count, reg = new Uint8Array(n);
  for (var s = 0; s < p.nr; s++) reg[p.vid[s]] = p.gt[p.grp[s]] >= 1 ? 1 : 2;      // (2: at the region's edge, fading into the file's normal)
  for (s = 0; s < p.nv; s++) for (var c = 0; c < 3; c++) posErr = Math.max(posErr, Math.abs(p.P[s * 3 + c] - ref.posed[pi][p.vid[s] * 3 + c]));
  for (var i = 0; i < n; i++) {
    if (!reg[i]) { outside++; if (N[i * 3] !== F[i * 3] || N[i * 3 + 1] !== F[i * 3 + 1] || N[i * 3 + 2] !== F[i * 3 + 2]) outsideSame = false; continue; }
    var want = ref.normalOf(pi, i), got = shaderNormal(m, i, new T.Vector3().fromArray(N, i * 3)), fil = shaderNormal(m, i, new T.Vector3().fromArray(F, i * 3));
    if (reg[i] === 2) { fade++; if (got.angleTo(want) > fil.angleTo(want) + 1e-4 || got.angleTo(fil) > fil.angleTo(want) + 1e-4) fadeBad++; continue; }
    inRegion++;
    worst = Math.max(worst, got.sub(want).length());
    worstFile = Math.max(worstFile, fil.sub(want).length());
  }
});
ok(posErr < 1e-5, "posed points (keys + skin, on the CPU) = three.js getVertexPosition", "max error " + posErr.toExponential(2));
ok(inRegion > 0 && worst < 1e-3, "after a 120° bend: written normals, skinned as the shader does, = the posed surface's smooth normals", inRegion + " points, max error " + worst.toExponential(2));
ok(worstFile > 0.05, "(the file's normals were really off there)", "max error " + worstFile.toFixed(3));
ok(outsideSame && outside > 0, "points outside the region keep the file's normals", outside + " points");
ok(fade > 0 && !fadeBad, "the region's edge fades from the worked-out normal into the file's (between the two)", fade + " points");
// the seam: the ring at y = 0.5, in both parts
var seamWorst = 0, seamN = 0;
for (var s = 0; s < SEG; s++) {
  var iA = s, iB = (Math.round(0.5 / STEP)) * SEG + s;      // A's first ring, B's last
  var nA = shaderNormal(b1.A, iA, new T.Vector3().fromArray(drawn.get(b1.A).array, iA * 3));
  var nB = shaderNormal(b1.B, iB, new T.Vector3().fromArray(drawn.get(b1.B).array, iB * 3));
  seamWorst = Math.max(seamWorst, nA.sub(nB).length()); seamN++;
}
ok(seamWorst < 1e-3, "the two parts match across the seam", seamN + " seam points, max difference " + seamWorst.toExponential(2));
ok(b1.parts.every(function (m, pi) { var a = m.geometry.attributes.normal.array, f = fileCopy[pi]; for (var i = 0; i < a.length; i++) if (a[i] !== f[i]) return false; return true; }), "the file's own normal arrays are never written");

// ---- 2. once a frame, however many passes draw it
var c0 = MN.count.pos + MN.count.norm;
b1.thigh.rotation.x -= 0.05; run([b1], 1, 3);
ok(MN.count.pos + MN.count.norm - c0 === 1, "a frame drawn 3 times (reflections, a studio view): one step of work", "steps " + (MN.count.pos + MN.count.norm - c0));
// nothing changed: nothing done
run([b1], 6); c0 = MN.count.pos; run([b1], 8);
ok(MN.count.pos === c0, "a still pose: nothing worked out again");

// ---- 3. enabled = false: the file's normals at once, the copies gone
MN.enabled = false;
drawn = run([b1], 1);
ok(drawn.get(b1.A) === b1.A.geometry.attributes.normal && drawn.get(b1.B) === b1.B.geometry.attributes.normal, "enabled = false: drawn with the file's normals");
ok(b1.parts.every(function (m) { return !Object.keys(m.geometry.attributes).some(function (k) { return /^_lvsSeamN/.test(k); }) && !m._lvsMN; }), "enabled = false: the worked-out copies are let go");
ok(b1.parts.every(function (m, pi) { var a = m.geometry.attributes.normal.array, f = fileCopy[pi]; for (var i = 0; i < a.length; i++) if (a[i] !== f[i]) return false; return true; }), "enabled = false: the file's normals as they came");
ok(MN.stats().length === 0, "enabled = false: nothing set up");
MN.enabled = true;
run([b1], 12);
ok(MN.stats().length === 1 && MN.stats()[0].on, "enabled again: set up again (when needed)");

// ---- 4. lazy: keys low, or far: nothing set up
var b2 = body(); setKey(b2, "Fix_Sq_Groin.L", 0.1); setKey(b2, "Breath", 0.6); b2.thigh.rotation.x = -0.4;
camAt(b2, 2); var built = MN.count.built; run([b2], 20);
ok(MN.count.built === built && !b2.A._lvsMN && !b2.B._lvsMN, "keys low (0.1, walking-like): nothing set up");
var b3 = body(); setKey(b3, "Fix_Sq_Groin.L", 1); b3.thigh.rotation.x = -2.2;
camAt(b3, 20); run([b3], 20);
ok(MN.count.built === built && !b3.A._lvsMN, "keys on but 20 m away: nothing set up");
camAt(b3, 3); run([b3], 15);
ok(MN.count.built === built + 1 && b3.A._lvsMN && b3.A._lvsMN.on, "the same body near the camera: set up");

// ---- 5. off again: keys low and the hips at rest -> the file's normals, no work
setKey(b3, "Fix_Sq_Groin.L", 0); b3.thigh.rotation.x = 0;
c0 = MN.count.pos; drawn = run([b3], 3);
ok(drawn.get(b3.A) === b3.A.geometry.attributes.normal && !b3.A._lvsMN.on, "keys low and standing: back to the file's normals");
run([b3], 10);
ok(MN.count.pos === c0, "standing: nothing worked out");
MN.freeMs = 0; run([b3], 2);
ok(!b3.A._lvsMN && !Object.keys(b3.A.geometry.attributes).some(function (k) { return /^_lvsSeamN/.test(k); }), "off for a while: its arrays let go");

// ---- 6. two bodies sharing one geometry (the residents): each draws with its own normals
MN.freeMs = 10000;
var b4 = body(), b5 = body();
b5.A.geometry = b4.A.geometry; b5.B.geometry = b4.B.geometry;
[b4, b5].forEach(function (b) { setKey(b, "Fix_Sq_Groin.L", 1); setKey(b, "Breath", 0.7); });
b4.thigh.rotation.x = -2.1; b5.thigh.rotation.x = -1.2;
camAt(b4, 2);
drawn = run([b4, b5], 16);
var e4 = 0, e5 = 0, r4 = reference(b4), r5 = reference(b5);
[[b4, r4], [b5, r5]].forEach(function (x, k) {
  var b = x[0], rf = x[1];
  b.parts.forEach(function (m, pi) {
    var p = m._lvsMN, N = drawn.get(m).array;
    for (var s = 0; s < p.nr; s++) { if (p.gt[p.grp[s]] < 1) continue; var i = p.vid[s], e = shaderNormal(m, i, new T.Vector3().fromArray(N, i * 3)).sub(rf.normalOf(pi, i)).length(); if (k) e5 = Math.max(e5, e); else e4 = Math.max(e4, e); }
  });
});
ok(drawn.get(b4.A) !== drawn.get(b5.A) && e4 < 1e-3 && e5 < 1e-3, "one geometry, two bodies bent differently: each right", "errors " + e4.toExponential(2) + " " + e5.toExponential(2));
console.log("stats:", JSON.stringify(MN.stats()));

console.log((fails ? "FAILED " + fails : "all " + checks + " passed") + " (js/08f-morphnormals.js)");
process.exit(fails ? 1 : 0);
