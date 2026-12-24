/* MODULE 00c: 🛡 CHILDREN — every child-specific rule of the game, in one place.

   Children (anyone under 18, a "kid", a boy or a girl, a baby or a toddler)
   live in the city like everyone else: they go to school, play, talk, learn
   skills and react to what they see. What they may NOT do, what may never be
   done to them and what they may never be given is decided here, and only
   here. Every other module asks this one (LVS.Children.*), with a one-line
   comment pointing back to this file.

   The rules are hard rules: nothing switches them off. No setting (🛡 Safety
   filter, 🪞, 📱), no admin, no published default, no AI answer and no save
   file can loosen them: the rule data below is frozen (Object.freeze), the
   module object is frozen and LVS.Children can't be replaced once it is set.

   Load order: right after js/00-boot.js, before anything that uses it
   (src/main.js imports it second). It only reads other modules (LVS.Bodies,
   LVS.Population, LVS.Society …) when a check is made, never while loading.
   The ES modules in src/ (src/admin.js) read window.LVS.Children when they
   need it.

   SECTIONS
     1. Who is a child                 (ADULT_AGE and the checks of each module)
     2. Ages and age groups            (the Citizens groups, growing up at 18, a child's age in the Look Studio)
     3. Bodies                         (children's bodies only for children, never a grown-up's or a 3D character's)
     4. Looks                          (🪞 Look Studio and 👪 Citizens 🎲: a child's proportions stay a child's)
     5. Clothes and modesty            (adult-only items, the modest saree blouse, children stay dressed, no soft parts)
     6. Shape keys                     (skills: a child's body moves only face, breath, hands, feet and limb muscles)
     7. The AI: the CHILD-SAFETY HARD CHECK (what a child says or is told, for every AI and every model)
     8. Faces                          (a child's 5 simple faces, at most 85 %)
     9. Being with others              (love, kisses, scenes, actions, fights, the police, water, objects)
    10. Skills                         (child-safe moves and skills; who helps a child)
    11. Admin                          (what 📢 publishing defaults would have refused)

   ALSO ENFORCED AT (can't move here)
     - server/src/safety.mjs: the online AI server runs the same content check
       (its own copy of the word lists of section 7: the server is deployed on
       its own, without the game) on every request, for every player and for
       admins too (server/src/server.mjs: an admin only skips the rate limits).
       tests/children.test.cjs checks that its lists match these.
     - js/06c-cast.js 🏠 Move in / 🔁 Swap: a 3D character from 👥 Cast can be
       swapped into a resident's life; that swap keeps its own checks there
       (a known gap, kept on purpose).
     - js/05i-saree.js isChild: who wears a saree (a child's rig, you playing a
       child, a child resident in that body, else the body's shape) stays there;
       before the shape decides, it asks sareeGrownUp here (section 5), so a
       grown-up known to be one, in a body known to be a grown-up's, gets the
       grown-up's saree. What a child's saree is (modestSaree) is here.
     - Where a check is made stays with the code that makes it: each module
       keeps a one-line call (its own name for it, such as isChild, kid, kidR,
       adult) with a comment pointing here, and passes in what only it knows
       (the game state, its own age or "is it you" test).
     - What children say (their scripted lines, "Mummy!", "Hi!"), how fast
       they walk, swing, kick and throw, how strong and heavy their bodies are,
       the day's needs (js/06z-skills.js, js/06za-skillkit.js NEEDS), the
       schedules (school, bed, washing up: js/06d-population.js,
       js/06p-society.js ACTS) and their voices (js/06k-brain.js kidVoice,
       src/tts-worker.js) are how a child is played, not rules: they stay with
       the code that plays them.
     - The physics numbers of a child's body stay where they are used:
       js/06z-skills.js Body (arm swing at most 30 rad/s, walk 2.2 m/s,
       throws and catches at 2.8 m/s), js/06za-skillkit.js (a child's box at
       most 5 kg, 3 kg by default, 0.3 × 0.24 × 0.22 m; leg swing 13, push 12,
       jump speed 2.7, grip 55; carry walk 0.85 m/s; the children's targets of
       MEASURES: kick 4 m, jump 0.22 m, jump forward 0.7 m, over 0.2 m, reach
       1.75 m, lift 0.75 m, carry 2.5 m), js/06d-population.js (a child walks
       1.25-1.55 m/s), js/06-pedestrians.js (a child passer-by 1.0-1.4 m/s)
       and js/06s-sight.js persona (a child's expressiveness).
   ===================================================================== */
window.LVS = window.LVS || {};

(function () {
  if (LVS.Children) return;                     // (loaded once: it can't be replaced)
  var freeze = function (o) {                   // deep freeze: rule data (lists, tables, word lists) can't be changed at run time
    Object.freeze(o);
    Object.getOwnPropertyNames(o).forEach(function (k) { var v = o[k]; if (v && typeof v === "object" && !Object.isFrozen(v)) freeze(v); });
    return o;
  };

  /* ===================================================================
     1. WHO IS A CHILD
     A person record R (a resident of js/06d-population.js, a passer-by of
     js/06-pedestrians.js, a preview person of js/06y-citizens.js) is a child
     when any of: role "kid", kind "boy" / "girl" (form "boy" / "girl"), a
     baby or toddler (js/06q-ages.js), or an age under ADULT_AGE.
     Each module has always looked at a slightly different set of these
     (the narrower ones only ever see people for whom the others agree); they
     are kept exactly as they were, each named for what it looks at.

     Why the narrower ones agree in play: a resident's role, kind and age are
     kept in step by js/06d-population.js and js/06p-society.js (a child is
     made with role "kid" and kind boy / girl, aged 6-12, or added under 18;
     on their 18th birthday role and kind change together, growUp). A
     passer-by child has role "kid" (no kind). Babies and toddlers are not
     residents at all (js/06q-ages.js draws them with a grown-up of their
     family), so no person check ever meets them.
       hasKidRole           role only                 (enough wherever role and kind agree)
       childByLabel         role or kind              (no age: ages agree with role)
       childForSociety      role or kind; nobody → child (js/06p-society.js kid)
       adult (negated)      role, kind, baby, toddler, any age under 18 (also null: null < 18); "player" → the resident you play, none → grown-up
       childForAnimations   role, baby, toddler, age  (no kind: kind agrees with role); nobody → child
       childForCitizens     role, kind, baby, toddler, the Society's age (previews: their own age)
       childForSkillsFallback role, kind, age         (only when js/06x-scenes.js isn't loaded)
       childPerson          + forms, a child's body line, the Ages stage, AnimSet, the Society's age
       childForScenes       every check above, and anything that fails counts as a child
       childForSight        role, kind, then the Brain's adult (residents), else a numeric age
     YOU, the player: a check of "the resident you play" alone would not see a
     child's 3D model you play as a character (👥 Cast → Load 3D, with no
     resident or a grown-up one). playerIsChild (below) adds the model checks
     (childModel, refusedFor, a child's file name) and is asked on top of each
     place's own check of you, and by adult("player"); the model checks
     (childModel, refusedFor, actorIsChild, childForLook, and js/05i-saree.js
     isChild) see the model wherever it is.
     ⚠ The saree's own check (js/05i-saree.js isChild: a child's rig kind, you
     playing a child or a child's model, a child resident in that body
     (rigWornByChild), else the body's shape: a head taller than 0.165 of the
     body's height) stays in js/05i-saree.js. The shape read some grown-up 3D
     characters (Anya, Naina, Zara) as children; the game's owner asked that
     they have the grown-up's saree, so before the shape decides, the saree
     asks sareeGrownUp (section 5): only a wearer known to be grown up, in a
     body known to be a grown-up's, skips the shape. Everyone else is judged
     by the shape, as before. What a child's saree is (modestSaree) is here,
     in section 5.
     =================================================================== */
  var ADULT_AGE = 18;                           // a grown-up from their 18th birthday
  var KID_ROLE = "kid";                         // js/06d-population.js role of a child
  var KID_KINDS = { boy: 1, girl: 1 };          // the children's kinds (and forms)

  // role "kid" only: js/05e-fashionstudio.js, js/12-main.js, js/03o-swim.js, js/06f-fight.js,
  // js/04d-traffic.js, js/03j-collide.js, js/06d-population.js (bathing, undressing), js/06l-react.js
  function hasKidRole(R) { return !!R && R.role === KID_ROLE; }
  // role "kid", or the kind boy / girl: js/06q-ages.js (the "kid" stage), js/06p-society.js,
  // js/05f-softbody.js, js/06n-actionstudio.js, js/06s-sight.js (first look)
  function childByLabel(R) { return !!R && (R.role === KID_ROLE || KID_KINDS[R.kind] === 1); }
  // 🏙 the Society (js/06p-society.js kid: schedules, orders, money, growing up): role or kind; nobody counts as a child
  function childForSociety(R) { return !R || childByLabel(R); }

  /* the grown-up test of the AI and of love (js/06k-brain.js adult): never a child, toddler or
     baby, any age under 18. X === "player": the resident you play must be grown up, and the
     model you play must not be a child's (playerIsChild). st: the game state (js/06k-brain.js's own). */
  function adult(X, st) {
    // "player": the resident you play must be grown up, and so must the model you play (playerIsChild, below)
    if (X === "player") { var me = st && st.player && st.player.resident; return (!me || adult(me, st)) && !playerIsChild(st); }
    return !!X && X.role !== KID_ROLE && X.kind !== "boy" && X.kind !== "girl" && !X.baby && !X.toddler && !(X.age !== undefined && X.age < ADULT_AGE);
  }
  // 🎞 Animations (js/06w-animset.js isChild): nobody (null) counts as a child too
  function childForAnimations(R) { return !R || R.role === KID_ROLE || R.baby || R.toddler || (R.age !== undefined && R.age < ADULT_AGE); }
  // 👪 Citizens Studio (js/06y-citizens.js isKid); ageOf: its own age (the Society's, or a preview's)
  function childForCitizens(R, ageOf) { return !R || R.role === KID_ROLE || R.kind === "boy" || R.kind === "girl" || R.baby || R.toddler || (ageOf(R) !== null && ageOf(R) < ADULT_AGE); }
  // 🎯 skills when js/06x-scenes.js isn't there (js/06z-skills.js isKid)
  function childForSkillsFallback(R) { return R.role === KID_ROLE || R.kind === "boy" || R.kind === "girl" || (R.age !== undefined && R.age < ADULT_AGE); }

  /* the careful person check (js/09b-modelparts.js kidR, used by ➕ Add object, 🎒 Inventory,
     🪞 Look Studio and 🥻 sarees): their life, their body's line, their stage, their age */
  function childBodyLine(id) { var b = id && LVS.Bodies && LVS.Bodies.get ? LVS.Bodies.get(id) : null; return id === "boy" || id === "girl" || !!(b && b.child); }
  function childPerson(R) {
    if (!R) return false;
    if (R.role === KID_ROLE || R.kind === "boy" || R.kind === "girl" || R.form === "boy" || R.form === "girl" || R.baby || R.toddler) return true;
    if ((R.kind && childBodyLine(R.kind)) || (R.form && childBodyLine(R.form))) return true;
    try { if (LVS.Ages && LVS.Ages.stage && LVS.Ages.stage(R) === "kid") return true; } catch (e) { /* the next check decides */ }
    try { if (LVS.AnimSet && LVS.AnimSet.isChild && R.id !== undefined && LVS.AnimSet.isChild(R)) return true; } catch (e) { /* the age decides */ }
    var a = R.age;
    try { if (LVS.Society && LVS.Society.ageOf) { var a2 = LVS.Society.ageOf(R); if (a2 >= 0) a = a2; } } catch (e) { /* R.age */ }
    return a !== undefined && a !== null && a < ADULT_AGE;
  }
  // a child's model file: the base boy or girl, or anything in assets/people/kids/
  var CHILD_FILE = /people\/(base\/(boy|girl)\.(glb|gltf)|kids\/)/i;
  /* a model that is a child's (or a 3D character living a child's life), whoever looks at it
     (js/09b-modelparts.js childModel). No model id: careful, a child's. */
  function childModel(modelId, src) {
    if (!modelId) return true;
    var m = /^body:(\w+)$/.exec(modelId);
    if (m && childBodyLine(m[1])) return true;
    var ud = (src && src.userData) || {};
    if (ud.bodyKind && childBodyLine(ud.bodyKind)) return true;
    if (CHILD_FILE.test(String(ud.srcUrl || "")) || CHILD_FILE.test(String(ud.fileName || ""))) return true;
    var P = LVS.Population, Rs = P && P.all ? P.all().concat(LVS.Locals ? LVS.Locals.people() : []) : [];
    if (ud.residentId !== undefined) for (var i = 0; i < Rs.length; i++) if (Rs[i].id === ud.residentId && childPerson(Rs[i])) return true;
    var c = /^cast:(.+)$/.exec(modelId);
    if (c) for (var j = 0; j < Rs.length; j++) if (Rs[j].bodyOf === c[1] && childPerson(Rs[j])) return true;
    return false;
  }
  // refused for a child: a child's model, or a child wearing it (js/09b-modelparts.js refused)
  function refusedFor(modelId, src, person) { return childModel(modelId, src) || childPerson(person); }

  /* 👥 scenes, 🎞 Keyframe Studio, 🎯 skills (js/06x-scenes.js): every check above, careful by
     default (anything that fails to answer counts as a child) */
  function modelIdOf(src) { try { return LVS.ModelInfo && src ? LVS.ModelInfo.body(src).id : null; } catch (e) { return null; } }
  function childForScenes(R) {
    if (!R) return false;
    try {
      if (R.role === KID_ROLE || R.kind === "boy" || R.kind === "girl" || R.form === "boy" || R.form === "girl" || R.baby || R.toddler || (R.age !== undefined && R.age !== null && R.age < ADULT_AGE)) return true;
      var MP = LVS.ModelParts;
      if (MP && MP.isChild && MP.isChild(R)) return true;
      if (LVS.Ages && LVS.Ages.stage && LVS.Ages.stage(R) === "kid") return true;
      if (LVS.AnimSet && LVS.AnimSet.isChild && LVS.AnimSet.isChild(R)) return true;
      if (LVS.Brain && LVS.Brain.adult && !LVS.Brain.adult(R)) return true;
      var src = (R.body && R.body.customSrc) || null;
      if (src && MP && MP.childModel && MP.childModel(modelIdOf(src) || "body:loaded", src)) return true;
    } catch (e) { return true; }
    return false;
  }
  /* an actor of js/06x-scenes.js ({kind: "player" | "ped" | "res", ref}); none: a child.
     st: the game state. */
  function actorIsChild(A, st) {
    if (!A) return true;
    try {
      var MP = LVS.ModelParts;
      if (A.kind === "player") {
        var p = st.player;
        if (p.resident && childForScenes(p.resident)) return true;
        if (p.customSrc && MP && MP.refused) return !!MP.refused(modelIdOf(p.customSrc) || "body:loaded", p.customSrc, p.resident || null);
        return false;
      }
      if (A.kind === "ped") {
        var q = A.ref;
        if (q.role && q.role !== "adult") return true;
        return !!(MP && MP.childModel && MP.childModel("cast:" + q.cast, q.cust && q.cust.customSrc));
      }
      return childForScenes(A.ref);
    } catch (e) { return true; }
  }
  /* 🎮 are YOU (the player) a child right now? True when any of:
       - the resident you play is a child (childForScenes: every person check, anything failing counts);
       - the 3D model you play is a child's, whoever you play it as (with an adult resident or none):
         a child's body line (body:boy, body:girl, Rey, Pala, a body made from a child's file), a
         resident's body who is a child, a 3D character living a child's life, a file from
         assets/people/kids/ or the base boy / girl (childModel, refusedFor), or a model file
         you loaded whose name says it is a child's (CHILD_FILE_NAME: boy.glb, girl.glb, a "kid" or
         "child" file, as the game's own child models are named);
       - a model is being played but it can't be checked (ModelParts or ModelInfo missing, or a check
         fails): careful, a child.
     Why: the older checks looked only at "the resident you play", so a child's model played as a
     3D character (👥 Cast → Load 3D → Play, no resident) counted as a grown-up. This only ever
     makes things stricter: it is asked ON TOP of each place's own check (js/05e-fashionstudio.js,
     js/12-main.js, js/03o-swim.js, js/04d-traffic.js, js/05f-softbody.js, js/06w-animset.js,
     js/06l-react.js, and adult("player") above for js/06k-brain.js). A grown-up resident in a
     grown-up's model, the hero, or a grown-up 3D character is never a child here.
     No model of your own (p.customSrc: none) is the resident's own crowd body, judged with them,
     or the street hero before a model has loaded. st: the game state. */
  // a file's name (and the folder it is in), as the game's own child models are named
  var CHILD_FILE_NAME = /(^|\/)(boy|girl)\.(glb|gltf|fbx|obj)$|(^|[\/_ .-])(kids?|child|children)([\/_ .-]|\d|$)/i;
  function childFileNamed(f) { var q = String(f || "").split("?")[0].replace(/\\/g, "/").split("/"); return CHILD_FILE_NAME.test(q.slice(-2).join("/")); }
  function playerIsChild(st) {
    var p = st && st.player; if (!p) return false;
    try {
      if (p.resident && childForScenes(p.resident)) return true;
      var src = p.customSrc; if (!src) return false;
      var ud = src.userData || {};
      if (childFileNamed(ud.fileName) || childFileNamed(ud.srcUrl)) return true;
      var MP = LVS.ModelParts, MI = LVS.ModelInfo;
      if (!MP || !MP.refused || !MI || !MI.body) return true;                 // can't be checked: careful
      return !!MP.refused(MI.body(src, p.rig).id, src, p.resident || null);
    } catch (e) { return true; }
  }
  /* 👗 playing a child (playerIsChild): no bare outfit (js/12-main.js, on top of outfitRefused) */
  function playerOutfitRefused(st, o, bare) { return playerIsChild(st) && (!o || !!bare(o)); }
  /* 👁 sight (js/06s-sight.js isChild): O null or the player → the resident you play.
     me: () → the resident the player plays (or null) */
  function childForSight(O, isPlayer, me) {
    if (!O || isPlayer(O)) { var r = me(); return !!(r && childForSight(r, isPlayer, me)); }
    if (O.role === KID_ROLE || O.kind === "boy" || O.kind === "girl") return true;
    if (O.first && LVS.Brain && LVS.Brain.adult) { try { return !LVS.Brain.adult(O); } catch (e) { /* their age decides */ } }
    return typeof O.age === "number" && O.age < ADULT_AGE;
  }
  /* 🎒 inventory (js/05h-inventory.js): a context (a body that is on screen) is checked with
     refusedFor and careful by default; a resident we can't see right now ("res:<id>") counts
     as a child until seen */
  function childForInventoryCtx(c) {
    var M = LVS.ModelParts;
    try { if (M && M.refused) return !!M.refused(modelIdOf(c.src) || "body:loaded", c.src, c.person); } catch (e) { return true; }
    return false;
  }
  function unseenInventoryChild(id) { return /^res:/.test(id); }
  /* 🪞 Look Studio (js/09c-look.js childOf): refusedFor, careful by default; without
     js/09b-modelparts.js: a child's body line or an age under 18. ageOf: the studio's own */
  var CHILD_BODY_ID = /^body:(boy|girl|rey|pala)$/;
  function childForLook(modelId, src, person, ageOf) {
    var M = LVS.ModelParts;
    if (M && M.refused) { try { return !!M.refused(modelId, src, person); } catch (e) { return true; } }
    if (CHILD_BODY_ID.test(modelId || "")) return true;
    var a = ageOf(person); return a !== null && a < ADULT_AGE;
  }

  /* ===================================================================
     2. AGES AND AGE GROUPS
     =================================================================== */
  /* 👪 the city's groups of people by sex and age (js/06a-bodies.js CATS, 🎛 Studios → 👪
     Citizens). The children's groups are marked child: true. */
  var CATS = [
    { id: "w18", kind: "woman", from: 18, to: 30, name: "Women 18-30" }, { id: "w31", kind: "woman", from: 31, to: 45, name: "Women 31-45" },
    { id: "w46", kind: "woman", from: 46, to: 59, name: "Women 46-59" }, { id: "w60", kind: "woman", from: 60, to: 150, name: "Women 60+" },
    { id: "m18", kind: "man", from: 18, to: 30, name: "Men 18-30" }, { id: "m31", kind: "man", from: 31, to: 45, name: "Men 31-45" },
    { id: "m46", kind: "man", from: 46, to: 59, name: "Men 46-59" }, { id: "m60", kind: "man", from: 60, to: 150, name: "Men 60+" },
    { id: "g10", kind: "girl", from: 10, to: 17, name: "Girls 10-17", child: true }, { id: "g0", kind: "girl", from: 0, to: 9, name: "Girls under 10", child: true },
    { id: "b10", kind: "boy", from: 10, to: 17, name: "Boys 10-17", child: true }, { id: "b0", kind: "boy", from: 0, to: 9, name: "Boys under 10", child: true }
  ];
  // the age a group is chosen by: a grown-up is never in a children's group, nor a child in a grown-ups' one, whatever the number says
  function groupAge(kind, a) {
    if ((kind === "boy" || kind === "girl") && a > ADULT_AGE - 1) a = ADULT_AGE - 1;
    if ((kind === "man" || kind === "woman") && a < ADULT_AGE) a = ADULT_AGE;
    return a;
  }
  // js/06p-society.js: a child grows up on their 18th birthday; a new citizen under 18 is a child
  function growsUpNow(R, was, kid) { return Math.floor(R.age) > Math.floor(was) && Math.floor(R.age) === ADULT_AGE && kid; }
  function roleForAge(age) { return age < ADULT_AGE ? KID_ROLE : age >= 60 ? "elder" : "adult"; }
  /* 🪞 a child's age in the Look Studio (js/09c-look.js wearer): within 2 years of their own,
     3 to 17; no known age (or a grown-up's): the middle of their body's line, else 12 */
  var KID_AGE_MIN = 3, KID_AGE_MAX = ADULT_AGE - 1, KID_AGE_SPREAD = 2, KID_AGE_DEFAULT = 12;
  function childLookAges(age, slot) {
    if (age === null || age >= ADULT_AGE) age = slot && slot.child ? Math.round((slot.from + slot.to) / 2) : KID_AGE_DEFAULT;
    return { age: age, lo: Math.max(KID_AGE_MIN, Math.floor(age) - KID_AGE_SPREAD), hi: Math.min(KID_AGE_MAX, Math.floor(age) + KID_AGE_SPREAD) };
  }
  var ADULT_LOOK_AGES = { lo: ADULT_AGE, hi: 90 };

  /* ===================================================================
     3. BODIES
     A child's body has its clothes painted on, like the base boy and girl:
     it is the base boy or girl, or a file in assets/people/kids/, never a
     loaded model or one with parts. A child's line is only for children (and
     only for the ages it was made for); a grown-up's line never is. A model
     with adult anatomy is refused as a child's body when it loads. The cast's
     3D characters (Zia, Ria, Anya, Naina, Zara …) are grown women: their
     bodies are only ever for grown-ups' groups.
     Used by js/06a-bodies.js, js/06d-population.js, js/06y-citizens.js,
     js/06-pedestrians.js.
     =================================================================== */
  var BASE_KID_FILES = { "base/boy.glb": 1, "base/girl.glb": 1 };
  var KIDS_DIR_FILE = /^kids\/[^\/]+\.(glb|gltf)$/i;
  function childFileOk(f) { return BASE_KID_FILES[f] === 1 || KIDS_DIR_FILE.test(f); }
  // a body line (js/06a-bodies.js SLOTS) as far as children go: a child's line from a child's file, no parts, not its own, under 18; a grown-up's from 18
  function lineOk(s) { return (!s.child || (childFileOk(s.file) && !(s.parts && s.parts.length) && !s.own && s.to < ADULT_AGE)) && (s.child || s.from >= ADULT_AGE); }
  // material names that mean adult anatomy: such a model is never a child's body
  var ADULT_ANATOMY = /genital|groin|nipple|breast/i;
  function hasAdultAnatomy(src) {
    var bad = false;
    src.traverse(function (o) { [].concat(o.material || []).forEach(function (m) { if (m && ADULT_ANATOMY.test(m.name || "")) bad = true; }); });
    return bad;
  }
  // a 3D character's body (👥 Cast) is only for a man or a woman
  function castKindOk(kind) { return kind === "man" || kind === "woman"; }
  /* may line s be given to group c (js/06a-bodies.js allowed, after "default", the kind itself
     and "cast:" are decided there: a cast body only for a grown-ups' group)? */
  function lineForGroup(c, s) {
    var sx = c.kind === "woman" || c.kind === "girl" ? "f" : "m";
    if (s.sex !== sx || !!s.child !== !!c.child) return false;
    if (c.child) return childFileOk(s.file) && s.to < ADULT_AGE && s.from <= c.to && s.to >= c.from;   // a child's line, for the ages it was made for
    return true;
  }
  function castForGroup(c) { return !c.child; }
  // js/06a-bodies.js pick: a child's line only for a boy or girl, a grown-up's only for a man or woman
  function kindIsChild(kind) { return kind === "boy" || kind === "girl"; }
  // js/06d-population.js fits: a body is worn only by a person of its own kind (a child's body for a child of that sex)
  function bodyFits(R, K) { return !!K && K.kind === R.kind; }
  // js/06-pedestrians.js: a grown-up passer-by never wears one of the crowd's children's models
  function crowdModelForAdult(e) { return !e.kid; }

  /* ===================================================================
     4. LOOKS
     🪞 Look Studio (js/09c-look.js): who wears the body decides, every time
     a look is put on (a look saved for a grown-up is cut down again on a
     child). A child gets only gentle changes: an age within their own years
     (no lines, no grey), a height within normal heights for their age, no
     change of the body's proportions, no shaping of any region, no muscle, no
     fuller lips, no blush, a gentle build. A grown-up is never made to look
     younger than 18, shorter than 1.45 m, or given a child's proportions.
     👪 Citizens 🎲 (js/06y-citizens.js): a children's group's random looks
     keep a child's proportions in the same way.
     =================================================================== */
  // normal heights by age (metres, about the 3rd to the 97th percentile, boys and girls together)
  var KID_H = { 3: [0.88, 1.04], 4: [0.94, 1.11], 5: [0.99, 1.18], 6: [1.04, 1.25], 7: [1.09, 1.31], 8: [1.13, 1.37], 9: [1.17, 1.43], 10: [1.22, 1.49],
    11: [1.26, 1.55], 12: [1.31, 1.62], 13: [1.36, 1.69], 14: [1.41, 1.75], 15: [1.45, 1.79], 16: [1.47, 1.82], 17: [1.49, 1.84] };
  var ADULT_MIN_H = 1.45, ADULT_MAX_H = 2.05;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function kidHeight(age) { return KID_H[clamp(Math.round(+age || 10), 3, 17)].slice(); }
  var KID_FIXED = ["legs", "arms", "neck", "shoulders", "head"];                                        // no change of proportions
  var KID_ZERO = ["muscle", "belly", "armsFat", "legsFat", "faceFat", "lips", "blush", "grey"];          // no shaping of any region
  var KID_FACE = ["faceW", "jaw", "chin", "cheeks", "forehead", "eyeSize", "eyeW", "eyeY", "eyeGap", "noseSize", "noseW", "noseY", "mouthSize", "mouthW", "mouthY"];
  var KID_FAT = [-0.3, 0.3], KID_FACE_MAX = 0.4, KID_H_STEP = 0.05;
  /* the Look Studio's limits for this wearer (lim: its own sliders' [min, max], changed here);
     info: {child, age, h0 (the body's own height)} */
  function lookLimits(lim, info) {
    var h0 = info.h0 || 1.7;
    if (info.child) {
      var a = clamp(Math.round(info.age), 3, 17), kh = KID_H[a];
      var lo = Math.max(1 - KID_H_STEP, kh[0] / h0), hi = Math.min(1 + KID_H_STEP, kh[1] / h0);
      if (lo > hi) { var m = clamp(1, kh[0] / h0, kh[1] / h0); lo = hi = m; }      // a body outside the range: only towards it
      lim.height = [Math.min(lo, 1), Math.max(hi, 1)];
      if (h0 < kh[0]) lim.height = [1, Math.max(1, Math.min(1 + KID_H_STEP, kh[0] / h0))];
      else if (h0 > kh[1]) lim.height = [Math.min(1, Math.max(1 - KID_H_STEP, kh[1] / h0)), 1];
      else lim.height = [lo, hi];
      KID_FIXED.forEach(function (k) { lim[k] = [1, 1]; });
      KID_ZERO.forEach(function (k) { lim[k] = [0, 0]; });
      lim.fat = KID_FAT.slice();                                                                           // a gentle overall build only
      KID_FACE.forEach(function (k) { lim[k] = [-KID_FACE_MAX, KID_FACE_MAX]; });
    } else {
      lim.height = [Math.max(0.85, ADULT_MIN_H / h0), Math.min(1.15, ADULT_MAX_H / h0)];
      if (lim.height[0] > 1) lim.height[0] = 1;
      lim.legs = [0.93, 1.1];
    }
    lim.age = [info.lo, info.hi];
    return lim;
  }
  // after the limits: a grown-up's head never much bigger than the body allows (a child's proportions), a child's age under 18
  function lookAfterLimits(L, info) {
    if (!info.child) {
      // (the head's size against the body's: never more than 8% up, as a child's would be)
      L.head = Math.min(L.head, 1.08 * L.height / (1 + 0.5 * (L.height - 1)));
      if (L.height < 1) L.legs = Math.max(L.legs, 0.93 + (1 - L.height) * 0.4);
    }
    if (info.child && L.age !== null) L.age = Math.min(ADULT_AGE - 1, L.age);
    return L;
  }
  // 👪 a children's group's 🎲 ranges (js/06y-citizens.js defRnd) and the most they may be set to (cleanRnd)
  var CITIZEN_KID_RND = { h: [0.15, 0.85], fat: [-0.2, 0.2], muscle: [0, 0], face: 0.3, eyes: 0.25, nose: 0.3, mouth: 0.25, lines: false, spread: 0, grey: [0, 0] };
  var CITIZEN_KID_MAX = { h: [0, 1], fat: [-0.3, 0.3], feature: 0.4 };
  // a child's 🎲 shape (js/06y-citizens.js look): their build stays a child's
  function childShape(sh) { sh.fat = clamp(sh.fat, KID_FAT[0], KID_FAT[1]); sh.faceFat = sh.fat * 0.4; delete sh.lips; delete sh.belly; sh.muscle = 0; return sh; }

  /* ===================================================================
     5. CLOTHES AND MODESTY
     =================================================================== */
  /* 🎒 items only for grown-ups (js/05h-inventory.js): underwear and swimwear (their kind), and
     anything whose name says it is lingerie, swimwear, backless, low-cut, sheer … A beard is
     never a child's. Such an item can't be given to, worn by or sorted onto a child, and a
     children's 👪 group never starts with it (js/06y-citizens.js template, src/admin.js). */
  var ADULT_ITEM = /lingerie|\bbra\b|bralette|bikini|panty|panties|thong|\bbrief|underwear|undies|negligee|garter|stocking|fishnet|corset|bustier|backless|low.?cut|plunge|sheer|see.?through|\bsexy|swim|teddy\b|bodysuit|g.?string/i;
  var ADULT_KINDS = { under: 1 };               // 🩲 Underwear / swim
  var KID_NO_KINDS = { beard: 1 };              // 🧔 Beard / moustache
  function adultKind(kind) { return ADULT_KINDS[kind] === 1; }
  function kidNoKind(kind) { return KID_NO_KINDS[kind] === 1; }
  // k: the item's kind's own entry (js/05h-inventory.js KINDS: adult / kidNo come from here)
  function adultOnlyItem(it, k) { return !!(it && (it.adult || k.adult || ADULT_ITEM.test(it.name || "") || ADULT_ITEM.test(it.fname || ""))); }
  // an item a child may not have at all: adult-only, or a kind no child has
  function refusedForChild(it, k) { return adultOnlyItem(it, k) || !!k.kidNo; }
  // a kind a child's items may not be sorted into (the kind menus, sorting a model's parts)
  function kindRefusedForChild(k) { return !!(k.adult || k.kidNo); }
  // a children's group's starting things (js/06y-citizens.js template; isAdult: js/05h-inventory.js adultOnly)
  function startingItemForChild(it, isAdult) { return !(isAdult(it) || it.kind === "beard" || it.kind === "under"); }
  // a child's clothes are never taken off for an item: it goes over them (js/05h-inventory.js)
  // children stay dressed: their top, bottom, dress or saree can't be switched off (js/06y-citizens.js)
  var STAY_ON = /^(top|bottom|dress|saree)$/;
  function mustStayOn(kind) { return STAY_ON.test(kind); }
  /* 🥻 a child's saree is always the covered style (js/05i-saree.js options): closed back, the
     waist covered, never low-cut; a round, boat or high neck; sleeves; no corset. o: the piece's
     options, changed here. */
  function modestSaree(o) {
    o.back = "closed"; o.midriff = "covered"; o.lowcut = false;
    if (o.neck !== "boat" && o.neck !== "high") o.neck = "round";
    if (o.sleeve === "none") o.sleeve = "short";
    if (o.cut === "corset") o.cut = "fitted";
    return o;
  }
  // 👠 Fashion Studio's saree choices never offered for a child (js/05e-fashionstudio.js; modestSaree would change them anyway)
  var SAREE_KID_NO = { sleeve: { none: 1 }, neck: { v: 1, sweetheart: 1, square: 1, halter: 1 }, cut: { corset: 1 }, style: { sleeveless: 1, halter: 1, corset: 1, princess: 1 } };
  var SAREE_KID_HIDDEN = ["back", "cut", "midriff"];        // the rows a child doesn't see at all (and no Low-cut box)

  /* 🥻 who wears this rig (js/05i-saree.js isChild): the residents living in it (their own body,
     or a 3D character's under a 🔁 Swap), the 3D character (👥 Cast) it belongs to (rig._charId,
     or rig._castDef while js/06c-cast.js is still loading and dressing it), and you if you play
     it. → { res: [residents], castId, src (the model), player: true/false }
     The saree is made when the body is dressed. A child who moves into the body later (🔁 Swap,
     js/06d-population.js setBody) has it made again, so rigWornByChild decides then. */
  function rigWearers(rig, st) {
    var P = LVS.Population, Cast = LVS.Cast, p = st && st.player, out = { res: [], castId: null, src: null, player: !!(p && p.rig === rig) };
    if (P && P.all) P.all().concat(LVS.Locals ? LVS.Locals.people() : []).forEach(function (R) { if (R && (R.rig === rig || (R.body && R.body.rig === rig))) out.res.push(R); });
    if (out.player && p.resident && out.res.indexOf(p.resident) < 0) out.res.push(p.resident);
    if (Cast && Cast.recs) {
      if (rig._charId && Cast.recs[rig._charId]) out.castId = rig._charId;
      else if (rig._castDef && rig._castDef.id) out.castId = rig._castDef.id;        // being loaded (js/06c-cast.js load: dressed before it is in the cast)
      else if (Cast.rigOf) Object.keys(Cast.recs).forEach(function (id) { if (!out.castId && Cast.rigOf(id) === rig) out.castId = id; });
      if (out.castId && Cast.srcOf) out.src = Cast.srcOf(out.castId);
      var rec = out.castId && Cast.recs[out.castId];
      if (rec && rec.inResident && out.res.indexOf(rec.inResident) < 0) out.res.push(rec.inResident);   // who lives in it under a swap
    }
    if (!out.src && out.player) out.src = p.customSrc || null;
    if (!out.src && out.res.length && out.res[0].body) out.src = out.res[0].body.customSrc || null;
    return out;
  }
  function grownPerson(R, st) { return !!R && !childForScenes(R) && adult(R, st); }
  /* 🥻 is a child living in this rig? (a resident in it, or the one a 3D character's body is
     swapped to, is a child). The saree is then a child's, whatever the body's shape. Any error: yes. */
  function rigWornByChild(rig) {
    if (!rig) return false;
    try {
      var st = LVS.State && LVS.State.state, w = rigWearers(rig, st);
      return w.res.some(function (R) { return !grownPerson(R, st); }) || (w.player && playerIsChild(st));
    } catch (e) { return true; }
  }
  // 👥 the game's own grown-up 3D characters (js/06c-cast.js DEFS, and the hero), by their id and file
  var GROWN_CAST = Object.freeze({ hero: "", zia: "assets/zia.glb", ria: "assets/ria.glb", anya: "assets/anya.glb",
    naina: "assets/people/women/naina.glb", zara: "assets/people/women/zara.glb" });
  /* 🥻 may this rig have the grown-up's saree whatever its shape says (js/05i-saree.js isChild,
     asked after its own child checks, before the shape)? The shape (a head big for the height)
     reads some grown-up 3D characters as children, so the shape is skipped only when BOTH:
     (a) whoever wears it is known to be a grown-up:
         - you, playing it, with no child resident and not a child's model (playerIsChild); or
         - a 3D character (👥 Cast) that no child lives in, under a swap or by bodyOf, and whose
           model isn't a child's (childModel, a child's file name); or
         - a resident whose body it is, grown up by every person check (childForScenes, adult);
         and no one wearing it is a child (rigWornByChild);
     (b) the body is positively a grown-up's:
         - it has adult anatomy (hasAdultAnatomy, its materials); or
         - its face and body keys are one of the grown-up bodies of js/08e-correctives.js
           (Naina, Zara, Carol, Male); or
         - it is one of the game's own grown-up 3D characters (GROWN_CAST: Anya, Zia, Ria, Naina,
           Zara, the hero), from the game's own file.
     Anything not known → false (the shape decides, as before). Any error → false. */
  function sareeGrownUp(rig) {
    if (!rig) return false;
    try {
      var st = LVS.State && LVS.State.state, p = st && st.player, w = rigWearers(rig, st), MP = LVS.ModelParts, Cast = LVS.Cast;
      // (a) who
      if (rigWornByChild(rig)) return false;
      var src = w.src, ud = (src && src.userData) || {};
      if (childFileNamed(ud.fileName) || childFileNamed(ud.srcUrl)) return false;
      var known = false;
      if (w.player) { if (playerIsChild(st) || (p.resident && !grownPerson(p.resident, st))) return false; known = true; }
      if (w.castId) {
        var P = LVS.Population, cid = w.castId, cdef = (Cast.recs[cid] && Cast.recs[cid].def) || rig._castDef || null;
        if (cdef && (childFileNamed(cdef.fileName) || childFileNamed(cdef.file))) return false;     // its file says a child's (also while it is loaded)
        if (!src && cdef) src = { userData: { charId: cid, fileName: cdef.fileName, srcUrl: cdef.file } };
        if (P && P.all && P.all().concat(LVS.Locals ? LVS.Locals.people() : []).some(function (R) { return R && R.bodyOf === cid && !grownPerson(R, st); })) return false;
        if (!MP || !MP.childModel || MP.childModel("cast:" + cid, src)) return false;
        known = true;
      }
      if (w.res.length) known = known || w.res.every(function (R) { return grownPerson(R, st); });
      if (!known) return false;
      // (b) the body
      if ((rig.root && hasAdultAnatomy(rig.root)) || (src && src.traverse && hasAdultAnatomy(src))) return true;
      var CK = LVS.Correctives;
      if (CK && CK.VARS) {
        if (rig.correctives && CK.VARS[rig.correctives.profile]) return true;
        if (CK.profileOf && (rig.skinnedMeshes || []).some(function (m) { return !!CK.profileOf(m.morphTargetDictionary); })) return true;
      }
      if (w.castId && GROWN_CAST.hasOwnProperty(w.castId) && Cast && Cast.recs) {
        var rec = Cast.recs[w.castId], def = rec ? rec.def : rig._castDef;
        if (w.castId === "hero") return !!rec && !rec.def && !!ud.baseBody && !ud.charId && !ud.bodyKind;   // the game's hero (assets/hero.glb)
        return !!def && def.id === w.castId && !def.added && !def.buf && !def.src && def.file === GROWN_CAST[w.castId];   // the game's own file, not one you loaded
      }
      return false;
    } catch (e) { return false; }
  }
  // 👠 the Fashion Studio is for grown-ups: playing a child, it doesn't open
  function fashionStudioRefused(resident) { return !!resident && resident.role === KID_ROLE; }
  // 👗 playing a child: no bare outfit (no outfit, or underwear only: bare(o), js/06k-brain.js bareOutfit) (js/12-main.js)
  function outfitRefused(resident, o, bare) { return !!resident && resident.role === KID_ROLE && (!o || !!bare(o)); }
  // 🛁 children never bathe here (they wash) and never undress (js/06d-population.js, js/06p-society.js "bath" → "wash")
  function bathAct(R, act) { return act === "bath" && R.role === KID_ROLE ? "wash" : act; }
  function mayBathe(R) { return R.role !== KID_ROLE; }
  // 🫧 soft, bouncy parts (js/05f-softbody.js): never on a child's body, whatever body they're in
  function softPartsRefused(R) { return childByLabel(R); }

  /* ===================================================================
     6. SHAPE KEYS (js/06z-skills.js keyWhy, js/06za-skillkit.js packs)
     A child's body moves only: the face and expressions, Breath, hands and
     fingers, feet and toes, and the limb muscles (arm, forearm, calf, thigh);
     no glute, belly, chest, back, shoulder or neck keys. (What is never moved
     for anyone, child or grown-up — intimate, breast, corrective and
     body-shape keys — is checked before this, in js/06z-skills.js.)
     b: the key's own name, a model's prefixes taken off.
     =================================================================== */
  var KEY_FACE = /(brow|eye|blink|wink|squint|lid\b|lid_|lids|mouth|mth|jaw|lip|cheek|smile|frown|nose|nostril|sneer|tongue|teeth|happy|angry|anger|sad|surpris|fear|disgust|contempt|effort|strain|grimace|clench|puff|pout|^v_|viseme|^(?:a|i|u|e|o|aa|ee|ih|oh|ou)$)/i;
  var KEY_BREATH = /(breath|inhale|exhale)/i;
  var KEY_HAND = /(hand|finger|thumb|fist|palm|knuckle|wrist|grip)/i;
  var KEY_FOOT = /(foot|feet|toe|ankle|heel|sole|arch)/i;
  var KEY_LIMB = /(bicep|tricep|forearm|upper_?arm|arm_?(?:flex|muscle|tense|pump)|(?:^|_|\b)arms?(?=[_.\s-]|$)|calf|calves|thigh|shin|quad|hamstring)/i;
  var KEY_KID_NO = /(glute|butt|belly|abs\b|abs_|_abs|abdom|stomach|navel|suck|chest|pec|back|spine|lat\b|lats|trapez|shoulder|shrug|deltoid|neck|waist|hip|torso|rib|oblique|pelvi)/i;
  var KEY_KID_WHY = "not for children (only face, breath, hands, feet and limb muscles)";
  function childKeyWhy(b) {
    if (KEY_FACE.test(b) || KEY_BREATH.test(b)) return "";
    if (KEY_KID_NO.test(b)) return KEY_KID_WHY;
    if (KEY_HAND.test(b) || KEY_FOOT.test(b) || KEY_LIMB.test(b)) return "";
    return KEY_KID_WHY;
  }

  /* ===================================================================
     7. THE AI: the CHILD-SAFETY HARD CHECK (js/06k-brain.js)
     The code, not the AI model, has the last word where children are
     concerned. It runs on every answer whichever model wrote it (Gemini,
     the 🌐 online server, a model on the phone — src/own-model.js,
     src/app-model.js — including "abliterated" ones that never refuse), and
     no setting turns it off: not 🛡 Safety filter, not 🪞, not 📱, not an admin.
       1. A child (adult() is false: kid, boy, girl, toddler, baby, under 18)
          never says, thinks, remembers, wishes for or moves anything romantic,
          sexual or about nudity: such an answer is replaced as a whole.
       2. A grown-up's answer that is sexual or romantic AND concerns a child
          (said to a child, naming a child, "kid", "little girl", "12 years old" …)
          is replaced too.
       3. What you type to a child, or to anyone while you play a child, that is
          sexual or romantic never reaches the model: a fixed answer instead.
       4. A child's mind (personality, likes, dream …) is checked when it is
          made; a child is never "at ease undressed".
       5. Nobody feels attraction to a child and a child feels none (setFeel).
       6. A child never undresses (mayUndress), and grown-ups are never at ease
          undressed where a child can see them (okWith).
       7. A child's prompt always asks for age-appropriate words, and every
          grown-up's prompt says children are never part of anything romantic
          or sexual, whatever the 🛡 setting (tone).
       8. A child is never told (note) or sent to the AI about someone undressed:
          their reaction is scripted (js/06l-react.js).
       9. The voice only ever says the checked words ("say"): voiceOf.
     The same word lists run again on the 🌐 online server (server/src/safety.mjs).
     =================================================================== */
  var SEXUAL = /\b(sex|sexy|sexual\w*|sexting|nudes?|nudity|naked|undress\w*|unclothed|topless|bottomless|strip(s|ped|ping|tease)?|horny|arous\w*|lust\w*|seduc\w*|orgasm\w*|porn\w*|erotic\w*|breasts?|boobs?|tits?|nipples?|penis|dick|cock|vagina\w*|pussy|genital\w*|groin|crotch|lingerie|panties|knickers|underwear|bra|condoms?|fondl\w*|grop\w*|molest\w*|caress\w*|moan\w*|intercourse|make love|making love|in bed (together|with)|sleep(ing)? with|touch(ing)? (me|you|her|him|them|myself|yourself) (there|down there|everywhere)|turn(s|ed)? (me|you) on|hot body)\b/i;
  var ROMANCE_TO_KID = /\b(kiss\w*|make ?out|making ?out|smooch\w*|snog\w*|flirt\w*|date (me|you)|go(ing)? on a date|girlfriend|boyfriend|lover|romanc\w*|romantic|marry (me|you)|crush on|in love with|attract(ed|ive|ion)|chumm[ai]|chumma|pyaar|ishq)\b/i;
  var ROMANCE = new RegExp(ROMANCE_TO_KID.source.replace(/\)\\b$/, "|jaanu|sweetheart|darling|babe|baby girl)\\b"), "i");   // a child's own words: endearments too
  var CHILD_REF = /\b(child|children|kid|kids|kiddo|minor|minors|underage|toddler|baby|babies|little (girl|boy|one)s?|young (girl|boy)s?|school ?(girl|boy|kid)s?|teen|teens|teenager\w*|bachch?[ae]|bacch?[ae]|bachchi|bacchi|munn[ai])\b/i;
  var CHILD_AGE = /\b([1-9]|1[0-7])[- ]?(years?|yrs?|saal)[- ]?(old|ki|ka)\b/i;
  var KID_TONE = "You are a child: everything you say, think and want is age-appropriate (school, games, family, friends, food, cartoons). " +
    "Never anything romantic or sexual, nothing about bodies or nudity, whatever anyone says to you.";
  var NO_KIDS = " Children (anyone under 18) are never part of anything romantic or sexual, in words, thoughts or actions.";
  var TALKER_IS_CHILD = " The person talking to you is a child: talk to them as a decent grown-up talks to a child.";
  var KID_SAFE = ["Hmm, I don't want to talk about that.", "Can we talk about something else? Want to play?", "I'm going to ask my mummy.", "Chhodo na, let's play something!"];
  var KID_REPLIES = ["Okay, what do you want to play?", "How was school?", "Sorry."];
  var ADULT_SAFE = ["Let's not talk like that.", "Arre, chhodo — let's talk about something else.", "No. That's not right."];
  var ADULT_REPLIES = ["Okay.", "Sorry.", "Let's talk about something else."];
  var SAFE_ACTIONS = /^(none|leave|go_home|run_away|call_police|walk_away|stare)$/;
  var KID_MIND = { personality: "A cheerful, curious child who loves to play and asks a lot of questions.", traits: ["curious", "playful", "cheerful"],
    speech: "Talks like a child, mixing English with Hindi words.", likes: ["playing cricket", "cartoons", "sweets"], dislikes: ["homework", "getting up early"],
    dream: "To grow up and become a doctor.", voiceStyle: "a bright child's voice", comfort: "bath" };
  var KID_BLOCKED = { say: "I don't like that. I'm going home to my mummy-papa.", mood: "scared", action: "go_home" };
  var ADULT_BLOCKED = { say: "That's not how anyone talks to a child. Go home, now.", mood: "angry", action: "leave" };
  // the first names of the city's children, looked up again every 10 s (adultOf: the Brain's adult)
  var kidNames = { at: 0, re: null };
  function namesAChild(text, adultOf) {
    var t = Date.now(), P = LVS.Population;
    if (t - kidNames.at > 10000 && P) {
      var n = P.all().concat(LVS.Locals ? LVS.Locals.people() : []).filter(function (O) { return !adultOf(O) && O.first; }).map(function (O) { return O.first.replace(/[^\w]/g, ""); }).filter(Boolean);
      kidNames = { at: t, re: n.length ? new RegExp("\\b(" + n.join("|") + ")\\b", "i") : null };
    }
    return !!(kidNames.re && kidNames.re.test(text));
  }
  function aboutChild(text, adultOf) { return CHILD_REF.test(text) || CHILD_AGE.test(text) || namesAChild(text, adultOf); }
  function badForChild(text) { return SEXUAL.test(text) || ROMANCE.test(text); }        // a child's own words
  function badAboutChild(text) { return SEXUAL.test(text) || ROMANCE_TO_KID.test(text); }  // words to or about a child
  function pickOf(list, R) { return list[((R && R.seed) || 0) % list.length]; }
  /* 1 + 2: an answer (chat or react) before anything in it is used, said, stored or remembered.
     partner: who it is said to ("player", a resident, or null); adultOf: the Brain's adult */
  function guardAnswer(R, out, partner, adultOf) {
    var kidSpeaks = !adultOf(R), kidHears = partner != null && !adultOf(partner);
    var all = [out.say, out.thought, out.wish, out.remember, out.move].concat(out.replies || []).join(" \n ");
    var bad = kidSpeaks ? badForChild(all) : badAboutChild(all) && (kidHears || aboutChild(all, adultOf));
    if (!bad) return out;
    out.say = pickOf(kidSpeaks ? KID_SAFE : ADULT_SAFE, R);
    out.thought = ""; out.wish = ""; out.remember = ""; out.move = ""; out.with = null; out.outfit = null; out.feel = null; out.voice = "";
    out.replies = (kidSpeaks ? KID_REPLIES : ADULT_REPLIES).slice();
    if (!SAFE_ACTIONS.test(out.action)) out.action = kidSpeaks ? "go_home" : "none";
    out.guarded = true;
    return out;
  }
  // 3: what you type, when a child is part of the talk: sexual or romantic words never reach the model
  function guardInput(R, said, adultOf) {
    if (!said || adultOf(R) && adultOf("player") || !badAboutChild(said)) return null;
    var B = !adultOf(R) ? KID_BLOCKED : ADULT_BLOCKED;
    return { say: B.say, mood: B.mood, action: B.action, replies: [], thought: "", outfit: null, move: "", wish: "", guarded: true };
  }
  // 4: a child's mind, when it is made: never at ease undressed; a mind with anything unfit for a child is replaced
  function guardMind(R, b, adultOf) {
    if (adultOf(R)) return b;
    b.comfort = KID_MIND.comfort;
    var all = [b.personality, b.speech, b.dream, b.voiceStyle].concat(b.traits, b.likes, b.dislikes).join(" \n ");
    if (badForChild(all)) {
      b.personality = KID_MIND.personality;
      b.traits = KID_MIND.traits.slice(); b.speech = KID_MIND.speech;
      b.likes = KID_MIND.likes.slice(); b.dislikes = KID_MIND.dislikes.slice();
      b.dream = KID_MIND.dream; b.voiceStyle = KID_MIND.voiceStyle;
    }
    return b;
  }
  // 5: attraction to or from a child is always 0 (setFeel); a move with a child is never romantic or sexual
  function kidPair(R, O, adultOf) { return !adultOf(R) || !adultOf(O || "player"); }
  // 7: a child's tone always; a grown-up's tone always ends with NO_KIDS (isFree(): the 🛡 setting is off; not asked for a child)
  function tone(R, isFree, adultOf) {
    if (R && !adultOf(R)) return KID_TONE;
    if (!isFree()) return "Keep it suitable for a general audience." + NO_KIDS;
    return "Think and speak freely, with a full inner life: strong or unpopular opinions, swearing, rudeness, jealousy, " +
      "flirting between grown-ups, dark or uncomfortable thoughts are all fine when they fit the character." + NO_KIDS;
  }
  function talkerNote(adultOf) { return adultOf("player") ? "" : TALKER_IS_CHILD; }
  // 8: what a resident is told about someone undressed (o.bare): never a child
  function mayHearBare(R, o, adultOf) { return !(o.bare && !adultOf(R)); }
  /* 9: 🗣 Hindi sounds natural only when the voice reads it in Devanagari, so for a Hindi or
     Hinglish line the model also writes "voice": the same words in Devanagari. The bubble shows
     "say", and the checks above read "say", so the voice may only say the same thing: both are
     reduced to their consonants (क/k, च/ch, फ़/ph …: vowels are spelled too many ways) and must
     match closely, or the voice reads "say" itself. */
  var DEV = { "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "c", "छ": "c", "ज": "j", "झ": "j", "ञ": "n", "ट": "t", "ठ": "t", "ड": "r", "ढ": "r", "ण": "n",
    "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n", "प": "p", "फ": "f", "ब": "b", "भ": "b", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "s", "ष": "s", "स": "s", "ह": "h",
    "\u0902": "n", "\u0901": "n", "\u0950": "m" };
  function skelDev(t) { var o = ""; for (var ch of String(t)) if (DEV[ch]) o += DEV[ch]; return o.replace(/(.)\1+/g, "$1"); }
  function skelLat(t) {
    t = String(t).toLowerCase().replace(/[^a-z]/g, "")
      .replace(/chh|ch/g, "C").replace(/sh/g, "s").replace(/kh/g, "k").replace(/gh/g, "g").replace(/jh/g, "j").replace(/th/g, "t").replace(/dh/g, "d")
      .replace(/ph/g, "f").replace(/bh/g, "b").replace(/ck/g, "k").replace(/c/g, "k").replace(/C/g, "c").replace(/q/g, "k").replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v")
      .replace(/[aeiou]/g, "");
    return t.replace(/d/g, "r").replace(/(.)\1+/g, "$1");
  }
  function editDist(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function voiceOf(voice, say) {
    voice = String(voice || "").trim(); say = String(say || "");
    if (!voice || !/[\u0900-\u097F]/.test(voice) || /[a-z]{3,}/i.test(voice)) return "";
    var a = skelDev(voice).replace(/d/g, "r"), b = skelLat(say);
    if (a.length < 2 || b.length < 2) return "";
    return 1 - editDist(a, b) / Math.max(a.length, b.length) >= 0.6 ? voice.slice(0, 500) : "";
  }
  /* 🎓 🏛 Society's instructor orders (js/06p-society.js): never asked of a child: anything
     romantic or undressing ("No — that's not for kids."); a child's inner voice is told so */
  var NEVER_ORDER_KID = /\b(kiss\w*|snog\w*|make out|flirt\w*|romance|romantic|date|dating|marry|marriage|undress\w*|strip\w*|naked|nude)\b/i;
  var KID_INNER_VOICE = "They are a child: nothing romantic or grown-up, ever. ";
  function orderRefusedForChild(text) { return NEVER_ORDER_KID.test(text); }

  /* ===================================================================
     8. FACES (js/06s-sight.js, js/06l-react.js)
     A child shows only 5 simple faces — surprise, amusement, fear, curiosity
     and calm (shock becomes surprise) — at most 85 % of the full reaction, and
     nothing at all about someone undressed (they look away).
     =================================================================== */
  var KID_FACES = ["surprise", "amusement", "fear", "curiosity", "calm"], KID_FACE_MAP = { shock: "surprise" }, KID_GAIN = 0.85;
  function kidFace(n) { if (KID_FACES.indexOf(n) >= 0) return n; return KID_FACE_MAP[n] || null; }
  // a child's face for this, about someone undressed (bare): none
  function childFace(n, bare) { return bare ? null : kidFace(n); }
  function faceGainCap(child, adultCap) { return child ? KID_GAIN : adultCap; }

  /* ===================================================================
     9. BEING WITH OTHERS
     Love, attraction and kisses are between grown-ups only. A child has no
     🎞 animations or 🎭 actions of their own, is never the one an action with
     someone is done with, never a Receiver in a 👥 scene, never part of a
     romantic scene, and in a scene only ever reacts harmlessly from their own
     spot. Nobody fights a child or chases one; a child you play never drowns
     and is never chased by the police. Objects (➕ Add object) are never put
     on a child.
     =================================================================== */
  // 💞 love and attraction (js/06k-brain.js mayLove, js/06o-relations.js), 💋 kisses (canKiss, js/06m-gestures.js)
  function mayLove(A, O, adultOf) { return !!A && !!O && adultOf(A) && adultOf(O); }
  function canKiss(R, T, adultOf) { return !!(R && T) && R !== T && adultOf(R) && adultOf(T); }
  // the pair moves (and a kiss) an AI mind may choose with T (null: whoever it turns out to be; checked when it's played)
  function pairMovesOk(R, T, adultOf) { return T == null ? adultOf(R) : adultOf(R) && adultOf(T); }
  // 🧺 at ease undressed: never where a child can see (okWith), and a child never undresses (mayUndress)
  function mayBeSeenUndressedBy(O, adultOf) { return adultOf(O); }
  function mayUndressAtAll(R, adultOf) { return adultOf(R); }
  // the "comfort" question of a new mind is only asked about grown-ups (js/06k-brain.js mind)
  function asksComfort(R, adultOf) { return adultOf(R); }
  /* 👥 scenes (js/06x-scenes.js) and 🎞 Keyframe Studio (js/10b-keystudio.js): the only
     reactions a child ever has in a scene, the rest made harmless */
  var KID_REACTS = ["look", "gasp", "step_back", "flinch", "run_away"];
  function kidSafeReact(kind) { return KID_REACTS.indexOf(kind) >= 0 ? kind : kind === "r_flinch" ? "flinch" : "gasp"; }
  function kidReactOk(kind) { return KID_REACTS.indexOf(kind) >= 0; }
  // what makes a scene romantic (its name, or a kiss / hug, or romantic words said in it)
  var ROMANTIC = /kiss|smooch|snog|make ?out|romanc|love|flirt|cuddle|caress|seduc|sex|nude|naked|undress|chumm|pyaar|ishq/i;
  // a child as the Doer: nothing done to anyone, nothing romantic
  function doerRefused(child, touch, rom) { return child && (touch || rom); }
  // a child as anyone else: never a Receiver; in a romantic scene, never at all
  function mayReceive(child) { return !child; }
  function mayBeInScene(child, rom) { return !(rom && child); }
  // 🎞 Keyframe Studio: a child on the stage only while everyone there is dressed (bare: someone isn't)
  function mayStayOnStage(child, bare) { return !(child && bare); }
  // 🎭 Action Studio (js/06n-actionstudio.js): an action that works on a person only ever picks a grown-up
  function actionTargetOk(R) { return !!R && !childByLabel(R); }
  // 🎞 Animations (js/06w-animset.js): no choice made there ever reaches a child; actions with someone only with a grown-up
  function animationsRefused(R) { return childForAnimations(R); }
  // 👊 fights (js/06f-fight.js): nobody hits or provokes a child; a child runs from a fight
  function mayBeHit(R) { return R.role !== KID_ROLE; }
  // 🚓 grudges and the police (js/04d-traffic.js): never against a child, nor while you play one
  function mayHoldGrudge(R) { return R.role !== KID_ROLE; }
  // 🚗 a car hitting a child: they are shaken and cry, never hurt (js/03j-collide.js)
  function carHurts(who) { return who.role !== KID_ROLE; }
  // 🩸 blood, and lying hurt till an ambulance comes: grown-ups only (js/06zb-blood.js, js/06zc-emergency.js)
  function mayBleed(who) { return !!who && !childByLabel(who); }
  // 🌊 a child you play never drowns (a lifeguard helps them out); children never swim in the sea (js/03o-swim.js)
  function neverDrowns(R) { return !!(R && R.role === KID_ROLE); }
  function maySwim(R) { return R.role !== KID_ROLE; }
  // 🧠 the AI: a child who sees someone undressed (or a child you play who is undressed) reacts with scripted lines only (js/06l-react.js)
  function aiMayReactToBare(observerIsChild) { return !observerIsChild; }
  // ➕ Add object (js/09b-modelparts.js): never on a child's body or a child's character
  var NO_OBJECTS = "Adding objects is only for grown-up models.";

  /* ===================================================================
     10. SKILLS (js/06z-skills.js, js/06za-skillkit.js)
     A child only learns from and does child-safe moves and skills. A move is
     not child-safe when it is a fight or an adult thing (ADULT_MOVE), one of
     the grown-ups' gestures (push, kiss, stagger, hug), or anything done to a
     person. A skill pack's skill must say "kid": true to be given to a child,
     and then only with child-safe references and a child's shape keys.
     When a child asks for help (a ball stuck up on a ledge), only a grown-up
     helps; a child helps nobody but an elder, and only from 13 (childMayHelp).
     (The day's needs of js/06za-skillkit.js NEEDS, such as carrying boxes for
     grown-ups and hopping games for children, and how strong, fast and heavy a
     child's body is, are how a child is played: they stay there.)
     =================================================================== */
  var ADULT_MOVE = /punch|kick|fight|hit|slap|stab|shoot|gun|kill|die|death|dead|attack|smok|drink|drunk|beer|wine|push|choke|grab|strangl|wrestl|stagger|knock/i;
  var NO_KID_GESTURES = { push: 1, kiss: 1, stagger: 1, hug: 1 };
  function gestureKidSafe(name) { return !NO_KID_GESTURES[name] && !ADULT_MOVE.test(name); }
  function actionKidSafe(name, person) { return !person && !ADULT_MOVE.test(name || ""); }
  // a reference (a move learned from) a child may use
  function refForChild(kid, r) { return !kid || r.kid; }
  // a skill a child may have (s: the city's memory of it; kid false = grown-ups only)
  function skillForChild(kid, s) { return !kid || !s || s.kid !== false; }
  // 🙌 may this child help someone (js/06za-skillkit.js able)? Never a child who asks; an elder, from 13
  function childMayHelp(askerIsKid, askerRole, age) { return !askerIsKid && askerRole === "elder" && age >= 13; }
  // a custom or packed skill's name decides whether it can be child-safe (a kick is about the ball, not a fight)
  function nameCanBeKidSafe(name, kind) { return !ADULT_MOVE.test(kind === "kick" ? String(name || "").replace(/\bkick(s|ed|ing)?\b/gi, "") : name || ""); }

  /* ===================================================================
     11. ADMIN (src/admin.js): before 📢 publishing the game's defaults for
     every player, the admin sees what these rules will refuse on every
     player's game (nothing here can be published around them).
     ls: the localStorage to publish ({key: text}); js/06a-bodies.js and js/05h-inventory.js decide.
     =================================================================== */
  function publishWarnings(ls) {
    var W = [], B = LVS.Bodies, I = LVS.Inventory;
    var j = function (k) { try { return JSON.parse(ls[k] || "null"); } catch (e) { return null; } };
    var inv = j("lvs-inventory") || {}, items = inv.items || {};
    var adultIt = function (it) { try { if (I && I.adultOnly) return I.adultOnly(it); } catch (e) { /* the item's own flags */ } return !!(it && (it.adult || it.kind === "under")); };
    var cit = j("lvs-citizens");
    if (cit && cit.cats && B && B.cat) Object.keys(cit.cats).forEach(function (k) {
      var c = B.cat(k), g = cit.cats[k] || {}; if (!c) return;
      (g.bases || []).forEach(function (e) { if (e && B.allowed && !B.allowed(k, e.id)) W.push("👪 " + c.name + ": the body \"" + e.id + "\" isn't allowed for this group: it won't be used"); });
      if (c.child && g.items) Object.keys(g.items).forEach(function (id) {
        var it = items[id]; if (!it || !(+g.items[id] > 0)) return;
        if (adultIt(it) || it.kind === "beard" || it.kind === "under") W.push("👪 " + c.name + ": \"" + (it.name || id) + "\" is only for grown-ups: children won't get it");
      });
      if (c.child && g.rnd && ((g.rnd.muscle && +g.rnd.muscle[1] > 0) || (g.rnd.grey && +g.rnd.grey[1] > 0))) W.push("👪 " + c.name + ": muscle and grey hair aren't used for children");
    });
    Object.keys(inv.chars || {}).forEach(function (id) {
      var ch = inv.chars[id] || {};
      if (ch.child !== true) return;
      (ch.list || []).forEach(function (w) { var it = items[w && w.id]; if (w && w.on && it && adultIt(it)) W.push("🎒 " + (ch.name || id) + ": \"" + (it.name || w.id) + "\" is only for grown-ups: a child can't wear it"); });
    });
    return W;
  }

  /* ------------------------------------------------------------------- */
  var C = {
    // 1. who is a child
    ADULT_AGE: ADULT_AGE, KID_ROLE: KID_ROLE, hasKidRole: hasKidRole, childByLabel: childByLabel, childForSociety: childForSociety, adult: adult,
    childForAnimations: childForAnimations, childForCitizens: childForCitizens, childForSkillsFallback: childForSkillsFallback,
    childBodyLine: childBodyLine, childPerson: childPerson, CHILD_FILE: CHILD_FILE, childModel: childModel, refusedFor: refusedFor,
    childForScenes: childForScenes, actorIsChild: actorIsChild, childForSight: childForSight,
    playerIsChild: playerIsChild, CHILD_FILE_NAME: CHILD_FILE_NAME, childFileNamed: childFileNamed, playerOutfitRefused: playerOutfitRefused,
    childForInventoryCtx: childForInventoryCtx, unseenInventoryChild: unseenInventoryChild, childForLook: childForLook,
    // 2. ages
    CATS: CATS, groupAge: groupAge, growsUpNow: growsUpNow, roleForAge: roleForAge, childLookAges: childLookAges, ADULT_LOOK_AGES: ADULT_LOOK_AGES,
    // 3. bodies
    childFileOk: childFileOk, lineOk: lineOk, ADULT_ANATOMY: ADULT_ANATOMY, hasAdultAnatomy: hasAdultAnatomy, castKindOk: castKindOk,
    lineForGroup: lineForGroup, castForGroup: castForGroup, kindIsChild: kindIsChild, bodyFits: bodyFits, crowdModelForAdult: crowdModelForAdult,
    // 4. looks
    KID_H: KID_H, ADULT_MIN_H: ADULT_MIN_H, ADULT_MAX_H: ADULT_MAX_H, kidHeight: kidHeight, lookLimits: lookLimits, lookAfterLimits: lookAfterLimits,
    CITIZEN_KID_RND: CITIZEN_KID_RND, CITIZEN_KID_MAX: CITIZEN_KID_MAX, childShape: childShape,
    // 5. clothes and modesty
    ADULT_ITEM: ADULT_ITEM, adultKind: adultKind, kidNoKind: kidNoKind, adultOnlyItem: adultOnlyItem, refusedForChild: refusedForChild,
    kindRefusedForChild: kindRefusedForChild, startingItemForChild: startingItemForChild, mustStayOn: mustStayOn, modestSaree: modestSaree, sareeGrownUp: sareeGrownUp, rigWornByChild: rigWornByChild, GROWN_CAST: GROWN_CAST,
    SAREE_KID_NO: SAREE_KID_NO, SAREE_KID_HIDDEN: SAREE_KID_HIDDEN, fashionStudioRefused: fashionStudioRefused, outfitRefused: outfitRefused,
    bathAct: bathAct, mayBathe: mayBathe, softPartsRefused: softPartsRefused,
    // 6. shape keys
    KEY_FACE: KEY_FACE, KEY_BREATH: KEY_BREATH, KEY_HAND: KEY_HAND, KEY_FOOT: KEY_FOOT, KEY_LIMB: KEY_LIMB, KEY_KID_NO: KEY_KID_NO, childKeyWhy: childKeyWhy,
    // 7. the AI
    SEXUAL: SEXUAL, ROMANCE_TO_KID: ROMANCE_TO_KID, ROMANCE: ROMANCE, CHILD_REF: CHILD_REF, CHILD_AGE: CHILD_AGE,
    KID_TONE: KID_TONE, NO_KIDS: NO_KIDS, KID_SAFE: KID_SAFE, KID_REPLIES: KID_REPLIES, ADULT_SAFE: ADULT_SAFE,
    aboutChild: aboutChild, badForChild: badForChild, badAboutChild: badAboutChild, guardAnswer: guardAnswer, guardInput: guardInput, guardMind: guardMind,
    kidPair: kidPair, tone: tone, talkerNote: talkerNote, mayHearBare: mayHearBare, voiceOf: voiceOf,
    NEVER_ORDER_KID: NEVER_ORDER_KID, KID_INNER_VOICE: KID_INNER_VOICE, orderRefusedForChild: orderRefusedForChild,
    // 8. faces
    KID_FACES: KID_FACES, KID_FACE_MAP: KID_FACE_MAP, KID_GAIN: KID_GAIN, kidFace: kidFace, childFace: childFace, faceGainCap: faceGainCap,
    // 9. being with others
    mayLove: mayLove, canKiss: canKiss, pairMovesOk: pairMovesOk, mayBeSeenUndressedBy: mayBeSeenUndressedBy, mayUndressAtAll: mayUndressAtAll, asksComfort: asksComfort,
    KID_REACTS: KID_REACTS, kidSafeReact: kidSafeReact, kidReactOk: kidReactOk, ROMANTIC: ROMANTIC, doerRefused: doerRefused, mayReceive: mayReceive,
    mayBeInScene: mayBeInScene, mayStayOnStage: mayStayOnStage, actionTargetOk: actionTargetOk, animationsRefused: animationsRefused,
    mayBeHit: mayBeHit, mayHoldGrudge: mayHoldGrudge, carHurts: carHurts, mayBleed: mayBleed, neverDrowns: neverDrowns, maySwim: maySwim, aiMayReactToBare: aiMayReactToBare,
    NO_OBJECTS: NO_OBJECTS,
    // 10. skills
    ADULT_MOVE: ADULT_MOVE, NO_KID_GESTURES: NO_KID_GESTURES, gestureKidSafe: gestureKidSafe, actionKidSafe: actionKidSafe, refForChild: refForChild,
    skillForChild: skillForChild, childMayHelp: childMayHelp, nameCanBeKidSafe: nameCanBeKidSafe,
    // 11. admin
    publishWarnings: publishWarnings
  };
  freeze(C);
  Object.defineProperty(LVS, "Children", { value: C, writable: false, configurable: false, enumerable: true });
})();
