/* =========================================================================
   🚑 LVS.Emergency — 108
   A grown-up run down hard by a vehicle stays down. The ambulance at City Hospital's casualty door
   is called: its pilot and its paramedic (residents who work there,
   js/06d-population.js) get in, it drives there with lamp and siren along the
   real streets, and stops at the kerb nearest them. The two open the back,
   bring the stretcher on foot, see to them, lift them on, wheel them back and
   drive to casualty; then through the door and along the corridor to a bed on
   the ward. After a while there they get up and go on with their day.
   Children are never hurt (js/00c-children.js), so none is ever in here.
   In the real places (Colaba and the others) it comes along their own roads, js/06zd-emsplace.js: from out of sight to the
   nearest point of a road, on foot from there, and out of sight again. A resident of the place is then at the hospital for
   some hours (js/06dd-locals.js, R.hosp) and comes home; where no road is near enough, somebody helps them up. Whoever
   leaves the place finds everybody well again.
     hurt(who)            a resident or a passer-by (st.peds; A.down of js/03zd-citylife.js) needs help
     nav(ax,az,bx,bz,r)   a way on foot round walls and parked vehicles
     walk(R, path, v, dt) walks a held resident along it; true: there
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Emergency = (function () {
  var st = null, C = null, cases = [], run = null, S = null, built = false, tray = null, doors = null, near = null, T = 0, siren = null, WARD = [];
  var BAY = { x: -59, z: 10.5, yaw: -Math.PI / 2 }, DOOR = { x: -58, z: 17.5 }, REST = 110, at = null, AWAY = 180, NONE = [];
  function EP() { return LVS.EmsPlace; }
  function here() { return LVS.Bharat && LVS.Bharat.current && LVS.Bharat.current() || null; }      // the real place you are in, or null
  function P() { return LVS.Population && LVS.Population.ready && LVS.Population.ready() ? LVS.Population : null; }
  function toast(t) { if (window.showToast) window.showToast(t, 3200); }
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function turn(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
  // where the crew wait between calls: by the casualty door (js/06d-population.js sends them there)
  function posts() {
    var b = { ox: -54.4, oz: 14.6, c: 1, s: 0, rot: 0, kind: "casualty", door: { x: -45, z: 9.5 }, inside: { x: -52, z: 12.6 } }, pl = { id: "casualty", label: "City Hospital casualty", kind: "casualty", x: -45, z: 9.5, building: b };
    return [{ place: pl, sd: { spot: [0, 0, Math.PI], pose: "counter", pref: "man", pilot: true } }, { place: pl, sd: { spot: [1.3, 0.4, -2.6], pose: "counter" } }];
  }

  /* ================= walking: round walls, not through them ================= */
  function blocked(x, z, r) {
    if (at && EP().wall(x, z, r)) return true; if (LVS.Physics.resolveCircle(x, z, r).hit) return true; if (near) for (var i = 0; i < near.length; i++) if (LVS.Vehicles.boxHit(near[i], x, z, r)) return true;
    return !!(LVS.Islands && LVS.Islands.stand && !LVS.Islands.stand(x, z));
  }
  function clear(a, b, r) { var d = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.35); for (var i = 1; i < n; i++) if (blocked(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, r)) return false; return true; }
  function nav(ax, az, bx, bz, r, far) {      // far: a coarser look over more ground
    r = r || 0.28; near = st ? st.cars.filter(function (c) { return !c.passing && Math.abs(c.speed || 0) < 0.5 && !c.isPlayer && c.mesh && Math.min(hyp(c.mesh.position.x - ax, c.mesh.position.z - az), hyp(c.mesh.position.x - bx, c.mesh.position.z - bz)) < 45; }) : null; if (st && st.player.inVehicle) near.push(st.player.inVehicle);
    var A = { x: ax, z: az }, B = { x: bx, z: bz }, out = null; if (clear(A, B, r)) out = [B];
    else {
      var U = far ? 1 : 0.6, pad = far ? 40 : 16, x0 = Math.min(ax, bx) - pad, z0 = Math.min(az, bz) - pad, nx = Math.ceil((Math.abs(ax - bx) + 2 * pad) / U), nz = Math.ceil((Math.abs(az - bz) + 2 * pad) / U); if (nx * nz > (far ? 130000 : 60000)) { near = null; return null; }
      var G = new Float32Array(nx * nz).fill(1e9), W = new Int8Array(nx * nz), F = new Int32Array(nx * nz).fill(-1), H = [], id = function (x, z) { return clamp(Math.round((x - x0) / U), 0, nx - 1) * nz + clamp(Math.round((z - z0) / U), 0, nz - 1); }, s = id(ax, az), g = id(bx, bz), gx = Math.floor(g / nz), gz = g % nz, end = -1, best = s, bh = 1e9;
      function up(k, f) { var i = H.length; H.push([f, k]); while (i) { var q = (i - 1) >> 1; if (H[q][0] <= H[i][0]) break; var t = H[q]; H[q] = H[i]; H[i] = t; i = q; } }
      function down() { var t = H[0], e = H.pop(), i = 0; if (H.length) { H[0] = e; for (;;) { var l = i * 2 + 1, m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1; if (m === i) break; var w = H[m]; H[m] = H[i]; H[i] = w; i = m; } } return t[1]; }
      G[s] = 0; up(s, 0); W[s] = W[g] = 1;
      while (H.length) {
        var k = down(); if (W[k] === 3) continue; W[k] = 3; if (k === g) { end = k; break; } var kx = Math.floor(k / nz), kz = k % nz, h0 = hyp(kx - gx, kz - gz); if (h0 < bh) { bh = h0; best = k; }
        for (var i = 0; i < 8; i++) {
          var u = [1, -1, 0, 0, 1, 1, -1, -1][i], v = [0, 0, 1, -1, 1, -1, 1, -1][i], x = kx + u, z = kz + v, n = x * nz + z; if (x < 0 || z < 0 || x >= nx || z >= nz || W[n] === 3 || W[n] === 2) continue;
          if (!W[n]) W[n] = blocked(x0 + x * U, z0 + z * U, r) ? 2 : 1; if (W[n] === 2) continue; if (u && v && (W[(kx + u) * nz + kz] === 2 || W[kx * nz + kz + v] === 2)) continue;
          var c = G[k] + (u && v ? 1.414 : 1); if (c < G[n]) { G[n] = c; F[n] = k; up(n, c + hyp(x - gx, z - gz)); }
        }
      }
      if (end < 0 && bh * U < 3.2) end = best;           // as near as one can get
      if (end >= 0) { var L = []; for (k = end; k >= 0; k = F[k]) L.unshift({ x: x0 + Math.floor(k / nz) * U, z: z0 + k % nz * U }); L[0] = A; if (end === g) L.push(B); out = []; for (i = 0; i < L.length - 1;) { for (var j = L.length - 1; j > i + 1 && !clear(L[i], L[j], r); j--); out.push(L[j]); i = j; } }
    }
    near = null; return out;
  }
  function walk(R, path, v, dt) {
    var t = path[0]; if (!t) { R.ctlMove = false; R.ctlSpeed = 0; return true; } var dx = t.x - R.x, dz = t.z - R.z, d = hyp(dx, dz), s = v * dt; R.ctlClip = null;
    if (d <= Math.max(0.06, s)) { R.x = t.x; R.z = t.z; path.shift(); if (!path.length) { R.ctlMove = false; return true; } return false; }
    R.x += dx / d * s; R.z += dz / d * s; R.face = Math.atan2(dx, dz); R.ctlMove = true; R.ctlSpeed = v; return false;
  }
  function hold(R) { if (!R || R.ctl && R.ctl.ems) return; if (P()._release && !R.preview) P()._release(R); R.talk = false; R.convo = null; R.path = []; R.state = "ctl"; R.pose = null; R.seatH = 0; R.lie = 0; R.vx = R.vz = 0; R.ride = null; R.ctl = { mode: "ems", ems: true, hp: 60, max: 60, t: 0 }; R.ctlLie = 0; R.ctlMove = false; R.ctlClip = null; R.ctlT = 0; R.ctlSpeed = 0; }
  function free(R) { if (!R) return; if (R.preview) { R.ctl = null; R.ride = null; return; } R.ctl = null; R.ride = null; R.ctlLie = 0; R.ctlMove = false; R.ctlClip = null; R.rideY = 0; R.state = "stay"; R.seatH = 0; R.pose = null; try { P()._begin(R, P()._wanted(R, P().clock.min / 60), false); } catch (e) {} }

  /* ================= the injured ================= */
  function isPed(w) { return !!w.mesh && !w.first; }
  function nameOf(w) { return w.first ? w.name : "a passer-by"; }
  function hurt(w) {
    if (!w || !LVS.Children.carHurts(w) || !LVS.Children.mayBeHit(w) || (w.loc ? here() !== w.plKey || w.hosp : w.crowd ? !here() : !!here()) || cases.length > 5 || cases.some(function (c) { return c.w === w; })) return false;
    var k = { w: w, ped: isPed(w), stage: "down", t: 0, x: w.x, z: w.z, home: { x: w.x, z: w.z } }; k.at = here(); k.stop = k.at ? null : stopFor(w.x, w.z); if (k.at && !w.crowd) { k.x = w.x; k.z = w.z; } cases.push(k); if (k.stop || k.at) toast("🚑 " + nameOf(w).replace(/^a /, "A ") + " is badly hurt. 108 has been called."); return true;
  }
  // lying at body centre x, z with the head towards yaw h, y the height of what they lie on (null: the ground)
  function lay(k, x, z, h, y) {
    var w = k.w, f = h + Math.PI, fx = Math.sin(f), fz = Math.cos(f), L = 0.86, G = LVS.Physics.groundY, g = Math.max(G(x, z), G(x + fx * L, z + fz * L), G(x - fx * L, z - fz * L)), Y = (y === null ? g : y) + 0.12; k.x = x; k.z = z; k.head = h; k.y = y;
    if (w.crowd) { w.x = x + fx * L; w.z = z + fz * L; w.yaw = f; w.y = Y; w.lie = 1; w.hide = !!k.hide; return; }
    if (k.ped) { var m = w.mesh; w.x = x + fx * L; w.z = z + fz * L; m.visible = !k.hide; m.rotation.order = "YXZ"; m.rotation.set(-Math.PI / 2, f, 0); m.position.set(w.x, Y, w.z); return; }
    w.x = x + fx * L; w.z = z + fz * L; w.yaw = f; w.face = f; w.ctlLie = 1; w.ctlMove = false; w.rideY = Y; if (!w.ride) w.ride = { ems: true, where: "on a stretcher" }; if (k.hide && w.root) w.root.visible = false;
  }
  function claim(k) {      // from here on they are moved by us
    var w = k.w; k.held = true; if (w.crowd) { w.held = true; k.head = w.yaw + Math.PI; k.x = w.x + Math.sin(k.head) * 0.86; k.z = w.z + Math.cos(k.head) * 0.86; return true; } if (w.loc) LVS.Locals.alone(w); if (k.ped) { if (!w.ko) return false; w.off = true; w.ko.held = true; k.head = w.mesh.rotation.y + Math.PI; k.x = w.x + Math.sin(k.head) * 0.86; k.z = w.z + Math.cos(k.head) * 0.86; return true; }
    var clip = w.ctlClip, F = LVS.Fight._fighters(), i = F.indexOf(w); if (i >= 0) F.splice(i, 1); k.head = w.yaw + Math.PI; k.x = w.x + Math.sin(k.head) * 0.86; k.z = w.z + Math.cos(k.head) * 0.86; w.ctl = { mode: "ems", ems: true, hp: 1, max: 60 }; w.ctlClip = LVS.Fight.CLIP.down; w.ctlT = 0.4; w.state = "ctl"; return !!(clip || 1);
  }
  // you become whoever lies there: nothing of the stretcher or of the fall stays with them (their day goes on once you leave them)
  function yours(k) {
    var w = k.w, F = LVS.Fight._fighters(), i = F.indexOf(w); if (i >= 0) F.splice(i, 1); if (k.bed) k.bed.who = null; w.ctl = null; w.ride = null; w.ctlLie = 0; w.ctlMove = false; w.ctlClip = null; w.rideY = 0; w.lie = 0; w.seatH = 0; w.pose = null; w.hidden = false; k.hide = false; if (w.root) w.root.visible = true;
    if (k.held && w.loc) { var q = LVS.Physics.resolveCircle(k.home.x, k.home.z, 0.35), p = st.player; w.x = q.x; w.z = q.z; if (p && p.resident === w) { p.x = q.x; p.z = q.z; p.y = LVS.Physics.groundY(q.x, q.z); p.vx = p.vz = 0; } }
  }
  function better(k) {      // up and about again
    var w = k.w; cases.splice(cases.indexOf(k), 1); if (k.H) { free(k.H); k.H = null; } if (w.crowd) { w.x = k.home.x; w.z = k.home.z; w.hide = false; w.held = false; w.up = true; return; }
    if (w.loc) { w.x = k.home.x; w.z = k.home.z; w.hidden = false; w.rideY = 0; w.ctlLie = 0; var F = LVS.Fight._fighters(), i = F.indexOf(w); if (i >= 0) F.splice(i, 1); free(w); return; }
     if (k.bed) k.bed.who = null; var out = k.bed ? { x: DOOR.x + 6, z: DOOR.z - 9.5 } : { x: k.home.x, z: k.home.z };
    if (k.ped) { var q = LVS.Physics.resolveCircle(k.home.x, k.home.z, 0.4); w.x = q.x; w.z = q.z; w.mesh.rotation.set(0, w.mesh.rotation.y, 0); w.ko = null; w.off = false; w.fightHp = undefined; w.mesh.visible = true; return; }
    if (k.bed) { w.x = k.bed.side.x; w.z = k.bed.side.z; } w.y = 0; w.ctlLie = 0; void out; free(w); if (LVS.Brain && LVS.Brain.note) try { LVS.Brain.note("fight", w.name + " is back on their feet after being treated at City Hospital", w.x, w.z, { r: 12 }); } catch (e) {}
  }

  /* ================= the streets ================= */
  var NX = [-39, -95, -147], NZ = [-150, -75, 0, 75, 150], SZ = 199;
  // the place on a road nearest to them where the ambulance can stand
  function stopFor(x, z) {
    if (LVS.Bharat && LVS.Bharat.current && LVS.Bharat.current()) return null; var L = [], e = 5.4; if (x > -31 && Math.abs(z) < 215) { var zz = clamp(z, -186, 186), k = x >= 0 ? 1 : -1; L.push({ sea: true, side: k, x: k * e, z: zz }); }
    if (x < -14) { NX.forEach(function (X, i) { L.push({ ns: i, x: X, z: clamp(z, -144, 144) }); }); if (x < -30) NZ.forEach(function (Z, i) { L.push({ ew: i, x: clamp(x, -141, -45), z: Z }); }); }
    L.forEach(function (o) { o.d = hyp(o.x - x, o.z - z) + (o.sea ? 0 : 1); if (!o.sea) [o.ns !== undefined ? "z" : "x"].forEach(function (a) { (a === "z" ? NZ : NX).forEach(function (q) { if (Math.abs(o[a] - q) < 9) o[a] = q + (o[a] < q ? -9 : 9); }); }); }); L.sort(function (a, b) { return a.d - b.d; }); return L[0] && L[0].d < 48 ? L[0] : null;
  }
  // through the streets without turning on the spot: from node a (come from b) until done(prev, node)
  function streets(b, a, done) {
    var Q = [{ n: a, p: b, d: 0, f: null }], seen = {}; while (Q.length) {
      Q.sort(function (x, y) { return x.d - y.d; }); var q = Q.shift(), k = q.p + ">" + q.n; if (seen[k]) continue; seen[k] = 1; if (q.f && done(q.p, q.n)) { var L = [], d = q.d; for (; q; q = q.f) L.unshift(q.n); L.len = d; return L; }
      var i = Math.floor(q.n / 5), j = q.n % 5; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) { var x = i + v[0], z = j + v[1], m = x * 5 + z; if (x < 0 || x > 2 || z < 0 || z > 4 || m === q.p) return; Q.push({ n: m, p: q.n, d: q.d + Math.abs(NX[x] - NX[i]) + Math.abs(NZ[z] - NZ[j]) + 6, f: q }); });
    } return null;
  }
  function N(i, j) { return i * 5 + j; }
  function nodeAt(n) { return { x: NX[Math.floor(n / 5)], z: NZ[n % 5] }; }
  // nodes → the line driven: on its own side, corners rounded. pre / post: which way it comes in and goes out
  function line(L, pre, post) {
    var out = [], i; for (i = 0; i < L.length; i++) { var p = nodeAt(L[i]), a = i ? dir(nodeAt(L[i - 1]), p) : pre, b = i < L.length - 1 ? dir(p, nodeAt(L[i + 1])) : post; if (!a) a = b; if (!b) b = a;
      if (a.x === b.x && a.z === b.z) out.push({ x: p.x - a.z * 2, z: p.z + a.x * 2, v: 12 }); else { out.push({ x: p.x - a.z * 1.6 - a.x * 6.5, z: p.z + a.x * 1.6 - a.z * 6.5, v: 6 }); var r = -a.z * b.x + a.x * b.z > 0; out.push({ x: p.x + (-a.z - b.z) * 0.8 + (b.x - a.x) * (r ? 1.6 : 1.1), z: p.z + (a.x + b.x) * 0.8 + (b.z - a.z) * (r ? 1.6 : 1.1), v: 5 }); out.push({ x: p.x - b.z * 1.8 + b.x * 6.5, z: p.z + b.x * 1.8 + b.z * 6.5, v: 6 }); } } return out;
  }
  function dir(a, b) { var d = hyp(b.x - a.x, b.z - a.z); return { x: Math.round((b.x - a.x) / d), z: Math.round((b.z - a.z) / d) }; }
  // the sea road as one loop, as the traffic drives it (js/03yf-seatraffic.js)
  function seaAt(s) { var r = 5.0, a = Math.PI * r; s = (s % (4 * SZ + 2 * a) + 4 * SZ + 2 * a) % (4 * SZ + 2 * a); if (s < 2 * SZ) return { x: -r, z: -SZ + s, v: 14 }; s -= 2 * SZ; if (s < a) return { x: -r * Math.cos(s / r), z: SZ + r * Math.sin(s / r), v: 3.6 }; s -= a; if (s < 2 * SZ) return { x: r, z: SZ - s, v: 14 }; s -= 2 * SZ; return { x: r * Math.cos(s / r), z: -SZ - r * Math.sin(s / r), v: 3.6 }; }
  function seaS(side, z) { return side < 0 ? z + SZ : 2 * SZ + Math.PI * 5 + SZ - z; }
  var SEAL = 4 * SZ + 10 * Math.PI;
  function seaLine(s0, s1) { var L = [], d = ((s1 - s0) % SEAL + SEAL) % SEAL, n = Math.max(1, Math.ceil(d / 6)); for (var i = 1; i <= n; i++) L.push(seaAt(s0 + d * i / n)); return L; }
  function there(stop) {      // out of the bay to them
    var out = [{ x: -63.5, z: 10.4, v: 4 }, { x: -66.4, z: 7.6, v: 3 }, { x: -65.6, z: 3.8, v: 3 }, { x: -61.5, z: 2, v: 4 }, { x: -52, z: 2, v: 9 }], from = N(1, 2), a0 = N(0, 2), L, e; L = null;
    if (stop.sea) {
      [0, 4].forEach(function (j) { var q = streets(from, a0, function (p, n) { return n === N(0, j); }), s0 = seaS(-1, NZ[j]), s1 = seaS(stop.side, stop.z), d = ((s1 - s0) % SEAL + SEAL) % SEAL; if (d < 12) d += SEAL; if (q && (!L || d < e.d)) { L = q; e = { j: j, d: d, s0: s0, s1: s1 }; } });
      out = out.concat(line(L, { x: 1, z: 0 }, { x: 1, z: 0 })); var z = NZ[e.j]; out.push({ x: -31, z: z, v: 6 }, { x: -17, z: z, v: 6 }, { x: -10, z: z + 0.4, v: 4 }, { x: -6, z: z + 3, v: 4 }, { x: -5, z: z + 7, v: 6 }); out = out.concat(seaLine(e.s0 + 7, e.s1)); return { L: out, s: e.s1 };
    }
    var m = function (p, n) { var q = nodeAt(p), r = nodeAt(n); return stop.ns !== undefined ? q.x === stop.x && r.x === stop.x && (stop.z - q.z) * (stop.z - r.z) < 0 : q.z === stop.z && r.z === stop.z && (stop.x - q.x) * (stop.x - r.x) < 0; };
    L = streets(from, a0, m); if (!L) return null; var p1 = nodeAt(L[L.length - 1]), p0 = nodeAt(L[L.length - 2]), d1 = dir(p0, p1); out = out.concat(line(L.slice(0, -1), { x: 1, z: 0 }, d1)); out.push({ x: stop.x - d1.z * 2.2, z: stop.z + d1.x * 2.2, v: 0 }); return { L: out, prev: L[L.length - 2], node: L[L.length - 1], d: d1 };
  }
  function back(way) {      // and to casualty: into the bay from the avenue
    var out = [], L, z, b, home = function (p, n) { return p === N(0, 2) && n === N(0, 3) || p === N(0, 3) && n === N(0, 2); },
      best = function (p, n) { var a = streets(p, n, function (x, y) { return x === N(0, 2) && y === N(0, 3); }), c = streets(p, n, function (x, y) { return x === N(0, 3) && y === N(0, 2); }); return !c || a && a.len - 64 < c.len - 11 ? a : c; };          // (casualty is near the south end of that block)
    if (way.s !== undefined) { var a = [0, 4].map(function (j) { var s1 = seaS(-1, NZ[j] - 9), d = ((s1 - way.s) % SEAL + SEAL) % SEAL; return { j: j, s1: s1, d: d }; }).sort(function (x, y) { return x.d - y.d; })[0]; z = NZ[a.j]; out = seaLine(way.s, a.s1); var e = a.j ? 0 : 1; out.push({ x: -5.4, z: z - 5 - e * 1.6, v: 4 }, { x: -8, z: z - 1.2 - e * 1.1, v: 3.6 }, { x: -13, z: z - e * 1.6, v: 4.5 }, { x: -18, z: z, v: 6 }, { x: -31, z: z, v: 6 }); b = -1; L = best(b, N(0, a.j)); out = out.concat(line(L.slice(0, -1), { x: -1, z: 0 }, dir(nodeAt(L[L.length - 2]), nodeAt(L[L.length - 1])))); }
    else { L = home(way.prev, way.node) && Math.abs(way.from - 10.5) > 14 && (way.from - 10.5) * way.d.z < 0 ? [way.prev, way.node] : best(way.prev, way.node); out = L[0] === way.prev ? [] : line(L.slice(0, -1), way.d, dir(nodeAt(L[L.length - 2]), nodeAt(L[L.length - 1]))); }
    var north = nodeAt(L[L.length - 2]).z > 10; if (north) out.push({ x: -37.4, z: 24, v: 7 }, { x: -38, z: 16.5, v: 4 }, { x: -41.2, z: 11.8, v: 3.6 }, { x: -46, z: 10.6, v: 4 }); else { while (out.length && out[out.length - 1].z > 3 && out[out.length - 1].x > -46) out.pop(); out.push({ x: -41.4, z: 5.4, v: 4 }, { x: -43.2, z: 8.7, v: 3.4 }, { x: -47, z: 10.4, v: 4 }); } out.push({ x: -53, z: 10.5, v: 3 }, { x: BAY.x, z: BAY.z, v: 0 }); return out;
  }

  /* ================= driving ================= */
  function drive(dt) {
    var D = C.way, m = C.mesh.position, i, yaw = C.yaw; if (!D) return true; var L = D.L; if (C.kick) return false;
    var a = D.i ? L[D.i - 1] : D.start, b = L[D.i]; for (;;) { var ux = b.x - a.x, uz = b.z - a.z, l = hyp(ux, uz) || 1e-6, t = ((m.x - a.x) * ux + (m.z - a.z) * uz) / l / l; if (t < 1 || D.i >= L.length - 1) break; D.i++; a = b; b = L[D.i]; }
    t = clamp(t, 0, 1); var v = Math.abs(C.speed), la = 3.2 + v * 0.42, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, dist = hyp(b.x - m.x, b.z - m.z), vmax = 14, left = la, j = D.i, px = x, pz = z;
    for (i = D.i, l = dist; i < L.length; i++) { if (i > D.i) l += hyp(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); var w = Math.sqrt(L[i].v * L[i].v + 2 * 3.2 * Math.max(0, l - (L[i].v ? 1 : 0.15))); if (w < vmax) vmax = w; if (l > 60) break; }
    while (j < L.length) { l = hyp(L[j].x - px, L[j].z - pz); if (l >= left) { px += (L[j].x - px) / l * left; pz += (L[j].z - pz) / l * left; left = 0; break; } left -= l; px = L[j].x; pz = L[j].z; j++; }
    if (left > 0 && L.length > 1) { var q = L[L.length - 2], e = L[L.length - 1]; l = hyp(e.x - q.x, e.z - q.z) || 1; px += (e.x - q.x) / l * left; pz += (e.z - q.z) / l * left; }
    // round whatever stands in the lane, if there is room on the other side of it
    D.off = D.off || 0; var sx = Math.sin(yaw), sz = Math.cos(yaw), sea = D.sea && Math.abs(m.x) < 8 ? Math.abs(m.z) < SZ - 14 : dist > 11 && b.v > 4 || D.want && dist > 7, G = ahead(m, sx, sz, 5 + v * 1.5); if (G < 3 + v * 1.1) { D.wait = (D.wait || 0) + dt; vmax = Math.min(vmax, Math.max(0, (G - 1.4) / 1.1)); if (sea && D.wait > 0.5 && !D.want) { D.want = -2.6; D.wantT = 4; } if (D.wait > 2.5 && LVS.Audio && LVS.Audio.horn) { D.wait = 0.6; D.long = (D.long || 0) + 1; if (hyp(m.x - st.player.x, m.z - st.player.z) < 60) LVS.Audio.horn(); } } else D.wait = 0;
    if (D.want) { D.wantT -= dt; if (D.wantT <= 0 && ahead(m, sx, sz, 14) > 13) D.want = 0; if (!sea) D.want = 0; } D.off += clamp((D.want || 0) - D.off, -dt * 1.8, dt * 1.8); px -= sz * D.off; pz += sx * D.off;
    var al = turn(yaw, Math.atan2(px - m.x, pz - m.z)), k = clamp(2 * Math.sin(al) / la, -0.23, 0.23); vmax = Math.min(vmax, Math.sqrt(3.4 / Math.max(0.004, Math.abs(k))));
    C.speed += clamp(vmax - C.speed, -7 * dt, 3.4 * dt); C.speed = Math.max(0, C.speed); C.yaw = yaw + C.speed * k * dt; m.x += Math.sin(C.yaw) * C.speed * dt; m.z += Math.cos(C.yaw) * C.speed * dt; place();
    if (C.speed < 0.2 && D.wait > 0.4 && hyp(L[L.length - 1].x - m.x, L[L.length - 1].z - m.z) < 16 && run && run.p === "out") { D.near = (D.near || 0) + dt; if (D.near > 1.6) return true; }      // as near as the others let it
    // (pushing against something and getting nowhere is standing still too)
    D.pt = (D.pt || 0) + dt; if (D.pt > 1.5) { D.stood = D.px !== undefined && hyp(m.x - D.px, m.z - D.pz) < 0.25; D.px = m.x; D.pz = m.z; D.pt = 0; } var stands = C.speed < 0.2 || D.stood;
    if (stands) D.stuck = (D.stuck || 0) + dt; else D.stuck = Math.max(0, (D.stuck || 0) - dt * 0.4);
    if (stands) D.still = (D.still || 0) + dt; else D.still = Math.max(0, (D.still || 0) - dt);
    if (D.i >= L.length - 1 && (dist < 0.5 || t >= 0.999 || dist < 2.5 && C.speed < 0.15)) { C.speed = 0; return true; }
    if (D.still > 3) aside(m, Math.sin(yaw), Math.cos(yaw), dt);
    if (D.still > 14 || D.long > 6) { D.jam = (D.jam || 0) + 1; if (sea) D.want = D.want === -2.6 ? 1.6 : -2.6, D.wantT = 6; D.still = D.long = 0; var ec = LVS.Physics.resolveCircle(b.x, b.z, 1.2); if (D.jam > 2 || !looked(m.x, m.z) || !looked(b.x, b.z)) { D.jam = 0; m.x = ec.x; m.z = ec.z; var nx = L[Math.min(L.length - 1, D.i + 1)]; if (nx !== b) C.yaw = Math.atan2(nx.x - b.x, nx.z - b.z); if (D.i < L.length - 1) D.i++; place(); } }       // wedged in: carried on from the next corner, out of your sight
    return false;
  }
  // whoever is standing about in its way steps to the side
  function aside(m, sx, sz, dt) {
    function go1(q) { var dx = q.x - m.x, dz = q.z - m.z, f = dx * sx + dz * sz, l = dx * sz - dz * sx; if (f < 0 || f > 8 || Math.abs(l) > 1.7) return; var k = (l < 0 ? -1 : 1) * 1.3 * dt, c = LVS.Physics.resolveCircle(q.x + sz * k, q.z - sx * k, 0.26); q.x = c.x; q.z = c.z; }
    (st.peds || []).forEach(function (q) { if (!q.off && !q.ko) go1(q); }); (st.residents || []).forEach(function (R) { if (!R.ride && !R.inside && !R.ctl && !R.played) go1(R); });
  }
  function looked(x, z) { return hyp(st.player.x - x, st.player.z - z) < 55; }
  function place() { var m = C.mesh.position, y = LVS.Physics.groundY(m.x, m.z); m.y += (y - m.y) * 0.25; C.mesh.rotation.y = C.yaw; }
  function ahead(m, sx, sz, r) {
    var best = 99, near = 1.15 - Math.min(0.3, ((C.way && C.way.stuck) || 0) * 0.04);      // the longer it stands, the finer the driver judges the gap
    function test(x, z, w) { var dx = x - m.x, dz = z - m.z, f = dx * sx + dz * sz - 2.7 - w; if (f > -2 && f < r && Math.abs(dx * sz - dz * sx) < near + w) best = Math.min(best, Math.max(0, f)); }
    st.cars.concat(st.police || []).forEach(function (c) { if (c === C || c.onFerry || c.sunk) return; var q = c.mesh.position; if (Math.abs(q.x - m.x) + Math.abs(q.z - m.z) > r + 16) return; var f = LVS.Vehicles.footprint(c), y = c.mesh.rotation.y; for (var i = -1; i <= 1; i++) test(q.x + Math.sin(y) * f.hz * 0.75 * i, q.z + Math.cos(y) * f.hz * 0.75 * i, f.hx * 0.95); });
    var p = st.player; if (!p.inVehicle && !st.away) test(p.x, p.z, 0.4); (st.peds || []).forEach(function (q) { if (!q.off) test(q.x, q.z, 0.35); }); (st.residents || []).forEach(function (R) { if (!R.ride && !R.inside) test(R.x, R.z, 0.35); }); return best;
  }
  // how far behind them the siren is, for whoever drives on the sea road (js/03yf-seatraffic.js): they get a move on
  function behind(x, z, yaw) { if (!C || !C.sirenOn || !(C.speed > 0.5)) return false; var m = C.mesh.position, dx = m.x - x, dz = m.z - z, f = dx * Math.sin(yaw) + dz * Math.cos(yaw); return f < 0 && f > -45 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 6; }

  /* ================= the ambulance itself ================= */
  function build() {
    if (built) return true; if (!LVS.Fleet || !LVS.Fleet.model || !LVS.Fleet.model("alsambulance") || !st.cars || !LVS.City.places().length) return false; built = true;
    var g = LVS.Fleet.make("alsambulance", { seed: "city-108" }); g.userData.fkey = "city-108"; g.userData.noEdit = false; st.scene.add(g); g.rotation.order = "YXZ";
    C = { mesh: g, lane: -2.2, isPlayer: false, isPolice: false, enterable: false, desc: "108 ambulance", radius: g.userData.radius, speed: 0, cruise: 8, yaw: BAY.yaw, key: "city-108", ems: true, sirenOn: false, traffic: { ems: true, driver: null, path: [], pi: 0, pax: [], state: "parked", kind: "ambulance", c: null } }; C.traffic.c = C; g.position.set(BAY.x, 0.15, BAY.z); place(); st.cars.push(C);
    var b = LVS.City.places().filter(function (p) { return p.id === "hospital"; })[0]; b = b && b.building; if (b) for (var i = 0; i < 5; i++) { var lx = 9.6 + (4 - i) * 2.25, w = function (x, z) { return { x: b.ox + x * b.c + z * b.s, z: b.oz - x * b.s + z * b.c }; }; WARD.push({ at: w(lx, -7.66), side: w(lx, -5.4), foot: w(lx, -5.1), head: Math.atan2(w(lx, -8).x - w(lx, -7).x, w(lx, -8).z - w(lx, -7).z), who: null }); }
    porch(); S = stretcher(); return true;
  }
  function porch() {       // the casualty door: a canopy to back up under, a red board that glows at night
    var K = LVS.Garage, M = K.mats(), B = new K.Bin(), I = new K.Bin(), g = new THREE.Group(), y = 0.15; g.name = "casualty"; g.userData.noEdit = true; K.box(B, -61.2, -54.8, y + 2.85, y + 3.0, 14.3, 17.45, 0xdfe2e0); K.box(B, -61.2, -54.8, y + 2.72, y + 3.06, 14.22, 14.3, 0xb8202a); [-61, -55].forEach(function (x) { K.box(I, x - 0.06, x + 0.06, y, y + 2.85, 14.4, 14.52, 0xd6dadc); LVS.Physics.addRect(x - 0.08, x + 0.08, 14.38, 14.54, "building", 3); }); K.box(B, -59.4, -56.6, y - 0.02, y + 0.02, 14.4, 17.5, 0x8a8c88);
    var s = K.board(4.6, 0.72, function (c, w, h) { c.fillStyle = "#b8202a"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.fillRect(h * 0.28, h * 0.4, h * 0.44, h * 0.2); c.fillRect(h * 0.4, h * 0.28, h * 0.2, h * 0.44); K.letters(c, "अपघात विभाग · CASUALTY", w * 0.55, h * 0.36, h * 0.38, "#fff"); K.letters(c, "24 HOURS · AMBULANCE 108 · KEEP CLEAR", w * 0.55, h * 0.76, h * 0.2, "#ffe9c9", null, "700"); }, 1024); s.position.set(-58, y + 3.42, 14.26); s.rotation.y = Math.PI; s.material.emissiveMap = s.material.map; s.material.emissive.set(0xffffff); s.material.emissiveIntensity = 0; g.add(s); g.userData.sign = s.material;
    var bay = K.board(9.5, 3, function (c, w, h) { c.strokeStyle = "#e2b91e"; c.lineWidth = h * 0.045; c.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92); K.letters(c, "AMBULANCE", w * 0.5, h * 0.52, h * 0.42, "#e2b91e"); c.globalCompositeOperation = "destination-out"; for (var i = 0; i < 900; i++) { c.globalAlpha = Math.random() * 0.8; c.fillRect(Math.random() * w, Math.random() * h, Math.random() * 7, Math.random() * 3); } }, 768); bay.rotation.x = -Math.PI / 2; bay.position.set(-58.5, y + 0.012, 10.5); bay.rotation.z = Math.PI; bay.material.transparent = true; bay.material.depthWrite = false; bay.material.polygonOffset = true; bay.material.polygonOffsetFactor = -2; bay.castShadow = false; bay.receiveShadow = true; g.add(bay);
    g.add(B.mesh(M.plain)); g.add(I.mesh(M.metal)); st.scene.add(g); tray = g;
    K.props().then(function (q) { var o = q.wheelchair_01; if (!o) return; var h = new THREE.Group(), c = o.clone(true); c.position.set(0, 0, 0); h.add(c); h.position.set(-60.35, y, 16.6); h.rotation.y = 2.7; h.traverse(function (m) { m.userData.noEdit = true; if (m.isMesh) m.castShadow = m.receiveShadow = true; }); g.add(h); LVS.Physics.addRect(-60.75, -59.95, 16.2, 17.1, "prop", 0.9); });
  }
  function stretcher() {
    var K = LVS.Garage, M = K.mats(), g = new THREE.Group(), top = new THREE.Group(), leg = new THREE.Group(), B = new K.Bin(), O = new K.Bin(), L = new K.Bin(), k; g.name = "stretcher"; g.userData.noEdit = true;
    [-0.27, 0.27].forEach(function (x) { K.pipe(B, [x, 0, -0.98], [x, 0, 0.98], 0.016, 0xc9ced2); K.pipe(B, [x, 0.17, -0.5], [x, 0.17, 0.3], 0.011, 0xc9ced2); [-0.5, -0.1, 0.3].forEach(function (z) { K.pipe(B, [x, 0, z], [x, 0.17, z], 0.009, 0xc9ced2); }); }); [-0.98, -0.3, 0.4, 0.98].forEach(function (z) { K.pipe(B, [-0.27, 0, z], [0.27, 0, z], 0.014, 0xc9ced2); }); [-1, 1].forEach(function (s) { K.pipe(B, [-0.2, 0.0, s * 0.98], [-0.2, 0.02, s * 1.16], 0.013, 0x26282b); K.pipe(B, [0.2, 0.0, s * 0.98], [0.2, 0.02, s * 1.16], 0.013, 0x26282b); K.pipe(B, [-0.2, 0.02, s * 1.16], [0.2, 0.02, s * 1.16], 0.013, 0x26282b); });
    var mt = new THREE.CapsuleGeometry(0.25, 1.4, 4, 12); mt.rotateX(Math.PI / 2); mt.scale(1, 0.16, 1.02); O.add(mt, K.mat4(0, 0.045, 0), 0xc9450a); var pl = new THREE.CapsuleGeometry(0.1, 0.22, 4, 10); pl.rotateZ(Math.PI / 2); pl.scale(1, 0.42, 1); O.add(pl, K.mat4(0, 0.1, 0.72), 0xf4f5f2);
    [-1, 1].forEach(function (s) { K.pipe(L, [-0.24, 0, s * 0.8], [-0.24, -0.62, s * 0.62], 0.014, 0xb4babf); K.pipe(L, [0.24, 0, s * 0.8], [0.24, -0.62, s * 0.62], 0.014, 0xb4babf); K.pipe(L, [-0.24, -0.62, s * 0.62], [0.24, -0.62, s * 0.62], 0.012, 0xb4babf); [-0.24, 0.24].forEach(function (x) { var w = new THREE.CylinderGeometry(0.075, 0.075, 0.032, 16); L.add(w, K.mat4(x, -0.66, s * 0.62, 0, 0, Math.PI / 2), 0x1b1c1e); }); }); K.pipe(L, [-0.24, -0.05, -0.75], [-0.24, -0.6, 0.6], 0.011, 0xb4babf); K.pipe(L, [0.24, -0.05, -0.75], [0.24, -0.6, 0.6], 0.011, 0xb4babf);
    M.pad = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }); top.add(B.mesh(M.metal)); top.add(O.mesh(M.pad)); leg.add(L.mesh(M.metal)); g.add(top); g.add(leg); for (k = 0; k < 2; k++) { var sb = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 4, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 })); sb.scale.y = 0.98; sb.position.set(0, 0.06, k ? -0.45 : 0.22); sb.visible = false; sb.userData.noEdit = true; top.add(sb); (g.userData.belts = g.userData.belts || []).push(sb); }
    g.userData.leg = leg; g.visible = false; st.scene.add(g); return { g: g, x: 0, z: 0, yaw: 0, h: 0.75 };
  }
  // stretcher at x, z, its head towards yaw, its deck h above the ground
  function setTray(x, z, yaw, h, base) { S.x = x; S.z = z; S.yaw = yaw; S.h = h; var y = (base === undefined ? LVS.Physics.groundY(x, z) : base); S.y = y + h; S.g.position.set(x, S.y, z); S.g.rotation.y = yaw; S.g.userData.leg.scale.y = clamp(h / 0.735, 0.16, 1.05); S.g.visible = true; }
  /* The two back doors: the triangles of the body behind the last pillar, hung on hinges.
     (its close-up body only: from afar nobody can see into it) */
  function hang() {
    if (doors) return; var F = C.mesh.userData.fleet; LVS.Fleet.level(C.mesh, 1); if (!F.near) return; doors = [-1, 1].map(function (s) { var h = new THREE.Group(); h.position.set(s * 0.9, 0, -2.69); h.userData.s = s; F.near.add(h); return h; });
    F.near.children.slice().forEach(function (o) {
      if (!o.isMesh || !o.geometry.index) return; var G = o.geometry, P0 = G.attributes.position, I = G.index, N0 = G.attributes.normal, glass = o.material.name === "fleet-glass", keep = [], D = [[], []], i, j; o.updateMatrix(); var V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (i = 0; i < I.count; i += 3) { var on = true, cx = 0; for (j = 0; j < 3; j++) { var v = V[j].fromBufferAttribute(P0, I.getX(i + j)).applyMatrix4(o.matrix); cx += v.x; if (v.z > -2.6 || !glass && (Math.abs(v.x) > 0.86 || v.y < 0.6 || v.y > 2.16)) on = false; }
        if (on && o.material.name === "fleet-parts" && N0.getZ(I.getX(i)) > 0.3) continue;      // the lining's old back: the doors have their own
        var to = on ? D[cx < 0 ? 0 : 1] : keep; to.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
      if (!D[0].length && !D[1].length) return; function sub(ix) { var g = new THREE.BufferGeometry(); Object.keys(G.attributes).forEach(function (a) { g.setAttribute(a, G.attributes[a]); }); g.setIndex(ix); g.boundingSphere = G.boundingSphere; return g; }
      o.geometry = sub(keep); [0, 1].forEach(function (k) { if (!D[k].length) return; var m = new THREE.Mesh(sub(D[k]), o.material); m.position.copy(o.position).sub(doors[k].position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.castShadow = o.castShadow; m.renderOrder = o.renderOrder; m.userData.noEdit = true; doors[k].add(m); });
    }); doors.forEach(lining);
  }
  // the inside of a door: a grey pressed panel round the window, a pocket, the handle, black rubber at the edge
  function lining(h) {
    var s = h.userData.s, S0 = new THREE.Shape(), H0 = new THREE.Path(), P0 = [[0.015, 0.62], [0.85, 0.62], [0.85, 1.9], [0.8, 2.13], [0.015, 2.14]], W0 = [[0.09, 1.27], [0.76, 1.27], [0.76, 1.88], [0.72, 2.02], [0.09, 2.02]];
    P0.forEach(function (p, i) { S0[i ? "lineTo" : "moveTo"](s * p[0], p[1]); }); S0.closePath(); W0.forEach(function (p, i) { H0[i ? "lineTo" : "moveTo"](s * p[0], p[1]); }); H0.closePath(); S0.holes.push(H0);
    var K = [new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: 0.55, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.3, metalness: 0.8 })];
    function put(g, m, x, y, z) { var q = new THREE.Mesh(g, m); q.position.set(x - s * 0.9, y, z + 2.69); q.castShadow = q.receiveShadow = true; q.userData.noEdit = true; h.add(q); }
    put(new THREE.ExtrudeGeometry(S0, { depth: 0.032, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), K[0], 0, 0, -2.678);
    put(new THREE.BoxGeometry(0.018, 1.5, 0.03), K[1], s * 0.012, 1.38, -2.66); put(new THREE.BoxGeometry(0.6, 0.3, 0.02), K[0], s * 0.43, 0.93, -2.636); put(new THREE.BoxGeometry(0.6, 0.012, 0.024), K[1], s * 0.43, 1.085, -2.634);
    put(new THREE.BoxGeometry(0.17, 0.028, 0.03), K[2], s * 0.16, 1.17, -2.628); put(new THREE.BoxGeometry(0.03, 1.4, 0.03), K[2], s * 0.055, 1.38, -2.63);
  }
  function swing(a) { C.doorA = a; if (doors) doors.forEach(function (h) { h.rotation.y = h.userData.s * -1.9 * a; }); }
  function loc(x, z) { var m = C.mesh.position, s = Math.sin(C.yaw), c = Math.cos(C.yaw); return { x: m.x + x * c + z * s, z: m.z - x * s + z * c }; }

  /* ================= the crew ================= */
  function crew() { if (!P()) return []; var L = P().residents().filter(function (R) { return R.job && R.job.kind === "paramedic" && !R.played && R.root && !(R.ctl && !R.ctl.ems); }); L.sort(function (a, b) { return (b.job.sd.pilot ? 1 : 0) - (a.job.sd.pilot ? 1 : 0); }); return L.slice(0, 2); }
  function aboard(R, i) { var u = C.mesh.userData, s = i ? u.seats[0] : u.driverSeat, w = loc(s.x, s.z); R.ctl = null; R.ctlClip = null; R.ctlLie = 0; R.ctlMove = false; R.path = []; R.vx = R.vz = 0; if (!R.ride) R.ride = { ems: true, where: "in the 108 ambulance" }; R.x = w.x; R.z = w.z; R.yaw = R.face = C.yaw; R.rideY = C.mesh.position.y + (s.f || 0); R.seatH = s.y - (s.f || 0); R.pose = i ? "carride" : "cardrive"; R.state = "ride"; }
  function getOut(R, i) { hold(R); var u = C.mesh.userData, s = i ? u.seats[0] : u.driverSeat, w = loc(s.x + (i ? 0.95 : -0.95), s.z + 0.1), q = LVS.Physics.resolveCircle(w.x, w.z, 0.25); R.x = q.x; R.z = q.z; }
  var KN = { hipsY: -0.42, spineX: 0.42, headPitch: 0.3, thLX: -1.85, shLX: 1.9, thRX: -0.3, shRX: 2.0, uArmLX: -0.95, fArmLX: -0.45, uArmRX: -0.85, fArmRX: -0.5 }, PU = { uArmLX: -0.62, fArmLX: -0.75, uArmRX: -0.62, fArmRX: -0.75, spineX: 0.08 };
  var CARE = { pose: { frames: [KN, Object.assign({}, KN, { uArmRX: -1.1, fArmRX: -0.35, headY: 0.15 }), Object.assign({}, KN, { uArmLX: -1.12, uArmRX: -0.75, headY: -0.1 }), KN], duration: 2.2, loop: true } }, STAND = { pose: { frames: [PU, Object.assign({}, PU, { headY: 0.12 }), PU], duration: 3, loop: true } };

  /* ================= one call, from start to end ================= */
  function go(name) { run.p = name; run.t = 0; run.f = null; run.out = false; }      // out: the crew has got out, once a stage (not by the clock: a slow phone's first frame is longer than that)
  function begin(k) {
    if (k.at) return beginAway(k); var W = crew(); if (!W.length) return false; var w = there(k.stop); if (!w) return false; run = { k: k, crew: W, way: w, p: "call", t: 0 }; k.stage = "coming"; W.forEach(function (R, i) { if (hyp(R.x - BAY.x, R.z - BAY.z) > 14 || R.ride) { hold(R); R.x = DOOR.x + (i ? 0.45 : -0.45); R.z = DOOR.z + 1.4 + i; } else hold(R); }); return true;
  }
  // in a real place: first the way (looked for a little each frame, and four times over: cars may stand in the way just now), then the crew's bodies, then it sets out
  function beginAway(k) {
    if (!EP().ready() || T < k.next) return false; if (!k.way) { if (!k.Q) k.Q = EP().plan(k); var w = EP().think(k.Q); if (w === "wait") return false; if (!w) { k.no = (k.no || "") + k.Q.no + "|"; if (k.Q.L.length && (k.tries = (k.tries || 0) + 1) < 4) { k.Q = null; k.next = T + 3; return false; } k.none = true; return false; } k.way = w; k.wayT = T; }
    var W = EP().crew(); if (!W) { if (T - k.wayT > 20) k.none = true; return false; } if (T - k.wayT > 6) { k.way = k.Q = null; return false; }      // (you have moved meanwhile: it might set out in your sight)
    run = { k: k, crew: W, way: k.way, p: "call", t: 0, at: k.at }; k.stage = "coming"; EP().start(C, k.way); W.forEach(function (R, i) { hold(R); aboard(R, i); }); return true;
  }
  /* no ambulance can get there (or it has been a long time coming): one of those about comes over and helps them up */
  function help(k, dt) {
    var w = k.w, H = k.H; if (!k.asked) {
      k.asked = true; k.ht = k.hc = 0; H = LVS.Locals ? LVS.Locals.near().filter(function (R) { return R !== w && LVS.Children.carHurts(R) && R.role === "adult" && !R.rec && !R.talk && !R.ctl && !R.gest && !R.group && !R.ride && hyp(R.x - w.x, R.z - w.z) < 40; }).sort(function (a, b) { return hyp(a.x - w.x, a.z - w.z) - hyp(b.x - w.x, b.z - w.z); })[0] : null;
      if (H) { var h = w.yaw + Math.PI, x = w.x + Math.sin(h) * 0.9, z = w.z + Math.cos(h) * 0.9, d = hyp(H.x - x, H.z - z) || 1; k.path = nav(H.x, H.z, x + (H.x - x) / d * 0.7, z + (H.z - z) / d * 0.7, 0.26); if (k.path) { hold(H); LVS.Locals.touch(H); k.H = H; k.cx = x; k.cz = z; } else H = null; }
    }
    if (!H && !k.A && k.ht < 25 && (k.hc -= dt) <= 0) { k.hc = 1; var c = w.yaw + Math.PI; k.A = LVS.CityLife.aid(w.x + Math.sin(c) * 0.9, w.z + Math.cos(c) * 0.9); }      // (none of the residents: a passer-by, as soon as one is near)
    k.ht += dt; if (!H && (k.A ? !k.A.done && k.ht < 60 : k.ht < 25)) return; if (H && H.played) k.H = H = null; if (H && k.ht < 40) { if (!walk(H, k.path, 2, dt)) return; H.face = Math.atan2(k.cx - H.x, k.cz - H.z); H.ctlClip = CARE; H.ctlT = k.ht; if ((k.hc += dt) < 4) return; }
    toast("🤝 " + (H ? H.first + " helps " + nameOf(w) + " to their feet." : nameOf(w).replace(/^a /, "The ") + (k.A ? " is helped to their feet." : " gets up again."))); if (H) { k.H = null; free(H); } cases.splice(cases.indexOf(k), 1); if (w.crowd) w.up = true; else if (w.ctl) w.ctl.downT = 0.5;
  }
  // the stretcher along a path, its two bearers at the ends of it
  function wheel(path, v, dt, load) {
    var t = path[0], W = run.crew, d; if (t) { var dx = t.x - S.x, dz = t.z - S.z; d = hyp(dx, dz); var s = Math.min(d, v * dt), y = Math.atan2(dx, dz), e = turn(S.yaw, y); S.yaw += clamp(e, -dt * 2.2, dt * 2.2); if (Math.abs(e) > 0.9) s *= 0.25; if (d > 1e-4) setTray(S.x + dx / d * s, S.z + dz / d * s, S.yaw, 0.75); if (d < 0.08 + s) path.shift(); }
    var sx = Math.sin(S.yaw), cz = Math.cos(S.yaw); W.forEach(function (R, i) { var o = i ? -1.42 : 1.42, x = S.x + sx * o, z = S.z + cz * o, q = LVS.Physics.resolveCircle(x, z, 0.2), m = hyp(q.x - R.x, q.z - R.z), L = Math.min(m, 2.6 * dt); R.x += m > 1e-4 ? (q.x - R.x) / m * L : 0; R.z += m > 1e-4 ? (q.z - R.z) / m * L : 0; R.face = S.yaw; R.ctlMove = !!t; R.ctlSpeed = v; R.ctlClip = t ? null : STAND; R.ctlT = run.t; });
    if (load) lay(load, S.x, S.z, S.yaw, S.y + 0.07); return !path.length;
  }
  var STEP = {
    call: function (r, dt) { var ok = true; if (r.at) { if (r.t > 1) { C.sirenOn = true; go("out"); } return; } if (r.t < 2.5) return; r.crew.forEach(function (R, i) { var u = C.mesh.userData, s = i ? u.seats[0] : u.driverSeat; if (!r.f) r.f = []; if (!r.f[i]) { var w = loc(s.x + (i ? 0.85 : -0.85), s.z + 0.1); r.f[i] = nav(R.x, R.z, w.x, w.z, 0.22) || [w]; } if (R.ride) return; if (walk(R, r.f[i], 2.6, dt) || r.t > 14) aboard(R, i); else ok = false; }); if (ok) { C.way = { L: r.way.L, i: 0, start: { x: C.mesh.position.x, z: C.mesh.position.z }, sea: !!r.k.stop.sea }; C.sirenOn = true; go("out"); } },
    out: function () { if (run.at) { var d = EP().drive(C, run.dt), v = run.k, m = C.mesh.position; if (!d) return; if (d === "gone") return abort(); if (d === "stuck" && hyp(m.x - v.x, m.z - v.z) > 90) { v.none = true; v.stage = "down"; run.k = null; return away(); } hang(); go("open"); v.stage = "here"; return; } if (drive(run.dt)) { var k = run.k; C.way = null; hang(); go("open"); k.stage = "here"; } },
    open: function (r, dt) {
      var o = clamp((r.t - 1.2) / 1, 0, 1), k = r.k, b; if (!r.out) { r.out = true; r.crew.forEach(getOut); return; } swing(o); if (!r.f) r.f = r.crew.map(function (R, i) { var w = loc(i ? 0.75 : -0.75, -4.6); return nav(R.x, R.z, w.x, w.z, 0.22) || [w]; }); r.crew.forEach(function (R, i) { walk(R, r.f[i], 2, dt); });
      if (r.t > 2.6) { var e = clamp((r.t - 2.6) / 1.6, 0, 1), z = -1.6 - e * 2.5; b = loc(-0.2 * (1 - e), z); setTray(b.x, b.z, C.yaw + Math.PI, 0.6 + (e > 0.75 ? 0.15 * (e - 0.75) * 4 : 0) + (z > -3.4 ? 0 : 0), undefined); if (e >= 1) { if (!k.held && !claim(k)) return abort(); var q = side(k); r.path = ways(q); go("reach"); } }
    },
    reach: function (r, dt) { if (wheel(r.path, 1.75, dt) || r.t > (r.far || 60)) { r.y0 = S.yaw; go("care"); } },
    care: function (r, dt) {
      var k = r.k, t = r.t, e = turn(S.yaw, r.y1 === undefined ? (r.y1 = near2(k.head, S.yaw)) : r.y1); S.yaw += clamp(e, -dt * 1.5, dt * 1.5); setTray(S.x, S.z, S.yaw, 0.75 - 0.5 * clamp((t - 0.6) / 1.2, 0, 1)); if (r.y1 === undefined) return;
      if (!r.f) { var hx = Math.sin(k.head), hz = Math.cos(k.head), ox = k.x - S.x, oz = k.z - S.z, l = hyp(ox, oz) || 1; r.f = r.crew.map(function (R, i) { var w = { x: k.x + ox / l * 0.55 + hx * (i ? 0.42 : -0.5), z: k.z + oz / l * 0.55 + hz * (i ? 0.42 : -0.5) }; return nav(R.x, R.z, w.x, w.z, 0.2) || [w]; }); }
      r.crew.forEach(function (R, i) { if (walk(R, r.f[i], 1.8, dt)) { R.face = Math.atan2(k.x - R.x, k.z - R.z); R.ctlClip = CARE; R.ctlT = t + i; } }); lay(k, k.x, k.z, k.head, null); if (t > 7) { r.a = { x: k.x, z: k.z, h: k.head }; go("lift"); }
    },
    lift: function (r, dt) {
      var k = r.k, e = clamp(r.t / 1.8, 0, 1), s = e * e * (3 - 2 * e), g = LVS.Physics.groundY(k.x, k.z); void dt; lay(k, r.a.x + (S.x - r.a.x) * s, r.a.z + (S.z - r.a.z) * s, r.a.h + turn(r.a.h, S.yaw) * s, g + (S.y + 0.07 - g) * s + Math.sin(e * Math.PI) * 0.22); S.g.userData.belts.forEach(function (b) { b.visible = e >= 1; });
      if (e >= 1) { setTray(S.x, S.z, S.yaw, 0.25 + 0.5 * clamp((r.t - 1.8) / 0.9, 0, 1)); lay(k, S.x, S.z, S.yaw, S.y + 0.07); if (r.t > 2.8) { k.stage = "carried"; if (r.bed) return; r.path = ways(loc(0, -4.1)); go("return"); } }
    },
    "return": function (r, dt) { if (wheel(r.path, 1.6, dt, r.k) || r.t > (r.far || 60)) { r.y0 = S.yaw; go("load"); } },
    load: function (r, dt) {       // round so the head goes in first, then in it slides
      var e = turn(S.yaw, C.yaw), k = r.k, b; S.yaw += clamp(e, -dt * 1.6, dt * 1.6); if (Math.abs(e) > 0.05 && r.t < 4) { b = loc(0, -4.1); setTray(S.x + (b.x - S.x) * dt * 2, S.z + (b.z - S.z) * dt * 2, S.yaw, 0.75); r.in = r.t; wheel([], 0, dt, k); return; }
      var q = clamp((r.t - r.in) / 1.9, 0, 1); b = loc(-0.2 * q, -4.1 + 2.7 * q); setTray(b.x, b.z, C.yaw, 0.75 + 0.08 * Math.min(1, q * 3)); S.g.userData.leg.scale.y = clamp(1 - q * 1.6, 0.12, 1); lay(k, S.x, S.z, S.yaw, S.y + 0.07); r.crew.forEach(function (R, i) { if (!r.f) r.f = []; if (!r.f[i]) { var w = loc(i ? 0.72 : -0.72, -3.55); r.f[i] = [w]; } if (walk(R, r.f[i], 1.4, dt)) { R.face = C.yaw; R.ctlClip = STAND; } });
      if (q >= 1) { swing(1 - clamp((r.t - r.in - 2.2) / 0.9, 0, 1)); if (r.t - r.in > 3.2) { k.hide = true; S.g.visible = false; go("board"); } }
    },
    board: function (r, dt) { var ok = true; carry(r.k); r.crew.forEach(function (R, i) { if (R.ride) return; var u = C.mesh.userData, s = i ? u.seats[0] : u.driverSeat; if (!r.f) r.f = []; if (!r.f[i]) { var w = loc(s.x + (i ? 0.85 : -0.85), s.z + 0.1); r.f[i] = nav(R.x, R.z, w.x, w.z, 0.22) || [w]; } if (walk(R, r.f[i], 2.4, dt) || r.t > 10) aboard(R, i); else ok = false; }); if (ok && r.at) return away(); if (ok) { r.way.from = r.k.stop.z; C.way = { L: back(r.way), i: 0, start: { x: C.mesh.position.x, z: C.mesh.position.z }, sea: r.way.s !== undefined }; go("home"); } },
    off: function (r) {       // out of a real place, with them or (if there was no getting there) without
      var k = r.k, w = k && k.w; if (k) carry(k); if (!r.lost && !EP().drive(C, r.dt)) return; if (k) { cases.splice(cases.indexOf(k), 1); if (w.crowd) LVS.CityLife.taken(w); else LVS.Locals.admit(w, AWAY); toast("🏥 " + nameOf(w).replace(/^a /, "The ") + " has been taken to hospital."); } end();
    },
    home: function (r) { carry(r.k); if (drive(r.dt)) { C.way = null; C.sirenOn = false; hang(); go("unload"); } },
    unload: function (r, dt) {
      var k = r.k; if (!r.out) { r.out = true; r.crew.forEach(getOut); carry(k); return; } if (!r.f) r.f = r.crew.map(function (R, i) { var w = loc(i ? 0.75 : -0.75, -4.6); return nav(R.x, R.z, w.x, w.z, 0.22) || [w]; }); r.crew.forEach(function (R, i) { walk(R, r.f[i], 2, dt); }); swing(clamp((r.t - 1.2) / 1, 0, 1)); if (r.t < 2.4) { carry(k); return; }
      k.hide = false; var e = clamp((r.t - 2.4) / 1.8, 0, 1), b = loc(-0.2 * (1 - e), -1.4 - e * 2.7); setTray(b.x, b.z, C.yaw, 0.8 - 0.05 * e); S.g.userData.leg.scale.y = clamp(e * 1.6 - 0.5, 0.12, 1.05); lay(k, S.x, S.z, S.yaw, S.y + 0.07); if (e < 1) return;
      var bed = WARD.filter(function (q) { return !q.who; })[0] || WARD[0]; k.bed = bed; if (bed.who && bed.who !== k) better(bed.who); bed.who = k; k.stage = "ward"; r.path = [{ x: DOOR.x, z: DOOR.z - 3.2 }, { x: DOOR.x, z: DOOR.z + 0.5 }, { x: DOOR.x, z: 23.5 }, { x: DOOR.x - 2.2, z: 23.5 }, { x: bed.foot.x + 1.1, z: bed.foot.z }]; if (b.x < -59.4 || b.x > -56.4) r.path.unshift({ x: b.x, z: DOOR.z - 4.4 }); go("ward");
    },
    ward: function (r, dt) { if (r.t < 6) swing(1); if (wheel(r.path, 1.5, dt, r.k) || r.t > 50) { r.a = { x: r.k.x, z: r.k.z, h: r.k.head, y: r.k.y }; go("bed"); } },
    bed: function (r, dt) {
      var k = r.k, b = k.bed, e = clamp((r.t - 0.4) / 2, 0, 1), s = e * e * (3 - 2 * e), y = LVS.Physics.groundY(b.at.x, b.at.z) + 0.58; S.g.userData.belts.forEach(function (q) { q.visible = false; }); lay(k, r.a.x + (b.at.x - r.a.x) * s, r.a.z + (b.at.z - r.a.z) * s, r.a.h + turn(r.a.h, b.head) * s, r.a.y + (y - r.a.y) * s + Math.sin(e * Math.PI) * 0.18); r.crew.forEach(function (R) { R.ctlMove = false; R.ctlClip = STAND; R.ctlT = r.t; R.face = Math.atan2(k.x - R.x, k.z - R.z); });
      if (e >= 1 && r.t > 3.4) { k.stage = "treated"; k.t = 0; k.y1 = y; toast("🏥 " + nameOf(k.w).replace(/^a /, "The ") + " is on the ward at City Hospital."); r.path = [{ x: DOOR.x - 2.2, z: 23.5 }, { x: DOOR.x, z: 23.5 }, { x: DOOR.x, z: DOOR.z + 0.5 }, { x: DOOR.x, z: DOOR.z - 3.2 }, loc(0, -4.1)]; void dt; go("tidy"); }
    },
    tidy: function (r, dt) { if (wheel(r.path, 1.9, dt) || r.t > 40) { go("stow"); } },
    stow: function (r, dt) { var e = turn(S.yaw, C.yaw), q = clamp((r.t - 1.6) / 1.6, 0, 1), b = loc(-0.2 * q, -4.1 + 2.7 * q); void dt; setTray(b.x, b.z, S.yaw + e * Math.min(1, r.t / 1.5), 0.75 + 0.08 * q); S.g.userData.leg.scale.y = clamp(1 - q * 1.6, 0.12, 1); r.crew.forEach(function (R) { R.ctlMove = false; R.ctlClip = STAND; }); if (q >= 1) { swing(1 - clamp((r.t - 3.3) / 0.8, 0, 1)); if (r.t > 4.2) { S.g.visible = false; end(); } } }
  };
  // the stretcher's way to b. In a real place it may be a long one: time for all of it
  function ways(b) { var p = run.at && EP().foot(S.x, S.z, b.x, b.z) || nav(S.x, S.z, b.x, b.z, 0.42) || nav(S.x, S.z, b.x, b.z, 0.3) || [b]; if (run.at) { var n = 0, x = S.x, z = S.z; p.forEach(function (q) { n += hyp(q.x - x, q.z - z); x = q.x; z = q.z; }); run.far = 30 + n / 1.1; } return p; }
  function near2(h, y) { return Math.abs(turn(y, h)) < Math.PI / 2 ? h : h + Math.PI; }
  function side(k) {      // beside them, on whichever side there is room and nearest the ambulance
    var hx = Math.sin(k.head), hz = Math.cos(k.head), A = [1, -1].map(function (s) { var q = { x: k.x + hz * s * 0.85, z: k.z - hx * s * 0.85 }; q.d = hyp(q.x - S.x, q.z - S.z) + (LVS.Physics.resolveCircle(q.x, q.z, 0.42).hit ? 50 : 0); if (k.at && cases.some(function (o) { return o !== k && !o.hide && hyp(o.x - q.x, o.z - q.z) < 1; })) q.d += 20; return q; }); return A[0].d < A[1].d ? A[0] : A[1];
  }
  function carry(k) { var b = loc(-0.2, -1.4); k.hide = true; lay(k, b.x, b.z, C.yaw, C.mesh.position.y + 1.25); }
  function away() { if (!EP().off(C)) run.lost = true; go("off"); }
  function parkHome() { var m = C.mesh.position; C.way = null; C.sirenOn = false; C.speed = 0; m.x = BAY.x; m.z = BAY.z; C.yaw = BAY.yaw; C.mesh.rotation.x = 0; place(); m.y = LVS.Physics.groundY(m.x, m.z); C.traffic.driver = null; EP().leave(); EP().dismiss(); }
  function end() { if (run.at) { run = null; if (S) { S.g.visible = false; belts(); } parkHome(); return; } run.crew.forEach(free); C.traffic.driver = null; C.sirenOn = false; run = null; }
  function belts() { S.g.userData.belts.forEach(function (b) { b.visible = false; }); }
  function abort() { var r = run; if (r.at) { run = null; swing(0); if (S) { S.g.visible = false; belts(); } parkHome(); if (r.k && cases.indexOf(r.k) >= 0) better(r.k); return; } swing(0); if (S) S.g.visible = false; r.crew.forEach(function (R) { free(R); }); if (cases.indexOf(r.k) >= 0) better(r.k); C.way = null; C.sirenOn = false; C.speed = 0; var m = C.mesh.position; m.x = BAY.x; m.z = BAY.z; C.yaw = BAY.yaw; place(); C.traffic.driver = null; run = null; }

  /* ================= every frame ================= */
  function sound(dt) {
    var d = C.sirenOn ? hyp(C.mesh.position.x - st.camera.position.x, C.mesh.position.z - st.camera.position.z) : 999; if (!siren) { if (d > 150 || document.hidden) return; try { var A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); o.type = "sawtooth"; f.type = "lowpass"; f.frequency.value = 1500; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(A.destination); o.start(); siren = { A: A, o: o, g: g }; } catch (e) { siren = { dead: 1 }; } }
    if (siren.dead) return; var on = d < 150 && !document.hidden && dt > 0, n = siren.A.currentTime; siren.g.gain.setTargetAtTime(on ? 0.035 * Math.pow(1 - d / 150, 2.2) : 0, n, 0.12); if (on) { if (siren.A.state === "suspended") siren.A.resume(); siren.o.frequency.setTargetAtTime(T % 1.1 < 0.55 ? 960 : 770, n, 0.012); }       // the two-tone of an Indian ambulance
  }
  function update(dt, state) {
    st = state; if (!P() || st.appMode !== "game" || dt <= 0) return; if (!built && !build()) return; dt = Math.min(dt, 0.05); T += dt;
    if (here() !== at) { leave(); at = here(); }
    cases.slice().forEach(function (k) {
      var w = k.w; k.t += dt; if (w.played || !k.ped && !w.loc && !w.crowd && P().residents().indexOf(w) < 0) { if (w.played) yours(k); if (k.H) { free(k.H); k.H = null; } if (run && run.k === k) { cases.splice(cases.indexOf(k), 1); abort(); } else cases.splice(cases.indexOf(k), 1); return; }
      if (k.stage === "treated") { lay(k, k.bed.at.x, k.bed.at.z, k.bed.head, k.y1); if (!k.ped) w.ctlClip = LVS.Fight.CLIP.down; if (k.t > REST) better(k); return; }
      if (k.ped) { if (!w.ko) { if (!k.held) cases.splice(cases.indexOf(k), 1); return; } w.ko.dur = w.ko.t + 5; if (w.mesh) w.mesh.visible = !k.hide; }
      else if (!k.held && !w.crowd) { if (!w.ctl) LVS.Fight.floor(w); if (w.ctl) { w.ctl.mode = "down"; w.ctl.hp = 0; w.ctl.downT = 5; } }
      if (k.at) { if (k.stage === "down") { if (!run && !k.none && k.t > 1.5) begin(k); if (k.stage === "down" && (k.none && k.t > 7 || k.t > 170)) help(k, dt); } return; }
      if (k.stage === "down" && !run) { if (!k.stop) { if (k.t > 28) { if (k.ped) w.ko.dur = w.ko.t; else if (w.ctl) w.ctl.downT = 0.5; cases.splice(cases.indexOf(k), 1); } } else if (k.t > 1.5 && !begin(k) && k.t > 45) { k.held = k.held || claim(k); better(k); } }
    });
    if (run) { run.dt = dt; var r = run; if (["out", "off", "home", "board", "call"].indexOf(r.p) >= 0) r.crew.forEach(function (R, i) { if (R.ride) aboard(R, i); }); C.traffic.driver = r.crew[0].ride ? r.crew[0] : null; if (r.crew.some(function (R) { return R.played; })) return abort(); STEP[r.p](r, dt); if (run) run.t += dt; }
    else if (!at && hyp(C.mesh.position.x - BAY.x, C.mesh.position.z - BAY.z) > 3 && !looked(C.mesh.position.x, C.mesh.position.z)) { C.mesh.position.x = BAY.x; C.mesh.position.z = BAY.z; C.yaw = BAY.yaw; place(); }
    if (tray) tray.userData.sign.emissiveIntensity = LVS.Climate && LVS.Climate.night() > 0.35 ? 0.9 : 0.05; sound(dt);
  }
  // the bearers' arms: after everyone has been posed (js/06d-population.js), hands on the stretcher's ends
  function late() { cases.forEach(function (k) { if (k.hide && !k.ped && k.w.root) k.w.root.visible = false; }); if (at) EP().paint(run && run.dt || 0.016); if (!run || !LVS.Fight.poseArms) return; if (["reach", "return", "ward", "tidy"].indexOf(run.p) < 0) return; run.crew.forEach(function (R, i) { if (R.root && R.root.visible && R.ctl && R.rig) LVS.Fight.poseArms(R.rig, { L: [i ? "push" : "pull", 1], R: [i ? "push" : "pull", 1] }); }); }
  // you leave the place (or home) you are in: nobody stays behind hurt
  function leave() { if (run) abort(); cases.slice().forEach(better); if (at && C) parkHome(); if (C) sound(0); }
  // those of a call who are out of doors in a real place, for the crowd and the traffic there (js/03zd-citylife.js)
  function folk() {
    if (!at || !cases.length && !run) return NONE; var L = [], d; cases.forEach(function (k) { if (k.hide) return; var y = k.w.yaw + Math.PI; for (d = 0.2; d < 1.7; d += 0.65) L.push({ x: k.w.x + Math.sin(y) * d, z: k.w.z + Math.cos(y) * d, crossing: true }); });
    if (run) run.crew.forEach(function (R) { if (!R.ride) L.push({ x: R.x, z: R.z, crossing: true }); }); if (run && S && S.g.visible && !C.speed) for (d = -0.75; d < 1; d += 0.75) L.push({ x: S.x + Math.sin(S.yaw) * d, z: S.z + Math.cos(S.yaw) * d, crossing: true }); return L;
  }
  return { leave: leave, folk: folk, extra: function () { return at ? EP().bodies() : 0; }, update: update, late: late, hurt: hurt, nav: nav, walk: walk, free: free, posts: posts, behind: behind, cases: function () { return cases; }, run: function () { return run; }, car: function () { return C; }, ward: function () { return WARD; }, there: there, back: back, stopFor: stopFor, _doors: function (a) { hang(); swing(a); }, BAY: BAY };
})();
