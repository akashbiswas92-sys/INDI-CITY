/* =====================================================================
   MODULE 5h: 🎒 INVENTORY — each character's own clothes, shoes, hair and
   accessories, each with a Wear on / Wear off switch.

   - Sorting a model's parts: when a 3D character is loaded (👥 Cast → ➕
     Load 3D), every part that is not the body (a separate mesh, or a skinned
     mesh that is not the body: js/05b-wardrobe.js bodyOf / dressSource) is
     listed with a picture of it alone and a guess of what it is (from the
     mesh and material names, and where it sits on the body): 👕 top,
     👖 bottom, 👗 dress, 🥻 saree, 🩲 underwear / swim, 👟 shoes, 💇 hair,
     👓 accessory, 🧍 part of the body, 🗑 ignore (hidden). ✔ Save puts the
     parts in THAT character's inventory, worn as they came. "Ask me later"
     asks again the next time the model loads; "Don't ask" never does.
   - Wear on / off: off hides it (the body, or whatever is under it, shows).
     On puts it back: a part of this character's own model as it came; an
     item from someone else is fitted to this body (clothes: moved with the
     body's bones from the body they came from to this one, kept a few mm
     off the skin, and skinned to the nearest skin; shoes and uploaded
     clothes: js/05d-glbcloth.js fitShoes / fitGarment; hair and
     accessories: held by the bone they belong to, the head, neck, a wrist
     or the hips). Items of the same kind swap (a new top takes the old top
     off; a top or bottom takes off the outfit's top or bottom).
   - ⬆ Add 3D object: a .glb / .gltf (rigged or not, with or without shape
     keys) straight into a character's inventory, its parts sorted the same
     way. 🎁 Give to another character, 📤 to the shared wardrobe (👠
     Fashion Studio's uploads), 📥 from it.
   - Opened from 🎒 in the game (next to 👗 Outfit), a Cast card, and the
     Fashion, Look, Rig and Cast studios.

   🛡 CHILDREN: a child's inventory takes only items allowed for children;
   an adult-only item (underwear, swimwear, lingerie, backless, low-cut,
   sheer …) can't be given to or worn by a child. A child's items go over
   their own clothes (an outfit piece is never taken off for them), and
   a child's own clothing switched off only comes off once their base
   outfit is on in its place.

   Saved on this device: files in IndexedDB "lvs-inventory" (store
   "files"), everything else in localStorage "lvs-inventory":
   { items: {<item id>: {name, kind, sub, file, own, …}},
     chars: {<character id>: {name, list: [{id, on}], hide: [...], asked}} }
   Character ids as js/09c-look.js: "res:<resident id>" for a resident,
   else the model id of js/08d-modelinfo.js (body:hero, cast:c…, body:naina).
   ☁️ Save to cloud takes both (src/online.js).

   For other modules: LVS.Inventory.open(charId?), .wear(charId, itemId,
   on), .items(charId), .worn(charId, slot), .loaded(castId), .addUpload(
   file, charId), .giveTo(itemId, fromId, toId, move), .charId(src, person)
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.Inventory = (function () {
  var KEY = "lvs-inventory", DB = "lvs-inventory", STORE = "files";
  var KINDS = [
    { k: "top", icon: "👕", name: "Top", cloth: true },
    { k: "bottom", icon: "👖", name: "Bottom", cloth: true },
    { k: "dress", icon: "👗", name: "Dress", cloth: true },
    { k: "saree", icon: "🥻", name: "Saree", cloth: true },
    { k: "under", icon: "🩲", name: "Underwear / swim", cloth: true, adult: true },
    { k: "shoes", icon: "👟", name: "Shoes" },
    { k: "hair", icon: "💇", name: "Hair" },
    { k: "acc", icon: "👓", name: "Accessory" },
    { k: "body", icon: "🧍", name: "Part of the body" },
    { k: "ignore", icon: "🗑", name: "Ignore (hide it)" }
  ];
  var SUBS = { hat: "🎩 hat", glasses: "👓 glasses", ear: "💎 earrings", neck: "📿 necklace", wrist: "⌚ watch / bangle", hand: "💍 ring / glove", bag: "👜 bag", belt: "belt", other: "other" };
  function K(k) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i].k === k) return KINDS[i]; return KINDS[7]; }
  var ADULT = /lingerie|\bbra\b|bralette|bikini|panty|panties|thong|\bbrief|underwear|undies|negligee|garter|stocking|fishnet|corset|bustier|backless|low.?cut|plunge|sheer|see.?through|\bsexy|swim|teddy\b|bodysuit|g.?string/i;

  function S() { return LVS.State && LVS.State.state; }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function warn(m, e) { if (window.console) console.warn("Inventory: " + m, e && e.message ? e.message : e || ""); }
  function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36); }
  function V3(a) { return new THREE.Vector3(a ? a[0] : 0, a ? a[1] : 0, a ? a[2] : 0); }

  /* ---------------- files (IndexedDB) ---------------- */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("this browser can't keep files"));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: "id" }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    dbP.catch(function () { dbP = null; });
    return dbP;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
        t.oncomplete = function () { res(q && q.result); };
        t.onerror = t.onabort = function () { rej(t.error || new Error("couldn't keep the file")); };
      });
    });
  }
  var fileCache = {};
  function getFile(id) {
    if (!fileCache[id]) { fileCache[id] = tx("readonly", function (s) { return s.get(id); }).then(function (r) { if (!r) throw new Error("the file is no longer on this device"); return r; }); fileCache[id].catch(function () { delete fileCache[id]; }); }
    return fileCache[id];
  }
  function putFile(rec) { fileCache[rec.id] = Promise.resolve(rec); return tx("readwrite", function (s) { return s.put(rec); }); }
  function delFile(id) { delete fileCache[id]; return tx("readwrite", function (s) { return s.delete(id); }).catch(function () {}); }

  /* ---------------- settings (localStorage) ---------------- */
  var cache = { raw: undefined, obj: null };
  function data() {
    var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw !== cache.raw || !cache.obj) { cache.raw = raw; try { cache.obj = JSON.parse(raw || "null"); } catch (e) { cache.obj = null; } }
    var d = cache.obj || (cache.obj = {});
    if (!d.items) d.items = {}; if (!d.chars) d.chars = {};
    return d;
  }
  function commit() {
    var d = data();
    try { var raw = JSON.stringify(d); localStorage.setItem(KEY, raw); cache.raw = raw; gen++; return true; }
    catch (e) { toast("Couldn't save: storage full", 2400); return false; }
  }
  var gen = 0;
  function charRec(id, make) {
    var d = data(), c = d.chars[id];
    if (!c && make) c = d.chars[id] = { name: "", list: [], hide: [], asked: {} };
    if (c) { c.list = c.list || []; c.hide = c.hide || []; c.asked = c.asked || {}; }
    return c || null;
  }
  function itemsOf(id) { var c = charRec(id), d = data(); return c ? c.list.map(function (w) { var it = d.items[w.id]; return it ? { it: it, w: w } : null; }).filter(Boolean) : []; }
  function fileUsed(fid) { var d = data(); return Object.keys(d.items).some(function (k) { return d.items[k].file === fid; }); }

  /* ---------------- who is who ---------------- */
  function modelIdOf(src) { try { return LVS.ModelInfo && src ? LVS.ModelInfo.body(src).id : null; } catch (e) { return null; } }
  function charId(src, person) { if (person && person.id !== undefined) return "res:" + person.id; return modelIdOf(src); }
  function residentOf(id) { var P = LVS.Population, m = /^res:(.+)$/.exec(id || ""); if (!P || !P.all || !m) return null; var L = P.all(); for (var i = 0; i < L.length; i++) if (String(L[i].id) === m[1]) return L[i]; return null; }
  // every character the game has right now: {rig, src, joints, person, id, name, kind}
  function people() {
    var s = S(), out = []; if (!s) return out;
    var p = s.player;
    if (p && p.rig && !p.rig.isProcedural && p.joints && p.root) {
      var R0 = p.resident || null, id0 = charId(p.customSrc, R0);
      if (id0) out.push({ rig: p.rig, src: p.customSrc, joints: p.joints, person: R0, id: id0, kind: "player", name: R0 ? (R0.first || R0.name) : nameOfModel(p.customSrc) });
    }
    (s.peds || []).forEach(function (q) {
      var cu = q.cust; if (!cu || !cu.rig || q.off || !cu.root || (p && cu.rig === p.rig)) return;
      var id = charId(cu.customSrc, null); if (id) out.push({ rig: cu.rig, src: cu.customSrc, joints: cu.joints, person: null, id: id, kind: "cast", name: q.castName || nameOfModel(cu.customSrc) });
    });
    var P = LVS.Population;
    if (P && P.ready && P.ready() && P.all) P.all().forEach(function (R) {
      var o = R.personal; if (!o || !o.rig || R.played || R.bodyOf || !o.root || (p && o.rig === p.rig)) return;
      out.push({ rig: o.rig, src: o.customSrc, joints: o.joints, person: R, id: "res:" + R.id, kind: "res", name: R.first || R.name });
    });
    return out;
  }
  function nameOfModel(src) { try { return LVS.ModelInfo.body(src).name; } catch (e) { return "This character"; } }
  function ctxOf(rig) { var L = people(); for (var i = 0; i < L.length; i++) if (L[i].rig === rig) return L[i]; return null; }
  function ctxById(id) { var L = people(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function nameOf(id) { var c = ctxById(id); if (c && c.name) return c.name; var r = charRec(id); if (r && r.name) return r.name; var R = residentOf(id); return R ? R.first || R.name : id; }

  /* 🛡 children (the same checks as ➕ Add object and 🪞 Look Studio) */
  function childCtx(c) {
    if (!c) return false;
    var M = LVS.ModelParts;
    try { if (M && M.refused) return !!M.refused(modelIdOf(c.src) || "body:loaded", c.src, c.person); } catch (e) { return true; }
    return false;
  }
  function isChild(id) {
    var c = ctxById(id); if (c) { var k = childCtx(c), r = charRec(id); if (r && r.child !== k) { r.child = k; commit(); } return k; }
    var R = residentOf(id), M = LVS.ModelParts;
    if (R && M && M.isChild) return !!M.isChild(R);
    var rec = charRec(id); if (rec && rec.child !== undefined) return !!rec.child;
    try { if (M && M.childModel && !/^res:/.test(id)) return !!M.childModel(id, null); } catch (e) {}
    return /^res:/.test(id);     // a resident we can't see right now: treated as a child until seen
  }
  function adultOnly(it) { return !!(it && (it.adult || K(it.kind).adult || ADULT.test(it.name || "") || ADULT.test(it.fname || ""))); }

  /* ---------------- guessing what a part is ---------------- */
  function words(s) { return String(s || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\-.:|]+/g, " ").replace(/\d+/g, " ").toLowerCase(); }
  var BYNAME = [
    ["under", ADULT],
    ["saree", /\bsar(i|ee|y)\b|saree|lehenga|dupatta|pallu|ghagra/],
    ["dress", /dress|gown|frock|robe|jumpsuit|romper|kaftan|anarkali|abaya|kimono|overall|onesie|suit\b/],
    ["shoes", /shoe|boot|sandal|heel|sneaker|trainer|slipper|loafer|chappal|jutti|mojari|flip ?flop|footwear|zapato|schuh|chaussure|\bsock|pump\b/],
    ["hair", /hair|\bwig|\bbun\b|pony|braid|fringe|bangs|plait|strand|\bcurl|\blocks?\b|cheveux|pelo|haar|beard|moustache|mustache/],
    ["acc", /glass|spectacle|goggle|earring|\bring\b|necklace|\bchain|pendant|bracelet|bangle|watch|\bhat\b|\bcap\b|helmet|crown|tiara|\bbag\b|purse|backpack|handbag|\bbelt|scarf|\btie\b|bindi|nose ?pin|jewel|\bmask|glove|turban|pagdi|pagri|hijab|veil|headband|hair ?clip|\bbow\b|choker|anklet|stole|shawl|umbrella|sword|weapon|prop/],
    ["top", /shirt|\btop\b|\btee\b|blouse|kurta|kurti|jacket|coat|hoodie|sweater|jumper|\bvest|cardigan|blazer|choli|\btank|\bcrop|camisole|\bpolo|jersey|kameez|tunic|parka|poncho|upper|torso ?wear|hemd|camisa/],
    ["bottom", /jean|\bpant|trouser|skirt|short|legging|jogger|salwar|dhoti|lungi|palazzo|chino|culotte|pyjama|pajama|\blower\b|falda|pantalon|hose\b/],
    ["body", /body|\bskin|\beye|lash|brow|teeth|tooth|tongue|\bnail|cornea|iris|pupil|\bgum|mouth|\bhead\b|\bface\b|\bhand|\barm\b|\bleg\b|torso|genital|nipple|\bear\b|\bnose\b|lip\b/]
  ];
  function accSub(w, pos) {
    if (/\bhat\b|\bcap\b|helmet|crown|tiara|turban|pagdi|pagri|headband|hijab|veil|hair ?clip/.test(w)) return "hat";
    if (/glass|spectacle|goggle|mask/.test(w)) return "glasses";
    if (/earring|ear ?ring/.test(w)) return "ear";
    if (/necklace|chain|pendant|choker|scarf|\btie\b|stole|shawl|bindi|nose ?pin/.test(w)) return /bindi|nose/.test(w) ? "glasses" : "neck";
    if (/watch|bracelet|bangle/.test(w)) return "wrist";
    if (/\bring\b|glove/.test(w)) return "hand";
    if (/\bbag\b|purse|backpack|handbag/.test(w)) return "bag";
    if (/\bbelt/.test(w)) return "belt";
    return pos || "other";
  }
  function meshWords(m) { return words((m.name || "") + " " + ((m.userData && m.userData.meshName) || "") + " " + [].concat(m.material || []).map(function (q) { return (q && q.name) || ""; }).join(" ")); }
  function byName(w) { for (var i = 0; i < BYNAME.length; i++) if (BYNAME[i][1].test(w)) return BYNAME[i][0]; return null; }
  // its box from its points as they are now (a loaded model's cached boundingBox can be from before it was scaled)
  var boxes = new WeakMap();
  function boxOf(g) {
    var P = g.attributes.position, e = boxes.get(P);
    if (!e || e.v !== P.version) { e = { v: P.version, b: new THREE.Box3().setFromBufferAttribute(P) }; boxes.set(P, e); }
    return e.b;
  }
  // its colour as seen (the texture under its points, times the material's colour), 0..255 sRGB
  var texSamp = new WeakMap();
  function sampler(tex) {
    var im = tex && tex.image; if (!im || !(im.width > 0)) return null;
    var f = texSamp.get(im); if (f) return f;
    var d = null;
    try { var cv = document.createElement("canvas"); cv.width = cv.height = 64; var cx = cv.getContext("2d"); cx.drawImage(im, 0, 0, 64, 64); d = cx.getImageData(0, 0, 64, 64).data; } catch (e) { return null; }
    f = function (u, v) { u = ((u % 1) + 1) % 1; v = ((v % 1) + 1) % 1; var x = Math.min(63, Math.floor(u * 64)), y = Math.min(63, Math.floor((tex.flipY ? 1 - v : v) * 64)), i = (y * 64 + x) * 4; return d[i + 3] < 80 ? null : [d[i], d[i + 1], d[i + 2]]; };
    texSamp.set(im, f);
    return f;
  }
  function toneOf(m) {
    var q = [].concat(m.material || [])[0]; if (!q) return null;
    var c = q.color ? q.color.clone() : new THREE.Color(1, 1, 1); if (c.convertLinearToSRGB) c.convertLinearToSRGB();
    var g = m.geometry, uv = g.attributes.uv, sm = q.map && uv ? sampler(q.map) : null;
    if (!sm) return [c.r * 255, c.g * 255, c.b * 255];
    var n = uv.count, st = Math.max(1, Math.floor(n / 300)), a = [0, 0, 0], k = 0;
    for (var i = 0; i < n; i += st) { var t = sm(uv.getX(i), uv.getY(i)); if (!t) continue; a[0] += t[0]; a[1] += t[1]; a[2] += t[2]; k++; }
    return k ? [a[0] / k * c.r, a[1] / k * c.g, a[2] / k * c.b] : null;
  }
  // how far its points lie from the body's skin (median, metres)
  var grids = new WeakMap();
  function offSkin(m, body) {
    var bg = body.geometry, G = grids.get(bg), cell = 0.02;
    if (!G) { G = new Map(); var BP = bg.attributes.position; for (var i = 0; i < BP.count; i++) { var k = Math.floor(BP.getX(i) / cell) + "," + Math.floor(BP.getY(i) / cell) + "," + Math.floor(BP.getZ(i) / cell); var L = G.get(k); if (L) L.push(i); else G.set(k, [i]); } grids.set(bg, G); }
    var P = m.geometry.attributes.position, B = bg.attributes.position, st = Math.max(1, Math.floor(P.count / 200)), ds = [];
    for (var j = 0; j < P.count; j += st) {
      var x = P.getX(j), y = P.getY(j), z = P.getZ(j), cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell), bd = 0.04 * 0.04;
      for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) for (var c = -2; c <= 2; c++) {
        var L2 = G.get((cx + a) + "," + (cy + b) + "," + (cz + c)); if (!L2) continue;
        for (var l = 0; l < L2.length; l++) { var q = L2[l], dx = x - B.getX(q), dy = y - B.getY(q), dz = z - B.getZ(q), e = dx * dx + dy * dy + dz * dz; if (e < bd) bd = e; }
      }
      ds.push(Math.sqrt(bd));
    }
    ds.sort(function (u, v) { return u - v; });
    return ds.length ? ds[ds.length >> 1] : 1;
  }
  // {kind, sub} for one part of a body (positions: the body's own bind space)
  function guess(m, body, w) {
    w = w || meshWords(m);
    var g = m.geometry, b = boxOf(g).clone(), bb = boxOf(body.geometry), H = Math.max(0.3, bb.max.y - bb.min.y);
    var f = function (y) { return (y - bb.min.y) / H; }, lo = f(b.min.y), hi = f(b.max.y), sz = b.getSize(new THREE.Vector3()), n = g.attributes.position.count;
    var mats = [].concat(m.material || []), alpha = mats.some(function (q) { return q && (q.alphaTest > 0 || q.transparent); });
    var hc = (bb.min.x + bb.max.x) / 2, pos = null;
    var k = byName(w);
    if (k === "acc") return { kind: "acc", sub: accSub(w) };
    if (k === "body" && /hair/.test(w)) k = "hair";
    if (k) return { kind: k, sub: null };
    // the body's own material: a piece of it
    var bm = [].concat(body.material || []);
    if (mats.some(function (q) { return q && bm.some(function (x) { return x && (x === q || (x.name && x.name === q.name) || (x.map && q.map && x.map.image && x.map.image === q.map.image && n < 2000)); }); })) return { kind: "body", sub: null };
    var R = LVS.Wardrobe && LVS.Wardrobe.regionsOf ? LVS.Wardrobe.regionsOf(m) : null;
    // the colour of her skin (hands, a face, ears made as their own mesh)
    var t0 = toneOf(m), t1 = toneOf(body);
    if (!alpha && t0 && t1 && Math.hypot(t0[0] - t1[0], t0[1] - t1[1], t0[2] - t1[2]) < 42) return { kind: "body", sub: null };
    var off = offSkin(m, body);
    if (off < 0.002 && n > 1500 && !alpha) return { kind: "body", sub: null };          // a second skin laid right on hers
    if (hi < 0.13 && lo < 0.05) return { kind: "shoes", sub: null };
    if (lo > 0.78) {          // on the head
      var topH = bb.max.y;
      if (off < 0.008 && n < 6000) return { kind: "body", sub: null };                     // brows, lashes on her skin
      if (sz.x < 0.045 * H && sz.y < 0.045 * H) return { kind: "body", sub: null };     // eyes, teeth …
      if ((alpha && n > 400) || n > 6000) return { kind: "hair", sub: null };
      if (b.max.y > topH - 0.01 && sz.x > 0.09 * H) return { kind: "acc", sub: "hat" };
      if (sz.y < 0.05 * H && sz.x > 0.06 * H && off > 0.008) return { kind: "acc", sub: "glasses" };
      if (sz.y < 0.05 * H && Math.abs((b.min.x + b.max.x) / 2 - hc) > 0.035 * H) return { kind: "acc", sub: "ear" };
      return { kind: "body", sub: null };
    }
    if ((alpha || (R && R.head > R.n * 0.3)) && hi > 0.85) return { kind: "hair", sub: null };
    if (sz.length() < 0.12 * H) {          // something small on the body
      if (hi > 0.7 && hi < 0.86) pos = "neck";
      else if (Math.abs((b.min.x + b.max.x) / 2 - hc) > 0.15 * H) pos = "wrist";
      else if (lo > 0.4 && hi < 0.65) pos = "belt";
      return { kind: "acc", sub: accSub(w, pos) };
    }
    if (hi > 0.7 && lo < 0.42) return { kind: "dress", sub: null };
    if (lo > 0.38 && hi > 0.62) return { kind: "top", sub: null };
    if (hi <= 0.66) return { kind: "bottom", sub: null };
    return { kind: "top", sub: null };
  }

  /* ---------------- a model's parts that are not its body ---------------- */
  function bodyParts(rig) {
    var W = LVS.Wardrobe, body = W && W.bodyOf(rig); if (!body) return null;
    var D = null; try { D = W.dressSource(rig, body); } catch (e) {}
    return { body: body, parts: [body].concat(D && D.parts ? D.parts.map(function (e) { return e.m; }) : []) };
  }
  function ownKey(no, n) { return no + ":" + n; }
  function candidates(c) {
    var rig = c.rig, B = bodyParts(rig); if (!B) return [];
    var na = c.src && c.src.userData && (c.src.userData.nativeAnim || c.src.userData.nativeRaw), mw = na && na.meshW;
    var out = [];
    (rig.skinnedMeshes || []).forEach(function (m, i) {
      if (B.parts.indexOf(m) >= 0 || !m.geometry || !m.geometry.attributes.position) return;
      var ud = m.userData || {};
      if (ud.isCloth || ud.mpart || ud.isWeightOverlay || ud.hairItem || ud.invForeign) return;
      if ([].concat(m.material || []).some(function (q) { return q && q.userData && q.userData.hairStyle; })) return;    // 💇 Hair Studio's own styles
      var n = m.geometry.attributes.position.count, w = meshWords(m), g = guess(m, B.body, w);
      out.push({ mesh: m, no: i, n: n, key: ownKey(i, n), name: niceName(m, g), guess: g, linked: !!(mw && mw[i] && mw[i].n === n) });
    });
    return out;
  }
  function niceName(m, g) {
    var raw = ((m.userData && m.userData.meshName) || m.name || [].concat(m.material || []).map(function (q) { return q && q.name; }).filter(Boolean)[0] || "").replace(/[_]+/g, " ").trim();
    if (!raw || /^(object|mesh|material|mat|obj|geometry|geom|node|primitive|untitled|default)?[\s\d]*$/i.test(raw)) raw = "";
    var base = g.kind === "acc" ? (SUBS[g.sub] || "accessory").replace(/^\S+\s/, "") : K(g.kind).name.toLowerCase();
    return (raw ? raw.slice(0, 28) : base.charAt(0).toUpperCase() + base.slice(1));
  }
  function meshByKey(rig, key) {
    var a = String(key).split(":"), no = +a[0], n = +a[1], m = (rig.skinnedMeshes || [])[no];
    return m && m.geometry && m.geometry.attributes.position.count === n ? m : null;
  }

  /* ---------------- 📷 a picture of one part, alone ---------------- */
  var thumbScene = null, thumbCam = null, thumbRT = null, TS = 96;
  function thumb(geo, mat, front) {
    var s = S(), R = s && s.renderer; if (!R) return "";
    try {
      if (!thumbScene) {
        thumbScene = new THREE.Scene(); thumbScene.background = new THREE.Color(0x2a2638);
        thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x666677, 2.2));
        var dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(1, 2, 3); thumbScene.add(dl);
        thumbCam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
        thumbRT = new THREE.WebGLRenderTarget(TS, TS); thumbRT.texture.colorSpace = THREE.SRGBColorSpace;
      }
      var mats = [].concat(mat || []).map(function (q) { return q || new THREE.MeshStandardMaterial({ color: 0xbbbbbb }); });
      var m = new THREE.Mesh(geo, mats.length > 1 ? mats : mats[0] || new THREE.MeshStandardMaterial({ color: 0xbbbbbb }));
      thumbScene.add(m);
      var b = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), c = b.getCenter(new THREE.Vector3()), r = Math.max(0.02, b.getSize(new THREE.Vector3()).length() / 2);
      var dir = new THREE.Vector3(0.35, 0.25, front === false ? -1 : 1).normalize();
      thumbCam.position.copy(c).addScaledVector(dir, r / Math.sin(15 * Math.PI / 180) * 1.05); thumbCam.lookAt(c);
      thumbCam.near = r * 0.2; thumbCam.far = r * 20; thumbCam.updateProjectionMatrix();
      var pRT = R.getRenderTarget(), pS = R.getScissorTest(), pAuto = R.autoClear;
      R.setRenderTarget(thumbRT); R.setScissorTest(false); R.autoClear = true;
      R.render(thumbScene, thumbCam);
      var px = new Uint8Array(TS * TS * 4); R.readRenderTargetPixels(thumbRT, 0, 0, TS, TS, px);
      R.setRenderTarget(pRT); R.setScissorTest(pS); R.autoClear = pAuto;
      thumbScene.remove(m);
      var cv = document.createElement("canvas"); cv.width = cv.height = TS;
      var cx = cv.getContext("2d"), im = cx.createImageData(TS, TS);
      for (var y = 0; y < TS; y++) im.data.set(px.subarray((TS - 1 - y) * TS * 4, (TS - y) * TS * 4), y * TS * 4);
      cx.putImageData(im, 0, 0);
      var sm = document.createElement("canvas"); sm.width = sm.height = 64; sm.getContext("2d").drawImage(cv, 0, 0, 64, 64);
      return sm.toDataURL("image/webp", 0.8);
    } catch (e) { warn("picture", e); return ""; }
  }

  /* ---------------- an item's mesh, kept as data ---------------- */
  function imageBlob(tex) {
    var im = tex && tex.image; if (!im || !(im.width > 0)) return Promise.resolve(null);
    try {
      var sc = Math.min(1, 1024 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      return new Promise(function (res) { cv.toBlob(function (b) { res(b || null); }, "image/webp", 0.86); });
    } catch (e) { return Promise.resolve(null); }
  }
  function matRec(q) {
    q = [].concat(q || [])[0] || {};
    var c = q.color ? [q.color.r, q.color.g, q.color.b] : [0.7, 0.7, 0.7];
    return imageBlob(q.map).then(function (b) {
      return { c: c, r: q.roughness !== undefined ? q.roughness : 0.7, m: q.metalness || 0, o: q.opacity !== undefined ? q.opacity : 1, t: !!q.transparent, at: q.alphaTest || 0, side: q.side || 0, map: b, flip: q.map ? !!q.map.flipY : false, name: q.name || "" };
    });
  }
  var texCache = {};
  function makeMat(r, fid) {
    var m = new THREE.MeshStandardMaterial({ color: new THREE.Color(r.c[0], r.c[1], r.c[2]), roughness: r.r, metalness: r.m, transparent: r.t, opacity: r.o, alphaTest: r.at, side: THREE.DoubleSide });
    m.name = r.name || "";
    if (r.map) {
      var tp = texCache[fid] || (texCache[fid] = createImageBitmap(r.map).then(function (bm) { var t = new THREE.Texture(bm); t.flipY = !!r.flip; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }));
      tp.then(function (t) { m.map = t; m.needsUpdate = true; }).catch(function () {});
    }
    return m;
  }
  // a part of a rig as a file record: its shape in the body's bind space, its core-bone weights,
  // the body's joints and head top (to move it onto another body), its look
  function extract(c, m) {
    var g = m.geometry, P = g.attributes.position, n = P.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!g.attributes.normal) g.computeVertexNormals();
    var bcm = g.userData && g.userData.boneCore, AR = LVS.AutoRigger;
    var CI = new Uint8Array(n * 4), CW = new Float32Array(n * 4);
    for (var i = 0; i < n; i++) for (var k = 0; k < 4; k++) {
      var b = si ? Math.round(si.getComponent(i, k)) : 1, cb = bcm && bcm[b] !== undefined ? bcm[b] : AR && AR.coreOf ? AR.coreOf(b) : b;
      CI[i * 4 + k] = cb >= 0 && cb < 13 ? cb : 1; CW[i * 4 + k] = sw ? sw.getComponent(i, k) : (k ? 0 : 1);
    }
    var B = bodyParts(c.rig), J = jointsOf(c);
    var rec = { id: uid("f"), type: "mesh", at: Date.now(), name: m.name || "",
      P: new Float32Array(P.array), N: new Float32Array(g.attributes.normal.array), UV: g.attributes.uv ? new Float32Array(g.attributes.uv.array) : null,
      I: g.index ? new Uint32Array(g.index.array) : null, CI: CI, CW: CW, J: J, top: B ? boxOf(B.body.geometry).max.y : null };
    return matRec(m.material).then(function (mr) { rec.mat = mr; return rec; });
  }
  function jointsOf(c) { var j = c.joints; try { if (LVS.Look && LVS.Look.joints) j = LVS.Look.joints(c.rig, j); } catch (e) {} return JSON.parse(JSON.stringify(j || {})); }
  function geoFromRec(r) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(r.P), 3));
    if (r.N) g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(r.N), 3));
    if (r.UV) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(r.UV), 2));
    if (r.I) g.setIndex(new THREE.BufferAttribute(new Uint32Array(r.I), 1));
    return g;
  }

  /* ---------------- uploads (.glb / .gltf) ---------------- */
  function parseGlb(buf) {
    return LVS.ensureGLTFLoader().then(function () {
      return new Promise(function (res, rej) { new THREE.GLTFLoader().parse(buf, "", function (g) { res(g.scene || g.scenes[0]); }, function (e) { rej(e || new Error("couldn't read the file")); }); });
    });
  }
  // the meshes of an uploaded file, in metres, standing on y = 0 (a whole character: 1.75 m tall,
  // as js/05-character.js does); its body if it has one
  var upCache = {};
  function readUpload(fid) {
    if (upCache[fid]) return upCache[fid];
    upCache[fid] = getFile(fid).then(function (rec) { return rec.blob.arrayBuffer(); }).then(parseGlb).then(function (scene) {
      scene.updateMatrixWorld(true);
      var ms = [], skel = false;
      scene.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.attributes.position) { ms.push(o); if (o.isSkinnedMesh && o.skeleton && o.skeleton.bones.length > 10) skel = true; } });
      if (!ms.length) throw new Error("no 3D mesh in the file");
      var geos = ms.map(function (o) { var g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); ["skinIndex", "skinWeight"].forEach(function (a) { if (g.attributes[a]) g.deleteAttribute(a); }); g.morphAttributes = {}; if (!g.attributes.normal) g.computeVertexNormals(); return g; });
      var bb = new THREE.Box3(); geos.forEach(function (g) { bb.union(boxOf(g)); });
      var H = bb.max.y - bb.min.y, sc = 1, cx = 0, cz = 0, y0 = 0;
      var bodyI = -1;
      if (skel || ms.length > 3) {      // a character: find its body (spans the whole height, the most vertices)
        var best = 0;
        ms.forEach(function (o, i) { var b = boxOf(geos[i]), w = meshWords(o), n = geos[i].attributes.position.count; if ((b.max.y - b.min.y) > 0.7 * H && !/hair|cloth|shirt|dress|skirt|pant|jean|coat|jacket|suit|robe|saree/.test(w) && n > best) { best = n; bodyI = i; } });
      }
      if (bodyI >= 0) { sc = 1.75 / Math.max(1e-4, H); cx = (bb.min.x + bb.max.x) / 2; cz = (bb.min.z + bb.max.z) / 2; y0 = bb.min.y; }
      else if (H > 4) sc = 0.01;          // centimetres
      geos.forEach(function (g) { g.translate(-cx, -y0, -cz); g.scale(sc, sc, sc); g.computeBoundingBox(); });
      var J = null, top = null;
      if (bodyI >= 0 && LVS.AutoRigger && LVS.AutoRigger.autoDetectJoints) {
        try { var grp = new THREE.Group(); grp.add(new THREE.Mesh(geos[bodyI], new THREE.MeshBasicMaterial())); grp.updateMatrixWorld(true); J = LVS.AutoRigger.autoDetectJoints(grp); } catch (e) { J = null; }
        top = boxOf(geos[bodyI]).max.y;
      }
      return { meshes: ms, geos: geos, body: bodyI, J: J, top: top, keys: ms.some(function (o) { return o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length; }) };
    });
    upCache[fid].catch(function () { delete upCache[fid]; });
    return upCache[fid];
  }
  // an item's shape, look and where it was on its body: {geo, mat, J, top, CI, CW}
  var srcCache = {};
  function source(it) {
    var key = it.file + "#" + (it.mesh || 0);
    if (srcCache[key]) return srcCache[key];
    srcCache[key] = getFile(it.file).then(function (rec) {
      if (rec.type === "mesh") return { geo: geoFromRec(rec), mat: makeMat(rec.mat, rec.id), J: rec.J, top: rec.top, CI: rec.CI, CW: rec.CW };
      return readUpload(it.file).then(function (U) {
        var o = U.meshes[it.mesh || 0]; if (!o) throw new Error("that part is not in the file");
        var mt = [].concat(o.material)[0], mat = mt ? mt.clone() : new THREE.MeshStandardMaterial({ color: 0xaaaaaa });
        return { geo: U.geos[it.mesh || 0].clone(), mat: mat, J: U.J, top: U.top };
      });
    });
    srcCache[key].catch(function () { delete srcCache[key]; });
    return srcCache[key];
  }
  // for js/05d-glbcloth.js: "inv:<item id>" as {geo (indexed, metres), mat}
  function clothSrc(itemId) {
    var it = data().items[itemId]; if (!it) return Promise.reject(new Error("no such item"));
    return source(it).then(function (s) {
      var g = s.geo.clone(); if (!g.index) { var ix = []; for (var i = 0; i < g.attributes.position.count; i++) ix.push(i); g.setIndex(ix); }
      return { geo: g, mat: s.mat };
    });
  }

  /* ---------------- putting an item on a body ---------------- */
  // the body a garment is fitted to: its surface in bind space, a grid of it, normals
  function surface(rig) {
    var B = bodyParts(rig); if (!B) return null;
    var D = LVS.Wardrobe.dressSource(rig, B.body), src = D.src, g = src.geometry;
    if (rig._invSurf && rig._invSurf.g === g) return rig._invSurf;
    if (!g.attributes.normal) g.computeVertexNormals();
    var P = g.attributes.position, N = g.attributes.normal, cell = 0.03, map = new Map();
    for (var i = 0; i < P.count; i++) { var k = Math.floor(P.getX(i) / cell) + "," + Math.floor(P.getY(i) / cell) + "," + Math.floor(P.getZ(i) / cell); var L = map.get(k); if (L) L.push(i); else map.set(k, [i]); }
    rig._invSurf = { g: g, src: src, body: B.body, P: P, N: N, cell: cell, map: map, SI: g.attributes.skinIndex, SW: g.attributes.skinWeight };
    return rig._invSurf;
  }
  // the `want` nearest surface points (squared distance, index), closest first
  function nearest(Sf, x, y, z, R, want) {
    var c = Sf.cell, cx = Math.floor(x / c), cy = Math.floor(y / c), cz = Math.floor(z / c), out = [];
    for (var r = 1; r <= R && out.length < want; r++) {
      out.length = 0;
      for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) for (var d = -r; d <= r; d++) {
        var L = Sf.map.get((cx + a) + "," + (cy + b) + "," + (cz + d)); if (!L) continue;
        for (var l = 0; l < L.length; l++) {
          var q = L[l], dx = x - Sf.P.getX(q), dy = y - Sf.P.getY(q), dz = z - Sf.P.getZ(q), e = dx * dx + dy * dy + dz * dz;
          if (out.length < want) { out.push([e, q]); out.sort(function (u, v) { return u[0] - v[0]; }); }
          else if (e < out[want - 1][0]) { var k = want - 1; while (k > 0 && out[k - 1][0] > e) { out[k] = out[k - 1]; k--; } out[k] = [e, q]; }
        }
      }
    }
    return out;
  }
  // per core bone: from the body it came from to this one, by the joints (works across T / A poses
  // and any build): along each bone by its length, across by the build
  function boneMoves(Js, Jt) {
    var g = function (J, k) { var v = J[k]; return v ? V3(v) : null; };
    var hipS = function (J, s) { var h = g(J, "hips"), kn = g(J, s); return h && kn ? new THREE.Vector3(kn.x, h.y, h.z) : h; };
    var wS = function (J) { var a = g(J, "shL"), b = g(J, "shR"); return a && b ? a.distanceTo(b) : 0.4; };
    var lat = wS(Jt) / Math.max(1e-3, wS(Js));
    var seg = function (a0, b0, a1, b1, latK) {
      var d0 = b0.clone().sub(a0), d1 = b1.clone().sub(a1), l0 = Math.max(1e-4, d0.length()), l1 = Math.max(1e-4, d1.length());
      d0.divideScalar(l0); d1.divideScalar(l1);
      var q = new THREE.Quaternion().setFromUnitVectors(d0, d1), s = l1 / l0, tmp = new THREE.Vector3();
      return function (v, out) { tmp.copy(v).sub(a0); var t = tmp.dot(d0); tmp.addScaledVector(d0, -t).multiplyScalar(latK).addScaledVector(d0, t * s); return out.copy(tmp).applyQuaternion(q).add(a1); };
    };
    var up = function (J) { var h = g(J, "hips"), n = g(J, "neck"); return n.clone().add(n.clone().sub(h).multiplyScalar(0.3)); };
    var trunk = seg(g(Js, "hips"), g(Js, "neck"), g(Jt, "hips"), g(Jt, "neck"), lat);
    var head = seg(g(Js, "neck"), up(Js), g(Jt, "neck"), up(Jt), lat);
    var L = [trunk, trunk, head,
      seg(g(Js, "neck"), g(Js, "shL"), g(Jt, "neck"), g(Jt, "shL"), lat), seg(g(Js, "shL"), g(Js, "elbL"), g(Jt, "shL"), g(Jt, "elbL"), lat), seg(g(Js, "elbL"), g(Js, "wrsL"), g(Jt, "elbL"), g(Jt, "wrsL"), lat),
      seg(g(Js, "neck"), g(Js, "shR"), g(Jt, "neck"), g(Jt, "shR"), lat), seg(g(Js, "shR"), g(Js, "elbR"), g(Jt, "shR"), g(Jt, "elbR"), lat), seg(g(Js, "elbR"), g(Js, "wrsR"), g(Jt, "elbR"), g(Jt, "wrsR"), lat),
      seg(hipS(Js, "knL"), g(Js, "knL"), hipS(Jt, "knL"), g(Jt, "knL"), lat), seg(g(Js, "knL"), g(Js, "ankL"), g(Jt, "knL"), g(Jt, "ankL"), lat),
      seg(hipS(Js, "knR"), g(Js, "knR"), hipS(Jt, "knR"), g(Jt, "knR"), lat), seg(g(Js, "knR"), g(Js, "ankR"), g(Jt, "knR"), g(Jt, "ankR"), lat)];
    return L;
  }
  function jointsOk(J) { return !!(J && ["hips", "neck", "shL", "shR", "elbL", "elbR", "wrsL", "wrsR", "knL", "knR", "ankL", "ankR"].every(function (k) { return J[k] && J[k].length === 3; })); }
  // a garment from another body, on this one: moved with the bones, kept 4 mm off the skin, skinned to the skin under it
  function fitCloth(c, s, it) {
    var Sf = surface(c.rig); if (!Sf) throw new Error("no body to fit to");
    var g = s.geo.clone(), P = g.attributes.position, n = P.count, Jt = jointsOf(c);
    if (jointsOk(s.J) && jointsOk(Jt) && s.CI) {
      var M = boneMoves(s.J, Jt), v = new THREE.Vector3(), o = new THREE.Vector3(), acc = new THREE.Vector3();
      for (var i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i); acc.set(0, 0, 0); var tw = 0;
        for (var k = 0; k < 4; k++) { var w = s.CW[i * 4 + k]; if (w <= 0) continue; M[s.CI[i * 4 + k]](v, o); acc.addScaledVector(o, w); tw += w; }
        if (tw > 0) P.setXYZ(i, acc.x / tw, acc.y / tw, acc.z / tw);
      }
    }
    // clear of the skin, then smoothed a little so it stays one smooth surface
    var OFF = it.kind === "under" ? 0.003 : 0.005, X = new Float32Array(P.array), SIo = new Uint16Array(n * 4), SWo = new Float32Array(n * 4);
    for (var i2 = 0; i2 < n; i2++) {
      var x = X[i2 * 3], y = X[i2 * 3 + 1], z = X[i2 * 3 + 2], nb = nearest(Sf, x, y, z, 3, 4);
      if (!nb.length) { SIo[i2 * 4] = 1; SWo[i2 * 4] = 1; continue; }
      var q = nb[0][1], nx = Sf.N.getX(q), ny = Sf.N.getY(q), nz = Sf.N.getZ(q), d = (x - Sf.P.getX(q)) * nx + (y - Sf.P.getY(q)) * ny + (z - Sf.P.getZ(q)) * nz;
      if (d < OFF && nb[0][0] < 0.06 * 0.06) { X[i2 * 3] += nx * (OFF - d); X[i2 * 3 + 1] += ny * (OFF - d); X[i2 * 3 + 2] += nz * (OFF - d); }
      var Wv = {}, tot = 0;
      nb.forEach(function (e) { var wg = 1 / (e[0] + 1e-7); tot += wg; for (var k2 = 0; k2 < 4; k2++) { var bw = Sf.SW.getComponent(e[1], k2); if (bw > 0) { var bi = Sf.SI.getComponent(e[1], k2); Wv[bi] = (Wv[bi] || 0) + wg * bw; } } });
      var row = Object.keys(Wv).map(function (b) { return [Wv[b] / tot, +b]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 4), sum = 0;
      row.forEach(function (r) { sum += r[0]; });
      row.forEach(function (r, ri) { SIo[i2 * 4 + ri] = r[1]; SWo[i2 * 4 + ri] = r[0] / (sum || 1); });
    }
    P.array.set(X); P.needsUpdate = true;
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SIo, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SWo, 4));
    g.computeVertexNormals(); g.computeBoundingSphere();
    var mesh = new THREE.SkinnedMesh(g, s.mat.clone());
    mesh.userData.isCloth = true; mesh.userData.invForeign = it.id; mesh.frustumCulled = false; mesh.castShadow = true;
    Sf.body.parent.add(mesh); mesh.bind(Sf.body.skeleton, Sf.body.bindMatrix);
    return mesh;
  }
  // hair and accessories: held by their bone, placed from where they were on their own body
  var SUB_BONE = { hat: 2, glasses: 2, ear: 2, neck: 1, wrist: 13, hand: 13, bag: 1, belt: 0, other: 1 };
  function anchorOf(J, top, sub, kind, side) {
    if (!jointsOk(J)) return null;
    var nk = V3(J.neck), h = V3(J.hips), tH = nk.y - h.y;
    if (kind === "hair" || sub === "hat" || sub === "glasses" || sub === "ear") return { p: new THREE.Vector3(nk.x, top || nk.y + 0.27 * tH, nk.z), s: Math.max(0.05, (top || nk.y + 0.27 * tH) - nk.y) };
    if (sub === "neck" || sub === "other" || sub === "bag") return { p: nk, s: tH };
    if (sub === "wrist" || sub === "hand") return { p: V3(side < 0 ? J.wrsR : J.wrsL), s: tH };
    return { p: h, s: tH };
  }
  function bodyTop(c) { var B = bodyParts(c.rig); return B ? boxOf(B.body.geometry).max.y : null; }
  function attach(c, s, it) {
    var B = bodyParts(c.rig); if (!B) throw new Error("no body");
    var g = s.geo.clone(), bx = boxOf(g), cx = (bx.min.x + bx.max.x) / 2, Jt = jointsOf(c), topT = bodyTop(c);
    var sub = it.kind === "hair" ? "hat" : it.sub || "other", side = cx < 0 ? -1 : 1;
    var A0 = anchorOf(s.J, s.top, sub, it.kind, side), A1 = anchorOf(Jt, topT, sub, it.kind, side);
    if (A1) {
      if (A0) { var k = A1.s / A0.s; g.translate(-A0.p.x, -A0.p.y, -A0.p.z); g.scale(k, k, k); g.translate(A1.p.x, A1.p.y, A1.p.z); }
      else {           // a file of its own (no body in it): sat on the head, round the neck, at the wrist …
        var sz = bx.getSize(new THREE.Vector3()), c0 = bx.getCenter(new THREE.Vector3()), to = A1.p.clone();
        if (it.kind === "hair") to.y = topT + 0.01 - sz.y / 2;
        else if (sub === "hat") to.y = topT - 0.05 + sz.y / 2;
        else if (sub === "glasses") { to.y = topT - 0.11; to.z += 0.09; }
        else if (sub === "neck") to.y -= 0.05;
        g.translate(to.x - c0.x, to.y - c0.y, to.z - c0.z);
      }
    }
    var bi = SUB_BONE[sub] !== undefined ? SUB_BONE[sub] : 1;
    if (bi === 13 && side < 0) bi = 14;
    if (it.kind === "hair") bi = 2;
    var bone = c.rig.skeleton.bones[bi] || c.rig.bones[bi] || c.rig.skeleton.bones[0];
    var bix = c.rig.skeleton.bones.indexOf(bone);
    var L = new THREE.Matrix4().multiplyMatrices(c.rig.skeleton.boneInverses[bix], B.body.bindMatrix);
    g.applyMatrix4(L); g.computeBoundingSphere();
    var mesh = new THREE.Mesh(g, s.mat.clone());
    mesh.userData.invForeign = it.id; mesh.userData.noFace = true; mesh.frustumCulled = false; mesh.castShadow = true;
    if (it.kind === "hair") mesh.userData.invHair = true;
    bone.add(mesh);
    return mesh;
  }

  /* ---------------- slots: what swaps with what ---------------- */
  function slotsOf(it) {
    var k = it.kind;
    if (k === "top") return ["top"]; if (k === "bottom") return ["bottom"]; if (k === "dress" || k === "saree") return ["top", "bottom"];
    if (k === "under") return ["under"]; if (k === "shoes") return ["shoes"]; if (k === "hair") return ["hair"];
    if (k === "acc") return it.sub && it.sub !== "other" && it.sub !== "neck" && it.sub !== "wrist" && it.sub !== "hand" ? ["acc:" + it.sub] : [];
    return [];
  }
  function clash(a, b) { var A = slotsOf(a), B = slotsOf(b); return A.some(function (s) { return B.indexOf(s) >= 0; }); }
  function pieceSlots(pc) {    // a wardrobe outfit piece (as 👠 Fashion Studio counts them)
    if (pc.kind === "glb") return pc.part === "shoes" ? ["shoes"] : pc.fit === "bra" ? ["top"] : pc.fit === "brief" ? ["bottom"] : pc.only === "top" ? ["top"] : pc.only === "bottom" ? ["bottom"] : ["top", "bottom"];
    if (pc.kind === "top" || pc.kind === "bikiniTop" || pc.kind === "sash") return ["top"];
    if (pc.kind === "bottom" || pc.kind === "skirt" || pc.kind === "bikiniBottom") return ["bottom"];
    if (pc.kind === "shoes") return ["shoes"];
    return [];
  }
  // how a foreign item goes on: fitted by 05d (shoes, uploaded clothes), moved with the bones (clothes from a body), held by a bone
  function wayOf(it) {
    if (it.kind === "shoes") return "glb";
    if (K(it.kind).cloth) return it.up ? "glb" : "fit";
    return "bone";
  }

  /* ---------------- 👗 the wardrobe: the outfit, with what the inventory covers ---------------- */
  var origDress = null;
  function hookDress() {
    var W = LVS.Wardrobe; if (!W || origDress || !W.dress) return;
    origDress = W.dress;
    W.dress = function (rig, j, outfit) {
      var o2 = outfit;
      try { o2 = withItems(rig, outfit); } catch (e) { warn("dress", e); o2 = outfit; }
      var r = origDress.call(W, rig, j, o2);
      if (o2 !== outfit && rig._outfit === o2) rig._outfit = outfit;
      return r;
    };
  }
  function wornOn(c) {
    var list = itemsOf(c.id).filter(function (e) { return e.w.on; }), kid = childCtx(c);
    return list.filter(function (e) { return !(kid && adultOnly(e.it)) && e.it.kind !== "body" && e.it.kind !== "ignore"; });
  }
  function isOwn(it, c) { return !!(it.own && it.own.c === c.id); }
  function withItems(rig, outfit) {
    if (!outfit || !outfit.pieces) return outfit;
    var c = ctxOf(rig); if (!c) return outfit;
    var worn = wornOn(c), kid = childCtx(c); if (!worn.length) return outfit;
    var cover = {}, add = [];
    worn.forEach(function (e) {
      if (isOwn(e.it, c) && !meshByKey(rig, e.it.own.key)) return;
      if (K(e.it.kind).cloth || e.it.kind === "shoes") slotsOf(e.it).forEach(function (s) { cover[s] = 1; });
      if (!isOwn(e.it, c) && wayOf(e.it) === "glb") add.push({ kind: "glb", src: "inv:" + e.it.id, part: e.it.kind === "shoes" ? "shoes" : "garment", name: e.it.name, _item: "inv:" + e.it.id });
    });
    // 🛡 a child's outfit is never taken off for an item: it goes over it
    // a covered piece is left as an empty place, so every piece keeps its number (the clothes made point back to it)
    var off = 0, keep = outfit.pieces.map(function (pc) { var s = pieceSlots(pc); if (kid || !s.length || !s.some(function (x) { return cover[x]; })) return pc; off++; return { kind: "none", invOff: 1 }; });
    if (!add.length && !off) return outfit;
    return Object.assign({}, outfit, { pieces: keep.concat(add) });
  }
  var EMPTY = { name: "own clothes", pieces: [], invEmpty: true };
  // 🛡 a child's base clothes: their own outfit (a resident's first), else a T-shirt & shorts
  var KID_BASE = { name: "T-shirt & shorts", pieces: [
    { kind: "top", style: "tee", neck: "crew", sleeve: 0.3, hem: -0.05, fit: 0.014, fabric: "cotton", color: 0x3a7bd5, color2: 0xffffff, print: 1 },
    { kind: "bottom", style: "plain", waist: 0.7, leg: 0.42, fit: 0.022, fabric: "cotton", color: 0x2d3a4a },
    { kind: "shoes", style: "sneaker", color: 0xf0f0ee, color2: 0xd23a3a }] };
  function kidBase(c) {
    var o = c.rig._outfit;
    if (o && o.pieces && o.pieces.some(function (pc) { var s = pieceSlots(pc); return s.indexOf("top") >= 0; }) && o.pieces.some(function (pc) { return pieceSlots(pc).indexOf("bottom") >= 0; })) return o;
    var id = c.person ? "res-" + c.person.id : c.src && c.src.userData.charId, L = LVS.Wardrobe.OUTFITS;
    for (var i = 0; i < L.length; i++) if (L[i].who && L[i].who === id && L[i].pieces && L[i].pieces.length) return L[i];
    return KID_BASE;
  }
  function hasBase(c) { var o = c.rig._outfit; return !!(o && o.pieces && o.pieces.some(function (pc) { return pieceSlots(pc).indexOf("top") >= 0; }) && o.pieces.some(function (pc) { return pieceSlots(pc).indexOf("bottom") >= 0; })); }

  /* ---------------- applying a character's inventory to their body ---------------- */
  function sigOf(c) {
    var r = charRec(c.id); if (!r) return "";
    return JSON.stringify([r.list.map(function (w) { var it = data().items[w.id]; return [w.id, !!w.on, it && it.kind, it && it.sub]; }), r.hide, childCtx(c)]);
  }
  function apply(c, force) {
    var rig = c.rig, sig = sigOf(c);
    if (!force && rig._invSig === sig && rig._invGen === rig._clothGen) return;
    if (!sig && !rig._invSig) return;
    rig._invSig = sig;
    var r = charRec(c.id) || { list: [], hide: [] }, kid = childCtx(c), d = data();
    var worn = wornOn(c), wornIds = {}; worn.forEach(function (e) { wornIds[e.it.id] = 1; });
    // 1. this model's own parts: shown when worn, hidden when off or ignored
    var touched = rig._invOwn || (rig._invOwn = {});
    var seen = {};
    r.list.forEach(function (w) {
      var it = d.items[w.id]; if (!it || !isOwn(it, c)) return;
      var m = meshByKey(rig, it.own.key); if (!m) return;
      seen[it.own.key] = 1; touched[it.own.key] = 1;
      var on = !!wornIds[it.id] || it.kind === "body";
      // 🛡 a child's own clothes come off only with their base outfit on in their place
      if (!on && kid && (K(it.kind).cloth) && !hasBase(c)) { needBase(c); on = !hasBase(c); }
      m.visible = on; m.userData.invItem = it.id;
    });
    r.hide.forEach(function (key) { var m = meshByKey(rig, key); if (m) { m.visible = false; seen[key] = 1; touched[key] = 1; } });
    Object.keys(touched).forEach(function (key) { if (!seen[key]) { var m = meshByKey(rig, key); if (m) m.visible = true; delete touched[key]; } });
    // 2. items from other bodies: fitted or held by a bone (made once per body)
    var mine = rig._invMeshes || (rig._invMeshes = {});
    Object.keys(mine).forEach(function (id) {
      if (wornIds[id] && mine[id].sig === mkSig(d.items[id])) return;
      var o = mine[id].mesh; if (o && o.parent) o.parent.remove(o);
      if (o && o.geometry) o.geometry.dispose();
      delete mine[id];
    });
    worn.forEach(function (e) {
      var it = e.it; if (isOwn(it, c) || mine[it.id] || wayOf(it) === "glb") return;
      mine[it.id] = { sig: mkSig(it), mesh: null, pending: true };
      source(it).then(function (s) {
        var cur = mine[it.id]; if (!cur || !cur.pending || rig._invMeshes !== mine) return;
        cur.pending = false;
        try { cur.mesh = wayOf(it) === "fit" ? fitCloth(c, s, it) : attach(c, s, it); } catch (er) { warn("couldn't put " + it.name + " on", er); }
      }).catch(function (er) { warn("couldn't load " + it.name, er); delete mine[it.id]; });
    });
    // 3. the outfit without what the inventory covers, with the shoes and uploaded clothes it fits
    var dsig = JSON.stringify(worn.filter(function (e) { return (K(e.it.kind).cloth || e.it.kind === "shoes"); }).map(function (e) { return [e.it.id, e.it.kind, isOwn(e.it, c)]; }));
    if (rig._invDress !== dsig) {
      var had = rig._invDress !== undefined || dsig !== "[]";
      rig._invDress = dsig;
      if (had && c.joints) {
        var o = rig._outfit, needs = worn.some(function (e) { return !isOwn(e.it, c) && wayOf(e.it) === "glb"; });
        try {
          if (o && o.pieces) LVS.Wardrobe.dress(rig, c.joints, o);
          else if (needs) LVS.Wardrobe.dress(rig, c.joints, EMPTY);
          else if (o === EMPTY || (o && o.invEmpty)) LVS.Wardrobe.removeCloth(rig);
        } catch (er) { warn("dress", er); }
      }
    }
    rig._invGen = rig._clothGen;
  }
  function mkSig(it) { return it ? [it.kind, it.sub, it.file, it.mesh].join("|") : ""; }
  function needBase(c) {
    if (hasBase(c)) return;
    try { LVS.Wardrobe.dress(c.rig, c.joints, kidBase(c)); } catch (e) { warn("child's base outfit", e); }
  }
  var scanT = 0, askedNow = {};
  function scan() {
    var s = S(); if (!s || !s.scene) return;
    hookDress();
    people().forEach(function (c) {
      var r = charRec(c.id);
      if (r) { if (!r.name && c.name) { r.name = c.name; commit(); } try { apply(c); } catch (e) { warn("apply", e); } }
      // "Ask me later": asked again once per visit
      if (r && !askedNow[c.id] && !dlg && r.asked && r.asked[sigModel(c)] === "later") { askedNow[c.id] = 1; setTimeout(function () { sortParts(c.id, true); }, 800); }
    });
  }

  /* ---------------- the sort dialog ---------------- */
  function sigModel(c) { var ud = (c.src && c.src.userData) || {}; return (ud.fileName || ud.srcUrl || "model") + "|" + (ud.fileBytes || 0); }
  var dlg = null;
  function overlay() {
    var w = document.createElement("div"); w.id = "inv-overlay";
    w.style.cssText = "position:fixed;inset:0;z-index:9100;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.5);padding:8px;box-sizing:border-box;";
    ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "keyup", "keydown", "wheel"].forEach(function (ev) { w.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    document.body.appendChild(w);
    return w;
  }
  var BTN = "min-height:40px;margin:3px;padding:8px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.25);background:rgba(60,56,84,0.95);color:#fff;font:600 13px system-ui;cursor:pointer;";
  var SEL = "min-height:40px;padding:6px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:#2a2638;color:#fff;font:13px system-ui;max-width:100%;";
  function kindOptions(cur, kid) {
    return KINDS.filter(function (k) { return !(kid && k.adult); }).map(function (k) {
      if (k.k !== "acc") return '<option value="' + k.k + '"' + (cur.kind === k.k ? " selected" : "") + ">" + k.icon + " " + k.name + "</option>";
      return Object.keys(SUBS).map(function (s) { return '<option value="acc:' + s + '"' + (cur.kind === "acc" && (cur.sub || "other") === s ? " selected" : "") + ">👓 Accessory: " + SUBS[s].replace(/^\S+\s/, "") + "</option>"; }).join("");
    }).join("");
  }
  // rows: [{name, guess:{kind, sub}, pic, extra}]; done(rows with .kind/.sub) | later | never
  function dialog(title, intro, rows, kid, done) {
    if (dlg) { try { dlg.close("later"); } catch (e) {} }
    var w = overlay(), card = document.createElement("div");
    card.id = "inv-sort"; card.setAttribute("role", "dialog");
    card.style.cssText = "width:min(620px,100%);max-height:calc(100vh - 16px);display:flex;flex-direction:column;box-sizing:border-box;padding:10px 12px;border-radius:16px;background:rgba(18,16,28,0.98);border:1px solid rgba(255,255,255,0.2);color:#fff;font:13px/1.35 system-ui;box-shadow:0 10px 30px rgba(0,0,0,0.55);";
    w.appendChild(card);
    var bodyRows = rows.filter(function (r) { return r.guess.kind === "body"; }), main = rows.filter(function (r) { return r.guess.kind !== "body"; });
    var row = function (r) {
      var i = rows.indexOf(r);
      return '<div class="inv-row" data-i="' + i + '" style="display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px solid rgba(255,255,255,0.08)">' +
        (r.pic ? '<img src="' + r.pic + '" width="56" height="56" style="flex:0 0 56px;border-radius:10px;background:#2a2638" alt="">' : '<span style="flex:0 0 56px;height:56px;border-radius:10px;background:#2a2638;display:inline-block"></span>') +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(r.full || r.name) + '"><b>' + esc(r.name) + '</b>' + (r.extra ? '<br><span style="opacity:.6;font-size:11px">' + esc(r.extra) + "</span>" : "") + "</span>" +
        '<select data-i="' + i + '" style="' + SEL + 'flex:0 1 210px">' + kindOptions(r.guess, kid) + "</select></div>";
    };
    var h = '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:15px;flex:1">' + esc(title) + '</b><button type="button" data-a="later" style="' + BTN + 'min-height:34px;padding:4px 10px" title="Ask me later">✕</button></div>' +
      '<div style="opacity:.75;font-size:12px;margin:2px 0 4px">' + intro + "</div>" +
      '<div style="overflow:auto;flex:1;min-height:60px">' + main.map(row).join("") +
      (bodyRows.length ? '<details style="margin-top:4px"><summary style="cursor:pointer;padding:8px 0;font-weight:600">🧍 Looks like part of the body (' + bodyRows.length + ")</summary>" + bodyRows.map(row).join("") + "</details>" : "") + "</div>" +
      '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:6px;border-top:1px solid rgba(255,255,255,.15);padding-top:6px">' +
      '<button type="button" data-a="save" style="' + BTN + 'flex:1 1 120px;border:none;background:linear-gradient(90deg,#2a9d5c,#3cc47c)">✔ Save</button>' +
      '<button type="button" data-a="later" style="' + BTN + 'flex:1 1 100px">Ask me later</button>' +
      '<button type="button" data-a="never" style="' + BTN + 'flex:1 1 100px">Don\'t ask for this model</button></div>';
    card.innerHTML = h;
    var close = function (how) {
      if (!dlg || dlg.w !== w) return;
      dlg = null; if (w.parentNode) w.parentNode.removeChild(w);
      if (how === "save") {
        Array.prototype.forEach.call(card.querySelectorAll("select[data-i]"), function (s) { var r = rows[+s.dataset.i], v = s.value.split(":"); r.kind = v[0]; r.sub = v[1] || null; });
      }
      done(how, rows);
    };
    card.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (b) close(b.dataset.a); });
    w.addEventListener("click", function (e) { if (e.target === w) close("later"); });
    dlg = { w: w, close: close };
    return dlg;
  }
  // sort a character's parts (from 👥 Cast's load, or 🔍 in the inventory)
  function sortParts(id, auto) {
    var c = ctxById(id);
    if (!c) { if (!auto) toast("That character isn't in the city right now"); return false; }
    var r = charRec(id, true); if (c.name && !r.name) r.name = c.name;
    var all = candidates(c), d = data(), known = {};
    r.list.forEach(function (w) { var it = d.items[w.id]; if (it && isOwn(it, c)) known[it.own.key] = 1; });
    (r.body || []).forEach(function (k) { known[k] = 1; }); r.hide.forEach(function (k) { known[k] = 1; });
    var list = auto ? all.filter(function (p) { return !known[p.key]; }) : all;
    if (!list.length) { if (!auto) toast("No separate parts: everything is " + (c.name || "this character") + "'s body", 2200); return false; }
    var kid = childCtx(c);
    var cur = {}; r.list.forEach(function (w) { var it = d.items[w.id]; if (it && isOwn(it, c)) cur[it.own.key] = { kind: it.kind, sub: it.sub }; });
    r.hide.forEach(function (k) { cur[k] = { kind: "ignore" }; }); (r.body || []).forEach(function (k) { cur[k] = { kind: "body" }; });
    var rows = list.map(function (p) {
      var g = cur[p.key] || p.guess; if (kid && K(g.kind).adult) g = { kind: "body" };
      return { name: p.name, full: meshWords(p.mesh), guess: g, pic: thumb(p.mesh.geometry, p.mesh.material), extra: (p.linked ? "skinned" : "separate") + " · " + p.n + " points", p: p };
    });
    dialog("🎒 Sort " + (c.name || "this model") + "'s parts", "These parts are not the body. What is each one? Clothes, shoes, hair and accessories go in " + esc(c.name || "their") + "'s 🎒 inventory, worn as they came.", rows, kid, function (how, rr) {
      var sg = sigModel(c);
      if (how === "later") { r.asked[sg] = "later"; askedNow[id] = 1; commit(); return; }
      if (how === "never") { r.asked[sg] = "never"; commit(); return; }
      r.asked[sg] = "done";
      saveSorted(c, rr.map(function (x) { return { p: x.p, kind: x.kind, sub: x.sub, name: x.name, pic: x.pic }; }));
    });
    return true;
  }
  function saveSorted(c, rows) {
    var r = charRec(c.id, true), d = data(), kid = childCtx(c), jobs = [];
    r.body = r.body || [];
    rows.forEach(function (x) {
      var key = x.p.key;
      // forget what this part was before
      r.list = r.list.filter(function (w) { var it = d.items[w.id]; if (it && isOwn(it, c) && it.own.key === key) { delete d.items[w.id]; return false; } return true; });
      r.hide = r.hide.filter(function (k) { return k !== key; }); r.body = r.body.filter(function (k) { return k !== key; });
      if (x.kind === "ignore") { r.hide.push(key); return; }
      if (x.kind === "body") { r.body.push(key); return; }
      if (kid && K(x.kind).adult) { r.body.push(key); return; }
      var it = { id: uid("i"), name: x.name, kind: x.kind, sub: x.kind === "acc" ? x.sub || "other" : null, own: { c: c.id, key: key }, from: c.id, at: Date.now(), thumb: x.pic || "", fname: meshWords(x.p.mesh) };
      if (adultOnly(it)) it.adult = true;
      d.items[it.id] = it;
      // the same kind already worn: this one (as it came) wins, the other comes off
      r.list.forEach(function (w) { var o = d.items[w.id]; if (w.on && o && clash(o, it) && !isOwn(o, c)) w.on = false; });
      r.list.push({ id: it.id, on: true });
      jobs.push(extract(c, x.p.mesh).then(function (rec) { return putFile(rec).then(function () { var cur = data().items[it.id]; if (cur) { cur.file = rec.id; commit(); } }); }).catch(function (e) { warn("couldn't keep " + it.name, e); }));
    });
    commit(); apply(c, true); render();
    var n = rows.filter(function (x) { return x.kind !== "body" && x.kind !== "ignore"; }).length;
    toast(n ? "🎒 " + n + " item" + (n > 1 ? "s" : "") + " in " + (c.name || "their") + "'s inventory" : "Saved", 2000);
    return Promise.all(jobs);
  }

  /* ---------------- ⬆ an upload into a character's inventory ---------------- */
  function addUpload(file, id, opt) {
    opt = opt || {};
    if (!file) return Promise.reject(new Error("no file"));
    if (!/\.(glb|gltf)$/i.test(file.name || "") && file.type !== "model/gltf-binary") { toast("Choose a .glb or .gltf file"); return Promise.reject(new Error("not a glb")); }
    var fid = uid("u"), kid = isChild(id), base = (file.name || "object").replace(/\.(glb|gltf)$/i, "").replace(/[_-]+/g, " ").slice(0, 28);
    toast("Reading " + base + "…", 2000);
    return putFile({ id: fid, type: "glb", blob: file, name: file.name || "", bytes: file.size || 0, at: Date.now() }).then(function () { return readUpload(fid); }).then(function (U) {
      var rows = [];
      U.meshes.forEach(function (o, i) {
        if (i === U.body) return;
        var w = meshWords(o), gs = null;
        if (U.body >= 0) { var fake = { geometry: U.geos[i], material: o.material, name: o.name, userData: o.userData }; gs = guess(fake, { geometry: U.geos[U.body], material: U.meshes[U.body].material }, w); }
        else { var k = byName(w) || (U.meshes.length === 1 ? byName(words(base)) : null); gs = k === "acc" ? { kind: "acc", sub: accSub(w + " " + words(base)) } : { kind: k || opt.kind || "top", sub: null }; if (!k && opt.kind) gs.kind = opt.kind; }
        if (kid && K(gs.kind).adult) gs = { kind: "ignore" };
        var nm = (o.name || [].concat(o.material)[0] && [].concat(o.material)[0].name || "").replace(/_/g, " ").trim();
        if (!nm || /^(object|mesh|material|mat|obj|geometry|geom|node|primitive|untitled|default)?[\s\d]*$/i.test(nm)) nm = U.meshes.length - (U.body >= 0 ? 1 : 0) > 1 ? base + " " + (i + 1) : base;
        rows.push({ name: nm.slice(0, 28), full: w, guess: gs, pic: thumb(U.geos[i], o.material), extra: (o.isSkinnedMesh ? "rigged" : "plain") + " · " + U.geos[i].attributes.position.count + " points" + (o.morphTargetDictionary ? " · shape keys" : ""), mesh: i });
      });
      if (!rows.length) throw new Error("only a body in the file: load it in 👥 Cast to play it");
      var finish = function (rr) {
        var r = charRec(id, true), d = data(), n = 0, refused = 0;
        if (!r.name) r.name = nameOf(id);
        rr.forEach(function (x) {
          if (x.kind === "ignore" || x.kind === "body") return;
          var it = { id: uid("i"), name: x.name, kind: x.kind, sub: x.kind === "acc" ? x.sub || "other" : null, file: fid, mesh: x.mesh, up: true, from: "upload", at: Date.now(), thumb: x.pic || "", fname: words(base) + " " + (x.full || "") };
          if (adultOnly(it)) it.adult = true;
          if (kid && adultOnly(it)) { refused++; return; }
          d.items[it.id] = it; n++;
          r.list.forEach(function (w) { var o = d.items[w.id]; if (w.on && o && clash(o, it)) w.on = false; });
          r.list.push({ id: it.id, on: true });
        });
        commit(); render();
        if (refused) toast("🛡 " + refused + " item" + (refused > 1 ? "s are" : " is") + " only for grown-ups: not given to a child", 2600);
        else toast(n ? "🎒 Added to " + nameOf(id) + "'s inventory" : "Nothing added", 2000);
        if (!n && !fileUsed(fid)) delFile(fid);
        return n;
      };
      if (rows.length === 1 && opt.quick) return finish([{ kind: rows[0].guess.kind, sub: rows[0].guess.sub, name: rows[0].name, mesh: rows[0].mesh, pic: rows[0].pic, full: rows[0].full }]);
      return new Promise(function (res) {
        dialog("🎒 Sort " + base, "What is each part of this file? It goes in " + esc(nameOf(id)) + "'s 🎒 inventory.", rows, kid, function (how, rr) {
          if (how !== "save") { if (!fileUsed(fid)) delFile(fid); res(0); return; }
          res(finish(rr));
        });
      });
    }).catch(function (e) { toast("Couldn't add it: " + (e && e.message || e), 2600); if (!fileUsed(fid)) delFile(fid); return 0; });
  }

  /* ---------------- wear, give, share ---------------- */
  function wear(id, itemId, on) {
    var r = charRec(id), d = data(), it = d.items[itemId]; if (!r || !it) return false;
    var w = r.list.filter(function (x) { return x.id === itemId; })[0]; if (!w) return false;
    if (on && isChild(id) && adultOnly(it)) { toast("🛡 Only for grown-ups", 2000); return false; }
    if (on) r.list.forEach(function (x) { var o = d.items[x.id]; if (x !== w && x.on && o && clash(o, it)) x.on = false; });
    // 🛡 a child's own clothing comes off only over their base outfit
    if (!on && isChild(id) && K(it.kind).cloth && it.own && it.own.c === id) {
      var c = ctxById(id);
      if (c) { needBase(c); if (!hasBase(c)) { toast("Children stay dressed", 1800); return false; } }
    }
    w.on = !!on; commit();
    var c2 = ctxById(id); if (c2) apply(c2, true);
    render();
    return true;
  }
  function copyItem(it) { var n = JSON.parse(JSON.stringify(it)); n.id = uid("i"); n.at = Date.now(); return n; }
  function giveTo(itemId, fromId, toId, move) {
    var d = data(), it = d.items[itemId]; if (!it || fromId === toId) return false;
    if (isChild(toId) && adultOnly(it)) { toast("🛡 " + esc(it.name) + " is only for grown-ups: it can't go to a child", 2600); return false; }
    if (!it.file) { toast("Still keeping " + it.name + "… try again in a moment"); return false; }
    var n = copyItem(it); d.items[n.id] = n;
    var to = charRec(toId, true); if (!to.name) to.name = nameOf(toId);
    to.list.forEach(function (w) { var o = d.items[w.id]; if (w.on && o && clash(o, n)) w.on = false; });
    to.list.push({ id: n.id, on: true });
    if (move) drop(fromId, itemId, true);
    commit();
    var c = ctxById(toId); if (c) apply(c, true);
    var c0 = ctxById(fromId); if (c0) apply(c0, true);
    render();
    toast((move ? "🎁 Moved to " : "🎁 Given to ") + nameOf(toId), 1800);
    return n.id;
  }
  // out of a character's inventory (a part of their own model is then hidden if it was moved away)
  function drop(id, itemId, moved) {
    var r = charRec(id), d = data(), it = d.items[itemId]; if (!r) return;
    r.list = r.list.filter(function (w) { return w.id !== itemId; });
    if (it && it.own && it.own.c === id && moved) r.hide.push(it.own.key);
    if (it) { delete d.items[itemId]; if (it.file && !fileUsed(it.file)) delFile(it.file); }
    commit();
  }
  function sharedList() { try { return JSON.parse(localStorage.getItem("lvs-fashion-items") || "[]") || []; } catch (e) { return []; } }
  function toShared(itemId, fromId, move) {
    var d = data(), it = d.items[itemId]; if (!it) return false;
    if (!(K(it.kind).cloth || it.kind === "shoes")) { toast("Only clothes and shoes go in the shared wardrobe", 2200); return false; }
    if (!it.file) { toast("Still keeping " + it.name + "… try again in a moment"); return false; }
    var n = copyItem(it); n.shared = true; delete n.own; d.items[n.id] = n;
    var L = sharedList(); L.push({ id: "v" + n.id, name: it.name, kind: it.kind === "shoes" ? "shoes" : "garment", src: "inv:" + n.id });
    try { localStorage.setItem("lvs-fashion-items", JSON.stringify(L)); } catch (e) { toast("Couldn't save: storage full"); return false; }
    if (move) drop(fromId, itemId, true);
    commit(); var c = ctxById(fromId); if (c) apply(c, true);
    render(); toast("📤 In the shared wardrobe (👠 Fashion Studio)", 2000);
    return true;
  }
  function fromShared(entry, toId, move) {
    var kid = isChild(toId), d = data();
    var done = function (it) {
      if (kid && adultOnly(it)) { toast("🛡 Only for grown-ups: it can't go to a child", 2400); return false; }
      d.items[it.id] = it;
      var to = charRec(toId, true); if (!to.name) to.name = nameOf(toId);
      to.list.forEach(function (w) { var o = d.items[w.id]; if (w.on && o && clash(o, it)) w.on = false; });
      to.list.push({ id: it.id, on: true });
      if (move) { var L = sharedList().filter(function (f) { return f.id !== entry.id; }); try { localStorage.setItem("lvs-fashion-items", JSON.stringify(L)); } catch (e) {} }
      commit(); var c = ctxById(toId); if (c) apply(c, true);
      render(); toast("📥 In " + nameOf(toId) + "'s inventory", 1800);
      return true;
    };
    var m = /^inv:(.+)$/.exec(entry.src || "");
    if (m) { var src = d.items[m[1]]; if (!src) { toast("That item is no longer on this device"); return Promise.resolve(false); } var n = copyItem(src); delete n.shared; return Promise.resolve(done(n)); }
    if (!LVS.FashionStudio || !LVS.FashionStudio.fileUrl) return Promise.resolve(false);
    return LVS.FashionStudio.fileUrl(entry.id).then(function (u) { return fetch(u); }).then(function (r) { return r.blob(); }).then(function (b) {
      var fid = uid("u");
      return putFile({ id: fid, type: "glb", blob: b, name: entry.name + ".glb", bytes: b.size, at: Date.now() }).then(function () {
        var it = { id: uid("i"), name: entry.name, kind: entry.kind === "shoes" ? "shoes" : byName(words(entry.name)) || "top", sub: null, file: fid, mesh: 0, up: true, from: "shared", at: Date.now(), fname: words(entry.name) };
        if (it.kind === "acc" || it.kind === "hair" || it.kind === "body") it.kind = "top";
        if (adultOnly(it)) it.adult = true;
        return readUpload(fid).then(function (U) { it.thumb = thumb(U.geos[0], U.meshes[0].material); }).catch(function () {}).then(function () { var ok = done(it); if (!ok && !fileUsed(fid)) delFile(fid); return ok; });
      });
    }).catch(function (e) { toast("Couldn't copy it: " + (e && e.message || e)); return false; });
  }

  /* ---------------- 🎒 the panel ---------------- */
  var panel = null, who = null, menuFor = null, fileInp = null, showShared = false;
  function choices() {
    var out = [], seen = {};
    people().forEach(function (c) { if (seen[c.id]) return; seen[c.id] = 1; out.push({ id: c.id, name: (c.kind === "player" ? "You: " : "") + (c.name || c.id) }); });
    var d = data(); Object.keys(d.chars).forEach(function (id) { if (!seen[id] && d.chars[id].list && d.chars[id].list.length) { seen[id] = 1; out.push({ id: id, name: d.chars[id].name || id }); } });
    return out;
  }
  function open(id) {
    if (!id) { var c0 = people().filter(function (c) { return c.kind === "player"; })[0]; id = c0 ? c0.id : who; }
    if (!id) { toast("Play as a character first"); return; }
    who = id; menuFor = null;
    if (!panel) {
      panel = document.createElement("div"); panel.id = "inv-panel";
      panel.style.cssText = "position:fixed;top:12px;right:12px;width:min(400px,94vw);max-height:calc(100vh - 24px);overflow:auto;z-index:2600;background:rgba(18,16,28,0.96);color:#fff;" +
        "border:1px solid rgba(255,255,255,0.18);border-radius:16px;padding:10px 12px;font:13px/1.35 system-ui;box-sizing:border-box;box-shadow:0 8px 24px rgba(0,0,0,0.45);";
      ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel", "keydown", "keyup"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
      panel.addEventListener("click", onClick);
      panel.addEventListener("change", onChange);
      document.body.appendChild(panel);
      fileInp = document.createElement("input"); fileInp.type = "file"; fileInp.style.display = "none"; fileInp.id = "inv-file";
      // (no type filter: phones often grey out .glb; the name is checked once picked)
      fileInp.onchange = function () { var f = fileInp.files && fileInp.files[0]; fileInp.value = ""; if (f) addUpload(f, who); };
      document.body.appendChild(fileInp);
    }
    panel.style.display = "block";
    render();
  }
  function close() { if (panel) panel.style.display = "none"; menuFor = null; }
  function isOpen() { return !!(panel && panel.style.display !== "none"); }
  function sw(on) {
    return '<span style="display:inline-flex;align-items:center;width:46px;height:26px;border-radius:13px;background:' + (on ? "#2a9d5c" : "rgba(255,255,255,.18)") + ';position:relative;vertical-align:middle">' +
      '<span style="position:absolute;top:3px;left:' + (on ? 23 : 3) + 'px;width:20px;height:20px;border-radius:50%;background:#fff"></span></span>';
  }
  function render() {
    if (!panel || panel.style.display === "none") return;
    var id = who, kid = isChild(id), list = itemsOf(id), r = charRec(id), sc = panel.scrollTop, c = ctxById(id);
    var h = '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="font-size:15px;flex:1">🎒 Inventory</b>' +
      '<button type="button" data-a="close" style="' + BTN + 'min-height:36px;padding:4px 12px" title="Close">✕</button></div>';
    h += '<select data-a="who" style="' + SEL + 'width:100%;margin-bottom:6px">' + choices().map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === id ? " selected" : "") + ">" + esc(o.name) + "</option>"; }).join("") + "</select>";
    if (kid) h += '<div style="font-size:11px;opacity:.75;margin-bottom:4px">🛡 A child: only items for children, worn over their own clothes.</div>';
    if (!list.length) h += '<div style="opacity:.75;margin:8px 0">Nothing yet. ' + (c ? "Sort this model's parts, or add a 3D object." : "This character isn't in the city right now.") + "</div>";
    var order = KINDS.map(function (k) { return k.k; });
    list.slice().sort(function (a, b) { return order.indexOf(a.it.kind) - order.indexOf(b.it.kind); }).forEach(function (e) {
      var it = e.it, k = K(it.kind), on = !!e.w.on, lock = kid && adultOnly(it);
      h += '<div style="border-top:1px solid rgba(255,255,255,.08);padding:5px 0">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        (it.thumb ? '<img src="' + it.thumb + '" width="48" height="48" style="flex:0 0 48px;border-radius:10px;background:#2a2638" alt="">' : '<span style="flex:0 0 48px;height:48px;border-radius:10px;background:#2a2638;display:flex;align-items:center;justify-content:center;font-size:22px">' + k.icon + "</span>") +
        '<span style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + k.icon + " " + esc(it.name) + "</b>" +
        '<span style="opacity:.6;font-size:11px">' + (it.kind === "acc" ? esc((SUBS[it.sub] || "accessory").replace(/^\S+\s/, "")) : esc(k.name)) + (it.own && it.own.c === id ? " · its own" : it.from && it.from !== id ? " · from " + esc(it.from === "upload" ? "a file" : it.from === "shared" ? "the shared wardrobe" : nameOf(it.from)) : "") + (adultOnly(it) ? " · 🔞" : "") + "</span></span>" +
        '<button type="button" data-a="wear" data-i="' + it.id + '" style="' + BTN + 'padding:6px 8px;display:flex;align-items:center;gap:6px"' + (lock ? " disabled" : "") + ' title="Wear on / off">' + sw(on && !lock) + '<span style="min-width:28px">' + (on && !lock ? "On" : "Off") + "</span></button>" +
        '<button type="button" data-a="menu" data-i="' + it.id + '" style="' + BTN + 'padding:6px 10px" title="More">⋯</button></div>';
      if (menuFor === it.id) {
        var others = choices().filter(function (o) { return o.id !== id; });
        h += '<div style="margin:4px 0 2px 56px;display:flex;flex-wrap:wrap;gap:2px;align-items:center">' +
          '<select data-a="kind" data-i="' + it.id + '" style="' + SEL + 'flex:1 1 180px">' + kindOptions({ kind: it.kind, sub: it.sub }, kid).replace(/<option value="(body|ignore)"[^<]*<\/option>/g, "") + "</select>" +
          '<input data-a="name" data-i="' + it.id + '" value="' + esc(it.name) + '" maxlength="28" style="' + SEL + 'flex:1 1 120px">' +
          (others.length ? '<select data-a="give" data-i="' + it.id + '" style="' + SEL + 'flex:1 1 180px"><option value="">🎁 Give to…</option>' + others.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.name) + "</option>"; }).join("") + "</select>" +
            '<label style="font-size:12px;display:flex;align-items:center;gap:4px;min-height:40px"><input type="checkbox" data-a="movechk"' + (moveMode ? " checked" : "") + '> move (not copy)</label>' : "") +
          ((k.cloth || it.kind === "shoes") ? '<button type="button" data-a="toshared" data-i="' + it.id + '" style="' + BTN + '">📤 To shared wardrobe</button>' : "") +
          '<button type="button" data-a="del" data-i="' + it.id + '" style="' + BTN + '">🗑 Remove</button></div>';
      }
      h += "</div>";
    });
    if (r && r.hide && r.hide.length) h += '<div style="margin-top:6px;font-size:12px;opacity:.8">🗑 ' + r.hide.length + ' hidden part' + (r.hide.length > 1 ? "s" : "") + ' <button type="button" data-a="unhide" style="' + BTN + 'min-height:32px;padding:3px 8px">Show again</button></div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:2px;margin-top:8px;border-top:1px solid rgba(255,255,255,.15);padding-top:6px">' +
      '<button type="button" data-a="add" style="' + BTN + 'flex:1 1 140px;border:none;background:#5ce1ff;color:#111">⬆ Add 3D object</button>' +
      (c ? '<button type="button" data-a="sort" style="' + BTN + 'flex:1 1 140px">🔍 Sort this model\'s parts</button>' : "") +
      '<button type="button" data-a="shared" style="' + BTN + 'flex:1 1 140px">👠 Shared wardrobe ' + (showShared ? "▴" : "▾") + "</button></div>";
    if (showShared) {
      var L = sharedList();
      h += '<div style="font-size:11px;opacity:.7;margin:4px 0">👠 Fashion Studio\'s uploads, for everyone. Copy one into ' + esc(nameOf(id)) + "'s inventory:</div>";
      if (!L.length) h += '<div style="opacity:.7">Empty.</div>';
      L.forEach(function (f) {
        h += '<div style="display:flex;align-items:center;gap:6px;padding:3px 0"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (f.kind === "shoes" ? "👟 " : "👕 ") + esc(f.name) + "</span>" +
          '<button type="button" data-a="fromshared" data-f="' + esc(f.id) + '" style="' + BTN + 'padding:5px 10px">📥 Copy here</button>' +
          '<button type="button" data-a="fromshared" data-move="1" data-f="' + esc(f.id) + '" style="' + BTN + 'padding:5px 10px">Move</button></div>';
      });
    }
    panel.innerHTML = h;
    panel.scrollTop = sc;
  }
  var moveMode = false;
  function onClick(e) {
    var b = e.target.closest("[data-a]"); if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
    var a = b.dataset.a, iid = b.dataset.i;
    if (a === "close") { close(); return; }
    if (a === "wear") { var w = charRec(who).list.filter(function (x) { return x.id === iid; })[0]; if (w) wear(who, iid, !w.on); return; }
    if (a === "menu") { menuFor = menuFor === iid ? null : iid; render(); return; }
    if (a === "del") { var it = data().items[iid]; if (it && confirm("Remove " + it.name + " from this inventory?")) { drop(who, iid, false); var c = ctxById(who); if (c) apply(c, true); menuFor = null; render(); } return; }
    if (a === "toshared") { toShared(iid, who, moveMode); return; }
    if (a === "add") { if (fileInp) fileInp.click(); return; }
    if (a === "sort") { sortParts(who, false); return; }
    if (a === "shared") { showShared = !showShared; render(); return; }
    if (a === "unhide") { var r = charRec(who); if (r) { r.hide = []; commit(); var c2 = ctxById(who); if (c2) apply(c2, true); render(); } return; }
    if (a === "fromshared") { var f = sharedList().filter(function (x) { return x.id === b.dataset.f; })[0]; if (f) fromShared(f, who, !!b.dataset.move); return; }
  }
  function onChange(e) {
    var t = e.target, a = t.dataset.a, d = data();
    if (a === "who") { who = t.value; menuFor = null; render(); return; }
    if (a === "movechk") { moveMode = t.checked; return; }
    var it = d.items[t.dataset.i]; if (!it) return;
    if (a === "kind") {
      var v = t.value.split(":");
      if (isChild(who) && K(v[0]).adult) { toast("🛡 Only for grown-ups"); render(); return; }
      it.kind = v[0]; it.sub = v[0] === "acc" ? v[1] || "other" : null; if (K(it.kind).adult) it.adult = true;
      commit(); var c = ctxById(who); if (c) apply(c, true); render(); return;
    }
    if (a === "name") { it.name = t.value.trim().slice(0, 28) || it.name; commit(); return; }
    if (a === "give" && t.value) { giveTo(it.id, who, t.value, moveMode); menuFor = null; render(); }
  }

  /* ---------------- 🎒 the button, hooks ---------------- */
  var btn = null;
  function makeButton() {
    var s = S(), p = s && s.player, ok = !!(p && p.rig && !p.rig.isProcedural && p.joints && s.appMode === "game");
    if (!btn) {
      if (!ok || !LVS.State.sideButton) return;
      btn = document.createElement("button"); btn.id = "btn-inventory"; btn.type = "button"; btn.textContent = "🎒 Inventory";
      btn.style.cssText = "background:rgba(27,30,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:18px;padding:7px 14px;font:600 13px system-ui;cursor:pointer;";
      btn.onclick = function (e) { e.stopPropagation(); if (isOpen()) close(); else open(); };
      LVS.State.sideButton(btn, 1.5);
    }
    btn.style.display = ok ? "" : "none";
  }
  // 👥 Cast: a model was just loaded
  function loaded(castId) {
    var tries = 0, t = setInterval(function () {
      if (++tries > 60) { clearInterval(t); return; }
      var c = people().filter(function (x) { return x.src && x.src.userData && x.src.userData.charId === castId; })[0];
      if (!c) return;
      clearInterval(t);
      var r = charRec(c.id), sg = sigModel(c);
      if (r && r.asked && (r.asked[sg] === "never" || r.asked[sg] === "done")) return;
      sortParts(c.id, true);
    }, 500);
  }
  // 🦴 Rig Studio's header button (index.html)
  function wireStudio() {
    var b = document.getElementById("rig-inv");
    if (b && !b._inv) { b._inv = true; b.onclick = function () { open(); }; }
  }
  function init() {
    hookDress();
    setInterval(function () { try { scan(); makeButton(); wireStudio(); } catch (e) { warn("scan", e); } }, 600);
  }
  setTimeout(init, 0);

  return {
    open: open, close: close, isOpen: isOpen, wear: wear, loaded: loaded, sortParts: sortParts, addUpload: addUpload, giveTo: giveTo, toShared: toShared, fromShared: fromShared,
    items: function (id) { return itemsOf(id).map(function (e) { return Object.assign({ on: !!e.w.on }, e.it); }); },
    worn: function (id, slot) { return itemsOf(id).filter(function (e) { return e.w.on && (!slot || slotsOf(e.it).indexOf(slot) >= 0 || e.it.kind === slot); }).map(function (e) { return e.it; }); },
    charId: charId, isChild: isChild, adultOnly: adultOnly, clothSrc: clothSrc, guess: guess, KINDS: KINDS,
    _people: people, _apply: apply, _candidates: candidates, _data: data, _scan: scan, _who: function () { return who; }
  };
})();
