/* LVS.Correctives (js/08e-correctives.js): the automatic corrective shape keys of Naina v12, Zara v11,
   Carol v9 and Male v9 from the bone angles. Checks the author's numbers, the rest pose, which bodies
   are recognised, the frame conversion from the game's rebuilt bones back to the model's own bones
   (against the model's own bones posed directly, to 1e-6), and how hand-set and clip values combine.
   Run with: node tests/correctives.test.cjs (from the game/ folder) */
"use strict";
process.noDeprecation = true;
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
global.THREE = require("three");
var built = 0;
LVS.AutoRigger = { buildRiggedCharacter: function () { built++; return null; } };
LVS.NativeAnim = { plain: function (n) { return String(n).replace(/^mixamorig\d*[:_]?/i, ""); } };
eval(fs.readFileSync(path.join(__dirname, "..", "js", "08e-correctives.js"), "utf8"));
var C = LVS.Correctives, T = THREE, fails = 0, checks = 0;
function ok(cond, label, extra) { checks++; if (!cond) fails++; if (!cond || process.env.V) console.log((cond ? "PASS " : "FAIL ") + label + (extra ? "  " + extra : "")); return cond; }
function near(a, b, e) { return Math.abs(a - b) <= (e || 1e-9); }
function qa(q) { return [q.x, q.y, q.z, q.w]; }
function qdiff(a, b) { var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, m = 0; for (var i = 0; i < 4; i++) m = Math.max(m, Math.abs(a[i] - s * b[i])); return m; }
function axisQ(x, y, z, a) { return qa(new T.Quaternion().setFromAxisAngle(new T.Vector3(x, y, z).normalize(), a)); }

// ---- 1. the author's quick check: Naina, both thighs local X -2.2 rad
var bent = axisQ(1, 0, 0, -2.2);
var v1 = C.evaluate("Naina", function (n) { return /^Thigh\./.test(n) ? { q: bent, loc: [0, 0, 0] } : null; });
["Fix_Sq_Groin.L", "Fix_Sq_Groin.R", "Fix_Sq_Cleft.L", "Fix_Sq_Cleft.R"].forEach(function (k) { ok(near(v1[k], 1), "Naina thighs X -2.2: " + k + " = 1", "got " + v1[k]); });
console.log("quick check (Naina, thighs X -2.2): " + ["Fix_Sq_Groin.L", "Fix_Sq_Groin.R", "Fix_Sq_Cleft.L", "Fix_Sq_Cleft.R"].map(function (k) { return k + "=" + v1[k].toFixed(4); }).join(" "));

// ---- 1b. Naina v13's deep-bend keys: 1 at -2.2, 0 just short of their start (-1.7), half at -2.0
["Fix_Sq_DeepCrease.L", "Fix_Sq_DeepCrease.R", "Fix_Sq_CleftFlat"].forEach(function (k) { ok(near(v1[k], 1), "Naina thighs X -2.2: " + k + " = 1", "got " + v1[k]); });
[[-1.7, 0], [-2.0, 0.5]].forEach(function (c) {
  var qq = axisQ(1, 0, 0, c[0]), vv = C.evaluate("Naina", function (n) { return /^Thigh\./.test(n) ? { q: qq, loc: [0, 0, 0] } : null; });
  ["Fix_Sq_DeepCrease.L", "Fix_Sq_DeepCrease.R", "Fix_Sq_CleftFlat"].forEach(function (k) { ok(near(vv[k], c[1]), "Naina thighs X " + c[0] + ": " + k + " = " + c[1], "got " + vv[k]); });
});
(function () {   // a v12 Naina file (without those three keys) is still Naina
  var d = {}; C.VARS.Naina.forEach(function (k, i) { if (!/DeepCrease|CleftFlat/.test(k.key)) d[k.key] = i; });
  ok(C.profileOf(d) === "Naina", "Naina v12 keys (no deep-bend keys): still Naina", "got " + C.profileOf(d));
})();

// ---- 2. rest: everything 0 but the keys whose formulas are on at rest (Blender shows them so too)
var AT_REST = /^(Glute_Flex|Leg_Spread)/;
Object.keys(C.VARS).forEach(function (P) {
  var v = C.evaluate(P, function () { return null; }), on = [];
  Object.keys(v).forEach(function (k) { if (AT_REST.test(k)) { on.push(k + "=" + v[k].toFixed(3)); return; } ok(v[k] === 0, P + " at rest: " + k + " = 0", "got " + v[k]); });
  console.log(P + " at rest: all 0 except " + on.join(" "));
});
ok(near(C.evaluate("Naina", function () { return null; })["Glute_Flex.L"], 0.12), "Glute_Flex at rest = 0.6*0.2 (the formula)");

// ---- 3. which body: by its key names
var dictOf = function (names) { var d = {}; names.forEach(function (n, i) { d[n] = i; }); return d; };
var face = ["JawOpen", "EyeBlink_L", "MouthSmile_L", "Breath"];
Object.keys(C.VARS).forEach(function (P) {
  ok(C.profileOf(dictOf(face.concat(C.VARS[P].map(function (k) { return k.key; })))) === P, "keys of " + P + " -> " + P);
});
ok(C.profileOf(dictOf(face)) === null, "face keys only -> none");
ok(C.profileOf(dictOf(["Arm_Raise_L", "Arm_Up_L", "Leg_Spread_L", "Arm_Raise_R", "Arm_Up_R", "Leg_Spread_R"])) === null, "generic arm/leg names only -> none");
ok(C.profileOf(dictOf(["Labia_Tuck", "Anus_Open", "Breast_Lift", "Body_Morph_01"])) === null, "other bodies' keys -> none");
ok(C.profileOf(null) === null, "no keys -> none");

// ---- 4. the frame conversion
var rnd = (function () { var s = 12345; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
function rq(maxA) { return new T.Quaternion().setFromAxisAngle(new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), (rnd() * 2 - 1) * maxA); }
var NAINA = dictOf(face.concat(C.VARS.Naina.map(function (k) { return k.key; })));
// the original skeleton: Blender-ish names, non-trivial rests, an armature node that is turned and scaled
var ORIG = [
  ["Hips", -1, [0, 1, 0]], ["Thigh.L", 0, [0.1, -0.05, 0.01]], ["Shin.L", 1, [0, 0.42, 0]], ["Foot.L", 2, [0, 0.4, 0]],
  ["Thigh.R", 0, [-0.1, -0.05, 0.01]], ["Shin.R", 4, [0, 0.42, 0]], ["Foot.R", 5, [0, 0.4, 0]],
  ["Spine", 0, [0, 0.12, 0]], ["Shoulder.L", 7, [0.03, 0.35, 0.02]], ["UpperArm.L", 8, [0, 0.14, 0]], ["Forearm.L", 9, [0, 0.27, 0]],
  ["Shoulder.R", 7, [-0.03, 0.35, 0.02]], ["UpperArm.R", 11, [0, 0.14, 0]], ["Forearm.R", 12, [0, 0.27, 0]],
  ["Ctl_Glute.L", 0, [0.08, -0.1, -0.1]]
];
// game bones (index -> [name, parent, the original bone it stands for])
var GAME = { 0: ["hips", -1, "Hips"], 1: ["spine", 0, "Spine"], 3: ["clavL", 1, "Shoulder.L"], 4: ["uArmL", 3, "UpperArm.L"], 5: ["fArmL", 4, "Forearm.L"],
  6: ["clavR", 1, "Shoulder.R"], 7: ["uArmR", 6, "UpperArm.R"], 8: ["fArmR", 7, "Forearm.R"], 9: ["thighL", 0, "Thigh.L"], 10: ["shinL", 9, "Shin.L"],
  11: ["thighR", 0, "Thigh.R"], 12: ["shinR", 11, "Shin.R"], 19: ["footL", 10, "Foot.L"], 20: ["footR", 12, "Foot.R"], 29: ["Ctl_GluteL", 0, "Ctl_Glute.L"] };
var FLIP = new T.Quaternion(0, 1, 0, 0);
// (loc_* is read in the scene's units: an armature without scale, as Blender exports it; a scale only changes those)
var ARM_SCALE = 1;

function makeOrig() {
  var scene = new T.Group(), arm = new T.Group();
  arm.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2).multiply(rq(0.3)); arm.scale.setScalar(ARM_SCALE); arm.position.set(0.2, 0, -0.1);
  scene.add(arm);
  var bones = ORIG.map(function (o) { var b = new T.Bone(); b.name = o[0].replace(/\./g, ""); b.position.fromArray(o[2]); b.quaternion.copy(rq(1.4)); return b; });
  ORIG.forEach(function (o, i) { (o[1] < 0 ? arm : bones[o[1]]).add(bones[i]); });
  scene.updateMatrixWorld(true);
  var pp = new T.Vector3(), qq = new T.Quaternion(), ss = new T.Vector3();
  var na = { norm: { cx: 0, minY: 0, cz: 0, scale: 0.8 }, bones: bones.map(function (b, i) {
    b.matrixWorld.decompose(pp, qq, ss);
    return { name: b.name, raw: b.name, parent: ORIG[i][1], restQ: b.quaternion.clone(), bindWQ: qq.clone(), bindP: [pp.x * 0.8, pp.y * 0.8, pp.z * 0.8], bindW: b.matrixWorld.clone() };
  }) };
  return { scene: scene, arm: arm, bones: bones, na: na };
}
function makeGame(O, flipped, gameRest, withMap) {
  var root = new T.Group(), bones = [];
  for (var k = 0; k <= 29; k++) { var b = new T.Bone(); b.name = GAME[k] ? GAME[k][0] : "x" + k; bones.push(b); }
  var F = flipped ? FLIP : new T.Quaternion();
  // place each bone at its original's place (the rig's space: normalised, turned round if flipped)
  var wpos = function (k) { var g = GAME[k]; if (!g) return new T.Vector3(); var p = O.na.bones[idxOf(g[2])].bindP; return new T.Vector3(flipped ? -p[0] : p[0], p[1], flipped ? -p[2] : p[2]); };
  var bindW = [];
  for (var k2 = 0; k2 <= 29; k2++) {
    var g = GAME[k2], par = g ? g[1] : 0;
    bindW[k2] = gameRest ? rq(1.2) : new T.Quaternion();
    if (k2 === 0) { root.add(bones[0]); continue; }
    bones[par].add(bones[k2]);
  }
  root.updateMatrixWorld(true);
  // local transforms so that each bone sits at wpos with world orientation bindW
  var order = Object.keys(GAME).map(Number).sort(function (a, b) { return a - b; });
  for (var k3 = 0; k3 <= 29; k3++) if (!GAME[k3]) bones[k3].position.set(0, 0, 0);
  order.forEach(function (k) {
    var g = GAME[k], b = bones[k], pW = g[1] < 0 ? new T.Quaternion() : bindW[g[1]], pP = g[1] < 0 ? new T.Vector3() : wpos(g[1]);
    b.quaternion.copy(pW.clone().invert().multiply(bindW[k]));
    b.position.copy(wpos(k).sub(pP).applyQuaternion(pW.clone().invert()));
  });
  root.updateMatrixWorld(true);
  var sk = new T.Skeleton(bones);
  var mesh = { userData: {}, morphTargetDictionary: NAINA, morphTargetInfluences: new Array(Object.keys(NAINA).length).fill(0), skeleton: sk };
  var rig = { bones: bones, skeleton: sk, skinnedMeshes: [mesh], root: root, restQuats: bones.map(function (b) { return b.quaternion.clone(); }) };
  if (withMap) { var map = []; Object.keys(GAME).forEach(function (k) { map[+k] = idxOf(GAME[k][2]); }); rig.native = { map: map }; }
  return { rig: rig, bindW: bindW, F: F, mesh: mesh };
}
function idxOf(n) { for (var i = 0; i < ORIG.length; i++) if (ORIG[i][0] === n) return i; return -1; }
// pose the original, give the game bones the same change of world orientation (the game's retargeting, js/08c-nativeanim.js)
function poseBoth(O, G, flipped, ctlMove) {
  O.bones.forEach(function (b, i) { b.quaternion.copy(O.na.bones[i].restQ).multiply(rq(i === 0 ? 0.6 : 2.0)); });
  O.bones[0].position.add(new T.Vector3(0.01, -0.02, 0.03));
  var ctl = O.bones[idxOf("Ctl_Glute.L")];
  ctl.position.fromArray(ORIG[idxOf("Ctl_Glute.L")][2]).add(ctlMove);
  O.scene.updateMatrixWorld(true);
  var qq = new T.Quaternion(), pp = new T.Vector3(), ss = new T.Vector3(), tgt = [];
  var order = Object.keys(GAME).map(Number).sort(function (a, b) { return a - b; });
  order.forEach(function (k) {
    var oi = idxOf(GAME[k][2]); O.bones[oi].matrixWorld.decompose(pp, qq, ss);
    var D = qq.clone().multiply(O.na.bones[oi].bindWQ.clone().invert());
    if (flipped) D.premultiply(FLIP).multiply(FLIP.clone().invert());
    tgt[k] = D.multiply(G.bindW[k]);
    var p = GAME[k][1], b = G.rig.bones[k];
    if (k !== 29) b.quaternion.copy(p < 0 ? tgt[k] : tgt[p].clone().invert().multiply(tgt[k]));
  });
  // the control bone's move: the same move in the rig's space, in its game parent's frame
  var hipsW = new T.Quaternion(); O.bones[0].matrixWorld.decompose(pp, hipsW, ss);
  var dispW = ctlMove.clone().multiplyScalar(ARM_SCALE).applyQuaternion(hipsW).multiplyScalar(0.8);   // armature scale, then the game's normalising
  if (flipped) dispW.applyQuaternion(FLIP);
  var gb = G.rig.bones[29], rest = gb.userData._rest || (gb.userData._rest = gb.position.toArray());
  gb.position.fromArray(rest).add(dispW.applyQuaternion(tgt[0].clone().invert()));
}
// what the formulas should read: the original bone's local rotation from its rest, and its move in its rest frame
function direct(O, n, ctlMove) {
  var i = idxOf(n), b = O.bones[i];
  var q = qa(O.na.bones[i].restQ.clone().invert().multiply(b.quaternion));
  var loc = ctlMove ? ctlMove.clone().applyQuaternion(O.na.bones[i].restQ.clone().invert()) : null;
  return { q: q, loc: loc ? [loc.x, loc.y, loc.z] : [0, 0, 0] };
}
var FB = ["Thigh.L", "Thigh.R", "Shin.L", "Shin.R", "UpperArm.L", "UpperArm.R"];
var worst = 0, worstLoc = 0;
[[false, false, true], [true, false, true], [false, true, true], [true, true, true], [false, false, false], [true, true, false]].forEach(function (cs) {
  var flipped = cs[0], gameRest = cs[1], withMap = cs[2];
  var label = (flipped ? "flipped" : "facing +z") + (gameRest ? ", turned game rest" : "") + (withMap ? ", clip map" : ", by place");
  var O = makeOrig(), G = makeGame(O, flipped, gameRest, withMap);
  var tags = C.tagRig(G.rig, { userData: { nativeAnim: O.na } }, flipped);
  ok(tags && tags.profile === "Naina", label + ": tagged as Naina");
  FB.forEach(function (n) {
    var want = GAME[Object.keys(GAME).filter(function (k) { return GAME[k][2] === n; })[0]];
    ok(tags.bones[n] && G.rig.bones[tags.bones[n].bone].name === want[0], label + ": " + n + " -> game " + want[0], tags.bones[n] ? "got " + G.rig.bones[tags.bones[n].bone].name : "missing");
  });
  for (var trial = 0; trial < 25; trial++) {
    var mv = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.04);
    poseBoth(O, G, flipped, mv);
    FB.forEach(function (n) {
      var got = C.relOf(G.rig.skeleton, n), want = direct(O, n), d = qdiff(got.q, want.q);
      if (d > worst) worst = d;
      if (trial < 3 || d > 1e-6) ok(d < 1e-6, label + ": q_rel of " + n + " (trial " + trial + ")", "diff " + d.toExponential(2));
    });
    var gl = C.relOf(G.rig.skeleton, "Ctl_Glute.L"), wl = direct(O, "Ctl_Glute.L", mv).loc, dl = Math.max(Math.abs(gl.loc[0] - wl[0]), Math.abs(gl.loc[1] - wl[1]), Math.abs(gl.loc[2] - wl[2]));
    if (dl > worstLoc) worstLoc = dl;
    if (trial < 2 || dl > 1e-6) ok(dl < 1e-6, label + ": loc of Ctl_Glute.L (trial " + trial + ")", "diff " + dl.toExponential(2));
    // the keys from the game rig = the keys from the original bones
    var vg = C.evaluate("Naina", function (n) { return C.relOf(G.rig.skeleton, n); });
    var vo = C.evaluate("Naina", function (n) { return idxOf(n) >= 0 ? direct(O, n, n === "Ctl_Glute.L" ? mv : null) : null; });
    var kd = 0; Object.keys(vo).forEach(function (k) { kd = Math.max(kd, Math.abs(vo[k] - vg[k])); });
    if (trial < 2 || kd > 1e-6) ok(kd < 1e-6, label + ": all keys equal (trial " + trial + ")", "max diff " + kd.toExponential(2));
  }
});
console.log("frame conversion: worst q_rel difference " + worst.toExponential(2) + ", worst loc difference " + worstLoc.toExponential(2) + " (6 set-ups x 25 random poses)");
// the model's own skeleton drawn as it is (nothing rebuilt): rest from its bind
(function () {
  var O = makeOrig(); O.scene.updateMatrixWorld(true);
  var sk = new T.Skeleton(O.bones);   // bind = the rest pose
  var mx = 0;
  for (var t = 0; t < 10; t++) {
    O.bones.forEach(function (b, i) { b.quaternion.copy(O.na.bones[i].restQ).multiply(rq(2)); });
    FB.forEach(function (n) { var d = qdiff(C.relOf(sk, n).q, direct(O, n).q); if (d > mx) mx = d; });
  }
  ok(mx < 1e-6, "the model's own skeleton: q_rel from its bind", "worst " + mx.toExponential(2));
})();
// no skeleton kept: a Blender-style frame from the joints. Thighs straight down -> a forward bend about the game's X is euler_x
(function () {
  var O = makeOrig(), G = makeGame(O, false, false, false);
  // straighten the legs: the next joint straight under each thigh
  C.tagRig(G.rig, { userData: {} }, false);
  var t = G.rig.bones[9].userData.lvsCk; ok(t && t.n === "Thigh.L", "no skeleton: Thigh.L still on the game's left thigh");
  var gq = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -2.2);
  G.rig.bones[9].quaternion.copy(gq); G.rig.bones[11].quaternion.copy(gq);
  var r = C.relOf(G.rig.skeleton, "Thigh.L"), e = C.eulerXYZ(r.q);
  var dir = new T.Vector3().subVectors(new T.Vector3().setFromMatrixPosition(G.rig.bones[10].matrixWorld), new T.Vector3().setFromMatrixPosition(G.rig.bones[9].matrixWorld));
  console.log("no skeleton kept: thigh bent forward 2.2 about the game's X -> euler " + e.map(function (x) { return x.toFixed(3); }).join(", ") + " (leg direction " + dir.toArray().map(function (x) { return x.toFixed(2); }).join(", ") + ")");
  ok(Math.abs(e[0] + 2.2) < 0.25, "no skeleton: forward bend reads as euler_x about -2.2");
  var flp = makeGame(O, true, false, false); C.tagRig(flp.rig, { userData: {} }, true);
  ok(flp.rig.bones[11].userData.lvsCk && flp.rig.bones[11].userData.lvsCk.n === "Thigh.L", "no skeleton, flipped: Thigh.L on the game's right");
})();

// ---- 5. sharing the keys with others (sliders, clips): base + automatic, a baked value not doubled
(function () {
  var O = makeOrig(), G = makeGame(O, false, false, true);
  // the model's clips bake Fix_Sq_Groin.L (a morph track with it on: js/08c-nativeanim.js capture)
  var names = []; Object.keys(NAINA).forEach(function (k) { names[NAINA[k]] = k; });
  var vals = new Float32Array(names.length * 2); vals[names.length + NAINA["Fix_Sq_Groin.L"]] = 0.7;
  O.na.clips = [{ name: "Squat", q: [], morph: [{ times: [0, 1], values: vals, names: names }] }];
  var tg = C.tagRig(G.rig, { userData: { nativeAnim: O.na } }, false);
  ok(tg.baked.length === 1 && tg.baked[0] === "Fix_Sq_Groin.L", "the keys the clips bake found", tg.baked);
  var m = G.mesh, inf = m.morphTargetInfluences, gi = NAINA["Fix_Sq_Groin.L"], li = NAINA["Labia_Part"], ai = NAINA["Arm_Raise_L"];
  var R = { info: { render: { frame: 0 } } };
  function frame() { R.info.render.frame++; return C.update(m, R); }
  function bendThighs(a) {
    // the original thighs' own X by a: the game bones get the same world change
    O.bones.forEach(function (b, i) { b.quaternion.copy(O.na.bones[i].restQ); });
    [idxOf("Thigh.L"), idxOf("Thigh.R")].forEach(function (i) { O.bones[i].quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a)); });
    poseBoth2(O, G);
  }
  function poseBoth2(O2, G2) {
    O2.scene.updateMatrixWorld(true);
    var qq = new T.Quaternion(), pp = new T.Vector3(), ss = new T.Vector3(), tgt = [];
    Object.keys(GAME).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
      var oi = idxOf(GAME[k][2]); O2.bones[oi].matrixWorld.decompose(pp, qq, ss);
      tgt[k] = qq.clone().multiply(O2.na.bones[oi].bindWQ.clone().invert()).multiply(G2.bindW[k]);
      var p = GAME[k][1]; G2.rig.bones[k].quaternion.copy(p < 0 ? tgt[k] : tgt[p].clone().invert().multiply(tgt[k]));
    });
  }
  bendThighs(0); var v = frame();
  ok(inf[gi] === 0 && inf[ai] === 0, "rest: Fix_Sq_Groin.L and Arm_Raise_L 0");
  bendThighs(-2.2); v = frame();
  ok(near(inf[gi], 1, 1e-6) && near(v["Fix_Sq_Groin.L"], 1, 1e-6), "deep bend: Fix_Sq_Groin.L 1", "got " + inf[gi]);
  bendThighs(-1.2); v = frame(); var auto = v["Fix_Sq_Groin.L"];
  ok(auto > 0.05 && auto < 0.95 && inf[gi] === auto, "half bend: automatic " + auto.toFixed(3));
  inf[gi] = 0.3; frame();   // a slider sets 0.3 once
  ok(near(inf[gi], 0.3 + auto), "hand-set 0.3 is added: " + inf[gi].toFixed(3));
  bendThighs(-1.6); v = frame();
  ok(near(inf[gi], Math.min(1.5, 0.3 + v["Fix_Sq_Groin.L"])), "...and stays under it as the pose changes: " + inf[gi].toFixed(3));
  inf[gi] = 0.9; bendThighs(-2.2); frame();
  ok(near(inf[gi], 1.5), "hand-set 0.9 + 1: clamped to 1.5");
  inf[gi] = 0; frame(); ok(near(inf[gi], 1), "slider back to 0: automatic only");
  bendThighs(-1.2); v = frame(); auto = v["Fix_Sq_Groin.L"];
  // a clip writes its baked value (what its bones give) every frame, before the draw, as the pose moves
  var autoNow = function () { return C.evaluate("Naina", function (n) { return C.relOf(G.rig.skeleton, n); })["Fix_Sq_Groin.L"]; };
  var bk = [];
  [-1.25, -1.3, -1.35].forEach(function (a) { bendThighs(a); var e = autoNow(); inf[gi] = e + 0.004; frame(); bk.push([e, inf[gi]]); });
  ok(bk.every(function (x) { return Math.abs(x[1] - x[0]) < 1e-9; }), "a clip's baked value (0.004 off) is not doubled, the automatic one is drawn: " + JSON.stringify(bk.map(function (x) { return x.map(function (y) { return +y.toFixed(4); }); })));
  bendThighs(-1.2); frame();
  for (var f2 = 0; f2 < 3; f2++) { inf[gi] = 0; inf[li] = 0.25; frame(); }  // the face writer: 0 for the keys it doesn't drive, a hand value for another
  ok(near(inf[gi], auto), "a writer setting 0 every frame: automatic " + inf[gi].toFixed(3));
  ok(near(inf[li], Math.min(1.5, 0.25 + C.evaluate("Naina", function (n) { return C.relOf(G.rig.skeleton, n); }).Labia_Part)), "a writer setting 0.25 every frame: added");
  // a key the model's clips never bake: a hand value equal to the automatic one is still added
  m.userData = { lvsCkBaked: ["Labia_Part"] }; m._lvsCk = null;
  bendThighs(-1.3); var ag = autoNow(); inf[gi] = ag; frame();
  ok(near(inf[gi], Math.min(1.5, 2 * ag)), "not baked by the clips: a hand value equal to the automatic one adds (" + ag.toFixed(3) + " -> " + inf[gi].toFixed(3) + ")");
  inf[gi] = 0; bendThighs(-1.2); frame(); m.userData = {}; m._lvsCk = null;
  inf[li] = 0.25; frame();
  C.enabled = false; frame();
  ok(inf[gi] === 0 && inf[li] === 0.25, "switched off: the others' values are back (" + inf[gi] + ", " + inf[li] + ")");
  C.enabled = true; frame(); ok(near(inf[gi], auto), "switched on again");
  // a mesh without these keys is never touched
  var plain = { morphTargetDictionary: dictOf(face), morphTargetInfluences: [0.2, 0, 0, 0], skeleton: G.rig.skeleton };
  ok(C.update(plain, R) === null && plain.morphTargetInfluences[0] === 0.2, "a body without these keys: untouched");
})();

// ---- 6. the rig builder is wrapped (every rig the game builds is marked)
LVS.AutoRigger.buildRiggedCharacter({ userData: {} }, null, [], {}, false, {});
ok(built === 1 && LVS.AutoRigger.buildRiggedCharacter._lvsCk, "buildRiggedCharacter wrapped");

if (fails) { console.log(fails + " of " + checks + " FAILED"); process.exit(1); }
console.log("ALL PASS (" + checks + " checks)");
