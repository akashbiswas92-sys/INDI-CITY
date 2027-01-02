/* Who lives in the real places (js/06db-localsdata.js) and the footpaths they walk (assets/bharat/<place>.ways.json):
   ids, seeds and names that never repeat, homes with stairs and storeys that exist, one person to a post, outfits, ages,
   a net in one piece that keeps out of buildings and the sea, and everybody's ways measured again and short enough.
   The checks are those of tools/bharat/people.mjs. Whether the flats have beds enough, only that tool can tell (it asks the game).
   node tests/localsdata.test.cjs [-v]     (PLACE=varanasi: another place than Colaba) */
"use strict";
const PLACE = process.env.PLACE || "mumbai", assert = require("assert"), fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
(async () => {
  const T = await import(pathToFileURL(path.join(__dirname, "../tools/bharat/people.mjs"))), A = T.load(PLACE), r = T.check(A);
  assert.deepStrictEqual(r.bad, [], r.bad.join("\n"));
  assert.ok(PLACE === "mumbai" ? r.families === 16 && r.people >= 50 && r.people <= 56 : r.families >= 12 && r.families <= 16 && r.people >= 40 && r.people <= 52, "families and people"); assert.ok(r.near >= 6 && r.by.every((n) => n >= 3), "residents at work by the arrival point at 9, 13 and 18: " + r.by);
  const kb = fs.statSync(path.join(__dirname, "..", A.L.ways)).size / 1024; assert.ok(kb < 120, "ways file " + kb.toFixed(0) + " KB");
  const off = {}; A.L.families.forEach((F) => { off[F.off] = (off[F.off] || 0) + 1; }); assert.ok(Object.values(off).every((n) => n === 1), "two families keep the same minutes");
  assert.ok([0, 1].every((n) => A.L.families.filter((F) => F.out === n).length >= 6), "evenings out alternate"); const work = A.L.families.flatMap((F) => F.who.filter((q) => q.job)), late = work.filter((q) => q.job.to >= 20 || q.job.from >= 11).length; assert.ok(late >= work.length * 0.2, "some work late or off-shift");
  // families live close together, three or more to a building
  const at = {}; A.L.families.forEach((F) => { at[F.home] = (at[F.home] || 0) + 1; }); assert.ok(Object.keys(at).length >= 4 && Object.keys(at).length <= 6, "4 to 6 buildings");
  // the checks do catch what they are for
  const broken = (what, change, says) => { const B = { ...A, L: JSON.parse(JSON.stringify(A.L)), W: JSON.parse(JSON.stringify(A.W)) }; change(B); const bad = T.check(B).bad; assert.ok(bad.some((t) => says.test(t)), what + " was not noticed: " + bad.join("; ")); }, kid = (L) => L.families.flatMap((F) => F.who).find((q) => q.role === "kid");
  broken("an everyday word as a child's name", (B) => { kid(B.L).first = "Khushi"; }, /everyday word/); broken("a child named like a grown-up", (B) => { kid(B.L).first = "Sunita"; }, /grown-up's name/); broken("a seed twice", (B) => { B.L.families[1].who[0].seed = B.L.families[0].who[0].seed; }, /seed twice/);
  broken("a storey too high", (B) => { B.L.families[0].k = 40; }, /no storey/); broken("two people at one post", (B) => { const w = B.L.families.flatMap((F) => F.who).filter((q) => q.job); Object.assign(w[1].job, w[0].job); }, /somebody else/); broken("a far home", (B) => { const h = Object.values(B.L.homes)[0], at = (id) => id.split(":b")[1].split("_").map(Number), a = at(h.rec); h.rec = Object.keys(B.W.doors).filter((id) => B.D.b.some((q) => q[6] && !q[9] && !q[2] && PLACE + ":b" + q[5][0] + "_" + q[5][1] === id)).sort((p, q) => Math.hypot(at(q)[0] - a[0], at(q)[1] - a[1]) - Math.hypot(at(p)[0] - a[0], at(p)[1] - a[1]))[0]; }, /m away/);
  broken("a net through a house", (B) => { B.W.edges.push(0, B.W.nodes.length / 2 - 1, 0); }, /in a building or in the sea/); broken("a net in pieces", (B) => { B.W.nodes.push(0, 0); }, /in pieces/); broken("old lengths", (B) => { B.W.len[Object.keys(B.W.len)[0]].sea++; }, /out of date/);
  if (process.argv.includes("-v")) r.routes.forEach((q) => console.log(q.id, q.name, JSON.stringify(q.o)));
  const m = (k) => r.routes.map((q) => q.o[k]).filter((v) => v !== undefined).sort((a, b) => a - b), of = (k) => { const v = m(k); return k + " " + v[0] + "-" + v[v.length - 1] + " m (middle " + v[v.length >> 1] + ")"; };
  console.log(r.people + " people (" + r.adults + " adults, " + r.elders + " elders, " + r.kids + " children) in " + r.families + " families and " + Object.keys(at).length + " buildings; " + r.near + " work near the arrival point (" + r.by.join(", ") + " at 9, 13, 18 h); net of " + r.nodes + " points, " + r.edges + " edges, " + r.cross + " crossings, " + kb.toFixed(0) + " KB; " + ["school", "play", "sea", "market", "work"].map(of).join(", ")); console.log("LOCALSDATA PASS");
})().catch((e) => { console.error("LOCALSDATA FAIL: " + e.message); process.exit(1); });
