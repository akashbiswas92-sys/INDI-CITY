/* =========================================================================
   🔨 LVS.Dents — bodywork that gives way
   A knock pushes the metal in where it landed, as deep as it was hard: the
   real shape of the body is bent (doors, wings, bonnet, bumper, lamps, the
   plate), the light follows the bend, the paint is scraped to primer and
   bare steel, a pane close by cracks. Dents add up and stay until a garage
   beats them out (js/03zj-garage.js). A badly beaten engine loses power and
   smokes. The first dent gives a vehicle its own copy of its shape; all the
   undamaged ones go on sharing theirs.
     hit(c, x, y, z, nx, nz, v)  a blow at a world point, n into the body, at v m/s
     mend(c, k)                  k of the depth left (0: as new)
     one(c)                      the worst dent, for vehicles drawn many at a time
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Dents = (function () {
  var MAX = 12, smoke = null, V = null, M = null, I = null;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function size(c) { var F = c.mesh.userData.fleet; return F ? { bike: !!F.D.bike, W: F.D.W, L: F.D.L, H: F.D.H || (F.D.L > 6.5 ? 3 : 1.5), big: F.D.L > 6.5 } : plain(c); }
  function plain(c) { var f = LVS.Vehicles && LVS.Vehicles.footprint ? LVS.Vehicles.footprint(c) : { hx: 0.8, hz: 2 }; return { bike: !!c.twoWheeler || f.hx < 0.5, W: f.hx, L: f.hz * 2, H: 1.5, big: f.hz > 3 }; }
  /* how far a point at (x, y, z) of the body is pushed by dent d, and the slope there → S[0], S[1..3] */
  var S = [0, 0, 0, 0];
  function push(d, x, y, z, k) {
    var qx = x - d.x, qy = y - d.y, qz = z - d.z, r2 = d.r * d.r, q2 = qx * qx + qy * qy * 1.3 + qz * qz; if (q2 > r2 * 1.9) return 0;
    var e = Math.exp(-q2 / r2 * 2.4), A = d.d * k;
    // creases running out of the middle: sheet metal folds, it doesn't make a smooth bowl
    var u = (qx * d.dz - qz * d.dx) * 15 + qy * 7 + d.s, w = qy * 13 - (qx * d.dz - qz * d.dx) * 5 + d.s * 3, f = 1 + 0.2 * Math.sin(u) + 0.14 * Math.sin(w), cu = 0.2 * Math.cos(u), cw = 0.14 * Math.cos(w);
    var g = -4.8 / r2 * e * f, t = 15 * cu - 5 * cw;
    S[0] = A * e * f; S[1] = A * (g * qx + e * t * d.dz); S[2] = A * (g * 1.3 * qy + e * (7 * cu + 13 * cw)); S[3] = A * (g * qz - e * t * d.dx); return S[0];
  }
  // the parts that bend: not the wheels, the steering wheel, people, shadows, light beams
  function parts(g, cb) {
    (function walk(o) {
      if (o.name === "under" || o.name === "beam" || o.isSkinnedMesh || o.isSprite || o.userData.noDent) return; var F = g.userData.fleet;
      if (F && (o === F.sw || F.wheels.some(function (w) { return w.hold === o; }))) return; if (!F && (g.userData.wheels || []).indexOf(o) >= 0) return;
      if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.isInstancedMesh) cb(o); for (var i = 0; i < o.children.length; i++) walk(o.children[i]);
    })(g);
  }
  function bend(o, g, L, k) {
    var was = o.userData._flat; if (!L.length) { if (was) { o.geometry.dispose(); o.geometry = was; delete o.userData._flat; } return; }
    M = M || new THREE.Matrix4(); I = I || new THREE.Matrix4(); var p = o, src = was || o.geometry; M.identity(); while (p && p !== g) { if (p !== (g.userData.fleet && g.userData.fleet.body)) { p.updateMatrix(); M.premultiply(p.matrix); } p = p.parent; }
    var e = M.elements, P = src.attributes.position, N = src.attributes.normal, n = P.count, out = null, on = null, crack = o.material && o.material.name === "fleet-glass", tin = o.material && o.material.name === "fleet-plate", ck = null, j, i;
    I.copy(M).invert(); var q = I.elements, dirs = L.map(function (d) { return [q[0] * d.dx + q[8] * d.dz, q[1] * d.dx + q[9] * d.dz, q[2] * d.dx + q[10] * d.dz]; });
    if (!src.boundingSphere) src.computeBoundingSphere(); V = V || new THREE.Vector3(); V.copy(src.boundingSphere.center).applyMatrix4(M); var R = src.boundingSphere.radius * M.getMaxScaleOnAxis();
    if (!was && !L.some(function (d) { return Math.hypot(V.x - d.x, V.y - d.y, V.z - d.z) < R + d.r * 1.4; })) return;
    out = new Float32Array(n * 3); on = N ? new Float32Array(n * 3) : null; if (crack && src.attributes.mre) ck = new Float32Array(src.attributes.mre.array);
    for (i = 0; i < n; i++) {
      var x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N ? N.getX(i) : 0, b = N ? N.getY(i) : 0, c = N ? N.getZ(i) : 0;
      for (j = 0; j < L.length; j++) {
        var X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], d = L[j], D = dirs[j]; if (!push(d, X, Y, Z, k)) continue;
        if (N) { var gx = e[0] * S[1] + e[1] * S[2] + e[2] * S[3], gy = e[4] * S[1] + e[5] * S[2] + e[6] * S[3], gz = e[8] * S[1] + e[9] * S[2] + e[10] * S[3], h = (D[0] * a + D[1] * b + D[2] * c) / Math.max(0.25, 1 + D[0] * gx + D[1] * gy + D[2] * gz); a -= gx * h; b -= gy * h; c -= gz * h; }
        x += D[0] * S[0]; y += D[1] * S[0]; z += D[2] * S[0]; if (ck && d.d > 0.07) ck[i * 4 + 2] = Math.max(ck[i * 4 + 2], Math.min(1, S[0] / k / d.d * 1.7 * Math.min(1, d.d / 0.13)) * (k > 0.5 ? 1 : 0));
      }
      if (tin) { var px = P.getX(i), py = P.getY(i), pz = P.getZ(i), up = 0.03 * Math.min(1, Math.hypot(x - px, y - py, z - pz) * 12); x += (px - x) * 0.1 + N.getX(i) * up; y += (py - y) * 0.1 + N.getY(i) * up; z += (pz - z) * 0.1 + N.getZ(i) * up; }      // the plate's printed sheet springs off its mount a little
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; if (on) { var l = Math.sqrt(a * a + b * b + c * c) || 1; on[i * 3] = a / l; on[i * 3 + 1] = b / l; on[i * 3 + 2] = c / l; }
    }
    var G = was ? o.geometry : new THREE.BufferGeometry();
    if (!was) { Object.keys(src.attributes).forEach(function (a2) { G.setAttribute(a2, src.attributes[a2]); }); G.setIndex(src.index); src.groups.forEach(function (r) { G.addGroup(r.start, r.count, r.materialIndex); }); G.boundingSphere = src.boundingSphere.clone(); G.boundingBox = src.boundingBox; Object.defineProperty(o.userData, "_flat", { value: src, enumerable: false, configurable: true, writable: true }); o.geometry = G; }
    G.setAttribute("position", new THREE.BufferAttribute(out, 3)); if (on) G.setAttribute("normal", new THREE.BufferAttribute(on, 3)); if (ck) G.setAttribute("mre", new THREE.BufferAttribute(ck, 4));
  }
  function apply(c) {
    var g = c.mesh, L = c.dents || [], k = c.dentK === undefined ? 1 : c.dentK, F = g.userData.fleet;
    parts(g, function (o) { bend(o, g, L, k); });
    // the printed sheet bends across its corners, the metal behind it a little differently: keep the number in front
    if (F && F.plateMats) F.plateMats.forEach(function (m) { var on = !!L.length; if (m.polygonOffset !== on) { m.polygonOffset = on; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -900; m.needsUpdate = true; } });
    if (F && F.paint.userData.dents) { var U = F.paint.userData.dents; for (var i = 0; i < U.length; i++) { var d = L[i]; U[i].set(d ? d.x + d.dx * d.d * k : 0, d ? d.y : -9, d ? d.z + d.dz * d.d * k : 0, d ? d.r * clamp(d.d * 9, 0.25, 0.9) * k : 0); } }
    if (c.city && c.city.look) c.city.look.dent = one(c);       // drawn many at a time (js/03ze-streetcars.js)
    Object.defineProperty(g.userData, "dented", { value: c, enumerable: false, configurable: true, writable: true });
  }
  // its full body was only just built (js/04e-indiafleet.js level): bent like the rest of it
  function fresh(g) { var c = g.userData.dented; if (c && c.dents && c.dents.length) apply(c); }
  function hit(c, wx, wy, wz, nx, nz, v) {
    if (!(v > 2.2) || c.sunk || LVS.Dents.off) return false; var m = c.mesh, y = m.rotation.y, s = Math.sin(y), k = Math.cos(y), Z = size(c), l = Math.hypot(nx, nz) || 1, dx = (nx * k - nz * s) / l, dz = (nx * s + nz * k) / l, X = wx - m.position.x, Q = wz - m.position.z;
    var x = clamp(X * k - Q * s, -Z.W, Z.W), z = clamp(X * s + Q * k, -Z.L / 2, Z.L / 2), L = c.dents || (c.dents = []), dep = clamp((v - 1.6) * 0.017, 0.012, 0.24) * (Z.bike ? 0.4 : Z.big ? 0.7 : 1), r = clamp(0.24 + v * 0.03, 0.26, 0.72) * (Z.bike ? 0.55 : Z.big ? 1.25 : 1);
    var h = wy !== null && wy !== undefined ? wy - m.position.y : Z.bike ? 0.55 : (Z.big ? 0.85 : 0.6) + (Math.random() - 0.4) * 0.24, near = null;
    if (c.dentK !== undefined && c.dentK < 1) { L.forEach(function (d) { d.d *= c.dentK; }); c.dentK = 1; }
    L.forEach(function (d) { if (Math.hypot(d.x - x, d.z - z) < r * 0.6 && d.dx * dx + d.dz * dz > 0.6) near = d; });
    if (near) { near.d = Math.min(Z.bike ? 0.12 : 0.32, Math.sqrt(near.d * near.d + dep * dep)); near.r = Math.max(near.r, r); }
    else { if (L.length >= MAX) { var w = 0; L.forEach(function (d, i) { if (d.d < L[w].d) w = i; }); L.splice(w, 1); } L.push({ x: x, y: h, z: z, dx: dx, dz: dz, d: dep, r: r, s: Math.random() * 6 }); }
    L.sort(function (a, b) { return b.d - a.d; }); c.damage = clamp((c.damage || 0) + v * v / (Z.big ? 2600 : 900), 0, 1); apply(c); return true;
  }
  function mend(c, k) { if (k <= 0) { c.dents = null; c.dentK = 1; c.damage = 0; } else c.dentK = k; apply(c); }
  function one(c) { var d = c && c.dents && c.dents[0]; return d ? [d.x, d.y, d.z, d.d * (c.dentK === undefined ? 1 : c.dentK)] : null; }
  function worth(c) { var n = 0; (c.dents || []).forEach(function (d) { n += d.d; }); return c.dents && c.dents.length ? Math.round((100 + n * 1100 + (c.damage || 0) * 400) * (size(c).bike ? 0.5 : size(c).big ? 1.6 : 1) / 50) * 50 : 0; }
  function power(c) { return c.damage > 0.45 ? 1 - (c.damage - 0.45) * 0.9 : 1; }

  /* ---------------- smoke from under a beaten bonnet ---------------- */
  function update(dt, st) {
    if (dt <= 0) return; var from = []; st.cars.concat(st.police || []).forEach(function (c) { if (c.damage > 0.6 && !c.sunk && c.mesh.parent && c.mesh.position.distanceTo(st.camera.position) < 60) from.push(c); });
    if (!from.length && !(smoke && smoke.n)) return;
    if (!smoke) {
      var cv = document.createElement("canvas"); cv.width = cv.height = 64; var x = cv.getContext("2d"), q = x.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, "rgba(255,255,255,0.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
      var t = new THREE.CanvasTexture(cv); smoke = { P: [], n: 0 }; for (var i = 0; i < 26; i++) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0x6b6b6e, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; sp.userData.noEdit = true; sp.raycast = function () {}; st.scene.add(sp); smoke.P.push({ o: sp, t: 9 }); }
    }
    from.forEach(function (c) { c.smokeT = (c.smokeT || 0) - dt; if (c.smokeT > 0) return; c.smokeT = 0.42 - c.damage * 0.25; var p = smoke.P.filter(function (q) { return q.t >= 2.2; })[0]; if (!p) return; var Z = size(c), y = c.mesh.rotation.y, f = Z.big ? -Z.L * 0.4 : Z.bike ? 0.1 : Z.L * 0.36, m = c.mesh.position; p.t = 0; p.o.position.set(m.x + Math.sin(y) * f + (Math.random() - 0.5) * 0.5, m.y + (Z.big ? 1.1 : 0.95), m.z + Math.cos(y) * f + (Math.random() - 0.5) * 0.5); });
    smoke.n = 0; smoke.P.forEach(function (p) { if (p.t >= 2.2) { p.o.visible = false; return; } smoke.n++; p.t += dt; var a = p.t / 2.2; p.o.visible = true; p.o.position.y += dt * (0.9 - a * 0.3); p.o.position.x += dt * 0.25; p.o.scale.setScalar(0.35 + a * 1.5); p.o.material.opacity = 0.5 * Math.min(1, p.t * 5) * (1 - a); });
  }
  return { hit: hit, mend: mend, refresh: apply, fresh: fresh, one: one, worth: worth, power: power, update: update, _push: push, _S: S, off: (function () { try { return localStorage.getItem("lvs-dents") === "0"; } catch (e) { return false; } })() };
})();
