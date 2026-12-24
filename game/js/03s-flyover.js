/* Leonida: Vice Sunset — the elevated corridor over the seafront road.
   Like the metro viaducts over Indian city roads: a pale concrete deck (a
   U-girder with parapet walls) on hammerhead piers standing in the road's
   centre divider, about ten metres up, so buses and trucks pass under it.
   The divider's kerbs (js/03yd-bayfront.js) and a band on every pier are
   painted black and yellow, and the deck carries a line of lamps.
   The piers are solid (colliders); the deck itself is out of reach.
   Builds itself once the city road is in (js/03-world.js). */
"use strict";
window.LVS = window.LVS || {};
LVS.Flyover = (function () {
  var built = false;
  var Y = 10.2, DW = 9.2, Z0 = -190, Z1 = 190;          // deck soffit height, deck width, ends

  function build(st) {
    if (built) return; built = true;
    var scene = st.scene, PH = LVS.Physics;
    var g = new THREE.Group(); g.name = "flyover";
    // poured concrete weathered by the monsoon (js/03yd-bayfront.js): one mesh of deck and piers, the piers' dark feet
    var BF = LVS.Bayfront, K = new BF.Kit(), C = 0x9c958a, D = 0x8a8379, hw = DW / 2, zs = [];
    for (var s = Z0; s < Z1 - 0.1; s += 20) zs.push([s, Math.min(Z1, s + 20)]);
    var rgb = function (hex) { var c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, cW = rgb(C), cD = rgb(D), under = [0.26, 0.25, 0.23];
    // the girder's section, from the parapet's lip round under the belly: [x, y] going down the right side
    var P = [[hw - 0.35, Y + 1.1], [hw - 0.35, Y + 2.6], [hw, Y + 2.6], [hw, Y + 1.0], [hw + 0.12, Y + 0.95], [hw + 0.12, Y + 0.72], [hw - 0.3, Y + 0.6], [2.5, Y - 0.1], [2.3, Y - 0.75], [0, Y - 0.75]];
    zs.forEach(function (e) {
      for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], c = i >= 5 ? under : i === 3 ? cD : cW; K.quad([a[0], a[1], e[1]], [b[0], b[1], e[1]], [b[0], b[1], e[0]], [a[0], a[1], e[0]], c, 1); K.quad([-a[0], a[1], e[0]], [-b[0], b[1], e[0]], [-b[0], b[1], e[1]], [-a[0], a[1], e[1]], c, 1); }
      K.quad([-hw, Y + 1.1, e[1]], [hw, Y + 1.1, e[1]], [hw, Y + 1.1, e[0]], [-hw, Y + 1.1, e[0]], cD, 1);
      [-1, 1].forEach(function (sd) { K.box(sd * hw - 0.04, sd * hw + 0.04, Y + 0.95, Y + 2.6, e[0] - 0.04, e[0] + 0.04, 0x4a463f, 1, sd > 0 ? "+x" : "-x"); });       // the joints between its segments
    });
    [[Z0, -1], [Z1, 1]].forEach(function (e) { for (var i = 3; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], q = [[-a[0], a[1], e[0]], [a[0], a[1], e[0]], [b[0], b[1], e[0]], [-b[0], b[1], e[0]]]; if (e[1] > 0) q.reverse(); K.quad(q[0], q[1], q[2], q[3], cD, 1); } });
    // piers: in the divider between the crossings (every 20 m: z ≡ 10 or 30 mod 40), corners cut, the hammerhead tapering out of the column
    var S = [[0.62, 0.55], [0.62, -0.55], [0.4, -0.8], [-0.4, -0.8], [-0.62, -0.55], [-0.62, 0.55], [-0.4, 0.8], [0.4, 0.8]], H = [[0, 1, 1], [1.4, 1, 1], [Y - 3.2, 1, 1], [Y - 2.0, 1.9, 1.08], [Y - 0.75, 3.9, 1.2]];
    for (var z = -170; z <= 170; z += 20) {
      for (var h = 0; h < H.length - 1; h++) for (var k = 0; k < 8; k++) { var u = S[k], v = S[(k + 1) % 8], A = H[h], B = H[h + 1], c = h === 0 ? [cD[0] * 0.8, cD[1] * 0.8, cD[2] * 0.8] : h > 2 ? [cD[0] * 0.7, cD[1] * 0.7, cD[2] * 0.7] : cW; K.quad([u[0] * A[1], A[0], z + u[1] * A[2]], [v[0] * A[1], A[0], z + v[1] * A[2]], [v[0] * B[1], B[0], z + v[1] * B[2]], [u[0] * B[1], B[0], z + u[1] * B[2]], c, 1); }
      K.box(-0.635, 0.635, 0.4, 0.75, z - 0.56, z + 0.56, 0xb98a1c, 1, "+x-x"); K.box(-0.41, 0.41, 0.4, 0.75, z - 0.815, z + 0.815, 0x1d1c1b, 1, "+z-z");        // the painted warning band
      PH.addBox(0, z, 1.4, 1.8);
    }
    // lamps along the deck's edge
    for (var lz = Z0 + 20; lz < Z1; lz += 40) [-1, 1].forEach(function (sd) { K.tube([[sd * (hw - 0.17), Y + 2.6, lz, 0.075], [sd * (hw - 0.17), Y + 6.4, lz, 0.055], [sd * (hw - 0.5), Y + 6.75, lz, 0.05], [sd * (hw - 1.1), Y + 6.8, lz, 0.045]], 6, 0x6f7678, 3); K.box(sd * (hw - 1.3) - 0.35, sd * (hw - 1.3) + 0.35, Y + 6.72, Y + 6.82, lz - 0.13, lz + 0.13, 0x7d8384, 3); K.box(sd * (hw - 1.3) - 0.3, sd * (hw - 1.3) + 0.3, Y + 6.70, Y + 6.72, lz - 0.1, lz + 0.1, 0xffffff, 4, "-y"); });
    var m = new THREE.Mesh(K.geo(), BF.mat()); m.castShadow = true; m.receiveShadow = true; m.userData.noEdit = true; g.add(m);
    scene.add(g);
  }

  (function boot() {
    var st = LVS.State && LVS.State.state;
    if (st && st.scene && st.worldRefs && st.worldRefs.road && LVS.Physics) { try { build(st); } catch (e) { if (window.console) console.warn("Flyover:", e.message); } return; }
    setTimeout(boot, 700);
  })();

  return { build: build, height: function () { return Y; } };
})();
