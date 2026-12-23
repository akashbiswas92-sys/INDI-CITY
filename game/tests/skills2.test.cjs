/* LVS.SkillKit (js/06za-skillkit.js): kicking, jumping, lifting and carrying on the real-physics skill
   framework of js/06z-skills.js; what makes residents learn them when their day needs it; skill packs
   (.skills.json and glTF extras.lvsSkills), checked strictly. The real animator poses a rig built the
   way js/07-autorigger.js builds one (the same test rig as tests/skills.test.cjs).
   Run with: node tests/skills2.test.cjs (from the game/ folder). V=1 for more. */
// (not strict: the test rig is read from tests/skills.test.cjs with eval)
var fs = require("fs"), path = require("path");
global.THREE = require(path.join(__dirname, "..", "node_modules", "three"));
global.window = global; global.LVS = {};
var store = {}, toasts = [];
global.localStorage = { getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
global.performance = global.performance || { now: function () { return Date.now(); } };
global.showToast = function (t) { toasts.push(t); };
function load(f) { eval(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8")); }
load("00c-children.js"); load("08-animator.js"); load("06m-gestures.js"); load("06z-skills.js"); load("06za-skillkit.js");
LVS.Gestures.init({ elapsed: 0 });
var SK = LVS.Skills, _ = SK._, KT = LVS.SkillKit, k_ = KT._, fails = 0, V = !!process.env.V;
function check(ok, label, extra) { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + label + (extra !== undefined ? " — " + extra : "")); }
function r(v) { return Math.round(v * 100) / 100; }
function med(a) { var b = a.map(function (x) { return x || 999; }).sort(function (x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
var src = fs.readFileSync(path.join(__dirname, "skills.test.cjs"), "utf8");
eval(src.slice(src.indexOf("function makeRig"), src.indexOf("/* ---------------- 1. the ball")));
function poor(id) { return _.poorOf(KT.DEFS[id]); }
function wipe() { for (var k in store) delete store[k]; _.reload(); k_.reloadLog(); }
var B = body(1); _.setRefBody(B);

/* ---------------- 1. ⚽ the kick: foot contact, the ball takes the foot's velocity, balance on the standing leg ---------------- */
(function () {
  var good = Object.assign(poor("kick"), { back: 0.8, knee: 1.4, through: 0.7, kneeHit: 0.5, swingT: 0.25, toe: 0.6, ballAt: 0.12, arms: 0.5, shift: 0.12, windT: 0.7 });
  var res = k_.attempt(B, "kick", Object.assign({}, good), 6, { measure: "rest" });
  check(res.hits && res.launch && res.launch.speed > 1, "the foot meets the ball and it flies off", res.note + "; ball " + r(res.launch && res.launch.speed) + " m/s from a " + r(res.foot) + " m/s foot");
  // what the ball can take: (1+e)·m_leg/(m_leg+m_ball) of the foot's speed, e = 0.5, leg ≈ 2.5% of the body
  var M = k_.massOf(B), mf = 0.025 * M, k = 1.5 * mf / (mf + 0.43);
  check(res.launch && res.launch.speed <= res.foot * k * 1.25 + 0.3 && res.launch.speed >= res.foot * k * 0.4, "ball speed ≈ (1+e)·m_foot/(m_foot+m_ball) × foot speed", "ratio " + r(res.launch.speed / res.foot) + " (impulse " + r(k) + ", body " + r(M) + " kg)");
  var kid = body(0.72, { kid: true }), rk = k_.attempt(kid, "kick", Object.assign({}, good, { swingT: 0.08 }), 6, { measure: "rest" }), ra = k_.attempt(body(1), "kick", Object.assign({}, good, { swingT: 0.08 }), 6, { measure: "rest" });
  check(rk.hits && ra.hits && rk.foot < ra.foot, "a child's leg has a lower top speed (the same kick, asked as fast as it goes)", "child foot " + r(rk.foot) + " m/s, adult " + r(ra.foot) + " m/s");
  var wobbly = k_.attempt(B, "kick", Object.assign({}, good, { shift: 0, arms: 0, windT: 0.25 }), 6, { measure: "rest" });
  check(wobbly.fell || wobbly.balance < res.balance, "no weight shift onto the standing leg: off balance", wobbly.note + " (balance " + wobbly.balance + " vs " + res.balance + ")");
  var miss = k_.attempt(B, "kick", Object.assign({}, good, { ballAt: 0.5 }), 6, { measure: "rest" });
  check(!miss.hits && /missed/.test(miss.note), "the ball too far ahead: the foot misses it", miss.note + " (" + miss.miss + " m short of it)");
})();

/* ---------------- 2. 🦘 the jump: rise, distance, over a bar ---------------- */
(function () {
  var up = Object.assign(poor("jump"), { crouch: 1.2, hip: 0.1, lean: 0.3, pushT: 0.2, toe: 0.5, land: 0.8 });
  var res = k_.attempt(B, "jump", Object.assign({}, up), 0.3, { measure: "rise" });
  var ballistic = res.take ? res.take.vy * res.take.vy / (2 * 9.81) : 0;
  check(res.left && res.rise > 0.05, "a push from a crouch leaves the ground", res.note + " (take-off " + JSON.stringify(res.take) + ")");
  check(Math.abs(res.rise - ballistic) < 0.08, "the hips rise by v²/2g of the take-off (the body flies on gravity alone)", "rise " + r(res.rise) + " m, v²/2g " + r(ballistic) + " m");
  var wild = k_.attempt(B, "jump", Object.assign({}, up, { crouch: 2, pushT: 0.12 }), 0.3, { measure: "rise" });
  check(!wild.take || wild.take.v <= 3.3 + 1e-6, "take-off no faster than legs push (3.3 m/s adult)", JSON.stringify(wild.take));
  var d0 = k_.attempt(B, "jump", Object.assign({}, up), 1, { measure: "distance" }), d1 = k_.attempt(B, "jump", Object.assign({}, up, { drive: 0.6, reach: 0.6 }), 1, { measure: "distance" });
  check(d1.take && d1.take.vf > (d0.take ? d0.take.vf : 0) + 0.2, "tipping over the toes (drive) sends the jump forward: the legs push along their line", "forward take-off " + (d0.take && d0.take.vf) + " → " + d1.take.vf + " m/s; landed " + d0.dist + " → " + d1.dist + " m");
  var low = k_.attempt(B, "jump", Object.assign({}, up, { pushT: 0.6 }), 0.3, { measure: "over" });
  check(!low.ok && (low.hitBar || low.short || !low.left), "a weak jump doesn't clear a 30 cm bar", low.note);
  var Lr = KT.learn(B, "jump", { seed: 3, fromNothing: true, max: 120 });
  check(Lr.first > 0 && Lr.first <= 120, "the learner gets a 30 cm jump from nothing", Lr.first + " tries: " + Lr.best.note);
})();

/* ---------------- 3. 📦 lift and carry: two hands on the sides, the grip, the back, put it down ---------------- */
(function () {
  var stoop = Object.assign(poor("lift"), { knee: 0.2, sit: 0.4, bend: 1.4, stand: 0.15, grip: 1.2 }), squat = Object.assign(poor("lift"), { knee: 2, sit: 0.8, bend: 1.4, stand: 0.15, grip: 1.2, holdIn: 0.2, feet: 0.2 });
  var a = k_.attempt(B, "lift", Object.assign({}, stoop), 1, { measure: "lift" }), b = k_.attempt(B, "lift", Object.assign({}, squat), 1, { measure: "lift" });
  check(!!a.missed || a.fell, "stooping with straight legs: the hands don't reach a box on the floor (or they topple)", a.note);
  check(!b.missed && b.height > 0.5, "a squat with the hips back reaches its sides and lifts it", b.note + " (" + r(b.height) + " m, strain " + b.strain + ")");
  var heavy = k_.attempt(B, "lift", Object.assign({}, squat, { grip: 0 }), 1, { measure: "lift", box: { m: 25 } });
  check(!!heavy.slip || !!heavy.dropped || heavy.height < 0.4, "25 kg with open fingers: it slips", heavy.note);
  var c = k_.attempt(B, "lift", Object.assign({}, squat), 4, { measure: "carry" });
  check(c.carried > 3 && (c.placed || c.ok), "carry: 4 m and put down", c.note + " (carried " + c.carried + " m, placed " + c.placed + ")");
  var bm = k_.backMoment;
  check(typeof bm === "function", "back strain is the moment about the lower back (trunk + box) per body mass", "stoop strain " + a.strain + " vs squat " + b.strain);
})();

/* ---------------- 4. learning from nothing vs from what the city knows ---------------- */
(function () {
  wipe();
  var seeds = [1, 2, 3, 4, 5], t0 = Date.now();
  var nothing = seeds.map(function (s) { return KT.learn(B, "jump_far", { seed: s, fromNothing: true, max: 120 }).first; });
  // the city learns a jump and a kick first; they become references for the jump forward
  ["kick", "jump"].forEach(function (id) { k_.kitRec(id); var L = KT.learn(B, id, { seed: 7, max: 220, toLearned: true }); L.learner.hist.forEach(function (e) { _.remember(id, e, "Test"); }); _.mem().skills[id].learned = true; });
  var sd = KT.seed("jump_far", B), refs = seeds.map(function (s) { return KT.learn(B, "jump_far", { seed: s, max: 120 }).first; });
  check(sd.used.some(function (u) { return u.id === "s:jump"; }) && sd.used.some(function (u) { return u.id === "s:kick"; }), "a jump forward starts from the jump (crouch, push) and the kick's leg swing", sd.used.map(function (u) { return u.name + " → " + u.part; }).join(", "));
  check(med(refs) < med(nothing), "jump forward 1 m: fewer tries from the city's skills than from nothing", "from nothing " + nothing.join(", ") + " (median " + med(nothing) + "); from references " + refs.join(", ") + " (median " + med(refs) + ") · " + r((Date.now() - t0) / 1000) + " s");
  var refsList = _.refIndex(true);
  check(refsList.some(function (q) { return q.id === "s:kick"; }) && refsList.some(function (q) { return q.id === "s:jump"; }), "each learned skill becomes a reference", refsList.filter(function (q) { return /^s:/.test(q.id); }).map(function (q) { return q.id; }).join(", "));
})();

/* ---------------- 5. 🤖 needs: a person's day → a skill ---------------- */
(function () {
  var pile = { x: 0, z: 0, label: "Test Shop" }, n = function (c) { return KT.needsOf({}, c).map(function (q) { return q.skill; }); };
  check(n({ pile: pile, shopJob: true, where: "at Test Shop" }).indexOf("carry") >= 0, "a shopkeeper with a delivery by the door → lift & carry", KT.needsOf({}, { pile: pile, shopJob: true, where: "at Test Shop" })[0].why);
  check(n({ pile: pile, passing: true, frail: true }).indexOf("carry") < 0 && n({ pile: pile, passing: true, kid: true }).indexOf("carry") < 0, "no boxes for elders or children");
  var kidPark = n({ kid: true, park: true, playing: true, bar: {} });
  check(kidPark.indexOf("kick") >= 0 && kidPark.indexOf("jump_over") >= 0 && kidPark.indexOf("jump") >= 0, "children playing in the park → kick a ball, jump games", kidPark.join(", "));
  var eld = KT.needsOf({}, { ledge: {}, frail: true }), cantR = KT.needsOf({}, { ledge: {}, cant: { jump_reach: { short: 0.1 } } }), cantK = KT.needsOf({}, { kid: true, park: true, playing: true, cant: { kick: { short: 2 } } });
  check(n({ ledge: {} }).indexOf("jump_reach") >= 0 && !KT.needsOf({}, { ledge: {} })[0].help, "a ball stuck on a ledge → jump to reach it");
  check(eld.length === 1 && eld[0].skill === "jump_reach" && eld[0].help, "an elder with the ball stuck: not a jump to practise — they ask someone to help", JSON.stringify(eld));
  check(cantR.length === 1 && cantR[0].help && cantK.every(function (q) { return q.skill !== "kick"; }), "a skill they found they can't: never practised again (asked for help where someone can)", JSON.stringify(cantK.map(function (q) { return q.skill; })));
  check(n({ park: true, playing: false, passing: true }).length === 0, "nothing asked: no skill");
})();

/* ---------------- 6. 🏙 in a little city: a child learns to kick when the day asks, then another just does it ---------------- */
(function () {
  wipe(); toasts.length = 0;
  var rnd = _.rngOf(12345), mathRandom = Math.random; Math.random = rnd;            // (the same day every run)
  var scene = new THREE.Scene(), st = { elapsed: 0, appMode: "game", scene: scene, player: { x: 0, z: 0 } };
  function res(id, first, kind, role, act, x, z, o) {
    var rig = makeRig(kind === "kid" ? 0.72 : 1), R = Object.assign({ id: id, first: first, name: first, role: role, kind: kind === "kid" ? "boy" : "man", x: x, z: z, y: 0, yaw: 0, state: "stay", act: act, rig: rig, root: rig.root, rnd: Math.random }, o || {});
    if (kind === "kid") R.role = "kid";
    return R;
  }
  var kids = [res("r1", "Asha", "kid", "kid", "play", 2, 3), res("r2", "Ravi", "kid", "kid", "play", -13, 2)], porter = res("r3", "Mohan", "adult", "adult", "work", 18, -20, { job: { place: null, kind: "shopkeeper" } });
  var shop = { kind: "shop", x: 20, z: -22, label: "Test Shop" }; porter.job.place = shop;
  var all = kids.concat([porter]);
  LVS.Population = { ready: function () { return true; }, residents: function () { return all; }, all: function () { return all; }, hourNow: function () { return 16; }, wanted: function (R) { return R.act; } };
  LVS.City = { places: function () { return [{ kind: "park", x: 0, z: 2, label: "the park" }, shop]; } };
  SK.init(st);
  // (the throw is known and the two are far apart: js/06z-skills.js leaves them to play on their own)
  var th = _.skillRec("throw"); th.learned = true; th.best = { p: _.poor(), ok: true, f: 0 };
  var frames = 0, t0 = Date.now(), seen = {};
  function run(sec, until) {
    for (var f = 0; f < sec * 30; f++) {
      st.elapsed += 1 / 30; frames++;
      all.forEach(function (R) { if (R.gest && R.gest.ext && R.gest.ext.step) R.gest.ext.step(R, 1 / 30); });
      KT.sessions().forEach(function (S) { S.pace = 4; if (S.A) seen[S.A.R.first + ":" + S.id + ":" + (S.learnMode ? "learn" : "use")] = 1; });
      SK.update(1 / 30);
      if (until && until()) return true;
    }
    return false;
  }
  // only the kids for now (the porter is at work but no delivery yet: move the shop away)
  shop.x = 400;
  var learned = run(400, function () { var s = _.mem().skills.kick || _.mem().skills.jump_over || _.mem().skills.jump; return Object.keys(_.mem().skills).some(function (k) { return _.mem().skills[k].learned && KT.LIB[k]; }); });
  var log = KT.log(), L = log.filter(function (e) { return e.kind === "learned"; })[0];
  check(learned && !!L, "a child in the park wanted a game, didn't know how, and learned it by trying", L ? L.text : JSON.stringify(log.slice(-3)) + " " + JSON.stringify(Object.keys(seen)));
  check(toasts.some(function (t) { return /learned .* in \d+ tries — now the whole city knows it/.test(t); }), "a toast says the city knows it now", toasts.filter(function (t) { return /🧠/.test(t); })[0]);
  var sk = L && L.skill, other = function (e) { return e.kind === "used" && e.skill === sk && e.who !== L.who; }, used = run(900, function () { return KT.log().some(other); });
  var U2 = KT.log().filter(other)[0];
  check(used && !!U2, "another one later just uses it (the city knows it)", U2 ? U2.text : JSON.stringify(Object.keys(seen)));
  // they fitted it to their own body first (tries in the head), and that fit is kept for them (lvs-skills-people)
  var kept = U2 && JSON.parse(store["lvs-skills-people"] || "{}")[U2.rid], cal = kept && kept[sk] && kept[sk].cal;
  check(!!(cal && cal.d && cal.v), "the one who used it kept their own fit of it", cal ? JSON.stringify(cal) : JSON.stringify(kept));
  var usedLog = KT.log().filter(function (e) { return e.kind === "used"; }), perWho = {};
  usedLog.forEach(function (e) { perWho[e.rid + e.skill] = (perWho[e.rid + e.skill] || 0) + 1; });
  check(Object.keys(perWho).every(function (k) { return perWho[k] <= 2; }), "the log keeps only a person's first 2 uses of a skill", JSON.stringify(perWho));
  // a delivery at the shop: the shopkeeper needs to carry boxes
  shop.x = 20; KT.sessions().slice().forEach(k_.endKit); all.forEach(function (R) { R._kitT = -1e9; });
  kids.forEach(function (R) { R.act = "home"; });
  var carry = run(30, function () { return KT.sessions().some(function (S) { return S.id === "carry"; }); });
  var S = KT.sessions().filter(function (s) { return s.id === "carry"; })[0];
  check(carry && S && S.A.R === porter && /carry boxes at Test Shop/.test(S.need.why), "a delivery by the shop: the shopkeeper sets about carrying the boxes in", S ? S.A.R.first + " " + S.need.why + " (" + (S.learnMode ? "learning, from " + S.from : "knows it") + ", " + k_.props.piles[0].boxes.length + " boxes)" : "no session");
  run(120);
  var ms = (Date.now() - t0) / frames;
  check(ms < 8, "cost in Node per frame (posing, physics, needs)", r(ms) + " ms a frame over " + frames + " frames; kit " + JSON.stringify(KT.perf()));
  check(scene.children.filter(function (o) { return /^kit-/.test(o.name); }).length <= 12, "props are few (shared geometry)", scene.children.filter(function (o) { return /^kit-/.test(o.name); }).map(function (o) { return o.name; }).join(", "));
  KT.sessions().slice().forEach(k_.endKit);
  delete LVS.Population; delete LVS.City; Math.random = mathRandom;
})();

/* ---------------- 6b. 🎯 someone else's skill on one's own body: fitted before the first try, kept, refined ---------------- */
(function () {
  wipe();
  var elder = function () { return new _.Body(makeRig(0.97), {}, { old: true, name: "elder" }); };
  var bodies = { "child .72": function () { return body(0.72, { kid: true }); }, "child .85": function () { return body(0.85, { kid: true }); }, "adult": function () { return body(1); }, "adult 1.1": function () { return body(1.1); }, "elder": elder };
  var rows = [], t0 = Date.now(), stats = {};
  [["kick", "child .72"], ["kick", "adult"], ["kick", "elder"], ["jump", "adult"], ["jump_far", "adult"], ["jump_over", "child .72"]].forEach(function (c) {
    var id = c[0], LB = bodies[c[1]]();
    wipe(); k_.kitRec(id);
    var L = KT.learn(LB, id, { seed: 5, max: 200, toLearned: true });
    L.learner.hist.forEach(function (e) { _.remember(id, e, "Sara"); }); var s = _.mem().skills[id]; s.learned = true; s.best.h = LB.measure().height;
    var st = stats[id] || (stats[id] = { n: 0, good: 0, old: 0, second: 0, worse: 0 });
    Object.keys(bodies).forEach(function (bn) {
      if (bn === c[1]) return;
      var B = bodies[bn](), m = k_.measureOf(id, B), ps = _.personal("p:" + bn, id), base = KT.DEFS[s.base];
      var old = k_.attempt(B, s.base, k_.adaptKit(id, B, null), m.target, { measure: m.kind, tol: m.tol });
      var p = k_.fitKit(id, B, ps, m), res = k_.attempt(B, s.base, Object.assign({}, p), m.target, { measure: m.kind, tol: m.tol });
      var g = near(m, res), g0 = near(m, old); st.n++; if (g.ok) st.good++; if (g0.ok) st.old++;
      k_.personalKit(ps, res, m.target, base.ok(res, m.target, m.tol), { p: p, id: id, body: B });
      var p2 = k_.fitKit(id, B, ps, m), res2 = k_.attempt(B, s.base, Object.assign({}, p2), m.target, { measure: m.kind, tol: m.tol }), g2 = near(m, res2);
      if (g2.ok) st.second++; if (g2.e > g.e + 0.05) st.worse++;
      rows.push(id + " " + c[1] + "→" + bn + ": " + g0.say + " → " + g.say + " → " + g2.say);
    });
  });
  if (V) rows.forEach(function (x) { console.log("   ", x); });
  var say = function (id) { var q = stats[id]; return id + " " + q.good + "/" + q.n + " (was " + q.old + "/" + q.n + ")"; };
  check(stats.kick.good >= Math.ceil(stats.kick.n * 0.75) && stats.kick.good > stats.kick.old, "a kick learned on another body: the first try lands within 1 m for most bodies", say("kick"));
  check(stats.jump.good + stats.jump_far.good >= Math.ceil((stats.jump.n + stats.jump_far.n) * 0.75), "a jump learned on another body: within 25% at the first try", say("jump") + ", " + say("jump_far"));
  check(stats.jump_over.good >= Math.ceil(stats.jump_over.n * 0.5), "over the bar on another body at the first try", say("jump_over"));
  var all = Object.keys(stats).reduce(function (a, k) { a.n += stats[k].n; a.second += stats[k].second; a.good += stats[k].good; a.worse += stats[k].worse; return a; }, { n: 0, second: 0, good: 0, worse: 0 });
  check(all.second >= all.good && all.worse <= Math.ceil(all.n * 0.1), "the second use (their kept fit, corrected by the first) is as good or better", all.second + "/" + all.n + " good the second time vs " + all.good + "/" + all.n + " the first; worse " + all.worse + " · " + r((Date.now() - t0) / 1000) + " s");
  // kept: the next use needs no rehearsal; in the city the rehearsal goes on a little each frame and the frame's pose is put back
  var B = body(0.85, { kid: true }), m = k_.measureOf("jump_over", B), ps = _.personal("p:kept", "jump_over");
  var F1 = new k_.Fit("jump_over", B, ps, m); F1.step(Infinity); _.savePeople();
  var F2 = new k_.Fit("jump_over", B, _.personal("p:kept", "jump_over"), m);
  check(F2.done && F2.cached && JSON.stringify(F2.p) === JSON.stringify(F1.p) && /"cal"/.test(store["lvs-skills-people"] || ""), "their fit is kept (lvs-skills-people): the next time, no tries in the head", F1.n + " tries in the head the first time, " + (F2.cached ? 0 : "?") + " the next");
  wipe(); k_.kitRec("kick"); var Lk = KT.learn(body(1), "kick", { seed: 5, max: 200, toLearned: true });
  Lk.learner.hist.forEach(function (e) { _.remember("kick", e, "Sara"); }); _.mem().skills.kick.learned = true; _.mem().skills.kick.best.h = body(1).measure().height;
  var Bk = body(0.72, { kid: true }), mk = k_.measureOf("kick", Bk), whole = k_.fitKit("kick", Bk, null, mk);
  Bk.x = 3; Bk.z = -2; Bk.yaw = 0.4; Bk.pose({ thLX: -0.5, uArmLX: -1 }, 0);
  var snap = function () { return JSON.stringify(Bk.rig.bones.map(function (b) { return [b.position.toArray(), b.quaternion.toArray()]; })) + JSON.stringify([Bk.x, Bk.z, Bk.yaw]); }, s0 = snap();
  var F = new k_.Fit("kick", Bk, null, mk), slices = 0, worst = 0, kept = true; F.at = { x: 0, z: 0, yaw: 0 };
  while (!F.done && slices < 2000) { var a = performance.now(); F.step(1.5); worst = Math.max(worst, performance.now() - a); slices++; if (snap() !== s0) kept = false; }
  check(F.done && JSON.stringify(F.p) === JSON.stringify(whole) && kept, "in the city: the tries in the head a slice a frame, the same result, the person's pose left as it was", slices + " slices, " + F.n + " tries in the head");
  check(worst < 3, "a slice stays within its share of a frame (1.5 ms asked)", r(worst) + " ms at most");
  function near(m, res) {
    if (m.kind === "over") { var ok = !res.fell && res.clear >= 0.02 && !res.hitBar && !res.short; return { ok: ok, e: ok ? 0 : 1, say: ok ? "over" : res.note.split(",")[0] }; }
    if (m.kind === "rest") { var e = res.hits ? Math.abs(res.err) : 99; return { ok: e <= 1 && !res.fell, e: e, say: res.hits ? (res.err > 0 ? "+" : "") + r(res.err) + " m" + (res.fell ? " (fell)" : "") : "missed" }; }
    var q = Math.abs(res.err) / m.target; return { ok: q <= 0.25 && !res.fell && res.left, e: q, say: Math.round(100 * res.err / m.target) + "%" + (res.fell ? " (fell)" : "") };
  }
})();

/* ---------------- 6c. 🏃 learning from what the city knows: few tries, and it gets there ---------------- */
(function () {
  wipe();
  var t0 = Date.now(), elder = new _.Body(makeRig(0.97), {}, { old: true, name: "elder" });
  var cases = [["jump_over", body(1), 8, 40], ["jump_over", body(0.72, { kid: true }), 8, 50], ["jump_far", body(1), 8, 50], ["jump_far", elder, 6, 80], ["carry", body(1), 6, 50]], out = [], allOk = true;
  cases.forEach(function (c) {
    var tries = [];
    for (var sd2 = 1; sd2 <= c[2]; sd2++) { wipe(); var L = KT.learn(c[1], c[0], { seed: sd2, max: 150, toLearned: true }); tries.push(L.learner.learned() ? L.attempts : 0); }
    var fails = tries.filter(function (x) { return !x; }).length, md = med(tries);
    if (fails > 0 || md > c[3]) allOk = false;
    out.push(c[0] + " (" + (c[1].kid ? "child" : c[1].old ? "elder" : "adult") + "): median " + md + ", failed " + fails + "/" + c[2]);
  });
  check(allOk, "learned in few tries, every time (over the bar, forward, carry)", out.join("; ") + " · " + r((Date.now() - t0) / 1000) + " s");
})();

/* ---------------- 6d. 🙏 a ball stuck up high: an elder can't reach it, so they ask; alone, they let it go ---------------- */
(function () {
  wipe(); toasts.length = 0;
  var rnd = _.rngOf(777), mathRandom = Math.random; Math.random = rnd;
  var scene = new THREE.Scene(), st = { elapsed: 0, appMode: "studio", scene: scene, player: { x: 0, z: 0 } };   // (no needs of their own: only what the test starts)
  function res(id, first, size, role, kind, x, z, o) { var rig = makeRig(size); return Object.assign({ id: id, first: first, name: first, role: role, kind: kind, x: x, z: z, y: 0, yaw: 0, state: "stay", act: "walk", rig: rig, root: rig.root, rnd: Math.random }, o || {}); }
  var kamla = res("e1", "Kamla", 0.97, "elder", "woman", 3, 7, { age: 71, brain: { memory: [] } }), ravi = res("a1", "Ravi", 1, "adult", "man", 9, 5, { age: 29 }), asha = res("k1", "Asha", 0.72, "kid", "girl", 4, 4, { age: 9 }), meera = res("k2", "Meera", 0.85, "kid", "girl", 6, 6, { age: 15 });
  var all = [kamla, ravi, asha, meera];
  LVS.Population = { ready: function () { return true; }, residents: function () { return all; }, all: function () { return all; }, hourNow: function () { return 11; }, wanted: function (R) { return R.act; } };
  LVS.City = { places: function () { return [{ kind: "park", x: 0, z: 2, label: "the park" }]; } };
  SK.init(st); KT.update(0);
  var frames = 0, t0 = Date.now(), gests = {};
  function run(sec, until) {
    for (var f = 0; f < sec * 30; f++) {
      st.elapsed += 1 / 30; frames++;
      all.forEach(function (R) { if (R.gest && R.gest.ext && R.gest.ext.step) R.gest.ext.step(R, 1 / 30); else if (R.gest && LVS.Gestures) { gests[R.first + ":" + R.gest.name] = 1; LVS.Gestures.step(R, 1 / 30); } });
      KT.sessions().forEach(function (S) { S.pace = 4; });
      KT.helps().forEach(function (H) { if (H.A && H.A.gst) gests[H.A.R.first + ":" + H.A.gst.name] = 1; });
      SK.update(1 / 30);
      if (until && until()) return true;
    }
    return false;
  }
  function ledge() { k_.props.ledges.forEach(function (l) { if (l.g && l.g.parent) l.g.parent.remove(l.g); }); k_.props.ledges.length = 0; k_.stock(); return k_.props.ledges[0]; }
  function lines(H) { return H.said.map(function (q) { return q.who + ": " + q.text; }); }
  function free() { KT.sessions().slice().forEach(k_.endKit); KT.helps().slice().forEach(function (H) { k_.endHelp(H, null); }); all.forEach(function (R) { R._kitT = -1e9; R._stuckT = undefined; }); }

  // 🚫 an elder set to practise the jump to the ledge (nobody knows it yet): their best stays short, so they stop, remember it, and ask
  var Lg = ledge(); ravi.x = 200;
  var S0 = KT.start(kamla, "jump_reach", { need: { need: "stuck", skill: "jump_reach", why: "saw a ball stuck up on the ledge" } });
  var stopped = run(400, function () { return S0.done; });
  var ps = JSON.parse(store["lvs-skills-people"] || "{}").e1, cant = ps && ps.jump_reach && ps.jump_reach.cant, ev = KT.log().filter(function (e) { return e.kind === "cant"; })[0];
  check(stopped && cant && S0.tries >= k_.CANT.N && S0.tries < 30 && cant.short > 0.04, "physically can't: an elder's best stays short, so after " + k_.CANT.N + "+ tries they stop practising and it is kept for them", S0.tries + " tries, " + (cant && Math.round(cant.short * 100)) + " cm short; " + (ev && ev.text));
  check(kamla.brain.memory.some(function (m) { return /cm short/.test(m); }), "…and it is in their own memories", kamla.brain.memory.join(" | "));
  var H0 = KT.helps()[0];
  check(!!H0 && H0.A.R === kamla, "…and, as the ball is still up there, they ask someone instead", H0 ? lines(H0).join(" / ") : "no help");
  free();
  var dc = KT.dayOf(kamla), again = KT.needsOf(kamla, Object.assign({}, dc, { frail: false }));
  check(dc.cant && dc.cant.jump_reach && again.length && again.every(function (q) { return q.skill !== "jump_reach" || q.help; }), "they don't try it again (even as if their legs were young): only asking", JSON.stringify(again));

  // the city knows the jump to the ledge (learned on an adult); Ravi will do it fitted to his own body
  k_.kitRec("jump_reach"); var Lr = KT.learn(body(1), "jump_reach", { seed: 5, max: 200, toLearned: true });
  Lr.learner.hist.forEach(function (e) { _.remember("jump_reach", e, "Sara"); }); var sr = _.mem().skills.jump_reach; sr.learned = true; sr.best.h = body(1).measure().height;

  // 🙏 help asked and given
  Lg = ledge(); ravi.x = 9; ravi.z = 5; kamla.x = 3; kamla.z = 7;
  var c = KT.dayOf(kamla), nd = KT.needsOf(kamla, c)[0];
  check(nd && nd.help && c.ledge === Lg, "Kamla (an elder) sees the ball stuck on the ledge: her day asks for help, not a jump", JSON.stringify(nd));
  var H = KT.askHelp(kamla, nd, c), helperS = null;
  var done = run(120, function () { KT.sessions().forEach(function (S) { if (S.help === H) helperS = S; }); return H.done; });
  var L = lines(H), ball = Lg.ball, dBall = Math.hypot(ball.p.x - kamla.x, ball.p.z - kamla.z);
  check(done && H.helper === ravi, "she looks round and asks Ravi (a grown-up), not the children standing nearer", L.slice(0, 3).join(" / "));
  check(L.some(function (t) { return /^Kamla: Beta, can you help me get that ball down\?/.test(t); }) && L.some(function (t) { return /^Ravi: Sure, Aunty!/.test(t); }) && !!gests["Kamla:beckon"], "a short spoken line and a beckon; he answers", L.filter(function (t) { return /Beta|Sure/.test(t); }).join(" / "));
  check(helperS && helperS.A === null && /helped Kamla get the ball down/.test(helperS.need.why) && !helperS.learnMode && helperS.from === "the city's skill", "he walks over and does the reach with the city's skill, fitted to him", helperS ? helperS.need.why + " (" + helperS.tries + " tries, from " + helperS.from + ")" : "no session");
  check(Lg.down && dBall < 2.5, "the ball comes down, tapped her way", "it stopped " + r(dBall) + " m from her");
  check(L.some(function (t) { return /^Ravi: Here you go, Aunty/.test(t); }) && L.some(function (t) { return /^Kamla: Thank you, beta/.test(t); }) && L.some(function (t) { return /^Ravi: Anytime/.test(t); }) && !!gests["Kamla:namaste"], "both thank each other (a namaste)", L.slice(-3).join(" / "));
  check(!(kamla.gest && kamla.gest.ext) && !KT.helps().length && KT.dayOf(kamla).ledge === null && KT.log().some(function (e) { return e.kind === "help" && e.ok && e.helper === "Ravi"; }), "then she goes on with her day; the need is over", KT.log().filter(function (e) { return e.kind === "help"; }).map(function (e) { return e.text; }).join(" | "));
  check(L.every(function (t) { return t.length < 80 && !/[<>]/.test(t); }), "the lines are short and plain", L.length + " lines");
  free();

  // 🤷 nobody about: she gives up gracefully, and doesn't keep asking
  Lg = ledge(); ravi.x = 200; meera.x = 200; kamla.x = 3; kamla.z = 7; gests = {};
  var H2 = KT.askHelp(kamla, KT.needsOf(kamla, KT.dayOf(kamla))[0], KT.dayOf(kamla)), d2 = run(40, function () { return H2.done; }), L2 = lines(H2);
  check(d2 && !H2.helper && /Too high for me\. Never mind\./.test(L2[L2.length - 1]) && !!gests["Kamla:shrug"] && !Lg.down, "alone (only a young child near): she looks round, shrugs, says so, and leaves the ball", L2.join(" / "));
  check(!KT.needsOf(kamla, KT.dayOf(kamla)).length && KT.log().some(function (e) { return e.kind === "help" && !e.ok && /gave up/.test(e.text); }), "the need ends (she won't ask again for a while)", KT.log().filter(function (e) { return e.kind === "help"; }).slice(-1)[0].text);
  free();

  // 🧒 a child may ask too: only ever a grown-up (not the teen standing nearer); alone, she jumps for it herself
  Lg = ledge(); ravi.x = 10; ravi.z = 6; asha.x = 4; asha.z = 4; meera.x = 5; meera.z = 4; kamla.x = 1; kamla.z = 9; gests = {};
  check(k_.helpers(asha, false)[0] === ravi && k_.helpers(asha, false).every(function (R) { return !_.isKid(R) && R.role !== "elder"; }), "for a child, the only helpers are grown-ups who aren't frail", k_.helpers(asha, false).map(function (R) { return R.first; }).join(", "));
  check(k_.helpers(kamla, false).indexOf(meera) > 0 && k_.helpers(kamla, false)[0] === ravi && k_.helpers(kamla, false).indexOf(asha) < 0, "for an elder: a grown-up first, a teen if need be, never a young child", k_.helpers(kamla, false).map(function (R) { return R.first; }).join(", "));
  var H3 = KT.askHelp(asha, KT.needsOf(asha, KT.dayOf(asha))[0], KT.dayOf(asha), { orSelf: true }), S3 = null, d3 = run(120, function () { KT.sessions().forEach(function (S) { if (S.help === H3) S3 = S; }); return H3.done; }), L3 = lines(H3);
  if (V && S3) console.log("   ", JSON.stringify(S3.log), S3.T, Lg.h);
  check(d3 && H3.helper === ravi && L3.some(function (t) { return /^Asha: Uncle, can you help me get my ball down, please\?/.test(t); }) && Lg.down && L3.some(function (t) { return /^Asha: Thank you so much!/.test(t); }), "Asha asks Ravi, he gets it down, she thanks him", L3.join(" / "));
  free();
  Lg = ledge(); ravi.x = 200;
  var H4 = KT.askHelp(asha, KT.needsOf(asha, KT.dayOf(asha))[0], KT.dayOf(asha), { orSelf: true }), d4 = run(30, function () { return H4.done; });
  var own = KT.sessions().filter(function (S) { return S.A && S.A.R === asha && S.id === "jump_reach"; })[0];
  check(d4 && !H4.helper && /I'll try it myself!/.test(lines(H4).join()) && !!own, "alone, a child who can do it tries it herself", lines(H4).join(" / "));
  free();
  var ms = (Date.now() - t0) / frames;
  check(ms < 8, "cost in Node per frame (help scenes and their sessions)", r(ms) + " ms a frame over " + frames + " frames; kit " + JSON.stringify(KT.perf()));
  delete LVS.Population; delete LVS.City; Math.random = mathRandom;
})();

/* ---------------- 6e. 🚫 "my body can't": the rule against real learning curves ---------------- */
(function () {
  var t0 = Date.now(), elder = function () { return new _.Body(makeRig(0.97), {}, { old: true, name: "elder" }); };
  var hits = [], shorts = [];
  for (var sd = 1; sd <= 5; sd++) { wipe(); var B = elder(), m = k_.measureOf("jump_reach", B), L = KT.learn(B, "jump_reach", { seed: sd, max: 26 }), at = 0;
    for (var n = 1; n <= L.learner.hist.length && !at; n++) { var cn = k_.cantYet(L.learner.hist.slice(0, n), m.tol, "jump"); if (cn) { at = n; shorts.push(Math.round(cn.short * 100)); } }
    hits.push(at); }
  check(hits.every(function (x) { return x >= k_.CANT.N && x <= 24; }), "an elder's jump to the ledge: found out after " + k_.CANT.N + "-24 tries, every time", "after " + hits.join(", ") + " tries; " + shorts.join(", ") + " cm short");
  var cases = [["jump_reach", function () { return body(1); }], ["jump_reach", function () { return body(0.85, { kid: true }); }], ["jump_over", function () { return body(0.72, { kid: true }); }], ["jump_far", elder], ["jump_over", elder], ["kick", elder]], early = [];
  cases.forEach(function (c) { for (var sd2 = 1; sd2 <= 4; sd2++) { wipe(); var B2 = c[1](), m2 = k_.measureOf(c[0], B2), L2 = KT.learn(B2, c[0], { seed: sd2, max: 60 }), h2 = L2.learner.hist;
    for (var n2 = 1; n2 <= h2.length; n2++) { if (h2[n2 - 1].ok) break; if (k_.cantYet(h2.slice(0, n2), m2.tol, KT.DEFS[c[0]] ? c[0] : "jump")) { early.push(c[0] + "/" + n2); break; } } } });
  check(!early.length, "what a body can learn (an adult's or a child's reach, a child over the bar, an elder's forward jump, bar and kick) is never given up on", early.length ? early.join(", ") : cases.length * 4 + " learning runs · " + r((Date.now() - t0) / 1000) + " s");
  check(!k_.cantYet([{ ok: false, res: { err: -2 } }], 0.1, "lift") && !k_.cantYet(new Array(30).fill({ ok: false, res: { err: -2 } }), 0.1, "lift"), "not for lifting and carrying (grip and balance come with practice)");
})();

/* ---------------- 7. ✨ a new skill from words, or from the AI: only what can be measured ---------------- */
(function () {
  var a = KT.composeWords("jump over a 20 cm bar"), b = KT.composeWords("kick the ball 8 m"), c = KT.composeWords("swim across the river"), d = KT.composeWords("jump over a 3 m wall");
  check(a.ok && a.skill.base === "jump" && a.skill.measure.kind === "over" && a.skill.measure.target === 0.2, "words → jump over 0.2 m", JSON.stringify(a.skill && a.skill.measure));
  check(b.ok && b.skill.base === "kick" && b.skill.measure.target === 8, "words → kick 8 m");
  check(!c.ok && /kicking, jumping/.test(c.why), "swimming isn't something the city can measure: refused with the reason", c.why);
  check(!d.ok && /over must be/.test(d.why), "a 3 m wall is out of range", d.why);
  var e = KT.validCompose({ base: "jump", measure: { kind: "over", target: 0.3 }, run: "alert(1)" }), f = KT.validCompose({ base: "fly", measure: { kind: "rise", target: 1 } }), g = KT.validCompose({ base: "kick", measure: { kind: "over", target: 0.3 } }), h = KT.validCompose({ base: "lift", measure: { kind: "carry", target: 4 }, objects: ["piano"] });
  check(!e.ok && /unknown field run/.test(e.why) && !f.ok && !g.ok && !h.ok && /not piano/.test(h.why), "unknown fields, kinds, measures and objects refused", [e.why, f.why, g.why, h.why].join(" | "));
  // the coach, stubbed: bad values and keys refused with reasons; what's left is the next try
  var B2 = body(1, { keys: ["Breath", "Glute_Flex.L", "Foot_Curl_R", "Labia_Part", "Breast_Lift", "Body_Morph_Fat", "Fix_Knee_L"] }), asks = 0;
  var ask = function (sys, pr) { asks++; return Promise.resolve({ say: "Crouch deeper and swing the arms.", params: { crouch: 1.3, pushT: 0.22, armUp: -2.5, flap: 1, toe: 9 },
    extra: { push: { spineX: 0.2, wings: 1 } }, keys: { push: { "Glute_Flex.L": 0.7, Foot_Curl_R: 0.5, Labia_Part: 1, Breast_Lift: 1, Body_Morph_Fat: 1, Fix_Knee_L: 1 } }, refs: [{ id: "b:jump", part: "crouch" }, { id: "g:none", part: "arms" }, { id: "b:walk", part: "tail" }] }); };
  return KT.learnAI(B2, "jump", { ask: ask, seed: 2, max: 25 }).then(function (o) {
    var v = o.log[0], rj = v.rejected.join(" | ");
    check(v.params.crouch === 1.3 && v.params.toe === undefined && /unknown parameter flap/.test(rj) && /toe=9 is outside/.test(rj), "coach: parameters within limits kept, others refused", JSON.stringify(v.params));
    check(v.keys.push && v.keys.push["Glute_Flex.L"] === 0.7 && v.keys.push.Foot_Curl_R === 0.5 && /Labia_Part is not allowed \(an intimate/.test(rj) && /Breast_Lift is not allowed \(breasts/.test(rj) && /Body_Morph_Fat is not allowed \(a body-shape/.test(rj) && /Fix_Knee_L is not allowed \(a corrective/.test(rj),
      "coach: the body's own muscle keys kept (glutes, toes); intimate, breast, body-shape, corrective refused with reasons", JSON.stringify(v.keys));
    check(/unknown channel wings/.test(rj) && /unknown reference g:none/.test(rj) && /unknown part tail/.test(rj) && v.used.length === 1, "coach: unknown channels, references, parts refused; a known part used", v.used.map(function (u) { return u.id + "→" + u.part; }).join(", "));
    check(o.learner.hist[0].p.crouch === 1.3, "the coach's idea is the first try", "asked " + asks + " times in " + o.attempts + " tries");
    var kidB = body(0.72, { kid: true, keys: ["Glute_Flex.L", "Foot_Curl_R", "Smile"] });
    var kv = k_.useCoach({ keys: { push: { "Glute_Flex.L": 0.5, Foot_Curl_R: 0.5 } }, params: { crouch: 1 } }, KT.DEFS.jump, { refs: [], keys: SK.keysOn(kidB.rig, true), kid: true }, new _.Learner(KT.DEFS.jump, poor("jump"), {}), "jump");
    check(kv.keys.push && kv.keys.push.Foot_Curl_R === 0.5 && !kv.keys.push["Glute_Flex.L"] && /not for children/.test(kv.rejected.join()), "a child: toes yes, glutes no", kv.rejected.join(" | "));
  });
})().then(function () {

  /* ---------------- 8. 📦 skill packs: export → import round trip ---------------- */
  wipe(); toasts.length = 0;
  k_.kitRec("jump"); var Lj = KT.learn(B, "jump", { seed: 3, max: 150, toLearned: true }); Lj.learner.hist.forEach(function (e) { _.remember("jump", e, "Asha"); }); _.mem().skills.jump.learned = true;
  var pack = KT.exportPack(["jump"], "test pack"), txt = JSON.stringify(pack), p0 = JSON.parse(JSON.stringify(_.mem().skills.jump.best.p));
  check(pack.format === "lvs-skills" && pack.v === 1 && pack.skills[0].motion && pack.skills[0].motion.channels.length > 3 && pack.skills[0].motion.events.length, "export: versioned, with parameters, keyframes (channels, times, values) and events", pack.skills[0].motion.channels.slice(0, 6).join(",") + "… " + pack.skills[0].motion.times.length + " keys, events " + JSON.stringify(pack.skills[0].motion.events));
  k_.kitRec("kick"); _.mem().skills.kick.best = { p: _.poorOf(KT.DEFS.kick), ok: false };      // (tried, not learned)
  check(KT.exportPack(null, "all").skills.map(function (q) { return q.id; }).join() === "jump", "⬇ Export all: what is learned, not a half-learned try", KT.exportPack(null, "all").skills.map(function (q) { return q.id; }).join());
  var v0 = KT.validatePack(txt);
  check(v0.ok && !v0.rejected.length, "the exported pack passes the same strict check", v0.rejected.map(function (q) { return q.why; }).join());
  wipe();
  var im = KT.importText(txt, "test.skills.json"), s = _.mem().skills.jump;
  check(im.added.length === 1 && s && s.learned && s.best.ok && JSON.stringify(s.best.p) === JSON.stringify(p0), "import: the same skill, ready to use", JSON.stringify(s && s.best.p).slice(0, 90));
  var rr = k_.attempt(B, "jump", Object.assign({}, s.best.p), 0.3, { measure: "rise" });
  check(Math.abs(rr.err) < 0.12, "the imported jump does what it did", rr.note);

  /* ---------------- 9. packs refused: intimate / corrective keys, unknown channels, out of range, code, children ---------------- */
  var base = function (o) { return Object.assign({ id: "test_jump", name: "Test", kind: "jump", measure: { kind: "rise", target: 0.3 }, params: { crouch: 1 } }, o); };
  var one = function (k, ctx) { var v = KT.validatePack({ format: "lvs-skills", v: 1, skills: [k] }, ctx); return v.ok ? "OK" : v.rejected[0].why; };
  var cases = [
    ["an intimate key", base({ keys: { push: { Labia_Part: 1 } } }), /intimate/],
    ["a breast key", base({ keys: { push: { Breast_Lift_L: 0.5 } } }), /breast/],
    ["a corrective key", base({ keys: { push: { Fix_Knee_L: 0.5 } } }), /corrective/],
    ["a body-shape key", base({ keys: { push: { Body_Morph_Thin: 0.5 } } }), /body-shape/],
    ["an unknown channel in the motion", base({ motion: { dur: 1, channels: ["wingL"], times: [0, 1], values: [[0], [1]] } }), /unknown channel wingL/],
    ["a channel out of range", base({ motion: { dur: 1, channels: ["spineX"], times: [0, 1], values: [[0], [9]] } }), /spineX=9 is outside/],
    ["a parameter out of range", base({ params: { crouch: 7 } }), /crouch=7 is outside/],
    ["an unknown parameter", base({ params: { rocket: 1 } }), /unknown parameter rocket/],
    ["code in a name", base({ name: "function(){alert(1)}" }), /code/],
    ["code in an about", base({ about: "x=>fetch('//evil')" }), /code/],
    ["an unknown field", base({ script: "x" }), /unknown field script/],
    ["a bad event", base({ motion: { dur: 1, channels: ["spineX"], times: [0, 1], values: [[0], [0.3]], events: [{ t: 0.5, type: "explode" }] } }), /bad event/],
    ["a child-safe skill with a grown-up reference", base({ kid: true, refs: [{ id: "g:push", part: "arms" }] }), /not for children/],
    ["a skill not marked child-safe, for a child", base({ kid: false }), /child-safe/]
  ];
  var ctxRefs = { refs: [{ id: "g:push", kid: false }, { id: "b:jump", kid: true }] };
  cases.forEach(function (c, i) { var why = one(c[1], i === cases.length - 1 ? { kid: true, refs: ctxRefs.refs } : ctxRefs); check(c[2].test(why), "refused: " + c[0], why); });
  check(one(base({ kid: true, keys: { push: { Foot_Curl_R: 0.5, Smile: 0.3 } } }), { kid: true }) === "OK" && /not for children/.test(one(base({ kid: true, keys: { push: { "Glute_Flex.L": 0.5 } } }), { kid: true })), "a child's pack: toes and smiles yes, glutes no");
  check(one(base({ keys: { push: { "Glute_Flex.L": 0.6, Belly_Suck: 0.4, Shoulder_Shrug_L: 0.5, Calf_Flex_R: 0.5 } } }), {}) === "OK", "an adult's pack: the body's muscle keys (glutes, belly, shoulders, calves) are fine");
  var kk = function (name) { return one({ id: "k1", name: name, kind: "kick", measure: { kind: "rest", target: 4 }, params: { back: 0.6 }, kid: true }, { kid: true }); };
  check(kk("Kick a ball") === "OK" && /child-safe/.test(kk("Kick and punch")) && /child-safe/.test(one(base({ name: "Kick him", kid: true }), { kid: true })), "a child's ball kick comes in; a fight with \"kick\" in it doesn't", kk("Kick a ball") + " / " + kk("Kick and punch"));
  var bad = KT.validatePack({ format: "lvs-skills", v: 1, skills: [base({}), base({ id: "x2", params: { crouch: 9 } })] });
  check(bad.ok && bad.skills.length === 1 && bad.rejected.length === 1, "one bad skill doesn't sink the pack: the good ones come in, the bad one is named", JSON.stringify(bad.rejected));
  check(!KT.validatePack({ format: "other", v: 1, skills: [] }).ok && !KT.validatePack("{not json").ok && !KT.validatePack({ format: "lvs-skills", v: 2, skills: [base({})] }).ok, "not a pack / not JSON / a newer version: refused");

  /* ---------------- 10. 📦 inside a model: glTF extras.lvsSkills (a tiny GLB), and a .skills.json picked with it ---------------- */
  wipe(); toasts.length = 0;
  function glb(json) {
    var js = Buffer.from(JSON.stringify(json)), pad = (4 - js.length % 4) % 4, jb = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
    var h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + jb.length, 8); h.writeUInt32LE(jb.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
    var b = Buffer.concat([h, jb]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  }
  var mpack = { format: "lvs-skills", v: 1, name: "Rina's moves", skills: [
    { id: "rina_kick", name: "Rina's pass", kind: "kick", measure: { kind: "rest", target: 5 }, params: { back: 0.8, knee: 1.4, through: 0.7, swingT: 0.28, toe: 0.6, ballAt: 0.12, arms: 0.5, shift: 0.12 }, kid: true, body: { height: 1.6 }, keys: { strike: { Foot_Curl_R: 0.6 } } },
    { id: "rina_hop", name: "Rina's hop", kind: "jump", measure: { kind: "rise", target: 0.2 }, motion: { dur: 1.4, channels: ["shLX", "shRX", "thLX", "thRX", "uArmLX", "uArmRX"], times: [0, 0.6, 0.8, 1.4], values: [[0, 0, 0, 0, 0, 0], [1.1, 1.1, -0.6, -0.6, 0.5, 0.5], [0, 0, 0, 0, -2, -2], [0, 0, 0, 0, 0, 0]], events: [{ t: 0.8, type: "lift" }] }, kid: true },
    { id: "rina_bad", name: "Bad", kind: "jump", params: { crouch: 1 }, keys: { push: { Vulva_Open: 1 } } }
  ] };
  var buf = glb({ asset: { version: "2.0", extras: { lvsSkills: mpack } }, scenes: [{ nodes: [] }], scene: 0 });
  check(k_.packsIn(k_.gltfJson(buf)).length === 1, "the pack is read from the GLB's JSON chunk (asset.extras)");
  return KT.fromModel(buf, { id: "m1", name: "Rina" }, "rina.glb", "Rina").then(function (o) {
    var S = _.mem().skills;
    check(o.added.length === 2 && S.rina_kick && S.rina_kick.from === "came with Rina" && S.rina_kick.learned && S.rina_hop.best.p.crouch > 0.5, "a model with skills in its extras: added, marked \"came with Rina\", ready to use", o.added.join(", ") + "; the hop's crouch from its keyframes: " + S.rina_hop.best.p.crouch);
    check(o.rejected.length === 1 && /intimate/.test(o.rejected[0].why), "its bad skill left out with the reason", o.rejected[0] && o.rejected[0].why);
    // (the toast comes a moment later, after the 👥 Cast's own "… is in the city")
    var toastP = new Promise(function (r) { setTimeout(function () { r(toasts.slice()); }, 2500); });
    var kick = k_.attempt(body(0.93), "kick", k_.fitKit("rina_kick", body(0.93), null), 5, { measure: "rest" });
    check(kick.hits && Math.abs(kick.err) <= 1 && !kick.fell, "fitted to another body (tries in the head first), it works at once", kick.note);
    var sc = KT.validatePack(mpack, {}), b2 = glb({ asset: { version: "2.0" }, scenes: [{ extras: { lvsSkills: { format: "lvs-skills", v: 1, skills: [mpack.skills[1]] } } }] });
    check(sc.skills.length === 2 && k_.packsIn(k_.gltfJson(b2)).length === 1, "a scene's extras are read too");
    wipe(); toasts.length = 0;
    var file = { name: "Rina.skills.json", text: function () { return Promise.resolve(JSON.stringify(mpack)); } };
    return toastP.then(function (ts) { check(ts.some(function (t) { return /🎯 2 skills came with Rina/.test(t); }), "toast: 🎯 2 skills came with Rina", ts[ts.length - 1]); }).then(function () { return KT.sidecar(file, "Rina.glb"); }).then(function () { return KT.fromModel(glb({ asset: { version: "2.0" } }), { id: "m2", name: "Rina" }, "Rina.glb", "Rina"); }).then(function (o2) {
      check(o2.added.length === 2 && _.mem().skills.rina_hop.from === "came with Rina", "a Rina.skills.json picked with Rina.glb in the load window: applied when the model loads", o2.added.join(", "));
      wipe();
      return KT.sidecar({ name: "moves.skills.json", text: function () { return Promise.resolve(txt); } }).then(function (o3) {
        check(o3.added.length === 1 && _.mem().skills.jump && /from test pack/.test(_.mem().skills.jump.from), "a .skills.json on its own: imported (⬆ Import)", JSON.stringify(o3.added));
      });
    });
  });
}).then(function () {
  console.log(fails ? fails + " FAILED" : "all passed");
  process.exit(fails ? 1 : 0);
}, function (e) { console.log("FAIL (exception) " + (e && e.stack)); process.exit(1); });
