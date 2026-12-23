/* Plans homes away from the picture (js/03wa-flats.js is only arithmetic), so that
   nothing stutters while you walk up to a building. In: { id, o, names }, out: { id, p }. */
import "../js/03wa-flats.js";

self.onmessage = (e) => {
  const q = e.data; let p = null;
  if (q.names) self.LVS.Fittings = { NAMES: q.names };
  try { p = self.LVS.Flats.pack(self.LVS.Flats.plan(q.o)); } catch (x) { console.warn("flat plan", x); }
  self.postMessage({ id: q.id, p });
};
