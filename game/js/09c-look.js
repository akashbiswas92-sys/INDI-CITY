/* =====================================================================
   MODULE 9c: 🪞 LOOK STUDIO — a different look from the same body
   (🎛 Studios → 🪞 Look Studio; for the character you play)
   ---------------------------------------------------------------------
   Works on any body the game can rig: the built-in bodies (js/06a-bodies.js:
   man, woman, boy, girl, Zara, Naina, Carol, …), the cast (js/06c-cast.js)
   and every model you load yourself (its own skeleton or the auto-rig: the
   game's rig always has the same numbered bones, js/07-autorigger.js).

   - Body: height, legs, arms, neck, shoulders, head size (the bones get
     longer or shorter: the rest pose is moved, the feet stay on the ground,
     every animation still plays), build thin ↔ heavy and muscle (the skin is
     pushed in or out by region, using the skin weights: belly and waist,
     arms, thighs and calves, cheeks, chin and neck).
   - Face: width, jaw, chin, cheekbones, forehead. Eyes, nose, mouth: size,
     width, up or down, eyes apart, fuller lips. Smooth, soft-edged changes
     around each place; the eyeballs, teeth and tongue move and size with it
     as whole pieces.
   - Age: lines (forehead, the corners of the eyes, smile lines, the neck)
     drawn into the skin's lighting on the face and neck only, the cheeks
     sag a little, the skin a little duller, the hair greys.
   - Colours: skin tone (12 from very light to very deep, or any colour),
     undertone (warm, cool, olive), sun tan, blush; hair colour and how grey;
     eye colour (the iris only). The skin keeps its own detail: its texture
     is moved to the new tone (multiplied in the shader), not painted over.
     Only skin materials: never hair, eyes, teeth, nails or clothes. On a
     loaded model the studio guesses which materials are skin (by name, else
     the biggest mesh): tick boxes correct it.
   - Where the face is: found by itself (the eye meshes or two dark bands,
     the nose tip = the front-most point of the head, the teeth); else, or to
     correct it, 📍 Mark the face: tap the eyes, the nose tip, the mouth, the
     chin. Kept per model.
   - Worked out once when the look changes (a copy of the meshes, shape keys
     included, so expressions and lip shapes still move): walking about costs
     nothing more. The look comes first, then ➕ Add object's objects
     (js/09b-modelparts.js) are put on the new shape.
   - 🎲 Random look. The city's people get looks of their own too, from the
     same bodies: a few shapes per body worked out once and shared, their own
     undertone and, with age, lines in the skin (always the same for the same
     person).

   🛡 CHILDREN (a hard rule): who wears the body decides, every time a look is
   put on (a look saved for a grown-up is cut down again on a child). A child
   (under 18, a child's body or a child's life: the checks of
   js/09b-modelparts.js) gets: an age only within their own years (no lines,
   no grey), a height only within normal heights for their age, no change of
   proportions (legs, arms, neck, shoulders, head), no shaping of any body
   region and no muscle, only a gentle overall build, gentler face changes,
   no fuller lips and no blush. Grown-ups: never younger-looking than 18,
   never shorter than 1.45 m, a head never more than a little bigger, legs
   never much shorter, so no child's proportions.

   Saved on this device in localStorage "lvs-looks": { looks: {<id>: look},
   marks: {<model id>: points}, skin: {<model id>: {material: true|false}},
   crowd: true|false }. <id> is a character (res:<resident id>) or a model
   id as in js/08d-modelinfo.js (body:hero, body:zara, cast:c…): the model's
   look is also worn by its cast character and, when "the people wearing this
   body too" is ticked, by the city's people in it. ☁️ Save to cloud takes it
   (every lvs-… entry: src/online.js, ONLINE.md).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.Look = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js (section 4: looks)
  var KEY = "lvs-looks";
  var st = null;
  function S() { return st || (LVS.State && LVS.State.state) || null; }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function warn(m, e) { if (window.console) console.warn("Look: " + m, e && e.message ? e.message : e); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sm01(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function seeded(seed) { var s = seed; return function () { s += 1; return rf(s * 1.37 + 0.11); }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------------- what a look holds ---------------- */
  // [key, neutral, label, min, max, step, group, kind]  kind: "f" factor (×), "s" signed (−1…1), "u" 0…1
  var SL = [
    ["height", 1, "Height", 0.85, 1.15, 0.005, "body", "f"],
    ["legs", 1, "Legs longer / shorter", 0.9, 1.1, 0.005, "body", "f"],
    ["arms", 1, "Arms longer / shorter", 0.9, 1.1, 0.005, "body", "f"],
    ["neck", 1, "Neck", 0.8, 1.25, 0.01, "body", "f"],
    ["shoulders", 1, "Shoulders wider / narrower", 0.85, 1.2, 0.005, "body", "f"],
    ["head", 1, "Head size", 0.9, 1.08, 0.005, "body", "f"],
    ["fat", 0, "Build: thin ↔ heavy", -1, 1, 0.02, "build", "s"],
    ["muscle", 0, "Muscle", 0, 1, 0.02, "build", "u"],
    ["belly", 0, "Belly & waist", -1, 1, 0.02, "build", "s"],
    ["armsFat", 0, "Arms (flesh)", -1, 1, 0.02, "build", "s"],
    ["legsFat", 0, "Thighs & calves", -1, 1, 0.02, "build", "s"],
    ["faceFat", 0, "Cheeks, chin & neck", -1, 1, 0.02, "build", "s"],
    ["faceW", 0, "Face width", -1, 1, 0.02, "face", "s"],
    ["jaw", 0, "Jaw wider / narrower", -1, 1, 0.02, "face", "s"],
    ["chin", 0, "Chin longer / shorter", -1, 1, 0.02, "face", "s"],
    ["cheeks", 0, "Cheekbones", -1, 1, 0.02, "face", "s"],
    ["forehead", 0, "Forehead", -1, 1, 0.02, "face", "s"],
    ["eyeSize", 0, "Eyes: size", -1, 1, 0.02, "eyes", "s"],
    ["eyeW", 0, "Eyes: width", -1, 1, 0.02, "eyes", "s"],
    ["eyeY", 0, "Eyes: down ↔ up", -1, 1, 0.02, "eyes", "s"],
    ["eyeGap", 0, "Eyes: closer ↔ apart", -1, 1, 0.02, "eyes", "s"],
    ["noseSize", 0, "Nose: size", -1, 1, 0.02, "nose", "s"],
    ["noseW", 0, "Nose: width", -1, 1, 0.02, "nose", "s"],
    ["noseY", 0, "Nose: down ↔ up", -1, 1, 0.02, "nose", "s"],
    ["mouthSize", 0, "Mouth: size", -1, 1, 0.02, "mouth", "s"],
    ["mouthW", 0, "Mouth: width", -1, 1, 0.02, "mouth", "s"],
    ["mouthY", 0, "Mouth: down ↔ up", -1, 1, 0.02, "mouth", "s"],
    ["lips", 0, "Lips: thinner ↔ fuller", -1, 1, 0.02, "mouth", "s"],
    ["grey", 0, "More grey hair", 0, 1, 0.02, "age", "u"],
    ["tan", 0, "Sun tan", 0, 1, 0.02, "colour", "u"],
    ["blush", 0, "Blush", 0, 1, 0.02, "colour", "u"]
  ];
  var SLK = {}; SL.forEach(function (s) { SLK[s[0]] = s; });
  var SHAPE_KEYS = SL.filter(function (s) { return s[6] !== "colour" && s[0] !== "grey"; }).map(function (s) { return s[0]; });
  function blank() { var L = {}; SL.forEach(function (s) { L[s[0]] = s[1]; }); L.age = null; L.skin = null; L.under = ""; L.hair = null; L.eye = null; return L; }
  function full(L) { var b = blank(); if (L) for (var k in L) if (L[k] !== undefined) b[k] = L[k]; return b; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }

  // skin tones, very light to very deep (sRGB)
  var TONES = [["#f6dcc8", "Very light"], ["#eccdb2", "Fair"], ["#e3b896", "Light"], ["#d6a47e", "Light wheat"], ["#c79069", "Wheatish"], ["#b67c55", "Medium"],
    ["#a26a45", "Tan"], ["#8b5737", "Brown"], ["#73452b", "Deep brown"], ["#5b3421", "Deep"], ["#432519", "Very deep"], ["#2e1a12", "Darkest"]];
  var UNDER = { "": [1, 1, 1], warm: [1.05, 1.0, 0.9], cool: [0.97, 0.99, 1.06], olive: [0.97, 1.04, 0.9] };
  var HAIRS = [["#0b0908", "Black"], ["#1c1410", "Soft black"], ["#2e1d14", "Dark brown"], ["#4a2f1f", "Brown"], ["#7a5236", "Light brown"], ["#6e2e1a", "Auburn"],
    ["#8a3518", "Henna"], ["#b08850", "Blonde"], ["#d8cfc0", "Platinum"], ["#9a9a98", "Grey"], ["#e8e6e0", "White"]];
  var EYES = [["#2a1a10", "Dark brown"], ["#5a3a1e", "Brown"], ["#7a6a30", "Hazel"], ["#3f6a3a", "Green"], ["#6f7f8a", "Grey"], ["#3a6aa8", "Blue"], ["#9a6a20", "Amber"], ["#0e0a08", "Black"]];

  /* ---------------- storage ---------------- */
  var cache = { raw: undefined, obj: null };
  function db() {
    var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw !== cache.raw || !cache.obj) {
      cache.raw = raw; var o = null; try { o = JSON.parse(raw || "null"); } catch (e) {}
      o = o && typeof o === "object" ? o : {};
      o.looks = o.looks || {}; o.marks = o.marks || {}; o.skin = o.skin || {}; if (o.crowd === undefined) o.crowd = true;
      cache.obj = o;
    }
    return cache.obj;
  }
  function writeDb(o) {
    try { var raw = JSON.stringify(o); localStorage.setItem(KEY, raw); cache.raw = raw; cache.obj = o; gen++; return true; }
    catch (e) { toast("Couldn't save: storage full", 2400); return false; }
  }
  var gen = 1;      // bumps when anything saved changes
  function saved(id) { var L = id && db().looks[id]; return L ? full(L) : null; }
  function setSaved(id, L) {
    var o = clone(db());
    if (L) { var out = {}, b = blank(); for (var k in L) if (L[k] !== b[k] && L[k] !== undefined) out[k] = L[k]; o.looks[id] = out; } else delete o.looks[id];
    return writeDb(o);
  }

  /* ---------------- 🛡 who wears the body ---------------- */
  var MP = function () { return LVS.ModelParts || null; };
  function ageOf(R) {
    if (!R) return null;
    var a = R.age;
    if (R.preview) return a === undefined || a === null ? null : +a;      // 👪 a person of the Citizens Studio's preview (js/06y-citizens.js)
    try { if (LVS.Society && LVS.Society.ageOf) { var a2 = LVS.Society.ageOf(R); if (a2 >= 0) a = a2; } } catch (e) {}
    return a === undefined || a === null || !isFinite(+a) ? null : +a;
  }
  function slotOf(modelId) { var m = /^body:(\w+)$/.exec(modelId || ""); return m && LVS.Bodies && LVS.Bodies.get ? LVS.Bodies.get(m[1]) : null; }
  // the same checks ➕ Add object uses (js/09b-modelparts.js): a child's body, a child's life, anyone under 18
  function childOf(modelId, src, person) { return KIDS.childForLook(modelId, src, person, ageOf); }   // (no ModelParts: careful by default)
  /* who: {modelId, src, person, rig}; → {child, age, lo, hi, h0} */
  function wearer(who) {
    var p = S() && S().player, person = who.person || null;
    if (who.kind === "player" && p && p.resident) person = p.resident;
    var child = childOf(who.modelId, who.src, person), age = ageOf(person), slot = slotOf(who.modelId);
    var info = { child: child, age: age, h0: who.rig ? standH(who.rig) : 1.7 };
    // 🛡 a child's age: within 2 years of their own, 3 to 17; a grown-up's 18 to 90 (js/00c-children.js)
    var A = child ? KIDS.childLookAges(age, slot) : KIDS.ADULT_LOOK_AGES;
    if (child) info.age = A.age;
    info.lo = A.lo; info.hi = A.hi;
    return info;
  }
  // normal heights by age (metres, about the 3rd to the 97th percentile, boys and girls together)
  // (the table and the child's limits: js/00c-children.js section 4)
  /* what the studio allows this wearer: [min, max] for each slider key, and the age range */
  function limits(info) {
    var lim = {};
    SL.forEach(function (s) { lim[s[0]] = [s[3], s[4]]; });
    return KIDS.lookLimits(lim, info);       // 🛡 a child: a child's height for their age, no change of proportions, gentle changes only (js/00c-children.js)
  }
  /* a look cut down to what this wearer may have (every time it is put on) */
  function clampLook(L0, info) {
    var L = full(L0), lim = limits(info);
    SL.forEach(function (s) { var k = s[0]; L[k] = clamp(num(L[k], s[1]), lim[k][0], lim[k][1]); });
    if (L.age !== null && L.age !== undefined && L.age !== "") L.age = clamp(Math.round(num(L.age, 30)), lim.age[0], lim.age[1]); else L.age = null;
    KIDS.lookAfterLimits(L, info);           // 🛡 a grown-up never gets a child's proportions; a child's age stays under 18 (js/00c-children.js)
    if (L.skin && !/^#[0-9a-f]{6}$/i.test(L.skin)) L.skin = null;
    if (L.hair && !/^#[0-9a-f]{6}$/i.test(L.hair)) L.hair = null;
    if (L.eye && !/^#[0-9a-f]{6}$/i.test(L.eye)) L.eye = null;
    if (!UNDER[L.under]) L.under = "";
    return L;
  }
  // what age does to a look (0…1 each): lines, sagging, duller skin, grey hair
  function ageFx(L, info) {
    var a = L.age;
    if (info.child || a === null || a === undefined) return { lines: 0, sag: 0, dull: 0, grey: info.child ? 0 : clamp(L.grey, 0, 1) };
    // (young: a little more glow in the skin; never a child's face or body)
    return { lines: sm01(32, 78, a), sag: sm01(42, 86, a), dull: sm01(40, 86, a) - 0.4 * (1 - sm01(18, 30, a)), grey: clamp(sm01(38, 72, a) + L.grey, 0, 1) };
  }

  /* ---------------- the body's meshes ---------------- */
  var EYE_RX = /eye|iris|pupil/i, NOT_EYE = /lash|brow|lid|shadow|liner|cornea/i, TEETH_RX = /teeth|tooth|gum/i, TONGUE_RX = /tongue/i;
  var HAIR_RX = /hair|bun|pony|braid|fringe|bang|plait|wig/i, NOT_HAIR = /tie|clip|band|pin/i;
  // beards, moustaches and brows: coloured as hair (their own shader: js/05h-inventory.js 🎒 kind "beard", or by name)
  var BEARD_RX = /beard|moustache|mustache|goatee|stubble|sideburn|brow(?!n)/i;
  var NOT_SKIN = /hair|bun|pony|braid|eye|iris|pupil|cornea|teeth|tooth|gum|tongue|lash|brow|nail|part|mouth|cloth|shirt|pant|trouser|dress|skirt|shoe|boot|sock|glove|hat|cap|jean|kurta|saree|bra|belt|bag|glass|jewel|ring|lens|tie/i;
  function matsOf(m) { return [].concat(m.material || []).filter(Boolean); }
  // (a body the game rigged keeps each mesh's own name in userData.meshName)
  function mname(m) { return m.name || (m.userData && m.userData.meshName) || ""; }
  function nameOf(m) { return mname(m) + " " + matsOf(m).map(function (q) { return q.name || ""; }).join(" "); }
  function rigMeshes(rig) {
    var out = [];
    rig.root.traverse(function (o) {
      if (!o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.skinIndex) return;
      if (o.userData.mpart || o.userData.noFace || o.userData.isWeightOverlay) return;
      if (rig.skeleton && o.skeleton && o.skeleton.bones[0] !== rig.skeleton.bones[0]) return;
      out.push(o);
    });
    return out;
  }
  function partOf(m) {
    var n = nameOf(m);
    if (m.userData.isCloth) return "cloth";
    var mn = mname(m), d = m.morphTargetDictionary ? Object.keys(m.morphTargetDictionary) : [];
    if (/cornea/i.test(n)) return "cornea";
    if (EYE_RX.test(n) && !NOT_EYE.test(mn) && !/face|body|head/i.test(mn)) return "eye";
    if (TEETH_RX.test(mn) || (TEETH_RX.test(n) && !/face|body/i.test(mn))) return "teeth";
    if (TONGUE_RX.test(mn)) return "tongue";
    // (no names: a small mesh whose only shape keys turn an eye)
    if (!mn && d.length && d.length <= 8 && d.every(function (k) { return /eye/i.test(k); })) return "eye";
    return "soft";
  }

  /* ---------------- 💪 a body's own build keys: Fat, Thin, Muscle ----------------
     Some bodies carry them (the N6 cast, a loaded model with them on its body), on the body and on
     every piece it came with. There the build slider and Muscle set those keys: one build b, Fat =
     b above 0, Thin = −b below it, Muscle on its own; the same on every mesh of the person, every
     frame after the animation (driveBuild). Each mesh's keys are found by name (a part keeps only the
     keys that move it). The whole-body fat and muscle push of the bake is off on the meshes with the
     keys (the regional sliders still push); game-made clothes without them are pushed out as before. */
  function hasBK(m) { var d = m && m.morphTargetDictionary; return !!(d && (d.Fat !== undefined || d.Thin !== undefined || d.Muscle !== undefined)); }
  // the meshes with the keys, found again every 2 s or so (pieces put on or taken off)
  function bkOf(rig, fresh) {
    var K = rig._lkBK, now = performance.now();
    if (K && !fresh && now < K.t) return K;
    var list = [], on = false;
    if (rig.root) rig.root.traverse(function (o) {
      if (!hasBK(o) || !o.morphTargetInfluences || o.userData.mpart || o.userData.isWeightOverlay) return;
      if (rig.skeleton && o.skeleton && o.skeleton.bones[0] !== rig.skeleton.bones[0]) return;
      list.push({ m: o, d: null, f: -1, t: -1, u: -1 });
      if (!o.userData.isCloth) on = true;          // (the body or a piece it came with: a garment from elsewhere alone doesn't count)
    });
    K = rig._lkBK = { on: on, list: on ? list : [], t: now + 1800 + Math.random() * 400 };
    return K;
  }
  var DRV = [];          // the bodies with the keys (found in update, every 0.3 s)
  function driveBuild() {
    for (var r = 0; r < DRV.length; r++) {
      var rig = DRV[r], K = rig._lkBK; if (!K || !K.on) continue;
      var L = rig._lkLook, b = L ? clamp(+L.fat || 0, -1, 1) : 0, mu = L ? clamp(+L.muscle || 0, 0, 1) : 0, f = b > 0 ? b : 0, t = b < 0 ? -b : 0;
      for (var j = 0; j < K.list.length; j++) {
        var e = K.list[j], m = e.m, d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
        if (!d || !inf) continue;
        if (e.d !== d) { e.d = d; e.f = d.Fat === undefined ? -1 : d.Fat; e.t = d.Thin === undefined ? -1 : d.Thin; e.u = d.Muscle === undefined ? -1 : d.Muscle; }
        if (e.f >= 0) inf[e.f] = f;
        if (e.t >= 0) inf[e.t] = t;
        if (e.u >= 0) inf[e.u] = mu;
      }
    }
  }

  /* ---------------- where the face is ---------------- */
  var V3 = function (x, y, z) { return new THREE.Vector3(x || 0, y || 0, z || 0); };
  function jointsOf(rig) {
    var sk = rig.skeleton, B = rig.bones, P = [], par = [], M = new THREE.Matrix4();
    for (var i = 0; i < B.length; i++) {
      var inv = sk && sk.boneInverses[i];
      if (inv) { M.copy(inv).invert(); P.push(V3().setFromMatrixPosition(M)); } else P.push(B[i].getWorldPosition(V3()));
      par.push(B.indexOf(B[i].parent));
    }
    return { P: P, par: par };
  }
  function headW(si, sw, i) { var w = 0; for (var c = 0; c < 4; c++) if (si[i * 4 + c] === 2) w += sw[i * 4 + c]; return w; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[s.length >> 1]; }
  /* landmarks of the body as it was made (its own bind space) */
  function landmarks(rig, meshes, marks) {
    var J = jointsOf(rig), neckY = J.P[2] ? J.P[2].y : 1.45, head = [], eyes = [], teeth = [];
    meshes.forEach(function (m) {
      var g = origGeo(m), P = g.attributes.position.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, kind = partOf(m), n = P.length / 3;
      var step = Math.max(1, Math.floor(n / 40000));
      if (kind === "cloth" || kind === "cornea") return;
      for (var i = 0; i < n; i += step) {
        if (headW(si, sw, i) < 0.5) continue;
        var p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
        if (kind === "eye") eyes.push(p); else if (kind === "teeth" || kind === "tongue") { if (kind === "teeth") teeth.push(p); }
        else if (!HAIR_RX.test(nameOf(m)) && !/lash|brow/i.test(nameOf(m))) head.push(p);
      }
    });
    var L = { ok: false, auto: true, neckY: neckY };
    if (head.length < 80) { if (!marks) return L; }
    var top = -1e9; head.forEach(function (p) { if (p[1] > top) top = p[1]; });
    var H = Math.max(0.12, top - neckY), cx = median(head.map(function (p) { return p[0]; }));
    var s = clamp(H / 0.27, 0.6, 1.5), nose = null;
    head.forEach(function (p) { if (Math.abs(p[0] - cx) > 0.012 * s || p[1] < neckY + 0.3 * H || p[1] > neckY + 0.78 * H) return; if (!nose || p[2] > nose[2]) nose = p; });
    if (nose) {
      cx = nose[0];
      var ms = [H / 0.27, (top - nose[1]) / 0.135].sort(function (a, b) { return a - b; }); s = clamp((ms[0] + ms[1]) / 2, 0.7, 1.35);
    }
    var F = rig._face && !rig._face.keyed ? rig._face : null;
    var eyeL = null, eyeR = null, eyeRad = 0.0122 * s;
    if (eyes.length) {
      var cl = function (side) {
        var c = [0, 0, 0], n = 0, lo = 1e9, hi = -1e9;
        eyes.forEach(function (p) { if ((p[0] > cx) === side) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; n++; lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); } });
        return n ? { c: [c[0] / n, c[1] / n, c[2] / n], r: (hi - lo) / 2 } : null;
      };
      var a = cl(true), b = cl(false);
      if (a && b && a.r > 0.003 && a.r < 0.035) { eyeL = a.c; eyeR = b.c; eyeRad = Math.max(a.r, b.r); }
    }
    if (!eyeL && F && F.eyeL && F.eyeR) { eyeL = F.eyeL.slice(); eyeR = F.eyeR.slice(); eyeRad = F.eyeR_ || eyeRad; }
    if (!eyeL && nose) { var ey = nose[1] + 0.036 * s, ez = nose[2] - 0.022 * s; eyeL = [cx + 0.031 * s, ey, ez]; eyeR = [cx - 0.031 * s, ey, ez]; L.guessEyes = true; }
    var mouth = null, mw = 0.05 * s;
    if (teeth.length) {
      var ty = 0, tz = -1e9, tx = 0; teeth.forEach(function (p) { ty += p[1]; tx += p[0]; if (p[2] > tz) tz = p[2]; });
      mouth = [tx / teeth.length, ty / teeth.length, tz + 0.006 * s];
    } else if (F && F.mouthY !== undefined) mouth = [F.mcx !== undefined ? F.mcx : F.cx, F.mouthY, F.mz];
    else if (nose) { mouth = [cx, nose[1] - 0.034 * s, nose[2] - 0.02 * s]; L.guessMouth = true; }
    if (F && F.mw) mw = F.mw;
    var chinY = mouth ? mouth[1] - 0.04 * s : neckY + 0.06 * s;
    if (F && F.chinY !== undefined && !teeth.length) chinY = F.chinY;
    // marked by hand
    if (marks && marks.eL && marks.eR && marks.nose && marks.mouth) {
      var e1 = marks.eL, e2 = marks.eR; if (e1[0] < e2[0]) { var t = e1; e1 = e2; e2 = t; }
      eyeL = e1.slice(); eyeR = e2.slice(); nose = marks.nose.slice(); mouth = marks.mouth.slice(); cx = nose[0];
      s = clamp(Math.abs(eyeL[0] - eyeR[0]) / 0.062, 0.6, 1.5); eyeRad = 0.0122 * s;
      chinY = marks.chin ? marks.chin[1] : mouth[1] - 0.04 * s;
      L.auto = false; L.marked = true;
    }
    if (!nose || !eyeL || !mouth) return L;
    // the chin: the front-most point below the mouth, and where the face turns in under it to the neck
    var chinZ = mouth[2] - 0.01 * s, chinFY = chinY + 0.012 * s, hz = 0, hn = 0, prof = {}, bin = 0.002 * s;
    head.forEach(function (p) {
      if (p[1] > nose[1]) { hz += p[2]; hn++; }
      if (Math.abs(p[0] - cx) < 0.012 * s && p[1] < mouth[1] - 0.004 * s && p[1] > mouth[1] - 0.1 * s) { var k = Math.floor((mouth[1] - p[1]) / bin); if (prof[k] === undefined || p[2] > prof[k]) prof[k] = p[2]; }
    });
    if (marks && L.marked) { if (marks.chin) { chinZ = marks.chin[2]; chinFY = chinY + 0.012 * s; } }
    else {
      var best = -1, bz = -1e9, k2;
      for (k2 = 0; k2 < 50; k2++) if (prof[k2] !== undefined && k2 * bin >= 0.012 * s && k2 * bin <= 0.065 * s && prof[k2] > bz) { bz = prof[k2]; best = k2; }
      if (best >= 0) {
        chinZ = bz; chinFY = mouth[1] - (best + 0.5) * bin;
        var kb = best;
        for (k2 = best + 1; k2 < 50; k2++) { if (prof[k2] === undefined) continue; kb = k2; if (prof[k2] < bz - 0.02 * s) break; }
        chinY = Math.min(chinFY - 0.006 * s, mouth[1] - (kb + 0.5) * bin);
      }
    }
    Object.assign(L, { ok: true, s: s, cx: cx, nose: nose, eyeL: eyeL, eyeR: eyeR, eyeRad: eyeRad, eyeY: (eyeL[1] + eyeR[1]) / 2, ipd: Math.abs(eyeL[0] - eyeR[0]),
      mouth: mouth, mw: mw, chinY: chinY, chinFY: chinFY, chinZ: chinZ, top: top, headZ: hn ? hz / hn : nose[2] - 0.09 * s, front: nose[2] });
    if (L.chinY <= neckY + 0.02 * s) L.chinY = neckY + 0.06 * s;
    return L;
  }

  /* ---------------- the shape: one function for every vertex ---------------- */
  // soft-edged change around a place: {c, r (ellipsoid radii), S (diagonal scale), t (move), k (inner part that moves fully)}
  function op(c, r, S, t, k) { return { c: c, r: r, S: S || [1, 1, 1], t: t || [0, 0, 0], k: k === undefined ? 0.45 : k }; }
  function faceOps(L, lm, fx) {
    if (!lm || !lm.ok) return [];
    var s = lm.s, cx = lm.cx, n = lm.nose, M = lm.mouth, ops = [], R = function (x, y, z) { return [x * s, y * s, z * s]; };
    var es = 1 + 0.22 * L.eyeSize, ew = 1 + 0.18 * L.eyeW;
    [lm.eyeL, lm.eyeR].forEach(function (e, i) {
      var sd = i === 0 ? 1 : -1;
      if (L.eyeSize || L.eyeW || L.eyeY || L.eyeGap) ops.push(op(e, R(0.03, 0.022, 0.03), [es * ew, es, es], [sd * 0.006 * s * L.eyeGap, 0.006 * s * L.eyeY, 0], 0.45));
    });
    var ns = 1 + 0.2 * L.noseSize, nw = 1 + 0.25 * L.noseW;
    if (L.noseSize || L.noseW || L.noseY) ops.push(op([cx, n[1] + 0.006 * s, n[2] - 0.018 * s], R(0.024, 0.036, 0.032), [ns * nw, ns, ns], [0, 0.006 * s * L.noseY, 0], 0.4));
    var mz = 1 + 0.18 * L.mouthSize, mwd = 1 + 0.22 * L.mouthW;
    if (L.mouthSize || L.mouthW || L.mouthY) ops.push(op([M[0], M[1], M[2] - 0.012 * s], [lm.mw * 0.75 + 0.012 * s, 0.022 * s, 0.03 * s], [mz * mwd, mz, mz], [0, 0.006 * s * L.mouthY, 0], 0.45));
    if (L.lips) ops.push(op([M[0], M[1], M[2] - 0.006 * s], [0.03 * s, 0.013 * s, 0.02 * s], [1, 1 + 0.25 * L.lips, 1 + 0.4 * L.lips], [0, 0, 0], 0.3));
    if (L.faceW) ops.push(op([cx, lm.eyeY - 0.025 * s, n[2] - 0.06 * s], R(0.11, 0.09, 0.1), [1 + 0.1 * L.faceW, 1, 1], null, 0.35));
    if (L.jaw) ops.push(op([cx, lm.chinY + 0.018 * s, n[2] - 0.07 * s], R(0.1, 0.04, 0.09), [1 + 0.14 * L.jaw, 1, 1], [0, -0.002 * s * L.jaw, 0], 0.3));
    if (L.chin) ops.push(op([cx, lm.chinFY !== undefined ? lm.chinFY : lm.chinY, lm.chinZ - 0.012 * s], R(0.03, 0.03, 0.035), null, [0, -0.005 * s * L.chin, 0.006 * s * L.chin], 0.3));
    if (L.cheeks) [1, -1].forEach(function (sd) { ops.push(op([cx + sd * 0.043 * s, lm.eyeY - 0.022 * s, n[2] - 0.04 * s], R(0.022, 0.022, 0.024), null, [sd * 0.0035 * s * L.cheeks, 0.0012 * s * L.cheeks, 0.003 * s * L.cheeks], 0.25)); });
    if (L.forehead) ops.push(op([cx, lm.eyeY + 0.05 * s, n[2] - 0.035 * s], R(0.065, 0.04, 0.05), null, [0, 0.004 * s * L.forehead, 0.0025 * s * L.forehead], 0.3));
    if (fx && fx.sag > 0.01) {
      [1, -1].forEach(function (sd) { ops.push(op([cx + sd * 0.04 * s, M[1] - 0.004 * s, n[2] - 0.05 * s], R(0.028, 0.03, 0.035), null, [0, -0.0045 * s * fx.sag, 0], 0.25)); });
      ops.push(op([cx, lm.chinY - 0.016 * s, lm.chinZ - 0.03 * s], R(0.035, 0.022, 0.03), null, [0, -0.003 * s * fx.sag, -0.0015 * s * fx.sag], 0.2));
    }
    return ops;
  }
  function faceDisp(ops, x, y, z, out) {
    out[0] = out[1] = out[2] = 0;
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i], dx = x - o.c[0], dy = y - o.c[1], dz = z - o.c[2];
      var q = (dx / o.r[0]) * (dx / o.r[0]) + (dy / o.r[1]) * (dy / o.r[1]) + (dz / o.r[2]) * (dz / o.r[2]);
      if (q >= 1) continue;
      var d = Math.sqrt(q), w = d <= o.k ? 1 : 1 - sm01(o.k, 1, d);
      out[0] += w * ((o.S[0] - 1) * dx + o.t[0]); out[1] += w * ((o.S[1] - 1) * dy + o.t[1]); out[2] += w * ((o.S[2] - 1) * dz + o.t[2]);
    }
    return out;
  }
  /* bones: each one longer or shorter along itself (about its start); the
     bones after it are only moved, never stretched */
  var MAIN = { 3: 4, 4: 5, 5: 13, 6: 7, 7: 8, 8: 14, 9: 10, 10: 19, 11: 12, 12: 20 };
  function boneMats(rig, J, L) {
    var B = rig.bones, n = B.length, f = new Float64Array(n).fill(1), nat = (rig.natSpine || []).map(function (x) { return x.idx; });
    var set = function (list, v) { list.forEach(function (i) { if (i < n) f[i] = v; }); };
    var legs = L.legs * L.height, arms = L.arms * (1 + (L.height - 1) * 0.9);
    set([9, 10, 11, 12], legs); set([4, 5, 7, 8], arms); set([1].concat(nat), L.height); set([3, 6], L.shoulders);
    var any = false; for (var i = 0; i < n; i++) if (Math.abs(f[i] - 1) > 1e-5) any = true;
    if (!any) return null;
    var Ms = new Array(n), done = new Array(n);
    function childOf(b) {
      var c = MAIN[b];
      if (c !== undefined && c < n && J.par[c] === b) return c;
      for (var k = 0; k < n; k++) if (J.par[k] === b) return k;
      return -1;
    }
    function get(b) {
      if (done[b]) return Ms[b];
      done[b] = true;
      var P = J.P[b], L9 = [1, 0, 0, 0, 1, 0, 0, 0, 1], t = [0, 0, 0];
      if (Math.abs(f[b] - 1) > 1e-6) {
        var c = childOf(b);
        if (c >= 0) {
          var d = J.P[c].clone().sub(P), len = d.length();
          if (len > 1e-5) {
            d.multiplyScalar(1 / len); var k = f[b] - 1, D = [d.x, d.y, d.z];
            for (var r = 0; r < 3; r++) for (var q = 0; q < 3; q++) L9[r * 3 + q] += k * D[r] * D[q];
            // t = P - L P
            for (r = 0; r < 3; r++) t[r] = P.getComponent(r) - (L9[r * 3] * P.x + L9[r * 3 + 1] * P.y + L9[r * 3 + 2] * P.z);
          }
        }
      }
      var pa = J.par[b];
      if (pa >= 0) { var pm = get(pa), a = mul(pm, P.x, P.y, P.z, [0, 0, 0]); t[0] += a[0] - P.x; t[1] += a[1] - P.y; t[2] += a[2] - P.z; }
      Ms[b] = { L: L9, t: t };
      return Ms[b];
    }
    for (i = 0; i < n; i++) get(i);
    // the feet stay on the ground
    var fl = [19, 20].filter(function (k) { return k < n; }), dy = 0;
    if (fl.length) { fl.forEach(function (k) { var a = mul(Ms[k], J.P[k].x, J.P[k].y, J.P[k].z, [0, 0, 0]); dy -= (a[1] - J.P[k].y); }); dy /= fl.length; }
    for (i = 0; i < n; i++) Ms[i].t[1] += dy;
    return Ms;
  }
  function mul(A, x, y, z, o) { var L = A.L; o[0] = L[0] * x + L[1] * y + L[2] * z + A.t[0]; o[1] = L[3] * x + L[4] * y + L[5] * z + A.t[1]; o[2] = L[6] * x + L[7] * y + L[8] * z + A.t[2]; return o; }
  function det3(m) { return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]); }
  // the adjugate's transpose (normals: cofactor matrix)
  function cof(m, o) {
    o[0] = m[4] * m[8] - m[5] * m[7]; o[1] = m[5] * m[6] - m[3] * m[8]; o[2] = m[3] * m[7] - m[4] * m[6];
    o[3] = m[2] * m[7] - m[1] * m[8]; o[4] = m[0] * m[8] - m[2] * m[6]; o[5] = m[1] * m[6] - m[0] * m[7];
    o[6] = m[1] * m[5] - m[2] * m[4]; o[7] = m[2] * m[3] - m[0] * m[5]; o[8] = m[0] * m[4] - m[1] * m[3];
    return o;
  }
  function mm3(a, b, o) { for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; }

  /* everything a bake needs: built once per look and body */
  function makeCtx(rig, meshes, L, info, lm, opts) {
    var J = jointsOf(rig), fx = ageFx(L, info);
    var foot = Math.min(J.P[19] ? J.P[19].y : 0, J.P[20] ? J.P[20].y : 0) - 0.08, topY = lm && lm.ok ? lm.top : (J.P[2] ? J.P[2].y + 0.25 : 1.75);
    var ctx = { rig: rig, J: J, L: L, info: info, lm: lm && lm.ok ? lm : null, fx: fx, Ms: opts && opts.noBones ? null : boneMats(rig, J, L),
      ops: faceOps(L, lm, fx), scale: clamp((topY - foot) / 1.75, 0.3, 3), nat: {}, hipsY: J.P[0] ? J.P[0].y : 0.95, neckY: J.P[2] ? J.P[2].y : 1.45 };
    (rig.natSpine || []).forEach(function (x) { ctx.nat[x.idx] = 1; });
    var l2 = ctx.lm;
    ctx.headS = 1; ctx.neckS = 1;
    if (l2 && !(opts && opts.noBones)) { ctx.headS = headEff(L); ctx.neckS = L.neck * (1 + (L.height - 1) * 0.6); }
    ctx.shape = Math.abs(ctx.headS - 1) > 1e-4 || Math.abs(ctx.neckS - 1) > 1e-4;
    if (l2) { ctx.headC = [l2.cx, l2.chinY, l2.headZ]; ctx.chinY = l2.chinY; }
    ctx.push = !!(L.fat || L.muscle || L.belly || L.armsFat || L.legsFat || L.faceFat);
    // 💪 a body with its own build keys: on the meshes with them the bake leaves the build out (kc); clothes
    // without them never go in for a thin build (tc: the skin under them only goes in by its keys)
    ctx.bk = bkOf(rig, true).on;
    if (ctx.bk) {
      var Lk = Object.assign({}, L, { fat: 0, muscle: 0 });
      ctx.kc = Object.create(ctx); ctx.kc.L = Lk; ctx.kc.push = !!(Lk.belly || Lk.armsFat || Lk.legsFat || Lk.faceFat);
      ctx.kNoop = neutralShape(Lk) && !(fx.sag > 0.01);
      ctx.tc = Object.create(ctx); ctx.tc.L = Object.assign({}, L, { fat: Math.max(0, L.fat) }); ctx.tc.push = ctx.push;
    }
    // the box where the face changes reach
    if (ctx.ops.length && l2) { var s = l2.s; ctx.fbox = [l2.cx - 0.13 * s, l2.chinY - 0.07 * s, l2.front - 0.16 * s, l2.cx + 0.13 * s, l2.eyeY + 0.12 * s, l2.front + 0.05 * s]; }
    ctx.sig = JSON.stringify([SHAPE_KEYS.map(function (k) { return L[k]; }), L.age, info.child, lm && lm.ok ? [lm.s, lm.cx, lm.nose, lm.eyeL, lm.mouth] : 0, opts && opts.noBones ? 1 : 0]);
    return ctx;
  }
  // the head grows or shrinks a little with the height too (half as much)
  function headEff(L) { return L.head * (1 + 0.5 * (L.height - 1)); }
  function neutralShape(L) { for (var i = 0; i < SHAPE_KEYS.length; i++) { var k = SHAPE_KEYS[i]; if (Math.abs(L[k] - SLK[k][1]) > 1e-6) return false; } return true; }
  /* the head and neck (in the made shape): bigger head, longer neck */
  function shapeHead(ctx, x, y, z, wh, o) {
    o[0] = x; o[1] = y; o[2] = z;
    if (!ctx.shape || wh <= 0 || y <= ctx.neckY) return o;
    var r = sm01(0, 1, (y - ctx.neckY) / Math.max(0.02, ctx.chinY - ctx.neckY)) * Math.min(1, wh * 1.6);
    if (r <= 0) return o;
    var H = ctx.headS - 1, c = ctx.headC;
    o[0] += r * H * (x - c[0]); o[1] += r * H * (y - c[1]); o[2] += r * H * (z - c[2]);
    o[1] += r * (ctx.neckS - 1) * (ctx.chinY - ctx.neckY);
    return o;
  }
  // how far the skin is pushed out (+) or in (−) along its normal, in metres
  function pushAt(ctx, wts, x, y, z, nx, ny, nz) {
    var L = ctx.L, sc = ctx.scale, d = 0, k = function (v) { return v < 0 ? v * 0.5 : v; };
    var torso = wts.torso, head = wts.head;
    if (ctx.info.child) {
      // 🛡 a child: one gentle amount all over (no region shaped on its own)
      var body = torso + wts.clav + wts.ua + wts.fa + wts.th + wts.ca;
      return k(L.fat) * (0.009 * body + 0.004 * head) * sc;
    }
    var J = ctx.J, tl = Math.max(0.2, ctx.neckY - ctx.hipsY), yn = (y - ctx.hipsY) / tl;
    if (torso > 0) {
      var fT = L.fat + L.belly, belly = Math.exp(-Math.pow((yn - 0.3) / 0.24, 2)), frontB = 0.4 + 0.6 * Math.max(0, nz) + 0.35 * Math.abs(nx);
      var tt = fT > 0 ? fT * (0.05 * belly * frontB + 0.01) : fT * 0.5 * (0.028 * belly * frontB + 0.008);
      if (yn < 0.05) tt += k(L.fat) * 0.016 * sm01(0.05, -0.25, yn);       // hips and seat with the rest of the build
      var mt = L.muscle * 0.008 * sm01(0.45, 0.8, yn) * Math.max(0, -nz + 0.3);  // upper back
      d += torso * (tt + mt);
    }
    var bulge = function (b, x, y, z) { var P = J.P[b], c = MAIN[b] !== undefined ? J.P[MAIN[b]] : null; if (!P || !c) return 0.5; var dx = c.x - P.x, dy = c.y - P.y, dz = c.z - P.z, l2 = dx * dx + dy * dy + dz * dz || 1; var t = clamp(((x - P.x) * dx + (y - P.y) * dy + (z - P.z) * dz) / l2, 0, 1); return Math.sin(Math.PI * t); };
    var side = x >= 0 ? 0 : 1;
    if (wts.ua > 0 || wts.fa > 0 || wts.clav > 0) {
      var fA = L.fat + L.armsFat;
      d += wts.ua * (k(fA) * 0.014 + L.muscle * 0.012 * bulge(side ? 7 : 4, x, y, z));
      d += wts.fa * (k(fA) * 0.008 + L.muscle * 0.007 * bulge(side ? 8 : 5, x, y, z));
      d += wts.clav * (k(fA) * 0.006 + L.muscle * 0.01);
    }
    if (wts.th > 0 || wts.ca > 0) {
      var fL = L.fat + L.legsFat;
      d += wts.th * (k(fL) * 0.026 * (0.6 + 0.4 * (1 - bulge(side ? 11 : 9, x, y, z) * 0)) + L.muscle * 0.012 * bulge(side ? 11 : 9, x, y, z));
      d += wts.ca * (k(fL) * 0.011 + L.muscle * 0.01 * bulge(side ? 12 : 10, x, y, z));
    }
    if (head > 0.2 && ctx.lm) {
      var lm = ctx.lm, s = lm.s, fH = 0.6 * L.fat + L.faceFat;
      if (fH && y < lm.eyeY - 0.012 * s && y > ctx.neckY) {
        var ax = Math.abs(x - lm.cx), front = z > lm.front - 0.11 * s && nz > -0.4;
        var cheek = front ? sm01(0.012 * s, 0.03 * s, ax) * (1 - sm01(0.07 * s, 0.085 * s, ax)) : 0;
        var neck = (1 - sm01(lm.chinY - 0.01 * s, lm.chinY + 0.01 * s, y));
        var nearM = Math.hypot(x - lm.mouth[0], (y - lm.mouth[1]) * 1.5) < 0.018 * s ? 0 : 1;
        d += head * k(fH) * (0.009 * s * cheek * nearM * (y > lm.chinY ? 1 : 0.6) + 0.012 * neck);
      }
    }
    return d * sc;
  }
  function boneWts(ctx, si, sw, i, o) {
    o.torso = o.head = o.clav = o.ua = o.fa = o.th = o.ca = 0;
    for (var c = 0; c < 4; c++) {
      var b = si[i * 4 + c], w = sw[i * 4 + c]; if (!w) continue;
      if (b === 0 || b === 1 || ctx.nat[b]) o.torso += w; else if (b === 2) o.head += w; else if (b === 3 || b === 6) o.clav += w;
      else if (b === 4 || b === 7) o.ua += w; else if (b === 5 || b === 8) o.fa += w; else if (b === 9 || b === 11) o.th += w; else if (b === 10 || b === 12) o.ca += w;
    }
    return o;
  }

  // one of the city's people measured before the shape keys are on it: three.js goes over every key point by point,
  // a fifth of a second for a dense body, in the middle of play. The keys move no point by more than the 15 cm added
  function bounds(g) { g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += 0.15; }
  /* one mesh's new geometry: positions, normals and shape keys */
  var NBAKED = 0, TBAKE = 0;
  function bakeGeo(ctx, m, src) {
    var t0 = performance.now();
    var g = src, P = g.attributes.position, N = g.attributes.normal, n = P.count, pa = P.array, na = N ? N.array : null;
    var si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, ps = P.itemSize, kind = partOf(m);
    if (P.isInterleavedBufferAttribute || (N && N.isInterleavedBufferAttribute)) return null;
    // 💪 its own build keys make its build (cx: the look without it); nothing else to do: kept as it is
    var keyed = ctx.bk && hasBK(m), cx = !ctx.bk ? ctx : keyed ? ctx.kc : m.userData.isCloth ? ctx.tc : ctx;
    if (keyed && ctx.kNoop) return null;
    var bm = m.bindMatrix, ident = bm.equals(new THREE.Matrix4()), BM = bm.elements, BI = m.bindMatrixInverse.elements;
    var out = new Float32Array(n * 3), nout = na ? new Float32Array(n * 3) : null;
    var Ms = ctx.Ms, ops = ctx.ops, fb = ctx.fbox, nb = Ms ? Ms.length : 0;
    var mp = !ctx.noMorph && g.morphAttributes && g.morphAttributes.position, mn = !ctx.noMorph && g.morphAttributes && g.morphAttributes.normal, rel = g.morphTargetsRelative;
    var mpo = mp ? mp.map(function (a) { var b = new THREE.BufferAttribute(new Float32Array(a.count * 3), 3); b.name = a.name; return b; }) : null;
    var mno = mn ? mn.map(function (a) { var b = new THREE.BufferAttribute(new Float32Array(a.count * 3), 3); b.name = a.name; return b; }) : null;
    var d = [0, 0, 0], q = [0, 0, 0], q2 = [0, 0, 0], tmp = [0, 0, 0], Jg = [1, 0, 0, 0, 1, 0, 0, 0, 1], Lb = [0, 0, 0, 0, 0, 0, 0, 0, 0], Jt = [0, 0, 0, 0, 0, 0, 0, 0, 0], C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var wts = {}, eps = 2e-4;
    // whole pieces (eyeballs, teeth, tongue): moved and sized as one
    var rigid = (kind === "eye" || kind === "cornea" || kind === "teeth" || kind === "tongue") && ops.length && ctx.lm, groups = null;
    if (rigid) {
      groups = {};
      for (var i0 = 0; i0 < n; i0++) {
        var x0 = pa[i0 * ps], key = (kind === "eye" || kind === "cornea") ? (x0 > ctx.lm.cx ? "L" : "R") : "M", G = groups[key] || (groups[key] = { c: [0, 0, 0], n: 0 });
        G.c[0] += x0; G.c[1] += pa[i0 * ps + 1]; G.c[2] += pa[i0 * ps + 2]; G.n++;
      }
      Object.keys(groups).forEach(function (k) {
        var G = groups[k]; G.c = G.c.map(function (v) { return v / G.n; });
        faceDisp(ops, G.c[0], G.c[1], G.c[2], d); G.d = d.slice();
        // its size: the change's own scale where it sits
        var j = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (var a = 0; a < 3; a++) { var e = [0, 0, 0]; e[a] = eps; faceDisp(ops, G.c[0] + e[0], G.c[1] + e[1], G.c[2] + e[2], q); for (var r = 0; r < 3; r++) j[r * 3 + a] = (r === a ? 1 : 0) + (q[r] - G.d[r]) / eps; }
        G.s = clamp(Math.cbrt(Math.max(1e-6, det3(j))), 0.7, 1.4);
      });
    }
    // (clothes baked with the body, as the city's people's are: never pushed out less than the skin under them anywhere)
    var cloth = !!m.userData.isCloth, Lc = cx.L, clothOut = cloth && !ctx.info.child ? Math.max(0, Lc.fat + Math.max(Lc.legsFat, Lc.belly, 0)) * 0.03 * ctx.scale + (Lc.fat > 0 ? 0.002 * ctx.scale : 0) : 0;
    var cw = { torso: 0, head: 0, clav: 0, ua: 0, fa: 0, th: 0, ca: 0 };
    if (cloth && ctx.info.child && Lc.fat > 0) clothOut = Lc.fat * 0.011 * ctx.scale + 0.002 * ctx.scale;
    var shapeOn = ctx.shape, pushOn = cx.push && kind !== "eye" && kind !== "cornea" && kind !== "teeth" && kind !== "tongue";
    function G1(x, y, z, wh, grp, o) {          // face, then head and neck (no push)
      var fx2 = x, fy = y, fz = z;
      if (grp) { fx2 = grp.c[0] + grp.d[0] + grp.s * (x - grp.c[0]); fy = grp.c[1] + grp.d[1] + grp.s * (y - grp.c[1]); fz = grp.c[2] + grp.d[2] + grp.s * (z - grp.c[2]); }
      else if (ops.length && fb && wh > 0 && x > fb[0] && x < fb[3] && y > fb[1] && y < fb[4] && z > fb[2] && z < fb[5]) {
        faceDisp(ops, x, y, z, tmp); var hf = Math.min(1, wh * 2);
        fx2 += tmp[0] * hf; fy += tmp[1] * hf; fz += tmp[2] * hf;
      }
      return shapeHead(ctx, fx2, fy, fz, wh, o);
    }
    for (var i = 0; i < n; i++) {
      var x = pa[i * ps], y = pa[i * ps + 1], z = pa[i * ps + 2], nx = na ? na[i * 3] : 0, ny = na ? na[i * 3 + 1] : 1, nz = na ? na[i * 3 + 2] : 0;
      if (!ident) { var X = x, Y = y, Z = z; x = BM[0] * X + BM[4] * Y + BM[8] * Z + BM[12]; y = BM[1] * X + BM[5] * Y + BM[9] * Z + BM[13]; z = BM[2] * X + BM[6] * Y + BM[10] * Z + BM[14];
        var NX = nx, NY = ny, NZ = nz; nx = BM[0] * NX + BM[4] * NY + BM[8] * NZ; ny = BM[1] * NX + BM[5] * NY + BM[9] * NZ; nz = BM[2] * NX + BM[6] * NY + BM[10] * NZ; }
      boneWts(ctx, si, sw, i, wts);
      var wh = wts.head, grp = groups ? groups[(kind === "teeth" || kind === "tongue") ? "M" : (x > ctx.lm.cx ? "L" : "R")] : null;
      G1(x, y, z, wh, grp, q);
      var local = grp || (ops.length && fb && wh > 0 && x > fb[0] && x < fb[3] && y > fb[1] && y < fb[4] && z > fb[2] && z < fb[5]) || (shapeOn && wh > 0 && y > ctx.neckY);
      if (local) {
        for (var a = 0; a < 3; a++) { var ex = a === 0 ? eps : 0, ey = a === 1 ? eps : 0, ez = a === 2 ? eps : 0; G1(x + ex, y + ey, z + ez, wh, grp, q2); for (var r = 0; r < 3; r++) Jg[r * 3 + a] = (q2[r] - q[r]) / eps; }
      } else { Jg[0] = Jg[4] = Jg[8] = 1; Jg[1] = Jg[2] = Jg[3] = Jg[5] = Jg[6] = Jg[7] = 0; }
      // the push along the made normal
      if (pushOn) { var pd = pushAt(cx, wts, x, y, z, nx, ny, nz); if (cloth && pd >= 0 && clothOut > 0) { cw.torso = 1; cw.th = 0; var a1 = pushAt(cx, cw, x, y, z, nx, ny, nz); cw.torso = 0; cw.th = 1; var a2 = pushAt(cx, cw, x, y, z, nx, ny, nz); pd = Math.max(pd * 1.2, a1 * 1.15, a2 * 1.15, clothOut); } q[0] += nx * pd; q[1] += ny * pd; q[2] += nz * pd; }
      // the bones' blend
      var ox = q[0], oy = q[1], oz = q[2];
      if (Ms) {
        ox = oy = oz = 0; for (var e2 = 0; e2 < 9; e2++) Lb[e2] = 0;
        var wsum = 0;
        for (var c = 0; c < 4; c++) {
          var b = si[i * 4 + c], w = sw[i * 4 + c]; if (!w) continue;
          var A = b < nb ? Ms[b] : null;
          if (!A) { ox += w * q[0]; oy += w * q[1]; oz += w * q[2]; Lb[0] += w; Lb[4] += w; Lb[8] += w; wsum += w; continue; }
          mul(A, q[0], q[1], q[2], d); ox += w * d[0]; oy += w * d[1]; oz += w * d[2];
          for (e2 = 0; e2 < 9; e2++) Lb[e2] += w * A.L[e2];
          wsum += w;
        }
        if (wsum < 1e-6) { ox = q[0]; oy = q[1]; oz = q[2]; Lb[0] = Lb[4] = Lb[8] = 1; }
        else if (Math.abs(wsum - 1) > 1e-4) { ox /= wsum; oy /= wsum; oz /= wsum; for (e2 = 0; e2 < 9; e2++) Lb[e2] /= wsum; }
        mm3(Lb, Jg, Jt);
      } else for (var e3 = 0; e3 < 9; e3++) Jt[e3] = Jg[e3];
      if (!ident) { var X2 = ox, Y2 = oy, Z2 = oz; ox = BI[0] * X2 + BI[4] * Y2 + BI[8] * Z2 + BI[12]; oy = BI[1] * X2 + BI[5] * Y2 + BI[9] * Z2 + BI[13]; oz = BI[2] * X2 + BI[6] * Y2 + BI[10] * Z2 + BI[14]; }
      out[i * 3] = ox; out[i * 3 + 1] = oy; out[i * 3 + 2] = oz;
      var trivial = Jt[0] === 1 && Jt[4] === 1 && Jt[8] === 1 && !Jt[1] && !Jt[2] && !Jt[3] && !Jt[5] && !Jt[6] && !Jt[7];
      if (nout) {
        var nn0 = na[i * 3], nn1 = na[i * 3 + 1], nn2 = na[i * 3 + 2];
        if (!trivial) { cof(Jt, C); var a0 = C[0] * nn0 + C[1] * nn1 + C[2] * nn2, a1 = C[3] * nn0 + C[4] * nn1 + C[5] * nn2, a2 = C[6] * nn0 + C[7] * nn1 + C[8] * nn2, l = Math.hypot(a0, a1, a2) || 1; if (det3(Jt) < 0) l = -l; nn0 = a0 / l; nn1 = a1 / l; nn2 = a2 / l; }
        nout[i * 3] = nn0; nout[i * 3 + 1] = nn1; nout[i * 3 + 2] = nn2;
      }
      if (mpo) for (var t = 0; t < mp.length; t++) {
        var ma = mp[t], mi = ma.itemSize, dx = ma.array[i * mi], dy = ma.array[i * mi + 1], dz = ma.array[i * mi + 2], oa = mpo[t].array;
        if (!rel) { dx -= pa[i * ps]; dy -= pa[i * ps + 1]; dz -= pa[i * ps + 2]; }
        if (dx || dy || dz) { if (!trivial) { var rx = Jt[0] * dx + Jt[1] * dy + Jt[2] * dz, ry = Jt[3] * dx + Jt[4] * dy + Jt[5] * dz, rz = Jt[6] * dx + Jt[7] * dy + Jt[8] * dz; dx = rx; dy = ry; dz = rz; } }
        if (!rel) { dx += ox; dy += oy; dz += oz; }
        oa[i * 3] = dx; oa[i * 3 + 1] = dy; oa[i * 3 + 2] = dz;
      }
      if (mno) for (var t2 = 0; t2 < mn.length; t2++) { var mb = mn[t2], mj = mb.itemSize, ob = mno[t2].array; ob[i * 3] = mb.array[i * mj]; ob[i * 3 + 1] = mb.array[i * mj + 1]; ob[i * 3 + 2] = mb.array[i * mj + 2]; }
    }
    // a geometry of its own: our positions, normals and shape keys; the rest shared with the made one
    var ng = new THREE.BufferGeometry();
    ng.index = g.index;
    Object.keys(g.attributes).forEach(function (k) { if (k !== "position" && k !== "normal") ng.setAttribute(k, g.attributes[k]); });
    ng.setAttribute("position", new THREE.BufferAttribute(out, 3));
    if (nout) ng.setAttribute("normal", new THREE.BufferAttribute(nout, 3)); if (ctx.noMorph) bounds(ng);
    if (mpo) ng.morphAttributes.position = mpo;
    if (mno) ng.morphAttributes.normal = mno;
    Object.keys(g.morphAttributes || {}).forEach(function (k) { if ((k !== "position" || !mpo) && (k !== "normal" || !mno)) ng.morphAttributes[k] = g.morphAttributes[k]; });
    ng.morphTargetsRelative = g.morphTargetsRelative;
    g.groups.forEach(function (gr) { ng.addGroup(gr.start, gr.count, gr.materialIndex); });
    ng.drawRange = { start: g.drawRange.start, count: g.drawRange.count };
    ng.userData = Object.assign({}, g.userData, { lookOwn: true, lookSrc: g.uuid, lookMorph: !!mpo });
    if (!ctx.noMorph) { ng.computeBoundingBox(); ng.computeBoundingSphere(); }
    NBAKED++; TBAKE += performance.now() - t0;
    return ng;
  }
  // give back our own buffers only (the shared ones stay with the made geometry)
  function freeGeo(g) {
    if (!g || !g.userData || !g.userData.lookOwn || g.userData.lookShared) return;
    var keep = {}; Object.keys(g.attributes).forEach(function (k) { if (k !== "position" && k !== "normal") { keep[k] = 1; } });
    Object.keys(keep).forEach(function (k) { g.deleteAttribute(k); });
    g.index = null;
    var mine = g.userData.lookMorph;
    Object.keys(g.morphAttributes).forEach(function (k) { if (!mine || (k !== "position" && k !== "normal")) delete g.morphAttributes[k]; });
    g.dispose();
  }
  function origGeo(m) { return (m.userData.lookOrig && m.userData.lookOrig.geo) || m.geometry; }

  /* ---------------- the rig: bones moved into the new rest pose ---------------- */
  var CACHES = ["_legGap", "_bindW", "_bindP", "_rpFrames", "_stanceLift", "_palmLoc", "_spread", "_limbs"];
  function resetCaches(rig) { CACHES.forEach(function (k) { rig[k] = k === "_stanceLift" ? undefined : null; }); }
  function skeletonsOf(rig, meshes) {
    var out = []; if (rig.skeleton) out.push(rig.skeleton);
    rig.root.traverse(function (o) { if (o.isSkinnedMesh && o.skeleton && out.indexOf(o.skeleton) < 0) out.push(o.skeleton); });
    (meshes || []).forEach(function (m) { if (m.skeleton && out.indexOf(m.skeleton) < 0) out.push(m.skeleton); });
    return out;
  }
  /* new joint places (P2) for the old ones (J.P): bone positions, inverses
     and the rig's own measures; what was there is kept in R to put back */
  function moveBones(rig, J, P2, R, shareInv) {
    var B = rig.bones, n = B.length, inv = rig.skeleton.boneInverses, W = [], lin = [], d = V3();
    R.bones = B.map(function (b) { return { b: b, p: b.position.clone() }; });
    R.fields = {}; ["hipsRestY", "hipsRestX", "ankOffL", "ankOffR", "kneeRestGap", "ankleRestGap", "legRadii", "armHangL", "armHangR"].forEach(function (k) { R.fields[k] = rig[k] && typeof rig[k] === "object" ? clone(rig[k]) : rig[k]; });
    for (var i = 0; i < n; i++) { var m = new THREE.Matrix4().copy(inv[i]).invert(); W.push(m); lin.push(new THREE.Matrix3().setFromMatrix4(m).invert()); }
    for (i = 0; i < n; i++) {
      var pa = J.par[i];
      d.copy(P2[i]).sub(J.P[i]);
      if (pa >= 0) { d.sub(V3().copy(P2[pa]).sub(J.P[pa])); d.applyMatrix3(lin[pa]); }
      B[i].position.add(d);
      if (i === 0) {
        if (rig.hipsRestY !== undefined) rig.hipsRestY += d.y;
        if (rig.hipsRestX !== undefined) rig.hipsRestX += d.x;
        if (rig.native && rig.native.hips0) { R.hips0 = rig.native.hips0.clone(); rig.native.hips0.add(d); }
      }
    }
    // the inverses: a new list (other bodies may share the old one)
    var ni = shareInv || inv.map(function (m0, k) {
      if (k >= n) return m0;
      var m = W[k].clone(); m.setPosition(P2[k]); return m.invert();
    });
    R.inv = [];
    skeletonsOf(rig).forEach(function (sk) {
      var arr = sk.boneInverses, out = arr.slice(), hit = false;
      for (var k = 0; k < Math.min(n, sk.bones.length); k++) if (sk.bones[k] === B[k]) { out[k] = ni[k]; hit = true; }
      if (hit) { R.inv.push({ sk: sk, arr: arr }); sk.boneInverses = out; }
    });
    var dd = function (a, b) { return P2[a] && P2[b] ? [P2[a].x - P2[b].x - (J.P[a].x - J.P[b].x), P2[a].y - P2[b].y - (J.P[a].y - J.P[b].y), P2[a].z - P2[b].z - (J.P[a].z - J.P[b].z)] : [0, 0, 0]; };
    if (rig.ankOffL && n > 19) { var a = dd(19, 10); rig.ankOffL = [rig.ankOffL[0] + a[0], rig.ankOffL[1] + a[1], rig.ankOffL[2] + a[2]]; }
    if (rig.ankOffR && n > 20) { var b2 = dd(20, 12); rig.ankOffR = [rig.ankOffR[0] + b2[0], rig.ankOffR[1] + b2[1], rig.ankOffR[2] + b2[2]]; }
    if (rig.kneeRestGap !== undefined && n > 12) rig.kneeRestGap += dd(10, 12)[0];
    if (rig.ankleRestGap !== undefined && n > 20) rig.ankleRestGap += dd(19, 20)[0];
    return ni;
  }
  function jointsAfter(ctx) {
    var J = ctx.J, out = [], o = [0, 0, 0];
    for (var i = 0; i < J.P.length; i++) {
      var P = J.P[i];
      if (ctx.Ms && ctx.Ms[i]) { mul(ctx.Ms[i], P.x, P.y, P.z, o); out.push(V3(o[0], o[1], o[2])); } else out.push(P.clone());
    }
    return out;
  }
  // a heavier body: the legs are wider apart and the arms hang a little further out
  function fleshFields(rig, ctx) {
    var L = ctx.L, legs = Math.max(0, L.fat + L.legsFat * 0.8) * 0.02 * ctx.scale, body = Math.max(0, L.fat + L.belly * 0.7);
    if (rig.legRadii && legs > 0) ["knee", "shin", "ankle"].forEach(function (k, j) { var r = rig.legRadii[k]; if (r) rig.legRadii[k] = [r[0] + legs * (1 - j * 0.35), r[1] + legs * (1 - j * 0.35)]; });
    if (body > 0.05 && rig.armHangL) { rig.armHangL = Math.max(0.9, rig.armHangL - 0.22 * body); rig.armHangR = Math.max(0.9, (rig.armHangR || rig.armHangL) - 0.22 * body); }
  }

  /* ---------------- putting a look on one body ---------------- */
  function restoreShape(rig) {
    var R = rig._lookR; if (!R) return false;
    (R.meshes || []).forEach(function (e) {
      var cur = e.m.geometry;
      e.m.geometry = e.geo;
      if (e.hairOrig) e.m.userData.hairOrig = e.hairOrig;
      delete e.m.userData.lookOrig;
      if (cur !== e.geo) freeGeo(cur);
    });
    (R.bones || []).forEach(function (e) { e.b.position.copy(e.p); });
    (R.inv || []).forEach(function (e) { e.sk.boneInverses = e.arr; });
    if (R.fields) for (var k in R.fields) rig[k] = R.fields[k];
    if (R.hips0 && rig.native && rig.native.hips0) rig.native.hips0.copy(R.hips0);
    resetCaches(rig);
    rig._lookR = null;
    return true;
  }
  function hairSrc(m) {
    // a hair mesh the 💇 Hair Studio reshaped: start from its own first shape
    var o = m.userData.hairOrig, g = m.geometry;
    if (!o || !m.userData.hairOwn || o.length !== g.attributes.position.array.length) return g;
    var t = new THREE.BufferGeometry(); Object.keys(g.attributes).forEach(function (k) { t.setAttribute(k, g.attributes[k]); });
    t.setAttribute("position", new THREE.BufferAttribute(o, 3)); t.index = g.index; t.morphAttributes = g.morphAttributes; t.morphTargetsRelative = g.morphTargetsRelative; t.groups = g.groups; t.userData = g.userData;
    t.computeVertexNormals();
    return t;
  }
  /* the shape part of a look on a rig: who = { rig, modelId, src, person, joints, kind, cloth (bake the clothes too) } */
  function applyShape(who, L, info) {
    var rig = who.rig, F0 = rig._face, hadFace = F0 !== undefined;
    var M = MP(); if (M && M.relook) M.relook(rig, "clear");
    restoreShape(rig);
    var marks = db().marks[marksKey(who)] || null, meshes, lm, key = null;
    var neutral = neutralShape(L) && !(ageFx(L, info).sag > 0.01);
    if (!neutral) {
      if (LVS.Face && LVS.Face.keyOf && !who.cloth) { try { key = LVS.Face.keyOf(rig); } catch (e) { key = null; } }
      if (LVS.Face && LVS.Face.reset && hadFace) LVS.Face.reset(rig);
      meshes = rigMeshes(rig).filter(function (m) { return who.cloth || !m.userData.isCloth; });
      lm = landmarks(rig, meshes, marks);
      var ctx = makeCtx(rig, meshes, L, info, lm, null), R = { meshes: [], ctx: ctx };
      meshes.forEach(function (m) {
        var src = m.userData.hairOwn ? hairSrc(m) : m.geometry, ng = null;
        try { ng = bakeGeo(ctx, m, src); } catch (e) { warn("bake " + m.name, e); }
        if (!ng) return;
        if (key) ng.userData.lookFaceKey = key;
        var e2 = { m: m, geo: m.geometry };
        if (m.userData.hairOwn && m.userData.hairOrig) { e2.hairOrig = m.userData.hairOrig; m.userData.hairOrig = Float32Array.from(ng.attributes.position.array); }
        m.userData.lookOrig = { geo: e2.geo };
        m.geometry = ng; R.meshes.push(e2);
      });
      if (ctx.Ms) { var P2 = jointsAfter(ctx); moveBones(rig, ctx.J, P2, R); ctx.P2 = P2; }
      else { R.fields = {}; ["legRadii", "armHangL", "armHangR"].forEach(function (k) { R.fields[k] = rig[k] && typeof rig[k] === "object" ? clone(rig[k]) : rig[k]; }); }
      fleshFields(rig, ctx);
      resetCaches(rig);
      rig._lookR = R;
    } else if (hadFace && LVS.Face && LVS.Face.reset && rig._lookWasShaped) LVS.Face.reset(rig);
    rig._lookWasShaped = !neutral;
    // the face, the clothes, the hair and ➕ objects again, on the new shape
    if (hadFace && LVS.Face && rig._face === undefined) { try { LVS.Face.ensure(rig); } catch (e) { warn("face", e); } }
    if (!who.cloth && rig._outfit && who.joints && LVS.Wardrobe) { try { LVS.Wardrobe.dress(rig, who.joints, rig._outfit); } catch (e) { warn("dress", e); } }
    if (!who.cloth) bkCloth(rig);
    var p = S() && S().player;
    if (p && p.rig === rig && LVS.HairStudio && LVS.HairStudio.apply) { try { LVS.HairStudio.apply(); } catch (e) { warn("hair", e); } }
    if (M && M.relook) M.relook(rig, "sync");
    return rig._lookR;
  }
  /* 💪 the clothes made on a body with build keys (the player's, a cast member's): made on its surface
     without the keys' build, so pushed out here by the build alone (never in, for a thin build), as the
     city's people's are. Again after the clothes change (update) */
  function bkCloth(rig) {
    var R = rig._lookR, ctx = R && R.ctx;
    if (!ctx || !ctx.bk || R.crowd) return;
    // (clothes taken off since: their first shape leaves the graphics card too)
    R.meshes = R.meshes.filter(function (e) {
      if (!e.bc || e.m.parent) return true;
      var g = e.geo; (g.userData.lvsShared || []).forEach(function (k) { g.deleteAttribute(k); }); g.dispose();
      return false;
    });
    var L = ctx.L, f = Math.max(0, L.fat || 0), mu = L.muscle || 0;
    if (!(f > 0 || mu > 0)) return;
    var bc = ctx.bc;
    if (!bc) { bc = ctx.bc = Object.create(ctx); bc.bk = false; bc.Ms = null; bc.ops = []; bc.fbox = null; bc.shape = false; bc.push = true; bc.L = Object.assign(blank(), { fat: f, muscle: mu }); }
    (rig._cloth || []).forEach(function (m) {
      if (!m.parent || !m.isSkinnedMesh || m.userData.lookOrig || hasBK(m) || !m.geometry.attributes.skinIndex) return;
      var g = m.geometry, ng = null;
      try { ng = bakeGeo(bc, m, g); } catch (e) { warn("cloth " + m.name, e); }
      if (!ng) return;
      ng.userData.lvsShared = (g.userData.lvsShared || []).filter(function (k) { return ng.attributes[k] === g.attributes[k]; });
      R.meshes.push({ m: m, geo: g, bc: true }); m.userData.lookOrig = { geo: g }; m.geometry = ng;
    });
  }
  function marksKey(who) {
    var ud = who.src && who.src.userData || {}, f = ud.fileName || "";
    return (who.modelId || "body:loaded") + (f && /^body:(loaded|hero)$/.test(who.modelId || "") ? "|" + f : "");
  }
  /* Look.joints: a rig's joint points (js/05b-wardrobe.js) where the look put them */
  function mapJoints(rig, j) {
    var R = rig && rig._lookR, ctx = R && R.ctx;
    if (!ctx || !j || (!ctx.Ms && !ctx.shape)) return j;
    var J = ctx.J, segs = [];
    for (var b = 0; b < J.P.length && b < (rig.nFixed || 29); b++) {
      var c = MAIN[b] !== undefined ? MAIN[b] : -1;
      if (c < 0) for (var k = 0; k < J.P.length; k++) if (J.par[k] === b) { c = k; break; }
      segs.push([b, J.P[b], c >= 0 ? J.P[c] : J.P[b]]);
    }
    var o = [0, 0, 0], a = V3(), dv = V3(), q = V3();
    function map(p) {
      a.set(p[0], p[1], p[2]);
      var best = 0, bd = 1e9;
      segs.forEach(function (s) { dv.copy(s[2]).sub(s[1]); var l2 = dv.lengthSq(), t = l2 > 1e-9 ? clamp(q.copy(a).sub(s[1]).dot(dv) / l2, 0, 1) : 0; var d = q.copy(s[1]).addScaledVector(dv, t).distanceTo(a); if (d < bd) { bd = d; best = s[0]; } });
      var x = p[0], y = p[1], z = p[2];
      if (best === 2 && ctx.shape) { shapeHead(ctx, x, y, z, 1, o); x = o[0]; y = o[1]; z = o[2]; }
      if (ctx.Ms && ctx.Ms[best]) { mul(ctx.Ms[best], x, y, z, o); x = o[0]; y = o[1]; z = o[2]; }
      return [x, y, z];
    }
    function walk(v, depth) {
      if (Array.isArray(v)) {
        if (v.length === 3 && typeof v[0] === "number" && typeof v[1] === "number" && typeof v[2] === "number") return map(v);
        return depth < 3 ? v.map(function (x) { return walk(x, depth + 1); }) : v;
      }
      if (v && typeof v === "object" && depth < 3 && !(v.isVector3)) { var out = {}; for (var k2 in v) out[k2] = walk(v[k2], depth + 1); return out; }
      return v;
    }
    return walk(j, 0);
  }

  /* ---------------- colours: in the shader, the texture kept ---------------- */
  var LUM = "vec3(0.2126, 0.7152, 0.0722)";
  var SKIN_LIKE = [
    "float lkSkinLike(vec3 c) { vec3 s = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b)); if (mx < 0.06 || !(s.r >= s.g && s.g >= s.b)) return 0.0;",
    "  float sat = (mx - mn) / mx, h = (s.g - s.b) / max(mx - mn, 1e-3); return smoothstep(0.06, 0.16, sat) * (1.0 - smoothstep(0.7, 0.85, sat)) * (1.0 - smoothstep(0.75, 0.95, h)); }"
  ].join("\n");
  var SKIN_PARS = [
    "uniform vec3 uLkMul; uniform vec4 uLkFx; uniform vec4 uLkE; uniform vec4 uLkM; uniform vec4 uLkC; uniform float uLkIpd; uniform float uLkSk;",
    // (one picture for skin and clothes, as some loaded models have: only the skin-coloured parts change)
    SKIN_LIKE,
    "varying vec3 vLkP; varying vec3 vLkN; float lkHt = 0.0;",
    "float lkG(float d, float w) { return exp(-(d * d) / (w * w)); }",
    "float lkSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }",
    // lines in the skin (forehead, the corners of the eyes, smile lines, the neck): 0 = none, 1 = a groove
    "float lkLines(vec3 p, vec3 n) {",
    "  float s = uLkE.w; if (s <= 0.0) return 0.0;",
    "  float x = (p.x - uLkE.x) / s, y = (p.y - uLkE.y) / s, z = (p.z - uLkE.z) / s, fr = smoothstep(-0.1, 0.35, n.z), ax = abs(x), g = 0.0;",
    "  float e = uLkIpd / s * 0.5;",
    // forehead: a few long waves above the brows
    "  float fy = y - 0.026 - 0.0016 * sin(x * 55.0); float fm = smoothstep(0.0, 0.006, fy) * (1.0 - smoothstep(0.042, 0.05, fy)) * (1.0 - smoothstep(0.035, 0.05, ax)) * fr * step(-0.07, z);",
    "  g += fm * lkG(fract(fy / 0.0105) - 0.5, 0.14) * 0.8;",
    // the corners of the eyes: short fans of lines
    "  vec2 cf = vec2(ax - e - 0.017, y + 0.002); float cr = length(cf), ca = atan(cf.y, max(cf.x, 1e-4));",
    "  float cm = smoothstep(0.002, 0.006, cr) * (1.0 - smoothstep(0.012, 0.019, cr)) * step(0.0, cf.x + 0.004) * (1.0 - smoothstep(0.9, 1.25, abs(ca))) * step(-0.05, z);",
    "  g += cm * lkG(sin(ca * 7.0), 0.45) * 0.6 * (1.0 - smoothstep(0.006, 0.019, cr) * 0.5);",
    // the smile lines, from the side of the nose past the corners of the mouth
    "  vec2 q = vec2(ax, (p.y - uLkE.y) / s); vec2 na = vec2(0.019, (uLkC.y - uLkE.y) / s - 0.002), nb = vec2(uLkM.w / s * 0.5 + 0.009, (uLkM.y - uLkE.y) / s - 0.016);",
    "  float sd = lkSeg(q, na, nb); g += lkG(sd, 0.0024) * 0.75 * fr * step(-0.06, z) * (1.0 - smoothstep(0.004, 0.0065, q.y - na.y));",
    // the neck: rings round the front
    "  float ny = (p.y - uLkC.x) / s, nkm = (1.0 - smoothstep(-0.02, -0.012, ny)) * smoothstep(-0.085, -0.06, ny) * smoothstep(0.1, 0.5, n.z) * (1.0 - smoothstep(0.035, 0.055, ax));",
    "  g += nkm * lkG(fract(ny / 0.016) - 0.5, 0.13) * 0.5;",
    "  return clamp(g, 0.0, 1.0);",
    "}",
    "float lkBlush(vec3 p) { float s = uLkE.w; if (s <= 0.0) return 0.0; float x = abs(p.x - uLkE.x) / s, y = (p.y - uLkE.y) / s; return lkG(length(vec2(x - uLkIpd / s * 0.62, y + 0.03)), 0.017) * step(-0.06, (p.z - uLkE.z) / s); }"
  ].join("\n");
  var SKIN_FRAG = [
    "diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uLkMul, uLkSk > 0.5 ? lkSkinLike(diffuseColor.rgb) : 1.0);",
    "if (uLkFx.w > 0.5) {",
    "  float lkL = dot(diffuseColor.rgb, " + LUM + ");",
    "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lkL), 0.22 * uLkFx.x) * (1.0 - 0.05 * uLkFx.x);",
    "  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.8, 0.82), clamp(lkBlush(vLkP) * uLkFx.z * 0.7, 0.0, 1.0));",
    "  lkHt = uLkFx.y > 0.001 ? lkLines(vLkP, normalize(vLkN)) * uLkFx.y : 0.0;",
    "  diffuseColor.rgb *= 1.0 - 0.13 * lkHt;",
    "}"
  ].join("\n");
  var SKIN_NORMAL = [
    "if (lkHt > 0.0005) {",
    "  vec3 lkPx = dFdx(-vViewPosition), lkPy = dFdy(-vViewPosition); float lkHx = dFdx(lkHt), lkHy = dFdy(lkHt);",
    "  vec3 lkR1 = cross(lkPy, normal), lkR2 = cross(normal, lkPx); float lkDet = dot(lkPx, lkR1) * faceDirection;",
    "  vec3 lkGr = sign(lkDet) * (lkHx * lkR1 + lkHy * lkR2) * 0.0006 * uLkE.w;",
    "  normal = normalize(abs(lkDet) * normal - lkGr);",
    "}"
  ].join("\n");
  // hair: the colour by the picture's brightness against its base (uLkG.y); on a very dark picture (uLkG.w = 1) a
  // strand far brighter than the base (a parting) is held to 5 times it, not let glow. Grey mixed in by eye (sRGB),
  // the amount already eased in applyColours(): a little grey stays a little
  var HAIR_GREY = "vec3 lkGrey(vec3 c, float a) { float lkR = clamp(0.6 + 0.5 * dot(c, " + LUM + ") / max(uLkG.z, 1e-4), 0.4, 1.3);" +
    " return pow(mix(pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)), pow(vec3(0.56, 0.55, 0.53) * lkR, vec3(1.0 / 2.2)), clamp(a, 0.0, 0.97)), vec3(2.2)); }";
  var HAIR_PARS = "uniform vec4 uLkH; uniform vec4 uLkG; varying vec3 vLkP; varying vec3 vLkN;\n" + HAIR_GREY;
  var HAIR_TINT = [
    "float lkL = dot(diffuseColor.rgb, " + LUM + ");",
    "if (uLkH.w > 0.0) { float lkQ = max(lkL, 1e-5) / max(uLkG.y, 1e-4); if (uLkG.w > 0.5 && lkQ > 3.0) lkQ = 3.0 + 2.0 * (1.0 - exp((3.0 - lkQ) * 0.5));",
    "  diffuseColor.rgb = mix(diffuseColor.rgb, uLkH.rgb * pow(lkQ, 0.85), uLkH.w); }",
    "float lkS = uLkG.x > 0.0 ? fract(sin(dot(floor(vLkP * LK_GRAIN), vec3(12.9898, 78.233, 37.719))) * 43758.5453) : 0.0;",
    "if (uLkG.x > 0.0) diffuseColor.rgb = lkGrey(diffuseColor.rgb, uLkG.x * (0.7 + 0.45 * lkS));"
  ].join("\n");
  var HAIR_FRAG = "{ " + HAIR_TINT.replace("LK_GRAIN", "300.0") + " }";
  // a beard or brows: hair (a finer grain of grey), but texels that are skin (a stubble shell, the skin round a chin patch:
  // skin-like and brighter than uLkB.w) take the skin's colour (uLkB.rgb, dull uLkS.x) as the skin does, and grey as
  // much as they are darker than the skin (uLkS.y its brightness): a stubble's shadow goes grey, bare skin doesn't
  var BEARD_PARS = HAIR_PARS + "\nuniform vec4 uLkB; uniform vec2 uLkS;\n" + SKIN_LIKE;
  var BEARD_FRAG = [
    "{ vec3 lkC0 = diffuseColor.rgb; " + HAIR_TINT.replace("LK_GRAIN", "900.0"),
    "  float lkK = uLkB.w > 0.0 ? lkSkinLike(lkC0) * smoothstep(uLkB.w, 2.0 * uLkB.w, dot(lkC0, " + LUM + ")) : 0.0;",
    "  if (lkK > 0.0) { vec3 lkT = lkC0 * uLkB.rgb; lkT = mix(lkT, vec3(dot(lkT, " + LUM + ")), 0.22 * uLkS.x) * (1.0 - 0.05 * uLkS.x);",
    "    if (uLkG.x > 0.0) lkT = lkGrey(lkT, uLkG.x * (0.7 + 0.45 * lkS) * clamp(1.0 - dot(lkC0, " + LUM + ") / max(uLkS.y, 1e-4), 0.0, 1.0));",
    "    diffuseColor.rgb = mix(diffuseColor.rgb, lkT, lkK); } }"
  ].join("\n");
  var EYE_PARS = "uniform vec4 uLkI; uniform vec4 uLkE0; uniform vec4 uLkE1; uniform float uLkIb; varying vec3 vLkP; varying vec3 vLkN;" +
    "float lkIris(vec3 p, vec4 c) { if (c.w <= 0.0) return 0.0; vec3 d = p - c.xyz; if (d.z < 0.0) return 0.0; float r = length(d.xy) / c.w; return 1.0 - smoothstep(0.36, 0.48, r); }";
  var EYE_FRAG = "if (uLkI.w > 0.0) { float lkM = max(lkIris(vLkP, uLkE0), lkIris(vLkP, uLkE1)); if (lkM > 0.0) { float lkL = dot(diffuseColor.rgb, " + LUM + ");" +
    " vec3 lkC = uLkI.rgb * clamp(lkL / max(uLkIb, 1e-3), 0.0, 1.8); diffuseColor.rgb = mix(diffuseColor.rgb, lkC, lkM * uLkI.w); } }";
  var UNI = new WeakMap();
  function uniOf(mat, kind) {
    var U = UNI.get(mat);
    if (!U) {
      U = kind === "skin" ? { uLkMul: { value: new THREE.Vector3(1, 1, 1) }, uLkFx: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkE: { value: new THREE.Vector4(0, 0, 0, 0) },
        uLkM: { value: new THREE.Vector4(0, 0, 0, 0.05) }, uLkC: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkIpd: { value: 0.062 }, uLkSk: { value: 0 } }
        : kind === "hair" ? { uLkH: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkG: { value: new THREE.Vector4(0, 0.05, 0.05, 0) } }
          : kind === "beard" ? { uLkH: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkG: { value: new THREE.Vector4(0, 0.05, 0.05, 0) }, uLkB: { value: new THREE.Vector4(1, 1, 1, 0) }, uLkS: { value: new THREE.Vector2(0, 0) } }
          : { uLkI: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkE0: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkE1: { value: new THREE.Vector4(0, 0, 0, 0) }, uLkIb: { value: 0.1 } };
      UNI.set(mat, U);
    }
    return U;
  }
  function patchMat(mat, kind) {
    if (!mat || mat.userData.lkPatch === kind) return mat;
    if (mat.userData.lkPatch) return mat;           // (one kind per material)
    if (!mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial && !mat.isMeshLambertMaterial && !mat.isMeshPhongMaterial && !mat.isMeshToonMaterial) return mat;
    mat.userData.lkPatch = kind;
    var prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      var U = uniOf(this, kind); for (var k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = "varying vec3 vLkP; varying vec3 vLkN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLkP = position; vLkN = normal;");
      var pars = kind === "skin" ? SKIN_PARS : kind === "hair" ? HAIR_PARS : kind === "beard" ? BEARD_PARS : EYE_PARS, frag = kind === "skin" ? SKIN_FRAG : kind === "hair" ? HAIR_FRAG : kind === "beard" ? BEARD_FRAG : EYE_FRAG;
      var fs = pars + "\n" + sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n" + frag);
      if (kind === "skin" && fs.indexOf("#include <normal_fragment_maps>") >= 0 && fs.indexOf("vViewPosition") >= 0) fs = fs.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + SKIN_NORMAL);
      else if (kind === "skin") fs = fs.replace("lkHt = uLkFx.y", "lkHt = 0.0 * uLkFx.y");
      sh.fragmentShader = fs;
    };
    mat.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : "") + "|lk-" + kind + "1"; };
    mat.needsUpdate = true;
    return mat;
  }
  function copyMat(m) { var n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; n.userData = Object.assign({}, m.userData); return n; }
  function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

  /* the average colour of a material where a mesh uses it (texture × colour, linear) */
  var AVG = new WeakMap(), cv = null;
  function skinPx(r, g, b) { var mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx < 15 || !(r >= g && g >= b)) return false; var sat = (mx - mn) / mx; return sat > 0.1 && sat < 0.75 && (g - b) / Math.max(1, mx - mn) < 0.85; }
  var TAVG = new WeakMap();    // (the picture's own average, per set of uvs: the city's people share it)
  // (dark: a beard's hair only, without its skin-coloured texels brighter than that, out.share: how much of it they are;
  // out.med: the middle brightness)
  function texAvg(mat, geo, mask, fb, skinOnly, dark) {
    var dk = dark ? "d" + dark.toFixed(4) : "";
    var key = mat.map ? mat.map.uuid + "|" + (mask ? "m" : "") + (skinOnly ? "s" : "") + dk : "c", cache = AVG.get(mat) || {};
    if (cache[key]) return cache[key];
    var c = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1], t = [0.55, 0.4, 0.32];
    var img = mat.map && mat.map.image, uv = geo && geo.attributes.uv;
    var tc = !mask && uv && mat.map ? (TAVG.get(uv) || {}) : null, tk = mat.map ? mat.map.uuid + (skinOnly ? "s" : "") + (fb ? "f" : "") + dk : "";
    if (tc && tc[tk]) { t = tc[tk]; img = null; uv = null; }
    if (img && (img.width || img.videoWidth) && uv) {
      try {
        var W = 64, H = 64; cv = cv || document.createElement("canvas"); cv.width = W; cv.height = H;
        var cx = cv.getContext("2d", { willReadFrequently: true }); cx.clearRect(0, 0, W, H); cx.drawImage(img, 0, 0, W, H);
        var px = cx.getImageData(0, 0, W, H).data, n = uv.count, step = Math.max(1, Math.floor(n / 4000)), s = [0, 0, 0], k = 0, flip = mat.map.flipY, ls = [], sk = 0;
        for (var i = 0; i < n; i += step) {
          if (mask && !mask(i)) continue;
          var u = uv.getX(i), v = uv.getY(i); u = u - Math.floor(u); v = v - Math.floor(v); if (flip) v = 1 - v;
          var o = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 4;
          var a = px[o + 3] / 255; if (a < 0.15 || (skinOnly && !skinPx(px[o], px[o + 1], px[o + 2]))) continue;
          var r0 = sl(px[o] / 255), g0 = sl(px[o + 1] / 255), b0 = sl(px[o + 2] / 255), l0 = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;
          if (dark && l0 > dark && skinPx(px[o], px[o + 1], px[o + 2])) { sk++; continue; }
          s[0] += a * r0; s[1] += a * g0; s[2] += a * b0; k += a; ls.push(l0);
        }
        if (k > 3) { t = [s[0] / k, s[1] / k, s[2] / k]; t.med = median(ls); } else if (fb) t = fb.slice();
        if (dark) t.share = sk / Math.max(1, sk + ls.length);
        if (tc) { tc[tk] = t; TAVG.set(geo.attributes.uv, tc); }
      } catch (e) { /* a picture we can't read: a typical skin */ }
    } else if (!mat.map) t = [1, 1, 1];
    var out = [Math.max(1e-4, t[0] * c[0]), Math.max(1e-4, t[1] * c[1]), Math.max(1e-4, t[2] * c[2])];
    if (t.med !== undefined) out.med = Math.max(1e-4, t.med * lumOf(c));
    if (t.share !== undefined) out.share = t.share;
    cache[key] = out; AVG.set(mat, cache);
    return out;
  }
  function sl(x) { return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }
  function lumOf(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

  /* which materials are skin, hair or eyes on a body */
  function guessSkin(m, mat) {
    var n = (mat.name || "") + " " + mname(m);
    if (/^skin/i.test(mat.name || "")) return true;
    if (NOT_SKIN.test(n) && !/^skin/i.test(mat.name || "")) return false;
    return /skin|body|flesh|face|head|arm|leg|hand|foot|torso/i.test(n);
  }
  // a beard, moustache or brows: sorted so in 🎒 (js/05h-inventory.js), or by its name
  function beardOf(o) {
    if (o.userData.hairItem) return false;
    var id = o.userData.invItem, I = LVS.Inventory, d = null;
    if (id && I && I._data) { try { d = I._data(); } catch (e) { d = null; } }
    var it = d && d.items ? d.items[id] : null;
    return !!(it && it.kind === "beard") || BEARD_RX.test(nameOf(o));
  }
  function colourParts(rig, who) {
    var out = [], ticks = db().skin[marksKey(who)] || {}, biggest = null, nb = 0, anySkin = false;
    rig.root.traverse(function (o) {
      if (!(o.isMesh || o.isSkinnedMesh) || !o.material || o.userData.isCloth || o.userData.mpart || o.userData.isWeightOverlay) return;
      if (o.userData.noFace && !o.userData.faceMorph) return;
      var mats = matsOf(o), kind = partOf(o), hair = o.userData.hairItem || HAIR_RX.test(nameOf(o)) && !NOT_HAIR.test(nameOf(o)), beard = beardOf(o);
      var brow = beard && /brow(?!n)/i.test(nameOf(o)) && !/beard|moustache|mustache|goatee|stubble|sideburn/i.test(nameOf(o));
      mats.forEach(function (mt, i) {
        var mn = mt.name || "(no name)", c = null;
        if (kind === "eye" && !/cornea/i.test(mn)) c = "eye";
        else if (kind === "cornea" || kind === "teeth" || kind === "tongue") c = null;
        else if (beard && !/^skin/i.test(mn)) c = "beard";
        else if (o.userData.hairItem || (HAIR_RX.test(mn + " " + (o.name || "")) && !NOT_HAIR.test(mn) && !/^skin/i.test(mn))) c = "hair";
        else if (hair && !/^skin/i.test(mn)) c = "hair";
        else if (ticks[mn] !== undefined) c = ticks[mn] ? "skin" : null;
        else if (guessSkin(o, mt)) c = "skin";
        if (ticks[mn] === true && c !== "eye") c = "skin";
        if (c === "skin") anySkin = true;
        out.push({ m: o, i: i, mat: mt, name: mn, kind: c, brow: brow });
        if (o.isSkinnedMesh && kind === "soft" && !hair && !beard) { var cnt = o.geometry.attributes.position.count; if (cnt > nb) { nb = cnt; biggest = { m: o, i: i, mn: mn }; } }
      });
    });
    // nothing named skin: her body is (a loaded model's one material). Not simply the biggest mesh: long
    // hair under a plain name ("Object_7") can outnumber her body, and painted skin-coloured she'd look bald.
    // The wardrobe's choice goes by the bones each mesh is skinned to (js/05b-wardrobe.js), with the rest
    // of a body split into torso / arms / legs.
    var bodyMs = biggest ? [biggest.m] : [];
    if (!anySkin && LVS.Wardrobe && LVS.Wardrobe.dressSource) {
      try {
        var wb = LVS.Wardrobe.bodyOf(rig), D = wb && wb.isSkinnedMesh && out.some(function (e) { return e.m === wb && e.kind !== "hair"; }) ? LVS.Wardrobe.dressSource(rig, wb) : null;
        if (D) bodyMs = D.parts ? D.parts.map(function (p) { return p.m; }) : [wb];
      } catch (e) {}
    }
    if (!anySkin && bodyMs.length) out.forEach(function (e) { if (bodyMs.indexOf(e.m) >= 0 && e.kind !== "hair" && e.kind !== "beard" && ticks[e.name] !== false && !/hair|eye|teeth|tongue|nail/i.test(e.name)) e.kind = "skin"; });
    return out;
  }

  /* a landmark point of the made body where the look puts it */
  function mapPt(ctx, p) {
    if (!ctx || !p) return p;
    var o = [0, 0, 0], t = [0, 0, 0], x = p[0], y = p[1], z = p[2];
    if (ctx.ops.length) { faceDisp(ctx.ops, x, y, z, t); x += t[0]; y += t[1]; z += t[2]; }
    shapeHead(ctx, x, y, z, 1, o); x = o[0]; y = o[1]; z = o[2];
    if (ctx.Ms && ctx.Ms[2]) { mul(ctx.Ms[2], x, y, z, o); x = o[0]; y = o[1]; z = o[2]; }
    return [x, y, z];
  }
  function lmAfter(lm, ctx) {
    if (!lm || !lm.ok) return null;
    if (!ctx) return lm;
    var m = Object.assign({}, lm), hs = ctx.headS || 1;
    ["nose", "eyeL", "eyeR", "mouth"].forEach(function (k) { m[k] = mapPt(ctx, lm[k]); });
    var c = mapPt(ctx, [lm.cx, lm.chinY, lm.chinZ]); m.cx = m.nose[0]; m.chinY = c[1]; m.chinZ = c[2];
    m.eyeY = (m.eyeL[1] + m.eyeR[1]) / 2; m.ipd = Math.abs(m.eyeL[0] - m.eyeR[0]); m.s = lm.s * hs; m.eyeRad = lm.eyeRad * (1 + 0.22 * (ctx.L.eyeSize || 0)) * hs;
    m.mw = lm.mw * (1 + 0.18 * (ctx.L.mouthSize || 0)) * (1 + 0.22 * (ctx.L.mouthW || 0)) * hs;
    m.neckY = ctx.P2 && ctx.P2[2] ? ctx.P2[2].y : lm.neckY;
    return m;
  }
  function skinMul(L, base) {
    var u = UNDER[L.under] || UNDER[""], m = [u[0], u[1], u[2]];
    if (L.skin) { var t = lin(L.skin); [t.r, t.g, t.b].forEach(function (v, i) { m[i] *= clamp(v / base[i], 0.04, 7); }); }
    var tan = clamp(L.tan || 0, 0, 1), tn = [0.74, 0.6, 0.48];
    for (var i = 0; i < 3; i++) m[i] *= 1 + (tn[i] - 1) * tan * 0.65;
    return m;
  }
  function setSkinU(U, L, fx, lm, base, blush, bi) {
    var m = skinMul(L, base); U.uLkMul.value.set(m[0], m[1], m[2]);
    var on = lm && lm.ok, loc = function (p) { return bi ? V3(p[0], p[1], p[2]).applyMatrix4(bi) : V3(p[0], p[1], p[2]); };
    if (on) {
      var e = loc([lm.cx, lm.eyeY, (lm.eyeL[2] + lm.eyeR[2]) / 2]), mo = loc(lm.mouth), no = loc(lm.nose), ch = loc([lm.cx, lm.chinY, lm.chinZ]);
      U.uLkE.value.set(e.x, e.y, e.z, lm.s); U.uLkM.value.set(mo.x, mo.y, mo.z, lm.mw); U.uLkC.value.set(ch.y, no.y, no.z, lm.neckY || 0); U.uLkIpd.value = lm.ipd;
    } else U.uLkE.value.set(0, 0, 0, 0);
    U.uLkFx.value.set(fx.dull, on ? fx.lines : 0, on ? blush : 0, Math.abs(fx.dull) > 0.001 || (on && (fx.lines > 0.001 || blush > 0.001)) ? 1 : 0);
  }
  var OWN = new WeakMap();
  /* the colours of a look on a rig (materials of its own, patched once) */
  function applyColours(who, L, info, lm) {
    var rig = who.rig, fx = ageFx(L, info), C = rig._lookC || (rig._lookC = { swaps: [] }), parts = colourParts(rig, who);
    var want = !!(L.skin || L.under || L.tan > 0 || L.blush > 0 || Math.abs(fx.dull) > 0.001 || fx.lines > 0 || L.hair || fx.grey > 0 || L.eye);
    if (!want) { restoreColours(rig); return; }
    var bi = null; rig.root.traverse(function (o) { if (!bi && o.isSkinnedMesh && !o.bindMatrix.equals(new THREE.Matrix4())) bi = o.bindMatrixInverse; });
    // one base for all the skin (the face and body pictures meet at the neck: one ratio keeps the seam)
    var skinBase = null, nb = -1;
    parts.forEach(function (e) { if (e.kind === "skin" && e.m.isSkinnedMesh) { var c = e.m.geometry.attributes.position.count + (/^skin/i.test(e.name) ? 1e9 : 0); if (c > nb) { nb = c; skinBase = e; } } });
    var sbase = skinBase ? texAvg(skinBase.mat, skinBase.m.geometry, null, null, !/^skin/i.test(skinBase.name)) : null;
    // hair and beards: the picture's base brightness (a beard's without its skin-coloured texels). A part cut in
    // tiles (Hair_Short_mat.001_T1, _T2 …: one picture in pieces) has one base for all its tiles, each its own colour.
    var slum = sbase ? lumOf(sbase) : 0, tiles = {};
    var hairBase = function (e) { return texAvg(e.mat, e.m.geometry, null, [0.03, 0.02, 0.015], false, e.kind === "beard" && slum ? 0.25 * slum : 0); };
    var tileKey = function (e) { return /_T\d+$/i.test(e.name) ? e.kind + "|" + e.name.replace(/_T\d+$/i, "") : null; };
    var colOf = function (mt) { return mt.color ? [Math.max(1e-4, mt.color.r), Math.max(1e-4, mt.color.g), Math.max(1e-4, mt.color.b)] : [1, 1, 1]; };
    parts.forEach(function (e) {
      if ((e.kind !== "hair" && e.kind !== "beard") || !tileKey(e)) return;
      var b = hairBase(e), c = colOf(e.mat), n = e.m.geometry.attributes.position.count, T = tiles[tileKey(e)] || (tiles[tileKey(e)] = { s: [0, 0, 0], med: 0, share: 0, n: 0 });
      for (var q = 0; q < 3; q++) T.s[q] += n * b[q] / c[q];
      T.med += n * (b.med !== undefined ? b.med : lumOf(b)) / lumOf(c); T.share += n * (b.share || 0); T.n += n;
    });
    var baseOf = function (e) {
      var T = tiles[tileKey(e)]; if (!T || !T.n) return hairBase(e);
      var c = colOf(e.mat), o = [0, 1, 2].map(function (q) { return Math.max(1e-4, T.s[q] / T.n * c[q]); });
      o.med = Math.max(1e-4, T.med / T.n * lumOf(c)); o.share = T.share / T.n; return o;
    };
    parts.forEach(function (e) {
      if (!e.kind) return;
      if (e.kind === "hair" && !(L.hair || fx.grey > 0)) return;
      if (e.kind === "eye" && !L.eye) return;
      var mat = e.mat;
      if (OWN.get(mat) !== rig) {
        var orig = mat; mat = copyMat(orig); OWN.set(mat, rig);
        C.swaps.push({ m: e.m, i: e.i, orig: orig, mat: mat });
        if (Array.isArray(e.m.material)) { var arr = e.m.material.slice(); arr[e.i] = mat; e.m.material = arr; } else e.m.material = mat;
        AVG.set(mat, AVG.get(orig));
        e.mat = mat;
      }
      patchMat(mat, e.kind);
      if (mat.userData.lkPatch !== e.kind) return;
      var U = uniOf(mat, e.kind), base = e.kind === "hair" || e.kind === "beard" ? baseOf(e) : texAvg(mat, e.m.geometry, null, null);
      if (e.kind === "skin") { setSkinU(U, L, fx, lm, sbase || base, info.child ? 0 : L.blush, bi); U.uLkSk.value = /^skin/i.test(e.name) ? 0 : 1; }
      else if (e.kind === "hair" || e.kind === "beard") {
        // (a picture with a few very bright strands, partings, goes by its middle brightness; a very dark one keeps them in check)
        var bl = lumOf(base); if (base.med !== undefined) bl = Math.min(bl, 2 * base.med);
        var g = fx.grey, gx = g * g * (3 - 2 * g) * (e.brow ? 0.5 : 1), dk = bl < 0.03 ? 1 : 0;   // (brows grey half as much)
        if (L.hair) { var h = lin(L.hair); U.uLkH.value.set(h.r, h.g, h.b, 1); U.uLkG.value.set(gx, bl, Math.max(0.01, 0.2126 * h.r + 0.7152 * h.g + 0.0722 * h.b), dk); }
        else { U.uLkH.value.set(0, 0, 0, 0); U.uLkG.value.set(gx, bl, bl, dk); }
        // (a beard's skin texels: from a quarter of the skin's brightness up, lower on a shell that is mostly skin, a stubble)
        if (e.kind === "beard") { var sm = sbase ? skinMul(L, sbase) : [1, 1, 1]; U.uLkB.value.set(sm[0], sm[1], sm[2], slum * (0.25 - 0.15 * (base.share || 0))); U.uLkS.value.set(fx.dull, slum); }
      } else if (e.kind === "eye") {
        var ec = lin(L.eye), r = lm && lm.ok ? lm.eyeRad : 0;
        U.uLkI.value.set(ec.r, ec.g, ec.b, r > 0 ? 1 : 0);
        if (r > 0) {
          var a = lm.eyeL, b = lm.eyeR, A = bi ? V3(a[0], a[1], a[2]).applyMatrix4(bi) : V3(a[0], a[1], a[2]), B2 = bi ? V3(b[0], b[1], b[2]).applyMatrix4(bi) : V3(b[0], b[1], b[2]);
          U.uLkE0.value.set(A.x, A.y, A.z, r); U.uLkE1.value.set(B2.x, B2.y, B2.z, r);
          var P = e.m.geometry.attributes.position, near = function (i) { var x = P.getX(i), y = P.getY(i), z = P.getZ(i); return [A, B2].some(function (c) { var dz = z - c.z; return dz > 0 && Math.hypot(x - c.x, y - c.y) < 0.4 * r; }); };
          var ib = texAvg(mat, e.m.geometry, near, [0.09, 0.07, 0.05]); U.uLkIb.value = Math.max(0.005, lumOf(ib));
        }
      }
    });
    // what this look no longer colours goes back
    C.swaps = C.swaps.filter(function (s) {
      var e = null; parts.forEach(function (q) { if (q.mat === s.mat) e = q; });
      var keep = e && e.kind && !(e.kind === "hair" && !(L.hair || fx.grey > 0)) && !(e.kind === "eye" && !L.eye);
      if (!keep) { putMat(s); return false; }
      return true;
    });
  }
  function putMat(s) {
    if (Array.isArray(s.m.material)) { var arr = s.m.material.slice(), k = arr.indexOf(s.mat); if (k >= 0) { arr[k] = s.orig; s.m.material = arr; } }
    else if (s.m.material === s.mat) s.m.material = s.orig;
    // (the clothes' hiding of the skin under them came after: put it on the material we give back)
    if (s.mat.userData.lvsHide && !s.orig.userData.lvsHide && LVS.Wardrobe && LVS.Wardrobe.patchBodyMaterial) { try { LVS.Wardrobe.patchBodyMaterial(s.m); } catch (e) {} }
    s.mat.dispose();
  }
  function restoreColours(rig) { var C = rig && rig._lookC; if (!C) return; C.swaps.forEach(putMat); rig._lookC = null; }

  /* ---------------- whose look, and putting it on ---------------- */
  function modelIdOf(src) { try { return LVS.ModelInfo && src ? LVS.ModelInfo.body(src).id : null; } catch (e) { return null; } }
  function standH(rig) {
    if (rig._lkH0) return rig._lkH0;
    var best = null, nb = -1, skin = [];
    rig.root.traverse(function (o) {
      if (!o.isSkinnedMesh || o.userData.isCloth || o.userData.mpart || o.userData.noFace) return;
      var g = origGeo(o), n = g.attributes.position.count;
      if (matsOf(o).some(function (mt) { return /^skin/i.test(mt.name || ""); })) skin.push(o);
      if (n > nb) { nb = n; best = g; }
    });
    if (!best) return 1.7;
    if (!best.boundingBox) best.computeBoundingBox();
    var ws = V3(); rig.root.getWorldScale(ws);
    var h = (best.boundingBox.max.y - best.boundingBox.min.y) * (ws.y || 1);
    // the skin itself, all its parts, where it stands now: a body that comes in its own clothes can have a garment
    // for its biggest mesh, and its meshes points in units of their own (the N6 cast); kept when the two agree
    if (skin.length) {
      rig.root.updateMatrixWorld(true);
      var lo = Infinity, hi = -Infinity, v = V3();
      skin.forEach(function (o) {
        var n = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 1500));
        for (var i = 0; i < n; i += step) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.y < lo) lo = v.y; if (v.y > hi) hi = v.y; }
      });
      var hs = hi - lo;
      if (hs > 0.5 && hs < 4 && Math.abs(hs / h - 1) > 0.25) h = hs;
    }
    rig._lkH0 = h > 0.3 && h < 4 ? h : 1.7;
    return rig._lkH0;
  }
  function whoPlayer() {
    var s = S(), p = s && s.player;
    if (!p || !p.rig || p.rig.isProcedural || !p.root || p.humanRig) return null;
    var mid = modelIdOf(p.customSrc);
    if (!mid && p.resident) mid = "body:" + (p.resident.form || p.resident.kind);
    if (!mid) return null;
    return { rig: p.rig, src: p.customSrc || null, modelId: mid, person: p.resident || null, joints: p.joints, kind: "player",
      charId: p.resident ? "res:" + p.resident.id : mid, name: p.resident ? (p.resident.first || p.resident.name || "this character") : null };
  }
  function lookFor(who) {
    var o = db().looks, L = null;
    if (who.charId && o[who.charId]) L = o[who.charId];
    else if (who.kind === "player" || who.kind === "cast") L = o[who.modelId];
    else if (o[who.modelId] && o[who.modelId].crowd) L = o[who.modelId];
    // 👪 a resident in a body of their own (played, dressed …): the look their group's 🎲 gives them (js/06y-citizens.js)
    if (!(who.charId && o[who.charId]) && who.person && !who.person.bodyOf && (who.kind === "res" || who.kind === "player") && LVS.Citizens && LVS.Citizens.look) {
      var C = null; try { C = LVS.Citizens.look(who.person, formOfR(who.person)); } catch (e) { C = null; }
      if (C) return citLook(L ? full(L) : blank(), C);
    }
    return L ? full(L) : null;
  }
  /* 👪 a group's 🎲 look on top of a body's look: shared shape numbers added, their own colours and age */
  function citLook(base, C) {
    var L = full(base);
    Object.keys(C.shape || {}).forEach(function (k) { if (SLK[k]) L[k] = clamp(num(L[k], SLK[k][1]) + C.shape[k], SLK[k][3], SLK[k][4]); });
    ["skin", "under", "hair", "eye"].forEach(function (k) { if (C[k] !== undefined && C[k] !== null) L[k] = C[k]; });
    if (C.tan !== undefined) L.tan = C.tan;
    if (C.grey !== undefined) L.grey = Math.max(L.grey || 0, C.grey);
    if (C.age !== undefined) L.age = C.age;
    return L;
  }
  function shapeSig(L, info, who) { return JSON.stringify([SHAPE_KEYS.map(function (k) { return L[k]; }), ageFx(L, info).sag > 0.01 ? Math.round(ageFx(L, info).sag * 50) : 0, info.child, db().marks[marksKey(who)] || 0]); }
  function colourSig(L, info, who) { return JSON.stringify([L.skin, L.under, L.tan, L.blush, L.hair, L.grey, L.eye, L.age, info.child, db().skin[marksKey(who)] || 0, shapeSig(L, info, who)]); }
  /* put a look on a body: always cut down to what its wearer may have first (🛡) */
  function applyLook(who, L0) {
    var rig = who.rig, info = wearer(who), L = clampLook(L0 || blank(), info);
    var ss = shapeSig(L, info, who), cs = colourSig(L, info, who);
    if (rig._lkSS !== ss) {
      try { applyShape(who, L, info); } catch (e) { warn("shape", e); }
      rig._lkSS = ss; rig._lkCS = null; rig._lkLM = undefined;
    }
    if (rig._lkCS !== cs) {
      var R = rig._lookR, lm = null;
      if (R && R.ctx) lm = lmAfter(R.ctx.lm, R.ctx);
      else {
        if (rig._lkLM === undefined) { try { rig._lkLM = landmarks(rig, rigMeshes(rig).filter(function (m) { return !m.userData.isCloth; }), db().marks[marksKey(who)] || null); } catch (e) { rig._lkLM = null; } }
        lm = rig._lkLM && rig._lkLM.ok ? rig._lkLM : null;
      }
      try { applyColours(who, L, info, lm); } catch (e) { warn("colours", e); }
      rig._lkCS = cs;
    }
    rig._lkInfo = info; rig._lkLook = L;
    return L;
  }
  function clearLook(who) {
    var rig = who.rig; if (!rig._lkSS && !rig._lookC && !rig._lookR) return;
    applyLook(who, blank());
  }

  /* ---------------- 👥 the city's people ---------------- */
  var VARIANTS = {}, JOBS = [], CROWD_LM = {};
  // (always the same number: "auto" graphics can change its level while you play, and the same person must keep their look)
  function nVar() { return 3; }
  function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; }
  function vary(base, form, vi, woman, child) {
    var r = seeded(hashStr(form) * 13 + vi * 101), L = full(base), add = function (k, v) { L[k] = clamp(L[k] + v, SLK[k][3], SLK[k][4]); };
    add("faceW", (r() - 0.5) * 0.9); add("jaw", (r() - 0.5) * (woman ? 0.6 : 1)); add("chin", (r() - 0.5) * 0.8); add("cheeks", (r() - 0.5) * 0.8);
    add("forehead", (r() - 0.5) * 0.6); add("noseSize", (r() - 0.5) * 0.8); add("noseW", (r() - 0.5) * 0.9);
    var f = (r() - 0.4) * (child ? 0.5 : 1.1); add("fat", f); add("faceFat", f * 0.4);
    if (woman) add("lips", (r() - 0.4) * 0.6); else if (!child) { add("belly", r() * 0.5); add("muscle", r() * 0.35); }
    return L;
  }
  function crowdInfo(R, form) { return wearer({ modelId: "body:" + form, person: R, rig: R.rig, kind: "crowd" }); }
  var UND = ["", "warm", "warm", "olive", "", "cool"];
  /* a resident's look: their own (res:<id>) as a whole; else the shared shapes and their own colours */
  function crowd(R, rig, form) {
    if (!R || !rig || rig.isProcedural) return;
    R._lkGen = gen;
    var o = db(), own = o.looks["res:" + R.id], cm = /^cast_([a-z0-9]+)_(?:man|woman)$/i.exec(form || ""), mod = o.looks["body:" + form] || (cm && o.looks["cast:" + cm[1]]);
    var who = { rig: rig, modelId: "body:" + form, person: R, kind: "crowd", cloth: true, charId: "res:" + R.id };
    if (own) { applyLook(who, full(own)); return; }
    if (rig._lkSS && rig._lookR && !rig._lookR.crowd) clearLook(who);   // their own look was taken away
    // 👪 their group's 🎲 look (js/06y-citizens.js): shared shapes from its ranges, colours and age of their own
    var C = null; if (LVS.Citizens && LVS.Citizens.look) { try { C = LVS.Citizens.look(R, form); } catch (e) { warn("citizens", e); } }
    if (!C && rig._lkCit) { JOBS = JOBS.filter(function (j) { return j.rig !== rig; }); restoreColours(rig); rig._lkCit = null; }
    if (C) { citCrowd(R, rig, form, who, C, mod && mod.crowd ? full(mod) : blank()); return; }
    if (!o.crowd && !(mod && mod.crowd)) { restoreCrowd(rig); clearLook(who); crowdPlain(rig); return; }
    var info = crowdInfo(R, form), woman = R.kind === "woman" || R.kind === "girl", V = nVar();
    var vi = o.crowd ? Math.floor(rf(R.seed * 5.17 + 0.3) * (V + 1)) % (V + 1) : 0;
    var base = mod && mod.crowd ? full(mod) : blank();
    var Lv = vi ? vary(base, form, vi, woman, info.child) : base;
    var age = ageOf(R);
    Lv.age = age === null ? null : Math.round(age);
    if (o.crowd) {
      if (!Lv.under) Lv.under = UND[Math.floor(rf(R.seed * 2.91 + 0.7) * UND.length) % UND.length];
      if (!(Lv.tan > 0)) Lv.tan = rf(R.seed * 4.37) < 0.35 ? 0.15 + 0.35 * rf(R.seed * 8.1) : 0;
    }
    var L = clampLook(Lv, info);
    rig._lkV = vi; rig._lkLook = L; rig._lkInfo = info;
    // (the shapes are shared, so they leave out what age does: that is in each one's own colours)
    var Ls = Object.assign({}, L, { age: null }), key = form + "|" + shapeSig(Ls, info, who);
    if (neutralShape(Ls)) { restoreCrowd(rig); crowdColours(R, rig, form, L, info, null); return; }
    var VR = VARIANTS[key] || (VARIANTS[key] = { key: key, form: form, L: Ls, info: info, geos: {}, prints: {}, ctx: null, inv: null });
    if (rig._lkVR === VR && rig._lookR) { crowdColours(R, rig, form, L, info, VR); return; }
    JOBS = JOBS.filter(function (j) { return j.rig !== rig; });
    JOBS.push({ R: R, rig: rig, form: form, VR: VR, L: L, info: info });
  }
  function citCrowd(R, rig, form, who, C, base) {
    var info = crowdInfo(R, form), L = clampLook(citLook(base, C), info);
    rig._lkV = C.vi; rig._lkLook = L; rig._lkInfo = info; rig._lkCit = C.sig || true;
    var Ls = Object.assign({}, L, { age: null }), key = form + "|" + shapeSig(Ls, info, who);
    JOBS = JOBS.filter(function (j) { return j.rig !== rig; });
    if (neutralShape(Ls)) { restoreCrowd(rig); JOBS.push({ R: R, rig: rig, form: form, VR: null, L: L, info: info, cit: true }); return; }
    var VR = VARIANTS[key] || (VARIANTS[key] = { key: key, form: form, L: Ls, info: info, geos: {}, prints: {}, ctx: null, inv: null });
    JOBS.push({ R: R, rig: rig, form: form, VR: rig._lkVR === VR && rig._lookR ? null : VR, keepVR: rig._lkVR === VR && rig._lookR ? VR : null, L: L, info: info, cit: true });
  }
  // their colours: skin tone, undertone, tan, hair colour and grey, eye colour, lines with age (their own materials)
  function citColours(R, rig, form, L, info, VR) {
    var lm = crowdLm(rig, form); if (VR && VR.ctx) lm = lmAfter(VR.ctx.lm || lm, VR.ctx);
    var who = { rig: rig, modelId: "body:" + form, person: R, kind: "crowd", cloth: true, charId: "res:" + R.id };
    applyColours(who, L, info, lm && lm.ok ? lm : null);
  }
  function crowdLm(rig, form) {
    if (CROWD_LM[form] === undefined) { try { CROWD_LM[form] = landmarks(rig, rigMeshes(rig).filter(function (m) { return !m.userData.isCloth; }), db().marks["body:" + form] || null); } catch (e) { CROWD_LM[form] = null; } }
    return CROWD_LM[form];
  }
  function printOf(g) {
    var a = g.attributes.position.array, n = a.length, h = n;
    for (var i = 0; i < 24; i++) { var k = Math.floor((i * 2654435761) % n); h = (h * 31 + Math.round(a[k] * 1e5)) % 1000000007; }
    return n + ":" + h;
  }
  function geoLike(src, pos, nor, mpo, mno) {
    var ng = new THREE.BufferGeometry();
    ng.index = src.index;
    Object.keys(src.attributes).forEach(function (k) { if (k !== "position" && k !== "normal") ng.setAttribute(k, src.attributes[k]); });
    ng.setAttribute("position", pos); if (nor) ng.setAttribute("normal", nor);
    if (src.boundingSphere) ng.boundingSphere = src.boundingSphere.clone(); else bounds(ng);
    Object.keys(src.morphAttributes || {}).forEach(function (k) { ng.morphAttributes[k] = src.morphAttributes[k]; });
    if (mpo) ng.morphAttributes.position = mpo; if (mno) ng.morphAttributes.normal = mno;
    ng.morphTargetsRelative = src.morphTargetsRelative;
    src.groups.forEach(function (gr) { ng.addGroup(gr.start, gr.count, gr.materialIndex); });
    ng.drawRange = { start: src.drawRange.start, count: src.drawRange.count };
    ng.userData = Object.assign({}, src.userData, { lookOwn: true, lookSrc: src.uuid });
    return ng;
  }
  // one step of the people's shapes: a mesh or two at a time, so walking about never stutters
  function crowdStep(budget) {
    var t0 = performance.now();
    while (JOBS.length && performance.now() - t0 < budget) {
      var J = JOBS[0], rig = J.rig, R = J.R, VR = J.VR;
      if (!R.rig || R.rig !== rig || !rig.root.parent) { JOBS.shift(); continue; }
      if (J.cit && !VR) { JOBS.shift(); citColours(R, rig, J.form, J.L, J.info, J.keepVR || null); continue; }
      if (!VR.ctx) {
        var lm = crowdLm(rig, J.form), ms0 = rigMeshes(rig);
        VR.ctx = makeCtx(rig, ms0, VR.L, VR.info, lm, null); VR.ctx.noMorph = true;
        if (VR.ctx.Ms) VR.P2 = jointsAfter(VR.ctx);
        VR.ctx.P2 = VR.P2;
      }
      var ms = rigMeshes(rig), todo = null;
      for (var i = 0; i < ms.length; i++) { var g = origGeo(ms[i]); if (!VR.geos[g.uuid]) { todo = ms[i]; break; } }
      if (todo) {
        var src = origGeo(todo), fp = J.form + "|" + todo.userData.isCloth + "|" + printOf(src), pr = VR.prints[fp], ng = null;
        if (pr) ng = geoLike(src, pr.pos, pr.nor, null, null);
        else {
          try { ng = bakeGeo(VR.ctx, todo, src); } catch (e) { warn("crowd bake", e); }
          if (ng) VR.prints[fp] = { pos: ng.attributes.position, nor: ng.attributes.normal };
        }
        if (ng) { ng.userData.lookShared = true; VR.geos[src.uuid] = ng; } else VR.geos[src.uuid] = src;
        continue;
      }
      JOBS.shift();
      putCrowd(R, rig, VR);
      if (J.cit) citColours(R, rig, J.form, J.L, J.info, VR); else crowdColours(R, rig, J.form, J.L, J.info, VR);
    }
  }
  function putCrowd(R, rig, VR) {
    restoreCrowd(rig);
    var Rr = { meshes: [], ctx: VR.ctx, crowd: true };
    rigMeshes(rig).forEach(function (m) {
      var g = origGeo(m), ng = VR.geos[g.uuid]; if (!ng || ng === g) return;
      Rr.meshes.push({ m: m, geo: m.geometry }); m.userData.lookOrig = { geo: m.geometry }; m.geometry = ng;
    });
    if (VR.P2) { var ni = moveBones(rig, VR.ctx.J, VR.P2, Rr, VR.inv); VR.inv = VR.inv || ni; }
    else { Rr.fields = {}; ["legRadii", "armHangL", "armHangR"].forEach(function (k) { Rr.fields[k] = rig[k] && typeof rig[k] === "object" ? clone(rig[k]) : rig[k]; }); }
    fleshFields(rig, VR.ctx);
    resetCaches(rig);
    rig._lookR = Rr; rig._lkVR = VR;
  }
  function restoreCrowd(rig) { if (rig._lookR && rig._lookR.crowd) { restoreShape(rig); rig._lkVR = null; } }
  /* 👪 shared shapes nobody wears any more (after a 🎲 re-roll) leave memory and the graphics card */
  function gcCrowd(extra) {
    var used = new Set(), P = LVS.Population;
    var mark = function (r) { if (r && r._lkVR) used.add(r._lkVR); };
    if (P && P.everyone) P.everyone().forEach(function (R) { mark(R.rig); if (R.own) mark(R.own.rig); if (R.personal) mark(R.personal.rig); });
    (extra || []).forEach(mark);
    JOBS.forEach(function (j) { if (j.VR) used.add(j.VR); if (j.keepVR) used.add(j.keepVR); });
    var n = 0;
    Object.keys(VARIANTS).forEach(function (k) {
      var VR = VARIANTS[k]; if (used.has(VR)) return;
      Object.keys(VR.geos).forEach(function (u) {
        var g = VR.geos[u]; if (!g || !g.userData || !g.userData.lookOwn) return;
        dropOwn(g); n++;
      });
      delete VARIANTS[k];
    });
    return n;
  }
  /* 📱 (js/06d-population.js G8) the shapes made for meshes nobody wears any more (a near or far file let go) */
  function dropCrowdGeos(uuids) {
    var n = 0;
    JOBS = JOBS.filter(function (j) { return j.rig && j.rig.root && j.rig.root.parent; });       // (jobs of bodies no longer drawn: they would keep them)
    Object.keys(VARIANTS).forEach(function (k) {
      var VR = VARIANTS[k];
      if (VR.ctx && VR.ctx.rig && !VR.ctx.rig.root.parent) VR.ctx.rig = null;         // (the rig it was measured on: not kept alive)
      uuids.forEach(function (u) {
        var g = VR.geos[u]; if (!g) return;
        delete VR.geos[u];
        Object.keys(VR.prints).forEach(function (p) { if (g.attributes && VR.prints[p].pos === g.attributes.position) delete VR.prints[p]; });
        if (g.userData && g.userData.lookOwn) { dropOwn(g); n++; }
      });
    });
    return n;
  }
  // a shape of the people's: its own buffers leave the card (what it shares with the mesh as made stays with that)
  function dropOwn(g) {
    var keep = {}; Object.keys(g.attributes).forEach(function (a) { if (a !== "position" && a !== "normal") keep[a] = 1; });
    Object.keys(keep).forEach(function (a) { g.deleteAttribute(a); });
    g.index = null;
    Object.keys(g.morphAttributes).forEach(function (a) { if (!g.userData.lookMorph || (a !== "position" && a !== "normal")) delete g.morphAttributes[a]; });
    g.dispose();
  }
  // back to the body as made (the people's looks turned off)
  function crowdPlain(rig) {
    JOBS = JOBS.filter(function (j) { return j.rig !== rig; });
    if (rig._lkLook === undefined || rig._lkLook === null) return;
    rig.root.traverse(function (o) { if (o.isSkinnedMesh && o.material) matsOf(o).forEach(function (m) { var U = UNI.get(m); if (U && U.uLkMul && m.userData.lkPatch === "skin") { U.uLkMul.value.set(1, 1, 1); U.uLkFx.value.set(0, 0, 0, 0); } }); });
    rig._lkLook = null; rig._lkV = undefined;
  }
  // their skin: an undertone of their own, a tan, and with age lines and duller skin (per person: their own material's numbers, one shader for all)
  function crowdColours(R, rig, form, L, info, VR) {
    var lm = crowdLm(rig, form); if (VR && VR.ctx) lm = lmAfter(VR.ctx.lm || lm, VR.ctx);
    var fx = ageFx(L, info);
    rig.root.traverse(function (o) {
      if (!o.isSkinnedMesh || o.userData.isCloth || !o.material) return;
      matsOf(o).forEach(function (mt, i) {
        if (!/^skin/i.test(mt.name || "")) return;
        // (the city gives "Skin" — and a grown-up woman's every skin — a copy per person: any other is shared, so copied here)
        if (OWN.get(mt) !== rig) {
          if (!(mt.name === "Skin" || (R.kind === "woman" && !info.child))) {
            var c = copyMat(mt); if (Array.isArray(o.material)) { var arr = o.material.slice(); arr[i] = c; o.material = arr; } else o.material = c; mt = c;
          }
          OWN.set(mt, rig);
        }
        if (!mt.userData.lkPatch) patchMat(mt, "skin");
        if (mt.userData.lkPatch !== "skin") return;
        var U = uniOf(mt, "skin"); setSkinU(U, Object.assign({}, L, { skin: null }), fx, lm && lm.ok ? lm : null, [1, 1, 1], 0, null);
      });
    });
  }

  /* ---------------- keeping every body's look up to date ---------------- */
  var tick = 0, seenGen = 0;
  function formOfR(R) { var P = LVS.Population; return (P && P.formOf && P.formOf(R)) || R.form || R.kind; }
  function update(dt) {
    var s = S(); if (!s || !s.scene) return;
    if (open || s.heavyT !== s.elapsed) try { crowdStep(open ? 3 : 5); } catch (e) { warn("crowd", e); JOBS.shift(); }
    if (open) studioTick();
    if (seenGen !== gen) { seenGen = gen; tick = 1; }      // (something saved: at once)
    tick += dt || 0; if (tick < 0.3) { driveBuild(); return; }
    tick = 0;
    var p = s.player, w = whoPlayer(), drv = [], stamp = {};
    // 💪 the bodies with their own build keys (driveBuild, every frame)
    var addD = function (rig) { if (!rig || !rig.root || !rig.root.parent || rig.isProcedural || rig._lkDS === stamp) return; rig._lkDS = stamp; if (bkOf(rig).on) drv.push(rig); };
    if (w && !(open && SD && SD.who.rig === w.rig)) {
      var L = lookFor(w);
      if (L || w.rig._lkSS || w.rig._lookC) { try { applyLook(w, L); } catch (e) { warn("player", e); } }
    }
    if (p && p.rig) { addD(p.rig); if (p.rig._lkDS === stamp && w && w.rig === p.rig) bkCloth(p.rig); }
    (s.peds || []).forEach(function (q) {
      var cu = q.cust; if (!cu || !cu.rig || q.off || !cu.root || !cu.root.parent || cu.rig.isProcedural || (p && cu.rig === p.rig)) return;
      addD(cu.rig);
      var id = modelIdOf(cu.customSrc); if (!id) return;
      var who = { rig: cu.rig, src: cu.customSrc, modelId: id, joints: cu.joints, kind: "cast", person: null, charId: null }, L = lookFor(who);
      if (L || cu.rig._lkSS || cu.rig._lookC) { try { applyLook(who, L); } catch (e) { warn("cast", e); } }
      bkCloth(cu.rig);
    });
    var P = LVS.Population;
    if (P && P.ready && P.ready() && P.everyone) P.everyone().forEach(function (R) {
      var rig = R.rig; if (!rig || !R.root || !R.root.parent || R.played || rig.isProcedural || (p && rig === p.rig)) return;
      addD(rig);
      if (rig._sharedGeo) { if (R._lkGen !== gen) { try { crowd(R, rig, formOfR(R)); } catch (e) { warn("crowd", e); } } return; }
      var src = (R.personal && R.personal.rig === rig && R.personal.customSrc) || (R.body && R.body.customSrc) || null;
      var who = { rig: rig, src: src, modelId: (src && modelIdOf(src)) || "body:" + formOfR(R), person: R, joints: R.personal && R.personal.rig === rig ? R.personal.joints : null, kind: "res", charId: "res:" + R.id };
      var L = lookFor(who);
      if (L || rig._lkSS || rig._lookC) { try { applyLook(who, L); } catch (e) { warn("resident", e); } }
    });
    DRV = drv; driveBuild();
  }

  /* ---------------- 🪞 the studio ---------------- */
  var open = false, SD = null, panel = null, stage = null, nav = null, backdrop = null, hidden = [], tab = "body", frame = "full", spin = false;
  var BTN = "margin:2px;padding:6px 9px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(60,56,84,0.9);color:#fff;font:600 12px system-ui;cursor:pointer;";
  var ON = "background:rgba(200,120,60,0.95);";
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt !== undefined) e.textContent = txt; return e; }
  function css() {
    var narrow = window.innerWidth < 700;
    return (narrow ? "position:fixed;left:6px;right:6px;bottom:6px;max-height:46vh;" : "position:fixed;right:8px;top:8px;bottom:8px;width:340px;") +
      "z-index:4006;overflow:auto;padding:10px 12px 14px;border-radius:16px;background:rgba(18,16,28,0.95);border:1px solid rgba(255,255,255,0.18);color:#fff;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,0.5);box-sizing:border-box;";
  }
  function playerRoot() { return S().player.root; }
  function buildBackdrop() {
    var g = new THREE.Group(), p = S().player;
    var sg = new THREE.SphereGeometry(7, 32, 16), cols = [];
    for (var i = 0; i < sg.attributes.position.count; i++) { var y = sg.attributes.position.getY(i) / 7, c = 0.6 + 0.22 * Math.max(0, y); cols.push(c * 1.02, c, c * 0.98); }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    var fl = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48), new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.9 }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = 0.002; fl.receiveShadow = true; g.add(fl);
    g.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.55 * Math.PI));
    var key = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI); key.position.set(1.2, 3, 2.6); g.add(key); g.add(key.target);
    g.position.set(p.x, p.y || 0, p.z); g.userData.studio = true;
    return g;
  }
  function showStage(on) {
    var sc = S().scene;
    if (on) {
      var keepO = playerRoot(); hidden = [];
      sc.children.forEach(function (c) { if (c === keepO || c.isLight || !c.visible) return; hidden.push(c); c.visible = false; });
      backdrop = buildBackdrop(); sc.add(backdrop);
      hidden.fog = sc.fog; sc.fog = null;
    } else {
      hidden.forEach(function (c) { c.visible = true; });
      if (hidden.fog !== undefined) sc.fog = hidden.fog;
      hidden = [];
      if (backdrop) { sc.remove(backdrop); LVS.Character.disposeObject(backdrop); backdrop = null; }   // 📉 its sky and floor leave the graphics card
    }
  }
  var FR = { full: { d: 3.2 }, face: { d: 0.72 } }, _v = null;
  function camHook(cam) {
    var s = S(), p = s.player; if (!open || !SD) return false;
    LVS.StudioPlace.pin(); LVS.StudioPlace.hideWorld([backdrop, playerRoot()]);   // 🎬 on your spot, away from the city (js/01d-studioplace.js)
    if (spin) nav.yaw += 0.35;
    var r = SD.who.rig, B = r.bones, v = _v || (_v = V3()), hs = standH(r) / 1.75, f = FR[frame] || FR.full, ty = (p.y || 0) + 0.9 * hs;
    var wy = function (i) { return B[i] ? B[i].getWorldPosition(v).y : null; };
    var head = wy(2), fl = wy(19), fr = wy(20);
    if (frame === "face" && head !== null) ty = head + 0.11 * hs;
    else if (head !== null && fl !== null) ty = (head + 0.14 * hs + Math.min(fl, fr) - 0.08) / 2;
    LVS.StudioNav.aim(cam, nav, ty, f.d * Math.max(0.5, hs) / nav.zoom);
    var narrow = window.innerWidth < 700;
    if (narrow && panel) { var up = V3().setFromMatrixColumn(cam.matrixWorld, 1), lift = Math.min(0.45, panel.offsetHeight / Math.max(1, innerHeight)); cam.position.addScaledVector(up, -lift * Math.tan(cam.fov * Math.PI / 360) * f.d * hs / nav.zoom); }
    else { var rt = V3().setFromMatrixColumn(cam.matrixWorld, 0); cam.position.addScaledVector(rt, 0.16 * f.d * hs / nav.zoom); }
    cam.position.x += p.x; cam.position.z += p.z;
    cam.updateMatrixWorld(true);
    return true;
  }
  function who0() { return whoPlayer(); }
  function toggle(on) {
    var want = on === undefined ? !open : !!on;
    if (want === open) { if (open) render(); return; }
    if (want) {
      var w = who0();
      if (!w) { toast("🪞 Play as a character (or load a body) to use the Look Studio", 2400); return; }
      if (LVS.FaceStudio && LVS.FaceStudio.isOpen && LVS.FaceStudio.isOpen()) LVS.FaceStudio.toggle(false);
      if (LVS.FashionStudio && LVS.FashionStudio.isOpen && LVS.FashionStudio.isOpen()) LVS.FashionStudio.toggle(false);
      if (!LVS.StudioPlace.enter("look")) return;      // 🎬 a private place (or not now: in a car, the sea, a fight…)
      var p = S().player;
      open = true;
      SD = { who: w, keep: { x: p.x, z: p.z, yaw: p.yaw }, look: lookFor(w) || blank(), dirty: true, last: 0, mark: null, info: wearer(w) };
      SD.saved = clone(SD.look);
      if (!stage) {
        stage = el("div", "position:fixed;inset:0;z-index:2150;touch-action:none;background:transparent;display:none;"); stage.id = "look-stage";
        document.body.appendChild(stage);
        nav = LVS.StudioNav.create(stage, { zoomMin: 0.5, zoomMax: 6, isActive: function () { return open && !(SD && SD.mark); }, halfExtents: function (z) { return { w: 1.2 / z, h: 1.6 / z }; } });
        stage.addEventListener("pointerdown", function (e) { if (SD && SD.mark) { SD.down = [e.clientX, e.clientY]; } });
        stage.addEventListener("pointerup", function (e) { if (SD && SD.mark && SD.down && Math.hypot(e.clientX - SD.down[0], e.clientY - SD.down[1]) < 8) tapMark(e.clientX, e.clientY); });
      }
      nav.yaw = p.yaw * 180 / Math.PI; nav.pitch = 4; nav.zoom = 1; nav.panX = 0; nav.panY = 0; frame = "full"; spin = false;
      if (!panel) {
        panel = el("div", css()); panel.id = "look-studio"; document.body.appendChild(panel);
        ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel", "keyup"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
        panel.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") toggle(false); });
        panel.addEventListener("input", onInput); panel.addEventListener("change", onInput); panel.addEventListener("click", onClick);
      }
      panel.style.cssText = css();
      if (!document.getElementById("look-css")) { var c = el("style"); c.id = "look-css";
        c.textContent = "body.lvs-look-on > *:not(#webgl-canvas):not(#look-stage):not(#look-studio):not(#toast):not(#model-info):not(#inv-panel):not(#inv-overlay):not(script):not(style){visibility:hidden!important}" +
          "#look-studio input[type=range]{width:100%}#look-studio .sw{display:inline-block;width:24px;height:24px;border-radius:7px;margin:2px;border:2px solid rgba(255,255,255,0.25);cursor:pointer;vertical-align:middle}#look-studio .sw.on{border-color:#ffcf6a}"; document.head.appendChild(c); }
      document.body.classList.add("lvs-look-on");
      stage.style.display = "block"; panel.style.display = "block";
      showStage(true);
      S().studioCam = camHook;
      render();
    } else {
      open = false;
      if (stage) stage.style.display = "none";
      if (panel) panel.style.display = "none";
      document.body.classList.remove("lvs-look-on");
      showStage(false);
      if (S().studioCam === camHook) S().studioCam = null;
      // what was saved goes back on
      var w2 = SD && SD.who; SD = null;
      if (w2 && w2.rig) { try { applyLook(w2, lookFor(w2)); } catch (e) { warn("close", e); } }
      LVS.StudioPlace.leave("look");                   // back on your spot in the city
    }
  }
  function studioTick() {
    if (!SD) return;
    var w = who0();
    if (!w || w.rig !== SD.who.rig) { if (!w) { toggle(false); return; } SD.who = w; SD.info = wearer(w); SD.dirty = true; render(); }
    var now = performance.now();
    if (SD.dirty && now - SD.last > 140) {
      SD.dirty = false; SD.last = now;
      var t0 = performance.now();
      try { SD.applied = applyLook(SD.who, SD.look); } catch (e) { warn("studio", e); }
      SD.ms = performance.now() - t0;
      if (SD.ms > 140) SD.last = now + Math.min(400, SD.ms);
    }
  }
  var TABS = [["body", "Body"], ["face", "Face"], ["features", "Eyes · Nose · Mouth"], ["age", "Age"], ["colour", "Colours"], ["more", "More"]];
  var GROUPS = { body: ["body", "build"], face: ["face"], features: ["eyes", "nose", "mouth"] };
  var GNAME = { body: "Size and length", build: "Build (thin or heavy, muscle)", face: "Face shape", eyes: "Eyes", nose: "Nose", mouth: "Mouth and lips" };
  var STEPS = [["eL", "one eye (the middle of it)"], ["eR", "the other eye"], ["nose", "the tip of the nose"], ["mouth", "the middle of the mouth"], ["chin", "the bottom of the chin"]];
  function nm() { var w = SD.who; if (w.name) return w.name; try { return LVS.ModelInfo.body(w.src, w.rig).name || "this body"; } catch (e) { return "this body"; } }
  function slider(k, lim) {
    var s = SLK[k], v = clamp(num(SD.look[k], s[1]), lim[0], lim[1]), d = s[7] === "f" ? "×" + (+v).toFixed(2) : (v > 0 ? "+" : "") + Math.round(v * 100);
    return '<label style="display:block;font-size:12px;margin-top:5px">' + esc(s[2]) + ' <b data-v="' + k + '">' + d + '</b>' +
      '<input type="range" data-k="' + k + '" min="' + lim[0] + '" max="' + lim[1] + '" step="' + s[5] + '" value="' + v + '"></label>';
  }
  function swatches(act, list, cur) {
    var h = '<div style="margin:3px 0">';
    list.forEach(function (t) { h += '<span class="sw' + (cur && cur.toLowerCase() === t[0] ? " on" : "") + '" title="' + esc(t[1]) + '" data-act="' + act + '" data-v="' + t[0] + '" style="background:' + t[0] + '"></span>'; });
    h += ' <button type="button" data-act="' + act + '" data-v="" style="' + BTN + (!cur ? ON : "") + '">As made</button>';
    h += ' <input type="color" data-k="' + act + 'Pick" value="' + (cur || list[Math.floor(list.length / 2)][0]) + '" title="Any colour" style="width:34px;height:26px;vertical-align:middle;border:none;background:none">';
    return h + "</div>";
  }
  function lmNow() {
    var r = SD.who.rig; if (r._lookR && r._lookR.ctx) return r._lookR.ctx.lm;
    if (r._lkLM === undefined) { try { r._lkLM = landmarks(r, rigMeshes(r).filter(function (m) { return !m.userData.isCloth; }), db().marks[marksKey(SD.who)] || null); } catch (e) { r._lkLM = null; } }
    return r._lkLM;
  }
  function render() {
    if (!panel || !SD) return;
    SD.info = wearer(SD.who);
    var info = SD.info, lim = limits(info), L = SD.look, w = SD.who, h = "";
    h += '<div style="display:flex;align-items:center;gap:6px"><b style="font-size:15px;flex:1">🪞 Look Studio</b><span id="lk-info"></span>' + (LVS.Inventory ? '<button type="button" data-act="inv" style="' + BTN + '" title="🎒 Inventory: clothes, shoes, hair, accessories">🎒</button>' : '') + '<button type="button" data-act="close" style="' + BTN + '" title="Close (what you saved stays on)">✕</button></div>';
    h += '<div style="font-size:12px;opacity:0.85;margin:2px 0 6px">' + esc(nm()) + (info.child ? " · a child (" + Math.round(info.age) + ")" : "") + '</div>';
    if (info.child) h += '<div style="font-size:12px;background:rgba(60,120,200,0.25);border-radius:10px;padding:6px 8px;margin-bottom:6px">🛡 A child: only gentle changes. The age stays within their own years, the height within normal heights for that age; no change of body proportions or body shape.</div>';
    if (SD.mark) {
      var st0 = STEPS[SD.mark.step];
      h += '<div style="font-size:13px;background:rgba(200,120,60,0.3);border-radius:10px;padding:8px;margin-bottom:6px">📍 Tap ' + esc(st0[1]) + ' (' + (SD.mark.step + 1) + ' of ' + STEPS.length + ').<br><button type="button" data-act="unmark-stop" style="' + BTN + '">Stop</button></div>';
    }
    h += '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-bottom:6px">';
    TABS.forEach(function (t) { h += '<button type="button" data-act="tab" data-v="' + t[0] + '" style="' + BTN + (tab === t[0] ? ON : "") + '">' + t[1] + '</button>'; });
    h += '</div>';
    if (GROUPS[tab]) {
      var locked = 0;
      GROUPS[tab].forEach(function (g) {
        var keys = SL.filter(function (s) { return s[6] === g; }).map(function (s) { return s[0]; }), shown = keys.filter(function (k) { return lim[k][1] - lim[k][0] > 1e-6; });
        locked += keys.length - shown.length;
        if (!shown.length) return;
        h += '<div style="margin-top:6px;font-weight:600;font-size:12px;opacity:0.9">' + GNAME[g] + '</div>';
        shown.forEach(function (k) { h += slider(k, lim[k]); });
      });
      if (locked && info.child) h += '<div style="font-size:11px;opacity:0.7;margin-top:6px">(' + locked + ' changes are off for a child.)</div>';
      if (tab === "features") { var lm = lmNow(); if (!lm || !lm.ok || lm.guessEyes) h += '<div style="font-size:12px;margin-top:6px">The face was ' + (lm && lm.ok ? "only guessed" : "not found") + ' on this body: <button type="button" data-act="mark" style="' + BTN + '">📍 Mark the face</button></div>'; }
    } else if (tab === "age") {
      var on = L.age !== null && L.age !== undefined;
      h += '<label style="display:block;margin-top:4px"><input type="checkbox" data-act="age-on"' + (on ? " checked" : "") + '> Change the age</label>';
      if (on) h += '<label style="display:block;font-size:12px;margin-top:5px">Age <b data-v="age">' + Math.round(clamp(L.age, lim.age[0], lim.age[1])) + '</b><input type="range" data-k="age" min="' + lim.age[0] + '" max="' + lim.age[1] + '" step="1" value="' + clamp(L.age, lim.age[0], lim.age[1]) + '"></label>';
      h += '<div style="font-size:12px;opacity:0.8;margin-top:4px">' + (info.child ? "A child's age changes nothing else here (no lines, no grey)." : "Older: lines on the forehead, by the eyes, round the mouth and on the neck; the cheeks sag a little; duller skin; grey hair. Young: down to an 18-year-old's look.") + '</div>';
      if (lim.grey[1] > 0) h += slider("grey", lim.grey);
    } else if (tab === "colour") {
      h += '<div style="font-weight:600;font-size:12px;margin-top:4px">Skin tone</div>' + swatches("skin", TONES, L.skin);
      h += '<div style="font-size:12px">Undertone: ';
      [["", "None"], ["warm", "Warm"], ["cool", "Cool"], ["olive", "Olive"]].forEach(function (u) { h += '<button type="button" data-act="under" data-v="' + u[0] + '" style="' + BTN + (L.under === u[0] ? ON : "") + '">' + u[1] + '</button>'; });
      h += '</div>' + slider("tan", lim.tan) + (lim.blush[1] > 0 ? slider("blush", lim.blush) : "");
      h += '<div style="font-weight:600;font-size:12px;margin-top:8px">Hair colour</div>' + swatches("hair", HAIRS, L.hair);
      var hasEye = colourParts(w.rig, w).some(function (e) { return e.kind === "eye"; });
      h += '<div style="font-weight:600;font-size:12px;margin-top:8px">Eye colour</div>' + (hasEye ? swatches("eye", EYES, L.eye) + '<div style="font-size:11px;opacity:0.7">Only the iris (the coloured ring).</div>' : '<div style="font-size:12px;opacity:0.75">This body has no eyeballs of its own to colour.</div>');
      h += '<div style="font-size:11px;opacity:0.7;margin-top:6px">Only the skin changes colour: never the hair, eyes, teeth, nails or clothes. Wrong part? See More → Which parts are skin.</div>';
    } else if (tab === "more") {
      var lm2 = lmNow(), state = !lm2 || !lm2.ok ? "not found" : lm2.marked ? "marked by you" : lm2.guessEyes ? "guessed" : "found by itself";
      h += '<div style="font-weight:600;font-size:12px">Where the face is: ' + state + '</div><button type="button" data-act="mark" style="' + BTN + '">📍 Mark the face</button>' + (lm2 && lm2.marked ? ' <button type="button" data-act="unmark" style="' + BTN + '">Forget my marks</button>' : "");
      h += '<div style="font-weight:600;font-size:12px;margin-top:10px">Which parts are skin</div>';
      var seen = {};
      colourParts(w.rig, w).forEach(function (e) {
        if (seen[e.name]) return; seen[e.name] = 1;
        if (e.kind === "hair" || e.kind === "eye") { h += '<div style="font-size:12px;opacity:0.75">' + esc(e.name) + ' — ' + e.kind + '</div>'; return; }
        h += '<label style="display:block;font-size:12px"><input type="checkbox" data-act="tick" data-n="' + esc(e.name) + '"' + (e.kind === "skin" ? " checked" : "") + '> ' + esc(e.name) + '</label>';
      });
      h += '<div style="font-weight:600;font-size:12px;margin-top:10px">The city\'s people</div>';
      h += '<label style="display:block;font-size:12px"><input type="checkbox" data-act="crowdAll"' + (db().crowd ? " checked" : "") + '> Give the people in the city looks of their own</label>';
      if (/^body:/.test(w.modelId) && !/^body:(loaded|hero|resident)$/.test(w.modelId)) h += '<label style="display:block;font-size:12px"><input type="checkbox" data-act="crowdModel"' + (L.crowd ? " checked" : "") + '> People wearing this body get this look too (with 💾 For this body)</label>';
    }
    h += '<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:2px">';
    h += '<button type="button" data-act="frame" style="' + BTN + '">' + (frame === "face" ? "🧍 Whole body" : "🙂 Face") + '</button>';
    h += '<button type="button" data-act="spin" style="' + BTN + (spin ? ON : "") + '">🔄 Turn</button>';
    h += '<button type="button" data-act="random" style="' + BTN + '">🎲 Random</button>';
    h += '<button type="button" data-act="reset" style="' + BTN + '">↺ Reset</button></div>';
    h += '<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:2px">';
    h += '<button type="button" data-act="save" style="' + BTN + 'background:rgba(40,140,80,0.95)">💾 Save' + (w.charId !== w.modelId ? " for " + esc(nm()) : "") + '</button>';
    if (w.charId !== w.modelId) h += '<button type="button" data-act="saveModel" style="' + BTN + '">💾 For this body</button>';
    h += '</div>';
    if (SD.ms !== undefined) h += '<div style="font-size:10px;opacity:0.5;margin-top:4px">worked out in ' + Math.round(SD.ms) + ' ms</div>';
    panel.innerHTML = h;
    var slot = panel.querySelector("#lk-info");
    if (slot && LVS.ModelInfo && LVS.ModelInfo.button) { try { slot.appendChild(LVS.ModelInfo.button(BTN, function () { return LVS.ModelInfo.body(SD.who.src, SD.who.rig); })); } catch (e) {} }
  }
  function label(k) {
    var b = panel.querySelector('[data-v="' + k + '"]'); if (!b) return;
    var s = SLK[k], v = SD.look[k];
    b.textContent = k === "age" ? Math.round(v) : s[7] === "f" ? "×" + (+v).toFixed(2) : (v > 0 ? "+" : "") + Math.round(v * 100);
  }
  function onInput(e) {
    if (!SD) return;
    var t = e.target, k = t.dataset && t.dataset.k, act = t.dataset && t.dataset.act;
    if (k) {
      if (SLK[k]) { SD.look[k] = +t.value; label(k); }
      else if (k === "age") { SD.look.age = +t.value; label("age"); }
      else if (/Pick$/.test(k)) { SD.look[k.replace("Pick", "")] = t.value; if (e.type === "change") render(); }
      SD.dirty = true; return;
    }
    if (!act || e.type !== "change") return;
    var o;
    if (act === "age-on") { var lim = limits(SD.info).age; SD.look.age = t.checked ? clamp(SD.look.age || (SD.info.child ? Math.round(SD.info.age) : 45), lim[0], lim[1]) : null; SD.dirty = true; render(); }
    else if (act === "tick") { o = clone(db()); var mk = marksKey(SD.who); o.skin[mk] = o.skin[mk] || {}; o.skin[mk][t.dataset.n] = !!t.checked; writeDb(o); SD.dirty = true; render(); }
    else if (act === "crowdAll") { o = clone(db()); o.crowd = !!t.checked; writeDb(o); render(); }
    else if (act === "crowdModel") { SD.look.crowd = !!t.checked; }
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null; if (!t || !SD || t.tagName === "INPUT") return;
    var a = t.dataset.act, v = t.dataset.v;
    if (a === "close") { toggle(false); return; }
    if (a === "inv" && LVS.Inventory) { LVS.Inventory.open(SD.who.charId || SD.who.modelId); return; }      // 🎒 (js/05h-inventory.js)
    if (a === "tab") { tab = v; render(); return; }
    if (a === "frame") { frame = frame === "face" ? "full" : "face"; nav.zoom = 1; render(); return; }
    if (a === "spin") { spin = !spin; render(); return; }
    if (a === "skin" || a === "hair" || a === "eye") { SD.look[a] = v || null; SD.dirty = true; render(); return; }
    if (a === "under") { SD.look.under = v; SD.dirty = true; render(); return; }
    if (a === "reset") { SD.look = blank(); SD.dirty = true; render(); toast("↺ Back to the body as it was made"); return; }
    if (a === "random") { SD.look = randomLook(SD.info, Math.random); SD.dirty = true; render(); return; }
    if (a === "save" || a === "saveModel") {
      var id = a === "save" ? SD.who.charId : SD.who.modelId, L = clampLook(SD.look, SD.info);
      if (SD.look.crowd && a === "saveModel") L.crowd = true;
      if (a === "save" && SD.who.charId === SD.who.modelId && SD.look.crowd) L.crowd = true;
      if (setSaved(id, L)) toast("💾 Saved: " + (a === "save" ? nm() + "'s look" : "the look for this body"), 2000);
      SD.saved = clone(SD.look); return;
    }
    if (a === "mark") { SD.mark = { step: 0, pts: {} }; frame = "face"; nav.zoom = 1; spin = false; render(); toast("📍 Tap " + STEPS[0][1], 2400); return; }
    if (a === "unmark-stop") { SD.mark = null; render(); return; }
    if (a === "unmark") { var o = clone(db()); delete o.marks[marksKey(SD.who)]; writeDb(o); SD.who.rig._lkLM = undefined; SD.dirty = true; render(); return; }
  }
  function tapMark(x, y) {
    var s = S(), cam = s.camera, cvs = s.renderer && s.renderer.domElement, rect = cvs ? cvs.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    var ndc = new THREE.Vector2((x - rect.left) / rect.width * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, cam);
    var ms = rigMeshes(SD.who.rig).filter(function (m) { return !m.userData.isCloth && m.visible; });
    var hits = ray.intersectObjects(ms, false);
    if (!hits.length) { toast("Tap on the face itself", 1500); return; }
    var pt = bindPoint(hits[0]); if (!pt) return;
    var step = STEPS[SD.mark.step]; SD.mark.pts[step[0]] = pt; SD.mark.step++;
    if (SD.mark.step >= STEPS.length) {
      var o = clone(db()); o.marks[marksKey(SD.who)] = SD.mark.pts; writeDb(o);
      SD.mark = null; SD.who.rig._lkLM = undefined; SD.who.rig._lkSS = null; SD.dirty = true; toast("📍 The face is marked", 1800);
    } else toast("📍 Now tap " + STEPS[SD.mark.step][1], 2000);
    render();
  }
  // where a tap on the body is on the body as it was made (bind space)
  function bindPoint(hit) {
    var m = hit.object, f = hit.face; if (!f) return null;
    var best = -1, bd = 1e9, v = V3();
    [f.a, f.b, f.c].forEach(function (i) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); var d = v.distanceTo(hit.point); if (d < bd) { bd = d; best = i; } });
    var g = origGeo(m), P = g.attributes.position;
    var p = V3(P.getX(best), P.getY(best), P.getZ(best)); if (m.isSkinnedMesh) p.applyMatrix4(m.bindMatrix);
    return [p.x, p.y, p.z];
  }
  function randomLook(info, rnd) {
    var lim = limits(info), L = blank(), r = function (a, b) { return a + (b - a) * rnd(); }, pick = function (k, amt) { var s = SLK[k]; L[k] = clamp(s[1] + (rnd() - 0.5) * 2 * amt * (s[7] === "f" ? (s[4] - s[3]) / 2 : 1), lim[k][0], lim[k][1]); };
    ["height", "legs", "arms", "neck", "shoulders", "head"].forEach(function (k) { pick(k, 0.45); });
    ["faceW", "jaw", "chin", "cheeks", "forehead", "eyeSize", "eyeW", "eyeY", "eyeGap", "noseSize", "noseW", "noseY", "mouthSize", "mouthW", "mouthY", "lips"].forEach(function (k) { pick(k, 0.5); });
    pick("fat", 0.7); pick("belly", 0.4); pick("armsFat", 0.3); pick("legsFat", 0.3); pick("faceFat", 0.3);
    L.muscle = clamp(rnd() * 0.6, lim.muscle[0], lim.muscle[1]);
    L.skin = TONES[Math.floor(rnd() * TONES.length)][0]; L.under = ["", "warm", "cool", "olive"][Math.floor(rnd() * 4)];
    L.hair = rnd() < 0.75 ? HAIRS[Math.floor(rnd() * 5)][0] : HAIRS[Math.floor(rnd() * HAIRS.length)][0];
    L.eye = EYES[Math.floor(rnd() * EYES.length)][0];
    L.age = info.child ? Math.round(r(lim.age[0], lim.age[1])) : Math.round(r(20, 75));
    L.tan = clamp(rnd() < 0.4 ? r(0, 0.5) : 0, lim.tan[0], lim.tan[1]);
    return clampLook(L, info);
  }

  /* ---------------- start, and what other modules use ---------------- */
  function init(state) { st = state || st; }
  /* for the tests and the side-by-side pictures: a look on any rig (as its wearer allows) */
  function applyTo(rig, look, o) {
    o = o || {};
    var who = { rig: rig, src: o.src || null, modelId: o.modelId || "body:loaded", person: o.person || null, joints: o.joints || null, kind: o.kind || "test", charId: o.charId || null, cloth: o.cloth !== undefined ? o.cloth : !!rig._sharedGeo };
    return applyLook(who, look ? full(look) : null);
  }
  return {
    init: init, update: update, toggle: toggle, isOpen: function () { return open; },
    crowd: crowd, joints: mapJoints, applyTo: applyTo,
    // 👪 js/06y-citizens.js: everyone's look again (their group's 🎲 changed), unused shapes freed, normal heights for a child's age
    crowdChanged: function () { gen++; }, gcCrowd: gcCrowd, dropCrowdGeos: dropCrowdGeos, crowdJobs: function () { return JOBS.length; }, variantCount: function () { return Object.keys(VARIANTS).length; },
    kidHeight: function (age) { return KIDS.kidHeight(age); } /* 🛡 js/00c-children.js */, TONES: TONES, HAIRS: HAIRS, EYES: EYES, SL: SL,
    saved: saved, save: setSaved, KEY: KEY,
    _test: {
      db: db, wearer: wearer, limits: limits, clampLook: clampLook, ageFx: ageFx, blank: blank, full: full, random: randomLook,
      player: whoPlayer, lookFor: lookFor, landmarks: function (rig) { return landmarks(rig, rigMeshes(rig).filter(function (m) { return !m.userData.isCloth; }), null); },
      colourParts: function (rig) { var w = whoPlayer(); return colourParts(rig, w && w.rig === rig ? w : { rig: rig, modelId: "body:loaded" }).map(function (e) { return { mesh: mname(e.m), mat: e.name, kind: e.kind }; }); },
      uni: function (mat) { var U = UNI.get(mat), o = {}; if (U) for (var k in U) o[k] = U[k].value.toArray ? U[k].value.toArray() : U[k].value; return o; },
      draft: function () { return SD ? SD.look : null; }, set: function (k, v) { if (!SD) return false; SD.look[k] = v; SD.dirty = true; SD.last = 0; render(); return true; },
      flush: function () { if (SD) { SD.last = 0; studioTick(); } tick = 1; update(0); }, jobs: function () { return JOBS.length; },
      crowdStep: function (ms) { crowdStep(ms || 1000); }, variants: function () { return Object.keys(VARIANTS); },
      stats: function () { return { baked: NBAKED, ms: TBAKE }; }, tab: function (t) { tab = t; render(); }, mark: function (x, y) { if (SD && SD.mark) tapMark(x, y); }, marking: function () { return SD && SD.mark ? SD.mark.step : -1; },
      gen: function () { return gen; },
      // 💪 the build keys: is this body driven, its meshes with the keys, the bodies driven now
      bk: function (rig) { var K = bkOf(rig, true); return { on: K.on, meshes: K.list.map(function (e) { return mname(e.m); }), driven: DRV.indexOf(rig) >= 0 }; }, bkCount: function () { return DRV.length; }, drive: driveBuild,
      // (lines only, for a picture: every skin material of a rig)
      lines: function (rig, v) { var n = 0; rig.root.traverse(function (o) { if (o.isMesh && o.material) matsOf(o).forEach(function (m) { var U = UNI.get(m); if (U && U.uLkFx) { U.uLkFx.value.y = v; U.uLkFx.value.w = 1; n++; } }); }); return n; }
    }
  };
})();
