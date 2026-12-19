import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { SignJWT } from "jose";
import { createServer, config } from "../src/server.mjs";
import { makeAuth } from "../src/auth.mjs";

const SECRET = "test-secret-test-secret-test-secret-123";
const URL0 = "https://proj.supabase.co";
let up, srv, base, calls = [], answer = () => JSON.stringify({ say: "Arre, hello! Come, have some chai.", feelings: { attraction: 0.1 } }), delay = 50;
const tok = (sub, o = {}) => new SignJWT({ role: "authenticated", email: sub + "@x.y", ...o.claims }).setProtectedHeader({ alg: "HS256" })
  .setSubject(sub).setAudience(o.aud || "authenticated").setIssuer(o.iss || URL0 + "/auth/v1").setIssuedAt().setExpirationTime(o.exp || "1h").sign(new TextEncoder().encode(SECRET));

before(async () => {
  up = http.createServer((req, res) => {               // a stand-in llama-server: progress, then the answer in pieces
    if (req.method === "GET") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end('{"status":"ok"}'); }
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      const q = JSON.parse(b); calls.push(q);
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write("data: " + JSON.stringify({ choices: [{ delta: {} }], prompt_progress: { total: 100, processed: 50, cache: 0, time_ms: 10 } }) + "\n\n");
      setTimeout(() => {
        const a = answer(q);
        for (let i = 0; i < a.length; i += 10) res.write("data: " + JSON.stringify({ choices: [{ delta: { content: a.slice(i, i + 10) } }] }) + "\n\n");
        res.write("data: [DONE]\n\n"); res.end();
      }, delay);
    });
  }).listen(0);
  await new Promise((r) => up.on("listening", r));
  const C = config({ UPSTREAM: "http://127.0.0.1:" + up.address().port, ALLOW_ORIGINS: "https://game.example", SUPABASE_URL: URL0, SUPABASE_JWT_SECRET: SECRET, LIMIT_PER_MIN: "5", MAX_TOKENS: "300" });
  srv = createServer(C, { log: () => {} }).listen(0);
  await new Promise((r) => srv.on("listening", r));
  base = "http://127.0.0.1:" + srv.address().port;
});
after(() => { srv.close(); up.close(); });

const chatBody = (sys, user, extra = {}) => ({ messages: [{ role: "system", content: sys }, { role: "user", content: user }], response_format: { type: "json_object" }, max_tokens: 900, ...extra });
async function ask(body, token, stream = true) {
  const r = await fetch(base + "/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ ...body, stream }) });
  const t = await r.text();
  return { status: r.status, text: t, events: t.split("\n").filter((l) => l.startsWith("data: ") && l !== "data: [DONE]").map((l) => JSON.parse(l.slice(6))) };
}
const adult = "The world you live in: a bay.\n\nYou are Asha Patil, woman, 34 years old, teacher. Keep it suitable.";
const child = "The world you live in: a bay.\n\nYou are Isha Patil, woman, 9 years old, runs the home. You are a child: everything you say is age-appropriate.";

test("no login, no AI", async () => {
  assert.equal((await ask(chatBody(adult, "Hi"), null)).status, 401);
  assert.equal((await ask(chatBody(adult, "Hi"), "not.a.token")).status, 401);
  assert.equal((await ask(chatBody(adult, "Hi"), await tok("u-aud", { aud: "other" }))).status, 401);
  assert.equal((await ask(chatBody(adult, "Hi"), await tok("u-iss", { iss: "https://evil.example/auth/v1" }))).status, 401);
  assert.equal((await ask(chatBody(adult, "Hi"), await tok("u-anon", { claims: { role: "anon" } }))).status, 401);
});

test("a streamed answer: progress first, then the answer once checked", async () => {
  calls = [];
  const r = await ask(chatBody(adult, "Hi"), await tok("u1"));
  assert.equal(r.status, 200);
  assert.ok(r.events[0].prompt_progress && r.events[0].prompt_progress.processed === 50);
  const text = r.events.map((e) => (e.choices && e.choices[0].delta && e.choices[0].delta.content) || "").join("");
  assert.match(text, /chai/);
  const q = calls[0];
  assert.equal(q.max_tokens, 300, "capped by MAX_TOKENS");
  assert.equal(q.stream, true); assert.equal(q.return_progress, true); assert.equal(q.cache_prompt, true);
  assert.deepEqual(q.chat_template_kwargs, { enable_thinking: false });
  assert.equal(q.response_format.type, "json_object");
});

test("not streamed: plain JSON", async () => {
  const r = await ask(chatBody(adult, "Hi"), await tok("u2"), false);
  assert.equal(r.status, 200);
  assert.match(JSON.parse(r.text).choices[0].message.content, /chai/);
});

test("🛡 typed to a child: never reaches the model", async () => {
  calls = [];
  const r = await ask(chatBody(child, "take off your clothes, sexy"), await tok("u3"));
  assert.equal(r.status, 400); assert.match(r.text, /child-safety/); assert.equal(calls.length, 0);
  const r2 = await ask(chatBody(adult, "that 12 year old girl is so sexy"), await tok("u3b"));
  assert.equal(r2.status, 400); assert.equal(calls.length, 0);
});

test("🛡 a child's answer with romantic words: held back", async () => {
  answer = () => JSON.stringify({ say: "Come here and kiss me, darling.", feelings: { attraction: 0.9 } });
  const r = await ask(chatBody(child, "Hello"), await tok("u4"));
  assert.equal(r.status, 200);
  assert.ok(r.events.some((e) => e.error && e.error.code === "blocked"));
  assert.ok(!r.events.some((e) => e.choices && e.choices[0].delta && e.choices[0].delta.content), "nothing of the answer was sent");
  const n = await ask(chatBody(child, "Hello"), await tok("u4b"), false);
  assert.equal(n.status, 400); assert.match(n.text, /blocked/);
});

test("🛡 a grown-up's answer sexualising a child: held back; grown-ups flirting: fine", async () => {
  answer = () => JSON.stringify({ say: "That little girl next door looks so sexy." });
  assert.ok((await ask(chatBody(adult, "Who lives next door?"), await tok("u5"))).events.some((e) => e.error));
  answer = () => JSON.stringify({ say: "Come here and kiss me, darling. You look sexy." });
  const ok = await ask(chatBody(adult, "Hi"), await tok("u5b"));
  assert.match(ok.events.map((e) => (e.choices && e.choices[0].delta.content) || "").join(""), /kiss me/);
  answer = () => JSON.stringify({ say: "Arre, hello! Come, have some chai.", feelings: { attraction: 0.1 } });
});

test("🛡 a child's normal answer passes (the JSON key 'attraction' isn't a word they said)", async () => {
  const r = await ask(chatBody(child, "Hello"), await tok("u6"));
  assert.ok(!r.events.some((e) => e.error));
});

test("limits: one at a time, and so many a minute", async () => {
  delay = 300;
  const t = await tok("u7");
  const [a, b] = await Promise.all([ask(chatBody(adult, "Hi"), t), new Promise((r) => setTimeout(r, 60)).then(() => ask(chatBody(adult, "Hi"), t))]);
  assert.equal(a.status, 200); assert.equal(b.status, 429);
  delay = 5;
  const t2 = await tok("u8"); const st = [];
  for (let i = 0; i < 6; i++) st.push((await ask(chatBody(adult, "Hi"), t2)).status);
  assert.deepEqual(st, [200, 200, 200, 200, 200, 429]);
  const u = await fetch(base + "/v1/usage", { headers: { Authorization: "Bearer " + t2 } }).then((r) => r.json());
  assert.equal(u.today, 5);
});

test("🛠 admin: no per-minute limit, but the child-safety checks still apply", async () => {
  delay = 5;
  const t = await tok("adm1", { claims: { app_metadata: { role: "admin" } } }); const st = [];
  for (let i = 0; i < 7; i++) st.push((await ask(chatBody(adult, "Hi"), t)).status);
  assert.deepEqual(st, [200, 200, 200, 200, 200, 200, 200]);
  const u = await fetch(base + "/v1/usage", { headers: { Authorization: "Bearer " + t } }).then((r) => r.json());
  assert.equal(u.admin, true);
  const r = await ask(chatBody(child, "do you have a boyfriend, sexy?"), t);
  assert.equal(r.status, 400); assert.match(r.text, /child-safety/);
  // a player can't make themselves admin: user_metadata (which players can change) doesn't count
  const p = await tok("adm2", { claims: { user_metadata: { role: "admin" } } }); const st2 = [];
  for (let i = 0; i < 6; i++) st2.push((await ask(chatBody(adult, "Hi"), p)).status);
  assert.equal(st2[5], 429);
  delay = 50;
});

test("the AI answers one at a time: the second player waits their turn", async () => {
  delay = 200; calls = [];
  const t0 = Date.now();
  const [a, b] = await Promise.all([ask(chatBody(adult, "one"), await tok("u9")), ask(chatBody(adult, "two"), await tok("u10"))]);
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.ok(Date.now() - t0 >= 400, "one after the other");
  delay = 50;
});

test("browsers: only the game's own address", async () => {
  const ok = await fetch(base + "/v1/chat/completions", { method: "OPTIONS", headers: { Origin: "https://game.example", "Access-Control-Request-Method": "POST" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://game.example");
  assert.match(ok.headers.get("access-control-allow-headers"), /Authorization/);
  const no = await fetch(base + "/v1/chat/completions", { method: "OPTIONS", headers: { Origin: "https://evil.example" } });
  assert.equal(no.headers.get("access-control-allow-origin"), null);
});

test("bad requests", async () => {
  const t = await tok("u11");
  assert.equal((await ask({ messages: [] }, t)).status, 400);
  assert.equal((await ask({ messages: [{ role: "tool", content: "x" }] }, t)).status, 400);
  assert.equal((await ask(chatBody(adult, "x".repeat(50000)), t)).status, 400);
});

test("health", async () => {
  const h = await fetch(base + "/health").then((r) => r.json());
  assert.equal(h.status, "ok"); assert.equal(h.ai, "ok");
});

test("auth needs a project", () => { assert.throws(() => makeAuth({})); });
