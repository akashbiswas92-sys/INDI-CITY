/* =====================================================================
   MODULE 9b: ➕ ADD OBJECT — merge any 3D object into a model
   (🦴 Rig Studio → 3️⃣ ➕ Add object)
   ---------------------------------------------------------------------
   Horns, a tail, wings, an extra head or arms, armour, jewellery, a prop,
   a whole second creature: any .glb / .gltf / .fbx, with its own bones and
   shape keys or none, on ANY bone of the model, as many as you like.

   - Place it: pick the bone (the model's own names), or 📍 tap the body
     where it goes; drag it in the view. Move, turn (3 axes), tilt, spin,
     size, length, width, depth, curve (bend along its length, any way),
     twist (along its length), taper. Curve and twist bend the shape of an
     object without bones (a copy of its mesh, worked out once per change),
     and are shared out over the bone chain of one with bones.
   - Its bones become part of the model: they follow the bone it sits on,
     show in the bone lists under the object's name (Rest Pose, 🎞 Keyframe
     Studio: "o:<object>:<bone>:x|y|z"), and its own animations can play.
   - Its shape keys are sliders (here, Rest Pose, 🎭 Face Studio, 🎞 Keyframe
     Studio: "q:<object>:<key>"), keyed with the pose.
   - Blend at the join: the object's skin near its base takes the body's
     weights there, and (an object with bones) the body's skin there takes a
     little of the object's root bone, so there is no hard seam. Worked out
     again from the settings whenever the model loads (the file and the
     model's own weights are never changed; set it to 0 for a hard join).
   - Weight (kg): a spring on the bone it sits on and the two above it
     (heavy horns: the head lags and sways on turns and steps; a heavy tail:
     the hips lean back a little and sway), a posture lean by weight × lever
     (clamped), and the player turns and speeds up a little slower (at most
     −30 %). "⚖ Weight affects the body" turns it all off.
   - Swing: chains of bones and long objects follow the body's motion with
     springs (Stiffness, Swing).
   Only for characters near the camera (within 30 m; springs within 18 m;
   at most 4 of the city's people at once).

   🛡 CHILDREN: never for a child's body or a child's character (the boy,
   girl, Rey, Pala, any body made from a child's file, any resident under
   18, a 3D character who lives a child's life, the player playing a child).
   The studio says so, and objects saved for a grown-up model are refused
   again every time they would be put on a body.

   Saved on this device: the files in IndexedDB "lvs-model-parts" (store
   "files": {id, name, type, bytes, at}, the bytes as they came), the
   settings in localStorage "lvs-parts" ({<model id>: {weight, crowd,
   objs: [...]}}), per model id as in 08d-modelinfo.js (body:hero, body:man,
   cast:c…). ☁️ Save to cloud takes both (src/online.js).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.ModelParts = (function () {
  var DB = "lvs-model-parts", STORE = "files", KEY = "lvs-parts", MAX_FILE = 96 * 1024 * 1024;
  var NO_KIDS = "Adding objects is only for grown-up models.";
  var NEAR = 30, LIVE = 18, CROWD_MAX = 4;
  var st = null;
  function S() { return st || (LVS.State && LVS.State.state) || null; }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function warn(m, e) { if (window.console) console.warn("ModelParts: " + m, e && e.message ? e.message : e); }
  var D2R = Math.PI / 180;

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
  function getFile(id) { return tx("readonly", function (s) { return s.get(id); }).then(function (r) { return r || null; }); }
  function putFile(rec) { return tx("readwrite", function (s) { return s.put(rec); }); }
  function delFile(id) { return tx("readwrite", function (s) { return s.delete(id); }); }
  function fileIds() { return tx("readonly", function (s) { return s.getAllKeys(); }).then(function (r) { return r || []; }); }

  /* ---------------- settings (localStorage) ---------------- */
  var cache = { raw: undefined, obj: {} };
  function all() {
    var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw !== cache.raw) { cache.raw = raw; try { cache.obj = JSON.parse(raw || "{}") || {}; } catch (e) { cache.obj = {}; } }
    return cache.obj;
  }
  function blankCfg() { return { weight: true, crowd: true, objs: [] }; }
  function stored(id) { var c = all()[id]; return c && c.objs ? c : null; }
  function writeCfg(id, c) {
    var a = JSON.parse(JSON.stringify(all()));
    if (c && c.objs && c.objs.length) a[id] = c; else delete a[id];
    try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { toast("Couldn't save: storage full", 2400); return false; }
  }
  var DEF = { vis: true, pos: [0, 0, 0], rot: [0, 0, 0], tilt: 0, spin: 0, s: 1, len: 1, wid: 1, dep: 1, curve: 0, cdir: 0, twist: 0, taper: 1, mirror: false,
    kg: null, blend: 0, swing: 0.5, stiff: 0.5, keys: {}, pose: {}, anim: "" };
  function newObj(fileId, name) {
    var o = JSON.parse(JSON.stringify(DEF));
    o.id = "p" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    o.file = fileId; o.name = name; o.bone = "head";
    return o;
  }
  function val(o, k) { return o[k] === undefined || o[k] === null ? DEF[k] : o[k]; }

  /* ---------------- 🛡 children ---------------- */
  function kidR(R) {
    if (!R) return false;
    if (R.role === "kid" || R.kind === "boy" || R.kind === "girl" || R.form === "boy" || R.form === "girl" || R.baby || R.toddler) return true;
    if ((R.kind && childLine(R.kind)) || (R.form && childLine(R.form))) return true;
    try { if (LVS.Ages && LVS.Ages.stage && LVS.Ages.stage(R) === "kid") return true; } catch (e) {}
    try { if (LVS.AnimSet && LVS.AnimSet.isChild && R.id !== undefined && LVS.AnimSet.isChild(R)) return true; } catch (e) {}
    var a = R.age;
    try { if (LVS.Society && LVS.Society.ageOf) { var a2 = LVS.Society.ageOf(R); if (a2 >= 0) a = a2; } } catch (e) {}
    return a !== undefined && a !== null && a < 18;
  }
  function childLine(id) { var b = id && LVS.Bodies && LVS.Bodies.get ? LVS.Bodies.get(id) : null; return id === "boy" || id === "girl" || !!(b && b.child); }
  var CHILD_FILE = /people\/(base\/(boy|girl)\.(glb|gltf)|kids\/)/i;
  // a model that is a child's (or a 3D character living a child's life), whoever looks at it
  function childModel(modelId, src) {
    if (!modelId) return true;
    var m = /^body:(\w+)$/.exec(modelId);
    if (m && childLine(m[1])) return true;
    var ud = (src && src.userData) || {};
    if (ud.bodyKind && childLine(ud.bodyKind)) return true;
    if (CHILD_FILE.test(String(ud.srcUrl || "")) || CHILD_FILE.test(String(ud.fileName || ""))) return true;
    var P = LVS.Population, Rs = P && P.all ? P.all() : [];
    if (ud.residentId !== undefined) for (var i = 0; i < Rs.length; i++) if (Rs[i].id === ud.residentId && kidR(Rs[i])) return true;
    var c = /^cast:(.+)$/.exec(modelId);
    if (c) for (var j = 0; j < Rs.length; j++) if (Rs[j].bodyOf === c[1] && kidR(Rs[j])) return true;
    return false;
  }
  function refused(modelId, src, person) { return childModel(modelId, src) || kidR(person); }

  /* ---------------- reading a file into a template ---------------- */
  var tpls = {}, tplDone = {}, tplErr = {};
  function extOf(n) { var m = /\.([a-z0-9]+)$/i.exec(String(n || "")); return m ? m[1].toLowerCase() : ""; }
  function parse(buf, name) {
    var ext = extOf(name);
    if (ext === "fbx") return LVS.ensureFBXLoader().then(function () { var o = new THREE.FBXLoader().parse(buf, ""); return { scene: o, anims: o.animations || [] }; });
    return LVS.ensureGLTFLoader().then(function () {
      return new Promise(function (res, rej) {
        new THREE.GLTFLoader().parse(buf, "", function (g) { res({ scene: g.scene || g.scenes[0], anims: g.animations || [] }); }, function (e) { rej(e || new Error("couldn't read the file")); });
      });
    });
  }
  function loadTpl(fileId) {
    if (tplDone[fileId]) return Promise.resolve(tplDone[fileId]);
    if (!tpls[fileId]) {
      tpls[fileId] = getFile(fileId).then(function (rec) {
        if (!rec) throw new Error("the file is gone");
        return parse(rec.bytes, rec.name);
      }).then(function (r) { var T = analyse(r.scene, r.anims, fileId); tplDone[fileId] = T; delete tplErr[fileId]; return T; });
      tpls[fileId].catch(function (e) { tplErr[fileId] = e; delete tpls[fileId]; });
    }
    return tpls[fileId];
  }
  var Y = null;
  function V(x, y, z) { return new THREE.Vector3(x || 0, y || 0, z || 0); }
  /* What the object is: bones or not, its shape keys, which way is its
     length (base → tip) and how long; O takes the file's space to the
     object's own frame (base at 0, the length along +Y). */
  function analyse(scene, anims, id) {
    if (!Y) Y = V(0, 1, 0);
    var root = new THREE.Group(); root.name = "mp-template"; root.add(scene);
    root.updateMatrixWorld(true);
    var meshes = [], skinned = [], keys = [], kseen = {}, trav = [], boneSet = new Set();
    scene.traverse(function (o) {
      if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
        meshes.push(o);
        if (o.isSkinnedMesh && o.skeleton) { skinned.push(o); o.skeleton.bones.forEach(function (b) { boneSet.add(b); }); }
        var d = o.morphTargetDictionary; if (d) Object.keys(d).forEach(function (k) { if (!kseen[k]) { kseen[k] = 1; keys.push(k); } });
      }
    });
    if (!meshes.length) throw new Error("There is no 3D shape in that file.");
    var rigged = skinned.length > 0, bones = [], boneTrav = [], k = 0;
    // (counted from the template's own root, as its copies are: js makeInst)
    root.traverse(function (o) { if (rigged && (o.isBone || boneSet.has(o))) { bones.push(o); boneTrav.push(k); } trav.push(o); k++; });
    // points of the shape as it stands (skinned ones as posed), in the template's space
    var pts = [], v = V(), tris = 0;
    meshes.forEach(function (m) {
      var P = m.geometry.attributes.position, n = P.count, step = Math.max(1, Math.floor(n / 12000));
      tris += Math.floor((m.geometry.index ? m.geometry.index.count : n) / 3);
      for (var i = 0; i < n; i += step) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); }
    });
    var N = pts.length / 3, bb = new THREE.Box3(), cen = V();
    for (var i = 0; i < N; i++) { v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); bb.expandByPoint(v); cen.add(v); }
    cen.multiplyScalar(1 / Math.max(1, N));
    var size = bb.getSize(V()), diag = size.length() || 1, base = V(), axis = V();
    var mainRoot = -1;
    if (rigged) {
      // the root bone with the most bones under it
      var best = -1;
      bones.forEach(function (b, bi) { if (b.parent && bones.indexOf(b.parent) >= 0) return; var c = 0; b.traverse(function (x) { if (x.isBone || boneSet.has(x)) c++; }); if (c > best) { best = c; mainRoot = bi; } });
      bones[mainRoot].getWorldPosition(base);
      axis.copy(cen).sub(base);
      if (axis.length() < 0.12 * diag) { var tip = chainOf(bones, mainRoot); if (tip.length > 1) bones[tip[tip.length - 1]].getWorldPosition(axis).sub(base); }
    }
    if (!rigged || axis.length() < 1e-6) {
      // no bones: the longest side; the base is the fatter end
      var ax = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2, lo = bb.min.getComponent(ax), hi = bb.max.getComponent(ax), len = hi - lo || 1;
      var o1 = (ax + 1) % 3, o2 = (ax + 2) % 3, c1 = (bb.min.getComponent(o1) + bb.max.getComponent(o1)) / 2, c2 = (bb.min.getComponent(o2) + bb.max.getComponent(o2)) / 2;
      var rLo = 0, nLo = 0, rHi = 0, nHi = 0;
      for (i = 0; i < N; i++) {
        var t = (pts[i * 3 + ax] - lo) / len, r = Math.hypot(pts[i * 3 + o1] - c1, pts[i * 3 + o2] - c2);
        if (t < 0.15) { rLo += r; nLo++; } else if (t > 0.85) { rHi += r; nHi++; }
      }
      var loFat = (nLo ? rLo / nLo : 0) >= (nHi ? rHi / nHi : 0);
      if (!rigged) { base.set(0, 0, 0); base.setComponent(ax, loFat ? lo : hi); base.setComponent(o1, c1); base.setComponent(o2, c2); }
      axis.set(0, 0, 0); axis.setComponent(ax, loFat ? 1 : -1);
    }
    axis.normalize();
    var q = new THREE.Quaternion().setFromUnitVectors(axis, Y);
    var O = new THREE.Matrix4().compose(base.clone().negate().applyQuaternion(q), q, V(1, 1, 1));
    var ob = new THREE.Box3();
    for (i = 0; i < N; i++) { v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).applyMatrix4(O); ob.expandByPoint(v); }
    var L = Math.max(1e-3, ob.max.y), osz = ob.getSize(V());
    var T = { id: id, rigged: rigged, scene: root, anims: anims || [], keys: keys, O: O, L: L, box: ob, size: osz, tris: tris,
      bones: bones.map(function (b) { return b.name; }), boneTrav: boneTrav, nTrav: trav.length, mainRoot: mainRoot, chain: [], unr: null };
    if (rigged) {
      // the main chain (curve and twist are shared out along it), in the object's frame
      var ch = chainOf(bones, mainRoot), qO = q, wq = new THREE.Quaternion(), tot = 0, segs = [];
      for (var c = 0; c < ch.length - 1; c++) {
        var a = bones[ch[c]].getWorldPosition(V()), b2 = bones[ch[c + 1]].getWorldPosition(V()), sl = a.distanceTo(b2);
        segs.push(sl); tot += sl;
      }
      for (c = 0; c < ch.length - 1; c++) {
        var bn = bones[ch[c]]; bn.getWorldQuaternion(wq);
        var qObj = qO.clone().multiply(wq), twA = bones[ch[c + 1]].position.clone();
        if (twA.lengthSq() < 1e-12) twA.set(0, 1, 0);
        T.chain.push({ i: ch[c], f: tot > 0 ? segs[c] / tot : 1 / (ch.length - 1), qInv: qObj.clone().invert(), tw: twA.normalize() });
      }
    } else {
      T.unr = meshes.map(function (m) {
        var g = m.geometry.clone(), M = O.clone().multiply(m.matrixWorld);
        g.applyMatrix4(M);
        // the shape keys keep their names (a glTF names them on the mesh, not on the morph attributes)
        var dict = m.morphTargetDictionary, mpa = g.morphAttributes && g.morphAttributes.position;
        if (dict && mpa) Object.keys(dict).forEach(function (n) { if (mpa[dict[n]]) mpa[dict[n]].name = n; });
        var mp = g.morphAttributes && g.morphAttributes.position;
        if (mp && mp.length) {
          if (g.morphTargetsRelative && LVS.Character && LVS.Character.morphXform) LVS.Character.morphXform(g, new THREE.Matrix3().setFromMatrix4(M), 1);
          else if (!g.morphTargetsRelative) mp.forEach(function (a) { a.applyMatrix4(M); });
        }
        if (M.determinant() < 0) flipWinding(g);
        if (!g.attributes.normal) g.computeVertexNormals();
        return { geo: g, mat: m.material, name: m.name };
      });
    }
    return T;
  }
  // from a bone, follow the child with the longest way to its end
  function chainOf(bones, r) {
    var memo = {};
    function far(i) {
      if (memo[i] !== undefined) return memo[i];
      var b = bones[i], best = 0, p = b.getWorldPosition(V());
      b.children.forEach(function (c) { var ci = bones.indexOf(c); if (ci < 0) return; var d = p.distanceTo(c.getWorldPosition(V())) + far(ci); if (d > best) best = d; });
      return (memo[i] = best);
    }
    var out = [r], cur = r, guard = 0;
    while (guard++ < 256) {
      var b = bones[cur], nx = -1, bd = -1, p = b.getWorldPosition(V());
      b.children.forEach(function (c) { var ci = bones.indexOf(c); if (ci < 0) return; var d = p.distanceTo(c.getWorldPosition(V())) + far(ci); if (d > bd) { bd = d; nx = ci; } });
      if (nx < 0) break;
      out.push(nx); cur = nx;
    }
    return out;
  }
  function flipWinding(g) {
    if (g.index) { var a = g.index.array.slice(); for (var i = 0; i < a.length; i += 3) { var t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.setIndex(new THREE.BufferAttribute(a, 1)); }
  }
  // its weight from its size: a filled share of its box, at the density of flesh and horn
  function autoKg(o, T) {
    if (!T) return 1;
    var s = val(o, "s"), tp = val(o, "taper"), sz = T.size;
    var vol = sz.x * val(o, "wid") * s * sz.y * val(o, "len") * s * sz.z * val(o, "dep") * s * 0.45 * (1 + tp + tp * tp) / 3;
    return Math.max(0.02, Math.min(200, Math.round(vol * 1000 * 100) / 100));
  }
  function kgOf(o, T) { return o.kg === null || o.kg === undefined ? autoKg(o, T) : Math.max(0, Math.min(200, +o.kg || 0)); }

  /* ---------------- the model's bones ---------------- */
  function findBone(rig, name) {
    var B = rig && rig.bones || [];
    for (var i = 0; i < B.length; i++) if (B[i] && B[i].name === name) return B[i];
    return null;
  }
  function bodyMeshes(rig) {
    return (rig.skinnedMeshes || []).filter(function (m) { return m.skeleton === rig.skeleton && !m.userData.isCloth && !m.userData.mpart; });
  }
  // a bone of the model where it stands in the bind pose, in the rig's own space
  var _m1 = null;
  function rigBind(rig, bone) {
    var sk = rig.skeleton, i = sk ? sk.bones.indexOf(bone) : -1, body = bodyMeshes(rig)[0];
    // (the body's own space at bind: bindMatrix⁻¹ — not bindMatrixInverse, which follows the body about in the game)
    if (i >= 0 && body && (!rig._mpSlot0 || i < rig._mpSlot0)) return body.bindMatrix.clone().invert().multiply(sk.boneInverses[i].clone().invert());
    // (not in the skeleton: where it stands now, from the root)
    rig.root.updateMatrixWorld(true);
    return rig.root.matrixWorld.clone().invert().multiply(bone.matrixWorld);
  }
  var MIRROR_RX = [[/Left/, "Right"], [/Right/, "Left"], [/left/, "right"], [/right/, "left"], [/([._])L(?=$|[._\d])/, "$1R"], [/([._])R(?=$|[._\d])/, "$1L"],
    [/L$/, "R"], [/R$/, "L"], [/^L(?=[._A-Z])/, "R"], [/^R(?=[._A-Z])/, "L"]];
  function mirrorBone(rig, n) {
    for (var i = 0; i < MIRROR_RX.length; i++) { var m = n.replace(MIRROR_RX[i][0], MIRROR_RX[i][1]); if (m !== n && findBone(rig, m)) return m; }
    return n;
  }
  function boneLabel(rig, b, i) {
    var AR = LVS.AutoRigger, n = b.name;
    if (AR && i < (AR.EXTRA0 || 29) && AR.boneName) { var l = AR.boneName(i); if (/^nat_/.test(n)) return n.slice(4); return l; }
    var m = /^extra_(\d+)$/.exec(n); if (m) return "Extra bone " + (+m[1] + 1);
    return n.replace(/^nat_/, "").replace(/^mixamorig:?/i, "");
  }

  /* ---------------- one object on a body ---------------- */
  function tag(o, id) { o.userData.mpart = id; o.userData.noFace = true; }
  var _e = null, _q = null, _q2 = null, _v = null, _v2 = null, _v3 = null;
  function tmp() { if (!_e) { _e = new THREE.Euler(); _q = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _v = V(); _v2 = V(); _v3 = V(); _m1 = new THREE.Matrix4(); } }
  // where the object stands on its bone: move, turn (body axes), spin about its length, tilt on its base
  function placeQ(o, out) {
    tmp();
    var r = val(o, "rot");
    out = out || new THREE.Quaternion();
    out.setFromEuler(_e.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, "XYZ"));
    out.multiply(_q.setFromAxisAngle(V(0, 1, 0), val(o, "spin") * D2R));
    out.multiply(_q.setFromAxisAngle(V(1, 0, 0), val(o, "tilt") * D2R));
    return out;
  }
  function placeC(I) {
    var o = I.o, p = val(o, "pos");
    I.C.position.set(p[0], p[1], p[2]);
    placeQ(o, I.Cq); I.C.quaternion.copy(I.Cq);
    var s = val(o, "s"), mx = o.mirror ? -1 : 1;
    if (I.rigged) I.inner.scale.set(s * val(o, "wid") * mx, s * val(o, "len"), s * val(o, "dep"));
    else I.inner.scale.set(s * mx, s, s);
    I.C.updateMatrix(); I.inner.updateMatrix();
  }
  function deformSig(o) { return [val(o, "len"), val(o, "wid"), val(o, "dep"), val(o, "taper"), val(o, "curve"), val(o, "cdir"), val(o, "twist")].join(","); }
  /* Curve, twist, taper, length, width and depth of a mesh without bones,
     in the object's frame (into dst's arrays; M then takes it further). */
  function deform(src, o, L, dst, M) {
    var len = val(o, "len"), wid = val(o, "wid"), dep = val(o, "dep"), tp = val(o, "taper"), th = val(o, "curve") * D2R, tw = val(o, "twist") * D2R, cd = val(o, "cdir") * D2R;
    var Ls = L * len, dx = Math.sin(cd), dz = Math.cos(cd), ex = dz, ez = -dx, bend = Math.abs(th) > 1e-4, R = bend ? Ls / th : 0;
    var P = src.attributes.position.array, Nn = src.attributes.normal ? src.attributes.normal.array : null;
    var oP = dst.attributes.position.array, oN = dst.attributes.normal ? dst.attributes.normal.array : null;
    var mp = src.morphAttributes && src.morphAttributes.position, dmp = dst.morphAttributes && dst.morphAttributes.position;
    var me = M ? M.elements : null, nm = M ? new THREE.Matrix3().getNormalMatrix(M).elements : null;
    var n = P.length / 3;
    function xf(arr, i, x, y, z, dir) {   // the rest of the way (into the rig's space)
      if (me) {
        if (dir) { var nx = nm[0] * x + nm[3] * y + nm[6] * z, ny = nm[1] * x + nm[4] * y + nm[7] * z, nz = nm[2] * x + nm[5] * y + nm[8] * z, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; arr[i] = nx / l; arr[i + 1] = ny / l; arr[i + 2] = nz / l; return; }
        arr[i] = me[0] * x + me[4] * y + me[8] * z + me[12]; arr[i + 1] = me[1] * x + me[5] * y + me[9] * z + me[13]; arr[i + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
      } else { arr[i] = x; arr[i + 1] = y; arr[i + 2] = z; }
    }
    var m3 = M ? new THREE.Matrix3().setFromMatrix4(M).elements : null;
    for (var i = 0; i < n; i++) {
      var x = P[i * 3] * wid, y = P[i * 3 + 1] * len, z = P[i * 3 + 2] * dep;
      var t = Ls > 0 ? y / Ls : 0, tc = t < 0 ? 0 : t > 1 ? 1 : t;
      var k = 1 + (tp - 1) * tc; x *= k; z *= k;
      var a = tw * tc, ca = Math.cos(a), sa = Math.sin(a), x2 = x * ca + z * sa, z2 = -x * sa + z * ca;
      var u = x2 * dx + z2 * dz, w = x2 * ex + z2 * ez, phi = bend ? th * tc : 0, cp = Math.cos(phi), sp = Math.sin(phi);
      // the point on the bent centre line, the turned frame there
      var cx, cy, cz;
      if (bend && y > 0) {
        var yy = Math.min(y, Ls), extra = y - yy;
        cx = dx * R * (1 - cp); cz = dz * R * (1 - cp); cy = R * sp;
        if (extra > 0) { cx += dx * sp * extra; cz += dz * sp * extra; cy += cp * extra; }
      } else { cx = 0; cy = y; cz = 0; phi = 0; cp = 1; sp = 0; }
      // d' = d cos φ − Y sin φ
      var px = cx + (dx * cp) * u + ex * w, py = cy - sp * u, pz = cz + (dz * cp) * u + ez * w;
      xf(oP, i * 3, px, py, pz, false);
      if (Nn && oN) {
        var nx = Nn[i * 3] / wid, ny = Nn[i * 3 + 1] / len, nz = Nn[i * 3 + 2] / dep;
        var nx2 = nx * ca + nz * sa, nz2 = -nx * sa + nz * ca, nu = nx2 * dx + nz2 * dz, nw = nx2 * ex + nz2 * ez;
        var rx = dx * cp * nu + ex * nw + dx * sp * ny, ry = -sp * nu + cp * ny, rz = dz * cp * nu + ez * nw + dz * sp * ny;
        xf(oN, i * 3, rx, ry, rz, true);
        if (!me) { var ln = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1; oN[i * 3] = rx / ln; oN[i * 3 + 1] = ry / ln; oN[i * 3 + 2] = rz / ln; }
      }
      if (mp && dmp) for (var q = 0; q < mp.length; q++) {
        var s = mp[q].array, d = dmp[q].array, j = i * 3;
        var mx = s[j] * wid * k, my = s[j + 1] * len, mz = s[j + 2] * dep * k;
        var mx2 = mx * ca + mz * sa, mz2 = -mx * sa + mz * ca, mu = mx2 * dx + mz2 * dz, mw = mx2 * ex + mz2 * ez;
        var qx = dx * cp * mu + ex * mw + dx * sp * my, qy = -sp * mu + cp * my, qz = dz * cp * mu + ez * mw + dz * sp * my;
        if (m3) { d[j] = m3[0] * qx + m3[3] * qy + m3[6] * qz; d[j + 1] = m3[1] * qx + m3[4] * qy + m3[7] * qz; d[j + 2] = m3[2] * qx + m3[5] * qy + m3[8] * qz; }
        else { d[j] = qx; d[j + 1] = qy; d[j + 2] = qz; }
      }
    }
    dst.attributes.position.needsUpdate = true; if (oN) dst.attributes.normal.needsUpdate = true;
    if (dmp) dmp.forEach(function (a) { a.needsUpdate = true; });
    dst.computeBoundingSphere(); dst.computeBoundingBox();
  }
  // a geometry of our own with the template's layout (positions, normals and shape keys our own)
  function ownGeo(src) {
    var g = new THREE.BufferGeometry();
    g.index = src.index;
    Object.keys(src.attributes).forEach(function (k) {
      var a = src.attributes[k];
      if (k === "position" || k === "normal") g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a.count * 3), 3));
      else g.setAttribute(k, a);
    });
    var mp = src.morphAttributes && src.morphAttributes.position;
    if (mp) { g.morphAttributes.position = mp.map(function (a) { var b = new THREE.BufferAttribute(new Float32Array(a.array.length), 3); b.name = a.name; return b; }); g.morphTargetsRelative = src.morphTargetsRelative; }
    src.groups.forEach(function (gr) { g.addGroup(gr.start, gr.count, gr.materialIndex); });
    g.userData.mpOwn = true;
    return g;
  }
  function shallow(src) {
    var g = new THREE.BufferGeometry();
    g.index = src.index;
    Object.keys(src.attributes).forEach(function (k) { g.setAttribute(k, src.attributes[k]); });
    g.morphAttributes = src.morphAttributes; g.morphTargetsRelative = src.morphTargetsRelative;
    src.groups.forEach(function (gr) { g.addGroup(gr.start, gr.count, gr.materialIndex); });
    g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere;
    return g;
  }
  function pool(W, o, k) { var p = W.pool[o.id] || (W.pool[o.id] = {}); return p[k] || (p[k] = {}); }

  // the body's skin weights around a point (rig space): {bone index: share}, the strongest 3
  function weightsNear(rig, J, r) {
    var acc = {}, tot = 0, base = rig._mpSlot0 || (rig.skeleton ? rig.skeleton.bones.length : 0);
    bodyMeshes(rig).forEach(function (m) {
      var P = m.geometry.attributes.position.array, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight;
      if (!SI || !SW) return;
      var si = SI.array, sw = SW.array, r2 = r * r, n = P.length / 3;
      for (var i = 0; i < n; i++) {
        var dx = P[i * 3] - J.x, dy = P[i * 3 + 1] - J.y, dz = P[i * 3 + 2] - J.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r2) continue;
        var f = 1 - Math.sqrt(d2) / r;
        for (var c = 0; c < 4; c++) { var w = sw[i * 4 + c], b = Math.round(si[i * 4 + c]); if (w > 0 && b < base) { acc[b] = (acc[b] || 0) + w * f; tot += w * f; } }
      }
    });
    if (!tot) return null;
    var list = Object.keys(acc).map(function (b) { return [+b, acc[b] / tot]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
    var s = 0; list.forEach(function (x) { s += x[1]; }); list.forEach(function (x) { x[1] /= s; });
    return list.filter(function (x) { return x[1] > 0.04; });
  }
  function smooth01(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function blendSkin(si, sw, i, extra, s) {   // mix a vertex's 4 slots with extra [[index, share]...] by s
    var w = {}, k;
    for (k = 0; k < 4; k++) { var b = si[i * 4 + k], x = sw[i * 4 + k]; if (x > 0) w[b] = (w[b] || 0) + x * (1 - s); }
    extra.forEach(function (e) { w[e[0]] = (w[e[0]] || 0) + e[1] * s; });
    var list = Object.keys(w).map(function (b) { return [+b, w[b]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4), tot = 0;
    list.forEach(function (x) { tot += x[1]; });
    for (k = 0; k < 4; k++) { var e = list[k]; si[i * 4 + k] = e ? e[0] : 0; sw[i * 4 + k] = e ? e[1] / (tot || 1) : 0; }
  }

  /* the body's own skeleton gets a slot for an object's root bone (slots are
     never taken away while the rig lives: a free slot just follows the bone
     the object sat on, so nothing that copied the body's weights breaks) */
  function takeSlot(rig, bone, inv) {
    var sk = rig.skeleton; rig._mpFree = rig._mpFree || [];
    if (!rig._mpSlot0) rig._mpSlot0 = sk.bones.length;
    var slot = rig._mpFree.length ? rig._mpFree.pop() : -1;
    if (slot < 0) {
      slot = sk.bones.length; sk.bones.push(bone); sk.boneInverses.push(inv);
      sk.boneMatrices = new Float32Array(sk.bones.length * 16);
      if (sk.boneTexture) { sk.boneTexture.dispose(); sk.boneTexture = null; }
    } else { sk.bones[slot] = bone; sk.boneInverses[slot] = inv; }
    return slot;
  }
  function freeSlot(rig, slot, ab) {
    var sk = rig.skeleton, ai = sk.bones.indexOf(ab);
    sk.bones[slot] = ab && ai >= 0 && ai < rig._mpSlot0 ? ab : sk.bones[0];
    sk.boneInverses[slot] = sk.boneInverses[sk.bones.indexOf(sk.bones[slot])].clone();
    rig._mpFree.push(slot);
  }

  function makeInst(W, o, T) {
    if (refusedW(W)) throw new Error(NO_KIDS);          // 🛡 never on a child, whatever asked for it
    tmp();
    var rig = W.rig, ab = findBone(rig, o.bone) || findBone(rig, "head") || rig.bones[0];
    var C = new THREE.Bone(); C.name = "mp_" + o.id; tag(C, o.id);
    var inner = new THREE.Group(); inner.name = "mp_" + o.id + "_in"; tag(inner, o.id);
    C.add(inner); ab.add(C);
    var I = { o: o, T: T, W: W, C: C, Cq: new THREE.Quaternion(), ab: ab, inner: inner, rigged: T.rigged, meshes: [], bones: [], restQ: [], offQ: [], animated: null,
      mixer: null, swing: [], skin: [], slot: -1, bodyEdits: null, kg: kgOf(o, T) };
    placeC(I);
    var blend = Math.max(0, +val(o, "blend") || 0), body = bodyMeshes(rig)[0];
    if (T.rigged) {
      var cl = THREE.SkeletonUtils.clone(T.scene), orient = new THREE.Group(), list = [], k = 0, pre = "mp_" + o.id + "_";
      T.O.decompose(orient.position, orient.quaternion, orient.scale);
      orient.add(cl); inner.add(orient); tag(orient, o.id);
      cl.traverse(function (x) {
        if (T.boneTrav.indexOf(k) >= 0) list.push(x);
        k++;
        tag(x, o.id);
        if (x.name) x.name = pre + x.name;
        if (x.isMesh) { x.frustumCulled = false; x.castShadow = true; I.meshes.push(x); }
      });
      I.bones = list;
      I.restQ = list.map(function (b) { return b.quaternion.clone(); });
      // curve and twist, shared out along the main chain
      var th = val(o, "curve") * D2R, tw = val(o, "twist") * D2R, cd = val(o, "cdir") * D2R, e = V(Math.cos(cd), 0, -Math.sin(cd));
      T.chain.forEach(function (c) {
        var q = new THREE.Quaternion();
        if (th) q.setFromAxisAngle(e.clone().applyQuaternion(c.qInv).normalize(), th * c.f);
        if (tw) q.multiply(_q.setFromAxisAngle(c.tw, tw * c.f));
        I.offQ[c.i] = q;
      });
      // its own animation
      if (o.anim && T.anims.length) {
        var clip = T.anims.filter(function (a) { return a.name === o.anim; })[0];
        if (clip) {
          var c2 = clip.clone(); c2.tracks.forEach(function (t) { t.name = pre + t.name; });
          I.mixer = new THREE.AnimationMixer(cl); I.mixer.clipAction(c2).play();
          var names = {}; c2.tracks.forEach(function (t) { names[t.name.split(".")[0]] = 1; });
          I.animated = list.map(function (b) { return !!names[b.name]; });
        }
      }
      // swing: every bone with a bone after it (the main chain first), at most 24
      var order = T.chain.map(function (c) { return c.i; });
      list.forEach(function (b, bi) { if (order.indexOf(bi) < 0) order.push(bi); });
      order.forEach(function (bi) {
        if (I.swing.length >= 24) return;
        var b = list[bi], ch = null;
        for (var j = 0; j < b.children.length; j++) if (list.indexOf(b.children[j]) >= 0) { ch = b.children[j]; break; }
        if (ch && ch.position.lengthSq() > 1e-10) I.swing.push({ b: b, c: ch, p: V(), v: V(), init: false });
      });
      // join blending: (a) its skin near its base takes the body's weights; (b) the body's skin there a little of its root
      if (blend > 0 && body && rig.skeleton) {
        ab.updateWorldMatrix(true, false); C.updateMatrixWorld(true);
        var rbA = rigBind(rig, ab), abInv = ab.matrixWorld.clone().invert(), J = V().setFromMatrixPosition(rbA.clone().multiply(C.matrix));
        var near = weightsNear(rig, J, Math.max(blend, 0.03));
        if (near && near.length) joinRigged(I, rig, near, rbA, abInv, J, blend);
        if (!rig._sharedGeo) joinBody(I, rig, body, rbA, abInv, J, blend);
      }
    } else {
      var P = pool(W, o, "unr");
      if (blend > 0 && body && rig.skeleton) {
        // bends with the body: a skinned copy in the rig's space, on its own bone and the body's bones at the join
        var rb = rigBind(rig, ab), M = rb.clone().multiply(C.matrix).multiply(inner.matrix), J2 = V().setFromMatrixPosition(rb.clone().multiply(C.matrix));
        var nr = weightsNear(rig, J2, Math.max(blend, 0.03)) || [], jb = nr.map(function (x) { return rig.skeleton.bones[x[0]]; });
        var bones = [C].concat(jb), invs = [body.bindMatrix.clone().multiply(rb.clone().multiply(C.matrix)).invert()].concat(nr.map(function (x) { return rig.skeleton.boneInverses[x[0]].clone(); }));
        var sk = new THREE.Skeleton(bones, invs), flip = M.determinant() < 0;
        T.unr.forEach(function (u, ui) {
          var key = "s" + ui, g = P[key];
          if (!g || g.attributes.position.count !== u.geo.attributes.position.count) { g = P[key] = ownGeo(u.geo); }
          deform(u.geo, o, T.L, g, M);
          if (!!g.userData.flipped !== flip) { if (g.index) { g.index = g.index === u.geo.index ? u.geo.index.clone() : g.index; flipWinding(g); } g.userData.flipped = flip; }
          var n = g.attributes.position.count, si = new Float32Array(n * 4), sw = new Float32Array(n * 4), pa = g.attributes.position.array, r = Math.max(blend, 1e-4);
          var extra = nr.map(function (x, xi) { return [xi + 1, x[1]]; });
          for (var i = 0; i < n; i++) {
            si[i * 4] = 0; sw[i * 4] = 1;
            if (!extra.length) continue;
            var d = Math.hypot(pa[i * 3] - J2.x, pa[i * 3 + 1] - J2.y, pa[i * 3 + 2] - J2.z), s = smooth01(1 - d / r);
            if (s > 0) blendSkin(si, sw, i, extra, s);
          }
          g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
          var sm = new THREE.SkinnedMesh(g, u.mat); sm.name = "mp_" + o.id + "_" + ui; tag(sm, o.id);
          sm.frustumCulled = false; sm.castShadow = true;
          rig.root.add(sm); sm.bind(sk, body.bindMatrix.clone());
          I.meshes.push(sm); I.skin.push(sm);
        });
        I.joint = { J: J2, bones: nr };
      } else {
        T.unr.forEach(function (u, ui) {
          var key = "r" + ui, g = P[key];
          if (!g || g.attributes.position.count !== u.geo.attributes.position.count) g = P[key] = ownGeo(u.geo);
          if (g.userData.dsig !== deformSig(o)) { deform(u.geo, o, T.L, g, null); g.userData.dsig = deformSig(o); }
          var m = new THREE.Mesh(g, u.mat); m.name = "mp_" + o.id + "_" + ui; tag(m, o.id);
          m.castShadow = true; m.frustumCulled = false;
          inner.add(m); I.meshes.push(m);
        });
      }
      I.tip = V(0, T.L * val(o, "len"), 0);
      I.swing.push({ b: C, tipLocal: true, p: V(), v: V(), init: false });
    }
    I.meshes.forEach(function (m) { if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0); });
    return I;
  }
  /* (a) an object with bones: its skin near its base takes the body's weights (its own skeleton gets the body's bones) */
  function joinRigged(I, rig, near, rbA, abInv, J, r) {
    var v = V(), G = new THREE.Matrix4();
    I.meshes.forEach(function (sm, mi) {
      if (!sm.isSkinnedMesh || !sm.skeleton) return;
      var own = sm.skeleton.bones, ownInv = sm.skeleton.boneInverses, x0 = 0;
      while (x0 < own.length && !own[x0]) x0++;
      if (x0 >= own.length) return;
      // the skin's frame at rest, relative to the bone the object sits on, then in the rig's bind space
      G.copy(own[x0].matrixWorld).multiply(ownInv[x0]);
      var toRig = rbA.clone().multiply(abInv);
      var jb = near.map(function (x) { return rig.skeleton.bones[x[0]]; });
      var jinv = near.map(function (x) { return rigBind(rig, rig.skeleton.bones[x[0]]).invert().multiply(toRig).multiply(G); });
      var g = shallow(sm.geometry), si0 = sm.geometry.attributes.skinIndex.array, sw0 = sm.geometry.attributes.skinWeight.array;
      var si = new Float32Array(si0.length), sw = new Float32Array(sw0.length), n = si0.length / 4, extra = near.map(function (x, k) { return [own.length + k, x[1]]; }), hit = 0;
      for (var q = 0; q < si0.length; q++) { si[q] = si0[q]; sw[q] = sw0[q]; }
      for (var i = 0; i < n; i++) {
        sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld).applyMatrix4(toRig);
        var s = smooth01(1 - v.distanceTo(J) / r);
        if (s > 0) { blendSkin(si, sw, i, extra, s); hit++; }
      }
      if (!hit) return;
      g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
      sm.geometry = g;
      sm.bind(new THREE.Skeleton(own.concat(jb), ownInv.concat(jinv)), sm.bindMatrix);
      I.joinHit = (I.joinHit || 0) + hit;
    });
    I.joint = { J: J, bones: near };
  }
  /* (b) the body's skin around the join takes a little of the object's root bone */
  function joinBody(I, rig, body, rbA, abInv, J, r) {
    var root = I.bones[I.T.mainRoot]; if (!root) return;
    var objRig = rbA.clone().multiply(abInv).multiply(root.matrixWorld);
    var inv = body.bindMatrix.clone().multiply(objRig).invert();
    var edits = [], slot = -1;
    bodyMeshes(rig).forEach(function (m) {
      var g = m.geometry, P = g.attributes.position.array, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
      if (!SI || !SW) return;
      var si = SI.array, sw = SW.array, n = P.length / 3, ed = [];
      for (var i = 0; i < n; i++) {
        var d = Math.hypot(P[i * 3] - J.x, P[i * 3 + 1] - J.y, P[i * 3 + 2] - J.z);
        if (d >= r) continue;
        if (slot < 0) slot = takeSlot(rig, root, inv);
        ed.push(i, si[i * 4], si[i * 4 + 1], si[i * 4 + 2], si[i * 4 + 3], sw[i * 4], sw[i * 4 + 1], sw[i * 4 + 2], sw[i * 4 + 3]);
        blendSkin(si, sw, i, [[slot, 1]], 0.5 * smooth01(1 - d / r));
      }
      if (ed.length) { SI.needsUpdate = true; SW.needsUpdate = true; edits.push({ m: m, ed: ed }); }
    });
    I.slot = slot; I.bodyEdits = edits;
    I.bodyHit = edits.reduce(function (a, e) { return a + e.ed.length / 9; }, 0);
  }
  function killInst(I) {
    var rig = I.W.rig;
    if (I.C.parent) I.C.parent.remove(I.C);
    I.skin.forEach(function (m) { if (m.parent) m.parent.remove(m); });
    if (I.mixer) { I.mixer.stopAllAction(); I.mixer = null; }
    if (I.bodyEdits) I.bodyEdits.forEach(function (e) {
      var si = e.m.geometry.attributes.skinIndex, sw = e.m.geometry.attributes.skinWeight, a = e.ed;
      for (var k = 0; k < a.length; k += 9) { var i = a[k]; for (var c = 0; c < 4; c++) { si.array[i * 4 + c] = a[k + 1 + c]; sw.array[i * 4 + c] = a[k + 5 + c]; } }
      si.needsUpdate = true; sw.needsUpdate = true;
    });
    if (I.slot >= 0 && rig.skeleton) freeSlot(rig, I.slot, I.ab);
    I.bodyEdits = null; I.slot = -1;
  }

  /* ---------------- the bodies that wear objects ---------------- */
  var wearers = [];
  function wearerOf(rig) { for (var i = 0; i < wearers.length; i++) if (wearers[i].rig === rig) return wearers[i]; return null; }
  function modelIdOf(src) { try { return LVS.ModelInfo && src ? LVS.ModelInfo.body(src).id : null; } catch (e) { return null; } }
  function cfgFor(W) { return W.draft || stored(W.modelId); }
  function refusedW(W) {
    var s = S(), p = s && s.player;
    if (W.kind === "player" && p && p.resident && kidR(p.resident)) return true;
    if (W.kidModel) return true;
    return kidR(W.person);
  }
  function buildSig(c) {
    if (!c) return "";
    return JSON.stringify([c.objs.map(function (o) {
      // (where it sits and its size only matter here when it blends into the body: else they change in place)
      var T = tplDone[o.file], b = val(o, "blend") > 0, rg = T && T.rigged;
      return [o.id, o.file, o.bone, val(o, "vis"), b ? [val(o, "pos"), val(o, "rot"), val(o, "tilt"), val(o, "spin"), val(o, "s"), o.mirror] : 0,
        rg ? (b ? deformSig(o) : [val(o, "curve"), val(o, "cdir"), val(o, "twist")]) : deformSig(o), val(o, "blend"), o.anim || ""];
    }), tplN]);
  }
  var tplN = 0;
  function clear(W) {
    weightOff(W);
    W.insts.forEach(killInst);
    W.insts = []; W.sig = ""; W.load = null;
  }
  function dropPool(W, keep) {
    Object.keys(W.pool).forEach(function (id) {
      if (keep && keep[id]) return;
      var p = W.pool[id]; Object.keys(p).forEach(function (k) { Object.keys(p[k]).forEach(function (g) { var x = p[k][g]; if (x && x.userData && x.userData.mpOwn) x.dispose(); }); });
      delete W.pool[id];
    });
  }
  function sync(W) {
    if (refusedW(W)) { if (W.insts.length) clear(W); return; }
    var c = cfgFor(W), sig = buildSig(c);
    if (sig === W.sig) {
      if (c) W.insts.forEach(function (I) { var n = byId(c, I.o.id); if (n) { I.o = n; I.kg = kgOf(n, I.T); placeC(I); } });
      if (W.loadSig !== loadSig(c)) computeLoad(W);
      return;
    }
    if (!c || !c.objs.length) { if (W.insts.length || W.sig) clear(W); W.sig = sig; return; }
    var need = [];
    c.objs.forEach(function (o) { if (val(o, "vis") && !tplDone[o.file] && !tplErr[o.file] && need.indexOf(o.file) < 0) need.push(o.file); });
    if (need.length) {
      if (!W.pending) {
        W.pending = true;
        Promise.all(need.map(function (f) { return loadTpl(f).catch(function (e) { warn("couldn't load an object", e); }); }))
          .then(function () { W.pending = false; tplN++; if (wearers.indexOf(W) >= 0) sync(W); });
      }
      return;
    }
    rebuild(W, c, sig);
  }
  function byId(c, id) { for (var i = 0; i < c.objs.length; i++) if (c.objs[i].id === id) return c.objs[i]; return null; }
  function rebuild(W, c, sig) {
    clear(W);
    W.sig = sig;
    var keep = {};
    c.objs.forEach(function (o) {
      keep[o.id] = 1;
      if (!val(o, "vis") || !tplDone[o.file]) return;
      try { W.insts.push(makeInst(W, o, tplDone[o.file])); } catch (e) { warn("couldn't put " + o.name + " on the body", e); }
    });
    dropPool(W, keep);
    computeLoad(W);
    W.built = (W.built || 0) + 1;
    if (W.kind === "studio" && SD && SD.W === W) { if (SD.onBuilt) try { SD.onBuilt(); } catch (e) { warn("studio", e); } render(); }
  }
  function track(rig, src, kind, person, modelId) {
    var W = wearerOf(rig);
    if (!W) { W = { rig: rig, root: rig.root, src: src, kind: kind, person: person, modelId: modelId || modelIdOf(src), insts: [], sig: "", pool: {}, dyn: [] }; wearers.push(W); }
    W.kind = kind; W.person = person; W.src = src || W.src;
    if (modelId) W.modelId = modelId; else if (src) W.modelId = modelIdOf(src) || W.modelId;
    W.kidModel = childModel(W.modelId, W.src);
    return W;
  }
  function forget(W) { clear(W); dropPool(W, null); var i = wearers.indexOf(W); if (i >= 0) wearers.splice(i, 1); }
  var _cp = null;
  function dist(root, cam) { if (!cam) return 0; _cp = _cp || V(); root.getWorldPosition(_cp); return _cp.distanceTo(cam); }
  function scan() {
    var s = S(); if (!s || !s.scene) return;
    var cam = s.camera && s.camera.position, seen = [], p = s.player, lv = all();
    var has = function (id) { var c = lv[id]; return !!(c && c.objs && c.objs.length); };
    if (p && p.rig && !p.rig.isProcedural && p.root && !p.humanRig) {
      var pid = modelIdOf(p.customSrc);
      if (!pid && p.resident) pid = "body:" + (p.resident.form || p.resident.kind);
      if (has(pid) || wearerOf(p.rig)) seen.push(track(p.rig, p.customSrc, "player", p.resident || null, pid));
    }
    (s.peds || []).forEach(function (q) {
      var cu = q.cust; if (!cu || !cu.rig || q.off || !cu.root || !cu.root.parent || (p && cu.rig === p.rig)) return;
      var id = modelIdOf(cu.customSrc);
      if (has(id) && dist(cu.root, cam) < NEAR) seen.push(track(cu.rig, cu.customSrc, "cast", null, id));
    });
    var P = LVS.Population;
    if (P && P.ready && P.ready() && P.all) {
      var cand = [];
      P.all().forEach(function (R) {
        if (!R.rig || !R.root || R.played || !R.root.parent || R.rig.isProcedural || (p && R.rig === p.rig)) return;
        if (kidR(R)) return;                                   // 🛡 (and refused again when put on: sync, makeInst, every frame)
        var src = (R.body && R.body.customSrc) || (R.personal && R.personal.customSrc) || null, id = src ? modelIdOf(src) : "body:" + (R.form || R.kind), c = lv[id];
        if (!c || !c.objs || !c.objs.length || c.crowd === false) return;
        var d = dist(R.root, cam); if (d < NEAR) cand.push([d, R, src, id]);
      });
      cand.sort(function (a, b) { return a[0] - b[0]; }).slice(0, CROWD_MAX).forEach(function (x) { seen.push(track(x[1].rig, x[2], "res", x[1], x[3])); });
    }
    wearers.slice().forEach(function (W) { if (W.kind !== "studio" && seen.indexOf(W) < 0) forget(W); });
    seen.forEach(function (W) { try { sync(W); } catch (e) { warn("sync", e); } });
  }

  /* ---------------- ⚖ weight: springs on the bones, posture, the player's moves ---------------- */
  function Kbase(n) { return /head|neck/i.test(n) ? 40 : /spine|chest/i.test(n) ? 120 : /hips|pelvis/i.test(n) ? 160 : 60; }
  function loadSig(c) { return c ? JSON.stringify([c.weight, c.objs.map(function (o) { return [o.id, o.kg, val(o, "vis"), val(o, "pos"), val(o, "rot"), val(o, "s"), val(o, "len"), val(o, "wid"), val(o, "dep")]; })]) : ""; }
  function computeLoad(W) {
    var c = cfgFor(W); W.loadSig = loadSig(c);
    weightOff(W); W.dyn = [];
    if (!c || c.weight === false || W.kind === "studio") return;
    var rig = W.rig, groups = new Map(), kgT = 0;
    W.insts.forEach(function (I) {
      var M = I.kg; if (!(M >= 0.05)) return; kgT += M;
      var rb = rigBind(rig, I.ab), mid = V(0, 0.5 * I.T.L * (I.rigged ? 1 : val(I.o, "len")), 0).applyMatrix4(I.inner.matrix).applyMatrix4(I.C.matrix).applyMatrix4(rb);
      var b = I.ab, lvl = 0;
      while (b && lvl < 3 && rig.bones.indexOf(b) >= 0) {
        var g = groups.get(b);
        if (!g) { g = { bone: b, M: 0, Rm: V(), I: 0.05, K: Kbase(b.name) * [1, 2, 4][lvl], th: V(), om: V(), p1: null, p2: null, a: V(), after: null, Linv: null }; groups.set(b, g); }
        var r = mid.clone().sub(V().setFromMatrixPosition(rigBind(rig, b)));
        g.M += M; g.Rm.addScaledVector(r, M); g.I += M * r.lengthSq();
        b = b.parent; lvl++;
      }
    });
    groups.forEach(function (g) { W.dyn.push(g); });
    W.kg = kgT;
  }
  function stale(g) { if (g.after && g.bone.quaternion.equals(g.after)) g.bone.quaternion.premultiply(g.Linv); g.after = null; }
  function weightOff(W) { (W.dyn || []).forEach(function (g) { stale(g); g.th.set(0, 0, 0); g.om.set(0, 0, 0); g.p1 = g.p2 = null; }); }
  var MAXA = 14 * D2R;
  function parentRigQ(b, root, out) {
    out.set(0, 0, 0, 1);
    var x = b.parent;
    while (x && x !== root) { out.premultiply(x.quaternion); x = x.parent; }
    return out;
  }
  function weightTick(W, dt) {
    tmp();
    if (!W.dyn.length || dt <= 0) return;
    var root = W.root, rq = root.getWorldQuaternion(new THREE.Quaternion()), rqi = rq.clone().invert();
    var yaw = root.rotation.y;
    if (W.yaw1 === undefined) { W.yaw1 = yaw; W.yr = 0; W.ya = 0; }
    var dy = Math.atan2(Math.sin(yaw - W.yaw1), Math.cos(yaw - W.yaw1)), yr = dy / dt; W.yaw1 = yaw;
    var ya = (yr - W.yr) / dt; W.yr = yr; W.ya += (Math.max(-60, Math.min(60, ya)) - W.ya) * 0.3;
    var tau = V(), acc = V(), p = V(), qOff = new THREE.Quaternion(), Qp = new THREE.Quaternion(), grav = V(0, -9.8, 0);
    W.dyn.forEach(function (g) {
      stale(g);
      g.bone.getWorldPosition(p);
      if (g.p1 && g.p2 && p.distanceTo(g.p1) < 1) {
        acc.copy(p).sub(g.p1).sub(g.p1).add(g.p2).multiplyScalar(1 / (dt * dt)).applyQuaternion(rqi);
        if (acc.length() > 25) acc.setLength(25);
        g.a.lerp(acc, 0.35);
      } else g.a.set(0, 0, 0);
      if (g.p1) (g.p2 = g.p2 || V()).copy(g.p1); else g.p2 = null;
      (g.p1 = g.p1 || V()).copy(p);
      // gravity on the load + the body's own motion thrown against it + the turn it resists
      tau.copy(g.Rm).cross(grav);
      tau.add(acc.copy(g.Rm).cross(g.a).negate());
      tau.y -= (g.I - 0.05) * W.ya * 0.6;
      var c = 2 * 0.3 * Math.sqrt(g.K * g.I), wn = Math.sqrt(g.K / g.I), n = Math.min(8, Math.max(1, Math.ceil(wn * dt / 0.5))), h = dt / n;
      for (var k = 0; k < n; k++) {
        g.om.x += (tau.x - g.K * g.th.x - c * g.om.x) / g.I * h; g.om.y += (tau.y - g.K * g.th.y - c * g.om.y) / g.I * h; g.om.z += (tau.z - g.K * g.th.z - c * g.om.z) / g.I * h;
        g.th.addScaledVector(g.om, h);
      }
      if (g.th.length() > MAXA) { g.th.setLength(MAXA); g.om.multiplyScalar(0.5); }
      var ang = g.th.length(); if (ang < 1e-5) return;
      qOff.setFromAxisAngle(_v.copy(g.th).multiplyScalar(1 / ang), ang);
      parentRigQ(g.bone, root, Qp);
      var L = Qp.clone().invert().multiply(qOff).multiply(Qp);
      g.bone.quaternion.premultiply(L);
      g.Linv = L.invert(); g.after = g.bone.quaternion.clone();
    });
  }
  // the player carries the load: turns and speeds up a little slower (null: no change at all)
  function load(p) {
    var W = p && p.rig ? wearerOf(p.rig) : null, c = W && cfgFor(W);
    if (!W || !c || c.weight === false || refusedW(W) || !W.insts.length) return null;
    var kg = 0; W.insts.forEach(function (I) { kg += I.kg || 0; });
    if (kg < 0.5) return null;
    var f = Math.min(1, kg / 120), r = 0.3 * f;
    return { kg: kg, f: f, r: r, turn: 14 * (1 - r), accel: 40 * (1 - r) };
  }
  function steer(p, LD, targetYaw, dt) {
    var d = Math.atan2(Math.sin(targetYaw - p.yaw), Math.cos(targetYaw - p.yaw)), mx = LD.turn * dt;
    return p.yaw + Math.max(-mx, Math.min(mx, d));
  }
  function ramp(p, LD, spd, dt) {
    var cur = p._mpSpd || 0;
    cur = spd > cur ? Math.min(spd, cur + LD.accel * dt) : spd;
    p._mpSpd = cur;
    return cur;
  }

  /* ---------------- 🌿 swing, pose, keys: every frame ---------------- */
  var _eu = null;
  function frameHas(F) {
    if (!F) return false;
    if (F._mp === undefined) { var h = false; for (var k in F) { var c0 = k.charCodeAt(0); if ((c0 === 111 || c0 === 113) && k.charAt(1) === ":") { h = true; break; } } try { Object.defineProperty(F, "_mp", { value: h, enumerable: false }); } catch (e) { return h; } }
    return F._mp;
  }
  function tickInst(I, dt, F, live) {
    tmp(); _eu = _eu || new THREE.Euler();
    var o = I.o, has = frameHas(F), pz = o.pose || {};
    I.C.quaternion.copy(I.Cq);
    if (I.rigged) {
      var B = I.bones;
      for (var i = 0; i < B.length; i++) if (!I.animated || !I.animated[i]) B[i].quaternion.copy(I.restQ[i]);
      if (I.mixer) I.mixer.update(dt);
      for (i = 0; i < B.length; i++) {
        var q = B[i].quaternion, r = pz[i];
        if (r && (r[0] || r[1] || r[2])) q.multiply(_q.setFromEuler(_eu.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, "XYZ")));
        if (has) { var ch = "o:" + o.id + ":" + i + ":", x = F[ch + "x"] || 0, y = F[ch + "y"] || 0, z = F[ch + "z"] || 0; if (x || y || z) q.multiply(_q.setFromEuler(_eu.set(x, y, z, "XYZ"))); }
        if (I.offQ[i]) q.multiply(I.offQ[i]);
      }
    }
    // shape keys: its resting values, a clip's "q:" channels over them
    var ks = o.keys || {};
    for (var m = 0; m < I.meshes.length; m++) {
      var me = I.meshes[m], d = me.morphTargetDictionary, inf = me.morphTargetInfluences;
      if (!d || !inf) continue;
      for (var n in d) { var v = ks[n] || 0; if (has) { var fk = F["q:" + o.id + ":" + n]; if (fk !== undefined) v = fk; } inf[d[n]] = v < 0 ? 0 : v > 1 ? 1 : v; }
    }
    if (live && val(o, "swing") > 0.001) swingTick(I, dt); else I.swing.forEach(function (e) { e.init = false; });
  }
  function swingTick(I, dt) {
    var o = I.o, sw = val(o, "swing"), stf = val(o, "stiff"), k = 25 + 600 * stf * stf, c = 2 * (0.18 + 0.5 * stf) * Math.sqrt(k), g = 9.8 * 0.25 * sw * (1 - 0.8 * stf);
    var maxA = 55 * D2R * sw, h = Math.min(dt, 1 / 30);
    I.ab.updateWorldMatrix(true, false); I.C.updateMatrixWorld(true);
    var piv = V(), tip = V(), da = V(), ds = V(), q = new THREE.Quaternion(), pq = new THREE.Quaternion();
    I.swing.forEach(function (e) {
      e.b.getWorldPosition(piv);
      if (e.tipLocal) tip.copy(I.tip).applyMatrix4(I.inner.matrixWorld); else e.c.getWorldPosition(tip);
      var len = tip.distanceTo(piv); if (len < 1e-5) return;
      if (!e.init || e.p.distanceTo(tip) > len * 3 + 0.5) { e.p.copy(tip); e.v.set(0, 0, 0); e.init = true; return; }
      // a spring pulls the swinging end to where the body puts it; it lags, overshoots, settles
      e.v.x += ((tip.x - e.p.x) * k - e.v.x * c) * h; e.v.y += ((tip.y - e.p.y) * k - e.v.y * c - g) * h; e.v.z += ((tip.z - e.p.z) * k - e.v.z * c) * h;
      e.p.addScaledVector(e.v, h);
      ds.copy(e.p).sub(piv).normalize(); e.p.copy(piv).addScaledVector(ds, len);
      da.copy(tip).sub(piv).normalize();
      q.setFromUnitVectors(da, ds);
      var ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      if (ang < 1e-5) return;
      if (ang > maxA) q.slerp(_q2.set(0, 0, 0, 1), 1 - maxA / ang);
      e.b.parent.getWorldQuaternion(pq);
      e.b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
      e.b.updateMatrixWorld(true);
    });
  }
  var scanT = 0;   // (real time: a slow phone still sees changes within half a second)
  function update(dt) {
    var s = S(); if (!s) return;
    var now = performance.now();
    if (now >= scanT) { scanT = now + 500; try { scan(); } catch (e) { warn("scan", e); } }
    var cam = s.camera && s.camera.position;
    for (var i = 0; i < wearers.length; i++) {
      var W = wearers[i]; if (W.kind === "studio" || !W.insts.length) continue;
      if (refusedW(W)) { clear(W); continue; }                 // 🛡 checked every frame, not only when put on
      var c = cfgFor(W), live = W.kind === "player" || dist(W.root, cam) < LIVE;
      if (live && c && c.weight !== false) weightTick(W, dt); else weightOff(W);
      var F = W.rig._mpF || null;
      for (var j = 0; j < W.insts.length; j++) tickInst(W.insts[j], dt, F, live);
    }
  }

  /* ---------------- 🎞 Keyframe Studio, 🎭 Face Studio ---------------- */
  function objName(o) { return o.name || "Object"; }
  function ownBoneName(n, o) { return String(n || "").replace(/^mp_[a-z0-9]+_/, "").replace(/^mixamorig:?/i, ""); }
  function keyGroups(rig) {
    var W = rig && wearerOf(rig); if (!W || refusedW(W)) return [];
    var out = [];
    W.insts.forEach(function (I) {
      var o = I.o, nm = esc(objName(o));
      if (I.rigged && I.bones.length) {
        var L = [];
        I.T.bones.slice(0, 60).forEach(function (bn, i) {
          var b = esc(ownBoneName(bn));
          L.push(["o:" + o.id + ":" + i + ":x", b + ": bend", -1.6, 1.6], ["o:" + o.id + ":" + i + ":y", b + ": twist", -1.6, 1.6], ["o:" + o.id + ":" + i + ":z", b + ": side", -1.6, 1.6]);
        });
        out.push(["🧩 " + nm + " · its bones", L]);
      }
      if (I.T.keys.length) out.push(["🧩 " + nm + " · its shape keys", I.T.keys.map(function (k) { return ["q:" + o.id + ":" + k, esc(k), 0, 1]; })]);
    });
    return out;
  }
  // 🔑 the shape keys of every object on this body, as resting values (saved), for 🎭 Face Studio
  function keyPanel(rig) {
    var W = rig && wearerOf(rig), box = document.createElement("details");
    box.className = "mp-keys"; box.style.cssText = "margin:8px 0 4px;";
    if (!W || refusedW(W) || W.kind === "studio") { box.style.display = "none"; return box; }
    var list = W.insts.filter(function (I) { return I.T.keys.length; });
    if (!list.length) { box.style.display = "none"; return box; }
    var tot = 0; list.forEach(function (I) { tot += I.T.keys.length; });
    box.innerHTML = '<summary style="cursor:pointer;font-weight:600">🧩 Shape keys of added objects (' + tot + ")</summary>";
    list.forEach(function (I) {
      var o = I.o, h = '<div style="font-weight:600;margin:5px 0 2px;opacity:.85">' + esc(objName(o)) + "</div>";
      I.T.keys.forEach(function (k) {
        var v = (o.keys && o.keys[k]) || 0;
        h += '<label style="display:flex;align-items:center;gap:8px;margin:3px 0;font-size:12px"><span style="flex:0 0 118px;opacity:.85">' + esc(k) + '</span><input type="range" min="0" max="1" step="0.01" value="' + v + '" data-mpk="' + esc(k) + '" data-mpo="' + o.id + '" style="flex:1;min-width:0"><b style="flex:0 0 36px;text-align:right">' + Math.round(v * 100) + "%</b></label>";
      });
      box.insertAdjacentHTML("beforeend", h);
    });
    box.addEventListener("input", function (e) {
      var t = e.target; if (!t.dataset || !t.dataset.mpk) return;
      setKey(W.modelId, t.dataset.mpo, t.dataset.mpk, +t.value);
      var b = t.parentNode.querySelector("b"); if (b) b.textContent = Math.round(t.value * 100) + "%";
    });
    return box;
  }
  // 🔑 the same, in 2️⃣ Rest Pose: the studio's draft (kept by ✔ Save & Play)
  var rpOpen = false;
  function studioKeyPanel() {
    var box = document.createElement("details"); box.id = "mp-rpkeys"; box.className = "rp-keys";
    var W = SD && SD.W, list = W ? W.insts.filter(function (I) { return I.T.keys.length; }) : [];
    if (!list.length) { box.style.display = "none"; return box; }
    var tot = 0; list.forEach(function (I) { tot += I.T.keys.length; });
    box.open = rpOpen;
    var h = "<summary>🧩 Shape keys of added objects (" + tot + ")</summary>";
    if (rpOpen) list.forEach(function (I) {
      var o = I.o;
      h += '<div style="font-weight:700;margin:4px 0 1px;opacity:.85">' + esc(objName(o)) + "</div>";
      I.T.keys.slice(0, 200).forEach(function (k) {
        var v = (o.keys && o.keys[k]) || 0;
        h += '<div class="sl-row"><span style="width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(k) + '">' + esc(k) + '</span><input type="range" min="0" max="1" step="0.01" value="' + v + '" data-mpk="' + esc(k) + '" data-mpo="' + o.id + '"><b style="width:34px;text-align:right">' + Math.round(v * 100) + "%</b></div>";
      });
    });
    box.innerHTML = h;
    box.addEventListener("toggle", function () { if (box.open !== rpOpen) { rpOpen = box.open; var n = studioKeyPanel(); box.replaceWith(n); } });
    box.addEventListener("input", function (e) {
      var t = e.target, o = t.dataset && t.dataset.mpo && SD ? byId(SD.cfg, t.dataset.mpo) : null; if (!o) return;
      o.keys = Object.assign({}, o.keys || {}); if (+t.value > 0.001) o.keys[t.dataset.mpk] = +t.value; else delete o.keys[t.dataset.mpk];
      var b = t.parentNode.querySelector("b"); if (b) b.textContent = Math.round(t.value * 100) + "%";
    });
    ["pointerdown", "touchstart", "wheel"].forEach(function (ev) { box.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    return box;
  }
  function setKey(modelId, objId, k, v) {
    var c = stored(modelId); if (!c) return;
    c = JSON.parse(JSON.stringify(c));
    var o = byId(c, objId); if (!o) return;
    o.keys = o.keys || {}; if (v > 0.001) o.keys[k] = v; else delete o.keys[k];
    writeCfg(modelId, c);
    wearers.forEach(function (W) { if (W.modelId === modelId && W.kind !== "studio") { var n = byId(c, objId); W.insts.forEach(function (I) { if (I.o.id === objId && n) I.o = n; }); } });
  }

  /* ---------------- 🦴 Rig Studio, step 3: ➕ Add object ---------------- */
  var SD = null;   // the studio's draft: { modelId, src, person, cfg, sel, refused, W, added: [file ids], placing }
  function studioBegin(src, person) {
    var id = modelIdOf(src), ref = refused(id, src, person);
    var c = stored(id);
    SD = { modelId: id, src: src, person: person, refused: ref, cfg: ref ? blankCfg() : (c ? JSON.parse(JSON.stringify(c)) : blankCfg()), sel: null, W: null, added: [], placing: false, timer: 0, msg: "" };
    if (c && c.objs.length) SD.sel = c.objs[0].id;
    return SD;
  }
  function studioRig(rig) {
    if (!SD) return;
    if (SD.W) { forget(SD.W); SD.W = null; }
    if (!rig || SD.refused) return;
    var W = { rig: rig, root: rig.root, src: SD.src, kind: "studio", person: SD.person, modelId: SD.modelId, insts: [], sig: "", pool: {}, dyn: [], draft: SD.cfg };
    W.kidModel = childModel(W.modelId, W.src);
    wearers.push(W); SD.W = W;
    sync(W);
  }
  function sdObj() { return SD && SD.sel ? byId(SD.cfg, SD.sel) : null; }
  function sdInst(id) { var W = SD && SD.W; if (!W) return null; for (var i = 0; i < W.insts.length; i++) if (W.insts[i].o.id === id) return W.insts[i]; return null; }
  function changed(now) {
    if (!SD || !SD.W) return;
    if (SD.timer) clearTimeout(SD.timer);
    var go = function () { SD.timer = 0; if (SD && SD.W) { try { sync(SD.W); } catch (e) { warn("studio", e); } } };
    if (now) go(); else SD.timer = setTimeout(go, 90);
  }
  function studioTick(dt) {
    if (!SD || !SD.W) return;
    var W = SD.W;
    if (W.sig !== buildSig(W.draft) && !SD.timer && !W.pending) sync(W);
    for (var j = 0; j < W.insts.length; j++) tickInst(W.insts[j], dt, null, false);
  }
  function studioCommit() {
    if (!SD) return;
    if (!SD.refused) {
      var c = SD.cfg, prev = stored(SD.modelId);
      if (prev || c.objs.length) writeCfg(SD.modelId, c);
    }
    cleanFiles();
    if (SD.W) forget(SD.W);
    SD = null;
    scanT = 0;
  }
  function studioDiscard() {
    if (!SD) return;
    if (SD.W) forget(SD.W);
    SD = null;
    cleanFiles();
  }
  // files no model uses any more go (the bytes of a file still in use are never touched)
  function cleanFiles() {
    var used = {}, a = all();
    Object.keys(a).forEach(function (id) { (a[id].objs || []).forEach(function (o) { used[o.file] = 1; }); });
    if (SD) SD.cfg.objs.forEach(function (o) { used[o.file] = 1; });
    return fileIds().then(function (ids) { return Promise.all(ids.filter(function (id) { return !used[id]; }).map(function (id) { delete tpls[id]; delete tplDone[id]; return delFile(id); })); }).catch(function () {});
  }
  // a file picked: kept as it came, read, put on the head (or the bone picked)
  function addFile(f) {
    if (!SD || SD.refused) { toast(NO_KIDS, 2600); return Promise.resolve(null); }
    var name = String((f && f.name) || ""), ext = extOf(name);
    if (["glb", "gltf", "fbx"].indexOf(ext) < 0) { SD.msg = "⚠ That isn't a 3D file the game can read. Pick a .glb, .gltf or .fbx file."; render(); return Promise.resolve(null); }
    if (f.size > MAX_FILE) { SD.msg = "⚠ That file is too big (" + (f.size / 1048576).toFixed(1) + " MB). The most is " + (MAX_FILE / 1048576) + " MB."; render(); return Promise.resolve(null); }
    SD.msg = "⏳ Reading " + name + "…"; render();
    var id = "f" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    return (f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer()).then(function (buf) {
      return putFile({ id: id, name: name, type: f.type || "", bytes: buf, at: Date.now() }).then(function () { return loadTpl(id); });
    }).then(function (T) {
      if (!SD) return null;
      SD.added.push(id);
      var o = newObj(id, name.replace(/\.(glb|gltf|fbx)$/i, "").slice(0, 32) || "Object");
      var cur = sdObj(); if (cur && SD.W && findBone(SD.W.rig, cur.bone)) o.bone = cur.bone;
      else if (SD.W && !findBone(SD.W.rig, "head")) o.bone = SD.W.rig.bones[0].name;
      // a sensible size: its own if it is 3 cm … 1.2 m long, else about 35 cm
      if (T.L < 0.03 || T.L > 1.2) o.s = Math.round(0.35 / T.L * 1000) / 1000;
      if (T.rigged) o.blend = 0.04;
      if (T.rigged && T.bones.length > 12) o.swing = 0.15;   // a whole creature: only a little sway, not a rag doll
      SD.cfg.objs.push(o); SD.sel = o.id;
      autoPlace(o);
      SD.msg = "✔ " + o.name + (T.rigged ? " (" + T.bones.length + " bones" : " (no bones") + (T.keys.length ? ", " + T.keys.length + " shape keys" : "") + ") is on the " + o.bone.replace(/^nat_/, "") + ". Tap 📍 and then the body to put it somewhere else.";
      changed(true); render();
      return o;
    }).catch(function (e) {
      delFile(id).catch(function () {});
      if (SD) { SD.msg = "⚠ The game couldn't read that file: " + (e && e.message ? e.message : e); render(); }
      return null;
    });
  }
  // put it on the outside of the body over its bone: on top of a head, behind the hips and back, out from a limb
  function autoPlace(o) {
    var W = SD && SD.W; if (!W) return;
    var rig = W.rig, b = findBone(rig, o.bone); if (!b) return;
    rig.root.updateMatrixWorld(true);
    var bp = b.getWorldPosition(V()), dir;
    if (/head|neck/i.test(b.name)) dir = V(0, 1, 0);
    else if (/hips|pelvis|spine|chest/i.test(b.name)) dir = V(0, 0, -1);
    else dir = V(bp.x >= 0 ? 1 : -1, 0, 0);
    // the skin itself (not hair cards, lashes or eyes), straight out from the bone
    var skin = bodyMeshes(rig).filter(function (m) { return m.material && m.material.name === "Skin"; });
    if (!skin.length) skin = bodyMeshes(rig).slice(0, 1);
    var rc = new THREE.Raycaster(bp.clone().addScaledVector(dir, 2), dir.clone().negate()), hits = rc.intersectObjects(skin, false);
    if (!hits.length) hits = rc.intersectObjects(bodyMeshes(rig), false);   // (a scalp under hair may have no skin)
    setFromHit(o, b, hits.length ? hits[0].point : bp, dir);
  }
  function setFromHit(o, bone, pt, n) {
    tmp();
    var loc = bone.worldToLocal(pt.clone()), wq = bone.getWorldQuaternion(new THREE.Quaternion()), nl = n.clone().applyQuaternion(wq.invert()).normalize();
    o.pos = [r3(loc.x), r3(loc.y), r3(loc.z)];
    var q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), nl), e = new THREE.Euler().setFromQuaternion(q, "XYZ");
    o.rot = [Math.round(e.x / D2R), Math.round(e.y / D2R), Math.round(e.z / D2R)];
    o.tilt = 0; o.spin = 0;
    o.bone = bone.name;
  }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function studioTap(hit) {
    if (!SD || !SD.W || SD.refused || !hit || !hit.object) return false;
    var mid = hit.object.userData && hit.object.userData.mpart;
    if (mid && !SD.placing) { SD.sel = mid; render(); return true; }
    var o = sdObj(); if (!o || !SD.placing) return false;
    if (mid) return false;
    var b = boneAtHit(SD.W.rig, hit); if (!b) { toast("That's not the body. Tap on the skin."); return true; }
    // it stands out of the skin: the face's own way out, unless that is odd (hair cards…), then away from the bone
    var out = hit.point.clone().sub(b.getWorldPosition(V())).normalize(), n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : out;
    if (n.dot(out) < 0.35) n = out;
    setFromHit(o, b, hit.point, n);
    SD.placing = false; SD.msg = ""; changed(true); render();
    toast("📍 " + objName(o) + " is on the " + boneLabel(SD.W.rig, b, SD.W.rig.bones.indexOf(b)), 1600);
    return true;
  }
  function boneAtHit(rig, h) {
    var g = h.object.geometry, si = g && g.attributes.skinIndex, sw = g && g.attributes.skinWeight;
    if (!si || !sw || !h.face || h.object.skeleton !== rig.skeleton) return null;
    var best = -1, bw = -1, vi = [h.face.a, h.face.b, h.face.c], acc = {};
    vi.forEach(function (v) { for (var c = 0; c < 4; c++) { var b = Math.round(si.array[v * 4 + c]); acc[b] = (acc[b] || 0) + sw.array[v * 4 + c]; } });
    Object.keys(acc).forEach(function (b) { if (acc[b] > bw && +b < (rig._mpSlot0 || 1e9)) { bw = acc[b]; best = +b; } });
    var bone = rig.skeleton.bones[best];
    return bone && rig.bones.indexOf(bone) >= 0 ? bone : null;
  }
  // ✋ dragging the selected object in the view (a step in the rig's space)
  function studioPress(hit) {
    if (!SD || !SD.W || SD.refused || SD.placing || !hit || !hit.object) return false;
    var mid = hit.object.userData && hit.object.userData.mpart;
    if (!mid) return false;
    if (SD.sel !== mid) { SD.sel = mid; render(); }
    return true;
  }
  function studioDrag(dWorld) {
    var o = sdObj(), I = o && sdInst(o.id); if (!o || !I) return;
    var wq = I.ab.getWorldQuaternion(new THREE.Quaternion()).invert(), s = I.ab.getWorldScale(V()).x || 1;
    var d = dWorld.clone().applyQuaternion(wq).multiplyScalar(1 / s);
    o.pos = [r3(o.pos[0] + d.x), r3(o.pos[1] + d.y), r3(o.pos[2] + d.z)];
    I.o = o; placeC(I); changed(); liveFields();
  }
  // 🧍 Rest Pose (step 2): the bones of the objects
  function studioBones() {
    var out = []; if (!SD || !SD.W) return out;
    SD.W.insts.forEach(function (I) { if (I.rigged) I.T.bones.forEach(function (bn, i) { out.push({ key: "o:" + I.o.id + ":" + i, label: objName(I.o) + " · " + ownBoneName(bn) }); }); });
    return out;
  }
  function poseRef(key) { var m = /^o:([a-z0-9]+):(\d+)$/.exec(key || ""), o = m && SD ? byId(SD.cfg, m[1]) : null; return o ? { o: o, i: +m[2] } : null; }
  function studioPose(key) { var r = poseRef(key), p = r && r.o.pose && r.o.pose[r.i]; return { rx: p ? p[0] : 0, ry: p ? p[1] : 0, rz: p ? p[2] : 0 }; }
  function studioSetPose(key, axis, v) {
    var r = poseRef(key); if (!r) return;
    r.o.pose = r.o.pose || {};
    var p = r.o.pose[r.i] || [0, 0, 0]; p[{ rx: 0, ry: 1, rz: 2 }[axis]] = v;
    if (p[0] || p[1] || p[2]) r.o.pose[r.i] = p; else delete r.o.pose[r.i];
  }
  function studioResetPose(key) { var r = poseRef(key); if (r && r.o.pose) delete r.o.pose[r.i]; }

  /* ---- the panel ---- */
  var SL = [
    ["Place", [["pos0", "Move ← →", -0.6, 0.6, 0.005, " m"], ["pos1", "Move ↓ ↑", -0.6, 0.6, 0.005, " m"], ["pos2", "Move back ↔ front", -0.6, 0.6, 0.005, " m"],
      ["rot0", "Turn: tip forward ↔ back", -180, 180, 1, "°"], ["rot1", "Turn: round", -180, 180, 1, "°"], ["rot2", "Turn: to the side", -180, 180, 1, "°"],
      ["tilt", "Tilt on its base", -90, 90, 1, "°"], ["spin", "Spin on its own length", -180, 180, 1, "°"]]],
    ["Size and shape", [["s", "Size", 0.02, 6, 0.01, "×"], ["len", "Length", 0.1, 5, 0.01, "×"], ["wid", "Width", 0.1, 5, 0.01, "×"], ["dep", "Depth", 0.1, 5, 0.01, "×"],
      ["curve", "Curve (bend along it)", -300, 300, 1, "°"], ["cdir", "Curve direction", -180, 180, 1, "°"], ["twist", "Twist along it", -720, 720, 1, "°"], ["taper", "Taper (tip size)", 0.05, 3, 0.01, "×"]]],
    ["Body and motion", [["kg", "⚖ Weight", 0, 200, 0.05, " kg"], ["blend", "Blend at the join", 0, 0.3, 0.005, " m"], ["swing", "Swing", 0, 1, 0.01, ""], ["stiff", "Stiffness", 0, 1, 0.01, ""]]]
  ];
  var SLK = {}; SL.forEach(function (g) { g[1].forEach(function (s) { SLK[s[0]] = s; }); });
  function getK(o, k) { if (/^pos\d$/.test(k)) return val(o, "pos")[+k[3]]; if (/^rot\d$/.test(k)) return val(o, "rot")[+k[3]]; if (k === "kg") return kgOf(o, tplDone[o.file]); return val(o, k); }
  function setK(o, k, v) {
    var s = SLK[k]; if (s) v = Math.max(k === "kg" ? 0 : -1e4, Math.min(k === "kg" ? 200 : 1e4, v));
    if (/^pos\d$/.test(k)) { o.pos = val(o, "pos").slice(); o.pos[+k[3]] = v; }
    else if (/^rot\d$/.test(k)) { o.rot = val(o, "rot").slice(); o.rot[+k[3]] = v; }
    else o[k] = v;
  }
  function fmt(v, s) { var d = s[4] >= 1 ? 0 : s[4] >= 0.1 ? 1 : s[4] >= 0.01 ? 2 : 3; return (+v).toFixed(d); }
  var fileInp = null, panelEl = null, keyFind = "", openG = { Place: true };
  function host() { return document.getElementById("ob-panel"); }
  function render() {
    var box = host(); if (!box) return;
    if (!panelEl || panelEl !== box) { panelEl = box; wire(box); }
    if (!SD) { box.innerHTML = ""; return; }
    if (SD.refused) { box.innerHTML = '<div class="mp-kids" style="padding:10px 6px;font-size:13px">🛡 ' + NO_KIDS + "</div>"; return; }
    var W = SD.W, rig = W && W.rig, c = SD.cfg, o = sdObj(), T = o && tplDone[o.file], I = o && sdInst(o.id), sc = box.scrollTop;
    var h = '<div style="font-size:11px;opacity:.75;margin-bottom:4px">Any 3D object: horns, a tail, wings, an extra head or arms, armour, jewellery, a prop, a whole creature. With its own bones and shape keys or none.</div>';
    h += '<div class="tool-row"><button type="button" class="tbtn hot" data-a="add">📂 Add a 3D file (.glb, .gltf, .fbx)</button>' +
      '<button type="button" class="tbtn' + (c.weight !== false ? " on" : "") + '" data-a="weight" title="Heavy objects make the head or hips sway and lean, and you turn and speed up a little slower">⚖ Weight affects the body: ' + (c.weight !== false ? "ON" : "OFF") + "</button>" +
      (/^body:/.test(SD.modelId || "") ? '<button type="button" class="tbtn' + (c.crowd !== false ? " on" : "") + '" data-a="crowd" title="The city\'s people who wear this body get them too (the 4 nearest)">👥 Also on the city\'s people: ' + (c.crowd !== false ? "ON" : "OFF") + "</button>" : "") + "</div>";
    if (SD.msg) h += '<div class="mp-msg" style="font-size:12px;margin:3px 0">' + esc(SD.msg) + "</div>";
    if (!c.objs.length) h += '<div style="opacity:.7;font-size:12px;margin:6px 0">No objects on this model yet.</div>';
    c.objs.forEach(function (x) {
      var on = x.id === SD.sel, Tx = tplDone[x.file];
      h += '<div class="mp-row" data-o="' + x.id + '" style="display:flex;align-items:center;gap:3px;flex-wrap:wrap;margin:2px 0;padding:3px 5px;border-radius:9px;background:' + (on ? "rgba(92,225,255,.18)" : "rgba(255,255,255,.05)") + '">' +
        '<button type="button" class="tbtn' + (on ? " on" : "") + '" data-a="sel" data-o="' + x.id + '" style="flex:1;text-align:left">' + (val(x, "vis") ? "🧩 " : "🙈 ") + esc(objName(x)) + (x.mirror ? " 🪞" : "") +
        ' <small style="opacity:.65">' + (Tx ? (Tx.rigged ? Tx.bones.length + " bones" : "no bones") + (Tx.keys.length ? " · " + Tx.keys.length + " keys" : "") : tplErr[x.file] ? "⚠ can't load" : "…") + " · " + esc(boneShort(rig, x.bone)) + "</small></button>" +
        '<button type="button" class="mini-sq" data-a="vis" data-o="' + x.id + '" title="Hide or show">' + (val(x, "vis") ? "👁" : "🙈") + "</button>" +
        '<button type="button" class="mini-sq" data-a="ren" data-o="' + x.id + '" title="Rename">✎</button>' +
        '<button type="button" class="mini-sq" data-a="dup" data-o="' + x.id + '" title="Copy">⧉</button>' +
        '<button type="button" class="mini-sq" data-a="mir" data-o="' + x.id + '" title="Mirror copy (the other side)">🪞</button>' +
        '<button type="button" class="mini-sq" data-a="info" data-o="' + x.id + '" data-model-info="1" title="Its details and your notes (.txt)">ℹ</button>' +
        '<button type="button" class="mini-sq del" data-a="del" data-o="' + x.id + '" title="Remove">🗑</button></div>';
    });
    if (o && rig) {
      h += '<div class="mp-edit" style="margin-top:6px;padding:6px;border-radius:10px;background:rgba(255,255,255,.05)">';
      h += '<div class="tool-row" style="align-items:center">On <select class="bone-all" data-k="bone" style="max-width:190px">' + rig.bones.map(function (b, i) {
        return '<option value="' + esc(b.name) + '"' + (b.name === o.bone ? " selected" : "") + ">" + esc(boneLabel(rig, b, i)) + "</option>";
      }).join("") + "</select>" +
        '<button type="button" class="tbtn' + (SD.placing ? " on" : "") + '" data-a="place" title="Then tap the body where it goes">📍 ' + (SD.placing ? "Now tap the body…" : "Tap the body to place") + "</button>" +
        '<button type="button" class="tbtn" data-a="reset">↺ Reset shape</button></div>';
      SL.forEach(function (g) {
        var op = !!openG[g[0]];
        h += '<div data-a="grp" data-g="' + g[0] + '" style="cursor:pointer;font-weight:700;margin:5px 0 2px">' + (op ? "▾ " : "▸ ") + g[0] + "</div>";
        if (!op) return;
        g[1].forEach(function (s) {
          if (s[0] === "taper" && T && T.rigged) return;
          var v = getK(o, s[0]);
          h += '<div class="sl-row mp-sl"><span style="min-width:112px">' + s[1] + (s[0] === "kg" && (o.kg === null || o.kg === undefined) ? ' <small style="opacity:.6">(auto)</small>' : "") + '</span><input type="range" data-k="' + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '" value="' + v + '">' +
            '<input type="number" data-k="' + s[0] + '" step="' + s[4] + '" value="' + fmt(v, s) + '" style="width:62px">' + '<span style="opacity:.6;font-size:11px">' + s[5] + "</span></div>";
        });
        if (g[0] === "Body and motion") {
          if (T && !T.rigged) h += '<label style="display:block;font-size:12px;margin:3px 0"><input type="checkbox" data-k="bendbody"' + (val(o, "blend") > 0 ? " checked" : "") + "> Bend with the body (its base moves with the skin around it)</label>";
          h += '<div style="font-size:11px;opacity:.65">Weight: heavy horns make the head sway and lag, a heavy tail pulls the hips back. 0 = no effect. Blend 0 = a hard join.' +
            (I && I.joint ? " Join: " + I.joint.bones.map(function (x) { return esc(boneShort(rig, rig.skeleton.bones[x[0]].name)) + " " + Math.round(x[1] * 100) + "%"; }).join(", ") : "") + "</div>";
        }
      });
      if (T && T.rigged) {
        var bsel = SD.boneSel || 0, pz = (o.pose && o.pose[bsel]) || [0, 0, 0];
        h += '<details class="mp-bones"' + (SD.bonesOpen ? " open" : "") + '><summary style="cursor:pointer;font-weight:700">🦴 Its bones (' + T.bones.length + ")</summary>" +
          '<select class="bone-all" data-k="bonesel">' + T.bones.map(function (bn, i) { return '<option value="' + i + '"' + (i === bsel ? " selected" : "") + ">" + esc(ownBoneName(bn)) + "</option>"; }).join("") + "</select>" +
          ["Bend", "Twist", "Side"].map(function (lb, ax) { return '<div class="sl-row"><span style="min-width:50px">' + lb + '</span><input type="range" data-k="bpose' + ax + '" min="-120" max="120" step="1" value="' + pz[ax] + '"><b style="min-width:40px;text-align:right">' + pz[ax] + "°</b></div>"; }).join("") +
          '<div style="font-size:11px;opacity:.65">Pose its bones (also in 2️⃣ Rest Pose and 🎞 Keyframe Studio, where they can be keyed).</div></details>';
      }
      if (T && T.keys.length) {
        var q = keyFind.toLowerCase();
        h += '<details class="mp-skeys"' + (SD.keysOpen ? " open" : "") + '><summary style="cursor:pointer;font-weight:700">🔑 Its shape keys (' + T.keys.length + ")</summary>" +
          '<input type="search" data-k="keyfind" placeholder="Find a shape key…" value="' + esc(keyFind) + '" style="width:100%;box-sizing:border-box">';
        if (SD.keysOpen) T.keys.forEach(function (k, ki) {
          if (q && k.toLowerCase().indexOf(q) < 0) return;
          var v = (o.keys && o.keys[k]) || 0;
          h += '<div class="sl-row"><span style="min-width:100px;overflow:hidden;text-overflow:ellipsis" title="' + esc(k) + '">' + esc(k) + '</span><input type="range" data-k="key" data-i="' + ki + '" min="0" max="1" step="0.01" value="' + v + '"><b style="min-width:36px;text-align:right">' + Math.round(v * 100) + "%</b></div>";
        });
        h += "</details>";
      }
      if (T && T.anims.length) h += '<div class="tool-row" style="align-items:center;font-size:12px">▶ Its own animation <select data-k="anim"><option value="">— none —</option>' +
        T.anims.map(function (a) { return '<option value="' + esc(a.name) + '"' + (a.name === o.anim ? " selected" : "") + ">" + esc(a.name) + "</option>"; }).join("") + "</select></div>";
      h += "</div>";
    }
    box.innerHTML = h; box.scrollTop = sc;
  }
  function boneShort(rig, n) { var b = rig && findBone(rig, n); return b ? boneLabel(rig, b, rig.bones.indexOf(b)) : String(n || "").replace(/^nat_/, ""); }
  // the numbers beside the sliders, without drawing the panel again
  function liveFields() {
    var box = host(), o = sdObj(); if (!box || !o) return;
    box.querySelectorAll(".mp-sl input[data-k]").forEach(function (inp) {
      if (inp === document.activeElement) return;
      var s = SLK[inp.dataset.k]; if (!s) return;
      var v = getK(o, inp.dataset.k); inp.value = inp.type === "number" ? fmt(v, s) : v;
    });
  }
  function wire(box) {
    ["pointerdown", "touchstart", "keydown", "keyup", "wheel"].forEach(function (ev) { box.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b || !SD) return;
      var a = b.dataset.a, x = b.dataset.o ? byId(SD.cfg, b.dataset.o) : null;
      if (a === "add") { pick(); return; }
      if (a === "weight") { SD.cfg.weight = SD.cfg.weight === false; render(); return; }
      if (a === "crowd") { SD.cfg.crowd = SD.cfg.crowd === false; render(); return; }
      if (a === "grp") { openG[b.dataset.g] = !openG[b.dataset.g]; render(); return; }
      if (a === "place") { SD.placing = !SD.placing; render(); if (SD.placing) toast("📍 Now tap the body where it goes", 2000); return; }
      if (a === "reset") { var o0 = sdObj(); if (!o0) return; ["len", "wid", "dep", "curve", "cdir", "twist", "taper", "tilt", "spin"].forEach(function (k) { o0[k] = DEF[k]; }); changed(true); render(); return; }
      if (!x) return;
      if (a === "sel") { SD.sel = x.id; SD.placing = false; SD.boneSel = 0; SD.msg = ""; render(); return; }
      if (a === "vis") { x.vis = !val(x, "vis"); changed(true); render(); return; }
      if (a === "ren") { var nn = prompt("A name for this object:", objName(x)); if (nn === null) return; x.name = String(nn).trim().slice(0, 40) || objName(x); render(); return; }
      if (a === "dup" || a === "mir") { var cp = copyObj(x, a === "mir"); SD.cfg.objs.splice(SD.cfg.objs.indexOf(x) + 1, 0, cp); SD.sel = cp.id; changed(true); render(); return; }
      if (a === "info") { infoFor(x); return; }
      if (a === "del") {
        if (!confirm("Remove “" + objName(x) + "” from this model?")) return;
        SD.cfg.objs.splice(SD.cfg.objs.indexOf(x), 1);
        if (SD.sel === x.id) SD.sel = SD.cfg.objs.length ? SD.cfg.objs[0].id : null;
        changed(true); render(); return;
      }
    });
    var onIn = function (e) {
      var t = e.target, k = t.dataset && t.dataset.k, o = sdObj(); if (!k || !SD || !o) return;
      if (k === "bone") { if (e.type !== "change") return; o.bone = t.value; autoPlace(o); SD.msg = ""; changed(true); render(); return; }
      if (k === "bonesel") { SD.boneSel = +t.value; render(); return; }
      if (k === "anim") { o.anim = t.value; changed(true); return; }
      if (k === "keyfind") { keyFind = t.value; if (e.type === "change" || e.type === "input") { clearTimeout(onIn.kt); onIn.kt = setTimeout(function () { render(); var f = host().querySelector('[data-k="keyfind"]'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }, 250); } return; }
      if (k === "key") { var T = tplDone[o.file], kn = T && T.keys[+t.dataset.i]; if (!kn) return; o.keys = Object.assign({}, o.keys || {}); if (+t.value > 0.001) o.keys[kn] = +t.value; else delete o.keys[kn]; var lb = t.parentNode.querySelector("b"); if (lb) lb.textContent = Math.round(t.value * 100) + "%"; return; }
      if (/^bpose\d$/.test(k)) { studioSetPose("o:" + o.id + ":" + (SD.boneSel || 0), ["rx", "ry", "rz"][+k[5]], +t.value); var lb2 = t.parentNode.querySelector("b"); if (lb2) lb2.textContent = t.value + "°"; return; }
      if (k === "bendbody") { o.blend = t.checked ? Math.max(0.06, val(o, "blend")) : 0; changed(true); render(); return; }
      if (!SLK[k]) return;
      var v = +t.value; if (!isFinite(v)) return;
      setK(o, k, v);
      var I = sdInst(o.id);
      if (I && /^(pos\d|rot\d|tilt|spin|s)$/.test(k) && (!I.skin.length && !I.joint)) { I.o = o; placeC(I); }
      changed();
      if (k === "kg" || k === "blend") { if (e.type === "change") render(); }
      box.querySelectorAll('input[data-k="' + k + '"]').forEach(function (inp) { if (inp !== t) inp.value = inp.type === "number" ? fmt(v, SLK[k]) : v; });
    };
    box.addEventListener("input", onIn); box.addEventListener("change", onIn);
    box.addEventListener("toggle", function (e) {
      var d = e.target; if (!SD) return;
      if (d.classList.contains("mp-skeys")) { var was = SD.keysOpen; SD.keysOpen = d.open; if (d.open && !was) render(); }
      if (d.classList.contains("mp-bones")) SD.bonesOpen = d.open;
    }, true);
  }
  function copyObj(x, mirror) {
    var cp = JSON.parse(JSON.stringify(x)), id = newObj("", "").id;
    cp.id = id;
    cp.name = objName(x) + (mirror ? " (other side)" : " (copy)");
    if (mirror) {
      var p = val(x, "pos"), r = val(x, "rot"), rig = SD && SD.W && SD.W.rig;
      cp.pos = [-p[0], p[1], p[2]]; cp.rot = [r[0], -r[1], -r[2]]; cp.spin = -val(x, "spin"); cp.mirror = !x.mirror;
      if (rig) cp.bone = mirrorBone(rig, x.bone);
    } else { cp.pos = val(x, "pos").slice(); cp.pos[0] = r3(cp.pos[0] + 0.03); }
    return cp;
  }
  function infoFor(x) {
    if (!LVS.ModelInfo || !SD) return;
    LVS.ModelInfo.open({ id: SD.modelId + "/obj:" + x.id, name: objName(x), what: "Object added to a model", origin: "file",
      file: function () { return getFile(x.file).then(function (r) { return r ? { name: r.name, bytes: r.bytes ? r.bytes.byteLength : 0 } : null; }); },
      load: function () { return loadTpl(x.file).then(function (T) { return T.scene; }); } });
  }
  function pick() {
    if (!SD || SD.refused) { toast(NO_KIDS, 2600); return; }
    if (!fileInp) {
      // no type filter: phones often grey out .glb in their picker; the name is checked once chosen
      fileInp = document.createElement("input"); fileInp.type = "file"; fileInp.id = "mp-file"; fileInp.style.display = "none";
      document.body.appendChild(fileInp);
      fileInp.onchange = function () { var f = fileInp.files && fileInp.files[0]; fileInp.value = ""; if (f) addFile(f); };
    }
    fileInp.click();
  }

  /* 🪞 Look Studio (js/09c-look.js) reshapes a body: the look comes first, then the
     objects. "clear" takes them off (and puts the body's skin weights back) before
     it changes the body; "sync" puts them on again, worked out on the new shape. */
  function relook(rig, phase) {
    var W = wearerOf(rig); if (!W) return;
    if (phase === "clear") { clear(W); return; }
    W.sig = ""; try { sync(W); } catch (e) { warn("sync", e); }
  }
  function init(state) { st = state; }
  return {
    relook: relook,
    init: init, update: update, load: load, steer: steer, ramp: ramp, keyGroups: keyGroups, keyPanel: keyPanel,
    refused: refused, isChild: kidR, childModel: childModel, NO_KIDS: NO_KIDS,
    cfg: function (id) { return stored(id); }, setCfg: writeCfg, getFile: getFile,
    studio: { begin: studioBegin, rig: studioRig, tick: studioTick, render: render, commit: studioCommit, discard: studioDiscard, addFile: addFile,
      tap: studioTap, press: studioPress, drag: studioDrag, bones: studioBones, pose: studioPose, setPose: studioSetPose, resetPose: studioResetPose,
      keyPanel: studioKeyPanel, changed: changed, state: function () { return SD; }, sel: sdObj, inst: sdInst },
    _wearers: function () { return wearers; }, _wearerOf: wearerOf, _track: track, _scan: scan, _tpl: function (id) { return tplDone[id]; }, _loadTpl: loadTpl, _sync: sync
  };
})();
