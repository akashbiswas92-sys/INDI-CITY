/* =========================================================================
   LVS.Quality — graphics settings by device (🎛 Studios → ⚙ Graphics)
   - Auto (the default) picks Low, Medium or High from the device (phone or
     not, memory, cores), then steps down while the game runs slowly and back
     up when there's room again.
   - Low: no shadows, plants and props drawn to 40 % of the distance.
     Medium: 1024 shadows, 70 %. High: 2048, all of it.
   - Sharpness (pixel ratio) follows the frame rate within a level: Low
     1–1.5, Medium 1.25–2, High 1.5–2.25, never above the screen's own.
   - Stored in localStorage "lvs-quality" (auto | low | medium | high).
   ========================================================================= */
window.LVS = window.LVS || {};

LVS.Quality = (function () {
  var PRESETS = {
    low:    { name: "Low",    pr: 1,    max: 1.5, shadows: false, shadowMap: 1024, draw: 0.4 },
    medium: { name: "Medium", pr: 1.25, max: 2,   shadows: true,  shadowMap: 1024, draw: 0.7 },
    high:   { name: "High",   pr: 1.5,  max: 2.25, shadows: true,  shadowMap: 2048, draw: 1 }
  };
  var ORDER = ["auto", "low", "medium", "high"];
  var level = "auto", eff = "high", st = null, listeners = [];
  try { var sv = localStorage.getItem("lvs-quality"); if (ORDER.indexOf(sv) >= 0) level = sv; } catch (e) {}

  function guess() {
    var ua = navigator.userAgent || "", phone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
    var mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
    if (!phone) return mem >= 4 ? "high" : "medium";
    return mem >= 6 && cores >= 8 ? "medium" : "low";
  }
  function resolve() { eff = level === "auto" ? guess() : level; }
  resolve();

  function sunOf() {
    var s = null; if (st && st.scene) st.scene.traverse(function (o) { if (!s && o.isDirectionalLight && o.castShadow) s = o; });
    return s;
  }
  function resize() {                             // how sharp the picture is drawn, never sharper than the screen
    var R = st.renderer; R.setPixelRatio(Math.min(sharp(), window.devicePixelRatio || 1)); R.setSize(window.innerWidth, window.innerHeight);
  }
  function apply() {
    if (!st || !st.renderer) return;
    var q = PRESETS[eff], R = st.renderer;
    resize();
    if (R.shadowMap.enabled !== q.shadows) {
      R.shadowMap.enabled = q.shadows;
      st.scene.traverse(function (o) {            // materials compile with or without shadows: rebuild them
        var m = o.material; if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach(function (x) { x.needsUpdate = true; });
      });
    }
    var sun = sunOf();
    if (sun && sun.shadow.mapSize.x !== q.shadowMap) {
      sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    listeners.forEach(function (f) { try { f(eff); } catch (e) {} });
  }

  /* Auto: watch the frame rate in the city, 4 seconds at a time, and settle on what the phone can hold.
     Two slow spells running (under 30 fps): a less sharp picture, then the next level down. Three quick
     ones (48 fps or more): a sharper picture, then the next level up. After a step up that had to be taken
     back it waits longer each time before trying again, so it doesn't swing to and fro. A level you chose
     yourself stays; only its sharpness follows. Loading a place, or any long hitch, isn't counted. */
  function tune(S, fps, now, auto) {              // S { lvl: 0..2, res: 0..2, slow, fast, hold, tries, rose }: returns "", "res" or "level"
    var up = S.rose; S.rose = up || "";
    if (fps < 30) {
      S.fast = 0; if (++S.slow < 2) return ""; S.slow = 0;
      if (up && now - S.at < 40000) { S.tries++; S.hold = now + 30000 * Math.pow(2, Math.min(5, S.tries)); } else S.hold = now + 30000;
      S.rose = "";
      if (S.res > 0) { S.res--; return "res"; }
      if (auto && fps < 26 && S.lvl > 0) { S.lvl--; S.res = 1; return "level"; }
      return "";
    }
    S.slow = 0; if (fps < 48) { S.fast = 0; return ""; }
    if (++S.fast < 3 || now < S.hold) return ""; S.fast = 0;
    if (S.res < 2) { S.res++; S.rose = "res"; S.at = now; return "res"; }
    if (auto && S.lvl < 2) { S.lvl++; S.res = 0; S.rose = "level"; S.at = now; return "level"; }
    return "";
  }
  var STEPS = ["low", "medium", "high"], fr = { t: 0, n: 0, last: 0, quiet: 0 }, S = null;
  function fresh() { S = { lvl: STEPS.indexOf(eff), res: 0, slow: 0, fast: 0, hold: 0, tries: 0, rose: "", at: 0 }; }
  fresh();
  function sharp() { var q = PRESETS[eff]; return q.pr + (q.max - q.pr) * S.res / 2; }
  function frame() {
    if (!st || st.appMode !== "game" || document.hidden) { fr.t = 0; fr.n = 0; fr.last = 0; return; }
    var now = performance.now();
    if (!fr.last) { fr.last = now; fr.quiet = now + 6000; return; }
    var dt = now - fr.last; fr.last = now;
    if (dt > 250) { fr.quiet = now + 5000; fr.t = 0; fr.n = 0; return; }     // a hitch (loading, a tab switch): let it settle first
    if (LVS.Main && LVS.Main.pacing && LVS.Main.pacing()) { fr.quiet = now + 5000; fr.t = 0; fr.n = 0; return; }   // ⏳ frames not all drawn while the city loads (js/12-main.js): not counted
    if (now < fr.quiet) return;
    fr.t += dt; fr.n++;
    if (fr.t < 4000) return;
    var fps = fr.n * 1000 / fr.t; fr.t = 0; fr.n = 0;
    var did = tune(S, fps, now, level === "auto"); if (!did) return;
    fr.quiet = now + 5000;
    if (did === "res") { resize(); return; }
    var down = STEPS.indexOf(eff) > S.lvl; eff = STEPS[S.lvl]; apply();
    if (window.showToast) window.showToast("⚙ Graphics: Auto → " + PRESETS[eff].name + (down ? " (it was running slowly)" : " (your phone has room for it)"), 2600);
  }

  function init(state) {
    st = state;
    apply();
    (function loop() { frame(); requestAnimationFrame(loop); })();
  }
  function set(l) {
    if (ORDER.indexOf(l) < 0) return;
    level = l; try { localStorage.setItem("lvs-quality", l); } catch (e) {}
    resolve(); fresh(); apply();
  }
  function cycle() { set(ORDER[(ORDER.indexOf(level) + 1) % ORDER.length]); return label(); }
  function label() { return level === "auto" ? "Auto (" + PRESETS[eff].name + ")" : PRESETS[eff].name; }

  return {
    init: init, set: set, cycle: cycle, label: label, level: function () { return level; }, effective: function () { return eff; },
    draw: function () { return PRESETS[eff].draw; },                // how far plants and props are drawn (× their own distance)
    onChange: function (f) { listeners.push(f); }, PRESETS: PRESETS, tune: tune, sharpness: sharp
  };
})();
