/* 🚗 The road side of the BUILT game, at home and in a real place: a crash leaves a dent, a garage takes it out again, the
   108 ambulance fetches somebody run down and puts them on the ward, and in Colaba a car knocks a grown-up over (they get
   up again and go on with their day) but never a child.
     SMOKE_URL=http://localhost:4173/ node tests/roads.test.cjs [folder for pictures] [colaba]
   The game runs by the test's own clock (20 frames a second of game time), as in tests/locals.test.cjs. */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/", DIR = process.argv[2];
let bad = 0; const ok = (v, t, x) => { if (!v) bad++; console.log((v ? "  ok   " : "  FAIL ") + t + (x === undefined ? "" : "   " + JSON.stringify(x).slice(0, 900))); };

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const page = await (await b.newContext({ viewport: DIR ? { width: 1280, height: 720 } : { width: 320, height: 200 }, serviceWorkers: "block" })).newPage(), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.setDefaultTimeout(1500000);
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => { if (window._hand) { window._cb = f; return 0; } return raf(f); }; });
  await page.goto(URL); await page.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady);
  await page.evaluate(() => { if (LVS.Online && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("medium"); enterViceCity(); });
  await page.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready() && LVS.Population.ready() && LVS.Population.all().every(R => R.root));
  await page.evaluate(async () => {
    const T = window.T = {}, st = LVS.State.state; T.real = st.renderer.render.bind(st.renderer); T.fake = (s, c) => c.updateMatrixWorld(); st.renderer.render = T.fake; T.wait = ms => new Promise(r => setTimeout(r, ms));
    window._hand = true; while (!window._cb) await T.wait(20); T.now = performance.now();
    T.one = () => { const f = window._cb; window._cb = null; T.now += 50; f(T.now); };
    T.go = async (n, each) => { const F = Math.round(n * 20); for (let i = 0; i < F; i++) { T.one(); if (each && each(i) === false) return i / 20; if (i % 8 === 7) await T.wait(0); } return n; };
    // a picture from a place of our own: the camera is set just before the drawing
    T.look = (c, t) => { st.renderer.render = (s, cam) => { cam.position.set(...c); cam.lookAt(...t); cam.updateMatrixWorld(true); T.real(s, cam); }; T.one(); T.one(); st.renderer.render = T.fake; };
    T.into = async c => { const p = st.player, m = c.mesh.position; p.inVehicle = null; p.x = m.x + 1.6; p.z = m.z; p.y = LVS.Physics.groundY(p.x, p.z); LVS.Vehicles.toggleEnterExit(st); return p.inVehicle === c; };
    T.out = () => { if (st.player.inVehicle) LVS.Vehicles.toggleEnterExit(st); };
    T.put = (c, x, z, yaw) => { c.mesh.position.x = x; c.mesh.position.z = z; c.yaw = yaw; c.mesh.rotation.y = yaw; c.speed = 0; c.slide = 0; c.kick = null; };
    // full speed at whatever is ahead, until it is hit or n seconds are over
    T.ram = async (c, v, n, done) => { st.keys.KeyW = true; c.speed = v; const t = await T.go(n, () => !done()); st.keys.KeyW = false; return t; };
  });
  const play = (f, a) => page.evaluate(f, a), pic = async (n, c, t) => { if (!DIR) return; await play(([c, t]) => T.look(c, t), [c, t]); await page.screenshot({ path: DIR + "/" + n + ".png" }); };

  let r; if (process.argv[3] !== "colaba") {      // (the third word "colaba": only that part)
  console.log("a crash");
  r = await play(async () => {
    const st = LVS.State.state, G = LVS.Garage.list()[0], own = st.cars.filter(c => c.enterable && !c.traffic && !c.auto && !c.sunk && c.mesh.userData.vehicle && c.mesh.userData.vehicle.kind === "car" && c.mesh.visible), A = own[0], B = own[1], o = { cars: own.length }; T.A = A; T.B = B; o.in = await T.into(A);
    T.put(B, -35, 118, 0); T.put(A, -35, 104, 0); st.cars.forEach(c => { if (c !== A && c !== B && Math.abs(c.mesh.position.x + 35) < 3 && c.mesh.position.z > 90 && c.mesh.position.z < 130) c.mesh.position.z += 60; }); o.names = [A.desc, B.desc]; const n0 = (A.dents || []).length; o.t = await T.ram(A, 16, 4, () => (A.dents || []).length > n0); await T.go(1.5); st.keys.Space = false;
    o.a = (A.dents || []).length; o.b = (B.dents || []).length; o.damage = [A.damage, B.damage]; const p = A.mesh.position; o.p = [p.x, p.y, p.z]; o.yaw = A.yaw; return o;
  });
  ok(r.in && r.cars > 1, "in a car of the street", { cars: r.cars, names: r.names }); ok(r.a > 0 && r.b > 0, "both cars are dented", { dents: [r.a, r.b], damage: r.damage, after: r.t });
  await pic("crash", [r.p[0] - 5.5, r.p[1] + 1.9, r.p[2] + 6.5], [r.p[0], r.p[1] + 0.6, r.p[2] + 1.6]);

  console.log("a repair");
  r = await play(async () => {
    const st = LVS.State.state, G = LVS.Garage.list()[0], A = T.A, bay = LVS.Garage.W(G, G.bay[0], G.bay[1]), o = {}; LVS.Population.clock.min = 11 * 60; T.put(A, bay.x, bay.z, G.rot * Math.PI / 2 + Math.PI); T.out(); const q = LVS.Garage.W(G, G.bay[0] + 1.6, G.bay[1] + 3); st.player.x = q.x; st.player.z = q.z; await T.go(1);
    const w = LVS.Garage.offer(st.player), m0 = LVS.Civic.money ? LVS.Civic.money() : null; o.label = w && w.label; if (!w) return o; w.act(); o.jobs = LVS.Garage.jobs().length; const j = LVS.Garage.jobs()[0]; o.who = j && j.R && j.R.name; o.dents0 = A.dents.length; await T.go(40, () => !(j.at && j.w > 0.8)); o.m = m0; o.p = [A.mesh.position.x, A.mesh.position.y, A.mesh.position.z]; o.at = j.at; o.R = j.R && [j.R.x, j.R.z]; return o;
  });
  ok(r.label && r.who && r.at, "a mechanic comes to the car and hammers", { label: r.label, who: r.who, dents: r.dents0 });
  if (r.R) { const dx = r.R[0] - r.p[0], dz = r.R[1] - r.p[2], d = Math.hypot(dx, dz) || 1, k = 3.6; await pic("repair", [r.R[0] + dx / d * 1.2 - dz / d * k, 1.9, r.R[1] + dz / d * 1.2 + dx / d * k], [r.p[0] * 0.4 + r.R[0] * 0.6, 0.9, r.p[2] * 0.4 + r.R[1] * 0.6]); }
  r = await play(async () => { const o = {}; o.t = await T.go(150, () => LVS.Garage.jobs().length > 0); o.dents = (T.A.dents || []).length; o.damage = T.A.damage; return o; });
  ok(r.dents === 0 && !r.damage, "as good as new", r);

  console.log("the ambulance");
  r = await play(async () => {
    const st = LVS.State.state, P = LVS.Population, A = T.A, C = LVS.Children, o = {}, x = -39 + 4, z = 30; await T.go(2); o.in = await T.into(A);
    const R = P.residents().filter(q => q.root && !q.ctl && !q.ride && !q.inCar && C.carHurts(q) && !(q.job && /mechanic|108|ambul|nurse|police/i.test(q.job.kind + " " + (q.job.label || ""))) )[0], K = P.residents().filter(q => q.root && !q.ctl && !C.carHurts(q))[0]; T.R = R;
    const hold = (q, X, Z) => { try { P._release && P._release(q); } catch (e) {} q.path = []; q.state = "stay"; q.pose = null; q.lie = q.seatH = 0; q.x = X; q.z = Z; q.here = true; if (q.root) q.root.visible = true; };
    // a child first: pushed aside, never knocked down
    T.put(A, x, z - 14, 0); hold(K, x, z - 2); await T.ram(A, 13, 1.6, () => false); o.kid = { name: K.role, ctl: !!K.ctl, cases: LVS.Emergency.cases().length }; K.state = "stay"; try { P._begin(K, true); } catch (e) {}
    T.put(A, x, z - 14, 0); hold(R, x, z - 2); o.t = await T.ram(A, 13, 2, () => LVS.Emergency.cases().length > 0); T.put(A, x + 7, z - 25, 0); T.out(); st.player.x = x + 5; st.player.z = z + 6; o.who = R.role; o.cases = LVS.Emergency.cases().map(k => k.stage); o.t2 = await T.go(200, () => !LVS.Emergency.cases().some(k => k.w === R && k.stage === "carried")); o.crew = LVS.Emergency.run().crew.map(q => ({ ride: !!q.ride, seat: q.seatH, ctl: q.ctl && q.ctl.mode })); o.stage = LVS.Emergency.cases().filter(k => k.w === R).map(k => k.stage)[0]; o.p = [R.x, R.z]; const c = LVS.Emergency.car(); o.car = c && [c.mesh.position.x, c.mesh.position.z]; return o;
  });
  ok(!r.kid.ctl && !r.kid.cases, "a child in the way is only moved aside", r.kid); ok(r.cases.length === 1, "somebody run down is badly hurt, 108 is called", { who: r.who, cases: r.cases }); ok(r.crew.every(q => !q.ride && !q.seat && q.ctl === "ems"), "the crew is on its feet (in long frames too)", r.crew); ok(r.stage === "carried", "the crew comes and lifts them onto the stretcher", { after: r.t2, stage: r.stage, at: r.p, ambulance: r.car });
  await pic("ambulance", [r.p[0] + 5, 2.4, r.p[1] + 4.5], [(r.p[0] * 2 + r.car[0]) / 3, 0.9, (r.p[1] * 2 + r.car[1]) / 3]);
  r = await play(async () => { const o = {}, R = T.R, f = () => LVS.Emergency.cases().filter(k => k.w === R)[0]; o.t = await T.go(300, () => { const k = f(); return !!k && k.stage !== "treated"; }); o.stage = f() && f().stage; o.p = [R.x, R.z]; const k = f(); o.y = k && k.y; o.t3 = await T.go(400, () => !!f()); o.left = !!f(); o.ctl = R.ctl && R.ctl.mode; await T.go(5); o.state = R.state; return o; });
  ok(r.stage === "treated" && r.p[0] > -68 && r.p[0] < -47 && r.p[1] > 16 && r.p[1] < 58, "taken to a bed at City Hospital", { after: r.t, at: r.p }); ok(!r.left && !r.ctl, "well again, and back to their day", { after: r.t3, state: r.state });

  }
  console.log("in Colaba");
  r = await play(async () => {
    const st = LVS.State.state, L = LVS.Locals, C = LVS.Children, o = {}; o.go = await (async () => { const q = L.travel("mumbai"); let d = false, v; q.then(x => { d = true; v = x; }); while (!d) { if (window._cb) T.one(); await T.wait(5); } return v; })(); LVS.Population.clock.min = 16 * 60; const D = LVS.Bharat._cur();
    st.player.inVehicle = null; st.player.x = D.ox - 42; st.player.z = D.oz + 200; st.player.y = LVS.Bharat.ground(st.player.x, st.player.z) || 0; for (let i = 0; i < 6; i++) { await T.go(3); await T.wait(300); }
    const kid = L.people().filter(q => q.role === "kid" && !q.rec && !q.trip2)[0]; if (kid) { st.player.x = kid.x + 5; st.player.z = kid.z + 3; st.player.y = kid.floorY; for (let i = 0; i < 5; i++) { await T.go(3); await T.wait(200); } }      // where the children play
    const Q = LVS.CityLife._(), four = Q.parked.filter(c => /taxi|hatch|sedan|suv/.test(c.k)).sort((a, b) => Math.hypot(a.x + D.ox - st.player.x, a.z + D.oz - st.player.z) - Math.hypot(b.x + D.ox - st.player.x, b.z + D.oz - st.player.z))[0]; o.cars = Q.parked.length;
    const out = L.people().filter(q => !q.rec && !q.hidden && q.lod === "body" && !q.trip2); o.out = out.length; T.G = out.filter(q => C.carHurts(q))[0]; T.K = out.filter(q => !C.carHurts(q))[0]; o.who = [T.G && T.G.first, T.K && T.K.first]; if (!four) return o;
    const back = [st.player.x, st.player.y, st.player.z]; st.player.x = four.x + D.ox + 2; st.player.z = four.z + D.oz; st.player.y = LVS.Physics.groundY(st.player.x, st.player.z); for (let i = 0; i < 12; i++) T.one(); T.V = four.car; o.desc = T.V && T.V.desc; if (!T.V) return o; const yaw = T.V.yaw, m = T.V.mesh.position; T.home0 = [m.x, m.z, yaw]; o.in = await T.into(T.V);
    T.put(T.V, back[0], back[2], 0); st.player.x = back[0]; st.player.z = back[2]; await T.go(2); return o;
  });
  ok(r.go && r.in, "in a parked car of a street in Colaba", { cars: r.cars, desc: r.desc }); ok(r.out > 0, "people of the place are out", r);
  const hit = k => play(async k => {
    const st = LVS.State.state, L = LVS.Locals, V = T.V; let best = null, run = 0, R = T[k]; const kids = k === "K", all = kids ? [R].concat(L.people().filter(q => q.role === "kid" && q !== R && !q.rec && !q.hidden && q.lod === "body")) : [R];
    // from where the car has a free run at them: 10 m, or failing that 6 (and a child in a crowd: with others in the way, who are pushed aside as well)
    for (run of k === "K" ? [10, 6, 5] : [10, 6]) { for (R of all) { for (let i = 0; i < 16 && best === null; i++) { const a = i * Math.PI / 8; let free = true; for (let d = 1; d < run + 3; d += 1) { const x = R.x - Math.sin(a) * d, z = R.z - Math.cos(a) * d; if (LVS.Physics.resolveCircle(x, z, 1.1, 0, 0).hit || Math.abs((LVS.Bharat.ground(x, z, R.floorY + 1) || 0) - R.floorY) > 0.6 || run !== 5 && L.people().some(q => q !== R && !q.hidden && Math.hypot(q.x - x, q.z - z) < (run > 6 ? 1.6 : 1.2))) { free = false; break; } } if (free) best = a; } if (best !== null) break; } if (best !== null) break; }
    const o = { who: R.first, role: R.role, run, from: [R.x, R.z] }, a0 = R.act; o.a = best; if (best === null) return o; T.put(V, R.x - Math.sin(best) * run, R.z - Math.cos(best) * run, best); st.player.x = V.mesh.position.x; st.player.z = V.mesh.position.z; let down = false, near = 99; o.t = await T.ram(V, 13, 2, () => { if (R.ctl && (R.ctl.mode === "down" || R.ctl.hp < R.ctl.max)) down = true;      /* (running away is neither) */ const p = V.mesh.position; near = Math.min(near, Math.hypot(p.x - R.x, p.z - R.z)); return down; }); o.near = +near.toFixed(2); o.blood = !!(LVS.Children.mayBleed(R)); o.down = down; o.mode = R.ctl && R.ctl.mode; o.dy = Math.abs(R.y - R.floorY); await T.go(1.2); o.moved = Math.hypot(R.x - o.from[0], R.z - o.from[1]); o.after = R.ctl && [R.ctl.mode, R.ctl.hp, R.ctl.max]; if (kids) o.down = o.down || !!R.ctl && (R.ctl.mode === "down" || R.ctl.hp < R.ctl.max) || !!R.ctlLie; o.p = [R.x, R.floorY, R.z]; o.cases = LVS.Emergency.cases().length; o.act = a0; return o;
  }, k);
  // somebody who stands outdoors, a grown-up (a stall, a gate) or a child (at play), wherever that is; and into a car beside them
  const find = k => play(async k => {
    const st = LVS.State.state, L = LVS.Locals, up = () => L.people().filter(q => (k === "K" ? q.role === "kid" : LVS.Children.carHurts(q)) && !q.rec && !q.trip2 && !q.ctl && !(T.tried = T.tried || []).includes(q)); T.out(); const me = st.player, near = up().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); T[k] = near[0];
    for (const R of near.slice(0, 6)) { me.x = R.x + 3; me.z = R.z + 3; me.y = R.floorY; T.put(T.V, R.x + 8, R.z + 8, 0);      // (a car left 170 m behind is gone)
      for (let i = 0; i < 3; i++) { await T.go(2); await T.wait(200); } if (R.lod === "body" && !R.trip2 && !R.rec) { T[k] = R; break; } }
    st.player.inVehicle = null; T.put(T.V, me.x, me.z, 0); await T.into(T.V); T.V = st.player.inVehicle; if (!T.V) throw new Error("not in a car");      /* (the nearest one) */ await T.go(0.1); }, k);
  await find("K"); r = await hit("K"); ok(r.a !== null && r.role === "kid" && r.near < 3.2 && !r.down && !r.blood && r.moved < 12, "a child is moved aside (and may run off), never knocked down or hurt", r);
  for (let n = 0; n < 6; n++) {      // (one behind a stall is out of the car's reach: the next, then)
  await find("G");
  r = await hit("G"); if (r.down || r.a !== null && r.near < 1.7) break; await play(() => { T.tried.push(T.G); }); } ok(r.down, "a grown-up is knocked over", r); ok(r.cases === 0, "no ambulance is sent to a place it can't reach");
  await pic("colaba-hit", [r.p[0] + 4, r.p[1] + 2.2, r.p[2] + 4], [r.p[0], r.p[1] + 0.4, r.p[2]]);
  r = await play(async () => { const o = {}, R = T.G; T.put(T.V, ...T.home0); T.out(); o.t = await T.go(90, () => !!R.ctl); o.ctl = R.ctl && R.ctl.mode; await T.go(12); o.lie = R.lie || R.ctlLie || 0; o.act = R.act; o.state = R.state; o.trip = !!R.trip2; o.ground = LVS.Bharat.ground(R.x, R.z, R.floorY + 0.4); return o; });
  ok(!r.ctl, "they get up again and go on with their day", r);

  ok(!errs.length, "no page errors", errs.slice(0, 5)); await b.close(); console.log(bad ? "ROADS FAIL " + bad : "ROADS PASS"); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("ROADS FAIL", e); process.exit(1); });
