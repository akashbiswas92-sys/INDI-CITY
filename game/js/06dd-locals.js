/* =========================================================================
   LVS.Locals — 👪 the residents of the real places (Colaba first): named
   families in their own flats, with work, school, meals and evenings out

   They are made by js/06d-population.js like everybody at home (make,
   embody, paint), but are NEVER in its residents or families. A module sees
   them only by asking Population.near(), folk(), everyone() or everyFamily().
   So home keeps its people, ids, jobs and saves (tests/localshome.test.cjs).

   ================== THE CONTRACT (four parts build on this) ==============
   A  who and where    js/06db-localsdata.js, tools/bharat/people.mjs, assets/bharat/*.ways.json
   B  ways             js/06dc-localsnav.js
   C  their life       this file, js/06d-population.js, js/03u, 03w, 03wc, 03zb, 03zd
   D  everybody else   js/06da-where.js, cast, talk, fight, brain, react, sight, relations, society, maps, 12-main ...
   Change a shape here only together. Units: metres, WORLD coordinates (place + P.ox, P.oz), yaw 0 looks along +z,
   game minutes = clock.day * 1440 + clock.min (Population.gameNow()), hours 0-24, real seconds = st.elapsed.

   ---- A PERSON, R: all a home resident has (id, name, first, kind, role, family, job, seed, act, state, doing, pose,
   lie, seatH, face, yaw, x, y, z, root, rig, talk, ctl, gest, played ...) and:
     loc        their locality (below). R.loc is THE test for "of a real place"
     plKey      "mumbai"            age   years (never worked out by js/06p-society.js)
     lod        "away"   the place isn't loaded: only a clock
                "ghost"  loaded, not drawn
                "stand"  one of the street crowd (LVS.StreetPeople), from 55 m or since they came into view
                "body"   a body of their own
     hidden     true: must not be seen (no way there yet, storey not ready, washing). Whoever draws, talks or fights skips
                them. A root stays invisible until they stand in their place: Population.update runs BEFORE Bharat.update,
                which opens buildings and lays out storeys.
     root       may be null at any time. Nobody but C makes or removes it
     inside     the TOKEN of the room they are in, null out of doors. Ask LVS.Where, don't compare
     rec, k     the id of the building they are in (never the rec itself: it is made anew each visit) and the storey, or null, 0
     floorY     height of the floor under them; paint() stands them on it. lv is ALWAYS 0 in a real place
     every, shade   for paint(): animate each n-th frame (0: by distance); casts a shadow (the nearest 4)
     off        hours (family's off + their own) / 60, added to every boundary of their day
     group      null | { lead: R, n, side, back }: a family out together. The leader has the way; the others keep side and
                back metres from the leader, single file through doors and on stairs. Under 10: always with a grown-up
     trip2      null | { pts: [{x, y, z, leg, cross}], len, s, t0, due, from: token, to: token, act }, s metres of len done.
                (R.trip belongs to the autos and the ferry at home: never set for them)
     due        game minute they mean to arrive: they leave at due - length / speed, at most 45 min before
     stayTo     game minute until which they stay, 15 at least. Someone seen on the way is never turned round before arriving
     seenT      st.elapsed when last in view          seenAt { x, y, z } where that was
     touchT     st.elapsed when last spoken to, hit or watched (Locals.touch(R))
     post       null | the post they hold (below)     flat   null | the number of their flat, once it is known
     Quicker than walking, or moved at once: only when unseen for 5 s AND over 60 m from player and camera, or in a building
     that isn't open; never when played, watched, or touched in the last 120 s (Locals.mayHurry(R)).

   ---- A FAMILY: { id "mumf04", loc, surname, skin, members, cook, off, out, sea, market, home: { id, label, kind: "flat",
     k, bhk, x, z (the street door), building: their token } }
   ---- A JOB, R.job: { kind (of the place), what "selling kulfi", hours: [from, to], n (which post), key,
     place: { key, kind, label, x, z, building: token | null }, sd: {} }. Use what and label; never rec.name or useName.
   ---- A TOKEN: { token "mumbai:b3099_20291:1:mumf04", kind "flat"|"hall"|"stairs"|"room", label, rec (id), k, y,
     occ: {}, bathBy: null, door: {x, z}, inside: {x, z}, minX, maxX, minZ, maxZ }. One object each, made once, never
     replaced: compare with ===. Everything not somebody's flat is rec:k:0.

   ---- LVS.Locals (this file)
     init(st, P)              once, when the bodies of home are ready
     update(dt, px, pz)       each frame, from Population.update, after the home people
     arrive(P) → Promise      from Bharat.go, behind the curtain, 3 s at most; never rejects    leave()   as the place unloads
     present() → "mumbai"     the place you are in, if it has residents; else null
     people(), families()     all of them, of every place, at any time (empty before init)
     byId(id) → R | null      familyById(id)
     near()                   there to be met: this place, a visible body, not hidden, not played, |dy| < 1.6 from the player
     folk()                   near() and the local you play
     travel(key) → Promise<bool>    by train if need be; "home" goes home. false: refused, change nothing about the player
     bring(R) → Promise<{ x, y, z, yaw } | null>   R can be played: you are in their place, R.root is there, and this is where
                              to stand. Storey not ready: the stairs of it; no plan in 8 s: the street door. null: could not
     touch(R)                 whoever talks to, hits or shows something to R says so: no hurrying for 2 minutes
     watched() → R | null     the local being watched here (st.watch)
     eye() → { x, y, z } | null   where the watched local really is; null when not watching one. Ask LVS.Bharat.eye()
     viewOf(R) → { x, y, z, wait }  what a camera on R looks at: R, or their street door while they can't be shown (wait: true,
                              "going in ...")
     goal(R, p) → { x, y, z, leg }  the next point for p on the way to R; leg true: only a way point (door, stairs, landing).
                              Arrived = no leg and |dy| < 1.2
     step(R, x, z) → { x, z } the nearest place to (x, z) that R may be moved to from where they are: along the floor they are
                              on, never through a wall, never out of the building. Fight, ActionStudio, Gestures and Collide
                              use this for R.loc, NEVER Physics.resolveCircle (with a height it throws people to the
                              player's last wall, without one it throws them out of the house)
     floor(R) → y             the floor under R, on their storey (never Physics.groundY)
     roomOf(x, y, z) → token | null       placesFor(R) → [{ kind, label, x, z }]       place(kind) → { x, z, label } | null
     holds(post) → bool       a resident stands there: Daily puts no stranger in
     outdoor() → [{ x, z, crossing }]   those drawn out of doors: the crowd steps round them, cars stop for crossing
     draw(crowd, ox, oz)      the "stand" ones, into the street crowd: crowd.add(who, x - ox, y, z - oz, yaw, move, phase)
     plates(rec, k) → [{ flat, text "D'MELLO", x, y, z, nx, nz }]   name plates by the doors of flats with residents. C draws
                              them as ONE mesh of the storey, in rec.fd[k].G, once fd[k] is ready; gone with it
     mayHurry(R) → bool       cost() → ms per frame
   ---- R.loc: { key, tag, title, people, families, and wanted(R, h), begin(R, act, atOnce), release(R), arrive(R),
     doingText(R), resume(R), rebody(R, keepForm), approachPath(x, z, R) }: Population's functions of the same names call
     these for R.loc. wanted() changes nothing (Talk asks it hundreds of times). Acts: only names home has, never bath,
     temple or outing. "park" is the seafront here. Nobody undresses, of any age.

   ---- LVS.LocalsNav (js/06dc-localsnav.js). P below is a storey's plan, rec.fd[k].P
     street(json) → bool      take a ways file: { v, nodes: [x, z, ...] (dm, place), edges: [a, b, cross, ...],
                              doors: { rec: node }, len: { mum04a: { work: 96, school: 80, sea: 60, market: 74 } } }
     route(a, b) → { pts: [{ x, z, cross }], len } | null      a, b: { rec } or { x, z }, PLACE coordinates
     length(id, "work") → metres | null
     storey(rec, k) → S | null        only when rec.fd[k].ready and P is not null; else null. Never asks the planner, never
                              calls FlatDraw.plans. S: { more(ms) → done, path(a, b) → [{x, z}] | null, near({x, z}) → {x, z},
                              flatAt(p) → id | 0, roomAt(p) → room | null, spots(flat) → { bed: [spot], sofa: [], eat: [], cook: [],
                              desk: [], wash: [], idle: [] } }, spot: { x, z, yaw, lie | seat (heights), key }
     floor(rec, k) → S | null         the same more, path and near for shops, offices, lobbies: from rec.walls standing now.
                              Work through more(3) a frame; the shape is good until the building closes
     stairs(rec, k0, k1) → [{ x, y, z, leg: true }] | null
     match(P, families) → { mumf04: flat id }     in the order of the data, nearest in bedrooms
     Added when it was written:
     - every spot also has from { x, z }: the floor one gets to it from. Walk path(.., spot.from), then the last step (up to 2 m on
       to a bed) is the spot's own x, z. And kind (bed_double, sofa3, dining4, kitchen_hob ...), room (its id), item (its place in P.items)
     - a bed: lie, head { x, z } where the top of the head goes, two (one half of a double bed: "4:0" and "4:1"). x, z are the feet of
       somebody 1.62 m tall; lay(spot, metres tall) → { x, z } for anybody else. yaw looks from the head to the feet, as paint() wants it
     - wash: before the bathroom door, looking at it; inn { x, z } inside, at the basin; door { x, z, a, w } to shut. cook: the hob first
     - S also has done, y, P, flats, door(flat) → { x, z, w, inn, out, yaw } its front door, free(x, z), straight(a, b), room(x, z) →
       metres to the nearest wall (1 at most). path() gives null before more() is done, and starts and ends on free floor: at a and b
       themselves if they are free, else at near(a), near(b) (within 1.6 m, never through a wall). near() too may be null
     - S.behind(post) → { pts: [{ x, z } ...], tight } | null: from the floor (pts[0], where path() ends) to a post. Counters stand
       against the wall: one goes round the end of them. tight: metres a body lacks there; take posts with little of it first
     - entry(rec) → { x, z, inn, out, yaw } the street door       plates(rec, k, families) → as Locals.plates
     - stairs(): each flight as 8 points, from the floor before it (its first and last point) with the half landing between. The
       height between two points is a straight line; the real step is Interiors.groundIn(rec, x, z, y)

   ---- LVS.Where (js/06da-where.js): of(X), home(R), same(A, B)
   ---- LVS.Bharat.eye() (js/03u): the watched local while watching one, else st.player ITSELF, so code that reads
     inVehicle still works and nothing changes when nobody is watched. CityLife, Daily, Interiors (update, where) and FlatDraw
     (update, step, camera) use it: the house of whoever is watched opens, its storey is planned and furnished, and the camera
     stands in their room. Only x, y, z of the watched local are read (and state, lie, seatH, vx, vz for the camera), so set them
     as soon as they are known, also while R.hidden. The house you stand in yourself stays open meanwhile, just as it was
   ---- LVS.CityLife.mayCross(x0, z0, x1, z1) → bool: no traffic in the way of crossing there now (world coordinates).
     W.spots[i].held = true keeps the crowd off a seat; set it back to false on leaving
   ---- POSTS, places to work at: P.posts (stalls) and, while a building is open, rec.posts (js/03zb-daily.js), rec.staffAt:
     { x, z, y, yaw, sit, k, kind }: sit true: a chair; kind: the piece, "counter", "desk2" ... Same object = same post:
     R.post = q takes it, R.post = null gives it back. Not kept after the building closes

   Saves: nothing of theirs is saved except by the modules you meet them through (talk, brain, looks), by R.id.

   THIS IS A STAND-IN: the people, their families, jobs, tokens and a rough day on the clock are real; nobody has a body, so
   nobody is met: near() is empty, bring() gives null, the ways are unknown.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Locals = (function () {
  var st = null, Pop = null, cur = null, locs = {}, folks = [], fams = [], tokens = {}, turn = 0, spent = 0, NONE = [], EYE = { x: 0, y: 0, z: 0 };

  /* ---------------- where ---------------- */
  // a building's street door, from its id (place + ":b" + cm + "_" + cm), known before the map is loaded
  function doorOf(key, rec) { var D = LVS.Bharat.PLACES[key], q = /:b(-?\d+)_(-?\d+)$/.exec(rec); return { x: D.ox + q[1] / 100, z: D.oz + q[2] / 100 }; }
  function token(key, rec, k, own, kind, label) {
    var id = rec + ":" + k + ":" + (own || 0), T = tokens[id], d; if (T) return T; d = doorOf(key, rec);
    return (tokens[id] = { token: id, kind: kind, label: label, rec: rec, k: k, y: 0, occ: {}, bathBy: null, door: d, inside: { x: d.x, z: d.z }, minX: d.x - 1, maxX: d.x + 1, minZ: d.z - 1, maxZ: d.z + 1 });
  }
  function ordinal(k) { return k + (k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"); }

  /* ---------------- who ---------------- */
  function placeOf(L, key) {
    var D = L.data.places[key], o = LVS.Bharat.PLACES[L.key], q = D.post || D.at, d = D.rec ? doorOf(L.key, D.rec) : { x: o.ox + q[0], z: o.oz + q[1] };
    return { key: key, kind: D.kind, label: D.label, x: d.x, z: d.z, building: D.rec ? token(L.key, D.rec, D.k || 0, 0, "room", D.label) : null };
  }
  function settle(key, D) {
    var L = locs[key] = { key: key, tag: D.tag, title: D.title, data: D, people: [], families: [], places: {},
      wanted: wanted, begin: begin, release: release, arrive: function () {}, doingText: doingText, resume: resume, rebody: function () { return false; }, approachPath: approachPath };
    Object.keys(D.places).forEach(function (k) { L.places[k] = placeOf(L, k); });
    D.families.forEach(function (F) {
      var H = D.homes[F.home], id = D.tag + "f" + F.n, label = ordinal(F.k) + " floor, " + H.label, T = token(key, H.rec, F.k, id, "flat", label);
      var fam = { id: id, loc: L, surname: F.surname, skin: F.skin, members: [], cook: null, off: F.off, out: F.out, sea: F.sea, market: F.market,
        home: { id: T.token, label: label, kind: "flat", k: F.k, bhk: F.bhk, x: T.door.x, z: T.door.z, building: T } };
      F.who.forEach(function (q) {
        var R = Pop.make(fam, q.kind, q.role, q.first, q.seed, D.tag + F.n + q.c), O = Pop.OUTFITS[q.kind].filter(function (o) { return o.name === q.outfit; })[0], J = q.job;
        if (O) R.outfit = O.idx;
        R.loc = L; R.plKey = key; R.age = q.age; R.late = !!q.late; R.off = ((F.off || 0) + (q.off || 0)) / 60; R.jit = 0;
        R.lod = "away"; R.hidden = true; R.rec = null; R.k = 0; R.floorY = 0; R.every = 0; R.shade = false; R.root = null; R.rig = null;
        R.group = null; R.trip2 = null; R.due = 0; R.stayTo = 0; R.seenT = -1e9; R.seenAt = null; R.touchT = -1e9; R.post = null; R.flat = null;
        if (J) { var pl = L.places[J.at]; R.job = { kind: pl.kind, what: J.what, hours: [J.from, J.to], n: J.post || 0, key: J.at, place: pl, sd: {} }; }
        fam.members.push(R); L.people.push(R); folks.push(R);
      });
      var grown = fam.members.filter(function (R) { return R.role !== "kid"; });
      fam.cook = grown.filter(function (R) { return !R.job && R.kind === "woman"; })[0] || grown.filter(function (R) { return !R.job; })[0] || grown[0];
      L.families.push(fam); fams.push(fam);
    });
  }

  /* ---------------- their day (a rough one, until the real one is written) ---------------- */
  function wanted(R, h) {
    h -= R.off;
    if (h < 6 || h >= (R.role === "kid" ? 21 : 22.5) + (R.late ? 1 : 0)) return "sleep";
    if (R.job && h >= R.job.hours[0] && h < R.job.hours[1]) return "work";
    if (R.role === "kid" && h >= 8 && h < 14.5) return "school";
    if (h >= 7.6 && h < 8.1 || h >= 20 && h < 20.6) return "eat";
    return "tv";
  }
  function schoolOf(L) { for (var k in L.places) if (L.places[k].kind === "school") return L.places[k]; return null; }
  function begin(R, act) {
    release(R);
    if (act === "bath") act = "wash"; else if (act === "temple" || act === "outing") act = "park";
    var to = act === "work" && R.job ? R.job.place : act === "school" ? schoolOf(R.loc) : null, T = to ? to.building : R.family.home.building, d = T ? T.door : to;
    R.act = act; R.state = "stay"; R.path = []; R.inside = T; R.rec = T ? T.rec : null; R.k = T ? T.k : 0; R.x = d.x; R.z = d.z; R.doing = doingText(R);
  }
  function release(R) { R.pose = null; R.lie = 0; R.seatH = 0; R.post = null; R.group = null; R.trip2 = null; R.wander = false; }
  function resume(R) { R.state = "stay"; begin(R, wanted(R, Pop.hourNow())); }
  var DOING = { sleep: "asleep", nap: "having a nap", wash: "washing up", cook: "cooking", eat: "eating", tv: "watching TV", study: "doing homework", idle: "at home", school: "in class", park: "on the seafront", play: "playing", errand: "at the market", visit: "visiting friends" };
  function doingText(R) { return R.act === "work" && R.job ? R.job.what : DOING[R.act] || "at home"; }
  function approachPath(x, z, R) { return [{ x: R.x, z: R.z }]; }

  /* ---------------- each frame ---------------- */
  function update() {
    if (!st) return; var t0 = performance.now(), R = folks.length ? folks[turn = (turn + 1) % folks.length] : null, h = Pop.hourNow(), p = st.player, w;
    if (R && !R.played && !R.talk && !R.ctl && !R.gest && (w = wanted(R, h)) !== R.act) begin(R, w);
    if (p.resident && p.resident.loc) { R = p.resident; R.x = p.x; R.y = R.floorY = p.y; R.z = p.z; R.yaw = p.yaw; R.vx = R.vz = 0; R.inside = roomOf(p.x, p.y, p.z); }
    spent = spent * 0.95 + (performance.now() - t0) * 0.05;
  }

  /* ---------------- coming and going ---------------- */
  function arrive(P) { cur = P && locs[P.key] ? P : null; if (cur) locs[P.key].people.forEach(function (R) { R.lod = "ghost"; }); return Promise.resolve(); }
  function leave() { if (cur) locs[cur.key].people.forEach(function (R) { R.lod = "away"; R.hidden = true; R.post = null; }); cur = null; }
  function present() { return cur ? cur.key : null; }
  function here() { return LVS.Bharat.current() || "home"; }
  function travel(key) { return here() === key ? Promise.resolve(true) : LVS.Bharat.go(key).then(function () { return here() === key; }); }
  function bring(R) { return travel(R.plKey).then(function () { return null; }); }

  /* ---------------- asked by others ---------------- */
  function near() { if (!cur) return NONE; var y = st.player.y; return locs[cur.key].people.filter(function (R) { return R.root && R.root.visible && !R.hidden && !R.played && Math.abs(R.y - y) < 1.6; }); }
  function folk() { var L = near(), me = st && st.player.resident; return cur && me && me.loc && me.plKey === cur.key ? L.concat(me) : L; }
  function watched() { var R = st && st.watch; return cur && R && R.loc && R.plKey === cur.key ? R : null; }
  function eye() { var R = watched(); if (!R) return null; EYE.x = R.x; EYE.y = R.y; EYE.z = R.z; return EYE; }
  function street(x, z) { return LVS.Physics.groundY(x, z); }
  function viewOf(R) { if (!R.hidden) return { x: R.x, y: R.y, z: R.z, wait: false }; var d = R.inside ? R.inside.door : R; return { x: d.x, y: street(d.x, d.z), z: d.z, wait: true }; }
  function goal(R) { var q = viewOf(R); return { x: q.x, y: q.y, z: q.z, leg: q.wait }; }
  function floor(R) { return R.inside || R.rec ? R.floorY : street(R.x, R.z); }
  function step(R, x, z) { if (R.inside) return { x: R.x, z: R.z }; var q = LVS.Physics.resolveCircle(x, z, 0.24); return { x: q.x, z: q.z }; }
  function roomOf(x, y, z) {
    var I = LVS.Interiors, L = cur ? I.live() : NONE, i, R, k; for (i = 0; i < L.length; i++) { R = L[i]; if (!R.fl || !R.id || y > R.top - 0.6 || y < R.base - 0.7 || !I.has(R.rings[0], x, z)) continue; k = Math.max(0, Math.min(R.fl - 1, Math.floor((y - R.base + 0.3) / R.fh))); return token(cur.key, R.id, k, 0, "hall", k ? ordinal(k) + " floor" : "ground floor"); } return null;
  }
  function placesFor(R) { return Object.keys(R.loc.places).map(function (k) { return R.loc.places[k]; }); }
  function place(kind) { var L = cur && locs[cur.key]; if (L) for (var k in L.places) if (L.places[k].kind === kind) return L.places[k]; return null; }
  function holds(q) { return !!cur && locs[cur.key].people.some(function (R) { return R.post === q; }); }
  function find(L, id) { return L.filter(function (q) { return q.id === id; })[0] || null; }
  function mayHurry(R) {
    if (R.played || !R.inside && R.lod === "body" || watched() === R || st.elapsed - R.touchT < 120) return false; if (!cur || R.plKey !== cur.key) return true;
    if (R.rec && !LVS.Interiors.live().some(function (q) { return q.id === R.rec; })) return true;
    var p = st.player, c = st.camera.position; return st.elapsed - R.seenT > 5 && Math.hypot(p.x - R.x, p.z - R.z) > 60 && Math.hypot(c.x - R.x, c.z - R.z) > 60;
  }

  function init(state, P) {
    if (st) return; st = state; Pop = P; Object.keys(LVS.LocalsData || {}).forEach(function (k) { if (LVS.Bharat && LVS.Bharat.PLACES[k]) settle(k, LVS.LocalsData[k]); });
    folks.forEach(function (R) { begin(R, wanted(R, P.hourNow())); }); if (LVS.Bharat && LVS.Bharat._cur()) arrive(LVS.Bharat._cur());
  }
  return { init: init, update: update, arrive: arrive, leave: leave, present: present, people: function () { return folks; }, families: function () { return fams; },
    byId: function (id) { return find(folks, id); }, familyById: function (id) { return find(fams, id); }, near: near, folk: folk, travel: travel, bring: bring,
    touch: function (R) { if (R && R.loc) R.touchT = st.elapsed; }, watched: watched, eye: eye, viewOf: viewOf, goal: goal, step: step, floor: floor, roomOf: roomOf,
    placesFor: placesFor, place: place, holds: holds, outdoor: function () { return NONE; }, draw: function () {}, plates: function (rec, k) { return LVS.LocalsNav.plates(rec, k, fams.filter(function (f) { return f.home.building.rec === rec.id && f.home.k === k; })); }, mayHurry: mayHurry, cost: function () { return spent; } };
})();
