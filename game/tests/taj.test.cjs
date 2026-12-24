/* The grand hotel by the Gateway (js/03zg-taj*.js), in the BUILT game, with the game's own physics:
   from the street through the main entrance on the sea side to every hall, up the grand staircase and
   along every gallery, into every guest room, its bathroom and to everything you can use there; the
   tower's floors from the lift. Nobody drops off a gallery or puts their head through a floor, and
   leaving takes every mesh along.
   Run: npm run build && npm run preview & node tests/taj.test.cjs */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/";
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: "block" })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message + "\n" + (e.stack || "").split("\n").slice(0, 4).join("\n"))); p.on("console", (m) => { if (/Bharat:/.test(m.text()) || (m.type() === "error" && /shader|THREE/i.test(m.text()))) errs.push(m.text().slice(0, 600)); });
  await p.goto(URL); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady, null, { timeout: 90000 });
  await p.evaluate(() => { if (LVS.Online && LVS.Online._pass && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); window.enterViceCity(); }); await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready(), null, { timeout: 90000 });
  let bad = 0; if (!(await p.evaluate(() => LVS.Bharat.go("mumbai")))) { console.log("FAILED TO LOAD", errs); process.exit(1); }
  const r = await p.evaluate(() => {
    const P = LVS.Bharat._cur(), I = LVS.Interiors, PH = LVS.Physics, T = LVS.TajPlan, J = LVS.Taj, pl = LVS.State.state.player, keep = { x: pl.x, y: pl.y, z: pl.z }, S = J._s(), g = 0.25, o = { bad: [], drops: [], heads: 0, cells: 0, targets: 0, rooms: 0, ms: 0 }, t0 = performance.now(), R = S.rec.L, d = R.doors[0], base = S.base;
    I.reset(); I.open(R); o.opened = Math.round(performance.now() - t0); o.sea = [d.nx.toFixed(2), d.nz.toFixed(2), +J.local(d.x + d.nx, d.z + d.nz)[1].toFixed(2)];
    // 1. walk in from the street, straight to the desk
    const step = (tx, tz, max) => { for (let i = 0; i < max; i++) { const e = Math.hypot(tx - pl.x, tz - pl.z); if (e < 0.08) return true; const s = Math.min(0.1, e); I.note(); pl.x += (tx - pl.x) / e * s; pl.z += (tz - pl.z) / e * s; const q = PH.resolveCircle(pl.x, pl.z, 0.35, 0, 0, pl.y); pl.x = q.x; pl.z = q.z; pl.y += (PH.groundY(pl.x, pl.z, 0, pl.y) - pl.y) * 0.5; } return false; };
    const far = R.steps ? (R.steps.n - 1) * R.steps.t + 0.1 : 0.8; pl.x = d.x + d.nx * far; pl.z = d.z + d.nz * far; pl.y = PH.groundY(pl.x, pl.z, 0, R.base); I.note(); const way = [[-19.4, 4], [-19.4, 9.6], [-26, 9.6], [-26, 18.2], [-27.9, 18.2]]; way.forEach((q, i) => { const w = J.world(q[0], q[1]); if (!step(w[0], w[1], 200)) o.bad.push("street to reception, leg " + i + " " + J.local(pl.x, pl.z).map((v) => v.toFixed(1))); }); if (Math.abs(pl.y - base) > 0.1) o.bad.push("reception floor " + (pl.y - base).toFixed(2));
    // 2. everywhere a 0.7 m wide body can get to from there
    const seen = new Map(), key = (i, j, y) => (i + 400) + (j + 400) * 1000 + Math.round((y + 4.1) / 1.6) * 1e6; let last = null;
    const flood = (X, Z, y) => {
      const Q = [[Math.round(X / g), Math.round(Z / g), y]]; seen.set(key(...Q[0]), null); const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      while (Q.length) { const c = Q.pop(), i = c[0], j = c[1], y0 = c[2]; for (const e of D) { const a = i + e[0], b2 = j + e[1], x = a * g, z = b2 * g; if (z < 2.9 || x < -43 || x > 112 || z > 76) continue; if (!["P", "L", "T"].some((n) => T.has(S.ring[n], x, z)) && !T.sill(x, z)) continue; const w = J.world(x, z); for (const n of ["P", "T", "L"]) { const s = S.rec[n].shaft, f = s && s.F.inv(w[0], w[1]); if (f && Math.abs(f[0]) < s.w / 2 && f[1] > 0 && f[1] < s.l) w.no = true; const l = S.rec[n].lift, h = l && l.F.inv(w[0], w[1]); if (h && Math.abs(h[0]) < 0.9 && h[1] > 0 && h[1] < 1.8) w.no = true; } if (w.no) continue;
        const y1 = PH.groundY(w[0], w[1], 0, base + y0) - base, k = key(a, b2, y1); if (seen.has(k)) continue; const q = PH.resolveCircle(w[0], w[1], 0.33, 0, 0, base + y1); if (Math.hypot(q.x - w[0], q.z - w[1]) > 0.03) continue; if (y0 - y1 > 0.9 || y1 - y0 > 0.9) { if (o.drops.length < 12) o.drops.push([x, z, y0.toFixed(1), y1.toFixed(1)].join(" ")); continue; }
        seen.set(k, 1); Q.push([a, b2, y1]); o.cells++; const bb = T.has(S.ring.P, x, z) ? "P" : T.has(S.ring.L, x, z) ? "L" : "T"; for (let m = 1; m < T.NF[bb]; m++) { const u = m * 3.2 - 0.16; if (u > y1 + 0.4 && u < y1 + 1.72 && !T.hole(bb, m, x, z)) { o.heads++; last = [bb, x, z, y1.toFixed(2)].join(" "); } } } }
    };
    I.note = I.note || function () {}; const lx = J.local(pl.x, pl.z); pl.x = 1e6; I.note(); flood(lx[0], lx[1], 0);
    const near = (X, Z, y, m) => { const a = Math.round(X / g), c = Math.round(Z / g), w = Math.ceil(m / g); for (let i = -w; i <= w; i++) for (let j = -w; j <= w; j++) if (seen.has(key(a + i, c + j, y))) return true; return false; }, want = (X, Z, y, m, name) => { o.targets++; if (!near(X, Z, y, m)) o.bad.push(name); };
    for (const n of ["L", "P", "T"]) for (let k = 0; k < T.NF[n]; k++) {
      const D = T.storey(n, k, S.wins[n + k] || (J.locate(...J.world(...[[-19, 6], [46.5, 8], [-36, 61]][["L", "P", "T"].indexOf(n)]), base + k * 3.2 + 0.1), S.wins[n + k])), y = k * 3.2; if (n === "T" && k) { const q = S.rec.T.lift.F(0, -0.9), e = J.local(q[0], q[1]); flood(e[0], e[1], y); }
      D.halls.forEach((h) => want((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, y, 1.7, n + k + " hall " + h.st + " " + h.ch)); D.hots.forEach((h) => want(h.x, h.z, y, 0.8, n + k + " " + h.label)); D.rooms.forEach((r) => { o.rooms++; const q = T.room(r); q.zones.forEach((z) => { const c = T.fromRoom(r, (z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2); want(c[0], c[1], y, 1, r.id + " " + z.id); }); q.hots.forEach((h) => { const c = T.fromRoom(r, h.x, h.z); want(c[0], c[1], y, 0.9, r.id + " " + h.label); }); });
    }
    // 3. no leaf grows through a wall, nothing hangs across a window or a door, no street tree stands before the main door
    o.plants = o.hung = 0; const K = LVS.TajKit, side = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
    for (const n of ["L", "P", "T"]) for (let k = 0; k < T.NF[n]; k++) { const D = T.storey(n, k, S.wins[n + k]); D.items.forEach((q) => {
      if (q.n === "palm") { o.plants++; const g = LVS.TajBuild.trimmed(K.piece("palm", q.v), D, q.x, q.z, q.ry); let hit = null; ["solid", "cut"].forEach((w) => { const a = g[w].p; for (let i = 0; i < a.length && !hit; i += 3) { const x = q.x + a[i], z = q.z + a[i + 2]; if (D.walls.some((e) => side(e.ax, e.az, e.bx, e.bz, x, z) * side(e.ax, e.az, e.bx, e.bz, q.x, q.z) < 0 && side(q.x, q.z, x, z, e.ax, e.az) * side(q.x, q.z, x, z, e.bx, e.bz) < 0)) hit = [x.toFixed(2), z.toFixed(2)]; } }); if (hit) o.bad.push(n + k + " plant through a wall at " + hit); }
      if (q.y && /^(pic|abstract|mirror)$/.test(q.n)) { o.hung++; D.walls.forEach((e) => { if (e.r.ch !== q.ch || e.nx * Math.sin(q.ry) + e.nz * Math.cos(q.ry) < 0.9) return; const t = T.along(e, q.x, q.z, 0.12); if (t !== null && e.opens.some((w) => Math.abs(w.s - t) < w.w / 2 + 0.3 * (q.s || 1))) o.bad.push(n + k + " " + q.n + " across a " + e.opens.find((w) => Math.abs(w.s - t) < w.w / 2 + 0.3).k + " at " + q.x.toFixed(1) + " " + q.z.toFixed(1)); }); } }); }
    P.objs.forEach((q) => { if (!/tree|palm/i.test(q.name || "")) return; o.trees = (o.trees || 0) + 1; const c = J.local(q.x, q.z); if (Math.abs(c[0] + 19.4) < 5 && c[1] > -20 && c[1] < 2) o.bad.push("a tree before the main door " + c.map((v) => v.toFixed(1))); });
    o.last = last; o.ms = Math.round(performance.now() - t0); I.reset(); Object.assign(pl, keep); I.note(); return o;
  });
  bad += r.bad.length + r.drops.length + r.heads + (r.sea[2] < 2.4 ? 0 : 1);
  console.log("opened in", r.opened, "ms; main door faces", r.sea.join(","), "| cells", r.cells, "targets", r.targets, "guest rooms", r.rooms, "| unreachable", r.bad.length, r.bad.slice(0, 12), "| drops", r.drops.length, r.drops.slice(0, 6), "| plants", r.plants, "pictures", r.hung, "street trees", r.trees, "| heads through floors", r.heads, r.last || "", "|", r.ms, "ms");
  // 4. go about, let it build, then leave: nothing may stay behind
  await p.evaluate(() => { LVS.Population.clock.min = 540;      // (nine o'clock: the people of the bayfront lay no tables meanwhile)
    const pl = LVS.State.state.player, q = LVS.Taj.world(-19.4, -140); window._k = { x: pl.x, y: pl.y, z: pl.z }; pl.x = q[0]; pl.z = q[1]; pl.y = LVS.Physics.groundY(q[0], q[1]); return new Promise((f) => setTimeout(f, 2500)); });
  const places = [[-19.4, 8, 0], [55.3, 22, 0], [52, 12, 2], [6, 12, 3], [98, 14.4, 1]], seenMs = [], tour = async () => { for (const s of places) { await p.evaluate((s) => { const pl = LVS.State.state.player, q = LVS.Taj.world(s[0], s[1]); pl.x = q[0]; pl.z = q[1]; pl.y = LVS.Taj._s().base + s[2] * 3.2; LVS.Interiors.note(); LVS.Interiors.open(LVS.Taj._s().rec.L); }, s); await p.waitForFunction(() => { const S = LVS.Taj._s(); return S.awake && LVS.TajKit.ready() && Object.values(S.chunks).length && Object.values(S.chunks).some((c) => c.done && c.g.visible); }, null, { timeout: 60000 }).catch(() => { bad++; console.log("nothing built at", s); }); await p.waitForTimeout(1500); seenMs.push(await p.evaluate(() => Math.round(LVS.Taj.stats.max))); } };
  const leave = () => p.evaluate(() => { const pl = LVS.State.state.player, q = LVS.Taj.world(-19.4, -140); pl.x = q[0]; pl.z = q[1]; pl.y = LVS.Physics.groundY(q[0], q[1]); return new Promise((f) => setTimeout(() => f({ geo: LVS.State.state.renderer.info.memory.geometries, group: !!LVS.State.state.scene.getObjectByName("grand-hotel"), awake: !!LVS.Taj._s().awake, city: LVS.Bharat._cur().group.visible, live: LVS.Interiors.live().length }), 3000)); });
  await tour(); const g0 = (await leave()).geo; await tour(); const left = await leave();      // (the first round draws cars, people and shop pieces that then stay; the second must leave nothing)
  if (left.group || left.awake || !left.city || left.geo > g0 + 80) { bad++; }
  console.log("geometries before", g0, "after leaving", JSON.stringify(left), "| longest slice ms, by place", seenMs.join(" "));
  // 5. in and out again and again: it must not grow
  const grow = []; for (let i = 0; i < 10; i++) { await p.evaluate(() => { const pl = LVS.State.state.player, q = LVS.Taj.world(-19.4, 8); pl.x = q[0]; pl.z = q[1]; pl.y = LVS.Taj._s().base; LVS.Interiors.note(); LVS.Interiors.open(LVS.Taj._s().rec.L); }); await p.waitForFunction(() => Object.values(LVS.Taj._s().chunks).some((c) => c.done && c.g.visible), null, { timeout: 60000 }).catch(() => { bad++; }); await p.waitForTimeout(700); grow.push(await p.evaluate(() => { const pl = LVS.State.state.player, q = LVS.Taj.world(-19.4, -140); pl.x = q[0]; pl.z = q[1]; pl.y = LVS.Physics.groundY(q[0], q[1]); return new Promise((f) => setTimeout(() => f(LVS.State.state.renderer.info.memory.geometries), 2500)); })); }
  const more = grow[9] - grow[5]; if (more > 8) bad++;      // (from the sixth visit: by then the residents' clothes about the door have been drawn once)
  console.log("geometries after each of ten more visits", grow.join(" "));
  await b.close(); if (errs.length) console.log("errors:\n" + [...new Set(errs)].slice(0, 6).join("\n")); const pass = !bad && !errs.length; console.log(pass ? "TAJ PASS" : "TAJ FAIL"); process.exit(pass ? 0 : 1);
})();
