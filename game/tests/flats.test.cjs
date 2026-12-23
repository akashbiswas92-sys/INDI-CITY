/* Real flats (js/03wa-flats.js), in plain Node: plans every storey of every home in the real places,
   then walks a 0.7 m wide body over each with a checker of its own (not the planner's).
   Run: node tests/flats.test.cjs [place …]     (DUMP=1 lists what failed) */
"use strict";
const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "..");
global.window = global; global.LVS = {}; const load = (f) => require("vm").runInThisContext(fs.readFileSync(path.join(dir, "js", f), "utf8"), { filename: f });
if (fs.existsSync(path.join(dir, "js/03wb-fittings.js")) && !process.env.OWN) try { load("03wb-fittings.js"); } catch (e) { console.log("(fittings' sizes not read: " + e.message + ")"); }
load("03wa-flats.js");
const FL = LVS.Flats, PL = process.argv.slice(2).length ? process.argv.slice(2) : ["mumbai", "jaipur", "varanasi", "amritsar"], c = (v) => v / 100, G = 0.08;
const has = (P, x, z) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
const sd = (ax, az, bx, bz, x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const crosses = (a, b, p, q) => { const d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]); if (Math.abs(d) < 1e-9) return false; const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d, u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d; return t > 0 && t < 1 && u > 0 && u < 1; };
const fr = (o) => { const C = Math.cos(o.a), S = Math.sin(o.a); return (u, v) => [o.x - S * u + C * v, o.z + C * u + S * v]; };
function recOf(B, i, key) {
  const pts = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 10, r[i + 1] / 10]); return o; }, turn = (r, s) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a * s < 0 ? r.reverse() : r; }, d = B[5], a = c(d[2]);
  const o = { ring: turn(pts(B[0][0]), 1), holes: B[0].slice(1).map((h) => turn(pts(h), -1)), fl: B[1], doors: [{ x: c(d[0]), z: c(d[1]), nx: Math.cos(a), nz: Math.sin(a), k: 0 }], seed: FL.seedOf(key + ":b" + d[0] + "_" + d[1]) };
  if (B[6]) o.shaft = { x: c(B[6][0]), z: c(B[6][1]), a: c(B[6][2]), w: c(B[6][3]), l: c(B[6][4]) }; if (B[7]) o.lift = { x: c(B[7][0]), z: c(B[7][1]), a: c(B[7][2]) }; o.id = key + ":b" + d[0] + "_" + d[1]; return o;
}
function check(o, P) {
  const bad = [], S = [], d = o.doors[0]; if (P.lost) bad.push("lost " + P.lost + " " + (P.why || ""));
  [o.ring].concat(o.holes).forEach((R) => R.forEach((a, i) => { const b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) return; const s = ((d.x - a[0]) * (b[0] - a[0]) + (d.z - a[1]) * (b[1] - a[1])) / l; if (!o.k && sd(a[0], a[1], b[0], b[1], d.x, d.z) < 0.12 && s > 0.5 && s < l - 0.5) { const at = (t) => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l], p = at(Math.max(0, s - 0.6)), q = at(Math.min(l, s + 0.6)); S.push([a[0], a[1], p[0], p[1], 0.06], [q[0], q[1], b[0], b[1], 0.06]); } else S.push([a[0], a[1], b[0], b[1], 0.06]); }));
  const box = (F, u0, u1, v0, v1) => [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], cores = [], T = [], inn = []; if (!o.k) T.push([d.x - d.nx * 0.7, d.z - d.nz * 0.7]);
  if (o.shaft) { const s = o.shaft, F = fr(s), q = box(F, -s.w / 2, s.w / 2, 0, s.l), m = F(0, 0); cores.push(box(F, 0.07 - s.w / 2, s.w / 2 - 0.07, 0, s.l - 0.07)); S.push([...q[0], ...q[3], 0.06], [...q[3], ...q[2], 0.06], [...q[2], ...q[1], 0.06]); if (!o.k) S.push([...m, ...q[1], 0.04]); T.push(F(-s.w / 4, -0.62)); if (o.k) T.push(F(s.w / 4, -0.62)); inn.push([F(-s.w / 4, -0.5), F(-s.w / 4, 0.3)]); if (o.k) inn.push([F(s.w / 4, -0.5), F(s.w / 4, 0.3)]); }
  if (o.lift) { const F = fr(o.lift), q = box(F, -0.9, 0.9, 0, 1.8); cores.push(box(F, -0.83, 0.83, 0, 1.73)); q.forEach((a, i) => S.push([...a, ...q[(i + 1) % 4], 0.06])); T.push(F(0, -0.62)); inn.push([F(0, -0.5), F(0, 0.3)]); }
  P.walls.forEach((w) => { S.push([...w.a, ...w.b, w.t]); const m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]; cores.forEach((q) => { if (has(q, m[0], m[1])) bad.push("wall in the stairs or lift"); }); inn.forEach((e) => { if (crosses(w.a, w.b, e[0], e[1])) bad.push("wall across the stairs or lift"); }); if (!o.k && crosses(w.a, w.b, [d.x + d.nx * 0.1, d.z + d.nz * 0.1], [d.x - d.nx * 0.7, d.z - d.nz * 0.7])) bad.push("wall across the entrance"); P.doors.forEach((e) => { const s = Math.sin(e.a), C = Math.cos(e.a); [-0.3, 0, 0.3].forEach((u) => { if (crosses(w.a, w.b, [e.x - s * 0.3 + C * u, e.z - C * 0.3 - s * u], [e.x + s * 0.3 + C * u, e.z + C * 0.3 - s * u])) bad.push("wall across a door"); }); }); });
  P.items.forEach((it) => { if (it.solid) it.segs.forEach((s) => S.push(s)); });
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; o.ring.forEach((q) => { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); }); const nx = Math.ceil((x1 - x0) / G) + 1, nz = Math.ceil((z1 - z0) / G) + 1, M = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) { const z = z0 + j * G + 1e-5, X = []; [o.ring].concat(o.holes).forEach((R) => { for (let i = 0, k = R.length - 1; i < R.length; k = i++) if ((R[i][1] > z) !== (R[k][1] > z)) X.push((R[k][0] - R[i][0]) * (z - R[i][1]) / (R[k][1] - R[i][1]) + R[i][0]); }); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - x0) / G)); i < nx && x0 + i * G < X[k + 1]; i++) M[j * nx + i] = 1; }
  S.forEach((s) => { const r = s[4] + 0.35 - 1e-4, i0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - r - x0) / G)), i1 = Math.min(nx - 1, Math.ceil((Math.max(s[0], s[2]) + r - x0) / G)), j0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - r - z0) / G)), j1 = Math.min(nz - 1, Math.ceil((Math.max(s[1], s[3]) + r - z0) / G)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (M[j * nx + i] && sd(s[0], s[1], s[2], s[3], x0 + i * G, z0 + j * G) < r) M[j * nx + i] = 0; });
  const near = (p, m) => { let b = -1, bd = 1e9; for (let a = -m; a <= m; a++) for (let e = -m; e <= m; e++) { const i = Math.round((p[0] - x0) / G) + a, j = Math.round((p[1] - z0) / G) + e; if (i < 0 || j < 0 || i >= nx || j >= nz || !M[j * nx + i]) continue; const q = a * a + e * e; if (q < bd) { bd = q; b = j * nx + i; } } return b; };
  const s = near(T[0], 3); if (s < 0) { bad.push("no standing at the start"); return bad; } const Q = [s]; M[s] = 2; while (Q.length) { const e = Q.pop(), i = e % nx; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const g = e + b * nx + a; if (i + a >= 0 && i + a < nx && M[g] === 1) { M[g] = 2; Q.push(g); } } }
  T.slice(1).forEach((p, i) => { const e = near(p, 3); if (e < 0 || M[e] !== 2) bad.push("no way from the start to way in " + (i + 1)); });
  const seen = {}, ids = {}; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (M[j * nx + i] === 2) { const r = FL.roomOf(P, x0 + i * G, z0 + j * G); if (r) seen[r.id] = (seen[r.id] || 0) + 1; }
  P.rooms.forEach((r) => { ids[r.id] = r; if (r.type !== "lobby" && !seen[r.id]) bad.push("can't reach a " + r.type); if (!P.flats.some((f) => f.id === r.flat) && r.type !== "lobby") bad.push("a room of no flat"); });
  P.flats.forEach((f) => { const R = P.rooms.filter((r) => r.flat === f.id), I = P.items.filter((q) => q.flat === f.id), n = (a) => I.some((q) => a.includes(q.name)), beds = R.filter((r) => r.type === "bed"), baths = R.filter((r) => r.type === "bath"); if (beds.length !== f.bhk) bad.push("bhk"); const up = f.home && o.k > (o.shop ? 1 : 0);
    if (!up && !(n(["kitchen_sink"]) && n(["kitchen_hob"]))) bad.push("no kitchen"); if (!baths.length && !f.home) bad.push("no bathroom"); if (f.home) P.homeBaths = baths.length; baths.forEach((b) => { const J = I.filter((q) => q.room === b.id).map((q) => q.name); if (!J.some((q) => /^wc_/.test(q)) || !J.includes("washbasin") || !J.includes("shower")) bad.push("bathroom without wc, basin or shower"); }); if (!f.home && f.bhk >= 2 && !(baths.some((b) => b.of) && baths.some((b) => !b.of))) bad.push("no attached + common bathroom");
    beds.forEach((b) => { if (!I.some((q) => q.room === b.id && /^(bed_|bunk|cot)/.test(q.name))) bad.push("bedroom without a bed"); });
    I.forEach((q) => { if (/^(wc_|washbasin|kitchen_sink|kitchen_hob)/.test(q.name)) { let ok = false; const fx = q.cx, fz = q.cz; for (let a = -15; a <= 15 && !ok; a++) for (let e = -15; e <= 15; e++) { const i = Math.round((fx - x0) / G) + a, j = Math.round((fz - z0) / G) + e; if (i < 0 || j < 0 || i >= nx || j >= nz || M[j * nx + i] !== 2 || Math.hypot(a, e) * G > 1.2) continue; const r = FL.roomOf(P, x0 + i * G, z0 + j * G); if (r && r.id === q.room) { ok = true; break; } } if (!ok) bad.push("can't use the " + q.name); } }); });
  return bad;
}
module.exports = { recOf, check, FL, dir }; if (require.main !== module) return;
function area(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); }
// one share of a place's buildings (every n-th, from i0)
function run(key, i0, n) {
  const D = JSON.parse(fs.readFileSync(path.join(dir, "assets/bharat", key + ".json"))), t = { homes: 0, storeys: 0, "1RK/studio": 0, "1BHK": 0, "2BHK": 0, "3BHK": 0, "4BHK+": 0, houses: 0, "no home fits": 0, "too small for a bath": 0, failed: 0 }, out = { t, worst: 0, plan: 0, why: {}, hs: {}, lines: [], bare: 0, all: 0, unused: 0 };
  D.b.forEach((B, i) => {
    if (i % n !== i0 || B[2] !== 0 || B[9] || !B[1] || FL.other(B[3])) return; const o = recOf(B, i, key), A = area(o.ring) - o.holes.reduce((s, h) => s + area(h), 0); t.homes++; let beds = 0, house = false, any = false; const hb = {};
    // the ground floor may be a shop in the game (it depends on the street): then the living rooms are one up, so both are tried
    for (const shop of o.shaft && o.fl > 1 && A < 90 ? [false, true] : [false]) for (const k of o.fl > 2 && shop ? [1, 2] : o.fl > 1 ? [0, 1] : [0]) {
      if (shop && !k) continue; const q = Object.assign({}, o, { k, shop }), t1 = process.hrtime.bigint(), P = FL.plan(q), ms = Number(process.hrtime.bigint() - t1) / 1e6; out.plan += ms; out.worst = Math.max(out.worst, ms);
      const bad = P ? check(q, P) : [], mult = k === 0 || shop ? 1 : o.fl - 1, none = !P || !P.flats.length; if (none && A > 110 && (k || !o.shaft)) bad.push("a big storey without a flat");
      if (bad.length) { t.failed++; bad.forEach((b) => { out.why[b] = (out.why[b] || 0) + 1; }); out.lines.push(["  #" + i, o.id, "k" + k, shop ? "shop" : "", "area " + A.toFixed(0), [...new Set(bad)].join("; ").slice(0, 200)].join(" ")); }
      if (P && P.flats[0] && P.flats[0].home) { const e = hb[shop ? "shop" : "home"] || (hb[shop ? "shop" : "home"] = { n: 0, a: 0 }); e.n += P.homeBaths; e.a = Math.max(e.a, P.flats[0].area); }
      if (shop) continue; t.storeys += mult; if (none) { out.bare += mult; continue; } any = true; out.all += A * mult; out.unused += P.waste * mult;
      P.flats.forEach((f) => { if (f.home) { house = true; beds += f.bhk * mult; } else t[f.bhk > 3 ? "4BHK+" : f.bhk ? f.bhk + "BHK" : "1RK/studio"] += mult; });
    }
    for (const sh in hb) if (!hb[sh].n) { if (hb[sh].a >= 32) { t.failed++; out.why["a house without a bathroom"] = (out.why["a house without a bathroom"] || 0) + 1; out.lines.push(["  #" + i, o.id, sh, "area " + A.toFixed(0), "free " + hb[sh].a.toFixed(0), "a house without a bathroom"].join(" ")); } else t["too small for a bath"]++; }
    if (!any) t["no home fits"]++; if (house) { t.houses++; out.hs[beds] = (out.hs[beds] || 0) + 1; t[beds > 3 ? "4BHK+" : beds ? beds + "BHK" : "1RK/studio"]++; }
  }); return out;
}
if (process.env.SHARE) { const [key, a, n] = process.env.SHARE.split(","); process.stdout.write(JSON.stringify(run(key, +a, +n)), () => process.exit(0)); return; }
(async () => {
  let fails = 0; const table = {}, N = Math.max(2, Math.min(4, require("os").cpus().length));
  for (const key of PL) {
    const t0 = Date.now(), R = await Promise.all([...Array(N).keys()].map((a) => new Promise((ok, no) => require("child_process").execFile(process.execPath, [__filename], { env: Object.assign({}, process.env, { SHARE: [key, a, N].join() }), maxBuffer: 1 << 26 }, (e, o, err) => (e ? no(new Error(err || e.message)) : ok(JSON.parse(o)))))));
    const S = R.reduce((A, B) => { for (const k of ["t", "why", "hs"]) for (const q in B[k]) A[k][q] = (A[k][q] || 0) + B[k][q]; for (const k of ["plan", "bare", "all", "unused"]) A[k] += B[k]; A.worst = Math.max(A.worst, B.worst); A.lines = A.lines.concat(B.lines); return A; });
    table[key] = S.t; fails += S.t.failed; if (process.env.DUMP || S.lines.length < 20) S.lines.forEach((l) => console.log(l));
    console.log(key, ((Date.now() - t0) / 1000).toFixed(1) + " s; planning " + (S.plan / S.t.storeys).toFixed(0) + " ms a storey, slowest " + S.worst.toFixed(0) + " ms; storeys that stay a plain hall " + S.bare + "; floor no flat could use " + (100 * S.unused / S.all).toFixed(1) + " %; whole houses by bedrooms " + JSON.stringify(S.hs), Object.entries(S.why).sort((a, b) => b[1] - a[1]).slice(0, 12).map((e) => "\n   " + e[1] + " × " + e[0]).join(""));
  }
  console.table(table); console.log(fails ? "FLATS FAIL " + fails : "FLATS PASS"); process.exit(fails ? 1 : 0);
})();
