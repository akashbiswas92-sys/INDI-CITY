/* =========================================================================
   💥 LVS.Crash — vehicles are solid to one another and to the street.
   Every car, bus, auto and two-wheeler near you is a box the exact size of
   its body, at the angle it stands. Boxes never overlap: they push apart by
   weight, trade momentum where they touch (a bus shoves a scooter aside, not
   the other way round), are knocked sideways and spun, and slide to a stop
   on their tyres. Nobody is pushed through a wall. ahead() is how the city's
   drivers keep their distance: from bumper to bumper.
   Off when 🧱 Collisions → Vehicles is set to Passable.
   ========================================================================= */
"use strict";
LVS.Crash = (function () {
  var REACH = 140, SLIDE = 6.5, thudT = 0;
  function solid() { var c = LVS.Collide && LVS.Collide.cfg && LVS.Collide.cfg(); return !(c && c.vehicle && !c.vehicle.solid); }
  function mass(c) {
    var F = c.mesh.userData.fleet; if (F && LVS.FleetDrive) return LVS.FleetDrive.phys(c).m;
    return c.auto ? 480 : c.siren ? 11000 : /bus|truck/i.test(c.desc || "") ? 9500 : 1300;
  }
  // on the real streets a moving car follows its lane (js/03zd-citylife.js): it holds its ground, others give way
  function onRails(c) { return !!(c.city && !c.isPlayer && !c.city.parked && c.city.next !== undefined && c.city.look && c.city.look.driver !== false); }
  function crewed(c) {
    if (c.isPlayer) return true; if (c.parked) return false; if (c.traffic) return !!c.traffic.driver;
    if (c.auto) return !!(LVS.Autos && LVS.Autos.list && LVS.Autos.list().some(function (a) { return a.car === c && a.driver; }));
    return true;
  }
  function yawOf(c) { return c.mesh.rotation.y; }
  function box(c) {
    var f = LVS.Vehicles.footprint(c), y = yawOf(c), s = Math.sin(y), k = Math.cos(y), m = c.mesh.position;
    return { c: c, f: f, s: s, k: k, x: m.x + f.cx * k + f.cz * s, z: m.z - f.cx * s + f.cz * k, hx: f.hx, hz: f.hz };
  }
  /* how deep two boxes overlap and the shortest way out: n points from b to a (null: apart) */
  function overlap(a, b) {
    var dx = a.x - b.x, dz = a.z - b.z, best = null, ax = [[a.k, -a.s], [a.s, a.k], [b.k, -b.s], [b.s, b.k]];
    for (var i = 0; i < 4; i++) {
      var n = ax[i], d = dx * n[0] + dz * n[1];
      var ra = a.hx * Math.abs(a.k * n[0] - a.s * n[1]) + a.hz * Math.abs(a.s * n[0] + a.k * n[1]), rb = b.hx * Math.abs(b.k * n[0] - b.s * n[1]) + b.hz * Math.abs(b.s * n[0] + b.k * n[1]);
      var pen = ra + rb - Math.abs(d); if (pen <= 0) return null;
      if (!best || pen < best.pen - 1e-6) best = { pen: pen, nx: d < 0 ? -n[0] : n[0], nz: d < 0 ? -n[1] : n[1] };
    }
    return best;
  }
  function has(b, x, z) { var dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.k - dz * b.s) <= b.hx + 0.02 && Math.abs(dx * b.s + dz * b.k) <= b.hz + 0.02; }
  function touch(a, b) {            // where they meet: the middle of the corners that are inside the other
    var x = 0, z = 0, n = 0;
    [[a, b], [b, a]].forEach(function (q) { for (var i = 0; i < 4; i++) { var lx = q[0].hx * (i & 1 ? 1 : -1), lz = q[0].hz * (i & 2 ? 1 : -1), px = q[0].x + lx * q[0].k + lz * q[0].s, pz = q[0].z - lx * q[0].s + lz * q[0].k; if (has(q[1], px, pz)) { x += px; z += pz; n++; } } });
    return n ? { x: x / n, z: z / n } : { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  }
  function kick(c) { return c.kick || (c.kick = { x: 0, z: 0, r: 0 }); }
  // the velocity of the vehicle's middle: the way it drives, plus what a knock gave it
  function vel(B) { var c = B.c, u = c.passing ? c.pv || 0 : c.speed || 0, w = c.isPlayer && c.slide || 0, q = c.kick; return { x: B.s * u + B.k * w + (q ? q.x : 0), z: B.k * u - B.s * w + (q ? q.z : 0), r: q ? q.r : 0 }; }
  function give(B, jx, jz, t) {      // an impulse at t: along its nose it changes its speed, the rest knocks and spins it
    var c = B.c, q = kick(c), dx = jx / B.m, dz = jz / B.m, along = dx * B.s + dz * B.k, rx = t.x - B.x, rz = t.z - B.z;
    if (B.crew) { if (c.passing) c.pv = (c.pv || 0) + along; else c.speed = (c.speed || 0) + along; dx -= along * B.s; dz -= along * B.k; }
    q.x += dx; q.z += dz; q.r = Math.max(-2.6, Math.min(2.6, q.r + (rz * jx - rx * jz) / B.I));
  }
  function hit(a, b, o) {
    var t = touch(a, b), va = vel(a), vb = vel(b), n = o, ra = { x: t.x - a.x, z: t.z - a.z }, rb = { x: t.x - b.x, z: t.z - b.z };
    var rvx = va.x + va.r * ra.z - vb.x - vb.r * rb.z, rvz = va.z - va.r * ra.x - vb.z + vb.r * rb.x, vn = rvx * n.nx + rvz * n.nz; if (vn >= -0.02) return 0;
    var ca = ra.z * n.nx - ra.x * n.nz, cb = rb.z * n.nx - rb.x * n.nz, e = vn < -3 ? 0.18 : 0, j = -(1 + e) * vn / (1 / a.m + 1 / b.m + ca * ca / a.I + cb * cb / b.I);
    var tx = rvx - vn * n.nx, tz = rvz - vn * n.nz, tl = Math.hypot(tx, tz), f = tl > 1e-3 ? Math.min(0.25 * j, tl / (1 / a.m + 1 / b.m)) / tl : 0;       // paint on paint: it drags a little
    if (LVS.Dents && vn < -2.2) { var sh = Math.sqrt(2 * b.m / (a.m + b.m)), sk = Math.sqrt(2 * a.m / (a.m + b.m)); LVS.Dents.hit(a.c, t.x, null, t.z, n.nx, n.nz, -vn * sh * 0.8); LVS.Dents.hit(b.c, t.x, null, t.z, -n.nx, -n.nz, -vn * sk * 0.8); }
    give(a, j * n.nx - tx * f, j * n.nz - tz * f, t); give(b, -j * n.nx + tx * f, -j * n.nz + tz * f, t); return -vn;
  }
  function shift(B, dx, dz) {        // moved, unless that is into a wall, off a bridge or into the sea
    if (B.m > 1e7) return;
    var m = B.c.mesh.position, ox = m.x, oz = m.z, I = LVS.Islands; m.x += dx; m.z += dz;
    LVS.Vehicles.clearWalls(B.c);
    if (I && I.stand && !I.stand(m.x, m.z, m.y, 1.2) && I.stand(ox, oz, m.y, 1.2)) { m.x = ox; m.z = oz; }
    B.x += m.x - ox; B.z += m.z - oz;
  }
  function update(dt, st) {
    if (dt <= 0 || st.appMode && st.appMode !== "game" || !solid()) return; dt = Math.min(dt, 0.05); thudT -= dt;
    var p = st.player, me = p.inVehicle, px = me ? me.mesh.position.x : p.x, pz = me ? me.mesh.position.z : p.z, L = [], i, j, it, worst = 0;
    st.cars.concat(st.police || []).forEach(function (c) {
      var m = c.mesh.position; if (c.onFerry || c.sunk || (!c.mesh.parent && !c.passing) || Math.abs(m.x - px) > REACH || Math.abs(m.z - pz) > REACH) return;
      var B = box(c); B.x0 = m.x; B.z0 = m.z; B.m = onRails(c) ? 1e8 : mass(c); B.crew = crewed(c); if (!B.crew) B.m *= 1.5;         // (the handbrake holds it)
      B.I = B.m * (B.hx * B.hx + B.hz * B.hz) / 3; B.far = Math.hypot(m.x - px, m.z - pz);
      var q = c.kick;
      if (q) {                         // sliding on from a knock, till the tyres stop it
        var v = Math.hypot(q.x, q.z), k = v > 1e-3 ? Math.max(0, v - SLIDE * dt) / v : 0; if (v > 0.01) shift(B, q.x * dt, q.z * dt); q.x *= k; q.z *= k;
        if (Math.abs(q.r) > 0.01) { c.yaw = yawOf(c) + q.r * dt; c.mesh.rotation.y = c.yaw; q.r *= Math.exp(-3.2 * dt); LVS.Vehicles.clearWalls(c); }
        if (!k && Math.abs(q.r) < 0.02) c.kick = null;
        var B2 = box(c); B.x = B2.x; B.z = B2.z; B.s = B2.s; B.k = B2.k;
      }
      stuck(B, dt, st); if (!(c.ghostT > 0) && !c.parked && !c.isPlayer) { var ox = m.x, oz = m.z; if (LVS.Vehicles.clearWalls(c)) { B.x += m.x - ox; B.z += m.z - oz; if ((m.x - ox) * B.s + (m.z - oz) * B.k < -0.02) c.speed *= Math.pow(0.05, dt); } }
      L.push(B);
    });
    L.forEach(function (B) { if (B.c.ghostT > 0 && B.c.ghostT < 0.2 && B.far > 40 && L.some(function (o) { return o !== B && overlap(B, o); })) B.c.ghostT = 0.5; });       // (solid again only once it's clear of the others)
    for (it = 0; it < 5; it++) {
      var any = false;
      for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) {
        var a = L[i], b = L[j], dx = a.x - b.x, dz = a.z - b.z, rr = a.hz + b.hz + a.hx + b.hx; if (dx * dx + dz * dz > rr * rr || a.c.ghostT > 0 || b.c.ghostT > 0) continue;
        if (Math.abs(a.c.mesh.position.y - b.c.mesh.position.y) > 2.2) continue;                                   // one on the flyover, one under it
        var o = overlap(a, b); if (!o) continue; any = true;
        if (it === 0) { var bang = hit(a, b, o); if (a.far < 40 || b.far < 40) worst = Math.max(worst, bang); }
        var w = b.m / (a.m + b.m), d = Math.min(o.pen + 0.004, 0.6); if (it > 2) w = a.c === me ? 1 : b.c === me ? 0 : w;       // what's against a wall can't give way: you do
        if (w > 0) shift(a, o.nx * d * w, o.nz * d * w); if (w < 1) shift(b, -o.nx * d * (1 - w), -o.nz * d * (1 - w));
      }
      if (!any) break;
    }
    // whoever sits in it moves with it
    L.forEach(function (B) {
      var m = B.c.mesh.position, dx = m.x - B.x0, dz = m.z - B.z0; if (Math.abs(dx) + Math.abs(dz) < 1e-5) return; var v = B.c.traffic || (B.c.auto && LVS.Autos && LVS.Autos.list ? LVS.Autos.list().filter(function (a) { return a.car === B.c; })[0] : null);
      function carry(R) { if (R && R !== "player" && R.ride) { R.x += dx; R.z += dz; } }
      if (v) { carry(v.driver); (v.pax || []).forEach(function (q) { if (q && !q.boarding) carry(q.R || q); }); }
      if (B.c.city && B.c.city.parked) { B.c.city.x += dx; B.c.city.z += dz; B.c.city.yaw = B.c.mesh.rotation.y; }       // (drawn from there: js/03zd-citylife.js)
      if (me === B.c) { p.x += dx; p.z += dz; if (p.root) { p.root.position.x += dx; p.root.position.z += dz; } }
    });
    if (worst > 1.5 && thudT <= 0 && LVS.Audio && LVS.Audio.thud) { thudT = 0.25; try { LVS.Audio.thud(); } catch (e) {} }
  }
  /* the seafront road's divider (x = 0, z −190 … 190, js/03-world.js) is open only at the crossings, every
     40 m: a path that changes sides goes through one of those, a bus round the end of the road */
  function viaGaps(c, path) {
    var m = c.mesh.position, out = [], x = m.x, z = m.z, bus = c.traffic && c.traffic.kind === "bus", P = path.slice();
    P = P.map(function (q) { return Math.abs(q.x) < 1.7 && q.z > -190 && q.z < 190 ? Object.assign({}, q, { x: x < 0 ? -2.2 : 2.2 }) : q; });       // (nobody stops on the divider itself)
    while (P.length) {
      var q = P[0]; if (!(x * q.x < 0 && Math.abs(x) < 12 && Math.abs(q.x) < 12 && z > -190 && z < 196 && q.z > -190 && q.z < 196)) { out.push(P.shift()); x = q.x; z = q.z; continue; }
      var sd = x < 0 ? -1 : 1, best = null, bc = 1e9, L = bus ? [-200, 197] : [-200, -160, -120, -80, -40, 0, 40, 80, 120, 160, 197], zz = z;       // (x < 0 drives towards +z)
      L.forEach(function (g) { var cost = Math.abs(g - zz) + Math.abs(g - q.z) + ((g - zz) * -sd < 5 ? 70 : 0); if (cost < bc) { bc = cost; best = g; } });
      var w = bus ? 6.5 : 4.6; out.push({ x: sd * w, z: best + sd * (bus ? 6 : 3), kind: "road", r: 1.6, slow: 4 }, { x: sd * 1.6, z: best, kind: "road", r: 1.1, slow: 2.6 }, { x: -sd * (bus ? 5 : 3.4), z: best, kind: "road", r: 1.4, slow: 2.6 });
      while (P.length > 1 && P[0].x * sd < 0 && Math.abs(P[0].x) < 12 && (P[0].z - best) * sd < 1.5 && Math.abs(P[1].x) < 12) P.shift();                        // passed already on the far side
      x = -sd * 3.4; z = best;
    }
    return out;
  }
  // wedged against something for 6 s: back off a little and try again. A jam nobody is near enough
  // to see sorts itself out: after 12 s going nowhere they slip through
  function stuck(B, dt, st) {
    var c = B.c, m = c.mesh.position, v = c.traffic; if (c.ghostT > 0) { c.ghostT -= dt; return; }
    if (!v && c.auto && LVS.Autos && LVS.Autos.list) v = LVS.Autos.list().filter(function (a) { return a.car === c; })[0];
    if (c.backT > 0) c.backT -= dt;
    if (c.isPlayer || !B.crew || !v || !v.path || !v.path.length || c.why === "player" || v.state === "idle" || v.state === "stop" || v.state === "pause") { c.jamT = 0; return; }
    if (c.jamT === undefined || Math.hypot(m.x - c.jamX, m.z - c.jamZ) > 1.2) { c.jamT = 0; c.jamX = m.x; c.jamZ = m.z; return; }
    c.jamT += dt; if (!c.why && c.jamT > 6 && c.jamT - dt <= 6) c.backT = 1.8; if (c.jamT > 12 && B.far > 55) { c.ghostT = 4; c.jamT = 0; }
  }
  /* the vehicle in the way within `look` metres of c's front bumper: { gap, side } or null.
     side: which way round it is shorter (1: to c's left, -1: to its right) */
  function ahead(c, look, list) {
    if (!solid() || c.ghostT > 0) return null; var A = box(c), best = null;
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (o === c || o.onFerry || o.sunk || o.ghostT > 0) continue; var m = o.mesh.position, dx = m.x - A.x, dz = m.z - A.z; if (dx * dx + dz * dz > (look + 14) * (look + 14) || Math.abs(m.y - c.mesh.position.y) > 2.2) continue;
      var B = box(o); dx = B.x - A.x; dz = B.z - A.z; var f = dx * A.s + dz * A.k, l = dx * A.k - dz * A.s, cs = Math.abs(A.s * B.s + A.k * B.k), sn = Math.abs(A.s * B.k - A.k * B.s);
      var gap = f - A.hz - cs * B.hz - sn * B.hx; if (f <= 0 || gap > look || gap < -A.hz || Math.abs(l) > A.hx + sn * B.hz + cs * B.hx + 0.2) continue;
      if (!best || gap < best.gap) best = { gap: gap, side: l > 0 ? -1 : 1, car: o };
    }
    return best;
  }
  return { update: update, ahead: ahead, viaGaps: viaGaps, overlap: overlap, box: box, solid: solid, mass: mass };
})();
