/* 💥 Vehicles are solid (js/04i-crash.js, js/04-vehicles.js): no two ever stay inside one another,
   momentum goes the right way, and no part of a body (its wheels at the corners included) ends up
   in a wall, at any angle and speed. Runs without a browser. node tests/crash.test.cjs */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
(async () => {
  const THREE = Object.assign({}, await import("three")), J = path.join(__dirname, "../js"), bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  const g = { THREE, console, Math, JSON, performance, setTimeout, localStorage: { getItem: () => null, setItem() {} }, document: { hidden: false, createElement: () => ({ getContext: () => null }) } };
  g.window = g; g.LVS = { State: { $: () => null, state: {} } }; vm.createContext(g);
  ["03-physics", "04-vehicles", "04i-crash"].forEach((f) => vm.runInContext(fs.readFileSync(path.join(J, f + ".js"), "utf8"), g, { filename: f }));
  const L = g.LVS, PH = L.Physics; L.FleetDrive = { phys: (c) => ({ m: c.mass }) };
  const car = (x, z, yaw, W, len, m, o) => { const mesh = new THREE.Group(); mesh.userData.fleet = { D: { W, L: len } }; mesh.position.set(x, 0, z); mesh.rotation.y = yaw; new THREE.Scene().add(mesh); return Object.assign({ mesh, yaw, speed: 0, mass: m, desc: "t" }, o); };
  const mk = (cars, me) => ({ cars, police: [], player: { inVehicle: me, x: 0, z: 0 }, appMode: "game" });
  const move = (c, dt) => { c.mesh.position.x += Math.sin(c.yaw) * c.speed * dt; c.mesh.position.z += Math.cos(c.yaw) * c.speed * dt; };
  const deep = (a, b) => { const o = L.Crash.overlap(L.Crash.box(a), L.Crash.box(b)); return o ? o.pen : 0; };
  const inWall = (c) => { const b = L.Crash.box(c); let w = 0; for (let i = -10; i <= 10; i++) for (let k = -20; k <= 20; k++) { const lx = b.hx * i / 10, lz = b.hz * k / 20, x = b.x + lx * b.k + lz * b.s, z = b.z - lx * b.s + lz * b.k, r = PH.resolveCircle(x, z, 1e-4); if (r.hit) w = Math.max(w, Math.hypot(r.x - x, r.z - z)); } return w; };
  // you drive into a parked car, head-on and at an angle, slow and fast
  for (const v of [3, 12, 30]) for (const yaw of [0, 0.4, 1.2]) {
    const a = car(-Math.sin(yaw) * 9, -Math.cos(yaw) * 9, yaw, 0.9, 4.6, 1300, { isPlayer: true, speed: v }), b = car(0.3, 0, 0, 0.9, 4.3, 1300, { parked: true }), st = mk([a, b], a); let worst = 0;
    for (let i = 0; i < 90; i++) { move(a, 1 / 30); L.Crash.update(1 / 30, st); worst = Math.max(worst, deep(a, b)); }
    ok(worst < 0.03, `car at ${v} m/s, ${yaw} rad: ${worst.toFixed(2)} m inside the parked one`); ok(a.speed < v * 0.95, "it lost no speed"); ok(Math.hypot(b.mesh.position.x - 0.3, b.mesh.position.z) > 0.02, "the parked one didn't budge"); ok(Math.hypot(b.mesh.position.x, b.mesh.position.z) < 25, "it flew off");
  }
  // weight: the bus hardly notices the scooter, the scooter is stopped dead by the bus
  { const bus = car(0, -9, 0, 1.25, 11, 11000, { isPlayer: true, speed: 10 }), sc = car(0.2, 0, 1.5, 0.38, 1.8, 180, { parked: true }), st = mk([bus, sc], bus); for (let i = 0; i < 20; i++) { move(bus, 1 / 30); L.Crash.update(1 / 30, st); ok(deep(bus, sc) < 0.03, "bus over the scooter"); } ok(bus.speed > 9, "a scooter stopped a bus: " + bus.speed.toFixed(1)); }
  { const sc = car(0, -4, 0, 0.38, 1.8, 180, { isPlayer: true, speed: 14 }), bus = car(0, 6, Math.PI / 2, 1.25, 11, 11000, { parked: true }), st = mk([bus, sc], sc); for (let i = 0; i < 40; i++) { move(sc, 1 / 30); L.Crash.update(1 / 30, st); } ok(sc.speed < 1, "a bus didn't stop the scooter"); ok(Math.hypot(bus.mesh.position.x, bus.mesh.position.z - 6) < 0.6, "a scooter shoved a bus"); }
  // a parked car against a wall: neither goes into it
  PH.addBox(0, 12, 400, 0.4);
  { const b = car(0, 9.5, 0, 0.9, 4.5, 1300, { parked: true }), a = car(0.4, 0, 0, 0.9, 4.5, 1300, { isPlayer: true, speed: 18 }), st = mk([a, b], a); for (let i = 0; i < 60; i++) { move(a, 1 / 30); L.Crash.update(1 / 30, st); } ok(inWall(b) < 0.05, "shoved into the wall " + inWall(b).toFixed(2)); ok(deep(a, b) < 0.06, "crushed together " + deep(a, b).toFixed(2)); }
  // walls: every angle, up to 34 m/s, no corner of the body in one
  { let worst = 0, past = 0; for (const [W, len] of [[0.9, 4.6], [0.38, 1.9], [1.25, 11]]) for (const v of [2, 10, 34]) for (let k = -7; k <= 7; k++) { const y = k * 0.2, c = car(-Math.sin(y) * 3, 2, y, W, len, 1300, { isPlayer: true, speed: v }); for (let i = 0; i < 40; i++) { L.Vehicles._move(c, 1 / 20); const q = inWall(c); if (q > worst) { worst = q; g.at = [W, v, y, i]; } if (c.mesh.position.z > 12) past++; } } ok(worst < 0.05, "a body " + worst.toFixed(2) + " m in the wall " + g.at); ok(!past, "through the wall"); }
  // the gap to the one in front is from bumper to bumper
  { const a = car(0, -40, 0, 0.9, 4.6, 1300), b = car(0, -30, 0, 1.25, 11, 9000), q = L.Crash.ahead(a, 6, [a, b]); ok(q && Math.abs(q.gap - (10 - 2.3 - 5.5)) < 0.01, "gap " + JSON.stringify(q && q.gap)); ok(!L.Crash.ahead(a, 6, [a, car(4.4, -34, Math.PI, 0.9, 4.6, 1300)]), "stops for the other lane"); }
  if (bad.length) { console.log("CRASH FAIL\n" + [...new Set(bad)].slice(0, 20).join("\n")); process.exit(1); } console.log("CRASH PASS");
})();
