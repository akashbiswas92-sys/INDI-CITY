/* INDI CITY's AI server (ONLINE.md).

   The game (🤖 AI brains → 🌐 Online) sends its usual OpenAI-style requests here
   with the player's Supabase login. This server:
     1. checks the login (src/auth.mjs): no login, no AI;
     2. keeps each player within their limits (per minute, per day, one at a time);
     3. runs the 🛡 child-safety check on what was typed (src/safety.mjs);
     4. asks the AI behind it: llama-server with Qwen (UPSTREAM_KIND=llama), or
        any OpenAI-style service (UPSTREAM_KIND=openai: Gemini's OpenAI endpoint,
        OpenRouter …). Changing the model is a setting here, not a game change;
     5. checks the answer before anyone sees it, then sends it back.
   While the AI reads, the game sees how far it has got (prompt_progress); the
   answer itself is held back until it has passed the check.
   Nothing anyone says is logged or kept: only who asked, when, and how long it took.

   Settings (environment, see .env.example): PORT, ALLOW_ORIGINS, SUPABASE_URL,
   SUPABASE_JWT_SECRET, UPSTREAM, UPSTREAM_KIND, UPSTREAM_KEY, UPSTREAM_MODEL,
   SLOTS, QUEUE_MAX, LIMIT_PER_MIN, LIMIT_PER_DAY, MAX_TOKENS, MAX_INPUT_CHARS. */
import http from "node:http";
import { makeAuth } from "./auth.mjs";
import { checkInput, checkOutput } from "./safety.mjs";

const env = process.env;
const num = (v, d) => (v !== undefined && v !== "" && isFinite(+v) ? +v : d);
export function config(e = env) {
  return {
    port: num(e.PORT, 8787),
    origins: String(e.ALLOW_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean),
    upstream: String(e.UPSTREAM || "http://127.0.0.1:8080").replace(/\/+$/, "").replace(/\/v1$/, ""),
    kind: e.UPSTREAM_KIND === "openai" ? "openai" : "llama",
    key: e.UPSTREAM_KEY || "",
    model: e.UPSTREAM_MODEL || "",
    slots: Math.max(1, num(e.SLOTS, 1)),
    queueMax: Math.max(0, num(e.QUEUE_MAX, 20)),
    perMin: num(e.LIMIT_PER_MIN, 12),
    perDay: num(e.LIMIT_PER_DAY, 400),
    maxTokens: num(e.MAX_TOKENS, 700),
    maxInput: num(e.MAX_INPUT_CHARS, 40000),
    supabaseUrl: e.SUPABASE_URL || "",
    jwtSecret: e.SUPABASE_JWT_SECRET || ""
  };
}

/* ---------------- limits ---------------- */
function makeLimits(C) {
  const users = new Map();
  const day = () => new Date().toISOString().slice(0, 10);
  function u(id) {
    let x = users.get(id);
    if (!x) users.set(id, (x = { min: [], day: day(), n: 0, active: 0 }));
    if (x.day !== day()) { x.day = day(); x.n = 0; }
    return x;
  }
  return {
    // null (go ahead) or [status, why, seconds to wait]
    // an admin skips the per-minute and per-day limits (still one at a time; the child-safety checks are for everyone)
    take(id, admin) {
      const x = u(id), now = Date.now();
      x.min = x.min.filter((t) => now - t < 60000);
      if (x.active >= 1) return [429, "One question at a time, please: the last one is still being answered.", 5];
      if (admin) { x.min.push(now); x.n++; x.active++; return null; }
      if (x.min.length >= C.perMin) return [429, "Too many questions this minute. Wait a moment.", Math.ceil((60000 - (now - x.min[0])) / 1000)];
      if (x.n >= C.perDay) return [429, "That's today's limit for the online AI. It starts again tomorrow (UTC).", 3600];
      x.min.push(now); x.n++; x.active++;
      return null;
    },
    done(id) { const x = u(id); x.active = Math.max(0, x.active - 1); },
    usage(id, admin) { const x = u(id); return { today: x.n, perDay: C.perDay, perMin: C.perMin, admin: !!admin }; }
  };
}

/* ---------------- the line for the AI (it answers SLOTS at a time) ---------------- */
function makeQueue(C) {
  let busy = 0;
  const wait = [];
  return {
    length: () => wait.length,
    // resolves when it's this request's turn; null when the line is full
    enter(signal) {
      if (busy < C.slots) { busy++; return Promise.resolve(true); }
      if (wait.length >= C.queueMax) return null;
      return new Promise((res) => {
        const w = { res };
        wait.push(w);
        signal.addEventListener("abort", () => { const i = wait.indexOf(w); if (i >= 0) { wait.splice(i, 1); res(false); } }, { once: true });
      });
    },
    leave() { const w = wait.shift(); if (w) w.res(true); else busy = Math.max(0, busy - 1); }
  };
}

/* ---------------- the request, made safe to pass on ---------------- */
function cleanBody(b, C) {
  if (!b || !Array.isArray(b.messages) || !b.messages.length || b.messages.length > 80) return [null, "messages: 1-80 of them"];
  let chars = 0;
  const messages = [];
  for (const m of b.messages) {
    if (!m || !["system", "user", "assistant"].includes(m.role)) return [null, "messages: role must be system, user or assistant"];
    const content = typeof m.content === "string" ? m.content : Array.isArray(m.content) ? m.content.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("") : "";
    chars += content.length;
    messages.push({ role: m.role, content });
  }
  if (chars > C.maxInput) return [null, "too long (" + chars + " characters; at most " + C.maxInput + ")"];
  const out = {
    messages,
    temperature: Math.max(0, Math.min(1.5, isFinite(b.temperature) ? +b.temperature : 0.8)),
    max_tokens: Math.max(1, Math.min(C.maxTokens, isFinite(b.max_tokens) ? Math.floor(b.max_tokens) : C.maxTokens)),
    stream: true
  };
  if (b.response_format && b.response_format.type === "json_object") out.response_format = { type: "json_object" };
  if (C.model) out.model = C.model;
  if (C.kind === "llama") {
    out.return_progress = true; out.cache_prompt = true;
    out.chat_template_kwargs = { enable_thinking: false };
  }
  return [out, null];
}

/* ---------------- the server ---------------- */
export function createServer(C = config(), deps = {}) {
  const who = deps.who || makeAuth({ supabaseUrl: C.supabaseUrl, jwtSecret: C.jwtSecret });
  const limits = makeLimits(C), queue = makeQueue(C);
  const log = deps.log || ((o) => console.log(JSON.stringify(o)));

  function cors(req, res) {
    const o = String(req.headers.origin || "").replace(/\/+$/, "");
    if (o && (C.origins.includes(o) || C.origins.includes("*"))) {
      res.setHeader("Access-Control-Allow-Origin", o);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.setHeader("Access-Control-Max-Age", "600");
    }
  }
  function send(res, status, obj, extra) {
    if (res.headersSent) return;
    res.writeHead(status, Object.assign({ "Content-Type": "application/json" }, extra || {}));
    res.end(JSON.stringify(obj));
  }
  const fail = (res, status, message, code, extra) => send(res, status, { error: { message, code: code || status } }, extra);

  async function upstreamHealth() {
    if (C.kind !== "llama") return "ok";
    try {
      const r = await fetch(C.upstream + "/health", { signal: AbortSignal.timeout(2000) });
      return r.ok ? "ok" : r.status === 503 ? "loading" : "error " + r.status;
    } catch (e) { return "down"; }
  }

  async function chat(req, res, user, body, t0) {
    const [clean, bad] = cleanBody(body, C);
    if (!clean) return fail(res, 400, bad, "bad_request");
    const blockedIn = checkInput(body);
    if (blockedIn) { log({ t: new Date().toISOString(), user: user.id.slice(0, 8), status: "blocked-in" }); return fail(res, 400, "Blocked by the child-safety check: " + blockedIn, "blocked"); }

    const ctl = new AbortController();
    res.on("close", () => { if (!res.writableFinished) ctl.abort(); });
    const streaming = !!body.stream;
    let ping = null;
    if (streaming) {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
      ping = setInterval(() => res.write(": waiting\n\n"), 15000);       // keeps the game's 2-minute silence timer from firing while in line
    }
    const sseError = (message, code) => { res.write("data: " + JSON.stringify({ error: { message, code } }) + "\n\n"); res.write("data: [DONE]\n\n"); res.end(); };
    const turn = queue.enter(ctl.signal);
    if (!turn) { clearInterval(ping); return streaming ? sseError("The AI is very busy right now. Try again in a minute.", 503) : fail(res, 503, "The AI is very busy right now. Try again in a minute.", 503, { "Retry-After": "30" }); }
    const got = await turn;
    if (!got) { clearInterval(ping); return; }                         // the player left while waiting
    let text = "", status = "ok";
    try {
      const r = await fetch(C.upstream + "/v1/chat/completions", {
        method: "POST", signal: ctl.signal,
        headers: Object.assign({ "Content-Type": "application/json" }, C.key ? { Authorization: "Bearer " + C.key } : {}),
        body: JSON.stringify(clean)
      });
      if (!r.ok) {
        const t = await r.text().catch(() => "");
        status = "upstream-" + r.status;
        const msg = r.status === 503 ? "The AI is still starting up. Try again in a minute." : "The AI server had a problem (" + r.status + ")";
        if (t && log) log({ t: new Date().toISOString(), upstreamError: r.status, detail: t.slice(0, 200) });
        return streaming ? sseError(msg, r.status) : fail(res, 502, msg, r.status);
      }
      const ct = r.headers.get("content-type") || "";
      if (/event-stream/.test(ct) && r.body) {
        const dec = new TextDecoder(); let buf = "";
        for await (const chunk of r.body) {
          buf += dec.decode(chunk, { stream: true });
          const lines = buf.split("\n"); buf = lines.pop();
          for (const l of lines) {
            const m = /^data:\s*(.*)$/.exec(l.trim()); if (!m || m[1] === "[DONE]") continue;
            let j; try { j = JSON.parse(m[1]); } catch (e) { continue; }
            if (j.error) throw Object.assign(new Error(String(j.error.message || j.error)), { upstream: true });
            const d = j.choices && j.choices[0] && (j.choices[0].delta || j.choices[0].message);
            if (d && typeof d.content === "string") text += d.content;
            if (streaming && j.prompt_progress) res.write("data: " + JSON.stringify({ choices: [{ index: 0, delta: {} }], prompt_progress: j.prompt_progress }) + "\n\n");
          }
        }
      } else {
        const j = await r.json();
        const m = j && j.choices && j.choices[0] && j.choices[0].message;
        text = m ? String(m.content || "") : "";
      }
      text = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^[\s\S]*<\/think>/, "").trim();
      const blockedOut = checkOutput(body, text);
      if (blockedOut) { status = "blocked-out"; return streaming ? sseError("Blocked by the child-safety check: " + blockedOut, "blocked") : fail(res, 400, "Blocked by the child-safety check: " + blockedOut, "blocked"); }
      if (streaming) {
        res.write("data: " + JSON.stringify({ choices: [{ index: 0, delta: { role: "assistant", content: text } }] }) + "\n\n");
        res.write("data: " + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) + "\n\n");
        res.write("data: [DONE]\n\n"); res.end();
      } else send(res, 200, { object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: "stop" }] });
    } catch (e) {
      if (ctl.signal.aborted) { status = "left"; return; }
      status = "error";
      const msg = e.upstream ? "The AI had a problem: " + String(e.message).slice(0, 160) : "Can't reach the AI behind this server";
      return streaming ? sseError(msg, 502) : fail(res, 502, msg, 502);
    } finally {
      clearInterval(ping);
      queue.leave();
      log({ t: new Date().toISOString(), user: user.id.slice(0, 8), status, ms: Date.now() - t0, chars: text.length, queue: queue.length() });
    }
  }

  return http.createServer(async (req, res) => {
    const t0 = Date.now();
    cors(req, res);
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    const path = new URL(req.url, "http://x").pathname.replace(/\/+$/, "") || "/";
    if (req.method === "GET" && (path === "/health" || path === "/")) return send(res, 200, { status: "ok", ai: await upstreamHealth(), model: C.model || (C.kind === "llama" ? "llama-server" : "") , queue: queue.length() });
    if (path === "/v1/usage" && req.method === "GET") {
      const user = await who(req); if (!user) return fail(res, 401, "Sign in to use the online AI", 401);
      return send(res, 200, limits.usage(user.id, user.admin));
    }
    if (path !== "/v1/chat/completions" || req.method !== "POST") return fail(res, 404, "Not here", 404);
    const user = await who(req);
    if (!user) return fail(res, 401, "Sign in to use the online AI", 401);
    let raw = "", size = 0, tooBig = false;
    for await (const c of req) { size += c.length; if (size > 400000) { tooBig = true; break; } raw += c; }
    if (tooBig) return fail(res, 413, "Request too big", 413);
    let body; try { body = JSON.parse(raw); } catch (e) { return fail(res, 400, "Not JSON", "bad_request"); }
    const no = limits.take(user.id, user.admin);
    if (no) return fail(res, no[0], no[1], "limit", { "Retry-After": String(no[2]) });
    try { await chat(req, res, user, body, t0); } finally { limits.done(user.id); }
  });
}

if (import.meta.url === "file://" + process.argv[1]) {
  const C = config();
  createServer(C).listen(C.port, () => console.log("INDI CITY AI server on :" + C.port + " → " + C.upstream + " (" + C.kind + ")" + (C.origins.length ? ", for " + C.origins.join(" ") : ", ⚠ ALLOW_ORIGINS not set: browsers can't call it")));
}
