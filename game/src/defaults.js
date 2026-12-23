/* 📢 The game's defaults: an admin's setup rolled out to every player (ONLINE.md "Defaults").

   An admin (🛠 Admin → 📢 Roll out, src/admin.js) publishes parts of their own game: the
   👥 cast characters, 👪 citizens, 🪞 looks, 👗 outfits, 💇 hair, 🎒 inventories, 🤝 actions and
   🎞 keyframes, 🌍 world edits … The Supabase table "defaults" holds a list of what is in each
   version (a hash per entry: "ls:<localStorage key>" or "idb:<database>/<store>/<record key>"),
   the bucket "defaults" the entries themselves (<sha>.json) and their files (<sha>), as a save
   does. One version is active at a time.

   On every player's device (here), when they are signed in, the active version is fetched once
   per start (quietly: no network, no wait) and merged entry by entry:
     - a new player (nothing of their own on this device yet) takes everything;
     - an entry they don't have: taken;
     - an entry still as the last default they received (its hash in lvs-defaults-seen): taken;
     - an entry they changed themselves: KEPT (their own);
     - an entry the new version no longer has, still as the last default: removed.
   This device's own settings (NOT_SAVED in src/online.js: the AI key, quality, voices, the log,
   the sign-in …) and the player's own progress (NEVER below: money, who they play) are never
   touched. The entries go in place while the title card is still up, then the game restarts,
   so every module reads them as it reads its own saves, and every 🛡 child rule still runs on
   them (LVS.Bodies, LVS.Citizens, LVS.Inventory refuse what isn't for children). Once in the
   city, a new version waits for ↻ Restart (or the next start). A small note says what changed,
   with ↩ Keep mine (puts back what was there before).

   lvs-defaults-seen (on this device only): {v: version, h: {entry: hash}, fresh, x: [entries
   the player said no to], last: {what the last update changed}}. */

export const SEEN_KEY = "lvs-defaults-seen";
const UNDO_DB = "lvs-defaults-undo";

/* ---------------- what is what ---------------- */
export const PARTS = [
  { id: "cast", icon: "👥", name: "Cast characters & their files" },
  { id: "citizens", icon: "👪", name: "Citizens setup" },
  { id: "looks", icon: "🪞", name: "Looks" },
  { id: "fashion", icon: "👗", name: "Outfits / Fashion" },
  { id: "hair", icon: "💇", name: "Hair" },
  { id: "inventory", icon: "🎒", name: "Inventories" },
  { id: "actions", icon: "🤝", name: "Actions, 🎞 keyframes & scenes" },
  { id: "world", icon: "🌍", name: "World edits" },
  { id: "skills", icon: "🎯", name: "Skills the city knows (throw, kick, jump, lift & carry)" },
  { id: "minds", icon: "🧠", name: "Minds, relations & city life", off: true },
  { id: "other", icon: "⚙", name: "Other game settings", off: true }
];
// the player's own progress and choices: never rolled out (the device's own settings are NOT_SAVED in src/online.js)
const NEVER = /^lvs-(bank-v1|active-char|memsaver|own-native-told|defaults-.*|skills-ai)$/;   // (lvs-skills-ai: this device's AI requests this hour)
const LS_RULES = [
  [/^lvs-(citizens|res-own|swaps|cast-home-.*|outfit-name-res-.*)$/, "citizens"],
  [/^lvs-(looks|face-(?!mood$).*|expr-custom)$/, "looks"],
  [/^lvs-(look-.*|looks-lib|fashion.*|custom-outfits|outfit-name.*)$/, "fashion"],
  [/^lvs-hair/, "hair"],
  [/^lvs-inventory/, "inventory"],
  [/^lvs-(actions.*|objects|anims|keyanims|ks-.*|scenes.*|mocap-clips|gestures-learned|fightpad-.*)$/, "actions"],
  [/^lvs-(world.*|edits-v1|civic-seed-v1|doors)$/, "world"],
  [/^lvs-skills(-log)?$/, "skills"],
  [/^lvs-(minds-v1|brain-.*|relations|rel-rules|society|skills-people)$/, "minds"],
  [/^lvs-(cast.*|clipmap-.*|rig-.*|skeletons|parts|keynames|model.*)$/, "cast"]
];
const DB_PARTS = { "lvs-cast": "cast", "lvs-model-info": "cast", "lvs-model-parts": "cast", "lvs-fashion": "fashion", "lvs-hair": "hair", "lvs-world": "world", "lvs-inventory": "inventory" };
const NAMES = {
  "lvs-citizens": "the citizens' bodies, looks and starting things", "lvs-looks": "Look Studio faces and bodies", "lvs-inventory": "inventories",
  "lvs-actions": "actions", "lvs-keyanims": "keyframe animations", "lvs-anims": "who plays which animation", "lvs-world-v1": "world objects",
  "lvs-world-land": "land shaping", "lvs-world-roads": "roads", "lvs-edits-v1": "moved buildings", "lvs-custom-outfits": "outfits", "lvs-fashion-items": "fashion items",
  "lvs-cast": "3D characters", "lvs-chars": "3D characters", "lvs-fashion": "uploaded clothes", "lvs-hair": "hair", "lvs-world": "world models",
  "lvs-model-info": "model notes", "lvs-model-parts": "added objects", "lvs-relations": "relations", "lvs-society": "city life",
  "lvs-skills": "skills the city knows", "lvs-skills-log": "what the city learned, and when", "lvs-skills-people": "each person's practice"
};
export function partOfKey(k) {
  if (!/^lvs-/.test(k) || NEVER.test(k)) return null;
  for (let i = 0; i < LS_RULES.length; i++) if (LS_RULES[i][0].test(k)) return LS_RULES[i][1];
  return "other";
}
export function partOfDb(n) { return /^lvs-defaults/.test(n) ? null : DB_PARTS[n] || "other"; }
export function rowId(db, store, key) { return "idb:" + db + "/" + store + "/" + JSON.stringify(key); }
export function parseId(id) {
  if (id.indexOf("ls:") === 0) return { ls: id.slice(3) };
  const m = /^idb:([^/]+)\/([^/]+)\/(.*)$/.exec(id);
  if (!m) return null;
  try { return { db: m[1], store: m[2], key: JSON.parse(m[3]) }; } catch (e) { return null; }
}
export function partOfId(id) { const p = parseId(id); return !p ? null : p.ls ? partOfKey(p.ls) : partOfDb(p.db); }
export function part(id) { return PARTS.filter((p) => p.id === id)[0] || { id, icon: "•", name: id }; }
export function labelOf(id, names) {
  const p = parseId(id); if (!p) return id;
  const P = part(partOfId(id));
  if (p.ls) return P.icon + " " + (NAMES[p.ls] || p.ls.replace(/^lvs-/, ""));
  const nm = names && names[id];
  return P.icon + " " + (NAMES[p.db] || p.db.replace(/^lvs-/, "")) + ": " + (nm || String(p.key));
}
// JSON with its keys in order, so the same record always has the same hash
export function stable(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
}
function nameOf(row) {
  const n = row && (row.name || row.title || row.fname || row.label);
  return typeof n === "string" ? n.slice(0, 60) : "";
}

/* What a set of entries is: {keys: {entry: hash}, names, stores: {"db/store": {keyPath, autoIncrement, version}}, counts: {part: n}}
   snap: {ls: {key: value}, idb: [{name, version, stores: [{name, keyPath, autoIncrement, rows (packed: files as {$bin})}]}]} */
export async function manifestOf(snap, hashText) {
  const keys = {}, names = {}, stores = {}, counts = {};
  const add = (id) => { const pt = partOfId(id); counts[pt] = (counts[pt] || 0) + 1; };
  for (const k of Object.keys(snap.ls || {})) { const id = "ls:" + k; keys[id] = await hashText(snap.ls[k]); add(id); }
  for (const d of snap.idb || []) {
    for (const s of d.stores || []) {
      if (typeof s.keyPath !== "string") continue;                    // (records without their own key can't be merged one by one)
      stores[d.name + "/" + s.name] = { keyPath: s.keyPath, autoIncrement: !!s.autoIncrement, version: d.version || 1 };
      for (const r of s.rows || []) {
        if (!r || r[s.keyPath] === undefined) continue;
        const id = rowId(d.name, s.name, r[s.keyPath]);
        keys[id] = await hashText(stable(r)); add(id);
        const nm = nameOf(r); if (nm) names[id] = nm;
      }
    }
  }
  return { keys, names, stores, counts };
}

/* ---------------- this device ---------------- */
export function readSeen() {
  try { const s = JSON.parse(localStorage.getItem(SEEN_KEY) || "null"); if (s && typeof s === "object") { s.h = s.h || {}; return s; } } catch (e) {}
  return null;
}
export function writeSeen(s) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch (e) {} }

function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function dbExists(name) {
  if (typeof indexedDB === "undefined") return Promise.resolve(false);
  if (indexedDB.databases) return indexedDB.databases().then((l) => l.some((d) => d.name === name), () => true);
  return Promise.resolve(true);
}
// records of one store by key: {JSON key: record}
function readRows(db, store, keys) {
  return dbExists(db).then((yes) => {
    if (!yes) return {};
    return req(indexedDB.open(db)).then((d) => {
      if (!d.objectStoreNames.contains(store)) { d.close(); return {}; }
      const os = d.transaction([store], "readonly").objectStore(store), out = {};
      return Promise.all(keys.map((k) => req(os.get(k)).then((r) => { if (r !== undefined) out[JSON.stringify(k)] = r; }))).then(() => { d.close(); return out; }, (e) => { d.close(); throw e; });
    });
  });
}
function openFor(db, version, defs) {
  const r = indexedDB.open(db, version || 1);
  r.onupgradeneeded = () => {
    const d = r.result;
    Object.keys(defs).forEach((sn) => { if (!d.objectStoreNames.contains(sn)) d.createObjectStore(sn, { keyPath: defs[sn].keyPath, autoIncrement: !!defs[sn].autoIncrement }); });
  };
  return new Promise((res, rej) => {
    r.onblocked = () => rej(new Error("Another tab of the game is open"));
    r.onerror = () => rej(r.error);
    r.onsuccess = () => res(r.result);
  }).catch((e) => { if (e && e.name === "VersionError") return req(indexedDB.open(db)); throw e; });
}
// puts and deletes in one database: [{store, row}] / [{store, key}]
function writeRows(db, version, defs, puts, dels) {
  return openFor(db, version, defs).then((d) => {
    const names = Object.keys(defs).filter((n) => d.objectStoreNames.contains(n));
    if (!names.length) { d.close(); return; }
    return new Promise((res, rej) => {
      const t = d.transaction(names, "readwrite");
      puts.forEach((p) => { if (names.indexOf(p.store) >= 0) t.objectStore(p.store).put(p.row); });
      dels.forEach((p) => { if (names.indexOf(p.store) >= 0) t.objectStore(p.store).delete(p.key); });
      t.oncomplete = () => { d.close(); res(); };
      t.onerror = t.onabort = () => { d.close(); rej(t.error || new Error("couldn't write " + db)); };
    });
  });
}
function undoDb() {
  const r = indexedDB.open(UNDO_DB, 1);
  r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("last")) r.result.createObjectStore("last", { keyPath: "id" }); };
  return req(r);
}
function undoPut(rec) { return undoDb().then((d) => new Promise((res, rej) => { const t = d.transaction(["last"], "readwrite"); t.objectStore("last").put(rec); t.oncomplete = () => { d.close(); res(); }; t.onerror = t.onabort = () => { d.close(); rej(t.error); }; })); }
function undoGet() { return undoDb().then((d) => req(d.transaction(["last"], "readonly").objectStore("last").get("last")).then((r) => { d.close(); return r || null; })); }

/* ---------------- the merge ---------------- */
let A = null;                         // what src/online.js gives: {sb, user, onChange, hashOf, pack, unpack, saved}
function hashText(t) { return A.hashOf(new TextEncoder().encode(String(t))); }
function okKey(k) { return A.saved(k) && partOfKey(k) !== null; }     // never this device's own settings, never the player's progress

// the hashes of what this device has for these entries (null: doesn't have it)
async function localHashes(ids) {
  const out = {}, byStore = {};
  for (const id of ids) {
    const p = parseId(id); out[id] = null;
    if (!p) continue;
    if (p.ls) { const v = localStorage.getItem(p.ls); if (v !== null) out[id] = await hashText(v); continue; }
    (byStore[p.db + "/" + p.store] = byStore[p.db + "/" + p.store] || []).push({ id, key: p.key });
  }
  for (const ds of Object.keys(byStore)) {
    const [db, store] = ds.split("/"), list = byStore[ds];
    let rows = {};
    try { rows = await readRows(db, store, list.map((x) => x.key)); } catch (e) { rows = {}; }
    for (const x of list) {
      const r = rows[JSON.stringify(x.key)];
      if (r !== undefined) out[x.id] = await hashText(stable(await A.pack(r, {})));
    }
  }
  return out;
}
/* take: entries to take from the default; drop: to remove (the default no longer has them, the player never changed them);
   kept: the player's own, kept; same: already as the default */
export async function planFor(act, seen) {
  const M = act.data || {}, keys = M.keys || {}, parts = new Set(act.parts || []);
  const S = seen || { h: {} }, h = S.h || {}, no = new Set(S.x || []);
  const fresh = !!S.fresh && S.v == null && onTitle();       // (once in the city they may have made things already)
  const ok = (id) => { const p = parseId(id); if (!p) return false; if (p.ls && !okKey(p.ls)) return false; const pt = partOfId(id); return pt !== null && parts.has(pt); };
  const ids = Object.keys(keys).filter(ok);
  const gone = Object.keys(h).filter((id) => ok(id) && !(id in keys));
  const L = await localHashes(ids.concat(gone));
  const take = [], drop = [], kept = [], same = [];
  ids.forEach((id) => {
    const N = keys[id], have = L[id], was = h[id];
    if (have === N) same.push(id);
    else if (fresh) take.push(id);
    else if (have == null) (no.has(id) ? kept : take).push(id);
    else if (was && have === was) take.push(id);
    else kept.push(id);
  });
  gone.forEach((id) => { if (L[id] != null && L[id] === h[id]) drop.push(id); });
  return { take, drop, kept, same, gone, fresh };
}
function nextSeen(seen, act, plan) {
  const S = seen || { h: {} }, h = Object.assign({}, S.h || {}), keys = (act.data && act.data.keys) || {};
  plan.gone.forEach((id) => { delete h[id]; });
  Object.keys(keys).forEach((id) => { h[id] = keys[id]; });
  const taken = new Set(plan.take);
  return { v: act.version, at: new Date().toISOString(), h, fresh: false, x: (S.x || []).filter((id) => !taken.has(id)), last: S.last || null };
}
// the entries and files the plan takes, from the "defaults" bucket
async function fetchPackage(s, act, plan) {
  const M = act.data || {};
  if (!plan.take.length) return { ls: {}, rows: [] };
  if (!M.json) throw new Error("this version has no contents");
  const r = await s.storage.from("defaults").download(M.json);
  if (r.error) throw r.error;
  const pkg = JSON.parse(await r.data.text());
  const want = new Set(plan.take), ls = {}, rows = [];
  Object.keys(pkg.ls || {}).forEach((k) => { if (want.has("ls:" + k) && okKey(k)) ls[k] = pkg.ls[k]; });
  (pkg.idb || []).forEach((d) => (d.stores || []).forEach((st) => {
    if (typeof st.keyPath !== "string") return;
    (st.rows || []).forEach((row) => {
      const id = row && row[st.keyPath] !== undefined ? rowId(d.name, st.name, row[st.keyPath]) : null;
      if (id && want.has(id)) rows.push({ id, db: d.name, store: st.name, keyPath: st.keyPath, autoIncrement: !!st.autoIncrement, version: d.version || 1, row });
    });
  }));
  const need = new Set();
  (function walk(v) { if (!v || typeof v !== "object") return; if (typeof v.$bin === "string") { need.add(v.$bin); return; } (Array.isArray(v) ? v : Object.values(v)).forEach(walk); })(rows.map((x) => x.row));
  const got = {};
  for (const hsh of need) {
    const f = await s.storage.from("defaults").download(hsh);
    if (f.error) throw f.error;
    got[hsh] = await f.data.arrayBuffer();
  }
  rows.forEach((x) => { x.row = A.unpack(x.row, got); });
  return { ls, rows };
}
// write it all (the previous state kept for ↩ Keep mine), then the new lvs-defaults-seen
async function put(pkg, plan, act, seen) {
  const back = { id: "last", v: act.version, at: new Date().toISOString(), ls: {}, rows: [] };
  const byDb = {};
  const grp = (db, version) => (byDb[db] = byDb[db] || { version: version || 1, defs: {}, puts: [], dels: [] });
  pkg.rows.forEach((x) => { const g = grp(x.db, x.version); g.defs[x.store] = { keyPath: x.keyPath, autoIncrement: x.autoIncrement }; g.puts.push({ store: x.store, row: x.row, key: x.row[x.keyPath] }); });
  const M = act.data || {}, stores = M.stores || {};
  plan.drop.forEach((id) => {
    const p = parseId(id); if (!p || p.ls) return;
    const sd = stores[p.db + "/" + p.store] || { keyPath: "id" };
    const g = grp(p.db, sd.version); g.defs[p.store] = g.defs[p.store] || { keyPath: sd.keyPath, autoIncrement: !!sd.autoIncrement }; g.dels.push({ store: p.store, key: p.key });
  });
  // what was there before
  for (const db of Object.keys(byDb)) {
    const g = byDb[db], per = {};
    g.puts.concat(g.dels).forEach((x) => { (per[x.store] = per[x.store] || []).push(x.key); });
    for (const st of Object.keys(per)) {
      let old = {}; try { old = await readRows(db, st, per[st]); } catch (e) { old = {}; }
      per[st].forEach((k) => back.rows.push({ db, store: st, key: k, row: old[JSON.stringify(k)] === undefined ? null : old[JSON.stringify(k)], def: g.defs[st], version: g.version }));
    }
  }
  Object.keys(pkg.ls).forEach((k) => { back.ls[k] = localStorage.getItem(k); });
  plan.drop.forEach((id) => { const p = parseId(id); if (p && p.ls) back.ls[p.ls] = localStorage.getItem(p.ls); });
  try { await undoPut(back); } catch (e) { /* (no undo on this device: still fine) */ }
  for (const db of Object.keys(byDb)) { const g = byDb[db]; await writeRows(db, g.version, g.defs, g.puts, g.dels); }
  Object.keys(pkg.ls).forEach((k) => localStorage.setItem(k, pkg.ls[k]));
  plan.drop.forEach((id) => { const p = parseId(id); if (p && p.ls) localStorage.removeItem(p.ls); });
  const nx = nextSeen(seen, act, plan);
  nx.last = { v: act.version, at: nx.at, took: plan.take.slice(0, 400), dropped: plan.drop.slice(0, 400), kept: plan.kept.slice(0, 400), names: pickNames(M.names, plan), show: true, fresh: plan.fresh };
  writeSeen(nx);
  return Object.keys(pkg.ls).concat(plan.drop.map((id) => parseId(id)).filter((p) => p && p.ls).map((p) => p.ls));
}
function pickNames(names, plan) { const o = {}; if (names) plan.take.concat(plan.drop, plan.kept).forEach((id) => { if (names[id]) o[id] = names[id]; }); return o; }
// the running game must not write over what was just put in place: only these keys, until the restart
function hold(keys) {
  const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem, H = new Set(keys);
  Storage.prototype.setItem = function (k, v) { if (this === localStorage && H.has(String(k))) return; return set.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (this === localStorage && H.has(String(k))) return; return rm.call(this, k); };
}
function restart(keys, text) {
  hold(keys);
  note('<div style="font-weight:700">' + esc(text) + '</div>', 0);
  setTimeout(() => location.reload(), 500);
}

/* ---------------- the note at the bottom of the screen ---------------- */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const NBTN = "padding:5px 10px;border-radius:13px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);color:#fff;font:600 12px system-ui;cursor:pointer;margin:4px 4px 0 0;";
let noteEl = null, noteTimer = 0;
function note(html, ms) {
  if (!noteEl) {
    noteEl = document.createElement("div");
    noteEl.id = "defaults-note";
    noteEl.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9600;width:min(440px,94vw);max-height:60vh;overflow:auto;box-sizing:border-box;" +
      "background:rgba(18,16,28,.96);color:#fff;border:1px solid rgba(92,225,255,.45);border-radius:14px;padding:10px 12px;font:12px system-ui;box-shadow:0 10px 28px rgba(0,0,0,.55);";
    noteEl.addEventListener("click", onNote);
    ["keydown", "keyup", "pointerdown", "touchstart"].forEach((ev) => noteEl.addEventListener(ev, (e) => e.stopPropagation()));
    document.body.appendChild(noteEl);
  }
  noteEl.innerHTML = html;
  noteEl.style.display = "block";
  clearTimeout(noteTimer);
  if (ms) noteTimer = setTimeout(hideNote, ms);
}
function hideNote() { if (noteEl) noteEl.style.display = "none"; }
let pending = null, detail = false;
function listHtml(L) {
  const sec = (t, ids) => ids && ids.length ? '<div style="margin-top:6px;font-weight:700">' + t + ' (' + ids.length + ')</div><div style="opacity:.8">' +
    ids.slice(0, 40).map((id) => esc(labelOf(id, L.names))).join("<br>") + (ids.length > 40 ? "<br>… and " + (ids.length - 40) + " more" : "") + '</div>' : "";
  return sec("🆕 New or updated", L.took) + sec("🗑 Taken away", L.dropped) + sec("✋ Kept yours (you changed them)", L.kept);
}
function changedNote() {
  const S = readSeen(), L = S && S.last; if (!L) return;
  const n = (L.took || []).length + (L.dropped || []).length;
  note('<div><b>🆕 The game\'s defaults were updated (version ' + esc(L.v) + '): ' + n + ' thing' + (n === 1 ? "" : "s") + ' changed.</b>' +
    ((L.kept || []).length ? ' Your own changes to ' + L.kept.length + ' thing' + (L.kept.length === 1 ? " were" : "s were") + ' kept.' : '') + '</div>' +
    (detail ? listHtml(L) : '') +
    '<div><button type="button" data-n="what" style="' + NBTN + '">' + (detail ? 'Hide' : 'See what changed') + '</button>' +
    (n ? '<button type="button" data-n="mine" style="' + NBTN + '">↩ Keep mine</button>' : '') +
    '<button type="button" data-n="ok" style="' + NBTN + '">OK</button></div>', detail ? 0 : 15000);
}
function readyNote() {
  if (!pending) return;
  const n = pending.plan.take.length + pending.plan.drop.length;
  note('<div><b>🆕 New game defaults (version ' + esc(pending.act.version) + '): ' + n + ' thing' + (n === 1 ? "" : "s") + ' to update.</b> ' +
    'They are put in place when the game restarts.' + (pending.plan.kept.length ? ' Your own changes (' + pending.plan.kept.length + ') are kept.' : '') + '</div>' +
    '<div><button type="button" data-n="now" style="' + NBTN + '">↻ Restart now</button><button type="button" data-n="later" style="' + NBTN + '">Later</button></div>', 0);
}
function onNote(e) {
  const b = e.target.closest && e.target.closest("[data-n]"); if (!b) return;
  const n = b.getAttribute("data-n");
  if (n === "ok") { hideNote(); dismiss(); return; }
  if (n === "what") { detail = !detail; changedNote(); return; }
  if (n === "later") { pending = null; hideNote(); return; }
  if (n === "now" && pending) {
    const p = pending; pending = null;
    note("<b>⏳ Putting the new defaults in place…</b>", 0);
    put(p.pkg, p.plan, p.act, p.seen).then((keys) => restart(keys, "🆕 Restarting with the new defaults…"), (err) => note("❌ Couldn't put the defaults in place: " + esc(err && err.message), 6000));
    return;
  }
  if (n === "mine") {
    if (!confirm("Put back what you had before this update? (The game restarts.)")) return;
    keepMine().then((keys) => restart(keys, "↩ Putting back what you had…"), (err) => note("❌ " + esc(err && err.message), 6000));
  }
}
function dismiss() { const S = readSeen(); if (S && S.last && S.last.show) { S.last.show = false; writeSeen(S); } }
// ↩ Keep mine: what was there before the last update; the entries it added stay away in later versions too
export async function keepMine() {
  const B = await undoGet(), S = readSeen();
  if (!B || !S || !S.last || B.v !== S.last.v) throw new Error("There's nothing to put back on this device");
  const byDb = {};
  B.rows.forEach((r) => {
    const g = byDb[r.db] = byDb[r.db] || { version: r.version, defs: {}, puts: [], dels: [] };
    g.defs[r.store] = r.def || { keyPath: "id" };
    if (r.row == null) g.dels.push({ store: r.store, key: r.key }); else g.puts.push({ store: r.store, row: r.row });
  });
  for (const db of Object.keys(byDb)) { const g = byDb[db]; await writeRows(db, g.version, g.defs, g.puts, g.dels); }
  const keys = Object.keys(B.ls);
  keys.forEach((k) => { if (B.ls[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, B.ls[k]); });
  const added = new Set();
  keys.forEach((k) => { if (B.ls[k] == null) added.add("ls:" + k); });
  B.rows.forEach((r) => { if (r.row == null) added.add(rowId(r.db, r.store, r.key)); });
  S.x = Array.from(new Set((S.x || []).concat(Array.from(added).filter((id) => S.h[id]))));
  S.last.show = false; S.last.undone = true;
  writeSeen(S);
  return keys;
}

/* ---------------- when ---------------- */
function onTitle() { return window.LVSOnTitle ? window.LVSOnTitle() : !!document.getElementById("title-screen"); }
function timeout(p, ms) { return Promise.race([p, new Promise((res, rej) => setTimeout(() => rej(new Error("timed out")), ms))]); }
let running = null, doneFor = "";
export function checkNow() {
  const u = A && A.user();
  if (!u || running) return running || Promise.resolve(null);
  doneFor = u.id;
  running = run().catch((e) => { if (window.console) console.info("Defaults: not checked now (" + (e && e.message) + "): next start"); return null; })
    .then((r) => { running = null; return r; });
  return running;
}
async function active(s) {
  const r = await timeout(s.from("defaults").select("version, data, files, parts, notes, at").eq("active", true).maybeSingle(), 10000);
  if (r.error) throw r.error;
  return r.data || null;
}
async function run() {
  const s = await timeout(A.sb(), 10000);
  const act = await active(s);
  if (!act) return { none: true };
  const seen = readSeen() || { h: {} };
  if (seen.v === act.version) return { same: true };
  const plan = await planFor(act, seen);
  if (!plan.take.length && !plan.drop.length) { writeSeen(nextSeen(seen, act, plan)); return { plan, applied: false }; }
  const pkg = await fetchPackage(s, act, plan);
  if (onTitle()) {
    const keys = await put(pkg, plan, act, seen);
    restart(keys, "🆕 Getting the game's new defaults (version " + act.version + ")…");
    return { plan, applied: true };
  }
  pending = { pkg, plan, act, seen };          // in the city already: on ↻ Restart (or the next start)
  readyNote();
  return { plan, applied: false, pending: true };
}
// ☁️ Account → 📥 Use the game's defaults: also for what the player changed (asked first, in src/online.js)
export async function useAll() {
  const s = await timeout(A.sb(), 10000);
  const act = await active(s);
  if (!act) throw new Error("No defaults have been rolled out yet");
  const seen = readSeen() || { h: {} };
  const plan = await planFor(act, Object.assign({}, seen, { x: [] }));
  plan.take = plan.take.concat(plan.kept); plan.kept = [];
  if (!plan.take.length && !plan.drop.length) { writeSeen(nextSeen(seen, act, plan)); return { applied: false }; }
  const pkg = await fetchPackage(s, act, plan);
  const keys = await put(pkg, plan, act, seen);
  restart(keys, "📥 Restarting with the game's defaults…");
  return { applied: true };
}
// after the restart: once in the city, say what changed
function sayLater() {
  const S = readSeen(); if (!S || !S.last || !S.last.show) return;
  const iv = setInterval(() => {
    if (onTitle()) return;
    clearInterval(iv);
    setTimeout(changedNote, 1500);
  }, 1000);
}

/* src/online.js: start(api) once; it calls this module's checkNow() when a player is signed in */
export function start(api) {
  A = api;
  // a device that has nothing of the game's yet (seen before the game's modules write anything) is a new player
  // (and stays one only until they have played: a second start with things of their own isn't)
  const S0 = readSeen();
  if (!S0 || (S0.v == null && S0.fresh)) {
    let any = false;
    try { for (let i = 0; i < localStorage.length; i++) if (A.saved(localStorage.key(i))) { any = true; break; } } catch (e) { any = true; }
    writeSeen(Object.assign(S0 || { v: null, h: {} }, { fresh: !any }));
  }
  api.onChange(() => { const u = api.user(); if (u && u.id !== doneFor) checkNow(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sayLater); else sayLater();
}
// ☁️ ⬇ Load from cloud: what was loaded is the player's own (not a new player's empty device)
export function loadedSave() { const S = readSeen() || { h: {} }; S.fresh = false; writeSeen(S); }
// 📢 the admin who just published has it all already
export function published(version, keys) { const S = readSeen() || { h: {} }; writeSeen({ v: version, at: new Date().toISOString(), h: Object.assign({}, S.h, keys), fresh: false, x: S.x || [], last: S.last || null }); }
export const _test = { planFor, nextSeen, stable, partOfKey, hold, pending: () => pending, run: () => run() };
