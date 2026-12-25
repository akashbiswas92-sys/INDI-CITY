/* =========================================================================
   🩸 LVS.Blood — what a hard knock does to a grown-up
   Run down by a vehicle, or beaten to the ground: drops fly the way the blow
   went and land as spots, and a pool spreads slowly under someone who is
   badly hurt, wet at first, dull and dark as it dries, gone after a few
   minutes. Never a child: js/00c-children.js mayBleed. On / off with the
   other knocks: 🧱 Collisions (js/03j-collide.js).
     hurt(who, x, z, dx, dz, k)   the blow: which way it went, how hard (0..1)
     pool(who, k)                 the pool under them, once they lie still
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Blood = (function () {
  var KEY = "lvs-blood", on = true, SPOTS = [], DROPS = [], WAIT = [], tex = null, geo = null, dropMesh = null, m4 = null, scene = null;
  try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  function set(v) { on = !!v; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} if (!on) clear(); }
  function may(who) { var K = LVS.Children, st = LVS.State.state; return on && !!who && (who === "player" ? !K.playerIsChild(st) : K.mayBleed(who)); }
  // four shapes: 0, 1 pools with an uneven edge; 2, 3 spatter thrown towards +v
  function art(k) {
    var n = 256, c = document.createElement("canvas"); c.width = c.height = n; var g = c.getContext("2d"), i, R = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(77 + k * 991);
    g.fillStyle = "#fff"; g.beginPath();
    if (k < 2) {
      for (i = 0; i <= 72; i++) { var a = i / 72 * Math.PI * 2, r = n * (0.33 + 0.035 * Math.sin(a * 3 + k * 2) + 0.028 * Math.sin(a * 5 + 1 + k) + 0.014 * Math.sin(a * 11 + k * 4)); g.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r * (k ? 0.86 : 0.95)); } g.fill();
      for (i = 0; i < 9; i++) { var b = R() * 6.28, q = n * (0.37 + R() * 0.09), s = 1.5 + R() * 5; g.beginPath(); g.arc(n / 2 + Math.cos(b) * q, n / 2 + Math.sin(b) * q, s, 0, 7); g.fill(); }
    } else for (i = 0; i < 70; i++) { var t = Math.pow(R(), 0.8), w = (R() - 0.5) * (0.16 + t * 0.7), x = n / 2 + w * n * 0.62, y = n * (0.95 - t * 0.9), z = (1 - t * 0.72) * (1.5 + R() * R() * 15); g.save(); g.translate(x, y); g.rotate(Math.atan2(w, 0.8)); g.beginPath(); g.ellipse(0, 0, z * 0.6, z * (0.8 + t * 1.6), 0, 0, 7); g.fill(); g.restore(); }
    var x2 = new THREE.CanvasTexture(c); x2.anisotropy = 4; return x2;
  }
  function make() {
    if (tex) return; scene = LVS.State.state.scene; m4 = new THREE.Matrix4(); tex = [0, 1, 2, 3].map(art); geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    for (var i = 0; i < 26; i++) { var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x4a0406, transparent: true, depthWrite: false, roughness: 0.22, metalness: 0, envMapIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.visible = false; m.receiveShadow = true; m.renderOrder = 1; m.userData.noEdit = true; m.raycast = function () {}; m.name = "blood"; scene.add(m); SPOTS.push({ m: m, t: 1e9, life: 1 }); }
    dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshStandardMaterial({ color: 0x5c0507, roughness: 0.25 }), 60); dropMesh.count = 0; dropMesh.frustumCulled = false; dropMesh.userData.noEdit = true; dropMesh.raycast = function () {}; scene.add(dropMesh);
  }
  function spot(kind, x, z, yaw, s0, s1, grow, life) {
    make(); var p = SPOTS[0]; SPOTS.forEach(function (q) { if (q.t / q.life > p.t / p.life) p = q; }); p.t = 0; p.s0 = s0; p.s1 = s1; p.grow = grow; p.life = life; p.m.material.alphaMap = tex[kind]; p.m.material.needsUpdate = true;
    p.m.position.set(x, LVS.Physics.groundY(x, z) + 0.012 + Math.random() * 0.004, z); p.m.rotation.y = yaw; p.m.visible = true; return p;
  }
  function hurt(who, x, z, dx, dz, k) {
    if (!may(who)) return false; make(); k = Math.min(1, k); var l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx / l, -dz / l), s = 0.55 + k * 1.1; dx /= l; dz /= l;
    spot(2 + (Math.random() * 2 | 0), x + dx * s * 0.6, z + dz * s * 0.6, yaw, s * 0.7, s, 0.25, 150);
    var y = LVS.Physics.groundY(x, z) + 1.1; for (var i = 0; i < 10 + k * 22 && DROPS.length < 60; i++) { var v = 0.8 + Math.random() * (1.5 + k * 3); DROPS.push({ x: x, y: y + Math.random() * 0.4, z: z, u: dx * v + (Math.random() - 0.5) * 1.5, v: 0.6 + Math.random() * 1.8, w: dz * v + (Math.random() - 0.5) * 1.5, r: 0.005 + Math.random() * 0.011 }); }
    return true;
  }
  // once they have come to rest: from the head and shoulders (they lie on their back, feet where they stood)
  function pool(who, k) { if (!may(who)) return false; make(); WAIT.push({ who: who, k: Math.max(0, Math.min(1, k || 0)), t: 1.1 }); return true; }
  function lies(q) { var w = q.who, h = (w.mesh ? w.mesh.rotation.y : w.yaw) + Math.PI, l = 1.3 + Math.random() * 0.12, a = Math.random() * 0.3 - 0.15; spot(Math.random() * 2 | 0, w.x + Math.sin(h) * l + a, w.z + Math.cos(h) * l + a, Math.random() * 6.28, 0.12, 0.6 + q.k * 0.75, 14, 210); }
  function update(dt) {
    if (!tex || dt <= 0) return;
    var away = LVS.Bharat && LVS.Bharat.current && LVS.Bharat.current();      // (on the flat squares of the real places a wet pool mirrored the whole sun, and was white)
    SPOTS.forEach(function (p) { if (!p.m.visible) return; p.t += dt; if (p.t > p.life) { p.m.visible = false; return; } var g = Math.min(1, p.t / p.grow), s = p.s0 + (p.s1 - p.s0) * (1 - (1 - g) * (1 - g)), dry = Math.min(1, p.t / 90), M = p.m.material; p.m.scale.set(s, 1, s); M.roughness = Math.max(away ? 0.42 : 0, 0.2 + dry * 0.6); M.color.setRGB(0.042 - dry * 0.026, 0.0012 + dry * 0.003, 0.0015 + dry * 0.002); M.opacity = Math.min(1, p.t * 6) * 0.94 * Math.min(1, (p.life - p.t) / 25); });
    WAIT = WAIT.filter(function (q) { q.t -= dt; if (q.t > 0) return true; if (q.who.ko || q.who.ctl) lies(q); return false; });
    var n = 0; DROPS = DROPS.filter(function (d) { d.v -= 9.8 * dt; d.x += d.u * dt; d.y += d.v * dt; d.z += d.w * dt; if (d.y < LVS.Physics.groundY(d.x, d.z)) return false; m4.makeScale(d.r, d.r * (1 + Math.abs(d.v) * 0.15), d.r); m4.setPosition(d.x, d.y, d.z); dropMesh.setMatrixAt(n++, m4); return true; });
    if (n || dropMesh.count) { dropMesh.count = n; dropMesh.instanceMatrix.needsUpdate = true; }
  }
  function clear() { SPOTS.forEach(function (p) { p.m.visible = false; p.t = 1e9; }); DROPS = []; }
  return { hurt: hurt, pool: pool, update: update, clear: clear, set: set, on: function () { return on; }, may: may, _spots: function () { return SPOTS.filter(function (p) { return p.m.visible; }).length; } };
})();
