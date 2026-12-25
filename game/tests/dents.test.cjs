/* 🔨 Dents, 🩸 blood, 🚑 the ambulance's ways (js/04j-dents.js, 06zb-blood.js, 06zc-emergency.js), without a browser:
   metal goes in where it was hit and nowhere else, comes back out on repair, nobody else's car changes;
   no child ever bleeds or is taken by the ambulance; every road of the city has a way there and home. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
(async function () {
  const THREE = await import("three"), js = (f) => fs.readFileSync(path.join(__dirname, "../js", f), "utf8");
  const store = {}, box = { console, Math, performance, Float32Array, Int8Array, Int32Array, document: { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ addColorStop() {} }), set: (t, k, v) => { t[k] = v; return true; } }), width: 0, height: 0 }) }, localStorage: { getItem: (k) => store[k] === undefined ? null : store[k], setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } };
  box.THREE = Object.assign({}, THREE); box.window = box; box.LVS = {}; vm.createContext(box); const run = (f) => vm.runInContext(js(f), box, { filename: f }), L = box.LVS;
  L.Physics = { groundY: () => 0, resolveCircle: (x, z) => ({ x, z, hit: false }) };
  const scene = new THREE.Scene(), st = { scene, player: { x: 0, z: 0 }, cars: [], police: [], camera: new THREE.PerspectiveCamera() }; L.State = { state: st };
  ["00c-children.js", "04j-dents.js", "06zb-blood.js", "06zc-emergency.js"].forEach(run);

  // ---- a box of a car: 1.6 m wide, 4 m long; another one like it sharing its shape
  const geo = new THREE.BoxGeometry(1.6, 1, 4, 24, 14, 48), car = () => { const g = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.position.y = 0.8; g.add(m); return { mesh: g, desc: "car", speed: 0, body: m }; };
  L.Vehicles = { footprint: () => ({ hx: 0.8, hz: 2, cx: 0, cz: 0 }) }; const a = car(), b = car(); a.mesh.position.set(10, 0, 5); a.mesh.rotation.y = 0.7; a.mesh.updateMatrixWorld(true);
  const nose = new THREE.Vector3(0.2, 0.8, 2).applyMatrix4(a.mesh.matrixWorld), into = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.7), before = geo.attributes.position.array.slice();
  assert(!L.Dents.hit(a, nose.x, 0.8, nose.z, into.x, into.z, 1.5), "a touch at walking pace leaves nothing"); assert(L.Dents.hit(a, nose.x, 0.8, nose.z, into.x, into.z, 14)); const P = a.body.geometry.attributes.position; let deep = 0, far = 0, wrong = 0;
  for (let i = 0; i < P.count; i++) { const dz = P.getZ(i) - before[i * 3 + 2], d = Math.hypot(P.getX(i) - before[i * 3], P.getY(i) - before[i * 3 + 1], dz); if (before[i * 3 + 2] < 0.5) far = Math.max(far, d); deep = Math.min(deep, dz); wrong = Math.max(wrong, dz); }
  assert(deep < -0.12 && deep > -0.4, "50 km/h into a wall pushes the nose in by a hand's breadth or two: " + deep); assert(far < 0.002, "the back stays as it was: " + far); assert(wrong < 0.03, "nothing bulges out"); assert(b.body.geometry === geo && geo.attributes.position.array.every((v, i) => v === before[i]), "the other car like it is untouched");
  const Nn = a.body.geometry.attributes.normal; for (let i = 0; i < Nn.count; i++) assert(Math.abs(Math.hypot(Nn.getX(i), Nn.getY(i), Nn.getZ(i)) - 1) < 1e-3);
  const w1 = L.Dents.worth(a); L.Dents.hit(a, nose.x, 0.8, nose.z, into.x, into.z, 18); assert(L.Dents.worth(a) > w1, "worse costs more"); for (let i = 0; i < 30; i++) L.Dents.hit(a, nose.x, 0.8, nose.z, into.x, into.z, 25); assert(a.dents[0].d <= 0.32 && a.dents.length <= 12, "never so deep that it reaches the driver"); assert(a.damage <= 1 && L.Dents.power(a) < 0.7); L.Dents.mend(a, 0); assert(a.body.geometry === geo && !a.dents && L.Dents.worth(a) === 0 && L.Dents.power(a) === 1, "repaired: as new");

  // ---- blood: grown-ups, never a child, nobody when it is off
  const man = { first: "Ravi", name: "Ravi K", role: "adult", kind: "man", x: 1, z: 1, yaw: 0, ctl: {} }, kid = { first: "Anu", name: "Anu K", role: "kid", kind: "girl", x: 2, z: 2, yaw: 0, ctl: {} };
  assert(L.Blood.hurt(man, 1, 1, 0, 1, 0.8) && L.Blood._spots() === 1); assert(!L.Blood.hurt(kid, 2, 2, 0, 1, 1) && !L.Blood.pool(kid, 1) && L.Blood._spots() === 1, "a child never bleeds"); L.Blood.pool(man, 1); for (let i = 0; i < 40; i++) L.Blood.update(0.05); assert(L.Blood._spots() === 2); L.Blood.set(false); assert(!L.Blood.hurt(man, 1, 1, 0, 1, 1) && L.Blood._spots() === 0, "off is off"); L.Blood.set(true);

  // ---- the ambulance: for grown-ups; a way there and home from every road
  assert(!L.Emergency.hurt(kid) && L.Emergency.cases().length === 0, "a child is never hurt, so never in the ambulance"); let n = 0, stops = [];
  for (let z = -180; z <= 180; z += 12) for (const x of [-147, -120, -95, -70, -39, -11, -4, 4, 14]) stops.push([x, z]);
  for (const [x, z] of stops) {
    const s = L.Emergency.stopFor(x, z); if (!s) continue; const w = L.Emergency.there(s); assert(w && w.L.length > 5, "no way to " + x + "," + z); const e = w.L[w.L.length - 1]; assert(Math.hypot(e.x - s.x, e.z - s.z) < 6.5, "ends at the stop " + x + "," + z + " " + JSON.stringify([e, s])); if (s.sea) assert(e.x * s.side > 0, "on their side of the road");
    w.from = s.z; const h = L.Emergency.back(w), f = h[h.length - 1]; assert(f.x === L.Emergency.BAY.x && f.z === L.Emergency.BAY.z && f.v === 0);
    // no turning on the spot, no jump across a block
    [w.L, h].forEach((Q) => { for (let i = 2; i < Q.length; i++) { const p = Q[i - 2], q = Q[i - 1], r = Q[i], l1 = Math.hypot(q.x - p.x, q.z - p.z), l2 = Math.hypot(r.x - q.x, r.z - q.z); if (l1 < 1.5 || l2 < 1.5) continue; const c = ((q.x - p.x) * (r.x - q.x) + (q.z - p.z) * (r.z - q.z)) / l1 / l2; assert(c > -0.5, "turns back on itself for " + [x, z] + " at " + JSON.stringify([p, q, r])); } }); n++;
  }
  assert(n > 200, "" + n); console.log("DENTS PASS", n, "ways driven on paper");
})().catch((e) => { console.error("DENTS FAIL", e); process.exit(1); });
