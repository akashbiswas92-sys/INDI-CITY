/* 🔊 On-device voices (Supertonic 3, 31 languages incl. Hindi) in a Web Worker,
   so speech is made off the main thread and the 3D world keeps its frame rate.
   Driven by src/local-voice.js (LVS.LocalVoice); used by js/06k-brain.js when
   the 🤖 AI runs on this phone.

   The same pipeline as Supertone's own package (pip "supertonic" 1.3.1,
   core.py): text -> unicode ids -> duration predictor -> text encoder ->
   N denoising steps of the vector estimator -> vocoder -> 44.1 kHz audio.
   Model files (about 400 MB, Hugging Face "Supertone/supertonic-3", or a folder
   of the same layout on the phone) are downloaded once and kept in the
   browser's Cache Storage ("lvs-voice-supertonic3"), so it works offline after. */
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };
// one thread, always: on a cross-origin-isolated page (🧩 Your model's ⚡ all-cores mode) onnxruntime's
// extra threads never started inside this worker and the first model waited for them forever
ort.env.wasm.numThreads = 1;

const CACHE = "lvs-voice-supertonic3";
const FILES = ["onnx/tts.json", "onnx/unicode_indexer.json", "onnx/duration_predictor.onnx", "onnx/text_encoder.onnx", "onnx/vector_estimator.onnx", "onnx/vocoder.onnx"];
const SIZES = { "onnx/duration_predictor.onnx": 3.7e6, "onnx/text_encoder.onnx": 36.4e6, "onnx/vector_estimator.onnx": 256.5e6, "onnx/vocoder.onnx": 101.4e6 };   // bytes, measured (about 400 MB)
let base = "", model = null, loading = null;
const styles = {};

/* ---------- files, kept for offline use ---------- */
async function getFile(path, onBytes) {
  const url = base + path;
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { /* no Cache Storage (private mode): just download */ }
  let res = cache ? await cache.match(url) : null;
  if (!res) {
    const net = await fetch(url);
    if (!net.ok) throw new Error("couldn't download " + path + " (" + net.status + ")");
    if (cache) { try { await cache.put(url, net.clone()); } catch (e) { /* storage full: carry on without keeping it */ } }
    res = net;
  }
  if (!onBytes || !res.body) return res.arrayBuffer();
  const reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onBytes(got);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}
function load(b, progress) {
  if (model && b === base) return Promise.resolve(model);
  if (loading && b === base) return loading;
  base = b; model = null;
  loading = (async () => {
    const total = Object.values(SIZES).reduce((a, x) => a + x, 0);
    const done = {};
    const tell = () => progress(Math.min(1, Object.values(done).reduce((a, x) => a + x, 0) / total));
    const dec = new TextDecoder();
    const cfgs = JSON.parse(dec.decode(await getFile(FILES[0])));
    const indexer = JSON.parse(dec.decode(await getFile(FILES[1])));
    const opt = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
    const sess = [];
    for (const f of FILES.slice(2)) {
      const buf = await getFile(f, (n) => { done[f] = n; tell(); });
      done[f] = SIZES[f]; tell();
      sess.push(await ort.InferenceSession.create(new Uint8Array(buf), opt));
    }
    // every voice's style, kept for offline use: a child's voice ("F3~1") is made from the men's too
    await Promise.all(["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"].map((v) => getFile("voice_styles/" + v + ".json").catch(() => null)));
    model = { cfgs, indexer, dp: sess[0], enc: sess[1], est: sess[2], voc: sess[3],
      sr: cfgs.ae.sample_rate, chunk: cfgs.ae.base_chunk_size * cfgs.ttl.chunk_compress_factor, ldim: cfgs.ttl.latent_dim * cfgs.ttl.chunk_compress_factor };
    return model;
  })();
  loading.catch(() => { loading = null; base = ""; });
  return loading;
}
async function styleOf(name) {
  if (styles[base + name]) return styles[base + name];
  // 🧒 "F3~0.5": a woman's voice moved further from the men's (style + k × (style − the men's average)): lighter, younger
  const kid = /^(F\d)~([\d.]+)$/.exec(name);
  if (kid) {
    const f = await styleOf(kid[1]), k = +kid[2], men = await Promise.all(["M1", "M2", "M3", "M4", "M5"].map(styleOf));
    const push = (key) => {
      const d = f[key].data, out = new Float32Array(d.length);
      for (let i = 0; i < d.length; i++) { let m = 0; for (const M of men) m += M[key].data[i]; m /= men.length; out[i] = d[i] + k * (d[i] - m); }
      return new ort.Tensor("float32", out, f[key].dims);
    };
    return (styles[base + name] = { ttl: push("ttl"), dp: push("dp") });
  }
  const j = JSON.parse(new TextDecoder().decode(await getFile("voice_styles/" + name + ".json")));
  const t = (s) => new ort.Tensor("float32", Float32Array.from(s.data.flat(Infinity)), s.dims);
  return (styles[base + name] = { ttl: t(j.style_ttl), dp: t(j.style_dp) });
}

/* ---------- text, as core.py's UnicodeProcessor prepares it ---------- */
const EMOJI = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;
const SYMBOLS = { "\u2013": "-", "\u2011": "-", "\u2014": "-", "\u00af": " ", "_": " ", "\u201c": '"', "\u201d": '"', "\u2018": "'", "\u2019": "'", "\u00b4": "'", "`": "'",
  "[": " ", "]": " ", "|": " ", "/": " ", "#": " ", "→": " ", "←": " " };
function prep(text, lang) {
  let t = text.normalize("NFKD").replace(EMOJI, "");
  for (const k in SYMBOLS) t = t.split(k).join(SYMBOLS[k]);
  t = t.replace(/[♥☆♡©\\]/g, "").replace(/@/g, " at ").replace(/e\.g\.,/g, "for example, ").replace(/i\.e\.,/g, "that is, ")
    .replace(/ ([,.!?;:'])/g, "$1").replace(/(["'`])\1+/g, "$1").replace(/\s+/g, " ").trim();
  if (!/[.!?;:,'")\]}…。」』】〉》›»]$/.test(t)) t += ".";
  return "<" + lang + ">" + t + "</" + lang + ">";
}
// sentences, joined up to 300 characters (utils.chunk_text)
function chunks(text) {
  const out = [];
  let cur = "";
  for (const s of text.split(/(?<!Mr\.)(?<!Mrs\.)(?<!Ms\.)(?<!Dr\.)(?<!\b[A-Z]\.)(?<=[.!?])\s+/)) {
    const x = s.trim(); if (!x) continue;
    if (cur.length + x.length + 1 <= 300) cur += (cur ? " " : "") + x;
    else { if (cur) out.push(cur); cur = x; }
  }
  if (cur) out.push(cur);
  return out;
}
function randn() { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); }

/* ---------- one chunk: core.py Supertonic.__call__ ---------- */
async function speakChunk(m, st, text, lang, speed, steps) {
  const ids = [];
  for (const ch of prep(text, lang)) { const cp = ch.codePointAt(0), i = cp < m.indexer.length ? m.indexer[cp] : -1; if (i >= 0) ids.push(i); }
  const L = ids.length;
  const textIds = new ort.Tensor("int64", BigInt64Array.from(ids, (v) => BigInt(v)), [1, L]);
  const textMask = new ort.Tensor("float32", new Float32Array(L).fill(1), [1, 1, L]);
  const dur = (await m.dp.run({ text_ids: textIds, style_dp: st.dp, text_mask: textMask })).duration.data[0] / speed;
  const emb = (await m.enc.run({ text_ids: textIds, style_ttl: st.ttl, text_mask: textMask })).text_emb;
  const wavLen = Math.floor(dur * m.sr), lat = Math.max(1, Math.floor((dur * m.sr + m.chunk - 1) / m.chunk));
  const latLen = Math.floor((wavLen + m.chunk - 1) / m.chunk);
  const maskData = new Float32Array(lat); for (let i = 0; i < lat; i++) maskData[i] = i < latLen ? 1 : 0;
  const latentMask = new ort.Tensor("float32", maskData, [1, 1, lat]);
  const x = new Float32Array(m.ldim * lat);
  for (let c = 0; c < m.ldim; c++) for (let i = 0; i < lat; i++) x[c * lat + i] = randn() * maskData[i];
  let xt = new ort.Tensor("float32", x, [1, m.ldim, lat]);
  const total = new ort.Tensor("float32", new Float32Array([steps]), [1]);
  for (let s = 0; s < steps; s++) {
    xt = (await m.est.run({ noisy_latent: xt, text_emb: emb, style_ttl: st.ttl, latent_mask: latentMask, text_mask: textMask,
      current_step: new ort.Tensor("float32", new Float32Array([s]), [1]), total_step: total })).denoised_latent;
  }
  const wav = (await m.voc.run({ latent: xt })).wav_tts.data;
  return wav.slice(0, Math.min(wav.length, wavLen));
}

self.onmessage = async (e) => {
  const q = e.data;
  try {
    if (q.type === "load") {
      await load(q.base, (p) => self.postMessage({ id: q.id, progress: p }));
      self.postMessage({ id: q.id, ok: true });
    } else if (q.type === "speak") {
      const m = await load(q.base, (p) => self.postMessage({ id: q.id, progress: p }));
      const st = await styleOf(q.voice || "F1");
      const parts = [], gap = Math.floor(0.3 * m.sr);
      for (const c of chunks(q.text)) parts.push(await speakChunk(m, st, c, q.lang || "en", q.speed || 1.05, q.steps || 5));
      const n = parts.reduce((a, p) => a + p.length, 0) + gap * Math.max(0, parts.length - 1);
      const pcm = new Float32Array(n);
      let o = 0;
      parts.forEach((p, i) => { pcm.set(p, o); o += p.length + (i < parts.length - 1 ? gap : 0); });
      self.postMessage({ id: q.id, ok: true, pcm, rate: m.sr }, [pcm.buffer]);
    }
  } catch (err) {
    self.postMessage({ id: q.id, error: (err && err.message) || String(err) });
  }
};
