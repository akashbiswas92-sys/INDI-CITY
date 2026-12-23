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
load("03-physics.js");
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
W.sx = null; S.express(W, "surprise", 1); st.elapsed += 0.8; var sw = {}; S.faceKeys(W, root, sw);
ok(sw.EyeWide_L > 0.5 && sw.BrowInnerUp > 0.3 && sw.JawOpen > 0.1 && sw.Surprise > 0.4, "surprise: eyes wide, brows up, jaw a little open", sw);
W.sx = null; S.express(W, "fear", 1); st.elapsed += 0.8; var fo = S.faceKeys(W, root, {}); ok(fo.puffed, "fear: breathing faster");
// blending: in, hold, out, gone
W.sx = null; var tA = st.elapsed; S.express(W, "disgust", 1); var lv = [];
[0.05, 0.3, 1.5, 2.9, 3.2, 3.8].forEach(function (dt) { st.elapsed = tA + dt; lv.push(+S.level(W).toFixed(2)); });
ok(lv[0] > 0 && lv[0] < lv[1] && lv[2] === 1 && lv[3] < 1 && lv[3] > 0 && lv[5] === 0 && W.sx === null, "blends in (~0.2 s), holds, fades out (~1 s), then back to their own face", lv);
var mc = {}; W.sx = null; S.express(W, "anger", 0.8); st.elapsed += 0.6; S.faceChannels(W, mc);
ok(mc.angry > 0.5 && mc.furrow > 0.2 && mc.sight === true, "the made face's channels (anger: angry brows, furrow)", mc);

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
