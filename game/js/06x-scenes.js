/* =====================================================================
   MODULE 6x: 👥 SCENES — one action, many people
   (made in 🎞 Keyframe Studio → 👥 Scene, played from 🎬 Actions)

   A scene action is a normal action of yours (js/06n-actionstudio.js: the
   Doer's animation and its events) with more people in it:
     🎯 Receiver(s)  the one(s) it is done to: their own keyed track
     👀 Onlookers    people standing by: keys of their own, or a ready
                     reaction at a 📍 marker (hands to face, step back,
                     flinch, run away, laugh, point, cheer, look)
     👥 Everyone nearby reacts (optional): bystanders in a radius play a
                     suitable onlooker reaction at a marker.
   Each extra person has a placement relative to the Doer (distance, side,
   facing: keyable), so the scene plays anywhere, around whoever does it.
   When it starts, everyone walks the last steps to their places, the
   tracks play in sync, and then they go back to what they were doing.

   Who does it: you (🎬 Actions, A / B / X / Y), or anyone else:
   LVS.ActionStudio.playScene(id, resident or cast character, {with}). AI
   minds may choose it (js/06k-brain.js movesFor → js/06m-gestures.js).

   🛡 Children (the game's own checks, js/09b-modelparts.js, js/06q-ages.js,
   js/06k-brain.js adult()):
     - never the Doer or a Receiver of a scene with someone in it (a hit, a
       grab, a slap, a push, a kiss…): only a grown-up is ever picked; if a
       child is nearest, the nearest grown-up is, or nobody;
     - an onlooker only with a harmless reaction (look, hands to face, step
       back, flinch, run away), staying where they are; never hand-made keys;
     - never in any role of a romantic scene.
   Fights keep their own rules (js/06f-fight.js is not touched).
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.Scenes = (function () {
  var st = null, DEG = Math.PI / 180, OUT = 0.45, runs = [], holds = [];
  var REST = { fArmLX: -0.15, fArmRX: -0.15 };
  function F(o) { var f = { fArmLX: -0.15, fArmRX: -0.15 }; for (var k in o) f[k] = o[k]; return f; }
  var GASP = F({ uArmLX: -1.25, uArmRX: -1.25, uArmLZ: -0.3, uArmRZ: 0.3, fArmLX: -2.5, fArmRX: -2.5, spineX: -0.16, headPitch: -0.12, hipsY: -0.02, fingL: 0.4, fingR: 0.4 });
  // ready reactions: frames (channels of js/08-animator.js), dur; back: steps back (m); away: runs off (m/s); g: a move of js/06m-gestures.js
  var REACTS = {
    look: { label: "👀 Look at them", dur: 2.4, frames: [F({}), F({ spineX: -0.04, headPitch: -0.06 }), F({ spineX: -0.04, headPitch: -0.04, headY: 0.08 }), F({})] },
    gasp: { label: "😱 Hands to face", dur: 2.2, frames: [F({}), GASP, Object.assign({}, GASP, { spineX: -0.1 }), F({})] },
    step_back: { label: "↩ Step back", dur: 1.4, back: 0.8, frames: [F({}), F({ spineX: -0.22, headPitch: -0.1, uArmLX: -0.7, uArmRX: -0.7, fArmLX: -1.7, fArmRX: -1.7, thLX: -0.25, shLX: 0.35 }),
      F({ spineX: -0.08, uArmLX: -0.3, uArmRX: -0.3, fArmLX: -1.1, fArmRX: -1.1 }), F({})] },
    flinch: { label: "😣 Flinch", dur: 1.1, frames: [F({}), F({ spineX: -0.25, headPitch: -0.2, uArmLX: -1.2, uArmRX: -1.2, fArmLX: -2.0, fArmRX: -2.0, hipsY: -0.03 }),
      F({ spineX: -0.2, headPitch: -0.15, uArmLX: -1.1, uArmRX: -1.1, fArmLX: -1.9, fArmRX: -1.9 }), F({})] },
    run_away: { label: "🏃 Run away", dur: 2.8, away: 3.4 },
    laugh: { label: "😂 Laugh", g: "laugh", grown: true },
    point: { label: "👉 Point", g: "point", grown: true },
    cheer: { label: "🙌 Cheer", g: "cheer", grown: true },
    clap: { label: "👏 Clap", g: "clap", grown: true }
  };
  var KID_OK = ["look", "gasp", "step_back", "flinch", "run_away"];        // 🛡 all a child ever does in a scene
  var SAY = { gasp: { a: ["Arre!", "Hai Ram!", "Oh no!", "Oye!"], k: ["Whoa!", "Mummy!"] }, laugh: { a: ["Hahaha!"] }, cheer: { a: ["Wah!", "Shabash!"] }, run_away: { a: ["Bachao!"], k: ["Mummy!"] } };
  var ROMANTIC = /kiss|smooch|snog|make ?out|romanc|love|flirt|cuddle|caress|seduc|sex|nude|naked|undress|chumm|pyaar|ishq/i;
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function pick(a) { return a[Math.floor(Math.random() * a.length) % a.length]; }
  function num(v, d) { return v === undefined || v === null || !isFinite(+v) ? d : +v; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(a) { a = clamp(a, 0, 1); return a * a * (3 - 2 * a); }
  function now() { return st ? st.elapsed : 0; }

  /* ---------------- who: the player, a resident, a 3D character of the cast ---------------- */
  function actor(x) {
    if (!x) return null;
    if (x.kind && x.ref !== undefined && x.id) return x;
    if (x === "player") return { kind: "player", ref: "player", id: "player", name: "You" };
    if (x.cast && x.cust) return { kind: "ped", ref: x, id: "c:" + x.cast, name: x.castName || x.cast };
    if (x.id !== undefined && x.family !== undefined) return { kind: "res", ref: x, id: "r:" + x.id, name: x.first || x.name || "Someone" };
    return null;
  }
  function pos(A) {
    var r = A.ref;
    if (A.kind === "player") { var p = st.player; return { x: p.x, z: p.z, yaw: p.yaw || 0 }; }
    if (A.kind === "ped") return { x: r.x, z: r.z, yaw: r.mesh ? r.mesh.rotation.y : 0 };
    return { x: r.x, z: r.z, yaw: r.yaw || 0 };
  }
  function rigOf(A) { return !A ? null : A.kind === "player" ? st.player.rig : A.kind === "ped" ? A.ref.cust && A.ref.cust.rig : A.ref.rig; }
  function same(A, B) { return !!(A && B && A.id === B.id); }

  /* ---------------- 🛡 children: the game's own checks, careful by default ---------------- */
  function modelIdOf(src) { try { return LVS.ModelInfo && src ? LVS.ModelInfo.body(src).id : null; } catch (e) { return null; } }
  function childRes(R) {
    if (!R) return false;
    try {
      if (R.role === "kid" || R.kind === "boy" || R.kind === "girl" || R.form === "boy" || R.form === "girl" || R.baby || R.toddler || (R.age !== undefined && R.age !== null && R.age < 18)) return true;
      var MP = LVS.ModelParts;
      if (MP && MP.isChild && MP.isChild(R)) return true;
      if (LVS.Ages && LVS.Ages.stage && LVS.Ages.stage(R) === "kid") return true;
      if (LVS.AnimSet && LVS.AnimSet.isChild && LVS.AnimSet.isChild(R)) return true;
      if (LVS.Brain && LVS.Brain.adult && !LVS.Brain.adult(R)) return true;
      var src = (R.body && R.body.customSrc) || null;
      if (src && MP && MP.childModel && MP.childModel(modelIdOf(src) || "body:loaded", src)) return true;
    } catch (e) { return true; }
    return false;
  }
  function isChild(x) {
    var A = actor(x); if (!A) return true;
    try {
      var MP = LVS.ModelParts;
      if (A.kind === "player") {
        var p = st.player;
        if (p.resident && childRes(p.resident)) return true;
        if (p.customSrc && MP && MP.refused) return !!MP.refused(modelIdOf(p.customSrc) || "body:loaded", p.customSrc, p.resident || null);
        return false;
      }
      if (A.kind === "ped") {
        var q = A.ref;
        if (q.role && q.role !== "adult") return true;
        return !!(MP && MP.childModel && MP.childModel("cast:" + q.cast, q.cust && q.cust.customSrc));
      }
      return childRes(A.ref);
    } catch (e) { return true; }
  }
  function ageText(A) {
    if (A.kind === "ped") return isChild(A) ? "child" : "grown-up";
    try { if (LVS.Ages && LVS.Ages.label) return (isChild(A) ? "child" : LVS.Ages.label(A.ref)); } catch (e) {}
    return isChild(A) ? "child" : "grown-up";
  }
  function romantic(a) {
    if (!a) return false;
    if (a.scene && a.scene.romantic) return true;
    if (ROMANTIC.test(a.name || "")) return true;
    return (a.events || []).some(function (ev) { return ev.type === "react" && /kiss|hug/.test(ev.clip || "") || ev.type === "say" && ROMANTIC.test(ev.text || ""); });
  }
  // with someone in it, or touching anyone: grown-ups only, as Doer and as Receiver
  function contact(a) {
    var sc = a && a.scene;
    return !!(sc && (sc.cast || []).some(function (c) { return c.role === "receiver"; })) || (a && a.events || []).some(function (ev) { return /^(hit|grab|release)$/.test(ev.type); });
  }

  /* ---------------- people nearby ---------------- */
  function inScene(A) {
    var r = A.ref;
    if (A.kind === "res") return !!(r.gest && r.gest.ext);
    if (A.kind === "ped") return !!r.scene;
    return runs.some(function (R) { return R.members.some(function (m) { return !m.done && m.A.kind === "player"; }); });
  }
  function free(A, mine) {
    var r = A.ref;
    if (A.kind === "player") { var p = st.player; return !!(p.rig && !p.rig.isProcedural && !p.inVehicle); }
    if (A.kind === "ped") return !!(r.cust && r.cust.rig && !r.off && r.mesh && (r.mesh.visible || r.mesh.userData.ksHid) && !r.bareGo && (!r.scene || r.scene === mine));
    var C = LVS.City, here = C && C.indoor ? C.indoor() : null, inB = r.inside && C && C.buildingAt ? C.buildingAt(r.x, r.z) : null;   // (not someone inside another building)
    return !!(r.root && r.rig && (!inB || inB === here) && !r.played && !r.inCar && !r.driving && !r.ride && r.state !== "ride" && !(r.lie && r.state === "stay") &&
      !r.bathing && !r.ctl && !r.grabbed && !r.gone && !r.swim && !r.seatH && (!(r.gest && r.gest.ext) || r.gest.ext === mine));
  }
  function people(x, z, rad, o) {
    o = o || {};
    var out = [], P = LVS.Population && LVS.Population.ready && LVS.Population.ready() ? LVS.Population : null;
    if (P) P.residents().forEach(function (R) {
      var A = actor(R); if (!A || !free(A, o.mine)) return;
      var d = Math.hypot(R.x - x, R.z - z); if (d <= rad) { A.d = d; out.push(A); }
    });
    (st.peds || []).forEach(function (q) {
      if (!q.cast || !q.cust) return;
      var A = actor(q); if (!A || !free(A, o.mine)) return;
      var d = Math.hypot(q.x - x, q.z - z); if (d <= rad) { A.d = d; out.push(A); }
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  }
  function byId(id) {
    if (!id) return null;
    if (id === "player") return actor("player");
    var m = /^r:(.+)$/.exec(id), c = /^c:(.+)$/.exec(id);
    if (m && LVS.Population && LVS.Population.all) { var R = LVS.Population.all().filter(function (q) { return String(q.id) === m[1]; })[0]; return R ? actor(R) : null; }
    if (c) { var q = (st.peds || []).filter(function (p) { return p.cast === c[1] && p.cust; })[0]; return q ? actor(q) : null; }
    return null;
  }
  /* 🎭 the 3D characters of the 👥 Cast (js/06c-cast.js), wherever they are: the ones you loaded,
     Zia, Ria, Anya, and Naina / Zara (loaded when asked). state: "here" (walking about), "living"
     (in a resident's life: that resident is the one to pick), "notloaded" (Naina, Zara: not yet). */
  function castList() {
    var C = LVS.Cast, out = [], p = st.player; if (!C || !C.recs) return out;
    var me = C.active && C.active(), R = C.recs;
    Object.keys(R).forEach(function (id) {
      var r = R[id]; if (!r || (id === me && !p.resident)) return;           // (that's you)
      var q = r.ped, A = q && q.cust && !q.off ? actor(q) : null;
      var o = { castId: id, name: r.name || id, A: A, state: r.inResident ? "living" : A ? "here" : "notloaded", busy: !!(A && !free(A)), living: r.inResident ? r.inResident.first : "" };
      if (A) { o.d = Math.hypot(q.x - p.x, q.z - p.z); o.kid = isChild(A); }
      out.push(o);
    });
    (C.defs ? C.defs() : []).forEach(function (d) {
      if (R[d.id] || !d.onDemand) return;
      out.push({ castId: d.id, name: d.name, A: null, state: d.status === "loading" ? "loading" : "notloaded", load: true });
    });
    return out;
  }
  // bring a 3D character of the cast in beside you (loading Naina / Zara first): → Promise(actor | null)
  function summon(castId, side) {
    var C = LVS.Cast, p = st.player; if (!C || !C.recs) return Promise.resolve(null);
    function bring() {
      var r = C.recs[castId], q = r && r.ped; if (!q || !q.cust || q.off || r.inResident) return null;
      var A = actor(q); if (!free(A)) return null;
      var a = (p.yaw || 0) + (side === undefined ? 0.9 : side), d = 1.8;
      q.x = p.x + Math.sin(a) * d; q.z = p.z + Math.cos(a) * d; q.vx = q.vz = 0; q.wd = null;
      if (q.mesh) { q.mesh.position.set(q.x, LVS.Physics.groundY(q.x, q.z), q.z); q.mesh.rotation.y = Math.atan2(p.x - q.x, p.z - q.z); }
      return A;
    }
    if (C.recs[castId]) return Promise.resolve(bring());
    var L = C.loadDef ? C.loadDef(castId) : null;
    if (!L) return Promise.resolve(null);
    return Promise.resolve(L).then(bring, function () { return null; });
  }
  // tap someone on screen: the person whose body is nearest the tap
  function pickAt(cx, cy, rad) {
    var cam = st.camera; if (!cam) return null;
    var v = new THREE.Vector3(), best = null, bd = rad || 60, w = window.innerWidth, h = window.innerHeight, p = st.player;
    people(p.x, p.z, 40).forEach(function (A) {
      var P0 = pos(A); v.set(P0.x, LVS.Physics.groundY(P0.x, P0.z) + 1.0, P0.z).project(cam);
      if (v.z > 1) return;
      var sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h, d = Math.hypot(sx - cx, sy - cy);
      if (d < bd) { bd = d; best = A; }
    });
    return best;
  }

  /* ---------------- tracks: keys in between, and the ready reactions ---------------- */
  function interp(keys, t) {
    var K = (keys || []).slice().sort(function (a, b) { return a.t - b.t; });
    if (!K.length) return {};
    var Z0 = /^(hip|body)(X|Y|Z|Yaw|Pitch|Roll)$/;        // (keyed only once moved: not in a key = 0)
    if (t <= K[0].t) return Object.assign({}, K[0].v);
    if (t >= K[K.length - 1].t) return Object.assign({}, K[K.length - 1].v);
    for (var i = 0; i < K.length - 1; i++) if (t >= K[i].t && t <= K[i + 1].t) {
      var a = (t - K[i].t) / Math.max(1e-4, K[i + 1].t - K[i].t), e = a * a * (3 - 2 * a), o = {}, v0 = K[i].v, v1 = K[i + 1].v, k;
      for (k in v0) o[k] = v0[k] + ((v1[k] !== undefined ? v1[k] : Z0.test(k) ? 0 : v0[k]) - v0[k]) * e;
      for (k in v1) if (o[k] === undefined) o[k] = Z0.test(k) ? v1[k] * e : v1[k];
      return o;
    }
    return Object.assign({}, K[K.length - 1].v);
  }
  function sample(frames, dur, t) {
    if (!frames || !frames.length) return {};
    var lt = clamp(t, 0, dur), fp = lt / Math.max(0.05, dur) * (frames.length - 1), i0 = Math.floor(fp), i1 = Math.min(frames.length - 1, i0 + 1), a = fp - i0, f0 = frames[i0], f1 = frames[i1], o = {};
    var k, v0, v1;
    for (k in f0) { v1 = f1[k] !== undefined ? f1[k] : f0[k]; o[k] = f0[k] + (v1 - f0[k]) * a; }
    for (k in f1) if (o[k] === undefined) { v0 = REST[k] || 0; o[k] = v0 + (f1[k] - v0) * a; }   // a channel that starts in the next frame
    return o;
  }
  function reactClip(name) {
    var R = REACTS[name];
    if (R && R.g) { var g = LVS.Gestures && LVS.Gestures._LIB && LVS.Gestures._LIB[R.g]; return g ? { frames: g.frames, dur: g.dur } : null; }
    if (R) return R;
    var G = LVS.Gestures && LVS.Gestures._LIB && LVS.Gestures._LIB[name];         // a move, a 🎭 reaction (r_stagger …) or one of your actions (act_…)
    return G ? { frames: G.frames, dur: G.dur } : null;
  }
  // 🛡 what a child may do: only the harmless ones
  function kidSafe(kind) { return KID_OK.indexOf(kind) >= 0 ? kind : kind === "r_flinch" ? "flinch" : "gasp"; }
  function reactOptions(kid) {
    return Object.keys(REACTS).filter(function (k) { return !kid || KID_OK.indexOf(k) >= 0; }).map(function (k) { return [k, REACTS[k].label]; });
  }
  function strip(f) { var o = {}; for (var k in f) if (k.charAt(0) !== "@") o[k] = f[k]; return o; }
  /* one person's pose and place at time t of the scene:
     e: {keys, cur, react:[{m, kind}], face}; mk: marker times; o: {kid, extra:[{kind, at}], cur} */
  function evalEntry(e, t, mk, o) {
    o = o || {};
    var base = o.cur ? Object.assign({}, o.cur) : e.keys && e.keys.length ? interp(e.keys, t) : Object.assign({}, e.cur || {});
    var out = { d: num(base["@d"], 1.5), a: num(base["@a"], 0), f: num(base["@f"], 0), back: 0, away: 0, moving: false, speed: 0, look: false };
    // ↔ ↕ ⤢ moved off that spot: right, up, forward as the Doer faces (m); a child stays where they are
    out.x = o.kid ? 0 : num(base["@x"], 0); out.y = o.kid ? 0 : num(base["@y"], 0); out.z = o.kid ? 0 : num(base["@z"], 0);
    var fr = o.kid ? Object.assign({}, REST) : strip(base);                            // 🛡 a child: never hand-made keys
    (e.react || []).concat(o.extra || []).forEach(function (r) {
      var at = r.at !== undefined ? r.at : mk ? mk[r.m] : undefined; if (at === undefined || at === null) return;
      var kind = o.kid ? kidSafe(r.kind) : r.kind, C = reactClip(kind); if (!C) return;
      var rt = t - at; if (rt < 0) return;
      var D = Math.max(0.2, C.dur || 1);
      if (C.back) out.back += C.back * smooth(rt / (D * 0.6));
      if (C.away) { var ra = Math.min(rt, D); out.away += C.away * ra; if (rt < D) { out.moving = true; out.speed = C.away; } }
      if (rt > D) return;
      out.look = true;
      if (C.frames) {
        var rf = sample(C.frames, D, rt), w = Math.min(smooth(rt / 0.15), smooth((D - rt) / 0.2));
        for (var k in rf) { var b = fr[k] !== undefined ? fr[k] : REST[k] || 0; fr[k] = b + (rf[k] - b) * w; }
      }
    });
    if (out.y) fr.bodyY = (fr.bodyY || 0) + out.y;                                    // up / down: the body lifted (js/08-animator.js)
    out.frame = fr;
    return out;
  }
  // where that puts them, around the Doer (anchor: {x, z, yaw}); m.home: a child or a bystander stays on their own spot
  function worldOf(anchor, ev, face, home) {
    var x, z, yaw;
    if (home) {
      var dx = home.x - anchor.x, dz = home.z - anchor.z, dl = Math.hypot(dx, dz) || 1, ux = dx / dl, uz = dz / dl, push = ev.back + ev.away;
      x = home.x + ux * push; z = home.z + uz * push;
      yaw = ev.moving && ev.away ? Math.atan2(ux, uz) : ev.look ? Math.atan2(-ux, -uz) : home.yaw;
    } else {
      var ang = anchor.yaw + ev.a * DEG, sx = Math.sin(ang), sz = Math.cos(ang), d = Math.max(0.25, ev.d) + ev.back + ev.away;
      x = anchor.x + sx * d; z = anchor.z + sz * d;
      if (ev.x || ev.z) {                                                              // right = (-cos, sin) of the Doer's yaw, forward = (sin, cos)
        var cy = Math.cos(anchor.yaw), sy = Math.sin(anchor.yaw), ox = ev.x || 0, oz = ev.z || 0;
        x += -cy * ox + sy * oz; z += sy * ox + cy * oz;
      }
      var rel = face === "away" ? ev.a * DEG : face === "same" ? 0 : ev.a * DEG + Math.PI;
      yaw = ev.moving && ev.away ? ang : anchor.yaw + rel + ev.f * DEG;
    }
    return { x: x, z: z, yaw: yaw };
  }
  // the placement of someone standing at (x, z) as seen from the Doer
  function placeOf(anchor, x, z) {
    var dx = x - anchor.x, dz = z - anchor.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - anchor.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    return { d: d, a: a / DEG };
  }

  /* ---------------- holding a body: the scene moves and poses it ---------------- */
  function clipOf(f) { return { pose: { frames: [f, f], duration: 1, loop: false } }; }
  function attach(m) {
    var A = m.A, r = A.ref;
    var ctl = m.ctl = {
      m: m,
      step: function (R, dt) {
        var o = m.now; if (!o) return true;
        R.x = o.x; R.z = o.z; R.face = o.yaw; R.vx = R.vz = 0;
        if (!o.moving && !o.turn) R.yaw = o.yaw;
        if (A.kind === "ped") { R.wface = o.yaw; if (!o.moving && R.mesh) R.mesh.rotation.y = o.yaw; }
        return true;
      },
      frame: function () {
        var o = m.now; if (!o) return null;
        if (o.moving || !o.frame) return { moving: !!o.moving, speed: o.speed || 1.2, clip: null };
        return { clip: clipOf(o.frame), t: 0, moving: false };
      },
      ended: function () { if (!m.done) { m.done = true; m.lost = true; } }
    };
    if (A.kind === "res") {
      if (r.gest && !r.gest.ext && LVS.Gestures) { try { LVS.Gestures.end(r); } catch (e) {} }
      r.gest = { name: "scene", ext: ctl, clip: null, t: 0, dur: 1e9, target: "scene", face: null, keepTalk: !!r.talk };
      if (r.state === "walk") { r.gestResume = true; r.vx = r.vz = 0; }
    } else if (A.kind === "ped") { r.scene = ctl; }
  }
  function detach(m) {
    if (m.released) return;
    m.released = true; m.done = true;
    var A = m.A, r = A.ref;
    if (A.kind === "res") { if (r.gest && r.gest.ext === m.ctl && LVS.Gestures) { try { LVS.Gestures.end(r); } catch (e) { r.gest = null; } } }
    else if (A.kind === "ped") { if (r.scene === m.ctl) { r.scene = null; r.wd = null; } }
  }
  function lost(m) {
    var A = m.A, r = A.ref;
    if (m.lost) return true;
    var why = "", nob = A.kind === "res" ? !r.root : A.kind === "ped" ? !r.cust : false;
    // a body can be rebuilt for a moment (clothes, detail level): keep their part unless it stays gone
    if (nob) { if (m.nb0 === undefined) m.nb0 = now(); if (now() - m.nb0 < 3) nob = false; } else m.nb0 = undefined;
    if (A.kind === "res") why = nob ? "no body" : r.ctl ? "driven" : r.grabbed ? "grabbed" : r.gone ? "gone" : r.played ? "played" : !(r.gest && r.gest.ext === m.ctl) ? "gesture " + (r.gest ? r.gest.name : "none") : "";
    else if (A.kind === "ped") why = nob ? "no body" : r.off ? "off" : r.scene !== m.ctl ? "taken" : "";
    if (why) m.why = why;                                                  // (for testing: why they left the scene)
    return !!why;
  }
  // 🎞 the studio holds people while you pose them: hold(A) → handle; set h.now = {x, z, yaw, frame}
  function hold(x) {
    var A = actor(x); if (!A || A.kind === "player") return null;
    var h = holds.filter(function (q) { return same(q.A, A) && !q.done; })[0];
    if (h) return h;
    h = { A: A, now: null, done: false, studio: true };
    attach(h); holds.push(h);
    return h;
  }
  function release(h) { if (!h) return; detach(h); holds = holds.filter(function (q) { return q !== h; }); }

  /* ---------------- planning a scene: who plays which part ---------------- */
  function markers(sc, dur) { var mk = {}; (sc.markers || []).forEach(function (q) { mk[q.id] = clamp(+q.t || 0, 0, dur); }); return mk; }
  function plan(a, doer, opts) {
    opts = opts || {};
    var sc = a && a.scene; if (!sc) return { ok: false, why: "Not a scene" };
    var D = actor(doer); if (!D) return { ok: false, why: "Nobody to do it" };
    var rom = romantic(a), touch = contact(a);
    // 🛡 a child never does anything to anyone, nor anything romantic
    if (isChild(D) && (touch || rom)) return { ok: false, why: "🛡 Not for a child", child: true };
    var dp = pos(D), fx = Math.sin(dp.yaw), fz = Math.cos(dp.yaw), taken = [D], reach = Math.max(1.6, +a.reach || 2.5);
    function usedA(A) { return taken.some(function (q) { return same(q, A); }); }
    var cast = (sc.cast || []).slice(), rec = [], onl = [];
    // Receivers: who you mean (with), the one picked in the studio if close, else the nearest grown-up in front
    cast.forEach(function (c, i) {
      if (c.role !== "receiver") return;
      var want = i === firstRec(cast) && opts.with ? actor(opts.with) : null, got = null;
      if (want && !usedA(want) && free(want) && !isChild(want) && Math.hypot(pos(want).x - dp.x, pos(want).z - dp.z) < 6) got = want;
      if (!got && opts.with && i === firstRec(cast) && opts.strict) return;
      if (!got && c.rid) { var pr = byId(c.rid); if (pr && pr.kind !== "player" && !usedA(pr) && free(pr) && !isChild(pr) && Math.hypot(pos(pr).x - dp.x, pos(pr).z - dp.z) < reach + 1) got = pr; }
      if (!got) {
        var best = null, bs = 1e9;
        people(dp.x, dp.z, reach).forEach(function (A) {
          if (usedA(A) || isChild(A)) return;                                             // 🛡 grown-ups only
          var P0 = pos(A), dx = P0.x - dp.x, dz = P0.z - dp.z, d = Math.hypot(dx, dz) || 1, ahead = (dx * fx + dz * fz) / d, s = d - ahead * 0.6;
          if (s < bs) { bs = s; best = A; }
        });
        got = best;
      }
      if (got) { taken.push(got); rec.push({ A: got, c: c }); }
    });
    // Onlookers: the nearest people around (🛡 a child only harmlessly, and never in a romantic scene)
    cast.forEach(function (c) {
      if (c.role !== "onlooker") return;
      var got = null;
      if (c.rid) { var pr = byId(c.rid); if (pr && pr.kind !== "player" && !usedA(pr) && free(pr) && !(rom && isChild(pr)) && Math.hypot(pos(pr).x - dp.x, pos(pr).z - dp.z) < 10) got = pr; }
      if (!got) got = people(dp.x, dp.z, 9).filter(function (A) { return !usedA(A) && !(rom && isChild(A)); })[0] || null;
      if (got) { taken.push(got); onl.push({ A: got, c: c }); }
    });
    return { ok: true, a: a, sc: sc, doer: D, rec: rec, onl: onl, romantic: rom, contact: touch, target: rec[0] ? rec[0].A : null, opts: opts };
  }
  function firstRec(cast) { for (var i = 0; i < cast.length; i++) if (cast[i].role === "receiver") return i; return -1; }

  /* ---------------- playing it ---------------- */
  // anchor: where the Doer stands and faces. The player stays where they are: as Doer, or (an NPC's scene) as Receiver.
  function begin(P, anchor) {
    var a = P.a, sc = P.sc, dur = Math.max(0.3, (a.clip && a.clip.duration) || sc.dur || 2) / (a.speed || 1);
    var sp = a.speed || 1, run = { P: P, a: a, sc: sc, dur: dur, sp: sp, mk: markers(sc, dur * sp), anchor: anchor, members: [], crowdDone: !(sc.crowd && sc.crowd.on), fired: {}, byPlayer: P.doer.kind === "player", t0: 0 };
    function add(A, c, role) {
      var kid = isChild(A), home = null, P0 = pos(A);
      if (kid || A.kind === "player") home = { x: P0.x, z: P0.z, yaw: P0.yaw };      // 🛡 a child stays where they are (and you are never moved)
      var m = { A: A, c: c, role: role, kid: kid, home: kid ? home : null, from: P0, extra: [], kx: 0, kz: 0, kvx: 0, kvz: 0, dmg: 0, run: run, now: null, done: false };
      if (A.kind !== "player") attach(m);
      run.members.push(m);
      return m;
    }
    if (P.doer.kind !== "player") { run.doerM = add(P.doer, null, "doer"); run.doerM.isDoer = true; }
    P.rec.forEach(function (q) { add(q.A, q.c, "receiver"); });
    P.onl.forEach(function (q) { add(q.A, q.c, "onlooker"); });
    // the player as a Receiver: the scene is laid around you, the Doer walks up
    var pm = run.members.filter(function (m) { return m.A.kind === "player"; })[0];
    if (pm && run.doerM) {
      var e0 = evalEntry(pm.c, 0, run.mk, {}), dp = pos(P.doer), pp = pos(pm.A);
      var yaw = Math.atan2(pp.x - dp.x, pp.z - dp.z) - e0.a * DEG, ang = yaw + e0.a * DEG, d = Math.max(0.25, e0.d);
      anchor = run.anchor = { x: pp.x - Math.sin(ang) * d, z: pp.z - Math.cos(ang) * d, yaw: yaw };
      pm.home = null;
    }
    // the walk to their places: as long as the furthest needs, at most 2 s
    var g = 0.3;
    run.members.forEach(function (m) {
      if (m.home || m.A.kind === "player") return;
      var W = target(run, m, 0), d = Math.hypot(W.x - m.from.x, W.z - m.from.z);
      g = Math.max(g, d / 1.8);
    });
    run.gather = Math.min(2, g);
    run.t0 = now() + run.gather;
    runs.push(run);
    run.members.forEach(function (m) { compute(run, m, -run.gather); });
    note(run);
    return run;
  }
  // t: seconds since the start; the tracks, markers and events are in the action's own time (× its speed)
  function evalOf(run, m, t) {
    if (m.isDoer) {
      var c = run.a.clip, f = c && c.frames ? sample(c.frames, c.duration, t * run.sp) : {};
      return { frame: f, d: 0, a: 0, f: 0, back: 0, away: 0, moving: false, speed: 0, look: false };
    }
    return evalEntry(m.c || {}, t * run.sp, run.mk, { kid: m.kid, extra: m.extra });
  }
  function target(run, m, t) {
    if (m.isDoer) return { x: run.anchor.x, z: run.anchor.z, yaw: run.anchor.yaw };
    return worldOf(run.anchor, evalOf(run, m, t), m.c && m.c.face, m.home);
  }
  function compute(run, m, t) {
    var tt = clamp(t, 0, run.dur), ev = evalOf(run, m, tt), W = m.isDoer ? target(run, m, tt) : worldOf(run.anchor, ev, m.c && m.c.face, m.home);
    var o = { x: W.x + m.kx, z: W.z + m.kz, yaw: W.yaw, frame: ev.frame, moving: ev.moving, speed: ev.speed };
    if (t < 0 && !m.home && m.A.kind !== "player") {                      // walking to their place
      var g = run.gather || 0.3, k = smooth((t + g) / g), dd = Math.hypot(W.x - m.from.x, W.z - m.from.z);
      o.x = m.from.x + (W.x - m.from.x) * k; o.z = m.from.z + (W.z - m.from.z) * k;
      if (dd > 0.3 && k < 0.97) { o.moving = true; o.speed = Math.max(1, dd / g * 1.3); o.yaw = Math.atan2(W.x - m.from.x, W.z - m.from.z); o.turn = true; o.frame = null; }
      else o.frame = ev.frame;
    } else if (t < 0) { o.frame = m.kid ? null : ev.frame; o.moving = false; if (m.home && !ev.look) o.yaw = m.home.yaw; }
    if (t > run.dur) {                                                    // and back to standing
      var k2 = clamp((t - run.dur) / OUT, 0, 1), f = {};
      for (var q in ev.frame) f[q] = ev.frame[q] + ((REST[q] || 0) - ev.frame[q]) * k2;
      o.frame = f; o.moving = false;
    }
    m.now = o;
  }
  function update(dt) {
    if (!st) return;
    for (var i = runs.length - 1; i >= 0; i--) {
      var run = runs[i], t = now() - run.t0, tc = t * run.sp;
      // 👥 everyone nearby reacts, at its marker
      if (!run.crowdDone && tc >= (run.mk[run.sc.crowd.m] !== undefined ? run.mk[run.sc.crowd.m] : 0)) { run.crowdDone = true; crowd(run, tc); }
      if (!run.byPlayer) npcEvents(run, tc);
      run.members.forEach(function (m) {
        if (m.done) return;
        if (m.A.kind !== "player" && lost(m)) { detach(m); return; }
        if (m.kvx || m.kvz) {                                            // knocked back: slides, slowing
          m.kx += m.kvx * dt; m.kz += m.kvz * dt; var fr = Math.max(0, 1 - dt * 5); m.kvx *= fr; m.kvz *= fr;
          if (Math.abs(m.kvx) + Math.abs(m.kvz) < 0.02) m.kvx = m.kvz = 0;
        }
        if (m.crowd && tc > m.until) { detach(m); return; }
        compute(run, m, t);
      });
      if (t > run.dur + OUT || (run.doerM && run.doerM.done)) finish(run);
    }
    autoTick(dt);
  }
  function finish(run) {
    runs = runs.filter(function (r) { return r !== run; });
    run.members.forEach(function (m) {
      var was = m.done; detach(m);
      // the damage of a hit lands once the scene is over (the fight, or the running away, comes after)
      if (!was && m.dmg > 0 && run.byPlayer && m.A.kind === "res" && !m.kid && LVS.Fight && LVS.Fight._hitResident) { try { LVS.Fight._hitResident(m.A.ref, m.dmg, 0, 0); } catch (e) {} }
    });
  }
  function stop(run) { if (run) finish(run); }
  function stopAll() { runs.slice().forEach(finish); }
  function crowd(run, t) {
    var an = run.anchor, r = clamp(+run.sc.crowd.r || 8, 2, 20), n = 0;
    people(an.x, an.z, r).forEach(function (A) {
      if (n >= 12 || A.kind === "player" || run.members.some(function (m) { return same(m.A, A); })) return;
      var kid = isChild(A); if (kid && run.P.romantic) return;                  // 🛡 never part of a romantic scene
      var list = kid ? KID_OK : ["gasp", "step_back", "look", "flinch", "point", "laugh", "cheer", "run_away"];
      var kind = list[Math.floor(Math.random() * list.length)], P0 = pos(A);
      var m = { A: A, c: { react: [] }, role: "crowd", crowd: true, kid: kid, home: { x: P0.x, z: P0.z, yaw: P0.yaw }, from: P0, extra: [{ kind: kind, at: t + Math.random() * 0.35 }], kx: 0, kz: 0, kvx: 0, kvz: 0, run: run, now: null };
      var C = reactClip(kid ? kidSafe(kind) : kind); m.until = t + (C ? C.dur : 2) + 0.6;
      attach(m); run.members.push(m); n++;
      if (Math.random() < 0.4) say(m, kind);
    });
  }
  function say(m, kind) {
    var L = SAY[m.kid ? kidSafe(kind) : kind]; if (!L || m.A.kind !== "res" || !LVS.Talk || !LVS.Talk.shout) return;
    var l = m.kid ? L.k : L.a; if (!l) return;
    try { LVS.Talk.shout(m.A.ref, pick(l)); } catch (e) {}
  }
  function note(run) {
    try {
      var D = run.P.doer, T = run.P.target;
      if (LVS.Brain && LVS.Brain.note && D.kind !== "player") LVS.Brain.note("move", D.name + ' did "' + run.a.name + '"' + (T ? " with " + (T.kind === "player" ? "{you}" : T.name) : ""), run.anchor.x, run.anchor.z, { r: 14 });
    } catch (e) {}
  }

  /* ---------------- events on the scene's people ---------------- */
  function memberOf(run, x) { var A = actor(x); return A ? run.members.filter(function (m) { return !m.done && same(m.A, A); })[0] || null : null; }
  // who an event is for: r1 / r2 … one Receiver, rall: all of them, onl: the onlookers (react and say only)
  function who(run, w, type) {
    var R = run.members.filter(function (m) { return m.role === "receiver" && !m.done; }), O = run.members.filter(function (m) { return m.role === "onlooker" && !m.done; });
    var touch = /^(hit|grab|release)$/.test(type || "");
    var out = !w || w === "r1" ? R.slice(0, 1) : /^r\d$/.test(w) ? R.slice(+w.slice(1) - 1, +w.slice(1)) : w === "rall" ? R : w === "onl" ? (touch ? [] : O) : w === "all" ? (touch ? R : R.concat(O)) : R.slice(0, 1);
    return out.filter(function (m) { return !(touch && m.kid); });                 // 🛡 never on a child
  }
  function reactOn(m, clip) {
    var run = m.run; if (!run) return;
    m.extra.push({ kind: m.kid ? kidSafe(clip) : clip, at: (now() - run.t0) * run.sp });
  }
  function knock(m, fromX, fromZ, amt) {
    var P0 = m.now || pos(m.A), dx = P0.x - fromX, dz = P0.z - fromZ, d = Math.hypot(dx, dz) || 1;
    m.kvx += dx / d * amt * 2.2; m.kvz += dz / d * amt * 2.2;
  }
  // an event of the action, on the scene's people. Returns true when the scene took care of it.
  function fire(run, ev) {
    if (!run || !ev) return false;
    if (ev.type === "react") { var L = who(run, ev.who, "react"); L.forEach(function (m) { if (m.A.kind === "player") return; reactOn(m, ev.clip || "r_flinch"); }); return L.length > 0 || !!ev.who; }
    if (ev.type === "hit") {
      var H = who(run, ev.who, "hit"), an = run.anchor;
      H.forEach(function (m) {
        if (m.kid) return;                                                          // 🛡 (never: who() leaves children out)
        if (ev.knock > 0) knock(m, an.x, an.z, ev.knock);
        var rig = rigOf(m.A); if (LVS.SoftBody && rig) { try { LVS.SoftBody.poke(rig, 1.2); } catch (e) {} }
        if (ev.damage > 0) m.dmg += +ev.damage;
        if (m.A.kind === "res" && LVS.Relations && LVS.Relations.hurt) { var by = run.P.doer.kind === "player" ? st.player.resident : run.P.doer.ref; if (by && by.id !== undefined) try { LVS.Relations.hurt(m.A.ref, by); } catch (e) {} }
        if (m.A.kind === "player" && ev.damage > 0 && LVS.Fight && LVS.Fight._hurtPlayer) { try { LVS.Fight._hurtPlayer(+ev.damage, { x: an.x, z: an.z }); } catch (e) {} }
      });
      return H.length > 0 || !!ev.who;
    }
    if (ev.type === "say" && ev.who === "onl") { who(run, "onl", "say").forEach(function (m) { if (m.A.kind === "res" && LVS.Talk && LVS.Talk.shout) try { LVS.Talk.shout(m.A.ref, String(ev.text || "").slice(0, 120)); } catch (e) {} }); return true; }
    return false;
  }
  // an NPC's scene: its events fire here (hits, reactions, words; grabs and objects are for your hands only)
  function npcEvents(run, t) {
    (run.a.events || []).forEach(function (ev) {
      if (run.fired[ev.id]) return;
      var et = ev.marker && run.mk[ev.marker] !== undefined ? run.mk[ev.marker] : ev.t / (run.a.speed || 1);
      if (t < et) return;
      run.fired[ev.id] = true;
      try {
        if (fire(run, ev)) return;
        if (ev.type === "say") {
          var line = String(ev.text || "").slice(0, 120); if (!line || !LVS.Talk || !LVS.Talk.shout) return;
          var T = who(run, "r1", "say")[0], sp = ev.who === "them" && T ? T.A : run.P.doer;
          if (sp.kind === "res") LVS.Talk.shout(sp.ref, line); else if (sp.kind === "player") toast("🗨 " + line, 2400);
        }
      } catch (e) { if (window.console) console.warn("Scene:", e); }
    });
  }
  // the player's pose while they're the Receiver (or an onlooker) of someone else's scene (js/06n-actionstudio.js playerAnim)
  function playerPose(moving) {
    for (var i = 0; i < runs.length; i++) {
      var m = runs[i].members.filter(function (q) { return q.A.kind === "player" && !q.done; })[0];
      if (!m) continue;
      if (moving || st.player.inVehicle) { m.done = true; continue; }        // you walked off: the scene goes on without you
      var o = m.now; if (!o || !o.frame) return null;
      st.player.yaw = o.yaw;
      return { clips: { pose: { frames: [o.frame, o.frame], duration: 1, loop: false } }, t: 0, scene: true };
    }
    return null;
  }

  /* ---------------- someone else does it: an NPC (AI minds, rules, or by itself) ---------------- */
  function playNpc(a, doer, opts) {
    opts = opts || {};
    if (!a || !a.scene || !a.clip || !a.clip.frames || a.clip.native) return false;
    var D = actor(doer); if (!D || D.kind === "player" || !free(D)) return false;
    var w = opts.with === "player" ? actor("player") : opts.with ? actor(opts.with) : null;
    if (w && w.kind === "player" && (isChild(w) || !free(w) || (st.player.resident && st.player.resident === D.ref))) w = null;
    if (w && isChild(w) && (contact(a) || romantic(a))) return false;                    // 🛡 they meant a child: not at all
    var P = plan(a, D, { with: w && w.kind !== "player" ? w.ref : null });
    if (!P.ok) return false;
    // you: the Receiver, if they meant you (never a child; see isChild)
    if (w && w.kind === "player" && P.sc.cast.some(function (c) { return c.role === "receiver"; })) {
      var c0 = P.sc.cast[firstRec(P.sc.cast)];
      if (P.rec.length && P.rec[0].c === c0) P.rec.shift();
      P.rec.unshift({ A: w, c: c0 }); P.target = w;
      P.onl = P.onl.filter(function (q) { return !same(q.A, w); });
    }
    if (contact(a) && !P.rec.length) return false;                                 // nobody grown-up to do it with
    var dp = pos(D), T = P.target, yaw = T ? Math.atan2(pos(T).x - dp.x, pos(T).z - dp.z) : dp.yaw;
    begin(P, { x: dp.x, z: dp.z, yaw: yaw });
    return true;
  }
  function list() { return LVS.ActionStudio && LVS.ActionStudio.list ? LVS.ActionStudio.list().filter(function (a) { return a.scene && a.clip && a.clip.frames && !a.clip.native; }) : []; }
  function moveName(a) { var n = "scene_" + String(a.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""); return (LVS.Gestures && LVS.Gestures.norm ? LVS.Gestures.norm(n) : n.slice(0, 24)); }
  function byMove(key) { var k = String(key || ""); return list().filter(function (a) { return a.scene.npc !== false && moveName(a) === k; })[0] || null; }
  // the scene moves an AI mind may choose (js/06k-brain.js): grown-ups only, and with a grown-up
  function moves(R, T) {
    var B = LVS.Brain, ad = function (X) { return X == null ? true : B && B.adult ? B.adult(X) : !isChild(X === "player" ? "player" : X); };
    if (!ad(R) || isChild(R) || (T != null && !ad(T))) return [];
    return list().filter(function (a) { return a.scene.npc !== false; }).map(moveName);
  }
  // 🤖 "People do it by themselves now and then": a grown-up next to another grown-up, once in a while
  var autoT = 12, autoCd = {};
  function autoTick(dt) {
    if ((autoT -= dt) > 0) return; autoT = 9 + Math.random() * 8;
    if (!st || st.appMode !== "game" || runs.length > 2 || st.instructor) return;
    var L = list().filter(function (a) { return a.scene.auto && (!autoCd[a.id] || now() - autoCd[a.id] > 90); });
    if (!L.length || Math.random() > 0.5) return;
    var a = pick(L), p = st.player;
    var D = people(p.x, p.z, 25).filter(function (A) { return !isChild(A) && A.kind === "res" && A.ref.state === "stay" && !A.ref.talk && !A.ref.gest; });
    for (var i = 0; i < D.length; i++) {
      var P0 = pos(D[i]), near = people(P0.x, P0.z, 2.4).filter(function (B) { return !same(B, D[i]) && !isChild(B) && B.kind !== "player"; })[0];
      if (contact(a) && !near) continue;
      if (playNpc(a, D[i].ref, { with: near ? near.ref : null })) { autoCd[a.id] = now(); return; }
    }
  }

  function init(state) { st = state; }
  return {
    init: init, update: update, plan: plan, begin: begin, stop: stop, stopAll: stopAll, fire: fire, who: who, memberOf: memberOf, reactOn: reactOn, knock: knock,
    playNpc: playNpc, playerPose: playerPose, byMove: byMove, moves: moves, moveName: moveName, list: list,
    isChild: isChild, romantic: romantic, contact: contact, actor: actor, pos: pos, people: people, byId: byId, pickAt: pickAt, castList: castList, summon: summon, ageText: ageText, free: free, inScene: inScene,
    evalEntry: evalEntry, worldOf: worldOf, placeOf: placeOf, interp: interp, hold: hold, release: release, reactOptions: reactOptions, kidSafe: kidSafe,
    REACTS: REACTS, KID_OK: KID_OK, running: function () { return runs; }, _holds: function () { return holds; }
  };
})();
