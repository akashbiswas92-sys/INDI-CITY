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
   📋 Error log on the title card and in 🤖 AI brains: copy, save as a file
   (to send it), clear. */
const KEY = "lvs-log", LIVE = "lvs-log-live", MAX = 400;
let log = [];
try { log = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(log)) log = []; } catch (e) { log = []; }
let timer = null, busy = "", crashedLast = false;
function app() { const A = window.LVS && window.LVS.App; return A && A.inApp ? A : null; }      // 📱 inside the Android app (src/app.js)
function stamp() { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); }
function save() { clearTimeout(timer); timer = null; try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) { log.splice(0, log.length >> 1); } }
function text(x) {
  if (x instanceof Error) return (x.name && x.name !== "Error" ? x.name + ": " : "") + x.message + (x.stack ? "\n" + String(x.stack).split("\n").slice(1, 4).join("\n") : "");
  if (typeof x === "string") return x;
  try { return JSON.stringify(x); } catch (e) { return String(x); }
}
function add(kind, msg) {
  msg = String(msg).slice(0, 900);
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
  const m = performance.memory;
  return (m ? "JS memory " + mb(m.usedJSHeapSize) + " of " + mb(m.jsHeapSizeLimit) : "") + (navigator.deviceMemory ? (m ? ", " : "") + "device " + navigator.deviceMemory + " GB" : "");
}
function beat(closed) {
  try { localStorage.setItem(LIVE, JSON.stringify({ at: stamp(), doing: now(), mem: memory(), hidden: document.visibilityState === "hidden", closed: !!closed })); } catch (e) { /* full */ }
}
// the last session: did it close normally?
try {
  const prev = JSON.parse(localStorage.getItem(LIVE) || "null");
  if (prev && !prev.closed) {
    crashedLast = !prev.hidden;
    add(prev.hidden ? "closed" : "crash", (prev.hidden
      ? "The game was closed while in the background (Android frees the memory of apps you aren't using)"
      : "The game stopped unexpectedly (" + (app() ? "its page crashed" : "Chrome's \"Aw, Snap!\"") + ", or the phone ran out of memory)") +
      ", last seen " + prev.at + ". It was doing: " + prev.doing + (prev.mem ? ". " + prev.mem : "") + ".");
  }
} catch (e) { /* none */ }
add("start", "Game started. " + (navigator.hardwareConcurrency || "?") + " cores" + (navigator.deviceMemory ? ", " + navigator.deviceMemory + " GB memory" : "") +
  (self.crossOriginIsolated ? ", all-cores mode" : "") + ". " + navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 160));
beat(false);
setInterval(() => beat(false), 4000);
document.addEventListener("visibilitychange", () => { beat(false); if (document.visibilityState === "hidden") save(); });
window.addEventListener("pagehide", () => { save(); beat(true); });
window.addEventListener("pageshow", () => beat(false));

/* ---------- errors and warnings ---------- */
window.addEventListener("error", (e) => {
  const t = e.target;
  if (t && t !== window && (t.src || t.href)) { add("error", "Couldn't load " + (t.src || t.href)); return; }
  add("error", (e.error ? text(e.error) : e.message) + (e.filename ? "\n  at " + String(e.filename).split("/").pop() + ":" + e.lineno : ""));
}, true);
window.addEventListener("unhandledrejection", (e) => add("error", "Unhandled: " + text(e.reason)));
["error", "warn"].forEach((k) => {
  const orig = console[k];
  console[k] = function () {
    try { add(k === "warn" ? "warning" : "error", Array.prototype.map.call(arguments, text).join(" ")); } catch (e) { /* never break the console */ }
    return orig.apply(console, arguments);
  };
});

/* ---------- 📋 the panel ---------- */
let panel = null;
const ICON = { error: "❌", warning: "⚠️", crash: "💥", closed: "💤", start: "▶", info: "ℹ️" };
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function asText() {
  return "INDI CITY error log, " + stamp() + "\nNow: " + now() + (memory() ? "; " + memory() : "") + "\n\n" +
    log.map((x) => x.t + "  " + (ICON[x.k] || "") + " " + x.k.toUpperCase() + (x.n > 1 ? " ×" + x.n : "") + "  " + x.m).join("\n");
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
  if (crashedLast) {
    const p = document.createElement("p");
    p.className = "foot-note"; p.style.color = "#ffb3b3";
    p.textContent = "⚠️ The game stopped unexpectedly last time. 📋 Error log shows what it was doing.";
    at.parentNode.insertBefore(p, b.nextSibling);
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", titleButton); else titleButton();

window.LVS = window.LVS || {};
window.LVS.Log = { add: (k, m) => add(k, text(m)), doing: (t) => { busy = String(t || ""); beat(false); }, open, text: asText, list: () => log.slice(),
  close: () => { if (!panel) return false; panel.remove(); panel = null; return true; } };      // (the phone's Back button: src/app.js)
