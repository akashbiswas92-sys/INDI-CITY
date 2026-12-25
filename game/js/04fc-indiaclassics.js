/* =========================================================================
   🚓🚕🚑 The square, upright and old ones of LVS.Fleet: the police jeeps of
   Mumbai, Delhi and Goa, the army's camouflage jeep, the Ambassador with a
   beacon, the Padmini kaali-peeli, and the 108 ambulances. Shapes and
   liveries follow the photos; no maker's badges.
   ========================================================================= */
"use strict";
(function () {
  var C = LVS.FleetCar, K = LVS.Fleet.kit, R = C.rectQ;
  function pair(f) { f(1); f(-1); }
  var BOX = [[0, 0.96], [0.08, 0.985], [0.3, 1], [0.8, 1], [1, 0.985]];
  // a spare wheel on the back door, under a cover
  function spare(B, S, x, y, z, cover) { B.put(K.lathe([[S.R * 0.99, -0.1], [S.R, -0.07], [S.R, 0.07], [S.R * 0.97, 0.1]], K.hd() ? 40 : 16, 50), "tyre", x, y, z, 0, Math.PI / 2, 0); B.put(K.lathe([[S.R * 0.9, 0.1], [S.R * 0.6, 0.11], [0, 0.11]], K.hd() ? 32 : 14, 50), cover || "black", x, y, z, 0, Math.PI / 2, 0); if (!cover) B.put(K.lathe([[S.rim, 0.112], [S.rim * 0.8, 0.09], [S.rim * 0.3, 0.12], [0, 0.125]], 24, 40), "steel", x, y, z, 0, Math.PI / 2, 0); }
  function horn(B, x, y, z, r) { B.put(K.lathe([[0.02, -0.16], [0.03, -0.06], [r * 0.6, 0.0], [r, 0.06], [r * 0.96, 0.06], [r * 0.5, -0.02], [0, -0.05]], 20, 50), "white", x, y, z, 0, -Math.PI / 2, 0); }
  function beacon(B, x, y, z, m) { B.put(K.cyl(0.075, 0.03, 18), "black", x, y + 0.015, z, 0, 0, Math.PI / 2); B.put(K.lathe([[0.066, 0], [0.07, 0.07], [0.055, 0.12], [0.03, 0.14], [0, 0.143]], 20, 60), m, x, y + 0.03, z, 0, 0, Math.PI / 2); if (K.hd()) B.put(K.lathe([[0.07, 0], [0.075, 0.075], [0.058, 0.127], [0.03, 0.148], [0, 0.151]], 20, 60), "clear", x, y + 0.03, z, 0, 0, Math.PI / 2); }

  /* ---------------- the square 7-seater jeep (Mumbai Police's white one) ---------------- */
  function boxjeep(id, name, o, look2) {
    C.car(id, name, {
      L: 3.995, R: 0.365, rim: 0.2, tw: 0.215, axF: 1.29, axR: -1.3, ra: 0.425, prof: BOX, kx: 0.07, kr: 0.01, bulge: 0.004,
      top: [[-1.998, 1.08], [-1.985, 1.62], [-1.95, 1.72], [-1.8, 1.775], [-0.6, 1.8], [0.2, 1.79], [0.36, 1.75], [0.82, 1.18], [0.9, 1.15], [1.6, 1.09], [1.9, 1.05], [1.97, 1.02], [1.998, 0.98]],
      belt: [[-1.998, 1.05], [0.8, 1.05], [1.9, 0.99], [1.998, 0.95]], wid: [[-1.998, 0.85], [-1.9, 0.87], [1.2, 0.87], [1.85, 0.85], [1.97, 0.82], [1.998, 0.8]], bot: [[-1.998, 0.5], [-1.8, 0.4], [1.8, 0.4], [1.998, 0.45]],
      crown: [[-1.99, 0.08], [0.2, 0.1], [0.82, 0.08], [1.99, 0.03]], nose: [[0.4, 0.05], [0.6, 0.05], [0.66, -0.01], [1.0, -0.02]], tail: 0, gA: 0.82, gR: 0.38, rR: -1.955, gC: -1.9966, tum: 0.13, q: 2.2, slope: 1, tint: 0.3, clearSide: 1, winR: 0.12,
      win: [[0.82, 0.38], [0.74, 0.31], [-0.2, -0.2], [-0.29, -0.29], [-1.02, -1.02], [-1.1, -1.1], [-1.84, -1.82], [-1.9966, -1.955]], fill: ["paint", "glass", "paint", "glass", "paint", "glass", "paint"],
      doors: [[0.62, -0.23], [-0.25, -1.03, 0, 0, 0, 0.12]], floor: 0.5, seatY: 0.75, zF: -0.02, zR: -0.86, rows: [[-1.52, 0.78, 2]], sill: 0.12, handle: "black", mirCol: "black", waist: "black", dashZ: 0.72, crease: [[1.7, 0.86], [-1.9, 0.86]]
    }, function (B, S, sk) {
      C.clad(B, S, sk, "clad", 0.075); C.grille(B, sk, [[-0.44, 0.66], [0.44, 0.66], [0.44, 0.93], [-0.44, 0.93]], { v: 1, n: 7, w: 0.35, bar: "black", rim: "clad", rimW: 0.03, r: 0.12, badge: 0.04, badgeY: 0.8 });
      C.headlamp(B, sk, [[0.5, 0.68], [0.78, 0.68], [0.79, 0.93], [0.5, 0.93]], { r: 0.15, bowl: "bowl", eyes: [[-0.05, 0]], eyeR: 0.4, turnQ: [[0.71, 0.7], [0.77, 0.7], [0.78, 0.91], [0.72, 0.91]] });
      B.put(K.rbox(1.72, 0.2, 0.16, 0.05), "clad", 0, 0.53, 2.0); B.two(K.rbox(0.05, 0.16, 0.05, 0.015), "black", 0.4, 0.62, 2.09); C.round(B, sk, 0.62, 0.53, 0.045, { lamp: "fog", ring: "black", out: 0.055 });
      B.put(K.rbox(1.66, 0.18, 0.12, 0.04), "clad", 0, 0.52, -2.02); C.tailamp(B, sk, [[0.74, 0.7], [0.85, 0.7], [0.85, 1.0], [0.74, 1.0]], { rev: R(0.76, 0.83, 0.72, 0.78), turn: R(0.76, 0.83, 0.91, 0.98), r: 0.1 });
      B.two(K.rbox(0.13, 0.03, 1.5, 0.012), "clad", 0.92, 0.42, 0.0); if (o.spare !== false) spare(B, S, -0.12, 1.0, -2.12); C.plates(B, sk, 0.53, 0.55, { sq: 1, xB: 0.52, outF: 0.09, outB: 0.09 }); if (look2) look2(B, S, sk);
    }, Object.assign({ colors: [0xf0f0ec, 0xa5a9ad, 0x5a1a15, 0x3d4a3a], theme: "grey", screen: "old", kind: "jeep", phys: { m: 1690, hp: 75, top: 35, cg: 0.78, roll: 1.4 }, wheel: { style: "steel", col: "steel" } }, o));
  }
  boxjeep("boxjeep", "Square 7-seater jeep", {});
  boxjeep("mumbaipolice", "Mumbai Police jeep", { kind: "police", role: "police", siren: true, colors: [0xf2f2ee], art: C.sheet([
    [function (g, W, H) { g.fillStyle = "#f2c200"; g.fillRect(0, 0, W, H * 0.36); g.fillStyle = "#17357e"; g.fillRect(0, H * 0.36, W, H * 0.36); g.fillStyle = "#c4161f"; g.fillRect(0, H * 0.72, W, H * 0.28); }],
    ["मुंबई पोलीस", null, "#17357e", 104], ["POLICE", null, "#17357e", 112], ["100", null, "#c4161f", 120]]) }, function (B, S, sk) {
    C.art(B, sk, "sides", R(-1.92, 1.86, 0.84, 0.99), C.cell(0, 4), { nx: 22 }); C.art(B, sk, "sides", R(-0.72, 0.56, 0.64, 0.82), C.cell(1, 4)); C.art(B, sk, "top", R(-0.5, 0.5, 1.1, 1.42), C.cell(2, 4)); C.art(B, sk, "back", R(0.36, 0.7, 0.74, 0.86), C.cell(2, 4));
    var y = sk.top(0); B.put(K.rbox(1.3, 0.03, 0.05, 0.01), "steel", 0, y + 0.03, 0.05); beacon(B, 0, y + 0.045, 0.05, "beaconR"); horn(B, 0.36, y + 0.12, 0.08, 0.11); B.put(K.rbox(0.3, 0.09, 0.2, 0.03), "beaconB", -0.4, y + 0.09, 0.05); B.put(K.tube([[0.7, 1.12, 0.8], [0.72, 1.7, 0.72], [0.72, 2.5, 0.6]], 0.004, 5), "black");
  });

  /* ---------------- the little canvas-topped 4x4: Delhi Police, the army ---------------- */
  function camo(canvas) { var c = canvas(512, 512), g = c.getContext("2d"), i, k; g.fillStyle = "#56603a"; g.fillRect(0, 0, 512, 512); ["#2f3a24", "#7b6b43", "#1e2418", "#6a7347"].forEach(function (col, n) { g.fillStyle = col; for (i = 0; i < 26; i++) { var h = K.hash("camo" + n + ":" + i), x = h % 512, y = (h >>> 9) % 512, r = 22 + (h >>> 18) % 34; [-512, 0, 512].forEach(function (ox) { [-512, 0, 512].forEach(function (oy) { g.beginPath(); for (k = 0; k <= 14; k++) { var a = k / 14 * 6.283, q = r * (0.7 + 0.45 * Math.sin(a * 3 + h % 7) * Math.cos(a * 2 + n)); g.lineTo(x + ox + Math.cos(a) * q * 1.5, y + oy + Math.sin(a) * q); } g.fill(); }); }); } }); return c; }
  function gypsy(id, name, o, look2) {
    C.car(id, name, {
      L: 4.01, R: 0.345, rim: 0.195, tw: 0.205, axF: 1.17, axR: -1.205, ra: 0.42, prof: BOX, kx: 0.03, kr: 0, bulge: 0.0,
      top: [[-2.005, 1.1], [-1.995, 1.72], [-1.95, 1.8], [-1.7, 1.84], [0, 1.85], [0.3, 1.84], [0.4, 1.8], [0.68, 1.12], [0.74, 1.08], [1.5, 1.04], [1.85, 1.015], [1.97, 0.99], [2.005, 0.95]],
      belt: [[-2.005, 1.04], [0.7, 1.04], [1.85, 0.97], [2.005, 0.92]], wid: [[-2.005, 0.75], [-1.9, 0.77], [1.2, 0.77], [1.9, 0.755], [2.005, 0.73]], bot: [[-2.005, 0.52], [1.7, 0.46], [2.005, 0.52]], crown: [[-2, 0.05], [0.3, 0.07], [0.68, 0.05], [2, 0.03]], nose: 0, tail: 0,
      gA: 0.68, gR: 0.42, rR: -1.96, gC: -2.0036, tum: 0.1, q: 2.4, slope: 1, two: 1, pillar: o.pillar || "paint", tint: 0.25, clearSide: 1, winR: 0.1, frame: "black", waist: "black",
      win: [[0.68, 0.42], [0.6, 0.36], [-0.28, -0.28], [-0.38, -0.38], [-1.75, -1.73], [-2.0036, -1.96]], fill: ["paint", "glass", "paint", o.soft ? "glass" : "glass", "paint"],
      doors: [[0.52, -0.31]], floor: 0.55, seatY: 0.8, zF: -0.1, zR: -0.98, nR: 2, sill: 0.1, handle: "black", mirCol: "black", dashZ: 0.58, fuel: false, crease: [[1.9, 0.86], [-1.95, 0.86]]
    }, function (B, S, sk) {
      C.clad(B, S, sk, "black", 0.07); C.onF(B, sk, R(-0.73, 0.73, 0.66, 0.93), "black", { r: 0.1 }); if (K.hd()) for (var i = 0; i < 9; i++) C.onF(B, sk, R(-0.34 + i * 0.08, -0.31 + i * 0.08, 0.69, 0.9), "paint", { off: 0.014, r: 0.4, skirt: 0.012, nx: 3, ny: 3 });
      C.round(B, sk, 0.55, 0.79, 0.095, { ring: "black" }); pair(function (s) { B.put(K.rbox(0.11, 0.05, 0.03, 0.01), s > 0 ? "lampL" : "lampR", s * 0.6, 0.965, sk.front(0.6, 0.95) - 0.01); });
      B.put(K.rbox(1.6, 0.13, 0.12, 0.02), "black", 0, 0.56, 2.06); B.two(K.rbox(0.06, 0.24, 0.06, 0.012), "black", 0.42, 0.62, 2.13); B.put(K.rbox(1.5, 0.12, 0.1, 0.02), "black", 0, 0.56, -2.05);
      C.tailamp(B, sk, [[0.63, 0.72], [0.74, 0.72], [0.74, 0.98], [0.63, 0.98]], { rev: R(0.65, 0.72, 0.74, 0.79), turn: R(0.65, 0.72, 0.9, 0.96), r: 0.05 }); spare(B, S, 0.16, 1.02, -2.12, o.cover); B.put(K.tube([[-0.6, 0.55, -1.2], [-0.66, 0.42, -0.4]], 0.03, 8), "rust"); B.two(K.rbox(0.1, 0.03, 0.7, 0.012), "black", 0.82, 0.46, 0.12);
      C.plates(B, sk, 0.57, 0.75, { sq: 1, xB: -0.42, outF: 0.1, outB: 0.04 }); if (look2) look2(B, S, sk);
    }, Object.assign({ colors: [0xf1f1ed, 0x7a1518, 0x3a4a34], color2: 0x191a1c, theme: "grey", screen: "old", kind: "jeep", phys: { m: 1040, hp: 80, top: 34, cg: 0.78, roll: 1.5 }, wheel: { style: "steel", col: "steel" } }, o));
  }
  gypsy("canvasjeep", "Canvas-top 4x4", {});
  gypsy("delhipolicejeep", "Delhi Police 4x4", { kind: "police", role: "police", siren: true, state: "DL", colors: [0xf3f3ef], color2: 0xf3f3ef, cover: "white", art: C.sheet([
    [function (g, W, H) { g.fillStyle = "#c4161f"; g.fillRect(0, 0, W, H / 2); g.fillStyle = "#1a3f8f"; g.fillRect(0, H / 2, W, H / 2); }], ["DELHI POLICE", null, "#1a3f8f", 100], ["दिल्ली पुलिस", null, "#c4161f", 100], ["PCR · DIAL 112", null, "#1a3f8f", 92]]) }, function (B, S, sk) {
    C.beaconBar(B, 0, sk.top(0.1) - 0.005, 0.1, 1.0); C.art(B, sk, "sides", R(-1.95, 1.9, 0.84, 0.95), C.cell(0, 4), { nx: 22 }); C.art(B, sk, "sides", R(-0.32, 0.6, 0.64, 0.8), C.cell(1, 4)); C.art(B, sk, "sides", R(-1.95, -1.66, 0.62, 0.7), C.cell(3, 4)); C.art(B, sk, "top", R(-0.42, 0.42, 1.05, 1.3), C.cell(2, 4)); C.art(B, sk, "back", R(-0.34, 0.34, 1.56, 1.68).map(function (q) { return [q[0], q[1]]; }), C.cell(1, 4));
  });
  gypsy("armyjeep", "Army 4x4", { kind: "army", role: "army", colors: [0x56603a], color2: 0x3f4a2c, plate: "army", cover: [0x46522f, 0, 0.9, 0], finish: { coat: 0.12, metal: 0, rough: 0.85, matt: 1 }, art: camo }, function (B, S, sk) {
    C.art(B, sk, "sides", R(-2.0, 1.98, S.belt[0][1] - 0.5, 1.02), [0, 0, 1.0, 0.36], { nx: 34, ny: 6, wheelCut: 1 }); C.art(B, sk, "top", R(-0.72, 0.72, 0.76, 1.95), [0, 0, 0.5, 0.45], { nx: 12 }); C.art(B, sk, "top", R(-0.7, 0.7, -1.9, 0.25), [0.2, 0.1, 0.7, 0.9], { nx: 12 }); beacon(B, 0, sk.top(0.2), 0.2, "white"); B.put(K.tube([[-0.68, 0.98, 1.95], [-0.69, 1.8, 1.9], [-0.7, 2.9, 1.7]], 0.006, 5), "black");
  });

  /* ---------------- the big 4x4 with seven slots (Goa Police's black one) ---------------- */
  function slots(id, name, o, look2) {
    C.car(id, name, {
      L: 3.985, R: 0.4, rim: 0.225, tw: 0.25, axF: 1.21, axR: -1.24, ra: 0.47, prof: BOX, kx: 0.06, kr: 0.01, bulge: 0.004, wid: [[-1.992, 0.78], [-1.9, 0.8], [0.4, 0.8], [1.3, 0.78], [1.9, 0.72], [1.992, 0.7]],
      top: [[-1.992, 1.18], [-1.97, 1.68], [-1.9, 1.77], [-1.7, 1.82], [-0.4, 1.85], [0.1, 1.84], [0.22, 1.8], [0.62, 1.26], [0.7, 1.235], [1.5, 1.19], [1.86, 1.15], [1.97, 1.1], [1.992, 1.05]], belt: [[-1.992, 1.14], [0.6, 1.15], [1.8, 1.08], [1.992, 1.02]], bot: [[-1.992, 0.62], [-1.7, 0.5], [1.7, 0.5], [1.992, 0.56]],
      crown: [[-1.98, 0.08], [0.1, 0.09], [0.62, 0.06], [1.99, 0.04]], nose: 0, tail: 0, gA: 0.62, gR: 0.24, rR: -1.92, gC: -1.989, tum: 0.12, q: 2.4, slope: 1, two: 1, tint: 0.5, winR: 0.14,
      win: [[0.62, 0.24], [0.54, 0.17], [-0.52, -0.52], [-0.64, -0.64], [-1.72, -1.68], [-1.989, -1.92]], fill: ["paint", "glass", "paint", "glass", "paint"], doors: [[0.5, -0.56]], floor: 0.6, seatY: 0.87, zF: -0.22, zR: -1.02, nR: 2, sill: 0.1, handle: "black", mirCol: "black", waist: "black", dashZ: 0.54, fuel: false
    }, function (B, S, sk) {
      // separate wings over the tyres
      [S.axF, S.axR].forEach(function (az, k) { [-1, 1].forEach(function (s) { var n = K.hd() ? 24 : 12; function f(a, b) { var t = 0.12 + a * 0.76, th = t * Math.PI, r = sk.ra + 0.025, z = az - Math.cos(th) * r * 1.12, y = Math.min(S.R + Math.sin(th) * r * 1.02, S.R + r * 0.96); return [s * (0.72 + b * 0.205), y - Math.pow(b, 4) * 0.03, z]; } B.put(K.normals(K.grid(n, 5, f, s > 0), 50), k || !o.wings ? "clad" : "paint"); B.put(K.normals(K.grid(n, 1, function (a, b) { var q = f(a, 1); return [q[0], q[1] - b * 0.05, q[2]]; }, s < 0), 50), k || !o.wings ? "clad" : "paint"); B.put(K.normals(K.grid(n, 1, function (a, b) { var q = f(a, 1 - b); return [q[0], q[1] - 0.05 + b * 0.02, q[2]]; }, s > 0), 50), "black"); }); });
      if (K.hd()) for (var i = 0; i < 7; i++) C.onF(B, sk, R(-0.33 + i * 0.1, -0.27 + i * 0.1, 0.8, 1.03), "black", { r: 0.8, nx: 5, ny: 6 }), C.onF(B, sk, R(-0.335 + i * 0.1, -0.265 + i * 0.1, 0.79, 1.04), "alloyDark", { r: 0.8, ring: 0.14, ringY: 0.05, off: 0.008, in: 0.8 }); else C.onF(B, sk, R(-0.33, 0.33, 0.8, 1.03), "black");
      C.round(B, sk, 0.52, 0.92, 0.1, { ring: "black" }); pair(function (s) { B.put(K.rbox(0.09, 0.05, 0.03, 0.012), s > 0 ? "lampL" : "lampR", s * 0.82, 0.86, 1.62); });
      B.put(K.rbox(1.66, 0.19, 0.22, 0.05), "clad", 0, 0.64, 2.04); B.put(K.rbox(0.8, 0.05, 0.05, 0.02), "satin", 0, 0.6, 2.15); C.round(B, sk, 0.66, 0.65, 0.045, { lamp: "fog", ring: "black", out: 0.13 }); B.put(K.rbox(1.6, 0.17, 0.16, 0.04), "clad", 0, 0.63, -2.03);
      C.tailamp(B, sk, [[0.66, 0.84], [0.775, 0.84], [0.775, 1.1], [0.66, 1.1]], { rev: R(0.68, 0.76, 0.86, 0.91), turn: R(0.68, 0.76, 1.01, 1.07), r: 0.15 }); spare(B, S, 0.08, 1.12, -2.13); B.two(K.rbox(0.16, 0.04, 1.35, 0.018), "clad", 0.88, 0.47, 0.0);
      C.plates(B, sk, 0.66, 0.86, { sq: 1, xB: -0.44, outF: 0.17, outB: 0.05 }); B.two(K.rbox(0.03, 0.05, 0.12, 0.01), "black", 0.63, 1.24, 1.0); if (look2) look2(B, S, sk);
    }, Object.assign({ colors: [0x0d0e10, 0x7c1410, 0x4d5358], color2: 0x0e0f10, theme: "black", screen: "tab", kind: "jeep", phys: { m: 1750, hp: 150, top: 42, cg: 0.8, roll: 1.5 }, wheel: { style: "five", col: "alloyDark", in: -0.09 } }, o));
  }
  slots("trailjeep", "Trail 4x4", {});
  slots("goapolice", "Goa Police 4x4", { kind: "police", role: "police", siren: true, state: "GA", colors: [0x0c0d0f], art: C.sheet([["GOA POLICE", null, "#f4f4ee", 104], ["POLICE", "#f4f4ee", "#0c0d0f", 112], [function (g, W, H) { for (var i = 0; i < 32; i++) { g.fillStyle = i % 2 ? "#f4f4ee" : "#1b56b8"; g.fillRect(i * W / 32, 0, W / 32 + 1, H / 2); g.fillStyle = i % 2 ? "#1b56b8" : "#f4f4ee"; g.fillRect(i * W / 32, H / 2, W / 32 + 1, H / 2); } }], ["112", null, "#f4f4ee", 120]]) }, function (B, S, sk) {
    C.beaconBar(B, 0, sk.top(-0.05) - 0.005, -0.05, 1.1); C.art(B, sk, "sides", R(-0.52, 0.46, 0.8, 0.96), C.cell(0, 4)); C.art(B, sk, "sides", R(-0.52, 0.46, 0.7, 0.77), C.cell(2, 4)); C.art(B, sk, "top", R(-0.42, 0.42, 1.2, 1.46), C.cell(1, 4)); C.art(B, sk, "sides", R(-1.86, -1.56, 0.94, 1.08), C.cell(3, 4));
  });

  /* ---------------- the Ambassador: round wings, white or black, the red beacon of old ---------------- */
  function amby(id, name, o, look2) {
    C.car(id, name, {
      L: 4.325, R: 0.325, rim: 0.19, tw: 0.165, axF: 1.27, axR: -1.2, ra: 0.36, kx: 0.1, kr: 0.12, q: 2, prof: [[0, 0.93], [0.1, 0.97], [0.4, 1], [0.7, 0.985], [1, 0.92]],
      top: [[-2.16, 0.86], [-2.05, 0.98], [-1.85, 1.07], [-1.5, 1.14], [-1.36, 1.165], [-0.92, 1.48], [-0.6, 1.565], [-0.1, 1.6], [0.35, 1.55], [0.48, 1.5], [0.86, 1.14], [1.0, 1.12], [1.5, 1.09], [1.85, 1.02], [2.05, 0.92], [2.16, 0.76]],
      belt: [[-2.16, 0.78], [-1.6, 0.98], [-0.4, 1.0], [0.86, 0.99], [1.5, 0.93], [2.16, 0.66]], wid: [[-2.16, 0.66], [-2.0, 0.76], [-1.4, 0.825], [0, 0.83], [1.3, 0.825], [1.85, 0.79], [2.08, 0.73], [2.16, 0.64]], bot: [[-2.16, 0.38], [-1.8, 0.27], [1.8, 0.26], [2.16, 0.36]],
      crown: [[-2.16, 0.07], [-1.4, 0.13], [-0.9, 0.17], [0.35, 0.16], [0.86, 0.1], [2.1, 0.17]], nose: [[0.3, 0], [0.6, 0.03], [0.85, 0]], tail: [[0.3, 0], [0.6, 0.03], [0.9, 0]], gA: 0.86, gR: 0.42, rR: -0.88, gC: -1.38, tum: 0.26, slope: 1, tint: 0.22, winR: 0.3,
      win: [[0.86, 0.42], [0.76, 0.34], [-0.13, -0.15], [-0.22, -0.24], [-0.95, -0.82], [-1.38, -0.88]], fill: ["paint", "glass", "paint", "glass", "paint"], frame: "chrome", waist: "chrome", handle: "chrome", mirRound: 1,
      doors: [[0.72, -0.17], [-0.19, -1.0, 0, 0, 0, 0.1]], floor: 0.32, seatY: 0.6, zF: -0.02, zR: -0.8, seatYR: 0.58, sill: 0.1, zEnd: -1.15, dashZ: 0.72, crease: [[1.9, 0.76], [0.6, 0.8], [-0.4, 0.8]]
    }, function (B, S, sk) {
      C.grille(B, sk, [[-0.34, 0.56], [0.34, 0.56], [0.3, 0.8], [-0.3, 0.8]], { v: 1, n: 13, w: 0.45, bar: "chrome", rim: "chrome", rimW: 0.05, r: 0.5 }); C.round(B, sk, 0.55, 0.76, 0.092, {}); C.round(B, sk, 0.52, 0.555, 0.04, { lamp: "lampL" });
      function bumper(z, s) { B.put(K.tube([[-0.8, 0.44, z - s * 0.24], [-0.7, 0.44, z - s * 0.04], [-0.35, 0.44, z + s * 0.03], [0, 0.44, z + s * 0.045], [0.35, 0.44, z + s * 0.03], [0.7, 0.44, z - s * 0.04], [0.8, 0.44, z - s * 0.24]], 0.048, 10), "chrome"); B.two(K.rbox(0.06, 0.2, 0.08, 0.025), "chrome", 0.36, 0.46, z + s * 0.05); }
      bumper(2.2, 1); bumper(-2.2, -1); C.tailamp(B, sk, [[0.56, 0.62], [0.65, 0.62], [0.64, 0.84], [0.57, 0.84]], { turn: R(0.575, 0.635, 0.77, 0.83), rev: R(0.575, 0.635, 0.63, 0.67), r: 0.7 }); C.plates(B, sk, 0.44, 0.63, { outF: 0.09, outB: 0.02 });
      B.put(K.rbox(0.02, 0.025, 0.5, 0.008), "chrome", 0, sk.top(1.6) + 0.012, 1.65, 0.12, 0, 0); if (look2) look2(B, S, sk);
    }, Object.assign({ colors: [0xf1efe6, 0x0d0e10, 0x8fa2ad], theme: "rexine", screen: "old", old: 1, swR: 0.205, console: false, vents: [], phys: { m: 1160, hp: 52, top: 33, cg: 0.62, roll: 1.5 }, wheel: { style: "steel", col: "chrome" } }, o));
  }
  amby("ambassador", "Ambassador", {});
  amby("vipambassador", "VIP Ambassador", { kind: "official", siren: true, colors: [0x0b0b0d], state: "DL", art: function (canvas) { var c = canvas(192, 128), g = c.getContext("2d"); g.fillStyle = "#ff9933"; g.fillRect(0, 0, 192, 43); g.fillStyle = "#fff"; g.fillRect(0, 43, 192, 42); g.fillStyle = "#138808"; g.fillRect(0, 85, 192, 43); g.strokeStyle = "#0a2a7a"; g.lineWidth = 2; g.beginPath(); g.arc(96, 64, 18, 0, 7); g.stroke(); for (var i = 0; i < 24; i++) { g.beginPath(); g.moveTo(96, 64); g.lineTo(96 + Math.cos(i * 0.2618) * 18, 64 + Math.sin(i * 0.2618) * 18); g.stroke(); } return c; } }, function (B, S, sk) {
    beacon(B, 0, sk.top(0.1) - 0.004, 0.1, "beaconR"); B.put(K.tube([[0.5, 0.98, 1.86], [0.5, 1.32, 1.85]], 0.005, 6), "chrome"); [0, Math.PI].forEach(function (r) { var q = K.quad(0.2, 0.13, r ? [1, 0, 0, 1] : [0, 0, 1, 1]); B.put(q, "art", 0.5 + (r ? -0.002 : 0.002), 1.25, 1.74, 0, Math.PI / 2 + r, 0); });
  });

  /* ---------------- the Padmini kaali-peeli ---------------- */
  C.car("padminitaxi", "Padmini taxi", {
    L: 3.93, R: 0.3, rim: 0.18, tw: 0.155, axF: 1.15, axR: -1.19, ra: 0.345, kx: 0.05, kr: 0.05, q: 2.2, prof: [[0, 0.94], [0.12, 0.98], [0.5, 1], [0.85, 0.995], [1, 0.965]],
    top: [[-1.965, 0.9], [-1.92, 0.96], [-1.4, 1.0], [-1.28, 1.02], [-0.92, 1.36], [-0.7, 1.43], [-0.1, 1.465], [0.32, 1.42], [0.43, 1.37], [0.78, 1.02], [0.9, 1.0], [1.5, 0.965], [1.85, 0.93], [1.93, 0.9], [1.965, 0.84]],
    belt: [[-1.965, 0.86], [-1.3, 0.92], [0.78, 0.92], [1.85, 0.87], [1.965, 0.8]], wid: [[-1.965, 0.67], [-1.85, 0.71], [-1, 0.735], [1.2, 0.735], [1.8, 0.715], [1.965, 0.68]], bot: [[-1.965, 0.36], [-1.7, 0.25], [1.7, 0.24], [1.965, 0.34]],
    crown: [[-1.95, 0.04], [-1.3, 0.05], [-0.85, 0.1], [0.3, 0.1], [0.78, 0.05], [1.95, 0.04]], nose: [[0.3, 0], [0.6, 0], [0.85, 0.02]], tail: 0, gA: 0.78, gR: 0.37, rR: -0.86, gC: -1.3, tum: 0.25, slope: 1, two: 1, tint: 0.2, winR: 0.16, frame: "chrome", waist: "chrome", handle: "chrome", mirRound: 1,
    win: [[0.78, 0.37], [0.68, 0.29], [-0.12, -0.14], [-0.2, -0.22], [-0.95, -0.8], [-1.3, -0.86]], fill: ["paint", "glass", "paint", "glass", "paint"], doors: [[0.64, -0.16], [-0.18, -0.98, 0, 0, 0, 0.1]], floor: 0.28, seatY: 0.49, zF: -0.02, zR: -0.76, seatYR: 0.48, sill: 0.09, zEnd: -1.05, dashZ: 0.64, backH: 0.52, crease: [[1.8, 0.72], [-1.85, 0.72]]
  }, function (B, S, sk) {
    C.grille(B, sk, [[-0.36, 0.56], [0.36, 0.56], [0.36, 0.76], [-0.36, 0.76]], { n: 6, bar: "chrome", rim: "chrome", rimW: 0.04, r: 0.12 }); C.round(B, sk, 0.52, 0.69, 0.085, {}); C.round(B, sk, 0.52, 0.52, 0.035, { lamp: "lampL" });
    [[2.0, 1], [-2.0, -1]].forEach(function (e) { B.put(K.rbox(1.44, 0.09, 0.06, 0.028), "chrome", 0, 0.42, e[0]); B.two(K.rbox(0.05, 0.17, 0.07, 0.02), "chrome", 0.33, 0.43, e[0] + e[1] * 0.02); }); C.tailamp(B, sk, [[0.56, 0.58], [0.65, 0.58], [0.65, 0.82], [0.56, 0.82]], { turn: R(0.575, 0.64, 0.74, 0.8), rev: R(0.575, 0.64, 0.6, 0.64), r: 0.15 }); C.plates(B, sk, 0.45, 0.66, { outF: 0.05 });
    // the roof carrier, and the meter outside the left window as they had it
    var y = sk.top(-0.25); if (K.hd()) { [-0.5, 0.5].forEach(function (x) { B.put(K.tube([[x, y + 0.08, 0.22], [x, y + 0.08, -0.72]], 0.009, 6), "chrome"); }); for (var i = 0; i < 6; i++) B.put(K.tube([[-0.5, y + 0.075, 0.2 - i * 0.18], [0.5, y + 0.075, 0.2 - i * 0.18]], 0.007, 6), "chrome"); [[0.5, 0.2], [0.5, -0.7]].forEach(function (q) { B.two(K.cyl(0.008, 0.12, 6), "chrome", q[0], y + 0.02, q[1], 0, 0, Math.PI / 2); }); }
    B.put(K.rbox(0.1, 0.15, 0.13, 0.02), "red", 0.8, 0.98, 0.62); B.put(K.rbox(0.004, 0.05, 0.09, 0.001), "white", 0.852, 1.0, 0.62); C.art(B, sk, "sides", R(-0.05, 0.55, 0.52, 0.64), C.cell(0, 2)); C.art(B, sk, "back", R(-0.28, 0.28, 0.76, 0.83), C.cell(1, 2));
  }, { kind: "taxi", plate: "commercial", colors: [0x0a0a0b], color2: 0xf0b40e, theme: "rexine", screen: "old", old: 1, swR: 0.2, console: false, vents: [], art: C.sheet([["MUMBAI TAXI", null, "#f2c21a", 92], ["HORN OK PLEASE", null, "#f2c21a", 84]]), phys: { m: 895, hp: 47, top: 32, cg: 0.6, roll: 1.4 }, wheel: { style: "steel", col: "chrome" } });

  /* ---------------- 🚑 the 108 ambulances (a van with a high roof) ---------------- */
  function star(g, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = "#1c4fa8"; for (var i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); g.fillRect(-r * 0.24, -r, r * 0.48, r * 2); g.restore(); } g.strokeStyle = "#fff"; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(0, r * 0.7); g.stroke(); g.beginPath(); g.moveTo(0, -r * 0.55); g.bezierCurveTo(r * 0.4, -r * 0.35, -r * 0.4, -r * 0.05, 0, r * 0.1); g.bezierCurveTo(r * 0.3, r * 0.25, -r * 0.25, r * 0.4, 0, r * 0.55); g.stroke(); g.restore(); }
  function checks(a, b, n, rows) { return function (g, W, H) { for (var i = 0; i < n; i++) for (var j = 0; j < rows; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * W / n, j * H / rows, W / n + 1, H / rows + 1); } }; }
  function van(id, name, o, look2) {
    C.car(id, name, {
      L: 5.4, R: 0.36, rim: 0.2, tw: 0.2, axF: 1.72, axR: -1.63, ra: 0.42, prof: BOX, kx: 0.12, kr: 0.01, bulge: 0.006,
      top: [[-2.7, 1.2], [-2.69, 2.2], [-2.62, 2.36], [-2.3, 2.42], [0.6, 2.42], [1.0, 2.38], [1.18, 2.26], [1.9, 1.36], [2.0, 1.28], [2.4, 1.1], [2.62, 0.96], [2.7, 0.84]], belt: [[-2.7, 1.15], [1.3, 1.2], [1.9, 1.14], [2.3, 0.98], [2.7, 0.78]],
      wid: [[-2.7, 0.93], [-2.6, 0.955], [1.6, 0.955], [2.2, 0.91], [2.55, 0.82], [2.7, 0.72]], bot: [[-2.7, 0.42], [2.2, 0.34], [2.7, 0.38]], crown: [[-2.69, 0.1], [0.9, 0.16], [1.9, 0.1], [2.7, 0.06]], nose: [[0.4, 0.03], [0.6, 0.02], [0.9, -0.03]], tail: 0,
      gA: 1.92, gR: 1.18, rR: -2.64, gC: -2.6975, tum: 0.09, q: 2.2, slope: 1, tint: 0.35, clearSide: 1, winR: 0.12, backGlass: true,
      win: [[1.92, 1.18], [1.76, 1.1], [0.86, 0.86], [0.76, 0.76], [-0.18, -0.18], [-0.26, -0.26], [-2.3, -2.3], [-2.6975, -2.64]], fill: ["black", "glass", "paint", o.frost ? "white" : "glass", "paint", "paint", "paint"],
      doors: [[1.36, 0.82], [0.8, -0.26, 0, 0, 0, 0.0]], floor: 0.62, seatY: 0.98, zF: 1.0, zR: undefined, noRear: 1, sill: 0.1, handle: "black", mirCol: "black", mirBig: 1.35, waist: o.waist || "black", dashZ: 1.75, zEnd: -2.6, seatW: 0.5
    }, function (B, S, sk) {
      C.headlamp(B, sk, [[0.44, 0.72], [0.74, 0.74], [0.8, 0.96], [0.5, 0.9]], { r: 0.25, eyes: [[-0.14, 0], [0.18, 0.06]], eyeR: 0.34, turnQ: [[0.72, 0.8], [0.76, 0.8], [0.78, 0.92], [0.74, 0.91]] }); C.grille(B, sk, [[-0.4, 0.7], [0.4, 0.7], [0.42, 0.84], [-0.42, 0.84]], { n: 3, bar: "black", rim: "chrome", rimW: 0.02, r: 0.3 }); C.grille(B, sk, [[-0.5, 0.42], [0.5, 0.42], [0.46, 0.55], [-0.46, 0.55]], { n: 2, bar: "clad" }); C.round(B, sk, 0.66, 0.5, 0.045, { lamp: "fog", ring: "black" });
      C.tailamp(B, sk, [[0.82, 0.78], [0.93, 0.78], [0.93, 1.16], [0.82, 1.16]], { rev: R(0.84, 0.91, 0.8, 0.87), turn: R(0.84, 0.91, 1.06, 1.14), r: 0.1 }); B.put(K.rbox(1.8, 0.14, 0.16, 0.03), "clad", 0, 0.46, -2.74); C.plates(B, sk, 0.58, 0.68, { outB: 0.015 }); C.onB(B, sk, R(-0.006, 0.006, 0.6, 2.3), "black", { r: 0, nx: 1, ny: 20 }); C.beaconBar(B, 0, sk.top(0.95) - 0.02, 0.92, 1.35); B.two(K.rbox(0.14, 0.05, 0.03, 0.01), "beaconR", 0.6, 2.36, -2.66);
      B.two(K.rbox(0.005, 0.03, 1.1, 0.002), "black", 0.957, 1.13, -0.55); if (look2) look2(B, S, sk);
    }, Object.assign({ kind: "ambulance", role: "ambulance", siren: true, plate: "commercial", colors: [0xf4f4f0], theme: "grey", screen: "old", phys: { m: 2600, hp: 114, top: 35, cg: 0.95, roll: 1.5 }, wheel: { style: "steel", col: "steel" }, cabin: function (B, S, sk) {
      C.cabin(B, S, sk, C.THEMES.grey, { screen: "old" }); if (!K.hd()) return; B.inside = 1; var f = S.floor;
      // the ward: partition, stretcher on its trolley, attendant's bench, cupboards, oxygen, drip, lights
      B.put(K.rbox(1.72, 1.5, 0.03, 0.01), "white", 0, f + 0.78, 0.62); B.put(K.rbox(0.62, 0.3, 0.04, 0.01), "black", 0, f + 1.05, 0.62);
      B.put(K.rbox(0.56, 0.08, 1.88, 0.03), "orange", -0.22, f + 0.62, -1.05); B.put(K.rbox(0.56, 0.09, 0.6, 0.03), "orange", -0.22, f + 0.74, -0.28, -0.45, 0, 0); B.put(K.rbox(0.36, 0.07, 0.24, 0.03), "white", -0.22, f + 0.86, -0.16, -0.45, 0, 0); [[-0.5, 0], [0.06, 0]].forEach(function (q) { B.put(K.tube([[q[0], f + 0.56, -1.98], [q[0], f + 0.56, -0.05]], 0.016, 8), "chrome"); [-1.8, -0.3].forEach(function (z) { B.put(K.tube([[q[0], f + 0.55, z], [q[0], f + 0.1, z + 0.12]], 0.013, 6), "chrome"); B.put(K.cyl(0.06, 0.03, 14), "black", q[0], f + 0.07, z + 0.12); }); }); [-1.5, -0.8].forEach(function (z) { B.put(K.rbox(0.58, 0.01, 0.05, 0.003), "belt", -0.22, f + 0.665, z); });
      B.put(K.rbox(0.42, 0.4, 1.7, 0.03), "white", 0.62, f + 0.2, -1.1); B.put(K.rbox(0.44, 0.08, 1.7, 0.03), "blue", 0.62, f + 0.44, -1.1); B.put(K.rbox(0.06, 0.4, 1.7, 0.025), "blue", 0.82, f + 0.72, -1.1); B.put(K.rbox(0.3, 0.36, 2.0, 0.03), "white", -0.72, f + 1.42, -1.2); for (var i = 0; i < 4; i++) B.put(K.rbox(0.004, 0.3, 0.44, 0.002), "satin", -0.566, f + 1.42, -0.45 - i * 0.49);
      B.put(K.lathe([[0, -0.4], [0.09, -0.4], [0.1, -0.36], [0.1, 0.3], [0.04, 0.4], [0.03, 0.46], [0, 0.46]], 16, 50), "white", -0.72, f + 0.45, 0.42, 0, 0, Math.PI / 2); B.put(K.tube([[0.2, f + 1.72, -0.4], [0.2, f + 1.45, -0.4]], 0.005, 5), "chrome"); B.put(K.rbox(0.1, 0.16, 0.03, 0.012), "clear", 0.2, f + 1.38, -0.4); B.put(K.rbox(0.28, 0.2, 0.14, 0.02), "satin", -0.7, f + 1.1, -0.3); B.put(K.quad(0.18, 0.12, [0.5, 0.5, 1, 1]), "ui", -0.558, f + 1.12, -0.3, 0, Math.PI / 2, 0); [-0.3, -1.4].forEach(function (z) { B.put(K.rbox(0.3, 0.02, 0.5, 0.008), "glow", 0.1, f + 1.72, z); }); B.inside = 0;
    } }, o));
  }
  var RY = checks("#d4141d", "#f2c200", 24, 2), RW = checks("#d4141d", "#ffffff", 24, 2);
  van("ambulance", "108 Ambulance", { state: "PB", art: C.sheet([
    ["AMBULANCE", null, "#c4161f", 124], ["BASIC LIFE SUPPORT", "#c4161f", "#ffffff", 104], [function (g, W, H) { star(g, H * 0.6, H / 2, H * 0.46); star(g, W - H * 0.6, H / 2, H * 0.46); g.fillStyle = "#c4161f"; g.font = "900 " + H * 0.92 + "px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("108", W / 2, H * 0.55); }], [RW], ["एम्बुलेंस · आपातकालीन सेवा", null, "#1c4fa8", 92]], 1024, 160) }, function (B, S, sk) {
    C.art(B, sk, "top", R(-0.5, 0.5, 2.02, 2.36), C.cell(0, 5), { mirror: true }); C.art(B, sk, "sides", R(-2.6, 1.95, 0.94, 1.08), C.cell(3, 5), { nx: 26 }); C.art(B, sk, "sides", R(-2.5, -0.35, 0.66, 0.9), C.cell(1, 5)); C.art(B, sk, "sides", R(-2.25, -0.35, 1.72, 2.06), C.cell(0, 5)); C.art(B, sk, "sides", R(-2.2, -0.4, 1.28, 1.66), C.cell(2, 5)); C.art(B, sk, "back", R(-0.8, 0.8, 1.0, 1.16), C.cell(0, 5)); C.art(B, sk, "sides", R(0.86, 1.36, 0.74, 0.84), C.cell(2, 5));
  });
  van("alsambulance", "ALS Ambulance", { state: "MH", waist: "red", frost: 1, art: C.sheet([
    ["AMBULANCE", null, "#c4161f", 124], ["ADVANCED LIFE SUPPORT", "#c4161f", "#ffffff", 100], [function (g, W, H) { star(g, W / 2, H / 2, H * 0.48); g.fillStyle = "#c4161f"; g.font = "900 " + H * 0.8 + "px Arial"; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText("108", W * 0.22, H * 0.55); g.fillText("ALS", W * 0.78, H * 0.55); }], [RY], [RW], [function (g, W, H) { g.fillStyle = "#f2c200"; g.fillRect(0, 0, W, H); }], [function (g, W, H) { g.fillStyle = "#c4161f"; g.fillRect(0, 0, W, H); }]], 1024, 160) }, function (B, S, sk) {
    var n = 7, k = 0.02; C.art(B, sk, "top", R(-0.62, 0.62, 1.97, 2.6), [0.1, 1 - 5.8 / n, 0.9, 1 - 5.2 / n], { ny: 12 }); C.art(B, sk, "top", R(-0.5, 0.5, 2.05, 2.36), C.cell(0, n), { mirror: true, lift: 0.01 });
    C.art(B, sk, "sides", R(-2.6, 1.95, 0.96, 1.12), C.cell(3, n), { nx: 26 }); C.art(B, sk, "sides", R(-2.6, 2.1, 0.5, 0.6 + k), C.cell(4, n), { nx: 26 }); C.art(B, sk, "sides", R(-2.5, -0.35, 0.68, 0.92), C.cell(1, n)); C.art(B, sk, "sides", R(-2.25, -0.35, 1.74, 2.06), C.cell(0, n)); C.art(B, sk, "sides", R(-2.2, -0.4, 1.3, 1.68), C.cell(2, n)); C.art(B, sk, "back", R(-0.8, 0.8, 1.0, 1.16), C.cell(0, n)); C.art(B, sk, "back", R(-0.92, 0.92, 0.88, 0.98), C.cell(3, n));
  });
  van("armyambulance", "Army Ambulance", { kind: "ambulance", plate: "army", colors: [0x4a5433], finish: { coat: 0.1, metal: 0, rough: 0.85, matt: 1 }, frost: 0, art: C.sheet([[function (g, W, H) { g.fillStyle = "#fff"; g.beginPath(); g.arc(W / 2, H / 2, H * 0.49, 0, 7); g.fill(); g.fillStyle = "#c4161f"; g.fillRect(W / 2 - H * 0.1, H * 0.16, H * 0.2, H * 0.68); g.fillRect(W / 2 - H * 0.34, H * 0.4, H * 0.68, H * 0.2); }], ["AMBULANCE", null, "#f1f1ea", 150]], 512, 256) }, function (B, S, sk) {
    C.art(B, sk, "sides", R(-1.95, -0.75, 1.3, 1.9), [0, 0.5, 1, 1]); C.art(B, sk, "top", R(-0.4, 0.4, 2.04, 2.34), C.cell(1, 2), { mirror: true }); C.art(B, sk, "back", R(-0.5, 0.5, 0.95, 1.14), C.cell(1, 2));
  });
})();
