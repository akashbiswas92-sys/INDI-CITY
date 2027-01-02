/* Wardrobe: modern outfits for the bundled hero, built from her own
   skinned body so every garment deforms with her.

   A garment is the body surface pushed out a little, cut by a smooth
   "inside" field (metres; > 0 = covered). The field is stored per vertex
   (aCut) and the fragment shader discards where it goes negative, so
   hems, necklines and crop lines are clean curves rather than jagged
   triangle edges. Fabric (denim twill, rib knit, fleece, lycra, satin,
   leather, suiting, canvas) and details (hems, stitching, seams, pockets,
   waistbands, laces, soles) are procedural in the shader, in the body's
   rest space, so they stick to the cloth while she moves. Skin that is
   fully covered is hidden, so nothing pokes through. */
LVS.Wardrobe = (function () {
  var FAB = { cotton: 0, rib: 1, denim: 2, fleece: 3, lycra: 4, satin: 5, leather: 6, suit: 7, canvas: 8 };
  var STYLE = { plain: 0, tee: 1, hoodie: 2, blazer: 3, jacket: 4, jeans: 5, cargo: 6, joggers: 7, shoes: 8, bra: 9, trousers: 10, skirt: 11 };
  function hex(c) { return typeof c === "string" ? parseInt(c.replace("#", ""), 16) : c; }

  /* Outfits: pieces drawn inside -> out. */
  var OUTFITS = [
    { name: "Street denim", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.28, hem: 0.62, fit: 0.010, color: 0xf2efe8, fabric: "rib" },
      { kind: "bottom", style: "jeans", waist: 0.9, leg: 1.0, fit: 0.014, flare: 0.02, color: 0x7d9cc4, color2: 0xc9973f, fabric: "denim" },
      { kind: "shoes", style: "sneaker", color: 0xf4f4f2, color2: 0xffffff }] },
    { name: "Hoodie & joggers", pieces: [
      { kind: "top", style: "hoodie", neck: "crew", sleeve: 1.02, hem: 0.02, fit: 0.042, color: 0x9ea3a8, fabric: "fleece" },
      { kind: "bottom", style: "joggers", waist: 0.6, leg: 0.97, fit: 0.024, cuff: true, color: 0x26282c, fabric: "fleece" },
      { kind: "shoes", style: "sneaker", color: 0xf4f4f2, color2: 0xe9e9e6 }] },
    { name: "Bikini", pieces: [
      { kind: "bikiniTop", color: 0xe0574a, fabric: "lycra" },
      { kind: "bikiniBottom", color: 0xe0574a, fabric: "lycra" }] },
    { name: "Athleisure", pieces: [
      { kind: "top", style: "bra", neck: "scoop", sleeve: -1, hem: 1.0, straps: 0.5, fit: 0.005, color: 0x16171b, fabric: "lycra" },
      { kind: "bottom", style: "plain", waist: 1.0, leg: 0.92, fit: 0.006, color: 0x5b3a5e, fabric: "lycra" },
      { kind: "shoes", style: "sneaker", color: 0x2a2c31, color2: 0xf0f0ee }] },
    { name: "Office chic", pieces: [
      { kind: "top", style: "plain", neck: "scoop", sleeve: -1, hem: 0.35, straps: 0.45, fit: 0.008, color: 0x1b1b1d, fabric: "satin" },
      { kind: "bottom", style: "trousers", waist: 0.85, leg: 1.0, fit: 0.02, flare: 0.07, color: 0x1e1f23, fabric: "suit" },
      { kind: "top", style: "blazer", neck: "v", vDepth: 0.30, sleeve: 0.98, hem: -0.05, fit: 0.034, color: 0xe6dccb, color2: 0x3a3127, fabric: "suit" },
      { kind: "shoes", style: "loafer", color: 0x141414, color2: 0x141414 }] },
    { name: "Slip dress", pieces: [
      { kind: "top", style: "plain", neck: "square", sleeve: -1, hem: 0.0, straps: 0.18, fit: 0.007, color: 0xc9a877, fabric: "satin" },
      { kind: "skirt", hem: -0.75, flare: 1.18, color: 0xc9a877, fabric: "satin" },
      { kind: "shoes", style: "sandal", color: 0x6b4a2e, color2: 0x6b4a2e }] },
    { name: "Y2K pleats", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.2, hem: 0.72, fit: 0.007, color: 0xf3b8cc, color2: 0xffffff, fabric: "rib", print: 1 },
      { kind: "skirt", hem: 0.45, flare: 1.28, pleats: 16, color: 0x2a3550, color2: 0x9aa7c7, fabric: "suit" },
      { kind: "shoes", style: "sneaker", color: 0xffffff, color2: 0xe8e2d8, chunky: true }] },
    { name: "Cargo", pieces: [
      { kind: "top", style: "plain", neck: "scoop", sleeve: -1, hem: 0.55, straps: 0.6, fit: 0.007, color: 0x121315, fabric: "rib" },
      { kind: "bottom", style: "cargo", waist: 0.5, leg: 1.0, fit: 0.03, flare: 0.03, color: 0x59603f, color2: 0x3c4129, fabric: "canvas" },
      { kind: "shoes", style: "boot", color: 0x1a1918, color2: 0x0d0d0d }] },
    { name: "Biker", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.25, hem: 0.3, fit: 0.009, color: 0xf2f0ec, fabric: "cotton", print: 2, color2: 0x1d2a44 },
      { kind: "bottom", style: "jeans", waist: 0.75, leg: 1.0, fit: 0.009, color: 0x2f3e5c, color2: 0xb88a3a, fabric: "denim" },
      { kind: "top", style: "jacket", neck: "v", vDepth: 0.16, sleeve: 1.0, hem: 0.12, fit: 0.03, color: 0x161616, color2: 0xb9bcc2, fabric: "leather" },
      { kind: "shoes", style: "boot", color: 0x161616, color2: 0x0b0b0b }] },
    { name: "Chiffon saree", pieces: [
      { kind: "saree", fabric: "chiffon", pattern: "border", pallu: "open", palluLen: "long", sleeve: "none", neck: "sweetheart", back: "keyhole", pleats: 7,
        color: 0x9fd3ea, color2: 0xdfe3ea, color3: 0x24476e, motif: "buti" },      // 🥻 its blouse: deep blue satin, silver buti and piping
      { kind: "shoes", style: "sandal", color: 0xd9d4cc, color2: 0xd9d4cc }] },
    { name: "Backless saree", pieces: [
      { kind: "saree", fabric: "silk", pattern: "buti", pallu: "open", palluLen: "knee", sleeve: "none", neck: "round", back: "backless", pleats: 7,
        color: 0xe2641c, color2: 0x1f7a3c, color3: 0xf1e4c8 },
      { kind: "shoes", style: "sandal", color: 0xc9973f, color2: 0xc9973f }] },

    /* Zia's own wardrobe (who: "zia"): young, bright, casual */
    { name: "Campus", who: "zia", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.22, hem: 0.7, fit: 0.008, color: 0xc9b6e4, color2: 0xffffff, fabric: "rib", print: 1, backDrop: 0.11 },     // (cropped at the front only: longer over her back)
      { kind: "bottom", style: "joggers", waist: 0.7, leg: 0.96, fit: 0.02, cuff: true, color: 0x8fa58a, fabric: "fleece", backRise: 0.1 },
      { kind: "shoes", style: "sneaker", color: 0xffffff, color2: 0xd9d4ec, chunky: true }] },
    { name: "Sunny skirt", who: "zia", pieces: [
      { kind: "top", style: "plain", neck: "scoop", sleeve: -1, hem: 0.62, straps: 0.42, fit: 0.007, color: 0xf6d24a, fabric: "rib" },
      { kind: "skirt", hem: 0.3, flare: 1.16, color: 0x6f8fbf, fabric: "denim" },
      { kind: "shoes", style: "sandal", color: 0xd8b48a, color2: 0xd8b48a }] },
    { name: "Gym crop", who: "zia", pieces: [
      { kind: "top", style: "hoodie", neck: "crew", sleeve: 1.0, hem: 0.55, fit: 0.03, color: 0xf2a2bd, fabric: "fleece" },
      { kind: "bottom", style: "plain", waist: 1.0, leg: 0.9, fit: 0.006, color: 0x232329, fabric: "lycra" },
      { kind: "shoes", style: "sneaker", color: 0xf4f4f2, color2: 0xf2a2bd }] },
    { name: "Sundress", who: "zia", pieces: [
      { kind: "top", style: "plain", neck: "square", sleeve: -1, hem: 0.0, straps: 0.3, fit: 0.008, color: 0xf3a65a, fabric: "cotton" },
      { kind: "skirt", hem: -0.45, flare: 1.24, color: 0xf3a65a, fabric: "cotton" },
      { kind: "shoes", style: "sandal", color: 0xa8703f, color2: 0xa8703f }] },
    { name: "Mom jeans", who: "zia", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.26, hem: 0.5, fit: 0.012, color: 0x2e4a7d, color2: 0xf6d24a, fabric: "cotton", print: 2 },
      { kind: "bottom", style: "jeans", waist: 1.0, leg: 0.93, fit: 0.02, flare: 0.04, color: 0xa9c1dd, color2: 0xc9973f, fabric: "denim" },
      { kind: "shoes", style: "sneaker", color: 0xe94e3c, color2: 0xffffff }] },
    { name: "Swim (teal)", who: "zia", pieces: [
      { kind: "bikiniTop", color: 0x1fa6a0, fabric: "lycra" },
      { kind: "bikiniBottom", color: 0x1fa6a0, fabric: "lycra" }] },

    /* Ria's own wardrobe (who: "ria"): taller, polished, grown-up */
    { name: "Linen day", who: "ria", pieces: [
      { kind: "top", style: "tee", neck: "v", vDepth: 0.18, sleeve: 0.95, hem: 0.12, fit: 0.024, color: 0xf1ebdf, fabric: "cotton" },
      { kind: "bottom", style: "trousers", waist: 0.95, leg: 1.0, fit: 0.026, flare: 0.08, color: 0xc4ae8c, fabric: "canvas" },
      { kind: "shoes", style: "sandal", color: 0x5a3b26, color2: 0x5a3b26 }] },
    { name: "Power suit", who: "ria", pieces: [
      { kind: "top", style: "plain", neck: "scoop", sleeve: -1, hem: 0.3, straps: 0.5, fit: 0.007, color: 0xf7f5f0, fabric: "satin" },
      { kind: "bottom", style: "trousers", waist: 0.9, leg: 1.0, fit: 0.02, flare: 0.05, color: 0x1d2a44, fabric: "suit" },
      { kind: "top", style: "blazer", neck: "v", vDepth: 0.32, sleeve: 0.98, hem: -0.08, fit: 0.034, color: 0x1d2a44, color2: 0x0f1626, fabric: "suit" },
      { kind: "shoes", style: "loafer", color: 0x3b1f1a, color2: 0x3b1f1a }] },
    { name: "Evening black", who: "ria", pieces: [
      { kind: "top", style: "plain", neck: "v", vDepth: 0.22, sleeve: -1, hem: 0.0, straps: 0.14, fit: 0.006, color: 0x101012, fabric: "satin" },
      { kind: "skirt", hem: -0.92, flare: 1.08, color: 0x101012, fabric: "satin" },
      { kind: "shoes", style: "sandal", color: 0x101012, color2: 0x101012 }] },
    { name: "Weekend", who: "ria", pieces: [
      { kind: "top", style: "tee", neck: "scoop", sleeve: 0.3, hem: 0.4, fit: 0.01, color: 0x8a2433, fabric: "rib" },
      { kind: "bottom", style: "jeans", waist: 0.85, leg: 1.0, fit: 0.01, color: 0x3d4a63, color2: 0xb88a3a, fabric: "denim" },
      { kind: "shoes", style: "boot", color: 0x5a3824, color2: 0x2a1a10 }] },
    { name: "Wrap midi", who: "ria", pieces: [
      { kind: "top", style: "plain", neck: "v", vDepth: 0.26, sleeve: 0.55, hem: 0.0, fit: 0.012, color: 0x2f6b4f, fabric: "satin" },
      { kind: "skirt", hem: -0.6, flare: 1.14, color: 0x2f6b4f, fabric: "satin" },
      { kind: "shoes", style: "sandal", color: 0xc9a877, color2: 0xc9a877 }] },
    { name: "Swim (black)", who: "ria", pieces: [
      { kind: "bikiniTop", color: 0x141416, fabric: "lycra" },
      { kind: "bikiniBottom", color: 0x141416, fabric: "lycra" }] },

    /* Anya's own wardrobe (who: "anya") */
    /* 🥻 sarees: blouse, wrap, front pleats and pallu, draped on her (js/05i-saree.js) */
    { name: "Silk saree", who: "anya", pieces: [
      { kind: "saree", fabric: "silk", pattern: "buti", pallu: "pleated", palluLen: "knee", sleeve: "short", neck: "round", back: "closed", pleats: 7,
        color: 0xa3123a, color2: 0xd4a541, color3: 0xc9973f },
      { kind: "shoes", style: "sandal", color: 0xc9973f, color2: 0xc9973f }] },
    { name: "Cotton saree", who: "anya", pieces: [
      { kind: "saree", fabric: "cotton", pattern: "border", pallu: "pleated", palluLen: "knee", sleeve: "elbow", neck: "round", back: "closed", pleats: 6,
        color: 0x2f6fae, color2: 0xf2e6c8, color3: 0x1f3b6e },
      { kind: "shoes", style: "sandal", color: 0x6b4a2e, color2: 0x6b4a2e }] },
    { name: "Kurti & palazzo", who: "anya", pieces: [
      { kind: "top", style: "tee", neck: "v", vDepth: 0.14, sleeve: 0.6, hem: -0.25, fit: 0.02, color: 0xb8325a, color2: 0xe8c36a, fabric: "cotton", print: 1 },
      { kind: "bottom", style: "trousers", waist: 0.9, leg: 1.0, fit: 0.035, flare: 0.16, color: 0xf1e6cf, fabric: "cotton" },
      { kind: "shoes", style: "sandal", color: 0xc9973f, color2: 0xc9973f }] },
    { name: "Denim & white", who: "anya", pieces: [
      { kind: "top", style: "tee", neck: "scoop", sleeve: 0.25, hem: 0.4, fit: 0.01, color: 0xfbfaf6, fabric: "cotton" },
      { kind: "bottom", style: "jeans", waist: 0.9, leg: 1.0, fit: 0.012, flare: 0.03, color: 0x4a6a9a, color2: 0xc9973f, fabric: "denim" },
      { kind: "top", style: "jacket", neck: "v", vDepth: 0.2, sleeve: 1.0, hem: 0.45, fit: 0.03, color: 0x6f8fbf, color2: 0xc9c2b4, fabric: "denim" },
      { kind: "shoes", style: "sneaker", color: 0xffffff, color2: 0xe6e2da }] },
    { name: "Silk maxi", who: "anya", pieces: [
      { kind: "top", style: "plain", neck: "square", sleeve: -1, hem: 0.0, straps: 0.22, fit: 0.007, color: 0x7a2a6e, fabric: "satin" },
      { kind: "skirt", hem: -0.95, flare: 1.12, color: 0x7a2a6e, fabric: "satin" },
      { kind: "shoes", style: "sandal", color: 0xc9a877, color2: 0xc9a877 }] },
    { name: "Studio fit", who: "anya", pieces: [
      { kind: "top", style: "bra", neck: "scoop", sleeve: -1, hem: 1.0, straps: 0.5, fit: 0.005, color: 0x2c6e6a, fabric: "lycra" },
      { kind: "bottom", style: "plain", waist: 1.0, leg: 0.92, fit: 0.006, color: 0x1f2a2a, fabric: "lycra" },
      { kind: "shoes", style: "sneaker", color: 0x2c6e6a, color2: 0xf0f0ee }] },
    { name: "Burgundy sequins", who: "anya", pieces: [
      { kind: "glb", src: "assets/clothes/burgundy_outfit.glb", part: "garment", color: 0x8c1d2c, tint: 0x86525c, sequins: 1 },
      { kind: "glb", src: "assets/clothes/red_laceup_heels.glb", part: "shoes", color: 0xc01020 }] },     // open lace-ups, the straps wrapped up her calves
    { name: "Burgundy sequins (pumps)", who: "anya", pieces: [
      { kind: "glb", src: "assets/clothes/burgundy_outfit.glb", part: "garment", color: 0x8c1d2c, tint: 0x86525c, sequins: 1 },
      { kind: "glb", src: "assets/clothes/burgundy_heels.glb", part: "shoes", color: 0x7a1424, lenK: 1.3, toeBox: true, tint: 0xd8c0c4, sequins: 1 }] },   // closed pointed pumps
    { name: "Swim (coral)", who: "anya", pieces: [
      { kind: "bikiniTop", color: 0xf07a5f, fabric: "lycra" },
      { kind: "bikiniBottom", color: 0xf07a5f, fabric: "lycra" }] },

    /* the Male's own wardrobe (who: "male", 👥 Cast): a man's everyday clothes, as the city's men wear */
    { name: "Shirt & trousers", who: "male", pieces: [
      { kind: "top", style: "tee", neck: "v", vDepth: 0.08, sleeve: 0.95, hem: -0.18, fit: 0.016, color: 0x9cc3e4, fabric: "cotton" },
      { kind: "bottom", style: "trousers", waist: 0.8, leg: 1.0, fit: 0.024, flare: 0.02, color: 0x2b2e35, fabric: "suit" },
      { kind: "shoes", style: "loafer", color: 0x1c1712, color2: 0x1c1712 }] },
    { name: "T-shirt & jeans", who: "male", pieces: [
      { kind: "top", style: "tee", neck: "crew", sleeve: 0.3, hem: -0.05, fit: 0.014, color: 0x2a3550, color2: 0xf6d24a, fabric: "cotton", print: 1 },
      { kind: "bottom", style: "jeans", waist: 0.8, leg: 1.0, fit: 0.018, color: 0x3d4a63, color2: 0xb88a3a, fabric: "denim" },
      { kind: "shoes", style: "sneaker", color: 0xf0f0ee, color2: 0xe0e0dc }] },
    { name: "Kurta pyjama", who: "male", pieces: [
      { kind: "top", style: "tee", neck: "v", vDepth: 0.13, sleeve: 0.92, hem: -0.95, fit: 0.03, color: 0xefe2c4, color2: 0xb48a3c, fabric: "cotton", print: 0 },
      { kind: "bottom", style: "trousers", waist: 0.8, leg: 0.97, fit: 0.03, color: 0xf4f0e6, fabric: "cotton" },
      { kind: "shoes", style: "sandal", color: 0x5a3b26, color2: 0x5a3b26 }] },
    { name: "Hoodie & joggers", who: "male", pieces: [
      { kind: "top", style: "hoodie", neck: "crew", sleeve: 1.02, hem: 0.02, fit: 0.042, color: 0x3a4a5c, fabric: "fleece" },
      { kind: "bottom", style: "joggers", waist: 0.6, leg: 0.97, fit: 0.024, cuff: true, color: 0x26282c, fabric: "fleece" },
      { kind: "shoes", style: "sneaker", color: 0xf4f4f2, color2: 0xe9e9e6 }] }
  ];

  /* ------------------------------------------------------------ body map */
  /* Which mesh is the body. A loaded model often has several skinned meshes:
     the body (sometimes split by material into torso, arms, legs …), hair,
     eyes, lashes, teeth. "Skin" (the game's own bodies) wins as before; else
     the body is the mesh whose skin weights span the trunk, the arms AND the
     legs. (The biggest mesh was taken before: a loaded woman's long hair has
     more vertices than her body, so the outfit was built on her hair — a
     ragged white "top" round the chest, a strip of "jeans" at the hair tips,
     her body bare — and the foot grounding measured her hair tips.) */
  var NOT_BODY = /hair|strand|\bbun|pony|braid|fringe|bangs|plait|wig|eye|lash|brow|teeth|tooth|tongue|nail|cornea|iris|pupil|\bgum|cloth|shirt|pant|jean|skirt|dress|shoe|boot|sock|\bhat\b|\bcap\b|glass/i;
  var REGS = new WeakMap();
  function mnameOf(o) { return (o.name || "") + " " + ((o.userData && o.userData.meshName) || "") + " " + [].concat(o.material || []).map(function (m) { return (m && m.name) || ""; }).join(" "); }
  function coreBone(g, b) { var bcm = g.userData && g.userData.boneCore; return bcm && bcm[b] !== undefined ? bcm[b] : (LVS.AutoRigger && LVS.AutoRigger.coreOf ? LVS.AutoRigger.coreOf(b) : b); }
  // vertices per region by their main bone: trunk (hips, spine), head, arms, legs (once per skin)
  function regionsOf(o) {
    var g = o.geometry, si = g && g.attributes.skinIndex, sw = g && g.attributes.skinWeight;
    if (!si || !sw) return null;
    var R = REGS.get(si); if (R) return R;
    R = { n: si.count, trunk: 0, head: 0, arm: 0, leg: 0 };
    for (var i = 0; i < si.count; i++) {
      var best = 0, bw = -1;
      for (var k = 0; k < 4; k++) { var w = sw.getComponent(i, k); if (w > bw) { bw = w; best = Math.round(si.getComponent(i, k)); } }
      var c = coreBone(g, best);
      if (c === 2) R.head++; else if (c >= 3 && c <= 8) R.arm++; else if (c >= 9 && c <= 12) R.leg++; else if (c <= 1) R.trunk++;
    }
    REGS.set(si, R);
    return R;
  }
  function minReg(R) { return Math.max(30, R.n * 0.02); }
  function bodyScore(o) {
    var R = regionsOf(o); if (!R || !R.n) return 0;
    var m = minReg(R), s = R.trunk + R.arm + R.leg + 1;
    if (R.leg < m) s *= 0.15; if (R.arm < m) s *= 0.4; if (R.trunk < m) s *= 0.4;
    if (NOT_BODY.test(mnameOf(o))) s *= 0.05;
    return s;
  }
  function skinMeshes(rig) {
    var out = [];
    rig.root.traverse(function (o) {
      if (!o.isSkinnedMesh || o.userData.isCloth || o.userData.mpart || o.userData.hairItem || o.userData.isWeightOverlay) return;
      if (!o.geometry || !o.geometry.attributes.position) return;
      out.push(o);
    });
    return out;
  }
  /* 📱 a piece of a body split by shape-key reach (a phone file, assets/people/n6/phone: its material is a copy of
     "Skin" with userData.lvsPiece): never the body itself, always part of it (dressSource below) */
  function isPiece(o) { var m = o && o.material; m = Array.isArray(m) ? m[0] : m; return !!(m && m.userData && m.userData.lvsPiece); }
  function bodyOf(rig) {
    var body = null, bs = -1, skin = null;
    skinMeshes(rig).forEach(function (o) {
      if (isPiece(o)) return;
      if (!skin && o.material && o.material.name === "Skin") { var R = regionsOf(o); if (!R || R.leg >= minReg(R)) skin = o; }
      var s = bodyScore(o);
      if (s > bs || (s === bs && body && o.geometry.attributes.position.count > body.geometry.attributes.position.count)) { bs = s; body = o; }
    });
    return skin || body;
  }

  /* The surface the clothes are made from (js/05d-glbcloth.js fits to it too): the body, or, when
     the body is split into several meshes (torso, arms, legs by material, as many exported models
     are), one merged copy of those parts, made once per set of parts. It is never drawn: what it
     hides under the clothes goes back to each part (spreadHide). Other skin pieces that touch the
     body (a separate face, anatomy pieces, …) are its satellites: hidden where the skin they lie on
     is hidden, so nothing pokes through. Hair, eyes, teeth, lashes and the like are never hidden. */
  function dressSource(rig, body) {
    var R0 = regionsOf(body);
    // 📱 a body in pieces: what it covers is what all its pieces cover (else a satellite such as the groin would join the body)
    if (R0) skinMeshes(rig).forEach(function (o) { if (o === body || o.skeleton !== body.skeleton || !isPiece(o)) return; var R = regionsOf(o); if (!R) return;
      if (R0 === regionsOf(body)) R0 = Object.assign({}, R0); ["n", "trunk", "head", "arm", "leg"].forEach(function (k) { R0[k] += R[k]; }); });
    var m0 = R0 ? minReg(R0) : 0, need = R0 ? { trunk: R0.trunk < m0, arm: R0.arm < m0, leg: R0.leg < m0 } : {};
    var parts = [body], sats = [];
    skinMeshes(rig).forEach(function (o) {
      if (o !== body && o.skeleton === body.skeleton && isPiece(o)) { parts.push(o); return; }     // 📱 the body's own pieces: one body
      if (o === body || o.skeleton !== body.skeleton || NOT_BODY.test(mnameOf(o))) return;
      var R = regionsOf(o); if (!R) return;
      // hair under a plain name: on the head bone, or cut-out strands (alpha mask) — never hidden
      if (R.head > R.n * 0.3 || [].concat(o.material || []).some(function (mt) { return mt && mt.alphaTest > 0; })) return;
      var m = minReg(R);
      if ((need.leg && R.leg >= m) || (need.arm && R.arm >= m) || (need.trunk && R.trunk >= m)) parts.push(o); else sats.push(o);
    });
    var D = { body: body, src: body, parts: null, sats: sats };
    if (parts.length < 2) return D;
    var key = parts.map(function (o) { return o.geometry.uuid; }).join("|");
    if (rig._dressProxy && rig._dressProxy.key === key) { D.src = rig._dressProxy.mesh; D.parts = rig._dressProxy.parts; return D; }
    var tot = 0, ti = 0; parts.forEach(function (o) { tot += o.geometry.attributes.position.count; ti += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
    var P = new Float32Array(tot * 3), N = new Float32Array(tot * 3), SI = new Float32Array(tot * 4), SW = new Float32Array(tot * 4), I = new Uint32Array(ti);
    // (bindMatrixInverse follows the mesh round the world in three's "attached" mode: the inverse of bindMatrix is the bind space)
    var inv = new THREE.Matrix4().copy(body.bindMatrix).invert(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), off = 0, io = 0, list = [];
    parts.forEach(function (o) {
      var g = o.geometry, pos = g.attributes.position, n = pos.count;
      if (!g.attributes.normal) g.computeVertexNormals();
      var M = new THREE.Matrix4().multiplyMatrices(inv, o.bindMatrix); nm.getNormalMatrix(M);
      var si = g.attributes.skinIndex, sw = g.attributes.skinWeight, nr = g.attributes.normal;
      for (var i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M); P[(off + i) * 3] = v.x; P[(off + i) * 3 + 1] = v.y; P[(off + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); N[(off + i) * 3] = v.x; N[(off + i) * 3 + 1] = v.y; N[(off + i) * 3 + 2] = v.z;
        for (var k = 0; k < 4; k++) { SI[(off + i) * 4 + k] = si.getComponent(i, k); SW[(off + i) * 4 + k] = sw.getComponent(i, k); }
      }
      if (g.index) for (var t = 0; t < g.index.count; t++) I[io++] = g.index.getX(t) + off;
      else for (var t2 = 0; t2 < n; t2++) I[io++] = t2 + off;
      list.push({ m: o, off: off, n: n });
      off += n;
    });
    var mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.BufferAttribute(P, 3)); mg.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    mg.setAttribute("skinIndex", new THREE.BufferAttribute(SI, 4)); mg.setAttribute("skinWeight", new THREE.BufferAttribute(SW, 4));
    mg.setIndex(new THREE.BufferAttribute(I, 1));
    mg.userData = { boneCore: body.geometry.userData && body.geometry.userData.boneCore };
    var px = new THREE.SkinnedMesh(mg, body.material);
    px.skeleton = body.skeleton; px.bindMatrix.copy(body.bindMatrix); px.bindMatrixInverse.copy(inv);
    px.parent = body.parent;          // (not in the scene: only so clothes made from it go where the body is)
    px.userData.dressProxy = true;
    if (rig._dressProxy) rig._dressProxy.mesh.geometry.dispose();
    rig._dressProxy = { key: key, mesh: px, parts: list };
    D.src = px; D.parts = list;
    return D;
  }
  // per satellite vertex: the body-surface vertex it lies on (within 2.5 cm), or -1; null if it
  // mostly stands off the skin (hair, a hat …). Once per satellite and body surface.
  var SATS = new WeakMap(), GRIDS = new WeakMap();
  function bodyGrid(src) {
    var g = src.geometry, G = GRIDS.get(g); if (G) return G;
    var P = g.attributes.position, cell = 0.025, map = new Map();
    for (var i = 0; i < P.count; i++) {
      var k = Math.floor(P.getX(i) / cell) * 73856093 ^ Math.floor(P.getY(i) / cell) * 19349663 ^ Math.floor(P.getZ(i) / cell) * 83492791;
      var L = map.get(k); if (L) L.push(i); else map.set(k, [i]);
    }
    G = { cell: cell, map: map, P: P }; GRIDS.set(g, G);
    return G;
  }
  function satMap(src, o) {
    var g = o.geometry, c = SATS.get(g);
    if (c && c.src === src.geometry) return c.map;
    var G = bodyGrid(src), P = G.P, pos = g.attributes.position, n = pos.count, out = new Int32Array(n).fill(-1), v = new THREE.Vector3(), dists = [];
    var M = new THREE.Matrix4().copy(src.bindMatrix).invert().multiply(o.bindMatrix);
    for (var i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M);
      var cx = Math.floor(v.x / G.cell), cy = Math.floor(v.y / G.cell), cz = Math.floor(v.z / G.cell), bd = 0.025 * 0.025, bi = -1;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) for (var oz = -1; oz <= 1; oz++) {
        var L = G.map.get((cx + ox) * 73856093 ^ (cy + oy) * 19349663 ^ (cz + oz) * 83492791); if (!L) continue;
        for (var l = 0; l < L.length; l++) { var q = L[l], dx = v.x - P.getX(q), dy = v.y - P.getY(q), dz = v.z - P.getZ(q), d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = q; } }
      }
      out[i] = bi; if (i % 7 === 0) dists.push(bi < 0 ? 1 : Math.sqrt(bd));
    }
    dists.sort(function (a, b) { return a - b; });
    var map = dists.length && dists[dists.length >> 1] < 0.012 ? out : insertOf(src, o, M);
    SATS.set(g, { src: src.geometry, map: map });
    return map;
  }
  /* a piece that fills a gap in her skin (anatomy made as its own mesh, the body open under it) is
     too far from the surface to follow it vertex by vertex: it goes with the skin round its rim,
     hidden when (nearly) all of that is. Small, on the hips / legs / trunk, never on the head. */
  function insertOf(src, o, M) {
    var R = regionsOf(o); if (!R || R.head > R.n * 0.05 || R.arm > R.n * 0.05 || R.trunk + R.leg < R.n * 0.4) return null;   // (some of it may hang on its own bones, a "Pelvis")
    var pos = o.geometry.attributes.position, bb = new THREE.Box3(), v = new THREE.Vector3(), i;
    for (i = 0; i < pos.count; i++) bb.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(M));
    if (bb.isEmpty() || bb.getSize(v).length() > 0.35) return null;
    var G = bodyGrid(src), P = G.P, near = [], miss = 0, step = Math.max(1, Math.floor(pos.count / 600));
    for (i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M);
      var cx = Math.floor(v.x / G.cell), cy = Math.floor(v.y / G.cell), cz = Math.floor(v.z / G.cell), bd = 0.1 * 0.1, bi = -1;
      for (var ox = -4; ox <= 4; ox++) for (var oy = -4; oy <= 4; oy++) for (var oz = -4; oz <= 4; oz++) {
        var L = G.map.get((cx + ox) * 73856093 ^ (cy + oy) * 19349663 ^ (cz + oz) * 83492791); if (!L) continue;
        for (var l = 0; l < L.length; l++) { var q = L[l], dx = v.x - P.getX(q), dy = v.y - P.getY(q), dz = v.z - P.getZ(q), d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = q; } }
      }
      if (bi < 0) miss++; else near.push(bi);
    }
    // (its inner parts can lie deeper than 10 cm: most of it must be near her skin)
    return near.length >= 20 && miss <= (near.length + miss) * 0.4 ? { rim: new Int32Array(near) } : null;
  }
  function setHide(o, arr) {
    var g = o.geometry, n = g.attributes.position.count, any = false;
    for (var i = 0; i < n && !any; i++) if (arr[i] > 0.5) any = true;
    if (!any && !g.attributes.aHide) return;
    if (!g.attributes.aHide) g.setAttribute("aHide", new THREE.BufferAttribute(new Float32Array(n), 1));
    g.attributes.aHide.array.set(arr.subarray ? arr.subarray(0, n) : arr); g.attributes.aHide.needsUpdate = true;
    if (any) patchBodyMaterial(o);
  }
  // what the clothes hide on the dressing surface, onto the parts and satellites as drawn
  function spreadHide(D) {
    var h = D.src.geometry.attributes.aHide; if (!h) return;
    if (D.parts) D.parts.forEach(function (e) { if (e.m.geometry.attributes.position.count === e.n) setHide(e.m, h.array.subarray(e.off, e.off + e.n)); });
    D.sats.forEach(function (o) {
      var map = satMap(D.src, o), n = o.geometry.attributes.position.count, arr = new Float32Array(n);
      if (map && map.rim) { var hid = 0; for (var k = 0; k < map.rim.length; k++) if (h.array[map.rim[k]] > 0.5) hid++; if (hid >= map.rim.length * 0.9) arr.fill(1); }
      else if (map) for (var i = 0; i < n; i++) arr[i] = map[i] >= 0 && h.array[map[i]] > 0.5 ? 1 : 0;
      setHide(o, arr);
    });
  }

  function segParam(p, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], l2 = vx * vx + vy * vy + vz * vz || 1e-6;
    var t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy + (p[2] - a[2]) * vz) / l2;
    var tc = Math.max(0, Math.min(1, t));
    var dx = p[0] - (a[0] + vx * tc), dy = p[1] - (a[1] + vy * tc), dz = p[2] - (a[2] + vz * tc);
    return { t: t, d: Math.sqrt(dx * dx + dy * dy + dz * dz), len: Math.sqrt(l2) };
  }

  /* Per-vertex body map: region (0 torso/neck, 1 arm, 2 leg, 3 head,
     4 hand, 5 foot), distance along the limb in metres, and landmarks. */
  function mapBody(body, j) {
    var g = body.geometry, pos = g.attributes.position, n = pos.count;
    if (g.userData && g.userData._lvsMap && g.userData._lvsMap.n === n) return g.userData._lvsMap;
    var si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    var reg = new Uint8Array(n), along = new Float32Array(n), side = new Int8Array(n);
    var p = [0, 0, 0];
    var thighL = [j.shL[0] * 0.52, j.hips[1], j.hips[2]], thighR = [j.shR[0] * 0.52, j.hips[1], j.hips[2]];
    var armL1 = segParam(j.elbL, j.shL, j.elbL).len, armR1 = segParam(j.elbR, j.shR, j.elbR).len;
    var legL1 = segParam(j.knL, thighL, j.knL).len, legR1 = segParam(j.knR, thighR, j.knR).len;
    var armLen = (armL1 + segParam(j.wrsL, j.elbL, j.wrsL).len + armR1 + segParam(j.wrsR, j.elbR, j.wrsR).len) / 2;
    var legLen = (legL1 + segParam(j.ankL, j.knL, j.ankL).len + legR1 + segParam(j.ankR, j.knR, j.ankR).len) / 2;
    var minY = 1e9;
    for (var i = 0; i < n; i++) {
      p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
      if (p[1] < minY) minY = p[1];
      var best = 0, bw = -1;
      for (var k = 0; k < 4; k++) {
        var w = sw.getComponent ? sw.getComponent(i, k) : sw.array[i * 4 + k];
        if (w > bw) { bw = w; best = Math.round(si.array[i * 4 + k]); }
      }
      side[i] = p[0] >= 0 ? 1 : -1;
      var bcm = g.userData && g.userData.boneCore;
      best = bcm && bcm[best] !== undefined ? bcm[best] : LVS.AutoRigger.coreOf(best);   // hand/finger/foot/toe bones count as their limb
      if (best === 2) { reg[i] = 3; continue; }
      if (best === 4 || best === 5 || best === 7 || best === 8) {
        var L = best <= 5;
        var sh = L ? j.shL : j.shR, el = L ? j.elbL : j.elbR, wr = L ? j.wrsL : j.wrsR, l1 = L ? armL1 : armR1;
        var a = segParam(p, sh, el), b = segParam(p, el, wr);
        var s = (a.d <= b.d) ? Math.max(0, a.t) * a.len : l1 + Math.max(0, b.t) * b.len;
        if (b.t > 1.0 && b.d >= a.d * 0 && a.t > 1) s = l1 + b.t * b.len;
        along[i] = s; reg[i] = s > armLen * 1.03 ? 4 : 1; side[i] = L ? 1 : -1;
        continue;
      }
      if (best >= 9 && best <= 12) {
        var LL = best <= 10;
        var hp = LL ? thighL : thighR, kn = LL ? j.knL : j.knR, an = LL ? j.ankL : j.ankR, m1 = LL ? legL1 : legR1;
        var c = segParam(p, hp, kn), d = segParam(p, kn, an);
        var s2 = (c.d <= d.d && c.t < 1.05) ? Math.max(0, c.t) * c.len : m1 + Math.max(0, d.t) * d.len;
        along[i] = s2; side[i] = LL ? 1 : -1;
        reg[i] = (p[1] < an[1] + 0.02) ? 5 : 2;
        continue;
      }
      reg[i] = 0;
    }
    // breast apex per side, crotch, hip half-width
    var apex = { 1: null, "-1": null }, crotchY = j.hips[1], hipHalf = 0.15, waistHalf = 0.12;
    // search the chest band only (56–82% of the way from hips to neck, off
    // the midline): on slim scans the stomach sticks out as far as the bust,
    // and the bikini top / necklines were placed at the stomach
    var tH = j.neck[1] - j.hips[1], bLo = j.hips[1] + Math.max(0.22, 0.56 * tH), bHi = Math.min(j.neck[1] - 0.08, j.hips[1] + 0.82 * tH);
    // the breastbone line (front of the midline) per 1 cm band: the bust is
    // the point standing furthest out from it, which also copes with scans
    // that lean forward
    var NB = 64, mid = new Float32Array(NB).fill(-1e9), bW = (bHi - bLo) / NB;
    for (var q0 = 0; q0 < n; q0++) {
      if (reg[q0] !== 0) continue;
      var y0 = pos.getY(q0);
      if (y0 <= bLo || y0 >= bHi || Math.abs(pos.getX(q0)) > 0.025) continue;
      var bi = Math.min(NB - 1, Math.floor((y0 - bLo) / bW));
      mid[bi] = Math.max(mid[bi], pos.getZ(q0));
    }
    for (var b0 = 1; b0 < NB; b0++) if (mid[b0] < -1e8) mid[b0] = mid[b0 - 1];
    for (var b1 = NB - 2; b1 >= 0; b1--) if (mid[b1] < -1e8) mid[b1] = mid[b1 + 1];
    var score = { 1: -1e9, "-1": -1e9 };
    for (var q = 0; q < n; q++) {
      if (reg[q] !== 0) continue;
      var x = pos.getX(q), y = pos.getY(q), z = pos.getZ(q);
      if (y > bLo && y < bHi && Math.abs(x) > 0.06 && Math.abs(x) < 0.15) {
        var key = x > 0 ? 1 : "-1", mz = mid[Math.min(NB - 1, Math.floor((y - bLo) / bW))];
        var sc = (mz > -1e8 ? z - mz : 0) + z * 0.25;
        if (!apex[key] || sc > score[key]) { apex[key] = [x, y, z]; score[key] = sc; }
      }
      if (Math.abs(x) < 0.03 && y < crotchY && z > j.hips[2] - 0.08) crotchY = y;
    }
    // no crotch among the torso vertices: on bodies whose hip joints sit high the crotch is
    // mapped onto the legs. Follow the centre line down from the hips, 1 cm at a time, to where
    // it ends (the gap between the legs), at most 25 cm down
    if (crotchY > j.hips[1] - 0.01) {
      var CB = 25, band = new Uint8Array(CB);
      for (var c0 = 0; c0 < n; c0++) {
        if (reg[c0] !== 0 && reg[c0] !== 2) continue;
        var cy = pos.getY(c0), cb = Math.floor((j.hips[1] - cy) / 0.01);
        if (cb >= 0 && cb < CB && Math.abs(pos.getX(c0)) < 0.02) band[cb] = 1;
      }
      var cEnd = -1;
      for (var c1 = 0; c1 < CB; c1++) { if (band[c1]) cEnd = c1; else if (cEnd >= 0) break; }
      if (cEnd >= 0) crotchY = j.hips[1] - (cEnd + 1) * 0.01;
    }
    // inner thighs that touch carry the centre line (and the torso points) on down the legs, and
    // high hip joints leave it on the belly: a crotch sits at 44.5-47% of the body's height
    var yLo = Infinity, yHi = -Infinity;
    for (var c2 = 0; c2 < n; c2++) { var yc = pos.getY(c2); if (yc < yLo) yLo = yc; if (yc > yHi) yHi = yc; }
    if (yHi > yLo) crotchY = Math.min(yLo + 0.47 * (yHi - yLo), Math.max(yLo + 0.445 * (yHi - yLo), crotchY));
    var wzB = 1e9, wzF = -1e9;            // her waist's back and front (z, near the middle)
    for (var r = 0; r < n; r++) {
      if (reg[r] === 1 || reg[r] === 4 || reg[r] === 3) continue;
      var yy = pos.getY(r), xx = Math.abs(pos.getX(r));
      if (Math.abs(yy - (j.hips[1] - 0.03)) < 0.02 && xx > hipHalf) hipHalf = xx;
      if (Math.abs(yy - (j.hips[1] + 0.12)) < 0.02 && xx > waistHalf && reg[r] === 0) waistHalf = xx;
      if (Math.abs(yy - (j.hips[1] + 0.12)) < 0.03 && Math.abs(pos.getX(r) - j.hips[0]) < 0.04 && reg[r] === 0) { var zz = pos.getZ(r); if (zz < wzB) wzB = zz; if (zz > wzF) wzF = zz; }
    }
    if (!(wzF - wzB > 0.08)) { wzB = j.hips[2] - 0.11; wzF = j.hips[2] + 0.09; }
    if (!apex[1]) apex[1] = [0.09, j.hips[1] + 0.42, j.hips[2] + 0.12];
    if (!apex["-1"]) apex["-1"] = [-0.09, j.hips[1] + 0.42, j.hips[2] + 0.12];
    // a body is symmetric: one bust point mirrored, 7.5-12 cm off the middle (on a small bust the
    // search alone can land by the breastbone, which put both cups together in the middle)
    var apX = Math.max(0.075, Math.min(0.12, (Math.abs(apex[1][0]) + Math.abs(apex["-1"][0])) / 2));
    var apY = (apex[1][1] + apex["-1"][1]) / 2, apZ = (apex[1][2] + apex["-1"][2]) / 2;
    apex[1] = [apX, apY, apZ]; apex["-1"] = [-apX, apY, apZ];
    var mp = { n: n, reg: reg, along: along, side: side, armLen: armLen, legLen: legLen, minY: minY,
      apexL: apex[1], apexR: apex["-1"], crotchY: crotchY, hipHalf: hipHalf, waistHalf: waistHalf, waistZ: [wzB, wzF] };
    mp.neckBase = neckBase(pos, reg, j);
    g.userData = g.userData || {};
    Object.defineProperty(g.userData, "_lvsMap", { value: mp, enumerable: false, configurable: true, writable: true });
    return mp;
  }

  /* ------------------------------------------------------ inside fields */
  function smooth01(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function segDist(p, a, b) { return segParam(p, a, b).d; }

  function topField(pc, j, mp) {
    var hipsY = j.hips[1], neckY = j.neck[1], ap = mp.apexL;
    var underBust = ap[1] - 0.07;
    // hem: 0 = at the hips, 1 = just under the bust; negative = below the hips
    var hemY = hipsY + 0.02 + (underBust - hipsY - 0.02) * pc.hem;
    var shX = Math.abs(j.shL[0]);
    var neckZ = j.neck[2];
    var depth = { crew: 0.0, v: pc.vDepth || 0.14, scoop: 0.11, square: 0.13, boat: 0.035, sweetheart: pc.vDepth || 0.13 }[pc.neck || "crew"];
    var backCut = pc.back === "deep" || pc.back === "backless" ? pc.back : null;   // 🥻 a saree blouse's back (grown-ups only: js/05i-saree.js)
    var strapHalf = pc.straps !== undefined ? pc.straps : null; // fraction of the shoulder width
    var drop = pc.backDrop || 0, bz = backZ(mp);              // 👕 a hem that dips over the back and sides (m), over the trousers' waist
    if (pc.drape) return looseField(pc, j, mp, hemY);
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg === 3 || reg === 4 || reg === 5) return -1;
      // long tops reach over the hips, but hang past the crotch instead of wrapping it
      if (reg === 2) return pc.hem < 0 ? Math.min(y - hemY, y - mp.crotchY - 0.05) : -1;
      if (reg === 1) {
        if (pc.sleeve < 0) return -1;
        return Math.min(pc.sleeve * mp.armLen - mp.along[i], y - hemY + 0.5);
      }
      var d = y - hemY + (drop ? drop * smooth01(bz[0], bz[1], z) : 0);
      // neckline: a base ring round the neck, lowered at the front
      var u = Math.abs(x) / 0.11;
      var front = smooth01(-0.02, 0.05, z - neckZ);
      var shape;
      if (pc.neck === "v") shape = Math.max(0, 1 - u * 0.95);
      else if (pc.neck === "square") shape = u < 0.95 ? 1 : Math.max(0, 1 - (u - 0.95) * 6);
      else if (pc.neck === "boat") { var ub = Math.abs(x) / 0.15; shape = Math.max(0, 1 - ub * ub * ub * ub); }
      else if (pc.neck === "sweetheart") shape = Math.max(0, 1 - u * u * 0.55) * (0.72 + 0.28 * Math.max(0, 1 - Math.abs(x) / 0.025));
      else shape = Math.max(0, 1 - u * u);
      var cutY = neckY - 0.035 - depth * front * shape - (pc.neck === "scoop" || pc.neck === "square" ? 0.05 * (1 - front) * Math.max(0, 1 - u * u) : 0);
      if (pc.neck === "boat") cutY = neckY - 0.02 - depth * front * shape - 0.025 * (1 - front) * shape;
      var neckD = cutY - y;
      if (pc.strapsOver && strapHalf !== null) {   // 🥻 a sleeveless saree blouse: its straps go over the shoulders, past the neckline
        var sxo = Math.abs(x) / shX, co = 0.5 + strapHalf * 0.15, hwo = Math.max(0.05, strapHalf * 0.32);
        neckD = Math.max(neckD, Math.min((hwo - Math.abs(sxo - co)) * shX, 0.02, neckY - 0.045 - y));
      }
      d = Math.min(d, neckD);
      if (backCut) {
        var zSh = (j.shL[2] + j.shR[2]) / 2, bk = smooth01(zSh, zSh - 0.04, z);    // her back: behind the shoulder joints
        if (backCut === "deep") { var ud = Math.abs(x) / 0.12; d = Math.min(d, (neckY - 0.035 - 0.2 * Math.max(0, 1 - ud * ud)) - y + (1 - bk) * 0.4); }
        else {
          // backless: a narrow band at the hem, rising to the side seams, and a tie across the shoulder blades
          var bandTop = hemY + 0.045 + Math.max(0, Math.abs(x) - 0.085) * 2.2, tieY = ap[1] + 0.035;
          d = Math.min(d, Math.max(bandTop - y, 0.0045 - Math.abs(y - tieY), strapHalf !== null ? y - tieY : y - (ap[1] + 0.12)) + (1 - bk) * 0.4);
        }
      }
      if (strapHalf !== null && y > ap[1] + 0.02) {
        // straps / armholes: above the bust only a band over each shoulder is covered
        var sx = Math.abs(x) / shX, c = 0.5 + strapHalf * 0.15;
        var hw = Math.max(0.05, strapHalf * 0.32);
        d = Math.min(d, (hw - Math.abs(sx - c)) * shX + Math.max(0, (ap[1] + 0.06 - y)) * 2);
      }
      return d;
    };
  }

  /* where a piece cut higher or lower over the back changes (bind space: she faces +z): from nothing
     at the front to all of it at her sides and back, [z where it starts, z where it is whole] */
  function backZ(mp) { var w = mp.waistZ || [-0.11, 0.09], b = w[0], f = w[1]; return [b + 0.92 * (f - b), b + 0.62 * (f - b)]; }
  function bottomField(pc, j, mp) {
    var hipsY = j.hips[1];
    var waistY = hipsY + 0.02 + 0.13 * pc.waist;  // 0 = low rise .. 1 = high rise
    var rise = pc.backRise || 0, bz = backZ(mp);    // 👖 the back rise (m): the waist higher over the back, as trousers are cut
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg === 1 || reg === 3 || reg === 4) return -1;
      if (reg === 5) return pc.leg >= 1 ? -0.004 : -1;
      var d = waistY + (rise ? rise * smooth01(bz[0], bz[1], z) : 0) - y;
      // its rise from her crotch (hip joints sit at different heights), higher at the back over the seat
      if (pc.style === "brief") d = mp.crotchY + 0.11 + 0.06 * pc.waist + 0.04 * smooth01(j.hips[2] + 0.05, j.hips[2] - 0.05, z) - y;
      if (pc.style === "brief" && (reg === 0 || reg === 2)) {
        // a brief: measured from her crotch, not from the hip joints (set high on some bodies, which
        // put the crotch "on the legs"). The leg opening sits just under the crotch in the middle and
        // rises towards the outer hip at the front; the back stays full over the seat. The same cut
        // for torso and leg points, blended front to back, so its edges are clean lines (where the
        // torso / leg split zigzags across a thigh, a cut on the legs alone left a sawtooth)
        var ax = Math.abs(x), fb = smooth01(j.hips[2] - 0.05, j.hips[2] + 0.05, z);
        var cutF = mp.crotchY - 0.045 + 1.3 * Math.max(0, ax - 0.025), cutB = mp.crotchY - 0.015 + 0.7 * Math.max(0, ax - 0.03);
        return Math.min(d, y - (cutB + (cutF - cutB) * fb));
      }
      if (reg === 2) d = Math.min(d, pc.leg * mp.legLen - mp.along[i]);
      return d;
    };
  }

  function shoeField(pc, j, mp) {
    var top = pc.style === "boot" ? 0.16 : (pc.style === "sandal" ? -0.02 : 0.035);
    var ankY = (j.ankL[1] + j.ankR[1]) / 2;
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg !== 5 && reg !== 2) return -1;
      var d = ankY + top - y;
      if (pc.style === "sandal") {
        // straps: a band across the toes and one round the ankle
        var footZ = z - (x > 0 ? j.ankL[2] : j.ankR[2]);
        var band = Math.max(0.012 - Math.abs(footZ - 0.1), 0.008 - Math.abs(y - (ankY + 0.005)));
        return Math.max(Math.min(band, ankY + 0.03 - y), mp.minY + 0.012 - y);
      }
      return d;
    };
  }

  function bikiniTopField(pc, j, mp) {
    var neckY = j.neck[1], neckZ = j.neck[2];
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg !== 0) return -1;
      var ap = x >= 0 ? mp.apexL : mp.apexR, sg = x >= 0 ? 1 : -1;
      var u = (x - ap[0]) * sg + 0.008, v = y - ap[1];
      // triangle cup: base under the bust, point above it; on the front only, fading out smoothly
      // round the side (a hard cut-off there tore the cup's edges on some bodies)
      var h = 0.075, bot = -0.062, half = 0.095;
      var t = (v - bot) / (h - bot);
      var hw = half * (1 - t);
      var best = Math.min(v - bot, h - v, hw - Math.abs(u), z - (ap[2] - 0.1));
      // under-bust band all the way round
      var bandY = ap[1] - 0.07;
      // taller than a scan's triangles (a band narrower than them falls into holes), and only as wide
      // as her ribcage (an arm hanging close by isn't banded)
      var xLim = Math.max(Math.abs(mp.apexL[0]) + 0.06, mp.waistHalf * 1.2);
      best = Math.max(best, 0.03 - Math.abs(y - bandY));
      best = Math.min(best, xLim - Math.abs(x));     // cups and band both end at her sides
      // halter straps from the cup tips round the neck
      var tip = [ap[0] - 0.008 * sg, ap[1] + 0.075, ap[2] - 0.01];
      var nk = [0.045 * sg, neckY - 0.015, neckZ + 0.02], back = [0.02 * sg, neckY + 0.01, neckZ - 0.06];
      var p = [x, y, z];
      best = Math.max(best, 0.0065 - Math.min(segDist(p, tip, nk), segDist(p, nk, back)));
      return best;
    };
  }

  /* Saree pallu: a band of cloth from the left shoulder diagonally across
     the front to the right hip, falling straight down the back from the
     same shoulder. Worn over the blouse (bigger fit). */
  /* A loose top (pc.drape): closed round the base of her neck, wherever that is on this body, with a
     short slit or a small V in front (pc.slit: how deep, pc.slitW: how wide), sleeves, and a straight
     lower edge where the hanging part of it goes on (tailPiece). pc.band: only the collar's band. */
  function looseField(pc, j, mp, hemY) {
    var nb = mp.neckBase, nx = j.neck[0], slit = pc.slit || 0, sw = pc.slitW || 0.012;
    return function (i, x, y, z) {
      var reg = mp.reg[i]; if (reg === 4 || reg === 5) return -1; if (reg === 3 && y > nb.y + 0.06) return -1;
      var front = smooth01(-0.01, 0.03, z - nb.z), d = nb.y + 0.012 - 0.22 * (z - nb.z) - slit * front * Math.max(0, 1 - Math.abs(x - nx) / sw) - y;
      if (pc.band) return reg === 1 ? -1 : Math.min(d, y - (nb.y + 0.012 - 0.22 * (z - nb.z) - 0.032), slit ? (Math.abs(x - nx) - sw * 0.5) + (1 - front) : 1);
      if (reg === 1) return Math.min(pc.sleeve * mp.armLen - mp.along[i], d + 0.03);
      return Math.min(d, (y - hemY) * (pc.tail ? 25 : 1));      // (sewn on there: no hem to be seen)
    };
  }
  // where her neck begins: the height at which her shoulders have narrowed to it, and its middle there
  function neckBase(pos, reg, j) {
    var y0 = j.shL[1] - 0.04, n = 24, W = new Float32Array(n), F = new Float32Array(n).fill(-9), B = new Float32Array(n).fill(9), i, k;
    for (i = 0; i < pos.count; i++) { k = Math.floor((pos.getY(i) - y0) / 0.01); if (k < 0 || k >= n || reg[i] === 4 || reg[i] === 5) continue; var x = Math.abs(pos.getX(i) - j.neck[0]), z = pos.getZ(i); W[k] = Math.max(W[k], x); if (x < 0.03) { F[k] = Math.max(F[k], z); B[k] = Math.min(B[k], z); } }
    for (k = 2; k < n - 2 && !(W[k] > 0.02 && W[k] < 0.088); k++); return { y: y0 + (k + 0.5) * 0.01, z: B[k] < F[k] ? (B[k] + Math.min(F[k], B[k] + 0.14)) / 2 : j.neck[2] };
  }

  /* ---------------- loose clothes ----------------
     Cloth hangs from what stands out: from shoulder to shoulder and over the bust it spans the hollows, and
     below it falls nearly straight. How far it is from the middle of her body at each height and in each
     direction, once per body: rows 2 cm apart from her thighs to her shoulders, 72 directions. */
  var DN = 72, DY = 0.02;
  function drapeOf(geo, j, mp) {
    if (mp._drape) return mp._drape;
    var pos = geo.attributes.position, y0 = mp.crotchY - 0.1, y1 = Math.max(j.shL[1], j.shR[1]), n = Math.ceil((y1 - y0) / DY) + 1, R = [], CZ = [], cx = j.hips[0], r, a, i, k, q;
    for (r = 0; r < n; r++) { R.push(new Float32Array(DN)); var u = Math.max(0, Math.min(1, (y0 + r * DY - j.hips[1]) / (j.neck[1] - j.hips[1]))); CZ.push(j.hips[2] + (j.neck[2] - j.hips[2]) * u); }
    for (i = 0; i < pos.count; i++) {
      if (mp.reg[i] !== 0 && mp.reg[i] !== 2) continue; var y = pos.getY(i), fr = (y - y0) / DY; k = Math.round(fr); if (k < 0 || k >= n) continue;
      var dx = pos.getX(i) - cx, dz = pos.getZ(i) - CZ[k], b = Math.round((Math.atan2(dz, dx) / (Math.PI * 2) + 1) * DN) % DN, d = Math.hypot(dx, dz); for (q = -1; q <= 1; q++) { a = (b + q + DN) % DN; if (d > R[k][a]) R[k][a] = d; }
    }
    // nothing that sticks out by itself, a couple of centimetres across, shows through a loose cloth
    var S = R.map(function (L) { return L.map(function (v, e) { var m = (L[(e + 4) % DN] + L[(e + DN - 4) % DN]) / 2 + 0.004; return v > m ? m : v; }); });
    for (r = 2; r < n - 2; r++) for (a = 0; a < DN; a++) { q = (S[r - 2][a] + S[r + 2][a]) / 2 + 0.006; if (S[r][a] > q) S[r][a] = q; }
    var E = S.map(hull), bust = Math.round((mp.apexL[1] - y0) / DY); for (r = Math.min(bust, n - 1) - 1; r >= 0; r--) for (a = 0; a < DN; a++) E[r][a] = Math.max(E[r][a], E[r + 1][a] - DY * 0.24);
    for (k = 0; k < 2; k++) E = E.map(function (L, r) { return L.map(function (v, a) { var lo = E[Math.max(0, r - 1)], hi = E[Math.min(n - 1, r + 1)]; return (v * 2 + lo[a] + hi[a] + L[(a + 1) % DN] + L[(a + DN - 1) % DN]) / 6; }); });
    mp._drape = { y0: y0, n: n, E: E, S: S, CZ: CZ, cx: cx }; return mp._drape;
  }
  // a row of radii → those of the tightest string round it
  function hull(L) {
    var P = [], H = [], i, k; for (i = 0; i < DN; i++) { var t = i / DN * Math.PI * 2; if (L[i] > 0.01) P.push([Math.cos(t) * L[i], Math.sin(t) * L[i]]); } if (P.length < 8) return new Float32Array(DN).fill(0);
    P.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    [P, P.slice().reverse()].forEach(function (Q) { var U = []; Q.forEach(function (p) { while (U.length > 1 && cr(U[U.length - 2], U[U.length - 1], p) <= 0) U.pop(); U.push(p); }); U.pop(); H = H.concat(U); });
    var out = new Float32Array(DN); for (i = 0; i < DN; i++) { t = i / DN * Math.PI * 2; var c = Math.cos(t), s = Math.sin(t); for (k = 0; k < H.length; k++) { var a = H[k], b = H[(k + 1) % H.length], ex = b[0] - a[0], ez = b[1] - a[1], den = c * ez - s * ex; if (Math.abs(den) < 1e-9) continue; var r = (a[0] * ez - a[1] * ex) / den, w = (c * a[1] - s * a[0]) / -den; if (r > 0 && w >= -1e-6 && w <= 1 + 1e-6 && r > out[i]) out[i] = r; } if (!out[i]) out[i] = L[i]; }
    return out;
  }
  // how far the cloth is there; loose: how much wider it is cut (m)
  function drapeR(D, y, ang, loose, hipsY) {
    var f = Math.max(0, Math.min(D.n - 1.001, (y - D.y0) / DY)), r = Math.floor(f), g = ((ang / (Math.PI * 2) + 1) * DN) % DN, a = Math.floor(g), u = f - r, v = g - a, b = (a + 1) % DN, E = D.E;
    var low = smooth01(hipsY + 0.16, hipsY - 0.02, y), fold = Math.sin(ang * 7 + y * 5) * 0.6 + Math.sin(ang * 11 - y * 9 + 1.7) * 0.4;
    return (E[r][a] * (1 - v) + E[r][b] * v) * (1 - u) + (E[r + 1][a] * (1 - v) + E[r + 1][b] * v) * u + loose * (0.55 + 0.45 * smooth01(D.y0 + D.n * DY, hipsY, y)) + low * 0.02 + fold * (0.0025 + 0.005 * low);
  }
  // what lies on such a cloth, made to lie on her skin (a saree's pallu over the blouse): moved out as far as the cloth hangs off her there. y0..: from where on, up from the waist
  function lift(geo, j, mp, over, loose, y0) {
    var D = drapeOf(geo, j, mp), pit = j.shL[1] - 0.15, top = j.shL[1] + 0.01, P = over.attributes.position, i;
    for (i = 0; i < P.count; i++) {
      var y = P.getY(i), f = Math.max(0, Math.min(D.n - 1.001, (y - D.y0) / DY)), k = Math.floor(f), u = f - k, cz = D.CZ[Math.round(f)], dx = P.getX(i) - D.cx, dz = P.getZ(i) - cz, an = Math.atan2(dz, dx), g = ((an / (Math.PI * 2) + 1) * DN) % DN, a = Math.floor(g), v = g - a, b = (a + 1) % DN, w = smooth01(top, pit, y) * smooth01(y0, y0 + 0.16, y); if (!w) continue;
      var skin = (D.S[k][a] * (1 - v) + D.S[k][b] * v) * (1 - u) + (D.S[k + 1][a] * (1 - v) + D.S[k + 1][b] * v) * u, m = Math.max(0, drapeR(D, y, an, loose, j.hips[1]) - skin) * w; m = Math.min(m, 0.07); P.setX(i, P.getX(i) + Math.cos(an) * m); P.setZ(i, P.getZ(i) + Math.sin(an) * m);
    }
  }
  // her fitted shell of cloth let out to where it hangs, then eased so the parts join smoothly
  function hang(geo, mp, j, puffed, cut, loose) {
    var D = drapeOf(geo, j, mp), A = weldAdj(geo, mp), pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count, W = new Float32Array(A.cnt), P = new Float32Array(A.cnt * 3), c, i, k, it;
    var pit = j.shL[1] - 0.15, top = j.shL[1] + 0.01, near = new Float32Array(A.cnt), nx;
    // (her arms: the cloth of the body is not pulled out where it goes over into the sleeve)
    for (i = 0; i < n; i++) if (mp.reg[i] === 1 || mp.reg[i] === 4) near[A.wid[i]] = 1;
    for (it = 0; it < 7; it++) { nx = new Float32Array(near); for (c = 0; c < A.cnt; c++) if (near[c] < 1) { for (k = 0; k < A.nb[c].length; k++) nx[c] = Math.max(nx[c], near[A.nb[c][k]] - 0.14); } near = nx; }
    for (i = 0; i < n; i++) {
      c = A.wid[i]; var y = pos.getY(i), x = puffed[i * 3], z = puffed[i * 3 + 2]; P[c * 3] = x; P[c * 3 + 1] = puffed[i * 3 + 1]; P[c * 3 + 2] = z; if (mp.reg[i] !== 0 && mp.reg[i] !== 2 || cut[i] < -0.4) continue;
      var f = Math.max(0, Math.min(D.n - 1, (y - D.y0) / DY)), cz = D.CZ[Math.round(f)], dx = pos.getX(i) - D.cx, dz = pos.getZ(i) - cz, an = Math.atan2(dz, dx), r = Math.hypot(x - D.cx, z - cz), w = smooth01(top, pit, y) * (1 - 0.85 * near[c]), t = drapeR(D, y, an, loose, j.hips[1]); W[c] = Math.max(W[c], smooth01(top + 0.03, pit + 0.06, y));
      r += (t - r) * w; P[c * 3] = D.cx + Math.cos(an) * r; P[c * 3 + 2] = cz + Math.sin(an) * r;
    }
    for (it = 0; it < 10; it++) { var Q = new Float32Array(P); for (c = 0; c < A.cnt; c++) { var nb = A.nb[c], l = 0.5 * Math.min(W[c], 1) * (0.35 + 0.65 * Math.min(1, near[c] * 2)); if (!l || !nb.length) continue; var sx = 0, sy = 0, sz = 0; for (k = 0; k < nb.length; k++) { sx += P[nb[k] * 3]; sy += P[nb[k] * 3 + 1]; sz += P[nb[k] * 3 + 2]; } Q[c * 3] += (sx / nb.length - P[c * 3]) * l; Q[c * 3 + 1] += (sy / nb.length - P[c * 3 + 1]) * l * 0.4; Q[c * 3 + 2] += (sz / nb.length - P[c * 3 + 2]) * l; } P = Q; }
    for (i = 0; i < n; i++) { c = A.wid[i]; if (!W[c]) continue; var px = P[c * 3], py = P[c * 3 + 1], pz = P[c * 3 + 2], d = (px - pos.getX(i)) * nrm.getX(i) + (py - pos.getY(i)) * nrm.getY(i) + (pz - pos.getZ(i)) * nrm.getZ(i), m = cut[i] > 0.03 ? -1 : 0.006; if (d < m) { px += nrm.getX(i) * (m - d); py += nrm.getY(i) * (m - d) * 0.5; pz += nrm.getZ(i) * (m - d); } puffed[i * 3] = px; puffed[i * 3 + 1] = py; puffed[i * 3 + 2] = pz; }
  }
  /* the part of a loose top that hangs from her waist (pc.tail: how far down from hip to knee), slit at both
     sides. Its upper edge moves as her body does there, its front and back lie on her thighs when she sits. */
  function tailPiece(rig, body, j, mp, pc, hide) {
    var geo = body.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, D = drapeOf(geo, j, mp), hy = j.hips[1], hemY = topHem(pc, j, mp), kneeY = (j.knL[1] + j.knR[1]) / 2, y1 = hy + (kneeY - hy) * pc.tail, yT = hemY + 0.05, rows = Math.max(6, Math.ceil((yT - y1) / 0.03)), SEG = 96;
    for (var h = 0; h < pos.count; h++) if ((mp.reg[h] === 0 || mp.reg[h] === 2) && pos.getY(h) > hy - 0.13 && pos.getY(h) < hemY + 0.02) hide[h] = 1;
    var P = [], SI = [], SW = [], C = [], I = [], r, s, i, k, get = function (a, i, k) { return a.getComponent ? a.getComponent(i, k) : a.array[i * 4 + k]; }, cnt = [{}, {}], TH = [9, 11], near = [];
    for (r = 0; r <= rows; r++) near.push([]);
    for (i = 0; i < pos.count; i++) {
      if (mp.reg[i] === 2 && mp.along[i] > 0.1 * mp.legLen && mp.along[i] < 0.35 * mp.legLen) { var b = 0, bw = -1; for (k = 0; k < 4; k++) if (get(sw, i, k) > bw) { bw = get(sw, i, k); b = get(si, i, k); } var e = cnt[mp.side[i] > 0 ? 0 : 1]; e[b] = (e[b] || 0) + 1; }
      if (mp.reg[i] === 0 || mp.reg[i] === 2) { r = Math.round((yT - pos.getY(i)) / (yT - y1) * rows); if (r >= 0 && r <= rows) near[r].push(i); }
    }
    cnt.forEach(function (e, t) { var m = 0; Object.keys(e).forEach(function (b) { if (e[b] > m) { m = e[b]; TH[t] = +b; } }); });      // (her thigh bones, as her own skeleton numbers them)
    var cz = D.CZ[Math.max(0, Math.min(D.n - 1, Math.round((yT - D.y0) / DY)))], half = mp.hipHalf, slitY = hy - 0.1;
    // what the cloth lies on there moves it: the two strongest bones of the nearest point of her body
    function under(r, x, z) { var N = near[r].length ? near[r] : near[Math.max(0, r - 1)], bi = N[0], bd = 9, k, L; for (k = 0; k < N.length; k++) { var d = Math.hypot(pos.getX(N[k]) - x, pos.getZ(N[k]) - z); if (d < bd) { bd = d; bi = N[k]; } } L = [0, 1, 2, 3].map(function (k) { return [get(si, bi, k), get(sw, bi, k)]; }).sort(function (p, q) { return q[1] - p[1]; }); d = L[0][1] + L[1][1] || 1; return [L[0][0], L[0][1] / d, L[1][0], L[1][1] / d]; }
    for (r = 0; r <= rows; r++) {
      var y = yT + (y1 - yT) * r / rows, cr = Math.max(0, Math.min(D.n - 1, Math.round((y - D.y0) / DY))), zc = cz + (D.CZ[cr] - cz), low = smooth01(hy - 0.02, hy - 0.1, y);
      for (s = 0; s <= SEG; s++) {
        var a = s / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), rad = drapeR(D, y, a, pc.drape, hy) - 0.004 * smooth01(hemY - 0.01, hemY + 0.03, y) + 0.012 * low + 0.12 * Math.max(0, hy - y), x = D.cx + ca * rad, z = zc + sa * rad, lr = Math.max(0, Math.min(1, 0.5 + (x - D.cx) / (half * 1.1)));
        var wt = low * (0.25 + 0.75 * smooth01(0.085, 0.03, Math.abs(x - D.cx))), B = under(r, x, z); P.push(x, y, z); SI.push(B[0], B[2], TH[0], TH[1]); SW.push(B[1] * (1 - wt), B[3] * (1 - wt), wt * lr, wt * (1 - lr));      // (between her legs both carry it)
       
        var open = y < slitY ? Math.min(Math.abs(a - Math.PI), a, Math.PI * 2 - a) * rad - 0.004 - 0.09 * (slitY - y) : 1; C.push(Math.min(y - y1 + 0.0005, open));
      }
    }
    for (r = 0; r < rows; r++) for (s = 0; s < SEG; s++) { var o = r * (SEG + 1) + s, u = o + SEG + 1; I.push(o, o + 1, u, o + 1, u + 1, u); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute("aCut", new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); g.computeVertexNormals();
    var N = g.attributes.normal; for (r = 0; r <= rows; r++) { var p0 = r * (SEG + 1), p1 = p0 + SEG, v = new THREE.Vector3(N.getX(p0) + N.getX(p1), N.getY(p0) + N.getY(p1), N.getZ(p0) + N.getZ(p1)).normalize(); N.setXYZ(p0, v.x, v.y, v.z); N.setXYZ(p1, v.x, v.y, v.z); }
    addCloth(rig, body, g, garmentMaterial(pc, j, mp));
  }
  /* her dupatta, over one shoulder: a pleated length of cloth lying on the kameez, down to the hips in front and behind */
  function* dupattaPiece(rig, body, j, mp, pc) {
    var geo = body.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, D = drapeOf(geo, j, mp), hy = j.hips[1], out = pc.drape + 0.016, under = rig._cloth[0] && rig._cloth[0].geometry.attributes, sx = j.shL[0] - D.cx, X0 = D.cx + sx * 0.36, X1 = D.cx + sx * 0.84, M = 24, yb = hy + 0.02, yS = j.shL[1] - 0.05, NF = 22, NA = 12, P = [], SI = [], SW = [], C = [], I = [], near = [], i, k, m, get = function (a, i, k) { return a.getComponent ? a.getComponent(i, k) : a.array[i * 4 + k]; };
    for (i = 0; i < pos.count; i++) if (pos.getY(i) > yb - 0.04 && pos.getX(i) > X0 - 0.04 && pos.getX(i) < X1 + 0.05 && (mp.reg[i] === 0 || mp.reg[i] === 2 || mp.reg[i] === 1 && mp.along[i] < 0.07)) near.push(i);
    // (by height, in slices of 2 cm: a dense body has thousands of points)
    function slices(at) { var B = {}; near.forEach(function (i) { var b = Math.floor(at.getY(i) * 50); (B[b] = B[b] || []).push(i); }); return B; }
    var worn = under && under.position.count === pos.count ? slices(under.position) : null, bare = slices(pos);
    function lie(x, y, back) { var a = back ? -1.2 : 1.2, it, R; for (it = 0; it < 6; it++) { R = drapeR(D, y, a, out, hy); a = (back ? -1 : 1) * Math.acos(Math.max(-0.95, Math.min(0.95, (x - D.cx) / R))); } return D.CZ[Math.max(0, Math.min(D.n - 1, Math.round((y - D.y0) / DY)))] + Math.sin(a) * R; }
    // (never inside the top as it was made)
    function clear(x, y, z, back) { if (worn) for (var b0 = Math.floor(y * 50), b = b0 - 1; b <= b0 + 1; b++) for (var N = worn[b] || [], k = 0; k < N.length; k++) { var v = N[k]; if (under.aCut.getX(v) < 0.01 || Math.abs(under.position.getX(v) - x) > 0.018 || Math.abs(under.position.getY(v) - y) > 0.018) continue; var q = under.position.getZ(v); if (back ? pos.getZ(v) < D.CZ[D.n - 1] && q - 0.01 < z : pos.getZ(v) > D.CZ[D.n - 1] && q + 0.01 > z) z = back ? q - 0.01 : q + 0.01; } return z; }
    var rows = NF * 2 + NA + 1;
    for (m = 0; m <= M; m++) {
      if (m % 6 === 0) yield;
      var u = m / M, x = X0 + (X1 - X0) * u, top = -9, zf = clear(x, yS, lie(x, yS, false), false), zb = clear(x, yS, lie(x, yS, true), true), pl = 0.005 * Math.sin(u * Math.PI * 9);
      near.forEach(function (i) { if (Math.abs(pos.getX(i) - x) < 0.014 && pos.getZ(i) > zb && pos.getZ(i) < zf) top = Math.max(top, pos.getY(i)); }); top = Math.max(top, yS + 0.03) + 0.03;
      for (k = 0; k < rows; k++) {
        var y, z, t, fan; if (k < NF) { t = k / NF; y = yb + (yS - yb) * t; z = clear(x, y, lie(x, y, false), false) + pl; fan = 1 - t; } else if (k <= NF + NA) { t = (k - NF) / NA * Math.PI; y = yS + (top - yS) * Math.pow(Math.sin(t), 0.75) + pl * Math.sin(t); z = (zf + zb) / 2 + Math.cos(t) * (zf - zb) / 2 + pl * Math.cos(t); fan = 0; } else { t = (k - NF - NA) / NF; y = yS + (yb - yS) * t; z = clear(x, y, lie(x, y, true), true) - pl; fan = t; }
        var px = x + (u - 0.5) * 0.03 * fan, bi = near[0], bd = 9; for (var b0 = Math.floor(y * 50), b = b0 - 2; b <= b0 + 2; b++) for (var N = bare[b] || [], i1 = 0; i1 < N.length; i1++) { var v = N[i1], d = Math.abs(pos.getY(v) - y); if (d > 0.05 || d > bd) continue; d = Math.hypot(d, pos.getX(v) - px, pos.getZ(v) - z); if (d < bd) { bd = d; bi = v; } }
        var L = [0, 1, 2, 3].map(function (q) { return [get(si, bi, q), get(sw, bi, q)]; }); P.push(px, y, z); L.forEach(function (q) { SI.push(q[0]); SW.push(q[1]); }); C.push(Math.min(Math.min(u, 1 - u) * (X1 - X0), (k < rows / 2 ? k : rows - 1 - k) * (yS - yb) / NF) + 0.001);
      }
    }
    for (m = 0; m < M; m++) for (k = 0; k < rows - 1; k++) { var o = m * rows + k, n = o + rows; I.push(o, n, o + 1, n, n + 1, o + 1); }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute("aCut", new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); g.computeVertexNormals(); addCloth(rig, body, g, garmentMaterial(Object.assign({}, pc, { fabric: "cotton" }), j, mp));
  }
  function topHem(pc, j, mp) { return j.hips[1] + 0.02 + (mp.apexL[1] - 0.07 - j.hips[1] - 0.02) * pc.hem; }

  /* How grown women's everyday tops and uniforms are cut (the outfits themselves: js/06d-population.js): loose, closed at the
     neck, sleeved, over the waist of the trousers. The fitted tee they were made from clung to her and lay off her shoulders. */
  var LOOSE = {
    "Salwar kameez": { drape: 0.02, sleeve: 0.66, slit: 0.075, slitW: 0.045, tail: 0.84 },
    "Kurti & jeans": { drape: 0.016, sleeve: 0.62, slit: 0.075, slitW: 0.03, tail: 0.66, print: 0 },
    "Nurse's whites": { drape: 0.018, sleeve: 0.48, slit: 0.05, slitW: 0.016, tail: 0.5, collar: 1, u: 1 },
    "108 crew uniform": { drape: 0.018, sleeve: 0.48, slit: 0.05, slitW: 0.014, tail: 0.42, collar: 1, u: 1 },
    "Mechanic's overalls": { drape: 0.02, sleeve: 0.48, slit: 0.05, slitW: 0.014, tail: 0.42, collar: 1, u: 1 }
  };
  /* a man's shirt closed round the neck, with a collar; out: worn over the trousers, and how far down */
  function closed(outfit, out) {
    var L = outfit.pieces, p = L[0]; if (!p || p.kind !== "top" || p.neck !== "v" || p.drape) return outfit; return Object.assign({}, outfit, { pieces: L.map(function (q, i) { return i ? q : Object.assign({}, q, { drape: 0.004, slit: 0.05, slitW: 0.026, collar: 1, sleeve: Math.min(q.sleeve, 0.95) + (q.sleeve < 0.5 ? 0.08 : 0) }, out ? { hem: 0.13, tail: out } : {}); }).map(function (q) { return out && q.kind === "bottom" ? Object.assign({}, q, { tuck: true, waist: Math.min(q.waist, 0.5) }) : q; }) });
  }
  function tailored(outfit) {
    var T = LOOSE[outfit.name], L = outfit.pieces || []; if (!T || !L[0] || L[0].kind !== "top" || L[0].drape || L[0].hem > 0 || T.u && L[0].neck !== "crew") return L;      // (a man's uniform has a V neck: his stays as it is)
    return L.map(function (pc, i) {
      var q = Object.assign({}, pc); if (pc.kind === "sash") { q.drape = T.drape; return q; } if (pc.kind === "bottom") { q.tuck = true; q.waist = Math.min(pc.waist, 0.5); return q; } if (i) return pc;
      ["drape", "sleeve", "slit", "slitW", "tail", "collar", "print"].forEach(function (k) { if (T[k] !== undefined) q[k] = T[k]; }); q.hem = 0.13; q.fit = 0.014; return q;
    });
  }
  function sashField(pc, j, mp) {
    var w = pc.width || 0.1, sh = j.shL, frontZ = j.hips[2];
    var a = [sh[0] * 0.7, sh[1] + 0.01, 0], bR = [-mp.hipHalf * 0.75, j.hips[1] + 0.02, 0];
    var backTop = [sh[0] * 0.55, sh[1] + 0.01, 0], backBot = [sh[0] * 0.55, j.hips[1] + 0.1, 0];
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg !== 0 && !(reg === 1 && mp.along[i] < 0.06 && mp.side[i] > 0)) return -1;
      var p = [x, y, 0];
      if (z >= frontZ - 0.02) return w - segDist(p, a, bR);
      return w * 0.95 - segDist(p, backTop, backBot);
    };
  }

  function bikiniBottomField(pc, j, mp) {
    var lowY = Math.max(j.hips[1] + 0.035, mp.crotchY + 0.13);
    return function (i, x, y, z) {
      var reg = mp.reg[i];
      if (reg === 1 || reg === 3 || reg === 4 || reg === 5) return -1;
      if (y > lowY + 0.02 || y < mp.crotchY - 0.04) return -1;
      var front = z > j.hips[2];
      var t = smooth01(mp.crotchY + 0.01, lowY, y);
      var w = (front ? 0.03 : 0.045) + (mp.hipHalf * (front ? 0.82 : 0.95) - (front ? 0.03 : 0.045)) * Math.pow(t, front ? 1.6 : 1.1);
      var tri = Math.min(lowY - y, w - Math.abs(x));
      if (reg === 2) tri = Math.min(tri, 0.06 - mp.along[i]);
      var strap = 0.008 - Math.abs(y - (lowY - 0.008));
      return Math.max(tri, strap);
    };
  }

  /* ------------------------------------------------------------ shading */
  var VERT_PARS = "attribute float aCut;\nvarying float vCut;\nvarying vec3 vRest;\nvarying vec3 vRestN;\n";
  var FRAG_PARS = [
    "varying float vCut; varying vec3 vRest; varying vec3 vRestN;",
    "uniform vec3 uColor; uniform vec3 uColor2; uniform float uFab; uniform float uStyle; uniform float uPrint;",
    "uniform float uWaistY; uniform float uHipsY; uniform float uChestY; uniform float uLegX; uniform float uSoleY; uniform float uHemY; uniform vec3 uBackRise;",
    "float gH; vec3 gCol; float gRough;",
    "float wHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    "float wNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z); }",
    // anti-aliased periodic pattern: fades to its average once a period is sub-pixel
    "float wWave(float ph){ float w = fwidth(ph); return mix(0.5 + 0.5 * sin(ph), 0.5, clamp(w * 0.35, 0.0, 1.0)); }",
    "float wLine(float d, float width){ float w = max(fwidth(d), 1e-5); return 1.0 - smoothstep(width - w, width + w, abs(d)); }",
    "float wDash(float s, float per){ float ph = fract(s / per); float w = fwidth(s / per); return mix(step(0.45, ph), 0.55, clamp(w * 2.0, 0.0, 1.0)); }",
    "void garment(){",
    "  vec3 p = vRest; vec3 n = normalize(vRestN);",
    "  float legs = step(p.y, uHipsY - 0.04);",
    "  float cx = legs > 0.5 ? sign(p.x) * uLegX : 0.0;",
    "  float ang = atan(p.x - cx, p.z);",
    "  float circ = ang * (legs > 0.5 ? 0.065 : 0.14);",   // metres round the limb/torso
    "  vec3 col = uColor; float h = 0.0; float rough = 0.85;",
    "  float nz = wNoise(p * 160.0);",
    "  if (uFab < 0.5) { h = 0.25 * wNoise(p * 900.0); rough = 0.88; col *= 0.96 + 0.06 * nz; }",
    "  else if (uFab < 1.5) { float r = wWave(circ * 6.283 / 0.0045); h = r; rough = 0.86; col *= 0.9 + 0.12 * r; }",
    "  else if (uFab < 2.5) {",
    "    float tw = wWave((circ + p.y) * 6.283 / 0.006); h = tw * 0.8 + 0.3 * wNoise(p * 700.0);",
    "    float fade = 0.75 + 0.5 * wNoise(vec3(p.x * 9.0, p.y * 3.0, p.z * 9.0));",
    "    float front = smoothstep(0.2, 0.8, n.z);",
    "    float whisk = front * legs * wLine(fract((p.y - uHipsY) * 22.0 + abs(p.x) * 6.0) - 0.5, 0.06) * smoothstep(uHipsY - 0.02, uHipsY - 0.12, p.y) * smoothstep(uHipsY - 0.3, uHipsY - 0.15, p.y);",
    "    col *= (0.82 + 0.22 * tw) * fade; col = mix(col, vec3(0.86, 0.9, 0.95), (front * 0.12 + whisk * 0.25) * legs); rough = 0.92; }",
    "  else if (uFab < 3.5) { h = 0.5 * wNoise(p * 420.0); rough = 0.97; col *= 0.92 + 0.12 * wNoise(p * 60.0); }",
    "  else if (uFab < 4.5) { h = 0.12 * wNoise(p * 1400.0); rough = 0.42; col *= 0.95 + 0.06 * nz; }",
    "  else if (uFab < 5.5) { h = 0.05 * wNoise(vec3(p.x * 40.0, p.y * 900.0, p.z * 40.0)); rough = 0.26; col *= 0.92 + 0.1 * wNoise(vec3(p.x * 30.0, p.y * 4.0, p.z * 30.0)); }",
    "  else if (uFab < 6.5) { float gr = wNoise(p * 1800.0); h = 0.5 * gr; rough = 0.38 + 0.25 * gr; col *= 0.85 + 0.3 * wNoise(p * 70.0); }",
    "  else if (uFab < 7.5) { float tw = wWave((circ - p.y) * 6.283 / 0.004); h = 0.4 * tw; rough = 0.78; col *= 0.94 + 0.08 * tw; }",
    "  else { float wv = wWave(circ * 6.283 / 0.003) * wWave(p.y * 6.283 / 0.003); h = 0.6 * wv; rough = 0.9; col *= 0.9 + 0.14 * wv + 0.06 * nz; }",
    // hems: a folded band with a stitch line near every cut edge
    "  float hem = smoothstep(0.016, 0.006, vCut);",
    "  float stitch = wLine(vCut - 0.011, 0.0009) * wDash(circ + p.y, 0.006);",
    "  col *= 1.0 - 0.08 * hem; h += 0.6 * hem - 0.8 * stitch;",
    "  vec3 thread = uStyle == 5.0 || uStyle == 6.0 ? uColor2 : uColor * 0.7;",
    "  col = mix(col, thread, stitch * 0.85);",
    // waistband on bottoms
    "  if (uWaistY > 0.0) { float wy = uWaistY + uBackRise.x * smoothstep(uBackRise.y, uBackRise.z, p.z);",   // (higher over the back)
    "    float wb = smoothstep(wy - 0.042, wy - 0.036, p.y);",
    "    col *= 1.0 - 0.05 * wb; h += 0.3 * wb;",
    "    float ws = wLine(p.y - (wy - 0.039), 0.0009) * wDash(circ, 0.006); col = mix(col, thread, ws * 0.85); }",
    // jeans / trousers / cargo: side seams, fly, pockets
    "  if (uStyle == 5.0 || uStyle == 6.0 || uStyle == 10.0) {",
    "    float side = 1.0 - smoothstep(0.05, 0.09, abs(n.z));",
    "    float below = step(p.y, uWaistY - 0.04);",
    "    col *= 1.0 - 0.15 * side * below; h -= 0.5 * side * below;",
    "    if (uStyle != 10.0) {",
    "      float fly = step(0.0, n.z) * step(uWaistY - 0.19, p.y) * step(p.y, uWaistY - 0.04);",
    "      float fx = p.x - 0.03; float fc = length(vec2(fx, max(0.0, (uWaistY - 0.16) - p.y)));",
    "      float jline = fly * (p.y > uWaistY - 0.16 ? wLine(fx, 0.0009) : wLine(fc - 0.0, 0.0012));",
    "      col = mix(col, thread, jline * 0.85 * wDash(p.y, 0.005));",
    "      float fr = step(0.15, n.z) * step(uWaistY - 0.1, p.y);",
    "      float pk = length(vec2(abs(p.x) - 0.02, p.y - uWaistY)) - 0.095;",
    "      col = mix(col, thread, fr * wLine(pk, 0.001) * 0.8);",
    "      float bk = step(n.z, -0.2) * legs * 0.0 + step(n.z, -0.2);",
    "      vec2 q = vec2(abs(p.x) - 0.075, p.y - (uWaistY - 0.13));",
    "      float pocket = max(abs(q.x) - 0.06 + max(0.0, -q.y) * 0.25, abs(q.y) - 0.065);",
    "      col = mix(col, thread, bk * wLine(pocket, 0.0012) * 0.85); h -= bk * wLine(pocket, 0.002) * 0.6; }",
    "    if (uStyle == 6.0) {",
    "      vec2 c = vec2(atan(p.x - cx, p.z) * sign(p.x), p.y - (uHipsY - 0.28));",
    "      float cp = max(abs(c.x - 1.5) * 0.065 - 0.065, abs(c.y) - 0.08);",
    "      float on = smoothstep(0.003, 0.0, cp) * legs;",
    "      col = mix(col, uColor2, on * 0.25); h += on * 0.6; col = mix(col, thread, wLine(cp, 0.001) * legs * 0.9);",
    "      float flap = wLine(c.y - 0.065, 0.0012) * step(cp, 0.0) * legs; col *= 1.0 - flap * 0.3; } }",
    // hoodie: kangaroo pocket, ribbed cuffs and hem, drawcords
    "  if (uStyle == 2.0) {",
    "    float rb = smoothstep(0.07, 0.05, vCut); col *= 1.0 - 0.1 * rb * wWave(circ * 6.283 / 0.004); h += rb * 0.8 * wWave(circ * 6.283 / 0.004);",
    "    vec2 q = vec2(p.x, p.y - (uHemY + 0.12)); float kp = max(abs(q.x) - 0.12 + max(0.0, q.y) * 0.6, abs(q.y) - 0.07);",
    "    float fr = step(0.2, n.z); col = mix(col, uColor * 0.8, fr * wLine(kp, 0.0015)); h -= fr * wLine(kp, 0.0025);",
    "    float cord = fr * step(uChestY + 0.03, p.y) * step(p.y, uChestY + 0.16) * max(wLine(p.x - 0.035, 0.0025), wLine(p.x + 0.035, 0.0025));",
    "    col = mix(col, vec3(0.95), cord); h += cord; }",
    // blazer / leather jacket: lapels, buttons or zipper, pocket flaps
    "  if (uStyle == 3.0 || uStyle == 4.0) {",
    "    float fr = step(0.3, n.z);",
    "    float lap = fr * smoothstep(0.045, 0.035, vCut) * step(uChestY - 0.06, p.y);",
    "    col *= 1.0 - 0.12 * lap; h += lap * 0.5 + wLine(vCut - 0.04, 0.001) * fr * 0.8;",
    "    if (uStyle == 3.0) {",
    "      float bt = fr * (1.0 - smoothstep(0.006, 0.008, length(vec2(p.x, p.y - (uHipsY + 0.13)))));",
    "      col = mix(col, uColor2, bt); h += bt * 1.5;",
    "      float flap = fr * step(0.06, abs(p.x)) * step(abs(p.x), 0.14) * wLine(p.y - (uHipsY + 0.02), 0.0012);",
    "      col *= 1.0 - flap * 0.35; }",
    "    else {",
    "      float zp = fr * wLine(vCut - 0.006, 0.0025) * step(p.y, uChestY + 0.1);",
    "      col = mix(col, uColor2, zp * (0.6 + 0.4 * wWave(p.y * 6.283 / 0.003))); h += zp;",
    "      rough = mix(rough, 0.25, zp); } }",
    // tees: chest graphic or breton stripes
    "  if (uPrint > 0.5 && uPrint < 1.5) { vec2 q = vec2(p.x, p.y - (uChestY - 0.01)); float fr = step(0.3, n.z);",
    "    float ring = wLine(length(q) - 0.045, 0.006) + (1.0 - smoothstep(0.022, 0.024, length(q)));",
    "    col = mix(col, uColor2, clamp(ring, 0.0, 1.0) * fr); }",
    "  if (uPrint > 1.5 && uPrint < 2.5) { float st = step(0.5, fract(p.y / 0.026)); col = mix(col, uColor2, st * step(p.y, uChestY + 0.07)); }",
    // a broad band over the chest; a small breast pocket; shoulders of another colour
    "  if (uPrint > 2.5 && uPrint < 3.5) col = mix(col, uColor2, smoothstep(0.032, 0.029, abs(p.y - uChestY + 0.01)) + smoothstep(0.0035, 0.002, abs(abs(p.y - uChestY + 0.01) - 0.042)));",
    "  if (uPrint > 3.5 && uPrint < 4.5) { vec2 q = vec2(p.x - 0.05, p.y - uChestY); float b = max(abs(q.x) - 0.026, abs(q.y) - 0.03), fr = step(0.3, n.z); col = mix(col, uColor2, fr * (wLine(b, 0.0012) + step(b, 0.0) * step(0.02, q.y))); }",
    "  if (uPrint > 4.5 && uPrint < 5.5) { col = mix(col, uColor2, smoothstep(0.035, 0.037, p.y - uChestY)); }",
    // a man's shirt: button strip, buttons, a pocket on the left; in uniform two, with flaps, a name badge, shoulder flaps, a belt
    "  if (uPrint > 9.5 && uPrint < 11.5) { float fr = step(0.25, n.z), uni = step(10.5, uPrint);",
    "    float ps = wLine(abs(p.x) - 0.014, 0.0008) * fr; col *= 1.0 - 0.3 * ps; h += fr * smoothstep(0.015, 0.013, abs(p.x)) * 0.5;",
    "    vec2 b = vec2(p.x, (fract((p.y - uChestY) / 0.085) - 0.5) * 0.085); float bt = fr * (1.0 - smoothstep(0.0042, 0.0055, length(b))); col = mix(col, mix(uColor * 0.45 + 0.12, vec3(0.16, 0.11, 0.05), uni), bt); h += bt;",
    "    vec2 q = vec2(uni > 0.5 ? abs(p.x) - 0.072 : p.x - 0.072, p.y - uChestY + 0.012); float pk = max(abs(q.x) - 0.036, abs(q.y) - 0.044), pf = fr * step(pk, 0.004); col *= 1.0 - 0.38 * fr * wLine(pk, 0.0011); h += pf * 0.4;",
    "    col *= 1.0 - uni * pf * (0.45 * wLine(q.y - 0.02 + 0.25 * (0.036 - abs(q.x)) * 0.6, 0.0014)); float pb = uni * pf * (1.0 - smoothstep(0.003, 0.0045, length(q - vec2(0.0, 0.012)))); col = mix(col, vec3(0.5, 0.36, 0.12), pb);",
    "    float nb = uni * fr * step(abs(p.x - -0.072), 0.028) * step(abs(p.y - uChestY - 0.045), 0.0075); col = mix(col, vec3(0.015), nb); col = mix(col, vec3(0.75), nb * step(abs(p.y - uChestY - 0.045), 0.002) * step(abs(p.x + 0.072), 0.02));",
    "    float ep = uni * step(0.45, n.y) * step(0.07, abs(p.x)) * step(abs(p.x), 0.165) * step(abs(p.z - (-0.01)), 0.024) * step(uChestY + 0.08, p.y); col = mix(col, uColor * 0.42, ep); h += ep;",
    "    col = mix(col, vec3(0.55, 0.42, 0.16), ep * step(abs(abs(p.x) - 0.14), 0.007) * step(abs(p.z + 0.01), 0.012));",
    "    float by = p.y - uHipsY - 0.10, bl = uni * smoothstep(0.021, 0.020, abs(by)); if (uni > 0.5 && by < -0.02) col *= uColor2 / max(uColor, vec3(0.01)); col = mix(col, vec3(0.075, 0.035, 0.016) * (0.8 + 0.4 * nz), bl); rough = mix(rough, 0.42, bl); h += bl;",
    "    float bk = uni * step(0.4, n.z) * step(abs(p.x), 0.026) * step(abs(by), 0.017); col = mix(col, vec3(0.62, 0.46, 0.17), bk * step(0.006, 0.026 - abs(p.x) > 0.017 - abs(by) ? abs(by) - 0.005 : abs(p.x) - 0.013)); }",
    "  if (uPrint > 11.5) { float bl = smoothstep(0.045, 0.043, abs(p.y - uWaistY + 0.02)); float bk = bl * step(0.3, n.z) * step(abs(p.x), 0.027), hole = step(abs(p.x), 0.016) * step(abs(p.y - uWaistY + 0.022), 0.010); col = mix(col, uColor2 * (0.85 + 0.3 * nz), bl); rough = mix(rough, 0.45, bl); h += bl; col = mix(col, vec3(0.60, 0.44, 0.15), bk * (1.0 - hole)); }",
    // shoes: soles, toe caps, laces
    "  if (uStyle == 8.0) {",
    "    float sole = 1.0 - smoothstep(uSoleY - 0.002, uSoleY, p.y);",
    "    col = mix(col, uColor2, sole); rough = mix(rough, 0.7, sole); h += sole * 0.5 * wWave(p.y * 6.283 / 0.004);",
    "    float top = step(0.45, n.y) * step(0.0, n.z);",
    "    float lace = top * step(abs(p.x - sign(p.x) * uLegX * 0.9), 0.022) * wWave((p.z + abs(p.x - sign(p.x) * uLegX * 0.9)) * 6.283 / 0.012);",
    "    col = mix(col, uColor2 * 0.95, lace * 0.9); h += lace; }",
    "  gCol = col; gH = h; gRough = rough; }"
  ].join("\n");

  var VERT_PARS_BODY = "attribute float aHide;\nvarying float vHide;\nattribute float aNail;\nvarying float vNail;\n";

  function garmentMaterial(pc, j, mp) {
    var fab = FAB[pc.fabric] !== undefined ? FAB[pc.fabric] : 0;
    var style = STYLE[pc.style] !== undefined ? STYLE[pc.style] : 0;
    if (pc.kind === "shoes") style = STYLE.shoes;
    if (pc.kind === "skirt") style = STYLE.skirt;
    var hemY = j.hips[1] + 0.02 + ((mp.apexL[1] - 0.07) - j.hips[1] - 0.02) * (pc.hem || 0);
    var u = {
      uColor: { value: new THREE.Color(hex(pc.color)).convertSRGBToLinear() },
      uColor2: { value: new THREE.Color(hex(pc.color2 !== undefined ? pc.color2 : pc.color)).convertSRGBToLinear() },
      uFab: { value: fab }, uStyle: { value: style }, uPrint: { value: pc.print || 0 },
      uWaistY: { value: pc.kind === "bottom" ? j.hips[1] + 0.02 + 0.13 * pc.waist : -1 },
      uHipsY: { value: j.hips[1] }, uChestY: { value: mp.apexL[1] }, uHemY: { value: hemY },
      uLegX: { value: Math.abs(j.knL[0] - j.knR[0]) / 2 }, uBackRise: { value: new THREE.Vector3(pc.kind === "bottom" ? pc.backRise || 0 : 0, backZ(mp)[0], backZ(mp)[1]) },
      uSoleY: { value: mp.minY + (pc.chunky ? 0.045 : (pc.style === "boot" ? 0.03 : 0.022)) }
    };
    return makeGarmentMat(u);
  }
  function makeGarmentMat(u) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
    m.skinning = true;
    m.extensions = { derivatives: true };
    m.userData.garment = u;
    m.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.vertexShader = VERT_PARS + sh.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = aCut; vRest = position; vRestN = objectNormal;");
      sh.fragmentShader = FRAG_PARS + "\n" + sh.fragmentShader
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vCut < 0.0) discard;\ngarment();")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = gCol;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
        .replace("#include <normal_fragment_begin>", [
          "#include <normal_fragment_begin>",
          "{ vec3 dpx = dFdx(-vViewPosition); vec3 dpy = dFdy(-vViewPosition);",
          "  float hx = dFdx(gH) * 0.0012; float hy = dFdy(gH) * 0.0012;",
          "  vec3 gR1 = cross(dpy, normal); vec3 gR2 = cross(normal, dpx); float gDet = dot(dpx, gR1);",
          "  vec3 grad = sign(gDet) * (hx * gR1 + hy * gR2); normal = normalize(abs(gDet) * normal - grad);",
          "  if (!gl_FrontFacing) diffuseColor.rgb *= 0.55; }"].join("\n"));
    };
    m.customProgramCacheKey = function () { return "lvs-garment-3"; };
    return m;
  }
  /* A copy of a garment's material in other colours (the crowd shares one
     garment mesh per outfit and gives each person their own colours). */
  function tintGarment(m, color, color2, color3) {
    if (m.userData.sareeU && LVS.Saree) return LVS.Saree.tint(m, color, color2);         // 🥻 (js/05i-saree.js)
    if ((m.userData.sareeBlouseU || m.userData.sareeDori) && LVS.Saree && LVS.Saree.tintBlouse) return LVS.Saree.tintBlouse(m, color, color2, color3);   // 🥻 its blouse and dori
    if (m.userData.sareeBlouse && color3 !== undefined && color3 !== null) { color = color3; color2 = color3; }
    var u = m.userData.garment, v = {};
    if (!u) return m;
    for (var k in u) v[k] = { value: u[k].value && u[k].value.clone ? u[k].value.clone() : u[k].value };
    if (color !== undefined && color !== null) v.uColor.value = new THREE.Color(hex(color)).convertSRGBToLinear();
    if (color2 !== undefined && color2 !== null) v.uColor2.value = new THREE.Color(hex(color2)).convertSRGBToLinear();
    var nm = makeGarmentMat(v); if (m.userData.sareeBlouse) nm.userData.sareeBlouse = true;
    return nm;
  }

  /* The body's own look, drawn in its shader (js/05e-fashionstudio.js sets it):
     - nail polish where aNail is painted (1 = finger nails, 2 = toe nails): colour, gloss, and
       fingers / toes each on or off;
     - makeup from the face's landmarks (bind space, the face module measures them): lipstick,
       blush on the cheeks, eyeshadow over the upper lids and a thin eyeliner at the lash line.
     All amounts start at 0 except the nails (a deep red where a character has them painted). */
  function lookUniforms(body) {
    if (body.userData.lvsLook) return body.userData.lvsLook;
    var v3 = function (x, y, z) { return new THREE.Vector3(x || 0, y || 0, z || 0); }, v4 = function () { return new THREE.Vector4(0, 0, 0, 0); };
    var U = body.userData.lvsLook = {
      uNailCol: { value: new THREE.Color(0x8c0a1e).convertSRGBToLinear() }, uNailF: { value: 1 }, uNailT: { value: 1 }, uNailRough: { value: 0.38 },
      uLip: { value: v4() }, uMouth: { value: v4() }, uMouthR: { value: v4() },
      uBlush: { value: v4() }, uCheekL: { value: v4() }, uCheekR: { value: v4() },
      uShadow: { value: v4() }, uEyeL: { value: v4() }, uEyeR: { value: v4() }, uLiner: { value: 0 }
    };
    return U;
  }
  var LOOK_FRAG = [
    "uniform vec3 uNailCol; uniform float uNailF, uNailT, uNailRough;",
    "uniform vec4 uLip, uMouth, uMouthR, uBlush, uCheekL, uCheekR, uShadow, uEyeL, uEyeR; uniform float uLiner;",
    "varying vec3 vBind; varying vec3 vBindN;",
    "float lvsNailK = 0.0, lvsLipK = 0.0;",
    "vec3 lvsLook(vec3 col) {",
    "  float nf = vNail <= 1.2 ? vNail : 0.0, nt = vNail > 1.2 ? vNail - 1.0 : 0.0;",
    "  lvsNailK = smoothstep(0.25, 0.6, nf * uNailF + nt * uNailT);",
    "  col = mix(col, uNailCol, lvsNailK);",
    "  vec3 q = vBind; float front = step(0.05, vBindN.z);",
    "  if (uLip.a > 0.0) { vec2 d = (q.xy - uMouth.xy) / uMouthR.xy;",
    "    lvsLipK = (1.0 - smoothstep(0.62, 1.0, length(d))) * step(uMouth.z - uMouthR.z, q.z) * front * uLip.a;",
    "    col = mix(col, uLip.rgb * (0.7 + 0.4 * dot(col, vec3(0.3, 0.5, 0.2))), lvsLipK * 0.96); }",
    "  if (uBlush.a > 0.0) { float k = (1.0 - smoothstep(0.15, 1.0, length(q - uCheekL.xyz) / uCheekL.w)) + (1.0 - smoothstep(0.15, 1.0, length(q - uCheekR.xyz) / uCheekR.w));",
    "    col = mix(col, uBlush.rgb, clamp(k, 0.0, 1.0) * front * uBlush.a * 0.42); }",
    "  for (int i = 0; i < 2; i++) { vec4 E = i == 0 ? uEyeL : uEyeR; if (E.w <= 0.0) continue; float s = E.w;",
    "    float ax = abs(q.x - E.x) / (0.022 * s), inZ = step(E.z - 0.022 * s, q.z) * front;",
    "    if (uShadow.a > 0.0) { vec2 d = vec2(ax, (q.y - (E.y + 0.0145 * s)) / (0.0075 * s));",
    "      float k = (1.0 - smoothstep(0.5, 1.0, length(d))) * smoothstep(E.y + 0.0085 * s, E.y + 0.0105 * s, q.y) * inZ;",
    "      col = mix(col, uShadow.rgb, k * uShadow.a * 0.75); }",
    "    if (uLiner > 0.0) { float yl = E.y + 0.0098 * s + 0.003 * s * pow(max(0.0, ax - 0.4), 2.0) * sign(q.x - E.x) * sign(E.x - uMouth.x);",
    "      float k = (1.0 - smoothstep(0.0006 * s, 0.0014 * s, abs(q.y - yl))) * (1.0 - smoothstep(1.0, 1.25, ax)) * inZ;",
    "      col = mix(col, vec3(0.015, 0.012, 0.014), k * uLiner); }",
    "  }",
    "  return col; }"].join("\n");
  function patchBodyMaterial(body) {
    var mats = Array.isArray(body.material) ? body.material : [body.material], U = lookUniforms(body);
    mats.forEach(function (m) {
      if (m.userData.lvsHide) return;
      m.userData.lvsHide = true;
      var prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);      // keep "this": the soft-body hook before it reads this.userData
        for (var k in U) sh.uniforms[k] = U[k];
        sh.vertexShader = VERT_PARS_BODY + "varying vec3 vBind; varying vec3 vBindN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvHide = aHide; vNail = aNail; vBind = position; vBindN = normal;");
        sh.fragmentShader = "varying float vHide;\nvarying float vNail;\n" + LOOK_FRAG + "\n" + sh.fragmentShader
          .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vHide > 0.5) discard;")
          .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = lvsLook(diffuseColor.rgb);")
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, uNailRough, lvsNailK), 0.3, lvsLipK * 0.8);");
      };
      m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : "") + "|lvs-body-look-1"; };
      m.needsUpdate = true;
    });
  }
  /* Set a body's look. look = { nails: { color, fingers, toes, gloss }, makeup: { lip: { color, a },
     blush: {...}, shadow: {...}, liner: a } }; F: the face (LVS.Face.ensure) for where things go. */
  function setLook(body, look, F) {
    if (!body) return;
    patchBodyMaterial(body);
    var U = lookUniforms(body), c = function (hex) { return new THREE.Color(hex).convertSRGBToLinear(); };
    var N = (look && look.nails) || {};
    if (N.color) U.uNailCol.value.copy(c(N.color));
    U.uNailF.value = N.fingers === false ? 0 : 1; U.uNailT.value = N.toes === false ? 0 : 1;
    U.uNailRough.value = N.gloss !== undefined ? 0.75 - 0.6 * N.gloss : 0.38;
    var M = (look && look.makeup) || {};
    var put = function (u, o) { var col = c(o && o.color || "#000000"); u.value.set(col.r, col.g, col.b, (o && o.a) || 0); };
    put(U.uLip, M.lip); put(U.uBlush, M.blush); put(U.uShadow, M.shadow); U.uLiner.value = M.liner || 0;
    if (F && F.eyeL && F.eyeR) {
      var s = F.s, mx = F.mcx !== undefined ? F.mcx : F.cx, L = M.lipSize || 1;
      U.uMouth.value.set(mx, F.mouthY + 0.0005 * s, F.mz, s);
      U.uMouthR.value.set(F.mw * 0.53 * L, 0.0088 * s * L, 0.014 * s, 0);
      var eL = F.eyeL, eR = F.eyeR, out = function (e) { return e[0] + (e[0] - F.cx) * 0.35; };
      U.uCheekL.value.set(out(eL), F.eyeY - 0.03 * s, eL[2] + 0.004 * s, 0.022 * s);
      U.uCheekR.value.set(out(eR), F.eyeY - 0.03 * s, eR[2] + 0.004 * s, 0.022 * s);
      U.uEyeL.value.set(eL[0], eL[1], eL[2] + 0.01 * s, s); U.uEyeR.value.set(eR[0], eR[1], eR[2] + 0.01 * s, s);
    } else { U.uLip.value.w = 0; U.uBlush.value.w = 0; U.uShadow.value.w = 0; U.uLiner.value = 0; U.uEyeL.value.w = 0; U.uEyeR.value.w = 0; }
  }

  /* Red nail polish on the toes and fingertips (a per-vertex mask, aNail):
     the end bone of the toes / fingers / thumbs, the last few mm towards
     the tip of each toe or finger (measured strip by strip across the
     foot or hand, so short toes get their own tips), on the top side
     (toes: facing up; fingers: the back of the hand). */
  function paintNails(rig, body) {
    body = body || bodyOf(rig);
    if (!body || !body.skeleton) return;
    var g = body.geometry, pos = g.attributes.position, n = pos.count, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array;
    if (!g.attributes.normal) g.computeVertexNormals();
    var nr = g.attributes.normal, P = pos.array, N = nr.array;
    var M = new Float32Array(n), inv = body.skeleton.boneInverses;
    var bp = function (b) { if (!inv[b]) return null; var m = inv[b].clone(); if (m.invert) m.invert(); else m.getInverse(inv[b]); return new THREE.Vector3().setFromMatrixPosition(m); };
    var dom = new Int16Array(n).fill(-1);
    for (var i = 0; i < n; i++) { var bw = 0.45, b = -1; for (var k = 0; k < 4; k++) if (sw[i * 4 + k] > bw) { bw = sw[i * 4 + k]; b = si[i * 4 + k]; } dom[i] = b; }
    // one group of vertices: axis a (towards the tips), up u (the nail side), across c
    var group = function (bones, a, u, nailLen, upMin, val) { val = val || 1;
      var c = new THREE.Vector3().crossVectors(a, u).normalize(), L = [];
      for (var i = 0; i < n; i++) if (bones.indexOf(dom[i]) >= 0) L.push(i);
      if (!L.length) return;
      var SW = 0.004, tip = {}, key = function (i) { return Math.floor((P[i * 3] * c.x + P[i * 3 + 1] * c.y + P[i * 3 + 2] * c.z) / SW); };
      var along = function (i) { return P[i * 3] * a.x + P[i * 3 + 1] * a.y + P[i * 3 + 2] * a.z; };
      L.forEach(function (i) { var k = key(i), s = along(i); if (tip[k] === undefined || s > tip[k]) tip[k] = s; });
      L.forEach(function (i) {
        var k = key(i), t = Math.max(tip[k], tip[k - 1] === undefined ? -1e9 : tip[k - 1] - 0.002, tip[k + 1] === undefined ? -1e9 : tip[k + 1] - 0.002);
        var s = along(i), up = N[i * 3] * u.x + N[i * 3 + 1] * u.y + N[i * 3 + 2] * u.z, fw = N[i * 3] * a.x + N[i * 3 + 1] * a.y + N[i * 3 + 2] * a.z;
        if (s > t - nailLen && up > upMin && fw < 0.75) M[i] = val;
      });
    };
    // toes: forward is +z, the nails face up
    [21, 22].forEach(function (b) { group([b], new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), 0.009, 0.3, 2); });   // (2: toe nails)
    // fingers and thumbs: along the end joint, the nails on the back of the hand
    [[13, 15, 16, 23, 24, 25, 1], [14, 17, 18, 26, 27, 28, -1]].forEach(function (h) {
      var w = bp(h[0]), kn = bp(h[1]), th = bp(h[2]), f2 = bp(h[3]), f3 = bp(h[4]), t2 = bp(h[5]);
      if (!w || !kn || !th || !f3) return;
      var a = new THREE.Vector3().subVectors(kn, w).normalize();
      var tu = new THREE.Vector3().subVectors(th, w); tu.addScaledVector(a, -tu.dot(a)).normalize();
      var palm = h[6] > 0 ? new THREE.Vector3().crossVectors(a, tu) : new THREE.Vector3().crossVectors(tu, a);
      var back = palm.normalize().negate();
      // every finger chain under this hand (some rigs give each finger its own bones), thumb apart
      var bones = body.skeleton.bones, hand = bones[h[0]], thumbs = [bones[h[2]], bones[h[5]]];
      bones.forEach(function (e, ei) {
        if (!e.parent || e.children.some(function (c) { return c.isBone; })) return;     // finger tips only
        var up = e, inThumb = false, under = false;
        while (up) { if (thumbs.indexOf(up) >= 0) inThumb = true; if (up === hand) { under = true; break; } up = up.parent; }
        if (!under || inThumb || e === hand) return;
        var pi = bones.indexOf(e.parent), pe = bp(ei), pp = bp(pi); if (!pe || !pp) return;
        var da = new THREE.Vector3().subVectors(pe, pp); if (da.length() < 1e-4) return; da.normalize();
        var db = back.clone().addScaledVector(da, -back.dot(da)).normalize();
        group(pi === h[0] ? [ei] : [pi, ei], da, db, 0.007, 0.25);
      });
      if (t2) { var ta = new THREE.Vector3().subVectors(t2, th).normalize(); var tb = back.clone().addScaledVector(ta, -back.dot(ta)).normalize(); group([h[5]], ta, tb, 0.007, 0.1); }
    });
    g.setAttribute("aNail", new THREE.BufferAttribute(M, 1));
    if (!g.attributes.aHide) g.setAttribute("aHide", new THREE.BufferAttribute(new Float32Array(n), 1));
    patchBodyMaterial(body);
    var cnt = 0; for (var q = 0; q < n; q++) cnt += M[q] > 0 ? 1 : 0; return cnt;
  }

  /* ------------------------------------------------------------- build */
  /* The anatomy the game's own bodies have as meshes of their own ("SkinGenital", "SkinAnus":
     Naina, Zara, Carol, the Male, the N6 grown-ups) stands off the skin, so the skin under the
     clothes hiding it is not enough: under a bottom, a skirt, a saree, a bikini bottom or a
     garment from a file it is not drawn at all (as the city's people's: js/06d-population.js), and
     it comes back only when the clothes come off. */
  var ANATOMY = /^(SkinGenital|SkinAnus)$/, COVERS = { bottom: 1, skirt: 1, saree: 1, bikiniBottom: 1 };
  function coverAnatomy(rig, outfit) {
    if (!rig.root) return;
    var cov = !!outfit && (outfit.pieces || []).some(function (pc) { return COVERS[pc.kind] || (pc.kind === "glb" && pc.part !== "shoes"); });
    rig.root.traverse(function (o) {
      if (!o.isMesh || o.userData.isCloth || !o.material || Array.isArray(o.material) || !ANATOMY.test(o.material.name || "")) return;
      if (cov) { if (o.visible) { o.visible = false; o.userData.lvsCovered = true; } }
      else if (o.userData.lvsCovered) { o.visible = true; o.userData.lvsCovered = false; }
    });
  }

  function removeCloth(rig) {
    if (rig._cloth) rig._cloth.forEach(function (c) {
      if (c.parent) c.parent.remove(c);
      // the body's own skin weights and normals, which a garment made from her surface shares:
      // never freed with the garment (dispose() deletes the GPU buffers of every attribute it holds,
      // and the body still draws from them)
      (c.geometry.userData.lvsShared || []).forEach(function (k) { c.geometry.deleteAttribute(k); });
      c.geometry.dispose(); c.material.dispose();
    });
    rig._cloth = [];
    rig._sareeOn = false;    // 🥻 (her stance: js/08-animator.js)
    rig._outfit = null;      // she wears nothing now ("None"): nothing may put the last outfit back
    coverAnatomy(rig, null);
    if (LVS.GlbCloth) LVS.GlbCloth.clear(rig);
    // nothing hidden any more: the body, its parts and the skin pieces round it
    if (rig.root) skinMeshes(rig).forEach(function (o) {
      var ah = o.geometry.attributes.aHide; if (!ah) return;
      ah.array.fill(0); ah.needsUpdate = true;
    });
    if (rig._dressProxy && rig._dressProxy.mesh.geometry.attributes.aHide) rig._dressProxy.mesh.geometry.attributes.aHide.array.fill(0);
    bareSync(rig);
  }
  // 🧍 one of the six grown-ups with their own clothes off (js/06cb-n6bare.js): their parts as the outfit says
  function bareSync(rig) { if (rig && rig._n6Bare && LVS.N6Bare) LVS.N6Bare.sync(rig); }

  function addCloth(rig, body, geo, mat) {
    geo.userData.lvsShared = Object.keys(geo.attributes).filter(function (k) { return geo.attributes[k] === body.geometry.attributes[k]; });
    var cloth = new THREE.SkinnedMesh(geo, mat);
    cloth.userData.isCloth = true;
    cloth.castShadow = true;
    cloth.frustumCulled = false;
    body.parent.add(cloth);
    cloth.bind(body.skeleton, body.bindMatrix);
    rig._cloth.push(cloth);
    return cloth;
  }

  // welded vertex neighbours (the glTF splits vertices at UV seams), cached per body
  function weldAdj(geo, mp) {
    if (mp._adj) return mp._adj;
    var pos = geo.attributes.position, n = pos.count, key = {}, wid = new Int32Array(n), cnt = 0;
    for (var i = 0; i < n; i++) {
      var k = Math.round(pos.getX(i) * 2e4) + "," + Math.round(pos.getY(i) * 2e4) + "," + Math.round(pos.getZ(i) * 2e4);
      if (key[k] === undefined) key[k] = cnt++;
      wid[i] = key[k];
    }
    var sets = []; for (var c = 0; c < cnt; c++) sets.push([]);
    var idx = geo.index.array;
    for (var t = 0; t < idx.length; t += 3) for (var e = 0; e < 3; e++) {
      var a = wid[idx[t + e]], b = wid[idx[t + (e + 1) % 3]];
      if (sets[a].indexOf(b) < 0) sets[a].push(b);
      if (sets[b].indexOf(a) < 0) sets[b].push(a);
    }
    mp._adj = { wid: wid, cnt: cnt, nb: sets };
    return mp._adj;
  }
  // fabric bridges small bumps (nipples, under-bust creases) instead of shrink-wrapping them
  function smoothChest(geo, mp, j, puffed, strength, iters) {
    if (!geo.index) return;
    var A = weldAdj(geo, mp), pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count;
    var P = new Float32Array(A.cnt * 3), W = new Float32Array(A.cnt), cntv = new Float32Array(A.cnt), i, c;
    var y0 = j.hips[1] + 0.12, y1 = j.neck[1] - 0.02;
    for (i = 0; i < n; i++) {
      c = A.wid[i];
      P[c * 3] += puffed[i * 3]; P[c * 3 + 1] += puffed[i * 3 + 1]; P[c * 3 + 2] += puffed[i * 3 + 2]; cntv[c]++;
      if (mp.reg[i] === 0 && pos.getZ(i) > j.hips[2] - 0.02) W[c] = strength * smooth01(y0, y0 + 0.06, pos.getY(i)) * smooth01(y1, y1 - 0.06, pos.getY(i));
    }
    for (c = 0; c < A.cnt; c++) { P[c * 3] /= cntv[c]; P[c * 3 + 1] /= cntv[c]; P[c * 3 + 2] /= cntv[c]; }
    var Q = new Float32Array(P.length);
    // Taubin smoothing (shrink, then inflate) removes small bumps without deflating the bust
    for (var it = 0; it < iters * 2; it++) {
      var lam = it % 2 ? -0.64 : 0.6;
      for (c = 0; c < A.cnt; c++) {
        var nb = A.nb[c], w = W[c] * lam;
        if (!w || !nb.length) { Q[c * 3] = P[c * 3]; Q[c * 3 + 1] = P[c * 3 + 1]; Q[c * 3 + 2] = P[c * 3 + 2]; continue; }
        var sx = 0, sy = 0, sz = 0;
        for (var k = 0; k < nb.length; k++) { sx += P[nb[k] * 3]; sy += P[nb[k] * 3 + 1]; sz += P[nb[k] * 3 + 2]; }
        Q[c * 3] = P[c * 3] + (sx / nb.length - P[c * 3]) * w;
        Q[c * 3 + 1] = P[c * 3 + 1] + (sy / nb.length - P[c * 3 + 1]) * w;
        Q[c * 3 + 2] = P[c * 3 + 2] + (sz / nb.length - P[c * 3 + 2]) * w;
      }
      var tmp = P; P = Q; Q = tmp;
    }
    for (i = 0; i < n; i++) {
      c = A.wid[i]; if (!W[c]) continue;
      var x = P[c * 3], y = P[c * 3 + 1], z = P[c * 3 + 2];
      // never sink into the skin
      var d = (x - pos.getX(i)) * nrm.getX(i) + (y - pos.getY(i)) * nrm.getY(i) + (z - pos.getZ(i)) * nrm.getZ(i);
      if (d < 0.0015) { var f = 0.0015 - d; x += nrm.getX(i) * f; y += nrm.getY(i) * f; z += nrm.getZ(i) * f; }
      puffed[i * 3] = x; puffed[i * 3 + 1] = y; puffed[i * 3 + 2] = z;
    }
  }
  // normals of the smoothed shell, welded across UV seams so no hard creases show
  function shellNormals(geo, mp, puffed, keep) {
    var A = weldAdj(geo, mp), n = geo.attributes.position.count, src = geo.attributes.normal;
    var acc = new Float32Array(A.cnt * 3), out = new Float32Array(n * 3);
    for (var t = 0; t < keep.length; t += 3) {
      var a = keep[t] * 3, b = keep[t + 1] * 3, c = keep[t + 2] * 3;
      var ux = puffed[b] - puffed[a], uy = puffed[b + 1] - puffed[a + 1], uz = puffed[b + 2] - puffed[a + 2];
      var vx = puffed[c] - puffed[a], vy = puffed[c + 1] - puffed[a + 1], vz = puffed[c + 2] - puffed[a + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (var e = 0; e < 3; e++) { var w = A.wid[keep[t + e]] * 3; acc[w] += nx; acc[w + 1] += ny; acc[w + 2] += nz; }
    }
    for (var i = 0; i < n; i++) {
      var w2 = A.wid[i] * 3, x = acc[w2], y = acc[w2 + 1], z = acc[w2 + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (l < 1e-12) { x = src.getX(i); y = src.getY(i); z = src.getZ(i); l = 1; }
      out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    }
    return new THREE.BufferAttribute(out, 3);
  }
  /* The small openings in a body's skin (where anatomy made as its own mesh fills it: the game's
     own bodies, js/06d-population.js) as loops of its vertices, once per body. A garment made from
     her surface that covers the whole of one is closed over it: cloth has no holes. */
  function skinHoles(geo, mp) {
    if (mp._holes) return mp._holes;
    var A = weldAdj(geo, mp), rep = new Int32Array(A.cnt).fill(-1), pos = geo.attributes.position, idx = geo.index.array, E = new Map(), i, t, e;
    for (i = 0; i < A.wid.length; i++) if (rep[A.wid[i]] < 0) rep[A.wid[i]] = i;
    for (t = 0; t < idx.length; t += 3) for (e = 0; e < 3; e++) {
      var a = A.wid[idx[t + e]], b = A.wid[idx[t + (e + 1) % 3]], k = a < b ? a * A.cnt + b : b * A.cnt + a;
      E.set(k, (E.get(k) || 0) + 1);
    }
    var nx = {}, odd = {};
    E.forEach(function (c, k) {
      if (c !== 1) return;
      var a = Math.floor(k / A.cnt), b = k % A.cnt;
      [a, b].forEach(function (v, s) { var o = s ? a : b; if (!nx[v]) nx[v] = [o]; else if (nx[v].length < 2) nx[v].push(o); else odd[v] = 1; });
    });
    var seen = {}, loops = [], v3 = new THREE.Vector3(), bb = new THREE.Box3();
    Object.keys(nx).forEach(function (s0) {
      var st = +s0; if (seen[st] || odd[st] || nx[st].length !== 2) return;
      var loop = [st], prev = st, cur = nx[st][0], ok = true; seen[st] = 1;
      while (cur !== st) {
        if (seen[cur] || odd[cur] || !nx[cur] || nx[cur].length !== 2 || loop.length > 600) { ok = false; break; }
        seen[cur] = 1; loop.push(cur);
        var nxt = nx[cur][0] === prev ? nx[cur][1] : nx[cur][0]; prev = cur; cur = nxt;
      }
      if (!ok || loop.length < 3) return;
      bb.makeEmpty(); loop.forEach(function (w) { bb.expandByPoint(v3.fromBufferAttribute(pos, rep[w])); });
      if (bb.getSize(v3).length() < 0.45) loops.push(loop.map(function (w) { return rep[w]; }));
    });
    mp._holes = loops;
    return loops;
  }
  // close the openings a piece covers all round, zigzag from both ends of the loop (the loops closed)
  function capHoles(geo, mp, cut, keep) {
    if (!geo.index) return [];
    var capped = [];
    skinHoles(geo, mp).forEach(function (L) {
      for (var q = 0; q < L.length; q++) if (!(cut[L[q]] > 0)) return;
      var lo = 0, hi = L.length - 1, up = true;
      while (hi - lo >= 2) {
        if (up) { keep.push(L[lo], L[lo + 1], L[hi]); lo++; } else { keep.push(L[lo], L[hi - 1], L[hi]); hi--; }
        up = !up;
      }
      capped.push(L);
    });
    return capped;
  }
  // and the cloth round them drawn smooth (it bridges the dip, never follows the skin into it)
  function smoothOpenings(geo, mp, puffed, loops, caps) {
    var A = weldAdj(geo, mp), pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count, W = new Float32Array(A.cnt), i, c, X = {};
    // (across the opening too: its rim is pulled to the other side as much as out to the cloth round it)
    for (i = 0; i < caps.length; i += 3) for (var e = 0; e < 3; e++) {
      var a = A.wid[caps[i + e]], b = A.wid[caps[i + (e + 1) % 3]];
      (X[a] = X[a] || []).push(b); (X[b] = X[b] || []).push(a);
    }
    // a band 3 cm wide round each rim (by the distance to the rim's nearest point)
    var R = new Float32Array(n).fill(1);
    loops.forEach(function (L) {
      var cx = 0, cy = 0, cz = 0, r = 0;
      L.forEach(function (v) { cx += pos.getX(v); cy += pos.getY(v); cz += pos.getZ(v); });
      cx /= L.length; cy /= L.length; cz /= L.length;
      L.forEach(function (v) { r = Math.max(r, Math.hypot(pos.getX(v) - cx, pos.getY(v) - cy, pos.getZ(v) - cz)); });
      for (i = 0; i < n; i++) {
        var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (Math.hypot(x - cx, y - cy, z - cz) > r + 0.03) continue;
        for (var q = 0; q < L.length; q++) R[i] = Math.min(R[i], Math.hypot(x - pos.getX(L[q]), y - pos.getY(L[q]), z - pos.getZ(L[q])));
        if (R[i] < 0.03) W[A.wid[i]] = Math.max(W[A.wid[i]], smooth01(0.03, 0.012, R[i]));
      }
    });
    var off = new Float32Array(n);
    for (i = 0; i < n; i++) if (W[A.wid[i]]) off[i] = (puffed[i * 3] - pos.getX(i)) * nrm.getX(i) + (puffed[i * 3 + 1] - pos.getY(i)) * nrm.getY(i) + (puffed[i * 3 + 2] - pos.getZ(i)) * nrm.getZ(i);
    var P = new Float32Array(A.cnt * 3), cnt = new Float32Array(A.cnt);
    for (i = 0; i < n; i++) { c = A.wid[i]; P[c * 3] += puffed[i * 3]; P[c * 3 + 1] += puffed[i * 3 + 1]; P[c * 3 + 2] += puffed[i * 3 + 2]; cnt[c]++; }
    for (c = 0; c < A.cnt; c++) if (cnt[c]) { P[c * 3] /= cnt[c]; P[c * 3 + 1] /= cnt[c]; P[c * 3 + 2] /= cnt[c]; }
    var Q = new Float32Array(P);
    for (var it = 0; it < 24; it++) {
      for (c = 0; c < A.cnt; c++) {
        var nb = X[c] ? A.nb[c].concat(X[c]) : A.nb[c], w = W[c] * 0.5; if (!w || !nb.length) continue;
        var sx = 0, sy = 0, sz = 0;
        for (var k = 0; k < nb.length; k++) { sx += P[nb[k] * 3]; sy += P[nb[k] * 3 + 1]; sz += P[nb[k] * 3 + 2]; }
        Q[c * 3] = P[c * 3] + (sx / nb.length - P[c * 3]) * w;
        Q[c * 3 + 1] = P[c * 3 + 1] + (sy / nb.length - P[c * 3 + 1]) * w;
        Q[c * 3 + 2] = P[c * 3 + 2] + (sz / nb.length - P[c * 3 + 2]) * w;
      }
      P.set(Q);
    }
    for (i = 0; i < n; i++) {
      c = A.wid[i]; if (!W[c]) continue;
      var px = P[c * 3], py = P[c * 3 + 1], pz = P[c * 3 + 2];
      // away from the rim never deeper than it was made (the layers under it stay under it)
      var d = (px - pos.getX(i)) * nrm.getX(i) + (py - pos.getY(i)) * nrm.getY(i) + (pz - pos.getZ(i)) * nrm.getZ(i);
      if (R[i] > 0.012 && d < off[i]) { px += nrm.getX(i) * (off[i] - d); py += nrm.getY(i) * (off[i] - d); pz += nrm.getZ(i) * (off[i] - d); }
      puffed[i * 3] = px; puffed[i * 3 + 1] = py; puffed[i * 3 + 2] = pz;
    }
  }
  /* lined cloth over the bust (a saree blouse): nothing of the body's own detail shows through it. Round each side the cloth a little
     farther out says how it is curved, and the middle follows that */
  function even(geo, mp, puffed) {
    [mp.apexL, mp.apexR || [-mp.apexL[0], mp.apexL[1], mp.apexL[2]]].forEach(function (A) {
      var n = geo.attributes.position.count, M = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], B = [0, 0, 0, 0], i, a, b, k, F, u, v, r, c = 0;
      function at(i) { u = (puffed[i * 3] - A[0]) / 0.075; v = (puffed[i * 3 + 1] - A[1]) / 0.075; r = Math.hypot(u, v); return mp.reg[i] === 0 && r < 1.3 && Math.abs(puffed[i * 3 + 2] - A[2]) < 0.09; }
      for (i = 0; i < n; i++) if (at(i) && r > 0.62) { F = [1, u, v, r * r]; c++; for (a = 0; a < 4; a++) { B[a] += F[a] * puffed[i * 3 + 2]; for (b = 0; b < 4; b++) M[a * 4 + b] += F[a] * F[b]; } }
      if (c < 8) return; for (a = 0; a < 4; a++) { var p = M[a * 5]; if (Math.abs(p) < 1e-6) return; for (b = 0; b < 4; b++) if (b !== a) { k = M[b * 4 + a] / p; for (i = a; i < 4; i++) M[b * 4 + i] -= k * M[a * 4 + i]; B[b] -= k * B[a]; } }
      for (i = 0; i < n; i++) if (at(i) && r < 0.95) { k = 1 - smooth01(0.55, 0.95, r); puffed[i * 3 + 2] += (B[0] / M[0] + B[1] / M[5] * u + B[2] / M[10] * v + B[3] / M[15] * r * r + 0.0015 - puffed[i * 3 + 2]) * k; }
    });
  }
  function shellPiece(rig, body, j, mp, pc, field, hide) {
    var geo = body.geometry, pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count;
    var cut = new Float32Array(n), any = false;
    for (var i = 0; i < n; i++) {
      cut[i] = field(i, pos.getX(i), pos.getY(i), pos.getZ(i));
      if (pc.tuck) cut[i] = Math.min(cut[i], j.hips[1] - 0.09 - pos.getY(i));      // (what the loose top over them hides is not there to push through it)
      if (cut[i] > 0) any = true;
    }
    if (!any) return;
    var idx = geo.index ? geo.index.array : null, tc = idx ? idx.length / 3 : n / 3, keep = [];
    for (var t = 0; t < tc; t++) {
      var a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      if (cut[a] > 0 || cut[b] > 0 || cut[c] > 0) keep.push(a, b, c);
    }
    var k0 = keep.length, capped = pc.kind === "bottom" || pc.kind === "bikiniBottom" ? capHoles(geo, mp, cut, keep) : [];   // (what goes over the hips)
    var fit = pc.fit !== undefined ? pc.fit : 0.006, flare = pc.flare || 0;
    var puffed = new Float32Array(n * 3);
    for (var v = 0; v < n; v++) {
      var f = fit;
      if (pc.fitAdd) f += pc.fitAdd(v);       // 🥻 a saree blouse's puff sleeves (js/05i-saree.js)
      if (mp.reg[v] === 2 && flare) f += flare * smooth01(0.35, 1.0, mp.along[v] / mp.legLen);
      if (pc.cuff && mp.reg[v] === 2) f *= 1 - 0.6 * smooth01(0.06, 0.0, pc.leg * mp.legLen - mp.along[v]);
      if (pc.kind === "shoes") f = (nrm.getY(v) < -0.5 ? 0.006 : 0.011) + (pc.chunky && pos.getY(v) < mp.minY + 0.05 ? 0.01 : 0);
      if (pc.tuck && (mp.reg[v] === 0 || mp.reg[v] === 2)) f = 0.006 + (f - 0.006) * smooth01(j.hips[1] - 0.04, j.hips[1] - 0.24, pos.getY(v));      // (under a loose top: flat over the hips)
      // loose tops hang: less puff on the upper chest, more at the hem
      if (pc.kind === "top" && f > 0.02 && mp.reg[v] === 0) f *= 0.75 + 0.35 * smooth01(j.neck[1] - 0.15, j.hips[1], pos.getY(v));
      if (pc.drape && pc.kind === "top" && mp.reg[v] === 1) f += 0.012 * smooth01(0.05, 0.2, mp.along[v]);      // (sleeves hang off the arm)
      var yk = pc.kind === "shoes" ? 1 : 0.4;
      puffed[v * 3] = pos.getX(v) + nrm.getX(v) * f;
      puffed[v * 3 + 1] = pos.getY(v) + nrm.getY(v) * f * yk;
      puffed[v * 3 + 2] = pos.getZ(v) + nrm.getZ(v) * f;
    }
    if (capped.length) smoothOpenings(geo, mp, puffed, capped, keep.slice(k0));
    var smoothed = pc.kind === "top" || pc.kind === "bikiniTop" || pc.kind === "sash" || capped.length > 0;   // (its own normals over a closed opening too)
    if (pc.kind === "top" || pc.kind === "sash") smoothChest(geo, mp, j, puffed, 1.0, pc.kind === "sash" ? 45 : 30);
    else if (pc.kind === "bikiniTop") smoothChest(geo, mp, j, puffed, 1.0, 8);
    if (pc.even) even(geo, mp, puffed);
    if (pc.drape && !pc.band) hang(geo, mp, j, puffed, cut, pc.drape);
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(puffed, 3));
    g.setAttribute("normal", smoothed ? shellNormals(geo, mp, puffed, keep) : nrm);
    g.setAttribute("skinIndex", geo.attributes.skinIndex);
    g.setAttribute("skinWeight", geo.attributes.skinWeight);
    g.setAttribute("aCut", new THREE.BufferAttribute(cut, 1));
    g.setIndex(keep);
    var mesh = addCloth(rig, body, g, garmentMaterial(pc, j, mp));
    if (hide) for (var h = 0; h < n; h++) if (cut[h] > 0.018) hide.arr[h] = 1;
    return mesh;
  }

  /* skirts can't come from the body surface (they'd split round each
     leg): a flared, optionally pleated lathe from waist to hem, skinned
     to the hips and, lower down, to the thigh on each side */
  function skirtPiece(rig, body, j, mp, pc) {
    var pos = body.geometry.attributes.position;
    var cx = j.hips[0], cz = j.hips[2], hipsY = j.hips[1];
    var waistY = hipsY + 0.11, kneeY = (j.knL[1] + j.knR[1]) * 0.5;
    var hemY = kneeY + (hipsY - kneeY) * pc.hem;
    var rings = 16, segs = 96, P = [], SI = [], SW = [], I = [], C = [];
    var pleats = pc.pleats || 0, ringY = [], R = [];
    for (var r = 0; r <= rings; r++) ringY.push(waistY + (hemY - waistY) * r / rings);
    var band = Math.abs(hemY - waistY) / rings * 0.5 + 0.012;
    // body radius per angle at each ring: the skirt hugs the waist and hips, then hangs
    for (r = 0; r <= rings; r++) {
      var row = new Float32Array(segs + 1);
      for (var i = 0; i < pos.count; i++) {
        var y = pos.getY(i);
        if (Math.abs(y - ringY[r]) > band || mp.reg[i] === 1 || mp.reg[i] === 4 || mp.reg[i] === 3) continue;
        var dx = pos.getX(i) - cx, dz = pos.getZ(i) - cz;
        if (Math.abs(dx) > 0.35 || Math.abs(dz) > 0.3) continue;
        var bi = Math.round(((Math.atan2(dz, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * segs) % segs;
        var rr = Math.sqrt(dx * dx + dz * dz);
        for (var o = -2; o <= 2; o++) { var b2 = (bi + o + segs) % segs; if (rr > row[b2]) row[b2] = rr; }
      }
      // close gaps (between the legs) with the ring above, then never narrow going down
      for (var s0 = 0; s0 < segs; s0++) {
        if (r > 0) row[s0] = Math.max(row[s0], R[r - 1][s0]);
        if (!row[s0]) row[s0] = 0.1;
      }
      var sm = new Float32Array(segs + 1);
      for (s0 = 0; s0 < segs; s0++) {
        var acc = 0; for (o = -3; o <= 3; o++) acc += row[(s0 + o + segs) % segs];
        sm[s0] = Math.max(row[s0], acc / 7);
      }
      sm[segs] = sm[0];
      R.push(sm);
    }
    var flareStart = Math.max(0, Math.min(1, (waistY - (hipsY - 0.06)) / Math.max(0.01, waistY - hemY)));
    for (r = 0; r <= rings; r++) {
      var t = r / rings, y2 = ringY[r];
      var grow = 1 + (pc.flare - 1) * Math.pow(Math.max(0, (t - flareStart) / (1 - flareStart)), 1.4);
      for (var s = 0; s <= segs; s++) {
        var a = (s / segs) * Math.PI * 2, sx = Math.cos(a), sz = Math.sin(a);
        var pl = pleats ? 1 + 0.035 * Math.min(1, t * 3) * Math.abs(Math.sin(a * pleats)) : 1;
        var rad = (R[r][s % segs] + 0.012 + 0.006 * t) * grow * pl;
        P.push(cx + sx * rad, y2, cz + sz * rad);
        var thigh = sx >= 0 ? 9 : 11, side = Math.min(1, Math.abs(sx) * 1.6);
        var wl = t * t * 0.8 * side;
        SI.push(0, thigh, 0, 0); SW.push(1 - wl, wl, 0, 0);
        C.push(y2 - hemY + 0.0005);
      }
    }
    for (var r2 = 0; r2 < rings; r2++) for (var s3 = 0; s3 < segs; s3++) {
      var a0 = r2 * (segs + 1) + s3, b0 = a0 + segs + 1;
      I.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));
    g.setAttribute("aCut", new THREE.Float32BufferAttribute(C, 1));
    g.setIndex(I);
    g.computeVertexNormals();
    addCloth(rig, body, g, garmentMaterial(pc, j, mp));
  }


  /* The Fashion Studio's hand shaping of a piece (pc.xf), in her bind space:
     w / d = width / depth (x), len = length down from its top (x), h = mm up
     or down, tilt = degrees (+ swings the hem forward), inflate = mm out along
     its own normals. Shoes: width per foot, length along the foot from the
     heel, tilt about the heel. */
  function hasXf(pc) {
    var X = pc && pc.xf; if (!X) return false;
    return (X.w || 1) !== 1 || (X.d || 1) !== 1 || (X.len || 1) !== 1 || !!X.h || !!X.tilt || !!X.inflate;
  }
  function shapePiece(body, meshes, pc, j) {
    if (!hasXf(pc) || !meshes.length) return;
    var X = pc.xf, w = X.w || 1, d = X.d || 1, L = X.len || 1, h = (X.h || 0) / 1000, inf = (X.inflate || 0) / 1000;
    var an = (X.tilt || 0) * Math.PI / 180, ca = Math.cos(an), sa = Math.sin(an), shoes = pc.kind === "shoes" || pc.part === "shoes";
    var cx = j ? j.hips[0] : 0, fr = {}, i, s;
    // only the part a piece covers: shells are her whole surface, cut down by their triangles
    var list = meshes.map(function (m) {
      var f = m.userData.fit, g = m.geometry, nr = g.attributes.normal, a = f ? f.bind : g.attributes.position.array, use = null;
      if (!f && g.index) { use = new Uint8Array(a.length / 3); var ix = g.index.array; for (var q = 0; q < ix.length; q++) use[ix[q]] = 1; }
      return { m: m, a: a, n: !f && nr ? new Float32Array(nr.array) : null, fit: !!f, use: use };
    });
    var side = function (x) { return shoes ? (x >= cx ? 1 : -1) : 0; };
    list.forEach(function (o) {
      for (i = 0; i < o.a.length; i += 3) {
        if (o.use && !o.use[i / 3]) continue;
        s = side(o.a[i]); var F = fr[s] || (fr[s] = { x: 0, z: 0, k: 0, y0: 1e9, y1: -1e9, z0: 1e9 });
        F.x += o.a[i]; F.z += o.a[i + 2]; F.k++; F.y0 = Math.min(F.y0, o.a[i + 1]); F.y1 = Math.max(F.y1, o.a[i + 1]); F.z0 = Math.min(F.z0, o.a[i + 2]);
      }
    });
    for (s in fr) { fr[s].x /= fr[s].k; fr[s].z /= fr[s].k; if (!shoes) fr[s].x = cx; }
    list.forEach(function (o) {
      var A = o.a;
      for (i = 0; i < A.length; i += 3) {
        if (o.use && !o.use[i / 3]) continue;
        var F = fr[side(A[i])], x = A[i], y = A[i + 1], z = A[i + 2], dy, dz;
        if (inf && o.n) { x += o.n[i] * inf; y += o.n[i + 1] * inf; z += o.n[i + 2] * inf; }
        if (shoes) {
          x = F.x + (x - F.x) * w; z = F.z0 + (z - F.z0) * L;
          dy = y - F.y0; dz = z - F.z0; y = F.y0 + dy * ca + dz * sa; z = F.z0 - dy * sa + dz * ca;
        } else {
          x = F.x + (x - F.x) * w; z = F.z + (z - F.z) * d; y = F.y1 - (F.y1 - y) * L;
          dy = y - F.y1; dz = z - F.z; y = F.y1 + dy * ca + dz * sa; z = F.z - dy * sa + dz * ca;
        }
        A[i] = x; A[i + 1] = y + h; A[i + 2] = z;
      }
      if (!o.fit) {          // its own normals (a shell can share her body's normals: never write those)
        var g = o.m.geometry; g.attributes.position.needsUpdate = true;
        g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(A.length), 3)); g.computeVertexNormals(); g.computeBoundingSphere();
      }
    });
  }

  function dress(rig, j, outfit) { var g = dressing(rig, j, outfit); while (!g.next().done); }
  // the same a piece at a time (a saree on a dense body takes a sixth of a second): for clothes made in the middle of play
  function* dressing(rig, j, outfit) {
    var body0 = bodyOf(rig);
    if (!body0 || !outfit) return;
    if (LVS.Look && LVS.Look.joints) j = LVS.Look.joints(rig, j);   // 🪞 a body reshaped in the Look Studio: its joints where they are now (js/09c-look.js)
    removeCloth(rig);
    rig._outfit = outfit;
    if (outfit.ownClothes) { bareSync(rig); return; }     // 🧍 "Own clothes": nothing made, their own parts back (js/06cb-n6bare.js)
    // the surface to dress: the body, or its parts merged when it is split into several meshes
    var D = dressSource(rig, body0), body = D.src;
    var geo = body.geometry;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    var mp = mapBody(body, j);
    if (!geo.attributes.aHide) geo.setAttribute("aHide", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
    var hide = { arr: geo.attributes.aHide.array };
    hide.arr.fill(0);
    if (D.parts) D.parts.forEach(function (e) { patchBodyMaterial(e.m); }); else patchBodyMaterial(body);
    for (var L = tailored(outfit), i = 0; i < L.length; i++) { yield; yield* piece(L[i], i); }
    function* piece(pc, pi) {
      var n0 = rig._cloth.length;
      var field = null;
      if (pc.kind === "top") field = topField(pc, j, mp);
      else if (pc.kind === "bottom") field = bottomField(pc, j, mp);
      else if (pc.kind === "shoes") field = shoeField(pc, j, mp);
      else if (pc.kind === "bikiniTop") { pc.fit = pc.fit || 0.0035; field = bikiniTopField(pc, j, mp); }
      else if (pc.kind === "bikiniBottom") { pc.fit = pc.fit || 0.0035; field = bikiniBottomField(pc, j, mp); }
      else if (pc.kind === "sash" && pc.drape) yield* dupattaPiece(rig, body, j, mp, pc);      // (loose clothes: over the shoulder, on top of them)
      else if (pc.kind === "sash") { pc.fit = pc.fit || 0.016; field = sashField(pc, j, mp); }
      // skin under a piece is hidden (no poke-through) unless the Fashion Studio reshapes it or lets it swing
      var free = hasXf(pc) || (pc.phys && pc.phys.sim);
      if (field) shellPiece(rig, body, j, mp, pc, field, (pc.kind === "shoes" && pc.style === "sandal") || free ? null : { arr: hide.arr });
      if (pc.kind === "top" && pc.drape && pc.tail) { yield; tailPiece(rig, body, j, mp, pc, hide.arr); }
      if (pc.kind === "top" && pc.collar) { yield; var cb = Object.assign({}, pc, { band: true, fit: 0.021, tail: 0, collar: 0 }); shellPiece(rig, body, j, mp, cb, topField(cb, j, mp), null); }
      if (field) { /* made above */ }
      else if (pc.kind === "skirt") skirtPiece(rig, body, j, mp, pc);
      else if (pc.kind === "saree" && LVS.Saree) yield* LVS.Saree.dressing(rig, body, j, mp, pc, hide.arr, INT);   // 🥻 its own cloth (js/05i-saree.js)
      else if (pc.kind === "glb" && LVS.GlbCloth) { pc._pi = pi; LVS.GlbCloth.add(rig, body, j, mp, pc, hide.arr, function () { spreadHide(D); }); }   // a garment or shoes from a 3D file (js/05d-glbcloth.js)
      for (var c = n0; c < rig._cloth.length; c++) { rig._cloth[c].userData.piece = pi; rig._cloth[c].userData.item = pc._item; rig._cloth[c].userData.pieceKind = pc.kind; }
      if (pc.kind !== "glb" && pc.kind !== "saree") {
        var made = rig._cloth.slice(n0);
        shapePiece(body, made, pc, j);
        if (pc.phys && pc.phys.sim && pc.kind !== "shoes" && LVS.GlbCloth && LVS.GlbCloth.simulate)
          made.forEach(function (m) { if (m.isSkinnedMesh) LVS.GlbCloth.simulate(rig, body, m, pc); });
      }
    }
    if (L.length) yield;
    geo.attributes.aHide.needsUpdate = true;
    spreadHide(D);
    coverAnatomy(rig, outfit);
    bareSync(rig);
    if (LVS.FashionStudio) LVS.FashionStudio.onDress(rig);   // her saved nails and makeup (js/05e-fashionstudio.js)
  }

  var INT = { shellPiece: shellPiece, topField: topField, addCloth: addCloth, lift: lift };    // for js/05i-saree.js

  return { OUTFITS: OUTFITS, dress: dress, closed: closed, dressing: dressing, paintNails: paintNails, setLook: setLook, tintGarment: tintGarment, patchBodyMaterial: patchBodyMaterial, removeCloth: removeCloth, bodyOf: bodyOf, isPiece: isPiece, dressSource: dressSource, regionsOf: regionsOf, shapePiece: shapePiece, hasXf: hasXf, mapBody: mapBody };
})();
