/* LVS.GpuMem (js/01e-gpumem.js), the way three.js's WebGL renderer calls it:
   🔑 a shape-key picture (a float DataArrayTexture marked "needs update", then the geometry's dispose
   listened for) is shared by geometries with the same key arrays and as many points, not by others;
   its memory copy goes once it is on the card; the last one disposed takes it; a new one is made after.
   🧹 the renderer's own dispose listener (the one added to many geometries) is called with a stand-in
   (the id, nothing to delete) for a geometry that is collected without dispose, never for one disposed.
   🛡 a geometry disposed leaves the points another geometry still drawn shares.
   Run with: node --expose-gc tests/gpumem.test.cjs (from the game/ folder; without the flag it
   re-runs itself with it) */
"use strict";
if (typeof global.gc !== "function") {
  const r = require("child_process").spawnSync(process.execPath, ["--expose-gc", __filename], { stdio: "inherit" });
  process.exit(r.status === null ? 1 : r.status);
}
process.noDeprecation = true;
const fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
global.THREE = require("three");
global.addEventListener = function () {};
eval(fs.readFileSync(path.join(__dirname, "..", "js", "01e-gpumem.js"), "utf8"));
const T = THREE, GM = LVS.GpuMem;
let fails = 0, checks = 0;
function ok(c, label) { checks++; if (!c) fails++; console.log((c ? "PASS " : "FAIL ") + label); }

// a geometry of n points with k shape keys (its own key arrays, or those given)
function geo(n, keys) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.morphAttributes.position = keys || [0, 1, 2].map(() => new T.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
// what WebGLMorphtargets does the first time it draws a geometry with keys
function picture(g) {
  const n = g.attributes.position.count, k = g.morphAttributes.position.length;
  const t = new T.DataArrayTexture(new Float32Array(n * 4 * k), n, 1, k);
  t.type = T.FloatType; t.needsUpdate = true;
  g.addEventListener("dispose", function () { t.dispose(); });
  return t;
}
function upload(t) { if (t.onUpdate) t.onUpdate(t); }

const a = geo(100), ta = picture(a); upload(ta);
ok(ta.image.data === null, "the first picture's memory copy goes once it is on the card");
const b = new T.BufferGeometry(); b.setAttribute("position", a.attributes.position); b.morphAttributes.position = a.morphAttributes.position.slice();
const tb = picture(b);
ok(tb.source === ta.source, "the same keys (a far copy, a face of their own): one picture");
const c = geo(100), tc = picture(c);
ok(tc.source !== ta.source, "other keys: a picture of their own");
const d = geo(120, a.morphAttributes.position), td = picture(d);
ok(td.source !== ta.source, "the same keys over more points: a picture of their own");
const e = new T.BufferGeometry(); e.setAttribute("position", a.attributes.position); e.morphAttributes.position = a.morphAttributes.position.slice(0, 2);
ok(picture(e).source !== ta.source, "fewer keys: a picture of their own");
const s0 = GM.stats().keys.shared;
a.dispose();
const f = new T.BufferGeometry(); f.setAttribute("position", a.attributes.position); f.morphAttributes.position = a.morphAttributes.position.slice();
ok(picture(f).source === ta.source && GM.stats().keys.shared === s0 + 1, "one of them disposed: the others still share it");
b.dispose(); f.dispose();
const g2 = new T.BufferGeometry(); g2.setAttribute("position", a.attributes.position); g2.morphAttributes.position = a.morphAttributes.position.slice();
const tg = picture(g2);
ok(tg.source !== ta.source && tg.image.data !== null, "all of them disposed: a new picture is made");
// a texture of the game's own (bytes, not floats): left alone
const own = new T.DataArrayTexture(new Uint8Array(64), 4, 4, 1); own.needsUpdate = true;
const h = geo(4); h.addEventListener("dispose", function () {});
ok(!own.onUpdate && own.source !== tg.source, "a picture of the game's own: left alone");

// 🧹 the renderer's dispose listener, the same function for every geometry it draws
const calls = [], seen = [];
function onGeometryDispose(ev) { calls.push(ev.target); seen.push(Object.keys(ev.target.attributes).join(",")); ev.target.removeEventListener("dispose", onGeometryDispose); }
const kept = [];
for (let i = 0; i < 40; i++) { const q = geo(3, []); q.morphAttributes = {}; q.addEventListener("dispose", onGeometryDispose); kept.push(q); }
let gone = geo(3, []); gone.morphAttributes = {}; gone.addEventListener("dispose", onGeometryDispose);
const goneId = gone.id;
const disposed = geo(3, []); disposed.morphAttributes = {}; disposed.addEventListener("dispose", onGeometryDispose);
disposed.dispatchEvent({ type: "dispose" });
const nCalls = calls.length;
gone = null;
(async function () {
  for (let i = 0; i < 20 && GM.stats().released === 0; i++) { global.gc(); await new Promise((r) => setTimeout(r, 30)); }
  const st = calls.slice(nCalls);
  ok(st.length === 1 && st[0].id === goneId && st[0].index === null && Object.keys(st[0].attributes).length === 0, "a geometry collected without dispose: how it was drawn is let go (a stand-in, nothing deleted)");
  kept.push(disposed); global.gc(); await new Promise((r) => setTimeout(r, 30));
  ok(calls.filter((x) => x.id === disposed.id).length === 1, "one disposed: not again");
  // 🛡 two drawn geometries share points; the first disposed leaves them; the last one takes them
  const pos = new T.BufferAttribute(new Float32Array(9), 3), mk = (own) => { const q = new T.BufferGeometry(); q.setAttribute("position", pos); q.setAttribute("uv", new T.BufferAttribute(new Float32Array(6), 2)); if (own) q.setAttribute("skinWeight", new T.BufferAttribute(new Float32Array(12), 4)); q.addEventListener("dispose", onGeometryDispose); return q; };
  const g1 = mk(true), g2 = mk(false), n0 = seen.length;
  g1.dispose();
  ok(seen[n0] === "uv,skinWeight" && g1.attributes.position === pos, "points another still draws with: not deleted (its own are), and still on the geometry");
  g2.dispose();
  ok(seen[n0 + 1] === "position,uv", "the last one disposed: its points go too");
  const g3 = mk(false); kept.push(g3); g3.dispose();
  ok(seen[n0 + 2] === "position,uv", "points shared only with a disposed one: they go");
  console.log(fails ? fails + " of " + checks + " FAILED" : "gpumem: all " + checks + " passed");
  process.exit(fails ? 1 : 0);
})();
