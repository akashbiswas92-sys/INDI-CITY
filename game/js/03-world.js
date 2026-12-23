/* MODULE 3: MUMBAI BAYFRONT OPEN WORLD
   A realistic Indian seaside city in bright daylight: weathered pastel
   low-rises with shop signboards in Devanagari, glass towers behind, a
   promenade with tetrapods, the sea with boats, birds,
   crisp sun shadows, PMREM sky reflections — and every solid object
   registered as a collider with LVS.Physics. How it all looks (paving, kerbs,
   parapet, tetrapods, palms and trees, lamps, signboards, the far skyline)
   is js/03yd-bayfront.js's; this file says where things are and what is solid. */
LVS.World = (function () {
  var sun = null, sunTarget = null, TETGEO = null;
  var sunOff = [55, 85, -35];
  function setSunOffset(x, y, z) { sunOff = [x, y, z]; }
  /* the city beach's waterline: it wanders in and out in coves and points, not a ruler line.
     The sand falls gently to it and the seabed shelves away beyond (the sea, the ground under
     your feet, swimming and the water's colour all follow this). */
  function shoreX(z) { return 51 + 2.6 * Math.sin(z * 0.043 + 0.7) + 1.4 * Math.sin(z * 0.11 + 2.1) + 0.6 * Math.sin(z * 0.29 + 0.3); }
  function beachY(x, z) {
    var d = shoreX(z) - x;
    if (d >= 0) return -0.1 + Math.min(d, 12) * 0.012 + Math.max(0, Math.min(d, 36) - 12) * 0.002 + Math.sin(x * 0.9 + z * 0.37) * Math.sin(z * 0.61 - x * 0.2) * 0.012 * Math.min(1, d / 3);
    return Math.max(-4, -0.1 + d * 0.3);
  }
  function onBeach(x, z) { return x >= 15.9 && z > -210 && z < 210 && x <= shoreX(z) + 3; }
  var ocean = null, oceanBase = null;
  var birds = [], boats = [], oceanAmp = null;

  /* ---------------- canvas texture helpers ---------------- */

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }

  function grain(ctx, w, h, amt) {
    var img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var n = (Math.random() - 0.5) * amt;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }

  function canvasTex(c, repX, repY, srgb) {
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repX) t.repeat.set(repX, repY || repX);
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function asphaltTexture() {
    var c = makeCanvas(256, 256), ctx = c.getContext("2d");
    ctx.fillStyle = "#3b3d42"; ctx.fillRect(0, 0, 256, 256);
    grain(ctx, 256, 256, 30);
    // tar repair squiggles & patches — Indian roads have character
    ctx.strokeStyle = "rgba(20,20,24,0.65)"; ctx.lineWidth = 3;
    for (var k = 0; k < 7; k++) {
      ctx.beginPath();
      var x = Math.random() * 256, y = Math.random() * 256;
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 30, y + 22, x + 10, y + 60, x + 44, y + 80);
      ctx.stroke();
    }
    for (var p = 0; p < 4; p++) {
      ctx.fillStyle = "rgba(24,24,28,0.5)";
      ctx.beginPath();
      ctx.ellipse(Math.random() * 256, Math.random() * 256, 16 + Math.random() * 18, 10 + Math.random() * 12, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    return canvasTex(c, 3, 46);
  }

  function paverTexture() {
    var c = makeCanvas(128, 128), ctx = c.getContext("2d");
    ctx.fillStyle = "#9b958f"; ctx.fillRect(0, 0, 128, 128);
    grain(ctx, 128, 128, 20);
    ctx.strokeStyle = "rgba(60,56,52,0.6)"; ctx.lineWidth = 2;
    for (var y = 0; y <= 128; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
      var off = (y / 32) % 2 === 0 ? 0 : 32;
      for (var x = off; x <= 128; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
    return canvasTex(c, 3, 110);
  }

  function sandTexture() {
    var c = makeCanvas(128, 128), ctx = c.getContext("2d");
    ctx.fillStyle = "#dcc49a"; ctx.fillRect(0, 0, 128, 128);
    grain(ctx, 128, 128, 24);
    ctx.strokeStyle = "rgba(170,130,90,0.3)";
    for (var r = 0; r < 8; r++) {
      ctx.beginPath();
      var y = 10 + r * 15;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(40, y + 5, 90, y - 5, 128, y + 3);
      ctx.stroke();
    }
    return canvasTex(c, 4, 44);
  }

  /* Weathered Indian facade: pastel plaster, window grid with shutters,
     monsoon water stains, exposed patches. */
  function facadeTexture(baseCss, floors, plasterImg) {
    var w = 256, h = 64 + floors * 72;
    var c = makeCanvas(w * 2, h * 2), ctx = c.getContext("2d");
    ctx.scale(2, 2); // 2x resolution, layout in the original 256-wide units
    ctx.fillStyle = baseCss; ctx.fillRect(0, 0, w, h);
    if (plasterImg) {
      // scanned, weathered plaster multiplied under the paint colour
      // (light touch: the scan's exposed brick reads as derelict at full strength)
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = 0.55;
      for (var py = 0; py < h; py += 128) for (var px = 0; px < w; px += 128) ctx.drawImage(plasterImg, px, py, 128, 128);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    } else {
      grain(ctx, w, h, 16);
    }
    // monsoon stains dripping from parapet and sills
    for (var s = 0; s < 10; s++) {
      var sx = Math.random() * w, sy = Math.random() * h * 0.4;
      var g = ctx.createLinearGradient(0, sy, 0, sy + 50 + Math.random() * 60);
      g.addColorStop(0, "rgba(70,60,50,0.28)");
      g.addColorStop(1, "rgba(70,60,50,0)");
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, 5 + Math.random() * 10, 60 + Math.random() * 70);
    }
    var cols = 4;
    var ww = (w - 40) / cols;
    for (var f = 0; f < floors; f++) {
      var y = 40 + f * 72;
      // floor slab line
      ctx.fillStyle = "rgba(90,80,70,0.5)";
      ctx.fillRect(0, y + 56, w, 5);
      for (var ci = 0; ci < cols; ci++) {
        var x = 26 + ci * ww;
        // window: dark interior, frame, half-open shutter
        ctx.fillStyle = "#2c3038";
        ctx.fillRect(x, y, ww - 22, 46);
        ctx.fillStyle = "rgba(240,240,235,0.85)";
        ctx.fillRect(x - 3, y - 3, ww - 16, 4); // lintel
        ctx.fillStyle = "rgba(120,90,60,0.9)";
        ctx.fillRect(x, y, 8, 46); // shutter
        ctx.fillStyle = "rgba(255,255,255,0.2)";
        ctx.fillRect(x + 10, y + 2, ww - 34, 10); // glass glint
        // sill stain
        ctx.fillStyle = "rgba(70,60,50,0.3)";
        ctx.fillRect(x - 2, y + 46, ww - 18, 8);
      }
    }
    if (plasterImg) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      grain(ctx, w * 2, h * 2, 8);
    }
    return canvasTex(c, 1, 1);
  }

  /* Ground-floor shop board: colourful Indian signage with Devanagari. */
  function signTexture(hindi, english, bg, fg) {
    var c = makeCanvas(512, 96), ctx = c.getContext("2d");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 90);
    ctx.fillStyle = fg;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "700 40px 'Nirmala UI','Noto Sans Devanagari',sans-serif";
    ctx.fillText(hindi, 256, 30);
    ctx.font = "800 26px 'Segoe UI',sans-serif";
    ctx.fillText(english, 256, 68);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  function glassTowerTexture() {
    var c = makeCanvas(128, 256), ctx = c.getContext("2d");
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#9fc3dd"); g.addColorStop(1, "#5d7f9c");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = "rgba(30,45,60,0.55)";
    for (var y = 4; y < 256; y += 12) ctx.fillRect(0, y, 128, 5);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    for (var x = 6; x < 128; x += 22) ctx.fillRect(x, 0, 3, 256);
    return canvasTex(c, 1, 1);
  }

  function tarpTexture(c1, c2) {
    // sun-faded canvas: woven threads, dust, uneven fading and a dirty hem
    var c = makeCanvas(256, 256), ctx = c.getContext("2d");
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * 32, 0, 32, 256);
    }
    ctx.globalAlpha = 0.07;
    for (var y = 0; y < 256; y += 2) { ctx.fillStyle = y % 4 ? "#000" : "#fff"; ctx.fillRect(0, y, 256, 1); }
    for (var x = 0; x < 256; x += 2) { ctx.fillStyle = x % 4 ? "#000" : "#fff"; ctx.fillRect(x, 0, 1, 256); }
    ctx.globalAlpha = 1;
    var fade = ctx.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, "rgba(235,228,212,0.38)");
    fade.addColorStop(0.7, "rgba(235,228,212,0.12)");
    fade.addColorStop(1, "rgba(60,48,36,0.35)");
    ctx.fillStyle = fade; ctx.fillRect(0, 0, 256, 256);
    for (var s = 0; s < 14; s++) {
      ctx.fillStyle = "rgba(70,58,44," + (0.05 + Math.random() * 0.08) + ")";
      ctx.beginPath(); ctx.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 30, 6 + Math.random() * 18, Math.random() * 3, 0, 7); ctx.fill();
    }
    grain(ctx, 256, 256, 14);
    return canvasTex(c, 1, 1);
  }


  /* ---------------- tropical day sky ---------------- */

  function buildSkyTexture() {
    // horizon sits at v = 0.5 on the sky sphere: keep everything visible
    // in the top half. Deep blue zenith -> pale hazy horizon, cumulus
    // clouds with shaded bellies, white sun glare.
    var c = makeCanvas(1024, 512), ctx = c.getContext("2d");
    var gr = ctx.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0.00, "#1f5fb8");
    gr.addColorStop(0.20, "#3f80cf");
    gr.addColorStop(0.36, "#7fb0e2");
    gr.addColorStop(0.47, "#c8ddec");
    gr.addColorStop(0.50, "#e8eef0");
    gr.addColorStop(0.60, "#b8cedd");
    gr.addColorStop(1.00, "#7694ac");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 1024, 512);

    // sun glare, azimuth matching the directional light (over the bay)
    var sx = 600, sy = 150;
    var glow = ctx.createRadialGradient(sx, sy, 5, sx, sy, 200);
    glow.addColorStop(0, "rgba(255,255,248,0.98)");
    glow.addColorStop(0.12, "rgba(255,250,230,0.7)");
    glow.addColorStop(0.4, "rgba(255,245,220,0.22)");
    glow.addColorStop(1, "rgba(255,245,220,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 210, sy - 210, 420, 420);

    // cumulus: stacked puffs, flat shaded bottoms (like the reference bay photo)
    function cloud(cx, cy, scale) {
      var puffs = 6 + Math.floor(Math.random() * 5);
      for (var p = 0; p < puffs; p++) {
        var px = cx + (Math.random() - 0.5) * 120 * scale;
        var py = cy - Math.random() * 30 * scale;
        var pr = (16 + Math.random() * 26) * scale;
        var g2 = ctx.createRadialGradient(px, py - pr * 0.3, pr * 0.1, px, py, pr);
        g2.addColorStop(0, "rgba(255,255,255,0.95)");
        g2.addColorStop(0.7, "rgba(245,248,250,0.8)");
        g2.addColorStop(1, "rgba(235,240,245,0)");
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // shaded underside
      ctx.fillStyle = "rgba(150,165,185,0.4)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14 * scale, 70 * scale, 10 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var cl = 0; cl < 11; cl++) {
      cloud(Math.random() * 1024, 120 + Math.random() * 115, 0.6 + Math.random() * 1.0);
    }
    // thin haze band at the horizon
    ctx.fillStyle = "rgba(235,240,242,0.5)";
    ctx.fillRect(0, 240, 1024, 18);

    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* ---------------- build ---------------- */

  function build(scene, st) {
    var PH = LVS.Physics;
    PH.clear();
    // handles for LVS.WorldAssets, which swaps in scanned assets as they load
    var refs = st.worldRefs = { facades: [], acUnits: [], cityTrees: [], shopFronts: [] };
    scene.fog = new THREE.FogExp2(0xccdce8, 0.0012);   // thin enough to see the islands across the bay (js/03d-islands.js)

    var skyTex = buildSkyTexture();
    var skyGeo = new THREE.SphereGeometry(2900, 24, 16);
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    refs.sky = new THREE.Mesh(skyGeo, skyMat);
    scene.add(refs.sky);

    // PMREM environment for real sky reflections on glass and car paint
    if (st.renderer) {
      try {
        var pmrem = new THREE.PMREMGenerator(st.renderer);
        var envScene = new THREE.Scene();
        envScene.add(new THREE.Mesh(skyGeo.clone(), skyMat.clone()));
        var envRT = pmrem.fromScene(envScene, 0.04, 1, 500);
        scene.environment = envRT.texture;
        pmrem.dispose();
      } catch (e) { /* enhancement only */ }
    }

    // Tropical daylight: strong warm-white sun, blue sky fill
    refs.hemi = new THREE.HemisphereLight(0xbdd4ee, 0x8f8070, 0.85 * Math.PI);
    scene.add(refs.hemi);
    sun = new THREE.DirectionalLight(0xfff1d8, 1.55 * Math.PI);
    sun.position.set(55, 85, -35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 280;
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    sunTarget = new THREE.Object3D();
    scene.add(sunTarget);
    sun.target = sunTarget;

    // Base ground
    var baseGround = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 460),            // (stops at the shore, x = 52: swimmers in the bay aren't under it; west, at the rocks)
      new THREE.MeshStandardMaterial({ color: 0x6b655e, roughness: 1.0 })
    );
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(-53, -0.08, 0);
    baseGround.receiveShadow = true;
    scene.add(baseGround);
    refs.baseGround = baseGround;

    /* ----- road: 4 lanes + centre divider, zebra crossings, worn asphalt ----- */
    var road = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 420),
      new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.94 })
    );
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    scene.add(road);
    refs.road = road;

    // (Edit mode keys what you change by its place in the scene's list: empty stand-ins keep
    // everything after them where it was — js/11b-editor.js)
    function keepSlots(n) { for (var ks = 0; ks < n; ks++) { var ph = new THREE.Object3D(); ph.userData.noEdit = true; scene.add(ph); } }
    // lane lines, crossings and stop lines are painted into the road (js/03yd-bayfront.js): 43 pairs of dashes and a crossing lay here
    keepSlots(86 + 9 - 1);

    // the centre divider, broken at the crossings (every 40 m): what is solid of it
    var divMat = refs.divMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.9 });
    for (var dz = -188; dz <= 188; dz += 4) if (((dz % 40) + 40) % 40) keepSlots(1);
    for (var dr = -200; dr < 200; dr += 40) { var d0 = Math.max(-189.7, dr + 2.3), d1 = Math.min(189.7, dr + 37.7); if (d1 > d0) PH.addBox(0, (d0 + d1) / 2, 0.9, d1 - d0, null, 0.42); }      // low: you can jump it

    /* ----- footpaths (paver blocks) + kerbs ----- */
    var paver = refs.paverMat = new THREE.MeshStandardMaterial({ map: paverTexture(), roughness: 0.95 });
    var fpGeo = new THREE.BoxGeometry(6.5, 0.24, 420);
    [-12.3, 12.3].forEach(function (sx) {
      var fp = new THREE.Mesh(fpGeo, paver);
      fp.position.set(sx, 0.05, 0);
      fp.receiveShadow = true;
      scene.add(fp);
    });

    /* ----- west side: weathered Indian low-rises with shops ----- */
        var signDefs = [
      ["होटल सागर", "HOTEL SAGAR", "#1d3f8f", "#ffe9a8"],
      ["चाय स्टॉल", "TEA STALL", "#b02020", "#fff4e0"],
      ["मुंबई बाज़ार", "MUMBAI BAZAAR", "#0f7a4d", "#ffffff"],
      ["किराना स्टोर", "GENERAL STORE", "#c7441c", "#fff2cc"],
      ["मेडिकल", "MEDICAL & CHEMIST", "#15508c", "#ffffff"],
      ["ज्वेलर्स", "JEWELLERS", "#7a1f6e", "#ffd98a"]
    ];

    /* The seafront row: real buildings (js/03t-blocks.js) — a shop on the ground floor with its
       shutter up, a main door into the stair hall, a flat on every storey above (a door off the
       landing, a living room, a bedroom, a kitchen), glazed windows, stairs up to the roof terrace
       and a lift in each. (Each takes the place in the scene's list of the nine pieces the painted
       box was made of: Edit mode keys things by their place.) */
    var bi = 0, awnCols = [0x7a3a2e, 0x2f5478, 0x47604a];
    for (var bz = -180; bz <= 180; bz += 20) {
      var floors = 3 + (Math.abs(bz * 7) % 4);          // 3–6 floors over the shop
      var sd = signDefs[bi % signDefs.length];
      var blk = LVS.Blocks.make({ x: -24.5, z: bz, y: 0, w: 16, d: 13, floors: floors + 1, fh: 3.1, face: "+x", deco: bi, ground: "shop", shop: [sd[1], sd[2], sd[3]], awning: awnCols[bi % 3], seed: bi + 1, scene: false });
      scene.add(blk.group);
      keepSlots(8);
      bi++;
    }

    // (no stand-in tower blocks out past the city's west wall: they stood in the sea)
    keepSlots(14);

    /* ----- east side: promenade, sea wall, tetrapods, beach, sea ----- */
    var wallMat = refs.wallMat = new THREE.MeshStandardMaterial({ color: 0xa8a098, roughness: 0.9 });
    // low sea wall with gaps at crossings so people (not cars) reach the sand: 0.86 m, low enough to jump (a jump clears 1.36 m)
    for (var wz = -190; wz <= 190; wz += 4) if (Math.abs(((wz % 40) + 40) % 40) >= 3) keepSlots(1);
    for (var wr = -200; wr < 200; wr += 40) { var w0 = Math.max(-191.8, wr + 2.2), w1 = Math.min(191.8, wr + 37.8); if (w1 > w0) PH.addBox(15.8, (w0 + w1) / 2, 0.6, w1 - w0, "prop", 0.9); }
    // a tetrapod (Marine Drive!): four tapered concrete legs from a core (the World Studio places them too)
    TETGEO = (function () {
      var parts = [], dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
      dirs.forEach(function (d) {
        var leg = new THREE.CylinderGeometry(0.2, 0.36, 1.0, 12, 1, false); leg.translate(0, 0.5, 0);
        var cap = new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.translate(0, 1.0, 0);
        q.setFromUnitVectors(up, new THREE.Vector3(d[0], d[1], d[2]).normalize());
        [leg, cap].forEach(function (gg) { gg.applyQuaternion(q); parts.push(gg); });
      });
      parts.push(new THREE.SphereGeometry(0.42, 16, 10));
      var g = THREE.BufferGeometryUtils.mergeGeometries(parts.map(function (gg) { return gg.index ? gg.toNonIndexed() : gg; }));
      g.computeVertexNormals();
      return g;
    })();
    refs.tetMat = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.95 });
    var slots0 = scene.children.length;

    // past the city's west wall: a strip of path, then broken rock down into the sea
    if (LVS.Terrain && LVS.Terrain.rockGeo) {
      var rgs = [LVS.Terrain.rockGeo(101, { detail: 2 }), LVS.Terrain.rockGeo(202, { detail: 2 }), LVS.Terrain.rockGeo(303, { flat: true, detail: 2 })], rmat = LVS.Terrain.rockMat(0x8a8884);
      var rr3 = 5; function r3() { rr3 = (rr3 * 16807) % 2147483647; return rr3 / 2147483647; }
      var rims = rgs.map(function (g) { var im = new THREE.InstancedMesh(g, rmat, 260); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.userData.noEdit = true; scene.add(im); return im; });
      var rq = new THREE.Quaternion(), rm4 = new THREE.Matrix4(), ry = new THREE.Vector3(0, 1, 0);
      for (var rz = -214; rz <= 212; rz += 1.9) {
        for (var row = 0; row < 3; row++) {
          var im = rims[Math.floor(r3() * 3)]; if (im.count >= 260) continue;
          var rx = -158.5 - row * 2.6 - r3() * 1.4, rs = 1.1 + r3() * 1.1 - row * 0.1;
          rq.setFromAxisAngle(ry, r3() * 6.3);
          rm4.compose(new THREE.Vector3(rx, -0.25 - row * 0.55, rz + (r3() - 0.5) * 1.2), rq, new THREE.Vector3(rs, rs * (0.8 + r3() * 0.4), rs));
          im.setMatrixAt(im.count++, rm4);
        }
      }
      rims.forEach(function (im) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); });
    }
    keepSlots(48 - (scene.children.length - slots0));          // there were 48 tetrapods

    // the beach: sand that falls gently to a wandering waterline and on under the sea;
    // darker where the waves keep it wet
    var bgeo = new THREE.PlaneGeometry(58, 420, 87, 210);
    bgeo.rotateX(-Math.PI / 2); bgeo.translate(45, 0, 0);
    var bp = bgeo.attributes.position, bcol = new Float32Array(bp.count * 3);
    for (var bi2 = 0; bi2 < bp.count; bi2++) {
      var bx = bp.getX(bi2), bz = bp.getZ(bi2), by = beachY(bx, bz), dd = shoreX(bz) - bx;
      bp.setY(bi2, by);
      var wet = 1 - Math.max(0, Math.min(1, (dd - 0.5) / 5.5)), spec = 0.93 + 0.07 * Math.sin(bx * 1.7 + bz * 0.9) * Math.sin(bz * 2.3);
      var k = (1 - wet * 0.34) * spec;
      bcol[bi2 * 3] = k * (dd < 0 ? 0.8 : 1); bcol[bi2 * 3 + 1] = k * (dd < 0 ? 0.86 : 1); bcol[bi2 * 3 + 2] = k * (dd < 0 ? 0.84 : 1);
    }
    bgeo.setAttribute("color", new THREE.BufferAttribute(bcol, 3));
    bgeo.computeVertexNormals();
    var beach = new THREE.Mesh(bgeo, new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1.0, vertexColors: true }));
    beach.receiveShadow = true;
    scene.add(beach);
    refs.beach = beach;

    // turquoise-to-deep sea with vertex-coloured gradient and waves (its shallow edge is
    // see-through, so the waterline is wherever the seabed meets it: js/03f-water.js)
    var oceanGeo = new THREE.PlaneGeometry(178, 420, 70, 120);
    oceanGeo.rotateX(-Math.PI / 2);
    var opos = oceanGeo.attributes.position;
    var ocol = new Float32Array(opos.count * 3);
    var near = new THREE.Color(0x3fbfae), deep = new THREE.Color(0x155f86), mix = new THREE.Color();
    for (var vi = 0; vi < opos.count; vi++) {
      var t = Math.max(0, Math.min(1, (opos.getX(vi) + 85) / 110));
      mix.copy(near).lerp(deep, t);
      ocol[vi * 3] = mix.r; ocol[vi * 3 + 1] = mix.g; ocol[vi * 3 + 2] = mix.b;
    }
    oceanGeo.setAttribute("color", new THREE.BufferAttribute(ocol, 3));
    ocean = new THREE.Mesh(
      oceanGeo,
      new THREE.MeshPhongMaterial({
        vertexColors: true, specular: 0xbfdce8, shininess: 90, color: 0xffffff
      })
    );
    ocean.position.set(131, -0.1, 0);
    scene.add(ocean);
    refs.ocean = ocean;
    oceanBase = new Float32Array(opos.array);
    // the swell dies down in the shallows (it never lifts the sea over the sand)
    oceanAmp = new Float32Array(opos.count);
    for (var va = 0; va < opos.count; va++) { var wx = opos.getX(va) + 131, wz = opos.getZ(va); oceanAmp[va] = Math.max(0.08, Math.min(1, (wx - shoreX(wz)) / 28)); }

    // surf: broken white water lapping along the waterline, and a line of breakers further out
    var foamTex = (function () {
      var c = makeCanvas(64, 512), g = c.getContext("2d");
      g.clearRect(0, 0, 64, 512);
      var R = 7; function rr() { R = (R * 16807) % 2147483647; return R / 2147483647; }
      // lace: threads of froth that thin out seaward, with holes in it (repeats every 42 m, its edges fade)
      for (var f = 0; f < 1500; f++) {
        var fy = rr() * 512, wob = 30 + 13 * Math.sin(fy / 512 * 12.566) + 7 * Math.sin(fy / 512 * 43.98 + 1), sp = Math.pow(rr(), 1.8) * 34 * (rr() < 0.6 ? -1 : 0.5), fx = wob + sp, a = Math.max(0, Math.sin(Math.max(0, Math.min(1, fx / 64)) * Math.PI)) * (1 - Math.abs(sp) / 42);
        g.strokeStyle = "rgba(236,238,232," + (0.10 + 0.55 * a * rr()).toFixed(2) + ")"; g.lineWidth = 0.6 + rr() * 1.5; g.beginPath(); g.ellipse(fx, fy, 1 + rr() * 4, 2 + rr() * 9, rr() * 0.6, 0, 3 + rr() * 3.2); g.stroke();
      }
      var t2 = new THREE.CanvasTexture(c); t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(1, 10); t2.anisotropy = 4;
      return t2;
    })();
    function surfStrip(off, w, op) {
      var g = new THREE.PlaneGeometry(w, 420, 4, 210); g.rotateX(-Math.PI / 2);
      var P = g.attributes.position;
      for (var i = 0; i < P.count; i++) { P.setX(i, P.getX(i) + shoreX(P.getZ(i)) + off); P.setY(i, Math.max(-0.05, beachY(P.getX(i) - 0.7, P.getZ(i)) + 0.05)); }      // it lies on the wet sand, not in it
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }));
      m.renderOrder = 2; m.userData.noEdit = true;
      scene.add(m); return m;
    }
    ocean.userData.foam = surfStrip(0.6, 2.2, 0.75);
    ocean.userData.foam2 = surfStrip(5.5, 1.6, 0.4);
    ocean.userData.foam2.position.y = 0.05;

    // small boats drifting in the bay
    boats = [];
    for (var bt = 0; bt < 4; bt++) {
      var boat = LVS.Bayfront.boat(bt);
      boat.position.set(75 + bt * 22, 0, -120 + bt * 70);
      scene.add(boat);
      boats.push({ mesh: boat, spd: 1.2 + bt * 0.5, phase: bt * 2.0 });
    }

    /* ----- trees: palms on the sea side, leafy rain trees on the city side ----- */
    // (drawn by js/03yd-bayfront.js; here is where their trunks are)
    for (var pz = -176; pz <= 176; pz += 16) {
      keepSlots(1); PH.addCircle(10.2, pz, 0.3, "tree");
      var lz = pz + 8;
      if (lz <= 176) { keepSlots(1); PH.addCircle(-10.0, lz, 0.35, "tree"); }
    }

    /* ----- bus stop shelter on the east footpath (the street lamps stand along the walk: js/03yd-bayfront.js) ----- */
    keepSlots(9);
    var bs = LVS.Bayfront.shelter(); bs.position.set(12.6, 0.17, -22); scene.add(bs); PH.addBox(12.6, -22, 1.9, 6.6);

    /* ----- birds over the bay ----- */
    birds = [];
    var birdMat = new THREE.MeshBasicMaterial({ color: 0x2a2f36, side: THREE.DoubleSide });
    var birdGeo = new THREE.PlaneGeometry(0.9, 0.22, 2, 1);
    (function () {
      var p = birdGeo.attributes.position;
      for (var i = 0; i < p.count; i++) {
        if (Math.abs(p.getX(i)) > 0.2) p.setY(i, p.getY(i) + 0.18); // wing kink
      }
    })();
    for (var bd = 0; bd < 6; bd++) {
      var bird = new THREE.Mesh(birdGeo, birdMat);
      scene.add(bird);
      birds.push({ mesh: bird, r: 16 + bd * 5, h: 16 + (bd % 3) * 4, phase: bd * 1.3, cz: -60 + bd * 28 });
    }

    /* ----- the city's small bonus (st.rings): someone's dropped wallet on the walks ----- */
    st.rings = [];
    var wal = LVS.Bayfront.wallet();
    for (var rz = -140; rz <= 120; rz += 26) {
      var ring = new THREE.Mesh(wal.geo, wal.mat), side = (rz + 140) / 26 % 2;
      ring.position.set(side ? 13.6 : -13.9, 0.175, rz); ring.rotation.y = rz; ring.userData.noEdit = true;
      scene.add(ring);
      st.rings.push({ mesh: ring, active: true });
    }
    // the seafront's looks (in the place of a stand-in)
    LVS.Bayfront.build(scene, st, refs);

    // the city district west of the seafront (houses, shops, hospital, school...)
    if (LVS.City) LVS.City.build(scene, st);
  }

  /* ---------------- per-frame update ---------------- */

  function update(dt, st) {
    var px = st.player.inVehicle ? st.player.inVehicle.mesh.position.x : st.player.x;
    var pz = st.player.inVehicle ? st.player.inVehicle.mesh.position.z : st.player.z;

    if (sun && sunTarget) {
      sunTarget.position.set(px, 0, pz);
      sun.position.set(px + sunOff[0], sunOff[1], pz + sunOff[2]);
      sunTarget.updateMatrixWorld();
    }

    if (LVS.City) LVS.City.update(dt, st);
    if (st.worldRefs && st.worldRefs.sky) st.worldRefs.sky.position.set(px, 0, pz);

    // sea swell
    if (ocean && oceanBase) {
      var pos = ocean.geometry.attributes.position;
      var t = st.elapsed;
      for (var i = 0; i < pos.count; i++) {
        var ix = i * 3;
        var x0 = oceanBase[ix], z0 = oceanBase[ix + 2];
        pos.setY(i, (Math.sin(x0 * 0.10 + t * 1.0) * 0.18 + Math.sin(z0 * 0.06 + t * 0.65 + x0 * 0.03) * 0.15) * (oceanAmp ? oceanAmp[i] : 1));
      }
      pos.needsUpdate = true;
      ocean.geometry.computeVertexNormals();
      var foam = ocean.userData.foam, foam2 = ocean.userData.foam2;
      if (foam) {
        foam.position.x = Math.sin(t * 0.55) * 0.7;              // the wash runs up the sand and back
        foam.material.opacity = 0.55 + Math.sin(t * 0.55) * 0.2;
        if (foam.material.map) foam.material.map.offset.y = t * 0.004;
      }
      if (foam2) { foam2.position.x = Math.sin(t * 0.4 + 1.5) * 0.8; foam2.material.opacity = 0.3 + Math.sin(t * 0.4 + 1.5) * 0.12; }
      // scrolling wave ripples (normal map added by LVS.WorldAssets)
      var nm = ocean.material.normalMap;
      if (nm) { nm.offset.x = t * 0.011; nm.offset.y = t * 0.017; }
    }

    if (LVS.Bayfront) LVS.Bayfront.update(dt);
    if (LVS.SeaTraffic) LVS.SeaTraffic.update(dt);

    // birds circle over the bay, boats drift
    for (var b = 0; b < birds.length; b++) {
      var bo = birds[b];
      var a = st.elapsed * 0.35 + bo.phase;
      bo.mesh.position.set(40 + Math.cos(a) * bo.r, bo.h + Math.sin(st.elapsed * 2 + bo.phase) * 0.8, bo.cz + Math.sin(a) * bo.r);
      bo.mesh.rotation.z = Math.sin(st.elapsed * 9 + bo.phase) * 0.45; // wing flap
      bo.mesh.rotation.y = -a;
    }
    for (var bt = 0; bt < boats.length; bt++) {
      var btt = boats[bt];
      btt.mesh.position.z += btt.spd * dt * (bt % 2 === 0 ? 1 : -1);
      if (btt.mesh.position.z > 200) btt.mesh.position.z = -200;
      if (btt.mesh.position.z < -200) btt.mesh.position.z = 200;
      btt.mesh.position.y = Math.sin(st.elapsed * 1.3 + btt.phase) * 0.12;
      btt.mesh.rotation.x = Math.sin(st.elapsed * 1.1 + btt.phase) * 0.03;
    }

    // a wallet on the ground: you see it when you're near, and pick it up by walking over it
    for (var r0 = 0; r0 < st.rings.length; r0++) {
      var r = st.rings[r0];
      if (!r.active) continue;
      var dx = r.mesh.position.x - px, dz = r.mesh.position.z - pz, d2 = dx * dx + dz * dz;
      r.mesh.visible = d2 < 1600;
      if (d2 < 3.6) {
        r.active = false; r.mesh.visible = false;
        st.cash += 250;
        var cp = LVS.State.$("cash-pill"); if (cp) cp.textContent = "$" + st.cash.toLocaleString();
        LVS.Audio.ring();
        window.showToast("👛 You found ₹250");
        setTimeout((function (ringObj) { return function () { ringObj.active = true; }; })(r), 12000);
      }
    }
  }

  return { build: build, update: update, facadeTexture: facadeTexture, setSunOffset: setSunOffset, sun: function () { return sun; }, shoreX: shoreX, beachY: beachY, onBeach: onBeach, tetGeo: function () { return TETGEO; } };
})();
