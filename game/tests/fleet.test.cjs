/* The vehicles of LVS.Fleet (js/04e … 04h): every model builds; its wheels are
   round, stand on the road and roll exactly as far as it travels; a grown-up
   fits in the driver's seat; no two number plates are alike; and the driving
   model pulls away, stops, corners and leans like the real thing.
   Runs without a browser (the canvas is a stand-in). node tests/fleet.test.cjs */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
(async () => {
  const THREE = Object.assign({}, await import("three")), J = path.join(__dirname, "../js");
  const ctx2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === "measureText" ? () => ({ width: 10 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const g = { THREE, console, Math, JSON, performance, setTimeout, localStorage: { getItem: () => null, setItem() {} }, document: { hidden: false, createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) } };
  g.window = g; g.LVS = { Physics: { groundY: () => 0 }, State: { $: () => null } };
  vm.createContext(g);
  ["04e-indiafleet", "04f-indiacars", "04fb-indiacarkinds", "04fc-indiaclassics", "04fd-indiabuses", "04g-indiabikes", "04h-fleetdrive"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(J, f + ".js"), "utf8"), g, { filename: f }));
  const FL = g.LVS.Fleet, FD = g.LVS.FleetDrive, bad = [], plates = new Set(), ids = Object.keys(FL.models());
  const ok = (c, m) => { if (!c) bad.push(m); }, V = new THREE.Vector3();
  const sum = [];
  for (const id of ids) {
    const D = FL.model(id), m = FL.make(id, {}), F = m.userData.fleet; FL.level(m, 1); m.updateMatrixWorld(true);
    ok(!plates.has(F.plate), id + ": plate twice " + F.plate); plates.add(F.plate);
    let bbox = new THREE.Box3().setFromObject(m); ok(isFinite(bbox.min.x + bbox.max.y), id + ": NaN in its shape");
    F.wheels.forEach((w, i) => {
      // round: in every direction round the axle the tyre reaches the same radius
      const a = w.hi.geometry.attributes.position, S = 24, r = new Array(S).fill(0); let R = 0;
      for (let k = 0; k < a.count; k++) { const q = Math.hypot(a.getY(k), a.getZ(k)); R = Math.max(R, q); const s = Math.floor((Math.atan2(a.getZ(k), a.getY(k)) / (2 * Math.PI) + 1) * S) % S; r[s] = Math.max(r[s], q); }
      ok(Math.abs(R - w.R) < 0.012, id + " wheel " + i + ": radius " + R.toFixed(3) + " but rolls as " + w.R); ok(Math.min(...r) > R * 0.985, id + " wheel " + i + ": not round");
      w.spin.getWorldPosition(V); ok(Math.abs(V.y - w.R) < 0.02, id + " wheel " + i + ": its axle is " + V.y.toFixed(3) + " m up, radius " + w.R);
    });
    // room for people 1.55–1.8 m tall
    if (!D.bike) { const head = D.H - 0.06 - D.driver.y; ok(head > 0.86, id + ": only " + head.toFixed(2) + " m from the cushion to the roof"); ok(D.driver.x < 0, id + ": the wheel is on the wrong side for India"); }
    else ok(D.seat > 0.68 && D.seat < 0.9, id + ": seat height " + D.seat);
    // from rest, flat out, then brake, on a flat road
    const st = { elapsed: 0, wanted: 0, camera: { position: new THREE.Vector3() } }, c = { mesh: m, speed: 0, yaw: 0, isPlayer: true }, dt = 1 / 60, m0 = F.wheels[0];
    let turned = 0, last = m0.spin.rotation.x, dist = 0, t50 = 0;
    const go = (gas, brk, turn, n) => { for (let i = 0; i < n; i++) { FD.drive(c, dt, gas, brk, turn, 1); const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); m.position.x += (sy * c.speed + cy * c.slide) * dt; m.position.z += (cy * c.speed - sy * c.slide) * dt; m.rotation.y = c.yaw; dist += c.speed * dt; st.elapsed += dt; st.camera.position.copy(m.position); FD.feel(c, dt, st, st.elapsed, 0); let q = m0.spin.rotation.x - last; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(c.speed) * dt / m0.R < 3) turned += q; last = m0.spin.rotation.x; if (!t50 && c.speed > 13.9) t50 = st.elapsed; } };
    go(1, 0, 0, 600); const v10 = c.speed; ok(Math.abs(turned * m0.R - dist) < 0.02 * dist + 0.01, id + ": wheels turned " + (turned * m0.R).toFixed(1) + " m over " + dist.toFixed(1) + " m of road");
    ok(v10 > 7, id + ": only " + v10.toFixed(1) + " m/s after 10 s"); const d0 = dist, nb = { n: 0 }; while (c.speed > 0.3 && nb.n++ < 900) go(0, 1, 0, 1); const stop = dist - d0, dec = v10 * v10 / 2 / stop; ok(dec > 4.5 && dec < 10.5, id + ": brakes at " + dec.toFixed(1) + " m/s²");
    c.speed = 0; c.slide = 0; const y0 = c.yaw; go(1, 0, 0, 200); const u = c.speed; go(0, 0, 1, 90); ok(c.yaw > y0 + 0.15, id + ": left lock doesn't turn it left"); ok(isFinite(c.speed + c.slide + c.yaw), id + ": NaN driving"); ok(Math.abs(c.slide) < Math.max(2.5, u * 0.5), id + ": spins out, " + c.slide.toFixed(1));
    if (D.bike) ok(c.lean < -0.08, id + ": doesn't lean into a left bend: " + (c.lean || 0).toFixed(2)); else ok(F.body.rotation.z > 0, id + ": rolls the wrong way");
    const fr = F.wheels.filter((w) => w.front)[0]; if (!D.bike) ok(fr.hold.rotation.y > 0.02, id + ": front wheels don't steer");
    sum.push(id + " 0-50 " + (t50 ? t50.toFixed(1) + "s" : "-") + " 10s " + Math.round(v10 * 3.6));
  }
  const nums = new Set(); for (let i = 0; i < 3000; i++) nums.add(FL.regNo("t" + i)); ok(nums.size === 3000, "regNo gave the same number twice");
  console.log(ids.length + " models · " + sum.join(" · "));
  if (bad.length) { console.log("FLEET FAIL\n  " + bad.join("\n  ")); process.exit(1); } console.log("FLEET PASS");
})();
