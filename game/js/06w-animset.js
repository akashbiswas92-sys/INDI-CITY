/* MODULE 6w: 🎞 ANIMATIONS — choose the animation each grown-up resident,
   and each playable character, uses for each part of their day. It lives in
   👥 Cast (js/06c-cast.js): 🎞 Animations in a resident's profile, 🎞 on a 3D
   character's row, and 🎞 Everyone's animations above the residents.

   Who:   every grown-up resident (the defaults), one playable character,
          or one grown-up resident (a choice for them wins over the defaults).
   Slots: residents — standing, walking, running, talking, sitting, eating,
          asleep, cooking, washing, showering, praying, at work, driving,
          on guard, punching, kicking, hit, swimming, treading water, drowning;
          players — standing, walking, running, jumping.
   Each slot plays one of:
     • the game's default (the body's own clip if it has one, js/06v-ownmoves.js)
     • 🎮 the game's shared pose (the body's own clip switched off)
     • one of the body's own clips (Naina, Zara, loaded Mixamo/Meshy models)
     • one of your 🤝 Action Studio actions (js/06n-actionstudio.js)
     • one of the 👋 gestures (js/06m-gestures.js)
   A body without the chosen own clip keeps the default.

   🎭 Actions: as many named actions as you like (dance, salsa, kiss, salute,
   yoga …) on top of the slots: for every grown-up resident, for one resident,
   or for a character you play. Each plays one of the clips above; "👫 with
   someone" makes it a two-person action (they walk up to the other, and both
   play it). Residents do them when asked (instructor mode, js/06p-society.js;
   an AI talk, js/06e-talk.js) and AI minds pick them on their own
   (js/06k-brain.js). Asked for something they can't do, a resident wishes
   they knew how (🧩 Missing in 🏛 Society); add an action of that name and the
   wish comes true: they remember learning it and do it when asked next time.
   ▶ tries one now. Kept in lvs-anims as "x:<name>" (the clip) and "w:<name>"
   (with someone) beside the slots.

   🛡 Children, toddlers and babies are not in the list and always keep the
   game's own animations: no choice made here ever reaches a child (forResident
   and forPlayer both refuse a child). See CHILD-SAFETY-RULES.md. */
LVS.AnimSet = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js
  var KEY = "lvs-anims";
  var RES = [
    ["idle", "🧍 Standing"], ["walk", "🚶 Walking"], ["run", "🏃 Running"], ["talk", "💬 Talking"],
    ["sit", "🪑 Sitting"], ["eat", "🍛 Eating"], ["sleep", "😴 Asleep"], ["cook", "🍳 Cooking"],
    ["wash", "🧼 Washing"], ["shower", "🚿 Showering"], ["pray", "🙏 Praying"], ["work", "🧾 At work"],
    ["drive", "🛺 Driving"], ["guard", "🥊 On guard"], ["punch", "👊 Punching"], ["kick", "🦵 Kicking"],
    ["hit", "💥 Getting hit"], ["swim", "🏊 Swimming"], ["tread", "🌊 Treading water"], ["drown", "🆘 Drowning"]];
  var PLAYER = [["idle", "🧍 Standing"], ["walk", "🚶 Walking"], ["run", "🏃 Running"], ["jump", "🤸 Jumping"]];
  var ONCE = { punch: 1, kick: 1, hit: 1 };                // played once through, not looped
  var POSE = { tv: "sit", study: "sit", ride: "sit", eat: "eat", cook: "cook", wash: "wash", shower: "shower", pray: "pray", counter: "work", teach: "talk", drive: "drive" };

  var st = null, D = null;
  function data() {
    if (D) return D;
    try { D = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { D = null; }
    if (!D || typeof D !== "object") D = {};
    D.all = D.all || {}; D.res = D.res || {}; D.pl = D.pl || {};
    return D;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data())); } catch (e) { toast("Couldn't save: storage full"); } }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 1800); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* 🛡 a child (any age under 18, any "kid", any baby or toddler) is never set: js/00c-children.js childForAnimations */
  function isChild(R) { return KIDS.animationsRefused(R); }

  /* ---------------- what a choice plays ---------------- */
  function clipOf(rig, name) { return LVS.OwnMoves ? LVS.OwnMoves.clipOf(rig, name) : null; }
  function loopFrames(frames, dur) { return { frames: frames, duration: Math.max(0.2, dur || 1), loop: true, speed: 1 }; }
  // a choice ("own:Name", "act:id", "gest:name") made playable on this rig
  function resolve(v, rig) {
    if (!v) return null;
    if (v === "game") return { game: true };
    var i = v.indexOf(":"), k = v.slice(0, i), n = v.slice(i + 1);
    if (k === "own") { var c = clipOf(rig, n); return c ? { native: n, dur: c.duration || 1 } : null; }
    if (k === "act") {
      var a = LVS.ActionStudio && LVS.ActionStudio.get(n), cl = a && a.clip; if (!cl) return null;
      if (cl.native) { var nc = clipOf(rig, cl.native); return nc ? { native: cl.native, dur: nc.duration || 1 } : null; }
      return cl.frames && cl.frames.length ? { frames: loopFrames(cl.frames, cl.duration), dur: cl.duration || 1 } : null;
    }
    if (k === "gest") { var g = LVS.Gestures && LVS.Gestures._LIB && LVS.Gestures._LIB[n]; return g && g.frames ? { frames: loopFrames(g.frames, g.dur), dur: g.dur || 1 } : null; }
    return null;
  }
  // 👪 a resident given a 3D character's body (🎛 Studios → 👪 Citizens): what that character uses, when nothing is chosen for them
  function baseTable(R) { var c = LVS.Citizens && LVS.Citizens.baseCastOf ? LVS.Citizens.baseCastOf(R.id) : null; return c ? data().pl["cast:" + c] || null : null; }
  var BASE_SLOT = { idle: 1, walk: 1, run: 1 };
  function choice(R, slot) {
    var d = data(), mine = d.res[R.id], bt = BASE_SLOT[slot] ? baseTable(R) : null;
    return (mine && mine[slot]) || (bt && bt[slot] && bt[slot] !== "game" ? bt[slot] : "") || d.all[slot] || "";
  }

  /* which part of their day R is in now (same reading as js/06v-ownmoves.js) */
  function slotOf(R, o) {
    var c = R.ctl;
    if (c) {
      if (c.mode === "down") return null;
      if (c.hitT > 0) return { slot: "hit", frac: (0.42 - c.hitT) / 0.42 };
      if (o.moving) return { slot: o.spd > 2 ? "run" : "walk" };
      if (c.move) return { slot: c.move.name === "kick" ? "kick" : "punch", frac: c.move.t / Math.max(0.1, c.move.dur) };
      if (c.ems) return null;                     // (treating someone, pushing a stretcher, mending a car)
      if (R.ctlClip && c.mode !== "flee") return { slot: "guard" };
      return null;
    }
    if (o.GF && o.GF.clip) return null;             // a gesture keeps its own moves
    if (R.swim) { var p = R.swim.pose; return { slot: p === "flail" ? "drown" : (p === "swim" || p === "dive") ? "swim" : "tread", dive: p === "dive" }; }
    if (o.moving) return { slot: o.spd > 2 ? "run" : "walk" };
    if (o.lying) return { slot: "sleep" };
    if (R.state !== "stay" && R.state !== "ride") return { slot: "idle" };
    if (R.pose) {
      var ps = R.pose.indexOf("car") === 0 ? "drive" : POSE[R.pose];
      if (ps === "sit" || ps === "eat") return R.seatH && !(R.talk && !R.seatH) ? { slot: ps } : { slot: R.talk ? "talk" : "idle" };
      if (ps) return { slot: ps };
    }
    return { slot: R.talk ? "talk" : "idle" };
  }

  /* a resident: null (no choice: the game's way), {game:true}, or a clip
     {native, t, hipsY, flat} / {frames, t} */
  function forResident(R, draw, o) {
    if (isChild(R) || !draw) return null;
    if (R.gest && R.gest.xact) return actionFrame(R, draw);          // 🎭 an action under way
    var s = slotOf(R, o); if (!s) return null;
    var v = choice(R, s.slot); if (!v) return null;
    var r = resolve(v, draw); if (!r) return null;
    if (r.game) return r;
    var t = ONCE[s.slot] ? Math.max(0, Math.min(0.999, s.frac || 0)) * r.dur : (R.animT || 0);
    if (r.frames) return { frames: r.frames, t: t, slot: s.slot };
    var out = { native: r.native, name: r.native, t: t, slot: s.slot, user: true };
    if (s.slot === "sleep") out.flat = "back";
    else if (s.slot === "swim") out.flat = "front";
    else if (s.slot === "tread" || s.slot === "drown") out.hipsY = 0;
    else if ((s.slot === "sit" || s.slot === "eat") && R.seatH && draw.native) {
      var sc = draw.root.scale.y, hr = draw.hipsRestY || draw.native.hips0.y;
      out.hipsY = (R.seatH + 0.08 * sc / 0.97 - hr * sc) / sc;
    }
    return out;
  }

  /* ---------------- 🎭 named actions ---------------- */
  // "Salsa Dance!" -> "salsa dance": what the name is matched by (words, any order of case)
  function actName(n) { return String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 40); }
  function words(t) { return (" " + actName(t) + " ").replace(/_/g, " "); }
  function actsIn(t) {       // {name: {v, pair}} of one table
    var out = {};
    Object.keys(t || {}).forEach(function (k) { if (k.indexOf("x:") === 0 && typeof t[k] === "string") out[k.slice(2)] = { name: k.slice(2), v: t[k], pair: !!t["w:" + k.slice(2)] }; });
    return out;
  }
  // what R can do: everyone's actions, with R's own on top (never a child's)
  function actionsOf(R) {
    if (isChild(R)) return {};
    var d = data(), all = actsIn(d.all), mine = actsIn(d.res[R.id]), bt = baseTable(R), base = bt ? actsIn(bt) : {};
    for (var b in base) all[b] = base[b];          // 👪 what the 3D character whose body they have knows
    for (var k in mine) all[k] = mine[k];
    return all;
  }
  function playerActions() { var k = playerKey(), p = st && st.player; if (!k || (p && p.resident && isChild(p.resident)) || KIDS.playerIsChild(st)) return {}; return actsIn(data().pl[k]); }
  // an action R can do (one with a clip chosen), by name ("salsa", "salsa_dance", "Salsa dance")
  function actionOf(R, name) { var n = actName(String(name || "").replace(/_/g, " ")), A = n ? actionsOf(R)[n] : null; return A && A.v ? A : null; }
  // the action named in what someone was told ("go and dance the salsa" -> "salsa"): the longest name found
  function match(R, text) {
    var t = words(text), acts = actionsOf(R), best = null;
    Object.keys(acts).forEach(function (n) { if (acts[n].v && t.indexOf(" " + n + " ") >= 0 && (!best || n.length > best.name.length)) best = acts[n]; });
    return best;
  }
  function grownTarget(T) {
    if (T === "player") { var p = st && st.player; return !!p && !(p.resident && isChild(p.resident)) && !KIDS.playerIsChild(st); }   // 🛡 (also a child's model you play)
    return !!T && !isChild(T);
  }
  function bodyOf(R) { return R.rig || null; }
  function idle(R) { return !!R && !!R.root && !R.played && !R.ctl && !R.bathing && !(R.lie && R.state === "stay") && !R.ride; }
  // R does the action now; with someone (opts.with: a resident or "player") for a two-person one.
  // false when they can't: a child, busy, no such clip on their body, or nobody (grown-up) to do it with
  function perform(R, name, opts) {
    opts = opts || {};
    var A = actionOf(R, name); if (!A || !idle(R)) return false;
    var r = resolve(A.v, bodyOf(R)); if (!r || r.game) return false;
    var T = A.pair ? opts.with || null : null;
    if (A.pair && (!T || T === R || !grownTarget(T) || (T !== "player" && !idle(T)))) return false;
    var dur = Math.max(1.2, r.dur < 2 ? r.dur * 2 : r.dur);
    R.gest = { name: "x:" + A.name, xact: A.v, xname: A.name, clip: null, t: 0, dur: dur, keepTalk: !!R.talk, face: null };
    if (T) { R.gest.approach = true; R.gest.target = T; R.gest.pair = { me: A.name, them: A.name, reach: 0.55, custom: true }; R.gest.dur = 9; R.gest.xdur = dur; }
    if (R.state === "walk") { R.gestResume = true; R.vx = R.vz = 0; }
    return true;
  }
  // the one being hugged, kissed …: their own clip of that action if they have it, else the same one
  function partner(T, A, R) {
    if (T === "player" || !idle(T)) return;
    var mine = actionOf(T, A.me), v = (mine && mine.v) || R.gest.xact, r = resolve(v, bodyOf(T));
    T.gest = { name: "x:" + A.me, xact: r && !r.game ? v : null, xname: A.me, clip: null, t: 0, dur: R.gest.dur, face: { x: R.x, z: R.z }, keepTalk: !!T.talk };
    if (T.state === "walk") { T.gestResume = true; T.vx = T.vz = 0; }
  }
  // the clip of an action under way (population asks each frame, via forResident)
  function actionFrame(R, draw) {
    var G = R.gest; if (!G || !G.xact || G.approach) return null;
    var r = resolve(G.xact, draw); if (!r || r.game) return null;
    var t = G.t % Math.max(0.2, r.dur);
    if (r.frames) return { frames: r.frames, t: t, slot: "action" };
    return { native: r.native, name: r.native, t: t, slot: "action", user: true };
  }
  // ▶ for the one you play
  var pAct = null;
  function performPlayer(name) {
    var p = st && st.player; if (!p || !p.rig || p.inVehicle) return false;
    if ((p.resident && isChild(p.resident)) || KIDS.playerIsChild(st)) return false;   // 🛡 (also a child's model you play: js/00c-children.js)
    var A = playerActions()[actName(name)]; if (!A) return false;
    var r = resolve(A.v, p.rig); if (!r || r.game) return false;
    pAct = { v: A.v, start: st.elapsed, dur: Math.max(1.2, r.dur < 2 ? r.dur * 2 : r.dur) };
    if (A.pair && LVS.Population && LVS.Population.all) {      // a grown-up right beside you joins in
      var near = LVS.Population.folk().filter(function (O) { return O !== p.resident && idle(O) && LVS.Where.level(O, "player") && !isChild(O) && Math.hypot(O.x - p.x, O.z - p.z) < 2.5; })
        .sort(function (a, b) { return Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z); })[0];
      if (near) { var mine = actionOf(near, A.name), v = (mine && mine.v) || A.v, rr = resolve(v, bodyOf(near));
        near.gest = { name: "x:" + A.name, xact: rr && !rr.game ? v : null, xname: A.name, clip: null, t: 0, dur: pAct.dur, face: { x: p.x, z: p.z }, keepTalk: !!near.talk }; }
    }
    return true;
  }
  function playerFrame(mode) {
    if (!pAct) return null;
    var p = st.player;
    if (mode !== "idle" || st.elapsed - pAct.start > pAct.dur || !p.rig) { pAct = null; return null; }
    var r = resolve(pAct.v, p.rig); if (!r || r.game) { pAct = null; return null; }
    r.t = (st.elapsed - pAct.start) % Math.max(0.2, r.dur);
    return r;
  }
  // a new action: wishes for it come true (js/06p-society.js)
  function learnt(w, name) {
    if (!LVS.Society || !LVS.Society.fulfil) return;
    var who = w.indexOf("res:") === 0 ? w.slice(4) : w === "all" ? null : undefined;
    if (who === undefined) return;
    try { LVS.Society.fulfil(name, who); } catch (e) {}
  }

  /* the player: who they are (a cast character or a resident they play) */
  function playerKey() {
    var p = st && st.player; if (!p) return null;
    if (p.resident) return "play:" + p.resident.id;
    return "cast:" + (LVS.Cast && LVS.Cast.active ? LVS.Cast.active() : "hero");
  }
  function forPlayer(mode, t) {
    var p = st && st.player; if (!p || !p.rig) return null;
    if ((p.resident && isChild(p.resident)) || KIDS.playerIsChild(st)) return null;   // 🛡 a played child (or a child's model) keeps the game's moves
    var pa = playerFrame(mode); if (pa) return pa;                       // 🎭 ▶ an action of yours
    var slot = mode === "sprint" ? "run" : mode === "walk" ? "walk" : mode === "jump" ? "jump" : mode === "idle" ? "idle" : null;
    if (!slot) return null;
    var m = data().pl[playerKey()], v = m && m[slot]; if (!v || v === "game") return null;
    var r = resolve(v, p.rig); if (!r || r.game) return null;
    r.t = t; return r;
  }

  /* ---------------- the 🎞 Animations section in 👥 Cast (js/06c-cast.js) ----------------
     w: "all" (every grown-up resident), "res:<id>" (one resident),
        "cast:<id>" (a 3D character you play), "play:<id>" (a resident you play) */
  var SEL = "width:100%;padding:5px 6px;border-radius:8px;background:#221d33;color:#fff;border:1px solid rgba(255,255,255,0.22);font:12px system-ui;";
  function people() { var P = LVS.Population; return P && P.all ? P.all().concat(LVS.Locals ? LVS.Locals.people() : []).filter(function (R) { return !isChild(R) && !R.gone; }) : []; }
  function resById(id) { return people().filter(function (R) { return String(R.id) === String(id); })[0] || null; }
  function isPl(w) { return w.indexOf("cast:") === 0 || w.indexOf("play:") === 0; }
  function allowed(w) { return w === "all" || isPl(w) && !(w.indexOf("play:") === 0 && !resById(w.slice(5))) || w.indexOf("res:") === 0 && !!resById(w.slice(4)); }
  function table(w) {
    var d = data();
    if (w === "all") return d.all;
    if (w.indexOf("res:") === 0) { var id = w.slice(4); return d.res[id] || (d.res[id] = {}); }
    return d.pl[w] || (d.pl[w] = {});
  }
  function rigFor(w) {
    if (w.indexOf("res:") === 0 || w.indexOf("play:") === 0) { var R = resById(w.slice(w.indexOf(":") + 1)); return R && (R.played && st ? st.player.rig : R.rig); }
    if (w.indexOf("cast:") === 0) {
      if (playerKey() === w && st) return st.player.rig;
      return LVS.Cast && LVS.Cast.rigOf ? LVS.Cast.rigOf(w.slice(5)) : null;
    }
    return null;
  }
  // the clips the body has (all grown-ups: every own clip any of them has)
  function clipNames(w) {
    var seen = {}, out = [];
    function add(rig) { var na = rig && rig.native && rig.native.na; if (na) na.clips.forEach(function (c) { if (!seen[c.name]) { seen[c.name] = 1; out.push(c.name); } }); }
    if (w === "all") people().forEach(function (R) { add(R.rig); });
    else { add(rigFor(w)); if (w.indexOf("res:") === 0) { var R = resById(w.slice(4)); if (R) add(R.bare); } }
    return out.sort();
  }
  function options(w, val, clips, forAction) {
    var h = forAction ? '<option value=""' + (val ? "" : " selected") + '>— choose a clip —</option>' :
      '<option value=""' + (val ? "" : " selected") + '>' + (w.indexOf("res:") === 0 ? "✨ As for everyone" : "✨ Default") + '</option>' +
      '<option value="game"' + (val === "game" ? " selected" : "") + '>🎮 Game\'s shared pose</option>';
    if (clips.length) { h += '<optgroup label="🦴 Body\'s own clips">'; clips.forEach(function (n) { h += '<option value="own:' + esc(n) + '"' + (val === "own:" + n ? " selected" : "") + '>' + esc(n.replace(/_/g, " ")) + '</option>'; }); h += '</optgroup>'; }
    var acts = LVS.ActionStudio && LVS.ActionStudio.list ? LVS.ActionStudio.list() : [];
    if (acts.length) { h += '<optgroup label="🤝 Your actions">'; acts.forEach(function (a) { h += '<option value="act:' + esc(a.id) + '"' + (val === "act:" + a.id ? " selected" : "") + '>' + esc(a.name || a.id) + '</option>'; }); h += '</optgroup>'; }
    var G = LVS.Gestures && LVS.Gestures._LIB;
    if (G) { var gk = Object.keys(G).filter(function (k) { return G[k] && G[k].frames && k.indexOf("act_") !== 0; }).sort(); if (gk.length) { h += '<optgroup label="👋 Gestures">'; gk.forEach(function (k) { h += '<option value="gest:' + esc(k) + '"' + (val === "gest:" + k ? " selected" : "") + '>' + esc(k.replace(/_/g, " ")) + '</option>'; }); h += '</optgroup>'; } }
    if (val && !/^(game|own:|act:|gest:)/.test(val)) h += '<option value="' + esc(val) + '" selected>' + esc(val) + '</option>';
    return h;
  }
  /* the slots of w, as HTML: a select per slot (data-aslot), saved as soon as it changes */
  function view(w, BTN) {
    if (!allowed(w)) return '<div style="opacity:.75;font-size:12px">🛡 Children keep the game\'s own animations.</div>';
    var cur = table(w), clips = clipNames(w), slots = isPl(w) ? PLAYER : RES, own = clipNames(w).length;
    var h = '<div style="opacity:.7;font-size:11px;margin:2px 0 6px">' +
      (w === "all" ? "For every grown-up resident; a resident's own choices win. " : w.indexOf("res:") === 0 ? "Blank slots follow 🎞 everyone's. " : "When you play them. ") +
      (own ? own + " own clips. " : "") + "A body without the chosen clip keeps the default.</div>";
    slots.forEach(function (s) {
      h += '<label style="display:grid;grid-template-columns:110px 1fr;gap:6px;align-items:center;margin:3px 0;font-size:12px"><span>' + s[1] + (cur[s[0]] ? ' <b style="color:#5ce1ff">•</b>' : "") + '</span>' +
        '<select data-aslot="' + s[0] + '" data-aw="' + esc(w) + '" style="' + SEL + '">' + options(w, cur[s[0]] || "", clips) + '</select></label>';
    });
    h += actionsView(w, BTN, cur, clips);
    h += '<button type="button" data-c="as-reset" data-aw="' + esc(w) + '" style="' + (BTN || "") + 'margin-top:5px">↺ Back to ' + (w.indexOf("res:") === 0 ? "everyone's" : "the game's") + '</button>';
    return h;
  }
  /* 🎭 the actions of w: a row each (clip, with someone, ▶, ✕), and a box for a new one */
  var newName = {};
  function wishesFor(w) {
    var S = LVS.Society, list = S && S.wishes ? S.wishes() : [];
    if (w.indexOf("res:") === 0) { var R = resById(w.slice(4)); list = list.filter(function (x) { return R && (x.id ? String(x.id) === String(R.id) : x.who === R.first); }); }
    else if (w !== "all") return [];
    var have = w === "all" ? actsIn(data().all) : (function () { var R = resById(w.slice(4)); return R ? actionsOf(R) : {}; })();
    return list.filter(function (x) { return !Object.keys(have).some(function (n) { return words(x.skill).indexOf(" " + n + " ") >= 0; }); });
  }
  function actionsView(w, BTN, cur, clips) {
    var acts = actsIn(cur), names = Object.keys(acts).sort(), pl = isPl(w), B = BTN || "";
    var h = '<div style="font-weight:700;margin:10px 0 2px">🎭 Actions' + (names.length ? " • " + names.length : "") + '</div>' +
      '<div style="opacity:.7;font-size:11px;margin-bottom:4px">' + (pl ? "Yours while you play them: ▶ does it." :
        "Anything they can do when asked (instructor mode, or ask in a talk) — and an AI mind does them on its own. " + (w === "all" ? "Every grown-up gets these." : "On top of everyone's.")) + '</div>';
    names.forEach(function (n) {
      var A = acts[n];
      h += '<div style="margin:3px 0;padding:4px 6px;border-radius:8px;background:rgba(255,255,255,.04)">' +
        '<div style="display:flex;align-items:center;gap:4px;font-size:12px"><b style="flex:1">' + esc(n) + '</b>' +
        '<button type="button" data-c="as-xpair" data-aw="' + esc(w) + '" data-an="' + esc(n) + '" title="Done with someone else" style="' + B + 'padding:2px 7px;' + (A.pair ? 'background:rgba(255,111,168,.3);' : '') + '">👫' + (A.pair ? " with someone" : "") + '</button>' +
        '<button type="button" data-c="as-xplay" data-aw="' + esc(w) + '" data-an="' + esc(n) + '" title="Do it now" style="' + B + 'padding:2px 8px">▶</button>' +
        '<button type="button" data-c="as-xdel" data-aw="' + esc(w) + '" data-an="' + esc(n) + '" title="Remove" style="' + B + 'padding:2px 7px">✕</button></div>' +
        '<select data-aslot="x:' + esc(n) + '" data-aw="' + esc(w) + '" style="' + SEL + 'margin-top:3px">' + options(w, A.v, clips, true) + '</select></div>';
    });
    var wl = wishesFor(w);
    h += '<div style="display:flex;gap:4px;margin-top:5px"><input id="as-xnew-' + esc(w.replace(/[^a-z0-9]/gi, "_")) + '" maxlength="40" placeholder="New action: dance, salsa, kiss…" value="' + esc(newName[w] || "") + '" style="flex:1;min-width:0;' + SEL + '">' +
      '<button type="button" data-c="as-xadd" data-aw="' + esc(w) + '" style="' + B + '">➕ Add</button></div>';
    if (wl.length) h += '<div style="font-size:11px;margin-top:4px;opacity:.85">💭 Wished for: ' + wl.slice(0, 8).map(function (x) {
      return '<button type="button" data-c="as-xwish" data-aw="' + esc(w) + '" data-an="' + esc(x.skill) + '" style="' + B + 'padding:1px 7px;margin:2px 3px 0 0;font-weight:400">' + esc(x.skill) + (w === "all" && x.who ? " (" + esc(x.who) + ")" : "") + '</button>';
    }).join("") + '</div>';
    return h;
  }
  // a click in the actions (js/06c-cast.js hands on data-c="as-x…"); true when it was one
  function onClick(c, b, panel) {
    var w = b.getAttribute("data-aw"), n = b.getAttribute("data-an");
    if (!w || !allowed(w)) return false;
    var t = table(w);
    if (c === "as-xwish") { newName[w] = actName(n); return true; }
    if (c === "as-xadd") {
      var inp = panel && panel.querySelector("#as-xnew-" + w.replace(/[^a-z0-9]/gi, "_")), nm = actName(inp ? inp.value : newName[w]);
      if (!nm) { toast("Give the action a name: dance, salsa, kiss…"); return true; }
      if (t["x:" + nm] !== undefined) { toast("There's already an action called " + nm); return true; }
      t["x:" + nm] = ""; newName[w] = ""; save();
      toast("🎭 " + nm + ": now choose its clip");
      return true;
    }
    if (!n) return false;
    if (c === "as-xdel") { delete t["x:" + n]; delete t["w:" + n]; save(); return true; }
    if (c === "as-xpair") { if (t["w:" + n]) delete t["w:" + n]; else t["w:" + n] = 1; save(); return true; }
    if (c === "as-xplay") {
      if (!t["x:" + n]) { toast("Choose a clip for " + n + " first"); return true; }
      var ok = false;
      if (isPl(w)) ok = playerKey() === w ? performPlayer(n) : (toast("Play them to do it"), true);
      else {
        var R = w.indexOf("res:") === 0 ? resById(w.slice(4)) : null;
        if (!R && w === "all" && st) R = people().filter(function (O) { return idle(O); }).sort(function (a, b2) { return Math.hypot(a.x - st.player.x, a.z - st.player.z) - Math.hypot(b2.x - st.player.x, b2.z - st.player.z); })[0];
        var T = null;
        if (R && t["w:" + n]) T = people().filter(function (O) { return O !== R && idle(O); }).sort(function (a, b2) { return Math.hypot(a.x - R.x, a.z - R.z) - Math.hypot(b2.x - R.x, b2.z - R.z); })[0] || null;
        ok = !!R && perform(R, n, { with: T });
        if (ok) toast("🎭 " + R.first + ": " + n + (T ? " with " + T.first : ""));
      }
      if (!ok) toast("They can't do that right now" + (t["w:" + n] ? " (nobody grown-up nearby to do it with)" : ""));
      return true;
    }
    return false;
  }
  function count(w) { var d = data(), t = w === "all" ? d.all : w.indexOf("res:") === 0 ? d.res[w.slice(4)] : d.pl[w]; return t ? Object.keys(t).filter(function (k) { return k.indexOf("w:") !== 0; }).length : 0; }
  function onChange(sel) {
    var w = sel.getAttribute("data-aw"), slot = sel.getAttribute("data-aslot");
    if (!w || !slot || !allowed(w)) return false;
    var t = table(w);
    if (slot.indexOf("x:") === 0) {                 // 🎭 an action keeps its row while it has no clip
      var had = !!t[slot]; t[slot] = sel.value || ""; save();
      if (sel.value && !had) learnt(w, slot.slice(2));
      return true;
    }
    if (sel.value) t[slot] = sel.value; else delete t[slot];
    save(); return true;
  }
  function reset(w) {
    var d = data();
    if (w === "all") d.all = {}; else if (w.indexOf("res:") === 0) delete d.res[w.slice(4)]; else delete d.pl[w];
    save(); toast("🎞 Back to the " + (w.indexOf("res:") === 0 ? "everyone's" : "game's") + " animations");
  }
  function init(state) { st = state; }

  return {
    init: init, view: view, onChange: onChange, reset: reset, count: count, allowed: allowed,
    forResident: forResident, forPlayer: forPlayer, slotOf: slotOf, isChild: isChild, playerKey: playerKey,
    set: function (w, slot, val) { if (!allowed(w)) return false; var t = table(w); if (val) t[slot] = val; else delete t[slot]; save(); return true; },
    get: function (w, slot) { return allowed(w) ? table(w)[slot] || "" : ""; },
    RES: RES, PLAYER: PLAYER,
    // 🎭 actions
    onClick: onClick, actionOf: actionOf, actionsOf: actionsOf, match: match, perform: perform, partner: partner, performPlayer: performPlayer, actName: actName,
    names: function (R) { return Object.keys(actionsOf(R)).filter(function (n) { return !!actionsOf(R)[n].v; }); },
    pairs: function (R) { var a = actionsOf(R); return Object.keys(a).filter(function (n) { return a[n].v && a[n].pair; }); }
  };
})();
