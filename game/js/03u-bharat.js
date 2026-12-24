/* =========================================================================
   LVS.Bharat — 🇮🇳 real places in India, built from open map data
   Colaba & the Gateway (Mumbai), the walled city (Jaipur), the ghats
   (Varanasi), the Golden Temple (Amritsar): 800 × 800 m each. Streets, footprints, parks, the shoreline
   and the lie of the land are the real ones (assets/bharat/*.json, made by
   tools/bharat/); most building HEIGHTS are estimates, and the fronts are
   drawn in each city's manner, not copied from photographs.
   - One place is in memory at a time: you go there by train (🇮🇳 India
     panel), at the wheel if you're driving.
   - The places lie far north of the islands (z ≈ -3200). LVS.Islands.ground /
     stand / step / sea / areaAt are extended here, so walking, driving,
     swimming and "where am I" work there as everywhere else.
   - Every building can be walked into, up to its roof (js/03w-interiors.js); to
     cars it is solid, at its true angle (LVS.Physics.addPoly).
   Map data © OpenStreetMap contributors (ODbL), Overture Maps, Google Open
   Buildings, Microsoft; elevation Copernicus GLO-30: assets/bharat/CREDITS.txt
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Bharat = (function () {
  var PLACES = {
    mumbai: { name: "Colaba & Gateway of India", city: "Mumbai", icon: "🌊", ox: -2400, oz: -3200, spawn: [186, 34, 1.0], train: "मुंबई", desc: "Harbour front, art deco blocks and leafy streets" },
    jaipur: { name: "Pink City, Hawa Mahal", city: "Jaipur", icon: "🏰", ox: 0, oz: -3200, spawn: [150, 26, -2.4], train: "जयपुर", desc: "The walled city's bazaars and the observatory" },
    varanasi: { name: "Dashashwamedh Ghat", city: "Varanasi", icon: "🪔", ox: 2400, oz: -3200, spawn: [48, 224, 1.2], train: "वाराणसी", desc: "Stone steps down to the Ganga, narrow lanes behind" },
    amritsar: { name: "Golden Temple & Heritage Street", city: "Amritsar", icon: "🪯", ox: 4800, oz: -3200, spawn: [-88, -58, 0.97], train: "ਅੰਮ੍ਰਿਤਸਰ", desc: "The Harmandir Sahib in its lake, Akal Takht and the old bazaars" }
  };
  var STYLE = {
    mumbai: { tints: [0xf0e4c8, 0xe6d3b0, 0xdcd8cc, 0xe9cfae, 0xcfd9d2, 0xe8c9b4, 0xd8c9a8, 0xf2ecdc], ground: ["concrete", 6, 0xb9b0a2], roof: 0x9a948a, pave: 0xc9c2b6, deep: 0x1d4a4e, shallow: 0x5f8f80 },
    jaipur: { tints: [0xd98a6c, 0xd07c60, 0xdf9878, 0xcf8468, 0xe0a083, 0xc97a5e], ground: ["sand", 7, 0xd2ae8c], roof: 0xc09a80, pave: 0xd8b49a, deep: 0x1d4a4e, shallow: 0x5f8f80 },
    varanasi: { tints: [0xe2c48e, 0xd9a86a, 0xe6dcc4, 0xb9cbd4, 0xd98f62, 0xe8cf9c, 0xcdb79a, 0xd6a08a], ground: ["sand", 7, 0xa89a86], roof: 0xa89c8a, pave: 0xc4b497, deep: 0x3d4a36, shallow: 0x87835c },
    amritsar: { tints: [0xe9c9a4, 0xdca886, 0xefe0c6, 0xd99a78, 0xe8d3ae, 0xcf8f6c], ground: ["concrete", 6, 0xb5a994], roof: 0xb0a290, pave: 0xf0ece2, deep: 0x1c5560, shallow: 0x4f9a98 }
  };
  var FH = 3.2, st = null, scene = null, cur = null, busy = false, cache = {}, home = null, panel = null, tl = null, shared = {};

  /* ---------------- where things are ---------------- */
  function at(x, z) { return cur && Math.abs(x - cur.ox) <= 400 && Math.abs(z - cur.oz) <= 400 ? cur : null; }
  function i16(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); }
  function grid(A, N, x, z) {
    var f = (N - 1) / 960, u = Math.max(0, Math.min(N - 1.001, (x + 480) * f)), v = Math.max(0, Math.min(N - 1.001, (z + 480) * f)), i = u | 0, j = v | 0; u -= i; v -= j;
    var k = j * N + i; return ((A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v) / 100;
  }
  function shoreD(P, x, z) { return grid(P.d, P.data.dN, x, z); }          // metres to the water; below 0: in it
  function sm(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  // the ground, in the place's own coordinates (y 0 = the water)
  function landY(P, x, z) {
    var h = grid(P.h, P.data.hN, x, z), d = shoreD(P, x, z), D = P.data;
    if (D.ghat) {
      var top = D.step[1] * Math.ceil(36 / D.step[0]);
      if (d < 36) return D.step[1] * (Math.floor(Math.max(0, d) / D.step[0]) + 1);
      return top + (Math.max(top - 1.5, h) - top) * sm((d - 36) / 60);
    }
    return Math.max(1.6, 2.3 + (h - 2.3) * sm(d / 60));
  }
  function kindAt(P, x, z) { var i = Math.floor((x + 400) * 2), j = Math.floor((z + 400) * 2); return i < 0 || j < 0 || i > 1599 || j > 1599 ? 0 : P.kind[j * 1600 + i]; }   // 1 road, 2 pavement, 3 green
  function ground(x, z, yh) {
    var P = at(x, z); if (!P) return null;
    if (yh !== undefined && yh !== null) { var gi = LVS.Interiors.ground(x, z, yh); if (gi !== null) return shoreD(P, x - P.ox, z - P.oz) < 0 ? gi : Math.max(gi, landY(P, x - P.ox, z - P.oz)); }      // a floor, a stair, a roof (js/03w-interiors.js)
    x -= P.ox; z -= P.oz;
    if (shoreD(P, x, z) < 0) return null;
    return landY(P, x, z) + (kindAt(P, x, z) === 2 ? 0.12 : 0);
  }
  function extendIslands() {
    var I = LVS.Islands; if (!I || I._bharat) return; I._bharat = true;
    var g = I.ground, s = I.stand, sp = I.step, se = I.sea, ar = I.areaAt;
    I.ground = function (x, z, y) { return at(x, z) ? ground(x, z, y) : g(x, z, y); };
    I.stand = function (x, z, y, c) { var po = LVS.Daily.poolAt(x, z); if (po) return po.water === null; return at(x, z) ? stand(x, z) : cur && Math.hypot(x - cur.ox, z - cur.oz) < 700 ? false : s(x, z, y, c); };
    I.sea = function (x, z) { var po = LVS.Daily.poolAt(x, z); if (po) return po.water !== null; var P = at(x, z); return P ? edge(P, x, z) && shoreD(P, x - P.ox, z - P.oz) < 0 : se(x, z); };
    I.areaAt = function (x, z) { var P = at(x, z); return P ? nameAt(P, x - P.ox, z - P.oz) : ar(x, z); };
    I.step = function (ox, oz, nx, nz, y, c) {
      if (!cur || !(at(ox, oz) || at(nx, nz))) return sp(ox, oz, nx, nz, y, c);
      if (stand(nx, nz)) return { x: nx, z: nz, ok: true };
      if (stand(nx, oz)) return { x: nx, z: oz, ok: false };
      if (stand(ox, nz)) return { x: ox, z: nz, ok: false };
      return { x: ox, z: oz, ok: false };
    };
  }
  function edge(P, x, z) { return Math.abs(x - P.ox) < 394 && Math.abs(z - P.oz) < 394; }
  function stand(x, z) { var P = at(x, z); return !!P && edge(P, x, z) && shoreD(P, x - P.ox, z - P.oz) >= 0; }
  function nameAt(P, x, z) {
    var best = null, bd = 14 * 14;
    P.data.roads.forEach(function (r) {
      if (!r[3]) return; var L = r[0];
      for (var i = 0; i + 3 < L.length; i += 2) {
        var ax = L[i] / 10, az = L[i + 1] / 10, dx = L[i + 2] / 10 - ax, dz = L[i + 3] / 10 - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        var ex = ax + dx * t - x, ez = az + dz * t - z, d2 = ex * ex + ez * ez; if (d2 < bd) { bd = d2; best = r[3]; }
      }
    });
    return (best ? best + ", " : "") + P.def.name + ", " + P.def.city;
  }

  /* ---------------- textures: each city's fronts, drawn once ---------------- */
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function cv(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  /* fn(g, b, e, R) draws the colours (g), the relief (b: grey = flat, white = out) and what's lit at night (e) */
  function front(seed, fn, plaster) {
    var Wd = 1024, Hd = 512, c = cv(Wd, Hd), b = cv(Wd, Hd), e = cv(Wd / 4, Hd / 4), g = c.getContext("2d"), bg = b.getContext("2d", { willReadFrequently: true }), eg = e.getContext("2d"), R = rng(seed);
    bg.fillStyle = "#808080"; bg.fillRect(0, 0, Wd, Hd); eg.fillStyle = "#000"; eg.fillRect(0, 0, Wd, Hd); eg.scale(0.25, 0.25);
    g.fillStyle = "#fff"; g.fillRect(0, 0, Wd, Hd);
    if (plaster) { g.globalAlpha = 0.34; g.globalCompositeOperation = "multiply"; for (var x = 0; x < 2; x++) g.drawImage(plaster, x * 512, 0, 512, 512); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    fn(g, bg, eg, R);
    // rain streaks and grime
    for (var k = 0; k < 46; k++) { var sx = R() * Wd, sy = R() * Hd, sl = 40 + R() * 170, gr = g.createLinearGradient(0, sy, 0, sy + sl); gr.addColorStop(0, "rgba(52,46,38," + (0.07 + R() * 0.12) + ")"); gr.addColorStop(1, "rgba(52,46,38,0)"); g.fillStyle = gr; g.fillRect(sx, sy, 3 + R() * 16, sl); }
    var n = cv(Wd / 2, Hd / 2), ng = n.getContext("2d", { willReadFrequently: true }); ng.drawImage(b, 0, 0, Wd / 2, Hd / 2);
    var im = ng.getImageData(0, 0, Wd / 2, Hd / 2), D = im.data, w = Wd / 2, h = Hd / 2, Hh = new Uint8Array(w * h), i, j;
    for (i = 0; i < w * h; i++) Hh[i] = D[i * 4];
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
      var dx = (Hh[j * w + (i + 1) % w] - Hh[j * w + (i + w - 1) % w]) / 60, dy = (Hh[((j + 1) % h) * w + i] - Hh[((j + h - 1) % h) * w + i]) / 60, l = Math.sqrt(dx * dx + dy * dy + 1), o = (j * w + i) * 4;
      D[o] = (-dx / l * 0.5 + 0.5) * 255; D[o + 1] = (dy / l * 0.5 + 0.5) * 255; D[o + 2] = (1 / l * 0.5 + 0.5) * 255; D[o + 3] = 255;
    }
    ng.putImageData(im, 0, 0);
    // the panes are glass (rough 0.08, metal: they mirror the sky), all else is wall
    var rm = cv(w, h), rg = rm.getContext("2d"), ri = rg.createImageData(w, h); for (i = 0; i < w * h; i++) { var gls = Math.abs(Hh[i] - 56) < 5; ri.data[i * 4 + 1] = gls ? 20 : 224; ri.data[i * 4 + 2] = gls ? 225 : 0; ri.data[i * 4 + 3] = 255; } rg.putImageData(ri, 0, 0); var rmT = T(rm);
    function T(q, srgb) { var t = new THREE.CanvasTexture(q); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
    return new THREE.MeshStandardMaterial({ map: T(c, true), normalMap: T(n), emissiveMap: T(e, true), emissive: 0xffc27a, emissiveIntensity: 0, roughness: 1, metalness: 1, roughnessMap: rmT, metalnessMap: rmT, vertexColors: true, side: THREE.DoubleSide });
  }
  function arch(g, x, y, w, h, cusp) {           // an opening with an arched head; cusp: the scalloped Rajput arch
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w * 0.55);
    if (cusp) { for (var i = 0; i < 5; i++) { var a = Math.PI + (i + 1) * Math.PI / 5, px = x + w / 2 + Math.cos(a) * w / 2, py = y + w * 0.55 + Math.sin(a) * w * 0.55, a0 = a - Math.PI / 10; g.quadraticCurveTo(x + w / 2 + Math.cos(a0) * w * 0.6, y + w * 0.55 + Math.sin(a0) * w * 0.66, px, py); } }
    else g.quadraticCurveTo(x, y, x + w / 2, y), g.quadraticCurveTo(x + w, y, x + w, y + w * 0.55);
    g.lineTo(x + w, y + h); g.closePath();
  }
  function pane(g, b, e, R, x, y, w, h, frame) { // a window: dark glass, a frame, mullions, sometimes a lit room
    b.fillStyle = "#c0c0c0"; b.fillRect(x - 10, y - 10, w + 20, h + 20); b.fillStyle = "#383838"; b.fillRect(x, y, w, h);
    g.fillStyle = frame; g.fillRect(x - 8, y - 8, w + 16, h + 16);
    var gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#93a6b2"); gr.addColorStop(0.5, "#c3d2da"); gr.addColorStop(1, "#7d8f9b"); g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (R() < 0.45) { g.fillStyle = ["rgba(220,205,170,0.75)", "rgba(170,60,50,0.6)", "rgba(80,120,110,0.6)"][R() * 3 | 0]; g.fillRect(x, y, w * (0.25 + R() * 0.3), h); }
    g.fillStyle = frame; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.35, w, 5);
    if (R() < 0.55) { e.fillStyle = "rgba(255," + (200 + R() * 40 | 0) + ",170," + (0.5 + R() * 0.5) + ")"; e.fillRect(x, y, w, h); }
  }
  function grille(g, x, y, w, h, c, s) { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); for (var i = 0; i <= w; i += s) { g.moveTo(x + i, y); g.lineTo(x + i, y + h); } g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke(); }
  var UPPER = {
    mumbai: [function (g, b, e, R) {              // art deco: banded balconies under eyebrow ledges
      for (var f = 0; f < 2; f++) {
        var y = f * 256; g.fillStyle = "rgba(120,80,50,0.35)"; g.fillRect(0, y + 236, 1024, 8); g.fillRect(0, y + 248, 1024, 4);
        for (var i = 0; i < 4; i++) {
          var x = i * 256;
          if (i % 2) { g.fillStyle = "#3a342e"; g.fillRect(x + 22, y + 46, 212, 120); b.fillStyle = "#202020"; b.fillRect(x + 22, y + 46, 212, 120); pane(g, b, e, R, x + 84, y + 60, 88, 106, "#6b5136");
            g.fillStyle = "rgba(255,250,235,0.95)"; g.fillRect(x + 14, y + 160, 228, 62); b.fillStyle = "#f0f0f0"; b.fillRect(x + 14, y + 160, 228, 62); g.fillStyle = "rgba(130,90,60,0.55)"; for (var q = 0; q < 3; q++) g.fillRect(x + 14, y + 172 + q * 17, 228, 5);
          } else { pane(g, b, e, R, x + 62, y + 62, 132, 112, "#e9e2d2"); if (R() < 0.6) { g.fillStyle = "#d8d8d4"; g.fillRect(x + 92, y + 190, 74, 42); b.fillStyle = "#fff"; b.fillRect(x + 92, y + 190, 74, 42); g.fillStyle = "#4a4d50"; g.beginPath(); g.arc(x + 122, y + 211, 16, 0, 7); g.fill(); } }
          g.fillStyle = "rgba(248,242,228,0.95)"; g.fillRect(x + 6, y + 28, 244, 14); b.fillStyle = "#fff"; b.fillRect(x + 6, y + 28, 244, 14); g.fillStyle = "rgba(30,24,18,0.35)"; g.fillRect(x + 6, y + 42, 244, 9);
        }
      }
    }, function (g, b, e, R) {                    // colonial stone: arched windows, courses, a cornice
      g.strokeStyle = "rgba(70,60,48,0.28)"; g.lineWidth = 2;
      for (var y = 0; y < 512; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); b.fillStyle = "#6a6a6a"; b.fillRect(0, y, 1024, 2); for (var x = (y / 32 % 2) * 32; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
      for (var f = 0; f < 2; f++) for (var i = 0; i < 4; i++) {
        var ax = i * 256 + 70, ay = f * 256 + 40; g.fillStyle = "#f3ead6"; arch(g, ax - 16, ay - 18, 148, 196); g.fill(); b.fillStyle = "#e0e0e0"; arch(b, ax - 16, ay - 18, 148, 196); b.fill();
        g.save(); arch(g, ax, ay, 116, 178); g.clip(); b.save(); arch(b, ax, ay, 116, 178); b.clip(); pane(g, b, e, R, ax + 8, ay, 100, 178, "#4b3b2c"); g.restore(); b.restore();
        g.fillStyle = "#efe5cf"; g.fillRect(i * 256, f * 256 + 234, 256, 16); b.fillStyle = "#fff"; b.fillRect(i * 256, f * 256 + 234, 256, 16);
      }
    }],
    jaipur: [function (g, b, e, R) {              // pink plaster, white-lined cusped arches and painted borders
      for (var f = 0; f < 2; f++) for (var i = 0; i < 4; i++) {
        var x = i * 256, y = f * 256; g.strokeStyle = "rgba(255,246,232,0.9)"; g.lineWidth = 5; g.strokeRect(x + 16, y + 20, 224, 202);
        [52, 146].forEach(function (o) {
          g.fillStyle = "#fff3e2"; arch(g, x + o - 9, y + 42, 76, 146, true); g.fill(); b.fillStyle = "#d8d8d8"; arch(b, x + o - 9, y + 42, 76, 146, true); b.fill();
          g.fillStyle = R() < 0.35 ? "#5d7d5a" : "#3a2620"; arch(g, x + o, y + 54, 58, 134, true); g.fill(); b.fillStyle = "#303030"; arch(b, x + o, y + 54, 58, 134, true); b.fill();
          grille(g, x + o, y + 128, 58, 60, "rgba(240,215,190,0.8)", 9); if (R() < 0.5) { e.fillStyle = "rgba(255,205,140,0.8)"; arch(e, x + o, y + 54, 58, 134); e.fill(); }
        });
        g.fillStyle = "rgba(255,246,232,0.85)"; for (var k = 0; k < 16; k++) { g.beginPath(); g.arc(x + 8 + k * 16, y + 236, 5, 0, 7); g.fill(); } g.fillRect(x, y + 246, 256, 5);
      }
    }, function (g, b, e, R) {                    // jharokhas: little domed bays with stone lattice
      for (var f = 0; f < 2; f++) for (var i = 0; i < 4; i++) {
        var x = i * 256 + 44, y = f * 256 + 60; b.fillStyle = "#fafafa"; b.fillRect(x, y, 168, 140); g.fillStyle = "rgba(255,240,224,0.35)"; g.fillRect(x, y, 168, 140);
        g.beginPath(); g.ellipse(x + 84, y, 84, 42, 0, Math.PI, 0); g.fillStyle = "rgba(255,232,210,0.7)"; g.fill(); b.beginPath(); b.ellipse(x + 84, y, 84, 42, 0, Math.PI, 0); b.fill();
        for (var k = 0; k < 3; k++) { g.fillStyle = "#33211b"; arch(g, x + 10 + k * 52, y + 14, 44, 96, true); g.fill(); b.fillStyle = "#404040"; arch(b, x + 10 + k * 52, y + 14, 44, 96, true); b.fill(); g.strokeStyle = "#fff0de"; g.lineWidth = 4; g.stroke(); grille(g, x + 10 + k * 52, y + 60, 44, 50, "rgba(250,220,195,0.9)", 7); if (R() < 0.35) { e.fillStyle = "rgba(255,200,130,0.8)"; e.fillRect(x + 12 + k * 52, y + 30, 40, 76); } }
        g.fillStyle = "#fff3e2"; g.fillRect(x - 8, y + 118, 184, 7); g.fillRect(x - 8, y + 136, 184, 5); g.fillStyle = "rgba(60,28,20,0.4)"; g.fillRect(x, y + 141, 168, 14); g.fillStyle = "rgba(255,246,232,0.8)"; g.fillRect(i * 256, f * 256 + 238, 256, 6);
      }
    }],
    varanasi: [function (g, b, e, R) {            // tall narrow houses: wooden shutters, small balconies, pipes and wires
      for (var f = 0; f < 2; f++) for (var i = 0; i < 4; i++) {
        var x = i * 256, y = f * 256; pane(g, b, e, R, x + 84, y + 58, 88, 118, "#7a4a26");
        var s = ["#2f6f6a", "#8a4b24", "#3e6a94"][R() * 3 | 0]; [x + 40, x + 180].forEach(function (q) { g.fillStyle = s; g.fillRect(q, y + 52, 38, 130); b.fillStyle = "#e8e8e8"; b.fillRect(q, y + 52, 38, 130); g.fillStyle = "rgba(0,0,0,0.25)"; for (var k = 0; k < 10; k++) g.fillRect(q + 4, y + 60 + k * 12, 30, 3); });
        if (R() < 0.5) { b.fillStyle = "#fff"; b.fillRect(x + 28, y + 196, 200, 12); g.fillStyle = "#a89a84"; g.fillRect(x + 28, y + 196, 200, 12); grille(g, x + 28, y + 138, 200, 58, "#33302c", 14); }
        g.fillStyle = "rgba(90,70,50,0.45)"; g.fillRect(x, y + 244, 256, 7); if (R() < 0.4) { g.fillStyle = "#7d7a74"; g.fillRect(x + 6, y, 9, 256); }
      }
    }, function (g, b, e, R) {                    // Chunar sandstone and old brick
      for (var y = 0; y < 512; y += 16) for (var x = -(y / 16 % 2) * 20; x < 1024; x += 40) { g.fillStyle = "rgba(" + (120 + R() * 50 | 0) + "," + (72 + R() * 34 | 0) + ",46," + (0.25 + R() * 0.3) + ")"; g.fillRect(x + 1, y + 1, 38, 14); b.fillStyle = "#8c8c8c"; b.fillRect(x + 1, y + 1, 38, 14); }
      for (var f = 0; f < 2; f++) for (var i = 0; i < 4; i++) { var ax = i * 256 + 78, ay = f * 256 + 50; g.fillStyle = "#cba774"; arch(g, ax - 13, ay - 16, 126, 170, true); g.fill(); b.fillStyle = "#eee"; arch(b, ax - 13, ay - 16, 126, 170, true); b.fill(); g.save(); arch(g, ax, ay, 100, 154, true); g.clip(); pane(g, b, e, R, ax, ay, 100, 154, "#5a3a22"); g.restore(); g.fillStyle = "#c9a877"; g.fillRect(i * 256, f * 256 + 232, 256, 14); b.fillStyle = "#fff"; b.fillRect(i * 256, f * 256 + 232, 256, 14); }
    }]
  };
  UPPER.amritsar = [UPPER.varanasi[1], UPPER.mumbai[1]];
  var SIGNS = { amritsar: ["ਅੰਮ੍ਰਿਤਸਰੀ ਕੁਲਚਾ", "PHULKARI", "ਲੱਸੀ LASSI", "KIRPAN & KARA", "PAPAD WARIYAN", "ਜੁੱਤੀ JUTTI", "SHAWLS", "ਮਿਠਾਈ SWEETS"], mumbai: ["चाय • CHAI", "KIRANA STORE", "मेडिकल MEDICAL", "BOOKS & MAPS", "वडा पाव", "TAILOR", "CAFE", "SAREES"], jaipur: ["जयपुरी रज़ाई", "BLUE POTTERY", "मोजड़ी JUTTI", "GEMS", "लस्सी LASSI", "BANDHANI", "मिठाई SWEETS", "HANDICRAFTS"], varanasi: ["बनारसी साड़ी", "SILK HOUSE", "पान PAAN", "BRASS & BELLS", "कचौड़ी", "GUEST HOUSE", "पूजा सामग्री", "लस्सी LASSI"] };
  function shopFront(key) {
    return function (g, b, e, R) {                // two rows of four shops (one front is a row high)
      for (var i = 0; i < 8; i++) {
        var x = i % 4 * 256, y = (i >> 2) * 256, pink = key === "jaipur", open = R() < 0.72;
        b.fillStyle = "#303030"; b.fillRect(x + 20, y + 76, 216, 176);
        if (open) {
          g.fillStyle = "#241c17"; g.fillRect(x + 20, y + 76, 216, 176);
          for (var s = 0; s < 4; s++) { g.fillStyle = "#6b4a2c"; g.fillRect(x + 24, y + 108 + s * 34, 208, 4); for (var q = 0; q < 14; q++) { g.fillStyle = "hsl(" + (R() * 360 | 0) + "," + (45 + R() * 35 | 0) + "%," + (38 + R() * 28 | 0) + "%)"; var qh = 12 + R() * 16; g.fillRect(x + 27 + q * 14.6, y + 108 + s * 34 - qh, 12, qh); } }
          e.fillStyle = "rgba(255,225,170,0.85)"; e.fillRect(x + 20, y + 76, 216, 150);
        } else { g.fillStyle = "#7f878c"; g.fillRect(x + 20, y + 76, 216, 176); for (var k = 0; k < 22; k++) { g.fillStyle = k % 2 ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.12)"; g.fillRect(x + 20, y + 76 + k * 8, 216, 4); } }
        var col = pink ? "#fff1df" : ["#0f6a4c", "#a3202a", "#1b4c8c", "#c4711a", "#5b2a77", "#13616b"][R() * 6 | 0];
        g.fillStyle = col; g.fillRect(x + 12, y + 26, 232, 46); b.fillStyle = "#fff"; b.fillRect(x + 12, y + 26, 232, 46);
        g.fillStyle = pink ? "#5c1c14" : "#fff8e6"; g.font = "700 27px 'Noto Sans Devanagari', 'Nirmala UI', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(SIGNS[key][i], x + 128, y + 50, 218);
        g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x + 20, y + 76, 216, 12);
      }
    };
  }
  function plainFloor(g, b, e, R) {               // the ground floor off the main streets: a door, a barred window
    for (var i = 0; i < 8; i++) {
      var x = i % 4 * 256, y = (i >> 2) * 256; g.fillStyle = "rgba(70,60,50,0.35)"; g.fillRect(x, y + 206, 256, 50);
      if (i % 2) { g.fillStyle = "#d8cbb0"; g.fillRect(x + 72, y + 58, 112, 198); g.fillStyle = ["#5b3a22", "#2d5b58", "#3b4d74", "#6d2f22"][R() * 4 | 0]; g.fillRect(x + 82, y + 68, 92, 188); b.fillStyle = "#404040"; b.fillRect(x + 82, y + 68, 92, 188); g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x + 126, y + 68, 4, 188); }
      else { pane(g, b, e, R, x + 76, y + 84, 104, 92, "#d9ccb2"); grille(g, x + 76, y + 84, 104, 92, "#2e2c2a", 13); }
    }
  }
  function img(url) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = url; }); }
  function scan(id, metres, color, dir, two) {          // two: seen from both sides, with vertex colours if it is 2
    var k = id + metres + color + (two || ""); if (shared[k]) return shared[k];
    var m = shared[k] = new THREE.MeshStandardMaterial({ color: color, roughness: 0.95 }); m.userData.keep = true; if (two) m.side = THREE.DoubleSide; if (two === 2) m.vertexColors = true;
    ["diff", "nor"].forEach(function (w) { tl.load((dir || "assets/world/") + id + "_" + w + ".jpg", function (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = 8; if (w === "diff") { t.colorSpace = THREE.SRGBColorSpace; m.map = t; } else m.normalMap = t; m.needsUpdate = true; }); });
    return m;
  }

  /* ---------------- meshes ---------------- */
  function Buf() { this.p = []; this.u = []; this.c = []; this.i = []; }
  Buf.prototype.v = function (x, y, z, u, v, c) { this.p.push(x, y, z); this.u.push(u, v); if (c) this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; };
  Buf.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  Buf.prototype.mesh = function (mat, o) {
    if (!this.i.length) return null;
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere();
    var m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!(o && o.cast); m.matrixAutoUpdate = false; m.userData.noEdit = true; return m;
  };
  function pts(r) { var o = []; for (var i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i] / 10, r[i + 1] / 10)); return o; }
  function area(P) { return THREE.ShapeUtils.area(P); }
  // a flat polygon (rings) laid at fy(x, z)
  function flat(B, rings, fy, c) {
    var o = pts(rings[0]), hs = rings.slice(1).map(pts); if (o.length < 3) return;
    if (area(o) < 0) o.reverse(); hs.forEach(function (h) { if (area(h) > 0) h.reverse(); });
    var T = THREE.ShapeUtils.triangulateShape(o, hs), all = o.concat.apply(o, hs), b = B.p.length / 3;
    all.forEach(function (q) { B.v(q.x, fy(q.x, q.y), q.y, q.x, -q.y, c); });
    T.forEach(function (t) { B.i.push(b + t[0], b + t[2], b + t[1]); });
  }
  function pause() { return new Promise(function (r) { setTimeout(r, 0); }); }

  async function build(P, plaster) {
    var D = P.data, key = P.key, S = STYLE[key], G = P.group, PH = LVS.Physics, R = rng(4242);
    var y = function (x, z) { return landY(P, x, z); }, yp = function (x, z) { return landY(P, x, z) + 0.12; };
    // the surface map: what's underfoot, and the picture on the map
    var c = cv(1600, 1600), g = c.getContext("2d", { willReadFrequently: true });
    function paint(list, col) { g.fillStyle = col; list.forEach(function (rs) { g.beginPath(); rs.forEach(function (r) { for (var i = 0; i < r.length; i += 2) g[i ? "lineTo" : "moveTo"]((r[i] / 10 + 400) * 2, (r[i + 1] / 10 + 400) * 2); g.closePath(); }); g.fill("evenodd"); }); }
    g.fillStyle = "#000"; g.fillRect(0, 0, 1600, 1600); paint(D.layers.road, "#ff0000"); paint(D.layers.pave, "#00ff00"); paint(D.layers.green, "#0000ff");
    var px = g.getImageData(0, 0, 1600, 1600).data; P.kind = new Uint8Array(2560000);
    for (var q = 0; q < 2560000; q++) P.kind[q] = px[q * 4] > 127 ? 1 : px[q * 4 + 1] > 127 ? 2 : px[q * 4 + 2] > 127 ? 3 : 0;
    g.fillStyle = "#cbbfa8"; g.fillRect(0, 0, 1600, 1600); paint(D.layers.pave, "#ddd3bf"); paint(D.layers.green, "#8fae6c"); paint(D.layers.road, "#5c6067"); paint(D.water, "#3f8fa8"); paint(D.b.map(function (b) { return b[0]; }), "#a07a5c");
    P.map = cv(800, 800); P.map.getContext("2d").drawImage(c, 0, 0, 800, 800); c.width = 1;
    await pause();

    // ground, streets, footpaths with kerbs, parks
    var road = scan("asphalt", 5, 0xffffff), pave = key === "amritsar" ? scan("terrazzo", 3, 0xd6ecff, "assets/city/") : scan("pavers", 3, S.pave), gm = scan(S.ground[0], S.ground[1], S.ground[2]), green = scan("leafy_grass", 4, 0xa9b88c, "assets/nature/");
    P.wet = [road, pave, gm];
    [["road", road, y], ["pave", pave, yp], ["green", green, y], ["ground", gm, y]].forEach(function (L) {
      var tiles = {}; D.layers[L[0]].forEach(function (rs) { var k = Math.floor(rs[0][0] / 2000) + "," + Math.floor(rs[0][1] / 2000); flat(tiles[k] || (tiles[k] = new Buf()), rs, L[2]); });
      Object.keys(tiles).forEach(function (k) { var m = tiles[k].mesh(L[1]); if (m) G.add(m); });
    });
    var K = new Buf();
    D.kerb.forEach(function (r) { var o = pts(r); for (var i = 0; i < o.length; i++) { var a = o[i], b = o[(i + 1) % o.length], n = Math.max(1, Math.ceil(a.distanceTo(b) / 20)); for (var s = 0; s < n; s++) { var p0 = a.clone().lerp(b, s / n), p1 = a.clone().lerp(b, (s + 1) / n), h0 = y(p0.x, p0.y), h1 = y(p1.x, p1.y), l = p0.distanceTo(p1); K.quad(K.v(p0.x, h0 - 0.1, p0.y, 0, 0), K.v(p1.x, h1 - 0.1, p1.y, l, 0), K.v(p1.x, h1 + 0.12, p1.y, l, 0.22), K.v(p0.x, h0 + 0.12, p0.y, 0, 0.22)); } } });
    var kmat = scan("plaster", 4, { varanasi: 0xa88a60, amritsar: 0xefeae0 }[key] || 0x8d867a, "assets/city/", 1); P.wet.push(kmat); var km = K.mesh(kmat); if (km) G.add(km);
    await pause();

    // the water's edge: the ghats' steps, or a sea wall; and the water
    var E = new Buf();
    function riser(L, y0, y1) { for (var i = 0; i + 3 < L.length; i += 2) { var ax = L[i] / 10, az = L[i + 1] / 10, bx = L[i + 2] / 10, bz = L[i + 3] / 10, l = Math.hypot(bx - ax, bz - az), t1a = typeof y1 === "function" ? y1(ax, az) : y1, t1b = typeof y1 === "function" ? y1(bx, bz) : y1; E.quad(E.v(ax, y0, az, 0, y0), E.v(bx, y0, bz, l, y0), E.v(bx, t1b, bz, l, t1b), E.v(ax, t1a, az, 0, t1a)); } }
    D.ghats.forEach(function (gh, k) { var h = D.step[1] * (k + 1); gh[0].forEach(function (rs) { flat(E, rs, function () { return h; }); }); gh[1].forEach(function (L) { riser(L, k ? h - D.step[1] : -3, h); }); });
    if (!D.ghat) D.shore.forEach(function (L) { riser(L, -3, y); });
    var em = E.mesh(kmat, { cast: true }); if (em) G.add(em);
    if (D.water.length) {
      var wb = new Buf(); D.water.forEach(function (rs) { flat(wb, rs, function () { return 0; }); });
      // on past the edge of the square, to the haze
      var far = function (x0, x1, z0, z1) { var n = 8; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var ax = x0 + (x1 - x0) * i / n, bx = x0 + (x1 - x0) * (i + 1) / n, az = z0 + (z1 - z0) * j / n, bz = z0 + (z1 - z0) * (j + 1) / n; if (shoreD(P, (ax + bx) / 2, (az + bz) / 2) < 0) wb.quad(wb.v(ax, 0, az, 0, 0), wb.v(ax, 0, bz, 0, 1), wb.v(bx, 0, bz, 1, 1), wb.v(bx, 0, az, 1, 0)); } };
      far(480, 1700, -480, 480); far(480, 1700, 480, 1700); far(480, 1700, -1700, -480); far(-480, 480, 480, 1700); far(-480, 480, -1700, -480);
      var wm = LVS.Water && LVS.Water.material ? LVS.Water.material({ deep: S.deep, shallow: S.shallow, chop: { varanasi: 0.45, amritsar: 0.1 }[key] || 0.9 }) : new THREE.MeshStandardMaterial({ color: S.deep, roughness: 0.2 });
      P.waterMat = wm; var wmesh = wb.mesh(wm); wmesh.receiveShadow = false; var pp = wmesh.geometry.attributes.position, dd = new Float32Array(pp.count); for (q = 0; q < pp.count; q++) dd[q] = Math.min(8, Math.max(0.4, -shoreD(P, pp.getX(q), pp.getZ(q)) * 0.3)); wmesh.geometry.setAttribute("aDepth", new THREE.BufferAttribute(dd, 1)); G.add(wmesh);
    }
    await pause();

    // buildings
    var FT = LVS.Fronts, FR = FT && FT.wants(key) ? await FT.begin(P) : null;      // (this city's own fronts: js/03ya-fronts.js)
    var up = FR ? [] : UPPER[key].map(function (f, i) { return front(31 + i * 7, f, plaster); }), shop = FR ? null : front(77, shopFront(key), plaster), plain = FR ? null : front(91, plainFloor, plaster), roof = scan("plaster", 6, 0xffffff, "assets/city/", 2);
    P.lit = FR ? [] : up.concat([shop, plain]);
    P.lit.forEach(function (m) { P.own.push(m, m.map, m.normalMap, m.emissiveMap); });
    var mats = FR ? [roof, roof, roof, roof, roof] : up.concat([shop, plain, roof]), tiles = {}, tanks = [], leaves = [], SB = new Buf(), col = new THREE.Color(), rc = new THREE.Color(S.roof).multiplyScalar(0.75), LM = P.landmarks = { spires: [] };
    for (var bi = 0; bi < D.b.length; bi++) {
      var B0 = D.b[bi], B = LVS.Objects.building(key, B0); if (!B) { P.objs.push(objOf(P, B0, null)); continue; } var o = pts(B[0][0]); if (area(o) < 0) o.reverse();
      var lo = 1e9, hi = -1e9, cx = 0, cz = 0; o.forEach(function (v) { var h = y(v.x, v.y); lo = Math.min(lo, h); hi = Math.max(hi, h); cx += v.x / o.length; cz += v.y / o.length; });
      var A = Math.abs(area(o)), taj = key === "mumbai" && /^Taj Mahal Palace/.test(B[3] || ""), fl = B[1], fh = B[2] === 1 ? LVS.Temples.height(B) : FH, base = hi + 0.06, top = base + fl * fh, si = taj || (B[2] === 1) ? 1 : R() < 0.62 ? 0 : 1;
      if (taj && A > 2500) LM.taj = { o: o, top: top, base: base, tower: D.b.some(function (q) { return q[3] === "Taj Mahal Tower"; }) };
      if (B[2] === 2) top = hi + 5;                                                        // the observatory's drums, open to the sky
      col.setHex(taj ? 0xd9cdb8 : S.tints[R() * S.tints.length | 0]); var tem = LVS.Temples.is(B); if (tem) col.setHex(LVS.Temples.paint(key, B)); if (key === "amritsar" && !tem && shoreD(P, cx, cz) < 48) col.setHex(0xfbf6ec).multiplyScalar(1.35); col.multiplyScalar(tem ? LVS.Temples.faith(B[3]) === "temple" ? 0.56 : 0.85 : 0.5 + R() * 0.12);
      var tk = Math.floor(cx / 200) + "," + Math.floor(cz / 200), T = tiles[tk] || (tiles[tk] = mats.map(function () { return new Buf(); }));
      var rings = [o].concat(B[0].slice(1).map(function (r) { var h = pts(r); if (area(h) > 0) h.reverse(); return h; })), par = 0.8, rec = record(P, B, rings, base, fh, top, false); rec.id = LVS.Objects.bid(key, B0); if (B[9]) { rec.use = B[9]; rec.parts = [];      /* a shop, a classroom: one open floor. Hotels and hospitals are divided by js/03zi-rooms.js */ rec.useName = B[10]; if (!rec.name) rec.name = B[10]; } if (tem) { rec.temple = { col: LVS.Temples.paint(key, B), faith: LVS.Temples.faith(B[3]), q: P.qibla }; if (/Harmandir/.test(rec.name)) fourDoors(rec); } rec.doors.forEach(function (dr) { leaves.push({ rec: rec, at: [dr.x - P.ox, base, dr.z - P.oz, 1, Math.atan2(dr.nx, dr.nz)] }); }); P.objs.push(objOf(P, B0, rec)); if (B[2] === 3) { LM.hawaRec = rec; LM.hawaCol = col.clone(); }
      if (taj && A > 2500) LM.taj.rec = rec; var fb = FR && !tem && B[2] === 0 ? FT.building(FR, rec, { x: cx, z: cz, area: A, fl: fl, base: base, top: top, taj: taj, id: rec.id }) : null;
      rings.forEach(function (P0) {
        for (var i = 0; i < P0.length; i++) {
          var a = P0[i], b = P0[(i + 1) % P0.length], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz); if (l < 0.05) continue;
          var nx = dz / l, nz = -dx / l, mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2, busyStreet = false;
          for (var s = 1.5; s < 7 && !busyStreet; s += 1.5) busyStreet = kindAt(P, mx + nx * s, mz + nz * s) === 1;
          if (key === "varanasi" && !busyStreet) busyStreet = kindAt(P, mx + nx * 1.5, mz + nz * 1.5) === 2 && R() < 0.4;
          var bays = Math.max(1, Math.round(l / 3.2)), w = l < 1.5 ? 0.012 : bays / 4, u0 = l < 1.5 ? 0 : (R() * 4 | 0) / 4, g0 = lo - 0.3, g1 = base + fh, row = R() < 0.5 ? 0.5 : 0;
          if (fb) { FT.edge(FR, fb, a, b, { nx: nx, nz: nz, l: l, street: busyStreet, hole: P0 !== rings[0], ground: y, g0: g0, dh: LVS.Interiors.DH, cuts: LVS.Interiors.cut(rec, [a.x + P.ox, a.y + P.oz], [b.x + P.ox, b.y + P.oz], 0) }); continue; }
          if (B[2] === 3) continue;                                                          // (Hawa Mahal: its own fronts, below)
          var shopHere = busyStreet && l > 2.4 && !taj && B[2] === 0, gb = T[tem ? 4 : shopHere ? 2 : 3], ub = T[si]; if (shopHere) rec.shop = true;
          LVS.Interiors.cut(rec, [a.x + P.ox, a.y + P.oz], [b.x + P.ox, b.y + P.oz], 0).forEach(function (q) {
            var ya = q[4] === null ? g0 : base + LVS.Interiors.DH, s1 = u0 + w * (1 - q[6] / l), s2 = u0 + w * (1 - q[7] / l), V = function (yy) { return row + 0.5 * (yy - g0) / (g1 - g0); }, x1 = q[0] - P.ox, z1 = q[1] - P.oz, x2 = q[2] - P.ox, z2 = q[3] - P.oz;
            if (tem) { s1 = q[6]; s2 = q[7]; V = function (yy) { return yy; }; LVS.Temples.bands(gb, x1, z1, x2, z2, nx, nz, base, top, col, q[4] !== null); }
            gb.quad(gb.v(x1, ya, z1, s1, V(ya), col), gb.v(x1, g1, z1, s1, row + 0.5, col), gb.v(x2, g1, z2, s2, row + 0.5, col), gb.v(x2, ya, z2, s2, V(ya), col)); if (q[4] !== null && base - g0 > 0.05) gb.quad(gb.v(x1, g0, z1, s1, row, col), gb.v(x1, base, z1, s1, row, col), gb.v(x2, base, z2, s2, row, col), gb.v(x2, g0, z2, s2, row, col));
          });
          if (fl > 1 || B[2] === 2) ub.quad(ub.v(a.x, g1, a.y, u0 + w, 0, col), ub.v(a.x, top, a.y, u0 + w, (top - g1) / FH / 2, col), ub.v(b.x, top, b.y, u0, (top - g1) / FH / 2, col), ub.v(b.x, g1, b.y, u0, 0, col));
          var rb = T[4]; rb.quad(rb.v(a.x, top, a.y, 0, 0, col), rb.v(a.x, top + par, a.y, 0, par, col), rb.v(b.x, top + par, b.y, l, par, col), rb.v(b.x, top, b.y, l, 0, col));
        }
      });
      if (B[2] !== 2 && B[2] !== 3) flat(fb ? FT.buf(FR, fb) : T[4], rec.shaft ? B[0].concat([holeOf(rec, P)]) : B[0], function () { return top; }, fb ? fb.roof : rc);
      if (rec.shaft) headhouse(T[4], rec, P, fb ? fb.tint : col, rc);
      register(P, rec, top - lo, SB);
      if (A > 45 && fl > 1 && B[2] !== 3 && inside(o, cx, cz) && rec.shaft) { var tq = LVS.Interiors.frame(rec.shaft.x - P.ox, rec.shaft.z - P.oz, rec.shaft.a), te = tq(0, rec.shaft.l + 1.4); if (inside(o, te[0], te[1]) && R() < 0.8) { var ts = 0.8 + R() * 0.3; tanks.push([te[0], top, te[1], ts]); rec.tank = [te[0] + P.ox, te[1] + P.oz]; } }
      if (fb) { FT.crown(FR, fb, rings); FT.roofs(FR, fb, rings, rec.tank && tanks[tanks.length - 1]); if (bi % 130 === 129) await pause(); }
      if (bi % 400 === 399) await pause();
    }
    Object.keys(tiles).forEach(function (k) { tiles[k].forEach(function (b, i) { var m = b.mesh(mats[i], { cast: true }); if (m) G.add(m); }); });
    inst(P, new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10).translate(0, 1.0, 0), std(P, 0x17181a, 0.6), tanks, true);
    var sbm = SB.mesh(kmat, {}); if (sbm) P.group.add(sbm);
    // the doors, shut until you come near
    [0x5b3a22, 0x2d5b58, 0x6d2f22].forEach(function (cl, i) {
      var L = leaves.filter(function (_, k) { return k % 3 === i; }), dw = std(P, cl, 0.7, false, "wood"), dm = inst(P, FR ? FT.leaf() : new THREE.BoxGeometry(1.2, 2.25, 0.06).translate(0, 1.125, 0), dw, L.map(function (e) { return e.at; })); if (FR) dw.vertexColors = true;
      L.forEach(function (e, n) { e.rec.leafs.push(function (on) { DUM.position.set(e.at[0], e.at[1], e.at[2]); DUM.rotation.set(0, e.at[4], 0); DUM.scale.setScalar(on ? 1 : 0.0001); DUM.updateMatrix(); dm.setMatrixAt(n, DUM.matrix); dm.instanceMatrix.needsUpdate = true; }); });
    });
    await pause();

    // lamp posts with the wires strung between them
    var lamps = D.lamps.map(function (l) { return [l[0] / 10, y(l[0] / 10, l[1] / 10), l[1] / 10, 1, l[2] / 100]; });
    inst(P, new THREE.CylinderGeometry(0.06, 0.1, 6.4, 6).translate(0, 3.2, 0), std(P, 0x6e7276, 0.6), lamps, true);
    P.lampMat = std(P, 0xfff0cc, 0.5); P.lampMat.emissive.setHex(0xffc56e); P.lampMat.emissiveIntensity = 0; inst(P, new THREE.BoxGeometry(0.26, 0.12, 0.9).translate(0, 6.3, 0.5), P.lampMat, lamps);
    lamps.forEach(function (l) { P.cols.push(PH.addCircle(l[0] + P.ox, l[2] + P.oz, 0.14, "prop")); });
    var wires = []; lamps.forEach(function (a, i) { var best = [lamps[i + 1], lamps[i + 2]]; best.forEach(function (b, k) { if (!b || Math.hypot(a[0] - b[0], a[2] - b[2]) > 48) return; for (var w = 0; w < 2; w++) for (var s = 0; s < 6; s++) [s, s + 1].forEach(function (t) { t /= 6; wires.push(a[0] + (b[0] - a[0]) * t, a[1] + 5.9 - w * 0.35 + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * (0.7 + k * 0.3), a[2] + (b[2] - a[2]) * t); }); }); });
    var wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3)); var wmat = new THREE.LineBasicMaterial({ color: 0x1c1c1e }); P.own.push(wmat); G.add(new THREE.LineSegments(wg, wmat));
    // market carts under umbrellas along the busy pavements
    var carts = [], tries = 0; while (carts.length < 46 && tries++ < 6000) { var kx = R() * 760 - 380, kz = R() * 760 - 380; if (kindAt(P, kx, kz) !== 2 || D.ghat && shoreD(P, kx, kz) < 40) continue; var nr = false; for (var an = 0; an < 8; an++) if (kindAt(P, kx + Math.cos(an * 0.785) * 2.2, kz + Math.sin(an * 0.785) * 2.2) === 1) nr = true; if (!nr || PH.resolveCircle(kx + P.ox, kz + P.oz, 0.9).hit) continue; carts.push([kx, yp(kx, kz), kz, 1, R() * 6.28]); P.cols.push(PH.addCircle(kx + P.ox, kz + P.oz, 0.75, "prop", 1)); }
    var cloths = [0xd8452e, 0xe8a326, 0x2f7f5f, 0x2d5f9c]; inst(P, new THREE.BoxGeometry(1.7, 0.12, 1).translate(0, 0.85, 0), std(P, 0x7a5230, 0.9), carts, true); inst(P, new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12).rotateX(Math.PI / 2).translate(0.55, 0.34, 0.5), std(P, 0x2a2a2a, 0.8), carts); inst(P, new THREE.BoxGeometry(0.08, 0.8, 0.08).translate(-0.7, 0.4, 0), std(P, 0x6a4a2c, 0.9), carts);
    cloths.forEach(function (cl, i) { inst(P, new THREE.ConeGeometry(1.45, 0.55, 10, 1, true).translate(0, 2.45, 0), std(P, cl, 0.85, true), carts.filter(function (_, k) { return k % 4 === i; }), true); });
    inst(P, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5).translate(0, 1.6, 0), std(P, 0x8a6a44, 0.9), carts);
    [0xe8862a, 0xc9302c, 0x7fae3a, 0xf0c936].forEach(function (cl, i) { inst(P, new THREE.IcosahedronGeometry(0.2, 1).scale(1.3, 0.8, 1.2).translate(-0.6 + i * 0.4, 1.0, (i % 2) * 0.3 - 0.15), std(P, cl, 0.7, false, "wood"), carts); });
    var stones = [rock(0xc9a873, 3), rock(0xd4775a, 2.5), rock(0xe0b277, 3)]; if (FR) stones.push(LVS.Monuments.honey(P)); landmarks(P, y); P.group.traverse(function (o) { if (o.isMesh && stones.indexOf(o.material) >= 0) metres(o.geometry); });
    trees(P, y);
    if (!LVS.CityLife) parkedAutos(P);      // (js/03zd-citylife.js parks the streets of each city with its own)
    // a ring of plain blocks beyond the edge, so the city goes on into the haze
    var ringB = [], rg = new Buf(), R2 = rng(99);
    for (var ex = -760; ex <= 760; ex += 40) for (var ez = -760; ez <= 760; ez += 40) { if (Math.max(Math.abs(ex), Math.abs(ez)) < 420 || shoreD(P, ex, ez) < (Math.max(Math.abs(ex), Math.abs(ez)) > 480 ? 40 : 45)) continue; ringB.push([ex + R2() * 12, landY(P, ex, ez) - 1, ez + R2() * 12, 0.7 + R2() * 0.6, R2() * 0.4]); }
    if (FR) { FT.beyond(FR, ringB); await FT.finish(FR); }
    else S.tints.slice(0, 4).forEach(function (t, i) { inst(P, new THREE.BoxGeometry(24, 13, 21).translate(0, 6.5, 0), std(P, new THREE.Color(t).multiplyScalar(0.8), 0.95), ringB.filter(function (_, k) { return k % 4 === i; })); });
    for (ex = -1600; ex < 1600; ex += 80) for (ez = -1600; ez < 1600; ez += 80) { if (ex >= -400 && ex < 400 && ez >= -400 && ez < 400) continue; if (shoreD(P, ex + 40, ez + 40) < 8) continue; var gy = function (a, b) { return Math.max(1.5, landY(P, a, b)) - 0.05; }; rg.quad(rg.v(ex, gy(ex, ez), ez, ex, ez), rg.v(ex, gy(ex, ez + 80), ez + 80, ex, ez + 80), rg.v(ex + 80, gy(ex + 80, ez + 80), ez + 80, ex + 80, ez + 80), rg.v(ex + 80, gy(ex + 80, ez), ez, ex + 80, ez)); }
    var rm = rg.mesh(gm); if (rm) G.add(rm);
    G.position.set(P.ox, 0, P.oz); G.updateMatrixWorld(true);
  }
  /* what js/03w-interiors.js needs to know of a building, in world coordinates */
  // the Harmandir Sahib is open on all four sides; the Guru Granth Sahib sits in the middle
  function fourDoors(R) { var r = R.rings[0], cx = 0, cz = 0, d = R.doors[0]; r.forEach(function (q) { cx += q[0] / r.length; cz += q[1] / r.length; }); R.temple.mid = [cx, cz]; for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(x - cx, z - cz); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 4 && Math.hypot(x - d.x, z - d.z) > 3) R.doors.push({ x: x, z: z, nx: (x - cx) / l, nz: (z - cz) / l, k: 0 }); } }
  // a building as an object you can pick (js/03zc-objects.js); hidden ones are listed too, to bring back
  function objOf(P, B, rec) { var r = B[0][0], x = 0, z = 0, n = r.length / 2, m = 0, i; for (i = 0; i < r.length; i += 2) { x += r[i] / 10 / n; z += r[i + 1] / 10 / n; } for (i = 0; i < r.length; i += 2) m = Math.max(m, Math.hypot(r[i] / 10 - x, r[i + 1] / 10 - z)); var o = { id: LVS.Objects.bid(P.key, B), name: B[3] || B[10] || (B[1] > 1 ? B[1] + "-storey house" : "House"), cat: "building", x: x + P.ox, z: z + P.oz, x0: x + P.ox, z0: z + P.oz, y: landY(P, x, z), r: m * 0.8, h: B[1] * FH, how: "place", floors: B[6] && B[2] === 0 }; if (rec) { var c = [0, 0]; rec.rings[0].forEach(function (q) { c[0] += q[0] / rec.rings[0].length; c[1] += q[1] / rec.rings[0].length; }); o.x = c[0]; o.z = c[1]; o.ring = rec.rings[0]; o.h = rec.top - rec.base; } return o; }
  // the way to Mecca from here (the great circle), as a direction on the ground
  function qibla(c) { var r = Math.PI / 180, a = c[0] * r, b = 21.4225 * r, d = (39.8262 - c[1]) * r, t = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)); return [Math.sin(t), -Math.cos(t)]; }
  function record(P, B, rings, base, fh, top, shop) {
    var w = function (r) { return r.map(function (v) { return [v.x + P.ox, v.y + P.oz]; }); }, c = function (v) { return v / 100; }, d = B[5], a = c(d[2]), rec = { rings: rings.map(w), base: base, fl: B[2] === 2 ? 0 : B[1], fh: fh, top: top, kind: B[2], name: B[3] || "", shop: shop, parts: [], leafs: [], doors: [{ x: c(d[0]) + P.ox, z: c(d[1]) + P.oz, nx: Math.cos(a), nz: Math.sin(a), k: 0 }] }, s = B[6], l = B[7], i;
    if (s) rec.shaft = { x: c(s[0]) + P.ox, z: c(s[1]) + P.oz, a: c(s[2]), w: c(s[3]), l: c(s[4]) }; if (l) rec.lift = { x: c(l[0]) + P.ox, z: c(l[1]) + P.oz, a: c(l[2]) };
    for (i = 0; i < B[8].length; i += 4) rec.parts.push([c(B[8][i]) + P.ox, c(B[8][i + 1]) + P.oz, c(B[8][i + 2]) + P.ox, c(B[8][i + 3]) + P.oz]);
    rec.leaf = function (on) { rec.leafs.forEach(function (f) { f(on); }); };
    rec.extra = function (W) { if (rec.tank) W(rec.tank[0] - 0.01, rec.tank[1], rec.tank[0] + 0.01, rec.tank[1], top, top + 1.6, 0.65); };
    return rec;
  }
  function at0(P, x, z) { x -= P.ox; z -= P.oz; return landY(P, x, z) + (kindAt(P, x, z) === 2 ? 0.12 : 0); }
  function register(P, rec, h, SB) {
    if (rec.fl) rec.doors.forEach(function (d) { if (d.k) return;      // the street falls away: steps up to the door
      var g = at0(P, d.x + d.nx * 1.1, d.z + d.nz * 1.1), n = Math.ceil((rec.base - g) / 0.2), F = LVS.Interiors.frame(d.x, d.z, Math.atan2(d.nz, d.nx)); if (n < 2) return;
      var t = Math.min(0.28, 1.8 / (n - 1)), rise = (rec.base - g) / n; rec.steps = { F: F, n: n, t: t, rise: rise };
      if (!SB) return; for (var i = 1; i < n; i++) { var top = rec.base - i * rise, b = g - 0.6, c = [F(-0.8, (i - 1) * t), F(0.8, (i - 1) * t), F(0.8, i * t), F(-0.8, i * t)].map(function (q) { return [q[0] - P.ox, q[1] - P.oz]; }), V = function (j, y, u, v) { return SB.v(c[j][0], y, c[j][1], u, v); };
        SB.quad(V(3, top, 0, 0), V(0, top, 0, t), V(1, top, 1.6, t), V(2, top, 1.6, 0)); [[2, 3], [1, 2], [3, 0]].forEach(function (e) { SB.quad(V(e[0], b, 0, 0), V(e[0], top, 0, top - b), V(e[1], top, 1, top - b), V(e[1], b, 1, 0)); }); }
    });
    var b = [1e9, -1e9, 1e9, -1e9]; rec.rings[0].forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); }); rec.box = b;
    var c = LVS.Physics.addPoly(rec.rings, "building", h); c.rec = rec; c.yTop = rec.top; P.cols.push(c); P.recs.push(rec); return rec;
  }
  function holeOf(rec, P) { var s = rec.shaft, F = LVS.Interiors.frame(s.x - P.ox, s.z - P.oz, s.a); return [].concat(F(-s.w / 2, 0), F(s.w / 2, 0), F(s.w / 2, s.l), F(-s.w / 2, s.l)).map(function (v) { return v * 10; }); }
  // the little room on the roof the stairs come up into
  function headhouse(B, rec, P, c, rc) {
    var s = rec.shaft, F = LVS.Interiors.frame(s.x - P.ox, s.z - P.oz, s.a), h = s.w / 2, y0 = rec.top - 0.2, y1 = rec.top + 2.35;
    function q(u0, v0, u1, v1, a, b) { var p = F(u0, v0), r = F(u1, v1), l = Math.hypot(u1 - u0, v1 - v0); B.quad(B.v(p[0], a, p[1], 0, a, c), B.v(p[0], b, p[1], 0, b, c), B.v(r[0], b, r[1], l, b, c), B.v(r[0], a, r[1], l, a, c)); }
    q(-h, 0, -h, s.l, y0, y1); q(h, s.l, h, 0, y0, y1); q(-h, s.l, h, s.l, y0, y1); q(0, 0, -h, 0, y0, y1); q(h, 0, 0, 0, rec.top + 2.1, y1); flat(B, [[].concat(F(-h - 0.1, -0.15), F(h + 0.1, -0.15), F(h + 0.1, s.l + 0.1), F(-h - 0.1, s.l + 0.1)).map(function (v) { return v * 10; })], function () { return y1; }, rc);
  }
  function inside(o, x, z) { var r = false; for (var i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i].y > z) !== (o[j].y > z) && x < (o[j].x - o[i].x) * (z - o[i].y) / (o[j].y - o[i].y) + o[i].x) r = !r; return r; }
  function std(P, c, r, dbl, of) { var m = new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.8 : r, side: dbl ? THREE.DoubleSide : THREE.FrontSide }); m.color.multiplyScalar(0.55);          // (the daylight here is strong: full-strength paint washes out)
    P.own.push(m); return LVS.Surface.dress(m, of || (r < 0.5 ? "metal" : r === undefined || r > 0.85 ? "wood" : r === 0.85 ? "cloth" : "paint")); }
  // weathered stone for the monuments, laid in metres whatever the shape
  function rock(c, m) { return scan("plaster", m || 3, new THREE.Color(c).multiplyScalar(0.6).getHex(), "assets/city/", 1); }
  function metres(g) { var p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); if (!n) return; for (var i = 0; i < p.count; i++) { var a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), top = b > a && b > c; u[i * 2] = top || c >= a ? p.getX(i) : p.getZ(i); u[i * 2 + 1] = top ? p.getZ(i) : p.getY(i); } g.setAttribute("uv", new THREE.BufferAttribute(u, 2)); }
  var DUM = null;
  function inst(P, geo, mat, list, cast) {        // list: [x, y, z, scale, yaw]
    if (!list.length) { geo.dispose(); return null; }
    DUM = DUM || new THREE.Object3D(); var m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(function (l, i) { DUM.position.set(l[0], l[1], l[2]); DUM.scale.setScalar(l[3] || 1); DUM.rotation.set(0, l[4] || 0, 0); DUM.updateMatrix(); m.setMatrixAt(i, DUM.matrix); });
    m.castShadow = !!cast; m.receiveShadow = true; m.userData.noEdit = true; m.computeBoundingSphere(); P.group.add(m); return m;
  }

  /* ---------------- landmarks (modelled by hand, simplified) ---------------- */
  function lathe(p, n) { return new THREE.LatheGeometry(p.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), n || 20); }
  var DOME = [[1, 0], [1.06, 0.18], [1.02, 0.5], [0.82, 0.85], [0.5, 1.1], [0.2, 1.24], [0.06, 1.34], [0.05, 1.7], [0, 1.75]];
  function put(P, geo, mat, x, y, z, ry, s) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry || 0; if (s) m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; P.group.add(m); return m; }
  function block(P, x, z, w, d, ry, top) { var c = Math.cos(ry), s = Math.sin(ry); P.cols.push(LVS.Physics.addPoly([[[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(function (q) { return [P.ox + x + q[0] * c + q[1] * s, P.oz + z - q[0] * s + q[1] * c]; })], "building", 20)); if (top !== undefined) P.cols[P.cols.length - 1].yTop = top; }
  function landmarks(P, y) {
    var key = P.key, LM = P.landmarks, white = std(P, 0xe9e2d2, 0.7, false, "plaster"), gold = std(P, 0xd9a429, 0.3), sand = std(P, 0xcfa46c, 0.85, false, "stone"), red = std(P, 0xa9442e, 0.8, false, "plaster"); gold.metalness = 0.75;
    LVS.Temples.build(P, { inst: inst, std: std, rock: rock, metres: metres });
    LVS.Daily.build(P, { inst: inst, y: function (x, z) { return at0(P, x + P.ox, z + P.oz); } });
    if (key === "mumbai") {
      // the Gateway: a basalt arch with four turrets, facing the harbour; placed, sized and turned as surveyed; a stair in one pier leads to the terrace
      var ba = P.fronts ? LVS.Monuments.honey(P) : rock(0xc9a873, 3), gx = 217.5, gz = 59.3, gy = Math.max(y(217.5, 59.3), y(219, 49), y(214, 56), y(226, 62)) + 0.06, ry = 0.661, D = 6.9, sh = new THREE.Shape(), TH = 21.49, c = Math.cos(ry), s = Math.sin(ry); sh.moveTo(-21.8, -2); sh.lineTo(-21.8, TH - 0.02); sh.lineTo(21.8, TH - 0.02); sh.lineTo(21.8, -2);
      function hole(cx, w, h) { sh.lineTo(cx + w, -2); sh.lineTo(cx + w, h); sh.quadraticCurveTo(cx + w * 0.9, h + w * 0.8, cx, h + w * 1.15); sh.quadraticCurveTo(cx - w * 0.9, h + w * 0.8, cx - w, h); sh.lineTo(cx - w, -2); }
      hole(14.7, 2.4, 8); sh.lineTo(9.4, -2); sh.lineTo(9.4, TH - 0.02); sh.lineTo(5.8, TH - 0.02); sh.lineTo(5.8, -2); hole(0, 4.6, 10); hole(-14.7, 2.4, 8); sh.closePath();
      var gw = new THREE.Group(), GF = function (u, v) { return [gx + u * c + v * s, gz - u * s + v * c]; }, GW = function (u, v) { var q = GF(u, v); return [q[0] + P.ox, q[1] + P.oz]; }; gw.position.set(gx, gy, gz); gw.rotation.y = ry; P.group.add(gw);
      function add(geo, m, x, yy, z, k) { var q = new THREE.Mesh(geo, m); q.position.set(x, yy, z); if (k) q.scale.setScalar(k); q.castShadow = q.receiveShadow = true; gw.add(q); return q; }
      add(new THREE.ExtrudeGeometry(sh, { depth: 2 * D, bevelEnabled: false }).translate(0, 0, -D), ba, 0, 0, 0);
      [[0, 16.4, 44, 0.6, 0.24], [0, 20.9, 44.2, 0.6, 0.4]].forEach(function (q) { [-1, 1].forEach(function (d) { add(new THREE.BoxGeometry(q[2], q[3], q[4]), ba, 0, q[1], d * (D + q[4] / 2)); }); });
      // the pier's two faces, with the doorway on the city side; the terrace with the stair's opening; its parapet
      add(new THREE.PlaneGeometry(3.6, TH), ba, 7.6, TH / 2, D - 0.01); [[-1.2, 1.2], [1.2, 1.2]].forEach(function (q) { add(new THREE.PlaneGeometry(q[1], TH), ba, 7.6 + q[0], TH / 2, 0.01 - D); }); add(new THREE.PlaneGeometry(1.2, TH - 2.25), ba, 7.6, 2.25 + (TH - 2.25) / 2, 0.01 - D);
      var ps = new THREE.Shape([[5.8, -D], [9.4, -D], [9.4, D], [5.8, D]].map(function (q) { return new THREE.Vector2(q[0], -q[1]); })); ps.holes.push(new THREE.Path([[6.5, 0], [8.7, 0], [8.7, 3.6], [6.5, 3.6]].map(function (q) { return new THREE.Vector2(q[0], -q[1]); }))); add(new THREE.ShapeGeometry(ps).rotateX(-Math.PI / 2), ba, 0, TH, 0);
      [[0, D - 0.1, 43.6, 0.2], [0, 0.1 - D, 43.6, 0.2], [21.7, 0, 0.2, 2 * D], [-21.7, 0, 0.2, 2 * D]].forEach(function (q) { add(new THREE.BoxGeometry(q[2], 0.9, q[3]), ba, q[0], TH + 0.45, q[1]); });
      [[6.5, 1.8, 0.1, 3.6], [8.7, 1.8, 0.1, 3.6], [7.6, 3.6, 2.3, 0.1], [8.15, 0, 1.1, 0.1]].forEach(function (q) { add(new THREE.BoxGeometry(q[2], 2.35, q[3]), ba, q[0], TH + 1.17, q[1]); }); add(new THREE.BoxGeometry(2.5, 0.1, 3.9), ba, 7.6, TH + 2.4, 1.8);
      var TUR = [[-7.6, 7.6], [7.6, 7.6], [-7.6, -7.6], [7.6, -7.6]]; TUR.forEach(function (t, i) { var up_ = i === 3 ? 3 : 0; add(new THREE.CylinderGeometry(0.75, 0.85, 25 - up_, 8).translate(0, up_ + (25 - up_) / 2, 0), ba, t[0], 0, t[1]); add(lathe(DOME, 10), ba, t[0], 25, t[1], 1.1); });
      add(lathe(DOME, 24), ba, 0, TH, 0, 3);
      var pier = [[5.8, -D], [9.4, -D], [9.4, D], [5.8, D]].map(function (q) { return GW(q[0], q[1]); }), dd0 = GW(7.6, -D), dn = [GF(0, -1)[0] - gx, GF(0, -1)[1] - gz], sp0 = GW(7.6, 0), roofR = [[-21.7, -D], [21.7, -D], [21.7, D], [-21.7, D]].map(function (q) { return GW(q[0], q[1]); });
      var grec = { rings: [pier], base: gy, fl: 7, fh: TH / 7, top: gy + TH, par: -0.05, kind: 0, bare: true, name: "Gateway of India", parts: [], doors: [{ x: dd0[0], z: dd0[1], nx: dn[0], nz: dn[1], k: 0 }], shaft: { x: sp0[0], z: sp0[1], a: Math.atan2(-dn[1], -dn[0]), w: 2.2, l: 3.6 }, roof: roofR };
      grec.extra = function (W) { var t = gy + TH; roofR.forEach(function (q, i) { var e = roofR[(i + 1) % 4]; W(q[0], q[1], e[0], e[1], t, t + 0.9, 0.15); }); for (var i = 0; i < 12; i++) { var a = GW(Math.cos(i / 6 * Math.PI) * 3, Math.sin(i / 6 * Math.PI) * 3), e = GW(Math.cos((i + 1) / 6 * Math.PI) * 3, Math.sin((i + 1) / 6 * Math.PI) * 3); W(a[0], a[1], e[0], e[1], t, t + 4, 0.1); } };
      var GS = new Buf(); register(P, grec, TH, GS); var gsm = GS.mesh(ba, {}); if (gsm) P.group.add(gsm); P.gate = grec;
      [[-12.3, -4.6], [4.6, 5.75], [9.45, 12.3], [17.1, 21.8], [-21.8, -17.1]].forEach(function (q) { var m = GF((q[0] + q[1]) / 2, 0); block(P, m[0], m[1], q[1] - q[0], 2 * D, ry, gy + TH); }); TUR.forEach(function (t, i) { if (i === 3) return; var q = GW(t[0], t[1]); P.cols.push(LVS.Physics.addCircle(q[0], q[1], 0.85, "prop", 20)); });
      if (P.fronts) LVS.Monuments.gate(P, gw, D, TH);
      if (LM.taj && P.fronts) LVS.Monuments.taj(P, LM.taj, LM.taj.base, y);
      else if (LM.taj) {                                // the grand hotel's red domes
        var o = LM.taj.o, cx = 0, cz = 0; o.forEach(function (v) { cx += v.x / o.length; cz += v.y / o.length; });
        put(P, lathe(DOME, 24), red, cx, LM.taj.top + 3, cz, 0, 6.5); put(P, new THREE.CylinderGeometry(6.6, 6.6, 3, 16).translate(0, 1.5, 0), white, cx, LM.taj.top, cz);
        var far = o.slice().sort(function (a, b) { return Math.hypot(b.x - cx, b.y - cz) - Math.hypot(a.x - cx, a.y - cz); }), used = []; far.forEach(function (v) { if (used.length < 4 && used.every(function (u) { return u.distanceTo(v) > 18; })) used.push(v); });
        used.forEach(function (v) { var x = v.x + (cx - v.x) * 0.06, z = v.y + (cz - v.y) * 0.06; put(P, new THREE.CylinderGeometry(2.4, 2.4, 4, 12).translate(0, 2, 0), white, x, LM.taj.top, z); put(P, lathe(DOME, 14), red, x, LM.taj.top + 4, z, 0, 2.5); });
      }
      boats(P, [[262, 88], [286, 60], [300, 120], [250, 150], [340, 90], [322, 180], [210, 190], [360, 30]], 1.5);
    } else if (key === "jaipur") {
      var hr = LM.hawaRec;
      if (hr) {                                    // Hawa Mahal: five storeys of little bays, narrowing as they rise; you can go up inside, and out onto its terraces
        var r0 = hr.rings[0], dr = hr.doors[0], ha = Math.atan2(-dr.nz, -dr.nx), HF = LVS.Interiors.frame(dr.x - P.ox, dr.z - P.oz, ha), rows = [13, 13, 9, 5, 3], W0 = 3.17, hw = rows.map(function (n) { return n * W0 / 2 + 0.05; });
        var pk = rock(0xd4775a, 2.5), dk = std(P, 0x3b1d18, 0.9), cr = std(P, 0xfbe9d6, 0.8, false, "plaster"), bay = [], dark = [], cap = [], fin = [], base = hr.base, face_ = Math.atan2(dr.nx, dr.nz), hb = new Buf();
        hr.ringAt = function (k) { var h = hw[Math.min(k, 4)]; return [[-h, 0], [h, 0], [h, 8], [-h, 8]].map(function (q) { var e = HF(q[0], q[1]); return [e[0] + P.ox, e[1] + P.oz]; }); };
        [2, 3, 4].forEach(function (k) { [-1, 1].forEach(function (sd) { var e = HF(sd * hw[k], 2), n = HF(sd * hw[k] + sd, 2); hr.doors.push({ x: e[0] + P.ox, z: e[1] + P.oz, nx: n[0] - e[0], nz: n[1] - e[1], k: k }); }); });
        // the walls of each storey, with their doorways, and the terraces
        rows.forEach(function (n, k) { var ring = hr.ringAt(k), ya = base + k * FH; for (var i = 0; i < 4; i++) LVS.Interiors.cut(hr, ring[i], ring[(i + 1) % 4], k).forEach(function (q) { var y0 = q[4] === null ? ya - (k ? 0 : 1) : ya + LVS.Interiors.DH, y1 = ya + FH + 0.8, l = q[7] - q[6]; hb.quad(hb.v(q[0] - P.ox, y0, q[1] - P.oz, 0, 0), hb.v(q[0] - P.ox, y1, q[1] - P.oz, 0, 1), hb.v(q[2] - P.ox, y1, q[3] - P.oz, l, 1), hb.v(q[2] - P.ox, y0, q[3] - P.oz, l, 0)); });
          flat(hb, [[].concat.apply([], ring.map(function (q) { return [(q[0] - P.ox) * 10, (q[1] - P.oz) * 10]; })), holeOf(hr, P)], function () { return ya + FH - (k < 4 ? 0.03 : 0); });        // (a hair under the floor laid inside)
          for (i = 0; i < n; i++) { var lx = (i - (n - 1) / 2) * W0, c0 = HF(lx, -0.62); if (k === 0 && Math.abs(lx) < 1) continue; bay.push([c0[0], ya + 0.6, c0[1], 1, face_]); for (var j = -1; j <= 1; j++) { var e = HF(lx + j * 0.62, -1.14 + Math.abs(j) * 0.08); dark.push([e[0], ya + 1.1, e[1], 1, face_ - j * 0.46]); } cap.push([c0[0], ya + 2.4, c0[1], 0.85, face_]); fin.push([c0[0], ya + 0.55, c0[1], 1, face_], [c0[0], ya + 2.36, c0[1], 1, face_]); } });
        var hm = hb.mesh(pk, { cast: true }); if (hm) P.group.add(hm); var hh = new Buf(); headhouse(hh, hr, P); hm = hh.mesh(pk, { cast: true }); if (hm) P.group.add(hm);
        inst(P, new THREE.CylinderGeometry(1.15, 1.15, 1.8, 8, 1).rotateY(Math.PI / 8).scale(1, 1, 0.5).translate(0, 0.9, 0), pk, bay, true); inst(P, new THREE.PlaneGeometry(0.42, 1).translate(0, 0.4, 0.04), dk, dark); inst(P, lathe(DOME, 10).scale(1.2, 0.7, 0.6), pk, cap, true); inst(P, new THREE.CylinderGeometry(1.24, 1.24, 0.12, 8).rotateY(Math.PI / 8).scale(1, 1, 0.52), cr, fin);
      }
      // the great sundial of the observatory: a gnomon rising to the north at the city's latitude, with its stair to the top
      var ya = rock(0xe0b277, 3), sx = -92, sz = -118, sy = y(sx, sz), SL = 0.508, NS = 88, prof = [new THREE.Vector2(0, 0)], rail = [new THREE.Vector2(0, 0), new THREE.Vector2(0, 0.5)]; 
      for (var si = 0; si < NS; si++) { prof.push(new THREE.Vector2(si * 0.5, (si + 1) * 0.5 * SL), new THREE.Vector2((si + 1) * 0.5, (si + 1) * 0.5 * SL)); } prof.push(new THREE.Vector2(44, 0)); rail.push(new THREE.Vector2(44, 44 * SL + 0.75), new THREE.Vector2(44, 0));
      put(P, new THREE.ExtrudeGeometry(new THREE.Shape(prof), { depth: 2.7, bevelEnabled: false }).translate(-22, 0, -1.35), ya, sx, sy, sz, Math.PI / 2); [-1.6, 1.35].forEach(function (o) { put(P, new THREE.ExtrudeGeometry(new THREE.Shape(rail), { depth: 0.25, bevelEnabled: false }).translate(-22, 0, o), ya, sx, sy, sz, Math.PI / 2); });
      var SX = sx + P.ox, SZ = sz + P.oz, yr = { rings: [[[SX - 1.6, SZ - 22], [SX + 1.6, SZ - 22], [SX + 1.6, SZ + 22], [SX - 1.6, SZ + 22]]], fl: 0, base: sy, top: sy + 23, name: "Samrat Yantra", doors: [], parts: [], walls: [] };
      function stairY(z) { return sy + Math.min(NS, Math.max(0, Math.floor((SZ + 22 - z) / 0.5) + 1)) * 0.5 * SL; }
      yr.ground = function (x, z, yh) { return Math.abs(x - SX) <= 1.6 && Math.abs(z - SZ) <= 22 && yh > stairY(z) - 1 ? stairY(z) : null; };
      yr.solve = function (x, z, r, yy) { var dx = x - SX, dz = z - SZ; if (Math.abs(dx) >= 1.6 + r || dz >= 22 || dz <= -22 - r) return null; if (yy > stairY(z) - 1 && Math.abs(dx) < 1.6) { var nx = Math.max(-0.98, Math.min(0.98, dx)), nz = Math.max(-21.6, dz); return nx === dx && nz === dz ? null : { x: SX + nx, z: SZ + nz }; } if (22 - dz < 1 && Math.abs(dx) < 1.3) return null; return dz < -22 ? { x: x, z: SZ - 22 - r } : { x: SX + (dx < 0 ? -1 : 1) * (1.6 + r), z: z }; };
      register(P, yr, 22); P.cols[P.cols.length - 1].yTop = undefined; P.yantra = yr;
      [-1, 1].forEach(function (q) { var a = new THREE.TorusGeometry(12, 1.3, 6, 18, Math.PI / 2); a.rotateZ(q > 0 ? -Math.PI / 2 : Math.PI); put(P, a, ya, sx + q * 2, sy + 12.6, sz); });
    } else if (P.key === "varanasi") {
      // the riverside: palm-leaf parasols, aarti platforms with their lamps, wooden boats
      var par = [], pole = [], plat = [], R = rng(17), n = 0;
      while (par.length < 70 && n++ < 9000) { var x = R() * 760 - 380, z = R() * 760 - 380, d = shoreD(P, x, z); if (d < 5 || d > 27 || Math.hypot(x - 65, z - 231) > 260) continue; if (par.some(function (p) { return Math.hypot(p[0] - x, p[2] - z) < 4.5; })) continue; par.push([x, y(x, z) + 2, z, 0.9 + R() * 0.3, R() * 6]); pole.push([x, y(x, z), z]); P.cols.push(LVS.Physics.addCircle(x + P.ox, z + P.oz, 0.1, "prop")); }
      inst(P, new THREE.ConeGeometry(1.7, 0.6, 14, 1, true), std(P, 0xc2a066, 0.95, true), par, true); inst(P, new THREE.CylinderGeometry(0.04, 0.04, 2.3, 5).translate(0, 1.1, 0), std(P, 0x6d5232, 0.9), pole);
      for (n = 0; n < 7; n++) { for (var t = 0; t < 400; t++) { var px = 10 + R() * 120, pz = R() * 190 + 146, pd = shoreD(P, px, pz); if (pd > 3 && pd < 6 && plat.every(function (q) { return Math.hypot(q[0] - px, q[2] - pz) > 9; })) { plat.push([px, y(px, pz), pz, 1, 0]); break; } } }
      inst(P, new THREE.BoxGeometry(2, 0.6, 2).translate(0, 0.3, 0), std(P, 0xb5442c, 0.85, false, "plaster"), plat, true); inst(P, new THREE.CylinderGeometry(0.25, 0.5, 0.9, 10).translate(0, 1.05, 0), gold, plat, true);
      P.flame = std(P, 0xff9a2e, 1); P.flame.emissive.setHex(0xff7a14); P.flame.emissiveIntensity = 2.4; P.flames = inst(P, new THREE.ConeGeometry(0.2, 0.7, 7).translate(0, 1.85, 0), P.flame, plat); plat.forEach(function (q) { P.cols.push(LVS.Physics.addCircle(q[0] + P.ox, q[2] + P.oz, 1.1, "prop", 0.6)); });
      var bs = []; for (n = 0; n < 5000 && bs.length < 26; n++) { x = R() * 700 - 330; z = R() * 760 - 380; d = shoreD(P, x, z); if (d < -4 && d > (bs.length < 18 ? -9 : -60) && bs.every(function (q) { return Math.hypot(q[0] - x, q[1] - z) > 9; })) bs.push([x, z]); } boats(P, bs, 1);
    }
  }
  function boats(P, list, s) {
    var sh = new THREE.Shape(); sh.moveTo(-4, 0); sh.quadraticCurveTo(0, 1.9, 4, 0); sh.quadraticCurveTo(0, -1.9, -4, 0);
    var hull = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.35, 0), p = hull.attributes.position; for (var i = 0; i < p.count; i++) { var k = Math.abs(p.getX(i)) / 4; if (p.getY(i) > 0) p.setY(i, p.getY(i) + k * k * 0.6); else { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.6); } } hull.computeVertexNormals();
    var cs = [0x2d6aa3, 0xc9822a, 0x3f7f56, 0xa8402f]; P.boats = []; cs.forEach(function (c, i) { var L = list.filter(function (_, k) { return k % 4 === i; }).map(function (b, k) { return [b[0], 0, b[1], s, k * 1.9 + i]; }), m = inst(P, hull.clone(), std(P, c, 0.7, false, "wood"), L, true); if (m) P.boats.push({ m: m, L: L }); }); hull.dispose();
  }
  function trees(P, y) {
    if (!LVS.IslandLife || !LVS.IslandLife.onPlants) return;
    LVS.IslandLife.onPlants(function () {
      var pr = LVS.IslandLife.street();
      if (cur !== P && !busy) return; if (P.dead) return;
      var T = {}, coast = P.key === "mumbai";
      P.data.trees.forEach(function (t, i) { var x = t[0] / 10, z = t[1] / 10, tid = P.key + ":g" + t[0] + "_" + t[1], tw = LVS.Objects.tweak(tid, x, z, 0); P.objs.push({ id: tid, name: coast && i % 5 === 0 ? "Palm" : "Tree", cat: "tree", x: (tw ? tw.x : x) + P.ox, z: (tw ? tw.z : z) + P.oz, x0: x + P.ox, z0: z + P.oz, y: y(x, z), r: 0.8, h: 5, how: "place" }); if (!tw) return; x = tw.x; z = tw.z; var kind = coast && (i % 5 === 0 || shoreD(P, x, z) < 30) && pr.palm ? "palm" : "tree", k = Math.floor(x / 100) + "," + Math.floor(z / 100); (T[k] || (T[k] = { x: 0, z: 0, n: 0, l: { tree: [], palm: [] } })); T[k].x += x; T[k].z += z; T[k].n++; T[k].l[kind].push([x, y(x, z) - 0.05, z, (0.72 + (i * 37 % 40) / 100) * tw.s, i * 2.4 + tw.yaw]); P.cols.push(LVS.Physics.addCircle(x + P.ox, z + P.oz, 0.32, "tree")); });
      P.treeTiles = Object.keys(T).map(function (k) {
        var q = T[k], lod = [[], []];
        ["tree", "palm"].forEach(function (kd) { [pr[kd], pr[kd + "Far"] || pr[kd]].forEach(function (list, f) { list.forEach(function (one, vi) { var L = q.l[kd].filter(function (_, i) { return i % list.length === vi; }); if (!L.length) return; var m = inst(P, one.geo, one.mats, L, !f); m.userData.sharedGeo = true; m.visible = !!f; lod[f].push(m); m.updateMatrixWorld(true); }); }); });
        return { x: q.x / q.n + P.ox, z: q.z / q.n + P.oz, lod: lod, near: false };
      });
    });
  }
  function parkedAutos(P) {
    LVS.ensureGLTFLoader().then(function () {
      new THREE.GLTFLoader().load("assets/world/auto.glb", function (gl) {
        if (P.dead) return;
        var bx = new THREE.Box3().setFromObject(gl.scene), sz = bx.getSize(new THREE.Vector3()), k = 2.75 / Math.max(sz.x, sz.z), R = rng(55), spots = [];
        P.data.roads.forEach(function (r) { if (r[1] < 55 || spots.length > 15 || R() < 0.55) return; var L = r[0], i = 2 * (R() * (L.length / 2 - 1) | 0), ax = L[i] / 10, az = L[i + 1] / 10, bx2 = L[i + 2] / 10, bz2 = L[i + 3] / 10, l = Math.hypot(bx2 - ax, bz2 - az); if (l < 5) return; var nx = -(bz2 - az) / l, nz = (bx2 - ax) / l, o = r[1] / 20 - 0.9, x = (ax + bx2) / 2 + nx * o, z = (az + bz2) / 2 + nz * o; if (Math.abs(x) > 380 || Math.abs(z) > 380 || shoreD(P, x, z) < 40 && P.data.ghat || LVS.Physics.resolveCircle(x + P.ox, z + P.oz, 1).hit || Math.hypot(x - P.def.spawn[0], z - P.def.spawn[1]) < 8) return; spots.push([x, landY(P, x, z), z, Math.atan2(bx2 - ax, bz2 - az)]); });
        gl.scene.updateMatrixWorld(true);
        var base = new THREE.Matrix4().makeRotationY(sz.x > sz.z ? Math.PI / 2 : 0).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-(bx.min.x + bx.max.x) / 2, -bx.min.y, -(bx.min.z + bx.max.z) / 2)), M = new THREE.Matrix4();
        gl.scene.traverse(function (o) { if (!o.isMesh) return; var m = new THREE.InstancedMesh(o.geometry, o.material, spots.length); spots.forEach(function (s, i) { M.makeRotationY(s[3]).setPosition(s[0], s[1], s[2]).multiply(base).multiply(o.matrixWorld); m.setMatrixAt(i, M); }); m.castShadow = true; m.computeBoundingSphere(); P.group.add(m); m.updateMatrixWorld(true); (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (q) { P.own.push(q); ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"].forEach(function (n) { if (q[n]) P.own.push(q[n]); }); }); });
        spots.forEach(function (s) { P.cols.push(LVS.Physics.addCircle(s[0] + P.ox, s[2] + P.oz, 1, "prop", 1.6)); });
      }, null, function () {});
    });
  }

  /* ---------------- going there and back ---------------- */
  var cover = null;
  function curtain(txt) {
    if (!cover) { cover = document.createElement("div"); cover.id = "bharat-travel"; cover.style.cssText = "position:fixed;inset:0;z-index:5000;background:#14121c;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font:600 20px system-ui;text-align:center;transition:opacity .35s;opacity:0;pointer-events:none;"; document.body.appendChild(cover); }
    if (txt) { cover.innerHTML = "<div style='font-size:44px'>🚆</div><div>" + txt[0] + "</div><div style='font:400 14px system-ui;opacity:.75'>" + txt[1] + "</div>"; cover.style.opacity = 1; cover.style.pointerEvents = "auto"; } else { cover.style.opacity = 0; cover.style.pointerEvents = "none"; }
    return new Promise(function (r) { setTimeout(r, 380); });
  }
  function unload(P) {
    if (!P) return; P.dead = true; LVS.Interiors.reset(); LVS.Daily.leave(); LVS.Objects.left(); if (LVS.CityLife && P === cur) LVS.CityLife.leave(); if (P.fronts) LVS.Fronts.unload(P); P.cols.forEach(function (c) { LVS.Physics.remove(c); }); P.cols.length = 0; scene.remove(P.group);
    P.group.traverse(function (o) { if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); P.own.forEach(function (m) { if (m && m.dispose) m.dispose(); });
    if (P.waterMat) P.waterMat.visible = false; P.map = P.kind = null;
  }
  function move(x, z, yaw) {
    var p = st.player, v = p.inVehicle, gy; p.swim = null; p.ferry = null; p.climbing = false; p.lv = 0; p.vy = 0; p.onGround = true; st.autoWalk = null;
    p.x = x; p.z = z; gy = LVS.Physics.groundY(x, z); p.y = gy; p.yaw = yaw; st.camYaw = yaw;
    if (p.root) p.root.position.set(x, gy, z);
    if (v) { v.mesh.position.set(x, gy, z); v.yaw = yaw; v.mesh.rotation.y = yaw; v.speed = 0; }
  }
  function reload() { return cur ? go(cur.key, { x: st.player.x, z: st.player.z, yaw: st.player.yaw }) : Promise.resolve(false); }      // the same place, laid out afresh; you stay where you are
  async function go(key, again) {
    if (busy || !st) return false; var def = PLACES[key], p = st.player;
    if (key !== "home" && !def) return false; if (!again && (cur ? cur.key === key : key === "home")) return true;
    if (p.riding || p.ferry || p.swim || (p.inVehicle && !p.inVehicle.isPlayer)) { say("Get off or out of the water first, then take the train"); return false; }
    busy = true; if (!cur) home = { x: p.x, z: p.z, yaw: p.yaw };
    try {
      await curtain(def ? [def.train + " · " + def.city, "Laying out " + def.name + "…"] : ["मुंबई · Mumbai Bayfront", "Heading home…"]);
      var data = null, plaster = null; if (def && LVS.CityLife) LVS.CityLife.warm().catch(function () {});
      if (def) { if (!cache[key]) { var r = await fetch("assets/bharat/" + key + ".json"); if (!r.ok) throw new Error("map file " + r.status); cache[key] = await r.json(); } data = cache[key]; plaster = await img("assets/world/plaster_diff.jpg"); }
      var old = cur, P = null;
      if (def) {
        P = { key: key, def: def, ox: def.ox, oz: def.oz, data: data, h: i16(data.h), d: i16(data.d), group: new THREE.Group(), cols: [], own: [], recs: [], objs: [], qibla: qibla(data.center) }; P.group.name = "bharat-" + key;
        try { await LVS.Daily.load(); await build(P, plaster); } catch (e) { scene.add(P.group); unload(P); throw e; }
        scene.add(P.group);
      }
      unload(old); cur = P;
      var far = scene.getObjectByName("far-sea"); if (far) far.visible = !P;
      if (P) { var s = again ? [again.x - P.ox, again.z - P.oz, again.yaw] : P.def.spawn, sp = LVS.Physics.resolveCircle(P.ox + s[0], P.oz + s[1], st.player.inVehicle ? 1.6 : 0.5); move(sp.x, sp.z, s[2]); } else move(home.x, home.z, home.yaw);
      if (LVS.Climate) LVS.Climate.arrive(P ? key : "mumbai");
      if (LVS.CityLife && P) await LVS.CityLife.arrive(P);      // traffic and people (js/03zd-citylife.js)
      if (LVS.Props) LVS.Props.place(P ? { x: st.player.x, z: st.player.z } : null);
      say(P ? P.def.icon + " " + P.def.name + ", " + P.def.city : "🏠 Back in the city"); return true;
    } catch (e) { if (window.console) console.warn("Bharat:", e.message); say("The line is blocked: couldn't load that place (" + e.message + ")"); return false; }
    finally { busy = false; await curtain(null); render(); }
  }
  function say(t) { if (window.showToast) window.showToast(t, 3200); }

  /* ---------------- each frame ---------------- */
  var lt = 0;
  function update(dt) {
    LVS.Interiors.update(dt, cur ? cur.recs : []); if (LVS.CityLife) LVS.CityLife.update(dt, cur); if (!cur) return; var P = cur, t = st.elapsed, n = LVS.Climate ? LVS.Climate.night() : 0;
    if ((lt -= dt) < 0) {
      lt = 0.3; var cp = st.camera.position, R = 130 * (LVS.Quality ? LVS.Quality.draw() : 1);
      (P.treeTiles || []).forEach(function (q) { var near = Math.hypot(q.x - cp.x, q.z - cp.z) < R; if (near !== q.near) { q.near = near; q.lod[0].forEach(function (m) { m.visible = near; }); q.lod[1].forEach(function (m) { m.visible = !near; }); } });
      P.lit.forEach(function (m) { m.emissiveIntensity = n * 0.9; }); P.lampMat.emissiveIntensity = n * 3;
    }
    if (P.flames) P.flame.emissiveIntensity = 2.2 + Math.sin(t * 17) * 0.4 + Math.sin(t * 29) * 0.3;
    var rough = LVS.Climate ? 0.7 + LVS.Climate.wind().s * 0.14 : 1;
    LVS.Temples.update(P); LVS.Daily.update(P, dt); if (P.fronts) LVS.Fronts.update(P);
    if (P.boats) P.boats.forEach(function (b, k) { b.L.forEach(function (l, i) { DUM.position.set(l[0], Math.sin(t * 1.1 + i * 1.7 + k) * 0.09 * rough, l[2]); DUM.scale.setScalar(l[3]); DUM.rotation.set(Math.sin(t * 0.9 + i) * 0.035 * rough, l[4], Math.sin(t * 0.7 + i * 2) * 0.02 * rough); DUM.updateMatrix(); b.m.setMatrixAt(i, DUM.matrix); }); b.m.instanceMatrix.needsUpdate = true; });
  }
  // the camera stays on this side of the walls in the narrow lanes
  function camera(cam, tx, ty, tz) {
    if (!cur) return; var c = cam.position, dx = c.x - tx, dz = c.z - tz, n = 10, k = 1;
    for (var i = 2; i <= n; i++) { var q = LVS.Physics.inPoly(tx + dx * i / n, tz + dz * i / n, 0.25, ty + (c.y - ty) * i / n - landY(cur, tx - cur.ox, tz - cur.oz)); if (q) { k = (i - 1) / n; break; } }
    var ck = LVS.Interiors.clear(tx, ty, tz, c.x, c.y, c.z); if (ck < 1) k = Math.min(k, Math.max(0.08, ck - 0.06));
    var W = LVS.Interiors.where(); if (W) { var fy = W.base + Math.max(0, Math.floor((ty - 1.45 - W.base + 0.4) / W.fh)) * W.fh; c.y = Math.min(c.y, ty + 1.05, fy + (W.shaft && Math.abs(ty - 1.45 - fy) > 0.25 ? 99 : W.fh - 0.35)); }
    if (k < 1) { c.x = tx + dx * k; c.z = tz + dz * k; if (!W) c.y = Math.max(c.y, ty + 0.5 + (1 - k) * 0.7); }
    var g = W ? null : ground(c.x, c.z, ty); if (g !== null && c.y < g + 0.3) c.y = g + 0.3;
  }
  function drawMap(g, X, Y, K, w, h, big) {
    Object.keys(PLACES).forEach(function (k) {
      var d = PLACES[k], x = X(d.ox - 400), y = Y(d.oz - 400), s = 800 * K; if (x > w || y > h || x + s < 0 || y + s < 0) return;
      if (cur && cur.key === k && cur.map) g.drawImage(cur.map, x, y, s, s); else { g.fillStyle = "#cbbfa8"; g.fillRect(x, y, s, s); }
      if (big) { g.fillStyle = "#1b1030"; g.font = "600 14px system-ui"; g.textAlign = "center"; g.fillText(d.icon + " " + d.city + (cur && cur.key === k ? "" : " (by train: 🇮🇳 India)"), x + s / 2, y - 6); }
    });
  }

  /* ---------------- the panel ---------------- */
  function render() {
    if (!panel || panel.style.display === "none") return;
    var h = "<div style='display:flex;justify-content:space-between;align-items:center;font:700 16px system-ui;margin-bottom:8px'><span>🇮🇳 India</span><button data-x style='background:none;border:0;color:#fff;font-size:18px;cursor:pointer;padding:6px 10px' aria-label='Close'>✕</button></div>";
    h += Object.keys(PLACES).concat("home").map(function (k) { var d = PLACES[k], on = cur ? cur.key === k : k === "home"; return "<button data-go='" + k + "' style='display:block;width:100%;text-align:left;margin:0 0 6px;padding:9px 12px;border-radius:12px;border:1px solid " + (on ? "#ff9d3c" : "rgba(255,255,255,.18)") + ";background:rgba(40,36,58,.9);color:#fff;font:600 14px system-ui;cursor:pointer'>" + (d ? d.icon + " " + d.city + ": " + d.name : "🏠 Mumbai Bayfront (home)") + "<span style='display:block;font:400 12px system-ui;opacity:.75;margin-top:2px'>" + (on ? "you're here" : d ? d.desc : "back where you left") + "</span></button>"; }).join("");
    panel.innerHTML = h + "<div id='climate-box'></div><div style='font:400 11px system-ui;opacity:.6;margin-top:8px'>Maps © OpenStreetMap contributors, Overture Maps, Google Open Buildings, Microsoft. Elevation: Copernicus. Most building heights are estimated.</div>";
    panel.querySelector("[data-x]").onclick = function () { toggle(false); };
    Array.prototype.forEach.call(panel.querySelectorAll("[data-go]"), function (b) { b.onclick = function () { toggle(false); go(b.dataset.go); }; });
    if (LVS.Climate) LVS.Climate.controls(panel.querySelector("#climate-box"));
  }
  function isOpen() { return !!panel && panel.style.display !== "none"; }
  function toggle(on) {
    if (on === undefined) on = !isOpen();
    if (!panel) { panel = document.createElement("div"); panel.id = "bharat-panel"; panel.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2600;width:min(360px,92vw);max-height:86vh;overflow:auto;padding:14px;border-radius:18px;background:rgba(18,16,28,.97);color:#fff;border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 30px rgba(0,0,0,.5);display:none;box-sizing:border-box"; document.body.appendChild(panel); }
    panel.style.display = on ? "block" : "none"; render();
  }
  function init(state) {
    st = state; scene = st.scene; tl = new THREE.TextureLoader(); extendIslands(); LVS.Gloss.init(st); LVS.Interiors.init(st); LVS.Daily.init(st); LVS.Objects.init(st); if (LVS.CityLife) LVS.CityLife.init(st);
    var b = document.createElement("button"); b.id = "btn-bharat"; b.type = "button"; b.textContent = "🇮🇳 India"; b.style.cssText = "background:rgba(27,30,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:18px;padding:7px 14px;font:600 13px system-ui;cursor:pointer;"; b.onclick = function () { toggle(); }; LVS.State.sideButton(b, 1);
  }
  function shore() { return cur ? shoreD(cur, st.player.x - cur.ox, st.player.z - cur.oz) : 1e9; }
  return { reload: reload, shore: shore, waterMat: function () { return cur && cur.waterMat; }, init: init, go: go, update: update, camera: camera, drawMap: drawMap, toggle: toggle, isOpen: isOpen, current: function () { return cur && cur.key; }, busy: function () { return busy; }, ground: ground, wetMaterials: function () { return cur ? cur.wet : []; }, PLACES: PLACES, _cur: function () { return cur; } };
})();
