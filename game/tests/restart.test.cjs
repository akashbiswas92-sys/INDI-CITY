/* The 📋 error log's restart entry (src/restartwhy.js): a plain verdict on top, the memory
   trend, the last steps. Run: node tests/restart.test.cjs */
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0;
function test(name, f) {
  try { f(); console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + e.message); }
}

import(pathToFileURL(path.join(__dirname, "..", "src", "restartwhy.js")).href).then(({ explain, trend, merged, exitWords, lastSteps }) => {
  const T = 1700000000000;
  const mem = (t, availMb, extra) => ({ t, e: "memory", m: Object.assign({ availMb, lowMb: 250 }, extra || {}) });

  test("Android closed the page for memory: the numbers, the model, the growing 3D, what to try", () => {
    const gameTrail = [
      mem(T - 300000, 1900, { tex: 410, geo: 300 }), { t: T - 200000, e: "opened FashionStudio" },
      mem(T - 120000, 600, { tex: 520, geo: 330 }), { t: T - 60000, e: "character loaded: Naina (48k vertices)" },
      mem(T - 10000, 300, { tex: 620, geo: 360 })
    ];
    const crash = { time: T, crashed: false, priority: 2, foreground: true, pageAgeS: 540,
      memory: { availMb: 290, lowMb: 250, model: true, kvMb: 1100, workMb: 200, appMb: 2100 },
      trail: [{ t: T - 250000, e: "model: loaded · CPU, 4 threads" }, { t: T - 200000, e: "game: opened FashionStudio" }, { t: T - 5000, e: "model: answer started" }] };
    const r = explain({ crash, trail: gameTrail, prev: { at: "x", doing: "your model: thinking", mode: "game" }, inApp: true });
    assert.strictEqual(r.kind, "crash");
    assert.ok(/^Android closed the game to free memory while you were playing: the phone had 290 MB free \(its limit is 250 MB\)/.test(r.verdict), r.verdict);
    assert.ok(r.verdict.indexOf("the model was using 1.3 GB") > 0, r.verdict);
    assert.ok(r.verdict.indexOf("the game's 3D was growing (410 → 620 textures)") > 0, r.verdict);
    assert.ok(/Try: let go of your model/.test(r.verdict), r.verdict);
    assert.ok(r.text.indexOf("free memory 1.9 GB → 600 MB → 300 MB") > 0, r.text);
    assert.ok(r.text.indexOf("WebGL textures 410 → 520 → 620") > 0, r.text);
    assert.ok(r.text.indexOf("Last things before it happened:") > 0);
    assert.ok(r.text.indexOf("-0:05  model: answer started") > 0, r.text);
    assert.strictEqual(r.text.split("opened FashionStudio").length - 1, 1, "the game's copy in the app's trail is left out");
    assert.ok(r.text.indexOf("priority then 2 (important)") > 0);
    assert.ok(r.text.indexOf("9 min after it started") > 0);
  });

  test("closed with plenty free (the S23 Ultra log): memory pressure, and the game's 3D named as the culprit", () => {
    const trail = [mem(T - 30000, 1149, { lowMb: 564, pssMb: 5653, nativeMb: 89, game3dMb: 5564, budgetMb: 6082, tex: 547, geo: 2427 }),
      { t: T - 9000, e: "model: loading" }, mem(T - 7000, 1315, { lowMb: 564, pssMb: 6471, nativeMb: 1406, model: true, tex: 547 })];
    const crash = { time: T, crashed: false, priority: 2, foreground: true, pageAgeS: 900,
      memory: { availMb: 1288, lowMb: 564, model: true, kvMb: 448, workMb: 166, appMb: 945, pssMb: 6471, nativeMb: 1406, game3dMb: 5065, budgetMb: 6082 }, trail };
    const r = explain({ crash, inApp: true });
    assert.ok(/^Android closed the game to free memory while you were playing: the phone had 1\.3 GB free \(its limit is 564 MB\)/.test(r.verdict), r.verdict);
    assert.ok(r.verdict.indexOf("Android judged the phone to be under memory pressure") > 0, r.verdict);
    assert.ok(r.verdict.indexOf("the game's 3D used about 4.9 GB (the app held 6.3 GB in all, its budget is 5.9 GB)") > 0, r.verdict);
    assert.ok(r.verdict.indexOf("Memory saver") > 0, r.verdict);
    // an older note without the app's PSS: the last trail reading that has it
    const r2 = explain({ crash: Object.assign({}, crash, { memory: { availMb: 1288, lowMb: 564, model: true, kvMb: 448, workMb: 166 } }), inApp: true });
    assert.ok(r2.verdict.indexOf("the game's 3D used about 4.9 GB (the app held 6.3 GB in all)") > 0, r2.verdict);
    // little free: no talk of pressure
    const r3 = explain({ crash: Object.assign({}, crash, { memory: { availMb: 600, lowMb: 564 } }), inApp: true });
    assert.ok(r3.verdict.indexOf("pressure") < 0, r3.verdict);
  });

  test("the page crashed by itself: not memory, update the WebView", () => {
    const r = explain({ crash: { time: T, crashed: true, webview: "131.0" }, inApp: true });
    assert.strictEqual(r.kind, "crash");
    assert.ok(/WebView 131\.0/.test(r.verdict) && /did not run out of memory/.test(r.verdict), r.verdict);
  });

  test("the whole app was closed for memory: Android's record and the app's last steps", () => {
    const restart = { time: T + 60000, exits: [
      { t: T, process: "com.indicity.game", reason: "LOW_MEMORY", status: 0, importance: 100, pssMb: 1800, rssMb: 2000, description: "" },
      { t: T - 1, process: "com.google.android.webview:sandboxed_process0", reason: "SIGNALED", status: 9 }],
    trail: [mem(T - 30000, 400, { appMb: 1500 }), { t: T - 20000, e: "model: answer started" }, mem(T - 15000, 200, { appMb: 1900, model: true, kvMb: 515, workMb: 168 })] };
    const r = explain({ restart, prev: { at: "y", doing: "nothing special", hidden: false }, inApp: true });
    assert.strictEqual(r.kind, "crash");
    assert.ok(/^Android closed the whole app to free memory while it was on screen: the phone had 200 MB free/.test(r.verdict), r.verdict);
    assert.ok(r.verdict.indexOf("the model was using 683 MB") > 0, r.verdict);
    assert.ok(r.verdict.indexOf("the app itself held 1.8 GB") > 0, r.verdict);
    assert.ok(r.text.indexOf("Android recorded: LOW_MEMORY of com.indicity.game") > 0, r.text);
    assert.ok(r.text.indexOf("also: SIGNALED of com.google.android.webview:sandboxed_process0") > 0, r.text);
    assert.ok(r.text.indexOf("the app 1.5 GB → 1.9 GB") > 0, r.text);
  });

  test("swiped away or updated: a plain note, not a crash", () => {
    const r = explain({ restart: { exits: [{ t: T, process: "com.indicity.game", reason: "OTHER", description: "remove task" }] }, prev: { closed: true }, inApp: true });
    assert.strictEqual(r.kind, "info");
    assert.ok(/swiped away/.test(r.verdict));
    assert.strictEqual(exitWords({ reason: "PACKAGE_UPDATED" }).bad, undefined);
    assert.ok(exitWords({ reason: "CRASH_NATIVE", description: "SIGSEGV" }).text.indexOf("native part") > 0);
    assert.ok(exitWords({ reason: "ANR" }).bad);
  });

  test("killed in the background for memory: 'closed', not 'crash'", () => {
    const r = explain({ restart: { exits: [{ t: T, process: "com.indicity.game", reason: "LOW_MEMORY", importance: 400 }] }, prev: { hidden: true, at: "z" }, inApp: true });
    assert.strictEqual(r.kind, "closed");
    assert.ok(/while it was in the background/.test(r.verdict), r.verdict);
  });

  test("the website: WebGL lost, a last error, or a plain stop", () => {
    let r = explain({ prev: { at: "a", doing: "d", glLost: true } });
    assert.strictEqual(r.kind, "crash");
    assert.ok(/WebGL context lost/.test(r.verdict));
    r = explain({ prev: { at: "a", doing: "d", lastErr: "TypeError: x is undefined" } });
    assert.ok(/Aw, Snap!/.test(r.verdict) && /TypeError/.test(r.verdict), r.verdict);
    r = explain({ prev: { at: "a", hidden: true } });
    assert.strictEqual(r.kind, "closed");
    assert.strictEqual(explain({ prev: { closed: true } }), null);
    assert.strictEqual(explain({}), null);
  });

  test("helpers: merge order, trend points, steps", () => {
    const m = merged([{ t: 3, e: "a" }, { t: 1, e: "game: x" }], [{ t: 2, e: "x" }]);
    assert.deepStrictEqual(m.map((x) => x.e), ["x", "a"]);
    assert.deepStrictEqual(merged([{ t: 1, e: "game: x" }], []).map((x) => x.e), ["game: x"]);
    assert.strictEqual(trend([mem(1, 2048), mem(2, 2048), mem(3, 100)]), "free memory 2.0 GB → 100 MB");
    assert.deepStrictEqual(lastSteps([{ t: 1000, e: "game: opened Look" }, mem(2000, 5)], 61000), ["   -1:00  opened Look"]);
  });

  console.log(failed ? failed + " FAILED" : "ALL PASSED");
  process.exit(failed ? 1 : 0);
});
