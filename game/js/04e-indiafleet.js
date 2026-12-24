/* =========================================================================
   LVS.Fleet — 🚗🛵🚓🚑 Indian vehicles, built in real metres
   This file is the workshop: surfaces, materials, wheels, number plates and
   distance levels. The models are in js/04f-indiacars.js (cars, police,
   ambulance, buses) and js/04g-indiabikes.js (scooters, motorcycles); how
   they drive is in js/04h-fleetdrive.js.
   - Every vehicle is a THREE.Group: metres, on the ground, nose along +z,
     driver on the right (-x). userData: wheels, driverSeat, seats, fleet.
   - Up close: the full body with a cabin behind real tinted glass. Farther
     off a simple version of the same shape (Fleet.update swaps them).
   - Few draws: everything that isn't paint or glass shares one material,
     its colour / metal / roughness / lamp written on the vertices.
   - The shapes follow the photos of each kind; the badges are left off.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Fleet = (function () {
  var MODELS = {}, cache = {}, live = [], T = null;
  function V3(x, y, z) { return new THREE.Vector3(x, y, z); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* a smooth curve through [z, value] keys that never overshoots them */
  function cv(k) {
    if (typeof k === "number") return function () { return k; };
    var n = k.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
    for (i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return function (z) {
      if (z <= k[0][0]) return k[0][1];
      if (z >= k[n - 1][0]) return k[n - 1][1];
      var j = 0; while (z > k[j + 1][0]) j++;
      var h = k[j + 1][0] - k[j][0], t = (z - k[j][0]) / h, u = t * t, w = u * t;
      return (2 * w - 3 * u + 1) * k[j][1] + (w - 2 * u + t) * h * m[j] + (3 * u - 2 * w) * k[j + 1][1] + (w - u) * h * m[j + 1];
    };
  }

  /* ---------------- pieces: { p: positions, i: triangles, n?: normals, u?: uv } ---------------- */
  // a grid of points f(a, b) → [x, y, z]; flip turns it inside out
  function grid(na, nb, f, flip) {
    var p = [], i = [], u = [], a, b, q;
    for (a = 0; a <= na; a++) for (b = 0; b <= nb; b++) { q = f(a / na, b / nb, a, b); p.push(q[0], q[1], q[2]); u.push(a / na, b / nb); }
    for (a = 0; a < na; a++) for (b = 0; b < nb; b++) { var A = a * (nb + 1) + b, B = A + nb + 1; if (flip) i.push(A, A + 1, B, A + 1, B + 1, B); else i.push(A, B, A + 1, A + 1, B, B + 1); }
    return { p: p, i: i, u: u };
  }
  // normals: smooth within `deg`, sharp beyond it; also joins pieces that meet
  function normals(P, deg) {
    var p = P.p, I = P.i, nf = I.length / 3, fn = new Float32Array(nf * 3), map = new Map(), lists = [], id = new Int32Array(p.length / 3), c0 = Math.cos((deg || 40) * Math.PI / 180), v, t, k;
    for (v = 0; v < id.length; v++) { k = ((Math.round(p[v * 3] * 2500) + 65536) * 131072 + Math.round(p[v * 3 + 1] * 2500) + 65536) * 131072 + Math.round(p[v * 3 + 2] * 2500) + 65536; var q = map.get(k); if (q === undefined) { q = lists.length; lists.push([]); map.set(k, q); } id[v] = q; }
    var ar = new Float32Array(nf);
    for (t = 0; t < nf; t++) {
      var a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
      var x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.sqrt(x * x + y * y + z * z);
      ar[t] = l; if (l > 1e-12) { fn[t * 3] = x / l; fn[t * 3 + 1] = y / l; fn[t * 3 + 2] = z / l; for (k = 0; k < 3; k++) lists[id[I[t * 3 + k]]].push(t); }
    }
    var op = [], on = [], ou = [], oi = [], seen = new Map();
    for (t = 0; t < nf; t++) {
      if (ar[t] <= 1e-12) continue;
      for (k = 0; k < 3; k++) {
        v = I[t * 3 + k]; var L = lists[id[v]], X = 0, Y = 0, Z = 0;
        for (var j = 0; j < L.length; j++) { var g = L[j]; if (fn[g * 3] * fn[t * 3] + fn[g * 3 + 1] * fn[t * 3 + 1] + fn[g * 3 + 2] * fn[t * 3 + 2] > c0) { X += fn[g * 3] * ar[g]; Y += fn[g * 3 + 1] * ar[g]; Z += fn[g * 3 + 2] * ar[g]; } }
        var m = Math.sqrt(X * X + Y * Y + Z * Z) || 1; X /= m; Y /= m; Z /= m;
        var key = ((v * 128 + Math.round(X * 60) + 62) * 128 + Math.round(Y * 60) + 62) * 128 + Math.round(Z * 60) + 62, o = seen.get(key);
        if (o === undefined) { o = op.length / 3; seen.set(key, o); op.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); on.push(X, Y, Z); ou.push(P.u ? P.u[v * 2] : 0, P.u ? P.u[v * 2 + 1] : 0); }
        oi.push(o);
      }
    }
    return { p: op, n: on, u: ou, i: oi };
  }
  function join(list) { var o = { p: [], i: [], u: [] }; list.forEach(function (q) { var b = o.p.length / 3, k; for (k = 0; k < q.p.length; k++) o.p.push(q.p[k]); for (k = 0; k < q.i.length; k++) o.i.push(q.i[k] + b); for (k = 0; k < q.p.length / 3 * 2; k++) o.u.push(q.u ? q.u[k] : 0); }); return o; }
  // a box with rounded edges
  var HD = 1;                                         // detail while building: 1 near, 0 far
  var boxes = {};
  function rbox(w, h, d, r) {
    var bk = (HD ? 1 : 0) + "|" + Math.round(w * 2000) + "|" + Math.round(h * 2000) + "|" + Math.round(d * 2000) + "|" + (r === undefined ? "" : Math.round(r * 4000)); return boxes[bk] || (boxes[bk] = rbox0(w, h, d, r));
  }
  function rbox0(w, h, d, r) {
    r = Math.min(r === undefined ? 0.02 : r, w / 2 * 0.999, h / 2 * 0.999, d / 2 * 0.999);
    var H = [w / 2, h / 2, d / 2], out = [], big = HD && r > 0.028, n = big ? 5 : 3;
    function at(half, k) { return big ? [-half, -half + r * 0.42, -half + r, half - r, half - r * 0.42, half][k] : [-half, -half + r, half - r, half][k]; }
    [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (ax) {
      [-1, 1].forEach(function (s) {
        out.push(grid(n, n, function (_a, _b, i, j) {
          var q = [0, 0, 0]; q[ax[0]] = s * H[ax[0]]; q[ax[1]] = at(H[ax[1]], i); q[ax[2]] = at(H[ax[2]], j);
          var c = q.map(function (v, k) { return clamp(v, -H[k] + r, H[k] - r); }), e = q.map(function (v, k) { return v - c[k]; }), l = Math.hypot(e[0], e[1], e[2]) || 1;
          return [c[0] + e[0] / l * r, c[1] + e[1] / l * r, c[2] + e[2] / l * r];
        }, s < 0));
      });
    });
    return normals(join(out), 60);
  }
  function box(w, h, d) { var o = []; w /= 2; h /= 2; d /= 2; [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (ax) { var H = [w, h, d]; [-1, 1].forEach(function (s) { o.push(grid(1, 1, function (a, b) { var q = [0, 0, 0]; q[ax[0]] = s * H[ax[0]]; q[ax[1]] = (a * 2 - 1) * H[ax[1]]; q[ax[2]] = (b * 2 - 1) * H[ax[2]]; return q; }, s < 0)); }); }); return normals(join(o), 20); }
  // turned on a lathe about the x axis: prof = [[radius, x], …]
  function lathe(prof, seg, deg) { return normals(grid(prof.length - 1, seg, function (_a, b, i) { var t = b * Math.PI * 2, q = prof[i]; return [q[1], Math.cos(t) * q[0], Math.sin(t) * q[0]]; }, true), deg || 35); }
  function cyl(r, len, seg, r2) { r2 = r2 === undefined ? r : r2; return lathe([[0, -len / 2], [r, -len / 2], [r2, len / 2], [0, len / 2]], seg || 12, 40); }
  function ball(rx, ry, rz, n) { n = n || (HD ? 12 : 6); return normals(grid(n, n * 2, function (a, b) { var t = a * Math.PI, f = b * Math.PI * 2; return [rx * Math.sin(t) * Math.cos(f), ry * Math.cos(t), rz * Math.sin(t) * Math.sin(f)]; }, true), 80); }
  // a tube along points, r a number or r(t)
  function tube(pts, r, seg, closed) {
    seg = seg || (HD ? 8 : 5); var P = pts.map(function (q) { return V3(q[0], q[1], q[2]); });
    var c = P.length > 2 ? new THREE.CatmullRomCurve3(P, !!closed, "centripetal") : new THREE.LineCurve3(P[0], P[1]), n = P.length > 2 ? (P.length - 1) * (HD ? 5 : 2) + (closed ? 5 : 0) : 1;
    var F = c.computeFrenetFrames(n, !!closed), o = V3(0, 0, 0);
    var g = grid(n, seg, function (a, b) { var k = Math.round(a * n), t = b * Math.PI * 2, R = typeof r === "function" ? r(a) : r; c.getPointAt(Math.min(1, a), o); var N = F.normals[k], B = F.binormals[k], cs = Math.cos(t) * R, sn = Math.sin(t) * R; return [o.x + N.x * cs + B.x * sn, o.y + N.y * cs + B.y * sn, o.z + N.z * cs + B.z * sn]; }, true);
    if (!closed) { [0, n].forEach(function (k) { var b0 = k * (seg + 1), ci = g.p.length / 3; c.getPointAt(k / n, o); g.p.push(o.x, o.y, o.z); g.u.push(0, 0); for (var s = 0; s < seg; s++) if (k) g.i.push(ci, b0 + s + 1, b0 + s); else g.i.push(ci, b0 + s, b0 + s + 1); }); }
    return normals(g, 50);
  }
  // a cross-section swept along z: sec(t) → { z, y, w, h, n } (centre height, half sizes, squareness), t 0…1
  function sweep(ns, ring, sec) {
    var g = grid(ns, ring, function (a, b) { var s = sec(a), t = b * Math.PI * 2, e = 2 / (s.n || 2.5), c = Math.cos(t), q = Math.sin(t); return [(s.x || 0) + s.w * Math.sign(c) * Math.pow(Math.abs(c), e), s.y + s.h * Math.sign(q) * Math.pow(Math.abs(q), e), s.z]; }, true);
    [0, 1].forEach(function (k) { var s = sec(k), b0 = k * ns * (ring + 1), ci = g.p.length / 3; g.p.push(s.x || 0, s.y, s.z); g.u.push(0, 0); for (var j = 0; j < ring; j++) if (k) g.i.push(ci, b0 + j, b0 + j + 1); else g.i.push(ci, b0 + j + 1, b0 + j); });
    return normals(g, 55);
  }
  // a side outline [[z, y], …] given thickness across x (engine cases, brackets, dashboards)
  function plate(pts, w, deg, bevel) {
    var sh = pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), area = THREE.ShapeUtils.area(sh); if (area < 0) sh.reverse();
    var tri = THREE.ShapeUtils.triangulateShape(sh, []), n = sh.length, p = [], i = [], bv = bevel || 0, c = sh.reduce(function (a, q) { a.x += q.x / n; a.y += q.y / n; return a; }, new THREE.Vector2());
    function ring(x, f) { sh.forEach(function (q) { var d = Math.hypot(q.x - c.x, q.y - c.y) || 1, k = 1 - f / d; p.push(x, c.y + (q.y - c.y) * k, c.x + (q.x - c.x) * k); }); }
    ring(-w / 2, bv); ring(-w / 2 + bv, 0); ring(w / 2 - bv, 0); ring(w / 2, bv);
    tri.forEach(function (t) { i.push(t[0], t[1], t[2], t[0] + 3 * n, t[2] + 3 * n, t[1] + 3 * n); });
    for (var r = 0; r < 3; r++) for (var k = 0; k < n; k++) { var a = r * n + k, b = r * n + (k + 1) % n; i.push(a, a + n, b, b, a + n, b + n); }
    return normals({ p: p, i: i }, deg || 35);
  }
  // corners of a unit square rounded: r 0 square … 1 round
  function squircle(u, v, r) { u = u * 2 - 1; v = v * 2 - 1; return [(u * Math.sqrt(1 - r * v * v / 2) + 1) / 2, (v * Math.sqrt(1 - r * u * u / 2) + 1) / 2]; }

  /* ---------------- materials ---------------- */
  // colour, metal, roughness, lamp (0 none, 1 always lit, 2 head, 3 tail & brake, 4 left, 5 right, 6 red beacon, 7 blue beacon, 8 reverse, 9 dipped-in glow of dials)
  var M = {
    black: [0x0d0e10, 0, 0.5, 0], gloss: [0x08090a, 0.1, 0.12, 0], rubber: [0x121213, 0, 0.88, 0], tyre: [0x161617, 0, 0.93, 0], plastic: [0x1b1c1f, 0, 0.68, 0], clad: [0x202225, 0, 0.75, 0],
    chrome: [0xe4e8ee, 1, 0.09, 0], steel: [0x9a9da2, 1, 0.35, 0], alloy: [0xc3c7cd, 0.95, 0.24, 0], alloyDark: [0x34363b, 0.85, 0.32, 0], cut: [0xd6dade, 1, 0.18, 0], iron: [0x4b4c4f, 0.8, 0.5, 0], engine: [0x7d8086, 0.85, 0.42, 0], engineBlack: [0x1b1c1e, 0.5, 0.45, 0], gold: [0xb88a3a, 0.9, 0.3, 0],
    rust: [0x5b4a40, 0.6, 0.7, 0], disc: [0x8d9095, 0.95, 0.3, 0], caliper: [0x2b2c2f, 0.5, 0.5, 0], red: [0xa3121a, 0, 0.35, 0], white: [0xe9e9e4, 0, 0.45, 0], yellow: [0xe3b71a, 0, 0.45, 0], orange: [0xe06612, 0, 0.45, 0], blue: [0x1d4fa0, 0, 0.45, 0], green: [0x1d6b3a, 0, 0.5, 0],
    dash: [0x25262a, 0, 0.6, 0], dashSoft: [0x34353a, 0, 0.75, 0], carpet: [0x2a2a2e, 0, 1, 0], liner: [0xb9b4a8, 0, 0.95, 0], linerDark: [0x2a2a2d, 0, 0.95, 0], wood: [0x4a2c19, 0, 0.32, 0], piano: [0x050506, 0.1, 0.08, 0], satin: [0xa9adb3, 0.9, 0.35, 0], belt: [0x2b2c30, 0, 0.8, 0],
    mirror: [0xdfe6ee, 1, 0.02, 0], bowl: [0xd4d9e0, 1, 0.12, 0], gap: [0x040405, 0, 0.95, 0], lampHead: [0x8f979f, 0.85, 0.06, 2], drl: [0xc9ced4, 0, 0.12, 2], lampTail: [0x6a070d, 0, 0.14, 3], lampRev: [0xd9dde0, 0, 0.15, 8], lampL: [0xd9801a, 0, 0.16, 4], lampR: [0xd9801a, 0, 0.16, 5], beaconR: [0xb20f1a, 0, 0.1, 6], beaconB: [0x1a3fc4, 0, 0.1, 7], refl: [0xb3141c, 0.1, 0.2, 0], fog: [0xa29f94, 0.8, 0.1, 2], glow: [0xffffff, 0, 0.3, 1]
  };
  // (the game works in linear light: colours written as you'd see them on screen are turned into it here)
  function lin(c) { return new THREE.Color(c).convertSRGBToLinear(); }
  function mat(m) { return typeof m === "string" ? M[m] || M.black : m; }
  var VERT = ["#include <common>", "#include <common>\nattribute vec4 mre;\nvarying vec4 vMre;\nvarying vec3 vLoc;\nvarying vec3 vWp;", "#include <begin_vertex>", "#include <begin_vertex>\nvMre = mre;\nvLoc = position;\nvWp = (modelMatrix * vec4(position, 1.0)).xyz;"];
  /* 🏙 what shiny things mirror: the sky's picture alone has no horizon, which is what makes a painted body look
     like plastic. So below the horizon a reflection shows the road, and along it a row of houses, walls and gaps
     that stand still in the world: they slide over the bodywork as it drives. Rough surfaces see it blurred. */
  var STREET = ["varying vec4 vMre;", "varying vec3 vLoc;", "varying vec3 vWp;",
    "float fh1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }",
    "float fn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = dot(i, vec3(1.0, 57.0, 113.0));",
    "  vec4 a = fract(sin(vec4(n, n + 57.0, n + 113.0, n + 170.0)) * 43758.5453), b = fract(sin(vec4(n, n + 57.0, n + 113.0, n + 170.0) + 1.0) * 43758.5453);",
    "  vec4 x = mix(a, b, f.x); return mix(mix(x.x, x.y, f.y), mix(x.z, x.w, f.y), f.z); }",
    "vec3 street(vec3 sky, vec3 amb, vec3 r, float rough) {",
    "  float soft = 0.012 + rough * rough * 0.9, h = max(vLoc.y, 0.05);",
    "  bool xw = abs(r.x) > abs(r.z); float d = 11.0 / max(xw ? abs(r.x) : abs(r.z), 0.2);",
    "  vec3 hit = vWp + r * d; float along = xw ? hit.z : hit.x, id = floor(along / 7.0), y = h + r.y * d;",
    "  float side = xw ? (r.x > 0.0 ? 1.0 : 2.0) : (r.z > 0.0 ? 3.0 : 4.0), q = fh1(vec2(id, side)), q2 = fh1(vec2(id + 31.0, side)), top = q < 0.22 ? 2.2 : 4.5 + q * 9.0;",
    "  float e = soft * 9.0 + 0.12, k = smoothstep(top + e, top - e, y) * smoothstep(0.0, 0.06 + soft, abs(fract(along / 7.0) - 0.5) < 0.485 ? 1.0 : 0.0);",
    "  float win = smoothstep(0.28, 0.32, abs(fract(along / 1.75) - 0.5)) * smoothstep(0.2, 0.26, abs(fract(y / 3.1) - 0.5));",
    "  vec3 wall = amb * mix(vec3(0.34, 0.33, 0.33), vec3(0.78, 0.70, 0.60), q2) * mix(1.0, 0.45, win * (1.0 - smoothstep(0.05, 0.4, rough)) * step(2.6, top));",
    "  vec2 g = vWp.xz + r.xz * (h / max(-r.y, 0.03)); float far = clamp(h / max(-r.y, 0.03) * 0.12, 0.0, 1.0);",
    "  vec3 road = amb * mix(0.10 + 0.05 * fn3(vec3(g * 2.3, 1.0)), 0.21, far) * vec3(1.0, 0.97, 0.93);",
    "  return mix(mix(sky, wall, k * 0.92), road, smoothstep(soft, -soft, r.y));", "}"].join("\n");
  function patchVert(sh) {
    sh.vertexShader = sh.vertexShader.replace(VERT[0], VERT[1]).replace(VERT[2], VERT[3]);
    var c = THREE.ShaderChunk.envmap_physical_pars_fragment, a = c.indexOf("vec3 getIBLRadiance("), ret = "return envMapColor.rgb * envMapIntensity;", b = a < 0 ? -1 : c.indexOf(ret, a);
    if (b > 0) c = c.slice(0, b) + "vec3 ambC = textureLod( envMap, envMapRotation * vec3( 0.0, 1.0, 0.0 ), roughnessToMip( 1.0 ) ).rgb;\nreturn street( envMapColor.rgb, ambC, reflectVec, roughness ) * envMapIntensity;" + c.slice(b + ret.length);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + STREET).replace("#include <envmap_physical_pars_fragment>", c);
  }
  /* 🌑 the shade in every nook, worked out once per kind: the model as small cubes, and from each point a dozen
     looks outward to see how much sky is left (the ground takes some too). Kept on the vertices. */
  function voxels(geos, cell, wheels) {
    var bb = new THREE.Box3(), v = V3(0, 0, 0); geos.forEach(function (g) { bb.union(g.boundingBox); }); (wheels || []).forEach(function (w) { bb.expandByPoint(v.set(w.x - w.w / 2, 0, w.z - w.R)); bb.expandByPoint(v.set(w.x + w.w / 2, w.R * 2, w.z + w.R)); });
    var X0 = bb.min.x - cell, Y0 = bb.min.y - cell, Z0 = bb.min.z - cell, nx = Math.ceil((bb.max.x - X0) / cell) + 2, ny = Math.ceil((bb.max.y - Y0) / cell) + 2, nz = Math.ceil((bb.max.z - Z0) / cell) + 2, D = new Uint8Array(nx * ny * nz);
    function set(x, y, z) { D[(((x - X0) / cell | 0) * ny + ((y - Y0) / cell | 0)) * nz + ((z - Z0) / cell | 0)] = 1; }
    geos.forEach(function (g) {
      var p = g.attributes.position.array, I = g.index.array;
      for (var t = 0; t < I.length; t += 3) {
        var a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
        var n = Math.ceil(Math.max(Math.abs(ux) + Math.abs(uy) + Math.abs(uz), Math.abs(wx) + Math.abs(wy) + Math.abs(wz)) / (cell * 0.9)) || 1;
        for (var i = 0; i <= n; i++) for (var j = 0; j <= n - i; j++) set(p[a] + ux * i / n + wx * j / n, p[a + 1] + uy * i / n + wy * j / n, p[a + 2] + uz * i / n + wz * j / n);
      }
    });
    (wheels || []).forEach(function (w) { for (var x = -w.w / 2; x <= w.w / 2; x += cell * 0.9) for (var y = -w.R; y <= w.R; y += cell * 0.9) for (var z = -w.R; z <= w.R; z += cell * 0.9) if (y * y + z * z <= w.R * w.R) set(w.x + x, w.R + y, w.z + z); });
    return { cell: cell, at: function (x, y, z) { x = (x - X0) / cell | 0; y = (y - Y0) / cell; z = (z - Z0) / cell; if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return 0; return D[(x * ny + (y | 0)) * nz + (z | 0)]; } };
  }
  var LOOK = []; (function () { var n = 12; for (var i = 0; i < n; i++) { var c = 1 - (i + 0.5) / n * 0.8, s = Math.sqrt(1 - c * c), f = i * 2.39996; LOOK.push([Math.cos(f) * s, c, Math.sin(f) * s]); } })();
  function open(V, x, y, z, nx, ny, nz, ground) {        // 0 closed in … 1 free sky
    var tx, ty, tz; if (Math.abs(ny) < 0.9) { var l = Math.hypot(nz, nx) || 1; tx = nz / l; ty = 0; tz = -nx / l; } else { tx = 1; ty = 0; tz = 0; var d = nx; tx -= nx * d; ty -= ny * d; tz -= nz * d; var m = Math.hypot(tx, ty, tz) || 1; tx /= m; ty /= m; tz /= m; }
    var bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, k = V.cell, sum = 0, all = 0; x += nx * k * 1.7; y += ny * k * 1.7; z += nz * k * 1.7;
    for (var i = 0; i < LOOK.length; i++) {
      var q = LOOK[i], dx = tx * q[0] + nx * q[1] + bx * q[2], dy = ty * q[0] + ny * q[1] + by * q[2], dz = tz * q[0] + nz * q[1] + bz * q[2], r = k * 1.1, o = 1; all += q[1];
      for (var j = 0; j < 8; j++) { var py = y + dy * r; if (ground && py < 0) { o = 0.45; break; } if (V.at(x + dx * r, py, z + dz * r)) { o = j / 8 * 0.55; break; } r *= 1.5; }
      sum += o * q[1];
    }
    return sum / all;
  }
  function shade(geo, V, ground) {
    ["paint", "parts"].forEach(function (k) {
      var g = geo[k]; if (!g) return; var p = g.attributes.position.array, n = g.attributes.normal.array, to = k === "paint" ? g.attributes.mre.array : g.attributes.color.array, cnt = p.length / 3;
      for (var i = 0; i < cnt; i++) { var a = open(V, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3] / 127, n[i * 3 + 1] / 127, n[i * 3 + 2] / 127, ground); a = clamp(a * 1.12, 0.04, 1); if (k === "paint") to[i * 4] = a; else to[i * 4 + 3] = Math.round(a * 255); }
    });
  }
  // the shade a kind casts on the road under it, from the same cubes: darkest at the tyres and sills
  function underMat(D, V) {
    var w = D.W * 2 + 1.1, l = D.L + 1.1, nx = 40, nz = Math.round(40 * Math.min(3, l / w)), im = new Uint8Array(nx * nz * 4), a = new Float32Array(nx * nz), i, j;
    for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) a[j * nx + i] = open(V, ((i + 0.5) / nx - 0.5) * w, -V.cell * 0.9, (0.5 - (j + 0.5) / nz) * l, 0, 1, 0, false);
    for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) { var s = 0, n = 0; for (var y = -1; y < 2; y++) for (var x = -1; x < 2; x++) { var q = i + x, r = j + y; if (q >= 0 && r >= 0 && q < nx && r < nz) { s += a[r * nx + q]; n++; } } var e = Math.min(i, nx - 1 - i, j, nz - 1 - j) / 3; im[(j * nx + i) * 4 + 3] = 255 * clamp(1.03 - s / n, 0, 0.93) * Math.min(1, e); }
    var t = new THREE.DataTexture(im, nx, nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; var m = new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.color.setRGB(0.012, 0.012, 0.016); m.name = "fleet-under";
    var geo = new THREE.PlaneGeometry(w, l); geo.rotateX(-Math.PI / 2); return { mat: m, geo: geo };
  }
  function uberMat() {
    var U = { uL: { value: [0, 1, 0, 0.35, 0, 0, 0, 0, 0, 1] } };
    var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.95 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uL = U.uL; patchVert(sh);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uL[10];")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = tyreK > 0.5 ? 0.93 : clamp(vMre.y + 0.22 * grime * step(vMre.z, 0.5) + 0.06 * (fn3(vLoc * 45.0) - 0.5), 0.02, 1.0);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMre.x;")
        .replace("#include <color_fragment>", ["diffuseColor.rgb *= vColor.rgb;", "float grime = (0.5 + 0.5 * fn3(vLoc * 9.0)) * smoothstep(0.6, 0.08, vLoc.y) * (vMre.w > 0.5 ? 0.15 : 1.0);", "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.12, 0.09), 0.22 * grime * step(vMre.z, 0.5));", "if (vMre.w > 0.5 && vMre.y > 0.45) diffuseColor.rgb *= 0.9 + 0.2 * fn3(vLoc * 160.0) * (0.7 + 0.6 * fn3(vLoc * 7.0));", "float tyreK = step(9.5, vMre.z) * step(vMre.z, 10.5);", "if (tyreK > 0.5) {",
          "  float tr = length(vLoc.yz), ta = atan(vLoc.z, vLoc.y) / 6.2831853, tn = floor(vMre.y * 150.0);",
          "  float onTread = smoothstep(vMre.y - 0.02, vMre.y - 0.012, tr);",
          "  float sipe = smoothstep(0.10, 0.2, abs(fract(ta * tn + abs(vLoc.x) * 7.0) - 0.5) * 2.0);",
          "  diffuseColor.rgb *= mix(1.0, mix(0.25, 1.35, sipe), onTread);",
          "  float ringK = smoothstep(0.35, 0.5, abs(fract(tr * 85.0) - 0.5));",
          "  diffuseColor.rgb *= mix(0.85 + 0.25 * ringK, 1.0, onTread);", "}"].join("\n"))
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nfloat aoK = vMre.w > 0.5 ? mix(0.42, 1.0, vColor.a) : vColor.a, inK = vMre.w > 0.5 ? 0.85 : 1.0;\nreflectedLight.indirectDiffuse *= inK * aoK; reflectedLight.indirectSpecular *= inK * mix(aoK * aoK, 1.0, 0.15); reflectedLight.directDiffuse *= mix(0.55, 1.0, smoothstep(0.1, 0.5, aoK)); reflectedLight.directSpecular *= smoothstep(0.05, 0.45, aoK);")
        .replace("#include <emissivemap_fragment>", "int lampId = int(vMre.z + 0.5);\nfor (int q = 1; q < 10; q++) if (q == lampId) totalEmissiveRadiance = (q == 2 ? vec3(1.0, 0.96, 0.88) : vColor.rgb) * uL[q];");
    };
    var was = m.onBeforeCompile; m.onBeforeCompile = function (sh) {       // the grain of moulded plastic, cloth and leather, seen from the seat
      was(sh); sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (vMre.w > 0.5 && vMre.x < 0.5 && vMre.y > 0.45) { float gk = 1.0 - smoothstep(0.6, 2.2, length(vViewPosition)); if (gk > 0.0) normal = normalize(normal + (vec3(fn3(vLoc * 330.0), fn3(vLoc * 330.0 + 11.0), fn3(vLoc * 330.0 + 23.0)) - 0.5) * 0.16 * gk); }");
    };
    m.customProgramCacheKey = function () { return "fleet-uber"; };
    m.userData.lamps = U.uL.value; m.name = "fleet-parts"; return m;
  }
  // factory paint under lacquer, a second colour where the vertices ask for it, road dust low down
  function paintMat(col, col2, opt) {
    opt = opt || {};
    var hsl = new THREE.Color(col).getHSL({}), light = hsl.l > 0.8, solid = light || opt.matt || opt.metal === 0, c = lin(col).multiplyScalar(light ? 0.5 : 0.92), U = { uC2: { value: lin(col2 === undefined ? col : col2).multiplyScalar(0.88) }, uDust: { value: opt.dust === undefined ? 0.3 : opt.dust }, uFlake: { value: solid ? 0 : 1 }, uDent: { value: [0, 1, 2, 3, 4, 5].map(function () { return new THREE.Vector4(0, -9, 0, 0); }) } };
    var m = new THREE.MeshPhysicalMaterial({ color: c, metalness: opt.metal !== undefined ? opt.metal : solid ? 0 : 0.45, roughness: opt.rough || (solid ? 0.55 : 0.4), clearcoat: opt.coat === undefined ? 1 : opt.coat, clearcoatRoughness: opt.matt ? 0.4 : 0.035, envMapIntensity: 1 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uC2 = U.uC2; sh.uniforms.uDust = U.uDust; sh.uniforms.uFlake = U.uFlake; sh.uniforms.uDent = U.uDent;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uC2;\nuniform float uDust;\nuniform float uFlake;\nuniform vec4 uDent[6];")
        // road dust: thick by the sills and behind the wheels, thin and streaky above
        .replace("#include <color_fragment>", ["#include <color_fragment>", "if (vMre.w > 0.5) diffuseColor.rgb = uC2;", "float dn = fn3(vLoc * vec3(6.0, 14.0, 5.0)) * 0.6 + fn3(vLoc * 31.0) * 0.4;",
          "float dustK = uDust * (smoothstep(0.85, 0.2, vLoc.y + 0.25 * (dn - 0.5)) * (0.55 + 0.7 * dn) + 0.16 * smoothstep(0.35, 0.8, dn));", "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.16, 0.12), clamp(dustK, 0.0, 0.8));",
          // where it was hit (js/04j-dents.js): the lacquer crazed, scraped through to primer, and to steel in the middle
          "float scr = 0.0; for (int q = 0; q < 6; q++) { if (uDent[q].w > 0.0) scr = max(scr, 1.0 - length((vLoc - uDent[q].xyz) * vec3(1.0, 1.35, 1.0)) / uDent[q].w); }",
          "if (scr > 0.0) { float sg = fn3(vLoc * vec3(9.0, 95.0, 9.0)) * 0.6 + fn3(vLoc * vec3(24.0, 30.0, 24.0)) * 0.4; float pr = smoothstep(0.62, 0.72, scr * 0.75 + sg * 0.62), stl = smoothstep(0.86, 0.95, scr * 0.8 + sg * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.225, 0.215), pr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.28), stl); scr = pr; } else scr = 0.0;"].join("\n"))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.95, dustK), 0.6, scr);")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - clamp(dustK, 0.0, 1.0);")
        // metal flakes in the colour coat, and the faint waviness of sprayed lacquer
        .replace("#include <normal_fragment_maps>", ["#include <normal_fragment_maps>", "float nearK = 1.0 - smoothstep(1.2, 4.5, length(vViewPosition));", "if (nearK * uFlake > 0.0) { vec3 fc = floor(vLoc * 900.0); vec3 fk = fract(sin(vec3(dot(fc, vec3(12.9, 78.2, 37.7)), dot(fc, vec3(39.3, 11.1, 83.1)), dot(fc, vec3(73.1, 52.2, 9.7)))) * 43758.5) - 0.5; normal = normalize(normal + fk * 0.13 * nearK * uFlake); }"].join("\n"))
        .replace("#include <clearcoat_normal_fragment_begin>", "vec3 clearcoatNormal = normalize(nonPerturbedNormal + 0.012 * (vec3(fn3(vLoc * 13.0), fn3(vLoc * 13.0 + 7.0), fn3(vLoc * 13.0 + 19.0)) - 0.5));")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat *= (1.0 - 0.75 * clamp(dustK, 0.0, 1.0)) * (1.0 - scr); material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.5 * dustK, 0.0, 1.0);")
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nfloat aoK = vMre.x; reflectedLight.indirectDiffuse *= aoK; reflectedLight.indirectSpecular *= aoK; clearcoatSpecularIndirect *= mix(aoK, 1.0, 0.25) * smoothstep(0.0, 0.35, aoK); reflectedLight.directDiffuse *= mix(0.6, 1.0, smoothstep(0.1, 0.5, aoK)); clearcoatSpecularDirect *= smoothstep(0.05, 0.4, aoK);");
      patchVert(sh);
    };
    m.customProgramCacheKey = function () { return "fleet-paint"; };
    m.userData.col2 = U.uC2.value; m.userData.dents = U.uDent.value; m.name = "fleet-paint"; return m;
  }
  /* 🪟 tinted glass: you see through it by its tint, and it mirrors the sky and street on top, more
     toward the edge (Fresnel): the reflection stays bright however clear the glass is */
  function glassMat() {
    if (T.glass) return T.glass;
    var m = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, roughness: 0.03, transparent: true, depthWrite: false, envMapIntensity: 1.15, ior: 1.7, specularIntensity: 1 });
    m.onBeforeCompile = function (sh) {
      patchVert(sh);
      sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a = vMre.x;\n" +
        // a pane that was hit: crazed into little cells, whitened (js/04j-dents.js)
        "if (vMre.z > 0.02) { vec3 gp = vLoc * 17.0, gi = floor(gp), gf = fract(gp); float d1 = 9.0, d2 = 9.0; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 o = vec3(float(a), float(b), float(c)), h = fract(sin(vec3(dot(gi + o, vec3(12.9, 78.2, 37.7)), dot(gi + o, vec3(39.3, 11.1, 83.1)), dot(gi + o, vec3(73.1, 52.2, 9.7)))) * 43758.5); float e = length(o + h - gf); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; } float ck = (1.0 - smoothstep(0.02, 0.09, d2 - d1)) * smoothstep(0.02, 0.4, vMre.z); ck = max(ck, 0.28 * vMre.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62), ck); diffuseColor.a = max(diffuseColor.a, ck * 0.85); }")
        .replace("#include <opaque_fragment>", "vec3 gSpec = totalSpecular;\nfloat gA = clamp(diffuseColor.a + (1.0 - diffuseColor.a) * clamp(max(gSpec.r, max(gSpec.g, gSpec.b)), 0.0, 1.0), 0.0, 1.0);\noutgoingLight = (totalDiffuse * diffuseColor.a + gSpec) / max(gA, 0.02);\ndiffuseColor.a = gA;\n#include <opaque_fragment>");
    };
    m.customProgramCacheKey = function () { return "fleet-glass"; };
    m.name = "fleet-glass"; T.glass = m; return m;
  }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function tex(c) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  /* the screens and dials inside (one picture for every car): map, cluster, climate panel, buttons */
  function uiMat() {
    if (T.ui) return T.ui;
    var c = canvas(512, 256), g = c.getContext("2d"), i; g.fillStyle = "#030406"; g.fillRect(0, 0, 512, 256);
    // 0,0 – 256,128: the map
    var gr = g.createLinearGradient(0, 0, 256, 128); gr.addColorStop(0, "#10243a"); gr.addColorStop(1, "#0b1622"); g.fillStyle = gr; g.fillRect(4, 4, 248, 120);
    g.strokeStyle = "#38506a"; g.lineWidth = 3; [[70, 4, 120, 124], [90, 60, 252, 40], [70, 90, 252, 104], [180, 4, 200, 124]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
    g.strokeStyle = "#3aa0ff"; g.lineWidth = 6; g.beginPath(); g.moveTo(108, 124); g.lineTo(92, 60); g.lineTo(188, 48); g.lineTo(182, 6); g.stroke();
    g.fillStyle = "rgba(8,12,20,.9)"; g.fillRect(4, 4, 58, 120); g.fillStyle = "#e8eef8"; g.font = "700 17px sans-serif"; g.fillText("10:24", 9, 26); g.font = "10px sans-serif"; g.fillText("Marine Dr", 9, 44); g.fillStyle = "#7fd08a"; g.fillText("1.8 km", 9, 60); ["#e6455b", "#3a8cff", "#37b26a", "#f0a21b"].forEach(function (k, j) { g.fillStyle = k; g.fillRect(10 + j % 2 * 24, 72 + (j >> 1) * 24, 18, 18); });
    // 256,0 – 512,128: two dials
    [320, 448].forEach(function (x, k) { g.strokeStyle = "#dfe6f0"; g.lineWidth = 2; g.beginPath(); g.arc(x, 66, 50, 2.3, 7.1); g.stroke(); for (i = 0; i <= 10; i++) { var a = 2.35 + i * 0.47; g.beginPath(); g.moveTo(x + Math.cos(a) * 48, 66 + Math.sin(a) * 48); g.lineTo(x + Math.cos(a) * 40, 66 + Math.sin(a) * 40); g.stroke(); } g.strokeStyle = "#ff4a3a"; g.lineWidth = 3; var n = k ? 2.7 : 3.1; g.beginPath(); g.moveTo(x, 66); g.lineTo(x + Math.cos(n) * 40, 66 + Math.sin(n) * 40); g.stroke(); g.fillStyle = "#fff"; g.font = "700 15px sans-serif"; g.textAlign = "center"; g.fillText(k ? "rpm" : "km/h", x, 96); });
    g.fillStyle = "#bcd4ff"; g.font = "700 16px sans-serif"; g.fillText("D", 384, 60); g.font = "9px sans-serif"; g.fillText("412 km", 384, 76); g.textAlign = "left";
    // 0,128 – 256,192: climate panel; 256,128 – 512,192: buttons
    g.fillStyle = "#0a0b0d"; g.fillRect(0, 128, 512, 64); g.fillStyle = "#ffb45e"; g.font = "700 22px sans-serif"; g.fillText("22.5°", 100, 168); g.strokeStyle = "#7d8590"; g.lineWidth = 3; [40, 216].forEach(function (x) { g.beginPath(); g.arc(x, 160, 20, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x, 160); g.lineTo(x + 10, 148); g.stroke(); });
    for (i = 0; i < 8; i++) { g.fillStyle = "#1a1c20"; g.fillRect(260 + i * 31, 142, 27, 36); g.fillStyle = i === 3 ? "#e23b34" : "#9aa4b2"; g.fillRect(268 + i * 31, 156, 11, 4); }
    // 0,192 – 512,256: an old round dial set
    g.fillStyle = "#101112"; g.fillRect(0, 192, 512, 64); for (i = 0; i < 4; i++) { g.strokeStyle = "#d8d3c0"; g.lineWidth = 2; g.beginPath(); g.arc(40 + i * 72, 224, 27, 0, 7); g.stroke(); g.strokeStyle = "#e24b30"; g.beginPath(); g.moveTo(40 + i * 72, 224); g.lineTo(22 + i * 72, 214); g.stroke(); }
    var t = tex(c); T.ui = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.75, roughness: 0.12, metalness: 0 }); T.ui.name = "fleet-screens"; return T.ui;
  }

  /* ---------------- 🔢 number plates: each its own ----------------
     Colours as in India: private black on white, commercial black on yellow, electric white on green
     (commercial electric yellow on green); the hologram, IND and the state letters as on an HSRP plate. */
  var used = {}, SERIES = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function regNo(seed, state) {
    var h = hash(String(seed)), st = state || "MH", rto = { MH: ["01", "02", "03", "04", "43", "47"], DL: ["01", "03", "08"], GA: ["03", "07"], WB: ["02", "11"], KA: ["01", "05"], RJ: ["14", "19"], PB: ["02", "10"] }[st] || ["01"];
    for (var k = 0; k < 9999; k++) {
      var q = hash(h + ":" + k), s = st + " " + rto[q % rto.length] + " " + SERIES[(q >>> 4) % 24] + SERIES[(q >>> 9) % 24] + " " + ("000" + (1 + (q >>> 13) % 9998)).slice(-4);
      if (!used[s]) { used[s] = 1; return s; }
    }
    return st + " 01 ZZ 9999";
  }
  function claim(no, old) { if (old) delete used[old]; used[no] = 1; }
  function plateCanvas(no, kind, two) {
    var c = canvas(two ? 256 : 512, two ? 128 : 124), g = c.getContext("2d"), W = c.width, H = c.height, col = { "private": ["#f3f3ee", "#121214"], commercial: ["#f0b90c", "#121214"], ev: ["#0f7a3c", "#f6f6f2"], evc: ["#0f7a3c", "#f2c21a"], army: ["#101113", "#eeeeea"] }[kind] || ["#f3f3ee", "#121214"];
    g.fillStyle = col[0]; g.fillRect(0, 0, W, H); g.strokeStyle = col[1]; g.lineWidth = 5; g.strokeRect(5, 5, W - 10, H - 10);
    g.fillStyle = col[1]; g.textAlign = "center"; g.textBaseline = "middle"; var F = "'DIN Condensed','Oswald','Arial Narrow','Roboto Condensed',Arial,sans-serif";
    var left = kind === "army" ? 0 : two ? 26 : 44;
    if (left) { g.save(); g.fillStyle = "#2b62b5"; g.font = "700 " + (two ? 13 : 20) + "px Arial"; g.fillText("IND", left / 2 + 12, H - (two ? 24 : 30)); var hg = g.createLinearGradient(8, 8, left + 8, 40); hg.addColorStop(0, "#e9d8a0"); hg.addColorStop(0.5, "#9fd8e8"); hg.addColorStop(1, "#e7b7d9"); g.fillStyle = hg; g.fillRect(13, 14, left - 6, two ? 22 : 34); g.restore(); }
    function txt(s, x, y, px, max) { g.font = "800 " + px + "px " + F; g.fillText(s, x, y, max); }
    if (two) { var p = no.split(" "), a = p.slice(0, 2).join(" "), b = p.slice(2).join(" "); if (p.length < 3) { a = no.slice(0, 6); b = no.slice(6); } txt(a, W / 2 + 10, 38, 50, 190); txt(b, W / 2 + 6, 90, 56, 205); }
    else txt(no, W / 2 + left / 2 + 2, H / 2 + 5, 78, W - left - 44);
    return c;
  }
  function setPlate(g, no, kind) {
    var F = g.userData.fleet; if (!F) return;
    claim(no, F.plate); F.plate = no; if (kind) F.plateKind = kind; g.userData.plate = no;
    if (F.plateMats) F.plateMats.forEach(function (m) { if (m.map) m.map.dispose(); m.map = tex(plateCanvas(no, F.plateKind, m.userData.two)); m.needsUpdate = true; });
  }
  function plateMat(no, kind, two) { var m = new THREE.MeshStandardMaterial({ map: tex(plateCanvas(no, kind, two)), roughness: 0.42, metalness: 0.05 }); m.userData.two = !!two; m.name = "fleet-plate"; return m; }
  // plates for a vehicle that is not ours (the user's own auto model, the fire engine): list of [x, y, z, yaw, two-line, pitch]
  function bolt(g, no, kind, at) {
    var mats = {}, grp = new THREE.Group(); grp.name = "plates";
    at.forEach(function (q) { var two = !!q[4], m = mats[two] || (mats[two] = plateMat(no, kind, two)), s = new THREE.Mesh(new THREE.PlaneGeometry(two ? 0.24 : 0.5, two ? 0.12 : 0.12), m); s.position.set(q[0], q[1], q[2]); s.rotation.order = "YXZ"; s.rotation.y = q[3]; s.rotation.x = q[5] || 0; grp.add(s); });
    g.add(grp); used[no] = 1; g.userData.plate = no; Object.defineProperty(g.userData, "plateMats", { value: Object.keys(mats).map(function (k) { return mats[k]; }), enumerable: false }); g.userData.plateKind = kind; return grp;
  }
  function replate(g, no, kind) {               // a new number on any vehicle
    if (g.userData.fleet) return setPlate(g, no, kind);
    claim(no, g.userData.plate); g.userData.plate = no; if (kind) g.userData.plateKind = kind;
    (g.userData.plateMats || []).forEach(function (m) { if (m.map) m.map.dispose(); m.map = tex(plateCanvas(no, g.userData.plateKind, m.userData.two)); m.needsUpdate = true; });
  }

  /* ---------------- the bench: pieces collected by material ---------------- */
  function Bench() {
    this.b = {}; this.m = new THREE.Matrix4(); this.st = [];
  }
  Bench.prototype.bucket = function (k) { return this.b[k] || (this.b[k] = { p: [], n: [], u: [], c: [], m: [], i: [] }); };
  // put(piece, material, x, y, z, rx, ry, rz, sx, sy, sz); material: a name in M, "paint", "paint2", "glass:0.4", "clear", "ui", "art", "plate", "plate2"
  Bench.prototype.put = function (q, mt, x, y, z, rx, ry, rz, sx, sy, sz) {
    if (!q.n) q = normals(q, 40);
    var name = mt, c = [1, 1, 1], r = [0, 0, 0, 0];
    if (mt === "paint" || mt === "paint2") { name = "paint"; r[3] = mt === "paint2" ? 1 : 0; }
    else if (typeof mt === "string" && mt.indexOf("glass") === 0) { name = "glass"; c = [0.03, 0.045, 0.05]; r[0] = +mt.split(":")[1] || 0.45; }
    else if (mt === "clear") { name = "glass"; c = [0.5, 0.52, 0.54]; r[0] = 0.07; }
    else if (!/^(ui|art|plate|plate2)$/.test(mt)) { var D = mat(mt), k = lin(D[0]); name = "parts"; c = [k.r, k.g, k.b]; r = [D[1], D[2], D[3], this.inside ? 1 : 0]; }
    var o = this.bucket(name), b0 = o.p.length / 3, e = null, neg = false, i;
    if (x !== undefined) { var mm = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "YXZ")), V3(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz)); e = mm.elements; neg = mm.determinant() < 0; var isx = 1 / Math.pow(sx || 1, 2), isy = 1 / Math.pow(sy || 1, 2), isz = 1 / Math.pow(sz || 1, 2); }
    for (i = 0; i < q.p.length; i += 3) {
      var X = q.p[i], Y = q.p[i + 1], Z = q.p[i + 2], nx = q.n[i], ny = q.n[i + 1], nz = q.n[i + 2];
      if (e) {
        o.p.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]);
        nx *= isx; ny *= isy; nz *= isz; var a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, d = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(a, b, d) || 1; o.n.push(a / l, b / l, d / l);
      } else { o.p.push(X, Y, Z); o.n.push(nx, ny, nz); }
      o.u.push(q.u ? q.u[i / 3 * 2] : 0, q.u ? q.u[i / 3 * 2 + 1] : 0); o.c.push(c[0], c[1], c[2]); o.m.push(r[0], r[1], r[2], r[3]);
    }
    for (i = 0; i < q.i.length; i += 3) if (neg) o.i.push(q.i[i] + b0, q.i[i + 2] + b0, q.i[i + 1] + b0); else o.i.push(q.i[i] + b0, q.i[i + 1] + b0, q.i[i + 2] + b0);
    return this;
  };
  // the same on both sides
  Bench.prototype.two = function (q, mt, x, y, z, rx, ry, rz) { var s = this; [-1, 1].forEach(function (k) { s.put(q, mt, k * (x || 0), y || 0, z || 0, rx || 0, k * (ry || 0), k * (rz || 0), k, 1, 1); }); return this; };
  Bench.prototype.done = function () {
    var out = {}, s = this;
    Object.keys(this.b).forEach(function (k) {
      var o = s.b[k], g = new THREE.BufferGeometry(); if (!o.i.length) return;
      g.setAttribute("position", new THREE.Float32BufferAttribute(o.p, 3));
      var n8 = new Int8Array(o.n.length); for (var i = 0; i < n8.length; i++) n8[i] = Math.round(clamp(o.n[i], -1, 1) * 127); g.setAttribute("normal", new THREE.BufferAttribute(n8, 3, true));
      if (/^(ui|art|plate|plate2)$/.test(k)) g.setAttribute("uv", new THREE.Float32BufferAttribute(o.u, 2));
      else {
        var i2, m8 = new Float32Array(o.m), c8 = new Uint8Array(o.c.length / 3 * 4); for (i = 0, i2 = 0; i < o.c.length; i += 3, i2 += 4) { c8[i2] = Math.round(clamp(o.c[i], 0, 1) * 255); c8[i2 + 1] = Math.round(clamp(o.c[i + 1], 0, 1) * 255); c8[i2 + 2] = Math.round(clamp(o.c[i + 2], 0, 1) * 255); c8[i2 + 3] = 255; }
        g.setAttribute("color", new THREE.BufferAttribute(c8, 4, true)); g.setAttribute("mre", new THREE.BufferAttribute(m8, 4));
      }
      g.setIndex(o.i); g.computeBoundingSphere(); g.computeBoundingBox(); out[k] = g;
    });
    return out;
  };
  // move uv of a piece into a cell of a picture: [u0, v0, u1, v1]
  function uv(q, r, flipU) { var o = { p: q.p, i: q.i, n: q.n, u: [] }; for (var i = 0; i < q.p.length / 3; i++) { var a = q.u[i * 2], b = q.u[i * 2 + 1]; if (flipU) a = 1 - a; o.u.push(lerp(r[0], r[2], a), lerp(r[1], r[3], b)); } return o; }
  function quad(w, h, r) { return normals(grid(1, 1, function (a, b) { return [(a - 0.5) * w, (b - 0.5) * h, 0]; }), 20) && uv(normals(grid(1, 1, function (a, b) { return [(a - 0.5) * w, (b - 0.5) * h, 0]; }), 20), r || [0, 0, 1, 1]); }

  /* ---------------- wheels ---------------- */
  // tyre with grooves, a rim in one of several patterns, disc or drum. Axis along x, face toward +x.
  function wheelGeo(w) {
    var key = ["w", w.R, w.w, w.rim, w.style, HD, w.col || ""].join("|"); if (cache[key]) return cache[key];
    var B = new Bench(), R = w.R, h = w.w / 2, r = w.rim, sg = HD ? 56 : 28, col = w.col || "alloy", i, a, bulge = Math.min(0.012, w.w * 0.05);
    var prof = [[r * 0.985, -h * 0.8], [r * 1.03, -h * 0.94], [lerp(r, R, 0.5), -h - bulge], [R - 0.022, -h * 0.97], [R - 0.004, -h * 0.8]];
    if (HD && w.w > 0.12) [-0.42, 0, 0.42].forEach(function (g) { prof.push([R, h * g - 0.013], [R - 0.009, h * g - 0.008], [R - 0.009, h * g + 0.008], [R, h * g + 0.013]); }); else prof.push([R, -h * 0.3], [R, h * 0.3]);
    prof.push([R - 0.004, h * 0.8], [R - 0.022, h * 0.97], [lerp(r, R, 0.5), h + bulge], [r * 1.03, h * 0.94], [r * 0.985, h * 0.8]);
    if (w.style === "bike" || w.style === "wire" || w.style === "scooter") { prof = [[r * 0.985, -h * 0.6], [r * 1.04, -h * 0.75]]; for (i = -7; i <= 7; i++) { a = i / 7 * 1.65; prof.push([Math.max(r * 1.06, R - h * 0.92 + Math.cos(a) * h * 0.92), Math.sin(a) * h]); } prof.push([r * 1.04, h * 0.75], [r * 0.985, h * 0.6]); }
    B.put(lathe(prof, sg, 38), [M.tyre[0], 0, R, 10]);      // (lamp 10: the shader cuts the tread into it, roughness carries the radius)
    B.put(lathe([[r * 0.99, h * 0.84], [r * 0.93, h * 0.8], [r * 0.9, h * 0.6], [r * 0.86, -h * 0.75], [r * 0.99, -h * 0.84]], sg, 30), w.style === "steel" || w.style === "wire" ? (w.style === "wire" ? "chrome" : "steel") : col);
    var X = h * 0.62;
    function bar(r0, r1, w0, w1, x0, x1, th, m, ang) { var p = plate([[-w0, r0], [w0, r0], [w1, r1], [-w1, r1]], th, 25, 0.004), o = { p: p.p.slice(), n: p.n, i: p.i }; for (var k = 0; k < o.p.length; k += 3) o.p[k] += lerp(x0, x1, clamp((o.p[k + 1] - r0) / (r1 - r0), 0, 1)); B.put(o, m, 0, 0, 0, ang, 0, 0); }
    if (w.style === "wire") {
      B.put(cyl(r * 0.16, w.w * 0.9, 12), "steel"); var sp = HD ? 32 : 10; for (i = 0; i < sp; i++) { var t = i / sp * Math.PI * 2, t2 = t + (i % 2 ? 0.35 : -0.35), sx = (i >> 1) % 2 ? 1 : -1; B.put(tube([[sx * w.w * 0.36, Math.cos(t) * r * 0.15, Math.sin(t) * r * 0.15], [0, Math.cos(t2) * r * 0.9, Math.sin(t2) * r * 0.9]], 0.0022, 4), "chrome"); }
    } else if (w.style === "steel") {          // pressed steel with a hub cap: jeeps, vans, buses
      B.put(lathe([[r * 0.88, X * 0.7], [r * 0.8, X * 0.25], [r * 0.5, X * 0.2], [r * 0.42, X * 0.75], [r * 0.2, X * 0.95], [0, X]], sg, 28), col); for (i = 0; i < (HD ? 10 : 0); i++) { a = i / 10 * Math.PI * 2; B.put(cyl(r * 0.075, 0.006, 8), "black", X * 0.24, Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66); if (i % 2) B.put(cyl(r * 0.035, 0.018, 6), "chrome", X * 0.8, Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33); }
    } else if (w.style === "scooter") {
      B.put(lathe([[r * 0.9, X * 0.5], [r * 0.75, X * 0.9], [r * 0.35, X], [0, X * 1.05]], sg, 40), col); for (i = 0; i < 3; i++) bar(r * 0.3, r * 0.84, r * 0.16, r * 0.24, X, X * 0.95, 0.012, "black", i * 2.094);
    } else {
      var n = { five: 5, twin: 5, turbine: 10, six: 6, bike: 5, star: 7 }[w.style] || 5;
      for (i = 0; i < n; i++) {
        a = i / n * Math.PI * 2;
        if (w.style === "twin") { bar(r * 0.16, r * 0.93, r * 0.07, r * 0.055, X * 0.72, X * 1.02, 0.016, col, a - 0.17); bar(r * 0.16, r * 0.93, r * 0.07, r * 0.055, X * 0.72, X * 1.02, 0.016, col, a + 0.17); if (HD) bar(r * 0.35, r * 0.93, r * 0.03, r * 0.1, X * 0.5, X * 0.75, 0.008, "alloyDark", a); }
        else if (w.style === "bike") { bar(r * 0.18, r * 0.92, r * 0.055, r * 0.04, 0.012, 0.004, w.w * 0.2, col, a - 0.13); bar(r * 0.18, r * 0.92, r * 0.055, r * 0.04, 0.012, 0.004, w.w * 0.2, col, a + 0.13); }
        else bar(r * 0.16, r * 0.93, r * (n > 6 ? 0.07 : 0.13), r * (n > 6 ? 0.07 : 0.17), X * 0.7, X, 0.018, n === 10 && i % 2 ? "alloyDark" : col, a);
      }
      B.put(lathe(w.style === "bike" ? [[0, -w.w * 0.42], [r * 0.2, -w.w * 0.42], [r * 0.2, w.w * 0.42], [0, w.w * 0.42]] : [[r * 0.24, X * 0.1], [r * 0.24, X * 0.4], [r * 0.22, X * 0.8], [r * 0.14, X * 0.98], [0, X]], HD ? 20 : 8, 35), w.style === "bike" ? "engineBlack" : [M[col][0], M[col][1], 0.3, 0]);
      if (w.style !== "bike") { B.put(lathe([[r * 0.9, -X * 0.1], [0, -X * 0.1]], 16, 30), "black"); for (i = 0; i < (HD ? 5 : 0); i++) { a = i / 5 * Math.PI * 2 + 0.3; B.put(cyl(r * 0.032, 0.016, 6), "steel", X * 0.84, Math.cos(a) * r * 0.155, Math.sin(a) * r * 0.155); } }
    }
    if (HD && w.disc !== false) { var dr = r * (w.style === "bike" || w.style === "wire" ? 0.55 : 0.78), dx = w.style === "bike" || w.style === "wire" ? w.w * 0.5 : X * 0.05; B.put(lathe([[dr * 0.45, dx - 0.005], [dr, dx - 0.005], [dr, dx + 0.005], [dr * 0.45, dx + 0.005], [dr * 0.45, dx - 0.005]], 28, 30), "disc"); }
    var out = B.done(); shade(out, voxels([out.parts], Math.max(0.012, w.w * 0.09)), false); return (cache[key] = out.parts);
  }

  /* ---------------- a finished vehicle ---------------- */
  function shared() { if (!T) T = {}; return T; }
  function geoFor(D, hd) {
    var key = "g|" + D.id + "|" + hd; if (cache[key]) return cache[key];
    var was = HD; HD = hd; var B = new Bench(), info = null;
    var FB = null; try { info = D.build(B, D, hd); if (D.buildFork) { FB = new Bench(); D.buildFork(FB, D, hd); } } finally { HD = was; }
    var geo = B.done(), fork = FB ? FB.done() : null, solid = [];
    [geo, fork].forEach(function (q) { if (q) ["paint", "paint2", "parts"].forEach(function (k) { if (q[k]) solid.push(q[k]); }); });
    var big = D.L > 6.5, V = voxels(solid, big ? 0.09 : D.bike ? 0.035 : 0.055, (D.wheels || []).map(function (w) { return { x: w.x, z: w.z, R: w.R, w: w.w }; }));
    shade(geo, V, true); if (fork) shade(fork, V, true); if (!cache["u|" + D.id]) cache["u|" + D.id] = underMat(D, V);
    return (cache[key] = { geo: geo, fork: fork, info: info || {} });
  }
  // the livery picture of a kind (police bands, ambulance checks): drawn once
  function artMat(D) { var k = "art|" + D.id; if (cache[k]) return cache[k]; var t = tex(D.art(canvas)); return (cache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, transparent: true, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
  function dressLevel(g, D, hd, F) {
    var G = geoFor(D, hd);
    function group(geo) {
      var grp = new THREE.Group(); grp.name = hd ? "near" : "far";
      Object.keys(geo).forEach(function (k) {
        var m = k === "paint" ? F.paint : k === "parts" ? F.parts : k === "glass" ? glassMat() : k === "ui" ? uiMat() : k === "art" ? artMat(D) : F.plateOf(k === "plate2");
        var o = new THREE.Mesh(geo[k], m); o.castShadow = o.receiveShadow = k === "paint" || k === "parts"; if (k === "glass") o.renderOrder = 3; grp.add(o);
      });
      return grp;
    }
    var grp = group(G.geo); if (G.fork) { var fg = group(G.fork); F.forkIn.add(fg); F[hd ? "nearFork" : "farFork"] = fg; }
    F.body.add(grp); return grp;
  }
  function addWheels(F, hd) {
    var was = HD; HD = hd;
    try { F.wheels.forEach(function (w) { var o = new THREE.Mesh(wheelGeo(w.spec), F.parts); o.castShadow = !!hd; o.scale.x = w.side < 0 ? -1 : 1; w.spin.add(o); w[hd ? "hi" : "lo"] = o; }); } finally { HD = was; }
  }
  /* make(id, { color, color2, plate, seed }) → a THREE.Group ready to stand in the world */
  function make(id, o) {
    var D = MODELS[id]; if (!D) return null; shared(); o = o || {};
    var g = new THREE.Group(), col = o.color !== undefined && o.color !== null ? o.color : D.colors ? D.colors[hash(String(o.seed || id)) % D.colors.length] : 0xffffff;
    var F = { id: id, D: D, body: new THREE.Group(), wheels: [], plateMats: [], plateKind: o.plateKind || D.plate || "private", near: null, far: null, hd: -1 };
    F.plate = o.plate || regNo((o.seed || id + ":" + Math.random()), D.state); used[F.plate] = 1;
    F.paint = paintMat(col, o.color2 !== undefined ? o.color2 : D.color2, D.finish); F.parts = uberMat(); F.color = col;
    var pm = {}; F.plateOf = function (two) { if (!pm[two]) { pm[two] = plateMat(F.plate, F.plateKind, two); F.plateMats.push(pm[two]); } return pm[two]; };
    F.body.name = "body"; g.add(F.body);
    if (D.fork) { F.fork = new THREE.Group(); F.fork.position.set(0, D.fork.y, D.fork.z); F.fork.rotation.x = -D.fork.rake; F.forkTurn = new THREE.Group(); F.fork.add(F.forkTurn); F.forkIn = new THREE.Group(); F.fork.updateMatrix(); F.fork.matrix.clone().invert().decompose(F.forkIn.position, F.forkIn.quaternion, F.forkIn.scale); F.forkTurn.add(F.forkIn); F.body.add(F.fork); }
    (D.wheels || []).forEach(function (w) {        // [x, z, R, width, rim, style, colour, front]
      var hold = new THREE.Group(), spin = new THREE.Group(), side = w.x > 0.001 ? 1 : -1; hold.position.set(w.x, w.R, w.z); hold.rotation.order = "YXZ"; hold.add(spin); (D.bike ? w.front && F.forkIn ? F.forkIn : F.body : g).add(hold);
      spin.userData.k = 1 / w.R; F.wheels.push({ hold: hold, spin: spin, side: w.x ? side : 1, front: !!w.front, R: w.R, x: w.x, z: w.z, y0: w.R, spec: w });
    });
    g.userData.wheels = [];             // (they roll by the distance travelled: js/04h-fleetdrive.js)
    F.far = dressLevel(g, D, 0, F); addWheels(F, 0);
    if (D.steerWheel) { F.sw = new THREE.Group(); F.sw.position.set(D.steerWheel[0], D.steerWheel[1], D.steerWheel[2]); F.sw.rotation.x = D.steerWheel[3] || 0.42; F.sw.rotation.order = "XYZ"; F.body.add(F.sw); }
    var un = cache["u|" + id], us = new THREE.Mesh(un.geo, un.mat); us.position.y = 0.015; us.renderOrder = -1; us.name = "under"; g.add(us);
    Object.defineProperty(g.userData, "fleet", { value: F, enumerable: false });      // (hidden from clone and JSON)
    g.userData.plate = F.plate; g.userData.radius = D.radius || Math.min(2.6, D.L * 0.34);
    g.userData.driverSeat = D.driver; if (D.door) g.userData.door = D.door; g.userData.seats = D.seats || [];
    g.userData.vehicle = { kind: D.kind, name: D.name };          // tagged: what this is, for the studios
    level(g, 0); live.push(g); return g;
  }
  function level(g, hd) {
    var F = g.userData.fleet; if (F.hd === hd) return; F.hd = hd;
    if (hd && !F.near) {
      F.near = dressLevel(g, F.D, 1, F); addWheels(F, 1); if (LVS.Dents) LVS.Dents.fresh(g);
      if (F.sw) { var was = HD; HD = 1; var B = new Bench(); B.inside = 1; F.D.wheelRim ? F.D.wheelRim(B) : steering(B, F.D); HD = was; var sg = B.done(); shade(sg, voxels([sg.parts], 0.014), false); F.sw.add(new THREE.Mesh(sg.parts, F.parts)); }
    }
    if (F.near) F.near.visible = !!hd; if (F.sw) F.sw.visible = !!hd; F.far.visible = !hd; if (F.farFork) { F.farFork.visible = !hd; if (F.nearFork) F.nearFork.visible = !!hd; }
    F.wheels.forEach(function (w) { if (w.hi) w.hi.visible = !!hd; w.lo.visible = !hd; });
  }
  function steering(B, D) {
    var R = D.swR || 0.185; B.put(tube([[R, 0, 0], [R * 0.707, R * 0.707, 0], [0, R, 0], [-R * 0.707, R * 0.707, 0], [-R, 0, 0], [-R * 0.72, -R * 0.68, 0], [0, -R * (D.old ? 1 : 0.88), 0], [R * 0.72, -R * 0.68, 0]], D.old ? 0.011 : 0.0155, 9, true), "dash");
    B.put(rbox(0.13, 0.1, 0.045, 0.02), "dashSoft", 0, 0, -0.012); (D.old ? [[0, 1], [2.2, 1], [-2.2, 1]] : [[1.5, 1], [-1.5, 1], [3.14, 1]]).forEach(function (s) { B.put(rbox(0.036, R - 0.05, 0.018, 0.008), D.old ? "dash" : [0x5b5e63, 0.75, 0.42, 0], Math.sin(s[0]) * (R + 0.045) / 2, Math.cos(s[0]) * (R + 0.045) / 2, 0, 0, 0, -s[0]); }); B.put(cyl(0.03, 0.3, 10), "dash", 0, 0, 0.16, 0, Math.PI / 2, 0);
  }
  // near ones in full, far ones simple; at most a few full ones on a phone
  var lodT = 0;
  function update(dt, st) {
    lodT -= dt; if (lodT > 0 || !live.length) return; lodT = 0.25;
    var q = LVS.Quality && LVS.Quality.effective ? LVS.Quality.effective() : "high", max = q === "low" ? 3 : q === "medium" ? 6 : 10, far = q === "low" ? 13 : q === "medium" ? 20 : 30, c = st.camera.position, L = [], built = false;
    live = live.filter(function (g) { if (!g.parent) { g.userData._off = (g.userData._off || 0) + 1; return g.userData._off < 40; } g.userData._off = 0; return true; });
    live.forEach(function (g) { var d = Math.hypot(g.position.x - c.x, g.position.y - c.y, g.position.z - c.z); g.userData._d = d; if (d < far + (g.userData.fleet.hd ? 4 : 0)) L.push(g); else level(g, 0); });
    L.sort(function (a, b) { return a.userData._d - b.userData._d; });
    L.forEach(function (g, i) { if (i >= max) return level(g, 0); if (!g.userData.fleet.near) { if (built) return; built = true; } level(g, 1); });     // (one new full body at a time: no stutter)
  }
  function relive(g) { if (live.indexOf(g) < 0) live.push(g); }
  function define(D) { MODELS[D.id] = D; return D; }
  function recolor(g, col) { var F = g.userData.fleet; if (F) { F.color = col; F.paint.color.copy(lin(col)); if (F.D.color2 === undefined) F.paint.userData.col2.copy(F.paint.color); } }
  return { define: define, make: make, update: update, level: level, models: function () { return MODELS; }, model: function (id) { return MODELS[id]; }, live: function () { return live; }, relive: relive, recolor: recolor,
    regNo: regNo, replate: replate, bolt: bolt, claim: claim, glass: function () { shared(); return glassMat(); }, M: M,
    // a pane of tinted glass for any model: fn(a, b, column, row) → [x, y, z], facing +z
    pane: function (cols, rows, fn, tint) { var B = new Bench(); B.put(normals(grid(cols, rows, function (a, b) { return fn(a, b, Math.round(a * cols), Math.round(b * rows)); }), 60), "glass:" + tint); return B.done().glass; },
    kit: { cv: cv, grid: grid, normals: normals, join: join, rbox: rbox, box: box, lathe: lathe, cyl: cyl, ball: ball, tube: tube, sweep: sweep, plate: plate, squircle: squircle, uv: uv, quad: quad, lerp: lerp, clamp: clamp, sstep: sstep, hd: function () { return HD; }, canvas: canvas, hash: hash } };
})();
