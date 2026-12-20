/* 🧩 LVS.OwnModel: a model of the player's own, any GGUF file, running inside the game
   (wllama: llama.cpp compiled for the browser, on the phone's graphics chip through
   WebGPU, else on its CPU). No Termux, no server, nothing sent anywhere: works offline.

   Two ways in, both kept on this device (the browser's private storage, OPFS):
   - 📂 a .gguf file already on the phone (the file picker: no permission needed);
   - 🔗 a download link (Hugging Face …/resolve/… or any https link ending .gguf):
     downloaded over several connections, resumed if the line drops.
   Several models can be kept; one is used. The 🤖 AI brains panel (js/06k-brain.js)
   shows this as "🧩 Your model" and sends it the same requests as 📱 Termux / PC:
   wllama understands llama-server's requests and streams the same progress back.
   Whatever the model, the game's own child-safety checks run on every answer
   (js/06k-brain.js guardInput / guardAnswer / guardMind), as for every other AI.

   LVS.OwnModel.list() / active() / ready() / chat(request, signal) -> Response (SSE)
   LVS.OwnModel.settingsHtml(BTN) / onClick(c, panel, rerender) / picked(input) */
import WASM from "@wllama/wllama/esm/wasm/wllama.wasm?url";

const KEY = "lvs-own-models";        // {active, list: [{id, name, size, from: "file"|"url", url?, file?, at}]}: this device only (src/online.js NOT_SAVED)
const DIR = "lvs-models";            // the picked files, in the browser's private storage
const FLAG = "lvs-coi";              // ask sw.js to make the page cross-origin isolated: all the CPU's cores
const CTX = 6144;                    // the world + who they are + the talk so far (measured: 3,000–4,500 tokens)

/* ---------------- what's kept ---------------- */
function meta() {
  let m = null;
  try { m = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  m = m && Array.isArray(m.list) ? m : { active: "", list: [] };
  return m;
}
function saveMeta(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} }
function list() { return meta().list; }
function active() { const m = meta(); return m.list.find((x) => x.id === m.active) || null; }
function supported() { return !!(navigator.storage && navigator.storage.getDirectory) && typeof WebAssembly === "object"; }
function dir() { return navigator.storage.getDirectory().then((r) => r.getDirectoryHandle(DIR, { create: true })); }
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function keep() { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }   // ask the browser not to clear it when space runs low
function space() {
  if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
  return navigator.storage.estimate().then((e) => ({ used: e.usage || 0, free: Math.max(0, (e.quota || 0) - (e.usage || 0)) }), () => null);
}
// wllama itself loads only for players who use their own model (its own chunk of the build)
let lib = null, mm = null;
function wllama() { return lib || (lib = import("@wllama/wllama").catch((e) => { lib = null; throw e; })); }
function models() { return wllama().then((L) => mm || (mm = new L.ModelManager())); }

/* 🔗 a Hugging Face page link works too: …/blob/main/x.gguf → …/resolve/main/x.gguf */
function cleanUrl(u) {
  u = String(u || "").trim();
  u = u.replace(/^(https:\/\/huggingface\.co\/[^?#]+?)\/blob\//, "$1/resolve/");
  u = u.replace(/[?#].*$/, "");
  return u;
}

/* ---------------- adding and removing ---------------- */
function magic(file) {
  return file.slice(0, 4).arrayBuffer().then((b) => String.fromCharCode.apply(null, new Uint8Array(b)) === "GGUF");
}
function addFile(file, progress) {
  if (!file) return Promise.reject(new Error("No file chosen"));
  if (!/\.gguf$/i.test(file.name)) return Promise.reject(new Error(file.name + " isn't a .gguf model file"));
  const id = newId(), name = id + ".gguf";
  keep();
  return magic(file).then((ok) => {
    if (!ok) throw new Error(file.name + " doesn't look like a GGUF model (it may be damaged or still downloading)");
    return space();
  }).then((s) => {
    if (s && s.free && s.free < file.size * 1.05) throw new Error("Not enough space for " + gb(file.size) + " (" + gb(s.free) + " free for the game)");
    return dir();
  }).then((d) => d.getFileHandle(name, { create: true }).then((fh) => fh.createWritable()).then((w) => {
    let done = 0, last = 0;
    const count = new TransformStream({ transform(chunk, ctl) {
      done += chunk.byteLength; ctl.enqueue(chunk);
      if (progress && Date.now() - last > 250) { last = Date.now(); progress(done / file.size); }
    } });
    return file.stream().pipeThrough(count).pipeTo(w);
  }).catch((e) => d.removeEntry(name).catch(() => {}).then(() => { throw e; })))
    .then(() => {
      const m = meta();
      m.list.push({ id, name: file.name, size: file.size, from: "file", file: name, at: Date.now() });
      if (!m.active) m.active = id;
      saveMeta(m);
      return id;
    });
}
let dlCtl = null;
function addUrl(url, progress) {
  url = cleanUrl(url);
  if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/)\S+\.gguf$/i.test(url)) return Promise.reject(new Error("Paste a download link that ends in .gguf (on Hugging Face: the file's ⬇ download link)"));
  if (list().some((x) => x.url === url)) return Promise.reject(new Error("That model is already here"));
  keep();
  dlCtl = window.AbortController ? new AbortController() : null;
  return models().then((M) => M.downloadModel(url, {
    signal: dlCtl ? dlCtl.signal : undefined,
    progressCallback: ({ loaded, total }) => { if (progress && total) progress(loaded / total); }
  })).then((model) => {
    dlCtl = null;
    const m = meta(), id = newId();
    m.list.push({ id, name: decodeURIComponent(url.split("/").pop()), size: model.size, from: "url", url, at: Date.now() });
    if (!m.active) m.active = id;
    saveMeta(m);
    return id;
  }, (e) => { dlCtl = null; throw e; });
}
function stopDownload() { if (dlCtl) dlCtl.abort(); }
function remove(id) {
  const m = meta(), x = m.list.find((y) => y.id === id);
  if (!x) return Promise.resolve();
  const gone = x.from === "file" ? dir().then((d) => d.removeEntry(x.file)).catch(() => {})
    : models().then((M) => M.getModels({ includeInvalid: true })).then((ms) => { const f = ms.find((y) => y.url === x.url); return f && f.remove(); }).catch(() => {});
  return (loadedId === id ? unload() : Promise.resolve()).then(() => gone).then(() => {
    const n = meta();
    n.list = n.list.filter((y) => y.id !== id);
    if (n.active === id) n.active = n.list.length ? n.list[0].id : "";
    saveMeta(n);
  });
}
/* 🎮 the graphics chip: the 3D world already uses it, and on a phone the two can't share it well
   (Android resets the game's picture: it flickers, textures go black). So phones use the CPU
   unless the player turns the graphics chip on; computers use it by default. */
function phone() { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } }
function gpuOn() { const m = meta(); return !!navigator.gpu && (typeof m.gpu === "boolean" ? m.gpu : !phone()); }
function setGpu(on) { const m = meta(); m.gpu = !!on; saveMeta(m); }
function use(id) { const m = meta(); if (m.list.some((x) => x.id === id)) { m.active = id; saveMeta(m); } }

/* ---------------- the engine ---------------- */
let wl = null, loadedId = "", loading = null, how = "", noJson = {}, lastSpeed = null;
const state = { phase: "", pct: 0, msg: "" };       // what the panel shows: "load", "copy", "download"
// wllama's own notes go to the console as warnings: the game shows what matters in the panel
const QUIET = { debug() {}, log() {}, warn: (...a) => console.warn(...a), error: (...a) => console.warn(...a) };
function engine() {
  if (wl) return Promise.resolve(wl);
  return Promise.all([wllama(), models()]).then(([L, M]) => wl || (wl = new L.Wllama({ default: WASM }, { suppressNativeLog: true, allowOffline: true, modelManager: M, logger: QUIET })));
}
function blobsOf(x) {
  if (x.from === "file") return dir().then((d) => d.getFileHandle(x.file)).then((fh) => fh.getFile()).then((f) => [f], () => { throw new Error(x.name + " is missing from this device: add it again"); });
  return models().then((M) => M.getModels()).then((ms) => {
    const f = ms.find((y) => y.url === x.url);
    if (!f) throw new Error(x.name + " isn't fully downloaded: remove it and add the link again");
    return f.open();
  });
}
function unload() {
  const w = wl; loadedId = ""; how = "";
  return w && w.isModelLoaded() ? w.exit().catch(() => {}) : Promise.resolve();
}
// the chosen model, loaded (once: later requests reuse it)
function ready() {
  const x = active();
  if (!x) return Promise.reject(new Error("Add a model first (🧩 Your model in 🤖 AI brains)"));
  if (loadedId === x.id && wl && wl.isModelLoaded()) return Promise.resolve(wl);
  if (loading && loading.id === x.id) return loading.p;
  const p = (loading ? loading.p.catch(() => {}) : Promise.resolve()).then(unload).then(() => Promise.all([blobsOf(x), engine()])).then(([blobs, w]) => {
    state.phase = "load"; state.msg = "Loading " + x.name + "…"; changed();
    const gpu = gpuOn();
    /* room for a talk: the world (about 1,300 tokens) + who they are + the talk so far (3,000–4,500 in all);
       its memory kept at 8 bits (half the size, hardly any difference), small batches so the talk bubble
       hears how far it has read every few seconds even on a slow CPU */
    const base = { n_ctx: CTX, n_batch: 256, n_ubatch: 128, flash_attn: true, cache_type_k: "q8_0", cache_type_v: "q8_0" };   // (ubatch 128: less working memory: the game, the model and the voices share one tab's memory)
    const go = (o) => w.loadModel(blobs, Object.assign({}, base, o));
    const cpu = { n_gpu_layers: 0 };
    // (the graphics chip if chosen; if it can't take the model,) the CPU; if that fails, plainer settings, then less room
    return (gpu ? go({}).then(() => "gpu") : Promise.reject(new Error("cpu")))
      .catch(() => unload().then(() => go(cpu)).then(() => "cpu"))
      .catch(() => unload().then(() => go(Object.assign({}, cpu, { flash_attn: false, cache_type_k: "f16", cache_type_v: "f16" }))).then(() => "cpu"))
      .catch(() => unload().then(() => go(Object.assign({}, cpu, { flash_attn: false, cache_type_k: "f16", cache_type_v: "f16", n_ctx: 4096 }))).then(() => "cpu"))
      .then((where) => {
        loadedId = x.id;
        const cores = w.isMultithread() ? (w.nbThreads || 2) : 1;                 // half the phone's cores: the rest keep the game running
        how = where === "gpu" ? "graphics chip (WebGPU)" : "CPU, " + cores + (cores === 1 ? " core" : " cores");
        state.phase = ""; state.msg = ""; changed();
        return w;
      });
  }).catch((e) => { state.phase = ""; state.msg = ""; loadedId = ""; changed(); throw new Error("Couldn't load " + x.name + ": " + (e.message || e)); })
    .finally(() => { if (loading && loading.p === p) loading = null; });
  loading = { id: x.id, p };
  return p;
}
const enc = new TextEncoder();
/* A request as llama-server takes it ({messages, max_tokens, response_format, stream …}),
   answered as llama-server answers: a Response streaming "data: {…}" lines. */
function chat(req, signal) {
  return ready().then((w) => {
    const id = loadedId, body = Object.assign({}, req, { stream: true, abortSignal: signal });
    delete body.model;
    if (noJson[id]) delete body.response_format;
    const tooHard = (e) => !!body.response_format && /sampler|grammar/i.test(String(e && e.message || e));
    const stream = new ReadableStream({
      start(ctl) {
        const send = (o) => ctl.enqueue(enc.encode("data: " + JSON.stringify(o) + "\n\n"));
        let sent = 0;
        const run = async () => {
          try {
            const it = await w.createChatCompletion(body);
            for await (const ch of it) {
              send(ch);
              const d = ch.choices && ch.choices[0] && ch.choices[0].delta;
              if (d && d.content) sent++;                // (progress before the answer doesn't count: a retry sends it again)
              if (ch.timings) lastSpeed = ch.timings;
            }
          } catch (e) {
            // a model whose vocabulary can't follow the JSON rule: ask again without it (the game reads the JSON out of the text)
            if (sent || !tooHard(e)) throw e;
            noJson[id] = true; delete body.response_format;
            return run();
          }
        };
        run().then(() => ctl.enqueue(enc.encode("data: [DONE]\n\n")), (e) => {
          if (signal && signal.aborted) return;
          send({ error: { message: String(e && e.message || e).replace(/^Model returned an error: /, "") } });
        }).finally(() => { try { ctl.close(); } catch (e) {} });
      }
    });
    return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
  });
}
function speed() {
  const t = lastSpeed; if (!t) return "";
  return "last answer: read " + Math.round(t.prompt_per_second || 0) + ", wrote " + (t.predicted_per_second || 0).toFixed(1) + " tokens a second";
}

/* ⚡ all the CPU's cores need the page to be "cross-origin isolated": sw.js adds the two
   headers that do it, only for players who use their own model, from the next start */
function fast(on) {
  try { if (on) localStorage.setItem(FLAG, "1"); else { localStorage.removeItem(FLAG); localStorage.removeItem(TRIED); } } catch (e) {}
  if (!navigator.serviceWorker) return Promise.resolve(false);
  // resolves once the service worker has kept the choice (or after 3 s, whatever happens)
  const told = navigator.serviceWorker.ready.then((r) => new Promise((res) => {
    if (!r.active) return res(false);
    const ch = new MessageChannel();
    ch.port1.onmessage = () => res(true);
    r.active.postMessage({ lvsCoi: !!on }, [ch.port2]);
  }));
  return Promise.race([told, new Promise((res) => setTimeout(() => res(false), 3000))]).catch(() => false)
    .then((ok) => { if (ok && on && inApp) try { localStorage.setItem(TRIED, "1"); } catch (e) {} return ok; });
}
/* 📱 The Android app's view (src/app.js) may never give the page all the cores, whatever the
   service worker sends. There the "Restart now" offer is made once: when the game has started
   again with the choice kept and still has 1 core, it says so plainly and stops asking. */
const TRIED = "lvs-coi-app", inApp = !!(window.LVS && window.LVS.App && window.LVS.App.inApp);
let appOneCore = false;
try {
  if (self.crossOriginIsolated) localStorage.removeItem(TRIED);
  else appOneCore = inApp && !!localStorage.getItem(FLAG) && !!localStorage.getItem(TRIED);
} catch (e) {}
/* 📴 switching to another app: Android closes apps that hold a lot of memory in the background,
   and a loaded model is 1–3 GB. So it is let go when the game is hidden, and loads again
   (a few seconds, from the phone's storage) with the next answer. */
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (wl && (loadedId || loading)) { unload(); if (loading) loading.p.then(() => { if (document.hidden) unload(); }, () => {}); }
});
// every start: remind the service worker (a message can be missed while it updates)
try {
  const want = !!localStorage.getItem(FLAG);
  if (want !== !!self.crossOriginIsolated) fast(want);
} catch (e) {}

/* ---------------- 🤖 AI brains → 🧩 Your model ---------------- */
const listeners = [];
function changed() { listeners.forEach((f) => { try { f(); } catch (e) {} }); }
let msg = "", busy = "", help = false, free = null;
function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function gb(n) { return n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : Math.max(1, Math.round(n / 1048576)) + " MB"; }
const FIELD = "width:100%;box-sizing:border-box;margin:2px 0 6px;padding:5px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:12px system-ui;";
const HELP =
  '<div style="margin:4px 0 6px;padding:7px 8px;border-radius:8px;background:rgba(0,0,0,.25);font-size:11px;line-height:1.5">' +
  '<b>1. Get a model.</b> Models are <b>.gguf</b> files. On <b>huggingface.co</b>, search for a model\'s name with <b>GGUF</b> ' +
  '(for example "Qwen3 4B GGUF"), open <b>Files</b>, and pick a file ending in <b>Q4_K_M.gguf</b>: the best balance of size and quality.<br>' +
  '<b>2. Pick a size this phone can run.</b> 1–2 GB (1–3B models): quick. About 2.5 GB (4B): better answers, slower. ' +
  '5 GB and up (7–8B): slow, and may not load.<br>' +
  '<b>Good first choices:</b> Qwen3 1.7B (about 1.1 GB) · Llama 3.2 3B Instruct (about 2 GB) · Qwen3 4B or Gemma 3 4B (about 2.5 GB). ' +
  'Pick "Instruct" or chat versions, not "base".<br>' +
  '<b>3. Add it.</b> Either download the file with Chrome and tap <b>📂 Choose a file</b>, or copy the file\'s download link ' +
  '(the ⬇ next to it on Hugging Face) and paste it below: the game downloads it, and carries on if the line drops.<br>' +
  '<b>4. Tap 🧪 Test.</b> The first answer loads the model (a few seconds to a minute); after that it stays ready.<br>' +
  'The model and your talks stay on this phone; it works offline. Keep the game open while a model downloads.</div>';
function settingsHtml(BTN) {
  if (!supported()) return '<div style="color:#ff9a9a">This browser can\'t keep a model (no private storage). Use Chrome.</div>';
  if (free === null) { free = undefined; space().then((s) => { free = s; changed(); }); }
  const m = meta(), x = active();
  let s = '<div style="opacity:.7;font-size:11px;margin-bottom:4px">Any model you like, running inside the game on this phone: no Termux, no server, no Gemini key. ' +
    'One answer at a time, and the person you talk to comes first.</div>' +
    '<button type="button" data-c="ai-om-help" style="' + BTN + 'padding:2px 8px;margin-bottom:4px">📖 How to get a model' + (help ? ' ▴' : ' ▾') + '</button>' + (help ? HELP : '');
  if (m.list.length) {
    s += '<div style="margin:4px 0 2px;font-weight:700">Your models</div>' + m.list.map((y) => {
      const on = y.id === m.active;
      return '<div style="display:flex;align-items:center;gap:4px;margin:2px 0;padding:4px 6px;border-radius:8px;background:' + (on ? 'rgba(92,225,255,.14)' : 'rgba(255,255,255,.04)') + '">' +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + h(y.name) + '">' + (on ? '✅ ' : '') + h(y.name) + ' <span style="opacity:.6">' + gb(y.size) + '</span></span>' +
        (on ? '' : '<button type="button" data-c="ai-om-use" data-m="' + h(y.id) + '" style="' + BTN + 'padding:1px 8px">Use</button>') +
        '<button type="button" data-c="ai-om-del" data-m="' + h(y.id) + '" style="' + BTN + 'padding:1px 8px">🗑</button></div>';
    }).join("");
    if (x) s += '<div style="font-size:11px;opacity:.8;margin:2px 0 4px">' + (loadedId === x.id ? '⚡ Loaded, on the ' + h(how) + (speed() ? ' · ' + h(speed()) : '') : state.phase === "load" ? '⏳ ' + h(state.msg) : 'Loads with the first answer.') + '</div>';
  } else {
    s += '<div style="margin:4px 0;font-size:12px">No model yet: add one below.</div>';
  }
  if (busy) {
    s += '<div style="margin:4px 0">⏳ ' + h(busy) + (state.phase === "download" ? ' <button type="button" data-c="ai-om-stop" style="' + BTN + 'padding:1px 8px">Stop</button>' : '') + '</div>';
  } else {
    s += '<div style="margin-top:4px;font-weight:700">Add a model</div>' +
      '<input id="om-file" type="file" accept=".gguf,application/octet-stream" style="display:none" onchange="LVS.OwnModel.picked(this)">' +
      '<button type="button" data-c="ai-om-pick" style="' + BTN + 'margin:2px 4px 4px 0">📂 Choose a file</button>' +
      '<input id="om-url" placeholder="or paste a download link (…/resolve/main/model-Q4_K_M.gguf)" style="' + FIELD + '">' +
      '<button type="button" data-c="ai-om-url" style="' + BTN + 'margin:0 4px 2px 0">⬇ Download</button>';
  }
  if (free) s += '<div style="opacity:.6;font-size:11px;margin-top:4px">Space for models on this phone: ' + gb(free.free) + ' free · ' + gb(free.used) + ' used by the game.</div>';
  const cores = Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) / 2));
  if (!self.crossOriginIsolated && !gpuOn()) s += appOneCore
    ? '<div style="margin-top:6px;opacity:.7;font-size:11px">⚡ Inside the Android app the model uses 1 core, so its answers take longer than in Chrome.</div>'
    : '<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(255,200,90,.12);font-size:11px">⚡ The model uses only 1 core until the game restarts once; then it uses ' + cores +
    ' (the rest keep the game running). <button type="button" data-c="ai-om-restart" style="' + BTN + 'padding:2px 8px">🔄 Restart now</button></div>';
  if (navigator.gpu) s += '<div style="margin-top:6px"><button type="button" data-c="ai-om-gpu" style="' + BTN + 'padding:2px 8px">🎮 Graphics chip: ' + (gpuOn() ? 'on' : 'off') + '</button> <span style="opacity:.65;font-size:11px">' +
    (gpuOn() ? 'Faster, but on a phone the game\'s picture can flicker or go black (restart the game if it does).' : 'Off: the CPU thinks, the graphics chip draws the city.') + '</span></div>';
  if (msg) s += '<div style="margin-top:4px;font-size:11px">' + h(msg) + '</div>';
  s += '<button type="button" data-c="ai-test" style="' + BTN + 'margin-top:6px">🧪 Test</button>';
  return s;
}
let redoFn = () => {};
function work(label, phase, p, ok) {
  busy = label; state.phase = phase; msg = ""; redoFn();
  return p.then((r) => { busy = ""; state.phase = ""; msg = ok(r); free = null; redoFn(); },
    (e) => { busy = ""; state.phase = ""; msg = e && e.name === "AbortError" ? "Download stopped: tap ⬇ Download again to carry on" : "❌ " + (e.message || e); free = null; redoFn(); });
}
function pct(label) { let last = -1; return (p) => { const n = Math.floor(p * 100); if (n === last) return; last = n; busy = label + " " + n + "%"; redoFn(); }; }
let picking = 0;
function picked(inp) {
  picking = 0;
  const f = inp && inp.files && inp.files[0];
  if (!f) return;
  inp.value = "";
  work("Copying " + f.name + "…", "copy", addFile(f, pct("Copying " + f.name + "…")), () => "✅ " + f.name + " added. Tap 🧪 Test.");
}
function onClick(c, panel, rerender, btnEl) {
  redoFn = rerender || redoFn;
  if (c === "ai-om-help") { help = !help; redoFn(); return true; }
  if (c === "ai-om-pick") {
    const i = panel && panel.querySelector("#om-file"); if (!i) return true;
    // the 👥 Cast panel isn't redrawn while the phone's file picker is open (the choice would land on a replaced input)
    picking = Date.now(); i.click();
    window.addEventListener("focus", () => setTimeout(() => { if (picking && Date.now() - picking > 1000) picking = 0; }, 1500), { once: true });
    return true;
  }
  if (c === "ai-om-url") {
    const i = panel && panel.querySelector("#om-url"), u = i ? i.value : "";
    work("Downloading…", "download", addUrl(u, pct("Downloading…")), () => "✅ Downloaded. Tap 🧪 Test.");
    return true;
  }
  if (c === "ai-om-stop") { stopDownload(); return true; }
  if (c === "ai-om-gpu") { setGpu(!gpuOn()); unload(); msg = ""; redoFn(); return true; }
  if (c === "ai-om-restart") {
    busy = "Restarting…"; redoFn();
    // the service worker keeps the choice first, then the game starts again (cross-origin isolated: all the cores)
    fast(true).then(() => location.reload());
    return true;
  }
  const id = btnEl && btnEl.dataset.m;
  if (c === "ai-om-use") { use(id); unload(); msg = ""; redoFn(); return true; }
  if (c === "ai-om-del") {
    const x = list().find((y) => y.id === id);
    if (x && confirm("Delete " + x.name + " (" + gb(x.size) + ") from this phone?")) work("Deleting…", "", remove(id), () => "🗑 Deleted " + x.name);
    return true;
  }
  return false;
}
function editing() { return !!busy || !!picking && Date.now() - picking < 600000; }

window.LVS = window.LVS || {};
window.LVS.OwnModel = {
  supported, list, active, ready, chat, unload, fast, speed, state: () => state, loadedHow: () => (loadedId ? how : ""),
  settingsHtml, onClick, picked, editing, onChange: (f) => listeners.push(f),
  _addFile: addFile, _addUrl: addUrl, _remove: remove, _cleanUrl: cleanUrl          // (tests)
};
