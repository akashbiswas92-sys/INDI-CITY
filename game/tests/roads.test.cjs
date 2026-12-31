/* 🚗 The road side of the BUILT game, at home and in a real place: a crash leaves a dent, a garage takes it out again, the
   108 ambulance fetches somebody run down and puts them on the ward. In Colaba a car knocks a grown-up over but never a
   child; the ambulance comes by the roads of the place, takes them out of sight, and they are home again after some hours.
   So too a passer-by; and whoever leaves the place midway finds everybody well.
     SMOKE_URL=http://localhost:4173/ node tests/roads.test.cjs [folder for pictures, or -] [colaba|places] [16]
   With the word places: passers-by and residents of each of the other places, by road or, where there is none, helped up.
   The game runs by the test's own clock, as in tests/locals.test.cjs: 20 frames a second of game time, and in part of
   Colaba 60 (with the last word 16: in all of it), for a stage must not hang on how long a frame is. */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/", DIR = process.argv[2] === "-" ? null : process.argv[2], DT = +process.argv[4] || 50;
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
    T.folk = () => LVS.Locals.people().filter(q => q.plKey === LVS.Bharat.current());      // the people of the place one is in
    T.dt = 50; T.one = () => { const f = window._cb; window._cb = null; T.now += T.dt; f(T.now); };
    T.go = async (n, each) => { const F = Math.round(n * 1000 / T.dt); for (let i = 0; i < F; i++) { T.one(); if (each && each(i) === false) return +(i * T.dt / 1000).toFixed(1); if (i % 8 === 7) await T.wait(0); } return n; };
    // a picture from a place of our own: the camera is set just before the drawing
    T.look = (c, t) => { st.renderer.render = (s, cam) => { cam.position.set(...c); cam.lookAt(...t); cam.updateMatrixWorld(true); T.real(s, cam); }; T.one(); T.one(); st.renderer.render = T.fake; };
    T.into = async c => { const p = st.player, m = c.mesh.position; p.inVehicle = null; p.x = m.x + 1.6; p.z = m.z; p.y = LVS.Physics.groundY(p.x, p.z); LVS.Vehicles.toggleEnterExit(st); return p.inVehicle === c; };
    T.out = () => { if (st.player.inVehicle) LVS.Vehicles.toggleEnterExit(st); };
    T.put = (c, x, z, yaw) => { c.mesh.position.x = x; c.mesh.position.z = z; c.yaw = yaw; c.mesh.rotation.y = yaw; c.speed = 0; c.slide = 0; c.kick = null; };
    // into the car of before, or (it is gone: left too far behind, or you were away) one that stands parked near you
    T.fetch = async () => {
      const p = st.player, D = LVS.Bharat._cur(), at = [p.x, p.y, p.z], Q = LVS.CityLife._(); T.out(); p.inVehicle = null; for (let n = 0; n < 8; n++) {
        if (T.V && st.cars.includes(T.V)) { T.put(T.V, p.x, p.z, 0); await T.into(T.V); if (p.inVehicle) { T.V = p.inVehicle; return T.V; } }
        const c = Q.parked.filter(c => /taxi|hatch|sedan|suv/.test(c.k)).sort((a, b) => Math.hypot(a.x + D.ox - at[0], a.z + D.oz - at[2]) - Math.hypot(b.x + D.ox - at[0], b.z + D.oz - at[2]))[n]; if (!c) break; p.x = c.x + D.ox + 2; p.z = c.z + D.oz; p.y = LVS.Physics.groundY(p.x, p.z); for (let i = 0; i < 60 && !c.car; i++) T.one(); T.V = c.car; if (T.V) { const m = T.V.mesh.position; T.home0 = [m.x, m.z, T.V.yaw]; } p.x = at[0]; p.y = at[1]; p.z = at[2];
      } throw new Error("no car to be had"); };
    // full speed at whatever is ahead, until it is hit or n seconds are over
    T.ram = async (c, v, n, done) => { st.keys.KeyW = true; c.speed = v; const t = await T.go(n, () => !done()); st.keys.KeyW = false; return t; };
  });
  const play = (f, a) => page.evaluate(f, a), pic = async (n, c, t) => { if (!DIR) return; await play(([c, t]) => T.look(c, t), [c, t]); await page.screenshot({ path: DIR + "/" + n + ".png" }); };

  let r; const PL = process.argv[3] === "places", RES = 2; if (process.argv[3] !== "colaba" && !PL) {      // (the third word "colaba": only that part)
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
    const kid = T.folk().filter(q => q.role === "kid" && !q.rec && !q.trip2)[0]; if (kid) { st.player.x = kid.x + 5; st.player.z = kid.z + 3; st.player.y = kid.floorY; for (let i = 0; i < 5; i++) { await T.go(3); await T.wait(200); } }      // where the children play
    const Q = LVS.CityLife._(), four = Q.parked.filter(c => /taxi|hatch|sedan|suv/.test(c.k)).sort((a, b) => Math.hypot(a.x + D.ox - st.player.x, a.z + D.oz - st.player.z) - Math.hypot(b.x + D.ox - st.player.x, b.z + D.oz - st.player.z))[0]; o.cars = Q.parked.length;
    const out = T.folk().filter(q => !q.rec && !q.hidden && q.lod === "body" && !q.trip2); o.out = out.length; T.G = out.filter(q => C.carHurts(q))[0]; T.K = out.filter(q => !C.carHurts(q))[0]; o.who = [T.G && T.G.first, T.K && T.K.first]; if (!four) return o;
    const back = [st.player.x, st.player.y, st.player.z]; st.player.x = four.x + D.ox + 2; st.player.z = four.z + D.oz; st.player.y = LVS.Physics.groundY(st.player.x, st.player.z); for (let i = 0; i < 12; i++) T.one(); T.V = four.car; o.desc = T.V && T.V.desc; if (!T.V) return o; const yaw = T.V.yaw, m = T.V.mesh.position; T.home0 = [m.x, m.z, yaw]; o.in = await T.into(T.V);
    T.put(T.V, back[0], back[2], 0); st.player.x = back[0]; st.player.z = back[2]; await T.go(2); return o;
  });
  ok(r.go && r.in, "in a parked car of a street in Colaba", { cars: r.cars, desc: r.desc }); ok(r.out > 0, "people of the place are out", r);
  const hit = k => play(async k => {
    const st = LVS.State.state, L = LVS.Locals, V = T.V; let best = null, run = 0, R = T[k]; const kids = k === "K", all = kids ? [R].concat(T.folk().filter(q => q.role === "kid" && q !== R && !q.rec && !q.hidden && q.lod === "body")) : [R];
    // from where the car has a free run at them: 10 m, or failing that 6 (and a child in a crowd: with others in the way, who are pushed aside as well)
    for (run of k === "K" ? [10, 6, 5] : [10, 6]) { for (R of all) { for (let i = 0; i < 16 && best === null; i++) { const a = i * Math.PI / 8; let free = true; for (let d = 1; d < run + 3; d += 1) { const x = R.x - Math.sin(a) * d, z = R.z - Math.cos(a) * d; if (LVS.Physics.resolveCircle(x, z, 1.1, 0, 0).hit || Math.abs((LVS.Bharat.ground(x, z, R.floorY + 1) || 0) - R.floorY) > 0.6 || run !== 5 && T.folk().some(q => q !== R && !q.hidden && Math.hypot(q.x - x, q.z - z) < (run > 6 ? 1.6 : 1.2))) { free = false; break; } } if (free) best = a; } if (best !== null) break; } if (best !== null) break; }
    const o = { who: R.first, role: R.role, run, from: [R.x, R.z] }, a0 = R.act; o.a = best; if (best === null) return o; { const Q = LVS.CityLife._(), D = LVS.Bharat._cur(), far = q => Math.hypot(q.x + D.ox - R.x, q.z + D.oz - R.z) > 16; Q.walkers = Q.walkers.filter(q => far(q) || void q.g.on--); Q.here = Q.here.filter(far); }      /* (nobody of the street in the way this time: they have their own turn below) */ T.put(V, R.x - Math.sin(best) * run, R.z - Math.cos(best) * run, best); st.player.x = V.mesh.position.x; st.player.z = V.mesh.position.z; let down = false, near = 99; o.t = await T.ram(V, 13, 2, () => { if (R.ctl && (R.ctl.mode === "down" || R.ctl.hp < R.ctl.max)) down = true;      /* (running away is neither) */ const p = V.mesh.position; near = Math.min(near, Math.hypot(p.x - R.x, p.z - R.z)); return down; }); o.near = +near.toFixed(2); o.blood = !!(LVS.Children.mayBleed(R)); o.down = down; o.mode = R.ctl && R.ctl.mode; o.dy = Math.abs(R.y - R.floorY); await T.go(1.2); o.moved = Math.hypot(R.x - o.from[0], R.z - o.from[1]); o.after = R.ctl && [R.ctl.mode, R.ctl.hp, R.ctl.max]; if (kids) o.down = o.down || !!R.ctl && (R.ctl.mode === "down" || R.ctl.hp < R.ctl.max) || !!R.ctlLie; o.p = [R.x, R.floorY, R.z]; o.cases = LVS.Emergency.cases().length; o.act = a0; return o;
  }, k);
  // somebody who stands outdoors, a grown-up (a stall, a gate) or a child (at play), wherever that is; and into a car beside them
  const find = k => play(async k => {
    LVS.Emergency.leave(); { const c = LVS.Population.clock; if (c.min < 10 * 60 || c.min > 18 * 60) { c.min = 16 * 60; await T.go(3); } }      // (by day; and whoever else was run over is well again)
    const st = LVS.State.state, L = LVS.Locals, up = () => T.folk().filter(q => (k === "K" ? q.role === "kid" : LVS.Children.carHurts(q)) && !q.rec && !q.trip2 && !q.ctl && !(T.tried = T.tried || []).includes(q)); T.out(); const me = st.player, near = up().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); T[k] = near[0];
    for (const R of near.slice(0, 6)) { me.x = R.x + 3; me.z = R.z + 3; me.y = R.floorY; if (T.V && st.cars.includes(T.V)) T.put(T.V, R.x + 8, R.z + 8, 0);      // (a car left 170 m behind is gone)
      for (let i = 0; i < 3; i++) { await T.go(2); await T.wait(200); } if (R.lod === "body" && !R.trip2 && !R.rec) { T[k] = R; break; } }
    await T.fetch(); await T.go(0.1); }, k);
  /* one call from start to end. Looks each frame at whether the ambulance keeps to the road and touches nobody, how far the crew is from it, and what becomes of them */
  const call = (who, dt) => play(async ([who, dt]) => {
    const st = LVS.State.state, E = LVS.Emergency, Q = LVS.CityLife._(), D = LVS.Bharat._cur(), K = LVS.CityLife.kit, w = who === "G" ? T.G : T.W, k = E.cases().find(k => k.w === w), o = { who: w.first || "a passer-by", dt, stages: {}, off: 0, wall: 0, touch: {}, parked: 0, jump: 0, turn: 0, bodies: 0, extra: 0, vmax: 0 }; if (!k) return { none: true, cases: E.cases().length };
    T.dt = dt; T.out(); st.keys.KeyW = false; if (T.V && T.V.mesh && T.home0 && st.cars.includes(T.V)) T.put(T.V, ...T.home0); st.wanted = 0; { let b = null; for (let i = 0; i < 24 && !b; i++) { const x = w.x + Math.cos(i * 0.8) * (7 + i * 0.2), z = w.z + Math.sin(i * 0.8) * (7 + i * 0.2); if (!LVS.Physics.resolveCircle(x, z, 0.5).hit && !K.built(D, x - D.ox, z - D.oz, 0.5) && K.kind(D, x - D.ox, z - D.oz) !== 1) b = [x, z]; } if (b) { st.player.x = b[0]; st.player.z = b[1]; st.player.y = LVS.Physics.groundY(b[0], b[1]); } }
    let last = null, lp = null, t = 0, first = true; const from = [w.x, w.z];
    T.phase = async (until, max) => (lp = null, await T.go(max, () => {
      t += dt / 1000; const r = E.run(), C = E.car(); if (!r || r.k !== k && r.k) return !!E.cases().includes(k) && until !== "gone"; if (r.p !== last) { o.stages[r.p] = +t.toFixed(1); last = r.p; }
      const e = Q.ems, m = C.mesh.position; if (e && (r.p === "out" || r.p === "off")) {
        if (first) { first = false; o.start = { d: Math.round(Math.hypot(m.x - st.player.x, m.z - st.player.z)), seen: K.seen(Q, e.x, e.z) && Math.hypot(m.x - st.player.x, m.z - st.player.z) < 165 }; }
        if (Math.abs(e.x) < 398 && Math.abs(e.z) < 398) { if (e.v > 0.3 && K.kind(D, e.x, e.z) !== 1) { if (Math.abs(LVS.EmsPlace._().lat) > 0.3) o.off++; else o.lane = (o.lane || 0) + 1; }      /* (in the middle of its lane it is where all the traffic drives, whatever the ground of the map says there: some lanes of Varanasi) */ if (K.built(D, e.x, e.z, 0.8)) o.wall++; } o.vmax = Math.max(o.vmax, e.v); const F = K.foot({ K: { box: [0, 0, -2.6, 0, 0, 2.6], wid: 1.9 }, x: e.x, z: e.z, yaw: e.yaw }, {}, 0);
        Q.movers.forEach(q => { if (Math.hypot(q.x - e.x, q.z - e.z) < 12 && K.overlap(F, K.foot(q, {}, -0.05))) o.touch[q.n0 + " " + q.k] = (o.touch[q.n0 + " " + q.k] || 0) + 1, o.tw = [r.p, +t.toFixed(1), "v", e.v, q.v, "lat", LVS.EmsPlace._().lat, q.lat, "yaw", e.yaw, q.yaw, "d", q.x - e.x, q.z - e.z, q.why, q.g.turn, q.by && q.by.k, !!q.urged]; }); Q.parked.forEach(q => { if (Math.hypot(q.x - e.x, q.z - e.z) < 8 && K.overlap(F, K.foot({ x: q.x, z: q.z, yaw: q.yaw, K: LVS.StreetCars.kind(q.k) }, {}, -0.1))) { o.parked++; o.pw = [r.p, +t.toFixed(1), q.k, LVS.EmsPlace._().s, LVS.EmsPlace._().lat, LVS.EmsPlace._().want]; } });
        if (lp && lp.p === r.p) { const d = Math.hypot(m.x - lp.x, m.z - lp.z), sees = K.seen(Q, e.x, e.z); if (d > 15 * dt / 1000 + 0.3 && sees) { o.jump++; o.where = [r.p, +t.toFixed(1), +d.toFixed(2), +e.v.toFixed(1), +LVS.EmsPlace._().s.toFixed(1), +Math.hypot(m.x - st.player.x, m.z - st.player.z).toFixed(1)]; } const a = Math.abs(Math.atan2(Math.sin(C.yaw - lp.y), Math.cos(C.yaw - lp.y))); if (sees) o.turn = Math.max(o.turn, a / Math.max(0.3 * dt / 1000 * 10, d)); } lp = { x: m.x, z: m.z, y: C.yaw, p: r.p }; } else lp = null;
      o.extra = Math.max(o.extra, E.extra()); return !(until === "gone" ? false : r.p === until); }));
    o.t = await T.phase("reach", 240); const r = E.run(), C = E.car(); o.p = r && r.p; if (!r || r.p !== "reach") { o.k = [k.stage, k.none, k.t, k.no]; o.D = LVS.EmsPlace._() && { s: LVS.EmsPlace._().s, end: LVS.EmsPlace._().way.end, still: LVS.EmsPlace._().still, g: LVS.EmsPlace._().g, by: LVS.EmsPlace._().by, lat: LVS.EmsPlace._().lat, x: Q.ems && [Q.ems.x, Q.ems.z, Q.ems.yaw], p: E.run() && E.run().p }; return o; }
    o.near = +Math.hypot(C.mesh.position.x - w.x, C.mesh.position.z - w.z).toFixed(1); o.feet = r.crew.every(R => !R.ride && R.ctl && R.ctl.ems && !R.seatH); o.crewBody = r.crew.every(R => R.root && R.root.parent); o.at = [w.x, w.y, w.z]; o.car = [C.mesh.position.x, C.mesh.position.y, C.mesh.position.z]; o.moved = +Math.hypot(w.x - from[0], w.z - from[1]).toFixed(1); T.o = o; return o;
  }, [who, dt]);
  const until = (p, n) => play(async ([p, n]) => { await T.phase(p, n); const r = LVS.Emergency.run(), C = LVS.Emergency.car(), k = r && r.k; return { p: r && r.p, hide: k && k.hide, stage: k && k.stage, at: k && [k.x, LVS.Physics.groundY(k.x, k.z), k.z], car: [C.mesh.position.x, C.mesh.position.y, C.mesh.position.z], yaw: C.yaw, o: T.o }; }, [p, n]);
  // a picture from beside the ambulance's back doors, on the side they are on, wherever there is room for a camera
  const shot = async (n, q, far) => { if (!DIR) return; const c = await play(([q, far]) => { const a = q.at || q.car, m = q.car, u0 = Math.min(1 / 3, 0.8 / (Math.hypot(a[0] - m[0], a[2] - m[2]) || 1)), cx = a[0] + (m[0] - a[0]) * u0, cz = a[2] + (m[2] - a[2]) * u0; let b = null; for (let i = 0; i < 40; i++) { const u = i * 0.62, x = cx + Math.cos(u) * far, z = cz + Math.sin(u) * far; if (LVS.Physics.resolveCircle(x, z, 0.6).hit || LVS.Physics.segBlocked(x, z, a[0], a[2], 0) || LVS.Vehicles.boxHit(LVS.Emergency.car(), (x + a[0]) / 2, (z + a[2]) / 2, 0.8)) continue; const s = Math.hypot(x - m[0], z - m[2]); if (!b || s > b.s && s < 14) b = { s, x, z }; } return b && [b.x, a[1] + 2.3, b.z, cx, a[1] + 0.7, cz]; }, [q, far]); if (c) await pic(n, c.slice(0, 3), c.slice(3)); };
  // (the open place at the Gateway is 75 m from the nearest road)
  const good = (q, t) => { ok(q.p === "reach" && q.near < 171, t + ": the ambulance comes", { from: q.start, after: q.t, stops: q.near + " m away", stages: q.stages, k: q.k, D: q.D }); if (q.p !== "reach") return false; ok(q.start && !q.start.seen && q.start.d > 40, "it sets out where nobody sees it", q.start); ok(q.feet && q.crewBody, "the crew is on its feet, with bodies", [q.feet, q.crewBody]); ok(q.moved < 2, "they lie where they fell", q.moved); return true; };
  // (off the road for less than 2 s, against anybody for less than 0.3 s, however long a frame is)
  const drove = (o, t) => ok(!o.wall && !o.parked && !o.jump && o.off * o.dt < 2000 && Object.values(o.touch).every(n => n * o.dt < 300) && o.turn < 0.5 && o.extra <= 2 && o.vmax > 4, t + ": it kept to the road, touched nobody, never jumped", { off: o.off, lane: o.lane, wall: o.wall, parked: o.parked, jump: o.jump, where: o.where, pw: o.pw, tw: o.tw, touch: o.touch, turn: +o.turn.toFixed(2), bodies: o.extra, vmax: +o.vmax.toFixed(1), stages: o.stages });
  const trip = async (who, dt, name) => {
    const t = (who === "G" ? "a resident" : "a passer-by") + ", frames of " + dt + " ms"; let q = await call(who, dt); if (!good(q, t)) return null; await until("reach", 0); await shot(name + "-2-comes", { at: q.at, car: q.car }, 7);
    q = await until("care", 300); ok(q.p === "care", "they reach them with the stretcher", q.p); await play(() => T.go(4)); await shot(name + "-3-care", q, 4.5); q = await until("return", 40); ok(q.stage === "carried", "lifted on to the stretcher", q.stage); await play(() => T.go(1.5)); q = await until("return", 0.05); await shot(name + "-4-stretcher", q, 5); q = await until("load", 300); await play(() => T.go(1.4)); await shot(name + "-5-load", q, 6); q = await until("off", 60); ok(q.p === "off" && q.hide, "into the ambulance, and off", q.p); await play(() => T.go(2)); await shot(name + "-6-off", { car: (await until("off", 0.05)).car }, 9); q = await until("gone", 280); return q;
  };
  // a car at somebody of the street: walkers and those who stand about, on whom a car has a free run
  const street = kid => play(async kid => {
    const st = LVS.State.state, D = LVS.Bharat._cur(), K = LVS.CityLife.kit; T.dt = 50; T.seen = T.seen || []; /* (below it was only made if a child was about) */ { const c = LVS.Population.clock; if (c.min < 10 * 60 || c.min > 17 * 60) { c.min = 15 * 60; await T.go(20); } } for (let n = 0; n < 40; n++) {
      const Q = LVS.CityLife._(), me = st.player, isKid = q => /boy|girl/.test(q.who.kind); let L = Q.walkers.concat(Q.here.filter(q => q.move !== "sit")).filter(q => isKid(q) === kid && !(T.seen = T.seen || []).includes(q)); if (kid && !L.length && Q.walkers.length) { const q = Q.walkers[0]; q.who = Object.assign({}, q.who, { kind: "boy", face: 14 }); L = [q]; } if (!L.length) { await T.go(3); continue; }
      L.sort((a, b) => Math.hypot(a.x + D.ox - me.x, a.z + D.oz - me.z) - Math.hypot(b.x + D.ox - me.x, b.z + D.oz - me.z)); const q = L[0]; T.seen.push(q); let best = null; for (let i = 0; i < 16 && best === null; i++) { const a = i * Math.PI / 8; let free = true; for (let d = 1; d < 9 && free; d++) { const x = q.x - Math.sin(a) * d, z = q.z - Math.cos(a) * d; if (K.hits(D, x, z, 1.1).hit || K.built(D, x, z, 1) || !K.dry(D, x, z)) free = false; } if (free) best = a; } if (best === null) continue;
      LVS.Emergency.leave(); await T.fetch(); const d0 = Q.down.length, x0 = q.x, z0 = q.z; T.put(T.V, q.x + D.ox - Math.sin(best) * 7, q.z + D.oz - Math.cos(best) * 7, best); me.x = T.V.mesh.position.x; me.z = T.V.mesh.position.z; let near = 99; await T.ram(T.V, 13, 1.6, () => { const p = T.V.mesh.position; near = Math.min(near, Math.hypot(p.x - D.ox - q.x, p.z - D.oz - q.z)); return Q.down.length > d0; });
      if (kid && Q.down.length > d0 && !Q.walkers.includes(q) && !Q.here.includes(q)) return { down: Q.down.map(v => v.who.kind), who: q.who.kind }; if (kid && Q.down.length > d0) continue;      /* (a grown-up beside them was in the way: another) */ if (Q.down.length > d0) { T.W = Q.down[Q.down.length - 1]; return { down: Q.down.map(v => v.who.kind), near, cases: LVS.Emergency.cases().length }; } if (kid && !Q.walkers.includes(q) && !Q.here.includes(q)) continue;      /* (gone round a corner, out of the crowd's reach, before the car came: another) */ if (kid && near < 3) return { near, down: [], moved: Math.hypot(q.x - x0, q.z - z0), there: Q.walkers.includes(q) || Q.here.includes(q) };
    } return { tries: 40, seen: T.seen && T.seen.length, walkers: LVS.CityLife._().walkers.length, here: LVS.CityLife._().here.length };
  }, kid);
  const others = who => play(who => { const L = LVS.Emergency.cases(), n = L.length; for (let i = n; i--;) { const w = L[i].w; if (w === T[who]) continue; L.splice(i, 1); if (w.crowd) w.care = false; } return [L.length, n - L.length]; }, who);
  // a resident who was taken away: at the hospital, home again after some hours
  const hospital = async () => {
    const o = await play(async () => { const R = T.G, L = LVS.Locals, P = LVS.Population, o = { cases: LVS.Emergency.cases().length, run: !!LVS.Emergency.run(), hosp: R.hosp - P.gameNow(), hidden: R.hidden, doing: R.doing, near: L.near().includes(R), ctl: R.ctl }; const M = R.family.members.find(q => q !== R && q.role !== "kid") || R.family.members.find(q => q !== R), C = LVS.Emergency.car(); o.car = [C.mesh.position.x, C.mesh.position.z]; o.extra = LVS.Emergency.extra(); o.says = M && LVS.Talk._family ? LVS.Talk._family(M) : null; o.list = T.folk().filter(q => q.doing === "at the hospital").length; return o; });
    ok(!o.cases && !o.run && o.hidden && !o.near && !o.ctl && o.hosp > 100, "they are at the hospital", o); ok(o.doing === "at the hospital" && o.list === 1 && /at the hospital/.test(o.says), "the list says so, and so does their family", o.says); ok(o.car[0] === -59 && o.extra === 0, "the ambulance is back at City Hospital, its crew's bodies are gone");
    const h = await play(async () => { const R = T.G, o = {}; T.dt = 50; o.t = await T.go(230, () => !!R.hosp); o.in = R.inside && R.inside.token === R.family.home.building.token; o.act = R.act; o.home = Math.hypot(R.x - R.family.home.x, R.z - R.family.home.z); await T.go(12); o.after = { act: R.act, doing: R.doing, state: R.state, trip: !!R.trip2, ctl: R.ctl, ride: R.ride, T: !!R.T }; o.want = R.loc.wanted(R, LVS.Population.hourNow()); return o; }); ok(h.t > 100 && h.t < 200 && h.home < 60 && !h.after.ctl && !h.after.ride && h.after.T && h.after.doing !== "at the hospital", "after some hours they are home, and on with their day", h);
  };
  const gone = async () => { const r = await play(() => { const Q = LVS.CityLife._(); return { down: Q.down.length, cases: LVS.Emergency.cases().length, ems: !!Q.ems, D: LVS.EmsPlace._() && ((D) => ({ s: D.s, len: D.way.L.len, v: D.v, still: D.still, g: D.g, lat: D.lat, want: D.want, t: D.t, unseen: D.unseen, by: D.by && (D.by === "wall" ? D.by : { x: D.by.x - Q.ems.x, z: D.by.z - Q.ems.z, v: D.by.v, man: D.by.man, car: D.by.car, park: D.by.park }), yaw: Q.ems.yaw }))(LVS.EmsPlace._()), still: Q.movers.filter(m => m.urged).length }; }); ok(!r.down && !r.cases && !r.ems && !r.still, "gone to hospital, and the street goes on", r); };
  if (PL) for (const [key, spots] of (process.argv[5] ? [[process.argv[5], 6]] : [["jaipur", 2], ["varanasi", 4], ["amritsar", 2]])) { for (let n = 0; n < spots; n++) {
    r = await play(async ([key, n]) => { LVS.Emergency.leave(); T.out(); T.dt = 50; let v = true; if (LVS.Bharat.current() !== key) { const q = LVS.Locals.travel(key); let d = false; q.then(x => { d = true; v = x; }); while (!d) { if (window._cb) T.one(); await T.wait(5); } LVS.Population.clock.min = 11 * 60; }
      // the place's own arrival point first, then somewhere far from it where people walk
      const D = LVS.Bharat._cur(), Q = LVS.CityLife._(), st = LVS.State.state; if (n) { const L = Q.W.ways, g = L[Math.floor(L.length * (n === 1 ? 0.35 : n === 2 ? 0.8 : n === 3 ? 0.1 : n === 4 ? 0.5 : 0.65))]; { st.player.x = D.ox + g.X[0]; st.player.z = D.oz + g.Z[0]; st.player.y = LVS.Physics.groundY(st.player.x, st.player.z); } } for (let i = 0; i < 5; i++) { await T.go(3); await T.wait(300); } return { v, at: [st.player.x - D.ox, st.player.z - D.oz], walkers: Q.walkers.length }; }, [key, n]);
    console.log(key, JSON.stringify(r)); r = await play(async () => { const Q = LVS.CityLife._(), D = LVS.Bharat._cur(), p = LVS.State.state.player; for (let i = 0; i < 20 && !Q.walkers.length; i++) await T.go(2); const w = Q.walkers.filter(q => !/boy|girl/.test(q.who.kind)).sort((a, b) => Math.hypot(a.x + D.ox - p.x, a.z + D.oz - p.z) - Math.hypot(b.x + D.ox - p.x, b.z + D.oz - p.z))[0]; if (!w) return {}; const o = {}; T.W = LVS.CityLife._knock(w, 0, 1, 8); if (LVS.EmsPlace.plan(T.W)) o.roads = LVS.EmsPlace.plan(T.W).L.map(q => Math.round(q.d)).slice(0, 3); return { o, down: [w.who.kind], cases: LVS.Emergency.cases().length, at: [w.x, w.z] }; });      // (there are not cars to be had everywhere)
    ok(r.down && r.cases === 1, "a passer-by lies there, 108 is called", r); if (!r.down) continue;
    r = await play(async () => { const E = LVS.Emergency, k = E.cases()[0], o = {}; T.out(); o.t = await T.go(200, () => !!E.cases().length && !E.run()); o.run = !!E.run(); if (!o.run) { await T.go(2.5); o.up = !LVS.CityLife._().down.length; o.none = !!k.none; } else { o.walk = Math.round(E.run().way.walk); } return o; }); console.log("   " + JSON.stringify(r));
    if (!r.run) { ok(r.up, "no ambulance can get there: helped up", r); continue; } r = await trip("W", DT, "ems-" + key + n); if (r) { drove(r.o, "there and away"); await gone(); }
    }
    // and the people who live there: at work outdoors or at play with their children, run down wherever that is
    for (let i = 0; i < RES; i++) {
      r = await play(async i => { LVS.Emergency.leave(); T.out(); T.dt = 50; const st = LVS.State.state, me = st.player, c = LVS.Population.clock; c.min = [11, 16.3, 17.2][i % 3] * 60; await T.go(4); T.tried = T.tried || []; for (const R of T.folk().filter(q => LVS.Children.carHurts(q) && q.T && !q.T.rec && !q.trip2 && !q.ctl && !T.tried.includes(q))) { me.swim = null; me.x = R.x + 3; me.z = R.z + 3; me.y = R.floorY; for (let k = 0; k < 4; k++) { await T.go(2); await T.wait(250); } T.tried.push(R); if (R.lod !== "body" || R.trip2 || R.rec) continue; T.G = R; LVS.Fight.floor(R); return { who: R.first, doing: R.doing, hurt: LVS.Emergency.hurt(R), cases: LVS.Emergency.cases().length, at: [R.x - LVS.Bharat._cur().ox, R.z - LVS.Bharat._cur().oz] }; } return {}; }, i);
      ok(r.hurt && r.cases === 1, "a resident lies there, 108 is called", r); if (!r.hurt) continue;
      r = await play(async () => { const E = LVS.Emergency, k = E.cases()[0], R = T.G, o = {}; o.t = await T.go(200, () => !!E.cases().length && !E.run()); o.run = !!E.run(); if (!o.run) { o.upT = await T.go(20, () => !!(R.ctl || R.ctlLie || R.hosp)); o.up = !R.ctl && !R.ctlLie && !R.hosp; o.none = !!k.none; } else o.walk = Math.round(E.run().way.walk); return o; }); console.log("   " + JSON.stringify(r));
      if (!r.run) { ok(r.up, "no ambulance can get there: helped up", r); continue; } r = await trip("G", DT, "ems-" + key + "-res" + i); if (r) { drove(r.o, "there and away"); await hospital(); }
    }
  }
  else {
  await find("K"); r = await hit("K"); ok(r.a !== null && r.role === "kid" && r.near < 3.2 && !r.down && !r.blood && r.moved < 12, "a child is moved aside (and may run off), never knocked down or hurt", r);
  for (let n = 0; n < 6; n++) {      // (one behind a stall is out of the car's reach: the next, then)
  await find("G");
  r = await hit("G"); if (r.down || r.a !== null && r.near < 1.7) break; await play(() => { T.tried.push(T.G); }); } ok(r.down, "a grown-up is knocked over", r); r.others = await others("G");      // (whoever of the street was in the way too gets up by themselves)
  ok(r.others[0] === 1, "108 has been called", r.others);
  await shot("ems-1-down", { at: r.p, car: r.p }, 4.5);

  r = await trip("G", DT, "ems"); if (r) {
    drove(r.o, "there and away"); await hospital();
  }

  console.log("a passer-by");
  await play(async () => { const p = LVS.State.state.player, D = LVS.Bharat._cur(); LVS.Emergency.leave(); T.out(); p.inVehicle = null; p.x = D.ox - 42; p.z = D.oz + 200; p.y = LVS.Physics.groundY(p.x, p.z); LVS.Population.clock.min = 15 * 60; for (let i = 0; i < 6; i++) { await T.go(3); await T.wait(300); } });      // back to a street with people in it
  r = await street(true); ok(r.down && !r.down.some(k => /boy|girl/.test(k)) && (r.there || r.down.length), "a child of the street is put aside, never knocked down", r);
  r = await street(false); ok(r.down && r.down.length && !r.down.some(k => /boy|girl/.test(k)) && r.cases >= 1, "a grown-up passer-by is knocked down, 108 is called", r);
  if (r.down && r.down.length) { await others("W"); r = await trip("W", 16, "ems-street"); if (r) { drove(r.o, "there and away"); await gone(); } }

  console.log("no road near enough");
  await find("G"); r = await play(async () => { T.dt = 50; const R = T.G, E = LVS.Emergency, P = LVS.EmsPlace, o = {}, was = P.think; P.think = () => null; T.out(); o.before = [E.cases().map(k => k.w === R), R.ctl && R.ctl.mode, LVS.Children.mayBeHit(R), R.role]; LVS.Fight.floor(R); o.hurt = E.hurt(R); o.t = await T.go(120, () => !!R.ctl && !R.hosp); P.think = was; o.cases = E.cases().length; o.lie = R.ctlLie; o.held = T.folk().filter(q => q.ctl && q.ctl.ems).length; o.who = R.first; return o; }); ok(r.hurt && r.t < 60 && !r.cases && !r.lie && !r.held, "somebody helps them up", r);

  console.log("leaving midway");
  for (const [stage, dt] of [["out", 50], ["return", 16]]) {
    await find("G"); r = await play(async ([stage, dt]) => { T.dt = 50; const st = LVS.State.state, R = T.G, E = LVS.Emergency, o = { who: R.first }; T.out(); LVS.Fight.floor(R); o.hurt = E.hurt(R); T.dt = dt; o.t = await T.go(300, () => !(E.run() && E.run().p === stage && E.run().t > 1)); o.was = E.run() && E.run().p; o.stage = E.cases()[0] && E.cases()[0].stage; T.dt = 50; const go = async k => { const q = LVS.Locals.travel(k); let d = false, v; q.then(x => { d = true; v = x; }); while (!d) { if (window._cb) T.one(); await T.wait(5); } return v; };
      T.out(); if (st.player.swim) { const Q = LVS.CityLife._(), w = Q.W.ways[0], D = LVS.Bharat._cur(); for (let i = 0; i < 40 && st.player.swim; i++) { st.player.x = D.ox + w.X[0]; st.player.z = D.oz + w.Z[0]; st.player.y = LVS.Physics.groundY(st.player.x, st.player.z); st.player.vy = 0; T.one(); } }      /* (they were at the seafront, and one cannot take the train out of the water) */ o.me = [!!st.player.inVehicle, !!st.player.riding, !!st.player.swim]; o.left = await go("home"); for (let i = 0; i < 10; i++) T.one(); const C = E.car(); o.run = !!E.run(); o.cases = E.cases().length; o.extra = E.extra(); o.car = [C.mesh.position.x, C.mesh.position.z, C.sirenOn]; o.R = { ctl: R.ctl, ride: R.ride, hosp: R.hosp, lie: R.ctlLie, doing: R.doing, act: R.act, want: R.loc.wanted(R, LVS.Population.hourNow()) }; o.crew = LVS.Population.residents().filter(q => q.job && q.job.kind === "paramedic" && q.ctl).length; o.tray = !!(st.scene.getObjectByName("stretcher") || {}).visible; o.back = await go("mumbai"); await T.go(3); o.there = { hidden: R.hidden, ctl: R.ctl, T: !!R.T, ems: !!LVS.CityLife._().ems, down: LVS.CityLife._().down.length }; return o; }, [stage, dt]);
    ok(r.was === stage && r.left && !r.run && !r.cases && !r.extra && r.car[0] === -59 && !r.car[2] && !r.tray && !r.crew, "leaving while it is at \"" + stage + "\": all cleared away", r); ok(!r.R.ctl && !r.R.ride && !r.R.hosp && !r.R.lie && r.back && !r.there.ctl && r.there.T && !r.there.ems && !r.there.down, "and they are well, now and when you come back", r.there);
  }

  }
  ok(!errs.length, "no page errors", errs.slice(0, 5)); await b.close(); console.log(bad ? "ROADS FAIL " + bad : "ROADS PASS"); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("ROADS FAIL", e); process.exit(1); });
