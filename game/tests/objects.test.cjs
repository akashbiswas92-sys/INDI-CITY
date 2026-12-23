/* The everyday places, houses of worship and 🧩 objects of the real Indian places, in the BUILT game: opens one
   building of every use and faith and checks what stands in it and that ✋ USE works there; swims in the pool; moves,
   hides and puts back an idol, a cart and a building; puts every piece in World Studio's library into the world.
   Run: npm run build && npm run preview & node tests/objects.test.cjs [place …] */
"use strict";
const { chromium } = require("playwright");
const URL = process.env.SMOKE_URL || "http://localhost:4173/", PL = process.argv.slice(2).length ? process.argv.slice(2) : ["mumbai", "jaipur", "varanasi", "amritsar"];
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: "block" })).newPage(), errs = []; let bad = 0;
  p.on("pageerror", (e) => errs.push(e.message + "\n" + (e.stack || "").split("\n").slice(0, 4).join("\n")));
  await p.goto(URL); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady, null, { timeout: 90000 });
  await p.evaluate(() => { if (LVS.Online && LVS.Online._pass && LVS.Online.gated && LVS.Online.gated()) LVS.Online._pass(); LVS.Quality.set("low"); window.enterViceCity(); }); await p.waitForFunction(() => LVS.State.state.appMode === "game" && LVS.Islands.ready(), null, { timeout: 90000 });
  for (const k of PL) {
    const r = await p.evaluate(async (k) => {
      const out = { fail: [], uses: {}, faith: {} }, ck = (ok, m) => { if (!ok) out.fail.push(m); }; if (!await LVS.Bharat.go(k)) return { fail: ["did not load"] };
      const I = LVS.Interiors, O = LVS.Objects, D = LVS.Daily, st = LVS.State.state, pl = st.player, PH = LVS.Physics; let P = LVS.Bharat._cur(); const all = P.objs.length;
      const by = {}; P.recs.forEach((R) => { const g = R.temple ? "f:" + R.temple.faith : R.use ? "u:" + R.use : 0; if (g) (by[g] || (by[g] = [])).push(R); });
      for (const g in by) { let n = 0, hots = 0, best = 0, bare = 0; by[g].forEach((R) => { I.reset(); I.open(R); const c = (R.objs || []).length; n += c; best = Math.max(best, c); if (R.temple ? R.altar : (R.hots || []).length) hots++; if (!c) bare++; }); out[g[0] === "f" ? "faith" : "uses"][g.slice(2)] = by[g].length + "×~" + Math.round(n / by[g].length) + (bare ? " (" + bare + " too small)" : ""); ck(best > 1, g + " nothing inside"); if (g[0] === "u") ck(hots === by[g].length, g + " no USE in " + (by[g].length - hots)); else ck(hots > 0, g + " no altar"); }
      I.reset();
      // swim
      const q = P.data.things.find((t) => t[0] === "pool"); if (q) { const yaw = q[3] / 100, W = (u, v) => [q[1] / 100 + P.ox + u * Math.cos(yaw) + v * Math.sin(yaw), q[2] / 100 + P.oz - u * Math.sin(yaw) + v * Math.cos(yaw)]; let y0 = null, big = 0; for (let v = 7.4; v > 3; v -= 0.05) { const w = W(0, v), y = PH.groundY(w[0], w[1]); if (y0 !== null) big = Math.max(big, Math.abs(y - y0)); y0 = y; ck(!PH.resolveCircle(w[0], w[1], 0.35, 0, 1.7, y).hit, "pool steps blocked at " + v.toFixed(1)); } ck(big < 0.45, "pool step " + big.toFixed(2)); const w = W(0, -0.5); ck(LVS.Swim.isSea(w[0], w[1]), "no water in the pool"); out.pool = true; } else ck(false, "no pool");
      // move, hide, put back: an idol or altar, a cart, a building
      const T = P.recs.find((R) => R.temple && (I.reset(), I.open(R), (R.objs || []).length > 1)); const say = (id) => O.here().find((o) => o.id === id);
      if (T) { let o = T.objs[0]; const id = o.id, x = o.x, z = o.z; O.choose(o); O.act("right"); o = say(id); ck(o && Math.hypot(o.x - x, o.z - z) > 0.3, "idol did not move"); O.act("hide"); ck(O.get(id).hide, "idol not hidden"); O.act("reset"); o = say(id); ck(o && Math.hypot(o.x - x, o.z - z) < 0.01, "idol not back"); }
      I.reset(); const c = P.objs.find((o) => /^cart/.test(o.part || "")); if (c) { const n = P.hots.length; O.choose(c); O.act("hide"); ck(P.hots.length === n - 1, "cart still sells when hidden"); O.act("reset"); ck(P.hots.length === n, "cart not back"); }
      const h = P.objs.find((o) => o.cat === "building" && o.floors), nr = P.recs.length; O.choose(h); O.act("hide"); await LVS.Bharat.reload(); P = LVS.Bharat._cur(); ck(P.recs.length === nr - 1, "building not hidden: " + nr + " → " + P.recs.length); O.choose(P.objs.find((o) => o.id === h.id)); O.act("reset"); await LVS.Bharat.reload(); P = LVS.Bharat._cur(); ck(P.recs.length === nr, "building not back"); ck(!Object.keys(JSON.parse(localStorage.getItem("lvs-place-objects-v1") || "{}")).length, "changes left behind"); out.objects = all; return out;
    }, k);
    bad += r.fail.length; console.log(k, r.objects, "objects | uses", JSON.stringify(r.uses), "| faiths", JSON.stringify(r.faith), "|", r.fail.length ? "FAILED " + r.fail.slice(0, 8).join("; ") : "ok");
  }
  if (PL.indexOf("mumbai") >= 0) { const s = await p.evaluate(async () => { await LVS.Bharat.go("home"); const L = LVS.Objects.library(), f = []; L.forEach((l) => { try { const it = LVS.WorldStudio.placeAt(l.id, 20, 40, 0, 1); if (!it || !it._g || !it._size || !(it._size[1] > 0.02)) f.push(l.id); } catch (e) { f.push(l.id + ": " + e.message); } }); localStorage.removeItem("lvs-world-v1"); return { n: L.length, f }; }); bad += s.f.length; console.log("World Studio pieces", s.n, "failed", s.f); }
  await b.close(); if (errs.length) console.log("errors:\n" + [...new Set(errs)].slice(0, 6).join("\n")); const pass = !bad && !errs.length; console.log(pass ? "OBJECTS PASS" : "OBJECTS FAIL"); process.exit(pass ? 0 : 1);
})();
