/* =========================================================================
   LVS.GpuMem — 📉 graphics memory: what three.js keeps that nobody needs
   1. 🔑 Shape keys. three.js puts a mesh's shape keys in a big picture of
      numbers (one layer per key: every point's move, and its normal's), made
      for each geometry the first time it is drawn and kept twice: on the
      graphics card and in memory. The game makes many geometries that share
      the very same keys: a 3D character's far copy (js/06-pedestrians.js
      makeLod), the city's people in one body (js/06d-population.js), their
      faces of their own (js/09c-look.js), the rig of a body made again from
      the same model. Each got its own copy of the same picture (for one of
      the grown-ups who come in their own clothes, 130 MB a copy). Now
      geometries with the same key arrays and points share one picture on the
      card (three.js shares a picture between textures with the same source),
      freed with the last of them, and the copy in memory is let go once the
      picture is on the card (if the 3D is lost and comes back, three.js makes
      the pictures again from the keys).
   2. 🧹 Geometry that has gone. For each geometry it draws, three.js keeps
      how it was drawn (a vertex array object, holding its points, normals,
      weights and triangles) until the geometry is disposed. A geometry
      dropped without that (a resident's old body, a face of their own, a
      far copy, the things of a place you left) was kept for good, on the
      card and in memory. Now, once nothing else holds it, that is let go too
      (only how it was drawn: points it shares with others stay on the card).
   3. 🛡 Points others still draw with. Disposing a geometry deleted the card's copy of points another
      geometry still drew with, and that one was no longer drawn (a body gone, its clothes left).
      Those stay now (below).
   Nothing is drawn differently. LVS.GpuMem.stats():
   { keys: { live, made, shared, savedMb }, released, kept }.
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.GpuMem = (function () {
  var byKey = new Map(), ids = new WeakMap(), nid = 0, pending = null, made = { n: 0, shared: 0, saved: 0 }, released = 0, kept = 0;
  var FR = typeof FinalizationRegistry === "function" && typeof WeakRef === "function";

  /* ---------------- 🔑 one picture for the same shape keys ---------------- */
  // a picture nothing draws any more is forgotten (nothing here keeps one on the card)
  var gone = FR ? new FinalizationRegistry(function (key) { var r = byKey.get(key); if (r && !r.ref.deref()) byKey.delete(key); }) : null;
  function idOf(a) { if (!a) return 0; var i = ids.get(a); if (!i) { i = ++nid; ids.set(a, i); } return i; }
  // the same picture: as many points, the same key arrays (moves, normals, colours)
  function keyOf(g) {
    var M = g.morphAttributes || {}, P = M.position || [], N = M.normal || [], C = M.color || [], k = [g.attributes.position ? g.attributes.position.count : 0, P.length, N.length, C.length];
    for (var i = 0; i < P.length; i++) k.push(idOf(P[i]));
    for (i = 0; i < N.length; i++) k.push(idOf(N[i]));
    for (i = 0; i < C.length; i++) k.push(idOf(C[i]));
    return k.join(",");
  }
  function bytes(t) { var d = t.image && t.image.data; return d && d.byteLength ? d.byteLength : 0; }
  // the picture's memory copy goes once it is on the card
  function dropAfterUpload(t) {
    var prev = t.onUpdate;
    t.onUpdate = function (tx) {
      if (prev) prev.call(this, tx);
      made.saved += bytes(t); t.image.data = null; t.onUpdate = prev || null;
    };
  }
  // a texture of the shared picture let go: the last one takes the picture with it
  function release(key, rec) {
    return function () { if (--rec.users <= 0 && byKey.get(key) === rec) byKey.delete(key); };
  }
  function adopt(g, t) {
    var key = keyOf(g), rec = byKey.get(key), src = rec && rec.ref.deref();
    if (src) {                                    // the same keys are on the card already: share them
      made.shared++; made.saved += bytes(t);
      t.source = src; rec.users++;
      t.addEventListener("dispose", release(key, rec));
      return;
    }
    made.n++;
    rec = { ref: new WeakRef(t.source), users: 1 };
    byKey.set(key, rec);
    gone.register(t.source, key);
    t.addEventListener("dispose", release(key, rec));
    dropAfterUpload(t);
  }
  function morphPicture(g) {
    var t = pending; pending = null;
    var mp = g.morphAttributes && (g.morphAttributes.position || g.morphAttributes.normal || g.morphAttributes.color);
    var n = g.attributes.position ? g.attributes.position.count : 0, im = t.image;
    if (!mp || !mp.length || !im || im.depth !== mp.length || im.width * im.height < n) return false;   // (not this geometry's keys)
    adopt(g, t);
    return true;
  }

  /* ---------------- 🧹 how a geometry was drawn, let go with it ----------------
     three.js listens for the dispose of each geometry it draws, with one function of its own for all
     of them (one for each renderer: a function added to many geometries). A geometry that goes
     without dispose: that function is called for a stand-in with its id and nothing else, which lets go of how it was
     drawn and its count (its points stay to whoever else shares them; unshared ones go with it). */
  var fnCount = new WeakMap(), drawFns = new WeakSet(), CALL = 24;
  var lost = FR ? new FinalizationRegistry(function (h) {
    if (!drawFns.has(h.fn)) return;               // (the 3D was made again since: its own records)
    try { h.fn({ type: "dispose", target: { id: h.id, index: null, attributes: {}, isInstancedBufferGeometry: false, removeEventListener: function () {} } }); released++; } catch (e) { /* as before */ }
  }) : null;
  function unwatch(e) { if (lost && e && e.target) lost.unregister(e.target); }
  function watch(g, fn, add) {
    if (g._listeners.dispose.indexOf(fn) >= 0) lost.register(g, { fn: fn, id: g.id }, g);
    if (g._listeners.dispose.indexOf(unwatch) < 0) add.call(g, "dispose", unwatch);   // (disposed as usual: three.js has let go already)
    for (var k in g.attributes) { var a = g.attributes[k], L = users.get(a); if (!L) users.set(a, L = []); L.push(new WeakRef(g)); }
  }
  function drawn(g, fn, add) {
    if (drawFns.has(fn)) { watch(g, fn, add); return; }
    var c = fnCount.get(fn); if (!c) fnCount.set(fn, c = []);
    c.push(new WeakRef(g));
    if (c.length < CALL) return;
    drawFns.add(fn); fnCount.delete(fn);
    c.forEach(function (w) { var x = w.deref(); if (x) watch(x, fn, add); });
  }

  /* ---------------- 🛡 points others still draw with ----------------
     dispose() deletes the graphics card's copy of every attribute the geometry holds. When another
     geometry still drawn shares one (a body made from another body's points, a face of its own, a far
     copy), three.js makes the copy again for it, but what it drew with still points at the deleted one,
     so it is no longer drawn (a body gone, its clothes left). The shared ones stay: only the geometry's
     own go. */
  var users = new WeakMap();
  function isDrawn(g) { var L = g._listeners && g._listeners.dispose; return !!L && L.some(function (f) { return drawFns.has(f); }); }
  function sharedOf(g) {
    var out = [];
    for (var k in g.attributes) {
      var L = users.get(g.attributes[k]); if (!L || L.length < 2) continue;
      var live = L.filter(function (w) { var x = w.deref(); return x && (x === g || isDrawn(x)); });
      users.set(g.attributes[k], live);
      if (live.some(function (w) { return w.deref() !== g; })) out.push(k);
    }
    return out;
  }

  /* three.js makes the picture (a float DataArrayTexture, "needs update"), fills it, then listens for
     its geometry's dispose: that's the moment to know both. It listens the same way when it first draws
     a geometry. */
  (function hook() {
    if (!window.THREE || !THREE.Texture || !THREE.BufferGeometry) { setTimeout(hook, 50); return; }
    if (!FR) return;                              // (an old browser: as before)
    var P = THREE.Texture.prototype, d = Object.getOwnPropertyDescriptor(P, "needsUpdate");
    if (!d || !d.set || P._lvsGpuMem) return;
    P._lvsGpuMem = true;
    Object.defineProperty(P, "needsUpdate", {
      configurable: true, enumerable: d.enumerable,
      get: d.get || function () { return false; },
      set: function (v) {
        d.set.call(this, v);
        if (v === true && this.isDataArrayTexture && this.type === THREE.FloatType && this.version === 1) pending = this;
      }
    });
    var G = THREE.BufferGeometry.prototype, add = G.addEventListener;
    G.addEventListener = function (type, fn) {
      var had = this._listeners && this._listeners[type] && this._listeners[type].indexOf(fn) >= 0;
      add.call(this, type, fn);
      if (type !== "dispose" || had || fn === unwatch) return;
      try { if (!(pending && morphPicture(this))) drawn(this, fn, add); } catch (e) { pending = null; }
    };
    var dispose = G.dispose;
    G.dispose = function () {
      var keep = []; try { if (isDrawn(this)) keep = sharedOf(this); } catch (e) { keep = []; }
      if (!keep.length) return dispose.call(this);
      var A = this.attributes, held = {};
      keep.forEach(function (k) { held[k] = A[k]; delete A[k]; });
      kept += keep.length;
      try { dispose.call(this); } finally { keep.forEach(function (k) { if (!(k in A)) A[k] = held[k]; }); }
    };
  })();
  // 3D lost and back: three.js makes every picture and record again
  function reset() { byKey.clear(); pending = null; drawFns = new WeakSet(); fnCount = new WeakMap(); users = new WeakMap(); }
  window.addEventListener("webglcontextlost", reset, true);
  window.addEventListener("webglcontextrestored", reset, true);
  return { stats: function () { return { keys: { live: byKey.size, made: made.n, shared: made.shared, savedMb: Math.round(made.saved / 1048576) }, released: released, kept: kept }; } };
})();
