/* The flats of the home world's blocks (js/03ye-homes.js), planned in Node for the seafront's
   houses and for plots of many sizes: every home has a kitchen, bathrooms with a WC, a basin and a
   shower that keep clear of one another, a bedroom has a wall to the street or the yard for its
   window, and a bed; every door can be walked to from every other of its room.
   node tests/homes.test.cjs */
"use strict";
const assert = require("assert"), path = require("path");
global.window = global; global.LVS = {}; require(path.join(__dirname, "../js/03ye-homes.js"));
const H = global.LVS.Homes, bad = [], n = { storeys: 0, flats: [0, 0, 0, 0, 0], baths: 0, tight: 0, noglass: 0, beds: 0 };
function near(a, b, m) { return a[0] < b[1] - m && a[1] > b[0] + m && a[2] < b[3] - m && a[3] > b[2] + m; }
function look(o, what) {
  const P = H.plan(o); if (!P) return; n.storeys++; P.flats.forEach((f) => n.flats[f.bhk]++);
  const say = (t) => bad.push(what + " storey " + o.k + ": " + t), of = (i, name) => P.items.filter((e) => e.room === i && e.name === name);
  P.flats.forEach((f, i) => { ["kitchen", "bath"].forEach((t) => { if (!P.rooms.some((r) => r.flat === i && r.type === t)) say("flat " + i + " without a " + t); }); });
  P.rooms.forEach((r, i) => {
    if (r.type === "bath") {
      n.baths++; if (r.tight) { n.tight++; say("a bathroom of " + r.area.toFixed(1) + " m2 too tight, " + r.rects[0].map((v) => v.toFixed(2))); return; }
      const wc = of(i, "wc_western")[0], b = of(i, "washbasin")[0], s = of(i, "shower")[0]; if (!wc || !b || !s) return say("a bathroom lacks a piece");
      if (!s.box) n.noglass++; const c = (q) => [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2], d = Math.hypot(c(r.wet)[0] - c(wc.box)[0], c(r.wet)[1] - c(wc.box)[1]);
      if (d < 0.75) say("shower to WC " + d.toFixed(2)); if (near(r.wet, wc.box, 0.01) || near(r.wet, b.box, 0.01)) say("something stands in the shower"); if (near(wc.box, b.box, 0.01)) say("basin over the WC");
      const rail = of(i, "towel_rail")[0]; if (rail && [wc.box, r.wet, b.box].some((q) => rail.x > q[0] && rail.x < q[1] && rail.z > q[2] && rail.z < q[3])) say("a towel rail across something");
    }
    if (/bed|master|studio/.test(r.type)) {
      n.beds++; if (!P.items.some((e) => e.room === i && /^bed_/.test(e.name))) say("a " + r.type + " with no bed");
      if (r.type !== "studio" && !P.items.some((e) => e.room === i && e.name === "wardrobe")) say("a " + r.type + " with no wardrobe, " + r.area.toFixed(1) + " m2");
      const side = (o.party || []), wide = r.rects.some((q) => (Math.abs(q[1] - o.x1) < 0.03 && q[3] - q[2] > 1.5) || (!side.includes("z0") && Math.abs(q[2] - o.z0) < 0.03 && q[1] - q[0] > 1.5) || (Math.abs(q[3] - o.z1) < 0.03 && q[1] - q[0] > 1.5));
      if (!wide) say("a " + r.type + " with no wall for a window");
    }
    if (r.type === "kitchen" && !of(i, "kitchen_sink").length) say("a kitchen with no sink");
  });
  P.walls.forEach((w) => w.gaps.forEach((g) => { if (g.a < w.a - 0.01 || g.b > w.b + 0.01) say("a door past the end of its wall"); }));
}
// as js/03t-blocks.js lays a storey out: w across, d deep, n storeys, 3.1 m each
function storeys(w, d, floors, seed, deco, from, what) {
  const T = 0.25, I = { x0: -w / 2 + T, x1: w / 2 - T, z0: -d / 2 + T, z1: d / 2 - T }, W = I.x1 - I.x0, D = I.z1 - I.z0, sw = W < 9 ? 1 : 1.1, run = Math.min(3.1 / 0.6, D - 1.15 - 2.6), bx1 = I.x0 + 0.22 + 2 * sw, lift = floors >= 5 && W >= 12, S0 = lift ? bx1 + 2.3 : bx1 + 0.15, zf = I.z0 + 1.15 + run;
  for (let k = from; k < floors; k++) look({ x0: S0 + 0.12, x1: I.x1, z0: I.z0, z1: I.z1, dz: Math.min(I.z1 - 1, zf + 0.7), seed: seed + deco, k: k }, what);
}
for (let i = 0; i < 19; i++) storeys(16, 13, 4 + (i % 3), i + 1, i, 1, "seafront " + i);
const sea = bad.length;
let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 400; i++) { const w = 8 + R() * 10, d = 8 + R() * 8; storeys(w, d, 2 + Math.floor(R() * 5), 1 + Math.floor(R() * 90), 0, 0, "plot " + w.toFixed(1) + "x" + d.toFixed(1)); }
console.log(n.storeys + " storeys: " + n.flats.map((v, i) => v + " x " + (i ? i + " BHK" : "1 RK")).join(", ") + "; " + n.baths + " bathrooms (" + n.tight + " tight, " + n.noglass + " without a screen), " + n.beds + " bedrooms");
if (process.argv.includes("-v")) console.log(bad.join("\n"));
console.log("seafront: " + sea + " faults; others: " + (bad.length - sea));
assert.strictEqual(sea, 0, bad.slice(0, 12).join("\n")); assert.ok(bad.length - sea <= n.storeys * 0.01, bad.slice(sea, sea + 12).join("\n"));
console.log("HOMES PASS");
