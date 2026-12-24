/* =========================================================================
   LVS.LocalsNav — 🧭 the ways of the residents of the real places: along
   the footpaths, up the stairs, through a flat, across a shop
   No THREE and no DOM here, so it runs in Node too (tests/localsnav.test.cjs).
   What each function gives is written in the contract at the top of
   js/06dd-locals.js. THIS IS A STAND-IN: every way is "not known yet" (null),
   and a person without a way stays out of sight, which is always allowed.
   ========================================================================= */
"use strict";
var LVS = globalThis.LVS || (globalThis.LVS = {});

LVS.LocalsNav = (function () {
  function street() { return false; }             // the footpaths of a place, from its ways file
  function route() { return null; }               // from door to door, or from a point
  function length() { return null; }              // metres of somebody's usual way, measured beforehand
  function storey() { return null; }              // a planned storey: rooms, beds, tables
  function floor() { return null; }               // any other floor: from the walls standing there now
  function stairs() { return null; }              // from one storey to another
  function match() { return {}; }                 // which family has which flat
  return { street: street, route: route, length: length, storey: storey, floor: floor, stairs: stairs, match: match };
})();
