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
                back metres from the leader, single file through doors and on stairs. Under 10: always with a grown-up, who has
                time for it or works at the school. With nobody to go with they stay, and are moved only when nobody can see it
     trip2      null | { pts: [{x, y, z, leg, cross}], len, s, t0, due, from: token, to: token, act }, s metres of len done.
                (R.trip belongs to the autos and the ferry at home: never set for them)
     due        game minute they mean to arrive: they leave at due - length / speed, at most 45 min before (165 for work and
                school, where you may see them on the way: a game minute is a second, so 150 m take two hours and more)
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
     near()                   there to be met (in front of you or behind you): this place, a visible body, not hidden, not played, |dy| < 1.6 from the player
     folk()                   near() and the local you play
     travel(key) → Promise<bool>    by train if need be; "home" goes home. false: refused, change nothing about the player
     bring(R) → Promise<{ x, y, z, yaw } | null>   R can be played: you are in their place, R.root is there, and this is where
                              to stand. Storey not ready: the stairs of it; no plan in 8 s: the street door. null: could not
     touch(R)                 whoever talks to, hits or shows something to R says so: no hurrying for 2 minutes
     watched() → R | null     the local being watched here (st.watch)
     eye() → { x, y, z } | null   where the watched local really is; null when not watching one. Ask LVS.Bharat.eye()
     viewOf(R) → { x, y, z, wait }  what a camera on R looks at: R, or their street door while they can't be shown (wait: true,
                              "going in ...")
     goal(R, p) → { x, y, z, leg } | null  the next point for p on the way to R; leg true: only a way point (door, stairs, landing).
                              Arrived = no leg and |dy| < 1.2
     step(R, x, z) → { x, z } the nearest place to (x, z) that R may be moved to from where they are: along the floor they are
                              on, never through a wall, never out of the building. Fight, ActionStudio, Gestures and Collide
                              use this for R.loc, NEVER Physics.resolveCircle (with a height it throws people to the
                              player's last wall, without one it throws them out of the house)
     floor(R) → y             the floor under R, on their storey (never Physics.groundY)
     roomOf(x, y, z) → token | null       placesFor(R) → [{ kind, label, x, z }]       place(kind) → { x, z, label } | null
     schooled(rec, k) → { pupils, teachers }   how many of them belong to the classes of that storey (js/03zk-classes.js)
     holds(post) → bool       a resident stands there: Daily puts no stranger in
     outdoor() → [{ x, z, crossing }]   those drawn out of doors: the crowd steps round them, cars stop for crossing
     draw(crowd, ox, oz)      the "stand" ones, into the street crowd: crowd.add(who, x - ox, y, z - oz, yaw, move, phase)
     plates(rec, k) → [{ flat, text "D'MELLO", x, y, z, nx, nz }]   name plates by the doors of flats with residents. C draws
                              them as ONE mesh of the storey, in rec.fd[k].G, once fd[k] is ready; gone with it
     jobText(R, " at ")       "selling kulfi at the kulfi stall by the garden", the place left out where the work names it
     mayHurry(R) → bool       cost() → ms per frame
   ---- R.loc: { key, tag, title, about, front, walk, speak (js/06db-localsdata.js), people, families, and wanted(R, h), begin(R, act, atOnce), release(R), arrive(R),
     doingText(R), resume(R), rebody(R, keepForm), approachPath(x, z, R) }: Population's functions of the same names call
     these for R.loc. wanted() changes nothing (Talk asks it hundreds of times). Acts: only names home has, never bath,
     temple or outing. "park" is R.loc.front here (the seafront, the big crossing, the garden, the river steps). Nobody undresses, of any age.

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

   ---- ADDED BY PART D (nothing above changes its meaning)
     A local you PLAY (R.played): begin(R, act) only sets R.act and picks the place, they are never moved; goal(R, p) for them
                              is the next point on the way to where they should be for R.act (null: not known); arrive(R) puts
                              them in the pose on the spot (x, z, face, floorY, pose, lie, seatH)
     A local let go AWAY from their place (you took the train home as them, then became somebody else): R.played false,
                              R.hidden true and the root invisible. C puts the body away and their clock runs on as "away"
     A local moved by others: Sight and Gestures walk them with R.path = loc.approachPath(x, z, R), R.state "walk", R.then
                              { act, face }; Fight (R.ctl) and Gestures (R.gest) move them only through step(R, x, z)
     LVS.Where also has place() (in a real place with residents?), level(A, B) (heights less than 1.6 apart) and open(A, B) (level,
                              and no wall between them). Somebody of home is asked City.buildingAt wherever YOU are
     LVS.Cast.world() → "home" | "mumbai" ..., worldOf(R or family), homeSpot() → where you last stood at home, pending()
     R._acct, R._needs        their purse and hunger for the instructor's card, never saved

   Saves: nothing of theirs is saved except by the modules you meet them through (talk, brain, looks), by R.id.

   ---- ADDED BY PART C (nothing above changes its meaning)
     R.T      where they are or are going: { act, token, rec, k, x, z, yaw, out, spot, pose, lie, seat, key, label, friend }
     R.vis    drawn just now, but for whether the camera looks their way
     R.sees   in view of the camera just now (looked at every few frames)      R.v   how fast they are walking
     trip2.pts are the points of the stretch being walked (stairs and rooms are worked out as they get there)
     T.spot.pts   from the floor beside it to the very spot (a bed, behind a counter)      R.exit   the same, back to the floor
     T.low    out of doors, sitting on a step: how far below the seat the feet are (also T.seat). Moved off, they stand
     T.to     { x, y, z }: for the local you play, where R.act happens: begin() sets it, goal() leads there
     R.path   set by others while R stands (Sight): walked along, then R stands there up to 20 minutes, or until their day goes on
     mayHurry also when the clock runs faster than x5 and they are out of view. A clock set ahead or back by more than 20
              minutes puts everybody where their day has them
     eye()    also while bring() waits for somebody's storey: the stairs of it, so that it is opened and laid out
     bring(R) waits 4 s for their storey, else gives its stairs; then, if it still isn't there after 8 s and you haven't
              moved, you are put at the street door
     washing: at the basin of their own bathroom, dressed, the door open (hidden only where there is no way to it)
     rec.seats (js/03zb-daily.js): as rec.posts, the places of a class or a reading table, for those who learn there
     R.hosp   0, or the game minute they come home from hospital: run down and fetched by the ambulance (js/06zc-emergency.js).
              Until then hidden, nowhere, R.T null, R.doing "at the hospital"; nobody waits for them. Whoever leaves the place,
              or wants to play them, finds them well. admit(R, minutes), alone(R): the little ones with them wait where they are
     LVS.LocalsDraw (js/06de-localsdraw.js): bodies and who gets one, stand-ins, name plates. Used by this file only
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Locals = (function () {
  var st = null, Pop = null, cur = null, V = null, locs = {}, folks = [], fams = [], tokens = {}, turn = 0, spent = 0, was = null, NONE = [], EYE = { x: 0, y: 0, z: 0 };
  var SHUT = { s: "shut" }, HELD = { work: 1, school: 1 }, OUTDOOR = { park: 1, play: 1, errand: 1 }, HOMEACT = { sleep: 1, nap: 1, wash: 1, cook: 1, eat: 1, tv: 1, study: 1, idle: 1 };
  var CLASS = 10, OVER = 14.5, PLAY = [16, 17.6];           // school hours, and when the little ones play
  var EARLY = 45, LONG = 165, STAY = 15, GAP = 0.45;                 // game minutes they may set out early, and stay at least; metres kept between two people
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function nav() { return LVS.LocalsNav; }

  /* ================= where ================= */
  // a building's street door, from its id (place + ":b" + cm + "_" + cm), known before the map is loaded
  function doorOf(key, rec) { var D = LVS.Bharat.PLACES[key], q = /:b(-?\d+)_(-?\d+)$/.exec(rec); return { x: D.ox + q[1] / 100, z: D.oz + q[2] / 100 }; }
  function token(key, rec, k, own, kind, label) {
    var id = rec + ":" + k + ":" + (own || 0), T = tokens[id], d; if (T) return T; d = doorOf(key, rec);
    return (tokens[id] = { token: id, kind: kind, label: label, rec: rec, k: k, y: 0, occ: {}, bathBy: null, door: d, inside: { x: d.x, z: d.z }, minX: d.x - 1, maxX: d.x + 1, minZ: d.z - 1, maxZ: d.z + 1 });
  }
  function ordinal(k) { return k + (k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"); }
  function hall(rec, k) { return token(V.L.key, rec.id, k, 0, "hall", k ? ordinal(k) + " floor" : "ground floor"); }
  function recOf(id) { return id && V ? V.recs[id] || null : null; }
  function open(rec) { return !!rec && LVS.Interiors.isLive(rec) && !!rec.walls; }
  function storeyAt(rec, y) { return clamp(Math.floor((y - rec.base + 0.35) / rec.fh), 0, rec.fl - 1); }
  // the building (x, y, z) is inside of, among the open ones
  function within(x, y, z) {
    var I = LVS.Interiors, L = cur ? I.live() : NONE, i, R, k; for (i = 0; i < L.length; i++) { R = L[i]; if (!R.fl || !R.id || y > R.top - 0.6 || y < R.base - 0.7) continue; k = Math.max(0, Math.min(R.fl - 1, Math.floor((y - R.base + 0.3) / R.fh))); if (I.has(R.ringAt ? R.ringAt(k) : R.rings[0], x, z)) return R; } return null;
  }
  function roomOf(x, y, z) {
    var R = within(x, y, z); if (!R) return null; var k = Math.max(0, Math.min(R.fl - 1, Math.floor((y - R.base + 0.3) / R.fh))), N = R._nav && R._nav[k], id = N && N.s === "ok" && N.fam ? N.S.flatAt({ x: x, z: z }) : 0; return id && N.fam[id] ? N.fam[id].home.building : hall(R, k);
  }
  /* what is known of a storey: { s: "shut" (nobody can look in), "wait" (being worked out), "none" (no way about in it), "ok" }
     and then S (js/06dc-localsnav.js), t (since when), P (its plan), fam (whose flat is which) */
  function floorOf(rec, k) {
    if (!open(rec)) return SHUT; var flat = LVS.FlatDraw.at(rec, k), D = flat ? rec.fd && rec.fd[k] : null, key = flat ? D : rec.group || rec.walls, C = rec._nav || (rec._nav = {}), c = C[k]; if (flat && !D) return SHUT; if (flat && !D.ready) return { s: "wait" };
    if (!c || c.key !== key) { c = C[k] = { key: key, rec: rec, k: k, s: "wait", S: null, t: 0, P: flat ? D.P : null, fam: null }; c.S = flat ? D.P ? nav().storey(rec, k) : null : nav().floor(rec, k); if (!c.S) c.s = "none"; else V.work.push(c); }
    return c;
  }
  function dig() {                                       // the ways of a storey, a few milliseconds a frame
    var c, t = performance.now(); while (V.work.length && performance.now() - t < 3) { c = V.work[0]; var ok; try { ok = c.S.more(3); } catch (e) { c.s = "none"; V.work.shift(); if (window.console) console.warn("Locals:", e.message); continue; } if (!ok) return; V.work.shift(); c.s = "ok"; c.t = st.elapsed; if (c.P) flats(c); }
  }
  function flats(c) {                                    // which of its flats is whose
    var L = V.L.families.filter(function (F) { return F.home.building.rec === c.rec.id && F.home.k === c.k; }), M = L.length ? nav().match(c.P, L) : {}, b = c.rec.box; c.fam = {};
    L.forEach(function (F) { var id = M[F.id], T = F.home.building; if (id === undefined || id === null) return; c.fam[id] = F; F.members.forEach(function (R) { R.flat = id; }); T.y = c.rec.base + c.k * c.rec.fh; if (b) { T.minX = b[0]; T.maxX = b[1]; T.minZ = b[2]; T.maxZ = b[3]; } });
  }
  // the foot or the head of the stairs on storey k: where you step off them (down: the flight that leads down)
  function mouth(rec, k, down) { var s = rec.shaft; if (!s) return { x: rec.doors[0].x, z: rec.doors[0].z }; var F = s.F || LVS.Interiors.frame(s.x, s.z, s.a), q = F((down ? 1 : -1) * s.w / 4, -0.6); return { x: q[0], z: q[1] }; }
  function doorIn(rec) { var d = rec.doors[0]; return { x: d.x - d.nx * 0.65, z: d.z - d.nz * 0.65 }; }
  function doorOut(rec) { var d = rec.doors[0]; return { x: d.x + d.nx * 0.55, z: d.z + d.nz * 0.55 }; }
  function floorY(rec, x, z, y) { var g = rec.ground ? rec.ground(x, z, y) : rec.shaft && !rec.shaft.F ? null : LVS.Interiors.groundIn(rec, x, z, y); return g === null || g === undefined ? y : g; }
  // where somebody's feet are who stands, or sits on a step (T.low: the feet are that much farther down than the seat)
  function foot(T) { return land(T.x, T.z) - (T.low || 0); }
  function land(x, z, y) { var g = LVS.Bharat.ground(x, z, y); return g === null || g === undefined ? LVS.Physics.groundY(x, z) : g; }

  /* ================= who ================= */
  function placeOf(L, key) {
    var D = L.data.places[key], o = LVS.Bharat.PLACES[L.key], q = D.post || D.at, d = D.rec ? doorOf(L.key, D.rec) : { x: o.ox + q[0], z: o.oz + q[1] };
    return { key: key, kind: D.kind, label: D.label, x: d.x, z: d.z, yaw: D.at ? D.at[2] : undefined, wait: D.wait || null, building: D.rec ? token(L.key, D.rec, D.k || 0, 0, "room", D.label) : null };
  }
  function settle(key, D) {
    var L = locs[key] = { key: key, tag: D.tag, title: D.title, data: D, about: D.about || "an old quarter of " + LVS.Bharat.PLACES[key].city, front: D.front || "the square", walk: D.walk || "round the old streets", speak: D.speak || "Hindi", people: [], families: [], places: {},
      wanted: wanted, begin: begin, release: release, arrive: arrived, doingText: doingText, resume: resume, rebody: rebody, approachPath: approachPath };
    Object.keys(D.places).forEach(function (k) { L.places[k] = placeOf(L, k); });
    D.families.forEach(function (F) {
      var H = D.homes[F.home], id = D.tag + "f" + F.n, label = ordinal(F.k) + " floor, " + H.label, T = token(key, H.rec, F.k, id, "flat", label);
      var fam = { id: id, loc: L, surname: F.surname, skin: F.skin, members: [], cook: null, off: F.off, out: F.out, sea: F.sea, market: F.market, play: F.play || F.sea, pair: (F.pair || []).map(function (c) { return D.tag + F.n + c; }),
        home: { id: T.token, label: label, kind: "flat", k: F.k, bhk: F.bhk, x: T.door.x, z: T.door.z, building: T } };
      F.who.forEach(function (q) {
        var R = Pop.make(fam, q.kind, q.role, q.first, q.seed, D.tag + F.n + q.c), O = Pop.OUTFITS[q.kind].filter(function (o) { return o.name === q.outfit; })[0], J = q.job;
        if (O) R.outfit = O.idx;
        R.loc = L; R.plKey = key; R.age = q.age; R.late = !!q.late; R.sea = q.sea || null; R.off = ((F.off || 0) + (q.off || 0)) / 60; R.jit = 0;
        R.lod = "away"; R.hidden = true; R.rec = null; R.k = 0; R.floorY = 0; R.every = 0; R.shade = false; R.root = null; R.rig = null;
        R.group = null; R.trip2 = null; R.due = 0; R.stayTo = 0; R.seenT = -1e9; R.seenAt = null; R.touchT = -1e9; R.post = null; R.flat = null;
        R.T = null; R.v = 0; R.lat = 0; R.sees = false; R.lookT = 0; R.stuck = 0; R.push = 0; R.back = 0; R.far = {}; R.party = null; R.hosp = 0;
        if (J) { var pl = L.places[J.at]; R.job = { kind: pl.kind, what: J.what, hours: [J.from, J.to], n: J.post || 0, key: J.at, place: pl, sd: {} }; }
        fam.members.push(R); L.people.push(R); folks.push(R);
      });
      household(fam); L.families.push(fam); fams.push(fam);
    });
  }
  function free(R, a, b) { return !R.job || R.job.hours[1] <= a || R.job.hours[0] >= b; }
  function teaches(R) { return !!R.job && R.job.kind === "school"; }
  function small(R) { return R.role === "kid" && R.age < 10; }
  // who cooks; who takes the little ones to school, fetches them, and sits by while they play
  function household(F) {
    var M = F.members, grown = M.filter(function (R) { return R.role !== "kid"; }), spare = function (a, b) { return grown.filter(function (R) { return free(R, a, b); }).sort(function (p, q) { return (p.job ? 1 : 0) - (q.job ? 1 : 0) || (p.role === "elder") - (q.role === "elder"); }); };
    F.cook = grown.filter(function (R) { return !R.job && R.kind === "woman"; })[0] || grown.filter(function (R) { return !R.job; })[0] || grown[0];
    grown.forEach(function (R, i) { R.order = i; }); M.filter(function (R) { return R.role === "kid"; }).forEach(function (R, i) { R.order = i; });
    F.small = M.some(function (R) { return R.role === "kid" && R.age < 10; }); F.kids = M.some(function (R) { return R.role === "kid"; });
    var T = grown.filter(teaches)[0]; F.takes = F.small ? T || spare(7.3, CLASS + 0.4)[0] || null : null; F.fetches = F.small ? T || spare(13, 16)[0] || null : null; F.minder = F.kids ? spare(15, 17.8)[0] || null : null;      // (nobody leaves their work for it)
    F.slow = M.reduce(function (v, R) { return Math.min(v, R.speed); }, 9);
  }

  /* ================= their day =================
     wanted(R, h) only looks. Hours are when something BEGINS there: soon() has them set out as long before as the way takes.
     f: the family's hour (what they do together: meals, school, an outing); h: this person's own (all else). */
  function evening(F) { return (Pop.clock.day + (F.out || 0)) % 2 === 0; }
  function at(h, a, b) { return h >= a && h < b; }
  function working(R, h) { if (!R.job) return false; var a = R.job.hours[0], b = R.job.hours[1]; return b > 24 ? h >= a || h < b - 24 : b < a ? h >= a || h < b : h >= a && h < b; }
  function wanted(R, h) { var a = wants(R, h); return a === "visit" && friendOf(R) === R.family ? "tv" : a; }      // (nobody goes to a flat where nobody is)
  function wants(R, h0) {
    var F = R.family, f = h0 - (F.off || 0) / 60, h = h0 - R.off, late = R.late ? 1 : 0, sea = !!(F.sea || F.market);
    if (!teaches(R) && (R === F.takes && at(f, CLASS - 0.04, CLASS + 0.22) || R === F.fetches && at(f, OVER - 0.18, OVER + 0.1))) return "errand";       // school and back with the little ones
    var B = F.kids ? 7 : 7.4, run = R === F.takes || R === F.fetches;      // breakfast: early where somebody goes to school
    if (R.role === "kid") {
      if (h < 6.6 || h >= 21) return "sleep"; if (h < 6.85) return "wash"; if (at(f, B, B + 0.35)) return "eat"; if (f < CLASS) return "idle"; if (f < OVER) return "school"; if (f < 15.3) return "eat";
      if (at(f, PLAY[0], PLAY[1]) && sea && (F.minder || R.age >= 10)) return "play"; if (h < 17.7) return "study"; if (sea && evening(F) && at(f, 18, 19.3)) return "park"; if (at(f, 20, 20.6)) return "eat"; return "tv";
    }
    if (working(R, h)) return "work";
    var up = R.role === "elder" ? 5.6 : 6, bed = (R.role === "elder" ? 21.5 : 22.5) + late, J = R.job && R.job.hours, cook = F.cook === R;
    if (J && (J[1] > 24 || J[1] < J[0])) { if (at(h, (J[1] % 24) + 0.6, (J[1] % 24) + 7.5)) return "sleep"; } else if (h < up || h >= bed) return "sleep";
    if (h < up + 0.25 + R.order * 0.2 && h >= up + R.order * 0.2) return "wash";
    if (cook && (at(f, B - 0.5, B) || at(f, 19.4, 20) || !J && (run ? at(f, 11, 11.5) : at(f, 11.6, 12.7)))) return "cook";
    if (at(f, B, B + 0.35) || at(f, 20, 20.6) || !J && (run ? at(f, 11.5, 11.8) : at(f, 12.8, 13.3)) || late && at(h, 21.6, 22)) return "eat";
    if (F.minder === R && sea && at(f, PLAY[0], PLAY[1]) && F.kids) return "park";
    if (sea && evening(F) && at(f, 18, 19.3) && (!J || J[1] <= 17.5)) return "park";
    if (J) { if (sea && !run && at(h, J[1], J[1] + 1.1) && J[1] < 19 && !(evening(F) && J[1] > 16.8)) return "errand"; return h < J[0] ? "idle" : "tv"; }
    if (R.role === "elder") { if (sea && at(h, B - 1, B - 0.25)) return "park"; if (sea && !run && at(h, 9.8, 11) && R.seed % 2) return "errand"; if (!run && at(h, 13.4, 15.2)) return "nap"; if (sea && at(h, 16.2, 17.6)) return R.seed % 3 ? "park" : "visit"; return "tv"; }
    if (F.market && !run && at(h, 9.2, 10.9)) return "errand"; if (!run && at(h, 13.4, 15)) return "nap"; if (at(h, 16, 17.4)) return R.seed % 2 && sea ? "park" : "visit"; if (h < 9.2) return "idle"; return "tv";
  }
  function playtime(F) { var f = Pop.hourNow() - (F.off || 0) / 60; return at(f, 15, PLAY[1] + 0.1); }
  // on the way to school or back with a little one (whoever teaches there goes to work)
  function runs(R) { var F = R.family, f = Pop.hourNow() - (F.off || 0) / 60; return !teaches(R) && (R === F.takes && at(f, 6, 11) || R === F.fetches && at(f, 11, 16.6)); }
  // metres from their home to where act is done
  function away(R, act) {
    if (HOMEACT[act]) return 0; var K = act === "errand" && runs(R) ? "run" : act, c = R.far[K]; if (c !== undefined) return c; var L = R.loc, N = nav(), H = R.family.home, q = null, m = null, key = act === "work" ? "work" : act === "school" || act === "errand" && runs(R) ? "school" : act === "play" ? "play" : act === "park" ? "sea" : act === "errand" ? "market" : null;
    if (key) m = N.length(R.id, key); if (m === null || m === undefined) { q = act === "work" ? R.job.place : key === "school" ? schoolOf(L) : key ? spotAt(L, key === "play" ? R.family.play : key === "sea" ? R.sea || R.family.sea || R.family.market : R.family.market || R.family.sea, 0) : friendOf(R).home; m = q ? hyp(q.x - H.x, q.z - H.z) * 1.3 : 0; }
    return (R.far[K] = m + 14 + H.k * 10 + (key === "school" || key === "work" && R.job.place.kind === "school" ? 40 : 0));      // (their own rooms and stairs; and, for teachers too, who bring their own children, the queue at the school door, and the way to one's seat)
  }
  // how fast they go: brisk to work and to school, and with the family no faster than its slowest
  function pace(R, act) { var b = HELD[act] || act === "errand" && runs(R), v = act === "school" || act === "park" || act === "play" || b && act === "errand" ? R.family.slow : R.speed; return act === "school" || b && act === "errand" ? clamp(v * 1.3, 1.25, 1.6) : b ? clamp(v * 1.2, 1.1, 1.6) : v; }
  /* minutes the way takes: all of it where you may see all of it, else as much as may be in view (the rest goes by unseen) */
  function ahead(R, act, to) {
    var m = away(R, act), v = pace(R, to); if (watched() === R) return Math.min(LONG, m / v); if (!cur || !V || R.plKey !== cur.key) return Math.min(EARLY, m / v);
    var e = V.eye, H = R.family.home, q = to === "work" ? R.job.place : HELD[to] || runs(R) && to === "errand" ? schoolOf(R.loc) : null, long = !!q; if (!q) return Math.min(EARLY, m / v);
    var a = hyp(e.x - H.x, e.z - H.z) < 85, b = hyp(e.x - q.x, e.z - q.z) < 130; return Math.min(long ? LONG : EARLY, (b || a && q.kind === "school" ? m : a ? Math.min(m, 115) : Math.min(m, 45)) / v);
  }
  // what they should set out for now, and when they mean to be there
  function soon(R, h, now) {
    var a = wanted(R, h), t, b, w; if (now < R.due + 15 && R.act !== a) for (t = 0.02; t < 0.3; t += 0.09) { b = wanted(R, (h + Math.max(0, R.due - now) / 60 + t) % 24); if (b === R.act) return null; }      // (there before time: they stay)
    if (HOMEACT[a] && atSchool(R) && R.job && !HELD[R.act] && (w = R.job.hours[0] + R.off - h) > 0 && w < 2) return { act: "work", due: now + w * 60 };      // (from the school gate straight on to work)
    if (a !== R.act) return { act: a, due: now + away(R, HOMEACT[a] ? R.act : a) / R.speed };
    if (HELD[a]) return null;                            // nobody leaves work or class before time
    for (t = 0.05; t <= LONG / 60; t += 0.05) { b = wanted(R, (h + t) % 24); if (b === a) continue; if (HOMEACT[b] && HOMEACT[a]) return null; w = ahead(R, HOMEACT[b] ? a : b, b); if (a === "sleep") w = Math.min(w, 60); return t * 60 <= w ? { act: b, due: now + t * 60 } : null; }
    return null;
  }

  /* ================= where that is ================= */
  function schoolOf(L) { for (var k in L.places) if (L.places[k].kind === "school") return L.places[k]; return null; }
  function spotAt(L, key, i) { var D = key && L.data.spots[key], o = LVS.Bharat.PLACES[L.key], q; if (!D || !D.at.length) return null; q = D.at[i % D.at.length]; return { x: o.ox + q[0], z: o.oz + q[1], yaw: q[2], low: q[3], label: D.label, key: key }; }
  // somebody of that family up and at home now, to open the door and sit with them
  function hosts(F, h) { return F.members.some(function (M) { var a = wants(M, h); return a === "tv" || a === "idle" || a === "cook" || a === "study" || a === "eat"; }); }
  function friendOf(R) { var h = Pop.hourNow(), L = R.loc.families.filter(function (F) { return F === R.family || hosts(F, h); }), i = L.indexOf(R.family), k, F, b = null, bd = 1e9; if (L.length < 2) return R.family; for (k = 0; k < L.length; k++) { F = L[(i + 1 + (k + R.seed + Pop.clock.day) % (L.length - 1)) % L.length]; var d = hyp(F.home.x - R.family.home.x, F.home.z - R.family.home.z); if (F !== R.family && d < 60) return F; if (F !== R.family && d < bd) { bd = d; b = F; } } return b || R.family; }
  // room to stand near (x, z): nobody else's place, dry, off the road, clear of walls and posts
  function roomy(R, x, z, wide) {
    var k, a, r, X, Z, C = LVS.CityLife && LVS.CityLife._ ? LVS.CityLife._() : null, P = cur, c; if (!P) return { x: x, z: z };
    for (k = 0; k < 40; k++) {
      r = k ? 0.95 * Math.ceil(k / 7) : 0; a = k * 2.399 + (R.seed % 7); X = x + Math.cos(a) * r; Z = z + Math.sin(a) * r; if (r > (wide || 4)) break;
      if (V.L.people.some(function (o) { return o !== R && o.T && o.T.out && hyp(o.T.x - X, o.T.z - Z) < 0.9 || o !== R && !o.hidden && !o.rec && hyp(o.x - X, o.z - Z) < 0.6; })) continue;
      if (LVS.Physics.resolveCircle(X, Z, 0.3).hit || LVS.Bharat.ground(X, Z) === null) continue; if (P.kind) { var i = Math.floor((X - P.ox + 400) * 2), j = Math.floor((Z - P.oz + 400) * 2); if (k && P.kind[j * 1600 + i] === 1) continue; }
      if (C && C.ready && C.here && C.here.some(function (q) { return hyp(q.x + P.ox - X, q.z + P.oz - Z) < 0.7; })) continue; return { x: X, z: Z };
    } c = LVS.Physics.resolveCircle(x, z, 0.3); return { x: c.x, z: c.z, full: true };
  }
  // a free one of the places of a spot, 0.9 m from everybody else's; nearest to (x, z) first
  function vacant(R, key, x, z) {
    var D = R.loc.data.spots[key], o = LVS.Bharat.PLACES[R.loc.key], L; if (!D) return null; L = D.at.map(function (q) { return { x: o.ox + q[0], z: o.oz + q[1], yaw: q[2], low: q[3] }; }).sort(function (a, b) { return hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z); });
    for (var i = 0; i < L.length; i++) { var c = roomy(R, L[i].x, L[i].z, 0.1); if (!c.full) { c.yaw = L[i].yaw; c.low = L[i].low; return c; } } return null;
  }
  function target(R, act, by) {
    var L = R.loc, F = R.family, T = { act: act, token: null, rec: null, k: 0, x: 0, z: 0, yaw: null, out: false, spot: null, label: "", friend: null, fam: null, run: false, wander: false }, pl = null, sp = null, q, d, e, o;
    function into(tk, fam) { T.token = tk; T.rec = tk.rec; T.k = tk.k; T.x = tk.door.x; T.z = tk.door.z; T.label = tk.label; T.fam = fam || null; }
    if (act === "work" && R.job) pl = R.job.place; else if (act === "school") pl = schoolOf(L);
    else if (act === "errand" && runs(R) && (q = schoolOf(L))) { d = recOf(q.building && q.building.rec); T.run = true; T.out = true; T.label = q.label; T.x = q.x; T.z = q.z; if (q.wait) { sp = LVS.Bharat.PLACES[L.key]; e = q.wait[L.families.indexOf(F) % q.wait.length]; T.yaw = Math.atan2(q.x - sp.ox - e[0], q.z - sp.oz - e[1]); q = roomy(R, sp.ox + e[0], sp.oz + e[1]); T.x = q.x; T.z = q.z; sp = null; } else if (d) { d = d.doors[0]; e = L.families.indexOf(F); o = (e % 2 ? 1 : -1) * (2.3 + (e >> 1) % 4 * 0.95); T.x += d.nx * 1.5 - d.nz * o; T.z += d.nz * 1.5 + d.nx * o; T.yaw = Math.atan2(-d.nx, -d.nz); q = roomy(R, T.x, T.z); T.x = q.x; T.z = q.z; } }
    else if (act === "errand") sp = spotAt(L, F.market, Math.floor(R.rnd() * 9)) || spotAt(L, F.sea, 0);
    else if (act === "park" || act === "play") sp = spotAt(L, act === "play" || by && by.key === F.play || F.minder === R && playtime(F) ? F.play : R.sea && !(evening(F) && at(Pop.hourNow(), 16.8, 20)) ? R.sea : F.sea, Pop.clock.day) || spotAt(L, F.market, 0);
    else if (act === "visit") { T.friend = friendOf(R); into(T.friend.home.building, T.friend); }
    if (pl && pl.building) into(pl.building);
    else if (pl) { T.out = true; T.x = pl.x; T.z = pl.z; T.label = pl.label; T.yaw = pl.yaw === undefined ? null : pl.yaw; T.wander = pl.kind === "sweep"; if (pl.kind === "cart") stall(R, T); else if (cur && act !== "work") { q = roomy(R, T.x, T.z); T.x = q.x; T.z = q.z; } }
    if (sp) { T.out = true; T.label = sp.label; T.wander = true; T.key = sp.key; T.yaw = sp.yaw === undefined ? null : sp.yaw; if (by) { T.x = by.x; T.z = by.z; } else { T.x = sp.x; T.z = sp.z; } if (cur) { q = vacant(R, sp.key, T.x, T.z) || roomy(R, T.x, T.z, 8); T.x = q.x; T.z = q.z; if (q.yaw !== undefined) T.yaw = q.yaw; if (q.low) { T.low = T.seat = q.low; T.pose = "tv"; T.wander = false; } } T.bx = T.x; T.bz = T.z; }
    if (!T.out && !T.rec) into(F.home.building, F); if (T.rec === F.home.building.rec && T.token === F.home.building) T.fam = F;
    return T;
  }
  function stall(R, T) {                                  // behind the stall nearest to where it should be
    if (!cur || !cur.posts) return; var L = cur.posts.map(function (q) { return [hyp(q.x - T.x, q.z - T.z), q]; }).filter(function (q) { return q[0] < 9 && !(holder(q[1]) && holder(q[1]) !== R); }).sort(function (a, b) { return a[0] - b[0]; }), q = L[Math.min(R.job.n || 0, L.length - 1)]; if (!q) return; T.post = q[1]; T.x = q[1].x; T.z = q[1].z; T.yaw = q[1].yaw; T.pose = "counter";
  }

  /* ---- the very spot: a bed, a chair, behind the counter (once the storey is known) ---- */
  function keep(R, tk, key) { R.spotTok = tk; R.spotKey = key; tk.occ[key] = R; }
  function mine(R, tk, s) { var o = tk.occ[s.key]; return !o || o === R; }
  function beds(F, L) {                                   // a couple has the double bed, each child one of its own; nobody shares with a child
    var B = [], M = {}; L.forEach(function (s) { var b = B.filter(function (b) { return b.some(function (q) { return hyp(q.x - s.x, q.z - s.z) < 1.25; }); })[0]; if (b) b.push(s); else B.push([s]); });
    var grown = F.members.filter(function (R) { return R.role !== "kid"; }).sort(function (a, b) { return (a.role === "elder") - (b.role === "elder"); }), kids = F.members.filter(function (R) { return R.role === "kid"; }), two = B.filter(function (b) { return b.length > 1; }), one = B.filter(function (b) { return b.length === 1; });
    if (F.pair.length === 2 && two.length) { var b2 = two.shift(); M[F.pair[0]] = b2[0]; M[F.pair[1]] = b2[1]; } grown.forEach(function (R) { if (M[R.id]) return; var b = one.shift() || two.shift(); if (b) M[R.id] = b[0]; });
    kids.forEach(function (R) { var b = one.shift() || two.shift(); if (b) M[R.id] = b[0]; }); return M;
  }
  function basin(c, flat) { var L = (c.P && c.P.items || []).filter(function (q) { return q.flat === flat && q.name === "washbasin" && !q.hide; })[0]; if (!L) return null; var x = L.x + Math.sin(L.ry) * 0.72, z = L.z + Math.cos(L.ry) * 0.72, n = c.S.near({ x: x, z: z }); return n && hyp(n.x - x, n.z - z) < 0.3 ? { x: n.x, z: n.z, yaw: L.ry + Math.PI, key: "basin" } : null; }
  // no bed left: along the sofa, head at one end. Whoever still sits there gets up and looks for another seat
  function couch(R, tk, L) {
    var G = {}, k, A, i, tall = Pop.KINDS[Pop.formOf(R)].h * R.height; L.forEach(function (q) { var id = q.key.split(":")[0]; (G[id] = G[id] || []).push(q); });
    for (k in G) {
      A = G[k]; if (A.length < 2 || !mine(R, tk, { key: k + ":lie" })) continue; var a = A[0], b = A[0], d = 0; A.forEach(function (p) { A.forEach(function (q) { var l = hyp(p.x - q.x, p.z - q.z); if (l > d) { d = l; a = p; b = q; } }); }); if (d < 0.4) continue; var ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, half = (d + d / (A.length - 1)) / 2, cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, h = Math.max(Math.min(half - 0.06, tall / 2 + 0.1), tall - half - 0.25);
      for (i = 0; i < A.length; i++) { var o = tk.occ[A[i].key]; if (o && o !== R) { unhold(o); if (o.T && o.T.spot) o.T.spot = null; } } return { x: cx + ux * (h - tall), z: cz + uz * (h - tall), yaw: Math.atan2(-ux, -uz), key: k + ":lie", long: true, from: A[0].from };
    } return null;
  }
  // no chair or sofa left: on the edge of a bed, feet on the floor
  var SITS = { tv: 1, eat: 1, study: 1 };
  function edge(R, tk, L) {
    for (var i = 0; i < L.length; i++) { var s = L[i], f = s.from, h = s.head; if (!f || !h || s.kind === "bunk" || !mine(R, tk, s) || !mine(R, tk, { key: s.key + "e" })) continue; var x = s.x + (h.x - s.x) * 0.45, z = s.z + (h.z - s.z) * 0.45, ux = h.x - s.x, uz = h.z - s.z, l = hyp(ux, uz) || 1, o; ux /= l; uz /= l; o = (f.x - x) * -uz + (f.z - z) * ux; if (Math.abs(o) < 0.35) continue; var e = o > 0 ? 1 : -1, w = clamp(Math.abs(o) - 0.36, 0.12, 0.5) * e, t = clamp((f.x - x) * ux + (f.z - z) * uz, -0.45, 0.35); return { x: x + ux * t - uz * w, z: z + uz * t + ux * w, yaw: Math.atan2(-uz * e, ux * e), seat: 0.5, key: s.key + "e", from: f }; } return null;
  }
  /* a place to eat, and always a seat: at the table; without one all together on a mat on the floor; where there is no room for
     that on the sofa, the edge of a bed or, last of all, cross-legged where they are, plate in the lap (js/06df-localsmeals.js) */
  function skirted(R) { return Pop.residentOutfits(R)[R.outfit].pieces.some(function (p) { return p.kind === "saree" || p.kind === "skirt"; }); }      // (they fold their legs to the side)
  function dines(R, tk, F, S, id, H, try1) { var s = try1(H.eat, R.order), M; if (!s && !(H.eat || []).length && S.meal) { M = S.meal(id, F.members.length); if (M && F === R.family) s = try1(M, F.members.indexOf(R)); } return s || try1(H.sofa); }
  var SEATED = { tv: 1, eat: 1, study: 1 };
  function fix(R, T, c) {
    if (T.spot && (T.c === c || T.put)) return T.spot; var rec = c.rec, S = c.S, s = null, q, L, i, tk = T.token, F = T.fam, act = T.act; T.c = c; T.spot = null; unhold(R);
    if (F) {
      var id = F.members[0].flat, H = id === null || id === undefined ? null : S.spots(id), try1 = function (L, n) { for (var i = 0; L && i < L.length; i++) { var q = L[(i + (n || 0)) % L.length]; if (mine(R, tk, q) && mine(R, tk, { key: q.key.split(":")[0] + ":lie" })) return q; } return null; };
      if (H) {
        if (act === "sleep" || act === "nap") { s = F === R.family ? beds(F, H.bed || [])[R.id] : null; if (s && !mine(R, tk, s)) s = null; if (!s) s = couch(R, tk, H.sofa || []); if (s && s.long) s = Object.assign({}, s, { lie: 0.47 }); else if (s && s.head) { q = nav().lay(s, Pop.KINDS[Pop.formOf(R)].h * R.height); s = Object.assign({}, s, { x: q.x, z: q.z }); } else if (s) s = Object.assign({}, s, { lie: s.lie || s.seat || 0.42, seat: 0 }); }
        else if (act === "eat") s = dines(R, tk, F, S, id, H, try1); else if (act === "tv" || act === "visit") s = try1(H.sofa) || try1(H.eat); else if (act === "study") s = try1(H.desk) || try1(H.eat); else if (act === "cook") s = try1(H.cook); else if (act === "wash") { s = basin(c, id); if (s && !mine(R, tk, s)) s = null; if (!s) s = try1(H.wash); }
        if (!s && SITS[act]) s = edge(R, tk, H.bed || []); if (!s) { s = try1(H.idle, R.seed % 5); if (s && act === "eat") s = Object.assign({}, s, { seat: 0.07, food: "floor" }); } if (s && act === "eat" && s.seat && !s.food) s = Object.assign({}, s, { food: "lap" });
      }
      if (!s) { L = S.near(mouth(rec, c.k, true)); if (L && c.k > 0 && !H) L = null; if (L) s = { x: L.x, z: L.z, yaw: 0, key: "hall" + R.id }; }
    } else {
      L = (T.act === "school" ? (rec.seats || []) : []).concat(T.act === "work" ? (rec.posts || []).slice().sort(function (a, b) { return fits(R, b) - fits(R, a); }) : NONE, rec.staffAt || NONE).filter(function (q, i, A) { return A.indexOf(q) === i && !q.crowd && (q.k || 0) === c.k && Math.abs(q.y - rec.base - c.k * rec.fh) < 1; });
      if (T.act === "school") L = L.map(function (q, i) { return [(i * 7 + R.seed) % 97, q]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (q) { return q[1]; }); var from = S.near(c.k ? mouth(rec, c.k, true) : doorIn(rec)), n = T.act === "work" ? R.job.n || 0 : 0;
      L = L.slice(0, 24).map(function (q) { var B = holder(q) && holder(q) !== R ? null : S.behind ? S.behind(q) : { pts: [q], tight: 0 }, g = B && S.near(B.pts[0]); return g && S.path(from, g) ? { q: q, pts: B.pts, tight: B.tight, fit: act === "work" ? fits(R, q) : 0 } : null; }).filter(Boolean).sort(function (a, b) { return b.fit - a.fit || (a.tight > 0.15) - (b.tight > 0.15); });
      if (!L.length && act === "work" && !(rec.posts || []).length && !rec.staffAt && st.elapsed - c.t < (R.job.kind === "hotel" ? 12 : 1.5)) return null;      // (the grand hotel says a little later where its people stand)
      if (L.length) { if (L[0].fit > 1) L = L.filter(function (e) { return e.fit === L[0].fit; }); q = L[Math.min(n, L.length - 1)]; T.post = q.q;      // (a cook to the stove, a teacher to a board, a clerk to a desk: to which of them is their number)
        s = { x: T.post.x, z: T.post.z, yaw: T.post.yaw, seat: T.post.sit ? T.post.h || 0.45 : 0, key: "p" + T.post.x.toFixed(2) + "_" + T.post.z.toFixed(2), pts: q.pts }; }
      else for (i = 0; from && i < 24 && !s; i++) { var b = rec.box,      // (not in the doorway: nobody could get past)
        u = rngs(R.seed * 3 + i * 17), v = rngs(R.seed * 5 + i * 29), p = S.near({ x: b[0] + (b[1] - b[0]) * u, z: b[2] + (b[3] - b[2]) * v }); if (p && hyp(p.x - from.x, p.z - from.z) > 1.8 && LVS.Interiors.has(rec.rings[0], p.x, p.z) && !V.L.people.some(function (o) { return o !== R && o.T && o.T.spot && o.T.rec === T.rec && o.T.k === T.k && hyp(o.T.spot.x - p.x, o.T.spot.z - p.z) < 0.9; }) && S.path(from, p)) s = { x: p.x, z: p.z, yaw: u * 6.28, key: "s" + R.id }; }
    }
    if (!s) return null; var kind = String(s.kind || ""); s = T.spot = { x: s.x, z: s.z, yaw: s.yaw, lie: s.lie || 0, seat: s.seat || 0, key: s.key, food: s.food || null, top: s.top || 0, mat: s.mat || null, pose: null, pts: (s.pts || (s.from ? [s.from] : [])).concat([{ x: s.x, z: s.z }]) };
    if (s.seat && /^(sofa|armchair)/.test(kind)) { var on = Math.max(0, 0.43 - 0.24 * Pop.KINDS[Pop.formOf(R)].h * R.height); s.x += Math.sin(s.yaw) * on; s.z += Math.cos(s.yaw) * on; s.pts[s.pts.length - 1] = { x: s.x, z: s.z }; }      // (short legs don't reach over a deep cushion: they sit nearer the edge)
    if (s.lie && Pop.KINDS[Pop.formOf(R)].ownBody) s.lie += 0.07;      // (these bodies lie flat, the pillow no lower for it)
    s.pose = s.lie ? "sleep" : act === "work" || act === "school" ? s.seat ? "study" : R.job && /teach/i.test(R.job.what) ? "teach" : T.post && T.post.kind === "stove" ? "cook" : "counter" : act === "visit" ? s.seat ? "tv" : null : SEATED[act] ? s.seat ? s.food === "floor" ? skirted(R) ? "eatside" : "eatfloor" : act : null : act === "cook" || act === "wash" ? act : s.seat ? "tv" : null; if (act === "wash" && s.key !== "basin") s.pose = null;
    keep(R, tk, s.key); if (T.post) R.post = T.post; return s;
  }
  function rngs(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function fits(R, q) { var w = R.job.what + " " + R.job.kind, k = q.kind || ""; return /teach/i.test(w) && /^board/.test(k) || /weav/i.test(w) && k === "loom" ? 4 : /cook|chef|kitchen|chai/i.test(w) && k === "stove" ? 3 : /office|clinic|doctor|account|clerk|teach/i.test(w) && /desk|office/.test(k) ? 2 : /counter|teller|display/.test(k) ? 1 : 0; }
  function holder(q) { for (var L = V ? V.L.people : NONE, i = 0; i < L.length; i++) if (L[i].post === q) return L[i]; return null; }
  function unhold(R) { if (R.spotTok && R.spotTok.occ[R.spotKey] === R) delete R.spotTok.occ[R.spotKey]; R.spotTok = null; R.spotKey = null; R.post = null; }

  /* ================= setting out ================= */
  function release(R) { unhold(R); R.pose = null; R.lie = 0; R.seatH = 0; R.group = null; R.trip2 = null; R.wander = false; R.crossing = false; }
  function begin(R, act, atOnce, due, by) {
    if (act === "bath") act = "wash"; else if (act === "temple" || act === "outing") act = "park";
    var q = R.trip2, T; if (!atOnce && !R.played && q && q.act === act && R.T && due === undefined) { R.state = "walk"; return; }      // (after a word on the way: they carry on)
    T = target(R, act, by); release(R); R.act = act; R.T = T; R.path = []; R.timer = 0; R.then = { act: act, at: T.token, friend: T.friend, place: T.label }; R.dest = { x: T.x, y: R.floorY, z: T.z }; if (T.out && T.post) R.post = T.post; R.due = due === undefined ? 0 : due;
    if (R.played) { aim(R); R.doing = doingText(R); return; }
    if (atOnce || !cur || R.plKey !== cur.key || R.hidden && R.lod !== "body" && T.rec && T.rec === R.rec && !open(recOf(T.rec))) { put(R); R.doing = doingText(R); return; }
    var L = way(R, R.rec, R.k, T.rec, T.k); R.trip2 = { act: act, legs: L, i: 0, pts: [], len: L.reduce(function (n, g) { return n + g.len; }, 0), s: 0, t0: Pop.gameNow(), due: R.due, from: R.inside, to: T.token, wait: 0 }; R.state = "walk"; R.face = null; R.doing = doingText(R);
  }
  // straight there: only when nobody can see it, or as the place is laid out
  function put(R) {
    var T = R.T, s; R.trip2 = null; R.state = "stay"; R.group = null; R.path = []; R.v = R.vx = R.vz = R.lat = 0; R.hidden = true; R.crossing = false; R.x = T.x; R.z = T.z; R.rec = T.rec; R.k = T.k; R.inside = T.token; T.spot = null; R.stuck = R.push = R.back = 0;
    if (cur && R.plKey === cur.key) R.floorY = R.y = T.rec ? (s = recOf(T.rec)) ? s.base + T.k * s.fh : 0 : foot(T); there(R);
  }
  // they are there: how they sit, stand or lie, and how long they stay
  function there(R) {
    var T = R.T, s = T.spot || T, step = R.trip2 && R.trip2.legs[0].t === "free"; R.trip2 = null; R.exit = T.spot ? T.spot.pts : null; R.state = "stay"; R.v = R.vx = R.vz = 0; R.crossing = false; R.pose = s.pose || null; R.lie = s.lie || 0; R.seatH = s.seat || 0; R.wander = !!T.wander; R.timer = T.wander ? R.act === "play" ? 1 + R.rnd() * 5 : 8 + R.rnd() * 14 : 0; if (s.yaw !== null && s.yaw !== undefined) R.face = s.yaw; if (R.lie || R.seatH) R.yaw = R.face; if (T.low && cur) R.floorY = foot(T); if ((T.out || T.friend) && !step) R.stayTo = Math.max(R.stayTo, Pop.gameNow() + STAY); R.doing = doingText(R);
  }
  function arrived(R) {                                   // (you, living their day, have got there: js/06c-cast.js)
    if (!R.T) return; if (!R.played) { put(R); return; } there(R); if (R.T.spot) { R.x = R.T.spot.x; R.z = R.T.spot.z; } else if (R.T.out) { R.x = R.T.x; R.z = R.T.z; } if (R.T.to) R.floorY = R.y = R.T.to.y - (R.T.low || 0);
  }
  function aim(R) { var T = R.T, rec = recOf(T.rec), c = rec ? floorOf(rec, T.k) : null, s = c && c.s === "ok" ? fix(R, T, c) : null; T.to = s ? { x: s.x, y: rec.base + T.k * rec.fh, z: s.z } : { x: T.x, y: rec ? T.k ? rec.base + T.k * rec.fh : rec.base : cur ? land(T.x, T.z) : 0, z: T.z }; if (rec && !s && T.k) { s = mouth(rec, T.k, true); T.to.x = s.x; T.to.z = s.z; } }
  // back to their day, from wherever they stand now
  function resume(R) { R.state = "stay"; locate(R); release(R); if (small(R) && cur && R.plKey === cur.key) { stand(R); return; } if (!cur || R.plKey !== cur.key) begin(R, wanted(R, Pop.hourNow()), true); else { R.hidden = false; begin(R, wanted(R, Pop.hourNow()), false, Pop.gameNow()); } }
  // a little one alone somewhere (you were them): they stay there, until nobody looks
  function stand(R) { var y = null; R.hidden = false; R.act = "idle"; R.trip2 = null; R.group = null; R.party = null; R.exit = null; R.T = { act: "idle", token: R.inside, rec: R.rec, k: R.k, x: R.x, z: R.z, yaw: y, out: !R.rec, label: "", friend: null, fam: null, run: false, wander: false, put: Pop.gameNow() + 1, spot: R.rec ? { x: R.x, z: R.z, yaw: y, lie: 0, seat: 0, key: "put" + R.id, pose: null, pts: [{ x: R.x, z: R.z }] } : null, c: R.rec ? floorOf(recOf(R.rec), R.k) : null }; R.doing = doingText(R); }
  function locate(R) { if (!cur || R.plKey !== cur.key) return; var tk = roomOf(R.x, R.y || R.floorY, R.z); R.inside = tk; R.rec = tk ? tk.rec : null; R.k = tk ? tk.k : 0; }
  function rebody(R) { if (R.played) return false; LVS.LocalsDraw.drop(R); return true; }

  /* a way is made of legs: in (across a storey), up (stairs), out (along the street), free (a few steps over open ground).
     What a leg looks like is found when they get to it; until then only its length is guessed */
  function leg(t, rec, k, a, b, len) { return { t: t, rec: rec, k: k, a: a, b: b, len: len, d: 0, pts: null, S: null, s: "" }; }
  function way(R, r0, k0, r1, k1) {
    var L = [], A = recOf(r0), B = recOf(r1), me = "me"; if (r0 && !A) r0 = null; if (r1 && !B) return [leg("free", null, 0, me, "end", 1)];
    if (A && r0 === r1) { if (k0 === k1) return [leg("in", A, k0, me, "end", 6)]; return [leg("in", A, k0, me, k0 > k1 ? "down" : "up", 7), stairs(A, k0, k1), leg("in", B, k1, k0 > k1 ? "up" : "down", "end", 7)]; }
    if (A) { if (k0) L.push(leg("in", A, k0, me, "down", 7), stairs(A, k0, 0), leg("in", A, 0, "up", "door", 6)); else L.push(leg("in", A, 0, me, "door", 6)); }
    var g = leg("out", null, 0, A ? A : me, B ? B : "end", 0), a = A ? doorOut(A) : R, b = B ? doorOut(B) : R.T; g.len = hyp(a.x - b.x, a.z - b.z) * 1.3 + 0.5; L.push(g);
    if (B) { if (k1) L.push(leg("in", B, 0, "door", "up", 6), stairs(B, 0, k1), leg("in", B, k1, "down", "end", 7)); else L.push(leg("in", B, 0, "door", "end", 6)); }
    return L;
  }
  function stairs(rec, a, b) { var g = leg("up", rec, a, null, null, Math.abs(a - b) * 10.5); g.k1 = b; return g; }
  function spotOf(R, g, w) {
    if (w === "me") return { x: R.x, z: R.z }; if (w === "end") return g.t === "in" ? R.T.spot : { x: R.T.x, z: R.T.z }; if (w === "door") return doorIn(g.rec); if (w === "down") return mouth(g.rec, g.k, true); if (w === "up") return mouth(g.rec, g.k, false); return w;
  }
  // whoever waits outside for children goes home the way they do, from the door they come out of (from where they stand the other way round may be shorter)
  function comesOutOf(R) {
    var G = R.group, b = null; if (G && G.lead === R && G.all) G.all.forEach(function (M) { var q = M !== R && M.trip2, g = q && q.legs.filter(function (e) { return e.t === "out"; })[0]; if (g && g.a && g.a.doors && hyp(g.a.doors[0].x - R.x, g.a.doors[0].z - R.z) < 9) b = g.a; }); return b;
  }
  // … and whoever walks with somebody takes the same way: from where they are over to it, if nothing stands in between, or out of the
  // same door; and at its end over to their own place. → its points; null: a way of their own; "wait": theirs isn't found yet
  function theirWay(R, g) {
    var G = R.group, L = G && G.lead, q = L && L !== R && L.plKey === R.plKey && L.trip2, e = q && q.legs[q.i], i, k, d, two, b = 0, bd = 1e9, p, n, own = g.b === "end", door = g.a !== "me";
    // (out of the door before them, as the little ones go, or after them: it is the same street all the same)
    if (e && e.t !== "out" && door) e = q.legs.filter(function (f) { return f.t === "out"; })[0];
    if (!e || e.t !== "out" || (own ? e.b !== "end" || hyp(L.T.x - R.T.x, L.T.z - R.T.z) > 25 : !g.b.id || e.b.id !== g.b.id) || (door ? e.a !== g.a : hyp(L.x - R.x, L.z - R.z) > 25)) return null;
    if (!e.pts && e !== q.legs[q.i]) { p = q.pts; e.s = chart(L, e); q.pts = p; }      // (whoever takes them is still inside: their way is found now, for both)
    if (!e.pts) return (g.wait = (g.wait || 0) + 1) < 30 ? "wait" : null;
    if (door) p = e.pts.slice(); else {
      on(e, e.d); k = O.i; p = [{ x: O.x, z: O.z }].concat(e.pts.slice(k)); q = g.near && track(R, e, k, p[0]); for (i = 0; i < Math.min(p.length, g.near ? 1 : 10); i++) { d = hyp(p[i].x - R.x, p[i].z - R.z) + i * 0.5; if (d < bd) { bd = d; b = i; } }
      if (q) p = q; else { d = around(R, p[b]); if (d === "wait" || !d) return d; two = d.length > 0; p = [{ x: R.x, z: R.z }].concat(d, p.slice(b)); } }
    if (!own) return p;
    for (bd = 1e9, n = p.length - 1, i = n; i > 0 && i > n - 12 && !(i < n && p[i + 1].cross); i--) { d = hyp(p[i].x - R.T.x, p[i].z - R.T.z) + (n - i) * 0.5; if (d < bd && clear(p[i].x, p[i].z, R.T.x, R.T.z)) { bd = d; b = i; } }
    if (bd < 1e9) return p.slice(0, b + 1).concat([{ x: R.T.x, z: R.T.z }]); d = around(p[n], R.T, two); return d === "wait" || !d ? d : p.concat(d, [{ x: R.T.x, z: R.T.z }]);
  }
  // from a to b, a few steps off: straight over; with something in between, round it (not off by a way of their own, to stand somewhere
  // alone until the other has come round). null: that is farther than 40 m
  // (one search a frame; two: the second one of the same way, else it would wait for ever)
  function around(a, b, two) {
    if (clear(a.x, a.z, b.x, b.z)) return []; if (V.asked === V.frame && !two) return "wait"; V.asked = V.frame; var c = nav().route({ x: a.x - cur.ox, z: a.z - cur.oz }, { x: b.x - cur.ox, z: b.z - cur.oz }), m = 0, p; if (!c || !c.pts || !c.pts.length) return null;
    p = c.pts.map(function (q) { return { x: q.x + cur.ox, z: q.z + cur.oz, cross: !!q.cross }; }); p.forEach(function (q, i) { if (i) m += hyp(q.x - p[i - 1].x, q.z - p[i - 1].z); }); return m > 40 ? null : p;
  }
  // … behind them on the same street: in their track, over to where they walked just now (at: where they are, on their piece k). null: that is not near, or not free
  function track(R, e, k, at) {
    var i, a, b, t, l, x, z, d, bd = 5, best = null, n = 0; for (i = k; i > 0 && n < 14; i--) { a = e.pts[i - 1]; b = i === k ? at : e.pts[i]; l = hyp(b.x - a.x, b.z - a.z); n += l; if (l < 0.05) continue; t = clamp(((R.x - a.x) * (b.x - a.x) + (R.z - a.z) * (b.z - a.z)) / (l * l), 0, 1); x = a.x + (b.x - a.x) * t; z = a.z + (b.z - a.z) * t; d = hyp(x - R.x, z - R.z); if (d < bd && clear(R.x, R.z, x, z)) { bd = d; best = [{ x: R.x, z: R.z }, { x: x, z: z }].concat(e.pts.slice(i)); } }
    return best;
  }
  // a child on the street goes to whoever takes them, where they are now, and on along their way. → done? (else their old way holds)
  function goTo(R, q, g) {
    var a = g.a, P = g.pts, S = g.S, n = g.len, d = g.d, i = g.i, o = g.over, p; g.a = "me"; g.near = true; p = theirWay(R, g); g.near = false; if (!p || p === "wait") { g.a = a; if (p) { q.goT = 1; q.goN--; } return false; }
    g.pts = null; g.d = 0; g.join = p; g.s = chart(R, g); g.join = null; if (g.s !== "ok") { g.a = a; g.pts = P; g.S = S; g.len = n; g.d = d; g.i = i; g.over = o; g.s = "ok"; return false; }
    q.pts = g.pts; g.over = 0; q.markI = -1; q.still = q.lag = 0; return true;
  }
  // who goes with somebody goes the way they go: from where that one set out (the shortest way from a few metres off may be round the other side of the block)
  function sideBySide(R, g) { var G = R.group, f = G && G.lead !== R && g.a === "me" && G.from; return f && hyp(f.x - R.x, f.z - R.z) < 25 ? f : null; }
  // find a leg's points. → "ok", "wait" (soon), "shut" (nobody can look in), "none" (there is no way)
  function chart(R, g) {
    var p = null, a, b, c, e, P = cur, o = P ? { ox: P.ox, oz: P.oz } : null;
    if (g.t === "in") {
      c = floorOf(g.rec, g.k); if (c.s !== "ok") return c.s; if (g.b === "end" && !fix(R, R.T, c)) return "none"; a = [spotOf(R, g, g.a)]; b = g.b === "end" ? R.T.spot.pts : [spotOf(R, g, g.b)]; if (g.a === "me" && R.exit && hyp(R.exit[R.exit.length - 1].x - R.x, R.exit[R.exit.length - 1].z - R.z) < 0.6) a = a.concat(R.exit.slice(0, -1).reverse()); var na = c.S.near(a[a.length - 1]), nb = c.S.near(b[0]); if (!na || !nb) return "none"; p = c.S.path(na, nb); if (!p) return "none"; p = a.concat(p, b); if (g.b === "door") p.push({ x: g.rec.doors[0].x, z: g.rec.doors[0].z }); if (g.a === "door") p.unshift({ x: g.rec.doors[0].x, z: g.rec.doors[0].z }); g.c = c;
    } else if (g.t === "up") { if (!open(g.rec)) return "shut"; p = nav().stairs(g.rec, g.k, g.k1); if (!p) return "none"; }
    else if (g.t === "free") { a = { x: R.x, z: R.z }; b = { x: R.T.x, z: R.T.z }; p = [a, b]; }
    else {
      p = g.join || theirWay(R, g); if (p === "wait") return p; if (!p) {
      if (V.asked === V.frame) return "wait"; V.asked = V.frame; a = g.a === "me" ? { x: R.x - o.ox, z: R.z - o.oz } : { rec: g.a.id }; na = g.a === "me" ? comesOutOf(R) : null; e = sideBySide(R, g); if (na) a = { rec: na.id }; else if (e) a = { x: e.x - o.ox, z: e.z - o.oz }; b = g.b === "end" ? { x: R.T.x - o.ox, z: R.T.z - o.oz } : { rec: g.b.id }; c = nav().route(a, b); if (!c || !c.pts || !c.pts.length) return "none"; p = c.pts.map(function (q) { return { x: q.x + o.ox, z: q.z + o.oz, cross: !!q.cross }; });
      if (na || e) { for (a = 0, b = 1; b < Math.min(p.length, na ? 14 : 6) && (na || !p[b].cross); b++) if (hyp(p[b].x - R.x, p[b].z - R.z) < hyp(p[a].x - R.x, p[a].z - R.z)) a = b; p = p.slice(a); }      // (and joins it where it is nearest; beside somebody, on this side of the road)
      p.unshift(g.a === "me" ? { x: R.x, z: R.z } : { x: g.a.doors[0].x, z: g.a.doors[0].z }, g.a === "me" ? { x: R.x, z: R.z } : doorOut(g.a)); if (g.b === "end") p.push({ x: R.T.x, z: R.T.z }); else p.push(doorOut(g.b), { x: g.b.doors[0].x, z: g.b.doors[0].z }); }
    }
    var S = [0], Q = [p[0]], i; for (i = 1; i < p.length; i++) { var l = hyp(p[i].x - Q[Q.length - 1].x, p[i].z - Q[Q.length - 1].z); if (l < 0.03) { if (p[i].cross) Q[Q.length - 1].cross = true; continue; } S.push(S[S.length - 1] + l); Q.push(p[i]); } if (Q.length < 2) { Q.push({ x: Q[0].x + 0.001, z: Q[0].z }); S.push(0.001); }
    var part = g.len ? clamp(g.d / g.len, 0, 1) : 0; g.pts = Q; g.S = S; g.len = S[S.length - 1]; g.d = R.hidden ? part * g.len : 0; g.i = 0; R.trip2.pts = Q; R.trip2.len = R.trip2.legs.reduce(function (n, e) { return n + e.len; }, 0); return "ok";
  }
  var O = { x: 0, z: 0, ux: 0, uz: 1, i: 1, y: undefined };
  function on(g, d) { var S = g.S, i = Math.max(1, g.i || 1), a, b, l, t; while (i > 1 && S[i - 1] > d) i--; while (i < S.length - 1 && S[i] < d) i++; g.i = i; a = g.pts[i - 1]; b = g.pts[i]; l = S[i] - S[i - 1] || 1e-6; t = clamp((d - S[i - 1]) / l, 0, 1); O.x = a.x + (b.x - a.x) * t; O.z = a.z + (b.z - a.z) * t; O.ux = (b.x - a.x) / l; O.uz = (b.z - a.z) / l; O.i = i; O.y = b.y === undefined ? undefined : a.y + (b.y - a.y) * t; return O; }
  function left(q) { var n = 0; for (var i = q.i; i < q.legs.length; i++) n += q.legs[i].len - q.legs[i].d; return n; }
  // … as far as the end of the street: how families keep together, whoever goes further in
  // (o: whom they are measured against. Until one's own way along the street is laid out its length is only a guess: then the other's holds)
  function toDoor(q, o) { var j = -1, n = 0, i, w; for (i = 0; i < q.legs.length; i++) if (q.legs[i].t === "out") j = i; if (j < 0) return null; if (o && q.i < j && !q.legs[j].pts) { w = o.legs.filter(function (g) { return g.t === "out"; }).pop(); if (w && w.pts) n = w.len - q.legs[j].len; } if (q.i > j) return -q.legs.slice(j + 1, q.i + 1).reduce(function (n, g) { return n + (g.t === undefined ? 0 : g.d); }, 0); for (i = q.i; i <= j; i++) n += q.legs[i].len - q.legs[i].d; return n; }

  /* ================= walking ================= */
  function mayHurry(R) {
    if (R.played || !st || watched() === R || st.elapsed - R.touchT < 120) return false; if (!cur || R.plKey !== cur.key) return true;
    if (R.rec && !open(recOf(R.rec))) return true; if (Pop.clock.speed > 5 && st.elapsed - R.seenT > 0.5) return true;
    var p = st.player, c = st.camera.position; return st.elapsed - R.seenT > 5 && hyp(p.x - R.x, p.z - R.z) > 60 && hyp(c.x - R.x, c.z - R.z) > 60;
  }
  function rate(R, q) { var secs = Math.max(0.5, (R.due - Pop.gameNow()) / Math.max(0.01, Pop.clock.speed)), n = left(q); return Math.max(pace(R, q.act), n / Math.min(25, secs)); }
  function set(R, x, z, y) { R.x = x; R.z = z; if (y !== undefined && y !== null) R.floorY = y; }
  function whereabouts(R, g) {                            // what room that is
    if (g.t === "out" || g.t === "free") { R.rec = null; R.k = 0; R.inside = null; return; } R.rec = g.rec.id; var H = R.family.home.building; if (g.t === "up") { R.k = g.pts ? storeyAt(g.rec, R.floorY) : g.k; R.inside = hall(g.rec, R.k); return; }
    R.k = g.k; var c = g.c, id = c && c.fam ? c.S.flatAt({ x: R.x, z: R.z }) : 0; R.inside = c && c.fam ? id && c.fam[id] ? c.fam[id].home.building : hall(g.rec, g.k) : H.rec === g.rec.id && H.k === g.k ? H : hall(g.rec, g.k);
  }
  function walk(R, dt) {
    var q = R.trip2, T = R.T, g = q.legs[q.i], G = R.group, L = G && G.lead, seen = !R.hidden, x0 = R.x, z0 = R.z, v; R.vx = R.vz = 0; R.crossing = false;
    if (!g) { finish(R); return; } if (g.rec && g.pts && !open(g.rec)) { g.pts = null; g.c = null; if (seen) { hide(R); seen = false; } } if (q.wait > 0) { q.wait -= dt; v = L && L !== R && g.t === "out" && L.trip2 && L.trip2.legs[L.trip2.i]; if (seen && !(v && v.t === "out" && mayHurry(R))) { R.v = 0; return; } }      // (nobody waits on alone in the street while the one who takes them hurries ahead, unseen)
    if (!g.pts) { g.s = chart(R, g); if (g.s === "ok") q.pts = g.pts; }
    if (L && L !== R && small(R) && seen && (L.talk || L.ctl || L.gest || L.played)) { R.v = 0; if (L.played && !R.sees && st.elapsed - R.seenT > 0.5) begin(R, R.act, true); return; }      // (they wait by whoever they walk with)
    if (L && L !== R && !(L.group && L.group.all === G.all)) L = null;      // (whoever took them has gone on somewhere else: the last steps they go by themselves)
    if (G && g.t === "in" && !q.legs[q.i + 1] && g.rec === recOf((schoolOf(R.loc).building || {}).rec)) G = L = null;      // (in at the school door, all go to their own places: nobody waits for anybody in the doorway)
    var quick = mayHurry(R) && !(G && G.all && G.all.some(function (M) { return M !== R && M.trip2 && M.group && M.group.lead === G.lead && !mayHurry(M); })); if (quick && seen && R.rec === null && look(R)) { quick = false; R.sees = true; R.seenT = st.elapsed; }      // (they may have come into view this very moment)
   
    if (!g.pts) {                                         // no way known, or no way to look in: out of sight they get there all the same
      if (seen) { if (g.t !== "out" && g.t !== "free" && !open(g.rec) || !R.sees && st.elapsed - R.seenT > 0.5) hide(R); else { R.v = 0; return; } }
      if (g.s === "wait" && g.t === "out") return; v = g.rec && !open(g.rec) && mayHurry(R) ? 1e4 : quick ? rate(R, q) : pace(R, q.act); pass(R, q, g, v * dt); return;
    }
    if (R.hidden && g.t === "out" && g.d < 0.3 && typeof g.a !== "string" && LVS.LocalsDraw.coming(R) && (q.held = (q.held || 0) + dt) < 1.5) { on(g, 0); set(R, O.x, O.z, land(O.x, O.z, R.floorY)); return; }      // (their body is on its way: then the door opens)
    if (quick) {
      v = rate(R, q); if (L && L !== R && g.t === "out" && L.trip2 && L.group && L.group.lead === L) { var la = toDoor(L.trip2, q), me = toDoor(q, L.trip2); if (la !== null && me !== null && me < la + 0.3) v = 0; }      // (nobody runs ahead of whoever takes them)
      if (L && L !== R && L.trip2 && L.trip2.legs[L.trip2.i] && L.trip2.legs[L.trip2.i].t === "out" && g.t === "out" && L.trip2.legs[L.trip2.i].pts) { var lg = L.trip2.legs[L.trip2.i]; g.d = Math.max(g.d, Math.min(g.len, lg.d - lg.len + g.len - behind(G, g, lg.d - lg.len + g.len))); } R.lat = G && g.t === "out" ? G.side : 0; pass(R, q, g, v * dt); return;
    }
    // a little one who fell behind (or whose grown-up is in already): beside them again, as soon as nobody can see it
    if (small(R) && g.t === "out" && G && L !== R && !R.sees && st.elapsed - R.seenT > 0.5 && (q.gapT = (q.gapT || 0) - dt) < 0) {
      q.gapT = 0.5; var b1 = L && L.trip2 ? toDoor(L.trip2, q) : 0, a1 = toDoor(q, L && L.trip2), d1 = b1 === null ? g.d : clamp(g.d + a1 - b1 - 0.6, 0, Math.max(0, g.len - 1.4));
      if (b1 !== null && Math.abs(a1 - b1) > 6 && Math.abs(d1 - g.d) > 2) { on(g, d1); var y1 = land(O.x, O.z, R.floorY); if (!sight(O.x, y1, O.z, null)) { g.d = d1; R.lat = 0; set(R, O.x, O.z, y1); q.still = q.lag = 0; g.over = pt1(g); } }
    }
    // … and seen: over to them and on along their way. (Who has how much of the way left says nothing about being together: with a shorter
    // way than theirs, a child stood still and saw them walk off)
    if (small(R) && seen && g.t === "out" && !R.crossing && L && L !== R && L.trip2 && !L.hidden && L.trip2.legs[L.trip2.i] && L.trip2.legs[L.trip2.i].t === "out" && hyp(L.x - R.x, L.z - R.z) > 4.5 && toDoor(q, L.trip2) < toDoor(L.trip2, q) + 0.5) { if ((q.goT = (q.goT || 0) + dt) > 0.8 && (q.goN || 0) < 6) { q.goT = -2; q.goN = (q.goN || 0) + 1; if (goTo(R, q, g)) { on(g, 0); R.lat = 0; } } } else if (q.goT > 0) q.goT = 0;
    // at their own pace, minding the others
    v = g.t === "free" && R.act === "play" ? R.speed * 1.5 : pace(R, q.act); var dl, wait = false, lat = 0, i, lim;
    if (G && L && L !== R && L.trip2 && !L.talk) { var a = toDoor(q, L.trip2), b = toDoor(L.trip2, q); if (a !== null && b !== null) { v = clamp(L.v + (a - b - behind(G, g, g.d)) * 0.8, 0, Math.max(R.speed * 1.5, L.v * 1.3)); if (L.trip2.door) v = pace(R, q.act); else if (g.t === "out" && g.d > 2.5 && g.len - g.d > 3) lat = G.side; } }
    else if (G && L === R && G.all) { v = G.pace; var b0 = 0; for (i = 1; i < G.all.length; i++) { var M = G.all[i], a0 = M.trip2 && M.group && M.group.lead === R && !M.hidden === seen ? toDoor(M.trip2, q) : null; if (a0 !== null) b0 = toDoor(q, M.trip2); if (a0 !== null && b0 !== null) { dl = a0 - b0 - M.group.back; if (M.trip2.round > st.elapsed || seen && small(M) && g.t === "out" && M.trip2.legs[M.trip2.i] && M.trip2.legs[M.trip2.i].t === "out" && a0 < b0 + 0.5 && (M.trip2.goN || 0) < 6 && hyp(M.x - R.x, M.z - R.z) > 5 && (q.geo = (q.geo || 0) + dt) < 30) dl = Math.max(dl, hyp(M.x - R.x, M.z - R.z) - 1); if (dl > (small(M) && (b0 < 4 || M.trip2.legs[M.trip2.i] && M.trip2.legs[M.trip2.i].t !== "out") ? 3 : 6)) { wait = true; if (small(M) && (q.long = (q.long || 0) + dt) < 150) q.slow = 0; } else if (dl > 2.5) v = Math.min(v, 0.55); } } if (wait && (q.slow = (q.slow || 0) + dt) < 40) v = 0; else if (!wait) q.slow = q.long = 0; }
    if (seen && (g.t === "in" || g.t === "up") && q.still > 1.5) g.d = further(R, g);
    on(g, g.d); var pt = g.pts[O.i], c0 = g.S[O.i - 1];
    if (seen && g.t === "out" && pt.cross && g.over !== O.i && g.d < c0 + 0.5) { if ((q.look = (q.look || 0) - dt) < 0) { q.look = 0.35; q.kerb = (q.kerb || 0) + 0.35; if (q.kerb > 9 || V.shown.some(function (M) { return M !== R && M.crossing && M.v > 0.3 && hyp(M.x - R.x, M.z - R.z) < 5 && (M.vx || 0) * O.ux + (M.vz || 0) * O.uz > 0.2; }) || G && L && L !== R && L.trip2 && L.trip2.legs[L.trip2.i] && L.trip2.legs[L.trip2.i].t === "out" && toDoor(L.trip2) < g.len - g.d - 0.8 || LVS.CityLife.mayCross(R.x, R.z, pt.x, pt.z)) { g.over = O.i; q.kerb = 0; } } if (g.over !== O.i) { v = 0; R.face = Math.atan2(O.ux, O.uz); } } R.crossing = !!(pt.cross && g.over === O.i);
    // no way forward for a good while (others in the way, and they in each other's): they squeeze past; two in a doorway who can't even so (tight): one of them goes back a few steps, and only if that doesn't help either right past each other
    if (seen && g.t !== "free" && !wait) { if (q.markI !== q.i || g.d > q.mark + 1.2) { q.markI = q.i; q.mark = g.d; q.still = q.tight = 0; } else if ((q.still = (q.still || 0) + dt) > (lim = atDoor(g) ? 7 : g.t === "out" ? 18 : 13)) { q.still = Math.min(11, lim - 3); q.tight = (q.tight || 0) + 1; R.push = 3; R.back = 0; if (q.tight % 3 === 2 && headOn(R)) { q.still = Math.min(7, lim - 6); R.push = 0; R.back = 3.5; } if (pt.cross) g.over = O.i; } }
    if (q.tight > 2) R.push = Math.max(R.push, 0.2);
    var how = seen ? meet(R, g, lat) : null; if (how) { v *= how.slow; lat = how.lat; }
    R.lat += clamp(lat - R.lat, -dt * 0.9, dt * 0.9); R.v += clamp(v - R.v, -dt * 5, dt * 3); if (R.v < 0.02) R.v = 0;
    if (R.back > 0) { R.back -= dt; g.d = Math.max(0, g.d - 0.7 * dt); } else { var step = R.v * dt; on(g, g.d); if (hyp(O.x + O.uz * R.lat - R.x, O.z - O.ux * R.lat - R.z) < (q.round > st.elapsed ? 6 : 0.7) || R.hidden) g.d = Math.max(g.d, Math.min(g.len, g.d + step)); else if ((q.lag = (q.lag || 0) + dt) > 1.5) { g.d = Math.min(g.len, g.d + 0.8 * dt); if (q.lag > 9 && !R.sees) { set(R, O.x, O.z); q.lag = 0; } } }
    if (g.d >= g.len - 0.02 && (R.hidden || hyp(g.pts[g.pts.length - 1].x - R.x, g.pts[g.pts.length - 1].z - R.z) < 0.45 || q.lag > 6) || seen && g.t === "out" && typeof g.b !== "string" && q.still > 5 && g.len - g.d < 1.2 && hyp(g.pts[g.pts.length - 1].x - R.x, g.pts[g.pts.length - 1].z - R.z) < 1.3) { var e = q.legs[q.i + 1]; if (!e) { finish(R); return; }
      if (seen && G && L === R && G.all && (e.t === "in" || e.t === "up") && (q.doorT = (q.doorT || 0) + dt) < (q.act === "school" && V.shown.some(function (M) { return M !== R && !(M.group && M.group.all === G.all) && hyp(M.x - R.x, M.z - R.z) < 1.6; }) ? 3 : 25) && G.all.some(function (M) { var u = M !== R && small(M) && !M.hidden && M.group && M.group.all === G.all && M.trip2; return u && u.legs[u.i] && u.legs[u.i].t === "out"; })) { q.door = true; R.v = 0; q.lag = 0; return; }      // (the little ones go in first; at school not for long, where others want to go in too)
      q.door = false; if (seen && !(e.t === "in" || e.t === "up") || R.hidden || goesOn(R, e)) { onto(R, q, 0); g = q.legs[q.i]; if (!g.pts) { place(R, g, dt); return; } } else { R.v = 0; return; } }
    on(g, Math.min(g.d, g.len)); var X = O.x + O.uz * R.lat, Z = O.z - O.ux * R.lat; if (R.hidden) { set(R, X, Z); heights(R, g); whereabouts(R, g); if (mayAppear(R, g)) show(R); return; }
    var dx = X - R.x, dz = Z - R.z, l = hyp(dx, dz), m = Math.min(l, Math.max(R.v * 1.35, 0.5) * dt), nx = l > 1e-5 ? R.x + dx / l * m : R.x, nz = l > 1e-5 ? R.z + dz / l * m : R.z;
    if ((g.t === "out" || g.t === "free") && !(g.t === "out" && (typeof g.a !== "string" && g.d < 1.6 || typeof g.b !== "string" && g.len - g.d < 1.6))) { var c = LVS.Physics.resolveCircle(nx, nz, 0.24); if (c.hit) { nx = c.x; nz = c.z; } if (LVS.Bharat.ground(nx, nz) === null) { nx = R.x; nz = R.z; } }
    if (g.t === "out" && !(R.push > 0) && (c = vehicleAt(nx, nz, R.floorY))) { q1 = skirt(R, q, c, dx, dz, dt); nx = q1.x; nz = q1.z; }
    var o = bumps(R, nx, nz); if (o) { var q1 = aside(R, g, o, dx, dz, dt); nx = q1 ? q1.x : x0; nz = q1 ? q1.z : z0; R.jam = (R.jam || 0) + dt; } else R.jam = Math.max(0, (R.jam || 0) - dt * 2); if (R.push > 0) R.push -= dt; if (R.jam > 4) { R.push = 3; R.jam = 0; }
    set(R, nx, nz); heights(R, g, dt); whereabouts(R, g); dx = nx - x0; dz = nz - z0; l = hyp(dx, dz) / Math.max(dt, 1e-3); if (l > 0.12) { R.vx = dx / dt; R.vz = dz / dt; if (l > 0.3) R.face = R.back > 0 ? R.face : Math.atan2(O.ux * 0.6 + dx / dt / l * 0.4, O.uz * 0.6 + dz / dt / l * 0.4); if (!(q.still > 5)) q.lag = Math.max(0, (q.lag || 0) - dt * 2); } R.trip2.s = q.done0 ? q.done0 + g.d : g.d;
  }
  // a street door, with a whole school at it: people make way for each other sooner than on a pavement
  function atDoor(g) { return g.t === "out" ? !!g.b.doors && g.len - g.d < 2.5 : g.t === "in" && g.a === "door" && g.d < 1.5; }
  // a lane without a pavement is shared with whatever drives there. js/03j-collide.js shoves whoever walks into a vehicle back, and the
  // driver waits for them: so they go round it, on the side nearer their way (the other if there is a wall, or it leads nowhere), and
  // their way goes on ahead of them. Shut in between a standing one and a wall for 9 s, they squeeze past (it waits for them, they for it)
  function vehicleAt(x, z, y) { for (var L = st.cars || NONE, B = LVS.Vehicles && LVS.Vehicles.boxHit, i = 0, p, h; B && i < L.length; i++) { p = L[i].mesh; if (!p || !p.visible || Math.abs(p.position.x - x) > 8 || Math.abs(p.position.z - z) > 8 || Math.abs(p.position.y - y) > 1.6) continue; h = B(L[i], x, z, 0.32); if (h) return h; } return null; }
  function skirt(R, q, h, dx, dz, dt) {
    var k, x, z, c, m = Math.max(0.7, R.speed * 0.8) * dt; if (!(q.round > st.elapsed)) { q.side = dx * -h.nz + dz * h.nx >= 0 ? 1 : -1; q.roundT = 0; } else { k = q.roundT; q.roundT += dt; if (k < 4 && q.roundT >= 4) q.side = -q.side; if (q.roundT > 9) { q.round = 0; R.push = 4; return { x: R.x, z: R.z }; } } q.round = st.elapsed + 1.5;
    for (k = 0; k < 2; k++, q.side = -q.side) { x = R.x - h.nz * q.side * m + h.nx * m * 0.3; z = R.z + h.nx * q.side * m + h.nz * m * 0.3; c = LVS.Physics.resolveCircle(x, z, 0.24); if (!c.hit && LVS.Bharat.ground(x, z) !== null) return { x: x, z: z }; } return { x: R.x, z: R.z };
  }
  // round whoever is in the way, on the side one is going to, if there is room
  function aside(R, g, o, dx, dz, dt) {
    var a = R.x - o.x, b = R.z - o.z, l = hyp(a, b) || 1, e, i, m = Math.max(0.5, R.speed * 0.6) * dt, c; a /= l; b /= l; e = dx * -b + dz * a >= 0 ? 1 : -1; for (i = 0; i < 2; i++, e = -e) { var x = R.x + (-b * e + a * 0.25) * m, z = R.z + (a * e + b * 0.25) * m; if (bumps(R, x, z)) continue; if (g.rec) { if (wallAt(g.rec, x, z, R.floorY, 0.22)) continue; } else { c = LVS.Physics.resolveCircle(x, z, 0.24); if (c.hit || LVS.Bharat.ground(x, z) === null) continue; } return { x: x, z: z }; } return null;
  }
  // face to face with somebody on their way who doesn't give way: of the two it is always the same one who does
  function headOn(R) { return V.shown.some(function (o) { return o !== R && o.trip2 && o.id > R.id && Math.abs(o.floorY - R.floorY) < 1.2 && hyp(o.x - R.x, o.z - R.z) < 1; }); }
  // somebody shoved along their own way in a doorway is farther on than their count of metres: from there, not back to it through whoever comes behind
  function further(R, g) {
    on(g, g.d); var d = hyp(O.x - R.x, O.z - R.z), best = g.d, m = Math.min(0.45, d - 0.2), i, l; for (i = 1; i <= 14 && g.d + i * 0.15 < g.len; i++) { on(g, g.d + i * 0.15); l = hyp(O.x - R.x, O.z - R.z); if (l < m) { m = l; best = g.d + i * 0.15; } } return best;
  }
  function pt1(g) { return g.pts[g.i] && g.pts[g.i].cross ? g.i : g.over; }
  // how far behind the leader: side by side on the street, one after the other at its ends
  function behind(G, g, d) { return g.t !== "out" || d < 3.2 || g.len - d < 3.6 ? Math.max(G.back, G.n * 0.95) : G.back; }
  function heights(R, g, dt) { var y = g.t === "out" || g.t === "free" ? land(R.x, R.z, (R.floorY || 0) + 0.4) : g.t === "up" ? floorY(g.rec, R.x, R.z, O.y === undefined ? R.floorY : O.y + 0.05) : g.rec.base + g.k * g.rec.fh; if (g.t !== "up" && g.rec && (g.rec.ground)) y = floorY(g.rec, R.x, R.z, y + 0.3); if (g.t === "up" && O.y !== undefined && Math.abs(y - O.y) > 0.6) y = O.y; R.floorY = dt && Math.abs(y - R.floorY) < 1.2 ? R.floorY + (y - R.floorY) * Math.min(1, dt * 14) : y; }
  function onto(R, q, d) { q.done0 = (q.done0 || 0) + q.legs[q.i].len; q.i++; var g = q.legs[q.i]; if (g) { g.d = d || 0; if (!g.pts) { g.s = chart(R, g); if (g.s === "ok") q.pts = g.pts; } else q.pts = g.pts; } }
  // unseen: metres go by
  function pass(R, q, g, m) {
    g.d += m; while (g && g.d >= g.len) { var rest = g.d - g.len; if (!q.legs[q.i + 1]) { finish(R); return; } R.crossing = false; q.done0 = (q.done0 || 0) + g.len; q.i++; g = q.legs[q.i]; g.d = g.rec && !open(g.rec) ? rest : Math.min(rest, 1); if (g.t === "out" && !g.pts && m > 100) g.d = 0; if (!g.pts) { g.s = chart(R, g); if (g.s === "ok") q.pts = g.pts; } if (g.t === "out" || !(m > 100)) break; }
    q.s = (q.done0 || 0) + g.d; place(R, g);
  }
  function place(R, g) {
    if (g.pts) { on(g, g.d); var w = g.t === "out" ? clamp(Math.min(g.d, g.len - g.d) - 2, 0, 1) * R.lat : 0; set(R, O.x + O.uz * w, O.z - O.ux * w); if (R.hidden || !R.sees) heights(R, g); whereabouts(R, g); if (R.hidden && mayAppear(R, g)) show(R); return; }
    if (!R.hidden) hide(R); if (g.t === "out") { var a = g.a === "me" ? null : doorOut(g.a), b = g.b === "end" ? R.T : doorOut(g.b), t = clamp(g.d / (g.len || 1), 0, 1); if (!g.o) g.o = a || { x: R.x, z: R.z }; set(R, g.o.x + (b.x - g.o.x) * t, g.o.z + (b.z - g.o.z) * t); } else if (g.rec) { var k = g.t === "up" ? Math.round(g.k + (g.k1 - g.k) * clamp(g.d / g.len, 0, 1)) : g.k, d = g.rec.doors[0]; set(R, d.x, d.z, g.rec.base + k * g.rec.fh); g.kn = k; } whereabouts(R, g);
  }
  // may somebody in view go on into the next stretch? (a storey nobody has come near is not laid out: they shut their door behind them)
  function goesOn(R, e) { if (e.pts) return true; e.s = chart(R, e); return e.s === "ok" || !open(e.rec) || e.s === "shut" && (e.shutT = (e.shutT || 0) + V.dt) > 4 || !R.sees && st.elapsed - R.seenT > 0.5; }
  function finish(R) { var T = R.T, G = R.group; if (T.rec && (!T.spot || !open(recOf(T.rec)))) { if (!R.hidden) hide(R); R.group = null; put(R); return; } R.lat = 0; there(R); if (T.out) { R.rec = null; R.inside = null; R.k = 0; if (R.hidden) set(R, T.x, T.z, foot(T)); } else { var rec = recOf(T.rec); R.rec = T.rec; R.k = T.k; R.inside = T.token; if (R.hidden) set(R, T.spot.x, T.spot.z, rec.base + T.k * rec.fh); } if (G && G.lead === R && G.all) G.all.forEach(function (M) { if (M.group === G || M.group && M.group.lead === R) if (M !== R && !M.trip2) M.group = null; }); R.group = null; }

  // two at the same street door, both going in or both coming out: how far the other is ahead (they go one after the other, and never
  // stand in each other's way as those do who come towards each other); null: not so
  function inFront(g, o) {
    var q = o.trip2, e = q && !q.door && q.legs[q.i]; if (!e || !e.pts || e.t !== g.t) return null;
    if (g.t === "out") return g.b.doors && e.b === g.b && g.len - g.d < 3 && e.len - e.d < 3 ? g.len - g.d - e.len + e.d : g.a.doors && e.a === g.a && g.d < 3 && e.d < 3 ? e.d - g.d : null;
    return g.t === "in" && g.a === "door" && e.a === "door" && e.rec === g.rec && g.d < 3 && e.d < 3 ? e.d - g.d : null;
  }
  // whom to step round, whom to follow, whom to let pass
  function meet(R, g, lat0) {
    var L = V.shown, i, o, s = 1, lat = lat0, room = g.t === "out" ? 0.85 : g.t === "free" ? 0.8 : g.t === "up" ? 0.27 : 0.34, p = st.player, stop = null, w; on(g, Math.min(g.len, g.d + 0.15)); var ux = O.ux, uz = O.uz; if (R.push > 0) return { slow: 0.8, lat: g.t === "up" ? R.lat : lat0 };      // (on the stairs they keep to the side they are on)
    for (i = 0; i <= L.length; i++) {
      if (i < L.length) { o = L[i]; if (o === R || Math.abs(o.floorY - R.floorY) > 1.2) continue; } else { if (p.inVehicle || watched() || Math.abs(p.y - R.floorY) > 1.2 || p.resident === R) break; o = p; }
      var ex = o.x - R.x, ez = o.z - R.z, e = hyp(ex, ez); if (e > 2.4) continue; var f = ex * ux + ez * uz, h = ex * uz - ez * ux, vx = o.vx || 0, vz = o.vz || 0, same = vx * ux + vz * uz > 0.25; if (f < -0.05 || o.lie) continue;
      if (o !== p && (w = inFront(g, o)) !== null) { if ((w > 0.05 || w > -0.05 && o.id > R.id) && Math.abs(h) < 0.62) s = Math.min(s, clamp((f - 0.5) / 0.7, 0, 1)); continue; }
      if (Math.abs(h) < 0.62) {
        if (same && R.group && o.group && o.group.lead === R.group.lead) { if (f < 0.6) s = Math.min(s, 0.3); continue; }
        if (same) {                                       // (behind somebody dawdling, on the street: past them, else whoever steps between a mother and her children holds all of them up)
          s = Math.min(s, clamp((f - 0.55) / 0.7, 0, 1)); if (g.t === "out" && (o.v || 0) < R.speed * 0.7) { var by = R.lat + (h >= 0 ? -1 : 1) * (0.68 - Math.abs(h)); if (Math.abs(by) <= room) { lat = by; s = Math.max(s, 0.4); } } continue;
        }
        var to = R.lat + (h >= 0 ? -1 : 1) * (0.68 - Math.abs(h)); if (to > room || to < -room || g.rec && wallAt(g.rec, R.x + uz * (to - R.lat), R.z - ux * (to - R.lat), R.floorY, 0.2)) { to = clamp(to, -room, room); if (Math.abs(h - (to - R.lat)) < 0.5) stop = o; if (g.rec && wallAt(g.rec, R.x + uz * (to - R.lat), R.z - ux * (to - R.lat), R.floorY, 0.2)) { to = R.lat; stop = o; } } lat = to; s = Math.min(s, f < 1 ? 0.45 : 0.8); if (stop && f < 0.85 || e < 0.5) s = 0;
      }
    }
    if (s === 0) { R.stuck += V.dt; if (stop && R.stuck > 1 && R.back <= 0) { if (stop.trip2 && stop.stuck > 0.4 ? stop.id > R.id : false) { R.back = 1.6; R.stuck = 0; } else if (R.stuck > 5) { R.push = 2.5; R.stuck = 0; } } else if (R.stuck > 7) { R.push = 2.5; R.stuck = 0; } } else R.stuck = Math.max(0, R.stuck - V.dt);
    return { slow: s, lat: clamp(lat, -room, room) };
  }
  function wallAt(rec, x, z, y, r) { var L = rec.near ? (rec.walls || NONE).concat(rec.near(x, z, y)) : rec.walls || NONE, i, w; for (i = 0; i < L.length; i++) { w = L[i]; if (!w.on || y > w.y1 - 0.05 || y + 1.5 < w.y0) continue; var dx = w.bx - w.ax, dz = w.bz - w.az, t = clamp(((x - w.ax) * dx + (z - w.az) * dz) / (dx * dx + dz * dz || 1), 0, 1), a = x - w.ax - dx * t, b = z - w.az - dz * t, m = r + w.t; if (a * a + b * b < m * m) return w; } return null; }
  function bumps(R, x, z) { for (var L = V.shown, i = 0; i < L.length; i++) { var o = L[i]; if (o === R || Math.abs(o.floorY - R.floorY) > 1.2) continue; var a = hyp(o.x - x, o.z - z); if (a < (seating(R) && (o.seatH || o.lie) ? 0.3 : squeeze(R)) && a < hyp(o.x - R.x, o.z - R.z) - 1e-4 && !(R.spotTok && o.spotTok === R.spotTok && (o.lie || o.seatH))) return o; } return null; }

  /* ================= staying ================= */
  function stay(R, dt) {
    var T = R.T, s = T, rec = null, c = null; R.vx = R.vz = 0; R.v = 0;
    if (R.path.length) { if (!R.hidden) sent(R); R.path = []; return; } if (T.put && Pop.gameNow() > T.put) { if (!small(R) || T.token === R.family.home.building) { begin(R, R.act, false); return; } if (!R.sees && st.elapsed - R.seenT > 0.5) { begin(R, wanted(R, Pop.hourNow()), true); return; } }
    if (T.rec) {
      rec = recOf(T.rec); c = rec ? floorOf(rec, T.k) : SHUT; if (c.s !== "ok") { if (!R.hidden && (!open(rec) || !R.sees)) hide(R); return; }
      if (T.c !== c || !T.spot) { s = fix(R, T, c); if (!s) { if (!R.hidden && !R.sees) hide(R); return; } there(R); } s = T.spot;
      if (R.hidden) { set(R, s.x, s.z, floorY(rec, s.x, s.z, rec.base + T.k * rec.fh + 0.1)); if (Math.abs(R.floorY - rec.base - T.k * rec.fh) > 0.5) R.floorY = rec.base + T.k * rec.fh; R.rec = T.rec; R.k = T.k; R.inside = T.token; if (R.face !== null) R.yaw = R.face; if (mayAppear(R, null, c)) show(R); return; }
    } else if (R.hidden) { set(R, T.x, T.z, foot(T)); if (T.post) R.floorY = T.post.y; R.rec = null; R.inside = null; R.k = 0; if (R.face !== null) R.yaw = R.face; if (mayAppear(R, null)) show(R); return; }
    var dx = s.x - R.x, dz = s.z - R.z, l = hyp(dx, dz); if (l > 1.1) { if (T.rec) back(R); else stroll(R, T.x, T.z); return; }
    if (l > 0.03) { var m = Math.min(l, 0.8 * dt), nx = R.x + dx / l * m, nz = R.z + dz / l * m, q = st.player; if (!bumps(R, nx, nz) && (R.lie || R.seatH || q.inVehicle || hyp(q.x - nx, q.z - nz) > 0.55 || hyp(q.x - nx, q.z - nz) > hyp(q.x - R.x, q.z - R.z))) set(R, nx, nz); }
    if (T.wander && !R.lie && (R.timer -= dt) < 0) { R.timer = R.act === "play" ? 1.5 + R.rnd() * 5 : 9 + R.rnd() * 16; var w = roomy(R, T.bx === undefined ? T.x + (R.rnd() - 0.5) * 7 : T.bx + (R.rnd() - 0.5) * (R.role === "kid" ? 6 : 9), T.bz === undefined ? T.z + (R.rnd() - 0.5) * 7 : T.bz + (R.rnd() - 0.5) * (R.role === "kid" ? 6 : 9), 2); if (w.full) return; if (T.bx === undefined) { T.bx = T.x; T.bz = T.z; } if (!R.sees && !LVS.LocalsDraw.has(R)) return; if (clear(R.x, R.z, w.x, w.z) && hyp(w.x - R.x, w.z - R.z) > 1.2) stroll(R, w.x, w.z); else if (R.rnd() < 0.5) R.face = R.yaw + (R.rnd() - 0.5) * 2; }
  }
  // another module (js/06s-sight.js) sends them along a path: they walk it and stand there
  function sent(R) {
    var p = R.path.map(function (q) { return { x: q.x, z: q.z, y: q.y }; }), a = p[0], b = p[p.length - 1], f = R.then ? R.then.face : null, T = R.T, rec = recOf(R.rec); if (hyp(b.x - R.x, b.z - R.z) < hyp(a.x - R.x, a.z - R.z)) p.reverse(); b = p[p.length - 1]; p.unshift({ x: R.x, z: R.z, y: p[0].y === undefined ? undefined : R.floorY });
    unhold(R); R.exit = null; R.pose = null; R.lie = 0; R.seatH = 0; f = f === undefined ? null : f; R.T = { act: R.act, token: R.inside, rec: R.rec, k: R.k, x: b.x, z: b.z, yaw: f, out: !R.rec, label: T ? T.label : "", friend: null, fam: null, run: false, wander: false, put: Pop.gameNow() + 20, spot: rec ? { x: b.x, z: b.z, yaw: f, lie: 0, seat: 0, key: "put" + R.id, pose: null, pts: [{ x: b.x, z: b.z }] } : null, c: rec ? floorOf(rec, R.k) : null };
    var g = leg("free", null, 0, "me", "end", 0), S = [0], Q = [p[0]]; if (rec) { g.t = "in"; g.rec = rec; g.k = R.k; g.c = R.T.c; } p.forEach(function (q) { var l = hyp(q.x - Q[Q.length - 1].x, q.z - Q[Q.length - 1].z); if (l > 0.03) { S.push(S[S.length - 1] + l); Q.push(q); } }); if (Q.length < 2) { there(R); return; } g.pts = Q; g.S = S; g.len = S[S.length - 1]; g.i = 0;
    R.trip2 = { act: R.act, legs: [g], i: 0, pts: Q, len: g.len, s: 0, t0: Pop.gameNow(), due: 0, from: R.inside, to: R.inside, wait: 0 }; R.state = "walk";
  }
  // over open ground, straight there (and then as before)
  function stroll(R, x, z, face) { var T = R.T; T.x = x; T.z = z; T.yaw = face === undefined || face === null ? null : face; R.pose = null; R.trip2 = { act: R.act, legs: [leg("free", null, 0, "me", "end", hyp(x - R.x, z - R.z))], i: 0, pts: [], len: 0, s: 0, t0: Pop.gameNow(), due: 0, from: R.inside, to: T.token, wait: 0 }; R.state = "walk"; if (T.rec) { R.trip2.legs = [leg("in", recOf(T.rec), T.k, "me", "end", 3)]; } }
  function back(R) { locate(R); R.pose = null; R.lie = 0; R.seatH = 0; var T = R.T, L = way(R, R.rec, R.k, T.rec, T.k); R.trip2 = { act: R.act, legs: L, i: 0, pts: [], len: 0, s: 0, t0: Pop.gameNow(), due: 0, from: R.inside, to: T.token, wait: 0 }; R.state = "walk"; }
  function clear(x0, z0, x1, z1) { var l = hyp(x1 - x0, z1 - z0), n = Math.ceil(l / 0.4), i, x, z, P = cur; for (i = 1; i <= n; i++) { x = x0 + (x1 - x0) * i / n; z = z0 + (z1 - z0) * i / n; if (LVS.Physics.resolveCircle(x, z, 0.25).hit || LVS.Bharat.ground(x, z) === null) return false; if (P.kind && i > 1 && P.kind[Math.floor((z - P.oz + 400) * 2) * 1600 + Math.floor((x - P.ox + 400) * 2)] === 1) return false; } return true; }

  // too close, however it came about: they shift apart, those who stand still as well (not in a chair, a bed or at their work)
  // on the last steps to their seat or bed, close by whoever sits there already: step() would put them back on the open floor each time
  function seating(R) { var q = R.trip2, g = q && q.legs[q.i], t = R.T && R.T.spot; return !!(t && (t.seat || t.lie) && g && g.pts && g.t === "in" && !q.legs[q.i + 1] && g.len - g.d < 1.4); }
  // how close two may come: GAP; one of them squeezing past in a doorway, less (arm in arm, 0.36); and when neither that nor going back a step helped (q.tight), right past, quickly
  function squeeze(R) { return !(R.push > 0) ? GAP : R.trip2 && R.trip2.tight > 2 ? 0 : 0.36; }
  function gapOf(a, b) { return Math.min(squeeze(a), squeeze(b)); }
  function apart(dt) {
    for (var L = V.shown, i = 0; i < L.length; i++) for (var a = L[i], j = i + 1; j < L.length; j++) {
      var b = L[j], dx = b.x - a.x, dz = b.z - a.z; if (dx > GAP || dx < -GAP || dz > GAP || dz < -GAP || a.hidden || b.hidden || Math.abs(a.floorY - b.floorY) > 1 || !a.sees && !b.sees && st.elapsed - Math.max(a.seenT, b.seenT) > 1) continue; var d = hyp(dx, dz), G = gapOf(a, b);      // (whom nobody sees may be in each other's way: else nobody would get out of a house at eight)
      if (d >= G - 0.02) continue;
      if (d < 0.01) { d = 1; dx = Math.sin(a.seed); dz = Math.cos(a.seed); } var m = Math.min(G - d + 0.02, 0.9 * dt); [[a, -1], [b, 1]].forEach(function (q) { var R = q[0], s, x; if (busy(R) || R.lie || R.seatH || R.post && !R.trip2 || seating(R) || R.trip2 && R.trip2.tight > 1) return; x = step(R, R.x + dx / d * m * q[1], R.z + dz / d * m * q[1]); R.x = x.x; R.z = x.z; if (!R.trip2 && R.T && !R.T.rec && !R.T.post) { R.T.x = R.x; R.T.z = R.z; } });
    }
  }

  /* ================= hurt, and in hospital ================= */
  function admit(R, mins) {
    release(R); R.ctl = null; R.ctlLie = 0; R.ctlMove = false; R.ctlClip = null; R.ride = null; R.rideY = 0; R.state = "stay"; R.path = []; R.exit = null; R.party = null; if (!R.hidden) hide(R); var d = R.family.home.building.door;
    R.x = d.x; R.z = d.z; R.rec = null; R.k = 0; R.inside = null; if (cur) R.floorY = R.y = land(d.x, d.z); R.act = "idle"; R.T = null; R.hosp = Pop.gameNow() + mins; R.doing = doingText(R);
  }
  function discharge(R) { R.hosp = 0; begin(R, "idle", true); }      // (home, and on with their day from there)
  // whoever took them out is hurt: the little ones stay where they are, and are home as soon as nobody can see it (think)
  function alone(R) { R.family.members.forEach(function (M) { if (M !== R && small(M) && !busy(M) && !M.rec && !M.hidden && (M.group && M.group.lead === R || M.party && M.party[0] === R)) stand(M); }); }

  /* ================= in view, out of view ================= */
  // from a storey up in a house to somebody in the street: does the line go down through the floor before it is out of the house?
  function below(rec, c, x, y, z) {
    var f = rec.base + Math.floor((c.y - rec.base) / rec.fh) * rec.fh, t = (c.y - f) / (c.y - y); return f > rec.base + 0.5 && t > 0 && t < 1 && LVS.Interiors.has(rec.rings[0], c.x + (x - c.x) * t, c.z + (z - c.z) * t);
  }
  // would somebody standing there be seen?
  function sight(x, y, z, rec, up) {
    var c = st.camera.position, dx = x - c.x, dz = z - c.z, dy = y + 1 - c.y, d = Math.sqrt(dx * dx + dy * dy + dz * dz), I = LVS.Interiors; if (d > 130) return false; V.sph.center.set(x, y + 0.9, z); if (!V.fr.intersectsSphere(V.sph)) return false; if (d < 1.5) return true;
    if (rec) {
      if (!open(rec)) return false; var k = storeyAt(rec, y), kc = Math.floor((c.y - rec.base) / rec.fh), in1 = I.has(rec.rings[0], c.x, c.z) && c.y < rec.top; if (!in1) return k === kc && d < 22 || k === 0 && d < 22; if (k !== kc && !up && !rec.inside && !(V.eye.up && Math.abs(k - kc) < 2)) return false; if (k !== kc && floorOf(rec, k).s === "shut") return false;      // (a storey put away has no walls left to stand between: nobody is seen there)
      return I.clear(c.x, c.y, c.z, x, y + 1.5, z) >= 0.999 || I.clear(c.x, c.y, c.z, x, y + 0.7, z) >= 0.999;
    }
    if (V.eye.rec) return !below(V.eye.rec, c, x, y + 1.4, z) && I.clear(c.x, c.y, c.z, x, y + 1.4, z) >= 0.999 || d < 25 && V.eye.k === 0; if (c.y > y + 9 || d < 6) return true; return !LVS.Physics.segBlocked(c.x, c.z, x, z, 0);
  }
  function look(R) { var rec = R.rec ? recOf(R.rec) : null, up = !!(R.trip2 && R.trip2.legs[R.trip2.i] && R.trip2.legs[R.trip2.i].t === "up"); return sight(R.x, R.floorY, R.z, rec, up); }
  function show(R) { R.hidden = false; R.held = 0; if (V.shown.indexOf(R) < 0) V.shown.push(R); }
  function hide(R) { R.hidden = true; R.held = 0; R.v = R.vx = R.vz = 0; }
  // come into being only out of view, through a door, or with the room itself
  // (takes a little one who is in the street and to be seen, and has no body: nobody may take that child for lost)
  function minds(R, g) { var G = R.group; return !!(g && g.t === "out" && G && G.lead === R && G.all && G.all.some(function (M) { var q = M !== R && small(M) && !M.hidden && M.group && M.group.all === G.all && M.trip2; return q && q.legs[q.i] && q.legs[q.i].t === "out"; })); }
  function mayAppear(R, g, c) {
    var mind = R.hidden && minds(R, g);
    if (g && g.t === "out" && small(R) && R.group && R.group.lead !== R && R.group.lead.trip2 && R.group.lead.hidden && watched() !== R) return false;      // (whoever takes them has no body yet: a little one isn't seen walking by itself)
    var near1 = V.shown.some(function (o) { return o !== R && !(mind && o.group && o.group.all === R.group.all) && hyp(o.x - R.x, o.z - R.z) < GAP && Math.abs(o.floorY - R.floorY) < 1 && !(o.spotTok && o.spotTok === R.spotTok && (o.lie || o.seatH || R.lie || R.seatH)); }); if (near1 && watched() !== R && look(R)) return false;      // (unseen they come all the same: apart() makes room)
    if (near1 && !g && !R.rec && !R.post && R.T && R.T.out) { var q = roomy(R, R.T.x, R.T.z, 8); if (!q.full) { R.T.x = q.x; R.T.z = q.z; set(R, q.x, q.z); } }
    if (st.elapsed - V.t0 < 3) return !(LVS.LocalsDraw.coming(R) && st.elapsed - V.t0 < 2.2); if (!g && watched() === R && !LVS.LocalsDraw.coming(R)) return true; if (LVS.LocalsDraw.coming(R) && (R.held = (R.held || 0) + V.dt) < 1.5) return false; if (c && st.elapsed - c.t < 1.5 || g && g.c && st.elapsed - g.c.t < 1.5) return true;
    if (mind || !look(R)) return true; return !!(g && g.t === "out" && typeof g.a !== "string" && g.d < 0.8 && !open(g.a) && LVS.LocalsDraw.has(R));
  }

  /* ================= together ================= */
  function kindOf(R, act) { return act === "school" || act === "work" && teaches(R) || act === "errand" && runs(R) ? "school" : act === "play" || act === "park" && R === R.family.minder && playtime(R.family) ? "play" : act === "park" ? "sea" : null; }
  function busy(R) { return !!(R.played || R.talk || R.ctl || R.gest || R.hosp); }
  function idle(R) { return !busy(R) && !R.trip2; }
  function about(R) { return !busy(R) && (!R.trip2 || R.trip2.legs[0].t === "free"); }      // there, if only strolling
  function playing(R) { return about(R) && !!R.T && R.T.out && (R.act === "play" || R.act === "park" && R === R.family.minder); }
  function atSchool(R) { return R.T && R.T.token !== R.family.home.building && kindOf(R, R.act) === "school"; }
  // who goes with a little one: to school, back from it, to play; else whoever they came with
  function guide(R, act) { var F = R.family; return act === "school" ? F.takes : R.act === "school" ? F.fetches : act === "play" ? F.minder : R.party ? R.party[0] : F.members.filter(function (M) { return M.role !== "kid" && !busy(M); })[0] || null; }
  function company(R, n, h) {
    var F = R.family, H = F.home.building, home = R.T.token === H, k = kindOf(R, n.act), t = (h + Math.max(0, n.due - Pop.gameNow()) / 60 + 0.12) % 24, L, first;
    // (put there all at once, by a jump of the clock: who is out to play with whom)
    if (!home && !R.party && playing(R)) { L = F.members.filter(function (M) { return !M.party && playing(M); }); L.sort(function (a, b) { return (b === F.minder) - (a === F.minder) || (a.role === "kid") - (b.role === "kid"); }); if (L.length > 1) L.forEach(function (M) { M.party = L; }); }
    if (home) { if (!k) return null; L = F.members.filter(function (M) { return M === R || idle(M) && M.T && M.T.token === H && kindOf(M, M._next = wanted(M, t)) === k; }); R._next = n.act; first = k === "school" ? F.takes : k === "play" ? F.minder : null; }
    else if (HOMEACT[n.act] && atSchool(R)) { L = F.members.filter(function (M) { return M === R || atSchool(M) && idle(M) && (M === F.fetches || M.role === "kid") && !HELD[wanted(M, (h + 0.12) % 24)]; }); first = F.fetches; }      // (a child in class stays when whoever brought them goes)
    else if (R.party) L = R.party.filter(function (M) { return M === R || about(M) && M.party === R.party && M.T && !HOMEACT[M.act] && !HELD[M.act] && !HELD[wanted(M, h)]; });
    else return null;
    return L.sort(function (a, b) { return (a.role === "kid") - (b.role === "kid") || (b === first) - (a === first) || (a.role === "elder") - (b.role === "elder") || (a.order || 0) - (b.order || 0); });
  }
  // → false: a little one, and nobody grown-up goes with them now
  function depart(R, n, h) {
    var L = company(R, n, h), home = HOMEACT[n.act], lead; if (L && L[0].role === "kid") L = L.filter(function (M) { return M === R || !small(M); }); if (small(R) && (!L || L[0].role === "kid")) return false; R.balk = 0;
    if (!L || L.length < 2) { R.party = null; begin(R, n.act, false, n.due); return true; } lead = L[0]; var w = L.reduce(function (v, M) { return Math.min(v, pace(M, M === R ? n.act : M._next || M.act)); }, 9); if (kindOf(lead, home ? lead.act : lead === R ? n.act : lead._next) === "school") w = Math.max(w, 1.25);
    L.forEach(function (M, i) {
      var a = M === R ? n.act : home ? wanted(M, atSchool(M) ? (h + 0.12) % 24 : h) : M._next; if (home && !HOMEACT[a]) { a = a === "work" ? a : "idle"; if (a === "idle") M.stayTo = Pop.gameNow() + 20; } M.balk = 0; M.party = home ? null : L; var q = kindOf(M, a); begin(M, a, false, n.due, i && !home && lead.T.out && (q === "sea" || q === "play") ? lead.T : undefined); if (!M.trip2) return;
      M.trip2.wait = hyp(M.x - lead.x, M.z - lead.z) > 6 ? 0 : i * 1.2; M.group = { lead: lead, from: { x: lead.x, z: lead.z }, n: i, side: i % 2 ? 0.68 : 0, back: i % 2 ? 0.25 + Math.floor(i / 2) * 1.05 : Math.floor(i / 2) * 1.05, pace: w, all: L };
    });
    return true;
  }
  // whoever came with little ones waits until they are in class, or can be taken along; the others wait for whoever leads them
  function waits(R, n, now) {
    var F = R.family, f = Pop.hourNow() - (F.off || 0) / 60, G = R.group;
    // (late, and off somewhere else: not before the little ones they bring are off the street)
    if (G && G.lead === R && G.all && R.trip2 && now < R.due + 90 && G.all.some(function (M) { var q = M !== R && small(M) && !busy(M) && M.group && M.group.all === G.all && M.trip2; return q && q.legs.some(function (g, i) { return g.t === "out" && i >= q.i; }); })) return true;
    if (R.role !== "kid" && atSchool(R)) {
      if (R === F.fetches && at(f, OVER - 3, OVER + 1.2)) return F.members.some(function (M) { return small(M) && M.act === "school" && (!idle(M) || HELD[wanted(M, Pop.hourNow())]); });
      if (R === F.takes && !HELD[R.act] && f < 12) return F.members.some(function (M) { return small(M) && M.act === "school" && M.trip2; });
    }
    if (R === F.minder && kindOf(R, n.act) === "play" && F.members.some(function (M) { return small(M) && !busy(M) && M.T && (M.T.token !== F.home.building || !idle(M)); })) return true;      // (the little ones aren't home yet)
    if (R.T.out && (R.party || F.members).some(function (M) { return M !== R && small(M) && M.T && M.T.out && !about(M) && (R.party ? M.party === R.party : playing(R) && M.act === "play" && !busy(M)); })) return true;      // (whoever of them wants to go first, a sister too: she set off with their mother, and he stood there alone)
    if (R.party && R.party[0] !== R && idle(R)) { var B = R.party[0]; if (!HOMEACT[B.act] && !busy(B) && B.party === R.party && now < (R.stayTo || 0) + 25 && !HELD[R.act]) return true; }
    return false;
  }
  function think(R, h, now) {
    if (busy(R)) return; var n = null, q = R.trip2; if (q) { if (q.legs[0].t === "free" || !mayHurry(R) || now < R.due + 5) return; }
    if (now < R.stayTo && !HOMEACT[R.act] || small(R) && R.T && R.T.put && R.T.token !== R.family.home.building) return; n = soon(R, h, now); if (!n) { R.balk = 0; return; }
    if (R.act !== "school" && atSchool(R) && !HOMEACT[n.act] && !HELD[n.act] || R.act === "school" && !HOMEACT[n.act]) n.act = "idle";      // (home first, whatever comes next)
    if (waits(R, n, now) || depart(R, n, h)) return;
    // a little one, and nobody to go with: whoever should come is awaited, else they are moved, but only when nobody can see it
    if (!R.balk) R.balk = now; var G = guide(R, n.act), far = G && !busy(G) && (atSchool(R) || hyp(G.x - R.x, G.z - R.z) < 25) ? 100 : 8; if ((HOMEACT[n.act] || HELD[n.act]) && now - R.balk > far && !R.sees && st.elapsed - R.seenT > 0.5) { R.balk = 0; R.party = null; begin(R, n.act, true); }
  }

  /* ================= each frame ================= */
  function frameV() {
    var c = st.camera, e = LVS.Bharat.eye(), rec = within(e.x, e.y, e.z), q; V.frame++; V.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); V.fr.setFromProjectionMatrix(V.pm); V.eye.x = e.x; V.eye.y = e.y; V.eye.z = e.z; V.eye.rec = rec; V.eye.k = rec ? storeyAt(rec, e.y) : 0; V.eye.up = false;
    if (rec && rec.shaft && rec.shaft.F) { q = rec.shaft.F.inv(e.x, e.z); V.eye.up = Math.abs(q[0]) < rec.shaft.w / 2 + 0.3 && q[1] > -1.4 && q[1] < rec.shaft.l; }
  }
  function update(dt) {
    if (!st) return; var t0 = performance.now(), h = Pop.hourNow(), now = Pop.gameNow(), i, R, L, p = st.player, jump = was !== null && Math.abs(now - was) > 20 + dt * Pop.clock.speed * 2; was = now;
    if (!cur || !V) {                                     // only their clock, one person a frame
      R = folks.length ? folks[turn = (turn + 1) % folks.length] : null; if (R && !busy(R)) { var w = wanted(R, h); if (w !== R.act || !R.T) begin(R, w, true); }
      for (i = 0; i < folks.length; i++) if ((R = folks[i]).root && R.root.parent && !R.played) { LVS.LocalsDraw.drop(R); R.lod = "away"; R.hidden = true; }      // (a body you were in and left there: at once, however many people the places have)
      if (p.resident && p.resident.loc) mirror(p.resident, p); spent = spent * 0.95 + (performance.now() - t0) * 0.05; return;
    }
    L = V.L.people; V.dt = dt; if (!V.L.net && st.elapsed - (V.L.netT || 0) > 20) ways(V.L); frameV(); if (jump) L.forEach(function (R) { if (!busy(R)) { R.party = null; R.stayTo = 0; begin(R, wanted(R, h), true); } else R.anew = !R.played && !R.hosp; }); if (jump) V.t0 = st.elapsed; dig();
    for (i = 0; i < L.length; i++) if (L[i].played) mirror(L[i], p); V.shown = L.filter(function (R) { return !R.hidden && !R.played; });
    for (i = 0; i < L.length; i++) {
      R = L[i]; if (R.played) { R.wasPlayed = true; R.hosp = 0; continue; } if (R.wasPlayed) { R.wasPlayed = false; R.floorY = R.y || R.floorY; R.lookT = 0; R.hidden = false; resume(R); }
      if (R.hosp) { if (now < R.hosp && R.hosp - now < 1440) { R.sees = false; continue; } discharge(R); }
      if (R.anew && !busy(R)) { R.anew = false; R.party = null; R.stayTo = 0; begin(R, wanted(R, h), !R.sees); }      // (in the middle of a word or a wave as the clock was set: then now, else they stay on by the old hour)
      if (R.talk || R.ctl || watched() === R) R.touchT = st.elapsed;
      if ((V.frame + i) % 4 === 0 || R.lod === "body" && (V.frame + i) % 2 === 0) { R.sees = !R.hidden && look(R); if (R.sees) { R.seenT = st.elapsed; if (!R.seenAt) R.seenAt = { x: 0, y: 0, z: 0 }; R.seenAt.x = R.x; R.seenAt.y = R.floorY; R.seenAt.z = R.z; } }
      if ((V.frame + i * 5) % (Pop.clock.speed > 5 ? 8 : 20) === 0) think(R, h, now);
      if (R.ctl) { R.vx = R.vz = 0; R.off1 = true; } else if (R.gest && LVS.Gestures) { LVS.Gestures.step(R, dt); R.off1 = true; }
      else if (R.talk) { R.vx = R.vz = 0; R.v = 0; if (!R.seatH && !R.lie) R.face = Math.atan2(V.eye.x - R.x, V.eye.z - R.z); }
      else { if (R.off1) { R.off1 = false; if (R.trip2) { var g = R.trip2.legs[R.trip2.i]; if (g && g.pts) { on(g, g.d); if (hyp(O.x - R.x, O.z - R.z) > 1.2) { var o = R.trip2, W = R.due; back(R); R.trip2.act = o.act; R.trip2.due = W; } } } } if (R.trip2) walk(R, dt); else if (R.T) stay(R, dt); }
      if (R.ctl || R.gest) R.floorY = floor(R); if (R.face !== null && R.face !== undefined) { var dy = R.face - R.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); R.yaw += dy * Math.min(1, dt * 7); }
    }
    apart(dt); lateDoor(); LVS.LocalsDraw.step(dt, L, V); LVS.LocalsMeals.update(L, st, Pop.gameNow()); var N = V.outs; N.length = 0; for (i = 0; i < L.length; i++) { R = L[i]; if (!R.hidden && !R.rec && !R.played && (R.lod === "body" || R.lod === "stand")) N.push(R); }
    spent = spent * 0.95 + (performance.now() - t0) * 0.05; V.worst = Math.max(V.worst, performance.now() - t0);
  }
  function mirror(R, p) { R.x = p.x; R.y = R.floorY = p.y; R.z = p.z; R.yaw = p.yaw; R.vx = R.vz = 0; if (!R.T) R.T = target(R, R.act || "idle"); if (cur) { var tk = roomOf(p.x, p.y, p.z); R.inside = tk; R.rec = tk ? tk.rec : null; R.k = tk ? tk.k : 0; if (R.T && R.T.rec && !R.T.spot && (V.frame % 15) === 0) aim(R); } else { R.inside = null; R.rec = null; R.k = 0; } }

  /* ================= coming and going ================= */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // (js/06dc-localsnav.js knows one net at a time: coming back from another place it is given this one's again)
  // the footpaths of this place (each has its own): asked for again on each visit, and every 20 s of one, until they are here
  function ways(L) {
    if (L.json) { L.net = nav().street(L.json); L.people.forEach(function (R) { R.far = {}; }); return Promise.resolve(); } nav().street(null); if (L.netAsk) return L.netAsk; L.netT = st.elapsed;
    return (L.netAsk = fetch((LVS.assetBase ? LVS.assetBase() : "") + L.data.ways).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { L.json = j && j.v === 1 ? j : null; L.net = !!L.json; if (L.net && cur && cur.key === L.key) ways(L); }).catch(function () { L.net = false; }).then(function () { L.netAsk = null; }));
  }
  function arrive(P) {
    if (!P || !locs[P.key] || !st) { cur = null; V = null; return Promise.resolve(); } var L = locs[P.key], t = performance.now(); cur = P;
    V = { L: L, P: P, recs: {}, work: [], shown: [], outs: [], frame: 0, asked: -1, t0: st.elapsed + 3, worst: 0, dt: 0.016, look: null, fr: new THREE.Frustum(), pm: new THREE.Matrix4(), sph: new THREE.Sphere(new THREE.Vector3(), 1.5), eye: { x: 0, y: 0, z: 0, rec: null, k: 0, up: false } }; P.recs.forEach(function (r) { if (r.id) V.recs[r.id] = r; });
    return Promise.race([ways(L), wait(2000)]).then(function () { return LVS.LocalsDraw.wardrobe(L.people, Math.max(600, 3000 - (performance.now() - t))); }).then(function () { if (cur !== P) return; var h = Pop.hourNow(); was = Pop.gameNow(); V.t0 = st.elapsed; L.people.forEach(function (R) { R.lod = "ghost"; R.party = null; R.stayTo = 0; R.seenT = -1e9; if (!R.played && !R.talk && !R.ctl) begin(R, wanted(R, h), true); }); return LVS.LocalsDraw.ahead(L.people, Math.max(300, 3000 - (performance.now() - t))); }).then(function () { if (cur === P) V.t0 = st.elapsed; }).catch(function (e) { if (window.console) console.warn("Locals:", e.message); });
  }
  function leave() {
    if (!cur) return; var L = locs[cur.key].people; LVS.LocalsMeals.clear(); LVS.LocalsDraw.leave(L); L.forEach(function (R) { R.hosp = 0; if (R.played) { R.post = null; return; } release(R); R.lod = "away"; R.hidden = true; R.party = null; R.talk = R.talk || null; R.sees = false; if (R.T) { R.T.spot = null; R.T.c = null; R.T.post = null; } R.flat = null; R.state = "stay"; R.path = []; }); fams.forEach(function (F) { if (F.loc.key === cur.key) F.home.building.occ = {}; }); cur = null; V = null; was = null;
  }
  function present() { return cur ? cur.key : null; }
  function here() { return LVS.Bharat.current() || "home"; }
  function travel(key) { return here() === key ? Promise.resolve(!LVS.Bharat.busy()) : LVS.Bharat.go(key).then(function (ok) { return ok !== false && here() === key; }); }
  var late = null;
  async function bring(R) {
    if (!await travel(R.plKey) || !cur || !V || cur.key !== R.plKey) return null; if (R.hosp) discharge(R); if (!R.T) begin(R, wanted(R, Pop.hourNow()), true); touch(R); if (!LVS.LocalsDraw.make(R)) return null; late = null;
    var W = V, rec, q, t = performance.now(), T = R.T, g = R.trip2 && R.trip2.legs[R.trip2.i], y;
    if (!T.rec || g && (g.t === "out" || g.t === "free")) { if (R.hidden && !g) set(R, T.x, T.z, land(T.x, T.z)); R.hidden = false; q = LVS.Physics.resolveCircle(R.x, R.z, 0.3); return { x: q.x, y: land(q.x, q.z), z: q.z, yaw: R.yaw }; }
    rec = g ? g.rec : recOf(T.rec); var k = g ? g.t === "up" ? R.k : g.k : T.k; if (!rec) return null; if (!rec.shaft && k) k = 0; LVS.Interiors.open(rec); q = mouth(rec, k, k > 0); y = rec.base + k * rec.fh; if (!rec.shaft) q = doorIn(rec); W.look = { x: q.x, y: y, z: q.z };
    try { while (V === W && R.hidden && performance.now() - t < 4000) { var c = floorOf(rec, k); if (c.s === "none") break; if (c.s === "ok" && !g) { stay(R, 0); if (T.spot) R.hidden = false; break; } await wait(40); } } finally { W.look = null; } if (V !== W) return null;
    if (!R.hidden) { if (!R.root) LVS.LocalsDraw.make(R); /* (hidden so long that their body was put away) */ c = floorOf(rec, k); var n = T.spot && !g ? T.spot.pts[0] : null; return { x: n ? n.x : R.x, y: R.floorY, z: n ? n.z : R.z, yaw: R.yaw }; }
    c = floorOf(rec, k); if (c.s === "none" || !rec.shaft && c.s !== "ok" && k) { q = doorOut(rec); return { x: q.x, y: land(q.x, q.z), z: q.z, yaw: Math.atan2(rec.doors[0].nx, rec.doors[0].nz) }; }
    R.hidden = false; late = { R: R, rec: rec, k: k, t: st.elapsed, x: q.x, z: q.z }; return { x: q.x, y: y, z: q.z, yaw: R.yaw };
  }
  // you live as somebody whose storey never came: to the street door, if you haven't moved
  function lateDoor() { var Q = late, p = st.player; if (!Q) return; if (st.elapsed - Q.t > 1 && p.resident !== Q.R || floorOf(Q.rec, Q.k).s === "ok" || hyp(p.x - Q.x, p.z - Q.z) > 1) { late = null; return; } if (st.elapsed - Q.t < 8 && floorOf(Q.rec, Q.k).s !== "none") return; late = null; var q = doorOut(Q.rec); p.x = q.x; p.z = q.z; p.y = land(q.x, q.z); LVS.Interiors.note(); }

  /* ================= asked by others ================= */
  function near() { if (!cur || !V) return NONE; var y = LVS.Bharat.eye().y; return V.L.people.filter(function (R) { return R.lod === "body" && R.root && (R.vis || R.root.visible) && !R.hidden && !R.played && Math.abs(R.floorY - y) < 1.6; }); }
  function folk() { var L = near(), me = st && st.player.resident; return cur && me && me.loc && me.plKey === cur.key ? L.concat(me) : L; }
  function watched() { var R = st && st.watch; return cur && R && R.loc && R.plKey === cur.key ? R : null; }
  function eye() { var R = watched(); if (!R) return V && V.look ? V.look : null; EYE.x = R.x; EYE.y = R.floorY; EYE.z = R.z; return EYE; }
  function touch(R) { if (R && R.loc && st) R.touchT = st.elapsed; }
  function viewOf(R) { if (!R.hidden) return { x: R.x, y: R.floorY, z: R.z, wait: false }; var rec = recOf(R.rec), d = rec ? doorOut(rec) : R.inside ? R.inside.door : R; return { x: d.x, y: land(d.x, d.z), z: d.z, wait: true }; }
  function floor(R) { var rec = recOf(R.rec); return rec && open(rec) ? floorY(rec, R.x, R.z, R.floorY + 0.1) : R.rec ? R.floorY : land(R.x, R.z); }
  // pushed, thrown or chased: along the floor they are on, as far as the walls let them
  function step(R, x, z) {
    var rec = recOf(R.rec), X = R.x, Z = R.z, n, i, q; if (!R.rec) { q = LVS.Physics.resolveCircle(x, z, 0.24); return LVS.Bharat.ground(q.x, q.z) === null ? { x: X, z: Z } : { x: q.x, z: q.z }; } if (!open(rec)) return { x: X, z: Z };
    var y = R.floorY, k = storeyAt(rec, y), ring = rec.ringAt ? rec.ringAt(k) : rec.rings[0], dx = x - X, dz = z - Z; n = Math.ceil(hyp(dx, dz) / 0.08); function ok(a, b) { if (!LVS.Interiors.has(ring, a, b) || wallAt(rec, a, b, y, 0.24)) return false; var g = floorY(rec, a, b, y + 0.05); return Math.abs(g - y) < 0.35; }
    if (!ok(X, Z)) { var c = floorOf(rec, k), m = c.s === "ok" ? c.S.near({ x: X, z: Z }) : null; q = m ? hyp(m.x - X, m.z - Z) : 9; if (q < 1.5) { i = hyp(dx, dz); if (i < 0.3 && q > i) return { x: X + (m.x - X) / q * i, z: Z + (m.z - Z) / q * i }; X = m.x; Z = m.z; } }      // (brushed against while getting up from a sofa: no farther than the push, never at one go to the free floor)
    for (i = 0; i < n; i++) { var a = X + dx / n, b = Z + dz / n; if (ok(a, b)) { X = a; Z = b; } else if (ok(a, Z)) X = a; else if (ok(X, b)) Z = b; else break; } return { x: X, z: Z };
  }
  // the way for somebody (you) at p to R, or to where R is going when you are R: { pts: [{ x, y, z, leg }] }
  function wayTo(R, p) {
    var P1 = R.T && R.T.spot && (R.played || !R.trip2) ? R.T.spot.pts : null, D = R.T && R.T.to, to = R.played ? { x: D.x, y: D.y, z: D.z, rec: R.T.rec, k: R.T.k } : { x: R.x, y: R.floorY, z: R.z, rec: R.rec, k: R.k }, A = within(p.x, p.y, p.z), ka = A ? storeyAt(A, p.y) : 0, B = recOf(to.rec), out = [], o = cur;
    function add(x, y, z, l, c) { out.push({ x: x, y: y, z: z, leg: l !== false, cross: !!c }); } function across(rec, k, a, b) { var c = floorOf(rec, k), y = rec.base + k * rec.fh, q; if (b === to && P1) b = P1[0]; if (c.s === "ok" && (q = c.S.path(c.S.near(a) || a, c.S.near(b) || b))) q.forEach(function (e) { add(e.x, y, e.z); }); add(b.x, y, b.z); } function climb(rec, a, b) { var q = open(rec) ? nav().stairs(rec, a, b) : null; if (q) q.forEach(function (e) { add(e.x, e.y, e.z); }); else { q = mouth(rec, b, a < b); add(q.x, rec.base + b * rec.fh, q.z); } }
    if (R.hidden && !R.played && B) { var d0 = to.k ? mouth(B, to.k, true) : doorIn(B); to = { x: d0.x, y: B.base + to.k * B.fh, z: d0.z, rec: to.rec, k: to.k }; }      // (not to be seen yet: as far as the stairs of their storey, which lays it out)
    if (A && A === B) { if (ka !== to.k) { across(A, ka, p, mouth(A, ka, ka > to.k)); climb(A, ka, to.k); across(A, to.k, mouth(A, to.k, ka < to.k), to); } else across(A, ka, p, to); }
    else {
      if (A) { if (ka) { across(A, ka, p, mouth(A, ka, true)); climb(A, ka, 0); across(A, 0, mouth(A, 0, false), doorIn(A)); } else across(A, 0, p, doorIn(A)); var d = doorOut(A); add(d.x, land(d.x, d.z), d.z); }
      var r = nav().route(A ? { rec: A.id } : { x: p.x - o.ox, z: p.z - o.oz }, B ? { rec: B.id } : { x: to.x - o.ox, z: to.z - o.oz }); if (r) r.pts.forEach(function (e) { add(e.x + o.ox, land(e.x + o.ox, e.z + o.oz), e.z + o.oz, true, e.cross); });
      if (B) { var e = doorOut(B), f = doorIn(B); add(e.x, land(e.x, e.z), e.z); add(f.x, B.base, f.z); if (to.k) { across(B, 0, f, mouth(B, 0, false)); climb(B, 0, to.k); across(B, to.k, mouth(B, to.k, true), to); } else across(B, 0, f, to); }
    }
    if (P1 && !R.hidden) P1.forEach(function (e) { add(e.x, to.y, e.z); }); add(to.x, to.y, to.z, false); return out;
  }
  var trail = null;
  // how far p is from the straight way between two points (a wide road is one long step)
  function strays(a, b, p) { var x = b.x - a.x, z = b.z - a.z, t = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1), 0, 1); return hyp(a.x + x * t - p.x, a.z + z * t - p.z); }
  function goal(R, p) {
    if (!cur || !V || R.plKey !== cur.key || R.played && !(R.T && R.T.to)) { if (R.played) return null; var q = viewOf(R); return { x: q.x, y: q.y, z: q.z, leg: q.wait }; } var py = p.y || 0, to = R.played ? R.T.to : R, key = R.id + (R.T ? R.T.act : "") + (R.played ? 1 : 0) + R.hidden + (V.eye.rec ? V.eye.rec.id : ""), W = trail, i, b, bd, d;
    // (thought over again now and then, but not half-way over a road: from there the net only knows the way back to the kerb)
    if (!W || W.key !== key || W.V !== V || W.lost || (hyp(W.x - to.x, W.z - to.z) > 1.5 || st.elapsed - W.t > 4) && !(W.i && W.pts[W.i].cross)) W = trail = { key: key, V: V, x: to.x, z: to.z, t: st.elapsed, i: 0, pts: wayTo(R, p), lost: false };
    b = W.i; bd = 1e9; for (i = W.i; i < Math.min(W.pts.length, W.i + 25); i++) { d = hyp(W.pts[i].x - p.x, W.pts[i].z - p.z) + Math.abs((W.pts[i].y || 0) - py) * 2; if (d < bd) { bd = d; b = i; } } if (bd > 9 && W.i > 0 && strays(W.pts[W.i - 1], W.pts[W.i], p) > 9) W.lost = true; W.i = b; while (W.i < W.pts.length - 1 && hyp(W.pts[W.i].x - p.x, W.pts[W.i].z - p.z) < 0.7 && Math.abs(W.pts[W.i].y - py) < 1.2) W.i++; q = W.pts[W.i]; return { x: q.x, y: q.y, z: q.z, leg: q.leg || R.hidden && !R.played };
  }
  function approachPath(x, z, R) { if (!cur || R.plKey !== cur.key) return [{ x: R.x, z: R.z }]; var p = st.player; return wayTo(R, { x: x, z: z, y: hyp(p.x - x, p.z - z) < 1 ? p.y : land(x, z) }); }
  function placesFor(R) { return Object.keys(R.loc.places).map(function (k) { return R.loc.places[k]; }); }
  function placeFor(kind) { var L = cur && locs[cur.key]; if (L) for (var k in L.places) if (L.places[k].kind === kind) return L.places[k]; return null; }
  function holds(q) { return !!holder(q); }
  // how many residents are taught, and teach, on this storey (js/03zk-classes.js leaves them their places)
  function schooled(id, k) {
    var n = { pupils: 0, teachers: 0 }; (cur && locs[cur.key] ? locs[cur.key].people : NONE).forEach(function (R) { var s = schoolOf(R.loc), b = s && s.building; if (R.role === "kid" && b && b.rec === id && b.k === k) n.pupils++; b = R.job && R.job.place.building; if (b && b.rec === id && b.k === k && /teach/i.test(R.job.what)) n.teachers++; }); return n;
  }
  function find(L, id) { return L.filter(function (q) { return q.id === id; })[0] || null; }
  // names beside the doors of the flats somebody lives in (js/03wc-flatdraw.js draws them)
  function plates(rec, k) { return nav().plates ? nav().plates(rec, k, fams.filter(function (F) { return F.home.building.rec === rec.id && F.home.k === k; })) : NONE; }
  // what they do and where, without naming the place twice: "minding the clothes shop", "selling kulfi at the harbour wall"
  function jobText(R, at) { var w = R.job.what, l = R.job.place.label || "", m = / (?:on|by|at) .*$/.exec(l), c = m ? l.slice(0, m.index) : l; return !l || w.indexOf(c.split(" ").pop()) >= 0 || m && w.indexOf(m[0]) >= 0 ? w : w + (at || " at ") + l; }
  var DOING = { sleep: "asleep", nap: "having a nap", wash: "washing up", cook: "cooking", eat: "eating", tv: "watching TV", study: "doing homework", idle: "at home", school: "in class", park: "out for a walk", play: "playing", errand: "at the market", visit: "visiting friends" };
  function doingText(R) {
    if (R.hosp) return "at the hospital";
    var a = R.act, T = R.T, go = R.trip2 && R.trip2.legs[0].t !== "free", d = DOING[a] || "at home", F = R.family; if (a === "work" && R.job) return go ? "going to work" : R.job.what; if (T && T.run) { var K = F.members.filter(function (M) { return M.role === "kid" && M.age < 10; }).map(function (M) { return M.first; }).join(" and "); return Pop.hourNow() > 12 ? "fetching " + K + " from school" : "taking " + K + " to school"; }
    if (a === "visit" && T && T.friend) d = "visiting the " + T.friend.surname + " family"; else if ((a === "park" || a === "errand" || a === "play") && T && T.label) d = (a === "park" ? "at " : a === "errand" ? "shopping at " : "playing at ") + T.label; if (!go) return d;
    if (a === "school") return "walking to school"; if (HOMEACT[a]) return R.inside === F.home.building ? a === "sleep" ? "going to bed" : d : "going home"; return "on the way: " + d;
  }

  function init(state, P) {
    if (st) return; st = state; Pop = P; LVS.LocalsDraw.init(st, P); Object.keys(LVS.LocalsData || {}).forEach(function (k) { if (LVS.Bharat && LVS.Bharat.PLACES[k]) settle(k, LVS.LocalsData[k]); });
    folks.forEach(function (R) { begin(R, wanted(R, P.hourNow()), true); }); if (LVS.Bharat && LVS.Bharat._cur()) arrive(LVS.Bharat._cur());
  }
  return { init: init, update: update, arrive: arrive, leave: leave, present: present, people: function () { return folks; }, families: function () { return fams; },
    byId: function (id) { return find(folks, id); }, familyById: function (id) { return find(fams, id); }, near: near, folk: folk, travel: travel, bring: bring,
    touch: touch, admit: admit, alone: alone, watched: watched, eye: eye, viewOf: viewOf, goal: goal, step: step, gapOf: gapOf, floor: floor, roomOf: roomOf,
    placesFor: placesFor, jobText: jobText, place: placeFor, holds: holds, schooled: schooled, outdoor: function () { return V ? V.outs : NONE; }, draw: function (C, ox, oz) { if (V) LVS.LocalsDraw.draw(C, ox, oz, V.L.people); }, plates: plates, mayHurry: mayHurry, cost: function () { return spent; },
    _: function () { return V; }, _sight: function (R) { return look(R); }, _floor: floorOf, _me: function () { var p = st.player; if (p.resident && p.resident.loc) mirror(p.resident, p); } };
})();
