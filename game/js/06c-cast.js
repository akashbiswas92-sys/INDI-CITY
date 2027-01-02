/* MODULE 6c: THE CAST — everyone you can be.

   🎭 3D characters: the hero, Zia, Ria, Anya and every model you load. They
   roam the city freely (no goals, no family, no plans). "Play" makes you
   that character; the one you leave roams on where you left them.

   ➕ Load 3D (.glb / .gltf / .fbx / .obj, from a file or a URL): a model that
   comes rigged (Mixamo, Meshy ...) keeps its own skeleton, skin weights and
   animations. The load window lists its animations: pick which replace the
   game's Idle, Walk, Run, Jump and Emote; the rest become the character's
   extra actions (🎬 Actions, on the fight pad). A model without a skeleton is
   auto-rigged (fix it later in 🎛 Studios → Re-Rig). Loaded characters are
   kept on the device (IndexedDB) and come back on the next visit.

   🏘 City residents: the families of the district (js/06d-population.js),
   who live by a daily routine. Tap one to see what they're doing, then:
     👁 Watch  the camera goes to them and follows their day.
     🎮 Play   you become them and live their day: a goal at the top of the
               screen (and a beam in the world) shows where to go next.
     🔁 Swap   they live their day in a 3D character's body (its rig, skin
               weights and animations); ↩ gives them their own body back.

   🚆 Two worlds: the home district, and the real places reached by train
   (js/03u-bharat.js), some with residents of their own (js/06dd-locals.js).
   Watch, Play and Approach take the train when the other one lives there, and
   then give a Promise. Every 3D character and every home resident belongs to
   the home district: the body you leave always goes back to ITS world, so
   nobody is ever left standing on a map that isn't loaded. */
LVS.Cast = (function () {
  var DEFS = [
    // heights in metres, including the hair bun (models are normalised to 1.75)
    { id: "zia", name: "Zia", file: "assets/zia.glb", height: 1.57, outfit: "Campus", at: [-12.2, 34], dir: -1 },
    { id: "ria", name: "Ria", file: "assets/ria.glb", height: 1.66, outfit: "Linen day", at: [12.0, 18], dir: 1 },
    { id: "anya", name: "Anya", file: "assets/anya.glb", height: 1.63, outfit: "Silk saree", at: [-12.0, -24], dir: 1, nails: true },
    // the game's own bodies with their full rig, 70+ clips and face keys (js/06t-women.js), bare: dressed
    // by the wardrobe, also as the city's people (js/06a-bodies.js castForm). Loaded when asked (they are
    // big). The women's hair styles all come along (💇 Hair Studio), the Male's hair and beard (parts).
    // Heights with the tallest of these (the model is sized to it)
    { id: "naina", name: "Naina", file: "assets/people/women/naina.glb", height: 1.66, outfit: "Linen day", at: [-12.2, 6], dir: -1, onDemand: true, women: true, bare: true },
    { id: "zara", name: "Zara", file: "assets/people/women/zara.glb", height: 1.54, outfit: "Campus", at: [12.0, -6], dir: 1, onDemand: true, women: true, bare: true },
    { id: "carol", name: "Carol", file: "assets/people/women/carol.glb", height: 1.60, outfit: "Cotton saree", at: [12.0, 6], dir: 1, onDemand: true, women: true, bare: true },
    { id: "male", name: "Male", file: "assets/people/men/male.glb", parts: ["assets/people/men/male_hair.glb", "assets/people/men/male_beard.glb"], height: 1.60,
      outfit: "Shirt & trousers", at: [-12.2, -6], dir: -1, onDemand: true, bare: true, sex: "m" },
    // 👪 six grown-ups who come in their own clothes (assets/people/n6, a full rig, 80+ clips and face
    // keys each). Loaded when asked, or after the first seconds of play when the city's people need them: they
    // are base bodies of some residents (js/06a-bodies.js GROUPS, 🎛 Studios → 👪 Citizens).
    // sex: who they are (the soft parts, how people speak of them); keepOn: their parts that always
    // stay on (the head under the pagri and the topi isn't made to be seen); shares: their parts that
    // only some of the residents wear (% of people, by the part's name; everything else: everyone)
    { id: "wteal", name: "Teal", file: "assets/people/n6/N6_Teal_game.glb", phone: "assets/people/n6/phone/N6_Teal_near.glb", far: "assets/people/n6/phone/N6_Teal_far.glb", height: 1.62, at: [12.0, 30], dir: 1, onDemand: true, bare: false, sex: "f",
      note: "teal tunic & jeans", mb: 39, shares: { Bracelet_Gold_R: 80, Earring_Stud_L: 85 } },
    { id: "wsaree", name: "Saree", file: "assets/people/n6/N6_Saree_game.glb", phone: "assets/people/n6/phone/N6_Saree_near.glb", far: "assets/people/n6/phone/N6_Saree_far.glb", height: 1.52, at: [-12.2, 44], dir: -1, onDemand: true, bare: false, sex: "f",
      note: "crimson silk saree", mb: 41, shares: { Acc_Choker_Pendant: 75, Acc_Back_Chain: 80, Acc_Earrings_Jhumka: 90, Acc_Maang_Tikka: 55, Acc_Bindi: 80, Acc_Bracelet_Gold: 85 } },
    { id: "wanarkali", name: "Anarkali", file: "assets/people/n6/N6_Anarkali_game.glb", phone: "assets/people/n6/phone/N6_Anarkali_near.glb", far: "assets/people/n6/phone/N6_Anarkali_far.glb", height: 1.56, at: [12.0, 42], dir: 1, onDemand: true, bare: false, sex: "f",
      note: "anarkali & churidar", mb: 39 },
    { id: "mpagri", name: "Pagri", file: "assets/people/n6/N6_Pagri_game.glb", phone: "assets/people/n6/phone/N6_Pagri_near.glb", far: "assets/people/n6/phone/N6_Pagri_far.glb", height: 1.60, at: [-12.2, 54], dir: -1, onDemand: true, bare: false, sex: "m",
      note: "pagri, kurta & dhoti", mb: 31, keepOn: ["Acc_Pagri_Beige"], shares: { Beard_Full: 85 } },
    { id: "mkurta", name: "Kurta", file: "assets/people/n6/N6_Kurta_game.glb", phone: "assets/people/n6/phone/N6_Kurta_near.glb", far: "assets/people/n6/phone/N6_Kurta_far.glb", height: 1.60, at: [12.0, 54], dir: 1, onDemand: true, bare: false, sex: "m",
      note: "an elder: white kurta, dhoti & Gandhi topi", mb: 25, keepOn: ["Acc_Gandhi_Topi_Cap"], shares: { Moustache_White: 85 } },
    { id: "mleather", name: "Leather", file: "assets/people/n6/N6_Leather_game.glb", phone: "assets/people/n6/phone/N6_Leather_near.glb", far: "assets/people/n6/phone/N6_Leather_far.glb", height: 1.60, at: [-12.2, 64], dir: -1, onDemand: true, bare: false, sex: "m",
      note: "leather jacket, henley & jeans", mb: 30, shares: { Beard_Moustache: 85, Beard_Stubble: 70, Beard_SoulPatch: 55, Watch_Steel: 70 } }
  ];
  // their hair styles all come with them; 💇 Hair Studio picks the one worn (a bun at first)
  var STYLES = ["bun", "ponytail", "open"];
  function wearStyle(src, id) {
    var c = null; try { c = JSON.parse(localStorage.getItem("lvs-hair-cast:" + id) || "null"); } catch (e) {}
    var want = (c && c.style) || "bun";
    src.traverse(function (o) { var q = o.isMesh && [].concat(o.material)[0]; if (q && q.userData.hairStyle) o.visible = q.userData.hairStyle === want; });
  }
  var st = null, recs = {}, order = [], active = "hero", btn = null, panel = null, started = false;
  var POP = function () { return LVS.Population && LVS.Population.ready && LVS.Population.ready() ? LVS.Population : null; };

  function base() { return location.origin + location.pathname.replace(/[^\/]*$/, ""); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }

  /* ---------------- 🚆 which world ---------------- */
  function world() { return LVS.Bharat && LVS.Bharat.current() || "home"; }
  function worldOf(R) { return R.loc ? R.loc.key : "home"; }       // a resident, or a family
  var homeAt = null, lastWorld = "home", pending = false, secOpen = {};
  // where you last stood in the home district (you came by train from there): those left behind wait there
  function homeSpot() {
    var q = homeAt || { x: -12.2, z: 34, yaw: 0 }, c = LVS.Physics.resolveCircle(q.x, q.z, 0.3, 0, 0);
    return { x: c.x, z: c.z, yaw: q.yaw };
  }
  function goTo(key) { return Promise.resolve(LVS.Bharat ? LVS.Bharat.go(key) : false).then(function () { return world() === key; }); }
  // one journey at a time; fn → a promise. false when one is under way or it came to nothing
  function trip(fn) {
    if (pending) { toast("One moment, still on the way…"); return false; }
    pending = true;
    return Promise.resolve().then(fn).catch(function (e) { if (window.console) console.warn("Cast:", e && e.message ? e.message : e); return false; })
      .then(function (ok) { pending = false; renderPanel(); return ok; });
  }
  function after(v, fn) { return v && v.then ? v.then(fn) : fn(v); }
  function farOr(R, x, z) { return worldOf(R) !== world() ? "🚆 by train" : Math.round(Math.hypot(x - st.player.x, z - st.player.z)) + " m"; }
  function followWorld() {
    var w = world(), p = st.player;
    if (w === "home" && !p.inVehicle && !p.swim && !p.ferry && p.onGround && !(LVS.Bharat && LVS.Bharat.busy())) { homeAt = homeAt || {}; homeAt.x = p.x; homeAt.z = p.z; homeAt.yaw = p.yaw; }
    if (w === lastWorld) return;
    lastWorld = w; var n = 0;
    Object.keys(recs).forEach(function (id) {       // a character who stood in the place that has gone: home with them
      var q = recs[id].ped; if (!q || !q.plKey || q.plKey === w) return;
      var h = homeSpot(), a = 1 + n++ * 1.3, c = LVS.Physics.resolveCircle(h.x + Math.sin(a) * 1.2, h.z + Math.cos(a) * 1.2, 0.3, 0, 0);
      q.plKey = null; q.x = c.x; q.z = c.z; q.vx = q.vz = 0; q.wd = null; q.bareGo = null;
      if (q.mesh) q.mesh.position.set(q.x, LVS.Physics.groundY(q.x, q.z), q.z);
    });
  }

  /* What makes a character the player's (st.player keeps these). */
  var KEYS = ["customSrc", "rig", "root", "joints", "extraBones", "coreImpact", "coreEdits", "restPose", "flipped"];
  function snapshot(p) { var s = {}; KEYS.forEach(function (k) { s[k] = p[k]; }); return s; }

  /* ---------------- 3D characters roam the city ---------------- */
  function makePed(rec, snap, x, z, yaw) {
    var p = rec.ped;
    if (!p) {
      p = rec.ped = { kind: "walk", dir: 1, spd: 1.2, phase: 0, r: 0.28, role: "adult", entryG: rec.def && rec.def.sex === "m" ? "m" : "f",
        cast: rec.id, castName: rec.name, animT: Math.random() * 3 };
      st.peds.push(p);
    }
    p.cast = rec.id; p.castName = rec.name;
    p.plKey = null;                     // the home district; set by load() for one loaded in a real place
    p.mind = null;                      // no goals: they just roam (see wander)
    p.mesh = snap.root; p.cust = snap; p.off = false;
    p.x = x; p.z = z; p.vx = 0; p.vz = 0; p.wd = null;
    p.dir = Math.cos(yaw) >= 0 ? 1 : -1;
    snap.root.position.set(x, LVS.Physics.groundY(x, z), z);
    snap.root.rotation.set(0, yaw, 0);
    snap.root.visible = true;
    if (!snap.root.parent) st.scene.add(snap.root);
    p.bareGo = null; p.dressT = 1.5 + Math.random() * 1.5;   // left bare (or in underwear)? in a moment they notice (dressLeftBodies)
    return p;
  }
  /* ---------------- left undressed after a swap ----------------
     A 3D character you stop playing, left with no clothes on (or only underwear), notices after a
     moment and reacts in character: shy ones are mortified and run home, bold ones shrug and stroll.
     Grown-ups who see them on the way say something (children don't). They put their clothes back
     on only once they're inside their home: the one they moved into (🏠 in their card), or else a
     home of their own the game gives them (the nearest empty house or flat, kept in
     lvs-cast-home-<id>). Bodies that came with their own clothes are left as they are. */
  var BARE = {
    shy:   { naked: ["Hai Ram! Where are my clothes?!", "Oh no, oh no! Don't look at me!", "Nobody look! I'm going home!"],
             undies: ["Oh no, I'm in my underwear!", "Don't look, don't look! I'm going home!"] },
    mid:   { naked: ["Arre! How did I come out like this? Home, quick.", "Wait… where are my clothes? I'm going home."],
             undies: ["Arre, I forgot to get dressed! Home, quickly.", "Underwear in the street? Home, now."] },
    bold:  { naked: ["What? It's hot today.", "Arre, never seen a body before? I'm going home anyway."],
             undies: ["Underwear is clothes too, na? …fine, I'll go and change.", "Oops. Well, I was going home anyway."] }
  };
  var DONE = { shy: ["Phew… much better. Nobody saw. I hope.", "Never again!"], mid: ["That's better.", "Ah, much better."], bold: ["Right, dressed. Happy now?", "There. Show's over."] };
  function pickL(a) { return a[Math.floor(Math.random() * a.length)]; }
  function bareKind(snap) {
    var src = snap && snap.customSrc; if (!src || !src.userData || !src.userData.baseBody || !LVS.Main.currentOutfit) return null;
    var o = LVS.Main.currentOutfit(src);
    if (!o) return "naked";
    return LVS.Brain && LVS.Brain.bareOutfit && LVS.Brain.bareOutfit(o) ? "undies" : null;
  }
  // how bold they are: their own, the same every time (0 shy … 1 bold)
  function boldOf(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return (h % 1000) / 1000; }
  function castHome(q) {
    var P = POP(); if (!P || !LVS.City || !LVS.City.places) return null;
    var L = LVS.City.places().filter(function (h) { return h.kind === "house" || h.kind === "flat"; });
    if (!L.length) return null;
    var key = "lvs-cast-home-" + q.cast, id = null; try { id = localStorage.getItem(key); } catch (e) {}
    var h = id && L.filter(function (x) { return x.id === id; })[0];
    if (!h) {
      var free = P.freeHomes ? P.freeHomes() : [], pool = free.length ? free : L;
      h = pool.slice().sort(function (a, b) { return Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z); })[0];
      try { localStorage.setItem(key, h.id); } catch (e) {}
    }
    return h;
  }
  /* The 3D characters walking about react too when they see someone undressed (a resident, or another
     3D character): by their own boldness, the same lines as everyone (js/06l-react.js LINES), a child
     with a child's lines. One at a time, and not again at the same person for 40 s. */
  var lookT = 0;
  function onlookers(S, k, t, L) {
    if (t - lookT < 1.6 || !L) return;
    var best = null, bd = 12;
    Object.keys(recs).forEach(function (id) {
      var o = recs[id].ped; if (!o || o.off || !o.cust || o.bareGo || (S.id === "cast-" + id)) return;
      var d = Math.hypot(o.x - S.x, o.z - S.z);
      if (d < bd && !(o.seenT && o.seenT[S.id] > t - 40)) { bd = d; best = o; }
    });
    if (!best) return;
    (best.seenT = best.seenT || {})[S.id] = t; lookT = t;
    var b = boldOf(best.cast), kid = best.role === "kid";
    var line = kid ? pickL(L.kid) : b > 0.8 ? pickL(L.laugh) : pickL(L.adult);
    sayQ(best, line);
    if (best.wd) { best.wd.wait = Math.max(best.wd.wait || 0, 2.5); best.wface = Math.atan2(S.x - best.x, S.z - best.z); best.wd.face = best.wface; }   // stop and look
  }
  // the way home: onto the footpath first if they're out in the road, then the residents' own street routes
  function routeHome(q, home) {
    var P = POP(), T = home.inside || home, b = home.building, door = b && b.door ? b.door : { x: home.x, z: home.z };
    // from wherever they are to their front door: a path found over the real walls (they may be out in
    // the road or on the seafront, off the residents' street network); then in, the residents' own way
    var out = gridPath(q.x, q.z, door.x, door.z) || [{ x: door.x, z: door.z }];
    var inside = P && P.approachPath ? P.approachPath(door.x, door.z, T) : [{ x: T.x, z: T.z }];
    return out.concat(inside);
  }
  /* A* on a 1 m grid over the physics colliders (8 ways), in a box around the two ends, then
     straightened (a point is dropped when the way past it is clear). null when there's no way. */
  function gridPath(ax, az, bx, bz) {
    var PH = LVS.Physics, M = 25, x0 = Math.floor(Math.min(ax, bx) - M), z0 = Math.floor(Math.min(az, bz) - M);
    var W = Math.ceil(Math.max(ax, bx) + M) - x0, H = Math.ceil(Math.max(az, bz) + M) - z0;
    if (W * H > 90000) return null;
    var free = new Int8Array(W * H).fill(-1);
    // the way from one cell centre to the next is clear too (walls are thinner than a cell)
    function between(i, j, i2, j2) {
      for (var u = 0.25; u < 1; u += 0.25) if (PH.resolveCircle(x0 + i + 0.5 + (i2 - i) * u, z0 + j + 0.5 + (j2 - j) * u, 0.3, 0, 0).hit) return false;
      return true;
    }
    function ok(i, j) { var k = j * W + i; if (free[k] < 0) free[k] = PH.resolveCircle(x0 + i + 0.5, z0 + j + 0.5, 0.32, 0, 0).hit ? 0 : 1; return free[k] === 1; }
    var si = Math.max(0, Math.min(W - 1, Math.floor(ax - x0))), sj = Math.max(0, Math.min(H - 1, Math.floor(az - z0)));
    var ti = Math.max(0, Math.min(W - 1, Math.floor(bx - x0))), tj = Math.max(0, Math.min(H - 1, Math.floor(bz - z0)));
    var g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), shut = new Uint8Array(W * H);
    var open = [sj * W + si]; g[sj * W + si] = 0; free[sj * W + si] = 1; free[tj * W + ti] = 1;     // the ends count as clear (a doorway)
    var D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]], goal = tj * W + ti, n = 0;
    function h(k) { return Math.hypot(k % W - ti, Math.floor(k / W) - tj); }
    while (open.length && n++ < 40000) {
      var bi = 0, bf = 1e9;
      for (var o = 0; o < open.length; o++) { var f = g[open[o]] + h(open[o]); if (f < bf) { bf = f; bi = o; } }
      var c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (c === goal) break;
      if (shut[c]) continue; shut[c] = 1;
      var ci = c % W, cj = Math.floor(c / W);
      for (var d = 0; d < 8; d++) {
        var ni = ci + D[d][0], nj = cj + D[d][1]; if (ni < 0 || nj < 0 || ni >= W || nj >= H || !ok(ni, nj)) continue;
        if (D[d][2] > 1 && (!ok(ci + D[d][0], cj) || !ok(ci, cj + D[d][1]))) continue;        // no cutting corners
        if (!between(ci, cj, ni, nj)) continue;                                                // a thin wall between two clear cells
        var k = nj * W + ni, ng = g[c] + D[d][2];
        if (ng < g[k]) { g[k] = ng; from[k] = c; open.push(k); }
      }
    }
    if (from[goal] < 0) return null;
    var cells = []; for (var k2 = goal; k2 >= 0 && k2 !== sj * W + si; k2 = from[k2]) cells.push(k2); cells.reverse();
    var pts = cells.map(function (k3) { return { x: x0 + k3 % W + 0.5, z: z0 + Math.floor(k3 / W) + 0.5 }; });
    pts[pts.length - 1] = { x: bx, z: bz };
    // straighten
    var outP = [], cur = { x: ax, z: az }, i2 = 0;
    function clear(a, b2) { var L = Math.hypot(b2.x - a.x, b2.z - a.z), n2 = Math.ceil(L / 0.5); for (var t = 1; t < n2; t++) { var u = t / n2; if (PH.resolveCircle(a.x + (b2.x - a.x) * u, a.z + (b2.z - a.z) * u, 0.3, 0, 0).hit) return false; } return true; }
    while (i2 < pts.length) {
      var far = i2; for (var j2 = pts.length - 1; j2 > i2; j2--) if (clear(cur, pts[j2])) { far = j2; break; }
      outP.push(pts[far]); cur = pts[far]; i2 = far + 1;
    }
    return outP;
  }
  function speaker(q) {
    var who = { id: "cast-" + q.cast, root: q.mesh, first: q.castName || "", name: q.castName || "", role: q.role || "adult" };
    Object.defineProperty(who, "x", { get: function () { return q.x; } });
    Object.defineProperty(who, "z", { get: function () { return q.z; } });
    Object.defineProperty(who, "y", { get: function () { return q.mesh ? q.mesh.position.y : 0; } });
    return who;
  }
  function sayQ(q, line) { if (LVS.Talk && LVS.Talk.shout) try { LVS.Talk.shout(q.spk || (q.spk = speaker(q)), line); } catch (e) {} }
  function dressLeftBodies(dt) {
    Object.keys(recs).forEach(function (k) {
      var q = recs[k].ped; if (!q || q.off || !q.cust) return;
      if (q.dressT !== undefined && q.dressT !== null) {              // just left: do they notice they're bare?
        q.dressT -= dt; if (q.dressT > 0) return;
        q.dressT = null;
        var kind = bareKind(q.cust); if (!kind) return;
        if (q.plKey) { LVS.Main.redressBody(q.cust); return; }        // in a real place: no home to run to, so dressed at once
        var home = castHome(q); if (!home) return;
        var b = boldOf(q.cast), mood = b > 0.7 ? "bold" : b < 0.35 ? "shy" : "mid";
        q.bareGo = { kind: kind, mood: mood, home: home, path: routeHome(q, home), i: 0, t: 0, spd0: q.spd, re: 0 };
        q.spd = mood === "shy" ? 3.4 : mood === "mid" ? 2.2 : 1.3;
        sayQ(q, pickL(BARE[mood][kind]));
        return;
      }
      var G = q.bareGo; if (!G) return;
      if (!bareKind(q.cust)) { q.bareGo = null; q.spd = G.spd0 || 1.2; return; }     // dressed some other way
      // everyone who sees them on the way reacts, in character, and remembers it (js/06l-react.js)
      var S = q.spk || (q.spk = speaker(q));
      if (LVS.React && LVS.React.witnessBare) try { LVS.React.witnessBare(S, G.kind); } catch (e) {}
      if (!G.noted && LVS.Brain && LVS.Brain.note) {
        G.noted = true;
        try { LVS.Brain.note("sight", S.name + " was out in the street " + (G.kind === "naked" ? "with no clothes on" : "in only underwear"), q.x, q.z, { r: 18 }); } catch (e) {}
      }
      // inside their home: get dressed, there and only there
      var hb = G.home.building, inB = LVS.City.buildingAt ? LVS.City.buildingAt(q.x, q.z) : null;
      if ((hb && inB === hb) || (!hb && Math.hypot(q.x - G.home.x, q.z - G.home.z) < 2)) {
        G.t += dt; q.vx = q.vz = 0;
        if (G.t < 2) return;
        var o = LVS.Main.redressBody && LVS.Main.redressBody(q.cust);
        q.bareGo = null; q.spd = G.spd0 || 1.2;
        if (o) {
          sayQ(q, pickL(DONE[G.mood]));
          if (q.wd) { q.wd.ax = q.x; q.wd.az = q.z; q.wd.lane = null; }         // they potter about at home a while
        }
      }
    });
  }
  // walking home along the street, then in at the door (wander() hands over to this)
  function goHome(p, dt) {
    var G = p.bareGo, pt = G.path[G.i];
    if (!pt) { p.vx = p.vz = 0; p.wface = p.wface || 0; return true; }
    var dx = pt.x - p.x, dz = pt.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.45) { G.i++; p.vx = p.vz = 0; return true; }
    G.stuckT = (G.stuckT || 0) + dt;
    if (G.stuckT > 2) {                                    // not getting any closer: work the way out again from here
      if (G.lastD !== undefined && G.lastD - d < 0.3) {
        if (G.re++ < 4) { G.path = routeHome(p, G.home); G.i = 0; }
        else { G.i++; G.re = 0; }                         // still stuck: try the next point on
      }
      G.lastD = d; G.stuckT = 0;
    }
    p.vx = dx / d * p.spd; p.vz = dz / d * p.spd; p.wface = Math.atan2(p.vx, p.vz);
    return true;
  }
  /* Free roaming: stroll to a spot nearby, stand a while, stroll on. On a
     seafront footpath they keep to it; anywhere else they wander around
     where they were left. Returns true (it moves them). */
  function wander(p, dt) {
    if (p.scene && p.scene.step) return p.scene.step(p, dt);      // 👥 in a scene: it places them (js/06x-scenes.js)
    if (p.bareGo) return goHome(p, dt);
    var w = p.wd;
    if (!w) {
      var lane = Math.abs(p.x + 12.2) < 3.5 ? -12.2 : (Math.abs(p.x - 12.0) < 3.5 ? 12.0 : null);
      w = p.wd = { lane: lane, ax: p.x, az: p.z, tx: p.x, tz: p.z, wait: 1 + Math.random() * 3, face: p.mesh ? p.mesh.rotation.y : 0 };
    }
    if (w.wait > 0) {
      w.wait -= dt; p.vx = p.vz = 0;
      if (w.wait <= 0) {
        if (w.lane !== null) { w.tx = w.lane + (Math.random() - 0.5) * 2.4; w.tz = Math.max(-160, Math.min(160, p.z + (Math.random() - 0.5) * 50)); }
        else { var a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 8; w.tx = w.ax + Math.sin(a) * r; w.tz = w.az + Math.cos(a) * r; }
        w.t0 = 0;
      }
    } else {
      var dx = w.tx - p.x, dz = w.tz - p.z, d = Math.hypot(dx, dz);
      w.t0 = (w.t0 || 0) + dt;
      if (d < 0.4 || w.t0 > 40) { w.wait = 2 + Math.random() * 7; p.vx = p.vz = 0; }
      else { p.vx = dx / d * p.spd; p.vz = dz / d * p.spd; w.face = Math.atan2(p.vx, p.vz); }
    }
    p.wface = w.face;
    return true;
  }
  /* Pedestrians call this for cast NPCs: the same animator as the player. */
  function animate(p, dt, moving, speed) {
    var c = p.cust;
    if (!c || !c.rig) return;
    var sf = p.scene && p.scene.frame ? p.scene.frame(p) : null;       // 👥 a scene's pose (js/06x-scenes.js)
    if (sf) { moving = !!sf.moving; speed = sf.speed || 1.2; }
    p.animT += dt * (moving ? Math.max(0.6, Math.min(1.5, speed / 1.3)) : 1);
    if (sf && sf.clip) LVS.Animator.update(c.rig, "pose", 0, c.restPose, sf.clip);
    else LVS.Animator.update(c.rig, moving ? (sf && speed > 2 ? "sprint" : "walk") : "idle", p.animT, c.restPose, null);
    // blinking and the odd smile, close to the player only
    var pl = LVS.State.state.player, m = p.mesh;
    if (LVS.Face && m && pl && (m.position.x - pl.x) * (m.position.x - pl.x) + (m.position.z - pl.z) * (m.position.z - pl.z) < 400) LVS.Face.updateNpc(c.rig, dt, p);
  }

  /* ---------------- the model's animations: which plays when ---------------- */
  function clipMapOf(id) { try { return JSON.parse(localStorage.getItem("lvs-clipmap-" + id) || "null"); } catch (e) { return null; } }
  function setClipMap(id, map) { try { localStorage.setItem("lvs-clipmap-" + id, JSON.stringify(map)); } catch (e) {} }
  function rigOf(id) {
    var r = recs[id]; if (!r) return null;
    if (id === active && !st.player.resident) return st.player.rig;
    if (r.ped && r.ped.cust) return r.ped.cust.rig;
    if (r.inResident && r.inResident.body) return r.inResident.body.rig;
    return null;
  }
  function srcOf(id) {
    var r = recs[id]; if (!r) return null;
    if (r.level === "far" || r.swapping === "far") return null;          // 📱 (wearing or going to its far file: the city's people wait for the near one)
    if (id === active && !st.player.resident) return st.player.customSrc;
    if (r.ped && r.ped.cust) return r.ped.cust.customSrc;
    if (r.inResident && r.inResident.body) return r.inResident.body.customSrc;
    return null;
  }

  /* ---------------- 📱 phone files (the six grown-ups, assets/people/n6/phone) ----------------
     With 📱 Memory saver on, a character with def.phone loads that file (the same character: every part,
     key, bone and clip, smaller pictures and its body cut by shape-key reach) and, with def.far, wears its far
     file from 22 m away instead of the simplified copy (js/06-pedestrians.js makeLod): the near one is let go then,
     and comes back from 16 m (never the played one, a resident, one in a scene or one the city's people wear
     near). Within 10 m a far one is not drawn until its near file is back. One of these files loads at a time;
     a near one (someone is close) goes ahead of them, nearest first, and may be read beside the one being read.
     📱 (G8) The city's people in its body wear its files too (js/06d-population.js levels), each file once in
     memory: whichever of them reads it first, the other takes a copy that shares all of it (swapTo, nearSrc, farSrc). */
  var PHONE = { jobs: [], run: 0, first: 0, n: 0, loads: 0, swaps: 0, log: [] }, FAR_AT = 22, NEAR_AT = 16, NEVER_FAR = 10, phoneT = 0;
  function phoneOn() { var off = false; try { off = localStorage.getItem("lvs-n6phone") === "off"; } catch (e) {} return !off && !!(LVS.MemSaver && LVS.MemSaver.on && LVS.MemSaver.on()); }
  function fileOf(def, level) { return phoneOn() && def.phone ? (level === "far" && def.far ? def.far : def.phone) : def.file; }
  // one file read at a time, in turn; near (a number: how far off the one who wants it is): ahead of the others, nearest
  // first, and read beside another one (never two near ones at once)
  function oneLoad(fn, near) {
    return new Promise(function (res, rej) {
      PHONE.jobs.push({ fn: fn, res: res, rej: rej, p: typeof near === "number" ? near : Infinity, n: PHONE.n++ });
      PHONE.jobs.sort(function (a, b) { return a.p - b.p || a.n - b.n; });
      nextLoad();
    });
  }
  function nextLoad() {
    for (var i = 0; i < PHONE.jobs.length; i++) { var first = PHONE.jobs[i].p < Infinity; if (first ? !PHONE.first : !PHONE.run) break; }
    if (i >= PHONE.jobs.length) return;
    var j = PHONE.jobs.splice(i, 1)[0];
    PHONE.run++; if (first) PHONE.first++;
    Promise.resolve().then(j.fn).then(j.res, j.rej).then(function () { PHONE.run--; if (first) PHONE.first--; nextLoad(); nextLoad(); });
  }
  function phoneFar(id) { var r = recs[id]; return !!(r && r.def && r.def.far && phoneOn() && r.level); }   // (js/06-pedestrians.js: no makeLod for it)
  // what the game keeps on a character's model (a phone file read for the city's people too: nearSrc, farSrc)
  function prepSrc(def, src) {
    if (def.bare !== false && !def.added) src.userData.baseBody = true;
    if (def.added && def.bare) src.userData.baseBody = true;
    src.userData.charId = def.id;
    if (def.fileName) { src.userData.fileName = def.fileName; src.userData.fileBytes = def.fileBytes || (def.buf && def.buf.byteLength) || 0; }   // ℹ your own file
    if (def.outfit) src.userData.defaultOutfit = def.outfit;
    src.userData.heroScale = def.height / 1.75;
    var na = src.userData.nativeAnim;
    if (na) na.clipMap = clipMapOf(def.id) || def.clipMap || null;
    return src;
  }
  function buildRec(def, src) {
    prepSrc(def, src);
    if (LVS.N6Bare) LVS.N6Bare.mark(src, def);      // 🧍 the six: bare, the wardrobe dresses them (js/06cb-n6bare.js; only the character: not in prepSrc)
    // the character's saved Rig Studio settings, or its own skeleton, or a fresh auto-rig
    var d = LVS.Main.buildSavedRig(src), rig = d.rig;
    rig._castDef = def;              // 🥻 whose body it is while it is dressed, before it joins the cast (js/00c-children.js sareeGrownUp)
    if (src.userData.n6Bare) rig._n6Bare = src.userData.n6Bare;     // 🧍 (its own parts off under the wardrobe's clothes: js/05b-wardrobe.js)
    LVS.Main.prepCustomRig(rig, d.joints, src);
    rig._charId = def.id;
    if (def.nails && LVS.Wardrobe.paintNails) LVS.Wardrobe.paintNails(rig);     // red polish on her toe and finger nails
    return { customSrc: src, rig: rig, root: rig.root, joints: d.joints, extraBones: d.extraBones, coreImpact: d.coreImpact,
      coreEdits: d.coreEdits, restPose: d.restPose, flipped: d.flipped };
  }
  // 📱 the same walker in the other file: what it wears (parts taken off, its look) goes along
  function swapTo(rec, level, d) {
    var def = rec.def; rec.swapping = level; PHONE.swaps++;
    var t0 = performance.now();
    var P = LVS.Population, shared = P && P.levelSrc ? P.levelSrc(def.id, level) : null;      // (📱 G8: the file the city's people have, shared)
    return (rec.swapP = (shared || oneLoad(function () { PHONE.loads++; return LVS.Character.loadFromUrl(base() + fileOf(def, level)); }, level === "near" ? d || 0 : null)).then(function (src) {
      var q = rec.ped;
      if (recs[def.id] !== rec || !q || q.off || !q.cust || !canFar(rec.id) && level === "far") { if (!shared) LVS.Character.disposeObject(src); return false; }
      var snap = buildRec(def, src), old = q.cust, a = old.rig.skinnedMeshes || [], b = snap.rig.skinnedMeshes || [];
      var nShared = P && P.shareInto ? P.shareInto(def.id, snap.rig, level) : 0;
      if (a.length === b.length) b.forEach(function (m, i) { if ((m.userData.meshName || "") === (a[i].userData.meshName || "")) m.visible = a[i].visible; });
      if (snap.rig._n6Bare && LVS.N6Bare) LVS.N6Bare.sync(snap.rig);     // 🧍 bare in either file: the same parts off, Outfit_Fit 0 (js/06cb-n6bare.js)
      if (old.rig._lkLook) snap.rig._lkLook = old.rig._lkLook;
      var x = q.x, z = q.z, yaw = q.mesh ? q.mesh.rotation.y : 0, vis = q.mesh ? q.mesh.visible : true;
      if (q.mesh && q.mesh.parent) q.mesh.parent.remove(q.mesh);
      var dT = q.dressT; makePed(rec, snap, x, z, yaw); q.dressT = dT;
      q.mesh.visible = vis; q.lodFar = q.shd = q.farHid = undefined;
      rec.level = level;
      LVS.Character.disposeObject(old.root);
      if (old.customSrc && old.customSrc !== st.player.customSrc) LVS.Character.disposeObject(old.customSrc);
      dropDrawnLists();
      PHONE.log.push({ id: def.id, level: level, ms: Math.round(performance.now() - t0), t: Math.round(playT), shared: !!shared, meshes: nShared });
      return true;
    }).catch(function (e) { if (window.console) console.warn("📱 " + def.name + " " + level + " file:", e && e.message); return false; })
      .then(function (r) { rec.swapping = null; rec.swapP = null; return r; }));
  }
  // (📱 G8: while the city's people in its body wear its near file, it does too: one copy of it, shared)
  function canFar(id) { var r = recs[id]; return !!(r && r.ped && !r.ped.off && !needed(id) && !heldByPeople(id) && !r.ped.scene); }
  function phoneFocus() { return st.focus || st.player; }
  // 📱 (G8) its file at a level for the city's people (js/06d-population.js): the one it wears (they take a copy that shares
  // all of it), the one it is changing into once it has it, else read for them (one phone file at a time: the near one first)
  // (d: how far off the nearest of them who wants it is)
  function levelFile(id, level, d) {
    var r = recs[id]; if (!r || !r.def || !r.def.far || !r.level) return Promise.reject(new Error("no " + level + " file for " + id));
    if (r.swapping === level && r.swapP) return r.swapP.then(function () { return levelFile(id, level, d); });
    if (r.level === level && r.ped && r.ped.cust) return Promise.resolve(r.ped.cust.customSrc);
    return oneLoad(function () { PHONE.loads++; return LVS.Character.loadFromUrl(base() + fileOf(r.def, level)).then(function (src) { return prepSrc(r.def, src); }); }, level === "near" ? d || 0 : null);
  }
  // every 0.5 s: who wears which file
  function phoneLevels(dt) {
    if ((phoneT -= dt) > 0) return;
    phoneT = 0.5; PHONE.ticks = (PHONE.ticks || 0) + 1;
    if (!phoneOn()) return;
    var fx = phoneFocus().x, fz = phoneFocus().z;
    Object.keys(recs).forEach(function (id) {
      var r = recs[id], q = r.ped; if (!r.def || !r.def.far || !r.level || !q || q.off || !q.mesh) return;
      var d = Math.hypot(q.x - fx, q.z - fz);
      if (r.level === "far" && d < NEVER_FAR && q.mesh.visible) { q.mesh.visible = false; r.hidFar = true; }       // (never a far one close up)
      if (r.level === "near" && r.hidFar) { q.mesh.visible = true; r.hidFar = false; }
      if (r.swapping || r.holdLevel) return;
      if (r.level === "near") { r.farT = d > FAR_AT && canFar(id) ? (r.farT || 0) + 0.5 : 0; if (r.farT >= 3) { r.farT = 0; swapTo(r, "far"); } }
      else if (r.level === "far" && (d < NEAR_AT || !canFar(id))) swapTo(r, "near", d);
    });
  }
  function setLevel(id, level, hold) { var r = recs[id]; if (!r || !r.level) return Promise.resolve(false); r.holdLevel = !!hold; return r.level === level ? Promise.resolve(true) : swapTo(r, level); }   // (tests)

  /* ---------------- loading characters ---------------- */
  function load(def) {
    var phone = !def.src && !def.buf && !def.women && !def.parts && fileOf(def, "near") !== def.file;
    var got = def.src ? Promise.resolve(def.src) : def.buf ? loadBuf(def)
      : def.women ? LVS.Character.loadParts(base() + def.file, STYLES.map(function (k) { return base() + def.file.replace(/\.glb$/, "_hair_" + k + ".glb"); }), STYLES)
        .then(function (src) { wearStyle(src, def.id); return src; })
      : def.parts ? LVS.Character.loadParts(base() + def.file, def.parts.map(function (u) { return base() + u; }))
      : phone ? oneLoad(function () { PHONE.loads++; return LVS.Character.loadFromUrl(base() + fileOf(def, "near")); })
      : LVS.Character.loadFromUrl(base() + def.file);
    return got.then(function (src) {
      var snap = buildRec(def, src), rig = snap.rig;
      var rec = recs[def.id] = { id: def.id, name: def.name, def: def, added: !!def.added, level: phone ? "near" : null };
      if (order.indexOf(def.id) < 0) order.push(def.id);
      st.scene.add(rig.root);
      if (parked[def.id]) { rec.ped = parked[def.id]; delete parked[def.id]; }      // 📉 back after being let go (below): where they were
      var la = lastAt[def.id] && lastAt[def.id].w === "home" ? lastAt[def.id] : null;
      makePed(rec, snap, la ? la.x : def.at[0], la ? la.z : def.at[1], la ? la.yaw : def.dir > 0 ? 0 : Math.PI).plKey = def.plKey && def.plKey === world() ? def.plKey : null;
      reapplySwaps();
      renderPanel();
      return rec;
    });
  }
  function loadBuf(def) {
    var file = new File([def.buf], def.fileName || (def.id + ".glb"));
    var url = URL.createObjectURL(file);
    return LVS.Character.loadFile({ file: file, blobUrl: url }).finally(function () { URL.revokeObjectURL(url); });
  }
  function makeId() { return "c" + Date.now().toString(36); }
  function dbOpen() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("no IndexedDB"));
      var r = indexedDB.open("lvs-cast", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("chars", { keyPath: "id" }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function dbDo(mode, fn) {
    return dbOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction("chars", mode), os = tx.objectStore("chars"), out = fn(os);
        tx.oncomplete = function () { res(out && out.result); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  // a spot a few metres ahead of the player
  function aheadOfPlayer() { var p = st.player, a = p.yaw || 0; return [p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5]; }
  /* A model read by the load window joins the city (and is saved). */
  function addLoaded(src, o) {
    var def = { id: makeId(), name: o.name || "Guest", height: o.height || 1.7, bare: !!o.bare, outfit: o.bare ? "Street denim" : null,
      at: aheadOfPlayer(), plKey: world() === "home" ? null : world(), dir: 1, added: true, src: src, clipMap: o.clipMap || null, fileName: o.fileName, fileBytes: o.buf ? o.buf.byteLength : 0 };
    if (o.clipMap) setClipMap(def.id, o.clipMap);
    return load(def).then(function (rec) {
      if (LVS.SkillKit) { try { LVS.SkillKit.fromModel(o.buf, rec, o.fileName, def.name); } catch (e) { /* a bad pack never stops the model */ } }     // 🎯 skills inside the model (glTF extras.lvsSkills)
      if (o.buf) dbDo("readwrite", function (os) { return os.put({ id: def.id, name: def.name, height: def.height, bare: def.bare, fileName: o.fileName, buf: o.buf, clipMap: o.clipMap || null }); })
        .catch(function () { toast("Couldn't save " + def.name + " for next time", 2200); });
      return rec;
    });
  }
  // kept for other modules: add a file straight away, with the guessed clips
  function addCharacter(file, name, height, bare) {
    if (!file) return Promise.reject(new Error("no file"));
    return file.arrayBuffer().then(function (buf) {
      return loadBuf({ buf: buf, fileName: file.name }).then(function (src) {
        return addLoaded(src, { name: name, height: height, bare: bare, buf: buf, fileName: file.name });
      });
    });
  }
  // 📉 A body that leaves the city leaves the JS memory too: the renderer keeps, for each scene it drew,
  // a list of what it drew last. The small scenes for pictures (🎒 a part's picture, a body's picture in
  // Citizens) and the studios are drawn now and then, so their lists still hold that body (its meshes,
  // materials and, through them, the whole model) until they are drawn again. Fresh lists are made on
  // the next frame.
  function dropDrawnLists() { if (st && st.renderer && st.renderer.renderLists) st.renderer.renderLists.dispose(); }
  function removeCharacter(id) {
    var r = recs[id];
    if (!r || !r.added || id === active) return;
    if (r.inResident) unswap(r.inResident);
    var gone = r.ped && r.ped.cust;
    if (r.ped) { if (r.ped.mesh && r.ped.mesh.parent) r.ped.mesh.parent.remove(r.ped.mesh); r.ped.off = true; r.ped.cust = null; r.ped.mesh = null; }
    // 📉 its body, clothes and textures leave the graphics card too (what others still wear stays)
    if (gone) {
      if (gone.root && gone.root.parent) gone.root.parent.remove(gone.root);
      LVS.Character.disposeObject(gone.root);
      if (gone.customSrc && gone.customSrc !== st.player.customSrc) LVS.Character.disposeObject(gone.customSrc);
    }
    dropDrawnLists();
    delete recs[id]; order = order.filter(function (o) { return o !== id; });
    ["lvs-outfit-name-", "lvs-rig-", "lvs-outfit-name-custom-", "lvs-clipmap-"].forEach(function (k) { localStorage.removeItem(k + id); });
    dbDo("readwrite", function (os) { return os.delete(id); }).catch(function () {});
    renderPanel();
  }
  function loadSaved() {
    return dbDo("readonly", function (os) { return os.getAll(); }).then(function (list) {
      return (list || []).reduce(function (chain, c, k) {
        return chain.then(function () {
          return load({ id: c.id, name: c.name, height: c.height, bare: c.bare, outfit: c.bare ? "Street denim" : null,
            at: [-12.2 + (k % 2) * 24.2, -60 + k * 9], dir: 1, added: true, buf: c.buf, fileName: c.fileName, clipMap: c.clipMap });
        }).catch(function (e) { if (window.console) console.warn("Cast: saved " + c.name + " failed:", e && e.message ? e.message : e); });
      }, Promise.resolve());
    }).catch(function () {});
  }

  /* Starts once the hero is rigged, so the cast never slows her down. */
  var pendingLoad = null;
  function start(state) {
    if (started) return;
    started = true; st = state;
    recs.hero = { id: "hero", name: "Hero" };
    order.push("hero");
    var wait = setInterval(function () {
      var p = st.player;
      if (!(p.customSrc && p.rig && !p.rig.isProcedural && p.joints && st.peds)) return;
      clearInterval(wait);
      makeButton();
      if (pendingLoad) { var pl = pendingLoad; pendingLoad = null; openLoad(pl); }
      DEFS.forEach(function (def) { status[def.id] = def.onDemand ? "ondemand" : "waiting"; });
      DEFS.reduce(function (chain, def) {
        return def.onDemand ? chain : chain.then(function () { return tryLoad(def); });
      }, Promise.resolve()).then(loadSaved).then(function () {
        var want = localStorage.getItem("lvs-active-char");
        if (want && want.indexOf("res:") === 0) {
          var tries = 0, wt = setInterval(function () {
            var P = POP(); if (!P && ++tries < 240) return;
            var R = P && residentById(want.slice(4));
            if (R && R.loc && st.appMode !== "game" && active === "hero") return;       // someone of a real place: the train goes once the game is on
            clearInterval(wt); if (active !== "hero") return;                            // you have picked somebody else meanwhile
            if (R && (R.root || R.loc)) playResident(R, true);
          }, 500);
        } else if (want && want !== "hero" && recs[want] && recs[want].ped) playAs(want, true);
      });
    }, 500);
  }
  // each built-in cast member's state, shown in the panel until she arrives
  var status = {};
  function tryLoad(def, asked) {
    if (def.onDemand) { if (asked) makeRoom(def.id); touch(def.id); }      // 📉 you asked for them: another may go (below)
    status[def.id] = "loading"; renderPanel();
    return load(def).then(function () { delete status[def.id]; touch(def.id); renderPanel(); }).catch(function (e) {
      var tg = e && e.target, msg = e && e.message ? e.message
        : tg && tg.status ? "download failed (HTTP " + tg.status + ")" : "download failed (network)";
      status[def.id] = "failed: " + msg.slice(0, 60);
      if (window.console) console.warn("Cast: " + def.name + " failed to load:", msg);
      renderPanel();
    });
  }

  /* 👪 one of the game's own characters loaded when asked (Teal, Pagri …) for the city's people:
     js/06d-population.js makes some residents' bodies from it. One at a time, after the first seconds of play
     (BRING_AFTER, game time), never before the cast has started (after the hero), never again once it failed
     (its Retry is in the panel); until then those people keep the bodies they had (js/06d-population.js). → Promise(rec) */
  var bringQ = Promise.resolve(), bringing = {}, playT = 0, BRING_AFTER = 15;   // (s of play first: the city's start isn't slowed by them)
  function defOf(id) { return DEFS.filter(function (d) { return d.id === id; })[0] || null; }
  function canBring(id) { var d = defOf(id); return !!(d && d.onDemand && !recs[id] && (status[id] === "ondemand" || status[id] === "loading") && room(id)); }
  function bring(id) {
    if (recs[id]) return Promise.resolve(recs[id]);
    if (!canBring(id)) return Promise.reject(new Error(id + " can't be loaded now"));
    if (!bringing[id]) {
      var job = bringing[id] = bringQ.then(function () {
        if (recs[id] || playT >= BRING_AFTER) return null;
        return new Promise(function (res) { var t = setInterval(function () { if (recs[id] || playT >= BRING_AFTER) { clearInterval(t); res(); } }, 500); });
      }).then(function () {
        if (recs[id]) return null;
        if (status[id] === "ondemand") return room(id) ? tryLoad(defOf(id)) : null;      // (📉 no room left meanwhile: they keep the bodies they have)
        return new Promise(function (res) { var t = setInterval(function () { if (recs[id] || status[id] !== "loading") { clearInterval(t); res(); } }, 500); });   // (already on its way: Load in the panel)
      }).then(function () { delete bringing[id]; if (!recs[id]) throw new Error(defOf(id).name + " didn't load"); return recs[id]; });
      bringQ = job.catch(function () {});
    }
    return bringing[id];
  }

  /* ---------------- 📉 how many of the big ones stay loaded ----------------
     The characters loaded when asked are big (a full rig, 80+ clips, hundreds of shape keys). With
     📱 Memory saver on (phones) at most LVS.MemSaver.keep() of them stay loaded, counting those the
     city's people wear as a body (js/06d-population.js). One nobody needs is let go:
     - when you load another (Load, a scene): the one used longest ago goes first;
     - else, while there are too many, one that has been out of sight for a while.
     Never the one you play, one living as a resident (🔁 Swap, 🏠 Move in), one in a scene. The
     people in its body change, out of sight, to the body their line gives, and get it back when
     there is room again (bring, after a while). It comes back when asked, where it was, as it was
     (its outfit, rig and hair are kept on the device). */
  var used = {}, goneAt = {}, parked = {}, lastAt = {}, trimT = 0, AGAIN_AFTER = 90;
  function keepMax() { return LVS.MemSaver && LVS.MemSaver.keep ? LVS.MemSaver.keep() : Infinity; }
  function touch(id) { used[id] = playT; }
  function heldByPeople(id) { var P = LVS.Population; return !!(P && P.castHeld && P.castHeld(id)); }
  // the big ones in memory now (loaded, loading, or made into the city's people's bodies; not those only asked for)
  function bigOnes() { return DEFS.filter(function (d) { return d.onDemand && (recs[d.id] || status[d.id] === "loading" || heldByPeople(d.id)); }).map(function (d) { return d.id; }); }
  function room(id) {
    var L = bigOnes(); if (L.indexOf(id) >= 0) return true;
    if (goneAt[id] !== undefined && playT - goneAt[id] < AGAIN_AFTER) return false;     // (just let go: not straight back)
    return L.length < keepMax();
  }
  // one that must stay
  function needed(id) {
    var r = recs[id]; if (status[id] === "loading") return true;
    if (!r) return false;
    return (id === active && !st.player.resident) || !!r.inResident || !!(r.ped && r.ped.scene);
  }
  function seen(id) {
    var q = recs[id] && recs[id].ped, c = st.camera && st.camera.position, P = LVS.Population;
    if (q && !q.off && q.mesh && c && (q.plKey || "home") === world() && Math.hypot(q.x - c.x, q.z - c.z) < 60) return true;
    return !!(P && P.castSeen && P.castSeen(id));
  }
  // let one go: its roaming body and model leave memory and the graphics card; the people in it change back
  function letGo(id, say) {
    if (needed(id)) return false;
    var r = recs[id], P = LVS.Population, out = P && P.letGoCast ? P.letGoCast(id) : true;
    goneAt[id] = playT;
    if (!r) return out;
    var q = r.ped, gone = q && q.cust;
    if (q) {
      lastAt[id] = { x: q.x, z: q.z, yaw: q.mesh ? q.mesh.rotation.y : 0, w: q.plKey || "home" };
      if (q.mesh && q.mesh.parent) q.mesh.parent.remove(q.mesh);
      q.off = true; q.cust = null; q.mesh = null; q.wd = null; q.bareGo = null; q.lodFar = q.shd = q.farHid = undefined;
      parked[id] = q;                     // (the same walker comes back with them)
    }
    if (gone) {
      if (gone.root && gone.root.parent) gone.root.parent.remove(gone.root);
      LVS.Character.disposeObject(gone.root);
      if (gone.customSrc && gone.customSrc !== st.player.customSrc) LVS.Character.disposeObject(gone.customSrc);
    }
    delete recs[id]; order = order.filter(function (o) { return o !== id; });
    status[id] = "ondemand";
    dropDrawnLists();
    if (say) toast("📱 " + r.name + " stepped out to save memory (👥 Cast → Load brings them back)", 2600);
    renderPanel();
    return out;
  }
  function oldestFirst(L) { return L.filter(function (id) { return !needed(id); }).sort(function (a, b) { return (used[a] || 0) - (used[b] || 0); }); }
  // you asked for one: room for it
  function makeRoom(id) {
    var max = keepMax(), L = bigOnes().filter(function (x) { return x !== id; });
    while (L.length >= max) {
      var c = oldestFirst(L)[0]; if (!c) return;
      letGo(c, true);
      L = L.filter(function (x) { return x !== c; });
    }
  }
  // every few seconds: who is still needed, and one let go while there are too many
  function trim(dt) {
    if ((trimT -= dt) > 0 || !st) return;
    trimT = 3;
    DEFS.forEach(function (d) { if (d.onDemand && (recs[d.id] || heldByPeople(d.id)) && (needed(d.id) || seen(d.id))) touch(d.id); });
    var L = bigOnes(); if (L.length <= keepMax()) return;
    var C = oldestFirst(L).filter(function (id) { return playT - (used[id] || 0) > 20; });
    for (var i = 0; i < C.length; i++) { var loaded = !!recs[C[i]]; if (letGo(C[i], false) || loaded) return; }   // (one whose people can't change yet: the next)
  }

  /* ---------------- who you play ---------------- */
  /* the body you're in goes back to its life, in its own world: a 3D character roams, a resident resumes their day
     (someone of a real place by the clock, wherever the train took you as them) */
  function leaveCurrent() {
    var p = st.player, R = p.resident, P = LVS.Population;
    if (R) {
      var here = world() === worldOf(R), at = here || R.loc ? p : homeSpot();
      R.played = false; p.resident = null;
      if (here || !R.loc) { R.x = at.x; R.z = at.z; R.yaw = at.yaw; }
      if (R.loc && here) R.y = R.floorY = p.y;
      if (R.loc && !here) R.hidden = true;                                  // their place isn't there: js/06dd-locals.js puts the body away
      if (!R.loc && !here && LVS.City) R.inside = LVS.City.buildingAt(R.x, R.z);
      R.face = null; R.goalAct = null; R.goalDone = false; R.goalFar = false;
      if (R.root) { R.root.rotation.set(0, R.yaw, 0); if (R.loc && !here) R.root.visible = false; }
      if (P) { P.release(R); R.act = null; P.begin(R, P.wanted(R, P.hourNow()), !!R.loc && !here); }
      if (R.loc && R.body && bareKind(R.body)) P.redress(R);                // nobody of a real place goes about undressed
      showGoal(null);
      return;
    }
    var from = recs[active] || (recs[active] = { id: active, name: active }), q = world() === "home" ? p : homeSpot();
    makePed(from, snapshot(p), q.x, q.z, q.yaw);
  }
  function canSwitch() {
    var p = st.player;
    if (p.inVehicle) { toast("Get out of the vehicle first"); return false; }
    if (!(p.rig && !p.rig.isProcedural)) return false;
    return true;
  }
  // true / false, or a promise of it when it takes the train
  function playAs(id, quiet) {
    var to = recs[id], w = to && to.ped && to.ped.plKey || "home";
    if (world() === w || !to || !to.ped || to.ped.off || !to.ped.cust || to.inResident) return pending ? (toast("One moment, still on the way…"), false) : playAsNow(id, quiet);
    if (!canSwitch()) return false;
    return trip(function () { return goTo(w).then(function (ok) { return ok && playAsNow(id, quiet); }); });
  }
  function playAsNow(id, quiet) {
    var p = st.player, to = recs[id];
    if (!to || (id === active && !p.resident)) return false;
    if (to.inResident) { toast(to.name + " is living as " + to.inResident.first + " now: give " + to.inResident.first + " their own body back first", 2600); return false; }
    if (!to.ped || to.ped.off || !to.ped.cust) return false;
    if (!canSwitch()) return false;
    stopWatch();
    leaveCurrent();
    var tp = to.ped, take = tp.cust;
    if (LVS.Pedestrians.fullDetail) LVS.Pedestrians.fullDetail(tp);           // you play them close up
    tp.off = true; tp.cust = null; tp.mesh = null; tp.plKey = null;
    p.x = tp.x; p.z = tp.z; p.y = LVS.Physics.groundY(p.x, p.z); p.vy = 0; p.onGround = true;
    p.yaw = take.root.rotation.y;
    KEYS.forEach(function (k) { p[k] = take[k]; });
    p.humanRig = null;
    p.root.position.set(p.x, p.y, p.z);
    active = id;
    localStorage.setItem("lvs-active-char", id);
    LVS.Main.playerChanged();
    renderPanel();
    if (!quiet) toast("You are now " + to.name, 1800);
    return true;
  }
  /* Become a resident and live their day. true / false at once, or a promise of it: someone of a real place is
     fetched first (the train, their body, the way to where they are: LVS.Locals.bring), and from a real place
     somebody of home is reached by the train back. Nothing about you changes until they are there. */
  function playResident(R, quiet) {
    if (pending) { toast("One moment, still on the way…"); return false; }
    if (!R || R.played || !LVS.Population) return false;
    if (!R.loc && world() === "home") return playNow(R, quiet);
    if (!R.loc && !R.root) { toast(R.first + " hasn't arrived in the city yet"); return false; }
    if (!canSwitch()) return false;
    if (!R.loc) return trip(function () { return goTo("home").then(function (ok) { return ok && playNow(R, quiet); }); });
    return trip(function () {
      LVS.Locals.touch(R);
      return LVS.Locals.bring(R).then(function (at) {
        if (!at || !R.root) { if (world() === R.plKey) toast("Couldn't get to " + R.first + " just now. Try again in a moment", 2600); return false; }
        return playNow(R, quiet, at);
      });
    });
  }
  // at: where to stand (real places); at home, where they are
  function playNow(R, quiet, at) {
    var p = st.player, P = LVS.Population;
    if (!R || R.played || !P) return false;
    if (!R.root) { toast(R.first + " hasn't arrived in the city yet"); return false; }
    if (!canSwitch()) return false;
    stopWatch();
    leaveCurrent();
    P.release(R);
    R.undressed = false;                                  // (their own body stays as it is; a shared one is dressed)
    R.played = true; R.state = "stay"; R.path = []; R.talk = null; R.goalAct = null; R.goalDone = false;
    if (at) { p.swim = null; p.x = R.x = at.x; p.z = R.z = at.z; p.y = R.y = R.floorY = at.y; p.lv = 0; p.yaw = at.yaw === undefined ? R.yaw : at.yaw; R.hidden = false; st.camYaw = p.yaw + Math.PI; }
    else { p.x = R.x; p.z = R.z; p.y = LVS.Physics.groundY(p.x, p.z); p.yaw = R.yaw; }
    p.vy = 0; p.onGround = true;
    if (R.body) {
      KEYS.forEach(function (k) { p[k] = R.body[k]; });
    } else {
      var K = P.kindOf(R.kind);
      p.customSrc = null; p.rig = R.rig; p.root = R.root; p.joints = K.joints;
      p.extraBones = []; p.coreImpact = {}; p.coreEdits = {}; p.restPose = K.restPose || {}; p.flipped = false;
    }
    p.root.visible = true; p.root.rotation.set(0, p.yaw, 0); if (at) p.root.position.set(p.x, p.y, p.z);
    p.root.traverse(function (o) { if (o.isMesh || o.isSkinnedMesh) o.castShadow = true; });
    p.humanRig = null; p.resident = R;
    active = "res:" + R.id;
    localStorage.setItem("lvs-active-char", active);
    LVS.Main.playerChanged();
    renderPanel();
    if (!quiet) story(R);
    // 🤖 with an AI brain: who they are and what they mean to do today
    if (LVS.Brain && LVS.Brain.on()) LVS.Brain.meet(R).then(function (pl) {
      if (p.resident !== R || !R.brain) return;
      toast("🤖 " + R.first + ": " + R.brain.traits.slice(0, 3).join(", ") + (pl && pl.intention ? ". Today: " + pl.intention : ""), 6000);
    });
    goalT = 0;
    return true;
  }

  /* ---------------- residents: watch, swap ---------------- */
  var watchEl = null;
  function watch(R) {
    if (!R || R.played) return false;
    if (worldOf(R) === world()) return watchNow(R);
    return trip(function () { stopWatch(); return goTo(worldOf(R)).then(function (ok) { return ok && !R.played && watchNow(R); }); });      // 🚆 there first
  }
  // what the camera looks at: them, or (a real place) their street door while they can't be shown
  function lookAt(R) { return R.loc ? LVS.Locals.viewOf(R) : { x: R.x, y: R.y || 0, z: R.z, wait: false }; }
  function watchNow(R) {
    var v = lookAt(R); if (R.loc) LVS.Locals.touch(R);
    st.watch = R; st.focus = { x: v.x, z: v.z, y: v.y };
    watchFrom = { x: st.player.x, z: st.player.z };
    if (!watchEl) {
      watchEl = document.createElement("div"); watchEl.id = "watch-pill";
      // low at the bottom middle, between the stick and the buttons: out of the way of the view
      watchEl.style.cssText = "position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);transform:translateX(-50%);z-index:2001;display:none;" +
        "background:rgba(18,16,28,0.72);color:#fff;border:1px solid rgba(255,255,255,0.16);border-radius:14px;padding:4px 6px 4px 10px;font:11px system-ui;max-width:min(420px,44vw);align-items:center;gap:6px;";
      document.body.appendChild(watchEl);
      watchEl.addEventListener("click", function (e) {
        var b = e.target.closest("[data-w]"); if (!b) return;
        if (b.dataset.w === "stop") stopWatch();
        if (b.dataset.w === "play" && st.watch) playResident(st.watch);
      });
    }
    watchEl.style.display = "flex";
    if (panel) panel.style.display = "none";
    toast("👁 Watching " + R.name + " — move to stop", 2000);
    return true;
  }
  var watchFrom = null;
  /* 🚶 your character walks to R (along the footpaths, in at their door), and stops beside them.
     Any move of yours takes the controls back. */
  function approach(R) {
    var p = st.player;
    if (p.inVehicle) { toast("Get out of the vehicle first"); return; }
    if (R.played) return;
    if (worldOf(R) !== world()) { trip(function () { return goTo(worldOf(R)).then(function (ok) { if (ok && !R.played) approach(R); return ok; }); }); return; }
    stopWatch();
    st.autoWalk = { R: R, pts: null, i: 0, t: 0, stuck: 0, lx: p.x, lz: p.z, plan: 0 };
    toast("🚶 Walking to " + R.first + " — move to take over", 2200);
  }
  // instructor mode moves your unseen self along with the one you watch: that isn't "you moved"
  function followed(x, z) { if (watchFrom) { watchFrom.x = x; watchFrom.z = z; } }
  function stopWatch() {
    if (!st || !st.watch) return;
    st.watch = null; st.focus = null;
    if (watchEl) watchEl.style.display = "none";
  }
  function residentById(id) { var P = LVS.Population; return P ? P.everyone().filter(function (R) { return R.id === id; })[0] : null; }
  // the resident you play takes on whatever body they have now
  function syncPlayedBody(R) {
    var p = st.player, P = POP(); if (!P || p.resident !== R) return;
    if (R.body) KEYS.forEach(function (k) { p[k] = R.body[k]; });
    else {
      var K = P.kindOf(R.kind);
      p.customSrc = null; p.rig = R.rig; p.root = R.root; p.joints = K.joints;
      p.extraBones = []; p.coreImpact = {}; p.coreEdits = {}; p.restPose = K.restPose || {}; p.flipped = false;
    }
    p.root.visible = true; p.root.position.set(p.x, p.y, p.z); p.root.rotation.set(0, p.yaw, 0);
    p.humanRig = null; R.playClips = null;
    LVS.Main.playerChanged();
  }
  /* 🧍 the six grown-ups, bare (js/06cb-n6bare.js): 🛡 a child never lives in such a body (js/00c-children.js
     childPerson, the careful check), and it isn't made bare while a child lives in it */
  function kidBare(R, id) { return !!(R && LVS.N6Bare && LVS.N6Bare.on(id) && LVS.Children.childPerson(R)); }
  // its bodies now: the one roaming, the one you play, the one a resident lives in
  function snapsOf(id) {
    var r = recs[id], out = []; if (!r) return out;
    var add = function (s) { if (s && s.rig && s.customSrc && out.indexOf(s) < 0) out.push(s); };
    if (r.ped && r.ped.cust) add(r.ped.cust);
    if (id === active && !st.player.resident && st.player.rig && st.player.customSrc) add(snapshot(st.player));
    if (r.inResident && r.inResident.body) add(r.inResident.body);
    return out;
  }
  function setBare(id, v) {
    var N = LVS.N6Bare, r = recs[id], def = r ? r.def : DEFS.filter(function (d) { return d.id === id; })[0];
    if (!N || !def || !N.known(id)) return false;
    if (v && r && r.inResident && LVS.Children.childPerson(r.inResident)) { toast("🛡 A child lives in " + def.name + "'s body: it stays dressed", 2600); return false; }
    if (!N.save(id, !!v)) return false;
    snapsOf(id).forEach(function (s) {
      N.mark(s.customSrc, def);
      if (v) {
        s.rig._n6Bare = id;
        var o = LVS.Main.currentOutfit(s.customSrc);
        try { if (o) LVS.Wardrobe.dress(s.rig, s.joints, o); else LVS.Wardrobe.removeCloth(s.rig); } catch (e) { if (window.console) console.warn("🧍 " + def.name + ":", e.message); }
      } else {
        N.clear(s.rig);
        var o2 = LVS.Main.currentOutfit(s.customSrc);       // (as before: its own clothes, or the outfit put on over them)
        try { if (o2) LVS.Wardrobe.dress(s.rig, s.joints, o2); else LVS.Wardrobe.removeCloth(s.rig); } catch (e) { if (window.console) console.warn("🧍 " + def.name + ":", e.message); }
      }
    });
    if (LVS.Main.playerChanged && id === active && !st.player.resident) LVS.Main.playerChanged();
    renderPanel();
    toast(v ? "🧍 " + def.name + ": bare body, the wardrobe dresses them" : "🧍 " + def.name + ": in their own clothes again", 2200);
    return true;
  }
  /* Swap from the picker: any 3D character. The one you play: you go on
     as the resident, in that body. One living in another resident: it
     moves over. */
  function swapFromPicker(R, id) {
    var p = st.player, rec = recs[id]; if (!R || !rec) return false;
    if (rec.inResident === R) return true;
    if (kidBare(R, id)) { toast("🛡 A child doesn't live in " + rec.name + "'s bare body", 2400); return false; }
    if (id === active && !p.resident) {
      return after(playResident(R, true), function (ok) { return ok ? swap(R, id) : false; });
    }
    if (rec.inResident) unswap(rec.inResident, true);
    return swap(R, id);
  }
  function swap(R, id, restoring) {
    var rec = recs[id], P = LVS.Population;
    if (!R || !rec || !P) return false;
    if (kidBare(R, id)) { if (!restoring) toast("🛡 A child doesn't live in " + rec.name + "'s bare body", 2400); return false; }
    if (!rec.ped || rec.ped.off || !rec.ped.cust) { toast(rec.name + " isn't free right now"); return false; }
    if (R.loc && !R.root) { if (!restoring) toast(R.first + " isn't here in person yet: 👁 Watch or 🎮 Play them first", 2600); return false; }
    if (R.bodyOf) unswap(R, true);
    var snap = rec.ped.cust;
    if (LVS.Pedestrians.fullDetail) LVS.Pedestrians.fullDetail(rec.ped);      // a resident lives in it now
    rec.ped.off = true; rec.ped.cust = null; rec.ped.mesh = null;
    rec.inResident = R; R.bodyOf = id;
    if (R.loc && bareKind(snap)) LVS.Main.redressBody(snap);         // nobody of a real place goes about undressed
    P.setBody(R, snap);
    if (R.loc && !R.played) { snap.root.position.set(R.x, R.floorY || 0, R.z); snap.root.visible = !R.hidden; }
    syncPlayedBody(R);
    if (restoring) return true;
    saveSwaps(); renderPanel();
    toast(R.first + " now lives in " + rec.name + "'s body", 2000);
    return true;
  }
  function unswap(R, quiet) {
    var P = LVS.Population;
    if (!R || !R.bodyOf || !P) return false;
    var snap = P.restoreBody(R), rec = recs[R.bodyOf];
    R.bodyOf = null;
    if (rec) { rec.inResident = null; var q = !R.loc && world() === "home" ? { x: R.x + 0.8, z: R.z, yaw: R.yaw } : homeSpot(); makePed(rec, snap, q.x, q.z, q.yaw); }
    syncPlayedBody(R);
    if (!quiet) { saveSwaps(); renderPanel(); toast(R.first + " has their own body back"); }
    return true;
  }
  function saveSwaps() {
    var m = {}; order.forEach(function (id) { var r = recs[id]; if (r && r.inResident) m[r.inResident.id] = id; });
    try { localStorage.setItem("lvs-swaps", JSON.stringify(m)); } catch (e) {}
  }
  // swaps from the last visit, once both the resident and the character are here
  /* ---------------- a resident's own body ----------------
     Residents of a kind share one body, so studios, the wardrobe and the
     Rig Studio first give the resident you play a copy of their own
     (js/06d-population.js personalize). It stays theirs, also while they
     live on their own, and comes back on the next visit (lvs-res-own). */
  function OWN() { try { return JSON.parse(localStorage.getItem("lvs-res-own") || "[]"); } catch (e) { return []; } }
  function setOWN(l) { try { localStorage.setItem("lvs-res-own", JSON.stringify(l)); } catch (e) {} }
  function giveOwnBody(R, quiet) {
    var P = POP(); if (!P || !R || R.personal || !R.root) return !!(R && R.personal);
    var snap = P.personalize(R); if (!snap) { if (!quiet) toast("Couldn't make " + R.first + "'s own body"); return false; }
    var p = st.player, playing = p.resident === R;
    if (!R.bodyOf) {                       // (under a swap it waits until the swap ends)
      var old = R.root;
      snap.root.position.copy(old.position); snap.root.rotation.copy(old.rotation);
      P.setBody(R, snap);
      if (playing) {
        KEYS.forEach(function (k) { p[k] = snap[k]; });
        p.root.visible = true; p.root.position.set(p.x, p.y, p.z); p.root.rotation.set(0, p.yaw, 0);
        p.humanRig = null;
        LVS.Main.playerChanged();
      }
    }
    var l = OWN(); if (l.indexOf(R.id) < 0) { l.push(R.id); setOWN(l); }
    if (LVS.Editor && LVS.Editor.reapply) LVS.Editor.reapply("res" + R.id);
    if (!quiet) { toast("✨ " + R.first + " now has a body of their own: edits change only them", 2600); renderPanel(); }
    return true;
  }
  function needsOwnBody() { var R = st && st.player.resident; return !!(R && !R.body); }
  function ensureOwnBody(then) {
    var R = st.player.resident;
    if (!R || R.body) { if (then) then(); return; }
    toast("Making " + R.first + "'s own body…", 1500);
    setTimeout(function () { if (giveOwnBody(R) && then) then(); }, 60);   // let the toast show first
  }
  function forgetOwn(R) {
    var P = POP(); if (!P || !R || !R.personal || R.played || R.bodyOf) return;
    var snap = R.personal; R.personal = null;
    if (R.body === snap) P.restoreBody(R);
    if (snap.root.parent) snap.root.parent.remove(snap.root);
    LVS.Character.disposeObject(snap.root); dropDrawnLists();
    var id = "res-" + R.id;
    ["lvs-rig-" + id, "lvs-outfit-name-" + id, "lvs-look-" + id].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    setOWN(OWN().filter(function (x) { return x !== R.id; }));
    toast(R.first + " is back in the shared body and clothes"); renderPanel();
  }
  // after the Rig Studio rebuilds the body of the resident you play
  function playerRebuilt() {
    if (!st) return;                       // (the first install, before the cast starts)
    var p = st.player, R = p.resident; if (!R || !R.body) return;
    KEYS.forEach(function (k) { R.body[k] = p[k]; });
    R.rig = p.rig; R.root = p.root; R.clips = {}; R.playClips = null;
    R.meshes = []; p.root.traverse(function (o) { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.frustumCulled = false; R.meshes.push(o); } });
  }
  function reapplyOwn() {
    var left = 0;
    OWN().forEach(function (rid) {
      var R = residentById(rid); if (!R) return;
      if (R.personal) return;
      if (!R.root) { left++; return; }
      giveOwnBody(R, true);
    });
    return !left;
  }

  function reapplySwaps() {
    var P = POP(); if (!P) return false;
    var m; try { m = JSON.parse(localStorage.getItem("lvs-swaps") || "{}"); } catch (e) { m = {}; }
    var left = 0;
    Object.keys(m).forEach(function (rid) {
      var R = residentById(rid), rec = recs[m[rid]];
      if (!R || R.bodyOf || R.played) return;
      if (R.loc && !R.root) { left++; return; }                          // when they next have a body
      if (OWN().indexOf(rid) >= 0 && !R.personal) { left++; return; }     // their own body first
      if (!rec || !R.root || !rec.ped || !rec.ped.cust || rec.ped.off) { left++; return; }
      swap(R, m[rid], true);
    });
    return !left;
  }

  /* ---------------- living a resident's day: goals ---------------- */
  var GOAL = { sleep: "Go to bed", nap: "Have a nap", bath: "Have a bath", wash: "Wash up", cook: "Cook for the family", eat: "Eat with the family",
    tv: "Relax at home", study: "Do your homework", idle: "Be at home", school: "Go to school", park: "Take a walk in the park", play: "Play in the park" };
  // the same for someone of a real place: their own words for their work, the place's own for the walk
  var GOAL_LOC = { play: "Go out and play", errand: "Go to the market", visit: "Visit friends" };
  function goalLoc(R, a) {
    if (a === "work") return "Go to work: " + (R.job.place.label || R.job.what);
    if (a === "school") { var sc = LVS.Locals.placesFor(R).filter(function (q) { return q.kind === "school"; })[0]; return "Go to " + (sc ? sc.label : "school"); }
    if (a === "park") return "Take a walk " + R.loc.walk;
    return GOAL_LOC[a] || GOAL[a] || "Be at home";
  }
  function goalText(R) {
    var a = R.goalAct;
    if (R.loc) return goalLoc(R, a);
    if (a === "work" && R.job.veh !== undefined) return "Go to work: " + (R.job.place.label || "the car");
    if (a === "work") return "Go to work: " + (R.job.kind === "shopkeeper" ? (R.job.place.label || "the shop") : R.job.kind === "doctor" ? "the hospital" : R.job.kind === "teacher" ? "the school" : "the police station");
    if (a === "visit" && R.then && R.then.friend) return "Visit the " + R.then.friend.surname + " family";
    if (a === "errand" && R.then && R.then.shop) return "Shopping at " + (R.then.shop.label || "a shop");
    return GOAL[a] || "Be at home";
  }
  function hhmm(h) { h = ((h % 24) + 24) % 24; var m = Math.round(h * 60), hh = Math.floor(m / 60) % 24, mm = m % 60; return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm; }
  function nextChange(R, h) {
    var P = LVS.Population, now = P.wanted(R, h);
    for (var k = 1; k <= 288; k++) { var hh = h + k / 12, w = P.wanted(R, hh % 24); if (w !== now) return { at: hh, act: w }; }
    return null;
  }
  function story(R) {
    var fam = R.family.members.filter(function (m) { return m !== R; }).map(function (m) { return m.first; });
    var job = R.job ? (R.job.kind === "shopkeeper" ? "You mind " + (R.job.place.label || "a shop") + ". " : "You work as a " + R.job.kind + ". ") :
      R.role === "kid" ? "You go to the school down the road. " : R.role === "elder" ? "You've lived here longer than anyone. " : "";
    if (R.loc) job = R.job ? "Your work: " + LVS.Locals.jobText(R) + ". " : R.role === "kid" ? "You go to school nearby. " : R.role === "elder" ? "You've lived here longer than anyone. " : "";
    toast("🎮 You are " + R.name + ". " + job + "Home: " + (R.family.home.label || "the " + R.family.surname + "s'") +
      (fam.length ? ", with " + fam.join(", ") : "") + ". Follow the 🎯 goals through your day.", 6500);
  }
  var goalEl = null, beam = null, goalT = 0;
  function showGoal(html) {
    if (!goalEl) {
      goalEl = document.createElement("div"); goalEl.id = "goal-pill";
      goalEl.style.cssText = "position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 118px);transform:translateX(-50%);z-index:1500;pointer-events:none;" +
        "background:rgba(18,16,28,0.88);color:#fff;border:1px solid rgba(255,210,122,0.55);border-radius:14px;padding:6px 12px;font:600 12px system-ui;max-width:88vw;text-align:center;display:none;";
      document.body.appendChild(goalEl);
    }
    goalEl.style.display = html ? "block" : "none";
    if (html) goalEl.innerHTML = html;
    if (beam) beam.visible = false;
  }
  function placeBeam(x, z, y) {
    if (!beam) {
      beam = new THREE.Group();
      var mat = new THREE.MeshBasicMaterial({ color: 0xffc04d, transparent: true, opacity: 0.35, depthWrite: false });
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6, 12, 1, true), mat); col.position.y = 3;
      var ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 28), new THREE.MeshBasicMaterial({ color: 0xffc04d, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
      beam.add(col); beam.add(ring); beam.renderOrder = 5;
      st.scene.add(beam);
    }
    beam.position.set(x, y === undefined ? LVS.Physics.groundY(x, z) : y, z);
    beam.visible = true;
  }
  function updateGoal(dt) {
    var p = st.player, R = p.resident, P = LVS.Population;
    if (!R || !P) return;
    goalT -= dt;
    var h = P.hourNow();
    if (world() !== worldOf(R)) {                    // you took the train as them: their day is there
      R.goalAct = null; R.goalDone = false; R.dest = null;
      if (goalT <= 0) { goalT = 0.5; showGoal("🚆 " + esc(R.first) + "'s day is in " + esc(R.loc ? R.loc.title : "Mumbai Bayfront") + ": take the train there (🇮🇳 India)"); }
      return;
    }
    if (goalT <= 0) {
      goalT = 0.5;
      var want = P.wanted(R, h);
      if (want !== R.goalAct) {
        R.goalAct = want; R.goalDone = false;
        R.x = p.x; R.z = p.z;
        P.begin(R, want, false);
        R.state = "stay"; R.path = [];
        R.x = p.x; R.z = p.z;
        if (R.loc) R.dest = LVS.Locals.goal(R, p) || null;
        R.goalFar = R.dest ? Math.hypot(R.dest.x - p.x, R.dest.z - p.z) > 3 : false;
        toast("🎯 " + goalText(R), 2200);
      } else if (R.loc && !R.goalDone) R.dest = LVS.Locals.goal(R, p) || null;      // the next point of the way: a door, the stairs, the spot
    }
    var d = R.dest, dist = d ? Math.hypot(d.x - p.x, d.z - p.z) : 0;
    if (d && !R.goalDone && dist < 1.4 && !d.leg && (!R.loc || Math.abs(d.y - p.y) < 1.2)) {      // (not from the storey below)
      R.goalDone = true;
      R.x = p.x; R.z = p.z; if (R.loc) R.y = R.floorY = p.y;
      P.arrive(R);
      // settle on the spot: the chair, the bed, the counter
      if (R.pose || R.lie) { p.x = R.x; p.z = R.z; if (R.loc) p.y = R.floorY; if (R.face !== null && R.face !== undefined) p.yaw = R.face; }
      R.x = p.x; R.z = p.z;
      if (R.goalFar) {           // a real trip pays
        st.cash = (st.cash || 0) + 15;
        var cp = LVS.State.$("cash-pill"); if (cp) cp.textContent = "$" + st.cash.toLocaleString();
        toast("✅ " + (R.doing || "Done") + "  +$15", 2000);
      }
    }
    var nx = nextChange(R, h), next = "";
    if (nx) { var keep = R.goalAct; R.goalAct = nx.act; next = " · " + hhmm(nx.at) + ": " + goalText(R).toLowerCase(); R.goalAct = keep; }
    if (R.goalDone || !d) { showGoal("✅ " + esc(R.first) + ": " + esc(R.doing || goalText(R)) + '<span style="opacity:.7;font-weight:400">' + next + "</span>"); }
    else {
      // which way, seen from the camera
      var cam = st.camera, fx = 0, fz = -1;
      if (cam) { var e = cam.matrixWorld.elements; fx = -e[8]; fz = -e[10]; }
      var ang = Math.atan2(d.x - p.x, d.z - p.z) - Math.atan2(fx, fz);
      var arrows = ["⬆", "↗", "➡", "↘", "⬇", "↙", "⬅", "↖"], k = Math.round(-ang / (Math.PI / 4));
      showGoal("🎯 " + P.clockText() + " · " + esc(goalText(R)) + " · " + Math.round(dist) + " m " + arrows[((k % 8) + 8) % 8]);
      placeBeam(d.x, d.z, R.loc ? d.y : undefined);
    }
  }
  /* While you live a resident's day: the pose of what you're doing once you
     get there (sitting at the table, at the counter, asleep ...). */
  function playerPose(moving) {
    var p = st.player, R = p.resident;
    if (!R || !R.goalDone || moving || !R.dest) return null;
    if (Math.hypot(R.x - p.x, R.z - p.z) > 0.6) return null;
    var clips = LVS.Population.poseFor(R, p.rig);
    return clips || R.lie ? { clips: clips, lie: R.lie || 0 } : null;
  }

  function update(dt) {
    if (!st) return;
    playT += Math.min(dt || 0, 0.25);
    followWorld();
    trim(dt || 0);
    phoneLevels(dt || 0);
    dressLeftBodies(dt);
    if (st.watch) {
      var R = st.watch, p = st.player;
      // you moving takes you off them (🎓 unseen, only your own input counts: nothing else can move you)
      var moved = st.instructor ? !!(st.joyX || st.joyY || ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].some(function (k) { return st.keys[k]; }))
        : !!(watchFrom && Math.hypot(p.x - watchFrom.x, p.z - watchFrom.z) > 0.3);
      if (R.played || R.gone || moved || p.inVehicle || worldOf(R) !== world()) stopWatch();
      else {
        var v = lookAt(R);
        st.focus.x = v.x; st.focus.z = v.z; st.focus.y = v.y || LVS.Physics.groundY(v.x, v.z);
        if (watchEl && (!watchEl._t || st.elapsed - watchEl._t > 0.5)) {
          watchEl._t = st.elapsed;
          var txt = watchEl.querySelector("[data-txt]");
          if (!txt) {
            watchEl.innerHTML = '<span data-txt style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span>' +
              '<button type="button" data-w="play" style="' + BTN + 'background:linear-gradient(90deg,#ff3e8a,#ff8a3d);border:none">🎮 Play</button>' +
              '<button type="button" data-w="stop" style="' + BTN + '">✕</button>';
            txt = watchEl.querySelector("[data-txt]");
          }
          var line = '👁 <b>' + esc(R.name) + '</b> · <span style="opacity:.8">' + esc(R.doing) + (v.wait && !R.hosp ? ' · ' + (R.inside && R.inside.label ? esc(R.inside.label) + ' · ' : '') + 'going in…' : '') + '</span>';
          if (txt.innerHTML !== line) txt.innerHTML = line;
        }
      }
    }
    updateGoal(dt);
  }

  /* ---------------- the load window ---------------- */
  var SLOT_ICON = { idle: "🧍", walk: "🚶", sprint: "🏃", jump: "🦘", emote: "💃" };
  var loadState = null;      // { stage, name, src, buf, fileName, err, map, height, bare }
  function openLoad(arg) {
    if (!started || !btn) { pendingLoad = arg; toast("The city is loading… your character comes next", 2200); return; }
    if (loadState && loadState.src && !loadState.done) LVS.Character.disposeObject(loadState.src);
    var fileName = arg.file ? arg.file.name : String(arg.url || "").split("?")[0].split("/").pop() || "model.glb";
    loadState = { stage: "reading", fileName: fileName, name: fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 20), height: 1.7, bare: false };
    showPanel(); renderPanel();
    var ls = loadState;
    var bufP = arg.file ? arg.file.arrayBuffer() : fetch(arg.url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); });
    bufP.then(function (buf) {
      ls.buf = buf;
      return loadBuf({ buf: buf, fileName: fileName });
    }).then(function (src) {
      if (loadState !== ls) { LVS.Character.disposeObject(src); return; }
      ls.src = src; ls.stage = "ready";
      var na = src.userData.nativeAnim;
      ls.map = {};
      if (na) {
        var g = LVS.NativeAnim.guess(na);
        LVS.NativeAnim.SLOTS.forEach(function (sl) { ls.map[sl[0]] = g[sl[0]] || ""; });
        ls.joints = LVS.NativeAnim.joints(na, false);
      }
      ls.pad = LVS.FightPad ? LVS.FightPad.guess(na ? na.clips : []) : null;     // 🎮 A B X Y
      renderPanel();
    }).catch(function (e) {
      if (loadState !== ls) return;
      ls.stage = "error"; ls.err = (e && e.message) || String(e); renderPanel();
    }).finally(function () {
      try { if (arg.blobUrl) URL.revokeObjectURL(arg.blobUrl); } catch (e) {}
      try { if (arg.inputEl) arg.inputEl.value = ""; } catch (e) {}
    });
  }
  function readLoadForm() {
    var ls = loadState; if (!ls || !panel) return;
    var n = panel.querySelector("#ld-name"), h = panel.querySelector("#ld-h"), b = panel.querySelector("#ld-bare");
    if (n) ls.name = n.value.trim().slice(0, 20) || ls.name;
    if (h) ls.height = Math.max(0.5, Math.min(2.4, parseFloat(h.value) || 1.7));
    if (b) ls.bare = b.checked;
    readClipForm(ls.map);
    if (ls.pad && LVS.FightPad) LVS.FightPad.read(panel, ls.pad);
  }
  function readClipForm(map) {
    if (!panel || !map) return;
    Array.prototype.forEach.call(panel.querySelectorAll("select[data-slot]"), function (sel) { map[sel.dataset.slot] = sel.value; });
  }
  function finishLoad(andPlay) {
    readLoadForm();
    var ls = loadState; if (!ls || !ls.src) return;
    ls.stage = "adding"; renderPanel();
    addLoaded(ls.src, { name: ls.name, height: ls.height, bare: ls.bare, clipMap: ls.src.userData.nativeAnim ? ls.map : null, buf: ls.buf, fileName: ls.fileName })
      .then(function (rec) {
        if (ls.pad && LVS.FightPad) LVS.FightPad.save(rec.id, ls.pad);
        if (LVS.Inventory) LVS.Inventory.loaded(rec.id);      // 🎒 its parts that aren't the body: clothes, shoes, hair … (js/05h-inventory.js)
        ls.done = true; loadState = null;
        toast(rec.name + " is in the city", 2000);
        if (andPlay) { playAs(rec.id); if (panel) panel.style.display = "none"; }
        renderPanel();
      }).catch(function (e) { ls.stage = "error"; ls.err = (e && e.message) || String(e); renderPanel(); });
  }
  function cancelLoad() {
    if (loadState && loadState.src && !loadState.done) LVS.Character.disposeObject(loadState.src);
    loadState = null; renderPanel();
  }
  // the slot selectors: Idle, Walk, Run, Jump, Emote -> one of the model's clips or the game's own
  function clipTable(na, map) {
    var h = '<div style="margin:6px 0 2px;font-weight:700">🎞 Animations (' + na.clips.length + ')</div>' +
      '<div style="opacity:.7;font-size:11px;margin-bottom:4px">Pick which of the model\'s animations replace the game\'s own. The rest become extra actions (🎬 on the fight pad); any of them can also go on a fight button below.</div>';
    LVS.NativeAnim.SLOTS.forEach(function (sl) {
      h += '<label style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="width:62px">' + SLOT_ICON[sl[0]] + ' ' + sl[1] + '</span>' +
        '<select data-slot="' + sl[0] + '" style="flex:1;min-width:0;padding:5px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:#24202f;color:#fff;font:12px system-ui">' +
        '<option value="">— the game\'s own —</option>' +
        na.clips.map(function (c) { return '<option value="' + esc(c.name) + '"' + (map[sl[0]] === c.name ? " selected" : "") + '>' + esc(c.name) + ' (' + c.duration.toFixed(1) + 's)</option>'; }).join("") +
        '</select></label>';
    });
    var used = {}; Object.keys(map).forEach(function (k) { if (map[k]) used[map[k]] = 1; });
    var ex = na.clips.filter(function (c) { return !used[c.name]; });
    h += '<div style="font-size:11px;margin-top:4px;opacity:.85">🎬 Extra actions: ' + (ex.length ? ex.map(function (c) { return esc(c.name); }).join(", ") : "none") + '</div>';
    return h;
  }
  function loadView() {
    var ls = loadState, inp = 'style="width:100%;box-sizing:border-box;margin:3px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:#24202f;color:#fff;font:12px system-ui"';
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:15px">➕ New 3D character</b>' +
      '<button type="button" data-c="ld-cancel" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>' +
      '<div style="opacity:.75;font-size:11px;margin-bottom:6px">' + esc(ls.fileName) + '</div>';
    if (ls.stage === "reading") return h + '<div style="padding:16px 0;text-align:center">⏳ Reading the model…</div>';
    if (ls.stage === "error") return h + '<div style="color:#ff9a9a;margin:8px 0">⚠ ' + esc(ls.err) + '</div>' + bigBtn("ld-cancel", "Close", "#444");
    if (ls.stage === "adding") return h + '<div style="padding:16px 0;text-align:center">⏳ Rigging and dressing…</div>';
    var na = ls.src.userData.nativeAnim;
    h += '<div style="background:rgba(255,255,255,.06);border-radius:10px;padding:7px 9px;margin-bottom:6px;font-size:12px">' +
      (na && ls.joints ? "✅ Rigged model: its own skeleton (" + na.bones.length + " bones" + (na.skelName ? ", 📚 “" + esc(na.skelName) + "”" : "") + ") and skin weights are used as they are." +
        (na.clips.length ? " " + na.clips.length + " animation" + (na.clips.length > 1 ? "s" : "") + "." : " No animations in the file: the game's own are used.")
        : ls.src.userData.nativeRaw ? "🦴 It has a skeleton (" + ls.src.userData.nativeRaw.bones.length + " bones), but the game can't tell which bone is which: it will be auto-rigged for now. Add it, then show the game its bones in 🎛 Studios → Re-Rig → 🗺 Map bones."
        : "🦴 No skeleton the game can read: it will be auto-rigged. Fix bones and weights any time in 🎛 Studios → Re-Rig.") + '</div>';
    h += '<input id="ld-name" placeholder="Name" maxlength="20" value="' + esc(ls.name) + '" ' + inp + '>' +
      '<label style="display:flex;align-items:center;gap:6px;font-size:12px;margin:3px 0">Height <input id="ld-h" type="number" min="0.5" max="2.4" step="0.01" value="' + ls.height.toFixed(2) + '" style="width:72px;padding:4px;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:#24202f;color:#fff"> m</label>' +
      '<label style="display:flex;align-items:center;gap:6px;font-size:12px;margin:3px 0"><input id="ld-bare" type="checkbox"' + (ls.bare ? " checked" : "") + '> Bare body: the wardrobe dresses them</label>';
    if (na && na.clips.length) h += clipTable(na, ls.map);
    if (ls.pad && LVS.FightPad) h += LVS.FightPad.table(na ? na.clips : [], ls.pad);
    h += '<div style="display:flex;gap:6px;margin-top:10px">' + bigBtn("ld-add", "Add to the city", "#5ce1ff", "#111") + bigBtn("ld-play", "Add & play", "linear-gradient(90deg,#ff3e8a,#ff8a3d)") + '</div>';
    return h;
  }
  function bigBtn(c, label, bg, col) {
    return '<button type="button" data-c="' + c + '" style="flex:1;padding:9px;border-radius:14px;border:none;background:' + bg + ';color:' + (col || "#fff") + ';font:700 12px system-ui;cursor:pointer">' + label + '</button>';
  }
  // the animations of a character already in the city
  var animFor = null;
  function animView() {
    var id = animFor, src = srcOf(id), na = src && src.userData.nativeAnim;
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:15px">🎞 ' + esc(recs[id] ? recs[id].name : "") + '\'s animations</b>' +
      '<button type="button" data-c="an-close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>';
    var AS = LVS.AnimSet ? '<div style="font-weight:700;margin:2px 0">🎞 When you play ' + esc(recs[id] ? recs[id].name : "them") + '</div>' + LVS.AnimSet.view("cast:" + id, BTN) +
      '<div style="border-top:1px solid rgba(255,255,255,.15);margin:10px 0 6px"></div>' : '';
    h += AS;
    if (!na || !na.clips.length) return h + '<div style="opacity:.8;font-size:12px">This character has no animations of its own (its own clip slots and fight buttons need some).</div>';
    h += '<div style="font-weight:700;margin:2px 0 4px">🦴 Its own clips: slots and fight buttons</div>';
    var map = animFor && animMap ? animMap : (animMap = Object.assign({}, na.clipMap || LVS.NativeAnim.guess(na)));
    if (!animPad && LVS.FightPad) animPad = LVS.FightPad.mapFor(id, na.clips);
    return h + clipTable(na, map) + (animPad ? LVS.FightPad.table(na.clips, animPad) : '') + '<div style="display:flex;gap:6px;margin-top:10px">' + bigBtn("an-save", "Save", "#5ce1ff", "#111") + '</div>';
  }
  var animMap = null, animPad = null;
  function saveAnims() {
    var id = animFor, src = srcOf(id), na = src && src.userData.nativeAnim;
    if (!na) return;
    readClipForm(animMap);
    if (animPad && LVS.FightPad) { LVS.FightPad.save(id, LVS.FightPad.read(panel, animPad)); LVS.FightPad.sync(); }
    na.clipMap = Object.assign({}, animMap);
    setClipMap(id, na.clipMap);
    LVS.NativeAnim.remap(rigOf(id));
    if (LVS.Actions) LVS.Actions.refresh();
    animFor = null; animMap = null; animPad = null;
    toast("Animations and fight buttons saved");
    renderPanel();
  }

  /* ---------------- 🏠 a 3D character moves into the city (js/06p-society.js) ----------------
     A new citizen with a home of their own, a new member of a family, or
     someone who takes a resident's place for good (a lasting swap). */
  var moveFor = null;
  function moveView() {
    var P = POP(), r = recs[moveFor], S = LVS.Society; if (!P || !r || !S) { moveFor = null; return ""; }
    var inp = 'style="padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:#24202f;color:#fff;font:12px system-ui;box-sizing:border-box"';
    var free = P.freeHomes().length;
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:15px">🏠 ' + esc(r.name) + ' moves into the city</b>' +
      '<button type="button" data-c="mv-close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px">Name <input id="mv-name" value="' + esc(r.name) + '" maxlength="20" ' + inp + ' size="10"> Surname <input id="mv-sur" placeholder="(family\'s)" maxlength="20" ' + inp + ' size="9"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;margin-top:6px">Age <input id="mv-age" type="number" min="1" max="99" value="28" ' + inp + ' style="width:60px"> ' +
      '<select id="mv-g" ' + inp + '><option value="woman">Female</option><option value="man">Male</option></select>' +
      '<span style="opacity:.6;font-size:11px">under 18 = a child · 60+ = an elder</span></div>' +
      '<div style="margin-top:8px;font-size:12px"><b>Where they live</b></div><select id="mv-where" ' + inp + ' style="width:100%;margin-top:3px">' +
      '<option value="new"' + (free ? '' : ' disabled') + '>🏠 A home of their own (' + free + ' empty)</option>' +
      P.families().map(function (f) { return '<option value="' + f.id + '">👪 Join the ' + esc(f.surname) + ' family (' + f.members.length + ')</option>'; }).join("") + '</select>' +
      '<div style="font-size:12px;margin-top:5px">In the family, as <select id="mv-as" ' + inp + '><option value="relative">a relative (brother, sister, cousin)</option><option value="child">a son or daughter</option>' +
      '<option value="spouse">husband or wife (if one grown-up is single)</option><option value="parent">a grandparent (60+)</option></select></div>' +
      '<div style="margin-top:8px;font-size:12px"><b>Job</b> <select id="mv-job" ' + inp + '><option value="">none</option>' +
      S.jobs().map(function (j) { return '<option value="' + j.id + '">' + esc((j.icon || "") + " " + j.name) + '</option>'; }).join("") + '</select> <span style="opacity:.6;font-size:11px">(make jobs in 🏛 Society)</span></div>' +
      '<div style="opacity:.7;font-size:11px;margin-top:6px">' + (LVS.Brain && LVS.Brain.on() ? "🤖 Their AI mind gives them a personality, likes and a dream." : "Turn on 🤖 AI minds to give them a personality of their own.") +
      ' A child always lives with a family, and every child rule holds for them.</div>' +
      bigBtn("mv-go", "🏠 Move in", "#5ce1ff", "#111").replace("flex:1;", "width:100%;margin-top:8px;") +
      '<div style="margin-top:12px;border-top:1px solid rgba(255,255,255,.15);padding-top:8px;font-size:12px"><b>…or take a resident\'s place for good</b><br><select id="mv-repl" ' + inp + ' style="width:100%;margin-top:3px"><option value="">—</option>' +
      P.all().filter(function (R) { return !R.played && !R.bodyOf; }).map(function (R) { return '<option value="' + R.id + '">' + esc(R.name) + (R.role === "kid" ? " (child)" : "") + '</option>'; }).join("") + '</select>' +
      '<div style="opacity:.65;font-size:11px;margin-top:3px">They live that person\'s life — family, home, job, memories — in ' + esc(r.name) + '\'s body, and stay so on the next visit. ↩ Own body in their card undoes it.</div></div>';
    return h;
  }
  function moveIn() {
    var id = moveFor, q = function (s) { return panel.querySelector(s); }, P = POP();
    if (!id || !P) return;
    var repl = q("#mv-repl").value;
    if (repl) {
      var RR = residentById(repl);
      if (RR) after(swapFromPicker(RR, id), function (ok) { if (!ok) return; moveFor = null; renderPanel(); toast("🏠 " + recs[id].name + " now lives " + RR.first + "'s life", 2600); });
      return;
    }
    var where = q("#mv-where").value, R = LVS.Society.addCitizen({ first: q("#mv-name").value.trim() || recs[id].name, surname: q("#mv-sur").value.trim(), age: +q("#mv-age").value,
      kind: q("#mv-g").value, famId: where === "new" ? null : where, famRole: q("#mv-as").value, job: q("#mv-job").value });
    if (!R) return;
    moveFor = null; renderPanel();
    toast("🏠 " + R.name + " moved in at " + R.family.home.label, 2600);
    // into the character's body as soon as theirs has arrived
    var tries = 0, t = setInterval(function () {
      if (R.gone || ++tries > 120) { clearInterval(t); return; }
      if (!R.root) return;
      clearInterval(t);
      if (recs[id] && recs[id].ped && !recs[id].ped.off && recs[id].ped.cust) swap(R, id);
      else if (id === active && !st.player.resident) { swapFromPicker(R, id); }
    }, 500);
  }

  /* ---------------- the panel ---------------- */
  var BTN = "padding:5px 10px;border-radius:13px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#fff;font:600 12px system-ui;cursor:pointer;";
  var openRes = null, swapPick = false, fileInp = null, asOpen = null, asAll = false;
  // 🧍 the six: bare body on / off (js/06cb-n6bare.js)
  function bareBtn(id) {
    var N = LVS.N6Bare; if (!N || !N.known(id)) return "";
    var on = N.on(id);
    return '<button type="button" data-c="bare" data-id="' + id + '" aria-pressed="' + on + '" title="Bare body: the wardrobe dresses them (' + (on ? "on" : "off") + ')" style="' + BTN + 'margin-right:4px' + (on ? ';border-color:#5ce1ff;background:rgba(56,224,255,.22)' : '') + '">🧍' + (on ? "✓" : "") + '</button>';
  }
  function asAllView() {
    return '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:15px">🎞 Everyone\'s animations</b>' +
      '<button type="button" data-c="as-close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>' +
      '<div style="opacity:.7;font-size:11px">Every grown-up resident. 🛡 Children, toddlers and babies always keep the game\'s own animations.</div>' + LVS.AnimSet.view("all", BTN);
  }
  function showPanel() {
    makeButton();
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "cast-panel";
      panel.style.cssText = "position:fixed;top:12px;right:12px;width:min(360px,94vw);max-height:calc(100vh - 24px);overflow:auto;z-index:2002;background:rgba(18,16,28,0.95);" +
        "color:#fff;border:1px solid rgba(255,255,255,0.18);border-radius:16px;padding:12px;font:13px system-ui;display:none;box-sizing:border-box;";
      document.body.appendChild(panel);
      panel.addEventListener("click", onPanelClick);
      // no redraw under a finger: a tap that lands mid-redraw would be lost
      ["pointerdown", "touchstart", "wheel", "scroll"].forEach(function (ev) { panel.addEventListener(ev, function () { touchedAt = Date.now(); }, { passive: true }); });
      panel.addEventListener("change", function (e) {
        if (e.target.matches("select[data-aslot]") && LVS.AnimSet) { LVS.AnimSet.onChange(e.target); renderPanel(true); return; }
        if (e.target.matches("select[data-slot]")) { if (loadState) readLoadForm(); else if (animMap) readClipForm(animMap); renderPanel(true); }
        if (e.target.matches("select[data-pad-slot]") && LVS.FightPad) { if (loadState && loadState.pad) LVS.FightPad.read(panel, loadState.pad); else if (animPad) LVS.FightPad.read(panel, animPad); }
      });
    }
    panel.style.display = "block";
    if (!panelTimer) panelTimer = setInterval(function () {
      if (!panel || panel.style.display === "none") { clearInterval(panelTimer); panelTimer = 0; return; }
      var typing = document.activeElement && panel.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) ||
        (LVS.Brain && LVS.Brain.editing && LVS.Brain.editing()) ||      // ✏️ a mind open for editing keeps what you typed
        (LVS.Online && LVS.Online.editing && LVS.Online.editing()) ||    // ☁️ saving or loading
        (LVS.OwnModel && LVS.OwnModel.editing());                         // 🧩 adding a model
      if (!loadState && !animFor && !moveFor && !asAll && !asOpen && !typing && Date.now() - touchedAt > 3000) renderPanel(false, true);      // distances, what people are doing
    }, 1000);
  }
  var panelTimer = 0, touchedAt = 0, lastHtml = "";
  function pickFile() {
    if (!fileInp) {
      fileInp = document.createElement("input"); fileInp.type = "file"; fileInp.accept = ".glb,.gltf,.fbx,.obj,.json"; fileInp.multiple = true; fileInp.style.display = "none";
      document.body.appendChild(fileInp);
      fileInp.onchange = function () {
        // 🎯 a "name.skills.json" picked with the model: its skills come with it (js/06za-skillkit.js)
        var fs = Array.prototype.slice.call(fileInp.files || []), f = fs.filter(function (q) { return !/\.json$/i.test(q.name); })[0];
        fs.filter(function (q) { return /\.json$/i.test(q.name); }).forEach(function (j) { if (LVS.SkillKit) LVS.SkillKit.sidecar(j, f ? f.name : null); });
        if (!f) return;
        openLoad({ file: f, inputEl: fileInp });
      };
    }
    fileInp.click();
  }
  function onPanelClick(e) {
    var b = e.target.closest("[data-c]"); if (!b) return;
    var c = b.dataset.c, P = LVS.Population;
    if (c === "close") { panel.style.display = "none"; return; }
    if (c === "ld-file") { pickFile(); return; }
    if (c === "ld-url") { var u = prompt("Link to a .glb, .gltf, .fbx or .obj model:", "https://"); if (u && /^https?:\/\/.+/i.test(u.trim())) openLoad({ url: u.trim() }); return; }
    if (c === "ld-cancel") { cancelLoad(); return; }
    if (c === "ld-add") { finishLoad(false); return; }
    if (c === "ld-play") { finishLoad(true); return; }
    if (c === "an-close") { animFor = null; animMap = null; animPad = null; renderPanel(); return; }
    if (c === "an-save") { saveAnims(); return; }
    if (c === "as-all") { asAll = true; renderPanel(); return; }
    if (c === "as-close") { asAll = false; renderPanel(); return; }
    if (c === "as-reset" && LVS.AnimSet) { LVS.AnimSet.reset(b.dataset.aw); renderPanel(); return; }
    if (/^as-x/.test(c) && LVS.AnimSet && LVS.AnimSet.onClick(c, b, panel)) { lastHtml = ""; renderPanel(true); return; }   // 🎭 actions (js/06w-animset.js)
    if (c === "movein") { moveFor = b.dataset.id; renderPanel(); return; }
    if (c === "mv-close") { moveFor = null; renderPanel(); return; }
    if (c === "mv-go") { moveIn(); return; }
    if (c === "inv" && LVS.Inventory) { var isrc = srcOf(b.dataset.id); if (isrc) LVS.Inventory.open(LVS.Inventory.charId(isrc, null)); return; }
    if (c === "anims") { animFor = b.dataset.id; animMap = null; animPad = null; renderPanel(); return; }
    if (c === "bare" && LVS.N6Bare) { setBare(b.dataset.id, !LVS.N6Bare.on(b.dataset.id)); return; }
    if (c === "retry") { var dd = DEFS.filter(function (x) { return x.id === b.dataset.id; })[0]; if (dd) tryLoad(dd, true); return; }
    if (c === "rm") { if (confirm("Remove " + recs[b.dataset.id].name + " from the city?")) removeCharacter(b.dataset.id); return; }
    var shut = function (ok) { if (ok) panel.style.display = "none"; };
    if (c === "sec") { secOpen[b.dataset.k] = b.dataset.on !== "1"; renderPanel(); return; }
    if (c === "play") { after(playAs(b.dataset.id), shut); return; }
    if (c === "speed" && P) { P.clock.speed = +b.dataset.v; renderPanel(); return; }
    if (c === "rel" && LVS.Relations) { LVS.Relations.openIn(panel); return; }
    if (c === "voices" && LVS.Talk) { LVS.Talk.cycleVoices(); renderPanel(); return; }
    var R = b.dataset.r ? residentById(b.dataset.r) : null;
    if (/^ol-/.test(c) && LVS.Online && LVS.Online.onClick(c, panel, function () { renderPanel(); }, b)) return;     // ☁️ (src/online.js)
    if (/^ai-/.test(c) && LVS.Brain && LVS.Brain.onClick(c, R, panel, function () { renderPanel(); }, b)) return;   // 🤖 (js/06k-brain.js)
    if (/^sk-/.test(c) && LVS.Skills && LVS.Skills.onClick(c, R)) { panel.style.display = "none"; return; }       // 🎯 (js/06z-skills.js)
    if (c === "res") {
      openRes = openRes === b.dataset.r ? null : b.dataset.r; swapPick = false; renderPanel();
      if (openRes && R && LVS.Brain && R.brain) LVS.Brain.meet(R).then(function () { renderPanel(); });   // today's plan
      return;
    }
    if (!R) return;
    if (c === "watch") { watch(R); if (LVS.Brain) LVS.Brain.meet(R); return; }
    if (c === "as-res") { asOpen = asOpen === R.id ? null : R.id; renderPanel(); return; }
    if (c === "approach") { approach(R); panel.style.display = "none"; return; }
    if (c === "rplay") { after(playResident(R), shut); return; }
    if (c === "swap") { swapPick = !swapPick; renderPanel(); return; }
    if (c === "swapto") { after(swapFromPicker(R, b.dataset.id), function () { swapPick = false; renderPanel(); }); return; }
    if (c === "unswap") { unswap(R); return; }
    if (c === "unown") { forgetOwn(R); return; }
  }
  function makeButton() {
    if (btn) return;
    btn = document.createElement("button");
    btn.id = "btn-cast"; btn.type = "button"; btn.textContent = "👥 Cast";
    btn.style.cssText = "background:rgba(27,30,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:18px;padding:7px 14px;font:600 13px system-ui;cursor:pointer;";
    btn.onclick = function () {
      if (panel && panel.style.display !== "none") { panel.style.display = "none"; return; }
      showPanel(); renderPanel();
    };
    LVS.State.sideButton(btn, 3);
  }
  var ICON = { man: "👨", woman: "👩", boy: "👦", girl: "👧" };
  function jobName(R) { return R.loc ? R.job.what : R.job.kind; }
  function who(R) { return R.role === "elder" ? (R.kind === "man" ? "👴" : "👵") : ICON[R.kind]; }
  function renderPanel(keepForm, timed) {
    if (!panel || panel.style.display === "none") return;
    if (loadState) { if (!keepForm) readLoadForm(); var sc0 = panel.scrollTop; panel.innerHTML = loadView(); panel.scrollTop = sc0; return; }
    if (animFor) { var sc1 = panel.scrollTop; panel.innerHTML = animView(); panel.scrollTop = sc1; return; }
    if (asAll && LVS.AnimSet) { var sc3 = panel.scrollTop; panel.innerHTML = asAllView(); panel.scrollTop = sc3; return; }
    if (moveFor) { if (!keepForm) { var sc2 = panel.scrollTop; panel.innerHTML = moveView(); panel.scrollTop = sc2; } return; }
    if (LVS.Relations && LVS.Relations.isOpen()) { if (!timed) LVS.Relations.openIn(panel); return; }      // 💞 (js/06o-relations.js)
    var p = st.player, P = POP(), sc = panel.scrollTop;
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
      '<b style="font-size:15px">👥 Cast</b><button type="button" data-c="close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>';
    // --- 3D characters
    h += '<div style="font-weight:700;margin:4px 0 2px">🎭 3D characters</div>' +
      '<div style="opacity:.65;font-size:11px;margin-bottom:4px">They roam the city freely. Play as anyone; the one you leave roams on.</div>';
    order.forEach(function (id) {
      var r = recs[id]; if (!r) return;
      var me = id === active && !p.resident, ped = r.ped, src = srcOf(id), na = src && src.userData.nativeAnim;
      var where = me ? "you" : r.inResident ? "living as " + esc(r.inResident.first) : (ped && !ped.off ? ((ped.plKey || "home") !== world() ? "🚆 by train" : Math.round(Math.hypot(ped.x - p.x, ped.z - p.z)) + " m") : "…");
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)">' +
        '<span style="min-width:0"><b>' + esc(r.name) + '</b> <span style="opacity:.6;font-size:11px">' + where + (na && na.clips.length ? " · 🎞 " + na.clips.length : "") + '</span></span><span style="white-space:nowrap">' +
        '<button type="button" data-c="anims" data-id="' + id + '" title="Animations" style="' + BTN + 'margin-right:4px">🎞' + (LVS.AnimSet && LVS.AnimSet.count("cast:" + id) ? "•" : "") + '</button>' +
        (LVS.Inventory ? '<button type="button" data-c="inv" data-id="' + id + '" title="🎒 Inventory: clothes, shoes, hair, accessories" style="' + BTN + 'margin-right:4px">🎒</button>' : '') +
        bareBtn(id) +
        (r.added && !me ? '<button type="button" data-c="rm" data-id="' + id + '" title="Remove" style="' + BTN + 'margin-right:4px">🗑</button>' : '') +
        (!me && !r.inResident && LVS.Society && POP() ? '<button type="button" data-c="movein" data-id="' + id + '" title="Move into the city: a home, a family, a job" style="' + BTN + 'margin-right:4px">🏠</button>' : '') +
        (me ? '<span style="color:#5ce1ff;font-weight:700">Playing</span>'
          : '<button type="button" data-c="play" data-id="' + id + '" style="' + BTN + 'border:none;background:linear-gradient(90deg,#ff3e8a,#ff8a3d)"' + (r.inResident ? " disabled" : "") + '>Play</button>') +
        '</span></div>';
    });
    DEFS.forEach(function (def) {
      var stt = status[def.id]; if (!stt || recs[def.id]) return;
      var failed = stt.indexOf("failed") === 0;
      if (stt === "ondemand") {
        h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)">' +
          '<span style="min-width:0"><b>' + def.name + '</b> <span style="opacity:.6;font-size:11px">' + (def.note ? esc(def.note) + " · own clothes · full rig · face keys · " + def.mb + " MB"
            : "full rig · 75 moves · face keys · hair: bald, bun, ponytail, open (💇 Hair Studio)") + '</span></span>' +
          '<span style="white-space:nowrap">' + bareBtn(def.id) + '<button type="button" data-c="retry" data-id="' + def.id + '" style="' + BTN + '">Load</button></span></div>';
        return;
      }
      h += '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)">' +
        '<span><b>' + def.name + '</b> <span style="opacity:.6;font-size:11px">' + (failed ? "⚠ couldn't load" : stt === "loading" ? "⏳ loading…" : "waiting…") + '</span></span>' +
        (failed ? '<button type="button" data-c="retry" data-id="' + def.id + '" style="' + BTN + '">Retry</button>' : '') + '</div>';
    });
    h += '<div style="display:flex;gap:6px;margin:6px 0 4px">' +
      '<button type="button" data-c="ld-file" style="' + BTN + 'flex:1;padding:8px;background:#5ce1ff;color:#111;border:none">➕ Load 3D</button>' +
      '<button type="button" data-c="ld-url" style="' + BTN + 'flex:1;padding:8px">🔗 From URL</button></div>' +
      '<div style="opacity:.55;font-size:10px;margin-bottom:6px">.glb · .gltf · .fbx · .obj — rigged models (Mixamo, Meshy) keep their own rig, weights and animations.</div>';
    // --- residents
    h += '<div style="font-weight:700;margin:10px 0 2px;border-top:1px solid rgba(255,255,255,.2);padding-top:8px">🏘 City residents</div>';
    if (!P) h += '<div style="opacity:.7;padding:6px 0">⏳ The families are on their way…</div>';
    else {
      // a list for the home district, and one for each real place with residents: the one you are in is open
      var groups = [{ key: "home", title: "Mumbai Bayfront", fams: P.families() }];
      P.everyFamily().forEach(function (f) { if (!f.loc) return; var g = groups.filter(function (q) { return q.key === f.loc.key; })[0]; if (!g) groups.push(g = { key: f.loc.key, title: f.loc.title, fams: [] }); g.fams.push(f); });
      h += '<div style="opacity:.65;font-size:11px;margin-bottom:4px">They live by a daily routine. Tap someone to see what they\'re doing, then Watch, Play their day, or Swap their body for a 3D character\'s.</div>' +
        (LVS.Relations ? '<button type="button" data-c="rel" style="' + BTN + 'width:100%;margin:2px 0 6px;padding:8px;border:none;background:linear-gradient(90deg,#ff6fa8,#9b8cff)">💞 Relations — how two people feel about each other</button>' : '') +
        (LVS.AnimSet ? '<button type="button" data-c="as-all" style="' + BTN + 'width:100%;margin:0 0 6px;padding:7px">🎞 Everyone\'s animations' + (LVS.AnimSet.count("all") ? " • " + LVS.AnimSet.count("all") + " set" : "") + '</button>' : '') +
        (LVS.Online ? LVS.Online.settingsHtml(BTN) : '') +      // ☁️ account and cloud saves (src/online.js)
        (LVS.Brain ? LVS.Brain.settingsHtml(BTN) : '') +
        (LVS.Skills ? LVS.Skills.settingsHtml(BTN) : '') +   // 🎯 skills the city knows (js/06z-skills.js)
        '<div style="margin-bottom:5px;font-size:12px">🕰 ' + P.clockText() + ' · Day ' + P.clock.day + ' ' + [1, 5, 20, 60].map(function (v) {
          return '<button type="button" data-c="speed" data-v="' + v + '" style="margin-left:2px;border-radius:9px;border:1px solid rgba(255,255,255,.3);cursor:pointer;padding:1px 6px;color:#fff;font:11px system-ui;background:' + (P.clock.speed === v ? '#c0567a' : 'rgba(255,255,255,.08)') + '">×' + v + '</button>';
        }).join('') + '</div>' +
        (LVS.Talk ? '<div style="margin-bottom:5px;font-size:11px"><button type="button" data-c="voices" style="' + BTN + 'padding:2px 8px;font-weight:400">' + LVS.Talk.voiceLabel() + '</button> <span style="opacity:.6">walk up to anyone and press T to talk</span></div>' : '') +
        '';
      groups.forEach(function (g) {
        var res = [], home = 0, work = 0, out = 0, away = g.key !== world(), on = groups.length < 2 || (secOpen[g.key] === undefined ? !away : secOpen[g.key]);
        g.fams.forEach(function (f) { res = res.concat(f.members); });
        res.forEach(function (R) { if (R.act === "work" && R.state === "stay") work++; else if (R.inside && R.inside === R.family.home.building) home++; else out++; });
        if (groups.length > 1) h += '<div data-c="sec" data-k="' + g.key + '" data-on="' + (on ? 1 : 0) + '" style="cursor:pointer;margin-top:8px;padding:7px 8px;border-radius:9px;background:rgba(255,255,255,.07);font-weight:700">' + (on ? "▾ " : "▸ ") + esc(g.title) +
          (away ? ' <span style="opacity:.6;font-weight:400;font-size:11px">🚆 by train</span>' : '') + '</div>';
        h += '<div style="opacity:.7;font-size:11px;margin:2px 0 4px">' + res.length + ' residents · ' + g.fams.length + ' families · ' + home + ' at home · ' + work + ' at work · ' + out + ' out</div>';
        if (on) g.fams.forEach(famHtml);
      });
      function famHtml(f) {
        h += '<div style="border-top:1px solid rgba(255,255,255,.1);padding:4px 0 2px"><b>The ' + esc(f.surname) + ' family</b> <span style="opacity:.55;font-size:11px">· ' + esc(f.home.label) + ' · ' + farOr(f, f.home.x, f.home.z) + '</span></div>';
        f.members.forEach(function (R) {
          var open = openRes === R.id, body = R.bodyOf ? recs[R.bodyOf] : null;
          h += '<div data-c="res" data-r="' + R.id + '" style="padding:4px 6px;margin:1px 0;border-radius:8px;cursor:pointer;background:' + (open ? "rgba(92,225,255,.12)" : "transparent") + '">' +
            who(R) + ' ' + esc(R.first) + (R.job && !(R.loc && R.doing === R.job.what) ? ' <span style="color:#ffd27a;font-size:11px">(' + esc(jobName(R)) + ')</span>' : '') +
            (R.played ? ' <span style="color:#5ce1ff;font-weight:700;font-size:11px">· you</span>' : '') +
            (body ? ' <span style="color:#c9a7ff;font-size:11px">· in ' + esc(body.name) + '\'s body</span>' : '') +
            (R.personal && !body ? ' <span style="color:#ffb3d9;font-size:11px">· own look</span>' : '') +
            ' — <span style="opacity:.7;font-size:12px">' + esc(R.doing) + '</span></div>';
          if (!open) return;
          h += '<div style="margin:2px 0 6px 22px;font-size:12px"><div style="opacity:.8;margin-bottom:4px">' + esc(R.name) + ' · ' + (R.role === "kid" ? "child" : R.role) +
            (R.job && !(R.loc && R.doing === R.job.what) ? ' · ' + esc(jobName(R)) : '') + (R.age ? ' · ' + Math.floor(R.age) : '') + ' · ' + (worldOf(R) !== world() ? farOr(R) : farOr(R, R.x, R.z) + ' away') +
            (P.bodyName ? ' · 🧍 ' + esc(P.bodyName(R)) : '') + '</div>';      // which base body (js/06a-bodies.js)
          if (R.played) h += '<div style="color:#5ce1ff;margin-bottom:4px">You are living ' + esc(R.first) + '\'s day.</div>';
          {
            h += '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
              (R.played ? '' : '<button type="button" data-c="watch" data-r="' + R.id + '" style="' + BTN + '">👁 Watch</button>' +
              '<button type="button" data-c="rplay" data-r="' + R.id + '" style="' + BTN + 'border:none;background:linear-gradient(90deg,#ff3e8a,#ff8a3d)">🎮 Play</button>' +
              '<button type="button" data-c="approach" data-r="' + R.id + '" style="' + BTN + '" title="Your character walks over to ' + esc(R.first) + '">🚶 Approach</button>') +
              '<button type="button" data-c="swap" data-r="' + R.id + '" style="' + BTN + (swapPick ? 'background:rgba(201,167,255,.3);' : '') + '">🔁 Swap</button>' +
              (R.bodyOf ? '<button type="button" data-c="unswap" data-r="' + R.id + '" style="' + BTN + '">↩ Own body</button>' : '') +
              (R.personal && !R.bodyOf && !R.played ? '<button type="button" data-c="unown" data-r="' + R.id + '" style="' + BTN + '" title="Back to the shared body, rig and clothes">↺ Reset look</button>' : '') + '</div>';
            // 🎞 their animations (js/06w-animset.js) — 🛡 never for a child
            if (LVS.AnimSet && !LVS.AnimSet.isChild(R)) {
              var an = asOpen === R.id, nset = LVS.AnimSet.count("res:" + R.id);
              h += '<button type="button" data-c="as-res" data-r="' + R.id + '" style="' + BTN + 'margin-top:5px;width:100%;' + (an ? 'background:rgba(92,225,255,.22);' : '') + '">🎞 Animations' + (nset ? " • " + nset + " set" : "") + (an ? " ▴" : " ▾") + '</button>';
              if (an) h += '<div style="margin:4px 0 2px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.04)">' + LVS.AnimSet.view("res:" + R.id, BTN) +
                (R.played ? '<div style="font-weight:700;margin:8px 0 2px">🎮 When you play ' + esc(R.first) + '</div>' + LVS.AnimSet.view("play:" + R.id, BTN) : '') + '</div>';
            }
            if (LVS.Brain) h += LVS.Brain.residentHtml(R, BTN);
            if (LVS.Skills) h += LVS.Skills.residentHtml(R, BTN);   // 🎯 learn a skill by trying (js/06z-skills.js)
            if (swapPick) {
              // every 3D character: the one you play (you go on as the resident,
              // in that body), ones in other residents (they move over)
              var all = order.filter(function (id) { var r = recs[id]; return r && r.inResident !== R; });
              h += '<div style="margin-top:5px;font-size:11px;opacity:.8">Live ' + esc(R.first) + '\'s day in the body of:</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:3px">' +
                (all.length ? all.map(function (id) {
                  var r = recs[id], you = id === active && !p.resident, ready = you || r.inResident || (r.ped && !r.ped.off && r.ped.cust);
                  var note = you ? " (you: become " + R.first + ")" : r.inResident ? " (now in " + r.inResident.first + ")" : ready ? "" : " (not in the city yet)";
                  return '<button type="button" data-c="swapto" data-r="' + R.id + '" data-id="' + id + '" style="' + BTN + (ready ? "" : "opacity:.45;") + '"' + (ready ? "" : " disabled") + '>' +
                    esc(r.name) + '<span style="opacity:.65;font-weight:400">' + esc(note) + '</span></button>';
                }).join("")
                  : '<span style="opacity:.7">No 3D character loaded yet: ➕ Load 3D above.</span>') + '</div>';
            }
          }
          h += '</div>';
        });
        // 👶 babies and toddlers (js/06q-ages.js): not residents you can play or swap
        if (LVS.Ages) LVS.Ages.babiesOf(f).forEach(function (B) {
          h += '<div style="padding:3px 6px;margin:1px 0;opacity:.92">' + (B.toddler ? '🧒' : '👶') + ' ' + esc(B.name) +
            ' <span style="opacity:.6;font-size:11px">(' + B.ageText + ')</span> — <span style="opacity:.7;font-size:12px">' + esc(B.doing) + '</span></div>';
        });
      }
    }
    if (timed && h === lastHtml) return;
    lastHtml = h;
    panel.innerHTML = h;
    panel.scrollTop = sc;
  }

  // swaps from the last visit wait for the residents to arrive
  setInterval(function () {
    if (!started || !POP()) return;
    if (!reapplyOwn.done) reapplyOwn.done = reapplyOwn();
    if (!reapplySwaps.done) reapplySwaps.done = reapplySwaps();
  }, 2000);

  return { rigOf: rigOf, bareKind: bareKind, approach: approach, start: start, update: update, onlookers: onlookers, playAs: playAs, playResident: playResident, watch: watch, stopWatch: stopWatch, followed: followed, swap: swap, unswap: unswap,
    openLoad: openLoad, addCharacter: addCharacter, removeCharacter: removeCharacter, animate: animate, wander: wander, playerPose: playerPose,
    active: function () { return active; }, recs: recs, needsOwnBody: needsOwnBody, ensureOwnBody: ensureOwnBody, playerRebuilt: playerRebuilt,
    giveOwnBody: giveOwnBody, forgetOwn: forgetOwn, open: function () { showPanel(); renderPanel(); },
    world: world, worldOf: worldOf, homeSpot: homeSpot, pending: function () { return pending; },      // 🚆 (js/12-main.js, js/06f-fight.js)
    closeRelations: function () { lastHtml = ""; renderPanel(); },
    // 👥 the built-in characters loaded only when asked (Naina, Zara, Carol, the Male, the six), for the 🎞 Keyframe Studio's scenes (js/06x-scenes.js)
    // 👪 a character's model as loaded (js/06d-population.js makes the city's people from it: 🎛 Studios → 👪 Citizens)
    srcOf: srcOf,
    defs: function () { return DEFS.map(function (d) { return { id: d.id, name: d.name, onDemand: !!d.onDemand, status: status[d.id] || null, height: d.height, bare: d.bare, sex: d.sex || null, keepOn: d.keepOn || null, shares: d.shares || null }; }); },
    canBring: canBring, bring: bring,
    loadDef: function (id) { var d = DEFS.filter(function (x) { return x.id === id; })[0]; return d && !recs[id] && status[id] !== "loading" ? tryLoad(d, true) : null; },
    // 📉 the big ones loaded when asked (📱 Memory saver): which are in memory, how many may be, let one go
    bigOnes: bigOnes, keepMax: keepMax, letGo: letGo,
    // 📱 phone files: is a far file used for it (no makeLod), its files for the city's people (G8), the counts, set a level by hand (tests)
    setBare: setBare, phoneFar: phoneFar, phoneOn: phoneOn, nearSrc: function (id, d) { return levelFile(id, "near", d); }, farSrc: function (id) { return levelFile(id, "far"); }, setLevel: setLevel, phoneTick: phoneLevels, phoneStats: function () { return { on: phoneOn(), loads: PHONE.loads, swaps: PHONE.swaps, queued: PHONE.jobs.length, reading: PHONE.run, log: PHONE.log.slice(-20),
      who: Object.keys(recs).filter(function (id) { return recs[id].level; }).map(function (id) { var r = recs[id], q = r.ped, fx = st.focus ? st.focus.x : st.player.x, fz = st.focus ? st.focus.z : st.player.z;
        return { id: id, level: r.level, d: q ? +Math.hypot(q.x - fx, q.z - fz).toFixed(1) : null, farT: r.farT, swapping: r.swapping, hold: !!r.holdLevel, canFar: canFar(id), needed: needed(id), held: heldByPeople(id), scene: !!(q && q.scene), off: !!(q && q.off), focus: !!st.focus, far: !!(r.def && r.def.far), q: !!q, mesh: !!(q && q.mesh) }; }), ticks: PHONE.ticks || 0,
      crowd: LVS.Population && LVS.Population.lvStats ? LVS.Population.lvStats() : null }; } };
})();
