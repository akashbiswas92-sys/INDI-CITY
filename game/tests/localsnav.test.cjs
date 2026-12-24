/* The ways of the residents of the real places (js/06dc-localsnav.js), in plain Node: footpaths on a small made-up
   net; then real homes of Colaba, planned here, with the walls js/03w-interiors.js and js/03wc-flatdraw.js would put up:
   from the street door and the stairs to every bed, seat, stove, desk and bathroom door of every flat, each step of the
   way measured against those walls by a checker of its own. Shops and the grand hotel need the game: tests/localsin.test.cjs.
   Run: node tests/localsnav.test.cjs     (MORE=1: many more buildings) */
"use strict";
const fs = require("fs"), path = require("path"), dir = path.join(__dirname, ".."), t00 = Date.now();
global.window = global; global.LVS = {}; const load = (f) => require("vm").runInThisContext(fs.readFileSync(path.join(dir, "js", f), "utf8"), { filename: f });
load("03wb-fittings.js"); load("03wa-flats.js"); load("06dc-localsnav.js");
const N = LVS.LocalsNav, FL = LVS.Flats; let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FAIL " + t); } return c; };
const sd = (ax, az, bx, bz, x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };

/* ---------------- footpaths ---------------- */
ok(N.route({ x: 0, z: 0 }, { x: 5, z: 5 }) === null, "a way before there is a net"); ok(N.length("mum04a", "work") === null, "a length before there is a net");
ok(N.street(null) === false && N.street({ v: 2 }) === false, "takes a net it doesn't know");
//   0 --- 1 ==x== 2 --- 3      x: a crossing. 4 is on its own; 5 far round
const J = { v: 1, nodes: [0, 0, 200, 0, 300, 0, 500, 0, 9000, 9000, 250, 900], edges: [0, 1, 0, 1, 2, 1, 2, 3, 0, 1, 5, 0, 5, 2, 0], doors: { "mumbai:b100_300": 0, "mumbai:b5000_-300": 3 }, len: { mum04a: { work: 96 } } };
ok(N.street(J) === true, "the net is taken"); ok(N.length("mum04a", "work") === 96 && N.length("mum04a", "sea") === null && N.length("nobody", "work") === null, "lengths known beforehand");
let r = N.route({ rec: "mumbai:b100_300" }, { rec: "mumbai:b5000_-300" }); ok(r && Math.hypot(r.pts[0].x - 1, r.pts[0].z - 3) < 1e-9 && Math.hypot(r.pts[r.pts.length - 1].x - 50, r.pts[r.pts.length - 1].z + 3) < 1e-9, "from door to door"); ok(r && Math.abs(r.len - (Math.hypot(1, 3) + 50 + 3)) < 1e-6, "its length " + (r && r.len)); ok(r && r.pts.filter((p) => p.cross).length === 1 && r.pts.find((p) => p.cross).x === 30, "one crossing, marked at its far end");
r = N.route({ x: 5, z: 1 }, { x: 15, z: 2 }); ok(r && Math.abs(r.len - 13) < 1e-6, "along one footpath, " + (r && r.len)); r = N.route({ x: 5, z: 1 }, { x: 45, z: -1 }); ok(r && Math.abs(r.len - 42) < 1e-6, "from a point to a point, " + (r && r.len));
r = N.route({ x: 5, z: 1 }, { x: 5.2, z: 1.4 }); ok(r && r.len < 1 && r.pts.length === 2, "a few steps"); ok(N.route({ x: 900, z: 900 }, { x: 0, z: 0 }) === null, "no way from the far corner"); ok(N.route({ rec: "mumbai:b100_300" }, { rec: "nonsense" }) === null, "no such door");

/* ---------------- homes ---------------- */
const c = (v) => v / 100, MAP = JSON.parse(fs.readFileSync(path.join(dir, "assets/bharat/mumbai.json"))), fr = (o) => { const C = Math.cos(o.a), S = Math.sin(o.a); return (u, v) => [o.x - S * u + C * v, o.z + C * u + S * v]; };
const FH = 3.2;
function recOf(i) {
  const B = MAP.b[i], pts = (q) => { const o = []; for (let j = 0; j < q.length; j += 2) o.push([q[j] / 10, q[j + 1] / 10]); return o; }, turn = (q, s) => { let a = 0; for (let j = 0, k = q.length - 1; j < q.length; k = j++) a += q[k][0] * q[j][1] - q[j][0] * q[k][1]; return a * s < 0 ? q.reverse() : q; }, d = B[5], a = c(d[2]);
  const R = { id: "mumbai:b" + d[0] + "_" + d[1], n: i, rings: [turn(pts(B[0][0]), 1)].concat(B[0].slice(1).map((h) => turn(pts(h), -1))), base: 5, fh: FH, fl: B[1], doors: [{ x: c(d[0]), z: c(d[1]), nx: Math.cos(a), nz: Math.sin(a), k: 0 }], walls: [], fd: {} }; R.top = R.base + R.fl * FH;
  if (B[6]) R.shaft = { x: c(B[6][0]), z: c(B[6][1]), a: c(B[6][2]), w: c(B[6][3]), l: c(B[6][4]) }; if (B[7]) R.lift = { x: c(B[7][0]), z: c(B[7][1]), a: c(B[7][2]) };
  const W = (a, b, y0, y1, t) => R.walls.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], y0, y1, t: t || 0.06, on: true }), D = R.doors[0];
  R.rings.forEach((P) => P.forEach((p, j) => { const q = P[(j + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; const s = ((D.x - p[0]) * (q[0] - p[0]) + (D.z - p[1]) * (q[1] - p[1])) / l; if (sd(p[0], p[1], q[0], q[1], D.x, D.z) < 0.12 && s > 0.5 && s < l - 0.5) { const e = (t) => [p[0] + (q[0] - p[0]) * t / l, p[1] + (q[1] - p[1]) * t / l], u = Math.max(0, s - 0.6), v = Math.min(l, s + 0.6); W(p, e(u), 1, R.top); W(e(v), q, 1, R.top); W(e(u), e(v), R.base + 2.25, R.top); } else W(p, q, 1, R.top); }));
  if (R.shaft) { const s = R.shaft, F = fr(s), h = s.w / 2, e = R.top + 2; W(F(-h, 0), F(-h, s.l), 4, e); W(F(h, 0), F(h, s.l), 4, e); W(F(-h, s.l), F(h, s.l), 4, e); W(F(0, 0), F(0, s.l - 1), 4, e, 0.04); W(F(0, 0), F(h, 0), 4, R.base + 2.5, 0.04); }
  if (R.lift) { const F = fr(R.lift); [[-0.9, 0, -0.9, 1.8], [0.9, 0, 0.9, 1.8], [-0.9, 1.8, 0.9, 1.8], [-0.9, 0, 0.9, 0]].forEach((q) => W(F(q[0], q[1]), F(q[2], q[3]), 4, R.top)); }
  return R;
}
function furnish(R, k) {                          // as js/03wc-flatdraw.js begin() does
  let o = { ring: R.rings[0], holes: R.rings.slice(1), shaft: R.shaft, lift: R.lift, doors: R.doors, fl: R.fl, k, seed: FL.seedOf(R.id) }, P = FL.pack(FL.plan(o)), y = R.base + k * FH; if (!P) { R.fd[k] = { k, ready: true, P: null }; return null; }
  const W = (a, b, d, e, t, h) => R.walls.push({ ax: a, az: b, bx: d, bz: e, y0: y - 0.1, y1: y + h, t, on: true }); P.walls.forEach((w) => W(w.a[0], w.a[1], w.b[0], w.b[1], w.t, FH - 0.2)); (P.wells || []).forEach((L) => L.forEach((a, i) => { const b = L[(i + 1) % L.length]; W(a[0], a[1], b[0], b[1], 0.08, FH - 0.2); }));
  P.items.forEach((it) => { if (it.solid && it.segs) it.segs.forEach((s) => W(s[0], s[1], s[2], s[3], s[4], Math.max(0.5, (LVS.Fittings.NAMES[it.name] || { h: 1 }).h))); }); R.fd[k] = { k, ready: true, P, units: [] }; return P;
}
const T = { storeys: 0, flats: 0, spots: {}, ways: 0, metres: 0, lay: [], slice: 0, path: [], noSeat: 0, shut: 0 };
function checkWay(R, k, P, what) {                // each step of a way: on the floor, never nearer a wall than a body's half width
  const y = R.base + k * FH, L = R.walls.filter((w) => w.on && w.y0 < y + 1.45 && w.y1 > y + 0.06); let m = 9, len = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z), s = Math.ceil(l / 0.04) || 1; len += l; for (let j = 0; j <= s; j++) { const x = P[i - 1].x + (P[i].x - P[i - 1].x) * j / s, z = P[i - 1].z + (P[i].z - P[i - 1].z) * j / s; for (const w of L) { const d = sd(w.ax, w.az, w.bx, w.bz, x, z) - w.t; if (d < m) m = d; } } } T.ways++; T.metres += len; T.near = Math.min(T.near === undefined ? 9 : T.near, m); return ok(m > 0.2, what + ": " + m.toFixed(2) + " m from a wall");      // (0.26 on the grid's points, a little less between them)
}
function storey(R, k, doors) {
  const P = furnish(R, k), tag = "#" + R.n + " storey " + k; if (!P || !P.flats.length) return; T.storeys++; ok(N.storey(Object.assign({}, R, { fd: { [k]: { ready: false, P } } }), k) === null, tag + ": a storey that isn't ready"); const S = N.storey(R, k); if (!ok(!!S, tag + ": no grid")) return; ok(N.storey(R, k) === S, tag + ": laid out twice"); ok(S.near({ x: 0, z: 0 }) === null, tag + ": answers too early");
  let t0 = performance.now(), sum = 0, big = 0; for (;;) { const a = performance.now(), d = S.more(3); big = Math.max(big, performance.now() - a); if (d) break; } sum = performance.now() - t0; T.lay.push(sum); T.slice = Math.max(T.slice, big);
  const F = R.shaft && fr(R.shaft), A = F ? F(-R.shaft.w / 4, -0.6) : [R.doors[0].x - R.doors[0].nx * 0.7, R.doors[0].z - R.doors[0].nz * 0.7], from = { x: A[0], z: A[1] }; ok(S.free(from.x, from.z) || S.near(from, 0.35), tag + ": can't stand at the foot of the stairs");
  if (doors) { const w = S.path(from, N.entry(R).inn); if (ok(!!w, tag + ": no way from the stairs to the street door")) checkWay(R, k, w, tag + " to the street"); }
  P.flats.forEach((f) => {
    T.flats++; const q = S.spots(f.id), t = tag + " flat " + (f.no || f.id) + " (" + f.name + ")"; ok(S.spots(f.id) === q, t + ": spots made twice"); const rooms = P.rooms.filter((e) => e.flat === f.id), up = f.home && k > 0; for (const a in q) T.spots[a] = (T.spots[a] || 0) + q[a].length;
    const places = q.bed.reduce((s) => s + 1, 0); ok(new Set(q.bed.map((b) => b.room)).size >= f.bhk, t + ": a bedroom whose bed can't be got to (" + places + " places)"); ok(up || q.cook.length && q.cook[0].kind === "kitchen_hob", t + ": no stove"); ok(q.idle.length > 0, t + ": nowhere to stand"); if (rooms.some((e) => e.type === "bath")) ok(q.wash.length > 0, t + ": no bathroom door"); if (!q.sofa.length && !q.eat.length && !up) T.noSeat++;
    const keys = [].concat(...Object.values(q)).map((s) => s.key); ok(new Set(keys).size === keys.length, t + ": a key used twice");
    for (const a in q) q[a].forEach((s) => {
      const p0 = performance.now(), w = S.path(from, s.from); T.path.push(performance.now() - p0); if (!ok(!!w, t + ": no way to " + a + " " + s.kind)) return; checkWay(R, k, w, t + " to " + a); ok(Math.hypot(w[w.length - 1].x - s.from.x, w[w.length - 1].z - s.from.z) < 0.01, t + ": the way ends elsewhere");
      ok(S.flatAt(s.from) === f.id, t + ": gets to " + a + " from another flat"); const rm = S.roomAt(s); ok(a === "bed" || rm && rm.id === s.room, t + ": " + a + " in the wrong room"); ok(Math.hypot(s.x - s.from.x, s.z - s.from.z) < (a === "bed" ? 2.1 : 1.75), t + ": " + a + " far from where one gets to it");
      if (s.from !== s && a !== "wash") { const wl = P.walls.some((e) => { const u = (s.x - s.from.x) * (e.b[1] - e.a[1]) - (s.z - s.from.z) * (e.b[0] - e.a[0]); if (Math.abs(u) < 1e-9) return false; const g = ((e.a[0] - s.from.x) * (e.b[1] - e.a[1]) - (e.a[1] - s.from.z) * (e.b[0] - e.a[0])) / u, h = ((e.a[0] - s.from.x) * (s.z - s.from.z) - (e.a[1] - s.from.z) * (s.x - s.from.x)) / u; return g > 0 && g < 1 && h > 0 && h < 1; }); ok(!wl, t + ": " + a + " got to through a wall"); }
      if (a === "wash") { const i = S.roomAt(s.inn); ok(i && i.type === "bath", t + ": the bathroom isn't in the bathroom"); ok(!rm || rm.type !== "bath", t + ": waits inside the bathroom"); }
      if (a === "bed") { const it = P.items[s.item], C = Math.cos(it.ry), Z = Math.sin(it.ry), inn = (p) => { const x = p.x - it.cx, z = p.z - it.cz; return Math.abs(x * C - z * Z) < it.hw + 0.02 && Math.abs(x * Z + z * C) < it.hd + 0.02; }; ok(inn(s.head) && inn(N.lay(s, 1.72)) && inn(N.lay(s, 1.1)), t + ": lies beside the " + it.name); }
    });
    const D = S.door(f.id); if (!f.home) { ok(!!D && S.flatAt(D.inn) === f.id && S.flatAt(D.out) === 0, t + ": its front door"); }
  });
  // name plates: on the lobby's side, by the door of the right flat
  const fam = P.flats.map((f, i) => ({ id: "f" + i, surname: "Name " + i, home: { bhk: f.bhk } })), M = N.match(P, fam); ok(new Set(Object.values(M)).size === fam.length, tag + ": two families in one flat"); fam.forEach((f) => { const q = P.flats.find((e) => e.id === M[f.id]); ok(q && q.bhk === f.home.bhk, tag + ": " + f.id + " in the wrong size"); });
  if (P.signs.length) { const L = N.plates(R, k, fam); ok(L.length === P.signs.filter((s) => s.flat).length, tag + ": plates " + L.length); L.forEach((p) => { const d = P.doors.find((e) => e.type === "main" && e.flat === p.flat), beside = p.y < R.base + k * FH + 2; T.beside = (T.beside || 0) + (beside ? 1 : 0); T.plates = (T.plates || 0) + 1; ok(Math.hypot(p.x - d.x, p.z - d.z) < 1.4 && (S.flatAt({ x: p.x + p.nx * 0.3, z: p.z + p.nz * 0.3 }) === 0), tag + ": a plate away from its door"); }); }
}
/* ---------------- stairs: the floor of js/03w-interiors.js groundIn(), step by step ---------------- */
function climb(R) {
  const s = R.shaft, run = s.l - 1, C = Math.cos(s.a), Z = Math.sin(s.a), g = (x, z, yh) => { x -= s.x; z -= s.z; const u = -Z * x + C * z, v = C * x + Z * z, lim = yh + 1.3; let best = null; const see = (y) => { if (y <= lim && (best === null || y > best)) best = y; }; if (Math.abs(u) <= s.w / 2 && v >= 0 && v <= s.l) { see(R.base); for (let k = 0; k < R.fl; k++) { const y = R.base + k * FH, t = v / run; see(t >= 1 ? y + FH / 2 : u < 0 ? y + Math.ceil(t * 8) / 8 * FH / 2 : y + FH / 2 + Math.ceil((1 - t) * 8) / 8 * FH / 2); } return best; } for (let k = R.fl; k >= 0; k--) if (R.base + k * FH <= lim) return R.base + k * FH; return R.base; };
  const last = R.fl - 1, up = N.stairs(R, 0, last), dn = N.stairs(R, last, 0); ok(up.length === 8 * last && dn.length === up.length, "#" + R.n + " stairs " + up.length); [up, dn].forEach((L, w) => { let y = R.base + (w ? last : 0) * FH, worst = 0, jump = 0; L.forEach((p, i) => { if (!i) return; const q = L[i - 1], l = Math.hypot(p.x - q.x, p.z - q.z), m = Math.ceil(l / 0.05) || 1; for (let j = 1; j <= m; j++) { const f = g(q.x + (p.x - q.x) * j / m, q.z + (p.z - q.z) * j / m, y); jump = Math.max(jump, Math.abs(f - y)); y = f; worst = Math.max(worst, Math.abs(y - (q.y + (p.y - q.y) * j / m))); } ok(p.leg === true, "a way point"); }); ok(Math.abs(y - (R.base + (w ? 0 : last) * FH)) < 0.01, "#" + R.n + (w ? " down" : " up") + " ends at " + y); ok(jump < 0.25, "#" + R.n + " a step of " + jump.toFixed(2)); ok(worst < 0.25, "#" + R.n + " feet " + worst.toFixed(2) + " m off the stairs"); }); ok(N.stairs(R, 1, 1).length === 0 && N.stairs(R, 0, R.fl) === null, "no stairs where there are none");
}
const LIST = process.env.MORE ? MAP.b.map((B, i) => i).filter((i) => MAP.b[i][6] && MAP.b[i][2] === 0 && !MAP.b[i][9] && !FL.other(MAP.b[i][3])).filter((q, i) => i % 3 === 0) : [96, 117, 129, 132, 133, 134, 137, 84];
LIST.forEach((i) => { const R = recOf(i); storey(R, 0, true); storey(R, 1); if (R.fl > 3) storey(R, 3); if (R.shaft && R.fl > 1) climb(R); });
ok(N.floor({ walls: null, fl: 2 }, 0) === null, "a floor of a closed building"); const RF = recOf(96); RF.shop = true; const SF = N.floor(RF, 0); ok(SF && N.floor(RF, 0) === SF && N.floor(RF, 9) === null, "the shop floor"); while (!SF.more(3)); { const s = fr(RF.shaft)(-RF.shaft.w / 4, -0.6), w = SF.path({ x: s[0], z: s[1] }, N.entry(RF).inn); if (ok(!!w, "from the stairs through the shop to the street")) checkWay(RF, 0, w, "through the shop"); }
const av = (L) => L.reduce((a, b) => a + b, 0) / L.length; console.log(LIST.length + " buildings, " + T.storeys + " storeys, " + T.flats + " flats; places " + JSON.stringify(T.spots) + "; flats without a seat " + T.noSeat + "; name plates beside the door " + T.beside + " of " + T.plates);
console.log(T.ways + " ways, " + T.metres.toFixed(0) + " m, nearest to a wall " + T.near.toFixed(2) + " m; laying out a storey " + av(T.lay).toFixed(1) + " ms (most " + Math.max(...T.lay).toFixed(1) + "), longest slice " + T.slice.toFixed(1) + " ms; a way " + av(T.path).toFixed(2) + " ms (most " + Math.max(...T.path).toFixed(1) + ")");
console.log((bad ? "LOCALSNAV FAIL " + bad : "LOCALSNAV PASS") + " (" + n + " checks, " + ((Date.now() - t00) / 1000).toFixed(1) + " s)"); process.exit(bad ? 1 : 0);
