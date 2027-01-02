/* =========================================================================
   MODULE 6cb: 🧍 THE SIX GROWN-UPS, BARE — their own clothes off, the wardrobe
   dresses them (👥 Cast → 🧍 on Teal, Saree, Anarkali, Pagri, Kurta, Leather)

   The six of js/06c-cast.js DEFS come in their own clothes. Under them each
   file has a whole grown-up body ("model"), and every garment, pair of shoes
   and piece of jewellery is a part of its own. With 🧍 Bare body on for one
   of them (off at first: as before), that character is a base body like
   Naina, Zara, Carol and the Male: the wardrobe dresses them (👗 Outfit),
   and "Own clothes" is one of their outfits, their own parts as they came.

   - Which parts come off: HIDE below, by the part's exact name (the names of
     the files in assets/people/n6 and their phone files). Everything else
     stays: the body (and a phone file's body pieces, material userData.
     lvsPiece), eyes, teeth, tongue, nails, eyelids, lips, brows, hair,
     beard and moustache, and the parts that always stay on (DEFS keepOn:
     Pagri's pagri, Kurta's topi). A part whose name isn't known stays on.
   - Their own clothes off: the fit to them ("Outfit_Fit", the skin tucked in
     under them) is 0 on every mesh that has it, body, hair, beard, nails,
     eyelids (js/05h-inventory.js fitKeys); in their own
     clothes, back to its rest. Set from the clothes only: never by skills,
     AI or autonomy (js/06z-skills.js).
   - Only the character itself (played, roaming, a resident living in it,
     near or far file: js/06c-cast.js buildRec, swapTo). The city's people in
     its body keep its own clothes (js/06d-population.js ownClothes, js/06df-
     n6colours.js): what is set here never goes into their copies.
   - 🛡 CHILDREN (js/00c-children.js): nobody undresses a child. A child never
     lives in a bare body of these six (js/06c-cast.js swap), and the setting
     isn't turned on while a child lives in it; the wardrobe's rules (outfit
     Refused, mayHearBare, mayStayOnStage …) apply as to Naina and the rest.

   Saved on this device in localStorage "lvs-cast-bare-<id>" ("1": on;
   ☁️ saved to the cloud with the rest, src/online.js).
   No three.js here but in sync (tests/n6bare.test.cjs).
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.N6Bare = (function () {
  // the parts that come off, by exact name (jewellery goes with the clothes)
  var HIDE = {
    wteal: ["Top_Teal_Tunic", "Jeans_Blue", "Shoes_Flats", "Bracelet_Gold_R", "Earring_Stud_L"],
    wsaree: ["Saree_Crimson_Silk", "Sandals_Gold", "Acc_Back_Chain", "Acc_Bindi", "Acc_Bracelet_Gold", "Acc_Choker_Pendant", "Acc_Earrings_Jhumka", "Acc_Gold_Jewellery", "Acc_Maang_Tikka"],
    wanarkali: ["Dress_Anarkali_Crimson", "Churidar_Red", "Jutti_Gold"],
    mpagri: ["Kurta_Beige", "Dhoti_Beige", "Chappal_Leather"],
    mkurta: ["Kurta_White", "Dhoti_White", "Chappal_Brown"],
    mleather: ["Jacket_Leather_Black", "Henley_Grey", "Jeans_Black", "Jeans_Black_Lining", "Boots_Black", "Watch_Steel"]
  };
  // what stays on (the body and the face's parts, hair and beard; keepOn: always on, js/06c-cast.js DEFS)
  var KEEP_ALL = ["model", "Eye_L", "Eye_R", "Teeth", "Tongue", "Nails"];
  var KEEP = {
    wteal: ["Hair_Shoulder_Wavy"],
    wsaree: ["Hair_Bun_Low", "Eyelid_Cover", "Lips_Decal"],
    wanarkali: ["Hair_Long_Open"],
    mpagri: ["Hair_Short", "Beard_Full"],
    mkurta: ["Hair_Grey_Short", "Moustache_White"],
    mleather: ["Hair_Short_Dark", "Brows_Dark", "Beard_Moustache", "Beard_SoulPatch", "Beard_Stubble"]
  };
  var KEEP_ON = { mpagri: ["Acc_Pagri_Beige"], mkurta: ["Acc_Gandhi_Topi_Cap"] };
  // what they wear first, bare (the Male's wardrobe for the men: js/05b-wardrobe.js who "male")
  var FIRST = { wteal: "Street denim", wsaree: "Chiffon saree", wanarkali: "Kurti & palazzo", mpagri: "Kurta pyjama", mkurta: "Kurta pyjama", mleather: "T-shirt & jeans" };
  var MEN = { mpagri: 1, mkurta: 1, mleather: 1 };
  var KEY = "lvs-cast-bare-";

  function known(id) { return Object.prototype.hasOwnProperty.call(HIDE, id); }
  // one of the six? its setting (off unless turned on)
  function on(id) {
    if (!known(id)) return false;
    try { return localStorage.getItem(KEY + id) === "1"; } catch (e) { return false; }
  }
  function save(id, v) {
    if (!known(id)) return false;
    try { if (v) localStorage.setItem(KEY + id, "1"); else localStorage.removeItem(KEY + id); } catch (e) { return false; }
    return true;
  }
  /* a part of one of the six, by its name: "hide" (comes off bare), "keepOn" (always on), "keep" (the body, the face,
     hair, beard), "piece" (📱 a phone file's body piece: body), null (not known: stays on). piece: its material says so */
  function role(id, name, piece) {
    if (!known(id)) return null;
    if (piece) return "piece";
    var n = String(name || ""), a = n.replace(/_\d+$/, ""), b = a.replace(/\.?\d{3}$/, "");
    // (as loaded: a part in several materials is several meshes, "Top_Teal_Tunic_1", "_2"; a name the file uses twice gets a number, "Hair_Short001")
    return roleOf(id, n) || roleOf(id, a) || roleOf(id, b);
  }
  function roleOf(id, n) {
    if (HIDE[id].indexOf(n) >= 0) return "hide";
    if ((KEEP_ON[id] || []).indexOf(n) >= 0) return "keepOn";
    if (KEEP_ALL.indexOf(n) >= 0 || (KEEP[id] || []).indexOf(n) >= 0) return "keep";
    return null;
  }

  // "Own clothes": their own parts as they came, an outfit of their wardrobe (one object each: the wardrobe compares them)
  var OWN = {};
  function ownOutfit(id, note) {
    if (!known(id)) return null;
    return OWN[id] || (OWN[id] = { name: "Own clothes", who: "own:" + id, ownClothes: id, note: note || "", pieces: [] });
  }

  // 👤 what the character's model says while bare (js/06c-cast.js buildRec): a base body, its first outfit and wardrobe
  function mark(src, def) {
    var ud = src && src.userData; if (!ud || !def || !known(def.id)) return;
    if (on(def.id)) {
      ud.baseBody = true; ud.n6Bare = def.id; ud.defaultOutfit = FIRST[def.id];
      if (MEN[def.id]) ud.wardrobeOf = "male"; else delete ud.wardrobeOf;
      ownOutfit(def.id, def.note);
    } else if (ud.n6Bare) unmark(ud);
  }
  // a copy for someone else (the city's people: js/06d-population.js copySrc, personalize): none of it goes along
  function unmark(ud) {
    if (!ud || !ud.n6Bare) return ud;
    delete ud.baseBody; delete ud.n6Bare; delete ud.wardrobeOf; delete ud.defaultOutfit;
    return ud;
  }

  /* the character's rig as its outfit says (js/05b-wardrobe.js dressing and removeCloth call this for a rig with _n6Bare):
     bare, its own parts hidden and Outfit_Fit 0; in "Own clothes", the parts this hid back and Outfit_Fit at its rest */
  function isPiece(m) { var q = m && m.material; q = Array.isArray(q) ? q[0] : q; return !!(q && q.userData && q.userData.lvsPiece); }
  function sync(rig) {
    var B = rig && rig._n6Bare; if (!B) return;
    var own = !!(rig._outfit && rig._outfit.ownClothes);
    (rig.skinnedMeshes || []).forEach(function (m) {
      var r = role(B, m.userData && m.userData.meshName, isPiece(m));
      if (r === "keepOn") { m.visible = true; return; }             // (the pagri, the topi: locked on)
      if (r !== "hide") return;
      if (own) { if (m.userData.n6Hid) { m.visible = true; delete m.userData.n6Hid; } return; }
      if (m.visible) { m.visible = false; m.userData.n6Hid = true; }
    });
    var Inv = LVS.Inventory;
    if (Inv && Inv.fitKeys) Inv.fitKeys(rig, !own);
  }
  // a part this keeps off now (js/05h-inventory.js: its own clothes sorted in 🎒 don't put it back while bare)
  function keepsOff(rig, m, outfit) {
    var B = rig && rig._n6Bare; if (!B || !m) return false;
    var o = outfit === undefined ? rig._outfit : outfit;
    return !(o && o.ownClothes) && role(B, m.userData && m.userData.meshName, isPiece(m)) === "hide";
  }
  // a part locked on while bare (keepOn: js/05h-inventory.js never takes it off then)
  function keepsOn(rig, m) { var B = rig && rig._n6Bare; return !!(B && m && role(B, m.userData && m.userData.meshName, isPiece(m)) === "keepOn"); }
  // bare off again: the parts back as they came, the fit at its rest (the clothes of the wardrobe stay: js/06c-cast.js setBare)
  function clear(rig) {
    if (!rig || !rig._n6Bare) return;
    (rig.skinnedMeshes || []).forEach(function (m) { if (m.userData && m.userData.n6Hid) { m.visible = true; delete m.userData.n6Hid; } });
    delete rig._n6Bare;
    var Inv = LVS.Inventory;
    if (Inv && Inv.fitKeys) Inv.fitKeys(rig, false);
  }

  return { HIDE: HIDE, KEEP: KEEP, KEEP_ALL: KEEP_ALL, KEEP_ON: KEEP_ON, FIRST: FIRST, known: known, on: on, save: save, role: role,
    ownOutfit: ownOutfit, mark: mark, unmark: unmark, sync: sync, keepsOff: keepsOff, keepsOn: keepsOn, clear: clear, isPiece: isPiece };
})();
