/* =====================================================================
   MODULE 1d: 🎬 STUDIO PLACE — a studio is a private place
   (used by 👠 Fashion js/05e-fashionstudio.js, 🪞 Look js/09c-look.js,
    👪 Citizens js/06y-citizens.js and 🎞 Keyframe → 🎬 Studio js/10b-keystudio.js)

   Those studios show you on a backdrop of their own; your body stays on
   its spot in the city, so the city's streaming, detail and people stay as
   they are (nothing despawns, nothing pops in when you come back). While a
   studio is open you are "away" (st.away), like 🎓 instructor mode's
   "unseen" (js/06p-society.js): nobody sees you, hears you, talks to you,
   greets you, reacts to what you wear, bumps into you or fights you, cars
   don't stop or honk for you, no new wanted star, nothing gets noted. The
   people on the Keyframe stage are away with you (R.studioAway): the city
   doesn't see them either, and they don't take part in its chats.
   Every system that looks at you checks st.away where it already checks
   st.instructor (js/06l-react.js, 06b-minds, 06e-talk, 06f-fight, 06k-brain,
   06-pedestrians, 06d-population, 04-vehicles, 04b-autos, 04d-traffic,
   03k-doors, 11-controls, 12-main).

   enter(owner, {members}) → false (and a toast) if you can't go now: in a
   vehicle, in the water, on the ferry, in a fight, knocked down, in the
   air, instructing. Your spot (x, y, z, storey, facing) and your wanted
   level are kept as they were; pin() (each studio's camera hook, every
   frame) holds them, hideWorld(show) keeps the city out of the picture;
   leave(owner) puts you back exactly there. Studios
   opened over each other share one stay: you come back when the last one
   closes.

   🎬 stage(owner, o): the same private place for the studios that only
   show you (🫧 Soft Body js/05f-softbody.js, 💇 Hair js/05g-hairstudio.js,
   🤝 Action js/06n-actionstudio.js, 🎭 Face js/06h-facestudio.js): a
   backdrop of its own round your spot, the city hidden, the city's bar and
   pad hidden, and a camera round you. Drag turns it round and up or down,
   pinch or the wheel zooms (the city's own camera input, put back as it
   was when the stage closes). You stand clear of the studio's panel.
   🧍 / 🚶 / 🏃 walks or runs you on the spot (soft parts and hair move).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.StudioPlace = (function () {
  var owners = [], keep = null, members = {}, stamped = [];
  function S() { return LVS.State && LVS.State.state; }
  function toast(t) { if (window.showToast) window.showToast(t, 2600); }
  function active() { return owners.length > 0; }
  // why you can't go into a studio just now ("" if you can)
  function why() {
    var s = S(), p = s && s.player; if (!p) return "";
    if (p.inVehicle) return "🚗 Get out of the vehicle first";
    if (p.swim) return "🌊 Get out of the water first";
    if (p.ferry) return "⛴ Get off the ferry first";
    if (p.climbing || (LVS.Climb && LVS.Climb.active && LVS.Climb.active())) return "🧗 Get down first";
    if (s.instructor) return "🎓 Stop instructor mode first";
    var F = LVS.Fight;
    if (F && F._me && F._me.down) return "🤕 Get up first";
    if (F && F._fighters && F._fighters().some(function (R) { return R.ctl && R.ctl.mode === "fight"; })) return "🥊 Not in the middle of a fight";
    if (p.onGround === false || (p.vy || 0) > 0.01) return "🦘 Land first";
    return "";
  }
  function enter(owner, o) {
    var s = S(); if (!s || !s.player) return false;
    if (owners.indexOf(owner) < 0) {
      if (!owners.length) {
        var w = why(); if (w) { toast(w); return false; }
        var p = s.player;
        keep = { x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0, lv: p.lv || 0, onGround: p.onGround !== false, wanted: s.wanted || 0, wantedTimer: s.wantedTimer || 0 };
        s.autoWalk = null; s.sprinting = false;
        // a conversation you were having ends: you've gone
        try { if (LVS.Talk && LVS.Talk._convo && LVS.Talk._convo() && LVS.Talk.close) LVS.Talk.close(); } catch (e) {}
        s.away = { owner: owner };
      }
      owners.push(owner);
    }
    if (o && o.members) members[owner] = o.members;
    s.away.owner = owner;
    sync();
    return true;
  }
  function leave(owner) {
    var i = owners.indexOf(owner); if (i < 0) return;
    owners.splice(i, 1); delete members[owner];
    var s = S();
    if (owners.length) { s.away.owner = owners[owners.length - 1]; sync(); return; }
    pin();                                                     // exactly where you were
    var p = s.player;
    p.vy = 0; if (p.vx !== undefined) { p.vx = 0; p.vz = 0; }
    if (p.root) { p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.yaw; }
    stamped.forEach(function (x) { delete x.studioAway; }); stamped = [];
    showWorld();
    s.away = false; keep = null;
  }
  /* only the studio is drawn: what's in the scene apart from `show` (the backdrop, your body) is
     hidden every frame, just before it's drawn: the city's people (js/06d-population.js) and its
     near storeys (js/03t-blocks.js) show themselves again each frame. It all comes back on leave. */
  var hid = [];
  function hideWorld(show) {
    var s = S(), sc = s && s.scene; if (!sc || !active()) return;
    for (var i = 0; i < sc.children.length; i++) {
      var c = sc.children[i];
      if (!c.visible || c.isLight || (show && show.indexOf(c) >= 0)) continue;
      c.visible = false;
      if (!c.userData.spHid) { c.userData.spHid = true; hid.push(c); }
    }
  }
  function showWorld() { hid.forEach(function (c) { if (c.userData.spHid) { delete c.userData.spHid; c.visible = true; } }); hid = []; }
  // you stay on your spot while the studio is open (from the studio's camera hook, every frame)
  function pin() {
    var s = S(); if (!keep || !s) return null;
    var p = s.player;
    p.x = keep.x; p.z = keep.z; p.y = keep.y; p.lv = keep.lv; p.yaw = keep.yaw; p.onGround = keep.onGround; p.vy = 0;
    if (p.vx !== undefined) { p.vx = 0; p.vz = 0; }
    s.wanted = keep.wanted; s.wantedTimer = keep.wantedTimer;       // no star comes or goes while you're away
    s.autoWalk = null;
    sync();
    return keep;
  }
  // the people on the stage with you: away too, while they're there
  function sync() {
    var now = [];
    Object.keys(members).forEach(function (k) { var L = []; try { L = members[k]() || []; } catch (e) {} L.forEach(function (x) { if (x && now.indexOf(x) < 0) now.push(x); }); });
    stamped.forEach(function (x) { if (now.indexOf(x) < 0) delete x.studioAway; });
    now.forEach(function (x) { x.studioAway = true; });
    stamped = now;
  }
  // you (or someone on the stage) can't be seen from the city now
  function isAway(x) {
    var s = S(); if (!active() || !s) return false;
    if (x === "player" || x === s.player || (x && x === s.player.resident)) return true;
    return !!(x && x.studioAway);
  }
  /* ---------- 🎬 a stage for a studio that only shows you ----------
     o: { panel(): its panel (you stand clear of it), keep: ids of its own elements that stay seen,
          show(): more things on the stage (paint dots, objects in front of you),
          frame(): { y, d, h } what the camera looks at (metres above your feet), from how far at least,
            and how much of you must fit in the free part of the screen (metres high),
          cam(cam, pos, tgt, dt): its own camera from the stage's view (true if it took it),
          pace: true for 🧍 / 🚶 / 🏃 } */
  var stages = [], css = null, bar = null;
  function topStage() { return stages[stages.length - 1] || null; }
  function rootOf(p) {
    if (p.root) return p.root;
    var o = p.rig && p.rig.root; while (o && o.parent && o.parent !== S().scene) o = o.parent;
    return o || null;
  }
  function backdropAt(x, y, z, R) {
    var g = new THREE.Group();
    var sg = new THREE.SphereGeometry(R, 32, 16), cols = [];
    for (var i = 0; i < sg.attributes.position.count; i++) { var h = sg.attributes.position.getY(i) / R, c = 0.6 + 0.24 * Math.max(0, h); cols.push(c, c * 0.99, c * 1.03); }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
    var fl = new THREE.Mesh(new THREE.CircleGeometry(R - 0.5, 48), new THREE.MeshStandardMaterial({ color: 0x96959b, roughness: 0.9 }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = 0.002; fl.receiveShadow = true; g.add(fl);
    g.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.55 * Math.PI));
    var key = new THREE.DirectionalLight(0xffffff, 0.5 * Math.PI); key.position.set(1.5, 3, 2.5); g.add(key); g.add(key.target);
    g.position.set(x, y, z); g.userData.studio = true; g.name = "studio-stage";
    return g;
  }
  // the part of the screen the panel leaves free, as a shift of its middle (-1..1 each way)
  function freeMiddle(el) {
    var W = innerWidth || 1, H = innerHeight || 1, r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;   // (nothing while it is hidden)
    var f = { x0: 0, x1: W, y0: 0, y1: H };
    if (r && r.width > 0 && r.height > 0) {
      if (r.width > W * 0.6) { if (r.top + r.height / 2 < H / 2) f.y0 = Math.min(H * 0.6, r.bottom); else f.y1 = Math.max(H * 0.4, r.top); }
      else if (r.left + r.width / 2 > W / 2) f.x1 = Math.max(W * 0.4, r.left); else f.x0 = Math.min(W * 0.6, r.right);
    }
    if (bar && bar.style.display !== "none") { var br = bar.getBoundingClientRect(); if (br.height > 0) f.y1 = Math.max(f.y0 + H * 0.3, Math.min(f.y1, br.top - 6)); }   // (and over the 🧍 / 🚶 / 🏃 buttons)
    return { f: f, x: (f.x0 + f.x1) / W - 1, y: 1 - (f.y0 + f.y1) / H, h: (f.y1 - f.y0) / H, w: (f.x1 - f.x0) / W };
  }
  function paceBar(sg) {
    if (!bar) {
      bar = document.createElement("div"); bar.id = "stage-pace";
      bar.style.cssText = "position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);left:50%;transform:translateX(-50%);z-index:2160;display:none;gap:6px;padding:5px;border-radius:18px;background:rgba(18,16,28,0.85);border:1px solid rgba(255,255,255,0.18);";
      [[0, "🧍 Still"], [2.2, "🚶 Walk"], [7, "🏃 Run"]].forEach(function (q) {
        var b = document.createElement("button"); b.type = "button"; b.dataset.pace = q[0]; b.textContent = q[1];
        b.style.cssText = "padding:7px 11px;border-radius:14px;border:1px solid rgba(255,255,255,0.2);background:rgba(60,56,84,0.9);color:#fff;font:600 13px system-ui;cursor:pointer;";
        b.addEventListener("click", function (e) { e.stopPropagation(); var s = S(); if (s && s.away) s.away.pace = +q[0]; syncBar(); });
        bar.appendChild(b);
      });
      ["pointerdown", "touchstart", "wheel"].forEach(function (ev) { bar.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
      document.body.appendChild(bar);
    }
    bar.style.display = sg && sg.o.pace ? "flex" : "none";
    syncBar();
  }
  function syncBar() {
    if (!bar) return; var s = S(), v = s && s.away ? s.away.pace || 0 : 0;
    Array.prototype.forEach.call(bar.children, function (b) { b.style.background = +b.dataset.pace === v ? "rgba(224,69,123,0.9)" : "rgba(60,56,84,0.9)"; });
  }
  function hideCss(on) {
    if (!css) { css = document.createElement("style"); css.id = "stage-css"; document.head.appendChild(css); }
    var keep = ["webgl-canvas", "toast", "model-info", "inv-panel", "inv-overlay", "inv-sort", "inv-adjust", "stage-pace"];
    stages.forEach(function (sg) { keep = keep.concat(sg.o.keep || []); });
    css.textContent = "body.lvs-stage-on > *" + keep.map(function (k) { return ":not(#" + k + ")"; }).join("") + ":not(script):not(style){visibility:hidden!important}";
    document.body.classList.toggle("lvs-stage-on", !!on);
  }
  function stage(owner, o) {
    o = o || {};
    var sg = { o: o, back: null, was: null, fog: undefined, lastT: 0 }, R = 9, _t = null, _p = null, _r = null, _u = null;
    function hook(cam) {
      var s = S(), p = s.player, top = topStage();
      if (top !== sg || !sg.back) return top && top !== sg ? top.hook(cam) : false;
      var k = pin(); if (!k) return false;
      hideWorld([sg.back, rootOf(p)].concat(o.show ? o.show() || [] : []));
      if (s.camHook && s.camHook(cam)) return true;      // ✋ the inventory's camera on a part (js/05h-inventory.js)
      if (!_t) { _t = new THREE.Vector3(); _p = new THREE.Vector3(); _r = new THREE.Vector3(); _u = new THREE.Vector3(); }
      var now = performance.now(), dt = Math.min(0.1, (now - (sg.lastT || now)) / 1000); sg.lastT = now;
      var fm = freeMiddle(o.panel ? o.panel() : null), th = Math.tan((cam.fov || 60) * Math.PI / 360), asp = cam.aspect || 1;
      var hs = p.root ? p.root.scale.y / 0.97 : 1, fr = o.frame ? o.frame() : {}, ty = (fr.y !== undefined ? fr.y : 0.9) * hs, fh = (fr.h || 2.0) * hs;
      // all of what's framed in the free part of the screen, up and down and across (you're about 0.6 m wide)
      var d0 = Math.max((fr.d || 2.6) * hs, fh / (2 * th * Math.max(0.2, fm.h)), 0.7 * fh / (2 * th * asp * Math.max(0.2, fm.w)));
      var d = Math.min(R - 1.2, d0 * (s.camZoom || 1)), ang = (s.camYaw || 0) + Math.PI, pit = Math.max(-0.5, Math.min(1.2, (s.camTilt || 0) * 0.9 + 0.08));
      _t.set(k.x, k.y + ty, k.z);
      _p.set(k.x - Math.sin(ang) * Math.cos(pit) * d, k.y + ty + Math.sin(pit) * d, k.z - Math.cos(ang) * Math.cos(pit) * d);
      _p.y = Math.max(k.y + 0.12, _p.y);
      if (o.cam && o.cam(cam, _p.clone(), _t.clone(), dt)) return true;     // 🎭 the Face Studio's close-up
      cam.up.set(0, 1, 0); cam.position.copy(_p); cam.lookAt(_t); cam.updateMatrixWorld(true);
      // you in the middle of the free part of the screen, clear of the panel
      _r.setFromMatrixColumn(cam.matrixWorld, 0); _u.setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(_r, -fm.x * th * asp * d).addScaledVector(_u, -fm.y * th * d);
      cam.updateMatrixWorld(true);
      if (bar && o.pace) { var cx = (fm.f.x0 + fm.f.x1) / 2; bar.style.left = Math.round(cx) + "px"; }
      return true;
    }
    sg.hook = hook;
    var claim = 0;
    function open() {
      var s = S(); if (!s || !s.player || !s.scene) return false;
      if (stages.indexOf(sg) >= 0) return true;
      if (s.appMode !== "game") return false;
      if (!enter(owner)) return false;
      var p = s.player, k = keep;
      sg.was = { yaw: s.camYaw, tilt: s.camTilt, zoom: s.camZoom, studioCam: s.studioCam === topHook ? null : s.studioCam };
      s.camYaw = p.yaw || 0; s.camTilt = 0; s.camZoom = 1;               // from the front, all of you
      sg.back = backdropAt(k.x, k.y, k.z, R); s.scene.add(sg.back);
      if (!stages.length) { sg.fog = s.scene.fog; s.scene.fog = null; }
      stages.push(sg);
      s.studioCam = topHook;
      // another studio that set the camera and gave it back: the stage takes it again
      clearInterval(claim); claim = setInterval(function () { var q = S(); if (q && stages.indexOf(sg) >= 0 && !q.studioCam) q.studioCam = topHook; }, 250);
      hideCss(true); paceBar(sg);
      try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
      return true;
    }
    function close() {
      var i = stages.indexOf(sg); if (i < 0) return;
      var s = S(); clearInterval(claim);
      stages.splice(i, 1);
      if (sg.back) { s.scene.remove(sg.back); if (LVS.Character && LVS.Character.disposeObject) LVS.Character.disposeObject(sg.back); sg.back = null; }   // 📉 its sky and floor leave the graphics card
      if (sg.was) { s.camYaw = sg.was.yaw; s.camTilt = sg.was.tilt; s.camZoom = sg.was.zoom; }
      if (!stages.length) {
        if (s.studioCam === topHook) s.studioCam = sg.was && sg.was.studioCam || null;
        if (sg.fog !== undefined) s.scene.fog = sg.fog;
        hideCss(false);
      } else hideCss(true);
      paceBar(topStage());
      sg.was = null;
      leave(owner);                          // back on your spot in the city
    }
    // 🎥 the view from the front again (the 🖌 painting of 🫧 Soft Body)
    function front() { var s = S(); if (s && stages.indexOf(sg) >= 0) { s.camYaw = s.player.yaw || 0; s.camTilt = 0; } }
    return { open: open, close: close, on: function () { return stages.indexOf(sg) >= 0; }, front: front };
  }
  function topHook(cam) { var t = topStage(); return t ? t.hook(cam) : false; }
  return { enter: enter, leave: leave, pin: pin, hideWorld: hideWorld, active: active, isAway: isAway, why: why, owner: function () { return owners[owners.length - 1] || null; }, spot: function () { return keep; }, stage: stage };
})();
