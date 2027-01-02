/* MODULE 5i: 🥻 SAREE — the Nivi drape on any body (the hero, the cast, the
   city's women, loaded models, bodies split into parts), with cloth that
   moves with her legs.

   How it is worn (built in this order, inside → out):
   - Blouse (choli): her body surface cut to a fitted blouse (js/05b-wardrobe.js
     shellPiece; the cut below, blouseField). Ten styles (STYLES: classic,
     sleeveless, puff, elbow, high neck, halter, boat, full sleeve, princess
     cut, corset), each only a preset of the options, all still adjustable:
     sleeves (sleeveless with straps / cap / short / puff / elbow / ¾ / full),
     neckline (round U / sweetheart / V / boat / square / high collar /
     halter), back (closed / deep U / keyhole with dori ties and latkans /
     backless with strings), cut (fitted with darts / princess seams / corset
     boning). Drawn by its own shader: underbust seam, darts, hooks down the
     front, zari piping at the neck, sleeve ends and hem in the border's
     colour, silk / satin / brocade / cotton / velvet sheen, buti or zari
     motifs. Cropped a band's width under the bust, or long (covered: tucked
     in under the wrap's top, tuckOf).
     🛡 A child's blouse is always the modest one (options(): sleeves, round /
     boat / high neck, closed back, covered; no halter, backless or corset).
   - The wrap: one closed skirt tucked at the waist, close round the hips,
     falling nearly straight to just above the floor (made from her body with
     her legs together, so a wide stance doesn't flare it). Its seam is at the
     back, under the pallu.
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
    palluLen: ["knee", "long"],
    // 🥻 the blouse (choli): sleeves, neckline, back, cut, its own fabric, a motif, its trim
    sleeve: ["none", "cap", "short", "puff", "elbow", "threequarter", "full"],
    neck: ["round", "sweetheart", "v", "boat", "square", "high", "halter"],
    back: ["closed", "deep", "keyhole", "backless"], midriff: ["show", "covered"],
    cut: ["fitted", "princess", "corset"], bfabric: ["auto", "silk", "satin", "brocade", "cotton", "velvet"],
    motif: ["none", "buti", "zari"], trim: ["border", "none"]
  };
  var DEF = { fabric: "silk", pattern: "buti", pallu: "pleated", palluLen: "knee", sleeve: "short", neck: "round", back: "closed",
    midriff: "show", pleats: 7, lowcut: false, color: 0xa3123a, color2: 0xd4a541, color3: null,
    cut: "fitted", bfabric: "auto", motif: "none", trim: "border", blouse: "" };
  /* blouse styles: each sets the options below it (the Fashion Studio's quick picks; the crowd's sarees).
     The individual options can still be changed after. 🛡 A child gets the modest form of any of them (options()). */
  var STYLES = {
    classic: { sleeve: "short", neck: "round", back: "deep", cut: "fitted" },
    sleeveless: { sleeve: "none", neck: "round", back: "keyhole", cut: "fitted" },
    puff: { sleeve: "puff", neck: "sweetheart", back: "closed", cut: "fitted" },
    elbow: { sleeve: "elbow", neck: "round", back: "closed", cut: "fitted" },
    collar: { sleeve: "cap", neck: "high", back: "keyhole", cut: "fitted" },
    halter: { sleeve: "none", neck: "halter", back: "backless", cut: "fitted" },
    boat: { sleeve: "short", neck: "boat", back: "closed", cut: "fitted" },
    full: { sleeve: "full", neck: "round", back: "closed", cut: "fitted" },
    princess: { sleeve: "short", neck: "sweetheart", back: "deep", cut: "princess" },
    corset: { sleeve: "none", neck: "sweetheart", back: "closed", cut: "corset" }
  };
  var STYLE_KEYS = ["sleeve", "neck", "back", "cut"];
  function hexOf(c) { return typeof c === "string" ? parseInt(c.replace("#", ""), 16) : c; }
  // colours: how far apart two are (0..1), and a shade of one
  function rgbOf(c) { return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; }
  function cdist(a, b) { var A = rgbOf(a), B = rgbOf(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / 1.732; }
  function shade(c, f) { var A = rgbOf(c); return (Math.round(Math.min(1, A[0] * f) * 255) << 16) | (Math.round(Math.min(1, A[1] * f) * 255) << 8) | Math.round(Math.min(1, A[2] * f) * 255); }
  function light(c) { var A = rgbOf(c); return 0.3 * A[0] + 0.59 * A[1] + 0.11 * A[2]; }
  // a blouse with no colour of its own: the saree's border (zari) colour if it stands out from the saree, else a deeper shade of the saree
  function blouseColour(o) { return cdist(o.color2, o.color) > 0.18 && light(o.color2) < 0.86 ? o.color2 : shade(o.color, light(o.color) > 0.6 ? 0.55 : 0.68); }
  // its trim (piping, sleeve borders): the border colour, or the saree's own when the blouse is that colour already
  function trimColour(blouse, border, body) {
    if (cdist(blouse, border) > 0.12) return border;
    if (cdist(blouse, body) > 0.12) return body;
    return light(blouse) > 0.5 ? shade(blouse, 0.55) : shade(blouse, 1.6);
  }
  // a piece's options, made safe: 🛡 a child always gets the covered style
  function options(pc, child) {
    pc = pc || {};
    var o = {}, st = STYLES[pc.blouse] || null;
    Object.keys(DEF).forEach(function (k) {
      var v = pc[k];
      if ((v === undefined || v === null || v === "") && st && st[k] !== undefined) v = st[k];
      o[k] = v !== undefined && v !== null && v !== "" ? v : DEF[k];
    });
    if (pc.fabric === "satin") o.fabric = "silk";
    Object.keys(LISTS).forEach(function (k) { if (LISTS[k].indexOf(o[k]) < 0) o[k] = DEF[k]; });
    o.pleats = Math.max(5, Math.min(7, Math.round(+o.pleats || 7)));
    ["color", "color2"].forEach(function (k) { o[k] = hexOf(o[k]); });
    o.color3 = o.color3 === null || o.color3 === undefined ? blouseColour(o) : hexOf(o.color3);
    if (o.bfabric === "auto") o.bfabric = o.fabric === "cotton" ? "cotton" : o.fabric === "chiffon" ? "satin" : "silk";
    o.blouse = STYLES[o.blouse] ? o.blouse : "";
    o.child = !!child;
    if (child) LVS.Children.modestSaree(o);    // 🛡 modest only: closed back, a round, boat or high neck, sleeves, the waist covered, no corset (js/00c-children.js)
    o.trimC = trimColour(o.color3, o.color2, o.color);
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
  // 🛡 who wears it: a child's rig, you playing a child or a child's model, a child living in this body → a child's
  //   saree; a grown-up known to be one in a grown-up's body (js/00c-children.js sareeGrownUp) → a grown-up's; else the shape
  function isChild(rig, body, j, mp) {
    try {
      if (rig && rig._kind && /^(boy|girl|rey|pala|kid|child|baby|toddler)/i.test(String(rig._kind))) return true;
      var st = LVS.State && LVS.State.state, pl = st && st.player, MP = LVS.ModelParts;
      if (pl && pl.rig === rig && MP) {
        if (pl.resident && MP.isChild && MP.isChild(pl.resident)) return true;
        var id = LVS.ModelInfo && LVS.ModelInfo.player ? (LVS.ModelInfo.player() || {}).id : null;
        if (id && MP.childModel && MP.childModel(id, pl.customSrc)) return true;
      }
      if (LVS.Children.rigWornByChild(rig)) return true;          // a child resident in this body, whichever body
      if (LVS.Children.sareeGrownUp(rig)) return false;           // 🥻 a grown-up, in a grown-up's body (js/00c-children.js section 5)
    } catch (e) { /* the proportions decide */ }
    // a child's head is big for her height (adults ~1/8 of it)
    var top = topOfHead(body), H = top - mp.minY;
    return H > 0 && (top - j.neck[1]) / H > 0.165;
  }

  /* ------------------------------------------------------------ the wrap */
  // radius of her hull round the wrap's axis, per angle bin, in a band of heights
  // (shift: her legs as if they hung straight down, however far apart she was made standing)
  function ringHull(body, A, y, half, NA, out, shift, mp) {
    var P = body.geometry.attributes.position, lo = band(A, y - half), hi = band(A, y + half);
    out.fill(0);
    for (var i = lo; i < hi; i++) {
      var q = A.ord[i], dx = P.getX(q) - A.cx, dz = P.getZ(q) - A.cz;
      if (shift && mp.reg[q] === 2) dx -= shift(mp.side[q] > 0 ? 0 : 1, P.getY(q));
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
    // her legs as made (often apart, the feet wider than her hips): the wrap is made round them as if they hung
    // straight, then each side moved out with its own leg (as its skinning does) — so it falls straight once she
    // stands, instead of flaring out like a gown
    var yS = A.crotchY, xlS = legX(A, 0, yS), xrS = legX(A, 1, yS), midS = (xlS + xrS) / 2, widS = Math.max(0.1 * S, xlS - xrS);
    var spread = function (side, yy) { return yy >= yS ? 0 : legX(A, side, yy) - (side ? xrS : xlS); };
    for (k = 0; k <= NRr; k++) {
      var y = yTop - dy * k, R = new Float32Array(NA);
      ringHull(body, A, y, dy * 0.5 + 0.012 * S, NA, R, spread, mp);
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
    // a Nivi saree falls nearly straight: close round her hips and thighs, the hem hardly wider (its pleats open as she walks)
    var F = o.fabric === "chiffon" ? 0.045 : o.fabric === "cotton" ? 0.025 : 0.035, N = o.pleats;
    var kneeY = A.kneeY, waistY = A.waistY, edgeArc = [];
    for (k = 0; k <= NRr; k++) {
      var yk = yTop - dy * k, tY = k / NRr;
      var ease = S * (0.006 + 0.009 * sm(waistY, j.hips[1] - 0.02 * S, yk) + 0.006 * sm(A.crotchY, kneeY, yk) + 0.002 * tY);
      var flare = 1 + F * Math.pow(sm(A.crotchY, yBot, yk), 1.4);
      var rF = sampleRing(rings[k], NA, thC) * flare + ease;
      var half = (S * (0.05 + 0.06 * Math.pow(tY, 0.8))) / Math.max(0.05 * S, rF);     // the pleats' half width (angle)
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
        var sL0 = clamp((x - midS) / widS + 0.5, 0, 1);
        x += spread(0, yk) * sL0 + spread(1, yk) * (1 - sL0);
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

  /* ------------------------------------------------------------ the blouse */
  /* A saree blouse (choli), not a tee: cut from her body surface (js/05b-wardrobe.js shellPiece) by its own
     field, fitted (6 mm off the skin, the chest's hollows bridged), cropped just under the bust with a firm band
     (or long: covered). Sleeves fitted to the arm, each ending in a border band; necklines and backs as below;
     piping at every edge in the saree's border (zari) colour; darts, the line under the bust, princess seams or
     a corset's boning drawn in its shader; hooks down the front; dori ties with latkans at a keyhole, a halter
     or a backless back (small skinned strings, js: buildDori). */
  var SLEEVE_LEN = { none: -1, cap: 0.1, short: 0.2, puff: 0.21, elbow: 0.46, threequarter: 0.72, full: 0.97 };
  var BFAB = { silk: 0, satin: 1, brocade: 2, cotton: 3, velvet: 4 }, BMOT = { none: 0, buti: 1, zari: 2 }, BCUT = { fitted: 0, princess: 1, corset: 2 };
  function smooth01(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  // the measures the cut and the shader share
  function blouseMeasures(o, j, mp, A) {
    var ap = mp.apexL, ub = ap[1] - 0.07, hipsY = j.hips[1];
    // cropped: a band's width under the bust; long: down under the saree's tuck at her waist (not to her hips, where it met the saree)
    var hemY = o.midriff === "covered" ? Math.max(hipsY + 0.02, A.waistY - 0.03 * A.S) : hipsY + 0.02 + (ub - hipsY - 0.02) * 0.88;
    // tucked: its hem goes down under the wrap's top (tuckOf; blouseField's leg points)
    return { ub: ub, hemY: hemY, ap: ap, sl: SLEEVE_LEN[o.sleeve], tuck: hemY < A.waistY + 0.014 * A.S };
  }
  // the cut: > 0 inside the blouse (about metres from its edge), as js/05b-wardrobe.js topField
  function blouseField(o, j, mp, G) {
    var neckY = j.neck[1], neckZ = j.neck[2], ap = G.ap, hemY = G.hemY, shX = Math.abs(j.shL[0]), shY = (j.shL[1] + j.shR[1]) / 2;
    var zSh = (j.shL[2] + j.shR[2]) / 2, neck = o.neck, low = !!o.lowcut && !o.child, sl = G.sl, back = o.back;
    var depth = { round: o.child ? 0 : low ? 0.17 : 0.11, sweetheart: low ? 0.2 : 0.13, v: low ? 0.24 : 0.15, boat: 0.035, square: low ? 0.16 : 0.12, high: 0, halter: 0 }[neck];
    var halter = neck === "halter", high = neck === "high";
    var RX = { round: o.child ? 0.075 : 0.085, sweetheart: 0.085, v: 0.08, boat: 0.15, square: 0.1, high: 0, halter: 0 }[neck], RZ = neck === "boat" ? 0.05 : 0.07;
    var strapHalf = sl < 0 && !halter && !high ? 1 : null;   // sleeveless: a strap over each shoulder, past the neckline
    var yA = ap[1] + 0.02, xOut = (high ? 0.7 : 0.78) * shX;                                  // sleeveless: armholes curving in from under her arms to the shoulder
    var corset = o.cut === "corset", hz = j.hips[2];
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg === 3 || reg === 4 || reg === 5) return -1;
      // her legs: not the blouse; but a few points at the sides of her hips (skinned to her thigh, so mapped as
      // leg) reach up past a long blouse's hem. Cut off at -1 m, the blouse there was discarded nearly up to the next
      // points round: a notch in the hem at each hip, plain above the wrap when her arm swings back as she walks.
      // On a tucked (long) blouse those points are cut as her torso; a cropped one is left as it was
      if (reg === 2 && (!G.tuck || y < hemY - 0.05)) return -1;
      var front = smooth01(-0.02, 0.05, z - neckZ), bk = smooth01(zSh, zSh - 0.04, z);
      var d = y - hemY;
      if (corset) d = y - (hemY - 0.03 * smooth01(hz - 0.02, hz + 0.04, z) * Math.max(0, 1 - Math.abs(x) / 0.1));   // pointed at the centre front
      // the neckline: round her neck on her shoulders (a ring: how far from her neck), dipping at the front and the back
      var u = Math.abs(x) / 0.11, shape;
      if (neck === "v") shape = Math.max(0, 1 - u * 0.95);
      else if (neck === "square") shape = u < 0.95 ? 1 : Math.max(0, 1 - (u - 0.95) * 6);
      else if (neck === "boat") { var ub = Math.abs(x) / 0.15; shape = Math.max(0, 1 - ub * ub * ub * ub); }
      else if (neck === "sweetheart") shape = Math.max(0, 1 - u * u * 0.55) * (0.72 + 0.28 * Math.max(0, 1 - Math.abs(x) / 0.025));
      else shape = Math.max(0, 1 - u * u);
      var lowSides = (neck === "round" && !o.child) || neck === "square";
      var dipF = (neck === "boat" ? 0.032 : 0.047) + depth, dipB = lowSides ? 0.097 : neck === "boat" ? 0.057 : 0.047;
      var cutY = neckY + 0.012 - dipF * front * shape - dipB * (1 - front) * (neck === "boat" ? shape : Math.max(0, 1 - u * u));
      if (high) cutY = neckY + 0.02 - 0.01 * front;                          // a band collar, up her neck
      var neckD = cutY - y;
      if (RX) { var rw = smooth01(neckY - 0.095, neckY - 0.055, y); neckD = Math.min(neckD, ((Math.hypot(x / RX, (z - neckZ) / RZ) - 1) * RX) * rw + (1 - rw)); }
      if (halter) {
        // a front panel narrowing from her bust to a band round her neck; shoulders and arms bare
        var tH = smooth01(ap[1] - 0.02, neckY - 0.03, y), wH = 0.19 * (1 - tH) + 0.05 * tH, fz = smooth01(zSh - 0.01, zSh + 0.04, z);
        var panel = y < ap[1] - 0.02 ? 1 : (wH - Math.abs(x)) * fz - (1 - fz) * 0.05;
        var ring = 0.075 - Math.hypot(x, (z - neckZ) * 0.8);                  // (the band: round her neck only, not out on her shoulders)
        neckD = Math.min(neckY + 0.004 - y, Math.max(panel, Math.min(y - (neckY - 0.032), ring)));
      }
      if (strapHalf !== null) {
        var sxo = Math.abs(x) / shX, co = 0.6, hwo = 0.145;             // (wide enough to hide the skin under it: cut > 0.018)
        neckD = Math.max(neckD, Math.min((hwo - Math.abs(sxo - co)) * shX, neckY + 0.02 - y));
      }
      if (reg === 1 && sl >= 0) {
        // a sleeve (the neckline still cuts it where it reaches her shoulders)
        var L = sl * mp.armLen;
        if (o.sleeve === "cap") L -= 0.9 * Math.max(0, shY - 0.03 - y);       // a cap: shorter under the arm
        return Math.min(L - mp.along[i], y - hemY + 0.5, neckD);
      }
      d = Math.min(d, neckD);
      // the back (🛡 grown-ups only: options() keeps a child's closed)
      if (back === "deep") { var ud = Math.abs(x) / 0.12; d = Math.min(d, (neckY - 0.035 - 0.2 * Math.max(0, 1 - ud * ud)) - y + (1 - bk) * 0.4); }
      else if (back === "keyhole") {
        // a drop-shaped opening under a band at the back of the neck (tied there with a dori)
        var kr = 0.07, ky = (high ? neckY - 0.01 : neckY - 0.035 - 0.014) - kr, kx = 0.048 * (0.75 + 0.25 * smooth01(ky + kr, ky - kr, y));
        var e = Math.hypot(x / kx, (y - ky) / kr);
        d = Math.min(d, (e - 1) * 0.045 + (1 - bk) * 0.4);
      } else if (back === "backless") {
        // a band at the hem rising to the side seams; a tie across the shoulder blades (straps) or her shoulders covered (sleeves)
        var bandTop = hemY + 0.045 + Math.max(0, Math.abs(x) - 0.085) * 2.2, tieY = ap[1] + 0.035;
        var up = halter ? y - (neckY - 0.032) : Math.max(0.0045 - Math.abs(y - tieY), strapHalf !== null ? y - tieY : y - (ap[1] + 0.12));
        d = Math.min(d, Math.max(bandTop - y, up) + (1 - bk) * 0.4);
      }
      if (sl < 0 && !halter && y > yA) {
        var ta = clamp((y - yA) / Math.max(0.05, shY - yA), 0, 1);
        d = Math.min(d, xOut + 0.22 * (1 - ta) * (1 - ta) - Math.abs(x));
        // a backless one: above the tie only its straps at the back
        if (back === "backless" && strapHalf !== null) {
          var sx = Math.abs(x) / shX, c = 0.6, hw = 0.145;
          d = Math.min(d, (hw - Math.abs(sx - c)) * shX + Math.max(0, ap[1] + 0.06 - y) * 2 + (1 - bk) * 0.4);
        }
      }
      // sleeveless: where her arm's skin begins at the shoulder, the same armhole line (not a cut along that seam, which zigzags)
      if (reg === 1 && sl < 0) return Math.min(d, 0.02 - mp.along[i]);
      return d;
    };
  }
  // a puff sleeve: gathered at the shoulder, full over the upper arm, fitted again in its band
  function puffOf(o, mp, G) {
    if (o.sleeve !== "puff") return null;
    var L = G.sl * mp.armLen;
    return function (v) {
      if (mp.reg[v] !== 1) return 0;
      var t = mp.along[v] / L; if (t <= 0 || t >= 0.86) return 0;
      var s = Math.sin(Math.PI * t / 0.86);
      return 0.017 * Math.pow(s, 0.7) * (mp.side[v] > 0 ? 0.75 : 1);      // (a little less on her left, under the pallu)
    };
  }

  /* a blouse whose hem goes down under the wrap's top at her waist (the long, "covered" one; 🛡 a child's always is:
     options()) is tucked in there. Fitted 6 mm off her skin it lay just where the wrap does (her hull + 6 mm), and
     her body poked it through the wrap triangle by triangle: a ragged, zigzag hem over the saree (plain on a child's
     coarser body, slighter on a grown-up's, at her sides and back). Tucked in (drawn in to her skin from a little
     above the wrap's top down), it is under the wrap all round, and the wrap's own straight top edge is the line you
     see. A cropped blouse ends well above the wrap and is left as it was. */
  function tuckOf(o, body, mp, A, G, add) {
    if (!G.tuck) return add;
    var P = body.geometry.attributes.position, S = A.S, y0 = A.waistY + 0.014 * S, y1 = A.waistY - 0.004 * S;
    return function (v) {
      var f = add ? add(v) : 0;
      if (mp.reg[v] === 0 || mp.reg[v] === 2) f -= 0.0075 * smooth01(y0, y1, P.getY(v));   // (her hips' leg points too: blouseField)
      return f;
    };
  }

  var BL_VERT = "attribute float aCut; attribute vec2 aBl; varying float vCut; varying vec3 vRest; varying vec3 vRestN; varying vec2 vBl;\n";
  var BL_FRAG = [
    "varying float vCut; varying vec3 vRest; varying vec3 vRestN; varying vec2 vBl;",
    "uniform vec3 uBCol; uniform vec3 uBTrim; uniform float uBFab; uniform float uBMotif; uniform float uBTrimOn; uniform float uBCut;",
    "uniform float uBUB; uniform float uBHem; uniform vec3 uBAp; uniform float uBSlv;",
    "float bH; vec3 bCol; float bRough; float bMetal; float bSheen;",
    "float bHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float bNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    "float bLine(float d, float w){ float fw = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - fw, w + fw, abs(d)); }",
    // the surface's flat coordinates (front/back: x, y; the sides: z, y)
    "vec2 bUV(vec3 p, vec3 n){ return abs(n.x) > abs(n.z) * 1.4 ? vec2(p.z, p.y) : vec2(p.x, p.y); }",
    // a small four-petal flower per cell (staggered rows), kept in some cells: its coverage
    "float bMot(vec2 q, float cell, float r, float keep){ vec2 c = q / cell; c.x += 0.5 * step(0.5, fract(floor(c.y) * 0.5)); vec2 ci = floor(c); vec2 f = fract(c) - 0.5;",
    "  float d = length(f) * cell; float fw = max(fwidth(d), 1e-5); float on = step(1.0 - keep, bHash(vec3(ci, 5.3)));",
    "  float a = atan(f.y, f.x); float pe = r * (0.6 + 0.4 * cos(a * 4.0));",
    "  float fl = 1.0 - smoothstep(pe - fw, pe + fw, d); float eye = 1.0 - smoothstep(r * 0.25 - fw, r * 0.25 + fw, d);",
    "  return on * clamp(fl - eye * 0.7, 0.0, 1.0) * (1.0 - clamp(fw / r - 0.5, 0.0, 1.0)); }",
    "void blouse(){",
    "  vec3 p = vRest; vec3 n = normalize(vRestN); float arm = vBl.x;",
    "  vec3 col = uBCol; float h = 0.0, rough = 0.5, metal = 0.0, sheen = 0.0;",
    "  float nz = bNoise(p * 140.0); vec2 q = bUV(p, n);",
    // fabric
    "  if (uBFab < 0.5) { h = 0.12 * bNoise(p * 1300.0); rough = 0.46; sheen = 0.28; col *= 0.94 + 0.08 * nz; }",
    "  else if (uBFab < 1.5) { h = 0.04 * bNoise(vec3(p.x * 40.0, p.y * 1100.0, p.z * 40.0)); rough = 0.32; sheen = 0.45; col *= 0.96 + 0.05 * nz; }",
    "  else if (uBFab < 2.5) { float m = bMot(q, 0.016, 0.0055, 1.0); float tw = bNoise(p * 900.0);",
    "    col = mix(col * (0.9 + 0.1 * tw), mix(col, uBTrim, 0.8), m); metal = 0.45 * m; rough = mix(0.45, 0.3, m); h = 0.25 * tw + 0.7 * m; sheen = 0.2; }",
    "  else if (uBFab < 3.5) { float c = bNoise(p * 650.0); h = 0.4 * c; rough = 0.9; col *= 0.9 + 0.12 * c; }",
    "  else { h = 0.08 * bNoise(p * 2000.0); rough = 0.7; col *= 0.8 + 0.06 * nz; sheen = -1.0; }",
    // a motif: buti (scattered flowers) or zari (dense), in the trim's thread
    "  if (uBMotif > 0.5) { float m = uBMotif < 1.5 ? bMot(q, 0.032, 0.0048, 0.6) : bMot(q, 0.018, 0.0036, 0.9);",
    "    col = mix(col, uBTrim, m * 0.92); metal = max(metal, 0.5 * m); rough = mix(rough, 0.3, m); h += 0.6 * m; }",
    // its making: the seam under the bust, darts, princess seams, a corset's boning, the opening down the front with its hooks
    "  float fr = smoothstep(0.15, 0.45, n.z) * (1.0 - arm), fs = smoothstep(-0.25, 0.15, n.z) * (1.0 - arm);",
    "  float ax = abs(p.x), apx = abs(uBAp.x), crop = step(uBHem + 0.008, uBUB);",
    "  float seam = bLine(p.y - uBUB, 0.0008) * fs * crop;",
    "  float dart = fr * step(uBUB, p.y) * step(p.y, uBAp.y - 0.024) * bLine(ax - apx * 0.92 + (p.y - uBUB) * 0.25, 0.0007);",
    "  float sideD = fs * step(apx + 0.03, ax) * step(ax, apx + 0.1) * bLine(p.y - (uBAp.y - 0.012) + (ax - apx - 0.03) * 0.26, 0.0007);",
    "  float prc = 0.0, bone = 0.0;",
    "  if (uBCut > 0.5) { float t = p.y - uBAp.y; float cx = t > 0.0 ? apx + 0.055 * (t / 0.11) * (t / 0.11) : apx - 0.12 * (-t);",
    "    prc = fs * step(p.y, uBAp.y + 0.11) * bLine(ax - cx, 0.0008); dart *= 0.0; }",
    "  if (uBCut > 1.5) { bone = fs * step(p.y, uBAp.y - 0.035) * max(max(bLine(ax - apx * 0.42, 0.0013), bLine(ax - apx * 1.5, 0.0013)), bLine(ax - apx * 1.95, 0.0013)); }",
    "  float cf = fr * step(p.y, uBAp.y + 0.05);",
    "  float plk = bLine(p.x - 0.006, 0.0006) * cf;",
    "  float hk = cf * (1.0 - smoothstep(0.0008, 0.0015, length(vec2(p.x - 0.0025, (fract((p.y - uBHem) / 0.017) - 0.5) * 0.017))));",
    "  float lines = clamp(seam + dart + sideD + prc + plk, 0.0, 1.0);",
    "  col *= 1.0 - 0.24 * lines - 0.12 * bone; h += 0.9 * bone - 0.9 * lines; col = mix(col, uBTrim, hk * 0.5); metal = max(metal, hk * 0.5);",
    // the firm band under the bust (cropped): two rows of stitching; her shape shaded under the bust
    "  float band = (1.0 - arm) * step(p.y, uBUB) * crop;",
    "  col *= 1.0 - 0.05 * band - 0.08 * fr * (1.0 - smoothstep(0.0, 0.028, abs(p.y - uBUB - 0.012)));",
    "  h -= band * 0.6 * (bLine(p.y - (uBUB - 0.007), 0.0005) + bLine(p.y - (uBHem + 0.017), 0.0005));",
    // the trim: piping at every edge, a border band at the sleeve ends and along the hem, in zari
    "  if (uBTrimOn > 0.5) {",
    "    float pip = 1.0 - smoothstep(0.0055, 0.0072, vCut);",
    "    float sb = arm * (1.0 - smoothstep(uBSlv - 0.001, uBSlv + 0.001, vCut));",
    "    float he = (1.0 - arm) * (1.0 - smoothstep(uBHem + 0.011, uBHem + 0.013, p.y)) * step(vCut, 0.03);",
    "    float zt = max(max(pip, sb), he);",
    "    float zw = 0.78 + 0.22 * step(0.5, bNoise(p * 420.0));",
    "    float zl = sb * (bLine(vCut - uBSlv * 0.82, 0.0006) + bLine(vCut - uBSlv * 0.22, 0.0005));",
    "    float zm = sb * bMot(q, 0.009, 0.0027, 1.0);",
    "    vec3 tc = mix(uBTrim * zw, uBTrim * 0.5, clamp(zl + zm * 0.7, 0.0, 1.0));",
    "    col = mix(col, tc, zt); metal = mix(metal, 0.5, zt); rough = mix(rough, 0.32, zt); h = mix(h, 0.4 + zm * 0.6, zt);",
    "    float ridge = bLine(vCut - 0.0064, 0.0006); h -= ridge * 0.8; col *= 1.0 - ridge * 0.25; }",
    "  bCol = col; bH = h; bRough = rough; bMetal = metal; bSheen = sheen; }"].join("\n");
  function blouseMaterial(U) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide });
    m.extensions = { derivatives: true };
    m.userData.sareeBlouseU = U; m.userData.sareeBlouse = true;
    m.onBeforeCompile = function (sh) {
      var V = this.userData.sareeBlouseU || U;
      for (var k in V) sh.uniforms[k] = V[k];
      sh.vertexShader = BL_VERT + sh.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = aCut; vRest = position; vRestN = objectNormal; vBl = aBl;");
      sh.fragmentShader = BL_FRAG + "\n" + sh.fragmentShader
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vCut < 0.0) discard;\nblouse();")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = bCol;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = bRough;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = bMetal;")
        .replace("#include <normal_fragment_begin>", [
          "#include <normal_fragment_begin>",
          "{ vec3 dpx = dFdx(-vViewPosition); vec3 dpy = dFdy(-vViewPosition);",
          "  float hx = dFdx(bH) * 0.0012; float hy = dFdy(bH) * 0.0012;",
          "  vec3 gR1 = cross(dpy, normal); vec3 gR2 = cross(normal, dpx); float gDet = dot(dpx, gR1);",
          "  vec3 grad = sign(gDet) * (hx * gR1 + hy * gR2); normal = normalize(abs(gDet) * normal - grad);",
          "  if (!gl_FrontFacing) diffuseColor.rgb *= 0.55; }"].join("\n"))
        .replace("#include <emissivemap_fragment>", [
          "#include <emissivemap_fragment>",
          // silk and satin: a sheen along the folds; velvet: dark where it faces you, glowing at the edges
          "{ float nv = abs(dot(normal, normalize(vViewPosition)));",
          "  if (bSheen > 0.0) totalEmissiveRadiance += bCol * pow(1.0 - nv, 2.5) * 0.3 * bSheen;",
          "  else if (bSheen < 0.0) totalEmissiveRadiance += uBCol * pow(1.0 - nv, 1.8) * 0.45; }"].join("\n"));
    };
    m.customProgramCacheKey = function () { return "lvs-blouse-1"; };
    return m;
  }
  function blouseUniforms(o, G) {
    return { uBCol: { value: lin(o.color3) }, uBTrim: { value: lin(o.trimC) }, uBFab: { value: BFAB[o.bfabric] }, uBMotif: { value: BMOT[o.motif] },
      uBTrimOn: { value: o.trim === "none" ? 0 : 1 }, uBCut: { value: BCUT[o.cut] }, uBUB: { value: G.ub }, uBHem: { value: G.hemY },
      uBAp: { value: new THREE.Vector3(G.ap[0], G.ap[1], G.ap[2]) }, uBSlv: { value: o.sleeve === "puff" ? 0.016 : o.sleeve === "cap" ? 0.012 : 0.02 } };
  }
  // the crowd: a copy in a person's own colours (body, border, blouse) — js/05b-wardrobe.js tintGarment
  function tintBlouse(m, color, color2, color3) {
    var bc = color3 !== undefined && color3 !== null ? color3 : color, tc = trimColour(hexOf(bc), hexOf(color2 !== undefined && color2 !== null ? color2 : bc), hexOf(color));
    if (m.userData.sareeDori) { var d = m.clone(); d.userData = { sareeDori: true }; d.color.setHex(tc); return d; }
    var U = m.userData.sareeBlouseU; if (!U) return m;
    var V = {};
    for (var k in U) V[k] = { value: U[k].value && U[k].value.clone ? U[k].value.clone() : U[k].value };
    V.uBCol.value = lin(bc); V.uBTrim.value = lin(tc);
    return blouseMaterial(V);
  }

  /* dori: two tie strings with latkans (a bead and a tassel) hanging from a knot at her back: at the top of a
     keyhole, at a halter's neck or across a backless blouse. Small (about 300 points), each part skinned like
     the skin nearest it (so they go with her back), lying just off it, a little to her right (the pallu hangs
     on her left). */
  function buildDori(body, j, mp, o, G, S) {
    if (o.child) return null;
    var y0;
    if (o.neck === "halter") y0 = j.neck[1] - 0.016;
    else if (o.back === "keyhole") y0 = (o.neck === "high" ? j.neck[1] - 0.01 : j.neck[1] - 0.035 - 0.014) + 0.002;
    else if (o.back === "backless") y0 = G.ap[1] + 0.035;
    else return null;
    var P = body.geometry.attributes.position, n = P.count, cell = 0.01, Y0 = y0 - 0.32, NY = 36, NX = 9, X0 = -0.06;
    var back = new Float32Array(NX * NY).fill(1e9);
    for (var i = 0; i < n; i++) {
      if (mp.reg[i] !== 0) continue;
      var cx = Math.floor((P.getX(i) - X0) / cell), cy = Math.floor((P.getY(i) - Y0) / cell);
      if (cx < 0 || cx >= NX || cy < 0 || cy >= NY) continue;
      if (P.getZ(i) < back[cy * NX + cx]) back[cy * NX + cx] = P.getZ(i);
    }
    var zj = j.neck[2];
    var backAt = function (x, y) {
      var cx = clamp(Math.floor((x - X0) / cell), 0, NX - 1), cy = clamp(Math.floor((y - Y0) / cell), 0, NY - 1), best = 1e9;
      for (var r = 0; r < 4 && best > 1e8; r++) for (var oy = -r; oy <= r; oy++) for (var ox = -r; ox <= r; ox++) {
        var qx = cx + ox, qy = cy + oy; if (qx < 0 || qx >= NX || qy < 0 || qy >= NY) continue;
        if (back[qy * NX + qx] < best) best = back[qy * NX + qx];
      }
      return best > 1e8 ? zj - 0.08 : best;
    };
    var near = nearSkin(body, mp, S), pos = [], nrm = [], skI = [], skW = [], idx = [];
    var off = o.back === "backless" && o.neck !== "halter" ? 0.004 : 0.008;      // over bare skin, or over the blouse
    var put = function (x, y, z, nx, ny, nz, W) {
      pos.push(x, y, z); nrm.push(nx, ny, nz);
      for (var q = 0; q < 4; q++) { skI.push(W[q] ? W[q][0] : 0); skW.push(W[q] ? W[q][1] : 0); }
      return pos.length / 3 - 1;
    };
    // a ring of points round a centre (a frame: t along, a/b across)
    var ring = function (c, t, rad, sides, W) {
      var a = [0, 0, 1], b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], bl = Math.hypot(b[0], b[1], b[2]) || 1;
      b = [b[0] / bl, b[1] / bl, b[2] / bl]; a = [t[1] * b[2] - t[2] * b[1], t[2] * b[0] - t[0] * b[2], t[0] * b[1] - t[1] * b[0]];
      var first = pos.length / 3;
      for (var s = 0; s < sides; s++) { var an = s / sides * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an), nx = a[0] * ca + b[0] * sa, ny = a[1] * ca + b[1] * sa, nz = a[2] * ca + b[2] * sa; put(c[0] + nx * rad, c[1] + ny * rad, c[2] + nz * rad, nx, ny, nz, W); }
      return first;
    };
    var join = function (r0, r1, sides) { for (var s = 0; s < sides; s++) { var s1 = (s + 1) % sides; idx.push(r0 + s, r1 + s, r0 + s1, r0 + s1, r1 + s, r1 + s1); } };
    var lathe = function (c, prof, sides, W) {   // a solid of turning, hanging down from c: prof = [[dy, r], ...]
      var prev = -1;
      for (var k = 0; k < prof.length; k++) { var r0 = ring([c[0], c[1] + prof[k][0], c[2]], [0, -1, 0], Math.max(1e-4, prof[k][1]), sides, W); if (prev >= 0) join(prev, r0, sides); prev = r0; }
    };
    var knot = [-0.004, y0, backAt(-0.004, y0) - off - 0.004];
    lathe([knot[0], knot[1] + 0.006, knot[2]], [[0, 0.001], [-0.003, 0.0055], [-0.006, 0.0065], [-0.009, 0.0055], [-0.012, 0.001]], 6, near(knot[0], knot[1], knot[2] + off));
    [[-0.006, 0.17, -0.024], [-0.012, 0.2, -0.042]].forEach(function (st) {
      var NS = 10, prev = -1, end = null, L = st[1];
      for (var k = 0; k <= NS; k++) {
        var f = k / NS, x = knot[0] + st[0] * 0.3 + (st[2] - st[0] * 0.3) * f, y = y0 - 0.006 - L * f, z = backAt(x, y) - off - 0.0018;
        if (k && z > pos[(prev + 1) * 3 - 1] + 0.004) z = pos[(prev + 1) * 3 - 1] + 0.004;   // hangs over a hollow, not into it
        var nx = st[2] - st[0] * 0.3, t = [nx / L, -1, 0], tl = Math.hypot(t[0], t[1]); t = [t[0] / tl, t[1] / tl, 0];
        var r0 = ring([x, y, z], t, 0.0018, 4, near(x, y, z + off));
        if (prev >= 0) join(prev, r0, 4); prev = r0; end = [x, y, z];
      }
      // its latkan: a bead, then a tassel flaring out
      var W = near(end[0], end[1], end[2] + off), c = [end[0], end[1] - 0.002, end[2] - 0.004];
      lathe(c, [[0, 0.0015], [-0.004, 0.0055], [-0.008, 0.0062], [-0.012, 0.0045], [-0.014, 0.002], [-0.018, 0.0035], [-0.032, 0.0075], [-0.036, 0.0072], [-0.037, 0.0005]], 7, W);
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skW, 4));
    g.setIndex(idx);
    return g;
  }
  function doriMaterial(o) {
    var m = new THREE.MeshStandardMaterial({ color: o.trimC, roughness: 0.42, metalness: 0.35 });
    m.userData.sareeDori = true;
    return m;
  }
  // the blouse on her: its cut piece, its look, its dori
  function blouse(rig, body, j, mp, o, pc, hideArr, W, made, S) {
    var A = analyse(body, j, mp), G = blouseMeasures(o, j, mp, A);
    var bl = { kind: "top", style: "plain", sleeve: G.sl, hem: 0.88, fit: 0.006, color: o.color3, color2: o.trimC, fabric: "satin", even: true, drape: pc.loose ? 0.003 : 0, _item: pc._item, fitAdd: tuckOf(o, body, mp, A, G, puffOf(o, mp, G)) };
    var mb = W.shellPiece(rig, body, j, mp, bl, blouseField(o, j, mp, G), hideArr ? { arr: hideArr } : null);
    if (!mb) return;
    // per point: on an arm, and how far along it
    var n = mb.geometry.attributes.position.count, ab = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) { var sv = mp.reg[i] === 1 && mp.along[i] > 0.03; ab[i * 2] = sv ? 1 : 0; ab[i * 2 + 1] = sv ? mp.along[i] / mp.armLen : 0; }   // (its sleeve border: not up on her shoulder)
    mb.geometry.setAttribute("aBl", new THREE.BufferAttribute(ab, 2));
    var old = mb.material; mb.material = blouseMaterial(blouseUniforms(o, G)); old.dispose();
    mb.userData.sareeRole = "blouse"; made.push(mb);
    var dg = buildDori(body, j, mp, o, G, S);
    if (dg) { var md = W.addCloth(rig, body, dg, doriMaterial(o)); md.castShadow = false; md.userData.sareeRole = "dori"; made.push(md); }
  }

  /* -------------------------------------------------------------- dress */
  // W: js/05b-wardrobe.js's own tools (shellPiece, topField, addCloth)
  function dress(rig, body, j, mp, pc, hideArr, W) { var g = dressing(rig, body, j, mp, pc, hideArr, W), q; do q = g.next(); while (!q.done); return q.value; }
  // the same a part at a time, for whoever is dressed in the middle of play (js/06d-population.js templateSoon)
  function* dressing(rig, body, j, mp, pc, hideArr, W) {
    var A = analyse(body, j, mp), child = isChild(rig, body, j, mp), o = options(pc, child), S = A.S;
    rig._sareeChild = child;
    var made = [];
    // 1. the blouse
    blouse(rig, body, j, mp, o, pc, hideArr, W, made, S);
    yield;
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
    yield;
    // 3. the pallu: down her back from her left shoulder, and across her front up to it
    var RB = buildRibbon(body, j, mp, A, o, WR);
    var mr = W.addCloth(rig, body, RB.geo, sareeMaterial(pieceUniforms(o, A, legU, "ribbon"), true, sheer));
    mr.userData.sareeRole = "ribbon"; made.push(mr);
    yield;
    var BD = buildBand(body, j, mp, A, o, RB); if (W.lift && pc.loose) W.lift(body.geometry, j, mp, BD.geo, 0.003, A.waistY - 0.02);      // (over the blouse, not in it)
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
    rig._sareeOn = true;          // she stands with her feet under her hips (js/08-animator.js stanceIn): the saree falls straight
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
      free: new Float32Array(N), lo: new Float32Array(N), hang: new Float32Array(N), hb: new Uint8Array(N), inEps: new Float32Array(N), nO: new Float32Array(N * 3), started: false, acc: 0 };
    var S = sd.S;
    P.forEach(function (p, k) {
      if (p.L.role === "wrap") {
        Sim.free[k] = Math.pow(clamp((sd.waistY - p.y) / Math.max(0.02, sd.waistY - sd.crotchY), 0, 1), 1.3);
        Sim.lo[k] = sm(sd.crotchY, sd.kneeY, p.y);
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
        var L = rest[e] * sc, mx = L * (1.03 + 0.06 * (fa < fb ? fa : fb) * Sm.lo[a]), tgt = d > mx ? mx : d < L * 0.55 ? L * 0.55 : d; if (tgt === d) continue;   // (low on a close-falling wrap the weave gives a little round a stride)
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

  return { dress: dress, dressing: dressing, tint: tint, options: options, isSaree: isSaree, isChild: isChild, LISTS: LISTS, DEF: DEF,
    STYLES: STYLES, STYLE_KEYS: STYLE_KEYS, tintBlouse: tintBlouse,
    posed: posed, instances: instances, step: step, force: force, _analyse: analyse, _opts: options };
})();
