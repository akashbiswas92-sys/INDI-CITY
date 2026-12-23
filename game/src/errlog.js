/* 📋 The error log: warnings, errors and crashes, kept on this device only
   (never uploaded or put in cloud saves: online.js NOT_SAVED).
   - every error, unhandled promise and console warning / error, with a count
     when the same one repeats;
   - what the game is doing, noted every few seconds (your model thinking,
     a voice speaking, memory in use): a crash such as Chrome's "Aw, Snap!"
     ends the page at once, so on the next start the log says the game
     closed unexpectedly and what it was doing then;
   - LVS.Log.add(kind, text) for the game's own notes, LVS.Log.doing(text)
     for what it is busy with right now ("" when done).
   - a trail of the last steps (panels and studios opened, characters loaded,
     your model, files picked, hidden / shown, errors) and every 12 s the memory
     (the phone's, the app's, the game's 3D: WebGL textures, geometries,
     triangles; the JS heap). When the game starts again after it was closed,
     one entry says in plain words why (src/restartwhy.js: Android closed it to
     free memory, the page crashed, the whole app crashed or froze, the 3D was
     dropped, or you closed it), with the memory trend and the last steps;
   📋 Error log on the title card and in 🤖 AI brains: copy, save as a file
   (to send it), clear. */
import { explain } from "./restartwhy.js";
const KEY = "lvs-log", LIVE = "lvs-log-live", TRAIL = "lvs-log-trail", MAX = 400, TRAIL_MAX = 40;
let log = [];
try { log = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(log)) log = []; } catch (e) { log = []; }
let panel = null;      // 📋 the log panel when open (declared before add() first runs, below)
let timer = null, busy = "", crashedLast = false, lastErr = "", glLost = false, whyText = "";
function app() { const A = window.LVS && window.LVS.App; return A && A.inApp ? A : null; }      // 📱 inside the Android app (src/app.js)
function stamp() { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); }
function save() { clearTimeout(timer); timer = null; try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) { log.splice(0, log.length >> 1); } }
function text(x) {
  if (x instanceof Error) return (x.name && x.name !== "Error" ? x.name + ": " : "") + x.message + (x.stack ? "\n" + String(x.stack).split("\n").slice(1, 4).join("\n") : "");
  if (typeof x === "string") return x;
  try { return JSON.stringify(x); } catch (e) { return String(x); }
}
function add(kind, msg) {
  msg = String(msg).slice(0, kind === "crash" || kind === "closed" ? 8000 : 900);
  const last = log[log.length - 1];
  if (last && last.k === kind && last.m === msg) { last.n = (last.n || 1) + 1; last.t = stamp(); } else log.push({ t: stamp(), k: kind, m: msg });
  if (log.length > MAX) log.splice(0, log.length - MAX);
  if (!timer) timer = setTimeout(save, 1500);
  if (panel) draw();
}

/* ---------- what the game is doing, every few seconds ---------- */
function mb(n) { return Math.round(n / 1048576) + " MB"; }
function now() {
  const out = [];
  if (busy) out.push(busy);
  try {
    const L = window.LVS || {}, s = L.Brain && L.Brain.localStatus && L.Brain.localStatus();
    if (s) out.push(s.who + " " + ({ queue: "waiting", load: "loading", read: "reading", write: "writing" }[s.phase] || s.phase) + (s.total ? " " + s.done + "/" + s.total : "") + (s.chars ? ", " + s.chars + " chars" : "") + " (" + s.secs + " s)");
    const o = L.OwnModel && L.OwnModel.state && L.OwnModel.state();
    if (o && o.phase && o.phase !== "idle") out.push("your model: " + o.phase);
    if (L.OwnModel && L.OwnModel.loadedHow && L.OwnModel.loadedHow()) out.push("your model loaded (" + L.OwnModel.loadedHow() + ")");
    const v = L.LocalVoice && L.LocalVoice.state && L.LocalVoice.state();
    if (v && v !== "idle") out.push("phone voices " + v);
  } catch (e) { /* the game isn't ready yet */ }
  return out.join("; ") || "nothing special";
}
function memory() {
  // 📱 in the Android app: the phone's real numbers (the page's own JS memory says little there)
  try { const a = app(), t = a && a.memoryText && a.memoryText(a.memory()); if (t) return t; } catch (e) { /* an older app */ }
  const m = performance.memory;
  return (m ? "JS memory " + mb(m.usedJSHeapSize) + " of " + mb(m.jsHeapSizeLimit) : "") + (navigator.deviceMemory ? (m ? ", " : "") + "device " + navigator.deviceMemory + " GB" : "");
}
function mode() { try { return (window.LVS && window.LVS.State && window.LVS.State.state && window.LVS.State.state.appMode) || ""; } catch (e) { return ""; } }
function beat(closed) {
  try { localStorage.setItem(LIVE, JSON.stringify({ at: stamp(), doing: now(), mem: memory(), mode: mode(), hidden: document.visibilityState === "hidden", closed: !!closed, glLost, lastErr })); } catch (e) { /* full */ }
}
// the last session: did it close normally? (told once the app has said what it knows: report())
let prev = null, prevTrail = [];
try { prev = JSON.parse(localStorage.getItem(LIVE) || "null"); } catch (e) { prev = null; }
try { prevTrail = JSON.parse(localStorage.getItem(TRAIL) || "[]"); if (!Array.isArray(prevTrail)) prevTrail = []; } catch (e) { prevTrail = []; }

/* ---------- the trail: the last steps, kept on the phone at once ---------- */
let trail = [];
function saveTrail() { try { localStorage.setItem(TRAIL, JSON.stringify(trail)); } catch (e) { trail.splice(0, trail.length >> 1); } }
function crumb(what, m) {
  what = String(what || "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!what) return;
  const x = { t: Date.now(), e: what }; if (m) x.m = m;
  trail.push(x);
  if (trail.length > TRAIL_MAX) trail.splice(0, trail.length - TRAIL_MAX);
  saveTrail();
  // 📱 the app keeps a copy too, which outlives the page (not the memory readings: it takes its own)
  if (what !== "memory") { try { const a = app(); if (a && a.note) a.note(what); } catch (e) { /* an older app */ } }
}
function num(x) { return typeof x === "number" && isFinite(x) ? x : undefined; }
// the memory now, as numbers: the phone's and the app's (in the app), the game's 3D, the JS heap
function sample() {
  const m = {};
  try {
    const a = app(), am = a && a.memory && a.memory();
    if (am && typeof am === "object") ["availMb", "lowMb", "totalMb", "appMb", "kvMb", "workMb"].forEach((k) => { if (num(+am[k]) !== undefined) m[k] = +am[k]; });
    if (am && typeof am === "object") { m.low = !!am.low; m.model = !!am.model; }
  } catch (e) { /* an older app */ }
  try {
    const r = window.LVS && window.LVS.State && window.LVS.State.state && window.LVS.State.state.renderer, i = r && r.info;
    if (i && i.memory) { m.tex = i.memory.textures; m.geo = i.memory.geometries; }
    if (i && i.render) { m.tri = i.render.triangles; m.calls = i.render.calls; }
    if (i && Array.isArray(i.programs)) m.progs = i.programs.length;
  } catch (e) { /* no 3D yet */ }
  const pm = performance.memory;
  if (pm) m.jsMb = Math.round(pm.usedJSHeapSize / 1048576);
  return m;
}
// how many points a 3D thing has (a character: its meshes' vertices)
function verts(o) {
  let n = 0;
  try { o.traverse((c) => { const p = c.geometry && c.geometry.attributes && c.geometry.attributes.position; if (p) n += p.count; }); } catch (e) { /* not a 3D thing */ }
  return n;
}
function obj3d(x, depth) {
  if (!x || typeof x !== "object") return null;
  if (x.isObject3D) return x;
  if (depth > 2) return null;
  for (const k of ["root", "rig", "snap", "body", "mesh"]) { const o = obj3d(x[k], (depth || 0) + 1); if (o) return o; }
  return null;
}
function kNum(n) { return n >= 1000 ? Math.round(n / 1000) + "k" : String(n); }
// what changed since the last look: the mode, the panels and studios open, who you play, the cast, your model
let seenMode = "", seenOpen = {}, seenRoot = null, seenCast = null, seenModel = "";
function watch() {
  try {
    const L = window.LVS || {}, S = L.State && L.State.state;
    const md = mode();
    if (md && md !== seenMode) { if (seenMode) crumb("mode: " + md); seenMode = md; }
    Object.keys(L).forEach((k) => {
      const o = L[k];
      if (!o || typeof o !== "object" || typeof o.isOpen !== "function") return;
      let open = false; try { open = !!o.isOpen(); } catch (e) { open = false; }
      if (open !== !!seenOpen[k]) { crumb((open ? "opened " : "closed ") + k); seenOpen[k] = open; }
    });
    const root = S && S.player && S.player.root;
    if (root && root !== seenRoot) {
      let who = ""; try { const id = L.Cast && L.Cast.active && L.Cast.active(), r = id && L.Cast.recs && L.Cast.recs[id]; who = r && r.name ? String(r.name) : id || ""; } catch (e) { who = ""; }
      if (seenRoot) crumb("you play " + (who || "another character") + " (" + kNum(verts(root)) + " vertices)");
      else crumb("your character is there (" + kNum(verts(root)) + " vertices)");
      seenRoot = root;
    }
    const recs = L.Cast && L.Cast.recs;
    if (recs && typeof recs === "object") {
      const ids = Object.keys(recs);
      if (seenCast) ids.filter((id) => !seenCast[id]).forEach((id) => { const r = recs[id], o = obj3d(r && r.ped); crumb("character loaded: " + (r && r.name ? r.name : id) + (o ? " (" + kNum(verts(o)) + " vertices)" : "")); });
      if (seenCast) Object.keys(seenCast).filter((id) => !recs[id]).forEach((id) => crumb("character removed: " + seenCast[id]));
      seenCast = {}; ids.forEach((id) => { seenCast[id] = (recs[id] && recs[id].name) || id; });
    }
    const om = L.OwnModel && L.OwnModel.state && L.OwnModel.state(), ph = om && om.phase && om.phase !== "idle" ? String(om.phase) : "";
    if (ph !== seenModel) { if (ph) crumb("your model: " + ph); seenModel = ph; }
  } catch (e) { /* the game isn't ready yet */ }
}
function memBeat() {
  const m = sample();
  crumb("memory", m);
}

/* ---------- after a restart: why, in plain words ---------- */
let evidence = null;
function report() {
  let r = null;
  try {
    r = explain({ crash: evidence && evidence.crash, restart: evidence && evidence.restart, prev, trail: prevTrail, inApp: !!app() });
  } catch (e) { r = null; }
  if (!r && prev && !prev.closed) r = { kind: prev.hidden ? "closed" : "crash", verdict: "", text: (prev.hidden ? "The game was closed while in the background" : "The game stopped unexpectedly") + ", last seen " + prev.at + ". It was doing: " + prev.doing + "." };
  if (!r) return;
  add(r.kind === "info" ? "info" : r.kind, r.text);
  if (r.kind === "crash") { crashedLast = true; whyText = r.verdict; titleNote(); }
}
setTimeout(report, 0);      // after src/app.js has handed over what the app knows (its own later())
add("start", "Game started. " + (navigator.hardwareConcurrency || "?") + " cores" + (navigator.deviceMemory ? ", " + navigator.deviceMemory + " GB memory" : "") +
  (self.crossOriginIsolated ? ", all-cores mode" : "") + ". " + navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 160));
beat(false);
setInterval(() => beat(false), 4000);
crumb("game started");
setInterval(watch, 1500);
setTimeout(memBeat, 3000);
setInterval(memBeat, 12000);
document.addEventListener("visibilitychange", () => { beat(false); crumb(document.visibilityState === "hidden" ? "hidden" : "shown"); if (document.visibilityState === "hidden") save(); });
// a file the game was given: its kind and size (never its name)
document.addEventListener("change", (e) => {
  try {
    const t = e.target;
    if (!t || t.tagName !== "INPUT" || t.type !== "file" || !t.files) return;
    Array.prototype.slice.call(t.files, 0, 5).forEach((f) => { const m = /\.[a-z0-9]{1,8}$/i.exec(f.name || ""); crumb("file given: " + (m ? m[0].toLowerCase() : "a file") + ", " + Math.round(f.size / 104857.6) / 10 + " MB"); });
  } catch (err) { /* nothing to note */ }
}, true);
// the phone's graphics dropped the game's 3D (usually: its memory was full)
window.addEventListener("webglcontextlost", () => {
  glLost = true; beat(false);
  crumb("3D lost (WebGL context lost)", sample());
  add("error", "The phone's graphics dropped the game's 3D (WebGL context lost), usually because the graphics memory was full. " + memory());
}, true);
window.addEventListener("webglcontextrestored", () => crumb("3D back (WebGL context restored)"), true);
window.addEventListener("pagehide", () => { save(); crumb("page closed"); beat(true); });
window.addEventListener("pageshow", () => beat(false));

/* ---------- errors and warnings ---------- */
window.addEventListener("error", (e) => {
  const t = e.target;
  if (t && t !== window && (t.src || t.href)) { add("error", "Couldn't load " + (t.src || t.href)); return; }
  const m = (e.error ? text(e.error) : e.message) + (e.filename ? "\n  at " + String(e.filename).split("/").pop() + ":" + e.lineno : "");
  add("error", m); noteError(m);
}, true);
window.addEventListener("unhandledrejection", (e) => { const m = "Unhandled: " + text(e.reason); add("error", m); noteError(m); });
// an error goes into the trail too (the first line, and not the same one again and again)
function noteError(m) {
  const first = String(m).split("\n")[0].slice(0, 140);
  if (first === lastErr) return;
  lastErr = first; crumb("error: " + first); beat(false);
}
["error", "warn"].forEach((k) => {
  const orig = console[k];
  console[k] = function () {
    try { add(k === "warn" ? "warning" : "error", Array.prototype.map.call(arguments, text).join(" ")); } catch (e) { /* never break the console */ }
    return orig.apply(console, arguments);
  };
});

/* ---------- 📋 the panel ---------- */
const ICON = { error: "❌", warning: "⚠️", crash: "💥", closed: "💤", start: "▶", info: "ℹ️" };
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
// a step of the trail as one line: "12:03:41  opened FashionStudio", memory readings in short
function stepText(x) {
  const d = new Date(+x.t), p = (v) => String(v).padStart(2, "0"), m = x.m || {};
  let t = String(x.e);
  if (t === "memory" || x.m) {
    const parts = [];
    if (m.availMb !== undefined) parts.push("free " + m.availMb + " MB" + (m.lowMb ? " (low mark " + m.lowMb + ")" : "") + (m.low ? " LOW" : ""));
    if (m.appMb !== undefined) parts.push("app " + m.appMb + " MB" + (m.pssMb ? " (PSS " + m.pssMb + ", native heap " + m.nativeMb + ")" : ""));
    if (m.model) parts.push("model " + ((+m.kvMb || 0) + (+m.workMb || 0)) + " MB");
    if (m.tex !== undefined) parts.push("WebGL textures " + m.tex + ", geometries " + m.geo + (m.tri !== undefined ? ", triangles " + m.tri + ", draw calls " + m.calls : ""));
    if (m.jsMb !== undefined) parts.push("JS heap " + m.jsMb + " MB");
    if (parts.length) t += ": " + parts.join(", ");
  }
  return (isFinite(d) ? p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) : "?") + "  " + t;
}
function asText() {
  return "INDI CITY error log, " + stamp() + "\nNow: " + now() + (memory() ? "; " + memory() : "") + "\n\n" +
    log.map((x) => x.t + "  " + (ICON[x.k] || "") + " " + x.k.toUpperCase() + (x.n > 1 ? " ×" + x.n : "") + "  " + x.m).join("\n") +
    "\n\nSteps of this session (oldest first):\n" + (trail.map(stepText).join("\n") || "none") +
    (prevTrail.length ? "\n\nSteps of the session before (oldest first):\n" + prevTrail.map(stepText).join("\n") : "") +
    (evidence && evidence.crash && Array.isArray(evidence.crash.trail) ? "\n\nThe app's own steps before it opened the game again:\n" + evidence.crash.trail.map(stepText).join("\n") : "") +
    (evidence && evidence.restart && Array.isArray(evidence.restart.trail) && evidence.restart.trail.length ? "\n\nThe app's own steps of its last run:\n" + evidence.restart.trail.map(stepText).join("\n") : "");
}
function draw() {
  if (!panel) return;
  const BTN = "border:1px solid rgba(255,255,255,.3);border-radius:8px;background:rgba(255,255,255,.1);color:#fff;padding:6px 10px;font:13px system-ui;margin:0 6px 6px 0";
  const n = { error: 0, warning: 0, crash: 0 }; log.forEach((x) => { if (n[x.k] !== undefined) n[x.k] += x.n || 1; });
  panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">📋 Error log</b>' +
    '<button data-l="close" style="' + BTN + '">✕ Close</button></div>' +
    '<div style="opacity:.75;margin:4px 0 8px">Kept on this device only. 💥 ' + n.crash + " crashes, ❌ " + n.error + " errors, ⚠️ " + n.warning + " warnings. Newest first. To send it to the developer: 💾 Save as file, or 📋 Copy.</div>" +
    '<div><button data-l="copy" style="' + BTN + '">📋 Copy</button><button data-l="file" style="' + BTN + '">💾 Save as file</button><button data-l="clear" style="' + BTN + '">🗑 Clear</button></div>' +
    '<div style="font:11px/1.4 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word">' +
    (log.length ? log.slice().reverse().map((x) => '<div style="padding:5px 0;border-top:1px solid rgba(255,255,255,.1)' + (x.k === "crash" ? ";color:#ff9b9b" : x.k === "error" ? ";color:#ffc2c2" : x.k === "warning" ? ";color:#ffe4a3" : "") + '">' +
      esc(x.t) + "  " + (ICON[x.k] || "") + " " + (x.n > 1 ? "<b>×" + x.n + "</b> " : "") + esc(x.m) + "</div>").join("") : "<div>Nothing yet.</div>") + "</div>";
}
function open() {
  if (!panel) {
    panel = document.createElement("div");
    panel.style.cssText = "position:fixed;inset:0;z-index:100000;overflow:auto;background:rgba(20,14,40,.97);color:#fff;padding:14px;font:13px system-ui;-webkit-user-select:text;user-select:text";
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-l]"); if (!b) return;
      const c = b.dataset.l;
      if (c === "close") { panel.remove(); panel = null; }
      else if (c === "copy") {
        const t = asText();
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error("no clipboard")))
          .then(() => { b.textContent = "✅ Copied"; }, () => { b.textContent = "❌ Couldn't copy: use Save as file"; });
      } else if (c === "file") {
        const t = asText(), name = "indi-city-log-" + stamp().replace(/[: ]/g, "-") + ".txt";
        // 📱 the Android app writes the file into the phone's Downloads itself (a browser's download does nothing there)
        if (app() && app().saveText(name, "text/plain", t)) { b.textContent = "✅ Saved in Downloads"; return; }
        if (app()) b.textContent = "❌ Couldn't save: use 📋 Copy";
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([t], { type: "text/plain" }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      } else if (c === "clear") { log = []; save(); draw(); }
    });
    document.body.appendChild(panel);
  }
  draw();
}
// the title card: 📋 Error log, and a note when the game stopped unexpectedly last time
function titleButton() {
  const at = document.getElementById("btn-install"); if (!at || document.getElementById("btn-log")) return;
  const b = document.createElement("button");
  b.id = "btn-log"; b.type = "button"; b.className = "btn-sec"; b.textContent = "📋 Error log"; b.onclick = open;
  at.parentNode.insertBefore(b, at.nextSibling);
  titleNote();
}
// under 📋 Error log on the title card: why the game started again, in one line
function titleNote() {
  const b = document.getElementById("btn-log");
  if (!crashedLast || !b) return;
  let p = document.getElementById("log-why");
  if (!p) {
    p = document.createElement("p");
    p.id = "log-why"; p.className = "foot-note"; p.style.color = "#ffb3b3";
    b.parentNode.insertBefore(p, b.nextSibling);
  }
  p.textContent = "⚠️ " + (whyText ? "Last time: " + whyText.split(". Try:")[0] + "." : "The game stopped unexpectedly last time.") + " 📋 Error log shows what led to it.";
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", titleButton); else titleButton();

window.LVS = window.LVS || {};
window.LVS.Log = { add: (k, m) => add(k, text(m)), crumb: (e, m) => crumb(e, m), trail: () => trail.slice(), sample,
  evidence: (x) => { evidence = x && typeof x === "object" ? x : null; },      // what the Android app knows about the restart (src/app.js)
  lastSession: () => (prev && typeof prev === "object" ? Object.assign({}, prev) : null), doing: (t) => { busy = String(t || ""); beat(false); }, open, text: asText, list: () => log.slice(),
  close: () => { if (!panel) return false; panel.remove(); panel = null; return true; } };      // (the phone's Back button: src/app.js)
