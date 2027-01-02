/* MODULE 6df: 🎨 THE SIX'S CLOTHES IN OTHER COLOURS — the city's people in the body of one of the
   six grown-ups in their own clothes (js/06c-cast.js DEFS: Teal, Saree, Anarkali, Pagri, Kurta,
   Leather) wear their clothes in colours of their own.

   - The pictures: assets/people/n6/colours (N6_colour_variants.json, far/<Name>/*.webp), one per
     garment material and colour, on the garment's own UVs; only the far set (<= 1024 px) is in the
     game, so it is worn at every distance. "builtin": the file's own picture, nothing changes.
   - Which colours: assets/people/n6/N6_citizens_preset.json garment_colours (the lead piece by its
     weight, the others by the weights listed for the lead's colour, the rules of what goes with what,
     a lining as its trousers). Seeded by who they are: the same colours on every visit, in the near
     and the far file (📱 G8, js/06d-population.js embody calls wear each time).
   - Only residents and the people of the real places (js/06d-population.js embody): never the
     player, never the character itself (their materials stay as made: a person gets copies of their
     own, same names), never a child (🛡 js/00c-children.js; no child wears these bodies anyway).
   - Each picture is read once and shared; one that nobody wears any more leaves the graphics card
     (sweep). Both files are read the first time somebody needs them. */
"use strict";
window.LVS = window.LVS || {};

LVS.N6Colours = (function () {
  var DIR = "assets/people/n6/", COLS = DIR + "colours/N6_colour_variants.json", PRESET = DIR + "N6_citizens_preset.json";
  var data = null, loading = null, texs = {}, holders = new Map(), timer = 0, failed = false;
  function base() { return location.origin + location.pathname.replace(/[^\/]*$/, ""); }

  /* ---------------- which colour of each piece (no three.js: tests/n6colours.test.cjs) ---------------- */
  // a number in [0, 1) from a string: the same person, the same piece, the same number
  function rand01(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h += 0x6D2B79F5; h = Math.imul(h ^ (h >>> 15), h | 1); h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  }
  function piecesOf(gc) {
    var P = {}, ps = gc && gc.pieces;
    if (Array.isArray(ps)) ps.forEach(function (p) { P[p.piece || p.name] = p; });
    else if (ps) Object.keys(ps).forEach(function (k) { P[k] = ps[k]; });
    return P;
  }
  // by weight (none listed: all alike), from the names allowed
  function weighted(w, names, r) {
    var tot = 0, i;
    names = names.filter(function (n) { return w[n] === undefined || w[n] === null || w[n] > 0; });
    if (!names.length) return null;
    var ws = names.map(function (n) { var x = w[n]; return typeof x === "number" && x > 0 ? x : null; });
    if (ws.every(function (x) { return x === null; })) ws = ws.map(function () { return 1; });
    ws = ws.map(function (x) { return x || 0; });
    for (i = 0; i < ws.length; i++) tot += ws[i];
    if (!(tot > 0)) return names[Math.floor(r * names.length) % names.length];
    var t = r * tot;
    for (i = 0; i < ws.length; i++) { t -= ws[i]; if (t < 0) return names[i]; }
    return names[names.length - 1];
  }
  // the piece a short name in a rule stands for ("Kurta" in Dhoti_Beige_with_Kurta: Kurta_Beige)
  function pieceNamed(P, short) { var k = Object.keys(P); return k.indexOf(short) >= 0 ? short : k.filter(function (p) { return p.indexOf(short) === 0; })[0] || null; }
  /* gc: garment_colours[cast]; key: who (and which body). → { piece: colour name } */
  function picks(gc, key) {
    var P = piecesOf(gc), out = {}, busy = {}, combos = null, M = gc.match || {}, pairs = [];
    Object.keys(gc).forEach(function (k) { if (/^combos_by_/.test(k)) combos = gc[k]; });
    Object.keys(gc.matches || {}).forEach(function (k) { var ab = k.split("->"); if (ab.length === 2) pairs.push({ a: ab[0], b: ab[1], by: gc.matches[k] }); });
    var lead = gc.lead || (M.order && M.order[0]) || null;
    function one(p) {
      if (out[p] !== undefined || busy[p]) return out[p];
      busy[p] = true;
      var pc = P[p], names = pc.variants.map(function (v) { return v.name; }), w = {}, r = rand01(key + "|" + p);
      pc.variants.forEach(function (v) { w[v.name] = v.weight; });
      // a lining: as its trousers
      if (pc.follows && P[pc.follows]) { var f = one(pc.follows); if (names.indexOf(f) >= 0) { busy[p] = false; return (out[p] = f); } }
      // the weights listed for the lead's colour (combos_by_tunic …)
      if (combos && lead && p !== lead && P[lead]) { var c = combos[one(lead)]; if (c && c[p]) w = c[p]; if (c && c[p]) names = names.filter(function (n) { return c[p][n] > 0; }); }
      // the weights listed for another piece's colour ("Saree_Crimson_Silk->Sandals_Gold")
      pairs.forEach(function (q) { if (q.b === p && P[q.a]) { var m = q.by[one(q.a)]; if (m) { w = m; names = names.filter(function (n) { return m[n] > 0; }); } } });
      // what goes with what (Dhoti_Beige_with_Kurta, Acc_Pagri_Beige_not_with_Dhoti)
      Object.keys(M).forEach(function (k) {
        var on = k.indexOf(p + "_with_") === 0, off = k.indexOf(p + "_not_with_") === 0;
        if (!on && !off) return;
        var o = pieceNamed(P, k.slice(p.length + (on ? 6 : 10))), L = M[k];
        if (!o || o === p || !L || typeof L !== "object") return;
        var v = L[one(o)];
        if (Array.isArray(v)) names = names.filter(function (n) { return on ? v.indexOf(n) >= 0 : v.indexOf(n) < 0; });
      });
      if (!names.length) names = pc.variants.map(function (v) { return v.name; });
      busy[p] = false;
      return (out[p] = weighted(w, names, r));
    }
    if (lead && P[lead]) one(lead);
    (M.order || []).forEach(function (p) { if (P[p]) one(p); });
    Object.keys(P).forEach(one);
    return out;
  }
  /* the picture for one material: a url (relative to the colours json), "builtin", or null (not one of its garments) */
  function fileFor(ch, matName, pk) {
    var M = ch && ch.materials && ch.materials[matName]; if (!M) return null;
    var want = pk[M.piece]; if (want === undefined || want === null) return null;
    var V = M.variants, id = Object.keys(V).filter(function (k) { return V[k].preset && V[k].preset.variant === want; })[0];
    if (!id) return null;
    var e = V[id];
    return e.status === "builtin" || e.builtin || e.far === "builtin" || !e.far ? "builtin" : e.far;
  }

  /* ---------------- the pictures on a person ---------------- */
  function load() {
    if (data || failed) return Promise.resolve(data);
    if (loading) return loading;
    var get = function (u) { return fetch(base() + u).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); };
    loading = Promise.all([get(COLS), get(PRESET)]).then(function (j) {
      var by = {};
      Object.keys(j[0].characters || {}).forEach(function (n) { var c = j[0].characters[n]; if (c.cast_id) by[c.cast_id.replace(/^cast:/, "")] = c; });
      data = { chars: by, gc: j[1].garment_colours || {} };
      return data;
    }).catch(function (e) { failed = true; if (window.console) console.warn("N6 colours:", e && e.message ? e.message : e); return null; });
    return loading;
  }
  function keyOf(R, castId) { return (R.loc && R.loc.key ? R.loc.key + ":" : "") + R.id + "|" + castId; }
  // one picture, read once; the sampler of the material's own map (UV channel, wrapping, filters)
  function texture(url, old) {
    var T = texs[url];
    if (!T) {
      T = texs[url] = { t: null, p: null };
      T.p = new Promise(function (res) {
        new THREE.TextureLoader().load(base() + DIR + "colours/" + url, function (t) {
          t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
          // 📱 Memory saver: half the size each way (a quarter of the card's memory; the same colours)
          var im = t.image;
          if (im && im.width > 512 && LVS.MemSaver && LVS.MemSaver.on && LVS.MemSaver.on()) {
            var cv = document.createElement("canvas"); cv.width = im.width >> 1; cv.height = im.height >> 1;
            var cx = cv.getContext("2d"); if (cx) { cx.drawImage(im, 0, 0, cv.width, cv.height); t.image = cv; }
          }
          if (old) {
            ["wrapS", "wrapT", "magFilter", "minFilter", "anisotropy", "channel", "rotation", "matrixAutoUpdate"].forEach(function (k) { if (old[k] !== undefined) t[k] = old[k]; });
            ["offset", "repeat", "center"].forEach(function (k) { if (old[k] && t[k]) t[k].copy(old[k]); });
          } else t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.name = url; t.needsUpdate = true; T.t = t;
          if (!texs[url]) t.dispose();                       // (let go while it was on its way)
          res(t);
        }, undefined, function () { delete texs[url]; res(null); });
      });
    }
    return T;
  }
  function copyMat(m) {
    var n = m.clone();
    n.onBeforeCompile = m.onBeforeCompile;
    n.customProgramCacheKey = m.customProgramCacheKey;
    return n;
  }
  /* R wears rig, a body of cast castId (js/06d-population.js embody, each time: near and far file alike) */
  function wear(R, rig, castId) {
    if (!R || !rig || !rig.root || R.played || (LVS.Children && (LVS.Children.hasKidRole(R) || LVS.Children.kindIsChild(R.kind)))) return;   // 🛡 never a child's
    if (!data) { if (!failed) load().then(function () { if (data && R.rig === rig) wear(R, rig, castId); }); return; }
    var ch = data.chars[castId], gc = data.gc["cast:" + castId];
    if (!ch || !gc) return;
    var pk = picks(gc, keyOf(R, castId)), jobs = [];
    rig.root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      [].concat(o.material).forEach(function (m, i) {
        var f = m && fileFor(ch, m.name, pk);
        if (f && f !== "builtin") jobs.push({ o: o, i: i, name: m.name, url: f });
      });
    });
    var H = { rig: rig, cast: castId, picks: pk, urls: jobs.map(function (j) { return j.url; }) };
    holders.set(R, H);
    if (!timer) timer = setInterval(sweep, 4000);
    var put = function () {
      if (R.rig !== rig || holders.get(R) !== H) return;                 // (another body meanwhile)
      jobs.forEach(function (j) {
        var T = texs[j.url], arr = Array.isArray(j.o.material), m = arr ? j.o.material[j.i] : j.o.material;
        if (!T || !T.t || !m || m.name !== j.name || (m.userData && m.userData.n6col === j.url)) return;
        var n = copyMat(m); n.map = T.t; n.name = m.name; n.userData.n6col = j.url; n.needsUpdate = true;
        if (arr) { var a = j.o.material.slice(); a[j.i] = n; j.o.material = a; } else j.o.material = n;
      });
    };
    var wait = jobs.map(function (j) {
      var arr = Array.isArray(j.o.material), m = arr ? j.o.material[j.i] : j.o.material;
      var T = texture(j.url, m && m.map); return T.t ? null : T.p;
    }).filter(Boolean);
    if (!wait.length) put();                                             // (all read already: at once, no other colour first)
    else Promise.all(wait).then(put);
  }
  // pictures nobody wears any more leave the graphics card (never a file's own picture: only these are in texs)
  function sweep() {
    var used = {}, P = LVS.Population, all = new Set(P && P.everyone ? P.everyone() : []);
    holders.forEach(function (H, R) {
      // (still one of the people, in that body: or it is still drawn, played)
      if (!all.has(R) || (R.rig !== H.rig && !(H.rig.root && H.rig.root.parent))) { holders.delete(R); return; }
      H.urls.forEach(function (u) { used[u] = 1; });
    });
    Object.keys(texs).forEach(function (u) { if (!used[u] && texs[u].t) { texs[u].t.dispose(); delete texs[u]; } });
    if (!holders.size && timer) { clearInterval(timer); timer = 0; }
  }
  return {
    wear: wear, load: load, sweep: sweep,
    // what one person wears (tests): their picks and each garment's picture
    of: function (R) { var H = holders.get(R); return H && H.rig === R.rig ? { cast: H.cast, picks: H.picks, files: H.urls.slice() } : null; },
    // (mb: what the pictures take on the graphics card, with their mipmaps)
    stats: function () {
      var n = 0, px = 0;
      Object.keys(texs).forEach(function (u) { var t = texs[u].t; if (t) { n++; if (t.image) px += t.image.width * t.image.height; } });
      return { textures: n, reading: Object.keys(texs).length - n, people: holders.size, mb: +(px * 4 * 4 / 3 / 1048576).toFixed(1) };
    },
    _picks: picks, _fileFor: fileFor, _rand01: rand01
  };
})();
