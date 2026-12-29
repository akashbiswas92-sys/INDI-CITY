LVS.Animator = (function () {
  var _s = null;
  function sc() {
    if (!_s) {
      _s = { e: new THREE.Euler(0, 0, 0, "YXZ"), q: new THREE.Quaternion(), qr: new THREE.Quaternion() };
    }
    return _s;
  }

  function applyRestAndDelta(rig, idx, rx, ry, rz, restPose) {
    var b = rig.bones && rig.bones[idx];
    if (!b || !rig.restQuats || !rig.restQuats[idx]) return;
    var s = sc();
    b.quaternion.copy(rig.restQuats[idx]);
    var rp = restPose && restPose[idx];
    if (rp && rp.m === 2) {
      // anatomical: rx bends the bone towards the front, rz swings it out to
      // the side (or up, for a limb that already points sideways), ry twists
      // it about itself; measured from the bone's own direction
      var F = boneFrame(rig, idx);
      if (F) {
        s.e.set((rp.rx || 0) * Math.PI / 180, (rp.ry || 0) * Math.PI / 180, (rp.rz || 0) * F.zs * Math.PI / 180, "XZY");
        s.q.copy(F.q); s.q = s.q.invert ? s.q.invert() : s.q.inverse();
        s.qr.setFromEuler(s.e).premultiply(F.q).multiply(s.q);
        b.quaternion.multiply(s.qr);
      }
    } else if (rp) {
      s.e.set((rp.rx || 0) * Math.PI / 180, (rp.ry || 0) * Math.PI / 180, (rp.rz || 0) * Math.PI / 180, "YXZ");
      s.qr.setFromEuler(s.e);
      b.quaternion.multiply(s.qr);
    }
    if (rx || ry || rz) {
      s.e.set(rx || 0, ry || 0, rz || 0, "YXZ");
      s.q.setFromEuler(s.e);
      b.quaternion.multiply(s.q);
    }
  }

  /* Each bone's own axes for the rest-pose sliders, in its bind frame:
     X = bend axis (turning about it moves the bone towards the front),
     Y = the bone's length (twist), Z = side axis (moves it outwards, or up
     for a limb pointing sideways). Cached on the rig. */
  var MAIN_CHILD = { 0: 1, 1: 2, 13: 15, 14: 17 };
  function boneFrame(rig, idx) {
    var c = rig._rpFrames || (rig._rpFrames = {});
    if (c[idx] !== undefined) return c[idx];
    var bones = rig.bones, V = THREE.Vector3, Q = THREE.Quaternion;
    // bind orientation and place of every bone, in rig space
    // (parents first: a bone can come after its children in the list, as
    // the extra spine joints of a Mixamo rig do)
    if (!rig._bindW || rig._bindW.length !== bones.length) {
      var bw = [], bp = [];
      var visit = function (k) {
        if (bw[k]) return;
        var b = bones[k], pi = bones.indexOf(b.parent);
        if (pi >= 0) visit(pi);
        bw[k] = new Q().copy(pi >= 0 ? bw[pi] : new Q()).multiply(rig.restQuats[k]);
        bp[k] = pi >= 0 ? b.position.clone().applyQuaternion(bw[pi]).add(bp[pi]) : b.position.clone();
      };
      for (var bk = 0; bk < bones.length; bk++) visit(bk);
      rig._bindW = bw; rig._bindP = bp; rig._rpFrames = c = {};
    }
    var dirOf = function (k, depth) {
      // an extra bone points from its root to its tip
      var ex = rig.extraBones && k >= (rig.nFixed || 23) ? rig.extraBones[k - (rig.nFixed || 23)] : null;
      if (ex && ex.root && ex.tip) {
        var de = new V(ex.tip[0] - ex.root[0], ex.tip[1] - ex.root[1], ex.tip[2] - ex.root[2]);
        if (de.lengthSq() > 1e-8) return de.normalize();
      }
      var b = bones[k], ch = MAIN_CHILD[k] !== undefined ? bones[MAIN_CHILD[k]] : null;
      if (!ch) for (var i = 0; i < b.children.length; i++) if (bones.indexOf(b.children[i]) >= 0) { ch = b.children[i]; break; }
      if (ch) { var d = rig._bindP[bones.indexOf(ch)].clone().sub(rig._bindP[k]); if (d.lengthSq() > 1e-8) return d.normalize(); }
      var pk = bones.indexOf(b.parent);
      return pk >= 0 && depth < 4 ? dirOf(pk, depth + 1) : new V(0, 1, 0);
    };
    var d = dirOf(idx, 0), fwd = new V(0, 0, 1), up = new V(0, 1, 0);
    // bend: towards the front (or up, for a bone that already points forward)
    var tgt = Math.abs(d.dot(fwd)) > 0.9 ? up : fwd;
    var X = new V().crossVectors(d, tgt).normalize();   // +turn about X moves d towards tgt
    var Z = new V().crossVectors(X, d).normalize();     // right-handed frame (X, d, Z)
    // side: outwards from the body's middle (or up, for a limb pointing out)
    var px = rig._bindP[idx].x, out = new V(Math.abs(px) > 0.02 ? Math.sign(px) : 1, 0, 0);
    if (Math.abs(d.dot(out)) > 0.85) out = up;
    var zs = new V().crossVectors(Z, d).dot(out) >= 0 ? 1 : -1;
    var qf = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, d, Z));
    var inv = rig._bindW[idx].clone(); inv = inv.invert ? inv.invert() : inv.inverse();
    qf.premultiply(inv);                                // into the bone's own bind frame
    return (c[idx] = { q: qf, zs: zs });
  }

  /* 💪 The elbows (bones 5 and 8), the same on every body. The rig's bones
     keep the model's bind axes, so a turn about the forearm's own x is an
     elbow bend only where the forearm hangs straight down; on everyone else
     (A-pose, T-pose, the hero's relaxed bent arms) a good part of it turned
     the forearm about itself (measured at -1.6: the hero 52° of twist, Zara
     56°, Naina 75°; the demon's T-pose 83° and no bend at all). So the
     elbow keys act about each body's own elbow, measured once from where
     its shoulder, elbow and wrist are at bind:
       fArmX  the bend, about the hinge (square to the forearm, in the
              plane of the model's own bend, or of the body's front for a
              straight arm). -0.15 is the arm as it always hung (the bind
              turned 0.15 about x, as before: standing and walking look the
              same); up to 0.3 it straightens, down to -2.6 it bends on to
              150° whatever the bind (-1.6 ≈ a right angle, -2.5 ≈ fully bent)
       fArmY  turns the forearm about itself (palm up / down)
       fArmZ  swings it about the body's front, as before */
  var FLEX_MAX = 150 * Math.PI / 180;
  function elbowAxes(rig, idx) {
    boneFrame(rig, 0);                                     // the bind places and orientations (rig._bindP, _bindW)
    var P = rig._bindP, W = rig._bindW, c = rig._elb;
    if (!c || c.src !== P) c = rig._elb = { src: P };      // measured again when the bind changes (🪞 Look Studio)
    if (c[idx] !== undefined) return c[idx];
    c[idx] = null;
    var bones = rig.bones, b = bones[idx], hi = idx === 5 ? 13 : 14, V = THREE.Vector3;
    var pi = b ? bones.indexOf(b.parent) : -1;
    if (!P || pi < 0 || !bones[hi] || bones[hi].parent !== b || !bones[2] || !bones[4] || !bones[7]) return null;
    var u = P[idx].clone().sub(P[pi]), f = P[hi].clone().sub(P[idx]);
    var fwd = new V().crossVectors(P[4].clone().sub(P[7]), P[2].clone().sub(P[0]));   // side x up
    if (u.lengthSq() < 1e-8 || f.lengthSq() < 1e-8 || fwd.lengthSq() < 1e-8) return null;
    u.normalize(); f.normalize(); fwd.normalize();
    // the forearm as it always hung: its bind turned 0.15 about its own x (no turn about itself)
    var bInv = W[idx].clone().invert(), fl = f.clone().applyQuaternion(bInv);
    var fn = fl.clone().applyAxisAngle(new V(1, 0, 0), -0.15), qn = new THREE.Quaternion().setFromUnitVectors(fl, fn);
    f.copy(fn).applyQuaternion(W[idx]);
    var H = new V().crossVectors(fwd, u), hb = new V().crossVectors(f, u), s = hb.length();
    if (H.lengthSq() < 1e-6) H.crossVectors(new V(0, 1, 0), u);
    H.normalize();
    // a model that already bends its elbows shows the plane they bend in
    if (s > 0.17 && hb.dot(H) > 0) { var w = Math.min(1, (s - 0.17) / 0.17); H.multiplyScalar(1 - w).addScaledVector(hb.normalize(), w); }
    // square to the forearm: turning about it bends the elbow and never turns the forearm about itself
    H.addScaledVector(f, -H.dot(f)).normalize();
    var pInv = W[pi].clone().invert();                     // into the upper arm's own frame
    u.applyQuaternion(pInv); H.applyQuaternion(pInv);
    var S = new V().crossVectors(u, H).normalize();
    u.addScaledVector(H, -u.dot(H)).normalize();           // the upper arm in the hinge's plane
    return (c[idx] = { u: u, H: H, S: S, fl: fl, fn: fn, qn: qn, f: new V(), x: new V(), q: new THREE.Quaternion() });
  }
  function applyElbow(rig, idx, rx, ry, rz, restPose) {
    var E = rig.bones[idx] && rig.restQuats && rig.restQuats[idx] ? elbowAxes(rig, idx) : null;
    if (!E) { applyRestAndDelta(rig, idx, rx, ry, rz, restPose); return; }
    applyRestAndDelta(rig, idx, 0, 0, 0, restPose);
    var b = rig.bones[idx];
    // the forearm as it hangs (rest pose included), and its bend about the hinge
    var f = E.f.copy(E.fn).applyQuaternion(b.quaternion);
    b.quaternion.multiply(E.qn);
    f.addScaledVector(E.H, -f.dot(E.H));
    var beta = Math.min(Math.atan2(E.x.crossVectors(f, E.u).dot(E.H), f.dot(E.u)), FLEX_MAX - 0.05), v = (rx === undefined ? -0.15 : rx) + 0.15;
    var flex = v >= 0 ? Math.max(0, beta - v) : Math.min(FLEX_MAX + 0.15, beta - v / 2.45 * (FLEX_MAX - beta));
    if (ry) b.quaternion.multiply(E.q.setFromAxisAngle(E.fl, -ry));
    if (rz) b.quaternion.premultiply(E.q.setFromAxisAngle(E.S, rz));
    b.quaternion.premultiply(E.q.setFromAxisAngle(E.H, beta - flex));
  }

  function applyRestPose(rig, restPose) {
    if (!rig || rig.isProcedural || !rig.bones) return;
    if (rig.bones[0]) rig.bones[0].position.y = rig.hipsRestY || rig.bones[0].position.y;
    for (var i = 0; i < rig.bones.length; i++) applyRestAndDelta(rig, i, 0, 0, 0, restPose);
    if (rig.skeleton) rig.skeleton.update();
  }

  /* Leg clearance. Captured catwalks put each foot on (or past) the centre
     line; copied straight onto a body with real thighs and calves, the
     swinging shin passes through the standing one. Measure the knee,
     mid-shin and ankle gaps where the legs pass each other, and turn the
     thighs outwards just enough, mostly the swinging leg. */
  function legPoints(rig, out) {
    var s = sc(), b = rig.bones;
    b[0].updateMatrixWorld(true);
    if (!s.lp) s.lp = { v: [0, 1, 2, 3, 4, 5, 6, 7].map(function () { return new THREE.Vector3(); }) };
    var V = s.lp.v;
    var kL = V[0].setFromMatrixPosition(b[10].matrixWorld), kR = V[1].setFromMatrixPosition(b[12].matrixWorld);
    var aL = V[2].set(rig.ankOffL[0], rig.ankOffL[1], rig.ankOffL[2]).applyMatrix4(b[10].matrixWorld);
    var aR = V[3].set(rig.ankOffR[0], rig.ankOffR[1], rig.ankOffR[2]).applyMatrix4(b[12].matrixWorld);
    // pelvis frame: lateral = right hip socket -> left hip socket, forward = lateral x up
    var lat = V[4].setFromMatrixPosition(b[9].matrixWorld).sub(V[5].setFromMatrixPosition(b[11].matrixWorld));
    var sc0 = lat.length() || 1; lat.multiplyScalar(1 / sc0);
    var fwd = V[6].set(0, 1, 0).cross(lat).normalize(), up = V[7].copy(lat).cross(fwd).normalize();
    // the knee/ankle centres are ~a limb's thickness apart when the legs just touch
    if (!rig._legGap) {
      var R = rig.legRadii || { knee: [0.05, 0.05], shin: [0.05, 0.05], ankle: [0.035, 0.035] };
      var kg = Math.abs(rig.kneeRestGap || 0.2), ag = Math.abs(rig.ankleRestGap || 0.2);
      // touching surfaces plus a hair of air, but never wider than the model's own stance
      rig._legGap = {
        knee: Math.min(R.knee[0] + R.knee[1] + 0.008, kg * 0.97),
        shin: Math.min(R.shin[0] + R.shin[1] + 0.008, (kg * 0.67 + ag * 0.33) * 0.97),
        ankle: Math.min(R.ankle[0] + R.ankle[1] + 0.008, ag * 0.97)
      };
    }
    var wsc = V[5].setFromMatrixScale(b[0].matrixWorld).x || 1;
    var G = rig._legGap, worst = -1;
    function deficit(p, q, min) {
      min *= wsc;
      var sep = min + 0.02;
      var dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
      var gx = dx * lat.x + dy * lat.y + dz * lat.z;
      var gz = Math.abs(dx * fwd.x + dy * fwd.y + dz * fwd.z), gy = Math.abs(dx * up.x + dy * up.y + dz * up.z);
      var near = Math.max(0, Math.min(1, (sep + 0.06 - Math.max(gz, gy * 0.7)) / 0.06));
      return (min - gx) * near;
    }
    var mLx = kL.x + (aL.x - kL.x) / 3, mLy = kL.y + (aL.y - kL.y) / 3, mLz = kL.z + (aL.z - kL.z) / 3;
    var mRx = kR.x + (aR.x - kR.x) / 3, mRy = kR.y + (aR.y - kR.y) / 3, mRz = kR.z + (aR.z - kR.z) / 3;
    worst = Math.max(deficit(kL, kR, G.knee), deficit(aL, aR, G.ankle),
      deficit({ x: mLx, y: mLy, z: mLz }, { x: mRx, y: mRy, z: mRz }, G.shin));
    out.d = worst;
    return out;
  }
  function legClearance(rig, f, restPose) {
    var o = {};
    if (legPoints(rig, o).d <= 0.002) return;
    // which way spreads the legs (depends on the bind frame): probe once
    if (!rig._spread) {
      var d0 = o.d;
      applyRestAndDelta(rig, 9, f.thLX || 0, 0, (f.thLZ || 0) + 0.05, restPose);
      applyRestAndDelta(rig, 11, f.thRX || 0, 0, (f.thRZ || 0) - 0.05, restPose);
      rig._spread = legPoints(rig, {}).d < d0 ? 1 : -1;
    }
    var sL = f.shLX || 0, sR = f.shRX || 0;
    var wL = 0.5 + 0.35 * Math.tanh((sL - sR) * 3);   // the more bent knee is the swinging leg
    var c = 0;
    for (var it = 0; it < 3 && o.d > 0.002; it++) {
      var hip = 0.75;   // ~leg length: radians per metre of gap, roughly
      c = Math.min(0.4, c + o.d / hip);
      applyRestAndDelta(rig, 9, f.thLX || 0, 0, (f.thLZ || 0) + rig._spread * c * wL * 2, restPose);
      applyRestAndDelta(rig, 11, f.thRX || 0, 0, (f.thRZ || 0) - rig._spread * c * (1 - wL) * 2, restPose);
      legPoints(rig, o);
    }
  }

  function sampleClip(clip, t) {
    if (!clip || !clip.frames || !clip.frames.length) return null;
    var dur = Math.max(0.05, clip.duration || 1);
    var lt = clip.loop !== false ? ((t % dur) + dur) % dur : Math.min(dur, Math.max(0, t));
    var fPos = (lt / dur) * (clip.frames.length - 1);
    var i0 = Math.floor(fPos), i1 = Math.min(clip.frames.length - 1, i0 + 1);
    var a = fPos - i0;
    var f0 = clip.frames[i0], f1 = clip.frames[i1], out = {};
    for (var k in f0) out[k] = f0[k] + ((f1[k] || 0) - f0[k]) * a;
    return out;
  }

  var EXTRA0 = 29;   // rigs carry their own (rig.nFixed); older rigs used 23
  /* Hands, fingers and feet (bones 13-22). Bones are built unrotated, so
     their local axes are the rig's: curling about z folds the fingers
     towards the palm whether the arm hangs or is held out (L -, R +).
     Feet: undo most of the leg's pitch so soles stay near flat, and let the
     toes bend back at push-off. A clip frame may name any of these
     (handLX, fingL, thumbL, footLX, toesLX ...) to take over. */
  /* Like applyRestAndDelta, but the delta is a turn of ang about axis ax
     (given in the bone's unrotated frame, i.e. rig space at bind). */
  var _ax = null, _qa = null;
  function applyRestAxis(rig, idx, ax, ang, restPose, pre) {
    applyRestAndDelta(rig, idx, 0, 0, 0, restPose);
    if (pre) twist(rig, idx, pre, 0.5);   // palm turn first, so the curl follows the turned hand
    var b = rig.bones[idx]; if (!b || !ang || !ax) return;
    if (!_ax) { _ax = new THREE.Vector3(); _qa = new THREE.Quaternion(); }
    _qa.setFromAxisAngle(_ax.set(ax[0], ax[1], ax[2]), ang);
    b.quaternion.multiply(_qa);
  }
  /* Hands, fingers and feet (bones 13-22). The rig measures each hand's
     palm side when it is built (rig.detail), so fingers fold into the palm
     whichever way the model holds its hands. Feet undo most of the leg's
     pitch so soles stay near flat; toes bend back at push-off. A clip frame
     may set any of: handL, handR (wrist flex), fingL, fingR, thumbL, thumbR,
     footLX, footRX, toesLX, toesRX (radians). */
  // turn bone idx by a share of a palm twist {a: axis in rig space, ang}
  function twist(rig, idx, tw, share) {
    var b = rig.bones[idx]; if (!b || !tw) return;
    if (!_ax) { _ax = new THREE.Vector3(); _qa = new THREE.Quaternion(); }
    _qa.setFromAxisAngle(_ax.set(tw.a[0], tw.a[1], tw.a[2]), tw.ang * share);
    b.quaternion.multiply(_qa);
  }
  function poseHandsFeet(rig, f, t, mode, restPose) {
    var dL = rig.detail && rig.detail.L.hand, dR = rig.detail && rig.detail.R.hand;
    var fist = mode === "sprint" ? 1.2 : (mode === "emote" ? 0.1 : (mode === "walk" ? 0.4 : 0.3));
    var breathe = Math.sin(t * 1.3) * 0.03;
    var pick = function (k, d) { return f[k] !== undefined ? f[k] : d; };
    var fingL = pick("fingL", fist + breathe), fingR = pick("fingR", fist - breathe);
    // skeleton-placed knuckles sit further back in the palm: close them a bit more
    var kg = rig.nativeWeights ? 1.2 : 1, kg2 = rig.nativeWeights ? 1.5 : 1.25, kg3 = rig.nativeWeights ? 1.05 : 0.85;
    // mitten hands (scans with fused fingers): a rounder, gentler fold
    if (!rig.nativeWeights && dL && dL.soft) { kg = 1.05; kg2 = 1.05; kg3 = 0.6; }
    applyRestAxis(rig, 13, dL && dL.curl, pick("handL", 0.12), restPose, rig.palmTwist && rig.palmTwist.L);
    applyRestAxis(rig, 14, dR && dR.curl, pick("handR", 0.12), restPose, rig.palmTwist && rig.palmTwist.R);
    applyRestAxis(rig, 15, dL && dL.curl, fingL * kg, restPose);
    applyRestAxis(rig, 16, dL && dL.thumbCurl, pick("thumbL", fist * 0.5), restPose);
    applyRestAxis(rig, 17, dR && dR.curl, fingR * kg, restPose);
    applyRestAxis(rig, 18, dR && dR.thumbCurl, pick("thumbR", fist * 0.5), restPose);
    // thumbs that know where a fist puts them (models with their own
    // skeleton) turn across the fingers instead
    if (dL && dL.thumbOpp) { var oL = dL.thumbOpp; applyRestAxis(rig, 16, oL, oL[3] * Math.min(1.1, pick("thumbL", fist * 0.5) / 0.8), restPose); }
    if (dR && dR.thumbOpp) { var oR = dR.thumbOpp; applyRestAxis(rig, 18, oR, oR[3] * Math.min(1.1, pick("thumbR", fist * 0.5) / 0.8), restPose); }
    var pL = (f.thLX || 0) + (f.shLX || 0), pR = (f.thRX || 0) + (f.shRX || 0);
    applyRestAndDelta(rig, 19, pick("footLX", -pL * 0.75), 0, 0, restPose);
    applyRestAndDelta(rig, 20, pick("footRX", -pR * 0.75), 0, 0, restPose);
    applyRestAndDelta(rig, 21, pick("toesLX", -Math.max(0, f.thLX || 0) * 0.6), 0, 0, restPose);
    applyRestAndDelta(rig, 22, pick("toesRX", -Math.max(0, f.thRX || 0) * 0.6), 0, 0, restPose);
    // middle and end finger joints follow the knuckles, so a curl closes a fist
    if (rig.bones.length > 28 && (rig.nFixed || 0) >= 29) {
      var thL = pick("thumbL", fist * 0.5), thR = pick("thumbR", fist * 0.5);
      applyRestAxis(rig, 23, dL && dL.curl, fingL * kg2, restPose);
      applyRestAxis(rig, 24, dL && dL.curl, fingL * kg3, restPose);
      applyRestAxis(rig, 25, dL && dL.thumbCurl, thL * 0.9, restPose);
      applyRestAxis(rig, 26, dR && dR.curl, fingR * kg2, restPose);
      applyRestAxis(rig, 27, dR && dR.curl, fingR * kg3, restPose);
      applyRestAxis(rig, 28, dR && dR.thumbCurl, thR * 0.9, restPose);
    }
    // the spine chain of a model with its own skeleton: the game bends the
    // spine as one; the chest follows at rest (a native clip turns it itself)
    if (rig.natSpine) rig.natSpine.forEach(function (sp) { applyRestAndDelta(rig, sp.idx, 0, 0, 0, restPose); });
    if (rig.natOther) followLimbs(rig, restPose);   // 🦴 the model's other bones: at rest, or following the limb they are like
    // the other fingers' own joints (models with their own skeleton)
    if (rig.natFingers) rig.natFingers.forEach(function (fj) {
      var L = fj.S === "L", d = L ? dL : dR, amt = L ? fingL : fingR;
      applyRestAxis(rig, fj.idx, d && d.curl, amt * (fj.seg === 1 ? kg : fj.seg === 2 ? kg2 : kg3), restPose);
    });
  }

  /* 🦴 A model's other limbs (rig.natOther: a second pair of arms, extra legs …)
     in a clip made for a body with two arms and two legs (🎥 MoCap, 🎞 Key
     Studio, the game's own moves): each limb follows the game limb it is most
     like (same side, pointing the same way), joint for joint, its hand's
     bones curling with the fingers; or what was picked in 🎥 MoCap
     (restPose.follow[the limb's first bone] = "armL" … or "none"). A tail or
     wings (no side) stay at rest. */
  var LIMBS = { armL: [3, 4, 5, 13], armR: [6, 7, 8, 14], legL: [9, 10, 19, 21], legR: [11, 12, 20, 22] };
  var CURL = { armL: [15, 23, 24], armR: [17, 26, 27] };
  function limbs(rig) {
    if (rig._limbs) return rig._limbs;
    var no = rig.natOther || [], own = {}, kids = {}, size = {}, out = [];
    if (no.length) boneFrame(rig, 0);   // the bind places (rig._bindP)
    var bp = rig._bindP;
    no.forEach(function (o) { own[o.idx] = o; (kids[o.par] = kids[o.par] || []).push(o.idx); });
    var sz = function (i) { if (size[i] !== undefined) return size[i]; var n = 1; (kids[i] || []).forEach(function (c) { n += sz(c); }); return (size[i] = n); };
    no.forEach(function (o) {
      if (own[o.par]) return;
      var chain = [o.idx], all = [];
      while ((kids[chain[chain.length - 1]] || []).length) chain.push(kids[chain[chain.length - 1]].slice().sort(function (a, b) { return sz(b) - sz(a); })[0]);
      var walk = function (i) { all.push(i); (kids[i] || []).forEach(walk); }; walk(o.idx);
      // an arm hangs off the chest (spine, collarbones), a leg off the hips; it
      // takes the side it is on. A tail or wings in the middle stay still.
      var x0 = bp[o.idx].x, best = null, P = o.par, chest = P === 1 || P === 3 || P === 6 || (rig.natSpine || []).some(function (sp) { return sp.idx === P; });
      if (Math.abs(x0) > 0.03 && (chest || P === 0)) best = (chest ? "arm" : "leg") + (x0 > 0 ? "L" : "R");
      // the hand: the first joint with three or more fingers
      var hand = -1;
      for (var hi = 0; hi < chain.length && hand < 0; hi++) if ((kids[chain[hi]] || []).length >= 3) hand = hi;
      out.push({ top: o.idx, name: o.raw || o.name, chain: chain, all: all, auto: best, hand: hand });
    });
    return (rig._limbs = out);
  }
  var _fq = null;
  function followLimbs(rig, restPose) {
    rig.natOther.forEach(function (o) { applyRestAndDelta(rig, o.idx, 0, 0, 0, restPose); });
    var pick = (restPose && restPose.follow) || {};
    _fq = _fq || new THREE.Quaternion();
    limbs(rig).forEach(function (lb) {
      var k = pick[lb.name] !== undefined ? pick[lb.name] : lb.auto;
      if (!k || !LIMBS[k]) return;
      // joint for joint, from the hand back (an arm), or from the toes back (a leg)
      var L = LIMBS[k], C = lb.chain, lead = {}, end = lb.hand >= 0 ? lb.hand : C.length - 1, hand = CURL[k] ? end : -1;
      for (var j = 0; j < 4 && end - j >= 0; j++) lead[C[end - j]] = L[3 - j];
      if (hand >= 0) hand = C[hand];
      if (hand >= 0 && CURL[k]) lb.all.forEach(function (b) {
        if (lead[b] !== undefined) return;
        var d = 0, p = rig.bones[b];
        while (p && p !== rig.bones[hand] && d < 8) { d++; p = p.parent; }
        if (p && d >= 1 && d <= 3) lead[b] = CURL[k][d - 1];
      });
      Object.keys(lead).forEach(function (b) {
        var l = lead[b], lb2 = rig.bones[l], rq = rig.restQuats[l];
        if (!lb2 || !rq) return;
        _fq.copy(rq).invert().multiply(lb2.quaternion);   // how the leader turned from its bind
        rig.bones[b].quaternion.multiply(_fq);
      });
    });
  }

  /* Feet on the ground after the A-stance fix below. Bringing a wide stance's
     feet under the hips makes each leg reach lower (it was slanted, now it's
     upright), so without this the soles and toes sink into the pavement or
     the studio floor. Once per rig: stand it in the plain pose, find how far
     the lowest points of the soles went below the ground, and raise the hips
     by that much. */
  var _sv = null;
  // how far each leg is brought in (radians): clearly wide stances (> ~9°) to ~3.4°; 🥻 a woman in a saree
  // (js/05i-saree.js sets rig._sareeOn) stands with her feet under her hips too, so the saree falls straight
  // (decided for the body, not each leg: one leg just over the line and the other just under it brought one
  // foot in and left the other out — a lopsided stance; both legs then go to the same ~3.4°)
  function stanceIn(rig, s) {
    var m = Math.max(rig.legSpreadL || 0, rig.legSpreadR || 0), on = m > 0.16 || (rig._sareeOn && m > 0.07);
    return on && s > 0.06 ? s - 0.06 : 0;
  }
  function stanceLift(rig, restPose) {
    if (!(stanceIn(rig, rig.legSpreadL) || stanceIn(rig, rig.legSpreadR))) return 0;   // the stance isn't touched
    var body = LVS.Wardrobe && LVS.Wardrobe.bodyOf ? LVS.Wardrobe.bodyOf(rig) : null;
    if (!body || !body.applyBoneTransform || !rig.root || !rig.bones[0].parent) return 0;
    var pos = body.geometry.attributes.position, n = pos.count, lo = Infinity, hi = -Infinity, i, y;
    for (i = 0; i < n; i++) { y = pos.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
    var cut = lo + (hi - lo) * 0.03, sole = [];          // the lowest 3% of the body: soles, heels, toes
    for (i = 0; i < n; i++) if (pos.getY(i) < cut) sole.push(i);
    if (!sole.length) return 0;
    var step = Math.max(1, Math.floor(sole.length / 700));
    var keepQ = rig.bones.map(function (b) { return b.quaternion.clone(); }), keepP = rig.bones[0].position.clone();
    applyClipFrame(rig, {}, 0, "idle", restPose);         // the plain standing pose (its lift is 0 meanwhile)
    rig.root.updateMatrixWorld(true);
    if (!_sv) _sv = new THREE.Vector3();
    var groundY = rig.root.matrixWorld.elements[13], low = Infinity;
    for (i = 0; i < sole.length; i += step) {
      body.applyBoneTransform(sole[i], _sv.fromBufferAttribute(body.geometry.attributes.position, sole[i])).applyMatrix4(body.matrixWorld);
      if (_sv.y - groundY < low) low = _sv.y - groundY;
    }
    rig.bones.forEach(function (b, k) { b.quaternion.copy(keepQ[k]); });
    rig.bones[0].position.copy(keepP);
    if (!isFinite(low) || low >= 0) return 0;             // only ever lift feet out of the ground
    return Math.min(0.12, -low) / (rig.bones[0].parent.getWorldScale(_sv).y || 1);
  }

  function applyClipFrame(rig, f, t, mode, restPose) {
    waistReset(rig); if (rig.bones[0]) bodyReset(rig);
    if (rig._stanceLift === undefined || rig._stanceKey !== !!rig._sareeOn) { rig._stanceKey = !!rig._sareeOn; rig._stanceLift = 0; rig._stanceLift = stanceLift(rig, restPose); }
    // bring the upper arms down to ~77° below horizontal, whatever the
    // model's bind pose (T-pose, A-pose): swinging an arm that still sticks
    // out sideways lifts it towards horizontal at the front of each stride
    // (or less for a fuller figure, whose arms would sink into the waist)
    var hangL = rig.armHangL ? Math.min(1.35, rig.armHangL) : 1.35, hangR = rig.armHangR ? Math.min(1.35, rig.armHangR) : 1.35;
    var targetDropL = Math.min(0, -hangL - (rig.armRestAngleL || -0.6));
    var targetDropR = Math.min(0, -hangR - (rig.armRestAngleR || -0.6));
    var clavL = Math.max(-0.31, Math.min(0.17, targetDropL * 0.22));
    var clavR = Math.max(-0.17, Math.min(0.31, -targetDropR * 0.22));
    var dropL = targetDropL - clavL;
    var dropR = -targetDropR - clavR;

    // seated poses place the hips on the seat themselves
    var seated = (f.thLX || 0) < -1 && (f.thRX || 0) < -1;
    rig.bones[0].position.y = rig.hipsRestY + (f.hipsY || 0) + (seated ? 0 : rig._stanceLift);
    if (rig.hipsRestX !== undefined) rig.bones[0].position.x = rig.hipsRestX + (f.hipsX || 0);
    applyRestAndDelta(rig, 0, 0, f.hipsYaw || 0, f.hipsRoll || 0, restPose);
    applyRestAndDelta(rig, 1, f.spineX || f.spineTiltX || 0, f.spineY || 0, f.spineTiltZ || 0, restPose);
    applyRestAndDelta(rig, 2, f.headPitch || 0, f.headY || f.headYaw || 0, 0, restPose);
    applyRestAndDelta(rig, 3, 0, 0, clavL, restPose);
    var pitchL = rig.armRestPitchL || 0, pitchR = rig.armRestPitchR || 0;
    applyRestAndDelta(rig, 4, (f.uArmLX || 0) + pitchL, f.uArmLY || 0, dropL + (f.uArmLZ || 0), restPose);
    applyElbow(rig, 5, f.fArmLX !== undefined ? f.fArmLX : -0.15, f.fArmLY || 0, f.fArmLZ || 0, restPose);
    applyRestAndDelta(rig, 6, 0, 0, clavR, restPose);
    applyRestAndDelta(rig, 7, (f.uArmRX || 0) + pitchR, f.uArmRY || 0, dropR + (f.uArmRZ || 0), restPose);
    applyElbow(rig, 8, f.fArmRX !== undefined ? f.fArmRX : -0.15, f.fArmRY || 0, f.fArmRZ || 0, restPose);
    if (rig.palmTwist) { twist(rig, 5, rig.palmTwist.L, 0.5); twist(rig, 8, rig.palmTwist.R, 0.5); }
    // models built in a wide A-stance: bring the feet under the hips, like the
    // arm drop above. Only clearly wide stances (> ~9° per leg) are touched,
    // so ordinary models, the bundled hero included, keep their own stance
    // (🥻 except in a saree: stanceIn above)
    var stL = -stanceIn(rig, rig.legSpreadL);
    var stR = stanceIn(rig, rig.legSpreadR);
    f = Object.assign({}, f, { thLZ: (f.thLZ || 0) + stL, thRZ: (f.thRZ || 0) + stR });
    applyRestAndDelta(rig, 9, f.thLX || 0, 0, f.thLZ || 0, restPose);
    applyRestAndDelta(rig, 10, Math.max(0, f.shLX || 0), 0, 0, restPose);
    applyRestAndDelta(rig, 11, f.thRX || 0, 0, f.thRZ || 0, restPose);
    applyRestAndDelta(rig, 12, Math.max(0, f.shRX || 0), 0, 0, restPose);
    if (rig.ankOffL && !api.noLegGuard) legClearance(rig, f, restPose);
    // 🎞 Keyframe Studio: thighs and shins turned about themselves (+ turns the knee / toes outwards)
    if (f.thLY) limbTwist(rig, 9, -f.thLY); if (f.thRY) limbTwist(rig, 11, f.thRY);
    if (f.shLY) limbTwist(rig, 10, -f.shLY); if (f.shRY) limbTwist(rig, 12, f.shRY);

    if (rig.bones.length > 22) poseHandsFeet(rig, f, t, mode, restPose);
    if (f.thumbSpreadL) thumbSpread(rig, 16, 13, 15, f.thumbSpreadL);
    if (f.thumbSpreadR) thumbSpread(rig, 18, 14, 17, f.thumbSpreadR);
    hipsOnly(rig, f);
    bodyTurn(rig, f);

    var exList = rig.extraBones || [];
    var swayAmp = (mode === "sprint" ? 0.24 : (mode === "walk" ? 0.13 : 0.04));
    for (var e = 0; e < exList.length; e++) {
      var sw = (exList[e].sway !== undefined ? exList[e].sway : 0.35) * swayAmp;
      applyRestAndDelta(rig, (rig.nFixed || 23) + e, Math.sin(t * 7 + e) * sw, Math.cos(t * 5 + e) * sw * 0.6, 0, restPose);
    }
    applyStretch(rig, f);
    if (rig.skeleton) rig.skeleton.update();
  }

  /* 🎞 Keyframe Studio's extra turns (absent from a frame = as before):
       thLY/thRY, shLY/shRY  a thigh / shin turned about its own length
       thumbSpreadL/R        the thumb swung out, away from the fingers (- in)
       bodyYaw/Pitch/Roll    the whole body turned about the hips, in its own
                             frame: yaw (+ turns left), pitch (+ tips forward,
                             π: upside down), roll (+ leans to its right)
       bodyX/Y/Z             the whole body moved, metres: right, up, forward
       hipX/Y/Z              ONLY the hips moved, metres: right, up, forward
       hipYaw/Pitch/Roll     ONLY the hips turned (signs as the body's): the feet
                             stay on their spot (the knees give, the heels come up
                             when a leg is too short), the chest, arms and head
                             hold still, the waist in between takes it up
     (hipsX/Y/Yaw/Roll of older frames and clips move the root: everything) */
  var _lt = null;
  function scr() {
    return _lt || (_lt = { v: new THREE.Vector3(), w: new THREE.Vector3(), u: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(),
      r: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4(), m3: new THREE.Matrix3(), p: new THREE.Vector3(), s: new THREE.Vector3() });
  }
  // where a bone points in its own frame: to its first child bone (or its bind length axis)
  function ownDir(rig, idx, out) {
    var b = rig.bones[idx];
    for (var i = 0; i < b.children.length; i++) {
      var c = b.children[i];
      if (c.isBone && rig.bones.indexOf(c) >= 0 && c.position.lengthSq() > 1e-10) return out.copy(c.position).normalize();
    }
    var F = boneFrame(rig, idx);
    return out.set(0, 1, 0).applyQuaternion(F ? F.q : new THREE.Quaternion());
  }
  function limbTwist(rig, idx, ang) {
    var b = rig.bones[idx]; if (!b) return;
    var S = scr();
    b.quaternion.multiply(S.q.setFromAxisAngle(ownDir(rig, idx, S.v), ang));
  }
  function thumbSpread(rig, idx, hand, finger, ang) {
    var b = rig.bones[idx], h = rig.bones[hand]; if (!b || !h || b.parent !== h) return;
    var S = scr(), d = ownDir(rig, idx, S.v);
    // away from the fingers, in the hand's frame, then in the thumb's own
    var fb = rig.bones[finger], away = S.w.copy(b.position);
    if (fb && fb.parent === h) away.sub(fb.position);
    away.applyQuaternion(S.qi.copy(b.quaternion).invert());
    away.addScaledVector(d, -away.dot(d));
    if (away.lengthSq() < 1e-12) return;
    var A = S.u.crossVectors(d, away).normalize();   // turning about A moves the tip towards 'away'
    b.quaternion.multiply(S.q.setFromAxisAngle(A, ang));
  }
  // the last frame's moves off again: the hips' x / z and the waist joints hipsOnly moved
  function bodyReset(rig) {
    var b = rig.bones[0];
    if (rig._bz0 === undefined) { rig._bz0 = b.position.z; rig._bx0 = b.position.x; }
    if (rig._bodyMoved) { b.position.z = rig._bz0; if (rig.hipsRestX === undefined) b.position.x = rig._bx0; rig._bodyMoved = false; }
  }
  function waistReset(rig) {
    if (!rig._waist) return;
    rig._waist.forEach(function (w) { if (w.b.position.equals(w.set)) w.b.position.copy(w.was); });
    rig._waist = null;
  }
  function setWorldP(b, p) { b.position.copy(p).applyMatrix4(scr().m.copy(b.parent.matrixWorld).invert()); }
  function setWorldQ(b, q) { b.quaternion.copy(b.parent.getWorldQuaternion(scr().qi)).invert().multiply(q); }
  // a leg after the hips moved: thigh, shin and foot put back so the foot stays where it was
  function plantLeg(rig, L, fwd, ease) {
    var V = THREE.Vector3, th = rig.bones[L.th], sh = rig.bones[L.sh], ft = rig.bones[L.ft], to = L.to !== undefined ? rig.bones[L.to] : null;
    var H = new V().setFromMatrixPosition(th.matrixWorld), l1 = L.K.distanceTo(L.H), l2 = L.A.distanceTo(L.K), R = (l1 + l2) * 0.9995;
    var T = L.A.clone(), D = T.distanceTo(H), fq = L.qf.clone();
    if (D > R) {                                       // out of reach: up on the toes, the toes stay down
      if (to) {
        var u = L.T.clone().sub(H), dh = u.length(), r = L.A.distanceTo(L.T); u.divideScalar(dh || 1);
        if (dh < R + r && dh > Math.abs(R - r)) {
          var a = (R * R + dh * dh - r * r) / (2 * dh), w = L.A.clone().sub(H); w.addScaledVector(u, -w.dot(u));
          if (w.lengthSq() < 1e-10) w.copy(fwd).negate().addScaledVector(u, fwd.dot(u));
          T.copy(H).addScaledVector(u, a).addScaledVector(w.normalize(), Math.sqrt(Math.max(0, R * R - a * a)));
        } else T.copy(H).addScaledVector(u, R);
        fq.premultiply(new THREE.Quaternion().setFromUnitVectors(L.T.clone().sub(L.A).normalize(), L.T.clone().sub(T).normalize()));
      } else T.sub(H).setLength(R).add(H);
      D = T.distanceTo(H);
    }
    D = Math.max(D, Math.abs(l1 - l2) + 1e-4);
    // the knee bends the way it already does; a straight leg's (or one locked a little back) about its own
    // hinge, forwards: the shin bone's x, which + knee turns (applyClipFrame)
    var d = T.clone().sub(H).normalize(), k0 = L.K.clone().sub(L.H), d0 = L.A.clone().sub(L.H).normalize(); k0.addScaledVector(d0, -k0.dot(d0));
    var hinge = L.A.clone().sub(L.K).normalize().cross(new V(1, 0, 0).applyQuaternion(L.qs)).normalize(), bent = Math.max(0, Math.min(1, (k0.length() / l1 - 0.1) / 0.12));
    var back = k0.dot(hinge) < 0 && ease < 1 ? k0.clone().addScaledVector(d, -k0.dot(d)).normalize() : null;
    var pole = k0.multiplyScalar(k0.dot(hinge) > 0 ? bent : 0).addScaledVector(hinge, l1 * 0.05); pole.addScaledVector(d, -pole.dot(d)).normalize();
    var ca = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), kn = H.clone().addScaledVector(d, ca * l1).addScaledVector(pole, Math.sqrt(1 - ca * ca) * l1);
    if (back) kn.lerp(H.clone().addScaledVector(d, ca * l1).addScaledVector(back, Math.sqrt(1 - ca * ca) * l1), 1 - ease);   // a knee locked back comes forwards over the first bit of the move, without a snap
    var turn = function (from0, to0, from1, to1, q) { return new THREE.Quaternion().setFromUnitVectors(to0.clone().sub(from0).normalize(), to1.clone().sub(from1).normalize()).multiply(q); };
    setWorldQ(th, turn(L.H, L.K, H, kn, L.qt)); th.updateMatrixWorld(true);
    setWorldQ(sh, turn(L.K, L.A, kn, T, L.qs)); sh.updateMatrixWorld(true);
    setWorldQ(ft, fq); ft.updateMatrixWorld(true);
    if (to) { setWorldQ(to, L.qo); to.updateMatrixWorld(true); }
  }
  function hipsOnly(rig, f) {
    var y = f.hipYaw || 0, p = f.hipPitch || 0, r = f.hipRoll || 0, x = f.hipX || 0, h = f.hipY || 0, z = f.hipZ || 0, B = rig.bones, b = B[0];
    if (!b || (!y && !p && !r && !x && !h && !z)) return;
    var V = THREE.Vector3, Q = THREE.Quaternion;
    b.updateWorldMatrix(true, true);
    var P = function (o) { return new V().setFromMatrixPosition(o.matrixWorld); }, W = function (o) { return o.getWorldQuaternion(new Q()); };
    // before: the legs, and the waist from the hips up to where the arms hang
    var legs = B[19] && B[20] ? [[9, 10, 19, 21], [11, 12, 20, 22]].map(function (i) {
      var to = B[i[3]] && B[i[3]].parent === B[i[2]] ? i[3] : undefined;
      return { th: i[0], sh: i[1], ft: i[2], to: to, H: P(B[i[0]]), K: P(B[i[1]]), A: P(B[i[2]]), T: to !== undefined ? P(B[to]) : null, qt: W(B[i[0]]), qs: W(B[i[1]]), qf: W(B[i[2]]), qo: to !== undefined ? W(B[to]) : null };
    }) : [];
    var chain = [];
    for (var o = (B[3] && B[3].parent) || B[1]; o && o !== b && chain.length < 12; o = o.parent) chain.unshift(o);
    if (o !== b) chain = B[1] && B[1].parent === b ? [B[1]] : [];
    var was = chain.map(function (c) { return { p: P(c), q: W(c) }; });
    // the hips, in the body's own frame
    var rq = rig.root.getWorldQuaternion(new Q()), fwd = new V(0, 0, 1).applyQuaternion(rq);
    var hp = P(b).add(new V(-x, h, z).applyQuaternion(rq));
    var tq = new Q().setFromEuler(new THREE.Euler(p, y, r, "YXZ")).premultiply(rq).multiply(rq.clone().invert()).multiply(W(b));
    setWorldP(b, hp); setWorldQ(b, tq); b.updateMatrixWorld(true);
    rig._bodyMoved = true;                             // (its x / z go back at the next frame: bodyReset)
    // the waist: the lowest joint goes with the hips, the last one (the chest) holds
    var follow = chain.map(function (c) { return { p: P(c), q: W(c) }; });
    rig._waist = [];
    chain.forEach(function (c, i) {
      var k = chain.length > 1 ? i / (chain.length - 1) : 1, w = { b: c, was: c.position.clone() };
      setWorldP(c, follow[i].p.lerp(was[i].p, k)); setWorldQ(c, follow[i].q.slerp(was[i].q, k)); c.updateMatrixWorld(true);
      w.set = c.position.clone(); rig._waist.push(w);
    });
    var ease = Math.min(1, Math.max(Math.hypot(x, h, z) / 0.012, Math.max(Math.abs(y), Math.abs(p), Math.abs(r)) / 0.04));
    legs.forEach(function (L) { plantLeg(rig, L, fwd, ease); });
  }
  function bodyTurn(rig, f) {
    var y = f.bodyYaw || 0, p = f.bodyPitch || 0, r = f.bodyRoll || 0, x = f.bodyX || 0, h = f.bodyY || 0, z = f.bodyZ || 0;
    var b = rig.bones[0]; if (!b) return;
    if (!y && !p && !r && !x && !h && !z) return;
    var S = scr(), o = b.parent, M = S.m.identity();
    // the hips' parents up to the body's root: the body's own frame, as the hips see it
    for (var n = 0; o && o !== rig.root && n < 16; n++, o = o.parent) { o.updateMatrix(); M.premultiply(o.matrix); }
    if (o !== rig.root) M.identity();
    M.decompose(S.p, S.q, S.s);
    if (y || p || r) {
      S.r.setFromEuler(S.e.set(p, y, r, "YXZ"));
      S.qi.copy(S.q).invert();
      b.quaternion.premultiply(S.r.premultiply(S.qi).multiply(S.q));   // P⁻¹ R P, about the hips
    }
    if (x || h || z) {
      var rs = rig.root && rig.root.parent ? S.s.setFromMatrixScale(rig.root.matrixWorld).y || 1 : 1;   // metres, whatever the body's own size
      S.v.set(-x, h, z).divideScalar(rs).applyMatrix3(S.m3.setFromMatrix4(M).invert());
      b.position.add(S.v);
      rig._bodyMoved = true;
    }
  }

  /* 🫳 Stretch (js/10b-keystudio.js): sArmL/R and sLegL/R lengthen a whole
     limb like elastic (each bone along its own length; the hand or foot at
     the end keeps its size), sSpine the body, sHead the head's size. 0 is
     as built; the bones go back to normal when a clip has no stretch. */
  var STRETCH = { sArmL: [4, 5], sArmR: [7, 8], sLegL: [9, 10], sLegR: [11, 12], sSpine: [1], sHead: [2] };
  var END = { sArmL: 13, sArmR: 14 };
  function lengthAxis(b) {
    if (b.userData.lenAx) return b.userData.lenAx;
    var c = null; for (var i = 0; i < b.children.length; i++) if (b.children[i].isBone) { c = b.children[i]; break; }
    var ax = "y";
    if (c) { var q = c.position, x = Math.abs(q.x), y = Math.abs(q.y), z = Math.abs(q.z); ax = x > y && x > z ? "x" : z > y ? "z" : "y"; }
    return (b.userData.lenAx = ax);
  }
  function applyStretch(rig, f) {
    var any = false, k;
    for (k in STRETCH) if (f[k]) { any = true; break; }
    if (!any && !rig._stretched) return;
    rig._stretched = any;
    for (k in STRETCH) {
      var v = Math.max(0.3, 1 + (f[k] || 0)), list = STRETCH[k];
      for (var j = 0; j < list.length; j++) {
        var b = rig.bones[list[j]]; if (!b) continue;
        if (k === "sHead") { b.scale.setScalar(v); continue; }
        b.scale.set(1, 1, 1); b.scale[lengthAxis(b)] = v;
      }
      var e = END[k] !== undefined ? rig.bones[END[k]] : null;
      if (e) { e.scale.set(1, 1, 1); if (v !== 1) e.scale[lengthAxis(rig.bones[list[list.length - 1]])] = 1 / (v * v); }
    }
  }

  /* 🔑 Shape keys set in the rest pose (restPose.keys, 🦴 Rig Studio step 2):
     under everything else on the face (js/06t-women.js adds them to its base);
     set here when they change, for bodies whose face the game doesn't drive. */
  function restKeys(rig, restPose) {
    var u = rig.root && rig.root.userData;
    if (!u) return;
    var rk = (restPose && restPose.keys) || null;
    if (u._rkObj === rk) return;
    var prev = u._rkObj || {};
    u._rkObj = rk; u.restKeys = rk;
    (rig.skinnedMeshes || []).forEach(function (m) {
      var d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      if (!d || !inf) return;
      var fr = (m.geometry.userData && m.geometry.userData.keyRest) || {}, kb = m.userData.keyBare || {};      // 👗 (back to the file's rest: js/05-character.js keyRest; its own clothes off: js/05h-inventory.js fitKeys)
      Object.keys(prev).forEach(function (n) { if (d[n] !== undefined) inf[d[n]] = kb[n] !== undefined ? kb[n] : fr[n] || 0; });
      if (rk) Object.keys(rk).forEach(function (n) { if (d[n] !== undefined && kb[n] === undefined) inf[d[n]] = rk[n]; });
    });
  }

  /* One of the model's own clips by name (its extra actions, js/06i-actions.js). */
  function playNative(rig, name, t, restPose) {
    if (!rig || !rig.native || !LVS.NativeAnim.apply(rig, null, t, name)) return false;
    rig._mpF = null;
    restKeys(rig, restPose);
    var exN = rig.extraBones || [];
    for (var en = 0; en < exN.length; en++) applyRestAndDelta(rig, (rig.nFixed || 23) + en, 0, 0, 0, restPose);
    if (rig.skeleton) rig.skeleton.update();
    return true;
  }

  function update(rig, mode, t, restPose, mocapClips) {
    if (!rig) return;
    if (rig.isProcedural) {
      var p = rig.parts, spd = mode === "sprint" ? 11 : (mode === "walk" ? 6.5 : 2);
      var amp = mode === "sprint" ? 0.72 : (mode === "walk" ? 0.45 : 0.04);
      var s = Math.sin(t * spd);
      p.hips.position.y = 0.92 + Math.abs(s) * (mode === "idle" ? 0.01 : 0.05);
      p.thighL.rotation.x = s * amp; p.thighR.rotation.x = -s * amp;
      p.shinL.rotation.x = Math.max(0, -s * amp * 1.1); p.shinR.rotation.x = Math.max(0, s * amp * 1.1);
      p.uArmL.rotation.x = -s * amp * 0.8; p.uArmR.rotation.x = s * amp * 0.8;
      if (mode === "emote") { p.uArmL.rotation.z = 2.4 + Math.sin(t * 8) * 0.3; p.uArmR.rotation.z = -2.4 - Math.sin(t * 8) * 0.3; }
      else { p.uArmL.rotation.z = 0.1; p.uArmR.rotation.z = -0.1; }
      return;
    }

    waistReset(rig);                                     // (a clip of the model's own may come next)
    restKeys(rig, restPose); rig._rp = restPose;             // (kept for poses fitted to this body: js/06d-population.js)
    var clip = mocapClips && mocapClips[mode];
    // the model's own clips (js/08c-nativeanim.js) for walk, sprint, emote, idle
    // (they win over the default player clips; 'pose' clips from fights and
    // daily life are not touched)
    // ...but a clip you captured in 🎥 MoCap for this move wins over the model's own
    // a clip of the model's own by name ({native: "Sit_Idle", hipsY}: js/06v-ownmoves.js)
    if (rig.native && !(clip && clip.frames && clip.frames.length) && LVS.NativeAnim.apply(rig, mode, t, clip && clip.native)) {
      if (clip && clip.hipsY !== undefined) rig.bones[0].position.y = (rig.hipsRestY || rig.native.hips0.y) + clip.hipsY;
      var exN = rig.extraBones || [];
      for (var en = 0; en < exN.length; en++) applyRestAndDelta(rig, (rig.nFixed || 23) + en, 0, 0, 0, restPose);
      if (rig.skeleton) rig.skeleton.update();
      rig._mpF = null;
      return;
    }
    var f = sampleClip(clip, t * ((clip && clip.speed) || 1));
    rig._mpF = f;   // ➕ added objects read their own channels ("o:", "q:") from it (js/09b-modelparts.js)
    // shape keys in the frames (🎞 Keyframe Studio, "k:<key>"): the face shows them (js/06t-women.js)
    if (f && clip) {
      if (clip._fk === undefined) { clip._fk = false; for (var fk in clip.frames[0]) if (fk.charCodeAt(0) === 107 && fk.charAt(1) === ":") { clip._fk = true; break; } }
      if (clip._fk) { rig._fkeys = f; rig._fkeysT = performance.now(); }
    }
    if (!f) {
      f = { hipsY: 0, spineX: 0, spineY: 0, headY: 0, uArmLX: 0, uArmLZ: 0, fArmLX: -0.15, uArmRX: 0, uArmRZ: 0, fArmRX: -0.15, thLX: 0, shLX: 0, thRX: 0, shRX: 0 };
      if (mode === "walk" || mode === "sprint") {
        var freq = mode === "sprint" ? 10.5 : 6.4;
        var legA = mode === "sprint" ? 0.72 : 0.44;
        var armA = mode === "sprint" ? 0.65 : 0.36;
        var sw = Math.sin(t * freq), cw = Math.cos(t * freq);
        f.hipsY = Math.abs(sw) * (mode === "sprint" ? 0.055 : 0.028);
        f.spineX = mode === "sprint" ? 0.14 : 0.05;
        f.spineY = -sw * 0.10;
        f.thLX = sw * legA; f.shLX = Math.max(0, -cw * legA * 1.15);
        f.thRX = -sw * legA; f.shRX = Math.max(0, cw * legA * 1.15);
        f.uArmLX = -sw * armA; f.fArmLX = -0.18 - Math.max(0, -sw * 0.22);
        f.uArmRX = sw * armA; f.fArmRX = -0.18 - Math.max(0, sw * 0.22);
      } else if (mode === "jump") {
        f.hipsY = 0.08; f.spineX = 0.1; f.thLX = -0.45; f.shLX = 0.7; f.thRX = -0.25; f.shRX = 0.45;
        f.uArmLX = -0.5; f.uArmRX = -0.5;
      } else if (mode === "emote") {
        var se = Math.sin(t * 7);
        f.hipsY = Math.abs(se) * 0.06; f.spineY = se * 0.25;
        f.uArmLX = -1.6; f.uArmLZ = 0.4 + se * 0.3; f.uArmRX = -1.6; f.uArmRZ = -0.4 - se * 0.3;
      } else {
        f.spineX = Math.sin(t * 2.1) * 0.02;
      }
    }
    if ((rig.gait || rig.carry) && (mode === "walk" || mode === "idle" || mode === "sprint")) f = gaitFrame(rig, f, mode, t);
    applyClipFrame(rig, f, t, mode, restPose);
  }

  /* 🧓 Age and carrying (js/06q-ages.js) reshape a walk or idle frame:
     rig.gait = { stoop, knee, stride, arm, stick, head, legs } and
     rig.carry (a baby in the arms).
       stoop   forward bend of the back (rad); the head comes up to look ahead
       knee    knees kept a little bent (rad)
       stride  share of the normal step; arm: share of the arm swing
       stick   the right hand holds a walking stick, a little forward
       head    a bigger head (toddlers), legs: shorter legs (toddlers) */
  function gaitFrame(rig, f0, mode, t) {
    var f = Object.assign({}, f0), g = rig.gait || {}, hr = rig.hipsRestY || 0.95;
    var st = g.stride === undefined ? 1 : g.stride, k = g.knee || 0, s = g.stoop || 0;
    if (mode !== "idle") {
      f.thLX = (f.thLX || 0) * st; f.thRX = (f.thRX || 0) * st;
      f.shLX = (f.shLX || 0) * st; f.shRX = (f.shRX || 0) * st;
      f.hipsY = (f.hipsY || 0) * st;
      f.spineY = (f.spineY || 0) * st;
    }
    if (k) {
      f.thLX = (f.thLX || 0) - k; f.thRX = (f.thRX || 0) - k; f.shLX = (f.shLX || 0) + k * 1.7; f.shRX = (f.shRX || 0) + k * 1.7;
      f.hipsY = (f.hipsY || 0) - hr * k * k * 0.9;
    }
    if (s) { f.spineX = (f.spineX || 0) + s; f.headPitch = (f.headPitch || 0) - s * 0.55; }
    if (g.arm !== undefined) {
      f.uArmLX = (f.uArmLX || 0) * g.arm; f.uArmRX = (f.uArmRX || 0) * g.arm;
      f.uArmLX -= s * 0.35; f.uArmRX -= s * 0.35;               // arms hang forward of a bent back
    }
    if (g.stick) {
      var sw = mode === "idle" ? 0 : Math.sin(t * 6.4) * 0.12;
      f.uArmRX = -0.32 - s * 0.5 + sw; f.fArmRX = -0.62;
    }
    if (g.head) f.sHead = g.head;
    if (g.legs) { f.sLegL = g.legs; f.sLegR = g.legs; f.hipsY = (f.hipsY || 0) + hr * g.legs * 0.92; }
    if (rig.carry) {                                           // cradling a baby: forearms across the front
      var cp = api.carryPose;
      f.uArmLX = cp.uX - s * 0.4; f.uArmRX = cp.uX - s * 0.4; f.fArmLX = cp.fX; f.fArmRX = cp.fX;
      f.uArmLZ = cp.uZ; f.uArmRZ = -cp.uZ; f.uArmLY = cp.uY || 0; f.uArmRY = -(cp.uY || 0);
      f.fArmLY = cp.fY || 0; f.fArmRY = -(cp.fY || 0); f.fArmLZ = cp.fZ || 0; f.fArmRZ = -(cp.fZ || 0);
    }
    return f;
  }

  /* A pose clip's frame at time t with walking (or running) legs under it,
     so you can punch or do your own action while you move (js/12-main.js). */
  function withLegs(clip, t, el, sprint) {
    var f = sampleClip(clip, t * ((clip && clip.speed) || 1)); if (!f) return null;
    var freq = sprint ? 10.5 : 6.4, legA = sprint ? 0.62 : 0.4, sw = Math.sin(el * freq), cw = Math.cos(el * freq);
    f.thLX = sw * legA; f.shLX = Math.max(0, -cw * legA * 1.15); f.thRX = -sw * legA; f.shRX = Math.max(0, cw * legA * 1.15);
    f.thLZ = 0; f.thRZ = 0; f.hipsY = Math.abs(sw) * 0.025;
    return { pose: { frames: [f, f], duration: 1, loop: true } };
  }

  /* 👣 Feet on the ground, frame by frame (the player, js/12-main.js). The
     hips are placed by numbers made for the model at bind (and a clip made
     for another body, the game's own walk and run, shoes and heels all
     move the soles off that), so the feet could float or sink into the
     street. Once per rig (and per outfit): the lowest points of the body
     and of everything worn on it (shoes included; ➕ objects not), at bind.
     Each frame they are skinned where the pose puts them, and the hips go
     up or down by a smoothed offset (at most 12 cm, never a jump) so the
     lowest touches the ground under the character (its origin). mode:
     "idle" / "walk" (a foot always down), "sprint" (up to 4 cm of flight
     kept); anything else (jumping, swimming, sitting, lying, posing, a
     ride) eases the offset back to 0. */
  var G_MAX = 0.12, _gp = null;
  function solePoints(rig) {
    var ms = [];
    rig.root.traverse(function (o) {
      var a = o.geometry && o.geometry.attributes;
      if (o.isSkinnedMesh && o.visible && o.skeleton === rig.skeleton && !/^mp_/.test(o.name || "") && a && a.position && a.skinIndex && a.skinWeight) ms.push(o);
    });
    var key = ms.map(function (m) { return m.geometry.uuid; }).join("|");
    if (rig._sole && rig._sole.key === key) { rig._sole.age = 0; return rig._sole; }
    var lo = Infinity, hi = -Infinity, pts = [];
    ms.forEach(function (m) { var a = m.geometry.attributes.position; for (var i = 0; i < a.count; i++) { var y = a.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; } });
    var cut = lo + (hi - lo) * 0.04, cell = (hi - lo) * 0.012 || 0.02;   // the lowest 4%: soles, heels, toes (and shoes)
    ms.forEach(function (m) {
      var a = m.geometry.attributes.position, best = {};
      // the lowest point in each ~2 cm square under the feet: the whole outline of the sole, toe tips and heels too
      for (var i = 0; i < a.count; i++) {
        var y = a.getY(i); if (y >= cut) continue;
        var k = Math.floor(a.getX(i) / cell) + "," + Math.floor(a.getZ(i) / cell);
        if (best[k] === undefined || y < a.getY(best[k])) best[k] = i;
      }
      var l = Object.keys(best).map(function (q) { return best[q]; });
      for (var j = 0, st = Math.max(1, Math.ceil(l.length / 300)); j < l.length; j += st) pts.push(m, l[j]);
    });
    return (rig._sole = { key: key, pts: pts, age: 0 });
  }
  function ground(rig, dt, mode) {
    if (!rig || rig.isProcedural || !rig.bones || !rig.bones[0] || !rig.root || !rig.skeleton) return;
    var b0 = rig.bones[0], off = rig._gOff || 0, tgt = 0;
    if (rig._gSetY !== undefined && b0.position.y === rig._gSetY) b0.position.y -= rig._gApplied;   // not posed again since: take the last offset off
    if (!_gp) _gp = new THREE.Vector3();
    var sc = (b0.parent ? b0.parent.getWorldScale(_gp).y : 1) || 1;
    if (mode === "idle" || mode === "walk" || mode === "sprint") {
      var S = rig._sole && (rig._sole.age += dt) < 0.5 ? rig._sole : solePoints(rig), P = S.pts, low = Infinity;
      rig.root.updateMatrixWorld(true);
      for (var i = 0; i < P.length; i += 2) {
        if (P[i + 1] >= P[i].geometry.attributes.position.count || !P[i].geometry.attributes.skinIndex) { rig._sole = null; continue; }   // changed meanwhile: measured again next frame
        P[i].getVertexPosition(P[i + 1], _gp).applyMatrix4(P[i].matrixWorld);
        if (_gp.y < low) low = _gp.y;
      }
      if (isFinite(low)) {
        tgt = rig.root.matrixWorld.elements[13] + 0.003 - low;         // the ground under her is her origin
        if (mode === "sprint" && tgt < 0) tgt = Math.min(0, tgt + 0.04);  // a runner's flight
        tgt = Math.max(-G_MAX, Math.min(G_MAX, tgt));
      }
    }
    // out of the ground quickly (at most 1.5 m/s), down onto it gently (0.8 m/s)
    var step = Math.max(-0.8 * dt, Math.min(1.5 * dt, (tgt - off) * Math.min(1, dt * (tgt > off ? 25 : 12))));
    off = rig._gOff = Math.abs(tgt - off) < 1e-4 ? tgt : off + step;
    rig._gApplied = off / sc;
    b0.position.y += rig._gApplied;
    rig._gSetY = b0.position.y;
  }

  var api = { ground: ground, limbs: limbs, playNative: playNative, update: update, sample: sampleClip, withLegs: withLegs, applyRestPose: applyRestPose, applyClipFrame: applyClipFrame, legPoints: legPoints, noLegGuard: false,
    carryPose: { uX: -0.6, uZ: 0, fX: -0.3, fZ: -1.2 } };   // forearms meet in front (measured on the district bodies)
  return api;
})();
  
