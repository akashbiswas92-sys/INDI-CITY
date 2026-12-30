/* =====================================================================
   MODULE 10b: 🎞 KEYFRAME STUDIO — animations made by hand
   (🎛 Studios → 🎞 Keyframe Studio)
   ---------------------------------------------------------------------
   Pose the character you play with sliders (hips, body, head, each arm
   and leg, wrists, fingers, ankles), set a ◆ key at a time on the
   timeline, move on, pose again, set another key… ▶ plays it, smoothly
   in between. 🫳 Stretch makes a limb elastic (an arm that shoots out to
   three times its length and springs back), the body taller, the head
   bigger (js/08-animator.js applyStretch).
   💾 Save as action: it joins 🤝 Your actions (js/06n-actionstudio.js),
   so it can go on A / B / X / Y, get events (pin, grab, hit…), and be
   played from 🎬 Actions. Saved key animations can be opened again and
   changed (lvs-keyanims).
   🔑 On a body with its own shape keys (Naina, Zara: js/06t-women.js) all of
   them are sliders as well: moods, brows, eyes, mouth, speech shapes, breath.

   👥 Scene: more people in the same action (js/06x-scenes.js). Add people
   standing near you (from a list, or 👆 tap one) as 🎯 Receiver(s) or
   👀 Onlookers. Each has their own track on the one timeline: "Posing"
   picks whose keys the sliders set (their own body's shape keys too), and
   📍 Place sets where they stand round you (distance, side, turn; keyed
   with the pose), so it plays anywhere, round whoever does it. 📍 Markers
   name moments ("impact" at 0.6 s): events (💥 hit, ✊ grab, 👐 let go,
   🎭 reaction) sit on a marker and are for a role; onlookers can get a
   ready reaction there, and everyone nearby can react too.
   🛡 A child is never a Receiver and never gets keys of their own: only a
   harmless reaction (look, hands to face, step back, flinch, run away),
   and never any part in a romantic scene.
   Where (🎬 Studio at first): 🏙 City — pose them where you are, in the live city; ＋ Add people
   lists the people near you and every 3D character of the 👥 Cast (the ones
   you loaded, Naina, Zara …), wherever they are: picking one who isn't here
   brings them in beside you. 🎬 Studio — the same, on a studio backdrop (as
   in 🪞 Look / 👗 Fashion): the city is hidden and waits, the camera turns
   round the stage (drag) and zooms (pinch / wheel); anyone of the cast can
   be picked. The scene is saved the same way (places round the Doer), so it
   plays in the city later with whoever is there (the saved people first).
   Saved as before, with a "scene" added (old key animations open as they were).
   🧍 Body turn & move: the whole body turned on all three axes (turn round,
   tip forward / back for flips and handstands, roll for cartwheels: each
   -180°…+180°, about the hips) and moved right / up / forward; the forearms,
   thighs and shins turn about themselves, ✋ Hands has the thumbs (bend, out /
   in) with the fingers. ± nudges every slider a small step. 📍 Place goes all
   the way round you (±180° = behind you) and moves the person right / up /
   forward of you as well; in 🎬 Studio ✋ Move person drags them on the floor.
   🍑 Hips only moves and turns just the hips (feet planted, chest still).
   New channels are keyed only once moved (older animations bake the same).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.KeyStudio = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js (section 9: scenes)
  var st = null, panel = null, open = false, KEY = "lvs-keyanims";
  // [channel, label, min, max]
  var GROUPS = [
    ["🧍 Body", [["hipsY", "Hips up / down", -0.7, 0.5], ["hipsYaw", "Hips turn", -1.6, 1.6], ["hipsRoll", "Hips tilt", -0.8, 0.8], ["spineX", "Bend forward / back", -1.2, 1.2],
      ["spineY", "Twist", -1.2, 1.2], ["spineTiltZ", "Lean to the side", -0.8, 0.8], ["sSpine", "🫳 Stretch the body", -0.4, 1.5]]],
    ["🙂 Head", [["headPitch", "Nod", -0.9, 0.9], ["headY", "Turn", -1.4, 1.4], ["sHead", "🫳 Head size", -0.4, 1.0]]],
    ["💪 Left arm", [["uArmLX", "Swing forward / back", -3.1, 3.1], ["uArmLZ", "Raise out to the side", -1.6, 3.1], ["fArmLX", "Elbow", -2.6, 0.3], ["handL", "Wrist", -1.2, 1.2],
      ["fingL", "Fingers (fist)", -0.3, 1.6], ["sArmL", "🫳 Stretch (elastic)", -0.5, 3.0]]],
    ["💪 Right arm", [["uArmRX", "Swing forward / back", -3.1, 3.1], ["uArmRZ", "Raise out to the side", -3.1, 1.6], ["fArmRX", "Elbow", -2.6, 0.3], ["handR", "Wrist", -1.2, 1.2],
      ["fingR", "Fingers (fist)", -0.3, 1.6], ["sArmR", "🫳 Stretch (elastic)", -0.5, 3.0]]],
    ["🦵 Left leg", [["thLX", "Thigh forward / back", -2.2, 1.2], ["thLZ", "Thigh out", -1.0, 1.0], ["shLX", "Knee", 0, 2.6], ["footLX", "Ankle", -0.8, 0.8], ["sLegL", "🫳 Stretch", -0.4, 2.0]]],
    ["🦵 Right leg", [["thRX", "Thigh forward / back", -2.2, 1.2], ["thRZ", "Thigh out", -1.0, 1.0], ["shRX", "Knee", 0, 2.6], ["footRX", "Ankle", -0.8, 0.8], ["sLegR", "🫳 Stretch", -0.4, 2.0]]]
  ];
  // 👥 where someone else in the scene stands, round the Doer (keyed with their pose)
  var PLACE = ["📍 Place", [["@d", "Distance (m)", 0.3, 8], ["@a", "Round you (°: 0 in front, ±180 behind)", -180, 180], ["@f", "Their own turn (°)", -180, 180],
    ["@x", "Move right / left of you (m)", -4, 4], ["@y", "Move up / down (m)", -1, 3], ["@z", "Move forward / back of you (m)", -4, 4]]];
  var CHS = []; GROUPS.forEach(function (g) { g[1].forEach(function (c) { CHS.push(c[0]); }); });
  /* 🧍 more turns: the whole body on all three axes and moved, the forearms,
     thighs and shins about themselves, the thumbs (js/08-animator.js). They
     are radians shown in degrees ("°"), and keyed only once moved: an older
     key animation bakes the very same frames as before. */
  var PI = Math.PI;
  function ins(list, after, add) { var i = list.map(function (c) { return c[0]; }).indexOf(after); return list.slice(0, i + 1).concat(add, list.slice(i + 1)); }
  function noFing(list) { return list.filter(function (c) { return !/^fing[LR]$/.test(c[0]); }); }
  var TURN = ["🧍 Body turn & move", [["bodyYaw", "Turn round (yaw)", -PI, PI, "°"], ["bodyPitch", "Tip forward / back (flip, handstand)", -PI, PI, "°"],
    ["bodyRoll", "Roll to the side (cartwheel)", -PI, PI, "°"], ["bodyX", "Move right / left (m)", -3, 3, "m"], ["bodyY", "Move up / down (m)", -1.5, 3, "m"], ["bodyZ", "Move forward / back (m)", -3, 3, "m"]]];
  var ARMX = function (S) { return [["fArm" + S + "Y", "Forearm turn (palm up / down)", -2.09, 2.09, "°"], ["fArm" + S + "Z", "Forearm swing", -1.2, 1.2, "°"]]; };
  var HANDS = ["✋ Hands", [["fingL", "Left fingers (fist)", -0.3, 1.6], ["thumbL", "Left thumb bend", -0.6, 1.6, "°"], ["thumbSpreadL", "Left thumb out / in", -0.8, 1.2, "°"],
    ["fingR", "Right fingers (fist)", -0.3, 1.6], ["thumbR", "Right thumb bend", -0.6, 1.6, "°"], ["thumbSpreadR", "Right thumb out / in", -0.8, 1.2, "°"]]];
  /* 🍑 only the hips: the feet stay planted, the chest, arms and head hold
     still. (hipsY / hipsYaw / hipsRoll, the old "Hips" sliders, move the
     whole body as 🧍 Body turn & move does: they are shown only while the pose
     or a key still uses them, so an older animation can be edited.) */
  var HIPS = ["🍑 Hips only", [["hipY", "Hips up / down (m)", -0.2, 0.12, "m"], ["hipZ", "Hips forward / back (m)", -0.25, 0.25, "m"], ["hipX", "Hips right / left (m)", -0.2, 0.2, "m"],
    ["hipYaw", "Hips turn", -0.8, 0.8, "°"], ["hipRoll", "Hips tilt to the side", -0.5, 0.5, "°"], ["hipPitch", "Hips tilt forward / back", -0.6, 0.6, "°"]]];
  var OLDHIPS = [["hipsY", "Whole body up / down (older pose)", -0.7, 0.5], ["hipsYaw", "Whole body turn (older pose)", -1.6, 1.6], ["hipsRoll", "Whole body tilt (older pose)", -0.8, 0.8]];
  var isOld = function (c) { return /^hips(Y|Yaw|Roll)$/.test(c[0]); };
  function oldHips() {
    var c = C(), used = function (v, k) { return Math.abs(v[k] || 0) > 1e-4; };
    return OLDHIPS.filter(function (q) { return used(c, q[0]) || K().some(function (k) { return used(k.v, q[0]); }); });
  }
  function withOld() { var o = oldHips(); return !o.length ? DGROUPS : DGROUPS.map(function (g) { return g === TURN ? [g[0], g[1].concat(o)] : g; }); }
  var DGROUPS = [[GROUPS[0][0], GROUPS[0][1].filter(function (c) { return !isOld(c); })], HIPS, TURN, GROUPS[1],
    [GROUPS[2][0], noFing(ins(GROUPS[2][1], "fArmLX", ARMX("L")))], [GROUPS[3][0], noFing(ins(GROUPS[3][1], "fArmRX", ARMX("R")))],
    [GROUPS[4][0], ins(ins(GROUPS[4][1], "thLZ", [["thLY", "Thigh twist (knee in / out)", -1.2, 1.2, "°"]]), "shLX", [["shLY", "Shin turn (toes in / out)", -1.0, 1.0, "°"]])],
    [GROUPS[5][0], ins(ins(GROUPS[5][1], "thRZ", [["thRY", "Thigh twist (knee in / out)", -1.2, 1.2, "°"]]), "shRX", [["shRY", "Shin turn (toes in / out)", -1.0, 1.0, "°"]])],
    HANDS];
  var XCH = [], UNIT = {}, RANGE = {};
  DGROUPS.concat([PLACE]).forEach(function (g) { g[1].forEach(function (c) { if (c[0].charAt(0) !== "@" && CHS.indexOf(c[0]) < 0 && XCH.indexOf(c[0]) < 0) XCH.push(c[0]); UNIT[c[0]] = c[4] || (c[0] === "@d" ? "m" : c[0].charAt(0) === "@" ? (/^@[xyz]$/.test(c[0]) ? "m" : "deg") : ""); RANGE[c[0]] = [c[2], c[3]]; }); });
  OLDHIPS.forEach(function (c) { RANGE[c[0]] = [c[2], c[3]]; UNIT[c[0]] = ""; });
  var XREST = { thumbL: 0.15, thumbR: 0.15 };   // a new channel not in a key: as the body stands
  function val(c, ch) { return c[ch] !== undefined ? c[ch] : XCH.indexOf(ch) >= 0 ? XREST[ch] || 0 : 0; }
  // what a slider shows: degrees for turns, metres for moves
  function fmt(ch, v) { var u = UNIT[ch]; return u === "°" ? Math.round(v * 180 / PI) + "°" : u === "deg" ? Math.round(v) + "°" : u === "m" ? v.toFixed(2) + " m" : v.toFixed(2); }
  function stepOf(ch) { var u = UNIT[ch]; return u === "°" || u === "deg" ? 1 : 0.01; }
  // a turn's slider runs in whole degrees (so ±180° and 0° are exactly on it); the key keeps radians
  var R2D = 180 / PI;
  function toSl(ch, v) { return UNIT[ch] === "°" ? Math.round(v * R2D * 10) / 10 : v; }
  function fromSl(ch, v) { return UNIT[ch] === "°" ? (Math.abs(v) >= 180 ? Math.sign(v) * PI : v / R2D) : v; }
  function nudgeOf(ch) { var u = UNIT[ch]; return u === "°" ? 5 * PI / 180 : u === "deg" ? 5 : u === "m" ? 0.05 : 0.05; }
  /* 🔑 a body with its own shape keys (the women's bodies, js/06t-women.js): every
     key is a slider too ("k:<key>", 0…1), keyed on the timeline with the bones */
  var KGROUPS = [
    ["🔑 Moods", /^(Happy|BigSmile|Sad|Angry|Surprise|Fear|Disgust|Contempt|Smirk|Kiss|Pout|Thinking|Tease|Blink|Wink_[LR])$/],
    ["🔑 Brows & eyes", /^(Brow|Eye)/],
    ["🔑 Mouth, jaw & cheeks", /^(Jaw|Mouth|UpperLip|LowerLip|Cheek|Nose|Tongue)/],
    ["🔑 Speech shapes", /^V_/],
    ["🔑 Other keys", /./]
  ];
  function keyGroupsOf(rig) {
    var root = rig && rig.root;
    var names = root && LVS.Women ? LVS.Women.names(root) : [];
    // keys of the file left out to save memory (js/05-character.js): shown greyed, not draggable
    var lost = root && LVS.Character && LVS.Character.leftOutKeys ? LVS.Character.leftOutKeys(root).filter(function (n) { return names.indexOf(n) < 0; }) : [];
    if (!names.length && !lost.length) return [];
    var left = names.slice(), leftL = lost.slice();
    return KGROUPS.map(function (G) {
      var mine = left.filter(function (n) { return G[1].test(n); }), mineL = leftL.filter(function (n) { return G[1].test(n); });
      left = left.filter(function (n) { return mine.indexOf(n) < 0; }); leftL = leftL.filter(function (n) { return mineL.indexOf(n) < 0; });
      // the model's own name for each key, as it is (or as renamed: ✎ in 🎭 Face Studio / Rest Pose)
      var lb = function (n) { return LVS.Women ? LVS.Women.label(root, n).replace(/[<>&"]/g, "") : n.replace(/[<>&"]/g, ""); };
      return [G[0], mine.map(function (n) { return ["k:" + n, lb(n), 0, 1]; }).concat(mineL.map(function (n) { return ["k:" + n, lb(n), 0, 1, "", "lost"]; }))];
    }).filter(function (g) { return g[1].length; });
  }
  function keyGroups() { var p = st && st.player; return keyGroupsOf(p && p.rig); }
  // ➕ objects added to the body (horns, a tail…): their bones and shape keys too (js/09b-modelparts.js)
  function partGroupsOf(rig) { return rig && LVS.ModelParts ? LVS.ModelParts.keyGroups(rig) : []; }
  function partGroups() { var p = st && st.player; return partGroupsOf(p && p.rig); }
  function allGroups() {
    var m = M(); if (!m) return withOld().concat(keyGroups(), partGroups());
    if (m.kid) return [];                                                // 🛡 a child: no keys of their own, only a harmless reaction
    var rig = rigOfM(m);
    return [PLACE].concat(withOld(), keyGroupsOf(rig), partGroupsOf(rig));
  }
  var REST = { fArmLX: -0.15, fArmRX: -0.15, fingL: 0.3, fingR: 0.3, handL: 0.12, handR: 0.12 };
  function rest() { var o = {}; CHS.forEach(function (k) { o[k] = REST[k] || 0; }); return o; }
  // the timeline (keys / cur: the Doer's, you; S.cast: the others in the scene, each with keys / cur of their own)
  var S = { keys: [], dur: 2, t: 0, play: false, loop: true, cur: rest(), editId: null, name: "", openG: { "💪 Right arm": true, "📍 Place": true },
    cast: [], sel: -1, markers: [], events: [], crowd: { on: false, r: 8, m: "" }, romantic: false, npc: true, auto: false, adding: false, tap: false, drag: false, where: "studio" };     // 🎬 on the stage at first: the city doesn't see you pose

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function store() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function setStore(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { toast("Couldn't save: storage full"); } }
  function uid(p) { return (p || "m") + Date.now().toString(36) + Math.floor(Math.random() * 1e4); }
  function SC() { return LVS.Scenes || null; }

  /* ---------------- whose track: you (the Doer) or someone in the scene ---------------- */
  function M() { return S.sel >= 0 ? S.cast[S.sel] || null : null; }
  function K() { var m = M(); return m ? m.keys : S.keys; }
  function C() { var m = M(); return m ? m.cur : S.cur; }
  function setK(k) { var m = M(); if (m) m.keys = k; else S.keys = k; }
  function rigOfM(m) { var A = m && m.ref; return !A ? null : A.kind === "ped" ? A.ref.cust && A.ref.cust.rig : A.ref.rig; }
  function mkMap() { var o = {}; S.markers.forEach(function (q) { o[q.id] = q.t; }); return o; }
  function receivers() { return S.cast.filter(function (m) { return m.role === "receiver"; }); }

  /* ---------------- in between the keys ---------------- */
  function sorted(keys) { return (keys || S.keys).slice().sort(function (a, b) { return a.t - b.t; }); }
  function at(t) {
    var K = sorted(); if (!K.length) return Object.assign({}, S.cur);
    if (t <= K[0].t) return Object.assign({}, K[0].v);
    if (t >= K[K.length - 1].t) return Object.assign({}, K[K.length - 1].v);
    for (var i = 0; i < K.length - 1; i++) if (t >= K[i].t && t <= K[i + 1].t) {
      var a = (t - K[i].t) / Math.max(1e-4, K[i + 1].t - K[i].t), e = a * a * (3 - 2 * a), o = {};      // ease in and out
      var ch = CHS.slice();
      [K[i].v, K[i + 1].v].forEach(function (v) { for (var kk in v) if ((kk.charAt(1) === ":" || XCH.indexOf(kk) >= 0) && ch.indexOf(kk) < 0) ch.push(kk); });
      ch.forEach(function (k) {
        var x = XCH.indexOf(k) >= 0, v0 = x ? val(K[i].v, k) : K[i].v[k] || 0, v1 = x ? val(K[i + 1].v, k) : K[i + 1].v[k] || 0;
        o[k] = v0 + (v1 - v0) * e;
      });
      return o;
    }
    return Object.assign({}, S.cur);
  }
  // someone else's track (every channel they have, the place too)
  function atM(m, t) { return m.keys.length && SC() ? SC().interp(m.keys, t) : Object.assign({}, m.cur); }
  // the clip the game plays: frames at 24 a second
  function bake() {
    var n = Math.max(2, Math.round(S.dur * 24) + 1), frames = [], xs = [];
    S.keys.forEach(function (k) { for (var c in k.v) if (XCH.indexOf(c) >= 0 && xs.indexOf(c) < 0) xs.push(c); });
    for (var i = 0; i < n; i++) {
      var f = at(i / (n - 1) * S.dur);
      xs.forEach(function (c) { if (f[c] === undefined) f[c] = val(f, c); });   // a new turn keyed anywhere: in every frame (the game blends frame to frame)
      frames.push(f);
    }
    return { frames: frames, duration: S.dur, loop: false };
  }
  // what the player's body shows while the studio is open (js/12-main.js)
  function pose() {
    if (!open) return null;
    if (S.play && S.keys.length) return { clip: { frames: bakeCache(), duration: S.dur, loop: true }, t: S.t };
    return { clip: { frames: [S.cur, S.cur], duration: 1, loop: true }, t: 0 };
  }
  var baked = null, bakedSig = "";
  function bakeCache() { var sg = JSON.stringify([S.keys, S.dur]); if (sg !== bakedSig) { bakedSig = sg; baked = bake().frames; } return baked; }

  /* ---------------- 👥 the people in the scene ---------------- */
  function anchor() { var p = st.player; return { x: p.x, z: p.z, yaw: p.yaw || 0 }; }
  function inCast(A) { return S.cast.some(function (m) { return m.ref && m.ref.id === A.id; }); }
  function nearby() {
    var Z = SC(), p = st.player; if (!Z) return [];
    return Z.people(p.x, p.z, S.where === "studio" ? 25 : 12).filter(function (A) { return !inCast(A); });
  }
  // the 3D characters of the cast who aren't in that list (far off, or not loaded yet)
  function castOthers(L) {
    var Z = SC(); if (!Z || !Z.castList) return [];
    return Z.castList().filter(function (o) { return !(o.A && (inCast(o.A) || L.some(function (A) { return A.id === o.A.id; }))); });
  }
  // ＋ one of them: brought in beside you first if they aren't here
  function addCast(castId, role) {
    var Z = SC(); if (!Z) return;
    var o = Z.castList().filter(function (q) { return q.castId === castId; })[0]; if (!o) return;
    if (o.state === "living") { toast(o.name + " is living as " + o.living + " now: add " + o.living + " instead", 2400); return; }
    if (o.state !== "here") toast("⏳ " + o.name + " is on the way…", 2200);
    var side = role === "receiver" ? 0 : (S.cast.length % 2 ? -0.9 : 0.9), was = o.A ? wasOf(o.A) : null;
    Z.summon(castId, side).then(function (A) {
      if (!open) return;
      if (!A) { toast("Couldn't bring " + o.name + " (busy, or not loaded)", 2400); return; }
      var m = addMember(A, role);
      if (m && was && keep) m.was = was;                                          // (🎬 back to where they were, after the stage)
      if (m) { S.adding = false; toast("👥 " + A.name + " — " + (role === "receiver" && !Z.isChild(A) ? "🎯 Receiver" : "👀 Onlooker")); }
      render();
    });
  }
  function addMember(A, role, into) {
    var Z = SC(); if (!Z || !A || A.kind === "player") return null;
    var kid = Z.isChild(A);
    if (!KIDS.mayBeInScene(kid, S.romantic)) { toast("🛡 Not with a child: this is romantic"); return null; }   // js/00c-children.js
    if (kid && keep && !KIDS.mayStayOnStage(kid, bareOnStage())) { toast("🛡 Not on the stage with a child: someone here isn't dressed", 2600); return null; }
    if (!KIDS.mayReceive(kid) && role === "receiver") { toast("🛡 A child can only watch (a harmless reaction)"); role = "onlooker"; }
    var P0 = Z.pos(A), pl = Z.placeOf(anchor(), P0.x, P0.z);
    var m = into || { id: "", keys: [], react: [], face: "to" };
    m.id = A.id; m.ref = A; m.name = A.name; m.kid = kid; m.age = Z.ageText(A); m.role = role; m.home = { x: P0.x, z: P0.z, yaw: P0.yaw };
    if (keep && !m.was) m.was = wasOf(A);                                       // 🎬 where they were in the city, for when the stage closes
    if (S.where === "studio") onStage(m);
    if (!into) {
      m.cur = rest();
      if (role === "receiver") { m.cur["@d"] = 0.75; m.cur["@a"] = 0; }       // 🤝 face to face, at arm's length
      else { m.cur["@d"] = +Math.max(1.4, Math.min(6, pl.d)).toFixed(2); m.cur["@a"] = Math.round(pl.a); }
      m.cur["@f"] = 0;
      if (kid) { m.keys = []; if (!m.react.length) m.react.push({ m: S.markers[0] ? S.markers[0].id : "", kind: "look" }); }
      S.cast.push(m);
      S.sel = S.cast.length - 1;
    } else if (kid) { m.keys = []; m.react = m.react.map(function (r) { return { m: r.m, kind: Z.kidSafe(r.kind) }; }); if (m.role === "receiver") m.role = "onlooker"; }
    m.h = Z.hold(A);
    return m;
  }
  function dropMember(i) { var m = S.cast[i]; if (!m) return; if (m.h && SC()) SC().release(m.h); m.h = null; S.cast.splice(i, 1); S.sel = -1; }
  function releaseAll() { var Z = SC(); S.cast.forEach(function (m) { if (m.h && Z) Z.release(m.h); m.h = null; }); }
  // hold them again (studio opened again): the same person if still about
  function relink() {
    var Z = SC(); if (!Z) return;
    S.cast.forEach(function (m) {
      if (m.h && !m.h.done) return;
      m.h = null;
      var A = m.ref && Z.byId(m.ref.id) || (m.id ? Z.byId(m.id) : null);
      var p = st.player;
      if (A && A.kind !== "player" && Z.free(A) && Math.hypot(Z.pos(A).x - p.x, Z.pos(A).z - p.z) < 25 && !(m.role === "receiver" && Z.isChild(A))) {
        m.ref = A; m.kid = Z.isChild(A); if (m.kid) m.keys = [];
        if (!m.home) { var P0 = Z.pos(A); m.home = { x: P0.x, z: P0.z, yaw: P0.yaw }; }
        if (keep && !m.was) m.was = wasOf(A);
        m.h = Z.hold(A);
      } else m.ref = null;
    });
  }
  /* ---------------- 🎬 the studio stage (as 🪞 Look / 👗 Fashion do it: js/09c-look.js) ----------------
     A private place (js/01d-studioplace.js): you and the people on the stage are away from the city
     while it's open (nobody there sees, hears or bumps into you), and when it closes (or you go back
     to 🏙 City) everyone is put back on the spot they were on. */
  var stageEl = null, nav = null, backdrop = null, hid = [], keep = null, fogWas;
  function wasOf(A) { var Z = SC(), P0 = Z.pos(A), r = A.ref; return { x: P0.x, z: P0.z, yaw: P0.yaw, inside: r && r.inside }; }
  function stageMembers() { return S.cast.filter(function (m) { return m.h && !m.h.done && m.ref && m.ref.ref; }).map(function (m) { return m.ref.ref; }); }
  function putBack(m) {
    var w = m.was, A = m.ref, r = A && A.ref; m.was = null;
    if (!w || !r || r.gone) return;
    if (m.h) m.h.now = null;                                     // (held still: the hold doesn't carry them back to the stage)
    r.x = w.x; r.z = w.z; r.vx = r.vz = 0;
    if (A.kind === "ped") { r.wd = null; if (r.mesh) { r.mesh.position.set(w.x, LVS.Physics.groundY(w.x, w.z), w.z); r.mesh.rotation.y = w.yaw; } }
    else { r.yaw = r.face = w.yaw; if (w.inside !== undefined) r.inside = w.inside; }
  }
  // 🛡 you or a grown-up on the stage undressed: no child on the stage
  function bareOnStage() {
    var B = LVS.Brain, X = LVS.React;
    try {
      var pl = B && B.playerLook ? B.playerLook() : "";
      if (B && (pl === B.NAKED || /^only |nothing on top|nothing below|only a bra|only underwear/.test(pl))) return true;
      if (LVS.FashionStudio && LVS.FashionStudio.isOpen()) return true;          // (👠 trying clothes on: she starts from her base two-piece)
      return S.cast.some(function (m) { return m.ref && !m.kid && m.ref.kind === "res" && X && X.exposedOf && !!X.exposedOf(m.ref.ref); });
    } catch (e) { return true; }
  }
  function kidsOff() {
    if (!S.cast.some(function (m) { return m.kid; }) || KIDS.mayStayOnStage(true, bareOnStage())) return;   // 🛡 js/00c-children.js
    for (var i = S.cast.length - 1; i >= 0; i--) if (S.cast[i].kid) { putBack(S.cast[i]); dropMember(i); }
    toast("🛡 The child left the stage: someone here isn't dressed", 2600); render();
  }
  // a child stays on their own spot: on the stage, that spot is pulled in near you
  function onStage(m) {
    var an = anchor(); if (!m.home) return;
    var dx = m.home.x - an.x, dz = m.home.z - an.z, d = Math.hypot(dx, dz);
    if (d > 5 || d < 0.6) { var a = d > 0.01 ? Math.atan2(dx, dz) : an.yaw + 1.2; m.home = { x: an.x + Math.sin(a) * 2.4, z: an.z + Math.cos(a) * 2.4, yaw: a + Math.PI }; }
  }
  function buildBackdrop() {
    var g = new THREE.Group(), p = st.player, R = 16;
    var sg = new THREE.SphereGeometry(R, 32, 16), cols = [];
    for (var i = 0; i < sg.attributes.position.count; i++) { var y = sg.attributes.position.getY(i) / R, c = 0.52 + 0.26 * Math.max(0, y); cols.push(c * 0.98, c * 0.97, c * 1.04); }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    var fl = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.MeshStandardMaterial({ color: 0x8f8c96, roughness: 0.9 }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = 0.002; fl.receiveShadow = true; g.add(fl);
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 40), new THREE.MeshBasicMaterial({ color: 0xff4fa3, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; g.add(ring);                       // where the Doer (you) stands
    g.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.6 * Math.PI));
    var key = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI); key.position.set(2, 4, 3); g.add(key); g.add(key.target);
    g.position.set(p.x, (p.y || LVS.Physics.groundY(p.x, p.z)) || 0, p.z); g.userData.studio = true; g.name = "ks-stage";
    return g;
  }
  function rootOfM(m) { var A = m.ref; return !A ? null : A.kind === "ped" ? A.ref.mesh : A.ref.root; }
  // only the stage, you and the people in the scene are seen (run just before the frame is drawn)
  function stageVis() {
    var sc = st.scene, p = st.player, show = [backdrop, p.root];
    S.cast.forEach(function (m) { if (m.h && !m.h.done) { var r = rootOfM(m); if (r) show.push(r); } });
    sc.children.forEach(function (c) {
      if (show.indexOf(c) >= 0) { if (c.userData.ksHid) { c.userData.ksHid = false; c.visible = true; } return; }
      if (c.isLight || !c.visible) return;
      c.visible = false; c.userData.ksHid = true; if (hid.indexOf(c) < 0) hid.push(c);
    });
  }
  function camHook(cam) {
    if (!open || S.where !== "studio" || !keep) return false;
    var p = st.player; LVS.StudioPlace.pin();                 // 🎬 on your spot, away from the city (js/01d-studioplace.js)
    stageVis();
    // round the middle of everyone on the stage
    var xs = [p.x], zs = [p.z];
    S.cast.forEach(function (m) { if (m.h && m.h.now) { xs.push(m.h.now.x); zs.push(m.h.now.z); } });
    var cx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length, cz = zs.reduce(function (a, b) { return a + b; }, 0) / zs.length, spread = 0;
    xs.forEach(function (x, i) { spread = Math.max(spread, Math.hypot(x - cx, zs[i] - cz)); });
    // ✋ while someone is being dragged the camera holds still (the floor stays under the finger)
    if (dragId !== null && dragCam) { cx = dragCam.cx; cz = dragCam.cz; spread = dragCam.spread; }
    lastCam = { cx: cx, cz: cz, spread: spread };
    // (everyone across a narrow screen too: a phone held upright)
    var fitW = (spread + 0.9) / (Math.tan((cam.fov || 60) * Math.PI / 360) * Math.min(1, cam.aspect || 1));
    var y0 = backdrop ? backdrop.position.y : (p.y || 0), dist = Math.min(15, Math.max(3.4 + spread * 1.6, fitW) / nav.zoom);
    LVS.StudioNav.aim(cam, nav, y0 + 0.95, dist);
    if (window.innerWidth < 700 && panel) { var up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), lift = Math.min(0.45, panel.offsetHeight / Math.max(1, innerHeight)); cam.position.addScaledVector(up, -lift * Math.tan(cam.fov * Math.PI / 360) * dist); }
    else if (panel) {                                                   // the panel on the right: the stage in the space left of it
      var rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), frac = Math.min(0.5, (panel.offsetWidth + 8) / Math.max(1, innerWidth));
      cam.position.addScaledVector(rt, frac * Math.tan(cam.fov * Math.PI / 360) * dist * (cam.aspect || 1));
    }
    cam.position.x += cx; cam.position.z += cz;
    // (and inside the stage's sky: pulled in toward the middle of everyone)
    if (backdrop) { var bp = backdrop.position, ty0 = y0 + 0.95; for (var it = 0; it < 12 && cam.position.distanceTo(bp) > 14.5; it++) { cam.position.x = cx + (cam.position.x - cx) * 0.9; cam.position.y = ty0 + (cam.position.y - ty0) * 0.9; cam.position.z = cz + (cam.position.z - cz) * 0.9; } }
    cam.updateMatrixWorld(true);
    return true;
  }
  function showStage(on) {
    var sc = st && st.scene; if (!sc) return;
    if (on) {
      if (backdrop) return;
      // 🎬 a private place: you and the people on the stage (or not now: in a car, the sea, a fight… → 🏙 City)
      if (!LVS.StudioPlace.enter("keystudio", { members: stageMembers })) { S.where = "city"; S.drag = false; return; }
      var p = st.player;
      keep = { x: p.x, z: p.z, yaw: p.yaw || 0 };
      S.cast.forEach(function (m) { if (m.h && !m.h.done && m.ref && !m.was) m.was = wasOf(m.ref); });
      backdrop = buildBackdrop(); sc.add(backdrop); fogWas = sc.fog; sc.fog = null; hid = [];
      if (!stageEl) {
        stageEl = document.createElement("div"); stageEl.id = "ks-stage";
        stageEl.style.cssText = "position:fixed;inset:0;z-index:2140;touch-action:none;background:transparent;display:none;";
        document.body.appendChild(stageEl);
        ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(function (ev) { stageEl.addEventListener(ev, onDrag, true); });   // ✋ before the orbit
        nav = LVS.StudioNav.create(stageEl, { zoomMin: 0.4, zoomMax: 5, isActive: function () { return open && S.where === "studio"; }, halfExtents: function (z) { return { w: 2 / z, h: 1.6 / z }; } });
      }
      homeView();
      if (!document.getElementById("ks-stage-css")) {
        var c = document.createElement("style"); c.id = "ks-stage-css";
        c.textContent = "body.lvs-ks-stage > *:not(#webgl-canvas):not(#ks-stage):not(#key-studio):not(#toast):not(#model-info):not(#inv-panel):not(#inv-overlay):not(script):not(style){visibility:hidden!important}";
        document.head.appendChild(c);
      }
      document.body.classList.add("lvs-ks-stage");
      stageEl.style.display = "block";
      st.studioCam = camHook;
      S.tap = false;
      kidsOff();
      S.cast.forEach(onStage);
    } else {
      if (!backdrop) return;
      S.cast.forEach(putBack);                                   // everyone back on the spot they were on in the city
      hid.forEach(function (c) { if (c.userData.ksHid) { c.userData.ksHid = false; c.visible = true; } }); hid = [];
      sc.fog = fogWas; sc.remove(backdrop); LVS.Character.disposeObject(backdrop); backdrop = null; keep = null;   // 📉 its sky and floor leave the graphics card
      if (stageEl) stageEl.style.display = "none";
      document.body.classList.remove("lvs-ks-stage");
      if (st.studioCam === camHook) st.studioCam = null;
      LVS.StudioPlace.leave("keystudio");
    }
  }
  // 🎥 the stage from the side, everyone in view
  function homeView() { if (nav && keep) { nav.yaw = keep.yaw * 180 / Math.PI + 70; nav.pitch = 10; nav.zoom = 1; nav.panX = 0; nav.panY = 0; } }
  function setWhere(w) { S.where = w === "studio" ? "studio" : "city"; if (S.where !== "studio") S.drag = false; showStage(open && S.where === "studio"); }
  // the scene's people, posed and placed, every frame while the studio is open
  var kidT = 0;
  function studioTick(dt) {
    var Z = SC(); if (!Z || !S.cast.length) return;
    var now = performance.now();                                                // (by the clock: a slow phone's frames don't stretch it)
    if (keep && now - kidT > 1000) { kidT = now; kidsOff(); if (!S.cast.length) return; }
    var an = anchor(), mk = mkMap(), k = Math.min(1, dt * 12);
    S.cast.forEach(function (m) {
      if (!m.h || m.h.done) return;
      var ev = Z.evalEntry({ keys: m.keys, cur: m.cur, react: m.react }, S.t, mk, { kid: m.kid, cur: S.play && m.keys.length ? null : m.cur });
      var W = Z.worldOf(an, ev, m.face, m.kid ? m.home : null), o = m.h.now;
      if (!o || Math.hypot(o.x - W.x, o.z - W.z) > 6) o = { x: W.x, z: W.z };
      m.h.now = { x: o.x + (W.x - o.x) * k, z: o.z + (W.z - o.z) * k, yaw: W.yaw, frame: ev.frame, moving: false };
      if (m.ref && Math.hypot(Z.pos(m.ref).x - an.x, Z.pos(m.ref).z - an.z) > 30) { Z.release(m.h); m.h = null; }      // you walked far off: let them go
    });
  }
  /* ✋ Move person (🎬 Studio): one finger on the floor puts the one being
     posed there; the place (distance, side round you) follows, the X / Y / Z
     moves and their turn stay as set. Two fingers still turn and zoom. */
  var dragId = null, dragCam = null, lastCam = null;
  function onDrag(e) {
    var m = M();
    if (!S.drag || !open || S.where !== "studio" || !m || m.kid || !st.camera) { dragId = null; return; }
    if (e.type === "pointerdown") { if (dragId !== null || e.isPrimary === false) return; dragId = e.pointerId; dragCam = lastCam; }
    else if (e.pointerId !== dragId) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === "pointerup" || e.type === "pointercancel") { dragId = null; dragCam = null; render(); return; }
    var cam = st.camera, rc = stageEl.getBoundingClientRect();
    var ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1), cam);
    var y0 = backdrop ? backdrop.position.y : 0, o = ray.ray.origin, dv = ray.ray.direction;
    if (Math.abs(dv.y) < 1e-4) return;
    var k = (y0 - o.y) / dv.y; if (k <= 0) return;
    var an = anchor(), c = m.cur, ox = num(c["@x"], 0), oz = num(c["@z"], 0), cy = Math.cos(an.yaw), sy = Math.sin(an.yaw);
    // the spot without the X / Z moves, as a distance and a side round you
    var px = o.x + dv.x * k - (-cy * ox + sy * oz), pz = o.z + dv.z * k - (sy * ox + cy * oz), pl = SC().placeOf(an, px, pz);
    c["@d"] = +Math.max(0.3, Math.min(8, pl.d)).toFixed(2); c["@a"] = Math.round(pl.a); S.play = false;
    var lb = panel && panel.querySelector('b[data-lb="@d"]'); if (lb) lb.textContent = fmt("@d", c["@d"]);
    var la = panel && panel.querySelector('b[data-lb="@a"]'); if (la) la.textContent = fmt("@a", c["@a"]);
  }
  // 👆 tap a person in the world
  function onTap(e) {
    if (!S.tap || !open || (panel && panel.contains(e.target))) return;
    var Z = SC(); if (!Z) return;
    var A = Z.pickAt(e.clientX, e.clientY, 70);
    if (!A || inCast(A)) { toast(A ? "Already in the scene" : "Nobody there — tap a person"); return; }
    e.preventDefault(); e.stopPropagation();
    var m = M(), into = m && !m.ref ? m : null;
    S.tap = false;
    var role = into ? into.role : receivers().length ? "onlooker" : "receiver";
    if (Z.isChild(A) && role === "receiver") role = "onlooker";
    if (addMember(A, role, into)) toast("👥 " + A.name + " — " + (role === "receiver" ? "🎯 Receiver" : "👀 Onlooker"));
    render();
  }
  function sceneOf() {
    if (!S.cast.length) return null;
    var Z = SC(), an = anchor();
    return {
      v: 1, dur: S.dur, romantic: !!S.romantic, npc: S.npc !== false, auto: !!S.auto, where: S.where,
      markers: S.markers.map(function (q) { return { id: q.id, name: q.name, t: +(+q.t).toFixed(3) }; }),
      crowd: { on: !!S.crowd.on, r: +S.crowd.r || 8, m: S.crowd.m || (S.markers[0] ? S.markers[0].id : "") },
      cast: S.cast.map(function (m) {
        var keys = m.kid ? [] : JSON.parse(JSON.stringify(m.keys));
        if (!keys.length) {
          var v = m.kid ? { "@d": 2, "@a": 0, "@f": 0 } : Object.assign({}, m.cur);
          if (m.kid && Z && m.home) { var pl = Z.placeOf(an, m.home.x, m.home.z); v["@d"] = +Math.max(1.5, pl.d).toFixed(2); v["@a"] = Math.round(pl.a); }
          if (m.kid) Object.assign(v, rest());
          keys = [{ t: 0, v: v }];
        }
        return { role: m.role, rid: m.id, label: m.name, face: m.face || "to", keys: keys, react: (m.react || []).map(function (r) { return { m: r.m, kind: m.kid && Z ? Z.kidSafe(r.kind) : r.kind }; }) };
      })
    };
  }
  function loadScene(sc, A) {
    releaseAll();
    S.cast = []; S.sel = -1; S.markers = []; S.events = []; S.crowd = { on: false, r: 8, m: "" }; S.romantic = false; S.npc = true; S.auto = false;
    if (!sc) return;
    S.markers = (sc.markers || []).map(function (q) { return { id: q.id, name: q.name, t: +q.t }; });
    S.crowd = Object.assign({ on: false, r: 8, m: "" }, sc.crowd || {});
    S.romantic = !!sc.romantic; S.npc = sc.npc !== false; S.auto = !!sc.auto;
    if (sc.where === "studio") setWhere("studio");                         // (a scene saved in 🏙 City opens where you are now: on the stage at first)
    S.cast = (sc.cast || []).map(function (c) {
      var keys = JSON.parse(JSON.stringify(c.keys || []));
      return { id: c.rid || "", ref: null, name: c.label || "Someone", role: c.role === "receiver" ? "receiver" : "onlooker", face: c.face || "to", keys: keys, react: JSON.parse(JSON.stringify(c.react || [])),
        cur: keys.length ? Object.assign({}, keys.slice().sort(function (a, b) { return a.t - b.t; })[0].v) : rest(), kid: false, age: "" };
    });
    S.events = ((A && A.events) || []).filter(function (e) { return e.ks; }).map(function (e) { return JSON.parse(JSON.stringify(e)); });
    // the same people if they are still about, else whoever is near (🛡 a grown-up for a Receiver)
    var Z = SC(); if (!Z) return;
    relink();
    S.cast.forEach(function (m, i) {
      if (m.h) { var P0 = Z.pos(m.ref); m.home = { x: P0.x, z: P0.z, yaw: P0.yaw }; m.age = Z.ageText(m.ref); if (S.where === "studio") onStage(m); return; }
      function fallback() {
        if (m.h || S.cast.indexOf(m) < 0) return;
        var A2 = nearby().filter(function (q) { return !(m.role === "receiver" && Z.isChild(q)) && !(S.romantic && Z.isChild(q)); })[0];
        if (A2) addMember(A2, m.role, m);
      }
      // a 🎭 3D character of the cast: brought in beside you (the saved one first)
      var c = /^c:(.+)$/.exec(m.id || "");
      if (c && Z.summon) Z.summon(c[1], m.role === "receiver" ? 0 : (i % 2 ? -0.9 : 0.9)).then(function (A) {
        if (A && !m.h && open && !(m.role === "receiver" && Z.isChild(A)) && !(S.romantic && Z.isChild(A))) addMember(A, m.role, m); else fallback();
        render();
      });
      else fallback();
    });
  }

  /* ---------------- the panel ---------------- */
  var BTN = "margin:2px;padding:5px 8px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(60,56,84,0.9);color:#fff;font:600 12px system-ui;cursor:pointer;";
  var BIG = BTN + "min-height:34px;padding:6px 10px;";
  var NUD = BTN + "margin:0;min-width:30px;min-height:26px;padding:2px 6px;font-size:14px;line-height:1;";
  function slEnd(c, i) { return UNIT[c[0]] === "°" ? (i === 2 ? Math.ceil(c[2] * R2D) : Math.floor(c[3] * R2D)) : c[i]; }
  function num(v, d) { return typeof v === "number" && isFinite(v) ? v : d; }
  var BOX = "margin-top:6px;padding:7px 8px;border-radius:12px;background:rgba(255,255,255,0.06)";
  function css() {
    var narrow = window.innerWidth < 700;
    return (narrow ? "position:fixed;left:6px;right:6px;bottom:6px;max-height:46vh;" : "position:fixed;right:8px;top:8px;bottom:8px;width:340px;") +
      "z-index:4005;overflow:auto;padding:10px 12px 14px;border-radius:16px;background:rgba(18,16,28,0.95);border:1px solid rgba(255,255,255,0.18);color:#fff;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,0.5);";
  }
  function sel(a2, v, opts, extra) { return '<select data-a2="' + a2 + '"' + (extra || "") + ' style="padding:5px;border-radius:8px;max-width:100%;font-size:12px">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>"; }
  function mkOpts(none) { return (none ? [["", none]] : []).concat(S.markers.map(function (q) { return [q.id, "📍 " + q.name + " " + (+q.t).toFixed(2) + " s"]; })); }
  function roleIcon(r) { return r === "receiver" ? "🎯" : r === "doer" ? "🧍" : "👀"; }
  var EVL = { hit: "💥 Hit", grab: "✊ Grab", release: "👐 Let go", react: "🎭 Reaction" };
  function whoOpts(type) {
    var o = [["", "🎯 Receiver"], ["r2", "🎯 Receiver 2"], ["rall", "🎯 All receivers"]];
    return /^(hit|grab|release)$/.test(type) ? o : o.concat([["onl", "👀 Onlookers"], ["all", "Everyone"]]);
  }
  function reactOpts(kid) {
    var Z = SC(), o = [["r_flinch", "Flinch"], ["r_stagger", "Stagger back"], ["r_fall", "Fall down"]];
    return (kid ? [] : o).concat(Z ? Z.reactOptions(kid) : []);
  }
  function sceneHtml() {
    var Z = SC(); if (!Z) return "";
    var h = '<div style="' + BOX + '"><div style="display:flex;justify-content:space-between;align-items:center"><b>👥 Scene</b><span style="font-size:11px;opacity:.65">' + (S.cast.length ? S.cast.length + 1 + " people" : "just you") + "</span></div>";
    // 🏙 / 🎬 where you pose them
    h += '<div style="display:flex;align-items:center;gap:2px;margin-top:4px;font-size:12px">Where: ' + [["city", "🏙 City"], ["studio", "🎬 Studio"]].map(function (w) {
      return '<button data-a="where" data-w="' + w[0] + '" style="' + BIG + (S.where === w[0] ? "background:rgba(224,69,123,0.85);" : "") + '">' + w[1] + "</button>";
    }).join("") + (S.where === "studio" ? '<button data-a="view" style="' + BIG + '">🎥 View</button>' : "") + "</div>" +
      (S.where === "studio" ? '<div style="font-size:11px;opacity:.7">🎬 On the stage: the city waits. Drag to turn round, pinch or wheel to zoom, 🎥 to see everyone again.</div>' : "");
    // whose track the sliders pose
    h += '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:4px"><button data-a="pick" data-i="-1" style="' + BIG + (S.sel < 0 ? "background:rgba(224,69,123,0.85);" : "") + '">🧍 You · Doer</button>' +
      S.cast.map(function (m, i) {
        return '<button data-a="pick" data-i="' + i + '" style="' + BIG + (S.sel === i ? "background:rgba(224,69,123,0.85);" : "") + (m.ref ? "" : "opacity:.55;") + '">' + roleIcon(m.role) + " " + esc(m.name) + (m.kid ? " 🛡" : "") + "</button>";
      }).join("") + "</div>";
    h += '<div style="font-size:12px;margin-top:3px">Posing: <b>' + (M() ? esc(M().name) + " (" + (M().role === "receiver" ? "Receiver" : "Onlooker") + ")" : "You (Doer)") + "</b></div>";
    h += '<div><button data-a="adding" style="' + BIG + (S.adding ? "background:rgba(39,120,90,0.95);" : "") + '">＋ Add people</button>' +
      (S.where === "studio" ? "" : '<button data-a="tap" style="' + BIG + (S.tap ? "background:rgba(39,120,90,0.95);" : "") + '">👆 ' + (S.tap ? "Tap a person…" : "Tap a person") + "</button>") + "</div>";
    if (S.adding) {
      var L = nearby(), L2 = castOthers(L);
      h += '<div style="font-size:12px;margin-top:4px">' + (L.length ? L.slice(0, 10).map(function (A) {
        var kid = Z.isChild(A), off = kid && S.romantic;
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 0;border-top:1px solid rgba(255,255,255,0.08)"><span>' + esc(A.name) + ' <span style="opacity:.6">· ' + esc(Z.ageText(A)) + " · " + A.d.toFixed(1) + " m</span>" + (kid ? " 🛡" : "") + "</span><span>" +
          (kid ? "" : '<button data-a="addp" data-id="' + esc(A.id) + '" data-role="receiver" style="' + BIG + '">🎯 Receiver</button>') +
          (off ? '<span style="opacity:.6">🛡 not here</span>' : '<button data-a="addp" data-id="' + esc(A.id) + '" data-role="onlooker" style="' + BIG + '">👀 Onlooker</button>') + "</span></div>";
      }).join("") : '<div style="opacity:.65">' + (S.where === "studio" ? "Nobody near you." : "Nobody within 12 m.") + "</div>") +
        // 🎭 the cast's 3D characters who aren't here
        (L2.length ? '<div style="margin-top:5px;font-weight:700">🎭 Your 3D characters</div>' + L2.map(function (o) {
          var tag = o.state === "living" ? "living as " + o.living : o.state === "loading" ? "⏳ loading…" : o.state === "notloaded" ? "not in the city" : (o.busy ? "busy · " : "") + "not here · " + Math.round(o.d) + " m";
          var age = o.A ? Z.ageText(o.A) : "3D character", kid = !!o.kid, off = kid && S.romantic, can = o.state !== "living" && o.state !== "loading" && !o.busy;
          return '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 0;border-top:1px solid rgba(255,255,255,0.08)"><span>' + esc(o.name) + ' <span style="opacity:.6">· ' + esc(age) + " · " + esc(tag) + "</span>" + (kid ? " 🛡" : "") + "</span><span>" +
            (!can ? "" : (kid ? "" : '<button data-a="addc" data-c="' + esc(o.castId) + '" data-role="receiver" style="' + BIG + '">🎯 Receiver</button>') +
              (off ? '<span style="opacity:.6">🛡 not here</span>' : '<button data-a="addc" data-c="' + esc(o.castId) + '" data-role="onlooker" style="' + BIG + '">👀 Onlooker</button>')) + "</span></div>";
        }).join("") : "") + "</div>";
    }
    var m = M();
    if (m) {
      h += '<div style="margin-top:6px;padding:6px;border-radius:10px;background:rgba(92,225,255,0.08);border:1px solid rgba(92,225,255,0.25)">';
      h += "<div><b>" + roleIcon(m.role) + " " + esc(m.name) + '</b> <span style="opacity:.6;font-size:11px">' + esc(m.age || "") + (m.ref ? "" : " · nobody here: 👆 tap someone for this part") + "</span></div>";
      h += "<div>" + (m.kid ? "" : '<button data-a="role" data-role="receiver" style="' + BIG + (m.role === "receiver" ? "background:rgba(224,69,123,0.85);" : "") + '">🎯 Receiver</button>') +
        '<button data-a="role" data-role="onlooker" style="' + BIG + (m.role === "onlooker" ? "background:rgba(224,69,123,0.85);" : "") + '">👀 Onlooker</button><button data-a="drop" style="' + BIG + '">✖ Remove</button></div>';
      if (m.kid) h += '<div style="font-size:11px;opacity:.8;margin-top:3px">🛡 A child: stays where they are, and only reacts (look, hands to face, step back, flinch, run away). Never a Receiver.</div>';
      else {
        h += '<div style="font-size:12px;margin-top:3px">Faces: ' + [["to", "the Doer"], ["away", "away"], ["same", "same way"]].map(function (f) { return '<button data-a="face" data-f="' + f[0] + '" style="' + BIG + ((m.face || "to") === f[0] ? "background:rgba(224,69,123,0.85);" : "") + '">' + f[1] + "</button>"; }).join("") + "</div>" +
          '<div><button data-a="arm" style="' + BIG + '">🤝 Face each other, arm\'s length</button>' +
          (S.where === "studio" ? '<button data-a="drag" style="' + BIG + (S.drag ? "background:rgba(39,120,90,0.95);" : "") + '">✋ ' + (S.drag ? "Drag them on the floor…" : "Move person") + "</button>" : "") + "</div>";
      }
      if (m.role === "onlooker") {
        h += '<div style="font-size:12px;margin-top:4px"><b>🎭 Ready reaction</b>' + (m.react || []).map(function (r, ri) {
          var q = S.markers.filter(function (x) { return x.id === r.m; })[0], R = Z.REACTS[m.kid ? Z.kidSafe(r.kind) : r.kind];
          return '<div style="display:flex;justify-content:space-between;align-items:center">' + (R ? R.label : esc(r.kind)) + " at " + (q ? "📍 " + esc(q.name) : "the start") + '<button data-a="unreact" data-ri="' + ri + '" style="' + BTN + '">🗑</button></div>';
        }).join("") +
          '<div>' + sel("rmk", "", mkOpts("the start")) + " " + sel("rkind", "", reactOpts(m.kid).filter(function (q) { return !/^r_/.test(q[0]); })) + '<button data-a="addreact" style="' + BIG + '">＋ Add</button></div></div>';
      }
      h += "</div>";
    }
    return h + "</div>";
  }
  function markersHtml() {
    if (!S.cast.length && !S.markers.length) return "";
    var hasR = receivers().length > 0;
    var h = '<div style="' + BOX + '"><b>📍 Markers & events</b> <span style="font-size:11px;opacity:.65">named moments on the timeline</span>';
    S.markers.forEach(function (q) {
      h += '<div style="margin-top:5px;padding:6px;border-radius:10px;background:rgba(255,210,74,0.08);border:1px solid rgba(255,210,74,0.3)">' +
        '<div style="display:flex;gap:4px;align-items:center"><input data-a2="mkname" data-id="' + q.id + '" value="' + esc(q.name) + '" maxlength="20" style="width:90px;padding:5px;border-radius:8px;border:0">' +
        '<button data-a="gomk" data-id="' + q.id + '" style="' + BIG + '">⏱ ' + (+q.t).toFixed(2) + ' s</button><button data-a="mkhere" data-id="' + q.id + '" style="' + BIG + '" title="Move it to the time now">⇥ Here</button><button data-a="delmk" data-id="' + q.id + '" style="' + BIG + '">🗑</button></div>';
      S.events.filter(function (ev) { return ev.marker === q.id; }).forEach(function (ev) {
        h += '<div style="font-size:12px;margin-top:4px;padding:4px 6px;border-radius:8px;background:rgba(255,255,255,0.06)"><div style="display:flex;justify-content:space-between;align-items:center"><b>' + EVL[ev.type] + "</b>" +
          sel("evwho", ev.who || "", whoOpts(ev.type), ' data-ev="' + ev.id + '"') + '<button data-a="delev" data-ev="' + ev.id + '" style="' + BTN + '">🗑</button></div>';
        if (ev.type === "hit") h += '<label style="display:block">Knock back <b>' + (+ev.knock || 0).toFixed(1) + '</b><input type="range" data-a2="evnum" data-f="knock" data-ev="' + ev.id + '" min="0" max="4" step="0.1" value="' + (+ev.knock || 0) + '" style="width:100%"></label>' +
          '<label style="display:block">Damage <b>' + (+ev.damage || 0).toFixed(0) + '</b><input type="range" data-a2="evnum" data-f="damage" data-ev="' + ev.id + '" min="0" max="50" step="1" value="' + (+ev.damage || 0) + '" style="width:100%"></label>';
        if (ev.type === "grab") h += sel("evsel", ev.part || "whole", Object.keys((LVS.ActionStudio && LVS.ActionStudio.PARTS) || { whole: { label: "Whole body" } }).map(function (k) { return [k, LVS.ActionStudio.PARTS[k].label]; }), ' data-f="part" data-ev="' + ev.id + '"') +
          " " + sel("evsel", ev.hand || "R", [["R", "Right hand"], ["L", "Left hand"]], ' data-f="hand" data-ev="' + ev.id + '"');
        if (ev.type === "release") h += '<label style="display:block">Push <b>' + (+ev.push || 0).toFixed(1) + '</b><input type="range" data-a2="evnum" data-f="push" data-ev="' + ev.id + '" min="0" max="8" step="0.1" value="' + (+ev.push || 0) + '" style="width:100%"></label>';
        if (ev.type === "react") h += sel("evsel", ev.clip || "r_flinch", reactOpts(false), ' data-f="clip" data-ev="' + ev.id + '"');
        h += "</div>";
      });
      h += '<div>' + ["hit", "grab", "release", "react"].filter(function (k) { return hasR || k === "react"; }).map(function (k) { return '<button data-a="addev" data-type="' + k + '" data-id="' + q.id + '" style="' + BIG + '">' + EVL[k] + "</button>"; }).join("") + "</div></div>";
    });
    h += '<div><button data-a="addmk" style="' + BIG + 'background:rgba(255,210,74,0.85);color:#111">📍 Marker at ' + S.t.toFixed(2) + " s</button></div>";
    if (S.cast.length) {
      h += '<div style="font-size:12px;margin-top:6px"><label><input type="checkbox" data-a2="crowd"' + (S.crowd.on ? " checked" : "") + "> 👥 Everyone nearby reacts</label>" +
        (S.crowd.on ? '<div>at ' + sel("crowdm", S.crowd.m || "", mkOpts("the start")) + '<label style="display:block">within <b>' + (+S.crowd.r).toFixed(0) + ' m</b><input type="range" data-a2="crowdr" min="2" max="20" step="1" value="' + S.crowd.r + '" style="width:100%"></label></div>' : "") +
        '<label style="display:block;margin-top:3px"><input type="checkbox" data-a2="romantic"' + (S.romantic ? " checked" : "") + "> 💞 Romantic (never with children)</label>" +
        '<label style="display:block"><input type="checkbox" data-a2="npc"' + (S.npc ? " checked" : "") + "> 🤖 Others may do it too (AI people)</label>" +
        '<label style="display:block"><input type="checkbox" data-a2="auto"' + (S.auto ? " checked" : "") + "> 🎲 People do it by themselves now and then</label></div>";
    }
    return h + "</div>";
  }
  function render() {
    if (!panel || !open) return;
    var KK = sorted(K()), sc = panel.scrollTop, m = M();
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:15px">🎞 Keyframe Studio</b><span><button data-a="info" data-model-info="1" title="Model details and your notes (.txt)" style="' + BTN + '">ℹ Info</button><button data-a="close" style="' + BTN + '">✕</button></span></div>' +
      '<div style="opacity:.7;font-size:11px;margin-bottom:6px">Pose with the sliders, ◆ set a key, move along the timeline, pose again, ◆ again. ▶ plays it. 🫳 Stretch makes a limb elastic.' +
      (keyGroups().length ? ' 🔑 This model\'s own shape keys (all of them, by their own names) are sliders too, keyed with the pose.' : '') + '</div>';
    h += sceneHtml();
    // timeline
    h += '<div style="margin-top:6px;padding:7px 8px;border-radius:12px;background:rgba(255,255,255,0.06)">' +
      '<div style="display:flex;align-items:center;gap:6px;font-size:12px">Length <input data-a2="dur" type="number" min="0.3" max="12" step="0.1" value="' + S.dur + '" style="width:60px;padding:3px;border-radius:6px"> s' +
      ' <label><input type="checkbox" data-a2="loop"' + (S.loop ? " checked" : "") + '> loop</label></div>' +
      (S.markers.length ? '<div style="position:relative;height:14px;margin:4px 2px 0">' + S.markers.map(function (q) {
        return '<span data-a="gomk" data-id="' + q.id + '" title="' + esc(q.name) + '" style="position:absolute;left:calc(' + (q.t / S.dur * 100) + '% - 5px);top:0;cursor:pointer;color:#ffd24a;font-size:11px;white-space:nowrap">▼<span style="font-size:9px">' + esc(q.name.slice(0, 8)) + "</span></span>";
      }).join("") + "</div>" : "") +
      '<div style="position:relative;height:16px;margin:6px 2px 0">' + KK.map(function (k) {
        return '<span data-a="goto" data-t="' + k.t + '" title="' + k.t.toFixed(2) + ' s" style="position:absolute;left:calc(' + (k.t / S.dur * 100) + '% - 6px);top:0;cursor:pointer;color:' + (Math.abs(k.t - S.t) < 0.02 ? "#ffd24a" : "#ff4fa3") + '">◆</span>';
      }).join("") + '</div>' +
      '<input data-a2="time" type="range" min="0" max="' + S.dur + '" step="0.01" value="' + S.t + '" style="width:100%">' +
      '<div style="font-size:12px;display:flex;justify-content:space-between"><span>⏱ <b data-tnow>' + S.t.toFixed(2) + '</b> s · ' + KK.length + ' key' + (KK.length === 1 ? "" : "s") + (m ? " · " + esc(m.name) : "") + '</span></div>' +
      (m && m.kid ? "" : '<div><button data-a="key" style="' + BTN + 'background:rgba(255,79,163,0.85)">◆ Set key here</button>' +
      '<button data-a="unkey" style="' + BTN + '">✖ Key</button>') +
      '<button data-a="play" style="' + BTN + (S.play ? "background:rgba(39,120,90,0.95);" : "") + '">' + (S.play ? "⏸ Pause" : "▶ Play") + '</button>' + (m && m.kid ? "" : '</div>') +
      (m && m.kid ? "" : '<div><button data-a="restpose" style="' + BTN + '">⟲ Stand</button><button data-a="mirror" style="' + BTN + '">🪞 Left → right</button><button data-a="new" style="' + BTN + '">' + (m ? "🆕 Clear track" : "🆕 New") + "</button></div>") + "</div>";
    // sliders (of whoever is being posed)
    var cur = C();
    allGroups().forEach(function (g) {
      var on = !!S.openG[g[0]];
      h += '<div style="margin-top:6px;padding:6px 8px;border-radius:12px;background:rgba(255,255,255,0.05)"><div data-a="grp" data-g="' + esc(g[0]) + '" style="cursor:pointer;font-weight:700">' + (on ? "▾ " : "▸ ") + g[0] + '</div>';
      if (on) g[1].forEach(function (c) {
        if (c[5] === "lost") {        // 🔑 left out of the model to save memory: nothing to move
          h += '<div style="font-size:12px;margin-top:3px;opacity:0.4" title="This shape key is in the model\'s file but was not loaded, to save memory on this device"><span>' + c[1] + ' <i>(not loaded: memory)</i></span>' +
            '<input type="range" disabled min="0" max="1" step="0.01" value="0" style="width:100%;pointer-events:none"></div>';
          return;
        }
        var v = c[0] === "@d" ? num(cur[c[0]], 1.5) : val(cur, c[0]);
        h += '<div style="font-size:12px;margin-top:3px"><div style="display:flex;align-items:center;gap:4px"><span style="flex:1">' + c[1] + ' <b data-lb="' + esc(c[0]) + '">' + fmt(c[0], v) + '</b></span>' +
          '<button data-a="nudge" data-ch="' + esc(c[0]) + '" data-d="-1" style="' + NUD + '">−</button><button data-a="nudge" data-ch="' + esc(c[0]) + '" data-d="1" style="' + NUD + '">＋</button></div>' +
          '<input type="range" data-ch="' + esc(c[0]) + '" min="' + slEnd(c, 2) + '" max="' + slEnd(c, 3) + '" step="' + stepOf(c[0]) + '" value="' + toSl(c[0], v) + '" style="width:100%"></div>';
      });
      h += '</div>';
    });
    h += markersHtml();
    // save / open
    var saved = store(), ids = Object.keys(saved);
    h += '<div style="margin-top:8px;padding:7px 8px;border-radius:12px;background:rgba(255,255,255,0.06)">' +
      '<input data-a2="name" placeholder="Name (e.g. Elastic punch)" value="' + esc(S.name) + '" maxlength="40" style="width:100%;box-sizing:border-box;padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:#24202f;color:#fff">' +
      '<button data-a="save" style="' + BTN + 'width:100%;margin-top:6px;background:#5ce1ff;color:#111;border:none;min-height:36px">💾 ' + (S.editId ? "Save changes to the action" : S.cast.length ? "Save as a scene action" : "Save as an action") + '</button>' +
      (ids.length ? '<div style="font-size:12px;margin-top:6px">📂 Open <select data-a2="openid" style="max-width:200px"><option value="">—</option>' + ids.map(function (id) {
        var A = LVS.ActionStudio && LVS.ActionStudio.get ? LVS.ActionStudio.get(id) : null;
        return '<option value="' + esc(id) + '">' + (saved[id].scene ? "👥 " : "") + esc(A ? A.name : saved[id].name || id) + '</option>';
      }).join("") + '</select></div>' : '') +
      '<div style="font-size:11px;opacity:.65;margin-top:4px">Saved actions are in 🤝 Action Studio: put them on A / B / X / Y, add pins, grabs and hits.</div></div>';
    panel.innerHTML = h; panel.scrollTop = sc;
  }
  function setT(t) {
    S.t = Math.max(0, Math.min(S.dur, t));
    if (!S.play) { S.cur = at(S.t); S.cast.forEach(function (m) { if (m.keys.length) m.cur = atM(m, S.t); }); }
  }
  function onClick(e) {
    var b = e.target.closest("[data-a]"); if (!b) return;
    var a = b.dataset.a, m = M();
    if (a === "close") { toggle(false); return; }
    if (a === "info") { if (LVS.ModelInfo) LVS.ModelInfo.open(LVS.ModelInfo.player()); return; }
    if (a === "grp") { S.openG[b.dataset.g] = !S.openG[b.dataset.g]; render(); return; }
    if (a === "nudge") {                                            // ± a small step, for the fine places a finger can't hit
      var ch = b.dataset.ch, R = RANGE[ch] || [-PI, PI], c0 = C(), v0 = ch === "@d" ? num(c0[ch], 1.5) : val(c0, ch);
      c0[ch] = +Math.max(R[0], Math.min(R[1], v0 + nudgeOf(ch) * (+b.dataset.d || 1))).toFixed(4); S.play = false;
      var box = b.parentNode.parentNode, inp = box.querySelector("input[data-ch]"), lb = box.querySelector("b");
      if (inp) inp.value = toSl(ch, c0[ch]); if (lb) lb.textContent = fmt(ch, c0[ch]);
      return;
    }
    if (a === "goto") { S.play = false; setT(+b.dataset.t); render(); return; }
    if (a === "key") {
      if (m && m.kid) return;
      var cur = C();
      setK(K().filter(function (k) { return Math.abs(k.t - S.t) > 0.02; }));
      K().push({ t: +S.t.toFixed(3), v: Object.assign({}, cur) });
      toast("◆ Key at " + S.t.toFixed(2) + " s" + (m ? " · " + m.name : "")); render(); return;
    }
    if (a === "unkey") { var n0 = K().length; setK(K().filter(function (k) { return Math.abs(k.t - S.t) > 0.02; })); if (K().length === n0) toast("No key at this time"); render(); return; }
    if (a === "play") { S.play = !S.play; if (!S.play) setT(S.t); else if (!S.keys.length && !S.cast.some(function (q) { return q.keys.length || q.react.length; })) { S.play = false; toast("Set a key or two first"); } render(); return; }
    if (a === "restpose") { var keep = {}; Object.keys(C()).forEach(function (k) { if (k.charAt(0) === "@") keep[k] = C()[k]; }); if (m) m.cur = Object.assign(rest(), keep); else S.cur = rest(); render(); return; }
    if (a === "mirror") {
      var c = C();
      [["uArmLX", "uArmRX", 1], ["uArmLZ", "uArmRZ", -1], ["fArmLX", "fArmRX", 1], ["handL", "handR", 1], ["fingL", "fingR", 1], ["sArmL", "sArmR", 1],
        ["thLX", "thRX", 1], ["thLZ", "thRZ", -1], ["shLX", "shRX", 1], ["footLX", "footRX", 1], ["sLegL", "sLegR", 1],
        ["fArmLY", "fArmRY", -1], ["fArmLZ", "fArmRZ", -1], ["thLY", "thRY", 1], ["shLY", "shRY", 1], ["thumbL", "thumbR", 1], ["thumbSpreadL", "thumbSpreadR", 1]].forEach(function (q) {
        if (XCH.indexOf(q[0]) >= 0 && c[q[0]] === undefined) { delete c[q[1]]; return; }
        c[q[1]] = (c[q[0]] || 0) * q[2];
      });
      Object.keys(c).forEach(function (k) { if (/^k:.*_L$/.test(k)) c[k.replace(/_L$/, "_R")] = c[k]; });
      render(); return;
    }
    if (a === "new") {
      if (m) { if (m.keys.length && !confirm("Clear " + m.name + "'s keys?")) return; m.keys = []; render(); return; }
      if ((S.keys.length || S.cast.length) && !confirm("Start a new animation? Keys you haven't saved are lost.")) return;
      S.keys = []; S.t = 0; S.play = false; S.cur = rest(); S.editId = null; S.name = ""; loadScene(null); render(); return;
    }
    if (a === "save") { saveAction(); return; }
    // 👥 the scene
    var Z = SC(); if (!Z) return;
    if (a === "pick") { S.sel = +b.dataset.i; if (S.sel >= S.cast.length) S.sel = -1; if (!M() || M().kid) S.drag = false; render(); return; }
    if (a === "adding") { S.adding = !S.adding; render(); return; }
    if (a === "tap") { S.tap = !S.tap; if (S.tap) toast("👆 Tap a person in the city", 2200); render(); return; }
    if (a === "addp") { var A = Z.byId(b.dataset.id); if (A && addMember(A, b.dataset.role)) { S.adding = false; } render(); return; }
    if (a === "addc") { addCast(b.dataset.c, b.dataset.role); return; }
    if (a === "where") { setWhere(b.dataset.w); render(); return; }
    if (a === "view") { homeView(); return; }
    if (a === "drop") { if (S.sel >= 0) dropMember(S.sel); render(); return; }
    if (a === "role" && m) { if (b.dataset.role === "receiver" && m.kid) { toast("🛡 A child can only watch"); return; } m.role = b.dataset.role; if (m.role === "receiver" && !m.keys.length && (m.cur["@d"] || 0) > 2) { m.cur["@d"] = 0.75; m.cur["@a"] = 0; } render(); return; }
    if (a === "face" && m) { m.face = b.dataset.f; render(); return; }
    if (a === "drag") { S.drag = !S.drag; if (S.drag) toast("✋ Drag " + (m ? m.name : "them") + " on the floor with one finger", 2200); render(); return; }
    if (a === "arm" && m && !m.kid) { m.face = "to"; m.cur["@d"] = 0.75; m.cur["@a"] = 0; m.cur["@f"] = 0; m.keys.forEach(function (k) { k.v["@d"] = 0.75; k.v["@a"] = 0; k.v["@f"] = 0; }); toast("🤝 Face to face, at arm's length"); render(); return; }
    if (a === "addreact" && m) {
      var rm = panel.querySelector('[data-a2="rmk"]'), rk = panel.querySelector('[data-a2="rkind"]');
      var kind = rk ? rk.value : "gasp"; if (m.kid) kind = Z.kidSafe(kind);
      m.react.push({ m: rm ? rm.value : "", kind: kind }); render(); return;
    }
    if (a === "unreact" && m) { m.react.splice(+b.dataset.ri, 1); render(); return; }
    if (a === "addmk") { var nm = S.markers.length ? "moment " + (S.markers.length + 1) : "impact"; S.markers.push({ id: uid("k"), name: nm, t: +S.t.toFixed(2) }); if (!S.crowd.m) S.crowd.m = S.markers[0].id; render(); return; }
    if (a === "gomk") { var q = S.markers.filter(function (x) { return x.id === b.dataset.id; })[0]; if (q) { S.play = false; setT(q.t); render(); } return; }
    if (a === "mkhere") { var q2 = S.markers.filter(function (x) { return x.id === b.dataset.id; })[0]; if (q2) { q2.t = +S.t.toFixed(2); render(); } return; }
    if (a === "delmk") { S.markers = S.markers.filter(function (x) { return x.id !== b.dataset.id; }); S.events = S.events.filter(function (ev) { return ev.marker !== b.dataset.id; }); render(); return; }
    if (a === "addev") {
      var ev = { id: uid("e"), type: b.dataset.type, marker: b.dataset.id, who: "" };
      if (ev.type === "hit") { ev.damage = 0; ev.knock = 1; }
      if (ev.type === "grab") { ev.hand = "R"; ev.part = "whole"; }
      if (ev.type === "release") { ev.push = 1.5; ev.fall = false; }
      if (ev.type === "react") ev.clip = "r_stagger";
      S.events.push(ev); render(); return;
    }
    if (a === "delev") { S.events = S.events.filter(function (x) { return x.id !== b.dataset.ev; }); render(); return; }
  }
  function evOf(id) { return S.events.filter(function (x) { return x.id === id; })[0]; }
  function onInput(e) {
    var t = e.target;
    if (t.dataset.ch) {
      var nv = fromSl(t.dataset.ch, +t.value);
      C()[t.dataset.ch] = nv; S.play = false;
      var lb = t.parentNode.querySelector("b"); if (lb) lb.textContent = fmt(t.dataset.ch, nv);
      return;
    }
    var a = t.dataset.a2; if (!a) return;
    if (a === "time") { S.play = false; setT(+t.value); var tn = panel.querySelector("[data-tnow]"); if (tn) tn.textContent = S.t.toFixed(2); if (e.type === "change") render(); else liveSliders(); return; }
    if (a === "dur") {
      var d = Math.max(0.3, Math.min(12, +t.value || 2)); var k = d / S.dur;
      S.keys.forEach(function (q) { q.t = +(q.t * k).toFixed(3); });
      S.cast.forEach(function (m) { m.keys.forEach(function (q) { q.t = +(q.t * k).toFixed(3); }); });
      S.markers.forEach(function (q) { q.t = +(q.t * k).toFixed(3); });
      S.dur = d; S.t = Math.min(S.t * k, d); if (e.type === "change") render(); return;
    }
    if (a === "loop") { S.loop = t.checked; return; }
    if (a === "name") { S.name = t.value; return; }
    if (a === "openid" && t.value && e.type === "change") { openSaved(t.value); return; }
    if (a === "mkname") { var q = S.markers.filter(function (x) { return x.id === t.dataset.id; })[0]; if (q) q.name = String(t.value).slice(0, 20) || q.name; if (e.type === "change") render(); return; }
    if (a === "evwho" || a === "evsel" || a === "evnum") {
      var ev = evOf(t.dataset.ev); if (!ev) return;
      if (a === "evwho") ev.who = t.value; else ev[t.dataset.f] = a === "evnum" ? +t.value : t.value;
      if (a === "evnum") { var lb2 = t.parentNode.querySelector("b"); if (lb2) lb2.textContent = (+t.value).toFixed(t.dataset.f === "damage" ? 0 : 1); }
      return;
    }
    if (a === "crowd") { S.crowd.on = t.checked; if (!S.crowd.m && S.markers[0]) S.crowd.m = S.markers[0].id; render(); return; }
    if (a === "crowdm") { S.crowd.m = t.value; return; }
    if (a === "crowdr") { S.crowd.r = +t.value; var lb3 = t.parentNode.querySelector("b"); if (lb3) lb3.textContent = (+t.value).toFixed(0) + " m"; return; }
    if (a === "romantic") {
      S.romantic = t.checked;
      if (S.romantic) for (var i = S.cast.length - 1; i >= 0; i--) if (!KIDS.mayBeInScene(S.cast[i].kid, true)) {   // 🛡 js/00c-children.js
        toast("🛡 Children left the scene: it's romantic"); dropMember(i); }
      render(); return;
    }
    if (a === "npc") { S.npc = t.checked; return; }
    if (a === "auto") { S.auto = t.checked; return; }
  }
  // scrubbing: the sliders follow the in-between pose without a full redraw
  function liveSliders() {
    var c = C();
    panel.querySelectorAll("input[data-ch]").forEach(function (inp) { var ch = inp.dataset.ch, v = ch === "@d" ? num(c[ch], 1.5) : val(c, ch); inp.value = toSl(ch, v); var lb = inp.parentNode.querySelector("b"); if (lb) lb.textContent = fmt(ch, v); });
  }
  function saveAction() {
    var A = LVS.ActionStudio; if (!A || !A.create) { toast("The Action Studio isn't here"); return; }
    if (!S.keys.length) S.keys.push({ t: 0, v: Object.assign({}, S.cur) });
    var clip = bake(), name = (S.name || "").trim() || "Hand-made " + (Object.keys(store()).length + 1), act = S.editId && A.get(S.editId);
    if (!act) act = A.create(name); else A.rename(act.id, name);
    A.setClip(act.id, clip);
    var scene = sceneOf();
    var all = store(); all[act.id] = { name: name, keys: S.keys, dur: S.dur, loop: S.loop }; if (scene) all[act.id].scene = scene; setStore(all);
    // 👥 the people, their places and the events on markers go with the action (js/06n-actionstudio.js setScene)
    if (A.setScene && (scene || (act.scene))) A.setScene(act.id, scene, scene ? S.events : []);
    S.editId = act.id; S.name = name;
    if (LVS.FightPad && LVS.FightPad.sync) try { LVS.FightPad.sync(); } catch (e) {}
    toast("💾 “" + name + "” is in " + (scene ? "🎬 Actions as a 👥 scene" : "🤝 Your actions") + " — put it on A / B / X / Y there", 2600); render();
  }
  function openSaved(id) {
    var o = store()[id]; if (!o) return;
    S.keys = JSON.parse(JSON.stringify(o.keys || [])); S.dur = o.dur || 2; S.loop = o.loop !== false; S.editId = id; S.name = o.name || ""; S.t = 0; S.play = false; S.cur = at(0);
    var act = LVS.ActionStudio && LVS.ActionStudio.get ? LVS.ActionStudio.get(id) : null;
    loadScene(o.scene || (act && act.scene) || null, act);
    render();
  }
  function tick() {
    var now = performance.now(), dt = Math.min(0.1, (now - (tick.last || now)) / 1000); tick.last = now;
    if (!open) return;
    if (S.cast.length) { relinkT -= dt; if (relinkT <= 0) { relinkT = 1; if (S.cast.some(function (m) { return !m.h || m.h.done; })) { relink(); } } studioTick(dt); }
    if (!S.play) return;
    S.t += dt;
    if (S.t > S.dur) { if (S.loop) S.t = S.t % S.dur; else { S.t = S.dur; S.play = false; render(); } }
    var r = panel && panel.querySelector('input[data-a2="time"]'); if (r) r.value = S.t;
    var tn = panel && panel.querySelector("[data-tnow]"); if (tn) tn.textContent = S.t.toFixed(2);
  }
  var relinkT = 0;
  function toggle(on) {
    open = on === undefined ? !open : !!on;
    if (open && !panel) {
      panel = document.createElement("div"); panel.id = "key-studio";
      panel.addEventListener("click", onClick); panel.addEventListener("input", onInput); panel.addEventListener("change", onInput);
      ["pointerdown", "touchstart", "keydown", "keyup", "wheel"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
      document.body.appendChild(panel);
      window.addEventListener("pointerdown", onTap, true);
    }
    if (panel) { panel.style.cssText = css(); panel.style.display = open ? "block" : "none"; }
    if (open) { relink(); showStage(S.where === "studio"); render(); }
    else { showStage(false); releaseAll(); S.tap = false; }
  }
  function init(state) { st = state; (function loop() { tick(); requestAnimationFrame(loop); })(); }
  return { init: init, toggle: toggle, isOpen: function () { return open; }, pose: pose, bake: bake, state: function () { return S; }, _at: at, _save: saveAction,
    _add: function (x, role) { var Z = SC(), A = Z && Z.actor(x); var m = A ? addMember(A, role) : null; render(); return m; }, _open: openSaved, _render: render, _where: function (w) { setWhere(w); render(); }, _addCast: addCast };
})();
