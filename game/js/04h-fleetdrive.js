/* =========================================================================
   🚗 LVS.FleetDrive — how the vehicles of LVS.Fleet move.
   drive(): you at the wheel. Engine power through the gears, grip shared
   between pulling, braking and cornering, air drag, rolling drag and the
   slope; each axle's tyres slip on their own, so too fast into a bend it
   runs wide, and a two-wheeler leans to turn.
   update(): everything seen, for every vehicle whoever drives it. Wheels
   roll exactly as far as it travels (angle = distance / radius), the front
   ones steer, each follows the road under it; the body dives, squats and
   rolls on its springs; lamps, beacons, the steering wheel, the driver's
   view, the engine note, and number plates on models that came without.
   ========================================================================= */
"use strict";
LVS.FleetDrive = (function () {
  var FL = LVS.Fleet, G = 9.81, near2 = 70 * 70;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function phys(c) {
    var F = c.mesh.userData.fleet, D = F.D, p = D.phys || {}; if (D._ph) return D._ph;
    var f = -1e9, r = 1e9; D.wheels.forEach(function (w) { f = Math.max(f, w.z); r = Math.min(r, w.z); });
    var m = p.m || 1200, big = m > 5000, n = p.ev || D.kind === "scooter" ? 1 : p.bike && p.hp < 12 ? 4 : big ? 6 : 5;
    return (D._ph = { m: m + (p.bike ? 75 : 150), P: (p.hp || 90) * 746 * 0.86, top: p.top || 40, wb: f - r, a: f, b: -r, track: D.wheels[0] ? Math.abs(D.wheels[0].x) * 2 : 1.4, cg: p.cg || 0.55, mu: (p.grip || 1) * (big ? 0.72 : p.bike ? 0.85 : 0.92), roll: p.roll || 1, bike: !!p.bike, ev: !!p.ev, lock: p.lock || (big ? 0.72 : 0.6), n: n, cda: big ? 5.2 : p.bike ? 0.55 : 0.72 + Math.max(0, m - 1000) * 0.0002, rev: big ? 3.5 : p.bike ? 1.4 : 8 });
  }
  /* ---------------- you at the wheel ---------------- */
  // the engine's push (N) at u m/s: each gear tops out at its share of the top speed
  function push(ph, S, u, dt) {
    if (ph.n === 1) { S.gear = 1; S.rpm = clamp(u / ph.top, 0.12, 1); return Math.min(ph.P / Math.max(u, 0.5), ph.m * (ph.ev ? 5.5 : 2.9)) * (u > ph.top * 0.97 ? Math.max(0, 1 - (u / ph.top - 0.97) * 30) : 1); }
    function topOf(g) { return ph.top * 1.04 * Math.pow(g / ph.n, 0.86); }
    if (S.gear === undefined || S.gear < 1) S.gear = 1; S.shift = Math.max(0, (S.shift || 0) - dt);
    if (!S.shift) { if (S.gear < ph.n && u > topOf(S.gear) * 0.93) { S.gear++; S.shift = 0.24; } else if (S.gear > 1 && u < topOf(S.gear - 1) * 0.62) { S.gear--; S.shift = 0.12; } }
    var r = clamp(u / topOf(S.gear), 0.14, 1.05); S.rpm = r; if (S.shift > 0) return 0;
    var F = ph.P * 1.12 / Math.max(3, topOf(S.gear) * 0.72) * (1 - 0.55 * Math.pow(r - 0.62, 2) * 2.2); return Math.min(F, ph.P * 1.05 / Math.max(u, 1)) * (r > 1 ? 0 : 1);
  }
  function drive(c, dt, gas, brk, turn, grip) {
    if (!c.mesh.userData.fleet) return false;
    var ph = phys(c), S = c.fd || (c.fd = {}), mu = ph.mu * grip, u = c.speed || 0, w = c.slide || 0, r = S.r || 0, au = Math.abs(u), slope = c.mesh.rotation.x;
    // how far the front wheels turn: full lock when parking, no more than the tyres can use at speed
    var lim = Math.min(ph.lock, Math.atan(ph.wb * mu * G * (ph.bike ? 0.72 : 1.12) / Math.max(1, u * u)) + (ph.bike ? 0 : 0.012)), want = clamp(turn, -1, 1) * lim;
    c.steer = c.steer || 0; var rate = (ph.bike ? 1.5 : 2.2) / (1 + au * 0.05) * dt; c.steer += clamp(want - c.steer, -rate, rate);
    // along: engine, brakes, drags, slope
    var Fx = 0, hold = false; S.gas = gas; S.brk = 0;
    if (gas) { if (u < -0.3) { Fx = ph.m * mu * G * 0.8; S.brk = 1; } else Fx = push(ph, S, Math.max(0, u), dt) * (LVS.Dents ? LVS.Dents.power(c) : 1); }
    else { S.rpm = (S.rpm || 0.14) + ((ph.n > 1 ? 0.14 : 0) + au / ph.top * 0.6 - (S.rpm || 0.14)) * Math.min(1, dt * 4); if (ph.n > 1) push(ph, S, Math.max(0, u), dt); }
    if (brk) { if (u > 0.25) { Fx = -ph.m * mu * G * 0.86; S.brk = 1; } else if (!gas) { S.gear = -1; Fx = -ph.m * 1.6 * Math.max(0, 1 + u / ph.rev); } }
    Fx = clamp(Fx, -ph.m * mu * G, ph.m * mu * G * (ph.bike ? 0.5 : 0.58));                       // no more than the driven tyres hold
    if (!gas && !brk) { if (au < 0.35 && Math.abs(slope) < 0.3) hold = true; else Fx -= Math.sign(u) * ph.m * (ph.ev ? 0.9 : 0.42); }        // engine braking; the handbrake at rest
    var n = 4, h = dt / n, k, was = u;
    for (k = 0; k < n; k++) {
      var a = Fx / ph.m - Math.sign(u) * Math.min(Math.abs(u) / h, 0.14) - 0.6 * ph.cda * u * Math.abs(u) / ph.m + G * Math.sin(slope);
      var nu = u + (a + (ph.bike ? 0 : w * r)) * h; if (S.brk && nu * u < 0) nu = 0; u = hold ? u * Math.max(0, 1 - h * 9) : nu; au = Math.abs(u);
      var rk = u / ph.wb * Math.tan(c.steer);
      if (ph.bike || au < 4) { r += (rk - r) * Math.min(1, h * (ph.bike ? 9 : 14)); w += ((ph.bike ? 0 : r * ph.b * 0.35) - w) * Math.min(1, h * 12); }
      else {
        // each axle: slip angle → side force, up to the grip its load gives and what braking or pulling leaves of it
        var L = ph.a + ph.b, dl = ph.m * a * ph.cg / L, Nf = Math.max(0, ph.m * G * ph.b / L - dl), Nr = Math.max(0, ph.m * G * ph.a / L + dl), use = Math.min(0.88, Math.abs(Fx) / (ph.m * mu * G)), left = Math.sqrt(1 - use * use);
        var sf = Math.atan2(w + ph.a * r, au) - c.steer * Math.sign(u), sr = Math.atan2(w - ph.b * r, au);
        var Ff = -mu * Nf * left * Math.sin(1.45 * Math.atan(7.5 * sf)), Fr = -mu * Nr * left * Math.sin(1.45 * Math.atan(9.5 * sr));       // (the rear grips a little more: it runs wide, it doesn't spin)
        w += ((Ff + Fr) / ph.m - u * r) * h; r += (ph.a * Ff - ph.b * Fr) / (ph.m * L * L * 0.2) * h; r = clamp(r, -2.2, 2.2); S.slip = Math.max(Math.abs(sf), Math.abs(sr));
      }
      c.yaw += r * h;
    }
    if (hold && au < 0.03) u = 0; if (au < 0.05) w = 0;
    S.r = r; S.ax = (u - was) / Math.max(dt, 1e-3); c.speed = clamp(u, -ph.rev, ph.top * 1.1); c.slide = w; return true;
  }

  /* ---------------- what every vehicle shows ---------------- */
  var beamG = null, beamM = null;
  function beam(g, D, on) {                                 // the pool of light its headlamps throw on the road
    var u = g.userData; if (!on && !u._beam) return;
    if (!beamG) {
      var c = document.createElement("canvas"); c.width = 64; c.height = 128; var x = c.getContext("2d"), q = x.createRadialGradient(32, 96, 2, 32, 84, 60); q.addColorStop(0, "rgba(255,240,205,0.85)"); q.addColorStop(0.45, "rgba(255,236,196,0.3)"); q.addColorStop(1, "rgba(255,236,196,0)"); x.setTransform(0.8, 0, 0, 1, 6, 0); x.fillStyle = q; x.fillRect(-20, 0, 120, 128);
      beamG = new THREE.PlaneGeometry(1, 1); beamG.rotateX(-Math.PI / 2); beamG.rotateY(Math.PI); beamM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
    }
    if (!u._beam) { var b = new THREE.Mesh(beamG, beamM), len = D.bike ? 9 : 14; b.name = "beam"; b.scale.set(D.bike ? 3 : 7, 1, len); b.position.set(0, 0.06, D.L / 2 + len / 2 - 0.4); b.renderOrder = 2; g.add(b); Object.defineProperty(u, "_beam", { value: b, enumerable: false }); }
    u._beam.visible = on;
  }
  function feel(c, dt, st, t, night) {
    var g = c.mesh, F = g.userData.fleet, D = F.D, ph = phys(c), S = c.fd || (c.fd = {}), m = g.position, sy = Math.sin(g.rotation.y), cy = Math.cos(g.rotation.y);
    if (S.x === undefined) { S.x = m.x; S.z = m.z; S.yaw = g.rotation.y; S.v = 0; S.lat = S.lon = S.str = S.roll = S.rv = S.pit = S.pv = S.yr = 0; }
    var dx = m.x - S.x, dz = m.z - S.z, d = dx * sy + dz * cy, dy = Math.atan2(Math.sin(g.rotation.y - S.yaw), Math.cos(g.rotation.y - S.yaw)); S.x = m.x; S.z = m.z; S.yaw = g.rotation.y;
    if (Math.abs(d) > 6 || c.onFerry) { d = 0; dy = 0; }                                 // put somewhere else, or carried: it didn't roll there
    F.wheels.forEach(function (w) { w.spin.rotation.x = (w.spin.rotation.x + (d - dy * (D.bike ? 0 : w.x)) / w.R) % (Math.PI * 2); });   // (in a bend the outer wheel goes further)
    var cam = st.camera.position, ex = m.x - cam.x, ez = m.z - cam.z, close = ex * ex + ez * ez < near2;
    var v = d / dt, k = Math.min(1, dt * 8), acc = clamp((v - S.v) / dt, -12, 12); S.v += (v - S.v) * Math.min(1, dt * 14); S.yr += (clamp(dy / dt, -2.5, 2.5) - S.yr) * k; S.lon += (acc - S.lon) * k; S.lat += (clamp(S.v * S.yr, -9, 9) - S.lat) * k;
    var mine = c.isPlayer, crew = mine || !!(c.traffic && c.traffic.driver) || (!c.traffic && !c.parked && Math.abs(v) > 0.3);
    if (!close && !mine) return;
    // steering: yours as you turn it, others' from the bend they take
    var str = mine ? c.steer || 0 : Math.abs(S.v) > 0.6 ? clamp(Math.atan(ph.wb * S.yr / S.v), -ph.lock, ph.lock) : S.str; S.str += (str - S.str) * Math.min(1, dt * 9); if (!crew && !mine) S.str *= 1 - Math.min(1, dt);
    if (F.forkTurn) { F.forkTurn.rotation.y = S.str * (Math.abs(S.v) > 6 ? 0.5 : 0.9); }
    else F.wheels.forEach(function (w) { if (w.front) { var T = Math.tan(S.str); w.hold.rotation.y = Math.abs(T) < 0.004 ? S.str : Math.atan(ph.wb / (ph.wb / T - w.x)); } });         // the inner wheel turns more (Ackermann)
    if (F.sw) F.sw.rotation.z = -S.str * (ph.m > 5000 ? 9 : 7);
    // two wheels: it leans into the bend, and stands on its side stand when nobody's on it
    if (D.bike) {
      var lean = crew ? -Math.atan(clamp(S.v * S.yr / G, -0.95, 0.95)) : -0.13; S.lean = (S.lean || 0) + (lean - (S.lean || 0)) * Math.min(1, dt * 7); F.body.rotation.z = S.lean; c.lean = S.lean;
      F.body.rotation.x = clamp(-S.lon * 0.004, -0.03, 0.03);
    } else {
      // springs and dampers: dives when it brakes, squats when it pulls, rolls out of the bend
      var tp = clamp(-S.lon * 0.0052 * ph.roll, -0.045, 0.055), tr = clamp(S.lat * 0.0085 * ph.roll, -0.085, 0.085), h = Math.min(dt, 0.03), bump = close ? wheelsOnRoad(F, g, ph, dt, S) : 0, wn = ph.m > 5000 ? 6.5 : 9;
      S.pv += ((tp - S.pit) * wn * wn - S.pv * 0.9 * wn) * h; S.pit += S.pv * h; S.rv += ((tr + bump - S.roll) * wn * wn - S.rv * 0.9 * wn) * h; S.roll += S.rv * h; F.body.rotation.x = S.pit; F.body.rotation.z = S.roll;
      if (mine && !S.gasT && ph.n > 1 && Math.abs(v) < 0.3) F.body.position.y = Math.sin(t * 74) * 0.0007; else F.body.position.y = 0;                  // the engine's tick-over
    }
    // lamps: 2 head, 3 tail and brake, 4 / 5 indicators, 6 / 7 beacons, 8 reverse, 9 dials
    var L = F.parts.userData.lamps, blink = t % 0.8 < 0.42, braking = crew && (mine ? S.brk : S.lon < -1.1 || Math.abs(S.v) < 0.15), sig = S.str > 0.16 ? 1 : S.str < -0.16 ? -1 : 0; S.sig = sig ? sig : S.sig; S.sigT = sig ? 0.9 : Math.max(0, (S.sigT || 0) - dt); if (!S.sigT) S.sig = 0;
    var dark = night > 0.35, sir = D.siren && (c.sirenOn || c.isPolice && !mine ? c.sirenOn || st.wanted > 0 : mine && S.siren !== false), f = t * 2.6 % 1;
    L[2] = crew ? (dark ? 1.25 : 0.3) : 0; L[3] = braking ? 1 : crew && dark ? 0.4 : 0.06; L[4] = crew && S.sig > 0 && blink ? 1.2 : 0.04; L[5] = crew && S.sig < 0 && blink ? 1.2 : 0.04; L[6] = sir && (f < 0.12 || f > 0.2 && f < 0.32) ? 2.2 : 0.05; L[7] = sir && (f > 0.5 && f < 0.62 || f > 0.7 && f < 0.82) ? 2.2 : 0.05; L[8] = crew && S.v < -0.25 ? 1 : 0; L[9] = crew ? 1 : 0.06;
    beam(g, D, crew && dark);
  }
  // each wheel stands on the road beneath it (kerbs, humps, broken edges), its arch above it; → how the body tips for it
  function wheelsOnRoad(F, g, ph, dt, S) {
    var PH = LVS.Physics, m = g.position, sy = Math.sin(g.rotation.y), cy = Math.cos(g.rotation.y), tx = Math.tan(g.rotation.x), l = 0, r = 0, nl = 0, nr = 0;
    if (Math.abs(S.v) < 0.02 && S.still > 2) return S.bump || 0; S.still = Math.abs(S.v) < 0.02 ? (S.still || 0) + dt : 0;
    F.wheels.forEach(function (w) {
      var x = m.x + w.x * cy + w.z * sy, z = m.z - w.x * sy + w.z * cy, y = PH.groundY(x, z, 0, m.y + 0.2), off = clamp(y - (m.y - w.z * tx), -0.07, 0.09); w.off = (w.off || 0) + (off - (w.off || 0)) * Math.min(1, dt * 16); w.hold.position.y = w.y0 + w.off;
      if (w.x > 0) { l += w.off; nl++; } else { r += w.off; nr++; }
    });
    return (S.bump = nl && nr ? (l / nl - r / nr) / Math.max(1, ph.track) * 0.7 : 0);
  }

  /* ---------------- the engine note ---------------- */
  var snd = null;
  function sound(c, dt, t) {
    var on = !!(c && c.mesh.userData.fleet) && !document.hidden;
    if (!snd) { if (!on) return; try { var A = new (window.AudioContext || window.webkitAudioContext)(), g = A.createGain(), f = A.createBiquadFilter(), o1 = A.createOscillator(), o2 = A.createOscillator(), g2 = A.createGain(), so = A.createOscillator(), sg = A.createGain(); o1.type = "sawtooth"; o2.type = "square"; so.type = "triangle"; f.type = "lowpass"; g.gain.value = sg.gain.value = 0; g2.gain.value = 0.5; o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(A.destination); so.connect(sg); sg.connect(A.destination); o1.start(); o2.start(); so.start(); snd = { A: A, g: g, f: f, o1: o1, o2: o2, so: so, sg: sg }; } catch (e) { snd = { dead: true }; } }
    if (snd.dead) return; var now = snd.A.currentTime; if (!on) { if (snd.on) { snd.g.gain.setTargetAtTime(0, now, 0.1); snd.sg.gain.setTargetAtTime(0, now, 0.05); snd.on = false; } return; }
    snd.on = true; if (snd.A.state === "suspended") snd.A.resume(); var ph = phys(c), S = c.fd || {}, r = S.rpm || 0.14, big = ph.m > 5000, lo = ph.ev ? 90 : big ? 26 : ph.bike ? 38 : 30, hi = ph.ev ? 620 : big ? 95 : ph.bike ? 210 : 165, hz = lo + (hi - lo) * clamp(r, 0, 1.05);
    snd.o1.frequency.setTargetAtTime(hz, now, 0.05); snd.o2.frequency.setTargetAtTime(hz * 0.5, now, 0.05); snd.f.frequency.setTargetAtTime(180 + hz * (S.gas ? 5 : 2.6), now, 0.06); snd.g.gain.setTargetAtTime((ph.ev ? 0.006 : 0.022) * (S.gas ? 1.35 : 0.8), now, 0.08);
    var sir = c.mesh.userData.fleet.D.siren && S.siren !== false; snd.sg.gain.setTargetAtTime(sir ? 0.018 : 0, now, 0.05); if (sir) snd.so.frequency.setTargetAtTime(c.isPolice ? 780 + 420 * Math.sin(t * 2.1) : t % 1.1 < 0.55 ? 960 : 720, now, 0.03);
  }

  /* ---------------- 📷 first person: the driver's own eyes ---------------- */
  var eyeC = null, eyeYaw = 0;
  function eye(st) {
    var c = st.player.inVehicle, g = c && c.mesh, u = g && g.userData, s = u && u.driverSeat; if (!s || !u.fleet) { eyeC = null; return false; }
    if (eyeC !== c) { eyeC = c; st.camYaw = c.yaw - Math.PI; } else st.camYaw += Math.atan2(Math.sin(c.yaw - eyeYaw), Math.cos(c.yaw - eyeYaw)); eyeYaw = c.yaw;
    var L = st.camYaw + Math.PI, tl = st.camTilt || 0, p = new THREE.Vector3(s.x, s.y + (s.bike ? 0.72 : 0.68), s.z + (s.bike ? 0.16 : 0.0)); u.fleet.body.updateWorldMatrix(true, false); p.applyMatrix4(u.fleet.body.matrixWorld);
    st.camera.up.set(0, 1, 0); st.camera.position.copy(p); st.camera.lookAt(p.x + Math.sin(L) * 3, p.y - tl * 2.2 - 0.32 - Math.sin(g.rotation.x) * 3 * Math.cos(L - c.yaw), p.z + Math.cos(L) * 3); if (st.player.root) st.player.root.visible = false; st.camIndoor = 0; return true;
  }

  /* ---------------- plates for the models that came without ---------------- */
  function plateUp(c) {
    var g = c.mesh, u = g.userData; if (u.fleet || u.plateMats) return;
    var big = /bus|engine|truck/i.test(c.desc || ""), T = [], n = 0, ray = new THREE.Raycaster(), O = new THREE.Vector3(), d = new THREE.Vector3(), ps = g.position;
    g.traverse(function (o) { if (o.isMesh && o.visible && !o.material.transparent) { T.push(o); n += o.geometry.attributes.position.count; } }); if (n < 1500) return;           // (its model hasn't arrived yet)
    g.updateMatrixWorld(true);
    // the bumper: rays from in front and behind, across the width of a plate, find what stands furthest out
    function face(sd, y) { var z = null; [[-0.18, 0], [0, 0], [0.18, 0], [0, 0.05], [0, -0.05], [0, 0.1], [0, -0.1]].forEach(function (k) { if (c.auto && k[1]) return; g.localToWorld(O.set(k[0], y + k[1], 9 * sd)); d.set(0, 0, -sd).transformDirection(g.matrixWorld); ray.set(O, d); var h = ray.intersectObjects(T, false)[0]; if (h) { g.worldToLocal(O.copy(h.point)); if (Math.abs(O.z) > 0.4 && (z === null || O.z * sd > z * sd)) z = O.z; } }); return z; }
    var yf = c.auto ? 1.05 : big ? 0.65 : 0.55, yb = c.auto ? 0.72 : big ? 0.8 : 0.6, zf = face(1, yf), zb = face(-1, yb); if (zf === null || zb === null) return;
    var own = /[A-Z]{2} \d\d [A-Z]+ \d+$/.exec(c.desc || ""), no = c.plate || LVS.FleetCity.savedPlate(c.key || (c.auto ? "auto-" + (/\d+$/.exec(c.desc) || [0])[0] : "")) || (own ? own[0] : FL.regNo("glb" + (c.ws || c.desc || "") + Math.round(ps.x * 7 + ps.z), "MH"));
    FL.bolt(g, no, c.isPolice ? "private" : "commercial", [[0, yf, zf + 0.012, 0, c.auto], [0, yb, zb - 0.012, Math.PI, c.auto]]);
  }
  var slow = 0;
  function update(dt, st) {
    if (dt <= 0) return; FL.update(dt, st); var t = st.elapsed || 0, night = LVS.Climate && LVS.Climate.night ? LVS.Climate.night() : 0, p = st.player, all = st.cars.concat(st.police || []);
    all.forEach(function (c) { if (c.mesh.userData.fleet && !c.sunk) feel(c, dt, st, t, night); });
    if ((slow -= dt) < 0) { slow = 1.5; all.forEach(function (c) { if (!c.mesh.userData.fleet && !c.mesh.userData.plateMats) try { plateUp(c); } catch (e) {} }); }
    var c = p.inVehicle; sound(c, dt, t);
    if (c && c.fd && c.mesh.userData.fleet) { var sp = LVS.State.$("speed-pill"), S = c.fd, ph = phys(c); if (sp) sp.textContent = Math.round(Math.abs(c.speed) * 3.6) + " KMPH · " + (S.gear < 0 && c.speed <= 0 ? "R" : Math.abs(c.speed) < 0.2 && !S.gas ? "N" : ph.n === 1 ? "D" : S.gear || 1); if (LVS.Traffic && LVS.Traffic.placeDriver && !c.traffic) LVS.Traffic.placeDriver(c); }
  }
  return { drive: drive, update: update, eye: eye, phys: phys, feel: feel, plateUp: plateUp };
})();

/* =========================================================================
   🏙 LVS.FleetCity — which vehicles the city has: the ones on the road in
   place of the old boxy bodies, two-wheelers in the traffic, and a kerbside
   of parked ones you can take. Each has its own number plate; a plate or a
   colour you give one in 🏗 World Studio is kept.
   ========================================================================= */
LVS.FleetCity = (function () {
  var FL = LVS.Fleet, KEY = "lvs-fleet", saved = {}, made = 0, st = null, queue = [], tried = 0;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }
  var ROAD = { "white sedan": ["sedan", 0xeef0f2], "silver SUV": ["bigsuv", 0xa9adb3], "black-and-yellow taxi": ["padminitaxi"], "red hatchback": ["hatch", 0x8c1512], "dark blue SUV": ["csuv", 0x1d2c44], "beige hatchback": ["tallhatch", 0xc9c0ac], "black sedan": ["evfastback", 0x0d0e10] };
  var BUSES = [["citybus", 0xd2480f], ["ebus", 0x0f58b0], ["kolkatabus", 0x7c1216]], POLICE = [["mumbaipolice"], ["policesuv"]];
  function has(id) { return id && FL.model(id); }
  function make(key, id, col) { var s = saved[key] || {}, g = FL.make(id, { color: s.color !== undefined ? s.color : col, plate: s.plate, seed: key }); g.userData.fkey = key; return g; }
  // a road car's body by what the city calls it (null: the city's own drawing stands in)
  function road(desc) { var q = ROAD[desc], n = 0; if (desc === "city bus") { q = BUSES[made % 3]; n = made++; } return q && has(q[0]) ? make("road-" + desc + (n || ""), q[0], q[1]) : null; }
  function police(i) { var q = POLICE[i % 2]; return has(q[0]) ? make("police-" + i, q[0]) : null; }
  function carOf(g, desc, o) { return Object.assign({ mesh: g, lane: -2.2, isPlayer: false, isPolice: false, desc: desc, enterable: true, radius: g.userData.radius, speed: 0, cruise: 8, yaw: 0, key: g.userData.fkey }, o); }
  // two-wheelers with riders, in the traffic (owned like the cars: js/04d-traffic.js)
  function riders(s) { st = s; [["scooter", "green scooter", 0x2f6f52], ["commuter", "black motorcycle", 0x0d0d0f], ["bullet", "maroon motorcycle", 0x6b1a16]].forEach(function (q, i) { var g = make("rider-" + i, q[0], q[2]); s.scene.add(g); s.cars.push(carOf(g, q[1], { twoWheeler: true })); }); }
  // parked along the kerbs: a place is found for each, clear of walls, stops, stands and other vehicles
  var PARKED = ["alsambulance", "sportscooter", "mpv", "roadster", "delhipolicesuv", "sportsbike", "goapolice", "retroscooter", "pickup", "ambassador", "cruiser", "coupe", "advbike", "ambulance", "policebike", "coach", "boxjeep", "streetbike", "countrybus", "delhipolicejeep", "streakscooter", "citytaxi", "trailjeep", "lightscooter", "armyjeep", "vipambassador", "armyambulance", "canvasjeep"];
  function park(s) { st = s; queue = PARKED.filter(has).map(function (id) { return { id: id, key: "park-" + id }; }); }
  function free(x, z, half) {
    var PH = LVS.Physics, k; for (k = -half; k <= half; k += 0.8) { if (PH.resolveCircle(x, z + k, 0.95).hit || (x > 0 && PH.resolveCircle(x + 1.75, z + k, 0.8).hit)) return false; }      // (nor in the leaves at a palm's foot)
    if (LVS.Autos && LVS.Autos.stands && LVS.Autos.stands().some(function (q) { return Math.abs(q.x - x) < 3 && Math.abs(q.z - z) < half + 3; })) return false;
    if (LVS.Traffic && LVS.Traffic.kerbs && LVS.Traffic.kerbs().some(function (q) { return Math.abs(q.x - x) < 3.5 && Math.abs(q.z - z) < half + q.r; })) return false;
    return !st.cars.concat(st.police || []).some(function (c) { var m = c.mesh.position; return c.parked && Math.abs(m.x - x) < 3 && Math.abs(m.z - z) < half + (c.half || 2.5) + 0.7; });
  }
  function update() {
    if (!queue.length || !st || (tried++ % 12)) return;
    var q = queue.shift(), D = FL.model(q.id), half = D.L / 2, s = saved[q.key] || {}, spot = null, i;
    if (s.x !== undefined) spot = { x: s.x, z: s.z, yaw: s.yaw };
    for (i = 0; i < 300 && !spot; i++) { var x = i % 2 ? 8.45 : -8.45, z = -20 - (i >> 1) * 2.2; if (i >= 150) z = 12 + ((i - 150) >> 1) * 2.2; if (Math.abs(z) < 188 && free(x, z, half)) spot = { x: x, z: z, yaw: x < 0 ? 0 : Math.PI }; }
    if (!spot) return; var g = make(q.key, q.id), PH = LVS.Physics; g.rotation.order = "YXZ"; g.position.set(spot.x, PH.groundY(spot.x, spot.z), spot.z); g.rotation.y = spot.yaw; st.scene.add(g);
    st.cars.push(carOf(g, D.name.charAt(0).toLowerCase() + D.name.slice(1), { parked: true, yaw: spot.yaw, half: half, twoWheeler: !!D.bike, onExit: function (c) { keep(c, { x: +c.mesh.position.x.toFixed(2), z: +c.mesh.position.z.toFixed(2), yaw: +c.yaw.toFixed(3) }); } }));
  }
  function keep(c, o) { var k = c.key || c.mesh.userData.fkey || (c.auto ? "auto-" + (/\d+$/.exec(c.desc) || [0])[0] : null); if (!k) return; saved[k] = Object.assign(saved[k] || {}, o); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }
  function setPlate(c, no) { no = String(no || "").toUpperCase().replace(/[^A-Z0-9 ·.\-]/g, "").replace(/\s+/g, " ").trim().slice(0, 13); if (!no) return "empty"; if (list().some(function (o) { return o.car !== c && o.plate === no; })) return "taken"; FL.replate(c.mesh, no); c.plate = no; keep(c, { plate: no }); return ""; }
  function setColor(c, col) { FL.recolor(c.mesh, col); keep(c, { color: col }); }
  // every vehicle standing in the world, with its name and its number
  function list() { var s = st || LVS.State.state; return s.cars.concat(s.police || []).map(function (c) { var u = c.mesh.userData; return { car: c, plate: u.plate || "", name: u.vehicle ? u.vehicle.name : c.desc, kind: u.vehicle ? u.vehicle.kind : c.auto ? "auto" : "vehicle", x: c.mesh.position.x, z: c.mesh.position.z }; }); }
  function savedPlate(k) { return saved[k] && saved[k].plate; }
  return { road: road, police: police, riders: riders, park: park, update: update, list: list, setPlate: setPlate, setColor: setColor, savedPlate: savedPlate, PARKED: PARKED };
})();
