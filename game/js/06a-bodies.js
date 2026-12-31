/* MODULE 6a: BASE BODIES — which 3D body each resident wears, by sex and age.

   ✏️ TO CHANGE A BASE MODEL, CHANGE ONLY ITS LINE HERE. Put the new .glb in
   assets/people/ (grown-ups anywhere there; children's in assets/people/kids/)
   and point "file" at it. Nothing else in the game needs to change: residents
   (js/06d-population.js) pick their body from this list, the clothes are fitted
   to whatever body it is (js/05b-wardrobe.js), and the rest of the game only
   cares whether someone is a man, a woman, a boy or a girl.

   Each line:
     id      the body's own name in the code (letters only, never changed)
     name    its name for people
     sex     "f" or "m"
     from/to the ages (inclusive) that wear it
     file    the model, under assets/people/
     parts   pieces loaded with it (the hair, the Male's beard), optional
     h       its standing height in metres (each person is a little taller or shorter)
     own     true for a body with its own full rig, face keys and clips (Naina,
             Zara, Carol, the Male): its face is driven by js/06t-women.js
     child   true for a child's body
     share   the part of the people of that sex and age who wear it, 0-1 (1 = all)

   Two lines may use the same file (Beta, Alpha and Gramps are the default
   man): it's loaded only once. A line with a share under 1 comes first: the
   rest of its ages go on to the next line that fits (the Male, then Beta or
   Alpha).
   Everyone no line covers wears the default body of their kind (DEFAULTS).

   🛡 CHILDREN (a hard rule, checked in code): a child's body must come with
   its clothes painted on, like the base boy and girl. A line with child: true
   is only ever given to children, and adults' lines never are. A child's line
   is used only if its file is the base boy or girl or a file in
   assets/people/kids/, and a model that turns out to have adult anatomy
   (materials named Genital, Groin, Nipple or Breast) is refused when it
   loads: those children keep the default body.

   👪 IN THE GAME (🎛 Studios → 👪 Citizens, js/06y-citizens.js): each group
   of people (CATS below: women and men 18-30, 31-45, 46-59, 60+; girls and
   boys under 10 and 10-17) can be given a list of bodies with a share each
   ("60% Naina, 40% Mira"), from the bodies here and the 3D characters
   loaded in 👥 Cast. Kept in localStorage "lvs-citizens" (cats.<group>.bases);
   with no list for a group, GROUPS below decides (some of the game's own 3D
   characters of 👥 Cast, and the lines here for the rest). The same 🛡
   rules hold: a children's group only ever takes a child's body of its own
   sex (the base boy or girl, Rey, Pala, a kids/ line), never a loaded
   model; a grown-ups' group never takes a child's body (allowed()). */
LVS.Bodies = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js (section 3: bodies)
  var DEFAULTS = {
    man:   { file: "base/man.glb",   h: 1.70 },
    woman: { file: "base/woman.glb", h: 1.56 },
    boy:   { file: "base/boy.glb",   h: 1.30 },
    girl:  { file: "base/girl.glb",  h: 1.24 }
  };
  var SLOTS = [
    // grown women: each with her own body and hair (assets/people/women); h with the hair she wears here
    { id: "zara",   name: "Zara",   sex: "f", from: 18, to: 30, file: "women/zara.glb",  parts: ["women/zara_hair_ponytail.glb"], h: 1.52, own: true, share: 1 },
    { id: "naina",  name: "Naina",  sex: "f", from: 31, to: 45, file: "women/naina.glb", parts: ["women/naina_hair_bun.glb"],     h: 1.64, own: true, share: 1 },
    { id: "carol",  name: "Carol",  sex: "f", from: 46, to: 55, file: "women/carol.glb", parts: ["women/carol_hair_bun.glb"],     h: 1.60, own: true, share: 1 },
    // grown men: some wear the Male (assets/people/men, his hair and beard); the rest copies of the default man for now
    { id: "male",   name: "Male",   sex: "m", from: 18, to: 45, file: "men/male.glb", parts: ["men/male_hair.glb", "men/male_beard.glb"], h: 1.60, own: true, share: 0.3 },
    { id: "beta",   name: "Beta",   sex: "m", from: 18, to: 30, file: "base/man.glb", h: 1.70, share: 1 },
    { id: "alpha",  name: "Alpha",  sex: "m", from: 31, to: 45, file: "base/man.glb", h: 1.70, share: 1 },
    { id: "gramps", name: "Gramps", sex: "m", from: 46, to: 55, file: "base/man.glb", h: 1.72, share: 1 },
    // children 10-17 (copies of the default boy and girl for now)
    { id: "rey",      name: "Rey",       sex: "m", from: 10, to: 17, file: "base/boy.glb",  h: 1.30, child: true, share: 1 },
    { id: "pala",     name: "Pala",      sex: "f", from: 10, to: 17, file: "base/girl.glb", h: 1.24, child: true, share: 1 }
  ];

  // 🛡 where a child's body may come from (see above): js/00c-children.js childFileOk
  function childFileOk(f) { return KIDS.childFileOk(f); }
  var refused = {};
  var usable = SLOTS.filter(function (s) {
    var ok = /^[a-z]+$/i.test(s.id) && !DEFAULTS[s.id] && (s.sex === "f" || s.sex === "m") && s.from <= s.to && !!s.file &&
      KIDS.lineOk(s);                                                       // 🛡 a child's line / a grown-up's line: js/00c-children.js
    if (!ok && window.console) console.warn("Bodies: line \"" + s.id + "\" isn't used (check its sex, ages and file; a child's body must be in assets/people/kids/)");
    return ok;
  });
  // 👪 bodies made from a 3D character loaded in 👥 Cast (js/06c-cast.js): "cast_<its id>_<kind>"
  var casts = {};
  // one of the game's own 3D characters of 👥 Cast (its line there), loaded or not
  function castDef(castId) { var L = LVS.Cast && LVS.Cast.defs ? LVS.Cast.defs() : []; return L.filter(function (d) { return d.id === castId; })[0] || null; }
  function castForm(castId, kind) {
    if (!/^[a-z0-9]+$/i.test(String(castId || "")) || !KIDS.castKindOk(kind)) return null;     // 🛡 never a child's (js/00c-children.js)
    var id = "cast_" + castId + "_" + kind;
    var rec = LVS.Cast && LVS.Cast.recs ? LVS.Cast.recs[castId] : null, c = casts[id];
    if (!c) c = casts[id] = { id: id, name: castId, sex: kind === "woman" ? "f" : "m", from: 18, to: 120, file: "cast:" + castId, cast: castId, h: 1.7, bare: true, share: 1 };
    if (rec) { c.name = rec.name; if (rec.def && rec.def.height) c.h = rec.def.height; if (rec.def) c.bare = !!rec.def.bare; }
    else { var d = castDef(castId); if (d) { c.name = d.name; if (d.height) c.h = d.height; c.bare = !!d.bare; } }    // (not loaded yet: as its line says)
    return c;
  }
  function byId(id) { return usable.filter(function (s) { return s.id === id; })[0] || casts[id] || null; }
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ---------------- 👪 the groups of people (🎛 Studios → 👪 Citizens) ---------------- */
  var CATS = KIDS.CATS;                   // 🛡 the groups (frozen; children's marked child: true): js/00c-children.js section 2
  function cat(id) { return CATS.filter(function (c) { return c.id === id; })[0] || null; }
  function catOf(kind, age) {
    if (!(age >= 0)) return null;
    var a = Math.floor(age);
    a = KIDS.groupAge(kind, a);             // 🛡 a grown-up is never in a children's group, nor a child in a grown-ups' one (js/00c-children.js)
    return CATS.filter(function (c) { return c.kind === kind && a >= c.from && a <= c.to; })[0] || null;
  }
  /* 🛡 may this body be given to this group? "default" (the lines above), a
     default body or a line of the same kind, or (grown-ups only) "cast:<id>" */
  function allowed(catId, id) {
    var c = cat(catId); if (!c || !id) return false;
    if (id === "default" || id === c.kind) return true;
    if (/^cast:/.test(id)) return KIDS.castForGroup(c) && !!castForm(id.slice(5), c.kind);   // 🛡 a cast body: grown-ups' groups only (js/00c-children.js)
    var s = usable.filter(function (x) { return x.id === id; })[0];
    if (!s) return false;
    return KIDS.lineForGroup(c, s);         // 🛡 same sex; a child's line only for children, for the ages it was made for (js/00c-children.js)
  }
  // the bodies a group may have (not the loaded 3D characters: js/06y-citizens.js adds those for grown-ups)
  function offered(catId) {
    var c = cat(catId); if (!c) return [];
    return ["default", c.kind].concat(usable.filter(function (s) { return allowed(catId, s.id); }).map(function (s) { return s.id; }));
  }
  /* 👪 the groups' bodies when the player has no list of their own for the group (🎛 Studios →
     👪 Citizens, ↺ Default): about half of these people wear one of the six grown-ups of 👥 Cast
     who come in their own clothes (js/06c-cast.js: Teal, Saree, Anarkali, Pagri, Kurta, Leather,
     brought in after the first seconds of play); "default" is the lines above, as before. Grown-ups' groups only.
     A player's own list for a group always wins. */
  var GROUPS = {
    w18: [["cast:wteal", 21], ["cast:wsaree", 11], ["cast:wanarkali", 18], ["default", 50]],
    w31: [["cast:wteal", 18], ["cast:wsaree", 11], ["cast:wanarkali", 21], ["default", 50]],
    m31: [["cast:mpagri", 30], ["cast:mleather", 20], ["default", 50]],
    m46: [["cast:mpagri", 25], ["cast:mkurta", 10], ["cast:mleather", 15], ["default", 50]],
    m60: [["cast:mkurta", 35], ["default", 65]]
  };
  // a group's list from GROUPS: [{id, share}], or null (the lines decide). Only the 3D characters the cast has
  function builtIn(catId) {
    var L = (GROUPS[catId] || []).filter(function (e) { return e[0] === "default" || (/^cast:/.test(e[0]) && !!castDef(e[0].slice(5)) && allowed(catId, e[0])); });   // 🛡 allowed: js/00c-children.js
    return L.some(function (e) { return e[0] !== "default"; }) ? L.map(function (e) { return { id: e[0], share: e[1] }; }) : null;
  }
  var over = {};
  function listOf(catId) { return over[catId] || builtIn(catId); }
  // the lists of js/06y-citizens.js: {<group>: [{id, share}]}; anything not allowed is dropped
  function setOverrides(o) {
    over = {};
    Object.keys(o || {}).forEach(function (k) {
      var L = (o[k] || []).filter(function (e) { return e && allowed(k, e.id) && +e.share > 0; }).map(function (e) { return { id: e.id, share: +e.share }; });
      if (L.length) over[k] = L;
    });
    return over;
  }
  (function () { try { var d = JSON.parse(localStorage.getItem("lvs-citizens") || "null"), o = {}; if (d && d.cats) Object.keys(d.cats).forEach(function (k) { if (d.cats[k] && d.cats[k].bases) o[k] = d.cats[k].bases; }); setOverrides(o); } catch (e) { over = {}; } })();
  // a group's list: the body for this seed (a line's id, a kind, "cast_…", or null: "default")
  function fromList(c, kind, seed) {
    var L = listOf(c.id); if (!L) return undefined;
    var tot = 0; L.forEach(function (e) { tot += e.share; });
    var u = rf((seed || 1) * 1.618 + CATS.indexOf(c) * 0.377) * tot, e = L[L.length - 1];
    for (var i = 0; i < L.length; i++) { if (u < L[i].share) { e = L[i]; break; } u -= L[i].share; }
    if (e.id === "default") return null;
    if (/^cast:/.test(e.id)) { var cf = castForm(e.id.slice(5), kind); return cf && KIDS.castForGroup(c) ? cf.id : null; }   // 🛡 js/00c-children.js
    return refused[e.id] ? null : e.id;
  }

  /* the body for someone of this kind ("man", "woman", "boy", "girl") and age:
     a line's id, or the kind itself (the default body) */
  // own: somebody whose clothes are written down (js/06db-localsdata.js): never by lot into a 3D character that comes
  // in clothes of its own (a list the player made in 👪 Citizens still counts)
  function pick(kind, age, seed, own) {
    if (!DEFAULTS[kind] || !(age >= 0)) return kind;
    var c = catOf(kind, age); if (own && c && !over[c.id]) return lineFor(kind, age, seed);
    var fl = c ? fromList(c, kind, seed) : undefined;
    if (fl) return fl;
    return lineFor(kind, age, seed);
  }
  // the body the lines give (no group's list): what someone wears until their 3D character of 👥 Cast is in
  function lineFor(kind, age, seed) {
    if (!DEFAULTS[kind] || !(age >= 0)) return kind;
    var child = KIDS.kindIsChild(kind), sex = kind === "woman" || kind === "girl" ? "f" : "m";
    for (var i = 0; i < usable.length; i++) {
      var s = usable[i];
      if (s.sex !== sex || !!s.child !== child || refused[s.id] || age < s.from || age >= s.to + 1) continue;
      if (s.share < 1 && rf((seed || 1) * 2.917 + i) >= s.share) continue;
      return s.id;
    }
    return kind;
  }
  /* 🛡 a child's body that has loaded: refused if it has adult anatomy */
  function checkChild(id, src) {
    var s = byId(id); if (!s || !s.child) return true;
    var bad = KIDS.hasAdultAnatomy(src);     // 🛡 js/00c-children.js ADULT_ANATOMY
    if (bad) { refused[id] = true; if (window.console) console.warn("Bodies: \"" + id + "\" has adult anatomy: not used for children"); }
    return !bad;
  }
  return {
    DEFAULTS: DEFAULTS, CATS: CATS, cat: cat, catOf: catOf, allowed: allowed, offered: offered, setOverrides: setOverrides, castForm: castForm,
    overrides: function () { return JSON.parse(JSON.stringify(over)); }, childFileOk: childFileOk,
    // 👪 a group's bodies when the player has none of their own (GROUPS), and the list it goes by now
    builtIn: builtIn, listOf: function (catId) { var L = listOf(catId); return L ? JSON.parse(JSON.stringify(L)) : null; },
    slots: function () { return usable.slice(); },
    get: byId,
    pick: pick, lineFor: lineFor,
    checkChild: checkChild,
    refused: function (id) { return !!refused[id]; },
    // for people: which body a kind and age wear ("Alpha, 31-45")
    describe: function (id) { var s = byId(id); return s ? s.name + ", " + s.from + "-" + s.to : null; }
  };
})();
