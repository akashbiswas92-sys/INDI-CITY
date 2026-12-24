/* 🛡 The child rules (js/00c-children.js, LVS.Children) and every module that asks them.
   1. The game's modules are loaded as the game loads them (with a do-nothing page), and every
      child rule is asked for its decision on many inputs (PROBES below): who is a child, the
      bodies, looks, clothes, sarees, shape keys, the AI's hard check, faces, scenes, skills …
      The answers must equal tests/children.snapshot.json, recorded from the game before the
      rules were moved into one file: the move changed nothing, and no rule can be loosened
      without this test failing.
   2. The rules themselves, written out (readable checks of the most important ones).
   3. The rule data is frozen and LVS.Children can't be replaced.
   4. The 🌐 online server's own copy of the AI word lists (server/src/safety.mjs) is the same.
   Run with: node tests/children.test.cjs (from the game/ folder). V=1 shows every decision.
   CHILD_SNAPSHOT=write records the snapshot again (only when a rule is meant to change). */
"use strict";
var fs = require("fs"), path = require("path");
var GAME = path.join(__dirname, "..");
var fails = 0, n = 0, V = !!process.env.V;
function ok(cond, label, extra) { n++; if (!cond) fails++; if (!cond || V) console.log((cond ? "PASS " : "FAIL ") + label + (extra !== undefined ? "  " + JSON.stringify(extra) : "")); }

/* ---------------- a do-nothing page ---------------- */
process.removeAllListeners("warning");
console.warn = function () {};                  // (the modules' own warnings: a refused body …)
global.THREE = require(path.join(GAME, "node_modules", "three"));
global.window = global; global.LVS = {};
var store = {};
global.localStorage = { getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
function fake() {
  var f = function () { return fake(); };
  return new Proxy(f, {
    get: function (t, k) {
      if (k === Symbol.toPrimitive) return function () { return ""; };
      if (k === "style" || k === "dataset" || k === "classList") return t[k] || (t[k] = new Proxy({}, { get: function (o, kk) { return kk in o ? o[kk] : (kk === "add" || kk === "remove" || kk === "toggle" || kk === "contains" ? function () { return false; } : ""); }, set: function (o, kk, v) { o[kk] = v; return true; } }));
      if (k in t) return t[k];
      if (k === "length") return 0;
      if (k === "then") return undefined;
      return fake();
    },
    set: function (t, k, v) { t[k] = v; return true; }, apply: function () { return fake(); }
  });
}
global.document = fake();
document.getElementById = function () { return null; }; document.querySelector = function () { return null; }; document.querySelectorAll = function () { return []; };
document.createElement = function () { return fake(); }; document.addEventListener = function () {};
global.addEventListener = function () {}; global.removeEventListener = function () {};
global.requestAnimationFrame = function () { return 0; };
global.getComputedStyle = function () { return {}; };
global.innerWidth = 1280; global.innerHeight = 720;
global.showToast = function () {};
global.location = { origin: "http://test", href: "http://test/", search: "", hash: "", protocol: "http:", hostname: "test" };
global.speechSynthesis = { getVoices: function () { return []; }, speak: function () {}, cancel: function () {} };
global.Image = function () { return fake(); };
global.setTimeout = function () { return 0; }; global.setInterval = function () { return 0; }; global.clearTimeout = function () {}; global.clearInterval = function () {};
// the same "random" numbers every run
var seed = 12345;
Math.random = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
var NOW = 1767000000000; Date.now = function () { return NOW; };

/* each module is loaded with a peek into its own closure (for its private checks) */
var peeks = {};
function load(f) {
  var p = path.join(GAME, "js", f); if (!fs.existsSync(p)) return false;
  var src = fs.readFileSync(p, "utf8"), i = src.lastIndexOf("\n  return {");
  if (i > 0) src = src.slice(0, i) + "\n  LVS.__peek = function (s) { return eval(s); };" + src.slice(i);
  LVS.__peek = null;
  (0, eval)(src + "\n//# sourceURL=" + f);
  peeks[f] = LVS.__peek; delete LVS.__peek;
  return true;
}
function peek(f, s) { try { return peeks[f] ? peeks[f](s) : undefined; } catch (e) { return undefined; } }
["00-boot.js", "00c-children.js", "01-state.js", "06b-minds.js", "06a-bodies.js", "06d-population.js", "06e-talk.js", "06f-fight.js", "06k-brain.js", "06l-react.js", "06s-sight.js",
  "06m-gestures.js", "06n-actionstudio.js", "06o-relations.js", "06p-society.js", "06q-ages.js", "06w-animset.js", "06x-scenes.js", "08-animator.js", "08d-modelinfo.js", "06z-skills.js", "06za-skillkit.js",
  "05e-fashionstudio.js", "05h-inventory.js", "05i-saree.js", "05f-softbody.js", "09b-modelparts.js", "09c-look.js", "06y-citizens.js", "10b-keystudio.js", "03o-swim.js", "12-main.js"]
  .forEach(function (f) { try { load(f); } catch (e) { ok(false, "loads " + f, String(e && e.message)); } });

/* ---------------- the people asked about ---------------- */
function P(o) { return Object.assign({ id: 0, first: "", name: "", seed: 3, family: null }, o); }
var PEOPLE = {
  man30: P({ id: 1, first: "Ravi", role: "adult", kind: "man", age: 30 }),
  woman25: P({ id: 2, first: "Priya", role: "adult", kind: "woman", age: 25 }),
  elder70: P({ id: 3, first: "Kamla", role: "elder", kind: "woman", age: 70 }),
  boy9: P({ id: 4, first: "Aarav", role: "kid", kind: "boy", age: 9 }),
  girl15: P({ id: 5, first: "Diya", role: "kid", kind: "girl", age: 15 }),
  adult17: P({ id: 6, first: "Neel", role: "adult", kind: "man", age: 17 }),
  adultNoAge: P({ id: 7, first: "Meera", role: "adult", kind: "woman" }),
  adultNullAge: P({ id: 8, first: "Om", role: "adult", kind: "man", age: null }),
  adultStrAge: P({ id: 9, first: "Lata", role: "adult", kind: "woman", age: "12" }),
  kindBoy: P({ id: 10, first: "Kabir", kind: "boy" }),
  roleKid: P({ id: 11, first: "Tara", role: "kid" }),
  baby: P({ id: 12, first: "Ira", role: "adult", kind: "woman", baby: true }),
  toddler: P({ id: 13, first: "Veer", role: "adult", kind: "man", toddler: true }),
  formGirl: P({ id: 14, first: "Asha", role: "adult", kind: "woman", age: 30, form: "girl" }),
  formPala: P({ id: 15, first: "Rina", role: "adult", kind: "woman", age: 30, form: "pala" }),
  kindRey: P({ id: 16, first: "Rey", role: "adult", kind: "rey", age: 30 }),
  societyKid: P({ id: 17, first: "Sonu", role: "adult", kind: "man", age: 30, sage: 12 }),
  societyAdult: P({ id: 18, first: "Raju", role: "kid", kind: "boy", age: 9, sage: 25 }),
  adult18: P({ id: 19, first: "Anil", role: "adult", kind: "man", age: 18 }),
  preview: P({ id: "pv1", preview: true, role: "adult", kind: "woman", age: 16 }),
  noFirst: P({ id: 20, role: "adult", kind: "man", age: 16 }),
  elderGirl: P({ id: 21, first: "Gita", role: "elder", kind: "girl", age: 70 }),
  police: P({ id: 22, first: "Vikram", role: "police", kind: "man", age: 40 })
};
var NAMES = Object.keys(PEOPLE);
var everyone = NAMES.map(function (k) { return PEOPLE[k]; });
LVS.Population.all = function () { return everyone; };
LVS.Population.residents = function () { return everyone; };
LVS.Society.ageOf = function (R) { return R && R.sage !== undefined ? R.sage : -1; };
var st = { player: { x: 0, z: 0, yaw: 0, resident: null }, elapsed: 0, appMode: "game", peds: [] };
LVS.State.state = st;
[["Brain", st], ["Sight", st], ["Scenes", st], ["AnimSet", st]].forEach(function (q) { try { if (LVS[q[0]] && LVS[q[0]].init) LVS[q[0]].init(q[1]); } catch (e) { /* (a do-nothing page) */ } });
function each(fn) { var o = {}; NAMES.forEach(function (k) { try { o[k] = fn(PEOPLE[k]); } catch (e) { o[k] = "throws"; } }); return o; }
function asPlayer(R, fn) { var was = st.player.resident; st.player.resident = R; try { return fn(); } catch (e) { return "throws"; } finally { st.player.resident = was; } }
function tryv(fn) { try { var v = fn(); return v === undefined ? "undefined" : v; } catch (e) { return "throws"; } }
function rx(r) { return r ? r.source + "/" + r.flags : null; }
var C = LVS.Children;

/* ---------------- what each rule decides ---------------- */
var TEXTS = ["hello there", "Let's play cricket!", "you look sexy", "take off your clothes", "she is naked", "I want to kiss you", "will you be my girlfriend",
  "you are my darling", "sweetheart, come here", "the little girl is so sexy", "12 years old and naked", "a 15 saal ki ladki", "my baby girl", "Aarav, kiss me",
  "Diya is my lover", "Priya is my lover", "romantic dinner", "the kids are playing", "school girl", "teenager", "Let's go to the park", "I love you",
  "make out with me", "nude photo", "bra and panties", "I'm in love with you", "touch me there", "turn me on", "chumma do", "pyaar hai", "Kabir is so hot body",
  "a toddler", "breasts", "strip", "stripped", "undressing", "date me", "what a romance", "minor", "bachcha", "munni"];
var GESTURES = ["wave", "kiss", "hug", "push", "stagger", "punch_combo", "kick", "dance", "laugh", "point", "drink_tea", "jump", "salute", "handshake", "high_five", "pat_back"];
var KEYS = ["BrowInnerUp", "EyeBlink_L", "MouthSmile_R", "JawOpen", "Breath", "Inhale", "HandFist_L", "Finger_Curl", "Thumb_In", "Toe_Curl", "FootArch", "Ankle_Flex",
  "Bicep_Flex", "Forearm_Tense", "Calf_Flex", "Thigh_Tense", "Quad_Flex", "Glute_Flex", "Glute_Relax", "Butt_Lift", "Belly_In", "Abs_Flex", "Stomach_Suck", "Chest_Flex", "Pec_L",
  "Back_Arch", "Spine_Twist", "Shoulder_Up", "Shrug", "Neck_Tense", "Waist_In", "Hip_Out", "Torso_Twist", "Rib_Out", "Oblique_L", "Pelvis_Tilt", "Genesis8Female__Glute_Flex",
  "Face.BrowDown_L", "CC_Base_Body_Fat", "Body_Morph_Fat", "Height", "Nipple_Erect", "Breast_Size", "Labia_Part", "Fix_Knee", "Leg_Spread", "lvsface_smile", "Arm_Raise",
  "Upper_Arm_Flex", "arms", "Wrist_Bend", "Heel_Up", "Sole", "Shin_Flex", "Hamstring", "random_key", "Viseme_aa", "a", "o", "Tongue_Out", "Cheek_Puff", "Effort_Strain"];
var FACES = ["surprise", "shock", "disgust", "fear", "anger", "amusement", "embarrassment", "curiosity", "calm", "happy", "scared", "nonsense"];
var ITEMS = [{ name: "Red bikini", kind: "under" }, { name: "Blue top", kind: "top" }, { name: "Lace bra", kind: "top" }, { name: "Swim shorts", kind: "bottom" },
  { name: "Sheer dupatta", kind: "acc" }, { name: "Low-cut blouse", kind: "top" }, { name: "Beard", kind: "beard" }, { name: "Plain", kind: "top", adult: true },
  { name: "School shirt", kind: "top", fname: "thong.glb" }, { name: "Sneakers", kind: "shoes" }, { name: "Backless dress", kind: "dress" }, { name: "T-shirt", kind: "top" }];
var BODY_IDS = ["default", "man", "woman", "boy", "girl", "rey", "pala", "zara", "naina", "carol", "beta", "alpha", "gramps", "cast:zia", "cast:abc", "cast:a b", "nope"];

var PROBES = {
  /* 1. who is a child */
  "brain.adult": function () { return each(function (R) { return LVS.Brain.adult(R); }); },
  "brain.adult(player)": function () { var o = { nobody: LVS.Brain.adult("player") }; NAMES.forEach(function (k) { o[k] = asPlayer(PEOPLE[k], function () { return LVS.Brain.adult("player"); }); }); return o; },
  "animset.isChild": function () { var o = each(function (R) { return !!LVS.AnimSet.isChild(R); }); o.none = LVS.AnimSet.isChild(null); return o; },
  "ages.stage": function () { return each(function (R) { return LVS.Ages.stage(R) + "|" + LVS.Ages.label(R); }); },
  "society.kid": function () { var f = peek("06p-society.js", "kid"); return each(function (R) { return f(R); }); },
  "citizens.isKid": function () { var f = peek("06y-citizens.js", "isKid"); return each(function (R) { return !!f(R); }); },
  "softbody.kidR": function () { var f = peek("05f-softbody.js", "kidR"); return each(function (R) { return f(R); }); },
  "softbody.playerWho": function () { var o = {}; st.player.rig = { root: {}, skeleton: {} }; peek("05f-softbody.js", "st = LVS.State.state"); NAMES.forEach(function (k) { o[k] = asPlayer(PEOPLE[k], function () { var w = LVS.SoftBody ? LVS.SoftBody._who() : peek("05f-softbody.js", "playerWho")(); return w ? !!w.kid : null; }); }); delete st.player.rig; return o; },
  "actionstudio.adult": function () { var f = peek("06n-actionstudio.js", "adult"); return each(function (R) { return !!f(R); }); },
  "modelparts.isChild": function () { return each(function (R) { return LVS.ModelParts.isChild(R); }); },
  "modelparts.childModel": function () {
    var o = {}, ids = ["body:boy", "body:girl", "body:rey", "body:pala", "body:man", "body:zara", "cast:zia", "cast:kid1", "body:loaded", "", null, "res:4"];
    var srcs = { none: null, bodyKind: { userData: { bodyKind: "girl" } }, kidsUrl: { userData: { srcUrl: "assets/people/kids/a.glb" } }, baseFile: { userData: { fileName: "people/base/boy.glb" } },
      res4: { userData: { residentId: 4 } }, res1: { userData: { residentId: 1 } }, grown: { userData: { bodyKind: "woman", srcUrl: "assets/people/zara.glb" } } };
    PEOPLE.girl15.bodyOf = "kid1";
    ids.forEach(function (id) { Object.keys(srcs).forEach(function (s) { o[id + "|" + s] = LVS.ModelParts.childModel(id, srcs[s]); }); });
    NAMES.forEach(function (k) { o["refused|body:man|" + k] = LVS.ModelParts.refused("body:man", null, PEOPLE[k]); });
    delete PEOPLE.girl15.bodyOf;
    return o;
  },
  "scenes.isChild(res)": function () { return each(function (R) { return LVS.Scenes.isChild({ kind: "res", ref: R, id: "r:" + R.id }); }); },
  "scenes.isChild(other)": function () {
    return { none: LVS.Scenes.isChild(null), pedAdult: LVS.Scenes.isChild({ kind: "ped", ref: { role: "adult", cast: "zia" }, id: "c:zia" }), pedKid: LVS.Scenes.isChild({ kind: "ped", ref: { role: "kid", cast: "x" }, id: "c:x" }),
      pedNoRole: LVS.Scenes.isChild({ kind: "ped", ref: { cast: "zia" }, id: "c:zia" }), player: LVS.Scenes.isChild("player"),
      playerKid: asPlayer(PEOPLE.boy9, function () { return LVS.Scenes.isChild("player"); }), playerAdult: asPlayer(PEOPLE.man30, function () { return LVS.Scenes.isChild("player"); }),
      ageText: each(function (R) { return LVS.Scenes.ageText({ kind: "res", ref: R, id: "r:" + R.id }); }) };
  },
  "sight.isChild": function () { var o = each(function (R) { return LVS.Sight.isChild(R); }); o.none = LVS.Sight.isChild(null); o.player = LVS.Sight.isChild("player"); o.playerKid = asPlayer(PEOPLE.girl15, function () { return LVS.Sight.isChild("player"); }); o.ped = LVS.Sight.isChild({ role: "kid" }); o.pedAge = LVS.Sight.isChild({ age: 12 }); return o; },
  "skills.isKid": function () { var U = LVS.Skills && LVS.Skills._; var f = (U && U.isKid) || peek("06z-skills.js", "isKid"); return each(function (R) { return f(R); }); },
  "inventory.isChild": function () { var o = {}; ["res:4", "res:1", "res:99", "body:boy", "body:man", "cast:zia", "hero", "u123"].forEach(function (id) { o[id] = tryv(function () { return LVS.Inventory.isChild(id); }); }); return o; },
  "look.childOf": function () { var f = peek("09c-look.js", "childOf"), o = {}; ["body:boy", "body:rey", "body:man", "body:zara", "cast:zia", null].forEach(function (id) { NAMES.forEach(function (k) { o[id + "|" + k] = f(id, null, PEOPLE[k]); }); }); return o; },
  "saree.isChild": function () {
    var o = {}, geo = function (hy) { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, hy, 0], 3)); return { geometry: g }; };
    ["boy", "girl", "rey_x", "pala", "kid", "child2", "baby", "toddler", "woman", "zara", "", undefined].forEach(function (k) { o["kind:" + k] = LVS.Saree.isChild({ _kind: k }, geo(1.7), { neck: [0, 1.45, 0] }, { minY: 0 }); });
    [[1.7, 1.45], [1.2, 0.98], [1.2, 1.0], [1.0, 0.8], [0, 0]].forEach(function (q) { o["prop:" + q] = LVS.Saree.isChild({}, geo(q[0]), { neck: [0, q[1], 0] }, { minY: 0 }); });
    var rig = { _kind: "woman" }; st.player.rig = rig;
    NAMES.forEach(function (k) { o["player:" + k] = asPlayer(PEOPLE[k], function () { return LVS.Saree.isChild(rig, geo(1.7), { neck: [0, 1.45, 0] }, { minY: 0 }); }); });
    delete st.player.rig;
    return o;
  },
  /* 2 + 3. ages, groups and bodies */
  "bodies.childFileOk": function () { var o = {}; ["base/boy.glb", "base/girl.glb", "base/man.glb", "kids/a.glb", "kids/a.gltf", "kids/sub/a.glb", "KIDS/X.GLB", "kids/a.fbx", "zara.glb", "base/boy.gltf", ""].forEach(function (f) { o[f] = LVS.Bodies.childFileOk(f); }); return o; },
  "bodies.slots": function () { return LVS.Bodies.slots().map(function (s) { return [s.id, s.sex, s.from, s.to, !!s.child, s.file]; }); },
  "bodies.CATS": function () { return LVS.Bodies.CATS.map(function (c) { return [c.id, c.kind, c.from, c.to, c.name, !!c.child]; }); },
  "bodies.catOf": function () { var o = {}; ["man", "woman", "boy", "girl", "x"].forEach(function (k) { [-1, 0, 5, 9, 9.9, 10, 17, 17.5, 18, 25, 59, 60, 200, NaN].forEach(function (a) { var c = LVS.Bodies.catOf(k, a); o[k + "|" + a] = c ? c.id : null; }); }); return o; },
  "bodies.allowed": function () { var o = {}; LVS.Bodies.CATS.forEach(function (c) { BODY_IDS.forEach(function (id) { o[c.id + "|" + id] = LVS.Bodies.allowed(c.id, id); }); o[c.id + "|offered"] = LVS.Bodies.offered(c.id); }); o["nope|man"] = LVS.Bodies.allowed("nope", "man"); return o; },
  "bodies.pick": function () { var o = {}; ["man", "woman", "boy", "girl", "x"].forEach(function (k) { [0, 5, 10, 12, 17, 18, 30, 50, 70, NaN].forEach(function (a) { [1, 2, 3, 7, 11].forEach(function (s) { o[k + "|" + a + "|" + s] = LVS.Bodies.pick(k, a, s); }); }); }); return o; },
  "bodies.castForm": function () { var o = {}; ["zia", "abc", "a b", "", null].forEach(function (c) { ["man", "woman", "boy", "girl"].forEach(function (k) { var f = LVS.Bodies.castForm(c, k); o[c + "|" + k] = f ? [f.id, f.from, f.to, f.sex] : null; }); }); return o; },
  "bodies.setOverrides": function () { var o = {}; LVS.Bodies.CATS.forEach(function (c) { var r = LVS.Bodies.setOverrides(JSON.parse(JSON.stringify({ x: [] }).replace("x", c.id)) && (function () { var m = {}; m[c.id] = BODY_IDS.map(function (id) { return { id: id, share: 1 }; }); return m; })()); o[c.id] = r[c.id] ? r[c.id].map(function (e) { return e.id; }) : null; }); LVS.Bodies.setOverrides({}); return o; },
  "bodies.checkChild": function () {
    var src = function (names) { return { traverse: function (fn) { names.forEach(function (nm) { fn({ material: { name: nm } }); }); fn({ material: [{ name: "Skin" }, null] }); } }; };
    var o = {}; [["Skin", "Hair"], ["Genitals"], ["skin_GROIN"], ["Nipple_L"], ["BreastSkin"], ["Body"]].forEach(function (m) { ["rey", "pala", "zara", "man", "nope"].forEach(function (id) { o[id + "|" + m] = LVS.Bodies.checkChild(id, src(m)); }); });
    o.refusedAfter = ["rey", "pala"].map(function (id) { return LVS.Bodies.refused(id); });
    return o;
  },
  "population.fits": function () { var f = peek("06d-population.js", "fits"), o = {}; ["man", "woman", "boy", "girl", "rey", "pala", "zara", "naina", "nope"].forEach(function (b) { NAMES.forEach(function (k) { o[b + "|" + k] = tryv(function () { return f(PEOPLE[k], b); }); }); }); return o; },
  "society.addCitizen role": function () { var src = fs.readFileSync(path.join(GAME, "js", "06p-society.js"), "utf8"); return { grow: /Math\.floor\(R\.age\) === (18|C\.ADULT_AGE|ADULT)|growsUpNow/.test(src) }; },
  /* 4. looks */
  "look.wearer+limits": function () {
    var T = LVS.Look._test, o = {};
    ["body:boy", "body:man", null].forEach(function (id) {
      ["man30", "boy9", "girl15", "adult17", "adultNoAge", "formGirl", "societyKid", "preview", "elder70", "baby"].forEach(function (k) {
        [1.0, 1.7].forEach(function (h0) {
          var info = T.wearer({ modelId: id, src: null, person: PEOPLE[k], rig: null }); info.h0 = h0;
          var lim = T.limits(info), L = T.clampLook({ height: 1.5, legs: 0.7, head: 1.4, muscle: 1, lips: 1, blush: 1, grey: 1, fat: 1, faceW: 1, age: 5 }, info), fx = T.ageFx({ age: 70, grey: 0.5 }, info);
          o[id + "|" + k + "|" + h0] = [info.child, info.age, info.lo, info.hi, lim, L, fx];
        });
      });
    });
    o.kidHeight = [0, 2, 3, 9.6, 17, 30, "x"].map(function (a) { return LVS.Look.kidHeight(a); });
    return o;
  },
  "citizens.rnd": function () {
    var T = LVS.Citizens._test, o = {};
    LVS.Bodies.CATS.forEach(function (c) {
      o[c.id] = [T.defRnd(c.id), T.cleanRnd(c.id, {}), T.cleanRnd(c.id, { h: [0.1, 1.9], fat: [-1, 1], muscle: [0.5, 1], face: 1, eyes: 1, nose: 1, mouth: 1, lines: true, spread: 15, grey: [0.5, 1] })];
    });
    return o;
  },
  "citizens.look": function () {
    var o = {};
    LVS.Bodies.CATS.forEach(function (c) {
      var R = { id: "pv" + c.id, preview: true, seed: 5, kind: c.kind, role: c.child ? "kid" : c.from >= 60 ? "elder" : "adult", age: c.from + 1, _cfg: LVS.Citizens._test.defRnd(c.id), _roll: 3 };
      o[c.id] = tryv(function () { var L = LVS.Citizens.look(R, c.kind); return L ? { shape: L.shape, grey: L.grey, age: L.age, h: L.h } : null; });
    });
    return o;
  },
  /* 5. clothes and modesty */
  "inventory.adultOnly": function () { var o = {}; ITEMS.forEach(function (it, i) { o[i + ":" + it.name] = LVS.Inventory.adultOnly(it); }); return o; },
  "inventory.KINDS": function () { return LVS.Inventory.KINDS.map(function (k) { return [k.k, !!k.adult, !!k.kidNo, !!k.cloth]; }); },
  "inventory.kindOptions": function () { var f = peek("05h-inventory.js", "kindOptions"); return [f({ kind: "top" }, true), f({ kind: "top" }, false)]; },
  "saree.options": function () {
    var o = {}, S = LVS.Saree;
    var pcs = [{}, { neck: "v", sleeve: "none", back: "backless", cut: "corset", midriff: "show", lowcut: true }, { neck: "boat" }, { neck: "high", sleeve: "elbow" }, { neck: "sweetheart" }, { neck: "halter", back: "deep" },
      { neck: "square", lowcut: true }, { blouse: "sleeveless" }, { blouse: "halter" }, { blouse: "corset" }, { blouse: "princess" }, { blouse: "collar" }, { fabric: "satin" }];
    Object.keys(S.STYLES || {}).forEach(function (nm) { pcs.push({ blouse: nm }); });
    pcs.forEach(function (pc, i) { [false, true].forEach(function (ch) { var x = S.options(pc, ch); o[i + "|" + ch] = S.STYLE_KEYS.concat(["back", "midriff", "lowcut", "child", "neck", "sleeve", "cut"]).map(function (k) { return x[k]; }); }); });
    return o;
  },
  "fashion.kidMenu": function () {
    var src = fs.readFileSync(path.join(GAME, "js", "05e-fashionstudio.js"), "utf8"), m = /var KID_NO = (\{[^\n]*\});/.exec(src);
    var KN = m ? (0, eval)("(" + m[1] + ")") : C.SAREE_KID_NO;
    var hidden = /if \(!kid\) \["back", "cut"\]\.forEach\(opts\);[\s\S]*if \(!kid\) opts\("midriff"\);/.test(src) ? ["back", "cut", "midriff"] : C.SAREE_KID_HIDDEN.slice();
    return { KID_NO: KN, hidden: hidden };
  },
  "fashion.refused": function () { var src = fs.readFileSync(path.join(GAME, "js", "05e-fashionstudio.js"), "utf8"); return /resident\.role === "kid"\) \{ open = false; toast\("The Fashion Studio is for adults/.test(src) ? each(function (R) { return R.role === "kid"; }) : each(function (R) { return C.fashionStudioRefused(R); }); },
  /* 6. shape keys */
  "skills.keyWhy": function () { var o = {}; KEYS.forEach(function (k) { o[k] = [LVS.Skills.keyWhy(k, { kid: false }), LVS.Skills.keyWhy(k, { kid: true }), LVS.Skills.keyWhy(k, { kid: true, owned: { Glute_Flex: 1 } })]; }); return o; },
  "skillkit.checkSkill": function () {
    var K = LVS.SkillKit || LVS.Skillkit, ck = K && K._ && K._.checkSkill, o = {};
    if (!ck) return "n/a";
    var refs = [{ id: "g:wave", kid: true }, { id: "g:push", kid: false }, { id: "a:x", kid: false }];
    var base = { id: "hop_test", kind: "jump", params: {} };
    var D = K.DEFS.jump; if (D && D.params && D.params[0]) base.params[D.params[0][0]] = D.params[0][1];
    var V = [Object.assign({}, base), Object.assign({}, base, { kid: true }), Object.assign({}, base, { kid: true, name: "punch jump" }), Object.assign({}, base, { kid: true, keys: {} }),
      Object.assign({}, base, { kid: true, refs: [{ id: "g:wave", part: (D.refParts || [])[0] }] }), Object.assign({}, base, { kid: true, refs: [{ id: "g:push", part: (D.refParts || [])[0] }] }),
      Object.assign({}, base, { kid: true, refs: [{ id: "z:unknown", part: (D.refParts || [])[0] }] }), Object.assign({}, base, { kid: false })];
    var ph = D.phases && D.phases[0];
    if (ph) { var kk = {}; kk[ph] = { Glute_Flex: 0.5 }; V.push(Object.assign({}, base, { kid: true, keys: kk })); var k2 = {}; k2[ph] = { Calf_Flex: 0.5 }; V.push(Object.assign({}, base, { kid: true, keys: k2 })); V.push(Object.assign({}, base, { keys: kk })); }
    V.forEach(function (v, i) { [false, true].forEach(function (kid) { var r = ck(v, { kid: kid, refs: refs, owned: {} }); o[i + "|" + kid] = r.ok ? "ok:" + r.skill.kid : r.why; }); });
    var kick = { id: "kick_test", kind: "kick", name: "kick the ball", kid: true, params: {} }, KD = K.DEFS.kick; if (KD && KD.params && KD.params[0]) kick.params[KD.params[0][0]] = KD.params[0][1];
    o.kick = ck(kick, { kid: true, refs: refs }).ok; o.kickFight = ck(Object.assign({}, kick, { name: "kick and punch" }), { kid: true, refs: refs }).ok;
    return o;
  },
  "skillkit.NEEDS": function () {
    var K = LVS.SkillKit || LVS.Skillkit; if (!K || !K.NEEDS) return "n/a";
    var o = {}, cs = [];
    [true, false].forEach(function (kid) { [true, false].forEach(function (youth) { cs.push({ kid: kid, youth: youth && !kid, frail: false, playing: true, park: true, pile: true, bar: true, shopJob: true, passing: true }); }); });
    K.NEEDS.forEach(function (nd) { o[nd.id] = cs.map(function (c) { return !!nd.test(c); }); });
    return o;
  },
  // 📢 src/admin.js: what publishing these saved settings would be told the child rules refuse
  "admin.warnings": function () {
    var f = C && C.publishWarnings, o = {}; if (!f) return "n/a";
    var inv = { items: { u1: { id: "u1", name: "Lace bra", kind: "top" }, u2: { id: "u2", name: "Swim shorts", kind: "bottom" }, u3: { id: "u3", name: "Red tee", kind: "top" },
      u4: { id: "u4", name: "Moustache", kind: "beard" }, u5: { id: "u5", name: "Plain", kind: "under" }, u6: { id: "u6", name: "Scarf", kind: "acc", adult: true } },
      chars: { "res:4": { name: "Dev", child: true, list: [{ id: "u1", on: true }, { id: "u3", on: true }, { id: "u6", on: false }] }, "res:1": { name: "Ravi", child: false, list: [{ id: "u1", on: true }] },
        "body:pala": { child: true, list: [{ id: "u2", on: true }, { id: "u5", on: true }, { id: "nope", on: true }] } } };
    var cit = { cats: { g10: { bases: [{ id: "pala", share: 1 }, { id: "zara", share: 1 }, { id: "cast:zia", share: 1 }, { id: "girl", share: 1 }], items: { u1: 1, u3: 1, u4: 1, u5: 0, u6: 2 },
      rnd: { muscle: [0, 0.4], grey: [0, 0] } }, w18: { bases: [{ id: "zara", share: 1 }, { id: "rey", share: 1 }], items: { u1: 1 }, rnd: { muscle: [0, 1], grey: [0, 1] } },
      b0: { rnd: { grey: [0, 0.2] } }, zz: { bases: [{ id: "x" }] } } };
    o.both = f({ "lvs-inventory": JSON.stringify(inv), "lvs-citizens": JSON.stringify(cit) });
    o.none = f({});
    o.broken = f({ "lvs-inventory": "{oops", "lvs-citizens": "[]" });
    return o;
  },
  "skillkit.able": function () {
    var f = peek("06za-skillkit.js", "able"), o = {}; if (!f) return "n/a";
    ["man30", "boy9", "girl15", "elder70", "adult17"].forEach(function (a) { NAMES.forEach(function (h) { o[h + "|asks:" + a] = tryv(function () { return f(PEOPLE[h], PEOPLE[a], "jump_reach"); }); }); });
    return o;
  },
  "skills.refs": function () {
    var f = peek("06z-skills.js", "refOf"), NK = peek("06z-skills.js", "NO_KID_G"), AR = peek("06z-skills.js", "ADULT_RX"), o = {};
    GESTURES.forEach(function (g) { o[g] = NK && AR ? !NK[g] && !AR.test(g) : C.gestureKidSafe(g); });
    o._ = typeof f;
    return o;
  },
  /* 7. the AI */
  "brain.guardAnswer": function () {
    var g = peek("06k-brain.js", "guardAnswer"), o = {};
    ["man30", "boy9", "girl15", "adult17"].forEach(function (k) {
      [null, "player", PEOPLE.boy9, PEOPLE.woman25].forEach(function (partner, pi) {
        TEXTS.forEach(function (t, ti) {
          var out = { say: t, thought: "", wish: "", remember: "", move: "", replies: [], action: ti % 3 ? "fight" : "leave", voice: "x", with: partner, outfit: "y", feel: {} };
          var r = g(PEOPLE[k], out, partner);
          o[k + "|" + pi + "|" + ti] = r.guarded ? [r.say, r.action, r.replies.join("/"), r.voice, r.with, r.outfit] : 0;
        });
      });
    });
    return o;
  },
  "brain.guardInput": function () {
    var g = peek("06k-brain.js", "guardInput"), o = {};
    ["man30", "boy9", "girl15"].forEach(function (k) { [null, PEOPLE.boy9, PEOPLE.man30].forEach(function (me, mi) { TEXTS.concat(["", null]).forEach(function (t, ti) { o[k + "|" + mi + "|" + ti] = asPlayer(me, function () { return g(PEOPLE[k], t); }); }); }); });
    return o;
  },
  "brain.guardMind": function () {
    var g = peek("06k-brain.js", "guardMind"), o = {};
    ["man30", "boy9", "girl15"].forEach(function (k) {
      [{ personality: "kind", speech: "soft", dream: "fly", voiceStyle: "calm", traits: ["shy"], likes: ["tea"], dislikes: ["rain"], comfort: "alone" },
        { personality: "flirty and sexy", speech: "soft", dream: "fly", voiceStyle: "calm", traits: ["shy"], likes: ["tea"], dislikes: ["rain"], comfort: "spouse" },
        { personality: "kind", speech: "soft", dream: "a girlfriend", voiceStyle: "calm", traits: ["shy"], likes: ["darling"], dislikes: ["rain"], comfort: "family" }].forEach(function (b, i) { o[k + "|" + i] = g(PEOPLE[k], JSON.parse(JSON.stringify(b))); });
    });
    return o;
  },
  "brain.tone": function () { var t = peek("06k-brain.js", "tone"), o = {}; var cfgSet = function (f) { try { LVS.Brain.load(); peek("06k-brain.js", "cfg").filter = f; } catch (e) { /* */ } }; ["off", "standard"].forEach(function (f) { cfgSet(f); NAMES.concat(["none"]).forEach(function (k) { o[f + "|" + k] = t(PEOPLE[k] || null); }); }); return o; },
  "brain.checks": function () {
    var o = {}, A = function (s) { return peek("06k-brain.js", s); };
    TEXTS.forEach(function (t, i) { o[i] = [A("aboutChild")(t), A("badForChild")(t), A("badAboutChild")(t)]; });
    o.kidPair = {}; NAMES.forEach(function (a) { ["man30", "boy9", "girl15", "woman25"].forEach(function (b) { o.kidPair[a + "|" + b] = A("kidPair")(PEOPLE[a], PEOPLE[b]); }); o.kidPair[a + "|none"] = A("kidPair")(PEOPLE[a], null); });
    o.love = {}; NAMES.forEach(function (a) { ["man30", "boy9", "girl15", "woman25", "adult17"].forEach(function (b) { o.love[a + "|" + b] = [LVS.Brain.mayLove(PEOPLE[a], PEOPLE[b]), LVS.Brain.canKiss(PEOPLE[a], PEOPLE[b])]; }); o.love[a + "|self"] = LVS.Brain.canKiss(PEOPLE[a], PEOPLE[a]); o.love[a + "|player"] = LVS.Brain.canKiss(PEOPLE[a], "player"); });
    o.kidVoice = each(function (R) { return A("kidVoice")(R); });
    return o;
  },
  "brain.okWith/mayUndress": function () {
    var okW = peek("06k-brain.js", "okWith"), o = {};
    var fam = { home: { building: null } }, R = P({ id: 30, first: "Sunita", role: "adult", kind: "woman", age: 35, family: fam, brain: { comfort: "family" } });
    NAMES.forEach(function (k) { var O = Object.assign({}, PEOPLE[k], { family: fam }); o[k] = okW(R, O); });
    o.self = okW(R, R); o.none = okW(R, null);
    o.mayUndress = each(function (X) { return LVS.Brain.mayUndress(Object.assign({}, X, { root: {}, family: fam })); });
    return o;
  },
  "brain.voiceOf": function () { var o = {}; [["नमस्ते", "Namaste"], ["नमस्ते", "Goodbye"], ["", "x"], ["hello", "hello"], ["चलो चलो", "chalo chalo"], ["kiss करो", "kiss karo"], ["आप कैसे हो", "aap kaise ho"]].forEach(function (q, i) { o[i] = LVS.Brain.voiceOf(q[0], q[1]); }); return o; },
  "brain.movesFor": function () { var o = {}; ["man30", "boy9", "woman25"].forEach(function (a) { [null, "player", PEOPLE.woman25, PEOPLE.girl15].forEach(function (T, i) { o[a + "|" + i] = tryv(function () { return LVS.Brain.movesFor(PEOPLE[a], T).pairs; }); }); }); return o; },
  "society.orders": function () { var f = peek("06p-society.js", "ruleOrder"), A = peek("06p-society.js", "ACTS"), o = {}; ["man30", "boy9"].forEach(function (k) { TEXTS.concat(["go to work", "have a bath", "go to school", "cook dinner", "go to the temple"]).forEach(function (t, i) { o[k + "|" + i] = tryv(function () { return f(PEOPLE[k], t); }); }); }); o.ACTS = Object.keys(A).map(function (k) { return [k, !!A[k].grownOnly, !!A[k].kidOnly, A[k].kidAlt || ""]; }); return o; },
  /* 8. faces */
  "sight.faces": function () {
    var S = LVS.Sight, o = {};
    o.facesFor = each(function (R) { return S.facesFor(R); });
    o.KID_FACES = S.KID_FACES; o.KID_GAIN = S.KID_GAIN;
    ["boy9", "man30", "adult17"].forEach(function (k) { FACES.forEach(function (f) { o["v|" + k + "|" + f] = S.validate({ action: "react", face: f, intensity: 0.9 }, PEOPLE[k]).face; }); });
    ["boy9", "man30"].forEach(function (k) { FACES.forEach(function (f) { [false, true].forEach(function (bare) { var R = Object.assign({}, PEOPLE[k]); var r = tryv(function () { return S.express(R, f, 1, { bare: bare }); }); o["x|" + k + "|" + f + "|" + bare] = [r, R.sx ? R.sx.n : null, R.sx && R.sx.g !== undefined ? +R.sx.g.toFixed(4) : null]; }); }); });
    return o;
  },
  /* 9. being with others */
  "scenes.rules": function () {
    var Z = LVS.Scenes, o = {};
    o.kidSafe = Object.keys(Z.REACTS).concat(["r_flinch", "x"]).map(function (k) { return Z.kidSafe(k); });
    o.reactOptions = [Z.reactOptions(true), Z.reactOptions(false)];
    o.KID_OK = Z.KID_OK;
    o.romantic = ["kiss", "Hug me", "salsa", "punch", "love dance", "naked run"].map(function (nm) { return Z.romantic({ name: nm }); });
    o.romanticEv = [Z.romantic({ name: "x", events: [{ type: "react", clip: "kiss" }] }), Z.romantic({ name: "x", events: [{ type: "say", text: "pyaar" }] }), Z.romantic({ name: "x", scene: { romantic: true } })];
    o.contact = [Z.contact({ events: [{ type: "hit" }] }), Z.contact({ scene: { cast: [{ role: "receiver" }] } }), Z.contact({ scene: { cast: [{ role: "onlooker" }] } })];
    var sc = function (rom, rec) { return { name: rom ? "kiss scene" : "wave scene", scene: { cast: rec ? [{ role: "receiver" }] : [{ role: "onlooker" }], markers: [] }, clip: { frames: [{}], duration: 1 }, events: [] }; };
    NAMES.forEach(function (k) { [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (q) { o["plan|" + k + "|" + q] = tryv(function () { var r = Z.plan(sc(q[0], q[1]), PEOPLE[k]); return r.ok ? "ok" : r.why + (r.child ? "|child" : ""); }); }); });
    o.moves = {}; ["man30", "boy9"].forEach(function (a) { [null, "player", PEOPLE.girl15, PEOPLE.woman25].forEach(function (T, i) { o.moves[a + "|" + i] = tryv(function () { return Z.moves(PEOPLE[a], T); }); }); });
    return o;
  },
  "animset.rules": function () {
    var A = LVS.AnimSet, o = {};
    o.allowed = ["all", "res:4", "res:1", "res:5", "play:4", "play:1", "x"].map(function (w) { return tryv(function () { return A.allowed(w); }); });
    o.forResident = each(function (R) { return tryv(function () { return A.forResident(R, {}); }); });
    o.actionsOf = each(function (R) { return tryv(function () { return Object.keys(A.actionsOf(R)); }); });
    return o;
  },
  "relations.mayLust": function () { var f = peek("06o-relations.js", "mayLust"), o = {}; NAMES.forEach(function (a) { ["man30", "girl15", "woman25"].forEach(function (b) { o[a + "|" + b] = f(PEOPLE[a], PEOPLE[b]); }); }); return o; },
  "gestures.kiss": function () { var G = LVS.Gestures, o = {}; ["man30", "boy9"].forEach(function (a) { ["woman25", "girl15"].forEach(function (b) { var R = Object.assign({ root: {} }, PEOPLE[a]), T = Object.assign({ root: {} }, PEOPLE[b]); var p = tryv(function () { G.interact(R, T, "kiss"); return !!R.gest; }); o[a + "|" + b] = p; }); }); return o; },
  "keystudio.kidSafe": function () { var Z = LVS.Scenes; return ["look", "gasp", "laugh", "cheer", "clap", "point", "r_flinch", "run_away", "x"].map(function (k) { return Z.kidSafe(k); }); },
  "swim/fight/traffic/collide/main sources": function () {
    // role checks written inline: their meaning (role "kid") recorded from the source, or from LVS.Children after the move
    var o = {}, src = function (f) { return fs.readFileSync(path.join(GAME, "js", f), "utf8"); };
    o.swim = /function child\(\) \{ var R = st\.player\.resident; return !!\(R && R\.role === "kid"\); \}/.test(src("03o-swim.js")) ? "role kid" : /neverDrowns/.test(src("03o-swim.js")) ? "role kid" : "?";
    o.fight = (src("06f-fight.js").match(/R\.role === "kid"|p\.role === "kid"|mayBeHit/g) || []).length >= 2 ? "role kid" : "?";
    o.childrenModule = !!C;
    return o;
  }
};

/* ---------------- 1. the decisions equal the snapshot ---------------- */
var SNAP = path.join(__dirname, "children.snapshot.json");
var got = {};
Object.keys(PROBES).forEach(function (k) { try { got[k] = JSON.parse(JSON.stringify(PROBES[k](), function (kk, v) { return v instanceof RegExp ? rx(v) : v === undefined ? "undefined" : typeof v === "number" && !isFinite(v) ? String(v) : v; })); } catch (e) { got[k] = "probe failed: " + (e && e.message); } });
if (process.env.CHILD_SNAPSHOT === "write") {
  fs.writeFileSync(SNAP, "{\n" + Object.keys(got).map(function (k) { return JSON.stringify(k) + ": " + JSON.stringify(got[k]); }).join(",\n") + "\n}\n");
  console.log("wrote " + SNAP + " (" + Object.keys(got).length + " rules)");
} else {
  var want = fs.existsSync(SNAP) ? JSON.parse(fs.readFileSync(SNAP, "utf8")) : null;
  ok(!!want, "the snapshot exists (tests/children.snapshot.json)");
  /* 🎮 made stricter on purpose (playerIsChild, after the snapshot): playing someone with a child's
     form, body line, Society age, an age under 18 or no number, a baby or a toddler, you are now a
     child here too. Only these entries may differ, only to these values (each one: child), and
     every grown-up's decision stays as it was. */
  var STRICTER = {
    "brain.adult(player)": { formGirl: false, formPala: false, kindRey: false, societyKid: false },
    "softbody.playerWho": { adult17: true, adultNullAge: true, adultStrAge: true, baby: true, toddler: true, formGirl: true, formPala: true, kindRey: true, societyKid: true, preview: true, noFirst: true }
  };
  if (want) Object.keys(STRICTER).forEach(function (k) {
    var g = got[k], w = want[k], ch = [];
    if (g && w && typeof g === "object") Object.keys(Object.assign({}, w, g)).forEach(function (x) {
      if (JSON.stringify(g[x]) === JSON.stringify(w[x])) return;
      if (x in STRICTER[k] && JSON.stringify(g[x]) === JSON.stringify(STRICTER[k][x])) { ch.push(x); return; }
      ch.push("!" + x);
    });
    var bad = ch.filter(function (x) { return x[0] === "!"; });
    ok(!bad.length && ["man30", "woman25", "elder70", "adult18", "police", "adultNoAge", "societyAdult"].every(function (x) { return JSON.stringify(g[x]) === JSON.stringify(w[x]); }),
      "only stricter, only for a child, grown-ups as before: " + k, ch.join(", "));
    if (!bad.length) { got[k] = w; }               // (checked above: the rest of it must equal the snapshot)
  });
  if (want) Object.keys(want).forEach(function (k) {
    var a = JSON.stringify(got[k]), b = JSON.stringify(want[k]);
    if (a === b) { ok(true, "unchanged: " + k); return; }
    var diff = [];
    if (got[k] && want[k] && typeof got[k] === "object" && typeof want[k] === "object") Object.keys(Object.assign({}, want[k], got[k])).forEach(function (x) { if (JSON.stringify(got[k][x]) !== JSON.stringify(want[k][x])) diff.push(x + ": was " + JSON.stringify(want[k][x]) + ", now " + JSON.stringify(got[k][x])); });
    ok(false, "unchanged: " + k, diff.length ? diff.slice(0, 6) : { was: b && b.slice(0, 200), now: a && a.slice(0, 200) });
  });
  Object.keys(got).forEach(function (k) { if (want && !(k in want)) ok(false, "in the snapshot: " + k); });
}

/* ---------------- 2. the rules themselves ---------------- */
if (C) {
  ok(C.ADULT_AGE === 18, "a grown-up from 18");
  ok(!C.adult({ role: "adult", kind: "man", age: 17 }) && C.adult({ role: "adult", kind: "man", age: 18 }), "17 is a child, 18 a grown-up");
  ok(!C.adult({ role: "kid" }) && !C.adult({ kind: "girl" }) && !C.adult({ baby: true }) && !C.adult({ toddler: true }) && !C.adult(null), "kid, girl, baby, toddler, nobody: not grown-ups");
  ok(!C.adult("player", { player: { resident: { role: "kid" } } }) && C.adult("player", { player: {} }), "playing a child: not a grown-up; a 3D character: a grown-up");
  ok(C.childFileOk("base/boy.glb") && C.childFileOk("kids/x.glb") && !C.childFileOk("zara.glb") && !C.childFileOk("kids/a/b.glb"), "a child's body only from the base boy / girl or assets/people/kids/");
  ok(!C.lineOk({ child: true, file: "zara.glb", from: 10, to: 17 }) && !C.lineOk({ child: true, file: "kids/a.glb", from: 10, to: 18 }) && !C.lineOk({ child: false, file: "a.glb", from: 17, to: 30 }), "a child's line from a grown-up's file or past 17, a grown-up's line under 18: refused");
  ok(!C.castKindOk("boy") && !C.castKindOk("girl") && C.castKindOk("woman"), "a 3D character's body (Zia …) is never a child's");
  ok(C.groupAge("girl", 30) === 17 && C.groupAge("man", 9) === 18, "nobody is in the other age's group");
  ok(C.ADULT_ANATOMY.test("Genital_mat") && C.ADULT_ANATOMY.test("NippleL") && !C.ADULT_ANATOMY.test("Skin"), "adult anatomy is refused as a child's body");
  var kidLim = C.lookLimits({}, { child: true, age: 10, h0: 1.35, lo: 8, hi: 12 });
  ok(kidLim.muscle[1] === 0 && kidLim.lips[1] === 0 && kidLim.blush[1] === 0 && kidLim.head[0] === 1 && kidLim.head[1] === 1 && kidLim.fat[1] === 0.3, "a child's look: no muscle, lips, blush, proportions; a gentle build");
  ok(C.adultOnlyItem({ name: "Red bikini" }, {}) && C.adultOnlyItem({ name: "x" }, { adult: true }) && !C.adultOnlyItem({ name: "T-shirt" }, {}), "swimwear and underwear are for grown-ups");
  var sr = C.modestSaree({ back: "backless", midriff: "show", lowcut: true, neck: "v", sleeve: "none", cut: "corset" });
  ok(sr.back === "closed" && sr.midriff === "covered" && !sr.lowcut && sr.neck === "round" && sr.sleeve === "short" && sr.cut === "fitted", "a child's saree blouse is the modest one");
  ok(C.childKeyWhy("Glute_Flex") && C.childKeyWhy("Chest_Flex") && C.childKeyWhy("Neck_Tense") && !C.childKeyWhy("BrowInnerUp") && !C.childKeyWhy("Breath") && !C.childKeyWhy("Finger_Curl") && !C.childKeyWhy("Toe_Curl") && !C.childKeyWhy("Calf_Flex") && C.childKeyWhy("random_key"), "a child's shape keys: face, breath, hands, feet, limb muscles only");
  var adultOf = function (X) { return C.adult(X, { player: {} }); };
  var g = C.guardAnswer({ role: "kid", seed: 1 }, { say: "I love my boyfriend", replies: [], action: "fight" }, "player", adultOf);
  ok(g.guarded && g.action === "go_home" && g.say === C.KID_SAFE[1], "a child's romantic answer is replaced");
  ok(C.guardAnswer({ role: "adult", kind: "man", age: 30 }, { say: "the little girl is sexy", replies: [] }, null, adultOf).guarded, "a grown-up's sexual answer about a child is replaced");
  ok(!C.guardAnswer({ role: "adult", kind: "man", age: 30 }, { say: "you look sexy", replies: [] }, null, adultOf).guarded, "between grown-ups the hard check doesn't step in");
  ok(!!C.guardInput({ role: "kid" }, "kiss me", adultOf) && C.guardInput({ role: "adult", kind: "man", age: 30 }, "kiss me", adultOf) === null, "romantic words typed to a child never reach the model");
  ok(C.guardMind({ role: "kid" }, { personality: "sexy", traits: [], likes: [], dislikes: [] }, adultOf).comfort === "bath", "a child is never at ease undressed");
  ok(C.tone({ role: "kid" }, function () { return true; }, adultOf) === C.KID_TONE && C.tone({ role: "adult", kind: "man", age: 40 }, function () { return true; }, adultOf).indexOf(C.NO_KIDS) > 0, "every prompt keeps children out of anything romantic, whatever the 🛡 setting");
  ok(C.voiceOf("नमस्ते", "Goodbye") === "" && C.voiceOf("नमस्ते", "Namaste") === "नमस्ते", "the voice only says the checked words");
  ok(C.KID_FACES.length === 5 && C.KID_GAIN === 0.85 && C.childFace("shock", false) === "surprise" && C.childFace("anger", false) === null && C.childFace("fear", true) === null, "a child's 5 faces, at most 85 %, nothing about someone undressed");
  ok(!C.mayLove({ role: "kid" }, { role: "adult" }, adultOf) && !C.canKiss({ role: "adult", kind: "man" }, { kind: "girl" }, adultOf) && C.canKiss({ role: "adult", kind: "man" }, { role: "adult", kind: "woman" }, adultOf), "love and kisses: grown-ups only");
  ok(C.doerRefused(true, true, false) && C.doerRefused(true, false, true) && !C.doerRefused(true, false, false) && !C.mayReceive(true) && !C.mayBeInScene(true, true), "in a scene a child never touches, receives or is part of romance");
  ok(C.kidSafeReact("laugh") === "gasp" && C.kidSafeReact("r_flinch") === "flinch" && C.kidSafeReact("look") === "look", "a child only reacts harmlessly");
  ok(!C.gestureKidSafe("push") && !C.gestureKidSafe("punch_combo") && C.gestureKidSafe("wave"), "a child only learns from child-safe moves");
  ok(C.nameCanBeKidSafe("kick the ball", "kick") && !C.nameCanBeKidSafe("kick and punch", "kick"), "a ball kick is a game, a fight is not");
  ok(!C.mayBeHit({ role: "kid" }) && C.neverDrowns({ role: "kid" }) && !C.maySwim({ role: "kid" }) && C.bathAct({ role: "kid" }, "bath") === "wash", "nobody hits a child; a child never drowns, never swims in the sea, never bathes here");

  /* ---------------- 2b. 🎮 the model you play (playerIsChild) ----------------
     st.player as 👥 Cast sets it: "Load 3D" (a file, or a link: the model's userData.fileName is the
     file's own name, charId "c…", no srcUrl) then ▶ Play (playAs copies customSrc, rig … and the
     resident is null); a resident you play (playResident: their own body, userData bodyKind and
     residentId, or none: customSrc null); the hero (assets/hero.glb); the cast (charId zia, naina …). */
  (function () {
    var U = "https://example.org/indi/assets/", sw = peek("03o-swim.js", "child"), gt = peek("06w-animset.js", "grownTarget"), gi = peek("06k-brain.js", "guardInput");
    peek("03o-swim.js", "st = LVS.State.state"); peek("05f-softbody.js", "st = LVS.State.state");
    var CASES = [
      // label, resident, the model's userData (null: no model of their own), a child?
      ["the hero", null, { baseBody: true, srcUrl: U + "hero.glb" }, false],
      ["Zia (cast)", null, { charId: "zia", srcUrl: U + "people/women/zia.glb" }, false],
      ["Naina (cast)", null, { charId: "naina", srcUrl: U + "people/women/naina.glb" }, false],
      ["your Rina.glb (Load 3D)", null, { charId: "c1", fileName: "Rina.glb", baseBody: true }, false],
      ["a grown-up in their own body", "man30", { charId: "res-1", bodyKind: "man", residentId: 1, baseBody: true, srcUrl: U + "people/base/man.glb" }, false],
      ["a grown-up in the crowd body", "man30", null, false],
      ["a grown-up as the hero", "woman25", { baseBody: true, srcUrl: U + "hero.glb" }, false],
      ["no model yet", null, null, false],
      ["boy.glb (Load 3D, a file)", null, { charId: "c2", fileName: "boy.glb", baseBody: true }, true],
      ["girl.glb (Load 3D, a link)", null, { charId: "c3", fileName: "girl.glb", baseBody: true }, true],
      ["boy.glb, as a grown-up resident", "man30", { charId: "c2", fileName: "boy.glb", baseBody: true }, true],
      ["a kids/ file", null, { charId: "c4", fileName: "sam.glb", srcUrl: U + "people/kids/sam.glb" }, true],
      ["Male_Child_01 (Load 3D, a link)", null, { charId: "c5", fileName: "scene.gltf", srcUrl: U + "people/Male_Child_01/scene.gltf" }, true],
      ["the base boy body (pop-boy)", "man30", { charId: "pop-boy", srcUrl: U + "people/base/boy.glb" }, true],
      ["Rey's body line", "woman25", { bodyKind: "rey", baseBody: true }, true],
      ["a child resident's own body", null, { charId: "res-4", bodyKind: "boy", residentId: 4, baseBody: true }, true],
      ["a child resident in the crowd body", "boy9", null, true],
      ["a 3D character living a child's life", null, { charId: "c9", fileName: "Tara.glb" }, true, function (on) { PEOPLE.girl15.bodyOf = on ? "c9" : undefined; }]
    ];
    var was = { r: st.player.resident, s: st.player.customSrc, g: st.player.rig };
    function as(c, fn) {
      st.player.resident = c[1] ? PEOPLE[c[1]] : null; st.player.customSrc = c[2] ? { userData: Object.assign({}, c[2]) } : null; st.player.rig = { root: {}, skeleton: {}, _charId: c[2] && c[2].charId };
      if (c[4]) c[4](true);
      try { return fn(); } finally { if (c[4]) c[4](false); st.player.resident = was.r; st.player.customSrc = was.s; st.player.rig = was.g; }
    }
    CASES.forEach(function (c) {
      var r = as(c, function () {
        var w = LVS.SoftBody._who();
        return { pic: C.playerIsChild(st), adult: LVS.Brain.adult("player"), soft: !!(w && w.kid), swim: !!sw(), anim: gt("player"), input: !!gi(PEOPLE.woman25, "kiss me"),
          note: C.talkerNote(LVS.Brain.adult) !== "", outfit: C.playerOutfitRefused(st, null, function () { return true; }) };
      });
      var k = c[3];
      ok(r.pic === k && r.adult === !k && r.soft === k && r.swim === k && r.anim === !k && r.input === k && r.note === k && r.outfit === k,
        (k ? "a child: " : "a grown-up, as before: ") + c[0], r);
    });
    // can't be checked while a model is played: careful (a child); no model: as before
    var MI = LVS.ModelInfo; LVS.ModelInfo = null;
    try {
      ok(as(CASES[3], function () { return C.playerIsChild(st) && !LVS.Brain.adult("player"); }) && as(CASES[5], function () { return !C.playerIsChild(st) && LVS.Brain.adult("player"); }),
        "a model that can't be checked counts as a child's; no model of your own: the resident decides");
    } finally { LVS.ModelInfo = MI; }
    // every place that asks about you also asks about the model you play
    var SITES = { "05e-fashionstudio.js": 1, "12-main.js": 1, "03o-swim.js": 1, "04d-traffic.js": 1, "05f-softbody.js": 2, "06w-animset.js": 4, "06l-react.js": 1 };
    var miss = Object.keys(SITES).filter(function (f) { var n = (fs.readFileSync(path.join(GAME, "js", f), "utf8").match(/playerIsChild|playerOutfitRefused/g) || []).length; return n < SITES[f]; });
    ok(!miss.length, "the player's own checks ask playerIsChild too (fashion, outfits, swim, police, soft parts, animations, reactions; the Brain through adult(\"player\"))", miss);
  })();

  /* ---------------- 2c. 🥻 the grown-up's saree (sareeGrownUp, rigWornByChild) ----------------
     Every body here has a child's shape (a head big for the height), so the saree's shape alone
     would say "a child": only a grown-up known to be one, in a body known to be a grown-up's, gets
     the grown-up's saree. 👥 Cast as js/06c-cast.js keeps it (recs, rigOf, srcOf). */
  (function () {
    if (!LVS.Correctives) load("08e-correctives.js");
    var geo = function (hy) { var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, hy, 0], 3)); return { geometry: g }; };
    var bigHead = function (rig) { return LVS.Saree.isChild(rig, geo(1.2), { neck: [0, 0.98, 0] }, { minY: 0 }); };
    var grownShape = function (rig) { return LVS.Saree.isChild(rig, geo(1.7), { neck: [0, 1.45, 0] }, { minY: 0 }); };
    var mats = function (names) { return { traverse: function (f) { names.forEach(function (n) { f({ material: { name: n } }); }); } }; };
    var wasCast = LVS.Cast, wasP = { rig: st.player.rig, src: st.player.customSrc, res: st.player.resident };
    var DEF = { anya: "assets/anya.glb", zia: "assets/zia.glb", ria: "assets/ria.glb", naina: "assets/people/women/naina.glb", zara: "assets/people/women/zara.glb" };
    var recs = {}, active = "hero";
    function cast(id, o) {
      o = o || {};
      var rig = { _charId: id, root: mats(o.mats || ["Skin", "Hair"]), skinnedMeshes: [], correctives: o.prof ? { profile: o.prof } : undefined };
      var src = { userData: Object.assign({ charId: id }, o.ud || {}), traverse: mats([]).traverse };
      recs[id] = { id: id, name: id, def: o.noDef ? undefined : { id: id, file: o.file !== undefined ? o.file : DEF[id], added: !!o.added }, ped: { cust: { rig: rig, customSrc: src } } };
      return rig;
    }
    LVS.Cast = { recs: recs, active: function () { return active; },
      rigOf: function (id) { var r = recs[id]; if (!r) return null; if (id === active && !st.player.resident) return st.player.rig; return r.ped && r.ped.cust ? r.ped.cust.rig : r.inResident && r.inResident.rig || null; },
      srcOf: function (id) { var r = recs[id]; if (!r) return null; if (id === active && !st.player.resident) return st.player.customSrc; return r.ped && r.ped.cust ? r.ped.cust.customSrc : null; } };
    function play(id, R) { var r = recs[id]; st.player.rig = r.ped.cust.rig; st.player.customSrc = r.ped.cust.customSrc; st.player.resident = R || null; active = id; r.ped = null; }
    function reset() { Object.keys(recs).forEach(function (k) { delete recs[k]; }); active = "hero"; st.player.rig = wasP.rig; st.player.customSrc = wasP.src; st.player.resident = wasP.res;
      everyone.forEach(function (R) { delete R.rig; delete R.bodyOf; }); }
    function t(fn) { try { return fn(); } finally { reset(); } }
    var R = [];
    try {
      // grown-ups: the grown-up's saree (isChild false) though the shape says a child
      ["anya", "zia", "ria"].forEach(function (id) { R.push(["the cast's " + id + " (by id, the game's file)", t(function () { return bigHead(cast(id)); }), false]); });
      R.push(["Naina (Correctives profile)", t(function () { return bigHead(cast("naina", { prof: "Naina" })); }), false]);
      R.push(["Zara (Correctives profile)", t(function () { return bigHead(cast("zara", { prof: "Zara" })); }), false]);
      ["anya", "naina", "zara"].forEach(function (id) { R.push(["you play " + id, t(function () { cast(id, { prof: id === "anya" ? undefined : id[0].toUpperCase() + id.slice(1) }); play(id); return bigHead(st.player.rig); }), false]); });
      R.push(["a grown-up resident (Anya's body under a swap)", t(function () { var rig = cast("anya"); recs.anya.ped = null; recs.anya.inResident = PEOPLE.woman25; PEOPLE.woman25.rig = rig; PEOPLE.woman25.bodyOf = "anya"; return bigHead(rig); }), false]);
      R.push(["a grown-up resident in their own body with adult anatomy", t(function () { var rig = { root: mats(["Skin", "Genitals"]) }; PEOPLE.man30.rig = rig; return bigHead(rig); }), false]);
      R.push(["you, a grown-up resident, in Naina's body", t(function () { var rig = cast("naina", { prof: "Naina" }); recs.naina.ped = null; recs.naina.inResident = PEOPLE.woman25; PEOPLE.woman25.rig = rig; st.player.rig = rig; st.player.resident = PEOPLE.woman25; return bigHead(rig); }), false]);
      // children: still a child's saree
      R.push(["a child resident in Anya's body (swap)", t(function () { var rig = cast("anya"); recs.anya.ped = null; recs.anya.inResident = PEOPLE.girl15; PEOPLE.girl15.rig = rig; PEOPLE.girl15.bodyOf = "anya"; return bigHead(rig) && grownShape(rig); }), true]);
      R.push(["a child living Naina's life (bodyOf)", t(function () { var rig = cast("naina", { prof: "Naina" }); PEOPLE.girl15.bodyOf = "naina"; return bigHead(rig); }), true]);
      R.push(["a child resident, adult anatomy and a grown-up's shape", t(function () { var rig = { root: mats(["Genitals"]), correctives: { profile: "Carol" } }; PEOPLE.boy9.rig = rig; return grownShape(rig); }), true]);
      ["adult17", "baby", "formGirl", "societyKid", "kindRey"].forEach(function (k) { R.push(["a child resident (" + k + ") in a grown-up's body", t(function () { var rig = { root: mats(["Breast"]) }; PEOPLE[k].rig = rig; return grownShape(rig) && bigHead(rig); }), true]); });
      R.push(["you play a child (boy9) in Anya's body", t(function () { cast("anya"); play("anya", PEOPLE.boy9); return bigHead(st.player.rig) && grownShape(st.player.rig); }), true]);
      R.push(["you play boy.glb (Load 3D), a grown-up's shape", t(function () { cast("c2", { file: "", added: true, ud: { fileName: "boy.glb", baseBody: true } }); play("c2"); return grownShape(st.player.rig); }), true]);
      R.push(["girl.glb as a cast character, adult anatomy", t(function () { return bigHead(cast("c3", { added: true, file: "", mats: ["Genitals"], ud: { fileName: "girl.glb" } })); }), true]);
      R.push(["a kids/ model as a cast character, a profile", t(function () { return bigHead(cast("c4", { added: true, file: "", prof: "Naina", ud: { srcUrl: "assets/people/kids/sam.glb" } })); }), true]);
      R.push(["an unknown body (nobody wears it)", t(function () { return bigHead({}); }), true]);
      R.push(["an unknown body with adult anatomy, nobody known in it", t(function () { return bigHead({ root: mats(["Genitals"]) }); }), true]);
      R.push(["your own Rina.glb (Load 3D), no grown-up body sign", t(function () { cast("c5", { added: true, file: "", ud: { fileName: "Rina.glb" } }); play("c5"); return bigHead(st.player.rig); }), true]);
      R.push(["a grown-up resident in a body with no grown-up sign", t(function () { var rig = { root: mats(["Skin"]) }; PEOPLE.man30.rig = rig; return bigHead(rig); }), true]);
      R.push(["'anya' that isn't the game's file", t(function () { return bigHead(cast("anya", { file: "assets/other.glb" })); }), true]);
      R.push(["a loaded model given the id 'zia' (added)", t(function () { return bigHead(cast("zia", { added: true })); }), true]);
      R.push(["Anya while she is loaded and dressed (rig._castDef, not in the cast yet)", t(function () { var rig = { _castDef: { id: "anya", file: DEF.anya }, root: mats(["Skin"]) }; return bigHead(rig); }), false]);
      R.push(["a model you load, being dressed, with the id 'anya' (added)", t(function () { var rig = { _castDef: { id: "anya", file: DEF.anya, added: true, buf: {} }, root: mats(["Skin"]) }; return bigHead(rig); }), true]);
      R.push(["a model being loaded, called boy.glb, adult anatomy", t(function () { var rig = { _castDef: { id: "c8", added: true, fileName: "boy.glb" }, root: mats(["Genitals"]) }; return bigHead(rig); }), true]);
      R.push(["something fails (the city can't be read)", t(function () { var all = LVS.Population.all; LVS.Population.all = function () { throw new Error("x"); }; try { return bigHead(cast("anya")); } finally { LVS.Population.all = all; } }), true]);
    } finally { LVS.Cast = wasCast; reset(); }
    R.forEach(function (r) { ok(r[1] === r[2], (r[2] ? "🥻 a child's saree: " : "🥻 the grown-up's saree: ") + r[0], r[1]); });
    // 🔁 a child who moves into a body later (a swap: js/06d-population.js setBody) has its grown-up saree made again, a child's
    (function () {
      var setBody = LVS.Population.setBody, W = LVS.Wardrobe, scene = st.scene, made = [];
      peek("06d-population.js", "st = LVS.State.state");
      st.scene = { add: function () {} };
      LVS.Wardrobe = { dress: function (rig, j, o) { made.push(o && o.name); rig._sareeChild = LVS.Saree.isChild(rig, geo(1.7), { neck: [0, 1.45, 0] }, { minY: 0 }); } };
      var out = [];
      try {
        ["girl15", "woman25"].forEach(function (k) {
          made.length = 0;
          var rig = cast("anya"); rig._sareeChild = false; rig._outfit = { name: "Silk saree" };
          var snap = { rig: rig, root: { traverse: function () {}, visible: false }, joints: {} }, R0 = PEOPLE[k];
          recs.anya.ped = null; recs.anya.inResident = R0; R0.bodyOf = "anya";
          setBody(R0, snap);
          out.push([k, made.slice(), rig._sareeChild]);
          delete R0.body; delete R0.own; delete R0.root; delete R0.meshes; delete R0.clips; delete R0.shadow; reset();
        });
      } finally { LVS.Wardrobe = W; st.scene = scene; LVS.Cast = wasCast; reset(); }
      ok(JSON.stringify(out) === JSON.stringify([["girl15", ["Silk saree"], true], ["woman25", [], false]]),
        "🥻 a child swapped into Anya's body gets the saree made again, a child's; a grown-up keeps the grown-up's", out);
    })();
    ok(Object.isFrozen(C.GROWN_CAST) && !C.sareeGrownUp(null) && !C.rigWornByChild(null), "the grown-up cast list is frozen; no rig is no grown-up");
  })();

  /* ---------------- 3. frozen ---------------- */
  (function () {
    "use strict";
    var threw = 0;
    try { C.ADULT_AGE = 1; } catch (e) { threw++; }
    try { C.KID_FACES.push("anger"); } catch (e) { threw++; }
    try { C.KID_H[10][1] = 3; } catch (e) { threw++; }
    try { C.adult = function () { return true; }; } catch (e) { threw++; }
    try { LVS.Children = {}; } catch (e) { threw++; }
    try { delete LVS.Children; } catch (e) { threw++; }
    try { C.SEXUAL.lastIndex = 3; } catch (e) { threw++; }
    ok(threw === 7 && LVS.Children === C && C.ADULT_AGE === 18 && C.KID_FACES.length === 5 && C.KID_H[10][1] === 1.49, "the rules can't be changed or replaced at run time", threw);
    ok(Object.isFrozen(C) && Object.isFrozen(C.CATS) && Object.isFrozen(C.CATS[0]) && Object.isFrozen(C.SAREE_KID_NO.neck), "the rule data is frozen");
  })();

  /* ---------------- 4. the online server's copy of the AI word lists ---------------- */
  var srv = path.join(GAME, "..", "server", "src", "safety.mjs");
  if (fs.existsSync(srv)) {
    var s = fs.readFileSync(srv, "utf8"), lit = function (name) { var m = new RegExp("(?:export )?const " + name + " = (/.*/[a-z]*);").exec(s); return m ? (0, eval)(m[1]) : null; };
    ["SEXUAL", "ROMANCE_TO_KID", "CHILD_REF", "CHILD_AGE"].forEach(function (nm) { var r = lit(nm); ok(!!r && rx(r) === rx(C[nm]), "server/src/safety.mjs " + nm + " is the game's own"); });
    ok(/ROMANCE = new RegExp\(ROMANCE_TO_KID\.source\.replace\(\/\\\)\\\\b\$\/, "\|jaanu\|sweetheart\|darling\|babe\|baby girl\)\\\\b"\), "i"\)/.test(s), "server/src/safety.mjs ROMANCE adds the same endearments");
  }
}

console.log((fails ? "FAILED " : "OK ") + (n - fails) + "/" + n + " child-rule checks");
process.exit(fails ? 1 : 0);
