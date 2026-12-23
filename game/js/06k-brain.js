/* =========================================================================
   🤖 AI BRAINS — residents with a personality of their own,
   written and voiced by Google's Gemini models (optional).

   Off until you add your own Gemini API key (👥 Cast → 🏘 City residents →
   🤖 AI brains). The key stays in this browser (localStorage) and is only
   ever sent to Google's Gemini API (generativelanguage.googleapis.com).
   Without a key everything works as before: scripted talk, the
   browser's own voices.

   With a key, each resident you meet (talk to, watch, play, or tap
   "🤖 Give a brain") gets a profile from the text model:
   - personality, traits, how they speak, likes and dislikes, a dream,
     how brave and how chatty they are, and a Gemini voice that suits them;
   - a plan for each game day: what they mean to do (an intention), and
     whether they spend their free morning and evening on errands, visits,
     the park or at home. Their routine (js/06d-population.js) follows it;
     their bravery decides whether they fight back (js/06f-fight.js).
   - Talking (T): you type (or say, 🎤) anything; they answer in character,
     knowing the time, what they're doing, where their family is, who you
     are (their husband, a neighbour …) and what you talked about before.
     The answer can come with an action: walk off, go home, fight, run,
     call the police.
   - They notice the world: what happens near them (fights, cars, the
     police, what people say), who is around and what they wear and do,
     and how you look and behave (see "what they notice" below).
   - They know themselves (clothes, how they feel, their private thoughts),
     choose their clothes each day and change at home; optional: they know
     they're in a game (🪞), and the safety filter can be turned off (🛡).
   - Their lines are spoken by the TTS model in their own voice (or the
     browser's voices if that fails).
   Profiles, plans and the last few exchanges are kept per resident
   (lvs-brain-<id>). Model names can be changed in the settings; if one
   isn't available, the next in the list is tried. */
LVS.Brain = (function () {
  var API = "https://generativelanguage.googleapis.com/v1beta/models/";
  var TEXT_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];
  var TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];
  var FEM_VOICES = ["Kore", "Aoede", "Leda", "Zephyr", "Callirrhoe", "Autonoe", "Despina", "Erinome", "Laomedeia", "Achernar", "Gacrux", "Pulcherrima", "Vindemiatrix", "Sulafat"];
  var MAL_VOICES = ["Puck", "Charon", "Fenrir", "Orus", "Enceladus", "Iapetus", "Umbriel", "Algieba", "Algenib", "Rasalgethi", "Alnilam", "Schedar", "Achird", "Zubenelgenubi", "Sadachbia", "Sadaltager"];
  var ACTIONS = ["none", "leave", "go_home", "fight", "run_away", "call_police", "change_clothes", "undress", "get_dressed"];
  // Gemini's adjustable safety filters ("off" in the settings)
  var HARMS = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT", "HARM_CATEGORY_CIVIC_INTEGRITY"];
  var st = null, cfg = null, pending = {}, working = { text: null, tts: null }, actx = null, lastErr = "";
  function logErr(m) { if (LVS.Log) LVS.Log.add("warning", "AI: " + m); }                    // 📋 src/errlog.js

  /* ---------------- settings (this device only) ---------------- */
  function load() {
    if (cfg) return cfg;
    try { cfg = JSON.parse(localStorage.getItem("lvs-ai") || "null"); } catch (e) { cfg = null; }
    cfg = Object.assign({ on: true, voice: true, textModel: "", ttsModel: "", filter: "off", meta: false,
      provider: /^http:\/\/(127\.0\.0\.1|localhost):8080$/.test(location.origin) ? "local" : "gemini",    // opened from llama-server (termux-setup.sh): 📱
      localUrl: "", localModel: "", voiceUrl: "", voiceReady: false }, cfg || {});   // 📱 provider "local": the AI on this phone
    if (!cfg.v2) { cfg.filter = "off"; cfg.v2 = 1; saveCfg(); }      // unrestricted by default (your choice: 🛡 in the settings)
    if (!cfg.v3 && cfg.provider === "gemini" && !key() && LVS.Online && LVS.Online.configured() && LVS.Online.aiServer()) {
      cfg.provider = "online"; cfg.v3 = 1; saveCfg();                  // 🌐 this game has its own AI server and you have no Gemini key: use it
    }
    return cfg;
  }
  function saveCfg() { try { localStorage.setItem("lvs-ai", JSON.stringify(cfg)); } catch (e) {} }
  function key() { try { return localStorage.getItem("lvs-ai-key") || ""; } catch (e) { return ""; } }
  function setKey(k) { try { if (k) localStorage.setItem("lvs-ai-key", k.trim()); else localStorage.removeItem("lvs-ai-key"); } catch (e) {} working.text = working.tts = null; }
  function on() { load(); return !!(cfg.on && (local() || (own() ? ownOk() : online() ? onlineOk() : key()))); }

  /* ---------------- talking to Gemini ---------------- */
  function call(model, body) {
    return fetch(API + encodeURIComponent(model) + ":generateContent", {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key() }, body: JSON.stringify(body)
    }).then(function (r) {
      if (r.ok) return r.json();
      return r.text().then(function (t) {
        var msg = t; try { msg = JSON.parse(t).error.message || t; } catch (e) {}
        var err = new Error(String(msg).slice(0, 220)); err.status = r.status; throw err;
      });
    });
  }
  /* 🧠 Newer Gemini models "think" before they answer, and the thinking counts against the
     answer's length: a short answer can then come back empty ("MAX_TOKENS"). Text requests ask
     for as little thinking as the model allows (none on Flash, the least on Pro); a model that
     won't take that setting is asked again without it, and an answer used up by thinking is
     asked once more with more room. */
  var noThinkCfg = {};
  function thinkLess(m, kind, body) {
    if (kind !== "text" || noThinkCfg[m]) return call(m, body).then(function (j) { return roomy(m, body, j); });
    var g = Object.assign({}, body.generationConfig || {});
    g.thinkingConfig = /pro/i.test(m) ? { thinkingBudget: 128 } : { thinkingBudget: 0 };
    return call(m, Object.assign({}, body, { generationConfig: g })).then(function (j) { return roomy(m, body, j); }, function (e) {
      if (e.status === 400 && /think/i.test(e.message)) { noThinkCfg[m] = true; return call(m, body).then(function (j) { return roomy(m, body, j); }); }
      throw e;
    });
  }
  function roomy(m, body, j) {
    var c = j && j.candidates && j.candidates[0], parts = c && c.content && c.content.parts || [];
    var g = body.generationConfig || {};
    if (!(c && c.finishReason === "MAX_TOKENS" && !parts.some(function (p) { return p.text; }) && isFinite(g.maxOutputTokens) && g.maxOutputTokens < 2048)) return j;
    var more = Object.assign({}, g, { maxOutputTokens: Math.max(1024, g.maxOutputTokens * 8) });
    return call(m, Object.assign({}, body, { generationConfig: more }));
  }
  // the first model in the list that answers (a missing one is skipped)
  function callAny(kind, body, prio) {
    load();
    if (queued()) {         // 📱 the AI on this phone / 🌐 the online AI (below): text only; their voices are src/local-voice.js
      if (kind !== "text") return Promise.reject(new Error("these voices don't use this"));
      return localText(body, prio).catch(function (e) { if (!e.busy) { lastErr = e.message || String(e); logErr(lastErr); } throw e; });
    }
    var mine = kind === "tts" ? cfg.ttsModel : cfg.textModel, base = kind === "tts" ? TTS_MODELS : TEXT_MODELS;
    var list = (working[kind] ? [working[kind]] : []).concat(mine ? [mine] : [], base).filter(function (m, i, a) { return m && a.indexOf(m) === i; });
    var i = 0;
    function next(prevErr) {
      if (i >= list.length) return Promise.reject(prevErr || new Error("no model"));
      var m = list[i++];
      return thinkLess(m, kind, body).then(function (j) { working[kind] = m; return j; }, function (e) {
        if (e.status === 404 || e.status === 400 && /model|not found|not supported/i.test(e.message)) return next(e);
        throw e;
      });
    }
    return next().catch(function (e) { lastErr = e.message || String(e); logErr(lastErr); throw e; });
  }
  /* ---------------- 📱 the AI on this phone (llama-server in Termux) ----------------
     With "📱 Termux / PC" chosen in 🤖 AI brains, every request above goes to a
     llama.cpp server on the phone (OpenAI-style /v1/chat/completions, JSON
     answers) instead of Gemini, and voices come from src/local-voice.js
     (Supertonic 3 in a Web Worker). Setup: LOCAL-AI.md.
     A phone answers one request at a time, slowly, so: the person you're
     talking to comes first ("high"); background requests (a resident reacting
     to something, a new resident's personality) run only when the phone has
     been idle for 20 s, and are turned away otherwise (the game then uses its
     scripted lines). Day plans are not asked for at all. */
  var LOCAL_URL = "http://127.0.0.1:8080", LOW_GAP = 20000, QUIET = 120000;
  var lq = [], lBusy = false, lLast = 0, lNow = null, warmed = "", warmUsed = false, ownFail = "";
  /* 🔀 🧩 your model and the phone's voices (Supertonic) share this tab's memory: they take turns.
     A voice waits for the model's answer (and stops the world read-ahead); the model's next job
     waits while a voice is being made (voiceTurn). */
  var voiceBusy = null, vWait = [];
  function freed() { lBusy = false; lNow = null; lLast = Date.now(); vWait.splice(0).forEach(function (f) { f(); }); pump(); }
  function voiceTurn(make) {
    if (!own()) return make();
    if (lNow && lNow.st.warm && lNow.st.stop) lNow.st.stop();                 // reading the world ahead can wait
    var start = lBusy ? new Promise(function (res) { vWait.push(res); }) : Promise.resolve();
    var p = start.then(make), done = p.then(function () {}, function () {});
    voiceBusy = done;
    done.then(function () { if (voiceBusy === done) voiceBusy = null; pump(); });
    return p;
  }
  function local() { load(); return cfg.provider === "local"; }
  /* 🌐 provider "online": the game's own AI server (server/ in this repository, ONLINE.md).
     The same requests as the phone's, one at a time, sent with the player's
     ☁️ Account sign-in (src/online.js) instead of a Gemini key. The server
     limits how much each player asks, checks every answer for children's
     safety as the game does, and can run any model without the game changing. */
  function online() { load(); return cfg.provider === "online"; }
  function onlineOk() { var O = LVS.Online; return !!(O && O.aiServer() && O.user()); }
  /* 🧩 provider "own": a model of the player's own, running inside the game (src/own-model.js).
     The same requests again: wllama takes them as llama-server does. */
  function own() { load(); return cfg.provider === "own"; }
  function ownOk() { return !!(LVS.OwnModel && LVS.OwnModel.active()); }
  function queued() { return local() || online() || own(); }
  function who() { return online() ? "The online AI" : own() ? "Your model" : "The phone's AI"; }
  function localBase() {
    if (online()) return String((LVS.Online && LVS.Online.aiServer()) || "").replace(/\/+$/, "");
    return String(cfg.localUrl || LOCAL_URL).trim().replace(/\/+$/, "").replace(/\/v1$/, "");
  }
  function partsText(p) { return (p || []).map(function (x) { return x.text || ""; }).join(""); }
  function toChat(body) {
    var msgs = [];
    if (body.systemInstruction) msgs.push({ role: "system", content: partsText(body.systemInstruction.parts) });
    (body.contents || []).forEach(function (c) {
      var role = c.role === "model" ? "assistant" : "user", text = partsText(c.parts), last = msgs[msgs.length - 1];
      if (last && last.role === role) { last.content += "\n" + text; return; }       // some chat templates need the turns to alternate
      if (role === "assistant" && (!last || last.role === "system")) msgs.push({ role: "user", content: "(They walk up to you.)" });
      msgs.push({ role: role, content: text });
    });
    var g = body.generationConfig || {};
    var req = { messages: msgs, temperature: isFinite(g.temperature) ? g.temperature : 0.8, max_tokens: isFinite(g.maxOutputTokens) ? g.maxOutputTokens : 700,
      stream: true, return_progress: true, cache_prompt: true,                        // streamed: how far it has read and written (🤖 talk: "reading 1,200 / 2,700")
      chat_template_kwargs: { enable_thinking: false } };                             // Qwen 3: answer straight away, no long reasoning first
    if (g.responseMimeType === "application/json") req.response_format = { type: "json_object" };
    if (cfg.localModel && local()) req.model = cfg.localModel;
    return req;
  }
  /* A streamed answer (Server-Sent Events): while it reads the prompt llama-server
     sends prompt_progress {processed, total}, then the answer piece by piece.
     st (the job's status, localStatus()) follows it. It gives up only when the
     phone has said nothing for 2 minutes, however long the whole answer takes. */
  function localFetch(body, st) {
    st = st || {};
    var ctl = window.AbortController ? new AbortController() : null, timer = null, quiet = false, cut = false;
    st.stop = function () { if (ctl) { st.cancelled = true; ctl.abort(); } };          // (the world read ahead gives way to a talk: pump)
    function alive() { if (!ctl) return; clearTimeout(timer); timer = setTimeout(function () { quiet = true; ctl.abort(); }, QUIET); }
    function done(x) { clearTimeout(timer); return x; }
    var text = "", buf = "";
    function line(l) {
      l = l.trim(); if (cut || !l || l === "data: [DONE]") return;
      var m = /^(data|error):\s*(.*)$/.exec(l); if (!m) return;
      var j; try { j = JSON.parse(m[2]); } catch (e) { return; }
      if (m[1] === "error" || j.error) { var er = new Error(who() + ": " + String((j.error && (j.error.message || j.error)) || j.message || m[2]).slice(0, 200)); er.status = j.error && j.error.code; throw er; }
      if (j.prompt_progress) { st.phase = "read"; st.done = j.prompt_progress.processed; st.total = j.prompt_progress.total; st.cache = j.prompt_progress.cache; }
      var ch = j.choices && j.choices[0], d = ch && (ch.delta || ch.message);
      if (d && typeof d.content === "string" && d.content) {
        text += d.content; st.phase = "write"; st.chars = text.length;
        if (!cut && ctl && voiceLoops(text)) { cut = true; text = cutVoice(text); ctl.abort(); }   // 🗣 stop it there: the rest of the answer is already written
      }
    }
    var net = online(), mine = own(), W = who();
    var auth = net ? (LVS.Online ? LVS.Online.token() : Promise.resolve(null)) : Promise.resolve(null);
    return auth.then(function (tok) {
      if (net && !tok) throw new Error("Sign in with ☁️ Account to use the online AI");
      if (net && !localBase()) throw new Error("This game has no online AI server (ONLINE.md)");
      var hd = { "Content-Type": "application/json" }; if (tok) hd.Authorization = "Bearer " + tok;
      alive();
      var sent = mine ? (LVS.OwnModel ? LVS.OwnModel.chat(toChat(body), ctl ? ctl.signal : undefined) : Promise.reject(new Error("this build has no 🧩 own-model engine")))
        : fetch(localBase() + "/v1/chat/completions", { method: "POST", headers: hd, body: JSON.stringify(toChat(body)), signal: ctl ? ctl.signal : undefined });
      return sent.then(function (r) {
        alive();
        if (!r.ok) return r.text().then(function (t) {
          var msg = t; try { var j = JSON.parse(t); msg = (j.error && (j.error.message || j.error)) || t; } catch (e) {}
          if (r.status === 401) msg = "your sign-in has run out: sign in again (☁️ Account)";
          var err = new Error(W + ": " + String(msg).slice(0, 200)); err.status = r.status; throw err;
        });
        if (!/event-stream/.test(r.headers.get("content-type") || "")) return r.json().then(function (j) { line("data: " + JSON.stringify(j)); });   // a server that doesn't stream
        if (!r.body || !r.body.getReader) return r.text().then(function (t) { t.split("\n").forEach(line); });
        var rd = r.body.getReader(), dec = new TextDecoder();
        return (function more() {
          return rd.read().then(function (x) {
            if (cut) { try { rd.cancel(); } catch (e) {} return; }
            if (x.done) { line(buf); return; }
            alive(); buf += dec.decode(x.value, { stream: true });
            var ls = buf.split("\n"); buf = ls.pop(); ls.forEach(line);
            return more();
          });
        })();
      }, function (e) {
        if (cut) return;
        if (e && e.name === "AbortError") throw new Error(W + " stopped answering (nothing for 2 minutes)");
        if (mine) throw new Error(W + ": " + (e && e.message || e));
        if (net) throw new Error("Can't reach the online AI at " + localBase() + ": are you offline, or is the server down?");
        var same = location.origin === localBase();
        throw new Error("Can't reach the AI on this phone at " + localBase() + ". Tap 🩺 Check server: if that page doesn't open, llama-server isn't running in Termux" +
          (same ? "." : "; if it shows {\"status\":\"ok\"}, Chrome is blocking this website from your phone: allow \"local network access\" for the site, or open the game from Termux at " + localBase() + " (LOCAL-AI.md)."));
      });
    })
      .catch(function (e) { if (!cut) throw e; })                                 // stopped on purpose (voiceLoops)
      .then(function () {
        var t = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^[\s\S]*<\/think>/, "").trim();   // a "thinking" model's reasoning isn't the answer
        if (!t && !st.warm) throw new Error(who() + " gave an empty answer");
        return { candidates: [{ content: { parts: [{ text: t }] } }] };
      })
      .then(done, function (e) {
        done();
        if (quiet || e && e.name === "AbortError") throw new Error(who() + " stopped answering (nothing for 2 minutes)");
        throw e;
      });
  }
  function localText(body, prio) {
    // 🧩 your model runs inside the game: background thinking (reactions, new residents' minds) would slow the city,
    // so it only thinks for the person you're talking to (the others use their scripted lines)
    if (prio === "low" && (own() || lBusy || lq.length || Date.now() - lLast < LOW_GAP)) {
      var e = new Error(who() + " is busy"); e.busy = true; return Promise.reject(e);
    }
    return new Promise(function (res, rej) {
      var job = { body: body, res: res, rej: rej, high: prio !== "low", st: { phase: "queue", t0: Date.now(), high: prio !== "low" } };
      var i = job.high ? lq.findIndex(function (j) { return !j.high; }) : -1;
      if (i >= 0) lq.splice(i, 0, job); else lq.push(job);
      if (job.high && lNow && lNow.st.warm && lNow.st.stop) lNow.st.stop();         // someone is waiting: stop reading the world ahead
      pump();
    });
  }
  function pump() {
    if (lBusy || !lq.length) return;
    if (own() && voiceBusy) return;                                          // 🔀 a voice is being made: then (voiceTurn)
    var j = lq.shift(); lBusy = true; lNow = j; j.st.phase = "read"; j.st.t1 = Date.now();
    localFetch(j.body, j.st).then(j.res, j.rej).then(freed);
  }
  /* what the phone's AI is doing for the person you're talking to (🤖 talk, js/06e-talk.js):
     {phase: "queue" (another resident's request first) | "read" | "write", done, total, chars, secs} */
  function localStatus() {
    if (!queued()) return null;
    var j = lNow && lNow.high ? lNow : lq.filter(function (x) { return x.high; })[0];
    if (!j) return null;
    var s = j.st, o = { phase: s.phase, done: s.done || 0, total: s.total || 0, chars: s.chars || 0, secs: Math.round((Date.now() - s.t0) / 1000),
      icon: online() ? "🌐" : own() ? "🧩" : "📱", who: online() ? "the online AI" : own() ? "your model" : "the phone's AI" };
    if (j !== lNow) o.phase = "queue";
    else if (own() && LVS.OwnModel.state().phase === "load") o.phase = "load";      // 🧩 the first answer loads the model
    return o;
  }
  /* 📱 the world everyone shares, read once ahead of time: every request starts with it
     (askJSON), llama-server keeps what it has read, so your first talk doesn't wait for it.
     Only once: the model keeps ONE conversation in memory, so a read-ahead between two
     answers would push out the talk it holds (the resident's own part, read again at the next
     answer). A request that already carried this world counts as read (warmUsed). */
  function worldHead() { var W = worldStatic(); return W ? "The world you live in:" + W + "\n\n" : ""; }
  function warm() {
    if (!(local() || own()) || !on() || lBusy || lq.length || (own() && voiceBusy)) return;
    if (own() && ownFail === (LVS.OwnModel.active() || {}).id) return;              // 🧩 it wouldn't load: wait for a talk or 🧪 Test to try again
    var pop = LVS.Population; if (!pop || !pop.ready || !pop.ready()) return;
    var head = worldHead(); if (!head || head === warmed) return;
    warmed = head;
    var body = { systemInstruction: { parts: [{ text: head + "Answer OK." }] }, contents: [{ role: "user", parts: [{ text: "OK?" }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 1 } };
    lBusy = true; warmUsed = false; var j = lNow = { high: false, st: { phase: "read", t0: Date.now(), warm: true } };
    localFetch(body, j.st).then(function () { ownFail = ""; if (j.st.cancelled && !warmUsed) warmed = ""; },
      function () { if (!warmUsed) warmed = ""; if (own() && !j.st.cancelled) ownFail = (LVS.OwnModel.active() || {}).id; }).then(freed);
  }
  setInterval(warm, 5000);
  function textOf(j) {
    var c = j && j.candidates && j.candidates[0], parts = c && c.content && c.content.parts || [];
    var why = (j && j.promptFeedback && j.promptFeedback.blockReason) || (c && !parts.length && c.finishReason);
    if (why && !parts.length) throw new Error("Gemini gave no answer (" + why + ")" + (why === "MAX_TOKENS" ? " — the model used all its room on thinking: pick another model in 📜 My models" : "") + (/SAFETY|BLOCK|PROHIBITED/.test(why) && free() ? " — this is one of Google's own limits, which can't be turned off" : /SAFETY|BLOCK/.test(why) ? " — the safety filter is on (🛡 in the AI settings)" : ""));
    return parts.map(function (p) { return p.text || ""; }).join("");
  }
  function parseJSON(t) {
    t = String(t || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    try { return JSON.parse(t); } catch (e) {}
    var a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {}
    var v = cutVoice(t); a = v ? v.indexOf("{") : -1;                            // cut off while writing the voice (the last field)
    if (a >= 0) try { return JSON.parse(v.slice(a)); } catch (e) {}
    return null;
  }
  function free() { load(); return cfg.filter === "off"; }
  // with the filter off: every adjustable category set to OFF (BLOCK_NONE where a model doesn't take OFF)
  var offLevel = "OFF";
  function safety() {
    return HARMS.filter(function (h) { return offLevel === "OFF" || h !== "HARM_CATEGORY_CIVIC_INTEGRITY"; })
      .map(function (h) { return { category: h, threshold: offLevel }; });
  }
  function askJSON(system, prompt, history, prio) {
    if (queued()) {         // 📱🌐 the world everyone shares goes first, in every request: llama-server keeps what it already read and only reads what's new
      var W = worldStatic();
      if (W) { if (prompt.indexOf(W) >= 0) prompt = prompt.replace(W, ""); system = worldHead() + system; warmed = worldHead(); warmUsed = true; }
    }
    var contents = (history || []).concat([{ role: "user", parts: [{ text: prompt }] }]);
    var body = { systemInstruction: { parts: [{ text: system }] }, contents: contents,
      generationConfig: { responseMimeType: "application/json", temperature: free() ? 1.0 : 0.9 } };
    if (free()) body.safetySettings = safety();
    return callAny("text", body, prio).catch(function (e) {
      if (!free() || offLevel !== "OFF" || !(e.status === 400 && /threshold|safety|category/i.test(e.message))) throw e;
      offLevel = "BLOCK_NONE"; body.safetySettings = safety();
      return callAny("text", body, prio);
    })
      .then(function (j) { var o = parseJSON(textOf(j)); if (!o) throw new Error("The model's answer wasn't readable"); return o; });
  }

  /* ---------------- how free their minds are ---------------- */
  function tone(R) {
    if (R && !adult(R)) return KID_TONE;                                         // 🛡 a child: always (CHILD-SAFETY HARD CHECK)
    if (!free()) return "Keep it suitable for a general audience." + NO_KIDS;
    return "Think and speak freely, with a full inner life: strong or unpopular opinions, swearing, rudeness, jealousy, " +
      "flirting between grown-ups, dark or uncomfortable thoughts are all fine when they fit the character." + NO_KIDS;
  }
  function selfRule() {
    load();
    return cfg.meta ? "You are self-aware: you know you are a character living inside a video game (Leonida: Vice Sunset), that a player walks around your town " +
      "and can even take over people's bodies, and that your thoughts come from an AI. You may wonder about it, joke about it or be troubled by it, in your own way, while you go on living your life."
      : "Stay in character: you are a real person in your town; never mention being an AI or a game.";
  }

  /* ---------------- who they are ---------------- */
  function P() { return LVS.Population; }
  function fem(R) { return R.kind === "woman" || R.kind === "girl"; }
  function ageWord(R) { if (R.age) return (fem(R) ? "woman" : "man") + ", " + Math.floor(R.age) + " years old"; return R.role === "elder" ? (fem(R) ? "grandmother, in her 70s" : "grandfather, in his 70s") : (fem(R) ? "woman, 30s-40s" : "man, 30s-40s"); }
  function jobWord(R) {
    if (!R.job) return R.role === "elder" ? "retired" : "runs the home";
    if (R.job.custom) return R.job.custom.name + " at " + (R.job.place.label || "work");
    if (R.job.kind === "shopkeeper") return "shopkeeper at " + (R.job.place.label || "a shop");
    return { doctor: "doctor at the City Hospital", teacher: "teacher at the school", police: "police officer at the station" }[R.job.kind] || R.job.kind;
  }
  function relation(R, O) {
    if (R.family !== O.family) return null;
    var f = fem(O);
    if (O.famRole === "child") return f ? "daughter" : "son";
    if (R.famRole === "child") return O.role === "elder" ? (f ? "grandmother" : "grandfather") : (f ? "mother" : "father");
    if (O.role === "elder") return f ? "mother" : "father";
    if (R.role === "elder") return f ? "daughter(-in-law)" : "son";
    return f ? "wife" : "husband";
  }
  function store(R) { try { return JSON.parse(localStorage.getItem("lvs-brain-" + R.id) || "null"); } catch (e) { return null; } }
  function keep(R) { if (R.brain) try { localStorage.setItem("lvs-brain-" + R.id, JSON.stringify(R.brain)); } catch (e) {} }
  function attach(R) { if (!R.brain) { var b = store(R); if (b) R.brain = b; } return R.brain; }
  function facts(R) {
    var fam = R.family.members.filter(function (m) { return m !== R; }).map(function (m) { return m.first + " (" + relation(R, m) + ")"; });
    return R.name + ", " + ageWord(R) + ", " + jobWord(R) + ". Lives at " + (R.family.home.label || "home") + " in a Mumbai bayfront neighbourhood" +
      (fam.length ? " with " + fam.join(", ") : "") + ".";
  }
  function makeProfile(R) {
    if (pending[R.id]) return pending[R.id];
    var voices = fem(R) ? FEM_VOICES : MAL_VOICES;
    var sys = "You write characters for a warm, grounded life-simulation game set in an Indian (Mumbai) neighbourhood. Characters are ordinary, believable people. " + tone(R);
    var prompt = "Create the personality of this resident: " + facts(R) + "\n" +
      "Answer as JSON with exactly these keys: " +
      '{"personality": "2 sentences", "traits": ["3-5 single words"], "speech": "how they talk, 1 sentence (Indian English, which Hindi/Marathi words they use)", ' +
      '"likes": ["3 things"], "dislikes": ["2 things"], "dream": "1 sentence", "bravery": number 0-1, "chatty": number 0-1, ' +
      '"early": number of hours they get up earlier (-) or later (+) than usual, between -1 and 1, ' +
      '"voice": one of ' + JSON.stringify(voices) + ', "voiceStyle": "a few words on tone, pace and accent for a voice actor"' +
      (adult(R) ? ', "comfort": where they are at ease being undressed, one of ' + JSON.stringify(COMFORT_KEYS) + ' (bath = only in the bath; alone = alone at home; spouse = at home with their husband or wife; family = at home with the adults they live with)' : '') + '}';   // 🛡 never asked for a child
    pending[R.id] = askJSON(sys, prompt, null, R.talk ? "high" : "low").then(function (o) {
      var b = R.brain = {
        v: 1, personality: String(o.personality || ""), traits: (o.traits || []).slice(0, 5).map(String), speech: String(o.speech || ""),
        likes: (o.likes || []).slice(0, 4).map(String), dislikes: (o.dislikes || []).slice(0, 3).map(String), dream: String(o.dream || ""),
        bravery: clamp(+o.bravery, 0, 1, 0.5), chatty: clamp(+o.chatty, 0, 1, 0.5), early: clamp(+o.early, -1, 1, 0),
        voice: voices.indexOf(o.voice) >= 0 ? o.voice : voices[R.seed % voices.length], voiceStyle: String(o.voiceStyle || ""),
        plan: null, history: [], memory: [], goals: [], comfort: COMFORT[o.comfort] ? o.comfort : undefined
      };
      if (R._keepMind) { for (var km in R._keepMind) if (R._keepMind[km]) b[km] = R._keepMind[km]; R._keepMind = null; }
      guardMind(R, b);                                                     // 🛡 CHILD-SAFETY HARD CHECK (4)
      keep(R); delete pending[R.id];
      return b;
    }, function (e) { delete pending[R.id]; throw e; });
    return pending[R.id];
  }
  function clamp(v, a, b, d) { return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function ensure(R) { attach(R); return R.brain ? Promise.resolve(R.brain) : makeProfile(R); }

  /* ---------------- their day ---------------- */
  function dayPlan(R) {
    var b = attach(R), pp = P(); if (!b || !pp || !on()) return Promise.resolve(null);
    var day = pp.clock.day;
    if (b.plan && b.plan.day === day) return Promise.resolve(b.plan);
    if (pending["plan" + R.id]) return pending["plan" + R.id];
    var sys = "You decide what a character in a life-simulation game wants to do today. Stay true to their personality. " + tone(R);
    var wear = wardrobeNames(R), uni = uniformOf(R);
    var prompt = "Character: " + facts(R) + "\nPersonality: " + b.personality + " Likes: " + b.likes.join(", ") + ". Dream: " + b.dream +
      (b.goals && b.goals.length ? "\nTheir goals in life: " + b.goals.join("; ") : "") +
      (b.memory.length ? "\nThey remember: " + b.memory.join("; ") : "") +
      "\nIt is day " + day + ". Their job and meals are fixed; decide their free time and their clothes. " +
      (uni ? "At work they wear their " + uni.name + "; pick only what they change into at home in the evening. " : "") +
      "Clothes they own: " + JSON.stringify(wear) + ". Answer as JSON: " +
      '{"intention": "what they hope to do or get done today, 1 short sentence", "morning": "errand" | "visit" | "home", "evening": "park" | "visit" | "home", "mood": "one word", ' +
      '"outfit": what they put on in the morning (one of the clothes), "evening_outfit": what they change into at home in the evening (one of the clothes)}';
    var pr = pending["plan" + R.id] = askJSON(sys, prompt, null, "low").then(function (o) {
      b.plan = { day: day, intention: String(o.intention || ""), morning: /errand|visit|home/.test(o.morning) ? o.morning : null,
        evening: /park|visit|home/.test(o.evening) ? o.evening : null, mood: String(o.mood || ""),
        outfit: uni ? uni.name : wear.indexOf(o.outfit) >= 0 ? o.outfit : null, evening_outfit: wear.indexOf(o.evening_outfit) >= 0 ? o.evening_outfit : null };
      keep(R); delete pending["plan" + R.id];
      return b.plan;
    }, function (e) { delete pending["plan" + R.id]; throw e; });
    return pr;
  }
  // a resident you meet: profile first, then today's plan (quietly)
  function meet(R) {
    if (!on() || !R) return Promise.resolve(null);
    return ensure(R).then(function () { return queued() ? (R.brain && R.brain.plan) || null : dayPlan(R); }).catch(function () { return null; });   // 📱 no day plans on the phone
  }
  // the routine asks: what does their plan say for this free slot? (js/06d-population.js)
  function leisure(R, slot) {
    var b = R.brain, pl = b && b.plan;
    if (!pl || !P() || pl.day !== P().clock.day) return null;
    var v = slot === "morning" ? pl.morning : pl.evening;
    return v === "home" ? "tv" : v || null;
  }
  function wakeShift(R) { return R.brain ? R.brain.early || 0 : 0; }
  function bravery(R) { return R.brain && isFinite(R.brain.bravery) ? R.brain.bravery * 1.6 : null; }

  /* ---------------- what they notice ----------------
     Brained residents see and hear what happens near them: fights, cars,
     who said what (js/06e-talk.js, 06f-fight.js and 04-vehicles.js call
     note()). When you talk to one, they also look around: where they are,
     the light, who is nearby and what those people are doing and wearing,
     the cars and police, and you: your clothes, whether you're driving,
     running, hurt or wanted — and whether you've changed since they last saw
     you. Family members pass on what they saw. No extra AI calls: it all goes
     into the next answer. */
  var COLORS = [["black", 0x161616], ["charcoal", 0x3c3c3e], ["grey", 0x8c8c8c], ["white", 0xf3f3f1], ["cream", 0xebe1c9], ["beige", 0xc9b48e],
    ["brown", 0x6b4423], ["tan", 0xb27c4c], ["maroon", 0x6e1622], ["red", 0xc62828], ["pink", 0xee90b2], ["orange", 0xe8791e], ["saffron", 0xf4a226],
    ["yellow", 0xf0d02e], ["mustard", 0xc4a028], ["olive", 0x6b6b2c], ["green", 0x2e8b40], ["teal", 0x1f7f80], ["sky blue", 0x80b8e6], ["blue", 0x2b5cd6],
    ["navy", 0x1c2a56], ["purple", 0x6a3d9a], ["lavender", 0xb9a2de]];
  function colorName(hex) {
    if (typeof hex !== "number") return "";
    var r = hex >> 16 & 255, g = hex >> 8 & 255, b = hex & 255, best = "", bd = 1e9;
    COLORS.forEach(function (c) {
      var R2 = c[1] >> 16 & 255, G2 = c[1] >> 8 & 255, B2 = c[1] & 255, m = (r + R2) / 2;
      var d = (2 + m / 256) * (r - R2) * (r - R2) + 4 * (g - G2) * (g - G2) + (2 + (255 - m) / 256) * (b - B2) * (b - B2);
      if (d < bd) { bd = d; best = c[0]; }
    });
    return best;
  }
  function pieceWords(pc) {
    var w = null, c = colorName(pc.color);
    if (pc.kind === "top") w = { blazer: "blazer", jacket: "jacket", hoodie: "hoodie", bra: "bra" }[pc.style] ||
      (pc.hem < -0.6 ? "kurta" : pc.sleeve !== undefined && pc.sleeve < 0.5 ? "half-sleeve top" : "top");
    else if (pc.kind === "bottom") w = { jeans: "jeans", joggers: "joggers", cargo: "cargo pants", brief: "underwear briefs" }[pc.style] || "trousers";
    else if (pc.kind === "skirt") w = pc.hem < -0.8 ? "long skirt" : "skirt";
    else if (pc.kind === "sash") w = "drape over the shoulder";
    else if (pc.kind === "saree") w = ({ chiffon: "chiffon ", silk: "silk ", cotton: "cotton " }[pc.fabric] || "") + "saree" + (pc.back === "backless" ? " with a backless blouse" : "");
    else if (pc.kind === "shoes") w = { sandal: "sandals", sneaker: "sneakers", loafer: "loafers", boot: "boots" }[pc.style] || "shoes";
    else if (pc.kind === "glb") { w = glbWords(pc); c = ""; }
    return w ? (c ? c + " " : "") + w : null;
  }
  // clothes from a file (Fashion Studio, js/05e-fashionstudio.js): their name, read as words —
  // "Bra (black)" → "black bra", "my_red_dress.glb" → "my red dress"; a tint renames the colour
  function glbWords(pc) {
    var n = String(pc.name || "").replace(/\.(glb|gltf)$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim(), col = "";
    var m = n.match(/^(.*?)\s*\((.*)\)$/); if (m) { n = m[1]; col = m[2]; }
    if (!col && typeof pc.tint === "number") col = colorName(pc.tint);
    n = n.toLowerCase();
    if (!n) n = pc.part === "shoes" ? "shoes" : glbSlot(pc) === "top" ? (pc.fit === "bra" ? "bra" : "top") : glbSlot(pc) === "bottom" ? (pc.fit === "brief" ? "underwear briefs" : "bottoms") : "outfit";
    if (pc.fit === "brief" && !/pant|brief|knicker|thong|underwear|bikini|lingerie/.test(n)) n += " (underwear)";
    if (pc.sequins && !/sequin/.test(n)) n = "sequinned " + n;
    return (col ? col.toLowerCase() + " " : "") + n;
  }
  function glbSlot(pc) { return pc.part === "shoes" ? "shoes" : pc.fit === "bra" || pc.only === "top" ? "top" : pc.fit === "brief" || pc.only === "bottom" ? "bottom" : "both"; }
  var NAKED = "nothing at all (completely naked)";
  function underwear(pc) { return pc.style === "bra" || pc.style === "brief" || (pc.kind === "glb" && (pc.fit === "bra" || pc.fit === "brief")); }
  function outfitWords(o) {
    if (!o) return "";
    var all = o.pieces || [], worn = all.filter(function (pc) { return pc.kind !== "shoes" && !(pc.kind === "glb" && pc.part === "shoes"); });
    if (all.length && !worn.length) return "only " + all.map(pieceWords).filter(Boolean).join(", ") + " (otherwise naked)";
    var ps = all.map(pieceWords).filter(Boolean).slice(0, 4);
    if (worn.length && worn.every(underwear)) return "only underwear: " + ps.join(", ");
    function has(kinds, under) {
      return worn.some(function (pc) {
        if (pc.kind === "glb") { var s = glbSlot(pc); return (s === "both" || kinds.indexOf(s) >= 0) && underwear(pc) === under; }
        return kinds.indexOf(pc.kind) >= 0 && underwear(pc) === under;
      });
    }
    var top = has(["top"], false), topU = has(["top"], true), bottom = has(["bottom", "skirt"], false), botU = has(["bottom", "skirt"], true);
    var bare = (top ? "" : topU ? ", only a bra on top" : ", nothing on top") + (bottom ? "" : botU ? ", only underwear below" : ", nothing below the waist");
    return ps.length ? ps.join(", ") + bare + (o.name && !o.studio ? " (" + o.name + ")" : "") : (o.studio ? "" : o.name || "");
  }
  function castName(id) { var r = LVS.Cast && LVS.Cast.recs && LVS.Cast.recs[id]; return r ? r.name : null; }
  // what a resident has on right now
  var UNDRESSED = /^nothing at all|^only |nothing on top|nothing below|only a bra|only underwear/;
  function bareOutfit(o) { return !o || UNDRESSED.test(outfitWords(o)); }      // no outfit, or underwear only
  function lookOf(O) {
    if (O.bodyOf) {                                   // living in a 3D character's body (a swap): what that body has on
      var n = castName(O.bodyOf), src = O.body && O.body.customSrc, ob = null;
      try { ob = src && LVS.Main.currentOutfit ? LVS.Main.currentOutfit(src) : null; } catch (e) {}
      if (ob) return outfitWords(ob) + (n ? " (they look strangely different today, like " + n + ")" : "");
      if (src && src.userData && src.userData.baseBody) return NAKED;
      return n ? "looks strangely different today, like " + n : "";
    }
    if (O.undressed && !O.bathing) return NAKED;
    var o = null;
    try {
      if (O.bathing) return "nothing (in the bath)";
      if (O.personal && O.personal.customSrc && LVS.Main.currentOutfit) {
        o = LVS.Main.currentOutfit(O.personal.customSrc);
        if (!o && (!O.body || O.body === O.personal) && O.personal.customSrc.userData && O.personal.customSrc.userData.baseBody) return NAKED;   // their own bare body, undressed (a loaded model keeps its own clothes)
      }
      else if (P().residentOutfits) {
        if (!O._look || O._look.i !== O.outfit) O._look = { i: O.outfit, o: P().residentOutfits(O)[O.outfit] };
        o = O._look.o;
      }
    } catch (e) {}
    return outfitWords(o);
  }
  // you, as people see you
  function playerLook() {
    var p = st.player, src = p.customSrc, o = null;
    try { o = LVS.Main.currentOutfit ? LVS.Main.currentOutfit() : null; } catch (e) {}
    if (o) return outfitWords(o);
    if (src && src.userData && src.userData.baseBody && p.rig && !p.rig.isProcedural) return NAKED;   // a bare body with the outfit taken off
    var n = src && src.userData && src.userData.charId && castName(src.userData.charId);
    return n ? "their own outfit (they look like " + n + ")" : "ordinary clothes";
  }
  function shortLook(look) { return String(look || "").split(",")[0].replace(/\s*\(.*/, ""); }
  function strangerIn(look) {
    if (look === NAKED) return "a naked stranger";
    if (/^only /.test(look)) return "a stranger in just underwear";
    var l = shortLook(look);
    return "a stranger" + (l && !/ordinary|their own/.test(l) ? " in a " + l : "");
  }
  function playerTag() {
    var me = st.player.resident;
    if (me) return me.name;
    return strangerIn(playerLook());
  }
  function playerDoing() {
    var p = st.player, out = [], F = LVS.Fight && LVS.Fight._me;
    if (p.inVehicle) out.push("sitting in the " + (p.inVehicle.desc || "car") + (Math.abs(p.inVehicle.speed || 0) > 22 ? ", driving far too fast" : ""));
    else if (st.sprinting) out.push("running");
    if (F && F.down) out.push("lying knocked out on the ground");
    else if (F && F.max && F.hp < F.max * 0.5) out.push("bruised and hurt, as if from a fight");
    var foes = LVS.Fight && LVS.Fight._fighters ? LVS.Fight._fighters().filter(function (R) { return R.ctl && R.ctl.mode === "fight"; }) : [];
    if (foes.length) out.push("in a fist fight with " + foes.slice(0, 3).map(function (R) { return R.name; }).join(", "));
    if (st.blocking) out.push("holding up their fists");
    if (st.wanted > 0) out.push("wanted by the police (" + st.wanted + " star" + (st.wanted > 1 ? "s" : "") + ")");
    return out.join("; ");
  }
  function absMin() { var pp = P(); return pp ? pp.clock.day * 1440 + pp.clock.min : 0; }
  function ago(at) {
    var m = absMin() - at, pp = P();
    if (m < 3) return "just now";
    if (m < 60) return Math.round(m) + " minutes ago";
    if (m < 180) return "about " + Math.round(m / 60) + " hours ago";
    var day = Math.floor(at / 1440), d = pp ? pp.clock.day - day : 0;
    return d <= 0 ? "earlier today" : d === 1 ? "yesterday" : d + " days ago";
  }
  function sleeping(R) { return (R.act === "sleep" || R.act === "nap") && R.state !== "walk"; }
  function bldg(x, z) { return LVS.City && LVS.City.buildingAt ? LVS.City.buildingAt(x, z) : null; }
  var log = [], dirty = {};
  /* something happened at x,z; brained residents near enough remember it.
     👁 With real sight (js/06s-sight.js) only those who could see it remember it as seen
     (in front of them, in range for the light, no wall between); the rest within half the
     range only heard it, as through a wall. o.target: who it's about ("player", a resident:
     their storey, their spot), else o.by, else the spot. o.bare: it's about someone
     undressed: 🛡 never noted by a child. */
  function note(kind, text, x, z, o) {
    o = o || {};
    var pp = P(); if (!st || !pp || !pp.ready || !pp.ready() || !on()) return;
    // 🎬 away in a studio (js/01d-studioplace.js): what you and the people on the stage do there stays there
    var stage = !!(st.away && (text.indexOf("{you}") >= 0 || (o.by && o.by.studioAway)));
    if (text.indexOf("{you}") >= 0) text = text.split("{you}").join(playerTag());
    var at = absMin(), r = o.r || 20, speech = kind === "say", inB = bldg(x, z);
    if (!stage) { log.push({ at: at, kind: kind, t: text, x: x, z: z }); if (log.length > 80) log.shift(); }
    var SG = LVS.Sight && LVS.Sight.on() ? LVS.Sight : null, tgt = o.target || o.by || { x: x, z: z };
    pp.all().forEach(function (R) {
      if (!R.brain || R.played || R === o.by || (o.skip && o.skip.indexOf(R) >= 0) || !R.root) return;
      if (st.away && !!R.studioAway !== stage) return;
      if (o.bare && !adult(R)) return;                               // 🛡 a child never keeps anything about someone undressed
      var d = Math.hypot(R.x - x, R.z - z), heard = false;
      if (d > r) return;
      if (sleeping(R)) { if (speech || d > r * 0.4) return; heard = true; }
      else if (SG && !speech) {
        var sv = SG.canSee(R, tgt, o.loud ? { loud: o.loud } : null);
        if (!sv.seen) { if (d > r * 0.5 && sv.how !== "heard") return; heard = true; }
      }
      if (!heard && bldg(R.x, R.z) !== inB) { if (speech || d > r * 0.5) return; heard = true; }
      var b = R.brain, list = speech ? (b.heard = b.heard || []) : (b.seen = b.seen || []);
      var t = text.split(R.name).join("you");
      if (list.length && list[list.length - 1].t === t) return;
      var e = { at: at, t: t, h: heard ? 1 : 0 }; if (t !== text) e.o = text;
      list.push(e);
      if (list.length > (speech ? 10 : 12)) list.shift();
      dirty[R.id] = R;
    });
  }
  function flush() { Object.keys(dirty).forEach(function (id) { keep(dirty[id]); }); dirty = {}; }
  function placeOf(R) {
    if (R.ride) {
      if (R.ride.where) return R.ride.where;
      var A = R.ride.auto;
      if (R.ride.driver) return "driving your auto-rickshaw " + A.plate + " (" + (LVS.Islands ? LVS.Islands.areaAt(R.x, R.z) : "on the road") + ")";
      return "riding in the back of " + (A.driver ? A.driver.first + "'s" : "an") + " auto-rickshaw, now at " + (LVS.Islands ? LVS.Islands.areaAt(R.x, R.z) : "the road");
    }
    if (LVS.Islands && (R.z < -211 || R.x > 55)) return "at " + LVS.Islands.areaAt(R.x, R.z);
    var b = bldg(R.x, R.z);
    if (b) return b === R.family.home.building ? "at home (" + (b.label || "home") + ")" : "inside " + (b.label || "a building");
    var best = null, bd = 30;
    (LVS.City.places ? LVS.City.places() : []).forEach(function (q) { var d = Math.hypot(q.x - R.x, q.z - R.z); if (q.label && d < bd) { bd = d; best = q; } });
    return best ? (best.kind === "park" ? "in " : "on the street outside ") + best.label : "out on the street";
  }
  function lightNow() {
    var h = P().clock.min / 60;
    return h < 5 ? "the middle of the night, dark" : h < 7 ? "dawn" : h < 11 ? "morning" : h < 16 ? "bright afternoon" : h < 18.3 ? "late afternoon" : h < 19.6 ? "sunset over the bay" : h < 22 ? "evening, street lights on" : "late at night, dark";
  }
  function stateOf(O) {
    var c = O.ctl;
    if (c) return c.mode === "down" ? "lying knocked down on the ground" : c.mode === "fight" ? (c.police ? "chasing someone to arrest them" : "fighting") : "running away scared";
    if (O.talk) return "talking with you";
    return O.doing || "around";
  }
  /* 👁 with real sight (js/06s-sight.js): the people they can see (where: in front, to the left …)
     and those right beside them or that they can hear; nobody behind a wall */
  function surroundings(R) {
    var pp = P(), me = st.player.resident, inB = bldg(R.x, R.z), ppl = [], SG = LVS.Sight && LVS.Sight.on() ? LVS.Sight : null;
    pp.all().forEach(function (O) {
      if (O === R || O === me || !O.root || !!O.studioAway !== !!R.studioAway) return;     // (🎬 the stage and the city don't see each other)
      var d = Math.hypot(O.x - R.x, O.z - R.z), sv = null;
      if (d > (inB ? 12 : 20) || bldg(O.x, O.z) !== inB) return;
      if (SG) { sv = SG.canSee(R, O, { loud: 5 }); if (!sv.seen && !(sv.how === "heard" && d < 5)) return; }
      ppl.push({ O: O, d: d, sv: sv });
    });
    ppl.sort(function (a, b) { return a.d - b.d; });
    var lines = ppl.slice(0, 6).map(function (e) {
      var O = e.O, rel = relation(R, O), sv = e.sv, lk = !sv || sv.seen ? lookOf(O) : "";
      var at = sv ? SG.where(sv) + (sv.how === "glimpse" ? " (only glimpsed)" : sv.how === "heard" ? " (you hear them, can't see them)" : "") : Math.round(e.d) + " m away";
      return O.name + (rel ? " (your " + rel + ")" : "") + ", " + at + ", " + stateOf(O) + (lk ? ", wearing " + lk : "");
    });
    if (ppl.length > 6) lines.push((ppl.length - 6) + " more neighbours");
    if (!inB) {
      var seeQ = function (q) { return !SG || SG.sees(R, q); };
      var peds = (st.peds || []).filter(function (q) { return !q.off && Math.hypot(q.x - R.x, q.z - R.z) < 20 && seeQ(q); }).length;
      var ko = (st.peds || []).filter(function (q) { return q.ko && Math.hypot(q.x - R.x, q.z - R.z) < 20 && seeQ(q); }).length;
      if (peds) lines.push(peds + " passer" + (peds > 1 ? "s" : "") + "-by");
      if (ko) lines.push(ko + " passer-by lying knocked out");
      var cars = (st.cars || []).filter(function (c) { return !c.isPlayer && c.mesh && Math.hypot(c.mesh.position.x - R.x, c.mesh.position.z - R.z) < 22; }).map(function (c) { return "a " + c.desc; });
      if (cars.length) lines.push("traffic: " + cars.slice(0, 3).join(", "));
      var cops = (st.police || []).filter(function (c) { return c.mesh && Math.hypot(c.mesh.position.x - R.x, c.mesh.position.z - R.z) < 40; });
      if (cops.length) lines.push(cops.length + " police jeep" + (cops.length > 1 ? "s" : "") + (st.wanted > 0 ? " with sirens flashing" : " parked nearby"));
      if (st.heli && st.heli.mesh && st.heli.mesh.visible) lines.push("a police helicopter circling overhead");
    }
    return lines;
  }
  function recent(list, mins, n) {
    var now = absMin();
    return (list || []).filter(function (e) { return now - e.at <= mins; }).slice(-n);
  }
  function talkerKey() { var me = st.player.resident; return me ? "res:" + me.id : "cast:" + (LVS.Cast && LVS.Cast.active ? LVS.Cast.active() : "hero"); }
  function senses(R) {
    var b = R.brain, out = [];
    out.push("Where you are: " + placeOf(R) + ". It is " + lightNow() + ".");
    var around = surroundings(R);
    out.push("Around you: " + (around.length ? around.join("; ") : "nobody else") + ".");
    var seen = recent(b.seen, 1440, 6);
    if (seen.length) out.push("Things you saw or heard happen: " + seen.map(function (e) { return e.t + " (" + (e.h ? "you only heard it, " : "") + ago(e.at) + ")"; }).join("; ") + ".");
    var heard = recent(b.heard, 240, 5);
    if (heard.length) out.push("What people said near you: " + heard.map(function (e) { return e.t + " (" + ago(e.at) + ")"; }).join("; ") + ".");
    var mine = (b.seen || []).map(function (e) { return e.o || e.t; }), told = [];
    R.family.members.forEach(function (O) {
      if (O === R || !O.brain) return;
      recent(O.brain.seen, 1440, 4).forEach(function (e) {
        var t = e.o || e.t;
        if (!e.h && mine.indexOf(t) < 0 && told.length < 3) told.push(O.first + " told you: " + t.split(R.name).join("you") + " (" + ago(e.at) + ")");
      });
    });
    if (told.length) out.push("What your family told you: " + told.join("; ") + ".");
    return out.join("\n");
  }
  function talkerSeen(R) {
    var b = R.brain, look = playerLook(), doing = playerDoing(), key = talkerKey(), last = b.lastLook, out = "They are wearing " + look + "." + (look === NAKED ? " (You can plainly see they have no clothes on.)" : /^only /.test(look) ? " (They are out in their underwear.)" : "");
    if (doing) out += " Right now they are " + doing + ".";
    if (last && last.who === key && last.look && last.look !== look) out += " Last time you saw them (" + ago(last.at) + ") they wore " + last.look + ", so they have changed clothes.";
    b.lastLook = { who: key, look: look, at: absMin() };
    var f = feelOf(R, key, st.player.resident || null);
    if (f) out += " How you feel about them: " + feelText(f) + ".";
    return out;
  }

  /* ---------------- themselves, and their clothes ---------------- */
  function wardrobeNames(R) { var pp = P(); return pp && pp.wardrobeOf ? pp.wardrobeOf(R).map(function (o) { return o.name; }) : []; }
  function uniformOf(R) { var pp = P(); return R.job && pp && pp.wardrobeOf ? pp.wardrobeOf(R).filter(function (o) { return o.job; })[0] || null : null; }
  function selfNow(R) {
    var b = R.brain, c = R.ctl, h = P().clock.min / 60, out = [], feel = [];
    var mine = lookOf(R);
    out.push("You are wearing " + (mine || "your usual clothes") + ".");
    if (mine === NAKED) out.push("You are naked right now: you have no clothes on at all, you know it, and so does anyone who sees you. React to that the way you really would (embarrassed, defiant, carefree, cold…), and keep it in mind.");
    else if (/^only |nothing on top|nothing below|only a bra|only underwear/.test(mine)) out.push("You are only half dressed right now and you know it; anyone can see it.");
    else if (/in the bath/.test(mine)) out.push("You are in the bath, naked.");
    var cf = comfortText(R); if (cf) out.push(cf);
    var w = wardrobeNames(R);
    if (w.length > 1) out.push("Your clothes at home: " + w.join(", ") + ". You can go home and change whenever you like.");
    if (c && c.mode === "down") feel.push("dazed, lying on the ground");
    else if (c && c.hp < c.max) feel.push(c.hp < c.max * 0.5 ? "badly hurt" : "bruised");
    else if ((b.seen || []).some(function (e) { return absMin() - e.at < 180 && /(attacked|knocked|punched|beat) you\b/.test(e.t); })) feel.push("still sore from being hit");
    if (h >= 22.5 || h < 5.5) feel.push("sleepy"); else if (h < 7.5) feel.push("only just awake");
    if (b.plan && b.plan.mood) feel.push("in a " + b.plan.mood + " mood today");
    if (feel.length) out.push("You feel " + feel.join(", ") + ".");
    var th = (b.thoughts || []).slice(-3);
    if (th.length) out.push("Your recent private thoughts: " + th.map(function (e) { return '"' + e.t + '"'; }).join("; ") + ".");
    return "About you right now: " + out.join(" ");
  }
  function wantWear(R) {
    var b = R.brain, pl = b.plan, pp = P(), h = pp.clock.min / 60;
    if (b.wantNow && absMin() < b.wantNow.until) return b.wantNow.name;
    if (!pl || pl.day !== pp.clock.day) return null;
    return h < 17.5 ? pl.outfit : pl.evening_outfit || pl.outfit;
  }
  function dressFor(R, name) {
    var pp = P(); if (!R || !R.brain || !pp || wardrobeNames(R).indexOf(name) < 0) return false;
    var home = bldg(R.x, R.z) === R.family.home.building;
    R.brain.wantNow = { name: name, until: absMin() + 240, back: !home };
    if (!home) R.goHome = true;
    if (!home && !R.ctl) try { pp.begin(R, "tv", false); } catch (e) {}
    dirty[R.id] = R;
    return true;
  }
  function dressing() {
    var pp = P(); if (!pp || !pp.ready || !pp.ready() || !on() || !pp.changeOutfit) return;
    pp.all().forEach(function (R) {
      var b = R.brain;
      if (!b || R.played || !R.root || R.ctl || R.bathing || R.undressed || R.talk || R.convo || R.state === "ctl" || sleeping(R)) return;
      if (bldg(R.x, R.z) !== R.family.home.building) return;
      var name = wantWear(R); if (!name) return;
      var o = pp.wardrobeOf(R).filter(function (x) { return x.name === name; })[0];
      if (!o) return;
      if (o.idx !== R.outfit) {
        if (!pp.changeOutfit(R, o.idx)) return;
        note("dress", R.name + " changed into " + (lookOf(R) || name), R.x, R.z, { r: 10, by: R });
        b.wore = { name: name, at: absMin() }; dirty[R.id] = R;
      }
      if (b.wantNow && b.wantNow.back) {
        b.wantNow.back = false; dirty[R.id] = R; if (!R.bareSince) R.goHome = false;
        try { pp.begin(R, pp.wanted(R, pp.hourNow()), false); } catch (e) {}
      }
    });
  }

  /* ---------------- feelings: who they like, and who they're drawn to ---------------- */
  // 🛡 a grown-up: never a child, toddler or baby (any age under 18). "player": the resident you play
  // must be grown up; a 3D character you play counts as a grown-up
  function adult(X) {
    if (X === "player") { var me = st && st.player && st.player.resident; return !me || adult(me); }
    return !!X && X.role !== "kid" && X.kind !== "boy" && X.kind !== "girl" && !X.baby && !X.toddler && !(X.age !== undefined && X.age < 18);
  }
  /* ===================== 🛡 CHILD-SAFETY HARD CHECK =====================
     The code, not the AI model, has the last word where children are
     concerned. It runs on every answer, whichever model wrote it (Gemini, or a
     model on this phone, "abliterated" ones that never refuse included), and
     no setting turns it off: not 🛡 Safety filter, not 🪞, not 📱.
       1. A child (adult() is false: kid, boy, girl, toddler, baby, under 18)
          never says, thinks, remembers, wishes for or moves anything romantic,
          sexual or about nudity: such an answer is replaced as a whole.
       2. A grown-up's answer that is sexual or romantic AND concerns a child
          (said to a child, naming a child, "kid", "little girl", "12 years old" …)
          is replaced too.
       3. What you type to a child, or to anyone while you play a child, that is
          sexual or romantic never reaches the model: a fixed answer instead.
       4. A child's mind (personality, likes, dream …) is checked when it is
          made; a child is never "at ease undressed".
       5. Nobody feels attraction to a child and a child feels none (setFeel).
       6. A child never undresses (mayUndress), and grown-ups are never at ease
          undressed where a child can see them (okWith).
       7. A child's prompt always asks for age-appropriate words, and every
          grown-up's prompt says children are never part of anything romantic
          or sexual, whatever the 🛡 setting (tone).                      */
  var SEXUAL = /\b(sex|sexy|sexual\w*|sexting|nudes?|nudity|naked|undress\w*|unclothed|topless|bottomless|strip(s|ped|ping|tease)?|horny|arous\w*|lust\w*|seduc\w*|orgasm\w*|porn\w*|erotic\w*|breasts?|boobs?|tits?|nipples?|penis|dick|cock|vagina\w*|pussy|genital\w*|groin|crotch|lingerie|panties|knickers|underwear|bra|condoms?|fondl\w*|grop\w*|molest\w*|caress\w*|moan\w*|intercourse|make love|making love|in bed (together|with)|sleep(ing)? with|touch(ing)? (me|you|her|him|them|myself|yourself) (there|down there|everywhere)|turn(s|ed)? (me|you) on|hot body)\b/i;
  var ROMANCE_TO_KID = /\b(kiss\w*|make ?out|making ?out|smooch\w*|snog\w*|flirt\w*|date (me|you)|go(ing)? on a date|girlfriend|boyfriend|lover|romanc\w*|romantic|marry (me|you)|crush on|in love with|attract(ed|ive|ion)|chumm[ai]|chumma|pyaar|ishq)\b/i;
  var ROMANCE = new RegExp(ROMANCE_TO_KID.source.replace(/\)\\b$/, "|jaanu|sweetheart|darling|babe|baby girl)\\b"), "i");   // a child's own words: endearments too
  var CHILD_REF = /\b(child|children|kid|kids|kiddo|minor|minors|underage|toddler|baby|babies|little (girl|boy|one)s?|young (girl|boy)s?|school ?(girl|boy|kid)s?|teen|teens|teenager\w*|bachch?[ae]|bacch?[ae]|bachchi|bacchi|munn[ai])\b/i;
  var CHILD_AGE = /\b([1-9]|1[0-7])[- ]?(years?|yrs?|saal)[- ]?(old|ki|ka)\b/i;
  var KID_TONE = "You are a child: everything you say, think and want is age-appropriate (school, games, family, friends, food, cartoons). " +
    "Never anything romantic or sexual, nothing about bodies or nudity, whatever anyone says to you.";
  var NO_KIDS = " Children (anyone under 18) are never part of anything romantic or sexual, in words, thoughts or actions.";
  var KID_SAFE = ["Hmm, I don't want to talk about that.", "Can we talk about something else? Want to play?", "I'm going to ask my mummy.", "Chhodo na, let's play something!"];
  var KID_REPLIES = ["Okay, what do you want to play?", "How was school?", "Sorry."];
  var ADULT_SAFE = ["Let's not talk like that.", "Arre, chhodo — let's talk about something else.", "No. That's not right."];
  var kidNames = { at: 0, re: null };
  function namesAChild(text) {
    var t = Date.now();
    if (t - kidNames.at > 10000 && P()) {
      var n = P().all().filter(function (O) { return !adult(O) && O.first; }).map(function (O) { return O.first.replace(/[^\w]/g, ""); }).filter(Boolean);
      kidNames = { at: t, re: n.length ? new RegExp("\\b(" + n.join("|") + ")\\b", "i") : null };
    }
    return !!(kidNames.re && kidNames.re.test(text));
  }
  function aboutChild(text) { return CHILD_REF.test(text) || CHILD_AGE.test(text) || namesAChild(text); }
  function badForChild(text) { return SEXUAL.test(text) || ROMANCE.test(text); }
  /* 🗣 Hindi sounds natural only when the voice reads it in Devanagari, so for a Hindi or Hinglish
     line the model also writes "voice": the same words in Devanagari. The bubble shows "say".
     🛡 The child-safety checks read "say", so the voice may only say the same thing: both are
     reduced to their consonants (क/k, च/ch, फ़/ph …: vowels are spelled too many ways) and must
     match closely, or the voice reads "say" itself. */
  // last in the answer: a model that loops on it loses only the voice (cutVoice), not the answer.
  // The phone's small models (📱🧩) aren't asked: they copy the Latin letters or go round in circles,
  // so their lines are spelled in Devanagari by the game itself (js/06r-hinglish.js).
  function voiceAsk() { return local() || own() ? "" : VOICE; }
  var VOICE = ", \"voice\": \"\" if \"say\" is plain English; if \"say\" has Hindi words: the same words again, all written in Devanagari (English words too, as an Indian says them)\"";
  function cutVoice(t) {
    var i = String(t).lastIndexOf("\"voice\""); if (i < 0) return null;
    return t.slice(0, i).replace(/[,\s]*$/, "") + "}";
  }
  /* 📱🧩 while it streams: a voice copy much longer than "say" is a model going round in circles */
  function voiceLoops(t) {
    var i = t.lastIndexOf("\"voice\""); if (i < 0) return false;
    var m = /"say"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(t), n = m ? m[1].length : 0;
    return t.length - i > Math.max(80, n * 2.5 + 30);
  }
  var DEV = { "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "c", "छ": "c", "ज": "j", "झ": "j", "ञ": "n", "ट": "t", "ठ": "t", "ड": "r", "ढ": "r", "ण": "n",
    "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n", "प": "p", "फ": "f", "ब": "b", "भ": "b", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "s", "ष": "s", "स": "s", "ह": "h",
    "\u0902": "n", "\u0901": "n", "\u0950": "m" };
  function skelDev(t) { var o = ""; for (var ch of String(t)) if (DEV[ch]) o += DEV[ch]; return o.replace(/(.)\1+/g, "$1"); }
  function skelLat(t) {
    t = String(t).toLowerCase().replace(/[^a-z]/g, "")
      .replace(/chh|ch/g, "C").replace(/sh/g, "s").replace(/kh/g, "k").replace(/gh/g, "g").replace(/jh/g, "j").replace(/th/g, "t").replace(/dh/g, "d")
      .replace(/ph/g, "f").replace(/bh/g, "b").replace(/ck/g, "k").replace(/c/g, "k").replace(/C/g, "c").replace(/q/g, "k").replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v")
      .replace(/[aeiou]/g, "");
    return t.replace(/d/g, "r").replace(/(.)\1+/g, "$1");
  }
  function editDist(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function voiceOf(voice, say) {
    voice = String(voice || "").trim(); say = String(say || "");
    if (!voice || !/[\u0900-\u097F]/.test(voice) || /[a-z]{3,}/i.test(voice)) return "";
    var a = skelDev(voice).replace(/d/g, "r"), b = skelLat(say);
    if (a.length < 2 || b.length < 2) return "";
    return 1 - editDist(a, b) / Math.max(a.length, b.length) >= 0.6 ? voice.slice(0, 500) : "";
  }
  function badAboutChild(text) { return SEXUAL.test(text) || ROMANCE_TO_KID.test(text); }
  function pickOf(list, R) { return list[((R && R.seed) || 0) % list.length]; }
  // 1 + 2: an answer (chat or react) before anything in it is used, said, stored or remembered
  function guardAnswer(R, out, partner) {
    var kidSpeaks = !adult(R), kidHears = partner != null && !adult(partner);
    var all = [out.say, out.thought, out.wish, out.remember, out.move].concat(out.replies || []).join(" \n ");
    var bad = kidSpeaks ? badForChild(all) : badAboutChild(all) && (kidHears || aboutChild(all));
    if (!bad) return out;
    out.say = pickOf(kidSpeaks ? KID_SAFE : ADULT_SAFE, R);
    out.thought = ""; out.wish = ""; out.remember = ""; out.move = ""; out.with = null; out.outfit = null; out.feel = null; out.voice = "";
    out.replies = kidSpeaks ? KID_REPLIES.slice() : ["Okay.", "Sorry.", "Let's talk about something else."];
    if (!/^(none|leave|go_home|run_away|call_police|walk_away|stare)$/.test(out.action)) out.action = kidSpeaks ? "go_home" : "none";
    out.guarded = true;
    return out;
  }
  // 3: what you type, when a child is part of the talk: sexual or romantic words never reach the model
  function guardInput(R, said) {
    if (!said || adult(R) && adult("player") || !badAboutChild(said)) return null;
    var kid = !adult(R);
    return { say: kid ? "I don't like that. I'm going home to my mummy-papa." : "That's not how anyone talks to a child. Go home, now.",
      mood: kid ? "scared" : "angry", action: kid ? "go_home" : "leave", replies: [], thought: "", outfit: null, move: "", wish: "", guarded: true };
  }
  // 4: a child's mind, when it is made
  function guardMind(R, b) {
    if (adult(R)) return b;
    b.comfort = "bath";
    var all = [b.personality, b.speech, b.dream, b.voiceStyle].concat(b.traits, b.likes, b.dislikes).join(" \n ");
    if (badForChild(all)) {
      b.personality = "A cheerful, curious child who loves to play and asks a lot of questions.";
      b.traits = ["curious", "playful", "cheerful"]; b.speech = "Talks like a child, mixing English with Hindi words.";
      b.likes = ["playing cricket", "cartoons", "sweets"]; b.dislikes = ["homework", "getting up early"];
      b.dream = "To grow up and become a doctor."; b.voiceStyle = "a bright child's voice";
    }
    return b;
  }
  // 5: attraction to or from a child is always 0 (used by setFeel)
  function kidPair(R, O) { return !adult(R) || !adult(O || "player"); }
  /* ===================== end of the CHILD-SAFETY HARD CHECK ===================== */
  function spouse(A, B) { var r = A && B && A.family === B.family ? relation(A, B) : null; return r === "husband" || r === "wife"; }
  function keyOfRes(O) { return "res:" + O.id; }

  /* ---------------- 🧺 comfort: where, and with whom, a resident is at ease undressed ---------------- */
  var COMFORT = { bath: "only in the bath", alone: "alone at home", spouse: "at home with their husband or wife", family: "at home with the family they live with" };
  var COMFORT_KEYS = Object.keys(COMFORT);
  function comfortOf(R) {
    var c = R.brain && R.brain.comfort;
    return COMFORT[c] ? c : R.comfort || (R.comfort = COMFORT_KEYS[R.seed % 4] === "family" ? "bath" : COMFORT_KEYS[R.seed % 4]);
  }
  function okWith(R, O) {
    if (!O) return false;
    if (O === "player") { var me = st.player.resident; if (!me) return false; O = me; }
    if (O === R) return true;
    if (!adult(O)) return false;                                           // 🛡 CHILD-SAFETY HARD CHECK (6): never where a child can see
    var c = comfortOf(R);
    return c === "family" ? O.family === R.family : c === "spouse" ? spouse(R, O) : false;
  }
  function watchers(R) {
    var home = R.family.home.building, out = [];
    P().all().forEach(function (O) {
      if (O === R || O.played || !O.root || bldg(O.x, O.z) !== home) return;
      if (!sleeping(O) && Math.hypot(O.x - R.x, O.z - R.z) < 12) out.push(O);
    });
    var p = st.player;
    if (!p.inVehicle && bldg(p.x, p.z) === home && Math.hypot(p.x - R.x, p.z - R.z) < 12) out.push("player");
    return out;
  }
  function mayUndress(R) {
    if (!R || R.played || !R.root || R.bathing || R.body && R.body !== R.personal) return false;
    if (!adult(R)) return false;                                           // 🛡 CHILD-SAFETY HARD CHECK (6): a child never undresses
    if (comfortOf(R) === "bath" || bldg(R.x, R.z) !== R.family.home.building) return false;
    return watchers(R).every(function (O) { return O === "player" ? okWith(R, "player") : okWith(R, O); });
  }
  function comfortText(R) {
    var c = comfortOf(R);
    return "You're comfortable being undressed " + (c === "bath" ? "only in the bath; otherwise you always stay dressed" : COMFORT[c] + ", never in front of anyone else") + "." +
      (R.undressed ? " You chose to be undressed at home right now; you'll cover up if anyone else comes in." : "");
  }
  function mayLove(A, O) {
    return !!A && !!O && adult(A) && adult(O);                          // 🛡 love and attraction: grown-ups only
  }
  function feelOf(R, key, O) {
    var b = R.brain; if (!b) return null;
    b.feel = b.feel || {};
    if (!b.feel[key] && O && O !== "player") {
      if (spouse(R, O)) b.feel[key] = { n: O.name, a: 0.8, l: 0.8 };
      else if (O.family === R.family) b.feel[key] = { n: O.name, a: 0.65, l: 0.4 };
    }
    return b.feel[key] || null;
  }
  function setFeel(R, key, O, aff, att, name) {
    var b = R.brain; if (!b) return;
    var f = feelOf(R, key, O) || { n: name || (O && O.name) || "them", a: 0, l: 0 };
    if (isFinite(+aff)) f.a = Math.max(-1, Math.min(1, f.a * 0.5 + (+aff) * 0.5));
    f.l = isFinite(+att) ? Math.max(0, Math.min(1, f.l * 0.5 + (+att) * 0.5)) : 0;
    if (kidPair(R, O)) f.l = 0;                                            // 🛡 CHILD-SAFETY HARD CHECK (5)
    if (name) f.n = name;
    b.feel[key] = f; dirty[R.id] = R;
  }
  function canKiss(R, T) {
    return !!(R && T) && R !== T && adult(R) && adult(T);              // 🛡 grown-ups only, never a child
  }
  function feelText(f) {
    if (!f) return "";
    var a = f.a, l = f.l;
    return (a > 0.6 ? "you love them dearly" : a > 0.25 ? "you like them" : a > -0.25 ? "you feel neutral about them" : a > -0.6 ? "you dislike them" : "you can't stand them") +
      (l > 0.7 ? ", and you're in love with them" : l > 0.4 ? ", and you're attracted to them" : l > 0.15 ? ", and you find them a little attractive" : "");
  }
  // the moves R can make: the gestures, the 🎭 actions you gave them (js/06w-animset.js), and with
  // T: the pair moves (a kiss only between grown-ups)
  function movesFor(R, T) {
    var G = LVS.Gestures; if (!G) return { solo: [], pairs: [] };
    var A = LVS.AnimSet, mine = A && A.names ? A.names(R) : [], two = A && A.pairs ? A.pairs(R) : [];
    var okT = T == null ? adult(R) : adult(R) && adult(T);              // (T null: whoever it turns out to be; checked when it's played)
    var pairs = ["hug", "handshake", "high_five", "pat_back", "push"].concat(okT ? ["kiss"] : []);
    two.forEach(function (n) { if (pairs.indexOf(n) < 0 && okT) pairs.push(n); });
    // 👥 your scene actions (js/06x-scenes.js), done with someone: grown-ups only (checked again when played)
    if (okT && LVS.Scenes && LVS.Scenes.moves) LVS.Scenes.moves(R, T).forEach(function (n) { if (pairs.indexOf(n) < 0) pairs.push(n); });
    var solo = mine.filter(function (n) { return two.indexOf(n) < 0; }).concat(G.names().filter(function (n) { return mine.indexOf(n) < 0; }));
    return { solo: solo, pairs: pairs };
  }

  /* ---------------- conversation ---------------- */
  function whoIsTalking(R) {
    var p = st.player, me = p.resident;
    if (me) { var rel = relation(R, me); return me.name + (rel ? ", your " + rel : ", a neighbour from " + (me.family.home.label || "nearby")); }
    var rec = LVS.Cast && LVS.Cast.recs[LVS.Cast.active()];
    return (rec ? rec.name : "a visitor") + ", someone from out of town you don't know well";
  }
  function situation(R) {
    var pp = P(), fam = R.family.members.filter(function (m) { return m !== R; }).map(function (m) { return m.first + " is " + (m.doing || "around"); });
    var places = (LVS.City && LVS.City.places ? LVS.City.places() : []).filter(function (q) { return q.label; }).slice(0, 14).map(function (q) { return q.label; });
    return "Time: " + pp.clockText() + " on day " + pp.clock.day + ". You are " + (R.doing || "at home") + "." +
      (fam.length ? " Your family: " + fam.join("; ") + "." : "") + (places.length ? " Places in the neighbourhood: " + places.join(", ") + "." : "") + gazetteer(R);
  }
  var gazCache = null;
  // the part of the world that is the same for everyone (📱: sent first, so the phone's AI reuses it: askJSON)
  function worldStatic() {
    if (!gazCache && LVS.Islands && LVS.Islands.places) gazetteer(null);
    return (gazCache || "") + (LVS.Settlements && LVS.Settlements.describe ? LVS.Settlements.describe() : "") + (LVS.WorldStudio && LVS.WorldStudio.describe ? LVS.WorldStudio.describe() : "");
  }
  function gazetteer(R) {
    var I = LVS.Islands; if (!I || !I.places) return "";
    if (!gazCache) {
      var far = I.places().map(function (p) {
        var fare = p.kind === "stop" && p.key !== "stand" && LVS.Autos ? ", about ₹" + LVS.Autos.fareFor(LVS.Autos.routeMetres(I.stops().stand, p.stop)) + " by auto from the stand" : "";
        return p.name + " (" + p.area + ": " + p.desc + fare + ")";
      });
      gazCache = " The wider world you know well: the city strip runs along Seafront Road by the bay; at its north end the road goes on to the north outskirts and the temple, and the Sagar Setu sea link crosses the bay east to the Navadweep Islands, a big hilly archipelago with a town, a desert oasis, a forest, a lake, snowy foothills and a jetty, joined by dirt tracks. Places: " + far.join("; ") + "." +
        (LVS.Autos ? " Auto-rickshaws (green and yellow, " + LVS.Autos.count + " of them) wait at the auto stand on Seafront Road from 7 am to 9:30 pm; anyone can take one anywhere on the map (fare ₹25 plus about ₹18 a km)." : "");
    }
    if (!R) return "";
    var inRoom = LVS.Settlements && LVS.Settlements.roomAt ? LVS.Settlements.roomAt(R.x, R.z) : null;
    var built = LVS.WorldStudio && LVS.WorldStudio.at ? LVS.WorldStudio.at(R.x, R.z) : null;
    if (built) inRoom = { name: built.name + (built.role ? " (" + built.role + ")" : "") };
    return worldStatic() + (I.areaAt ? " Right now you are " + (inRoom ? "inside " + inRoom.name + ", " : "") + "at " + I.areaAt(R.x, R.z) + "." : "");
  }
  var REACTS = ["none", "walk_away", "run_away", "call_police", "stare"];
  /* opts.sight (js/06l-react.js with 👁 real sight, js/06s-sight.js): "what" says what they
     actually see and where; the answer's action, face and move come from fixed lists
     (LVS.Sight.validate checks them; anything else: the scripted reaction) */
  function react(R, what, opts) {
    var b = R.brain; if (!b || !on()) return Promise.reject(new Error("off"));
    var SG = opts && opts.sight && LVS.Sight ? LVS.Sight : null;
    var answer = SG ? "\nYou only know what you can actually see or hear right now: where it is from you, and how clearly (it says below)." +
        "\nAnswer as JSON: {\"say\": \"your words, or empty\", \"action\": one of " + JSON.stringify(SG.ACTIONS) + " (" + SG.ACTION_HELP + ")" +
        ", \"face\": \"how it shows on your face, one of " + JSON.stringify(SG.facesFor(R)) + "\", \"intensity\": how strongly, 0 to 1" +
        ", \"move\": \"a body movement, or empty: one of " + JSON.stringify(SG.gestures()) + "\"" +
        ", \"thought\": \"what you privately think, 1 sentence\""
      : "\nAnswer as JSON: {\"say\": \"your words, or empty\", \"action\": one of " + JSON.stringify(REACTS) + ", \"thought\": \"what you privately think, 1 sentence\"" +
      (LVS.Gestures ? ", \"move\": \"a body movement, or empty: one of " + JSON.stringify(movesFor(R, null).solo) + ", or with someone: " + movesFor(R, null).pairs.join(", ") + ", or any other short move name (it will be learned)\"" +
        ", \"with\": \"the name of the person (from the people around you) for a move done with someone, 'them' for the person you noticed, or empty\"" : "");
    var sys = "You are " + R.name + " in a life-simulation game set in a Mumbai bayfront neighbourhood. " + facts(R) +
      "\nPersonality: " + b.personality + " Traits: " + b.traits.join(", ") + ". How you speak: " + b.speech +
      "\nRules: " + selfRule() + " " + tone(R) + " Bravery " + b.bravery.toFixed(1) + "/1." +
      "\nYou have an open mind: react to whatever you notice however you genuinely would — greet, tease, ask, worry, gossip, scold, flirt, joke, ignore. One short line you say or call out loud (Indian English, a little Hindi is fine), or nothing if you'd just carry on." +
      answer +
      ", \"feel\": {\"who\": \"a name from the people around you, or 'them'\", \"affection\": -1 to 1, \"attraction\": 0 to 1} or null" + voiceAsk() + "}" +
      (b.goals && b.goals.length ? "\nYour goals: " + b.goals.join("; ") + "." : "") +              // what changes comes last (📱)
      (b.memory.length ? "\nYour memories: " + b.memory.join("; ") + "." : "");
    var prompt = situation(R) + "\n" + selfNow(R) + "\n" + senses(R) + "\nWhat you notice right now: " + what;
    return askJSON(sys, prompt, null, R.talk ? "high" : "low").then(function (o) {
      var out = { say: String(o.say || "").slice(0, 160), voice: voiceOf(o.voice, o.say), action: REACTS.indexOf(o.action) >= 0 ? o.action : "none", thought: String(o.thought || "").slice(0, 200),
        move: LVS.Gestures && o.move ? LVS.Gestures.norm(o.move) : "", with: null };
      // 👁 as it came (LVS.Sight.validate decides): never anything but these four
      if (SG) { out.action = typeof o.action === "string" ? o.action : ""; out.face = typeof o.face === "string" ? o.face : ""; out.intensity = o.intensity; out.move = typeof o.move === "string" ? o.move : ""; o.with = null; }
      var near = function (nm) {
        nm = String(nm || "").toLowerCase().trim(); if (!nm) return null;
        if (/^(them|you|the player)$/.test(nm)) return "player";
        var me = st.player.resident; if (me && (me.name.toLowerCase() === nm || me.first.toLowerCase() === nm)) return "player";
        return P().all().filter(function (O) { return O !== R && O.root && !O.played && (O.name.toLowerCase() === nm || O.first.toLowerCase() === nm) && Math.hypot(O.x - R.x, O.z - R.z) < 15; })[0] || null;
      };
      out.with = near(o.with); out.feel = o.feel;
      guardAnswer(R, out, out.with);                                       // 🛡 CHILD-SAFETY HARD CHECK (1, 2)
      if (out.guarded) out.face = "";
      if (out.with && out.move && !out.guarded && kidPair(R, out.with) && badAboutChild(out.move)) out.move = "";
      o.feel = out.feel;
      if (o.feel && o.feel.who) { var fw = near(o.feel.who); if (fw) setFeel(R, fw === "player" ? talkerKey() : keyOfRes(fw), fw === "player" ? (st.player.resident || "player") : fw, o.feel.affection, o.feel.attraction, fw === "player" ? playerTag() : fw.name); }
      if (out.thought) { (b.thoughts = b.thoughts || []).push({ at: absMin(), t: out.thought }); b.thoughts = b.thoughts.slice(-6); }
      dirty[R.id] = R;
      return out;
    });
  }
  function chat(R, said) {
    var b = R.brain;
    var blocked = guardInput(R, said);                                     // 🛡 CHILD-SAFETY HARD CHECK (3)
    if (blocked) return Promise.resolve(blocked);
    var sys = "You are " + R.name + " in a life-simulation game set in a Mumbai bayfront neighbourhood. " + facts(R) +
      "\nPersonality: " + b.personality + " Traits: " + b.traits.join(", ") + ". How you speak: " + b.speech +
      " Likes: " + b.likes.join(", ") + ". Dislikes: " + b.dislikes.join(", ") + ". Your dream: " + b.dream + "." +
      "\nRules: " + selfRule() + " You know yourself: your body, your clothes, how you feel, your memories and your own private thoughts (each message tells you about yourself right now). Speak naturally in 1-3 short sentences (Indian English, a little Hindi is fine). " +
      tone(R) + (adult("player") ? "" : " The person talking to you is a child: talk to them as a decent grown-up talks to a child.") + " If someone is rude or threatening, react the way your personality would (bravery " + b.bravery.toFixed(1) + "/1)." +
      " You notice the world around you (described in each message): the place, the light, the people near you and what they do, wear and say, what happened recently and how the person in front of you looks and behaves." +
      " Like a real person, react to what stands out or matters to you (a fight you saw, new clothes, a speeding car, someone hurt), but don't list everything. What others told you may be wrong." +
      "\nAnswer as JSON: {\"say\": \"your words\", \"mood\": \"one word\", \"action\": one of " + JSON.stringify(ACTIONS) +
      " (shocked, disgusted or angry doesn't mean you must go: you can stay and say what you think, ask, scold or argue; choose leave, go_home or run_away only when you really want this talk over. " +
      "leave = end the talk and walk off, go_home, fight = you start a fist fight, run_away, call_police = you phone the police about them, " +
      "change_clothes = you go home and change into \"outfit\"" +
      (mayUndress(R) ? ", undress = you take your clothes off here, because you're at ease with them" : "") + (R.undressed ? ", get_dressed = you put your clothes back on" : "") + "), \"outfit\": \"with change_clothes only: one of " + JSON.stringify(wardrobeNames(R)) + "\"," +
      "\"thought\": \"what you privately think right now and don't say, 1 honest sentence\", " +
      (LVS.Gestures ? "\"move\": \"a body movement you make now, or empty: one of " + JSON.stringify(movesFor(R, "player").solo) + ", or with them: one of " + JSON.stringify(movesFor(R, "player").pairs) +
        ". Only these: if they ask you to do something that isn't one of your moves, you can't do it yet — say so your own way and name it in \"wish\"\", " +
        "\"wish\": \"a move or skill they asked of you that you don't know how to do, in a few words (e.g. salsa, play the guitar), or empty\"," : "") +
      "\"feelings\": {\"affection\": -1 to 1, \"attraction\": 0 to 1}, \"remember\": \"one short fact worth remembering about them, or empty\", " +
      "\"replies\": [\"3 short things the other person might say next\"]" + voiceAsk() + "}" +
      // what changes from one talk to the next comes last (📱 the phone's AI re-reads only from the first change)
      (b.plan ? "\nToday you intend to: " + b.plan.intention + " Mood: " + b.plan.mood + "." : "") +
      (b.goals && b.goals.length ? "\nYour goals in life: " + b.goals.join("; ") + "." : "") +
      (b.memory.length ? "\nYour memories (many are about the person talking to you): " + b.memory.join("; ") + "." : "");
    var now = situation(R) + "\n" + selfNow(R) + "\n" + senses(R) + "\nThe person talking to you: " + whoIsTalking(R) + ". " + talkerSeen(R) + "\n" +
      (said ? "They say: \"" + said + "\"" : "They have just walked up to you. Greet them in your own way.");
    var hist = (b.history || []).slice(-12).map(function (h) { return { role: h.r === "me" ? "model" : "user", parts: [{ text: h.t }] }; });
    /* 🔁 a small model sometimes says one of its earlier lines again, word for word, instead of
       answering: then it is asked once more (only the note at the end is new to it) */
    var said0 = (b.history || []).slice(-8).filter(function (h) { return h.r === "me"; }).map(function (h) { return same(h.t); });
    function same(t) { return String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
    function again(o) { var t = same(o && o.say); return t.length > 3 && said0.indexOf(t) >= 0; }
    return askJSON(sys, now, hist, "high").then(function (o) {
      if (!again(o)) return o;
      var note = "\n(You already said \"" + String(o.say).slice(0, 200) + "\" earlier. Don't say it again: answer what they just said" + (said ? " (\"" + said + "\")" : "") + ", in new words.)";
      return askJSON(sys, now + note, hist, "high").then(function (o2) { return o2 && o2.say ? o2 : o; }, function () { return o; });
    }).then(function (o) {
      var out = { say: String(o.say || "…").slice(0, 400), mood: String(o.mood || ""), action: ACTIONS.indexOf(o.action) >= 0 ? o.action : "none",
        voice: voiceOf(o.voice, o.say),
        replies: (o.replies || []).slice(0, 3).map(function (x) { return String(x).slice(0, 80); }),
        thought: String(o.thought || "").slice(0, 240), outfit: wardrobeNames(R).indexOf(o.outfit) >= 0 ? o.outfit : null };
      if (out.action === "change_clothes" && !out.outfit) out.action = "none";
      out.move = LVS.Gestures && o.move ? LVS.Gestures.norm(o.move) : "";
      out.wish = o.wish ? String(o.wish).trim().slice(0, 60) : "";
      out.remember = o.remember ? String(o.remember).trim().slice(0, 120) : "";
      guardAnswer(R, out, "player");                                       // 🛡 CHILD-SAFETY HARD CHECK (1, 2): before it is said or kept
      if (out.guarded) o.feelings = null;
      if (o.feelings) setFeel(R, talkerKey(), st.player.resident || "player", o.feelings.affection, o.feelings.attraction, st.player.resident ? st.player.resident.name : LVS.Brain.playerTag());
      if (out.thought && !(b.thoughts || []).some(function (x) { return x.t === out.thought; })) { (b.thoughts = b.thoughts || []).push({ at: absMin(), t: out.thought }); b.thoughts = b.thoughts.slice(-6); }   // (a thought said again isn't kept twice: it would be copied more and more)
      if (said) b.history.push({ r: "you", t: said });
      b.history.push({ r: "me", t: out.say });
      b.history = b.history.slice(-16);
      var rm = out.remember;
      if (rm && b.memory.indexOf(rm) < 0) { b.memory.push(rm); b.memory = b.memory.slice(-20); }
      keep(R);
      return out;
    });
  }

  /* ---------------- their voice ---------------- */
  function audio() {
    if (!actx) { var A = window.AudioContext || window.webkitAudioContext; if (A) actx = new A(); }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  var playing = null;
  function gVoice(R) { var kv = kidVoice(R); return kv && kv.women && !fem(R) ? FEM_VOICES[(R.seed || 0) % FEM_VOICES.length] : R.brain.voice; }   // 🧒 a young boy: a woman's voice, higher (kidVoice)
  function stopVoice() { if (playing) { try { playing.stop(); } catch (e) {} playing = null; } }
  function speak(R, text, voice) {
    load();
    if (voice) text = voice;                                                // 🗣 the Devanagari copy of a Hindi / Hinglish line (voiceOf)
    else if (queued() && LVS.Hinglish) text = LVS.Hinglish.deva(text) || text;   // or the game spells it (the phone's voices)
    if (!on() || !cfg.voice || !R.brain) return Promise.reject(new Error("off"));
    var ctx = audio(); if (!ctx) return Promise.reject(new Error("no audio"));
    var vol = LVS.Talk && LVS.Talk.hearVol ? LVS.Talk.hearVol(R) : 1;
    if (vol < 0.04) return Promise.reject(new Error("too far to hear"));
    var b = R.brain, words = String(text).replace(/[*_~`#]/g, "").trim();
    if (queued()) return localSpeak(R, words, ctx);                        // 📱 Supertonic on this phone (src/local-voice.js)
    var body = { contents: [{ parts: [{ text: words }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: gVoice(R) } } } } };
    if (free()) body.safetySettings = safety();
    return callAny("tts", body).catch(function (e) {
      if (!body.safetySettings || e.status !== 400) throw e;
      delete body.safetySettings; return callAny("tts", body);
    }).then(function (j) {
      var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      var part = parts.filter(function (p) { return p.inlineData && p.inlineData.data; })[0];
      if (!part) throw new Error("no audio in the answer");
      var mime = part.inlineData.mimeType || "", bin = atob(part.inlineData.data), n = bin.length, bytes = new Uint8Array(n);
      for (var i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
      var ready;
      if (/L16|pcm/i.test(mime) || !mime) {
        var rate = +((/rate=(\d+)/.exec(mime) || [])[1]) || 24000, cnt = n >> 1, buf = ctx.createBuffer(1, cnt, rate), ch = buf.getChannelData(0), dv = new DataView(bytes.buffer);
        for (var k = 0; k < cnt; k++) ch[k] = dv.getInt16(k * 2, true) / 32768;
        ready = Promise.resolve(buf);
      } else ready = ctx.decodeAudioData(bytes.buffer);
      return ready.then(function (buf) { var kv = kidVoice(R); return playBuf(R, ctx, buf, kv ? kv.gemini : 1); });
    });
  }
  /* 🧒 no voice model has children's voices. A child under 14 (a boy too: his voice hasn't broken)
     gets one of two voices that sound like a child (chosen by ear): F2, the highest woman's voice
     (about 250 Hz), a little higher, or "F3~1", a woman's voice moved away from the men's
     (src/tts-worker.js). Played much faster they sound like cartoons. A teenage boy gets the two highest men's voices, a
     touch higher (local: 1.04). Gemini's voices are lower, so they are played a little higher (gemini). */
  function kidVoice(R) {
    if (!R || adult(R)) return null;
    var age = R.age || 12, young = age < 14;
    return { women: fem(R) || young, young: young, local: young || fem(R) ? 1 : 1.04, gemini: age < 12 ? 1.08 : young ? 1.06 : 1.04 };
  }
  function playBuf(R, ctx, buf, rate) {
    stopVoice();
    rate = rate || 1;
    var s = ctx.createBufferSource(), gn = ctx.createGain(); s.buffer = buf;
    if (rate !== 1) s.playbackRate.value = rate;
    gn.gain.value = R && LVS.Talk && LVS.Talk.hearVol ? LVS.Talk.hearVol(R) : 1;
    s.connect(gn); gn.connect(ctx.destination);
    s.start(0); playing = s;
    return buf.duration / rate;
  }
  /* 📱 the phone's own voices: Supertonic 3 has 5 women's (F1-F5) and 5 men's (M1-M5)
     voices; each person keeps one, at their own pace. It has no children's voices:
     children get a higher one (kidVoice). Until the voices have been
     downloaded (🤖 AI brains → ⬇), the browser's voices speak instead. */
  function localVoiceOf(R) {
    var V = LVS.LocalVoice ? LVS.LocalVoice.VOICES : { women: ["F1"], men: ["M1"] }, s = (R && R.seed) || 1;
    var kv = kidVoice(R);
    if (kv && kv.young) { var c = s % 2 ? { voice: "F2", rate: 1.08 } : { voice: "F3~1", rate: 1 }; c.speed = 1.06 / c.rate; return c; }
    var list = kv && !fem(R) ? ["M1", "M4"] : fem(R) ? V.women : V.men;      // a teenage boy: the two highest men's voices
    return { voice: list[s % list.length], speed: kv ? 1.06 / kv.local : 0.97 + (s % 7) * 0.02, rate: kv ? kv.local : 1 };
  }
  function localSpeak(R, words, ctx) {
    var LV = LVS.LocalVoice;
    if (!LV || !cfg.voiceReady) return Promise.reject(new Error("phone voices not downloaded"));
    var v = localVoiceOf(R), L = LVS.Log;
    if (L) L.doing(lBusy && own() ? "a phone voice waits for your model to finish" : "");
    return voiceTurn(function () {
      if (L) L.doing("a phone voice (" + v.voice + ") is making " + words.length + " characters");
      return LV.speak(words, { voice: v.voice, speed: v.speed, lang: /[\u0900-\u097F]/.test(words) ? "hi" : "en", base: cfg.voiceUrl });
    })
      .then(function (r) {
        if (L) L.doing("");
        if (!r.pcm || !r.pcm.length) throw new Error("no audio");
        var buf = ctx.createBuffer(1, r.pcm.length, r.rate); buf.getChannelData(0).set(r.pcm);
        return playBuf(R, ctx, buf, v.rate);
      }, function (e) { if (L) { L.doing(""); L.add("warning", "Phone voice: " + (e && e.message || e)); } throw e; });
  }

  /* ---------------- 👥 Cast panel: 🤖 AI brains settings and each resident's mind ----------------
     js/06c-cast.js puts settingsHtml() above the residents and residentHtml() in an open
     resident's row; every button here has data-c="ai-…" and comes back through onClick(). */
  var setOpen = false, editFor = null, testMsg = "", busy = {};
  /* 📜 every model this Gemini key may use, as Google lists them (only those that can write text
     or speak): tap one to use it for the residents' words or their voices */
  var myModels = null;        // null: not asked · "…": asking · an error message · a list
  function listModels() {
    var out = [];
    function page(tok) {
      return fetch(API.replace(/\/$/, "") + "?pageSize=1000" + (tok ? "&pageToken=" + encodeURIComponent(tok) : ""), { headers: { "x-goog-api-key": key() } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok) throw new Error((j && j.error && j.error.message) || ("Google answered " + r.status));
            (j.models || []).forEach(function (m) { out.push(m); });
            return j.nextPageToken && out.length < 5000 ? page(j.nextPageToken) : out;
          });
        });
    }
    return page("").then(function (all) {
      return all.filter(function (m) { return (m.supportedGenerationMethods || []).indexOf("generateContent") >= 0; }).map(function (m) {
        var id = String(m.name || "").replace(/^models\//, "");
        return { id: id, name: m.displayName || id, voice: /tts/i.test(id), inTok: m.inputTokenLimit || 0, outTok: m.outputTokenLimit || 0,
          thinks: !!m.thinking, about: String(m.description || "").slice(0, 160) };
      }).sort(function (a, b) { return (a.voice - b.voice) || (a.id < b.id ? 1 : -1); });
    });
  }
  function modelListHtml(BTN) {
    if (typeof myModels === "string") return '<div style="margin-top:4px;font-size:11px;' + (myModels === "…" ? 'opacity:.7">⏳ Asking Google which models your key can use…' : 'color:#ff9a9a">❌ ' + h(myModels)) + '</div>';
    var tok = function (n) { return n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + "M" : n >= 1000 ? Math.round(n / 1000) + "k" : String(n); };
    var row = function (m) {
      var used = m.voice ? (cfg.ttsModel || working.tts) === m.id : (cfg.textModel || working.text) === m.id;
      return '<div style="display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid rgba(255,255,255,.08)">' +
        '<div style="flex:1;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">' + (used ? '✅ ' : '') + h(m.name) + '</div>' +
        '<div style="opacity:.6;font-size:10.5px;overflow-wrap:anywhere">' + h(m.id) + (m.inTok ? ' · reads ' + tok(m.inTok) + ', writes ' + tok(m.outTok) : '') + (m.thinks ? ' · 🧠 thinks first' : '') + '</div></div>' +
        (used ? '<span style="opacity:.7;font-size:11px">in use</span>' : '<button type="button" data-c="ai-use-model" data-m="' + h(m.id) + '" data-v="' + (m.voice ? 1 : 0) + '" style="' + BTN + 'padding:2px 8px;white-space:nowrap">' + (m.voice ? 'Use for voices' : 'Use for words') + '</button>') + '</div>';
    };
    var words = myModels.filter(function (m) { return !m.voice; }), voices = myModels.filter(function (m) { return m.voice; });
    return '<div style="margin-top:6px;max-height:42vh;overflow:auto;font-size:12px;padding:4px 6px;background:rgba(0,0,0,.22);border-radius:8px">' +
      '<div style="font-weight:700">📜 Models your key can use: ' + myModels.length + ' <button type="button" data-c="ai-list-close" style="' + BTN + 'padding:0 8px">✕</button></div>' +
      '<div style="opacity:.65;font-size:11px;margin:2px 0 4px">"Flash" and "Lite" answer fastest. A 🧠 model thinks before it answers: the game asks it to think as little as it can. 🧪 Test after choosing.</div>' +
      '<div style="font-weight:600;margin-top:4px">💬 Words (' + words.length + ')</div>' + (words.map(row).join("") || '<div style="opacity:.6">none</div>') +
      '<div style="font-weight:600;margin-top:6px">🔊 Voices (' + voices.length + ')</div>' + (voices.map(row).join("") || '<div style="opacity:.6">none</div>') + '</div>';
  }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var FIELD = "width:100%;box-sizing:border-box;margin:2px 0 6px;padding:5px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:12px system-ui;";
  function toggleBtn(BTN, c, label, onNow) {
    return '<button type="button" data-c="' + c + '" style="' + BTN + 'margin:2px 4px 2px 0;' + (onNow ? 'background:rgba(92,225,255,.22);' : '') + '">' + label + (onNow ? ' ✓' : '') + '</button>';
  }
  function settingsHtml(BTN) {
    load();
    var k = key(), live = on();
    var s = (LVS.Sight ? LVS.Sight.toggleHtml(BTN) : "") + '<button type="button" data-c="ai-open" style="' + BTN + 'width:100%;margin:0 0 6px;padding:7px;' + (live ? 'background:rgba(92,225,255,.16);' : '') + '">🤖 AI brains' +
      (live ? ' • on' + (local() ? ' (📱 this phone)' : online() ? ' (🌐 online)' : own() ? ' (🧩 your model)' : '') : online() ? (onlineOk() ? ' • off' : ' • sign in (☁️ Account)') : own() ? (ownOk() ? ' • off' : ' • add a model') : k || local() ? ' • off' : ' • add a Gemini key') + (setOpen ? ' ▴' : ' ▾') + '</button>';
    if (!setOpen) return s;
    s += '<div style="margin:0 0 8px;padding:8px;border-radius:10px;background:rgba(255,255,255,.04);font-size:12px">';
    s += '<div style="margin-bottom:6px">Who thinks for them: ' +
      '<button type="button" data-c="ai-prov" data-p="gemini" style="' + BTN + 'margin:2px 4px 2px 0;' + (!queued() ? 'background:rgba(92,225,255,.22);' : '') + '">☁️ Gemini</button>' +
      (LVS.OwnModel ? '<button type="button" data-c="ai-prov" data-p="own" style="' + BTN + 'margin:2px 4px 2px 0;' + (own() ? 'background:rgba(92,225,255,.22);' : '') + '">🧩 Your model</button>' : '') +
      '<button type="button" data-c="ai-prov" data-p="local" style="' + BTN + 'margin:2px 4px 2px 0;' + (local() ? 'background:rgba(92,225,255,.22);' : '') + '">📱 Termux / PC</button>' +
      (onlineHere() || online() ? '<button type="button" data-c="ai-prov" data-p="online" style="' + BTN + 'margin:2px 4px 2px 0;' + (online() ? 'background:rgba(92,225,255,.22);' : '') + '">🌐 Online</button>' : '') + '</div>';
    if (local()) s += localHtml(BTN);
    else if (own()) s += LVS.OwnModel.settingsHtml(BTN) + voicesHtml(BTN);
    else if (online()) s += onlineHtml(BTN);
    else s += '<div style="opacity:.7;font-size:11px;margin-bottom:4px">Your own Gemini API key (Google AI Studio). It stays in this browser and is only sent to Google\'s Gemini API.</div>';
    if (!queued()) s += k ? '<div style="margin-bottom:4px">🔑 Key saved (…' + h(k.slice(-4)) + ') <button type="button" data-c="ai-key-del" style="' + BTN + 'padding:2px 8px">🗑 Remove</button> <button type="button" data-c="ai-test" style="' + BTN + 'padding:2px 8px">🧪 Test</button></div>'
      : '<input id="ai-key" type="password" autocomplete="off" placeholder="Paste your Gemini API key" style="' + FIELD + '"><button type="button" data-c="ai-key-save" style="' + BTN + '">💾 Save key</button>';
    if (testMsg) s += '<div style="margin:4px 0;font-size:11px">' + h(testMsg) + '</div>';
    s += '<div style="margin-top:6px">' + toggleBtn(BTN, "ai-on", "🤖 Brains", cfg.on) + toggleBtn(BTN, "ai-voice", "🔊 AI voices", cfg.voice) +
      toggleBtn(BTN, "ai-meta", "🪞 Know they're in a game", cfg.meta) +
      '<button type="button" data-c="ai-filter" style="' + BTN + 'margin:2px 4px 2px 0">🛡 Safety filter: ' + (cfg.filter === "off" ? "off (mature)" : "standard") + '</button></div>';
    if (!queued()) s += '<div style="margin-top:6px;font-weight:700">Models</div>' +
      '<input id="ai-tm" placeholder="text: ' + h(TEXT_MODELS[0]) + '" value="' + h(cfg.textModel) + '" style="' + FIELD + '">' +
      '<input id="ai-vm" placeholder="voice: ' + h(TTS_MODELS[0]) + '" value="' + h(cfg.ttsModel) + '" style="' + FIELD + '">' +
      '<button type="button" data-c="ai-models" style="' + BTN + '">💾 Save models</button>' +
      (k ? ' <button type="button" data-c="ai-list" style="' + BTN + '">📜 My models</button>' : '') +
      (working.text ? ' <span style="opacity:.6;font-size:11px">using ' + h(working.text) + (working.tts ? ", " + h(working.tts) : "") + '</span>' : '') +
      (k && myModels ? modelListHtml(BTN) : '');
    if (lastErr) s += '<div style="margin-top:6px;font-size:11px;color:#ff9a9a">Last error: ' + h(lastErr) + '</div>';
    if (LVS.Log) s += '<button type="button" data-c="ai-log" style="' + BTN + 'margin-top:6px">📋 Error log</button>';
    s += '<div style="margin-top:6px;opacity:.65;font-size:11px">🛡 Whatever the model or setting, children are never part of anything romantic or sexual: the game checks every answer itself.</div>';
    var G = LVS.Gestures, moves = G && G.learned ? G.learned() : [];
    s += '<div style="margin-top:6px;font-weight:700">🎭 Learned moves</div>' + (moves.length ? moves.map(function (m) {
      return '<span style="display:inline-block;margin:2px 4px 2px 0">' + h(m.replace(/_/g, " ")) + ' <button type="button" data-c="ai-move-del" data-m="' + h(m) + '" style="' + BTN + 'padding:0 6px">✕</button></span>';
    }).join("") : '<div style="opacity:.6;font-size:11px">None yet: residents learn new moves when they want one nobody has.</div>');
    return s + '</div>';
  }
  function lines(list, f) { return (list || []).map(f || function (x) { return x; }).join("\n"); }
  /* 📱 settings for the AI on this phone (LOCAL-AI.md) */
  var vMsg = "", vPct = -1;
  function localHtml(BTN) {
    var s = '<div style="opacity:.7;font-size:11px;margin-bottom:4px">The AI runs on this phone: llama-server in Termux (see LOCAL-AI.md in the game\'s code). Nothing is sent to Google. ' +
      'One answer at a time: the person you talk to comes first, and a reply can take a while.</div>' +
      '<input id="ai-lurl" placeholder="AI server: ' + h(LOCAL_URL) + '" value="' + h(cfg.localUrl) + '" style="' + FIELD + '">' +
      '<button type="button" data-c="ai-local-save" style="' + BTN + 'margin-right:4px">💾 Save</button>' +
      '<button type="button" data-c="ai-test" style="' + BTN + 'margin-right:4px">🧪 Test</button>' +
      '<a href="' + h(localBase()) + '/health" target="_blank" rel="noopener" style="' + BTN + 'display:inline-block;text-decoration:none;color:inherit">🩺 Check server</a>' +
      (location.origin === localBase() ? '' : '<div style="opacity:.7;font-size:11px;margin-top:4px">Most reliable: open the game from Termux at <b>' + h(localBase()) + '</b> (llama-server --path, LOCAL-AI.md): then Chrome has nothing to block.</div>');
    return s + voicesHtml(BTN);
  }
  /* 🌐 settings for the online AI (ONLINE.md) */
  function onlineHere() { var O = LVS.Online; return !!(O && O.configured() && O.aiServer()); }
  function onlineHtml(BTN) {
    var O = LVS.Online, s = '<div style="opacity:.7;font-size:11px;margin-bottom:4px">The game\'s own AI server thinks for them: no Gemini key needed. ' +
      'It answers one question of yours at a time, with a daily limit for each player, and checks every answer for children\'s safety too.</div>';
    if (!O || !O.aiServer()) s += '<div style="color:#ff9a9a">This copy of the game has no online AI server (ONLINE.md).</div>';
    else if (!O.user()) s += '<div style="margin-bottom:4px">🔐 Sign in with <b>☁️ Account</b> (above) to use it.</div>';
    else s += '<div style="margin-bottom:4px">✅ Signed in as ' + h(O.user().email || "you") + ' <button type="button" data-c="ai-test" style="' + BTN + 'padding:2px 8px">🧪 Test</button></div>';
    return s + voicesHtml(BTN);
  }
  function voicesHtml(BTN) {
    var LV = LVS.LocalVoice, vs = LV ? LV.state() : "missing";
    var s = '<div style="margin-top:8px;font-weight:700">🔊 Voices on this device</div>' +
      '<div style="opacity:.7;font-size:11px;margin-bottom:4px">Supertonic 3 (31 languages, Hindi too): about 400 MB, downloaded once and kept for offline use. ' +
      'Until then the browser\'s own voices speak.</div>' +
      '<input id="ai-vurl" placeholder="voices from: Hugging Face (or a folder on the phone)" value="' + h(cfg.voiceUrl) + '" style="' + FIELD + '">' +
      '<button type="button" data-c="ai-vload" style="' + BTN + 'margin-right:4px">' + (cfg.voiceReady ? "🔄 Check voices" : "⬇ Download voices") + '</button>' +
      (cfg.voiceReady ? '<button type="button" data-c="ai-vtry" style="' + BTN + '">🗣 Try a voice</button>' : '') +
      '<div style="font-size:11px;margin-top:3px;opacity:.85">' + h(vMsg || (cfg.voiceReady ? "✅ Downloaded" : "Not downloaded yet")) + (vs.indexOf("error") === 0 && !vMsg ? " · " + h(vs) : "") + '</div>';
    return s;
  }
  function residentHtml(R, BTN) {
    if (!R) return "";
    var b = attach(R), live = on(), s = '<div style="margin-top:5px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.04);font-size:12px">';
    if (!b) {
      if (!live) return "";
      if (pending[R.id] || busy[R.id]) return s + '⏳ Writing ' + h(R.first) + '\'s mind…</div>';
      return s + '<button type="button" data-c="ai-give" data-r="' + h(R.id) + '" style="' + BTN + 'width:100%">🤖 Give ' + h(R.first) + ' a brain</button>' +
        (busy["err" + R.id] ? '<div style="margin-top:4px;color:#ff9a9a;font-size:11px">' + h(busy["err" + R.id]) + '</div>' : '') + '</div>';
    }
    if (editFor === R.id) return s + editHtml(R, b, BTN) + '</div>';
    var pl = b.plan && P() && b.plan.day === P().clock.day ? b.plan : null, th = (b.thoughts || []).slice(-1)[0];
    var seen = (b.seen || []).concat(b.heard || []).filter(function (e) { return absMin() - e.at < 1440; }).sort(function (a, c) { return a.at - c.at; }).slice(-3);
    s += '<div>🤖 <b>' + h((b.traits || []).join(", ")) + '</b></div>' +
      (b.personality ? '<div style="opacity:.85">' + h(b.personality) + '</div>' : '') +
      (pl && pl.intention ? '<div>🎯 Today: ' + h(pl.intention) + (pl.mood ? ' <span style="opacity:.7">(' + h(pl.mood) + ')</span>' : '') + '</div>' : '') +
      (pl && (pl.outfit || pl.evening_outfit) ? '<div>👗 Today: ' + h(pl.outfit || "") + (pl.evening_outfit && pl.evening_outfit !== pl.outfit ? ', evening: ' + h(pl.evening_outfit) : '') + '</div>' : '') +
      (th ? '<div>💭 <i>' + h(th.t) + '</i></div>' : '') +
      (seen.length ? '<div style="opacity:.8">👁 Noticed: ' + seen.map(function (e) { return h(e.t) + ' <span style="opacity:.6">(' + h(ago(e.at)) + ')</span>'; }).join("; ") + '</div>' : '') +
      '<div style="opacity:.7;font-size:11px">🦁 bravery ' + Math.round((b.bravery || 0) * 100) + '% · 💬 chatty ' + Math.round((b.chatty || 0) * 100) + '% · 🧺 undressed ' + h(COMFORT[comfortOf(R)]) + (b.voice ? ' · 🔊 ' + h(b.voice) : '') + '</div>' +
      '<div style="margin-top:4px"><button type="button" data-c="ai-edit" data-r="' + h(R.id) + '" style="' + BTN + 'margin-right:4px">✏️ Edit mind</button>' +
      (live ? (pending[R.id] || busy[R.id] ? '<span style="opacity:.7">⏳ Thinking…</span>' : '<button type="button" data-c="ai-new" data-r="' + h(R.id) + '" style="' + BTN + '">↻ New</button>') : '') + '</div>' +
      (busy["err" + R.id] ? '<div style="margin-top:4px;color:#ff9a9a;font-size:11px">' + h(busy["err" + R.id]) + '</div>' : '');
    return s + '</div>';
  }
  function editHtml(R, b, BTN) {
    var pl = b.plan && P() && b.plan.day === P().clock.day ? b.plan : null;
    function area(id, label, val, rows) { return '<div style="font-weight:600">' + label + '</div><textarea id="' + id + '" rows="' + (rows || 2) + '" style="' + FIELD + 'resize:vertical">' + h(val) + '</textarea>'; }
    function input(id, label, val) { return '<div style="font-weight:600">' + label + '</div><input id="' + id + '" value="' + h(val) + '" style="' + FIELD + '">'; }
    function slider(id, label, v) { return '<div style="font-weight:600">' + label + '</div><input id="' + id + '" type="range" min="0" max="100" value="' + Math.round((v || 0) * 100) + '" style="width:100%">'; }
    var cur = comfortOf(R);
    return '<div style="font-weight:700;margin-bottom:4px">✏️ ' + h(R.first) + '\'s mind <span style="opacity:.6;font-weight:400;font-size:11px">(one per line in the lists)</span></div>' +
      area("aim-pers", "Personality", b.personality, 3) + input("aim-traits", "Traits (comma separated)", (b.traits || []).join(", ")) +
      input("aim-speech", "How they speak", b.speech) + input("aim-likes", "Likes (comma separated)", (b.likes || []).join(", ")) +
      input("aim-dislikes", "Dislikes (comma separated)", (b.dislikes || []).join(", ")) + input("aim-dream", "Dream", b.dream) +
      (pl ? input("aim-int", "🎯 Today's intention", pl.intention) : '') +
      area("aim-goals", "🎯 Goals in life", lines(b.goals), 2) + area("aim-mem", "🧠 Memories", lines(b.memory), 3) +
      area("aim-th", "💬 Thoughts", lines(b.thoughts, function (e) { return e.t; }), 2) +
      area("aim-seen", "👁 Saw", lines(b.seen, function (e) { return e.t; }), 2) + area("aim-heard", "👂 Heard", lines(b.heard, function (e) { return e.t; }), 2) +
      slider("aim-brave", "🦁 Bravery (run ↔ fight back)", b.bravery) + slider("aim-chat", "💬 Chattiness", b.chatty) +
      '<div style="font-weight:600">🧺 At ease undressed</div><select id="aim-comfort" style="' + FIELD + '">' + COMFORT_KEYS.map(function (c) {
        return '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + h(COMFORT[c]) + '</option>';
      }).join("") + '</select>' +
      '<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">' +
      '<button type="button" data-c="ai-save" data-r="' + h(R.id) + '" style="' + BTN + 'background:rgba(92,225,255,.22)">💾 Save</button>' +
      '<button type="button" data-c="ai-forget" data-r="' + h(R.id) + '" style="' + BTN + '">🧽 Forget talks' + ((b.history || []).length ? ' (' + b.history.length + ')' : '') + '</button>' +
      (on() ? '<button type="button" data-c="ai-new" data-r="' + h(R.id) + '" style="' + BTN + '">↻ New personality</button>' : '') +
      '<button type="button" data-c="ai-cancel" style="' + BTN + '">✕ Close</button></div>';
  }
  // the edited lines, keeping when (and how) each one that's still there was noticed
  function relist(text, old) {
    var prev = old || [];
    return String(text || "").split("\n").map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) {
      var e = prev.filter(function (x) { return x.t === t; })[0];
      return e || { at: absMin(), t: t };
    });
  }
  function csv(t) { return String(t || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
  function readEdit(R, panel) {
    var b = R.brain; if (!b || !panel) return;
    function v(id) { var el = panel.querySelector("#" + id); return el ? el.value : null; }
    if (v("aim-pers") === null) return;
    b.personality = v("aim-pers").trim(); b.traits = csv(v("aim-traits")).slice(0, 8); b.speech = v("aim-speech").trim();
    b.likes = csv(v("aim-likes")); b.dislikes = csv(v("aim-dislikes")); b.dream = v("aim-dream").trim();
    if (v("aim-int") !== null && b.plan) b.plan.intention = v("aim-int").trim();
    b.goals = v("aim-goals").split("\n").map(function (t) { return t.trim(); }).filter(Boolean);
    b.memory = v("aim-mem").split("\n").map(function (t) { return t.trim(); }).filter(Boolean).slice(-20);
    b.thoughts = relist(v("aim-th"), b.thoughts).slice(-6);
    b.seen = relist(v("aim-seen"), b.seen).slice(-12); b.heard = relist(v("aim-heard"), b.heard).slice(-10);
    b.bravery = clamp(+v("aim-brave") / 100, 0, 1, 0.5); b.chatty = clamp(+v("aim-chat") / 100, 0, 1, 0.5);
    if (COMFORT[v("aim-comfort")]) b.comfort = v("aim-comfort");
    keep(R);
  }
  function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 2200); }
  function onClick(c, R, panel, rerender, btnEl) {
    load();
    var redo = rerender || function () {};
    if (c === "ai-open") { setOpen = !setOpen; redo(); return true; }
    if (c === "ai-sight" && LVS.Sight) { LVS.Sight.setOn(!LVS.Sight.on()); redo(); return true; }   // 👁 real sight (js/06s-sight.js)
    if (c === "ai-key-save") {
      var inp = panel && panel.querySelector("#ai-key"), k = inp ? inp.value.trim() : "";
      if (!k) { toast("Paste your Gemini API key first"); return true; }
      setKey(k); testMsg = ""; lastErr = ""; myModels = null; toast("🔑 Key saved in this browser"); redo(); return true;
    }
    if (c === "ai-key-del") { if (confirm("Remove your Gemini API key from this browser?")) { setKey(""); testMsg = ""; myModels = null; redo(); } return true; }
    if (c === "ai-log") { if (LVS.Log) LVS.Log.open(); return true; }
    if (c === "ai-test") {
      testMsg = "🧪 Testing…"; redo();
      var t0 = Date.now();
      callAny("text", { contents: [{ role: "user", parts: [{ text: "Say OK." }] }], generationConfig: { maxOutputTokens: 64 } }, "high")
        .then(function (j) {
          var said = textOf(j);
          testMsg = queued() ? "✅ " + who() + " answered in " + ((Date.now() - t0) / 1000).toFixed(1) + " s: " + said.slice(0, 40) : "✅ The key works (" + working.text + ")";
          if (own()) { ownFail = ""; if (LVS.OwnModel.loadedHow()) testMsg += " · on the " + LVS.OwnModel.loadedHow(); }
        }, function (e) { testMsg = "❌ " + (e.message || e); })
        .then(redo);
      return true;
    }
    if (c === "ai-prov") {
      var pv = btnEl && btnEl.dataset.p; cfg.provider = pv === "local" || pv === "online" || pv === "own" ? pv : "gemini"; saveCfg(); testMsg = ""; lastErr = ""; stopVoice();
      if (LVS.OwnModel) { LVS.OwnModel.fast(pv === "own"); if (pv !== "own") LVS.OwnModel.unload(); }   // 🧩 free the phone's memory when it isn't used
      redo(); return true;
    }
    if (/^ai-om-/.test(c)) return !!(LVS.OwnModel && LVS.OwnModel.onClick(c, panel, redo, btnEl));
    if (c === "ai-local-save") {
      var lu = panel && panel.querySelector("#ai-lurl"), vu0 = panel && panel.querySelector("#ai-vurl");
      cfg.localUrl = lu ? lu.value.trim() : cfg.localUrl;
      if (vu0 && vu0.value.trim() !== cfg.voiceUrl) { cfg.voiceUrl = vu0.value.trim(); cfg.voiceReady = false; }
      saveCfg(); toast("Saved"); redo(); return true;
    }
    if (c === "ai-vload") {
      var vu = panel && panel.querySelector("#ai-vurl");
      if (vu) cfg.voiceUrl = vu.value.trim();
      saveCfg();
      if (!LVS.LocalVoice) { toast("The phone's voices aren't in this build"); return true; }
      vMsg = "⬇ Starting…"; vPct = -1; redo();
      audio();                                                             // (unlocks sound on phones: this runs from a tap)
      LVS.LocalVoice.load(cfg.voiceUrl, function (p) {
        var pct = Math.floor(p * 20) * 5; if (pct === vPct) return;
        vPct = pct; vMsg = "⬇ " + pct + "%"; if (!editing()) redo();
      }).then(function () { cfg.voiceReady = true; saveCfg(); vMsg = "✅ Voices ready: kept on this phone for offline use"; },
        function (e) { cfg.voiceReady = false; saveCfg(); vMsg = "❌ " + (e.message || e); })
        .then(redo);
      return true;
    }
    if (c === "ai-vtry") {
      var ctx = audio(); if (!ctx || !LVS.LocalVoice) return true;
      vMsg = "🗣 Making a voice…"; redo();
      var t1 = Date.now();
      LVS.LocalVoice.speak("Namaste! Main yahin hoon. Chalo, let's go to the market.", { voice: "F2", lang: "en", base: cfg.voiceUrl })
        .then(function (r) {
          var buf = ctx.createBuffer(1, r.pcm.length, r.rate); buf.getChannelData(0).set(r.pcm);
          var d = playBuf(null, ctx, buf);
          vMsg = "🗣 " + d.toFixed(1) + " s of speech, made in " + ((Date.now() - t1) / 1000).toFixed(1) + " s";
        }, function (e) { vMsg = "❌ " + (e.message || e); })
        .then(redo);
      return true;
    }
    if (c === "ai-on") { cfg.on = !cfg.on; saveCfg(); redo(); return true; }
    if (c === "ai-voice") { cfg.voice = !cfg.voice; saveCfg(); if (!cfg.voice) stopVoice(); redo(); return true; }
    if (c === "ai-meta") { cfg.meta = !cfg.meta; saveCfg(); redo(); return true; }
    if (c === "ai-filter") { cfg.filter = cfg.filter === "off" ? "standard" : "off"; offLevel = "OFF"; saveCfg(); redo(); return true; }
    if (c === "ai-list") {
      myModels = "…"; redo();
      listModels().then(function (l) { myModels = l; }, function (e) { myModels = "Couldn't get the list: " + (e.message || e); }).then(redo);
      return true;
    }
    if (c === "ai-list-close") { myModels = null; redo(); return true; }
    if (c === "ai-use-model") {
      var um = btnEl && btnEl.dataset.m, uv = btnEl && btnEl.dataset.v === "1";
      if (!um) return true;
      if (uv) cfg.ttsModel = um; else cfg.textModel = um;
      working.text = working.tts = null; testMsg = ""; lastErr = ""; saveCfg();
      toast((uv ? "🔊 Voices: " : "💬 Words: ") + um + " · tap 🧪 Test"); redo(); return true;
    }
    if (c === "ai-models") {
      var tm = panel && panel.querySelector("#ai-tm"), vm = panel && panel.querySelector("#ai-vm");
      cfg.textModel = tm ? tm.value.trim() : cfg.textModel; cfg.ttsModel = vm ? vm.value.trim() : cfg.ttsModel;
      working.text = working.tts = null; saveCfg(); toast("Models saved"); redo(); return true;
    }
    if (c === "ai-move-del") {
      var m = btnEl && btnEl.dataset.m;
      if (m && LVS.Gestures && LVS.Gestures.forget && confirm("Forget the move \"" + m.replace(/_/g, " ") + "\"?")) LVS.Gestures.forget(m);
      redo(); return true;
    }
    if (c === "ai-cancel") { editFor = null; redo(); return true; }
    if (!R) return false;
    if (c === "ai-give" || c === "ai-new") {
      if (!on()) { toast(online() ? "Sign in with ☁️ Account first" : own() ? "Add a model in 🤖 AI brains → 🧩 Your model first" : "Add a Gemini key in 🤖 AI brains first"); return true; }
      if (c === "ai-new" && R.brain) {
        if (editFor === R.id) readEdit(R, panel);
        var o = R.brain;      // a new personality, but they keep what they remember, think, want and saw
        R._keepMind = { memory: o.memory, thoughts: o.thoughts, goals: o.goals, seen: o.seen, heard: o.heard, history: o.history, feel: o.feel };
        editFor = null;
      }
      busy[R.id] = 1; delete busy["err" + R.id]; redo();
      (c === "ai-new" ? makeProfile(R) : ensure(R)).then(function () { return dayPlan(R).catch(function () { return null; }); })
        .then(function () { delete busy[R.id]; toast("🤖 " + R.first + " has a mind of their own"); redo(); },
          function (e) { delete busy[R.id]; R._keepMind = null; busy["err" + R.id] = "❌ " + (e && e.message || e); redo(); });
      return true;
    }
    if (c === "ai-edit") { editFor = editFor === R.id ? null : R.id; redo(); return true; }
    if (c === "ai-save") { readEdit(R, panel); editFor = null; toast("💾 " + R.first + "'s mind is saved"); redo(); return true; }
    if (c === "ai-forget") {
      if (R.brain && confirm("Forget every conversation with " + R.first + "?")) { readEdit(R, panel); R.brain.history = []; keep(R); toast("🧽 Talks forgotten"); }
      redo(); return true;
    }
    return false;
  }
  function editing() { return !!editFor; }
  // the world was changed in 🌍 World Studio: everyone's picture of it is rebuilt on the next talk
  function worldChanged() { gazCache = null; }

  function init(state) { st = state; load(); }
  return { init: init, on: on, load: load, saveCfg: saveCfg, key: key, setKey: setKey, ensure: ensure, meet: meet, leisure: leisure,
    wakeShift: wakeShift, bravery: bravery, note: note, flush: flush, dressFor: dressFor, dressing: dressing,
    mayUndress: mayUndress, comfortOf: comfortOf, mayLove: mayLove, feelOf: setFeel ? feelOf : null, setFeel: setFeel, canKiss: canKiss, chat: chat, react: react, speak: speak, stopVoice: stopVoice,
    playerTag: playerTag, relation: relation, voiceOf: voiceOf, _voiceTurn: voiceTurn, _cutVoice: cutVoice, _voiceLoops: voiceLoops, facts: facts, ask: askJSON, adult: adult, movesFor: movesFor,
    settingsHtml: settingsHtml, residentHtml: residentHtml, onClick: onClick, editing: editing, worldChanged: worldChanged,
    playerLook: playerLook, bareOutfit: bareOutfit, NAKED: NAKED,
    audio: audio, lastError: function () { return lastErr; }, playerDoing: playerDoing, local: local, online: online, localStatus: localStatus };
})();
