/* LVS.Skills (js/06z-skills.js): residents learn a throw (and a catch) by trying with their own
   rigs. The real animator (js/08-animator.js) poses a rig built the way js/07-autorigger.js builds
   one; the ball, grip, balance, learner, memory, references and AI checks are the module's own.
   Run with: node tests/skills.test.cjs (from the game/ folder). V=1 for more. */
"use strict";
var fs = require("fs"), path = require("path");
global.THREE = require(path.join(__dirname, "..", "node_modules", "three"));
global.window = global; global.LVS = {};
var store = {};
global.localStorage = { getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
global.performance = global.performance || { now: function () { return Date.now(); } };
function load(f) { eval(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8")); }
load("00c-children.js"); load("08-animator.js"); load("06m-gestures.js"); load("06z-skills.js");
LVS.Gestures.init({ elapsed: 0 });
var K = LVS.Skills, _ = K._, fails = 0, V = !!process.env.V;
function check(ok, label, extra) { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + label + (extra !== undefined ? " — " + extra : "")); }

/* ---- a rig as the autorigger makes it (bones 0-28, no turn at bind), scaled by 'size' */
function makeRig(size, o) {
  o = o || {};
  var j = { hips: [0, 0.92, 0], neck: [0, 1.44, 0], shL: [0.2, 1.39, 0], elbL: [0.36, 1.15, 0], wrsL: [0.46, 0.92, 0], shR: [-0.2, 1.39, 0], elbR: [-0.36, 1.15, 0], wrsR: [-0.46, 0.92, 0],
    knL: [0.11, 0.48, 0], ankL: [0.11, 0.08, 0], knR: [-0.11, 0.48, 0], ankR: [-0.11, 0.08, 0] };
  var root = new THREE.Group(), bones = [];
  function mk(name, p, parent) {
    var b = new THREE.Bone(); b.name = name;
    if (parent) { parent.add(b); var pw = new THREE.Vector3(); parent.updateMatrixWorld(true); parent.getWorldPosition(pw); b.position.set(p[0] - pw.x, p[1] - pw.y, p[2] - pw.z); }
    else { b.position.set(p[0], p[1], p[2]); root.add(b); }
    bones.push(b); return b;
  }
  var add = function (a, d, k) { return [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; };
  var hips = mk("hips", j.hips, null), spine = mk("spine", [0, 1.18, 0], hips);
  mk("head", j.neck, spine); var cL = mk("clavL", j.neck, spine), uL = mk("uArmL", j.shL, cL), fL = mk("fArmL", j.elbL, uL);
  var cR = mk("clavR", j.neck, spine), uR = mk("uArmR", j.shR, cR), fR = mk("fArmR", j.elbR, uR);
  var tL = mk("thighL", [0.104, 0.92, 0], hips), sL = mk("shinL", j.knL, tL), tR = mk("thighR", [-0.104, 0.92, 0], hips), sR = mk("shinR", j.knR, tR);
  var dL = [0.1, -0.23, 0], dR = [-0.1, -0.23, 0], nl = Math.hypot(0.1, 0.23); dL = dL.map(function (v) { return v / nl; }); dR = dR.map(function (v) { return v / nl; });
  var hL = mk("handL", j.wrsL, fL), hR = mk("handR", j.wrsR, fR);
  var kL = add(j.wrsL, dL, 0.09), kR = add(j.wrsR, dR, 0.09);
  mk("fingersL", kL, hL); mk("thumbL", add(add(j.wrsL, dL, 0.03), [0, 0, 1], 0.03), hL); mk("fingersR", kR, hR); mk("thumbR", add(add(j.wrsR, dR, 0.03), [0, 0, 1], 0.03), hR);
  var ftL = mk("footL", j.ankL, sL), ftR = mk("footR", j.ankR, sR);
  mk("toesL", [0.11, 0.03, 0.13], ftL); mk("toesR", [-0.11, 0.03, 0.13], ftR);
  var f2L = mk("fingers2L", add(kL, dL, 0.045), bones[15]); mk("fingers3L", add(kL, dL, 0.08), f2L); mk("thumb2L", add(add(j.wrsL, dL, 0.06), [0, 0, 1], 0.04), bones[16]);
  var f2R = mk("fingers2R", add(kR, dR, 0.045), bones[17]); mk("fingers3R", add(kR, dR, 0.08), f2R); mk("thumb2R", add(add(j.wrsR, dR, 0.06), [0, 0, 1], 0.04), bones[18]);
  root.scale.setScalar(size || 1);
  var rig = { root: root, bones: bones, restQuats: bones.map(function (b) { return b.quaternion.clone(); }), hipsRestY: 0.92, hipsRestX: 0, nFixed: 29, extraBones: [],
    armRestAngleL: Math.atan2(j.elbL[1] - j.shL[1], Math.abs(j.elbL[0] - j.shL[0])), armRestAngleR: Math.atan2(j.elbR[1] - j.shR[1], Math.abs(j.elbR[0] - j.shR[0])),
    detail: { L: { hand: { curl: [0, 0, -1], thumbCurl: [0, 0, -1] } }, R: { hand: { curl: [0, 0, 1], thumbCurl: [0, 0, 1] } } }, isProcedural: false };
  if (o.keys) { var m = new THREE.Mesh(new THREE.BufferGeometry()); m.morphTargetDictionary = {}; o.keys.forEach(function (k, i) { m.morphTargetDictionary[k] = i; }); root.add(m); }
  return rig;
}
function body(size, o) { o = o || {}; return new _.Body(makeRig(size, o), {}, { kid: !!o.kid, name: o.name || "test" }); }

/* ---------------- 1. the ball ---------------- */
(function () {
  var b = _.makeBall({ drag: false }), v = 9, a = 40 * Math.PI / 180;
  b.p.set(0, b.r, 0); b.v.set(0, v * Math.sin(a), v * Math.cos(a));
  for (var i = 0; i < 2000 && !b.landed; i++) _.stepBall(b, 1 / 120, function () { return 0; });
  var R = v * v * Math.sin(2 * a) / 9.81;
  check(Math.abs(b.landed.z - R) < 0.08, "projectile range without drag vs v²·sin2θ/g", "sim " + b.landed.z.toFixed(3) + " m, formula " + R.toFixed(3) + " m");
  var d = _.makeBall(); d.p.set(0, d.r, 0); d.v.set(0, v * Math.sin(a), v * Math.cos(a));
  for (i = 0; i < 2000 && !d.landed; i++) _.stepBall(d, 1 / 120, function () { return 0; });
  check(d.landed.z < R && d.landed.z > R * 0.8, "light air drag shortens it a little", r(d.landed.z) + " m (" + Math.round(100 * (1 - d.landed.z / R)) + "% shorter)");
  var c = _.makeBall({ drag: false }); c.p.set(0, 1 + c.r, 0); c.v.set(0, 0, 0);
  var top = 0, bounced = false;
  for (i = 0; i < 1200; i++) { var vy = c.v.y; _.stepBall(c, 1 / 240, function () { return 0; }); if (c.bounces === 1) bounced = true; if (bounced && c.bounces === 1) top = Math.max(top, c.p.y - c.r); if (c.bounces > 1) break; vy = vy; }
  check(Math.abs(top - 0.55 * 0.55) < 0.03, "bounce: dropped from 1 m it comes back up to e² = 0.30 m", r(top) + " m");
  var rl = _.makeBall(); rl.p.set(0, rl.r, 0); rl.v.set(0, 0, 3);
  for (i = 0; i < 4000 && !rl.rest; i++) _.stepBall(rl, 1 / 120, function () { return 0; });
  check(rl.rest && rl.p.z > 4 && rl.p.z < 12, "rolls and stops", "3 m/s rolls " + r(rl.p.z) + " m in " + r(rl.t) + " s");
})();
function r(v) { return Math.round(v * 100) / 100; }

/* ---------------- 2. release velocity from the posed hand ---------------- */
(function () {
  var B = body(1), p = Object.assign(_.poor(), { armBack: 0.7, armRel: -1.6, swingT: 0.3, relAt: 0.6, grip: 1.2, thumb: 0.6, elbowBack: -0.3, elbowRel: -0.3 });
  var M = _.buildThrow(p, B), f = {}, tr = M.rel, h = 1 / 2000, a = V3(), c = V3();
  _.frameAt(M, tr - h, f); B.pose(f, tr - h); a.copy(B.hand); _.frameAt(M, tr + h, f); B.pose(f, tr + h); c.copy(B.hand);
  var vFD = c.clone().sub(a).multiplyScalar(1 / (2 * h));
  var ball = _.makeBall(), run = new _.ThrowRun(B, M, ball, { target: 5, yaw: 0, windT: p.windT });
  while (!run.released) run.step(1 / 30);
  var vR = run._rel.v.clone(), err = vR.distanceTo(vFD) / vFD.length();
  check(err < 0.03, "release velocity = the hand's own velocity from the posed bones", "ball " + vR.length().toFixed(2) + " m/s at " + Math.round(Math.atan2(vR.y, Math.hypot(vR.x, vR.z)) * 57.3) + "°, hand " + vFD.length().toFixed(2) + " m/s (" + (err * 100).toFixed(1) + "% apart)");
  check(vR.z > 0 && Math.abs(vR.x) < 0.3 * vR.z, "an underarm swing sends it forward", "v = (" + r(vR.x) + ", " + r(vR.y) + ", " + r(vR.z) + ")");
  // a faster swing throws faster
  var p2 = Object.assign({}, p, { swingT: 0.15 }), M2 = _.buildThrow(p2, B), b2 = _.makeBall(), r2 = new _.ThrowRun(B, M2, b2, { target: 5, yaw: 0, windT: p.windT });
  while (!r2.released) r2.step(1 / 30);
  check(b2.v.length() > vR.length() * 1.6, "half the swing time: about twice the speed", r(vR.length()) + " → " + r(b2.v.length()) + " m/s");
})();
function V3() { return new THREE.Vector3(); }

/* ---------------- 3. grip and balance ---------------- */
(function () {
  var B = body(1), need = _.gripNeed(B, _.BALL.r);
  var loose = _.gripHold(0.3, 0.1, need), tight = _.gripHold(1.2, 0.6, need);
  check(loose.cap < 20 && tight.cap > 50, "grip: a loose hand holds little, closed fingers hold a hard swing", "need curl " + r(need) + "; at 0.3 holds " + r(loose.cap) + " m/s², at 1.2 holds " + r(tight.cap) + " m/s²");
  var p = Object.assign(_.poor(), { armBack: 0.7, armRel: -1.6, swingT: 0.18, relAt: 0.6, grip: 0.25, thumb: 0 });
  var res = _.attempt(B, p, 8);
  check(!!res.slip, "a hard throw with open fingers slips", "slipped in the " + res.slip + "; " + res.note);
  var res2 = _.attempt(B, Object.assign({}, p, { grip: 1.2, thumb: 0.6 }), 8);
  check(!res2.slip, "the same throw with closed fingers holds until release", res2.note);
  // balance: standing is fine, leaning far forward with the arms out is not
  B.pose({}, 0); var st0 = _.balanceOut(B, 0, 0), st1 = _.balanceOut(B, 0, 0.8), st2 = _.balanceOut(B, 0, -0.5);
  check(st0 < 0 && st1 > 0 && st2 > 0, "balance: standing still the capture point is over the feet; heading forward at 0.8 m/s (or back at 0.5) it is past them", "margins " + r(-st0) + ", " + r(-st1) + ", " + r(-st2) + " m");
  var fall = _.attempt(B, Object.assign({}, p, { grip: 1.2, thumb: 0.6, lean: 0.7, armRel: -2.6, swingT: 0.12, stance: 0 }), 8);
  var keep = _.attempt(B, Object.assign({}, p, { grip: 1.2, thumb: 0.6, lean: 0.2, armRel: -1.4, swingT: 0.3, stance: 0.3 }), 8);
  check(fall.fell && !keep.fell, "a lunge with the feet together topples; a calmer throw from a stance doesn't", "lunge: " + fall.note + " (margin " + fall.balance + "); calm: margin " + keep.balance + " m");
})();

/* ---------------- 4. learning: attempts to ±0.5 m from a poor start, and from references ---------------- */
var refs = null, learnedRes = {};
(function () {
  var B = body(1); _.setRefBody(B); refs = _.refIndex(true);
  check(refs.length > 25 && refs.some(function (x) { return x.id === "g:push"; }) && refs.some(function (x) { return x.id === "b:walk"; }), "references: gestures, the game's walk/run/jump", refs.length + " references, e.g. " + refs.filter(function (x) { return x.id === "g:push"; })[0].desc);
  check(!refs.some(function (x) { return /kiss/.test(x.id); }), "never a romantic move as a reference (kiss left out)");
  var kidRefs = refs.filter(function (x) { return x.kid; });
  check(!kidRefs.some(function (x) { return /push|stagger|hug/.test(x.id); }), "children: no pushing, staggering or hugging moves", kidRefs.length + " child-safe of " + refs.length);
  var seed = _.seedThrow(false, refs);
  check(seed.used.length >= 2, "a first throw built from references", seed.used.map(function (u) { return u.name + " → " + u.part + (u.from !== undefined ? " " + u.from + "–" + u.to : ""); }).join(", "));
  var seeds = [1, 2, 3, 4, 5, 6, 7], out = {};
  [5, 10].forEach(function (T) {
    ["nothing", "references"].forEach(function (from) {
      var n = seeds.map(function (sd) { var L = _.learn(B, T, { seed: sd, start: from === "nothing" ? _.poor() : seed.p, sigma: from === "nothing" ? 0.15 : 0.1, max: 150 }); if (sd === 1) learnedRes[T + from] = L; return L.first || 999; });
      n.sort(function (a, b) { return a - b; });
      out[T + from] = n;
      console.log("     " + T + " m from " + from + ": attempts to ±0.5 m (7 runs) " + n.join(", ") + " · median " + n[3]);
    });
    check(out[T + "nothing"][3] <= 60, "from a poor start it reaches " + T + " m ±0.5 m", "median " + out[T + "nothing"][3] + " attempts");
    check(out[T + "references"][3] <= out[T + "nothing"][3], "from references: no more attempts than from nothing at " + T + " m", "median " + out[T + "references"][3] + " vs " + out[T + "nothing"][3]);
  });
  var L = learnedRes["10nothing"].learner;
  if (V) L.hist.forEach(function (h) { console.log("      #" + h.n + " " + h.res.along + " m · " + h.note); });
  var firstNotes = L.hist.slice(0, 6).map(function (h) { return "#" + h.n + " " + h.res.along + " m (" + h.note + ")"; });
  console.log("     the first tries at 10 m: " + firstNotes.join(" | "));
  check(L.hist[0].res.along < 4 && L.best.res.ok, "attempt log: a poor first throw, then on target", "first " + L.hist[0].res.along + " m, best " + L.best.res.along + " m after " + L.hist.length);
})();

/* ---------------- 5. the city's memory: save, load, share, other bodies ---------------- */
(function () {
  var A = body(1, { name: "Asha" }), L = learnedRes["10nothing"].learner, e = L.best;
  _.remember("throw", e, "Asha", { arm: A.measure().arm, d: 10, h: A.measure().height });
  var s = _.mem().skills.throw;
  check(!!(s && s.best && s.best.ok && s.by.indexOf("Asha") >= 0), "the best throw is kept for the city", "by " + s.by.join(",") + ", " + s.n + " tries");
  var saved = store["lvs-skills"]; _.reload();
  check(!!store["lvs-skills"] && saved === store["lvs-skills"] && _.mem().skills.throw.best.p.swingT === s.best.p.swingT, "it survives a reload (localStorage lvs-skills)", (saved.length / 1024).toFixed(1) + " KB");
  // someone else, another size: their first try with the city's skill
  [["a child (0.72×)", 0.72, true, 5], ["a tall man (1.12×)", 1.12, false, 10], ["the same size at 7 m", 1, false, 7]].forEach(function (c) {
    var B = body(c[1], { kid: c[2] }), ps = _.personal("p" + c[1], "throw"), p = _.adapt("throw", B, c[3], ps);
    var res = _.attempt(B, p, c[3]);
    check(Math.abs(res.err) < Math.max(0.12 * c[3], 0.8) && !res.slip && !res.fell, "shared skill on " + c[0] + " at " + c[3] + " m, first try", "landed " + res.along + " m (err " + res.err + " m), arm " + r(B.measure().arm) + " m vs " + r(A.measure().arm) + ", swing " + p.swingT + " s");
    // a few of their own tries refine it
    var errs = [Math.abs(res.err)];
    for (var i = 0; i < 4; i++) { _.personalLearn(ps, res, c[3], res.ok); p = _.adapt("throw", B, c[3], ps); res = _.attempt(B, p, c[3]); errs.push(Math.abs(res.err)); }
    if (V) console.log("      errors with practice: " + errs.map(r).join(" → "));
    check(errs[errs.length - 1] <= Math.max(errs[0], 0.5), "…and their own practice refines it", errs.map(r).join(" → ") + " m");
  });
  // the crouch to pick a ball up: from references, by trying
  var sp = _.seedPickup(false, refs), pk = _.learnPickup(A, sp && sp.p);
  if (V || !pk.best) console.log("      pick-up tries: " + pk.tries.map(function (q) { return JSON.stringify(q.p) + " reach " + q.reach; }).join(" | "));
  check(!!pk.best && pk.reached, "pick-up learned by trying crouches (seeded from " + (sp ? sp.used[0].name : "none") + ")", pk.tries.length + " tries, bend " + (pk.best && r(pk.best.p.bend)) + " knee " + (pk.best && r(pk.best.p.knee)));
})();

/* ---------------- 6. catching ---------------- */
(function () {
  var T = _.mem().skills.throw.best.p, caught = 0, n = 12, why = {};
  for (var i = 0; i < n; i++) {
    var A = body(1), B = body(1); B.z = 7; B.yaw = Math.PI;
    var p = _.adapt("throw", A, 7.9, null), M = _.buildThrow(p, A), ball = _.makeBall(), rng = _.rngOf(100 + i);
    var run = new _.ThrowRun(A, M, ball, { target: 7.9, yaw: 0, windT: p.windT, catcher: true }), cr = null;
    for (var k = 0; k < 400 && !(cr && cr.done); k++) {
      run.step(1 / 30);
      if (run.released && !cr) cr = new _.CatchRun(B, ball, { lead: 0.04, noise: i < 6 ? 0.25 : 0.05, rng: rng, speed: 3.4 });
      if (cr) cr.step(1 / 30);
    }
    if (cr && cr.res.caught) caught++; else { var w = cr ? cr.res.why.replace(/\(.*\)/, "") : "none"; why[w] = (why[w] || 0) + 1; }
    if (i === 5) { check(true, "a beginner catcher (aim off by ~25 cm)", caught + "/6 caught"); var c6 = caught; }
  }
  check(caught - (c6 || 0) >= 4, "a practised catcher (5 cm) catches most", (caught - c6) + "/6 caught; misses: " + JSON.stringify(why));
  var early = 0, B2 = body(1); B2.z = 7; B2.yaw = Math.PI;
  var A2 = body(1), p2 = _.adapt("throw", A2, 7.9, null), ball2 = _.makeBall(), run2 = new _.ThrowRun(A2, _.buildThrow(p2, A2), ball2, { target: 7.9, yaw: 0, windT: p2.windT, catcher: true }), cr2 = null;
  for (var q = 0; q < 400 && !(cr2 && cr2.done); q++) { run2.step(1 / 30); if (run2.released && !cr2) cr2 = new _.CatchRun(B2, ball2, { lead: 0.2, noise: 0, rng: _.rngOf(5), speed: 3.4 }); if (cr2) cr2.step(1 / 30); }
  early = cr2 && !cr2.res.caught && /early/.test(cr2.res.why);
  check(early, "fingers closed too early: it bounces off the fist", cr2 && cr2.res.why);
  void T;
})();

/* ---------------- 7. checking the AI's answers ---------------- */
(function () {
  var B = body(1, { keys: ["Breath", "Angry", "MouthSmile_L", "Biceps_Flex_R", "Fix_Sq_Groin.L", "Labia_Part", "Glute_Flex.L", "Breast_Lift", "Leg_Spread_L", "Arm_Raise_R", "Nipple_Erect", "Anus_Squat"] });
  var keys = K.keysOn(B.rig), ctx = { refs: refs, keys: keys, kid: false };
  // their own keys, all of them that aren't intimate, breast, corrective (js/08e-correctives.js) or body-shape keys
  check(keys.join(",") === "Breath,Angry,MouthSmile_L,Biceps_Flex_R,Glute_Flex.L", "shape keys allowed on this body: face, breath, muscles (not intimate, breast, corrective)", keys.join(", "));
  var v = _.validateAI({ say: "Swing faster", params: { swingT: 0.2, armBack: 9, flyHigher: 1, grip: "x" },
    extra: { windup: { uArmRX: -2.0, wingL: 1, spineX: 5 }, sideways: { headY: 0.1 } },
    keys: { release: { Angry: 0.8, Labia_Part: 1, Fix_Sq_Groin_L: 1, "Fix_Sq_Groin.L": 1, Glute_Flex_L: 0.5, Smile_Big: 0.5, Breath: 2 } },
    refs: [{ id: "g:push", part: "arm", from: 0.2, to: 0.6 }, { id: "g:moonwalk", part: "legs" }, { id: "g:wave", part: "tail" }, { id: "g:kiss", part: "arm" }] }, K.DEFS.throw, ctx);
  if (V) console.log(v);
  var rj = v.rejected.join(" | ");
  check(v.ok && v.params.swingT === 0.2 && v.params.armBack === undefined, "params: in-range kept, out-of-range rejected", "kept " + JSON.stringify(v.params));
  check(/unknown parameter flyHigher/.test(rj) && /grip is not a number/.test(rj), "unknown / non-number parameters rejected");
  check(v.extra.windup && v.extra.windup.uArmRX === -2 && /unknown channel wingL/.test(rj) && /spineX=5 is outside/.test(rj) && /unknown phase sideways/.test(rj), "channels: unknown and out-of-range rejected");
  check(v.keys.release && v.keys.release.Angry === 0.8 && Object.keys(v.keys.release).length === 1, "shape keys: only allowed ones present on the body", "kept " + JSON.stringify(v.keys));
  check(/Labia_Part is not allowed \(an intimate/.test(rj) && /Fix_Sq_Groin.L is not allowed \((an intimate|a corrective)/.test(rj) && /corrective/.test(K.keyWhy("Fix_Elbow_L")) && /no shape key Glute_Flex_L/.test(rj), "intimate and corrective keys rejected (with the reason); a muscle key the body hasn't got: not there");
  check(/no shape key Smile_Big/.test(rj) && /Breath=2 is outside/.test(rj), "keys the body doesn't have / out of 0..1 rejected");
  check(v.refs.length === 1 && v.refs[0].id === "g:push" && /unknown reference g:moonwalk/.test(rj) && /unknown part tail/.test(rj) && /unknown reference g:kiss/.test(rj), "references: unknown ones (and the left-out kiss) rejected");
  var kv = _.validateAI({ refs: [{ id: "g:push", part: "arm" }], params: { grip: 1 } }, K.DEFS.throw, { refs: refs, keys: [], kid: true });
  check(kv.refs.length === 0 && /not for children/.test(kv.rejected.join()), "a child's coach can't use grown-up references", kv.rejected.join());
  check(!K.keyOk("Outfit_Fit") && /own clothes/.test(K.keyWhy("Outfit_Fit")) && !K.keyOk("Body.Outfit_Fit"), "the fit to a model's own clothes (a key its file sets at rest): never a skill's");
  check(K.keyOk("Biceps_Flex_R") && K.keyOk("Hip_Flex") && K.keyOk("Glute_Flex.L") && !K.keyOk("Arm_Raise_L") && !K.keyOk("Leg_Spread_R") && !K.keyOk("Breasts_Smile") && !K.keyOk("Hip_Flex", { kid: true }) && K.keyOk("Calf_Flex_L", { kid: true }), "allowlist spot checks (adults: the body's muscles; children: their own set)");
  // 💪 the Look's build keys (Fat, Thin and a whole-body Muscle: js/09c-look.js drives them) are body shape; a limb's muscle key is not
  check(!K.keyOk("Fat") && !K.keyOk("Thin") && !K.keyOk("Muscle") && !K.keyOk("Muscular") && !K.keyOk("Body_Muscle") && /body-shape/.test(K.keyWhy("Muscle")) && !K.keyOk("Muscle", { kid: true }) &&
    K.keyOk("Arm_Muscle") && K.keyOk("Thigh_Muscle_L") && K.keyOk("Arm_Muscle", { kid: true }), "build keys refused (Fat, Thin, Muscle); a limb's muscle key still allowed", K.keyWhy("Muscle") + " | " + K.keyWhy("Arm_Muscle"));
  var m1 = _.validMeasure({ name: "high throw", base: "throw", measure: { kind: "height", target: 6, tol: 0.5 } }), m2 = _.validMeasure({ base: "throw", measure: { kind: "speed", target: 20 } }), m3 = _.validMeasure({ base: "throw", measure: { kind: "distance", target: 400 } });
  check(!!m1 && !m2 && !m3, "a skill's measure from words: only what the game can measure, in range", JSON.stringify(m1));
})();

/* ---------------- 8. the AI coach, stubbed: one request per round, within the cap ---------------- */
(function () {
  var calls = [], B = body(1, { keys: ["Breath", "Angry"] });
  LVS.Brain = { on: function () { return true; }, ask: function (sys, prompt) {
    calls.push({ sys: sys, prompt: prompt });
    // a first answer from references; then "swing faster" with a bad value mixed in
    // (what a model answers: an underarm toss, the grip of the thumbs-up, the stance of a walking step, the push's lean)
    if (calls.length === 1) return Promise.resolve({ say: "An underarm toss: swing the straight arm from behind to ahead, hold it in a fist, one foot forward.", refs: [{ id: "g:thumbs_up", part: "grip" }, { id: "b:walk", part: "legs" }, { id: "g:push", part: "trunk", from: 0.3, to: 0.7 }],
      params: { armBack: 0.6, armRel: -1.3, elbowBack: -0.3, elbowRel: -0.3, swingT: 0.3, relAt: 0.6 }, keys: { windup: { Breath: 0.7 }, release: { Angry: 0.6, Labia_Part: 1 } } });
    var last = JSON.parse(prompt.slice(prompt.indexOf("The last tries: ") + 16, prompt.indexOf(". Best so far")));
    var b = last.filter(function (x) { return !x.fell && !x.slipped; }).sort(function (a, c) { return Math.abs(a.landed - 10) - Math.abs(c.landed - 10); })[0] || last[0];
    var k = Math.sqrt(Math.max(0.5, b.landed) / 10);
    // (it reads the notes: at full arm speed and still short, a longer swing and the body behind it)
    if (/full speed/.test(b.note) && b.landed < 10) return Promise.resolve({ say: "Your arm is at full speed: swing from further back and lean into it.", params: { armBack: Math.min(0.8, b.params.armBack + 0.2), armRel: Math.max(-3.1, b.params.armRel - 0.3), lean: Math.min(0.7, b.params.lean + 0.1), swingT: b.params.swingT, armSide: 12 } });
    return Promise.resolve({ say: "It was " + (b.landed < 10 ? "short" : "long") + ": change the swing time.", params: { swingT: Math.max(0.08, Math.min(0.9, b.params.swingT * k)), armBack: 12 } });
  } };
  store["lvs-skills-ai"] = "[]";
  return _.learnAI(B, 10, { seed: 3, refs: refs, max: 60 }).then(function (o) {
    var perRound = Math.ceil(o.attempts / 5);
    check(o.first > 0, "with the AI coach it gets there", "first on target at attempt " + o.first + ", " + calls.length + " AI requests");
    check(calls.length <= perRound + 1 && calls.length <= _.AI_CAP, "one request per round of 5, at most " + _.AI_CAP + " an hour", calls.length + " requests for " + o.attempts + " attempts");
    check(/push/.test(calls[0].sys) && /walk/.test(calls[0].sys) && calls[0].sys.indexOf("\"Breath\"") >= 0 && calls[0].sys.indexOf("Labia") < 0, "the prompt lists references and only this body's allowed keys");
    check(o.log[0].refs.length === 3 && /Labia_Part is not allowed/.test(o.log[0].rejected.join()), "the first answer's references used, its intimate key rejected");
    if (o.log[1]) check(/(armBack|armSide)=12 is outside/.test(o.log[1].rejected.join()) && o.log[1].params.swingT > 0, "a round answer: the number kept, the bad one rejected", JSON.stringify(o.log[1].params));
    console.log("     AI prompt (system, first 400 chars): " + calls[0].sys.slice(0, 400) + "…");
    console.log("     AI round prompt (first 300 chars): " + (calls[1] ? calls[1].prompt.slice(0, 300) : "-") + "…");
    // the cap: 6 an hour
    store["lvs-skills-ai"] = JSON.stringify([1, 2, 3, 4, 5, 6].map(function () { return Date.now(); }));
    var n0 = calls.length;
    return _.learnAI(body(1), 10, { seed: 4, refs: refs, max: 10 }).then(function () { check(calls.length === n0, "at the hourly cap no more requests (it learns on its own)", (calls.length - n0) + " requests"); });
  }).then(function () {
    delete LVS.Brain;
    // the model's own clips: a pose on the rig measured back into channels
    var B = body(1), want = { spineX: 0.4, spineY: 0.3, uArmRX: -1.4, fArmRX: -1.2, uArmLX: 0.4, thLX: -0.5, shLX: 0.6, thRX: 0.2 };
    B.pose(want, 0); var got = _.channelsFromRig(B, {}), worst = 0, wk = "";
    Object.keys(want).forEach(function (k) { var d = Math.abs(got[k] - want[k]); if (d > worst) { worst = d; wk = k; } });
    check(worst < 0.2, "a model clip's pose measured back into channels (for clips imported with a model)", "worst " + wk + " off by " + r(worst) + " rad: " + JSON.stringify(got));
    var d = _.describe(refs.filter(function (x) { return x.id === "g:jump"; })[0].S, 1.2);
    console.log("     a reference's description: jump — " + d.text);
    console.log(fails ? fails + " FAILED" : "ALL PASS");
    if (fails) process.exit(1);
  }).catch(function (e) { console.log("FAIL " + (e && e.stack || e)); process.exit(1); });
})();
