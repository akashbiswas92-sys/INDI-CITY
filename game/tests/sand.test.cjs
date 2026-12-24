/* Sand (js/03zf-sand.js) in the BUILT game: how fast you go on dry sand, wet sand and the promenade; how deep the
   feet sink; footprints where the feet were, wiped by waves and by time; a ball that stops short; a car that drives
   onto the beach and off again; nothing that isn't a number, and no more prints or dust than the limits.
   Run: npm run build && npm run preview & node tests/sand.test.cjs   (URL: SMOKE_URL) */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/";
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: "block" })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message + "\n" + (e.stack || "").split("\n").slice(0, 4).join("\n")));
  p.on("console", (m) => { if (/WebGLProgram|shader error/i.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await p.goto(URL); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady, null, { timeout: 90000 });
  await p.evaluate(() => { if (LVS.Online && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); window.enterViceCity(); });
  await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready() && LVS.State.state.player.root && LVS.State.state.player.rig && !LVS.State.state.player.rig.isProcedural, null, { timeout: 90000 });
  await p.waitForFunction(() => LVS.Population.ready() && (LVS.State.state.residents || []).some((q) => q.root && q.rig && !q.ride && !q.ctl && q.role !== "kid"), null, { timeout: 150000 });      // the people load after the city
  const r = await p.evaluate(async () => {
    const st = LVS.State.state, S = LVS.Sand, PH = LVS.Physics, C = LVS.Climate, pl = st.player, F = [], out = {}, dt = 1 / 30;
    const ck = (ok, m) => { if (!ok) F.push(m); }, r3 = (v) => Math.round(v * 1000) / 1000;
    C.choose("kind", "clear"); C.snap(); S.update(dt);
    const one = () => { st.elapsed += dt; LVS.__updatePlayer(dt); S.update(dt); }, steps = (n) => { for (let i = 0; i < n; i++) one(); };
    const go = (x, z) => { pl.x = x; pl.z = z; pl.y = PH.groundY(x, z); pl.vy = 0; pl.onGround = true; steps(20); };
    const walk = (yaw, n, run) => { st.camYaw = yaw; st.keys.KeyS = true; st.sprinting = !!run; const x = pl.x, z = pl.z; steps(n); st.keys.KeyS = false; st.sprinting = false; return Math.hypot(pl.x - x, pl.z - z) / (n * dt); };
    // --- where there is sand
    ck(S.at(30, 0) && !S.at(12.3, 0) && !S.at(0, 0) && !S.at(-60, 20), "sand in the wrong places");
    ck(S.at(40, -300) && !S.at(40, -235), "the north strip is sand, the sea link's deck is not");
    { let isl = 0; const R = LVS.Islands.mapRect; for (let i = 0; i < 6000 && isl < 5; i++) { const x = R.x0 + (R.x1 - R.x0) * ((i * 0.6180339) % 1), z = R.z0 + (R.z1 - R.z0) * ((i * 0.7548777) % 1); const s = S.at(x, z); if (s && s.soft > 0.3) isl++; } ck(isl >= 5, "no sand on the islands: " + isl); out.islandSand = isl; }
    // --- speeds (walking along the beach)
    const wetX = LVS.World.shoreX(-60) - 1.2;
    go(12.3, 60); const w0 = walk(0, 45), r0 = walk(0, 45, true); go(30, -60); const w1 = walk(0, 45), r1 = walk(0, 45, true);
    out.speed = { promenade: [r3(w0), r3(r0)], dry: [r3(w1), r3(r1)] };
    ck(Math.abs(w0 - 4.4) < 0.05 && Math.abs(r0 - 8.8) < 0.1, "the promenade changed your speed");
    ck(w1 / w0 > 0.7 && w1 / w0 < 0.82, "dry walking " + r3(w1 / w0)); ck(r1 / r0 > 0.6 && r1 / r0 < 0.74, "dry running " + r3(r1 / r0));
    let ws = 0, n = 0; for (let i = 0; i < 40; i++) { ws += S.pace(LVS.World.shoreX(i * 3) - 1.2, i * 3, false); n++; } out.speed.wet = r3(ws / n); ck(ws / n > 0.93, "wet sand is too slow " + ws / n);
    // --- sinking, and no jitter
    go(30, -60); const sinkDry = PH.groundY(30, -60) - pl.y; go(wetX, -60); const sinkWet = PH.groundY(pl.x, pl.z) - pl.y; go(12.3, 60); const sinkP = PH.groundY(12.3, 60) - pl.y;
    out.sinkCm = [sinkDry, sinkWet, sinkP].map((v) => r3(v * 100)); ck(sinkDry > 0.02 && sinkDry < 0.07 && sinkWet > 0.002 && sinkWet < 0.02 && Math.abs(sinkP) < 0.002, "sink depths " + out.sinkCm);
    go(20, -60); let worst = 0, y0 = pl.y; st.camYaw = Math.PI / 2; st.keys.KeyS = true; for (let i = 0; i < 180; i++) { one(); worst = Math.max(worst, Math.abs(pl.y - y0)); y0 = pl.y; } st.keys.KeyS = false; out.stepY = r3(worst); ck(worst < 0.035, "the ground jumps under you: " + worst);
    // out through a gap in the sea wall: a slope, not a hole and a step
    { let gz0 = null; for (let z = -60; z < 60 && gz0 === null; z += 0.2) { let ok = true; for (let x = 12.4; x < 20 && ok; x += 0.3) if (PH.resolveCircle(x, z, 0.45).hit) ok = false; if (ok) gz0 = z; }
      ck(gz0 !== null, "no gap in the wall to walk through"); let lo = 9, up = 0; for (let x = 15; x < 17; x += 0.02) { const a = PH.groundY(x, gz0 || 0); lo = Math.min(lo, a); up = Math.max(up, Math.abs(a - PH.groundY(x + 0.02, gz0 || 0))); }
      go(14.6, gz0 || 0); let w2 = 0, yy = pl.y; st.camYaw = Math.PI / 2; st.keys.KeyS = true; for (let i = 0; i < 25; i++) { one(); w2 = Math.max(w2, Math.abs(pl.y - yy)); yy = pl.y; } st.keys.KeyS = false; out.gap = { low: r3(lo), step: r3(up), fall: r3(w2), x: r3(pl.x) }; ck(lo > 0.05 && up < 0.02 && w2 < 0.045 && pl.x > 16.5, "the ground dips in the wall's gap " + JSON.stringify(out.gap)); }
    // --- a jump: lower, and it lands
    const hop = (x, z) => { go(x, z); pl.vy = C.jump(); pl.onGround = false; let top = pl.y; const b0 = pl.y; for (let i = 0; i < 60; i++) { one(); top = Math.max(top, pl.y); } return [top - b0, pl.onGround]; };
    const j0 = hop(12.3, 60), j1 = hop(30, 80); out.jump = [r3(j0[0]), r3(j1[0])]; ck(j1[0] < j0[0] && j1[0] > j0[0] * 0.7 && j0[1] && j1[1], "jump " + out.jump);
    // --- footprints: at the feet, left and right, a step apart
    // (where the ankles really are is read from the skeleton here, frame by frame: every print must lie where that foot then stands still)
    const bone = new THREE.Vector3(), ankles = () => [19, 20].map((k) => { pl.rig.bones[k].getWorldPosition(bone); return [bone.x, bone.z]; });
    const trail = (run, n) => {
      go(30, 100); const T0 = st.elapsed, H = []; st.camYaw = 0; st.keys.KeyS = true; st.sprinting = run; for (let i = 0; i < n; i++) { one(); H.push({ t: st.elapsed, z: pl.z, a: ankles() }); } st.keys.KeyS = false; st.sprinting = false;
      const L = S.prints().filter((q) => q.who === "you" && q.t > T0 && (q.kind === "shoe" || q.kind === "bare")); let off = 0, plants = 0; const slides = [0, 0];
      L.forEach((q) => { const i = H.findIndex((h) => Math.abs(h.t - q.t) < 0.004), k = q.left ? 0 : 1, m = H[Math.min(n - 1, i + 1)], a = H[i].a[k]; off = Math.max(off, Math.hypot(q.x - a[0] - Math.sin(q.yaw) * 0.075, q.z - a[1] - Math.cos(q.yaw) * 0.075)); slides.push(Math.hypot(m.a[k][0] - a[0], m.a[k][1] - a[1]) / Math.max(1e-3, m.z - H[i].z)); });
      [0, 1].forEach((k) => { for (let i = 2; i < n - 2; i++) { const o = (d) => H[i + d].a[k][1] - H[i + d].z; if (o(0) > 0.1 && o(0) >= o(-1) && o(0) > o(1) && o(0) > o(-2) && o(0) > o(2)) plants++; } });
      const gaps = L.slice(1).map((q, i) => Math.hypot(q.x - L[i].x, q.z - L[i].z));
      const slide = slides.sort((a, b) => b - a)[1];      // (the one step that starts the walk may still be sliding)
      return { n: L.length, left: L.filter((q) => q.left).length, plants, step: r3(gaps.reduce((a, c) => a + c, 0) / Math.max(1, gaps.length)), off: r3(off), slide: r3(slide), across: r3(Math.max(...L.map((q) => Math.abs(q.x - 30)))), L, walked: H[n - 1].z - 100 };
    };
    let t0; const tw = trail(false, 90), tr = trail(true, 70), L = tw.L, v = tw.walked / 3; delete tw.L; delete tr.L; out.prints = { walk: tw, run: tr };
    [["walking", tw], ["running", tr]].forEach(([nm, q]) => ck(q.n >= 4 && Math.abs(q.n - q.plants) <= 2 && Math.abs(q.left * 2 - q.n) <= 2 && q.off < 0.1 && q.slide < 0.6 && q.across < 0.35, nm + " footprints are not where the feet were put down " + JSON.stringify(q)));
    // a landing presses both feet in, where they are
    { go(30, 80); pl.vy = C.jump(); pl.onGround = false; const T0 = st.elapsed; steps(60); const a = ankles(), Q = S.prints().filter((q) => q.who === "you" && q.t > T0), d = [0, 1].map((k) => Math.min(9, ...Q.filter((q) => q.left === !k).map((q) => Math.hypot(q.x - a[k][0], q.z - a[k][1])))); out.landing = d.map(r3); ck(Math.max(...d) < 0.2, "landing prints away from the feet " + out.landing); }
    const mid = (() => { let d = 1e9; const z = 100 + v * 1.5; L.forEach((q) => { d = Math.min(d, Math.hypot(q.x - 30, q.z - z)); }); return d; })(); ck(mid < 1.5, "no print where you walked");
    go(12.3, 60); t0 = st.elapsed; walk(0, 40); ck(!S.prints().some((q) => q.t > t0 && q.who === "you"), "prints on the promenade");
    // --- washed away by a wave, worn away by time
    const zz = 40, xx = LVS.World.shoreX(zz) - 2.2; for (let i = 0; i < 400 && S.run(zz, st.elapsed) > 0.5; i++) { st.elapsed += dt; S.update(dt); }
    const id = S.stamp({ kind: "shoe", x: xx, z: zz, yaw: 0, who: "wave" }), dry = S.stamp({ kind: "shoe", x: 30, z: zz, yaw: 0, who: "dry" }), had = S.prints().some((q) => q.who === "wave"), before = S.stats();
    let gone = -1; for (let i = 0; i < 30 * 40 && gone < 0; i++) { st.elapsed += dt; S.update(dt); if (!S.prints().some((q) => q.who === "wave")) gone = i * dt; }
    out.washedAfter = r3(gone); ck(id >= 0 && dry >= 0 && had && gone >= 0 && S.stats().washed > before.washed && S.prints().some((q) => q.who === "dry"), "the wave didn't wash it away " + gone);
    for (let i = 0; i < 90; i++) { st.elapsed += 1.5; S.update(dt); } ck(!S.prints().some((q) => q.who === "dry"), "a print never wears away");
    // --- the others leave prints too, sink as you do, and go slower
    { go(30, -56); const R = st.residents.filter((q) => q.root && q.rig && !q.ride && !q.ctl && q.role !== "kid")[0], P0 = st.elapsed; let nR = 0, sunk = 0, y = 0; const cz0 = -58;
      if (R) { R.x = 32; R.z = cz0; R.trip = null; R.lie = 0; for (let i = 0; i < 180; i++) { R.state = "walk"; R.path = [{ x: 32, z: cz0 + 40 }]; R.act = R.act || "stroll"; st.elapsed += dt; LVS.Population.update(dt); R.root.visible = true; R.root.updateMatrixWorld(true); S.update(dt); }
        nR = S.prints().filter((q) => q.t > P0 && q.who !== "you" && Math.abs(q.x - 32) < 1.5).length; sunk = PH.groundY(R.x, R.z) - R.y; y = R.z - cz0; }
      out.others = { prints: nR, sunk: r3(sunk), walked: r3(y) }; ck(R && y > 2 && nR >= 3 && sunk > 0.02 && sunk < 0.07, "a resident on the sand " + JSON.stringify(out.others)); }
    // --- a wave wets the sand, and it dries
    let hi = 0, lo = 1; for (let i = 0; i < 600; i++) { const w = S.washWet(2.2, 0, st.elapsed + i / 20); hi = Math.max(hi, w); lo = Math.min(lo, w); } out.wash = [r3(lo), r3(hi)]; ck(hi === 1 && lo < 0.7, "wash " + out.wash);
    C.choose("kind", "rain"); C.snap(); const rw = S.at(30, 0); C.choose("kind", "clear"); C.snap(); ck(rw.wet > 0.8 && S.at(30, 0).wet < 0.1, "rain doesn't wet the beach");
    // --- a ball rolls less far, bounces less
    const roll = (x, z) => { LVS.Props.clear(); const o = LVS.Props.add("ball", x, PH.groundY(x, z) + 0.12, z); o.vz = 5; let i = 0; for (; i < 900 && (i < 5 || Math.hypot(o.vx, o.vz) > 0.05); i++) LVS.Props.update(1 / 60); return Math.abs(o.z - z); };
    const drop = (x, z) => { LVS.Props.clear(); const o = LVS.Props.add("ball", x, PH.groundY(x, z) + 1.6, z); let hit = false, top = 0; for (let i = 0; i < 240; i++) { LVS.Props.update(1 / 60); if (o.y - 0.12 < PH.groundY(o.x, o.z) + 0.03) hit = true; else if (hit) top = Math.max(top, o.y - 0.12 - PH.groundY(o.x, o.z)); } return top; };
    pl.x = 12.3; pl.z = 90; const ba = Math.max(roll(8.7, 60), roll(8.7, 20), roll(8.7, 100)), bb = roll(30, 60), da = drop(8.7, 60), db = drop(30, 60); LVS.Props.place(null); out.ball = { paving: [r3(ba), r3(da)], sand: [r3(bb), r3(db)] };
    ck(bb < ba * 0.35 && bb > 0.3, "ball rolls " + r3(ba) + " / " + r3(bb)); ck(db < da * 0.3, "ball bounces " + r3(da) + " / " + r3(db)); ck(S.stats().stamped > 0, "nothing stamped");
    // --- a car: down through a gap in the sea wall, about, and off again
    const c = st.cars.filter((q) => !q.auto && !q.isPolice && LVS.Vehicles.footprint(q).hz < 2.4)[0]; Object.assign(c, { parked: false, isPlayer: true, speed: 0, steer: 0, yaw: Math.PI / 2, onFerry: null }); c.mesh.rotation.set(0, Math.PI / 2, 0); pl.inVehicle = c; const cars = st.cars; st.cars = [c];
    const drive = (n, gas, to) => { let mx = 0; for (let i = 0; i < n; i++) { st.keys.KeyW = !!gas; if (to !== undefined) { let e = to - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); st.joyX = Math.max(-1, Math.min(1, -e * 2.5)); } else st.joyX = 0; st.elapsed += dt; LVS.Vehicles.update(dt, st); S.update(dt); mx = Math.max(mx, Math.abs(c.speed)); } st.keys.KeyW = false; st.joyX = 0; return mx; };
    let gz = null; for (let z = -120; z < 120 && gz === null; z += 0.2) { let ok = true; for (let x = 12.8; x < 30 && ok; x += 0.4) if (PH.resolveCircle(x, z, 1.02).hit) ok = false; if (ok) gz = z; } ck(gz !== null, "no gap in the sea wall wide enough for a car"); gz = r3(gz || 0);
    c.mesh.position.set(13.5, 0.17, gz); drive(150, true, Math.PI / 2); out.car = { gap: gz, on: r3(c.mesh.position.x) }; ck(c.mesh.position.x > 24 && S.at(c.mesh.position.x, c.mesh.position.z), "the car didn't get onto the beach");
    drive(200, true, Math.PI / 2); ck(c.mesh.position.x <= LVS.World.shoreX(c.mesh.position.z) + 0.1, "the car went into the sea");
    const ty = S.prints().filter((q) => q.kind === "tyre"); out.car.tracks = ty.length; ck(ty.length > 20, "no tyre tracks");
    c.speed = 0; c.mesh.position.set(34, PH.groundY(34, gz), gz); c.yaw = -Math.PI / 2; const top = drive(60, true, -Math.PI / 2); out.car.from0 = r3(top); ck(top > 1.5, "the car is stuck in the sand"); drive(330, true, -Math.PI / 2); out.car.off = r3(c.mesh.position.x); ck(c.mesh.position.x < 15.5, "the car didn't leave the beach");
    // every kind of vehicle can get going on the softest sand
    const acc = { bus: 2.8, truck: 3.2, auto: 4.2 }; Object.keys(acc).forEach((k) => { let v1 = 0; const m = { mesh: { position: { x: 34, z: 0 } } }; for (let i = 0; i < 90; i++) v1 = S.drag(m, v1 + acc[k] * dt, true, acc[k], dt); out.car[k] = r3(v1); ck(v1 > 1, k + " is stuck: " + v1); });
    st.cars = cars; c.isPlayer = false; pl.inVehicle = null;
    // --- limits, and nothing that isn't a number
    for (let i = 0; i < 4000; i++) S.stamp({ kind: ["shoe", "tyre", "dent", "scuff"][i % 4], x: 25 + (i % 20), z: (i % 300) - 150, yaw: i }); S.puff(30, 0, 0, 900, 1); S.update(dt);
    const T = S.stats(), mesh = st.scene.getObjectByName("sand-prints"); out.stats = Object.assign({}, T, { ms: r3(T.ms) }); ck(T.live <= T.max && T.max <= 1500 && T.dust <= 220 && mesh.geometry.instanceCount <= T.max, "past the limits");
    ck(![...mesh.geometry.attributes.a0.data.array].some((q) => !isFinite(q)), "NaN in the prints"); let bad = 0; for (let x = 16; x < 60; x += 0.7) for (let z = -460; z < 208; z += 3.3) { const h = PH.groundY(x, z), s = S.at(x, z); if (!isFinite(h) || h > 12 || h < -4 || s && !(s.wet >= 0 && s.wet <= 1 && s.soft >= 0 && s.soft <= 1 && s.depth >= 0 && s.depth < 0.08)) bad++; } ck(!bad, "bad heights or wetness: " + bad);
    // --- into the sea and out again
    go(LVS.World.shoreX(20) - 1, 20); st.camYaw = Math.PI / 2; st.keys.KeyS = true; for (let i = 0; i < 90 && !pl.swim; i++) one(); const swam = !!pl.swim; st.camYaw = -Math.PI / 2; for (let i = 0; i < 400 && (pl.swim || i < 40); i++) one(); st.keys.KeyS = false; ck(swam && !pl.swim && S.at(pl.x, pl.z), "in or out of the sea: " + swam + " " + !!pl.swim); steps(20); ck(Math.abs(PH.groundY(pl.x, pl.z) - pl.y) < 0.08, "not standing on the sand after a swim");
    go(12.3, 60); out.fail = F; return out;
  });
  await p.waitForTimeout(1500); await b.close(); console.log(JSON.stringify(r)); if (errs.length) console.log("errors:\n" + [...new Set(errs)].slice(0, 6).join("\n"));
  const pass = !r.fail.length && !errs.length; console.log(pass ? "SAND PASS" : "SAND FAIL"); process.exit(pass ? 0 : 1);
})();
