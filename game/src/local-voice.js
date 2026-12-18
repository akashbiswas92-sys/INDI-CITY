/* 🔊 LVS.LocalVoice: the on-device voices (src/tts-worker.js, Supertonic 3).
   The worker starts only when a voice is first needed, so players who don't
   use the AI on their phone never download it.

   LVS.LocalVoice.speak(text, { voice: "F1".."F5" | "M1".."M5", lang, speed, base })
     -> Promise<{ pcm: Float32Array, rate }>
   LVS.LocalVoice.load(base, onProgress(0..1)) -> Promise (downloads / opens the model)
   LVS.LocalVoice.state() -> "idle" | "loading" | "ready" | "error: …" */
const DEFAULT_BASE = "https://huggingface.co/Supertone/supertonic-3/resolve/724fb5abbf5502583fb520898d45929e62f02c0b/";
let worker = null, seq = 0, state = "idle", progress = 0;
const waiting = {};

function start() {
  if (worker) return worker;
  worker = new Worker(new URL("./tts-worker.js", import.meta.url), { type: "module" });
  worker.onmessage = (e) => {
    const r = e.data, w = waiting[r.id]; if (!w) return;
    if (r.progress !== undefined) { progress = r.progress; if (w.onProgress) w.onProgress(r.progress); return; }
    delete waiting[r.id];
    if (r.error) { state = "error: " + r.error; w.reject(new Error(r.error)); } else { state = "ready"; w.resolve(r); }
  };
  worker.onerror = (e) => {
    state = "error: " + (e.message || "the voice worker failed");
    Object.keys(waiting).forEach((k) => { waiting[k].reject(new Error(state)); delete waiting[k]; });
    worker = null;
  };
  return worker;
}
function ask(msg, onProgress) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting[id] = { resolve, reject, onProgress };
    if (state !== "ready") state = "loading";
    start().postMessage(Object.assign({ id }, msg));
  });
}
function baseOf(b) { b = String(b || "").trim() || DEFAULT_BASE; return /\/$/.test(b) ? b : b + "/"; }

window.LVS = window.LVS || {};
window.LVS.LocalVoice = {
  DEFAULT_BASE,
  VOICES: { women: ["F1", "F2", "F3", "F4", "F5"], men: ["M1", "M2", "M3", "M4", "M5"] },
  load: (base, onProgress) => ask({ type: "load", base: baseOf(base) }, onProgress),
  speak: (text, o) => { o = o || {}; return ask({ type: "speak", base: baseOf(o.base), text: String(text || ""), voice: o.voice, lang: o.lang, speed: o.speed, steps: o.steps }); },
  state: () => state,
  progress: () => progress
};
