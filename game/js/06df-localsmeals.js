/* =========================================================================
   LVS.LocalsMeals — 🍛 what the residents of the real places eat from
   Whoever sits down to eat (js/06dd-locals.js, act "eat") has a steel thali
   before them: on the table, in the lap on a sofa or the edge of a bed, or
   on a mat on the floor with the pots in the middle (js/06dc-localsnav.js
   finds room for it). It empties as they eat. The mat is rolled up some
   time after the last of them got up, when nobody sees it.
   One shape for each stage of a meal, shared by all; one draw an eater.
   Children and grown-ups eat the same.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.LocalsMeals = (function () {
  var on = [], mats = [], geo = {}, EATS = 25, BITES = 4;      // EATS: how long a meal takes, in seconds of the residents' clock

  /* ---------------- the shapes ---------------- */
  function made(key, draw) { if (!geo[key]) { var s = LVS.Daily.pen(); draw(s); geo[key] = LVS.Daily.bake(s); geo[key].userData.keep = true; } return geo[key]; }
  function bowl(s, x, y, z, r, h, k, full) { s.lat("steel", [[r * 0.7, 0], [r * 0.92, h * 0.35], [r, h], [r * 0.93, h], [r * 0.85, h * 0.4], [0, h * 0.12]], x, y, z, 1, 1, 14); if (full > 0.05) s.lat(k, [[r * 0.9, 0], [r * 0.5, 0.003], [0, 0.004]], x, y + h * (0.25 + 0.55 * full), z, 1, 1, 14); }
  // n: how much of it is eaten, 0 … 4 (nothing but the plate); bare: the table's own model brings the plate
  function thali(n, bare) {
    return made("t" + n + (bare ? "b" : ""), function (s) {
      var f = 1 - n / BITES, i, y = bare ? 0.004 : 0.006; if (!bare) s.lat("steel", [[0, 0], [0.13, 0], [0.142, 0.02], [0.146, 0.02], [0.134, 0.004], [0, 0.004]], 0, 0, 0, 1, 1, 26);
      if (!bare) { bowl(s, -0.075, y, 0.06, 0.036, 0.03, "yellow", f); bowl(s, 0.005, y, 0.09, 0.036, 0.03, "green", f); s.lat("steel", [[0.028, 0], [0.034, 0.1], [0.032, 0.1], [0.027, 0.01], [0, 0.01]], 0.2, 0, 0.06, 1, 1, 14); }
      else if (f) { s.ell("yellow", -0.045, y, 0.045, 0.034, 0.012 * (0.4 + f), 0.028).ell("green", 0.035, y, 0.05, 0.03, 0.016 * (0.4 + f), 0.026); }
      if (f) { s.ell("white", 0.055, y, bare ? -0.01 : 0.0, 0.052 * (0.45 + 0.55 * f), 0.034 * f + 0.006, 0.046 * (0.45 + 0.55 * f)); if (f > 0.3) s.ell("yellow", 0.055, y + 0.03 * f, 0, 0.026, 0.01, 0.024); s.ell("tomato", -0.005, y, 0.005, 0.011, 0.007, 0.011); }
      for (i = 0; i < Math.ceil(f * 3); i++) s.lat("bread", [[0, 0], [0.05, 0], [0.052, 0.003], [0, 0.005]], -0.045 + i * 0.006, y + i * 0.005, -0.05 + i * 0.004, 1, 1, 16);
      if (f > 0.7) s.ell("dark", -0.06, y + 0.017, -0.055, 0.008, 0.002, 0.006).ell("dark", -0.025, y + 0.017, -0.03, 0.007, 0.002, 0.009);      // (where the griddle browned it)
      if (!f && !bare) s.ell("yellow", 0.04, y, 0, 0.018, 0.002, 0.012).ell("yellow", -0.02, y, -0.04, 0.01, 0.002, 0.014);
    });
  }
  // a woven mat, w along the rows, d across them, and the pots they serve themselves from at (0, v)
  function mat(w, d, v, n) {
    return made("m" + w.toFixed(1) + "x" + d.toFixed(1) + "n" + n, function (s) {
      var C = [["straw", "maroon"], ["straw", "green"], ["cream", "navy"]][n % 3], i, m = Math.round(d / 0.11); if (!LVS.Sacred.mats()[C[0]]) C[0] = "cream";
      for (i = 0; i < m; i++) s.box(i === 1 || i === m - 2 || i > 2 && i < m - 3 && i % 5 === 2 ? C[1] : C[0], 0, 0.006, -d / 2 + (i + 0.5) * d / m, w, 0.006 + (i % 2) * 0.002, d / m);
      bowl(s, -0.24, 0.01, v, 0.1, 0.1, "yellow", 0.7); bowl(s, 0.02, 0.01, v + 0.02, 0.095, 0.08, "green", 0.6); bowl(s, 0.26, 0.01, v, 0.1, 0.085, "white", 0.9); s.ell("white", 0.26, 0.075, v, 0.082, 0.035, 0.082).tube("steel", [[-0.2, 0.08, v], [-0.12, 0.17, v + 0.03]], [0.006, 0.007], 3, 5);
    });
  }
  function mesh(g, name) { var m = new THREE.Mesh(g, LVS.Daily.paint()); m.name = name; m.receiveShadow = true; m.userData.noEdit = true; return m; }

  /* ---------------- on the table, in the lap, on the floor ---------------- */
  function eats(R) { return R.act === "eat" && R.state === "stay" && !R.hidden && !!R.rec && !!R.seatH && !!R.pose && !!(R.T && R.T.spot && R.T.spot.food); }
  // where the plate stands before somebody who sits like this
  function place(s, y, tall) { var f = s.food, e = f === "floor" ? 0.62 : f === "table" ? 0.26 : 0.2 * tall; return { x: s.x + Math.sin(s.yaw) * e, z: s.z + Math.cos(s.yaw) * e, y: y + (f === "floor" ? 0.02 : f === "table" ? s.top : s.seat + 0.122 * tall) }; }
  function off(m) { if (m && m.parent) m.parent.remove(m); }
  function update(L, st, now) {
    var i, q, R, s, T = st.elapsed;
    for (i = 0; i < L.length; i++) { R = L[i]; if (!eats(R) || R.meal && R.meal.spot === R.T.spot) continue; if (R.meal) end(R.meal); s = R.T.spot; R.meal = { R: R, spot: s, t0: now - (st.elapsed - (R.seenT || 0) > 2 ? (R.seed % 9) : 0), n: -1, mesh: null, y: R.floorY }; on.push(R.meal); }      // (nobody saw them begin: some way into it)
    for (i = on.length - 1; i >= 0; i--) {
      q = on[i]; R = q.R; if (R.meal !== q || !eats(R) || R.T.spot !== q.spot) { end(q); on.splice(i, 1); continue; }
      var n = Math.max(0, Math.min(BITES, Math.floor((now - q.t0) / EATS * BITES))), bare = q.spot.food === "table"; if (n !== q.n) { q.n = n; if (!q.mesh) { q.mesh = mesh(thali(n, bare), "thali"); } else q.mesh.geometry = thali(n, bare); }
      var P = LVS.Population, at = place(q.spot, R.floorY, P.KINDS[P.formOf(R)].h * R.height); q.mesh.position.set(at.x, at.y, at.z); q.mesh.rotation.y = q.spot.yaw + Math.PI; q.mesh.visible = R.played || R.lod === "body" && R.vis !== false || R.lod === "stand"; if (q.mesh.parent !== st.scene) st.scene.add(q.mesh);
      if (q.spot.mat) spread(q.spot.mat, R, T, st);
    }
    for (i = mats.length - 1; i >= 0; i--) { q = mats[i]; var B = LVS.Locals._().recs[q.rec]; q.mesh.visible = !!B && LVS.Interiors.isLive(B); if (T - q.t > 6 && (T - q.t > 90 || !LVS.Locals._sight(q) || !q.mesh.visible)) { off(q.mesh); mats.splice(i, 1); } }
  }
  function spread(M, R, T, st) {
    var q = mats.filter(function (e) { return e.M === M; })[0]; if (q) { q.t = T; return; } q = { M: M, t: T, x: M.x, z: M.z, y: R.floorY, floorY: R.floorY, rec: R.rec, k: R.k, height: 0.3, kind: "man", hidden: false }; q.mesh = mesh(mat(M.w, M.d, M.v, R.family.members[0].seed % 3), "meal-mat"); q.mesh.position.set(M.x, R.floorY + 0.004, M.z); q.mesh.rotation.y = M.yaw; st.scene.add(q.mesh); mats.push(q);
  }
  function end(q) { off(q.mesh); if (q.R.meal === q) q.R.meal = null; }
  function clear() { on.forEach(end); on = []; mats.forEach(function (q) { off(q.mesh); }); mats = []; }
  return { update: update, clear: clear, eats: eats, _on: function () { return on; }, _mats: function () { return mats; } };
})();
