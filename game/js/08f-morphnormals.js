/* MODULE 8f: 💡 GROIN SEAM LIGHTING IN DEEP BENDS — the bodies with automatic
   corrective shape keys (js/08e-correctives.js: Naina v12, Zara v11, Carol v9,
   the Male v9).

   What goes wrong: in a deep hip bend (a thigh up to ~126°, a squat, sitting)
   the groin and cleft skin is reshaped by the corrective keys AND blended
   between the hip and thigh bones. three.js keeps the file's rest normals
   (the keys carry no normals) and the skinning blend squashes them, so the
   seam between the body skin and the genital / groin patch meshes shows
   shiny, white, "scrambled" bits. The seam's points match exactly across
   the parts: it is only the normals. (Normals per key made it worse: the
   body's author tried.)

   What this does, only for a body that needs it right now: for the points
   those keys move, plus the hip/thigh blend zone, it works out the posed
   points the GPU draws (keys + skinning, on the CPU), the smooth normals of
   that posed surface welded across the body's parts, and writes back the
   bind-space normal that the shader's skinning turns into exactly that one
   (the shader does normal = skinMatrix * n, so n = adjugate(skinMatrix) *
   wanted). Based on the fix tested by the body's author's session.

   When (lazy, so a body costs nothing until it bends):
   - a body is looked at when it is drawn (SkinnedMesh.prototype.onBeforeRender,
     after js/08e-correctives.js has set this frame's keys), once per frame;
   - it is set up (a few frames, at most ~2 ms of work a frame) only when one
     of its groin keys is clearly on (GATE, above 0.25: Fix_Sq_* but the gentle
     HipFlow, Fix_Cr/Kn_*, Labia_Part, Anus_Squat, Leg_Spread*) and it is near
     the camera (7 m; 14 m on a studio stage). Walking (HipFlow ~0.2,
     Leg_Spread ~0.03) and turning (Arm_Raise 0.2) never set it up. The arm
     keys (armpits) are left out: no patch seams there;
   - while on, it is worked out again only when its keys or hip bones moved
     (a numeric compare, nothing allocated), at most every `every` frames
     (2; 3 on a phone with less than 6 GB; doubled when the game runs under
     30 fps; raised so one body's updates average under capMs a frame), the
     posed points one frame, the normals the next;
   - off again (the file's normals, nothing worked out) when its keys are low
     and the hips near rest, or it is far; its arrays are let go after 10 s
     off. Nothing here holds a body: a body taken away (js/06c-cast.js,
     LVS.Character.disposeObject) is simply forgotten (WeakMap, WeakRef).

   The worked-out normals are a separate copy (an attribute of the geometry
   under a name of its own) swapped in for that one body's draw only: the
   residents in one body share their geometry, and each bends its own way.

   LVS.MorphNormals.enabled = false puts the file's normals back at once. */
LVS.MorphNormals = (function () {
  var REGION = /^(Fix_|Labia_Part|Anus_Squat|Glute_|Leg_Spread)/;   // the points whose normals are worked out
  var GATE = /^(Fix_Sq_(?!HipFlow)|Fix_Cr_|Fix_Kn_|Labia_Part|Anus_Squat|Leg_Spread)/;   // the keys that switch it on
  var ON = 0.25, OFF = 0.12, BEND_OFF = 0.6;
  var Q = 2e4;                     // weld across the parts: 0.05 mm
  // capMs: work a frame (all bodies); near: metres; holdMs: on at least this long; freeMs: arrays let go after this long off
  var api = { capMs: 2, near: 7, stageNear: 14, every: 0, holdMs: 1500, freeMs: 10000, count: { pos: 0, norm: 0, built: 0 } };
  var enabled = true, uid = 0, warned = false;

  /* ---------------- frames and the time cap ---------------- */
  var tick = 0, raf = typeof requestAnimationFrame === "function", lastT = 0, frameMs = 16.7;
  function loop(t) { tick++; if (lastT) frameMs += (Math.min(250, t - lastT) - frameMs) * 0.05; lastT = t; requestAnimationFrame(loop); }
  if (raf) requestAnimationFrame(loop);
  // one number per frame: every pass (reflections, studio views) of one frame gets the same
  function frameOf(r) { return raf ? tick : r && r.info ? r.info.render.frame : 0; }
  var bF = -1, bSpent = 0, bRan = 0;
  function budgetOk(f) { if (f !== bF) { bF = f; bSpent = 0; bRan = 0; } return bRan === 0 || bSpent < api.capMs; }
  function spend(ms) { bSpent += ms; bRan++; }
  function baseEvery() {
    if (api.every) return api.every;
    var dm = typeof navigator !== "undefined" && navigator.deviceMemory, e = dm && dm < 6 ? 3 : 2;
    return raf && frameMs > 33 ? e * 2 : e;
  }
  function now() { return performance.now(); }

  /* ---------------- bodies (one per skeleton) ---------------- */
  var bodies = new WeakMap();                         // a skeleton's first bone -> its record
  var live = new Set();                               // WeakRefs to the records with arrays (for enabled = false, stats)
  var fin = typeof FinalizationRegistry === "function" ? new FinalizationRegistry(function (h) {
    var g = h.g.deref(); if (g && g.attributes[h.name]) g.deleteAttribute(h.name);   // a body gone while on: its copy leaves a shared geometry
  }) : null;

  // the keys of a mesh that switch it on (cached per key dictionary)
  function gateOf(m) {
    var d = m.morphTargetDictionary, c = m._lvsMNg;
    if (c && c.d === d) return c.idx;
    var idx = null;
    if (d && m.morphTargetInfluences && m.skeleton) {
      var l = []; for (var k in d) if (GATE.test(k)) l.push(d[k]);
      if (l.length) idx = Int16Array.from(l);
    }
    m._lvsMNg = { d: d, idx: idx };
    return idx;
  }
  function stageNow() { var s = LVS.State && LVS.State.state; return !!(s && s.away); }
  function distTo(m, cam) {
    if (!cam || !cam.matrixWorld) return 0;
    var a = m.matrixWorld.elements, b = cam.matrixWorld.elements;
    return Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
  }

  function tickBody(mesh, gi, renderer, camera) {
    var f = frameOf(renderer), b0 = mesh.skeleton.bones[0];
    if (!b0) return;
    var rec = bodies.get(b0);
    if (!rec) { rec = { st: 0, f: -1, failD: null }; bodies.set(b0, rec); }
    // the part with the most of these keys decides (a necklace with one key that is never on must not keep the body off);
    // another part takes over only when that one hasn't been drawn for a few frames (hidden)
    if (rec.gm !== mesh) {
      if (rec.gm && rec.gn >= gi.length && rec.gmF >= f - 3 && rec.gm.skeleton && rec.gm.skeleton.bones[0] === b0) return;
      rec.gm = mesh; rec.gn = gi.length;
    }
    rec.gmF = f;
    if (rec.f === f) return;            // once a frame (other passes, the body's other parts)
    rec.f = f;
    var inf = mesh.morphTargetInfluences, gate = 0;
    for (var i = 0; i < gi.length; i++) { var v = inf[gi[i]]; if (v > gate) gate = v; }
    var lim = (stageNow() ? api.stageNear : api.near) * (rec.st === 3 ? 1.3 : 1), near = distTo(mesh, camera) < lim, t = 0;
    if (rec.st === 0) {
      if (gate < ON || !near || rec.failD === mesh.morphTargetDictionary) return;
      startBuild(rec, mesh);
    }
    if (rec.st === 1) { runBuild(rec, mesh, f); if (rec.st !== 2) return; }
    if (stale(rec)) { free(rec); return; }
    t = now();
    if (rec.st === 2) {
      if (gate >= ON && near) { rec.st = 3; rec.onT = t; rec.phase = 0; rec.nextF = 0; rec.lastI.fill(NaN); rec.lastC.fill(NaN); }
      else { if (t - rec.offT > api.freeMs) free(rec); return; }
    }
    // on
    if (!near || (gate < OFF && t - rec.onT > api.holdMs && bendOf(rec) < BEND_OFF)) { off(rec, t); return; }
    work(rec, mesh, renderer, f);
  }

  /* ---------------- set-up, in steps over a few frames ---------------- */
  function startBuild(rec, lead) {
    var parts = [], b0 = lead.skeleton.bones[0];
    var anc = new Set(); for (var o = b0; o; o = o.parent) anc.add(o);
    var top = lead; while (top.parent && !anc.has(top)) top = top.parent;     // the mesh's and the bones' common ancestor
    top.traverse(function (m) {
      if (!m.isSkinnedMesh || !m.skeleton || m.skeleton.bones[0] !== b0 || !okPart(m)) return;
      var g = m.geometry, d = m.morphTargetDictionary || {}, regT = [];
      for (var k in d) if (REGION.test(k)) regT.push(d[k]);
      parts.push({ mesh: m, geo: g, dict: m.morphTargetDictionary, regT: regT, n: g.attributes.position.count });
    });
    rec.st = 1; rec.lead = lead; rec.parts = parts; rec.msBuild = 0; rec.b = { moved: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], hist: new Float64Array(lead.skeleton.bones.length), map: new Map(), refs: [], gt: [] };
    var q = [];
    parts.forEach(function (p) { q.push(function () { scan(rec, p); }); });
    q.push(function () { zone(rec); });
    parts.forEach(function (p) { q.push(function () { blend(rec, p); }); });
    parts.forEach(function (p) { q.push(function () { weld(rec, p, 1); }); });
    parts.forEach(function (p) { q.push(function () { weld(rec, p, 2); }); });
    parts.forEach(function (p) { q.push(function () { finish(rec, p); }); });
    q.push(function () { done(rec); });
    rec.q = q;
  }
  function okPart(m) {
    var g = m.geometry, A = g && g.attributes, u = m.userData || {};
    if (!A || !g.index || u.isCloth || u.mpart || u.faceMorph || u.isWeightOverlay) return false;
    if ([].concat(m.material).some(function (q) { return q && q.userData && q.userData.hairStyle; })) return false;
    var ok = function (a, k) { return a && a.itemSize === k && !a.isInterleavedBufferAttribute && !a.normalized; };
    return ok(A.position, 3) && ok(A.normal, 3) && A.skinIndex && A.skinIndex.itemSize === 4 && !A.skinIndex.isInterleavedBufferAttribute && A.skinWeight && A.skinWeight.itemSize === 4 && !A.skinWeight.isInterleavedBufferAttribute;
  }
  function runBuild(rec, mesh, f) {
    try {
      while (rec.q.length && budgetOk(f)) { var t0 = now(); rec.q.shift()(); var dt = now() - t0; spend(dt); rec.msBuild += dt; if (rec.st !== 1) break; }
    } catch (e) {
      if (!warned && window.console) { warned = true; console.warn("Seam normals: body skipped:", e.message); }
      rec.failD = mesh.morphTargetDictionary; drop(rec); rec.st = 0;
    }
  }
  // the bind-time place of a part's point i (its bindMatrix applied)
  function bindPos(p, i, out) {
    var a = p.geo.attributes.position.array, e = p.mesh.bindMatrix.elements, x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
    out[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    return out;
  }
  var _v = [0, 0, 0];
  function weights(p, i, w, j) {
    var A = p.geo.attributes, SW = A.skinWeight, SI = A.skinIndex;
    for (var q = 0; q < 4; q++) { w[q] = SW.getComponent(i, q); j[q] = SI.getComponent(i, q); }
  }
  var _w = [0, 0, 0, 0], _j = [0, 0, 0, 0];
  // 1. the points the region's keys move (tw: how fully its normal is worked out: a point a key moves
  //    less than 3 mm fades into the file's normal, so the region has no edge)
  function scan(rec, p) {
    var n = p.n, inR = p.inR = new Uint8Array(n), tw = p.tw = new Float32Array(n), mp = p.geo.morphAttributes.position || [], B = rec.b;
    p.regT.forEach(function (t) {
      var D = mp[t] && mp[t].array; if (!D) return;
      for (var i = 0; i < n; i++) {
        var x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2];
        if (x || y || z) { inR[i] = 1; var d = Math.sqrt(x * x + y * y + z * z) / 0.003; if (d > tw[i]) tw[i] = d > 1 ? 1 : d; }
      }
    });
    for (var i = 0; i < n; i++) {
      if (!inR[i]) continue;
      bindPos(p, i, _v); B.moved++;
      for (var a = 0; a < 3; a++) { if (_v[a] < B.lo[a]) B.lo[a] = _v[a]; if (_v[a] > B.hi[a]) B.hi[a] = _v[a]; }
      weights(p, i, _w, _j);
      var bq = 0; for (var q = 1; q < 4; q++) if (_w[q] > _w[bq]) bq = q;
      if (_j[bq] < B.hist.length) B.hist[_j[bq]]++;
    }
  }
  // 2. the bones they hang on (hips, thighs), which one is the anchor (the hips)
  function zone(rec) {
    var B = rec.b, sk = rec.lead.skeleton, bones = sk.bones;
    if (!B.moved) throw new Error("no points moved by the groin keys");
    var kb = [];
    for (var j = 0; j < B.hist.length; j++) if (B.hist[j] >= 0.01 * B.moved) kb.push(j);
    B.isKey = new Uint8Array(bones.length); kb.forEach(function (j) { B.isKey[j] = 1; });
    var anc = kb[0], best = -1;
    kb.forEach(function (j) {
      var under = 0; kb.forEach(function (k) { for (var o = bones[k].parent; o; o = o.parent) if (o === bones[j]) { under++; break; } });
      if (under > best || (under === best && B.hist[j] > B.hist[anc])) { best = under; anc = j; }
    });
    var kids = kb.filter(function (j) { return bones[j].parent === bones[anc]; });
    if (!kids.length) kids = kb.filter(function (j) { return j !== anc; });
    rec.anchor = anc; rec.bendB = Int16Array.from(kids);
  }
  function inBox(B, v) { return v[0] >= B.lo[0] && v[0] <= B.hi[0] && v[1] >= B.lo[1] && v[1] <= B.hi[1] && v[2] >= B.lo[2] && v[2] <= B.hi[2]; }
  /* 3. the blend zone: points hung on two of those bones (the hip joint all round). Even a little of the
     second bone (from 0.01) bends the surface a lot at 120°, so they all join, fading in up to 0.1
     (the file's normal is right where one bone moves a point alone); then the box round the region */
  function blend(rec, p) {
    var B = rec.b, inR = p.inR, tw = p.tw;
    for (var i = 0; i < p.n; i++) {
      weights(p, i, _w, _j);
      var a = 0; for (var q = 1; q < 4; q++) if (_w[q] > _w[a]) a = q;
      var b = a === 0 ? 1 : 0; for (q = 0; q < 4; q++) if (q !== a && _w[q] > _w[b]) b = q;
      if (_w[b] >= 0.01 && B.isKey[_j[a]] && B.isKey[_j[b]]) {
        if (!inR[i]) inR[i] = 2;
        var t = (_w[b] - 0.01) / 0.09; if (t > tw[i]) tw[i] = t > 1 ? 1 : t;
      }
      if (!inR[i]) continue;
      bindPos(p, i, _v);
      for (var c = 0; c < 3; c++) { if (_v[c] - 0.01 < B.lo[c]) B.lo[c] = _v[c] - 0.01; if (_v[c] + 0.01 > B.hi[c]) B.hi[c] = _v[c] + 0.01; }
    }
  }
  function wkey(v) { return (Math.round(v[0] * Q) + 65536) * 17179869184 + (Math.round(v[1] * Q) + 65536) * 131072 + (Math.round(v[2] * Q) + 65536); }
  // 4. one point across the parts (by its place at bind); a part's seam point another part's region touches joins in
  function weld(rec, p, pass) {
    var B = rec.b, inR = p.inR, map = B.map, N = p.geo.attributes.normal.array;
    if (pass === 1) p.grpV = new Int32Array(p.n).fill(-1);
    for (var i = 0; i < p.n; i++) {
      if (pass === 1 ? !inR[i] : inR[i]) continue;
      bindPos(p, i, _v);
      if (pass === 2 && !inBox(B, _v)) continue;
      var k = wkey(_v), g = map.get(k);
      if (g === undefined) {
        if (pass === 2) continue;
        g = B.refs.length / 3; map.set(k, g);
        var e = p.mesh.bindMatrix.elements, x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2];
        B.refs.push(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z);
        B.gt.push(0);
      }
      if (p.tw[i] > B.gt[g]) B.gt[g] = p.tw[i];       // (one point: one fade, on every part)
      if (pass === 2) inR[i] = 3;
      p.grpV[i] = g;
    }
  }
  // 5. what the updates need, as small typed arrays (the region's points first, then the ring around them)
  function finish(rec, p) {
    var n = p.n, inR = p.inR, idx = p.geo.index.array, need = new Uint8Array(n), nf = 0, k, i;
    for (k = 0; k < idx.length; k += 3) if (inR[idx[k]] || inR[idx[k + 1]] || inR[idx[k + 2]]) { nf++; need[idx[k]] = need[idx[k + 1]] = need[idx[k + 2]] = 1; }
    var nr = 0, nv = 0;
    for (i = 0; i < n; i++) { if (inR[i]) nr++; if (inR[i] || need[i]) nv++; }
    p.nr = nr; p.nv = nv;
    if (!nr) { p.skip = true; p.inR = p.grpV = p.tw = null; return; }
    var slot = new Int32Array(n).fill(-1), vid = p.vid = new Uint32Array(nv), s = 0;
    for (i = 0; i < n; i++) if (inR[i]) { slot[i] = s; vid[s++] = i; }
    for (i = 0; i < n; i++) if (!inR[i] && need[i]) { slot[i] = s; vid[s++] = i; }
    var Ix = nv < 65536 ? Uint16Array : Uint32Array, F = p.F = new Ix(nf * 3), f = 0;
    for (k = 0; k < idx.length; k += 3) if (inR[idx[k]] || inR[idx[k + 1]] || inR[idx[k + 2]]) { F[f++] = slot[idx[k]]; F[f++] = slot[idx[k + 1]]; F[f++] = slot[idx[k + 2]]; }
    var grp = p.grp = new Int32Array(nr), sgn = p.sgn = new Int8Array(nr), N = p.geo.attributes.normal.array, refs = rec.b.refs, e = p.mesh.bindMatrix.elements;
    for (s = 0; s < nr; s++) {
      i = vid[s]; var G = grp[s] = p.grpV[i], x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2];
      var bx = e[0] * x + e[4] * y + e[8] * z, by = e[1] * x + e[5] * y + e[9] * z, bz = e[2] * x + e[6] * y + e[10] * z;
      sgn[s] = bx * refs[G * 3] + by * refs[G * 3 + 1] + bz * refs[G * 3 + 2] < 0 ? -1 : 1;     // (a fold faces the other way)
    }
    // each key's points among them (only these are added up, only for keys that are on)
    var mp = p.geo.morphAttributes.position || [], tl = [], lists = [], tmp = new Ix(nv);
    for (var t = 0; t < mp.length; t++) {
      var D = mp[t].array, c = 0;
      for (s = 0; s < nv; s++) { var v3 = vid[s] * 3; if (D[v3] || D[v3 + 1] || D[v3 + 2]) tmp[c++] = s; }
      if (c) { tl.push(t); lists.push(tmp.slice(0, c)); }
    }
    p.tl = Int16Array.from(tl); p.lists = lists; p.rel = p.geo.morphTargetsRelative !== false;
    // skin weights: read in place when they are plain floats, else a copy of the region's
    var A = p.geo.attributes, SW = A.skinWeight, SI = A.skinIndex;
    if (SW.array instanceof Float32Array && !SW.normalized && !SI.normalized) { p.J = SI.array; p.W = SW.array; p.byV = true; }
    else {
      p.J = new Uint16Array(nv * 4); p.W = new Float32Array(nv * 4); p.byV = false;
      for (s = 0; s < nv; s++) for (var q = 0; q < 4; q++) { p.J[s * 4 + q] = SI.getComponent(vid[s], q); p.W[s * 4 + q] = SW.getComponent(vid[s], q); }
    }
    p.P = new Float32Array(nv * 3);
    p.C = new Float64Array(p.mesh.skeleton.bones.length * 12);
    p.file = A.normal; p.posA = A.position; p.nT = mp.length;
    p.attr = new THREE.BufferAttribute(new Float32Array(N), 3);
    p.attr._lvsMNfile = p.file;
    p.name = "_lvsSeamN" + (++uid);      // ("_": js/09-rigstudio.js leaves such out of its copies)
    p.inR = p.grpV = p.tw = null;
  }
  /* the region's edge fades over FADE rings of faces, whatever the keys and weights say (a point next to one
     the update leaves alone gets the file's normal, as it does): no step in the light where the region ends */
  var FADE = 4;
  function edgeFade(rec) {
    var d = new Uint8Array(rec.NG).fill(255), gt = rec.gt, pi, p, k, q, r, m, g;
    for (pi = 0; pi < rec.parts.length; pi++) {
      p = rec.parts[pi];
      for (k = 0; k < p.F.length; k += 3) {
        if (p.F[k] < p.nr && p.F[k + 1] < p.nr && p.F[k + 2] < p.nr) continue;
        for (q = 0; q < 3; q++) if (p.F[k + q] < p.nr) d[p.grp[p.F[k + q]]] = 0;
      }
    }
    for (r = 0; r < FADE; r++) {
      for (pi = 0; pi < rec.parts.length; pi++) {
        p = rec.parts[pi];
        for (k = 0; k < p.F.length; k += 3) {
          m = 255;
          for (q = 0; q < 3; q++) if (p.F[k + q] < p.nr) { g = d[p.grp[p.F[k + q]]]; if (g < m) m = g; }
          if (m !== r) continue;
          for (q = 0; q < 3; q++) if (p.F[k + q] < p.nr) { g = p.grp[p.F[k + q]]; if (d[g] > r + 1) d[g] = r + 1; }
        }
      }
    }
    for (g = 0; g < rec.NG; g++) if (d[g] < FADE) gt[g] = Math.min(gt[g], d[g] / FADE);
  }
  function done(rec) {
    var B = rec.b, used = new Uint8Array(rec.lead.skeleton.bones.length);
    rec.parts = rec.parts.filter(function (p) { return !p.skip; });
    if (!rec.parts.length) throw new Error("nothing to do");
    rec.NG = B.refs.length / 3; rec.acc = new Float32Array(rec.NG * 3); rec.gt = Float32Array.from(B.gt);
    rec.acc2 = new Float32Array(rec.NG * 3);
    edgeFade(rec);
    var ins = [];
    rec.parts.forEach(function (p, pi) {
      for (var s = 0; s < p.nv; s++) { var o = p.byV ? p.vid[s] * 4 : s * 4; for (var q = 0; q < 4; q++) if (p.W[o + q] && p.J[o + q] < used.length) used[p.J[o + q]] = 1; }
      for (var k = 0; k < p.tl.length; k++) ins.push(pi, p.tl[k]);
      p.geo.setAttribute(p.name, p.attr);          // uploaded with the geometry from the next frame on
      p.rf0 = -1; p.r0 = null; p.on = false;
      p.mesh._lvsMN = p; p.gt = rec.gt;
      if (fin) fin.register(p.mesh, { g: new WeakRef(p.geo), name: p.name }, p);
    });
    if (used[rec.anchor] === 0) used[rec.anchor] = 1;
    var rb = []; for (var j = 0; j < used.length; j++) if (used[j]) rb.push(j);
    rec.relB = Int16Array.from(rb); rec.lastC = new Float64Array(rb.length * 12);
    rec.ins = Int16Array.from(ins); rec.lastI = new Float32Array(ins.length / 2);
    rec.Cc = new Float64Array(rec.lead.skeleton.bones.length * 12);
    api.count.built++;
    rec.b = null; rec.q = null; rec.st = 2; rec.offT = now(); rec.phase = 0; rec.ms1 = rec.ms2 = 0; rec.every = baseEvery();
    if (typeof WeakRef === "function") { rec.ref = new WeakRef(rec); live.add(rec.ref); }
  }

  /* ---------------- the maths of one update ---------------- */
  var T16 = new Float64Array(16);
  // out[o..o+12] (3x4, by columns) = Bi * bone[j] * B (all column-major 4x4)
  function chain(out, o, Bi, bm, j, B) {
    var c, r, k;
    for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) { var s = 0; for (k = 0; k < 4; k++) s += bm[j * 16 + k * 4 + r] * B[c * 4 + k]; T16[c * 4 + r] = s; }
    for (c = 0; c < 4; c++) for (r = 0; r < 3; r++) {
      out[o + c * 3 + r] = Bi[r] * T16[c * 4] + Bi[4 + r] * T16[c * 4 + 1] + Bi[8 + r] * T16[c * 4 + 2] + Bi[12 + r] * T16[c * 4 + 3];
    }
  }
  // how far the thighs are from the hips' rest (radians, the largest)
  function bendOf(rec) {
    var C = rec.Cc, sk = rec.lead.skeleton, Bi = rec.lead.bindMatrixInverse.elements, B = rec.lead.bindMatrix.elements, a = rec.anchor * 12;
    chain(C, a, Bi, sk.boneMatrices, rec.anchor, B);
    var na = 0, mx = 0, i; for (i = 0; i < 9; i++) na += C[a + i] * C[a + i];
    for (var k = 0; k < rec.bendB.length; k++) {
      var j = rec.bendB[k], o = j * 12, d = 0, nj = 0;
      chain(C, o, Bi, sk.boneMatrices, j, B);
      for (i = 0; i < 9; i++) { d += C[a + i] * C[o + i]; nj += C[o + i] * C[o + i]; }
      var cs = (3 * d / Math.sqrt(na * nj || 1) - 1) / 2, ang = Math.acos(cs > 1 ? 1 : cs < -1 ? -1 : cs);
      if (ang > mx) mx = ang;
    }
    return mx;
  }
  // did anything that shapes the region change since the last update?
  function changed(rec) {
    var I = rec.ins, L = rec.lastI, P = rec.parts, k;
    for (k = 0; k < L.length; k++) { var v = P[I[k * 2]].mesh.morphTargetInfluences[I[k * 2 + 1]] || 0; if (!(Math.abs(v - L[k]) <= 0.004)) return true; }
    var sk = rec.lead.skeleton, Bi = rec.lead.bindMatrixInverse.elements, B = rec.lead.bindMatrix.elements, C = rec.Cc, LC = rec.lastC;
    for (k = 0; k < rec.relB.length; k++) {
      var j = rec.relB[k]; chain(C, j * 12, Bi, sk.boneMatrices, j, B);
      for (var e = 0; e < 12; e++) if (!(Math.abs(C[j * 12 + e] - LC[k * 12 + e]) <= 1e-3)) return true;
    }
    return false;
  }
  function remember(rec) {
    var I = rec.ins, L = rec.lastI, P = rec.parts, C = rec.Cc, LC = rec.lastC, k;
    var sk = rec.lead.skeleton, Bi = rec.lead.bindMatrixInverse.elements, B = rec.lead.bindMatrix.elements;
    for (k = 0; k < L.length; k++) L[k] = P[I[k * 2]].mesh.morphTargetInfluences[I[k * 2 + 1]] || 0;
    for (k = 0; k < rec.relB.length; k++) { var j = rec.relB[k]; chain(C, j * 12, Bi, sk.boneMatrices, j, B); for (var e = 0; e < 12; e++) LC[k * 12 + e] = C[j * 12 + e]; }
  }
  // frame 1: the posed points (keys that are on, then the blended bones), in the lead part's mesh space
  function positions(rec, drawn, renderer) {
    var lead = rec.lead, Bi = lead.bindMatrixInverse.elements;
    for (var pi = 0; pi < rec.parts.length; pi++) {
      var p = rec.parts[pi], m = p.mesh;
      if (m !== drawn && m._lvsCk && m._lvsCk.prof && LVS.Correctives) try { LVS.Correctives.update(m, renderer); } catch (e) { /* its keys as they are */ }
      if (m.skeleton !== lead.skeleton) m.skeleton.update();
      var bm = m.skeleton.boneMatrices, Be = m.bindMatrix.elements, C = p.C, nb = m.skeleton.bones.length, j;
      for (j = 0; j < nb; j++) chain(C, j * 12, Bi, bm, j, Be);
      var P = p.P, vid = p.vid, nv = p.nv, base = p.posA.array, s, v, o;
      for (s = 0; s < nv; s++) { v = vid[s] * 3; o = s * 3; P[o] = base[v]; P[o + 1] = base[v + 1]; P[o + 2] = base[v + 2]; }
      var inf = m.morphTargetInfluences, mp = p.geo.morphAttributes.position;
      for (var k = 0; k < p.tl.length; k++) {
        var t = p.tl[k], w = inf[t]; if (!w) continue;
        var D = mp[t].array, Ls = p.lists[k], rel = p.rel;
        for (var q = 0; q < Ls.length; q++) {
          s = Ls[q]; v = vid[s] * 3; o = s * 3;
          if (rel) { P[o] += w * D[v]; P[o + 1] += w * D[v + 1]; P[o + 2] += w * D[v + 2]; }
          else { P[o] += w * (D[v] - base[v]); P[o + 1] += w * (D[v + 1] - base[v + 1]); P[o + 2] += w * (D[v + 2] - base[v + 2]); }
        }
      }
      var J = p.J, W = p.W, byV = p.byV;
      for (s = 0; s < nv; s++) {
        var wo = byV ? vid[s] * 4 : s * 4, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, a6 = 0, a7 = 0, a8 = 0, a9 = 0, a10 = 0, a11 = 0;
        for (var r = 0; r < 4; r++) {
          var ww = W[wo + r]; if (!ww) continue;
          var c = J[wo + r] * 12;
          a0 += ww * C[c]; a1 += ww * C[c + 1]; a2 += ww * C[c + 2]; a3 += ww * C[c + 3]; a4 += ww * C[c + 4]; a5 += ww * C[c + 5];
          a6 += ww * C[c + 6]; a7 += ww * C[c + 7]; a8 += ww * C[c + 8]; a9 += ww * C[c + 9]; a10 += ww * C[c + 10]; a11 += ww * C[c + 11];
        }
        o = s * 3; var x = P[o], y = P[o + 1], z = P[o + 2];
        P[o] = a0 * x + a3 * y + a6 * z + a9; P[o + 1] = a1 * x + a4 * y + a7 * z + a10; P[o + 2] = a2 * x + a5 * y + a8 * z + a11;
      }
    }
  }
  // frame 2: smooth normals of that surface (one per welded point), and the bind normals the shader turns into them
  function normals(rec) {
    var acc = rec.acc, pi, p, k, s;
    acc.fill(0);
    for (pi = 0; pi < rec.parts.length; pi++) {
      p = rec.parts[pi]; var P = p.P, F = p.F, G = p.grp, S = p.sgn, nr = p.nr;
      for (k = 0; k < F.length; k += 3) {
        var ia = F[k], ib = F[k + 1], ic = F[k + 2], a = ia * 3, b = ib * 3, c = ic * 3;
        var ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
        var wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, g, sg;
        if (ia < nr) { g = G[ia] * 3; sg = S[ia]; acc[g] += sg * nx; acc[g + 1] += sg * ny; acc[g + 2] += sg * nz; }
        if (ib < nr) { g = G[ib] * 3; sg = S[ib]; acc[g] += sg * nx; acc[g + 1] += sg * ny; acc[g + 2] += sg * nz; }
        if (ic < nr) { g = G[ic] * 3; sg = S[ic]; acc[g] += sg * nx; acc[g + 1] += sg * ny; acc[g + 2] += sg * nz; }
      }
    }
    // one normal per point: the posed surface's, fading at the region's edge into the file's as the
    // shader skins it (that, too, one per point, the parts' added up: the parts agree across the seam)
    var gt = rec.gt, acc2 = rec.acc2, M = _M, g3, l, t, sg;
    for (g3 = 0; g3 < acc.length; g3 += 3) { l = Math.sqrt(acc[g3] * acc[g3] + acc[g3 + 1] * acc[g3 + 1] + acc[g3 + 2] * acc[g3 + 2]); if (l > 1e-30) { acc[g3] /= l; acc[g3 + 1] /= l; acc[g3 + 2] /= l; } }
    acc2.fill(0);
    for (pi = 0; pi < rec.parts.length; pi++) {
      p = rec.parts[pi]; var FN = p.file.array;
      for (s = 0; s < p.nr; s++) {
        if (gt[p.grp[s]] >= 1) continue;
        skinAt(p, s, M); var o = p.vid[s] * 3, fx = FN[o], fy = FN[o + 1], fz = FN[o + 2];
        var x = M[0] * fx + M[3] * fy + M[6] * fz, y = M[1] * fx + M[4] * fy + M[7] * fz, z = M[2] * fx + M[5] * fy + M[8] * fz;
        l = Math.sqrt(x * x + y * y + z * z) || 1; sg = p.sgn[s] / l; g3 = p.grp[s] * 3;
        acc2[g3] += sg * x; acc2[g3 + 1] += sg * y; acc2[g3 + 2] += sg * z;
      }
    }
    for (pi = 0; pi < rec.parts.length; pi++) {
      p = rec.parts[pi]; var NA = p.attr.array, FN2 = p.file.array;
      for (s = 0; s < p.nr; s++) {
        g3 = p.grp[s] * 3; t = gt[p.grp[s]]; sg = p.sgn[s];
        var qx = acc[g3], qy = acc[g3 + 1], qz = acc[g3 + 2];
        if (t < 1) {
          var ex = acc2[g3], ey = acc2[g3 + 1], ez = acc2[g3 + 2], le = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
          qx = t * qx + (1 - t) * ex / le; qy = t * qy + (1 - t) * ey / le; qz = t * qz + (1 - t) * ez / le;
        }
        qx *= sg; qy *= sg; qz *= sg;
        skinAt(p, s, M);
        // the skin matrix's columns a, b, c: its inverse's rows are b×c, c×a, a×b (over the determinant)
        var a0 = M[0], a1 = M[1], a2 = M[2], a3 = M[3], a4 = M[4], a5 = M[5], a6 = M[6], a7 = M[7], a8 = M[8];
        var bcx = a4 * a8 - a5 * a7, bcy = a5 * a6 - a3 * a8, bcz = a3 * a7 - a4 * a6;
        var cax = a7 * a2 - a8 * a1, cay = a8 * a0 - a6 * a2, caz = a6 * a1 - a7 * a0;
        var abx = a1 * a5 - a2 * a4, aby = a2 * a3 - a0 * a5, abz = a0 * a4 - a1 * a3;
        var sd = a0 * bcx + a1 * bcy + a2 * bcz < 0 ? -1 : 1;
        var mx = sd * (bcx * qx + bcy * qy + bcz * qz), my = sd * (cax * qx + cay * qy + caz * qz), mz = sd * (abx * qx + aby * qy + abz * qz);
        var o2 = p.vid[s] * 3; l = Math.sqrt(mx * mx + my * my + mz * mz);
        if (l > 1e-20 && l < Infinity) { NA[o2] = mx / l; NA[o2 + 1] = my / l; NA[o2 + 2] = mz / l; }
        else { NA[o2] = FN2[o2]; NA[o2 + 1] = FN2[o2 + 1]; NA[o2 + 2] = FN2[o2 + 2]; }
      }
      p.attr.needsUpdate = true;
    }
  }
  // the blended skin matrix of a region point (its 3x3, by columns) from the update's bone snapshot
  var _M = new Float64Array(9);
  function skinAt(p, s, M) {
    var C = p.C, J = p.J, W = p.W, wo = p.byV ? p.vid[s] * 4 : s * 4;
    M[0] = M[1] = M[2] = M[3] = M[4] = M[5] = M[6] = M[7] = M[8] = 0;
    for (var r = 0; r < 4; r++) {
      var ww = W[wo + r]; if (!ww) continue;
      var c = J[wo + r] * 12;
      M[0] += ww * C[c]; M[1] += ww * C[c + 1]; M[2] += ww * C[c + 2]; M[3] += ww * C[c + 3]; M[4] += ww * C[c + 4]; M[5] += ww * C[c + 5];
      M[6] += ww * C[c + 6]; M[7] += ww * C[c + 7]; M[8] += ww * C[c + 8];
    }
  }
  function work(rec, mesh, renderer, f) {
    var t0, dt;
    if (rec.phase === 1) {
      if (!budgetOk(f)) return;
      t0 = now(); normals(rec); api.count.norm++; dt = now() - t0; spend(dt); rec.ms2 = dt; rec.n2 = (rec.n2 || 0) + 1; rec.s2 = (rec.s2 || 0) + dt; rec.m2 = Math.min(rec.m2 || 1e9, dt);
      rec.phase = 0;
      for (var i = 0; i < rec.parts.length; i++) rec.parts[i].on = true;
      var e = Math.max(baseEvery(), Math.ceil((rec.ms1 + rec.ms2) / Math.max(0.25, api.capMs)));
      rec.every = Math.min(12, e); rec.nextF = f + rec.every;
      return;
    }
    if (f < rec.nextF || !changed(rec) || !budgetOk(f)) return;
    remember(rec);
    t0 = now(); positions(rec, mesh, renderer); api.count.pos++; dt = now() - t0; spend(dt); rec.ms1 = dt; rec.n1 = (rec.n1 || 0) + 1; rec.s1 = (rec.s1 || 0) + dt; rec.m1 = Math.min(rec.m1 || 1e9, dt);
    rec.phase = 1;
  }

  /* ---------------- off, let go, stale ---------------- */
  function off(rec, t) {
    rec.st = 2; rec.offT = t; rec.phase = 0;
    rec.parts.forEach(function (p) { p.on = false; });
  }
  function drop(rec) {
    (rec.parts || []).forEach(function (p) {
      if (p.name && p.geo.attributes[p.name] === p.attr) p.geo.deleteAttribute(p.name);
      if (p.geo.attributes.normal === p.attr) p.geo.attributes.normal = p.file;
      if (p.mesh._lvsMN === p) p.mesh._lvsMN = null;
      if (fin) fin.unregister(p);
    });
    if (rec.ref) live.delete(rec.ref);
    rec.parts = rec.q = rec.b = rec.acc = rec.lead = null; rec.ref = null;
  }
  function free(rec) { drop(rec); rec.st = 0; }
  function stale(rec) {
    for (var i = 0; i < rec.parts.length; i++) {
      var p = rec.parts[i], m = p.mesh, g = m.geometry, n = g.attributes.normal, mp = g.morphAttributes.position;
      if (g !== p.geo || (n !== p.file && n !== p.attr) || g.attributes.position !== p.posA || m.morphTargetDictionary !== p.dict || (mp ? mp.length : 0) !== p.nT || !m.morphTargetInfluences) return true;
    }
    return false;
  }

  /* ---------------- the draw hooks ---------------- */
  function before(mesh, renderer, camera) {
    var g = mesh.geometry, A = g && g.attributes; if (!A) return;
    var n = A.normal;
    if (n && n._lvsMNfile) { A.normal = n = n._lvsMNfile; }    // (left on by a draw that never finished)
    if (!enabled) return;
    var gi = mesh.morphTargetInfluences && mesh.skeleton ? gateOf(mesh) : null;
    if (gi) tickBody(mesh, gi, renderer, camera);
    var p = mesh._lvsMN;
    if (p && p.on && p.geo === g && n === p.file && renderer && renderer.info) {
      if (p.r0 !== renderer) { p.r0 = renderer; p.rf0 = renderer.info.render.frame; return; }   // (its copy goes up with the geometry at this renderer's next frame)
      if (renderer.info.render.frame > p.rf0) A.normal = p.attr;
    }
  }
  function after(mesh) {
    var A = mesh.geometry && mesh.geometry.attributes, n = A && A.normal;
    if (n && n._lvsMNfile) A.normal = n._lvsMNfile;
  }
  if (window.THREE && THREE.SkinnedMesh) {
    var proto = THREE.SkinnedMesh.prototype, prevB = proto.onBeforeRender, prevA = proto.onAfterRender;
    proto.onBeforeRender = function (renderer, scene, camera) {
      if (prevB) prevB.apply(this, arguments);
      try { before(this, renderer, camera); } catch (err) { if (!warned && window.console) { warned = true; console.warn("Seam normals:", err.message); } }
    };
    proto.onAfterRender = function () {
      if (prevA) prevA.apply(this, arguments);
      after(this);
    };
  }

  function each(fn) { live.forEach(function (r) { var rec = r.deref(); if (rec) fn(rec); else live.delete(r); }); }
  Object.defineProperty(api, "enabled", {
    get: function () { return enabled; },
    set: function (v) { v = !!v; if (v === enabled) return; enabled = v; if (!v) each(free); }
  });
  api.freeAll = function () { each(free); };
  // what is set up now: per body, its parts, points, bytes and times (ms)
  api.stats = function () {
    var out = [];
    each(function (rec) {
      var bytes = rec.acc.byteLength + rec.gt.byteLength + rec.acc2.byteLength + rec.lastI.byteLength + rec.lastC.byteLength + rec.Cc.byteLength, rv = 0, nv = 0, nf = 0;
      rec.parts.forEach(function (p) {
        rv += p.nr; nv += p.nv; nf += p.F.length / 3;
        bytes += p.vid.byteLength + p.F.byteLength + p.grp.byteLength + p.sgn.byteLength + p.P.byteLength + p.C.byteLength + p.attr.array.byteLength + (p.byV ? 0 : p.J.byteLength + p.W.byteLength);
        p.lists.forEach(function (l) { bytes += l.byteLength; });
      });
      out.push({ on: rec.st === 3, parts: rec.parts.length, regionVerts: rv, verts: nv, faces: nf, welded: rec.NG, bytes: bytes, buildMs: +rec.msBuild.toFixed(2), posMs: +rec.ms1.toFixed(2), normMs: +rec.ms2.toFixed(2), updates: rec.n2 || 0, posAvgMs: rec.n1 ? +(rec.s1 / rec.n1).toFixed(2) : 0, normAvgMs: rec.n2 ? +(rec.s2 / rec.n2).toFixed(2) : 0, posMinMs: rec.n1 ? +rec.m1.toFixed(2) : 0, normMinMs: rec.n2 ? +rec.m2.toFixed(2) : 0, every: rec.every });
    });
    return out;
  };
  api.frameMs = function () { return frameMs; };
  return api;
})();
