/* MODULE 6za: 🎯 SKILL KIT — kicking, jumping, lifting and carrying, learned by trying, on the same
   real-physics framework as js/06z-skills.js (throwing and catching), and what makes the city
   learn them by itself.

   The parts every skill is made of (so the AI, a skill pack or you can make a new one from them):
   - CONTACTS: a hand (the throw's grip), a foot (a kick: the ball takes the foot's own velocity at
     the moment they meet), both hands (a box held from its sides), the body (a jump: the feet push on
     the ground, then the body flies).
   - OBJECTS: a ball (a 200 g rubber ball or a 430 g football), a box (its size and weight), a bar to
     jump over (its height), a ledge. One small shared geometry each, disposed with the last one.
   - MEASURES: where the object lands, stops, how high it goes, how close to a spot; how high the hips
     rise, how far the jump goes, the clearance over a bar, how high the hand reaches; how high a box
     is lifted and how long it is held, how far it is carried, whether it is put down or dropped; and
     always the balance (the capture point over the feet) and, for a lift, the strain on the back
     (the moment about the lower back: the trunk's weight and the box's, times how far in front of it
     they are).

   The body is posed on its real rig at 120 Hz (js/08-animator.js). Feet on the ground stay where they
   are (the root moves so the planted feet don't slide or sink: bend the knees and the body goes down,
   straighten them fast and it goes up). A jump leaves the ground when the push would have to pull on
   the ground (the centre of mass slows faster than gravity), then flies on gravity alone (the arms and
   legs move round the centre of mass), and lands when a foot comes down: the landing must catch the
   body (capture point over the landed feet) or they fall. A kick: the standing foot stays planted, the
   kicking leg swings (no faster than this body's leg can: kids slower, elders slower still), and the
   ball takes the foot's velocity at contact (restitution 0.5, the leg's effective mass); then it flies,
   bounces and rolls (js/06z-skills.js stepBall, a football's drag and grass's rolling resistance). A
   lift: the hands reach the box's sides (their arms found by trying, an IK on the real rig), the
   fingers close under its edges, and hold what the box asks (its weight and how hard it is moved), or
   it slips; the box comes up as the legs and back straighten; carrying, the walk shakes it; it is put
   down at the spot (let go too high and it drops).

   Learning is the same as for the throw (js/06z-skills.js Learner: tries, notes and corrections, the
   AI coach with the player's own key within the same hourly cap); first motions come from what the
   city already knows: a jump forward from the kick's leg swing and the crouch, a carry from the lift
   and the walk, and every skill learned becomes a reference for the next. Each try's note steers the
   next (by how much, per skill: STEPS), a correction that made it worse is undone, and a short-vs-far
   pair is halved between.

   🎯 Someone else's skill on one's own body (Fit): before the first real try, a few tries in the head
   (the same physics, nothing drawn, a slice each frame), each corrected from what happened; the
   person keeps their fit (lvs-skills-people) and every real try corrects it.

   🤖 On their own (needs): a shopkeeper, porter or anyone helping where a delivery of boxes is left by
   a shop → lift and carry them in; children and youths at the park → kick a ball about, jump games
   over a low bar; a ball stuck up high → jump to reach it; a low bar on their way → jump over. A need
   maps to a skill; if the city doesn't know it, the person learns it by trying (near you: you see
   the tries; out of sight: the same tries, unseen, a few steps a frame); once known they just do it
   and get better with practice. A few at a time near you.

   📦 Skill packs (.skills.json, or inside a model: glTF extras.lvsSkills): skills as data (kind,
   measure, parameters, keyframes, events, references, the shape keys they use and the body they were
   made on), checked strictly (validatePack): known channels within their limits, shape keys only by
   js/06z-skills.js keyWhy (never intimate, breast, corrective or body-shape keys; children only
   their own set), no code (packs are data: never run), children only child-safe skills. */
LVS.SkillKit = (function () {
  var SK = LVS.Skills, U = SK._, CH = SK.CH;
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js (sections 6 and 10)
  var G = 9.81, H = 1 / 120, MAX_AUTO = 2, VERSION = 1;
  var LOG_KEY = "lvs-skills-log";
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function V() { return new THREE.Vector3(); }
  function esc(s) { return String(s === undefined || s === null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 2600); }
  // (after the 👥 Cast's own "… is in the city", which would cover it: one toast line)
  function later(t, ms) { setTimeout(function () { toast(t, ms); }, 2300); }
  var st = null;
  function now() { return st ? st.elapsed : 0; }

  /* ---------------- the body: feet on the ground, mass, strain ---------------- */
  var IDX = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 20, 21, 22, 26, 27];
  function shift(b, dx, dy, dz) {
    b.x += dx; b.y += dy; b.z += dz;
    for (var i = 0; i < IDX.length; i++) { var p = b.w[IDX[i]]; p.x += dx; p.y += dy; p.z += dz; }
    [b.hand, b.handL, b.mid, b.com].forEach(function (p) { p.x += dx; p.y += dy; p.z += dz; });
  }
  // the soles: how high the ankle and the toe joints are over the ground when standing
  function soles(b) {
    if (b._sole) return b._sole;
    var x = b.x, y = b.y, z = b.z, gy = b.groundAt(x, z);
    b.y = gy; b.pose({}, 0);
    b._sole = { a19: b.w[19].y - gy, t21: b.w[21].y - gy, a20: b.w[20].y - gy, t22: b.w[22].y - gy };
    b.x = x; b.y = y; b.z = z;
    return b._sole;
  }
  var FOOT = { L: [19, 21], R: [20, 22] };
  function lowOf(b, s) { var S = soles(b), f = FOOT[s]; return Math.min(b.w[f[0]].y - S["a" + f[0]], b.w[f[1]].y - S["t" + f[1]]); }
  function fwdOf(yaw) { return { x: Math.sin(yaw), z: Math.cos(yaw) }; }
  function rightOf(yaw) { return { x: -Math.cos(yaw), z: Math.sin(yaw) }; }
  function massOf(b) { var m = b.measure(), h = Math.max(0.8, m.height); return r1(70 * Math.pow(h / 1.72, 2.5) * (b.old ? 0.92 : 1)); }
  /* pose with the planted feet held: anchors {L: {x, z}, R: …} (the toes' spots on the ground); the root
     moves so they stay there, and down/up so the lowest planted foot sits on the ground */
  // k: how much (a push onto the toes lets the heels come up)
  function flat(f, planted, k) {
    if (k === undefined) k = 1;
    for (var s in planted) if (planted[s]) f["foot" + s + "X"] = clamp(num(f["foot" + s + "X"], 0) - k * (num(f["th" + s + "X"], 0) + Math.max(0, num(f["sh" + s + "X"], 0)) + num(f.bodyPitch, 0)), -1, 1);
    return f;
  }
  var _pl = {}, BOTH = { L: true, R: true };
  function poseLocked(b, f, t, anchors, base) {
    if (base) { b.x = base.x; b.y = base.y; b.z = base.z; }
    for (var k in _pl) delete _pl[k]; for (var q in f) _pl[q] = f[q];
    b.pose(anchors ? flat(_pl, BOTH) : _pl, t || 0);
    return lock(b, anchors);
  }
  // primary: the foot the weight is on (a kick's standing foot): it holds the body where it is; the others only
  // hold it up (an asymmetric pose can't keep two feet on their spots: the other one slides or lifts)
  function lock(b, anchors, primary) {
    var dx = 0, dz = 0, n = 0, low = Infinity, gy = b.groundAt(b.x, b.z);
    for (var s in anchors) {
      var a = anchors[s]; if (!a) continue;
      if (!primary || s === primary) { var T = b.w[FOOT[s][1]]; dx += a.x - T.x; dz += a.z - T.z; n++; }
      low = Math.min(low, lowOf(b, s));
    }
    if (!n) return 0;
    var dy = gy - low;
    shift(b, dx / n, dy, dz / n);
    return dy;
  }
  function toeSpots(b, which) { var o = {}; (which || ["L", "R"]).forEach(function (s) { var T = b.w[FOOT[s][1]]; o[s] = { x: T.x, z: T.z }; }); return o; }
  // the ground the body stands on: the planted feet's soles (heel to toe, a foot wide)
  function supportOf(b, feet) {
    var w = b.w, s = b.rig.root.scale.y || 1, pts = [];
    feet.forEach(function (f) {
      var A = w[FOOT[f][0]], T = w[FOOT[f][1]];
      var fx = T.x - A.x, fz = T.z - A.z, fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      var sx = -fz * 0.045 * s, sz = fx * 0.045 * s, hx = A.x - fx * 0.07 * s, hz = A.z - fz * 0.07 * s, tx = T.x + fx * 0.04 * s, tz = T.z + fz * 0.04 * s;
      pts.push([hx + sx, hz + sz], [hx - sx, hz - sz], [tx + sx, tz + sz], [tx - sx, tz - sz]);
    });
    return U.hull(pts);
  }
  // how far the capture point is outside the feet (load: {m, p} what the hands hold, part of the mass)
  var _cp = { x: 0, z: 0 };
  function captureOut(b, feet, vx, vz, load) {
    var c = b.com, cx = c.x, cy = c.y, cz = c.z;
    if (load && load.m) { var M0 = massOf(b), k = load.m / (M0 + load.m); cx += (load.p.x - cx) * k; cy += (load.p.y - cy) * k; cz += (load.p.z - cz) * k; }
    var h = Math.max(0.3, cy - b.groundAt(b.x, b.z)), w0 = Math.sqrt(G / h);
    _cp.x = cx + vx / w0; _cp.z = cz + vz / w0;
    return U.outside(supportOf(b, feet), _cp.x, _cp.z);
  }
  /* 🏋 the strain on the lower back: the moment about it (N·m) of the trunk, head and arms and of what
     the hands hold, over what this back takes comfortably (≈ 3 N·m per kg of body) */
  var UPPER = [[1, 2, 0.30], [2, 2, 0.08], [7, 8, 0.028], [4, 5, 0.028], [8, 14, 0.022], [5, 13, 0.022], [14, 17, 0.006], [13, 15, 0.006]];
  function backMoment(b, yaw, load, loadAt, aY) {
    var w = b.w, m = massOf(b), F = fwdOf(yaw), px = w[0].x + (w[1].x - w[0].x) * 0.4, pz = w[0].z + (w[1].z - w[0].z) * 0.4, M = 0;
    for (var i = 0; i < UPPER.length; i++) {
      var a = w[UPPER[i][0]], e = w[UPPER[i][1]], cx = (a.x + e.x) / 2, cz = (a.z + e.z) / 2;
      M += UPPER[i][2] * m * G * Math.max(0, (cx - px) * F.x + (cz - pz) * F.z);
    }
    if (load && loadAt) M += load * (G + (aY || 0)) * Math.max(0, (loadAt.x - px) * F.x + (loadAt.z - pz) * F.z);
    return M / (3 * m);
  }

  /* ---------------- 🦾 reaching: the arms put the palms on two points (tried on the real rig) ---------------- */
  var _t1 = null, _t2 = null;
  function reachIK(b, f, tR, tL, anchors, base, iters) {
    if (!_t1) { _t1 = V(); _t2 = V(); }
    var P = [["uArmRX", "uArmLX"], ["uArmRZ", "uArmLZ"], ["fArmRX", "fArmLX"]], d = 0.02, err = 0;
    for (var it = 0; it < (iters || 9); it++) {
      poseLocked(b, f, 0, anchors, base);
      var eR = [tR.x - b.hand.x, tR.y - b.hand.y, tR.z - b.hand.z], eL = tL ? [tL.x - b.handL.x, tL.y - b.handL.y, tL.z - b.handL.z] : null;
      err = Math.hypot(eR[0], eR[1], eR[2]) + (eL ? Math.hypot(eL[0], eL[1], eL[2]) : 0);
      if (err < 0.004) break;
      _t1.copy(b.hand); _t2.copy(b.handL);
      var JR = [], JL = [];
      for (var j = 0; j < 3; j++) {
        var g = Object.assign({}, f); g[P[j][0]] = num(f[P[j][0]], 0) + d; if (eL) g[P[j][1]] = num(f[P[j][1]], 0) + d;
        poseLocked(b, g, 0, anchors, base);
        JR.push([(b.hand.x - _t1.x) / d, (b.hand.y - _t1.y) / d, (b.hand.z - _t1.z) / d]);
        JL.push([(b.handL.x - _t2.x) / d, (b.handL.y - _t2.y) / d, (b.handL.z - _t2.z) / d]);
      }
      [[JR, eR, 0], [JL, eL, 1]].forEach(function (q) {
        if (!q[1]) return;
        var J = q[0], e = q[1], A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bb = [0, 0, 0];
        for (var r = 0; r < 3; r++) { for (var c = 0; c < 3; c++) A[r][c] = J[r][0] * J[c][0] + J[r][1] * J[c][1] + J[r][2] * J[c][2] + (r === c ? 0.02 : 0); bb[r] = J[r][0] * e[0] + J[r][1] * e[1] + J[r][2] * e[2]; }
        var x = solve3(A, bb);
        for (var k = 0; k < 3; k++) { var ch = P[k][q[2]], lim = CH[ch]; f[ch] = clamp(num(f[ch], 0) + clamp(x[k], -0.5, 0.5), lim[0], k === 2 ? -0.05 : lim[1]); }
      });
    }
    return err;
  }
  function solve3(A, b) {
    var M = [A[0].concat([b[0]]), A[1].concat([b[1]]), A[2].concat([b[2]])];
    for (var i = 0; i < 3; i++) {
      var p = i; for (var r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      var t = M[i]; M[i] = M[p]; M[p] = t;
      if (Math.abs(M[i][i]) < 1e-9) return [0, 0, 0];
      for (var r2_ = i + 1; r2_ < 3; r2_++) { var k = M[r2_][i] / M[i][i]; for (var c = i; c < 4; c++) M[r2_][c] -= k * M[i][c]; }
    }
    var x = [0, 0, 0];
    for (var j = 2; j >= 0; j--) { var s = M[j][3]; for (var q = j + 1; q < 3; q++) s -= M[j][q] * x[q]; x[j] = s / M[j][j]; }
    return x;
  }

  /* ---------------- 📦 objects ---------------- */
  var OBJECTS = {
    ball: { about: "a 200 g rubber ball, 13 cm across", r: 0.065, m: 0.2 },
    football: { about: "a 430 g football, 22 cm across", r: 0.11, m: 0.43, cd: 0.25, e: 0.6, crr: 0.12 },
    box: { about: "a cardboard box, w×d×h metres and kg", w: [0.2, 0.6, 0.36], d: [0.15, 0.5, 0.28], h: [0.12, 0.5, 0.26], m: [0.5, 25, 8] },
    bar: { about: "a low bar to jump over, its height (m)", h: [0.08, 0.9, 0.3], d: 0.08 },
    ledge: { about: "a ledge a ball can be stuck on, its height (m)", h: [1.4, 3.2, 2.3] }
  };
  function football() {
    var o = OBJECTS.football, b = U.makeBall({ r: o.r, m: o.m, e: o.e });
    b.k = 0.5 * 1.2 * o.cd * Math.PI * o.r * o.r / o.m; b.crr = o.crr; b.kind = "football";
    return b;
  }
  function boxOf(o, kid, old) {
    o = o || {}; var B = OBJECTS.box;
    var m = clamp(num(o.m, kid ? 3 : old ? 5 : B.m[2]), B.m[0], kid ? 5 : B.m[1]);
    return { w: clamp(num(o.w, kid ? 0.3 : B.w[2]), B.w[0], B.w[1]), d: clamp(num(o.d, kid ? 0.24 : B.d[2]), B.d[0], B.d[1]), h: clamp(num(o.h, kid ? 0.22 : B.h[2]), B.h[0], B.h[1]), m: m,
      p: V(), v: V(), held: false, rest: true, dropped: 0, mesh: null };
  }

  /* ---------------- 🦵 kicking ---------------- */
  var KICK_P = [
    ["back", 0, 1.4, 0.3, "kicking (right) thigh back at the wind-up (rad, + behind)"],
    ["knee", 0, 2.2, 0.5, "kicking knee bent at the wind-up (rad)"],
    ["through", 0, 1.6, 0.3, "kicking thigh forward at the end of the swing (rad)"],
    ["kneeHit", 0, 1.4, 0.6, "kicking knee still bent at the end of the swing (0 straight)"],
    ["windT", 0.2, 1.0, 0.7, "wind-up time (s)"],
    ["swingT", 0.08, 0.8, 0.6, "swing time (s): shorter is a faster foot (the leg has a top speed)"],
    ["toe", -0.6, 1.0, 0, "kicking ankle: + toes pointed (the laces), - toes up"],
    ["ballAt", -0.1, 0.5, 0.3, "the ball this far ahead of the kicking foot's toes when they step up (m)"],
    ["side", -0.15, 0.25, 0, "the ball out to the right of the kicking foot (m)"],
    ["lean", -0.4, 0.5, 0, "trunk: + over the ball (keeps it low), - leaning back (lifts it)"],
    ["arms", 0, 1.2, 0.1, "arms out to the sides for balance (rad)"],
    ["stand", 0, 0.6, 0.05, "standing (left) knee bent (rad)"],
    ["shift", 0, 0.35, 0, "the weight moved over the standing foot before the kicking foot leaves the ground (rad of the legs)"],
    ["aim", -0.25, 0.25, 0, "the whole body turned off the target line (+ left, rad)"],
    ["effort", 0, 1, 0, "how hard the face and muscles work (allowed shape keys: toes curl, thighs, calves)"]
  ];
  var KICK_PH = ["ready", "shift", "windup", "strike", "follow"];
  function legSpeed(b) { return b.kid ? 13 : b.old ? 9 : 17; }
  function buildKick(p, body, ex) {
    var w = legSpeed(body), ampT = Math.abs(p.back + p.through), ampK = Math.abs(p.knee - p.kneeHit * 0.3);
    var swingT = Math.max(p.swingT, 0.08, 1.5708 * ampT / w, 1.5708 * ampK / (w * 1.3));
    var arms = { uArmLZ: p.arms, uArmRZ: -p.arms * 0.7, uArmLX: -0.2, uArmRX: 0.2 };
    var st = { thLX: -p.stand * 0.5, shLX: p.stand, thLZ: -p.shift, thRZ: -p.shift, spineTiltZ: p.shift * 0.6 };
    function F(o) { var f = Object.assign({}, st, arms); for (var k in o) f[k] = o[k]; return f; }
    var t0 = p.windT * 0.55, t1 = p.windT, t2 = t1 + swingT, t3 = t2 + 0.3, t4 = t3 + 0.6, t5 = t4 + 0.35;
    var K = [
      { t: 0, f: {} },
      { t: t0, f: F({}) },
      { t: t1, f: F({ thRX: p.back, shRX: p.knee, footRX: p.toe * 0.5, spineX: 0.05 + 0.25 * p.back + p.lean * 0.3, headPitch: 0.25 }) },
      { t: t2, f: F({ thRX: -p.through, shRX: p.kneeHit * 0.3, footRX: p.toe, spineX: p.lean, headPitch: 0.3 }) },
      { t: t3, f: F({ thRX: -p.through * 0.7, shRX: 0.35, footRX: p.toe * 0.5, spineX: p.lean * 0.5 }) },
      { t: t4, f: F({ thRX: 0, shRX: 0.15 }) },
      { t: t5, f: {} }
    ];
    effortOn(K, body, ["foot", "legs"], p.effort, 2, 3);
    applyExtra(K, ex, KICK_PH);
    var M = U.Motion(K, { hand: "R", grip: 0.3, open: 0.3, gripAt: -1 });
    M.swingT = swingT; M.top = swingT <= Math.max(1.5708 * ampT / w, 1.5708 * ampK / (w * 1.3)) + 1e-4;
    M.kick = { side: "R", lift: t0, plant: t4, strike: [t1, t3] };
    return M;
  }
  // effort on the face and on this body's own muscles (keyWhy: only allowed keys)
  function effortOn(K, body, regions, E, i1, i2) {
    if (!(E > 0)) return;
    var ek = SK.effortKeys(body.rig, regions, body.kid);
    if (ek.breath) { K[i1].f["k:" + ek.breath] = E; K[i2].f["k:" + ek.breath] = 0.2 * E; }
    ek.strain.concat(ek.muscle).forEach(function (n) { K[i2].f["k:" + n] = 0.85 * E; K[i1].f["k:" + n] = 0.35 * E; });
  }
  // bending at the hips (the pelvis and trunk tip forward, the legs keep their angle: js/08-animator.js bodyPitch)
  function hinge(f, a) { f.bodyPitch = num(f.bodyPitch, 0) + a; f.thLX = num(f.thLX, 0) - a; f.thRX = num(f.thRX, 0) - a; return f; }
  function applyExtra(K, ex, phases) {
    if (!ex) return;
    phases.forEach(function (ph, i) {
      var c = ex.extra && ex.extra[ph], k = ex.keys && ex.keys[ph], f = K[i] && K[i].f;
      if (!f) return;
      if (c) for (var n in c) f[n] = c[n];
      if (k) for (var q in k) f["k:" + q] = k[q];
    });
  }

  /* ---------------- 🦘 jumping ---------------- */
  var JUMP_P = [
    ["crouch", 0.3, 2.0, 0.6, "knee bend at the bottom (rad)"],
    ["hip", -0.3, 1.0, 0.1, "the hips sit back this much more than half the knee bend at the bottom (rad)"],
    ["lean", 0, 1.1, 0.15, "trunk bent forward at the bottom (rad)"],
    ["armBack", 0, 1.0, 0, "arms back at the bottom (rad, + behind)"],
    ["armUp", -3.0, 0, -0.4, "arms swung forward/up at take-off (rad: -1.6 ahead, -3 straight up)"],
    ["downT", 0.25, 1.0, 0.7, "time to crouch (s)"],
    ["pushT", 0.12, 0.8, 0.55, "time to push up straight (s): shorter is a harder push (the legs have a top speed)"],
    ["drive", -0.3, 1.1, 0, "the body tipped forward over the toes at take-off (rad of the legs): + jumps forward"],
    ["toe", 0, 0.9, 0.1, "feet pointed at the end of the push (rad)"],
    ["tuck", 0, 2.2, 0, "knees pulled up in the air (rad)"],
    ["tuckT", 0.02, 0.5, 0.25, "how soon after the push the knees come up (s)"],
    ["reach", 0, 1.4, 0.2, "legs swung forward for the landing (rad)"],
    ["land", 0, 1.6, 0.3, "knees bend to soak up the landing (rad)"],
    ["effort", 0, 1, 0, "how hard the face and muscles work (glutes, thighs, calves)"]
  ];
  var JUMP_PH = ["ready", "crouch", "push", "tuck", "land"];
  function pushSpeed(b) { return b.kid ? 12 : b.old ? 7 : 13; }
  function buildJump(p, body, ex) {
    var w = pushSpeed(body), ampJ = Math.max(p.crouch, 0.5 * p.crouch + p.hip + Math.max(0, p.drive)), pushT = Math.max(p.pushT, 1.5708 * ampJ / w, 0.1);
    var t1 = p.downT, t2 = t1 + pushT, t3 = t2 + p.tuckT, t4 = t3 + 0.22, t5 = t4 + 1.2;
    var th0 = 0.5 * p.crouch + p.hip, lowF = hinge({ thLX: -th0, thRX: -th0, shLX: p.crouch, shRX: p.crouch, spineX: p.lean * 0.3, uArmLX: p.armBack, uArmRX: p.armBack, fArmLX: -0.3, fArmRX: -0.3, headPitch: -0.2 }, p.lean * 0.8);
    var K = [
      { t: 0, f: {} },
      { t: t1, f: lowF },
      // (the body tips forward over the toes early in the push: the legs then drive along that line)
      { t: t1 + pushT * 0.45, f: hinge({ thLX: p.drive - 0.35 * th0, thRX: p.drive - 0.35 * th0, shLX: p.crouch * 0.45, shRX: p.crouch * 0.45, footLX: p.toe * 0.3, footRX: p.toe * 0.3, spineX: p.lean * 0.15, uArmLX: (p.armBack + p.armUp) / 2, uArmRX: (p.armBack + p.armUp) / 2, fArmLX: -0.25, fArmRX: -0.25 }, p.drive * 0.1 + p.lean * 0.5) },
      { t: t2, f: hinge({ thLX: p.drive, thRX: p.drive, shLX: 0, shRX: 0, footLX: p.toe, footRX: p.toe, spineX: 0, uArmLX: p.armUp, uArmRX: p.armUp, fArmLX: -0.2, fArmRX: -0.2 }, p.drive * 0.15) },
      { t: t3, f: { thLX: -p.tuck * 0.6, thRX: -p.tuck * 0.6, shLX: p.tuck, shRX: p.tuck, spineX: 0.15 + p.tuck * 0.15, uArmLX: p.armUp * 0.8, uArmRX: p.armUp * 0.8, fArmLX: -0.4, fArmRX: -0.4 } },
      { t: t4, f: { thLX: -p.reach, thRX: -p.reach, shLX: p.land * 0.4, shRX: p.land * 0.4, spineX: 0.25, uArmLX: -0.9, uArmRX: -0.9, fArmLX: -0.4, fArmRX: -0.4 } },
      { t: t5, f: { thLX: -p.reach, thRX: -p.reach, shLX: p.land * 0.4, shRX: p.land * 0.4, spineX: 0.25, uArmLX: -0.9, uArmRX: -0.9, fArmLX: -0.4, fArmRX: -0.4 } }
    ];
    effortOn(K, body, ["legs", "foot"], p.effort, 1, 2);
    applyExtra(K, ex, JUMP_PH);
    var M = U.Motion(K, { hand: "R", grip: 0.4, open: 0.4, gripAt: -1 });
    M.air = { from: t1 * 0.95, end: t2, landT: 0.22, vmax: body.kid ? 2.7 : body.old ? 1.9 : 3.3, absorb: { thLX: -p.land * 0.55, thRX: -p.land * 0.55, shLX: p.land, shRX: p.land, spineX: 0.3, uArmLX: -0.6, uArmRX: -0.6 } };
    M.pushT = pushT; M.top = pushT <= 1.5708 * ampJ / w + 1e-4;
    return M;
  }

  /* ---------------- 📦 lifting and carrying ---------------- */
  var LIFT_P = [
    ["knee", 0, 2.2, 0.3, "knee bend at the bottom (rad): a squat"],
    ["sit", 0.3, 1.0, 0.5, "how far the hips sit back as the knees bend (the thighs forward, a share of the knee bend)"],
    ["bend", 0, 1.5, 1.1, "back bent forward at the bottom (rad): a stoop"],
    ["stand", 0.12, 0.7, 0.5, "the box this far in front of the toes (m): how close they stand"],
    ["feet", 0, 0.45, 0.05, "feet apart (rad of each leg out)"],
    ["grip", 0, 1.6, 0.4, "finger curl under the box's edges"],
    ["downT", 0.4, 1.6, 0.8, "time to get down to it (s)"],
    ["liftT", 0.3, 2.2, 0.7, "time to lift it (s)"],
    ["holdIn", 0.12, 0.55, 0.4, "the box held this far in front of the body (m)"],
    ["holdLean", -0.3, 0.4, 0, "trunk while holding it (- leaning back against the weight)"],
    ["effort", 0, 1, 0, "how hard the face and muscles work (back, arms)"]
  ];
  var LIFT_PH = ["ready", "reach", "hold", "carry"];
  function liftPlan(p, body, box, holdH) {
    var m = body.measure(), base = { x: body.x, y: body.groundAt(body.x, body.z), z: body.z }, yaw = body.yaw, F = fwdOf(yaw), Rt = rightOf(yaw);
    var feet = { thLZ: p.feet, thRZ: -p.feet };
    body.yaw = yaw; poseLocked(body, feet, 0, null, base); body.y = base.y; body.pose(feet, 0);
    var anchors = toeSpots(body), toeMid = { x: (anchors.L.x + anchors.R.x) / 2, z: (anchors.L.z + anchors.R.z) / 2 }, gy = base.y;
    var boxAt = { x: toeMid.x + F.x * (p.stand + box.d / 2), y: gy + box.h / 2, z: toeMid.z + F.z * (p.stand + box.d / 2) };
    function sides(c, yOff) { var hw = box.w / 2 + 0.015; return { R: { x: c.x + Rt.x * hw, y: c.y + (yOff || 0), z: c.z + Rt.z * hw }, L: { x: c.x - Rt.x * hw, y: c.y + (yOff || 0), z: c.z - Rt.z * hw } }; }
    var low = hinge(Object.assign({ thLX: -p.sit * p.knee, thRX: -p.sit * p.knee, shLX: p.knee, shRX: p.knee, spineX: p.bend * 0.3, headPitch: -0.1, uArmLX: -0.9, uArmRX: -0.9, fArmLX: -0.3, fArmRX: -0.3, uArmLZ: 0.1, uArmRZ: -0.1 }, feet), p.bend * 0.8);
    var sd = sides(boxAt, box.h * 0.25), e1 = reachIK(body, low, sd.R, sd.L, anchors, base);
    var hold = Object.assign({ spineX: p.holdLean * 0.5, bodyPitch: p.holdLean * 0.5, thLX: -p.holdLean * 0.5, thRX: -p.holdLean * 0.5, uArmLX: -0.6, uArmRX: -0.6, fArmLX: -1.3, fArmRX: -1.3, uArmLZ: 0.1, uArmRZ: -0.1, headPitch: 0.1 }, feet);
    poseLocked(body, hold, 0, anchors, base);
    var chest = { x: (body.w[4].x + body.w[7].x) / 2, z: (body.w[4].z + body.w[7].z) / 2 };
    var hc = { x: chest.x + F.x * (p.holdIn + box.d / 2), y: gy + clamp(holdH, box.h / 2 + 0.15, m.shoulderY), z: chest.z + F.z * (p.holdIn + box.d / 2) };
    var sh = sides(hc, box.h * 0.25), e2 = reachIK(body, hold, sh.R, sh.L, anchors, base);
    body.x = base.x; body.y = base.y; body.z = base.z; body.pose({}, 0);
    return { low: low, hold: hold, boxAt: boxAt, holdAt: hc, reachErr: r2(e1), holdErr: r2(e2), anchors: anchors, base: base };
  }
  function buildLift(p, body, ex, o) {
    o = o || {};
    var box = o.box || boxOf(null, body.kid, body.old), holdH = num(o.holdH, body.measure().height * 0.5), L = liftPlan(p, body, box, holdH);
    var t1 = p.downT, tg = t1 + 0.05, t2 = tg + 0.15 + p.liftT, t3 = t2 + num(o.holdT, 1.2);
    var low = Object.assign({}, L.low), hold = Object.assign({}, L.hold);
    var K = [{ t: 0, f: {} }, { t: t1, f: low }, { t: tg + 0.15, f: low }, { t: t2, f: hold }, { t: t3, f: hold }];
    effortOn(K, body, ["back", "arm"], p.effort, 1, 2);
    applyExtra(K, ex, LIFT_PH);
    var M = U.Motion(K, { hand: "R", grip: p.grip, open: 0.2, gripAt: tg });
    M.lift = { plan: L, box: box, gripT: tg + 0.12, holdFrom: t2, holdT: num(o.holdT, 1.2) };
    // the way down again at the spot: hold → low → let go → stand up
    var d1 = 0.15, d2 = d1 + p.downT, d3 = d2 + 0.25, d4 = d3 + 0.9;
    M.put = U.Motion([{ t: 0, f: hold }, { t: d1, f: hold }, { t: d2, f: low }, { t: d3, f: low }, { t: d4, f: {} }], { hand: "R", grip: p.grip, open: 0.2, gripAt: -1, rel: d2 + 0.05 });
    M.put.relT = d2 + 0.05;
    return M;
  }

  /* ================= one try, for real: the body, its contacts and the objects ================= */
  /* o: {yaw, measure, target, tol, ball (kick), bar {at, h, d} (jump over), box, carry (m), aimJ, jitter} */
  function Run(body, M, o) {
    this.b = body; this.M = M; this.o = o || {}; this.t = 0; this.done = false; this.f = {}; this.res = null;
    var yaw = this.yaw = body.yaw, gy = body.groundAt(body.x, body.z);
    this.gy0 = gy; this.x0 = body.x; this.z0 = body.z; this.F = fwdOf(o.yaw === undefined ? yaw : o.yaw); this.Rt = rightOf(o.yaw === undefined ? yaw : o.yaw);
    body.y = gy; body.pose({}, 0);
    this.com0 = body.com.y - gy; this.anch = toeSpots(body); this.toe0 = { x: (this.anch.L.x + this.anch.R.x) / 2, z: (this.anch.L.z + this.anch.R.z) / 2 };
    this.planted = { L: true, R: true }; this.fly = false; this.landed = null; this.took = null;
    this.vc = V(); this.v = V(); this.vPrev = V(); this.cPrev = body.com.clone(); this.has = 0; this.aY = 0;
    this.outT = 0; this.fell = false; this.balMin = 1; this.scuff = 0; this.maxCom = 0; this.maxHand = 0; this.clear = Infinity; this.hitBar = false;
    this.seg = 0; this.t0 = 0; this.mass = massOf(body); this.strain = 0;
    this.footP = V(); this.footV = V(); this.footHas = false; this.hits = 0; this.hitV = 0;
    if (M.kick && o.ball) {
      var B = this.ball = o.ball, T = body.w[FOOT[M.kick.side][1]], s = num(o.side, 0), a = num(o.ballAt, 0.3);
      B.p.set(T.x + this.F.x * (a + B.r) + this.Rt.x * s, gy + B.r, T.z + this.F.z * (a + B.r) + this.Rt.z * s);
      B.v.set(0, 0, 0); B.held = null; B.rest = true; B.landed = null; B.bounces = 0; B.t = 0; B.maxY = B.p.y; B.owner = this; this.ball0 = B.p.clone();
    }
    if (M.lift) {
      var X = this.box = o.box || M.lift.box, L = M.lift.plan;
      X.p.set(L.boxAt.x, L.boxAt.y, L.boxAt.z); X.v.set(0, 0, 0); X.held = false; X.rest = true; X.dropped = 0; this.box0 = X.p.clone(); this.boxMax = 0; this.heldFor = 0; this.carried = 0;
      this.mid0 = V(); this.boxOff = V(); this.boxV = V(); this.boxA = 0; this.slip = ""; this.missed = false;
    }
    if (o.bar) { this.bar = { a: num(o.bar.at, 0.35), d: num(o.bar.d, 0.08), h: num(o.bar.h, 0.3) }; }
  }
  Run.prototype.motionNow = function () {
    var M = this.M;
    if (this.seg === 1) return null;                                 // (walking with the box)
    if (this.seg === 2) return M.put;
    if (this.landSeg) return this.landSeg;
    return M;
  };
  Run.prototype.step = function (dt) {
    var end = this.t + dt;
    while (!this.done && this.t < end - 1e-9) { var h = Math.min(H, end - this.t); this.t += h; this.tick(h); }
    return this.done;
  };
  Run.prototype.tick = function (h) {
    if (this.walkDone) { this.walkDone = false; this.seg = 2; this.t0 = this.t - h; this.reanchor = true; }
    var b = this.b, M = this.M, o = this.o, tl = this.t - this.t0, Mn = this.motionNow(), f = this.f;
    // (a try in the head: once the kick is over and they stand still, only the ball rolls on)
    if (this.quick && M.kick && tl > M.dur + 0.2 && this.outT === 0) { var Bq = this.ball; if (Bq && !Bq.rest) U.stepBall(Bq, h, o.groundAt || b.groundAt); this.checkEnd(tl); return; }
    // ---- the pose
    if (this.seg === 1) this.walkFrame(tl, h);
    else if (Mn) {
      U.frameAt(Mn, Math.min(tl, Mn.dur), f);
      if (M.lift) f.fingL = f.fingR;
      if (this.landSeg && this.landBase) { var a = clamp(tl / Mn.dur, 0, 1); void a; }
    }
    b.yaw = this.yaw + num(o.aim, 0);
    // a planted foot stays flat on the ground (the ankle takes up the shin's tilt); the motion's own foot
    // angle is on top of that (a jump's push onto the toes)
    var pf = this.pf || (this.pf = {}); for (var k0 in pf) delete pf[k0]; for (var k1 in f) pf[k1] = f[k1];
    if (!this.fly && this.seg !== 1) flat(pf, this.planted, M.air && !this.landed && tl > M.air.from ? clamp(1 - (tl - M.air.from) / Math.max(0.05, M.air.end - M.air.from), 0, 1) : 1);
    b.pose(pf, this.t);
    // ---- the feet: planted ones hold the body, or it flies
    var feet = [];
    if (this.reanchor) {                                              // (they stopped walking: where the feet are now)
      this.reanchor = false; lockY(b, ["L", "R"]); this.anch = toeSpots(b); this.has = 0; this.vc.set(0, 0, 0);
    }
    if (this.fly) {
      this.cB.x += this.vB.x * h; this.cB.y += this.vB.y * h - 0.5 * G * h * h; this.cB.z += this.vB.z * h; this.vB.y -= G * h;
      shift(b, this.cB.x - b.com.x, this.cB.y - b.com.y, this.cB.z - b.com.z);
      var gy = b.groundAt(b.x, b.z), lowL = lowOf(b, "L"), lowR = lowOf(b, "R");
      if (this.vB.y < 0 && Math.min(lowL, lowR) <= gy) this.land(lowL, lowR);
      if (this.bar) { this.barCheck(); var ft = Infinity, bw = b.w; for (var fi = 19; fi <= 22; fi++) ft = Math.min(ft, bw[fi].y - gy - (fi >= 21 ? 0.02 : 0.05)); this.footTop = Math.max(this.footTop === undefined ? -1 : this.footTop, ft); }
    } else {
      var an = {};
      if (M.kick && tl >= M.kick.lift && tl < M.kick.plant && !this.seg) this.planted[M.kick.side] = false;
      else if (M.kick && tl >= M.kick.plant) { if (!this.planted.R) { this.anch.R = { x: b.w[22].x, z: b.w[22].z }; } this.planted.R = true; }
      for (var s in this.planted) if (this.planted[s]) an[s] = this.anch[s];
      if (this.seg === 1) { lockY(b, ["L", "R"]); feet = ["L", "R"]; }
      else {
        var prim = M.kick && tl < M.kick.plant ? "L" : null;
        lock(b, an, prim);
        for (var s2 in an) { var Tt = b.w[FOOT[s2][1]]; if (!prim || s2 === prim || Math.hypot(Tt.x - an[s2].x, Tt.z - an[s2].z) < 0.04) feet.push(s2); }
      }
      // the swinging foot through the ground: a scuff (it slows the foot)
      if (M.kick && !this.planted.R) { var lw = lowOf(b, "R") - b.groundAt(b.x, b.z); if (lw < -0.02) this.scuff = Math.max(this.scuff, -lw); }
    }
    // ---- the centre of mass: velocity, acceleration
    if (this.has) {
      var vx = (b.com.x - this.cPrev.x) / h, vy = (b.com.y - this.cPrev.y) / h, vz = (b.com.z - this.cPrev.z) / h;
      if (this.has > 1) this.aY = this.aY * 0.4 + 0.6 * (vy - this.v.y) / h;
      this.v.set(vx, vy, vz);
      var k = Math.min(1, h / 0.08); this.vc.x += (vx - this.vc.x) * k; this.vc.z += (vz - this.vc.z) * k;
    }
    this.cPrev.copy(b.com); this.has++;
    var gyc = b.groundAt(b.x, b.z);
    this.maxCom = Math.max(this.maxCom, b.com.y - gyc - this.com0);
    this.maxHand = Math.max(this.maxHand, Math.max(b.hand.y, b.handL.y) - gyc);
    // ---- take-off. The legs push along their line (toes → centre of mass): the body leaves the ground that way, at
    // the speed the legs were lengthening, when the push is over (the legs straight). What
    // else the pose did is a turn about the toes, which the ground can't throw anyone with.
    if (M.air && !this.fly && !this.landed) {
      var tw = b.w, ux = b.com.x - (tw[21].x + tw[22].x) / 2, uy = b.com.y - (tw[21].y + tw[22].y) / 2, uz = b.com.z - (tw[21].z + tw[22].z) / 2, ul = Math.hypot(ux, uy, uz) || 1;
      var Ld = this.Lp === undefined ? 0 : (ul - this.Lp) / h; this.Lp = ul;
      var Lds = this.Lds = this.Lds === undefined ? 0 : this.Lds * 0.35 + Ld * 0.65;
      var over = tl >= M.air.end;
      if (tl > M.air.from) this.LdMax = Math.max(this.LdMax || 0, Lds);
      if (tl > M.air.from && this.has > 3 && (this.LdMax || 0) > 0.5 && uy > 0 && over) {
        var sp = Math.max(0, this.LdMax || 0);
        if (sp > M.air.vmax) { sp = M.air.vmax; this.maxPush = true; }               // 💪 no faster than these legs push
        ux /= ul; uy /= ul; uz /= ul;
        this.fly = true; this.cB = b.com.clone(); this.planted = { L: false, R: false };
        this.vB = new THREE.Vector3(ux * sp, uy * sp, uz * sp); this.v.copy(this.vB);
        this.took = { t: this.t, v: r2(sp), vy: r2(this.vB.y), vf: r2(this.vB.x * this.F.x + this.vB.z * this.F.z), ang: Math.atan2(this.vB.y, Math.hypot(this.vB.x, this.vB.z)) };
      }
    }
    // ---- balance on the planted feet (not in the air)
    var pushing = M.air && !this.landed && !this.fly && tl > M.air.from;     // (pushing off: the momentum is the jump, not a fall)
    if (!this.fly && feet.length && this.seg !== 1 && this.has > 2 && !pushing) {
      var out = captureOut(b, feet, this.vc.x, this.vc.z, this.box && this.box.held ? this.box : null); this.balMin = Math.min(this.balMin, -out);
      if (out > 0.03) this.outT += h; else this.outT = Math.max(0, this.outT - h);
      if (!this.fell && (this.outT > 0.1 || out > 0.09)) { this.fell = true; this.fellT = r2(tl); this.fellBack = ((_cp.x - this.toe0.x) * this.F.x + (_cp.z - this.toe0.z) * this.F.z) < -0.05;
        if (M.kick) { var aL = this.anch.L; this.fellSide = -((_cp.x - aL.x) * this.Rt.x + (_cp.z - aL.z) * this.Rt.z) > 0.03 ? "over" : -((_cp.x - aL.x) * this.Rt.x + (_cp.z - aL.z) * this.Rt.z) < -0.03 ? "under" : this.fellBack ? "back" : "front"; } this.fellWhy = this.fellWhy || (this.fellBack ? "lost balance backwards" : "lost balance");
        if (M.air && !this.took) this.fellWhy += " in the crouch";
        // (after a jump: which way over the landed feet)
        if (this.landed && M.air) { var la = this.anch, sc = b.rig.root.scale.y || 1, ah = ((_cp.x - (la.L.x + la.R.x) / 2) * this.F.x + (_cp.z - (la.L.z + la.R.z) / 2) * this.F.z) + 0.1 * sc; this.fellBack = ah < 0; this.fellWhy = ah < 0 ? "landed off balance (fell back)" : "landed off balance (fell forward)"; } }
    }
    if (M.kick) this.kickTick(h);
    if (M.lift) this.liftTick(h);
    // ---- the end
    this.checkEnd(tl);
  };
  function lockY(b, feet) { var gy = b.groundAt(b.x, b.z), low = Infinity; feet.forEach(function (s) { low = Math.min(low, lowOf(b, s)); }); shift(b, 0, gy - low, 0); }
  Run.prototype.land = function (lowL, lowR) {
    var b = this.b, gy = b.groundAt(b.x, b.z);
    shift(b, 0, gy - Math.min(lowL, lowR), 0);
    this.fly = false; this.planted = { L: true, R: true }; this.anch = toeSpots(b);
    var vh = Math.hypot(this.vB.x, this.vB.z), w = b.w;
    var knee = Math.max(num(this.f.shLX, 0), num(this.f.shRX, 0));
    // where they landed: the rear heel, along the line from the toes at the start
    var heel = Math.min((w[19].x - this.toe0.x) * this.F.x + (w[19].z - this.toe0.z) * this.F.z, (w[20].x - this.toe0.x) * this.F.x + (w[20].z - this.toe0.z) * this.F.z) - 0.07 * (b.rig.root.scale.y || 1);
    var absorb = 0.62 - 0.2 * clamp(num(this.M.air.absorb.shLX, 0) / 1.2, 0, 1), out = captureOut(b, ["L", "R"], this.vB.x * absorb, this.vB.z * absorb);
    this.landed = { t: this.t, vy: r2(this.vB.y), vh: r2(vh), knee: r2(knee), dist: r2(heel), out: r2(out), air: r2(this.t - this.took.t) };
    if (out > 0.08) {
      var ahead = (_cp.x - w[19].x) * this.F.x + (_cp.z - w[19].z) * this.F.z;
      this.fell = true; this.fellWhy = ahead > 0.05 ? "landed off balance (fell forward)" : ahead < -0.05 ? "landed off balance (fell back)" : "landed off balance";
    }
    this.hard = -this.vB.y > 2.2 && knee < 0.25;
    this.vc.set(this.vB.x * 0.3, 0, this.vB.z * 0.3);
    // the landing: knees soak it up, then they stand
    var a = this.M.air.absorb, from = Object.assign({}, this.f);
    this.landSeg = U.Motion([{ t: 0, f: from }, { t: this.M.air.landT, f: a }, { t: this.M.air.landT + 0.25, f: a }, { t: this.M.air.landT + 0.85, f: {} }], { hand: "R", grip: 0.4, open: 0.4, gripAt: -1 });
    this.t0 = this.t;
  };
  Run.prototype.barCheck = function () {
    var b = this.b, B = this.bar, F = this.F, gy = b.groundAt(b.x, b.z);
    [19, 20, 21, 22, 10, 12, 0].forEach(function (i) {
      var p = b.w[i], al = (p.x - this.toe0.x) * F.x + (p.z - this.toe0.z) * F.z;
      if (al >= B.a - 0.02 && al <= B.a + B.d + 0.02) { var c = p.y - gy - (i >= 21 ? 0.02 : i >= 19 ? 0.05 : 0.06) - B.h; if (c < this.clear) { this.clear = c; this.clearUp = this.vB.y > 0; } if (c < 0) this.hitBar = true; }
    }, this);
  };
  // ---- the kick: the foot meets the ball
  Run.prototype.kickTick = function (h) {
    var b = this.b, B = this.ball, S = FOOT.R, A = b.w[S[0]], T = b.w[S[1]];
    var px = A.x + (T.x - A.x) * 0.45, py = A.y + (T.y - A.y) * 0.45 - 0.025 * (b.rig.root.scale.y || 1), pz = A.z + (T.z - A.z) * 0.45;
    if (this.footHas) this.footV.set((px - this.footP.x) / h, (py - this.footP.y) / h, (pz - this.footP.z) / h);
    this.footP.set(px, py, pz); this.footHas = true;
    if (B) {
      var dx = B.p.x - px, dy = B.p.y - py, dz = B.p.z - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), R = B.r + 0.045;
      if (!this.hits && !this.planted.R) this.minFB = Math.min(this.minFB === undefined ? 9 : this.minFB, Math.max(0, d - R));
      if (d < R && d > 1e-6 && !this.planted.R) {
        var nx = dx / d, ny = dy / d, nz = dz / d, fv = this.footV, scuffK = this.scuff > 0.03 ? 0.6 : 1;
        var vn = (fv.x - B.v.x) * nx + (fv.y - B.v.y) * ny + (fv.z - B.v.z) * nz;
        if (vn > 0.2) {
          var Mf = 0.025 * this.mass, J = vn * (1 + 0.5) * Mf / (Mf + B.m) * scuffK;
          var tx = fv.x - B.v.x - vn * nx, ty = fv.y - B.v.y - vn * ny, tz = fv.z - B.v.z - vn * nz;
          B.v.x += nx * J + tx * 0.15; B.v.y += ny * J + ty * 0.15; B.v.z += nz * J + tz * 0.15;
          if (this.o.aimJ) { var c = Math.cos(this.o.aimJ), s = Math.sin(this.o.aimJ), vx = B.v.x; B.v.x = vx * c + B.v.z * s; B.v.z = -vx * s + B.v.z * c; }
          B.rest = false; B.landed = null; B.t = 0; B.maxY = B.p.y; B.by = b;
          B.p.set(px + nx * R * 1.01, py + ny * R * 1.01, pz + nz * R * 1.01);
          if (B.p.y < this.gy0 + B.r) B.p.y = this.gy0 + B.r;
          if (!this.hits) { this.hitV = r2(fv.length()); this.launch = { speed: r2(B.v.length()), angle: Math.atan2(B.v.y, Math.hypot(B.v.x, B.v.z)), foot: r2(fv.length()), t: this.t }; }
          this.hits++;
        }
      }
      if (!B.rest) U.stepBall(B, h, this.o.groundAt || b.groundAt);
    }
  };
  // ---- the box: both hands on its sides, the fingers under its edges
  Run.prototype.liftTick = function (h) {
    var b = this.b, X = this.box, M = this.M, tl = this.t - this.t0, mid = b.mid;
    var spread = b.hand.distanceTo(b.handL);
    if (!X.held && this.seg === 0 && !this.missed && tl >= M.lift.gripT && tl < M.lift.gripT + h * 1.5 && X.rest) {
      // the palms on the sides: both hands this close to the box's side faces
      var cx = X.p.x - mid.x, cy = X.p.y - mid.y, cz = X.p.z - mid.z;
      if (Math.hypot(cx, cy, cz) < 0.09 + 0.02 * X.h && spread > X.w - 0.08 && spread < X.w + 0.09) { X.held = true; X.rest = false; this.boxOff.set(cx, cy, cz); this.mid0.copy(mid); this.boxV.set(0, 0, 0); }
      else { this.missed = true; this.missD = Math.hypot(cx, cy, cz); this.missWhy = spread > X.w + 0.09 ? "the hands too far apart for the box" : "couldn't reach the box (" + r2(this.missD) + " m off)"; }
    }
    if (X.held) {
      var nx = mid.x + this.boxOff.x, ny = mid.y + this.boxOff.y, nz = mid.z + this.boxOff.z;
      var gyb = b.groundAt(nx, nz); if (ny < gyb + X.h / 2) ny = gyb + X.h / 2;          // (resting on the ground still)
      var vy = (ny - X.p.y) / h; if (this.has > 2) this.boxA = this.boxA * 0.5 + 0.5 * (vy - this.boxV.y) / h; else { vy = 0; this.boxA = 0; }
      this.boxV.set((nx - X.p.x) / h, vy, (nz - X.p.z) / h); X.p.set(nx, ny, nz);
      // 🤏 what the fingers hold: the box's weight and how hard it is moved, shared by two hands
      var q = clamp((this.f.fingR - 0.25) / 0.6, 0, 1), cap = (b.kid ? 55 : b.old ? 75 : 110) * (0.35 + 0.65 * q);
      var need = X.m * Math.max(0, G + this.boxA) / 2 * (ny - gyb > X.h / 2 + 0.01 ? 1 : 0.2);
      if (need > cap) { this.overT = (this.overT || 0) + h; if (this.overT > 0.05) this.letGo("it slipped out of the fingers"); }
      else this.overT = 0;
      if (X.held && spread > X.w + 0.12) this.letGo("the hands came apart");
      if (X.held) {
        var bot = X.p.y - X.h / 2 - gyb; this.boxMax = Math.max(this.boxMax, X.p.y - gyb);
        this.strain = Math.max(this.strain, backMoment(b, this.yaw, X.m, X.p, this.boxA) + Math.max(0, num(this.f.spineX, 0) - 0.75) * 0.8);
        if (this.seg === 0 && tl >= M.lift.holdFrom) { var T = this.o.measure === "lift" ? this.o.target : 0; if (!T || Math.abs(X.p.y - gyb - T) <= (this.o.tol || 0.12)) this.heldFor += h; }
        if (this.seg === 2 && tl >= M.put.relT) this.letGo(bot > 0.03 ? "let go " + Math.round(bot * 100) + " cm up" : "");
      }
    } else if (!X.rest) {
      // falling
      X.v.y -= G * h; X.p.addScaledVector(X.v, h);
      var g2 = b.groundAt(X.p.x, X.p.z);
      if (X.p.y - X.h / 2 <= g2) { X.p.y = g2 + X.h / 2; var imp = -X.v.y; X.v.set(0, 0, 0); X.rest = true; if (imp > 0.9) X.dropped = r2(imp); }
    }
    if (!X.held && this.seg === 0) this.strain = Math.max(this.strain, backMoment(b, this.yaw, 0, null, 0) + Math.max(0, num(this.f.spineX, 0) - 0.75) * 0.8);
  };
  Run.prototype.letGo = function (why) {
    var X = this.box; if (!X.held) return;
    X.held = false; X.rest = false; X.v.copy(this.boxV); if (X.v.y > 0) X.v.y = 0;
    if (why && !this.slip) this.slip = why;
  };
  // carrying: the walk (the game's own walk cycle) with the box held in the hold pose
  Run.prototype.walkFrame = function (tl, h) {
    var b = this.b, f = this.f, hold = this.M.lift.plan.hold, sp = this.walkV, w = 5.6;
    for (var k in f) delete f[k];
    for (var q in hold) f[q] = hold[q];
    var sw = Math.sin(tl * w), cw = Math.cos(tl * w);
    var tip = num(hold.bodyPitch, 0);
    f.thLX = sw * 0.36 - tip; f.shLX = Math.max(0, -cw * 0.4); f.thRX = -sw * 0.36 - tip; f.shRX = Math.max(0, cw * 0.4); f.hipsY = Math.abs(sw) * 0.02; f.fingR = f.fingL = this.M.grip;
    var step = Math.min(sp * h, this.walkLeft); this.walkLeft -= step; this.carried += step;
    b.x += this.F.x * step; b.z += this.F.z * step;
    // (the put-down starts on the next tick: its feet are found in the standing pose, not mid-stride)
    if (this.walkLeft <= 1e-6) this.walkDone = true;
  };
  Run.prototype.checkEnd = function (tl) {
    var M = this.M, Mn = this.motionNow(), o = this.o;
    if (M.lift) {
      if (this.seg === 0 && tl >= M.dur) {
        var X = this.box;
        if (o.carry && X.held && !this.fell) { this.seg = 1; this.t0 = this.t; this.walkV = this.b.kid ? 0.85 : this.b.old ? 0.75 : 1.05; this.walkLeft = Math.max(0, o.carry - 0.0); return; }
        if (X.held) { this.seg = 2; this.t0 = this.t; return; }        // (fallen with it: they put it down where they are)
        if (!X.held && X.rest) this.finish();
        return;
      }
      if (this.seg === 2 && tl >= M.put.dur && (this.box.rest || this.t > 40)) this.finish();
      if (this.t > 40) this.finish();
      return;
    }
    if (M.air) {
      if (this.landSeg && tl >= this.landSeg.dur) this.finish();
      else if (!this.fly && !this.landSeg && tl >= M.dur) this.finish();        // never left the ground
      else if (this.t > 8) this.finish();
      return;
    }
    if (M.kick) {
      var B = this.ball;
      if (tl >= M.dur && (!B || B.rest || B.t > 7 || (!this.hits && tl >= M.dur))) this.finish();
      return;
    }
    if (Mn && tl >= Mn.dur) this.finish();
  };
  Run.prototype.finish = function () {
    if (this.done) return;
    this.done = true;
    var def = DEFS[this.M.kind || this.o.def || "kick"] || DEFS.kick;
    this.res = def.result(this);
    if (this.ball && this.ball.owner === this) this.ball.owner = null;
  };
  // the frame to show in the city: the pose, the body up in the air (metres), where it stands
  Run.prototype.display = function (out) {
    out = out || {}; for (var k in out) delete out[k];
    var src = this.pf || this.f; for (var q in src) out[q] = src[q];
    out.bodyY = r2(this.b.y - this.b.groundAt(this.b.x, this.b.z)) || 0;
    return out;
  };

  /* ---------------- results: the measures, the score, a person's notes and corrections ---------------- */
  function along(run, x, z) { return (x - run.x0) * run.F.x + (z - run.z0) * run.F.z; }
  function lateral(run, x, z) { return -((x - run.x0) * run.Rt.x + (z - run.z0) * run.Rt.z); }      // + left
  function kickResult(run) {
    var B = run.ball, o = run.o, T = o.target, kind = o.measure || "rest", res = { kind: "kick", measure: kind, target: T, miss: r2(run.minFB === undefined ? 1 : run.minFB), fellT: run.fellT, fellSide: run.fellSide || "", fell: run.fell, scuff: r2(run.scuff), hits: run.hits, foot: run.hitV, balance: r2(run.balMin), top: !!run.M.top };
    res.launch = run.launch ? { speed: run.launch.speed, angle: run.launch.angle, foot: run.launch.foot } : null;
    if (B && run.hits) {
      var L = B.landed && B.t > 0.25 && B.landed.t > 0.2 ? B.landed : null, P = kind === "distance" && L ? L : B.p;
      res.along = r2(along(run, P.x, P.z) - along(run, run.ball0.x, run.ball0.z)); res.lat = r2(lateral(run, P.x, P.z) - lateral(run, run.ball0.x, run.ball0.z));
      res.maxH = r2(B.maxY - B.r - run.gy0);
      res.err = r2(kind === "height" ? res.maxH - T : res.along - T);
    } else { res.along = 0; res.lat = 0; res.maxH = 0; res.err = -T; }
    res.note = DEFS.kick.note(res, T, o.tol || 0.8); res.ok = DEFS.kick.ok(res, T, o.tol || 0.8);
    return res;
  }
  function jumpResult(run) {
    var o = run.o, T = o.target, kind = o.measure || "rise", L = run.landed;
    var res = { kind: "jump", measure: kind, target: T, fell: run.fell, fellWhy: run.fellWhy || "", fellT: run.fellT, left: !!run.took, take: run.took ? { v: run.took.v, vy: run.took.vy, vf: run.took.vf } : null, rise: r2(run.maxCom),
      reach: r2(run.maxHand), dist: L ? L.dist : 0, air: L ? L.air : 0, hard: !!run.hard, clear: run.bar ? r2(run.clear === Infinity ? -1 : run.clear) : null, hitBar: !!run.hitBar, top: !!run.M.top || !!run.maxPush, balance: r2(run.balMin) };
    res.along = res.dist; res.lat = 0;
    res.err = r2(kind === "distance" ? res.dist - T : kind === "reach" ? res.reach - T : kind === "over" ? (res.clear !== null ? res.clear : -T) : res.rise - T);
    if (kind === "over") {
      // past the bar: the heels landed beyond it; how high the feet got (the clearance they'd have had, if they never got there)
      res.need = r2(run.bar.a + run.bar.d + 0.05); res.footTop = r2(run.footTop === undefined ? 0 : run.footTop);
      // (caught it coming down and short of it, the feet higher than the bar before: it was the distance, not the height)
      res.reached = run.clear !== Infinity; res.early = !!run.clearUp;
      if (L && res.dist < res.need) res.short = true;
      res.hcl = r2(!res.reached ? res.footTop - run.bar.h : res.early || !res.short ? res.clear : Math.max(res.clear, Math.min(0.03, res.footTop - run.bar.h)));
    }
    res.note = DEFS.jump.note(res, T, o.tol || 0.06); res.ok = DEFS.jump.ok(res, T, o.tol || 0.06);
    return res;
  }
  function liftResult(run) {
    var o = run.o, X = run.box, T = o.target, kind = o.measure || "lift";
    var res = { kind: "lift", measure: kind, target: T, fell: run.fell, fellBack: !!run.fellBack, fellT: run.fellT, missD: r2(run.missD || 0), missed: run.missed ? run.missWhy : "", slip: run.slip, dropped: X.dropped || 0, held: r2(run.heldFor), height: r2(run.boxMax),
      strain: r2(run.strain), carried: r2(run.carried), balance: r2(run.balMin), reachErr: run.M.lift.plan.reachErr, mass: X.m };
    var gy = run.b.groundAt(X.p.x, X.p.z);
    res.placed = X.rest && !X.held && X.p.y - X.h / 2 - gy < 0.02;
    res.along = r2(along(run, X.p.x, X.p.z) - along(run, run.box0.x, run.box0.z)); res.lat = r2(lateral(run, X.p.x, X.p.z) - lateral(run, run.box0.x, run.box0.z));
    res.err = r2(kind === "carry" ? res.along - T : res.height - T);
    res.note = DEFS.lift.note(res, T, o.tol || 0.12); res.ok = DEFS.lift.ok(res, T, o.tol || 0.12);
    return res;
  }

  var DEFS = {};
  DEFS.kick = { id: "kick", kind: "kick", name: "kick a ball", icon: "⚽", objects: ["football"], contact: "foot", params: KICK_P, phases: KICK_PH, refParts: ["legs", "arms", "trunk"], build: buildKick, result: kickResult,
    measures: ["rest", "distance", "height"], measure: { kind: "rest" }, tol: 0.8, words: ["kick", "football", "soccer", "pass", "punt", "dribble", "step", "walk", "run", "leg", "swing"],
    score: function (res, T, tol) {
      if (!res.hits) return 10 + 0.5 * T + 6 * res.miss + (res.fell ? 1 : 0);
      var f = res.measure === "height" ? Math.abs(res.maxH - T) : Math.abs(res.err) + 0.6 * Math.abs(res.lat);
      if (res.fell) f += 1.5 + 0.2 * T; if (res.scuff > 0.03) f += 0.5;
      return f;
    },
    ok: function (res, T, tol) { return !!res.hits && !res.fell && (res.measure === "height" ? Math.abs(res.maxH - T) <= tol : Math.abs(res.err) <= tol && Math.abs(res.lat) <= Math.max(0.7, 0.12 * T)); },
    note: function (res, T, tol) {
      var s = [];
      if (!res.hits) s.push("missed the ball");
      else {
        if (res.measure === "height") s.push(res.maxH < T ? r1(T - res.maxH) + " m too low" : r1(res.maxH - T) + " m too high");
        else if (res.err < -tol) s.push(r1(-res.err) + " m short"); else if (res.err > tol) s.push(r1(res.err) + " m too far"); else s.push("on the spot (" + (res.err >= 0 ? "+" : "") + r1(res.err) + " m)");
        if (Math.abs(res.lat) > 0.7) s.push(r1(Math.abs(res.lat)) + " m to the " + (res.lat > 0 ? "left" : "right"));
        if (res.launch && res.launch.angle > 0.6 && res.measure !== "height") s.push("it went up too much");
      }
      if (res.scuff > 0.03) s.push("the foot scuffed the ground");
      if (res.fell) s.push("lost balance");
      if (res.top && res.err < -tol) s.push("leg at full speed");
      return s.join(", ");
    },
    correct: function (def, p, res, T) {
      if (res.ok) return p;
      if (!res.hits) { p.ballAt = clamp(p.ballAt - 0.06, -0.1, 0.5); p.side = clamp(p.side * 0.6, -0.15, 0.25); }
      if (res.scuff > 0.03) { p.kneeHit = clamp(p.kneeHit + 0.15, 0, 1.4); p.stand = clamp(p.stand - 0.05, 0, 0.6); }
      if (res.fell) {
        // which way they toppled: over the standing foot (too much weight moved), away from it (not enough), back or forward
        if (res.fellSide === "over") p.shift = clamp(p.shift - 0.04, 0, 0.35); else if (res.fellSide === "under") p.shift = clamp(p.shift + 0.04, 0, 0.35);
        else if (res.fellSide === "back") { p.lean = clamp(p.lean + 0.1, -0.4, 0.5); p.back = clamp(p.back - 0.1, 0, 1.4); } else { p.lean = clamp(p.lean - 0.1, -0.4, 0.5); p.through = clamp(p.through - 0.1, 0, 1.6); }
        p.arms = clamp(p.arms + 0.1, 0, 1.2); p.windT = clamp(p.windT * 1.1, 0.2, 1);
      }
      if (res.hits && !res.fell) {
        var d = res.measure === "height" ? res.maxH : res.along;
        if (d > 0.3) p.swingT = clamp(p.swingT * clamp(Math.sqrt(d / T), 0.6, 1.5), 0.08, 0.8);
        if (res.top && d < T - 0.5) { p.back = clamp(p.back + 0.1, 0, 1.4); p.through = clamp(p.through + 0.1, 0, 1.6); }
        // off the line: the foot met the ball off its middle (it goes the way the contact pushes it) and/or they faced off the line
        if (res.measure !== "height" && Math.abs(res.lat) > 0.3 && res.along > 1) { var off = Math.atan2(res.lat, res.along); p.side = clamp(p.side + 0.1 * off, -0.15, 0.25); p.aim = clamp(p.aim - 0.35 * off, -0.25, 0.25); }
        if (res.measure !== "height" && res.launch && res.launch.angle > 0.6) p.lean = clamp(p.lean + 0.08, -0.4, 0.5);
      }
      return p;
    },
    lesson: function (base, tried, res) {
      if (res.fell && res.fellSide === "under" && base.shift <= tried.shift + 0.02) base.shift = clamp(tried.shift + 0.04, 0, 0.35);
      if (res.fell && res.fellSide === "over" && base.shift >= tried.shift - 0.02) base.shift = clamp(tried.shift - 0.04, 0, 0.35);
      return base;
    },
    goal: function (T, m) { return m === "height" ? "Kick the football up as high as " + T + " m." : "Kick the football (on the ground in front of you) so it " + (m === "distance" ? "first lands " : "comes to rest ") + T + " m ahead, on the line."; },
    measureText: function (m) { return m.kind === "height" ? "up " + m.target + " m" : (m.kind === "distance" ? "lands " : "to ") + m.target + " m ±" + m.tol; }
  };
  DEFS.jump = { id: "jump", kind: "jump", name: "jump", icon: "🦘", objects: [], contact: "body", params: JUMP_P, phases: JUMP_PH, refParts: ["crouch", "arms", "legs"], build: buildJump, result: jumpResult,
    measures: ["rise", "distance", "over", "reach"], measure: { kind: "rise" }, tol: 0.06, words: ["jump", "hop", "leap", "skip", "squat", "crouch", "sit", "bow", "kick", "stand"],
    // over a bar, in two stages: high enough (the feet's clearance, or what it would have been), then far enough (past it)
    score: function (res, T, tol) {
      if (!res.left) return 3 + T + Math.max(0, T - res.rise);
      var f;
      if (res.measure === "over") { var hc = res.hcl === undefined ? res.clear : res.hcl; f = Math.max(0, 0.03 - hc) * 3 + (res.short ? 0.4 + 2 * Math.max(0, res.need - res.dist) : 0) + (res.hitBar ? 0.4 : 0) + 0.15 * Math.max(0, hc - 0.1); }
      else f = Math.abs(res.err);
      if (res.measure === "reach") f += 0.15 * Math.max(0, res.err - 0.1);             // (no higher than it takes)
      if (res.fell) f += res.measure === "over" ? 0.5 : 1 + 0.5 * T; if (res.hard) f += 0.06;     // (over a bar: the landing is the last stage)
      if (!DEFS.jump.ok(res, T, tol)) f += 0.3;                                       // (a try that didn't do it is never as good as one that did)
      return f;
    },
    ok: function (res, T, tol) {
      if (!res.left || res.fell) return false;
      if (res.measure === "over") return res.clear >= 0.02 && !res.hitBar && !res.short;
      if (res.measure === "reach") return res.reach >= T;
      return Math.abs(res.err) <= tol;
    },
    note: function (res, T, tol) {
      var s = [];
      if (!res.left) s.push("never left the ground (" + Math.round(res.rise * 100) + " cm up)");
      else {
        if (res.measure === "over") {
          if (!res.reached) s.push("didn't get to the bar (landed " + Math.max(0, Math.round((res.need - res.dist) * 100)) + " cm short of past it)", res.hcl >= 0.02 ? "high enough (feet " + Math.round(res.footTop * 100) + " cm up)" : "feet only " + Math.round(Math.max(0, res.footTop) * 100) + " cm up");
          else { s.push(res.clear >= 0.02 ? "cleared it by " + Math.round(res.clear * 100) + " cm" : res.hitBar ? "caught the bar " + (res.early ? "on the way up" : "coming down") + " (" + Math.round(-res.clear * 100) + " cm low)" : "only just"); if (res.short) s.push("came down on it"); }
        }
        else if (res.measure === "distance") s.push(res.err < -tol ? r2(-res.err) + " m short (" + r2(res.dist) + " m)" : res.err > tol ? r2(res.err) + " m too far" : "on the mark (" + r2(res.dist) + " m)");
        else if (res.measure === "reach") s.push(res.reach >= T ? "reached it (" + r2(res.reach) + " m)" : Math.round((T - res.reach) * 100) + " cm too low to reach");
        else s.push(res.err < -tol ? Math.round(-res.err * 100) + " cm too low (" + Math.round(res.rise * 100) + " cm)" : res.err > tol ? Math.round(res.err * 100) + " cm too high" : "just right (" + Math.round(res.rise * 100) + " cm up)");
      }
      if (res.fell) s.push(res.fellWhy || "fell");
      if (res.hard) s.push("landed stiff");
      if (res.top && res.err < -tol) s.push("legs pushing as fast as they can");
      return s.join(", ");
    },
    correct: function (def, p, res, T) {
      var m = res.measure;
      if (res.ok) return p;                                                            // (it worked: do it again just so)
      if (!res.left) { p.pushT = clamp(p.pushT * 0.7, 0.12, 0.8); p.crouch = clamp(p.crouch + 0.15, 0.3, 2.0); return p; }
      if (m === "rise" || m === "reach") { var need = m === "reach" ? T - res.reach : T - res.rise; if (Math.abs(need) > 0.02) p.pushT = clamp(p.pushT * clamp(1 - need * 1.2, 0.7, 1.3), 0.12, 0.8); if (m === "reach" && need > 0) p.armUp = clamp(p.armUp - 0.3, -3, 0); }
      // short: a harder push first (the drive only a little: too much tips them over), the legs further forward; too far: the other way
      if (m === "distance") {
        var dd = T - res.dist, q = dd / Math.max(0.3, T);
        // (the legs already pushing as fast as they can: a flatter, more forward jump, a push off the toes and the knees up sooner)
        if (dd > 0 && res.top) { p.drive = clamp(p.drive + clamp(0.35 * dd, 0.05, 0.15), -0.3, 1.1); p.reach = clamp(p.reach + clamp(0.3 * dd, 0.05, 0.15), 0, 1.4); p.toe = clamp(p.toe + 0.15, 0, 0.9); p.tuckT = clamp(p.tuckT * 0.7, 0.02, 0.5); }
        else if (dd > 0) { p.pushT = clamp(p.pushT * clamp(1 - 0.35 * q, 0.8, 0.97), 0.12, 0.8); p.drive = clamp(p.drive + clamp(0.2 * dd, 0.02, 0.1), -0.3, 1.1); p.reach = clamp(p.reach + clamp(0.3 * dd, 0.03, 0.15), 0, 1.4); }
        else { p.pushT = clamp(p.pushT * clamp(1 - 0.3 * q, 1.03, 1.2), 0.12, 0.8); p.drive = clamp(p.drive + clamp(0.15 * dd, -0.1, -0.02), -0.3, 1.1); p.reach = clamp(p.reach - 0.05, 0, 1.4); }
      }
      if (m === "over") {
        // what the note says, by how much: caught the bar / feet too low → a harder push and the knees up sooner; short of it → further forward
        var hc = res.hcl === undefined ? res.clear : res.hcl, low = 0.04 - hc;
        // (caught on the way up: they went forward too soon, flat; a steeper jump)
        if (low > 0 && res.reached && res.early) p.drive = clamp(p.drive - clamp(0.8 * low, 0.04, 0.15), -0.3, 1.1);
        if (low > 0) { p.pushT = clamp(p.pushT * clamp(1 - 1.2 * low, 0.75, 0.95), 0.12, 0.8); p.tuck = clamp(p.tuck + clamp(2.5 * low, 0.1, 0.4), 0, 2.2); p.tuckT = clamp(p.tuckT * 0.85, 0.02, 0.5); if (res.top) { p.crouch = clamp(p.crouch + 0.1, 0.3, 2); p.armUp = clamp(p.armUp - 0.3, -3, 0); } }
        // (short of it but high enough: the jump must be longer — further forward and a harder push, or the feet come down on the bar)
        if (res.short) { var sh = Math.max(0, res.need - res.dist); p.drive = clamp(p.drive + clamp(0.7 * sh, 0.06, 0.3), -0.3, 1.1); p.reach = clamp(p.reach + clamp(0.4 * sh, 0.04, 0.2), 0, 1.4); if (low <= 0) p.pushT = clamp(p.pushT * clamp(1 - 0.5 * sh, 0.85, 0.96), 0.12, 0.8); }
        else if (hc > 0.2 && !res.fell) p.pushT = clamp(p.pushT * 1.06, 0.12, 0.8);         // (higher than it takes)
      }
      // fell on landing: forward, the feet came down behind (swing them further forward); back, too far ahead of the body (less, and softer knees)
      if (res.fell && /crouch/.test(res.fellWhy)) { if (/back/.test(res.fellWhy)) { p.hip = clamp(p.hip - 0.15, -0.3, 1); p.lean = clamp(p.lean + 0.12, 0, 1.1); p.crouch = clamp(p.crouch - 0.1, 0.3, 2); } else { p.hip = clamp(p.hip + 0.1, -0.3, 1); p.lean = clamp(p.lean - 0.1, 0, 1.1); } }
      else if (res.fell) { if (/forward/.test(res.fellWhy)) { p.reach = clamp(p.reach + 0.2, 0, 1.4); p.lean = clamp(p.lean - 0.1, 0, 1.1); p.land = clamp(p.land + 0.15, 0, 1.6); } else if (/landed/.test(res.fellWhy)) { p.reach = clamp(p.reach - 0.2, 0, 1.4); p.land = clamp(p.land + 0.25, 0, 1.6); p.lean = clamp(p.lean + 0.08, 0, 1.1); } else { p.reach = clamp(p.reach - 0.1, 0, 1.4); p.drive = clamp(p.drive - 0.08, -0.3, 1.1); p.land = clamp(p.land + 0.15, 0, 1.6); } }
      if (res.hard) p.land = clamp(p.land + 0.2, 0, 1.6);
      // (the legs can't push any faster: the arms swung harder, a push off the toes, and for a long jump the knees pulled up to stay in the air longer)
      if (res.top && res.err < -0.05) { p.crouch = clamp(p.crouch + 0.1, 0.3, 2); p.armUp = clamp(p.armUp - (m === "distance" ? 0.5 : 0.3), -3, 0); p.armBack = clamp(p.armBack + 0.15, 0, 1); p.toe = clamp(p.toe + 0.12, 0, 0.9); if (m === "distance") p.tuck = clamp(p.tuck + 0.2, 0, 2.2); }
      return p;
    },
    // (what went wrong teaches them even when it wasn't their best: a fall or a stiff landing → softer knees next time)
    lesson: function (base, tried, res) {
      if ((res.fell || res.hard) && base.land <= tried.land + 0.05) base.land = clamp(tried.land + (res.fell ? 0.15 : 0.1), 0, 1.6);
      // (fell back off the landed feet with the legs this far forward, and not short: not that far again)
      if (res.fell && /landed off balance \(fell back/.test(res.fellWhy || "") && !(res.err < -0.1) && base.reach >= tried.reach - 0.05) base.reach = clamp(tried.reach - 0.15, 0, 1.4);
      return base;
    },
    goal: function (T, m) { return m === "distance" ? "A standing long jump: land " + T + " m ahead of where the toes were." : m === "over" ? "Jump over a bar " + T + " m high, 35 cm in front of the toes, and land on your feet." : m === "reach" ? "Jump and reach up with a hand to " + T + " m above the ground." : "Jump straight up: the hips should rise " + Math.round(T * 100) + " cm."; },
    measureText: function (m) { return m.kind === "distance" ? r2(m.target) + " m far" : m.kind === "over" ? "over " + Math.round(m.target * 100) + " cm" : m.kind === "reach" ? "reach " + r2(m.target) + " m" : Math.round(m.target * 100) + " cm up"; }
  };
  DEFS.lift = { id: "lift", kind: "lift", name: "lift a box", icon: "📦", objects: ["box"], contact: "hands", params: LIFT_P, phases: LIFT_PH, refParts: ["crouch", "arms", "trunk"], build: buildLift, result: liftResult,
    measures: ["lift", "carry"], measure: { kind: "lift" }, tol: 0.12, words: ["lift", "pick", "carry", "squat", "crouch", "bend", "bow", "sit", "hug", "hold", "catch", "walk"],
    // in stages: get the hands on it (a miss is worse than anything after), hold it, keep the balance and the back, then the height or the carry
    score: function (res, T, tol) {
      var f = 0;
      if (res.missed) return 9 + 5 * res.missD + (res.fell ? 0.5 : 0) + 0.3 * res.strain;
      // (a fall: the further out of balance, the worse — so a try that nearly stayed up is the one to build on)
      if (res.slip) f += 1.5; if (res.dropped) f += 1; if (res.fell) f += 1.5 + 1.5 * clamp(-res.balance, 0, 0.5);
      f += res.measure === "carry" ? (res.placed ? 0 : 1) + 0.5 * Math.max(0, Math.abs(res.err) - tol) : Math.abs(res.err) + Math.max(0, 1 - res.held) * 0.8;
      f += 1.6 * Math.max(0, res.strain - 0.6) + 0.3 * res.strain;                   // a strained back: they'd rather not
      if (!DEFS.lift.ok(res, T, tol)) f += 0.3;
      return f;
    },
    ok: function (res, T, tol) {
      if (res.missed || res.slip || res.dropped || res.fell || res.strain > 1.05) return false;
      if (res.measure === "carry") return res.placed && Math.abs(res.err) <= Math.max(tol, 0.3);
      return Math.abs(res.err) <= tol && res.held >= 0.9 && res.placed;
    },
    note: function (res, T, tol) {
      var s = [];
      if (res.missed) s.push(res.missed);
      if (res.slip) s.push(res.slip + (/slipped/.test(res.slip) ? " — hold tighter" : ""));
      if (res.dropped) s.push("dropped it (" + r1(res.dropped) + " m/s)");
      if (!res.missed && !res.slip) {
        if (res.measure === "carry") s.push(res.placed && !res.dropped ? "carried " + r1(res.carried) + " m and put it down" : "carried " + r1(res.carried) + " m");
        else s.push(Math.abs(res.err) <= tol ? "held it at " + r2(res.height) + " m" : res.err < 0 ? Math.round(-res.err * 100) + " cm too low" : Math.round(res.err * 100) + " cm too high");
      }
      if (res.strain > 0.8) s.push("back strained (" + Math.round(res.strain * 100) + "%)");
      if (res.fell) s.push("lost balance");
      return s.join(", ");
    },
    correct: function (def, p, res, T) {
      if (res.ok) return p;
      // couldn't reach it: closer to it by about how far off the hands were, and lower
      if (res.missed) { if (/apart/.test(res.missed)) p.stand = clamp(p.stand - 0.05, 0.12, 0.7); else { p.bend = clamp(p.bend + 0.1, 0, 1.5); p.knee = clamp(p.knee + 0.2, 0, 2.2); p.stand = clamp(p.stand - clamp(0.8 * res.missD, 0.05, 0.2), 0.12, 0.7); } }
      // slipped: tighter fingers, and (when they can't close any tighter) a slower, gentler lift
      if (res.slip || res.dropped && !res.placed) { p.liftT = clamp(p.liftT * (p.grip >= 1.45 ? 1.35 : 1.15), 0.3, 2.2); p.grip = clamp(p.grip + 0.3, 0, 1.6); }
      if (/let go/.test(res.slip || "")) { p.knee = clamp(p.knee + 0.15, 0, 2.2); p.bend = clamp(p.bend + 0.08, 0, 1.5); }
      if (res.strain > 0.7) { p.knee = clamp(p.knee + 0.2, 0, 2.2); p.bend = clamp(p.bend - 0.15, 0, 1.5); p.stand = clamp(p.stand - 0.05, 0.12, 0.7); p.holdIn = clamp(p.holdIn - 0.05, 0.12, 0.55); }
      // toppled: backwards, the hips sat too far back (less, lean over it more); forwards, the other way (sit back, a straighter back)
      if (res.fell) { p.feet = clamp(p.feet + 0.06, 0, 0.45); if (res.fellBack) { p.sit = clamp(p.sit - 0.08, 0.3, 1); p.bend = clamp(p.bend + 0.08, 0, 1.5); } else { p.sit = clamp(p.sit + 0.08, 0.3, 1); p.holdLean = clamp(p.holdLean - 0.06, -0.3, 0.4); p.stand = clamp(p.stand - 0.04, 0.12, 0.7); } }
      return p;
    },
    // (a slip teaches them even when it wasn't their best: tighter fingers)
    lesson: function (base, tried, res) {
      if ((res.slip && /slipped/.test(res.slip)) && base.grip <= tried.grip + 0.15) base.grip = clamp(tried.grip + 0.3, 0, 1.6);
      return base;
    },
    goal: function (T, m) { return m === "carry" ? "Pick the box up from the ground, carry it " + T + " m and put it down there without dropping it." : "Lift the box from the ground and hold it with its middle " + T + " m above the ground for a second, then put it down."; },
    measureText: function (m) { return m.kind === "carry" ? "carry " + r1(m.target) + " m" : "to " + r2(m.target) + " m"; }
  };
  ["kick", "jump", "lift"].forEach(function (k) { DEFS[k].build.kind = k; });
  /* 🎚 what matters for each skill and measure: how often a try changes a parameter and by how much (a person
     trying to jump over a bar works on the push, the drive and the knees, not on how the face looks); 1 when
     not named, 0 never changed by trying (effort: the face and muscles only, no part of the physics) */
  var STEPS = {
    kick: { "*": { effort: 0, swingT: 1.6, back: 1.2, through: 1.2, ballAt: 0.8, windT: 0.4, toe: 0.6, side: 0.5, aim: 0.6 } },
    jump: { "*": { effort: 0, downT: 0.3, toe: 0.4 },
      rise: { pushT: 1.8, crouch: 1.2, armUp: 0.8, drive: 0.3, tuck: 0.2, tuckT: 0.2, reach: 0.3 },
      reach: { pushT: 1.6, crouch: 1.1, armUp: 1.4, drive: 0.3, tuck: 0.2, tuckT: 0.2, reach: 0.3 },
      distance: { drive: 1.8, pushT: 1.3, reach: 1.3, land: 1, lean: 0.7, crouch: 0.8, tuck: 0.8, tuckT: 0.8, armUp: 1.2, armBack: 0.6, toe: 1 },
      over: { pushT: 1.6, drive: 1.6, tuck: 1.4, tuckT: 0.9, reach: 1.1, land: 0.9, crouch: 0.9, armUp: 0.6, hip: 0.5, armBack: 0.5 } },
    lift: { "*": { effort: 0, downT: 0.3, liftT: 0.7, grip: 1.2, knee: 1.2, sit: 1.2, bend: 1.2, stand: 1, holdIn: 1, holdLean: 1, feet: 0.8 } }
  };
  function stepsOf(def, measure) {
    var S = STEPS[def.id] || {}, a = S["*"] || {}, b = S[measure] || {};
    return def.params.map(function (q) { var v = b[q[0]] !== undefined ? b[q[0]] : a[q[0]] !== undefined ? a[q[0]] : 1; return v; });
  }
  // the kit's learner: the throw's (js/06z-skills.js), with these steps, and a correction that made it worse undone
  function learnerOf(def, start, o) { return new U.Learner(def, start, Object.assign({ w: stepsOf(def, o.measure), revert: true, fixBase: true, keepOk: true, bisect: o.measure !== "over" && o.measure !== "carry" }, o)); }
  // the runner's kind on every motion it builds
  function built(def, p, body, ex, o) { var M = def.id === "lift" ? buildLift(p, body, ex, o) : def.build(p, body, ex); M.kind = def.id; return M; }

  /* headless: one try (tests, the out-of-sight learner, the panel's "how would it go") */
  function attempt(body, id, p, T, o) {
    o = o || {};
    var def = DEFS[id], box = def.id === "lift" ? boxOf(o.box, body.kid, body.old) : null;
    var holdH = o.measure === "lift" ? T : body.measure().height * 0.48;
    var M = built(def, p, body, o.ex, { box: box, holdH: holdH });
    if (M.swingT) p.swingT = M.swingT; if (M.pushT) p.pushT = M.pushT;
    var run = new Run(body, M, { measure: o.measure || def.measure.kind, target: T, tol: o.tol || def.tol, ball: def.id === "kick" ? (o.ball || football()) : null, ballAt: p.ballAt, side: p.side, aim: p.aim, aimJ: o.aimJ || 0,
      bar: o.measure === "over" ? { at: 0.35, h: T, d: 0.08 } : null, box: box, carry: o.measure === "carry" ? T : 0, groundAt: o.groundAt });
    var g = 0;
    while (!run.step(1 / 30) && g++ < 1500) { /* (up to 50 s) */ }
    body.x = run.x0; body.z = run.z0; body.y = run.gy0; body.yaw = run.yaw;
    return run.res || { note: "?", err: -T };
  }


  /* ================= 📚 the library: the skills the city can have, and where a first try comes from ================= */
  // the ready list (a skill pack or you can add more: any base, measure and target)
  var LIB = {
    kick: { base: "kick", name: "Kick a ball", icon: "⚽", measure: { kind: "rest", target: 6, kid: 4, tol: 0.8 } },
    jump: { base: "jump", name: "Jump up", icon: "🦘", measure: { kind: "rise", target: 0.3, kid: 0.22, tol: 0.06 } },
    jump_far: { base: "jump", name: "Jump forward", icon: "🦘", measure: { kind: "distance", target: 1.0, kid: 0.7, tol: 0.1 } },
    jump_over: { base: "jump", name: "Jump over a low bar", icon: "🚧", measure: { kind: "over", target: 0.3, kid: 0.2, tol: 0.03 } },
    jump_reach: { base: "jump", name: "Jump and reach up", icon: "🙌", measure: { kind: "reach", target: 2.3, kid: 1.75, tol: 0.05, perHeight: true } },
    lift: { base: "lift", name: "Lift a box", icon: "📦", measure: { kind: "lift", target: 1.0, kid: 0.75, tol: 0.12 } },
    carry: { base: "lift", name: "Lift & carry", icon: "📦", measure: { kind: "carry", target: 4, kid: 2.5, tol: 0.5 } }
  };
  // what each measure can be asked for (an AI or a pack is held to these)
  var RANGE = { rest: [1, 25, 0.8], distance: [0.3, 2.6, 0.1], height: [0.3, 6, 0.4], rise: [0.05, 0.7, 0.06], over: [0.08, 0.9, 0.03], reach: [1.2, 3.2, 0.05], lift: [0.2, 1.6, 0.12], carry: [0.5, 12, 0.5] };
  function mem() { return U.mem(); }
  function recOf(id) { return mem().skills[id] || null; }
  function baseOf(id) { var s = recOf(id); return (s && DEFS[s.base] && s.base) || (LIB[id] && LIB[id].base) || null; }
  function owns(s) { return !!(s && DEFS[s.base]); }
  function kitRec(id, o) {
    var L = LIB[id], s = U.skillRec(id, o || (L ? { name: L.name, base: L.base, measure: { kind: L.measure.kind, target: L.measure.target, tol: L.measure.tol } } : null));
    if (!DEFS[s.base] && L) s.base = L.base;
    if (!s.measure && L) s.measure = { kind: L.measure.kind, target: L.measure.target, tol: L.measure.tol };
    return s;
  }
  // the measure for this body: a child's own target; a reach scaled to their height
  function measureOf(id, body) {
    var s = recOf(id), L = LIB[id], m = (s && s.measure) || (L && L.measure) || DEFS[baseOf(id) || "jump"].measure, lm = L && L.measure;
    var T = num(m.target, lm ? lm.target : 1);
    if (body && body.kid && lm && lm.kid && (!s || !s.custom)) T = lm.kid;
    if (body && ((lm && lm.perHeight) || m.perHeight)) T = r2(T * body.measure().height / 1.72);
    var R = RANGE[m.kind] || [0, 99, 0.1];
    return { kind: m.kind, target: clamp(T, R[0], R[1]), tol: num(m.tol, R[2]) };
  }
  function bestP(id) { var s = recOf(id); return s && s.best && s.best.ok && s.best.p ? s.best.p : null; }
  var bend = function (r) { return U.maxOf(r, null, function (q) { return Math.max(num(q.shLX, 0), num(q.shRX, 0)); }).v; };
  // a part of a reference into a skill's parameters (the AI names them; the seeds use them)
  function takePart(base, p, r, part, used) {
    if (!r || !r.S) return false;
    var mx = function (f) { return U.maxOf(r, null, f).v; };
    if (part === "crouch") {
      var k = bend(r); if (k < 0.25) return false;
      if (base === "jump") p.crouch = clamp(k, 0.3, 2); else if (base === "lift") { p.knee = clamp(k * 1.3, 0, 2.2); p.bend = clamp(Math.max(p.bend, mx(function (q) { return num(q.spineX, 0); })), 0, 1.5); } else p.stand = clamp(k * 0.3, 0, 0.6);
    } else if (part === "arms" || part === "arm") {
      var back = mx(function (q) { return Math.max(num(q.uArmRX, 0), num(q.uArmLX, 0)); }), up = -mx(function (q) { return -Math.min(num(q.uArmRX, 0), num(q.uArmLX, 0)); });
      if (base === "jump") { p.armBack = clamp(back, 0, 1); p.armUp = clamp(up, -3, 0); } else if (base === "kick") p.arms = clamp(mx(function (q) { return Math.abs(num(q.uArmRZ, 0)); }) + 0.2, 0, 1.2);
      else { var g = mx(function (q) { return Math.max(num(q.fingR, 0), num(q.fingL, 0)); }); if (g < 0.4) return false; p.grip = clamp(g, 0, 1.6); }
    } else if (part === "legs") {
      var bk = mx(function (q) { return Math.max(num(q.thRX, 0), num(q.thLX, 0)); }), th = mx(function (q) { return -Math.min(num(q.thRX, 0), num(q.thLX, 0)); });
      if (bk + th < 0.3) return false;
      if (base === "kick") { p.back = clamp(bk * 1.4, 0, 1.4); p.through = clamp(th * 1.4, 0, 1.6); p.knee = clamp(bend(r) * 1.2, 0, 2.2); p.swingT = clamp(r.dur * 0.3, 0.12, 0.8); p.shift = Math.max(p.shift, 0.1); p.arms = Math.max(p.arms, 0.4); }
      else if (base === "jump") { p.drive = clamp(Math.max(p.drive, th * 0.8), -0.3, 1.1); p.reach = clamp(th, 0, 1.4); }
      else p.feet = clamp(mx(function (q) { return Math.abs(num(q.thRZ, 0)); }), 0, 0.45);
    } else if (part === "trunk") {
      p.lean = clamp(mx(function (q) { return num(q.spineX, 0); }), base === "kick" ? -0.4 : 0, base === "kick" ? 0.5 : 1.1);
    } else if (part === "grip") {
      var gg = mx(function (q) { return Math.max(num(q.fingR, 0), num(q.fingL, 0)); }); if (gg < 0.4) return false;
      if (base === "lift") p.grip = clamp(gg, 0, 1.6); else return false;
    } else return false;
    used.push({ id: r.id, name: r.name, part: part });
    return true;
  }
  /* 🧠 "knows all": a first try built from what the city already knows. Each learned skill is a
     reference for the next: a jump forward from the jump (the crouch and push) and the kick's leg swing;
     a jump over from the jump and the crouch; a carry from the lift (and the game's walk); a lift's
     crouch from the pick-up (js/06z-skills.js) and the grip from the throw. Else the game's own
     moves and your actions (a run's leg swing for a kick, a sit or squat for a crouch). */
  function seedKit(id, body, refs) {
    var base = baseOf(id), def = DEFS[base], kid = body && body.kid, p = U.poorOf(def), used = [], own = recOf(id);
    if (own && own.seed) return { p: U.clean(def, Object.assign(p, own.seed)), used: (own.refs || []).slice() };     // (➕ made from your action or a skill)
    refs = (refs || U.refIndex()).filter(function (r) { return KIDS.refForChild(kid, r); });   // 🛡 js/00c-children.js
    var byId = function (rid) { return refs.filter(function (r) { return r.id === rid; })[0]; };
    var from = function (sid, part, keys) {
      var q = bestP(sid), s = recOf(sid); if (!q || sid === id || !KIDS.skillForChild(kid, s)) return false;   // 🛡 js/00c-children.js
      keys.forEach(function (k) { if (q[k] !== undefined && def.params.some(function (d) { return d[0] === k; })) p[k] = q[k]; });
      used.push({ id: "s:" + sid, name: s.name, part: part }); return true;
    };
    var crouch = refs.filter(function (r) { return /sit|squat|crouch|pick|kneel|bow|jump/i.test(r.name) && bend(r) > 0.4; }).sort(function (a, b) { return bend(b) - bend(a); })[0];
    var run = byId("b:run") || refs.filter(function (r) { return /run|walk|step/i.test(r.name); })[0];
    if (base === "kick") {
      if (!from("kick", "the kick", def.params.map(function (q) { return q[0]; }))) {
        if (run) takePart("kick", p, run, "legs", used);
        var J = bestP("jump"); if (J) { p.stand = clamp(J.land * 0.3, 0, 0.6); used.push({ id: "s:jump", name: recOf("jump").name, part: "the soft knee" }); }
      }
    } else if (base === "jump") {
      var meas = measureOf(id, body).kind, all = ["crouch", "hip", "lean", "armBack", "armUp", "downT", "pushT", "toe", "land", "effort"];
      var got = from("jump", "the crouch and push", all);
      if (!got) { if (crouch) takePart("jump", p, crouch, "crouch", used); var bj = byId("b:jump"); if (bj) takePart("jump", p, bj, "arms", used); }
      var K = bestP("kick");
      if (meas === "distance") {
        if (!from("jump_over", "the drive", ["drive", "reach"]) && K) { p.drive = clamp(0.25 + K.through * 0.35, -0.3, 1.1); p.reach = clamp(K.through * 0.6, 0, 1.4); p.pushT = clamp(Math.min(p.pushT, K.swingT * 1.5), 0.12, 0.8); used.push({ id: "s:kick", name: recOf("kick").name, part: "leg swing" }); }
        else if (!K && run) takePart("jump", p, run, "legs", used);
      }
      if (meas === "over") {
        if (crouch) { p.tuck = clamp(bend(crouch) * 1.1, 0, 2.2); used.push({ id: crouch.id, name: crouch.name, part: "knees tucked" }); }
        if (!from("jump_far", "the drive", ["drive", "reach", "land"])) { if (K) { p.drive = clamp(0.2 + K.through * 0.25, -0.3, 1.1); used.push({ id: "s:kick", name: recOf("kick").name, part: "leg swing" }); } else if (run) takePart("jump", p, run, "legs", used); }
      }
      if (meas === "reach") { p.armUp = -3; var wv = refs.filter(function (r) { return /wave|cheer|reach|hand ?up|stretch/i.test(r.name); })[0]; if (wv) used.push({ id: wv.id, name: wv.name, part: "the arm up" }); }
    } else if (base === "lift") {
      var meas2 = measureOf(id, body).kind;
      if (!(meas2 === "carry" && from("lift", "the lift", def.params.map(function (q) { return q[0]; })))) {
        var pk = bestP("pickup");
        if (pk) { p.knee = clamp(pk.knee * 2, 0, 2.2); p.bend = clamp(pk.bend, 0, 1.5); used.push({ id: "s:pickup", name: recOf("pickup").name, part: "crouch" }); }
        else if (crouch) takePart("lift", p, crouch, "crouch", used);
        var T0 = bestP("throw"); if (T0) { p.grip = clamp(T0.grip, 0, 1.6); used.push({ id: "s:throw", name: recOf("throw").name, part: "grip" }); }
      }
      if (meas2 === "carry") { var wk = byId("b:walk"); if (wk) used.push({ id: wk.id, name: wk.name, part: "the walk" }); }
    }
    if (base === "kick" && body) p.shift = shiftFor(body);
    return { p: U.clean(def, p), used: used };
  }
  /* 🦶 where one's own feet are (a body knows it): to stand on one leg the hips go over that foot, so the
     legs lean in by about atan(half the gap between the ankles / leg length). A wide stance needs more,
     and a kick learned on someone else's body starts from this one's own. */
  function shiftFor(body) {
    var x = body.x, y = body.y, z = body.z; body.y = body.groundAt(x, z); body.pose({}, 0);
    var w = body.w, leg = Math.max(0.3, w[0].y - body.y), gap = Math.hypot(w[19].x - w[20].x, w[19].z - w[20].z);
    body.x = x; body.y = y; body.z = z;
    return clamp(Math.round(Math.atan(gap / 2 / leg) * 100) / 100, 0, 0.35);
  }
  // the city's version, fitted to this body: times by √(height ratio) (a pendulum's pace), then their own touch
  function adaptKit(id, body, ps) {
    var s = recOf(id); if (!s || !s.best || !s.best.p) return null;
    var def = DEFS[s.base], p = Object.assign({}, s.best.p), h0 = num(s.best.h, num(s.body && s.body.height, 1.72)), k = Math.sqrt(body.measure().height / Math.max(0.8, h0));
    ["windT", "swingT", "downT", "pushT", "liftT", "tuckT"].forEach(function (q) { if (p[q] !== undefined) p[q] *= k; });
    if (ps && ps.bias && s.base === "kick") p.through = p.through * ps.bias;
    if (s.base === "kick") p.shift = shiftFor(body);
    if (ps && ps.bias && s.base === "jump") p.pushT = p.pushT / ps.bias;
    return U.clean(def, p);
  }
  // o (a real try with the city's version, fitted: js startKit): {p: what they did, id, body} → their fit (ps.cal) learns from it too
  function personalKit(ps, res, T, ok, o) {
    ps.n++; if (ok) ps.ok++;
    var err = num(res.err, 0);
    if (res.kind === "kick" && res.hits && !res.fell && T > 0) ps.bias = clamp(ps.bias * (1 - 0.3 * err / T), 0.7, 1.4);
    if (res.kind === "jump" && res.left && !res.fell && (res.measure === "rise" || res.measure === "distance") && T > 0) ps.bias = clamp(ps.bias * (1 - 0.3 * err / T), 0.8, 1.25);
    if (o && o.p && o.id && o.body) refit(ps, o.id, o.body, o.p, res, T);
  }

  /* ================= 🎯 fitting the city's version to one's own body, before the first real try =================
     The city's best was found on someone else's body: the times are scaled by √(height ratio) (adaptKit), then a
     few quick tries in the head — the same physics, nothing drawn, no ball or box in the street — each one
     corrected the way the person would from what happened (def.correct: "short → a faster swing"), and the key
     time (the kick's swing, the jump's push) set from all of them (nextFit: by the ratio, then between a short
     and a too-far one). The best of those is the first real try. What fitted is kept per person (lvs-skills-people: ps.cal, the changes from the city's
     version), so next time there's no rehearsal, and every real try corrects it a little (refit).
     In the city the tries in the head go on a little each frame (FIT_MS in all), on the person's own rig: what
     the frame shows is put back after each slice. */
  var KEY = { kick: "swingT", jump: "pushT" }, FIT_N = { kick: 6, jump: 6, lift: 4 }, FIT_MS = 1.5, fitLeft = FIT_MS;
  function msNow() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }
  function verOf(s) { return s && s.best ? String(s.best.t || 0) : ""; }
  function keyOf(base, m) { return KEY[base] && m !== "over" ? KEY[base] : null; }
  // the try's error, when the key measure explains it (it went, nobody fell)
  function keyErr(res) { if (res.fell || res.kind === "lift") return null; if (res.kind === "kick") return res.hits && res.measure !== "height" ? res.err : null; return res.left && res.measure !== "over" ? res.err : null; }
  // ... as a ratio: ln(what it did / what it should have). A distance or a rise goes with the speed squared, and the
  // speed with 1/the time: about -2 per ln of the key time
  function keyLog(res) {
    var e = keyErr(res); if (e === null) return null;
    var d = res.kind === "kick" ? res.target + e : res.measure === "distance" ? res.dist : res.rise;
    if (!(d > 0.02) || !(d - e > 0.02)) return null;
    return Math.log(Math.max(0.05, d) / (d - e));
  }
  // their changes from the city's version, in the learner's own units (0..1 of each range)
  function calOf(def, base, p) { var a = U.enc(def, base), b = U.enc(def, p), d = {}; def.params.forEach(function (q, i) { var v = b[i] - a[i]; if (Math.abs(v) > 1e-3) d[q[0]] = Math.round(v * 1e4) / 1e4; }); return d; }
  function withCal(def, base, d) { var x = U.enc(def, base); def.params.forEach(function (q, i) { if (d && isFinite(d[q[0]])) x[i] += d[q[0]]; }); return U.clean(def, U.dec(def, x)); }
  function calOk(c, s, h) { return !!(c && c.d && c.v === verOf(s) && Math.abs(num(c.h, 0) - h) < 0.03); }
  function Fit(id, body, ps, m, o) {
    o = o || {};
    var s = recOf(id); this.done = false; this.n = 0; this.ms = 0; this.p = null; this.best = null; this.pts = [];
    if (!s || !s.best || !s.best.p || !DEFS[s.base]) { this.done = true; return; }
    this.id = id; this.s = s; this.def = DEFS[s.base]; this.body = body; this.ps = ps || null; this.m = m || measureOf(id, body);
    this.T = this.m.target; this.tol = this.m.tol; this.key = keyOf(s.base, this.m.kind); this.ex = s.best.ex || null; this.max = o.max || FIT_N[s.base] || 4;
    var v0 = this.view = saveView(body);                                               // (measuring a body poses it: put back)
    try { this.h = r2(body.measure().height); this.base = adaptKit(id, body, null); } finally { loadView(body, v0); }   // (their own touch is the fit itself, not the old bias)
    // (their own fit, kept: as it is — or, after a real try that missed, the correction they made, rehearsed first)
    if (ps && calOk(ps.cal, s, this.h) && !ps.cal.chk) { this.p = withCal(this.def, this.base, ps.cal.d); this.done = true; this.cached = true; return; }
    this.cur = ps && calOk(ps.cal, s, this.h) ? withCal(this.def, this.base, ps.cal.d) : Object.assign({}, this.base); this.run = null; this.sim = null;
  }
  // one slice: up to ms of tries in the head (Infinity: to the end)
  Fit.prototype.step = function (ms) {
    if (this.done) return true;
    var t0 = msNow(), b = this.body, view = saveView(b, this.view);
    this.view = view;
    if (this.sim) loadBody(b, this.sim);
    else if (this.at) { b.x = this.at.x; b.z = this.at.z; b.yaw = this.at.yaw; }
    try {
      while (!this.done && msNow() - t0 < ms) {
        if (!this.run) { if (msNow() - t0 > 0.6 * ms) break; this.begin(); }          // (a new try starts early in a slice: building one costs)
        this.run.step(1 / 120);
        if (this.run.done) this.judge(this.run.res);
      }
      this.sim = this.done ? null : saveBody(b, this.sim);
    } finally { loadView(b, view); this.ms += msNow() - t0; }
    return this.done;
  };
  Fit.prototype.begin = function () {
    var b = this.body, def = this.def, p = this.cur = U.clean(def, this.cur), mk = this.m.kind, X = this.boxSpec, box = def.id === "lift" ? boxOf(X ? { w: X.w, d: X.d, h: X.h, m: X.m } : null, b.kid, b.old) : null;
    var M = built(def, p, b, this.ex, { box: box, holdH: mk === "lift" ? this.T : b.measure().height * 0.48 });
    if (M.swingT) p.swingT = M.swingT; if (M.pushT) p.pushT = M.pushT;
    this.run = new Run(b, M, { measure: mk, target: this.T, tol: this.tol, ball: def.id === "kick" ? football() : null, ballAt: p.ballAt, side: p.side, aim: p.aim, aimJ: 0,
      bar: mk === "over" ? { at: 0.35, h: this.T, d: 0.08 } : null, box: box, carry: mk === "carry" ? this.T : 0, groundAt: b.groundAt });
    this.run.quick = true;
  };
  Fit.prototype.judge = function (res) {
    var def = this.def, T = this.T, tol = this.tol, b = this.body, r = this.run, p = this.cur;
    b.x = r.x0; b.z = r.z0; b.y = r.gy0; b.yaw = r.yaw; this.run = null; this.n++;
    res.ok = def.ok(res, T, tol); var f = def.score(res, T, tol), e = keyErr(res);
    if (!this.best || f < this.best.f) this.best = { p: Object.assign({}, p), f: f, ok: res.ok, res: res };
    var y = this.key ? keyLog(Object.assign({ target: T }, res)) : null;
    if (y !== null && p[this.key] > 0) this.pts.push([Math.log(p[this.key]), y, !!res.top]);
    // well inside the mark (a real try is never quite the same), or out of tries
    var good = res.ok && (e === null || Math.abs(e) <= 0.5 * tol);
    if (good || this.n >= this.max) return this.end();
    this.cur = nextFit(def, this.key, p, res, T, this.pts);
  };
  Fit.prototype.end = function () {
    this.done = true; this.p = U.clean(this.def, this.best.p); this.run = null;
    if (this.ps) { this.ps.cal = { v: verOf(this.s), h: this.h, d: calOf(this.def, this.base, this.p), n: this.n }; }
  };
  /* the next try: what a person changes from what they saw (def.correct), and the key time from all the tries so far:
     too far → slower, too short → faster, by the ratio (-2 per ln); once there's one of each, between the closest two
     (a kick's contact is touchy: a bracket, not a slope, is what can be trusted) */
  function nextFit(def, key, p, res, T, pts) {
    var q = def.correct(def, Object.assign({}, p), res, T), n = pts.length;
    if (!key || !n) return q;
    var pr = def.params.filter(function (z) { return z[0] === key; })[0], c = pts[n - 1], x, pair = null;
    // (neighbours in time, one short and one too far: the closest such pair; a new try always goes inside it, so it narrows)
    var srt = pts.slice().sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 1; i < srt.length; i++) { var a = srt[i - 1], b = srt[i]; if (a[1] * b[1] < 0 && b[0] - a[0] > 0.01 && (!pair || Math.min(Math.abs(a[1]), Math.abs(b[1])) < pair.m)) pair = { a: a, b: b, m: Math.min(Math.abs(a[1]), Math.abs(b[1])) }; }
    if (pair) {
      var tb = clamp(pair.a[1] / (pair.a[1] - pair.b[1]), 0.25, 0.75); x = pair.a[0] + tb * (pair.b[0] - pair.a[0]);
    } else {
      // (all on one side: on from the furthest tried that way; short at the leg's top speed, the time can't help — the correction's amplitude does)
      var from = c; pts.forEach(function (u) { if (c[1] > 0 ? u[0] > from[0] : u[0] < from[0]) from = u; });
      if (from[1] < 0 && from[2]) return q;
      x = from[0] + clamp(from[1] / 2, -0.47, 0.47);
    }
    q[key] = clamp(Math.exp(x), pr[1], pr[2]);
    return q;
  }
  // a real try with the fit: one more correction to it (their own, kept for next time)
  function refit(ps, id, body, p, res, T) {
    var s = recOf(id), def = s && DEFS[s.base]; if (!def || !s.best || !s.best.p || !ps.cal || !ps.cal.d) return;
    var base = adaptKit(id, body, null), h = r2(body.measure().height), tol = measureOf(id, body).tol, ok = def.ok(res, T, tol);
    if (ps.cal.v !== verOf(s) || Math.abs(num(ps.cal.h, 0) - h) >= 0.03) return;
    // (it worked: just so again; it didn't: what they'd change, tried in the head first next time)
    ps.cal.real = (ps.cal.real || 0) + 1; ps.cal.e = r2(num(res.err, 0));
    if (ok) { ps.cal.d = calOf(def, base, U.clean(def, p)); ps.cal.chk = false; return; }
    var q = def.correct(def, Object.assign({}, p), Object.assign({}, res, { ok: false }), T);
    ps.cal.d = calOf(def, base, U.clean(def, q)); ps.cal.chk = true;
  }
  // the person's rig as the frame shows it, and the body's own place (put back after the tries in the head)
  function saveView(b, o) {
    o = o || { q: [], root: null };
    var B = b.rig.bones, r = b.rig.root, q = o.q;
    for (var i = 0; i < B.length; i++) { var x = B[i], k = i * 10; q[k] = x.position.x; q[k + 1] = x.position.y; q[k + 2] = x.position.z; q[k + 3] = x.quaternion.x; q[k + 4] = x.quaternion.y; q[k + 5] = x.quaternion.z; q[k + 6] = x.quaternion.w; q[k + 7] = x.scale.x; q[k + 8] = x.scale.y; q[k + 9] = x.scale.z; }
    o.root = [r.position.x, r.position.y, r.position.z, r.quaternion.x, r.quaternion.y, r.quaternion.z, r.quaternion.w, r.rotation.order];
    o.flags = [b.rig._waist, b.rig._bodyMoved, b.rig._stretched];
    o.body = saveBody(b, o.body);
    return o;
  }
  function loadView(b, o) {
    var B = b.rig.bones, r = b.rig.root, q = o.q, R = o.root;
    for (var i = 0; i < B.length; i++) { var x = B[i], k = i * 10; x.position.set(q[k], q[k + 1], q[k + 2]); x.quaternion.set(q[k + 3], q[k + 4], q[k + 5], q[k + 6]); x.scale.set(q[k + 7], q[k + 8], q[k + 9]); }
    r.position.set(R[0], R[1], R[2]); r.rotation.order = R[7]; r.quaternion.set(R[3], R[4], R[5], R[6]);
    b.rig._waist = o.flags[0]; b.rig._bodyMoved = o.flags[1]; b.rig._stretched = o.flags[2];
    loadBody(b, o.body);
  }
  function saveBody(b, o) {
    o = o || { w: [] };
    o.x = b.x; o.y = b.y; o.z = b.z; o.yaw = b.yaw;
    for (var i = 0; i < b.w.length; i++) (o.w[i] || (o.w[i] = V())).copy(b.w[i]);
    (o.hand || (o.hand = V())).copy(b.hand); (o.handL || (o.handL = V())).copy(b.handL); (o.com || (o.com = V())).copy(b.com); (o.mid || (o.mid = V())).copy(b.mid);
    return o;
  }
  function loadBody(b, o) {
    b.x = o.x; b.y = o.y; b.z = o.z; b.yaw = o.yaw;
    for (var i = 0; i < b.w.length; i++) b.w[i].copy(o.w[i]);
    b.hand.copy(o.hand); b.handL.copy(o.handL); b.com.copy(o.com); b.mid.copy(o.mid);
  }
  // headless: the whole fit at once → the first try's parameters (null: the city doesn't know it)
  function fitKit(id, body, ps, m, o) { var F = new Fit(id, body, ps, m, o); F.step(Infinity); return F.p; }

  /* ---------------- learning headless (tests, the panel) ---------------- */
  function learnKit(body, id, o) {
    o = o || {};
    var base = baseOf(id), def = DEFS[base], m = measureOf(id, body), T = num(o.target, m.target), tol = num(o.tol, m.tol);
    var rng = o.rng || U.rngOf(o.seed || 1), seed = o.start ? { p: o.start, used: [] } : o.fromNothing ? { p: U.poorOf(def), used: [] } : seedKit(id, body, o.refs);
    var L = learnerOf(def, seed.p, { target: T, tol: tol, rng: rng, sigma: o.sigma || 0.15, measure: m.kind });
    var first = 0, max = o.max || 120;
    for (var i = 0; i < max; i++) {
      var p = L.next(), res = attempt(body, base, p, T, { measure: m.kind, tol: tol, aimJ: U.gauss(rng) * 0.015, ex: o.ex });
      var e = L.report(p, res);
      if (o.onTry) o.onTry(e, L);
      if (e.ok && !first) { first = e.n; if (!o.toLearned) break; }
      if (o.toLearned && L.learned()) break;
    }
    return { first: first, attempts: L.hist.length, learner: L, best: L.best, T: T, measure: m.kind, used: seed.used };
  }
  // with the AI coach: a round of tries, then it is asked (o.ask: a stand-in for tests; else the player's own key, within the shared hourly cap)
  function coachPrompt(def, T, m, L) {
    var last = L.hist.slice(-U.ROUND).map(function (e) { return "#" + e.n + ": " + e.note + " (" + JSON.stringify(e.p) + ")"; });
    return def.goal(T, m) + " Their last tries: " + last.join(" | ") + ". Best so far: " + JSON.stringify(L.best ? L.best.p : null) + " (" + (L.best ? L.best.note : "") + "). What should they change?";
  }
  function ctxOf(body, base) {
    var refs = U.refIndex().filter(function (r) { return KIDS.refForChild(body.kid, r); });   // 🛡 js/00c-children.js
    return { refs: refs, keys: U.keysOn(body.rig, body.kid), kid: body.kid, owned: SK.ownedKeys(body.rig) };
  }
  function useCoach(ans, def, ctx, L, base) {
    var v = U.validateAI(ans, def, ctx);
    if (!v.ok) return v;
    var p = U.dec(def, L.base), used = [];
    v.refs.forEach(function (u) { var r = ctx.refs.filter(function (q) { return q.id === u.id; })[0]; takePart(base, p, r, u.part, used); });
    L.propose(Object.assign(p, v.params));
    v.used = used; v.ex = { extra: v.extra, keys: v.keys };
    return v;
  }
  function learnKitAI(body, id, o) {
    o = o || {};
    var base = baseOf(id), def = DEFS[base], m = measureOf(id, body), T = num(o.target, m.target), tol = num(o.tol, m.tol), ask = o.ask || function (sys, pr) { return U.aiOk() ? U.aiAsk(sys, pr) : Promise.reject(new Error("no AI")); };
    var ctx = o.ctx || ctxOf(body, base), rng = o.rng || U.rngOf(o.seed || 1), L = learnerOf(def, o.start || U.poorOf(def), { target: T, tol: tol, rng: rng, measure: m.kind });
    var sys = U.aiSystemOf(def, body, ctx.refs, ctx.keys), log = [], ex = null, first = 0, max = o.max || 60;
    function use(a) { var v = useCoach(a, def, ctx, L, base); log.push(v); if (v.ok) ex = v.ex; }
    function round() {
      for (var i = 0; i < U.ROUND && L.hist.length < max; i++) { var p = L.next(), e = L.report(p, attempt(body, base, p, T, { measure: m.kind, tol: tol, ex: ex })); if (e.ok && !first) first = e.n; }
      if (first || L.hist.length >= max) return Promise.resolve();
      return ask(sys, coachPrompt(def, T, m.kind, L)).then(use, function () {}).then(round);
    }
    return ask(sys, def.goal(T, m.kind) + " Nobody has done it yet. Propose the first try.").then(use, function () {}).then(round)
      .then(function () { return { first: first, attempts: L.hist.length, log: log, learner: L }; });
  }

  /* ---------------- ✨ a new skill from words or a need: only what the game can measure ---------------- */
  var COMPOSE_KEYS = { name: 1, base: 1, measure: 1, objects: 1, contact: 1, say: 1, why: 1, kid: 1 };
  function validCompose(o) {
    if (!o || typeof o !== "object") return { ok: false, why: "no answer" };
    var bad = Object.keys(o).filter(function (k) { return !COMPOSE_KEYS[k]; });
    if (bad.length) return { ok: false, why: "unknown field " + bad[0] + " (a skill is only: " + Object.keys(COMPOSE_KEYS).join(", ") + ")" };
    var def = DEFS[o.base];
    if (!def) return { ok: false, why: "the city can only learn by measuring these: " + Object.keys(DEFS).map(function (k) { return DEFS[k].name; }).join(", ") + " (and the throw); \"" + String(o.base).slice(0, 20) + "\" isn't one" };
    var m = o.measure || {}, R = RANGE[m.kind];
    if (def.measures.indexOf(m.kind) < 0 || !R) return { ok: false, why: def.name + " can be measured as: " + def.measures.join(", ") + " — not " + String(m.kind).slice(0, 20) };
    var T = +m.target; if (!isFinite(T) || T < R[0] || T > R[1]) return { ok: false, why: m.kind + " must be " + R[0] + ".." + R[1] + " (asked " + String(m.target).slice(0, 12) + ")" };
    var objs = Array.isArray(o.objects) ? o.objects : def.objects;
    var wrongObj = objs.filter(function (x) { return def.objects.indexOf(x) < 0; });
    if (wrongObj.length) return { ok: false, why: def.name + " uses " + (def.objects.join(", ") || "no object") + ", not " + wrongObj.join(", ") };
    if (o.contact && o.contact !== def.contact) return { ok: false, why: def.name + " is done with the " + def.contact + ", not " + String(o.contact).slice(0, 12) };
    var name = String(o.name || def.name).replace(/[^\w\s&'-]/g, "").trim().slice(0, 32) || def.name;
    if (U.NEVER_RX.test(name)) return { ok: false, why: "not a skill for this city" };
    var tol = +m.tol; if (!isFinite(tol) || tol <= 0 || tol > T / 2) tol = R[2];
    return { ok: true, skill: { name: name, base: o.base, measure: { kind: m.kind, target: r2(T), tol: r2(tol) }, custom: true, kid: o.kid !== false && !U.ADULT_RX.test(name) } };
  }
  function composeWords(w) {
    w = String(w || "").toLowerCase().slice(0, 200);
    var n = w.match(/(\d+(?:\.\d+)?)\s*(cm|centimet|m\b|metre|meter)/), v = n ? +n[1] * (/^c/.test(n[2]) ? 0.01 : 1) : NaN, base = null, kind = null;
    if (/kick|football|soccer|pass|punt|dribble/.test(w)) { base = "kick"; kind = /high|up/.test(w) ? "height" : "rest"; }
    else if (/carry|deliver|move (?:the )?box|bring|porter/.test(w)) { base = "lift"; kind = "carry"; }
    else if (/lift|pick up|raise|hold up/.test(w) && /box|crate|bag|load|it/.test(w)) { base = "lift"; kind = "lift"; }
    else if (/jump|hop|leap|hurdle/.test(w)) { base = "jump"; kind = /over|hurdle|bar|wall|fence|across|log/.test(w) ? "over" : /far|forward|long|ahead/.test(w) ? "distance" : /reach|grab|touch|catch|high up|branch|shelf/.test(w) ? "reach" : "rise"; }
    if (!base) return { ok: false, why: "the city can learn kicking, jumping (up, forward, over a bar, to reach), lifting and carrying — and throwing; I couldn't find one of those in \"" + w.slice(0, 40) + "\"" };
    var R = RANGE[kind], T = isFinite(v) ? v : DEFS[base].measures && LIB[{ rest: "kick", height: "kick", rise: "jump", distance: "jump_far", over: "jump_over", reach: "jump_reach", lift: "lift", carry: "carry" }[kind]].measure.target;
    if (kind === "height" && !isFinite(v)) T = 2;
    return validCompose({ name: w.replace(/\d+(?:\.\d+)?\s*(?:cm|m)\b/g, "").trim().slice(0, 32) || DEFS[base].name, base: base, measure: { kind: kind, target: T, tol: R[2] } });
  }
  function compose(words) {
    var simple = composeWords(words);
    if (!U.aiOk()) return Promise.resolve(simple);
    var sys = "A game simulates a person's body with real physics and can measure only these skills: " + JSON.stringify(Object.keys(DEFS).map(function (k) { var d = DEFS[k]; return { base: k, name: d.name, measures: d.measures, objects: d.objects, contact: d.contact }; })) +
      " with these limits per measure: " + JSON.stringify(RANGE) + ". Turn the player's words into one skill, or say why it can't be measured. Answer only JSON: {\"name\": \"short\", \"base\": one of " + JSON.stringify(Object.keys(DEFS)) + ", \"measure\": {\"kind\": ..., \"target\": number, \"tol\": number}} or {\"why\": \"...\"}.";
    return U.aiAsk(sys, "The player's words: \"" + String(words).slice(0, 200) + "\"").then(function (o) {
      if (o && o.why && !o.base) return { ok: false, why: String(o.why).slice(0, 160) };
      var v = validCompose(o); return v.ok ? v : simple.ok ? simple : v;
    }, function () { return simple; });
  }
  function addSkill(sk, extra) {
    var id = String(extra && extra.id || ("k_" + sk.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"))).slice(0, 28).replace(/_+$/, ""), n = 1, id0 = id;
    while (recOf(id) && !(extra && extra.replace)) id = id0 + "_" + (++n);
    var s = kitRec(id, { name: sk.name, base: sk.base, measure: sk.measure });
    s.custom = true; s.kid = sk.kid !== false;
    if (extra) ["from", "model", "body", "pack"].forEach(function (k) { if (extra[k] !== undefined) s[k] = extra[k]; });
    U.saveMem();
    return id;
  }

  /* ================= 📦 skill packs: skills as data, checked strictly ================= */
  /* A pack (.skills.json, or a model's glTF extras.lvsSkills):
     { "format": "lvs-skills", "v": 1, "name": "...", "by": "...", "skills": [ {
         "id": "soft_pass", "name": "Soft pass", "kind": "kick",
         "measure": { "kind": "rest", "target": 5, "tol": 0.8 },
         "params": { "back": 0.6, "swingT": 0.32, ... },            (the kind's own parameters, within their limits)
         "motion": { "dur": 1.6, "channels": ["thRX", "shRX", "k:Foot_Curl_R"], "times": [0, 0.6, 1.0],
                     "values": [[0, 0, 0], [0.6, 1.2, 0.4], [-0.5, 0.3, 0]], "events": [{ "t": 0.62, "type": "contact" }] },
         "extra": { "strike": { "spineX": 0.1 } }, "keys": { "strike": { "Foot_Curl_R": 0.6 } },
         "refs": [{ "id": "b:run", "part": "legs" }], "kid": true,
         "body": { "height": 1.72 }, "stats": { "n": 40, "ok": 31 } } ] }
     Only these fields; known channels within their limits; shape keys only by keyWhy (never intimate, breast,
     corrective or body-shape keys; for children only their own set); no code anywhere (a pack is never run);
     "kid": true only with child-safe references. Anything else: that skill is refused, with the reason. */
  var PACK_TOP = { format: 1, v: 1, name: 1, by: 1, made: 1, about: 1, skills: 1 };
  var PACK_SKILL = { id: 1, name: 1, kind: 1, measure: 1, params: 1, motion: 1, extra: 1, keys: 1, refs: 1, kid: 1, body: 1, stats: 1, about: 1, by: 1 };
  var PACK_MOTION = { dur: 1, channels: 1, times: 1, values: 1, events: 1 };
  var EVENTS = { grip: 1, release: 1, contact: 1, plant: 1, lift: 1, land: 1 };
  var CODE_RX = /(function\s*\(|=>|<\s*\/?\s*script|javascript:|eval\s*\(|new\s+Function|import\s*\(|require\s*\(|\$\{|`|on[a-z]+\s*=|document\.|window\.|__proto__|constructor\s*\(|prototype)/i;
  function codeIn(o, depth) {
    if (depth > 8) return "too deeply nested";
    if (typeof o === "string") return CODE_RX.test(o) ? "looks like code (\"" + o.slice(0, 24) + "\"): a pack is data only" : o.length > 400 ? "a text over 400 characters" : "";
    if (typeof o === "function") return "a function";
    if (o && typeof o === "object") { for (var k in o) { if (k === "__proto__" || k === "constructor" || k === "prototype") return "a forbidden field name " + k; var w = codeIn(k, depth + 1) || codeIn(o[k], depth + 1); if (w) return w; } }
    return "";
  }
  function chanWhy(c, v, kid, owned) {
    if (/^k:/.test(c)) { var w = SK.keyWhy(c.slice(2), { kid: kid, owned: owned }); return w ? "shape key " + c.slice(2) + " is not allowed (" + w + ")" : !(v >= 0 && v <= 1) ? "shape key " + c.slice(2) + "=" + v + " is outside 0..1" : ""; }
    var lim = CH[c]; if (!lim) return "unknown channel " + c;
    return isFinite(v) && v >= lim[0] - 1e-6 && v <= lim[1] + 1e-6 ? "" : c + "=" + v + " is outside " + lim[0] + ".." + lim[1];
  }
  // one skill of a pack, checked; ctx: { kid (the body it's for), owned (the body's corrective keys), refs (ids known) }
  function checkSkill(k, ctx) {
    ctx = ctx || {};
    var why = function (w) { return { ok: false, id: k && typeof k.id === "string" ? k.id.slice(0, 32) : "?", why: w }; };
    if (!k || typeof k !== "object" || Array.isArray(k)) return why("not a skill");
    var bad = Object.keys(k).filter(function (f) { return !PACK_SKILL[f]; }); if (bad.length) return why("unknown field " + bad[0]);
    var code = codeIn(k, 0); if (code) return why(code);
    if (typeof k.id !== "string" || !/^[a-z][a-z0-9_]{1,31}$/.test(k.id)) return why("the id must be 2-32 small letters, digits or _ (\"" + String(k.id).slice(0, 20) + "\")");
    if (k.name !== undefined && (typeof k.name !== "string" || U.NEVER_RX.test(k.name))) return why("not a name for a skill in this city");
    var def = DEFS[k.kind]; if (!def) return why("unknown kind " + String(k.kind).slice(0, 16) + " (only " + Object.keys(DEFS).join(", ") + ")");
    var m = k.measure || def.measure, R = RANGE[m.kind];
    if (typeof m !== "object" || def.measures.indexOf(m.kind) < 0 || !R) return why(def.name + " is measured as " + def.measures.join(", ") + ", not " + String(m && m.kind).slice(0, 16));
    if (Object.keys(m).some(function (f) { return ["kind", "target", "tol", "perHeight"].indexOf(f) < 0; })) return why("unknown measure field");
    var T = m.target === undefined ? (LIB[k.kind] || LIB.jump).measure.target : +m.target;
    if (!(T >= R[0] && T <= R[1])) return why(m.kind + " target must be " + R[0] + ".." + R[1]);
    var tol = m.tol === undefined ? R[2] : +m.tol; if (!(tol > 0 && tol <= Math.max(R[2] * 4, T / 2))) return why("tol " + m.tol + " is out of range");
    var kid = k.kid === true, forKid = !!ctx.kid;
    if (forKid && !kid) return why("not marked child-safe (\"kid\": true): a child doesn't take it");
    // (a ball kick is a game: the word "kick" in its own name is fine, a fight word next to it is not)
    if (kid && !KIDS.nameCanBeKidSafe(k.name, k.kind)) return why("a fight or an adult thing can't be child-safe");
    var P = {}; def.params.forEach(function (q) { P[q[0]] = q; });
    var params = {}, ps = k.params || {};
    if (typeof ps !== "object" || Array.isArray(ps)) return why("params must be {name: number}");
    for (var pn in ps) { var q = P[pn], v = +ps[pn]; if (!q) return why("unknown parameter " + pn + " for " + k.kind); if (!(v >= q[1] - 1e-6 && v <= q[2] + 1e-6)) return why(pn + "=" + ps[pn] + " is outside " + q[1] + ".." + q[2]); params[pn] = v; }
    var ex = {}, keys = {}, kidKeys = kid || forKid;
    for (var ph in (k.extra || {})) { if (def.phases.indexOf(ph) < 0) return why("unknown phase " + ph); for (var c in k.extra[ph]) { var w = chanWhy(c, +k.extra[ph][c], kidKeys, ctx.owned); if (w || /^k:/.test(c)) return why(w || "shape keys go in \"keys\""); (ex[ph] = ex[ph] || {})[c] = +k.extra[ph][c]; } }
    for (var ph2 in (k.keys || {})) { if (def.phases.indexOf(ph2) < 0) return why("unknown phase " + ph2); for (var kn in k.keys[ph2]) { var w2 = chanWhy("k:" + kn, +k.keys[ph2][kn], kidKeys, ctx.owned); if (w2) return why(w2); (keys[ph2] = keys[ph2] || {})[kn] = +k.keys[ph2][kn]; } }
    var motion = null;
    if (k.motion !== undefined) {
      var mo = k.motion; if (!mo || typeof mo !== "object") return why("motion must be an object");
      var mb = Object.keys(mo).filter(function (f) { return !PACK_MOTION[f]; }); if (mb.length) return why("unknown motion field " + mb[0]);
      var dur = +mo.dur, chs = mo.channels, ts = mo.times, vs = mo.values;
      if (!(dur > 0.1 && dur <= 12)) return why("motion dur must be 0.1..12 s");
      if (!Array.isArray(chs) || !chs.length || chs.length > 60 || !Array.isArray(ts) || ts.length < 2 || ts.length > 120 || !Array.isArray(vs) || vs.length !== ts.length) return why("motion needs channels, times and a row of values per time");
      for (var i = 0; i < ts.length; i++) { if (!(+ts[i] >= 0 && +ts[i] <= dur + 1e-6) || (i && +ts[i] < +ts[i - 1])) return why("motion times must rise within 0..dur"); if (!Array.isArray(vs[i]) || vs[i].length !== chs.length) return why("motion row " + i + " has the wrong length"); }
      for (var j = 0; j < chs.length; j++) { if (typeof chs[j] !== "string") return why("a channel name must be text"); for (var i2 = 0; i2 < ts.length; i2++) { var cw = chanWhy(chs[j], +vs[i2][j], kidKeys, ctx.owned); if (cw) return why("motion: " + cw); } }
      var evs = [];
      if (mo.events !== undefined) { if (!Array.isArray(mo.events) || mo.events.length > 12) return why("events must be a short list"); for (var e = 0; e < mo.events.length; e++) { var E = mo.events[e]; if (!E || !EVENTS[E.type] || Object.keys(E).some(function (f) { return f !== "t" && f !== "type"; }) || !(+E.t >= 0 && +E.t <= dur)) return why("bad event " + JSON.stringify(E).slice(0, 40) + " (types: " + Object.keys(EVENTS).join(", ") + ")"); evs.push({ t: +E.t, type: E.type }); } }
      motion = { dur: dur, channels: chs.slice(), times: ts.map(Number), values: vs.map(function (r) { return r.map(Number); }), events: evs };
    }
    var refs = [];
    if (k.refs !== undefined) {
      if (!Array.isArray(k.refs) || k.refs.length > 8) return why("refs must be a short list");
      for (var r = 0; r < k.refs.length; r++) {
        var u = k.refs[r]; if (!u || typeof u.id !== "string" || Object.keys(u).some(function (f) { return ["id", "part", "from", "to", "name"].indexOf(f) < 0; })) return why("a bad reference");
        if (def.refParts.indexOf(u.part) < 0) return why("unknown part " + u.part + " (" + def.refParts.join(", ") + ")");
        var known = ctx.refs && ctx.refs.filter(function (q) { return q.id === u.id; })[0];
        if (known && !KIDS.refForChild(kidKeys, known)) return why("reference " + u.id + " is not for children");
        if (kidKeys && !known && !/^(b:|s:)/.test(u.id)) return why("reference " + u.id + " can't be checked as child-safe");
        refs.push({ id: u.id, name: String(u.name || u.id).slice(0, 40), part: u.part });
      }
    }
    var body = null;
    if (k.body !== undefined) { var bh = +(k.body && k.body.height); if (!(bh >= 0.6 && bh <= 2.4) || Object.keys(k.body).some(function (f) { return ["height", "leg", "arm"].indexOf(f) < 0; })) return why("body must be {height 0.6..2.4 m}"); body = { height: bh }; }
    if (!Object.keys(params).length && !motion) return why("no parameters and no motion: nothing to do");
    return { ok: true, id: k.id, skill: { id: k.id, name: String(k.name || def.name).replace(/[<>"]/g, "").slice(0, 32), kind: k.kind, measure: { kind: m.kind, target: r2(T), tol: r2(tol) },
      params: params, motion: motion, ex: Object.keys(ex).length || Object.keys(keys).length ? { extra: ex, keys: keys } : null, refs: refs, kid: kid, body: body, about: typeof k.about === "string" ? k.about.slice(0, 200) : "",
      stats: k.stats && isFinite(+k.stats.n) ? { n: Math.max(0, Math.min(1e5, +k.stats.n | 0)), ok: Math.max(0, Math.min(1e5, +k.stats.ok | 0)) } : null } };
  }
  function validatePack(pack, ctx) {
    var out = { ok: false, skills: [], rejected: [], name: "" };
    if (typeof pack === "string") { try { pack = JSON.parse(pack); } catch (e) { out.rejected.push({ id: "", why: "not JSON" }); return out; } }
    if (!pack || typeof pack !== "object" || Array.isArray(pack)) { out.rejected.push({ id: "", why: "not a skill pack" }); return out; }
    if (pack.format !== "lvs-skills") { out.rejected.push({ id: "", why: "not a skill pack (format must be \"lvs-skills\")" }); return out; }
    if (+pack.v !== VERSION) { out.rejected.push({ id: "", why: "pack version " + pack.v + " (this game reads " + VERSION + ")" }); return out; }
    var bad = Object.keys(pack).filter(function (f) { return !PACK_TOP[f]; }); if (bad.length) { out.rejected.push({ id: "", why: "unknown field " + bad[0] }); return out; }
    var code = codeIn({ name: pack.name, by: pack.by, about: pack.about }, 0); if (code) { out.rejected.push({ id: "", why: code }); return out; }
    if (!Array.isArray(pack.skills) || !pack.skills.length || pack.skills.length > 40) { out.rejected.push({ id: "", why: "a pack holds 1..40 skills" }); return out; }
    out.name = String(pack.name || "").replace(/[<>"]/g, "").slice(0, 40);
    var seen = {};
    pack.skills.forEach(function (k) { var c = checkSkill(k, ctx); if (c.ok && seen[c.id]) c = { ok: false, id: c.id, why: "the id twice" }; if (c.ok) { seen[c.id] = 1; out.skills.push(c.skill); } else out.rejected.push({ id: c.id, why: c.why }); });
    out.ok = out.skills.length > 0;
    return out;
  }
  // a pack's motion (keyframes) into the kind's parameters: where they bend most, when the contact is
  function paramsFromMotion(kind, mo) {
    var def = DEFS[kind], p = U.poorOf(def), fr = mo.times.map(function (t, i) { var f = {}; mo.channels.forEach(function (c, j) { if (!/^k:/.test(c)) f[c] = mo.values[i][j]; }); return f; });
    var r = U.refOf("m:x", "motion", "pack", fr, mo.dur, true), used = [];
    var ev = function (t) { var e = mo.events.filter(function (q) { return q.type === t; })[0]; return e ? e.t : null; };
    if (kind === "kick") { takePart(kind, p, r, "legs", used); var c = ev("contact"); if (c !== null) { p.windT = clamp(c * 0.6, 0.2, 1); p.swingT = clamp(c * 0.4, 0.08, 0.8); } }
    if (kind === "jump") { takePart(kind, p, r, "crouch", used); takePart(kind, p, r, "arms", used); var l = ev("lift"); if (l !== null) { p.downT = clamp(l * 0.7, 0.3, 1.2); p.pushT = clamp(l * 0.3, 0.12, 0.8); } }
    if (kind === "lift") { takePart(kind, p, r, "crouch", used); var g = ev("grip"); if (g !== null) p.downT = clamp(g, 0.4, 1.6); }
    return U.clean(def, p);
  }
  // into the city's memory: ready to use (its params), marked where it came from
  function importSkills(v, from, model) {
    var added = [];
    v.skills.forEach(function (k) {
      var id = k.id, s0 = recOf(id);
      if (s0 && !s0.pack) id = "p_" + id.slice(0, 28);                  // (never over a skill the city learned itself)
      var p = Object.keys(k.params).length ? Object.assign(U.poorOf(DEFS[k.kind]), k.params) : paramsFromMotion(k.kind, k.motion);
      var s = kitRec(id, { name: k.name, base: k.kind, measure: k.measure });
      s.name = k.name; s.base = k.kind; s.measure = k.measure; s.pack = true; s.custom = !LIB[id]; s.kid = k.kid; s.from = from; s.model = model || null; s.about = k.about;
      s.body = k.body; s.refs = k.refs.slice(); s.motion = k.motion;
      s.best = { p: U.clean(DEFS[k.kind], p), f: 0, ok: true, ex: k.ex, by: from, t: Date.now(), h: k.body ? k.body.height : 1.72 };
      s.learned = true; if (k.stats) { s.n += k.stats.n; s.ok += k.stats.ok; }
      added.push(id);
    });
    U.saveMem();
    return added;
  }
  function exportPack(ids, name) {
    var S = mem().skills;
    // (all: only what is learned, or came ready-made — a half-learned try is no skill to hand on)
    ids = (ids || Object.keys(S).filter(function (id) { return S[id] && S[id].learned; })).filter(function (id) { return S[id] && DEFS[S[id].base] && S[id].best && S[id].best.p; });
    var body = U.refBody && U.refBody();
    return { format: "lvs-skills", v: VERSION, name: String(name || "INDI CITY skills").slice(0, 40), made: new Date().toISOString().slice(0, 10),
      skills: ids.map(function (id) {
        var s = S[id], def = DEFS[s.base], o = { id: /^[a-z][a-z0-9_]{1,31}$/.test(id) ? id : "s_" + id.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 28), name: s.name, kind: s.base, measure: s.measure || def.measure, params: U.clean(def, s.best.p), kid: s.kid !== false };
        if (s.best.ex && (Object.keys(s.best.ex.extra || {}).length || Object.keys(s.best.ex.keys || {}).length)) { if (Object.keys(s.best.ex.extra || {}).length) o.extra = s.best.ex.extra; if (Object.keys(s.best.ex.keys || {}).length) o.keys = s.best.ex.keys; }
        if (s.refs && s.refs.length) o.refs = s.refs.filter(function (u) { return def.refParts.indexOf(u.part) >= 0; }).map(function (u) { return { id: u.id, part: u.part }; });
        if (o.refs && !o.refs.length) delete o.refs;
        if (body) { try { var M = built(def, s.best.p, body, s.best.ex, {}), ch = {}, T = [], rows = []; M.keys.forEach(function (K) { for (var c in K.f) if (CH[c] && !/^k:/.test(c)) ch[c] = 1; }); var cs = Object.keys(ch);
          M.keys.forEach(function (K) { T.push(r2(K.t)); rows.push(cs.map(function (c) { return r2(clamp(num(K.f[c], U.rest(c)), CH[c][0], CH[c][1])); })); });
          var evs = []; if (M.kick) evs.push({ t: r2(M.kick.strike || M.kick.plant), type: "contact" }); if (M.lift) evs.push({ t: r2(M.lift.gripT), type: "grip" }); if (M.air) evs.push({ t: r2(M.air.end), type: "lift" });
          o.motion = { dur: r2(T[T.length - 1]), channels: cs, times: T, values: rows, events: evs.filter(function (e) { return e.t >= 0 && e.t <= T[T.length - 1]; }) };
          o.body = { height: r2(body.measure().height) }; } catch (e) { /* (no body to sample it on yet) */ } }
        o.stats = { n: s.n | 0, ok: s.ok | 0 };
        return o;
      }) };
  }
  // 📦 from a model: glTF extras.lvsSkills (the file's, its asset's or a scene's), checked like any pack
  var pending = {};
  function gltfJson(buf) {
    try {
      var u8 = new Uint8Array(buf), dv = new DataView(buf instanceof ArrayBuffer ? buf : u8.buffer, u8.byteOffset, u8.byteLength);
      if (u8.length > 20 && dv.getUint32(0, true) === 0x46546c67) {                   // "glTF": the JSON chunk first
        var len = dv.getUint32(12, true); if (dv.getUint32(16, true) !== 0x4e4f534a || len > u8.length - 20) return null;
        return JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + len)));
      }
      var head = new TextDecoder().decode(u8.subarray(0, Math.min(u8.length, 64)));
      if (/^\s*\{/.test(head) && u8.length < 64e6) return JSON.parse(new TextDecoder().decode(u8));
    } catch (e) { return null; }
    return null;
  }
  function packsIn(json) {
    if (!json || typeof json !== "object") return [];
    var out = [], add = function (x) { if (x && x.lvsSkills) out.push(x.lvsSkills); };
    add(json.extras); add(json.asset && json.asset.extras); (Array.isArray(json.scenes) ? json.scenes : []).forEach(function (s) { add(s && s.extras); });
    return out;
  }
  function baseName(n) { return String(n || "").replace(/^.*[\\/]/, "").replace(/\.skills\.json$|\.json$|\.(glb|gltf|fbx|obj)$/i, "").toLowerCase(); }
  function fromModel(buf, rec, fileName, name) {
    var nm = String(name || (rec && rec.name) || baseName(fileName) || "this model").slice(0, 40), packs = buf ? packsIn(gltfJson(buf)) : [], key = baseName(fileName);
    var side = pending[key]; delete pending[key];
    var go = function (list) {
      var added = [], rej = [];
      list.forEach(function (pk) { var v = validatePack(pk, { refs: U.refIndex() }); rej = rej.concat(v.rejected); if (v.ok) added = added.concat(importSkills(v, "came with " + nm, rec && rec.id ? { id: rec.id, name: nm } : { name: nm })); });
      if (added.length) { later("🎯 " + added.length + " skill" + (added.length > 1 ? "s" : "") + " came with " + nm + (rej.length ? " (" + rej.length + " left out: " + rej[0].why + ")" : ""), 4200); logEvent({ kind: "pack", who: nm, text: added.length + " skill" + (added.length > 1 ? "s" : "") + " came with " + nm + ": " + added.map(function (id) { return recOf(id).name; }).join(", ") }); }
      else if (rej.length) toast("🎯 The skills in " + nm + " were left out: " + rej[0].why, 4200);
      U.render && U.render(true);
      return { added: added, rejected: rej };
    };
    if (side) return side.then(function (t) { var pk = null; try { pk = JSON.parse(t); } catch (e) { pk = t; } return go(packs.concat([pk])); }, function () { return go(packs); });
    return Promise.resolve(go(packs));
  }
  // a "name.skills.json" picked with the model in the 👥 Cast load window: kept for that model; alone: imported now
  function sidecar(file, modelName) {
    if (!file) return Promise.resolve(null);
    var text = file.text ? file.text() : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsText(file); });
    if (modelName) { pending[baseName(modelName)] = text; return Promise.resolve({ pending: true }); }
    return text.then(function (t) { return importText(t, file.name); });
  }
  function importText(t, fileName) {
    var v = validatePack(t, { refs: U.refIndex() });
    var added = v.ok ? importSkills(v, "from " + (v.name || fileName || "a pack")) : [];
    toast(added.length ? "🎯 " + added.length + " skill" + (added.length > 1 ? "s" : "") + " imported" + (v.rejected.length ? " · " + v.rejected.length + " refused: " + v.rejected[0].why : "") : "🎯 Nothing imported: " + (v.rejected[0] ? v.rejected[0].why : "no skills"), 4200);
    if (added.length) logEvent({ kind: "pack", who: "you", text: added.length + " skill" + (added.length > 1 ? "s" : "") + " imported from " + (fileName || "a pack") + ": " + added.map(function (id) { return recOf(id).name; }).join(", ") });
    return { added: added, rejected: v.rejected };
  }
  function download(pack, fname) {
    var blob = new Blob([JSON.stringify(pack, null, 1)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = fname || "indi-city.skills.json"; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------------- 📜 what happened: the city's learning, kept short ---------------- */
  var _log = null;
  function logList() { if (_log) return _log; try { _log = JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch (e) { _log = []; } if (!Array.isArray(_log)) _log = []; _log = _log.filter(function (e) { return e && typeof e.text === "string"; }); return _log; }
  function logEvent(e) { var L = logList(); e.t = Date.now(); e.text = String(e.text).slice(0, 200); L.push(e); if (L.length > 80) L.splice(0, L.length - 80); try { localStorage.setItem(LOG_KEY, JSON.stringify(L)); } catch (x) {} }

  /* ================= 🏙 in the city: needs, props, sessions ================= */
  var ks = [], props = { piles: [], bars: [], ledges: [] }, kgeo = null, lastNeed = -1e9, lastFar = -1e9, kperf = { n: 0, ms: 0, max: 0 }, freeObjs = [];
  function now() { return st ? st.elapsed || 0 : 0; }
  function gAt(x, z) { return U.groundAt(x, z); }
  function kgeoms() {
    if (kgeo) return kgeo;
    var S = function (c, r) { return new THREE.MeshStandardMaterial({ color: c, roughness: r || 0.8 }); };
    kgeo = { ball: new THREE.SphereGeometry(OBJECTS.football.r, 16, 12), box: new THREE.BoxGeometry(1, 1, 1), bar: new THREE.CylinderGeometry(0.02, 0.02, 1, 8), post: new THREE.CylinderGeometry(0.025, 0.025, 1, 6),
      shelf: new THREE.BoxGeometry(0.7, 0.06, 0.4), ring: new THREE.RingGeometry(0.42, 0.55, 28),
      mBall: S(0xf4f4f4, 0.5), mBox: S(0xb98b55, 0.95), mBar: S(0xff5a36, 0.5), mPost: S(0xdddddd, 0.6), mShelf: S(0x7a5a3a, 0.9),
      mRing: new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }) };
    return kgeo;
  }
  function mesh(g, m, name) { var k = kgeoms(), o = new THREE.Mesh(k[g], k[m]); o.name = "kit-" + name; o.castShadow = true; st.scene.add(o); return o; }
  function gone(o) { if (o && o.parent) o.parent.remove(o); }
  function ktidy() {
    if (ks.length || props.piles.length || props.bars.length || props.ledges.length || freeObjs.length || !kgeo) return;
    for (var k in kgeo) if (kgeo[k] && kgeo[k].dispose) kgeo[k].dispose();
    kgeo = null;
  }
  function boxMesh(X) { var o = mesh("box", "mBox", "box"); o.scale.set(X.w, X.h, X.d); X.mesh = o; return o; }
  function placeBox(X, x, y, z, yaw) { X.p.set(x, y, z); if (X.mesh) { X.mesh.position.copy(X.p); X.mesh.rotation.set(0, yaw || 0, 0); } }
  function barMesh(B) {
    var g = new THREE.Group(); g.name = "kit-bar";
    var bar = new THREE.Mesh(kgeoms().bar, kgeo.mBar); bar.rotation.z = Math.PI / 2; bar.scale.y = 1.2; g.add(bar);
    var p1 = new THREE.Mesh(kgeo.post, kgeo.mPost), p2 = new THREE.Mesh(kgeo.post, kgeo.mPost); p1.position.x = 0.62; p2.position.x = -0.62; g.add(p1); g.add(p2);
    B.g = g; B.bar = bar; B.posts = [p1, p2]; st.scene.add(g); setBar(B, B.h); return g;
  }
  function setBar(B, h) { B.h = h; B.bar.position.y = h; B.posts.forEach(function (p) { p.scale.y = h + 0.04; p.position.y = (h + 0.04) / 2; }); B.g.position.set(B.x, gAt(B.x, B.z), B.z); B.g.rotation.y = B.yaw; }
  function ledgeMesh(Lg) {
    var g = new THREE.Group(); g.name = "kit-ledge";
    var sh = new THREE.Mesh(kgeoms().shelf, kgeo.mShelf), po = new THREE.Mesh(kgeo.post, kgeo.mPost); g.add(sh); g.add(po); Lg.g = g; Lg.sh = sh; Lg.po = po; st.scene.add(g); setLedge(Lg, Lg.h); return g;
  }
  function setLedge(Lg, h) { Lg.h = h; Lg.sh.position.set(0, h, 0.32); Lg.po.scale.y = h; Lg.po.position.set(0, h / 2, 0.55); Lg.g.position.set(Lg.x, gAt(Lg.x, Lg.z), Lg.z); Lg.g.rotation.y = Lg.yaw; if (Lg.ball) Lg.ball.p.set(Lg.x + Math.sin(Lg.yaw) * 0.32, gAt(Lg.x, Lg.z) + h + 0.03 + Lg.ball.r, Lg.z + Math.cos(Lg.yaw) * 0.32); }
  function ballObj() { var b = football(); b.mesh = mesh("ball", "mBall", "football"); return b; }
  function samePlace(a, b) { return a === b || (!!a && !!b && (a.id && a.id === b.id || Math.hypot(a.x - b.x, a.z - b.z) < 0.5)); }
  function inUse(o) { return ks.some(function (S) { return S.pile === o || S.barP === o || S.ledge === o; }) || helps.some(function (H) { return H.ledge === o; }); }
  // 📦🚧 the props: a delivery of boxes by a shop, a low bar and a ledge (a ball stuck on it) in the park — only near you
  function stock() {
    var C = LVS.City; if (!C || !C.places || !st.scene) return;
    var v = U.viewer(), far = function (o) { return Math.hypot(o.x - v.x, o.z - v.z) > 110 && !inUse(o); };
    props.piles = props.piles.filter(function (p) { if (far(p) || (!p.boxes.some(function (X) { return X.at === "pile"; }) && !inUse(p) && now() - p.done > 120)) { p.boxes.forEach(function (X) { gone(X.mesh); }); return false; } return true; });
    props.bars = props.bars.filter(function (b) { if (far(b)) { gone(b.g); return false; } return true; });
    props.ledges = props.ledges.filter(function (l) { if (far(l) || (l.down && !inUse(l) && now() - l.down > 90)) { gone(l.g); if (l.ball) gone(l.ball.mesh); return false; } return true; });
    var pl = C.places();
    if (props.piles.length < 2) pl.filter(function (q) { return q.kind === "shop" && Math.hypot(q.x - v.x, q.z - v.z) < 70 && !props.piles.some(function (p) { return samePlace(p.shop, q); }); }).slice(0, 2 - props.piles.length).forEach(function (q) {
      var a = U.openSpot(q.x, q.z, Math.atan2(v.x - q.x, v.z - q.z), 4.5); if (a === null) return;
      var d = 4.3, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, yaw = a + Math.PI, P0 = { shop: q, label: q.label || "the shop", x: x, z: z, yaw: yaw, door: { x: q.x + Math.sin(a) * 0.2, z: q.z + Math.cos(a) * 0.2 }, boxes: [], done: now() };
      for (var i = 0; i < 3; i++) { var X = boxOf({ m: 6 + i * 2 }); X.at = "pile"; boxMesh(X); P0.boxes.push(X); }
      pilePlace(P0); props.piles.push(P0);
    });
    pl.filter(function (q) { return q.kind === "park" && Math.hypot(q.x - v.x, q.z - v.z) < 70; }).forEach(function (q) {
      if (!props.bars.some(function (b) { return samePlace(b.park, q); })) { var o = parkSpot(q, 0.7, 5); if (o) { var B = { park: q, x: o.x + Math.sin(o.a) * 3, z: o.z + Math.cos(o.a) * 3, yaw: o.a + Math.PI / 2, h: 0.25 }; barMesh(B); props.bars.push(B); } }
      if (!props.ledges.some(function (l) { return samePlace(l.park, q); })) { var o2 = parkSpot(q, -1.4, 4); if (o2) { var Lg = { park: q, x: o2.x + Math.sin(o2.a) * 4, z: o2.z + Math.cos(o2.a) * 4, yaw: o2.a + Math.PI, h: 2.2, ball: ballObj() }; Lg.ball.held = "ledge"; ledgeMesh(Lg); Lg.ball.mesh.position.copy(Lg.ball.p); props.ledges.push(Lg); } }
    });
  }
  // an open stretch in a park: from its middle, or (a fountain, a statue there) from a few steps round it
  function parkSpot(q, yaw, D) {
    for (var k = 0; k < 9; k++) {
      var r = k ? 7 : 0, t = yaw + k * Math.PI / 4, x = q.x + Math.sin(t) * r, z = q.z + Math.cos(t) * r, a = U.openSpot(x, z, yaw, D);
      if (a !== null) return { x: x, z: z, a: a };
    }
    return null;
  }
  function pilePlace(P0) {
    var n = 0;
    P0.boxes.forEach(function (X) { if (X.at !== "pile") return; var y = gAt(P0.x, P0.z), s = n++; placeBox(X, P0.x + Math.sin(P0.yaw + 1.57) * (s % 2 ? 0.25 : -0.2), y + X.h / 2 + (s > 1 ? X.h : 0), P0.z + Math.cos(P0.yaw + 1.57) * (s % 2 ? 0.25 : -0.2), P0.yaw); });
  }

  /* ---- 🤖 needs: what a person's day asks of their body (a pure function: the day's facts in, skills out) ---- */
  var NEEDS = [
    { id: "boxes", skill: "carry", why: "needed to carry boxes", test: function (c) { return !!c.pile && !c.kid && !c.frail && (c.shopJob || c.passing); } },
    { id: "ball", skill: "kick", why: "wanted to kick a ball about", test: function (c) { return c.park && c.playing && (c.kid || c.youth); } },
    { id: "hurdle", skill: "jump_over", why: "wanted to jump over the bar", test: function (c) { return !!c.bar && c.playing && (c.kid || c.youth); } },
    // (an elder's legs don't get them that high: they ask someone younger to help; so does anyone who found they can't)
    { id: "stuck", skill: "jump_reach", why: "saw a ball stuck up on the ledge", ask: true, test: function (c) { return !!c.ledge && !c.carrying; }, own: function (c) { return !c.frail; } },
    { id: "hop", skill: "jump", why: "was playing a jumping game", test: function (c) { return c.park && c.playing && c.kid; } },
    { id: "across", skill: "jump_far", why: "wanted to jump across", test: function (c) { return c.park && c.playing && c.youth; } }
  ];
  // (c.cant: the skills this person found their body can't do — never practised again; where someone can help, they ask)
  function needsOf(R, c) {
    c = c || {};
    var out = [];
    NEEDS.forEach(function (n) {
      try { if (!n.test(c)) return; } catch (e) { return; }
      var self = (!n.own || n.own(c)) && !(c.cant && c.cant[n.skill]);
      if (!self && !n.ask) return;
      var q = { need: n.id, skill: n.skill, why: n.why + (c.where && n.id !== "ball" && n.id !== "hop" ? " " + c.where : n.id === "ball" || n.id === "hop" || n.id === "across" ? " in the park" : "") };
      if (!self) q.help = true;
      out.push(q);
    });
    return out;
  }
  function closest(list, R, d) { var b = null, bd = d; list.forEach(function (o) { var q = Math.hypot(o.x - R.x, o.z - R.z); if (q < bd && !inUse(o)) { bd = q; b = o; } }); return b; }
  function dayOf(R) {
    var kid = U.isKid(R), frail = R.role === "elder", youth = !kid && !frail && num(R.age, 30) < 26, playing = R.act === "play" || R.act === "park";
    var parks = LVS.City && LVS.City.places ? LVS.City.places().filter(function (q) { return q.kind === "park"; }) : [];
    var park = playing && parks.some(function (q) { return Math.hypot(q.x - R.x, q.z - R.z) < 35; });
    var pile = closest(props.piles.filter(function (p) { return p.boxes.some(function (X) { return X.at === "pile"; }); }), R, 25);
    var shopJob = !!(R.job && R.job.place && R.job.place.kind === "shop" && R.act === "work" && pile && samePlace(pile.shop, R.job.place));
    return { kid: kid, frail: frail, youth: youth, playing: playing, park: park, pile: pile, shopJob: shopJob, passing: /errand|walk|visit|shop|work|market/.test(R.act || ""),
      bar: park ? closest(props.bars, R, 25) : null, ledge: now() - (R._stuckT || -1e9) > 300 ? closest(props.ledges.filter(function (l) { return !l.down; }), R, 25) : null,
      where: pile ? "at " + pile.label : park ? "in the park" : "", cant: cantOf(R) };
  }
  function knows(id, kid) { var s = recOf(id); return !!(s && s.learned && s.best && s.best.p && KIDS.skillForChild(kid, s)); }   // 🛡 js/00c-children.js
  function autoCount() { return ks.filter(function (s) { return !s.user; }).length; }
  function busy(R) { return ks.some(function (s) { return s.A && s.A.R === R; }) || helps.some(function (H) { return H.A && H.A.R === R; }) || SK.sessions().some(function (s) { return (s.A && s.A.R === R) || (s.B && s.B.R === R); }); }
  function kitAuto() {
    var Pp = U.P(); if (!Pp) return;
    // (at most MAX_AUTO at a time with js/06z-skills.js's own; one of them always free for these, or a game of catch would keep them out)
    // (someone asking for help keeps a place for their helper)
    var mine = autoCount() + helps.filter(function (H) { return !H.S; }).length, theirs = SK.sessions().filter(function (s) { return !s.user; }).length;
    if (mine >= MAX_AUTO || mine + theirs >= MAX_AUTO + (mine ? 0 : 1)) return;
    var learning = ks.some(function (s) { return s.learnMode; }), h = Pp.hourNow ? Pp.hourNow() : 12;
    var cand = Pp.residents().filter(function (R) { return R.state === "stay" && !busy(R) && U.freeR(R) && U.near(R, 34) && now() - (R._kitT || -1e9) > 90; });
    for (var i = cand.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    for (var k = 0; k < cand.length; k++) {
      var R = cand[k]; if (Pp.wanted && Pp.wanted(R, h) !== R.act) continue;
      var c = dayOf(R), ns = needsOf(R, c); if (!ns.length) continue;
      var nd = ns[Math.floor(Math.random() * ns.length)];
      if (nd.help) { if (helps.length < MAX_HELP && askHelp(R, nd, c)) return; continue; }
      // (a child who could jump for it may still ask a grown-up standing nearby; nobody there: they try themselves)
      if (nd.need === "stuck" && c.kid && helps.length < MAX_HELP && Math.random() < 0.5 && helpers(R, false).length && askHelp(R, nd, c, { orSelf: true })) return;
      if (!knows(nd.skill, c.kid) && learning) continue;            // (one learner at a time near you)
      if (startKit(R, nd.skill, { need: nd, day: c })) return;
    }
  }
  // out of sight: no poses, no balls — a known skill gets a little better with every day that asks for it
  function kitFar() {
    var Pp = U.P(); if (!Pp) return;
    var any = false;
    Pp.residents().forEach(function (R) {
      if (U.near(R, 45) || Math.random() > 0.25) return;
      var kid = U.isKid(R), id = R.act === "work" && R.job && R.job.place && R.job.place.kind === "shop" && !kid ? "carry" : (R.act === "play" || R.act === "park") && (kid || num(R.age, 30) < 26) ? (Math.random() < 0.5 ? "kick" : "jump_over") : null;
      if (!id) return;
      var s = recOf(id);
      if (!knows(id, kid)) { if (s) s.wants = (s.wants || 0) + 1; else kitRec(id).wants = 1; any = true; return; }
      var ps = U.personal(R.id, id); ps.n++; if (Math.random() < 0.55 + 0.4 * U.level(ps)) ps.ok++; any = true;
    });
    if (any) { U.savePeople(); U.saveMem(); }
  }

  /* ---- 🚫 what a body can't do: tries that stay well short however they're changed ----
     After CANT_N tries with none good, the best still short by more than twice the tolerance and the
     last CANT_W tries closing less than a quarter of that gap: at this rate it would take them for ever,
     so their body can't (an elder's jump to the ledge stays 7-9 cm short). Not for a lift or a carry:
     those fail by grip and balance, which practice fixes. */
  var CANT_N = 16, CANT_W = 8;
  function cantYet(hist, tol, base) {
    if (base === "lift" || !hist || hist.length < CANT_N) return null;
    var best = -1e9, at = [];
    for (var i = 0; i < hist.length; i++) { var e = hist[i]; if (e.ok) return null; best = Math.max(best, num(e.res && e.res.err, -99)); at.push(best); }
    var gap = -best; if (!(gap > 2 * tol)) return null;
    var gain = best - at[at.length - 1 - CANT_W];
    return gain < gap * 0.25 ? { short: r2(gap), tries: hist.length } : null;
  }
  var CANT_SAY = { reach: "Too high for me.", over: "Too high for me.", rise: "I can't jump that high.", distance: "Too far for me.", rest: "I can't kick it that far.", height: "I can't kick it that high." };
  function noteCant(R, S, cn, b) {
    var ps = U.personal(R.id, S.id), rec = recOf(S.id), cm = Math.round(cn.short * 100);
    ps.cant = { at: Date.now(), short: cn.short, n: cn.tries, h: r2(b.measure().height) }; U.savePeople();
    logEvent({ kind: "cant", who: R.first, rid: R.id, skill: S.id, text: R.first + " " + (S.need ? S.need.why : "practised") + " → tried " + rec.name + " " + cn.tries + " times, still " + cm + " cm short: their body can't, so they stopped" });
    // (in their own memories too, for their mind and their talk: js/06k-brain.js)
    var line = "Tried " + rec.name.toLowerCase() + " " + cn.tries + " times; I'm " + cm + " cm short. " + (b.kid ? "I'll ask a grown-up." : "I'll ask someone to help.");
    if (R.brain && Array.isArray(R.brain.memory) && R.brain.memory.indexOf(line) < 0) { R.brain.memory.push(line); R.brain.memory = R.brain.memory.slice(-20); }
  }
  // the skills this person found they can't (still their body: about the same height)
  function cantOf(R) {
    var me = U.people()[R.id], out = null; if (!me) return null;
    for (var id in me) {
      var c = me[id] && me[id].cant; if (!c) continue;
      if (c.h && R.rig) { if (R._cantRig !== R.rig) { R._cantRig = R.rig; try { R._cantH = U.bodyOf(R).measure().height; } catch (e) { R._cantH = 0; } } if (R._cantH && Math.abs(R._cantH - c.h) > 0.04) continue; }
      (out || (out = {}))[id] = c;
    }
    return out;
  }

  /* ---- 🙏 asking for help: a ball stuck up on the ledge that this body can't reach ----
     An elder (or anyone who found they can't, or a child who would rather ask) walks up to it, looks
     round for someone able who is free and outdoors within HELP_R metres and in sight (js/06s-sight.js),
     and asks. The helper — always a grown-up when a child asks; a teen may help an elder — comes over
     and does the reach (the city's skill fitted to their body, or learned by trying), taps the ball
     down to them, and they thank each other. Nobody about: an elder gives up with a shrug (and doesn't
     ask again for a while); a child tries it themselves. */
  var helps = [], HELP_R = 25, MAX_HELP = 1, HAND_V = 0.75, LOOKS = [1.5, -1.5, Math.PI];
  function fem(R) { return /woman|girl/.test(R.kind || "") || R.entryG === "f" || !!(R.rig && R.rig.female); }
  function say(H, R, text) { H.said.push({ who: R.first, rid: R.id, text: text, t: now() }); U.bubble(R, text); }
  function holdR(R, H) {
    var A = U.Actor(R, H), idle = A.ctl.frame;
    A.ctl.frame = function () { var g = A.gst; if (g && now() - g.t0 < g.dur) return { clip: g.clip, t: now() - g.t0, moving: false }; A.gst = null; return idle(); };
    return A;
  }
  function gestOf(name) { var L = LVS.Gestures && LVS.Gestures._LIB; return L && L[name] ? L[name] : null; }
  function gesture(A, name) { var g = gestOf(name); if (g) { A.gst = { name: name, clip: { pose: { frames: g.frames, duration: g.dur, loop: false } }, dur: g.dur, t0: now() }; A.mode = "idle"; } }
  function freeGesture(R, name, T) { try { if (LVS.Gestures && gestOf(name)) LVS.Gestures.play(R, name, { face: T ? { x: T.x, z: T.z } : null }); } catch (e) {} }
  // who could do it for them: able (not a child for a child; never an elder; nobody who found they can't), free, outdoors, near
  function able(R, asker, id) {
    if (R.role === "elder" || R.carrying) return false;
    if (U.isKid(R) && !KIDS.childMayHelp(U.isKid(asker), asker.role, num(R.age, 0))) return false;   // 🛡 a child asking: only a grown-up helps (js/00c-children.js)
    var me = U.people()[R.id]; return !(me && me[id] && me[id].cant);
  }
  function helpers(asker, seen) {
    var Pp = U.P(); if (!Pp) return [];
    var out = [], S = LVS.Sight, eyes = seen && S && S.canSee && (!S.on || S.on());
    Pp.residents().forEach(function (R) {
      if (R === asker || !R.root) return;
      var d = Math.hypot(R.x - asker.x, R.z - asker.z); if (d > HELP_R) return;
      if ((R.state !== "stay" && R.state !== "walk") || busy(R) || !U.freeR(R) || now() - (R._kitT || -1e9) < 20 || !able(R, asker, "jump_reach")) return;
      if (eyes && !S.canSee(asker, R).seen) return;
      out.push({ R: R, d: d + (U.isKid(R) ? 100 : 0) });                 // (a grown-up first)
    });
    return out.sort(function (a, b) { return a.d - b.d; }).map(function (q) { return q.R; });
  }
  function askHelp(R, nd, c, o) {
    o = o || {};
    if (!st || !R || !U.freeR(R) || busy(R)) return null;
    var Lg = (c && c.ledge) || closest(props.ledges.filter(function (l) { return !l.down; }), R, HELP_R); if (!Lg) return null;
    stopR(R); SK.stop(R);
    var H = { kind: "help", id: nd.skill || "jump_reach", need: nd, ledge: Lg, phase: "notice", t: 0, wait: 0, k: 0, said: [], kid: U.isKid(R), orSelf: !!o.orSelf, pace: o.pace || 1, helper: null, S: null };
    var A = H.A = holdR(R, H), side = Math.random() < 0.5 ? 1 : -1;
    // (to one side in front of the ledge, out of the way of the jump)
    var sx = Lg.x + Math.sin(Lg.yaw) * 1.8 + Math.sin(Lg.yaw + Math.PI / 2) * 1.2 * side, sz = Lg.z + Math.cos(Lg.yaw) * 1.8 + Math.cos(Lg.yaw + Math.PI / 2) * 1.2 * side;
    H.yawL = Math.atan2(Lg.x - sx, Lg.z - sz);
    if (Math.hypot(sx - R.x, sz - R.z) > 1.2) U.walkTo(A, sx, sz, H.kid ? 1.5 : R.role === "elder" ? 0.9 : 1.2, function () { A.yaw = H.yawL; });
    else A.yaw = H.yawL = Math.atan2(Lg.x - R.x, Lg.z - R.z);
    helps.push(H);
    say(H, R, o.after ? (H.kid ? "I need a grown-up to help." : "I'll ask someone to help.") : H.kid ? "Oh no, my ball is stuck up there!" : "Arre, the ball is stuck up there.");
    U.render(); return H;
  }
  function stepHelp(H, dt) {
    var A = H.A, R = A.R, Q = H.helper; H.t += dt;
    if (H.t > 150) { endHelp(H, "took too long"); return; }
    if (A.mode === "walk") return;
    if (H.wait > 0) { H.wait -= dt; return; }
    if (H.phase === "notice") { A.yaw = H.yawL; H.phase = "look"; H.wait = 0.8; return; }
    if (H.phase === "look") {                                    // (looking round: whoever comes into view)
      var who = helpers(R, true)[0];
      if (who) { H.helper = who; H.phase = "ask"; A.yaw = Math.atan2(who.x - R.x, who.z - R.z); gesture(A, H.kid ? "wave" : "beckon");
        say(H, R, H.kid ? (fem(who) ? "Aunty" : "Uncle") + ", can you help me get my ball down, please?" : "Beta, can you help me get that ball down?"); H.wait = 1.6; return; }
      if (H.k < LOOKS.length) { A.yaw = H.yawL + LOOKS[H.k++]; H.wait = 0.7; return; }
      A.yaw = H.yawL;
      if (H.orSelf) { say(H, R, "I'll try it myself!"); var nd = H.need; endHelp(H, "nobody about"); startKit(R, H.id, { need: { need: nd.need, skill: H.id, why: nd.why }, day: { ledge: H.ledge } }); return; }
      gesture(A, "shrug"); say(H, R, "Too high for me. Never mind."); H.phase = "bye"; H.how = "nobody about"; H.wait = 1.8; return;
    }
    if (H.phase === "ask") {                                     // they heard: they come and do it
      var S = U.freeR(Q) && !busy(Q) ? startKit(Q, H.id, { need: { need: "help", skill: H.id, why: "helped " + R.first + " get the ball down" }, day: { ledge: H.ledge } }) : null;
      if (!S) { gesture(A, "shrug"); say(H, R, "Never mind, beta."); H.phase = "bye"; H.how = "the helper was busy"; H.wait = 1.6; return; }
      S.help = H; H.S = S; say(H, Q, H.kid ? "Sure, I'll get it." : "Sure, " + (fem(R) ? "Aunty" : "Uncle") + "!");
      H.phase = "help"; return;
    }
    if (H.phase === "help") {
      if (!H.S.done) { if (!A.gst) A.yaw = Math.atan2(H.ledge.x - R.x, H.ledge.z - R.z); return; }
      if (H.ledge.down) { H.phase = "down"; H.wait = 0.9; return; }
      gesture(A, "shrug"); say(H, R, H.kid ? "That's okay, thank you for trying!" : "Never mind, thank you for trying, beta."); H.phase = "bye"; H.how = "it stayed up there"; H.wait = 1.8; return;
    }
    if (H.phase === "down") { say(H, Q, H.kid ? "Here you go!" : "Here you go, " + (fem(R) ? "Aunty" : "Uncle") + "."); freeGesture(Q, "point", R); H.phase = "thank"; H.wait = 1.3; return; }
    if (H.phase === "thank") {
      A.yaw = Math.atan2(Q.x - R.x, Q.z - R.z); gesture(A, H.kid ? "thumbs_up" : "namaste");
      say(H, R, H.kid ? "Thank you so much!" : "Thank you, beta. God bless you."); H.phase = "welcome"; H.wait = 1.8; return;
    }
    if (H.phase === "welcome") { say(H, Q, H.kid ? "You're welcome. Have fun!" : "Anytime!"); freeGesture(Q, "nod", R); H.phase = "bye"; H.how = "got it down"; H.wait = 1.2; return; }
    if (H.phase === "bye") endHelp(H, H.how);
  }
  function endHelp(H, how) {
    if (H.done) return; H.done = true;
    var i = helps.indexOf(H); if (i >= 0) helps.splice(i, 1);
    var A = H.A, R = A && A.R, shrug = A && A.gst && A.gst.name === "shrug";
    if (R) { R._kitT = now(); if (how !== "nobody about" || !H.orSelf) R._stuckT = now(); }
    if (A) U.release(A);
    if (R && shrug && how) freeGesture(R, "shrug");                      // (let go mid-shrug: it finishes on its own)
    if (R && how) logEvent({ kind: "help", who: R.first, rid: R.id, skill: H.id, ok: how === "got it down", helper: H.helper ? H.helper.first : null,
      text: H.helper ? R.first + " couldn't reach the ball on the ledge and asked " + H.helper.first + " → " + (how === "got it down" ? H.helper.first + " got it down for them" : how) : R.first + " couldn't reach the ball on the ledge; " + how + (H.orSelf ? ", so they tried themselves" : ": they gave up") });
    H.A = null; U.render();
  }

  /* ---- a session: one person, one skill, a few tries (learning it, or just doing it) ---- */
  function startKit(R, id, o) {
    o = o || {};
    if (!st || !R || !U.freeR(R)) return null;
    var base = baseOf(id); if (!base) return null;
    stopR(R); SK.stop(R);
    var rec = kitRec(id), def = DEFS[base];
    var S = { kit: true, kind: "kit", id: id, base: base, def: def, user: !!o.user, need: o.need || null, log: [], t: 0, phase: "ready", wait: 0.6, tries: 0, pace: o.pace || 1, used: [], aiSay: "", aiRej: [] };
    var A = S.A = U.Actor(R, S), body = A.body, kid = body.kid;
    if (!KIDS.skillForChild(kid, rec)) { U.release(A); return null; }   // 🛡 grown-ups' skill: not for a child (js/00c-children.js)
    var m = measureOf(id, body); S.T = m.target; S.tol = m.tol; S.measure = m.kind;
    // the city's version: fitted to this body first (a few tries in the head, a little each frame: stepKit), or their own fit, kept
    var ps = U.personal(R.id, id), known = knows(id, kid) ? new Fit(id, body, ps, m) : null;
    S.learnMode = !known;
    if (known) { S.fit = known.done ? null : known; S.start = known.done ? known.p : known.base; S.from = rec.pack ? rec.from : "the city's skill"; }
    else { var sd = seedKit(id, body); S.start = sd.p; S.used = sd.used; S.from = sd.used.length ? "what the city knows" : "nothing"; if (sd.used.length && !(rec.refs || []).length) rec.refs = sd.used.map(function (u) { return { id: u.id, name: u.name, part: u.part }; }); }
    S.L = learnerOf(def, S.start, { target: S.T, tol: S.tol, rng: U.rngOf((Math.random() * 4294967296) >>> 0), sigma: known ? 0.03 : 0.15, measure: S.measure });
    S.ex = rec.best && rec.best.ex || null; S.ctx = ctxOf(body, base);
    S.rng = U.rngOf((Math.random() * 4294967296) >>> 0);
    if (!setPlace(S, o.day || dayOf(R))) { U.release(A); return null; }
    ks.push(S);
    U.bubble(R, S.learnMode ? (kid ? "I want to try!" : "Let me try this.") : (kid ? "Watch this!" : "Right."));
    if (S.learnMode && U.aiOk()) {
      S.phase = "think"; S.sys = U.aiSystemOf(def, body, S.ctx.refs, S.ctx.keys);
      U.aiAsk(S.sys, def.goal(S.T, S.measure) + " Nobody has done it yet. Propose the first try.").then(function (ans) { coach(S, ans); }, function (e) { S.aiSay = "(the AI couldn't answer: " + String(e && e.message || e).slice(0, 80) + ")"; })
        .then(function () { if (S.phase === "think") S.phase = "ready"; });
    }
    U.render(); return S;
  }
  function coach(S, ans) {
    var v = useCoach(ans, S.def, S.ctx, S.L, S.base), rec = recOf(S.id);
    S.aiSay = v.say; S.aiRej = v.rejected; rec.ai = (rec.ai || 0) + 1;
    if (v.ok) { S.ex = v.ex; if (v.used.length) { S.used = v.used; rec.refs = v.used.map(function (u) { return { id: u.id, name: u.name, part: u.part, ai: true }; }); } }
    U.saveMem();
  }
  // where it happens: by the pile, at the bar, under the ledge, or any open spot in front of them
  function setPlace(S, c) {
    var A = S.A, R = A.R, y0 = R.yaw || 0;
    S.ox = R.x; S.oz = R.z;
    if (S.base === "lift") {
      var P0 = c.pile || closest(props.piles.filter(function (p) { return p.boxes.some(function (X) { return X.at === "pile"; }); }), R, 30);
      if (P0) { S.pile = P0; S.yaw = P0.yaw; S.ox = P0.x - Math.sin(P0.yaw) * 0.75; S.oz = P0.z - Math.cos(P0.yaw) * 0.75; }
      else { var a = U.openSpot(R.x, R.z, y0, S.measure === "carry" ? S.T + 1.5 : 2); if (a === null) return false; S.yaw = a; var X = boxOf(null, A.body.kid, A.body.old); boxMesh(X); X.at = "temp"; S.temp = X; placeBox(X, R.x + Math.sin(a) * 0.6, gAt(R.x, R.z) + X.h / 2, R.z + Math.cos(a) * 0.6, a); }
    } else if (S.measure === "over") {
      var B = c.bar || closest(props.bars, R, 30);
      if (!B) { var a1 = U.openSpot(R.x, R.z, y0, 3); if (a1 === null) return false; B = { x: R.x + Math.sin(a1) * 1.2, z: R.z + Math.cos(a1) * 1.2, yaw: a1 + Math.PI / 2, h: S.T, temp: true }; barMesh(B); S.tempBar = B; }
      S.barP = B; setBar(B, S.T);
      var side = Math.sin(B.yaw - Math.PI / 2) * (R.x - B.x) + Math.cos(B.yaw - Math.PI / 2) * (R.z - B.z) > 0 ? 1 : -1;
      S.yaw = B.yaw - Math.PI / 2 + (side > 0 ? Math.PI : 0); S.ox = B.x - Math.sin(S.yaw) * 0.55; S.oz = B.z - Math.cos(S.yaw) * 0.55;
    } else if (S.measure === "reach") {
      var Lg = c.ledge || closest(props.ledges.filter(function (l) { return !l.down; }), R, 30);
      if (!Lg) { var a2 = U.openSpot(R.x, R.z, y0, 2); if (a2 === null) return false; Lg = { x: R.x + Math.sin(a2) * 0.9, z: R.z + Math.cos(a2) * 0.9, yaw: a2 + Math.PI, h: S.T, temp: true, ball: ballObj() }; Lg.ball.held = "ledge"; ledgeMesh(Lg); S.tempLedge = Lg; }
      // (the shelf a little under the target: the ball on it is at the hand's height, so a reach that counts knocks it off)
      S.ledge = Lg; setLedge(Lg, Math.max(S.T - 0.03, 1.3)); if (Lg.ball && Lg.ball.mesh) Lg.ball.mesh.position.copy(Lg.ball.p);
      S.yaw = Lg.yaw + Math.PI; S.ox = Lg.x + Math.sin(Lg.yaw) * 0.12; S.oz = Lg.z + Math.cos(Lg.yaw) * 0.12;
    } else {
      var D = S.base === "kick" ? S.T + 2 : 3, a3 = U.openSpot(R.x, R.z, y0, D); if (a3 === null) return false; S.yaw = a3;
      if (S.base === "kick") { S.ball = ballObj(); S.ball.p.set(R.x + Math.sin(a3) * 0.45, gAt(R.x, R.z) + S.ball.r, R.z + Math.cos(a3) * 0.45); S.ball.mesh.position.copy(S.ball.p); S.ring = mesh("ring", "mRing", "ring"); S.ring.rotation.x = -Math.PI / 2; S.ring.position.set(R.x + Math.sin(a3) * (S.T + 0.5), gAt(R.x, R.z) + 0.03, R.z + Math.cos(a3) * (S.T + 0.5)); }
    }
    if (Math.hypot(S.ox - R.x, S.oz - R.z) > 0.3) { S.phase = "ready"; U.walkTo(A, S.ox, S.oz, null, function () { A.yaw = S.yaw; }); }
    else A.yaw = S.yaw;
    return true;
  }
  function nextBox(S) { if (S.temp) return S.temp; return S.pile ? S.pile.boxes.filter(function (X) { return X.at === "pile"; }).pop() || null : null; }
  function beginTry(S) {
    var A = S.A, R = A.R, body = A.body;
    A.yaw = S.yaw; R.yaw = S.yaw; R.face = S.yaw; U.syncBody(A); body.yaw = S.yaw;
    var box = null;
    if (S.base === "lift") { box = S.box = nextBox(S); if (!box) { finishKit(S, "no more boxes"); return; } box.at = "busy"; if (S.pile) pilePlace(S.pile); }
    var p = S.L.next(); S.p = p;
    var M = built(S.def, p, body, S.ex, { box: box, holdH: S.measure === "lift" ? S.T : body.measure().height * 0.48 });
    if (M.swingT) p.swingT = M.swingT; if (M.pushT) p.pushT = M.pushT;
    S.run = new Run(body, M, { measure: S.measure, target: S.T, tol: S.tol, ball: S.ball || null, ballAt: p.ballAt, side: p.side, aim: p.aim, aimJ: U.gauss(S.rng) * 0.015,
      bar: S.measure === "over" ? { at: 0.35, h: S.T, d: 0.08 } : null, box: box, carry: S.measure === "carry" ? S.T : 0, groundAt: gAt });
    if (S.barP) { var r = S.run, bx = r.toe0.x + r.F.x * 0.39, bz = r.toe0.z + r.F.z * 0.39; S.barP.x = bx; S.barP.z = bz; setBar(S.barP, S.T); }
    S.phase = "try"; S.tries++;
  }
  function stepTry(S, dt) {
    var A = S.A, run = S.run, b = A.body;
    var done = run.step(dt);
    run.display(A.f);
    var dx = b.x - run.x0, dz = b.z - run.z0, Fy = run.F, Ry = run.Rt;
    A.f.bodyX = r2(dx * Ry.x + dz * Ry.z) || 0; A.f.bodyZ = r2(dx * Fy.x + dz * Fy.z) || 0;          // (metres: right, forward — js/08-animator.js bodyTurn)
    A.mode = "pose";
    if (S.ball && S.ball.mesh) S.ball.mesh.position.copy(S.ball.p);
    if (S.box && S.box.mesh) { S.box.mesh.position.copy(S.box.p); S.box.mesh.rotation.set(0, S.yaw, 0); }
    if (S.ledge && S.ledge.ball && !S.ledge.down && run.maxHand >= S.ledge.h + 0.02) knockDown(S.ledge, run, S.help && S.help.A ? S.help.A.R : null);
    if (done) afterTry(S);
  }
  // (helping someone: tapped down their way, so it lands and rolls to their feet)
  function knockDown(Lg, run, to) {
    var B = Lg.ball; Lg.down = now(); B.held = null; B.rest = false; B.t = 0; B.maxY = B.p.y;
    if (to) { var dx = to.x - B.p.x, dz = to.z - B.p.z, d = Math.hypot(dx, dz) || 1, v = clamp(d * HAND_V, 0.4, 2.4); B.v.set(dx / d * v, 1.2, dz / d * v); }
    else B.v.set(run.F.x * 0.6, 1.2, run.F.z * 0.6);
    freeObjs.push(B);
  }
  function afterTry(S) {
    var A = S.A, R = A.R, b = A.body, run = S.run, res = run.res, rec = recOf(S.id);
    var e = S.L.report(S.p, res);
    e.res.target = S.T;
    U.remember(S.id, e, R.first, null, S.ex);
    if (rec.best && rec.best.p === e.p) rec.best.h = r2(b.measure().height);          // (on whose body it was found: the next body fits it from that)
    rec.kid = rec.kid === undefined ? true : rec.kid;
    personalKit(U.personal(R.id, S.id), res, S.T, e.ok, S.learnMode ? null : { p: S.p, id: S.id, body: b }); U.savePeople();
    S.log.push({ n: e.n, ok: e.ok, note: e.note });
    if (S.learnMode && S.L.learned() && !rec.learned) {
      rec.learned = true; rec.learnedIn = S.L.hist.length; rec.learnedBy = R.first; U.saveMem();
      var from = S.used.length ? " (from " + S.used.map(function (u) { return u.name; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 3).join(", ") + ")" : " (from nothing)";
      logEvent({ kind: "learned", who: R.first, rid: R.id, skill: S.id, text: R.first + " " + (S.need ? S.need.why : "practised") + " → learned " + rec.name + " in " + S.L.hist.length + " tries" + from });
      toast("🧠 " + R.first + " learned " + rec.name + " in " + S.L.hist.length + " tries — now the whole city knows it", 3800);
      U.bubble(R, b.kid ? "I can do it!" : "Got the hang of it."); S.learnMode = false; S.left = 2;
    } else if (!S.learnMode && !S.logged && (e.ok || S.tries >= 2)) {
      S.logged = true;
      var ps = U.personal(R.id, S.id); ps.uses = (ps.uses || 0) + 1;
      if (ps.uses <= 2) logEvent({ kind: "used", who: R.first, rid: R.id, skill: S.id, text: R.first + " " + (S.need ? S.need.why : "wanted to") + " → used " + rec.name + (rec.learnedBy && rec.learnedBy !== R.first ? " (learned by " + rec.learnedBy + ")" : rec.pack ? " (" + rec.from + ")" : "") + ": " + e.note });
    } else if (e.n === 1 || e.ok || e.n % 4 === 0) U.bubble(R, e.note.split(",")[0]);
    // where they are now: a jump forward or a carry moved them
    R.x += b.x - run.x0; R.z += b.z - run.z0; for (var k in A.f) delete A.f[k]; A.mode = "idle";
    // 🚫 their body can't: the best try stays well short however they change it — they stop, and remember it
    var cn = S.learnMode && !S.L.learned() ? cantYet(S.L.hist, S.tol, S.base) : null;
    if (cn) {
      noteCant(R, S, cn, b);
      var nd = S.need, again = nd && !S.user && NEEDS.some(function (n) { return n.id === nd.need && n.ask; });
      finishKit(S, CANT_SAY[S.measure] || "My body can't do this.");
      if (again && helps.length < MAX_HELP) askHelp(R, { need: nd.need, skill: S.id, why: nd.why, help: true }, dayOf(R), { after: true });
      return;
    }
    // what's next
    var over = S.learnMode ? S.tries >= (S.user ? 60 : 40) : (S.left !== undefined ? --S.left <= 0 : S.tries >= (S.user ? 6 : 3));
    if (S.base === "lift") {
      var X = S.box;
      if (S.measure === "carry" && res.ok && res.placed) { X.at = "door"; if (S.pile) S.pile.done = now(); }
      else if (X.at === "busy") { X.at = S.temp ? "temp" : "pile"; X.v.set(0, 0, 0); }
      if (X.at !== "door" && S.pile) pilePlace(S.pile);
      if (X.at === "temp") placeBox(X, S.ox + Math.sin(S.yaw) * 0.6, gAt(S.ox, S.oz) + X.h / 2, S.oz + Math.cos(S.yaw) * 0.6, S.yaw);
      S.box = null;
      if (S.pile && !nextBox(S)) { finishKit(S, "all the boxes are in"); return; }
    }
    if (S.ledge && S.ledge.down) { finishKit(S, "got the ball down"); return; }
    if (over) { finishKit(S, S.learnMode ? "not yet: another day" : "done"); return; }
    S.phase = "ready"; S.wait = 0.7;
    if (S.base === "kick" && S.ball) {                                   // to the ball, and kick it back the other way
      if (res.hits) { S.yaw += Math.PI; S.ring.position.set(S.ball.p.x + Math.sin(S.yaw) * S.T, S.ring.position.y, S.ball.p.z + Math.cos(S.yaw) * S.T); }
      var tx = S.ball.p.x - Math.sin(S.yaw) * 0.5, tz = S.ball.p.z - Math.cos(S.yaw) * 0.5;
      U.walkTo(A, tx, tz, null, function () { A.yaw = S.yaw; });
    } else if (S.measure === "over" && S.barP && res.left && !res.short) {
      S.yaw += Math.PI; S.ox = S.barP.x - Math.sin(S.yaw) * 0.55; S.oz = S.barP.z - Math.cos(S.yaw) * 0.55; U.walkTo(A, S.ox, S.oz, null, function () { A.yaw = S.yaw; });
    } else if (Math.hypot(R.x - S.ox, R.z - S.oz) > 0.25) U.walkTo(A, S.ox, S.oz, null, function () { A.yaw = S.yaw; });
    if (S.learnMode && U.aiOk() && S.L.hist.length % U.ROUND === 0 && !S.L.learned()) {
      S.phase = "think";
      U.aiAsk(S.sys || (S.sys = U.aiSystemOf(S.def, b, S.ctx.refs, S.ctx.keys)), coachPrompt(S.def, S.T, S.measure, S.L)).then(function (ans) { coach(S, ans); }, function () {}).then(function () { if (S.phase === "think") S.phase = "ready"; });
    }
    U.render();
  }
  function finishKit(S, why) {
    var rec = recOf(S.id), R = S.A && S.A.R;
    if (R && S.learnMode && S.tries >= 3) logEvent({ kind: "tried", who: R.first, rid: R.id, skill: S.id, text: R.first + " " + (S.need ? S.need.why : "practised") + " → tried " + rec.name + " " + S.tries + " times: " + why + " (best: " + (S.L.best ? S.L.best.note : "") + ")" });
    if (R && why) U.bubble(R, why === "all the boxes are in" ? "All in!" : why === "got the ball down" ? "Got it!" : why);
    endKit(S);
  }
  function endKit(S) {
    if (S.done) return; S.done = true;
    if (S.A) { if (S.A.R) S.A.R._kitT = now(); U.release(S.A); }
    if (S.ball) { gone(S.ball.mesh); S.ball = null; }
    gone(S.ring);
    if (S.temp) gone(S.temp.mesh);
    if (S.box && S.box.at === "busy") { S.box.at = "pile"; if (S.pile) pilePlace(S.pile); }
    if (S.tempBar) gone(S.tempBar.g);
    if (S.tempLedge) { gone(S.tempLedge.g); if (S.tempLedge.ball && freeObjs.indexOf(S.tempLedge.ball) < 0) gone(S.tempLedge.ball.mesh); }
    var i = ks.indexOf(S); if (i >= 0) ks.splice(i, 1);
    S.A = null; ktidy(); U.render();
  }
  function stopR(R) { ks.filter(function (s) { return s.A && s.A.R === R; }).forEach(endKit); helps.filter(function (H) { return H.A && H.A.R === R; }).forEach(function (H) { endHelp(H, null); }); }
  function lost(S) {
    var A = S.A, R = A && A.R, Pp = U.P();
    return !A || A.lost || !R.root || R.gone || R.played || !(R.gest && R.gest.ext === A.ctl) || !Pp || Pp.all().indexOf(R) < 0;
  }
  function stepKit(S, dt) {
    var A = S.A; S.t += dt;
    // (the tries in the head, on the spot of the first real one, while they walk there; the frame's share only)
    if (S.fit) {
      if (!S.fit.at) { S.fit.at = { x: S.ox, z: S.oz, yaw: S.yaw }; if (S.base === "lift") S.fit.boxSpec = nextBox(S); }      // (the box they'll lift: its size and weight)
      var t0 = msNow(); S.fit.step(Math.max(0.05, fitLeft)); fitLeft -= msNow() - t0;
      if (!S.fit.done) return;
      S.start = S.fit.p; S.L = learnerOf(S.def, S.start, { target: S.T, tol: S.tol, rng: S.L.rng, sigma: 0.03, measure: S.measure }); S.fit = null;
    }
    if (S.phase === "think" || A.mode === "walk") return;
    if (S.phase === "ready") { S.wait -= dt; if (S.wait <= 0) beginTry(S); return; }
    if (S.phase === "try") stepTry(S, dt);
  }
  function update(dt) {
    if (!st) return;
    var t0 = performance.now(); fitLeft = FIT_MS;
    dt = Math.min(0.05, dt);
    if (st.appMode === "game" && now() - lastNeed > 3) { lastNeed = now(); try { stock(); kitAuto(); } catch (e) { if (window.console) console.warn("SkillKit:", e && e.message); } }
    if (now() - lastFar > 20) { lastFar = now(); try { kitFar(); } catch (e) { /* (a resident gone mid-way) */ } }
    for (var i = ks.length - 1; i >= 0; i--) {
      var S = ks[i];
      try {
        if (lost(S) || (!S.user && !U.near(S.A.R, 60))) { endKit(S); continue; }
        stepKit(S, dt * (S.pace || 1));
      } catch (e) { if (window.console) console.warn("SkillKit:", e && e.message); endKit(S); }
    }
    for (var h = helps.length - 1; h >= 0; h--) {
      var H = helps[h];
      try { if (lost(H) || !U.near(H.A.R, 60)) { endHelp(H, null); continue; } stepHelp(H, dt * (H.pace || 1)); } catch (e) { if (window.console) console.warn("SkillKit:", e && e.message); endHelp(H, null); }
    }
    for (var j = freeObjs.length - 1; j >= 0; j--) {
      var B = freeObjs[j]; U.stepBall(B, dt, gAt); U.wallBall(B); if (B.mesh) B.mesh.position.copy(B.p);
      if (B.rest && now() - (B.restAt || (B.restAt = now())) > 20) { gone(B.mesh); freeObjs.splice(j, 1); }
    }
    if (ks.length || helps.length) { var ms = performance.now() - t0; kperf.n++; kperf.ms += ms; kperf.max = Math.max(kperf.max, ms); }
    ktidy();
  }

  /* ---------------- 🎯 its parts of the skills panel (js/06z-skills.js render calls these) ---------------- */
  var MEAS_OPTS = [["kick", "rest", "⚽ kick a ball to a spot (m)"], ["kick", "height", "⚽ kick it high (m)"], ["jump", "rise", "🦘 jump up (m the hips rise)"], ["jump", "distance", "🦘 jump forward (m)"],
    ["jump", "over", "🚧 jump over a bar (m high)"], ["jump", "reach", "🙌 jump and reach (m above the ground)"], ["lift", "lift", "📦 lift a box to a height (m)"], ["lift", "carry", "📦 lift & carry a box (m)"]];
  function kitIds(kid) { var S = mem().skills; return Object.keys(LIB).concat(Object.keys(S).filter(function (id) { return !LIB[id] && owns(S[id]); })).filter(function (id) { return KIDS.skillForChild(kid, S[id]); }); }   // 🛡 js/00c-children.js
  function nameOf(id) { var s = recOf(id); return s ? s.name : LIB[id] ? LIB[id].name : id; }
  function iconOf(id) { var b = baseOf(id); return (LIB[id] && LIB[id].icon) || (DEFS[b] && DEFS[b].icon) || "🎯"; }
  function residentPanel(R, BTN) {
    var kid = U.isKid(R), c = dayOf(R), ns = needsOf(R, c);
    var h = '<div style="margin-top:6px">🦵 Body skill: <select id="kit-what" style="font:12px system-ui;border-radius:6px">' + kitIds(kid).map(function (id) { return '<option value="' + esc(id) + '">' + iconOf(id) + ' ' + esc(nameOf(id)) + (knows(id, kid) ? " ✓" : "") + '</option>'; }).join("") +
      '</select> <button type="button" data-sk="kit-go" style="' + BTN + 'background:linear-gradient(90deg,#3ddc97,#36a3ff);border:none">▶ Try</button></div>';
    if (ns.length) h += '<div style="font-size:11px;opacity:.75;margin-top:3px">Their day asks: ' + ns.map(function (n) { return esc(n.why) + " → " + iconOf(n.skill) + " " + esc(nameOf(n.skill)) + (n.help ? " (too high for them: they ask someone to help)" : knows(n.skill, kid) ? " (known)" : " (nobody knows it yet)"); }).join("; ") + '</div>';
    var cn = c.cant ? Object.keys(c.cant) : [];
    if (cn.length) h += '<div style="font-size:11px;opacity:.6;margin-top:2px">🚫 Found their body can\'t: ' + cn.map(function (id) { return esc(nameOf(id)) + " (" + Math.round(c.cant[id].short * 100) + " cm short after " + c.cant[id].n + " tries)"; }).join(", ") + '</div>';
    return h;
  }
  function sessionsPanel() {
    if (!ks.length && !helps.length) return "";
    return helps.map(function (H) { return '<div style="border-top:1px solid rgba(255,255,255,.1);padding:4px 0;font-size:12px">🙏 <b>' + esc(H.A ? H.A.R.first : "") + '</b> ' + (H.helper ? "asked " + esc(H.helper.first) + " to get the ball down" : "is looking for someone to help with the ball") + '</div>'; }).join("") + ks.map(function (S, i) {
      var L = S.L, R = S.A ? S.A.R : null;
      return '<div style="border-top:1px solid rgba(255,255,255,.1);padding:4px 0;font-size:12px">' + iconOf(S.id) + ' <b>' + esc(R ? R.first : "") + '</b> ' + (S.learnMode ? "learning " : "doing ") + esc(nameOf(S.id)) + ' (' + esc(DEFS[S.base].measureText({ kind: S.measure, target: S.T, tol: S.tol })) + ')' +
        (S.need ? ' <span style="opacity:.7">— ' + esc(S.need.why) + '</span>' : '') + ' · from ' + esc(S.from) + ' · ' + L.hist.length + ' tries, ' + L.okN + ' ok' + (S.phase === "think" ? ' · 🤖 asking the coach…' : '') +
        ' <button type="button" data-sk="kit-slow" data-i="' + i + '" style="background:none;border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:8px;font-size:11px;cursor:pointer">' + (S.pace < 1 ? "▶" : "🐢") + '</button>' +
        ' <button type="button" data-sk="kit-stop" data-i="' + i + '" style="background:none;border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:8px;font-size:11px;cursor:pointer">⏹</button>' +
        (S.used.length ? '<div style="font-size:11px;opacity:.7">📚 ' + S.used.map(function (u) { return esc(u.name) + ' → ' + esc(u.part); }).join(", ") + '</div>' : '') +
        (S.aiSay ? '<div style="font-size:11px;color:#c9a7ff">🤖 "' + esc(S.aiSay) + '"' + (S.aiRej.length ? ' <span style="opacity:.6">(left out: ' + esc(S.aiRej.slice(0, 2).join("; ")) + ')</span>' : '') + '</div>' : '') +
        S.log.slice(-4).reverse().map(function (e) { return '<div style="font-size:11px;color:' + (e.ok ? "#6dff8a" : "#ddd") + '">#' + e.n + ' ' + esc(e.note) + '</div>'; }).join("") + '</div>';
    }).join("");
  }
  function libLine(id, s, BTN) {
    var def = DEFS[s.base], rate = s.n ? Math.round(100 * s.ok / s.n) : 0, mt = s.measure ? def.measureText(s.measure) : "";
    return '<div style="border-top:1px solid rgba(255,255,255,.08);padding:5px 0"><b>' + iconOf(id) + ' ' + esc(s.name) + '</b>' + (s.learned ? ' <span style="color:#6dff8a">✓ ' + (s.pack ? "ready-made" : "learned") + '</span>' : s.n ? ' <span style="color:#ffd27a">practising</span>' : ' <span style="opacity:.5">not yet</span>') +
      (mt ? ' <span style="opacity:.6;font-size:11px">(' + esc(mt) + ')</span>' : '') + (s.kid === false ? ' <span style="opacity:.6;font-size:11px">· adults</span>' : '') +
      '<div style="font-size:11px;opacity:.8">' + s.n + ' tries · ' + rate + '% ok' + (s.falls ? ' · ' + s.falls + ' falls' : '') + (s.slips ? ' · ' + s.slips + ' slips' : '') + (s.learnedIn ? ' · learned in ' + s.learnedIn + ' tries by ' + esc(s.learnedBy) : '') +
      (s.by.length ? ' · done by ' + esc(s.by.slice(0, 6).join(", ")) : '') + (s.ai ? ' · 🤖 ' + s.ai + ' AI rounds' : '') + (s.wants ? ' · ' + s.wants + ' times needed' : '') + '</div>' +
      (s.from ? '<div style="font-size:11px;color:#9fd8ff">📦 ' + esc(s.from) + '</div>' : '') +
      (s.refs && s.refs.length ? '<div style="font-size:11px;opacity:.7">📚 from: ' + s.refs.map(function (u) { return esc(u.name) + ' (' + esc(u.part) + ')'; }).join(", ") + '</div>' : '') +
      '<div style="margin-top:3px"><button type="button" data-sk="reset" data-id="' + esc(id) + '" style="' + BTN + 'padding:1px 7px">↺ Reset</button> <button type="button" data-sk="del" data-id="' + esc(id) + '" style="' + BTN + 'padding:1px 7px">🗑 Delete</button>' +
      (s.best && s.best.p ? ' <button type="button" data-sk="kit-export1" data-id="' + esc(id) + '" style="' + BTN + 'padding:1px 7px">⬇ Export</button>' : '') + '</div></div>';
  }
  function actionsList() { try { return (LVS.ActionStudio && LVS.ActionStudio.list ? LVS.ActionStudio.list() : []).filter(function (a) { return a && a.clip && a.clip.frames && a.clip.frames.length >= 2 && !U.NEVER_RX.test(a.name || ""); }); } catch (e) { return []; } }
  function morePanel(BTN) {
    var L = logList().slice(-10).reverse(), S = mem().skills;
    var learned = Object.keys(S).filter(function (id) { return owns(S[id]) && S[id].best && S[id].best.p; });
    var h = '<div style="font-weight:700;margin:8px 0 2px">📜 What happened</div>' + (L.length ? L.map(function (e) { return '<div style="font-size:11px;opacity:.85;padding:1px 0">' + (e.kind === "learned" ? "🧠 " : e.kind === "pack" ? "📦 " : e.kind === "used" ? "✅ " : "🔁 ") + esc(e.text) + '</div>'; }).join("") : '<div style="opacity:.6;font-size:11px">Nothing yet: people learn when their day needs it — boxes by a shop, a ball game in the park, a bar to jump.</div>');
    h += '<div style="font-weight:700;margin:8px 0 2px">➕ Make a skill</div><div style="font-size:12px">' +
      '<input id="kit-name" placeholder="name, e.g. Kerb hop" style="width:44%;font:12px system-ui;border-radius:6px"> <select id="kit-meas" style="font:12px system-ui;border-radius:6px;max-width:52%">' + MEAS_OPTS.map(function (o, i) { return '<option value="' + i + '">' + o[2] + '</option>'; }).join("") + '</select>' +
      '<div style="margin-top:3px">target <input id="kit-target" type="number" step="0.05" min="0.05" max="25" value="1" style="width:56px;font:12px system-ui;border-radius:6px"> · start from <select id="kit-from" style="font:12px system-ui;border-radius:6px;max-width:46%"><option value="">their own tries</option>' +
      learned.map(function (id) { return '<option value="s:' + esc(id) + '">🧠 ' + esc(S[id].name) + '</option>'; }).join("") + actionsList().map(function (a) { return '<option value="a:' + esc(a.id) + '">🎬 ' + esc(a.name || "action") + '</option>'; }).join("") + '</select>' +
      ' at <input id="kit-frame" type="number" min="0" max="1" step="0.05" value="0.5" title="the moment of contact or let go, 0..1 of the action" style="width:44px;font:12px system-ui;border-radius:6px"> <button type="button" data-sk="kit-make" style="' + BTN + '">➕ Make</button></div>' +
      '<div style="opacity:.6;font-size:11px;margin-top:2px">From a 🎬 Keyframe/Action Studio action: the frame where the foot meets the ball, the hands grip or the feet leave the ground. Then ask someone to practise it: they refine it by trying.</div>' +
      '<div style="margin-top:4px"><input id="kit-words" placeholder="or in words: jump over a 20 cm bar" style="width:68%;font:12px system-ui;border-radius:6px"> <button type="button" data-sk="kit-words" style="' + BTN + '">✨ Make</button></div></div>';
    h += '<div style="margin-top:6px"><button type="button" data-sk="kit-export" style="' + BTN + '">⬇ Export skills (.skills.json)</button> <button type="button" data-sk="kit-import" style="' + BTN + '">⬆ Import</button></div>' +
      '<div style="opacity:.55;font-size:10px;margin-top:2px">A pack is data (never run), checked strictly: known joints within their limits, only allowed shape keys, child-safe marked. It can also come inside a model (glTF extras.lvsSkills) or as name.skills.json picked with it in 👥 Cast → Load.' +
      (kperf.n ? ' · ⏱ kit ' + r2(kperf.ms / kperf.n) + ' ms a frame (max ' + r1(kperf.max) + ')' : '') + '</div>';
    return h;
  }
  var impInp = null;
  function pickImport() {
    if (!impInp) { impInp = document.createElement("input"); impInp.type = "file"; impInp.accept = ".json,application/json"; impInp.style.display = "none"; document.body.appendChild(impInp);
      impInp.onchange = function () { var f = impInp.files && impInp.files[0]; impInp.value = ""; if (f) sidecar(f).then(function () { U.render(true); }); }; }
    impInp.click();
  }
  function makeFromPanel(panel) {
    var q = function (s) { return panel.querySelector(s) || {}; }, o = MEAS_OPTS[+q("#kit-meas").value || 0], T = +q("#kit-target").value, from = q("#kit-from").value || "", fr = clamp(num(q("#kit-frame").value, 0.5), 0, 1);
    var v = validCompose({ name: (q("#kit-name").value || "").trim() || DEFS[o[0]].name, base: o[0], measure: { kind: o[1], target: T } });
    if (!v.ok) { toast("➕ " + v.why, 3600); return; }
    var id = addSkill(v.skill), s = recOf(id), def = DEFS[o[0]];
    if (/^s:/.test(from)) { var src = recOf(from.slice(2)); if (src && src.best && src.best.p && src.base === o[0]) { s.seed = U.clean(def, src.best.p); s.refs = [{ id: from, name: src.name, part: "the whole motion" }]; } else if (src) { s.refs = [{ id: from, name: src.name, part: "a reference" }]; } }
    if (/^a:/.test(from)) {
      var a = actionsList().filter(function (x) { return "a:" + x.id === from; })[0];
      if (a) {
        var dur = num(a.clip.duration, 1.5), fs = a.clip.frames, chs = {}; fs.forEach(function (f) { for (var c in f) if (CH[c]) chs[c] = 1; });
        var cs = Object.keys(chs), mo = { dur: dur, channels: cs, times: fs.map(function (f, i) { return r2(i / (fs.length - 1) * dur); }), values: fs.map(function (f) { return cs.map(function (c) { return clamp(num(f[c], U.rest(c)), CH[c][0], CH[c][1]); }); }), events: [{ t: fr * dur, type: o[0] === "kick" ? "contact" : o[0] === "lift" ? "grip" : "lift" }] };
        s.seed = paramsFromMotion(o[0], mo); s.refs = [{ id: from, name: a.name || "your action", part: o[0] === "kick" ? "legs" : "crouch" }];
      }
    }
    U.saveMem(); logEvent({ kind: "made", who: "you", text: "you made " + s.name + " (" + def.measureText(s.measure) + ")" + (s.refs && s.refs.length ? " from " + s.refs[0].name : "") });
    toast("➕ " + s.name + " is in the city's skills: pick someone and ▶ Try it — they refine it by practice", 3600);
  }
  function onPanel(c, b, R, panel) {
    if (!/^kit-/.test(c)) return false;
    if (c === "kit-go") { var id = (panel.querySelector("#kit-what") || {}).value; if (R && id && !startKit(R, id, { user: true })) toast("🦵 " + R.first + " can't do that now (busy, indoors, a child with an adults' skill, or no open space)"); return true; }
    if (c === "kit-stop") { var S = ks[+b.dataset.i]; if (S) endKit(S); return true; }
    if (c === "kit-slow") { var S2 = ks[+b.dataset.i]; if (S2) S2.pace = S2.pace < 1 ? 1 : 0.25; return true; }
    if (c === "kit-export") { download(exportPack(null), "indi-city.skills.json"); return true; }
    if (c === "kit-export1") { var s = recOf(b.dataset.id); download(exportPack([b.dataset.id], s && s.name), String(b.dataset.id).replace(/[^\w-]/g, "") + ".skills.json"); return true; }
    if (c === "kit-import") { pickImport(); return true; }
    if (c === "kit-make") { makeFromPanel(panel); return true; }
    if (c === "kit-words") {
      var w = panel.querySelector("#kit-words"); if (!w || !w.value.trim()) return true;
      compose(w.value).then(function (v) { if (!v.ok) { toast("✨ " + v.why, 4200); return; } var nid = addSkill(v.skill); logEvent({ kind: "made", who: "you", text: "you asked for " + recOf(nid).name + " (" + DEFS[v.skill.base].measureText(v.skill.measure) + ")" }); toast("✨ New skill: " + recOf(nid).name + " — pick someone and ▶ Try it", 3200); U.render(true); });
      return true;
    }
    return false;
  }
  function init(state) { st = state; }
  return { DEFS: DEFS, OBJECTS: OBJECTS, LIB: LIB, RANGE: RANGE, NEEDS: NEEDS, VERSION: VERSION,
    init: init, update: function (dt) { if (!st) st = U.state(); update(dt); }, autoCount: autoCount, owns: owns, start: startKit, stop: stopR, sessions: function () { return ks; },
    askHelp: askHelp, helps: function () { return helps; }, cantOf: cantOf,
    residentPanel: residentPanel, sessionsPanel: sessionsPanel, libLine: libLine, morePanel: morePanel, onPanel: onPanel,
    needsOf: needsOf, dayOf: dayOf, knows: knows, seed: seedKit, learn: learnKit, learnAI: learnKitAI, compose: compose, composeWords: composeWords, validCompose: validCompose,
    validatePack: validatePack, importPack: function (pack, from) { var v = validatePack(pack, { refs: U.refIndex() }); return { added: v.ok ? importSkills(v, from || "from a pack") : [], rejected: v.rejected }; },
    importText: importText, exportPack: exportPack, fromModel: fromModel, sidecar: sidecar, log: logList, perf: function () { return { frames: kperf.n, avgMs: kperf.n ? kperf.ms / kperf.n : 0, maxMs: kperf.max }; },
    _: { Run: Run, attempt: attempt, Fit: Fit, fitKit: fitKit, calOf: calOf, buildKick: buildKick, buildJump: buildJump, buildLift: buildLift, liftPlan: liftPlan, reachIK: reachIK, poseLocked: poseLocked, lowOf: lowOf, soles: soles, massOf: massOf,
      backMoment: backMoment, football: football, boxOf: boxOf, captureOut: captureOut, supportOf: supportOf, toeSpots: toeSpots, built: built, measureOf: measureOf, adaptKit: adaptKit, takePart: takePart,
      paramsFromMotion: paramsFromMotion, checkSkill: checkSkill, gltfJson: gltfJson, packsIn: packsIn, importSkills: importSkills, logEvent: logEvent, kitRec: kitRec, addSkill: addSkill, useCoach: useCoach,
      coachPrompt: coachPrompt, props: props, stock: stock, cantYet: cantYet, helpers: helpers, endHelp: endHelp, CANT: { N: CANT_N, W: CANT_W }, kitAuto: kitAuto, kitFar: kitFar, endKit: endKit, personalKit: personalKit, shiftFor: shiftFor, reloadLog: function () { _log = null; } } };
})();
