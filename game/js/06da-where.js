/* =========================================================================
   LVS.Where — 📍 which room or building somebody is in, asked one way for
   the home district and for the real places
   At home the answer is a building of js/03b-city.js, or null out of doors:
   exactly LVS.City.buildingAt(x, z). In a real place with residents of its
   own (js/06dd-locals.js) it is a TOKEN: a plain object that stays the same
   for the same flat, shop or hall as long as the game runs, or null out of
   doors. Never compare buildings by hand:

     of(X)       X: a resident, "player", or { x, y, z } → token | building | null
     home(R)     is R at home? (of(R) is R.family.home.building)
     same(A, B)  both in the same room or building (or both out of doors) and,
                 in a real place, on the same storey: heights less than TALL apart

   Everybody's lv stays 0 in a real place, whatever the storey. What tells
   storeys apart is the token and the height.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Where = (function () {
  var TALL = 1.6;
  function place() { return !!(LVS.Locals && LVS.Locals.present()); }
  function at(X) {
    if (X !== "player") return X;
    var p = LVS.State.state.player, c = p.inVehicle && p.inVehicle.mesh; return c ? c.position : p;
  }
  function of(X) {
    if (!X) return null;
    if (X.loc) return X.played ? LVS.Locals.roomOf(X.x, X.y, X.z) : X.inside;
    var q = at(X);
    if (place()) return LVS.Locals.roomOf(q.x, q.y || 0, q.z);
    return LVS.City && LVS.City.buildingAt ? LVS.City.buildingAt(q.x, q.z) : null;
  }
  function home(R) { return !!R && of(R) === R.family.home.building; }
  function level(A, B) { return !place() || Math.abs((at(A).y || 0) - (at(B).y || 0)) < TALL; }
  function same(A, B) { return of(A) === of(B) && level(A, B); }
  return { of: of, home: home, same: same, level: level, TALL: TALL };
})();
