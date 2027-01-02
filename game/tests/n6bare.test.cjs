/* LVS.N6Bare (js/06cb-n6bare.js): which parts of the six grown-ups come off with 🧍 Bare body on
   (their clothes, shoes and jewellery) and which stay (the body, the face's parts, hair, beard,
   keepOn), checked against every part of their game, phone near and far files; and that the
   setting is off unless turned on, and never goes into a copy for the city's people.
   Run with: node tests/n6bare.test.cjs (from the game/ folder) */
"use strict";
var fs = require("fs"), path = require("path");
var store = {};
global.window = global; global.LVS = {};
global.localStorage = { getItem: function (k) { return store.hasOwnProperty(k) ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
eval(fs.readFileSync(path.join(__dirname, "..", "js", "06cb-n6bare.js"), "utf8"));
var N = LVS.N6Bare, fails = 0, DIR = path.join(__dirname, "..", "assets", "people", "n6");
function ok(label, cond, info) { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + label + (cond || info === undefined ? "" : "\n     " + JSON.stringify(info))); }
// the parts of a .glb: node name → its materials' names
function parts(f) {
  var b = fs.readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + len).toString()), out = {};
  (j.nodes || []).forEach(function (n) { if (n.mesh === undefined) return; out[n.name] = j.meshes[n.mesh].primitives.map(function (p) { return p.material !== undefined ? j.materials[p.material].name : ""; }); });
  return out;
}
var FILES = { wteal: "Teal", wsaree: "Saree", wanarkali: "Anarkali", mpagri: "Pagri", mkurta: "Kurta", mleather: "Leather" };
// what the wardrobe's dressing never is: the skin of the body (Skin and the anatomy's materials) — a part with it is the body
var SKIN = /^(Skin|SkinGenital|SkinGroin|SkinAnus|mouth_dark|scalp_hair|face_parts)$/;
var CLOTHY = /^(Cloth_|Jewel_|Gold_Jewellery|Watch_|Bindi_|OC_Acc_)/;
// the cast's keepOn (js/06c-cast.js DEFS), read from the file
var cast = fs.readFileSync(path.join(__dirname, "..", "js", "06c-cast.js"), "utf8"), keepOn = {};
Object.keys(FILES).forEach(function (id) { var m = new RegExp('id: "' + id + '"[^\\n]*\\n[^\\n]*keepOn: \\[([^\\]]*)\\]').exec(cast); keepOn[id] = m ? m[1].split(",").map(function (s) { return s.trim().replace(/"/g, ""); }) : []; });

Object.keys(FILES).forEach(function (id) {
  var nm = FILES[id];
  ["N6_" + nm + "_game.glb", "phone/N6_" + nm + "_near.glb", "phone/N6_" + nm + "_far.glb"].forEach(function (f) {
    var P = parts(path.join(DIR, f)), names = Object.keys(P), unknown = [], bodyOff = [], clothOn = [];
    names.forEach(function (n) {
      var r = N.role(id, n, false), mats = P[n];
      if (r === null) unknown.push(n);
      if (r === "hide" && mats.some(function (q) { return SKIN.test(q); })) bodyOff.push(n);
      if ((r === "keep") && mats.every(function (q) { return CLOTHY.test(q); })) clothOn.push(n);
    });
    ok(id + " " + f + ": every part is known", !unknown.length, unknown);
    ok(id + " " + f + ": nothing of the skin comes off", !bodyOff.length, bodyOff);
    ok(id + " " + f + ": no clothes, shoes or jewellery stay on (but keepOn)", !clothOn.length, clothOn);
    ok(id + " " + f + ": every part that comes off is in it", N.HIDE[id].every(function (n) { return names.indexOf(n) >= 0; }), N.HIDE[id].filter(function (n) { return names.indexOf(n) < 0; }));
    ok(id + " " + f + ": the body stays", N.role(id, "model") === "keep" && names.indexOf("model") >= 0);
  });
  ok(id + ": its keepOn (js/06c-cast.js) stays on", keepOn[id].every(function (n) { return N.role(id, n) === "keepOn"; }) && (N.KEEP_ON[id] || []).join() === keepOn[id].join(), [keepOn[id], N.KEEP_ON[id]]);
  ok(id + ": a phone file's body piece is the body", N.role(id, "anything", true) === "piece");
  ok(id + ": off at first", N.on(id) === false);
});
// the garments the city's people wear in colours (js/06df-n6colours.js) are all clothes: off, or keepOn
var preset = JSON.parse(fs.readFileSync(path.join(DIR, "N6_citizens_preset.json"), "utf8")).garment_colours;
Object.keys(FILES).forEach(function (id) {
  var gc = preset["cast:" + id], ps = gc ? (Array.isArray(gc.pieces) ? gc.pieces.map(function (p) { return p.piece || p.name; }) : Object.keys(gc.pieces || {})) : [];
  var bad = ps.filter(function (p) { var r = N.role(id, p); return r !== "hide" && r !== "keepOn"; });
  ok(id + ": its coloured garments are all clothes", !bad.length, bad);
});
// as the game loads them: a part in several materials is several meshes, "<name>_1", "_2" …
ok("a part in several materials: each of its meshes as the part", N.role("wteal", "Top_Teal_Tunic_2") === "hide" && N.role("wteal", "model_3") === "keep" && N.role("mkurta", "Acc_Gandhi_Topi_Cap_1") === "keepOn" && N.role("mleather", "Jeans_Black_Lining_1") === "hide" && N.role("wteal", "Top_Teal_Tunic_x") === null);
ok("a name the file uses twice, numbered by the loader", N.role("wanarkali", "Dress_Anarkali_Crimson001") === "hide" && N.role("wanarkali", "Dress_Anarkali_Crimson001_1") === "hide" && N.role("mpagri", "Hair_Short001_2") === "keep" && N.role("wanarkali", "Hair_Long_Open.001") === "keep" && N.role("wteal", "Jeans_Blue7") === null);
ok("not one of the six: nothing", N.role("naina", "model") === null && N.known("naina") === false && N.on("naina") === false && N.save("naina", true) === false);
// the setting and what it marks
N.save("wteal", true);
ok("saved as lvs-cast-bare-<id>", store["lvs-cast-bare-wteal"] === "1" && N.on("wteal") === true);
var src = { userData: { charId: "wteal" } };
N.mark(src, { id: "wteal", note: "teal tunic & jeans" });
ok("marked bare: a base body with its first outfit", src.userData.baseBody === true && src.userData.n6Bare === "wteal" && src.userData.defaultOutfit === "Street denim" && !src.userData.wardrobeOf);
var own = N.ownOutfit("wteal");
ok("\"Own clothes\": one outfit, no pieces made, theirs", own === N.ownOutfit("wteal") && own.ownClothes === "wteal" && own.pieces.length === 0 && own.name === "Own clothes");
var cp = Object.assign({}, src.userData); N.unmark(cp);
ok("a copy for the city's people: nothing of it", !cp.baseBody && !cp.n6Bare && !cp.defaultOutfit && !cp.wardrobeOf && cp.charId === "wteal");
var m = { userData: { charId: "mpagri" } }; N.save("mpagri", true); N.mark(m, { id: "mpagri" });
ok("a man: the Male's wardrobe", m.userData.wardrobeOf === "male" && m.userData.defaultOutfit === "Kurta pyjama");
N.save("wteal", false); N.mark(src, { id: "wteal" });
ok("off again: as before", !src.userData.baseBody && !src.userData.n6Bare && N.on("wteal") === false && store["lvs-cast-bare-wteal"] === undefined);
// the rig: parts off and back (no three.js: plain objects)
function mesh(name, piece) { return { visible: true, material: { userData: piece ? { lvsPiece: 1 } : {} }, userData: { meshName: name } }; }
var rig = { _n6Bare: "mpagri", _outfit: { name: "Kurta pyjama", pieces: [{}] }, skinnedMeshes: [mesh("model"), mesh("model", true), mesh("Kurta_Beige"), mesh("Dhoti_Beige"), mesh("Chappal_Leather"), mesh("Acc_Pagri_Beige"), mesh("Beard_Full"), mesh("Hair_Short")] };
var fit = []; LVS.Inventory = { fitKeys: function (r, bare) { fit.push(bare); } };
N.sync(rig);
var vis = function () { return rig.skinnedMeshes.map(function (q) { return q.visible ? 1 : 0; }).join(""); };
ok("bare in the wardrobe's clothes: theirs off, the pagri, beard, hair and body on, Outfit_Fit off", vis() === "11000111" && fit[fit.length - 1] === true, vis());
rig.skinnedMeshes[5].visible = false; N.sync(rig);
ok("the pagri: locked on while bare", rig.skinnedMeshes[5].visible === true && N.keepsOn(rig, rig.skinnedMeshes[5]) && !N.keepsOn(rig, rig.skinnedMeshes[2]));
ok("keepsOff: their kurta, not the pagri", N.keepsOff(rig, rig.skinnedMeshes[2]) && !N.keepsOff(rig, rig.skinnedMeshes[5]) && !N.keepsOff(rig, rig.skinnedMeshes[1]));
rig._outfit = N.ownOutfit("mpagri"); N.sync(rig);
ok("\"Own clothes\": theirs back, Outfit_Fit at its rest", vis() === "11111111" && fit[fit.length - 1] === false, vis());
ok("keepsOff nothing in their own clothes", !N.keepsOff(rig, rig.skinnedMeshes[2]));
rig._outfit = null; N.sync(rig); N.clear(rig);
ok("bare off: everything back, the fit at its rest", vis() === "11111111" && !rig._n6Bare && fit[fit.length - 1] === false, vis());
console.log(fails ? "\n" + fails + " FAILED" : "\nall passed");
process.exit(fails ? 1 : 0);
