/* 👪 The footpaths the residents of a real place walk, and a check of who lives there (js/06db-localsdata.js).

   node tools/bharat/people.mjs mumbai <port> [picture.png [x0 z0 width depth]]
       looks at the place in the BUILT game served on that port (trees, poles, stalls, parked cars and shop fronts exist only there),
       makes assets/bharat/<place>.ways.json, checks everything, and draws the net on the map if a picture is wanted
   node tools/bharat/people.mjs mumbai --check
       only the checks that need no game (also in tests/localsdata.test.cjs)

   The net: the crowd's own footpaths (js/03zd-citylife.js), straightened; joined at corners, over the road where it is about at its
   narrowest, and to the nearest path from every street door, stall and spot in the data. One connected piece.
   File: { v: 1, nodes: [x, z, ...] in dm, edges: [a, b, cross, ...] (cross 1: over a road), doors: { building: node },
   len: { person: { work, school, sea, market, play } } in metres from their street door }. */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, "../.."), N = 1600, NEAR = 80, hyp = Math.hypot, require = createRequire(import.meta.url);

/* ---------------- what is written down ---------------- */
export function load(key) {
  const D = JSON.parse(fs.readFileSync(path.join(GAME, "assets/bharat", key + ".json"))), box = { window: {} }; box.window.LVS = box.LVS = {}; vm.runInNewContext(fs.readFileSync(path.join(GAME, "js/06db-localsdata.js"), "utf8"), box);
  const at = new RegExp("\\b" + key + ": \\{[^\\n]*?spawn: \\[([^\\]]+)\\]").exec(fs.readFileSync(path.join(GAME, "js/03u-bharat.js"), "utf8")), spawn = at[1].split(",").map(Number);      // (where one arrives)
  const L = JSON.parse(JSON.stringify(box.LVS.LocalsData[key])), f = path.join(GAME, L.ways); return { key, D, L, spawn, W: fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null };
}
const bid = (key, B) => key + ":b" + B[5][0] + "_" + B[5][1], doorAt = (id) => { const q = /:b(-?\d+)_(-?\d+)$/.exec(id); return [q[1] / 100, q[2] / 100]; };
// the map in half metres: 1 road; a building or the sea
function raster(D) {
  const road = new Uint8Array(N * N), shut = new Uint8Array(N * N);
  const fill = (rings, to) => { let a = 1e9, b = -1e9; const E = []; rings.forEach((r) => { for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, p = [(r[i] / 10 + 400) * 2, (r[i + 1] / 10 + 400) * 2, (r[j] / 10 + 400) * 2, (r[j + 1] / 10 + 400) * 2]; E.push(p); a = Math.min(a, p[1]); b = Math.max(b, p[1]); } });
    for (let j = Math.max(0, Math.floor(a)); j <= Math.min(N - 1, b); j++) { const z = j + 0.5, X = []; E.forEach((p) => { if ((p[1] > z) !== (p[3] > z)) X.push(p[0] + (p[2] - p[0]) * (z - p[1]) / (p[3] - p[1])); }); X.sort((p, q) => p - q); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.round(X[k])); i < Math.min(N, Math.round(X[k + 1])); i++) to[j * N + i] = 1; } };
  D.layers.road.forEach((r) => fill(r, road)); D.b.forEach((b) => fill(b[0], shut)); D.water.forEach((r) => fill(r, shut)); return { road, shut };
}
const cellOf = (x, z) => { const i = Math.floor((x + 400) * 2), j = Math.floor((z + 400) * 2); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
function heap() { const H = []; return { get n() { return H.length; }, put(d, v) { let i = H.length; H.push([d, v]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, get() { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; } }; }

/* ---------------- a net of ways ---------------- */
export function net(W) {
  const X = [], adj = []; for (let i = 0; i < W.nodes.length; i += 2) { X.push([W.nodes[i] / 10, W.nodes[i + 1] / 10]); adj.push([]); }
  for (let i = 0; i < W.edges.length; i += 3) { const [a, b, c] = W.edges.slice(i, i + 3), l = hyp(X[a][0] - X[b][0], X[a][1] - X[b][1]); adj[a].push([b, l, c]); adj[b].push([a, l, c]); } return { X, adj };
}
export function shortest(G, a, b, most = 1e9) {
  const D = new Map([[a, 0]]), from = new Map(), H = heap(); H.put(0, a); while (H.n) { const [d, v] = H.get(); if (v === b) { const p = [b]; while (p[0] !== a) p.unshift(from.get(p[0])); return { len: d, path: p }; } if (d > D.get(v) || d > most) continue; for (const [w, l] of G.adj[v]) { const e = d + l; if (e < (D.has(w) ? D.get(w) : 1e9)) { D.set(w, e); from.set(w, v); H.put(e, w); } } } return null;
}
const nodeAt = (G, x, z) => { let b = -1, bd = 1e9; G.X.forEach((q, i) => { const d = hyp(q[0] - x, q[1] - z); if (d < bd) { bd = d; b = i; } }); return { i: b, d: bd }; };

/* ---------------- the checks that need no game ---------------- */
// first names of children that are words of everyday Hindi or English: talk with one in it is taken to be about the child (js/00c-children.js)
const WORDS = "khushi surya gauri asha usha kiran jyoti deepak chandni roshni pooja puja shanti mukti sapna kavita kamal suman sona chanda tara lata lali muskan pari rani raja munna munni chhotu chotu golu sonu bunty bubbly pinky lucky happy sunny honey joy hope grace faith rose lily daisy ruby pearl may june april summer dawn mark will rich frank bill bob art grant drew jack ray guy chip rocky dolly baby prince princess king angel star sky rain river ansh aman sagar akash badal megha varsha barkha pawan anand prem milan ankur sahil saaya naina nayan noor insaan dil jaan mishti gudiya babu beta beti chand suraj vijay vikas prakash ganga jamuna neha maya sneha vidya puja aarti arti archana prerna karuna daya kshama shraddha bhakti kala kali lal hari nav nisha sandhya usha subah shaam din raat jeet jeeta veer sher".split(" ");
const KINDS = ["school", "shop", "cafe", "chemist", "office", "clinic", "hotel", "police", "cart", "harbour", "square", "sweep"];
export function check(A) {
  const { key, D, L, W } = A, bad = [], say = (t) => bad.push(t), rec = {}, S = fs.readFileSync(path.join(GAME, "js/06d-population.js"), "utf8"), list = (n) => new Function("return " + new RegExp("var " + n + " = (\\[[^\\]]*\\])").exec(S)[1])();
  D.b.forEach((B, i) => { rec[bid(key, B)] = { B, i }; }); const names = new Set(D.b.flatMap((B) => [B[3], B[10]]).concat(D.roads.map((r) => r[3])).filter(Boolean).map((t) => t.toLowerCase()));
  const away = list("SURNAMES"), GROWN = list("MEN").concat(list("WOMEN")), OUT = {}; let kind = ""; S.slice(S.indexOf("var OUT = {"), S.indexOf("var SURNAMES")).split("\n").forEach((l) => { const k = /^ {4}(man|woman|boy|girl): \[/.exec(l), o = /^ {6}\{ name: "([^"]+)"/.exec(l); if (k) OUT[kind = k[1]] = []; if (o) OUT[kind].push(o[1]); });
  const all = L.families.flatMap((F) => F.who.map((R) => ({ F, R, id: L.tag + F.n + R.c }))), once = (what, v) => { const s = new Set(); v.forEach((q) => { if (s.has(q)) say(what + " twice: " + q); s.add(q); }); };
  once("id", all.map((q) => q.id)); once("seed", all.map((q) => q.R.seed)); once("family number", L.families.map((F) => F.n)); once("full name", all.map((q) => q.R.first + " " + q.F.surname)); once("surname", L.families.map((F) => F.surname)); once("label", Object.values(L.homes).map((h) => h.label));
  const grown = new Set(all.filter((q) => q.R.role !== "kid").map((q) => q.R.first.toLowerCase()).concat(GROWN.map((t) => t.toLowerCase())));
  [L.homes, L.places, L.spots].forEach((T) => Object.keys(T).forEach((k) => { const l = T[k].label.toLowerCase(); names.forEach((n) => { if (n === l || n.length > 5 && l.includes(n)) say("the label of " + k + " is a name on the map: " + n); }); }));
  Object.keys(L.homes).forEach((k) => { const r = rec[L.homes[k].rec]; if (!r) return say("no such building: home " + k); if (r.B[9] || r.B[2]) say("home " + k + " is a " + (r.B[9] || "temple")); if (!r.B[6]) say("home " + k + " has no stairs"); });
  Object.keys(L.places).forEach((k) => { const p = L.places[k]; if (!KINDS.includes(p.kind)) say("place " + k + ": kind " + p.kind); if ([p.rec, p.post, p.at].filter(Boolean).length !== 1) say("place " + k + " needs one of rec, post, at"); if (p.rec && !rec[p.rec]) say("no such building: place " + k); if (p.post && !D.things.some((t) => /^cart/.test(t[0]) && hyp(t[1] / 100 - p.post[0], t[2] / 100 - p.post[1]) < 1.5)) say("no stall at place " + k); });
  // a holy precinct: nobody works, plays or gathers there
  const holy = (x, z) => sacred(L, x, z);
  Object.keys(L.places).concat(Object.keys(L.homes)).forEach((k) => { const p = L.places[k] || L.homes[k], q = p.rec ? doorAt(p.rec) : p.post || p.at; if (q && holy(q[0], q[1])) say(k + " is in the holy precinct"); }); Object.keys(L.spots).forEach((k) => { if (L.spots[k].at.some((q) => holy(q[0], q[1]))) say("spot " + k + " is in the holy precinct"); });
  Object.keys(L.places).forEach((k) => { const p = L.places[k], r = p.use && rec[p.rec]; if (r && r.B[9]) say("place " + k + " has a use on the map: " + r.B[9]); });
  const PAIRS = new Set(), POST = {}; L.families.forEach((F) => {
    const h = L.homes[F.home], id = "family " + F.surname; if (!h) return say(id + " has no home"); const B = rec[h.rec] && rec[h.rec].B; if (B && !(F.k >= 1 && F.k < B[1])) say(id + ": no storey " + F.k); if (Math.abs(F.off) > 25) say(id + " is off by " + F.off); if (away.includes(F.surname)) say(id + " also lives in the home district"); if (!(F.skin >= 0.62 && F.skin <= 1)) say(id + ": skin");
    if (!L.spots[F.sea] || F.market && !L.spots[F.market] || F.play && !L.spots[F.play]) say(id + ": no such spot"); if (F.who.some((R) => R.role === "kid") && !F.who.some((R) => R.role !== "kid")) say(id + ": children alone");
    if (F.pair && (F.pair.length !== 2 || F.pair.some((c) => !F.who.some((R) => R.c === c && R.role !== "kid")))) say(id + ": pair");
  });
  all.forEach(({ F, R, id }) => {
    const n = id + " " + R.first; if (!new RegExp("^" + L.tag + "\\d\\d[a-z]$").test(id)) say("id " + id); if ((R.role === "kid") !== /boy|girl/.test(R.kind) || !OUT[R.kind]) say(n + ": " + R.kind + ", " + R.role); if (R.role === "kid" ? !(R.age >= 5 && R.age <= 15) : R.role === "elder" ? R.age < 60 : R.age < 18 || R.age > 62) say(n + ": age " + R.age); if (Math.abs(R.off) > 8) say(n + ": off by " + R.off);
    if (!OUT[R.kind].includes(R.outfit)) say(n + ": no outfit " + R.outfit); PAIRS.add(R.kind + R.outfit); if (R.role === "kid") { if (WORDS.includes(R.first.toLowerCase())) say(n + ": an everyday word"); if (grown.has(R.first.toLowerCase())) say(n + ": also a grown-up's name"); if (R.job || R.late) say(n + ": a child at work"); }
    const J = R.job; if (!J) return; if (!L.places[J.at]) { delete R.job; return say(n + ": no such place " + J.at); } if (!(J.from >= 5 && J.to <= 24 && J.to - J.from >= 4 && J.to - J.from <= 12)) say(n + ": hours"); if (J.to > 21.5 && !R.late) say(n + ": works late, so late: true");
    const p = J.at + "/" + (J.post || 0); (POST[p] = POST[p] || []).forEach((q) => { if (q.from < J.to && J.from < q.to) say(n + ": somebody else is at " + p); }); POST[p].push(J);
  });
  if (PAIRS.size > 12) say(PAIRS.size + " pairs of body and outfit, 12 at most");
  const arrive = A.spawn, fromSpawn = (R) => { const p = R.job && L.places[R.job.at]; if (!p) return 1e9; const q = p.rec ? doorAt(p.rec) : p.post || p.at; return hyp(q[0] - arrive[0], q[1] - arrive[1]); }, there = all.filter(({ R }) => fromSpawn(R) < NEAR), near = there.length, by = [9, 13, 18].map((h) => there.filter(({ R }) => h >= R.job.from && h < R.job.to).length); if (near < 6) say("only " + near + " work within " + NEAR + " m of where you arrive");
  const out = { bad, people: all.length, families: L.families.length, adults: all.filter((q) => q.R.role === "adult").length, elders: all.filter((q) => q.R.role === "elder").length, kids: all.filter((q) => q.R.role === "kid").length, pairs: PAIRS.size, near, by }; if (!W) { say("no ways file"); return out; }

  // the net itself
  const M = A.M || (A.M = raster(D)), G = net(W), seen = new Set([0]), Q = [0]; while (Q.length) G.adj[Q.pop()].forEach(([w]) => { if (!seen.has(w)) { seen.add(w); Q.push(w); } }); if (seen.size !== G.X.length) say("the net is in pieces: " + seen.size + " of " + G.X.length);
  let wet = 0, dark = 0, longest = 0; for (let i = 0; i < W.edges.length; i += 3) { const p = G.X[W.edges[i]], q = G.X[W.edges[i + 1]], l = hyp(p[0] - q[0], p[1] - q[1]), n = Math.max(1, Math.ceil(l / 0.25)); longest = Math.max(longest, l); let on = 0, first = -1; for (let k = 0; k <= n; k++) { const c = cellOf(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n); if (M.shut[c]) wet++; if (M.road[c]) { on++; if (first < 0) first = k; } } if (W.edges[i + 2] && on === 0) dark++; }
  if (wet) say(wet + " points of the net are in a building or in the sea"); if (dark) say(dark + " crossings with no road"); if (longest > 24) say("an edge of " + longest.toFixed(1) + " m"); out.nodes = G.X.length; out.edges = W.edges.length / 3; out.cross = W.edges.filter((v, i) => i % 3 === 2 && v).length;
  // everybody's ways, measured again
  const end = (p) => p.rec ? { i: W.doors[p.rec], d: 0 } : nodeAt(G, ...(p.post || p.at)), R0 = out.routes = [], far = (n, what, m, most) => { if (Math.round(m) > most) say(n + ": " + what + " is " + Math.round(m) + " m away, " + most + " at most"); }, memo = {};
  const go = (from, to) => { const q = from + ">" + to.i; if (!(q in memo)) { const r = to.i === undefined || from === undefined ? null : shortest(G, from, to.i); if (r && L.holy && r.path.some((i) => holy(...G.X[i]))) say("the way " + q + " leads through the holy precinct"); memo[q] = r ? r.len + to.d : null; } return memo[q]; }, spots = {}; Object.keys(L.spots).forEach((k) => { spots[k] = L.spots[k].at.map((s) => nodeAt(G, s[0], s[1])); spots[k].forEach((s) => { if (s.d > 0.6) say("spot " + k + " is " + s.d.toFixed(1) + " m off the net"); }); });
  Object.keys(L.places).forEach((k) => { const e = end(L.places[k]); if (e.i === undefined || e.d > 1.2) say("place " + k + " is off the net" + (e.d ? " by " + e.d.toFixed(1) : "")); });
  const school = Object.values(L.places).find((p) => p.kind === "school"); all.forEach(({ F, R, id }) => {
    const h = W.doors[L.homes[F.home].rec], o = {}, n = id + " " + R.first; if (h === undefined) return say(n + ": the home's door is off the net"); const avg = (k) => { const v = spots[k].map((s) => go(h, s)); return v.some((x) => x === null) ? null : Math.max(...v); };
    if (R.job) { o.work = go(h, end(L.places[R.job.at])); if (o.work !== null && fromSpawn(R) > 125) far(n, "work", o.work, 150); } if (R.role === "kid") { o.school = go(h, end(school)); far(n, "school", o.school, 160); if (F.play) { o.play = avg(F.play); far(n, "the place to play", o.play, 150); } }
    const m = R.role === "elder" ? 80 : 150; o.sea = avg(R.sea || F.sea); far(n, "the evening walk", o.sea, m); if (F.market) { o.market = avg(F.market); far(n, "the market", o.market, 150); } Object.keys(o).forEach((k) => { if (o[k] === null) { say(n + ": no way to " + k); delete o[k]; } else o[k] = Math.round(o[k]); });
    const v = R.role === "kid" ? 1.4 : R.role === "elder" ? 0.87 : 1.3; R0.push({ id, name: R.first + " " + F.surname, o, min: Object.fromEntries(Object.entries(o).map(([k, x]) => [k, Math.round(x / v)])) }); if (JSON.stringify(W.len[id]) !== JSON.stringify(o)) say(n + ": lengths in the file are out of date");
  });
  return out;
}

// in the holy precinct of a place that has one?
function sacred(L, x, z) { const h = L.holy || []; let c = false; for (let i = 0, j = h.length - 2; i < h.length; j = i, i += 2) if ((h[i + 1] > z) !== (h[j + 1] > z) && x < (h[j] - h[i]) * (z - h[i + 1]) / (h[j + 1] - h[i + 1]) + h[i]) c = !c; return c; }

/* ---------------- the place as the game builds it ---------------- */
async function look(key, port, L) {
  const { chromium } = require("playwright"), b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] }); try {
    const p = await (await b.newContext({ viewport: { width: 300, height: 200 }, serviceWorkers: "block" })).newPage(); p.setDefaultTimeout(400000); await p.goto("http://localhost:" + port + "/"); await p.waitForFunction(() => window.THREE && window.enterViceCity && window._engineReady);
    await p.evaluate(() => { const V = window.LVS; if (V.Online && V.Online.gated && V.Online.gated()) V.Online._pass(); V.Quality.set("medium"); window.enterViceCity(); }); await p.waitForFunction(() => window.LVS.State.state.appMode === "game" && window.LVS.Islands.ready());
    return await p.evaluate(async ({ key, homes, works }) => {
      const V = window.LVS, st = V.State.state, n = 1600; st.renderer.render = (s, c) => c.updateMatrixWorld(); await V.Bharat.go(key); while (!(V.CityLife._() || {}).ready) await new Promise((r) => setTimeout(r, 100));
      const { P, W } = V.CityLife._(), f = new Uint8Array(n * n), o = { homes: {}, works: {} }; for (let j = 16; j < n - 16; j++) for (let i = 16; i < n - 16; i++) f[j * n + i] = W.free((i + 0.5) / 2 - 400, (j + 0.5) / 2 - 400, 0.3) ? 1 : 0;
      const pack = (a) => { let s = ""; for (let q = 0; q < a.length; q += 8192) s += String.fromCharCode.apply(null, a.subarray(q, q + 8192)); return btoa(s); }; const h = new Int16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = Math.round(V.Bharat.ground(P.ox + (i + 0.5) / 2 - 400, P.oz + (j + 0.5) / 2 - 400) * 100); o.high = pack(new Uint8Array(h.buffer)); o.free = pack(f); o.kind = pack(P.kind);
      o.ways = W.ways.map((g) => ({ X: Array.from(g.X).slice(0, g.n), Z: Array.from(g.Z).slice(0, g.n), ends: g.ends.map((E) => E.map((q) => [q.g.id, q.e])) })); o.posts = P.posts.map((q) => [q.x - P.ox, q.z - P.oz]); o.seats = W.spots.filter((q) => q.move === "sit").map((q) => [q.x, q.z, q.yaw]); o.spawn = V.Bharat.PLACES[key].spawn;
      o.doors = P.recs.filter((R) => R.id).map((R) => [R.id, R.doors[0].x - P.ox, R.doors[0].z - P.oz, R.doors[0].nx, R.doors[0].nz]);
      for (const id of works) { const R = P.recs.find((q) => q.id === id); V.Interiors.open(R); o.works[id] = { taj: !!R.near, n: (R.posts || []).length, low: (R.posts || []).filter((q) => !q.k).length, boards: (R.objs || []).filter((q) => q.part === "board" && q.y < R.base + 2).length, kinds: (R.posts || []).slice(0, 80).map((q) => q.kind) }; V.Interiors.reset(); }
      for (const [id, k] of homes) { const R = P.recs.find((q) => q.id === id); o.homes[id + ":" + k] = await new Promise((d) => V.FlatDraw.plans(R, k, (q) => d(q ? q.flats.map((v) => ({ id: v.id, no: v.no, bhk: v.bhk, area: v.area, beds: q.items.filter((t) => t.flat === v.id && /^bed_|bunk|cot|sofa/.test(t.name)).map((t) => t.name) })) : null))); } return o;
    }, { key, homes: [...new Set(L.families.map((F) => L.homes[F.home].rec + "|" + F.k))].map((t) => [t.split("|")[0], +t.split("|")[1]]), works: [...new Set(Object.values(L.places).map((p) => p.rec).filter(Boolean))] });
  } finally { await b.close(); }
}

/* ---------------- making the net ---------------- */
function bake(A, V) {
  const { L } = A, free = Buffer.from(V.free, "base64"), kind = Buffer.from(V.kind, "base64"), X = [], adj = [], G = { X, adj }, grid = {}, gk = (x, z) => Math.floor(x / 8) + "," + Math.floor(z / 8);
  const shut = (A.M || (A.M = raster(A.D))).shut; for (let i = 0; i < free.length; i++) if (shut[i]) free[i] = 0;      // (as check() will look at it: a corner of a house can be grazed in a narrow lane)
  const ok = (x, z) => { const c = cellOf(x, z); return c >= 0 && free[c] === 1; }, road = (x, z) => { const c = cellOf(x, z); return c >= 0 && kind[c] === 1; };
  const along = (a, b, f) => { const l = hyp(a[0] - b[0], a[1] - b[1]), n = Math.max(1, Math.ceil(l / 0.2)); for (let k = 0; k <= n; k++) if (f(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, l * k / n) === false) return false; return true; };
  const clear = (a, b) => along(a, b, (x, z) => ok(x, z)), onRoad = (a, b) => { let m = 0; along(a, b, (x, z) => { if (road(x, z)) m += 0.2; }); return m; };
  const add = (x, z) => { x = Math.round(x * 10) / 10; z = Math.round(z * 10) / 10; const k = gk(x, z), g = grid[k] = grid[k] || [], s = g.find((i) => X[i][0] === x && X[i][1] === z); if (s !== undefined) return s; X.push([x, z]); adj.push([]); g.push(X.length - 1); return X.length - 1; };
  const about = (x, z, r) => { const o = []; for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) (grid[i + "," + j] || []).forEach((n) => { const d = hyp(X[n][0] - x, X[n][1] - z); if (d <= r) o.push([d, n]); }); return o.sort((p, q) => p[0] - q[0]); };
  const tie = (a, b, c) => { if (a === b || adj[a].some((q) => q[0] === b)) return; const l = hyp(X[a][0] - X[b][0], X[a][1] - X[b][1]); adj[a].push([b, l, c]); adj[b].push([a, l, c]); };
  // a line of points from node to node; where it goes over a road that piece is an edge of its own, from kerb to kerb
  function lay(p, plain) {
    let was = add(...p[0]); const ends = [was]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = hyp(a[0] - b[0], a[1] - b[1]) || 1e-6, runs = []; if (!plain) { let s = -1, e = 0; along(a, b, (x, z, m) => { if (road(x, z)) { if (s < 0) s = m; e = m; } else if (s >= 0 && m - e > 0.7) { if (e - s > 2.4) runs.push([s, e]); s = -1; } }); if (s >= 0 && e - s > 2.4) runs.push([s, e]); }
      const cut = []; let at = 0; runs.forEach(([s, e]) => { s = Math.max(0, s - 0.45); e = Math.min(l, e + 0.45); if (s < 1) s = 0; if (l - e < 1) e = l; cut.push([at, s, 0], [s, e, 1]); at = e; }); cut.push([at, l, 0]);
      cut.forEach(([s, e, c]) => { if (e - s < 0.05) return; const n = Math.ceil((e - s) / (c ? 24 : 11));      // (a very wide street in two goes, with a stop at the middle)
        for (let k = 1; k <= n; k++) { const m = s + (e - s) * k / n, v = add(a[0] + (b[0] - a[0]) * m / l, a[1] + (b[1] - a[1]) * m / l); tie(was, v, c); was = v; ends.push(v); } }); } return ends;
  }
  // straight over, not down the middle: its length on the road against the shortest way over from there
  function straight(a, b) { const M = []; along(a, b, (x, z) => { if (road(x, z)) M.push([x, z]); }); if (!M.length) return true; const m = M[M.length >> 1], w = (c, s) => { let r = 0; for (const d of [1, -1]) for (let k = 0.25; k < 15 && road(m[0] + c * k * d, m[1] + s * k * d); k += 0.25) r += 0.25; return r; }; let least = 99; for (let k = 0; k < 16; k++) least = Math.min(least, w(Math.cos(k * Math.PI / 16), Math.sin(k * Math.PI / 16))); return M.length * 0.2 < least * 1.3 + 1; }
  // fewer points on a line, while it stays clear of things and no more on the road
  function thin(p, tol) { const o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = i + 1; for (let k = i + 2; k < p.length; k++) { if (hyp(p[k][0] - p[i][0], p[k][1] - p[i][1]) > 40 || !clear(p[i], p[k])) break; let was = 0; for (let m = i; m < k; m++) was += onRoad(p[m], p[m + 1]); if (onRoad(p[i], p[k]) > was + 0.5) break; if (tol && p.slice(i + 1, k).some((q) => { const l = hyp(p[k][0] - p[i][0], p[k][1] - p[i][1]) || 1; return Math.abs((q[0] - p[i][0]) * (p[k][1] - p[i][1]) - (q[1] - p[i][1]) * (p[k][0] - p[i][0])) / l > tol; })) break; j = k; } o.push(p[j]); i = j; } return o; }
  const E = V.ways.map((g) => { const p = thin(g.X.map((x, i) => [x, g.Z[i]]), 0.8), n = lay(p, true); return [n[0], n[n.length - 1]]; });
  V.ways.forEach((g, i) => g.ends.forEach((Q, e) => Q.forEach(([j, f]) => { const a = X[E[i][e]], b = X[E[j][f]]; if (straight(a, b) && clear(a, b)) lay([a, b]); })));
  // ways that run side by side or meet half way; and over the road between corners that are far apart
  const long = (a, b, m) => { const r = shortest(G, a, b, m); return !r || r.len > m; }, all = X.length;
  for (let i = 0; i < all; i++) about(X[i][0], X[i][1], 5).slice(1, 9).forEach(([d, j]) => { if (j >= all || onRoad(X[i], X[j]) > 1 || !clear(X[i], X[j]) || !long(i, j, d * 2.5 + 4)) return; lay([X[i], X[j]]); });
  const over = []; for (let i = 0; i < all; i++) about(X[i][0], X[i][1], 23).forEach(([d, j]) => { if (j > i && j < all && onRoad(X[i], X[j]) > 2.4) over.push([d, i, j]); }); over.sort((a, b) => a[0] - b[0]); over.forEach(([d, i, j]) => { if (clear(X[i], X[j]) && straight(X[i], X[j]) && long(i, j, d + 30)) lay([X[i], X[j]]); });

  // the biggest piece; whatever else is there comes in only if a door needs it
  const comp = new Int32Array(X.length).fill(-1); let big = 0, most = 0; for (let i = 0; i < X.length; i++) if (comp[i] < 0) { const q = [i]; comp[i] = i; let l = 0; while (q.length) { const v = q.pop(); adj[v].forEach(([w, m]) => { l += m; if (comp[w] < 0) { comp[w] = i; q.push(w); } }); } if (l > most) { most = l; big = i; } } const main = new Set(); comp.forEach((c, i) => { if (c === big) main.add(i); }); const isMain = (n) => n >= comp.length || main.has(n);
  // from a door or a stall to the net, by the pavement if it can: at most three ways off; from a home or a workplace (wide) also between the houses to the next lane
  function link(from, wide) {
    const start = add(...from), S = from, most = wide ? 60 : 0, D = new Map(), back = new Map(), H = heap(), c0 = (() => { for (let r = 0; r < 5; r++) { let b = null; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { const x = S[0] + a / 2, z = S[1] + c / 2; if (ok(x, z) && (!b || hyp(x - S[0], z - S[1]) < hyp(b[0] - S[0], b[1] - S[1]))) b = [x, z]; } if (b) return cellOf(...b); } return -1; })(); if (c0 < 0) return -1;
    const mid = (c) => [((c % N) + 0.5) / 2 - 400, (Math.floor(c / N) + 0.5) / 2 - 400], got = []; let first = 0; D.set(c0, 0); H.put(0, c0); const at = new Map(); about(...from, 160).forEach(([, n]) => { if (n !== start && isMain(n) && adj[n].length) { const c = cellOf(...X[n]); if (!at.has(c)) at.set(c, n); } });
    while (H.n && got.length < (wide ? 5 : 3)) { const [d, c] = H.get(); if (d > D.get(c)) continue; if (d > 400 || got.length && d > Math.max(most, first * 1.7 + 12)) break; if (at.has(c)) { const n = at.get(c); if (!got.length || long(start, n, d * 1.5 + 6)) { const p = []; let q = c; while (q !== undefined) { p.unshift(mid(q)); q = back.get(q); } p[p.length - 1] = X[n]; if (!got.length) first = d; const t = thin(p); if (hyp(t[0][0] - from[0], t[0][1] - from[1]) > 0.3) t.unshift(from); else t[0] = from; lay(t); got.push(n); } }
      const i = c % N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = c + a + b * N; if (i + a < 0 || i + a >= N || e < 0 || e >= N * N || !free[e] || a && b && (!free[c + a] || !free[c + b * N])) continue; const g = d + hyp(a, b) / 2 * (kind[e] === 1 ? 2.5 : kind[e] === 2 ? 1 : 1.25); if (g < (D.has(e) ? D.get(e) : 1e9)) { D.set(e, g); back.set(e, c); H.put(g, e); } } } return got.length ? start : -1;
  }
  const doors = {}, lost = [], pins = new Set(), ours = new Set(Object.values(L.homes).concat(Object.values(L.places)).map((h) => h.rec)); V.doors.forEach(([id, x, z, nx, nz]) => { const s = [x + nx * 0.9, z + nz * 0.9], n = link(s, ours.has(id)); if (n >= 0) doors[id] = n; else lost.push(id); });
  Object.keys(L.places).forEach((k) => { const p = L.places[k]; if (p.rec) return; let q = p.at; if (p.post) q = V.posts.slice().sort((a, b) => hyp(a[0] - p.post[0], a[1] - p.post[1]) - hyp(b[0] - p.post[0], b[1] - p.post[1]))[0]; const n = link([q[0], q[1]], true); if (n < 0) lost.push(k); pins.add(n); });
  Object.keys(L.spots).forEach((k) => L.spots[k].at.forEach((s) => { const n = link([s[0], s[1]]); if (n < 0) lost.push(k); pins.add(n); }));
  // points are kept to 10 cm: a line that was just clear of a corner may now graze it, looked at as check() does. Without it, then
  adj.forEach((q, i) => { adj[i] = q.filter(([j]) => { const p = i < j ? X[i] : X[j], r = i < j ? X[j] : X[i], n = Math.max(1, Math.ceil(hyp(p[0] - r[0], p[1] - r[1]) / 0.125)); for (let k = 0; k <= n; k++) { const c = cellOf(p[0] + (r[0] - p[0]) * k / n, p[1] + (r[1] - p[1]) * k / n); if (c >= 0 && shut[c]) return false; } return true; }); });
  // ends that lead nowhere
  const named = new Set(Object.values(doors)); const cutOff = () => { let n = 0; adj.forEach((q, i) => { if (q.length !== 1 || named.has(i) || pins.has(i) || q[0][1] > 7) return; const w = q[0][0]; adj[w] = adj[w].filter((e) => e[0] !== i); adj[i] = []; n++; }); return n; }; while (cutOff());
  // only so far round everybody's places (a phone loads this), and not through a holy precinct
  if (L.holy) adj.forEach((q, i) => { adj[i] = q.filter((e) => ![X[i], X[e[0]], [(X[i][0] + X[e[0]][0]) / 2, (X[i][1] + X[e[0]][1]) / 2]].some((v) => sacred(L, v[0], v[1]))); });
  if (L.reach) { const core = [...pins, ...Object.keys(doors).filter((id) => ours.has(id)).map((id) => doors[id])].filter((v) => v >= 0).map((v) => X[v]).concat([V.spawn]), out = X.map((p) => core.every((q) => hyp(p[0] - q[0], p[1] - q[1]) > L.reach)); adj.forEach((q, i) => { adj[i] = out[i] ? [] : q.filter((e) => !out[e[0]]); }); Object.keys(doors).forEach((id) => { if (out[doors[id]]) delete doors[id]; }); }
  if (L.holy || L.reach) big = doors[Object.values(L.homes)[0].rec];
  // only what hangs together with the net
  if (!adj[big].length) big = adj.findIndex((q, i) => main.has(i) && q.length); const keep = new Map(), q = [big], nodes = [], edges = []; keep.set(big, 0); while (q.length) { const v = q.shift(); adj[v].forEach(([w]) => { if (!keep.has(w)) { keep.set(w, keep.size); q.push(w); } }); } [...keep.keys()].forEach((v) => { nodes.push(Math.round(X[v][0] * 10), Math.round(X[v][1] * 10)); }); keep.forEach((i, v) => adj[v].forEach(([w, , c]) => { const j = keep.get(w); if (i < j) edges.push(i, j, c); }));
  const D2 = {}; Object.keys(doors).sort().forEach((id) => { if (keep.has(doors[id])) D2[id] = keep.get(doors[id]); else lost.push(id); }); return { W: { v: 1, nodes, edges, doors: D2, len: {} }, lost };
}

/* ---------------- on the map ---------------- */
// the highest step anybody has to take on the net (river steps, terraces): no more than a riser
function rises(A, V) {
  const h = new Int16Array(new Uint8Array(Buffer.from(V.high, "base64")).buffer), W = A.W, at = (i) => [W.nodes[i * 2] / 10, W.nodes[i * 2 + 1] / 10], bad = []; let most = 0;
  for (let e = 0; e < W.edges.length; e += 3) { const a = at(W.edges[e]), b = at(W.edges[e + 1]), n = Math.max(1, Math.ceil(hyp(a[0] - b[0], a[1] - b[1]) / 0.2)); let was = null; for (let k = 0; k <= n; k++) { const c = cellOf(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (c < 0) continue; const y = h[c] / 100, d = was === null ? 0 : Math.abs(y - was); was = y; if (d > most) most = d; if (d > 0.6) { bad.push("a step of " + d.toFixed(2) + " m on the way from " + a + " to " + b); break; } } }
  console.log("the highest step on the net: " + most.toFixed(2) + " m"); return bad;
}
async function picture(A, file, box) {
  const { D, L, W } = A, sharp = require("sharp"), [x0, z0, w, d] = box, s = Math.min(6, 2200 / Math.max(w, d)), G = net(W), ring = (r) => { let o = ""; for (let i = 0; i < r.length; i += 2) o += (i ? "L" : "M") + r[i] / 10 + " " + r[i + 1] / 10; return o + "Z"; }, lay = (l, c) => l.map((R) => `<path fill-rule="evenodd" fill="${c}" d="${R.map(ring).join("")}"/>`).join("");
  let v = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * s}" height="${d * s}" viewBox="${x0} ${z0} ${w} ${d}"><rect x="-400" y="-400" width="800" height="800" fill="#e8e0d0"/>` + lay(D.layers.pave, "#f7f1e2") + lay(D.layers.green, "#c4daab") + lay(D.layers.road, "#a5b0b2") + lay(D.water, "#9ed0f5"); const home = new Set(Object.values(L.homes).map((h) => h.rec)), work = new Set(Object.values(L.places).map((p) => p.rec));
  D.b.forEach((b) => { const id = bid(A.key, b); v += `<path fill="${home.has(id) ? "#f2a65a" : work.has(id) ? "#c78fc0" : "#d8cbb9"}" stroke="#7a6a58" stroke-width=".25" fill-rule="evenodd" d="${b[0].map(ring).join("")}"/>`; });
  for (let i = 0; i < W.edges.length; i += 3) { const a = G.X[W.edges[i]], b = G.X[W.edges[i + 1]]; v += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${W.edges[i + 2] ? "#d11" : "#0a55c4"}" stroke-width=".45"/>`; } G.X.forEach((p) => { v += `<circle cx="${p[0]}" cy="${p[1]}" r=".4" fill="#0a3c8a"/>`; });
  const t = (x, z, n, c) => { v += `<text x="${x + 1}" y="${z}" font-size="${20 / s}" fill="${c}">${n.replace(/&/g, "&amp;")}</text>`; }; Object.keys(W.doors).forEach((id) => { const q = doorAt(id); v += `<circle cx="${q[0]}" cy="${q[1]}" r=".7" fill="#111"/>`; }); Object.keys(L.homes).forEach((k) => t(...doorAt(L.homes[k].rec), k.toUpperCase(), "#7a2f00")); Object.keys(L.places).forEach((k) => { const p = L.places[k], q = p.rec ? doorAt(p.rec) : p.post || p.at; if (!p.rec) v += `<circle cx="${q[0]}" cy="${q[1]}" r="1.1" fill="#a0a"/>`; t(q[0], q[1], k, "#707"); }); Object.keys(L.spots).forEach((k) => { L.spots[k].at.forEach((q) => { v += `<circle cx="${q[0]}" cy="${q[1]}" r=".9" fill="#0a7a2f"/><line x1="${q[0]}" y1="${q[1]}" x2="${q[0] + Math.sin(q[2]) * 2.2}" y2="${q[1] + Math.cos(q[2]) * 2.2}" stroke="#0a7a2f" stroke-width=".4"/>`; }); t(L.spots[k].at[0][0], L.spots[k].at[0][1], k, "#050"); });
  await sharp(Buffer.from(v + "</svg>")).png().toFile(file);
}

/* ---------------- run it ---------------- */
// the flats of the storeys as the game plans them: does everybody have somewhere to sleep, no child with a grown-up?
function sleep(A, V) {
  const { L } = A, bad = []; Object.keys(V.homes).forEach((hk) => { const flats = V.homes[hk], used = new Set(); if (!flats) { bad.push(hk + ": no plan"); return; } L.families.filter((F) => L.homes[F.home].rec + ":" + F.k === hk).forEach((F) => {
    const f = flats.filter((q) => !used.has(q.id)).sort((a, b) => Math.abs(a.bhk - F.bhk) - Math.abs(b.bhk - F.bhk) || flats.indexOf(a) - flats.indexOf(b))[0]; if (!f) { bad.push(F.surname + ": no flat left"); return; } used.add(f.id); const n = (r) => f.beds.filter((t) => r.test(t)).length, dbl = n(/double/), one = n(/single|cot/) + n(/bunk/) + n(/sofa/), pair = F.pair && dbl ? 1 : 0;
    if (F.pair && !pair || F.who.length - 2 * pair > one + dbl - pair) bad.push(F.surname + " in " + f.no + ": " + F.who.length + " people, " + f.beds.join(", ")); console.log("  " + F.surname.padEnd(13) + f.no + "  " + f.bhk + " BHK, " + Math.round(f.area) + " m2: " + f.beds.join(", ")); }); }); return bad;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , key = "mumbai", port, pic, ...box] = process.argv, A = load(key), bad = []; if (port && port !== "--check") {
    const V = await look(key, port, A.L), K = bake(A, V); A.W = K.W; A.spawn = V.spawn; K.W.len = {}; const first = check(A); first.routes.forEach((r) => { K.W.len[r.id] = r.o; }); fs.writeFileSync(path.join(GAME, A.L.ways), JSON.stringify(K.W)); console.log("no way to: " + (K.lost.slice(0, 30).join(", ") || "none") + (K.lost.length > 30 ? " and " + (K.lost.length - 30) + " more" : "")); bad.push(...sleep(A, V), ...rises(A, V));
    Object.keys(A.L.places).forEach((k) => { const p = A.L.places[k], w = V.works[p.rec]; if (!w || w.taj) return; A.L.families.forEach((F) => F.who.forEach((R) => { if (R.job && R.job.at === k) { const n = R.job.post || 0; if (p.kind === "school" ? n >= w.boards : n >= w.low) bad.push(R.first + ": " + k + " has only " + (p.kind === "school" ? w.boards + " boards" : w.low + " posts")); else console.log("  " + R.first.padEnd(13) + k + ", " + (p.kind === "school" ? "board " + n : w.kinds[n] + " " + n)); } })); });
    if (pic) await picture(A, pic, box.length === 4 ? box.map(Number) : [-400, -400, 800, 800]);
  }
  const r = check(A); bad.push(...r.bad); (r.routes || []).forEach((q) => console.log("  " + q.id + " " + q.name.padEnd(22) + Object.keys(q.o).map((k) => k + " " + q.o[k] + " m, " + q.min[k] + " min").join("   "))); delete r.routes; delete r.bad; console.log(JSON.stringify(r)); console.log(bad.length ? "NOT GOOD:\n  " + bad.join("\n  ") : "PEOPLE OK"); process.exit(bad.length ? 1 : 0);
}
