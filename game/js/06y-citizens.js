/* =========================================================================
   MODULE 6y: 👪 CITIZENS STUDIO — the city's people, group by group
   (🎛 Studios → 👪 Citizens)

   The people of the district (js/06d-population.js) are in groups by sex and
   age (js/06a-bodies.js CATS): women and men 18-30, 31-45, 46-59 and 60+,
   girls and boys under 10 and 10-17. For each group:

   🧍 Bodies   which base bodies its people wear, each with a share
               ("60% Naina, 40% Mira"): the game's own bodies (the default
               man, woman, boy, girl and the lines of js/06a-bodies.js) and,
               for grown-ups, the 3D characters loaded in 👥 Cast (their name,
               how many points, a picture). "Default" = what the code lines
               give, as before. Someone in a base gets its bones and rig, its
               shape keys, its own clips as mapped in 👥 Cast 🎞 (walk, idle,
               run …), what its 🎞 / 🎭 animations and its 🎮 fight pad are
               set to (js/06w-animset.js, js/06j-fightpad.js), and the 🪞 Look
               Studio works on them.
   🎲 Looks    the same base, different people: ranges for height, build
               (thin … heavy), muscle, how different faces are (face shape,
               eyes, nose, mouth), lines with age, the skin tones, hair
               colours and greying, eye colours to pick from, and a mix of
               hairstyles when the base has several. Each person's look comes
               from their own seed (the same after a reload); 🎲 Re-roll gives
               new ones; 🔒 keeps one person's look through re-rolls.
   🎒 Things   a starting inventory: the parts of the base's own model sorted
               in its 🎒 inventory (js/05h-inventory.js), each worn by
               everyone, half or nobody; every person has their own on / off
               (👤 One person).
   A preview strip shows a few made-up people of the group on a studio
   backdrop. ✔ Apply changes the people a few per frame (never all at
   once). Bodies are copies that share the base's meshes and pictures; the
   faces and builds are a few shared shapes per group (2 with the 📱 Memory
   saver on, else 4: js/09c-look.js), so a crowd costs no more than a few
   people.

   🛡 CHILDREN (hard rules, checked here and in js/06a-bodies.js): a
   children's group only takes a child's body of its own sex (the base boy or
   girl, Rey and Pala for 10-17, a line in assets/people/kids/), never a
   loaded model and never a grown-up's body; grown-ups' groups never take a
   child's body. A child's 🎲 look keeps a child's proportions: their height
   is a normal height for their age, a gentle build only, no muscle, no body
   shaping, no fuller lips, no greying (the Look Studio's child limits apply
   on top). Their starting things are only things allowed for children.

   Saved on this device in localStorage "lvs-citizens" (☁️ saved to the cloud
   with the rest, src/online.js):
   { cats: {<group>: {bases: [{id, share}], rnd: {…ranges}, items: {<item id>: % worn}}},
     roll, rollCat: {<group>: n}, keep: {<resident id>: roll}, inv: {<resident id>: {<item id>: 0|1}} }
   Body ids: "default", a kind ("woman"), a line ("naina") or "cast:<id>".
   A group with no bodies of its own here goes by js/06a-bodies.js GROUPS (about
   half its people in one of the game's own 3D characters of 👥 Cast: Teal,
   Saree, Anarkali, Pagri, Kurta, Leather; ↺ Default goes back to that); a
   player's own list for a group always wins. Without "lvs-citizens" the rest
   is as before.
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.Citizens = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js
  var KEY = "lvs-citizens";
  var st = null, ver = 1;
  function S() { return st || (LVS.State && LVS.State.state) || null; }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function seeded(seed) { var s = seed; return function () { s += 1; return rf(s * 1.37 + 0.11); }; }
  function hashStr(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function P() { var p = LVS.Population; return p && p.ready && p.ready() ? p : null; }
  function B() { return LVS.Bodies; }
  function cats() { return B().CATS; }
  function catById(id) { return B().cat(id); }

  /* ---------------- storage ---------------- */
  var D = null;
  function data() {
    if (D) return D;
    try { D = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { D = null; }
    if (!D || typeof D !== "object") D = {};
    fill(D);
    return D;
  }
  function fill(d) {
    d.cats = d.cats && typeof d.cats === "object" ? d.cats : {};
    d.roll = +d.roll || 0; d.rollCat = d.rollCat || {}; d.keep = d.keep || {}; d.inv = d.inv || {};
    Object.keys(d.cats).forEach(function (k) { if (!catById(k)) delete d.cats[k]; else sanitize(k, d.cats[k]); });
    return d;
  }
  // 🛡 what a group may hold (bodies it may have; a child's look as a child's)
  function sanitize(k, c) {
    if (!c || typeof c !== "object") return;
    if (c.bases) c.bases = c.bases.filter(function (e) { return e && B().allowed(k, e.id); }).map(function (e) { return { id: e.id, share: clamp(Math.round(+e.share || 0), 0, 100) }; });
    if (c.bases && !c.bases.length) delete c.bases;
    if (c.rnd) c.rnd = cleanRnd(catById(k), c.rnd);
  }
  function save() {
    var d = data();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { toast("Couldn't save: storage full", 2400); return false; }
    return true;
  }
  function basesMap(d) { var o = {}; Object.keys(d.cats).forEach(function (k) { if (d.cats[k].bases) o[k] = d.cats[k].bases; }); return o; }

  /* ---------------- 🎲 the ranges of a group ---------------- */
  var TONES = function () { return LVS.Look && LVS.Look.TONES ? LVS.Look.TONES : []; };
  var HAIRS = function () { return LVS.Look && LVS.Look.HAIRS ? LVS.Look.HAIRS : []; };
  var EYES = function () { return LVS.Look && LVS.Look.EYES ? LVS.Look.EYES : []; };
  function hexes(list, idx) { return idx.map(function (i) { return list[i] && list[i][0]; }).filter(Boolean); }
  // heights (metres) the grown-ups' groups start with: women and men in India, about the 5th to the 95th percentile
  var H0 = { w18: [1.48, 1.66], w31: [1.47, 1.65], w46: [1.46, 1.63], w60: [1.43, 1.60], m18: [1.60, 1.80], m31: [1.59, 1.79], m46: [1.58, 1.77], m60: [1.55, 1.74] };
  var GREY0 = { 18: [0, 0], 31: [0, 0.12], 46: [0.15, 0.5], 60: [0.55, 0.95] };
  function defRnd(c) {
    var kid = !!c.child, man = c.kind === "man", K = KIDS.CITIZEN_KID_RND;   // 🛡 a children's group's ranges: js/00c-children.js
    return {
      on: true,
      h: kid ? K.h.slice() : (H0[c.id] || [1.5, 1.7]).slice(),       // a child: shorter … taller for their age (0-1 of the normal range)
      fat: kid ? K.fat.slice() : c.from >= 46 ? [-0.25, 0.6] : [-0.35, 0.45],
      muscle: kid ? K.muscle.slice() : man ? [0, 0.35] : [0, 0.12],
      face: kid ? K.face : 0.5, eyes: kid ? K.eyes : 0.4, nose: kid ? K.nose : 0.5, mouth: kid ? K.mouth : 0.4,
      lines: kid ? K.lines : true, spread: kid ? K.spread : 5,
      // a palette of Indian skin tones (light to deep brown); natural hair; dark eyes
      skin: hexes(TONES(), [2, 3, 4, 5, 6, 7, 8]),
      hair: hexes(HAIRS(), c.kind === "woman" && c.from >= 46 ? [0, 1, 2, 3, 6] : [0, 1, 2, 3]),
      grey: kid ? K.grey.slice() : (GREY0[c.from] || [0, 0]).slice(),
      eye: hexes(EYES(), [0, 1, 7, 2]),
      styles: true
    };
  }
  function pair(v, a, b, d) { if (!Array.isArray(v) || v.length !== 2) return d.slice(); var x = clamp(+v[0], a, b), y = clamp(+v[1], a, b); if (!isFinite(x) || !isFinite(y)) return d.slice(); return x <= y ? [x, y] : [y, x]; }
  function cleanRnd(c, r) {
    var d = defRnd(c), kid = !!c.child, o = {}, K = KIDS.CITIZEN_KID_RND, M = KIDS.CITIZEN_KID_MAX;   // 🛡 the most a child's may be set to: js/00c-children.js
    o.on = r.on !== false;
    o.h = kid ? pair(r.h, M.h[0], M.h[1], d.h) : pair(r.h, 1.40, 2.05, d.h);
    o.fat = kid ? pair(r.fat, M.fat[0], M.fat[1], d.fat) : pair(r.fat, -1, 1, d.fat);
    o.muscle = kid ? K.muscle.slice() : pair(r.muscle, 0, 1, d.muscle);
    ["face", "eyes", "nose", "mouth"].forEach(function (k) { var v = +r[k]; o[k] = clamp(isFinite(v) ? v : d[k], 0, kid ? M.feature : 1); });
    o.lines = kid ? K.lines : r.lines !== false;
    o.spread = kid ? K.spread : clamp(+r.spread || 0, 0, 15);
    var hexOk = function (x) { return typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x); };
    ["skin", "hair", "eye"].forEach(function (k) { o[k] = Array.isArray(r[k]) ? r[k].filter(hexOk).slice(0, 16) : d[k]; if (!o[k].length) o[k] = d[k]; });
    o.grey = kid ? K.grey.slice() : pair(r.grey, 0, 1, d.grey);
    o.styles = r.styles !== false;
    return o;
  }
  function variants() { return LVS.MemSaver && LVS.MemSaver.on() ? 2 : 4; }

  /* ---------------- who is in which group ---------------- */
  function ageOf(R) {
    if (!R) return null;
    if (R.preview) return R.age;
    var a = R.age;
    try { if (LVS.Society && LVS.Society.ageOf) { var a2 = LVS.Society.ageOf(R); if (a2 >= 0) a = a2; } } catch (e) {}
    return a === undefined || a === null || !isFinite(+a) ? null : +a;
  }
  function catOfR(R) { var a = ageOf(R); return a === null ? null : B().catOf(R.kind, a); }
  function isKid(R) { return KIDS.childForCitizens(R, ageOf); }              // 🛡 a child (nobody: careful, a child): js/00c-children.js
  var CASTF = /^cast_([a-z0-9]+)_(man|woman)$/i;
  function castOfForm(f) { var m = CASTF.exec(f || ""); return m ? m[1] : null; }
  function formNow(R) { var p = LVS.Population; return R ? (p && p.formOf ? p.formOf(R) : (R.form || R.kind)) : null; }
  // the model id of a body (as js/08d-modelinfo.js): its 🎒 inventory and 🪞 look are kept under it
  function baseCharId(form) { var c = castOfForm(form); return c ? "cast:" + c : "body:" + form; }

  /* ---------------- 🎲 one person's look ----------------
     {vi, shape: {Look keys: added amounts}, skin, under, tan, hair, grey, eye, age, h, style, sig}
     or null (their group has no 🎲: the game's own way) */
  var UND = ["", "warm", "warm", "olive", "", "cool"];
  function lerp(a, t) { return a[0] + (a[1] - a[0]) * t; }
  function pickOf(list, u) { return list && list.length ? list[Math.floor(u * list.length) % list.length] : null; }
  function look(R, form) {
    if (!R || R.baby || R.toddler) return null;
    var c = catOfR(R); if (!c) return null;
    var cfg, roll;
    if (R.preview) { cfg = R._cfg; roll = R._roll || 0; }
    else {
      var d = data(), g = d.cats[c.id]; cfg = g && g.rnd;
      roll = d.keep[R.id] !== undefined ? d.keep[R.id] : d.roll * 1000 + (d.rollCat[c.id] || 0);
    }
    if (!cfg || !cfg.on) return null;
    form = form || formNow(R);
    var nV = variants(), age = ageOf(R), kid = !!c.child || isKid(R);
    var key = [ver, form, roll, nV, age, R.seed, R.preview ? JSON.stringify(cfg) : ""].join("|");
    if (R._citKey === key && R._cit) return R._cit;
    var r = seeded((R.seed || 1) * 7.31 + roll * 131.7 + cats().indexOf(c) * 17.3);
    var vi = Math.floor(r() * nV) % nV;
    // the shape: one of a few per group and body (shared by everyone who draws it)
    var rs = seeded(hashStr(c.id + "|" + form) * 13 + vi * 101 + roll * 7.919), sh = {};
    var sg = function (k, amt) { sh[k] = (rs() - 0.5) * 2 * amt; };
    sh.fat = lerp(cfg.fat, rs()); sh.faceFat = sh.fat * 0.4;
    sh.muscle = kid ? 0 : lerp(cfg.muscle, rs());
    ["faceW", "jaw", "chin", "cheeks", "forehead"].forEach(function (k) { sg(k, cfg.face); });
    ["eyeSize", "eyeW", "eyeY", "eyeGap"].forEach(function (k) { sg(k, cfg.eyes); });
    ["noseSize", "noseW", "noseY"].forEach(function (k) { sg(k, cfg.nose); });
    ["mouthSize", "mouthW", "mouthY"].forEach(function (k) { sg(k, cfg.mouth); });
    if (c.kind === "woman" && !kid) sh.lips = (rs() - 0.4) * cfg.mouth;
    if (c.kind === "man" && !kid) sh.belly = Math.max(0, sh.fat) * 0.6 * rs();
    if (kid) KIDS.childShape(sh);                                            // 🛡 a child's build stays a child's (js/00c-children.js)
    // their own: height, colours, age
    var h;
    if (kid) { var kh = LVS.Look && LVS.Look.kidHeight ? LVS.Look.kidHeight(age === null ? 10 : age) : [1.2, 1.4]; h = kh[0] + (kh[1] - kh[0]) * lerp(cfg.h, r()); }
    else h = lerp(cfg.h, r());
    var out = { vi: vi, shape: sh, h: +h.toFixed(3) };
    out.skin = pickOf(cfg.skin, r()); out.under = UND[Math.floor(r() * UND.length) % UND.length];
    var tu = r(); out.tan = tu < 0.3 ? +(0.1 + 0.3 * r()).toFixed(3) : 0;
    out.hair = pickOf(cfg.hair, r()); var gu = r(); out.grey = kid ? 0 : +lerp(cfg.grey, gu).toFixed(3);
    out.eye = pickOf(cfg.eye, r());
    var au = r();
    if (kid) out.age = age === null ? null : Math.round(age);
    else if (!cfg.lines) out.age = null;
    else out.age = age === null ? null : clamp(Math.round(age + (au - 0.5) * 2 * cfg.spread), c.from, Math.min(c.to, 95));
    out.style = cfg.styles ? r() : null;
    out.sig = key;
    R._citKey = key; R._cit = out;
    return out;
  }

  /* ---------------- 👪 putting it on (js/06d-population.js asks) ---------------- */
  // their height from their group's range (before their body is made); the game's own height when there is no 🎲
  function prep(R, form) {
    if (!R || R.preview) return;
    var C = look(R, form), K = LVS.Population && LVS.Population.KINDS ? LVS.Population.KINDS[form] : null;
    if (C && K) { if (R._h0 === undefined) R._h0 = R.height; R.height = C.h / (K.h || 1.7); }
    else if (R._h0 !== undefined) { R.height = R._h0; delete R._h0; }
  }
  function rescale(R) {
    var p = LVS.Population, K = p && p.KINDS ? p.KINDS[formNow(R)] : null;
    if (!K || !R.root || !R.rig || R.body || R.personal && R.rig === R.personal.rig) return;
    var s = K.h / 1.75 * R.height; R.root.scale.set(s * R.build, s, s * R.build);
  }
  // the base's own parts sorted in its 🎒 inventory: [{it, on (by default), mesh key}]
  function template(form, kid) {
    var Inv = LVS.Inventory; if (!Inv || !Inv.items) return [];
    var id = baseCharId(form), list = [];
    try { list = Inv.items(id) || []; } catch (e) { list = []; }
    return list.filter(function (it) {
      if (!it.own || it.own.c !== id || it.kind === "ignore") return false;
      if (kid && !KIDS.startingItemForChild(it, function (x) { return !!(Inv.adultOnly && Inv.adultOnly(x)); })) return false;     // 🛡 only things for children (js/00c-children.js)
      return true;
    });
  }
  function hiddenKeys(form) {
    var Inv = LVS.Inventory, id = baseCharId(form);
    try { var d = Inv && Inv._data ? Inv._data() : null, c = d && d.chars && d.chars[id]; return c && c.hide ? c.hide.slice() : []; } catch (e) { return []; }
  }
  function meshByKey(rig, key) {
    var a = String(key).split(":"), m = (rig.skinnedMeshes || [])[+a[0]];
    return m && m.geometry && m.geometry.attributes.position.count === +a[1] ? m : null;
  }
  /* 👥 the game's own 3D characters of the cast (js/06c-cast.js): parts that always stay on (keepOn: Pagri's
     pagri, Kurta's topi) and parts only some people wear (shares: jewellery, beards, a watch), by the part's name */
  var CDEF = null;
  function castDefOf(castId) {
    if (!castId) return null;
    if (!CDEF && LVS.Cast && LVS.Cast.defs) { CDEF = {}; LVS.Cast.defs().forEach(function (d) { CDEF[d.id] = d; }); }
    return CDEF ? CDEF[castId] || null : null;
  }
  // a part's name without what the file and the loader add ("Acc_Back_Chain.001", "Beard_Full001_1" → "acc back chain", "beard full")
  function partKey(n) { return String(n || "").toLowerCase().replace(/\.\d+/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/(\s*\d+)+$/, "").trim(); }
  function partRule(CD, names) {
    if (!CD) return null;
    var ks = names.map(partKey).filter(Boolean), hit = function (n) { return ks.indexOf(partKey(n)) >= 0; };
    if ((CD.keepOn || []).some(hit)) return { keep: true };
    var S2 = CD.shares || {}, k = Object.keys(S2).filter(hit)[0];
    return k ? { share: +S2[k], key: partKey(k) } : null;
  }
  function itemRule(it) { var m = /^cast:([a-z0-9]+)$/i.exec((it.own && it.own.c) || ""); return m ? partRule(castDefOf(m[1]), [it.name, it.fname]) : null; }
  function meshRule(CD, o) { return partRule(CD, [o.name, o.parent && o.parent.name, o.userData && o.userData.meshName]); }
  function rolled(R, key, pct) { if (pct >= 100) return true; if (pct <= 0) return false; return rf((R.seed || 1) * 3.17 + hashStr(key) * 0.013) * 100 < pct; }
  // is this thing on this person? their own choice, else the group's share of people who wear it, else as the base wears it
  function wornBy(R, it, cfgItems) {
    var rule = itemRule(it);
    if (rule && rule.keep) return true;                       // (never off: js/06c-cast.js keepOn)
    var mine = data().inv[R.id];
    if (!R.preview && mine && mine[it.id] !== undefined) return !!mine[it.id];
    var pct = cfgItems && cfgItems[it.id] !== undefined ? +cfgItems[it.id] : rule && rule.share !== undefined ? rule.share : (it.on ? 100 : 0);
    if (pct >= 100) return true; if (pct <= 0) return false;
    return rf((R.seed || 1) * 3.17 + hashStr(it.id) * 0.013) * 100 < pct;
  }
  function stylesOf(rig) {
    var seen = {}, out = [];
    rig.root.traverse(function (o) { var q = o.isMesh && [].concat(o.material)[0]; if (q && q.userData && q.userData.hairStyle && !seen[q.userData.hairStyle]) { seen[q.userData.hairStyle] = 1; out.push(q.userData.hairStyle); } });
    return out;
  }
  function dress(R, rig, form) {
    if (!R || !rig || !rig.root) return;
    var c = catOfR(R), kid = isKid(R) || !!(c && c.child), g = c ? (R.preview ? R._g : data().cats[c.id]) : null, C = look(R, form);
    // hairstyles: the base's own (Naina's bun, ponytail, open …), and hair parts of its inventory
    // (a hairstyle in several parts, "Hair Shoulder Wavy 1" … "5", one picture each, is one style; hair painted on the body itself is no style)
    var bodyName = rig.body && rig.body.userData ? rig.body.userData.meshName : null;
    var styles = stylesOf(rig), T = template(form, kid), hairItems = [], seenH = {};
    T.forEach(function (it) {
      if (it.kind !== "hair") return;
      var hm = meshByKey(rig, it.own.key), st0 = partKey(it.name);
      if (!hm || (bodyName && hm.userData.meshName === bodyName) || seenH[st0]) return;
      seenH[st0] = 1; hairItems.push(it);
    });
    if (styles.length > 1) {
      var want = C && C.style !== null && C.style !== undefined ? styles[Math.floor(C.style * styles.length) % styles.length] : (styles.indexOf("bun") >= 0 ? "bun" : styles[0]);
      rig.root.traverse(function (o) { var q = o.isMesh && [].concat(o.material)[0]; if (q && q.userData && q.userData.hairStyle) o.visible = q.userData.hairStyle === want; });
    }
    var chosenHair = hairItems.length > 1 && C && C.style !== null && C.style !== undefined ? hairItems[Math.floor(C.style * hairItems.length) % hairItems.length] : null;
    // the game's own cast: the parts only some people wear, as their share says (a part sorted in 🎒 goes by its item, below)
    var CD = castDefOf(castOfForm(form)), mine = {};
    T.forEach(function (it) { mine[it.own.key] = 1; });
    if (CD && CD.shares && !kid) (rig.skinnedMeshes || []).forEach(function (m, i) {
      var ru = meshRule(CD, m); if (!ru || ru.keep || mine[i + ":" + m.geometry.attributes.position.count]) return;
      m.visible = rolled(R, ru.key, ru.share);
    });
    hiddenKeys(form).forEach(function (k) { var m = meshByKey(rig, k); if (m) m.visible = false; });
    T.forEach(function (it) {
      var m = meshByKey(rig, it.own.key); if (!m) return;
      if (it.kind === "body") { m.visible = true; return; }
      var on = wornBy(R, it, g && g.items);
      if (chosenHair && it.kind === "hair" && seenH[partKey(it.name)] && !(m.userData.meshName && m.userData.meshName === bodyName) && !(data().inv[R.id] && data().inv[R.id][it.id] !== undefined)) on = partKey(it.name) === partKey(chosenHair.name);
      if (kid && !on && KIDS.mustStayOn(it.kind)) on = true;                     // 🛡 children stay dressed (js/00c-children.js)
      m.visible = on;
    });
    // 👗 none of its own tops and bottoms on: the fit to them (Outfit_Fit) off; dressed, back to the file's rest (js/05h-inventory.js fitKeys)
    var Inv = LVS.Inventory;
    if (Inv && Inv.fitKeys) Inv.fitKeys(rig, Inv.ownDressed(rig, T.map(function (it) { return { key: it.own.key, kind: it.kind }; })) === false);
  }
  // what one person has from their base (👤 One person, and for js/05h-inventory.js)
  function itemsOf(R) {
    if (!R) return [];
    var f = formNow(R), kid = isKid(R), c = catOfR(R), g = c ? data().cats[c.id] : null;
    return template(f, kid).filter(function (it) { return it.kind !== "body"; }).map(function (it) {
      return { id: it.id, name: it.name, kind: it.kind, thumb: it.thumb || "", on: wornBy(R, it, g && g.items), base: baseCharId(f) };
    });
  }
  function wear(R, itemId, on) {
    if (!R) return false;
    var f = formNow(R), kid = isKid(R), it = template(f, kid).filter(function (x) { return x.id === itemId; })[0];
    if (!it) return false;
    var ru = itemRule(it); if (ru && ru.keep && !on) { toast("That stays on", 1600); return false; }
    if (kid && !on && KIDS.mustStayOn(it.kind)) { toast("Children stay dressed", 1800); return false; }   // 🛡 js/00c-children.js
    var d = data(); d.inv[R.id] = d.inv[R.id] || {}; d.inv[R.id][itemId] = on ? 1 : 0; save();
    if (R.rig) dress(R, R.rig, f);
    if (R.personal && R.personal.rig && R.personal.rig !== R.rig) dress(R, R.personal.rig, f);
    return true;
  }
  // the 3D character whose body a resident was given (their 🎞 animations and 🎮 fight pad come from it)
  function baseCastOf(resId) {
    var p = LVS.Population, Rs = p && p.all ? p.all().concat(LVS.Locals ? LVS.Locals.people() : []) : [], R = null;
    for (var i = 0; i < Rs.length; i++) if (String(Rs[i].id) === String(resId)) { R = Rs[i]; break; }
    if (!R || isKid(R) || R.bodyOf) return null;
    return castOfForm(R.form);
  }

  /* ---------------- ✔ Apply: the people change, a few per frame ---------------- */
  var todo = [], gcAt = 0, castT = 0;
  function apply(quiet) {
    var d = data();
    B().setOverrides(basesMap(d));
    ver++;
    if (LVS.Look && LVS.Look.crowdChanged) LVS.Look.crowdChanged();
    var p = P();
    if (p) {
      var pl = S() && S().player;
      todo = p.everyone().slice().sort(function (a, b) { return pl ? Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z) : 0; });
      loadCasts();
    }
    gcAt = 0;
    if (!quiet) toast("👪 The city's people are changing…", 2200);
  }
  // the loaded 3D characters the groups use: their bodies for the people, once they are in 👥 Cast
  function loadCasts() {
    var p = P(); if (!p || !p.loadBody) return;
    var want = {};
    cats().forEach(function (c) {      // (each group's own list, else js/06a-bodies.js GROUPS)
      (B().listOf(c.id) || []).forEach(function (e) { if (/^cast:/.test(e.id) && KIDS.castForGroup(c) /* 🛡 js/00c-children.js */) { var f = B().castForm(e.id.slice(5), c.kind); if (f) want[f.id] = e.id.slice(5); } });
    });
    Object.keys(want).forEach(function (f) {
      if (p.kindOf(f) || loading[f] || !castThere(want[f])) return;
      loading[f] = true;
      p.loadBody(f).then(function () { todo = p.everyone().slice(); }).catch(function (e) { if (window.console) console.warn("Citizens: " + f + ":", e && e.message ? e.message : e); })
        .then(function () { delete loading[f]; });
    });
  }
  var loading = {};
  // a 3D character of 👥 Cast that is there, or one of the game's own that is brought in when asked (js/06c-cast.js bring)
  function castThere(c) { var C = LVS.Cast; return !!(C && ((C.srcOf && C.srcOf(c)) || (C.canBring && C.canBring(c)))); }
  function castLoaded(c) { var C = LVS.Cast; return !!(C && C.srcOf && C.srcOf(c)); }
  function step() {
    var p = P(); if (!p || !todo.length) return;
    for (var n = 0, t0 = performance.now(); n < 3 && todo.length && st.heavyT !== st.elapsed; n++) {
      if (performance.now() - t0 > 15) { st.heavyT = st.elapsed; break; }       // (one heavy piece of work a frame: js/06d-population.js)
      var R = todo.shift(); if (!R || R.played || R.gone) continue;
      var f = R.form || R.kind;
      if (p.freeToRefit(R) && p.wantForm(R) !== f) { p.refit(R); continue; }        // into their new body (made in the queue: js/06d-population.js)
      if (!R.rig || R.body) continue;
      prep(R, formNow(R)); rescale(R);
      dress(R, R.rig, formNow(R));
    }
  }
  function update(dt) {
    if (!st) return;
    step();
    castT += dt || 0;
    if (castT > 2) { castT = 0; loadCasts(); }
    // shapes nobody wears any more are freed once the people have changed
    if (!todo.length && gcAt >= 0 && LVS.Look && LVS.Look.crowdJobs && LVS.Look.crowdJobs() === 0) {
      gcAt += dt || 0;
      if (gcAt > 3) { gcAt = -1; try { LVS.Look.gcCrowd(previewRigs()); } catch (e) {} }
    }
    if (open) studioFrame(dt);
  }

  /* ======================= 👪 the studio ======================= */
  var open = false, panel = null, stage = null, nav = null, backdrop = null, group = null, hidden = [];
  var draft = null, curCat = "w31", tab = "bodies", adding = false, pv = [], pvSeed = 1, pvDirty = true, pvT = 0, pvBuild = 0, thumbs = {}, thumbQ = [], personId = null, pvMsg = "";
  var BTN = "margin:2px;padding:6px 9px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(60,56,84,0.92);color:#fff;font:600 12px system-ui;cursor:pointer;";
  var ON = "background:rgba(200,120,60,0.95);";
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt !== undefined) e.textContent = txt; return e; }
  function wide() { return window.innerWidth > window.innerHeight; }
  function panelCss() {
    return (wide() ? "position:fixed;right:6px;top:6px;bottom:6px;width:min(400px,54vw);" : "position:fixed;left:6px;right:6px;bottom:6px;height:58vh;") +
      "z-index:4006;overflow:auto;padding:8px 10px 12px;border-radius:14px;background:rgba(18,16,28,0.95);border:1px solid rgba(255,255,255,0.18);color:#fff;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,0.5);box-sizing:border-box;-webkit-overflow-scrolling:touch;";
  }
  function dcat() { var g = draft.cats[curCat]; if (!g) g = draft.cats[curCat] = {}; return g; }
  function rndOf(id) { var g = draft.cats[id]; return g && g.rnd ? g.rnd : null; }

  /* ---------------- the bodies a group may have ---------------- */
  function castRecs() { var C = LVS.Cast; if (!C || !C.recs) return []; return Object.keys(C.recs).map(function (k) { return C.recs[k]; }).filter(function (r) { return r && C.srcOf && C.srcOf(r.id); }); }
  // the game's own 3D characters made for the city's people (js/06c-cast.js sex), not loaded yet: for their own sex
  function castBuiltIns(c) { var C = LVS.Cast; return C && C.defs ? C.defs().filter(function (d) { return d.onDemand && d.sex && d.sex === (c.kind === "woman" ? "f" : "m") && !(C.recs && C.recs[d.id]); }) : []; }
  function builtInCast(id) { var C = LVS.Cast; return /^cast:/.test(id) && !!(C && C.defs && C.defs().some(function (d) { return d.id === id.slice(5) && d.onDemand && d.sex; })); }
  function candidates(catId) {
    var c = catById(catId), out = B().offered(catId).map(function (id) { return id; });
    if (KIDS.castForGroup(c)) castRecs().forEach(function (r) { var id = "cast:" + r.id; if (B().allowed(catId, id)) out.push(id); });    // 🛡 grown-ups only
    if (KIDS.castForGroup(c)) castBuiltIns(c).forEach(function (d) { var id = "cast:" + d.id; if (out.indexOf(id) < 0 && B().allowed(catId, id)) out.push(id); });    // 🛡 grown-ups only
    return out;
  }
  function baseName(id) {
    if (id === "default") return "Default";
    if (/^cast:/.test(id)) { var r = LVS.Cast && LVS.Cast.recs ? LVS.Cast.recs[id.slice(5)] : null, cf = r ? null : B().castForm(id.slice(5), c0(curCat).kind); return r ? r.name : cf ? cf.name : id.slice(5); }
    var b = B().get(id); if (b) return b.name;
    return { man: "Base man", woman: "Base woman", boy: "Base boy", girl: "Base girl" }[id] || id;
  }
  function formFor(catId, id) {
    var c = catById(catId);
    if (id === "default") return null;
    if (/^cast:/.test(id)) { var f = B().castForm(id.slice(5), c.kind); return f ? f.id : null; }
    return id;
  }
  function objFor(id, catId) {
    var p = P(), f = formFor(catId, id);
    if (id === "default") f = c0(catId).kind;
    var K = f && p && p.kindOf ? p.kindOf(f) : null;
    if (K && K.rig) return K.src || K.rig.root;
    if (/^cast:/.test(id) && LVS.Cast && LVS.Cast.srcOf) return LVS.Cast.srcOf(id.slice(5));
    return null;
  }
  /* what a body's picture shows: someone dressed in it (a city person's copy, or the 3D character as it walks about) */
  function thumbSrc(id, catId) {
    var p = P(), c = c0(catId), f = id === "default" ? c.kind : formFor(catId, id);
    if (/^cast:/.test(id) && LVS.Cast && LVS.Cast.rigOf) { var cr = LVS.Cast.rigOf(id.slice(5)); if (cr && cr.root) return { obj: cr.root, done: function () {} }; }
    if (!p || !f || !p.kindOf(f)) return null;
    var outs = (p.OUTFITS[f] || []).filter(function (o) { return !o.job && !o.elder; }), oi = outs.length ? outs[0].idx : 0;
    var t = p.ensureTemplate(f, oi); if (!t) return null;
    var rig = p.bodyRig(f, oi, 7, 0.86); if (!rig) return null;
    return { obj: rig.root, done: function () { ownMats(rig.root, t.root).forEach(function (m) { try { m.dispose(); } catch (e) {} }); } };
  }
  // the materials a copy made for itself (not its template's)
  function ownMats(root, tRoot) {
    var keepM = new Set(), out = [];
    if (tRoot) tRoot.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (q) { if (q) keepM.add(q); }); });
    root.traverse(function (o) { if (o.material) [].concat(o.material).forEach(function (q) { if (q && !keepM.has(q) && out.indexOf(q) < 0) out.push(q); }); });
    return out;
  }
  function c0(catId) { return catById(catId); }
  function vertsOf(obj) { return obj && LVS.MemSaver ? LVS.MemSaver.vertsOf(obj) : 0; }
  function bodyNote(id, catId) {
    if (id === "default") return "as the game had it";
    var o = objFor(id, catId), n = vertsOf(o);
    return (builtInCast(id) ? "👥 built-in" + (castLoaded(id.slice(5)) ? "" : " · comes in as you play") : /^cast:/.test(id) ? "👥 loaded" : "built-in") + (n ? " · " + n.toLocaleString() + " points" : "");
  }
  /* a small picture of a body (made once, a frame at a time) */
  var tScene = null, tCam = null, tRT = null, TW = 60, TH = 80;
  function makeThumb(obj) {
    var s = S(), R = s && s.renderer; if (!R || !obj || !THREE.SkeletonUtils) return "";
    if (!tScene) {
      tScene = new THREE.Scene();
      tScene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2.4));
      var dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(1, 2, 3); tScene.add(dl);
      tCam = new THREE.PerspectiveCamera(28, TW / TH, 0.05, 50);
      tRT = new THREE.WebGLRenderTarget(TW * 2, TH * 2);
    }
    var c = THREE.SkeletonUtils.clone(obj);
    c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); c.visible = true;
    c.traverse(function (o) { if (o.isMesh) o.frustumCulled = false; });
    tScene.add(c);
    tCam.position.set(0, 0.9, 4.1); tCam.lookAt(0, 0.88, 0); tCam.updateMatrixWorld(true);
    var url = "";
    try {
      var cc = new THREE.Color(), ca = R.getClearAlpha(); R.getClearColor(cc);
      var sh = R.shadowMap.enabled; R.shadowMap.enabled = false;
      R.setRenderTarget(tRT); R.setClearColor(0x2a2638, 1); R.clear(); R.render(tScene, tCam);
      var w = TW * 2, h = TH * 2, buf = new Uint8Array(w * h * 4); R.readRenderTargetPixels(tRT, 0, 0, w, h, buf);
      R.setRenderTarget(null); R.setClearColor(cc, ca); R.shadowMap.enabled = sh;
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      var g = cv.getContext("2d"), im = g.createImageData(w, h);
      for (var y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      g.putImageData(im, 0, 0); url = cv.toDataURL("image/png");
    } catch (e) { R.setRenderTarget(null); url = ""; }
    tScene.remove(c);
    c.traverse(function (o) { if (o.skeleton && o.skeleton.boneTexture) { try { o.skeleton.dispose(); } catch (e) {} } });
    return url;
  }
  function thumbFor(id, catId) {
    var key = id === "default" ? "default:" + c0(catId).kind : /^cast:/.test(id) ? id : id;
    if (thumbs[key]) return thumbs[key];
    if (/^cast:/.test(id) && !castLoaded(id.slice(5))) return "";        // (its picture once it is in 👥 Cast)
    if (thumbQ.indexOf(key + "|" + catId) < 0) thumbQ.push(key + "|" + catId);
    return "";
  }
  function thumbStep() {
    if (!thumbQ.length) return;
    var q = thumbQ[0].split("|"), key = q[0], catId = q[1], id = /^default:/.test(key) ? "default" : key;
    var o = thumbSrc(id, catId);
    if (!o) {
      var f = id === "default" ? c0(catId).kind : formFor(catId, id), p = P();
      if (p && f && !p.kindOf(f) && !loading[f]) { loading[f] = true; p.loadBody(f).catch(function () {}).then(function () { delete loading[f]; }); }
      thumbQ.push(thumbQ.shift());
      return;
    }
    thumbQ.shift();
    try { thumbs[key] = makeThumb(o.obj) || "x"; } finally { o.done(); }
    render();
  }

  /* ---------------- the preview strip ---------------- */
  function previewRigs() { return pv.map(function (q) { return q.rig; }).filter(Boolean); }
  function buildBackdrop() {
    var g = new THREE.Group(), p = S().player;
    var sg = new THREE.SphereGeometry(9, 32, 16), cols = [];
    for (var i = 0; i < sg.attributes.position.count; i++) { var y = sg.attributes.position.getY(i) / 9, c = 0.58 + 0.22 * Math.max(0, y); cols.push(c * 0.98, c, c * 1.03); }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    var fl = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48), new THREE.MeshStandardMaterial({ color: 0x9a968e, roughness: 0.9 }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = 0.002; fl.receiveShadow = true; g.add(fl);
    g.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.6 * Math.PI));
    var key = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI); key.position.set(1.5, 3, 3); g.add(key); g.add(key.target);
    g.position.set(p.x, p.y || 0, p.z); g.userData.studio = true;
    return g;
  }
  // the city stays out of the picture while the studio is open, even what other parts show again (people, you)
  function hideCity() {
    var sc = S() && S().scene; if (!sc) return;
    sc.children.forEach(function (c) { if (c === group || c === backdrop || c.isLight || !c.visible) return; if (hidden.indexOf(c) < 0) hidden.push(c); c.visible = false; });
  }
  function showStage(on) {
    var sc = S().scene;
    if (on) {
      hidden = [];
      hideCity();
      backdrop = buildBackdrop(); sc.add(backdrop);
      group = new THREE.Group(); group.position.copy(backdrop.position); sc.add(group);
      hidden.fog = sc.fog; sc.fog = null;
    } else {
      clearPreview();
      if (group) { sc.remove(group); group = null; }
      hidden.forEach(function (c) { c.visible = true; });
      if (hidden.fog !== undefined) sc.fog = hidden.fog;
      hidden = [];
      if (backdrop) { sc.remove(backdrop); LVS.Character.disposeObject(backdrop); backdrop = null; }   // 📉 its sky and floor leave the graphics card
    }
  }
  // the made-up people go (their own skeletons and materials; the shared meshes and pictures stay with the city's)
  function clearPreview() {
    var p = LVS.Population, keepM = new Set();
    var mark = function (o) { o.traverse(function (m) { if (m.material) [].concat(m.material).forEach(function (q) { if (q) keepM.add(q); }); }); };
    if (S() && S().scene) S().scene.children.forEach(function (c) { if (c !== group) mark(c); });
    if (p && p._templates) Object.keys(p._templates).forEach(function (k) { var t = p._templates[k]; if (t && t.root) mark(t.root); });
    pv.forEach(function (q) {
      if (!q.rig) return;
      if (q.rig.root.parent) q.rig.root.parent.remove(q.rig.root);
      var mats = new Set();
      q.rig.root.traverse(function (o) {
        if (o.skeleton && o.skeleton.boneTexture) { try { o.skeleton.dispose(); } catch (e) {} }
        if (o.material) [].concat(o.material).forEach(function (m) { if (m) mats.add(m); });
      });
      mats.forEach(function (m) { if (!keepM.has(m)) try { m.dispose(); } catch (e) {} });
      q.rig = null;
    });
    pv = [];
  }
  function pvCount() { return LVS.MemSaver && LVS.MemSaver.on() ? 6 : 8; }
  // who the preview shows: made-up people of the group, in the draft's bodies and looks
  function pvPlan() {
    var c = c0(curCat), g = dcat(), L = sharesOf(g).L, n = pvCount(), out = [];
    var tot = 0; L.forEach(function (e) { tot += e.share; });
    for (var i = 0; i < n; i++) {
      var seed = 1000 + pvSeed * 97 + i * 13, r = seeded(seed * 3.3);
      // the bodies in their shares, in order (a strip of 8 at 50/50 shows 4 and 4)
      var u = ((i + 0.5) / n) * tot, e = L[L.length - 1];
      for (var k = 0; k < L.length; k++) { if (u < L[k].share) { e = L[k]; break; } u -= L[k].share; }
      var f = formFor(curCat, e.id);
      if (!f) { f = B().pick(c.kind, (c.from + Math.min(c.to, 80)) / 2, seed); if (!(P() && P().kindOf(f))) f = c.kind; }
      var age = Math.round(c.from + (Math.min(c.to, 85) - c.from) * r());
      if (c.child) age = clamp(age, c.from === 0 ? 6 : c.from, c.to);
      out.push({ i: i, seed: seed, form: f, base: e.id, age: age });
    }
    return out;
  }
  function makePerson(q) {
    var p = P(), c = c0(curCat); if (!p || !p.kindOf(q.form)) return false;
    var outs = (p.OUTFITS[q.form] || p.OUTFITS[c.kind] || []).filter(function (o) { return !o.job && (c.from >= 60 || !o.elder); });
    var oi = outs.length ? outs[q.seed % outs.length].idx : 0;
    if (!p.ensureTemplate(q.form, oi)) return false;
    var R = { id: "pv" + q.i, preview: true, seed: q.seed, kind: c.kind, role: c.child ? "kid" : c.from >= 60 ? "elder" : "adult", age: q.age,
      height: 1, build: 0.95 + rf(q.seed) * 0.1, skin: 0.8 + rf(q.seed * 1.7) * 0.2, grey: c.from >= 60, _cfg: rndOf(curCat), _roll: draft.roll * 1000 + (draft.rollCat[curCat] || 0), _g: dcat() };
    if (LVS.Ages) LVS.Ages.prep(R);
    var rig = p.bodyRig(q.form, oi, q.seed, R.skin); if (!rig) return false;
    var K = p.KINDS[q.form], C = look(R, q.form);
    R.height = C ? C.h / K.h : 0.95 + rf(q.seed * 2.1) * 0.09;
    var s = K.h / 1.75 * R.height;
    rig.root.scale.set(s * R.build, s, s * R.build);
    pvPlace(q.i, rig.root);
    rig.root.rotation.y = (q.i % 2 ? -1 : 1) * 0.12;
    rig.root.traverse(function (o) { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.frustumCulled = false; } });
    group.add(rig.root);
    R.rig = rig; R.root = rig.root;
    if (LVS.Ages) LVS.Ages.style(R, rig);
    if (LVS.Look && LVS.Look.crowd) LVS.Look.crowd(R, rig, q.form);
    dress(R, rig, q.form);
    q.R = R; q.rig = rig; q.rest = K.restPose || {}; q.t = rf(q.seed) * 4;
    LVS.Animator.update(rig, "idle", q.t, q.rest, null);
    return true;
  }
  // where a made-up person stands: one row on a wide screen, two staggered rows on a tall one
  var GAP = 0.78;
  function pvCols() { var n = pvCount(); return wide() ? n : Math.ceil(n / 2); }
  function pvPlace(i, root) {
    var n = pvCount();
    if (wide()) root.position.set((i - (n - 1) / 2) * GAP, 0, 0);
    else { var cols = pvCols(), row = i % 2, col = Math.floor(i / 2); root.position.set((col - (cols - 1) / 2) * GAP + (row ? GAP / 4 : -GAP / 4), 0, row ? -0.9 : 0); }
  }
  function studioFrame(dt) {
    thumbStep();
    if (pvDirty) { pvT += dt || 0; if (pvT > 0.35) { pvDirty = false; pvT = 0; clearPreview(); pv = pvPlan(); pvBuild = 0; } }
    // one person a frame, so the studio never stalls
    var p = P();
    if (p && pvBuild < pv.length) {
      var q = pv[pvBuild];
      if (!p.kindOf(q.form)) {
        if (!loading[q.form]) { loading[q.form] = true; pvMsg = "Loading " + baseName(q.base) + "…"; p.loadBody(q.form, true).catch(function () { pvMsg = "Couldn't load " + baseName(q.base); }).then(function () { delete loading[q.form]; }); }
      } else { try { makePerson(q); } catch (e) { if (window.console) console.warn("Citizens preview:", e && e.message ? e.message : e); } pvBuild++; if (pvBuild >= pv.length) pvMsg = ""; }
    }
    pv.forEach(function (q) { if (q.rig) { pvPlace(q.i, q.rig.root); q.t += dt || 0; LVS.Animator.update(q.rig, "idle", q.t, q.rest, null); } });
  }
  function camHook(cam) {
    var s = S(), p = s.player; if (!open) return false;
    hideCity();
    LVS.StudioPlace.pin();                              // 🎬 on your spot, away from the city (js/01d-studioplace.js)
    var rowW = pvCols() * GAP + (wide() ? 0.4 : 0.4 + GAP / 2), W = window.innerWidth, H = window.innerHeight;
    var pw = panel ? panel.offsetWidth : 0, ph = panel ? panel.offsetHeight : 0;
    var freeW = wide() ? Math.max(200, W - pw - 12) : W, freeH = wide() ? H : Math.max(140, H - ph - 12);
    // the people (about 2.1 m tall, rowW wide) fit the part of the screen the panel leaves free
    var vf = Math.tan(cam.fov * Math.PI / 360);
    var dist = Math.max(1.05 * H / (vf * freeH), (rowW / 2) * H / (vf * freeW)) * 1.08 / nav.zoom;
    LVS.StudioNav.aim(cam, nav, 0.88 + (p.y || 0), dist);
    var wpp = 2 * dist * vf / H;     // metres per pixel at the people
    var rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    if (wide()) cam.position.addScaledVector(rt, (pw + 12) / 2 * wpp); else cam.position.addScaledVector(up, -(ph + 12) / 2 * wpp);
    cam.position.x += p.x; cam.position.z += p.z;
    cam.updateMatrixWorld(true);
    return true;
  }

  /* ---------------- open / close ---------------- */
  function toggle(on) {
    var want = on === undefined ? !open : !!on;
    if (want === open) { if (open) render(); return; }
    var s = S();
    if (want) {
      if (!P()) { toast("👪 The city's people are still arriving: try again in a moment", 2400); return; }
      ["Look", "FashionStudio", "FaceStudio", "HairStudio"].forEach(function (k) { if (LVS[k] && LVS[k].isOpen && LVS[k].isOpen()) LVS[k].toggle(false); });
      if (!LVS.StudioPlace.enter("citizens")) return;  // 🎬 a private place (or not now: in a car, the sea, a fight…)
      open = true;
      draft = clone(data()); fill(draft);
      var R0 = s.player.resident, c = R0 ? catOfR(R0) : null; if (c) curCat = c.id;
      adding = false; tab = "bodies"; personId = null; pvDirty = true; pvT = 1;
      if (!stage) {
        stage = el("div", "position:fixed;inset:0;z-index:2150;touch-action:none;background:transparent;display:none;"); stage.id = "cit-stage";
        document.body.appendChild(stage);
        nav = LVS.StudioNav.create(stage, { zoomMin: 0.6, zoomMax: 4, isActive: function () { return open; }, halfExtents: function (z) { return { w: 2.5 / z, h: 1.2 / z }; } });
      }
      nav.yaw = 0; nav.pitch = 6; nav.zoom = 1; nav.panX = 0; nav.panY = 0;
      if (!panel) {
        panel = el("div", panelCss()); panel.id = "cit-studio"; document.body.appendChild(panel);
        ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel", "keyup"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
        panel.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") toggle(false); });
        panel.addEventListener("input", onInput); panel.addEventListener("change", onInput); panel.addEventListener("click", onClick);
        window.addEventListener("resize", function () { if (open && panel) panel.style.cssText = panelCss(); });
      }
      panel.style.cssText = panelCss();
      if (!document.getElementById("cit-css")) {
        var cs = el("style"); cs.id = "cit-css";
        cs.textContent = "body.lvs-cit-on > *:not(#webgl-canvas):not(#cit-stage):not(#cit-studio):not(#toast):not(#model-info):not(#inv-panel):not(#inv-overlay):not(script):not(style){visibility:hidden!important}" +
          "#cit-studio input[type=range]{width:100%;margin:2px 0}#cit-studio .sw{display:inline-block;width:22px;height:22px;border-radius:7px;margin:2px;border:2px solid rgba(255,255,255,0.2);cursor:pointer;vertical-align:middle;opacity:.45}" +
          "#cit-studio .sw.on{border-color:#ffcf6a;opacity:1}#cit-studio .row{display:flex;align-items:center;gap:6px;padding:4px;border-radius:10px;background:rgba(255,255,255,0.05);margin:4px 0}" +
          "#cit-studio .chips{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:2px;-webkit-overflow-scrolling:touch}#cit-studio .chips button{flex:0 0 auto}#cit-studio .mm{display:flex;gap:6px}#cit-studio .mm label{flex:1;font-size:11px;opacity:.85}";
        document.head.appendChild(cs);
      }
      document.body.classList.add("lvs-cit-on");
      stage.style.display = "block"; panel.style.display = "block";
      showStage(true);
      s.studioCam = camHook;
      render();
    } else {
      open = false;
      if (stage) stage.style.display = "none";
      if (panel) panel.style.display = "none";
      document.body.classList.remove("lvs-cit-on");
      showStage(false);
      if (s.studioCam === camHook) s.studioCam = null;
      draft = null; thumbQ = [];
      gcAt = 0;
      LVS.StudioPlace.leave("citizens");               // back on your spot in the city
    }
  }

  /* ---------------- the panel ---------------- */
  var SEXES = [["woman", "👩 Women"], ["man", "👨 Men"], ["girl", "👧 Girls"], ["boy", "👦 Boys"]];
  var TABS = [["bodies", "🧍 Bodies"], ["looks", "🎲 Looks"], ["things", "🎒 Things"], ["person", "👤 One person"]];
  function peopleIn(catId) { var p = P(); return p ? p.everyone().filter(function (R) { var c = catOfR(R); return c && c.id === catId && !R.gone; }) : []; }
  // a group's bodies: its own list, else js/06a-bodies.js GROUPS, else the lines ("default")
  function sharesOf(g, catId) { var L = g.bases && g.bases.length ? g.bases : B().builtIn(catId || curCat) || [{ id: "default", share: 100 }], tot = 0; L.forEach(function (e) { tot += e.share; }); return { L: L, tot: tot || 1 }; }
  function bodyRow(e, catId, tot, i) {
    var th = thumbFor(e.id, catId), pct = Math.round(e.share / tot * 100);
    return '<div class="row" data-base="' + esc(e.id) + '">' +
      (th && th !== "x" ? '<img src="' + th + '" width="36" height="48" style="border-radius:8px;background:#2a2638" alt="">' : '<span style="width:36px;height:48px;border-radius:8px;background:#2a2638;display:inline-flex;align-items:center;justify-content:center">🧍</span>') +
      '<div style="flex:1;min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(baseName(e.id)) + ' <b style="color:#ffcf6a">' + pct + '%</b></div>' +
      '<div style="font-size:10px;opacity:.7">' + esc(bodyNote(e.id, catId)) + '</div>' +
      '<input type="range" min="1" max="100" step="1" value="' + e.share + '" data-act="share" data-i="' + i + '" aria-label="Share of ' + esc(baseName(e.id)) + '"></div>' +
      '<button type="button" data-act="rmbase" data-i="' + i + '" style="' + BTN + '" title="Remove">✕</button></div>';
  }
  function mm(label, act, v, lo, hi, step, fmt) {
    return '<div style="font-size:12px;margin-top:6px">' + esc(label) + ' <b>' + fmt(v[0]) + ' – ' + fmt(v[1]) + '</b></div><div class="mm">' +
      '<label>from<input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + v[0] + '" data-act="' + act + '" data-j="0"></label>' +
      '<label>to<input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + v[1] + '" data-act="' + act + '" data-j="1"></label></div>';
  }
  function one(label, act, v, lo, hi, step, fmt) {
    return '<label style="display:block;font-size:12px;margin-top:6px">' + esc(label) + ' <b>' + fmt(v) + '</b><input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + v + '" data-act="' + act + '"></label>';
  }
  function swatches(act, list, chosen) {
    return list.map(function (t) { return '<span class="sw' + (chosen.indexOf(t[0]) >= 0 ? " on" : "") + '" title="' + esc(t[1]) + '" data-act="' + act + '" data-v="' + t[0] + '" style="background:' + t[0] + '"></span>'; }).join("");
  }
  var pct = function (v) { return Math.round(v * 100) + "%"; }, sgn = function (v) { return (v > 0 ? "+" : "") + Math.round(v * 100); };
  function render() {
    if (!open || !panel) return;
    var c = c0(curCat), g = dcat(), kid = !!c.child, h = "";
    h += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px"><b style="font-size:15px;flex:1">👪 Citizens</b>' +
      '<button type="button" data-act="apply" style="' + BTN + 'background:rgba(40,150,90,0.95)">✔ Apply</button><button type="button" data-act="close" style="' + BTN + '">✕</button></div>';
    h += '<div class="chips">' + SEXES.map(function (sx) { return '<button type="button" data-act="sex" data-v="' + sx[0] + '" style="' + BTN + (c.kind === sx[0] ? ON : "") + '">' + sx[1] + '</button>'; }).join("") + '</div>';
    h += '<div class="chips">' + cats().filter(function (x) { return x.kind === c.kind; }).map(function (x) {
      return '<button type="button" data-act="cat" data-v="' + x.id + '" style="' + BTN + (x.id === curCat ? ON : "") + '">' + esc(x.name.replace(/^\w+ /, "")) + '</button>'; }).join("") + '</div>';
    h += '<div class="chips" style="margin:2px 0 4px">' + TABS.map(function (t) { return '<button type="button" data-act="tab" data-v="' + t[0] + '" style="' + BTN + (tab === t[0] ? ON : "") + '">' + t[1] + '</button>'; }).join("") + '</div>';
    var nPeople = peopleIn(curCat).length;
    h += '<div style="font-size:11px;opacity:.75">' + esc(c.name) + ': ' + nPeople + ' in the city' + (pvMsg ? ' · ' + esc(pvMsg) : '') + '</div>';
    if (kid) h += '<div style="font-size:11px;color:#9fe0b0;margin:3px 0">🛡 Children only get children\'s bodies, children\'s looks and things for children.</div>';
    if (tab === "bodies") {
      var sh = sharesOf(g);
      h += '<div style="font-size:12px;margin-top:4px">Bodies people of this group wear (share of people):</div>';
      sh.L.forEach(function (e, i) { h += bodyRow(e, curCat, sh.tot, i); });
      h += '<button type="button" data-act="add" style="' + BTN + (adding ? ON : "") + '">➕ Add a body</button>';
      if (g.bases) h += '<button type="button" data-act="resetbases" style="' + BTN + '">↺ Default</button>';
      if (adding) {
        var have = {}; sh.L.forEach(function (e) { have[e.id] = 1; });
        var cand = candidates(curCat).filter(function (id) { return !have[id]; });
        h += '<div style="font-size:11px;opacity:.75;margin-top:4px">Tap one to add it' + (kid ? '' : ' (👥 Cast → ➕ Load 3D adds your own)') + ':</div>';
        h += '<div style="display:flex;flex-wrap:wrap;gap:4px">' + cand.map(function (id) {
          var th = thumbFor(id, curCat);
          return '<button type="button" data-act="addbase" data-v="' + esc(id) + '" style="' + BTN + 'display:flex;flex-direction:column;align-items:center;width:76px;padding:4px">' +
            (th && th !== "x" ? '<img src="' + th + '" width="45" height="60" style="border-radius:6px" alt="">' : '<span style="width:45px;height:60px;display:flex;align-items:center;justify-content:center">🧍</span>') +
            '<span style="font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:70px">' + esc(baseName(id)) + '</span>' +
            '<span style="font-size:9px;opacity:.65">' + (builtInCast(id) ? "👥 built-in" : /^cast:/.test(id) ? "👥 loaded" : id === "default" ? "as before" : "built-in") + '</span></button>';
        }).join("") + (cand.length ? "" : '<span style="font-size:11px;opacity:.7">Nothing more to add.</span>') + '</div>';
      }
    } else if (tab === "looks") {
      var r = g.rnd || defRnd(c), on = !!(g.rnd && g.rnd.on);
      h += '<label style="display:block;margin:6px 0;font-size:13px"><input type="checkbox" data-act="rndon"' + (on ? " checked" : "") + '> 🎲 A different look for each person</label>';
      if (on) {
        h += kid ? mm("Height for their age (shorter ↔ taller)", "h", r.h, 0, 1, 0.01, pct) : mm("Height", "h", r.h, 1.40, 2.05, 0.01, function (v) { return (+v).toFixed(2) + " m"; });
        h += mm("Build: thin ↔ heavy", "fat", r.fat, kid ? -0.3 : -1, kid ? 0.3 : 1, 0.02, sgn);
        if (!kid) h += mm("Muscle", "muscle", r.muscle, 0, 1, 0.02, pct);
        h += '<div style="font-size:12px;margin-top:8px;opacity:.85">How different their faces are:</div>';
        h += one("Face shape (width, jaw, chin, cheeks)", "face", r.face, 0, kid ? 0.4 : 1, 0.02, pct) + one("Eyes", "eyes", r.eyes, 0, kid ? 0.4 : 1, 0.02, pct) +
          one("Nose", "nose", r.nose, 0, kid ? 0.4 : 1, 0.02, pct) + one("Mouth", "mouth", r.mouth, 0, kid ? 0.4 : 1, 0.02, pct);
        if (!kid) {
          h += '<label style="display:block;margin-top:8px;font-size:12px"><input type="checkbox" data-act="lines"' + (r.lines ? " checked" : "") + '> 👵 Lines with age (more in older groups)</label>';
          if (r.lines) h += one("Look older or younger by up to", "spread", r.spread, 0, 15, 1, function (v) { return v + " years"; });
        }
        h += '<div style="font-size:12px;margin-top:8px">Skin tones <span style="opacity:.6">(tap to use or not)</span></div><div>' + swatches("skin", TONES(), r.skin) + '</div>';
        h += '<div style="font-size:12px;margin-top:6px">Hair colours</div><div>' + swatches("hair", HAIRS(), r.hair) + '</div>';
        if (!kid) h += mm("Grey hair", "grey", r.grey, 0, 1, 0.02, pct);
        h += '<div style="font-size:12px;margin-top:6px">Eye colours</div><div>' + swatches("eye", EYES(), r.eye) + '</div>';
        h += '<label style="display:block;margin-top:6px;font-size:12px"><input type="checkbox" data-act="styles"' + (r.styles ? " checked" : "") + '> 💇 Mix hairstyles (when the body has several)</label>';
        h += '<div style="font-size:10px;opacity:.65;margin-top:4px">Faces and builds: ' + variants() + ' shapes per group are shared by everyone' + (LVS.MemSaver && LVS.MemSaver.on() ? ' (📱 Memory saver)' : '') + '. Heights and colours are each person\'s own.</div>';
      }
      h += '<div style="margin-top:8px"><button type="button" data-act="reroll" style="' + BTN + '">🎲 Re-roll this group</button><button type="button" data-act="rerollall" style="' + BTN + '">🎲 Re-roll all</button>' +
        '<button type="button" data-act="faces" style="' + BTN + '">🔄 Other people here</button></div>';
    } else if (tab === "things") {
      var any = false, seen = {};
      sharesOf(g).L.forEach(function (e) {
        var f = e.id === "default" ? c.kind : formFor(curCat, e.id); if (!f || seen[f]) return; seen[f] = 1;
        var T = template(f, kid).filter(function (it) { return it.kind !== "body"; });
        h += '<div style="font-size:12px;margin-top:6px;font-weight:600">' + esc(baseName(e.id)) + '</div>';
        if (!T.length) { h += '<div style="font-size:11px;opacity:.7">No things in its 🎒 inventory' + (/^cast:/.test(e.id) ? ' (sort its parts in 🎒 when it loads)' : '') + '.</div>'; return; }
        any = true;
        T.forEach(function (it) {
          var v = g.items && g.items[it.id] !== undefined ? +g.items[it.id] : (it.on ? 100 : 0);
          h += '<div class="row">' + (it.thumb ? '<img src="' + it.thumb + '" width="34" height="34" style="border-radius:6px" alt="">' : '<span style="width:34px">🎒</span>') +
            '<div style="flex:1;min-width:0"><div style="font-size:12px">' + esc(it.name) + ' <span style="opacity:.6">(' + esc(it.kind) + ')</span></div>' +
            '<div>' + [[100, "Everyone"], [50, "Half"], [0, "Nobody"]].map(function (o) { return '<button type="button" data-act="itempct" data-id="' + esc(it.id) + '" data-v="' + o[0] + '" style="' + BTN + 'padding:3px 7px;' + (v === o[0] ? ON : "") + '">' + o[1] + '</button>'; }).join("") + '</div></div></div>';
        });
      });
      h += '<div style="font-size:10px;opacity:.65;margin-top:6px">Each person gets their own: switch a thing on or off for one person in 👤 One person.' + (kid ? ' Only things for children.' : '') + '</div>';
      if (!any) h += '';
    } else if (tab === "person") {
      var list = peopleIn(curCat), pl = S().player;
      list.sort(function (a, b) { return Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z); });
      var R = list.filter(function (x) { return x.id === personId; })[0] || list[0];
      if (!R) h += '<div style="font-size:12px;margin-top:6px">Nobody of this group lives in the city yet.</div>';
      else {
        personId = R.id;
        h += '<select data-act="person" style="width:100%;margin-top:6px;padding:5px;border-radius:8px;background:#221d33;color:#fff;border:1px solid rgba(255,255,255,0.22)">' +
          list.slice(0, 60).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === R ? " selected" : "") + '>' + esc(x.name) + ' (' + Math.floor(ageOf(x)) + ')</option>'; }).join("") + '</select>';
        var C = look(R, formNow(R));
        h += '<div style="font-size:12px;margin-top:6px">Body: <b>' + esc(LVS.Population.bodyName(R)) + '</b>' + (C ? ' · ' + C.h.toFixed(2) + ' m' : '') + '</div>';
        if (C) h += '<div style="font-size:12px">Skin <span class="sw on" style="background:' + C.skin + ';width:16px;height:16px"></span> Hair <span class="sw on" style="background:' + C.hair + ';width:16px;height:16px"></span> Eyes <span class="sw on" style="background:' + C.eye + ';width:16px;height:16px"></span></div>';
        else h += '<div style="font-size:11px;opacity:.7">Their group has no 🎲 looks: the game\'s own.</div>';
        var kept = data().keep[R.id] !== undefined;
        h += '<label style="display:block;margin-top:6px;font-size:12px"><input type="checkbox" data-act="keep"' + (kept ? " checked" : "") + '> 🔒 Keep this person\'s look (re-rolls leave them as they are)</label>';
        var its = itemsOf(R);
        h += '<div style="font-size:12px;margin-top:6px">Their things (from ' + esc(LVS.Population.bodyName(R)) + '):</div>';
        if (!its.length) h += '<div style="font-size:11px;opacity:.7">None.</div>';
        its.forEach(function (it) {
          h += '<div class="row">' + (it.thumb ? '<img src="' + it.thumb + '" width="30" height="30" style="border-radius:6px" alt="">' : '') + '<span style="flex:1;font-size:12px">' + esc(it.name) + '</span>' +
            '<button type="button" data-act="wear" data-id="' + esc(it.id) + '" data-v="' + (it.on ? 0 : 1) + '" style="' + BTN + (it.on ? ON : "") + '">' + (it.on ? "Wear: on" : "Wear: off") + '</button></div>';
        });
      }
    }
    h += '<div style="font-size:10px;opacity:.6;margin-top:8px">Changes show here at once and in the city after ✔ Apply.</div>';
    var sc = panel.scrollTop;
    panel.innerHTML = h;
    panel.scrollTop = sc;
  }
  function changed(pvToo) { if (pvToo !== false) pvDirty = true; pvT = 0; render(); }
  function onInput(e) {
    var t = e.target, act = t.dataset && t.dataset.act; if (!act || !draft) return;
    var g = dcat(), c = c0(curCat);
    if (act === "share") {
      var sh = sharesOf(g); if (!g.bases) g.bases = sh.L.map(function (x) { return { id: x.id, share: x.share }; });
      var i = +t.dataset.i; if (g.bases[i]) g.bases[i].share = clamp(Math.round(+t.value), 1, 100);
      if (e.type === "change") changed(); else { pvDirty = true; pvT = 0; var row = t.closest(".row"); if (row) { var tot = 0; g.bases.forEach(function (x) { tot += x.share; }); var b = row.querySelector("b"); if (b) b.textContent = Math.round(g.bases[i].share / tot * 100) + "%"; } }
      return;
    }
    if (act === "rndon") { if (t.checked) g.rnd = Object.assign(g.rnd ? g.rnd : defRnd(c), { on: true }); else if (g.rnd) g.rnd.on = false; changed(); return; }
    var r = g.rnd; if (!r) return;
    if (act === "h" || act === "fat" || act === "muscle" || act === "grey") {
      var j = +t.dataset.j, v = +t.value; r[act][j] = v;
      if (r[act][0] > r[act][1]) r[act][1 - j] = v;
      g.rnd = cleanRnd(c, r);
      if (e.type === "change") changed(); else { pvDirty = true; pvT = 0; }
      return;
    }
    if (act === "face" || act === "eyes" || act === "nose" || act === "mouth" || act === "spread") { r[act] = +t.value; g.rnd = cleanRnd(c, r); if (e.type === "change") changed(); else { pvDirty = true; pvT = 0; } return; }
    if (act === "lines" || act === "styles") { r[act] = !!t.checked; g.rnd = cleanRnd(c, r); changed(); return; }
    if (act === "person") { personId = t.value; render(); return; }
    if (act === "keep") {
      var d = data(), R = peopleIn(curCat).filter(function (x) { return x.id === personId; })[0]; if (!R) return;
      if (t.checked) d.keep[R.id] = d.roll * 1000 + (d.rollCat[curCat] || 0); else delete d.keep[R.id];
      if (draft) draft.keep = clone(d.keep);
      save(); toast(t.checked ? "🔒 " + R.first + " keeps this look" : "🔓 " + R.first + " gets new looks with re-rolls", 1800);
      render();
    }
  }
  function onClick(e) {
    var b = e.target.closest ? e.target.closest("[data-act]") : null; if (!b || !draft || b.tagName === "INPUT" || b.tagName === "SELECT") return;
    var act = b.dataset.act, g = dcat(), c = c0(curCat), v = b.dataset.v;
    if (act === "close") { toggle(false); return; }
    if (act === "apply") { commit(); toast("👪 Saved: the city's people change over the next moments", 2600); return; }
    if (act === "sex") { var first = cats().filter(function (x) { return x.kind === v; }); curCat = (first.filter(function (x) { return x.from >= 30 && x.from < 46; })[0] || first[0]).id; adding = false; personId = null; changed(); return; }
    if (act === "cat") { curCat = v; adding = false; personId = null; changed(); return; }
    if (act === "tab") { tab = v; adding = false; render(); return; }
    if (act === "add") { adding = !adding; render(); return; }
    if (act === "addbase") {
      if (!B().allowed(curCat, v)) { toast("🛡 Not for this group", 2000); return; }
      var sh = sharesOf(g); g.bases = sh.L.map(function (x) { return { id: x.id, share: x.share }; });
      g.bases.push({ id: v, share: Math.max(1, Math.round(sh.tot / sh.L.length)) });
      adding = false; changed(); return;
    }
    if (act === "rmbase") { var sh2 = sharesOf(g); g.bases = sh2.L.map(function (x) { return { id: x.id, share: x.share }; }); g.bases.splice(+b.dataset.i, 1); if (!g.bases.length) delete g.bases; changed(); return; }
    if (act === "resetbases") { delete g.bases; changed(); return; }
    if (act === "skin" || act === "hair" || act === "eye") {
      var r = g.rnd; if (!r) return; var k = r[act].indexOf(v);
      if (k >= 0) { if (r[act].length > 1) r[act].splice(k, 1); else { toast("Keep at least one", 1400); return; } } else r[act].push(v);
      changed(); return;
    }
    if (act === "reroll") { draft.rollCat[curCat] = (draft.rollCat[curCat] || 0) + 1; commit(); toast("🎲 New looks for " + c.name.toLowerCase(), 2000); return; }
    if (act === "rerollall") { draft.roll = (draft.roll || 0) + 1; commit(); toast("🎲 New looks for everyone", 2000); return; }
    if (act === "faces") { pvSeed++; changed(); return; }
    if (act === "itempct") { g.items = g.items || {}; g.items[b.dataset.id] = +v; changed(); return; }
    if (act === "wear") { var R = peopleIn(curCat).filter(function (x) { return x.id === personId; })[0]; if (R && wear(R, b.dataset.id, v === "1")) render(); return; }
  }
  // ✔ the draft becomes the city's
  function commit() {
    var keepNow = data().keep, invNow = data().inv;
    D = fill(clone(draft)); D.keep = keepNow; D.inv = invNow;
    save(); apply(true);
    draft = clone(D); fill(draft);
    pvDirty = true; pvT = 1; render();
  }

  function init(state) { st = state; }
  return {
    init: init, update: update, toggle: toggle, isOpen: function () { return open; },
    look: look, prep: prep, dress: dress, apply: apply, itemsOf: itemsOf, wear: wear, baseCastOf: baseCastOf, baseCharId: baseCharId,
    previewRigs: previewRigs, KEY: KEY,
    // for the tests
    _test: {
      data: data, draft: function () { return draft; }, set: function (fn) { fn(data()); save(); apply(true); }, cat: function (id) { if (id) { curCat = id; if (open) changed(); } return curCat; },
      tab: function (t) { tab = t; render(); }, candidates: candidates, defRnd: function (id) { return defRnd(catById(id)); }, cleanRnd: function (id, r) { return cleanRnd(catById(id), r); },
      preview: function () { return pv.map(function (q) { return { form: q.form, base: q.base, built: !!q.rig, h: q.R ? +(q.R.height * (LVS.Population.KINDS[q.form] || {}).h).toFixed(3) : null }; }); },
      todo: function () { return todo.length; }, variants: variants, catOf: catOfR, thumbs: function () { return Object.keys(thumbs); }, reload: function () { D = null; data(); B().setOverrides(basesMap(D)); ver++; }
    }
  };
})();
