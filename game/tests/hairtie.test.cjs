/* 🎀 LVS.HairPhysics (js/05g-hairstudio.js): a hair accessory rides on the hair that swings. A made-up
   ponytail (a tube of hair hanging from the head bone, one guide chain of 6 points as the hair physics
   makes them) swung about its root; a tie round it 12 cm down follows it (place and turn) as it is
   drawn, the ✋ Adjust inside its own matrix left alone; a clip (a box, not a ring) and a band on the
   scalp keep to the head; the drawing hooks come off and leave the mesh as it was.
   In the game: the same, measured on Zara's own ponytail and tie (title page, Playwright).
   Run with: node tests/hairtie.test.cjs (from the game/ folder) */
"use strict";
process.noDeprecation = true;
var fs = require("fs"), path = require("path");
global.window = global; global.LVS = {};
global.THREE = require("three");
global.localStorage = { getItem: function () { return null; }, setItem: function () {} };
global.document = { createElement: function () { return { style: {}, addEventListener: function () {} }; }, addEventListener: function () {}, body: { appendChild: function () {} } };
eval(fs.readFileSync(path.join(__dirname, "..", "js", "05g-hairstudio.js"), "utf8"));
var T = THREE, H = LVS.HairPhysics._acc, fails = 0, checks = 0;
function ok(name, c, x) { checks++; if (!c) fails++; console.log((c ? "PASS " : "FAIL ") + name + (x === undefined ? "" : "  " + JSON.stringify(x))); }
var r1 = function (x) { return Math.round(x * 10) / 10; };

// the head bone (bind = identity), a body turned and moved in the world
var root = new T.Group(), head = new T.Bone(); root.add(head);
root.position.set(3, 0.2, -2); root.rotation.y = 0.7; head.position.set(0, 1.5, 0);
root.updateMatrixWorld(true);
var rig = { root: root, skeleton: { bones: [head], boneInverses: [new T.Matrix4()] } };
// (bind space: the head bone's own space, the head at the origin)

// the ponytail: a tube (r 1.5 cm) from the back of the head (0, 0, -0.1) down to 30 cm, a chain of 6 guides
var NODES = 6, LEN = 0.3, P = [], G = [], W = [], D = [];
for (var i = 0; i <= 120; i++) for (var a = 0; a < 16; a++) {
  var t = i / 120, y = -t * LEN, ang = a / 16 * Math.PI * 2;
  P.push(0.015 * Math.cos(ang), y, -0.1 + 0.015 * Math.sin(ang));
  var u = t * (NODES - 1), j = Math.min(NODES - 2, Math.floor(u)), f = u - j;
  G.push(j, j + 1, 0, 0); W.push(1 - f, f, 0, 0); D.push(t * LEN);
}
var nv = P.length / 3, geo = { attributes: { aHairG: new T.BufferAttribute(new Float32Array(G), 4), aHairW: new T.BufferAttribute(new Float32Array(W), 4) } };
var K = [], X = new Float32Array(NODES * 3);
for (var q = 0; q < NODES; q++) K.push(new T.Vector3(0, -q / (NODES - 1) * LEN, -0.1));
var sim = { m: { isSkinnedMesh: false }, geo: geo, A: { d: new Float32Array(D) }, NN: NODES, R: { P: new Float32Array(P), bone: 0 }, pushB: new Float32Array(nv * 3), U: { uHairOn: { value: 1 } }, on: true, X: X, K1: new Float32Array(NODES * 3) };
var e = { rig: rig, sims: [sim], I: { BO: { head: 0 } } };
// the guides where the head puts them (K1, world) and where the swing puts them (X: turned by ang about the root, sideways)
function swing(angle, axis) {
  var hb = head.matrixWorld, rot = new T.Quaternion().setFromAxisAngle(axis || new T.Vector3(0, 0, 1), angle), wq = head.getWorldQuaternion(new T.Quaternion());
  var R = rot.clone().premultiply(wq).multiply(wq.clone().invert()), root0 = K[0].clone().applyMatrix4(hb);
  for (var q2 = 0; q2 < NODES; q2++) {
    var k = K[q2].clone().applyMatrix4(hb); sim.K1[q2 * 3] = k.x; sim.K1[q2 * 3 + 1] = k.y; sim.K1[q2 * 3 + 2] = k.z;
    var x = k.clone().sub(root0).applyQuaternion(R).add(root0); X[q2 * 3] = x.x; X[q2 * 3 + 1] = x.y; X[q2 * 3 + 2] = x.z;
  }
  return { R: R, root: root0 };
}
// an accessory on the head bone, placed in the bind space (and a ✋ Adjust of its own matrix on top)
function onHead(name, g, pos, quat) {
  var m = new T.Mesh(g, new T.MeshBasicMaterial()); m.name = name; m.userData.hairAcc = true;
  m.position.copy(pos); if (quat) m.quaternion.copy(quat); head.add(m); root.updateMatrixWorld(true); return m;
}
function rec(m) { var R = H.rest(m, rig); var r = { m: m, Cl: new T.Matrix4(), on: false }; r.A = H.anchors(r, e, R); return r; }
function drawnCentre(r) { var m = r.m, M = m.matrixWorld.clone(); if (r.on) M.multiply(r.Cl); return new T.Vector3().applyMatrix4(M); }
function drawnAxis(r) { var m = r.m, M = m.matrixWorld.clone(); if (r.on) M.multiply(r.Cl); return new T.Vector3(0, 0, 1).transformDirection(M); }
// where the swing puts the hair at a bind-space point on the tail (its vertices there, as the shader moves them)
function hairAt(yb) {
  var tt = -yb / LEN, uu = tt * (NODES - 1), jj = Math.min(NODES - 2, Math.floor(uu)), ff = uu - jj, p = new T.Vector3(0, yb, -0.1).applyMatrix4(head.matrixWorld);
  for (var ax = 0; ax < 3; ax++) p.setComponent(ax, p.getComponent(ax) + (1 - ff) * (X[jj * 3 + ax] - sim.K1[jj * 3 + ax]) + ff * (X[(jj + 1) * 3 + ax] - sim.K1[(jj + 1) * 3 + ax]));
  return p;
}

// 1. the eigen solver
var E = H.eig([4, 1, 0, 1, 3, 0.5, 0, 0.5, 2], 3), vals = [0, 4, 8].map(function (k) { return E.a[k]; }).sort();
ok("eigen values of a 3×3 (sum = trace, product = det)", Math.abs(vals[0] + vals[1] + vals[2] - 9) < 1e-9 && Math.abs(vals[0] * vals[1] * vals[2] - (4 * 5.75 - 1 * 2)) < 1e-6, vals.map(function (x) { return +x.toFixed(4); }));

// 2. a tie round the tail 12 cm down (axis along the tail), sized to it, and ✋ turned 5° and moved 2 mm (its own matrix)
var tie = onHead("Hair Tie", new T.TorusGeometry(0.018, 0.004, 8, 32), new T.Vector3(0.002, -0.12, -0.1), new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2 + 0.087));
var rt = rec(tie);
ok("the tie: a ring, tied to the hair in its hole, follows it fully", !!rt.A && rt.A.ring && rt.A.list.length >= 32 && rt.A.s === 1, rt.A && { n: rt.A.list.length, ring: rt.A.ring, s: rt.A.s, free: +rt.A.free.toFixed(3) });
var worst = { off: 0, ang: 0 }, still = null;
[0.05, 0.15, 0.3, -0.25, 0.45].forEach(function (angle, k) {
  var sw = swing(angle, k % 2 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1));
  H.tick(); H.follow(rt, e);
  // where the swing takes the hair at its middle (the shader moves the tail's vertices there by this)
  var k0 = drawnCentre({ m: tie, on: false }), yb = k0.clone().applyMatrix4(head.matrixWorld.clone().invert()).y, want = k0.clone().add(hairAt(yb).sub(new T.Vector3(0, yb, -0.1).applyMatrix4(head.matrixWorld)));
  var off = drawnCentre(rt).distanceTo(want) * 1000, axisNow = drawnAxis(rt), axisWant = drawnAxis({ m: tie, on: false }).applyQuaternion(sw.R);
  var dAng = axisNow.angleTo(axisWant) * 180 / Math.PI;
  worst.off = Math.max(worst.off, off); worst.ang = Math.max(worst.ang, dAng);
  if (!k) still = { off: off, ang: dAng };
  // the hair at the tie, moved as the shader moves it: the tie's middle stays on it
  worst.hair = Math.max(worst.hair || 0, drawnCentre(rt).distanceTo(hairAt(-0.12)) * 1000 - 2.0);
});
ok("the tie goes where the swing takes the hair at its middle (< 0.5 mm) and turns with the strands (< 1°) — 3° to 26° swings", worst.off < 0.5 && worst.ang < 1, { mm: +worst.off.toFixed(2), deg: +worst.ang.toFixed(2) });
ok("its middle stays on the tail's middle as drawn (< 1 mm, past its own 2 mm ✋ offset)", worst.hair < 1, r1(worst.hair));
// without it (as before): the tie stays with the head, the tail swings away
var sw0 = swing(0.3), before = drawnCentre({ m: tie, on: false }).distanceTo(hairAt(-0.12)) * 1000;
ok("(before: the tail 17° to the side leaves the tie " + r1(before) + " mm off its middle)", before > 15, r1(before));
// no swing: exactly where it was put
X.set(sim.K1); H.tick(); H.follow(rt, e);
ok("no swing: drawn where it was put (not moved at all)", !rt.on || rt.Cl.equals(new T.Matrix4()) || drawnCentre(rt).distanceTo(drawnCentre({ m: tie, on: false })) < 1e-6, rt.on);
// the physics off for that hair: with the head
swing(0.3); sim.U.uHairOn.value = 0; H.tick(); H.follow(rt, e); ok("the hair's physics off: the tie keeps to the head", !rt.on); sim.U.uHairOn.value = 1;

// 3. a clip (a box) and a band on the scalp: not tied to the hair (it hardly moves there)
var sc = { bands: 0 };
var hairCap = [];
// (some hair on the scalp: short strands at the crown, at their roots)
for (var c2 = 0; c2 < 200; c2++) { var th2 = c2 / 200 * Math.PI, ph = (c2 % 10) / 10 * Math.PI; hairCap.push(0.09 * Math.cos(ph) * Math.sin(th2), 0.09 * Math.cos(th2) + 0.05, 0.09 * Math.sin(ph) * Math.sin(th2) - 0.02); }
var capN = hairCap.length / 3, cap = { m: { isSkinnedMesh: false }, geo: { attributes: { aHairG: new T.BufferAttribute(new Float32Array(capN * 4), 4), aHairW: new T.BufferAttribute(new Float32Array(capN * 4).map(function (x, i) { return i % 4 ? 0 : 1; }), 4) } }, A: { d: new Float32Array(capN).fill(0.004) }, NN: NODES, R: { P: new Float32Array(hairCap), bone: 0 }, pushB: new Float32Array(capN * 3), U: { uHairOn: { value: 1 } }, on: true, X: X, K1: sim.K1 };
e.sims.push(cap);
var clip = onHead("Hair Clip", new T.BoxGeometry(0.012, 0.015, 0.05), new T.Vector3(0.08, 0.1, -0.02));
var band = onHead("Headband", new T.TorusGeometry(0.09, 0.005, 6, 32, Math.PI), new T.Vector3(0, 0.05, 0));
var rc = rec(clip), rb = rec(band);
ok("a clip above the ear and a band over the crown keep to the head", !rc.A && !rb.A, [rc.A && rc.A.s, rb.A && rb.A.s]);
e.sims.pop();
// a clip on the tail itself, 20 cm down: rides on it
var clip2 = onHead("Hair Clip", new T.BoxGeometry(0.03, 0.012, 0.012), new T.Vector3(0, -0.2, -0.12)), rc2 = rec(clip2);
var sw2 = swing(0.3); H.tick(); H.follow(rc2, e);
var want2 = drawnCentre({ m: clip2, on: false }).sub(sw2.root).applyQuaternion(sw2.R).add(sw2.root);
ok("a clip on the swinging tail rides on it (< 4 mm)", !!rc2.A && !rc2.A.ring && rc2.on && drawnCentre(rc2).distanceTo(want2) * 1000 < 4, rc2.A && { s: rc2.A.s, mm: r1(drawnCentre(rc2).distanceTo(want2) * 1000), free: +rc2.A.free.toFixed(3) });

// 4. drawing: the matrix for that draw only, then put back; the hooks off leave the mesh as it was
swing(0.3); H.tick(); H.follow(rt, e);
var own0 = Object.prototype.hasOwnProperty.call(tie, "onBeforeRender"), Mw = tie.matrixWorld.clone(), drew = null, shadowMV = null;
H.hook(rt);
var cam = new T.PerspectiveCamera(); cam.position.set(0, 1, 3); cam.updateMatrixWorld(true);
tie.onBeforeRender({}, null, cam, tie.geometry, tie.material, null); drew = tie.matrixWorld.clone(); tie.onAfterRender({}, null, cam, tie.geometry, tie.material, null);
ok("drawn turned and shifted by the ride, then its matrix put back", drew.equals(Mw.clone().multiply(rt.Cl)) && tie.matrixWorld.equals(Mw) && !drew.equals(Mw));
tie.onBeforeShadow({}, tie, cam, cam, tie.geometry, null, null); shadowMV = tie.modelViewMatrix.clone(); tie.onAfterShadow({}, tie, cam, cam, tie.geometry, null, null);
ok("its shadow too", shadowMV.equals(cam.matrixWorldInverse.clone().multiply(Mw.clone().multiply(rt.Cl))) && tie.matrixWorld.equals(Mw));
H.unhook(rt);
ok("hooks off: the mesh as it was (no hooks of its own, nothing kept)", !own0 && ["onBeforeRender", "onAfterRender", "onBeforeShadow", "onAfterShadow"].every(function (k) { return !Object.prototype.hasOwnProperty.call(tie, k); }) && !rt.A && !rt.fns && tie.matrixWorld.equals(Mw));
// someone else's hook on it kept (and called)
var called = 0; clip2.onBeforeRender = function () { called++; }; var theirs = clip2.onBeforeRender;
H.hook(rc2); clip2.onBeforeRender({}, null, cam, clip2.geometry, clip2.material, null); clip2.onAfterRender({}, null, cam, clip2.geometry, clip2.material, null); H.unhook(rc2);
ok("a hook of its own is called and put back", called === 1 && clip2.onBeforeRender === theirs);

console.log((fails ? "FAILED " + fails + " of " : "ALL PASS: ") + checks + " checks");
process.exit(fails ? 1 : 0);
