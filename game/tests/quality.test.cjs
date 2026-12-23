/* ⚙ Graphics: Auto (js/01b-quality.js tune): settles on what the phone can hold, comes back up after a slow
   spell, and doesn't swing. A made-up phone: how fast it draws depends on level and sharpness. */
"use strict";
const fs = require("fs"), vm = require("vm"), assert = require("assert"), path = require("path");
const w = { LVS: {}, devicePixelRatio: 3, innerWidth: 900, innerHeight: 400 };
const ctx = vm.createContext({ window: w, LVS: w.LVS, navigator: { userAgent: "Android Mobile", deviceMemory: 8, hardwareConcurrency: 8 }, localStorage: { getItem: () => null, setItem() {} }, screen: { width: 400, height: 900 }, performance: { now: () => 0 }, document: { hidden: false }, requestAnimationFrame() {} });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/01b-quality.js"), "utf8"), ctx);
const Q = w.LVS.Quality, start = () => ({ lvl: 1, res: 0, slow: 0, fast: 0, hold: 0, tries: 0, rose: "", at: 0 });
function run(S, spells, fpsOf, auto, t0) { let t = t0 || 0, ch = []; for (let i = 0; i < spells; i++) { t += 4000; const d = Q.tune(S, fpsOf(S, t), t, auto !== false); if (d) { ch.push(d + S.lvl + S.res); t += 5000; } } return { ch, t }; }
assert.strictEqual(Q.effective(), "medium");                                   // an 8-core phone with 8 GB starts on Medium
let S = start(); run(S, 60, () => 60); assert.deepStrictEqual([S.lvl, S.res], [2, 2]);          // plenty of room: all the way up
S = start(); run(S, 20, () => 15); assert.deepStrictEqual([S.lvl, S.res], [0, 0]);              // hopeless: all the way down
S = start(); let r = run(S, 8, () => 20); assert.strictEqual(S.lvl, 0); run(S, 80, () => 60, true, r.t); assert.strictEqual(S.lvl, 2);    // a slow patch is not for ever
S = start(); r = run(S, 900, (s) => (s.lvl === 2 ? 22 : s.lvl === 1 && s.res === 2 ? 50 : 58)); assert(r.ch.length < 45, "swings: " + r.ch.length);   // an hour of a phone that can't hold High
S = start(); run(S, 60, () => 20, false); assert.strictEqual(S.lvl, 1);        // a level you chose stays
S = start(); run(S, 60, () => 40); assert.deepStrictEqual([S.lvl, S.res], [1, 0]);              // in between: left alone
console.log("quality: ok, changes in an hour at the edge:", r.ch.length);
