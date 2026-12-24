/* LVS.Face (js/06g-face.js): a model's own face keys are found by name (ARKit 52, CC3/CC4, Daz Genesis,
   VRoid/VRM, MakeHuman, Mixamo/Fuse, plain words); body keys are never linked.
   Run with: node tests/facekeys.test.cjs (from the game/ folder) */
"use strict";
var fs = require("fs");
global.LVS = {}; global.window = global; global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
global.THREE = new Proxy({}, { get: function () { return function () { return new Proxy({}, { get: function () { return function () {}; } }); }; } });
global.document = { createElement: function () { return { style: {}, addEventListener: function () {} }; }, addEventListener: function () {} };
eval(fs.readFileSync(require("path").join(__dirname, "..", "js", "00c-children.js"), "utf8"));   // 🛡 the child rules (js/06s-sight.js asks them)
eval(fs.readFileSync(require("path").join(__dirname, "..", "js", "06g-face.js"), "utf8"));
var F = LVS.Face, fails = 0;
function show(label, names, expect) {
  var M = F._autoMap(names), got = {};
  Object.keys(M).forEach(function (s) { got[s] = M[s].map(function (t) { return t.k + (t.w !== 1 ? "*" + t.w : "") + (t.neg ? "(-)" : ""); }).join(" + "); });
  var miss = (expect || []).filter(function (s) { return !M[s]; });
  if (miss.length) fails++;
  console.log((miss.length ? "FAIL " : "PASS ") + label + " slots=" + Object.keys(M).length + (miss.length ? " missing " + miss.join(",") : ""));
  if (process.env.V) console.log(JSON.stringify(got, null, 1));
  return M;
}
var CORE = ["jaw", "smile", "smileL", "smileR", "frown", "blinkL", "blinkR", "browUp", "pout", "sneer", "squint", "tongue"];
var arkit = ["eyeBlinkLeft","eyeLookDownLeft","eyeLookInLeft","eyeLookOutLeft","eyeLookUpLeft","eyeSquintLeft","eyeWideLeft","eyeBlinkRight","eyeLookDownRight","eyeLookInRight","eyeLookOutRight","eyeLookUpRight","eyeSquintRight","eyeWideRight","jawForward","jawLeft","jawRight","jawOpen","mouthClose","mouthFunnel","mouthPucker","mouthLeft","mouthRight","mouthSmileLeft","mouthSmileRight","mouthFrownLeft","mouthFrownRight","mouthDimpleLeft","mouthDimpleRight","mouthStretchLeft","mouthStretchRight","mouthRollLower","mouthRollUpper","mouthShrugLower","mouthShrugUpper","mouthPressLeft","mouthPressRight","mouthLowerDownLeft","mouthLowerDownRight","mouthUpperUpLeft","mouthUpperUpRight","browDownLeft","browDownRight","browInnerUp","browOuterUpLeft","browOuterUpRight","cheekPuff","cheekSquintLeft","cheekSquintRight","noseSneerLeft","noseSneerRight","tongueOut"];
show("ARKit 52", arkit, CORE.concat(["angry", "puff", "cheekL", "cheekR", "jawSide", "jawSide-", "jawFwd", "lipsIn", "browOutL", "browOutR", "browInL-"]));
show("ARKit, mesh prefix", arkit.map(function (n) { return "Face." + n; }), CORE);
show("ARKit _L/_R", arkit.map(function (n) { return n.replace(/Left$/, "_L").replace(/Right$/, "_R"); }), CORE);
var cc4 = ["Brow_Raise_Inner_L","Brow_Raise_Inner_R","Brow_Raise_Outer_L","Brow_Raise_Outer_R","Brow_Drop_L","Brow_Drop_R","Brow_Compress_L","Brow_Compress_R","Eye_Blink_L","Eye_Blink_R","Eye_Squint_L","Eye_Squint_R","Eye_Wide_L","Eye_Wide_R","Cheek_Raise_L","Cheek_Raise_R","Cheek_Puff_L","Cheek_Puff_R","Cheek_Suck_L","Cheek_Suck_R","Nose_Sneer_L","Nose_Sneer_R","Nose_Nostril_Dilate_L","Nose_Nostril_Dilate_R","Mouth_Smile_L","Mouth_Smile_R","Mouth_Frown_L","Mouth_Frown_R","Mouth_Pucker_Up_L","Mouth_Pucker_Up_R","Mouth_Pucker_Down_L","Mouth_Pucker_Down_R","Mouth_Roll_In_Upper_L","Mouth_Roll_In_Lower_L","Mouth_Stretch_L","Mouth_Stretch_R","Jaw_Open","Jaw_Forward","Jaw_Backward","Jaw_L","Jaw_R","Tongue_Out","Tongue_Up","Mouth_Close"];
show("CC4", cc4, CORE.concat(["puffL", "puffL-", "flare", "jawSide", "jawFwd", "jawFwd-", "cheekL", "browInL", "browOutR", "lipsIn"]));
var cc3 = ["A01_Brow_Inner_Up","A02_Brow_Down_Left","A03_Brow_Down_Right","A04_Brow_Outer_Up_Left","A05_Brow_Outer_Up_Right","A06_Eye_Look_Up_Left","A14_Eye_Blink_Left","A15_Eye_Blink_Right","A18_Eye_Wide_Left","A16_Eye_Squint_Left","A17_Eye_Squint_Right","A20_Cheek_Puff","A21_Cheek_Squint_Left","A22_Cheek_Squint_Right","A23_Nose_Sneer_Left","A24_Nose_Sneer_Right","A25_Jaw_Open","A26_Jaw_Forward","A27_Jaw_Left","A28_Jaw_Right","A29_Mouth_Funnel","A30_Mouth_Pucker","A31_Mouth_Left","A33_Mouth_Roll_Upper","A34_Mouth_Roll_Lower","A37_Mouth_Close","A38_Mouth_Smile_Left","A39_Mouth_Smile_Right","A40_Mouth_Frown_Left","A41_Mouth_Frown_Right","A50_Mouth_Stretch_Left","T10_Tongue_Out","Merged_Open_Mouth"];
show("CC3 (A01..)", cc3, CORE);
var daz = ["Genesis8Female__eCTRLMouthSmile","Genesis8Female__eCTRLMouthSmileOpen","Genesis8Female__eCTRLEyesClosedL","Genesis8Female__eCTRLEyesClosedR","Genesis8Female__eCTRLEyesClosed","Genesis8Female__eCTRLMouthOpen","Genesis8Female__eCTRLMouthFrown","Genesis8Female__eCTRLBrowUp-DownL","Genesis8Female__eCTRLBrowInnerUp-DownL","Genesis8Female__eCTRLBrowOuterUp-DownR","Genesis8Female__eCTRLNoseWrinkle","Genesis8Female__eCTRLLipsPucker","Genesis8Female__eCTRLCheekCrease-L","Genesis8Female__eCTRLMouthSmileSimpleL","Genesis8Female__eCTRLMouthSmileSimpleR","Genesis8Female__eCTRLEyesSquint","Genesis8Female__eCTRLTongueOut","Genesis8Female__eCTRLCheeksBalloon","Genesis8Female__eCTRLMouthNarrow-Pucker","facs_jnt_JawOpen","facs_bs_MouthSmileSimpleL"];
show("Daz Genesis", daz, ["jaw", "smile", "blinkL", "blinkR", "blink", "frown", "pout", "tongue"]);
var vroid = ["Fcl_ALL_Neutral","Fcl_ALL_Angry","Fcl_ALL_Fun","Fcl_ALL_Joy","Fcl_ALL_Sorrow","Fcl_ALL_Surprised","Fcl_BRW_Angry","Fcl_BRW_Fun","Fcl_BRW_Joy","Fcl_BRW_Sorrow","Fcl_BRW_Surprised","Fcl_EYE_Natural","Fcl_EYE_Angry","Fcl_EYE_Close","Fcl_EYE_Close_R","Fcl_EYE_Close_L","Fcl_EYE_Fun","Fcl_EYE_Joy","Fcl_EYE_Joy_R","Fcl_EYE_Joy_L","Fcl_EYE_Sorrow","Fcl_EYE_Surprised","Fcl_EYE_Spread","Fcl_EYE_Iris_Hide","Fcl_EYE_Highlight_Hide","Fcl_MTH_Close","Fcl_MTH_Up","Fcl_MTH_Down","Fcl_MTH_Angry","Fcl_MTH_Small","Fcl_MTH_Large","Fcl_MTH_Neutral","Fcl_MTH_Fun","Fcl_MTH_Joy","Fcl_MTH_Sorrow","Fcl_MTH_Surprised","Fcl_MTH_SkinFung","Fcl_MTH_SkinFung_R","Fcl_MTH_SkinFung_L","Fcl_MTH_A","Fcl_MTH_I","Fcl_MTH_U","Fcl_MTH_E","Fcl_MTH_O","Fcl_HA_Hide","Fcl_HA_Fung1","Fcl_HA_Short"];
show("VRoid", vroid, ["jaw", "smile", "blinkL", "blinkR", "blink", "angry", "browUp", "frown"]);
var vrm = ["Blink","Blink_L","Blink_R","A","I","U","E","O","Joy","Angry","Sorrow","Fun","LookUp","LookDown"];
show("VRM 0.x presets", vrm, ["blink", "blinkL", "blinkR", "jaw", "smile", "angry", "frown"]);
var mh = ["mouth-open","smile-left","smile-right","eye-blink-left","eye-blink-right","brow-raise","frown-left","frown-right","lips-pucker","nose-sneer-left","cheek-puff","tongue-out"];
show("MakeHuman/MPFB", mh, ["jaw", "smileL", "smileR", "blinkL", "blinkR", "pout", "tongue"]);
var fuse = ["Blink_Left","Blink_Right","BrowsDown_Left","BrowsDown_Right","BrowsIn_Left","BrowsIn_Right","BrowsOuterLower_Left","BrowsUp_Left","BrowsUp_Right","CheekPuff_Left","CheekPuff_Right","EyesWide_Left","Frown_Left","Frown_Right","JawBackward","JawForeward","JawRotateY_Left","Jaw_Down","Jaw_Left","Jaw_Right","Jaw_Up","LowerLipDown_Left","LowerLipIn","MouthDown","MouthNarrow_Left","MouthOpen","MouthUp","MouthWhistle_NarrowAdjust_Left","NoseScrunch_Left","NoseScrunch_Right","Smile_Left","Smile_Right","Squint_Left","Squint_Right","TongueUp","UpperLipIn","UpperLipOut","UpperLipUp_Left"];
show("Mixamo/Fuse", fuse, ["jaw", "smileL", "smileR", "blinkL", "blinkR", "frown", "sneer", "puffL", "squint", "jawFwd"]);
var generic = ["smile","open mouth","Close Eyes","Left Eye Closed","right_eye_closed","Eyebrows Up","Angry","tongue","Kiss"];
show("plain words", generic, ["smile", "jaw", "blinkL", "blinkR", "browUp", "angry", "tongue", "pout"]);
// body keys: never mapped
var body = ["Labia_Tuck","Anus_Open","Vulva_Wide","Breast_Lift","Nipple_Erect","Penis_Up","Genitals_Hide","Belly_In","Glute_Squeeze","Breasts_Smile","Nipples_Blink_L","Vagina_Open_Mouth","Labia_Smile","Anal_Open","Areola_Wide","Testicles_Drop","Clitoris_Up"];
var bm = F._autoMap(body), bk = Object.keys(bm);
if (bk.length) fails++;
console.log((bk.length ? "FAIL " : "PASS ") + "body keys never linked (" + bk.map(function (s) { return s + "=" + bm[s].map(function (t) { return t.k; }); }).join(", ") + ")");
var bodyMark = body.filter(function (n) { return !F.bodyKey(n); });
var bodyOk = bodyMark.filter(function (n) { return !/Belly|Glute/.test(n); });
if (bodyOk.length) fails++;
console.log((bodyOk.length ? "FAIL " : "PASS ") + "body keys hidden from the pick list (not marked: " + bodyMark.join(", ") + ")");
var shapes = []; for (var i = 0; i < 60; i++) shapes.push("Shape_" + ("00" + i).slice(-3));
var sm = Object.keys(F._autoMap(shapes.concat(body, ["EyeLook_Left","EyeLook_Right","EyeLook_Up","EyeLook_Down"])));
console.log((sm.length ? "FAIL " : "PASS ") + "numbered keys map to nothing (" + sm.join(",") + ")"); if (sm.length) fails++;
// 👁 a reaction on a made face (cast / borrowed bodies: js/06g-face.js updateNpc → follow) starts as fast as on
// the bodies with their own keys (js/06s-sight.js faceKeys: the curve itself); the rest keeps its smoothing
eval(fs.readFileSync(require("path").join(__dirname, "..", "js", "06s-sight.js"), "utf8"));
(function () {
  var Si = LVS.Sight, st = { elapsed: 50, player: { x: 0, z: 0 } }; Si.init(st);
  var P = { id: 1, first: "Asha", seed: 3, role: "adult", kind: "woman", x: 0, z: 0, yaw: 0 }, dt = 1 / 60;
  function onset(face, ch, smile) {
    P.sx = null; P.sxP = null; Si.express(P, face, 0.8);
    var Fm = { w: {} }; F.CH.forEach(function (c) { Fm.w[c] = 0; }); if (smile) Fm.w.smile = smile;
    var old = smile || 0, rows = [], peak = 0;
    for (var q = 1; q <= 90; q++) {
      st.elapsed += dt; var w = {}; if (smile) w.smile = smile; Si.faceChannels(P, w);
      var curve = (w.sightCh && w.sightCh[ch]) || 0; F._follow(Fm, w, dt); old += ((w[ch] || 0) - old) * Math.min(1, dt * 9);
      rows.push({ t: q * dt, curve: curve, made: Fm.w[ch], old: old }); peak = Math.max(peak, curve);
    }
    var when = function (key, f) { for (var i = 0; i < rows.length; i++) if (rows[i][key] >= f * peak) return rows[i].t; return 9; };
    return { rows: rows, peak: peak, c50: when("curve", 0.5), m50: when("made", 0.5), o50: when("old", 0.5), c90: when("curve", 0.9), m90: when("made", 0.9), o90: when("old", 0.9) };
  }
  ["surprise:browUp", "shock:jaw", "fear:browInL", "amusement:smile"].forEach(function (fc) {
    var f = fc.split(":"), o = onset(f[0], f[1]), same = Math.abs(o.m50 - o.c50) < 0.02 && Math.abs(o.m90 - o.c90) < 0.02;
    if (!same || !(o.o90 > o.c90 + 0.04)) fails++;
    console.log((same && o.o90 > o.c90 + 0.04 ? "PASS " : "FAIL ") + "made face, " + f[0] + " (" + f[1] + "): 50 % at " + Math.round(o.m50 * 1000) + " ms, 90 % at " + Math.round(o.m90 * 1000) + " ms — as the keyed bodies (" + Math.round(o.c50 * 1000) + " / " + Math.round(o.c90 * 1000) + " ms); with the old smoothing " + Math.round(o.o50 * 1000) + " / " + Math.round(o.o90 * 1000) + " ms");
  });
  // a smile already on (the everyday one) and amusement over it: no dip under it, no jump in a frame
  var a = onset("amusement", "smile", 0.55), dip = a.rows.some(function (r) { return r.made < 0.55 - 1e-6; }), jump = 0;
  a.rows.forEach(function (r, i) { if (i) jump = Math.max(jump, Math.abs(r.made - a.rows[i - 1].made)); });
  var okA = !dip && jump < 0.1; if (!okA) fails++;
  console.log((okA ? "PASS " : "FAIL ") + "the everyday smile stays under the amused one (no dip, at most " + jump.toFixed(3) + " a frame)");
  // anything else still smoothed: a smile switched on doesn't jump in one frame
  var Fs = { w: {} }; F.CH.forEach(function (c) { Fs.w[c] = 0; }); F._follow(Fs, { smile: 0.6 }, dt);
  var okS = Fs.w.smile > 0 && Fs.w.smile < 0.15; if (!okS) fails++;
  console.log((okS ? "PASS " : "FAIL ") + "a mood or the everyday smile keeps its smoothing (" + Fs.w.smile.toFixed(3) + " of 0.6 after one frame)");
})();
if (fails) { console.log(fails + " FAILED"); process.exit(1); }
console.log("ALL PASS");
