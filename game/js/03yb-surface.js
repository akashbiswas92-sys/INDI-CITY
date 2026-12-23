/* =========================================================================
   LVS.Surface — 📷 photographed surfaces on everything sculpted by hand
   Idols, altars, furniture, thelas, toilets, playgrounds, walls and doors have
   no pictures of their own: this gives each part real wood, stone, marble,
   cloth, metal, painted metal, plaster, tiles or concrete, photographed (Poly
   Haven scans, CC0, gathered in assets/city/surfaces.jpg by
   tools/bharat/surfaces.mjs), laid in metres from whichever side the surface
   faces, so no unwrapping is needed. The object's own colour tints the photo;
   light and dark in the photo also raise and sink the surface a little.
     dress(material, "wood")   one surface for the whole material
     dress(material)           chosen part by part: geometry attribute aMat
   One texture array and one lookup per pixel: phones manage it.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Surface = (function () {
  var N = 9, S = 512, LAY = { wood: 0, stone: 1, marble: 2, cloth: 3, metal: 4, paint: 5, plaster: 6, tiles: 7, concrete: 8 }, arr = null;
  // what each colour of the sculptors' paint box is made of (js/03z-sacred.js, js/03zb-daily.js); -1: left plain (glass, flames, screens, eyes)
  var OF = { wood: 0, dark: 0, brown: 0, stone: 1, rose: 1, black: 1, clay: 8, concrete: 8, marble: 2, white: 2, tile: 7, cream: 6, skin: 6, fair: 6, krishna: 6, bread: 8, leaf: 3, hair: 3,
    gold: 4, brass: 4, silver: 4, steel: 4, grey: 5, ink: 5, rubber: 5, board: 5, glow: -1, lampw: -1, eye: -1, glassy: -1, screen: -1, paper: -1, mari: -1, lip: -1 }, SHEET = { tomato: 5, yellow: 5, blue: 5, green: 5, navy: 5, orange: 5, sky: 5, white: 5, cream: 6, red: 5, teal: 5 };
  function of(k, outdoors) { if (outdoors && SHEET[k] !== undefined) return SHEET[k]; return OF[k] === undefined ? LAY.cloth : OF[k]; }
  function tex() {
    if (arr) return arr; var d = new Uint8Array(S * S * N * 4).fill(128); arr = new THREE.DataArrayTexture(d, S, S, N); arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true;
    var im = new Image(); im.onload = function () { var c = document.createElement("canvas"); c.width = S; c.height = S; var g = c.getContext("2d", { willReadFrequently: true }); for (var i = 0; i < N; i++) { g.drawImage(im, 0, i * S, S, S, 0, 0, S, S); d.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); } arr.needsUpdate = true; }; im.src = (LVS.assetBase ? LVS.assetBase() : "") + "assets/city/surfaces.jpg"; return arr;
  }
  // tiles per metre of each photo, and how deep its relief is
  var HEAD = "uniform highp sampler2DArray sTex;\nvarying vec3 sP; varying vec3 sN;\nfloat sH = 0.5;\nconst float sS[9] = float[9](0.8, 0.9, 1.4, 2.2, 1.6, 1.1, 0.6, 0.7, 0.8);\nconst float sB[9] = float[9](0.006, 0.007, 0.002, 0.003, 0.002, 0.002, 0.004, 0.006, 0.005);\n";
  function dress(m, kind) {
    var one = kind === undefined ? null : typeof kind === "number" ? kind : LAY[kind]; if (one === -1 || m.userData.dressed) return m; m.userData.dressed = true; var before = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) {
      if (before) before.call(m, s, r); s.uniforms.sTex = { value: tex() };
      s.vertexShader = (one === null ? "attribute float aMat; flat varying float sM;\n" : "") + "varying vec3 sP; varying vec3 sN;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n sP = position; sN = normal;" + (one === null ? " sM = aMat;" : ""));
      s.fragmentShader = (one === null ? "flat varying float sM;\n" : "") + HEAD + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n { float sm = " + (one === null ? "floor(sM + 0.5)" : one + ".0") + "; if (sm > -0.5) { int si = int(sm); vec3 a = abs(sN); vec3 q = sP * sS[si]; vec3 qx = dFdx(q), qy = dFdy(q); vec2 u, ux, uy; if (a.y > a.x && a.y > a.z) { u = q.xz; ux = qx.xz; uy = qy.xz; } else if (a.x > a.z) { u = q.zy; ux = qx.zy; uy = qy.zy; } else { u = q.xy; ux = qx.xy; uy = qy.xy; } vec3 t = textureGrad(sTex, vec3(u, sm), ux, uy).rgb * 2.0; diffuseColor.rgb *= t; sH = dot(t, vec3(0.333)) * sB[si]; } }")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (1.15 - sH * 8.0), 0.05, 1.0);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(sH), hy = dFdy(sH); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1); if (abs(dt) > 1e-12) { float k = clamp(1.0 - length(vViewPosition) / 14.0, 0.0, 1.0); normal = normalize(abs(dt) * normal - sign(dt) * (hx * r1 + hy * r2) * k); } }");
    };
    m.customProgramCacheKey = function () { return (key ? key.call(m) : "") + "surf" + (one === null ? "a" : one); }; return m;
  }
  // room walls and joinery are one mesh with the colour in the corners: brown is wood, red-blue cloth, mid grey metal, the rest plaster
  function byColour(g) { var c = g.attributes.color, a = new Float32Array(c.count); for (var i = 0; i < c.count; i++) { var r = c.getX(i), e = c.getY(i), b = c.getZ(i); a[i] = r > b * 2.6 && e > b * 1.2 ? 0 : Math.max(r, e, b) > Math.min(r, e, b) * 2 ? 3 : Math.max(r, e, b) < 0.45 && Math.abs(r - b) < 0.08 ? 4 : 6; } g.setAttribute("aMat", new THREE.BufferAttribute(a, 1)); return g; }
  return { dress: dress, of: of, byColour: byColour, LAY: LAY, tex: tex };
})();
