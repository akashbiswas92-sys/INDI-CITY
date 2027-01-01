LVS.Character = (function () {
  /* Frees what a model holds on the graphics card: its geometries, materials, textures and
     skeletons' bone textures. Anything the main scene still draws (a texture or material shared
     with another body, a cloth geometry shared with a roaming copy) is kept, so it need not be
     sent to the card again. */
  function texturesOf(m, into) {
    for (var k in m) { var v = m[k]; if (v && v.isTexture) into.add(v); }
    if (m.uniforms) for (var u in m.uniforms) { var w = m.uniforms[u] && m.uniforms[u].value; if (w && w.isTexture) into.add(w); }
  }
  function inUse(skip) {
    var S = LVS.State && LVS.State.state, sc = S && S.scene, used = { g: new Set(), m: new Set(), t: new Set() };
    if (!sc) return used;
    (function walk(o) {
      if (o === skip) return;
      if (o.geometry) used.g.add(o.geometry);
      if (o.material) [].concat(o.material).forEach(function (m) { if (m) { used.m.add(m); texturesOf(m, used.t); } });
      for (var i = 0; i < o.children.length; i++) walk(o.children[i]);
    })(sc);
    return used;
  }
  function disposeObject(obj) {
    if (!obj) return;
    var geos = new Set(), mats = new Set(), texs = new Set(), sks = new Set();
    obj.traverse(function (o) {
      if (o.geometry) geos.add(o.geometry);
      if (o.skeleton) sks.add(o.skeleton);
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          if (!m) return;
          mats.add(m); texturesOf(m, texs);
          if (m.userData && m.userData.origMat) [].concat(m.userData.origMat).forEach(function (q) { if (q && q.isMaterial) { mats.add(q); texturesOf(q, texs); } });
        });
      }
      if (o.userData && o.userData.origMat) [].concat(o.userData.origMat).forEach(function (q) { if (q && q.isMaterial) { mats.add(q); texturesOf(q, texs); } });
    });
    var used = inUse(obj);
    texs.forEach(function (t) { if (!used.t.has(t)) try { t.dispose(); } catch (e) {} });
    mats.forEach(function (m) { if (!used.m.has(m)) try { m.dispose(); } catch (e) {} });
    geos.forEach(function (g) { if (!used.g.has(g)) try { g.dispose(); } catch (e) {} });
    sks.forEach(function (k) { try { if (k.boneTexture) k.dispose(); } catch (e) {} });
  }

  function downscaleTexture(tex, maxDim, isColorMap) {
    if (!tex || !tex.image) return;
    var img = tex.image;
    var w = img.width || img.naturalWidth || 0;
    var h = img.height || img.naturalHeight || 0;
    if (w && h && (w > maxDim || h > maxDim)) {
      var sc = maxDim / Math.max(w, h);
      var nw = Math.max(16, Math.round(w * sc)), nh = Math.max(16, Math.round(h * sc));
      var c = document.createElement("canvas");
      c.width = nw; c.height = nh;
      c.getContext("2d").drawImage(img, 0, 0, nw, nh);
      tex.image = c;
    }
    if (isColorMap) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
  }

  function createDefaultHero() {
    // Realism pass: rounded anatomy (cylinders + sphere joints), hair, hands,
    // sneakers, skin/fabric roughness tuned for the sunset env-map, shadows on.
    var root = new THREE.Group();
    var skin = new THREE.MeshStandardMaterial({ color: 0xd99a71, roughness: 0.55, metalness: 0.02 });
    var shirt = new THREE.MeshStandardMaterial({ color: 0x18b6d8, roughness: 0.6, metalness: 0.05 });
    var pants = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.75, metalness: 0.02 });
    var hair = new THREE.MeshStandardMaterial({ color: 0x1b1426, roughness: 0.85, metalness: 0.0 });
    var shoe = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.5, metalness: 0.05 });

    function part(geo, mat, y) {
      var m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.castShadow = true;
      return m;
    }

    var hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
    // pelvis
    hips.add(part(new THREE.CylinderGeometry(0.15, 0.13, 0.16, 10), pants, 0.02));
    // torso with chest taper + shoulders
    var torso = part(new THREE.CylinderGeometry(0.17, 0.14, 0.46, 10), shirt, 0.32);
    hips.add(torso);
    var shoulders = part(new THREE.SphereGeometry(0.16, 10, 8), shirt, 0.55);
    shoulders.scale.set(1.35, 0.6, 0.85);
    hips.add(shoulders);

    // head: neck + skull + jaw + hair cap
    var head = new THREE.Group(); head.position.y = 0.62; hips.add(head);
    head.add(part(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 8), skin, 0.02));
    var skull = part(new THREE.SphereGeometry(0.115, 12, 10), skin, 0.15);
    skull.scale.set(0.92, 1.05, 0.98);
    head.add(skull);
    var hairCap = part(new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), hair, 0.165);
    head.add(hairCap);

    function limb(x, y, matU, matL, lenU, lenL, rad, endMat, endLen) {
      var u = new THREE.Group(); u.position.set(x, y, 0);
      u.add(part(new THREE.SphereGeometry(rad * 1.1, 8, 6), matU, 0));
      u.add(part(new THREE.CylinderGeometry(rad, rad * 0.85, lenU, 8), matU, -lenU / 2));
      var l = new THREE.Group(); l.position.y = -lenU; u.add(l);
      l.add(part(new THREE.SphereGeometry(rad * 0.9, 8, 6), matL, 0));
      l.add(part(new THREE.CylinderGeometry(rad * 0.82, rad * 0.68, lenL, 8), matL, -lenL / 2));
      if (endMat) {
        var end = part(new THREE.SphereGeometry(rad * 0.95, 8, 6), endMat, -lenL - endLen * 0.3);
        end.scale.set(1, endLen, 1.6);
        l.add(end);
      }
      return { u: u, l: l };
    }
    var armL = limb(0.29, 0.50, shirt, skin, 0.30, 0.28, 0.058, skin, 0.7); hips.add(armL.u);
    var armR = limb(-0.29, 0.50, shirt, skin, 0.30, 0.28, 0.058, skin, 0.7); hips.add(armR.u);
    var legL = limb(0.11, 0, pants, pants, 0.45, 0.45, 0.075, shoe, 0.55); hips.add(legL.u);
    var legR = limb(-0.11, 0, pants, pants, 0.45, 0.45, 0.075, shoe, 0.55); hips.add(legR.u);

    return {
      root: root, isProcedural: true,
      parts: { hips: hips, torso: torso, head: head, uArmL: armL.u, fArmL: armL.l, uArmR: armR.u, fArmR: armR.l, thighL: legL.u, shinL: legL.l, thighR: legR.u, shinR: legR.l }
    };
  }

  function parseOBJ(text) {
    var pos = [], uvs = [], nrm = [], outP = [], outU = [], outN = [];
    var lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim(); if (!l || l[0] === "#") continue;
      var p = l.split(/\s+/);
      if (p[0] === "v") pos.push([+p[1], +p[2], +p[3]]);
      else if (p[0] === "vt") uvs.push([+p[1], +p[2]]);
      else if (p[0] === "vn") nrm.push([+p[1], +p[2], +p[3]]);
      else if (p[0] === "f" && p.length >= 4) {
        var fv = [];
        for (var k = 1; k < p.length; k++) {
          var idx = p[k].split("/");
          fv.push([parseInt(idx[0], 10) - 1, idx[1] ? parseInt(idx[1], 10) - 1 : -1, idx[2] ? parseInt(idx[2], 10) - 1 : -1]);
        }
        for (var t = 1; t < fv.length - 1; t++) {
          [fv[0], fv[t], fv[t + 1]].forEach(function (v) {
            var vp = pos[v[0]] || [0, 0, 0]; outP.push(vp[0], vp[1], vp[2]);
            var vu = v[1] >= 0 && uvs[v[1]] ? uvs[v[1]] : [0, 0]; outU.push(vu[0], vu[1]);
            var vn = v[2] >= 0 && nrm[v[2]] ? nrm[v[2]] : [0, 1, 0]; outN.push(vn[0], vn[1], vn[2]);
          });
        }
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(outU, 2));
    if (nrm.length) geo.setAttribute("normal", new THREE.Float32BufferAttribute(outN, 3));
    else geo.computeVertexNormals();
    var mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe6c8b8, roughness: 0.65, metalness: 0.05 }));
    var grp = new THREE.Group(); grp.add(mesh); return grp;
  }

  function sanitizeMaterial(m) {
    var c = (m && typeof m.clone === "function")
      ? m.clone()
      : new THREE.MeshStandardMaterial({ color: 0xd4cce2, roughness: 0.72, metalness: 0.05 });
    if (c.map) {
      downscaleTexture(c.map, 1024, true);
      if (c.color && (c.color.r + c.color.g + c.color.b) < 0.15) c.color.setHex(0xffffff);
    }
    if (c.emissiveMap) downscaleTexture(c.emissiveMap, 1024, true);
    ["normalMap", "roughnessMap", "bumpMap"].forEach(function (k) {
      if (c[k]) downscaleTexture(c[k], 512, false);
    });
    if ("metalness" in c) c.metalness = Math.min(c.metalness || 0, 0.15);
    if ("metalnessMap" in c) c.metalnessMap = null;
    if ("roughness" in c) c.roughness = Math.max(c.roughness !== undefined ? c.roughness : 0.70, 0.55);
    c.side = THREE.DoubleSide;
    c.skinning = false;
    c.vertexColors = false;
    c.needsUpdate = true;
    return c;
  }

  /* Vertices split at a UV seam get separate normals from
     computeVertexNormals, which shows as a hard line across the skin.
     Average the normals of vertices sharing a position. */
  function weldNormals(g) {
    var pos = g.attributes.position, nrm = g.attributes.normal;
    if (!pos || !nrm) return;
    var acc = {}, keys = new Array(pos.count), i, k, a;
    for (i = 0; i < pos.count; i++) {
      k = Math.round(pos.getX(i) * 1e4) + "," + Math.round(pos.getY(i) * 1e4) + "," + Math.round(pos.getZ(i) * 1e4);
      keys[i] = k;
      a = acc[k] || (acc[k] = [0, 0, 0]);
      a[0] += nrm.getX(i); a[1] += nrm.getY(i); a[2] += nrm.getZ(i);
    }
    for (i = 0; i < pos.count; i++) {
      a = acc[keys[i]];
      var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
      nrm.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
    }
    nrm.needsUpdate = true;
  }

  /* Packed ("interleaved") vertex buffers hold position, normal and uv
     side by side, and quantised ones store them as scaled integers. The rigger, weight painter and Rig Studio's pose view
     read attr.array as plain x,y,z triples, so a packed model came out
     scrambled. Unpack every attribute into its own plain array. */
  function deinterleave(g) {
    Object.keys(g.attributes).forEach(function (nm) {
      var a = g.attributes[nm];
      // quantised (normalised integer) positions/normals/uvs need the same
      var quant = a.normalized && /^(position|normal|uv)$/.test(nm);
      if (!a.isInterleavedBufferAttribute && !quant) return;
      var n = a.count, k = a.itemSize, out = new Float32Array(n * k);
      var get = ["getX", "getY", "getZ", "getW"];
      for (var i = 0; i < n; i++) for (var c = 0; c < k; c++) out[i * k + c] = a[get[c]](i);
      g.setAttribute(nm, new THREE.BufferAttribute(out, k, false));
    });
    return g;
  }

  /* Shape keys (a face's expressions, breathing ...). Kept on the meshes
     that have them, named from the file, positions only (normals follow
     the base), as plain arrays, turned and scaled with the mesh.
     Every key the model's file brings is kept, except what is truly
     redundant:
     - a key that moves nothing on one part of the body (|offset| under
       KEY_TOL, 0.01 mm, everywhere on that part) is left off that part only:
       nothing moves there anyway, and the systems that drive keys by name
       look the key up mesh by mesh (a part without it is skipped). A key that
       moves nothing anywhere goes from every part. Never the fix-up keys
       (js/08e-correctives.js tells the body by them), and never when what is
       left on a part would be eye keys only where the file's were not (the
       face, js/06g-face.js, and js/09c-look.js take such a mesh for an eye);
     - a key whose offsets equal another key's (within KEY_TOL, on every part
       of the body) keeps no copy of its own: its name is an alias of the
       other's morph index in morphTargetDictionary (writing either name sets
       the same influence; the alias is not enumerable, so the lists of keys,
       the studios' sliders and the loops that write every key see the shape
       once, under the first name in the file). Only plain body keys are
       merged: never the fix-up keys, js/08f's groin and glute keys, the face
       and expression keys (KEY_FACE, Breath: the face, js/06t-women.js and
       js/06s-sight.js drive several of them at once, adding up) or a key the
       model's own animations move.
     A key equal to the sum of a .L and a .R key stays: a name can only point
     at one morph, so it can't be made of two.
     Nothing unique is dropped, unless the device can't hold it: the
     graphics card's limits (a key is a layer of a texture array and a
     uniform of the shader: MAX_ARRAY_TEXTURE_LAYERS, MAX_VERTEX_UNIFORM_VECTORS,
     MAX_TEXTURE_SIZE), a ceiling for a crazy file (MORPH_CEIL vertex × keys
     over the body, ~190 MB of graphics memory at 16 bytes each), and on a
     small phone (navigator.deviceMemory under 4 GB) SMALL_BUDGET vertex ×
     keys on one mesh. Then the most useful stay first (the fix-up keys,
     then the face's and the expressions', then the rest in the file's
     order). A key left out of one part of a body is left out of all its
     parts (every mesh on its skeleton: a glTF mesh's primitives and the
     other meshes), so a slider never moves one patch of skin and not the
     rest; the studios show those keys greyed, "not loaded". */
  var SMALL_BUDGET = 3e6;           // vertices × keys on one mesh, on a small phone (~36 MB)
  var MORPH_CEIL = 12e6;            // vertices × keys over a whole body, anywhere (~190 MB)
  var KEY_TOL = 1e-5;               // metres (on the body as the game sizes it, 1.75 m tall)
  var KEY_FIX = /^(Fix_|Leg_Spread|Arm_Raise|Arm_Up|Glute_Flex|Anus_Squat|Labia_Part)/;
  var KEY_FACE = /blink|wink|jaw|mouth|smile|frown|brow|eye|lid|lip|cheek|tongue|nose|sneer|pucker|kiss|pout|squint|viseme|^v_|^fcl_|^exp_|happy|sad|angry|anger|surprise|fear|disgust|contempt|smirk|think|tease|joy|sorrow|fun|emotion|express|cry|scare|shock|worr|confus|pain|grin|laugh|shy|blush|breath|^[aeiou]$/i;
  var KEY_KEEPNAME = /^Glute_/;     // (js/08f-morphnormals.js works out the normals of these keys' points)
  var EYE_KEY = /eye/i;
  function smallBudget() {
    if (LVS.morphBudget) return LVS.morphBudget;      // (a test can make it smaller: vertices × keys on one mesh)
    var dm = typeof navigator !== "undefined" && navigator.deviceMemory;
    return dm && dm < 4 ? SMALL_BUDGET : 0;            // a small phone keeps less (0: no budget)
  }
  /* what the graphics card can take: keys on one mesh, and points (a mesh's offsets are one row of
     a texture array, folded at MAX_TEXTURE_SIZE) */
  var GPU_RESERVE = 96;              // the vertex shader's other uniforms (matrices, maps, shadows ...), in vec4s
  function gpuLimits() {
    if (LVS.morphGpu) return LVS.morphGpu;            // (a test sets its own)
    var out = { keys: 256 - GPU_RESERVE, verts: 2048 * 2048, layers: 256, uniforms: 256 };   // (WebGL 2's least, until the renderer says)
    try {
      var r = LVS.State && LVS.State.state && LVS.State.state.renderer, gl = r && r.getContext && r.getContext(), cap = r && r.capabilities;
      if (gl) {
        out.layers = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) || 256;
        out.uniforms = (cap && cap.maxVertexUniforms) || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) || 256;
        var tex = (cap && cap.maxTextureSize) || gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
        out.keys = Math.max(8, Math.min(out.layers, out.uniforms - GPU_RESERVE)); out.verts = tex * tex;
      }
    } catch (e) { /* the defaults */ }
    return out;
  }
  function keyNames(child) {
    var dict = child.morphTargetDictionary || {}, nameOf = [];
    Object.keys(dict).forEach(function (k) { nameOf[dict[k]] = k; });
    return nameOf;
  }
  function keyName(a, ti, nameOf) { return a.name || nameOf[ti] || ("key" + ti); }
  function keyRank(nm) { return KEY_FIX.test(nm) ? 0 : KEY_FACE.test(nm) ? 1 : 2; }
  function eyeOnly(names) { return names.length > 0 && names.every(function (n) { return EYE_KEY.test(n); }); }
  /* a body's parts: every mesh skinned to one skeleton (the body skin, the
     genital and groin patches, the face, teeth …: their key lists differ, a
     small patch keeps all its keys within the budget, so they must share one
     plan), else the meshes of one glTF mesh (one group, the same keys) */
  function keyFamily(child) {
    var b0 = child.isSkinnedMesh && child.skeleton && child.skeleton.bones[0];
    if (b0) return "sk:" + b0.uuid;
    var par = child.parent, ks = Object.keys(child.morphTargetDictionary || {}).sort().join("|");
    return (par && par.isGroup && !par.isScene ? par.uuid : child.uuid) + "#" + ks;
  }
  // 🔑 the keys a model's file has that were left out to save memory (names, in the file's order), for the studios' sliders
  function leftOutKeys(root) {
    var seen = {}, out = [];
    if (root) root.traverse(function (o) {
      var L = o.geometry && o.geometry.userData && o.geometry.userData.lvsKeysLeftOut;
      if (L) L.forEach(function (n) { if (!seen[n]) { seen[n] = 1; out.push(n); } });
    });
    return out;
  }
  // 🔑 the merged copies of a model's keys: {copy's name: the key it moves}
  function keyAliases(root) {
    var out = {};
    if (root) root.traverse(function (o) {
      var A = o.geometry && o.geometry.userData && o.geometry.userData.lvsKeyAlias;
      if (A) Object.keys(A).forEach(function (n) { out[n] = A[n]; });
    });
    return out;
  }
  /* A merged copy's name in a mesh's key dictionary, pointing at the key it
     equals (not enumerable). three.js builds the dictionary again from the
     morphs' names (a new mesh on the geometry, updateMorphTargets) and copies
     only its enumerable names (clone), so both put the aliases back. */
  function addAliases(m) {
    var g = m.geometry, A = g && g.userData && g.userData.lvsKeyAlias, d = m.morphTargetDictionary;
    if (!A || !d) return;
    for (var n in A) {
      var ti = d[A[n]];
      if (ti !== undefined && !Object.prototype.hasOwnProperty.call(d, n)) Object.defineProperty(d, n, { value: ti, enumerable: false, writable: true, configurable: true });
    }
  }
  function installAliases() {
    var P = THREE.Mesh && THREE.Mesh.prototype;
    if (!P || P._lvsAliases) return;
    var up = P.updateMorphTargets, cp = P.copy;
    P.updateMorphTargets = function () { var r = up.apply(this, arguments); addAliases(this); return r; };
    P.copy = function () { var r = cp.apply(this, arguments); addAliases(this); return r; };
    P._lvsAliases = true;
  }
  // the keys the model's own animations move (names), never merged
  function animatedKeys(scene, clips) {
    var out = {};
    (clips || []).forEach(function (c) {
      (c.tracks || []).forEach(function (tr) {
        var mt = /^(.*)\.morphTargetInfluences(?:\[(.+)\])?$/.exec(tr.name || "");
        if (!mt) return;
        var sc = (c.userData && c.userData.lvsClipScene) || scene;
        var o = sc.getObjectByName(mt[1]) || sc.getObjectByProperty("uuid", mt[1]), vals = tr.values, nt = tr.times ? tr.times.length : 0;
        if (!nt || !vals) return;
        if (mt[2] !== undefined) { out[mt[2]] = 1; return; }
        var nameOf = o ? keyNames(o) : [], n = Math.round(vals.length / nt);
        for (var i = 0; i < n; i++) for (var t = 0; t < nt; t++) if (Math.abs(vals[t * n + i]) > 1e-3 * (vals instanceof Float32Array || vals instanceof Float64Array ? 1 : 1000)) { out[nameOf[i] || ("key" + i)] = 1; break; }
      });
    });
    return out;
  }
  // a key's offsets on a part as plain x,y,z (the file's, maybe packed), minus the base for absolute keys
  function offsetsOf(a, base) {
    var plain = !a.isInterleavedBufferAttribute && !a.normalized && a.itemSize === 3 && !base, n = a.count;
    if (plain) return a.array;
    var out = new Float32Array(n * 3), get = ["getX", "getY", "getZ"];
    for (var i = 0; i < n; i++) for (var c = 0; c < 3; c++) out[i * 3 + c] = a[get[c]](i) - (base ? base[get[c]](i) : 0);
    return out;
  }
  /* Before the meshes are baked: for each body (family), which keys go and
     why. {fam: {family: {drop: {name}, alias: {copy: key}}}, part: {mesh uuid:
     {zero: {name}}}, info}; and a word to the player. */
  function planMorphs(scene, clips) {
    var box = new THREE.Box3(), bb = new THREE.Box3(), fams = {}, famList = [];
    scene.traverse(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
      var mp = o.geometry.morphAttributes && o.geometry.morphAttributes.position;
      if (!mp || !mp.length) return;
      var f = keyFamily(o), F = fams[f];
      if (!F) { F = fams[f] = { parts: [], names: [], idx: {} }; famList.push(F); }
      F.parts.push(o);
    });
    var height = box.isEmpty() ? 1 : Math.max(1e-4, box.max.y - box.min.y), scale = 1.75 / height;
    var anim = animatedKeys(scene, clips), gpu = gpuLimits(), small = smallBudget();
    var plan = { fam: {}, part: {}, info: { file: 0, kept: 0, empty: [], merged: [], patches: 0, left: [], why: "", gpuBytes: 0, gpuBytesFile: 0 } }, I = plan.info;
    famList.forEach(function (F) {
      // each part: its keys' offsets, how far they move, a fingerprint
      var parts = F.parts.map(function (o) {
        var g = o.geometry, mp = g.morphAttributes.position, nameOf = keyNames(o), n = g.attributes.position.count;
        var base = g.morphTargetsRelative === false ? g.attributes.position : null;
        var tol = KEY_TOL / (scale * (o.matrixWorld.getMaxScaleOnAxis() || 1));
        var P = { o: o, n: n, tol: tol, keys: {}, order: [] };
        mp.forEach(function (a, ti) {
          var nm = keyName(a, ti, nameOf);
          if (P.keys[nm]) return;                     // (one name twice in a file: the first)
          var arr = offsetsOf(a, base), mx = 0, sx = 0, sy = 0, sz = 0, sa = 0;
          for (var i = 0; i < arr.length; i += 3) {
            var x = arr[i], y = arr[i + 1], z = arr[i + 2], ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, az = z < 0 ? -z : z;
            if (ax > mx) mx = ax; if (ay > mx) mx = ay; if (az > mx) mx = az;
            sx += x; sy += y; sz += z; sa += ax + ay + az;
          }
          P.keys[nm] = { ti: ti, arr: arr, max: mx, fp: [sx, sy, sz, sa] };
          P.order.push(nm);
          if (F.idx[nm] === undefined) { F.idx[nm] = F.names.length; F.names.push(nm); }
        });
        return P;
      });
      I.file += F.names.length;
      parts.forEach(function (P) { I.gpuBytesFile += P.n * P.order.length * 16; });
      // 1. what moves nothing on a part (never a fix-up key; never leaving eye keys only where the file had more)
      parts.forEach(function (P) {
        var z = {};
        P.order.forEach(function (nm) { if (!KEY_FIX.test(nm) && P.keys[nm].max <= P.tol) z[nm] = true; });
        var rest = P.order.filter(function (nm) { return !z[nm]; });
        if (eyeOnly(rest) !== eyeOnly(P.order) || (!rest.length && eyeOnly(P.order))) z = {};
        P.zero = z;
      });
      var empty = F.names.filter(function (nm) { return parts.every(function (P) { return !P.keys[nm] || P.zero[nm]; }); });
      var isEmpty = {}; empty.forEach(function (nm) { isEmpty[nm] = true; });
      // 2. copies: the same offsets as an earlier key on every part (a part without one of them: it must not move there)
      var alias = {}, reps = [];
      var mergeable = function (nm) { return !KEY_FIX.test(nm) && !KEY_FACE.test(nm) && !KEY_KEEPNAME.test(nm) && !anim[nm] && !isEmpty[nm]; };
      var same = function (A, B) {
        for (var pi = 0; pi < parts.length; pi++) {
          var P = parts[pi], a = P.keys[A], b = P.keys[B], tol = P.tol, lim = P.n * tol * 3;
          if (!a && !b) continue;
          if (!a || !b) { if ((a || b).max > tol) return false; continue; }
          for (var c = 0; c < 4; c++) if (Math.abs(a.fp[c] - b.fp[c]) > lim) return false;
        }
        for (pi = 0; pi < parts.length; pi++) {
          var Q = parts[pi], qa = Q.keys[A], qb = Q.keys[B];
          if (!qa || !qb) continue;
          var x = qa.arr, y = qb.arr, t2 = Q.tol;
          for (var i = 0; i < x.length; i++) { var dd = x[i] - y[i]; if (dd > t2 || dd < -t2) return false; }
        }
        return true;
      };
      F.names.forEach(function (nm) {
        if (!mergeable(nm)) return;
        for (var r = 0; r < reps.length; r++) if (same(reps[r], nm)) { alias[nm] = reps[r]; I.merged.push(nm + " = " + reps[r]); return; }
        reps.push(nm);
      });
      // 3. what each part keeps, and while the device can't hold it, the least useful key goes from every part
      var drop = {}, why = "";
      var keptOn = function (P) { return P.order.filter(function (nm) { return !P.zero[nm] && !alias[nm] && !drop[nm]; }); };
      var prio = F.names.filter(function (nm) { return !alias[nm]; }).sort(function (x, y) { return keyRank(x) - keyRank(y) || F.idx[x] - F.idx[y]; });
      for (var guard = 0; guard <= F.names.length; guard++) {
        var over = null, total = 0, any = {};
        parts.forEach(function (P) {
          var k = keptOn(P), set = {};
          k.forEach(function (nm) { set[nm] = any[nm] = true; });
          total += P.n * k.length;
          if (!over && k.length) {
            if (k.length > gpu.keys || P.n > gpu.verts) over = { set: set, why: "the graphics card's limits" };
            else if (small && P.n * k.length > small) over = { set: set, why: "a small phone's memory" };
          }
        });
        if (!over && total > (LVS.morphCeil || MORPH_CEIL)) over = { set: any, why: "the graphics memory one body may take" };
        if (!over) break;
        var victim = null;
        for (var q = prio.length - 1; q >= 0 && !victim; q--) if (over.set[prio[q]]) victim = prio[q];
        if (!victim) break;
        drop[victim] = true; why = why || over.why;
      }
      Object.keys(alias).forEach(function (nm) { if (drop[alias[nm]]) drop[nm] = true; });   // (a copy of a key left out: out too)
      var fk = keyFamily(F.parts[0]);
      plan.fam[fk] = { drop: drop, alias: alias };
      parts.forEach(function (P) {
        plan.part[P.o.uuid] = { zero: P.zero };
        I.patches += Object.keys(P.zero).filter(function (nm) { return !isEmpty[nm]; }).length;
        var k = keptOn(P); I.gpuBytes += P.n * k.length * 16;
      });
      I.kept += F.names.filter(function (nm) { return !drop[nm] && !alias[nm] && !isEmpty[nm]; }).length;
      I.empty = I.empty.concat(empty);
      I.left = I.left.concat(F.names.filter(function (nm) { return drop[nm]; }));
      if (why) I.why = why;
    });
    sayMorphs(I);
    return plan;
  }
  function sayMorphs(I) {
    if (!I.file || !window.console) return;
    var mb = function (b) { return (b / 1048576).toFixed(1) + " MB"; };
    var red = I.empty.length + I.merged.length;
    console.info("Shape keys: " + I.file + " in the file, " + I.kept + " kept (graphics memory " + mb(I.gpuBytes) + "; all of them on every part: " + mb(I.gpuBytesFile) + ")" +
      (I.empty.length ? "; moving nothing, removed: " + I.empty.join(", ") : "") +
      (I.merged.length ? "; copies merged: " + I.merged.join(", ") : "") +
      (I.patches ? "; " + I.patches + " left off parts they don't move" : ""));
    if (I.left.length) {
      console.warn("Shape keys left out (" + I.why + ", " + I.left.length + "):", I.left.join(", "));
      if (window.showToast) window.showToast("🔑 " + I.left.length + " of this model's " + I.file + " shape keys were left out (" + I.why + "; the fix-up and face keys are kept first)", 4500);
    } else if (red && window.showToast) {
      window.showToast("🔑 All of this model's own shape keys are kept: " + red + " redundant " + (red === 1 ? "copy" : "copies") + " (empty or duplicate) merged, nothing unique lost", 4000);
    }
  }
  function keepMorphs(g, child, plan) {
    var mp = g.morphAttributes && g.morphAttributes.position;
    g.morphAttributes = {};
    g.userData = Object.assign({}, g.userData);      // (a clone shares its source's userData)
    delete g.userData.lvsKeysLeftOut; delete g.userData.lvsKeyAlias;
    if (!mp || !mp.length) return;
    var get = ["getX", "getY", "getZ"], nameOf = keyNames(child);
    var F = (plan && plan.fam[keyFamily(child)]) || { drop: {}, alias: {} }, zero = (plan && plan.part[child.uuid] && plan.part[child.uuid].zero) || {};
    var seen = {}, keep = [], left = [];
    mp.forEach(function (a, ti) {
      var nm = keyName(a, ti, nameOf);
      if (seen[nm]) return; seen[nm] = 1;
      if (F.drop[nm]) left.push(nm);
      else if (!F.alias[nm] && !zero[nm]) keep.push(ti);
    });
    if (left.length) g.userData.lvsKeysLeftOut = left;
    var A = {}, kn = {};
    keep.forEach(function (ti) { kn[keyName(mp[ti], ti, nameOf)] = 1; });
    Object.keys(F.alias).forEach(function (nm) { if (kn[F.alias[nm]] && seen[nm]) A[nm] = F.alias[nm]; });
    if (Object.keys(A).length) g.userData.lvsKeyAlias = A;
    if (!keep.length) return;
    // 👗 a key the file has on at rest (its clothes are made for it: "Outfit_Fit" at 1 pulls the skin in under
    // them): kept as the mesh's rest value, so it stays on when no clip sets it (js/07-autorigger.js, js/06t-women.js).
    // Never a fix-up key: js/08e-correctives.js works those out from the bones.
    var fw = child.morphTargetInfluences, kr = null;
    if (fw) keep.forEach(function (ti) { var nm = keyName(mp[ti], ti, nameOf); if (fw[ti] > 0.001 && !KEY_FIX.test(nm)) (kr || (kr = {}))[nm] = Math.min(1, fw[ti]); });
    if (kr) g.userData.keyRest = kr; else delete g.userData.keyRest;
    g.morphAttributes.position = keep.map(function (ti) { var a = mp[ti];
      var n = a.count, out = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) for (var c = 0; c < 3; c++) out[i * 3 + c] = a[get[c]](i);
      var b = new THREE.BufferAttribute(out, 3);
      b.name = keyName(a, ti, nameOf);
      return b;
    });
    g.morphTargetsRelative = child.geometry.morphTargetsRelative !== false;
    var m3 = new THREE.Matrix3().setFromMatrix4(child.matrixWorld);
    morphXform(g, m3, 1);
  }
  /* turn (3x3, or null) and scale the shape keys' offsets as the mesh was */
  function morphXform(g, m3, sc) {
    var mp = g.morphAttributes && g.morphAttributes.position;
    if (!mp) return;
    var v3 = new THREE.Vector3();
    mp.forEach(function (a) {
      var arr = a.array;
      for (var i = 0; i < arr.length; i += 3) {
        v3.set(arr[i], arr[i + 1], arr[i + 2]);
        if (m3) v3.applyMatrix3(m3);
        arr[i] = v3.x * sc; arr[i + 1] = v3.y * sc; arr[i + 2] = v3.z * sc;
      }
      a.needsUpdate = true;
    });
  }

  /* The game's own bodies that come with their parts in other files (Naina, Zara, Carol, the Male:
     assets/people/women, assets/people/men) name their materials as they were made. They get the
     game's names, the same as the six N6 grown-ups (assets/people/n6) have in their files: the skin
     "Skin" (the wardrobe dresses it, the city tints it), the anatomy "SkinGenital" / "SkinAnus" and
     the groin "SkinGroin" (not drawn under a bottom, a skirt or a saree), the hair "Hair" and its
     tie "HairTie" (tinted, swung). Only these exact names, only for files loaded here. */
  var PART_MATS = { model: "Skin", face_parts: "FaceParts", genital_va: "SkinGenital", genitals: "SkinGenital", groin_skin: "SkinGroin",
    anus_int: "SkinAnus", hair: "Hair", hair_strands: "Hair", hair_strands_open: "Hair", hair_tie: "HairTie" };
  function gameMatNames(scene) {
    scene.traverse(function (o) {
      [].concat(o.material || []).forEach(function (m) { if (m && Object.prototype.hasOwnProperty.call(PART_MATS, m.name)) m.name = PART_MATS[m.name]; });
    });
  }

  /* A body and its parts in other files (hair ...), all skinned to the same
     bones by name: the parts move onto the body's skeleton, so the rig
     builder takes their weights with the body's. */
  function loadParts(bodyUrl, partUrls, tags, clipUrl) {
    return LVS.ensureGLTFLoader().then(function () {
      var get = function (u) {
        return new Promise(function (res, rej) { new THREE.GLTFLoader().load(u, res, undefined, rej); });
      };
      return Promise.all([get(bodyUrl)].concat((partUrls || []).map(get)).concat(clipUrl ? [get(clipUrl)] : []));
    }).then(function (all) {
      var clipG = clipUrl ? all.pop() : null, clips = (all[0].animations || []).slice();
      if (clipG) (clipG.animations || []).forEach(function (cl) { cl.userData = cl.userData || {}; cl.userData.lvsClipScene = clipG.scene || clipG.scenes[0]; clips.push(cl); });   // 🎞 a shared clip file
      var body = all[0], scene = body.scene || body.scenes[0], sk = null, host = null;
      all.forEach(function (f) { gameMatNames(f.scene || f.scenes[0]); });
      scene.traverse(function (o) { if (!sk && o.isSkinnedMesh && o.skeleton && o.skeleton.bones.length > 10) { sk = o.skeleton; host = o; } });
      if (sk) {
        var byName = {}; sk.bones.forEach(function (b, i) { byName[b.name] = i; });
        all.slice(1).forEach(function (part, pi) {
          var ps = part.scene || part.scenes[0], meshes = [], tag = tags && tags[pi];
          ps.traverse(function (o) { if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) meshes.push(o); });
          meshes.forEach(function (m) {
            var map = m.skeleton.bones.map(function (b) { var i = byName[b.name]; return i === undefined ? 0 : i; });
            var si = m.geometry.attributes.skinIndex, n = si.count, out = new Uint16Array(n * 4);
            for (var v = 0; v < n; v++) { out[v * 4] = map[si.getX(v)]; out[v * 4 + 1] = map[si.getY(v)]; out[v * 4 + 2] = map[si.getZ(v)]; out[v * 4 + 3] = map[si.getW(v)]; }
            m.geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(out, 4));
            // a hair style: its materials say which (the Hair Studio picks one to wear)
            if (tag) [].concat(m.material).forEach(function (q) { if (q) q.userData.hairStyle = tag; });
            var bm = m.bindMatrix.clone();
            host.parent.add(m);
            m.position.copy(host.position); m.quaternion.copy(host.quaternion); m.scale.copy(host.scale);
            m.bind(sk, bm);
          });
        });
      }
      var g = normalizeModel(scene, clips);
      g.userData.srcUrl = bodyUrl;      // ℹ the body's own file
      return g;
    });
  }

  function normalizeModel(loadedScene, clips) {
    window.showToast("Processing geometry…", 2000);
    loadedScene.updateMatrixWorld(true);
    var baked = [];
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    var v = new THREE.Vector3();

    installAliases();
    var morphPlan = planMorphs(loadedScene, clips);
    // 📱 a phone file (assets/people/n6/phone, scene extras): its normals are the ones the game works out for the full
    // file (G1), and it is placed as the full file is (lvsNorm: the far file's skeleton lands where the near one's does)
    var PU = loadedScene.userData || {}, fileN = PU.lvsNormals === "file", LN = PU.lvsNorm && isFinite(PU.lvsNorm.scale) ? PU.lvsNorm : null;
    loadedScene.traverse(function (child) {
      if (!child.isMesh || !child.geometry || !child.geometry.attributes.position) return;
      // Always clone before baking the world matrix: the previous code mutated the
      // first user of a shared geometry in place, double-transforming later users.
      // 📉 cloned without its shape keys (G13): keepMorphs copies only the kept ones, straight from the loaded arrays
      var mp0 = child.geometry.morphAttributes, g;
      child.geometry.morphAttributes = {};
      try { g = deinterleave(child.geometry.clone()); } finally { child.geometry.morphAttributes = mp0; }
      g.morphAttributes = Object.assign({}, mp0);
      g.applyMatrix4(child.matrixWorld);
      keepMorphs(g, child, morphPlan);
      ["skinIndex", "skinWeight", "tangent", "uv2", "uv1"].forEach(function (attr) {
        if (g.attributes[attr]) g.deleteAttribute(attr);
      });
      var pos = g.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
        if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
      }
      var cleanMat = Array.isArray(child.material)
        ? child.material.map(sanitizeMaterial)
        : sanitizeMaterial(child.material);
      baked.push({ geo: g, mat: cleanMat, name: child.name || "" });
    });

    if (!baked.length) throw new Error("No 3D meshes found in model.");
    var rawH = Math.max(1e-4, maxY - minY);
    var scale = 1.75 / rawH;
    var tMinY = minY + 0.45 * rawH, tMaxY = minY + 0.80 * rawH;
    var sx = 0, sz = 0, scnt = 0;
    baked.forEach(function (item) {
      var pos = item.geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var py = pos.getY(i);
        if (py >= tMinY && py <= tMaxY) { sx += pos.getX(i); sz += pos.getZ(i); scnt++; }
      }
    });
    var cx = scnt > 0 ? sx / scnt : (minX + maxX) * 0.5;
    var cz = scnt > 0 ? sz / scnt : (minZ + maxZ) * 0.5;
    // Second pass on the torso core only. Arms and hands hanging in this
    // height band (A-pose, hands in front of the thighs) are dense with
    // finger geometry and dragged the centre forwards, so every bone landed
    // in front of the body and the rigger bound the limbs to the spine.
    var core = 0.09 * rawH, sx2 = 0, sz2 = 0, n2 = 0;
    baked.forEach(function (item) {
      var pos = item.geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var py = pos.getY(i);
        if (py >= tMinY && py <= tMaxY && Math.abs(pos.getX(i) - cx) < core) { sx2 += pos.getX(i); sz2 += pos.getZ(i); n2++; }
      }
    });
    if (n2 > 50) { cx = sx2 / n2; cz = sz2 / n2; }
    if (LN) { cx = LN.cx; cz = LN.cz; minY = LN.minY; scale = LN.scale; }     // 📱 placed as the full file

    var rawGroup = new THREE.Group();
    baked.forEach(function (item) {
      var g = item.geo, pos = g.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        pos.setXYZ(
          i,
          (pos.getX(i) - cx) * scale,
          (pos.getY(i) - minY) * scale,
          (pos.getZ(i) - cz) * scale
        );
      }
      pos.needsUpdate = true;
      morphXform(g, null, scale);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      if (!(fileN && g.attributes.normal)) { g.computeVertexNormals(); weldNormals(g); }   // (📱 G1: the file's, made the same way)
      var bm = new THREE.Mesh(g, item.mat); bm.userData.meshName = item.name;   // (👁 a shape key's area names its meshes; .name stays empty: the hair studio keys on it)
      rawGroup.add(bm);
    });
    rawGroup.userData.height = 1.75;
    if (PU.lvsPhone) rawGroup.userData.lvsPhone = PU.lvsPhone;      // 📱 "near" / "far"
    // a model with its own skeleton (Mixamo, Meshy ...): keep its bones,
    // skin weights and clips to build and drive the rig
    if (LVS.NativeAnim) {
      try {
        var na = LVS.NativeAnim.capture(loadedScene, clips, { cx: cx, minY: minY, cz: cz, scale: scale });
        if (na) LVS.NativeAnim.useLibrary(na);   // 📚 a skeleton saved by name (Rig Studio → 🗺 Map bones)
        if (na && na.unread) rawGroup.userData.nativeRaw = na;   // 🗺 can be mapped by hand in the Rig Studio
        else rawGroup.userData.nativeAnim = na;
      }
      catch (e) { if (window.console) console.warn("Native clips skipped:", e.message); }
    }
    return rawGroup;
  }

  function withTimeout(promise, ms, label) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var tid = setTimeout(function () {
        if (done) return; done = true;
        reject(new Error((label || "Model load") + " timed out after " + Math.round(ms / 1000) + "s."));
      }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(tid); resolve(v); } },
        function (e) { if (!done) { done = true; clearTimeout(tid); reject(e); } });
    });
  }

  function readBufferFallback(file) {
    if (typeof file.arrayBuffer === "function") {
      return file.arrayBuffer().catch(function () {
        return new Promise(function (res, rej) {
          var fr = new FileReader();
          fr.onload = function () { res(fr.result); };
          fr.onerror = function () { rej(fr.error || new Error("FileReader failed")); };
          fr.readAsArrayBuffer(file);
        });
      });
    }
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error || new Error("FileReader failed")); };
      fr.readAsArrayBuffer(file);
    });
  }

  function loadFile(payload) {
    var file = payload.file, blobUrl = payload.blobUrl;
    var name = (file.name || "").toLowerCase();
    if (name.endsWith(".obj")) {
      window.showToast("Reading model…", 3000);
      return withTimeout(
        fetch(blobUrl).then(function (r) { if (!r.ok) throw new Error("OBJ read failed"); return r.text(); })
          .catch(function () { return file.text(); })
          .then(function (txt) { return normalizeModel(parseOBJ(txt)); }),
        20000, "OBJ load"
      );
    }
    if (name.endsWith(".fbx")) {
      window.showToast("Reading FBX model…", 4000);
      return withTimeout(
        LVS.ensureFBXLoader().then(function () { return readBufferFallback(file); }).then(function (buf) {
          var obj = new THREE.FBXLoader().parse(buf, "");
          return normalizeModel(obj, obj.animations);
        }),
        120000, "FBX load"
      );
    }
    window.showToast("Loading GLB loader…", 3000);
    return withTimeout(
      LVS.ensureGLTFLoader().then(function () {
        window.showToast("Reading model…", 4000);
        return new Promise(function (resolve, reject) {
          var loader = new THREE.GLTFLoader();
          loader.load(blobUrl, function (gltf) {
            try { resolve(normalizeModel(gltf.scene || gltf.scenes[0], gltf.animations)); }
            catch (e) { reject(e); }
          }, undefined, function (err1) {
            // Automatic fallback: ArrayBuffer -> loader.parse
            readBufferFallback(file).then(function (buf) {
              if (!buf || !buf.byteLength) { reject(err1 || new Error("Empty file")); return; }
              loader.parse(buf, "", function (gltf2) {
                buf = null;
                try { resolve(normalizeModel(gltf2.scene || gltf2.scenes[0], gltf2.animations)); }
                catch (e2) { reject(e2); }
              }, function (err2) { buf = null; reject(err2 || err1); });
            }).catch(function (err2) { reject(err2 || err1); });
          });
        });
      }),
      120000, "GLB load"
    );
  }

  // ℹ where a model came from (js/08d-modelinfo.js shows its file and size)
  function fromUrl(p, url) { return p.then(function (g) { if (g && g.userData) g.userData.srcUrl = url; return g; }); }
  function loadFromUrl(url) { return fromUrl(loadFromUrl0(url), String(url || "").trim()); }
  function loadFromUrl0(url) {
    var cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) return Promise.reject(new Error("URL must start with http:// or https://"));
    var ext = cleanUrl.split("?")[0].toLowerCase().split(".").pop();
    if (ext === "obj") {
      window.showToast("Reading model…", 3000);
      return withTimeout(
        fetch(cleanUrl).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
          .then(function (txt) { return normalizeModel(parseOBJ(txt)); }),
        90000, "URL OBJ load"
      );
    }
    if (ext === "fbx") {
      window.showToast("Reading FBX model…", 4000);
      return withTimeout(
        LVS.ensureFBXLoader().then(function () {
          return new Promise(function (resolve, reject) {
            new THREE.FBXLoader().load(cleanUrl, function (obj) {
              try { resolve(normalizeModel(obj, obj.animations)); } catch (e) { reject(e); }
            }, undefined, reject);
          });
        }),
        120000, "URL FBX load"
      );
    }
    window.showToast("Loading GLB loader…", 3000);
    return withTimeout(
      LVS.ensureGLTFLoader().then(function () {
        window.showToast("Reading model…", 4000);
        return new Promise(function (resolve, reject) {
          new THREE.GLTFLoader().load(cleanUrl, function (gltf) {
            try { resolve(normalizeModel(gltf.scene || gltf.scenes[0], gltf.animations)); }
            catch (e) { reject(e); }
          }, undefined, reject);
        });
      }),
      90000, "URL GLB load"
    );
  }

  return { createDefaultHero: createDefaultHero, loadFile: loadFile, loadFromUrl: loadFromUrl, loadParts: loadParts, morphXform: morphXform, disposeObject: disposeObject, normalizeModel: normalizeModel, leftOutKeys: leftOutKeys, keyAliases: keyAliases };
})();
  
