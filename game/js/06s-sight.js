/* =====================================================================
   MODULE 6s: 👁 REAL SIGHT — what each person in the city can actually
   see (and hear), how they glance at it, and how it shows on their face.

   canSee(observer, target) → { seen, how, d, angle, light }
   - how: "clear" (in front, within ±60°, in range), "glimpse" (out of the
     corner of the eye, ±100° at half the range, or anyone within 1.5 m),
     "heard" (not seen, but loud enough: opts.loud metres, half that
     through a wall), or null.
   - Range by light (the game clock, js/06d-population.js): 25 m by day,
     22 late afternoon, 16 at dusk, 15 at dawn, 10 in the evening (13 under
     the main road's street lights), 8 at night (11 under them); inside a
     building with its lights on 14 m (7 in the dead of night).
   - Facing from the observer's yaw (residents R.yaw, passers-by the
     mesh's rotation.y): nothing behind them unless very close or heard.
   - Walls: the segment between them is tested against the city's wall
     colliders (js/03-physics.js segBlocked: building walls and shut,
     locked doors on that storey; furniture, kerbs and benches don't block).
     A different building or storey: not seen, as before.
   - Asleep, knocked out or eyes shut: nothing seen (only heard, nearer).
   Results are cached per observer and target for 0.3 s; stats() counts
   the work (a few hundred checks a second in a busy street).

   notice(O, key, T, t) adds attention: the first time something notable
   is seen, the observer glances at it (head and eyes: js/06e-talk.js face,
   js/06g-face.js, js/06t-women.js) and only reacts after a reaction time
   of 0.15-1.4 s (personality / brain bravery; a glimpse or a sound takes
   longer; someone already looking straight at it reacts twice as fast).

   express(O, name, intensity) shows one of a fixed set of reactions on
   the face: surprise, shock, disgust, fear, anger, amusement,
   embarrassment, curiosity, calm, the way real people's faces react:
   mostly small (the intensity only picks how much of a strong but genuine
   reaction shows, by how expressive that person is), fast in for a start
   (0.1-0.2 s) and slower for a smile (~0.5 s), a short peak, down to a
   softer lingering face, then back to their own living face; a little
   lopsided, blinking on, one face blending into the next. 🛡 Only FACE keys (brows, eyes,
   lids, mouth, lips, jaw, cheeks, nose, visemes), eye look, the head and
   Breath are ever driven from here (allowKey: an allowlist, plus a second
   check that refuses anything intimate, body-shape or corrective). A
   child shows only surprise, amusement, fear or curiosity, and nothing at
   all about someone undressed (they just look away).

   validate(answer) checks an AI brain's answer (js/06k-brain.js react with
   {sight: true}): an action from ACTIONS, a face from the list, an
   intensity clamped to 0..1, a gesture from a fixed list. Anything else
   is refused and the scripted reaction is used. perform() carries out the
   action (walk over, keep watching, look away, turn away, back off, run,
   call the police, go home, greet, a gesture, say a line).

   👁 Real sight can be switched off in the City residents settings
   (localStorage "lvs-sight" = "off"): then everyone goes by the old
   distance rule. debug(R) lists what R sees right now.
   ===================================================================== */
window.LVS = window.LVS || {};

LVS.Sight = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js
  var st = null, KEY = "lvs-sight", onV = null;
  var CLEAR = 60, PERI = 100, NEAR = 1.5, CACHE = 0.3;
  var stats = { checks: 0, cached: 0, segs: 0, ms: 0, notices: 0, faces: 0 };
  function S() { return st || (LVS.State && LVS.State.state) || null; }
  function now() { var s = S(); return s ? s.elapsed || 0 : 0; }
  function clock() { return (LVS.Population && LVS.Population.clock) || null; }
  var forcedH = null;                                       // 🔍 debugHour(h): sight as at that hour (testing), null: the clock
  function hour() { if (forcedH !== null) return forcedH; var c = clock(); return c ? (c.min % 1440) / 60 : 12; }
  function pnow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  /* ---------------- on / off ---------------- */
  function on() {
    if (onV === null) { try { onV = localStorage.getItem(KEY) !== "off"; } catch (e) { onV = true; } }
    return onV;
  }
  function setOn(v) { onV = !!v; try { localStorage.setItem(KEY, onV ? "on" : "off"); } catch (e) {} if (window.showToast) window.showToast(onV ? "👁 Real sight: people see what's in front of them" : "👁 Real sight off: the old distance rule", 2200); }
  function toggleHtml(BTN) {
    return '<button type="button" data-c="ai-sight" style="' + BTN + 'width:100%;margin:0 0 6px;padding:7px;' + (on() ? 'background:rgba(92,225,255,.16);' : '') + '">👁 Real sight: ' + (on() ? "on" : "off (old distance rule)") + '</button>';
  }

  /* ---------------- who is where ---------------- */
  function bldg(x, z) { return LVS.City && LVS.City.buildingAt ? LVS.City.buildingAt(x, z) : null; }
  function real() { return !!LVS.Where && LVS.Where.place(); }      // in a real place with residents of its own?
  function room(X, x, z) { return real() ? LVS.Where.of(X) : bldg(x, z); }      // (a real place: its rooms, js/06da-where.js)
  var _sid = 0;
  function idOf(X) {
    var s = S();
    if (X === "player" || (s && X === s.player)) return "p";
    if (X && X.first && X.id !== undefined) return "r" + X.id;
    if (X && typeof X === "object") return "o" + (X._sid || (X._sid = ++_sid));
    return "?";
  }
  function isPlayer(X) { var s = S(); return X === "player" || !!(s && X === s.player); }
  // { x, z, y, lv, inside }
  function pos(X) {
    var s = S();
    if (isPlayer(X)) {
      var p = s.player, car = p.inVehicle, m = car && car.mesh;
      var x = m ? m.position.x : p.x, z = m ? m.position.z : p.z;
      return { x: x, z: z, y: (m ? m.position.y : p.y || 0), lv: car ? 0 : p.lv || 0, inside: car ? null : room("player", x, z) };
    }
    if (X && X.mesh && X.mesh.position && X.x === undefined) return { x: X.mesh.position.x, z: X.mesh.position.z, y: X.mesh.position.y, lv: 0, inside: room(X.mesh.position, X.mesh.position.x, X.mesh.position.z) };
    var ins = X.inside !== undefined && X.first ? X.inside : room(X, X.x, X.z);
    return { x: X.x, z: X.z, y: X.y === undefined && X.mesh && real() ? X.mesh.position.y : X.y || 0, lv: X.lv || 0, inside: ins || null };
  }
  function yawOf(O) {
    if (isPlayer(O)) return S().player.yaw || 0;
    if (O.first && typeof O.yaw === "number") return O.yaw;                 // a resident
    if (O.mesh && O.mesh.rotation) return O.mesh.rotation.y;                // a passer-by
    return O.yaw || 0;
  }
  function asleep(O) { return (O.act === "sleep" || O.act === "nap") && O.state !== "walk"; }
  function blind(O) { return !!(O.eyesShut || asleep(O) || (O.ctl && O.ctl.mode === "down") || O.ko); }
  // 🛡 a child (O null or you: the resident you play): js/00c-children.js childForSight
  function isChild(O) { return KIDS.childForSight(O, isPlayer, function () { return S() && S().player.resident; }); }

  /* ---------------- light ---------------- */
  // the main road and its footpaths, under the street lights (js/03-world.js)
  // (a real place: its streets all have lamps)
  function litAt(x, z) { return real() || Math.abs(x) < 16 && Math.abs(z) < 165; }
  function light(x, z, inside, h) {
    if (h === undefined) h = hour();
    if (inside) return h >= 0.5 && h < 5 ? { range: 7, word: "in the dim light of a dark room" } : { range: 14, word: "with the lights on indoors" };
    var lit = litAt(x, z);
    if (h >= 7 && h < 16.5) return { range: 25, word: "in broad daylight" };
    if (h >= 16.5 && h < 18.3) return { range: 22, word: "in the late afternoon light" };
    if (h >= 18.3 && h < 19.6) return { range: 16, word: "in the dusk" };
    if (h >= 5 && h < 7) return { range: 15, word: "in the half-light of dawn" };
    if (h >= 19.6 && h < 22) return lit ? { range: 13, word: "under the street lights" } : { range: 10, word: "in the evening gloom" };
    return lit ? { range: 11, word: "under the street lights at night" } : { range: 8, word: "in the dark" };
  }

  /* ---------------- walls ---------------- */
  // what blocks the eye: walls and shut doors, not furniture, kerbs, benches or posts
  function opaque(b) { return !b.furn && (b.cat === "building" || b.cat === "door") && !(b.h > 0 && b.h < 1.5); }
  function wallBetween(a, b) {
    var PH = LVS.Physics;
    if (!PH || !PH.segBlocked) return false;
    stats.segs++;
    if (real()) return !LVS.Where.open(a, b);           // (its walls stand by the height, js/06da-where.js)
    return PH.segBlocked(a.x, a.z, b.x, b.z, a.lv || 0, opaque);
  }

  /* ---------------- can O see T? ---------------- */
  function compute(O, T, opts) {
    var a = pos(O), b = pos(T), dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
    var L = light(b.x, b.z, a.inside || b.inside), loud = (opts && opts.loud) || 0;
    var rel = Math.atan2(dx, dz) - yawOf(O); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    var ang = Math.abs(rel) * 180 / Math.PI, r = { seen: false, how: null, d: d, angle: ang, side: rel, light: L.word, range: L.range };
    if (d > Math.max(L.range, loud) && d > NEAR) return r;
    var same = a.inside === b.inside && (a.lv || 0) === (b.lv || 0) && (!real() || LVS.Where.level(a, b)), zone = null, bl = blind(O);
    if (!bl && same) {
      if (ang <= CLEAR && d <= L.range) zone = "clear";
      else if (ang <= PERI && d <= L.range * 0.5) zone = "glimpse";
      else if (d <= NEAR) zone = "glimpse";
      if (zone && d > 0.8 && wallBetween(a, b)) zone = null;
    }
    if (zone) { r.seen = true; r.how = zone; return r; }
    if (loud) {
      var hr = loud * (same ? 1 : 0.5) * (bl ? 0.4 : 1);
      if (d <= hr) r.how = "heard";
    }
    return r;
  }
  function canSee(O, T, opts) {
    if (!O || !T) return { seen: false, how: null, d: 1e9, angle: 180 };
    var s = S(), t = now(), k = idOf(T) + ((opts && opts.loud) ? ":" + opts.loud : "");
    var C = O._sc || (O._sc = {}), e = C[k];
    if (e && t - e.t < CACHE && t >= e.t) { stats.cached++; return e.r; }
    var t0 = pnow(), r = compute(O, T, opts);
    stats.checks++; stats.ms += pnow() - t0;
    C[k] = { t: t, r: r };
    if (s && Object.keys(C).length > 24) { for (var q in C) if (t - C[q].t > 2) delete C[q]; }
    return r;
  }
  function sees(O, T, opts) { var r = canSee(O, T, opts); return r.seen; }

  /* ---------------- attention: glance, then react ---------------- */
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function brave01(O) {
    var b = LVS.Brain && O.brain && LVS.Brain.bravery ? LVS.Brain.bravery(O) : null;
    if (b !== null && isFinite(b)) return Math.max(0, Math.min(1, b / 1.6));
    return rf(((O.seed || O._sid || 7) * 7.31));
  }
  function delay(O, s) {
    var rt = 0.3 + 0.5 * rf((O.seed || O._sid || 3) * 2.17) - 0.15 * (brave01(O) - 0.5);
    if (s.how === "glimpse") rt += 0.2;
    if (s.how === "heard") rt += 0.35;
    if (s.how === "clear" && s.angle < 25) rt *= 0.5;          // already looking that way
    return Math.max(0.15, Math.min(1.4, rt));
  }
  function notice(O, key, T, t, opts) {
    if (t === undefined) t = now();
    var s = canSee(O, T, opts), N = O._ntc || (O._ntc = {}), e = N[key];
    if (!s.seen && s.how !== "heard") { if (e && t - e.last > 1.5) delete N[key]; return null; }
    if (!e || t - e.last > 3) {
      e = N[key] = { t0: t, due: t + delay(O, s), last: t };
      stats.notices++;
      look(O, T, 2.5);
    }
    e.last = t;
    return t >= e.due ? s : null;
  }
  // where someone's eyes go: { T: a person, or {x, y, z} }, for a while
  function look(O, T, dur) { if (!O || !T) return; O.sightLook = { T: T, until: now() + (dur || 2.5) }; }
  function lookPoint(O) {
    var L = O && O.sightLook; if (!L || L.until < now()) return null;
    var T = L.T, b, hh;
    if (isPlayer(T)) { b = pos(T); hh = 1.55; }
    else if (T.first || T.mesh) { b = pos(T); hh = T.root && T.root.scale ? T.root.scale.y * 1.6 : 1.5; }
    else { b = { x: T.x, y: T.y === undefined ? 1.5 : T.y, z: T.z }; hh = 0; }
    return [b.x, (b.y || 0) + hh, b.z];
  }

  /* ---------------- expressions: the way real faces react ----------------
     Each reaction is a few muscle movements together, on the model's own keys (named as on the
     women's bodies, js/06t-women.js; found on any other model by a loose match of the name):
     - surprise: brows up, upper lids up (eyes a little wider), the jaw drops a touch;
     - shock: the same, bigger, the mouth open and stretched;
     - fear / worry: the inner brows up, eyes wider, the lips pulled sideways;
     - disgust: the nose wrinkles, the upper lip lifts, brows down, a squint;
     - anger: brows down and together, lids tight, a slight sneer;
     - amusement: a real smile, the cheeks lift and the eyes narrow with it (a beat after the mouth);
     - embarrassment: a held-back, lopsided smile, the inner brows up, eyes down;
     - curiosity: one brow up, a little squint, the head tilts.
     The numbers are a strong but genuine reaction (gain 1). The intensity (0..1, scripted or
     the AI's) only sets how much of that shows: 30 % at 0, ~55 % at 0.5, 100 % at 1, times
     how expressive this person is (by their seed, chattiness, age, mood and bravery: about
     0.75-1.25), never the full range of the keys. A child: at most 85 %.
     ch: the made face's channels (js/06g-face.js CH); wide: eyes open (the base faces skip
     blinks during the peak), lids: lids partly down, jaw: mouth open (base faces), head: the
     head pulled back (radians), breath: breathing faster, tilt: head tilt, away: look away. */
  var EXPR = {
    surprise: { ch: { browUp: 0.65, jaw: 0.2 }, keys: { BrowInnerUp: 0.55, BrowOuterUp_L: 0.6, BrowOuterUp_R: 0.6, EyeWide_L: 0.5, EyeWide_R: 0.5, JawOpen: 0.2, LowerLipDown: 0.06, Surprise: 0.12 }, wide: 1, jaw: 0.22, head: -0.05 },
    shock: { ch: { browUp: 0.9, jaw: 0.5, browInL: 0.3, browInR: 0.3 }, keys: { BrowInnerUp: 0.75, BrowOuterUp_L: 0.7, BrowOuterUp_R: 0.7, EyeWide_L: 0.78, EyeWide_R: 0.78, JawOpen: 0.42, MouthStretch_L: 0.2, MouthStretch_R: 0.2, LowerLipDown: 0.15, Surprise: 0.3 }, wide: 1, jaw: 0.5, head: -0.09, breath: 1 },
    disgust: { ch: { sneer: 0.7, frown: 0.25, squint: 0.25, furrow: 0.35 }, keys: { NoseSneer_L: 0.55, NoseSneer_R: 0.5, UpperLipUp: 0.45, BrowDown_L: 0.3, BrowDown_R: 0.3, EyeSquint_L: 0.28, EyeSquint_R: 0.25, CheekSquint_L: 0.2, CheekSquint_R: 0.15, MouthFrown_L: 0.2, MouthFrown_R: 0.2, Disgust: 0.2 }, lids: 0.22, head: 0.03 },
    fear: { ch: { browInL: 0.7, browInR: 0.7, browUp: 0.3, pain: 0.2, jaw: 0.12, frown: 0.2 }, keys: { BrowInnerUp: 0.7, BrowOuterUp_L: 0.2, BrowOuterUp_R: 0.2, EyeWide_L: 0.5, EyeWide_R: 0.5, MouthStretch_L: 0.35, MouthStretch_R: 0.35, JawOpen: 0.1, MouthFrown_L: 0.15, MouthFrown_R: 0.15, Fear: 0.22 }, wide: 1, jaw: 0.12, head: -0.06, breath: 1 },
    anger: { ch: { angry: 0.7, furrow: 0.5, sneer: 0.2 }, keys: { BrowDown_L: 0.6, BrowDown_R: 0.6, EyeSquint_L: 0.3, EyeSquint_R: 0.3, NoseSneer_L: 0.2, NoseSneer_R: 0.2, UpperLipUp: 0.1, MouthFrown_L: 0.15, MouthFrown_R: 0.15, Angry: 0.2 }, lids: 0.2, head: 0.04, breath: 1 },
    amusement: { ch: { smile: 0.75, cheekL: 0.5, cheekR: 0.5, squint: 0.25, jaw: 0.08 }, keys: { MouthSmile_L: 0.7, MouthSmile_R: 0.7, CheekSquint_L: 0.45, CheekSquint_R: 0.45, EyeSquint_L: 0.25, EyeSquint_R: 0.25, Happy: 0.45, BigSmile: 0.1, JawOpen: 0.06 }, lids: 0.18, jaw: 0.08 },
    embarrassment: { ch: { smile: 0.3, browInL: 0.25, browInR: 0.25 }, keys: { MouthSmile_L: 0.3, MouthSmile_R: 0.14, BrowInnerUp: 0.3, CheekSquint_L: 0.15, CheekSquint_R: 0.1, EyeLook_Down: 0.5 }, away: 1, burst: 1 },
    curiosity: { ch: { browOutL: 0.5, squint: 0.2 }, keys: { BrowOuterUp_L: 0.45, BrowInnerUp: 0.15, EyeSquint_R: 0.2, EyeSquint_L: 0.1, Thinking: 0.1 }, tilt: 0.12, lids: 0.12 },
    calm: { ch: {}, keys: {} }
  };
  /* when (seconds, an average person; each person 0.85-1.15 times, tired slower):
     on: onset (fast for surprise, shock and fear, slower for a smile), apex: held at the peak
     (longer when stronger), fall: down to what lingers, linger: how much of the peak stays,
     stay: for how long (longer when stronger), off: back to their own face.
     lag: keys that follow a beat later (and so also let go a beat later), by name.
     blink: "release" one blink as it lets go (blinks are held while startled). */
  var TIME = {
    surprise: { on: 0.15, apex: 0.45, fall: 0.9, linger: 0.22, stay: 1.0, off: 0.8, snap: 1, lag: [[/jaw|lip/i, 0.05], [/brow/i, 0.09]], blink: "release" },
    shock: { on: 0.12, apex: 0.8, fall: 1.3, linger: 0.4, stay: 1.8, off: 1.2, snap: 1, lag: [[/jaw|lip|mouth/i, 0.06], [/brow/i, 0.1]], blink: "release" },
    fear: { on: 0.2, apex: 0.9, fall: 1.4, linger: 0.45, stay: 2.2, off: 1.5, snap: 1, lag: [[/mouth|frown/i, 0.1]], blink: "release" },
    disgust: { on: 0.3, apex: 0.7, fall: 1.0, linger: 0.3, stay: 1.4, off: 1.0, lag: [[/brow|squint/i, 0.1]] },
    anger: { on: 0.4, apex: 1.2, fall: 1.5, linger: 0.45, stay: 2.2, off: 1.5, lag: [[/squint|sneer|lip|frown/i, 0.12]] },
    amusement: { on: 0.5, apex: 1.1, fall: 1.4, linger: 0.4, stay: 2.2, off: 1.5, lag: [[/cheek|squint/i, 0.15]] },
    embarrassment: { on: 0.45, apex: 1.0, fall: 1.2, linger: 0.35, stay: 1.4, off: 1.2, lag: [[/brow/i, 0.12]] },
    curiosity: { on: 0.35, apex: 1.1, fall: 1.0, linger: 0.5, stay: 1.8, off: 1.0, lag: [[/squint/i, 0.15]] },
    calm: { on: 0.3, apex: 0, fall: 0, linger: 0, stay: 0, off: 0 }
  };
  var FACES = Object.keys(EXPR);
  var KID_FACES = KIDS.KID_FACES, KID_GAIN = KIDS.KID_GAIN;   // 🛡 a child's faces and their strength (frozen): js/00c-children.js section 8
  var ALIAS = { surprised: "surprise", startled: "surprise", shocked: "shock", disgusted: "disgust", grossed: "disgust", scared: "fear", afraid: "fear", frightened: "fear",
    worried: "fear", worry: "fear", nervous: "fear", anxious: "fear", concerned: "fear", angry: "anger", mad: "anger", annoyed: "anger", irritated: "anger",
    amused: "amusement", happy: "amusement", smile: "amusement", smiling: "amusement", laugh: "amusement", grin: "amusement", embarrassed: "embarrassment", shy: "embarrassment",
    curious: "curiosity", neutral: "calm", none: "calm" };
  function faceName(n) { if (typeof n !== "string") return null; n = n.toLowerCase().trim(); n = ALIAS[n] || n; return EXPR[n] ? n : null; }
  function facesFor(O) { return isChild(O) ? KID_FACES.slice() : FACES.slice(); }
  function kidFace(n) { return KIDS.kidFace(n); }          // 🛡 js/00c-children.js
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function easeOut(x) { x = 1 - clamp(x, 0, 1); return 1 - x * x; }

  // each expression's keys and channels, ready to drive: [name, weight, side (+1 left, -1 right), lag, part (0 brows, 1 eyes, 2 mouth)]
  function prep(m, T) {
    var out = [], lg = T.lag || [];
    for (var k in m) {
      var lag = 0;
      for (var j = 0; j < lg.length; j++) if (lg[j][0].test(k)) { lag = lg[j][1]; break; }
      out.push([k, m[k], /(?:_L|[a-z]L)$/.test(k) ? 1 : /(?:_R|[a-z]R)$/.test(k) ? -1 : 0, lag, /brow/i.test(k) ? 0 : /eye|squint|lid/i.test(k) ? 1 : 2]);
    }
    return out;
  }
  FACES.forEach(function (n) { var E = EXPR[n]; E._k = prep(E.keys, TIME[n]); E._c = prep(E.ch, TIME[n]); });

  /* who they are shows in how they react: { e: how expressive (gain), m: by emotion, slow:
     timing, asym: one side a little more (+ left), part: [brows, eyes, mouth] each a little more or less } */
  var MOODS = [
    [/happy|cheer|joy|excit|great|playful|upbeat|content|elated|good/i, { amusement: 1.2, curiosity: 1.1, anger: 0.85, fear: 0.9, disgust: 0.9 }, 0.95],
    [/sad|low|down|worr|anx|nerv|tense|stress|gloom|lonely|upset/i, { fear: 1.2, amusement: 0.75, embarrassment: 1.1, curiosity: 0.9 }, 1.05],
    [/angry|irrit|annoy|grump|cranky|frustrat|furious|moody|sour/i, { anger: 1.25, disgust: 1.15, amusement: 0.8 }, 1],
    [/tired|sleepy|bored|lazy|calm|relaxed|sluggish|drowsy|exhaust|sick/i, { all: 0.85 }, 1.15]
  ];
  function persona(O) {
    var s = O.seed || O._sid || O._fseed || (O._fseed = 1 + Math.random() * 997), b = O.brain || null, e = 0.82 + 0.3 * rf(s * 4.13), slow = 0.87 + 0.26 * rf(s * 2.71), m = {};
    if (b && isFinite(b.chatty)) e += 0.25 * (clamp(+b.chatty, 0, 1) - 0.5);                 // outgoing people show more
    if (O.role === "elder" || (typeof O.age === "number" && O.age >= 60)) { e *= 0.88; slow *= 1.1; }   // older faces move less, and slower
    else if (typeof O.age === "number" && O.age >= 45) e *= 0.95;
    else if (isChild(O)) { e *= 1.05; slow *= 0.9; }
    var md = b && b.plan && typeof b.plan.mood === "string" ? b.plan.mood : "";
    for (var i = 0; md && i < MOODS.length; i++) if (MOODS[i][0].test(md)) { m = MOODS[i][1]; slow *= MOODS[i][2]; break; }
    var br = brave01(O);
    return { e: e, m: m, slow: slow, brave: br, asym: (rf(s * 5.37) * 2 - 1) * 0.07, part: [0.85 + 0.3 * rf(s * 6.1), 0.85 + 0.3 * rf(s * 7.3), 0.85 + 0.3 * rf(s * 8.9)] };
  }
  /* the gain: the AI's (or the script's) intensity 0..1 onto a natural range, for this person */
  function gainOf(O, n, i, pz) {
    if (n === "calm") return 0;
    var g = pz.e * (pz.m[n] || pz.m.all || 1) * (0.3 + 0.7 * Math.pow(i, 1.4));
    if (n === "fear") g *= 1.15 - 0.3 * pz.brave;                                              // the brave show less fear …
    if (n === "anger") g *= 0.9 + 0.2 * pz.brave;                                              // … and a little more anger
    return g;
  }

  // the shape of a reaction over time, 0..1 of its peak (t: seconds since it began)
  function env(X, t) {
    var P = X.P;
    if (t <= 0) return X.from;
    if (t < P.on) return X.from + (1 - X.from) * (P.snap ? easeOut(t / P.on) : smooth(t / P.on));
    t -= P.on; if (t < P.apex) return 1;
    t -= P.apex; if (t < P.fall) return 1 - (1 - P.linger) * smooth(t / P.fall);
    t -= P.fall; if (t < P.stay) return P.linger;
    t -= P.stay; if (t < P.off) return P.linger * (1 - smooth(t / P.off));
    return 0;
  }
  // a living face is never quite still: a few % of slow drift once it's up
  function micro(X, t) { return t < X.P.on ? 1 : 1 + 0.035 * Math.sin(t * 2.3 + X.ph) * Math.sin(t * 0.9 + X.ph * 1.7); }

  function express(O, name, intensity, o) {
    o = o || {};
    var n = faceName(name); if (!O || !n) return false;
    if (isChild(O)) n = KIDS.childFace(n, o.bare);                               // 🛡 a child: simple faces only, nothing about someone undressed (js/00c-children.js)
    if (!n) { if (o.away) O.sightAway = now() + 2.5; return false; }
    var i = +intensity; if (!isFinite(i)) i = 0.7; i = clamp(i, 0, 1);
    var E = EXPR[n], T = TIME[n], t = now(), pz = persona(O), cur = live(O), kNow = cur ? amount(cur, t, 0) : 0;
    var g = Math.min(KIDS.faceGainCap(isChild(O), 1.2) /* 🛡 js/00c-children.js */, gainOf(O, n, i, pz) * (0.93 + 0.14 * Math.random())), sp = pz.slow * (0.92 + 0.16 * Math.random());
    var P = { on: T.on * (T.snap ? Math.sqrt(sp) : sp), apex: T.apex * sp * (0.7 + 0.6 * i), fall: T.fall * sp, linger: T.linger, stay: T.stay * sp * (0.6 + 0.8 * i) + (o.hold || 0), off: T.off * sp, snap: T.snap };
    // what was showing doesn't snap away: another face fades out as this one comes in; the same face goes on from where it is
    var from = 0;
    if (cur && cur.n === n) { if (kNow > g) g = kNow; from = g > 0 ? clamp(kNow / g, 0, 1) : 0; }     // (a weaker one doesn't pull it down)
    else if (cur && kNow > 0.01) {
      var PV = (O.sxP || []).filter(function (p) { return t - p.t < p.dur; });
      PV.push({ n: cur.n, k: kNow, asym: cur.asym, part: cur.part, t: t, dur: clamp(P.on * 2.2, 0.3, 0.9) });
      O.sxP = PV.slice(-2);
    }
    var lagMax = 0; E._k.concat(E._c).forEach(function (e) { if (e[3] > lagMax) lagMax = e[3]; });
    O.sx = { n: n, i: i, g: g, t0: t, from: from, P: P, end: P.on + P.apex + P.fall + P.stay + P.off + lagMax, asym: pz.asym + (Math.random() * 2 - 1) * 0.03, part: pz.part,
      ph: Math.random() * 6.283, away: !!(E.away || o.away), burst: !!E.burst, blinkAt: T.blink === "release" ? P.on + P.apex + 0.05 : -1 };
    if (O.sx.away) O.sightAway = t + P.on + P.apex + P.fall * 0.6;
    stats.faces++;
    return true;
  }
  // the reaction now showing (null when it's over)
  function live(O) {
    var X = O && O.sx; if (!X) return null;
    var t = now() - X.t0;
    if (t < 0) { X.t0 = now(); t = 0; }
    if (t > X.end) { O.sx = null; return null; }
    return X;
  }
  // how much of it shows at time t (a key lag seconds behind): its gain times where it is in time
  function amount(X, t, lag) { var el = t - X.t0; return X.g * env(X, el - lag) * micro(X, el); }
  // how much of the reaction shows now (0 when there's none), as a share of a strong one
  function level(O) { var X = live(O); return X ? amount(X, now(), 0) : 0; }
  // a face that was showing when another came in, fading out
  function fadeOf(p, t) { var u = (t - p.t) / p.dur; return u >= 1 ? 0 : p.k * (1 - smooth(u)); }
  /* every key (which: "_k") or channel ("_c") the reactions move now, through put(name, value):
     the current one by its timing, any earlier ones fading out under it */
  function drive(O, which, put) {
    var X = live(O), t = now(), any = false;
    if (X) {
      var L = EXPR[X.n][which], el = t - X.t0, mv = micro(X, el);
      for (var i = 0; i < L.length; i++) {
        var e = L[i], v = e[1] * X.g * env(X, el - e[3]) * mv * (1 + e[2] * X.asym) * X.part[e[4]];
        if (v > 0.002) { put(e[0], Math.min(1, v)); any = true; }
      }
    }
    var PV = O.sxP;
    if (PV) {
      for (var j = PV.length - 1; j >= 0; j--) {
        var p = PV[j], f = fadeOf(p, t);
        if (f <= 0.002) { PV.splice(j, 1); continue; }
        var Lp = EXPR[p.n][which];
        for (var q = 0; q < Lp.length; q++) { var ep = Lp[q], vp = ep[1] * f * (1 + ep[2] * p.asym) * p.part[ep[4]]; if (vp > 0.002) { put(ep[0], Math.min(1, vp)); any = true; } }
      }
      if (!PV.length) O.sxP = null;
    }
    return any;
  }
  // how strongly a face other than a smile shows now (the everyday smile gives way to it, smoothly)
  function unsmile(O) {
    var X = live(O), t = now(), k = X && X.n !== "amusement" && X.n !== "embarrassment" ? amount(X, t, 0) * smooth((t - X.t0) / 0.35) : 0;
    (O.sxP || []).forEach(function (p) { if (p.n !== "amusement" && p.n !== "embarrassment") k = Math.max(k, fadeOf(p, t)); });
    return Math.min(1, k / 0.35);
  }
  // a property of the faces showing (jaw, lids, head, tilt), by how much each shows
  function propOf(O, prop) {
    var X = live(O), t = now(), v = X && EXPR[X.n][prop] ? EXPR[X.n][prop] * amount(X, t, 0) : 0;
    (O.sxP || []).forEach(function (p) { var a = EXPR[p.n][prop]; if (a && Math.abs(a * fadeOf(p, t)) > Math.abs(v)) v = a * fadeOf(p, t); });
    return v;
  }
  // blinks of a reaction: three quick ones at the start of embarrassment, one as a start lets go
  function burst(O) {
    var X = live(O); if (!X) return 0;
    var t = now() - X.t0, b = 0;
    if (X.burst && t < 1.0) { var ph = (t % 0.33) / 0.33; b = ph < 0.4 ? Math.sin(ph / 0.4 * Math.PI) : 0; }
    if (X.blinkAt >= 0) { var q = t - X.blinkAt; if (q >= 0 && q < 0.16) b = Math.max(b, q < 0.06 ? q / 0.06 : 1 - (q - 0.06) / 0.1); }
    return b;
  }
  // startled: eyes held open, no blinking, from the start until the peak is over
  function staring(O) { var X = live(O); if (!X || !EXPR[X.n].wide) return false; var t = now() - X.t0; return t < X.P.on + X.P.apex && amount(X, now(), 0) > 0.15; }
  /* 🛡 which shape keys sight and the AI may move: an allowlist of face words (after a model's
     own prefixes: "Face.", "Genesis8Female__", "eCTRL", "facs_bs_", "Fcl_MTH_", "A25_" …),
     and Breath. A second check refuses anything intimate, body-shape or corrective, whatever
     its prefix. */
  var FACE_OK = /^(?:brow|brows|eye|eyes|eyelid|lid|lids|blink|wink|squint|mouth|mth|lip|lips|upperlip|lowerlip|jaw|cheek|cheeks|nose|nostril|sneer|tongue|teeth|smile|frown|happy|bigsmile|sad|angry|anger|surprise|surprised|fear|scared|disgust|contempt|smirk|kiss|pout|pucker|thinking|tease|chin|dimple|funnel|neutral|joy|fun|sorrow|v_|viseme|vis_|look)/i;
  var NEVER = /labia|vulva|vagin|anus|anal|penis|testic|scrot|nipple|areol|breast|boob|tit|genital|clit|glute|butt|crotch|groin|pubic|pubis|perine|foreskin|phallus|uterus|cleft|thigh|belly|navel|hip|bust|body|torso|chest|waist|leg|arm|shoulder|neck|spine|pelvis|(?:^|[^a-z])fix|correct|jcm|morph|_cr_|_sq_|ctrlmd|bulge|erect|sex|cum/i;
  var PREFIX = /^(?:[A-Za-z0-9]+__|[ep]?CTRL(?=[A-Z_])|PHM(?=[A-Z])|facs_(?:bs|jnt|ctrl|cbs)_|Fcl_(?:ALL_|BRW_|EYE_|MTH_|HA_)?|blendShape\d*[._]|BS_|SK_|shapekey_|[A-Z]\d{1,3}_(?=[A-Za-z])|(?:head|face|cc_base|base)[_ .])/i;
  var _allow = {};
  function allowKey(n) {
    if (typeof n !== "string" || !n) return false;
    if (_allow[n] !== undefined) return _allow[n];
    var s = n.replace(/^.*[.:|/\\](?=[A-Za-z])/, ""), g = 0;
    while (PREFIX.test(s) && g++ < 4) s = s.replace(PREFIX, "");
    var ok = /^breath$/i.test(s) || ((FACE_OK.test(s) || /^(?:a|i|u|e|o|aa|ee|ih|oh|ou)$/i.test(s)) && !NEVER.test(n));     // (VRM / VRoid mouth shapes "A" … "O")
    _allow[n] = ok;
    return ok;
  }
  function filterKeys(w) { for (var k in w) if (!allowKey(k)) delete w[k]; return w; }
  // a model's own key for one of the women's bodies' names, by a loose match (cached per model)
  function normK(n) { return String(n).toLowerCase().replace(/left/g, "l").replace(/right/g, "r").replace(/[^a-z0-9]/g, ""); }
  function keyMap(root) {
    var u = root.userData || (root.userData = {});
    if (u._sightK) return u._sightK;
    var W = LVS.Women, names = W && W.names ? W.names(root) : [], M = {};
    names.forEach(function (n) { if (allowKey(n)) { var k = normK(n); if (!M[k]) M[k] = n; } });
    u._sightK = M;
    return M;
  }

  // the made face (js/06g-face.js updateNpc): channels, eyes on what they look at, reaction blinks
  function faceChannels(O, w) {
    var us = unsmile(O);
    if (us > 0 && w.smile) w.smile *= 1 - 0.85 * us;                       // their everyday smile gives way
    // (each channel's reaction on its own too, and what was wanted of it before: js/06g-face.js follow
    // lets the reaction through without its smoothing, so it starts as fast as on the keyed bodies)
    var Rx = {}, Bx = {};
    var any = drive(O, "_c", function (c, v) { if (Bx[c] === undefined) Bx[c] = w[c] || 0; Rx[c] = Math.max(Rx[c] || 0, v); w[c] = Math.max(w[c] || 0, v); });
    if (any) {
      w.sightCh = Rx; w.sightBase = Bx;
      var b = burst(O); if (b > 0) w.shut = Math.max(w.shut || 0, b);
      w.sight = true;
    }
    var lp = lookPoint(O);
    if (lp && window.THREE && !(O.sightAway > now())) w.look = new THREE.Vector3(lp[0], lp[1], lp[2]);
    return level(O);
  }
  // the women's bodies and any model with its own face keys (js/06t-women.js resident):
  // adds allowlisted keys to w; tells how to breathe, where the eyes go and whether to hold blinks
  var SMILEK = ["Happy", "MouthSmile_L", "MouthSmile_R"];
  function faceKeys(O, root, w) {
    var k = level(O), X = O.sx, out = { puffed: false, eye: null, k: k, stare: false };
    if (X || O.sxP) {
      var M = keyMap(root), u = root.userData, RK = u._sightR || (u._sightR = {});
      var real = function (n) { var r = RK[n]; if (r === undefined) { r = M[normK(n)]; r = RK[n] = r && allowKey(r) ? r : null; } return r; };
      var us = unsmile(O);
      if (us > 0) for (var s = 0; s < SMILEK.length; s++) { var sk = real(SMILEK[s]); if (sk && w[sk]) w[sk] *= 1 - 0.8 * us; }
      drive(O, "_k", function (n, v) { var r = real(n); if (r) w[r] = Math.max(w[r] || 0, v); });
      var b = burst(O); if (b > 0) { var bk = real("Blink"); if (bk) w[bk] = Math.max(w[bk] || 0, b); }
      out.puffed = !!(X && EXPR[X.n].breath) && k > 0.2;
      out.stare = staring(O);
    }
    var lp = lookPoint(O);
    if (lp && !(O.sightAway > now())) {
      var rel = Math.atan2(lp[0] - O.x, lp[2] - O.z) - (O.yaw || 0); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      var left = rel - (O.lookY || 0);                         // what the head hasn't turned, the eyes do
      out.eye = { x: Math.max(-1, Math.min(1, left / 0.6)), y: 0 };
    } else if (O.sightAway > now()) out.eye = { x: 0, y: -0.6 };
    return out;
  }
  // the residents' base faces (js/06e-talk.js: lids and a mouth only)
  function baseFace(O) {
    if (!live(O) && !O.sxP) return null;
    var jaw = Math.max(0, propOf(O, "jaw")), lids = Math.max(0, propOf(O, "lids")), b = burst(O);
    if (jaw < 0.002 && lids < 0.002 && b <= 0 && !staring(O)) return null;
    return { jaw: jaw, lids: lids, blink: b, wide: staring(O) };
  }
  // the head: a tilt (curiosity), pulled back a little when startled, looking away (embarrassment, or a child turning from something)
  function head(O) {
    return { roll: propOf(O, "tilt"), pitch: propOf(O, "head"), away: O.sightAway > now() };
  }

  /* ---------------- words for the AI ---------------- */
  function where(s) {
    if (!s) return "";
    var a = s.angle, side = s.side > 0 ? "left" : "right";
    var dir = a < 20 ? "right in front of you" : a < 60 ? "in front of you, a little to your " + side : a < 100 ? "to your " + side : "behind you";
    return dir + ", " + Math.max(1, Math.round(s.d)) + " m away";
  }
  function words(s) {
    if (!s) return "";
    var how = s.how === "clear" ? "you see it clearly" : s.how === "glimpse" ? "you only catch it out of the corner of your eye" : s.how === "heard" ? "you can't see it, you only hear it" : "";
    return where(s) + "; " + how + (s.how !== "heard" && s.light ? ", " + s.light : "");
  }

  /* ---------------- the AI's answer ---------------- */
  var ACTIONS = ["none", "walk_over", "keep_watching", "look_away", "turn_away", "back_off", "run", "call_police", "go_home", "greet", "gesture", "say"];
  var ACT_ALIAS = { run_away: "run", stare: "keep_watching", watch: "keep_watching", walk_away: "turn_away", leave: "go_home", approach: "walk_over", ignore: "look_away", nothing: "none", "": "none" };
  var ACTION_HELP = "walk_over = go up to them, keep_watching = keep your eyes on them, look_away = look away, turn_away = turn your back, back_off = step back, run = run away scared, " +
    "call_police = phone the police, go_home = head home, greet = say hello, gesture = do the move you name, say = just say your line, none = carry on";
  var GESTURES = ["wave", "namaste", "point", "clap", "shrug", "laugh", "facepalm", "cross_arms", "shake_head", "nod", "beckon", "think", "hands_on_hips", "thumbs_up", "cheer", "cry"];
  function gestures() { var G = LVS.Gestures; return GESTURES.filter(function (g) { return !G || !G.has || G.has(g); }); }
  function normAct(a) { if (typeof a !== "string") return null; a = a.toLowerCase().trim().replace(/[\s-]+/g, "_"); a = ACT_ALIAS[a] !== undefined ? ACT_ALIAS[a] : a; return ACTIONS.indexOf(a) >= 0 ? a : null; }
  /* → { valid, action, face, intensity, move, say, why }. valid: false = use the scripted reaction.
     Only names from the fixed lists are ever passed on: never a shape key name. */
  function validate(o, R) {
    var out = { valid: false, action: "none", face: null, intensity: 0.6, move: "", say: "", why: "" };
    if (!o || typeof o !== "object") { out.why = "no answer"; return out; }
    var act = normAct(o.action);
    if (!act) { out.why = "unknown action " + String(o.action).slice(0, 30); return out; }
    out.action = act;
    var f = typeof o.face === "string" ? faceName(o.face) : null;
    if (f && R && isChild(R)) f = kidFace(f);
    out.face = f;
    if (o.face !== undefined && o.face !== null && o.face !== "" && !f) out.why = "face refused";
    var i = typeof o.intensity === "number" || typeof o.intensity === "string" ? +o.intensity : NaN;
    out.intensity = isFinite(i) ? Math.max(0, Math.min(1, i)) : 0.6;
    var mv = typeof o.move === "string" ? o.move.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") : "";
    out.move = gestures().indexOf(mv) >= 0 ? mv : "";
    if (act === "gesture" && !out.move) { out.why = "gesture not in the list"; return out; }
    out.say = typeof o.say === "string" ? o.say.slice(0, 160) : "";
    if (act === "say" && !out.say) out.action = "none";
    out.valid = true;
    return out;
  }

  /* ---------------- doing it ---------------- */
  var later = [];
  function free(R) { return R && R.root && !R.played && !R.ctl && !R.talk && !R.gest && !R.ride && !R.bathing && !R.seatH && !R.lie && R.state !== "ride"; }
  function yawTo(R, T) { var b = pos(T); return Math.atan2(b.x - R.x, b.z - R.z); }
  function resume(R, secs) {
    later = later.filter(function (L) { return L.R !== R; });
    later.push({ R: R, at: now() + secs, face0: R._sightFace0 });
  }
  function turn(R, yaw, secs) {
    if (!free(R) || R.state !== "stay" || R.pose) return false;
    if (R._sightFace0 === undefined) R._sightFace0 = R.face === undefined ? null : R.face;
    R.face = yaw; resume(R, secs || 6);
    return true;
  }
  function walkTo(R, x, z, faceYaw) {
    if (!free(R)) return false;
    if (R.loc) { var q = LVS.Locals.step(R, x, z); x = q.x; z = q.z; if (Math.hypot(x - R.x, z - R.z) < 0.4) return turn(R, faceYaw, 6); LVS.Locals.touch(R); }      // (as far as the floor goes)
    var pp = LVS.Population; if (pp && pp.release) pp.release(R);
    R.path = R.loc ? R.loc.approachPath(x, z, R) : [{ x: x, z: z }]; R.state = "walk"; R.then = { act: R.act, face: faceYaw }; R.stuck = 0;
    R._sightWalk = true; resume(R, 14);
    return true;
  }
  function perform(R, v, ctx) {
    var T = (ctx && ctx.T) || "player", s = S(), b = pos(T), d = Math.hypot(b.x - R.x, b.z - R.z) || 1, ux = (b.x - R.x) / d, uz = (b.z - R.z) / d;
    look(R, T, 4);
    switch (v.action) {
      case "walk_over": if (d > 2.6) walkTo(R, b.x - ux * 2.2, b.z - uz * 2.2, yawTo(R, T)); else turn(R, yawTo(R, T), 6); look(R, T, 8); break;
      case "keep_watching": turn(R, yawTo(R, T), 7); look(R, T, 7); break;
      case "look_away": R.sightAway = now() + 3.5; R.sightLook = null; break;
      case "turn_away": turn(R, yawTo(R, T) + Math.PI, 7); R.sightLook = null; break;
      case "back_off": walkTo(R, R.x - ux * 3, R.z - uz * 3, yawTo(R, T)); break;
      case "run": if (LVS.Fight && LVS.Fight.flee) LVS.Fight.flee(R); break;
      case "call_police":
        if (s && !s.away && !s.instructor) { s.wanted = Math.max(s.wanted || 0, 1); s.wantedTimer = 0; if (window.showToast) window.showToast("📞 " + R.first + " called the police on you!", 2200); }
        break;
      case "go_home": try { if (LVS.Population) LVS.Population.begin(R, "tv", false); } catch (e) {} break;
      case "greet":
        turn(R, yawTo(R, T), 5);
        if (!v.say && LVS.Talk) LVS.Talk.shout(R, isChild(R) ? "Hi!" : "Namaste!");
        if (LVS.Gestures && !v.move) LVS.Gestures.play(R, "namaste");
        break;
    }
    if (v.move && LVS.Gestures && v.action !== "run") LVS.Gestures.play(R, v.move);
    return true;
  }
  // put people back to their day after a turn or a walk (from js/06l-react.js, a few times a second)
  function tick() {
    var t = now();
    for (var i = later.length - 1; i >= 0; i--) {
      var L = later[i], R = L.R;
      if (t < L.at) continue;
      later.splice(i, 1);
      if (!R.root || R.played) continue;
      if (R._sightFace0 !== undefined) { if (R.state === "stay" && !R.pose && !R.talk && !R.ctl) R.face = R._sightFace0; delete R._sightFace0; }
      if (R._sightWalk) {
        delete R._sightWalk;
        var pp = LVS.Population;
        if (pp && R.state === "stay" && !R.talk && !R.ctl && !R.gest && !R.ride) { try { pp.begin(R, pp.wanted(R, pp.hourNow()), false); } catch (e) {} }
      }
    }
  }

  /* ---------------- 🔍 for testing: what R sees right now ---------------- */
  function debug(R) {
    if (!R) return null;
    var s = S(), out = { who: R.name || R.first || "someone", light: light(R.x, R.z, R.inside).word, range: light(R.x, R.z, R.inside).range, yaw: +yawOf(R).toFixed(2), face: R.sx ? R.sx.n + " " + level(R).toFixed(2) : "", sees: [] };
    var add = function (label, T) { var r = compute(R, T, { loud: 10 }); if (r.seen || r.how) out.sees.push({ who: label, how: r.how, d: +r.d.toFixed(1), angle: Math.round(r.angle), where: where(r) }); };
    if (s && !s.away) add("you", "player");
    if (LVS.Population && LVS.Population.residents) (LVS.Population.near ? LVS.Population.near() : LVS.Population.residents()).forEach(function (O) { if (O !== R && O.root && !O.studioAway && Math.hypot(O.x - R.x, O.z - R.z) < 30) add(O.name, O); });
    ((s && s.peds) || []).forEach(function (q, i) { if (!q.off && Math.hypot(q.x - R.x, q.z - R.z) < 30) add("passer-by " + i, q); });
    return out;
  }

  function init(state) { st = state; }
  return { init: init, on: on, setOn: setOn, toggleHtml: toggleHtml, canSee: canSee, sees: sees, notice: notice, look: look, lookPoint: lookPoint,
    light: light, litAt: litAt, express: express, level: level, faceChannels: faceChannels, faceKeys: faceKeys, baseFace: baseFace, head: head,
    allowKey: allowKey, filterKeys: filterKeys, validate: validate, perform: perform, tick: tick, words: words, where: where, debug: debug,
    isChild: isChild, faceName: faceName, facesFor: facesFor, gestures: gestures,
    persona: persona, staring: staring, TIME: TIME, KID_GAIN: KID_GAIN,
    ACTIONS: ACTIONS, ACTION_HELP: ACTION_HELP, FACES: FACES, KID_FACES: KID_FACES, EXPR: EXPR,
    stats: function () { return Object.assign({}, stats); }, debugHour: function (h) { forcedH = typeof h === "number" ? h : null; }, _compute: compute };
})();
