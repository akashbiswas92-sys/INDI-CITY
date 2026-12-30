/* =========================================================================
   LVS.MemSaver — 📱 Memory saver (🎛 Studios → 📱 Memory saver)
   On a phone the game's 3D shares the phone's memory with everything else
   (in the Android app the WebView even draws it in the app's own process,
   next to your model). With the saver on:
   - every picture a model or the world brings is sent to the graphics card
     at most 1024 px (a wide sky panorama 2048 px), made smaller once, when
     it is loaded — the pictures of loaded characters already were;
   - very heavy loaded characters (over 150,000 vertices) roaming the city are
     drawn only within 45 m (others from 90 m), and wear their lighter copy
     (js/06-pedestrians.js makeLod) from 22 m as before;
   - at most a few of the big 3D characters of 👥 Cast that are loaded when
     asked stay loaded at once (keep(): 3, 2 with 6 GB or less):
     one nobody needs is let go when another comes (js/06c-cast.js).
   On by default on phones (and in the Android app) with up to 12 GB of
   memory; off on computers. Stored in localStorage "lvs-memsaver" (on | off).
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.MemSaver = (function () {
  var KEY = "lvs-memsaver", CAP = 1024, PANO_CAP = 2048, HEAVY = 150000;
  function phone() {
    var ua = navigator.userAgent || "";
    return !!window.IndiApp || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  }
  // the phone's memory in GB: the app says it exactly; a browser says at most 8
  function memGb() {
    try { if (window.IndiApp && typeof window.IndiApp.totalMemMb === "function") { var mb = +window.IndiApp.totalMemMb(); if (mb > 0) return mb / 1024; } } catch (e) {}
    return navigator.deviceMemory || 4;
  }
  function byDefault() { return phone() && memGb() <= 12.5; }
  var on = byDefault();
  try { var sv = localStorage.getItem(KEY); if (sv === "on") on = true; else if (sv === "off") on = false; } catch (e) {}
  var listeners = [], made = { n: 0, saved: 0 };

  /* ---- pictures: made smaller once, before they first go to the graphics card ---- */
  var seen = new WeakSet();
  function renderer() { var s = LVS.State && LVS.State.state; return s && s.renderer; }
  function uploaded(tex) {
    var r = renderer(); if (!r || !r.properties) return false;
    try { var p = r.properties.get(tex); return !!(p && p.__webglInit); } catch (e) { return false; }
  }
  function cap(tex) {
    if (!on || !tex || tex.isDataTexture || tex.isCompressedTexture || tex.isVideoTexture || tex.isCanvasTexture || tex.isDepthTexture ||
        tex.isFramebufferTexture || tex.isCubeTexture || tex.isData3DTexture || tex.isDataArrayTexture || tex.isRenderTargetTexture) return;
    var src = tex.source, img = src && src.data;
    if (!img || seen.has(src)) return;
    var w = img.width || img.naturalWidth || 0, h = img.height || img.naturalHeight || 0;
    if (!w || !h) return;                          // not loaded yet: asked again when it is
    seen.add(src);
    if (tex.userData && tex.userData.keepSize) return;
    var max = w >= 2 * h ? PANO_CAP : CAP;         // an equirect sky keeps more of its width
    if (w <= max && h <= max) return;
    if (uploaded(tex)) return;                      // already on the card at full size: changing it now would garble it
    var isBitmap = typeof ImageBitmap !== "undefined" && img instanceof ImageBitmap;
    // loaded pictures only: a canvas belongs to the code that paints it (and paints it again)
    if (!(isBitmap || (typeof HTMLImageElement !== "undefined" && img instanceof HTMLImageElement))) return;
    var sc = max / Math.max(w, h), nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
    try {
      var c = document.createElement("canvas"); c.width = nw; c.height = nh;
      var g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, nw, nh);
      src.data = c;
      made.n++; made.saved += (w * h - nw * nh) * 4 * 1.33;
      if (isBitmap && img.close) img.close();       // the full-size picture is not kept
    } catch (e) { if (window.console) console.warn("Memory saver: picture kept as it was:", e.message); }
  }
  // every loader marks a picture "needs update" once it has arrived: that's the moment
  (function hook() {
    if (!window.THREE || !THREE.Texture) { setTimeout(hook, 50); return; }
    var P = THREE.Texture.prototype, d = Object.getOwnPropertyDescriptor(P, "needsUpdate");
    if (!d || !d.set || P._lvsSaver) return;
    P._lvsSaver = true;
    Object.defineProperty(P, "needsUpdate", {
      configurable: true, enumerable: d.enumerable,
      get: d.get || function () { return false; },
      set: function (v) { if (v === true && on) { try { cap(this); } catch (e) {} } d.set.call(this, v); }
    });
  })();

  /* ---- heavy loaded characters roaming the city ---- */
  function vertsOf(root) {
    if (!root) return 0;
    var ud = root.userData;
    if (ud.lvsVerts !== undefined) return ud.lvsVerts;
    var n = 0;
    root.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.attributes.position) n += o.geometry.attributes.position.count; });
    ud.lvsVerts = n;
    return n;
  }
  // 👥 how many of the big 3D characters loaded when asked stay loaded (js/06c-cast.js): all of them with the saver off
  function keep() { return on ? (memGb() <= 6 ? 2 : 3) : Infinity; }
  // how far (times the people's drawing distance) a roaming 3D character is drawn
  function castReach(root) { return on && vertsOf(root) > HEAVY ? 0.56 : 1.6; }

  function set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
    listeners.forEach(function (f) { try { f(on); } catch (e) {} });
  }
  return {
    on: function () { return on; }, set: set, toggle: function () { set(!on); return on; }, byDefault: byDefault, phone: phone, memGb: memGb,
    onChange: function (f) { listeners.push(f); }, castReach: castReach, keep: keep, vertsOf: vertsOf, HEAVY: HEAVY, CAP: CAP,
    label: function () { return on ? "On" : "Off"; },
    stats: function () { return { on: on, smaller: made.n, savedMb: Math.round(made.saved / 1048576) }; },
    _cap: cap
  };
})();
