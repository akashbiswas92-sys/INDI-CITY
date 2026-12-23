/* LVS.FlatPlanner.ask(o, done): a storey's homes, planned in a worker (src/flat-worker.js);
   without workers a flat at a time between frames. done(plan or null). */
let worker = null, seq = 0, dead = false;
const waiting = {};

function here(q) {
  const g = window.LVS.Flats.steps(q.o);
  (function next() {
    let r; try { r = g.next(); } catch (x) { console.warn("flat plan", x); q.done(null); return; }
    if (r.done) q.done(window.LVS.Flats.pack(r.value)); else setTimeout(next, 30);
  })();
}
function start() {
  if (worker || dead) return worker;
  try {
    worker = new Worker(new URL("./flat-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => { const q = waiting[e.data.id]; delete waiting[e.data.id]; if (q) q.done(e.data.p); };
    worker.onerror = () => { dead = true; worker = null; Object.keys(waiting).forEach((k) => { const q = waiting[k]; delete waiting[k]; here(q); }); };
  } catch (x) { dead = true; worker = null; }
  return worker;
}
window.LVS.FlatPlanner = {
  ask(o, done) {
    const F = window.LVS.Fittings, q = { o, done }, w = start(); if (!w) { here(q); return; }
    waiting[++seq] = q; w.postMessage({ id: seq, o, names: F && F.NAMES });
  },
};
