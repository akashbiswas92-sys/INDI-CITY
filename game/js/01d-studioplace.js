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
  return { enter: enter, leave: leave, pin: pin, hideWorld: hideWorld, active: active, isAway: isAway, why: why, owner: function () { return owners[owners.length - 1] || null; }, spot: function () { return keep; } };
})();
