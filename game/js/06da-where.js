/* =========================================================================
   LVS.Where — 📍 which room or building somebody is in, asked one way for
   the home district and for the real places
   At home the answer is a building of js/03b-city.js, or null out of doors:
   exactly LVS.City.buildingAt(x, z). In a real place with residents of its
   own (js/06dd-locals.js) it is a TOKEN: a plain object that stays the same
   for the same flat, shop or hall as long as the game runs, or null out of
   doors. Never compare buildings by hand:

     place()     are you in a real place with residents of its own?
     of(X)       X: a resident, "player", or { x, y, z } → token | building | null
     home(R)     is R at home? (of(R) is R.family.home.building)
     same(A, B)  both in the same room or building (or both out of doors) and,
                 in a real place, on the same storey: heights less than TALL apart
     open(A, B)  nothing between them they couldn't talk or reach through: always true at home (each module has its own test
                 there); in a real place the same storey, no wall of an open building and no closed building in between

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
  function high(q) { return q.y !== undefined ? q.y : q.mesh ? q.mesh.position.y : 0; }      // (a passer-by's height is their body's)
  function of(X) {
    if (!X) return null;
    if (X.loc) return X.played ? LVS.Locals.roomOf(X.x, X.y, X.z) : X.inside;
    var q = at(X);
    if (place() && !(X.family && !X.played)) return LVS.Locals.roomOf(q.x, high(q), q.z);      // (someone of home stays at home)
    return LVS.City && LVS.City.buildingAt ? LVS.City.buildingAt(q.x, q.z) : null;
  }
  function home(R) { return !!R && of(R) === R.family.home.building; }
  function level(A, B) { return !place() || Math.abs(high(at(A)) - high(at(B))) < TALL; }
  function same(A, B) { return of(A) === of(B) && level(A, B); }
  function solid(b) { return !!b.rings && !(b.rec && LVS.Interiors.isLive(b.rec)); }
  function open(A, B) {
    if (!place()) return true; if (!level(A, B)) return false;
    var a = at(A), b = at(B), y = Math.max(high(a), high(b)) + 1.2;      // (over a table; somebody lying down has their height in y)
    return LVS.Interiors.clear(a.x, y, a.z, b.x, y, b.z) >= 1 && !LVS.Physics.segBlocked(a.x, a.z, b.x, b.z, 0, solid);
  }
  return { place: place, of: of, home: home, same: same, level: level, open: open, TALL: TALL };
})();
