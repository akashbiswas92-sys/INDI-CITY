/* =========================================================================
   LVS.SeaTraffic — 🚕 the seafront road kept busy
   ---------------------------------------------------------------------------
   The owned cars, buses and jeeps of js/04d-traffic.js go all over the city
   and the islands, so the seafront itself was often empty. A dozen more
   vehicles go up one side of the road and down the other, in loose bunches
   (so there is time to cross between them), round at the two ends.
   - They keep to the side the city's traffic keeps to, follow one another,
     and stop for you, for people and for anything standing in the way.
   - Each is in st.cars too (an empty object where it is), so whoever looks
     out for cars there sees these: drivers, people crossing, the map, what
     you bump into. They can't be taken.
   - Drawn by LVS.StreetCars (js/03ze-streetcars.js: see-through glass, a
     driver, turning wheels), the taxis at the kerb as well; without that
     module, by one instanced mesh of taxis and one of private cars.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.SeaTraffic = (function () {
  var st = null, G = null, O = null, V = [], F = null, im = null, Z = 199, LANE = [2.5, 5.7], t = 0, m4 = null, seen = 0;
  var KIND = ["taxi", "hatch", "taxi", "sedan", "suv", "taxi", "bus", "hatch", "taxi", "sedan", "taxi", "suv", "taxi", "hatch", "sedan", "taxi"], LEN = { bus: 10.5 };
  var PAINT = [[0.62, 0.62, 0.60], [0.34, 0.35, 0.36], [0.09, 0.095, 0.105], [0.22, 0.014, 0.014], [0.03, 0.055, 0.13], [0.36, 0.32, 0.25]];
  function loop(r) { return 4 * Z + 2 * Math.PI * r; }
  // s metres round the lane of radius r: up the side x < 0 (towards +z), round, down the other
  function at(v) {
    var r = v.r, a = Math.PI * r, s = v.s;
    if (s < 2 * Z) { v.x = -r; v.z = -Z + s; v.yaw = 0; return; } s -= 2 * Z;
    if (s < a) { var th = s / r; v.x = -r * Math.cos(th); v.z = Z + r * Math.sin(th); v.yaw = th; return; } s -= a;
    if (s < 2 * Z) { v.x = r; v.z = Z - s; v.yaw = Math.PI; return; } s -= 2 * Z;
    var q = s / r; v.x = r * Math.cos(q); v.z = -Z - r * Math.sin(q); v.yaw = Math.PI + q;
  }
  function init(state, group, o) {
    if (st) return; st = state; G = group; O = o; m4 = new THREE.Matrix4();
    for (var i = 0; i < 20; i++) {
      var b = i % 3, k = Math.floor(i / 3), r = LANE[KIND[i % 16] === "bus" ? 1 : (i + k) % 2], v = { i: i, r: r, s: (b * 285 + k * 15 + (i * 7) % 5) % loop(r), v: 8, cruise: 8.5 + (b * 0.4) + (i % 4) * 0.25, spin: 0, kind: KIND[i % 16], tint: PAINT[(i * 5) % 6], len: LEN[KIND[i % 16]] || 4 };
      at(v); var m = new THREE.Object3D(); m.position.set(v.x, 0, v.z); m.userData.noEdit = true; m.visible = true;
      v.c = { mesh: m, lane: v.x, passing: true, isPlayer: false, isPolice: false, enterable: false, radius: v.len / 2, speed: 0, yaw: v.yaw, desc: v.kind === "taxi" ? "black-and-yellow taxi" : v.kind === "bus" ? "city bus" : "car" }; V.push(v);
      v.c._fp = { hx: v.kind === "bus" ? 1.2 : 0.8, hz: v.len / 2, cx: 0, cz: 0, sc: 1, n: 1, t: 1e15 };            // its size on the ground (LVS.Vehicles.footprint)
    }
    join();
    var SC = LVS.StreetCars; if (SC && SC.load && SC.fleet) SC.load().then(function () { F = SC.fleet(G); O.rankMeshes.forEach(function (m) { m.visible = false; }); if (im) im.forEach(function (m) { m.visible = false; }); }).catch(function (e) { if (window.console) console.warn("Sea traffic:", e && e.message); plain(); });
    else plain();
  }
  // (st.cars is made after the world is, js/04-vehicles.js; the owned cars must have been counted first, js/04d-traffic.js)
  function join() { if (!st.cars || !LVS.Traffic || !LVS.Islands || !LVS.Islands.ready() || st.appMode !== "game") return false; V.forEach(function (v) { if (st.cars.indexOf(v.c) < 0) st.cars.push(v.c); }); return true; }
  function plain() {
    V.forEach(function (v) { if (v.kind === "bus") { v.kind = "hatch"; v.len = 4; v.c.radius = 2; v.c.desc = "car"; v.c._fp.hx = 0.8; v.c._fp.hz = 2; } });        // (no bus of our own)
    im = [[O.taxi, O.mat], [O.car, O.carMat]].map(function (e) { var m = new THREE.InstancedMesh(e[0], e[1], V.length); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.userData.noEdit = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.raycast = function () {}; G.add(m); return m; });
    var c = new THREE.Color(); V.forEach(function (v, i) { im[1].setColorAt(i, c.setRGB(1, 1, 1)); });
  }
  function clear(v, look) {
    var fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), nose = v.len / 2, half = v.kind === "bus" ? 1.35 : 1.05, d = look, p = st.player;
    function test(x, z, r) { var dx = x - v.x, dz = z - v.z, f = dx * fx + dz * fz - nose; if (f < -nose + 0.4 || f > d) return; if (Math.abs(dx * fz - dz * fx) < half + r) d = Math.max(0, f - r); }
    if (!st.instructor && !st.away && !p.lv) test(p.x, p.z, p.inVehicle ? 2 : 0.5);
    var L = st.cars || [], i; for (i = 0; i < L.length; i++) { var o = L[i]; if (o !== v.c && !o.onFerry && o.mesh) test(o.mesh.position.x, o.mesh.position.z, o.passing ? o.radius : 1.9); }
    (st.police || []).forEach(function (o) { test(o.mesh.position.x, o.mesh.position.z, 1.9); });
    L = st.peds || []; for (i = 0; i < L.length; i++) if (!L[i].off && !L[i].studioAway) test(L[i].x, L[i].z, 0.4);
    L = st.residents || []; for (i = 0; i < L.length; i++) if (!L[i].ride && !L[i].inside && !L[i].studioAway && !L[i].lv) test(L[i].x, L[i].z, 0.4);
    return d;
  }
  function update(dt) {
    if (!st || !V.length) return; var here = !(LVS.Bharat && LVS.Bharat.current && LVS.Bharat.current()) && Math.abs(st.player.x) < 330 && Math.abs(st.player.z) < 520; dt = Math.min(0.1, dt); t += dt;
    if (!here) { if (seen) { seen = 0; if (F) { F.begin(st.camera, 1); F.end(); } if (im) im.forEach(function (m) { m.visible = false; }); } return; }
    if (t > 1) { t = 0; join(); }
    if (!seen) { seen = 1; if (im && !F) im.forEach(function (m) { m.visible = true; }); }
    var ce = st.camera.matrixWorld.elements, cam = { x: ce[12], z: ce[14], fx: -ce[8], fz: -ce[10] };                      // (what is behind the camera is left out)
    var n0 = 0, n1 = 0, C = null, night = LVS.Climate && LVS.Climate.night ? LVS.Climate.night() > 0.4 : false;
    V.forEach(function (v) {
      var turn = Math.abs(v.z) > Z - 6, want = turn ? 3.4 : v.cruise; v.look = (v.look || 0) - dt; if (v.look <= 0) { v.look = 0.12; v.free = clear(v, 6 + v.v * 1.6); }
      var room = v.free - 2.2; if (room < v.v * 1.4) want = Math.min(want, Math.max(0, room / 1.4)); if (room <= 0.2) want = 0;
      var c = v.c, q = c.off || (c.off = { x: 0, z: 0, r: 0 });
      // a knock (js/04i-crash.js): its speed goes, it stands where it was pushed to; then the driver eases back into the lane
      if (c.pv !== undefined && Math.abs(c.pv - v.v) > 0.05) { if (v.v - c.pv > 2) v.halt = 5; v.v = Math.max(0, c.pv); }
      if (c.ax !== undefined) { q.x += c.mesh.position.x - c.ax; q.z += c.mesh.position.z - c.az; q.r += c.mesh.rotation.y - c.ar; if (Math.abs(q.x) + Math.abs(q.z) > 9) q.x = q.z = q.r = 0; }
      if (!turn && want === v.cruise && LVS.Emergency && LVS.Emergency.behind(v.x, v.z, v.yaw)) want = 14.5;            // 🚑 a siren behind: they get a move on
      if (v.halt > 0) { v.halt -= dt; want = 0; } else if (q.x || q.z || q.r) { var ez = Math.exp(-dt * 0.22 * Math.min(4, v.v)); q.x *= ez; q.z *= ez; q.r *= ez * ez; if (Math.abs(q.x) + Math.abs(q.z) + Math.abs(q.r) < 0.02) q.x = q.z = q.r = 0; want = Math.min(want, 4); }
      v.brake = want < v.v - 0.5; v.v += Math.max(-7 * dt, Math.min(2.2 * dt, want - v.v)); if (v.v < 0.05 && !want) v.v = 0; v.free -= v.v * dt; v.s = (v.s + v.v * dt) % loop(v.r); v.spin += v.v * dt / 0.3; at(v);
      v.x += q.x; v.z += q.z; v.yaw += q.r; var m = c.mesh; m.position.set(v.x, 0, v.z); m.rotation.y = v.yaw; c.ax = v.x; c.az = v.z; c.ar = v.yaw; c.pv = v.v; v.c.yaw = v.yaw; v.c.speed = v.x < 0 ? v.v : -v.v; v.c.lane = v.x;
      if (!F && im && (v.x - cam.x) * cam.fx + (v.z - cam.z) * cam.fz > -8) { var q = v.kind === "taxi" || v.kind === "bus" ? 0 : 1, k = q ? n1++ : n0++; m4.makeRotationY(v.yaw); m4.setPosition(v.x, 0, v.z); im[q].setMatrixAt(k, m4); if (q) { C = C || new THREE.Color(); im[1].setColorAt(k, C.setRGB(Math.sqrt(v.tint[0]) * 0.95, Math.sqrt(v.tint[1]) * 0.95, Math.sqrt(v.tint[2]) * 0.95)); } }
    });
    if (F) {
      var dq = LVS.Quality ? LVS.Quality.draw() : 1; F.begin(st.camera, dq);
      O.rank.forEach(function (o, i) { F.add("taxi", o.x, 0, o.z, o.ry, { plate: 12 + i % 12, grime: i % 9, driver: i % 3 === 0, noShade: true }); });
      V.forEach(function (v) { F.add(v.kind, v.x, 0, v.z, v.yaw, { tint: v.kind === "taxi" || v.kind === "bus" ? null : v.tint, spin: v.spin, steer: Math.abs(v.z) > Z ? 0.4 : 0, driver: true, lights: night, brake: v.brake, plate: v.kind === "taxi" ? 12 + v.i % 12 : v.i % 12, grime: v.i % 9, dent: LVS.Dents ? LVS.Dents.one(v.c) : null }); });
      F.end();
    } else if (im) { im[0].count = n0; im[1].count = n1; im.forEach(function (m) { m.instanceMatrix.needsUpdate = true; }); if (im[1].instanceColor) im[1].instanceColor.needsUpdate = true; }
  }
  return { init: init, update: update, list: function () { return V; }, fleet: function () { return F; } };
})();
