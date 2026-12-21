/* MODULE 5i: 🥻 SAREE — the Nivi drape on any body (the hero, the cast, the
   city's women, loaded models, bodies split into parts), with cloth that
   moves with her legs.

   How it is worn (built in this order, inside → out):
   - Blouse (choli): her body surface cut to a blouse (js/05b-wardrobe.js
     topField): sleeveless / short / elbow sleeves, round / boat / V /
     sweetheart neck; for grown-ups also a deep back or a backless blouse with
     a tie. Cropped just under the bust (midriff showing) or long (covered).
   - The wrap: one closed skirt tucked at the waist, close round the hips,
     falling straight to just above the floor with a gentle flare. Its seam is
     at the back, under the pallu.
   - Front pleats: 5–7 knife pleats fanned from the navel tuck to the floor,
     real folds in the cloth, the top pleat's edge a crisp line with the zari
     border running down it.
   - The pallu: from the right hip diagonally across the body over the LEFT
     shoulder, then hanging down the back to the knee (or long, near the
     floor). Pleated on the shoulder (a narrow band, pleats down the back) or
     open (spread over her left side, wide and loose behind).
   - Zari: a woven border along the hem, the pleat edge and the pallu's edges,
     and a wide decorated panel at the pallu's end. Fabric: solid, buti dots
     or border only; chiffon (light, slightly sheer pallu), silk (sheen) or
     cotton (matte).

   Moving with her legs (never through them):
   - Far away (and always underneath): the wrap is skinned so each side
     follows its own leg (thigh, then shin), the middle front and back blend
     between them; and the vertex shader keeps every point of the cloth on
     its own side of each leg: in front of a leg it was in front of, behind a
     leg it was behind (thigh, shin and foot capsules measured from her own
     flesh, read from the bone texture), pushed out smoothly where a knee or
     a heel comes through. So no leg passes through the cloth, even without
     the simulation.
   - Near the camera (the player and up to 2–6 women within ~12 m, by the
     graphics level): soft cloth on top. A coarse grid of points (about 600
     per saree) hangs from the waist band and the shoulder: inertia, gravity,
     damping, springs towards a hanging shape, distance constraints so the
     cloth keeps its length, the same leg rule as the shader, her arms and
     her back. Fixed time steps (60 per second). The offsets go to the
     graphics card in a small texture; each drawn point takes the smooth
     blend of its four grid points. Switching between near and far fades.
   - The Fashion Studio's "Cloth simulation" switch turns it off for a piece;
     its fabric sliders (hardness, softness, weight, swing) tune it.

   🛡 CHILDREN: a child's saree is always the covered style: round neck,
   sleeves, a closed back and the midriff covered (never backless, deep back,
   low-cut or midriff-showing), whatever the piece asks for.

   For other modules: LVS.Saree.dress(rig, body, j, mp, pc, hideArr, W) (from
   js/05b-wardrobe.js), .tint(material, c1, c2) (the crowd's colours),
   .options(pc, child), .isSaree(piece); tests: .posed(mesh), .instances(),
   .force("near" | "far" | null), .step(dt). */
window.LVS = window.LVS || {};

LVS.Saree = (function () {
  /* ---------------------------------------------------------------- options */
  var FABRIC = { chiffon: 0, silk: 1, cotton: 2 };
  var PATTERN = { solid: 0, buti: 1, border: 2 };
  var LISTS = {
    fabric: ["chiffon", "silk", "cotton"], pattern: ["solid", "buti", "border"], pallu: ["pleated", "open"],
    palluLen: ["knee", "long"], sleeve: ["none", "short", "elbow"], neck: ["round", "boat", "v", "sweetheart"],
    back: ["closed", "deep", "backless"], midriff: ["show", "covered"]
  };
  var DEF = { fabric: "silk", pattern: "buti", pallu: "pleated", palluLen: "knee", sleeve: "short", neck: "round", back: "closed",
    midriff: "show", pleats: 7, lowcut: false, color: 0xa3123a, color2: 0xd4a541, color3: 0xc9973f };
  function hexOf(c) { return typeof c === "string" ? parseInt(c.replace("#", ""), 16) : c; }
  // a piece's options, made safe: 🛡 a child always gets the covered style
  function options(pc, child) {
    pc = pc || {};
    var o = {};
    Object.keys(DEF).forEach(function (k) { var v = pc[k]; o[k] = v !== undefined && v !== null && v !== "" ? v : DEF[k]; });
    if (pc.fabric === "satin") o.fabric = "silk";
    Object.keys(LISTS).forEach(function (k) { if (LISTS[k].indexOf(o[k]) < 0) o[k] = DEF[k]; });
    o.pleats = Math.max(5, Math.min(7, Math.round(+o.pleats || 7)));
    ["color", "color2", "color3"].forEach(function (k) { o[k] = hexOf(o[k]); });
    o.child = !!child;
    if (child) {
      o.back = "closed"; o.midriff = "covered"; o.lowcut = false;
      if (o.neck !== "boat") o.neck = "round";
      if (o.sleeve === "none") o.sleeve = "short";
    }
    return o;
  }
  function isSaree(pc) { return !!(pc && pc.kind === "saree"); }

  /* ---------------------------------------------------------------- helpers */
  function sm(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function coreB(g, b) { var bc = g.userData && g.userData.boneCore; return bc && bc[b] !== undefined ? bc[b] : (LVS.AutoRigger && LVS.AutoRigger.coreOf ? LVS.AutoRigger.coreOf(b) : b); }
  // a bone's place in the body's geometry space (where the clothes are made)
  function bonePos(body, k) {
    var sk = body.skeleton; if (!sk || !sk.boneInverses[k]) return null;
    var m = new THREE.Matrix4().copy(sk.boneInverses[k]).invert();
    m.premultiply(new THREE.Matrix4().copy(body.bindMatrix).invert());
    return new THREE.Vector3().setFromMatrixPosition(m);
  }
  function mainBone(g, i) {
    var si = g.attributes.skinIndex, sw = g.attributes.skinWeight, b = 0, bw = -1;
    for (var k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (w > bw) { bw = w; b = Math.round(si.getComponent(i, k)); } }
    return coreB(g, b);
  }
  function quant(a, q) { if (!a.length) return 0; a.sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; }

  /* ---------------------------------------------------------- her measures */
  // (once per body surface; js/05b-wardrobe.js mapBody's map carries it)
  function analyse(body, j, mp) {
    if (mp._saree) return mp._saree;
    var g = body.geometry, P = g.attributes.position, n = P.count, reg = mp.reg, i;
    var topY = -1e9;
    for (i = 0; i < n; i++) if (P.getY(i) > topY) topY = P.getY(i);
    var H = Math.max(0.5, topY - mp.minY), S = H / 1.70;
    // torso and leg points sorted by height (the wrap's rings read bands of them)
    var list = [];
    for (i = 0; i < n; i++) if (reg[i] === 0 || reg[i] === 2) list.push(i);
    list.sort(function (a, b) { return P.getY(a) - P.getY(b); });
    var ord = new Int32Array(list), ys = new Float32Array(list.length);
    for (i = 0; i < ord.length; i++) ys[i] = P.getY(ord[i]);
    var A = { S: S, H: H, topY: topY, ord: ord, ys: ys };
    A.waistY = j.hips[1] + 0.085 * S;
    A.hemY = mp.minY + 0.012 * S;
    A.kneeY = (j.knL[1] + j.knR[1]) / 2;
    A.ankY = (j.ankL[1] + j.ankR[1]) / 2;
    A.crotchY = Math.min(mp.crotchY, j.hips[1] - 0.03 * S);
    // the middle of her hips (the wrap's axis)
    var mnz = 1e9, mxz = -1e9, mnx = 1e9, mxx = -1e9;
    var lo = band(A, j.hips[1] - 0.03 * S), hi = band(A, j.hips[1] + 0.03 * S);
    for (i = lo; i < hi; i++) { var q = ord[i], x = P.getX(q), z = P.getZ(q); if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (z < mnz) mnz = z; if (z > mxz) mxz = z; }
    A.cx = j.hips[0]; A.cz = mnz < 1e8 ? (mnz + mxz) / 2 : j.hips[2];
    // her torso's middle (front to back) at each height: what is "in front" for the pallu
    var zb = Math.ceil((topY - mp.minY) / (0.01 * S)) + 1, zlo = new Float32Array(zb).fill(1e9), zhi = new Float32Array(zb).fill(-1e9);
    for (i = 0; i < n; i++) {
      if (reg[i] !== 0 || Math.abs(P.getX(i) - A.cx) > 0.06 * S) continue;
      var bi = Math.floor((P.getY(i) - mp.minY) / (0.01 * S)), zz = P.getZ(i);
      if (zz < zlo[bi]) zlo[bi] = zz; if (zz > zhi[bi]) zhi[bi] = zz;
    }
    var zmid = new Float32Array(zb), last = A.cz;
    for (i = 0; i < zb; i++) { if (zhi[i] > -1e8) last = (zlo[i] + zhi[i]) / 2; zmid[i] = last; }
    A.zMid = function (y) { return zmid[clamp(Math.floor((y - mp.minY) / (0.01 * S)), 0, zb - 1)]; };
    A.caps = legCaps(body, A, j, mp);
    A.arms = armCaps(body, A);
    Object.defineProperty(mp, "_saree", { value: A, enumerable: false, configurable: true, writable: true });
    return A;
  }
  function band(A, y) { var a = 0, b = A.ys.length; while (a < b) { var m = (a + b) >> 1; if (A.ys[m] < y) a = m + 1; else b = m; } return a; }

  /* the legs as tapered capsules (geometry space), from her own flesh: thigh, shin, foot each side.
     { bone, a, b, ra, rb, radial } — radial: only pushed straight out (the feet) */
  function legCaps(body, A, j, mp) {
    var g = body.geometry, P = g.attributes.position, n = P.count, S = A.S, out = [];
    var seg = function (bone, b0, b1, flesh) {
      var oa = bonePos(body, b0), ob = bonePos(body, b1); if (!oa || !ob) return null;
      var ab = ob.clone().sub(oa), l2 = ab.lengthSq() || 1e-6, pv = new THREE.Vector3(), pts = [], c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), k1 = 0, k2 = 0;
      for (var i = 0; i < n; i++) {
        if (flesh.indexOf(mainBone(g, i)) < 0) continue;
        pv.set(P.getX(i), P.getY(i), P.getZ(i));
        var t = pv.clone().sub(oa).dot(ab) / l2;
        if (t < -0.05 || t > 1.05) continue;
        pts.push([pv.x, pv.y, pv.z, t]);
        if (t > 0.12 && t < 0.4) { c1.add(pv); k1++; } else if (t > 0.6 && t < 0.9) { c2.add(pv); k2++; }
      }
      // the flesh's own middle line (a thigh is not centred on its bone)
      if (k1 > 5 && k2 > 5) {
        c1.divideScalar(k1); c2.divideScalar(k2);
        var dir = c2.clone().sub(c1), dl = dir.lengthSq() || 1e-6, ta = oa.clone().sub(c1).dot(dir) / dl, tb = ob.clone().sub(c1).dot(dir) / dl;
        oa = c1.clone().addScaledVector(dir, ta); ob = c1.clone().addScaledVector(dir, tb); ab = ob.clone().sub(oa); l2 = ab.lengthSq() || 1e-6;
      }
      var bins = [[], [], [], [], [], []];
      pts.forEach(function (p) {
        var t = clamp(((p[0] - oa.x) * ab.x + (p[1] - oa.y) * ab.y + (p[2] - oa.z) * ab.z) / l2, 0, 1);
        var d = Math.hypot(p[0] - oa.x - ab.x * t, p[1] - oa.y - ab.y * t, p[2] - oa.z - ab.z * t);
        bins[Math.min(5, Math.floor(t * 6))].push(d);
      });
      var r = bins.map(function (b) { return b.length > 4 ? quant(b, 0.98) : 0; });
      var ra = Math.max(r[0], r[1]), rb = Math.max(r[4], r[5]);
      if (!ra) ra = rb || 0.07 * S; if (!rb) rb = ra * 0.7;
      // the straight taper must hold every band
      for (var k = 0; k < 6; k++) { var tt = (k + 0.5) / 6, need = r[k] - (ra + (rb - ra) * tt); if (need > 0) { ra += need; rb += need; } }
      var m = 0.007 * S;
      return { bone: bone, a: oa, b: ob, ra: ra + m, rb: rb + m };
    };
    var thL = seg(9, 9, 10, [9]), thR = seg(11, 11, 12, [11]), shL = seg(10, 10, 19, [10]), shR = seg(12, 12, 20, [12]);
    var foot = function (bone, toeB, side) {
      var an = bonePos(body, bone); if (!an) return null;
      var tip = null;
      for (var i = 0; i < n; i++) {
        var c = mainBone(g, i); if (c !== bone && c !== toeB && !(mp.reg[i] === 5 && mp.side[i] === side)) continue;
        if (P.getY(i) > A.ankY + 0.02 * A.S) continue;
        if (!tip || P.getZ(i) > tip[2]) tip = [P.getX(i), P.getY(i), P.getZ(i)];
      }
      if (!tip) return null;
      return { bone: bone, a: new THREE.Vector3(an.x, Math.max(mp.minY + 0.04 * S, an.y - 0.015 * S), an.z), b: new THREE.Vector3(tip[0], mp.minY + 0.024 * S, tip[2] - 0.022 * S), ra: 0.05 * S, rb: 0.026 * S, radial: true };
    };
    out.push(thL, thR, shL, shR, foot(19, 21, 1), foot(20, 22, -1));
    return out;
  }
  // her left arm (the pallu hangs behind it): upper arm and forearm, for the simulation only
  function armCaps(body, A) {
    var s = bonePos(body, 4), e = bonePos(body, 5), w = bonePos(body, 13);
    var out = [];
    if (s && e) out.push({ bone: 4, a: s, b: e, ra: 0.05 * A.S, rb: 0.042 * A.S, radial: true });
    if (e && w) out.push({ bone: 5, a: e, b: w, ra: 0.04 * A.S, rb: 0.032 * A.S, radial: true });
    return out;
  }
  // the horizontal direction from each leg's middle line to a point (in rest), and the leg axes at a height
  function legDirs(A, x, y, z, out, o) {
    for (var s = 0; s < 2; s++) {
      var th = A.caps[s], sh = A.caps[2 + s], c = th && y >= th.b.y ? th : (sh || th);
      var ax = 0, az = 0;
      if (c) { var t = clamp((c.a.y - y) / ((c.a.y - c.b.y) || 1e-6), 0, 1); ax = c.a.x + (c.b.x - c.a.x) * t; az = c.a.z + (c.b.z - c.a.z) * t; }
      var dx = x - ax, dz = z - az, l = Math.hypot(dx, dz);
      if (l < 1e-5) { dx = 0; dz = 1; l = 1; }
      out[o + s * 2] = dx / l; out[o + s * 2 + 1] = dz / l;
    }
  }

  // how far a cloth point is (in rest) from each leg's middle line, along its own direction from that leg (the
  // shader's measure): a leg never brings the cloth closer than this (nor closer than the leg's own radius)
  function restClear(A, x, y, z, lg, out, o) {
    for (var c = 0; c < 4; c++) {
      var C = A.caps[c]; if (!C) { out[o + c] = 9; continue; }
      var abx = C.b.x - C.a.x, aby = C.b.y - C.a.y, abz = C.b.z - C.a.z, L2 = abx * abx + aby * aby + abz * abz || 1e-8;
      var rx = x - C.a.x, ry = y - C.a.y, rz = z - C.a.z, t = clamp((rx * abx + ry * aby + rz * abz) / L2, 0, 1);
      var qx = rx - abx * t, qy = ry - aby * t, qz = rz - abz * t;
      var dx = lg[(c % 2) * 2], dz = lg[(c % 2) * 2 + 1], dd = (dx * abx + dz * abz) / L2, ex = dx - abx * dd, ey = -aby * dd, ez = dz - abz * dd, el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
      out[o + c] = (qx * ex + qy * ey + qz * ez) / el;
    }
  }

  /* --------------------------------------------------------- body checks */
  function topOfHead(body) { var P = body.geometry.attributes.position, t = -1e9; for (var i = 0; i < P.count; i++) if (P.getY(i) > t) t = P.getY(i); return t; }
  function isChild(rig, body, j, mp) {
    try {
      if (rig && rig._kind && /^(boy|girl|rey|pala|kid|child|baby|toddler)/i.test(String(rig._kind))) return true;
      var st = LVS.State && LVS.State.state, pl = st && st.player, MP = LVS.ModelParts;
      if (pl && pl.rig === rig && MP) {
        if (pl.resident && MP.isChild && MP.isChild(pl.resident)) return true;
        var id = LVS.ModelInfo && LVS.ModelInfo.player ? (LVS.ModelInfo.player() || {}).id : null;
        if (id && MP.childModel && MP.childModel(id, pl.customSrc)) return true;
      }
    } catch (e) { /* the proportions decide */ }
    // a child's head is big for her height (adults ~1/8 of it)
    var top = topOfHead(body), H = top - mp.minY;
    return H > 0 && (top - j.neck[1]) / H > 0.165;
  }

  /* ------------------------------------------------------------ the wrap */
  // radius of her hull round the wrap's axis, per angle bin, in a band of heights
  function ringHull(body, A, y, half, NA, out) {
    var P = body.geometry.attributes.position, lo = band(A, y - half), hi = band(A, y + half);
    out.fill(0);
    for (var i = lo; i < hi; i++) {
      var q = A.ord[i], dx = P.getX(q) - A.cx, dz = P.getZ(q) - A.cz;
      if (Math.abs(dx) > 0.4 * A.S || Math.abs(dz) > 0.35 * A.S) continue;
      var r = Math.sqrt(dx * dx + dz * dz), b = Math.floor(((Math.atan2(dz, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * NA) % NA;
      for (var o = -1; o <= 1; o++) { var k = (b + o + NA) % NA; if (r > out[k]) out[k] = r; }
    }
    return hi > lo;
  }
  function sampleRing(R, NA, th) {
    var f = ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * NA, i0 = Math.floor(f) % NA, i1 = (i0 + 1) % NA, t = f - Math.floor(f);
    return R[i0] * (1 - t) + R[i1] * t;
  }
  var SIM_COLS = 40, SIM_ROWS = 12, ROW_SUB = 3, RIB_COLS = 4, RIB_ROWS = 12, RIB_SUB = 4;
  var TH0 = -Math.PI / 2;            // the wrap's seam: at the back, under the pallu
  function buildWrap(body, j, mp, A, o) {
    var S = A.S, NA = 180, i, k;
    var yTop = A.waistY, yBot = A.hemY, NRr = SIM_ROWS * ROW_SUB;
    var thC = Math.PI / 2 - 0.06;               // the pleats: centre front, a little to her left
    // rings: her hull, never narrowing much going down, smoothed round and down
    var rings = [], prev = null, tmp = new Float32Array(NA), dy = (yTop - yBot) / NRr;
    for (k = 0; k <= NRr; k++) {
      var y = yTop - dy * k, R = new Float32Array(NA);
      ringHull(body, A, y, dy * 0.5 + 0.012 * S, NA, R);
      for (i = 0; i < NA; i++) if (!R[i]) R[i] = prev ? prev[i] : 0;
      // gaps (between the legs): bridged from the neighbours round the ring
      for (var pass = 0; pass < 2; pass++) for (i = 0; i < NA; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % NA], R[(i + NA - 1) % NA]);
      for (i = 0; i < NA; i++) { tmp[i] = 0; for (var q = -4; q <= 4; q++) tmp[i] += R[(i + q + NA) % NA]; tmp[i] /= 9; }
      for (i = 0; i < NA; i++) R[i] = Math.max(R[i], tmp[i]);
      if (prev) for (i = 0; i < NA; i++) R[i] = Math.max(R[i], prev[i] - 0.0012 * S);   // falls straight (a slight taper at most)
      if (!R[0]) for (i = 0; i < NA; i++) R[i] = 0.14 * S;
      rings.push(R); prev = R;
    }
    for (var sp = 0; sp < 2; sp++) for (k = 1; k < NRr; k++) for (i = 0; i < NA; i++) rings[k][i] = Math.max(rings[k][i], (rings[k - 1][i] + 2 * rings[k][i] + rings[k + 1][i]) / 4);
    // the columns: 2 per simulated cell, 6 where the pleats are (their folds need the points)
    var th = [], sx = [], dTh = Math.PI * 2 / SIM_COLS, rFront = sampleRing(rings[NRr], NA, thC) || 0.2 * S;
    var dMax = (0.135 * S) / rFront + 0.06;
    for (var c = 0; c < SIM_COLS; c++) {
      var a0 = TH0 + c * dTh, mid = a0 + dTh / 2, dd = Math.abs(((mid - thC) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      var sub = dd < dMax + dTh ? 6 : 2;
      for (var s = 0; s < sub; s++) { th.push(a0 + dTh * s / sub); sx.push(c + s / sub); }
    }
    th.push(TH0 + Math.PI * 2); sx.push(SIM_COLS);
    var NC = th.length;
    var pos = [], skI = [], skW = [], aCut = [], aSar = [], aLeg = [], aLegR = [], aSim = [], idx = [], lg = [0, 0, 0, 0], lr = [0, 0, 0, 0];
    var F = o.fabric === "chiffon" ? 0.2 : o.fabric === "cotton" ? 0.12 : 0.16, N = o.pleats;
    var kneeY = A.kneeY, waistY = A.waistY, edgeArc = [];
    for (k = 0; k <= NRr; k++) {
      var yk = yTop - dy * k, tY = k / NRr;
      var ease = S * (0.007 + 0.010 * sm(waistY, j.hips[1] - 0.02 * S, yk) + 0.012 * sm(A.crotchY, kneeY, yk) + 0.006 * tY);
      var flare = 1 + F * Math.pow(sm(A.crotchY, yBot, yk), 1.4);
      var rF = sampleRing(rings[k], NA, thC) * flare + ease;
      var half = (S * (0.045 + 0.085 * Math.pow(tY, 0.8))) / Math.max(0.05 * S, rF);     // the pleats' half width (angle)
      var amp = S * (0.0035 + 0.011 * Math.pow(tY, 0.9));                                 // their fold depth
      for (var cI = 0; cI < NC; cI++) {
        var a = th[cI], r = sampleRing(rings[k], NA, a) * flare + ease;
        var rel = ((a - thC) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;   // -π..π from the pleats' middle
        var phi = (rel + half) / (2 * half);                                               // 0 her left edge .. 1 her right edge
        var bord = 9, layer = 0;
        if (phi >= 0 && phi <= 1) {
          var p = (phi * N) % 1, z = p < 0.78 ? p / 0.78 : (1 - p) / 0.22;                // knife pleats
          var stack = S * (0.004 + 0.007 * phi);
          var fin = sm(0, 0.07, phi);
          r += fin * (stack + amp * (z - 0.4));
          layer = fin * stack;
          bord = (1 - phi) * 2 * half * r;                                                  // from the top pleat's edge
        } else if (phi > 1 && phi < 1 + 0.6 / N) {
          r += S * 0.002 * (1 - (phi - 1) * N / 0.6);   // tucked under the edge
        }
        var x = A.cx + Math.cos(a) * r, zz = A.cz + Math.sin(a) * r;
        pos.push(x, yk, zz);
        // skinned (far away): her hips at the waist, each side its own leg below the hips, the middle blended
        // (between her legs, blended across from one leg's middle to the other's: however close her legs come, the cloth keeps its order)
        var xl = legX(A, 0, yk), xr = legX(A, 1, yk), wid0 = Math.max(0.1 * S, xl - xr), mid0 = (xl + xr) / 2;
        var wLeg = sm(A.crotchY + 0.03 * S, A.crotchY - 0.1 * S, yk), sL = clamp((x - mid0) / wid0 + 0.5, 0, 1);
        var wSh = sm(kneeY + 0.03 * S, kneeY - 0.2 * S, yk);
        var W = [[0, 1 - wLeg], [9, wLeg * (1 - wSh) * sL], [11, wLeg * (1 - wSh) * (1 - sL)], [10, wLeg * wSh * sL], [12, wLeg * wSh * (1 - sL)]];
        W = W.filter(function (e) { return e[1] > 1e-4; }).sort(function (u, v) { return v[1] - u[1]; }).slice(0, 4);
        var tot = W.reduce(function (s0, e) { return s0 + e[1]; }, 0) || 1;
        for (var q2 = 0; q2 < 4; q2++) { skI.push(W[q2] ? W[q2][0] : 0); skW.push(W[q2] ? W[q2][1] / tot : 0); }
        aCut.push(1);
        aSar.push(99, Math.min(bord, (yk - yBot) * 1.0 + 0.0005), 0);
        legDirs(A, x, yk, zz, lg, 0); aLeg.push(lg[0], lg[1], lg[2], lg[3]);
        restClear(A, x, yk, zz, lg, lr, 0); aLegR.push(lr[0], lr[1], lr[2], lr[3]);
        aSim.push(sx[cI], k / ROW_SUB, layer);
      }
      edgeArc.push(half);
    }
    for (k = 0; k < NRr; k++) for (var c2 = 0; c2 < NC - 1; c2++) {
      var v0 = k * NC + c2, v1 = v0 + 1, v2 = v0 + NC, v3 = v2 + 1;
      idx.push(v0, v1, v2, v1, v3, v2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skW, 4));
    g.setAttribute("aCut", new THREE.Float32BufferAttribute(aCut, 1));
    g.setAttribute("aSar", new THREE.Float32BufferAttribute(aSar, 3));
    g.setAttribute("aLeg", new THREE.Float32BufferAttribute(aLeg, 4));
    g.setAttribute("aLegR", new THREE.Float32BufferAttribute(aLegR, 4));
    g.setAttribute("aSim", new THREE.Float32BufferAttribute(aSim, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    seamNormals(g, NC, NRr + 1);
    layout(g, { role: "wrap", cols: SIM_COLS, rows: SIM_ROWS, ring: true, row0: 0, NC: NC, cx: A.cx, cz: A.cz });
    return { geo: g, rings: rings, NA: NA, yTop: yTop, dy: dy, NRr: NRr };
  }
  // the seam column shares its normal with the first (a closed tube)
  function seamNormals(g, NC, NR) {
    var N = g.attributes.normal;
    for (var k = 0; k < NR; k++) {
      var a = k * NC, b = k * NC + NC - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1;
      N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
    }
  }
  function layout(g, L) {
    g.userData = g.userData || {};
    Object.defineProperty(g.userData, "lvsSaree", { value: L, enumerable: false, configurable: true, writable: true });
  }
  // the wrap's back (furthest back z) at x, for a height: from its rings
  function wrapBackZ(W, A, x, y) {
    var k = clamp(Math.round((W.yTop - y) / W.dy), 0, W.NRr), R = W.rings[k], best = null;
    for (var i = 0; i < 90; i++) {
      var a = Math.PI + i / 90 * Math.PI, r = sampleRing(R, W.NA, a), px = A.cx + Math.cos(a) * r, pz = A.cz + Math.sin(a) * r;
      if (Math.abs(px - x) < 0.012 * A.S && (best === null || pz < best)) best = pz;
    }
    return best;
  }

  /* -------------------------------------------------------- the pallu: back */
  // the middle of her leg (0: left, 1: right) across, at a height (as she was made)
  function legX(A, side, y) {
    var th = A.caps[side], sh = A.caps[2 + side];
    if (!th || !sh) return (side ? -1 : 1) * 0.05 * A.S + A.cx;
    var seg = y > sh.a.y ? th : sh, t = clamp((y - seg.a.y) / ((seg.b.y - seg.a.y) || -1e-6), 0, 1);
    return seg.a.x + (seg.b.x - seg.a.x) * t;
  }
  function buildRibbon(body, j, mp, A, o, W) {
    var g0 = body.geometry, P = g0.attributes.position, n = P.count, S = A.S, i;
    var shX = Math.abs(j.shL[0]), shY = j.shL[1], shZ = j.shL[2];
    // her back as a depth map (1 cm cells): the furthest-back skin per (x, y), torso and legs only
    var cell = 0.01 * S, X0 = -0.32 * S, NX = Math.ceil(0.64 * S / cell), Y0 = mp.minY, NY = Math.ceil((A.topY - mp.minY) / cell) + 1;
    var back = new Float32Array(NX * NY).fill(1e9), top = new Float32Array(NX).fill(-1e9);
    for (i = 0; i < n; i++) {
      var rg = mp.reg[i]; if (rg !== 0 && rg !== 2) continue;
      var x = P.getX(i), y = P.getY(i), z = P.getZ(i), cx = Math.floor((x - X0) / cell), cy = Math.floor((y - Y0) / cell);
      if (cx < 0 || cx >= NX || cy < 0 || cy >= NY) continue;
      if (z < back[cy * NX + cx]) back[cy * NX + cx] = z;
      if (y > shY - 0.1 * S && Math.abs(z - shZ) < 0.06 * S && y > top[cx]) top[cx] = y;
    }
    var backAt = function (x, y) {
      var cx = clamp(Math.floor((x - X0) / cell), 0, NX - 1), cy = clamp(Math.floor((y - Y0) / cell), 0, NY - 1), best = 1e9;
      for (var r = 0; r < 6 && best > 1e8; r++) for (var oy = -r; oy <= r; oy++) for (var ox = -r; ox <= r; ox++) {
        var qx = cx + ox, qy = cy + oy; if (qx < 0 || qx >= NX || qy < 0 || qy >= NY) continue;
        var v = back[qy * NX + qx]; if (v < best) best = v;
      }
      if (best > 1e8) best = A.cz - 0.12 * S;
      if (y < A.waistY) { var wz = wrapBackZ(W, A, x, y); if (wz !== null && wz < best) best = wz; }
      return best;
    };
    var topAt = function (x) { var cx = clamp(Math.floor((x - X0) / cell), 0, NX - 1); for (var r = 0; r < 5; r++) { if (top[cx + r] > -1e8) return top[cx + r]; if (cx - r >= 0 && top[cx - r] > -1e8) return top[cx - r]; } return shY + 0.03 * S; };
    var open = o.pallu === "open";
    var yEnd = o.palluLen === "long" ? A.hemY + 0.14 * S : A.kneeY + 0.02 * S;
    var xIn0 = (open ? 0.18 : 0.34) * shX, xOut0 = (open ? 0.86 : 0.8) * shX;
    var xIn1 = open ? -0.06 * S : 0.1 * shX, xOut1 = Math.min(mp.hipHalf * (open ? 1.04 : 0.95), xOut0 + 0.06 * S) + (open ? 0.02 * S : 0);
    var NU = RIB_COLS * RIB_SUB, NV = RIB_ROWS * RIB_SUB;
    // each column's path: over the shoulder, then down her back, bridging hollows, hanging straight below her seat
    var cols = [];
    for (var u = 0; u <= NU; u++) {
      var uu = u / NU, pts = [], L = 0;
      // dense samples down the column (x drifts from the top to the bottom spread)
      var M = 160, yT = null;
      for (var m = 0; m <= M; m++) {
        var f = m / M, x2;
        x2 = (xIn0 + (xIn1 - xIn0) * sm(0, 1, f)) * (1 - uu) + (xOut0 + (xOut1 - xOut0) * sm(0, 1, f)) * uu;
        if (yT === null) yT = topAt(x2) + 0.012 * S;
        var yTop2 = topAt(x2) + 0.012 * S, y2, z2;
        var arc = 0.07 * S;                              // over the shoulder: a quarter round from the top to her back
        var yBackStart = yTop2 - arc;
        var yy = yTop2 - (yTop2 - yEnd) * f;
        if (yy > yBackStart) {
          var w = (yTop2 - yy) / arc, zb = backAt(x2, yBackStart) - 0.01 * S;
          y2 = yy; z2 = shZ + 0.012 * S + (zb - shZ - 0.012 * S) * Math.sin(w * Math.PI / 2);
          y2 = yBackStart + arc * Math.cos(w * Math.PI / 2);
        } else {
          y2 = yy;
          var gap = S * (0.013 + 0.01 * sm(shY, A.waistY, yy) + 0.012 * sm(A.waistY, A.crotchY, yy));
          z2 = backAt(x2, yy) - gap;
        }
        pts.push([x2, y2, z2]);
      }
      // bridge her hollows: going down, the cloth may come back towards her only slowly
      for (m = 1; m <= M; m++) {
        var pr = pts[m - 1], cu = pts[m];
        if (cu[1] < yT - 0.1 * S) { var dyy = Math.max(0, pr[1] - cu[1]); cu[2] = Math.min(cu[2], pr[2] + 0.3 * dyy); }
      }
      for (m = 1; m <= M; m++) L += Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1], pts[m][2] - pts[m - 1][2]);
      cols.push({ pts: pts, L: L });
    }
    // resample each column by length into the rows
    var pos = [], v, at = function (c, s) {
      var pts = c.pts, acc = 0;
      for (var m = 1; m < pts.length; m++) {
        var d = Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1], pts[m][2] - pts[m - 1][2]);
        if (acc + d >= s || m === pts.length - 1) { var t = d > 0 ? clamp((s - acc) / d, 0, 1) : 0; return [pts[m - 1][0] + (pts[m][0] - pts[m - 1][0]) * t, pts[m - 1][1] + (pts[m][1] - pts[m - 1][1]) * t, pts[m - 1][2] + (pts[m][2] - pts[m - 1][2]) * t]; }
        acc += d;
      }
      return pts[pts.length - 1];
    };
    for (v = 0; v <= NV; v++) for (u = 0; u <= NU; u++) { var c0 = cols[u]; pos.push(at(c0, c0.L * v / NV)); }
    // folds: pleats (or soft open waves) across, pushed away from her
    var NPl = 5, skI = [], skW = [], aCut = [], aSar = [], aLeg = [], aLegR = [], aSim = [], out = [], lg = [0, 0, 0, 0], lr = [0, 0, 0, 0];
    var near = nearSkin(body, mp, S);
    for (v = 0; v <= NV; v++) for (u = 0; u <= NU; u++) {
      var p = pos[v * (NU + 1) + u], vv = v / NV, uu2 = u / NU;
      var fade = sm(0.03, 0.12, vv), off;
      // (only ever away from her: a fold never dips into her back)
      if (open) off = S * (0.005 + 0.014 * vv) * (0.5 + 0.5 * Math.sin(uu2 * Math.PI * 2 * 1.5 + 0.7)) * fade;
      else { var ph = (uu2 * NPl) % 1, zz = ph < 0.75 ? ph / 0.75 : (1 - ph) / 0.25; off = S * (0.009 - 0.003 * vv) * zz * fade; }
      p[2] -= off;
      out.push(p[0], p[1], p[2]);
      // skinned: the skin under it on her back, her hips (and a little chest) once it hangs free
      var W0 = near(p[0], p[1], p[2] + 0.03 * S), k2 = sm(A.waistY + 0.06 * S, A.waistY - 0.1 * S, p[1]);
      var acc = {};
      W0.forEach(function (e) { acc[e[0]] = (acc[e[0]] || 0) + e[1] * (1 - k2); });
      acc[0] = (acc[0] || 0) + 0.62 * k2; acc[1] = (acc[1] || 0) + 0.38 * k2;
      var Ws = Object.keys(acc).map(function (b) { return [+b, acc[b]]; }).filter(function (e) { return e[1] > 1e-4; }).sort(function (a2, b2) { return b2[1] - a2[1]; }).slice(0, 4);
      var tot = Ws.reduce(function (s0, e) { return s0 + e[1]; }, 0) || 1;
      for (var q = 0; q < 4; q++) { skI.push(Ws[q] ? Ws[q][0] : 0); skW.push(Ws[q] ? Ws[q][1] / tot : 0); }
      var wid = Math.hypot(pos[v * (NU + 1)][0] - pos[v * (NU + 1) + NU][0], pos[v * (NU + 1)][2] - pos[v * (NU + 1) + NU][2]);
      var toEnd = cols[u].L * (1 - vv);              // (to its own end: the end panel's bands run level)
      aCut.push(1);
      aSar.push(toEnd, Math.min(uu2 * wid, (1 - uu2) * wid, toEnd), 0);
      legDirs(A, p[0], p[1], p[2], lg, 0); aLeg.push(lg[0], lg[1], lg[2], lg[3]);
      restClear(A, p[0], p[1], p[2], lg, lr, 0); aLegR.push(lr[0] + 0.024 * S, lr[1] + 0.024 * S, lr[2] + 0.024 * S, lr[3] + 0.024 * S);
      aSim.push(u / RIB_SUB, SIM_ROWS + 1 + v / RIB_SUB, 0.024 * S);
    }
    var idx = [];
    for (v = 0; v < NV; v++) for (u = 0; u < NU; u++) {
      var a0 = v * (NU + 1) + u, a1 = a0 + 1, a2 = a0 + NU + 1, a3 = a2 + 1;
      idx.push(a0, a2, a1, a1, a2, a3);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skW, 4));
    g.setAttribute("aCut", new THREE.Float32BufferAttribute(aCut, 1));
    g.setAttribute("aSar", new THREE.Float32BufferAttribute(aSar, 3));
    g.setAttribute("aLeg", new THREE.Float32BufferAttribute(aLeg, 4));
    g.setAttribute("aLegR", new THREE.Float32BufferAttribute(aLegR, 4));
    g.setAttribute("aSim", new THREE.Float32BufferAttribute(aSim, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // facing away from her
    var Nn = g.attributes.normal, vote = 0;
    for (i = 0; i < Nn.count; i += 7) vote += -Nn.getZ(i);
    if (vote < 0) { for (i = 0; i < idx.length; i += 3) { var t0 = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t0; } g.setIndex(idx); g.computeVertexNormals(); }
    layout(g, { role: "ribbon", cols: RIB_COLS, rows: RIB_ROWS, ring: false, row0: SIM_ROWS + 1, NC: NU + 1 });
    // where it starts on her shoulder (the front part comes up to meet it there)
    var rowAt = function (v2) { var r = []; for (var u2 = 0; u2 <= NU; u2++) r.push(out.slice((v2 * (NU + 1) + u2) * 3, (v2 * (NU + 1) + u2) * 3 + 3)); return r; };
    return { geo: g, top: [rowAt(0), rowAt(1), rowAt(2)] };
  }

  /* the pallu across her front: from her right hip (out of the wrap) up over her chest to her left shoulder,
     where it meets the part hanging down her back; its own cloth, lying over the blouse and bridging her bust */
  function buildBand(body, j, mp, A, o, RB) {
    var g0 = body.geometry, P = g0.attributes.position, n = P.count, S = A.S, i, u, v;
    var shX = Math.abs(j.shL[0]), shY = j.shL[1], open = o.pallu === "open";
    // her front as a depth map (1 cm cells): the nearest skin per (x, y), torso (and the tops of her shoulders)
    var cell = 0.01 * S, X0 = -0.32 * S, NX = Math.ceil(0.64 * S / cell), Y0 = mp.minY, NY = Math.ceil((A.topY - mp.minY) / cell) + 1;
    var front = new Float32Array(NX * NY).fill(-1e9), xlo = new Float32Array(NY).fill(1e9), xhi = new Float32Array(NY).fill(-1e9);
    for (i = 0; i < n; i++) {
      var rg = mp.reg[i], x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (!(rg === 0 || (rg === 2 && y > A.crotchY) || (rg === 1 && Math.abs(x) < 0.8 * shX)) || z < A.zMid(y) - 0.02 * S) continue;
      var cx = Math.floor((x - X0) / cell), cy = Math.floor((y - Y0) / cell);
      if (cx < 0 || cx >= NX || cy < 0 || cy >= NY) continue;
      if (z > front[cy * NX + cx]) front[cy * NX + cx] = z;
      if (rg !== 1) { if (x < xlo[cy]) xlo[cy] = x; if (x > xhi[cy]) xhi[cy] = x; }
    }
    // her outline, steady over a few rows (some rows hold few vertices)
    var xlo2 = new Float32Array(NY).fill(1e9), xhi2 = new Float32Array(NY).fill(-1e9);
    for (var r0 = 0; r0 < NY; r0++) for (var k0 = -4; k0 <= 4; k0++) {
      var q2 = r0 + k0; if (q2 < 0 || q2 >= NY) continue;
      xlo2[r0] = Math.min(xlo2[r0], xlo[q2]); xhi2[r0] = Math.max(xhi2[r0], xhi[q2]);
    }
    xlo = xlo2; xhi = xhi2;
    var rowOf = function (y) { return clamp(Math.floor((y - Y0) / cell), 0, NY - 1); };
    var sideAt = function (y, s) {
      var cy = rowOf(y);
      for (var r = 0; r < 8; r++) for (var k = -1; k <= 1; k += 2) { var q = cy + r * k; if (q >= 0 && q < NY && xlo[q] < 1e8) return s < 0 ? xlo[q] : xhi[q]; }
      return s * mp.waistHalf;
    };
    var frontAt = function (x, y) {
      var cx = clamp(Math.floor((x - X0) / cell), 0, NX - 1), cy = rowOf(y), best = -1e9;
      for (var r = 2; r < 7 && best < -1e8; r++) for (var oy = -r; oy <= r; oy++) for (var ox = -r; ox <= r; ox++) {
        var qx = cx + ox, qy = cy + oy; if (qx < 0 || qx >= NX || qy < 0 || qy >= NY) continue;
        var f = front[qy * NX + qx]; if (f > best) best = f;
      }
      return best < -1e8 ? A.zMid(y) : best;
    };
    // the band's line: its middle from her right hip up to her left shoulder
    var ax = -0.72 * mp.waistHalf, ay = A.waistY - 0.012 * S, bx = 0.58 * shX, by = shY - 0.02 * S;
    var dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); dx /= L; dy /= L;
    var nx = -dy, ny = dx;                                   // across: towards her right shoulder / neck (t: along it, in metres)
    var top = RB.top, NT = top[0].length - 1;
    var NU = open ? 14 : 12, NV = 44, M = 120, gap = 0.017 * S;
    var cols = [];
    for (u = 0; u <= NU; u++) {
      var a = u / NU, pts = [];                            // a = 0: her neck side, 1: the outer (lower) edge
      var wU = S * (open ? 0.085 : 0.05), wL = S * (open ? 0.11 : 0.056), dd = wU - a * (wU + wL);
      var q = a * NT, q0 = Math.floor(q), q1 = Math.min(NT, q0 + 1), fq = q - q0;
      var lerp3 = function (r) { var A0 = r[q0], A1 = r[q1]; return [A0[0] + (A1[0] - A0[0]) * fq, A0[1] + (A1[1] - A0[1]) * fq, A0[2] + (A1[2] - A0[2]) * fq]; };
      var T0 = lerp3(top[0]), T2 = lerp3(top[2]);
      // this edge of it: out of the wrap at her waist, straight up across her to below her shoulder
      var y0 = A.waistY - 0.03 * S, y1 = T0[1] - 0.075 * S;
      var t0 = (y0 - ay - dd * ny) / dy, t1 = (y1 - ay - dd * ny) / dy;
      for (var m = 0; m <= M; m++) {
        var t = t0 + (t1 - t0) * m / M;
        var px = ax + t * dx + dd * nx, py = ay + t * dy + dd * ny;
        px = clamp(px, sideAt(py, -1) + 0.012 * S, sideAt(py, 1) - 0.012 * S);
        pts.push([px, py, frontAt(px, py) + gap]);
      }
      // then up and over the top of her shoulder, onto where the back part begins
      var F = pts[pts.length - 1];
      var C = [T0[0], T0[1], Math.max(F[2] - 0.01 * S, frontAt(T0[0], T0[1] - 0.03 * S) + gap)];
      for (m = 1; m <= 24; m++) {
        var w = m / 24, w1 = 1 - w;
        pts.push([w1 * w1 * F[0] + 2 * w1 * w * C[0] + w * w * T0[0], w1 * w1 * F[1] + 2 * w1 * w * C[1] + w * w * T0[1], w1 * w1 * F[2] + 2 * w1 * w * C[2] + w * w * T0[2]]);
      }
      // a little way under the back part (so no seam opens between them), just inside it
      var sh = [j.shL[0], j.shL[1] - 0.04 * S, j.shL[2]];
      for (m = 1; m <= 4; m++) {
        var w3 = m / 4, Q = [T0[0] + (T2[0] - T0[0]) * w3, T0[1] + (T2[1] - T0[1]) * w3, T0[2] + (T2[2] - T0[2]) * w3];
        var ex = sh[0] - Q[0], ey = sh[1] - Q[1], ez = sh[2] - Q[2], el = Math.hypot(ex, ey, ez) || 1, k = 0.004 * S * w3;
        pts.push([Q[0] + ex / el * k, Q[1] + ey / el * k, Q[2] + ez / el * k]);
      }
      // bridge her hollows: under her bust the cloth does not follow her in
      var NP = M + 1;
      for (var pass = 0; pass < 2; pass++) for (m = 1; m < NP; m++) {
        var mm = pass ? NP - 1 - m : m, pr = pts[pass ? mm + 1 : mm - 1], cu = pts[mm];
        var ds = Math.hypot(cu[0] - pr[0], cu[1] - pr[1]);
        cu[2] = Math.max(cu[2], pr[2] - 0.45 * ds);
      }
      cols.push(pts);
    }
    // across, too
    for (m = 0; m <= M; m++) for (var pass2 = 0; pass2 < 2; pass2++) for (u = 1; u <= NU; u++) {
      var uu = pass2 ? NU - u : u, pa = cols[pass2 ? uu + 1 : uu - 1][m], cb = cols[uu][m];
      cb[2] = Math.max(cb[2], pa[2] - 0.5 * Math.hypot(cb[0] - pa[0], cb[1] - pa[1]));
    }
    var lenOf = function (pts) { var s0 = 0; for (var m2 = 1; m2 < pts.length; m2++) s0 += Math.hypot(pts[m2][0] - pts[m2 - 1][0], pts[m2][1] - pts[m2 - 1][1], pts[m2][2] - pts[m2 - 1][2]); return s0; };
    var at = function (pts, s) {
      var acc = 0;
      for (var m2 = 1; m2 < pts.length; m2++) {
        var d = Math.hypot(pts[m2][0] - pts[m2 - 1][0], pts[m2][1] - pts[m2 - 1][1], pts[m2][2] - pts[m2 - 1][2]);
        if (acc + d >= s || m2 === pts.length - 1) { var t2 = d > 0 ? clamp((s - acc) / d, 0, 1) : 0; return [pts[m2 - 1][0] + (pts[m2][0] - pts[m2 - 1][0]) * t2, pts[m2 - 1][1] + (pts[m2][1] - pts[m2 - 1][1]) * t2, pts[m2 - 1][2] + (pts[m2][2] - pts[m2 - 1][2]) * t2]; }
        acc += d;
      }
      return pts[pts.length - 1];
    };
    var Ls = cols.map(lenOf), pos = [];
    for (v = 0; v <= NV; v++) for (u = 0; u <= NU; u++) pos.push(at(cols[u], Ls[u] * v / NV));
    // its folds: the pleats gathered to her shoulder (or an open pallu's soft waves), and the skin it moves with
    var near = nearSkin(body, mp, S), out = [], skI = [], skW = [], aCut = [], aSar = [], NPl = 4;
    for (v = 0; v <= NV; v++) for (u = 0; u <= NU; u++) {
      var p = pos[v * (NU + 1) + u], vv = v / NV, a2 = u / NU, off;
      var fade = sm(0.0, 0.1, vv) * sm(1.0, 0.86, vv);
      if (open) off = S * 0.005 * Math.sin(a2 * Math.PI * 2 * 1.5 + vv * 3) * fade;
      else { var ph = (a2 * NPl) % 1, zz = ph < 0.7 ? ph / 0.7 : (1 - ph) / 0.3; off = S * 0.007 * (zz - 0.5) * fade; }
      out.push(p[0], p[1], p[2] + off);
      var W0 = near(p[0], p[1], p[2] - gap), k3 = sm(A.waistY + 0.08 * S, A.waistY - 0.02 * S, p[1]), acc2 = {};
      W0.forEach(function (e) { acc2[e[0]] = (acc2[e[0]] || 0) + e[1] * (1 - k3); });
      acc2[0] = (acc2[0] || 0) + k3;
      var Ws = Object.keys(acc2).map(function (b) { return [+b, acc2[b]]; }).filter(function (e) { return e[1] > 1e-4; }).sort(function (a3, b3) { return b3[1] - a3[1]; }).slice(0, 4);
      var tot = Ws.reduce(function (s0, e) { return s0 + e[1]; }, 0) || 1;
      for (var qq = 0; qq < 4; qq++) { skI.push(Ws[qq] ? Ws[qq][0] : 0); skW.push(Ws[qq] ? Ws[qq][1] / tot : 0); }
      var r0 = pos[v * (NU + 1)], r1 = pos[v * (NU + 1) + NU], wid = Math.hypot(r0[0] - r1[0], r0[1] - r1[1], r0[2] - r1[2]);
      aCut.push(1);
      aSar.push(99, Math.min(a2 * wid, (1 - a2) * wid), a2 * wid);
    }
    var idx = [];
    for (v = 0; v < NV; v++) for (u = 0; u < NU; u++) {
      var i0 = v * (NU + 1) + u, i1 = i0 + 1, i2 = i0 + NU + 1, i3 = i2 + 1;
      idx.push(i0, i2, i1, i1, i2, i3);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skW, 4));
    g.setAttribute("aCut", new THREE.Float32BufferAttribute(aCut, 1));
    g.setAttribute("aSar", new THREE.Float32BufferAttribute(aSar, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // facing out, away from her
    var Nn = g.attributes.normal, vote = 0;
    for (i = 0; i < Nn.count; i += 5) if (g.attributes.position.getY(i) < shY - 0.08 * S) vote += Nn.getZ(i);
    if (vote < 0) { for (i = 0; i < idx.length; i += 3) { var t0 = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t0; } g.setIndex(idx); g.computeVertexNormals(); }
    return { geo: g };
  }
  // the skin weights of the skin nearest a point (torso only, not the arms)
  function nearSkin(body, mp, S) {
    var g = body.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, cellS = 0.03 * S, grid = new Map(), n = P.count;
    for (var i = 0; i < n; i++) {
      if (mp.reg[i] !== 0) continue;
      var k = Math.floor(P.getX(i) / cellS) + "," + Math.floor(P.getY(i) / cellS) + "," + Math.floor(P.getZ(i) / cellS);
      var L = grid.get(k); if (L) L.push(i); else grid.set(k, [i]);
    }
    return function (x, y, z) {
      var cx = Math.floor(x / cellS), cy = Math.floor(y / cellS), cz = Math.floor(z / cellS), bd = 1e9, bi = -1;
      for (var r = 1; r <= 4 && bi < 0; r++) for (var ox = -r; ox <= r; ox++) for (var oy = -r; oy <= r; oy++) for (var oz = -r; oz <= r; oz++) {
        var L = grid.get((cx + ox) + "," + (cy + oy) + "," + (cz + oz)); if (!L) continue;
        for (var l = 0; l < L.length; l++) { var q = L[l], d = (P.getX(q) - x) * (P.getX(q) - x) + (P.getY(q) - y) * (P.getY(q) - y) + (P.getZ(q) - z) * (P.getZ(q) - z); if (d < bd) { bd = d; bi = q; } }
      }
      if (bi < 0) return [[1, 1]];
      var out = [];
      for (var c = 0; c < 4; c++) { var w = sw.getComponent(bi, c); if (w > 0) out.push([Math.round(si.getComponent(bi, c)), w]); }
      return out.length ? out : [[1, 1]];
    };
  }

  /* -------------------------------------------- the pallu across her front */
  /* ------------------------------------------------------------- shading */
  var ZERO = null;
  function zeroTex() {
    if (ZERO) return ZERO;
    ZERO = new THREE.DataTexture(new Float32Array(4 * 4), 2, 2, THREE.RGBAFormat, THREE.FloatType);
    ZERO.minFilter = ZERO.magFilter = THREE.NearestFilter; ZERO.needsUpdate = true;
    return ZERO;
  }
  var VERT_PARS = [
    "attribute float aCut; attribute vec3 aSar; attribute vec4 aLeg; attribute vec4 aLegR; attribute vec3 aSim;",
    "varying float vCut; varying vec3 vSar; varying vec3 vRest; varying vec3 vRestN;",
    "uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform float uCapI[6]; uniform float uCapM[6]; uniform vec2 uLegY; uniform float uSoft;",
    "uniform highp sampler2D uSimTex; uniform float uSimOn;"].join("\n");
  // after skinning: the simulation's offset, then each leg keeps to its own side of the cloth
  var VERT_LEGS = [
    "#if defined( SAREE_LEGS ) && defined( USE_SKINNING )",
    "{",
    "  if (uSimOn > 0.0) {",
    "    vec2 sc = aSim.xy; ivec2 i0 = ivec2(floor(sc)); vec2 fq = sc - vec2(i0); ivec2 tz = textureSize(uSimTex, 0) - 1;",
    "    ivec2 i1 = min(i0 + 1, tz); i0 = min(i0, tz);",
    "    vec3 o00 = texelFetch(uSimTex, i0, 0).xyz, o10 = texelFetch(uSimTex, ivec2(i1.x, i0.y), 0).xyz;",
    "    vec3 o01 = texelFetch(uSimTex, ivec2(i0.x, i1.y), 0).xyz, o11 = texelFetch(uSimTex, i1, 0).xyz;",
    "    transformed += mix(mix(o00, o10, fq.x), mix(o01, o11, fq.x), fq.y) * uSimOn;",
    "  }",
    "  float lk = 1.0 - smoothstep(uLegY.y, uLegY.x, position.y);",
    "  vec3 nAdd = vec3(0.0);",
    // cloth between her two legs (thighs; shins) is pushed forwards or back off them, never sideways
    // across the other leg's (that folds it through itself when her legs come closer than they were made)
    "  vec3 eP[2]; float bP[2];",
    "  for (int pr = 0; pr < 2; pr++) {",
    "    eP[pr] = vec3(1.0, 0.0, 0.0); bP[pr] = 0.0;",
    "    vec3 pp[2];",
    "    for (int sd = 0; sd < 2; sd++) {",
    "      int c = pr * 2 + sd; vec4 A = uCapA[c], B = uCapB[c];",
    "      mat4 M = bindMatrixInverse * getBoneMatrix(uCapI[c]) * bindMatrix;",
    "      vec3 a = (M * vec4(A.xyz, 1.0)).xyz, ab = (M * vec4(B.xyz, 1.0)).xyz - a;",
    "      pp[sd] = a + ab * clamp(dot(transformed - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);",
    "    }",
    "    vec3 e = pp[0] - pp[1]; float e2 = dot(e, e);",
    "    if (uCapA[pr * 2].w > 0.0 && uCapA[pr * 2 + 1].w > 0.0 && e2 > 1e-8) {",
    "      float se = dot(transformed - pp[1], e) / e2;",
    "      eP[pr] = e / sqrt(e2); bP[pr] = smoothstep(-0.15, 0.1, se) * (1.0 - smoothstep(0.9, 1.15, se));",
    "    }",
    "  }",
    "  if (lk > 0.0) for (int c = 0; c < 6; c++) {",
    "    vec4 A = uCapA[c], B = uCapB[c];",
    "    if (A.w <= 0.0) continue;",
    "    mat4 M = bindMatrixInverse * getBoneMatrix(uCapI[c]) * bindMatrix;",
    "    vec3 a = (M * vec4(A.xyz, 1.0)).xyz, b = (M * vec4(B.xyz, 1.0)).xyz, ab = b - a;",
    "    float L2 = max(dot(ab, ab), 1e-8);",
    "    vec3 rel = transformed - a; float tr = dot(rel, ab) / L2, t = clamp(tr, 0.0, 1.0);",
    "    vec3 q = rel - ab * t;",
    "    float R = mix(A.w, B.w, t) + aSim.z, s, lf = 1.0; vec3 d;",
    "    if (c < 4) R = min(R, aLegR[c] - uSoft);",
    "    if (c < 2) lf = smoothstep(-0.35, -0.05, tr);",
    "    if (uCapM[c] > 0.5) { s = length(q); if (s < 1e-6) continue; d = q / s; }",
    "    else {",
    "      vec2 nd = (c == 0 || c == 2) ? aLeg.xy : aLeg.zw;",
    "      d = mat3(M) * vec3(nd.x, 0.0, nd.y); d -= ab * (dot(d, ab) / L2);",
    "      float dl = length(d); if (dl < 1e-6) continue; d /= dl;",
    "      float bw = bP[c / 2]; if (bw > 0.0) { vec3 eN = eP[c / 2], qp = q - eN * dot(q, eN); float ql = length(qp);",
    "        if (ql > 1e-6) { vec3 dm = mix(d, qp / ql, bw); float ml = length(dm); d = ml > 1e-3 ? dm / ml : qp / ql; } }",
    "      s = dot(q, d);",
    "      lf *= 1.0 - smoothstep(1.3 * R, 2.6 * R, length(q - d * s));",
    "    }",
    "    float k = uSoft, push = s >= R + k ? 0.0 : (s <= R - k ? R - s : (R + k - s) * (R + k - s) / (4.0 * k));",
    "    push *= lf; transformed += d * push * lk; nAdd += d * min(1.0, push * 30.0) * lk;",
    "  }",
    "  #ifndef FLAT_SHADED",
    "  if (dot(nAdd, nAdd) > 0.0) vNormal = normalize(vNormal + normalMatrix * nAdd * 0.6);",
    "  #endif",
    "}",
    "#endif"].join("\n");
  var FRAG_PARS = [
    "varying float vCut; varying vec3 vSar; varying vec3 vRest; varying vec3 vRestN;",
    "uniform vec3 uColor; uniform vec3 uColor2; uniform float uFab; uniform float uPat; uniform float uBorderW; uniform float uPanelL; uniform float uFold; uniform float uSc;",
    "float sHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float sNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(mix(sHash(i), sHash(i + vec3(1,0,0)), f.x), mix(sHash(i + vec3(0,1,0)), sHash(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(sHash(i + vec3(0,0,1)), sHash(i + vec3(1,0,1)), f.x), mix(sHash(i + vec3(0,1,1)), sHash(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    "float sLine(float d, float w){ float fw = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - fw, w + fw, abs(d)); }",
    "vec3 sCol; float sRough; float sMetal; float sH;",
    "void saree(){",
    "  vec3 p = vRest / uSc; vec3 col = uColor; float h = 0.0;",
    "  if (uFab < 0.5) { float c = sNoise(p * 520.0); col *= 0.95 + 0.08 * c; h = 0.2 * c; sRough = 0.58; }",
    "  else if (uFab < 1.5) { float c = sNoise(vec3(p.x * 40.0, p.y * 5.0, p.z * 40.0)); col *= 0.9 + 0.14 * c; h = 0.08 * sNoise(p * 900.0); sRough = 0.34; }",
    "  else { float c = sNoise(p * 600.0); col *= 0.88 + 0.14 * c; h = 0.45 * c; sRough = 0.92; }",
    "  float z = 0.0;",
    // buti: small gold dots on a loose lattice
    "  if (uPat > 0.5 && uPat < 1.5) { vec3 c = p / 0.048; vec3 ci = floor(c); vec3 cf = fract(c) - 0.5 + (vec3(sHash(ci), sHash(ci + 7.1), sHash(ci + 3.3)) - 0.5) * 0.45;",
    "    float dd = length(cf) * 0.048; float dt = 1.0 - smoothstep(0.0028, 0.0042, dd); z = max(z, dt * step(0.35, sHash(ci + 1.7))); }",
    // zari border: a band with two fine lines and a woven motif
    "  if (uPat > 0.5) { float bw = uBorderW; float inB = 1.0 - smoothstep(bw - 0.0015, bw + 0.0015, vSar.y);",
    "    float motif = 0.65 + 0.35 * step(0.5, sNoise(p * 260.0));",
    "    float lines = sLine(vSar.y - bw * 0.82, 0.0011) + sLine(vSar.y - bw * 0.18, 0.0008);",
    "    z = max(z, inB * motif); col = mix(col, uColor * 0.55, clamp(lines, 0.0, 1.0) * inB); h += inB * 0.5 - lines * 0.6;",
    // the pallu's end: a wide panel of zari bands and dense motifs
    "    if (vSar.x < uPanelL) { float e = vSar.x; float st = step(0.55, fract(e / 0.032)); float dots = step(0.62, sNoise(p * 160.0));",
    "      float pk = max(st * 0.9, dots) * step(0.012, e); z = max(z, pk); h += pk * 0.4; } }",
    "  if (uFold > 0.0) { float fl = 0.5 + 0.5 * cos(vSar.z * 6.2832 / 0.024); col *= 1.0 - 0.18 * uFold * fl; h += uFold * fl * 0.6; }",
    "  float sp = sNoise(p * 1100.0);",
    "  col = mix(col, uColor2 * (0.85 + 0.35 * sp), z);",
    "  sMetal = z * 0.6; sRough = mix(sRough, 0.28 + 0.25 * sp, z);",
    "  sCol = col; sH = h + z * 0.5; }"].join("\n");

  function sareeMaterial(U, legs, sheer) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, transparent: !!sheer, opacity: sheer ? 0.9 : 1 });
    if (legs) m.defines = { SAREE_LEGS: 1 };
    m.extensions = { derivatives: true };
    m.userData.sareeU = U; m.userData.saree = { legs: !!legs, sheer: !!sheer };
    m.onBeforeCompile = function (sh) {
      var V = this.userData.sareeU || U;
      for (var k in V) sh.uniforms[k] = V[k];
      sh.vertexShader = VERT_PARS + "\n" + sh.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = aCut; vSar = aSar; vRest = position; vRestN = objectNormal;")
        .replace("#include <skinning_vertex>", "#include <skinning_vertex>\n" + VERT_LEGS);
      sh.fragmentShader = FRAG_PARS + "\n" + sh.fragmentShader
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vCut < 0.0) discard;\nsaree();")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = sCol;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = sRough;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = sMetal;")
        .replace("#include <normal_fragment_begin>", [
          "#include <normal_fragment_begin>",
          "{ vec3 dpx = dFdx(-vViewPosition); vec3 dpy = dFdy(-vViewPosition);",
          "  float hx = dFdx(sH) * 0.0012; float hy = dFdy(sH) * 0.0012;",
          "  vec3 gR1 = cross(dpy, normal); vec3 gR2 = cross(normal, dpx); float gDet = dot(dpx, gR1);",
          "  vec3 grad = sign(gDet) * (hx * gR1 + hy * gR2); normal = normalize(abs(gDet) * normal - grad);",
          "  if (!gl_FrontFacing) diffuseColor.rgb *= 0.62; }"].join("\n"))
        .replace("#include <emissivemap_fragment>", [
          "#include <emissivemap_fragment>",
          // silk's sheen (a cheap one): light along the folds' edges, in the cloth's own colour
          "if (uFab > 0.5 && uFab < 1.5) { float nv = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uColor * pow(1.0 - nv, 2.5) * 0.22; }",
          "if (uFab < 0.5) { float nv = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uColor * pow(1.0 - nv, 3.0) * 0.1; }"].join("\n"));
    };
    m.customProgramCacheKey = function () { return "lvs-saree-1" + (legs ? "L" : "") + (sheer ? "S" : ""); };
    return m;
  }
  function lin(c) { return new THREE.Color(hexOf(c)).convertSRGBToLinear(); }
  // the uniforms of one piece: its look (own) and her legs (shared by her pieces)
  function pieceUniforms(o, A, legU, kind) {
    var U = {
      uColor: { value: lin(o.color) }, uColor2: { value: lin(o.color2) }, uFab: { value: FABRIC[o.fabric] }, uPat: { value: PATTERN[o.pattern] },
      uBorderW: { value: (kind === "band" ? 0.026 : kind === "ribbon" ? 0.032 : 0.04) * A.S }, uPanelL: { value: kind === "ribbon" ? 0.24 * A.S : -1 },
      uFold: { value: kind === "band" && o.pallu === "pleated" ? 1 : 0 }, uSc: { value: A.S },
      uSimTex: { value: zeroTex() }, uSimOn: { value: 0 }
    };
    for (var k in legU) U[k] = legU[k];
    return U;
  }
  function legUniforms(A) {
    var ca = [], cb = [], ci = [], cm = [];
    for (var c = 0; c < 6; c++) {
      var C = A.caps[c];
      ca.push(C ? new THREE.Vector4(C.a.x, C.a.y, C.a.z, C.ra) : new THREE.Vector4(0, 0, 0, 0));
      cb.push(C ? new THREE.Vector4(C.b.x, C.b.y, C.b.z, C.rb) : new THREE.Vector4(0, 0, 0, 0));
      ci.push(C ? C.bone : 0); cm.push(C && C.radial ? 1 : 0);
    }
    return { uCapA: { value: ca }, uCapB: { value: cb }, uCapI: { value: ci }, uCapM: { value: cm },
      uLegY: { value: new THREE.Vector2(A.waistY + 0.005 * A.S, A.waistY - 0.04 * A.S) }, uSoft: { value: 0.006 * A.S } };
  }
  /* a copy in other colours (the crowd: one dressed body per outfit, each person their own colours) */
  function tint(m, color, color2) {
    var U = m.userData.sareeU; if (!U) return m;
    var V = {};
    for (var k in U) V[k] = /^(uCap|uLegY|uSoft)/.test(k) ? U[k] : { value: U[k].value && U[k].value.clone && !U[k].value.isTexture ? U[k].value.clone() : U[k].value };
    V.uSimTex = { value: zeroTex() }; V.uSimOn = { value: 0 };
    if (color !== undefined && color !== null) V.uColor.value = lin(color);
    if (color2 !== undefined && color2 !== null) V.uColor2.value = lin(color2);
    return sareeMaterial(V, m.userData.saree.legs, m.userData.saree.sheer);
  }

  /* -------------------------------------------------------------- dress */
  // W: js/05b-wardrobe.js's own tools (shellPiece, topField, addCloth)
  function dress(rig, body, j, mp, pc, hideArr, W) {
    var A = analyse(body, j, mp), child = isChild(rig, body, j, mp), o = options(pc, child), S = A.S;
    rig._sareeChild = child;
    var made = [];
    // 1. the blouse
    var sl = { none: -1, short: 0.2, elbow: 0.52 }[o.sleeve];
    var bl = { kind: "top", style: "plain", sleeve: sl, hem: o.midriff === "covered" ? 0.0 : 0.93, fit: 0.006, color: o.color3, color2: o.color2,
      fabric: o.fabric === "cotton" ? "cotton" : "satin", back: o.back, _item: pc._item };
    if (o.neck === "round") { bl.neck = child ? "crew" : "scoop"; }
    else if (o.neck === "boat") bl.neck = "boat";
    else if (o.neck === "v") { bl.neck = "v"; bl.vDepth = o.lowcut ? 0.24 : 0.15; }
    else { bl.neck = "sweetheart"; bl.vDepth = o.lowcut ? 0.2 : 0.13; }
    if (child && bl.neck === "scoop") bl.neck = "crew";
    if (sl < 0) { bl.straps = o.back === "backless" ? 0.3 : 0.55; bl.strapsOver = true; }
    var mb = W.shellPiece(rig, body, j, mp, bl, W.topField(bl, j, mp), hideArr ? { arr: hideArr } : null);
    if (mb) { mb.material.userData.sareeBlouse = true; made.push(mb); }
    // 2. the wrap and its pleats
    var legU = legUniforms(A), sheer = o.fabric === "chiffon";
    var WR = buildWrap(body, j, mp, A, o);
    var mw = W.addCloth(rig, body, WR.geo, sareeMaterial(pieceUniforms(o, A, legU, "wrap"), true, false));
    mw.userData.sareeRole = "wrap"; made.push(mw);
    // her legs under it are never seen: not drawn (so nothing can show through, whatever she does); her feet are
    if (hideArr) {
      var Ph = body.geometry.attributes.position;
      for (var h = 0; h < Ph.count; h++) {
        var yh = Ph.getY(h), rh = mp.reg[h];
        if ((rh === 2 && yh > A.ankY + 0.075 * S && yh < A.waistY) || (rh === 0 && yh < A.waistY - 0.025 * S)) hideArr[h] = 1;
      }
    }
    // 3. the pallu: down her back from her left shoulder, and across her front up to it
    var RB = buildRibbon(body, j, mp, A, o, WR);
    var mr = W.addCloth(rig, body, RB.geo, sareeMaterial(pieceUniforms(o, A, legU, "ribbon"), true, sheer));
    mr.userData.sareeRole = "ribbon"; made.push(mr);
    var BD = buildBand(body, j, mp, A, o, RB);
    var mbd = W.addCloth(rig, body, BD.geo, sareeMaterial(pieceUniforms(o, A, legU, "band"), false, sheer));
    mbd.userData.sareeRole = "band"; made.push(mbd);
    // fabric: how it moves (the Fashion Studio's sliders tune it; its switch turns it off)
    var noSim = !!(pc.phys && pc.phys.sim === false);
    [mw, mr].forEach(function (m) {
      m.userData.saree = { fabric: o.fabric, noSim: noSim, caps: A.caps, arms: A.arms, S: S, waistY: A.waistY, crotchY: A.crotchY, kneeY: A.kneeY, hemY: A.hemY, cx: A.cx, cz: A.cz };
      m.userData.phys = LVS.GlbCloth && LVS.GlbCloth.physOf ? LVS.GlbCloth.physOf(pc) : undefined;
      m.userData.step = function () {};       // (the Fashion Studio's live sliders look for it; the work is done here, per frame)
      m.castShadow = true;
    });
    if (rig.root) rig.root.userData.lvsSaree = 1;
    register(mw, mr);
    if (LVS.GlbCloth && LVS.GlbCloth.onFrame) LVS.GlbCloth.onFrame(frame, body.parent || body);
    return made;
  }

  /* --------------------------------------------------- the cloth: near */
  var insts = [], byWrap = new WeakMap(), forced = null, lastScan = new WeakMap(), lastT = new WeakMap();
  function register(mw, mr) {
    var I = byWrap.get(mw); if (I) return I;
    I = { wrap: mw, rib: mr, sim: null, on: 0, active: false, dist: 1e9 };
    byWrap.set(mw, I); insts.push(I);
    return I;
  }
  function topOf(o) { while (o.parent) o = o.parent; return o; }
  function shown(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  // find the crowd's sarees (copies of dressed bodies): roots marked lvsSaree
  function scan(scene) {
    scene.children.forEach(function (c) {
      if (!c.userData || !c.userData.lvsSaree) return;
      var w = null, r = null;
      c.traverse(function (o) { if (o.isSkinnedMesh && o.userData.sareeRole === "wrap") w = o; else if (o.isSkinnedMesh && o.userData.sareeRole === "ribbon") r = o; });
      if (w && !byWrap.get(w)) register(w, r);
    });
  }
  function maxActive() {
    var q = LVS.Quality && LVS.Quality.effective ? LVS.Quality.effective() : "high";
    return q === "low" ? 2 : q === "medium" ? 4 : 6;
  }
  var _v = null, _f = null, _pm = null, _sp = null;
  function frame(renderer, scene, camera) {
    if (!scene || !camera) return;
    var now = performance.now(), t0 = lastT.get(scene) || 0;
    if (now - t0 < 5) return;              // once per frame (reflections render the scene again)
    var dt = t0 ? Math.min(0.1, (now - t0) / 1000) : 1 / 60; lastT.set(scene, now);
    if (!_v) { _v = new THREE.Vector3(); _f = new THREE.Frustum(); _pm = new THREE.Matrix4(); _sp = new THREE.Sphere(); }
    if (now - (lastScan.get(scene) || 0) > 500) { lastScan.set(scene, now); scan(scene); }
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_pm);
    var live = [];
    for (var i = insts.length - 1; i >= 0; i--) {
      var I = insts[i];
      if (!I.wrap.parent || (I.rib && !I.rib.parent)) { drop(I); insts.splice(i, 1); continue; }
      if (topOf(I.wrap) !== scene) continue;          // drawn in another scene (a studio): that one steps it
      if (!shown(I.wrap)) { if (I.sim) park(I); continue; }
      I.wrap.getWorldPosition(_v);
      I.dist = _v.distanceTo(camera.position);
      _sp.center.copy(_v); _sp.center.y += 0.9; _sp.radius = 1.3;
      var inView = _f.intersectsSphere(_sp) || I.dist < 3;
      var sd = I.wrap.userData.saree || {};
      var want = forced === "near" || (forced !== "far" && !sd.noSim && inView && I.dist < (I.active ? 15 : 12));
      I.want = want; live.push(I);
    }
    live.sort(function (a, b) { return a.dist - b.dist; });
    var cap = forced === "near" ? 99 : maxActive(), n = 0;
    live.forEach(function (I) {
      var go = I.want && n < cap; if (go) n++;
      I.active = go;
      // fade in and out over ~0.3 s
      I.on = go ? 1 : Math.max(0, I.on - dt / 0.3);
      if ((go || I.on > 0) && stepInst(I, dt)) setOn(I, go ? Math.min(1, (I.onIn = Math.min(1, (I.onIn || 0) + dt / 0.25))) : I.on);
      else if (I.sim) park(I);
      if (!go) I.onIn = I.on;
    });
  }
  function setOn(I, v) { [I.wrap, I.rib].forEach(function (m) { if (m && m.material.userData.sareeU) m.material.userData.sareeU.uSimOn.value = v; }); if (I.sim) I.sim.onV = v; }
  function park(I) { setOn(I, 0); I.on = 0; I.onIn = 0; if (I.sim) { I.sim.tex.dispose(); I.sim = null; } [I.wrap, I.rib].forEach(function (m) { if (m && m.material.userData.sareeU) m.material.userData.sareeU.uSimTex.value = zeroTex(); }); }
  function drop(I) { if (I.sim) I.sim.tex.dispose(); I.sim = null; }

  /* the grid of points: built on first use from the drawn cloth (its points at whole grid places) */
  function initSim(I) {
    var parts = [I.wrap, I.rib].filter(Boolean), sd = I.wrap.userData.saree;
    if (!sd) return null;
    // a material shared with someone else (a crowd copy without its own colours) can't carry her offsets
    for (var q = 0; q < parts.length; q++) { var U = parts[q].material.userData.sareeU; if (!U) return null; if (U._owner && U._owner !== parts[q].uuid) return null; U._owner = parts[q].uuid; }
    var P = [], idx = {}, Ls = [];
    parts.forEach(function (m, pi) {
      var g = m.geometry, L = g.userData.lvsSaree; if (!L) return;
      var as = g.attributes.aSim, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, lg = g.attributes.aLeg, lr = g.attributes.aLegR, nr = g.attributes.normal;
      Ls.push({ m: m, L: L, pi: pi });
      for (var v = 0; v < as.count; v++) {
        var cx = as.getX(v), ry = as.getY(v) - L.row0, rc = Math.round(cx), rr = Math.round(ry);
        if (Math.abs(cx - rc) > 1e-3 || Math.abs(ry - rr) > 1e-3) continue;
        if (L.ring && rc === L.cols) continue;            // the seam: the same point as column 0
        var key = pi + ":" + rc + ":" + rr; if (idx[key] !== undefined) continue;
        idx[key] = P.length;
        P.push({ pi: pi, c: rc, r: rr, L: L, x: pos.getX(v), y: pos.getY(v), z: pos.getZ(v),
          si: [si.getX(v), si.getY(v), si.getZ(v), si.getW(v)], sw: [sw.getX(v), sw.getY(v), sw.getZ(v), sw.getW(v)],
          lg: [lg.getX(v), lg.getY(v), lg.getZ(v), lg.getW(v)], lr: [lr.getX(v), lr.getY(v), lr.getZ(v), lr.getW(v)], layer: as.getZ(v), nx: nr.getX(v), ny: nr.getY(v), nz: nr.getZ(v) });
      }
    });
    var N = P.length; if (!N) return null;
    var Sim = { N: N, P: P, X: new Float32Array(N * 3), Xp: new Float32Array(N * 3), Tf: new Float32Array(N * 3), Tfp: new Float32Array(N * 3), Tg: new Float32Array(N * 3), Tgp: new Float32Array(N * 3),
      free: new Float32Array(N), hang: new Float32Array(N), hb: new Uint8Array(N), inEps: new Float32Array(N), nO: new Float32Array(N * 3), started: false, acc: 0 };
    var S = sd.S;
    P.forEach(function (p, k) {
      if (p.L.role === "wrap") {
        Sim.free[k] = Math.pow(clamp((sd.waistY - p.y) / Math.max(0.02, sd.waistY - sd.crotchY), 0, 1), 1.3);
        Sim.hang[k] = 0.6 * sm(sd.crotchY, sd.kneeY, p.y); Sim.hb[k] = 0;
        var rx = p.x - sd.cx, rz = p.z - sd.cz, rl = Math.hypot(rx, rz) || 1;
        Sim.nO[k * 3] = rx / rl; Sim.nO[k * 3 + 2] = rz / rl;
        Sim.inEps[k] = S * (0.003 + 0.035 * sm(sd.crotchY, sd.hemY, p.y));
      } else {
        Sim.free[k] = p.r === 0 ? 0 : sm(0, 3, p.r) * (p.y > sd.waistY + 0.12 * S ? 0.55 : 1);
        Sim.hang[k] = 0.75 * sm(sd.waistY + 0.12 * S, sd.waistY - 0.1 * S, p.y); Sim.hb[k] = 1;
        Sim.nO[k * 3] = p.nx; Sim.nO[k * 3 + 1] = p.ny; Sim.nO[k * 3 + 2] = p.nz;
        Sim.inEps[k] = S * (0.002 + 0.03 * sm(sd.waistY, sd.kneeY, p.y));
      }
    });
    // edges: along and across (and two apart, so it keeps its shape)
    var E = [], add = function (a, b) { if (a !== undefined && b !== undefined) E.push(a, b); };
    Ls.forEach(function (e) {
      var L = e.L, id = function (c, r) { if (L.ring) c = ((c % L.cols) + L.cols) % L.cols; else if (c < 0 || c > L.cols) return undefined; return idx[e.pi + ":" + c + ":" + r]; };
      for (var r = 0; r <= L.rows; r++) for (var c = 0; c <= L.cols; c++) {
        if (L.ring && c === L.cols) continue;
        var a = id(c, r);
        if (L.ring || c < L.cols) add(a, id(c + 1, r));
        if (r < L.rows) add(a, id(c, r + 1));
        if (r < L.rows - 1) add(a, id(c, r + 2));
        if (L.ring || c < L.cols - 1) add(a, id(c + 2, r));
        if (r < L.rows && (L.ring || c < L.cols)) { add(a, id(c + 1, r + 1)); add(id(c + 1, r), id(c, r + 1)); }
      }
    });
    Sim.E = new Int32Array(E); Sim.rest = new Float32Array(E.length / 2);
    for (var e = 0; e < E.length; e += 2) { var a = P[E[e]], b = P[E[e + 1]]; Sim.rest[e / 2] = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
    // the offsets' texture: the wrap's rows, then the pallu's
    var tw = SIM_COLS + 1, th = SIM_ROWS + 1 + RIB_ROWS + 1;
    Sim.data = new Float32Array(tw * th * 4); Sim.tw = tw; Sim.th = th;
    Sim.tex = new THREE.DataTexture(Sim.data, tw, th, THREE.RGBAFormat, THREE.FloatType);
    Sim.tex.minFilter = Sim.tex.magFilter = THREE.NearestFilter; Sim.tex.needsUpdate = true;
    parts.forEach(function (m) { m.material.userData.sareeU.uSimTex.value = Sim.tex; });
    Sim.Mw = []; Sim.capW = []; Sim.dirs = new Float32Array(N * 8);
    return Sim;
  }

  var _m4 = null;
  function boneMats(I, out) {
    var m = I.wrap, sk = m.skeleton;
    if (!_m4) _m4 = new THREE.Matrix4();
    for (var k = 0; k < sk.bones.length; k++) {
      if (!out[k]) out[k] = new THREE.Matrix4();
      out[k].multiplyMatrices(sk.bones[k].matrixWorld, sk.boneInverses[k]).multiply(m.bindMatrix);
    }
    return out;
  }
  function tr(M, x, y, z, o, out) { var e = M.elements; out[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  function dir3(M, x, y, z, o, out) { var e = M.elements; out[o] = e[0] * x + e[4] * y + e[8] * z; out[o + 1] = e[1] * x + e[5] * y + e[9] * z; out[o + 2] = e[2] * x + e[6] * y + e[10] * z; }
  var T3 = new Float32Array(3);
  function physOf(I) {
    var sd = I.wrap.userData.saree || {}, ph = I.wrap.userData.phys || {};
    var base = sd.fabric === "chiffon" ? { stiffness: 0.05, damping: 0.07, gravity: 1.0, swing: 0.3 } : sd.fabric === "cotton" ? { stiffness: 0.1, damping: 0.14, gravity: 1.15, swing: 0.22 } : { stiffness: 0.075, damping: 0.1, gravity: 1.1, swing: 0.26 };
    // the Fashion Studio's sliders (made for close-fitting clothes, js/05d-glbcloth.js CLOTH) scale the saree's own
    var C0 = (LVS.GlbCloth && LVS.GlbCloth.CLOTH) || { stiffness: 0.12, damping: 0.3, gravity: 1.25, swing: 0.05 };
    if (ph.stiffness !== undefined) base.stiffness = clamp(base.stiffness * ph.stiffness / C0.stiffness, 0.01, 0.6);
    if (ph.damping !== undefined) base.damping = clamp(base.damping * ph.damping / C0.damping, 0.02, 0.5);
    if (ph.gravity !== undefined) base.gravity = clamp(base.gravity * ph.gravity / C0.gravity, 0, 3);
    if (ph.swing !== undefined) base.swing = clamp(base.swing * ph.swing / C0.swing, 0.03, 0.8);
    return base;
  }
  // one frame of soft cloth; false if it can't run
  function stepInst(I, dt) {
    if (!I.sim) { I.sim = initSim(I); if (!I.sim) { I.wrap.userData.saree.noSim = true; return false; } }
    var Sm = I.sim, N = Sm.N, P = Sm.P, sd = I.wrap.userData.saree, C = physOf(I);
    var Mw = boneMats(I, Sm.Mw), sc = new THREE.Vector3().setFromMatrixScale(Mw[0]).x || 1;
    // where her skin (far weights) and the hanging shape put each point now
    Sm.Tfp.set(Sm.Tf); Sm.Tgp.set(Sm.Tg);
    for (var k = 0; k < N; k++) {
      var p = P[k], o = k * 3, x = 0, y = 0, z = 0;
      for (var q = 0; q < 4; q++) { var w = p.sw[q]; if (w <= 0) continue; tr(Mw[p.si[q]], p.x, p.y, p.z, 0, T3); x += T3[0] * w; y += T3[1] * w; z += T3[2] * w; }
      Sm.Tf[o] = x; Sm.Tf[o + 1] = y; Sm.Tf[o + 2] = z;
      var h = Sm.hang[k];
      if (h > 0) { tr(Mw[Sm.hb[k]], p.x, p.y, p.z, 0, T3); Sm.Tg[o] = x + (T3[0] - x) * h; Sm.Tg[o + 1] = y + (T3[1] - y) * h; Sm.Tg[o + 2] = z + (T3[2] - z) * h; }
      else { Sm.Tg[o] = x; Sm.Tg[o + 1] = y; Sm.Tg[o + 2] = z; }
    }
    // her legs (and left arm) now
    var caps = sd.caps.concat(sd.arms || []);
    for (var c = 0; c < caps.length; c++) {
      var Cc = caps[c], cw = Sm.capW[c] || (Sm.capW[c] = { a: new Float32Array(3), b: new Float32Array(3), pa: new Float32Array(3), pb: new Float32Array(3), ra: 0, rb: 0, radial: false, arm: false, ok: false });
      if (!Cc) { cw.ok = false; continue; }
      cw.pa.set(cw.a); cw.pb.set(cw.b);
      tr(Mw[Cc.bone], Cc.a.x, Cc.a.y, Cc.a.z, 0, cw.a); tr(Mw[Cc.bone], Cc.b.x, Cc.b.y, Cc.b.z, 0, cw.b);
      cw.ra = Cc.ra * sc; cw.rb = Cc.rb * sc; cw.radial = !!Cc.radial; cw.arm = c >= 6; cw.bone = Cc.bone; cw.ok = true;
    }
    var jump = false;
    if (Sm.started) for (k = 0; k < N && !jump; k += 9) { var jx = Sm.Tf[k * 3] - Sm.Tfp[k * 3], jy = Sm.Tf[k * 3 + 1] - Sm.Tfp[k * 3 + 1], jz = Sm.Tf[k * 3 + 2] - Sm.Tfp[k * 3 + 2]; if (jx * jx + jy * jy + jz * jz > 0.36 * sc * sc) jump = true; }
    if (!Sm.started || jump) {
      Sm.X.set(Sm.Tf); Sm.Xp.set(Sm.Tf); Sm.Tfp.set(Sm.Tf); Sm.Tgp.set(Sm.Tg);
      caps.forEach(function (Cc, c2) { var cw = Sm.capW[c2]; if (cw) { cw.pa.set(cw.a); cw.pb.set(cw.b); } });
      Sm.started = true;
    }
    // the legs' rest-side directions for this frame (each point, each leg: thigh and shin bones)
    var D = Sm.dirs;
    for (k = 0; k < N; k++) {
      var lg = P[k].lg;
      for (var s = 0; s < 4; s++) { var Cs = sd.caps[s]; if (!Cs) continue; dir3(Mw[Cs.bone], lg[(s % 2) * 2], 0, lg[(s % 2) * 2 + 1], 0, T3); D[k * 8 + s * 2] = T3[0]; D[k * 8 + s * 2 + 1] = T3[2]; Sm["dy" + s] = 0; if (!Sm.dyA) Sm.dyA = new Float32Array(N * 4); Sm.dyA[k * 4 + s] = T3[1]; }
    }
    // outward normals of the points now
    if (!Sm.nW) Sm.nW = new Float32Array(N * 3);
    for (k = 0; k < N; k++) { dir3(Mw[P[k].si[0]], Sm.nO[k * 3], Sm.nO[k * 3 + 1], Sm.nO[k * 3 + 2], 0, T3); var l = Math.hypot(T3[0], T3[1], T3[2]) || 1; Sm.nW[k * 3] = T3[0] / l; Sm.nW[k * 3 + 1] = T3[1] / l; Sm.nW[k * 3 + 2] = T3[2] / l; }
    // fixed steps of 1/60 s (up to 3 a frame), her pose blended across them
    Sm.acc = Math.min(Sm.acc + dt, 3 / 60);
    var steps = 0, H = 1 / 60;
    var nSteps = Math.max(1, Math.floor(Sm.acc / H + 1e-6)); Sm.acc -= nSteps * H; if (Sm.acc < 0) Sm.acc = 0;
    for (var st = 0; st < nSteps; st++) { var al = (st + 1) / nSteps; substep(Sm, sd, C, H, al, sc, caps); steps++; }
    // the offsets from her skinned cloth, in the cloth's own space, to the graphics card
    var inv = I.wrap.matrixWorld.clone().invert(), ie = inv.elements, data = Sm.data, tw = Sm.tw;
    for (k = 0; k < N; k++) {
      var p2 = P[k], ox = Sm.X[k * 3] - Sm.Tf[k * 3], oy = Sm.X[k * 3 + 1] - Sm.Tf[k * 3 + 1], oz = Sm.X[k * 3 + 2] - Sm.Tf[k * 3 + 2];
      var lx = ie[0] * ox + ie[4] * oy + ie[8] * oz, ly = ie[1] * ox + ie[5] * oy + ie[9] * oz, lz = ie[2] * ox + ie[6] * oy + ie[10] * oz;
      var row = p2.L.row0 + p2.r, at = (row * tw + p2.c) * 4;
      data[at] = lx; data[at + 1] = ly; data[at + 2] = lz;
      if (p2.L.ring && p2.c === 0) { var at2 = (row * tw + p2.L.cols) * 4; data[at2] = lx; data[at2 + 1] = ly; data[at2 + 2] = lz; }
    }
    Sm.tex.needsUpdate = true;
    Sm.steps = (Sm.steps || 0) + steps;
    return true;
  }
  function substep(Sm, sd, C, H, al, sc, caps) {
    var N = Sm.N, X = Sm.X, Xp = Sm.Xp, k, o;
    var damp = 1 - C.damping, gy = -9.81 * C.gravity * H * H, stiff = C.stiffness;
    // her pose at this step
    var Tf = Sm.Tf, Tfp = Sm.Tfp, Tg = Sm.Tg, Tgp = Sm.Tgp, bl = function (a, b, i) { return b[i] + (a[i] - b[i]) * al; };
    if (!Sm.tf) { Sm.tf = new Float32Array(N * 3); Sm.tg = new Float32Array(N * 3); }
    var tf = Sm.tf, tg = Sm.tg;
    for (k = 0; k < N * 3; k++) { tf[k] = bl(Tf, Tfp, k); tg[k] = bl(Tg, Tgp, k); }
    for (k = 0; k < N; k++) {
      o = k * 3; var f = Sm.free[k];
      if (f <= 0) { X[o] = tf[o]; X[o + 1] = tf[o + 1]; X[o + 2] = tf[o + 2]; Xp[o] = X[o]; Xp[o + 1] = X[o + 1]; Xp[o + 2] = X[o + 2]; continue; }
      var vx = (X[o] - Xp[o]) * damp, vy = (X[o + 1] - Xp[o + 1]) * damp, vz = (X[o + 2] - Xp[o + 2]) * damp;
      Xp[o] = X[o]; Xp[o + 1] = X[o + 1]; Xp[o + 2] = X[o + 2];
      X[o] += vx; X[o + 1] += vy + gy * f; X[o + 2] += vz;
      var ks = 1 - (1 - stiff) * f;            // pinned rows follow her fully, the hem only softly
      X[o] += (tg[o] - X[o]) * ks; X[o + 1] += (tg[o + 1] - X[o + 1]) * ks; X[o + 2] += (tg[o + 2] - X[o + 2]) * ks;
    }
    var E = Sm.E, rest = Sm.rest, nE = rest.length, fr = Sm.free;
    for (var it = 0; it < 3; it++) {
      for (var e = 0; e < nE; e++) {
        var a = E[e * 2], b = E[e * 2 + 1], fa = fr[a], fb = fr[b]; if (fa + fb <= 0) continue;
        var ia = a * 3, ib = b * 3, dx = X[ib] - X[ia], dy = X[ib + 1] - X[ia + 1], dz = X[ib + 2] - X[ia + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        var L = rest[e] * sc, tgt = d > L * 1.03 ? L * 1.03 : d < L * 0.55 ? L * 0.55 : d; if (tgt === d) continue;
        var cr = (d - tgt) / d, sa = fa / (fa + fb), sb = fb / (fa + fb);
        X[ia] += dx * cr * sa; X[ia + 1] += dy * cr * sa; X[ia + 2] += dz * cr * sa;
        X[ib] -= dx * cr * sb; X[ib + 1] -= dy * cr * sb; X[ib + 2] -= dz * cr * sb;
      }
      collide(Sm, sd, caps, al, sc, it === 2);
    }
    // never far from her (a swing limit), never under her skinned hem height by much
    var sw = C.swing * sc;
    for (k = 0; k < N; k++) {
      var f2 = fr[k]; if (f2 <= 0) continue; o = k * 3;
      var ex = X[o] - tg[o], ey = X[o + 1] - tg[o + 1], ez = X[o + 2] - tg[o + 2], el = Math.sqrt(ex * ex + ey * ey + ez * ez), lim = sw * f2;
      if (el > lim) { var s2 = lim / el; X[o] = tg[o] + ex * s2; X[o + 1] = tg[o + 1] + ey * s2; X[o + 2] = tg[o + 2] + ez * s2; }
      if (X[o + 1] < tf[o + 1] - 0.015 * sc) X[o + 1] = tf[o + 1] - 0.015 * sc;
    }
  }
  // the legs' rule (as the shader), her arms (pushed out), and her body (never in from where the skin puts it)
  var _cd = new THREE.Vector3(), _cq = new THREE.Vector3(), _BP = [{ e: new THREE.Vector3(), w: 0 }, { e: new THREE.Vector3(), w: 0 }];
  function collide(Sm, sd, caps, al, sc, last) {
    var N = Sm.N, X = Sm.X, P = Sm.P, D = Sm.dirs, DY = Sm.dyA, tf = Sm.tf, nW = Sm.nW;
    var cw0 = [];
    for (var c = 0; c < caps.length; c++) {
      var cw = Sm.capW[c]; if (!cw || !cw.ok) { cw0.push(null); continue; }
      var ax = cw.pa[0] + (cw.a[0] - cw.pa[0]) * al, ay = cw.pa[1] + (cw.a[1] - cw.pa[1]) * al, az = cw.pa[2] + (cw.a[2] - cw.pa[2]) * al;
      var bx = cw.pb[0] + (cw.b[0] - cw.pb[0]) * al, by = cw.pb[1] + (cw.b[1] - cw.pb[1]) * al, bz = cw.pb[2] + (cw.b[2] - cw.pb[2]) * al;
      cw0.push([ax, ay, az, bx - ax, by - ay, bz - az, cw.ra, cw.rb, cw.radial, cw.arm]);
    }
    for (var k = 0; k < N; k++) {
      if (Sm.free[k] <= 0) continue;
      var o = k * 3, p = P[k], lk = 1 - sm(sd.waistY - 0.04 * sd.S, sd.waistY + 0.005 * sd.S, p.y);
      var BP = null;
      if (lk > 0 && cw0[0] && cw0[1] && cw0[2] && cw0[3]) {
        // between her legs (as the shader does it): per pair, the direction across and how far between; no allocations here
        for (var pr = 0; pr < 2; pr++) {
          var QL = cw0[pr * 2], QR = cw0[pr * 2 + 1];
          var tL = clamp(((X[o] - QL[0]) * QL[3] + (X[o + 1] - QL[1]) * QL[4] + (X[o + 2] - QL[2]) * QL[5]) / (QL[3] * QL[3] + QL[4] * QL[4] + QL[5] * QL[5] || 1e-9), 0, 1);
          var tR = clamp(((X[o] - QR[0]) * QR[3] + (X[o + 1] - QR[1]) * QR[4] + (X[o + 2] - QR[2]) * QR[5]) / (QR[3] * QR[3] + QR[4] * QR[4] + QR[5] * QR[5] || 1e-9), 0, 1);
          var rxR = QR[0] + QR[3] * tR, ryR = QR[1] + QR[4] * tR, rzR = QR[2] + QR[5] * tR;
          var ex2 = QL[0] + QL[3] * tL - rxR, ey2 = QL[1] + QL[4] * tL - ryR, ez2 = QL[2] + QL[5] * tL - rzR, e2 = ex2 * ex2 + ey2 * ey2 + ez2 * ez2, B2 = _BP[pr];
          B2.w = 0;
          if (e2 > 1e-8) {
            var se = ((X[o] - rxR) * ex2 + (X[o + 1] - ryR) * ey2 + (X[o + 2] - rzR) * ez2) / e2, el = Math.sqrt(e2);
            B2.w = sm(-0.15, 0.1, se) * (1 - sm(0.9, 1.15, se)); B2.e.set(ex2 / el, ey2 / el, ez2 / el);
          }
        }
        BP = _BP;
      }
      for (c = 0; c < cw0.length; c++) {
        var Q = cw0[c]; if (!Q) continue;
        if (Q[9] && p.L.role !== "ribbon") continue;       // arms: only the pallu hangs near them
        var kk = Q[9] ? 1 : lk; if (kk <= 0) continue;
        var L2 = Q[3] * Q[3] + Q[4] * Q[4] + Q[5] * Q[5] || 1e-9;
        var rx = X[o] - Q[0], ry = X[o + 1] - Q[1], rz = X[o + 2] - Q[2];
        var tr = (rx * Q[3] + ry * Q[4] + rz * Q[5]) / L2, t = tr < 0 ? 0 : tr > 1 ? 1 : tr;
        var qx = rx - Q[3] * t, qy = ry - Q[4] * t, qz = rz - Q[5] * t;
        var R = (Q[6] + (Q[7] - Q[6]) * t) + (p.layer + 0.002 * sd.S) * sc, s, dx, dy, dz;
        if (c < 4) { R = Math.min(R, (p.lr[c] - 0.003 * sd.S) * sc); if (c < 2) kk *= sm(-0.35, -0.05, tr); }
        if (Q[8]) { s = Math.sqrt(qx * qx + qy * qy + qz * qz); if (s < 1e-6) continue; dx = qx / s; dy = qy / s; dz = qz / s; }
        else {
          dx = D[k * 8 + c * 2]; dz = D[k * 8 + c * 2 + 1]; dy = DY[k * 4 + c];
          var dd = (dx * Q[3] + dy * Q[4] + dz * Q[5]) / L2; dx -= Q[3] * dd; dy -= Q[4] * dd; dz -= Q[5] * dd;
          var dl = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dl < 1e-6) continue; dx /= dl; dy /= dl; dz /= dl;
          if (BP && c < 4 && BP[c >> 1].w > 0) { _cd.set(dx, dy, dz); towardsBetween(_cd, _cq.set(qx, qy, qz), BP[c >> 1]); dx = _cd.x; dy = _cd.y; dz = _cd.z; }
          s = qx * dx + qy * dy + qz * dz;
          var px2 = qx - dx * s, py2 = qy - dy * s, pz2 = qz - dz * s;
          kk *= 1 - sm(1.3 * R, 2.6 * R, Math.sqrt(px2 * px2 + py2 * py2 + pz2 * pz2));
        }
        if (s < R) { var push = (R - s) * kk; X[o] += dx * push; X[o + 1] += dy * push; X[o + 2] += dz * push; }
      }
      // her body: the cloth may lift off it, never sink in past where the skin carries it
      var ex = X[o] - tf[o], ey = X[o + 1] - tf[o + 1], ez = X[o + 2] - tf[o + 2], sd2 = ex * nW[o] + ey * nW[o + 1] + ez * nW[o + 2], lim = -Sm.inEps[k] * sc;
      if (sd2 < lim) { var pu = lim - sd2; X[o] += nW[o] * pu; X[o + 1] += nW[o + 1] * pu; X[o + 2] += nW[o + 2] * pu; if (last) { Sm.Xp[o] += nW[o] * pu * 0.5; Sm.Xp[o + 1] += nW[o + 1] * pu * 0.5; Sm.Xp[o + 2] += nW[o + 2] * pu * 0.5; } }
    }
  }

  // between her legs (the shader's rule, on the CPU): per pair (thighs, shins) the direction across and how far between
  var _bA = new THREE.Vector3(), _bB = new THREE.Vector3(), _bP = [new THREE.Vector3(), new THREE.Vector3()], _bE = new THREE.Vector3();
  function betweenLegs(x, place, CA, CB) {
    var out = [];
    for (var pr = 0; pr < 2; pr++) {
      for (var sd = 0; sd < 2; sd++) {
        var c = pr * 2 + sd, a = place(c, _bA.set(CA[c].x, CA[c].y, CA[c].z)), ab = place(c, _bB.set(CB[c].x, CB[c].y, CB[c].z)).sub(a);
        var t = clamp(_bE.subVectors(x, a).dot(ab) / Math.max(ab.lengthSq(), 1e-8), 0, 1);
        _bP[sd].copy(a).addScaledVector(ab, t);
      }
      var e = new THREE.Vector3().subVectors(_bP[0], _bP[1]), e2 = e.lengthSq(), w = 0;
      if (CA[pr * 2].w > 0 && CA[pr * 2 + 1].w > 0 && e2 > 1e-8) {
        var se = _bE.subVectors(x, _bP[1]).dot(e) / e2;
        w = sm(-0.15, 0.1, se) * (1 - sm(0.9, 1.15, se)); e.divideScalar(Math.sqrt(e2));
      }
      out.push({ e: e, w: w });
    }
    return out;
  }
  var _qp = new THREE.Vector3();
  function towardsBetween(d, q, B) {
    if (!B || B.w <= 0) return;
    _qp.copy(q).addScaledVector(B.e, -q.dot(B.e)); var ql = _qp.length(); if (ql < 1e-6) return;
    _qp.divideScalar(ql);
    var mx = d.x + (_qp.x - d.x) * B.w, my = d.y + (_qp.y - d.y) * B.w, mz = d.z + (_qp.z - d.z) * B.w, ml = Math.sqrt(mx * mx + my * my + mz * mz);
    if (ml > 1e-3) d.set(mx / ml, my / ml, mz / ml); else d.copy(_qp);
  }

  /* --------------------------------------------------------- for tests */
  // the drawn cloth's points (world), exactly as the shader puts them
  function posed(mesh, out) {
    var g = mesh.geometry, pos = g.attributes.position, n = pos.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    out = out || new Float32Array(n * 3);
    var sk = mesh.skeleton; mesh.updateMatrixWorld(true);
    var bm = sk.bones.map(function (b, k) { return new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[k]); });
    var bind = mesh.bindMatrix, binv = mesh.bindMatrixInverse, U = mesh.material.userData.sareeU, legs = mesh.material.userData.saree && mesh.material.userData.saree.legs;
    var Ms = U ? U.uCapI.value.map(function (b) { return new THREE.Matrix4().multiplyMatrices(binv, bm[b] || bm[0]).multiply(bind); }) : [];
    var I = null; insts.forEach(function (q) { if (q.wrap === mesh || q.rib === mesh) I = q; });
    var on = U ? U.uSimOn.value : 0, data = I && I.sim ? I.sim.data : null, tw = I && I.sim ? I.sim.tw : 0;
    var v = new THREE.Vector3(), acc = new THREE.Vector3(), t = new THREE.Vector3(), as = g.attributes.aSim, al = g.attributes.aLeg, alr = g.attributes.aLegR;
    var a = new THREE.Vector3(), b = new THREE.Vector3(), ab = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (var i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(bind); acc.set(0, 0, 0);
      for (var k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (w > 0) acc.addScaledVector(t.copy(v).applyMatrix4(bm[si.getComponent(i, k)]), w); }
      acc.applyMatrix4(binv);
      if (legs && U) {
        if (on > 0 && data) {
          var sx = as.getX(i), sy = as.getY(i), x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0, x1 = Math.min(tw - 1, x0 + 1), y1 = Math.min(data.length / 4 / tw - 1, y0 + 1);
          for (var c3 = 0; c3 < 3; c3++) {
            var o00 = data[(y0 * tw + x0) * 4 + c3], o10 = data[(y0 * tw + x1) * 4 + c3], o01 = data[(y1 * tw + x0) * 4 + c3], o11 = data[(y1 * tw + x1) * 4 + c3];
            var val = ((o00 * (1 - fx) + o10 * fx) * (1 - fy) + (o01 * (1 - fx) + o11 * fx) * fy) * on;
            if (c3 === 0) acc.x += val; else if (c3 === 1) acc.y += val; else acc.z += val;
          }
        }
        var y0b = U.uLegY.value.y, y1b = U.uLegY.value.x, lk = 1 - sm(y0b, y1b, pos.getY(i));
        var BP = lk > 0 ? betweenLegs(acc, function (c2, A2) { return A2.applyMatrix4(Ms[c2]); }, U.uCapA.value, U.uCapB.value) : null;
        if (lk > 0) for (var c = 0; c < 6; c++) {
          var CA = U.uCapA.value[c], CB = U.uCapB.value[c]; if (CA.w <= 0) continue;
          var M = Ms[c];
          a.set(CA.x, CA.y, CA.z).applyMatrix4(M); b.set(CB.x, CB.y, CB.z).applyMatrix4(M); ab.subVectors(b, a);
          var L2 = Math.max(ab.lengthSq(), 1e-8), tr = tmp.subVectors(acc, a).dot(ab) / L2, tt = clamp(tr, 0, 1);
          q.copy(tmp).addScaledVector(ab, -tt);
          var R = CA.w + (CB.w - CA.w) * tt + as.getZ(i), s, lf = 1;
          if (c < 4) R = Math.min(R, alr.getComponent(i, c) - U.uSoft.value);
          if (c < 2) lf = sm(-0.35, -0.05, tr);
          if (U.uCapM.value[c] > 0.5) { s = q.length(); if (s < 1e-6) continue; d.copy(q).divideScalar(s); }
          else {
            var ndx = (c === 0 || c === 2) ? al.getX(i) : al.getZ(i), ndz = (c === 0 || c === 2) ? al.getY(i) : al.getW(i);
            d.set(ndx, 0, ndz).applyMatrix3(new THREE.Matrix3().setFromMatrix4(M)); d.addScaledVector(ab, -d.dot(ab) / L2);
            var dl = d.length(); if (dl < 1e-6) continue; d.divideScalar(dl);
            towardsBetween(d, q, BP[c >> 1]);
            s = q.dot(d);
            lf *= 1 - sm(1.3 * R, 2.6 * R, tmp.copy(q).addScaledVector(d, -s).length());
          }
          var kS = U.uSoft.value, push = s >= R + kS ? 0 : (s <= R - kS ? R - s : (R + kS - s) * (R + kS - s) / (4 * kS));
          acc.addScaledVector(d, push * lk * lf);
        }
      }
      acc.applyMatrix4(mesh.matrixWorld);
      out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
    }
    return out;
  }
  function instances() { return insts.map(function (I) { return { wrap: I.wrap, rib: I.rib, active: I.active, on: I.sim ? I.sim.onV : 0, dist: I.dist, sim: !!I.sim, steps: I.sim ? I.sim.steps : 0 }; }); }
  // tests: one frame of every saree in view of a camera (no drawing)
  function step(dt, camera) {
    var st = LVS.State.state; camera = camera || st.camera;
    // every scene a saree is drawn in (the city, a studio)
    var scs = [];
    insts.forEach(function (I) { var t = topOf(I.wrap); if (t.isScene && scs.indexOf(t) < 0) scs.push(t); });
    if (!scs.length && st.scene) scs.push(st.scene);
    scs.forEach(function (sc) { lastT.set(sc, performance.now() - (dt || 1 / 60) * 1000); frame(st.renderer, sc, camera); });
  }
  function force(mode) { forced = mode || null; }

  // the scene's hook is put on as soon as there is a scene (the crowd's sarees are copies, never dressed in it)
  (function hookLater(tries) {
    var st = LVS.State && LVS.State.state;
    if (st && st.scene && LVS.GlbCloth && LVS.GlbCloth.onFrame) { LVS.GlbCloth.onFrame(frame, st.scene); return; }
    if (tries < 600) setTimeout(function () { hookLater(tries + 1); }, 1000);
  })(0);

  return { dress: dress, tint: tint, options: options, isSaree: isSaree, isChild: isChild, LISTS: LISTS, DEF: DEF,
    posed: posed, instances: instances, step: step, force: force, _analyse: analyse, _opts: options };
})();
