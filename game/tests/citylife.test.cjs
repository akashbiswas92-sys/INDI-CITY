/* 🚦 Life on the real streets (js/03zd-citylife.js): a minute of traffic and people in a place, stepped by hand.
   Nobody inside a wall or in the water, nobody stuck for no reason, nothing left behind afterwards.
   SMOKE_URL=http://localhost:4173/ node tests/citylife.test.cjs [mumbai|jaipur|varanasi|amritsar] */
const { chromium } = require("playwright");
const place = process.argv[2] || "mumbai", url = process.env.SMOKE_URL || "http://localhost:4173/";
(async () => {
  const step = (t) => { if (process.env.LOUD) console.log(t, Math.round(process.uptime()) + "s"); };
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: "block" })).newPage(), errs = []; let bad = 0;
  const ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad++; };
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (/CityLife:|GL_|shader error/i.test(m.text()) && !/Driver Message/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.setDefaultTimeout(240000);
  await p.goto(url); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady);
  await p.evaluate(() => { if (LVS.Online && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); enterViceCity(); }); await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready());
  step("in the game"); const r = await p.evaluate(async (place) => {
    const st = LVS.State.state, real = LVS.CityLife.update, out = { wall: [], water: [], nan: 0, stuck: [], jump: [], slide: [], ride: [] };
    // no pictures while the minute is stepped through (a software renderer would take a quarter of an hour); a few frames are drawn at the end
    const R0 = st.renderer, paint = R0.render; R0.render = (q, c) => c.updateMatrixWorld(); await LVS.Bharat.go(place);
    for (let i = 0; i < 300 && !(LVS.CityLife._() || {}).ready; i++) await new Promise((k) => setTimeout(k, 100));
    const A = LVS.CityLife._(), P = A.P; LVS.Climate.choose("kind", "clear"); LVS.Climate.snap(); LVS.Population.clock.min = 11 * 60; LVS.CityLife.update = function () {}; const lim = LVS.CityLife.many(), cost = [], prev = new Map(); out.lim = lim; out.maxC = out.maxP = 0; out.lanes = A.G.drive.length; out.parked = A.parked.length; out.why = {};
    const inWall = (x, z, r) => { const i = Math.floor((x + 400) * 2), j = Math.floor((z + 400) * 2); return LVS.Physics.inPoly(x + P.ox, z + P.oz, r) || i >= 1 && j >= 1 && i < 1599 && j < 1599 && [0, 1, -1, 1600, -1600].every((k) => P.built[j * 1600 + i + k]); }, dry = (x, z) => Math.abs(x) > 398 || Math.abs(z) > 398 || LVS.Bharat.ground(x + P.ox, z + P.oz) !== null && !LVS.Islands.sea(x + P.ox, z + P.oz);
    // parked: on the ground, out of walls and off the lanes
    out.badpark = A.parked.filter((c) => inWall(c.x, c.z, 0.5) || !dry(c.x, c.z) || A.G.near(c.x, c.z, 1.4)).length;
    for (let i = 0; i < 1800; i++) {
      const dt = 1 / 30; st.elapsed += dt; LVS.Daily.update(P, dt); const t = performance.now(); real(dt, P); cost.push(performance.now() - t); out.maxC = Math.max(out.maxC, A.movers.length); out.maxP = Math.max(out.maxP, A.walkers.length + A.stand);
      for (const m of A.movers) { if (![m.x, m.y, m.z, m.yaw, m.v].every(Number.isFinite)) out.nan++; const q = prev.get(m); if (q && Math.hypot(m.x - q[0], m.z - q[1]) > 0.9) out.jump.push([m.k, Math.hypot(m.x - q[0], m.z - q[1])]); prev.set(m, [m.x, m.z]); if (m.still > 20 && !/red|you|person/.test(m.why)) { out.why[m.why] = (out.why[m.why] || 0) + 1; if (!m.told) { m.told = 1; out.stuck.push([m.k, m.why, m.x | 0, m.z | 0]); } } }
      for (const w of A.walkers) { if (![w.x, w.y, w.z, w.yaw, w.ph].every(Number.isFinite)) out.nan++; const q = prev.get(w); if (q && Math.hypot(w.x - q[0], w.z - q[1]) > 0.2) out.jump.push(["walker", Math.hypot(w.x - q[0], w.z - q[1])]); prev.set(w, [w.x, w.z]); if (w.still > 20 && !w.told) { w.told = 1; out.stuck.push(["walker", w.x | 0, w.z | 0]); } }
      if (i % 10 === 0) { for (const m of A.movers) { if (inWall(m.x, m.z, 0.4)) out.wall.push([m.k, m.x | 0, m.z | 0]); if (!dry(m.x, m.z)) out.water.push([m.k, m.x | 0, m.z | 0]); } for (const w of A.walkers) { if (inWall(w.x, w.z, 0.05)) out.wall.push(["walker", w.x | 0, w.z | 0]); if (!dry(w.x, w.z)) out.water.push(["walker", w.x | 0, w.z | 0]); const g = LVS.Bharat.ground(w.x + P.ox, w.z + P.oz); if (Math.abs(g - w.y) > 0.25 && Math.hypot(w.x + P.ox - st.player.x, w.z + P.oz - st.player.z) < 60) out.slide.push([w.y - g]); } }
      if (i % 90 === 0) await new Promise((k) => setTimeout(k, 0));
    }
    // vehicles through one another
    out.overlap = 0; for (let i = 0; i < A.movers.length; i++) for (let j = i + 1; j < A.movers.length; j++) if (Math.hypot(A.movers[i].x - A.movers[j].x, A.movers[i].z - A.movers[j].z) < 1.1) out.overlap++;
    cost.sort((a, b) => a - b); out.cost = [cost[900], cost[1710], cost[1799]].map((v) => +v.toFixed(2)); out.stats = [A.cars.stats(), A.crowd.stats()];
    // take a parked car, drive a little, get out
    const c = A.parked.find((q) => /taxi|auto|hatch|sedan|suv/.test(q.k)) || A.parked.find((q) => q.k !== "cart"); if (c) {
      st.player.x = c.x + P.ox + Math.cos(c.yaw) * 1.9; st.player.z = c.z + P.oz - Math.sin(c.yaw) * 1.9; st.player.y = LVS.Physics.groundY(st.player.x, st.player.z); for (let i = 0; i < 12; i++) real(1 / 30, P); LVS.Vehicles.toggleEnterExit(st); const v = st.player.inVehicle; out.ride.push(!!v && v.city === c); real(1 / 30, P); out.ride.push(A.parked.indexOf(c) < 0 && !c.cols);
      if (v) { const x = v.mesh.position.x, z = v.mesh.position.z; st.gas = true; await new Promise((k) => setTimeout(k, 2500)); st.gas = false; out.moved = Math.hypot(v.mesh.position.x - x, v.mesh.position.z - z); v.speed = 0; LVS.Vehicles.toggleEnterExit(st); out.ride.push(!st.player.inVehicle); }
    }
    LVS.CityLife.update = real; R0.render = paint; await new Promise((k) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(k)), 100)); R0.render = (q, c) => c.updateMatrixWorld(); const g = A.group; await LVS.Bharat.go("home"); await new Promise((k) => setTimeout(k, 800)); out.after = { A: !!LVS.CityLife._(), cars: st.cars.filter((c) => c.city).length, group: !!g.parent, kids: g.children.length, strays: !!LVS.CityLife._strays(), left: !!st.scene.getObjectByName("citylife") }; return out;
  }, place);
  step("done"); console.log(JSON.stringify({ lanes: r.lanes, parked: r.parked, lim: r.lim, cars: r.maxC, people: r.maxP, cost: r.cost, stats: r.stats, moved: r.moved, after: r.after, why: r.why }));
  ok(!r.nan, "no NaN"); ok(!r.wall.length, "nobody inside a building " + JSON.stringify(r.wall.slice(0, 4))); ok(!r.water.length, "nobody in the water " + JSON.stringify(r.water.slice(0, 4))); ok(!r.stuck.length, "nobody stuck for 20 s without cause " + JSON.stringify(r.stuck.slice(0, 5))); ok(!r.jump.length, "nobody jumps " + JSON.stringify(r.jump.slice(0, 4))); ok(!r.slide.length, "feet on the ground " + JSON.stringify(r.slide.slice(0, 3))); ok(!r.badpark, "parked rows clear of walls, water and lanes (" + r.badpark + ")"); ok(r.overlap === 0, "no vehicle inside another (" + r.overlap + ")");
  ok(r.maxC > (place === "mumbai" ? 15 : 5) && r.maxC <= r.lim.cars, "vehicles within limits: " + r.maxC + " of " + r.lim.cars); ok(r.maxP >= 20 && r.maxP <= r.lim.folk + 16, "people within limits: " + r.maxP); ok(r.ride.length === 3 && r.ride.every(Boolean) && r.moved > 0.5, "a parked vehicle can be taken and left " + JSON.stringify([r.ride, r.moved]));
  ok(!r.after.A && r.after.cars <= 0 && !r.after.group && !r.after.left && !r.after.strays, "all gone after leaving " + JSON.stringify(r.after)); ok(!errs.length, "no errors " + errs.slice(0, 3).join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all fine"); process.exit(bad ? 1 : 0);
})();
