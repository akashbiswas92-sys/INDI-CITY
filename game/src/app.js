/* 📱 The Android app (android/, ANDROID.md). The app is a thin shell around this same
   website; it hands the page one object, window.IndiApp, and tells it news with
   "indiapp" events on the window. This file is everything the game does differently
   inside the app:
   - LVS.App: is this the app, which version, what it can do, save a text file into
     the phone's Downloads, the app's own updater, and the Back button;
   - the phone's voices and the 🎤: Android's view has no speechSynthesis and no
     SpeechRecognition, so the same two browser features are stood in for here, on
     top of the phone's own speech engines. Only inside the app, and only when the
     browser really lacks them. A voice speaks exactly the text it is handed;
   - the title card: "📱 Android app v…" and ⬆ Update app when a newer app is out;
   - 📋 Error log: which app this is (and the phone's real memory), the phone's and the app's
     memory in the "last seen" notes, and a line when Android had to restart the page (then
     the game goes straight back into the city if you were playing);
   - 📱 Portrait / 🖥 Landscape: the app holds the screen (js/00-boot.js LVSFull asks it).
   On the website (no window.IndiApp) it does nothing at all, with one exception: on an
   Android phone's browser the title card gets a small "📱 Get the Android app" link,
   once a release of the app really exists.
   Imported first (src/main.js): js/06e-talk.js looks for the voices as it loads. */
const REPO = "akashbiswas92-sys/INDI-CITY";
const APK = "https://github.com/" + REPO + "/releases/latest/download/indi-city.apk";
const inApp = !!window.IndiApp;

/* ---------- talking to the app ---------- */
// every call is guarded: an older app may lack a method, and nothing here may ever break the game.
// (a method of the app's object only works when called on that object, so never keep one in a variable)
function can(name) { try { return !!window.IndiApp && typeof window.IndiApp[name] === "function"; } catch (e) { return false; } }
function call(name, ...args) {
  try { if (can(name)) return window.IndiApp[name](...args); } catch (e) { /* the app said no */ }
  return undefined;
}
function json(name) {
  const s = call(name);
  if (typeof s !== "string" || !s) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}
function later(f) { setTimeout(f, 0); }
// a browser event, with the usual fields added; a handler that throws is reported like any other error
function fire(target, type, extra) {
  let ev;
  try { ev = Object.assign(new Event(type), extra || {}); } catch (e) { ev = Object.assign({ type }, extra || {}); }
  try { if (typeof target["on" + type] === "function") target["on" + type](ev); } catch (e) { later(() => { throw e; }); }
  try { target.dispatchEvent(ev); } catch (e) { /* not a real Event */ }
}

let about = null;                          // what the app says about itself (asked again until it answers)
function info() {
  if (!about && inApp) { const o = json("info"); if (o && typeof o === "object") about = o; }
  return about;
}
function version() { const i = info(); return (i && +i.versionCode) || +call("version") || 0; }
function has(cap) { const i = info(); return !!(i && Array.isArray(i.caps) && i.caps.indexOf(cap) >= 0); }
/* the phone's and the app's memory now (the app's last reading, every few seconds): MB numbers
   {availMb, lowMb, low, totalMb, appMb, appAnonMb, appFileMb, model, kvMb, workMb, freed}, or null */
function memory() { return inApp && has("memory") ? json("memory") : null; }
function gbText(mb) { mb = +mb || 0; return mb >= 1024 ? (mb / 1024).toFixed(1) + " GB" : Math.round(mb) + " MB"; }
// the same in words, for the 📋 error log
function memoryText(m) {
  if (!m || typeof m !== "object" || !(+m.availMb >= 0)) return "";
  return "phone memory free " + Math.round(+m.availMb) + " MB" + (+m.lowMb > 0 ? " (Android's low mark " + Math.round(+m.lowMb) + " MB)" : "") +
    (m.low ? ", Android says it is LOW" : "") + (+m.totalMb > 0 ? " of " + gbText(m.totalMb) : "") +
    (+m.appMb > 0 ? "; the app " + Math.round(+m.appMb) + " MB (" + Math.round(+m.appAnonMb || 0) + " own + " + Math.round(+m.appFileMb || 0) + " from files)" : "") +
    (m.model ? "; your model loaded, its memory " + Math.round(+m.kvMb || 0) + " MB + " + Math.round(+m.workMb || 0) + " MB working" : "; your model not loaded") +
    (+m.freed > 0 ? "; let go " + m.freed + "× for memory" : "");
}
/* 📱 Portrait / 🖥 Landscape: the app holds the screen. (What was asked is kept here: the app turns
   the screen a moment later.) */
let orientNow = "";
function orientation() {
  if (!orientNow) { const o = call("orientation"); orientNow = o === "portrait" ? "portrait" : "landscape"; }
  return orientNow;
}
function setOrientation(o) {
  o = o === "portrait" ? "portrait" : "landscape";
  orientNow = o;
  call("setOrientation", o);
}
function saveText(name, mime, text) {
  if (!inApp) return false;
  return call("saveText", String(name || "indi-city.txt"), String(mime || "text/plain"), String(text == null ? "" : text)) === true;
}

/* ---------- 🔊 the phone's voices, as window.speechSynthesis ----------
   What the game uses (js/06e-talk.js say()): getVoices() with name / lang / localService,
   "voiceschanged", speak(), cancel(), speaking, pending; an utterance's text, voice, lang,
   pitch, rate, volume and onstart / onend / onerror. One line at a time goes to the app;
   the rest wait here, as in a browser. */
let seq = 0;
function voicesStandIn() {
  let list = [], queue = [], cur = null, dead = false;
  const num = (x, d, lo, hi) => { x = +x; return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  function read() {
    const a = json("ttsVoices");
    list = Array.isArray(a) ? a.filter((v) => v && v.name).map((v) => ({
      name: String(v.name), voiceURI: String(v.name), lang: String(v.lang || "").replace(/_/g, "-"), localService: v.local !== false, default: !!v.def
    })) : [];
    return list;
  }
  class Utterance extends EventTarget {
    constructor(text) {
      super();
      this.text = text === undefined ? "" : String(text);
      this.lang = ""; this.voice = null; this.volume = 1; this.rate = 1; this.pitch = 1;
      this.onstart = this.onend = this.onerror = this.onpause = this.onresume = this.onmark = this.onboundary = null;
    }
  }
  function done(c, type, error) {
    if (cur !== c) return;
    clearTimeout(c.timer); cur = null;
    fire(c.u, type, error ? { utterance: c.u, error } : { utterance: c.u });
    pump();
  }
  // the app always answers; if it ever doesn't, the line is over anyway (or "speaking" would stay true for good)
  function watch(c, ms, type, error) {
    clearTimeout(c.timer);
    c.timer = setTimeout(() => { if (cur !== c) return; if (!c.on) dead = true; call("ttsStop"); done(c, type, error); }, ms);
  }
  function pump() {
    if (cur || !queue.length) return;
    const u = queue.shift(), c = cur = { u, id: ++seq, on: false, timer: 0 };
    const text = String(u.text == null ? "" : u.text), v = u.voice;
    if (!text.trim() || !can("ttsSpeak")) { later(() => done(c, text.trim() ? "error" : "end", text.trim() ? "synthesis-unavailable" : "")); return; }
    c.ms = 20000 + text.length * 250;
    call("ttsSpeak", c.id, text, v && v.name ? String(v.name) : "", String(u.lang || (v && v.lang) || ""), num(u.rate, 1, 0.1, 10), num(u.pitch, 1, 0, 2), num(u.volume, 1, 0, 1));
    watch(c, dead ? 1500 : 10000, "error", "synthesis-failed");
  }
  const synth = new EventTarget();
  Object.assign(synth, {
    onvoiceschanged: null, paused: false,
    getVoices() { if (!list.length) read(); return list.slice(); },
    speak(u) {
      if (!u || typeof u !== "object") throw new TypeError("speak() needs a SpeechSynthesisUtterance");
      queue.push(u); pump();
    },
    cancel() {
      const c = cur, q = queue;
      cur = null; queue = [];
      if (c) clearTimeout(c.timer);
      call("ttsStop");
      if (c) later(() => fire(c.u, "error", { utterance: c.u, error: "interrupted" }));
      q.forEach((u) => later(() => fire(u, "error", { utterance: u, error: "canceled" })));
    },
    pause() {}, resume() {}
  });
  Object.defineProperty(synth, "speaking", { get: () => !!cur, enumerable: true });
  Object.defineProperty(synth, "pending", { get: () => queue.length > 0, enumerable: true });
  window.speechSynthesis = synth;
  window.SpeechSynthesisUtterance = Utterance;
  // leaving the app stops the phone's voice (the app does that itself); nothing waiting is said later
  document.addEventListener("visibilitychange", () => { if (document.hidden && (cur || queue.length)) synth.cancel(); });
  return {
    voices() { read(); fire(synth, "voiceschanged"); dead = false; },
    event(d) {
      const c = cur;
      if (!c || d.id !== c.id) return;                 // a line that was cancelled meanwhile
      if (d.ev === "start") { if (!c.on) { c.on = true; dead = false; watch(c, c.ms, "end"); fire(c.u, "start", { utterance: c.u }); } }
      else if (d.ev === "end") done(c, "end");
      else if (d.ev === "error") done(c, "error", String(d.error || "synthesis-failed"));
    }
  };
}

/* ---------- 🎤 the phone's listening, as window.webkitSpeechRecognition ----------
   What the game uses (js/06e-talk.js listen()): lang, interimResults, maxAlternatives,
   start(), stop(), onresult with ev.results[0][0].transcript, and onend, which always
   comes: after the words, after an error, after stop(). Android listens for one
   sentence at a time, so "continuous" is kept but a session ends with its words. */
function listenStandIn() {
  let act = null;
  function shape(text, final) {
    const res = [{ transcript: text, confidence: final ? 1 : 0 }];
    res.isFinal = final; res.item = (i) => res[i] || null;
    const all = [res];
    all.item = (i) => all[i] || null;
    return all;
  }
  function over(a, error) {
    if (act !== a) return;
    clearTimeout(a.timer); act = null;
    if (error) fire(a.r, "error", { error, message: "" });
    fire(a.r, "end");
  }
  // given up: the app is told, and the page hears "aborted" and the end a moment later, as in a browser
  function drop(a) {
    if (act !== a) return;
    clearTimeout(a.timer); act = null;
    call("listenAbort");
    later(() => { fire(a.r, "error", { error: "aborted", message: "" }); fire(a.r, "end"); });
  }
  class Recognition extends EventTarget {
    constructor() {
      super();
      this.lang = ""; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this.grammars = null;
      this.onstart = this.onresult = this.onerror = this.onend = this.onnomatch = this.onaudiostart = this.onaudioend = this.onspeechstart = this.onspeechend = this.onsoundstart = this.onsoundend = null;
    }
    start() {
      if (act && act.r === this) throw new DOMException("recognition has already started", "InvalidStateError");
      if (act) drop(act);                                                           // one at a time: the new one wins
      const a = act = { r: this, id: ++seq, timer: 0 };
      if (!can("listenStart")) { later(() => over(a, "service-not-allowed")); return; }
      call("listenStart", a.id, String(this.lang || document.documentElement.lang || navigator.language || ""), !!this.interimResults);
    }
    stop() {
      const a = act;
      if (!a || a.r !== this) return;
      call("listenStop");
      clearTimeout(a.timer);
      a.timer = setTimeout(() => { if (act === a) { call("listenAbort"); over(a); } }, 6000);     // the app gives the words or says it's over; if not, it's over
    }
    abort() { if (act && act.r === this) drop(act); }
  }
  window.webkitSpeechRecognition = Recognition;
  document.addEventListener("visibilitychange", () => { if (document.hidden && act) drop(act); });
  return {
    event(d) {
      const a = act;
      if (!a || d.id !== a.id) return;
      if (d.ev === "start") fire(a.r, "start");
      else if (d.ev === "result") {
        const text = String(d.text || ""), final = d.final !== false;
        if (!final && !a.r.interimResults) return;
        if (text) fire(a.r, "result", { resultIndex: 0, results: shape(text, final) });
        if (final) over(a, text ? "" : "no-speech");
      }
      else if (d.ev === "end") over(a);
      else if (d.ev === "error") over(a, String(d.error || "aborted"));
    }
  };
}
let voices = null, ears = null;
function standIns() {
  try {
    if (!voices && !window.speechSynthesis && can("ttsSpeak") && can("ttsStop") && can("ttsVoices")) voices = voicesStandIn();
    // (the 🎤 is drawn only when this exists, so it waits until the app says the phone can listen)
    if (!ears && !window.SpeechRecognition && !window.webkitSpeechRecognition && can("listenStart") && has("listen")) ears = listenStandIn();
  } catch (e) { /* the game goes on without them, as in any browser that has none */ }
}

/* ---------- ⬆ the app's own updater, on the title card ---------- */
let upd = null, asked = false, known = false, told = false;
function updState() { const s = json("updateState"); if (s && typeof s === "object") upd = s; return upd || { state: "idle" }; }
function mbOf(n) { return n > 0 ? " (" + Math.max(1, Math.round(n / 1048576)) + " MB)" : ""; }
function card() { return document.querySelector("#title-screen .title-card"); }
function pct(s) { return Math.max(0, Math.min(100, Math.round((+s.progress || 0) * 100))); }
// one tap for both places (start screen and 📱 in the game): update when a newer app is known, else look for one
function tapUpdate() {
  const s = upd || { state: "idle" }, now = s.state || "idle";
  if (now === "downloading" || now === "checking") return;
  asked = true;
  if (now === "available" || now === "ready" || now === "confirm" || (now === "error" && known)) call("installUpdate");
  else { checking = true; call("checkUpdate"); }
}
let checking = false;
/* 📱 in the game's side buttons: always there in the app */
let side = null;
function sideBtn() {
  if (side || !has("update") || !window.LVS.State || !window.LVS.State.sideButton) return side;
  side = document.createElement("button");
  side.id = "btn-app"; side.type = "button";
  side.style.cssText = "background:rgba(27,30,39,0.85);color:#fff;border:1px solid rgba(255,255,255,0.25);border-radius:18px;padding:7px 14px;font:600 13px system-ui;cursor:pointer;";
  side.onclick = (e) => { e.stopPropagation(); tapUpdate(); };
  window.LVS.State.sideButton(side, 7);
  return side;
}
function drawSide() {
  const b = sideBtn(); if (!b) return;
  const s = upd || { state: "idle" }, st = s.state || "idle", i = info() || {};
  const hot = st === "available" || st === "ready" || st === "confirm" || (st === "error" && known);
  b.style.background = hot ? "rgba(224,69,123,0.9)" : "rgba(27,30,39,0.85)";
  b.textContent = st === "available" ? "⬆ Update app" + (s.versionName ? " v" + s.versionName : "")
    : st === "downloading" ? "⬇ " + pct(s) + "%"
    : st === "ready" ? "⬆ Install update"
    : st === "confirm" ? "⬆ Tap Update"
    : st === "checking" ? "📱 Checking…"
    : st === "error" && known ? "⬆ Try again"
    : "📱 App" + (i.versionName ? " v" + i.versionName : "");
  b.title = hot ? "A newer Android app is out: tap to update" : "The Android app: tap to look for a newer version";
}
// what a check the player asked for found, said once (the side button is small)
function tellResult(st) {
  if (!checking || !window.showToast) return;
  if (st === "checking" || st === "downloading") return;
  checking = false;
  const s = upd || {};
  if (st === "none") window.showToast("✅ The app is up to date" + (info() && info().versionName ? " (v" + info().versionName + ")" : ""), 2500);
  else if (st === "available" && (told = true)) window.showToast("⬆ A newer app is out" + (s.versionName ? ": v" + s.versionName : "") + ". Tap ⬆ Update app.", 3500);
  else if (st === "error") window.showToast("❌ " + (s.error ? String(s.error).trim().replace(/[.!\s]+$/, "") : "Couldn't look for a newer app"), 3500);
}
function draw() {
  if (upd && +upd.versionCode > version()) known = true;
  try { drawSide(); tellResult((upd && upd.state) || "idle"); } catch (e) { /* never in the game's way */ }
  const c = card(); if (!c) return;
  const i = info() || {}, s = upd || { state: "idle" }, st = s.state || "idle";
  let line = document.getElementById("app-line");
  if (!line) {
    line = document.createElement("p");
    line.id = "app-line"; line.className = "foot-note";
    c.appendChild(line);
  }
  line.textContent = "📱 Android app" + (i.versionName ? " v" + i.versionName : version() ? " v" + version() : "") +
    (st === "checking" ? " · looking for a newer one…" : st === "none" ? " · up to date" : "");
  if (!has("update")) return;
  let b = document.getElementById("btn-app-update"), m = document.getElementById("app-update-msg");
  if (!b) {
    const at = document.getElementById("btn-install");
    b = document.createElement("button");
    b.id = "btn-app-update"; b.type = "button"; b.className = "btn-sec"; b.style.display = "none";
    b.onclick = tapUpdate;
    m = document.createElement("p");
    m.id = "app-update-msg"; m.className = "foot-note"; m.style.cssText = "color:#ffb3b3;margin:-4px 0 8px;display:none";
    if (at) { at.parentNode.insertBefore(b, at.nextSibling); b.parentNode.insertBefore(m, b.nextSibling); } else { c.insertBefore(m, line); c.insertBefore(b, m); }
  }
  if (+s.versionCode > version()) known = true;
  const v = s.versionName ? " to v" + s.versionName : "";
  b.style.display = "block";              // in the app the button is always there: check, or update
  b.disabled = st === "downloading" || st === "checking";
  b.style.opacity = b.disabled ? "0.75" : "";
  b.textContent = st === "available" ? "⬆ Update app" + v + mbOf(+s.size)
    : st === "downloading" ? "⬇ Downloading " + pct(s) + "%"
    : st === "ready" ? "⬆ The update is ready: tap to install"
    : st === "confirm" ? "⬆ Android is asking you: tap Update there"
    : st === "checking" ? "🔄 Looking for a newer app…"
    : st === "error" && (asked || known) ? (known ? "⬆ Update app: try again" : "🔄 Check for app update: try again")
    : "🔄 Check for app update";
  m.style.display = st === "error" && (asked || known) ? "block" : "none";
  m.textContent = "❌ " + (s.error ? String(s.error).trim().replace(/[.!\s]+$/, "") : "The update didn't work") + ". Tap to try again.";
  // already in the city: say it once (the button is on the start screen)
  if (st === "available" && !told && window._worldReady && window.LVSOnTitle && !window.LVSOnTitle() && window.showToast) {
    told = true;
    window.showToast("⬆ A newer Android app is out: tap ⬆ Update app on the right.", 5000);
  }
}

/* ---------- outside the app, on an Android phone: 📱 Get the Android app ---------- */
// asked at most once a day whether a release of the app exists; the answer is remembered on this device
const REL = "lvs-app-release";
function getLink(on) {
  let p = document.getElementById("app-get");
  if (!on) { if (p) p.remove(); return; }
  const c = card(); if (!c || p) return;
  p = document.createElement("p");
  p.id = "app-get"; p.className = "foot-note";
  const a = document.createElement("a");
  a.href = APK; a.rel = "noopener"; a.textContent = "📱 Get the Android app"; a.style.color = "#9fc3ff";
  p.appendChild(a); c.appendChild(p);
}
function offer() {
  if (inApp || !/Android/i.test(navigator.userAgent || "") || typeof fetch !== "function") return;
  let m = null;
  try { m = JSON.parse(localStorage.getItem(REL) || "null"); } catch (e) { /* none */ }
  const had = !!(m && m.ok);
  if (had) getLink(true);
  if (m && Math.abs(Date.now() - (+m.at || 0)) < 86400000) return;
  const keep = (ok) => { try { localStorage.setItem(REL, JSON.stringify({ at: Date.now(), ok })); } catch (e) { /* full */ } };
  keep(had);                               // asked today, whatever comes back
  fetch("https://api.github.com/repos/" + REPO + "/releases/latest")
    .then((r) => (r.status === 404 ? { assets: [] } : r.ok ? r.json() : null))
    .then((j) => {
      if (!j) return;                      // GitHub is busy or unreachable: what was known stays
      const ok = Array.isArray(j.assets) && j.assets.some((x) => x && x.name === "indi-city.apk");
      keep(ok); getLink(ok);
    })
    .catch(() => { /* offline: no link today */ });
}

/* ---------- ⬅ the phone's Back button ----------
   The app asks this first. true: something of the game's was open and is closed now.
   false: nothing was open (the app then says "Press back again to leave"). */
function seen(el) { return !!el && el.style.display !== "none" && el.getClientRects().length > 0; }
function onBack() {
  try {
    const L = window.LVS || {};
    if (L.Log && L.Log.close && L.Log.close()) return true;                                        // 📋 lies over everything
    if (L.WorldMap && L.WorldMap.isOpen && L.WorldMap.isOpen()) { L.WorldMap.close(); return true; }    // 🗺 the whole screen
    if (L.Talk && L.Talk._convo && L.Talk._convo()) { L.Talk.close(); return true; }                // 💬
    const menu = document.getElementById("studios-menu");
    if (seen(menu)) { menu.style.display = "none"; return true; }                                  // 🎛
    if (L.Relations && L.Relations.isOpen && L.Relations.isOpen()) { L.Relations.close(); return true; }   // 💞 inside 👥 Cast
    // panels with their own ✕
    const X = [["wardrobe-panel", '[data-w="close"]'], ["society-panel", '[data-s="close"]'], ["minds-panel", "#minds-close"], ["cast-panel", '[data-c="close"]']];
    for (let i = 0; i < X.length; i++) {
      const p = document.getElementById(X[i][0]), x = seen(p) && p.querySelector(X[i][1]);
      if (x) { x.click(); return true; }
    }
    // the studios that open beside the game (the same way 🎛 Studios closes them)
    for (const k in L) {
      const s = L[k];
      if (s && typeof s === "object" && typeof s.isOpen === "function" && typeof s.toggle === "function" && s.isOpen()) { s.toggle(false); return true; }
    }
  } catch (e) { /* nothing clear to close */ }
  return false;
}

/* ---------- after Android closed the page: back into the city ----------
   Android closed the game's page and the app started it again: if you were playing (not on the
   title screen or in a studio), the game goes straight back into the city once it has loaded,
   as the same character (the game keeps who you play, your outfits, the residents' memories and
   your studios' work on this phone). Where you stood is not kept: you start at the usual place. */
function resumeAfterRestart() {
  let last = null;
  try { last = window.LVS.Log && window.LVS.Log.lastSession ? window.LVS.Log.lastSession() : null; } catch (e) { last = null; }
  if (!last || last.mode !== "game") return;
  const t0 = Date.now();
  const t = setInterval(() => {
    try {
      const S = window.LVS.State, mode = S && S.state && S.state.appMode, btn = document.getElementById("btn-enter");
      if (Date.now() - t0 > 240000 || (mode && mode !== "title")) { clearInterval(t); return; }      // the player went on by themselves
      if (!window._worldReady || !btn || btn.style.display === "none" || typeof window.enterViceCity !== "function") return;
      clearInterval(t);
      window.enterViceCity();
      if (window.showToast) window.showToast("📱 Back in the city: Android had closed the game to free memory", 3500);
    } catch (e) { clearInterval(t); }
  }, 500);
}

/* ---------- start ---------- */
window.LVS = window.LVS || {};
window.LVS.App = {
  inApp,
  get version() { return version(); },             // the app's version number (0 on the website)
  get info() { return info(); },                   // { versionCode, versionName, caps, webview, android, model } or null
  has, saveText, memory, memoryText, orientation, setOrientation,
  note(what) { call("note", String(what || "").slice(0, 160)); },      // a step for the app's own trail (src/errlog.js)
  update: { state: updState, check() { call("checkUpdate"); }, install() { call("installUpdate"); } },
  onBack
};
if (inApp) {
  standIns();
  window.addEventListener("indiapp", (e) => {
    try {
      let d = e && e.detail;
      if (typeof d === "string") d = JSON.parse(d);
      if (!d || typeof d !== "object") return;
      standIns();
      if (d.type === "update") { upd = d; draw(); }
      else if (d.type === "voices") { if (voices) voices.voices(); }
      else if (d.type === "tts") { if (voices) voices.event(d); }
      else if (d.type === "listen") { if (ears) ears.event(d); }
    } catch (err) { /* news the game doesn't understand */ }
  });
}
// once the page and the other modules are there: the title card and the 📋 Error log
later(() => {
  try {
    if (!inApp) { offer(); return; }
    standIns();
    updState(); draw();
    if (has("update")) { const t = setInterval(() => { if (window._worldReady && sideBtn()) { clearInterval(t); drawSide(); } }, 1000); }
    const i = info() || {}, Log = window.LVS.Log;
    if (Log) {
      Log.add("info", "Android app" + (i.versionName ? " v" + i.versionName : "") + " (" + version() + ")" + (i.webview ? ", WebView " + i.webview : "") + (i.android ? ", Android " + i.android : "") +
        (i.model ? ", " + i.model : "") + (+i.ramMb > 0 ? ", " + gbText(i.ramMb) + " memory" : "") + (Array.isArray(i.caps) ? ". It can: " + (i.caps.join(", ") || "nothing extra") : "") +
        (voices ? ". The phone's voices speak" : "") + (ears ? ". The phone listens for the 🎤" : ""));
      // why the game started again: what the app saw (src/errlog.js puts it in words, src/restartwhy.js)
      const c = json("lastCrash"), r = json("restartInfo");
      const crash = c && typeof c === "object" ? c : null, restart = r && typeof r === "object" ? r : null;
      if (Log.evidence && (crash || restart)) Log.evidence({ crash, restart });
      if (crash) {
        if (!Log.evidence) {
          const mt = memoryText(crash.memory);
          Log.add("crash", "The Android app had to start the game again: " + (crash.crashed ? "its page crashed" : "Android closed its page (usually to free memory)") + (mt ? ". At that moment: " + mt : "") + ".");
        }
        resumeAfterRestart();
      }
    }
  } catch (e) { /* never in the game's way */ }
});
