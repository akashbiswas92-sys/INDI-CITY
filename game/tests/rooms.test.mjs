/* Hotels' guest rooms, hospitals' wards (js/03zi-rooms.js) and the classes of schools and colleges (js/03zk-classes.js), in plain
   Node: opens every one of them in the real places and checks that the stairs, the lift, every room's door, the way past its bed
   and its bathroom, every seat in class and every blackboard can be walked to with everything standing where it stands.   Run: node tests/rooms.test.mjs [place …] */
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url"; import * as THREE from "three";
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), noop = () => {};
// a canvas that draws nothing
const any = () => new Proxy(function () {}, { get: (t, k) => k === "data" ? new Uint8ClampedArray(1024 * 1024 * 4) : k === Symbol.toPrimitive ? () => 0 : any(), set: () => true, apply: () => any() });
globalThis.window = globalThis; globalThis.THREE = THREE; globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, classList: { toggle: noop, add: noop, remove: noop }, appendChild: noop, getContext: any, toDataURL: () => "" }), createElementNS: () => ({ addEventListener: noop, removeEventListener: noop }), getElementById: () => null, querySelector: () => null, body: { appendChild: noop } };
const player = { x: 0, y: 0, z: 0 };
globalThis.LVS = { Surface: { dress: (m) => m, tex: () => new THREE.Texture(), of: () => 0, byColour: (g) => g }, Gloss: { add: noop }, Quality: { effective: () => "low", onChange: noop }, Physics: {}, Civic: { propNow: () => false }, Objects: { tweak: (id, x, z, ry) => ({ x, z, yaw: ry, s: 1, dy: 0 }), NAMES: {} }, State: { state: { player } } };
process.on("unhandledRejection", noop);      // (the painted textures: there is no canvas here)
for (const f of ["03wb-fittings", "03w-interiors", "03z-sacred", "03zb-daily", "03zi-rooms", "03zk-classes"]) vm.runInThisContext(fs.readFileSync(path.join(DIR, "js", f + ".js"), "utf8"), { filename: f });
const I = LVS.Interiors, c = (v) => v / 100, FH = 3.2; I.init({ scene: new THREE.Scene(), player });
const pts = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 10, r[i + 1] / 10]); return o; }, area = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
// a 0.6 m wide body over the storey, on a 5 cm grid: which of these spots can it get to?
function walk(R, y, from, to) {
  const g = 0.05, W = R.walls.filter((w) => w.on && w.y0 < y + 1.4 && w.y1 > y + 0.1), P = R.rings[0], x0 = Math.min(...P.map((q) => q[0])), z0 = Math.min(...P.map((q) => q[1])), nx = Math.ceil((Math.max(...P.map((q) => q[0])) - x0) / g) + 1, nz = Math.ceil((Math.max(...P.map((q) => q[1])) - z0) / g) + 1, S = new Uint8Array(nx * nz), cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  for (const w of W) { const r = w.t + 0.3, dx = w.bx - w.ax, dz = w.bz - w.az, l = dx * dx + dz * dz || 1; for (let j = cl(Math.floor((Math.min(w.az, w.bz) - r - z0) / g), nz); j <= cl(Math.ceil((Math.max(w.az, w.bz) + r - z0) / g), nz); j++) for (let i = cl(Math.floor((Math.min(w.ax, w.bx) - r - x0) / g), nx); i <= cl(Math.ceil((Math.max(w.ax, w.bx) + r - x0) / g), nx); i++) { const x = x0 + i * g, z = z0 + j * g, t = Math.max(0, Math.min(1, ((x - w.ax) * dx + (z - w.az) * dz) / l)); if (Math.hypot(w.ax + dx * t - x, w.az + dz * t - z) < r) S[j * nx + i] = 1; } }
  const near = (p, want, m) => { let b = -1, bd = 1e9; for (let a = -m; a <= m; a++) for (let e = -m; e <= m; e++) { const i = Math.round((p[0] - x0) / g) + a, j = Math.round((p[1] - z0) / g) + e; if (i >= 0 && j >= 0 && i < nx && j < nz && S[j * nx + i] === want && a * a + e * e < bd) { bd = a * a + e * e; b = j * nx + i; } } return b; }, s = near(from, 0, 10); if (s < 0) return to.map(() => false);
  const Q = [s]; S[s] = 2; while (Q.length) { const q = Q.pop(), i = q % nx; for (const e of [i ? q - 1 : -1, i < nx - 1 ? q + 1 : -1, q - nx, q + nx]) if (e >= 0 && e < S.length && !S[e]) { S[e] = 2; Q.push(e); } } return to.map((p) => near(p, 2, 6) >= 0);
}
let bad = 0;
/* 🏫 every pupil sits at a desk facing the board of the class, near enough to read it, on a seat they can get to from the aisle; a
   teacher can stand at each board */
function school(R, use, sum, place) {
  I.open(R); sum[0]++; const wrong = (k, t) => { bad++; console.log("  " + t + " ·", place, R.name, "storey", k); };
  for (let k = 0; k < R.fl; k++) {
    const y = k * FH, S = (R.seats || []).filter((q) => q.k === k && q.kind === "bench2"), B = (R.posts || []).filter((q) => q.k === k && /^board/.test(q.kind)); if (!S.length) { sum[3]++; continue; } if (!B.length) { wrong(k, "benches and no board"); continue; }
    sum[1] += B.length; sum[2] += S.length; const from = k && R.shaft ? R.shaft.F(-R.shaft.w / 4, -0.62) : [R.doors[0].x - R.doors[0].nx * 0.7, R.doors[0].z - R.doors[0].nz * 0.7], ends = S.map((q) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); return [1, -1].flatMap((e) => [0.66, 0.94].map((u) => [q.x + e * u * c, q.z - e * u * s])); });
    const ok = walk(R, y, from, ends.flat()); S.forEach((q, i) => { if (!ok.slice(i * 4, i * 4 + 4).some(Boolean)) wrong(k, "no way to a seat"); const b = B[q.cls] || B[0], dx = b.x - q.x, dz = b.z - q.z, d = Math.hypot(dx, dz), f = (dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw)) / d; if (f < 0.35 || d > 8) wrong(k, "a pupil faces away from the board (" + f.toFixed(2) + ", " + d.toFixed(1) + " m)"); });
    walk(R, y, from, B.map((q) => [q.x, q.z])).forEach((o) => { if (!o) wrong(k, "no way to a blackboard"); });
  }
}
for (const place of process.argv.length > 2 ? process.argv.slice(2) : ["mumbai", "jaipur", "varanasi", "amritsar"]) {
  const D = JSON.parse(fs.readFileSync(path.join(DIR, "assets/bharat", place + ".json"))), sum = { hotel: [0, 0, 0], health: [0, 0, 0] }, cls = { school: [0, 0, 0, 0], college: [0, 0, 0, 0] };
  for (const B of D.b) {
    const use = B[9]; if (!sum[use] && !cls[use] || !B[1] || !B[5]) continue; const d = B[5], a = c(d[2]), s = B[6], l = B[7], R = { rings: B[0].map(pts), base: 0, fl: B[1], fh: FH, top: B[1] * FH, kind: B[2], name: B[3] || B[10] || "", parts: [], leafs: [], doors: [{ x: c(d[0]), z: c(d[1]), nx: Math.cos(a), nz: Math.sin(a), k: 0 }], use, id: "b" };
    if (area(R.rings[0]) < 0) R.rings[0].reverse(); if (s) R.shaft = { x: c(s[0]), z: c(s[1]), a: c(s[2]), w: c(s[3]), l: c(s[4]) }; if (l) R.lift = { x: c(l[0]), z: c(l[1]), a: c(l[2]) };
    if (cls[use]) { school(R, use, cls[use], place); I.reset(); continue; }
    I.open(R); const rooms = (R.suites || []).filter((r) => r.q); sum[use][0]++; sum[use][1] += rooms.length; if (!rooms.length) sum[use][2]++;
    for (let k = 0; k < R.fl; k++) {
      const y = k * FH, L = rooms.filter((r) => Math.abs(r.y - y) < 0.1); if (!L.length) continue; const T = [], N = []; const from = k && R.shaft ? R.shaft.F(-R.shaft.w / 4, -0.62) : [R.doors[0].x - R.doors[0].nx * 0.7, R.doors[0].z - R.doors[0].nz * 0.7];
      if (R.shaft) { T.push(R.shaft.F(-R.shaft.w / 4, -0.62)); N.push("the stairs"); } if (R.lift) { T.push(R.lift.F(0, -0.62)); N.push("the lift"); }
      L.forEach((r, i) => { const q = r.q, h = use === "hotel"; (h ? [[q.door, q.D - 0.7, "door"], [2.45, q.D - 1.95, "bedside"], [1.33, q.D - 0.76, "bathroom"]] : [[q.W / 2, q.D - 0.8, "ward"]]).forEach((e) => { T.push(q.at(e[0], e[1])); N.push("room " + i + "'s " + e[2]); }); });
      walk(R, y, from, T).forEach((ok, i) => { if (!ok) { bad++; console.log("  can't get to", N[i], "·", place, R.name, "storey", k); } });
    }
    I.reset();
  }
  for (const u in cls) console.log(place + ": " + cls[u][0] + " " + u + "s, " + cls[u][1] + " classes with " + cls[u][2] + " seats (" + cls[u][3] + " storeys too small for one)");
  console.log(place + ": " + sum.hotel[0] + " hotels, " + sum.hotel[1] + " guest rooms (" + sum.hotel[2] + " too small to divide) · " + sum.health[0] + " hospitals, " + sum.health[1] + " wards");
}
console.log(bad ? "❌ " + bad + " places out of reach" : "✅ every room, bathroom, seat in class, blackboard, stair and lift can be walked to"); process.exit(bad ? 1 : 0);
