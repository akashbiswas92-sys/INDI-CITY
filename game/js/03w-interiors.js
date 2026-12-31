/* =========================================================================
   LVS.Interiors — 🚪 inside every building of the real places (03u-bharat.js)
   Every building has a door you can reach, rooms on every storey, stairs up
   to the roof (8 + 8 steps and a half landing a storey) and, from four
   storeys, a lift. The plan (door, stairwell, lift, rooms) comes with the
   map data, checked there for a way through (tools/bharat/build.py).
   - The inside is built as you come within a few metres and dropped after.
   - All by height, not by storey number: walls carry a y range, and the
     floor under you is the highest one not above your knees, so the roof,
     the stairs, the lift and the next roof along all just work.
   Cars and residents still meet a solid building.
   A plan's frame: u along the front, v inwards; F(u, v) → [x, z].
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Interiors = (function () {
  var st = null, lamp = null, live = [], last = null, mats = null, hud = null, hudKey = "", tick = 0, DW = 0.6, DH = 2.25;
  function frame(x, z, a) { var c = Math.cos(a), s = Math.sin(a), F = function (u, v) { return [x - s * u + c * v, z + c * u + s * v]; }; F.inv = function (px, pz) { var dx = px - x, dz = pz - z; return [-s * dx + c * dz, c * dx + s * dz]; }; return F; }
  function has(P, x, z) { var r = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; }
  function dist(P, x, z) { var b = 1e18; for (var i = 0, j = P.length - 1; i < P.length; j = i++) b = Math.min(b, segD(P[j][0], P[j][1], P[i][0], P[i][1], x, z).d2); return Math.sqrt(b); }
  function segD(ax, az, bx, bz, x, z) { var dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = ax + dx * t, ez = az + dz * t; return { x: ex, z: ez, d2: (x - ex) * (x - ex) + (z - ez) * (z - ez) }; }

  /* rec: { rings (world [x, z]), base, fl, fh, top, doors: [{x, z, nx, nz, k}], shaft, lift, parts, kind, shop, street(x, z), ringAt(k)?, roof?, extra? }  */
  function ringOf(R, k) { return R.ringAt ? R.ringAt(k) : R.rings[0]; }
  function inRec(R, k, x, z) { if (!has(ringOf(R, k), x, z)) return false; for (var i = 1; i < R.rings.length; i++) if (has(R.rings[i], x, z)) return false; return true; }
  function wall(R, ax, az, bx, bz, y0, y1, t) { var w = { ax: ax, az: az, bx: bx, bz: bz, y0: y0, y1: y1, t: t || 0.06, on: true }; R.walls.push(w); return w; }
  function homes(R) { return !!LVS.FlatDraw && LVS.FlatDraw.is(R); }      // flats, drawn by js/03wc-flatdraw.js
  function plan(R) {                              // the walls you meet, once
    if (R.walls) return; R.walls = []; R.veils = null; if (R.solve) return; var rings, k, W = function (F, u0, v0, u1, v1, y0, y1, t) { var a = F(u0, v0), b = F(u1, v1); return wall(R, a[0], a[1], b[0], b[1], y0, y1, t); };
    for (k = 0; k < (R.ringAt ? R.fl : 1); k++) {
      rings = [ringOf(R, k)].concat(R.rings.slice(1));
      var y0 = k ? R.base + k * R.fh : R.base - 4, y1 = R.ringAt ? R.base + (k + 1) * R.fh + 0.8 : R.top + (R.par === undefined ? 0.8 : R.par);
      rings.forEach(function (P) { for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; cut(R, a, b, k).forEach(function (q) { wall(R, q[0], q[1], q[2], q[3], q[4] === null ? y0 : R.base + (q[5] || 0) * R.fh + DH, y1); }); } });
    }
    var fd = homes(R); R.parts.forEach(function (q) { if (!fd) wall(R, q[0], q[1], q[2], q[3], R.base - 0.2, R.top - 0.3); else if (R.shop) wall(R, q[0], q[1], q[2], q[3], R.base - 0.2, R.base + R.fh - 0.3); });
    if (R.shaft) {
      var s = R.shaft, F = s.F = frame(s.x, s.z, s.a), h = s.w / 2, e = R.top + 2.3, run = s.run = s.l - 1; W(F, -h, 0, -h, s.l, R.base - 1, e); W(F, h, 0, h, s.l, R.base - 1, e); W(F, -h, s.l, h, s.l, R.base - 1, e);
      W(F, 0, 0, 0, run, R.base - 1, e, 0.04); W(F, 0, 0, h, 0, R.base - 1, R.base + 2.5, 0.04); W(F, -h, 0, 0, 0, R.top, e, 0.04);
    }
    if (R.lift) {
      var L = R.lift; F = L.F = frame(L.x, L.z, L.a); e = R.top - 0.2; W(F, -0.9, 0, -0.9, 1.8, R.base - 1, e); W(F, 0.9, 0, 0.9, 1.8, R.base - 1, e); W(F, -0.9, 1.8, 0.9, 1.8, R.base - 1, e); W(F, -0.9, 0, -0.56, 0, R.base - 1, e); W(F, 0.56, 0, 0.9, 0, R.base - 1, e);
      L.gates = []; for (k = 0; k < R.fl; k++) L.gates.push(W(F, -0.56, 0, 0.56, 0, R.base + k * R.fh - 0.1, R.base + (k + 1) * R.fh - 0.4, 0.04)); if (L.y === undefined) { L.y = R.base; L.at = 0; L.to = 0; } gates(R);
    }
    if (R.extra) R.extra(function (a, b, c, d, y0, y1, t) { return wall(R, a, b, c, d, y0, y1, t); });
  }
  // a front from a to b on storey k, less its doorways: [ax, az, bx, bz, null] a stretch, [.., 1] a lintel
  function cut(R, a, b, k) {
    var l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [], ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, D = [], s0 = 0;
    R.doors.concat(R.links || []).forEach(function (d) { if ((d.k || 0) !== k && R.ringAt) return; var s = (d.x - a[0]) * ux + (d.z - a[1]) * uz, o = Math.abs((d.x - a[0]) * uz - (d.z - a[1]) * ux); if (o < (d.reach || 0.12) && s > DW - 0.1 && s < l - DW + 0.1) D.push([s, d.k || 0, d.w || DW]); }); D.sort(function (p, q) { return p[0] - q[0]; });
    function seg(s1, s2, t, dk) { if (s2 - s1 > 0.02) out.push([a[0] + ux * s1, a[1] + uz * s1, a[0] + ux * s2, a[1] + uz * s2, t, dk, s1, s2]); }
    D.forEach(function (d) { seg(s0, d[0] - d[2], null); seg(d[0] - d[2], d[0] + d[2], 1, d[1]); s0 = d[0] + d[2]; }); seg(s0, l, null); return out;
  }
  function gates(R) { var L = R.lift; L.gates.forEach(function (g, k) { g.on = !(L.at === k && L.to === k); if (L.doors) L.doors[k].visible = g.on; }); }

  /* ---------------- standing and bumping ---------------- */
  function groundIn(R, x, z, yh) {
    if (yh === undefined || yh === null) yh = R.base; var lim = yh + 1.3, best = null, k, q;
    function c(y) { if (y <= lim && (best === null || y > best)) best = y; }
    if (R.shaft) { q = R.shaft.F.inv(x, z); var s = R.shaft; if (Math.abs(q[0]) <= s.w / 2 && q[1] >= 0 && q[1] <= s.l) { c(R.base); for (k = 0; k < R.fl; k++) { var y = R.base + k * R.fh, t = q[1] / s.run; c(t >= 1 ? y + R.fh / 2 : q[0] < 0 ? y + Math.ceil(t * 8) / 8 * R.fh / 2 : y + R.fh / 2 + Math.ceil((1 - t) * 8) / 8 * R.fh / 2); } return best === null ? R.base : best; } }
    if (R.lift && yh < R.top - 0.5) { q = R.lift.F.inv(x, z); if (Math.abs(q[0]) <= 0.9 && q[1] >= 0 && q[1] <= 1.8) return R.lift.y <= lim + 0.3 ? R.lift.y : R.base; }
    for (k = R.fl; k >= 0; k--) if (R.base + k * R.fh <= lim && (k === R.fl && R.roof ? has(R.roof, x, z) : inRec(R, Math.max(0, k - 1), x, z))) return R.base + k * R.fh;
    return null;
  }
  function stepAt(R, x, z, yh) { var s = R.steps; if (!s) return null; var q = s.F.inv(x, z), i = Math.floor(q[1] / s.t) + 1; if (Math.abs(q[0]) > (s.w || 0.8) || i < 1 || i >= s.n) return null; var y = R.base - i * s.rise; return yh === undefined || yh === null || y <= yh + 1.3 ? y : null; }      // the steps to its door
  function ground(x, z, yh) { var b = null; for (var i = 0; i < live.length; i++) { var R = live[i], g = R.ground ? R.ground(x, z, yh) : groundIn(R, x, z, yh); if (g === null) g = stepAt(R, x, z, yh); if (g !== null && (b === null || g > b)) b = g; } return b; }
  function cross(w, x0, z0, x1, z1) { var dx = x1 - x0, dz = z1 - z0, ex = w.bx - w.ax, ez = w.bz - w.az, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) return -1; var t = ((w.ax - x0) * ez - (w.az - z0) * ex) / d, u = ((w.ax - x0) * dz - (w.az - z0) * dx) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; }
  var NO = [];                                    // (a big building hands over only the walls near you: R.near)
  function resolve(x, z, r, y) {
    var hit = false, i, k, w, t, m, L;
    if (last && Math.hypot(x - last.x, z - last.z) < 1.5) for (i = 0; i < live.length; i++) for (m = 0; m < 2; m++) for (L = m ? live[i].near ? live[i].near(x, z, y) : NO : live[i].walls || NO, k = 0; k < L.length; k++) {      // never through a wall in one long step
      w = L[k]; if (!w.on || y > w.y1 - 0.05 || y + 1.5 < w.y0) continue; t = cross(w, last.x, last.z, x, z); if (t >= 0) { t = Math.max(0, t - 0.05); x = last.x + (x - last.x) * t; z = last.z + (z - last.z) * t; hit = true; }
    }
    for (var pass = 0; pass < 3; pass++) { var mv = false; for (i = 0; i < live.length; i++) {
      if (live[i].solve) { var sv = live[i].solve(x, z, r, y); if (sv) { x = sv.x; z = sv.z; hit = true; } }
      for (m = 0; m < 2; m++) for (L = m ? live[i].near ? live[i].near(x, z, y) : NO : live[i].walls || NO, k = 0; k < L.length; k++) { w = L[k]; if (!w.on || y > w.y1 - 0.05 || y + 1.5 < w.y0) continue; var n = segD(w.ax, w.az, w.bx, w.bz, x, z), R = r + w.t; if (n.d2 < R * R - 1e-6 && n.d2 > 1e-10) { var d = Math.sqrt(n.d2); x = n.x + (x - n.x) / d * R; z = n.z + (z - n.z) / d * R; mv = hit = true; } }
    } if (!mv) break; }
    return { x: x, z: z, hit: hit };
  }
  function along(R, x0, y0, z0, x1, z1) { var L = R.walls || NO; if (!R.near) return L; for (var n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5), i = 0; i <= n; i++) L = L.concat(R.near(x0 + (x1 - x0) * i / (n || 1), z0 + (z1 - z0) * i / (n || 1), y0)); return L; }
  // how far along a line of sight a camera can go (0..1)
  function clear(x0, y0, z0, x1, y1, z1) { var b = 1; for (var i = 0; i < live.length; i++) along(live[i], x0, y0, z0, x1, z1).forEach(function (w) { if (!w.on || w.low) return; var t = cross(w, x0, z0, x1, z1); if (t >= 0 && t < b) { var y = y0 + (y1 - y0) * t; if (y > w.y0 && y < w.y1) b = t; } }); for (i = 0; i < live.length; i++) (live[i].veils || NO).forEach(function (w) { if (!w.by.on) return; var t = cross(w, x0, z0, x1, z1), y = y0 + (y1 - y0) * t; if (t >= 0 && t < b && y > w.y0 && y < w.y1) b = t; }); return b; }      // (veils: the sides of tall things in shops, js/03zb-daily.js)
  // where you look on from: the resident you watch in a real place (js/06dd-locals.js), else you yourself
  function eye() { return LVS.Bharat && LVS.Bharat.eye ? LVS.Bharat.eye() : st.player; }
  function where() { var p = eye(); for (var i = 0; i < live.length; i++) { var R = live[i]; if (!R.fl || p.y > R.top - 0.6 || p.y < R.base - 0.7) continue; if (inRec(R, Math.max(0, Math.min(R.fl - 1, Math.floor((p.y - R.base + 0.3) / R.fh))), p.x, p.z)) return R; } return null; }

  /* ---------------- building the inside ---------------- */
  function B() { return { p: [], n: [], c: [], u: [], i: [] }; }
  function face(b, P, n, c, uv) { var o = b.p.length / 3; P.forEach(function (q, i) { b.p.push(q[0], q[1], q[2]); b.n.push(n[0], n[1], n[2]); b.c.push(c.r, c.g, c.b); b.u.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0); }); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  function box(b, F, u0, u1, y0, y1, v0, v1, c) {
    var q = [F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], o = F(0, 0), U = F(1, 0), V = F(0, 1), un = [U[0] - o[0], 0, U[1] - o[1]], vn = [V[0] - o[0], 0, V[1] - o[1]], neg = function (a) { return [-a[0], 0, -a[2]]; };
    function s(i, j, n) { face(b, [[q[i][0], y0, q[i][1]], [q[j][0], y0, q[j][1]], [q[j][0], y1, q[j][1]], [q[i][0], y1, q[i][1]]], n, c); }
    s(0, 1, neg(vn)); s(1, 2, un); s(2, 3, vn); s(3, 0, neg(un)); face(b, q.map(function (a) { return [a[0], y1, a[1]]; }), [0, 1, 0], c); face(b, q.map(function (a) { return [a[0], y0, a[1]]; }), [0, -1, 0], c);
  }
  function slab(b, ring, holes, y, n, c, ts) {
    var V = function (q) { return new THREE.Vector2(q[0], q[1]); }, o = ring.map(V), hs = holes.map(function (h) { return h.map(V); }); if (THREE.ShapeUtils.area(o) < 0) o.reverse(); hs.forEach(function (h) { if (THREE.ShapeUtils.area(h) > 0) h.reverse(); });
    var T = THREE.ShapeUtils.triangulateShape(o, hs), all = o.concat.apply(o, hs), s = b.p.length / 3; all.forEach(function (q) { b.p.push(q.x, y, q.y); b.n.push(0, n, 0); b.c.push(c.r, c.g, c.b); b.u.push(q.x / ts, q.y / ts); }); T.forEach(function (t) { b.i.push(s + t[0], s + t[1], s + t[2]); });
  }
  function mesh(b, m, G, ox, oz) { if (!b.i.length) return null; var g = new THREE.BufferGeometry(); for (var i = 0; i < b.p.length; i += 3) { b.p[i] -= ox; b.p[i + 2] -= oz; } g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); if (m === mats.plain || m === mats.shop_plain) LVS.Surface.byColour(g); var o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noEdit = true; G.add(o); return o; }
  function setup() {
    var tl = new THREE.TextureLoader(), T = function (u) { var t = tl.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, S = function (o) { o.vertexColors = true; o.side = THREE.DoubleSide; o.roughness = o.roughness || 0.85; return new THREE.MeshStandardMaterial(o); };
    mats = { plain: LVS.Surface.dress(S({ color: 0x8c8c8c })), tiles: S({ map: T("assets/city/tiles_diff.jpg"), color: 0x9a9a9a, roughness: 0.55 }), terrazzo: S({ map: T("assets/city/terrazzo_diff.jpg"), color: 0x9a9a9a, roughness: 0.5 }), wood: S({ map: T("assets/city/wood_diff.jpg") }), light: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
    lamp = new THREE.PointLight(0xffe2b8, 0, 13, 1.6); lamp.name = "room-lamp"; st.scene.add(lamp);
    // the same walls and floors where a shop's lamps burn all day: their warm light is painted in (a shade of each thing's own colour), it costs no lamp
    ["plain", "tiles", "terrazzo"].forEach(function (k) { var o = mats[k], m = o.clone(), f = o.onBeforeCompile, q = o.customProgramCacheKey(); m.emissive = new THREE.Color(0xffc27a); m.emissiveIntensity = 0.42; m.onBeforeCompile = function (s, r) { if (f) f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;"); }; m.customProgramCacheKey = function () { return q + "|shop"; }; if (k !== "plain") { m.color.setHex(0xa89880); m.envMapIntensity = 0.3; } mats["shop_" + k] = m; });      // (nor does the sky lie blue on their floor)
    [mats.shop_tiles, mats.shop_terrazzo, mats.tiles, mats.terrazzo, mats.wood].forEach(function (m) { LVS.Gloss.add(m, "floor"); });
    // on High the room's lamp throws shadows too (drawn only while you are inside)
    lamp.shadow.mapSize.set(512, 512); lamp.shadow.camera.near = 0.1; lamp.shadow.camera.far = 13; lamp.shadow.bias = -0.004; lamp.shadow.normalBias = 0.03; lamp.shadow.autoUpdate = false; function q(l) { lamp.castShadow = l === "high"; } q(LVS.Quality.effective()); LVS.Quality.onChange(q);
  }
  function C(h) { return new THREE.Color(h); }
  function rng(s) { s = Math.max(1, s | 0); return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  // a piece of wall with the storey's real windows left out of it, each in a wooden frame with a sill (R.win, set by js/03ya-fronts.js)
  function pierce(b, F, inn, y, yb, yt, v0, v1, W, col, wood) {
    var v = v0, d0 = inn * (wood ? 0.02 : 0.003), d1 = inn * (wood ? 0.07 : 0.008); W.forEach(function (w) {      // (no wood: a home, whose own walls and window frames stand before this)
      var a = Math.max(w.c - w.w / 2, v), c = Math.min(w.c + w.w / 2, v1), lo = y + w.y0, hi = y + w.y1; if (c - a < 0.1) return; if (a > v) box(b, F, d0, d1, yb, yt, v, a, col); v = c;
      if (w.shut) { box(b, F, d0, d1, yb, yt, a, c, col); if (wood) box(b, F, inn * 0.06, inn * 0.1, lo, hi, a, c, wood); return; }
      box(b, F, d0, d1, yb, lo, a, c, col); box(b, F, d0, d1, hi, yt, a, c, col); if (!wood) return; box(b, F, inn * 0.01, inn * 0.14, lo - 0.05, lo, a - 0.05, c + 0.05, wood); box(b, F, inn * 0.03, inn * 0.1, hi, hi + 0.06, a - 0.05, c + 0.05, wood); [a, c].forEach(function (e, i) { box(b, F, inn * 0.03, inn * 0.1, lo, hi, e - (i ? 0 : 0.05), e + (i ? 0.05 : 0), wood); }); box(b, F, inn * 0.035, inn * 0.06, lo, hi, (a + c) / 2 - 0.02, (a + c) / 2 + 0.02, wood);
    });
    if (v1 > v) box(b, F, d0, d1, yb, yt, v, v1, col);
  }
  // a window of the walls whose fronts are painted (no R.win): a wooden frame with two leaves, a fanlight and a sill, bars on the ground floor. The glass goes to P: the flats' own (js/03wc-flatdraw.js), with the street in it
  function casement(b, P, F, inn, y, c, wood, bars, g) {
    function X(u0, u1, y0, y1, v0, v1, k) { box(b, F, Math.min(inn * u0, inn * u1), Math.max(inn * u0, inn * u1), y + y0, y + y1, c + v0, c + v1, k || wood); }
    X(0.05, 0.125, 0.92, 2.18, -0.62, -0.55); X(0.05, 0.125, 0.92, 2.18, 0.55, 0.62); X(0.05, 0.125, 2.11, 2.18, -0.55, 0.55); X(0.05, 0.2, 0.88, 0.93, -0.68, 0.68); X(0.05, 0.115, 0.93, 2.11, -0.03, 0.03); X(0.05, 0.11, 1.76, 1.8, -0.55, 0.55); if (bars) for (var i = 0; i < 6; i++) X(0.078, 0.09, 0.93, 1.76, -0.462 + i * 0.185 - 0.006, -0.462 + i * 0.185 + 0.006, bars);
    var p = F(inn * 0.074, c - 0.55), q = F(inn * 0.074, c + 0.55), o = F(inn * 1.074, c - 0.55); P.push({ a: p, b: q, y0: y + 0.92, y1: y + 2.12, n: [o[0] - p[0], o[1] - p[1]], g: g });
  }
  function open(R) {
    plan(R); live.push(R); if (R.leaf) R.leaf(false); if (R.with) R.with().forEach(function (q) { if (live.indexOf(q) < 0) open(q); }); if (R.glaze) R.glaze(true); if (!R.fl || R.group) return;
    R.pr = []; var sells = LVS.ShopGoods && LVS.ShopGoods.trade(R), G = R.group = new THREE.Group(), ox = R.rings[0][0][0], oz = R.rings[0][0][1], b = B(), fl = B(), panes = [], lit = B(), rnd = rng(Math.abs(ox * 73 + oz * 179)), walls = R.temple ? C({ temple: 0xe6cfa6, church: 0xf2ead8, mosque: 0xf4f3ee, gurudwara: 0xf7f5f0 }[R.temple.faith]) : C((sells ? [0xf5e4bf, 0xe9e6c6, 0xf4dcc0, 0xd9e6d6, 0xf3dda4] : [0xf1e9d8, 0xe3eadf, 0xf3e0cf, 0xdfe6ee, 0xf0e6b8])[rnd() * 5 | 0]), white = C(0xf4f1ea), stone = C(0xcfc7b8), dark = C(0x4a4038), wood = C(0x7a5232), dado = C([0x8fae9a, 0xb98a5a, 0x7f9fae, 0xc4a05a, 0xa8705c][Math.round(Math.abs(ox + oz)) % 5]), k, i;
    var F0 = R.shaft && [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(function (q) { return R.shaft.F(q[0] * R.shaft.w / 2, q[1] * R.shaft.l); }), L0 = R.lift && [[-0.9, 0], [0.9, 0], [0.9, 1.8], [-0.9, 1.8]].map(function (q) { return R.lift.F(q[0], q[1]); }), holes = R.rings.slice(1);
    for (k = 0; k < (R.inside ? 0 : R.fl); k++) {      // (R.inside: its halls and rooms are built elsewhere, js/03zg-taj.js)
      var y = R.base + k * R.fh, yt = y + R.fh - 0.16, ring = ringOf(R, k), below = k ? ringOf(R, k - 1) : ring, h1 = holes.concat(k && F0 ? [F0] : [], k && L0 ? [L0] : []), h2 = holes.concat(F0 ? [F0] : [], L0 && k < R.fl - 1 ? [L0] : []);
      slab(fl, below, h1, y, 1, C(sells ? 0xf2cc9c : k ? 0xffffff : 0xe8e2d6), 1.6); slab(b, ring, h2, yt, -1, white, 1);
      var fd = LVS.FlatDraw && LVS.FlatDraw.at(R, k); [ring].concat(holes).forEach(function (P) { for (i = 0; i < P.length; i++) { var a = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.05) continue; var F = frame(a[0], a[1], Math.atan2(q[1] - a[1], q[0] - a[0]) + (0)), inn = has(ring, F(-0.1, l / 2)[0], F(-0.1, l / 2)[1]) !== (P !== ring) ? -1 : 1; if (P !== ring) inn = has(P, F(0.1, l / 2)[0], F(0.1, l / 2)[1]) ? -1 : 1;
        var seen = R.win ? R.win(k, a, q, l) : null; cut(R, a, q, k).forEach(function (s) { if (s[4] !== null && (s[5] || 0) !== k) s = s.slice(0, 4).concat([null, 0, s[6], s[7]]); if (seen) pierce(b, F, inn, y, s[4] === null ? y : y + DH, yt, s[6], s[7], seen, walls, fd ? null : wood); else box(b, F, inn * (fd ? 0.003 : 0.02), inn * (fd ? 0.008 : 0.07), s[4] === null ? y : y + DH, yt, s[6], s[7], walls); });
        // a shop's walls: oil paint to the height of a hand, a line above it, a skirting
        if (sells && !fd && !seen && !k) cut(R, a, q, k).forEach(function (s) { if (s[4] !== null || s[7] - s[6] < 0.1) return; [[0.1, 0.9, dado, 0.074], [0.9, 0.925, wood, 0.08], [0, 0.1, dark, 0.082]].forEach(function (e) { box(b, F, Math.min(inn * 0.06, inn * e[3]), Math.max(inn * 0.06, inn * e[3]), y + e[0], y + e[1], s[6], s[7], e[2]); }); });
        if (fd) continue; var n = Math.round(l / 3.2), dHere = R.doors.some(function (d) { return (d.k || 0) === k && segD(a[0], a[1], q[0], q[1], d.x, d.z).d2 < 0.02; });
        if (!seen && !(R.shop && k === 0) && R.kind !== 2 && !R.temple) for (var w = 0; w < n; w++) { var c0 = (w + 0.5) * l / n; if (dHere && R.doors.some(function (d) { var e = F(0, c0); return Math.hypot(e[0] - d.x, e[1] - d.z) < 1.5; })) continue; casement(b, panes, F, inn, y, c0, wood, k ? null : dark, R.base - 0.15); }
      } });
      if (fd) continue; R.parts.forEach(function (q) { var F = frame(q[0], q[1], Math.atan2(q[3] - q[1], q[2] - q[0])), l = Math.hypot(q[2] - q[0], q[3] - q[1]); box(b, F, -0.06, 0.06, y, yt, 0.08, l - 0.08, walls); });      // (its ends stop short of the front, or they show outside as thin light lines)
      if (!(R.use && LVS.Daily.furnish(R, k, kit(R, k, y, ring)))) furnish(R, k, y, ring, b, rnd);
      if (R.temple) hall(R, k, y, ring);
      // ceiling lights (lamps and chandeliers light the houses of worship)
      if (R.temple) continue;
      var bx = [1e9, -1e9, 1e9, -1e9]; ring.forEach(function (q) { bx[0] = Math.min(bx[0], q[0]); bx[1] = Math.max(bx[1], q[0]); bx[2] = Math.min(bx[2], q[1]); bx[3] = Math.max(bx[3], q[1]); });
      var nx = Math.max(1, Math.round((bx[1] - bx[0]) / 6)), nz = Math.max(1, Math.round((bx[3] - bx[2]) / 6)); for (i = 0; i < nx * nz; i++) { var lx = bx[0] + (i % nx + 0.5) * (bx[1] - bx[0]) / nx, lz = bx[2] + ((i / nx | 0) + 0.5) * (bx[3] - bx[2]) / nz; if (inRec(R, k, lx, lz) && !(F0 && has(F0, lx, lz)) && !(L0 && has(L0, lx, lz))) box(lit, frame(lx, lz, 0), -0.3, 0.3, yt - 0.05, yt - 0.01, -0.06, 0.06, C(0xfff3d6)); }
    }
    if (R.shaft) {
      var s = R.shaft, S = s.F, h = s.w / 2; for (k = 0; k < R.fl; k++) { y = R.base + k * R.fh; var st8 = R.fh / 16, tr = s.run / 8; for (i = 0; i < 8; i++) { var ya = y + (i + 1) * st8, yb = y + R.fh / 2 + (i + 1) * st8; box(b, S, -h, -0.04, ya - st8 - 0.12, ya, i * tr, (i + 1) * tr, stone); box(b, S, 0.04, h, yb - st8 - 0.12, yb, s.run - (i + 1) * tr, s.run - i * tr, stone); } box(b, S, -h, h, y + R.fh / 2 - 0.16, y + R.fh / 2, s.run, s.l, stone);
        box(b, S, -0.04, 0.04, y, y + R.fh, 0, s.run, walls); face(lit, [[-0.25, 0.2], [0.25, 0.2], [0.25, 0.5], [-0.25, 0.5]].map(function (q) { var e = S(q[0], s.l - 0.03); return [e[0], y + R.fh / 2 + 1.9 + q[1], e[1]]; }), [0, 1, 0], C(0xfff3d6)); }
      [[-h - 0.05, -h, 0, s.l], [h, h + 0.05, 0, s.l], [-h, h, s.l, s.l + 0.05]].forEach(function (q) { box(b, S, q[0], q[1], R.base, R.top, q[2], q[3], walls); }); box(b, S, 0.04, h, R.base, R.base + 2.4, -0.03, 0.03, walls);
    }
    if (R.lift) {
      var L = R.lift, Q = L.F, met = C(R.inside ? 0xb48a44 : 0x9aa0a6); [[-0.95, -0.9, 0, 1.8], [0.9, 0.95, 0, 1.8], [-0.95, 0.95, 1.8, 1.85], [-0.95, -0.56, -0.04, 0], [0.56, 0.95, -0.04, 0]].forEach(function (q) { box(b, Q, q[0], q[1], R.base, R.top - 0.17, q[2], q[3], q[2] < 0 ? met : walls); }); L.doors = [];
      for (k = 0; k < R.fl; k++) { y = R.base + k * R.fh; box(b, Q, -0.56, 0.56, y + 2.2, y + R.fh, -0.04, 0, met); var gb = B(); box(gb, Q, -0.56, -0.005, y, y + 2.2, -0.03, 0.01, met); box(gb, Q, 0.005, 0.56, y, y + 2.2, -0.03, 0.01, met); L.doors.push(mesh(gb, mats.plain, G, ox, oz)); box(lit, Q, 0.68, 0.76, y + 1.15, y + 1.3, -0.06, -0.04, C(0xffb14a)); }
      var cb = B(), cl = B(), oak = C(0xb08a5c); box(cb, Q, -0.86, 0.86, -0.1, 0, 0.03, 1.76, dark); box(cb, Q, -0.86, -0.82, 0, 2.3, 0.03, 1.76, oak); box(cb, Q, 0.82, 0.86, 0, 2.3, 0.03, 1.76, oak); box(cb, Q, -0.86, 0.86, 0, 2.3, 1.72, 1.76, oak); box(cb, Q, -0.86, 0.86, 2.3, 2.36, 0.03, 1.76, white); box(cl, Q, -0.35, 0.35, 2.27, 2.29, 0.6, 1.2, C(0xfff3d6)); L.car = new THREE.Group(); mesh(cb, mats.plain, L.car, ox, oz); mesh(cl, mats.light, L.car, ox, oz); L.car.position.y = L.y; G.add(L.car); gates(R);
    }
    R.doors.forEach(function (d) { if (d.glass) return; var F = frame(d.x, d.z, Math.atan2(-d.nz, -d.nx)), y = R.base + (d.k || 0) * R.fh; box(b, F, -DW, -DW + 0.05, y, y + 2.2, 0.08, 1.1, wood); });      // the door, standing open
    if (R.pr.length) G.add(LVS.Daily.models(R.pr)); mesh(b, sells ? mats.shop_plain : mats.plain, G, ox, oz).castShadow = true; mesh(fl, R.kind === 1 ? mats.terrazzo : (sells ? [mats.shop_terrazzo, mats.shop_tiles, mats.shop_terrazzo] : [mats.tiles, mats.terrazzo, mats.wood])[rnd() * 3 | 0], G, ox, oz); if (panes.length && LVS.FlatDraw) G.add(LVS.FlatDraw.panes(panes, ox, oz)); mesh(lit, mats.light, G, ox, oz); G.position.set(ox, 0, oz); G.name = "inside"; st.scene.add(G); if (homes(R)) LVS.FlatDraw.opened(R);
  }
  function far(R, x, z, m) {                      // clear of the stairs, the lift, the door and the room openings
    if (R.shaft) { var q = R.shaft.F.inv(x, z), s = R.shaft; if (Math.abs(q[0]) < s.w / 2 + m && q[1] > -m - 0.9 && q[1] < s.l + m) return false; } if (R.lift) { q = R.lift.F.inv(x, z); if (Math.abs(q[0]) < 0.9 + m && q[1] > -m - 1 && q[1] < 1.8 + m) return false; }
    if (R.doors.some(function (d) { return Math.hypot(d.x - x, d.z - z) < 2.1; })) return false; return !R.parts.some(function (p) { return segD(p[0], p[1], p[2], p[3], x, z).d2 < 1.9; });
  }
  // against the walls only, and only where there's still a walkway in front
  function furnish(R, k, y, ring, b, rnd) {
    if (R.kind === 1 || R.kind === 2 || R.bare) return; var set = [], n = 0, shop = R.shop && k === 0;
    for (var t = 0; t < 40 && n < 14; t++) {
      var i = rnd() * ring.length | 0, a = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 2.6) continue;
      var F = frame(a[0], a[1], Math.atan2(q[1] - a[1], q[0] - a[0])), sg = has(ring, F(0.1, l / 2)[0], F(0.1, l / 2)[1]) ? 1 : -1, v = 1.2 + rnd() * (l - 2.4), c = F(sg * 0.55, v), w = F(sg * 1.75, v);
      if (!inRec(R, k, w[0], w[1]) || dist(ring, w[0], w[1]) < 0.75 || dist(ring, c[0], c[1]) < 0.4 || !far(R, c[0], c[1], 1) || set.some(function (e) { return Math.hypot(e[0] - c[0], e[1] - c[1]) < 2.6; })) continue;
      n++; set.push(c); var kind = shop ? (rnd() < 0.75 ? 0 : 1) : 2 + (rnd() * 5 | 0), len = 0.9, dp = 0.45, ht = 1, TW = own(R, k, n, FURN[kind], c, y), F1 = F; if (TW) F = moved(F1, c, TW); var X = !TW ? function () {} : function (u0, u1, y0, y1, v0, v1, col) { box(b, F, Math.min(sg * u0, sg * u1), Math.max(sg * u0, sg * u1), y + TW.dy + y0 * TW.s, y + TW.dy + y1 * TW.s, v + v0, v + v1, C(col)); }, j, m;
      var md = TW && kind > 2 && LVS.Civic.propNow("sofa") && function (q, u, h, w, k, turn) { var e = F(sg * u, v + w), f = F(sg * (u + 1), v + w); R.pr.push([q, new THREE.Matrix4().makeRotationY(Math.atan2(f[0] - e[0], f[1] - e[1]) + (turn || 0)).scale(new THREE.Vector3(1, 1, 1).multiplyScalar((k || 1) * TW.s)).setPosition(e[0] - R.rings[0][0][0], y + TW.dy + h * TW.s, e[1] - R.rings[0][0][1])]); };
      if (md && kind === 3) md("sofa", 0.55, 0, 0);
      else if (md && kind === 4) { md("sideboard", 0.42, 0, 0); md("plant", 0.42, 1.18, 0.3, 0.5); md("clock", 0.12, 2, 0); len = 0.65; dp = 0.3; }
      else if (md && kind === 5) { md("stove", 0.45, 0, -0.62); md("pot", 0.45, 0.905, -0.72); X(0.1, 0.65, 0, 0.86, -0.3, 0.95, 0x8a6a48); X(0.08, 0.68, 0.86, 0.9, -0.3, 0.95, 0xd8d2c4); md("microwave", 0.38, 0.9, 0.5); X(0.12, 0.5, 1.5, 2.1, -0.95, 0.95, 0x8a6a48); }
      else if (md && kind === 6) { md("coffee", 0.45, 0, 0, 1, Math.PI / 2); md("tv", 0.45, 0.39, 0); }
      else if (kind === 0) { ht = 2; X(0.1, 0.5, 0, 0.06, -0.9, 0.9, 0x6b4a2c); X(0.1, 0.13, 0, 2, -0.9, 0.9, 0x6b4a2c); for (j = 0; j < 4; j++) { X(0.1, 0.5, 0.45 + j * 0.48, 0.49 + j * 0.48, -0.9, 0.9, 0x7d5836); for (m = 0; m < 6; m++) X(0.18, 0.42, (j ? 0.01 + j * 0.48 : 0.06), (j ? 0.01 + j * 0.48 : 0.06) + 0.2 + rnd() * 0.18, -0.85 + m * 0.29, -0.62 + m * 0.29, new THREE.Color().setHSL(rnd(), 0.6, 0.5)); } }
      else if (kind === 1) { X(0.4, 0.9, 0, 0.95, -0.9, 0.9, 0x8a6a48); X(0.36, 0.94, 0.95, 1, -0.94, 0.94, 0xd8d2c4); dp = 0.3; }
      else if (kind === 2) { X(0.12, 1.08, 0.15, 0.42, -0.95, 0.95, 0x6b4a2c); X(0.14, 1.06, 0.42, 0.58, -0.93, 0.93, 0xe9e4d8); X(0.13, 1.07, 0.56, 0.6, -0.4, 0.94, [0x9c3f4c, 0x39687f, 0xb98432][rnd() * 3 | 0]); X(0.3, 0.9, 0.58, 0.7, -0.9, -0.55, 0xffffff); X(0.12, 1.08, 0.15, 0.95, -1, -0.95, 0x5a3c22); ht = 0.6; }
      else if (kind === 3) { var sc = [0x5a6f8a, 0x8a5a48, 0x5e7a56][rnd() * 3 | 0]; X(0.12, 0.9, 0.08, 0.42, -0.9, 0.9, sc); X(0.12, 0.32, 0.42, 0.85, -0.9, 0.9, sc); X(0.12, 0.9, 0.42, 0.62, -0.95, -0.8, sc); X(0.12, 0.9, 0.42, 0.62, 0.8, 0.95, sc); }
      else if (kind === 4) { ht = 2; X(0.1, 0.65, 0, 2, -0.65, 0.65, 0x6f4a2b); X(0.65, 0.67, 0.08, 1.92, -0.62, -0.01, 0x86603a); X(0.65, 0.67, 0.08, 1.92, 0.01, 0.62, 0x86603a); len = 0.65; dp = 0.3; }
      else if (kind === 5) { X(0.1, 0.65, 0, 0.86, -0.95, 0.95, 0xb8a88e); X(0.08, 0.68, 0.86, 0.9, -0.95, 0.95, 0x3c3f42); X(0.2, 0.55, 0.9, 0.98, -0.5, 0.05, 0x9aa0a4); X(0.15, 0.6, 1.5, 2.1, -0.95, 0.95, 0xa8794e); }
      else { X(0.2, 0.9, 0.7, 0.75, -0.7, 0.7, 0x86603a); [[0.24, -0.66], [0.82, -0.66], [0.24, 0.6], [0.82, 0.6]].forEach(function (e) { X(e[0], e[0] + 0.05, 0, 0.7, e[1], e[1] + 0.06, 0x6b4a2c); }); X(0.14, 0.17, 1.1, 1.65, -0.45, 0.45, 0x15181c); }
      var e0 = F(sg * 0.5, v - len + dp), e1 = F(sg * 0.5, v + len - dp); if (TW) wall(R, e0[0], e0[1], e1[0], e1[1], y - 0.2, y + TW.dy + ht * TW.s, dp * TW.s);
    }
  }
  // each piece of a room is an object of its own (js/03zc-objects.js): its id, and where you've moved it to (null: hidden)
  var FURN = ["Shelf of goods", "Counter", "Bed", "Sofa", "Wardrobe", "Kitchen counter", "Table and television"];
  function own(R, k, n, name, c, y) { var id = R.id + ":" + k + ":f" + n, t = LVS.Objects.tweak(id, c[0], c[1], 0); (R.objs || (R.objs = [])).push({ id: id, name: name + (R.name ? " · " + R.name : ""), cat: "room", x: t ? t.x : c[0], z: t ? t.z : c[1], x0: c[0], z0: c[1], y: y, r: 0.9, h: 1.4, how: "room", R: R }); return t; }
  function moved(F, c, t) { var a = Math.cos(t.yaw) * t.s, e = Math.sin(t.yaw) * t.s; return function (u, v) { var q = F(u, v), x = q[0] - c[0], z = q[1] - c[1]; return [t.x + x * a + z * e, t.z - x * e + z * a]; }; }
  /* what a floor offers those who furnish it (js/03zb-daily.js, js/03z-sacred.js) */
  function kit(R, k, y, ring) {
    var d = R.doors[0], G = R.group, ox = R.rings[0][0][0], oz = R.rings[0][0][1], ok = function (x, z, m) { return inRec(R, k, x, z) && dist(ring, x, z) > m && !R.rings.slice(1).some(function (h) { return dist(h, x, z) < m; }) && far(R, x, z, 0.75); };
    return { ring: ring, y: y, h: R.fh - 0.16, ox: ox, oz: oz, ok: ok, wall: function (a, b, c, e, y0, y1, t) { return wall(R, a, b, c, e, y0, y1, t); }, add: function (o) { G.add(o); },
      slots: function (len) { var L = []; for (var i = 0; i < ring.length; i++) { var a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((l - 0.3) / len); if (n < 1) continue; var ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz, nz = ux; if (!has(ring, (a[0] + b[0]) / 2 + nx * 0.15, (a[1] + b[1]) / 2 + nz * 0.15)) { nx = -nx; nz = -nz; } for (var j = 0; j < n; j++) { var s = (j + 0.5) * l / n; L.push({ x: a[0] + ux * s + nx * 0.13, z: a[1] + uz * s + nz * 0.13, ry: Math.atan2(nx, nz) }); } } L.forEach(function (q) { q.d = Math.hypot(q.x - d.x, q.z - d.z); }); L.sort(function (p, q) { return p.d - q.d; }); return L.filter(function (q) { return ok(q.x + Math.sin(q.ry) * 0.9, q.z + Math.cos(q.ry) * 0.9, 0.35); }); },
      grid: function (gx, gz) { var L = [], ry = Math.atan2(d.nx, d.nz); for (var v = 2.6; v < 40; v += gz) for (var u = -20; u <= 20; u++) { var x = d.x - d.nx * v - d.nz * (u + 0.5) * gx, z = d.z - d.nz * v + d.nx * (u + 0.5) * gx; if (Math.abs(u + 0.5) * gx > 0.8 && ok(x, z, 1.25)) L.push([x, z, ry]); } return L; },
      far: function () { var b = [d.x - d.nx, d.z - d.nz], t, w = 0; for (t = 1; t < 40; t += 0.1) { var x = d.x - d.nx * t, z = d.z - d.nz * t; if (!inRec(R, k, x, z)) break; b = [x, z]; } while (w < 4 && inRec(R, k, b[0] + d.nx * 0.3 + d.nz * w, b[1] + d.nz * 0.3 - d.nx * w) && inRec(R, k, b[0] + d.nx * 0.3 - d.nz * w, b[1] + d.nz * 0.3 + d.nx * w)) w += 0.2; return { x: b[0], z: b[1], ry: Math.atan2(d.nx, d.nz), w: Math.max(1.6, w * 2 - 0.3) }; },
      reach: function (to) { return reach(R, k, y, to); } };
  }
  // can you still walk from the door to the stairs and the lift?
  function reach(R, k, y, to) {                   // (to: other spots; which of them can be walked to?)
    var T = []; if (!k) T.push([R.doors[0].x - R.doors[0].nx * 0.7, R.doors[0].z - R.doors[0].nz * 0.7]); if (R.shaft) T.push(R.shaft.F(-R.shaft.w / 4, -0.62)); if (R.lift) T.push(R.lift.F(0, -0.62)); if (to) { if (!T.length) return to.map(function () { return true; }); T.length = 1; } else if (T.length < 2) return true;
    var g = to ? 0.12 : 0.3, W = R.walls.filter(function (w) { return w.on && w.y0 < y + 1.4 && w.y1 > y + 0.1; }), bx = [1e9, 1e9, -1e9, -1e9]; ringOf(R, k).forEach(function (q) { bx[0] = Math.min(bx[0], q[0]); bx[1] = Math.min(bx[1], q[1]); bx[2] = Math.max(bx[2], q[0]); bx[3] = Math.max(bx[3], q[1]); }); var nx = Math.ceil((bx[2] - bx[0]) / g) + 1, nz = Math.ceil((bx[3] - bx[1]) / g) + 1, S = new Uint8Array(nx * nz);
    W.forEach(function (w) { var r = w.t + (to ? 0.32 : 0.36), i0 = Math.max(0, Math.floor((Math.min(w.ax, w.bx) - r - bx[0]) / g)), i1 = Math.min(nx - 1, Math.ceil((Math.max(w.ax, w.bx) + r - bx[0]) / g)), j0 = Math.max(0, Math.floor((Math.min(w.az, w.bz) - r - bx[1]) / g)), j1 = Math.min(nz - 1, Math.ceil((Math.max(w.az, w.bz) + r - bx[1]) / g)); for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) if (segD(w.ax, w.az, w.bx, w.bz, bx[0] + i * g, bx[1] + j * g).d2 < r * r) S[j * nx + i] = 1; });
    function cell(q) { var i = Math.round((q[0] - bx[0]) / g), j = Math.round((q[1] - bx[1]) / g), b = -1, m = to ? 5 : 2, bd = m * m * 2 + 1; for (var a = -m; a <= m; a++) for (var c = -m; c <= m; c++) { var x = i + a, z = j + c; if (x >= 0 && z >= 0 && x < nx && z < nz && !S[z * nx + x] && a * a + c * c < bd) { bd = a * a + c * c; b = z * nx + x; } } return b; }
    var s = cell(T[0]), Q = [s]; if (s < 0) return to ? to.map(function () { return false; }) : false; S[s] = 2; while (Q.length) { var c = Q.pop(), x = c % nx; [x > 0 ? c - 1 : -1, x < nx - 1 ? c + 1 : -1, c - nx, c + nx].forEach(function (e) { if (e >= 0 && e < S.length && !S[e]) { S[e] = 2; Q.push(e); } }); }
    return to ? to.map(there) : T.slice(1).every(there); function there(q) { var i = Math.round((q[0] - bx[0]) / g), j = Math.round((q[1] - bx[1]) / g); for (var a = -2; a <= 2; a++) for (var c = -2; c <= 2; c++) if (S[(j + c) * nx + i + a] === 2) return true; return false; }
  }
  /* a hall of worship: from the altar (far from the door, or in the middle) towards the door; fitted out by js/03z-sacred.js */
  function hall(R, k, y, ring) {
    var K = kit(R, k, y, ring), d = R.doors[0], best = null, m, t, q; if (R.temple.mid) { q = R.temple.mid; best = [q[0], q[1], (d.x - q[0]) * d.nx + (d.z - q[1]) * d.nz]; }
    else [1.2, 0.75].forEach(function (mg) { if (best && best[2] >= 1.9) return; for (t = 0.4; t < 30; t += 0.1) { q = [d.x - d.nx * t, d.z - d.nz * t]; if (!inRec(R, k, q[0], q[1])) break; if (dist(ring, q[0], q[1]) > mg && far0(R, q[0], q[1], 1.1)) best = [q[0], q[1], t]; } });
    if (!best || best[2] < 1.9) return; var ry = Math.atan2(d.nx, d.nz), c = Math.cos(ry), s = Math.sin(ry), G = new THREE.Group(), W = function (x, z) { return [best[0] + x * c + z * s, best[1] - x * s + z * c]; }, L = function (x, z) { x -= best[0]; z -= best[1]; return [x * c - z * s, x * s + z * c]; }, Q = R.temple.q, qb = null, Qd = Q;
    if (Q && R.temple.faith === "mosque") {        // the wall towards Mecca: straight ahead of the rows
      for (var i = 0; i < ring.length; i++) { var a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3) continue; var nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (has(ring, mx + nx * 0.1, mz + nz * 0.1)) { nx = -nx; nz = -nz; } var al = nx * Q[0] + nz * Q[1]; if (al < 0.78 || R.doors.some(function (e) { return segD(a[0], a[1], b[0], b[1], e.x, e.z).d2 < 0.1; })) continue; var w = al * 10 + l; if (!qb || w > qb.w) { q = L(mx - nx * 0.12, mz - nz * 0.12); qb = { w: w, x: q[0], z: q[1], ry: Math.atan2(-nx, -nz) - ry }; Qd = [nx, nz]; } }
    }
    LVS.Sacred.furnish(R, { id: R.id + ":" + k, ry: ry, up: k > 0, y: y, h: R.fh - 0.16, L: best[2], back: dist(ring, best[0], best[1]), qibla: qb, toWorld: W, wall: K.wall, add: function (o) { G.add(o); },
      ok: function (x, z, mg) { var p = W(x, z); return inRec(R, k, p[0], p[1]) && dist(ring, p[0], p[1]) > mg && far0(R, p[0], p[1], 0.8) && !R.doors.some(function (e) { return Math.hypot(e.x - p[0], e.z - p[1]) < 1.7; }); }, dist: function (x, z) { var p = W(x, z); return inRec(R, k, p[0], p[1]) ? dist(ring, p[0], p[1]) : 0; },
      walls: function (gap, fn) { var n = 0; K.slots(gap).forEach(function (e) { var p = L(e.x - Math.sin(e.ry) * 0.06, e.z - Math.cos(e.ry) * 0.06); if (qb && Math.hypot(p[0] - qb.x, p[1] - qb.z) < 3.2 || Math.hypot(p[0], p[1]) < 1.5) return; fn(p[0], p[1], e.ry - ry, n++); }); },
      carpet: function (mt, rep) { var ho = R.shaft ? [[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(function (e) { return R.shaft.F(e[0] * R.shaft.w / 2, e[1] * R.shaft.l); })] : [], f = B(); slab(f, ring, R.rings.slice(1).concat(ho), y + 0.012, 1, C(0xffffff), 1); if (rep) { for (var i = 0; i < f.p.length / 3; i++) { var X = f.p[i * 3], Z = f.p[i * 3 + 2]; f.u[i * 2] = (X * -Qd[1] + Z * Qd[0]) / rep; f.u[i * 2 + 1] = (X * Qd[0] + Z * Qd[1]) / rep; } } var o = mesh(f, mt, R.group, R.rings[0][0][0], R.rings[0][0][1]); if (o) o.receiveShadow = true; } });
    G.position.set(best[0] - R.rings[0][0][0], y, best[1] - R.rings[0][0][1]); G.rotation.y = ry; R.group.add(G); if (!k) R.altar = [W(0, 1.4)[0], W(0, 1.4)[1], y];
  }
  function far0(R, x, z, m) { if (!R.shaft) return true; var q = R.shaft.F.inv(x, z), s = R.shaft; return !(Math.abs(q[0]) < s.w / 2 + m && q[1] > -m - 0.9 && q[1] < s.l + m); }
  function close(R) { var i = live.indexOf(R); if (i >= 0) live.splice(i, 1); if (R.leaf) R.leaf(true); if (R.glaze) R.glaze(false); if (R.fd) LVS.FlatDraw.closed(R); if (R.group) { st.scene.remove(R.group); R.group.traverse(function (o) { if (o.userData.shared) o.dispose(); else if (o.geometry) o.geometry.dispose(); }); R.group = null; } R.walls = R.hots = R.objs = R.posts = R.staffAt = R.altar = null; if (R.lift) R.lift.doors = R.lift.car = null; }

  /* ---------------- each frame ---------------- */
  function show(key, html, fn) { if (!hud) { hud = document.createElement("div"); hud.id = "lift-hud"; hud.style.cssText = "position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:2100;display:none;gap:6px;flex-wrap:wrap;justify-content:center;max-width:min(320px,70vw);padding:8px;border-radius:16px;background:rgba(18,16,28,.88);color:#fff;font:600 14px system-ui"; document.body.appendChild(hud); } if (key === hudKey) return; hudKey = key; hud.style.display = key ? "flex" : "none"; hud.innerHTML = html || ""; if (key) Array.prototype.forEach.call(hud.querySelectorAll("button"), function (b) { b.style.cssText = "min-width:44px;min-height:44px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.3);background:#3a3358;color:#fff;font:700 15px system-ui;cursor:pointer"; b.onclick = function (e) { e.stopPropagation(); fn(+b.dataset.f); hudKey = "?"; }; }); }
  function call(R, k) { R.lift.to = Math.max(0, Math.min(R.fl - 1, k)); gates(R); }
  function update(dt, recs) {
    var p = st.player, e = eye(), x = e.inVehicle ? 1e9 : e.x, z = e.z, me = e !== p && !p.inVehicle;      // (watching somebody: the house you stand in yourself stays open too, or you would fall through its floor)
    function gone(q, x, z) { return dist(q.rings[0], x, z) > 14 && !has(q.rings[0], x, z) && !(q.roof && has(q.roof, x, z)); }
    if ((tick -= dt) < 0) { tick = 0.15; live.slice().forEach(function (R) { if (recs.indexOf(R) < 0 || (R.with ? R.with() : [R]).every(function (q) { return gone(q, x, z) && !(me && !gone(q, p.x, p.z)); })) close(R); }); var c = []; recs.forEach(function (R) { if (live.indexOf(R) >= 0) return; var b = R.box; if (x < b[0] - 8 || x > b[1] + 8 || z < b[2] - 8 || z > b[3] + 8) return; var d = has(R.rings[0], x, z) ? 0 : dist(R.rings[0], x, z); if (d < 8) c.push([d, R]); }); c.sort(function (a, b) { return a[0] - b[0]; }); c.slice(0, 2).forEach(function (q, i) { if (!i || q[0] < 3) open(q[1]); }); }
    last = { x: p.x, z: p.z }; if (LVS.FlatDraw) LVS.FlatDraw.update(dt, live, recs);
    var ui = "", R, k; for (var i = 0; i < live.length; i++) { R = live[i]; var L = R.lift; if (!L || !L.F) continue;
      var ty = R.base + L.to * R.fh; if (Math.abs(L.y - ty) > 0.001) { L.y += Math.sign(ty - L.y) * Math.min(Math.abs(ty - L.y), (R.fl > 7 ? 3.2 : 2) * dt); L.at = -1; } else if (L.at !== L.to) { if (LVS.FlatDraw && !LVS.FlatDraw.ready(R, L.to) && (L.late = (L.late || 0) + dt) < 6) continue; L.late = 0; L.at = L.to; gates(R); if (LVS.Audio && LVS.Audio.click) LVS.Audio.click(); } if (L.car) L.car.position.y = L.y;
      if (p.y > R.top - 0.5 || p.inVehicle || e !== p) continue; var q = L.F.inv(p.x, p.z), f = Math.round((p.y - R.base) / R.fh);
      if (Math.abs(q[0]) < 0.9 && q[1] > 0.05 && q[1] < 1.8 && Math.abs(p.y - L.y) < 1) { ui = "in" + recs.indexOf(R) + (L.at >= 0 ? L.at : "m"); var h = ""; for (k = R.fl - 1; k >= 0; k--) h += "<button data-f='" + k + "'" + (k === L.at ? " disabled" : "") + ">" + (k ? k : "G") + "</button>"; show(ui, L.at < 0 ? "<span>🛗 Moving…</span>" : h, call.bind(null, R)); }
      else if (Math.abs(q[0]) < 1.3 && q[1] > -1.7 && q[1] <= 0 && L.at !== f && Math.abs(p.y - R.base - f * R.fh) < 0.6) { ui = "call" + recs.indexOf(R) + f + (L.to === f); show(ui, L.to === f ? "<span>🛗 Lift coming…</span>" : "<button data-f='" + f + "'>🛗 Call the lift</button>", call.bind(null, R)); }
    }
    if (!ui) show("");
    var W = where(), n = LVS.Climate ? LVS.Climate.night() : 0; lamp.intensity = W ? W.trade ? 5 + 5 * n : 3 + 7 * n : 0; if (W) lamp.color.setHex(W.trade ? 0xffd298 : 0xffe2b8);      /* (a shop keeps its lamps lit all day) */ if (W && lamp.castShadow) lamp.shadow.needsUpdate = true; if (W) lamp.position.set(e.x, Math.min(e.y + 2.5, W.top - 0.3), e.z);
  }
  return { init: function (s) { st = s; setup(); if (LVS.FlatDraw) LVS.FlatDraw.init(s); }, update: update, ground: ground, groundIn: groundIn, resolve: resolve, clear: clear, where: where, cut: cut, frame: frame, has: has, dist: dist, call: call, live: function () { return live; }, open: function (R) { if (live.indexOf(R) < 0) open(R); }, reset: function () { live.slice().forEach(close); show(""); }, redo: function (R) { if (live.indexOf(R) >= 0) { close(R); open(R); } }, isLive: function (R) { return live.indexOf(R) >= 0; }, note: function () { last = { x: st.player.x, z: st.player.z }; }, DH: DH, DW: DW };
})();
