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
   embarrassment, curiosity, calm. In ~0.2-0.5 s, held ~2 s, out ~1 s,
   then back to their own living face. 🛡 Only FACE keys (brows, eyes,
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
      return { x: x, z: z, y: (m ? m.position.y : p.y || 0), lv: car ? 0 : p.lv || 0, inside: car ? null : bldg(x, z) };
    }
    if (X && X.mesh && X.mesh.position && X.x === undefined) return { x: X.mesh.position.x, z: X.mesh.position.z, y: X.mesh.position.y, lv: 0, inside: bldg(X.mesh.position.x, X.mesh.position.z) };
    var ins = X.inside !== undefined && X.first ? X.inside : bldg(X.x, X.z);
    return { x: X.x, z: X.z, y: X.y || 0, lv: X.lv || 0, inside: ins || null };
  }
  function yawOf(O) {
    if (isPlayer(O)) return S().player.yaw || 0;
    if (O.first && typeof O.yaw === "number") return O.yaw;                 // a resident
    if (O.mesh && O.mesh.rotation) return O.mesh.rotation.y;                // a passer-by
    return O.yaw || 0;
  }
  function asleep(O) { return (O.act === "sleep" || O.act === "nap") && O.state !== "walk"; }
  function blind(O) { return !!(O.eyesShut || asleep(O) || (O.ctl && O.ctl.mode === "down") || O.ko); }
  function isChild(O) {
    if (!O || isPlayer(O)) { var me = S() && S().player.resident; return !!(me && isChild(me)); }
    if (O.role === "kid" || O.kind === "boy" || O.kind === "girl") return true;
    if (O.first && LVS.Brain && LVS.Brain.adult) { try { return !LVS.Brain.adult(O); } catch (e) {} }
    return typeof O.age === "number" && O.age < 18;
  }

  /* ---------------- light ---------------- */
  // the main road and its footpaths, under the street lights (js/03-world.js)
  function litAt(x, z) { return Math.abs(x) < 16 && Math.abs(z) < 165; }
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
    return PH.segBlocked(a.x, a.z, b.x, b.z, a.lv || 0, opaque);
  }

  /* ---------------- can O see T? ---------------- */
  function compute(O, T, opts) {
    var a = pos(O), b = pos(T), dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
    var L = light(b.x, b.z, a.inside || b.inside), loud = (opts && opts.loud) || 0;
    var rel = Math.atan2(dx, dz) - yawOf(O); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    var ang = Math.abs(rel) * 180 / Math.PI, r = { seen: false, how: null, d: d, angle: ang, side: rel, light: L.word, range: L.range };
    if (d > Math.max(L.range, loud) && d > NEAR) return r;
    var same = a.inside === b.inside && (a.lv || 0) === (b.lv || 0), zone = null, bl = blind(O);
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

  /* ---------------- expressions ---------------- */
  /* ch: the made face's channels (js/06g-face.js CH); keys: the model's own keys, by the women's
     bodies' names (js/06t-women.js), found on any other model by a loose match of the name.
     wide: eyes wide (no blinks on the base faces), lids: lids partly down, jaw: mouth open,
     breath: breathing faster, tilt: head tilt, away: look away. */
  var EXPR = {
    surprise: { ch: { browUp: 1, jaw: 0.35 }, keys: { Surprise: 0.7, BrowInnerUp: 0.6, BrowOuterUp_L: 0.7, BrowOuterUp_R: 0.7, EyeWide_L: 0.8, EyeWide_R: 0.8, JawOpen: 0.25 }, wide: 1, jaw: 0.35 },
    shock: { ch: { browUp: 1, jaw: 0.75, browInL: 0.4, browInR: 0.4 }, keys: { Surprise: 1, EyeWide_L: 1, EyeWide_R: 1, BrowInnerUp: 0.8, BrowOuterUp_L: 0.8, BrowOuterUp_R: 0.8, JawOpen: 0.55, MouthStretch_L: 0.3, MouthStretch_R: 0.3 }, wide: 1, jaw: 0.7, breath: 1 },
    disgust: { ch: { sneer: 1, frown: 0.4, squint: 0.3, furrow: 0.4 }, keys: { Disgust: 0.9, NoseSneer_L: 0.6, NoseSneer_R: 0.6, UpperLipUp: 0.4, BrowDown_L: 0.4, BrowDown_R: 0.4, EyeSquint_L: 0.3, EyeSquint_R: 0.3 }, lids: 0.3 },
    fear: { ch: { browInL: 0.8, browInR: 0.8, browUp: 0.5, pain: 0.3, jaw: 0.25, frown: 0.3 }, keys: { Fear: 0.9, EyeWide_L: 0.8, EyeWide_R: 0.8, BrowInnerUp: 1, MouthStretch_L: 0.4, MouthStretch_R: 0.4, JawOpen: 0.15 }, wide: 1, jaw: 0.2, breath: 1 },
    anger: { ch: { angry: 1, furrow: 0.6, sneer: 0.4 }, keys: { Angry: 0.9, BrowDown_L: 0.8, BrowDown_R: 0.8, NoseSneer_L: 0.4, NoseSneer_R: 0.4, EyeSquint_L: 0.3, EyeSquint_R: 0.3 }, lids: 0.25, breath: 1 },
    amusement: { ch: { smile: 1, cheekL: 0.5, cheekR: 0.5, squint: 0.2, jaw: 0.15 }, keys: { Happy: 0.8, BigSmile: 0.4, MouthSmile_L: 0.6, MouthSmile_R: 0.6, CheekSquint_L: 0.4, CheekSquint_R: 0.4 }, lids: 0.15, jaw: 0.15 },
    embarrassment: { ch: { smile: 0.35, browInL: 0.3, browInR: 0.3 }, keys: { MouthSmile_L: 0.3, MouthSmile_R: 0.2, BrowInnerUp: 0.4, EyeLook_Down: 0.6 }, away: 1, burst: 1 },
    curiosity: { ch: { browOutL: 0.6, squint: 0.3 }, keys: { Thinking: 0.5, BrowOuterUp_L: 0.6, EyeSquint_R: 0.3, EyeSquint_L: 0.15 }, tilt: 0.18, lids: 0.15 },
    calm: { ch: {}, keys: {} }
  };
  var FACES = Object.keys(EXPR);
  var KID_FACES = ["surprise", "amusement", "fear", "curiosity", "calm"], KID_MAP = { shock: "surprise" };
  var ALIAS = { surprised: "surprise", shocked: "shock", disgusted: "disgust", scared: "fear", afraid: "fear", frightened: "fear", angry: "anger", mad: "anger",
    amused: "amusement", happy: "amusement", smile: "amusement", smiling: "amusement", laugh: "amusement", embarrassed: "embarrassment", shy: "embarrassment",
    curious: "curiosity", neutral: "calm", none: "calm" };
  function faceName(n) { if (typeof n !== "string") return null; n = n.toLowerCase().trim(); n = ALIAS[n] || n; return EXPR[n] ? n : null; }
  function facesFor(O) { return isChild(O) ? KID_FACES.slice() : FACES.slice(); }
  function kidFace(n) { if (KID_FACES.indexOf(n) >= 0) return n; return KID_MAP[n] || null; }
  function express(O, name, intensity, o) {
    o = o || {};
    var n = faceName(name); if (!O || !n) return false;
    if (isChild(O)) { if (o.bare) n = null; else n = kidFace(n); }             // 🛡 a child: simple faces only, nothing about someone undressed
    if (!n) { if (o.away) O.sightAway = now() + 2.5; return false; }
    var i = +intensity; if (!isFinite(i)) i = 0.7; i = Math.max(0, Math.min(1, i));
    var E = EXPR[n];
    O.sx = { n: n, i: i, t0: now(), inT: 0.2 + 0.3 * (1 - i), hold: o.hold || 2.2, outT: 1.0, away: !!(E.away || o.away), burst: !!E.burst };
    if (O.sx.away) O.sightAway = now() + O.sx.inT + O.sx.hold;
    stats.faces++;
    return true;
  }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  // how much of their expression shows now (0 when there's none)
  function level(O) {
    var X = O && O.sx; if (!X) return 0;
    var t = now() - X.t0;
    if (t < 0) { X.t0 = now(); t = 0; }
    var k = t < X.inT ? smooth(t / X.inT) : t < X.inT + X.hold ? 1 : 1 - smooth((t - X.inT - X.hold) / X.outT);
    if (t > X.inT + X.hold + X.outT) { O.sx = null; return 0; }
    return k * X.i;
  }
  // a blink burst (embarrassment): three quick blinks at the start
  function burst(O) {
    var X = O && O.sx; if (!X || !X.burst) return 0;
    var t = now() - X.t0; if (t > 1.0) return 0;
    var ph = (t % 0.33) / 0.33; return ph < 0.4 ? Math.sin(ph / 0.4 * Math.PI) : 0;
  }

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

  // the made face (js/06g-face.js updateNpc): channels, eyes on what they look at, a blink burst
  function faceChannels(O, w) {
    var k = level(O), X = O.sx;
    if (k > 0.002) {
      var ch = EXPR[X.n].ch;
      for (var c in ch) w[c] = Math.max(w[c] || 0, ch[c] * k);
      if (X.n !== "amusement" && X.n !== "embarrassment") w.smile = Math.min(w.smile || 0, 0.1);
      var b = burst(O); if (b > 0) w.shut = Math.max(w.shut || 0, b);
      w.sight = true;
    }
    var lp = lookPoint(O);
    if (lp && window.THREE && !(O.sightAway > now())) w.look = new THREE.Vector3(lp[0], lp[1], lp[2]);
    return k;
  }
  // the women's bodies and any model with its own face keys (js/06t-women.js resident):
  // adds allowlisted keys to w; tells how to breathe and where the eyes go
  function faceKeys(O, root, w) {
    var k = level(O), X = O.sx, out = { puffed: false, eye: null, k: k };
    if (k > 0.002) {
      var M = keyMap(root), K = EXPR[X.n].keys;
      for (var n in K) {
        var real = M[normK(n)];
        if (real && allowKey(real)) w[real] = Math.max(w[real] || 0, K[n] * k);
      }
      if (X.n !== "amusement" && X.n !== "embarrassment") ["Happy", "MouthSmile_L", "MouthSmile_R"].forEach(function (q) { if (w[q]) w[q] *= 0.2; });
      var b = burst(O); if (b > 0) { var bk = M[normK("Blink")]; if (bk) w[bk] = Math.max(w[bk] || 0, b); }
      out.puffed = !!EXPR[X.n].breath && k > 0.2;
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
    var k = level(O), X = O.sx;
    if (k <= 0.002) return null;
    var E = EXPR[X.n];
    return { jaw: (E.jaw || 0) * k, lids: Math.max((E.lids || 0) * k, burst(O)), wide: !!E.wide && k > 0.3 };
  }
  // the head: a tilt (curiosity), looking away (embarrassment, or a child turning from something)
  function head(O) {
    var k = level(O), X = O.sx;
    return { roll: X && EXPR[X.n].tilt ? EXPR[X.n].tilt * k : 0, away: O.sightAway > now() };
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
    var pp = LVS.Population; if (pp && pp.release) pp.release(R);
    R.path = [{ x: x, z: z }]; R.state = "walk"; R.then = { act: R.act, face: faceYaw }; R.stuck = 0;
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
    if (LVS.Population && LVS.Population.residents) LVS.Population.residents().forEach(function (O) { if (O !== R && O.root && !O.studioAway && Math.hypot(O.x - R.x, O.z - R.z) < 30) add(O.name, O); });
    ((s && s.peds) || []).forEach(function (q, i) { if (!q.off && Math.hypot(q.x - R.x, q.z - R.z) < 30) add("passer-by " + i, q); });
    return out;
  }

  function init(state) { st = state; }
  return { init: init, on: on, setOn: setOn, toggleHtml: toggleHtml, canSee: canSee, sees: sees, notice: notice, look: look, lookPoint: lookPoint,
    light: light, litAt: litAt, express: express, level: level, faceChannels: faceChannels, faceKeys: faceKeys, baseFace: baseFace, head: head,
    allowKey: allowKey, filterKeys: filterKeys, validate: validate, perform: perform, tick: tick, words: words, where: where, debug: debug,
    isChild: isChild, faceName: faceName, facesFor: facesFor, gestures: gestures,
    ACTIONS: ACTIONS, ACTION_HELP: ACTION_HELP, FACES: FACES, KID_FACES: KID_FACES, EXPR: EXPR,
    stats: function () { return Object.assign({}, stats); }, debugHour: function (h) { forcedH = typeof h === "number" ? h : null; }, _compute: compute };
})();
