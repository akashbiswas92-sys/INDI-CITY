/* 👪 Everybody who deals with residents (cast, talk, fight, brain, sight, relations, maps …) and the residents of the real
   places, in the BUILT game. The residents are real (js/06db-localsdata.js); their life is a small stand-in put over
   LVS.Locals here: bodies where the test wants them, a fake wall, a fake stair. So this tests how the others ask, not how
   the residents live (that is js/06dd-locals.js and its own test).
   SMOKE_URL=http://localhost:4173/ node tests/localspeople.test.cjs */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/";
// the stand-in. __put(id, dx, dz, dy): a body that many metres from the player
const fake = () => {
  const L = LVS.Locals, P = LVS.Population, st = LVS.State.state, up = L.update, leave = L.leave, bodies = new Set(), F = (window.__F = { bodies, wall: null, goal: null, leg: 0, bringNull: false });
  const drop = (R) => { if (R.root && R.root.parent) R.root.parent.remove(R.root); R.root = R.rig = null; R.meshes = []; R.hidden = true; R.lod = "away"; bodies.delete(R); };
  F.give = (R, x, y, z) => { if (!R.root) P.embody(R); Object.assign(R, { x, z, y, floorY: y, hidden: false, lod: "body", state: "stay", pose: null, lie: 0, seatH: 0, every: 1 }); R.inside = L.roomOf(x, y, z); R.root.position.set(x, y, z); R.root.visible = true; bodies.add(R); return R; };
  window.__put = (id, dx, dz, dy) => { const p = st.player; return F.give(L.byId(id), p.x + dx, p.y + (dy || 0), p.z + dz); };
  L.update = (dt, px, pz) => { const m = st.player.resident; if (m && m.loc) (L._me || (() => up(dt, px, pz)))();      /* (only you: the others are where the test puts them) */ [...bodies].forEach((R, i) => { if (R.played || !R.root) return; if (R.gest && !R.ctl) LVS.Gestures.step(R, dt); if (R.talk) R.face = Math.atan2(st.player.x - R.x, st.player.z - R.z); if (typeof R.face === "number") R.yaw = R.face; const d2 = (R.x - px) ** 2 + (R.z - pz) ** 2; if (R.hidden) { R.root.visible = false; return; } P.paint(R, i, d2, true, dt); }); };
  L.leave = () => { [...bodies].forEach((R) => { if (!R.played) drop(R); }); leave(); };
  L.step = (R, x, z) => (F.wall && (x - F.wall.x) * (R.x - F.wall.x) < 0 ? { x: R.x, z: R.z } : { x, z });
  L.floor = (R) => R.floorY;
  L.bring = (R) => L.travel(R.plKey).then((ok) => { if (!ok || F.bringNull) return null; const D = LVS.Bharat.PLACES.mumbai, x = D.ox + D.spawn[0] + 1, z = D.oz + D.spawn[1] + 1, y = LVS.Physics.groundY(x, z); F.give(R, x, y, z); return { x, y, z, yaw: 1 }; });
  L.goal = (R, p) => (F.goal ? F.goal(R, p) : { x: R.x, y: R.y, z: R.z, leg: false });
  window.__home = () => { const p = st.player; return Math.abs(p.x) < 400 && Math.abs(p.z) < 700; };
};
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: "block" })).newPage(), errs = [];
  let bad = 0, n = 0; const ok = (c, t) => { n++; console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad++; };
  p.on("pageerror", (e) => errs.push(e.message + " " + (e.stack || "").split("\n")[1])); p.setDefaultTimeout(150000);
  const enter = async (waitMode) => {
    await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady);
    await p.evaluate(() => { if (LVS.Online && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); enterViceCity(); });
    await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready() && LVS.Population.ready() && LVS.Population.all().every((R) => R.root) && LVS.State.state.player.rig && !LVS.State.state.player.rig.isProcedural);
    if (waitMode) await p.waitForTimeout(waitMode);
  };
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto(URL); await enter(2500); await ev(fake);

  // ---- at home
  let r = await ev(() => { const P = LVS.Population, s = (o) => Object.keys(o).filter((k) => /mum/.test(k)); return { near: P.near().length, res: P.residents().length, folk: P.folk() === P.all(), all: P.all().every((R) => !R.loc), every: P.everyone().length - P.all().length, L: LVS.Locals.people().length, keys: s(localStorage), W: LVS.Where.place(), w: LVS.Cast.world() }; });
  ok(r.near === r.res && r.folk && r.all, "at home near() and folk() are the people of home (" + r.res + ")");
  ok(r.every === r.L && r.L > 0, "everyone() has " + r.L + " more, of the real places"); ok(!r.keys.length && !r.W && r.w === "home", "nothing of theirs saved at home");
  await ev(() => LVS.Cast.open()); await p.waitForTimeout(400);
  r = await ev(() => { const e = [...document.querySelectorAll('[data-c="sec"]')]; return e.map((q) => q.textContent.trim().slice(0, 40)); });
  ok(r.length >= 2 && r.some((t) => /Bayfront/.test(t)) && r.some((t) => /Colaba/.test(t)), "Cast has a section for each part of the city: " + r.join(" | "));

  // ---- hero -> local
  const start = await ev(() => { const q = LVS.State.state.player; return { x: q.x, z: q.z, id: LVS.Cast.active() }; });
  r = await ev(async () => { const R = LVS.Locals.byId("mum04a"), v = LVS.Cast.playResident(R), promise = !!(v && v.then), second = LVS.Cast.playResident(LVS.Locals.byId("mum04b") || R), got = await v, q = LVS.State.state.player; return { promise, second, got, played: R.played, me: q.resident === R, w: LVS.Cast.world(), ls: localStorage.getItem("lvs-active-char"), near: LVS.Population.near().indexOf(R), folk: LVS.Population.folk().indexOf(R) >= 0, y: q.y - R.floorY }; });
  ok(r.promise && r.second === false, "playing somebody of Colaba takes the train; a second tap on the way is refused");
  ok(r.got === true && r.played && r.me && r.w === "mumbai" && r.ls === "res:mum04a" && Math.abs(r.y) < 0.6, "you are them, there");
  ok(r.near < 0 && r.folk, "folk() has the one you play, near() doesn't");
  r = await ev((id) => { const q = LVS.Cast.recs[id] && LVS.Cast.recs[id].ped; return q && { x: q.x, z: q.z, off: q.off }; }, start.id);
  ok(r && !r.off && Math.hypot(r.x - start.x, r.z - start.z) < 3, "the hero's body stayed at home, where you left it " + JSON.stringify(r));

  // ---- meeting people, by room and storey
  r = await ev(() => {
    const L = LVS.Locals, P = LVS.Population, S = LVS.Sight, W = LVS.Where, st = LVS.State.state, me = st.player, o = {}, A = __put("mum08a", 2, 0), all = L.people().filter((R) => !R.played), G = all.filter((R) => R !== A && R.role !== "kid");
    st.sightAway = 0; A.act = "tv"; A.yaw = A.face = -Math.PI / 2; o.near = P.near().indexOf(A) >= 0; o.level = W.level(A, "player"); o.sees = S._compute(A, "player").seen; o.open = W.open(A, "player");
    A.y += 3.2; A.floorY += 3.2; o.nearUp = P.near().indexOf(A) >= 0; o.levelUp = W.level(A, "player"); o.seesUp = S._compute(A, "player").seen; o.openUp = W.open(A, "player"); A.y -= 3.2; A.floorY -= 3.2;
    A.hidden = true; o.nearHid = P.near().indexOf(A) >= 0; A.hidden = false;
    const Q = LVS.Bharat._cur().recs.filter((q) => q.fl && !LVS.Interiors.isLive(q) && q.box && q.box[1] - q.box[0] < 40)[0], x = (Q.box[0] + Q.box[1]) / 2, z = (Q.box[2] + Q.box[3]) / 2, y = me.y; o.thru = W.open({ x: Q.box[0] - 1, y, z }, { x: Q.box[1] + 1, y, z }); o.box = [x, z];
    o.hometown = P.near().every((R) => R.loc); o.near6 = LVS.ActionStudio._near(6) === A; o.ages = L.people().every((R) => LVS.Society.ageOf(R) === R.age); o.D = localStorage.getItem("lvs-society") && /mum\d/.test(localStorage.getItem("lvs-society")); o.g = G.length; return o;
  });
  ok(r.near && r.level && r.sees && r.open, "someone 2 m away: near, on your level, sees you"); ok(!r.nearUp && !r.levelUp && !r.seesUp && !r.openUp, "the same person a storey up: not met, not seen"); ok(!r.nearHid, "somebody hidden is not met");
  ok(r.thru === false, "a closed building stands between two people on either side of it"); ok(r.hometown && r.near6, "only people of the place are met"); ok(r.ages && !r.D, "their ages are their own; js/06p-society.js saves nothing of them");

  // ---- talk
  r = await ev(async () => {
    const T = LVS.Talk, L = LVS.Locals, A = L.byId("mum08a"), o = {}; const wait = (ms) => new Promise((q) => setTimeout(q, ms)); A.touchT = -1e9; T.open(A); await wait(500); const c = T._convo(); o.open = !!c && (c.R || c.who || A) === A && !!A.talk; o.touched = A.touchT > 0;
    A.floorY += 3.2; A.y += 3.2; await wait(1500); o.closed = !T._convo() && !A.talk; A.floorY -= 3.2; A.y -= 3.2; o.facts = LVS.Brain.facts(A); T.close(); return o;
  });
  ok(r.open && r.touched, "you can talk to them, and they are told so (touch)"); ok(r.closed, "the talk ends when a storey comes between you"); ok(/Colaba/.test(r.facts) && /wife/.test(r.facts) && !/bayfront/i.test(r.facts) && !/undefined/.test(r.facts), "who they are, for the AI: " + r.facts);

  // ---- moving them: along their floor only
  r = await ev(async () => {
    const L = LVS.Locals, G = LVS.Gestures, F = window.__F, A = L.byId("mum08a"), B = __put("mum08b", 3.4, 0), o = {}; const wait = (ms) => new Promise((q) => setTimeout(q, ms));
    A.x = LVS.State.state.player.x + 6; A.z = B.z = LVS.State.state.player.z; F.wall = { x: (A.x + B.x) / 2 }; const ax = A.x, side = Math.sign(A.x - F.wall.x); await G.interact(A, B, "handshake"); await wait(1500); o.moved = Math.abs(A.x - ax); o.kept = Math.sign(A.x - F.wall.x) === side; F.wall = null; if (A.gest) G.end(A); if (B.gest) G.end(B);
    const hy = B.y; LVS.Fight._hitResident(B, 9999, 0.4, 0); await wait(1200); o.down = !!B.ctl; o.y = Math.abs(B.y - hy); o.x = isFinite(B.x) && Math.hypot(B.x - LVS.State.state.player.x, B.z - LVS.State.state.player.z) < 12; LVS.Fight.calmAll(); await wait(200); o.calm = !B.ctl; return o;
  });
  ok(r.kept, "walking over to somebody they stop at a wall (moved " + r.moved.toFixed(2) + " m)"); ok(r.down && r.y < 1.2 && r.x && r.calm, "hit, they go down on their own floor");

  // ---- bumping into them: pushed aside, but not through a wall, and not from the storey below
  r = await ev(async () => {
    const st = LVS.State.state, q = st.player, L = LVS.Locals, F = window.__F, wait = (ms) => new Promise((k) => setTimeout(k, ms)), o = {}, A = __put("mum08a", 0.25, 0), B = L.byId("mum08b"); B.x = q.x + 9; if (A.ctl || A.gest) o.busy = 1; A.state = "walk"; A.path = []; await wait(900); o.apart = Math.hypot(A.x - q.x, A.z - q.z);
    A.x = q.x + 0.25; A.z = q.z; A.floorY = A.y = q.y + 3.2; const px = q.x, pz = q.z; await wait(900); o.above = Math.hypot(A.x - px - 0.25, A.z - pz) + Math.hypot(q.x - px, q.z - pz); A.floorY = A.y = q.y; A.state = "stay"; A.x = q.x + 2; return o;
  });
  ok(r.apart > 0.5, "walking into you they are kept apart (" + r.apart.toFixed(2) + " m)"); ok(r.above < 0.02, "somebody on the storey above pushes nobody (" + r.above.toFixed(3) + " m)");
  // ---- the Relations page and the instructor's card
  r = await ev(async () => {
    const o = {}, wait = (ms) => new Promise((k) => setTimeout(k, ms)), A = LVS.Locals.byId("mum08a"); LVS.Relations.pick("mum08a", LVS.Population.all()[0].id); LVS.Cast.open(); await wait(300); const b = [...document.querySelectorAll("button")].filter((e) => /Relations/.test(e.textContent))[0]; if (b) b.click(); await wait(500);
    const s = document.querySelector('[data-rel="pickA"]'); o.groups = s ? [...s.querySelectorAll("optgroup")].filter((g) => /Colaba/.test(g.label)).length : -1; o.text = document.body.innerText.indexOf("different parts of the city") >= 0; LVS.Relations.close(); LVS.Society.order(A, "go home"); await wait(200); const D = localStorage.getItem("lvs-society") || ""; o.saved = /mum\d/.test(D); return o;
  });
  ok(r.groups >= 2 && r.text, "Relations lists the families of Colaba, and says when two live in different parts of the city " + JSON.stringify(r)); ok(!r.saved, "an order from the instructor saves nothing of theirs in lvs-society");

  // ---- nobody undresses
  r = await ev(() => { const P = LVS.Population, B = LVS.Brain; return LVS.Locals.people().map((R) => [B.mayUndress(R), B.comfortOf(R) !== "bath", P.undress(R)]).filter((q) => q[0] || q[1] || q[2]).length; }); ok(r === 0, "nobody of a real place undresses, of any age");
  // … whoever plays them, whatever body they live in
  const cloth = `(rig) => { let n = 0; rig.root.traverse((o) => { if (o.isMesh && o.userData.isCloth && o.visible) n++; }); return n; }`;
  r = await ev(async (c) => {
    const cl = eval(c), M = LVS.Main, C = LVS.Cast, L = LVS.Locals, q = LVS.State.state.player, o = {}, R = q.resident, wait = (ms) => new Promise((k) => setTimeout(k, ms)); await new Promise((k) => { const v = C.ensureOwnBody(k); if (v && v.then) v.then(k); setTimeout(k, 6000); }); await wait(300); o.who = R.id; o.own = !!R.personal; o.before = cl(q.rig); M.wearOutfit(null); await wait(300); o.after = cl(q.rig); const under = LVS.Wardrobe.OUTFITS.filter((k) => LVS.Brain.bareOutfit(k))[0]; if (under) { M.wearOutfit(under); await wait(200); o.under = cl(q.rig); }
    const z = C.recs.zia; if (z && z.ped && z.ped.cust) { const S = z.ped.cust, B = __put("mum08b", 3, 1); localStorage.setItem("lvs-outfit-name-zia", ""); LVS.Wardrobe.removeCloth(S.rig); o.bare = cl(S.rig); o.kind = C.bareKind(S); o.swap = C.swap(B, "zia"); await wait(300); o.dressed = cl(B.rig); C.unswap(B, true); } return o; }, cloth);
  ok(r.own && r.before > 0 && r.after === r.before && (r.under === undefined || r.under === r.before), "somebody of Colaba you play can't be undressed " + JSON.stringify(r)); ok(r.bare === 0 && r.kind === "naked" && r.swap === true && r.dressed > 0, "a 3D character's bare body is dressed before one of them moves in");
  r = await ev(() => { const K = LVS.Children, G = __put("mum07c", 3, 2), W = __put("mum08b", 4, 2); return { girl: K.rigWornByChild(G.rig), grown: K.rigWornByChild(W.rig) }; }); ok(r.girl === true && r.grown === false, "a girl of Colaba is known as a child by the body she lives in " + JSON.stringify(r));
  // ---- who is what to whom, and what they do where
  r = await ev(() => { const L = LVS.Locals, B = LVS.Brain, rel = (a, b) => B.relation(L.byId(a), L.byId(b)), bad = []; L.families().forEach((F) => F.members.forEach((a) => F.members.forEach((b) => { if (a !== b && /wife|husband/.test(B.relation(a, b)) !== (F.pair.indexOf(a.id) >= 0 && F.pair.indexOf(b.id) >= 0)) bad.push(a.first + "/" + b.first); }))); const J = L.people().filter((R) => R.job).map((R) => L.jobText(R)); return { sen: [rel("mum11a", "mum11b"), rel("mum11b", "mum11a")], wife: rel("mum08a", "mum08b"), bad, J, twice: J.filter((t) => /(.{12,}).*\1/.test(t)) }; });
  ok(r.sen[0] === "sister" && r.sen[1] === "brother" && r.wife === "wife" && !r.bad.length, "brother and sister are not husband and wife " + JSON.stringify([r.sen, r.bad])); ok(!r.twice.length, "no place is named twice: " + JSON.stringify(r.twice.length ? r.twice : r.J.slice(0, 4)));
  // ---- the first word
  r = await ev(async () => { const T = LVS.Talk, R = __put("mum13a", 2, 0), w = (ms) => new Promise((k) => setTimeout(k, ms)); R.met = 0; T.open(R); const a = T._convo() && T._convo().text; T.close(); await w(400); T.open(R); const b = T._convo() && T._convo().text; T.close(); return { a, b }; });
  ok(r.a && !/again|back so soon/i.test(r.a) && /again|back so soon/i.test(r.b), "a first meeting is a first meeting: " + r.a);
  // ---- relations: strangers in the same street keep to themselves, families don't
  r = await ev(() => { const L = LVS.Locals.families()[0].members, o = LVS.Relations.get(L[0], L[1]); const c = LVS.Children, kids = LVS.Locals.people().filter((R) => R.role === "kid"); return { ok: !!o, kids: kids.length, kid: kids.every((R) => c.childForSociety(R)), grown: LVS.Locals.people().filter((R) => R.role !== "kid").every((R) => !c.childForSociety(R)), lust: kids.every((R) => !LVS.Relations.mayLust(R, L[0]) && !LVS.Relations.mayLust(L[0], R)) }; });
  ok(r.ok && r.kid && r.grown && r.lust, r.kids + " children are children to every check, the grown-ups are not");

  // ---- walking to somebody: way points, heights
  r = await ev(async () => {
    const st = LVS.State.state, q = st.player, A = LVS.Locals.byId("mum08a"), F = window.__F, wait = (ms) => new Promise((k) => setTimeout(k, ms)), o = {}; q.x += 0; A.floorY = A.y = q.y; A.x = q.x + 5; A.z = q.z; const x0 = q.x; let far = 0, last = q.x, hop = 0;
    LVS.Cast.approach(A); for (let i = 0; i < 100 && st.autoWalk; i++) { await wait(100); hop = Math.max(hop, Math.abs(q.x - last)); last = q.x; far = Math.max(far, Math.abs(q.x - x0)); } o.level = { done: !st.autoWalk, d: Math.hypot(A.x - q.x, A.z - q.z), hop };
    // right above you: not beside you
    A.x = q.x + 0.3; A.z = q.z; A.floorY = A.y = q.y + 3.2; F.goal = () => ({ x: q.x, y: q.y + 3.2, z: q.z, leg: false }); LVS.Cast.approach(A); await wait(700); o.above = !!st.autoWalk; st.autoWalk = null; F.goal = null; A.floorY = A.y = q.y; return o;
  });
  ok(r.level.done && r.level.d < 1.8, "walks up to them (" + r.level.d.toFixed(2) + " m left, furthest step " + r.level.hop.toFixed(2) + " m)"); ok(r.above, "somebody right above you is not beside you yet");

  // ---- watch
  r = await ev(async () => { const st = LVS.State.state, A = LVS.Locals.byId("mum08a"), wait = (ms) => new Promise((k) => setTimeout(k, ms)), o = {}; await LVS.Cast.watch(A); await wait(400); o.on = st.watch === A && LVS.Locals.watched() === A; o.f = st.focus && Math.hypot(st.focus.x - A.x, st.focus.z - A.z) < 0.6; o.eye = LVS.Bharat.eye() !== st.player; A.hidden = true; for (let i = 0; i < 40 && !/going in/i.test((document.getElementById("watch-pill") || {}).textContent); i++) await wait(100); o.text = (document.getElementById("watch-pill") || {}).textContent; A.hidden = false; LVS.Cast.stopWatch(); o.off = !st.watch; return o; });
  ok(r.on && r.f && r.eye && r.off, "you can watch them"); ok(/going in/i.test(r.text || ""), "while they can't be shown it says so: " + (r.text || "").slice(0, 70));

  // ---- another local, then somebody at home, from there
  r = await ev(async () => { const A = LVS.Locals.byId("mum04a"), v = await LVS.Cast.playResident(LVS.Locals.byId("mum08a")); return { v, a: !A.played && !!A.root && !A.hidden, near: LVS.Population.near().indexOf(A) >= 0, w: LVS.Cast.world() }; });
  ok(r.v && r.a && r.near && r.w === "mumbai", "from one of them to another: the first stands there");
  r = await ev(async () => { window.__F.bringNull = true; const q = LVS.State.state.player, me = q.resident, v = await LVS.Cast.playResident(LVS.Locals.byId("mum04a")); window.__F.bringNull = false; return { v, same: q.resident === me && me.played, pend: !!LVS.Cast.pending() }; }); ok(r.v === false && r.same && !r.pend, "when they can't be reached nothing about you changes");
  r = await ev(async () => { const H = LVS.Population.all().filter((R) => R.role === "adult" && R.root && !R.ride)[0], A = LVS.Locals.byId("mum08a"), v = await LVS.Cast.playResident(H), q = LVS.State.state.player; const o = { v, w: LVS.Cast.world(), me: q.resident === H, home: __home(), hid: A.hidden && !A.played, gone: !A.root || !A.root.visible, near: LVS.Population.near().every((R) => !R.loc) }; window.__H = H; return o; });
  ok(r.v && r.w === "home" && r.me && r.home && r.near, "to somebody of home: the train back, and you are them"); ok(r.hid && r.gone, "the local you were is not left standing in the bay");
  // ---- a home resident goes to Colaba by train; the hero takes over
  r = await ev(async (id) => { const H = window.__H; await LVS.Bharat.go("mumbai"); const q = LVS.State.state.player; const away = q.resident === H && LVS.Cast.world() === "mumbai"; const v = await LVS.Cast.playAs(id); await new Promise((k) => setTimeout(k, 500)); return { away, v, w: LVS.Cast.world(), home: __home(), H: !H.played && Math.abs(H.x) < 400 && Math.abs(H.z) < 700, act: LVS.Cast.active(), res: !!q.resident }; }, start.id);
  ok(r.away && r.v && r.w === "home" && r.home && r.act === start.id && !r.res, "a resident of home in Colaba, then the hero: back home"); ok(r.H, "the resident of home is home again, not at Colaba's coordinates");
  // ---- the train home as a local
  r = await ev(async () => { const R = LVS.Locals.byId("mum04a"); await LVS.Cast.playResident(R); const ok1 = await LVS.Bharat.go("home"), q = LVS.State.state.player; await new Promise((k) => setTimeout(k, 700)); return { ok1, me: q.resident === R && R.played && q.root && q.root.visible, home: __home(), y: q.y, folk: LVS.Population.folk().length === LVS.Population.all().length, goal: (document.getElementById("cast-goal") || {}).textContent || "", loc: LVS.Locals.present() }; });
  ok(r.ok1 && r.me && r.home && !r.loc && r.folk, "a local takes the train to the home district and stays who they are");
  r = await ev(async (id) => { const R = LVS.Locals.byId("mum04a"), v = await LVS.Cast.playAs(id), q = LVS.State.state.player; await new Promise((k) => setTimeout(k, 500)); return { v, hid: R.hidden && !R.played && (!R.root || !R.root.visible), home: __home(), res: !!q.resident, rig: !!q.rig }; }, start.id);
  ok(r.v && r.hid && r.home && !r.res && r.rig, "hero -> local -> train home -> hero");
  // ---- the world map
  r = await ev(async () => { LVS.WorldMap.open(); await new Promise((k) => setTimeout(k, 500)); const s = document.querySelector("#wm-home"); s.dispatchEvent(new Event("focus")); const i = [...s.options].findIndex((q) => /Pinto|D'Mello/i.test(q.textContent)), any = s._rs.findIndex((R) => R.loc); s.value = String(i > 0 ? s.options[i].value : any); s.dispatchEvent(new Event("change")); const t = document.querySelector("#wm-panel").textContent; const has = !!document.querySelector("#wm-panel [data-c=train]"), nav = !!document.querySelector("#wm-panel [data-c=nav]"); LVS.WorldMap.close(); return { any, t, has, nav, n: s._rs.length }; });
  ok(r.any >= 0 && r.has && !r.nav && !/undefined/.test(r.t), "the map shows a Colaba home and offers the train: " + r.t.slice(0, 90));

  // ---- reload as a local
  await ev(() => localStorage.setItem("lvs-active-char", "res:mum04a"));
  await p.reload(); await p.waitForFunction(() => window.LVS && LVS.Locals && LVS.Population && LVS.Bharat);
  await p.waitForFunction(() => window._engineReady && window.enterViceCity); await ev(fake); await enter(0);
  await p.waitForFunction(() => { const q = LVS.State.state.player; return q.resident && q.resident.id === "mum04a"; }, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(800);
  r = await ev(() => { const q = LVS.State.state.player; return { id: q.resident && q.resident.id, w: LVS.Cast.world(), a: LVS.Cast.active(), ls: localStorage.getItem("lvs-active-char"), hero: Object.keys(LVS.Cast.recs).map((k) => LVS.Cast.recs[k].ped).filter((k) => k && !k.off && Math.abs(k.x) > 600).length, vis: !!(q.root && q.root.visible) }; });
  ok(r.id === "mum04a" && r.w === "mumbai" && r.ls === "res:mum04a" && r.vis, "after a reload you are them again, in Colaba " + JSON.stringify(r)); ok(r.hero === 0, "and nobody of home was left at Colaba's coordinates");
  // a character loaded or brought there goes home with the place
  r = await ev(async () => { const id = Object.keys(LVS.Cast.recs).filter((k) => LVS.Cast.recs[k].ped && !LVS.Cast.recs[k].ped.off)[0]; if (!id) return { none: 1 }; LVS.Cast.recs[id].ped.mesh.visible = true; await LVS.Scenes.summon(id); const q = LVS.Cast.recs[id].ped, there = Math.abs(q.x) > 600, k = q.plKey; await LVS.Bharat.go("home"); await new Promise((f) => setTimeout(f, 700)); return { there, k, back: Math.abs(q.x) < 400 && !q.plKey }; }).catch((e) => ({ err: e.message }));
  ok(r.none || r.there && r.k === "mumbai" && r.back, "a character called over to Colaba goes home with you " + JSON.stringify(r));
  ok(!errs.length, "no page errors " + [...new Set(errs)].slice(0, 5).join(" || "));
  await b.close(); console.log(bad ? bad + " of " + n + " FAILED" : "all " + n + " good"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
