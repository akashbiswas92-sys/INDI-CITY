/* =====================================================================
   MODULE 5g: 💇 HAIR STUDIO — fix, trim, recolour and add hair
   (🎛 Studios → 💇 Hair Studio; for the character you play)
   ---------------------------------------------------------------------
   - The hair of the body: whatever is skinned to the head bone (hair
     meshes, and hair that is part of the body mesh — common in
     Mixamo/Meshy models). Two sliders reshape it around the head:
       Bun & hair beyond the head: 0 takes a bun (or a ponytail, a high
         top) right back to the scalp, 1 is as it was, more makes it bigger
       Volume: the whole head of hair, fuller or flatter
     "Only the back and top" (on by default) leaves the face and fringe.
   - Hairstyle: a body that comes with several (Naina, Zara, Carol) wears one of
     them, Bald, Bun, Ponytail or Open, changed any time (a bun at first).
   - Hair meshes (by name or material: hair, bun, ponytail, braid, fringe):
     show or hide each one, and tint them a colour.
   - 📌 Fix: a hair mesh that isn't skinned (it floats, or stays behind when
     the head turns) is pinned to the head bone, where it is now; a hair
     accessory (tie, scrunchie, band, clip…) is put on the hair instead
     (js/05h-inventory.js: round the ponytail's base, over the crown, above
     the ear).
   - ✋ Adjust (the same panel as the 🎒 inventory's): every hair mesh,
     pinned or loaded object and inventory hair — move, turn, tilt, twist,
     size, width, height, depth, and 📏 Length for hair (the hair below the
     scalp stretched down). Kept per character (cfg.adj, cfg.fit), put back
     on the body you play and on Cast characters walking about.
   - ➕ Load hair (or any object: a clip, flowers, a cap, glasses…) from a
     .glb/.gltf file: into the character's 🎒 inventory, fitted as there
     (hair: its cap on the crown; a hair accessory: on the hair; anything
     else: asked where it goes). Objects loaded before that (on a bone,
     moved by hand) stay, with ✋ Adjust and 🎯 Fit (into the inventory).
   - 🌬 Hair physics (LVS.HairPhysics, below): per hair object ✓ Physics,
     Stiffness, Bounce, Weight, and Wind for all; long hair lies over the
     clothes instead of under them. A 🎀 tie round a ponytail (or a clip on
     a braid) swings with the hair it holds; a band or clip on the scalp
     keeps to the head.
   Saved on this device per character (lvs-hair-<who>, files in IndexedDB).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.HairStudio = (function () {
  var st = null, panel = null, open = false, rigSeen = null, sel = null;
  var HAIR_RX = /hair|strand|bun|pony|braid|fringe|bang|plait|wig/i;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function player() { return st && st.player; }
  function rig() { var p = player(); return p && p.rig && !p.rig.isProcedural && p.rig.skeleton ? p.rig : null; }
  function who() { var p = player(); if (!p) return "none"; if (p.resident) return "res:" + p.resident.id; return "cast:" + (LVS.Cast && LVS.Cast.active ? LVS.Cast.active() : "hero"); }
  function blank() { return { k: 1, vol: 1, backOnly: true, hide: {}, tint: null, tintAmt: 0, pins: {}, items: [], style: "bun", phys: {}, adj: {}, fit: {} }; }
  function INV() { return LVS.Inventory && LVS.Inventory.adjustPanel ? LVS.Inventory : null; }
  function nameOfMesh(m) { return (m.name || "") + " " + ((m.userData && m.userData.meshName) || "") + " " + [].concat(m.material || []).map(function (q) { return (q && q.name) || ""; }).join(" "); }
  // 🎀 a hair accessory (tie, band, clip …) by its name: its kind, else null
  function accOf(m) { var I = INV(); return I ? I.hairAccOf(nameOfMesh(m)) : null; }
  // a mesh's key for its settings (a pinned mesh keeps the one it had in the model)
  function keyOfMesh(m) { return m.userData.hsKey || meshKey(m); }
  /* a body that comes with several hair styles (Naina, Zara: js/06c-cast.js): one is worn */
  var STYLE_LBL = [["bald", "🧑‍🦲 Bald"], ["bun", "🍡 Bun"], ["ponytail", "🎀 Ponytail"], ["open", "💁 Open"]];
  function styleOf(m) { var q = [].concat(m.material || [])[0]; return q && q.userData && q.userData.hairStyle; }
  function stylesOn(r) { var o = {}; meshes(r).forEach(function (m) { var k = styleOf(m); if (k) o[k] = 1; }); return o; }
  function cfg() { try { var c = JSON.parse(localStorage.getItem("lvs-hair-" + who()) || "null"); if (c) { var b = blank(); for (var k in b) if (c[k] === undefined) c[k] = b[k]; return c; } } catch (e) {} return blank(); }
  function save(c) { try { localStorage.setItem("lvs-hair-" + who(), JSON.stringify(c)); } catch (e) { toast("Couldn't save: storage full"); } }

  /* ---------------- files (IndexedDB) ---------------- */
  function db() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open("lvs-hair", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files", { keyPath: "id" }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function putFile(rec) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction("files", "readwrite"); t.objectStore("files").put(rec); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); }); }
  function getFile(id) { return db().then(function (d) { return new Promise(function (res, rej) { var q = d.transaction("files", "readonly").objectStore("files").get(id); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }); }

  /* ---------------- the head ---------------- */
  function bonesOf(r) { return r.skeleton.bones; }
  function headIndex(r) {
    var B = bonesOf(r), best = -1;
    for (var i = 0; i < B.length; i++) { var n = B[i].name.toLowerCase(); if (/head/.test(n) && !/top|end|nub/.test(n)) { best = i; break; } }
    return best;
  }
  function meshes(r) { var out = []; r.root.traverse(function (o) { if ((o.isMesh || o.isSkinnedMesh) && o.geometry && o.geometry.attributes.position && !o.userData.hairItem) out.push(o); }); return out; }
  function isHairMesh(m) { var mn = (m.name || "") + " " + [].concat(m.material || []).map(function (q) { return q && q.name || ""; }).join(" "); return HAIR_RX.test(mn); }
  // the head's centre in a skinned mesh's geometry space, and which way is front
  function headInfo(m, hi) {
    var sk = m.skeleton, bi = sk.bones.indexOf(rig().skeleton.bones[hi]);
    if (bi < 0) bi = sk.bones.map(function (b) { return b.name; }).indexOf(rig().skeleton.bones[hi].name);
    if (bi < 0) return null;
    var hb = new THREE.Matrix4().copy(sk.boneInverses[bi]); hb = hb.invert ? hb.invert() : new THREE.Matrix4().getInverse(sk.boneInverses[bi]);
    var bind = new THREE.Matrix4().copy(m.bindMatrix); var bInv = bind.invert ? bind.clone().invert() : new THREE.Matrix4().getInverse(bind);
    var c = new THREE.Vector3().setFromMatrixPosition(hb).applyMatrix4(bInv);
    return { bi: bi, c: c };
  }
  // the vertices that belong to the head (skinned mostly to it), with their original positions
  function headVerts(m, bi) {
    var g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, out = [];
    if (!si || !sw) return out;
    for (var i = 0; i < si.count; i++) {
      var w = 0;
      for (var k = 0; k < 4; k++) if (si.getComponent ? si.getComponent(i, k) === bi : [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)][k] === bi) w += [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)][k];
      if (w >= 0.5) out.push(i);
    }
    return out;
  }
  function own(m) {
    if (m.userData.hairOwn) return;
    m.geometry = m.geometry.clone();
    m.userData.hairOwn = true;
    m.userData.hairOrig = Float32Array.from(m.geometry.attributes.position.array);
  }
  // reshape: beyond the scalp radius, take the hair in (k < 1) or out (k > 1); volume scales it all
  function reshape(m, c) {
    var r = rig(), hi = headIndex(r); if (hi < 0 || !m.isSkinnedMesh) return false;
    var H = headInfo(m, hi); if (!H) return false;
    var idx = m.userData.hairIdx || (m.userData.hairIdx = headVerts(m, H.bi));
    if (!idx.length) return false;
    if ((c.k === 1 && c.vol === 1) && !m.userData.hairOwn) return true;
    own(m);
    var o = m.userData.hairOrig, pos = m.geometry.attributes.position, C = H.c;
    // the scalp: most of the head's skin is within this distance of its centre
    var ds = idx.map(function (i) { return Math.hypot(o[i * 3] - C.x, o[i * 3 + 1] - C.y, o[i * 3 + 2] - C.z); }).sort(function (a, b) { return a - b; });
    var R0 = ds[Math.floor(ds.length * 0.6)] * 1.08;
    // front: the face is where the head's skin reaches furthest at eye height (front = +z or -z)
    var fz = 0, nf = 0; idx.forEach(function (i) { if (Math.abs(o[i * 3 + 1] - C.y) < R0 * 0.35) { fz += o[i * 3 + 2] - C.z; nf++; } });
    var front = nf && fz < 0 ? -1 : 1;
    pos.array.set(o);
    idx.forEach(function (i) {
      var x = o[i * 3] - C.x, y = o[i * 3 + 1] - C.y, z = o[i * 3 + 2] - C.z, d = Math.hypot(x, y, z); if (d < 1e-6) return;
      var nd = d * c.vol;
      var backTop = z * front < R0 * 0.15 || y > R0 * 0.55;
      if (d > R0 && (!c.backOnly || backTop)) nd = (R0 + (d - R0) * c.k) * c.vol;
      var s = nd / d;
      pos.array[i * 3] = C.x + x * s; pos.array[i * 3 + 1] = C.y + y * s; pos.array[i * 3 + 2] = C.z + z * s;
    });
    pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    return true;
  }

  /* ---------------- applying a character's hair ---------------- */
  // (each material's own colour, kept with it: a copy made for the hair physics or the Look Studio keeps it too)
  function tintBase(q) { var b = q.userData.hairBase; if (b === undefined || b === null) b = q.userData.hairBase = q.color.clone(); return typeof b === "number" ? new THREE.Color().setHex(b) : new THREE.Color().copy(b); }
  function applyAll() {
    var r = rig(); if (!r) return;
    var c = cfg(), hi = headIndex(r), head = hi >= 0 ? bonesOf(r)[hi] : null, any = false;
    meshes(r).forEach(function (m) {
      var key = keyOfMesh(m);
      if (m.isSkinnedMesh && !m.userData.isCloth) any = reshape(m, c) || any;
      if (styleOf(m)) m.visible = styleOf(m) === c.style && !c.hide[key] && !m.userData.invHide;
      else if (isHairMesh(m)) m.visible = !c.hide[key] && !m.userData.invHide;     // (🎒 worn off in the inventory: stays off)
      if ((isHairMesh(m) && !accOf(m)) || styleOf(m)) {
        var mats = [].concat(m.material || []);
        mats.forEach(function (q, j) {
          if (!q || !q.color) return;
          var base = tintBase(q);
          if (c.tint && c.tintAmt > 0) q.color.copy(base).lerp(new THREE.Color(c.tint), c.tintAmt); else q.color.copy(base);
        });
      }
      // 📌 pinned to the head where it is now (🎀 a hair accessory: on the hair)
      if (c.pins[key] && head && m.parent !== head && !m.isSkinnedMesh && !m.userData.pinHair) {
        m.userData.hsKey = key;
        var sub = accOf(m), I = INV();
        if (!(sub && I && I.pinOnHair(r, m, sub))) { if (head.attach) head.attach(m); else head.add(m); }
      }
    });
    applyAdjs(r, c);
    applyItems(r, c);
    return any;
  }
  function meshKey(m) { var path = [], o = m; while (o && o !== rig().root) { path.unshift((o.name || "") + "#" + (o.parent ? o.parent.children.indexOf(o) : 0)); o = o.parent; } return path.join("/"); }
  // ✋ the hand adjustments (and 🎀 fits) of the body's own hair meshes (an inventory item's are the inventory's)
  function applyAdjs(r, c) {
    var I = INV(); if (!I) return;
    meshes(r).forEach(function (m) {
      if (m.userData.invItem || m.userData.invForeign) return;
      var key = keyOfMesh(m), a = c.adj && c.adj[key], f = c.fit && c.fit[key];
      if (a || f || m.userData.adjSig) { try { I.place(m, a, r, f || null); } catch (e) { if (window.console) console.warn("Hair adjust:", e); } }
    });
  }

  /* ---------------- objects on bones ---------------- */
  var placed = [];       // { item, obj }
  function applyItems(r, c) {
    placed.forEach(function (p) { if (p.obj.parent) p.obj.parent.remove(p.obj); });
    placed = [];
    c.items.forEach(function (it) { spawn(r, it); });
  }
  var glbCache = {};
  function loadGlb(id) {
    if (!glbCache[id]) glbCache[id] = Promise.all([LVS.ensureGLTFLoader(), getFile(id)]).then(function (a) {
      var rec = a[1]; if (!rec) throw new Error("the file is gone");
      return new Promise(function (res, rej) { new THREE.GLTFLoader().parse(rec.buf, "", function (g) { var sc = g.scene || g.scenes[0]; if (sc && !(sc.animations && sc.animations.length)) sc.animations = g.animations || []; res(sc); }, rej); });
    });
    return glbCache[id];
  }
  function boneByName(r, name) { var B = bonesOf(r); for (var i = 0; i < B.length; i++) if (B[i].name === name) return B[i]; return null; }
  function spawn(r, it) {
    var bone = boneByName(r, it.bone) || bonesOf(r)[Math.max(0, headIndex(r))], rec = { item: it, obj: new THREE.Group() };
    rec.obj.userData.hairItem = true; rec.obj.name = "hair-item-" + it.id;
    bone.add(rec.obj); placed.push(rec);
    place(rec, bone);
    loadGlb(it.file).then(function (scene) {
      if (!rec.obj.parent) return;
      var s = scene.clone(true);
      var acc = INV() && INV().hairAccOf(it.name);       // (🎀 a tie, a clip: not hair that swings)
      s.traverse(function (o) { o.userData.hairItem = true; if (acc) o.userData.hairAcc = true; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      // size it so its longest side is about 25 cm before your own size
      var box = new THREE.Box3().setFromObject(s), sz = box.getSize(new THREE.Vector3()), m = Math.max(sz.x, sz.y, sz.z) || 1;
      var ctr = box.getCenter(new THREE.Vector3());
      var inner = new THREE.Group(); inner.add(s); s.position.sub(ctr); inner.scale.setScalar(0.25 / m);
      rec.obj.add(inner);
      if (it.adj) place(rec, rec.obj.parent);
    }).catch(function (e) { toast("💇 Couldn't load " + it.name + ": " + (e && e.message ? e.message : e)); });
  }
  // the item's offset, turn and size in metres and degrees, whatever the bone's own scale
  function place(rec, bone) {
    var it = rec.item, ws = new THREE.Vector3(); bone.getWorldScale(ws); var s = 1 / (ws.x || 1);
    rec.obj.position.set(it.pos[0] * s, it.pos[1] * s, it.pos[2] * s);
    rec.obj.rotation.set(it.rot[0] * Math.PI / 180, it.rot[1] * Math.PI / 180, it.rot[2] * Math.PI / 180);
    rec.obj.scale.setScalar(it.s * s);
    // ✋ on top (the same as the inventory's: about its middle, in the body's space)
    var ud = rec.obj.userData, I = INV(), r = rig(); rec.obj.matrixAutoUpdate = true; ud.rigM0 = null; ud.adjSig = null; ud.adjPiv = null;
    if (I && r && it.adj) { try { I.place(rec.obj, it.adj, r, null); } catch (e) { if (window.console) console.warn("Hair adjust:", e); } }
  }
  function friendly(n) {
    var l = n.replace(/^mixamorig:?/i, "").replace(/_/g, " ");
    return l;
  }
  function boneList(r) {
    return bonesOf(r).filter(function (b) { return /head|neck|spine|chest|hips|pelvis|shoulder|arm|hand|leg|foot|thigh|calf|knee/i.test(b.name) && !/finger|thumb|index|middle|ring|pinky|toe_end|nub|end$/i.test(b.name); });
  }

  /* ---------------- the panel ---------------- */
  var BTN = "margin:2px;padding:5px 8px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(60,56,84,0.9);color:#fff;font:600 12px system-ui;cursor:pointer;";
  function css() {
    var narrow = window.innerWidth < 700;
    return (narrow ? "position:fixed;left:6px;right:6px;top:6px;max-height:40vh;" : "position:fixed;right:8px;top:8px;bottom:8px;width:330px;") +
      "z-index:4005;overflow:auto;padding:10px 12px 14px;border-radius:16px;background:rgba(18,16,28,0.95);border:1px solid rgba(255,255,255,0.18);color:#fff;font:13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,0.5);";
  }
  function sl(k, label, v, a, b, s, extra) {
    return '<label style="display:block;font-size:12px;margin-top:4px">' + label + ' <b>' + (+v).toFixed(2) + '</b><input type="range" data-k="' + k + '"' + (extra || "") + ' min="' + a + '" max="' + b + '" step="' + s + '" value="' + v + '" style="width:100%"></label>';
  }
  /* 🌬 hair physics: per hair object on/off and its feel (js/05g LVS.HairPhysics) */
  function physOf(c, key, o) { var p = (c.phys && c.phys[key]) || {}; return { on: p.on !== undefined ? !!p.on : !!(o && o.def), stiff: p.stiff !== undefined ? p.stiff : 0.5, bounce: p.bounce !== undefined ? p.bounce : 0.5, weight: p.weight !== undefined ? p.weight : 1 }; }
  function physName(o, c) {
    if (/^item:/.test(o.key)) { var id = o.key.split(":")[1], it = c.items.filter(function (x) { return x.id === id; })[0]; return (it ? it.name : "object") + (o.mesh.name ? " · " + o.mesh.name : ""); }
    var st0 = styleOf(o.mesh); if (st0) return (STYLE_LBL.filter(function (L) { return L[0] === st0; })[0] || ["", st0])[1] + " hair";
    return o.mesh.name || ([].concat(o.mesh.material)[0] || {}).name || "hair";
  }
  function psl(key, k, label, v, a, b, st1) {
    return '<label style="display:block;font-size:12px;margin-top:2px">' + label + ' <b>' + (+v).toFixed(2) + '</b><input type="range" data-p="' + esc(key) + '" data-k="' + k + '" min="' + a + '" max="' + b + '" step="' + st1 + '" value="' + v + '" style="width:100%"></label>';
  }
  function physPanel(r, c) {
    var HP = LVS.HairPhysics, objs = HP ? HP.objectsOf(r) : [];
    var h = '<div style="margin-top:10px"><b>🌬 Hair physics</b> <span style="opacity:.6;font-size:11px">(swings as she moves, lies over her clothes)</span></div>';
    if (!HP) return h;
    if (!objs.length) { if (open) { clearTimeout(physPanel.t); physPanel.t = setTimeout(function () { if (open && LVS.HairPhysics.objectsOf(rig()).length) render(); }, 1200); } return h + '<div style="opacity:.7;font-size:12px">No hair object of its own found yet (hair that is part of the body can\'t swing).</div>'; }
    objs.forEach(function (o) {
      var p = physOf(c, o.key, o);
      h += '<div style="margin-top:4px;padding:5px 8px;border-radius:10px;background:rgba(255,255,255,0.06)"><div style="display:flex;justify-content:space-between;align-items:center;font-size:12px">' +
        '<span>' + esc(physName(o, c)) + ' <span style="opacity:.6">' + Math.round((o.free || 0) * 100) + ' cm</span></span>' +
        '<button data-a="phys" data-p="' + esc(o.key) + '" style="' + BTN + (p.on ? "background:rgba(39,120,90,0.95);" : "") + '" title="Let this hair swing">' + (p.on ? "✓ Physics" : "○ Physics") + '</button></div>';
      if (p.on) h += psl(o.key, "stiff", "Stiffness", p.stiff, 0, 1, 0.05) + psl(o.key, "bounce", "Bounce", p.bounce, 0, 1, 0.05) + psl(o.key, "weight", "Weight (droop)", p.weight, 0, 2, 0.05);
      h += '</div>';
    });
    h += psl("*", "wind", "🍃 Wind", (c.phys && c.phys.wind) || 0, 0, 1, 0.05);
    return h;
  }
  // 🎒 the hair in this character's inventory (js/05h-inventory.js): wear one, take it off
  function invId() { var p = st && st.player; try { return p && LVS.Inventory ? LVS.Inventory.charId(p.customSrc, p.resident) : null; } catch (e) { return null; } }
  function invPanel() {
    var id = invId(), L = []; if (!id) return "";
    try { L = LVS.Inventory.items(id).filter(function (i) { return i.kind === "hair" || i.kind === "hairacc"; }); } catch (e) { L = []; }
    if (!L.length) return "";
    return '<div style="margin-top:8px"><b>🎒 Hair in inventory</b></div><div>' + L.map(function (i) {
      return '<div style="display:flex;align-items:center;gap:2px"><button data-a="invhair" data-i="' + esc(String(i.id)) + '" data-on="' + (i.on ? 1 : 0) + '" style="' + BTN + 'flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' + (i.on ? "background:rgba(39,120,90,0.95);" : "") + '" title="' + (i.on ? "Take it off" : "Wear it") + '">' + (i.on ? "✓ " : "○ ") + (i.kind === "hairacc" ? "🎀 " : "") + esc(i.name || "Hair") + '</button>' +
        (i.on ? '<button data-a="invadj" data-i="' + esc(String(i.id)) + '" style="' + BTN + '" title="✋ Adjust: move, turn, size' + (i.kind === "hair" ? ", length" : "") + '">✋ Adjust</button>' : "") + '</div>';
    }).join("") + '</div>';
  }
  function physEdit(key, fn) {
    var c = cfg(); c.phys = c.phys || {};
    if (key !== "*") { var o = (LVS.HairPhysics ? LVS.HairPhysics.objectsOf(rig()) : []).filter(function (x) { return x.key === key; })[0]; c.phys[key] = physOf(c, key, o); fn(c.phys[key]); }
    else fn(c.phys);
    save(c);
    if (LVS.HairPhysics) LVS.HairPhysics.refresh();
  }
  function render() {
    if (!panel || !open) return;
    var r = rig(), h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:15px">💇 Hair Studio</b><span><button data-a="info" data-model-info="1" title="Details and notes (.txt): the item you are fixing, else this body" style="' + BTN + '">ℹ Info</button><button data-a="close" style="' + BTN + '">✕</button></span></div>';
    if (!r) { panel.innerHTML = h + '<div style="opacity:.8">Play a rigged character first.</div>'; return; }
    var c = cfg(), hi = headIndex(r), hm = meshes(r).filter(function (m) { return isHairMesh(m) && !styleOf(m) && !m.userData.invForeign; });
    if (hi < 0) h += '<div style="color:#ffb3b3;font-size:12px">This skeleton has no head bone the studio can find: trimming is off, but you can still add hair to any bone.</div>';
    h += '<div style="opacity:.75;font-size:11px;margin-bottom:4px">The hair of the body is whatever moves with the head. Take a bun or a ponytail in, or make it all fuller.</div>' +
      sl("k", "Bun & hair beyond the head (0 = gone)", c.k, 0, 1.6, 0.02) + sl("vol", "Volume", c.vol, 0.8, 1.25, 0.01) +
      '<label style="font-size:12px"><input type="checkbox" data-k="backOnly"' + (c.backOnly ? " checked" : "") + '> Only the back and top (keep the face and fringe)</label>' +
      '<div><button data-a="nobun" style="' + BTN + '">✂ Remove the bun</button><button data-a="reset" style="' + BTN + '">↺ As it was</button></div>';
    var so = stylesOn(r);
    if (Object.keys(so).length) {
      h += '<div style="margin-top:8px"><b>Hairstyle</b> <span style="opacity:.6;font-size:11px">(change it any time)</span></div><div>' + STYLE_LBL.filter(function (L) { return L[0] === "bald" || so[L[0]]; }).map(function (L) {
        return '<button data-a="style" data-s="' + L[0] + '" style="' + BTN + (c.style === L[0] ? "background:rgba(224,69,123,0.9);" : "") + '">' + L[1] + '</button>';
      }).join("") + '</div>' + (so.open ? '<div style="opacity:.6;font-size:11px">Open hair is heavy (73k vertices): slower on phones.</div>' : '');
    }
    h += '<div style="margin-top:8px"><b>Hair meshes</b></div>';
    if (!hm.length) h += '<div style="opacity:.7;font-size:12px">None by name: the hair is part of the body (the sliders above still work).</div>';
    hm.forEach(function (m) {
      var key = keyOfMesh(m), nm = m.name || ([].concat(m.material)[0] || {}).name || "hair";
      h += '<div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;margin:2px 0"><span>' + esc(nm) + (m.isSkinnedMesh ? "" : ' <span style="opacity:.6">(not skinned)</span>') + '</span><span>' +
        '<button data-a="hide" data-m="' + esc(key) + '" style="' + BTN + '">' + (c.hide[key] ? "🙈 Hidden" : "👁 Shown") + '</button>' +
        (!m.isSkinnedMesh ? '<button data-a="pin" data-m="' + esc(key) + '" style="' + BTN + (c.pins[key] ? "background:rgba(39,120,90,0.95);" : "") + '" title="' + (accOf(m) ? "Put it on the hair (round the ponytail, over the crown or above the ear)" : "Pin it to the head so it turns with it") + '">📌 Fix</button>' : '') +
        (INV() ? '<button data-a="adj" data-m="' + esc(key) + '" style="' + BTN + '" title="✋ Adjust: move, turn, size' + (accOf(m) ? "" : ", length") + '">✋</button>' : '') + '</span></div>';
    });
    if (hm.length) h += '<div style="font-size:12px;margin-top:4px">Colour <input type="color" data-k="tint" value="' + (c.tint || "#2a1a12") + '"> ' + sl("tintAmt", "How much", c.tintAmt, 0, 1, 0.05) + '</div>';
    h += invPanel() + physPanel(r, c);
    h += '<div style="margin-top:10px"><b>Hair & things on the body</b> <span style="opacity:.6;font-size:11px">(.glb / .gltf)</span></div>' +
      '<button data-a="load" style="' + BTN + 'background:#5ce1ff;color:#111;border:none">➕ Load hair or an object</button>';
    var bl = boneList(r);
    c.items.forEach(function (it) {
      var open1 = sel === it.id;
      h += '<div style="margin-top:6px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,0.06)"><div style="display:flex;justify-content:space-between;align-items:center">' +
        '<b style="font-size:12px">' + esc(it.name) + '</b><span><button data-a="iinfo" data-i="' + it.id + '" data-model-info="1" title="Details and your notes (.txt)" style="' + BTN + '">ℹ</button>' +
        (INV() ? '<button data-a="iadj" data-i="' + it.id + '" style="' + BTN + '" title="✋ Adjust: move, turn, size, length">✋</button>' : '') +
        (invId() && INV() ? '<button data-a="ifit" data-i="' + it.id + '" style="' + BTN + '" title="Fit it on the head (hair: its cap on the crown; a tie: round the ponytail) — it moves to 🎒 Hair in inventory">🎯 Fit</button>' : '') +
        '<button data-a="isel" data-i="' + it.id + '" style="' + BTN + '">' + (open1 ? "▴" : "✏️") + '</button><button data-a="idel" data-i="' + it.id + '" style="' + BTN + '">🗑</button></span></div>';
      if (open1) {
        h += '<div style="font-size:12px">On <select data-i="' + it.id + '" data-k="bone">' + bl.map(function (b) { return '<option value="' + esc(b.name) + '"' + (b.name === it.bone ? " selected" : "") + '>' + esc(friendly(b.name)) + '</option>'; }).join("") + '</select></div>' +
          ["x", "y", "z"].map(function (ax, j) { return sl("pos" + j, "Move " + ax.toUpperCase() + " (m)", it.pos[j], -0.5, 0.5, 0.005, ' data-i="' + it.id + '"'); }).join("") +
          ["x", "y", "z"].map(function (ax, j) { return sl("rot" + j, "Turn " + ax.toUpperCase() + " (°)", it.rot[j], -180, 180, 1, ' data-i="' + it.id + '"'); }).join("") +
          sl("s", "Size", it.s, 0.1, 4, 0.02, ' data-i="' + it.id + '"');
      }
      h += '</div>';
    });
    h += '<div style="margin-top:8px;font-size:11px;opacity:.6">Saved for this character on this device.</div>';
    panel.innerHTML = h;
  }
  function edit(fn, rerender) { var c = cfg(); fn(c); save(c); applyAll(); if (rerender) render(); }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    var a = b.dataset.a;
    if (a === "close") { toggle(false); return; }
    if (a === "info" || a === "iinfo") { if (LVS.ModelInfo) LVS.ModelInfo.open(a === "iinfo" || sel ? itemModel(a === "iinfo" ? b.dataset.i : sel) || LVS.ModelInfo.player() : LVS.ModelInfo.player()); return; }
    if (a === "nobun") { edit(function (c) { c.k = 0; c.backOnly = true; }, true); toast("✂ The bun is taken in to the scalp"); return; }
    if (a === "reset") { edit(function (c) { c.k = 1; c.vol = 1; c.tintAmt = 0; c.hide = {}; }, true); return; }
    if (a === "style") {
      var sty = b.dataset.s;
      edit(function (c) { c.style = sty; }, true);
      // the body she walks about in when you play someone else wears it too
      var p = player(), src = p && p.customSrc;
      if (src) src.traverse(function (o) { if (o.isMesh && styleOf(o)) o.visible = styleOf(o) === sty; });
      return;
    }
    if (a === "hide") { edit(function (c) { c.hide[b.dataset.m] = !c.hide[b.dataset.m]; }, true); return; }
    if (a === "pin") { edit(function (c) { c.pins[b.dataset.m] = !c.pins[b.dataset.m]; }, true); toast("📌 Pinned to the head"); return; }
    if (a === "phys") { physEdit(b.dataset.p, function (p) { p.on = !p.on; }); render(); return; }
    if (a === "invhair") { var iid = invId(); if (iid) { try { LVS.Inventory.wear(iid, b.dataset.i, b.dataset.on !== "1"); } catch (e) { toast("🎒 " + e.message); } } setTimeout(function () { if (LVS.HairPhysics) LVS.HairPhysics.refresh(); render(); }, 700); return; }
    if (a === "load") { pickFile(); return; }
    if (a === "invadj") { var cid = invId(), I = INV(); if (cid && I) I.adjust(cid, b.dataset.i, { hide: [panel], closed: function () { render(); } }); return; }
    if (a === "adj") { adjMesh(b.dataset.m); return; }
    if (a === "iadj") { adjItem(b.dataset.i); return; }
    if (a === "ifit") { fitItem(b.dataset.i); return; }
    if (a === "isel") { sel = sel === b.dataset.i ? null : b.dataset.i; render(); return; }
    if (a === "idel") { edit(function (c) { c.items = c.items.filter(function (x) { return x.id !== b.dataset.i; }); }, true); return; }
  }
  function onInput(e) {
    var t = e.target, k = t.dataset.k; if (!k) return;
    var live = e.type === "input";
    if (t.dataset.p) {      // 🌬 a hair physics slider: saved, nothing rebuilt
      var pk = t.dataset.p, val = +t.value;
      physEdit(pk, function (p) { p[k] = val; });
      var lb0 = t.parentNode && t.parentNode.querySelector("b"); if (lb0) lb0.textContent = val.toFixed(2);
      return;
    }
    if (t.dataset.i) {
      var id = t.dataset.i, c = cfg(), it = c.items.filter(function (x) { return x.id === id; })[0]; if (!it) return;
      if (k === "bone") it.bone = t.value;
      else if (/^pos/.test(k)) it.pos[+k.slice(3)] = +t.value;
      else if (/^rot/.test(k)) it.rot[+k.slice(3)] = +t.value;
      else if (k === "s") it.s = +t.value;
      save(c);
      var rec = placed.filter(function (p) { return p.item.id === id; })[0], r = rig();
      if (rec && k !== "bone") { rec.item = it; place(rec, rec.obj.parent); }
      else applyAll();
      var lb = t.parentNode && t.parentNode.querySelector("b"); if (lb && t.type === "range") lb.textContent = (+t.value).toFixed(2);
      return;
    }
    if (k === "backOnly") { edit(function (c) { c.backOnly = t.checked; }); return; }
    if (k === "tint") { edit(function (c) { c.tint = t.value; if (!c.tintAmt) c.tintAmt = 0.6; }, !live); return; }
    var lb2 = t.parentNode && t.parentNode.querySelector("b"); if (lb2) lb2.textContent = (+t.value).toFixed(2);
    if (live && (k === "k" || k === "vol")) { clearTimeout(onInput.t); onInput.t = setTimeout(function () { edit(function (c) { c[k] = +t.value; }); }, 60); return; }
    edit(function (c) { c[k] = +t.value; });
  }
  // ℹ a file put on the body: its model (js/08d-modelinfo.js), one id per file
  function itemModel(id) {
    var it = cfg().items.filter(function (x) { return x.id === id; })[0]; if (!it) return null;
    return { id: "hair:" + it.file, name: it.name, what: "Hair or a thing on the body", origin: "file",
      file: function () { return getFile(it.file).then(function (r) { return r ? { name: r.name, bytes: r.buf ? r.buf.byteLength : 0 } : null; }); },
      load: function () { return loadGlb(it.file); } };
  }
  var fileInp = null;
  function pickFile() {
    if (!fileInp) {
      fileInp = document.createElement("input"); fileInp.type = "file"; fileInp.accept = ".glb,.gltf"; fileInp.style.display = "none";
      document.body.appendChild(fileInp);
      fileInp.onchange = function () { var f = fileInp.files && fileInp.files[0]; fileInp.value = ""; if (f) addFile(f); };
    }
    fileInp.click();
  }
  /* ✋ a hair mesh of the body, or a pinned object: the inventory's Adjust panel, kept here (cfg.adj, cfg.fit);
     a part of the 🎒 inventory: the inventory's own */
  function adjMesh(key) {
    var r = rig(), I = INV(); if (!r || !I) return;
    var m = meshes(r).filter(function (x) { return keyOfMesh(x) === key; })[0]; if (!m) return;
    var cid = invId(), iid = m.userData.invItem;
    if (iid && cid) { try { if (LVS.Inventory.items(cid).some(function (x) { return x.id === iid; })) { I.adjust(cid, iid, { hide: [panel], closed: function () { render(); } }); return; } } catch (e) { /* (not in it) */ } }
    var st0 = cfg(), sub = accOf(m), nm = m.name || ([].concat(m.material)[0] || {}).name || "hair";
    st0.adj = st0.adj || {}; st0.fit = st0.fit || {};
    var live = function () { I.place(m, st0.adj[key], r, st0.fit[key] || null); };
    var keep = function () { var c2 = cfg(); c2.adj = st0.adj; c2.fit = st0.fit; save(c2); };
    I.adjustPanel({
      title: nm, hair: !sub,
      adj: function () { return st0.adj[key] || (st0.adj[key] = {}); },
      live: live, save: keep,
      reset: function () { delete st0.adj[key]; live(); keep(); },
      refit: function () {
        delete st0.adj[key];
        if (sub && m.isSkinnedMesh) { var F = I.accFitOf(r, m, sub); if (F) { st0.fit[key] = F.fit; if (F.where === "nape") toast("🎀 No ponytail or bun found: it is on the back of the head", 2600); } }
        else if (sub && m.userData.pinHair) { m.userData.pinHair = false; I.pinOnHair(r, m, sub); }
        else delete st0.fit[key];
        m.userData.adjSig = null; live(); keep();
      },
      view: function () { return I.viewOf(m, r); },
      note: "Kept for this character. ↺ Re-fit " + (sub ? "puts it on the hair again" : "puts it back as it came") + "; ↺ Reset undoes your changes.",
      hide: [panel], closed: function () { render(); }
    });
  }
  // ✋ an object loaded here before (on a bone): its own adjustment, on top of its place
  function adjItem(id) {
    var I = INV(), r = rig(); if (!I || !r) return;
    var st0 = cfg(), it = st0.items.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var rec = function () { return placed.filter(function (p) { return p.item.id === id; })[0]; };
    var live = function () { var p = rec(); if (p) { p.item.adj = it.adj; I.place(p.obj, it.adj, r, null); } };
    var keep = function () { var c2 = cfg(), j = c2.items.filter(function (x) { return x.id === id; })[0]; if (j) { j.adj = it.adj; save(c2); } };
    I.adjustPanel({
      title: it.name, hair: !I.hairAccOf(it.name),
      adj: function () { return it.adj || (it.adj = {}); },
      live: live, save: keep,
      reset: function () { delete it.adj; live(); keep(); },
      refit: invId() ? function () { I.closeAdjust(); fitItem(id); } : null,
      view: function () { var p = rec(); return p ? I.viewOf(p.obj, r) : null; },
      note: invId() ? "↺ Re-fit fits it on the head (its cap on the crown; a tie round the ponytail) and moves it to 🎒 Hair in inventory." : "",
      hide: [panel], closed: function () { render(); }
    });
  }
  // 🎯 an object loaded here before: fitted as the inventory fits, into this character's 🎒 inventory
  function fitItem(id) {
    var iid = invId(), I = INV(), it = cfg().items.filter(function (x) { return x.id === id; })[0];
    if (!it || !iid || !I) { toast("💇 Play a character with an inventory first"); return Promise.resolve(0); }
    toast("💇 Fitting " + it.name + "…", 1500);
    return getFile(it.file).then(function (rec) {
      if (!rec || !rec.buf) throw new Error("the file is gone");
      var nm = /\.(glb|gltf)$/i.test(rec.name || "") ? rec.name : (it.name || "object") + ".glb";
      return I.addUpload(new File([rec.buf], nm), iid, { quick: true, kind: "hair" });
    }).then(function (n) {
      if (!n) return 0;
      edit(function (c) { c.items = c.items.filter(function (x) { return x.id !== id; }); }, true);
      setTimeout(function () { if (LVS.HairPhysics) LVS.HairPhysics.refresh(); render(); }, 900);
      toast("💇 " + it.name + " is fitted on the head: in 🎒 Hair in inventory (✋ Adjust there)", 2600);
      return n;
    }).catch(function (e) { toast("Couldn't fit it: " + (e && e.message ? e.message : e)); return 0; });
  }
  function addFile(f) {
    var r = rig(); if (!r) return Promise.resolve(null);
    // into the 🎒 inventory, fitted as there (hair: its cap on the crown; 🎀 on the hair)
    var iid = invId(), I = INV();
    if (iid && I) return I.addUpload(f, iid, { quick: true, kind: "hair" }).then(function (n) {
      if (n) setTimeout(function () { if (LVS.HairPhysics) LVS.HairPhysics.refresh(); render(); toast("💇 Fitted on the head: ✋ Adjust it in 🎒 Hair in inventory", 2400); }, 900);
      return n;
    });
    var hi = headIndex(r), bone = hi >= 0 ? bonesOf(r)[hi].name : bonesOf(r)[0].name;
    return f.arrayBuffer().then(function (buf) {
      var id = "h" + Date.now().toString(36);
      return putFile({ id: id, name: f.name, buf: buf }).then(function () {
        var it = { id: id, file: id, name: f.name.replace(/\.(glb|gltf)$/i, ""), bone: bone, pos: [0, 0.1, -0.02], rot: [0, 0, 0], s: 1 };
        edit(function (c) { c.items.push(it); }); sel = id; render();
        toast("💇 " + it.name + " is on the head — move it, or pick another bone");
        return it;
      });
    }).catch(function (e) { toast("Couldn't keep the file: " + (e && e.message ? e.message : e)); });
  }
  /* 🎬 in the city it opens on a stage of its own: nobody sees you, and you see only yourself
     (js/01d-studioplace.js); 🧍 / 🚶 / 🏃 there moves you on the spot, so the hair swings */
  var stage = null;
  function toggle(on) {
    var was = open;
    open = on === undefined ? !open : !!on;
    if (open && !was && st.appMode === "game" && LVS.StudioPlace && LVS.StudioPlace.stage) {
      stage = stage || LVS.StudioPlace.stage("hair", { panel: function () { return panel; }, keep: ["hair-studio"], pace: true,
        frame: function () { return { y: 1.42, d: 1.2, h: 0.75 }; } });   // (the head and shoulders, near)
      if (!stage.open()) { open = false; return; }                         // (or not now: in a car, the sea, a fight…)
    }
    if (open && !panel) {
      panel = document.createElement("div"); panel.id = "hair-studio";
      panel.addEventListener("click", onClick); panel.addEventListener("input", onInput); panel.addEventListener("change", onInput);
      ["pointerdown", "touchstart", "keydown", "keyup", "wheel"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
      document.body.appendChild(panel);
    }
    if (panel) { panel.style.cssText = css(); panel.style.display = open ? "block" : "none"; }
    if (!open && stage) stage.close();                                   // back on your spot in the city
    if (open) render();
  }
  // a new body (another character, a costume change): its hair settings come back
  function update() {
    var r = rig(); if (!r || r === rigSeen) return;
    rigSeen = r; placed = [];
    setTimeout(function () { try { applyAll(); } catch (e) { if (window.console) console.warn("Hair:", e); } if (open) render(); }, 300);
  }
  function init(state) { st = state; setInterval(update, 1500); if (LVS.HairPhysics) LVS.HairPhysics.init(state); }
  return { init: init, toggle: toggle, isOpen: function () { return open; }, apply: applyAll, addFile: addFile, cfg: cfg, adjMesh: adjMesh, adjItem: adjItem, fitItem: fitItem, keyOf: keyOfMesh, _placed: function () { return placed; }, _headIndex: function () { var r = rig(); return r ? headIndex(r) : -1; } };
})();

/* =====================================================================
   💇 HAIR PHYSICS, and hair that lies over the clothes (LVS.HairPhysics)
   ---------------------------------------------------------------------
   Every hair object near the camera — the hair meshes of a body, the
   hairstyles of Naina, Zara and Carol, hair (or anything) loaded in the 💇 Hair
   Studio — gets two things:
   - Over the clothes: long hair modelled on a bare body lies a few mm off
     her skin, and a top is the skin pushed out 0.6–4 cm, so the top was
     drawn over the hair at the shoulders and back. Each hair vertex is
     pushed out of the body and the clothes she wears now (their real
     thickness, measured from the garments themselves) along the body's
     normal, keeping the order of the layers, so the hair lies ON the top.
     It is a per-vertex offset (aHairPush) added before skinning; the
     mesh's own positions are left alone (the Look and Hair studios
     reshape those). Done again whenever the clothes change, and checked
     once more against her body and clothes as she stands then (arms down,
     the shoulders bulge). While she moves, every hair vertex is also kept
     out of a few capsules round her head, neck, trunk, collarbones and
     upper arms (no deeper than it was modelled), on the graphics card.
     Hair a loaded model's rigging tied to her arms, collarbones or hips
     follows her head and spine instead (it swung into her chest).
     Hair with a soft (blended) edge is drawn with an alpha cut-out instead
     (alpha-to-coverage where the screen is antialiased): blended hair has
     no depth, so it was drawn in the wrong order.
   - Physics: the hair is grouped into a few bundles of strands (k-means of
     its hair cards), each a guide chain of 6 points from the scalp to the
     tips. The chains swing on the CPU (Verlet-style, 60 steps a second):
     the root stays on the scalp, the points are pulled back to where the
     hair is modelled (stiffer near the scalp), keep their length, swing
     with walking, running, turning, jumping and the head's movement, hang
     with gravity when the head tilts, and settle. They never go into the
     head, neck, shoulders, upper arms or chest/back (capsules fitted to
     her body + her clothes). The graphics card then moves every hair
     vertex by its two nearest guides (after skinning, like js/05f).
     Full rate for the player and anyone within 12 m of the camera, half
     rate to 25 m, off further away and while the tab is hidden.
   - 🎀 Hair accessories on hair that swings ride on it (below: followAcc).
   Settings per hair object (💇 Hair Studio): ✓ Physics, Stiffness, Bounce,
   Weight, and Wind for all — in lvs-hair-<who> (cfg.phys).
   ===================================================================== */
LVS.HairPhysics = (function () {
  var st = null, MAXN = 48, MAXC = 8, NODES = 6, NEAR = 12, FAR = 25, MAXRIGS = 12;
  var HAIR_NAME = /hair|strand|bun|pony|braid|fringe|bang|plait|wig/i, NOT_HAIR = /tie|clip|band|\bpin|scrunch|tiara|barrette|ribbon|lash|brow|eye|beard|mous/i;
  var DEF = { on: true, stiff: 0.5, bounce: 0.5, weight: 1 };
  var V = function () { return new THREE.Vector3(); };
  var stats = { ms: 0, frames: 0, steps: 0, simT: 0, active: 0, rigs: 0 };

  function matsOf(m) { return [].concat(m.material || []).filter(Boolean); }
  function nameOf(m) { return (m.name || "") + " " + matsOf(m).map(function (q) { return q.name || ""; }).join(" "); }
  function coreOf(g, b) { var bc = g.userData && g.userData.boneCore; return bc && bc[b] !== undefined ? bc[b] : (LVS.AutoRigger && LVS.AutoRigger.coreOf ? LVS.AutoRigger.coreOf(b) : b); }
  function mainBone(si, sw, i) { var best = 0, bw = -1; for (var k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (w > bw) { bw = w; best = Math.round(si.getComponent(i, k)); } } return best; }
  // a hair mesh on a body: by name, or cut-out strands that hang from the head
  // 🎒 a part the inventory knows (its own hair, its own top …): what it was sorted as
  function invKind(m) {
    var id = m.userData.invItem; if (!id || !LVS.Inventory || !LVS.Inventory._data) return null;
    try { var it = LVS.Inventory._data().items[id]; return it ? it.kind : null; } catch (e) { return null; }
  }
  function isHair(m) {
    if (!m.isMesh || m.userData.isCloth || m.userData.mpart || m.userData.isWeightOverlay || m.userData.dressProxy) return false;
    if (!m.geometry || !m.geometry.attributes.position) return false;
    if (m.userData.hairAcc) return false;
    if (m.userData.hairItem || m.userData.invHair) return true;
    var ik = invKind(m); if (ik) return ik === "hair";
    var nm = nameOf(m);
    if (matsOf(m).some(function (q) { return NOT_HAIR.test(q.name || ""); })) return false;
    if (HAIR_NAME.test(nm)) return !NOT_HAIR.test(nm.replace(/hair/ig, ""));
    if (!m.isSkinnedMesh || !matsOf(m).some(function (q) { return q.alphaTest > 0 || (q.transparent && q.map); })) return false;
    var R = LVS.Wardrobe && LVS.Wardrobe.regionsOf ? LVS.Wardrobe.regionsOf(m) : null;
    return !!R && R.head > R.n * 0.3 && R.n > 300;
  }
  function boneBindPos(sk, b) { var M = new THREE.Matrix4().copy(sk.boneInverses[b]).invert(); return V().setFromMatrixPosition(M); }
  function findBone(B, rx, not) { for (var i = 0; i < B.length; i++) if (rx.test(B[i].name) && !(not && not.test(B[i].name))) return i; return -1; }
  function printOf(a) { var n = a.length, h = n; for (var i = 0; i < 24; i++) { var k = Math.floor((i * 2654435761) % n); h = (h * 31 + Math.round(a[k] * 1e5)) % 1000000007; } return n + ":" + h; }
  function pct(arr, q) { if (!arr.length) return 0; var s = Float32Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; }
  function hkey(x, y, z) { return (x * 73856093) ^ (y * 19349663) ^ (z * 83492791); }

  /* ---------------- the body: bones, head, surface, clothes ---------------- */
  // the bones that matter, in the skeleton (the rigs here have the 13 core bones first)
  function bonesOf(sk) {
    var B = sk.bones, canon = B.length >= 13 && /head/i.test(B[2].name) && /arm/i.test(B[4].name) && /arm/i.test(B[7].name);
    var o = canon ? { hips: 0, spine: 1, head: 2, clavL: 3, armL: 4, foreL: 5, clavR: 6, armR: 7, foreR: 8 }
      : { hips: findBone(B, /hips|pelvis/i), spine: findBone(B, /spine|chest/i), head: findBone(B, /head/i, /top|end|nub/i),
          clavL: findBone(B, /(left|\bl\b|_l\b|l_).*(clav|shoulder)|(clav|shoulder).*(left|_l\b|l$)/i), armL: findBone(B, /(left|_l\b|l_).*(upperarm|arm)|(upperarm|arm).*(left|_l\b|l$)/i, /fore|lower/i), foreL: findBone(B, /(left|_l\b|l_).*(forearm|lowerarm)|(forearm|lowerarm).*(left|_l\b|l$)/i),
          clavR: findBone(B, /(right|\br\b|_r\b|r_).*(clav|shoulder)|(clav|shoulder).*(right|_r\b|r$)/i), armR: findBone(B, /(right|_r\b|r_).*(upperarm|arm)|(upperarm|arm).*(right|_r\b|r$)/i, /fore|lower/i), foreR: findBone(B, /(right|_r\b|r_).*(forearm|lowerarm)|(forearm|lowerarm).*(right|_r\b|r$)/i) };
    if (o.head < 0) return null;
    // the top of the spine (the chest bone nearest the neck)
    var hy = boneBindPos(sk, o.head), top = o.spine, td = 1e9;
    for (var i = 0; i < B.length; i++) {
      if (i === o.head || !/spine|chest|neck/i.test(B[i].name) || /head/i.test(B[i].name)) continue;
      var p = boneBindPos(sk, i), d = p.distanceTo(hy); if (/neck/i.test(B[i].name)) continue;
      if (d < td && d > 0.04) { td = d; top = i; }
    }
    o.top = top >= 0 ? top : o.spine;
    return o;
  }
  // body info for one rig, made again when the body (or its clothes) change
  function bodyInfo(rig) {
    var W = LVS.Wardrobe; if (!W || !W.bodyOf) return null;
    var body = W.bodyOf(rig); if (!body || !body.isSkinnedMesh || body.skeleton !== rig.skeleton) return null;
    var src = W.dressSource ? W.dressSource(rig, body).src : body, g = src.geometry;
    var sig = g.uuid + "|" + printOf(g.attributes.position.array);
    var I = rig._hairBody;
    if (!I || I.sig !== sig) I = rig._hairBody = makeBody(rig, src, sig);
    if (!I) return null;
    I.bodyMesh = body; I.bodyGeo = body.geometry.uuid;
    var cs = clothSig(rig);
    if (I.clothSig !== cs) { clothThickness(rig, I); colliders(rig, I); I.clothSig = cs; I.ver = (I.ver || 0) + 1; }
    return I;
  }
  function clothSig(rig) { return (rig._cloth || []).filter(function (c) { return c.parent && c.visible; }).map(function (c) { return c.uuid + ":" + c.geometry.uuid; }).join("|"); }
  function makeBody(rig, src, sig) {
    var sk = rig.skeleton, BO = bonesOf(sk); if (!BO) return null;
    var g = src.geometry; if (!g.attributes.normal) g.computeVertexNormals();
    var pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count;
    var M = src.bindMatrix, NM = new THREE.Matrix3().getNormalMatrix(M), v = V();
    var P = new Float32Array(n * 3), N = new Float32Array(n * 3), core = new Int8Array(n);
    for (var i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      v.fromBufferAttribute(nor, i).applyMatrix3(NM).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z;
      core[i] = si && sw ? coreOf(g, mainBone(si, sw, i)) : 1;
    }
    var bp = {}; for (var k in BO) if (BO[k] >= 0) bp[k] = boneBindPos(sk, BO[k]);
    // the head: centre and radius of the skin on the head bone, and its radius in each direction
    var C = V(), nh = 0;
    for (i = 0; i < n; i++) if (core[i] === 2) { C.x += P[i * 3]; C.y += P[i * 3 + 1]; C.z += P[i * 3 + 2]; nh++; }
    if (nh < 30) return null;
    C.divideScalar(nh);
    var up = V().subVectors(C, bp.hips || V().set(C.x, C.y - 1, C.z)).normalize();
    var LAT = 10, LON = 20, rt = new Float32Array(LAT * LON), ds = [];
    var dirBin = function (x, y, z, l) { var la = Math.floor((Math.acos(Math.max(-1, Math.min(1, (x * up.x + y * up.y + z * up.z) / l))) / Math.PI) * LAT), lo = Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * LON); return Math.min(LAT - 1, la) * LON + Math.min(LON - 1, lo); };
    for (i = 0; i < n; i++) if (core[i] === 2) {
      var x = P[i * 3] - C.x, y = P[i * 3 + 1] - C.y, z = P[i * 3 + 2] - C.z, l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      ds.push(l); var b = dirBin(x, y, z, l); if (l > rt[b]) rt[b] = l;
    }
    var R0 = pct(ds, 0.6);
    for (b = 0; b < rt.length; b++) if (!rt[b]) rt[b] = R0;
    // seeds of the surface, one per 1 cm, on a 3 cm grid (for the clothes and the hair)
    var vox = new Map(), seeds = [];
    for (i = 0; i < n; i++) { var kk = hkey(Math.floor(P[i * 3] / 0.01), Math.floor(P[i * 3 + 1] / 0.01), Math.floor(P[i * 3 + 2] / 0.01)); if (!vox.has(kk)) { vox.set(kk, seeds.length); seeds.push(i); } }
    var I = { sig: sig, src: src, n: n, P: P, N: N, core: core, BO: BO, bp: bp, C: C, up: up, R0: R0, rt: rt, LAT: LAT, LON: LON, dirBin: dirBin,
      seeds: Int32Array.from(seeds), T: new Float32Array(seeds.length), cols: [], clothSig: null };
    I.grid = seedGrid(I, 0.03);
    return I;
  }
  function seedGrid(I, cell) {
    var map = new Map(), S = I.seeds, P = I.P;
    for (var s = 0; s < S.length; s++) { var i = S[s], k = hkey(Math.floor(P[i * 3] / cell), Math.floor(P[i * 3 + 1] / cell), Math.floor(P[i * 3 + 2] / cell)); var L = map.get(k); if (L) L.push(s); else map.set(k, [s]); }
    return { cell: cell, map: map };
  }
  function nearestSeed(I, G, x, y, z, maxD) {
    var c = G.cell, cx = Math.floor(x / c), cy = Math.floor(y / c), cz = Math.floor(z / c), bd = maxD * maxD, bs = -1, P = I.P, S = I.seeds;
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var d = -1; d <= 1; d++) {
      var L = G.map.get(hkey(cx + a, cy + b, cz + d)); if (!L) continue;
      for (var l = 0; l < L.length; l++) { var i = S[L[l]] * 3, dx = x - P[i], dy = y - P[i + 1], dz = z - P[i + 2], q = dx * dx + dy * dy + dz * dz; if (q < bd) { bd = q; bs = L[l]; } }
    }
    return bs;
  }
  // how far the clothes stand off her skin at each seed (m): from the garments themselves
  function clothThickness(rig, I) {
    var T = I.T; T.fill(0);
    var v = V();
    (rig._cloth || []).forEach(function (c) {
      if (!c.parent || !c.visible || !c.geometry) return;
      var g = c.geometry, arr, M;
      if (!c.isSkinnedMesh && c.userData.fit && c.userData.fit.bind) { arr = c.userData.fit.bind; M = I.src.bindMatrix; }
      else if (c.isSkinnedMesh && g.attributes.position) { arr = g.attributes.position.array; M = c.bindMatrix; }
      else return;
      var n = arr.length / 3, cut = g.attributes.aCut && g.attributes.aCut.count === n ? g.attributes.aCut.array : null, used = new Uint8Array(n);
      if (g.index && g.index.count) { var ix = g.index.array; for (var t = 0; t < ix.length; t++) if (ix[t] < n) used[ix[t]] = 1; } else used.fill(1);
      for (var i = 0; i < n; i++) {
        if (!used[i] || (cut && cut[i] <= 0)) continue;
        v.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).applyMatrix4(M);
        var s = nearestSeed(I, I.grid, v.x, v.y, v.z, 0.09); if (s < 0) continue;
        var b = I.seeds[s] * 3, h = (v.x - I.P[b]) * I.N[b] + (v.y - I.P[b + 1]) * I.N[b + 1] + (v.z - I.P[b + 2]) * I.N[b + 2];
        if (h > T[s] && h < 0.09) T[s] = h;
      }
    });
    // spread a little (a seed between two garment points)
    var T2 = Float32Array.from(T), S = I.seeds, P = I.P, mx = 0;
    for (var s = 0; s < S.length; s++) {
      var i = S[s] * 3, cx = Math.floor(P[i] / 0.03), cy = Math.floor(P[i + 1] / 0.03), cz = Math.floor(P[i + 2] / 0.03);
      for (var a = -1; a <= 1; a++) for (var b2 = -1; b2 <= 1; b2++) for (var d = -1; d <= 1; d++) {
        var L = I.grid.map.get(hkey(cx + a, cy + b2, cz + d)); if (!L) continue;
        for (var l = 0; l < L.length; l++) { var o = S[L[l]] * 3; if (T[L[l]] > T2[s] && Math.abs(P[o] - P[i]) < 0.015 && Math.abs(P[o + 1] - P[i + 1]) < 0.015 && Math.abs(P[o + 2] - P[i + 2]) < 0.015) T2[s] = T[L[l]]; }
      }
      if (T2[s] > mx) mx = T2[s];
    }
    I.T = T2; I.maxT = mx;
  }
  /* collision shapes in bind space, fitted to her body + clothes: the head (a sphere), the neck,
     the chest and upper back (two capsules side by side), each shoulder and upper arm */
  function colliders(rig, I) {
    var bp = I.bp, BO = I.BO, out = [], P = I.P, N = I.N, S = I.seeds, T = I.T, up = I.up;
    var surf = function (s, o) { var i = S[s] * 3, t = T[s]; o.set(P[i] + N[i] * t, P[i + 1] + N[i + 1] * t, P[i + 2] + N[i + 2] * t); return o; };
    var q = V(), ab = V(), pr = V();
    function segFit(a, b, pick, qq) {
      ab.subVectors(b, a); var l2 = ab.lengthSq() || 1e-6, ds = [];
      for (var s = 0; s < S.length; s++) {
        if (!pick(s)) continue; surf(s, q);
        var t = pr.subVectors(q, a).dot(ab) / l2; if (t < 0.05 || t > 0.95) continue;
        ds.push(q.distanceTo(pr.copy(a).addScaledVector(ab, t)));
      }
      return ds.length > 8 ? pct(ds, qq) : 0;
    }
    // head
    var hs = []; for (var s = 0; s < S.length; s++) if (I.core[S[s]] === 2) hs.push(surf(s, q).distanceTo(I.C));
    out.push({ a: I.C.clone(), b: I.C.clone(), ba: BO.head, bb: BO.head, r: pct(hs, 0.55), g: 0 });
    var top = bp.top || bp.spine, neck = bp.head;
    if (top && neck) {
      var rn = segFit(top, neck, function (s) { var i = S[s] * 3; return I.core[S[s]] <= 2 && q.set(P[i], P[i + 1], P[i + 2]).distanceTo(neck) < 0.16; }, 0.7);
      if (rn) out.push({ a: top.clone(), b: neck.clone(), ba: BO.top, bb: BO.head, r: Math.min(rn, 0.08), g: 0 });
    }
    // chest and back: the trunk between the middle of the spine and the shoulders
    if (bp.spine && bp.armL && bp.armR && top) {
      var side = V().subVectors(bp.armL, bp.armR); var sideW = side.length(); side.normalize();
      var fwd = V().crossVectors(side, up).normalize();
      var sh = V().addVectors(bp.armL, bp.armR).multiplyScalar(0.5);
      var a0 = bp.spine.clone(), a1 = a0.clone().addScaledVector(up, sh.clone().sub(a0).dot(up) - 0.02);
      var dz = [], dx = [];
      for (s = 0; s < S.length; s++) {
        if (I.core[S[s]] > 1) continue; surf(s, q);
        var h = q.clone().sub(a0).dot(up), L = a1.clone().sub(a0).dot(up); if (h < 0.1 * L || h > L) continue;
        var rel = q.clone().sub(a0).addScaledVector(up, -h), x = rel.dot(side), z = rel.dot(fwd);
        dx.push(Math.abs(x)); if (Math.abs(x) < sideW * 0.18) dz.push(z);
      }
      if (dz.length > 20) {
        var zf = pct(dz, 0.97), zb = pct(dz, 0.03), r = (zf - zb) / 2, cz = (zf + zb) / 2, hw = pct(dx, 0.97), off = Math.max(0, hw - r);
        [-1, 1].forEach(function (sg) {
          var o = fwd.clone().multiplyScalar(cz).addScaledVector(side, sg * off);
          out.push({ a: a0.clone().add(o), b: a1.clone().add(o), ba: BO.spine, bb: BO.top, r: r, g: 1 });
        });
      }
    }
    // shoulders and upper arms
    [["clavL", "armL", "foreL", 3, 4, 2], ["clavR", "armR", "foreR", 6, 7, 3]].forEach(function (e) {
      var c0 = bp[e[0]], a = bp[e[1]], f = bp[e[2]]; if (!a || !f) return;
      var ra = segFit(a, f, function (s2) { return I.core[S[s2]] === e[4]; }, 0.85);
      if (ra) out.push({ a: a.clone(), b: f.clone(), ba: BO[e[1]], bb: BO[e[2]], r: ra, g: e[5] });
      if (c0 && top) {
        var base = top.clone().lerp(c0, 0.5), rc = segFit(base, a, function (s2) { return I.core[S[s2]] === e[3] || I.core[S[s2]] === e[4]; }, 0.9);
        if (rc) out.push({ a: base, b: a.clone(), ba: BO[e[0]], bb: BO[e[1]], r: rc, g: e[5] });
      }
    });
    I.cols = out.filter(function (c) { return c.ba >= 0 && c.bb >= 0 && c.r > 0.01; });
  }

  /* ---------------- hair over the clothes: the push ---------------- */
  // bind-space hair positions (rest), and the matrix that takes a bind-space vector back to the mesh's own space
  function restOf(m, rig, I) {
    var pos = m.geometry.attributes.position, n = pos.count, P = new Float32Array(n * 3), v = V(), M;
    if (m.isSkinnedMesh) M = m.bindMatrix;
    else {      // an object on a bone: as if skinned to that bone alone
      var bi = boneOfItem(m, rig); if (bi < 0) return null;
      m.updateWorldMatrix(true, false);
      var Bb = new THREE.Matrix4().multiplyMatrices(rig.skeleton.bones[bi].matrixWorld, rig.skeleton.boneInverses[bi]);
      M = Bb.clone().invert().multiply(m.matrixWorld);
    }
    for (var i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
    var back = new THREE.Matrix3().setFromMatrix4(M).invert();
    return { P: P, M: M, back: back };
  }
  function boneOfItem(m, rig) { var o = m; while (o && !o.isBone) o = o.parent; return o ? rig.skeleton.bones.indexOf(o) : -1; }
  function softplus(r, b) { return r <= -b ? 0 : r >= b ? r : (r + b) * (r + b) / (4 * b); }
  /* per hair vertex: out of the skin and the clothes, along the body's normal. The needed lift is
     worked out on a 1.5 cm lattice round the hair (nearest surface seed: lift = margin + cloth
     thickness - height over the skin) and blended to each vertex, then eased (layers keep their order). */
  function pushOf(R, I) {
    var P = R.P, n = P.length / 3, h = 0.015, cell = Math.max(0.03, (I.maxT || 0) + 0.015), G = cell === I.grid.cell ? I.grid : (I._g2 && I._g2.cell === cell ? I._g2 : (I._g2 = seedGrid(I, cell)));
    var corners = new Map(), cr = [], cn = [], S = I.seeds, BP = I.P, BN = I.N, T = I.T;
    var MISS = -0.05;
    function corner(ix, iy, iz) {
      var k = hkey(ix, iy, iz), c = corners.get(k); if (c !== undefined) return c;
      c = cr.length; corners.set(k, c);
      var x = ix * h, y = iy * h, z = iz * h, s = nearestSeed(I, G, x, y, z, cell * 1.6);
      if (s < 0) { cr.push(MISS); cn.push(0, 0, 0); return c; }
      var b = S[s] * 3, core = I.core[S[s]], d = (x - BP[b]) * BN[b] + (y - BP[b + 1]) * BN[b + 1] + (z - BP[b + 2]) * BN[b + 2];
      var margin = T[s] > 0.001 ? 0.004 : core === 2 ? 0.0015 : 0.003;
      cr.push(margin + T[s] - d); cn.push(BN[b], BN[b + 1], BN[b + 2]);
      return c;
    }
    var out = new Float32Array(n * 3), any = 0, maxp = 0;
    for (var i = 0; i < n; i++) {
      var x = P[i * 3] / h, y = P[i * 3 + 1] / h, z = P[i * 3 + 2] / h, x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), fx = x - x0, fy = y - y0, fz = z - z0;
      var r = 0, nx = 0, ny = 0, nz = 0;
      for (var q = 0; q < 8; q++) {
        var ox = q & 1, oy = (q >> 1) & 1, oz = (q >> 2) & 1, w = (ox ? fx : 1 - fx) * (oy ? fy : 1 - fy) * (oz ? fz : 1 - fz);
        var c = corner(x0 + ox, y0 + oy, z0 + oz);
        r += cr[c] * w; nx += cn[c * 3] * w; ny += cn[c * 3 + 1] * w; nz += cn[c * 3 + 2] * w;
      }
      var p = Math.min(0.08, softplus(r, 0.008)); if (p < 1e-5) continue;
      var nl = Math.sqrt(nx * nx + ny * ny + nz * nz); if (nl < 1e-4) continue;
      out[i * 3] = nx / nl * p; out[i * 3 + 1] = ny / nl * p; out[i * 3 + 2] = nz / nl * p; any++; if (p > maxp) maxp = p;
    }
    return { push: out, moved: any, max: maxp };
  }

  /* ---------------- the guide chains ---------------- */
  var ANA = new WeakMap();      // position attribute -> { print, ... } (shared by copies of a mesh)
  function freeDist(P, i, I) {
    var x = P[i * 3] - I.C.x, y = P[i * 3 + 1] - I.C.y, z = P[i * 3 + 2] - I.C.z, l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
    return l - I.rt[I.dirBin(x, y, z, l)];
  }
  function analyse(m, R, I) {
    var g = m.geometry, pa = g.attributes.position, pr = printOf(pa.array) + "|" + R.M.elements.map(function (x) { return x.toFixed(4); }).join(","), A = ANA.get(pa);
    if (A && A.print === pr && A.bodySig === I.sig) return A;
    var P = R.P, n = P.length / 3, d = new Float32Array(n), i;
    for (i = 0; i < n; i++) d[i] = freeDist(P, i, I);
    // hair cards: the connected pieces (welded at seams)
    var wkey = new Map(), wid = new Int32Array(n), wc = 0;
    for (i = 0; i < n; i++) { var k = Math.round(P[i * 3] * 2e4) + "," + Math.round(P[i * 3 + 1] * 2e4) + "," + Math.round(P[i * 3 + 2] * 2e4); var e = wkey.get(k); if (e === undefined) { e = wc++; wkey.set(k, e); } wid[i] = e; }
    wkey = null;
    var par = new Int32Array(wc); for (i = 0; i < wc; i++) par[i] = i;
    var find = function (x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    var ix = g.index ? g.index.array : null, tc = ix ? ix.length : n;
    for (var t = 0; t < tc; t += 3) { var a = find(wid[ix ? ix[t] : t]), b = find(wid[ix ? ix[t + 1] : t + 1]), c = find(wid[ix ? ix[t + 2] : t + 2]); par[a] = c; par[b] = c; }
    var comp = new Int32Array(n), cmap = new Map(), nc = 0;
    for (i = 0; i < n; i++) { var rt = find(wid[i]), ci = cmap.get(rt); if (ci === undefined) { ci = nc++; cmap.set(rt, ci); } comp[i] = ci; }
    var cnt = new Int32Array(nc), dmax = new Float32Array(nc).fill(-1);
    for (i = 0; i < nc; i++) dmax[i] = -1;
    for (i = 0; i < n; i++) { cnt[comp[i]]++; if (d[i] > dmax[comp[i]]) dmax[comp[i]] = d[i]; }
    // each card's outer half: where it hangs
    var F = new Float32Array(nc * 3), fw = new Float32Array(nc);
    for (i = 0; i < n; i++) { var cc = comp[i]; if (d[i] < dmax[cc] * 0.5) continue; F[cc * 3] += P[i * 3]; F[cc * 3 + 1] += P[i * 3 + 1]; F[cc * 3 + 2] += P[i * 3 + 2]; fw[cc]++; }
    var big = Math.max(1500, n * 0.15), cards = [];
    for (i = 0; i < nc; i++) { if (fw[i]) { F[i * 3] /= fw[i]; F[i * 3 + 1] /= fw[i]; F[i * 3 + 2] /= fw[i]; } if (dmax[i] > 0.03 && cnt[i] < big) cards.push(i); }
    var dsAll = []; for (i = 0; i < n; i += Math.max(1, n >> 12)) if (d[i] > 0) dsAll.push(d[i]);
    var Lfree = pct(dsAll, 0.95);
    // bundles: weighted k-means of the cards' hanging points
    var K = Math.max(1, Math.min(Math.floor(MAXN / NODES), Math.ceil(cards.length / 3)));
    if (!cards.length) K = 1;
    var cen = [], ass = new Int32Array(nc).fill(-1);
    if (cards.length) {
      var mx = 0, my = 0, mz = 0, tw = 0; cards.forEach(function (c2) { mx += F[c2 * 3] * cnt[c2]; my += F[c2 * 3 + 1] * cnt[c2]; mz += F[c2 * 3 + 2] * cnt[c2]; tw += cnt[c2]; });
      var md = [mx / tw, my / tw, mz / tw];
      for (var kk = 0; kk < K; kk++) {      // farthest point from the ones chosen
        var best = -1, bd = -1;
        cards.forEach(function (c2) { var dd = 1e9, ref = kk ? cen : [md]; ref.forEach(function (q) { dd = Math.min(dd, Math.hypot(F[c2 * 3] - q[0], F[c2 * 3 + 1] - q[1], F[c2 * 3 + 2] - q[2])); }); if (dd > bd) { bd = dd; best = c2; } });
        cen.push([F[best * 3], F[best * 3 + 1], F[best * 3 + 2]]);
      }
      for (var it = 0; it < 12; it++) {
        var acc = cen.map(function () { return [0, 0, 0, 0]; });
        cards.forEach(function (c2) {
          var bk = 0, bd2 = 1e9; for (var k2 = 0; k2 < K; k2++) { var q = cen[k2], dd = (F[c2 * 3] - q[0]) * (F[c2 * 3] - q[0]) + (F[c2 * 3 + 1] - q[1]) * (F[c2 * 3 + 1] - q[1]) + (F[c2 * 3 + 2] - q[2]) * (F[c2 * 3 + 2] - q[2]); if (dd < bd2) { bd2 = dd; bk = k2; } }
          ass[c2] = bk; var A2 = acc[bk], w = cnt[c2]; A2[0] += F[c2 * 3] * w; A2[1] += F[c2 * 3 + 1] * w; A2[2] += F[c2 * 3 + 2] * w; A2[3] += w;
        });
        acc.forEach(function (A2, k2) { if (A2[3]) cen[k2] = [A2[0] / A2[3], A2[1] / A2[3], A2[2] / A2[3]]; });
      }
    } else cen.push([I.C.x, I.C.y - I.R0, I.C.z]);
    // each bundle's length, from its cards
    var len = new Float32Array(K), dsK = cen.map(function () { return []; });
    for (i = 0; i < n; i += 2) { var a2 = ass[comp[i]]; if (a2 >= 0 && d[i] > 0) dsK[a2].push(d[i]); }
    for (var k3 = 0; k3 < K; k3++) len[k3] = Math.max(0.02, pct(dsK[k3], 0.97) || Lfree || 0.02);
    // each vertex: its bundle (k1), the next one (k2) and how much of each, from its card (or, in a big
    // piece like the hair cap, from itself)
    var k1 = new Int8Array(n), k2a = new Int8Array(n), wb = new Float32Array(n);
    var dk = new Float32Array(K);
    var near2 = function (x, y, z, own) {
      for (var q = 0; q < K; q++) { var c3 = cen[q]; dk[q] = (x - c3[0]) * (x - c3[0]) + (y - c3[1]) * (y - c3[1]) + (z - c3[2]) * (z - c3[2]); }
      var b1 = own; if (b1 < 0) { b1 = 0; for (q = 1; q < K; q++) if (dk[q] < dk[b1]) b1 = q; }
      var b2 = -1; for (q = 0; q < K; q++) if (q !== b1 && (b2 < 0 || dk[q] < dk[b2])) b2 = q;
      return [b1, b2 < 0 ? b1 : b2, b2 < 0 ? 0 : Math.min(0.5, dk[b1] / (dk[b1] + dk[b2] + 1e-9))];
    };
    var cardNear = new Map();
    for (i = 0; i < n; i++) {
      var c4 = comp[i], r4;
      if (ass[c4] >= 0) { r4 = cardNear.get(c4); if (!r4) { r4 = near2(F[c4 * 3], F[c4 * 3 + 1], F[c4 * 3 + 2], ass[c4]); cardNear.set(c4, r4); } }
      else r4 = near2(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], -1);
      k1[i] = r4[0]; k2a[i] = r4[1]; wb[i] = r4[2];
    }
    A = { print: pr, bodySig: I.sig, K: K, len: len, d: d, k1: k1, k2: k2a, wb: wb, Lfree: Lfree, n: n };
    ANA.set(pa, A);
    return A;
  }
  // the vertex attributes: which guide points move each vertex, and how much
  function bindAttrs(m, A) {
    var g = m.geometry, n = A.n;
    if (g.attributes.aHairG && g.userData.hairBound === A) return;
    var G = new Float32Array(n * 4), Wt = new Float32Array(n * 4);
    for (var i = 0; i < n; i++) {
      var ks = [A.k1[i], A.k2[i]], ws = [1 - A.wb[i], A.wb[i]];
      for (var e = 0; e < 2; e++) {
        var k = ks[e], dl = A.len[k] / (NODES - 1), u = Math.max(0, Math.min(NODES - 1, A.d[i] / dl)), j = Math.min(NODES - 2, Math.floor(u)), f = u - j;
        G[i * 4 + e * 2] = k * NODES + j; G[i * 4 + e * 2 + 1] = k * NODES + j + 1;
        Wt[i * 4 + e * 2] = ws[e] * (1 - f); Wt[i * 4 + e * 2 + 1] = ws[e] * f;
      }
    }
    g.setAttribute("aHairG", new THREE.BufferAttribute(G, 4));
    g.setAttribute("aHairW", new THREE.BufferAttribute(Wt, 4));
    g.userData.hairBound = A;
  }
  // the guide points at rest (bind space), from the hair as it is drawn (with its push), and their bones
  function nodesOf(m, R, A, push, I) {
    var K = A.K, NN = K * NODES, sum = new Float32Array(NN * 4), P = R.P, n = A.n;
    var sk = m.isSkinnedMesh ? m.geometry.attributes.skinIndex : null, sw = m.isSkinnedMesh ? m.geometry.attributes.skinWeight : null;
    var bw = []; for (var q = 0; q < NN; q++) bw.push({});
    for (var i = 0; i < n; i++) {
      var k = A.k1[i], dl = A.len[k] / (NODES - 1), j = Math.round(Math.max(0, Math.min(NODES - 1, A.d[i] / dl))), nd = k * NODES + j;
      if (A.d[i] < 0 && j === 0 && A.d[i] < -0.02) continue;
      sum[nd * 4] += P[i * 3] + (push ? push[i * 3] : 0); sum[nd * 4 + 1] += P[i * 3 + 1] + (push ? push[i * 3 + 1] : 0); sum[nd * 4 + 2] += P[i * 3 + 2] + (push ? push[i * 3 + 2] : 0); sum[nd * 4 + 3]++;
      if (sk && (i % 3 === 0)) for (var c = 0; c < 4; c++) { var w = sw.getComponent(i, c); if (w > 0) { var b = Math.round(sk.getComponent(i, c)); bw[nd][b] = (bw[nd][b] || 0) + w; } }
    }
    var rest = new Float32Array(NN * 3), skin = [];
    for (var k2 = 0; k2 < K; k2++) for (var j2 = 0; j2 < NODES; j2++) {
      var id = k2 * NODES + j2;
      if (sum[id * 4 + 3]) { rest[id * 3] = sum[id * 4] / sum[id * 4 + 3]; rest[id * 3 + 1] = sum[id * 4 + 1] / sum[id * 4 + 3]; rest[id * 3 + 2] = sum[id * 4 + 2] / sum[id * 4 + 3]; }
      else rest[id * 3] = NaN;
    }
    // empty levels: in between their neighbours (or on from the last one)
    for (k2 = 0; k2 < K; k2++) {
      var base = k2 * NODES;
      if (isNaN(rest[base * 3])) { rest[base * 3] = I.C.x; rest[base * 3 + 1] = I.C.y - I.R0; rest[base * 3 + 2] = I.C.z; }
      for (j2 = 1; j2 < NODES; j2++) {
        id = base + j2; if (!isNaN(rest[id * 3])) continue;
        var nx = -1; for (var j3 = j2 + 1; j3 < NODES; j3++) if (!isNaN(rest[(base + j3) * 3])) { nx = j3; break; }
        for (var ax = 0; ax < 3; ax++) {
          var p0 = rest[(id - 1) * 3 + ax];
          if (nx > 0) rest[id * 3 + ax] = p0 + (rest[(base + nx) * 3 + ax] - p0) / (nx - j2 + 1);
          else rest[id * 3 + ax] = p0 + (j2 > 1 ? p0 - rest[(id - 2) * 3 + ax] : (ax === 1 ? -A.len[k2] / (NODES - 1) : 0));
        }
      }
    }
    for (q = 0; q < NN; q++) {
      var e = Object.keys(bw[q]).map(function (b2) { return [+b2, bw[q][b2]]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 4), tot = 0;
      e.forEach(function (x) { tot += x[1]; });
      skin.push(e.length && tot > 0 ? e.map(function (x) { return [x[0], x[1] / tot]; }) : null);
    }
    // a node with no bones of its own (an object on a bone): that bone; else the one before it
    for (q = 0; q < NN; q++) if (!skin[q]) skin[q] = m.isSkinnedMesh ? (q % NODES ? skin[q - 1] : [[I.BO.head, 1]]) : [[R.bone, 1]];
    for (q = 0; q < NN; q++) if (!skin[q]) skin[q] = [[I.BO.head, 1]];
    return { rest: rest, skin: skin };
  }

  /* ---------------- the shader ---------------- */
  function uniformsFor() { return { uHairD: { value: new Float32Array(MAXN * 3) }, uHairOn: { value: 0 }, uHairPushOn: { value: 1 }, uHairC: { value: new Float32Array(MAXC * 8) }, uHairNC: { value: 0 }, uHairCs: { value: 1 } }; }
  /* Every hair vertex, after the swing, is also kept out of the body's collision shapes as she
     stands now (head, neck, chest and back, collarbones, upper arms; clothed): the push above is
     made for the body as it was modelled, and her shoulders move when her arms do. It may sit as
     deep in each shape as it was modelled (aHairCa, aHairCb: shapes 0-3, 4-7). */
  var COLS = "if (uHairNC > 0.5) { for (int hc = 0; hc < " + MAXC + "; hc++) { if (float(hc) >= uHairNC) break; vec4 hA = uHairC[hc * 2]; vec4 hB = uHairC[hc * 2 + 1]; vec3 hab = hB.xyz - hA.xyz;" +
    " float ht = clamp(dot(transformed - hA.xyz, hab) / max(dot(hab, hab), 1e-8), 0.0, 1.0); vec3 hd = transformed - (hA.xyz + hab * ht); float hl = length(hd);" +
    " float hal = hc == 0 ? aHairCa.x : hc == 1 ? aHairCa.y : hc == 2 ? aHairCa.z : hc == 3 ? aHairCa.w : hc == 4 ? aHairCb.x : hc == 5 ? aHairCb.y : hc == 6 ? aHairCb.z : aHairCb.w; float hp = hA.w - hal * uHairCs - hl;" +
    " if (hp > 0.0 && hl > 1e-5) transformed += hd * (hp / hl); } }";
  var PARS = "attribute vec3 aHairPush;\nattribute vec4 aHairG;\nattribute vec4 aHairW;\nattribute vec4 aHairCa;\nattribute vec4 aHairCb;\nuniform vec3 uHairD[" + MAXN + "];\nuniform float uHairOn;\nuniform float uHairPushOn;\nuniform vec4 uHairC[" + (MAXC * 2) + "];\nuniform float uHairNC;\nuniform float uHairCs;\n";
  function wrap(q) {
    var prev = q.onBeforeCompile, prevKey = q.customProgramCacheKey;
    q.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      var U = this.userData.hairU; if (!U || sh.vertexShader.indexOf("uHairD") >= 0) return;
      sh.uniforms.uHairD = U.uHairD; sh.uniforms.uHairOn = U.uHairOn; sh.uniforms.uHairPushOn = U.uHairPushOn; sh.uniforms.uHairC = U.uHairC; sh.uniforms.uHairNC = U.uHairNC; sh.uniforms.uHairCs = U.uHairCs;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + PARS)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += aHairPush * uHairPushOn;")
        .replace("#include <skinning_vertex>", "#include <skinning_vertex>\nif (uHairOn > 0.0) transformed += uHairOn * (aHairW.x * uHairD[int(aHairG.x + 0.5)] + aHairW.y * uHairD[int(aHairG.y + 0.5)] + aHairW.z * uHairD[int(aHairG.z + 0.5)] + aHairW.w * uHairD[int(aHairG.w + 0.5)]);\n" + COLS);
    };
    q.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : "") + (this.userData.hairU ? "|hair2" : ""); };
    q.userData.hairWrap = true;
  }
  // a cut-out edge instead of blending (drawn in the right order), soft where the screen is antialiased
  function fixAlpha(q) {
    if (q.userData.hairAlpha) return;
    q.userData.hairAlpha = true;
    var aa = false; try { var ca = st.renderer.getContext().getContextAttributes(); aa = !!(ca && ca.antialias); } catch (e) { aa = false; }
    if (q.transparent && (q.map || q.alphaMap || q.opacity < 1)) { q.transparent = false; q.depthWrite = true; q.alphaTest = Math.max(q.alphaTest || 0, 0.4); if (q.opacity < 1) q.opacity = 1; }
    if (q.alphaTest > 0 && aa) q.alphaToCoverage = true;
    q.needsUpdate = true;
  }
  var OWNER = new WeakMap();     // a geometry -> the mesh whose push it carries
  function own(m) {
    var g = m.geometry, o = OWNER.get(g);
    if (o && o !== m && o.parent) {           // shared with another body (the crowd): a copy that shares everything but the push
      var c = new THREE.BufferGeometry();
      for (var k in g.attributes) if (k !== "aHairPush" && k !== "aHairCa" && k !== "aHairCb") c.setAttribute(k, g.attributes[k]);
      c.index = g.index; c.morphAttributes = g.morphAttributes; c.morphTargetsRelative = g.morphTargetsRelative;
      g.groups.forEach(function (gr) { c.addGroup(gr.start, gr.count, gr.materialIndex); });
      c.drawRange = { start: g.drawRange.start, count: g.drawRange.count };
      c.boundingSphere = g.boundingSphere ? g.boundingSphere.clone() : null; c.boundingBox = g.boundingBox ? g.boundingBox.clone() : null;
      c.userData = Object.assign({}, g.userData);
      m.geometry = g = c;
    }
    OWNER.set(g, m);
    return g;
  }
  function patch(m, U) {
    var mats = Array.isArray(m.material) ? m.material.slice() : [m.material], changed = false;
    mats.forEach(function (q, i) {
      if (!q) return;
      if (q.userData.hairU === U) { fixAlpha(q); return; }
      if (q.userData.hairU && q.userData.hairU !== U) {      // shared with another hair object: its own copy
        var n = q.clone(); n.onBeforeCompile = q.onBeforeCompile; n.customProgramCacheKey = q.customProgramCacheKey; n.userData = Object.assign({}, q.userData);
        mats[i] = q = n; changed = true;
      }
      if (!q.userData.hairWrap) wrap(q);
      q.userData.hairU = U; fixAlpha(q); q.needsUpdate = true;
    });
    if (changed) m.material = Array.isArray(m.material) ? mats : mats[0];
    var g = m.geometry, n2 = g.attributes.position.count;
    if (!g.attributes.aHairPush) g.setAttribute("aHairPush", new THREE.BufferAttribute(new Float32Array(n2 * 3), 3));
    if (!g.attributes.aHairCa) { g.setAttribute("aHairCa", new THREE.BufferAttribute(new Float32Array(n2 * 4), 4)); g.setAttribute("aHairCb", new THREE.BufferAttribute(new Float32Array(n2 * 4), 4)); }
    if (!g.attributes.aHairG) { g.setAttribute("aHairG", new THREE.BufferAttribute(new Float32Array(n2 * 4), 4)); g.setAttribute("aHairW", new THREE.BufferAttribute(new Float32Array(n2 * 4), 4)); }
  }

  /* ---------------- one hair object ---------------- */
  function settingsFor(e, key) {
    var c = e.cfg && e.cfg.phys && e.cfg.phys[key], o = {}, k;
    for (k in DEF) o[k] = c && c[k] !== undefined ? c[k] : DEF[k];
    o.wind = e.cfg && e.cfg.phys && e.cfg.phys.wind || 0;
    o.set = !!(c && c.on !== undefined);
    return o;
  }
  /* Hair follows the head and the spine only. A loaded model's hair is often weighted to the bones
     near it when it is rigged (an upper arm, a collarbone, the hips): then it swung with her arms,
     into her chest and her top. Those weights go to the head (at the head) or the top of the spine
     (hair lying on the back and the shoulders); the first ones are kept (userData.hairSkin0). */
  function fixSkin(m, I) {
    var g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!si || !sw || g.userData.hairSkinFixed) return 0;
    var n = si.count, SI = new Float32Array(n * 4), SW = new Float32Array(n * 4), moved = 0, v = V(), up = I.up, hh = I.bp.head.dot(up), top = I.BO.top, head = I.BO.head;
    for (var i = 0; i < n; i++) {
      var acc = {}, bad = 0;
      for (var k = 0; k < 4; k++) {
        var b = Math.round(si.getComponent(i, k)), w = sw.getComponent(i, k); if (!(w > 0)) continue;
        var c = coreOf(g, b);
        if ((c === 1 || c === 2) && b !== I.BO.hips) acc[b] = (acc[b] || 0) + w; else bad += w;
      }
      if (bad > 0.001) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.bindMatrix);
        var t = Math.max(0, Math.min(1, (hh - v.dot(up)) / 0.12));      // 0 at the base of the skull, 1 lower down
        acc[head] = (acc[head] || 0) + bad * (1 - t); acc[top] = (acc[top] || 0) + bad * t; moved++;
      }
      var e = Object.keys(acc).map(function (x) { return [+x, acc[x]]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 4), tot = 0;
      e.forEach(function (x) { tot += x[1]; });
      for (k = 0; k < 4; k++) { SI[i * 4 + k] = e[k] ? e[k][0] : 0; SW[i * 4 + k] = e[k] && tot > 0 ? e[k][1] / tot : 0; }
      if (!e.length) { SI[i * 4] = head; SW[i * 4] = 1; }
    }
    g.userData.hairSkinFixed = true;
    if (!moved) return 0;
    g.userData.hairSkin0 = { si: si, sw: sw };
    g.setAttribute("skinIndex", new THREE.BufferAttribute(SI, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(SW, 4));
    return moved;
  }
  function makeSim(m, rig, I, key) {
    var fixed = m.isSkinnedMesh ? fixSkin(m, I) : 0;
    var R = restOf(m, rig, I); if (!R) return null;
    if (!m.isSkinnedMesh) R.bone = boneOfItem(m, rig);
    var g = own(m);
    var sim = { m: m, rig: rig, key: key, geo: g, print: printOf(g.attributes.position.array), U: uniformsFor(), R: R, A: null, ver: -1, X: null, mrel: m.isSkinnedMesh ? null : R.M.elements.slice(), bind: m.isSkinnedMesh ? m.bindMatrix.elements.slice() : null, skinFixed: fixed };
    patch(m, sim.U);
    return sim;
  }
  // the push and the guide chains for the clothes she wears now
  function refit(sim, I, near) {
    var m = sim.m, g = m.geometry, t0 = performance.now();
    var pu = pushOf(sim.R, I), arr = g.attributes.aHairPush.array, n = pu.push.length / 3, v = V();
    var back = sim.R.back; sim.tPush = performance.now() - t0;
    for (var i = 0; i < n; i++) { v.set(pu.push[i * 3], pu.push[i * 3 + 1], pu.push[i * 3 + 2]); if (v.x || v.y || v.z) v.applyMatrix3(back); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
    sim.fixed = near ? posedFix(sim, I) : 0;
    if (sim.fixed) {         // the push in bind space again (for the guides and the shapes below)
      var M3 = new THREE.Matrix3().setFromMatrix4(sim.R.M).elements;
      for (i = 0; i < n; i++) { var lx = arr[i * 3], ly = arr[i * 3 + 1], lz = arr[i * 3 + 2]; pu.push[i * 3] = M3[0] * lx + M3[3] * ly + M3[6] * lz; pu.push[i * 3 + 1] = M3[1] * lx + M3[4] * ly + M3[7] * lz; pu.push[i * 3 + 2] = M3[2] * lx + M3[5] * ly + M3[8] * lz; }
    }
    g.attributes.aHairPush.needsUpdate = true;
    sim.pushB = pu.push; sim.pushed = pu.moved; sim.pushMax = pu.max;
    var tA = performance.now(), A = sim.A = analyse(m, sim.R, I); sim.tAn = performance.now() - tA;
    sim.free = A.Lfree;
    bindAttrs(m, A);
    var NB = nodesOf(m, sim.R, A, pu.push, I);
    sim.K = A.K; sim.NN = A.K * NODES; sim.rest = NB.rest; sim.skin = NB.skin;
    sim.seg = new Float32Array(sim.NN);
    // how far along its strand each point is, for its stiffness (short strands are stiff all along)
    sim.ue = new Float32Array(sim.NN); sim.bl = new Float32Array(sim.NN);
    for (var q = 0; q < sim.NN; q++) { var bl = A.len[Math.floor(q / NODES)] || 0; sim.bl[q] = bl; sim.ue[q] = (q % NODES) / (NODES - 1) * Math.min(1, bl / 0.3); }
    for (q = 0; q < sim.NN; q++) if (q % NODES) sim.seg[q] = Math.hypot(sim.rest[q * 3] - sim.rest[q * 3 - 3], sim.rest[q * 3 + 1] - sim.rest[q * 3 - 2], sim.rest[q * 3 + 2] - sim.rest[q * 3 - 1]);
    // how deep each guide point sits in each collision shape at rest (it may never go deeper)
    sim.allow = new Float32Array(sim.NN * I.cols.length);
    for (q = 0; q < sim.NN; q++) I.cols.forEach(function (c, ci) { sim.allow[q * I.cols.length + ci] = Math.min(0, sdCap(sim.rest[q * 3], sim.rest[q * 3 + 1], sim.rest[q * 3 + 2], c.a, c.b, c.r + RN)); });
    // how deep each hair vertex sits in each group of shapes as it was modelled (pushed)
    var ca = [g.attributes.aHairCa.array, g.attributes.aHairCb.array], RP = sim.R.P, PB = pu.push, nc = Math.min(MAXC, I.cols.length);
    ca[0].fill(0); ca[1].fill(0);
    for (i = 0; i < n; i++) {
      var x0 = RP[i * 3] + PB[i * 3], y0 = RP[i * 3 + 1] + PB[i * 3 + 1], z0 = RP[i * 3 + 2] + PB[i * 3 + 2];
      for (var ci = 0; ci < nc; ci++) { var c = I.cols[ci], dd = -sdCap(x0, y0, z0, c.a, c.b, c.r + RV); if (dd > 0) ca[ci >> 2][i * 4 + (ci & 3)] = dd; }
    }
    g.attributes.aHairCa.needsUpdate = true; g.attributes.aHairCb.needsUpdate = true; sim.hasCa = true;
    sim.ver = I.ver; sim.X = null;
    sim.fitMs = performance.now() - t0;
  }
  /* The push above is made for the body as it was modelled (arms out). With her arms down her
     shoulders and the top on them bulge forwards and up, into hair lying on them: the hair is
     checked against her body and clothes as she stands now (each skinned on the CPU, once per
     fit) and lifted out of them where it is inside; the lift is added to the push. */
  // per bone: world = sum of weight * (this matrix * vertex) for a skinned mesh as it stands now
  function skinMats(m) {
    var sk = m.skeleton, out = new Float32Array(sk.bones.length * 16), pre = new THREE.Matrix4().multiplyMatrices(m.matrixWorld, m.bindMatrixInverse), t = new THREE.Matrix4();
    for (var b = 0; b < sk.bones.length; b++) { t.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).premultiply(pre).multiply(m.bindMatrix); out.set(t.elements, b * 16); }
    return out;
  }
  function skinAt(C, si, sw, i, x, y, z, o) {
    var X = 0, Y = 0, Z = 0;
    for (var k = 0; k < 4; k++) {
      var w = sw.getComponent(i, k); if (!(w > 0)) continue;
      var e = si.getComponent(i, k) * 16;
      X += w * (C[e] * x + C[e + 4] * y + C[e + 8] * z + C[e + 12]); Y += w * (C[e + 1] * x + C[e + 5] * y + C[e + 9] * z + C[e + 13]); Z += w * (C[e + 2] * x + C[e + 6] * y + C[e + 10] * z + C[e + 14]);
    }
    o[0] = X; o[1] = Y; o[2] = Z;
  }
  // (keys of points near the hair, from 1 m below its box: unique to 50 m)
  var CELL = 0.03, QK = function (x, y, z) { return x * 1e10 + y * 1e5 + z; };
  // a body or garment as it stands now, where the hair is (box): points, welded normals, a grid
  function surfOf(m, box) {
    var g = m.geometry, pos = g.attributes.position, n = pos.count, P = new Float32Array(n * 3), ok = new Uint8Array(n), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    var bx = box.min.x - 1, by = box.min.y - 1, bz = box.min.z - 1;
    var cut = g.attributes.aCut ? g.attributes.aCut.array : null, morph = m.morphTargetInfluences && m.morphTargetInfluences.some(function (x) { return x; });
    var C = si && sw && !morph ? skinMats(m) : null, o = [0, 0, 0], v = V(), i;
    for (i = 0; i < n; i++) {
      if (cut && cut[i] <= 0) continue;
      if (C) skinAt(C, si, sw, i, pos.getX(i), pos.getY(i), pos.getZ(i), o);
      else { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); o[0] = v.x; o[1] = v.y; o[2] = v.z; }
      P[i * 3] = o[0]; P[i * 3 + 1] = o[1]; P[i * 3 + 2] = o[2];
      if (o[0] > box.min.x && o[0] < box.max.x && o[1] > box.min.y && o[1] < box.max.y && o[2] > box.min.z && o[2] < box.max.z) ok[i] = 1; else ok[i] = 2;
    }
    var N = new Float32Array(n * 3), ix = g.index ? g.index.array : null, tc = ix ? ix.length : n, used = new Uint8Array(n);
    for (var t = 0; t < tc; t += 3) {
      var a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2;
      if (!ok[a] || !ok[b] || !ok[c] || (ok[a] === 2 && ok[b] === 2 && ok[c] === 2)) continue;
      var ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      N[a * 3] += nx; N[a * 3 + 1] += ny; N[a * 3 + 2] += nz; N[b * 3] += nx; N[b * 3 + 1] += ny; N[b * 3 + 2] += nz; N[c * 3] += nx; N[c * 3 + 1] += ny; N[c * 3 + 2] += nz;
      used[a] = used[b] = used[c] = 1;
    }
    var weld = new Map(), k;
    for (i = 0; i < n; i++) { if (!used[i]) continue; k = QK(Math.round((P[i * 3] - bx) * 2e3), Math.round((P[i * 3 + 1] - by) * 2e3), Math.round((P[i * 3 + 2] - bz) * 2e3)); var L = weld.get(k); if (L) L.push(i); else weld.set(k, [i]); }
    weld.forEach(function (L) { if (L.length < 2) return; var x = 0, y = 0, z = 0; L.forEach(function (j) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; }); L.forEach(function (j) { N[j * 3] = x; N[j * 3 + 1] = y; N[j * 3 + 2] = z; }); });
    var map = new Map();
    for (i = 0; i < n; i++) {
      if (!used[i] || ok[i] !== 1) continue;
      var l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
      k = QK(Math.floor((P[i * 3] - bx) / CELL), Math.floor((P[i * 3 + 1] - by) / CELL), Math.floor((P[i * 3 + 2] - bz) / CELL));
      var Lc = map.get(k); if (Lc) Lc.push(i); else map.set(k, [i]);
    }
    return { P: P, N: N, map: map, o: [bx, by, bz] };
  }
  function nearSurf(S, x, y, z, R) {
    var P = S.P, cx = Math.floor((x - S.o[0]) / CELL), cy = Math.floor((y - S.o[1]) / CELL), cz = Math.floor((z - S.o[2]) / CELL), bd = R * R, bi = -1;
    for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var d = -1; d <= 1; d++) {
      var L = S.map.get(QK(cx + a, cy + b, cz + d)); if (!L) continue;
      for (var j = 0; j < L.length; j++) { var i = L[j], dx = P[i * 3] - x, dy = P[i * 3 + 1] - y, dz = P[i * 3 + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q < bd) { bd = q; bi = i; } }
    }
    return bi;
  }
  function posedFix(sim, I) {
    var m = sim.m, rig = sim.rig, g = m.geometry, T0 = performance.now();
    rig.root.updateMatrixWorld(true);
    var pos = g.attributes.position, arr = g.attributes.aHairPush.array, n = pos.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    var C = m.isSkinnedMesh && si && sw ? skinMats(m) : null, MW = m.matrixWorld.elements;
    var headY = rig.skeleton.bones[I.BO.head].getWorldPosition(V()).y - 0.02;
    // the hair below the head, as it is drawn now (pushed, no swing)
    var W = new Float32Array(n * 3), low = [], o = [0, 0, 0], box = new THREE.Box3(), pt = V(), i;
    for (i = 0; i < n; i++) {
      var x = pos.getX(i) + arr[i * 3], y = pos.getY(i) + arr[i * 3 + 1], z = pos.getZ(i) + arr[i * 3 + 2];
      if (C) skinAt(C, si, sw, i, x, y, z, o);
      else { o[0] = MW[0] * x + MW[4] * y + MW[8] * z + MW[12]; o[1] = MW[1] * x + MW[5] * y + MW[9] * z + MW[13]; o[2] = MW[2] * x + MW[6] * y + MW[10] * z + MW[14]; }
      if (o[1] > headY) continue;
      W[i * 3] = o[0]; W[i * 3 + 1] = o[1]; W[i * 3 + 2] = o[2]; low.push(i); box.expandByPoint(pt.set(o[0], o[1], o[2]));
    }
    if (!low.length) return 0;
    box.expandByScalar(0.06);
    var surfs = [];
    try {
      if (I.bodyMesh && I.bodyMesh.visible && I.bodyMesh.parent) surfs.push(surfOf(I.bodyMesh, box));
      (rig._cloth || []).forEach(function (c) { if (c.parent && c.visible && c.isSkinnedMesh && c.geometry.attributes.position) surfs.push(surfOf(c, box)); });
    } catch (e) { return 0; }
    if (!surfs.length) return 0;
    sim.tSurf = performance.now() - T0;
    var L3 = new THREE.Matrix3(), dw = V(), acc = V(), fixed = 0, e3 = L3.elements;
    for (var li = 0; li < low.length; li++) {
      i = low[li];
      var wx = W[i * 3], wy = W[i * 3 + 1], wz = W[i * 3 + 2], moved = false;
      for (var pass = 0; pass < 2; pass++) {
        var best = 0;
        for (var s = 0; s < surfs.length; s++) {
          var S = surfs[s], q = nearSurf(S, wx, wy, wz, 0.045); if (q < 0) continue;
          var P = S.P, N = S.N, dx = wx - P[q * 3], dy = wy - P[q * 3 + 1], dz = wz - P[q * 3 + 2], d = dx * N[q * 3] + dy * N[q * 3 + 1] + dz * N[q * 3 + 2];
          var lat = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - d * d));
          if (d < 0.001 && lat < 0.015 && 0.004 - d > best) { best = 0.004 - d; dw.set(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]).multiplyScalar(Math.min(best, 0.04)); }
        }
        if (!best) break;
        wx += dw.x; wy += dw.y; wz += dw.z;
        // back into the mesh's own space: the inverse of how this vertex is skinned now
        if (C) {
          for (var k = 0; k < 9; k++) e3[k] = 0;
          for (k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (!(w > 0)) continue; var b = si.getComponent(i, k) * 16; e3[0] += w * C[b]; e3[1] += w * C[b + 1]; e3[2] += w * C[b + 2]; e3[3] += w * C[b + 4]; e3[4] += w * C[b + 5]; e3[5] += w * C[b + 6]; e3[6] += w * C[b + 8]; e3[7] += w * C[b + 9]; e3[8] += w * C[b + 10]; }
        } else L3.setFromMatrix4(m.matrixWorld);
        L3.invert(); acc.copy(dw).applyMatrix3(L3);
        arr[i * 3] += acc.x; arr[i * 3 + 1] += acc.y; arr[i * 3 + 2] += acc.z; moved = true;
      }
      if (moved) fixed++;
    }
    sim.tFix = performance.now() - T0;
    return fixed;
  }
  var RN = 0.008;     // a guide point's own thickness
  var tmpQ = null;
  function sdCap(x, y, z, a, b, r) {
    var abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz, t = l2 > 1e-9 ? ((x - a.x) * abx + (y - a.y) * aby + (z - a.z) * abz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var dx = x - (a.x + abx * t), dy = y - (a.y + aby * t), dz = z - (a.z + abz * t), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (tmpQ) { tmpQ[0] = d > 1e-6 ? dx / d : 0; tmpQ[1] = d > 1e-6 ? dy / d : 1; tmpQ[2] = d > 1e-6 ? dz / d : 0; }
    return d - r;
  }

  /* ---------------- the step ---------------- */
  var Bm = [], m4 = null, e3 = null;
  function boneMat(rig, b, out) { return out.multiplyMatrices(rig.skeleton.bones[b].matrixWorld, rig.skeleton.boneInverses[b]); }
  // where the guide points are as the body stands now (no physics), and the "down" each was modelled with
  function kinematic(sim, I, K, D) {
    var rig = sim.rig, cache = {}, NN = sim.NN, up = I.up;
    for (var q = 0; q < NN; q++) {
      var sk = sim.skin[q], x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0, rx = sim.rest[q * 3], ry = sim.rest[q * 3 + 1], rz = sim.rest[q * 3 + 2];
      for (var e = 0; e < sk.length; e++) {
        var b = sk[e][0], w = sk[e][1], M = cache[b]; if (!M) { M = cache[b] = boneMat(rig, b, new THREE.Matrix4()).elements; }
        x += w * (M[0] * rx + M[4] * ry + M[8] * rz + M[12]); y += w * (M[1] * rx + M[5] * ry + M[9] * rz + M[13]); z += w * (M[2] * rx + M[6] * ry + M[10] * rz + M[14]);
        dx -= w * (M[4] * up.y + M[0] * up.x + M[8] * up.z); dy -= w * (M[5] * up.y + M[1] * up.x + M[9] * up.z); dz -= w * (M[6] * up.y + M[2] * up.x + M[10] * up.z);
      }
      K[q * 3] = x; K[q * 3 + 1] = y; K[q * 3 + 2] = z;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; D[q * 3] = dx / dl; D[q * 3 + 1] = dy / dl; D[q * 3 + 2] = dz / dl;
    }
    // the collision shapes, posed
    var cols = sim.colsW || (sim.colsW = []);
    I.cols.forEach(function (c, ci) {
      var w = cols[ci] || (cols[ci] = { a: V(), b: V(), r: 0 });
      var Ma = cache[c.ba] || (cache[c.ba] = boneMat(rig, c.ba, new THREE.Matrix4()).elements), Mb = cache[c.bb] || (cache[c.bb] = boneMat(rig, c.bb, new THREE.Matrix4()).elements);
      w.a.set(c.a.x, c.a.y, c.a.z).applyMatrix4({ elements: Ma }); w.b.set(c.b.x, c.b.y, c.b.z).applyMatrix4({ elements: Mb }); w.r = c.r;
    });
    cols.length = I.cols.length;
    // her world scale (a body scaled in the scene: lengths and shapes scale with it)
    var M0 = cache[sim.skin[0][0][0]] || boneMat(rig, sim.skin[0][0][0], new THREE.Matrix4()).elements;
    sim.scale = Math.cbrt(Math.abs(new THREE.Matrix4().fromArray(M0).determinant())) || 1;
    cols.forEach(function (w) { w.r = w.r * sim.scale; });
  }
  /* Each guide point is its place as the body stands now (K) plus an offset (Y) that is a damped
     spring: pulled back to 0 (stiffer near the scalp), shaken by how fast its place speeds up or
     turns (inertia), blown back by the air as she moves, and hung by gravity as far as the head has
     tilted from how the hair was modelled. Then the chain keeps its lengths and stays out of the
     body. Steps of at most 1/45 s whatever the frame rate (a very slow frame swings less, never wildly). */
  function step(sim, I, dt, frameDt) {
    var NN = sim.NN; if (!NN) return;
    if (!sim.X) {
      sim.X = new Float32Array(NN * 3); sim.Y = new Float32Array(NN * 3); sim.Yv = new Float32Array(NN * 3); sim.K0 = new Float32Array(NN * 3); sim.K1 = new Float32Array(NN * 3);
      sim.Dn = new Float32Array(NN * 3); sim.Kt = new Float32Array(NN * 3); sim.KV = new Float32Array(NN * 3); sim.KA = new Float32Array(NN * 3);
      kinematic(sim, I, sim.K1, sim.Dn); sim.X.set(sim.K1); sim.K0.set(sim.K1); sim.t = 0; sim.kvOk = false;
      return;
    }
    sim.K0.set(sim.K1);
    kinematic(sim, I, sim.K1, sim.Dn);
    var X = sim.X, Y = sim.Y, Yv = sim.Yv, K0 = sim.K0, K1 = sim.K1, Dn = sim.Dn, Kt = sim.Kt, KV = sim.KV, KA = sim.KA, seg = sim.seg, sc = sim.scale || 1, q, o;
    // a jump in place (a teleport, a new animation pose, a long pause): start again from here
    var jump = 0; for (q = 0; q < NN; q += NODES) jump = Math.max(jump, Math.abs(K1[q * 3] - K0[q * 3]) + Math.abs(K1[q * 3 + 1] - K0[q * 3 + 1]) + Math.abs(K1[q * 3 + 2] - K0[q * 3 + 2]));
    if (jump > 1.5 || frameDt > 0.5) { X.set(K1); Y.fill(0); Yv.fill(0); sim.kvOk = false; return; }
    // how fast each point's place moves, and speeds up (per frame; kept sane)
    var fd = Math.max(frameDt, 1 / 240), AMAX = 25;
    for (q = 0; q < NN * 3; q++) {
      var kv = (K1[q] - K0[q]) / fd, ka = sim.kvOk ? (kv - KV[q]) / fd : 0;
      KA[q] = ka > AMAX ? AMAX : ka < -AMAX ? -AMAX : ka; KV[q] = kv;
    }
    sim.kvOk = true;
    var S = sim.S, steps = Math.max(1, Math.min(15, Math.ceil(frameDt / dt - 0.01))), h = Math.min(frameDt / steps, 1 / 45);
    var fTip = 0.55 + 1.6 * S.stiff, fRoot = 4.5, zeta = 0.07 + 0.5 * (1 - S.bounce), air = 0.9 - 0.4 * S.stiff;
    var g = 9.8 * S.weight, droop = (S.weight - 1) * 2.5;
    sim.t += frameDt;
    var wind = S.wind ? S.wind * 2.2 * (0.6 + 0.4 * Math.sin(sim.t * 1.7) * Math.sin(sim.t * 0.63 + 1.3)) : 0, wx = Math.cos(sim.t * 0.05), wz = Math.sin(sim.t * 0.05);
    var cols = sim.colsW, nc = cols.length, allow = sim.allow;
    tmpQ = tmpQ || [0, 0, 0];
    for (var s = 1; s <= steps; s++) {
      var f = s / steps;
      for (q = 0; q < NN * 3; q++) Kt[q] = K0[q] + (K1[q] - K0[q]) * f;
      for (q = 0; q < NN; q++) {
        var j = q % NODES; o = q * 3;
        if (!j) { X[o] = Kt[o]; X[o + 1] = Kt[o + 1]; X[o + 2] = Kt[o + 2]; continue; }
        var u = sim.ue[q], fr = fTip + (fRoot - fTip) * (1 - u) * (1 - u), w0 = 6.2832 * fr, k = w0 * w0, c = 2 * zeta * w0;
        var y0 = Y[o], y1 = Y[o + 1], y2 = Y[o + 2];
        // spring + damping, inertia, air, gravity, wind
        var ax = -k * y0 - c * Yv[o] - KA[o] - air * (KV[o] + Yv[o]) + g * (0 - Dn[o]) + wind * wx;
        var ay = -k * y1 - c * Yv[o + 1] - KA[o + 1] - air * (KV[o + 1] + Yv[o + 1]) + g * (-1 - Dn[o + 1]) - droop;
        var az = -k * y2 - c * Yv[o + 2] - KA[o + 2] - air * (KV[o + 2] + Yv[o + 2]) + g * (0 - Dn[o + 2]) + wind * wz;
        var vx = Yv[o] + ax * h, vy = Yv[o + 1] + ay * h, vz = Yv[o + 2] + az * h;
        var nx = Kt[o] + y0 + vx * h, ny = Kt[o + 1] + y1 + vy * h, nz = Kt[o + 2] + y2 + vz * h;
        // its length to the point above
        var px = X[o - 3], py = X[o - 2], pz = X[o - 1], ex = nx - px, ey = ny - py, ez = nz - pz, el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-6, L = seg[q] * sc;
        var tl = el > L * 1.04 ? L * 1.04 : el < L * 0.9 ? L * 0.9 : el;
        nx = px + ex / el * tl; ny = py + ey / el * tl; nz = pz + ez / el * tl;
        // never far from its place
        var mx = (0.004 + 0.5 * u * u * sim.bl[q]) * sc, ddx = nx - Kt[o], ddy = ny - Kt[o + 1], ddz = nz - Kt[o + 2], dd = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
        if (dd > mx) { nx = Kt[o] + ddx / dd * mx; ny = Kt[o + 1] + ddy / dd * mx; nz = Kt[o + 2] + ddz / dd * mx; }
        // out of the body (no deeper than it was modelled)
        for (var ci = 0; ci < nc; ci++) {
          var cc = cols[ci], sd = sdCap(nx, ny, nz, cc.a, cc.b, cc.r + RN * sc), lim = allow[q * nc + ci] * sc;
          if (sd < lim) { var pd = lim - sd; nx += tmpQ[0] * pd; ny += tmpQ[1] * pd; nz += tmpQ[2] * pd; }
        }
        X[o] = nx; X[o + 1] = ny; X[o + 2] = nz;
        var Y0 = nx - Kt[o], Y1 = ny - Kt[o + 1], Y2 = nz - Kt[o + 2];
        vx = (Y0 - y0) / h; vy = (Y1 - y1) / h; vz = (Y2 - y2) / h;
        var vl = Math.sqrt(vx * vx + vy * vy + vz * vz); if (vl > 8) { vx *= 8 / vl; vy *= 8 / vl; vz *= 8 / vl; }
        Y[o] = Y0; Y[o + 1] = Y1; Y[o + 2] = Y2; Yv[o] = vx; Yv[o + 1] = vy; Yv[o + 2] = vz;
      }
    }
    // (a frame longer than the steps: the offsets stay as they are, the places are where she is now)
    if (frameDt > steps * h * 1.01) for (q = 0; q < NN; q++) {
      if (!(q % NODES)) continue; o = q * 3; var ox = K1[o] + Y[o], oy = K1[o + 1] + Y[o + 1], oz = K1[o + 2] + Y[o + 2];
      for (ci = 0; ci < nc; ci++) { var c2 = cols[ci], sd2 = sdCap(ox, oy, oz, c2.a, c2.b, c2.r + RN * sc), lim2 = allow[q * nc + ci] * sc; if (sd2 < lim2) { ox += tmpQ[0] * (lim2 - sd2); oy += tmpQ[1] * (lim2 - sd2); oz += tmpQ[2] * (lim2 - sd2); } }
      X[o] = ox; X[o + 1] = oy; X[o + 2] = oz;
    }
    sim.steps = (sim.steps || 0) + steps; stats.steps += steps;
  }
  // the guide points' offsets into the mesh's own space (the shader adds them after skinning)
  var inv3 = null;
  function upload(sim) {
    var m = sim.m, D = sim.U.uHairD.value, X = sim.X, K = sim.K1;
    if (!inv3) inv3 = new THREE.Matrix3();
    inv3.setFromMatrix4(m.matrixWorld).invert();
    var e = inv3.elements, mxd = 0;
    for (var q = 0; q < sim.NN; q++) {
      var dx = X[q * 3] - K[q * 3], dy = X[q * 3 + 1] - K[q * 3 + 1], dz = X[q * 3 + 2] - K[q * 3 + 2];
      D[q * 3] = e[0] * dx + e[3] * dy + e[6] * dz; D[q * 3 + 1] = e[1] * dx + e[4] * dy + e[7] * dz; D[q * 3 + 2] = e[2] * dx + e[5] * dy + e[8] * dz;
      var l = dx * dx + dy * dy + dz * dz; if (l > mxd) mxd = l;
    }
    sim.maxD = Math.sqrt(mxd);
  }

  // the collision shapes as she stands now, in the mesh's own space, for the graphics card
  var inv4 = null, RV = 0.003;
  function uploadCols(sim) {
    var m = sim.m, C = sim.U.uHairC.value, cols = sim.colsW || [], nc = Math.min(MAXC, cols.length);
    if (!inv4) inv4 = new THREE.Matrix4();
    inv4.copy(m.matrixWorld).invert();
    var ms = Math.cbrt(Math.abs(m.matrixWorld.determinant())) || 1, v = V();
    for (var c = 0; c < nc; c++) {
      var w = cols[c], o = c * 8;
      v.copy(w.a).applyMatrix4(inv4); C[o] = v.x; C[o + 1] = v.y; C[o + 2] = v.z; C[o + 3] = (w.r + RV * (sim.scale || 1)) / ms;
      v.copy(w.b).applyMatrix4(inv4); C[o + 4] = v.x; C[o + 5] = v.y; C[o + 6] = v.z; C[o + 7] = c;
    }
    sim.U.uHairNC.value = sim.U.__frozen || !sim.hasCa ? 0 : nc;
    sim.U.uHairCs.value = (sim.scale || 1) / ms;
  }

  /* ---------------- whose hair, every half second ---------------- */
  function playerKey() {
    var p = st.player; if (!p) return null;
    if (p.resident) return "res:" + p.resident.id;
    return "cast:" + (LVS.Cast && LVS.Cast.active ? LVS.Cast.active() : "hero");
  }
  function loadCfg(key) { if (!key) return null; try { return JSON.parse(localStorage.getItem("lvs-hair-" + key) || "null"); } catch (e) { return null; } }
  function candidates() {
    var out = [], p = st.player, cam = st.camera ? st.camera.position : null, seen = new Set();
    var add = function (rig, key, root, player) {
      if (!rig || !rig.skeleton || rig.isProcedural || !root || seen.has(rig)) return;
      if (!player && (!root.visible || !root.parent)) return;
      var wp = root.getWorldPosition(V()), d = cam ? wp.distanceTo(cam) : 0;
      if (!player && d > FAR) return;
      seen.add(rig); out.push({ rig: rig, key: key, d: player ? 0 : d, player: !!player });
    };
    if (p && p.rig) add(p.rig, playerKey(), p.rig.root, true);
    if (LVS.Cast && LVS.Cast.recs) Object.keys(LVS.Cast.recs).forEach(function (id) { var pe = LVS.Cast.recs[id].ped; if (pe && !pe.off && pe.cust && pe.cust.rig) add(pe.cust.rig, "cast:" + id, pe.cust.rig.root); });
    var POP = LVS.Population && LVS.Population.ready && LVS.Population.ready() ? LVS.Population : null;
    // (nobody of a real place but the one you play: the first fit of a head of hair takes 0.1-0.5 s, and there new people keep coming)
    if (POP && POP.near) POP.near().forEach(function (R) { if (!R.loc && R.rig && R.root) add(R.rig, null, R.root); });
    extra.forEach(function (r) { add(r, null, r.root); });
    out.sort(function (a, b) { return a.d - b.d; });
    return out.slice(0, MAXRIGS);
  }
  var active = [];      // { rig, key, d, cfg, I, sims: [] }
  var extra = [];       // (tests: more bodies)
  var scanT = 0, hiddenAt = 0;
  function hairMeshes(rig) {
    var out = [];
    rig.root.traverse(function (o) {
      if (!o.isMesh || !o.visible || o.userData.hairAcc) return;
      var vis = true, q = o; while (q && q !== rig.root) { if (!q.visible) { vis = false; break; } q = q.parent; }
      if (!vis) return;
      if (o.userData.hairItem || o.userData.invHair) { if (!o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) out.push(o); return; }     // (Hair Studio ➕, 🎒 hair from someone else: on the head bone)
      if (o.isSkinnedMesh && o.skeleton === rig.skeleton && isHair(o)) out.push(o);
    });
    return out;
  }
  function keyOf(rig, m) {
    if (m.userData.invHair && m.userData.invForeign) return "inv:" + m.userData.invForeign;
    var o = m, it = null; while (o && o !== rig.root) { if (/^hair-item-/.test(o.name || "")) it = o.name.slice(10); o = o.parent; }
    if (it) { var path = [], z = m; while (z && z.name !== "hair-item-" + it) { path.unshift(z.parent ? z.parent.children.indexOf(z) : 0); z = z.parent; } return "item:" + it + ":" + path.join("."); }
    var p = [], x = m; while (x && x !== rig.root) { p.unshift((x.name || "") + "#" + (x.parent ? x.parent.children.indexOf(x) : 0)); x = x.parent; } return p.join("/");
  }
  function styleOf(m) { var q = matsOf(m)[0]; return q && q.userData && q.userData.hairStyle; }
  // on by default for long hair (a ponytail, a braid, open hair); off for short hair and buns
  function defaultOn(sim) { return (sim.free || 0) > 0.12 && styleOf(sim.m) !== "bun" && !/\bbun|bob|short|pixie|crop/i.test(nameOf(sim.m)); }
  // a body's first fit and a new fit after a change of clothes take a while (0.1-0.5 s): one
  // body a scan (the one you play at once), the others in the next scans
  function needsFit(rig) {
    var I = rig._hairBody; if (!I || I.clothSig !== clothSig(rig)) return true;
    var W = LVS.Wardrobe, body = W && W.bodyOf ? W.bodyOf(rig) : null;
    return !!body && body.geometry.uuid !== I.bodyGeo;
  }
  function scan() {
    var C = candidates(), keep = [], budget = 1;
    C.forEach(function (c) {
      var old = active.filter(function (a) { return a.rig === c.rig; })[0];
      if (!c.player && needsFit(c.rig)) { if (budget <= 0) { if (old) keep.push(old); return; } budget--; }
      var e = active.filter(function (a) { return a.rig === c.rig; })[0] || { rig: c.rig, sims: [] };
      e.key = c.key; e.d = c.d; e.player = c.player;
      var s = c.key ? localStorage.getItem("lvs-hair-" + c.key) : null;
      if (s !== e.cfgStr) { e.cfgStr = s; e.cfg = loadCfg(c.key); }
      if (!c.player) applyAdjs(c.rig, e.cfg);
      try { e.I = bodyInfo(c.rig); } catch (err) { if (window.console) console.warn("Hair physics:", err); e.I = null; }
      if (!e.I) return;
      var ms = hairMeshes(c.rig), sims = [];
      ms.forEach(function (m) {
        var sim = e.sims.filter(function (x) { return x.m === m; })[0];
        // ✋ moved, turned, sized or lengthened (js/05h placeObj): fitted again (its rest, its push, its chains,
        // how deep it may sit in the body) once it has been still for a moment
        var busy = m.userData.adjBusy && performance.now() - m.userData.adjBusy < 700;
        if (sim && sim.geo === m.geometry && sim.A && busy) { sim.S = settingsFor(e, sim.key); sims.push(sim); return; }
        if (sim && (sim.geo !== m.geometry || sim.print !== printOf(m.geometry.attributes.position.array) || (sim.mrel && !sameRel(sim, m, c.rig)) || (sim.bind && !sameEls(sim.bind, m.bindMatrix.elements)))) { sim.U.uHairOn.value = 0; sim = null; }
        if (!sim) { try { sim = makeSim(m, c.rig, e.I, keyOf(c.rig, m)); } catch (err) { if (window.console) console.warn("Hair physics:", err); sim = null; } }
        if (!sim) return;
        patch(m, sim.U);       // (another studio may have swapped its material)
        if (sim.ver !== e.I.ver || sim.bodySig !== e.I.sig) { try { refit(sim, e.I, c.player || c.d < NEAR); sim.bodySig = e.I.sig; } catch (err) { if (window.console) console.warn("Hair physics fit:", err); return; } }
        sim.S = settingsFor(e, sim.key);
        sim.on = sim.S.set ? !!sim.S.on : defaultOn(sim);
        sim.len = Math.max.apply(null, Array.from(sim.A.len));
        sims.push(sim);
      });
      e.sims.forEach(function (x) { if (sims.indexOf(x) < 0) x.U.uHairOn.value = 0; });
      e.sims = sims;
      try { scanAccs(e); } catch (err) { if (window.console) console.warn("Hair accessory:", err); }
      keep.push(e);
    });
    active.forEach(function (a) { if (keep.indexOf(a) < 0) { a.sims.forEach(function (x) { x.U.uHairOn.value = 0; x.X = null; }); (a.accs || []).forEach(accUnhook); a.accs = null; } });
    active = keep;
    stats.rigs = active.length;
  }
  function sameEls(a, b) { for (var i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true; }
  // ✋ a Cast character walking about: the hand adjustments of its hair meshes (💇 Hair Studio, cfg.adj / cfg.fit)
  function applyAdjs(rig, cfg) {
    var I = LVS.Inventory; if (!I || !I.place || !cfg || (!cfg.adj && !cfg.fit)) return;
    rig.root.traverse(function (m) {
      if (!m.isSkinnedMesh || m.userData.invItem || m.userData.invForeign) return;
      var p = [], x = m; while (x && x !== rig.root) { p.unshift((x.name || "") + "#" + (x.parent ? x.parent.children.indexOf(x) : 0)); x = x.parent; }
      var k = p.join("/"), a = cfg.adj && cfg.adj[k], f = cfg.fit && cfg.fit[k];
      if (a || f || m.userData.adjSig) { try { I.place(m, a, rig, f || null); } catch (err) { if (window.console) console.warn("Hair adjust:", err); } }
    });
  }
  function sameRel(sim, m, rig) {
    var bi = boneOfItem(m, rig); if (bi < 0) return false;
    m.updateWorldMatrix(true, false);
    var M = new THREE.Matrix4().multiplyMatrices(rig.skeleton.bones[bi].matrixWorld, rig.skeleton.boneInverses[bi]).invert().multiply(m.matrixWorld).elements;
    for (var i = 0; i < 16; i++) if (Math.abs(M[i] - sim.mrel[i]) > 1e-4) return false;
    return true;
  }
  /* ---------------- 🎀 hair accessories ride on the hair that swings ----------------
     A tie or scrunchie round a ponytail (or a clip on a braid) is held by the head bone (js/05h fits it
     there, ✋ Adjust on top), but the hair under it swings on the graphics card: it floated off the
     tail. Each accessory on a body with hair physics is tied to the hair vertices it holds (inside a
     ring's hole; else the hair round it), as they are drawn: every frame, after the swing, their
     shift and the turn of the strands there (followAcc) are put on the accessory as it is drawn (its
     matrix, for that draw only: its own place and the ✋ Adjust inside it are left alone). Something on the scalp
     (a band over the crown, a clip above the ear: the hair there hardly moves) keeps to the head.
     The hooks come off when the accessory, its hair or the body goes. */
  var ACC_N = 64, accOff = false;
  var aM = null, aM2 = null, aQ = null, aQ1 = null, aV = null, aV2 = null;
  function isAcc(m) {
    if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return false;
    if (m.userData.hairAcc) return true;
    var ik = invKind(m); if (ik) return ik === "hairacc";
    if (m.userData.hairItem || m.userData.invHair || m.userData.isCloth || m.userData.mpart || m.userData.isWeightOverlay) return false;
    var INV = LVS.Inventory; return !!(INV && INV.hairAccOf && INV.hairAccOf(nameOf(m)));
  }
  function accMeshes(rig) {
    var out = [];
    rig.root.traverse(function (o) {
      if (!o.isMesh || !o.visible) return;
      for (var q = o; q && q !== rig.root; q = q.parent) if (!q.visible) return;
      if (isAcc(o)) out.push(o);
    });
    return out;
  }
  // symmetric n×n (an array, row by row): {a: diagonal = its values, v: columns = its vectors} (Jacobi)
  function eigSym(A, n) {
    var a = A.slice(), v = [], i, k;
    for (i = 0; i < n * n; i++) v.push(i % (n + 1) ? 0 : 1);
    for (var sw = 0; sw < 30; sw++) {
      var off = 0; for (i = 0; i < n; i++) for (k = i + 1; k < n; k++) off += a[i * n + k] * a[i * n + k];
      if (off < 1e-30) break;
      for (var p = 0; p < n - 1; p++) for (var q = p + 1; q < n; q++) {
        var apq = a[p * n + q]; if (Math.abs(apq) < 1e-30) continue;
        var th = (a[q * n + q] - a[p * n + p]) / (2 * apq), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, x0, x1;
        for (k = 0; k < n; k++) { x0 = a[k * n + p]; x1 = a[k * n + q]; a[k * n + p] = c * x0 - s * x1; a[k * n + q] = s * x0 + c * x1; }
        for (k = 0; k < n; k++) { x0 = a[p * n + k]; x1 = a[q * n + k]; a[p * n + k] = c * x0 - s * x1; a[q * n + k] = s * x0 + c * x1; }
        for (k = 0; k < n; k++) { x0 = v[k * n + p]; x1 = v[k * n + q]; v[k * n + p] = c * x0 - s * x1; v[k * n + q] = s * x0 + c * x1; }
      }
    }
    return { a: a, v: v };
  }
  // the accessory's points in the bind space (as it is placed now), or null; and what they depend on
  function accRest(m, rig) {
    var M;
    if (m.isSkinnedMesh) { if (m.skeleton !== rig.skeleton) return null; M = m.bindMatrix.clone(); }
    else {
      var bi = boneOfItem(m, rig); if (bi < 0) return null;
      m.updateWorldMatrix(true, false);
      M = new THREE.Matrix4().multiplyMatrices(rig.skeleton.bones[bi].matrixWorld, rig.skeleton.boneInverses[bi]).invert().multiply(m.matrixWorld);
    }
    var P = m.geometry.attributes.position;
    return { M: M, sig: m.geometry.uuid + ":" + P.version + ":" + printOf(P.array) + ":" + M.elements.map(function (x) { return x.toFixed(4); }).join(",") };
  }
  // which hair vertices it holds (≤ ACC_N, weighted), how much it follows them (0: the head's)
  function accAnchors(rec, e, R) {
    var P = rec.m.geometry.attributes.position, n = P.count, st2 = Math.max(1, Math.floor(n / 1500)), pts = [], v = V(), i, k;
    for (i = 0; i < n; i += st2) { v.fromBufferAttribute(P, i).applyMatrix4(R.M); pts.push(v.x, v.y, v.z); }
    var np = pts.length / 3, c = V(); if (np < 3) return null;
    for (i = 0; i < np; i++) { c.x += pts[i * 3]; c.y += pts[i * 3 + 1]; c.z += pts[i * 3 + 2]; }
    c.divideScalar(np);
    var C3 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (i = 0; i < np; i++) { var d = [pts[i * 3] - c.x, pts[i * 3 + 1] - c.y, pts[i * 3 + 2] - c.z]; for (var r = 0; r < 3; r++) for (k = 0; k < 3; k++) C3[r * 3 + k] += d[r] * d[k]; }
    var E = eigSym(C3, 3), lo = 0; for (k = 1; k < 3; k++) if (E.a[k * 4] < E.a[lo * 4]) lo = k;
    var ax = V().set(E.v[lo], E.v[3 + lo], E.v[6 + lo]).normalize(), rad = [], axl = [], d3 = [], ang = [];
    var e1 = V().set(Math.abs(ax.y) < 0.9 ? 0 : 1, Math.abs(ax.y) < 0.9 ? 1 : 0, 0).cross(ax).normalize(), e2 = V().crossVectors(ax, e1);
    for (i = 0; i < np; i++) {
      var x = pts[i * 3] - c.x, y = pts[i * 3 + 1] - c.y, z = pts[i * 3 + 2] - c.z, t = x * ax.x + y * ax.y + z * ax.z, l2 = x * x + y * y + z * z;
      rad.push(Math.sqrt(Math.max(0, l2 - t * t))); axl.push(Math.abs(t)); d3.push(Math.sqrt(l2)); ang.push(Math.atan2(x * e2.x + y * e2.y + z * e2.z, x * e1.x + y * e1.y + z * e1.z));
    }
    var rin = pct(rad, 0.05), rout = pct(rad, 0.95), thick = pct(axl, 0.9), rs = pct(d3, 0.9) + 0.01;
    // a ring: a hole in the middle, and itself all the way round it (a box's corners are not)
    var sec = 0, SEC = 12, seen = [];
    for (i = 0; i < np; i++) { var si = Math.min(SEC - 1, Math.floor((ang[i] + Math.PI) / (2 * Math.PI) * SEC)); if (rad[i] > 0.5 * rout && !seen[si]) { seen[si] = 1; sec++; } }
    var ring = rin > 0.3 * rout && rout < 0.08 && sec >= SEC - 1, axw = Math.max(0.008, 2 * thick);
    var pick = function (asRing, c) {
      var out = [];
      e.sims.forEach(function (sim) {
        if (!sim.A || !sim.NN || !sim.pushB) return;
        var HP2 = sim.R.P, PB = sim.pushB, nh = HP2.length / 3;
        for (var j = 0; j < nh; j++) {
          var hx = HP2[j * 3] + PB[j * 3] - c.x, hy = HP2[j * 3 + 1] + PB[j * 3 + 1] - c.y, hz = HP2[j * 3 + 2] + PB[j * 3 + 2] - c.z, w;
          if (asRing) { var tt = hx * ax.x + hy * ax.y + hz * ax.z; if (Math.abs(tt) > axw) continue; if (Math.sqrt(Math.max(0, hx * hx + hy * hy + hz * hz - tt * tt)) > rin + 0.003) continue; w = 1; }
          else { var dd = Math.sqrt(hx * hx + hy * hy + hz * hz); if (dd > rs) continue; w = 1 - dd * dd / (rs * rs); }
          out.push({ sim: sim, i: j, w: w });
        }
      });
      return out;
    };
    var cand = ring ? pick(true, c) : [];
    if (cand.length < 12) { ring = false; cand = pick(false, c); }
    if (cand.length < 6) return null;
    // ≤ ACC_N of them, picked at random (the same each time; every n-th could all be on one side)
    var keep = cand, seed = 7;
    if (cand.length > ACC_N) {
      keep = cand.slice();
      for (k = 0; k < ACC_N; k++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; var jx = k + seed % (keep.length - k), tq = keep[k]; keep[k] = keep[jx]; keep[jx] = tq; }
      keep.length = ACC_N;
    }
    var A = [], wsum = 0, dsum = 0;
    keep.forEach(function (q) {
      var sim = q.sim, g = sim.geo, j = q.i, sk = [], G = g.attributes.aHairG, Wt = g.attributes.aHairW;
      if (sim.m.isSkinnedMesh) { var si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (var b = 0; b < 4; b++) { var w = sw.getComponent(j, b); if (w > 0) sk.push([Math.round(si.getComponent(j, b)), w]); } }
      if (!sk.length) sk.push([sim.R.bone >= 0 ? sim.R.bone : e.I.BO.head, 1]);
      A.push({ sim: sim, w: q.w, p: [sim.R.P[j * 3] + sim.pushB[j * 3], sim.R.P[j * 3 + 1] + sim.pushB[j * 3 + 1], sim.R.P[j * 3 + 2] + sim.pushB[j * 3 + 2]], sk: sk,
        G: [0, 1, 2, 3].map(function (b) { return Math.round(G.getComponent(j, b)); }), W: [0, 1, 2, 3].map(function (b) { return Wt.getComponent(j, b); }) });
      wsum += q.w; dsum += q.w * sim.A.d[j];
    });
    var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    var free = dsum / wsum, s = ring ? 1 : ease((free - 0.02) / 0.03);
    // (its own middle, turned about: where its own bones hold it)
    var m = rec.m, csk = [];
    if (m.isSkinnedMesh && m.geometry.attributes.skinIndex) { var asi = m.geometry.attributes.skinIndex, asw = m.geometry.attributes.skinWeight; for (k = 0; k < 4; k++) if (asw.getComponent(0, k) > 0) csk.push([Math.round(asi.getComponent(0, k)), asw.getComponent(0, k)]); }
    else if (!m.isSkinnedMesh) csk.push([boneOfItem(m, e.rig), 1]);
    if (!csk.length || csk[0][0] < 0) csk = A[0].sk;
    return s < 0.02 ? null : { list: A, s: s, turn: ease((free - 0.01) / 0.03), ring: ring, free: free, c: [c.x, c.y, c.z], csk: csk };
  }
  // the accessory drawn turned and shifted by rec.Cl (its own space) for that draw, then put back
  function accHook(rec) {
    var m = rec.m; if (rec.hooked) return;
    var own = function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; };
    var pr = { br: own("onBeforeRender"), ar: own("onAfterRender"), bs: own("onBeforeShadow"), as: own("onAfterShadow") }, saved = new THREE.Matrix4(), on = false;
    var call = function (f, k, self, args) { var g = f || Object.getPrototypeOf(self)[k]; if (g) g.apply(self, args); };
    var put = function () { if (on || !rec.on) return false; saved.copy(m.matrixWorld); m.matrixWorld.multiply(rec.Cl); on = true; return true; };
    var back = function () { if (!on) return; m.matrixWorld.copy(saved); on = false; };
    rec.fns = {
      onBeforeRender: function () { call(pr.br, "onBeforeRender", this, arguments); if (this === m) put(); },
      onAfterRender: function () { if (this === m) back(); call(pr.ar, "onAfterRender", this, arguments); },
      onBeforeShadow: function (r0, o, cam, shadowCam) { call(pr.bs, "onBeforeShadow", this, arguments); if (this === m && put() && shadowCam) m.modelViewMatrix.multiplyMatrices(shadowCam.matrixWorldInverse, m.matrixWorld); },
      onAfterShadow: function () { if (this === m) back(); call(pr.as, "onAfterShadow", this, arguments); }
    };
    rec.prev = pr; rec.back = back;
    for (var k in rec.fns) m[k] = rec.fns[k];
    rec.hooked = true;
  }
  function accUnhook(rec) {
    rec.on = false; rec.A = null;
    if (!rec.hooked) return;
    var m = rec.m, map = { onBeforeRender: "br", onAfterRender: "ar", onBeforeShadow: "bs", onAfterShadow: "as" };
    if (rec.back) rec.back();
    for (var k in rec.fns) {
      if (m[k] !== rec.fns[k]) continue;        // (wrapped again by someone else since: left, it does nothing now)
      if (rec.prev[map[k]]) m[k] = rec.prev[map[k]]; else delete m[k];
    }
    rec.hooked = false; rec.fns = null; rec.prev = null; rec.back = null;
  }
  // a body's accessories, every scan: found, tied to their hair again when it or they changed
  function scanAccs(e) {
    var ms = accMeshes(e.rig), accs = [], old = e.accs || [];
    ms.forEach(function (m) {
      var rec = old.filter(function (x) { return x.m === m; })[0] || { m: m, Cl: new THREE.Matrix4(), on: false, A: null, sig: null, sims: null };
      accs.push(rec);
      var busy = m.userData.adjBusy && performance.now() - m.userData.adjBusy < 300;
      var R = busy && rec.A ? null : accRest(m, e.rig);
      var simSig = e.sims.map(function (s) { return [s, s.A, s.pushB]; }), same = !!rec.sims && rec.sims.length === simSig.length && rec.sims.every(function (x, i) { return x[0] === simSig[i][0] && x[1] === simSig[i][1] && x[2] === simSig[i][2]; });
      if (R && (R.sig !== rec.sig || !same)) {
        rec.sig = R.sig; rec.sims = simSig;
        try { rec.A = accAnchors(rec, e, R); } catch (err) { if (window.console) console.warn("Hair accessory:", err); rec.A = null; }
        if (!rec.A) rec.on = false;
      }
      if (rec.A) accHook(rec); else accUnhook(rec);
    });
    old.forEach(function (x) { if (accs.indexOf(x) < 0) accUnhook(x); });
    e.accs = accs;
  }
  /* every frame, after the swing: the shift of the hair it holds, as drawn (the mean of what the
     swing adds to those vertices), and the turn of the strands there (the guide segments they hang
     on, as the head holds them and as they swing), about their middle. Near the scalp the strands
     pivot right under it: it shifts, but turns less (none on the scalp), or its rim went into the head. */
  function followAcc(rec, a) {
    var L = rec.A; rec.on = false;
    if (!L || accOff) return;
    var rig = a.rig, cache = a.bc || (a.bc = {}), list = L.list, n = list.length, wsum = 0, moved = 0, i, k;
    if (!aM) { aM = new THREE.Matrix4(); aM2 = new THREE.Matrix4(); aQ = new THREE.Quaternion(); aQ1 = new THREE.Quaternion(); aV = V(); aV2 = V(); }
    var pc = [0, 0, 0], dc = [0, 0, 0], tK = [0, 0, 0], tX = [0, 0, 0];
    for (i = 0; i < n; i++) {
      var an = list[i], sim = an.sim, wi = an.w;
      var onv = sim.U.uHairOn.value, X = onv > 0 && sim.X && sim.K1 && sim.on ? sim.X : null, K1 = sim.K1;
      if (!K1) continue;
      var dx = 0, dy = 0, dz = 0;
      for (k = 0; k < 4; k += 2) {
        var g0 = an.G[k] * 3, g1 = an.G[k + 1] * 3, w0 = an.W[k] * onv, w1 = an.W[k + 1] * onv, wp = (an.W[k] + an.W[k + 1]) * wi;
        if (X) { dx += w0 * (X[g0] - K1[g0]) + w1 * (X[g1] - K1[g1]); dy += w0 * (X[g0 + 1] - K1[g0 + 1]) + w1 * (X[g1 + 1] - K1[g1 + 1]); dz += w0 * (X[g0 + 2] - K1[g0 + 2]) + w1 * (X[g1 + 2] - K1[g1 + 2]); }
        if (!wp || an.G[k + 1] !== an.G[k] + 1) continue;
        var S2 = X || K1;
        tK[0] += wp * (K1[g1] - K1[g0]); tK[1] += wp * (K1[g1 + 1] - K1[g0 + 1]); tK[2] += wp * (K1[g1 + 2] - K1[g0 + 2]);
        tX[0] += wp * (S2[g1] - S2[g0]); tX[1] += wp * (S2[g1 + 1] - S2[g0 + 1]); tX[2] += wp * (S2[g1 + 2] - S2[g0 + 2]);
      }
      if (dx || dy || dz) moved++;
      wsum += wi; dc[0] += wi * dx; dc[1] += wi * dy; dc[2] += wi * dz;
    }
    if (!moved || wsum <= 0) return;
    for (k = 0; k < 3; k++) dc[k] /= wsum;
    for (k = 0; k < L.csk.length; k++) {      // its middle where the head holds it
      var bc = L.csk[k][0], cb = cache[bc] || (cache[bc] = { f: -1, m: new THREE.Matrix4() });
      if (cb.f !== frame) { boneMat(rig, bc, cb.m); cb.f = frame; }       // (once a frame for all its accessories)
      var Mc = cb.m.elements, wc = L.csk[k][1], cx = L.c[0], cy = L.c[1], cz = L.c[2];
      pc[0] += wc * (Mc[0] * cx + Mc[4] * cy + Mc[8] * cz + Mc[12]); pc[1] += wc * (Mc[1] * cx + Mc[5] * cy + Mc[9] * cz + Mc[13]); pc[2] += wc * (Mc[2] * cx + Mc[6] * cy + Mc[10] * cz + Mc[14]);
    }
    var s = L.s;
    aV.set(tK[0], tK[1], tK[2]); aV2.set(tX[0], tX[1], tX[2]);
    if (aV.lengthSq() > 1e-12 && aV2.lengthSq() > 1e-12) aQ.setFromUnitVectors(aV.normalize(), aV2.normalize()); else aQ.identity();
    var turn = s * L.turn; if (turn < 1) aQ.slerp(aQ1.identity(), 1 - turn);
    // world: v -> R (v - pc) + pc + s * shift; in the accessory's own space for its draw
    aV.set(pc[0] + s * dc[0], pc[1] + s * dc[1], pc[2] + s * dc[2]);
    aM.makeRotationFromQuaternion(aQ); aV2.set(-pc[0], -pc[1], -pc[2]).applyQuaternion(aQ).add(aV); aM.setPosition(aV2);
    var Mw = rec.m.matrixWorld;
    rec.Cl.copy(aM2.copy(Mw).invert()).multiply(aM).multiply(Mw);
    rec.on = true;
  }
  var frame = 0;
  function update(dt) {
    if (!st || !window.THREE || !st.renderer) return;
    if (document.hidden) { hiddenAt = 1; return; }
    if (hiddenAt) { hiddenAt = 0; active.forEach(function (a) { a.sims.forEach(function (x) { x.X = null; }); }); }
    var t0 = performance.now();
    scanT -= dt; frame++;
    if (scanT <= 0) { scanT = 0.5; try { scan(); } catch (err) { if (window.console) console.warn("Hair physics:", err); } }
    var n = 0, fdt = Math.min(dt, 0.6);
    active.forEach(function (a) {
      var far = !a.player && a.d > NEAR;
      if (far && frame % 2) { a.acc = (a.acc || 0) + fdt; return; }
      var step1 = fdt + (a.acc || 0); a.acc = 0;
      if (!a.sims.some(function (x) { return x.NN; })) { (a.accs || []).forEach(function (r) { r.on = false; }); return; }
      a.rig.root.updateMatrixWorld(true);
      a.sims.forEach(function (x) {
        if (!x.NN) { x.U.uHairOn.value = 0; x.U.uHairNC.value = 0; return; }
        try {
          if (x.on) { step(x, a.I, far ? 1 / 30 : 1 / 60, step1); upload(x); x.U.uHairOn.value = x.U.__frozen ? 0 : 1; n++; }
          else { x.X = null; kinematic(x, a.I, x.Kc || (x.Kc = new Float32Array(x.NN * 3)), x.Dc || (x.Dc = new Float32Array(x.NN * 3))); x.U.uHairOn.value = 0; }   // still: kept out of the body
          uploadCols(x);
        } catch (err) { if (window.console) console.warn("Hair physics step:", err); x.on = false; x.U.uHairOn.value = 0; x.U.uHairNC.value = 0; }
      });
      if (a.accs) a.accs.forEach(function (r) { try { followAcc(r, a); } catch (err) { if (window.console) console.warn("Hair accessory:", err); r.on = false; r.A = null; } });
    });
    stats.active = n; stats.frames++; stats.ms += performance.now() - t0;
  }
  function init(state) { st = state; }
  // what the hair studio shows: the hair objects of the body you play, their physics and length
  function objectsOf(rig) {
    var a = active.filter(function (x) { return x.rig === rig; })[0];
    return a ? a.sims.map(function (s) { return { key: s.key, mesh: s.m, on: s.on, free: s.free, nodes: s.NN, def: defaultOn(s), S: s.S }; }) : [];
  }
  function refresh() { scanT = 0; active.forEach(function (a) { a.cfgStr = undefined; }); }

  /* ---------------- for tests: where each hair vertex is drawn (world) ---------------- */
  function posed(m) {
    var g = m.geometry, n = g.attributes.position.count, out = new Float32Array(n * 3), pos = g.attributes.position, ph = g.attributes.aHairPush, G = g.attributes.aHairG, Wt = g.attributes.aHairW;
    var mats = matsOf(m), U = mats[0] && mats[0].userData.hairU, on = U ? U.uHairOn.value : 0, D = U ? U.uHairD.value : null, pon = U ? U.uHairPushOn.value : 0;
    var v = V(), w = V(), acc = V(), Mb = new THREE.Matrix4();
    var Ca = g.attributes.aHairCa, Cb = g.attributes.aHairCb, nc = U ? U.uHairNC.value : 0, C = U ? U.uHairC.value : null, cs = U ? U.uHairCs.value : 1, ca = V(), cb = V(), tq = [0, 0, 0], tq0 = tmpQ; tmpQ = tq;
    m.updateMatrixWorld(true);
    var sk = m.skeleton, bm = [];
    if (m.isSkinnedMesh) for (var b = 0; b < sk.bones.length; b++) bm.push(new THREE.Matrix4().multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]));
    var bindInvLocal = m.isSkinnedMesh ? new THREE.Matrix4().copy(m.matrixWorld).invert() : null;
    for (var i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i); if (ph && pon) v.x += ph.getX(i) * pon, v.y += ph.getY(i) * pon, v.z += ph.getZ(i) * pon;
      if (m.isSkinnedMesh) {
        w.copy(v).applyMatrix4(m.bindMatrix); acc.set(0, 0, 0);
        for (var k = 0; k < 4; k++) { var wt = m.geometry.attributes.skinWeight.getComponent(i, k); if (!wt) continue; Mb.copy(bm[m.geometry.attributes.skinIndex.getComponent(i, k)]); acc.addScaledVector(v.copy(w).applyMatrix4(Mb), wt); }
        v.copy(acc).applyMatrix4(bindInvLocal);     // (local: bindMatrixInverse follows the mesh in "attached" mode)
      }
      if (on && D && G) for (k = 0; k < 4; k++) { var gi = Math.round(G.getComponent(i, k)), ww = Wt.getComponent(i, k) * on; if (ww) { v.x += D[gi * 3] * ww; v.y += D[gi * 3 + 1] * ww; v.z += D[gi * 3 + 2] * ww; } }
      if (nc && Ca) for (var c = 0; c < nc; c++) {
        var o = c * 8; ca.set(C[o], C[o + 1], C[o + 2]); cb.set(C[o + 4], C[o + 5], C[o + 6]);
        var sd = sdCap(v.x, v.y, v.z, ca, cb, C[o + 3] - (c < 4 ? Ca : Cb).getComponent(i, c & 3) * cs), d0 = tq;
        if (sd < 0) { v.x -= d0[0] * sd; v.y -= d0[1] * sd; v.z -= d0[2] * sd; }
      }
      v.applyMatrix4(m.matrixWorld);
      out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
    }
    tmpQ = tq0;
    return out;
  }
  // for tests: from how the hair swings now, seconds (at a steady 60 frames a second, the body
  // held still) until every tip is within 1.5 cm of where it hangs
  function settleTest(rig, maxS) {
    var a = active.filter(function (x) { return x.rig === rig; })[0]; if (!a) return null;
    var sims = a.sims.filter(function (x) { return x.on && x.X; }); if (!sims.length) return null;
    sims.forEach(function (x) { x.kvOk = false; });
    var dt = 1 / 60, t = 0, below = null, trace = [];
    for (var f = 0; f < (maxS || 5) * 60; f++) {
      var tip = 0;
      sims.forEach(function (x) { step(x, a.I, dt, dt); for (var q = NODES - 1; q < x.NN; q += NODES) tip = Math.max(tip, Math.hypot(x.X[q * 3] - x.K1[q * 3], x.X[q * 3 + 1] - x.K1[q * 3 + 1], x.X[q * 3 + 2] - x.K1[q * 3 + 2])); });
      t += dt; if (f % 15 === 0) trace.push(+(tip * 100).toFixed(1));
      if (tip < 0.015) { if (below === null) below = t; } else below = null;
    }
    return { s: below, trace: trace };
  }
  // for tests: the CPU time of a frame (60 a second) with this body's hair simulated for n bodies
  function bench(rig, n, frames) {
    var a = active.filter(function (x) { return x.rig === rig; })[0]; if (!a) return null;
    var sims = a.sims.filter(function (x) { return x.on && x.NN; }), t0 = performance.now();
    for (var f = 0; f < frames; f++) for (var c = 0; c < n; c++) {
      rig.root.updateMatrixWorld(true);
      sims.forEach(function (x) { step(x, a.I, 1 / 60, 1 / 60); upload(x); uploadCols(x); });
    }
    return (performance.now() - t0) / frames;
  }
  function info(rig) {
    var a = active.filter(function (x) { return x.rig === rig; })[0]; if (!a) return null;
    return { cols: (a.sims[0] && a.sims[0].colsW || []).map(function (c) { return { a: c.a.toArray(), b: c.b.toArray(), r: c.r }; }), colsBind: a.I.cols.map(function (c) { return { a: c.a.toArray(), b: c.b.toArray(), r: c.r }; }), maxT: a.I.maxT, sims: a.sims.map(function (s) {
      return { key: s.key, name: nameOf(s.m), n: s.A ? s.A.n : 0, skinFixed: s.skinFixed, K: s.K, NN: s.NN, on: s.on, free: s.free, len: s.len, pushed: s.pushed, pushMax: s.pushMax, fitMs: s.fitMs, simT: s.t || 0, posedFix: s.fixed, tSurf: s.tSurf, tFix: s.tFix, tPush: s.tPush, tAn: s.tAn, maxD: s.maxD || 0, steps: s.steps || 0,
        X: s.X ? Array.from(s.X) : null, Kin: s.K1 ? Array.from(s.K1) : null, mesh: s.m, A: s.A, U: s.U };
    }) };
  }
  // for tests: the accessories that ride on a body's hair (Cl: their turn and shift as drawn, own space)
  function accsOf(rig) {
    var a = active.filter(function (x) { return x.rig === rig; })[0];
    return a && a.accs ? a.accs.map(function (r) { return { mesh: r.m, on: r.on, Cl: r.Cl.elements.slice(), n: r.A ? r.A.list.length : 0, s: r.A ? r.A.s : 0, ring: r.A ? r.A.ring : false, free: r.A ? r.A.free : 0, hooked: !!r.hooked }; }) : [];
  }
  return { init: init, update: update, objectsOf: objectsOf, refresh: refresh, isHair: isHair, isAcc: isAcc, _accs: accsOf, _accFollow: function (on) { accOff = !on; }, _acc: { eig: eigSym, rest: accRest, anchors: accAnchors, follow: followAcc, hook: accHook, unhook: accUnhook, tick: function () { frame++; } }, _posed: posed, _info: info, _stats: function () { var o = Object.assign({}, stats); o.msPerFrame = stats.frames ? stats.ms / stats.frames : 0; return o; }, _resetStats: function () { stats.ms = 0; stats.frames = 0; stats.steps = 0; }, _scan: function () { scan(); }, _extra: extra, _settle: settleTest, _bench: bench };
})();
