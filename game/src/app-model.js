/* 🧩 Your model, inside the Android app: the same LVS.OwnModel as src/own-model.js, but the
   model runs in the app's own engine (llama.cpp built for the phone: all its fast cores,
   no browser in between), not in wllama. The app keeps the models in its private storage,
   adds them with Android's own file picker or a Hugging Face link (it downloads in the
   background, with a notification), and answers one request at a time.

   Only inside the app, and only when the app says it has the engine (LVS.App.has("llm"),
   src/app.js). On the website, or in an older app, this file does nothing: src/own-model.js
   (wllama) stays as it is.

   What the game asks for is exactly what it asks wllama for: js/06k-brain.js builds the
   request (llama-server style) after its own child-safety checks, and reads the answer
   back the same way (guardAnswer / guardMind run on every answer, as for every AI).
   This file only carries the request to the app and the app's answer back, as the same
   "data: {…}" lines llama-server streams.

   The app's side (window.IndiApp, android/.../Bridge.java):
     llmState() → JSON { models, active, loaded, loading, how, busy, task, free, used, speed }
     llmImport() · llmDownload(url) · llmCancelTask() · llmRemove(id) · llmUse(id)
     llmLoad() · llmUnload() · llmChat(id, requestJson) · llmStop(id)
   and its news, as "indiapp" events: {type:"llm-store"} (llmState() changed),
   {type:"llm", id, ev: "load-start"|"load"|"progress"|"delta"|"done"|"error", …} and
   {type:"llm-memory", freeMb, lowMb, stopped, again}: the app let the model go because the phone
   was about to run out of memory (Android would otherwise close the game's page); it loads again
   with the next answer.

   The app starts the model with room for 4,096 tokens (a talk is about 2,800 and its answer) and
   makes that 6,144 by itself, once, when a longer talk needs it: the game's prompts need no
   trimming for it. */

const App = window.LVS && window.LVS.App;
const ON = !!(App && App.inApp && App.has && App.has("llm") && window.IndiApp);

/* ---------- talking to the app (never in the game's way) ---------- */
// (a method of the app's object only works when called on that object)
function can(name) { try { return !!window.IndiApp && typeof window.IndiApp[name] === "function"; } catch (e) { return false; } }
function call(name, ...args) {
  if (!can(name)) return undefined;
  try { return window.IndiApp[name](...args); } catch (e) { return undefined; }
}
const EMPTY = { models: [], active: "", loaded: "", loading: false, how: "", busy: false, task: null, free: 0, used: 0, speed: null };
let st = EMPTY;
function refresh() {
  let o = null;
  try { o = JSON.parse(call("llmState") || "null"); } catch (e) { o = null; }
  if (o && typeof o === "object") st = Object.assign({}, EMPTY, o, { models: Array.isArray(o.models) ? o.models.filter((x) => x && x.id) : [] });
  return st;
}

/* ---------- what's kept (by the app) ---------- */
function list() { return st.models; }
function active() { return st.models.find((x) => x.id === st.active) || null; }

/* ---------- the engine ---------- */
const state = { phase: "", pct: 0, msg: "" };      // what the panel and 🤖 talk show: "load", "copy", "download"
let lastSpeed = null, jobLoad = null;              // jobLoad: the model being loaded for an answer
function setState() {
  const t = st.task;
  if (jobLoad || st.loading) {
    const x = jobLoad || active();
    state.phase = "load"; state.pct = 0; state.msg = "Loading " + (x ? x.name : "your model") + "…";
  } else if (t && t.state === "running") {
    state.phase = t.kind === "import" ? "copy" : "download";
    state.pct = t.total > 0 ? Math.floor(t.done / t.total * 100) : 0;
    state.msg = (t.kind === "import" ? "Copying " : "Downloading ") + (t.name || "the model") + "…";
  } else { state.phase = ""; state.pct = 0; state.msg = ""; }
}
function loadedHow() { return st.loaded ? st.how || "" : ""; }
function unload() { call("llmUnload"); return Promise.resolve(); }
// the chosen model, loaded (later answers reuse it). The game itself doesn't wait for this:
// an answer loads the model by itself (llmChat).
const waiters = [];
function ready() {
  refresh();
  const x = active();
  if (!x) return Promise.reject(new Error("Add a model first (🧩 Your model in 🤖 AI brains)"));
  if (st.loaded === x.id) return Promise.resolve(true);
  return new Promise((res, rej) => {
    const t0 = Date.now();
    let began = !!st.loading, over = false;
    const fin = (ok) => {
      if (over) return; over = true;
      const i = waiters.indexOf(look); if (i >= 0) waiters.splice(i, 1);
      clearInterval(tick);
      if (ok) res(true); else rej(new Error("Couldn't load " + x.name + ": try 🧪 Test to see why"));
    };
    function look() {
      if (st.loaded === x.id) return fin(true);
      if (st.loading) { began = true; return; }
      if (began || Date.now() - t0 > 15000) fin(false);          // it stopped loading without the model, or never began
    }
    const tick = setInterval(() => { refresh(); look(); }, 2000);
    waiters.push(look);
    call("llmLoad");
    refresh(); look();
  });
}

const enc = new TextEncoder();
// only what the app's engine reads (llama-server's names)
const KEYS = ["messages", "temperature", "max_tokens", "top_p", "top_k", "min_p", "repeat_penalty", "repeat_last_n", "presence_penalty", "frequency_penalty",
  "dry_multiplier", "dry_base", "dry_allowed_length", "dry_penalty_last_n", "seed", "stop", "response_format", "chat_template_kwargs", "cache_prompt"];
let seq = 1 + Math.floor(Math.random() * 1e9);    // request ids (a new page doesn't mix with the last one's)
const jobs = new Map();
let tail = Promise.resolve();                       // one request at a time: the next goes to the app once the last has ended
let hideTimer = 0, HIDE_MS = 120000;
function letGoLater() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { hideTimer = 0; if (document.hidden && !jobs.size && (st.loaded || st.loading)) call("llmUnload"); }, HIDE_MS);
}
function plainError(m) {
  m = String(m == null ? "" : m).trim();
  if (/^busy$/i.test(m)) return "still finishing another answer. Try again in a moment.";
  return m || "something went wrong";
}
/* A request as llama-server takes it ({messages, max_tokens, response_format, stream …}),
   answered as llama-server answers: a Response streaming "data: {…}" lines. */
function chat(req, signal) {
  const x = active();
  if (!x) return Promise.reject(new Error("Add a model first (🧩 Your model in 🤖 AI brains)"));
  const body = {};
  KEYS.forEach((k) => { if (req && req[k] !== undefined) body[k] = req[k]; });
  const text = JSON.stringify(body);
  if (enc.encode(text).length > 1000000) return Promise.reject(new Error("This talk is too long for your model. Start a new one."));
  const id = seq++;
  const job = { id, x, started: false, stopping: false, gone: false, over: false, loading: false, beat: 0, wait: 0, ctl: null };
  let doneRes; const finished = new Promise((r) => { doneRes = r; });
  const prev = tail; tail = Promise.all([prev, finished]).then(() => {}, () => {});
  function raw(s) { if (job.gone || job.over) return; try { job.ctl.enqueue(enc.encode(s)); } catch (e) { /* the reader has gone */ } }
  function send(o) { raw("data: " + JSON.stringify(o) + "\n\n"); }
  function end() {
    if (job.over) return;
    job.over = true; jobs.delete(id);
    clearInterval(job.beat); clearTimeout(job.wait);
    if (job.loading) { job.loading = false; if (jobLoad === x) jobLoad = null; setState(); changed(); }
    try { job.ctl.close(); } catch (e) { /* already closed */ }
    doneRes();
    if (document.hidden && !jobs.size) letGoLater();          // 📴 the game was left while it answered
  }
  function stop() {
    if (job.over || job.stopping) return;
    job.stopping = true;
    if (!job.started) { end(); return; }
    call("llmStop", id);
    job.wait = setTimeout(end, 15000);                        // the app always says done; if it ever doesn't, it's over anyway
  }
  job.on = (d) => {
    if (d.ev === "load-start") {
      job.loading = true; jobLoad = x; job.t0 = Date.now(); setState(); changed();
      // reading a model from storage can take a while: tell 🤖 talk it's still working (a comment line: no data)
      const t0 = Date.now();
      job.beat = setInterval(() => { if (Date.now() - t0 > 300000) clearInterval(job.beat); else raw(": loading\n\n"); }, 15000);
    } else if (d.ev === "load") {
      clearInterval(job.beat);
      job.loading = false; if (jobLoad === x) jobLoad = null;
      if (d.how) st = Object.assign({}, st, { how: String(d.how) });
      note("Your model loaded: " + x.name + " · " + String(d.how || st.how || "") + " · " + Math.round((Date.now() - job.t0) / 100) / 10 + " s");
      refresh(); setState(); changed();
    } else if (d.ev === "progress") {
      if (!job.stopping) send({ prompt_progress: { processed: +d.processed || 0, total: +d.total || 0, cache: +d.cached || 0 } });
    } else if (d.ev === "delta") {
      if (!job.stopping && typeof d.text === "string" && d.text) send({ choices: [{ index: 0, delta: { content: d.text } }] });
    } else if (d.ev === "done") {
      // the speed of real answers only (a read-ahead writes 1 token: its numbers say little)
      if (d.timings && typeof d.timings === "object" && (+d.timings.predicted_n || 0) > 1) { lastSpeed = d.timings; logAnswer(x, d.timings); }
      if (!job.stopping) { send({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], timings: d.timings || {} }); raw("data: [DONE]\n\n"); }
      end();
    } else if (d.ev === "error") {
      if (d.memory) noRoom(d.message);                          // 📉 not loaded: the phone has no room for it now
      if (!job.stopping && !(signal && signal.aborted)) {
        const m = plainError(d.message);
        send({ error: { message: d.memory ? m : job.loading ? "Couldn't load " + x.name + ": " + m : m } });
      }
      end();
    }
  };
  const stream = new ReadableStream({
    start(c) { job.ctl = c; },
    cancel() { job.gone = true; stop(); }                     // the game stopped reading (it has what it needs)
  });
  if (signal) { if (signal.aborted) stop(); else signal.addEventListener("abort", stop, { once: true }); }
  prev.then(() => {
    if (job.over) return;
    jobs.set(id, job); job.started = true;
    let ok = true;
    try { if (can("llmChat")) window.IndiApp.llmChat(id, text); else ok = false; } catch (e) { ok = false; }
    if (!ok) { send({ error: { message: "The app couldn't take this request. Restart the app and try again." } }); end(); }
  });
  return Promise.resolve(new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } }));
}
/* 📋 how the last answer went, in numbers that say where the time went: the whole prompt, how much
   of it the model still had from the answer before (kept) and how much it read again, and the
   answer. (A rate alone misleads: reading 19 new tokens may take a second, which is no speed.) */
const n0 = (v) => Math.max(0, Math.round(+v || 0)).toLocaleString("en-US");
const sec = (ms) => ((+ms || 0) / 1000).toFixed((+ms || 0) < 10000 ? 1 : 0) + " s";
function timingText(t) {
  const read = +t.prompt_n || 0, kept = +t.cache_n || 0, wrote = +t.predicted_n || 0;
  return n0(read + kept) + " prompt tokens (" + n0(kept) + " kept, " + n0(read) + " read in " + sec(t.prompt_ms) +
    (read >= 64 ? ": " + Math.round(+t.prompt_per_second || 0) + "/s" : "") + "), " +
    n0(wrote) + " written in " + sec(t.predicted_ms) + " (" + (+t.predicted_per_second || 0).toFixed(1) + "/s)";
}
function speed() {
  const t = lastSpeed || st.speed; if (!t || !((+t.predicted_n || 0) > 1)) return "";
  return "last answer: " + timingText(t);
}
function note(m) { try { if (window.LVS && LVS.Log && LVS.Log.add) LVS.Log.add("info", m); } catch (e) { /* no log */ } }
function logAnswer(x, t) { note("Your model answered (" + x.name + "): " + timingText(t)); }

/* ---------- 🤖 AI brains → 🧩 Your model (in the app) ---------- */
const listeners = [];
function changed() { listeners.forEach((f) => { try { f(); } catch (e) { /* a listener's own problem */ } }); }
let msg = "", help = false, picking = 0, redoFn = () => {};
function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function gb(n) { n = +n || 0; return n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n <= 0 ? "0 MB" : Math.max(1, Math.round(n / 1048576)) + " MB"; }
const FIELD = "width:100%;box-sizing:border-box;margin:2px 0 6px;padding:5px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:12px system-ui;";
const HELP =
  '<div style="margin:4px 0 6px;padding:7px 8px;border-radius:8px;background:rgba(0,0,0,.25);font-size:11px;line-height:1.5">' +
  '<b>1. Get a model.</b> Models are <b>.gguf</b> files. On <b>huggingface.co</b>, search for a model\'s name with <b>GGUF</b> ' +
  '(for example "Qwen3 4B GGUF"), open <b>Files</b>, and pick a file ending in <b>Q4_K_M.gguf</b>: the best balance of size and quality.<br>' +
  '<b>2. Pick a size this phone can run.</b> 1–2 GB (1–3B models): quick. About 2.5 GB (4B): better answers, slower. ' +
  '5 GB and up (7–8B): slow, and may not load.<br>' +
  '<b>Good first choices:</b> Qwen3 1.7B (about 1.1 GB) · Llama 3.2 3B Instruct (about 2 GB) · Qwen3 4B or Gemma 3 4B (about 2.5 GB). ' +
  'Pick "Instruct" or chat versions, not "base".<br>' +
  '<b>3. Add it.</b> Either download the file with Chrome and tap <b>📂 Choose a file</b> (the app keeps its own copy: you can delete the download after), ' +
  'or copy the file\'s download link (the ⬇ next to it on Hugging Face) and paste it below. The app downloads it, also while you use other apps, ' +
  'and carries on if the line drops.<br>' +
  '<b>4. Tap 🧪 Test.</b> The first answer loads the model (a few seconds to a minute). After that it stays ready.<br>' +
  'The model and your talks stay on this phone. It works offline.</div>';
/* Models added before in the game's browser storage (src/own-model.js) are for the browser's
   engine: the app's engine can't open them there. Said once, in the panel; nothing is copied. */
const OLD_TOLD = "lvs-own-native-told";
let web = null;
function oldModels() {
  try { if (localStorage.getItem(OLD_TOLD)) return []; } catch (e) { return []; }
  try { return (web && web.list && web.list()) || []; } catch (e) { return []; }
}
function oldSeen() { try { localStorage.setItem(OLD_TOLD, "1"); } catch (e) { /* full */ } }
function settingsHtml(BTN) {
  const x = active(), t = st.task, run = !!(t && t.state === "running");
  let s = '<div style="opacity:.7;font-size:11px;margin-bottom:4px">Any model you like, running in the app on this phone: no Termux, no server, no Gemini key. ' +
    'One answer at a time, and the person you talk to comes first.</div>' +
    '<button type="button" data-c="ai-om-help" style="' + BTN + 'padding:2px 8px;margin-bottom:4px">📖 How to get a model' + (help ? ' ▴' : ' ▾') + '</button>' + (help ? HELP : '');
  const old = oldModels();
  if (old.length) {
    const size = old.reduce((a, y) => a + (+y.size || 0), 0);
    s += '<div style="margin:4px 0 6px;padding:6px 8px;border-radius:8px;background:rgba(255,200,90,.12);font-size:11px">' +
      'The app now has its own, faster engine. Your ' + (old.length === 1 ? 'model' : old.length + ' models') + ' from before (' + h(old.map((y) => y.name).join(", ")) + ') ' +
      (old.length === 1 ? 'was' : 'were') + ' kept for the old one, so ' + (old.length === 1 ? 'it doesn\'t' : 'they don\'t') + ' work here. Add ' + (old.length === 1 ? 'it' : 'them') + ' again below.<br>' +
      '<button type="button" data-c="ai-om-old-ok" style="' + BTN + 'padding:1px 8px;margin:4px 4px 0 0">OK</button>' +
      '<button type="button" data-c="ai-om-old-del" style="' + BTN + 'padding:1px 8px;margin-top:4px">🗑 Delete the old copies (' + gb(size) + ')</button></div>';
  }
  if (st.models.length) {
    s += '<div style="margin:4px 0 2px;font-weight:700">Your models</div>' + st.models.map((y) => {
      const on = y.id === st.active;
      return '<div style="display:flex;align-items:center;gap:4px;margin:2px 0;padding:4px 6px;border-radius:8px;background:' + (on ? 'rgba(92,225,255,.14)' : 'rgba(255,255,255,.04)') + '">' +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + h(y.name) + '">' + (on ? '✅ ' : '') + h(y.name) + ' <span style="opacity:.6">' + gb(y.size) + '</span></span>' +
        (on ? '' : '<button type="button" data-c="ai-om-use" data-m="' + h(y.id) + '" style="' + BTN + 'padding:1px 8px">Use</button>') +
        '<button type="button" data-c="ai-om-del" data-m="' + h(y.id) + '" title="Remove from this phone" style="' + BTN + 'padding:1px 8px">✕ Remove</button></div>';
    }).join("");
    if (x) s += '<div style="font-size:11px;opacity:.8;margin:2px 0 4px">' +
      (st.loaded === x.id ? '⚡ Loaded · 📱 runs in the app: ' + h(st.how || "on this phone") : state.phase === "load" ? '⏳ ' + h(state.msg) : 'Loads with the first answer.') +
      (speed() ? ' · ' + h(speed()) : '') + '</div>';
  } else {
    s += '<div style="margin:4px 0;font-size:12px">No model yet: add one below.</div>';
  }
  if (run) {
    s += '<div style="margin:4px 0">⏳ ' + h(state.msg.replace(/…$/, "")) + (t.total > 0 ? ' ' + state.pct + '%' : '…') +
      ' <button type="button" data-c="ai-om-stop" style="' + BTN + 'padding:1px 8px">Cancel</button></div>' +
      (t.kind === "download" ? '<div style="opacity:.6;font-size:11px">You can use other apps meanwhile: the download goes on.</div>' : '');
  } else {
    if (t && t.state === "error") s += '<div style="margin:4px 0;font-size:11px;color:#ffb3b3">❌ ' + h(String(t.error || "That didn't work").trim().replace(/[.!\s]+$/, "")) + (t.kind === "download" ? '. Tap ⬇ Download to try again.' : '.') + '</div>';
    s += '<div style="margin-top:4px;font-weight:700">Add a model</div>' +
      '<button type="button" data-c="ai-om-pick" style="' + BTN + 'margin:2px 4px 4px 0">📂 Choose a file</button>' +
      '<input id="om-url" placeholder="or paste a Hugging Face link (…/resolve/main/model-Q4_K_M.gguf)" style="' + FIELD + '">' +
      '<button type="button" data-c="ai-om-url" style="' + BTN + 'margin:0 4px 2px 0">⬇ Download</button>';
  }
  if (st.free > 0 || st.used > 0) s += '<div style="opacity:.6;font-size:11px;margin-top:4px">Space for models on this phone: ' + gb(st.free) + ' free · ' + gb(st.used) + ' used.</div>';
  if (msg) s += '<div style="margin-top:4px;font-size:11px">' + h(msg) + '</div>';
  s += '<button type="button" data-c="ai-test" style="' + BTN + 'margin-top:6px">🧪 Test</button>';
  return s;
}
// 🔗 the app takes links from Hugging Face only (it checks again itself)
function cleanUrl(u) {
  u = String(u || "").trim();
  u = u.replace(/^(https:\/\/(?:[\w-]+\.)*(?:huggingface\.co|hf\.co)\/[^?#]+?)\/blob\//i, "$1/resolve/");
  return u.replace(/[?#].*$/, "");
}
function hfLink(u) {
  try { const p = new URL(u); return p.protocol === "https:" && /(^|\.)(huggingface\.co|hf\.co)$/i.test(p.hostname) && p.pathname.length > 1; } catch (e) { return false; }
}
function redo() {
  const a = document.activeElement;
  if (a && a.id === "om-url") return;                 // never under the player's typing
  try { redoFn(); } catch (e) { /* the panel is gone */ }
}
function onClick(c, panel, rerender, btnEl) {
  redoFn = rerender || redoFn;
  if (c === "ai-om-help") { help = !help; redoFn(); return true; }
  if (c === "ai-om-pick") {
    msg = ""; picking = Date.now();
    call("llmImport");                                // Android's own file picker; the app copies the file and tells its progress
    window.addEventListener("focus", () => setTimeout(() => { if (picking && Date.now() - picking > 1000) picking = 0; }, 1500), { once: true });
    redoFn(); return true;
  }
  if (c === "ai-om-url") {
    const i = panel && panel.querySelector("#om-url"), u = cleanUrl(i ? i.value : "");
    if (!hfLink(u)) msg = "❌ Paste a download link from huggingface.co (it starts with https://huggingface.co/).";
    else if (st.models.some((y) => y.url && cleanUrl(y.url) === u)) msg = "❌ That model is already here.";
    else { msg = ""; call("llmDownload", u); refresh(); setState(); }
    if (i && !msg) i.value = "";
    redoFn(); return true;
  }
  if (c === "ai-om-stop") { call("llmCancelTask"); return true; }
  if (c === "ai-om-gpu" || c === "ai-om-restart") return true;       // (not in the app: its engine needs neither)
  if (c === "ai-om-old-ok") { oldSeen(); redoFn(); return true; }
  if (c === "ai-om-old-del") {
    const old = oldModels();
    if (old.length && confirm("Delete the old copies (" + old.map((y) => y.name).join(", ") + ") from the game's browser storage?")) {
      oldSeen(); msg = "⏳ Deleting the old copies…"; redoFn();
      Promise.all(old.map((y) => Promise.resolve(web && web._remove && web._remove(y.id)).catch(() => {})))
        .then(() => { msg = "🗑 The old copies are deleted."; redoFn(); });
    }
    return true;
  }
  const id = btnEl && btnEl.dataset.m;
  if (c === "ai-om-use") { call("llmUse", id); refresh(); setState(); msg = ""; redoFn(); return true; }
  if (c === "ai-om-del") {
    const y = st.models.find((m) => m.id === id);
    if (y && confirm("Remove " + y.name + " (" + gb(y.size) + ") from this phone?")) { call("llmRemove", id); refresh(); setState(); msg = "🗑 Removed " + y.name; redoFn(); }
    return true;
  }
  return false;
}
function editing() { return !!picking && Date.now() - picking < 600000; }

/* ---------- the app's news ---------- */
let prevTask = null, prevIds = "", sig = "";
function storeChanged() {
  refresh();
  const t = st.task, ids = st.models.map((y) => y.id).join(",");
  if (t) picking = 0;
  // a copy or download ended: say how
  if (prevTask && prevTask.state === "running" && !(t && t.state === "running")) {
    const added = st.models.filter((y) => prevIds.split(",").indexOf(y.id) < 0);
    if (added.length) msg = "✅ " + added[0].name + " added. Tap 🧪 Test.";
    else if (!(t && t.state === "error")) msg = prevTask.kind === "download" ? "Download stopped: tap ⬇ Download again to carry on." : "Stopped: nothing was added.";
  }
  prevTask = t; prevIds = ids;
  setState();
  waiters.slice().forEach((f) => f());
  changed();
  const now = [ids, st.active, st.loaded, st.loading, st.how, t && t.state, state.pct, Math.round((+st.free || 0) / 1e8), msg].join("|");
  if (now !== sig) { sig = now; redo(); }
}
/* 📉 the app did not load the model: too little free memory with the game's 3D as it is (the
   words say how much the 3D uses and what helps). Shown once a minute at most. */
let noRoomAt = 0;
function noRoom(words) {
  const w = String(words || "Not enough free memory for your model right now").slice(0, 400);
  msg = "📉 " + w + ".";
  if (Date.now() - noRoomAt <= 60000) note("📉 " + w);
  else {
    noRoomAt = Date.now();
    try { if (window.LVS && LVS.Log && LVS.Log.add) LVS.Log.add("warning", "Your model: " + w); } catch (e) { /* no log */ }
    try { if (window.showToast) window.showToast("📉 " + w, 7000); } catch (e) { /* no toast */ }
  }
  setState(); changed(); redo();
}
/* 🧩 the app let the model go: the phone was short of memory */
function memoryFreed(d) {
  const free = Math.round(+d.freeMb || 0);
  note("🧩 Freed your model: the phone was short of memory (" + free + " MB free" + (+d.lowMb > 0 ? ", Android's low mark " + Math.round(+d.lowMb) + " MB" : "") + ")" +
    (d.stopped ? ". The answer it was writing was stopped" : "") + ". It loads again with the next answer.");
  msg = "🧩 Your model was let go to save memory (" + free + " MB free). It loads again with the next answer.";
  if (d.again) {
    const words = "📱 The phone is short of memory with the game and your model together. Close other apps, or pick a smaller model in 🤖 AI brains.";
    try { if (window.LVS && LVS.Log && LVS.Log.add) LVS.Log.add("warning", words); } catch (e) { /* no log */ }
    try { if (window.showToast) window.showToast(words, 6000); } catch (e) { /* no toast */ }
  }
  refresh(); setState(); changed(); redo();
}
function onLlm(d) {
  const j = jobs.get(d.id);
  if (j) j.on(d);
}

/* ---------- start (only in the app with its engine) ---------- */
if (ON) {
  web = window.LVS.OwnModel || null;                  // src/own-model.js: kept for its old models' names (and deleting them)
  refresh(); prevTask = st.task; prevIds = st.models.map((y) => y.id).join(","); setState();
  window.addEventListener("indiapp", (e) => {
    try {
      let d = e && e.detail;
      if (typeof d === "string") d = JSON.parse(d);
      if (!d || typeof d !== "object") return;
      if (d.type === "llm-store") storeChanged();
      else if (d.type === "llm") onLlm(d);
      else if (d.type === "llm-memory") memoryFreed(d);
    } catch (err) { /* news the game doesn't understand */ }
  });
  /* 📴 switching to another app: a loaded model is 1–3 GB, and Android closes apps that hold
     a lot of memory in the background. So it is let go after 2 minutes away (unless it is
     answering), and loads again with the next answer. Not at once: loading it again costs
     seconds, and so does reading the whole talk again (what it kept in memory goes with it).
     When Android itself runs short of memory, the app lets it go at once (MainActivity). */
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (!jobs.size) letGoLater(); } else { clearTimeout(hideTimer); hideTimer = 0; }
  });
  // the app's engine needs no "all the cores" mode: the browser engine's choice, if made before, is dropped
  try { if (localStorage.getItem("lvs-coi") && web && web.fast) web.fast(false); } catch (e) { /* none */ }
  window.LVS.OwnModel = {
    supported: () => true, list, active, ready, chat, unload, fast: () => Promise.resolve(true), speed, state: () => state, loadedHow,
    settingsHtml, onClick, picked() {}, editing, onChange: (f) => listeners.push(f),
    _native: true, _web: web, _cleanUrl: cleanUrl, _state: () => st,          // (tests)
    _hideMs: (ms) => { HIDE_MS = +ms || 0; }
  };
}
