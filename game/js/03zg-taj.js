/* =========================================================================
   LVS.Taj — 🏨 inside the grand hotel by the Gateway (place "mumbai")
   Three buildings of the map that open into each other: the palace with its
   grand staircase, the lobby with today's main entrance to the sea, and the
   tower. The floors are planned in js/03zg-tajplan.js, shaped in
   js/03zg-tajbuild.js, furnished from js/03zg-tajrooms.js and coloured and
   lit by js/03zg-tajkit.js; this file joins them to the city:
   - what you walk on and bump into (js/03w-interiors.js asks near, ground)
   - which part is built and shown: the hall you are in and what can be seen
     from it; a guest room only while its door stands open
   - the porch and its revolving door, room doors, things to do
   Everything is made a few milliseconds a frame and dropped when you leave.
   Ordinary hotels can use the rooms too: LVS.Taj.rooms.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Taj = (function () {
  var T = LVS.TajPlan, K = LVS.TajKit, B = LVS.TajBuild, NAMES = { "Taj Mahal Palace": "P", "Taj Mahal Palace, lobby": "L", "Taj Mahal Tower": "T" }, FH = T.FH;
  var S = null, st = null, V = null, paid = false, stats = { max: 0, last: 0, built: 0 };      // S: the hotel of the place you are in
  function is(name) { return !!NAMES[name]; }
  // one ground floor for all three: the highest of what they stand on
  function level(list, y) { var hi = -1e9; list.forEach(function (b) { if (is(b[3])) for (var i = 0, r = b[0][0]; i < r.length; i += 2) hi = Math.max(hi, y(r[i] / 10, r[i + 1] / 10)); }); return hi; }

  /* ---------------- joining the city's records ---------------- */
  function attach(P, rec) {
    var b = NAMES[rec.name]; if (!b) return; if (S && S.P !== P) leave(); if (!S) S = { P: P, rec: {}, ring: {}, door: {}, base: rec.base, grid: {}, chunks: {}, rooms: {}, doors: {}, root: null, jobs: [], t: 0, turn: 0 };
    S.rec[b] = rec; S.ring[b] = rec.rings[0].map(function (q) { return T.toLocal(q[0] - P.ox, q[1] - P.oz); }); var d = rec.doors[0]; S.door[b] = T.toLocal(d.x - P.ox, d.z - P.oz); rec.parts = []; rec.inside = b; rec.use = null;
    rec.links = T.LINKS.filter(function (l) { return l.a === b || l.b === b; }).map(function (l) { var q = T.toPlace(l.x, l.z); return { x: q[0] + P.ox, z: q[1] + P.oz, w: l.w, reach: 0.4 }; }); if (b === "L") { d.w = 1.3; d.glass = true; }
    rec.ground = function (x, z, yh) { return floor(b, x, z, yh); }; rec.near = function (x, z, y) { return near(b, x, z, y); }; rec.with = function () { return Object.keys(S.rec).map(function (k) { return S.rec[k]; }); };
  }
  function local(x, z) { return T.toLocal(x - S.P.ox, z - S.P.oz); }
  function world(X, Z) { var q = T.toPlace(X, Z); return [q[0] + S.P.ox, q[1] + S.P.oz]; }
  function inFrame(F, x, z, h, l) { if (!F) return false; var q = F.inv(x, z); return Math.abs(q[0]) <= h && q[1] >= 0 && q[1] <= l; }
  function floor(b, x, z, yh) {
    var R = S.rec[b], s = R.shaft, L = R.lift; if (yh === undefined || yh === null) yh = R.base; if (s && inFrame(s.F, x, z, s.w / 2, s.l) || L && yh < R.top - 0.5 && inFrame(L.F, x, z, 0.9, 1.8)) return LVS.Interiors.groundIn(R, x, z, yh);
    var q = local(x, z), f = T.floorAt(b, S.ring[b], q[0], q[1], yh - R.base + 1.3); if (f === null && yh < R.base + 1.4 && T.sill(q[0], q[1])) f = 0; return f === null ? null : R.base + f;
  }
  function plan(b, k) { return T.storey(b, k, windows(b, k)); }
  function windows(b, k) { var id = b + k, R = S.rec[b]; S.wins = S.wins || {}; return S.wins[id] || (S.wins[id] = T.windows(b, k, S.ring, S.door[b], R.win ? function (k, i, l) { var P = R.rings[0]; return R.win(k, P[i], P[(i + 1) % P.length], l); } : null)); }
  // walls and furniture near a point: a grid of 2 m squares for each storey, made when first asked for
  function gridOf(b, k) {
    var id = b + k, G = S.grid[id]; if (G) return G; G = S.grid[id] = {}; T.solid(plan(b, k)).forEach(function (s) {
      var a = world(s[0], s[1]), c = world(s[2], s[3]), y = S.base + k * FH, w = { ax: a[0], az: a[1], bx: c[0], bz: c[1], y0: y + s[5], y1: y + s[6], t: s[4], on: true, low: !!s[7] }, m = 0.9 + s[4], x0 = Math.min(a[0], c[0]) - m, x1 = Math.max(a[0], c[0]) + m, z0 = Math.min(a[1], c[1]) - m, z1 = Math.max(a[1], c[1]) + m, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      for (var i = Math.floor(x0 / 2); i <= Math.floor(x1 / 2); i++) for (var j = Math.floor(z0 / 2); j <= Math.floor(z1 / 2); j++) { if (l > 3) { var d = Math.abs((i * 2 + 1 - a[0]) * (c[1] - a[1]) - (j * 2 + 1 - a[1]) * (c[0] - a[0])) / l; if (d > m + 1.5) continue; } var id2 = i + "," + j; (G[id2] || (G[id2] = [])).push(w); }
    }); return G;
  }
  var NONE = [], memo = {};
  function near(b, x, z, y) { var k = Math.floor((y - S.base + 0.4) / FH), id = Math.floor(x / 2) + "," + Math.floor(z / 2), key = b + k + "|" + id, L = memo[key], i; if (L) return L; L = NONE; for (i = Math.max(0, k - 1); i <= Math.min(T.NF[b] - 1, k + 1); i++) { var g = gridOf(b, i)[id]; if (g) L = L.length ? L.concat(g) : g; } if (Object.keys(memo).length > 60) memo = {}; memo[key] = L; return L; }

  /* ---------------- where you are, and what can be seen from there ---------------- */
  function within(h, X, Z, m) { return X > h.x0 - m && X < h.x1 + m && Z > h.z0 - m && Z < h.z1 + m; }
  function gap(h, X, Z) { return Math.hypot(Math.max(h.x0 - X, 0, X - h.x1), Math.max(h.z0 - Z, 0, Z - h.z1)); }
  function locate(X, Z, y) {
    var k = Math.floor((y + 0.4) / FH), R = null, i; ["P", "L", "T"].forEach(function (b) { if (k < 0 || k >= T.NF[b] || R || !T.has(S.ring[b], X, Z) && !(T.sill(X, Z) && k === 0)) return; var D = plan(b, k), H = D.halls.concat(D.wells); for (i = 0; i < D.rooms.length; i++) if (T.inRoom(D.rooms[i], X, Z)) { R = { b: b, k: k, room: D.rooms[i] }; break; }
      var best = null, bd = 1e9; H.forEach(function (h) { var d = R ? gap(h, R.room.door.x, R.room.door.z) : gap(h, X, Z); if (d < bd) { bd = d; best = h; } }); if (best && (R || bd < 3)) R = { b: b, k: k, ch: best.ch, room: R && R.room }; });
    return R;
  }
  var SEE = { A: "A B G", G: "G A B", B: "B G A S", S: "S B", lounge: "lounge A G", dining: "dining A B G", library: "library S", main: "main arcade", arcade: "arcade main" };
  function seen(W, X, Z) {
    var L = [], b = W.b, k = W.k, s = SEE[W.ch] || W.ch, add = function (b, k, ch) { if (k >= 0 && k < T.NF[b]) L.push([b, k, ch]); }, i; s.split(" ").forEach(function (c) { add(b, k, c); });
    if (b === "P") {
      if (!k) { if (W.ch === "G") add("P", 0, "C"); if (W.ch === "B" || W.ch === "A") { if (W.ch === "B") add("P", 0, "C"); if (X > 28 && X < 48) add("P", 0, "lounge"); if (X > 48 && X < 86) add("P", 0, "dining"); } if (W.ch === "S") { add("P", 0, "C"); add("P", 0, "library"); } if (W.ch === "C") { add("P", 0, "G"); add("P", 0, "B"); if (X > 70) add("P", 0, "S"); if (X < 20) add("L", 0, "arcade"); } }
      if (W.ch === "G" || (W.ch === "A" || W.ch === "B") && X > 47 && X < 63.5) for (i = 0; i < 6; i++) if (i !== k) { add("P", i, "G"); add("P", i, "stop"); } if (W.ch === "S" || W.ch === "B" && X > 92) for (i = Math.max(0, k - 2); i <= Math.min(5, k + 2); i++) if (i !== k) add("P", i, "S"); if (W.ch === "S" && k < 5) add("P", 5, "S");
    } else if (b === "L") { if (!k && W.ch === "main" && Z > 21 && Math.abs(X - T.LS.x) < 8) add("L", 1, "tea"); if (k && Z > 22) add("L", 0, "main"); if (W.ch === "arcade" && X > -6) { add("P", 0, "C"); } if (W.ch === "arcade" && Z > 36) add("T", 0, "all"); }
    else if (!k && X > -20) add("L", 0, "arcade");
    if (W.room) L = L.slice(0, 1).concat(L.filter(function (q, i) { return i && q[1] === k && q[2] !== "S"; })); return L;
  }

  /* ---------------- making and dropping ---------------- */
  function root() { if (S.root) return S.root; var G = S.root = new THREE.Group(); G.name = "grand-hotel"; G.position.set(S.P.ox + T.O[0], S.base, S.P.oz + T.O[1]); G.rotation.y = -T.AN; st.scene.add(G); return G; }
  function finish(C) { ["solid", "cut", "clear"].forEach(function (w) { C.work.push(function () { var m = C.src.heap.mesh(w); if (m) { C.g.add(m); } }); }); C.work.push(function () { C.src.heap.l = null; C.tris = C.src.heap.tris; C.src = null; C.done = true; stats.built++; }); }
  function make(id, src, pos) { var C = { id: id, src: src, work: src.jobs.slice(), g: new THREE.Group(), done: false, used: S.t }; C.g.visible = false; if (pos) { C.g.position.set(pos.x, pos.y, pos.z); C.g.rotation.y = pos.ry; } finish(C); root().add(C.g); C.g.updateMatrixWorld(true); return C; }
  function chunk(b, k, ch) { var id = b + k + ch, C = S.chunks[id]; if (!C) C = S.chunks[id] = make(id, B.hall(plan(b, k), ch)); C.used = S.t; return C; }
  function guest(r) { var C = S.rooms[r.id]; if (!C) { C = S.rooms[r.id] = make(r.id, B.room(T.room(r), r.win), { x: r.x, y: r.k * FH, z: r.z, ry: r.ry }); C.room = r; } C.used = S.t; return C; }
  function free(C) { C.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); if (C.g.parent) C.g.parent.remove(C.g); C.work = []; C.done = false; }
  function work(ms, order) { var t0 = performance.now(), i = 0; while (i < order.length) { var C = order[i]; if (!C.work.length) { i++; continue; } var a = performance.now(); C.work.shift()(); stats.last = performance.now() - a; stats.max = Math.max(stats.max, stats.last); if (performance.now() - t0 > ms) break; } return i >= order.length; }
  // the doors of a storey's guest rooms: one draw, each leaf on its own hinge
  var leafG = {};
  function leafGeo(v) { if (leafG[v]) return leafG[v]; var H = new K.Heap(function (x, y, z, a, b, c, o) { o[0] = 0.78; o[1] = 0.16; }); H.add(K.piece("roomdoor", v), 0, 0, 0, 0); return (leafG[v] = H.mesh("solid").geometry); }
  function doorsOf(D) {
    var id = D.b + D.k, E = S.doors[id]; if (E) return E; E = S.doors[id] = { id: id, D: D, a: D.rooms.map(function () { return 0; }), m: null }; E.m = new THREE.InstancedMesh(leafGeo(D.b === "P" && D.k % 2 ? 0 : D.b === "T" ? 0 : 1), K.materials().solid, Math.max(1, D.rooms.length)); E.m.count = D.rooms.length; E.m.frustumCulled = false; E.m.userData.noEdit = true; D.rooms.forEach(function (r, i) { hinge(E, i); }); root().add(E.m); return E;
  }
  var O3 = null;
  function hinge(E, i) { O3 = O3 || new THREE.Object3D(); var r = E.D.rooms[i], u = r.flip ? r.W - 0.42 : 0.42, q = T.fromRoom(r, u, -0.06); O3.position.set(q[0], r.k * FH, q[1]); O3.rotation.set(0, r.ry + (r.flip ? Math.PI + E.a[i] : -E.a[i]), 0); O3.updateMatrix(); E.m.setMatrixAt(i, O3.matrix); E.m.instanceMatrix.needsUpdate = true; }

  /* ---------------- things to do ---------------- */
  function use(h, x, z, y, yaw) {
    var C = LVS.Civic, D = LVS.Daily, seat = h.sit; if (C.seated && C.seated()) return; function sit(done, pose, hh, dur) { if (!seat) return done(); C.sit({ x: x, z: z, y: y, yaw: yaw, h: hh || 0.45, dur: dur || 6, pose: pose || "eat", done: done }); }
    if (h.k === "checkin") { if (paid) return D.say("🛎 Your room is ready. Any guest room is yours tonight: up the grand staircase or by the lifts"); if (!C.pay(900)) return; paid = true; return D.say("🛎 Welcome! Any guest room is yours tonight: through the arcade to the palace, up the grand staircase or by the lifts"); }
    if (h.k === "porter") return D.say("🧳 “Good day! Reception is straight ahead on the right, the round stair goes up to the tea lounge, and the palace is through the arcade on the left.”");
    if (h.k === "sleep") { if (!paid && !C.pay(900)) return; return sit(function () { paid = false; D.clock(8); C.feed({ energy: 100 }); D.say("🌅 Eight hours' sleep. Good morning!"); }, "eat", 0.62, 5); }
    if (h.k === "eat") { if (C.pay(650)) sit(function () { C.feed({ food: 70, water: 30, fun: 10 }); D.say("😋 A dinner to remember"); }, "eat", 0.45, 8); return; }
    if (h.k === "tea") { if (C.pay(300)) sit(function () { C.feed({ food: 35, water: 30, fun: 15 }); D.say("🫖 Scones, sandwiches and a pot of Darjeeling"); }, "eat", 0.45, 8); return; }
    if (h.k === "bath") return sit(function () { D.clock(0.5); C.feed({ hygiene: 100, fun: 5 }); D.say("🛁 Clean and rested"); }, "eat", 0.3, 6);
    sit(function () { D.clock(0.25); C.feed({ fun: 8, energy: 4 }); }, h.k === "desk" ? "work" : "eat", 0.45, 12);
  }
  function hotAt(h, x, z, k, yaw) { var w = world(x, z), y = S.base + k * FH, s = h.sit ? world(h.sit[0], h.sit[1]) : null; return { x: w[0], z: w[1], y: y, r: h.r || 1.1, label: h.label, act: function () { use(h, s ? s[0] : 0, s ? s[1] : 0, y, yaw); } }; }
  function things(W, order) {                      // what is on offer on this storey, and in the rooms that are open
    var L = []; if (!W) return L; plan(W.b, W.k).hots.forEach(function (h) { L.push(hotAt(h, h.x, h.z, W.k, h.sit ? h.sit[2] - T.AN : 0)); });
    order.forEach(function (C) { var r = C.room; if (!r || !C.done) return; T.room(r).hots.forEach(function (h) { var q = T.fromRoom(r, h.x, h.z), s = h.sit && T.fromRoom(r, h.sit[0], h.sit[1]); L.push(hotAt({ k: h.k, label: h.k === "sleep" ? paid ? "🛏 SLEEP" : "🛏 SLEEP · ₹900" : h.label, sit: s ? [s[0], s[1]] : null, r: h.r }, q[0], q[1], r.k, h.sit ? h.sit[2] + r.ry - T.AN : 0)); }); }); return L;
  }
  function staff() { S.rec.L.staffAt = [16.4, 20.0].map(function (z) { var q = world(-30.65, z); return { x: q[0], z: q[1], y: S.base, yaw: Math.PI / 2 - T.AN }; }); var d = world(-14.2, 2.98); S.rec.L.staffAt.push({ x: d[0], z: d[1], y: S.base, yaw: -T.AN }); }

  /* ---------------- each frame ---------------- */
  function asleep() { if (!S) return; Object.keys(S.chunks).forEach(function (k) { free(S.chunks[k]); }); Object.keys(S.rooms).forEach(function (k) { free(S.rooms[k]); }); S.chunks = {}; S.rooms = {}; Object.keys(S.doors).forEach(function (k) { S.doors[k].m.dispose(); }); S.doors = {}; Object.keys(leafG).forEach(function (k) { leafG[k].dispose(); }); leafG = {}; if (S.root) st.scene.remove(S.root); S.root = null; S.grid = {}; memo = {}; S.awake = false; if (S.P.group) S.P.group.visible = true; if (S.porch) S.porch.far.visible = true; K.drop(); K.forget(); T.forget(); }
  function update(dt, state) {
    st = state; if (!S || !S.rec.P || !S.rec.L || !S.rec.T) return; var p = st.player, q = local(p.x, p.z), X = q[0], Z = q[1], y = p.y - S.base, d = Math.hypot(Math.max(-43 - X, 0, X - 111.5), Math.max(0 - Z, 0, Z - 75.5)); S.t += dt;
    if (S.porch) { S.turn += dt * (Math.hypot(X + 19.4, Z - 2) < 5 ? 1.5 : 0.35); S.porch.wings.rotation.y = S.turn; S.porch.wings.visible = d < 60; }
    if (d > 75 || p.y > S.rec.T.top + 30) { if (S.awake) asleep(); return; } if (d > 55 && !S.awake) return; S.awake = true; if (K.state() === 0) K.load(); if (!K.ready()) return; B.panes(!S.rec.P.glaze);
    K.light(LVS.Climate ? LVS.Climate.night() : 0, st.renderer.toneMappingExposure || 1, st.elapsed || 0, S.base);
    var W = p.inVehicle ? null : locate(X, Z, y), order = [], show = [], want, shown = {}, live = LVS.Interiors.isLive(S.rec.L); if (p.y > S.rec.P.top - 0.5 && (!W || W.b !== "T")) W = null;
    if (W) want = seen(W, X, Z); else { want = []; if (Math.hypot(X + 19.4, Z - 2.4) < 60 && y < 4) want.push(["L", 0, "main"]); if (y < 4 && Math.hypot(X - 55, Z - 26) < 25) want.push(["P", 0, "G"], ["P", 0, "C"]); if (y < 4 && Math.hypot(X + 42.6, Z - 36) < 20) want.push(["T", 0, "all"]); }
    want.forEach(function (e) { var C = chunk(e[0], e[1], e[2]); order.push(C); if (C.done) show.push(C); });
    // guest rooms: the ones whose door you are at
    var E = null, D = W ? plan(W.b, W.k) : null, cityD = 1e9; if (D) {
      if (D.rooms.length) { E = doorsOf(D); D.rooms.forEach(function (r, i) { var a = Math.hypot(r.door.x - X, r.door.z - Z), mine = W.room === r, C = null; if (a < 4.5 || mine) { C = guest(r); order.splice(mine ? 0 : order.length, 0, C); } var to = (a < 1.9 || mine && a < 2.6) && C && C.done ? 1.62 : 0, was = E.a[i]; if (was !== to) { E.a[i] = to > was ? Math.min(to, was + dt * 3.4) : Math.max(to, was - dt * 2.6); hinge(E, i); } if (C && C.done && (mine || E.a[i] > 0.02)) { show.push(C); cityD = 0; } }); }
      show.forEach(function (C) { if (C.room) return; var b = C.id[0], k = +C.id.slice(1).match(/^\d+/)[0]; if (cityD < 16 || k !== W.k) return; plan(b, k).walls.forEach(function (w) { if (b + k + w.r.ch !== C.id) return; w.opens.forEach(function (o) { if (o.k === "win" || o.k === "out") cityD = Math.min(cityD, Math.hypot(w.ax + w.dx * o.s - X, w.az + w.dz * o.s - Z)); }); }); });
    }
    Object.keys(S.chunks).forEach(function (k) { S.chunks[k].g.visible = false; }); Object.keys(S.rooms).forEach(function (k) { S.rooms[k].g.visible = false; }); show.forEach(function (C) { C.g.visible = live || C.id === "L0main"; shown[C.id] = 1; }); Object.keys(S.doors).forEach(function (k) { S.doors[k].m.visible = false; }); if (live && W) show.forEach(function (C) { if (C.room || C.id[0] === "L") return; var D = plan(C.id[0], +C.id.slice(1).match(/^\d+/)[0]); if (D.rooms.length) doorsOf(D).m.visible = true; });
    if (S.porch) S.porch.far.visible = !shown.L0main; S.P.group.visible = !(W && live && show.length && cityD > (W.ch === "main" ? 34 : 16)); var fresh = W && order[0] && !order[0].done; stats.want = order.length; stats.shown = Object.keys(shown);
    if (work(fresh ? 22 : 7, order) && W) { order = []; ahead(W, X, Z).forEach(function (e) { order.push(chunk(e[0], e[1], e[2])); }); work(4, order); }
    if ((S.tick = (S.tick || 0) - dt) < 0) { S.tick = 0.35; sweep(); if (live) { ["P", "L", "T"].forEach(function (b) { S.rec[b].hots = W && W.b === b ? things(W, show) : []; }); if (!S.rec.L.staffAt) staff(); } }
  }
  // what comes next: the storeys above and below on the stairs, the next hall along
  function ahead(W, X) { var L = [], n = function (b, k, c) { if (k >= 0 && k < T.NF[b]) L.push([b, k, c]); }; if (W.b === "L") { if (W.ch === "main") { n("L", 0, "arcade"); n("L", 1, "tea"); } if (W.ch === "arcade") { n("P", 0, "C"); n("T", 0, "all"); n("P", 0, "G"); } if (W.ch === "tea") n("L", 0, "main"); } else if (W.b === "P") { if (W.ch === "G") { n("P", W.k + 1, "A"); n("P", W.k - 1, "A"); n("P", W.k + 1, "B"); } if (W.ch === "C") { n("P", 0, "G"); n("P", 0, X > 50 ? "S" : "A"); } if (W.ch === "B") n("P", W.k, "S"); } return L; }
  function sweep() { [["chunks", 25], ["rooms", 6]].forEach(function (q) { var L = Object.keys(S[q[0]]).map(function (k) { return S[q[0]][k]; }).sort(function (a, b) { return b.used - a.used; }); L.forEach(function (C, i) { if (S.t - C.used > q[1] && (i > 5 || S.t - C.used > q[1] * 4)) { free(C); delete S[q[0]][C.id]; } }); }); }
  function leave(P) { if (!S || P && S.P !== P) return; asleep(); if (S.porch) { S.porch.own.forEach(function (o) { o.dispose(); }); } S = null; paid = false; V = null; return V; }

  /* ---------------- the main entrance, on the sea side ---------------- */
  // white stone porch with pointed arches, brass and glass revolving door, lanterns, a lit sign
  function porch(P, y) {
    if (!S || S.P !== P || !S.rec.L) return; var own = [], G = new THREE.Group(), pos = [], nor = [], col = [], idx = [], C = new THREE.Color(), Pn = new K.Pen(), d = S.door.L, hw = 3.5, dp = 3.1, top = 4.05, i; G.name = "grand-hotel-porch"; G.position.set(T.O[0], S.base, T.O[1]); G.rotation.y = -T.AN;
    function mat(o) { var m = new THREE.MeshStandardMaterial(o); own.push(m); return m; } function gnd(X, Z) { var q = T.toPlace(X, Z); return y(q[0], q[1]) - S.base; }
    // in the porch's frame: x to your left as you come in from the sea (south), z out towards the sea
    Pn.at(d[0], 0, d[1], Math.PI); var z0 = dp - 0.35, posts = [[-hw + 0.3, z0], [hw - 0.3, z0], [-1.75, z0], [1.75, z0], [-hw + 0.3, 0.3], [hw - 0.3, 0.3]]; Pn.use("white");
    posts.forEach(function (q) { var g = gnd(d[0] - q[0], d[1] - q[1]) - 0.25; Pn.use("white").box(q[0] - 0.24, q[0] + 0.24, g, 0.5, q[1] - 0.24, q[1] + 0.24, "d"); Pn.box(q[0] - 0.29, q[0] + 0.29, 0.5, 0.58, q[1] - 0.29, q[1] + 0.29); Pn.use("cream").lathe([[0.2, 0.58], [0.17, 0.66], [0.155, 0.75], [0.145, 2.2], [0.18, 2.24], [0.15, 2.28], [0.22, 2.42], [0.25, 2.46]], q[0], 0, q[1], 14); Pn.use("white").box(q[0] - 0.25, q[0] + 0.25, 2.46, 3.6, q[1] - 0.2, q[1] + 0.2, "ud"); });
    B.spandrel(Pn, "white", 0, 1.5, 2.46, 3.4, 3.6, z0 - 0.2, z0 + 0.2, 12); [-1, 1].forEach(function (s) { B.spandrel(Pn, "white", s * 2.475, 0.475, 2.46, 3.05, 3.6, z0 - 0.2, z0 + 0.2, 8); Pn.at(d[0] - s * (hw - 0.3), 0, d[1] - (z0 + 0.3) / 2, -Math.PI / 2); B.spandrel(Pn, "white", 0, (z0 - 0.3) / 2 - 0.25, 2.46, 3.25, 3.6, -0.2, 0.2, 8); Pn.at(d[0], 0, d[1], Math.PI); });
    Pn.use("white").box(-hw - 0.1, hw + 0.1, 3.6, 3.72, 0, dp + 0.1); Pn.use("cream").box(-hw, hw, 3.72, top, 0, dp); Pn.use("white").box(-hw - 0.14, hw + 0.14, top, top + 0.12, 0, dp + 0.14); for (i = 0; i <= 14; i++) { var x = -hw + i * hw / 7; Pn.box(x - 0.09, x + 0.09, top + 0.12, top + 0.5, dp - 0.1, dp + 0.08, "d"); } Pn.box(-hw - 0.1, hw + 0.1, top + 0.5, top + 0.6, dp - 0.14, dp + 0.12); [-hw, hw].forEach(function (x) { Pn.lathe([[0.16, 0.12], [0.18, 0.8], [0.06, 0.95], [0.16, 1.15], [0.12, 1.3], [0.01, 1.7]], x, top, dp - 0.02, 12); });
    // the way in: brass round the drum, its lid, the wings turn by themselves
    Pn.use("brass"); [-1, 1].forEach(function (s) { Pn.box(s * 1.33 - 0.05, s * 1.33 + 0.05, 0, 2.5, -0.05, 0.12, "d"); }); Pn.box(-1.38, 1.38, 2.25, 2.5, 0, 0.12); Pn.lathe([[1.24, 2.25], [1.27, 2.27], [1.27, 2.43], [1.22, 2.46]], 0, 0, 0, 36); Pn.lathe([[1.24, 2.26], [0.02, 2.262]], 0, 0, 0, 36); [0.86, Math.PI - 0.86, Math.PI + 0.86, -0.86].forEach(function (a) { Pn.lathe([[0.03, 0], [0.03, 2.25]], Math.sin(a) * 1.23, 0, Math.cos(a) * 1.23, 8); });
    var s0 = S.rec.L.steps; Pn.use("red", 0x8e1420); if (s0) for (i = 1; i <= s0.n; i++) { var ty = -i * s0.rise + 0.012, za = (i - 1) * s0.t, zb = i < s0.n ? i * s0.t : dp + 0.3; if (i < s0.n) Pn.quad([[-1.1, ty, zb + 0.01], [1.1, ty, zb + 0.01], [1.1, ty, za], [-1.1, ty, za]]); Pn.quad([[-1.1, ty, za + 0.01], [1.1, ty, za + 0.01], [1.1, ty + s0.rise, za + 0.01], [-1.1, ty + s0.rise, za + 0.01]]); }
    var dy = gnd(d[0] - 2.5, d[1] - 0.6); Pn.use("mahog").box(2.05, 2.95, dy - 0.1, dy + 1.02, 0.35, 0.8); Pn.box(2.0, 3.0, dy + 1.02, dy + 1.07, 0.3, 0.85); Pn.use("brass").box(2.05, 2.95, dy + 0.9, dy + 0.93, 0.8, 0.81);      // the porters' desk outside
    var q = K.piece ? Pn.b.solid : null, PAINT = 0.62; pos = q.p; nor = q.n; for (i = 0; i < q.c.length; i += 4) { C.setRGB(q.c[i], q.c[i + 1], q.c[i + 2]).convertSRGBToLinear(); var wood = q.m[i / 2] === K.L.mahog; if (wood) C.multiply(new THREE.Color(0x7a4428)); col.push(C.r * PAINT, C.g * PAINT, C.b * PAINT); } idx = q.i;
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); var body = new THREE.Mesh(g, mat({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })); body.castShadow = body.receiveShadow = true; body.userData.noEdit = true; G.add(body);
    // glass: the drum's two curved sides and the four wings
    var glass = mat({ color: 0x5f8088, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }), R = new THREE.Group(); R.position.set(d[0], 0, d[1]); R.rotation.y = Math.PI; G.add(R);
    var drum = [0, 1].map(function (s) { return new THREE.CylinderGeometry(1.22, 1.22, 2.24, 12, 1, true, 0.86 + s * Math.PI, Math.PI - 1.72).translate(0, 1.12, 0); }); drum.forEach(function (e) { var m = new THREE.Mesh(e, glass); m.userData.noEdit = true; R.add(m); });
    var wings = new THREE.Group(), wg = new THREE.PlaneGeometry(2.3, 2.05).translate(0, 1.13, 0), bar = [], brass = mat({ color: 0x9a7434, metalness: 0.85, roughness: 0.3 }); [0, 1].forEach(function (s) { var m = new THREE.Mesh(wg, glass); m.rotation.y = s * Math.PI / 2; m.userData.noEdit = true; wings.add(m); [[-1.17, 0.02, 1.12, 2.2], [1.17, 0.02, 1.12, 2.2], [0, 1.17, 0.06, 0.1], [0, 1.17, 2.18, 0.05], [0, 1.0, 1.05, 0.04]].forEach(function (e) { bar.push(new THREE.BoxGeometry(e[1] * 2, e[3], 0.04).translate(e[0], e[2], 0).rotateY(s * Math.PI / 2)); }); }); bar.push(new THREE.CylinderGeometry(0.04, 0.04, 2.24, 8).translate(0, 1.12, 0));
    bar.forEach(function (e) { var m = new THREE.Mesh(e, brass); m.userData.noEdit = true; wings.add(m); }); R.add(wings);
    // the warm light under the porch, a lit sign; from afar a glow stands in for the lobby behind the glass
    var lit = mat({ color: 0x2a1c0c, emissive: 0xffc27a, emissiveIntensity: 1.1, roughness: 1 }), far = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.25).translate(0, 1.125, -0.35), lit); far.userData.noEdit = true; R.add(far); [[-1.6, 1.7], [1.6, 1.7], [0, 1.9]].forEach(function (e) { var m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 8).translate(e[0], 3.2, e[1]), lit); m.userData.noEdit = true; R.add(m); });
    var cv = document.createElement("canvas"); cv.width = 512; cv.height = 64; var c = cv.getContext("2d"); c.fillStyle = "#3a1712"; c.fillRect(0, 0, 512, 64); c.strokeStyle = "#d8a848"; c.lineWidth = 3; c.strokeRect(5, 5, 502, 54); c.fillStyle = "#f4d48c"; c.font = "600 34px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("HOTEL  ·  MAIN ENTRANCE", 256, 34); var tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; own.push(tx); var sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.45), mat({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.5 })); sg.position.set(0, 3.9, dp + 0.02); sg.position.y = 3.885; sg.scale.y = 0.72; sg.userData.noEdit = true; R.add(sg);
    posts.concat([[2.5, 0.58]]).forEach(function (e, j) { var w = T.toPlace(d[0] - e[0], d[1] - e[1]); P.cols.push(LVS.Physics.addCircle(w[0] + P.ox, w[1] + P.oz, j === 6 ? 0.5 : 0.27, "prop", j === 6 ? 1.1 : 4)); });
    skylights(G, own); P.group.add(G); S.porch = { g: G, wings: wings, far: far, own: own };
  }
  // the palace's roof is open over the grand staircase and the galleried court (each has a skylight on top)
  function wells() { var G = T.G, C = T.S; return [[G.w0, G.w1, T.Q1, G.wz], [C.a1, C.b0, C.z0, C.br[0][0]], [C.a1, C.b0, C.br[0][1], C.br[1][0]], [C.a1, C.b0, C.br[1][1], C.z1]]; }
  function roofHoles(name) { return NAMES[name] === "P" ? wells().map(function (w) { var L = []; [[0, 2], [0, 3], [1, 3], [1, 2]].forEach(function (e) { var q = T.toPlace(w[e[0]], w[e[1]]); L.push(q[0] * 10, q[1] * 10); }); return L; }) : []; }
  function skylights(G, own) {                      // seen from the roofs and the street: leaded glass, a low dome; walls to stop at
    var top = S.rec.P.top - S.base, Pn = new K.Pen(), R = S.rec.P, old = R.extra; Pn.use("white"); wells().forEach(function (w, i) { var x0 = w[0] - 0.25, x1 = w[1] + 0.25, z0 = w[2] - 0.25, z1 = w[3] + 0.25, m = (x0 + x1) / 2, h = i ? 1.5 : 1.0, n, j; Pn.use("cream"); Pn.box(x0, x1, top - 0.2, top + 0.35, z0, z1, "ud"); if (!i) { Pn.use("terra", 0x9a4a3a).sheet(24, 8, function (u, t) { var a = u * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = Math.max(Math.abs(s), Math.abs(c)), e = 1 - t; k = 1 + (1 / k - 1) * e; return [m + s * k * e * (x1 - x0) / 2, top + 0.35 + 2.9 * Math.sqrt(1 - e * e), (z0 + z1) / 2 + c * k * e * (z1 - z0) / 2]; }); return; } Pn.use("steel", 0x6f8c94); Pn.quad([[x0, top + 0.35, z0], [x0, top + 0.35, z1], [m, top + 0.35 + h, z1], [m, top + 0.35 + h, z0]]); Pn.quad([[x1, top + 0.35, z1], [x1, top + 0.35, z0], [m, top + 0.35 + h, z0], [m, top + 0.35 + h, z1]]); Pn.use("cream"); Pn.quad([[x0, top + 0.35, z1], [x1, top + 0.35, z1], [m, top + 0.35 + h, z1], [m, top + 0.35 + h, z1]]); Pn.quad([[x1, top + 0.35, z0], [x0, top + 0.35, z0], [m, top + 0.35 + h, z0], [m, top + 0.35 + h, z0]]); n = Math.round((z1 - z0) / 1.2); for (j = 0; j <= n; j++) { var z = z0 + (z1 - z0) * j / n; Pn.tube([[x0, top + 0.37, z], [m, top + 0.37 + h, z], [x1, top + 0.37, z]], 0.03, 4); } });
    var q = Pn.b.solid, C = new THREE.Color(), col = []; for (var i = 0; i < q.c.length; i += 4) { C.setRGB(q.c[i], q.c[i + 1], q.c[i + 2]).convertSRGBToLinear().multiplyScalar(0.55); col.push(C.r, C.g, C.b); } var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(q.i); var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.FrontSide }); own.push(m); var o = new THREE.Mesh(g, m); o.castShadow = false; o.userData.noEdit = true; G.add(o);
    R.extra = function (W) { old(W); wells().forEach(function (w) { [[0, 2, 1, 2], [1, 2, 1, 3], [1, 3, 0, 3], [0, 3, 0, 2]].forEach(function (e) { var a = world(w[e[0]], w[e[1]]), b = world(w[e[2]], w[e[3]]); W(a[0], a[1], b[0], b[1], R.top - 0.05, R.top + 1.9, 0.3); }); }); };
  }
  return { roofHoles: roofHoles, is: is, level: level, attach: attach, porch: porch, update: update, leave: leave, rooms: LVS.TajRooms, stats: stats, locate: function (x, z, y) { if (!S) return null; var q = local(x, z); return locate(q[0], q[1], y - S.base); }, world: function (X, Z) { return world(X, Z); }, local: function (x, z) { return local(x, z); }, _s: function () { return S; } };
})();
