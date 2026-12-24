/* 🏠 The home district must live exactly as it did before the residents of the real places came (js/06dd-locals.js):
   the same people, the same day, the same steps, the same things saved. Compared with tests/locals.baseline.json,
   which was recorded from the game before that work began.
   SMOKE_URL=http://localhost:4173/ node tests/localshome.test.cjs            compare (with LVS.Locals as built)
   ... node tests/localshome.test.cjs --without                               compare with LVS.Locals taken away
   ... node tests/localshome.test.cjs --record                                write the baseline anew (only from code you trust)

   How it is made repeatable: while everything loads the frame clock stands still (dt 1 ms, nothing drawn). Then
   everybody is put back to the start of day 1, Math.random and the clocks are fixed, the autos are replaced by a
   plain stand-in, and Population.update is stepped by hand in one go. */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const url = process.env.SMOKE_URL || "http://localhost:4173/", file = path.join(__dirname, "locals.baseline.json");
const record = process.argv.includes("--record"), without = process.argv.includes("--without");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 }, serviceWorkers: "block" })).newPage(), errs = [];
  let bad = 0; const ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad++; };
  p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(240000);
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window); window.__rafT = 1000; window.__hold = false; window.__kept = [];
    window.requestAnimationFrame = (f) => raf(() => { if (window.__hold) window.__kept.push(f); else f(window.__rafT); });
  });
  await p.goto(url); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady);
  await p.evaluate(() => { if (LVS.Online && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); const P = LVS.Population, up = P.update; window.__n = 0; P.update = (dt) => { window.__n++; return up(dt); };     // (counted: who is animated on which frame goes by the count)
    LVS.State.state.renderer.render = (s, c) => { s.updateMatrixWorld(); c.updateMatrixWorld(); }; enterViceCity(); });
  await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready() && LVS.Population.ready() && LVS.Population.all().every((R) => R.root));
  await p.waitForFunction(() => LVS.Bodies.slots().every((s) => LVS.Population._kinds[s.id]), null, { timeout: 120000 }).catch(() => console.log("note  some bodies did not load"));
  // everybody in the body they should have by now (the bodies arrive one after another while it loads)
  await p.waitForFunction(() => { const P = LVS.Population; P.all().forEach((R) => P.refit(R)); return P.all().every((R) => R.root && (R.form || R.kind) === P.wantForm(R)); }, null, { timeout: 60000, polling: 500 }).catch(() => console.log("note  not everybody has settled"));
  await p.waitForTimeout(3000);
  if (without) await p.evaluate(() => { LVS.Locals = undefined; });
  const got = await p.evaluate(() => {
    window.__hold = true;
    const P = LVS.Population, st = LVS.State.state, all = P.all(), out = {}, dt = 1 / 30;
    const r6 = (v) => typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v;
    LVS.Society.override = null;                       // hunger and tiredness follow the seconds since loading: not part of this
    // --- who they are
    P.clock.day = 1; P.clock.min = 440;
    out.people = all.map((R) => [R.id, R.name, R.kind, R.role, R.seed, R.outfit, R.bed || null, R.seat === undefined ? null : R.seat, r6(R.bathAt || 0), r6(R.washAt || 0), r6(R.jit), r6(R.height), r6(R.skin),
      R.family.id, R.family.home.id, R.family.home.label || null, R.family.cook === R ? 1 : 0, R.job ? R.job.kind + "@" + R.job.place.label : null]);
    out.families = P.families().map((f) => [f.id, f.surname, f.home.id, f.members.map((R) => R.id).join(" ")]);
    // --- what each wants to do, days 1 to 4, every 0.1 h: "act from-step"
    out.wanted = all.map((R) => { const d = []; for (let day = 1; day <= 4; day++) { P.clock.day = day; let was = null, s = ""; for (let i = 0; i <= 240; i++) { const a = P.wanted(R, i / 10); if (a !== was) { s += (s ? " " : "") + a + i; was = a; } } d.push(s); } return d; });
    // --- how they live it
    let seed = 1, tnow = 5e6; const rnd = Math.random, pn = performance.now, dn = Date.now;
    const mulberry = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rngOf = (s) => { let n = s; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
    const autos = LVS.Autos, traffic = LVS.Traffic, talk = LVS.Talk, fight = LVS.Fight, f32 = new Float64Array(1), u8 = new Uint8Array(f32.buffer);
    const run = (speed, steps, px, pz) => {
      seed = 99; Math.random = mulberry; tnow = 5e6; performance.now = () => tnow; Date.now = () => 1.7e12 + tnow;
      const waiting = [];                               // the autos: come after 4 s, there after 4 more
      LVS.Autos = { count: autos.count, autos: () => [], request: (R, a, z, cb) => { const q = { status: "wait", cb, t: 0, R }; waiting.push(q); return q; }, cancel: (q) => { const i = waiting.indexOf(q); if (i >= 0) waiting.splice(i, 1); }, driverSpot: () => null, boardDriver: () => false, endShift: () => {} };
      LVS.Traffic = { driverSpot: () => null, boardDriver: () => false, endShift: () => {}, jobText: () => null };      // (cars, fights and talk have their own clocks and dice)
      let faces = 0; LVS.Fight = { init: () => {}, update: () => {} }; LVS.Talk = { update: () => {}, face: (R, rig, d, d2) => { faces += rig ? d2 : 0; } };
      // what the animator is asked to show (the bones themselves also depend on which body had loaded by then)
      const animate = LVS.Animator.update, rigOf = new Map(); LVS.Animator.update = (rig, mode, t, rest, clip) => { const R = rigOf.get(rig); if (R) { let h = add(add(R._shown || 7, mode), t); const q = clip && clip.pose; if (q) { h = add(h, q.duration || 0); if (q.frames) h = add(h, q.frames.length + (q.frames[0].hipsY || 0) + (q.frames[1] || q.frames[0]).spineX); } R._shown = h; } return animate(rig, mode, t, rest, clip); };
      P.clock.day = 1; P.clock.min = 440; P.clock.speed = speed; st.elapsed = 100;
      const pl = st.player; pl.x = px; pl.z = pz; pl.y = LVS.Physics.groundY(px, pz); pl.inVehicle = null;
      st.camera.position.set(px, 12, pz + 20); st.camera.lookAt(px, 0, pz - 20); st.camera.updateMatrixWorld(true);
      P.clock.speed = 0; if (speed === 1) { P.update(0.3); P.update(5 / 30); }      // (their quarter-second for thinking begins where it did when the baseline was recorded: it would else depend on how long loading took)
      while (window.__n % 360) P.update(0); P.clock.speed = speed;
      all.forEach((R) => { ["ride", "trip", "talk", "gest", "ctl", "swim", "wantShop", "wantPlace", "goHome", "bareSince", "convo", "order"].forEach((k) => { if (R[k]) R[k] = null; }); R.tripReady = undefined; R.noTripDay = undefined; R.ferryNext = false; R.path = []; R.exitPts = R.exitIn = null; P.release(R); });
      P.families().forEach((f) => { f.home.building.occ = {}; f.home.building.bathBy = null; });
      all.forEach((R) => { R.rnd = rngOf(R.seed * 7 + 13); R.stuck = 0; R.timer = 0; R.yaw = 0; R.vx = R.vz = 0; R.animT = 0; R.state = "stay"; R.face = null; P.begin(R, P.wanted(R, 440 / 60), true); });
      const H = all.map(() => 2166136261), D = all.map(() => 2166136261), snaps = [], add = (h, v) => { if (typeof v === "number") { f32[0] = v === 0 ? 0 : v; for (let i = 0; i < 8; i++) h = Math.imul(h ^ u8[i], 16777619); } else { const s = String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); } return h; };
      let seen = 0; all.forEach((R) => { rigOf.set(R.rig, R); });
      for (let i = 0; i < steps; i++) {
        st.elapsed += dt; tnow += 1000 / 30; P.update(dt);
        for (const q of waiting.slice()) { q.t += dt; if (q.t > 4 && q.status === "wait") { q.status = "riding"; q.cb.boarded(); } else if (q.t > 8) { waiting.splice(waiting.indexOf(q), 1); q.cb.arrived(); } }
        all.forEach((R, k) => {
          let h = H[k]; [R.act, R.state, R.x, R.z, R.yaw, R.doing, R.pose, R.lie, R.timer].forEach((v) => { h = add(h, v); }); H[k] = h;
          h = D[k]; const v = !!R.root.visible; h = add(h, R.y); h = add(h, v); h = add(h, !!R.shadow); if (v) { seen++; const g = R.root; [g.position.x, g.position.y, g.position.z, g.rotation.x, g.rotation.y].forEach((q) => { h = add(h, q); }); h = add(h, R._shown || 0); R._shown = 0; } D[k] = h;
        });
        if ((i + 1) % (steps / 10) === 0) snaps.push(all.map((R) => [R.act, R.state, r6(R.x), r6(R.z), r6(R.y)]));
      }
      LVS.Autos = autos; LVS.Traffic = traffic; LVS.Fight = fight; LVS.Talk = talk; LVS.Animator.update = animate; Math.random = rnd; performance.now = pn; Date.now = dn;
      return { move: H.map((h) => (h >>> 0).toString(36)), draw: D.map((h) => (h >>> 0).toString(36)), snaps, seen, faces: r6(faces), end: P.clock.day + " " + r6(P.clock.min) };
    };
    out.slow = run(1, 6000, -60, 0);          // as you live it: 200 game minutes from 7:20
    out.fast = run(8, 6000, -100, 60);        // a day and more
    P.clock.speed = 1;
    return out;
  });
  // --- what is saved: five game hours of the whole game, at home
  got.saves = await p.evaluate(async () => {
    const P = LVS.Population; P.clock.day = 1; P.clock.min = 440; P.clock.speed = 60; window.__hold = false; const F = window.__kept.splice(0), go = () => { window.__rafT += 50; if (P.clock.min < 740) requestAnimationFrame(go); };
    F.forEach((f) => requestAnimationFrame(f)); go(); while (P.clock.min < 740) await new Promise((r) => setTimeout(r, 100));
    window.dispatchEvent(new Event("visibilitychange")); await new Promise((r) => setTimeout(r, 1500));
    const o = {}; Object.keys(localStorage).sort().forEach((k) => { let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) {} o[k] = v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort() : typeof v; }); let ids = {}; try { const s = JSON.parse(localStorage.getItem("lvs-society") || "{}"); Object.keys(s).forEach((k) => { if (s[k] && typeof s[k] === "object" && !Array.isArray(s[k])) ids[k] = Object.keys(s[k]).sort(); }); } catch (e) {} return { keys: o, society: ids };
  });
  await b.close();
  if (record) { fs.writeFileSync(file, "{\n" + Object.keys(got).map((k) => JSON.stringify(k) + ": " + (Array.isArray(got[k]) ? "[\n" + got[k].map((v) => JSON.stringify(v)).join(",\n") + "\n]" : JSON.stringify(got[k]))).join(",\n") + "\n}\n"); console.log("recorded " + got.people.length + " people, drawn " + got.slow.seen + " + " + got.fast.seen + " times", errs.slice(0, 3)); return; }
  const base = JSON.parse(fs.readFileSync(file, "utf8")), S = JSON.stringify, ids = base.people.map((q) => q[0]);
  const diff = (a, c) => a.map((v, i) => (S(v) === S(c[i]) ? null : ids[i])).filter(Boolean);
  console.log(without ? "(LVS.Locals taken away)" : "(LVS.Locals as built)");
  ok(S(got.people) === S(base.people), got.people.length + " home people are who they were " + diff(base.people, got.people).slice(0, 5));
  ok(S(got.families) === S(base.families), got.families.length + " home families, homes and members");
  ok(S(got.wanted) === S(base.wanted), "wanted(R, h), every 0.1 h of days 1 to 4 " + diff(base.wanted, got.wanted).slice(0, 5));
  [["slow", "6000 steps at x1"], ["fast", "6000 steps at x8"]].forEach(([k, t]) => {
    let far = 0; base[k].snaps.forEach((s, i) => s.forEach((q, j) => { const g = got[k].snaps[i][j]; if (g[0] !== q[0] || g[1] !== q[1]) far = 1e9; far = Math.max(far, Math.abs(g[2] - q[2]), Math.abs(g[3] - q[3]), Math.abs(g[4] - q[4])); }));
    ok(far <= 1e-6 + 1e-9 && got[k].end === base[k].end, t + ": act, state and place at ten moments, furthest apart " + far);
    const m = diff(base[k].move, got[k].move), d = diff(base[k].draw, got[k].draw);
    ok(!m.length, t + ": act, state, x, z, yaw, words, pose identical at every step" + (m.length ? ", but for " + m.length + ": " + m.slice(0, 6) : ""));
    ok(!d.length && got[k].seen === base[k].seen && got[k].faces === base[k].faces, t + ": height, visibility, shadow, body and clip identical at every step (" + got[k].seen + " drawings)" + (d.length ? ", but for " + d.length + ": " + d.slice(0, 6) : ""));
  });
  const mum = Object.keys(got.saves.keys).filter((k) => /mum|local(s|ity)/i.test(k)), extra = Object.keys(got.saves.keys).filter((k) => !(k in base.saves.keys) && !/^lvs-skills/.test(k));
  ok(!mum.length, "nothing of the real places' residents is saved at home " + mum); ok(!extra.length, "no new kinds of saves " + extra);
  ok(S(got.saves.society) === S(base.saves.society), "lvs-society holds the same entries");
  ok(!errs.length, "no page errors " + errs.slice(0, 3));
  console.log(bad ? bad + " FAILED" : "all good"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
