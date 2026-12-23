/* LVS.Sight (js/06s-sight.js): real sight — field of view, range by light, walls, inside vs
   outside, attention delay, the face-key allowlist, the AI answer check, children's faces.
   Run with: node tests/sight.test.cjs (from the game/ folder) */
"use strict";
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
var store = {};
global.localStorage = { getItem: function (k) { return store[k] === undefined ? null : store[k]; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
global.THREE = require(path.join(__dirname, "..", "node_modules", "three"));
function load(f) { eval(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8")); }
load("00c-children.js"); load("03-physics.js");
load("06s-sight.js");
var S = LVS.Sight, fails = 0, n = 0;
function ok(cond, label, extra) { n++; if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (extra !== undefined ? "  " + JSON.stringify(extra) : "")); }

// a tiny city: one building 10 x 10 m at x 20..30, z -5..5, its four walls; the clock; the player
var B = { minX: 20, maxX: 30, minZ: -5, maxZ: 5, label: "Shop" };
LVS.City = { buildingAt: function (x, z) { return x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ ? B : null; } };
var PH = LVS.Physics;
PH.addRect(20, 30, -5, -4.85, "building", 0); PH.addRect(20, 30, 4.85, 5, "building", 0);
PH.addRect(20, 20.15, -5, 5, "building", 0); PH.addRect(29.85, 30, -5, 5, "building", 0);
var bench = PH.addRect(-20.5, -19.5, 9, 11, "building", 0); bench.furn = 1;                 // furniture: seen past
PH.addRect(-30.5, -29.5, -11, 11, "building", 0.45);                                         // a low kerb wall: seen over
LVS.Population = { clock: { min: 12 * 60, day: 1 } };
var st = { elapsed: 100, player: { x: 0, z: 10, y: 0, yaw: 0, lv: 0 } };
LVS.State = { state: st };
S.init(st);
function tick(dt) { st.elapsed += dt || 1; }
function R(x, z, yaw, o) { var r = Object.assign({ id: Math.random(), first: "Asha", name: "Asha Rao", x: x, z: z, y: 0, yaw: yaw, seed: 3, role: "adult", kind: "woman" }, o || {}); r.inside = LVS.City.buildingAt(x, z); return r; }
function at(x, z) { st.player.x = x; st.player.z = z; tick(); }
function clock(h) { LVS.Population.clock.min = h * 60; tick(); }

// --- field of view (yaw 0 = facing +z)
at(0, 10);
var front = S.canSee(R(0, 0, 0), "player");
ok(front.seen && front.how === "clear", "in front, 10 m, day: seen clearly", front.how);
var behind = S.canSee(R(0, 0, Math.PI), "player");
ok(!behind.seen, "behind them (they face away), 10 m: not seen", behind.how);
var side = S.canSee(R(0, 0, Math.PI / 2 + 0.75), "player");                   // ~ 133° off: behind-ish
ok(!side.seen, "133° off to the side: not seen");
at(6, 4); var peri = S.canSee(R(0, 0, 0), "player");                           // ~56°… clear
at(8, 2); var gl = S.canSee(R(0, 0, 0), "player");                             // ~76°, 8.2 m: peripheral glimpse
ok(peri.how === "clear", "56° off, 7 m: clear", Math.round(peri.angle));
ok(gl.seen && gl.how === "glimpse", "76° off, 8 m: a glimpse out of the corner of the eye", [Math.round(gl.angle), gl.how]);
at(18, 4); var glFar = S.canSee(R(0, 0, 0), "player");
ok(!glFar.seen, "76° off but 18 m (past half the range): not seen", [Math.round(glFar.angle), +glFar.d.toFixed(1)]);
at(0, -1.2); var close = S.canSee(R(0, 0, 0), "player");
ok(close.seen && close.how === "glimpse", "right behind them, 1.2 m: felt / glimpsed", close.how);
at(0, -6); var loud = S.canSee(R(0, 0, 0), "player", { loud: 12 });
ok(!loud.seen && loud.how === "heard", "behind them but loud (12 m): heard, not seen", loud.how);

// --- range by light
var far = R(-60, 0, 0, { seed: 5 });
at(-60, 20); clock(12); var day20 = S.canSee(far, "player");
clock(23); var night20 = S.canSee(far, "player");
at(-60, 7); var night7 = S.canSee(far, "player");
ok(day20.seen, "20 m away at noon: seen", day20.range);
ok(!night20.seen, "20 m away at 23:00 off the lit street: not seen", night20.range);
ok(night7.seen, "7 m away at 23:00: seen", night7.light);
at(-60, 24); clock(12); ok(S.canSee(far, "player").seen, "24 m by day: seen"); at(-60, 27); ok(!S.canSee(far, "player").seen, "27 m by day: too far");
clock(19); var dusk = S.light(-60, 0, null); ok(dusk.range < 25 && dusk.range > 8, "dusk: shorter range", dusk);
clock(23); ok(S.light(0, 0, null).range > S.light(-60, 0, null).range, "at night the lit main street sees further", [S.light(0, 0, null).range, S.light(-60, 0, null).range]);
ok(S.light(25, 0, B).range >= 14, "indoors with lights on: 14 m", S.light(25, 0, B).range);
clock(12);

// --- walls and buildings
var outW = R(10, 0, Math.PI / 2);                                              // west of the shop, facing +x (east)
at(35, 0); var thru = S.canSee(outW, "player");                                 // player east of the shop: the shop between
ok(!thru.seen, "the shop's two walls between them: not seen (both outside)", thru.d);
at(15, 0); ok(S.canSee(outW, "player").seen, "nothing between: seen");
at(25, 0); var inside = S.canSee(outW, "player");
ok(!inside.seen, "you inside the shop, they outside: not seen", inside.how);
var inR = R(22, 0, Math.PI / 2); at(27, 0);
ok(S.canSee(inR, "player").seen, "both inside the same shop, nothing between: seen");
st.player.lv = 1; tick(); ok(!S.canSee(inR, "player").seen, "you upstairs, they downstairs: not seen"); st.player.lv = 0;
PH.addRect(24.4, 24.6, -5, 5, "building", 0); tick();                          // an inside wall
ok(!S.canSee(inR, "player").seen, "an inside wall between rooms: not seen");
var benchR = R(-20, 5, 0); at(-20, 14);
ok(S.canSee(benchR, "player").seen, "a bench (furniture) between: seen past it");
var kerbR = R(-35, 0, Math.PI / 2); at(-25, 0);
ok(S.canSee(kerbR, "player").seen, "a low wall (0.45 m) between: seen over it");
var asleep = R(0, 0, 0, { act: "sleep", state: "stay" }); at(0, 5);
ok(!S.canSee(asleep, "player").seen, "asleep: sees nothing");

// --- attention: a glance first, the reaction after a reaction time; faster if already looking
at(0, 8);
var A = R(0, 0, 0, { seed: 11 }), t0 = st.elapsed;
var first = S.notice(A, "k", "player", t0);
ok(first === null && A.sightLook && A.sightLook.T === "player", "first sight: a glance, no reaction yet");
st.elapsed = t0 + 1.5; var later = S.notice(A, "k", "player", st.elapsed);
ok(later && later.seen, "after the reaction time: they react");
var Bk = R(0, 0, 0, { seed: 11 }), Cg = R(0, 0, 1.25, { seed: 11 }); tick();
S.notice(Bk, "k", "player", st.elapsed); S.notice(Cg, "k", "player", st.elapsed);
ok(Bk._ntc.k.due - Bk._ntc.k.t0 < Cg._ntc.k.due - Cg._ntc.k.t0, "already looking straight at it: reacts sooner than from the corner of the eye",
  [+(Bk._ntc.k.due - Bk._ntc.k.t0).toFixed(2), +(Cg._ntc.k.due - Cg._ntc.k.t0).toFixed(2)]);
var Bh = R(0, 0, Math.PI); tick(); ok(S.notice(Bh, "k", "player", st.elapsed) === null && !Bh.sightLook, "facing away: no glance, no reaction");

// --- off: the module still answers (callers use the old rule)
S.setOn(false); ok(!S.on() && store["lvs-sight"] === "off", "the toggle turns it off (kept)"); S.setOn(true); ok(S.on(), "and on again");

// --- 🛡 the shape key allowlist
var bad = ["Breast_Lift", "Breast_Smile_L", "Breasts_Size", "Nipple_Erect", "Nipples_Blink_L", "Labia_Smile", "Labia_Tuck", "Vulva_Wide", "Vagina_Open_Mouth", "Glute_Squeeze", "Glutes_Lift_R",
  "Fix_Sq_Groin.L", "Fix_Cr_ThighSpike", "Fix_Sq_Glute.R", "Fix_Eye_Corner", "Anus_Open", "Anal_Mouth", "Groin", "Groin_Bulge", "Body_Morph_Fat", "Body_Morph_Smile", "Belly_In", "Hips_Wide", "Butt_Cheek_L",
  "Penis_Up", "Testicles_Drop", "Clitoris_Up", "Areola_Wide", "Genitals_Hide", "pJCMThighFwd_57_L", "Genesis8Female__pJCMNeckBack_27", "Pubic_Hair", "Crotch_Smooth", "Chest_Out", "Torso_Twist",
  "Thigh_Gap", "Waist_Small", "Leg_Long", "Arm_Bulge", "Shoulder_Up", "Neck_Long", "MouthOnNipple", "Smile_Breast", "Eye_Breast", "Cheek_Glute", "", "Key 1", "Basis", "Shape_003", "Fat", "Pregnant"];
var good = ["JawOpen", "MouthSmile_L", "MouthSmile_R", "EyeBlink_L", "EyeWide_R", "EyeSquint_L", "BrowInnerUp", "BrowDown_L", "BrowOuterUp_R", "NoseSneer_L", "CheekSquint_R", "UpperLipUp",
  "LowerLipDown", "MouthStretch_L", "MouthPucker", "Happy", "BigSmile", "Sad", "Angry", "Surprise", "Fear", "Disgust", "Contempt", "Smirk", "Wink_L", "Blink", "Kiss", "Pout", "Thinking",
  "V_aa", "V_PP", "EyeLook_Left", "EyeLook_Down", "TongueOut", "Breath", "Body.Breath", "eyeWideLeft", "browInnerUp", "jawOpen", "mouthFrownRight", "cheekPuff", "noseSneerLeft",
  "Face.mouthSmileLeft", "A25_Jaw_Open", "Genesis8Female__eCTRLMouthSmile", "Fcl_MTH_A", "Fcl_BRW_Angry", "Brow_Raise_Inner_L", "Eye_Blink_R", "Mouth_Smile_L", "Cheek_Raise_L", "Nose_Sneer_R"];
var badIn = bad.filter(function (k) { return S.allowKey(k); }), goodOut = good.filter(function (k) { return !S.allowKey(k); });
ok(!badIn.length, "intimate, body-shape and corrective keys are refused (" + bad.length + " names)", badIn);
ok(!goodOut.length, "face, eye-look, viseme and Breath keys are allowed (" + good.length + " names)", goodOut);
var w = { Breast_Lift: 1, JawOpen: 0.5, Fix_Sq_Groin_L: 1, Labia_Tuck: 1, Breath: 0.3 }; S.filterKeys(w);
ok(Object.keys(w).join(",") === "JawOpen,Breath", "filterKeys keeps only allowed keys", Object.keys(w));

// the women's bodies: an expression drives only allowed keys that the model has
var names = ["JawOpen", "EyeWide_L", "EyeWide_R", "BrowInnerUp", "Surprise", "BrowOuterUp_L", "BrowOuterUp_R", "Breast_Lift", "Nipple_Erect", "Fix_Sq_Groin.L", "Breath", "Disgust", "NoseSneer_L", "NoseSneer_R", "UpperLipUp", "Fear", "EyeBlink_L", "Blink", "Happy", "MouthSmile_L"];
LVS.Women = { names: function () { return names; } };
var root = { userData: {} }, W = R(0, 0, 0);
var all = {};
S.FACES.forEach(function (f) {
  W.sx = null; S.express(W, f, 1); st.elapsed += 0.8;
  var wk = {}; S.faceKeys(W, root, wk);
  Object.keys(wk).forEach(function (k) { all[k] = 1; });
});
var drove = Object.keys(all), wrong = drove.filter(function (k) { return !S.allowKey(k) || names.indexOf(k) < 0; });
ok(drove.length > 6 && !wrong.length, "every expression drives only allowed keys the model has", drove);
W.sx = null; S.express(W, "surprise", 1); st.elapsed += 0.4; var sw = {}; S.faceKeys(W, root, sw);
ok(sw.EyeWide_L > 0.3 && sw.BrowInnerUp > 0.3 && sw.JawOpen > 0.1 && sw.Surprise > 0.05 && sw.Surprise < 0.3, "surprise: eyes wider, brows up, jaw a little open (the mood key only a touch)", sw);
W.sx = null; S.express(W, "fear", 1); st.elapsed += 0.5; var fo = S.faceKeys(W, root, {}); ok(fo.puffed, "fear: breathing faster");
// blending: in, a peak, down to what lingers, then gone
W.sx = null; W.sxP = null; var tA = st.elapsed; S.express(W, "disgust", 1); var lv = [], gD = W.sx.g, PD = W.sx.P;
[0.05, PD.on + 0.05, PD.on + PD.apex + PD.fall + 0.1, W.sx.end + 0.1].forEach(function (dt) { st.elapsed = tA + dt; lv.push(+(S.level(W) / gD).toFixed(2)); });
ok(lv[0] > 0 && lv[0] < 0.5 && lv[1] > 0.9 && lv[2] > 0.2 && lv[2] < 0.45 && lv[3] === 0 && W.sx === null, "blends in, peaks, softens to what lingers, then back to their own face", lv);
var mc = {}; W.sx = null; S.express(W, "anger", 0.8); st.elapsed += 0.6; S.faceChannels(W, mc);
ok(mc.angry > 0.3 && mc.angry < 0.85 && mc.furrow > 0.2 && mc.sight === true, "the made face's channels (anger: angry brows, furrow)", mc);

// --- 🙂 natural faces: real peaks, real timing, blending, people differ, children softer
var NAINA = ["EyeLook_Left", "EyeLook_Right", "EyeLook_Up", "EyeLook_Down", "JawOpen", "EyeBlink_L", "EyeWide_L", "EyeSquint_L", "MouthSmile_L", "MouthFrown_L", "MouthStretch_L", "BrowOuterUp_L", "BrowDown_L", "NoseSneer_L", "CheekSquint_L",
  "EyeBlink_R", "EyeWide_R", "EyeSquint_R", "MouthSmile_R", "MouthFrown_R", "MouthStretch_R", "BrowOuterUp_R", "BrowDown_R", "NoseSneer_R", "CheekSquint_R", "BrowInnerUp", "MouthPucker", "MouthClose", "UpperLipUp",
  "LowerLipDown", "LowerLipTuck", "TongueOut", "Happy", "BigSmile", "Sad", "Angry", "Surprise", "Fear", "Disgust", "Contempt", "Smirk", "Wink_L", "Wink_R", "Blink", "Kiss", "Pout", "Thinking", "Tease", "Breath"];
LVS.Women = { names: function (r) { return r && r.userData.all ? NAINA : names; } };
var NR = { userData: { all: 1 } };
function keysAt(P, f, i, dt, rt) { P.sx = null; P.sxP = null; var t0 = st.elapsed; S.express(P, f, i); st.elapsed = t0 + dt; var w = {}; S.faceKeys(P, rt || NR, w); return w; }
// a reaction's curve, sampled at 60 fps: [{t, w}]
function curve(P, f, i, secs) {
  P.sx = null; P.sxP = null; var t0 = st.elapsed; S.express(P, f, i); var out = [];
  for (var q = 0; q <= secs * 60; q++) { st.elapsed = t0 + q / 60; var w = {}; S.faceKeys(P, NR, w); out.push({ t: q / 60, w: w, live: !!P.sx }); }
  return out;
}
function peakOf(c, k) { var m = 0, at = 0; c.forEach(function (s) { if ((s.w[k] || 0) > m) { m = s.w[k]; at = s.t; } }); return { v: m, t: at }; }
function ppl(n, o) { var a = []; for (var q = 0; q < n; q++) a.push(R(0, 0, 0, Object.assign({ seed: 10 + q * 3.17 }, o || {}))); return a; }
var P0 = R(0, 0, 0, { seed: 21 });
// realistic peaks: an everyday surprise (0.75) shows eyes a little wider, nothing like the whole key
var surP = ppl(30).map(function (P) { var c = curve(P, "surprise", 0.75, 1.0); return peakOf(c, "EyeWide_L").v; });
var avgS = surP.reduce(function (a, b) { return a + b; }, 0) / surP.length, inS = surP.filter(function (v) { return v >= 0.22 && v <= 0.5; }).length;
ok(avgS > 0.28 && avgS < 0.45 && inS >= 27, "an everyday surprise: eyes wider by ~0.25-0.45 (not the whole key)", { avg: +avgS.toFixed(2), inRange: inS + "/30", min: +Math.min.apply(null, surP).toFixed(2), max: +Math.max.apply(null, surP).toFixed(2) });
var cS = curve(P0, "surprise", 0.75, 1.0), cK = curve(P0, "shock", 1, 1.4);
ok(peakOf(cS, "BrowInnerUp").v > 0.25 && peakOf(cS, "JawOpen").v > 0.06 && peakOf(cS, "JawOpen").v < 0.25, "surprise: brows up and the jaw only slightly open", { brow: +peakOf(cS, "BrowInnerUp").v.toFixed(2), jaw: +peakOf(cS, "JawOpen").v.toFixed(2) });
ok(peakOf(cK, "EyeWide_L").v > 0.55 && peakOf(cK, "JawOpen").v > 0.3, "a real shock is big: eyes wide, mouth open", { eye: +peakOf(cK, "EyeWide_L").v.toFixed(2), jaw: +peakOf(cK, "JawOpen").v.toFixed(2) });
var mx = 0, mxk = "";
ppl(20).forEach(function (P) { S.FACES.forEach(function (f) { if (f === "shock") return; curve(P, f, 0.8, 1.6).forEach(function (s) { for (var k in s.w) if (k !== "Blink" && s.w[k] > mx) { mx = s.w[k]; mxk = f + " " + k; } }); }); });
ok(mx < 0.85, "no everyday reaction (intensity 0.8, all but shock, 20 people) drives a key past 0.85", { max: +mx.toFixed(2), at: mxk });
// the intensity picks how much shows, on a natural range: subtle at 0, strong at 1, always in order
var g0 = keysAt(P0, "surprise", 0, 0.3).BrowInnerUp, g5 = keysAt(P0, "surprise", 0.5, 0.3).BrowInnerUp, g1 = keysAt(P0, "surprise", 1, 0.3).BrowInnerUp;
ok(g0 > 0.05 && g0 < g5 && g5 < g1 && g0 / g1 < 0.4, "intensity 0..1 onto a natural range (0: subtle, 1: strong)", [+g0.toFixed(2), +g5.toFixed(2), +g1.toFixed(2)]);
// real timing: a start is fast, a smile comes on slower
var pS = peakOf(cS, "EyeWide_L"), at90 = cS.filter(function (s) { return (s.w.EyeWide_L || 0) >= 0.9 * pS.v; })[0].t;
var cA = curve(P0, "amusement", 0.75, 2.0), pA = peakOf(cA, "MouthSmile_L"), a90 = cA.filter(function (s) { return (s.w.MouthSmile_L || 0) >= 0.9 * pA.v; })[0].t;
ok(at90 >= 0.08 && at90 <= 0.25, "surprise: the eyes are up within ~0.1-0.25 s", at90.toFixed(2));
var cF = curve(P0, "fear", 0.75, 1.0), pF = peakOf(cF, "BrowInnerUp"), f90 = cF.filter(function (s) { return (s.w.BrowInnerUp || 0) >= 0.9 * pF.v; })[0].t;
ok(f90 >= 0.1 && f90 <= 0.3, "fear: up within ~0.1-0.3 s", f90.toFixed(2));
ok(a90 >= 0.35 && a90 <= 0.8, "a smile comes on slower (~0.4-0.8 s)", a90.toFixed(2));
// a genuine smile: the cheeks lift and the eyes narrow with it, a beat after the mouth
var cAt = function (t) { return cA[Math.round(t * 60)].w; }, early = cAt(0.25), peakA = cAt(a90 + 0.3);
ok(peakA.CheekSquint_L > 0.15 && peakA.EyeSquint_L > 0.08 && peakA.MouthSmile_L > 0.25, "a real smile: mouth corners, cheeks up, eyes narrow", peakA);
ok(early.CheekSquint_L / early.MouthSmile_L < peakA.CheekSquint_L / peakA.MouthSmile_L, "the cheeks follow the mouth a beat later", [+(early.CheekSquint_L / early.MouthSmile_L).toFixed(2), +(peakA.CheekSquint_L / peakA.MouthSmile_L).toFixed(2)]);
var dW = keysAt(P0, "disgust", 0.8, 0.6);
ok(dW.NoseSneer_L > 0.2 && dW.UpperLipUp > 0.15 && dW.BrowDown_L > 0.1, "disgust: the nose wrinkles, the upper lip lifts, brows down", dW);
var wW = keysAt(P0, "worried", 0.3, 0.6);
ok(wW.BrowInnerUp > 0.15 && wW.BrowInnerUp < 0.45 && wW.MouthStretch_L > 0.05 && (wW.EyeWide_L || 0) < 0.3, "worry (fear, a little): inner brows up, lips drawn a touch, eyes hardly wider", wW);
// a short peak, a gradual decay to a softer lingering face, then neutral, never a jump
var cL = curve(P0, "surprise", 0.75, 5), Xs = (P0.sx = null, S.express(P0, "surprise", 0.75), P0.sx), Pp = Xs.P;
var vAt = function (t) { return cL[Math.min(cL.length - 1, Math.round(t * 60))].w.EyeWide_L || 0; }, apexEnd = Pp.on + Pp.apex;
ok(Pp.apex > 0.2 && Pp.apex < 0.8, "surprise: a short peak (0.2-0.8 s)", +Pp.apex.toFixed(2));
var mid = vAt(apexEnd + Pp.fall * 0.5), ling = vAt(apexEnd + Pp.fall + Pp.stay * 0.5);
ok(mid < pS.v && mid > ling && ling > 0.1 * pS.v && ling < 0.4 * pS.v, "then down gradually to a softer lingering face", [+pS.v.toFixed(2), +mid.toFixed(2), +ling.toFixed(2)]);
var jump = 0; ["EyeWide_L", "BrowInnerUp", "JawOpen"].forEach(function (k) { var pk = peakOf(cL, k).v; for (var q = 1; q < cL.length; q++) jump = Math.max(jump, Math.abs((cL[q].w[k] || 0) - (cL[q - 1].w[k] || 0)) / pk); });
var lastLive = cL.filter(function (s) { return s.live; }).pop().t;
ok(jump < 0.3, "no snapping: no frame (60 fps) moves a key 30 % of its peak, even at the fast onset", +jump.toFixed(3));
ok(lastLive > 2.2 && lastLive < 4.8 && !cL[cL.length - 1].live && Object.keys(cL[cL.length - 1].w).length === 0, "back to their own face in ~2.5-4.5 s", lastLive.toFixed(2));
// blinks go on: held while startled, one as it lets go, the usual ones after
P0.sx = null; S.express(P0, "surprise", 0.75); var tb = st.elapsed, sxb = P0.sx;
st.elapsed = tb + 0.1; var stare1 = S.staring(P0); st.elapsed = tb + sxb.P.on + sxb.P.apex + 0.3; var stare2 = S.staring(P0);
var bl = 0; for (var q = 0; q < 60; q++) { st.elapsed = tb + sxb.blinkAt - 0.1 + q / 120; var wb = {}; S.faceKeys(P0, NR, wb); bl = Math.max(bl, wb.Blink || 0); }
ok(stare1 && !stare2 && bl > 0.8, "blinks: held for the startled moment, a blink as it lets go, then as usual", [stare1, stare2, +bl.toFixed(2)]);
// a little lopsided, not much
var aw = keysAt(P0, "surprise", 0.75, 0.3), asy = Math.abs(aw.EyeWide_L - aw.EyeWide_R) / Math.max(aw.EyeWide_L, aw.EyeWide_R);
var asyAll = ppl(20).map(function (P) { var w = keysAt(P, "amusement", 0.7, 1.0); return Math.abs(w.MouthSmile_L - w.MouthSmile_R) / Math.max(w.MouthSmile_L, w.MouthSmile_R); });
ok(Math.max.apply(null, asyAll) < 0.22 && asyAll.filter(function (v) { return v > 0.02; }).length >= 8, "left and right differ a little (under ~20 %)", { max: +Math.max.apply(null, asyAll).toFixed(2), surprise: +asy.toFixed(2) });
// blending: a new face doesn't snap the last one away
P0.sx = null; P0.sxP = null; S.express(P0, "amusement", 0.8); st.elapsed += 1.0; var bw = {}; S.faceKeys(P0, NR, bw);
S.express(P0, "surprise", 0.75); st.elapsed += 1 / 60; var bw2 = {}; S.faceKeys(P0, NR, bw2); st.elapsed += 1.0; var bw3 = {}; S.faceKeys(P0, NR, bw3);
ok(bw2.MouthSmile_L > 0.75 * bw.MouthSmile_L && bw2.EyeWide_L > 0 && !(bw3.MouthSmile_L > 0.02) && bw3.BrowInnerUp > 0, "one face blends into the next (the smile fades as surprise comes in)", [+bw.MouthSmile_L.toFixed(2), +bw2.MouthSmile_L.toFixed(2), +(bw3.MouthSmile_L || 0).toFixed(2)]);
P0.sx = null; P0.sxP = null; S.express(P0, "fear", 0.8); st.elapsed += 0.5; var cw = {}; S.faceKeys(P0, NR, cw); S.express(P0, "calm", 0); st.elapsed += 1 / 60; var cw2 = {}; S.faceKeys(P0, NR, cw2); st.elapsed += 1.2; var cw3 = {}; S.faceKeys(P0, NR, cw3);
ok(cw2.BrowInnerUp > 0.8 * cw.BrowInnerUp && !cw3.BrowInnerUp, "calm: the face relaxes, it doesn't snap", [+cw.BrowInnerUp.toFixed(2), +cw2.BrowInnerUp.toFixed(2), cw3.BrowInnerUp || 0]);
P0.sx = null; P0.sxP = null; S.express(P0, "amusement", 0.5); st.elapsed += 1.5; var r1 = S.level(P0); S.express(P0, "amusement", 0.9); st.elapsed += 1 / 60; var r2 = S.level(P0);
ok(r2 >= r1 * 0.95, "the same face again goes on from where it is (no dip back to nothing)", [+r1.toFixed(2), +r2.toFixed(2)]);
S.express(P0, "amusement", 0.1); st.elapsed += 1 / 60; var r3 = S.level(P0);
ok(r3 >= r2 * 0.95, "…and a weaker one doesn't pull it down at once", [+r2.toFixed(2), +r3.toFixed(2)]);
// the everyday smile gives way smoothly
var sm = { Happy: 0.4, MouthSmile_L: 0.22, MouthSmile_R: 0.22 }; P0.sx = null; P0.sxP = null; S.express(P0, "fear", 0.7); st.elapsed += 0.02; S.faceKeys(P0, NR, sm);
var sm2 = { Happy: 0.4, MouthSmile_L: 0.22, MouthSmile_R: 0.22 }; st.elapsed += 0.6; S.faceKeys(P0, NR, sm2);
ok(sm.Happy > 0.3 && sm2.Happy < 0.15, "their everyday smile fades as another face comes in (not cut at once)", [+sm.Happy.toFixed(2), +sm2.Happy.toFixed(2)]);
// people differ: by who they are, their age, mood and bravery
var pk = ppl(30).map(function (P) { return keysAt(P, "surprise", 0.75, 0.3).EyeWide_L; });
ok(Math.max.apply(null, pk) / Math.min.apply(null, pk) > 1.3, "the same surprise differs from person to person", [+Math.min.apply(null, pk).toFixed(2), +Math.max.apply(null, pk).toFixed(2)]);
var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
var adultsG = ppl(20).map(function (P) { return S.persona(P).e; }), eldersG = ppl(20, { role: "elder" }).map(function (P) { return S.persona(P).e; });
ok(avg(eldersG) < avg(adultsG), "older faces move less", [+avg(adultsG).toFixed(2), +avg(eldersG).toFixed(2)]);
var happyP = R(0, 0, 0, { seed: 31, brain: { chatty: 0.5, bravery: 0.5, plan: { mood: "cheerful" } } }), sadP = R(0, 0, 0, { seed: 31, brain: { chatty: 0.5, bravery: 0.5, plan: { mood: "worried" } } });
var hs = keysAt(happyP, "amusement", 0.7, 1.0).MouthSmile_L, ss = keysAt(sadP, "amusement", 0.7, 1.0).MouthSmile_L;
ok(hs > ss * 1.25, "in a cheerful mood they smile more than when worried", [+hs.toFixed(2), +ss.toFixed(2)]);
LVS.Brain = { bravery: function (O) { return O.brain.bravery * 1.6; } };
var braveP = R(0, 0, 0, { seed: 31, brain: { chatty: 0.5, bravery: 1 } }), timidP = R(0, 0, 0, { seed: 31, brain: { chatty: 0.5, bravery: 0 } });
var bf = keysAt(braveP, "fear", 0.8, 0.5).BrowInnerUp, tf = keysAt(timidP, "fear", 0.8, 0.5).BrowInnerUp;
var talkP = R(0, 0, 0, { seed: 31, brain: { chatty: 1, bravery: 0.5 } }), quietP = R(0, 0, 0, { seed: 31, brain: { chatty: 0, bravery: 0.5 } });
ok(tf > bf * 1.15 && S.persona(talkP).e > S.persona(quietP).e, "the timid show more fear than the brave; outgoing people show more", [+tf.toFixed(2), +bf.toFixed(2)]);
delete LVS.Brain;
// children: their few faces, a little softer, never more
var kids = ppl(20, { role: "kid", kind: "boy", age: 9 }), kmax = 0, kfaces = {};
kids.forEach(function (K) { S.FACES.forEach(function (f) { K.sx = null; K.sxP = null; if (S.express(K, f, 1)) { kfaces[K.sx.n] = 1; kmax = Math.max(kmax, K.sx.g); } }); });
ok(kmax <= S.KID_GAIN + 1e-9 && Object.keys(kfaces).every(function (f) { return S.KID_FACES.indexOf(f) >= 0; }), "a child: only their faces, at most " + S.KID_GAIN * 100 + " % of a strong reaction", { gain: +kmax.toFixed(2), faces: Object.keys(kfaces) });
var kw = keysAt(kids[0], "shock", 1, 0.3), kwBad = Object.keys(kw).filter(function (k) { return !S.allowKey(k); });
ok(!kwBad.length && kw.EyeWide_L < 0.5 && !kw.MouthStretch_L, "a child's shock is a plain surprise, on face keys only", kw);
// still only face keys, whatever blends
var allK = {}; ppl(5).forEach(function (P) { ["amusement", "shock", "disgust", "fear", "embarrassment"].forEach(function (f) { S.express(P, f, 1); st.elapsed += 0.3; var w = {}; S.faceKeys(P, NR, w); for (var k in w) allK[k] = 1; }); });
ok(Object.keys(allK).every(function (k) { return S.allowKey(k) && NAINA.indexOf(k) >= 0 && k !== "Breath"; }), "blended faces drive only allowed face keys (never Breath or body keys)", Object.keys(allK));
// cost: a crowd of faces each frame
var crowd = ppl(60); crowd.forEach(function (P, q) { S.express(P, S.FACES[q % 8], 0.7); });
var tc = Date.now(); for (var fr = 0; fr < 300; fr++) { st.elapsed += 1 / 60; crowd.forEach(function (P) { var w = {}; S.faceKeys(P, NR, w); S.head(P); S.baseFace(P); }); }
var per = (Date.now() - tc) / (300 * 60) * 1000;
ok(per < 20, "cheap: a face per person per frame in microseconds", per.toFixed(2) + " µs");

// --- children: simple faces only, nothing for someone undressed
var kid = R(0, 0, 0, { role: "kid", kind: "girl", age: 8 });
ok(S.facesFor(kid).join() === "surprise,amusement,fear,curiosity,calm", "a child's face list", S.facesFor(kid));
ok(S.express(kid, "disgust", 1) === false && !kid.sx, "a child never shows disgust");
ok(S.express(kid, "anger", 1) === false && S.express(kid, "embarrassment", 1) === false, "…nor anger or embarrassment");
S.express(kid, "shock", 1); ok(kid.sx && kid.sx.n === "surprise", "shock becomes plain surprise for a child");
kid.sx = null; ok(S.express(kid, "surprise", 1, { bare: true, away: true }) === false && !kid.sx && kid.sightAway > st.elapsed, "a child seeing someone undressed: no face, they just look away");
var kv = S.validate({ action: "keep_watching", face: "disgust", intensity: 1 }, kid);
ok(kv.valid && kv.face === null, "an AI answer can't give a child a face outside their list", kv.face);

// --- the AI's answer
var v1 = S.validate({ action: "walk_over", face: "surprised", intensity: 3, move: "wave", say: "Arre!" }, W);
ok(v1.valid && v1.action === "walk_over" && v1.face === "surprise" && v1.intensity === 1 && v1.move === "wave", "a good answer: kept (intensity clamped to 1)", v1);
ok(S.validate({ action: "teleport", face: "fear" }, W).valid === false, "an unknown action: refused (scripted instead)");
ok(S.validate({ action: { x: 1 } }, W).valid === false && S.validate(null, W).valid === false && S.validate("run", W).valid === false, "not an answer at all: refused");
var v2 = S.validate({ action: "look_away", face: "Breast_Lift", intensity: -2 }, W);
ok(v2.valid && v2.face === null && v2.intensity === 0, "a shape key name as the face: refused (the scripted face), intensity clamped to 0", v2);
var v3 = S.validate({ action: "look_away", face: { Nipple_Erect: 1, JawOpen: 1 }, keys: { Labia_Tuck: 1 } }, W);
ok(v3.face === null && !("keys" in v3), "free key names in any form are never passed on", v3);
ok(S.validate({ action: "gesture", move: "hump" }, W).valid === false, "a gesture outside the fixed list: refused");
ok(S.validate({ action: "gesture", move: "Shake Head" }, W).move === "shake_head", "a gesture from the list is kept");
ok(S.validate({ action: "say", say: "" }, W).action === "none", "say with nothing to say: none");
ok(S.validate({ action: "run_away" }, W).action === "run" && S.validate({ action: "stare" }, W).action === "keep_watching", "the old action names still work");
ok(S.validate({ action: "none", intensity: "abc" }, W).intensity === 0.6, "an unreadable intensity: 0.6");

// --- the words the AI gets
at(-3, 6); var ws = S.words(S.canSee(R(0, 0, 0), "player"));
ok(/in front of you, a little to your right, 7 m away; you see it clearly, in broad daylight/.test(ws), "what the AI is told", ws);

// --- cost: checks are cached for 0.3 s per observer and target
var C = R(0, 0, 0); at(0, 6); var before = S.stats().checks;
for (var i = 0; i < 50; i++) S.canSee(C, "player");
ok(S.stats().checks - before === 1, "50 asks in the same moment: 1 check", S.stats().checks - before);
var t1 = Date.now(), k2 = 0; for (var j = 0; j < 3000; j++) { st.elapsed += 0.31; S.canSee(C, "player"); k2++; }
console.log("      3000 uncached checks with walls: " + (Date.now() - t1) + " ms");

console.log((fails ? "FAILED " + fails : "ALL PASSED") + " (" + n + " checks)");
process.exit(fails ? 1 : 0);
