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
     parts   pieces loaded with it (the women's bodies' hair), optional
     h       its standing height in metres (each person is a little taller or shorter)
     own     true for a body with its own full rig, face keys and clips (Naina,
             Zara): its face is driven by js/06t-women.js
     child   true for a child's body
     share   the part of the people of that sex and age who wear it, 0-1 (1 = all)

   Two lines may use the same file (Carol is a copy of Naina until she has a
   model of her own): it's loaded only once.
   Everyone no line covers wears the default body of their kind (DEFAULTS).

   🛡 CHILDREN (a hard rule, checked in code): a child's body must come with
   its clothes painted on, like the base boy and girl. A line with child: true
   is only ever given to children, and adults' lines never are. A child's line
   is used only if its file is the base boy or girl or a file in
   assets/people/kids/, and a model that turns out to have adult anatomy
   (materials named Genital, Groin, Nipple or Breast) is refused when it
   loads: those children keep the default body. */
LVS.Bodies = (function () {
  var DEFAULTS = {
    man:   { file: "base/man.glb",   h: 1.70 },
    woman: { file: "base/woman.glb", h: 1.56 },
    boy:   { file: "base/boy.glb",   h: 1.30 },
    girl:  { file: "base/girl.glb",  h: 1.24 }
  };
  var SLOTS = [
    // grown women
    { id: "zara",   name: "Zara",   sex: "f", from: 18, to: 30, file: "women/zara.glb",  parts: ["women/zara_hair_ponytail.glb"], h: 1.57, own: true, share: 1 },
    { id: "naina",  name: "Naina",  sex: "f", from: 31, to: 45, file: "women/naina.glb", parts: ["women/naina_hair_bun.glb"],     h: 1.60, own: true, share: 1 },
    { id: "carol",  name: "Carol",  sex: "f", from: 46, to: 55, file: "women/naina.glb", parts: ["women/naina_hair_bun.glb"],     h: 1.60, own: true, share: 1 },   // a copy of Naina for now
    // grown men (copies of the default man for now)
    { id: "beta",   name: "Beta",   sex: "m", from: 18, to: 30, file: "base/man.glb", h: 1.70, share: 1 },
    { id: "alpha",  name: "Alpha",  sex: "m", from: 31, to: 45, file: "base/man.glb", h: 1.70, share: 1 },
    { id: "gramps", name: "Gramps", sex: "m", from: 46, to: 55, file: "base/man.glb", h: 1.72, share: 1 },
    // children 10-17 (copies of the default boy and girl for now)
    { id: "rey",      name: "Rey",       sex: "m", from: 10, to: 17, file: "base/boy.glb",  h: 1.30, child: true, share: 1 },
    { id: "pala",     name: "Pala",      sex: "f", from: 10, to: 17, file: "base/girl.glb", h: 1.24, child: true, share: 1 }
  ];

  // 🛡 where a child's body may come from (see above)
  function childFileOk(f) { return f === DEFAULTS.boy.file || f === DEFAULTS.girl.file || /^kids\/[^\/]+\.(glb|gltf)$/i.test(f); }
  var ADULT_ANATOMY = /genital|groin|nipple|breast/i;
  var refused = {};
  var usable = SLOTS.filter(function (s) {
    var ok = /^[a-z]+$/i.test(s.id) && !DEFAULTS[s.id] && (s.sex === "f" || s.sex === "m") && s.from <= s.to && !!s.file &&
      (!s.child || (childFileOk(s.file) && !(s.parts && s.parts.length) && !s.own && s.to < 18)) && (s.child || s.from >= 18);
    if (!ok && window.console) console.warn("Bodies: line \"" + s.id + "\" isn't used (check its sex, ages and file; a child's body must be in assets/people/kids/)");
    return ok;
  });
  function byId(id) { return usable.filter(function (s) { return s.id === id; })[0] || null; }
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* the body for someone of this kind ("man", "woman", "boy", "girl") and age:
     a line's id, or the kind itself (the default body) */
  function pick(kind, age, seed) {
    if (!DEFAULTS[kind] || !(age >= 0)) return kind;
    var child = kind === "boy" || kind === "girl", sex = kind === "woman" || kind === "girl" ? "f" : "m";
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
    var bad = false;
    src.traverse(function (o) { [].concat(o.material || []).forEach(function (m) { if (m && ADULT_ANATOMY.test(m.name || "")) bad = true; }); });
    if (bad) { refused[id] = true; if (window.console) console.warn("Bodies: \"" + id + "\" has adult anatomy: not used for children"); }
    return !bad;
  }
  return {
    DEFAULTS: DEFAULTS,
    slots: function () { return usable.slice(); },
    get: byId,
    pick: pick,
    checkChild: checkChild,
    refused: function (id) { return !!refused[id]; },
    // for people: which body a kind and age wear ("Alpha, 31-45")
    describe: function (id) { var s = byId(id); return s ? s.name + ", " + s.from + "-" + s.to : null; }
  };
})();
