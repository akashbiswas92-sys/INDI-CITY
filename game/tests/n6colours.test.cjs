/* LVS.N6Colours (js/06df-n6colours.js): which colour each garment of the six grown-ups' bodies
   gets on a person, from assets/people/n6/N6_citizens_preset.json garment_colours, and that every
   pick has its picture in assets/people/n6/colours.
   Run with: node tests/n6colours.test.cjs (from the game/ folder) */
"use strict";
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
/* eslint-disable no-eval */
eval(fs.readFileSync(path.join(__dirname, "..", "js", "06df-n6colours.js"), "utf8"));
var N6 = path.join(__dirname, "..", "assets", "people", "n6");
var preset = JSON.parse(fs.readFileSync(path.join(N6, "N6_citizens_preset.json"), "utf8")).garment_colours;
var cols = JSON.parse(fs.readFileSync(path.join(N6, "colours", "N6_colour_variants.json"), "utf8")).characters;
var C = LVS.N6Colours, fails = 0;
function ok(label, cond, info) { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (cond || info === undefined ? "" : "\n     " + JSON.stringify(info))); }
function piecesOf(gc) { var P = {}; (Array.isArray(gc.pieces) ? gc.pieces : Object.keys(gc.pieces).map(function (k) { return Object.assign({ piece: k }, gc.pieces[k]); })).forEach(function (p) { P[p.piece || p.name] = p; }); return P; }
var N = 6000, CASTS = ["wteal", "wsaree", "wanarkali", "mpagri", "mkurta", "mleather"];
var all = {};
CASTS.forEach(function (c) {
  var gc = preset["cast:" + c], P = piecesOf(gc), ch = Object.keys(cols).map(function (k) { return cols[k]; }).filter(function (x) { return x.cast_id === "cast:" + c; })[0];
  ok(c + ": in both files", !!gc && !!ch);
  var runs = [], bad = [], missing = [], combos = {};
  for (var i = 0; i < N; i++) {
    var pk = C._picks(gc, i + "|" + c); runs.push(pk);
    combos[JSON.stringify(pk)] = 1;
    Object.keys(P).forEach(function (p) { if (P[p].variants.map(function (v) { return v.name; }).indexOf(pk[p]) < 0) bad.push([p, pk[p]]); });
    Object.keys(ch.materials).forEach(function (m) {
      var f = C._fileFor(ch, m, pk);
      if (!f) missing.push([m, pk]);
      else if (f !== "builtin" && !fs.existsSync(path.join(N6, "colours", f))) missing.push([m, f]);
    });
  }
  all[c] = runs;
  ok(c + ": every piece gets one of its own colours", bad.length === 0, bad.slice(0, 3));
  ok(c + ": every garment material has its picture (or keeps its own)", missing.length === 0, missing.slice(0, 3));
  ok(c + ": the same person, the same colours", JSON.stringify(C._picks(gc, "17|" + c)) === JSON.stringify(runs[17]));
  ok(c + ": people differ (" + Object.keys(combos).length + " outfits in " + N + ")", Object.keys(combos).length > 20);
  // the lead piece (or the first of the order) by its weights
  var lead = gc.lead || (gc.match && gc.match.order[0]) || Object.keys(P)[0], n = {}, tot = 0;
  P[lead].variants.forEach(function (v) { tot += v.weight || 1; });
  runs.forEach(function (pk) { n[pk[lead]] = (n[pk[lead]] || 0) + 1; });
  var off = P[lead].variants.map(function (v) { return [v.name, Math.abs((n[v.name] || 0) / N - (v.weight || 1) / tot)]; }).filter(function (x) { return x[1] > 0.025; });
  ok(c + ": " + lead + " by its weights", off.length === 0, off);
  // every other colour shows up
  Object.keys(P).forEach(function (p) {
    var seen = {}; runs.forEach(function (pk) { seen[pk[p]] = 1; });
    var never = P[p].variants.filter(function (v) { return !seen[v.name]; }).map(function (v) { return v.name; });
    ok(c + ": every colour of " + p + " is worn by someone", never.length === 0, never);
  });
});
// the rules of what goes with what
var comboBad = [];
all.wteal.forEach(function (pk) { var w = preset["cast:wteal"].combos_by_tunic[pk.Top_Teal_Tunic]; if (!(w.Jeans_Blue[pk.Jeans_Blue] > 0) || !(w.Shoes_Flats[pk.Shoes_Flats] > 0)) comboBad.push(pk); });
ok("Teal: jeans and shoes as listed for the tunic's colour (never khaki with mustard)", comboBad.length === 0 && !all.wteal.some(function (pk) { return pk.Top_Teal_Tunic === "mustard" && pk.Jeans_Blue === "khaki"; }), comboBad.slice(0, 2));
comboBad = [];
all.wsaree.forEach(function (pk) { var w = preset["cast:wsaree"].matches["Saree_Crimson_Silk->Sandals_Gold"][pk.Saree_Crimson_Silk]; if (!(w[pk.Sandals_Gold] > 0)) comboBad.push(pk); });
ok("Saree: sandals as listed for the saree's colour", comboBad.length === 0, comboBad.slice(0, 2));
var M = preset["cast:mpagri"].match;
comboBad = all.mpagri.filter(function (pk) {
  return M.Dhoti_Beige_with_Kurta[pk.Kurta_Beige].indexOf(pk.Dhoti_Beige) < 0 || M.Acc_Pagri_Beige_with_Kurta[pk.Kurta_Beige].indexOf(pk.Acc_Pagri_Beige) < 0 ||
    (pk.Dhoti_Beige === "saffron" && pk.Acc_Pagri_Beige === "saffron");
});
ok("Pagri: dhoti and pagri allowed with the kurta, no saffron pagri on a saffron dhoti", comboBad.length === 0, comboBad.slice(0, 2));
ok("Leather: the lining as the trousers", all.mleather.every(function (pk) { return pk.Jeans_Black_Lining === pk.Jeans_Black; }));
comboBad = all.mkurta.filter(function (pk) { var w = preset["cast:mkurta"].combos_by_kurta[pk.Kurta_White]; return !(w.Dhoti_White[pk.Dhoti_White] > 0) || !(w.Acc_Gandhi_Topi_Cap[pk.Acc_Gandhi_Topi_Cap] > 0); });
ok("Kurta: dhoti and topi as listed for the kurta's colour", comboBad.length === 0, comboBad.slice(0, 2));
ok("the tiles of one piece (Kurta_Beige_T1..T4) wear the same colour", (function () {
  var ch = Object.keys(cols).map(function (k) { return cols[k]; }).filter(function (x) { return x.cast_id === "cast:mpagri"; })[0];
  return all.mpagri.slice(0, 300).every(function (pk) {
    var f = [1, 2, 3, 4].map(function (t) { return C._fileFor(ch, "Cloth_Kurta_Beige_T" + t, pk); });
    return f.every(function (x) { return x === "builtin"; }) || f.every(function (x, t) { return x === "far/Pagri/Kurta_Beige__" + pk.Kurta_Beige + "_T" + (t + 1) + ".webp"; });
  });
})());
ok("not one of their garments: nothing", C._fileFor(cols.Teal, "Skin", { Jeans_Blue: "black" }) === null && C._fileFor(cols.Teal, "Cloth_Tunic_Trim", {}) === null);
if (fails) { console.log(fails + " FAILED"); process.exit(1); }
console.log("ALL PASS");
