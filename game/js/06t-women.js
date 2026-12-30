/* MODULE 6t: THE GAME'S OWN BODIES' FACES (Naina, 40s, Zara, 20s, and Carol,
   50s: assets/people/women; the Male: assets/people/men).

   These bodies come with their own shape keys: about 60 on the face (jaw,
   blinks, brows, smiles, moods like Happy, Sad, Angry, Fear, Surprise,
   kisses and pouts, and the 15 mouth shapes of speech, V_aa ... V_U), the
   same on the teeth and tongue, and Breath on the body, all on the one
   body mesh (the city's people carry the face's keys on a part of their
   own: js/06d-population.js). This module drives them:
   - for residents wearing one of these bodies: blinking, a smile now and
     then, the lips moving through the speech shapes while they talk, eyes
     glancing about, breathing; eyes shut while they sleep;
   - for the player or a cast member in one: the 🙂 Face moods and the Face
     Studio's sliders (js/06g-face.js) are turned into these keys;
   - every key can be set by hand in the 🎞 Keyframe Studio (js/10b-keystudio.js,
     "🔑" groups), keyed on its timeline with the bones and saved as an action;
   - the body's own clips carry face tracks (Expressions_Showcase,
     Talk_Visemes_Showcase ...): they play with the clip (js/08c-nativeanim.js).
   Each person also has a resting face of their own: a few keys (cheeks,
   mouth corners, brows, nose, upper lip, eyes) set a little, from their
   seed, so no two look the same; the features, rig, weights and the way
   they move stay the body's own. Only grown-ups wear these bodies
   (js/06a-bodies.js: lines from 18 up). */
LVS.Women = (function () {
  // a person's own resting face: [keys, how far each way]
  var LOOK = [
    [["CheekSquint_L", "CheekSquint_R"], 0.16],
    [["MouthStretch_L", "MouthStretch_R"], 0.12],
    [["BrowOuterUp_L", "BrowOuterUp_R"], 0.14, ["BrowDown_L", "BrowDown_R"]],
    [["NoseSneer_L", "NoseSneer_R"], 0.08],
    [["UpperLipUp"], 0.1],
    [["EyeWide_L", "EyeWide_R"], 0.14, ["EyeSquint_L", "EyeSquint_R"]],
    [["MouthPucker"], 0.08],
    [["MouthSmile_L", "MouthSmile_R"], 0.1, ["MouthFrown_L", "MouthFrown_R"]],
    [["BrowInnerUp"], 0.08]
  ];
  var VIS = ["V_aa", "V_E", "V_O", "V_U", "V_I", "V_PP", "V_FF", "V_SS", "V_nn", "V_DD", "V_kk", "V_CH", "V_RR", "V_TH"];
  function rf(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* the meshes with keys, found once per body */
  function keysOf(root) {
    if (!root) return null;
    var u = root.userData;
    if (u._wk !== undefined) return u._wk;
    var list = [], body = null;
    root.traverse(function (o) {
      var d = o.morphTargetDictionary;
      if (!d || !o.morphTargetInfluences || !o.morphTargetInfluences.length || o.userData.faceMorph || o.userData.mpart) return;   // (the game's own made-up face: js/06g-face.js; ➕ added objects: js/09b-modelparts.js)
      list.push(o);
      if (d.Breath !== undefined && d.Blink === undefined) body = o;
    });
    // 🎭 any model's own shape keys, whatever they are called, for the Key Studio; its face moves by
    // them (blinks, smiles, speech) when they are face keys, else the game's own face does
    var FACEY = /blink|jaw|mouth|smile|brow|eye|lip|viseme|^v_/i;
    var face = list.some(function (o) { return Object.keys(o.morphTargetDictionary).some(function (k) { return FACEY.test(k); }); });
    u._wk = list.length ? { list: list, body: body, face: face, base: baseOf(u.keySeed || 0), t: rf((u.keySeed || 1) * 1.7) * 9 } : null;
    return u._wk;
  }
  function keyed(root) { var K = keysOf(root); return !!(K && K.face); }
  function baseOf(seed) {
    var b = {};
    if (!seed) return b;
    LOOK.forEach(function (L, i) {
      var v = (rf(seed * 3.1 + i * 7.7) * 2 - 1) * L[1];
      var ks = v < 0 && L[2] ? L[2] : L[0];
      if (v < 0 && !L[2]) v = -v * 0.5;
      ks.forEach(function (k) { b[k] = Math.abs(v); });
    });
    return b;
  }
  // every key there is on this body, in order (for the Key Studio)
  function names(root) {
    var K = keysOf(root), seen = {}, out = [];
    if (!K) return out;
    K.list.forEach(function (m) { Object.keys(m.morphTargetDictionary || {}).forEach(function (n) { if (!seen[n]) { seen[n] = 1; out.push(n); } }); });   // (a mesh whose keys js/06g-face.js took off since)
    return out;
  }
  /* set the keys: w = {name: 0..1}; the person's resting face underneath */
  var NONE = {};
  // 💪 the build keys are the 🪞 Look's alone (js/09c-look.js driveBuild sets them every frame): never a face's, a clip's or a mood's
  var BUILD = { Fat: 1, Thin: 1, Muscle: 1 };
  function apply(root, w, noBase) {
    var K = keysOf(root);
    if (!K) return false;
    var base = noBase ? {} : K.base, rk = (root.userData && root.userData.restKeys) || {};   // 🔑 the rest pose's keys (js/08-animator.js)
    for (var i = 0; i < K.list.length; i++) {
      var m = K.list[i], d = m.morphTargetDictionary, inf = m.morphTargetInfluences, fr = (m.geometry.userData && m.geometry.userData.keyRest) || NONE;   // 👗 (js/05-character.js keyRest)
      var kb = m.userData.keyBare;          // 👗 its own clothes all off: Outfit_Fit at 0, whatever a clip has (js/05h-inventory.js fitKeys)
      for (var n in d) {
        if (BUILD[n]) continue;
        var v = kb && kb[n] !== undefined ? kb[n] : (w[n] !== undefined ? w[n] : fr[n] || 0) + (base[n] || 0) + (rk[n] || 0);
        inf[d[n]] = v > 1 ? 1 : v < 0 ? 0 : v;
      }
    }
    return true;
  }

  /* ---- a living face: blinking, glances, talking, breathing ---- */
  function life(K, dt, o) {
    K.t += dt;
    var w = o.w || {};
    // blinking
    K.blinkT = (K.blinkT === undefined ? 1 + rf(K.t) * 3 : K.blinkT) - dt;
    var shut = o.shut || 0;
    if (o.stare && K.blinkT >= 0 && K.blinkT < 0.25) K.blinkT = 0.25;    // 👁 startled (js/06s-sight.js): no blink until the peak is over
    if (K.blinkT < 0) { var ph = -K.blinkT; shut = Math.max(shut, ph < 0.06 ? ph / 0.06 : Math.max(0, 1 - (ph - 0.06) / 0.1)); if (ph > 0.16) K.blinkT = 2 + Math.random() * 4.5; }
    K.shut = (K.shut || 0) + (shut - (K.shut || 0)) * Math.min(1, dt * 30);
    w.Blink = Math.max(w.Blink || 0, K.shut);
    if (w.Blink > 0.02) { if (w.EyeWide_L) w.EyeWide_L *= 1 - w.Blink; if (w.EyeWide_R) w.EyeWide_R *= 1 - w.Blink; }   // (wide eyes still shut to blink)
    // speech: the lips go through the mouth shapes of speech
    if (o.talk) {
      K.visT = (K.visT || 0) - dt;
      if (K.visT < 0) { K.vis = VIS[Math.floor(Math.random() * VIS.length)]; K.visT = 0.07 + Math.random() * 0.09; if (Math.random() < 0.12) K.vis = "V_sil"; }
    } else K.vis = null;
    K.vw = K.vw || {};
    VIS.concat(["V_sil"]).forEach(function (v) {
      var tv = K.vis === v ? 0.85 : 0;
      K.vw[v] = (K.vw[v] || 0) + (tv - (K.vw[v] || 0)) * Math.min(1, dt * 22);
      if (K.vw[v] > 0.003) w[v] = Math.max(w[v] || 0, K.vw[v]);
    });
    // the eyes glance about now and then (o.eye: on what they've noticed, js/06s-sight.js)
    if (!o.noGlance) {
      K.gT = (K.gT === undefined ? 1 : K.gT) - dt;
      if (o.eye) { K.gx = o.eye.x; K.gy = o.eye.y; K.gT = 0.6; }
      else if (K.gT < 0) { K.gx = Math.random() < 0.5 ? 0 : (Math.random() * 2 - 1) * 0.5; K.gy = (Math.random() * 2 - 1) * 0.2; K.gT = 1.2 + Math.random() * 3; }
      K.ex = (K.ex || 0) + ((K.gx || 0) - (K.ex || 0)) * Math.min(1, dt * 12);
      K.ey = (K.ey || 0) + ((K.gy || 0) - (K.ey || 0)) * Math.min(1, dt * 12);
      if (K.ex > 0) w.EyeLook_Left = K.ex; else w.EyeLook_Right = -K.ex;
      if (K.ey > 0) w.EyeLook_Up = K.ey; else w.EyeLook_Down = -K.ey;
    }
    // breathing (faster when out of breath)
    var rate = o.puffed ? 0.75 : 0.25;
    K.br = (K.br || 0) + dt * rate * Math.PI * 2;
    w.Breath = Math.max(w.Breath || 0, (0.5 - 0.5 * Math.cos(K.br)) * (o.puffed ? 0.9 : 0.55));
    return w;
  }

  /* shape keys a clip is showing right now (a native clip's own face
     track, or keys set in the 🎞 Keyframe Studio): they win */
  function clipKeys(rig, w) {
    var f = rig && rig._fkeys;
    if (!f || performance.now() - (rig._fkeysT || 0) > 250) return false;
    var face = false;
    for (var k in f) if (k.charCodeAt(0) === 107 && k.charAt(1) === ":") { w[k.slice(2)] = f[k]; if (k !== "k:Breath" && f[k] > 0.05) face = true; }
    return face;          // only breathing: the living face (talk, glances) goes on
  }

  /* residents in these bodies (from js/06e-talk.js, for people up close) */
  function resident(R, draw, dt, o) {
    var K = keysOf(draw.root);
    if (!K) return false;
    R._wSmT = (R._wSmT === undefined ? 3 + rf(R.seed) * 8 : R._wSmT) - dt;
    if (R._wSmT < 0) { R._wSmOn = !R._wSmOn; R._wSmT = R._wSmOn ? 1.5 + Math.random() * 2.5 : 5 + Math.random() * 10; }
    K.sm = (K.sm || 0) + ((R._wSmOn && !o.lying ? 0.55 : 0) - (K.sm || 0)) * Math.min(1, dt * 4);
    var w = { Happy: K.sm * 0.7, MouthSmile_L: K.sm * 0.4, MouthSmile_R: K.sm * 0.4 };
    if (R.ctl && R.ctl.mode === "fight") { w = { Angry: 0.8 }; }
    // 👁 a reaction to what they see (js/06s-sight.js): face keys only (its allowlist), the eyes on it, breathing faster
    var sx = LVS.Sight && !o.lying ? LVS.Sight.faceKeys(R, draw.root, w) : null;
    var held = clipKeys(draw, w);
    life(K, dt, { w: w, shut: o.lying ? 1 : 0, talk: o.talk && !held, noGlance: o.lying || held, puffed: R.mode === "sprint" || !!(sx && sx.puffed), eye: sx && sx.eye, stare: !!(sx && sx.stare) });
    apply(draw.root, w);
    return true;
  }

  /* the 🙂 Face channels (js/06g-face.js) into this body's keys */
  function fromChannels(rig, F, want, dt) {
    var K = keysOf(rig.root);
    if (!K) return;
    var c = F.w, w = {};
    var add = function (k, v) { if (v > 0) w[k] = Math.min(1, (w[k] || 0) + v); };
    add("JawOpen", c.jaw);
    add("Happy", c.smile * 0.7); add("MouthSmile_L", c.smile * 0.45 + c.smileL); add("MouthSmile_R", c.smile * 0.45 + c.smileR);
    add("Sad", c.frown); add("Angry", c.angry);
    add("BrowInnerUp", c.browUp * 0.6 + Math.max(0, c.browInL) * 0.5 + Math.max(0, c.browInR) * 0.5);
    add("BrowOuterUp_L", c.browUp * 0.5 + Math.max(0, c.browOutL)); add("BrowOuterUp_R", c.browUp * 0.5 + Math.max(0, c.browOutR));
    add("Surprise", c.browUp * 0.35);
    add("BrowDown_L", Math.max(0, -c.browInL) + Math.max(0, -c.browOutL) + c.furrow * 0.7);
    add("BrowDown_R", Math.max(0, -c.browInR) + Math.max(0, -c.browOutR) + c.furrow * 0.7);
    add("Fear", c.pain * 0.6); add("EyeSquint_L", c.pain * 0.4 + c.squint); add("EyeSquint_R", c.pain * 0.4 + c.squint);
    add("Pout", c.pout + c.puff * 0.3); add("Disgust", c.sneer);
    add("NoseSneer_L", c.sneerL + c.flare * 0.3); add("NoseSneer_R", c.sneerR + c.flare * 0.3);
    add("CheekSquint_L", Math.max(0, c.cheekL)); add("CheekSquint_R", Math.max(0, c.cheekR));
    add("LowerLipTuck", c.lipsIn);
    add("Wink_L", F.shutS ? F.shutS[1] : 0); add("Wink_R", F.shutS ? F.shutS[-1] : 0);
    var ta = want.tAnim || F.tAnimHold;
    if (ta) add("TongueOut", ta === "out" ? 1 : 0.5 + 0.4 * Math.sin(K.t * 6));
    var talking = want.talk || (F.talkUntil && performance.now() < F.talkUntil);
    var k = Math.min(1, dt * 18);
    F.shutS = F.shutS || { 1: 0, "-1": 0 };
    F.shutS[1] += ((want.winkL || 0) - F.shutS[1]) * k; F.shutS[-1] += ((want.winkR || 0) - F.shutS[-1]) * k;
    // keys set by hand (Key Studio) and saved expressions with keys go on top
    if (want.keys) Object.keys(want.keys).forEach(function (n) { w[n] = want.keys[n]; });
    var held = clipKeys(rig, w);
    life(K, dt, { w: w, shut: want.shut || 0, talk: talking && !held, noGlance: held });
    apply(rig.root, w);
  }

  // a face record for js/06g-face.js (the moods, the Face Studio)
  function faceFor(rig) {
    if (!keysOf(rig.root)) return null;
    return { keyed: true, rig: rig, s: 1 };
  }

  /* ✎ Shape keys renamed by hand: shown under the new name in every studio
     (Rest Pose, 🎭 Face Studio, 🎞 Key Studio); inside they keep the model's
     own name, so saved poses, expressions and clips keep working. Shared by
     every model with the same set of keys; kept on this device and in the
     online save ("lvs-keynames": {key set: {own name: new name}}). */
  var RN = "lvs-keynames", _rnRaw = null, _rn = {};
  function allRenames() {
    var raw = null;
    try { raw = localStorage.getItem(RN); } catch (e) {}
    if (raw !== _rnRaw) { _rnRaw = raw; try { _rn = JSON.parse(raw || "{}") || {}; } catch (e) { _rn = {}; } }
    return _rn;
  }
  function sigOf(root) {
    var K = keysOf(root);
    if (!K) return "";
    if (K.sig) return K.sig;
    var all = names(root), s = all.slice().sort().join("|"), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return (K.sig = all.length + ":" + (h >>> 0).toString(36));
  }
  function label(root, n) { var r = allRenames()[sigOf(root)]; return (r && r[n]) || n; }
  function rename(root, n, nn) {
    var sig = sigOf(root);
    if (!sig) return "This model has no shape keys";
    nn = String(nn || "").trim().slice(0, 40);
    var all = JSON.parse(JSON.stringify(allRenames())), r = all[sig] || {};
    if (!nn || nn === n) delete r[n];
    else {
      var taken = names(root).some(function (k) { return k !== n && ((r[k] || k) === nn); });
      if (taken) return "Another key is already called “" + nn + "”";
      r[n] = nn;
    }
    if (Object.keys(r).length) all[sig] = r; else delete all[sig];
    try { localStorage.setItem(RN, JSON.stringify(all)); } catch (e) { return "Couldn't save: storage full"; }
    return null;
  }
  /* 👁 Where a shape key works: its area glows on the body (blue = a little,
     yellow, red = the most), following the body and the key itself. name =
     null hides it. Returns {verts, meshes, mm}. */
  function heat(t, a, o) {
    var r, g, b;
    if (t < 0.5) { var u = t / 0.5; r = 30 + u * 225; g = 140 + u * 105; b = 255 - u * 215; }
    else { var u2 = (t - 0.5) / 0.5; r = 255; g = 245 - u2 * 185; b = 40; }
    var k = 0.35 + 0.65 * t;
    a[o] = r * k; a[o + 1] = g * k; a[o + 2] = b * k;
  }
  function showArea(rig, name) {
    var out = { verts: 0, meshes: [], mm: 0 };
    if (!rig || !rig.skinnedMeshes) return out;
    if (rig._areaKey === (name || null) && rig._areaOut) return rig._areaOut;   // already showing
    rig._areaKey = name || null; rig._areaOut = out;
    var lens = [], mx = 0;
    rig.skinnedMeshes.forEach(function (sm, si) {
      var d = sm.morphTargetDictionary, k = name && d ? d[name] : undefined, g = sm.geometry;
      var mp = k !== undefined && g.morphAttributes.position ? g.morphAttributes.position[k] : null;
      lens[si] = null;
      if (!mp) return;
      var n = g.attributes.position.count, L = new Float32Array(n), P = g.attributes.position;
      for (var i = 0; i < n; i++) {
        var x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
        if (!g.morphTargetsRelative) { x -= P.getX(i); y -= P.getY(i); z -= P.getZ(i); }
        L[i] = Math.sqrt(x * x + y * y + z * z);
        if (L[i] > mx) mx = L[i];
      }
      lens[si] = L;
    });
    rig.skinnedMeshes.forEach(function (sm, si) {
      var hl = sm.userData.keyHl, L = lens[si];
      if (!L || mx <= 0) { if (hl) hl.visible = false; return; }
      var g = sm.geometry;
      if (!hl) {
        var hg = new THREE.BufferGeometry();
        hg.index = g.index;
        ["position", "skinIndex", "skinWeight"].forEach(function (a) { hg.setAttribute(a, g.attributes[a]); });
        hg.morphAttributes = g.morphAttributes; hg.morphTargetsRelative = g.morphTargetsRelative;
        hg.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true));
        hl = new THREE.SkinnedMesh(hg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        hl.frustumCulled = false; hl.raycast = function () {};
        hl.bind(sm.skeleton, sm.bindMatrix);
        hl.morphTargetInfluences = sm.morphTargetInfluences; hl.morphTargetDictionary = sm.morphTargetDictionary;   // moves with the key
        sm.parent.add(hl); sm.userData.keyHl = hl;
      }
      var c = hl.geometry.attributes.color, a = c.array, cnt = 0;
      for (var i = 0; i < L.length; i++) {
        var t = L[i] / mx;
        if (t > 0.02) { heat(t, a, i * 3); cnt++; } else { a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = 0; }
      }
      c.needsUpdate = true; hl.visible = cnt > 0;
      if (cnt) { out.verts += cnt; out.meshes.push(sm.userData.meshName || "mesh " + (si + 1)); }
    });
    var sc = rig.root && rig.root.scale ? rig.root.scale.y : 1;
    out.mm = Math.round(mx * sc * 1000);
    return out;
  }

  return { BUILD: BUILD, label: label, rename: rename, showArea: showArea, keyed: keyed, keysOf: keysOf, names: names, apply: apply, resident: resident, fromChannels: fromChannels, faceFor: faceFor, baseOf: baseOf };
})();
