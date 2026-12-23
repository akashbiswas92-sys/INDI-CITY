/* The real Indian places (js/03u-bharat.js, js/03w-interiors.js), in the BUILT game: goes to each,
   then walks a 0.7 m wide body with the game's own physics through EVERY building's door, up every
   flight of its stairs to the roof, and rides its lift to every storey.
   Run: npm run build && npm run preview & node tests/bharat.test.cjs [place …]   (SHOTS=dir saves pictures) */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/", PL = process.argv.slice(2).length ? process.argv.slice(2) : ["mumbai", "jaipur", "varanasi", "amritsar"];
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 600 }, serviceWorkers: "block" })).newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message + "\n" + (e.stack || "").split("\n").slice(0, 4).join("\n"))); p.on("console", (m) => { if (/Bharat:|Climate/.test(m.text()) || (m.type() === "error" && /shader|THREE/i.test(m.text()))) errs.push(m.text().slice(0, 600)); });
  await p.goto(URL); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady, null, { timeout: 90000 });
  await p.evaluate(() => { if (LVS.Online && LVS.Online._pass && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); window.enterViceCity(); }); await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready(), null, { timeout: 90000 });
  let bad = 0;
  for (const k of PL) {
    const t = Date.now(), ok = await p.evaluate((k) => LVS.Bharat.go(k), k), ms = Date.now() - t;
    const r = await p.evaluate(() => {
      const P = LVS.Bharat._cur(), I = LVS.Interiors, PH = LVS.Physics, st = LVS.State.state, pl = st.player, keep = { x: pl.x, y: pl.y, z: pl.z }, o = { n: 0, door: [], stairs: [], lift: [], nstairs: 0, nlift: 0 }; if (!P) return null;
      const step = (tx, tz, max) => { for (let i = 0; i < max; i++) { const d = Math.hypot(tx - pl.x, tz - pl.z); if (d < 0.08) return true; const s = Math.min(0.1, d); I.note(); pl.x += (tx - pl.x) / d * s; pl.z += (tz - pl.z) / d * s; const q = PH.resolveCircle(pl.x, pl.z, 0.35, 0, 0, pl.y); pl.x = q.x; pl.z = q.z; pl.y += (PH.groundY(pl.x, pl.z, 0, pl.y) - pl.y) * 0.5; } return Math.hypot(tx - pl.x, tz - pl.z) < 0.25; };
      const put = (x, z, y) => { pl.x = x; pl.z = z; pl.y = y === undefined ? PH.groundY(x, z) : y; I.note(); };
      for (const R of P.recs) {
        if (!R.fl) continue; o.n++; I.reset(); I.open(R); const d = R.doors[0], id = (R.name || "") + "@" + Math.round(d.x - P.ox) + "," + Math.round(d.z - P.oz);
        const far = R.steps ? (R.steps.n - 1) * R.steps.t + 0.1 : 0.8; put(d.x + d.nx * far, d.z + d.nz * far, R.base - (R.steps ? R.steps.n * R.steps.rise : 0)); if (R.steps) o.steps = (o.steps || 0) + 1; if (!step(d.x - d.nx * 0.62, d.z - d.nz * 0.62, 60) || Math.abs(pl.y - R.base) > 0.1) { o.door.push(id); }
        if (R.shaft) { o.nstairs++; const s = R.shaft, F = s.F, h = s.w / 4 + 0.02, go = (u, v) => { const q = F(u, v); return step(q[0], q[1], 90); }; let q = F(-h, -0.6); put(q[0], q[1], R.base); let ok = true; for (let f = 0; f < R.fl && ok; f++) { ok = go(-h, s.run + 0.5) && go(h, s.run + 0.5) && go(h, -0.55) && Math.abs(pl.y - R.base - (f + 1) * R.fh) < 0.12 && (f === R.fl - 1 || go(-h, -0.55)); } if (!ok) o.stairs.push(id + " y" + (pl.y - R.base).toFixed(1) + "/" + (R.fl * R.fh).toFixed(1)); }
        if (R.lift) { o.nlift++; let ok = true; for (let f = R.fl - 1; f >= 0 && ok; f--) { const L = R.lift, q = L.F(0, 0.9), e = L.F(0, -0.62), g = R.fl - 1 - f; put(e[0], e[1], R.base + g * R.fh); I.call(R, g); for (let i = 0; i < 700 && L.at !== g; i++) I.update(0.05, P.recs); ok = L.at === g; put(e[0], e[1], R.base + g * R.fh); ok = ok && step(q[0], q[1], 40); I.call(R, f); for (let i = 0; i < 700 && L.at !== f; i++) { I.update(0.05, P.recs); pl.y += (PH.groundY(pl.x, pl.z, 0, pl.y) - pl.y) * 0.5; } ok = ok && step(e[0], e[1], 40) && Math.abs(pl.y - R.base - f * R.fh) < 0.15; } if (!ok) o.lift.push(id); }
      }
      I.reset(); Object.assign(pl, keep); return o;
    });
    if (!ok || !r) { bad++; console.log(k, "FAILED TO LOAD", errs.slice(0, 5)); continue; }
    bad += r.door.length + r.stairs.length + r.lift.length;
    console.log(k, "loaded in", ms + "ms;", r.n, "buildings,", r.steps, "with front steps; doors failed", r.door.length, "| stairs", r.nstairs, "failed", r.stairs.length, "| lifts", r.nlift, "failed", r.lift.length, r.door.slice(0, 4), r.stairs.slice(0, 4), r.lift.slice(0, 4));
    if (process.env.SHOTS) { await p.evaluate(() => { LVS.Climate.choose("kind", "clear"); LVS.Climate.choose("month", 1); LVS.Climate.snap(); LVS.Population.clock.min = 11 * 60; }); await p.waitForTimeout(4000); await p.screenshot({ path: process.env.SHOTS + "/" + k + ".png" }); console.log(JSON.stringify(await p.evaluate(() => LVS.State.state.renderer.info.render))); }
  }
  const home = await p.evaluate(async () => { const a = await LVS.Bharat.go("home"); return { a: a, cur: LVS.Bharat.current() || null, polys: LVS.Physics._counts().polys }; }); if (!home.a || home.cur || home.polys) { bad++; console.log("home FAILED", JSON.stringify(home)); }
  await b.close(); if (errs.length) console.log("errors:\n" + [...new Set(errs)].slice(0, 6).join("\n")); const pass = !bad && !errs.length; console.log(pass ? "BHARAT PASS" : "BHARAT FAIL"); process.exit(pass ? 0 : 1);
})();
