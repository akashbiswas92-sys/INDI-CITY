/* LVS.FlatPlanner.ask(o, done): a storey's homes, planned in one of two workers (src/flat-worker.js),
   the one asked for last first (that's where you are now); without workers a flat at a time
   between frames. done(plan or null). */
let team = null, dead = false;
const queue = [];

function here(q) {
  const g = window.LVS.Flats.steps(q.o);
  (function next() {
    let r; try { r = g.next(); } catch (x) { console.warn("flat plan", x); q.done(null); return; }
    if (r.done) q.done(window.LVS.Flats.pack(r.value)); else setTimeout(next, 30);
  })();
}
function hire() {
  const w = new Worker(new URL("./flat-worker.js", import.meta.url), { type: "module" }), m = { w, job: null };
  w.onmessage = (e) => { const q = m.job; m.job = null; next(); if (q) q.done(e.data.p); };
  w.onerror = () => { dead = true; const L = team.map((e) => e.job).filter(Boolean).concat(queue.splice(0)); team = null; L.forEach(here); };
  return m;
}
function next() {
  if (!team || !queue.length) return;
  const m = team.find((e) => !e.job); if (!m) return;
  const q = m.job = queue.pop(), F = window.LVS.Fittings;
  m.w.postMessage({ o: q.o, names: F && F.NAMES }); next();
}
window.LVS.FlatPlanner = {
  ask(o, done) {
    if (!team && !dead) try { team = [hire(), hire()]; } catch (x) { dead = true; team = null; }
    if (dead) { here({ o, done }); return; }
    queue.push({ o, done }); next();
  },
};
