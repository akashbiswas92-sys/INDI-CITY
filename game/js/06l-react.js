/* MODULE 6l: 👀 STREET REACTIONS — people react to what they see you do,
   without being spoken to.

   A few times a second this looks at you as others see you:
   - no clothes on a bare body, or only underwear (js/06k-brain.js playerLook);
   - lying knocked out (js/06f-fight.js);
   - the police after you (wanted) with officers or jeeps close by;
   - tearing past in a car.
   Residents (js/06d-population.js) and passers-by (js/06b-minds.js) within
   sight react:
   - residents shout a line (speech bubble, and their voice if 🔊 Voices is
     set to everyone), remember it, and may act: timid ones hurry off, a
     police officer stops you (you're wanted), some phone the police;
   - passers-by get a line in their thought bubble and may back off;
   - residents with an AI brain (🤖, when it's on) make up their own line
     and choice with the text model, spoken in their AI voice. At most one
     AI reaction every 15 s, and each resident once a minute or so, to keep
     the requests (billed to your key) down; everyone else uses the
     scripted lines below. Nobody reacts to you undressed in your own home.
   - People who know you (your family and neighbours when you play a
     resident; anyone you've talked to) say hello as you pass; brained ones
     in their own words, and now and then they react to anything about you.
   - 👁 With Real sight on (js/06s-sight.js, the default) only those who can
     actually see you react: in front of them, in range for the light, no
     wall between; a speeding car or a police chase can also be heard. They
     glance at you first and react a moment later; it shows on their face
     (surprise, shock, disgust, fear, anger, amusement, embarrassment,
     curiosity). A brained resident is told what they see and where, and
     answers with an action, a face and a gesture from fixed lists (checked
     there; anything else: the scripted reaction). Off: the old distance rule. */
LVS.React = (function () {
  var KIDS = LVS.Children;               // 🛡 every child rule: js/00c-children.js
  var st = null, timer = null, lastShout = 0, lastAI = 0, lastNote = {};
  var LINES = {
    naked: {
      adult: ["Arre! Where are your clothes?!", "Shameless! Cover yourself!", "Hai Ram, what is this?!", "Oye! Put something on!", "Are you mad? Go home and get dressed!", "Someone call the police, there's a naked person here!"],
      laugh: ["Hahaha! Lost a bet, did you?", "Bhai, the dhobi didn't bring your clothes back?", "Free show on the street today!"],
      elder: ["Hai Ram! In my day nobody did such things!", "Besharam! Have you no shame?", "Cover up, cover up! There are children here!"],
      kid: ["Hee hee! No clothes!", "Look! That person has no clothes on!", "Eww! Mummy, look!"],
      police: ["Hey! Stop right there! You can't walk around like that!", "Oi! Public indecency! You're coming with me!"],
      ped: ["😳 No clothes?!", "🙈 Not looking!", "😂 Lost a bet?", "😱 Hai Ram!", "📱 Calling the police…"],
      memo: "Saw someone walking around naked", news: "{you} was walking around in the street with no clothes on", flee: 0.3, callP: 0.12, cop: true
    },
    undies: {
      adult: ["Arre, forgot your pants?", "Going to the beach dressed like that?", "Bhai, put some proper clothes on!", "Is this a new fashion or what?"],
      laugh: ["Hahaha, nice underwear!", "Fashion show, kya?"],
      elder: ["Besharam! Go home and dress properly!", "Tch tch tch. What is this generation coming to?"],
      kid: ["Hee hee, underwear!", "Look, that person is in their underwear!"],
      police: ["You there! Go and get dressed, now!"],
      ped: ["😳 Underwear?!", "🙈 Oh my…", "😂 Nice outfit!"],
      memo: "Saw someone walking around in their underwear", news: "{you} was walking around in the street in only underwear", flee: 0.12, callP: 0, cop: false
    },
    down: {
      adult: ["Arre, are you okay?!", "Someone call an ambulance!", "Are they breathing? Hello? Hello!", "Don't move them, wait for help!"],
      laugh: ["Serves them right, picking fights."],
      elder: ["Hai Ram! Someone help them!", "Get some water, quickly!"],
      kid: ["That person fell down!", "Are they sleeping?"],
      police: ["Stay down. You're not going anywhere."],
      ped: ["😟 Are they okay?", "🚑 Someone call an ambulance!", "😨 What happened?"],
      memo: "Saw someone knocked out in the street", news: "{you} was lying knocked out in the street", flee: 0, callP: 0, cop: false
    },
    chase: {
      adult: ["Police! Run!", "Arre, what did they do?", "Chor! Chor!", "Stop them, stop them!"],
      laugh: ["Run, run! Hahaha!"],
      elder: ["These young people, always in trouble."],
      kid: ["Police! Police!", "Wow, a chase!"],
      police: ["Stop! Police!"],
      ped: ["🚔 The police are after them!", "😨 Keep away from them!", "👀 What did they do?"],
      memo: "Saw the police chasing someone", news: "the police were chasing {you} through the street", flee: 0.25, callP: 0, cop: false
    },
    speed: {
      adult: ["Arre, slow down!", "Pagal hai kya?! You'll kill someone!", "Oye! This isn't a race track!"],
      laugh: ["Hahaha, Formula One, kya?"],
      elder: ["Hai Ram! These drivers!"],
      kid: ["Vroom vroom! So fast!"],
      police: ["Hey! Slow down!"],
      ped: ["😱 Slow down!", "🚗💨 Maniac!"],
      memo: "A car nearly ran me over", news: "the {car} came tearing past far too fast", flee: 0.4, callP: 0, cop: false
    }
  };
  function pick(a) { return a[Math.floor(Math.random() * a.length) % a.length]; }
  // 👁 real sight (js/06s-sight.js), when it's on
  function sight() { return LVS.Sight && LVS.Sight.on() ? LVS.Sight : null; }
  function bareKey(k) { return k === "naked" || k === "undies"; }
  function kidObs(R) { return LVS.Sight ? LVS.Sight.isChild(R) : KIDS.hasKidRole(R); }   // 🛡 a child looking (js/00c-children.js)
  function now() { return st.elapsed; }
  function P() { return LVS.Population; }
  // in the same room, building or street as each other (📍 js/06da-where.js; at home exactly the building of js/03b-city.js)
  function together(A, B) { return LVS.Where.same(A, B); }
  function rngF(seed) { var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function bravery(R) {
    var ai = LVS.Brain && R.brain ? LVS.Brain.bravery(R) : null;
    return ai !== null ? ai : rngF(R.seed * 7.31) + (R.kind === "man" ? 0.3 : 0);
  }

  // what stands out about you right now (most striking first), or null
  function spectacle() {
    var p = st.player, F = LVS.Fight && LVS.Fight._me, car = p.inVehicle;
    if (F && F.down) return "down";
    if (!car && LVS.Brain && LVS.Brain.playerLook) {
      var look = LVS.Brain.playerLook(true), home = p.resident && LVS.Where.home(p.resident);
      if (!home && look === LVS.Brain.NAKED) return "naked";
      if (!home && /^only /.test(look)) return "undies";
    }
    if (st.wanted > 0 && ((st.police || []).some(function (c) { return c.mesh && Math.hypot(c.mesh.position.x - p.x, c.mesh.position.z - p.z) < 35; }) ||
      (LVS.Fight && LVS.Fight._fighters && LVS.Fight._fighters().some(function (R) { return R.ctl && R.ctl.police; })))) return "chase";
    if (car && Math.abs(car.speed || 0) > 22) return "speed";
    return null;
  }
  // what they see, in words, for an AI brain (s: what real sight says, js/06s-sight.js)
  function describe(key, s) {
    var tag = LVS.Brain.playerTag(), car = st.player.inVehicle;
    if (s && LVS.Sight) {
      var wh = " Where: " + LVS.Sight.words(s) + ".";
      return {
        naked: tag + " is walking around completely naked, no clothes on at all." + wh,
        undies: tag + " is walking around in nothing but their underwear." + wh,
        down: tag + " is lying knocked out on the ground." + wh,
        chase: (s.how === "heard" ? "Police sirens and shouting: the police are chasing " + tag + "." : "The police are chasing " + tag + ".") + wh,
        speed: (s.how === "heard" ? "An engine roars: " : "") + "the " + ((car && car.desc) || "car") + " (" + tag + " driving) is tearing past far too fast, nearly hitting people." + wh
      }[key];
    }
    return {
      naked: tag + " is walking around in the street completely naked, no clothes on at all, right in front of you.",
      undies: tag + " is walking around in the street in nothing but their underwear, right in front of you.",
      down: tag + " is lying knocked out on the ground near you.",
      chase: "The police are chasing " + tag + " right past you.",
      speed: "The " + ((car && car.desc) || "car") + " (" + tag + " driving) just tore past you far too fast, nearly hitting people."
    }[key];
  }

  var GEST = { naked: ["facepalm", "point", "shake_head", "laugh"], undies: ["point", "laugh", "shake_head"], down: ["facepalm", "beckon"], chase: ["point", "facepalm"], speed: ["shake_head", "point"] };
  function residentLine(R, L) {
    var police = R.job && R.job.kind === "police";
    if (police) return { text: pick(L.police), police: true };
    if (R.role === "kid") return { text: pick(L.kid) };
    if (R.role === "elder") return { text: pick(L.elder) };
    var b = bravery(R), r = rngF(R.seed * 3.7 + Math.floor(now() / 30));
    if (b > 0.9 && r < 0.35) return { text: pick(L.laugh), laugh: true };
    return { text: pick(L.adult), flee: b < 0.45 && Math.random() < L.flee * 2, call: Math.random() < L.callP };
  }
  /* 👁 their face as they react (js/06s-sight.js): by who they are and what they see.
     A child: simple faces only, and about someone undressed nothing but looking away. */
  function faceFor(R, key, w) {
    var SG = LVS.Sight; if (!SG) return;
    w = w || {};
    var b = bravery(R), r = rngF(R.seed * 1.9 + Math.floor(now() / 40)), f = "surprise", i = 0.75;
    if (kidObs(R)) {
      if (bareKey(key)) { SG.express(R, "calm", 0, { bare: true, away: true }); return; }
      f = key === "down" ? "fear" : key === "speed" ? (b > 0.5 ? "amusement" : "surprise") : key === "chase" ? (b > 0.5 ? "curiosity" : "surprise") : "surprise";
    } else if (w.police) { f = key === "down" ? "calm" : "anger"; i = 0.6; }
    else if (w.laugh) { f = "amusement"; i = 0.9; }
    else if (key === "naked") { f = R.role === "elder" ? (r < 0.5 ? "shock" : "disgust") : b < 0.45 ? "embarrassment" : ["shock", "disgust", "surprise"][Math.floor(r * 3) % 3]; i = 0.85; }
    else if (key === "undies") { f = b < 0.45 ? "embarrassment" : ["surprise", "amusement", "disgust"][Math.floor(r * 3) % 3]; i = 0.7; }
    else if (key === "down") f = b < 0.6 ? "fear" : "shock";
    else if (key === "chase") f = w.flee || b < 0.45 ? "fear" : b > 0.9 ? "curiosity" : "surprise";
    else if (key === "speed") { f = b < 0.45 ? "fear" : "anger"; i = 0.8; }
    SG.express(R, f, i, { bare: bareKey(key) });
  }
  // a passer-by's face, from the line in their thought bubble
  var PED_FACE = [[/😂|🤣/, "amusement"], [/😳|🙈/, "embarrassment"], [/😱/, "shock"], [/😟|😨|🚑/, "fear"], [/👀/, "curiosity"], [/🚔/, "surprise"], [/👮|🚗|📱/, "anger"]];
  function pedFace(q, line, key, flee) {
    var SG = LVS.Sight; if (!SG) return;
    var f = flee ? "fear" : "surprise";
    PED_FACE.some(function (x) { if (x[0].test(line)) { f = x[1]; return true; } return false; });
    SG.express(q, f, 0.75, { bare: bareKey(key) });
  }
  function act(R, what, key) {
    var L = LINES[key];
    if (what.police && L.cop) { st.wanted = Math.max(st.wanted || 0, 1); st.wantedTimer = 0; }
    if (what.call && L.callP) {
      st.wanted = Math.max(st.wanted || 0, 1); st.wantedTimer = 0;
      if (window.showToast) window.showToast("📞 " + R.first + " called the police on you!", 2200);
    }
    if (what.flee && LVS.Fight && LVS.Fight.flee) LVS.Fight.flee(R);
  }
  // a brained resident makes up their own reaction (one at a time)
  function aiReact(R, key) {
    lastAI = now(); R.reactAI = now();
    var B = LVS.Brain, talk = LVS.Talk, SG = sight(), seen = SG ? R._rs : null;
    var scripted = function () {
      var w = residentLine(R, LINES[key]);              // no (usable) answer: the scripted way
      LVS.Talk.shout(R, w.text); faceFor(R, key, w); act(R, w, key);
    };
    B.react(R, describe(key, seen), seen ? { sight: true } : undefined).then(function (o) {
      if (!R.root || R.played || R.ctl) return;
      if (seen) {
        // 👁 what they do about what they see: an action, a face and a move from fixed lists (js/06s-sight.js)
        var v = SG.validate(o, R);
        if (!v.valid) { if (window.console) console.info("React: AI answer refused (" + v.why + "), scripted instead"); scripted(); return; }
        if (v.face) SG.express(R, v.face, v.intensity, { bare: bareKey(key) }); else faceFor(R, key, {});
        if (v.say) {
          var c0 = talk._convo && talk._convo();
          talk.show(R, v.say);
          if (talk.heard) talk.heard(R, v.say);
          if (!c0) B.speak(R, v.say, o.voice).catch(function () {});
        }
        SG.perform(R, v, { T: "player", key: key });
        R.sightAnswer = { at: now(), key: key, action: v.action, face: v.face, intensity: v.intensity, move: v.move, say: v.say };
        return;
      }
      if (o.move && LVS.Gestures) LVS.Gestures.play(R, o.move, { with: o.with || undefined });
      if (o.say) {
        var c = talk._convo && talk._convo();
        talk.show(R, o.say);
        if (talk.heard) talk.heard(R, o.say);
        if (!c) B.speak(R, o.say, o.voice).catch(function () {});
      }
      if (o.action === "run_away" && LVS.Fight && LVS.Fight.flee) LVS.Fight.flee(R);
      else if (o.action === "walk_away") { try { P().begin(R, P().wanted(R, P().hourNow()), false); } catch (e) {} }
      else if (o.action === "call_police") {
        st.wanted = Math.max(st.wanted || 0, 1); st.wantedTimer = 0;
        if (window.showToast) window.showToast("📞 " + R.first + " called the police on you!", 2200);
      }
    }, scripted);
  }

  /* ---------------- people who know you say hello ----------------
     Your family and neighbours when you play a resident (by name, or
     Papa / Mummy …), and anyone you've talked to before. Residents with an
     AI brain greet you (or don't) in their own words, and now and then
     react to whatever they notice about you, however they like. */
  var lastGreet = 0, lastGlance = 0;
  var HELLO = {
    family: ["{n}! There you are!", "Arre {n}, where have you been?", "{n}! Come, come!", "{n}, you're back!"],
    near: ["Arre {n}! Kaise ho?", "Namaste, {n}!", "Hi {n}! All well?", "{g}, {n}!", "{n}! Long time!"],
    kid: ["Hi {n}!", "Namaste {n}!", "{n}! {n}! Look at me!"],
    met: ["Oh, hello again!", "Arre, you again! Hello!", "Hi! Remember me?", "{g}! Nice to see you again."]
  };
  function knows(R) {
    var me = st.player.resident;
    if (me) return { name: LVS.Talk.call ? LVS.Talk.call(R, me) : me.first, family: R.family === me.family, rel: LVS.Brain && LVS.Brain.relation ? LVS.Brain.relation(R, me) : null };
    if (R.met || (R.brain && ((R.brain.history || []).length || (R.brain.memory || []).length))) return { name: null, met: true };
    return null;
  }
  function greet(t, aiOn) {
    if (t - lastGreet < 6 || st.player.inVehicle) return false;
    var p = st.player, pp = P(), best = null, SG = sight();
    pp.near().forEach(function (R) {
      if (!R.root || R.ctl || R.bathing || R.talk || R.convo || (R.lie && R.state === "stay")) return;
      if ((R.act === "sleep" || R.act === "nap") && R.state !== "walk") return;
      if (R.greetT > t - 150 || !together(R, "player")) return;
      var d = Math.hypot(R.x - p.x, R.z - p.z);
      if (d < 2.5 || d > 9) return;
      if (SG && !SG.sees(R, "player")) return;                    // 👁 only if they can see you
      var k = knows(R); if (!k) return;
      if (!best || d < best.d) best = { R: R, d: d, k: k };
    });
    if (!best) return false;
    var R = best.R, k = best.k; R.greetT = t; lastGreet = t;
    if (LVS.Sight) { LVS.Sight.look(R, "player", 3); LVS.Sight.express(R, "amusement", 0.55); }
    if (aiOn && R.brain && t - lastAI > 15) {
      var who = LVS.Brain.playerTag() + (k.rel ? ", your " + k.rel : k.family ? ", family" : k.name ? ", a neighbour you know well" : ", someone you've met and talked to before");
      aiSay(R, who + ", is passing by " + Math.round(best.d) + " m away and hasn't seen you yet. Greet them, call out, or let them pass — as you like.");
      return true;
    }
    var h = P().hourNow(), g = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    var set = k.met ? HELLO.met : k.family ? HELLO.family : R.role === "kid" ? HELLO.kid : HELLO.near;
    var hello = pick(set).split("{n}").join(k.name || "").split("{g}").join(g).replace(/\s+([!?,])/g, "$1");
    LVS.Talk.shout(R, hello);
    if (LVS.Gestures) LVS.Gestures.play(R, /namaste/i.test(hello) ? "namaste" : "wave");
    return true;
  }
  // an AI brain's own line about you (anything at all), spoken in their voice
  function aiSay(R, what) {
    lastAI = now(); R.reactAI = now();
    LVS.Brain.react(R, what).then(function (o) {
      if (!R.root || R.played || R.ctl) return;
      if (o.move && LVS.Gestures) LVS.Gestures.play(R, o.move, { with: o.with || undefined });   // 🎭 on their own, or with someone
      if (!o.say) return;
      var talk = LVS.Talk, c = talk._convo && talk._convo();
      talk.show(R, o.say); if (talk.heard) talk.heard(R, o.say);
      if (!c) LVS.Brain.speak(R, o.say, o.voice).catch(function () {});
      if (o.action === "run_away" && LVS.Fight && LVS.Fight.flee) LVS.Fight.flee(R);
      else if (o.action === "call_police") { st.wanted = Math.max(st.wanted || 0, 1); st.wantedTimer = 0; if (window.showToast) window.showToast("📞 " + R.first + " called the police on you!", 2200); }
    }, function () {});
  }
  // now and then, the nearest brained resident just reacts to you, open-minded
  function glance(t) {
    if (t - lastAI < 45 || t - lastGlance < 45 || st.player.inVehicle) return;
    var p = st.player, best = null;
    P().near().forEach(function (R) {
      if (!R.brain || !R.root || R.ctl || R.talk || R.convo || R.bathing || (R.lie && R.state === "stay") || R.reactAI > t - 150) return;
      if (!together(R, "player")) return;
      var d = Math.hypot(R.x - p.x, R.z - p.z);
      if (d < 8 && (!best || d < best.d) && (!sight() || LVS.Sight.sees(R, "player"))) best = { R: R, d: d };
    });
    if (!best) return;
    lastGlance = t;
    var B = LVS.Brain, doing = B.playerDoing ? B.playerDoing() : "";
    aiSay(best.R, B.playerTag() + " is " + Math.round(best.d) + " m from you" + (doing ? ", " + doing : "") + ", wearing " + B.playerLook() +
      ". The people around you are listed above. Do whatever you genuinely feel like — talk to or about them, do something with someone near you, react to the person passing, or nothing at all.");
  }

  /* ---------------- a resident left undressed ----------------
     After you play someone and take their clothes off, they're still bare
     when you let them go. They notice it themselves (embarrassed, or not
     bothered at all), head home and get dressed; everyone who sees them on
     the way reacts, and brained ones remember it and gossip. */
  var EMB = {
    shy: ["Hai Ram! Where are my clothes?!", "Oh no, oh no! Don't look at me!", "Arre! How did I come out like this?!", "Nobody look! I'm going home!"],
    bold: ["What? It's hot today.", "Arre, never seen a body before?", "Oops. Well, I'm going home anyway."],
    kid: ["Mummy! My clothes!", "Hee hee, no clothes!"],
    undies: ["Arre, I forgot to get dressed!", "Oh no, I'm in my underwear!", "Don't look, don't look!"]
  };
  var FAM = ["{n}! Where are your clothes?! Go home, now!", "Hai Ram, {n}! Get inside and get dressed!", "{n}, what are you doing?! Cover up!"];
  function exposedOf(R) {
    var B = LVS.Brain;
    if (R.loc) { var own = R.played || R.bathing || !R.root ? null : R.body || R.personal, bare = own && LVS.Cast && LVS.Cast.bareKind ? LVS.Cast.bareKind(own) : null; return bare; }
    if (!B || !B.lookOf || R.played || R.bathing || !R.root || !(R.personal || R.bodyOf)) return null;   // only an own or a borrowed body can be undressed
    var look = B.lookOf(R, true);
    if (look === B.NAKED) return "naked";
    if (/^only |nothing on top|nothing below|only a bra|only underwear/.test(look)) return "undies";
    return null;
  }
  var DRESS_GOAL = "Get home and put some clothes on — right now";
  function dropGoal(R) { var g = R.brain && R.brain.goals; if (g && g.indexOf(DRESS_GOAL) >= 0) g.splice(g.indexOf(DRESS_GOAL), 1); }
  function asleep(R) { return (R.act === "sleep" || R.act === "nap") && R.state !== "walk"; }
  /* 🧺 undressed by choice (js/06k-brain.js comfort): at night an adult at ease may undress at home,
     and covers up when someone they're not at ease with (or any child) can see them, when they
     go out, or after a while in the day. */
  var COVER = ["Arre! Wait, wait — let me put something on!", "Don't look! One second!", "Knock first, na!", "Oh! Give me a minute to get dressed!"];
  function clockMin() { var c = P().clock; return c.day * 1440 + c.min; }
  function comfort(R, t) {
    var B = LVS.Brain, pp = P(); if (!B || !B.mayUndress || !pp.undress || R.loc) return false;      // (nobody of a real place undresses)
    var h = pp.clock.min / 60, night = h >= 21.5 || h < 5.5;
    if (R.undressed) {
      if (R.ctl || R.talk || R.gest) return true;
      var stay = B.mayUndress(R) && (night || clockMin() - (R.undressedMin || 0) < 120);
      if (stay) return true;
      var others = LVS.Where.home(R) && !B.mayUndress(R) && B.comfortOf(R) !== "bath";
      pp.dress(R); R.bareSince = null;
      if (others && t - lastShout > 1) { LVS.Talk.shout(R, pick(COVER)); lastShout = t; if (LVS.Gestures) LVS.Gestures.play(R, "cross_arms"); }
      return true;
    }
    if (!night || R.played || R.ctl || R.talk || R.bathing || R.state === "walk" || B.comfortOf(R) === "bath") return false;
    var day = pp.clock.day + (h < 5.5 ? -1 : 0);
    if (R.bareDay !== day) { R.bareDay = day; R.bareWish = rngF(R.seed * 5.1 + day * 1.7) < 0.45; }     // tonight, do they feel like it?
    if (R.bareWish && B.mayUndress(R) && pp.undress(R)) { R.undressedMin = clockMin(); R.bareWish = false; return true; }
    return false;
  }
  /* Everyone around someone out in the street undressed reacts, one at a time: in character
     (personality, age, a police officer), as family if they're related, with a gesture; a brained
     resident makes up their own reaction and remembers it. S is a resident, or a 3D character
     you stopped playing (js/06c-cast.js: { id, name, first, x, z, role }). */
  function witnessBare(S, k, t) {
    var pp = P(), B = LVS.Brain, R = S;
    if (!pp || !pp.residents || R.studioAway) return;              // 🎬 on a studio stage: nobody in the city sees them
    if (t - lastShout < 1.3) return;
      var SG = sight();
      var L = LINES[k], ob = pp.near().filter(function (O) {
        if (O === R || !O.root || O.played || O.ctl || O.bathing || O.talk || O.studioAway || (O.lie && O.state === "stay") || asleep(O)) return false;
        var d = Math.hypot(O.x - R.x, O.z - R.z); O._rd = d;
        if (d > (SG ? 26 : 13) || (O.reactT && O.reactT["r" + R.id] > t - 60)) return false;
        if (SG) return !!SG.notice(O, "r" + R.id, R, t);          // 👁 only those who can see them (js/06s-sight.js)
        return together(O, R);
      }).sort(function (a, b) { return a._rd - b._rd; })[0];
      if (ob) {
        (ob.reactT = ob.reactT || {})["r" + R.id] = t; lastShout = t;
        if (ob.convo) ob.convo = null;
        var rel = R.family && B && B.relation ? B.relation(ob, R) : null, nm = R.family && LVS.Talk.call ? LVS.Talk.call(ob, R) : R.first;
        if (B && B.on && B.on() && ob.brain && !KIDS.hasKidRole(R) && KIDS.aiMayReactToBare(kidObs(ob)) && t - lastAI > 15 && !(ob.reactAI > t - 60) && ob._rd < 11) {   // 🛡 a child's reaction to someone undressed: scripted only
          lastAI = t; ob.reactAI = t;
          B.react(ob, R.name + (rel ? ", your " + rel + "," : "") + " is " + Math.round(ob._rd) + " m from you, out in the street " +
            (k === "naked" ? "completely naked, no clothes on at all" : "in nothing but underwear") + ", hurrying home.").then(function (o) {
            if (!ob.root || ob.played) return;
            if (o.move && LVS.Gestures) LVS.Gestures.play(ob, o.move, { with: o.with || undefined });
            if (o.say) { LVS.Talk.show(ob, o.say); if (LVS.Talk.heard) LVS.Talk.heard(ob, o.say); if (!(LVS.Talk._convo && LVS.Talk._convo())) B.speak(ob, o.say).catch(function () {}); }
          }, function () {});
          return;
        }
        var wl = rel ? { text: pick(FAM).split("{n}").join(nm) } : residentLine(ob, L);
        LVS.Talk.shout(ob, wl.text);
        if (rel && LVS.Sight && !kidObs(ob)) LVS.Sight.express(ob, rngF(ob.seed) < 0.5 ? "shock" : "anger", 0.8); else faceFor(ob, k, wl);
        if (LVS.Gestures) LVS.Gestures.play(ob, pick(GEST[k]));
      }
      if (LVS.Minds && LVS.Minds.react) (st.peds || []).forEach(function (q) {
        if (q.off || !q.mind || q.kind !== "walk" || q.studioAway || Math.hypot(q.x - R.x, q.z - R.z) > (SG ? 26 : 11) || (q.reactT && q.reactT["r" + R.id] > t - 40)) return;
        if (SG && !SG.notice(q, "r" + R.id, R, t)) return;
        (q.reactT = q.reactT || {})["r" + R.id] = t;
        var pl = pick(L.ped), fl = Math.random() < L.flee * 0.5;
        LVS.Minds.react(q, pl, fl, L.memo); pedFace(q, pl, k, fl);
      });
    if (LVS.Cast && LVS.Cast.onlookers) LVS.Cast.onlookers(R, k, t, L);       // the 3D characters walking about react too
  }
  function selfAware(t) {
    var pp = P(), B = LVS.Brain;
    pp.near().forEach(function (R) {
      if (R.studioAway) return;                                  // 🎬 on a studio stage (js/01d-studioplace.js): back in the city later
      if (!KIDS.hasKidRole(R) && comfort(R, t)) return;           // 🛡 a child is never at ease undressed (js/00c-children.js)
      var k = exposedOf(R);
      if (!k) { if (R.bareSince) { R.bareSince = null; R.goHome = false; } dropGoal(R); return; }
      if (!R.bareSince) R.bareSince = { t: t, key: k };
      var E = R.bareSince, home = !!R.loc || LVS.Where.home(R);      // (in a real place they dress where they stand)
      if (R.talk) return;
      var busyMe = R.ctl || R.convo || R.gest;
      if (home) {
        if (busyMe) return;                                      // home: get dressed
        if (t - E.t < 3 && !E.said) return;
        if (E.gaveUp) { if (t > (E.retryAt || 0)) { E.gaveUp = false; E.fails = 0; } return; }      // now and then: try again
        var ok = !!(pp.redress && pp.redress(R));
        if (ok && exposedOf(R)) ok = false;                     // "dressed", but still bare: that didn't work
        if (ok) {
          if (B && B.note) B.note("dress", R.name + " got dressed at home", R.x, R.z, { r: 10, by: R });
          R.bareSince = null; R.goHome = false; dropGoal(R);
          if (!asleep(R)) try { pp.begin(R, pp.wanted(R, pp.hourNow()), false); } catch (e) {}
        } else if ((E.fails = (E.fails || 0) + 1) >= 3) {
          /* nothing to put on fits this body: they wrap up as best they can and stay in, trying
             again now and then — in the body they live in (a swap stays a swap). Never back out
             into the street bare. */
          E.gaveUp = true; E.retryAt = t + 90; R.goHome = false; dropGoal(R);
          if (R.undressed && pp.dress) pp.dress(R);
          if (window.console) console.warn("Couldn't dress " + R.name + " (no outfit fits this body)");
          if (!asleep(R)) try { pp.begin(R, "tv", false); } catch (e) {}
        }
        return;
      }
      if (asleep(R)) return;
      if (!E.said && !busyMe) {                                   // out in the street: they notice
        E.said = true; E.t = t;
        var bold = bravery(R) > 0.85 && R.role !== "kid", line = pick(R.role === "kid" ? EMB.kid : k === "undies" ? EMB.undies : bold ? EMB.bold : EMB.shy);
        R.goHome = true;
        if (R.brain && R.role !== "kid") {                // their first goal now
          var g = R.brain.goals = R.brain.goals || [];
          if (g[0] !== DRESS_GOAL) g.unshift(DRESS_GOAL);
        }
        try { pp.begin(R, "tv", false); } catch (e) {}
        if (B && B.on && B.on() && R.brain && !KIDS.hasKidRole(R) && t - lastAI > 15) {        // 🛡 a child: scripted, never sent to the AI (js/00c-children.js)
          lastAI = t; R.reactAI = t;
          B.react(R, "You suddenly realise you're out here " + (k === "naked" ? "completely naked, without a stitch of clothing" : "in only your underwear") +
            ", and people can see you. You're heading home to get dressed. Say or do whatever you really would.").then(function (o) {
            if (!R.root || R.played) return;
            if (o.move && LVS.Gestures) LVS.Gestures.play(R, o.move, { with: o.with || undefined });
            if (o.say) { LVS.Talk.show(R, o.say); if (LVS.Talk.heard) LVS.Talk.heard(R, o.say); if (!(LVS.Talk._convo && LVS.Talk._convo())) B.speak(R, o.say, o.voice).catch(function () {}); }
            if (o.action === "run_away" && LVS.Fight && LVS.Fight.flee) LVS.Fight.flee(R);
          }, function () { LVS.Talk.shout(R, line); });
        } else LVS.Talk.shout(R, line);
        if (LVS.Gestures) LVS.Gestures.play(R, bold ? "shrug" : "cross_arms");
        if (B && B.note && !KIDS.hasKidRole(R) /* 🛡 never told about a child undressed */) B.note("sight", R.name + " was out in the street " + (k === "naked" ? "with no clothes on" : "in only underwear"), R.x, R.z, { r: 18, by: R, bare: true });
      }
      witnessBare(R, k, t);
    });
  }

  function tick() {
    if (!st || st.appMode !== "game") return;
    var pp = P(); if (!pp || !pp.ready || !pp.ready()) return;
    selfAware(now());
    var aiOn0 = LVS.Brain && LVS.Brain.on && LVS.Brain.on();
    if (st.instructor || st.away) return;          // 🎓 unseen, 🎬 away in a studio (js/01d-studioplace.js): there's no you to react to
    if (LVS.Sight) LVS.Sight.tick();                // 👁 people who turned or walked over go back to their day
    var key = spectacle();
    if (!key) { if (!greet(now(), aiOn0) && aiOn0) glance(now()); return; }
    var L = LINES[key], p = st.player, t = now(), shouted = 0;
    // 👁 what can be heard as well as seen: sirens and shouting, a roaring engine (metres)
    var SG = sight(), loud = key === "chase" ? 16 : key === "speed" ? 12 : 0, so = loud ? { loud: loud } : null;
    // brained residents remember it, and pass it on (js/06k-brain.js)
    var kidBare = (KIDS.hasKidRole(p.resident) || KIDS.playerIsChild(st)) && (key === "naked" || key === "undies");   // 🛡 you play a child undressed: nobody is told (js/00c-children.js)
    if (LVS.Brain && LVS.Brain.note && !kidBare && !(lastNote[key] > t - 20)) {
      lastNote[key] = t;
      LVS.Brain.note("sight", L.news.replace("{car}", (p.inVehicle && p.inVehicle.desc) || "car"), p.x, p.z, { r: 18, target: "player", bare: bareKey(key), loud: loud });
    }
    // residents: the closest first
    var near = pp.near().filter(function (R) {
      if (!R.root || R.ctl || R.bathing || R.talk || R.studioAway || (R.lie && R.state === "stay")) return false;
      if ((R.act === "sleep" || R.act === "nap") && R.state !== "walk") return false;
      var d = Math.hypot(R.x - p.x, R.z - p.z);
      if (R.reactT && R.reactT[key] > t - 45) return false;
      if (SG) {
        // 👁 in front of them, in range for the light, no wall between (or heard): they glance, then react
        if (d > 26) return false;
        var s = SG.notice(R, "p:" + key, "player", t, so);
        if (!s) return false;
        R._rd = d; R._rs = s;
        return true;
      }
      if (d > (key === "speed" ? 9 : 13) || !together(R, "player")) return false;
      R._rd = d; R._rs = null;
      return true;
    }).sort(function (a, b) { return a._rd - b._rd; });
    var aiOn = LVS.Brain && LVS.Brain.on && LVS.Brain.on() && !kidBare;   // a child undressed: scripted only, never sent to the AI
    near.slice(0, 3).forEach(function (R) {
      if (t - lastShout < 1.3 || shouted >= 1) return;
      (R.reactT = R.reactT || {})[key] = t;
      if (R.convo) R.convo = null;                        // a chat in progress stops
      // 🛡 a child who sees someone undressed: scripted only, never sent to the AI
      if (aiOn && R.brain && (!bareKey(key) || KIDS.aiMayReactToBare(kidObs(R))) && t - lastAI > 15 && !(R.reactAI > t - 60) && R._rd < 11) { aiReact(R, key); shouted++; lastShout = t; return; }
      var w = residentLine(R, L);
      LVS.Talk.shout(R, w.text);
      faceFor(R, key, w);
      if (LVS.Gestures && !w.flee) LVS.Gestures.play(R, pick(GEST[key] || ["point"]));
      act(R, w, key);
      shouted++; lastShout = t;
    });
    // passers-by
    if (LVS.Minds && LVS.Minds.react) (st.peds || []).forEach(function (q) {
      if (q.off || !q.mind || q.kind !== "walk" || q.studioAway) return;
      var d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d > (SG ? 26 : 11) || (q.reactT && q.reactT[key] > t - 30)) return;
      if (SG && !SG.notice(q, "p:" + key, "player", t, so)) return;
      (q.reactT = q.reactT || {})[key] = t;
      var cop = (q.role || "adult") === "police", line = cop ? "👮 " + pick(L.police) : pick(L.ped), fl = !cop && Math.random() < L.flee;
      LVS.Minds.react(q, line, fl, L.memo);
      pedFace(q, line, key, fl);
      if (cop && L.cop) { st.wanted = Math.max(st.wanted || 0, 1); st.wantedTimer = 0; }
    });
  }

  function init(state) {
    if (st) return; st = state;
    if (LVS.Sight) LVS.Sight.init(state);
    timer = setInterval(function () { try { tick(); } catch (e) { if (window.console) console.warn("React:", e.message); } }, 400);
  }
  return { init: init, spectacle: spectacle, tick: tick, exposedOf: exposedOf, selfAware: selfAware, witnessBare: function (S, k) { witnessBare(S, k, now()); }, greet: greet, LINES: LINES, HELLO: HELLO };
})();
