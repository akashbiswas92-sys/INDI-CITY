/* =========================================================================
   LVS.LocalsDraw — 🧍 how the residents of the real places are seen: who
   has a body of their own just now, and who is one of the street crowd
   Used by js/06dd-locals.js only (its contract says what lod means).
   - A body is dear, so there are only so many (CAP). Whoever is near, in
     view, talked to or watched has one; it goes back when they are over
     60 m away or have been out of view for 3 seconds. Nobody within 25 m
     loses theirs to somebody else.
   - A budget of triangles (BUDGET) as well: a woman's body weighs four
     times a man's. Beyond 6 m nobody gets a body that goes over it.
   - Without one they are drawn as somebody of the street crowd (kinds and
     colours after what they wear). Nobody changes from the one into the
     other under your eyes between 12 and 30 m: farther off it hardly
     shows, and nearer they must be themselves (you can talk to them).
     In the building you are in nobody near you is ever one of the crowd:
     they are seen once a body is free.
   - Clothes are fitted behind the curtain (wardrobe). In play a body is
     only ever copied from what is ready, one at a time. What there was no
     time for on a slow machine is fitted when somebody near needs it, one
     outfit a second: else whoever wears it would never be seen indoors.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.LocalsDraw = (function () {
  var st = null, Pop = null, CAP = { low: 6, medium: 10, high: 14 }, BUDGET = { low: 320000, medium: 750000, high: 1600000 }, FAR = 55, KEEP = 60, SELF = 12, OFF = 30, next = 0, fitT = 0, wall = 0, unfit = {}, frame = 0, heavy = {};
  function tris(R) { return R._tri || heavy[form(R)] || (R.kind === "woman" ? 140000 : 34000); }
  function weigh(R) { var n = 0; R.root.traverse(function (o) { if (o.isMesh && o.visible && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position ? o.geometry.attributes.position.count : 0) / 3; }); R._tri = n; heavy[form(R)] = n; }
  function with1(R, V) { return !!(R.rec && V.eye.rec && V.eye.rec.id === R.rec); }      // in the building you are in (or whoever you watch)
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function init(s, P) { st = s; Pop = P; }
  function cap() { var x = LVS.Emergency && LVS.Emergency.extra ? LVS.Emergency.extra() : 0; return Math.max(4, (CAP[LVS.Quality.effective()] || 10) - x); }      // (the ambulance's crew count too)
  function form(R) { return Pop.formOf(R); }
  function dressed(R) { return Pop.dressed(form(R), Pop.wearOf(R)); }
  function lent(R) { return !!(R.body || R.personal || R.own); }      // a body that isn't the crowd's: their own, or one swapped into

  /* ---------------- bodies ---------------- */
  function embody(R) {
    if (R.root) { if (!R.root.parent) st.scene.add(R.root); return true; } if (!dressed(R)) return false;
    R.y = R.floorY; try { Pop.embody(R); } catch (e) { if (window.console) console.warn("Locals:", R.id, e.message); return false; } weigh(R); R.root.visible = false; R.clips = {}; compile(R); return true;
  }
  // their shaders are made before anybody sees them (on another thread, where the browser can): no hitch as they come into view
  function compile(R) {
    var r = R.root, done = function () { if (R.root === r) R.lit = true; }; R.lit = false; R.litT = st.elapsed; if (!st.renderer.compileAsync) { done(); return; }
    try { R.wait = st.renderer.compileAsync(r, st.camera, st.scene).then(done, done); } catch (e) { done(); }
  }
  function lit(R) { return !!(R.root && R.root.parent) && (R.lit !== false || st.elapsed - R.litT > 1.5); }
  // give the body back. Lent ones are only put away: they are somebody's work, or somebody else's
  function drop(R) {
    if (R.played || !R.root) return; if (R.root.parent) R.root.parent.remove(R.root); if (R.lod === "body") R.lod = "ghost"; if (lent(R)) return;
    if (R.faceParts) { R.faceParts.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); R.faceParts = null; }
    var S = []; R.root.traverse(function (o) { if (o.isSkinnedMesh && o.skeleton && S.indexOf(o.skeleton) < 0) S.push(o.skeleton); }); S.forEach(function (s) { s.dispose(); });
    R.root = null; R.rig = null; R.meshes = null; R.clips = {}; R.shadow = undefined;
  }
  function leave(L) { L.forEach(function (R) { if (R.played) return; drop(R); R.who = null; R.wantT = -1e9; }); }
  /* fit the clothes they will be seen in, the nearest people first, while nobody is looking */
  async function wardrobe(L, ms) {
    var t = performance.now(), p = st.player, seen = {}, Q = []; L.slice().sort(function (a, b) { return hyp(a.family.home.x - p.x, a.family.home.z - p.z) - hyp(b.family.home.x - p.x, b.family.home.z - p.z); }).forEach(function (R) { var f = form(R), o = Pop.wearOf(R), k = f + ":" + o; if (seen[k] || Pop.dressed(f, o)) return; seen[k] = 1; Q.push([f, o]); });
    while (Q.length && performance.now() - t < ms) { try { Pop.ensureTemplate(Q[0][0], Q[0][1]); } catch (e) { if (window.console) console.warn("Locals:", e.message); } Q.shift(); await new Promise(function (r) { setTimeout(r, 0); }); }
    return Q.length;
  }
  // bodies for those out of doors near where you arrive, still behind the curtain
  async function ahead(L, ms) {
    var t = performance.now(), p = st.player, Q = L.filter(function (R) { return !R.played && !R.rec && !R.T.rec && hyp(R.x - p.x, R.z - p.z) < 50; }).sort(function (a, b) { return hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z); }).slice(0, cap());
    var W = []; while (Q.length && performance.now() - t < ms) { var R = Q.shift(); if (embody(R) && R.wait) W.push(R.wait); await new Promise(function (r) { setTimeout(r, 0); }); }
    if (W.length) await Promise.race([Promise.all(W), new Promise(function (r) { setTimeout(r, Math.max(50, ms - (performance.now() - t))); })]);
  }
  // sandals stay at the door: off in one's own flat (and in bed). Closed shoes hide the feet in them, so those stay on
  function sandals(R) {
    if (!R.meshes || lent(R)) return; if (R._sandOf !== R.root) { R._sandOf = R.root; var O = (Pop.OUTFITS[R.kind] || [])[R.outfit]; R._sand = O ? R.meshes.filter(function (m) { var q = m.userData.isCloth && O.pieces[m.userData.piece]; return q && q.kind === "shoes" && q.style === "sandal"; }) : []; }
    var on = !(R.lie || R.inside && R.inside === R.family.home.building); for (var i = 0; i < R._sand.length; i++) R._sand[i].visible = on;
  }
  // this one, now (they are to be played): somebody farther off gives theirs up
  function make(R, V) {
    if (!R.root) { try { Pop.ensureTemplate(form(R), Pop.wearOf(R)); } catch (e) { return false; } var L = holders(R.loc.people); if (L.length >= cap()) { L.sort(function (a, b) { return dist(b) - dist(a); }); if (L[0]) drop(L[0]); } }
    if (!embody(R)) return false; R.lod = "body"; R.lit = true; R.wantT = st.elapsed; R.soonT = st.elapsed; return true;
  }
  function holders(L) { return L.filter(function (R) { return R.root && R.root.parent && !R.played; }); }
  function dist(R) { var e = LVS.Bharat.eye(); return hyp(R.x - e.x, R.z - e.z); }
  function has(R) { return !!R.root || LVS.StreetPeople.ready(); }
  // at a street door about to open: is a body still to come for them?
  function coming(R) { R.soonT = st.elapsed; return !lit(R) && dist(R) < FAR && dressed(R); }

  /* who should have one, the most pressing first */
  function press(R, V) {
    var e = V.eye, d = R._d = hyp(R.x - e.x, R.z - e.z), mine = !!(R.root && R.root.parent), now = st.elapsed; if (R.talk || R.ctl || R.gest || LVS.Locals.watched() === R) return -100 + d; if (now - (R.soonT || -9) < 2) return d;
    if (R.rec) { var B = V.recs[R.rec]; if (!B || !LVS.Interiors.isLive(B)) return 1e9; var up = Math.abs(R.floorY - e.y); if (up > B.fh * 1.6 && !(V.eye.up && V.eye.rec === B)) return 1e9; if (d > 40) return 1e9; d += up * 3; if (R.hidden) d += 8; if (with1(R, V)) d -= 10; } else if (R.hidden) return 1e9; else if (LVS.Quality.effective() === "low" && d > (mine ? 30 : 22)) return 1e9;      // (on a weak phone the crowd's figures begin nearer)
    if (d > (mine ? KEEP + 6 : KEEP)) return 1e9; if (R.trip2 && R.rec && R.rec === e.rec) d -= 14; if (mine && d < 25 && !upstairs(R, V) && (R.sees || !pupil(R))) d -= 40; if (!R.sees) d += 14; if (pupil(R) && R._d > 1.6) d += 15;      // (they can sit there as a figure: their teacher, who can't, comes first)
    return mine ? d - 8 : d;
  }
  // at rest on another storey of the house one looks into: nobody misses their body, and whoever comes up the stairs needs it
  function upstairs(R, V) { return !!R.rec && R.rec === V.eye.rec && R.k !== V.eye.k && !R.trip2 && !R.sees; }
  function step(dt, L, V) {
    var now = st.elapsed, i, R, n = 0, Q, C = cap(), B = [], got = 0, W = 0, most = BUDGET[LVS.Quality.effective()] || BUDGET.medium; frame++;
    for (i = 0; i < L.length; i++) { R = L[i]; if (R.played) continue; late(R, now); R._p = press(R, V); if (R._p < 1e8) R.wantT = now; if (R.root && R.root.parent) { got++; W += tris(R); } }
    // (clothes are made in small steps: as many as there is time for, more where a frame takes long anyway, and for whoever you look at or talk to)
    var t0 = performance.now(), room = Math.max(10, Math.min(80, (t0 - wall) * 0.15)); wall = t0;
    // one at a time: hand back, copy
    if (now >= next) {
      Q = L.filter(function (R) { return !R.played && R._p < 1e8; }).sort(function (a, b) { return a._p - b._p; }); R = null; for (i = 0; i < Math.min(Q.length, C) && !R; i++) if (!(Q[i].root && Q[i].root.parent) && dressed(Q[i]) && may(Q[i]) && !(got >= C && upstairs(Q[i], V)) && (W + tris(Q[i]) <= most || Q[i]._d < 6 || Q[i]._p < -50)) R = Q[i];
      if (R && pupil(R) && got >= C - 1 && Q.slice(0, C).some(function (o) { return !pupil(o) && o._d < 20 && !(o.root && o.root.parent) && !dressed(o) && !unfit[form(o) + o.outfit] && may(o); })) R = null;      // (the last one is kept for the teacher whose clothes aren't ready yet)
      var H = holders(L), old = H.filter(function (o) { return (R || got > C) && (o._p > 1e8 || got > C && Q.indexOf(o) >= C) && loose(o, now); }).sort(function (a, b) { return b._d - a._d; })[0]; if (!old && R && got >= C) old = H.filter(function (o) { return o._d > 25 && o._p > R._p + 15 && loose(o, now, true); }).sort(function (a, b) { return b._p - a._p; })[0];
      if (!old && R && got >= C && (R._d < SELF || with1(R, V) && !pupil(R))) old = H.filter(function (o) { return !o.talk && !o.ctl && !o.gest && LVS.Locals.watched() !== o && !o.sees && now - o.seenT > 1 && (o._d > (R.sees || R.trip2 && !o.trip2 ? 2 : 8) && (o._d > R._d || R.trip2 && !o.trip2) || upstairs(o, V) || pupil(o) && !pupil(R)) && !LVS.Locals._sight(o); }).sort(function (a, b) { return b._d - a._d; })[0];      // (somebody right beside you, and one behind your back who isn't)
      if (!old) old = H.filter(function (o) { return now - (o.wantT || 0) > 3 && loose(o, now); })[0]; if (old && (got >= C || !R)) { drop(old); got--; next = now + 0.03; } else if (R && got < C && st.heavyT !== now) { if (embody(R)) got++; st.heavyT = now; next = now + 0.12; }
      if (!R && now > fitT && st.heavyT !== now) { R = Q.slice(0, C).filter(function (o) { return o._d < 20 && !unfit[form(o) + o.outfit] && !dressed(o); })[0]; if (R) { if (R._p < -50) room = Math.max(room, 40); fitT = now + 0.06; st.heavyT = now; try { t0 = performance.now(); do i = Pop.templateSoon(form(R), Pop.wearOf(R)); while (i === false && performance.now() - t0 < room); if (i) fitT = now + 0.8; else if (i === null) unfit[form(R) + R.outfit] = 1; } catch (e) { unfit[form(R) + R.outfit] = 1; } } }
    }
    for (i = 0; i < L.length; i++) {
      R = L[i]; if (R.played) continue; var body = lit(R), was = R.lod; if (!R.hidden && R._hid) { R.freshT = now; was = "ghost"; } R._hid = R.hidden;
      if (R.hidden) R.lod = "ghost"; else if (body) { if (was !== "body" && change(R, now)) R.lod = "body"; } else if (pupil(R)) R.lod = was !== "ghost" || change(R, now) ? "stand" : "ghost"; else if (got >= C && R.lod === "ghost" && was === "ghost" && R.lackT && now - R.lackT < 4 && R.act === "work" && with1(R, V)) R.lod = "stand";      // (every body taken by those outside: a shop isn't left without its shopkeeper)
      // (indoors nobody is a figure of the crowd, unless every body is taken: a whole house coming home at once. Better that than nobody there, and then somebody all of a sudden)
      else R.lod = with1(R, V) && R._d < SELF && got < C && !(was === "stand" && (R.sees || now - R.seenT < 1)) ? "ghost" : was === "stand" || change(R, now) || was === "body" ? R.lie || R.pose === "eatfloor" || R.pose === "eatside" ? "ghost" : "stand" : "ghost";
      R.vis = false; if (R.lod === "body") { n++; B.push(R); } else { if (R.root) R.root.visible = false; if (R.faceParts) R.faceParts.g.visible = false; R.y = R.floorY; }
      if (R.lod === "stand" && R.v > 0) R.step = (R.step || 0) + R.v * dt / LVS.StreetPeople.stride(kind(R).kind, "walk");
    }
    B.sort(function (a, b) { return a._d - b._d; }); var e = V.eye, big = 0; for (i = 0; i < B.length; i++) { R = B[i]; R.shade = i < 4 && !(tris(R) > 100000 && big++ >= 2); R.every = R.sees || R.freshT > now - 0.5 ? R._d < 14 ? 1 : R._d < 30 ? 2 : 3 : 6; var K = R.rec && V.recs[R.rec], vis = !K || !e.rec || e.rec === K || R.k === 0; if (K && e.rec === K && Math.abs(R.floorY - e.y) > K.fh * 1.7 && !e.up) vis = false; if (K && !LVS.Interiors.isLive(K)) vis = false; R.vis = vis; sandals(R); try { Pop.paint(R, i, R._d * R._d, vis, dt); } catch (err) { if (!R._bad && window.console) console.warn("Locals:", R.id, err.message); R._bad = true; } if (LVS.LocalsLook) LVS.LocalsLook.keep(R); }
  }
  /* 🏫 children sitting in class: more of them than there are bodies. Those without one sit there as figures of the crowd, like the
     rest of the class (js/03zk-classes.js), however near you are; into a body of their own they change unseen, or when you come right up to them */
  function pupil(R) { return R.act === "school" && R.state === "stay" && !!R.seatH && !(R.v > 0.1); }
  function self(R) { if (pupil(R)) return R._d < 1.6 || R._d > OFF; return R._d < SELF || R._d > OFF; }
  // somebody at rest there was no body for when you came in (a full class): their seat fills when you look away, not before your eyes
  function late(R, now) { if (R.hidden || R.lod !== "ghost" || !R.sees || R.trip2 || R.state !== "stay" || R.talk) { R.lackT = 0; return; } if (!R.lackT) R.lackT = now; }
  function may(R) { return !(R.lackT && st.elapsed - R.lackT > 4 && LVS.Locals.watched() !== R) && (R.lod !== "stand" || LVS.Locals.watched() === R || R.lie > 0 || self(R) || !R.sees); }
  // may they be drawn another way just now?
  function change(R, now) { return LVS.Locals.watched() === R || R._d >= FAR || R.lie > 0 || !R.sees && now - R.seenT > 0.3 && !LVS.Locals._sight(R) || now - (R.freshT || -9) < 0.8 && R.lod !== "stand" || lit(R) && self(R) || R.lod === "ghost" && (R._d > 30 || R.talk || LVS.Locals.watched() === R); }
  // can their body go (without them being missed)?
  function loose(R, now) { return !R.talk && !R.ctl && !R.gest && (R.hidden || R.lod !== "body" || R._d >= FAR || now - R.seenT > 3 && R._d > 25 || !R.sees && R._p > 1e8); }

  /* ---------------- one of the crowd ---------------- */
  var KIND = { "Shirt & trousers": "office", "Half sleeves": "shirt", "Kurta pyjama": "kurta", "T-shirt & jeans": "polo", "Vest & lungi": "kurta", "Police khaki": "shirt", "Doctor's coat": "office", "Saree": "saree", "Cotton saree": "saree", "Chiffon saree": "saree", "Salwar kameez": "kurti", "Kurti & jeans": "tee" },
    HEAD = { saree: [10, 11], kurti: [12, 13], plain: [12, 13], tee: [8, 9], boy: [14], girl: [15] };
  function rgb(h) { return [h >> 16, h >> 8, h].map(function (v) { return Math.pow((v & 255) / 255, 2.2); }); }
  function kind(R) {
    if (R.who && R.whoFit === R.outfit) return R.who; var O = Pop.residentOutfits(R)[R.outfit], k = R.kind === "boy" ? "boy" : R.kind === "girl" ? "plain" : KIND[O.name] || (R.kind === "woman" ? "kurti" : "shirt"), T = null, B = null, H = HEAD[k] || [0, 1, 2, 3, 4, 5, 6, 7], h = Pop.KINDS[R.kind];
    if (R.kind === "woman" && k === "office") k = "kurti"; O.pieces.forEach(function (p) { if (p.kind === "saree") { T = { color: p.color3 || p.color }; B = p; } else if (p.kind === "top") T = p; else if (p.kind === "bottom" || p.kind === "skirt") B = p; }); T = T || B || { color: 0xd8d0c0 }; B = B || T; var t = rgb(T.color), b = rgb(B.color);
    if ((R.kind === "woman" || R.kind === "girl") && HEAD[k]) H = HEAD[k]; R.whoFit = R.outfit; return (R.who = { kind: k, face: H[R.seed % H.length], top: t, bottom: b, trim: B.kind === "saree" && B.color2 ? rgb(B.color2) : b, skin: Math.max(0.1, Math.min(0.9, 0.12 + (1 - R.skin) / 0.38 * 0.6)), size: R.kind === "girl" ? (h.h || 1.3) / Pop.KINDS.woman.h * R.height : R.kind === "boy" ? (h.h || 1.3) / 1.3 * R.height : R.height, wide: R.build || 1 });
  }
  function draw(C, ox, oz, L) { for (var i = 0; i < L.length; i++) { var R = L[i]; if (R.played || R.hidden || R.lod !== "stand") continue; var go = R.v > 0.1, sit = !go && R.seatH; C.add(kind(R), R.x - ox, R.floorY + (sit || 0), R.z - oz, R.yaw, sit ? "sit" : go ? "walk" : R.talk ? "talk" : "idle", go ? R.step || 0 : st.elapsed * 0.3 + R.seed * 0.13, !!R.rec); } }

  return { init: init, step: step, draw: draw, wardrobe: wardrobe, make: make, ahead: ahead, drop: drop, leave: leave, has: has, coming: coming, cap: cap, holders: holders, look: kind };
})();
