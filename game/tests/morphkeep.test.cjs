/* LVS.Character (js/05-character.js): a model's own shape keys are all kept but what is redundant.
   A synthetic body in centimetres (175 cm tall), three parts skinned to one skeleton: the skin, the head,
   eyelashes. Checked: unique keys kept; a key moving nothing on one part left off that part only; a key
   moving nothing anywhere gone; an exact copy (to 1e-7 m) merged as an alias of the first key's morph
   index (not enumerable, survives clone and a new mesh on the geometry); a near copy (0.5 mm off) and a
   copy that differs on one part kept; fix-up keys that look the same never merged; face keys and keys the
   model's own clip moves never merged; posed points (getVertexPosition) equal the file's offsets;
   eyelashes whose only moving keys are eye keys keep their keys (the face would take them for an eye);
   on a small phone / under GPU limits / over the ceiling the fix-up, face and expression keys (Fear,
   Disgust, Thinking, Breath) stay before Foot_Curl / Glute_Relax, left out of every part alike.
   Run with: node tests/morphkeep.test.cjs (from the game/ folder) */
"use strict";
process.noDeprecation = true;
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
global.THREE = require("three");
var toasts = [];
global.showToast = function (t) { toasts.push(t); };
var quiet = !process.env.V, clog = console.info, cwarn = console.warn, said = [];
console.info = function () { said.push([].join.call(arguments, " ")); if (!quiet) clog.apply(console, arguments); };
console.warn = function () { said.push([].join.call(arguments, " ")); if (!quiet) cwarn.apply(console, arguments); };
eval(fs.readFileSync(path.join(__dirname, "..", "js", "05-character.js"), "utf8"));
var C = LVS.Character, T = THREE, fails = 0, checks = 0;
function ok(cond, label, extra) { checks++; if (!cond) fails++; if (!cond || process.env.V) console.log((cond ? "PASS " : "FAIL ") + label + (extra ? "  " + extra : "")); return cond; }
function eqSet(a, b) { a = a.slice().sort(); b = b.slice().sort(); return a.join("|") === b.join("|"); }

// ---- the body (cm): a lattice of points per part
function lattice(x0, x1, y0, y1, z0, z1, n) {
  var p = [];
  for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) for (var k = 0; k < 3; k++) p.push(x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * j / (n - 1), z0 + (z1 - z0) * k / 2);
  return p;
}
// a key's offset at a point: a smooth bump of its own (cm); "zero" on the parts it doesn't move
function bump(seed, amp) {
  return function (x, y, z) { var s = Math.sin(seed * 1.7 + y * 0.11 + x * 0.07), c = Math.cos(seed * 2.3 + z * 0.13 - y * 0.05); return [amp * s, amp * c * 0.5, amp * s * c]; };
}
var Z = function () { return [0, 0, 0]; };
var near = function (f, part) { return function (x, y, z, i) { var d = f(x, y, z); if (part === "skin" && i === 7) d = [d[0] + 0.05, d[1], d[2]]; return d; }; };   // 0.05 cm = 0.5 mm at one point
var tiny = function (f) { return function (x, y, z, i) { var d = f(x, y, z); return [d[0] + (i % 3 ? 1e-5 : -1e-5), d[1], d[2]]; }; };      // 1e-5 cm = 1e-7 m of rounding
var A = bump(1, 2), B = bump(2, 1.5), Cc = bump(3, 1), G = bump(4, 0.8);
// the keys of each part, in the file's order (Foot_Curl and Glute_Relax before the face's on purpose)
var KEYS = {
  skin: [
    ["Foot_Curl_Down_L", bump(5, 1)], ["Glute_Relax.L", G], ["Fear", bump(6, 1)], ["Disgust", bump(7, 1)], ["Thinking", bump(8, 1)], ["Breath", bump(9, 1)],
    ["Shape_A", A], ["Shape_A_Copy", tiny(A)], ["Shape_B", B], ["Shape_B_Near", near(B, "skin")], ["Shape_C", Cc], ["Shape_C2", Cc],
    ["Fix_Sq_Groin.L", bump(10, 1)], ["Fix_Sq_Groin.R", bump(10, 1)], ["Fix_Zero", Z], ["Blink", Z], ["EmptyKey", Z], ["Smile", bump(11, 1)], ["Mouth_Smile", bump(11, 1)],
    ["Anim_A", A], ["Anim_A2", A], ["Foot_Curl_Up_L", bump(12, 1)]
  ],
  head: [
    ["Fear", bump(13, 0.5)], ["Blink", bump(14, 0.5)], ["Shape_A", Z], ["Shape_A_Copy", Z], ["Shape_C", bump(15, 0.4)], ["Glute_Relax.L", bump(16, 0.1)], ["EmptyKey", Z], ["Fix_Zero", Z], ["Breath", Z]
  ],
  lash: [["Eye_Blink_L", bump(17, 0.3)], ["Fear", Z], ["Shape_A", Z], ["Shape_A_Copy", Z]]
};
var PARTS = {
  skin: lattice(-20, 20, 0, 150, -10, 10, 14),
  head: lattice(-9, 9, 150, 175, -9, 9, 8),
  lash: lattice(2, 6, 163, 164, 8, 9, 4)
};
var FILE_OFF = {};      // the file's offsets (cm), per part and key
function makeBody(opts) {
  opts = opts || {};
  var scene = new T.Group(), root = new T.Bone(), b1 = new T.Bone();
  root.name = "Hips"; b1.name = "Head"; b1.position.y = 150; root.add(b1);
  var sk = new T.Skeleton([root, b1]);
  scene.add(root);
  Object.keys(PARTS).forEach(function (pn) {
    var pos = PARTS[pn], n = pos.length / 3, g = new T.BufferGeometry(), si = [], sw = [];
    for (var i = 0; i < n; i++) { si.push(pos[i * 3 + 1] > 150 ? 1 : 0, 0, 0, 0); sw.push(1, 0, 0, 0); }
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
    var mp = [], d = {};
    FILE_OFF[pn] = {};
    KEYS[pn].forEach(function (kv, ki) {
      var D = new Float32Array(n * 3);
      for (var v = 0; v < n; v++) { var o = kv[1](pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], v); D[v * 3] = o[0]; D[v * 3 + 1] = o[1]; D[v * 3 + 2] = o[2]; }
      FILE_OFF[pn][kv[0]] = D;
      mp.push(new T.BufferAttribute(D, 3)); d[kv[0]] = ki;     // (a glTF names them on the mesh)
    });
    g.morphAttributes.position = mp; g.morphTargetsRelative = true;
    var m = new T.SkinnedMesh(g, new T.MeshStandardMaterial());
    m.name = pn; m.morphTargetDictionary = d; m.morphTargetInfluences = mp.map(function () { return 0; });
    scene.add(m); m.bind(sk);
  });
  scene.updateMatrixWorld(true);
  var clips = opts.clip ? [new T.AnimationClip("idle", 1, [new T.NumberKeyframeTrack("skin.morphTargetInfluences", [0, 1], (function () {
    var nk = KEYS.skin.length, v = new Float32Array(nk * 2), ai = KEYS.skin.findIndex(function (k) { return k[0] === "Anim_A2"; }); v[nk + ai] = 0.8; return v; })())])] : [];
  return { scene: scene, clips: clips };
}
function load(opts) {
  delete LVS.morphBudget; delete LVS.morphGpu; delete LVS.morphCeil;
  LVS.morphGpu = (opts && opts.gpu) || { keys: 4096 - 96, verts: 16384 * 16384 };
  if (opts && opts.budget) LVS.morphBudget = opts.budget;
  if (opts && opts.ceil) LVS.morphCeil = opts.ceil;
  toasts.length = 0; said.length = 0;
  var b = makeBody(opts), grp = C.normalizeModel(b.scene, b.clips), by = {};
  grp.children.forEach(function (m) { by[m.userData.meshName] = m; });
  return { grp: grp, by: by };
}
var keysOf = function (m) { return Object.keys(m.morphTargetDictionary || {}); };
var fileNames = function (pn) { return KEYS[pn].map(function (k) { return k[0]; }); };

// ---- 1. a normal device: everything unique kept
var R = load({ clip: true }), S = R.by.skin, H = R.by.head, L = R.by.lash;
ok(S && H && L, "three parts baked");
var skinExpect = fileNames("skin").filter(function (n) { return ["Shape_A_Copy", "Anim_A", "Blink", "EmptyKey"].indexOf(n) < 0; });
ok(eqSet(keysOf(S), skinExpect), "skin keeps every unique key (no copies, no empty key, no Blink: it moves nothing there)", keysOf(S).join(","));
ok(eqSet(keysOf(H), ["Fear", "Blink", "Shape_C", "Glute_Relax.L", "Fix_Zero"]), "head: the keys it moves (+ the fix-up key, always)", keysOf(H).join(","));
ok(eqSet(keysOf(L), ["Eye_Blink_L", "Fear", "Shape_A"]), "eyelashes keep their keys moving nothing (eye keys alone would make them an eye; the copy is an alias)", keysOf(L).join(","));
ok(S.geometry.morphAttributes.position.length === keysOf(S).length, "skin: one morph per kept key");
ok(C.leftOutKeys(R.grp).length === 0, "nothing left out (no greyed rows)", C.leftOutKeys(R.grp).join(","));
var dS = S.morphTargetDictionary;
ok(dS.Shape_A_Copy !== undefined && dS.Shape_A_Copy === dS.Shape_A, "Shape_A_Copy is an alias of Shape_A's morph index");
ok(Object.keys(dS).indexOf("Shape_A_Copy") < 0 && !Object.prototype.propertyIsEnumerable.call(dS, "Shape_A_Copy"), "the alias isn't enumerable (lists and loops see the shape once)");
ok(H.morphTargetDictionary.Shape_A_Copy === undefined && H.morphTargetDictionary.Shape_A === undefined, "head: neither (both move nothing there)");
ok(L.morphTargetDictionary.Shape_A_Copy === L.morphTargetDictionary.Shape_A && L.morphTargetDictionary.Shape_A !== undefined, "eyelashes (kept whole): the alias there too");
ok(dS.Shape_B_Near !== dS.Shape_B && dS.Shape_B_Near !== undefined, "a near copy (0.5 mm off at one point) is kept");
ok(dS.Shape_C2 !== dS.Shape_C && dS.Shape_C2 !== undefined, "a copy on the skin that differs on the head (Shape_C moves it, Shape_C2 isn't there) is kept");
ok(dS["Fix_Sq_Groin.R"] !== dS["Fix_Sq_Groin.L"], "fix-up keys that look the same are never merged");
ok(dS.Fix_Zero !== undefined, "a fix-up key moving nothing is kept (js/08e tells the body by them)");
ok(dS.Mouth_Smile !== dS.Smile, "face keys that look the same are never merged (the face adds them up)");
ok(dS.Anim_A === dS.Shape_A && dS.Anim_A2 !== dS.Shape_A, "a key the model's clip moves (Anim_A2) is never merged; Anim_A, a copy of Shape_A the clip doesn't move, is", "Anim_A=" + dS.Anim_A + " Shape_A=" + dS.Shape_A);
ok(C.keyAliases(R.grp).Shape_A_Copy === "Shape_A", "keyAliases(root) names the merged copy");
var info = said.join("\n");
ok(/EmptyKey/.test(info) && /Shape_A_Copy = Shape_A/.test(info), "the console says what was removed and merged", info.split("\n")[0].slice(0, 160));
ok(toasts.some(function (t) { return /All of this model's own shape keys are kept: 3 redundant copies/.test(t) && /nothing unique lost/.test(t); }), "the toast: all kept, 3 redundant merged (EmptyKey, Shape_A_Copy, Anim_A)", toasts.join(" | "));
// without the clip Anim_A2 is a plain copy too
var R0 = load({}), d0 = R0.by.skin.morphTargetDictionary;
ok(d0.Anim_A === d0.Shape_A && d0.Anim_A2 === d0.Shape_A, "without the clip, Anim_A and Anim_A2 (copies of Shape_A) are aliases of it");

// ---- 2. the alias survives clone and a new mesh on the geometry (the rigger makes SkinnedMeshes)
var cl = S.clone(), nm = new T.SkinnedMesh(S.geometry, S.material);
ok(cl.morphTargetDictionary.Shape_A_Copy === dS.Shape_A, "clone keeps the alias");
ok(nm.morphTargetDictionary.Shape_A_Copy === dS.Shape_A && Object.keys(nm.morphTargetDictionary).indexOf("Shape_A_Copy") < 0, "a new SkinnedMesh on the geometry has it (not enumerable)");

// ---- 3. posed: the points move as the file's keys say (through either name)
function check(mesh, pn, w, label) {
  var d = mesh.morphTargetDictionary, inf = mesh.morphTargetInfluences, sc = 0.01;      // 175 cm → 1.75 m
  for (var i = 0; i < inf.length; i++) inf[i] = 0;
  var base = [], v = new T.Vector3(), n = mesh.geometry.attributes.position.count;
  for (i = 0; i < n; i++) base.push(mesh.getVertexPosition(i, new T.Vector3()));
  Object.keys(w).forEach(function (k) { if (d[k] !== undefined) inf[d[k]] = w[k]; });
  var err = 0;
  for (i = 0; i < n; i++) {
    mesh.getVertexPosition(i, v);
    var e = base[i].clone();
    Object.keys(w).forEach(function (k) { var D = FILE_OFF[pn][k]; if (D) e.add(new T.Vector3(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]).multiplyScalar(w[k] * sc)); });
    err = Math.max(err, v.distanceTo(e));
  }
  ok(err < 2e-6, label, "max error " + err.toExponential(2) + " m");
  for (i = 0; i < inf.length; i++) inf[i] = 0;
}
check(S, "skin", { Fear: 0.6, Shape_A_Copy: 0.7, Shape_B_Near: 0.5, Breath: 1 }, "skin posed by Fear, Shape_A_Copy (alias), Shape_B_Near, Breath = the file's offsets");
check(S, "skin", { Shape_A: 0.3, "Fix_Sq_Groin.R": 1, Thinking: 0.4, "Glute_Relax.L": 0.5 }, "skin posed by Shape_A, Fix_Sq_Groin.R, Thinking, Glute_Relax.L");
check(H, "head", { Fear: 1, Blink: 0.8, Shape_A_Copy: 1, "Glute_Relax.L": 0.5 }, "head posed (Shape_A_Copy: not there, moves nothing, as in the file)");
check(L, "lash", { Eye_Blink_L: 1, Fear: 1 }, "eyelashes posed");

// ---- 4. a small phone: the fix-up and face keys first, the same keys left out of every part
var nSkin = PARTS.skin.length / 3, R2 = load({ budget: nSkin * 9 }), S2 = R2.by.skin, H2 = R2.by.head, k2 = keysOf(S2);
ok(k2.length <= 9, "small phone: the skin holds 9 keys (3 fix-up + 6 face)", k2.length + ": " + k2.join(","));
["Fear", "Disgust", "Thinking", "Breath", "Fix_Sq_Groin.L", "Fix_Sq_Groin.R", "Smile"].forEach(function (n) { ok(k2.indexOf(n) >= 0, "small phone keeps " + n); });
["Foot_Curl_Down_L", "Foot_Curl_Up_L", "Glute_Relax.L"].forEach(function (n) { ok(k2.indexOf(n) < 0, "small phone leaves out " + n + " first"); });
ok(keysOf(H2).indexOf("Glute_Relax.L") < 0, "left out of the head too (one plan per skeleton)");
var lo2 = C.leftOutKeys(R2.grp);
ok(lo2.indexOf("Glute_Relax.L") >= 0 && lo2.indexOf("Foot_Curl_Down_L") >= 0 && lo2.indexOf("Fear") < 0, "leftOutKeys lists them (the studios grey them)", lo2.join(","));
ok(lo2.indexOf("Shape_A_Copy") < 0 || lo2.indexOf("Shape_A") >= 0, "a copy is listed left out only with its key");
ok(lo2.indexOf("EmptyKey") < 0 && lo2.indexOf("Blink") < 0, "empty keys aren't shown as left out");
ok(toasts.some(function (t) { return /left out \(a small phone's memory/.test(t); }), "the toast says what was left out, and why", toasts.join(" | "));

// ---- 5. the graphics card's limit (keys per mesh) and the ceiling (vertices × keys over the body)
var R3 = load({ gpu: { keys: 8, verts: 1e9 } }), k3 = keysOf(R3.by.skin);
ok(k3.length === 8 && ["Fear", "Disgust", "Thinking", "Breath", "Fix_Sq_Groin.L", "Fix_Sq_Groin.R", "Fix_Zero"].every(function (n) { return k3.indexOf(n) >= 0; }), "8 keys per mesh: fix-up and face keys", k3.join(","));
var R4 = load({ ceil: nSkin * 12 }), tot = 0;
R4.grp.children.forEach(function (m) { tot += m.geometry.attributes.position.count * ((m.geometry.morphAttributes.position || []).length); });
ok(tot <= nSkin * 12, "ceiling: vertices × keys over the body within it", tot + " ≤ " + nSkin * 12);
ok(keysOf(R4.by.skin).indexOf("Fear") >= 0 && keysOf(R4.by.skin).indexOf("Foot_Curl_Up_L") < 0, "ceiling: Fear kept, Foot_Curl_Up_L left out");

console.info = clog; console.warn = cwarn;
console.log((fails ? "FAILED " + fails + " of " : "all passed: ") + checks + " checks");
process.exit(fails ? 1 : 0);
