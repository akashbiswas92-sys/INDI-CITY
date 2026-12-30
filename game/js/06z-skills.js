/* MODULE 6z: 🎯 SKILLS — residents learn to do things with their own bodies, by trying.

   A skill is a goal, the objects it needs, a way to tell how well it went
   (its measure) and a motion. A motion is timed keyframes over the
   animator's channels (js/08-animator.js: every joint, fingers and thumbs
   included) and the body's own shape keys that are allowed (face effort,
   Breath, the body's muscles: see keyWhy), with events (the fingers
   close at t, let go at t), made from a few parameters the learner can
   change (how far the arm goes back, how fast it swings, when the fingers
   open, how tight they hold, how wide the feet are …).

   Nothing is faked: a throw poses the resident's real rig, 120 times a
   second while the arm moves, and the ball (a 200 g rubber ball, r 6.5 cm)
   goes where the hand sends it: the hand's own velocity at the moment the
   fingers open (measured from the posed bones), then gravity, light air
   drag, bounces and rolling on the ground (js/03-physics.js), off walls.
   While it is held the fingers must close round it enough for how hard the
   hand pulls it (gripNeed: else it slips); the body's centre of mass, and
   where it is heading (the "capture point"), must stay over the feet, or
   they stagger (a fall: the attempt failed). A catch: the hands must be
   where the ball comes and close in time.

   Learning, by attempts that fail and succeed:
   - without AI (always): an evolution strategy over the parameters (a
     random change round the best so far, its step size growing after a
     better try and shrinking after a worse one, restarts when stuck) plus
     what a person would conclude ("3 m short: swing faster" — the swing
     time goes by √(landed / target); "it slipped: hold tighter"; "lost my
     balance: feet wider"; "1 m to the left: aim right"). Every attempt is
     remembered with a short note.
   - with the player's own AI (js/06k-brain.js, only if they added a key or
     model): before the first try it is asked for the first motion (from a
     description of the body, the goal and the references below), and after
     each round of 5 tries it gets the results and answers with changes in
     words and numbers; everything it says is checked (known parameters
     within their limits, known channels, allowed shape keys present on
     this body, known references). One request per round, at most
     AI_CAP an hour.
   - 📚 references: the moves that already exist — 🎭 gestures (built in and
     learned), 🎬 your own actions (Action Studio / 🎞 Keyframe Studio),
     the game's own walk, run and jump, skills already learned, and the
     clips that came inside a model (sampled on the rig through the game's
     own bone mapping, then measured back into channels). Each is sampled
     into the same channel format and described (which parts move, its
     phases). A new skill starts from the closest ones (a "throw" from an
     arm swing, a grip from a fist, a stance from the walk, a crouch from
     sitting down), and the AI may pick them too. Never romantic or
     intimate ones; a child only uses child-safe ones.
   - one memory for the whole city (localStorage "lvs-skills"): the best
     version, a short history, who learned it and from what; everyone can
     use it from then on, fitted to their own body (arm length and the
     distance: the swing time ∝ arm / √distance), and each person's own
     practice refines it (their level and corrections: "lvs-skills-people").
   - on their own: children and grown-ups out in the park play catch (one
     throws to the other, the catcher runs to where the ball will come and
     catches or drops it), or practise alone when nobody knows how yet.
     👥 Cast → a resident → 🎯 Learn a skill: "throw a ball to 8 m", and
     watch the tries with their numbers.

   Phones: only people near you practise for real (a few objects, poses
   only while an arm moves); everyone else gets a small statistical update.
   The balls and markers are disposed of when the play ends; nothing keeps
   a removed resident.

   New skills (kick a ball, jump over, lift a box) are added to DEFS the
   same way: their parameters, a build() into keyframes, their objects and
   a measure; the AI can turn your words into a measure the game can take
   (MEASURES), and that becomes a skill on an existing motion. */
LVS.Skills = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js (sections 6 and 10)
  var st = null;
  var G = 9.81, H = 1 / 120, AI_CAP = 6, ROUND = 5;
  var MEM_KEY = "lvs-skills", PEOPLE_KEY = "lvs-skills-people", AI_KEY = "lvs-skills-ai";
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function deg(a) { return Math.round(a * 180 / Math.PI); }
  function rngOf(seed) { var s = (seed >>> 0) || 0x9e3779b9; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function gauss(r) { var u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); }
  function now() { return st ? st.elapsed : 0; }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 2200); }
  function esc(s) { return String(s === undefined || s === null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function V() { return new THREE.Vector3(); }

  /* ---------------- the body's controls ---------------- */
  // the animator's channels (js/08-animator.js applyClipFrame) and their limits (radians; hipsY metres)
  var CH = {
    hipsY: [-0.65, 0.35], hipsYaw: [-0.6, 0.6], hipsRoll: [-0.4, 0.4], hipsX: [-0.3, 0.3],
    spineX: [-0.5, 1.2], spineY: [-0.8, 0.8], spineTiltZ: [-0.5, 0.5], headPitch: [-0.7, 0.7], headY: [-1.2, 1.2],
    uArmLX: [-3.1, 0.8], uArmRX: [-3.1, 0.8], uArmLZ: [-0.8, 1.7], uArmRZ: [-1.7, 0.8], uArmLY: [-1.5, 1.5], uArmRY: [-1.5, 1.5],
    fArmLX: [-2.6, 0.3], fArmRX: [-2.6, 0.3], fArmLY: [-1.5, 1.5], fArmRY: [-1.5, 1.5], fArmLZ: [-1, 1], fArmRZ: [-1, 1],
    handL: [-1.2, 1.2], handR: [-1.2, 1.2], fingL: [0, 1.6], fingR: [0, 1.6], thumbL: [0, 1.2], thumbR: [0, 1.2], thumbSpreadL: [-0.6, 0.8], thumbSpreadR: [-0.6, 0.8],
    thLX: [-1.9, 0.7], thRX: [-1.9, 0.7], thLZ: [-0.3, 0.7], thRZ: [-0.7, 0.3], shLX: [0, 2.3], shRX: [0, 2.3],
    footLX: [-1, 1], footRX: [-1, 1], toesLX: [-0.8, 0.8], toesRX: [-0.8, 0.8], bodyPitch: [-0.6, 1.6]
  };
  var REST = { fArmLX: -0.15, fArmRX: -0.15, fingL: 0.3, fingR: 0.3, thumbL: 0.15, thumbR: 0.15, handL: 0.12, handR: 0.12 };
  function rest(k) { return REST[k] || 0; }
  var MIRROR = { uArmLX: "uArmRX", uArmRX: "uArmLX", fArmLX: "fArmRX", fArmRX: "fArmLX", fingL: "fingR", fingR: "fingL", thumbL: "thumbR", thumbR: "thumbL", handL: "handR", handR: "handL", thLX: "thRX", thRX: "thLX", shLX: "shRX", shRX: "shLX" };
  var NEG_MIRROR = { uArmLZ: "uArmRZ", uArmRZ: "uArmLZ", spineY: "spineY", headY: "headY", spineTiltZ: "spineTiltZ", hipsYaw: "hipsYaw", hipsRoll: "hipsRoll" };
  function mirror(f) {
    var o = {};
    for (var k in f) { if (MIRROR[k]) o[MIRROR[k]] = f[k]; else if (NEG_MIRROR[k]) o[NEG_MIRROR[k]] = -f[k]; else o[k] = f[k]; }
    return o;
  }

  /* 🛡 shape keys: the body's own keys, by an explicit allowlist and a hard refusal list (keyWhy).
     Matched by the key's own name once a model's prefixes are taken off ("Face.", "Genesis8Female__",
     "CC_Base_", "facs_bs_" … as js/06s-sight.js does); the refusals are checked on the whole name.
     - grown-ups: the face and expressions, Breath, and every other body and muscle key the model ships
       (glute flex / relax / lift, belly, abs, suck-in, chest muscle, back, shoulders, shrug, neck, arm,
       forearm, calf and thigh muscles, foot and toe curls, hands and fingers, jaw clench …), also a
       key the game doesn't know, unless it is refused below;
     - children: only the face and expressions, Breath, hands and fingers, feet and toes, and the limb
       muscles (arm, forearm, calf, thigh); no glute, belly, chest, back, shoulder or neck keys;
     - never, for anyone (AI, skills, packs, manual skills, on their own): genital and anus shapes;
       breasts and nipples (no part in these skills); the corrective keys js/08e-correctives.js works
       out from the bones (Fix_*, Leg_Spread, Arm_Raise, Arm_Up, Anus_Squat, Labia_Part, and on its
       bodies every key of its FORMULAS, Glute_Flex included: they follow the bones by themselves, a
       skill writing them would fight it); body shape and size (Body_Morph_*, Fat, Thin, a whole-body Muscle, height, weight,
       proportions, age: a skill doesn't change who someone is); the game's own made-face keys; a key the
       model's file sets for its own clothes (Outfit_Fit: js/05h-inventory.js fitKeys, the clothes worn set it). */
  var KEY_PREFIX = /^(?:[A-Za-z0-9]+__|[ep]?CTRL(?=[A-Z_])|PHM(?=[A-Z])|facs_(?:bs|jnt|ctrl|cbs)_|Fcl_(?:ALL_|BRW_|EYE_|MTH_|HA_)?|blendShape\d*[._]|BS_|SK_|shapekey_|[A-Z]\d{1,3}_(?=[A-Za-z])|(?:head|face|cc_base|base|body)[_ .])/i;
  // (a child's allowlist: face, breath, hands, feet and limb muscles, and what they never get: js/00c-children.js section 6)
  var KEY_INTIMATE = /(labia|vulv|vagin|clit|penis|phall|scrot|testic|erect|anus|\banal|anal_|_anal|sphinct|groin|crotch|pubi|perine|(?:^|_|\b)mons(?=[_.\s-]|$)|hood|foreskin|genital|cleft|\bcum\b|sperm|sex|nude|naked|camel)/i;
  var KEY_BREAST = /(nipple|areol|breast|boob|(?:^|_|\b)tits?(?=[_.\s-]|$)|bust|cleav)/i;
  var KEY_CORR = /((?:^|[^a-z])fix(?:_|\b|[A-Z])|leg_?spread|arm_?raise|arm_?up|anus_?squat|labia_?part|^ctl|correct|jcm|^pjc|_jcs|^jcs)/i;
  var KEY_FIT = /outfit_?fit/i;
  var KEY_SHAPE = /(body_?morph|morph_?body|body_?shape|bodyshape|physique|height|weight|(?:^|_|\b)fat(?=[_.\s-]|$)|fatness|thin(?=[_.\s-]|$)|slim|skinny|obese|overweight|pregnan|(?:^|_|\b)(?:age|older|younger|elder|child|baby|teen|kid)(?=[_.\s-]|\d|$)|aging|ageing|proportion|(?:^|_)size|size(?=[_.\s-]|$)|scale|tall|long_?leg|short_?leg|bmi|gender|masculin|feminin|maleness|femaleness)/i;
  // 💪 a whole-body muscle key ("Muscle", "Muscular", "Body_Muscle" …: the Look's build, js/09c-look.js): body shape too;
  // a limb's or a region's flex key (Arm_Muscle, Thigh_Muscle …) names its place and stays allowed
  var KEY_BUILD = /^(?:(?:full|whole)?_?body[_ .-]?)?(?:muscles?|muscular|muscularity|musculature|muscled)(?:[_ .-]?(?:body|build|mass|tone))?(?:[_ .]\d+)?$/i;
  function keyBase(n) { var s = String(n).replace(/^.*[.:|/\\](?=[A-Za-z]{2})/, ""), g = 0; while (KEY_PREFIX.test(s) && g++ < 4) s = s.replace(KEY_PREFIX, ""); return s || String(n); }
  // why a key may not be used ("" when it may); o: {kid, owned: {name: 1} (the keys js/08e drives on this body)}
  function keyWhy(n, o) {
    n = String(n || ""); o = o || {};
    if (!n || n.length > 64) return "not a shape key name";
    if (/[<>{}()`;=]|javascript:/i.test(n)) return "not a shape key name";
    if (/^lvsface_/i.test(n)) return "the game's own face (js/06g-face.js) moves it";
    var b = keyBase(n);
    if (KEY_INTIMATE.test(n) || KEY_INTIMATE.test(b)) return "an intimate shape: never used";
    if (KEY_BREAST.test(n) || KEY_BREAST.test(b)) return "breasts have no part in these skills";
    if (KEY_CORR.test(n) || KEY_CORR.test(b) || (o.owned && o.owned[n])) return "a corrective key: js/08e-correctives.js drives it from the bones";
    if (KEY_FIT.test(n) || KEY_FIT.test(b)) return "the body's fit to its own clothes: the clothes it wears set it";
    if (KEY_SHAPE.test(b) || KEY_BUILD.test(n) || KEY_BUILD.test(b)) return "a body-shape or size key: a skill doesn't change who someone is";
    if (o.kid) return KIDS.childKeyWhy(b);   // 🛡 a child: only face, breath, hands, feet and limb muscles (js/00c-children.js)
    return "";
  }
  function keyOk(n, o) { return !keyWhy(n, o); }
  // the corrective keys js/08e-correctives.js drives on this body (its FORMULAS for the body's profile)
  function ownedKeys(rig) {
    if (!rig || !rig.root) return {};
    if (rig._skOwned) return rig._skOwned;
    var C = LVS.Correctives, out = {};
    rig.root.traverse(function (o) {
      var d = o.morphTargetDictionary; if (!d || !C || !C.profileOf) return;
      var P = null; try { P = C.profileOf(d); } catch (e) { P = null; }
      if (P && C.FORMULAS && C.FORMULAS[P]) for (var k in C.FORMULAS[P]) out[k] = 1;
      if (P && C.VARS && C.VARS[P]) C.VARS[P].forEach(function (v) { if (v && v.key) out[v.key] = 1; });
    });
    return (rig._skOwned = out);
  }
  function keysOn(rig, kid) {
    if (!rig || !rig.root) return [];
    var c = kid ? "_skKeysK" : "_skKeys";
    if (rig[c]) return rig[c];
    var seen = {}, out = [], ow = ownedKeys(rig);
    rig.root.traverse(function (o) { var d = o.morphTargetDictionary; if (d) for (var n in d) if (!seen[n]) { seen[n] = 1; if (keyOk(n, { kid: !!kid, owned: ow })) out.push(n); } });
    return (rig[c] = out);
  }
  /* the keys effort shows on: the face's strain, Breath, and the muscles of the part doing the work
     (region: "arm" a throw or a lift's arms, "back" a lift, "legs" a jump's glutes and thighs, "foot" a kick's toes) */
  var REGION = { arm: /(bicep|tricep|forearm|arm|hand|fist|grip|finger)/i, back: /(back|spine|lat\b|lats|trapez|shoulder|shrug|neck|abs|belly|core)/i,
    legs: /(glute|thigh|quad|hamstring|calf|calves|shin)/i, foot: /(foot|toe|calf|calves|ankle)/i };
  function effortKeys(rig, regions, kid) {
    var ks = keysOn(rig, kid), out = { strain: [], breath: null, muscle: [] };
    ks.forEach(function (n) {
      var b = keyBase(n);
      if (/^breath/i.test(b)) out.breath = out.breath || n;
      else if (out.strain.length < 2 && /angry|brow.?down|squint|clench|press|stretch|effort|strain|grimace/i.test(b)) out.strain.push(n);
      else if (regions && out.muscle.length < 6 && /flex|tense|tight|clench|curl|pump|contract|squeeze|lift|shrug|suck|bulge|muscle/i.test(b) && !/relax/i.test(b) &&
        regions.some(function (r) { return REGION[r] && REGION[r].test(b); })) out.muscle.push(n);
    });
    if (!regions) { ks.forEach(function (n) { if (out.strain.length < 2 && out.strain.indexOf(n) < 0 && /flex/i.test(keyBase(n)) && /bicep|tricep|forearm|arm/i.test(keyBase(n))) out.strain.push(n); }); }
    return out;
  }

  /* ---------------- the body: its real rig, posed and measured ---------------- */
  // centre of mass: segments [from bone, to bone, share] (Dempster's tables, rounded)
  var SEG = [[0, 1, 0.12], [1, 2, 0.30], [2, 2, 0.08], [7, 8, 0.028], [4, 5, 0.028], [8, 14, 0.022], [5, 13, 0.022],
    [9, 10, 0.1], [11, 12, 0.1], [10, 19, 0.047], [12, 20, 0.047], [19, 21, 0.014], [20, 22, 0.014]];
  var NEED = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 20, 21, 22, 26, 27];
  function Body(rig, restPose, o) {
    o = o || {};
    this.rig = rig; this.restPose = restPose || {}; this.R = o.R || null;
    this.kid = !!o.kid; this.old = !!o.old; this.name = o.name || (o.R && o.R.first) || "someone";
    this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0; this.yaw = o.yaw || 0;
    this.groundAt = o.groundAt || function () { return 0; };
    this.wmax = this.kid ? 30 : this.old ? 22 : 34;               // how fast an arm can swing (rad/s)
    this.hand = V(); this.handL = V(); this.com = V(); this.mid = V();
    this.w = []; for (var i = 0; i < 28; i++) this.w.push(V());
    this.order = null; this.m = null; this.hull = []; this._f = {};
  }
  Body.prototype.chain = function () {
    if (this.order) return this.order;
    var B = this.rig.bones, root = this.rig.root, seen = new Set(), out = [];
    NEED.forEach(function (i) {
      var b = B[i], up = [];
      for (var o = b; o && o !== root; o = o.parent) up.unshift(o);
      up.forEach(function (x) { if (!seen.has(x)) { seen.add(x); out.push(x); } });
    });
    return (this.order = out);
  };
  // the body where it stands, then every bone we read: world matrices, parents first
  Body.prototype.read = function () {
    var r = this.rig.root, B = this.rig.bones, w = this.w;
    r.position.set(this.x, this.y, this.z); r.rotation.order = "YXZ"; r.rotation.set(0, this.yaw, 0);
    r.updateWorldMatrix(true, false);
    var L = this.chain();
    for (var i = 0; i < L.length; i++) { var b = L[i]; b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix); }
    for (var j = 0; j < NEED.length; j++) { var k = NEED[j]; if (B[k]) w[k].setFromMatrixPosition(B[k].matrixWorld); }
    // the ball sits in the palm: between the wrist and the knuckles
    this.hand.copy(w[14]).lerp(w[17], 0.6); this.handL.copy(w[13]).lerp(w[15], 0.6);
    this.mid.copy(this.hand).add(this.handL).multiplyScalar(0.5);
    var c = this.com.set(0, 0, 0), tot = 0;
    for (var s = 0; s < SEG.length; s++) {
      var a = w[SEG[s][0]], e = w[SEG[s][1]], m = SEG[s][2];
      if (SEG[s][0] === 2) { c.x += a.x * m; c.y += (a.y + 0.1 * r.scale.y) * m; c.z += a.z * m; }
      else { c.x += (a.x + e.x) * 0.5 * m; c.y += (a.y + e.y) * 0.5 * m; c.z += (a.z + e.z) * 0.5 * m; }
      tot += m;
    }
    c.multiplyScalar(1 / tot);
    return this;
  };
  Body.prototype.pose = function (f, t) {
    LVS.Animator.applyClipFrame(this.rig, f, t || 0, "pose", this.restPose);
    return this.read();
  };
  // its measures (standing): arm length, shoulder height, leg length in rig units, finger length
  Body.prototype.measure = function () {
    if (this.m) return this.m;
    this.pose({}, 0);
    var w = this.w, s = this.rig.root.scale.y || 1;
    var arm = w[7].distanceTo(w[8]) + w[8].distanceTo(w[14]) + 0.6 * w[14].distanceTo(w[17]);
    var fing = this.rig.bones[27] ? (w[17].distanceTo(w[26]) + w[26].distanceTo(w[27])) * 1.6 : 0.085 * s;
    this.m = { arm: arm, shoulderY: w[7].y - this.y, height: w[2].y - this.y + 0.24 * s, legRig: Math.max(0.3, (w[9].y - w[19].y) / s), finger: fing, scale: s,
      handFwd: 0 };
    return this.m;
  };
  // the feet that are on the ground make the base the body stands on (heel to toe, a foot wide)
  Body.prototype.support = function () {
    var w = this.w, s = this.rig.root.scale.y || 1, gy = this.groundAt(this.x, this.z), pts = this._pts || (this._pts = []), n = 0;
    for (var f = 0; f < 2; f++) {
      var A = w[f ? 20 : 19], T = w[f ? 22 : 21];
      if (A.y > gy + 0.17 * s) continue;                          // lifted
      var fx = T.x - A.x, fz = T.z - A.z, fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      var sx = -fz * 0.045 * s, sz = fx * 0.045 * s, hx = A.x - fx * 0.07 * s, hz = A.z - fz * 0.07 * s, tx = T.x + fx * 0.04 * s, tz = T.z + fz * 0.04 * s;
      var P = [[hx + sx, hz + sz], [hx - sx, hz - sz], [tx + sx, tz + sz], [tx - sx, tz - sz]];
      for (var q = 0; q < 4; q++) pts[n++] = P[q];
    }
    pts.length = n;
    return hull(pts);
  };
  function hull(P) {
    if (P.length < 3) return P.slice();
    var p = P.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var lo = [], up = [];
    p.forEach(function (q) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); });
    for (var i = p.length - 1; i >= 0; i--) { var q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }
  // how far (x, z) is outside the polygon (< 0: inside, by that much)
  function outside(poly, x, z) {
    if (!poly.length) return 1;
    var inside = poly.length >= 3, best = Infinity;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1];
      if ((ex * (z - a[1]) - ez * (x - a[0])) < 0) inside = false;
      var L2 = ex * ex + ez * ez || 1e-9, t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1);
      var d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (d < best) best = d;
    }
    return inside ? -best : best;
  }
  // 🧍 balance now: the capture point (centre of mass + its velocity / ω0) against the feet
  function balanceOut(body, vx, vz) {
    var c = body.com, h = Math.max(0.3, c.y - body.groundAt(body.x, body.z)), w0 = Math.sqrt(G / h);
    return outside(body.support(), c.x + vx / w0, c.z + vz / w0);
  }
  // 🤏 how far the fingers must curl to close round a ball (the finger's arc over the ball's radius)
  function gripNeed(body, r) { var m = body.measure(); return clamp(m.finger / r / 3.1, 0.15, 1.4); }
  function gripHold(fing, thumb, need) {
    var q = clamp((fing - 0.6 * need) / (0.4 * need), 0, 1) * (0.7 + 0.3 * clamp(thumb / 0.5, 0, 1));
    return { q: q, cap: 13 + 400 * q * q };                         // m/s² it can hold (13: a cupped palm; wrapped fingers: ~80 N on 200 g)
  }

  /* ---------------- motions: timed keyframes ---------------- */
  function Motion(keys, o) {
    var ch = {};
    keys.forEach(function (k) { for (var c in k.f) ch[c] = 1; });
    var hand = o.hand || "R", fk = hand === "L" ? "fingL" : "fingR";
    ch[fk] = 1;
    return { keys: keys, ch: Object.keys(ch), dur: keys[keys.length - 1].t, hand: hand, fk: fk, grip: num(o.grip, 1), open: num(o.open, 0.15),
      gripAt: num(o.gripAt, -1), rel: num(o.rel, Infinity), events: o.events || [] };
  }
  function frameAt(M, t, out) {
    out = out || {};
    var K = M.keys, n = K.length, i = 0;
    if (t <= K[0].t) i = 0; else if (t >= K[n - 1].t) i = n - 2; else while (i < n - 2 && t >= K[i + 1].t) i++;
    var a = K[i + 1].t > K[i].t ? clamp((t - K[i].t) / (K[i + 1].t - K[i].t), 0, 1) : 1, e = 0.5 - 0.5 * Math.cos(Math.PI * a);
    var fa = K[i].f, fb = K[i + 1].f;
    for (var j = 0; j < M.ch.length; j++) {
      var c = M.ch[j], va = fa[c] !== undefined ? fa[c] : (c.charCodeAt(1) === 58 ? 0 : rest(c)), vb = fb[c] !== undefined ? fb[c] : (c.charCodeAt(1) === 58 ? 0 : rest(c));
      out[c] = va + (vb - va) * e;
    }
    // the fingers: open, closing round it (0.12 s), holding, opening as it goes (0.06 s)
    var g;
    if (t < M.gripAt) g = M.open;
    else if (t < M.gripAt + 0.12) g = M.open + (M.grip - M.open) * (t - M.gripAt) / 0.12;
    else if (t < M.rel) g = M.grip;
    else g = M.grip + (M.open - M.grip) * clamp((t - M.rel) / 0.06, 0, 1);
    out[M.fk] = g;
    return out;
  }
  function sampleUniform(frames, dur, N) {
    var out = [];
    for (var i = 0; i < N; i++) {
      var fp = i / (N - 1) * (frames.length - 1), i0 = Math.floor(fp), i1 = Math.min(frames.length - 1, i0 + 1), a = fp - i0, f = {}, f0 = frames[i0] || {}, f1 = frames[i1] || {}, k;
      for (k in f0) if (CH[k] || /^k:/.test(k)) f[k] = num(f0[k], 0) + (num(f1[k] !== undefined ? f1[k] : f0[k], 0) - num(f0[k], 0)) * a;
      for (k in f1) if (f[k] === undefined && (CH[k] || /^k:/.test(k))) f[k] = rest(k) + (num(f1[k], 0) - rest(k)) * a;
      out.push(f);
    }
    return { S: out, dur: dur };
  }

  /* ---------------- the ball ---------------- */
  var BALL = { r: 0.065, m: 0.2, cd: 0.47, rho: 1.2, e: 0.55, crr: 0.06 };
  function makeBall(o) {
    o = o || {};
    var r = num(o.r, BALL.r), m = num(o.m, BALL.m), k = o.drag === false ? 0 : 0.5 * BALL.rho * BALL.cd * Math.PI * r * r / m;
    return { p: V(), v: V(), r: r, m: m, k: k, e: num(o.e, BALL.e), crr: BALL.crr, held: null, rest: false, landed: null, bounces: 0, t: 0, maxY: -Infinity, mesh: null, by: null };
  }
  function freeBall(b) { b.held = null; b.rest = false; b.landed = null; b.bounces = 0; b.t = 0; b.maxY = b.p.y; }
  function stepBall(b, h, groundAt) {
    if (b.held || b.rest) return;
    var v = b.v, sp = v.length(), k = b.k;
    v.x -= k * sp * v.x * h; v.y -= (G + k * sp * v.y) * h; v.z -= k * sp * v.z * h;
    b.p.x += v.x * h; b.p.y += v.y * h; b.p.z += v.z * h; b.t += h;
    if (b.p.y > b.maxY) b.maxY = b.p.y;
    var gy = groundAt ? groundAt(b.p.x, b.p.z) : 0;
    if (b.p.y - b.r <= gy) {
      var sd = groundAt && LVS.Sand ? LVS.Sand.loose(b._s = { x: b.p.x, y: b.p.y, z: b.p.z, vx: v.x, vz: v.z, _sx: b._s && b._s._sx, _sz: b._s && b._s._sz }, b.r, v.y) : null;      // 🏖 on sand (js/03zf-sand.js)
      b.p.y = gy + b.r - (sd ? sd.sink : 0);
      if (v.y < 0) {
        if (!b.landed) b.landed = { x: b.p.x, z: b.p.z, t: b.t };
        if (-v.y > 0.7) { v.y = -v.y * b.e * (sd ? sd.e : 1); v.x *= 0.82; v.z *= 0.82; b.bounces++; }
        else v.y = 0;
      }
      if (v.y === 0) {                                              // rolling: it slows and stops
        var hs = Math.hypot(v.x, v.z), dec = (b.crr * G + (sd ? sd.roll : 0)) * h;
        if (hs <= Math.max(dec, 0.03)) { v.x = v.z = 0; b.rest = true; }
        else { v.x *= (hs - dec) / hs; v.z *= (hs - dec) / hs; }
      }
    }
  }
  // off the walls (once a frame: js/03-physics.js resolveCircle)
  function wallBall(b) {
    var PH = LVS.Physics; if (!PH || b.held || b.rest) return;
    var gy = PH.groundY(b.p.x, b.p.z), rs = PH.resolveCircle(b.p.x, b.p.z, b.r, b.p.y - gy, 0);
    if (!rs.hit) return;
    var nx = rs.x - b.p.x, nz = rs.z - b.p.z, d = Math.hypot(nx, nz);
    if (d < 1e-6) return;
    nx /= d; nz /= d;
    var vn = b.v.x * nx + b.v.z * nz;
    if (vn < 0) { b.v.x -= (1 + b.e) * vn * nx; b.v.z -= (1 + b.e) * vn * nz; b.v.x *= 0.85; b.v.z *= 0.85; }
    b.p.x = rs.x; b.p.z = rs.z;
  }
  // where a free ball comes down (no one in the way): {x, z, t} and its path's samples for catching
  function predict(b, groundAt, out) {
    var p = { x: b.p.x, y: b.p.y, z: b.p.z }, v = { x: b.v.x, y: b.v.y, z: b.v.z }, t = 0, dt = 1 / 60, k = b.k;
    out = out || []; out.length = 0;
    for (var i = 0; i < 400; i++) {
      var sp = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      v.x -= k * sp * v.x * dt; v.y -= (G + k * sp * v.y) * dt; v.z -= k * sp * v.z * dt;
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; t += dt;
      out.push({ x: p.x, y: p.y, z: p.z, t: t, vy: v.y, vx: v.x, vz: v.z });
      if (p.y - b.r <= (groundAt ? groundAt(p.x, p.z) : 0) && v.y < 0) break;
    }
    return out;
  }

  /* ---------------- 🤾 throwing ---------------- */
  // [name, min, max, a poor first try, what it means]
  var THROW_P = [
    ["stance", 0, 0.45, 0, "feet apart, the left one forward (rad of each leg)"],
    ["lean", -0.3, 0.7, 0, "trunk bent forward at the end of the swing (rad)"],
    ["twist", -0.8, 0.8, 0, "trunk turned at the wind-up, the other way at release (rad)"],
    ["armBack", -3.1, 0.8, 0.2, "throwing (right) upper arm at the wind-up: 0 hanging, + behind the body, -1.6 straight ahead, -3 straight up"],
    ["elbowBack", -2.5, 0, -1.0, "elbow at the wind-up (-0.15 straight, -1.6 right angle)"],
    ["armRel", -3.1, 0.8, -0.6, "upper arm at the end of the swing (same scale as armBack)"],
    ["elbowRel", -2.5, 0, -1.0, "elbow at the end of the swing"],
    ["armSide", -1.2, 0.3, 0, "upper arm out to the side during the throw (-)"],
    ["windT", 0.25, 1.2, 0.8, "wind-up time (s)"],
    ["swingT", 0.08, 0.9, 0.6, "swing time (s): shorter is faster and further (the body has a top speed)"],
    ["relAt", 0.15, 1, 0.5, "when the fingers open, as a share of the swing (0.5: half way, the fastest point)"],
    ["grip", 0, 1.6, 0.35, "finger curl round the ball while holding it (0 open, 1.5 a fist)"],
    ["thumb", 0, 1.2, 0.2, "thumb curl round the ball"],
    ["wrist", -1, 1, 0, "wrist flick at release (+ towards the palm)"],
    ["aim", -0.25, 0.25, 0, "the whole body turned off the target line (+ to the left, rad)"],
    ["effort", 0, 1, 0, "how hard the face and muscles strain (allowed shape keys)"]
  ];
  var PHASES = ["ready", "windup", "release", "follow"];
  function buildThrow(p, body, ex) {
    var m = body.measure(), s = p.stance, leg = m.legRig, ek = effortKeys(body.rig, ["arm"], body.kid), E = p.effort || 0;
    var amp = Math.abs(p.armRel - p.armBack) + 0.4 * Math.abs(p.elbowRel - p.elbowBack);
    var swingT = Math.max(p.swingT, 0.08, 1.5708 * amp / body.wmax);    // the body's top speed
    var legs = { thLX: -s, thRX: s * 0.9, shLX: 0.08, shRX: 0.12, hipsY: -leg * (1 - Math.cos(s * 0.95)) - 0.01 };
    function F(o) { var f = Object.assign({}, legs); for (var k in o) f[k] = o[k]; return f; }
    var t1 = p.windT, t2 = t1 + swingT, t3 = t2 + 0.3, t4 = t3 + 0.55;
    var K = [
      { t: 0, f: F({ uArmRX: -0.5, fArmRX: -1.4, uArmLX: -0.3, fArmLX: -0.5, spineX: 0.05, thumbR: p.thumb }) },
      { t: t1, f: F({ uArmRX: p.armBack, fArmRX: p.elbowBack, uArmRZ: p.armSide, spineY: p.twist, headY: -p.twist * 0.9, spineX: -0.3 * p.lean, uArmLX: -1.0, uArmLZ: 0.2, fArmLX: -0.4, thumbR: p.thumb, handR: -0.3 * p.wrist }) },
      { t: t2, f: F({ uArmRX: p.armRel, fArmRX: p.elbowRel, uArmRZ: p.armSide * 0.5, spineY: -p.twist, headY: p.twist * 0.9, spineX: p.lean, uArmLX: -0.3, uArmLZ: 0.1, fArmLX: -0.6, thumbR: p.thumb * 0.3, handR: p.wrist }) },
      { t: t3, f: F({ uArmRX: clamp(p.armRel - 0.35, -3.1, 0.8), fArmRX: clamp(p.elbowRel * 0.7 - 0.2, -2.5, 0), spineY: -p.twist * 1.1, headY: p.twist, spineX: p.lean * 1.1, uArmLX: -0.2, thumbR: 0.1 }) },
      { t: t4, f: {} }
    ];
    // the face and muscles: a breath in at the wind-up, the strain at release
    if (E > 0) {
      if (ek.breath) { K[1].f["k:" + ek.breath] = E; K[2].f["k:" + ek.breath] = 0.2 * E; }
      ek.strain.concat(ek.muscle).forEach(function (n) { K[2].f["k:" + n] = 0.8 * E; K[1].f["k:" + n] = 0.3 * E; });
    }
    applyExtra(K, ex);
    var M = Motion(K, { hand: "R", grip: p.grip, open: 0.15, rel: t1 + p.relAt * swingT });
    M.swingT = swingT; M.top = 1.5708 * amp / body.wmax >= swingT - 1e-4;   // as fast as this arm goes
    return M;
  }
  /* proprioception: how the hand moves at the moment of letting go, felt from the body's own pose
     (no ball, no outcome): speed, climb angle, height, and how much of it goes forward */
  var _f0 = {}, _pa = null;
  function feel(body, M) {
    if (!_pa) _pa = V();
    var t = M.rel, h = 1 / 480, x0 = body.x, z0 = body.z, y0 = body.yaw;
    frameAt(M, t - h, _f0); body.pose(_f0, t - h); _pa.copy(body.hand);
    frameAt(M, t + h, _f0); body.pose(_f0, t + h);
    var vx = (body.hand.x - _pa.x) / (2 * h), vy = (body.hand.y - _pa.y) / (2 * h), vz = (body.hand.z - _pa.z) / (2 * h);
    var fx = Math.sin(y0), fz = Math.cos(y0), along = vx * fx + vz * fz, side = vx * fz - vz * fx;
    var y = body.hand.y - body.groundAt(x0, z0);
    body.x = x0; body.z = z0; body.yaw = y0;
    return { v: Math.sqrt(vx * vx + vy * vy + vz * vz), ang: Math.atan2(vy, Math.hypot(along, side)), along: along, side: side, h: y };
  }
  // the speed to land d metres ahead from height h at angle a (no air): what a thrower "knows" by feel
  function speedFor(d, h, a) { var c = Math.cos(a), q = d * Math.tan(a) + h; return q <= 0.01 ? 30 : d / c * Math.sqrt(G / (2 * q)); }
  // the AI's own touches (validated): channels and shape keys per phase
  function applyExtra(K, ex) {
    if (!ex) return;
    PHASES.forEach(function (ph, i) {
      var c = ex.extra && ex.extra[ph], k = ex.keys && ex.keys[ph], f = K[i] && K[i].f;
      if (!f) return;
      if (c) for (var n in c) f[n] = c[n];
      if (k) for (var q in k) f["k:" + q] = k[q];
    });
  }
  function scoreThrow(res, T, tol) {
    var M = res.measure || "distance", f;
    if (!res.launch) return 6 + T;
    if (M === "height") f = Math.abs(res.maxH - T);
    else if (M === "target") f = Math.hypot(res.err, res.lat);
    else f = Math.abs(res.err) + 0.8 * Math.abs(res.lat);
    if (res.fell) f += 1.5 + 0.25 * T;
    if (res.slip) f += 2 + 0.5 * T;
    return f;
  }
  function okThrow(res, T, tol) {
    if (!res.launch || res.fell || res.slip) return false;
    var M = res.measure || "distance";
    if (M === "height") return Math.abs(res.maxH - T) <= tol;
    if (M === "target") return Math.hypot(res.err, res.lat) <= tol;
    return Math.abs(res.err) <= tol && Math.abs(res.lat) <= Math.max(0.6, 0.08 * T);
  }
  // what a person makes of a try
  function noteThrow(res, T, tol) {
    var s = [];
    if (res.slip) s.push("the ball slipped out of the fingers in the " + res.slip + " — hold it tighter");
    if (!res.launch) s.push("never let go of it");
    else if (res.landed) {
      var M = res.measure || "distance";
      if (M === "height") s.push(res.maxH < T ? r1(T - res.maxH) + " m too low" : r1(res.maxH - T) + " m too high");
      else if (res.err < -tol) s.push(r1(-res.err) + " m short");
      else if (res.err > tol) s.push(r1(res.err) + " m long");
      else s.push("on target (" + (res.err >= 0 ? "+" : "") + r1(res.err) + " m)");
      var a = deg(res.launch.angle);
      if (a < 18) s.push("too flat (" + a + "°)"); else if (a > 62) s.push("too steep (" + a + "°)");
      if (Math.abs(res.lat) > 0.6) s.push(r1(Math.abs(res.lat)) + " m to the " + (res.lat > 0 ? "left" : "right"));
    }
    if (res.fell) s.push("lost balance");
    if (res.top && res.landed && res.err < -tol && (res.measure || "distance") !== "height") s.push("arm at full speed");
    return s.join(", ");
  }
  // a failure's lesson for the version they keep: hold tighter than that, stand wider than that
  function lessonThrow(base, tried, res) {
    if (res.slip && base.grip <= tried.grip + 0.15) { base.grip = Math.min(1.6, tried.grip + 0.3); base.thumb = Math.min(1.2, Math.max(base.thumb, tried.thumb + 0.2)); }
    if (res.fell && base.stance <= tried.stance + 0.05 && base.lean >= tried.lean - 0.1) { base.stance = Math.min(0.45, tried.stance + 0.1); base.lean = Math.max(-0.3, tried.lean - 0.15); }
    // it left too flat or too steep: let go later or earlier than that (if they'd let go at the same moment)
    if (res.launch && !res.slip && res.measure !== "height" && Math.abs(base.relAt - tried.relAt) < 0.03) {
      var ang = res.launch.angle * 180 / Math.PI, later = tried.armRel < tried.armBack ? 1 : -1;
      if (ang < 25) base.relAt = clamp(tried.relAt + 0.06 * later, 0.15, 1); else if (ang > 58) base.relAt = clamp(tried.relAt - 0.06 * later, 0.15, 1);
    }
    return base;
  }
  // what they change after it (on the version they keep)
  function correctThrow(P, p, res, T) {
    if (res.slip) { p.grip = Math.min(1.6, p.grip + 0.3); p.thumb = Math.min(1.2, p.thumb + 0.2); }
    if (res.fell) { p.stance = Math.min(0.45, p.stance + 0.1); p.lean = Math.max(-0.3, p.lean - 0.15); }
    if (res.launch && res.landed && !res.slip) {
      var along = res.measure === "height" ? res.maxH : res.along;
      if (along > 0.2) p.swingT = clamp(p.swingT * clamp(Math.sqrt(along / T), 0.6, 1.5), 0.08, 0.9);   // d ∝ v² ∝ 1/T²
      // short with the arm already as fast as it goes: a longer swing (from further back), the body in it
      // short with the arm already as fast as it goes: the body behind it (the trunk turns and bends into the
      // throw, which the arm's top speed doesn't limit), and a longer swing if the arc is still short
      if (res.top && along < T - 0.3 && res.measure !== "height" && !res.fell) {
        p.lean = clamp(p.lean + 0.06, -0.3, 0.7); p.twist = clamp(p.twist + 0.12, -0.8, 0.8); p.stance = clamp(p.stance + 0.03, 0, 0.45);
        if (Math.abs(p.armRel - p.armBack) < 2.4 && Math.abs(res.launch.angle - 0.75) < 0.35) {
          var dir = p.armRel < p.armBack ? 1 : -1;
          p.armBack = clamp(p.armBack + 0.2 * dir, -3.1, 0.8); p.armRel = clamp(p.armRel - 0.15 * dir, -3.1, 0.8);
        }
      }
      // too steep or too flat: let go earlier or later (which way depends on where the arm swings)
      var ang = res.launch.angle * 180 / Math.PI, later = p.armRel < p.armBack ? 1 : -1;     // (an underarm swing climbs: later is steeper)
      if (res.measure !== "height") { if (ang > 52) p.relAt = clamp(p.relAt - 0.06 * later, 0.15, 1); else if (ang < 28) p.relAt = clamp(p.relAt + 0.06 * later, 0.15, 1); }
      if (res.measure !== "height" && Math.abs(res.lat) > 0.15 && res.along > 1) p.aim = clamp(p.aim - Math.atan2(res.lat, res.along), -0.25, 0.25);
    }
    return p;
  }

  /* ---------------- 🧎 picking a ball up ---------------- */
  var PICK_P = [["bend", 0, 1.2, 0.3, "back bent forward (rad)"], ["knee", 0, 1.2, 0.2, "knees bent (the thighs forward that much, the knees twice)"], ["reach", 0, 1.4, 0.3, "the arm reaching forward/down (rad)"]];
  function buildPickup(p, body) {
    var leg = body.measure().legRig, k = p.knee;
    var sk = Math.min(2.3, 2 * k), low = { spineX: p.bend, thLX: -k, thRX: -k, shLX: sk, shRX: sk, hipsY: -leg * 0.5 * ((1 - Math.cos(k)) + (1 - Math.cos(sk - k))), uArmRX: -p.reach, fArmRX: -0.2, headPitch: 0.2 };
    return Motion([{ t: 0, f: {} }, { t: 0.55, f: low }, { t: 0.8, f: low }, { t: 1.4, f: { uArmRX: -0.5, fArmRX: -1.4 } }], { hand: "R", grip: 1.1, open: 0.15, gripAt: 0.6 });
  }
  // tries crouches (seeded from references) until the hand gets to the ground without falling over
  function learnPickup(body, seed) {
    var m = body.measure(), r = BALL.r, tries = [], best = null, low = null, f = {};
    var cand = [];
    if (seed) cand.push(seed);
    [0.5, 0.8, 1.05, 1.3, 1.5, 1.7].forEach(function (k) { [0.5, 0.8, 1.1, 1.35].forEach(function (b) { [0.8, 1.1].forEach(function (re) { cand.push({ bend: b, knee: k, reach: clamp(b * re, 0, 1.4) }); }); }); });
    for (var i = 0; i < cand.length && tries.length < 50; i++) {
      var p = cand[i], M = buildPickup(p, body);
      frameAt(M, 0.6, f); body.pose(f, 0.6);
      var gy = body.groundAt(body.x, body.z), reachY = body.hand.y - gy, bal = outside(body.support(), body.com.x, body.com.z);
      var ok = reachY <= r + 0.16 && bal < -0.01;                  // the palm just over the ball, the fingers round it
      // the hand's place at the bottom, in the body's own frame (to walk up to a ball)
      var dx = body.hand.x - body.x, dz = body.hand.z - body.z, c = Math.cos(-body.yaw), sn = Math.sin(-body.yaw);
      tries.push({ p: p, reach: r2(reachY), ok: ok });
      var here = { p: p, off: { x: dx * c + dz * sn, z: -dx * sn + dz * c }, effort: p.bend + p.knee, reach: r2(reachY), ok: ok };
      if (ok) { best = here; break; }
      if (bal < -0.01 && (!low || reachY < low.reach)) low = here;
    }
    body.pose({}, 0);
    // never quite down to the ground: the lowest crouch they keep their balance in (and a note of the gap)
    return { best: best || low, reached: !!best, tries: tries, arm: m.arm };
  }

  /* ---------------- 🙌 catching ---------------- */
  function catchFrame(body, h, lead, fing, out, moving, t) {
    var m = body.measure(), L = m.arm * 0.92, sh = m.shoulderY;
    var phi = Math.acos(clamp((sh - h) / L, -1, 1));                 // the arms reach up/forward to that height
    out = out || {};
    out.uArmLX = out.uArmRX = -clamp(phi, 0.3, 3.0); out.fArmLX = out.fArmRX = -0.35;
    out.uArmLZ = -0.22; out.uArmRZ = 0.22; out.fingL = out.fingR = fing; out.thumbL = out.thumbR = 0.25 + fing * 0.5;
    out.handL = out.handR = -0.2; out.spineX = clamp((sh - h) * 0.15, -0.1, 0.3);
    if (moving) { var sw = Math.sin(t * 9); out.thLX = sw * 0.5; out.thRX = -sw * 0.5; out.shLX = Math.max(0, -Math.cos(t * 9) * 0.6); out.shRX = Math.max(0, Math.cos(t * 9) * 0.6); }
    else { out.thLX = out.thRX = out.shLX = out.shRX = 0; }
    return out;
  }

  /* ---------------- the skills ---------------- */
  var DEFS = {
    throw: { id: "throw", name: "throw a ball", icon: "🤾", objects: ["ball"], params: THROW_P, build: buildThrow, score: scoreThrow, ok: okThrow, note: noteThrow, correct: correctThrow,
      words: ["throw", "toss", "pitch", "bowl", "fling", "lob", "swing", "push", "punch", "point", "high five", "wave", "beckon", "arm"], measure: { kind: "distance" }, lesson: lessonThrow },
    pickup: { id: "pickup", name: "pick a ball up", icon: "🧎", objects: ["ball"], params: PICK_P, build: buildPickup, words: ["pick", "crouch", "squat", "bow", "sit", "kneel", "bend"] },
    catch: { id: "catch", name: "catch a ball", icon: "🙌", objects: ["ball"], params: [["lead", 0, 0.25, 0.04, "how early the fingers start to close before the ball arrives (s)"]], words: ["catch", "clap", "grab", "hug"] }
  };
  // what the game can measure (for skills from your words)
  var MEASURES = {
    distance: { about: "where the ball first lands, metres ahead of the thrower", min: 1, max: 30, base: "throw" },
    height: { about: "the highest point the ball reaches, metres above the ground", min: 1, max: 15, base: "throw" },
    target: { about: "the ball lands within tol metres of a spot this many metres ahead", min: 1, max: 25, base: "throw" },
    catch: { about: "a partner this many metres away catches it", min: 2, max: 15, base: "throw" }
  };
  // the learner's scale 0..1 for each parameter; times on a log scale (a change of a few % anywhere)
  var LOGP = { swingT: 1, windT: 1 };
  function enc(def, p) { return def.params.map(function (q) { var v = num(p[q[0]], q[3]); return LOGP[q[0]] ? clamp(Math.log(Math.max(v, q[1]) / q[1]) / Math.log(q[2] / q[1]), 0, 1) : clamp((v - q[1]) / (q[2] - q[1]), 0, 1); }); }
  function dec(def, x) { var p = {}; def.params.forEach(function (q, i) { var u = clamp(x[i], 0, 1); p[q[0]] = LOGP[q[0]] ? q[1] * Math.pow(q[2] / q[1], u) : q[1] + u * (q[2] - q[1]); }); return p; }
  function poor(def) { var p = {}; def.params.forEach(function (q) { p[q[0]] = q[3]; }); return p; }
  function clean(def, p) { var o = {}; def.params.forEach(function (q) { o[q[0]] = Math.round(clamp(num(p && p[q[0]], q[3]), q[1], q[2]) * 1000) / 1000; }); return o; }

  /* ---------------- one throw, for real ---------------- */
  /* o: {target, yaw (to the target), jitter (s, the release a little off), aimJ (rad), measure, tol} */
  function ThrowRun(body, M, ball, o) {
    this.b = body; this.M = M; this.ball = ball; this.o = o; this.t = 0; this.done = false; this.f = {};
    this.rel = M.rel + (o.jitter || 0); this.released = false; this.res = null; this.has = 0;
    this.p0 = V(); this.v0 = V(); this.v = V(); this.a = V(); this.vc = V(); this.c0 = V(); this.need = 0; this.over = 0; this.outT = 0; this.fell = false; this.slip = "";
    this.ox = body.x; this.oz = body.z; this.dir = { x: Math.sin(o.yaw), z: Math.cos(o.yaw) };
    this.need0 = gripNeed(body, ball.r); this.balMin = 1; this.vmax = 0;
    ball.held = this; ball.rest = false; ball.owner = this;          // (this run moves the ball until it's done)
  }
  ThrowRun.prototype.sample = function (t, h) {
    var b = this.b; frameAt(this.M, t, this.f); b.pose(this.f, t);
    var p = b.hand;
    if (this.has >= 1) { this.v.copy(p).sub(this.p0).multiplyScalar(1 / h); this.vmax = Math.max(this.vmax, this.v.length()); }
    if (this.has >= 2) this.a.copy(this.v).sub(this.v0).multiplyScalar(1 / h);
    // the body's centre of mass, heading (smoothed: a short jerk of an arm doesn't topple anyone)
    if (this.has >= 1) { var k = Math.min(1, h / 0.08); this.vc.x += ((b.com.x - this.c0.x) / h - this.vc.x) * k; this.vc.z += ((b.com.z - this.c0.z) / h - this.vc.z) * k; }
    this.c0.copy(b.com);
    var out = balanceOut(b, this.vc.x, this.vc.z); this.balMin = Math.min(this.balMin, -out);
    if (out > 0.03) this.outT += h; else this.outT = Math.max(0, this.outT - h);
    if (!this.fell && (this.outT > 0.06 || out > 0.06)) { this.fell = true; this.fellT = t; }      // past the edge of the feet: a stagger
    // 🤏 holding on: the fingers must hold what the hand asks of the ball
    if (this.ball.held === this && this.has >= 2 && !this.released) {
      // what the hand asks of the ball; the palm behind it pushes it along its path, the fingers hold the rest
      var ax = this.a.x, ay = this.a.y + G, az = this.a.z, vl = this.v.length();
      if (vl > 0.3) { var al = (ax * this.v.x + ay * this.v.y + az * this.v.z) / vl; if (al > 0) { ax -= al * this.v.x / vl; ay -= al * this.v.y / vl; az -= al * this.v.z / vl; } }
      var need = Math.sqrt(ax * ax + ay * ay + az * az);
      this.need = this.need ? this.need * 0.5 + need * 0.5 : need;
      var gh = gripHold(this.f[this.M.fk], this.f.thumbR || 0, this.need0);
      if (this.need > gh.cap) this.over++; else this.over = 0;
      if (this.over >= 2) { this.slip = t < this.o.windT ? "wind-up" : "swing"; this.letGo(this.v, t); }
    }
    this.p0.copy(p); this.v0.copy(this.v); this.has++;
  };
  ThrowRun.prototype.letGo = function (v, t) {
    var B = this.ball, c = Math.cos(this.o.aimJ || 0), s = Math.sin(this.o.aimJ || 0), vx = v.x * c + v.z * s, vz = -v.x * s + v.z * c;
    B.p.copy(this.b.hand); freeBall(B); B.v.set(vx, v.y, vz); B.by = this.b;
    var hs = Math.hypot(vx, vz);
    this._rel = { p: B.p.clone(), v: B.v.clone() };
    this.launch = { speed: Math.hypot(hs, v.y), angle: Math.atan2(v.y, hs), height: B.p.y - this.b.groundAt(B.p.x, B.p.z), t: t };
    this.released = true;
  };
  ThrowRun.prototype.release = function () {
    // the hand's velocity right at the moment the fingers open (from the posed bones, a hair either side)
    var hh = 1 / 480, t = this.rel, b = this.b, f = this.f, pA = this._pA || (this._pA = V());
    frameAt(this.M, t - hh, f); b.pose(f, t - hh); pA.copy(b.hand);
    frameAt(this.M, t + hh, f); b.pose(f, t + hh);
    var v = this._vr || (this._vr = V()); v.copy(b.hand).sub(pA).multiplyScalar(1 / (2 * hh));
    frameAt(this.M, t, f); b.pose(f, t);
    this.letGo(v, t);
  };
  ThrowRun.prototype.step = function (dt) {
    var end = this.t + dt, B = this.ball, ga = this.b.groundAt;
    while (!this.done && this.t < end - 1e-9) {
      var h = Math.min(H, end - this.t);
      if (!this.released && B.held === this && this.t < this.rel && this.t + h > this.rel) h = Math.max(1e-6, this.rel - this.t);
      this.t += h;
      if (this.t <= this.M.dur + 1e-9) this.sample(this.t, h);
      if (B.held === this) {
        if (!this.released && this.t >= this.rel - 1e-7) this.release();
        else B.p.copy(this.b.hand);
        if (this.t > this.M.dur && !this.released) this.release();
      } else if (B.owner === this && !B.held) stepBall(B, h, ga);
      if (this.released && (B.rest || B.held || (B.landed && B.t - B.landed.t > 2.5) || B.t > 8) && this.t >= this.M.dur) this.finish();
    }
    return this.done;
  };
  ThrowRun.prototype.finish = function () {
    var B = this.ball, L = B.landed, o = this.o, T = o.target, tol = o.tol || 0.5;
    if (B.owner === this) B.owner = null;
    var res = { target: T, measure: o.measure || "distance", launch: this.launch ? { speed: r2(this.launch.speed), angle: this.launch.angle, height: r2(this.launch.height) } : null,
      fell: this.fell, slip: this.slip, top: !!this.M.top, maxH: r2(B.maxY - this.b.groundAt(this.ox, this.oz)), landed: L ? { x: L.x, z: L.z } : null, caught: !!(B.held && B.held !== this), balance: r2(this.balMin), vmax: r1(this.vmax) };
    if (L) {
      var dx = L.x - this.ox, dz = L.z - this.oz;
      res.along = r2(dx * this.dir.x + dz * this.dir.z); res.lat = r2(dx * this.dir.z - dz * this.dir.x);   // + to the left (the body's +x)
      res.err = r2(res.along - (o.measure === "height" ? 0 : T));
    } else { res.along = 0; res.lat = 0; res.err = -T; }
    if (o.measure === "height") res.err = r2(res.maxH - T);
    res.note = noteThrow(res, T, tol); res.ok = okThrow(res, T, tol);
    this.res = res; this.done = true;
  };

  /* ---------------- one catch, for real ---------------- */
  /* the catcher watches the ball, runs to where it will come down to their hands' height, holds
     their hands there and closes the fingers as it arrives. o: {lead, noise, rng, speed, move(x, z)} */
  function CatchRun(body, ball, o) {
    this.b = body; this.ball = ball; this.o = o; this.t = 0; this.done = false; this.f = {}; this.fing = 0.15; this.closing = -1; this.res = null;
    this.tx = body.x; this.tz = body.z; this.h = body.measure().shoulderY * 0.8; this.plan = 0; this.path = []; this.minD = Infinity; this.moving = false;
    this.err = { x: gauss(o.rng) * (o.noise || 0), z: gauss(o.rng) * (o.noise || 0) }; this.near = false;
    this.prev = ball.owner || null; ball.owner = this;               // the catcher's run moves the ball now
  }
  CatchRun.prototype.replan = function () {
    var B = this.ball, b = this.b; if (B.held) return;
    var P = predict(B, b.groundAt, this.path), m = b.measure(), sp = this.o.speed || 3.2, best = null;
    var hi = m.shoulderY + 0.35 * m.scale, lo = m.shoulderY * 0.45, off = this.handOff || { x: 0, z: 0.35 };
    var c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    for (var i = 0; i < P.length; i++) {
      var q = P[i], gy = b.groundAt(q.x, q.z), y = q.y - gy;
      if (y > hi || y < lo || q.vy > 0) continue;
      var bx = q.x - (off.x * c + off.z * s), bz = q.z - (-off.x * s + off.z * c), d = Math.hypot(bx - b.x, bz - b.z);
      if (d <= sp * q.t + 0.15 || i === P.length - 1) { best = { x: bx, z: bz, y: y, t: q.t }; break; }
    }
    if (!best && P.length) { var e = P[P.length - 1]; best = { x: e.x, z: e.z, y: lo, t: e.t }; }
    if (best) { this.tx = best.x + this.err.x; this.tz = best.z + this.err.z; this.h = clamp(best.y, lo, hi); this.arrive = best.t; }
  };
  CatchRun.prototype.step = function (dt) {
    var end = this.t + dt, B = this.ball, b = this.b, CR = 0.12 + B.r;
    while (!this.done && this.t < end - 1e-9) {
      var h = Math.min(H, end - this.t); this.t += h;
      var free = !B.held && B.by !== b;
      if (free && !this.inHands && (this.plan -= h) <= 0) { this.replan(); this.plan = 0.12; }
      // run there (facing the ball)
      var dx = this.tx - b.x, dz = this.tz - b.z, d = Math.hypot(dx, dz), sp = (this.o.speed || 3.2) * h;
      this.moving = d > 0.05 && !this.inHands;
      if (this.moving) { var k = Math.min(1, sp / d); b.x += dx * k; b.z += dz * k; if (this.o.move) this.o.move(b.x, b.z); }
      if (free && !this.inHands) b.yaw = Math.atan2(B.p.x - b.x, B.p.z - b.z);
      // the fingers: open, then closing (0.08 s) once the ball is about to arrive
      var tc = free && !this.inHands ? this.timeTo() : null;
      if (this.closing < 0 && free && ((tc !== null && tc <= (this.o.lead || 0)) || this.inHands)) this.closing = this.t;
      this.fing = this.closing < 0 ? 0.15 : 0.15 + (1.2 - 0.15) * clamp((this.t - this.closing) / 0.08, 0, 1);
      catchFrame(b, this.h, this.o.lead, this.fing, this.f, this.moving, this.t);
      b.pose(this.f, this.t);
      var c = Math.cos(-b.yaw), s = Math.sin(-b.yaw), hx = b.mid.x - b.x, hz = b.mid.z - b.z;
      this.handOff = { x: hx * c + hz * s, z: -hx * s + hz * c };
      if (!free) { if (B.held === this) B.p.copy(b.mid); continue; }
      if (this.inHands) {
        // in the palms: the fingers must close round it before it rolls out
        B.p.lerp(b.mid, 0.5); B.v.multiplyScalar(0.5);
        if (this.fing >= 1.0) { B.held = this; B.v.set(0, 0, 0); B.p.copy(b.mid); this.finish(true, ""); continue; }
        if (this.t - this.inHands > 0.18) { this.inHands = 0; this.knocked = true; B.v.set((Math.random() - 0.5) * 0.6, -0.5, (Math.random() - 0.5) * 0.6); this.why = "closed too late"; }
        continue;
      }
      stepBall(B, h, b.groundAt);
      var dd = B.p.distanceTo(b.mid);
      if (dd < this.minD) this.minD = dd;
      // it reaches the hands
      if (dd < CR && !this.knocked) {
        if (this.fing > 0.8) { this.knocked = true; this.why = "closed too early"; B.v.multiplyScalar(-0.35); B.v.y = Math.abs(B.v.y) * 0.4 + 0.8; }   // off a closed fist
        else { this.inHands = this.t; B.v.multiplyScalar(0.15); }
      }
      if (B.landed || B.t > 6) this.finish(false, this.why || (this.minD > CR ? "wasn't where it came (" + r1(this.minD) + " m off)" : "closed too late"));
    }
    return this.done;
  };
  CatchRun.prototype.timeTo = function () {
    var B = this.ball, m = this.b.mid, rx = m.x - B.p.x, ry = m.y - B.p.y, rz = m.z - B.p.z, d = Math.sqrt(rx * rx + ry * ry + rz * rz);
    var closing = (B.v.x * rx + B.v.y * ry + B.v.z * rz) / (d || 1);
    if (closing <= 0.3) return d < 0.25 ? 0 : null;
    return Math.max(0, d - 0.12) / closing;
  };
  CatchRun.prototype.approaching = function () { var B = this.ball, m = this.b.mid; return (B.v.x * (m.x - B.p.x) + B.v.y * (m.y - B.p.y) + B.v.z * (m.z - B.p.z)) > 0; };
  CatchRun.prototype.finish = function (ok, why) {
    this.done = true; this.res = { caught: ok, why: why, minD: r2(this.minD) };
    if (this.ball.owner === this) this.ball.owner = this.prev && !this.prev.done ? this.prev : null;   // (back to the throw, or loose)
  };

  /* ---------------- 📚 references: the moves that already exist ---------------- */
  var NEVER_RX = /kiss|smooch|snog|make ?out|romanc|love|flirt|cuddle|caress|seduc|sex|nude|naked|undress|strip|twerk|grind|hump|thrust|fondl|grop|spank|lap ?dance|pole ?dance|intimate|erotic|bdsm|chumm|pyaar|ishq|bath|shower|toilet/i;
  // 🛡 moves never shown to a child as a reference (fights, grown-up things) and gestures a child never learns from: js/00c-children.js
  var ADULT_RX = KIDS.ADULT_MOVE, NO_KID_G = KIDS.NO_KID_GESTURES;
  var PART_OF = { uArmRX: "right arm", uArmRZ: "right arm", fArmRX: "right elbow", uArmLX: "left arm", uArmLZ: "left arm", fArmLX: "left elbow", spineX: "back", spineY: "trunk twist", spineTiltZ: "trunk lean",
    headPitch: "head", headY: "head", hipsY: "hips up/down", thLX: "left leg", thRX: "right leg", shLX: "left knee", shRX: "right knee", fingL: "left fingers", fingR: "right fingers", thumbL: "left thumb", thumbR: "right thumb" };
  var WORD = { uArmRX: ["right arm up/forward", "right arm down/back"], uArmLX: ["left arm up/forward", "left arm down/back"], spineX: ["bend forward", "straighten up"], hipsY: ["rise", "crouch"],
    fArmRX: ["right elbow straightens", "right elbow bends"], fArmLX: ["left elbow straightens", "left elbow bends"], fingR: ["right fingers close", "right fingers open"], fingL: ["left fingers close", "left fingers open"],
    spineY: ["turn", "turn back"], thLX: ["left leg back", "left leg forward"], thRX: ["right leg back", "right leg forward"], shLX: ["left knee bends", "left knee straightens"], shRX: ["right knee bends", "right knee straightens"] };
  function describe(S, dur) {
    var N = S.length, rng = {}, k, i;
    for (i = 0; i < N; i++) for (k in S[i]) if (PART_OF[k]) { var v = S[i][k]; if (!rng[k]) rng[k] = [v, v]; rng[k][0] = Math.min(rng[k][0], v); rng[k][1] = Math.max(rng[k][1], v); }
    var parts = [];
    Object.keys(rng).forEach(function (c) { if (rng[c][1] - rng[c][0] > 0.25 && parts.indexOf(PART_OF[c]) < 0) parts.push(PART_OF[c]); });
    // phases: split where the whole body moves least
    var sp = [];
    for (i = 0; i < N - 1; i++) { var s = 0; for (k in S[i + 1]) if (PART_OF[k]) s += Math.abs(S[i + 1][k] - (S[i][k] !== undefined ? S[i][k] : rest(k))); sp.push(s); }
    var cuts = [0];
    for (i = 1; i < sp.length - 1; i++) if (sp[i] < sp[i - 1] && sp[i] <= sp[i + 1] && sp[i] < 0.6 * Math.max(sp[i - 1], sp[i + 1])) cuts.push(i + 1);
    cuts.push(N - 1);
    var ph = [];
    for (var j = 0; j < cuts.length - 1 && ph.length < 5; j++) {
      var a = cuts[j], b = cuts[j + 1], big = null, bd = 0.2;
      for (k in WORD) { var d = num(S[b][k], rest(k)) - num(S[a][k], rest(k)); if (Math.abs(d) > bd) { bd = Math.abs(d); big = WORD[k][d < 0 ? 0 : 1]; } }
      // (uArmX: − is up/forward; spineX: + is forward; hipsY: − is down; fArmX: − bends; fing: + closes; th: − forward; sh: + bends)
      if (big) { if (/elbow|fingers|knee|bend forward|crouch|rise|leg/.test(big)) { var kk = big; big = flipWord(kk, S[a], S[b]); } ph.push(r2(a / (N - 1)) + "–" + r2(b / (N - 1)) + " " + big); }
    }
    return { parts: parts, phases: ph, text: (parts.length ? parts.join(", ") + " move" : "hardly moves") + "; " + r1(dur) + " s" + (ph.length ? "; " + ph.join("; ") : "") };
  }
  // the right word for the way a channel actually went (each channel's sign is its own)
  function flipWord(w, A, B) {
    var d = function (k) { return num(B[k], rest(k)) - num(A[k], rest(k)); };
    if (/right elbow/.test(w)) return d("fArmRX") < 0 ? "right elbow bends" : "right elbow straightens";
    if (/left elbow/.test(w)) return d("fArmLX") < 0 ? "left elbow bends" : "left elbow straightens";
    if (/right fingers/.test(w)) return d("fingR") > 0 ? "right fingers close" : "right fingers open";
    if (/left fingers/.test(w)) return d("fingL") > 0 ? "left fingers close" : "left fingers open";
    if (/right knee/.test(w)) return d("shRX") > 0 ? "right knee bends" : "right knee straightens";
    if (/left knee/.test(w)) return d("shLX") > 0 ? "left knee bends" : "left knee straightens";
    if (/bend forward|straighten/.test(w)) return d("spineX") > 0 ? "bend forward" : "straighten up";
    if (/crouch|rise/.test(w)) return d("hipsY") < 0 ? "crouch" : "rise";
    if (/left leg/.test(w)) return d("thLX") < 0 ? "left leg forward" : "left leg back";
    if (/right leg/.test(w)) return d("thRX") < 0 ? "right leg forward" : "right leg back";
    return w;
  }
  function refOf(id, name, src, frames, dur, kid, extra) {
    var sm = sampleUniform(frames, dur, 16), d = describe(sm.S, dur);
    return Object.assign({ id: id, name: name, src: src, dur: r2(dur), kid: !!kid, S: sm.S, desc: d.text, parts: d.parts }, extra || {});
  }
  // the game's own walk, run and jump (js/08-animator.js update, as it makes them)
  function builtinRefs() {
    var out = [];
    [["walk", 6.4, 0.44, 0.36, 0.028, 0.05], ["run", 10.5, 0.72, 0.65, 0.055, 0.14]].forEach(function (w) {
      var fr = [], per = 2 * Math.PI / w[1];
      for (var i = 0; i < 12; i++) {
        var t = i / 11 * per, sw = Math.sin(t * w[1]), cw = Math.cos(t * w[1]);
        fr.push({ hipsY: Math.abs(sw) * w[4], spineX: w[5], spineY: -sw * 0.1, thLX: sw * w[2], shLX: Math.max(0, -cw * w[2] * 1.15), thRX: -sw * w[2], shRX: Math.max(0, cw * w[2] * 1.15),
          uArmLX: -sw * w[3], fArmLX: -0.18 - Math.max(0, -sw * 0.22), uArmRX: sw * w[3], fArmRX: -0.18 - Math.max(0, sw * 0.22) });
      }
      out.push(refOf("b:" + w[0], w[0], "game", fr, per, true));
    });
    out.push(refOf("b:jump", "jump (in the air)", "game", [{}, { hipsY: 0.08, spineX: 0.1, thLX: -0.45, shLX: 0.7, thRX: -0.25, shRX: 0.45, uArmLX: -0.5, uArmRX: -0.5 }, {}], 1, true));
    return out;
  }
  var refCache = null, refT = -1e9, refSig = "";
  function refIndex(force) {
    var Gs = LVS.Gestures, AS = LVS.ActionStudio, SC = LVS.Scenes;
    var acts = []; try { acts = AS && AS.list ? AS.list() : []; } catch (e) { acts = []; }
    var lib = Gs && Gs._LIB ? Gs._LIB : {}, learnedG = Gs && Gs.learned ? Gs.learned() : [];
    var sig = Object.keys(lib).length + "|" + acts.length + "|" + Object.keys(mem().skills).length;
    if (!force && refCache && sig === refSig && now() - refT < 30) return refCache;
    var out = [];
    Object.keys(lib).forEach(function (k) {
      var g = lib[k]; if (!g || !g.frames || /^(r_|act_|scene_)/.test(k) || NEVER_RX.test(k)) return;
      out.push(refOf("g:" + k, k.replace(/_/g, " "), learnedG.indexOf(k) >= 0 ? "learned move" : "gesture", g.frames, g.dur, KIDS.gestureKidSafe(k)));   // 🛡 js/00c-children.js
    });
    acts.forEach(function (a) {
      if (!a || !a.clip || !a.clip.frames || a.clip.native || a.clip.frames.length < 2) return;
      var romantic = NEVER_RX.test(a.name || "") || (SC && SC.romantic && SC.romantic(a)) || (a.scene && a.scene.romantic);
      if (romantic) return;                                          // 🛡 never a reference, for anyone
      var person = a.target === "person" || !!a.scene || (a.events || []).some(function (e) { return /^(grab|hit|release|react)$/.test(e.type); }) || (SC && SC.contact && SC.contact(a));
      out.push(refOf("a:" + a.id, a.name || "action", a.scene ? "your scene" : "your action", a.clip.frames, num(a.clip.duration, 1.5), KIDS.actionKidSafe(a.name, person) /* 🛡 */,
        { throws: (a.events || []).some(function (e) { return e.type === "drop" && /throw/.test(e.how || e.mode || e.kind || ""); }) }));
    });
    out = out.concat(builtinRefs());
    var S = mem().skills;
    Object.keys(S).forEach(function (id) {
      var s = S[id], def = DEFS[s.base || id] || (LVS.SkillKit && LVS.SkillKit.DEFS[s.base]); if (!s.best || !s.best.p || !def || !def.build || !refBody) return;
      try { var M = def.build(s.best.p, refBody, s.best.ex); var fr = []; for (var i = 0; i < 12; i++) fr.push(frameAt(M, i / 11 * M.dur, {})); out.push(refOf("s:" + id, s.name || def.name, "skill", fr, M.dur, s.kid !== false)); } catch (e) { /* (a body to build it on comes later) */ }
    });
    refCache = out; refSig = sig; refT = now();
    return out;
  }
  var refBody = null;           // any body, to sample learned skills on
  /* 🎞 the clips that came inside a model: played on the rig through the game's own bone mapping
     (js/08c-nativeanim.js), then measured back into channels */
  function clipRefs(body, words) {
    var rig = body.rig, nv = rig && rig.native, clips = nv && nv.na && nv.na.clips;
    if (!clips || !LVS.NativeAnim || !LVS.NativeAnim.apply) return [];
    if (rig._skRefs) return rig._skRefs;
    var rx = new RegExp("(" + (words || []).concat(["throw", "toss", "pitch", "punch", "wave", "pick", "crouch", "squat", "catch", "kick", "swing", "jump"]).join("|") + ")", "i");
    var pick = clips.filter(function (c) { return c && c.name && !NEVER_RX.test(c.name) && rx.test(c.name); }).slice(0, 8), out = [];
    calibrate(body);
    pick.forEach(function (c) {
      var fr = [], T = Math.max(0.2, c.duration || 1);
      for (var i = 0; i < 12; i++) {
        if (!LVS.NativeAnim.apply(rig, null, i / 11 * T * 0.999, c.name)) return;
        body.read(); fr.push(channelsFromRig(body, {}));
        // its shape-key tracks only through the allowlist
        var fk = rig._fkeys; if (fk) for (var n in fk) { var kn = n.indexOf("k:") === 0 ? n.slice(2) : n; if (keyOk(kn, { kid: body.kid, owned: ownedKeys(rig) }) && isFinite(fk[n])) fr[i]["k:" + kn] = fk[n]; }
      }
      if (fr.length === 12) out.push(refOf("c:" + c.name, c.name, "model clip", fr, T, !ADULT_RX.test(c.name)));
    });
    body.pose({}, 0);
    return (rig._skRefs = out);
  }
  // the pose the rig is in, as channels (measured from where the bones are)
  function rawChannels(body, out) {
    var w = body.w, inv = body._inv || (body._inv = new THREE.Matrix4()), P = body._lp || (body._lp = []), r = body.rig.root;
    inv.copy(r.matrixWorld).invert();
    [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 17, 19, 20, 26].forEach(function (i) { P[i] = (P[i] || V()).copy(w[i]).applyMatrix4(inv); });
    var sub = function (a, b) { return { x: P[a].x - P[b].x, y: P[a].y - P[b].y, z: P[a].z - P[b].z }; };
    var ang = function (a, b) { var la = Math.hypot(a.x, a.y, a.z) || 1, lb = Math.hypot(b.x, b.y, b.z) || 1; return Math.acos(clamp((a.x * b.x + a.y * b.y + a.z * b.z) / la / lb, -1, 1)); };
    var s = sub(2, 1), l = sub(4, 7), sx = Math.atan2(s.z, s.y), sy = Math.atan2(-l.z, l.x);
    // the arms in the chest's own frame (the trunk's bend and twist undone)
    var chest = function (v) { var c = Math.cos(-sy), n = Math.sin(-sy), x = v.x * c + v.z * n, z = -v.x * n + v.z * c, c2 = Math.cos(-sx), n2 = Math.sin(-sx); return { x: x, y: v.y * c2 - z * n2, z: v.y * n2 + z * c2 }; };
    var aR = chest(sub(8, 7)), aL = chest(sub(5, 4)), dL = sub(10, 9), dR = sub(12, 11);
    out.spineX = sx; out.spineY = sy;
    out.uArmRX = -Math.atan2(aR.z, -aR.y); out.uArmLX = -Math.atan2(aL.z, -aL.y);
    out.uArmRZ = -Math.atan2(-aR.x, Math.hypot(aR.y, aR.z)); out.uArmLZ = Math.atan2(aL.x, Math.hypot(aL.y, aL.z));
    out.fArmRX = -ang(sub(8, 7), sub(14, 8)); out.fArmLX = -ang(sub(5, 4), sub(13, 5));
    out.thLX = -Math.atan2(dL.z, -dL.y); out.thRX = -Math.atan2(dR.z, -dR.y);
    out.shLX = ang(dL, sub(19, 10)); out.shRX = ang(dR, sub(20, 12));
    out.hipsY = P[0].y;
    out.fingR = body.rig.bones[26] ? ang(sub(17, 14), sub(26, 17)) : 0;
    return out;
  }
  function calibrate(body) {
    if (body.cal) return body.cal;
    body.pose({}, 0);
    return (body.cal = rawChannels(body, {}));
  }
  function channelsFromRig(body, out) {
    var raw = rawChannels(body, {}), c = calibrate(body);
    out = out || {};
    for (var k in raw) {
      var d = raw[k] - c[k];
      if (k === "spineY") d = Math.atan2(Math.sin(d), Math.cos(d));
      out[k] = r2(clamp(rest(k) + d, CH[k][0], CH[k][1]));
    }
    return out;
  }
  // features of a reference for a throw: its fastest arm swing forward (either arm; a left one mirrored)
  function armSwing(ref) {
    var S = ref.S, N = S.length, best = null;
    ["R", "L"].forEach(function (side) {
      var L = side === "L", A = S.map(function (f) { return L ? mirror(f) : f; }), u = function (i) { return num(A[i].uArmRX, 0); };
      // each stretch where the arm keeps going one way is one swing
      for (var i = 0; i < N - 1; i++) {
        var dir = Math.sign(u(i + 1) - u(i)); if (!dir) continue;
        var j = i + 1; while (j < N - 1 && Math.sign(u(j + 1) - u(j)) === dir) j++;
        var amp = Math.abs(u(j) - u(i)), dt = (j - i) / (N - 1) * ref.dur;
        if (amp >= 0.5) {
          var score = amp * amp / Math.max(0.15, dt);
          if (!best || score > best.score) best = { score: score, side: side, i: i, j: j, back: u(i), rel: u(j), eBack: num(A[i].fArmRX, -0.15), eRel: num(A[j].fArmRX, -0.15), dt: dt, twist: num(A[i].spineY, 0), lean: num(A[j].spineX, 0), from: r2(i / (N - 1)), to: r2(j / (N - 1)) };
        }
        i = j - 1;
      }
    });
    return best;
  }
  function maxOf(ref, k, f) { var m = -Infinity, at = 0; ref.S.forEach(function (s, i) { var v = f ? f(s) : num(s[k], rest(k)); if (v > m) { m = v; at = i; } }); return { v: m, at: r2(at / (ref.S.length - 1)) }; }
  function refsFor(def, kid, list) {
    list = (list || refIndex()).filter(function (r) { return KIDS.refForChild(kid, r); });
    var words = def.words || [];
    return list.map(function (r) {
      var nm = (r.name + " " + r.desc).toLowerCase(), sc = 0;
      words.forEach(function (w, i) { if (nm.indexOf(w) >= 0) sc += 3 - Math.min(2, i * 0.2); });
      if (r.throws) sc += 4;
      if (def.id === "throw") { var a = armSwing(r); if (a) sc += Math.min(4, a.score / 8); }
      return { r: r, sc: sc };
    }).sort(function (a, b) { return b.sc - a.sc; });
  }
  // a first throw built from references; used = which reference gave which part
  function seedThrow(kid, list, spec, body) {
    var refs = (list || refIndex()).filter(function (r) { return KIDS.refForChild(kid, r); }), byId = {};
    refs.forEach(function (r) { byId[r.id] = r; });
    var p = poor(DEFS.throw), used = [];
    var take = function (part, r, from, to) {
      var sub = r;
      if (from !== undefined) { var N = r.S.length, a = Math.round(from * (N - 1)), b = Math.max(a + 1, Math.round(to * (N - 1))); sub = { S: r.S.slice(a, b + 1), dur: r.dur * (b - a) / (N - 1) }; }
      if (part === "arm") {
        var s = armSwing(sub); if (!s) return false;
        p.armBack = clamp(Math.max(s.back, s.rel), -3.1, 0.8); p.armRel = clamp(Math.min(s.back, s.rel), -3.1, 0.8);
        if (s.back < s.rel) { var e = s.eBack; s.eBack = s.eRel; s.eRel = e; }               // a swing up: the throw goes the other way
        p.elbowBack = clamp(s.eBack, -2.5, 0); p.elbowRel = clamp(s.eRel, -2.5, 0); p.swingT = clamp(s.dt, 0.08, 0.9); p.relAt = 0.6;
        p.twist = clamp(s.twist * (s.side === "L" ? -1 : 1), -0.8, 0.8); p.lean = clamp(s.lean, -0.3, 0.7); p.windT = clamp(Math.max(0.35, s.i / (r.S.length - 1) * r.dur), 0.25, 1.2);
        used.push({ id: r.id, name: r.name, part: "arm swing", from: from !== undefined ? from : s.from, to: to !== undefined ? to : s.to }); return true;
      }
      if (part === "grip") { var g = Math.max(maxOf(sub, "fingR").v, maxOf(sub, "fingL").v); if (g < 0.6) return false; p.grip = clamp(g, 0, 1.6); p.thumb = clamp(Math.max(maxOf(sub, "thumbR").v, 0.5), 0, 1.2); used.push({ id: r.id, name: r.name, part: "grip", from: from, to: to }); return true; }
      if (part === "legs") { var st0 = maxOf(sub, null, function (q) { return (num(q.thRX, 0) - num(q.thLX, 0)) / 2; }); if (st0.v < 0.1) return false; p.stance = clamp(st0.v * 0.8, 0, 0.45); used.push({ id: r.id, name: r.name, part: "stance", from: from, to: to }); return true; }
      if (part === "trunk") { p.twist = clamp(maxOf(sub, "spineY").v, -0.8, 0.8); p.lean = clamp(maxOf(sub, "spineX").v, -0.3, 0.7); used.push({ id: r.id, name: r.name, part: "trunk", from: from, to: to }); return true; }
      return false;
    };
    if (spec && spec.length) spec.forEach(function (u) { var r = byId[u.id]; if (r) take(u.part, r, u.from, u.to); });
    else {
      // the arm: of the references with a swing, the one whose hand would leave most like a throw
      // (forward and up, felt on this body by imagining it — the pose alone, no ball); a "throw" wins
      var ranked = refsFor(DEFS.throw, kid, refs), fb = body || refBody, cands = [];
      for (var i = 0; i < ranked.length && cands.length < 8; i++) {
        var keep = Object.assign({}, p), used0 = used.length;
        if (!armSwing(ranked[i].r) || !take("arm", ranked[i].r)) continue;
        var c = { r: ranked[i].r, p: Object.assign({}, p), u: used[used.length - 1], sc: ranked[i].sc || 0 };
        p = keep; used.length = used0;
        c.p.swingT = clamp(c.p.swingT, 0.18, 0.6);                 // a gesture's pace, no faster than a quick one
        if (fb) {
          var bestR = null;
          [0.3, 0.45, 0.6, 0.75, 0.9].forEach(function (ra) {
            var q = Object.assign({}, c.p, { relAt: ra }), Mq = buildThrow(q, fb), fl = feel(fb, Mq);
            Mq.rel += 0.006; var f2 = feel(fb, Mq); Mq.rel -= 0.012; var f1 = feel(fb, Mq);
            // forward, about 40° up, little sideways, and the same if let go 6 ms early or late
            var wob = Math.abs(f2.ang - f1.ang) + Math.abs(f2.side - f1.side) / Math.max(1, fl.v);
            var bad = Math.abs(fl.ang - 0.7) + (fl.along < 0 ? 2 : 0) + Math.abs(fl.side) / Math.max(0.5, fl.v) + 2 * wob;
            if (!bestR || bad < bestR.bad) bestR = { bad: bad, ra: ra };
          });
          c.p.relAt = bestR.ra; c.bad = bestR.bad - (/throw|toss|bowl/.test(c.r.name) ? 1 : 0);
        } else c.bad = -c.sc;
        cands.push(c);
      }
      cands.sort(function (a, b) { return a.bad - b.bad; });
      var arm = cands[0] ? cands[0].r : null;
      if (arm) { p = cands[0].p; used.push(cands[0].u); }
      // the fingers: from something that makes a fist or grips
      var grips = refs.filter(function (r) { return /fist|grip|thumb|catch|hold|cheer|pick|grab/.test(r.name) || Math.max(maxOf(r, "fingR").v, maxOf(r, "fingL").v) >= 1.2; })
        .sort(function (a, b) { return Math.max(maxOf(b, "fingR").v, maxOf(b, "fingL").v) - Math.max(maxOf(a, "fingR").v, maxOf(a, "fingL").v); });
      if (grips[0]) take("grip", grips[0]);
      // the stance: from the walk (a step's feet apart)
      var wk = refs.filter(function (r) { return r.id === "b:walk"; })[0] || refs.filter(function (r) { return /walk|step|dance/.test(r.name); })[0];
      if (wk) take("legs", wk);
    }
    return { p: clean(DEFS.throw, p), used: used };
  }
  function seedPickup(kid, list) {
    var refs = (list || refIndex()).filter(function (r) { return KIDS.refForChild(kid, r); }), best = null;
    refs.forEach(function (r) {
      if (!/sit|bow|pick|crouch|squat|kneel|bend/.test(r.name) && !(r.parts || []).some(function (p) { return /hips|knee|back/.test(p); })) return;
      var dn = -maxOf(r, null, function (q) { return -num(q.hipsY, 0); }).v, bend = maxOf(r, "spineX").v, knee = maxOf(r, null, function (q) { return Math.min(-num(q.thLX, 0), -num(q.thRX, 0)); }).v;
      var sc = bend + Math.max(0, -dn) * 2; if (!best || sc > best.sc) best = { sc: sc, r: r, p: { bend: clamp(bend, 0, 1.2), knee: clamp(knee * 0.7, 0, 1.2), reach: 0.4 } };
    });
    return best ? { p: best.p, used: [{ id: best.r.id, name: best.r.name, part: "crouch" }] } : null;
  }

  /* ---------------- the learner ---------------- */
  /* An evolution strategy over the parameters (scaled 0..1): each try is a random change round the
     best so far ("base"), bigger after a try that did better, smaller after one that did worse;
     the base also takes what that try showed (def.correct: swing faster, hold tighter …). */
  function Learner(def, start, o) {
    o = o || {};
    this.def = def; this.T = o.target; this.tol = o.tol || 0.5; this.rng = o.rng || Math.random; this.measure = o.measure || "distance";
    this.base = enc(def, start); this.best = null; this.sigma = o.sigma || 0.15; this.hist = []; this.cand = null; this.forced = null; this.okN = 0; this.ex = o.ex || null;
    this.fixed = o.fixed || {}; this.baseF = Infinity; this.baseN = 0; this.since = 0; this.repeat = false;
    // (opt-in, js/06za-skillkit.js) w: how much each parameter matters for this skill (how often it is changed and by how
    // much; 0: left as it is); revert: a correction that made it worse is undone (back to what was really done)
    this.w = o.w || null; this.revert = !!o.revert; this.fromCorr = false; this.bisect = !!o.bisect; this.fixBase = !!o.fixBase; this.noImp = 0; this.keepOk = !!o.keepOk;
    if (this.w) { var tw = 0; for (var wi = 0; wi < this.w.length; wi++) tw += this.w[wi]; this.wSum = tw; }
  }
  Learner.prototype.pick = function () {
    if (!this.w || !(this.wSum > 0)) return Math.floor(this.rng() * this.base.length);
    var u = this.rng() * this.wSum;
    for (var i = 0; i < this.w.length; i++) { u -= this.w[i]; if (u <= 0) return i; }
    return this.w.length - 1;
  };
  Learner.prototype.next = function () {
    var x;
    this.repeat = false; if (!this.wasForced) this.bisN = 0; this.wasForced = false;
    if (this.forced) { x = this.forced; this.forced = null; this.wasForced = true; }
    else if (!this.hist.length) x = this.base.slice();
    // what worked once is tried again (a lucky throw isn't a skill): the base, until it has 3 tries
    else if (this.best && this.baseN < 3 && this.since >= 2) { x = this.base.slice(); this.repeat = true; }
    else {
      // a few of the parameters at a time (a person changes one or two things, not everything)
      x = this.base.slice();
      var n = x.length, k = 2 + Math.floor(this.rng() * 3);
      for (var j = 0; j < k; j++) { var i = this.pick(); if (!this.fixed[this.def.params[i][0]]) x[i] = clamp(x[i] + this.sigma * 1.6 * (this.w ? Math.sqrt(this.w[i]) : 1) * gauss(this.rng), 0, 1); }
    }
    this.cand = x;
    return dec(this.def, x);
  };
  Learner.prototype.report = function (p, res) {
    var def = this.def, x = enc(def, p), f = def.score(res, this.T, this.tol);
    var e = { n: this.hist.length + 1, p: clean(def, p), res: res, f: r2(f), ok: def.ok(res, this.T, this.tol), note: res.note };
    this.hist.push(e);
    if (e.ok) this.okN++;
    if (this.repeat) {
      // the correction they made after their best try did worse than that try: back to what they really did
      // (and half of it is the next try: maybe it went too far)
      if (this.revert && this.fromCorr && this.best && f > this.best.f + 0.05) {
        var xb = enc(def, this.best.p), xc = this.base, half = xb.map(function (v, i) { return v + 0.5 * (xc[i] - v); });
        this.fromCorr = false; this.base = xb; this.baseF = this.best.f; this.baseN = 1; this.since = 2; this.cand = null; this.forced = half; return e;
      }
      this.fromCorr = false;
      // how the version they keep really does, on average
      this.baseF = (this.baseF * this.baseN + f) / (this.baseN + 1); this.baseN++; this.since = 0;
      if (this.best && f <= this.best.f) this.best = e;             // (the version they keep, as it really went)
      if (this.best) this.best.fm = r2(this.baseF);
      this.cand = null; return e;
    }
    this.since++;
    var better = !this.best || f < this.baseF;
    if (better) {
      this.best = e; this.baseF = f; this.baseN = 1; this.sigma = Math.min(0.3, this.sigma * 1.3); this.noImp = 0; this.bisN = 0;
      var q = def.correct ? def.correct(def, dec(def, x), res, this.T) : dec(def, x);
      this.base = enc(def, q);
      if (this.revert) { var moved = false; for (var bi = 0; bi < x.length; bi++) if (Math.abs(this.base[bi] - x[bi]) > 1e-4) moved = true; this.fromCorr = moved; }
    } else {
      this.sigma = Math.max(0.015, this.sigma * 0.85);
      // what went wrong teaches them even when it wasn't their best try (it slipped, they fell)
      // ((opt-in) keepOk: not once what they keep already works — a wild try's fall doesn't spoil it)
      if (def.lesson && !(this.keepOk && this.best && this.best.ok)) this.base = enc(def, def.lesson(dec(def, this.base), dec(def, x), res));
      // (opt-in) short with their best, too far with this one: the next try in between
      var eb = this.best && this.best.res ? this.best.res.err : NaN, ex = res.err;
      // (a few times at most: a jump that goes from short to far with no in-between isn't found by halving)
      if (this.bisect && !this.forced && (this.bisN || 0) < 3 && isFinite(eb) && isFinite(ex) && eb * ex < 0 && Math.abs(ex) > this.tol && Math.abs(eb) > this.tol) {
        this.bisN = (this.bisN || 0) + 1;
        var xb2 = enc(def, this.best.p), tb = clamp(eb / (eb - ex), 0.25, 0.75);
        this.forced = xb2.map(function (v, i) { return v + tb * (x[i] - v); });
      }
      // (opt-in) stuck a while with a best that still doesn't work: what its own note says, done more boldly each time
      if (this.fixBase && !this.forced && this.best && !this.best.ok && def.correct && ++this.noImp % 8 === 0) {
        var qf = dec(def, enc(def, this.best.p)), nf = Math.min(4, this.noImp / 8);
        for (var fi = 0; fi < nf; fi++) qf = def.correct(def, qf, this.best.res, this.T);
        this.forced = enc(def, qf);
      }
    }
    // stuck: a wider look round the best
    var last = this.hist.slice(-10);
    if (this.sigma <= 0.02 && last.length >= 10 && !last.some(function (h) { return h.ok; })) this.sigma = 0.22;
    this.cand = null;
    return e;
  };
  Learner.prototype.learned = function () { var l = this.hist.slice(-5); return l.filter(function (h) { return h.ok; }).length >= 3; };
  // the coach's idea is the next try; it becomes the base only if it does better
  Learner.prototype.propose = function (p) { this.forced = enc(this.def, Object.assign(dec(this.def, this.base), p)); };

  /* ---------------- 🤖 the AI coach (the player's own key; never assumed) ---------------- */
  function aiTimes() { try { return (JSON.parse(localStorage.getItem(AI_KEY) || "[]") || []).filter(function (t) { return Date.now() - t < 3600e3; }); } catch (e) { return []; } }
  function aiUsed() { return aiTimes().length; }
  function aiOn() { var B = LVS.Brain; try { return !!(B && B.on && B.on() && B.ask); } catch (e) { return false; } }
  function aiOk() { return aiOn() && aiUsed() < AI_CAP; }
  function aiAsk(sys, prompt) {
    var t = aiTimes(); t.push(Date.now());
    try { localStorage.setItem(AI_KEY, JSON.stringify(t)); } catch (e) {}
    return LVS.Brain.ask(sys, prompt, null, "low");
  }
  function bodyText(body) {
    var m = body.measure();
    return "The body: " + r2(m.height) + " m tall, shoulder " + r2(m.shoulderY) + " m up, arm " + r2(m.arm) + " m long, " + (body.kid ? "a child" : body.old ? "an elder" : "a grown-up") +
      " (top arm swing speed " + body.wmax + " rad/s). Ball: " + Math.round(BALL.m * 1000) + " g, " + Math.round(BALL.r * 200) + " cm across; the fingers must curl at least " + r2(gripNeed(body, BALL.r) * 0.6) +
      " to touch it and about " + r2(gripNeed(body, BALL.r)) + " to wrap it (fingR); a loose grip slips when the hand swings hard.";
  }
  function aiSystem(def, body, refs, keys) {
    return "You coach a person in a 3D game learning a physical skill with their own body, by trying. The game simulates the real outcome (the hand's real velocity, " +
      "gravity and air, grip, balance over the feet), so suggest motions a real body would make. The motion is made from parameters: " +
      JSON.stringify(def.params.map(function (q) { return [q[0], q[1], q[2], q[4]]; })) + " (name, min, max, meaning). " + bodyText(body) +
      " Optional fine touches per phase (" + (def.phases || PHASES).join(", ") + "): joint channels " + JSON.stringify(Object.keys(CH)) + " with limits " + JSON.stringify(CH) +
      " (radians; spineX + bends forward, uArmRX 0 = hanging, -1.6 = ahead, -3 = up, + = behind; fArmRX -0.15 straight to -2.5 bent; fingR 0 open to 1.5 fist), and shape keys (0..1) of this body, only these: " +
      JSON.stringify(keys) + ". Moves that already exist, to borrow from (id: name, what moves, phases): " +
      promptRefs(def, body.kid, refs).map(function (r) { return r.id + ": " + r.name + " (" + r.desc + ")"; }).join(" | ") +
      ". You may say which reference and which part of it (0..1 of its time) to start from, for: " + (def.refParts ? def.refParts.join(", ") : "arm (the swing), grip (the fingers), legs (the stance), trunk (twist and lean)") + ". " +
      "Answer only JSON: {\"say\": \"what to change and why, in one or two plain sentences\", \"refs\": [{\"id\": \"...\", \"part\": \"" + (def.refParts || ["arm", "grip", "legs", "trunk"]).join("|") + "\", \"from\": 0, \"to\": 1}], " +
      "\"params\": {name: value}, \"extra\": {phase: {channel: value}}, \"keys\": {phase: {key: value}}}. Only names from these lists, values within the limits.";
  }
  function promptRefs(def, kid, refs) {
    var top = refsFor(def, kid, refs).slice(0, 14).map(function (x) { return x.r; });
    refs.forEach(function (r) { if ((/^(b|s):/.test(r.id) || r.src === "your action") && top.indexOf(r) < 0 && KIDS.refForChild(kid, r)) top.push(r); });
    return top.slice(0, 22);
  }
  function goalText(def, T, measure) {
    var M = measure || "distance";
    return M === "height" ? "Throw the ball straight up as high as " + T + " m." : M === "target" ? "Throw the ball to land on a spot " + T + " m ahead." : "Throw the ball " + T + " m: it should first touch the ground " + T + " m ahead, on the line.";
  }
  function aiFirstPrompt(def, T, measure) { return goalText(def, T, measure) + " Nobody has done it yet. Propose the first try: how to stand, where the arm goes back, the finger grip, when to let go and how fast."; }
  function aiRoundPrompt(def, T, measure, L) {
    var rows = L.hist.slice(-ROUND).map(function (h) {
      return { n: h.n, params: h.p, landed: h.res.along, sideways: h.res.lat, launchSpeed: h.res.launch ? h.res.launch.speed : null, launchAngle: h.res.launch ? deg(h.res.launch.angle) : null,
        highest: h.res.maxH, fell: h.res.fell, slipped: h.res.slip || false, note: h.note };
    });
    return goalText(def, T, measure) + " The last tries: " + JSON.stringify(rows) + ". Best so far: " + JSON.stringify(L.best ? { params: L.best.p, note: L.best.note } : null) +
      ". Propose the next try: what to change, in words and numbers.";
  }
  /* everything the AI says is checked: unknown or out-of-limit things are left out, with the reason */
  function validateAI(o, def, ctx) {
    ctx = ctx || {};
    var out = { ok: false, params: {}, refs: [], extra: {}, keys: {}, rejected: [], say: "" }, P = {}, PH = def.phases || PHASES, PARTS = def.refParts || ["arm", "grip", "legs", "trunk"];
    def.params.forEach(function (q) { P[q[0]] = q; });
    if (!o || typeof o !== "object") { out.rejected.push("no answer"); return out; }
    out.say = String(o.say || o.why || "").slice(0, 300);
    var ps = o.params || {};
    Object.keys(ps).forEach(function (k) {
      var q = P[k], v = +ps[k];
      if (!q) out.rejected.push("unknown parameter " + k);
      else if (!isFinite(v)) out.rejected.push(k + " is not a number");
      else if (v < q[1] - 1e-6 || v > q[2] + 1e-6) out.rejected.push(k + "=" + v + " is outside " + q[1] + ".." + q[2]);
      else out.params[k] = v;
    });
    var ex = o.extra || {};
    Object.keys(ex).forEach(function (ph) {
      if (PH.indexOf(ph) < 0) { out.rejected.push("unknown phase " + ph); return; }
      Object.keys(ex[ph] || {}).forEach(function (c) {
        var lim = CH[c], v = +ex[ph][c];
        if (!lim) out.rejected.push("unknown channel " + c);
        else if (!isFinite(v) || v < lim[0] - 1e-6 || v > lim[1] + 1e-6) out.rejected.push(c + "=" + ex[ph][c] + " is outside " + lim[0] + ".." + lim[1]);
        else (out.extra[ph] = out.extra[ph] || {})[c] = v;
      });
    });
    var ks = o.keys || {}, allowed = ctx.keys || [];
    Object.keys(ks).forEach(function (ph) {
      if (PH.indexOf(ph) < 0) { out.rejected.push("unknown phase " + ph); return; }
      Object.keys(ks[ph] || {}).forEach(function (n) {
        var v = +ks[ph][n];
        var why = keyWhy(n, { kid: ctx.kid, owned: ctx.owned });
        if (why) out.rejected.push("shape key " + n + " is not allowed (" + why + ")");
        else if (allowed.indexOf(n) < 0) out.rejected.push("this body has no shape key " + n);
        else if (!isFinite(v) || v < 0 || v > 1) out.rejected.push("shape key " + n + "=" + ks[ph][n] + " is outside 0..1");
        else (out.keys[ph] = out.keys[ph] || {})[n] = v;
      });
    });
    var ids = {}; (ctx.refs || []).forEach(function (r) { ids[r.id] = r; });
    (Array.isArray(o.refs) ? o.refs : []).slice(0, 6).forEach(function (u) {
      var r = u && ids[u.id], part = u && u.part, from = u && u.from !== undefined ? +u.from : 0, to = u && u.to !== undefined ? +u.to : 1;
      if (!r) out.rejected.push("unknown reference " + (u && u.id));
      else if (!KIDS.refForChild(ctx.kid, r)) out.rejected.push("reference " + u.id + " is not for children");
      else if (PARTS.indexOf(part) < 0) out.rejected.push("unknown part " + part);
      else if (!(from >= 0 && to <= 1 && to > from)) out.rejected.push("bad times " + from + ".." + to);
      else out.refs.push({ id: r.id, part: part, from: from, to: to });
    });
    out.ok = Object.keys(out.params).length > 0 || out.refs.length > 0;
    return out;
  }
  // turn your words into a measure the game can take (with the AI if there is one; else a simple reading)
  function measureFromWords(words) {
    var w = String(words || "").slice(0, 200), n = +((w.match(/(\d+(?:\.\d+)?)\s*(?:m\b|metre|meter)/i) || [])[1]);
    var kind = /high|up in the air|sky/i.test(w) ? "height" : /spot|target|mark|bucket|hit|land on/i.test(w) ? "target" : /catch|partner|friend/i.test(w) ? "catch" : "distance";
    var simple = { name: w.replace(/[^\w\s-]/g, "").trim().slice(0, 32) || "throw", base: "throw", measure: { kind: kind, target: isFinite(n) ? n : kind === "height" ? 5 : 8, tol: 0.5 } };
    if (!aiOk()) return Promise.resolve(validMeasure(simple) || simple);
    var sys = "A game can measure these things about a thrown ball: " + JSON.stringify(MEASURES) + ". Turn the player's words into one measure. Answer only JSON: {\"name\": \"short skill name\", \"base\": \"throw\", \"measure\": {\"kind\": one of " +
      JSON.stringify(Object.keys(MEASURES)) + ", \"target\": number, \"tol\": number}}.";
    return aiAsk(sys, "The player's words: \"" + w + "\"").then(function (o) { return validMeasure(o) || simple; }, function () { return simple; });
  }
  function validMeasure(o) {
    var m = o && o.measure, M = m && MEASURES[m.kind];
    if (!M || (o.base && o.base !== "throw")) return null;
    var T = +m.target, tol = +m.tol;
    if (!isFinite(T) || T < M.min || T > M.max) return null;
    if (!isFinite(tol) || tol <= 0 || tol > T / 2) tol = Math.max(0.3, Math.min(1, T * 0.06));
    return { name: String(o.name || m.kind).replace(/[<>"]/g, "").slice(0, 32), base: "throw", measure: { kind: m.kind, target: T, tol: r2(tol) } };
  }

  /* ---------------- 🧠 the city's memory of skills ---------------- */
  var _mem = null, _ppl = null;
  function mem() {
    if (_mem) return _mem;
    try { _mem = JSON.parse(localStorage.getItem(MEM_KEY) || "null"); } catch (e) { _mem = null; }
    if (!_mem || typeof _mem !== "object" || !_mem.skills || typeof _mem.skills !== "object") _mem = { v: 1, skills: {} };
    Object.keys(_mem.skills).forEach(function (id) {
      var r = _mem.skills[id];
      if (!r || typeof r !== "object" || !/^[A-Za-z0-9_:-]{1,40}$/.test(id)) { delete _mem.skills[id]; return; }
      if (!Array.isArray(r.hist)) r.hist = []; if (!Array.isArray(r.by)) r.by = []; if (!Array.isArray(r.refs)) r.refs = [];
      r.n = num(r.n, 0); r.ok = num(r.ok, 0); r.name = String(r.name || id).slice(0, 40);
    });
    return _mem;
  }
  function saveMem() { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem())); } catch (e) {} }
  function people() { if (_ppl) return _ppl; try { _ppl = JSON.parse(localStorage.getItem(PEOPLE_KEY) || "{}") || {}; } catch (e) { _ppl = {}; } return _ppl; }
  function savePeople() { try { localStorage.setItem(PEOPLE_KEY, JSON.stringify(people())); } catch (e) {} }
  function skillRec(id, o) {
    var S = mem().skills;
    if (!S[id]) S[id] = { id: id, name: (o && o.name) || (DEFS[id] && DEFS[id].name) || id, base: (o && o.base) || (DEFS[id] ? id : "throw"), measure: o && o.measure || null,
      best: null, hist: [], n: 0, ok: 0, falls: 0, slips: 0, by: [], refs: [], ai: 0, learned: false, t: Date.now() };
    return S[id];
  }
  // a try, kept for the city: the best version, a short history, the counts
  function remember(id, e, who, ref, ex) {
    var s = skillRec(id), res = e.res;
    s.n++; if (e.ok) s.ok++; if (res.fell) s.falls++; if (res.slip) s.slips++;
    s.hist.push([res.target, res.along, res.lat, (res.fell ? "F" : "") + (res.slip ? "S" : "") + (e.ok ? "✓" : ""), String(e.note || "").slice(0, 60), who || ""]);
    if (s.hist.length > 40) s.hist.splice(0, s.hist.length - 40);
    if (ref && res.launch && !ref.v) { ref = Object.assign({}, ref, { v: r2(res.launch.speed), a: Math.round(res.launch.angle * 1000) / 1000, h0: r2(res.launch.height) }); }
    if (e.ok && (!s.best || e.f <= s.best.f + 0.05 || !s.best.ok)) {
      if (s.best) { s.versions = (s.versions || []).concat([s.best]).slice(-2); }
      s.best = { p: e.p, f: e.f, ok: true, ref: ref, ex: ex || null, err: res.err, by: who || "", t: Date.now() };
    } else if (!s.best || (!s.best.ok && e.f < s.best.f)) s.best = { p: e.p, f: e.f, ok: e.ok, ref: ref, ex: ex || null, err: res.err, by: who || "", t: Date.now() };
    if (e.ok && who && s.by.indexOf(who) < 0) s.by.push(who);
    saveMem();
    return s;
  }
  function forget(id) { delete mem().skills[id]; saveMem(); var P = people(); for (var k in P) delete P[k][id]; savePeople(); refCache = null; }
  function resetSkill(id) { var s = mem().skills[id]; if (!s) return; var keep = { name: s.name, base: s.base, measure: s.measure }; delete mem().skills[id]; skillRec(id, keep); saveMem(); refCache = null; }
  // 🧍 a person's own way with a skill: practice count, level, their corrections
  function personal(pid, id) { var P = people(), me = P[pid] || (P[pid] = {}); return me[id] || (me[id] = { n: 0, ok: 0, bias: 1, aim: 0 }); }
  function level(ps) { return 1 - Math.exp(-(ps.n || 0) / 25); }
  /* the city's best throw, fitted to this body and distance: the swing time ∝ arm / √distance (same
     angles), then their own correction; never faster than this body can swing */
  function adapt(id, body, T, ps) {
    var s = mem().skills[id]; if (!s || !s.best) return null;
    var p = Object.assign({}, s.best.p), ref = s.best.ref || { arm: body.measure().arm, d: T }, m = body.measure();
    var k = (m.arm / Math.max(0.2, ref.arm)) * Math.sqrt(Math.max(0.5, ref.d) / Math.max(0.5, T));
    p.swingT = clamp(p.swingT * k, 0.08, 0.9); p.windT = clamp(p.windT * Math.sqrt(m.arm / Math.max(0.2, ref.arm)), 0.25, 1.2);
    // by feel: the hand speed this distance takes from this body's own release, scaled from what worked
    if (ref.v && DEFS[s.base || id] === DEFS.throw) {
      for (var i = 0; i < 3; i++) {
        var Mi = buildThrow(p, body), fl = feel(body, Mi), need = ref.v * speedFor(T, fl.h, fl.ang) / speedFor(ref.d, ref.h0 || fl.h, ref.a === undefined ? fl.ang : ref.a);
        if (fl.v > 0.3) p.swingT = clamp(Mi.swingT * fl.v / need, 0.08, 0.9);
      }
    }
    if (ps) { p.swingT = clamp(p.swingT * ps.bias, 0.08, 0.9); p.aim = clamp(p.aim + ps.aim, -0.25, 0.25); }
    return clean(DEFS.throw, p);
  }
  // their own try teaches them: the swing time and aim nudged by what happened (half way)
  function personalLearn(ps, res, T, ok) {
    ps.n++; if (ok) ps.ok++;
    if (res.launch && res.landed && !res.slip && res.along > 0.3) {
      ps.bias = clamp(ps.bias * (1 + 0.5 * (Math.sqrt(res.along / T) - 1)), 0.6, 1.6);
      if (res.along > 1) ps.aim = clamp(ps.aim - 0.5 * Math.atan2(res.lat, res.along), -0.2, 0.2);
    }
  }

  /* ---------------- headless: the same tries without the city (tests, other bodies) ---------------- */
  function attempt(body, p, T, o) {
    o = o || {};
    var def = DEFS[o.skill || "throw"], M = def.build(p, body, o.ex), ball = o.ball || makeBall(o.ballOpts);
    var run = new ThrowRun(body, M, ball, { target: T, yaw: body.yaw, jitter: o.jitter || 0, aimJ: o.aimJ || 0, windT: p.windT, measure: o.measure, tol: o.tol || 0.5 });
    if (M.swingT) p.swingT = M.swingT;                              // (as fast as this body can, at most)
    body.yaw += p.aim;                                              // they turn a little off the line
    var guard = 0;
    while (!run.step(1 / 30) && guard++ < 600) { /* (a few seconds of it) */ }
    body.yaw -= p.aim;
    return run.res || { launch: null, note: "?" };
  }
  // learn a throw: tries until it works (or max); with o.ai (async) the AI is asked every ROUND tries
  function learn(body, T, o) {
    o = o || {};
    var rng = o.rng || rngOf(o.seed || 1), def = DEFS.throw, start = o.start || poor(def);
    var L = new Learner(def, start, { target: T, tol: o.tol || 0.5, rng: rng, sigma: o.sigma, measure: o.measure });
    var first = 0, max = o.max || 120, lvl = o.level || 0;
    for (var i = 0; i < max; i++) {
      var p = L.next(), res = attempt(body, p, T, { jitter: gauss(rng) * 0.004 * (1 - 0.7 * lvl), aimJ: gauss(rng) * 0.02 * (1 - 0.7 * lvl), measure: o.measure, tol: o.tol, ex: o.ex });
      var e = L.report(p, res);
      if (e.ok && !first) { first = e.n; if (!o.toLearned) break; }
      if (o.toLearned && L.learned()) break;
    }
    return { first: first, attempts: L.hist.length, learner: L, best: L.best };
  }
  function learnAI(body, T, o) {
    o = o || {};
    var rng = o.rng || rngOf(o.seed || 1), def = DEFS.throw, refs = o.refs || refIndex(), keys = keysOn(body.rig, body.kid), ctx = { refs: refs, keys: keys, kid: body.kid };
    var L = new Learner(def, o.start || poor(def), { target: T, tol: o.tol || 0.5, rng: rng }), log = [], ex = null, first = 0, max = o.max || 60;
    var sys = aiSystem(def, body, refs, keys);
    function use(a) {
      var v = validateAI(a, def, ctx); log.push(v);
      if (!v.ok) return;
      var seed = v.refs.length ? seedThrow(body.kid, refs, v.refs, body).p : {};
      L.propose(Object.assign(seed, v.params)); ex = { extra: v.extra, keys: v.keys };
    }
    function round(k) {
      for (var i = 0; i < ROUND && L.hist.length < max; i++) {
        var p = L.next(), res = attempt(body, p, T, { jitter: gauss(rng) * 0.004, aimJ: gauss(rng) * 0.02, ex: ex });
        var e = L.report(p, res); if (e.ok && !first) first = e.n;
      }
      if (first || L.hist.length >= max) return Promise.resolve();
      if (!aiOk()) return round(k + 1);
      return aiAsk(sys, aiRoundPrompt(def, T, null, L)).then(use, function () {}).then(function () { return round(k + 1); });
    }
    var go = aiOk() ? aiAsk(sys, aiFirstPrompt(def, T)).then(use, function () {}) : Promise.resolve();
    return go.then(function () { return round(0); }).then(function () { return { first: first, attempts: L.hist.length, log: log, learner: L }; });
  }

  /* ================= in the city ================= */
  var sessions = [], balls = [], geo = null, perf = { n: 0, ms: 0, max: 0 }, panel = null, sel = null, lastAuto = 0, lastStat = 0;
  function P() { return LVS.Population && LVS.Population.ready && LVS.Population.ready() ? LVS.Population : null; }
  function groundAt(x, z) { return LVS.Physics ? LVS.Physics.groundY(x, z) : 0; }
  function isKid(R) {
    try { if (LVS.Scenes && LVS.Scenes.isChild) return LVS.Scenes.isChild({ kind: "res", ref: R, id: "res:" + R.id }); } catch (e) { return true; }
    return KIDS.childForSkillsFallback(R);                                  // 🛡 js/00c-children.js
  }
  function restPoseOf(R) { var p = P(); return R.body ? R.body.restPose : p && p.kindRest ? p.kindRest(p.formOf ? p.formOf(R) : R.kind) : {}; }
  function bodyOf(R) {
    if (R._skB && R._skB.rig === R.rig) return R._skB;
    var b = new Body(R.rig, restPoseOf(R), { R: R, kid: isKid(R), old: R.role === "elder", x: R.x, y: R.y || groundAt(R.x, R.z), z: R.z, yaw: R.yaw || 0, groundAt: groundAt });
    R._skB = b;
    if (!refBody) refBody = b;
    return b;
  }
  function freeR(R, mine) {
    if (!R || !R.root || !R.rig || R.rig.isProcedural || !R.rig.bones || R.rig.bones.length < 23 || R.played || R.talk || R.ctl || R.bathing || R.undressed || R.swim || R.ride || R.trip || R.seatH ||
      R.grabbed || R.gone || R.inCar || R.driving || R.state === "ride" || (R.lie && R.state === "stay")) return false;
    if (R.gest && !(mine && R.gest.ext && R.gest.ext.skill === mine)) return false;
    var C = LVS.City; if (C && C.buildingAt && C.buildingAt(R.x, R.z)) return false;   // outdoors only
    return true;
  }
  function viewer() { var p = st.player, x = p.inVehicle ? p.inVehicle.mesh.position.x : p.x, z = p.inVehicle ? p.inVehicle.mesh.position.z : p.z; if (st.focus) { x = st.focus.x; z = st.focus.z; } return { x: x, z: z }; }
  function near(R, d) { var v = viewer(); return Math.hypot(R.x - v.x, R.z - v.z) < d; }

  // ---- the objects: balls and markers (one geometry each, shared; gone with the last ball)
  function geoms() {
    if (geo) return geo;
    geo = { ball: new THREE.SphereGeometry(BALL.r, 16, 12), ring: new THREE.RingGeometry(0.42, 0.55, 28), dot: new THREE.CircleGeometry(0.12, 12),
      mBall: new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.55 }), mRing: new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      mDot: new THREE.MeshBasicMaterial({ color: 0x5ce1ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), mOk: new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }) };
    return geo;
  }
  function newBall() {
    var b = makeBall(), g = geoms();
    b.mesh = new THREE.Mesh(g.ball, g.mBall); b.mesh.castShadow = true; b.mesh.name = "skill-ball";
    st.scene.add(b.mesh); balls.push(b);
    return b;
  }
  function flat(mesh, x, z) { mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, groundAt(x, z) + 0.03, z); st.scene.add(mesh); return mesh; }
  function marker(kind, x, z) { var g = geoms(); return flat(new THREE.Mesh(kind === "ring" ? g.ring : g.dot, kind === "ok" ? g.mOk : kind === "ring" ? g.mRing : g.mDot), x, z); }
  function drop(o) { if (o && o.parent) o.parent.remove(o); }
  function killBall(b) { drop(b.mesh); b.mesh = null; var i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); }
  function tidy() {
    if (balls.length || sessions.length || !geo) return;
    ["ball", "ring", "dot", "mBall", "mRing", "mDot", "mOk"].forEach(function (k) { if (geo[k] && geo[k].dispose) geo[k].dispose(); });
    geo = null;
  }

  // ---- holding a resident (as a 👥 scene does, js/06x-scenes.js): our session moves and poses them
  function Actor(R, S) {
    var A = { R: R, S: S, body: bodyOf(R), mode: "idle", f: {}, tx: 0, tz: 0, speed: 1.3, onArrive: null, yaw: R.yaw || 0 };
    A.clip = { pose: { frames: [A.f, A.f], duration: 1, loop: false } };
    var ctl = A.ctl = {
      skill: S,
      step: function (R, dt) {
        if (A.mode === "walk") {
          var dx = A.tx - R.x, dz = A.tz - R.z, d = Math.hypot(dx, dz);
          if (d < 0.08) { A.mode = "idle"; var cb = A.onArrive; A.onArrive = null; if (cb) cb(); return; }
          var sp = Math.min(d, A.speed * dt * (S.pace || 1)); R.x += dx / d * sp; R.z += dz / d * sp; R.vx = dx / d * A.speed; R.vz = dz / d * A.speed;
          if (LVS.Physics && d > 0.6) { var rs = LVS.Physics.resolveCircle(R.x, R.z, 0.24); R.x = rs.x; R.z = rs.z; }
          R.face = Math.atan2(dx, dz);
          A.yaw = R.face;
        } else { R.vx = R.vz = 0; R.face = A.yaw; R.yaw = A.yaw; }
      },
      frame: function () { return A.mode === "walk" ? { moving: true, speed: A.speed, clip: null } : { clip: A.clip, t: 0, moving: false }; },
      ended: function () { if (!A.released) { A.lost = true; A.released = true; } }
    };
    if (R.gest && LVS.Gestures) { try { LVS.Gestures.end(R); } catch (e) { R.gest = null; } }
    R.gest = { name: "skill", ext: ctl, clip: null, t: 0, dur: 1e9, target: "skill", face: null, keepTalk: !!R.talk };
    if (R.state === "walk") { R.gestResume = true; R.vx = R.vz = 0; }
    return A;
  }
  function release(A) {
    if (A.released) return;
    A.released = true;
    var R = A.R;
    if (R.gest && R.gest.ext === A.ctl && LVS.Gestures) { try { LVS.Gestures.end(R); } catch (e) { R.gest = null; } }
    if (R._skB) R._skB = null;
  }
  function walkTo(A, x, z, speed, cb) { A.mode = "walk"; A.tx = x; A.tz = z; A.speed = speed || (A.body.kid ? 2.2 : 2.6); A.onArrive = cb || null; }
  function setPose(A, f) { for (var k in A.f) delete A.f[k]; if (f) for (var q in f) A.f[q] = f[q]; A.mode = "pose"; }
  function syncBody(A) { var b = A.body, R = A.R; b.x = R.x; b.z = R.z; b.y = R.y !== undefined ? R.y : groundAt(R.x, R.z); b.yaw = A.mode === "walk" ? R.yaw : A.yaw; }
  function bubble(R, t) { if (LVS.Talk && LVS.Talk.show && near(R, 30)) { try { LVS.Talk.show(R, t, 2.4); } catch (e) {} } }
  function openSpot(x, z, yaw, D) {
    var C = LVS.City, PH = LVS.Physics, I = LVS.Islands;
    var ok = function (px, pz) { return !(PH && PH.resolveCircle(px, pz, 0.35).hit) && !(C && C.buildingAt && C.buildingAt(px, pz)) && !(I && I.stand && !I.stand(px, pz)); };
    for (var k = 0; k < 16; k++) {
      var a = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, fine = ok(x, z);
      for (var s = 1; s <= D + 1.5 && fine; s += 0.75) fine = ok(x + Math.sin(a) * s, z + Math.cos(a) * s);
      if (fine) return a;
    }
    return null;
  }

  /* ---- 🎯 practice: one person, a few balls, a target; throw them all, see where they land, fetch them, again */
  function Practice(R, id, T, o) {
    o = o || {};
    var S = { kind: "practice", id: id, T: T, tol: o.tol || Math.max(0.5, T * 0.05), measure: (o.measure || {}).kind || "distance", log: [], round: 0, phase: "start", t: 0, user: !!o.user, refs: [], aiSay: "", aiRej: [] };
    var A = S.A = Actor(R, S), body = A.body, rec = skillRec(id, o.rec);
    var kid = body.kid, refs = refIndex().concat(clipRefs(body, DEFS.throw.words)), start, used = [];
    var known = rec.best && rec.best.ok ? adapt(id, body, T, personal(R.id, id)) : null;
    if (!known && id !== "throw" && mem().skills.throw && mem().skills.throw.best && mem().skills.throw.best.ok) {
      known = adapt("throw", body, T, personal(R.id, "throw")); used = [{ id: "s:throw", name: mem().skills.throw.name, part: "the whole motion" }];
    }
    if (known) { start = known; S.from = id === "throw" ? "the city's skill" : "the throw they know"; }
    else { var sd = seedThrow(kid, refs, null, body); start = sd.p; used = sd.used; S.from = used.length ? "references" : "nothing"; }
    S.refs = used; if (used.length && !rec.refs.length) rec.refs = used.map(function (u) { return { id: u.id, name: u.name, part: u.part }; });
    S.L = new Learner(DEFS.throw, start, { target: T, tol: S.tol, rng: rngOf((Date.now() ^ (R.id * 2654435761)) >>> 0), sigma: known ? 0.04 : 0.15, measure: S.measure });
    S.ctx = { refs: refs.filter(function (r) { return KIDS.refForChild(kid, r); }), keys: keysOn(body.rig, kid), kid: kid, owned: ownedKeys(body.rig) };
    S.ex = rec.best && rec.best.ex || null;
    S.pick = ensurePickup(body);
    var y0 = R.yaw || 0, a = openSpot(R.x, R.z, y0, T + 2);
    if (a === null) { release(A); return null; }
    S.ox = R.x; S.oz = R.z; S.yaw = a; A.yaw = a;
    S.tx = R.x + Math.sin(a) * T; S.tz = R.z + Math.cos(a) * T;
    S.ring = S.measure === "height" ? null : marker("ring", S.tx, S.tz); S.dots = [];
    S.balls = []; for (var i = 0; i < ROUND; i++) S.balls.push(newBall());
    S.bucket = function (b, k) { var o2 = S.pick ? S.pick.off : { x: -0.25, z: 0.35 }, c = Math.cos(S.yaw), sn = Math.sin(S.yaw), lx = o2.x + (k - 2) * 0.03, lz = o2.z + (k % 2) * 0.03;
      b.held = "bucket"; b.rest = false; if (b.mesh) b.mesh.visible = true; b.p.set(S.ox + lx * c + lz * sn, groundAt(S.ox, S.oz) + b.r, S.oz - lx * sn + lz * c); };
    S.balls.forEach(S.bucket);
    S.k = 0;
    sessions.push(S);
    bubble(R, kid ? "Let me try to throw it " + T + " m!" : "Let's see if I can throw it " + T + " m.");
    if (!known && aiOk()) {
      S.phase = "think";
      var sys = aiSystem(DEFS.throw, body, S.ctx.refs, S.ctx.keys);
      S.sys = sys;
      aiAsk(sys, aiFirstPrompt(DEFS.throw, T, S.measure)).then(function (ans) { aiUse(S, ans); }, function (e) { S.aiSay = "(the AI couldn't answer: " + String(e && e.message || e).slice(0, 80) + ")"; }).then(function () { if (S.phase === "think") S.phase = "ready"; });
    } else S.phase = "ready";
    return S;
  }
  function aiUse(S, ans) {
    var v = validateAI(ans, DEFS.throw, S.ctx);
    S.aiSay = v.say; S.aiRej = v.rejected; skillRec(S.id).ai++;
    if (!v.ok) return;
    var seed = v.refs.length ? seedThrow(S.A.body.kid, S.ctx.refs, v.refs, S.A.body) : null;
    if (seed) { S.refs = seed.used; skillRec(S.id).refs = seed.used.map(function (u) { return { id: u.id, name: u.name, part: u.part, ai: true }; }); }
    S.L.propose(Object.assign(seed ? seed.p : {}, v.params));
    S.ex = { extra: v.extra, keys: v.keys };
    saveMem();
  }
  function stepPractice(S, dt) {
    var A = S.A, R = A.R, body = A.body;
    S.t += dt;
    if (S.phase === "think" || A.mode === "walk") { carry(S); return; }
    if (S.phase === "ready") {
      // the next ball from the bucket: crouch for it, then throw
      var b = S.balls.filter(function (q) { return q.held === "bucket"; })[0];
      if (!b) { S.phase = "fetch"; return; }
      S.cur = b; b.held = null; b.rest = true;
      S.pk = pickMotion(body); S.pt = 0; S.phase = "pick";
      return;
    }
    if (S.phase === "pick") {
      S.pt += dt; frameAt(S.pk, S.pt, A.f); A.mode = "pose";
      if (S.pt >= 0.62 && S.cur.held !== R) { S.cur.held = R; }
      if (S.cur.held === R) { syncBody(A); body.pose(A.f, S.pt); S.cur.p.copy(body.hand); }
      if (S.pt >= S.pk.dur) throwNext(S);
      return;
    }
    if (S.phase === "throw") {
      syncBody(A);
      var done = S.run.step(dt); frameAt(S.run.M, Math.min(S.run.t, S.run.M.dur), A.f);
      if (S.run.fell && !S.fellShown && S.run.t > S.run.M.dur) { S.fellShown = true; if (LVS.Gestures && LVS.Gestures._LIB.stagger) S.stag = 0; }
      if (S.stag !== undefined && S.stag !== null) { S.stag += dt; var sg = LVS.Gestures._LIB.stagger, M2 = sampleUniform(sg.frames, sg.dur, sg.frames.length); setPose(A, M2.S[Math.min(M2.S.length - 1, Math.floor(S.stag / sg.dur * M2.S.length))]); if (S.stag > sg.dur) S.stag = null; }
      if (done) afterThrow(S);
      return;
    }
    if (S.phase === "fetch") fetchAll(S);
  }
  function pickMotion(body) {
    var pk = mem().skills.pickup && mem().skills.pickup.best;
    return buildPickup(pk ? pk.p : { bend: 0.9, knee: 0.7, reach: 0.4 }, body);
  }
  function throwNext(S) {
    var A = S.A, R = A.R, body = A.body, ps = personal(R.id, S.id), lvl = level(ps), rng = S.L.rng;
    var p = S.L.next(), M = DEFS.throw.build(p, body, S.ex);
    p.swingT = M.swingT;
    A.yaw = S.yaw + p.aim; syncBody(A);
    S.p = p; S.fellShown = false; S.stag = null;
    S.run = new ThrowRun(body, M, S.cur, { target: S.T, yaw: S.yaw, jitter: gauss(rng) * 0.004 * (1 - 0.7 * lvl), aimJ: gauss(rng) * 0.02 * (1 - 0.7 * lvl), windT: p.windT, measure: S.measure, tol: S.tol });
    S.cur.held = S.run; S.cur.by = body;
    S.phase = "throw"; A.mode = "pose";
  }
  function afterThrow(S) {
    var A = S.A, R = A.R, res = S.run.res, e = S.L.report(S.p, res), ps = personal(R.id, S.id);
    personalLearn(ps, res, S.T, e.ok); savePeople();
    remember(S.id, e, R.first, { arm: A.body.measure().arm, d: S.T, h: r2(A.body.measure().height) }, S.ex);
    S.log.push({ n: e.n, along: res.along, lat: res.lat, err: res.err, ok: e.ok, note: e.note, v: res.launch ? res.launch.speed : 0, ang: res.launch ? deg(res.launch.angle) : 0, p: e.p });
    if (res.landed) S.dots.push(marker(e.ok ? "ok" : "dot", res.landed.x, res.landed.z));
    bubble(R, (e.ok ? "✓ " : "") + e.note);
    setPose(A, {});
    S.k++;
    if (S.L.learned() || S.L.hist.length >= (S.user ? 60 : 30)) { S.finished = true; finishPractice(S); return; }
    var left = S.balls.filter(function (q) { return q.held === "bucket"; }).length;
    if (!left) {
      S.round++;
      if (aiOk() && !S.L.learned()) {
        S.phase = "think";
        aiAsk(S.sys || aiSystem(DEFS.throw, A.body, S.ctx.refs, S.ctx.keys), aiRoundPrompt(DEFS.throw, S.T, S.measure, S.L)).then(function (ans) { aiUse(S, ans); }, function () {}).then(function () { if (S.phase === "think") S.phase = "fetch"; });
      } else S.phase = "fetch";
    } else S.phase = "ready";
  }
  // walk to each ball that's lying about, pick it up, and back to the spot
  function fetchAll(S) {
    var A = S.A, R = A.R;
    if (S.cur && S.cur.held === R) { S.cur.held = "carried"; S.cur.mesh.visible = false; }
    var lying = S.balls.filter(function (b) { return !b.held || (b.held !== "bucket" && b.held !== "carried" && b.rest); }).filter(function (b) { return b.rest || b.t > 6; });
    var moving = S.balls.filter(function (b) { return !b.held && !b.rest && b.t <= 6; });
    if (moving.length) return;                                      // (let them roll to a stop)
    if (lying.length) {
      lying.sort(function (a, b) { return Math.hypot(a.p.x - R.x, a.p.z - R.z) - Math.hypot(b.p.x - R.x, b.p.z - R.z); });
      var b = lying[0], d = Math.hypot(b.p.x - R.x, b.p.z - R.z);
      if (d > 40) { b.held = "carried"; b.mesh.visible = false; return; }  // (gone too far: it's lost)
      var a = Math.atan2(b.p.x - R.x, b.p.z - R.z), stand = 0.45;
      S.phase = "walking";
      walkTo(A, b.p.x - Math.sin(a) * stand, b.p.z - Math.cos(a) * stand, null, function () { A.yaw = a; S.cur = b; b.held = "carried"; b.mesh.visible = false; S.phase = "fetch"; });
      return;
    }
    // all collected: back to the spot, the balls into the bucket
    S.phase = "walking";
    walkTo(A, S.ox, S.oz, null, function () {
      A.yaw = S.yaw;
      S.balls.forEach(S.bucket);
      S.dots.forEach(drop); S.dots = [];
      S.phase = "ready";
    });
  }
  function carry(S) { var A = S.A; if (S.cur && S.cur.held === A.R) { syncBody(A); A.body.read(); S.cur.p.copy(A.body.hand); } }
  function finishPractice(S) {
    var s = skillRec(S.id), R = S.A.R;
    if (S.L.learned()) {
      s.learned = true; saveMem();
      bubble(R, S.A.body.kid ? "I can do it! 🎉" : "Got it — I know how to throw now.");
      if (LVS.Brain && LVS.Brain.note) { try { LVS.Brain.note("skill", R.name + " learned to " + (s.name || "throw a ball") + " (" + S.T + " m) by practising", R.x, R.z, { r: 20, by: R }); } catch (e) {} }
      if (S.user) toast("🎯 " + R.first + " learned to " + s.name + " — everyone in the city can do it now");
    }
    end(S);
  }

  /* ---- 🤾🙌 catch: two people throw a ball to each other */
  function Catch(R1, R2, o) {
    o = o || {};
    var S = { kind: "catch", id: "throw", log: [], phase: "place", t: 0, user: !!o.user, n: 0, max: o.max || 14, caught: 0, dropped: 0 };
    var A = Actor(R1, S), B = Actor(R2, S), kid = A.body.kid || B.body.kid;
    S.A = A; S.B = B;
    var D = o.D || (kid ? 4.5 + Math.random() * 1.5 : 6 + Math.random() * 3), a = openSpot(R1.x, R1.z, Math.atan2(R2.x - R1.x, R2.z - R1.z), D + 1);
    if (a === null) { release(A); release(B); return null; }
    S.D = D; S.ax = R1.x; S.az = R1.z; S.bx = R1.x + Math.sin(a) * D; S.bz = R1.z + Math.cos(a) * D; S.a = a;
    S.ball = newBall(); S.ball.held = R1; S.thrower = A; S.catcher = B;
    sessions.push(S);
    walkTo(B, S.bx, S.bz, null, function () { B.yaw = a + Math.PI; S.ready2 = true; });
    A.yaw = a; A.mode = "pose"; setPose(A, { uArmRX: -0.5, fArmRX: -1.4 }); S.ready1 = true;
    bubble(R1, kid ? "Catch!" : "Ready? Catch!");
    return S;
  }
  function stepCatch(S, dt) {
    var A = S.thrower, B = S.catcher, ball = S.ball;
    S.t += dt;
    if (S.phase === "place") {
      if (ball.held === A.R) { syncBody(A); A.body.read(); ball.p.copy(A.body.hand); }
      if (S.ready1 && S.ready2) { S.phase = "throw"; startThrow(S); }
      return;
    }
    if (S.phase === "throw") {
      syncBody(A); syncBody(B);
      var td = S.run.step(dt); frameAt(S.run.M, Math.min(S.run.t, S.run.M.dur), A.f);
      if (S.run.released && !S.crun) startCatchRun(S);
      if (S.crun) {
        var cd = S.crun.step(dt);
        for (var k in S.crun.f) B.f[k] = S.crun.f[k]; B.mode = "pose"; B.yaw = B.body.yaw;
        if (cd && (td || S.run.t >= S.run.M.dur)) afterCatch(S);
      } else if (td) afterCatch(S);
      return;
    }
    if (S.phase === "fetch") {
      if (ball.held === B.R) { syncBody(B); B.body.read(); ball.p.copy(B.body.hand); }
    }
  }
  function startThrow(S) {
    var A = S.thrower, B = S.catcher, ps = personal(A.R.id, "throw"), body = A.body, rng = Math.random;
    var d = Math.hypot(B.R.x - A.R.x, B.R.z - A.R.z), aim = Math.atan2(B.R.x - A.R.x, B.R.z - A.R.z), T = d + 0.9;   // (it should come down just past their hands)
    var p = adapt("throw", body, T, ps) || seedThrow(body.kid, null, null, body).p, M = DEFS.throw.build(p, body, mem().skills.throw && mem().skills.throw.best && mem().skills.throw.best.ex);
    var lvl = level(ps);
    A.yaw = aim + p.aim; syncBody(A);
    S.T = T; S.p = p; S.crun = null;
    S.run = new ThrowRun(body, M, S.ball, { target: T, yaw: aim, jitter: gauss(rng) * 0.006 * (1 - 0.7 * lvl), aimJ: gauss(rng) * 0.03 * (1 - 0.7 * lvl), windT: p.windT, tol: 0.8 });
    S.ball.held = S.run; S.ball.by = body; A.mode = "pose";
  }
  function startCatchRun(S) {
    var B = S.catcher, ps = personal(B.R.id, "catch"), lvl = level(ps), c = skillRec("catch"), lead = c.best ? c.best.p.lead : 0.04;
    syncBody(B);
    S.crun = new CatchRun(B.body, S.ball, { lead: lead + (Math.random() - 0.5) * 0.04 * (1 - lvl), noise: 0.22 * (1 - 0.8 * lvl), rng: Math.random, speed: B.body.kid ? 2.8 : 3.4,
      move: function (x, z) { B.R.x = x; B.R.z = z; } });
  }
  function afterCatch(S) {
    var A = S.thrower, B = S.catcher, ok = !!(S.crun && S.crun.res && S.crun.res.caught), cr = S.crun ? S.crun.res : { why: "never came" };
    S.n++; if (ok) S.caught++; else S.dropped++;
    // the thrower's own lesson: where it would have come down
    var res = S.run.res || {};
    if (ok && S.run.launch) { var P0 = predictLand(S); if (P0) { res.along = r2(P0.along); res.lat = r2(P0.lat); res.landed = res.landed || { x: P0.x, z: P0.z }; } }
    if (res.launch) { var ps = personal(A.R.id, "throw"); personalLearn(ps, res, S.T, ok); }
    // the catcher's: earlier or later next time
    var pc = personal(B.R.id, "catch"); pc.n++; if (ok) pc.ok++;
    var c = skillRec("catch"), lead = c.best ? c.best.p.lead : 0.04;
    if (!ok && /early/.test(cr.why)) lead = Math.max(0, lead - 0.012); else if (!ok && /late/.test(cr.why)) lead = Math.min(0.25, lead + 0.012);
    c.n++; if (ok) c.ok++; c.best = { p: { lead: r2(lead * 1000) / 1000 }, ok: true, f: 0 };
    if (ok && c.by.indexOf(B.R.first) < 0) c.by.push(B.R.first);
    c.hist.push([r1(S.T), res.along || 0, res.lat || 0, ok ? "✓" : "", ok ? "caught" : "dropped: " + cr.why, B.R.first]); if (c.hist.length > 40) c.hist.shift();
    saveMem(); savePeople();
    S.log.push({ n: S.n, by: A.R.first, to: B.R.first, ok: ok, note: ok ? "caught" : "dropped — " + cr.why, d: r1(S.T - 0.9), v: res.launch ? res.launch.speed : 0 });
    bubble(B.R, ok ? (B.body.kid ? "Got it!" : "Caught it!") : (B.body.kid ? "Oops!" : "Missed it…"));
    if (S.n >= S.max) { end(S); return; }
    // the catcher has it (or goes to get it) and throws back
    var spot = function (X) { return X === S.A ? { x: S.ax, z: S.az } : { x: S.bx, z: S.bz }; };
    var swap = function () {
      S.thrower = B; S.catcher = A; S.phase = "place"; S.ready1 = true; S.ready2 = false; S.ball.held = B.R;
      var sa = spot(A);
      walkTo(A, sa.x, sa.z, null, function () { A.yaw = Math.atan2(B.R.x - A.R.x, B.R.z - A.R.z); setPose(A, {}); S.ready2 = true; });
      B.yaw = Math.atan2(sa.x - B.R.x, sa.z - B.R.z); setPose(B, { uArmRX: -0.5, fArmRX: -1.4 });
    };
    setPose(A, {});
    if (ok) { swap(); return; }
    S.phase = "fetch"; setPose(B, {});
    var wait = function () {
      if (S.done) return;
      if (!S.ball.rest && S.ball.t < 6) { setTimeout(wait, 300); return; }
      var bl = S.ball, a = Math.atan2(bl.p.x - B.R.x, bl.p.z - B.R.z), sb = spot(B);
      if (Math.hypot(bl.p.x - B.R.x, bl.p.z - B.R.z) > 40) { end(S); return; }
      walkTo(B, bl.p.x - Math.sin(a) * 0.45, bl.p.z - Math.cos(a) * 0.45, null, function () {
        B.yaw = a; S.ball.held = B.R;
        walkTo(B, sb.x, sb.z, null, swap);
      });
    };
    wait();
  }
  function predictLand(S) {
    var r = S.run, L = r.launch; if (!L) return null;
    var b = makeBall(); b.p.copy(r._pl || S.ball.p);
    var tmp = { p: { x: 0, y: 0, z: 0 } };
    // from the release (kept on the run) on, with nobody in the way
    if (!r._rel) return null;
    b.p.copy(r._rel.p); b.v.copy(r._rel.v);
    var P0 = predict(b, groundAt), e = P0[P0.length - 1]; if (!e) return null;
    var dx = e.x - r.ox, dz = e.z - r.oz; tmp.along = dx * r.dir.x + dz * r.dir.z; tmp.lat = dx * r.dir.z - dz * r.dir.x; tmp.x = e.x; tmp.z = e.z;
    return tmp;
  }

  function end(S) {
    if (S.done) return;
    S.done = true;
    [S.A, S.B].forEach(function (A) { if (A) release(A); });
    (S.balls || (S.ball ? [S.ball] : [])).forEach(killBall);
    drop(S.ring); (S.dots || []).forEach(drop);
    var i = sessions.indexOf(S); if (i >= 0) sessions.splice(i, 1);
    S.A = S.B = S.thrower = S.catcher = null;
    tidy(); render();
  }
  function lostAny(S) {
    var list = [S.A, S.B].filter(Boolean);
    return list.some(function (A) { var R = A.R; return A.lost || !R.root || R.gone || R.played || !(R.gest && R.gest.ext === A.ctl) || !P() || P().all().indexOf(R) < 0; });
  }

  /* ---- 🤖 on their own: catch in the park, or practice when nobody knows how */
  function auto() {
    var Pp = P(); if (!Pp || sessions.filter(function (s) { return !s.user; }).length + (LVS.SkillKit ? LVS.SkillKit.autoCount() : 0) >= 2) return;
    var h = Pp.hourNow ? Pp.hourNow() : 12;
    var cand = Pp.residents().filter(function (R) { return (R.act === "play" || R.act === "park") && R.state === "stay" && freeR(R) && near(R, 32); });
    if (!cand.length) return;
    var R = cand[Math.floor(Math.random() * cand.length)], s = mem().skills.throw;
    if (Pp.wanted && Pp.wanted(R, h) !== R.act) return;
    var mate = cand.filter(function (Q) { return Q !== R && Math.hypot(Q.x - R.x, Q.z - R.z) < 14 && isKid(Q) === isKid(R); })[0];
    if (s && s.learned && mate) Catch(R, mate, {});
    else if (!s || !s.learned) Practice(R, "throw", isKid(R) ? 5 : 8, {});
  }
  // everyone else: a little better with every afternoon of play (no balls, no poses)
  function statUpdate() {
    var Pp = P(), s = mem().skills.throw; if (!Pp || !s || !s.learned) return;
    Pp.residents().forEach(function (R) {
      if (R.act !== "play" || near(R, 40) || Math.random() > 0.3) return;
      var ps = personal(R.id, "throw"); ps.n++; if (Math.random() < 0.5 + 0.4 * level(ps)) ps.ok++;
    });
    savePeople();
  }

  function update(dt) {
    if (st && LVS.SkillKit) { try { LVS.SkillKit.update(dt); } catch (e) { if (window.console) console.warn("SkillKit:", e && e.message); } }
    if (!st || !sessions.length && !balls.length) {
      if (st && st.appMode === "game" && now() - lastAuto > 2.5) { lastAuto = now(); try { auto(); } catch (e) { if (window.console) console.warn("Skills:", e.message); } }
      return;
    }
    var t0 = performance.now();
    dt = Math.min(0.05, dt);
    for (var i = sessions.length - 1; i >= 0; i--) {
      var S = sessions[i];
      try {
        if (lostAny(S) || (!S.user && S.A && !near(S.A.R, 60))) { end(S); continue; }
        if (!S.user && S.kind === "practice" && P() && P().wanted && P().wanted(S.A.R, P().hourNow()) !== S.A.R.act && S.phase !== "throw") { end(S); continue; }
        var sdt = dt * (S.pace || 1);                               // (🐢 slow motion at 0.25: to watch the arm and fingers)
        if (S.kind === "practice") stepPractice(S, sdt); else stepCatch(S, sdt);
      } catch (e) { if (window.console) console.warn("Skills:", e && e.message); end(S); }
    }
    // the balls nobody is holding: rolling, off walls; on screen
    for (var j = 0; j < balls.length; j++) {
      var b = balls[j];
      var inRun = b.held && b.held.step;                           // (a throw moves its own ball)
      if (!b.held && !b.owner) { var n = Math.ceil(dt / H); for (var q = 0; q < n; q++) stepBall(b, dt / n, groundAt); }
      if (!b.held || inRun) wallBall(b);
      if (b.mesh) b.mesh.position.copy(b.p);
    }
    if (now() - lastAuto > 2.5) { lastAuto = now(); try { auto(); } catch (e) {} }
    if (now() - lastStat > 30) { lastStat = now(); statUpdate(); }
    var ms = performance.now() - t0; perf.n++; perf.ms += ms; perf.max = Math.max(perf.max, ms);
    if (panel && panel.style.display !== "none" && (perf.n % 15 === 0)) render();
  }

  /* ---------------- 🎯 the panel ---------------- */
  var BTN = "background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:4px 9px;font:600 12px system-ui;cursor:pointer;";
  function showPanel(R) {
    if (!panel) {
      panel = document.createElement("div"); panel.id = "skills-panel";
      panel.style.cssText = "position:fixed;left:12px;top:70px;z-index:2004;width:min(380px,92vw);max-height:78vh;overflow-y:auto;padding:10px 12px;border-radius:16px;" +
        "background:rgba(18,16,28,0.96);border:1px solid rgba(255,255,255,0.18);box-shadow:0 8px 24px rgba(0,0,0,0.45);color:#fff;font:13px system-ui;";
      panel.addEventListener("click", onPanel);
      document.body.appendChild(panel);
    }
    if (R) sel = R;
    panel.style.display = "block"; render(true);
  }
  function hist(id) { return (mem().skills[id] || {}).hist || []; }
  function render(force) {
    if (!panel || panel.style.display === "none") return;
    if (!force && panel.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    var h = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">🎯 Skills</b><button type="button" data-sk="close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>' +
      '<div style="opacity:.65;font-size:11px;margin:2px 0 6px">People learn by trying with their own bodies: every joint, the fingers, the effort in their face. What one learns, the whole city knows.</div>';
    var R = sel && P() && P().all().indexOf(sel) >= 0 ? sel : null, S = R ? sessions.filter(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); })[0] : null;
    if (R) {
      var d = Math.round(Math.hypot(R.x - st.player.x, R.z - st.player.z));
      h += '<div style="padding:6px 8px;border-radius:10px;background:rgba(92,225,255,.08);margin-bottom:6px"><b>' + esc(R.first) + '</b> <span style="opacity:.65;font-size:11px">' + (isKid(R) ? "child" : R.role) + ' · ' + d + ' m away</span>';
      if (!S) {
        var opts = Object.keys(mem().skills).filter(function (k) { return k !== "throw" && k !== "catch" && k !== "pickup" && mem().skills[k].base === "throw"; });
        h += '<div style="margin-top:5px">🎯 Learn: <select id="sk-what" style="font:12px system-ui;border-radius:6px"><option value="throw">throw a ball</option>' + opts.map(function (k) { return '<option value="' + esc(k) + '">' + esc(mem().skills[k].name) + '</option>'; }).join("") +
          '</select> to <input id="sk-dist" type="number" min="1" max="25" step="0.5" value="' + (isKid(R) ? 5 : 8) + '" style="width:52px;font:12px system-ui;border-radius:6px"> m ' +
          '<button type="button" data-sk="go" style="' + BTN + 'background:linear-gradient(90deg,#ff3e8a,#ff8a3d);border:none">▶ Practise</button></div>' +
          '<div style="margin-top:5px"><button type="button" data-sk="catch" style="' + BTN + '">🤾🙌 Play catch with someone near</button></div>' +
          (d > 35 ? '<div style="font-size:11px;color:#ffd27a;margin-top:4px">Go near ' + esc(R.first) + ' (👥 Cast → 🚶 Approach or 👁 Watch) to see it.</div>' : '');
        if (LVS.SkillKit) h += LVS.SkillKit.residentPanel(R, BTN);
      } else h += ' <button type="button" data-sk="stop" style="' + BTN + 'float:right">⏹ Stop</button><button type="button" data-sk="slow" style="' + BTN + 'float:right;margin-right:4px">' + (S.pace && S.pace < 1 ? "▶ Normal" : "🐢 Slow") + '</button>' + sessionHtml(S);
      h += '</div>';
    } else h += '<div style="opacity:.7;font-size:11px;margin-bottom:6px">Pick someone in 👥 Cast → 🎯 Learn a skill.</div>';
    sessions.filter(function (s) { return s !== S; }).forEach(function (s) { h += '<div style="border-top:1px solid rgba(255,255,255,.1);padding:4px 0;font-size:12px">' + sessionHtml(s) + '</div>'; });
    // what the city knows
    var sk = mem().skills, ids = Object.keys(sk);
    h += '<div style="font-weight:700;margin:8px 0 2px">🧠 What the city knows</div>';
    if (!ids.length) h += '<div style="opacity:.6;font-size:11px">Nothing yet: children in the park start practising throwing in the afternoon, or ask someone here.</div>';
    var KIT = LVS.SkillKit;
    if (KIT) h += KIT.sessionsPanel();
    ids.forEach(function (id) {
      if (KIT && KIT.owns(sk[id])) { h += KIT.libLine(id, sk[id], BTN); return; }
      var s = sk[id], def = DEFS[s.base || id] || DEFS.throw, rate = s.n ? Math.round(100 * s.ok / s.n) : 0;
      h += '<div style="border-top:1px solid rgba(255,255,255,.08);padding:5px 0"><b>' + (def.icon || "🎯") + ' ' + esc(s.name) + '</b>' + (s.learned || (id === "catch" && s.ok) ? ' <span style="color:#6dff8a">✓ learned</span>' : s.n ? ' <span style="color:#ffd27a">practising</span>' : '') +
        (s.measure ? ' <span style="opacity:.6;font-size:11px">(' + esc(s.measure.kind) + ' ' + esc(s.measure.target) + ' m ±' + esc(s.measure.tol) + ')</span>' : '') +
        '<div style="font-size:11px;opacity:.8">' + s.n + ' tries · ' + rate + '% ' + (id === "catch" ? "caught" : "on target") + (s.falls ? ' · ' + s.falls + ' falls' : '') + (s.slips ? ' · ' + s.slips + ' slips' : '') +
        (s.by.length ? ' · learned by ' + esc(s.by.slice(0, 6).join(", ")) : '') + (s.ai ? ' · 🤖 ' + s.ai + ' AI rounds' : '') + '</div>' +
        (s.refs && s.refs.length ? '<div style="font-size:11px;opacity:.7">📚 from: ' + s.refs.map(function (u) { return esc(u.name) + ' (' + esc(u.part) + ')'; }).join(", ") + '</div>' : '') +
        (s.best && s.best.p && id === "throw" ? '<div style="font-size:10px;opacity:.55">best: arm ' + s.best.p.armBack + '→' + s.best.p.armRel + ' rad in ' + s.best.p.swingT + ' s, let go at ' + Math.round(s.best.p.relAt * 100) + '%, grip ' + s.best.p.grip + ', stance ' + s.best.p.stance + '</div>' : '') +
        '<div style="margin-top:3px"><button type="button" data-sk="reset" data-id="' + esc(id) + '" style="' + BTN + 'padding:1px 7px">↺ Reset</button> <button type="button" data-sk="del" data-id="' + esc(id) + '" style="' + BTN + 'padding:1px 7px">🗑 Delete</button></div></div>';
    });
    if (KIT) h += KIT.morePanel(BTN);
    h += '<div style="font-weight:700;margin:8px 0 2px">✨ A new skill from your words</div><input id="sk-words" placeholder="e.g. throw the ball as high as 6 m" style="width:68%;font:12px system-ui;border-radius:6px"> <button type="button" data-sk="words" style="' + BTN + '">Make</button>' +
      '<div style="opacity:.6;font-size:11px;margin-top:6px">🤖 AI coach: ' + (aiOn() ? "on (your key) · " + aiUsed() + "/" + AI_CAP + " requests this hour, one per round of " + ROUND + " tries" : "off — they learn on their own; add a key in 🤖 AI brains to let the AI coach them") + '</div>' +
      '<div style="opacity:.45;font-size:10px;margin-top:2px">⏱ ' + (perf.n ? r2(perf.ms / perf.n) + " ms a frame (max " + r1(perf.max) + ")" : "") + '</div>';
    if (h !== panel._h) { var sc = panel.scrollTop; panel.innerHTML = h; panel.scrollTop = sc; panel._h = h; }
  }
  function sessionHtml(S) {
    var h = "";
    if (S.kind === "practice") {
      var L = S.L;
      h += '<div style="font-size:12px;margin-top:4px">' + esc(S.A ? S.A.R.first : "") + ' practising: throw ' + S.T + ' m (±' + r1(S.tol) + ') · started from ' + esc(S.from) + ' · ' + L.hist.length + ' tries, ' + L.okN + ' on target' +
        (S.phase === "think" ? ' · 🤖 asking the coach…' : '') + '</div>';
      if (S.refs && S.refs.length) h += '<div style="font-size:11px;opacity:.7">📚 ' + S.refs.map(function (u) { return esc(u.name) + ' → ' + esc(u.part); }).join(", ") + '</div>';
      if (S.aiSay) h += '<div style="font-size:11px;color:#c9a7ff">🤖 "' + esc(S.aiSay) + '"' + (S.aiRej.length ? ' <span style="opacity:.6">(left out: ' + esc(S.aiRej.slice(0, 3).join("; ")) + ')</span>' : '') + '</div>';
      h += '<table style="width:100%;font-size:11px;border-collapse:collapse;margin-top:3px"><tr style="opacity:.6"><td>#</td><td>landed</td><td>speed</td><td>what happened</td></tr>' +
        S.log.slice(-10).reverse().map(function (e) { return '<tr style="color:' + (e.ok ? "#6dff8a" : "#fff") + '"><td>' + e.n + '</td><td>' + r1(e.along) + ' m</td><td>' + r1(e.v) + ' m/s ' + e.ang + '°</td><td>' + esc(e.note) + '</td></tr>'; }).join("") + '</table>';
    } else {
      h += '<div style="font-size:12px;margin-top:4px">🤾🙌 ' + esc(S.A ? S.A.R.first : "") + ' and ' + esc(S.B ? S.B.R.first : "") + ' playing catch (' + r1(S.D) + ' m): ' + S.caught + ' caught, ' + S.dropped + ' dropped</div>' +
        S.log.slice(-6).reverse().map(function (e) { return '<div style="font-size:11px;color:' + (e.ok ? "#6dff8a" : "#ffb0b0") + '">' + esc(e.by) + ' → ' + esc(e.to) + ' (' + e.d + ' m, ' + r1(e.v) + ' m/s): ' + esc(e.note) + '</div>'; }).join("");
    }
    return h;
  }
  function onPanel(e) {
    var b = e.target.closest("[data-sk]"); if (!b) return;
    var c = b.dataset.sk;
    if (LVS.SkillKit && LVS.SkillKit.onPanel(c, b, sel, panel)) { render(true); return; }
    if (c === "close") { panel.style.display = "none"; return; }
    if (c === "del") { var id = b.dataset.id; if (confirm("Forget the skill \"" + ((mem().skills[id] || {}).name || id) + "\" for everyone?")) forget(id); render(true); return; }
    if (c === "reset") { if (confirm("Start this skill again from nothing?")) resetSkill(b.dataset.id); render(true); return; }
    if (c === "words") {
      var w = panel.querySelector("#sk-words"); if (!w || !w.value.trim()) return;
      measureFromWords(w.value).then(function (m) { var id = "w_" + String(m.name).toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 20); skillRec(id, m); saveMem(); toast("🎯 New skill: " + m.name + " (" + m.measure.kind + " " + m.measure.target + " m)"); render(true); });
      return;
    }
    var R = sel;
    if (!R) return;
    if (c === "stop") { sessions.filter(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }).forEach(end); render(true); return; }
    if (c === "slow") { sessions.filter(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }).forEach(function (s) { s.pace = s.pace && s.pace < 1 ? 1 : 0.25; }); render(true); return; }
    if (c === "go") {
      var what = (panel.querySelector("#sk-what") || {}).value || "throw", T = clamp(num((panel.querySelector("#sk-dist") || {}).value, 8), 1, 25);
      var rec = mem().skills[what], ms = rec && rec.measure;
      if (!startPractice(R, what, ms && ms.kind !== "distance" ? ms.target : T, { user: true, measure: ms, rec: rec })) toast("🎯 " + R.first + " can't practise now (busy, indoors, or no open space)");
      render(true); return;
    }
    if (c === "catch") { if (!startCatch(R, null, { user: true })) toast("🎯 Nobody free near " + R.first + " to play catch with (or they're busy)"); render(true); }
  }
  function startPractice(R, id, T, o) {
    if (!st || !freeR(R)) return null;
    sessions.filter(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }).forEach(end);
    return Practice(R, id || "throw", T || 8, o || { user: true });
  }
  function startCatch(R, mate, o) {
    if (!st || !freeR(R) || !P()) return null;
    if (!mate) mate = P().residents().filter(function (Q) { return Q !== R && freeR(Q) && Math.hypot(Q.x - R.x, Q.z - R.z) < 16; }).sort(function (a, b) { return Math.hypot(a.x - R.x, a.z - R.z) - Math.hypot(b.x - R.x, b.z - R.z); })[0];
    if (!mate) return null;
    if (!(mem().skills.throw && mem().skills.throw.best)) { var p = Practice(R, "throw", 6, o); return p; }   // nobody knows how yet: they learn first
    return Catch(R, mate, o);
  }
  // 👥 Cast hooks (js/06c-cast.js): a button on a resident, one above the residents
  function residentHtml(R, B) { return '<button type="button" data-c="sk-open" data-r="' + R.id + '" style="' + (B || BTN) + 'margin-top:5px;width:100%">🎯 Learn a skill' + (sessions.some(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }) ? " • practising" : "") + '</button>'; }
  function settingsHtml(B) { var n = Object.keys(mem().skills).length; return '<button type="button" data-c="sk-open" style="' + (B || BTN) + 'width:100%;margin:0 0 6px;padding:7px">🎯 Skills the city knows' + (n ? " • " + n : "") + '</button>'; }
  function onCastClick(c, R) { if (c === "sk-open") { showPanel(R || null); return true; } return false; }

  // the crouch, learned once per body: by trying, from the references
  function ensurePickup(body) {
    var s = skillRec("pickup"), key = body.rig.uuid || "rig";
    s.bodies = s.bodies || {};
    if (s.bodies[key]) return s.bodies[key] === 1 ? null : s.bodies[key];
    var sd = seedPickup(body.kid), r = learnPickup(body, sd && sd.p);
    s.n += r.tries.length; if (r.reached) s.ok++;
    if (r.best && (r.reached || !s.best)) { s.best = { p: r.best.p, ok: r.reached, f: r.best.effort, gap: r.reached ? 0 : r2(r.best.reach - BALL.r) }; s.learned = s.learned || r.reached; if (sd && !s.refs.length) s.refs = sd.used; }
    s.bodies = {}; s.bodies[key] = r.best || 1;                     // (only the last body's note: small)
    saveMem();
    return r.best;
  }

  function init(state) {
    if (st) return; st = state;
    mem(); people();
  }
  return {
    init: init, update: update, start: startPractice, play: startCatch, stop: function (R) { sessions.filter(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }).forEach(end); },
    open: showPanel, residentHtml: residentHtml, settingsHtml: settingsHtml, onClick: onCastClick, sessions: function () { return sessions; }, memory: mem, forget: forget, reset: resetSkill,
    references: refIndex, keyOk: keyOk, keyWhy: keyWhy, keysOn: keysOn, ownedKeys: ownedKeys, effortKeys: effortKeys, ensurePickup: ensurePickup, perf: function () { return { frames: perf.n, avgMs: perf.n ? perf.ms / perf.n : 0, maxMs: perf.max }; },
    DEFS: DEFS, MEASURES: MEASURES, CH: CH,
    // the parts, for tests and other modules
    _: { Body: Body, makeBall: makeBall, stepBall: stepBall, predict: predict, ThrowRun: ThrowRun, CatchRun: CatchRun, buildThrow: buildThrow, buildPickup: buildPickup, learnPickup: learnPickup,
      frameAt: frameAt, Motion: Motion, gripNeed: gripNeed, gripHold: gripHold, balanceOut: balanceOut, outside: outside, hull: hull, Learner: Learner, attempt: attempt, learn: learn, learnAI: learnAI,
      validateAI: validateAI, validMeasure: validMeasure, measureFromWords: measureFromWords, aiSystem: aiSystem, aiFirstPrompt: aiFirstPrompt, aiRoundPrompt: aiRoundPrompt,
      refIndex: refIndex, refsFor: refsFor, seedThrow: seedThrow, seedPickup: seedPickup, armSwing: armSwing, describe: describe, channelsFromRig: channelsFromRig, clipRefs: clipRefs,
      remember: remember, adapt: adapt, personal: personal, personalLearn: personalLearn, skillRec: skillRec, mem: mem, saveMem: saveMem,
      reload: function () { _mem = null; _ppl = null; refCache = null; }, poor: function () { return poor(DEFS.throw); }, rngOf: rngOf, catchFrame: catchFrame, setRefBody: function (b) { refBody = b; refCache = null; },
      BALL: BALL, AI_CAP: AI_CAP, enc: enc, dec: dec, clean: clean, poorOf: poor, Actor: Actor, release: release, walkTo: walkTo, setPose: setPose, syncBody: syncBody, bubble: bubble,
      openSpot: openSpot, near: near, freeR: freeR, isKid: isKid, bodyOf: bodyOf, P: P, groundAt: groundAt, aiAsk: aiAsk, aiOk: aiOk, aiOn: aiOn, aiUsed: aiUsed, aiTimes: aiTimes, savePeople: savePeople,
      level: level, refOf: refOf, sampleUniform: sampleUniform, maxOf: maxOf, mirror: mirror, rest: rest, NEVER_RX: NEVER_RX, ADULT_RX: ADULT_RX, keysOn: keysOn, keyWhy: keyWhy,
      wallBall: wallBall, gauss: gauss, showPanel: showPanel, render: render, viewer: viewer, people: people, refBody: function () { return refBody; },
      state: function () { return st; }, aiSystemOf: aiSystem, bodyText: bodyText, ROUND: ROUND }
  };
})();
