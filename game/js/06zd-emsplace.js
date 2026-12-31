/* =========================================================================
   LVS.EmsPlace — 🚑 the 108 ambulance in the real places: which roads it
   comes by, how it drives them, how the crew goes on foot, and the crew
   Used by js/06zc-emergency.js only, which has the call itself (the same
   ambulance, stretcher and handling as at home). Nothing here knows which
   place it is in: the roads are the lanes js/03zd-citylife.js made of its map.
   - A stop is the point of a lane nearest to them from which the stretcher can
     get there on foot. The way to it is searched backwards along the lanes, as
     far as a point out of your sight; the way out leads off the map, and it is
     gone as soon as nobody can see it.
   - It runs along its lane as on a rail, the front wheels on the line and the
     rear ones drawn along, and moves over to pass what stands in the way.
     The others know of it by A.ems and make way (js/03zd-citylife.js).
   - On foot: a grid round walls and parked cars; farther than that the
     footpaths of js/06dc-localsnav.js.
     plan(k) → Q, think(Q) → "wait" | way | null    a candidate a call (a frame)
     start(C, way), drive(C, dt) → "" | "there" | "gone" | "stuck"      off(C) → there is a way out
     foot(ax, az, bx, bz) → [{ x, z }] | null       crew() → [R, R] | null (not dressed yet)
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.EmsPlace = (function () {
  var D = null, CREW = null, O = {}, O2 = {}, F1 = {}, F2 = {}, F3 = {}, AX = 1.75, WB = 3.3, HL = 2.75, HW = 1, BOX = [];
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function st() { return LVS.State.state; }
  function kit() { return LVS.CityLife.kit; }
  function A() { var a = LVS.CityLife && LVS.CityLife._ && LVS.CityLife._(); return a && a.ready && !a.P.dead && a.P.built ? a : null; }

  /* ================= which way it comes ================= */
  function plan(k) {
    var a = A(), L = [], x, z; if (!a) return null; x = k.x - a.P.ox; z = k.z - a.P.oz;
    a.G.drive.forEach(function (g) { if (g.e.r.w < 4.4) return; var b = null, s, d; for (s = Math.min(6, g.len * 0.6); s < g.len - 1; s += 2) { kit().at(g, s, O); if (Math.abs(O.x) > 380 || Math.abs(O.z) > 380) continue; d = hyp(O.x - x, O.z - z); if (!b || d < b.d) b = { g: g, s: s, d: d }; } if (b && b.d < 260) L.push(b); });
    L.sort(function (p, q) { return p.d - q.d; }); if (L.length > 10) L.length = 10; return { a: a, L: L, i: 0, k: k, poor: null, no: "" };      // (no: why each was refused, for the tests)
  }
  function think(Q) {
    if (!Q || A() !== Q.a) return null; var c = Q.L[Q.i++], a = Q.a, k = Q.k; if (!c) return Q.poor; var w = into(a, c.g, c.d < 2.7 ? c.s : Math.min(c.s + 2.5, c.g.len - 1)); function not(why) { Q.no += why; return "wait"; } if (!w) return not("r");
    // they lie in that very lane: it stops short of them
    w.end = w.L.len - (c.d < 2.7 ? 8 : 0); if (w.end < 34) return not("s"); kit().at(w.L, w.end - AX - HL - 1.6, O); var p = foot(O.x + a.P.ox, O.z + a.P.oz, k.x, k.z); if (!p) return not("f"); w.walk = length(p); if (w.walk > 170) return not("w");      // (too long a way for them to lie there: somebody helps them up)
    if (w.seen) { if (!Q.poor) Q.poor = w; return "wait"; } return w;
  }
  function length(p) { var n = 0; for (var i = 1; i < p.length; i++) n += hyp(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return n; }
  function dear(t) { return t.curv > 0.24 ? 45 : t.curv > 0.16 ? 15 : 0; }
  function least(H) { var b = 0, i; for (i = 1; i < H.length; i++) if (H[i].c < H[b].c) b = i; var q = H[b]; H[b] = H[H.length - 1]; H.pop(); return q; }
  function into(a, g0, s0) {              // backwards from the stop
    var G = a.G, ins = G.ins, e = LVS.Bharat.eye(), ex = e.x - a.P.ox, ez = e.z - a.P.oz, H = [{ g: g0, d: s0, c: s0, via: null, next: null }], done = new Set(), best = null, n, s, L; if (!ins) { ins = G.ins = new Map(); G.segs.forEach(function (t) { if (!t.turn) return; var h = t.next[0]; if (!ins.has(h)) ins.set(h, []); ins.get(h).push(t); }); }
    while (H.length) {
      n = least(H); if (done.has(n.g)) continue; done.add(n.g); if (n.d - n.g.len > 420) continue;
      for (s = 1; s < (n.next ? n.g.len : s0); s += 5) {
        L = n.d - s; if (L < 45 || L > 430) continue; kit().at(n.g, s, O); if (Math.abs(O.x) > 396 || Math.abs(O.z) > 396) continue; var w = hyp(O.x - ex, O.z - ez), v = w < 165 && kit().seen(a, O.x, O.z) || w < 30, sc = Math.abs(L - 150) * 0.5 + (n.c - n.d) + (w < 75 ? (75 - w) * 5 : 0) + (v ? 900 - w * 2 : 0); if (!best || sc < best.sc) best = { sc: sc, n: n, s: s, seen: v, w: w };
      }
      (ins.get(n.g) || []).forEach(function (t) { var f = t.from; if (t.curv > 0.42 || done.has(f) || f.e.r.w < 4.4) return; var d = n.d + t.len + f.len; H.push({ g: f, d: d, c: n.c + t.len + f.len + dear(t), via: t, next: n }); });
    }
    if (!best || best.seen && best.w < 60) return null; var B = maker(a); n = best.n; s = best.s; while (n) { B.add(n.g, s, n.next ? n.g.len : s0); s = 0; if (n.next) B.add(n.via, 0, n.via.len); n = n.next; } var W = B.make(); W.seen = best.seen; W.last = g0; return W;
  }
  // stretches of lane, one after another, made one line; at: where on it each of them begins, nodes: each junction
  function maker(a) {
    var P = [], at = new Map(), nodes = new Map(), len = 0;
    return {
      add: function (g, s0, s1) { var i; at.set(g, len - s0); if (g.turn) nodes.set(g.node, len); function put(s) { kit().at(g, s, O); var q = P[P.length - 1], d = q ? hyp(O.x - q.x, O.z - q.z) : 1; if (d < 0.05) return; if (q) len += d; P.push({ x: O.x, z: O.z, y: kit().high(a.P, O.x, O.z), v: g.turn ? Math.min(8, g.v * 1.15) : Math.min(12, g.v * 1.5) }); } put(s0); for (i = 0; i < g.n; i++) if (g.S[i] > s0 + 0.1 && g.S[i] < s1 - 0.1) put(g.S[i]); put(s1); },
      make: function () { if (P.length < 2) P.push({ x: P[0].x + 0.1, z: P[0].z, y: P[0].y, v: 3 }); var L = kit().line(P.map(function (q) { return [q.x, q.z]; })); L.y = P.map(function (q) { return q.y; }); L.v = P.map(function (q) { return q.v; }); return { L: L, end: L.len, at: at, nodes: nodes }; }
    };
  }

  /* ================= driving ================= */
  function start(C, way) {
    var a = A(), f = LVS.Vehicles.footprint(C); HL = f.hz; HW = f.hx > 1.25 ? 1.05 : f.hx; D = { a: a, way: way, s: Math.min(AX + HL + 0.5, way.end * 0.3), lat: 0, want: 0, v: 5, t: 0, still: 0, look: 0, out: false, horn: 2, rx: 0, rz: 0, unseen: 0 }; kit().at(way.L, Math.max(0, D.s - WB), O); D.rx = O.x; D.rz = O.z;
    a.ems = { k: "ems", K: { box: [-HW, 0, -HL - 4, HW, 2.4, HL], len: HL * 2, wid: HW * 2, axles: [AX, AX - WB] }, g: null, s: 0, lat: 0, v: 0, x: 0, z: 0, y: 0, yaw: 0, n0: -1, still: 0, why: "", by: null, nose: HL, tail: HL, siren: true, at: way.at, nodes: way.nodes, S: D.s }; pose(C, 0);
    a.movers.forEach(function (m) { if (hyp(m.x - a.ems.x, m.z - a.ems.z) < 14) m.over = true; }); return true;      // (nobody sees it set out: nor these go)
  }
  // the point s along the way, lat metres to the right of it. The bends of a lane have corners: sideways goes by a longer stretch
  function rail(s, lat, o) { var L = D.way.L, k = kit(), ax, az, l; if (Math.abs(lat) > 0.05) { k.at(L, s - 2.2, o); ax = o.x; az = o.z; k.at(L, s + 2.2, o); ax = o.x - ax; az = o.z - az; l = hyp(ax, az) || 1; k.at(L, s, o); o.dx = ax / l; o.dz = az / l; } else k.at(L, s, o); return o; }
  function pose(C, dt) {
    var L = D.way.L, k = kit(), E = D.a.ems, y; rail(D.s, D.lat, O); var x = O.x - O.dz * D.lat, z = O.z + O.dx * D.lat, dx = x - D.rx, dz = z - D.rz, l = hyp(dx, dz) || 1; dx /= l; dz /= l; D.rx = x - dx * WB; D.rz = z - dz * WB; D.fx = x; D.fz = z;      // (lat: to the right)
    var m = C.mesh.position, yaw = Math.atan2(dx, dz), y1 = k.high(D.a.P, x, z), y2 = k.high(D.a.P, D.rx, D.rz); E.x = x - dx * AX; E.z = z - dz * AX; y = y1 + (y2 - y1) * AX / WB; m.x = E.x + D.a.P.ox; m.z = E.z + D.a.P.oz; m.y = dt ? m.y + (y - m.y) * Math.min(1, dt * 12) : y; C.yaw = E.yaw = yaw; C.mesh.rotation.y = yaw; C.mesh.rotation.x = clamp(Math.atan2(y2 - y1, WB), -0.2, 0.2); C.speed = E.v = D.v; C.kick = null; E.y = m.y; E.S = D.s; E.still = D.still; E.siren = !!C.sirenOn && !D.stand;
  }
  // everything that could be in its way just now, as boxes: { x, z, s, c, a, b, w, v (how fast), dx, dz }
  function things() {
    var a = D.a, L = BOX, E = a.ems, p = st().player, i, q, ox = a.P.ox, oz = a.P.oz; L.length = 0;
    function box(m, v, still, who) { if (hyp(m.x - E.x, m.z - E.z) > 48) return; var b = kit().foot(m, {}, 0.12); b.v = v; b.park = still; b.m = who; L.push(b); } function man(x, z) { if (hyp(x - E.x, z - E.z) < 40) L.push({ x: x, z: z, s: 0, c: 1, a: -0.35, b: 0.35, w: 0.35, v: 0, man: true }); } function car(c) { var f = LVS.Vehicles.footprint(c), m = c.mesh.position; if (hyp(m.x - ox - E.x, m.z - oz - E.z) < 48) L.push({ x: m.x - ox, z: m.z - oz, s: Math.sin(c.mesh.rotation.y), c: Math.cos(c.mesh.rotation.y), a: -f.hz - 0.1, b: f.hz + 0.1, w: f.hx + 0.1, v: c.speed || 0, car: true }); }
    for (i = 0; i < a.movers.length; i++) box(a.movers[i], a.movers[i].v, false, a.movers[i]); for (i = 0; i < a.parked.length; i++) { q = a.parked[i]; if (hyp(q.x - E.x, q.z - E.z) < 42) box({ x: q.x, z: q.z, yaw: q.yaw, K: LVS.StreetCars.kind(q.k) }, 0, true); }
    if (p.inVehicle && p.inVehicle.mesh) car(p.inVehicle); else if (!st().away) man(p.x - ox, p.z - oz); var S = LVS.CityLife._strays(); if (S) S.list.forEach(function (c) { if (c.car && c.car !== p.inVehicle) car(c.car); });
    for (i = 0; i < a.walkers.length; i++) { q = a.walkers[i]; if (q.go && q.go.cross && !q.go.wait) man(q.x, q.z); } if (LVS.Locals) LVS.Locals.outdoor().forEach(function (R) { if (R.crossing || R.ctl) man(R.x - ox, R.z - oz); }); for (i = 0; i < a.down.length; i++) if (!a.down[i].hide) { q = a.down[i]; man(q.x - ox - Math.sin(q.yaw) * 0.8, q.z - oz - Math.cos(q.yaw) * 0.8); }
  }
  // (its tail cuts the corners: the whole of it, drawn along behind the front wheels, must not come against them either)
  // free metres in front of the bonnet if it kept lat metres to the right of the middle of its lane
  function gap(lat, r) {
    var L = D.way.L, k = kit(), P = D.a.P, d, i, q, t, bx = D.rx, bz = D.rz, hx, hz, hl, l, hold = Math.abs(lat - D.lat) > 0.05 && beside(lat < D.lat ? -0.35 : 0.35) ? 5 : 0; for (d = 0.4; d < r; d += 1) {
      if (D.s + d > D.way.end + 0.3 && D.way.end < L.len - 0.5) return r; var c = d * 0.32, e = D.lat + clamp(lat - D.lat, -c, c), x, z; if (Math.abs(e) > 0.35) { rail(D.s + d, e, O2); x = O2.x - O2.dz * e; z = O2.z + O2.dx * e; if (Math.abs(x) < 398 && Math.abs(z) < 398 && (k.hits(P, x, z, HW + 0.05).hit || k.built(P, x, z, 0.9) || !(D.kerb > 0) && k.kind(P, x - O2.dz * (e > 0 ? 0.8 : -0.8), z + O2.dx * (e > 0 ? 0.8 : -0.8)) !== 1)) { D.by = "wall"; return d; } }
      if (hold) { c = Math.max(0, d - hold) * 0.32; e = D.lat + clamp(lat - D.lat, -c, c); } rail(D.s + d, e, O2); x = O2.x - O2.dz * e; z = O2.z + O2.dx * e;
      hx = x - bx; hz = z - bz; hl = hyp(hx, hz) || 1; hx /= hl; hz /= hl; bx = x - hx * WB; bz = z - hz * WB;
      F1.x = x - O2.dx * AX; F1.z = z - O2.dz * AX; F1.s = O2.dx; F1.c = O2.dz; F1.a = AX - 0.4; F1.b = HL; F1.w = HW + 0.1; t = Math.min(3, d / Math.max(3, D.v)); var w = F1.w; for (i = 0; i < BOX.length; i++) { q = BOX[i]; if (q.m && D.push > 0 || q.side && (e - D.lat) * q.side < 0.05 && d < 7) continue; F1.w = q.park ? HW - 0.05 : w; if (q.park && !near(q, F1)) continue; F2.x = q.x + q.s * q.v * t; F2.z = q.z + q.c * q.v * t; F2.s = q.s; F2.c = q.c; F2.a = q.a; F2.b = q.b; F2.w = q.w; if (k.overlap(F1, F2)) { D.by = q; return d; } }
      if (!(D.push > 0)) { F1.x = x - hx * AX; F1.z = z - hz * AX; F1.s = hx; F1.c = hz; F1.a = -HL + 0.08; F1.b = HL - 0.08; F1.w = HW - 0.08; for (i = 0; i < BOX.length; i++) { q = BOX[i]; if (q.on || q.man || !near(q, F1)) continue; l = Math.abs(q.v) > 0.3; F1.w = q.park ? HW - 0.15 : !l ? HW - 0.08 : q.m && q.m.g.turn ? HW + 0.3 : HW + 0.1; if (l && d > 3) { F2.x = q.x + q.s * q.v * t; F2.z = q.z + q.c * q.v * t; F2.s = q.s; F2.c = q.c; F2.a = q.a; F2.b = q.b; F2.w = q.w; if (!k.overlap(F1, F2)) continue; } else if (!k.overlap(F1, q)) continue; if (q.park && D.still > 10) continue; D.by = q; return d; } }
    } return r;
  }
  // those that stand against its side already are no reason not to drive on past them. side: to the right of it (+) or the left
  function alongside() { var E = D.a.ems, i, q, u; F1.s = Math.sin(E.yaw); F1.c = Math.cos(E.yaw); F1.x = E.x; F1.z = E.z; F1.a = -HL; F1.b = HL + 0.3; for (i = 0; i < BOX.length; i++) { q = BOX[i]; q.side = 0; F1.w = q.park ? HW - 0.15 : HW - 0.08; q.on = hyp(q.x - E.x, q.z - E.z) < 9 && kit().overlap(F1, q); F1.w = HW + 0.15; if (q.man || hyp(q.x - E.x, q.z - E.z) > 9 || !kit().overlap(F1, q)) continue; u = (q.z - E.z) * F1.s - (q.x - E.x) * F1.c; if (Math.abs(u) > HW * 0.75 + (q.m && q.m.K.wid < 1.2 ? 0 : 0.3)) q.side = u; } }
  function free(m, x, z) { var f = kit().foot(m, {}, 0); f.x += x; f.z += z; return !D.a.movers.some(function (q) { return q !== m && hyp(q.x - m.x, q.z - m.z) < 11 && kit().overlap(f, kit().foot(q, F2, 0)) && !kit().overlap(kit().foot(m, F3, 0), F2); }); }
  // those near it that it does not touch
  function clear() { var E = D.a.ems; return D.a.movers.filter(function (m) { return hyp(m.x - E.x, m.z - E.z) < 11 && !kit().bump(E, m); }); }
  function along(m, l) { return m.s + l * 0.1 > 0.05 && m.s + l * 0.1 < m.g.len - 0.05; }
  // in a queue nobody has room to back out on their own: those behind them back up as well, each along their own lane. → L: [[who, on (1) or back (-1)] ..]
  function follow(m, x, z, L, done) {
    var f = kit().foot(m, {}, 0), M = D.a.movers, i, q, l; f.x += x * 0.3; f.z += z * 0.3; if (done.length > 6) return false;
    for (i = 0; i < M.length; i++) { q = M[i]; if (done.indexOf(q) >= 0 || hyp(q.x - m.x, q.z - m.z) > 13 || !kit().overlap(f, kit().foot(q, F2, 0)) || kit().overlap(kit().foot(m, F3, 0), F2)) continue;
      l = Math.sin(q.yaw) * x + Math.cos(q.yaw) * z; if (Math.abs(l) < 0.6) return false; l = l > 0 ? 1 : -1; if (!along(q, l)) return false; done.push(q); L.push([q, l]); if (!follow(q, Math.sin(q.yaw) * l, Math.cos(q.yaw) * l, L, done)) return false; }
    return true;
  }
  // wedged in for long, before your eyes: it noses its way through, and they squeeze aside. → one of them is right before it still
  function shove(dt) { var E = D.a.ems, i, q, m, u, l, c, e, b, w, t, x, z, L, T, on = false; F1.s = Math.sin(E.yaw); F1.c = Math.cos(E.yaw); F1.x = E.x; F1.z = E.z; F1.a = -HL; F1.b = HL + 1.3; F1.w = HW + 0.25; for (i = 0; i < BOX.length; i++) { q = BOX[i]; m = q.m; if (!m || hyp(m.x - E.x, m.z - E.z) > 11) continue; kit().foot(m, F2, 0.05); if (!kit().overlap(F1, F2)) continue; 
      // sideways, or a little on or back: whichever takes them out of its way soonest, and nobody else stands there
      c = Math.sin(m.yaw); e = Math.cos(m.yaw); u = (m.z - E.z) * Math.sin(E.yaw) - (m.x - E.x) * Math.cos(E.yaw); if (m.shove !== D.pn) { m.shove = D.pn; m.shoveTo = u > 0.5 ? 1 : -1; } b = 0; w = 0.15;
      L = []; for (t = 1; t < 5; t++) { l = t % 2 ? 1 : -1; if (t < 3 ? Math.abs(m.lat + l * 0.1) > 2.6 : !along(m, l)) continue; x = t < 3 ? e * l : c * l; z = t < 3 ? -c * l : e * l; u = (z * Math.sin(E.yaw) - x * Math.cos(E.yaw)) * m.shoveTo; T = []; if (u > w && (free(m, x * 0.3, z * 0.3) || D.wait > 2 && follow(m, x, z, T, [m]))) { w = u; b = t; L = T; } }
      // (nothing takes them aside, nose to nose in a lane: straight back, then, or on, whichever leads away from it)
      if (!b && D.wait > 2) for (t = 3; t < 5; t++) { l = t % 2 ? 1 : -1; T = []; if ((c * F1.s + e * F1.c) * l > 0.3 && along(m, l) && follow(m, c * l, e * l, T, [m])) { b = t; L = T; break; } }
      if (b) { l = (b % 2 ? 1 : -1) * dt * 1.3; if (b < 3) { x = m.lat; m.lat = clamp(x + l, -2.6, 2.6); x = m.lat - x; m.rx += e * x; m.rz -= c * x; } else m.s = clamp(m.s + l, 0.05, m.g.len - 0.05); L.forEach(function (q) { q[0].s = clamp(q[0].s + q[1] * dt * 1.3, 0.05, q[0].g.len - 0.05); }); } m.latTo = m.lat; m.kerb = m.lat; m.kerbT = 6; F1.b = HL + 0.2; F1.w = HW + 0.05; if (kit().overlap(F1, kit().foot(m, F2, 0))) on = true; F1.b = HL + 1.3; F1.w = HW + 0.25; } return on; }
  var pushes = 0;
  function near(q, f) { return hyp(q.x - f.x, q.z - f.z) < 9; }
  // is there somebody next to it, over to that side? (it has passed them with its nose only: it holds its line until its tail has, too)
  function beside(m) { var E = D.a.ems, i, q; F1.s = Math.sin(E.yaw); F1.c = Math.cos(E.yaw); F1.x = E.x - F1.c * m; F1.z = E.z + F1.s * m; F1.a = -HL - 0.2; F1.b = HL * 0.6; F1.w = HW; for (i = 0; i < BOX.length; i++) { q = BOX[i]; if (hyp(q.x - E.x, q.z - E.z) < 9 && kit().overlap(F1, q)) return true; } return false; }
  var SIDE = [0, 0.8, 1.6, 2.4, 3, -0.7];
  function drive(C, dt) {
    if (!D || A() !== D.a) return "gone"; var W = D.way, L = W.L, left = W.end - D.s, v, i, l, r = 7 + D.v * 2, G, b, e, by = null; D.t += dt; if ((D.look -= dt) < 0 || D.g === undefined) {
      D.look = 0.12; things(); alongside(); D.by = null; G = gap(D.want, r); if (D.want || G < Math.min(r, 5 + D.v * 1.4)) { b = -1e9; for (i = 0; i < SIDE.length; i++) { D.by = null; e = gap(SIDE[i], r); l = e - Math.abs(SIDE[i]) * 1.1 - Math.abs(SIDE[i] - D.want) * 0.8; if (l > b + 0.01) { b = l; D.want = SIDE[i]; G = e; by = D.by; } } D.by = by; } D.g = G; D.gs = D.s;
    }
    G = Math.max(0, D.g - (D.s - D.gs)); v = 12; for (i = 0; i < L.n; i++) { l = L.S[i] - D.s; if (l < -3) continue; if (l > 45) break; v = Math.min(v, Math.sqrt(L.v[i] * L.v[i] + 2 * 2.6 * Math.max(0, l))); } if (!D.out) v = Math.min(v, Math.sqrt(2 * 2.4 * Math.max(0, left))); if (G < r - 0.5) v = Math.min(v, Math.sqrt(2 * 2.8 * Math.max(0, G - 1.45))); if (Math.abs(D.lat - D.want) > 0.4) v = Math.min(v, 5);
    if (D.still > 5 && (G < 2.5 || D.bumped > 0) && !D.rev && !D.revs && D.s > WB + 1.5) { D.rev = Math.min(5, D.s - WB); D.revs = 1; D.still = 0; } if (D.still > 14 && !(D.push > 0) && (D.by && (D.by.m || D.by === "wall") || D.bumped > 0)) { D.push = 16; D.look = 0; D.pn = ++pushes; }      // (nose to nose with somebody: back a little, and over to the side it wants)
    if (D.still > 10 && D.by === "wall" && !(D.kerb > 0)) { D.kerb = 9; D.look = 0; }      // (nor can it get back: two wheels over the kerb, then)
    if (D.rev > 0) { reverse(C, dt); return D.out && D.t > 260 ? "gone" : ""; }
    if (D.push > 0) { v = Math.min(v, 1.1); if (!shove(dt)) D.wait = 0; else if ((D.wait = (D.wait || 0) + dt) < 12) { v = D.v = 0; D.still = Math.min(D.still, 14); } }      // (it waits until they have; not for ever)
    var s1 = D.s, l1 = D.lat, x1 = D.rx, z1 = D.rz, F = D.push > 0 && D.wait >= 12 ? [] : clear(); D.bumped = (D.bumped || 0) - dt;
    D.v = Math.max(0, D.v + clamp(v - D.v, -7.5 * dt, 2.8 * dt)); if (v < 0.12) D.v = 0; l = D.v * dt; if (!D.out) l = Math.min(l, Math.max(0, left)); D.s += l; if (D.kerb > 0) D.kerb -= l; if (D.push > 0 && (D.push -= l) <= 0) D.revs = 0; { var m = clamp(D.want - D.lat, -l * 0.3, l * 0.3); if (m && !beside(m < 0 ? -0.35 : 0.35)) D.lat += m; } if (D.out && D.s > L.len - 0.3) { D.s = L.len - 0.3; D.v = 0; } pose(C, dt);
    if (F.some(function (m) { return kit().bump(D.a.ems, m); })) { D.s = s1; D.lat = l1; D.rx = x1; D.rz = z1; D.v = 0; D.bumped = 1; pose(C, 0); }      // (whatever it had foreseen: not into anybody)
    D.still = D.v < 0.25 ? D.still + dt : Math.max(0, D.still - dt * 2);
    var ey = LVS.Bharat.eye(), E = D.a.ems, w = hyp(ey.x - D.a.P.ox - E.x, ey.z - D.a.P.oz - E.z), seen = w < 165 && kit().seen(D.a, E.x, E.z);
    if (D.still > 1.5 && (D.horn -= dt) < 0) { D.horn = 2.5; if (w < 60 && LVS.Audio && LVS.Audio.horn) LVS.Audio.horn(); }
    if (D.still > 6 && !seen && w > 30 && D.s + 9 < W.end) { kit().at(L, D.s + 9, O); if (!kit().seen(D.a, O.x, O.z) && !kit().seen(D.a, O.x - O.dx * 5, O.z - O.dz * 5)) { D.s += 9; D.still = 3; D.look = 0; kit().at(L, D.s - WB, O); D.rx = O.x; D.rz = O.z; pose(C, 0); } }      // (wedged in where nobody looks: past it)
    if (D.out) { D.unseen = seen ? 0 : D.unseen + dt; return D.t > 3 && (D.unseen > 0.6 && w > 45 || w > 165 || D.s >= L.len - 0.6 && (W.last.rim || D.unseen > 0.6 || D.still > 40)) || D.t > 260 || D.still > 60 && !(D.by && D.by.man) ? "gone" : ""; }
    if (left < 0.35 && D.v < 0.4) { stand(C); return "there"; } if (D.still > (left < 40 ? 7 : 24) || D.t > 150) { stand(C); return "stuck"; } return "";
  }
  function reverse(C, dt) {
    var E = D.a.ems, l, i, m; if ((D.look -= dt) < 0) { D.look = 0.12; things(); } F1.s = Math.sin(E.yaw); F1.c = Math.cos(E.yaw); F1.x = E.x; F1.z = E.z; F1.a = -HL - 0.9; F1.b = -HL + 0.4; F1.w = HW; for (i = 0; i < BOX.length; i++) if (kit().overlap(F1, BOX[i])) { D.rev = 0; D.v = 0; return; } if (wall(E.x - F1.s * (HL + 0.5) + D.a.P.ox, E.z - F1.c * (HL + 0.5) + D.a.P.oz, 0.9)) { D.rev = 0; D.v = 0; return; }
    var F = clear(), s1 = D.s, l1 = D.lat, x1 = D.rx, z1 = D.rz; D.v = Math.max(-1.3, D.v - dt * 1.5); l = -D.v * dt; D.rev -= l; D.s -= l; m = clamp(D.want - D.lat, -l * 0.3, l * 0.3); if (m && !beside(m < 0 ? -0.35 : 0.35)) D.lat += m;
    rail(Math.max(0, D.s - WB), D.lat, O); m = Math.min(1, l * 0.8); D.rx += (O.x - O.dz * D.lat - D.rx) * m; D.rz += (O.z + O.dx * D.lat - D.rz) * m; pose(C, dt);      // (backwards it is the rear wheels that lead)
    if (F.some(function (q) { return kit().bump(E, q); })) { D.s = s1; D.lat = l1; D.rx = x1; D.rz = z1; D.rev = 0; pose(C, 0); }
    if (D.rev <= 0) { D.rev = 0; D.v = 0; D.look = 0; }
  }
  function stand(C) { D.v = 0; C.speed = 0; D.stand = true; D.a.ems.siren = false; D.a.ems.v = 0; }
  // and out of the place: by the shortest way off the map, or else as far as the roads go
  function off(C) {
    if (!D || A() !== D.a) return false; var a = D.a, W = D.way, g0 = null, b = -1e9, s0, H, any, done = new Set(), best = null, n, L = []; W.at.forEach(function (o, g) { if (o <= D.s + 0.01 && o + g.len > D.s - 0.6 && o > b) { b = o; g0 = g; } }); if (!g0) g0 = W.last; s0 = clamp(D.s - W.at.get(g0), 0, g0.len);
    // (if that way leads nowhere, by tight corners and narrow lanes as well)
    for (any = 0; any < 2 && !(best && (best.g.rim || best.d > 400)); any++) { done.clear(); H = [{ g: g0, d: g0.len - s0, c: 0, via: null, from: null }]; while (H.length) { n = least(H); if (done.has(n.g)) continue; done.add(n.g); if (n.g.rim) { best = n; break; } if (!best || n.d > best.d) best = n; if (n.d > 1500) continue; n.g.next.forEach(function (t) { if (t.turn) { var h = t.next[0]; if (!any && t.curv > 0.42 || h.e.r.w < (any ? 3.5 : 4.4) || done.has(h)) return; H.push({ g: h, d: n.d + t.len + h.len, c: n.c + t.len + h.len + dear(t), via: t, from: n }); } else if (!done.has(t)) H.push({ g: t, d: n.d + t.len, c: n.c + t.len, via: null, from: n }); }); } }
    for (n = best; n; n = n.from) L.unshift(n); var B = maker(a), back = Math.max(0, s0 - 9); L.forEach(function (q, i) { if (q.via) B.add(q.via, 0, q.via.len); B.add(q.g, i ? 0 : back, q.g.len); }); var N = B.make(); N.last = best.g; N.end = N.L.len; D.way = N; D.rev = D.revs = D.push = D.kerb = 0; D.s = s0 - back; D.out = true; D.t = D.still = D.unseen = 0; D.stand = false; D.g = undefined; a.ems.at = N.at; a.ems.nodes = N.nodes; pose(C, 0); return true;
  }
  function leave() { var a = LVS.CityLife && LVS.CityLife._ && LVS.CityLife._(); if (a) a.ems = null; D = null; BOX.length = 0; }

  /* ================= on foot ================= */
  // (for js/06zc-emergency.js: may somebody r wide not stand there?)
  function wall(x, z, r) { var a = A(); if (!a) return false; var X = x - a.P.ox, Z = z - a.P.oz, i; if (Math.abs(X) > 397 || Math.abs(Z) > 397 || kit().built(a.P, X, Z, r * 0.7) || LVS.Bharat.ground(x, z) === null) return true; for (i = 0; i < a.movers.length; i++) { var m = a.movers[i]; if (m.v > 0.3 || Math.abs(m.x - X) > 7 || Math.abs(m.z - Z) > 7) continue; var f = kit().foot(m, F2, r), dx = X - f.x, dz = Z - f.z, u = dx * f.s + dz * f.c; if (u > f.a && u < f.b && Math.abs(dx * f.c - dz * f.s) < f.w) return true; } return false; }
  function foot(ax, az, bx, bz) {
    var N = LVS.Emergency.nav, d = hyp(ax - bx, az - bz), p = null, a = A(), V = LVS.Locals && LVS.Locals._(), r, q; if (d < 75) p = N(ax, az, bx, bz, 0.42) || N(ax, az, bx, bz, 0.3); if (!p && a && d > 25 && V && V.L.net && V.L.key === a.P.key && (r = LVS.LocalsNav.route({ x: ax - a.P.ox, z: az - a.P.oz }, { x: bx - a.P.ox, z: bz - a.P.oz })) && r.len < 330 && r.pts.length > 3) {
      q = r.pts.map(function (e) { return { x: e.x + a.P.ox, z: e.z + a.P.oz }; }); var i = q[1], j = q[q.length - 2], u = N(ax, az, i.x, i.z, 0.3), v = N(j.x, j.z, bx, bz, 0.3); if (u && v) p = u.concat(q.slice(2, -1), v); }
    if (!p && d >= 75 && d < 270) p = N(ax, az, bx, bz, 0.4, true); return p && p.length ? p : null;
  }

  /* ================= the two of them =================
     Made for a call as the bodies of js/06d-population.js are, in the crew's uniform, and gone after it. They are nobody's
     neighbours: in no list, and never kept (R.preview). */
  function crew() {
    var P = LVS.Population, i, R, ok = true; if (!CREW) {
      var H = P.all().filter(function (q) { return q.job && q.job.kind === "paramedic"; }), fam = { id: "ems", surname: "", skin: 0.84, members: [], home: { building: {} } }; CREW = [0, 1].map(function (n) {
        var h = H[n] || null, kind = h ? h.kind : "man", o = P.OUTFITS[kind].filter(function (q) { return q.job === "paramedic"; })[0], C = P.make(fam, kind, "adult", n ? "Paramedic" : "Pilot", 7301 + n * 41, "ems" + n); C.preview = true; C.age = 31 + n * 4; if (h) C.form = P.formOf(h); if (o) C.outfit = o.idx; C.job = { kind: "paramedic", sd: { pilot: !n }, place: { kind: "casualty", label: "108 ambulance" } }; return C; });
    }
    for (i = 0; i < 2; i++) { R = CREW[i]; if (R.root) { if (!R.lit && st().elapsed - R.litT < 1.5) ok = false; continue; } if (!ok) return null; var f = P.formOf(R); if (!P.dressed(f, R.outfit) && !P.ensureTemplate(f, R.outfit)) return null; P.embody(R); R.root.visible = false; R.clips = {}; light(R); return null; } return ok ? CREW : null;
  }
  function light(R) { var s = st(), r = R.root, done = function () { if (R.root === r) R.lit = true; }; R.lit = false; R.litT = s.elapsed; if (!s.renderer.compileAsync) { done(); return; } try { s.renderer.compileAsync(r, s.camera, s.scene).then(done, done); } catch (e) { done(); } }
  function paint(dt) {
    if (!CREW) return; var p = st().camera.position; CREW.forEach(function (R, i) { if (!R.root) return; var d = (R.x - p.x) * (R.x - p.x) + (R.z - p.z) * (R.z - p.z); if (R.face !== null && R.face !== undefined && !R.ride) { var e = R.face - R.yaw; R.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 7); } if (!R.ctl && !R.ride) { R.root.visible = false; return; } LVS.Population.paint(R, 9000 + i, d, d < 8100, dt); });
  }
  function dismiss() { if (!CREW) return; CREW.forEach(function (R) { R.ctl = null; R.ride = null; if (R.root) LVS.LocalsDraw.drop(R); }); CREW = null; }
  return { ready: function () { return !!A(); }, plan: plan, think: think, start: start, drive: drive, off: off, leave: leave, wall: wall, foot: foot, crew: crew, paint: paint, dismiss: dismiss, bodies: function () { return CREW ? 2 : 0; }, _: function () { return D; } };
})();
