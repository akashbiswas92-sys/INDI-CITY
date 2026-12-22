/* ☁️ LVS.Online: player accounts and cloud saves (Supabase), and the key for
   the 🌐 Online AI (server/ in this repository). Setup: ONLINE.md.

   The project's address and public key come from the build (GitHub variables
   SUPABASE_URL, SUPABASE_ANON_KEY and AI_SERVER_URL → VITE_… in pages.yml), or
   from ☁️ Account → "Use another server" (kept in this browser as lvs-online).
   Without them the game works as before, saving only in this browser.

   ☁️ Save to cloud: the game's lvs-… settings and creations in localStorage
   (outfits, actions, keyframe animations, citizens, looks, the world, the
   🪞 Look Studio's faces and bodies in lvs-looks: js/09c-look.js; 👪 the
   citizens' base bodies, 🎲 looks and starting things in lvs-citizens:
   js/06y-citizens.js …) and
   the IndexedDB stores where the studios keep files (lvs-fashion,
   lvs-hair, lvs-cast, lvs-world: uploaded clothes, hair, 3D characters,
   world models; lvs-model-info: the ℹ Info .txt notes, js/08d-modelinfo.js;
   lvs-model-parts: the 3D files of ➕ Add object, js/09b-modelparts.js; lvs-inventory: each character's
   🎒 inventory items, js/05h-inventory.js, with its settings in lvs-inventory in localStorage). Files go to the player's own folder in the private "saves"
   bucket, named by their SHA-256, so an unchanged file is uploaded once.
   The save itself is saves/<player>/save.json; the "saves" table row says
   when and how big. ⬇ Load from cloud replaces what this browser has and
   reloads the game. Device settings stay on the device (NOT_SAVED below),
   and so does the Gemini key.

   LVS.Online.configured() / aiServer() / user() / token() -> Promise<string|null>
   LVS.Online.signIn(email, password) / signUp(email, password) / signOut()
   LVS.Online.save() / restore() / lastSave()
   🛠 Admin tools (only for an admin account): src/admin.js. 📢 The game's defaults, rolled out by an
   admin and merged into each player's game at start: src/defaults.js. ONLINE.md sections 6 and 7. */
import * as Defaults from "./defaults.js";      // 📢 the game's defaults, rolled out by an admin (src/admin.js)
const ENV = {
  url: import.meta.env.VITE_SUPABASE_URL || "",
  anon: import.meta.env.VITE_SUPABASE_ANON_KEY || "",
  ai: import.meta.env.VITE_AI_SERVER || ""
};
const AUTH_KEY = "sb-indi-city-auth";            // not "lvs-…": the sign-in is never part of a save
const DBS = ["lvs-fashion", "lvs-hair", "lvs-cast", "lvs-world", "lvs-model-info", "lvs-model-parts", "lvs-inventory"];
// this device's own settings, secrets and caches: never saved to the cloud, never replaced by a load
const NOT_SAVED = [/^lvs-ai-key$/, /^lvs-ai$/, /^lvs-quality$/, /^lvs-voices$/, /^lvs-voice-/, /^lvs-reflect$/, /^lvs-online$/, /^lvs-own-models$/, /^lvs-coi/, /^lvs-log/, /^lvs-app-/, /^lvs-orient$/, /^lvs-defaults-/];   // (📋 the error log and its trail stay on the device: errlog.js; 📱 lvs-app-…: src/app.js; the way up: js/00-boot.js; 📢 which defaults this device has: src/defaults.js)
const SAVE_FILE = "save.json";

function own() { try { return JSON.parse(localStorage.getItem("lvs-online") || "null") || {}; } catch (e) { return {}; } }
function clean(u) { return String(u || "").trim().replace(/\/+$/, ""); }
function conf() { const o = own(); return { url: clean(o.url || ENV.url), anon: String(o.anon || ENV.anon).trim(), ai: clean(o.ai || ENV.ai).replace(/\/v1$/, "") }; }
function configured() { const c = conf(); return !!(c.url && c.anon); }
function aiServer() { return conf().ai; }

/* ---------------- the Supabase client (loaded only for players who use it) ---------------- */
let client = null, clientFor = "", me = null, ready = false;
const listeners = [];
function changed() { listeners.forEach((f) => { try { f(); } catch (e) {} }); }
function sb() {
  const c = conf();
  if (!c.url || !c.anon) return Promise.reject(new Error("No online server is set up for this game (ONLINE.md)"));
  const key = c.url + "|" + c.anon;
  if (client && clientFor === key) return client;
  clientFor = key;
  client = import("@supabase/supabase-js").then(({ createClient }) => {
    const s = createClient(c.url, c.anon, { auth: { storageKey: AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    s.auth.onAuthStateChange((ev, session) => { me = session ? session.user : null; ready = true; changed(); });
    return s.auth.getSession().then(({ data }) => { me = data.session ? data.session.user : null; ready = true; changed(); return s; });
  });
  client.catch(() => { client = null; clientFor = ""; });
  return client;
}
// a returning player (or one coming back from the email link) is signed in again straight away
function wake() {
  if (!configured()) return;
  let had = false;
  try { had = !!localStorage.getItem(AUTH_KEY); } catch (e) {}
  if (had || /access_token=|[?&]code=|error_description=/.test(location.hash + location.search)) sb().catch(() => {});
}
function user() { return me; }
function token() {
  if (!configured() || !me) return Promise.resolve(null);
  return sb().then((s) => s.auth.getSession()).then(({ data }) => (data.session ? data.session.access_token : null), () => null);
}
function back() { return location.origin + location.pathname; }
function signIn(email, password) {
  return sb().then((s) => s.auth.signInWithPassword({ email, password })).then(({ data, error }) => { if (error) throw error; return data.user; });
}
function signUp(email, password) {
  return sb().then((s) => s.auth.signUp({ email, password, options: { emailRedirectTo: back() } })).then(({ data, error }) => {
    if (error) throw error;
    return { user: data.user, confirm: !data.session };          // the project asks new players to confirm their email first
  });
}
function sendLink(email) {
  return sb().then((s) => s.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } })).then(({ error }) => { if (error) throw error; });
}
function signOut() { return sb().then((s) => s.auth.signOut()).then(() => { me = null; changed(); }); }

/* ---------------- what a save holds ---------------- */
function saved(k) { return /^lvs-/.test(k) && !NOT_SAVED.some((r) => r.test(k)); }
function hex(buf) { return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(""); }
function hashOf(bytes) {
  if (window.crypto && crypto.subtle) return crypto.subtle.digest("SHA-256", bytes).then(hex);
  let a = 0x811c9dc5, b = 0x01000193;                              // (no WebCrypto: plain http) two FNV-1a runs
  const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 16777619) >>> 0; b = Math.imul(b ^ u[u.length - 1 - i], 16777619) >>> 0; }
  return Promise.resolve("f" + a.toString(16) + b.toString(16) + u.length.toString(16));
}
const VIEWS = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray };
// a record from IndexedDB as JSON: every Blob / ArrayBuffer / typed array in it becomes {"$bin": hash}, its bytes go in `files`
function pack(v, files) {
  if (v === null || typeof v !== "object") return Promise.resolve(v);
  if (v instanceof Date) return Promise.resolve({ $date: v.toISOString() });
  let bytes = null, as = null, type = "", name;
  if (typeof Blob !== "undefined" && v instanceof Blob) { as = "blob"; type = v.type || ""; if (typeof File !== "undefined" && v instanceof File) { as = "file"; name = v.name; } bytes = v.arrayBuffer(); }
  else if (v instanceof ArrayBuffer) { as = "ab"; bytes = Promise.resolve(v); }
  else if (ArrayBuffer.isView(v)) { as = v.constructor.name; bytes = Promise.resolve(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); }
  if (bytes) return bytes.then((buf) => hashOf(buf).then((h) => { files[h] = { buf, type }; const o = { $bin: h, as, size: buf.byteLength }; if (type) o.type = type; if (name) o.name = name; return o; }));
  if (Array.isArray(v)) return Promise.all(v.map((x) => pack(x, files)));
  const out = {}, ks = Object.keys(v);
  return Promise.all(ks.map((k) => pack(v[k], files))).then((vals) => { ks.forEach((k, i) => { out[k] = vals[i]; }); return out; });
}
function unpack(v, got) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => unpack(x, got));
  if (typeof v.$date === "string" && Object.keys(v).length === 1) return new Date(v.$date);
  if (typeof v.$bin === "string") {
    const buf = got[v.$bin];
    if (!buf) throw new Error("A saved file is missing from the cloud (" + v.$bin.slice(0, 8) + "…)");
    if (v.as === "blob") return new Blob([buf], { type: v.type || "" });
    if (v.as === "file") return typeof File !== "undefined" ? new File([buf], v.name || "file", { type: v.type || "" }) : new Blob([buf], { type: v.type || "" });
    if (v.as === "ab") return buf.slice(0);
    const V = VIEWS[v.as]; return V ? new V(buf.slice(0)) : buf.slice(0);
  }
  const out = {};
  Object.keys(v).forEach((k) => { out[k] = unpack(v[k], got); });
  return out;
}
function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function dbExists(name) {
  if (indexedDB.databases) return indexedDB.databases().then((l) => l.some((d) => d.name === name), () => true);
  return Promise.resolve(true);
}
function dumpDb(name, files) {
  return dbExists(name).then((yes) => {
    if (!yes) return null;                                           // never opened here: nothing to save (and don't create it)
    return req(indexedDB.open(name)).then((db) => {
      const names = Array.from(db.objectStoreNames);
      if (!names.length) { db.close(); return null; }
      const t = db.transaction(names, "readonly");
      return Promise.all(names.map((sn) => {
        const s = t.objectStore(sn);
        return req(s.getAll()).then((rows) => ({ name: sn, keyPath: s.keyPath, autoIncrement: s.autoIncrement, rows }));
      })).then((stores) => { db.close(); return stores; })
        .then((stores) => Promise.all(stores.map((s) => Promise.all(s.rows.map((r) => pack(r, files))).then((rows) => { s.rows = rows; return s; }))))
        .then((stores) => ({ name, version: db.version, stores }));
    });
  });
}
function gather() {
  const ls = {}, files = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (saved(k)) ls[k] = localStorage.getItem(k); }
  const can = typeof indexedDB !== "undefined";
  return Promise.all(can ? DBS.map((n) => dumpDb(n, files).catch(() => null)) : []).then((dbs) => ({
    save: { v: 1, at: new Date().toISOString(), game: "INDI CITY", ls, idb: dbs.filter(Boolean) }, files
  }));
}

/* ---------------- ☁️ save ---------------- */
let busy = "";
function folder() { return me.id + "/"; }
function listAll(s) {
  const all = [];
  function page(off) {
    return s.storage.from("saves").list(me.id, { limit: 1000, offset: off }).then(({ data, error }) => {
      if (error) throw error;
      data.forEach((f) => all.push(f.name));
      return data.length === 1000 ? page(off + 1000) : all;
    });
  }
  return page(0);
}
function save(progress) {
  progress = progress || function () {};
  if (!me) return Promise.reject(new Error("Sign in first"));
  let s, g, names;
  progress("Collecting what you made…");
  return sb().then((x) => { s = x; return gather(); })
    .then((x) => { g = x; return listAll(s); })
    .then((have) => {
      names = new Set(have);
      const todo = Object.keys(g.files).filter((h) => !names.has(h));
      let done = 0;
      // one file at a time: a phone on mobile data keeps going where it left off on the next try
      return todo.reduce((p, h) => p.then(() => {
        progress("Uploading files " + (++done) + " / " + todo.length + "…");
        const f = g.files[h];
        return s.storage.from("saves").upload(folder() + h, new Blob([f.buf], { type: "application/octet-stream" }), { upsert: true, contentType: "application/octet-stream" })
          .then(({ error }) => { if (error) throw error; });
      }), Promise.resolve());
    })
    .then(() => {
      progress("Saving…");
      const text = JSON.stringify(g.save), blob = new Blob([text], { type: "application/json" });
      return s.storage.from("saves").upload(folder() + SAVE_FILE, blob, { upsert: true, contentType: "application/json" })
        .then(({ error }) => { if (error) throw error; return text.length; });
    })
    .then((jsonSize) => {
      const hashes = Object.keys(g.files), bytes = hashes.reduce((n, h) => n + g.files[h].buf.byteLength, jsonSize);
      const summary = { settings: Object.keys(g.save.ls).length, files: hashes.length, stores: g.save.idb.map((d) => d.name + ": " + d.stores.reduce((n, x) => n + x.rows.length, 0)) };
      return s.from("saves").upsert({ user_id: me.id, data: summary, files: hashes, size: bytes, game: g.save.game + " " + g.save.at }, { onConflict: "user_id" })
        .then(({ error }) => { if (error) throw error; })
        .then(() => {                                                // files no save uses any more
          const old = Array.from(names).filter((n) => n !== SAVE_FILE && !g.files[n] && !/^\./.test(n));
          return old.length ? s.storage.from("saves").remove(old.map((n) => folder() + n)).then(() => {}, () => {}) : null;
        })
        .then(() => { last = { at: g.save.at, size: bytes, files: hashes.length }; return last; });
    });
}
let last = null;
function lastSave() {
  if (!me) return Promise.resolve(null);
  return sb().then((s) => s.from("saves").select("size, files, updated_at").eq("user_id", me.id).maybeSingle())
    .then(({ data, error }) => { if (error) throw error; last = data ? { at: data.updated_at, size: data.size, files: (data.files || []).length } : null; return last; });
}

/* ---------------- ⬇ load ---------------- */
function writeDb(d) {
  const r = indexedDB.open(d.name, d.version || 1);
  r.onupgradeneeded = () => {                                       // a studio never used on this device: made as the game makes it
    const db = r.result;
    d.stores.forEach((s) => { if (!db.objectStoreNames.contains(s.name)) db.createObjectStore(s.name, { keyPath: s.keyPath, autoIncrement: !!s.autoIncrement }); });
  };
  return new Promise((res, rej) => {
    r.onblocked = () => rej(new Error("Another tab of the game is open: close it and try again"));
    r.onerror = () => rej(r.error);
    r.onsuccess = () => res(r.result);
  }).catch((e) => {
    if (e && e.name === "VersionError") return req(indexedDB.open(d.name));    // this device has a newer layout: use it
    throw e;
  }).then((db) => {
    const names = d.stores.map((s) => s.name).filter((n) => db.objectStoreNames.contains(n));
    if (!names.length) { db.close(); return; }
    return new Promise((res, rej) => {
      const t = db.transaction(names, "readwrite");
      d.stores.forEach((s) => {
        if (names.indexOf(s.name) < 0) return;
        const os = t.objectStore(s.name); os.clear();
        s.rows.forEach((row) => { if (os.keyPath == null) return; os.put(row); });
      });
      t.oncomplete = () => { db.close(); res(); };
      t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error("couldn't write " + d.name)); };
    });
  });
}
function restore(progress) {
  progress = progress || function () {};
  if (!me) return Promise.reject(new Error("Sign in first"));
  let s, saveData;
  progress("Downloading your save…");
  return sb().then((x) => { s = x; return s.storage.from("saves").download(folder() + SAVE_FILE); })
    .then(({ data, error }) => {
      if (error) throw (/not.?found|404|Object not found/i.test(error.message || "") || error.statusCode === "404" ? new Error("There's no cloud save yet: ☁️ Save to cloud first") : error);
      return data.text();
    })
    .then((t) => {
      saveData = JSON.parse(t);
      if (!saveData || saveData.v !== 1) throw new Error("This cloud save is from a newer version of the game");
      const need = new Set();
      (function walk(v) {
        if (!v || typeof v !== "object") return;
        if (typeof v.$bin === "string") { need.add(v.$bin); return; }
        (Array.isArray(v) ? v : Object.values(v)).forEach(walk);
      })(saveData.idb);
      const got = {}, list = Array.from(need);
      let n = 0;
      return list.reduce((p, h) => p.then(() => {
        progress("Downloading files " + (++n) + " / " + list.length + "…");
        return s.storage.from("saves").download(folder() + h).then(({ data, error }) => { if (error) throw error; return data.arrayBuffer(); }).then((b) => { got[h] = b; });
      }), Promise.resolve()).then(() => got);
    })
    .then((got) => {
      progress("Putting it in place…");
      const dbs = saveData.idb.map((d) => ({ name: d.name, version: d.version, stores: d.stores.map((st) => ({ name: st.name, keyPath: st.keyPath, autoIncrement: st.autoIncrement, rows: st.rows.map((r) => unpack(r, got)) })) }));
      return dbs.reduce((p, d) => p.then(() => writeDb(d)), Promise.resolve());
    })
    .then(() => {
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (saved(k) && !(k in saveData.ls)) drop.push(k); }
      drop.forEach((k) => localStorage.removeItem(k));
      Object.keys(saveData.ls).forEach((k) => { if (saved(k)) localStorage.setItem(k, saveData.ls[k]); });
      Defaults.loadedSave();                                         // 📢 (never treated as a new player's empty game)
      // the running game saves itself when the page closes: it must not write over what was just loaded
      const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
      Storage.prototype.setItem = function (k, v) { if (saved(String(k))) return; return set.call(this, k, v); };
      Storage.prototype.removeItem = function (k) { if (saved(String(k))) return; return rm.call(this, k); };
      progress("Loaded: restarting the game…");
      setTimeout(() => location.reload(), 400);
      return saveData.at;
    });
}

/* ---------------- 🌐 the AI server ---------------- */
function usage() {
  const base = aiServer(); if (!base) return Promise.reject(new Error("No AI server is set up"));
  return token().then((t) => {
    if (!t) throw new Error("Sign in first");
    return fetch(base + "/v1/usage", { headers: { Authorization: "Bearer " + t } });
  }).then((r) => r.json().then((j) => { if (!r.ok) throw new Error((j.error && j.error.message) || "HTTP " + r.status); return j; }));
}

/* ---------------- 👥 Cast panel: ☁️ Account (js/06c-cast.js puts it above 🤖 AI brains) ---------------- */
let open = false, msg = "", info = null, own2 = false;
function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const FIELD = "width:100%;box-sizing:border-box;margin:2px 0 6px;padding:5px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:12px system-ui;";
function mb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
function when(iso) { try { return new Date(iso).toLocaleString(); } catch (e) { return iso; } }
function serverHtml(BTN) {
  const o = own();
  return '<div style="margin-top:8px;font-weight:700">Use another server</div>' +
    '<div style="opacity:.7;font-size:11px;margin-bottom:4px">For your own Supabase project and AI server (ONLINE.md). Empty = the game\'s own.</div>' +
    '<input id="ol-url" placeholder="Supabase URL: https://….supabase.co" value="' + h(o.url) + '" style="' + FIELD + '">' +
    '<input id="ol-anon" placeholder="Supabase anon (public) key" value="' + h(o.anon) + '" style="' + FIELD + '">' +
    '<input id="ol-ai" placeholder="AI server: https://ai.example.com" value="' + h(o.ai) + '" style="' + FIELD + '">' +
    '<button type="button" data-c="ol-conf" style="' + BTN + '">💾 Save</button>';
}
function settingsHtml(BTN) {
  const ok = configured();
  let s = '<button type="button" data-c="ol-open" style="' + BTN + 'width:100%;margin:0 0 6px;padding:7px;' + (me ? 'background:rgba(120,255,170,.12);' : '') + '">☁️ Account' +
    (me ? ' • ' + h(me.email || "signed in") : ok ? ' • sign in to save online' : ' • this browser only') + (open ? ' ▴' : ' ▾') + '</button>';
  if (!open) return s;
  s += '<div style="margin:0 0 8px;padding:8px;border-radius:10px;background:rgba(255,255,255,.04);font-size:12px">';
  if (!ok) {
    s += '<div style="opacity:.8;font-size:11px">This copy of the game has no online server, so everything stays in this browser. ' +
      'Whoever runs the game can add one (ONLINE.md), or you can use your own below.</div>' + serverHtml(BTN);
  } else if (busy) {
    s += '<div>⏳ ' + h(busy) + '</div>';
  } else if (!me) {
    s += '<div style="opacity:.75;font-size:11px;margin-bottom:4px">An account keeps your outfits, actions, animations, citizens and 3D models online, so they follow you to any device' +
      (aiServer() ? ', and lets residents think with the 🌐 Online AI: no Gemini key needed' : '') + '.</div>' +
      '<input id="ol-email" type="email" autocomplete="email" placeholder="Email" style="' + FIELD + '">' +
      '<input id="ol-pass" type="password" autocomplete="current-password" placeholder="Password (8 or more letters)" style="' + FIELD + '">' +
      '<button type="button" data-c="ol-in" style="' + BTN + 'margin:2px 4px 2px 0">🔓 Sign in</button>' +
      '<button type="button" data-c="ol-up" style="' + BTN + 'margin:2px 4px 2px 0">✨ Create account</button>' +
      (inApp() ? '' : '<button type="button" data-c="ol-link" style="' + BTN + 'margin:2px 4px 2px 0">✉️ Email me a link</button>');
  } else {
    s += '<div style="margin-bottom:6px">Signed in as <b>' + h(me.email || me.id) + '</b>' + (isAdmin() ? ' 🛠 Admin' : '') + ' <button type="button" data-c="ol-out" style="' + BTN + 'padding:2px 8px">Sign out</button></div>' +
      '<button type="button" data-c="ol-save" style="' + BTN + 'margin:2px 4px 2px 0">☁️ Save to cloud</button>' +
      '<button type="button" data-c="ol-load" style="' + BTN + 'margin:2px 4px 2px 0">⬇ Load from cloud</button>' +
      '<div style="opacity:.75;font-size:11px;margin-top:4px">' + (last ? 'Last cloud save: ' + h(when(last.at)) + ' · ' + mb(last.size) + ' · ' + last.files + ' files' : 'No cloud save yet.') +
      ' Loading replaces what this browser has. Your Gemini key and this device\'s settings stay here.</div>';
    if (blocked) s += '<div style="margin-top:4px;font-size:11px;color:#ffb3b3">🚫 An admin has stopped this account from saving online and sharing' + (blocked.reason ? ': ' + h(blocked.reason) : '') + '.</div>';
    s += defaultsHtml(BTN);
    if (isAdmin()) s += '<button type="button" data-c="ol-admin" style="' + BTN + 'width:100%;margin-top:6px;padding:7px;border-color:rgba(92,225,255,.6)">🛠 Admin tools: players, gallery, 📢 roll out defaults</button>';
    if (aiServer()) s += '<div style="opacity:.75;font-size:11px;margin-top:4px">🌐 Online AI: ' + (info ? h(info) : '<button type="button" data-c="ol-usage" style="' + BTN + 'padding:1px 8px">how much is left today?</button>') + '</div>';
  }
  if (msg) s += '<div style="margin-top:6px;font-size:11px">' + h(msg) + '</div>';
  if (ok) s += '<div style="margin-top:6px"><button type="button" data-c="ol-own" style="' + BTN + 'padding:2px 8px;font-weight:400;opacity:.8">⚙ Server' + (own2 ? ' ▴' : ' ▾') + '</button></div>' + (own2 ? serverHtml(BTN) : '');
  return s + '</div>';
}
/* 📱 Inside the Android app (src/app.js) a link in an email opens the phone's browser, not the app,
   so it can't sign the app in. There: no "Email me a link", and a new account is confirmed in the
   browser, then signed in here with its password. */
function inApp() { return !!(window.LVS && window.LVS.App && window.LVS.App.inApp); }
const CONFIRM_APP = "✉️ Check your email and open the link. It opens in your browser: then come back here and sign in with your password";
function val(panel, id) { const e = panel && panel.querySelector("#" + id); return e ? e.value.trim() : ""; }
function toast(t, ms) { if (window.showToast) window.showToast(t, ms || 2400); }
function why(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return "That email and password don't match an account";
  if (/Email not confirmed/i.test(m)) return "Confirm your email first: open the link we sent you" + (inApp() ? " (it opens in your browser), then sign in here" : "");
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Can't reach the online server: are you offline?";
  if (/row-level security/i.test(m)) return blocked ? "🚫 An admin has stopped this account from saving online and sharing" : "The online server refused this";
  return m;
}
function onClick(c, panel, rerender) {
  const redo = rerender || function () {};
  if (c === "ol-open") { open = !open; if (open && me && !last) lastSave().then(redo, () => {}); if (open && me) blockedState().then(redo, () => {}); redo(); return true; }
  if (c === "ol-own") { own2 = !own2; redo(); return true; }
  if (c === "ol-conf") {
    const o = { url: val(panel, "ol-url"), anon: val(panel, "ol-anon"), ai: val(panel, "ol-ai") };
    if (o.url && !/^https?:\/\//.test(o.url) || o.ai && !/^https?:\/\//.test(o.ai)) { msg = "❌ Addresses start with https://"; redo(); return true; }
    try { if (o.url || o.anon || o.ai) localStorage.setItem("lvs-online", JSON.stringify(o)); else localStorage.removeItem("lvs-online"); } catch (e) {}
    client = null; clientFor = ""; me = null; last = null; info = null; msg = "Saved"; wake(); redo(); changed(); return true;
  }
  const work = (label, p, ok) => {
    busy = label; msg = ""; redo();
    p.then((r) => { busy = ""; msg = ok ? ok(r) : ""; redo(); }, (e) => { busy = ""; msg = "❌ " + why(e); redo(); });
    return true;
  };
  if (c === "ol-in" || c === "ol-up") {
    const email = val(panel, "ol-email"), pass = panel && panel.querySelector("#ol-pass") ? panel.querySelector("#ol-pass").value : "";
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg = "❌ Type your email"; redo(); return true; }
    if (pass.length < 8) { msg = "❌ The password needs 8 or more letters"; redo(); return true; }
    if (c === "ol-in") return work("Signing in…", signIn(email, pass).then(() => lastSave().catch(() => null)), () => "✅ Signed in");
    return work("Creating your account…", signUp(email, pass), (r) => r.confirm ? (inApp() ? CONFIRM_APP : "✉️ Check your email and open the link to finish") : "✅ Account made: you're signed in");
  }
  if (c === "ol-link") {
    const email = val(panel, "ol-email");
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg = "❌ Type your email"; redo(); return true; }
    return work("Sending…", sendLink(email), () => "✉️ Open the link we sent to " + email + " on this device");
  }
  if (c === "ol-out") return work("Signing out…", signOut(), () => "Signed out");
  if (c === "ol-save") return work("Saving…", save((t) => { busy = t; redo(); }), (r) => { toast("☁️ Saved online"); return "✅ Saved: " + mb(r.size) + ", " + r.files + " files"; });
  if (c === "ol-load") {
    if (!confirm("Load your cloud save? It replaces the outfits, actions, animations, citizens and models in this browser, then restarts the game.")) return true;
    return work("Loading…", restore((t) => { busy = t; redo(); }), () => "✅ Loaded");
  }
  if (c === "ol-admin") {                                       // 🛠 (src/admin.js, loaded only for admins)
    if (!isAdmin()) return true;
    import("./admin.js").then((m) => m.open(adminApi()), (e) => { msg = "❌ " + why(e); redo(); });
    return true;
  }
  if (c === "ol-defaults") {
    if (!confirm("Use the game's defaults for everything they cover, in place of your own versions? The game restarts if anything changes.")) return true;
    return work("Getting the game's defaults…", Defaults.useAll(), (r) => r && r.applied ? "Restarting…" : "✅ You have the game's defaults already");
  }
  if (c === "ol-usage") {
    info = "…"; redo();
    usage().then((u) => { info = u.today + " of " + u.perDay + " answers used today" + (u.model ? " · " + u.model : ""); }, (e) => { info = "❌ " + why(e); }).then(redo);
    return true;
  }
  return false;
}
function editing() { return !!busy; }
// 🚫 an admin can stop an account from saving online and sharing (supabase/migrations: "blocked")
let blocked = null;
function blockedState() {
  if (!me) return Promise.resolve(null);
  return sb().then((s) => s.from("blocked").select("reason, at").eq("user_id", me.id).maybeSingle()).then(({ data }) => { blocked = data || null; return blocked; });
}
function defaultsHtml(BTN) {
  const S = Defaults.readSeen();
  if (!S || S.v == null) return '';
  return '<div style="opacity:.75;font-size:11px;margin-top:4px">📢 The game\'s defaults: version ' + h(S.v) + (S.last && S.last.kept && S.last.kept.length ? ' · you kept ' + S.last.kept.length + ' of your own' : '') +
    ' <button type="button" data-c="ol-defaults" style="' + BTN + 'padding:1px 8px;font-weight:400">📥 Use the game\'s defaults</button></div>';
}
// what src/admin.js works with (the server checks every request: this only saves writing it twice)
function adminApi() {
  return { sb, user, isAdmin, saved, hashOf, pack, unpack, dumpDb, DBS, NOT_SAVED, SAVE_FILE, Defaults, mb, when, h, toast, why };
}
// 🛠 an admin is marked in Supabase (app_metadata.role, which only the project owner can set: ONLINE.md "Admin account")
function isAdmin() { return !!(me && me.app_metadata && me.app_metadata.role === "admin"); }

/* ---------------- 🚪 sign in first (on the title card, before ▶ ENTER INDI CITY) ----------------
   Only in a copy of the game with an online server. A returning player (or one back from the
   email link) passes straight through; with no network the player can still play offline,
   saving only in this browser. The world keeps loading behind the card meanwhile.
   This is the way in, not the lock: what an account protects (cloud saves, the 🌐 AI) is
   checked by Supabase and the AI server on every request. */
let gateOn = false, gateMsg = "", gateBusy = "", gateNet = false, gateOff = false;
const gateTyped = { email: "", pass: "" };
function gated() { return gateOn; }
function gateBox() { return document.getElementById("login-box"); }
function gateShow() {
  const b = gateBox(); if (!b) return;
  const e0 = b.querySelector("#lg-email"), p0 = b.querySelector("#lg-pass");       // keep what was typed
  if (e0) gateTyped.email = e0.value;
  if (p0) gateTyped.pass = p0.value;
  const BTN = 'class="btn-sec" style="width:auto;flex:1;padding:9px 6px;font-size:12px;margin:0"';
  let s;
  if (me) {
    s = '<div class="login-who">✅ Signed in as <b>' + h(me.email || "player") + '</b>' + (isAdmin() ? ' <span class="login-admin">🛠 Admin</span>' : '') +
      ' <button type="button" data-g="out" class="login-link">Sign out</button></div>';
  } else if (gateBusy) {
    s = '<div class="login-who">⏳ ' + h(gateBusy) + '</div>';
  } else if (gateOff) {
    s = '<div class="login-who">📴 Playing offline: saved in this browser only. <button type="button" data-g="back" class="login-link">Sign in</button></div>';
  } else {
    s = '<div class="login-head">Sign in to play</div>' +
      '<input id="lg-email" type="email" autocomplete="email" placeholder="Email" class="login-in">' +
      '<input id="lg-pass" type="password" autocomplete="current-password" placeholder="Password (8 or more letters)" class="login-in">' +
      '<button type="button" data-g="in" class="btn-pri" style="margin:4px 0 6px">🔓 SIGN IN</button>' +
      '<div style="display:flex;gap:6px"><button type="button" data-g="up" ' + BTN + '>✨ Create account</button>' +
      (inApp() ? '' : '<button type="button" data-g="link" ' + BTN + '>✉️ Email me a link</button>') + '</div>' +
      (gateNet ? '<button type="button" data-g="off" class="login-link" style="margin-top:8px">📴 Play offline (saved in this browser only)</button>' : '');
  }
  if (gateMsg && !gateBusy) s += '<div class="login-msg">' + h(gateMsg) + '</div>';
  b.innerHTML = s;
  const e1 = b.querySelector("#lg-email"), p1 = b.querySelector("#lg-pass");
  if (e1) e1.value = gateTyped.email;
  if (p1) p1.value = me ? "" : gateTyped.pass;
  if (me) gateTyped.pass = "";
}
function gateSet(on) {
  gateOn = on;
  document.body.classList.toggle("lvs-gate", on);
  gateShow();
}
function gateClick(e) {
  const t = e.target.closest && e.target.closest("[data-g]"); if (!t) return;
  const g = t.getAttribute("data-g"), b = gateBox();
  const email = b.querySelector("#lg-email") ? b.querySelector("#lg-email").value.trim() : "", pass = b.querySelector("#lg-pass") ? b.querySelector("#lg-pass").value : "";
  const run = (label, p, ok) => {
    gateBusy = label; gateMsg = ""; gateShow();
    p.then((r) => { gateBusy = ""; gateMsg = ok ? ok(r) : ""; gateSet(!me); }, (err) => {
      gateBusy = ""; gateMsg = "❌ " + why(err); if (/offline/.test(gateMsg)) gateNet = true; gateShow();
    });
  };
  if (g === "off") { gateMsg = ""; gateOff = true; return gateSet(false); }
  if (g === "back") { gateOff = false; return gateSet(true); }
  if (g === "out") return run("Signing out…", signOut(), () => "Signed out");
  if (!/^\S+@\S+\.\S+$/.test(email)) { gateMsg = "❌ Type your email"; return gateShow(); }
  if (g === "link") return run("Sending…", sendLink(email), () => "✉️ Open the link we sent to " + email + " on this device");
  if (pass.length < 8) { gateMsg = "❌ The password needs 8 or more letters"; return gateShow(); }
  if (g === "in") return run("Signing in…", signIn(email, pass));
  if (g === "up") return run("Creating your account…", signUp(email, pass), (r) => r.confirm ? (inApp() ? CONFIRM_APP : "✉️ Check your email and open the link to finish, then come back here") : "");
}
function gate() {
  if (!configured()) return;
  const card = document.querySelector("#title-screen .title-card"), enter = document.getElementById("btn-enter");
  if (!card || gateBox()) return;
  const b = document.createElement("div");
  b.id = "login-box";
  card.insertBefore(b, enter || null);
  b.addEventListener("click", gateClick);
  b.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "lg-pass") { const k = b.querySelector('[data-g="in"]'); if (k) k.click(); } e.stopPropagation(); });
  b.addEventListener("keyup", (e) => e.stopPropagation());
  let had = false;
  try { had = !!localStorage.getItem(AUTH_KEY) || /access_token=|[?&]code=/.test(location.hash + location.search); } catch (e) {}
  if (typeof navigator !== "undefined" && navigator.onLine === false) gateNet = true;
  gateBusy = had ? "Signing you in…" : "";
  gateSet(true);
  // a player coming back may be on a slow line: after 10 s show the form (and the offline way in)
  const slow = had ? setTimeout(() => { if (gateBusy === "Signing you in…") { gateBusy = ""; gateNet = true; gateShow(); } }, 10000) : 0;
  sb().then(() => { clearTimeout(slow); if (gateBusy === "Signing you in…") gateBusy = ""; gateSet(gateOn && !me); },
    () => { clearTimeout(slow); gateBusy = ""; gateNet = true; gateShow(); });
  // signed in → the way in opens; signed out on the title screen → it closes again (not mid-game, not after 📴 Play offline)
  listeners.push(() => {
    if (!gateBox() || gateBusy) return;
    const t = document.getElementById("title-screen");
    if (me) { gateOff = false; gateSet(false); } else if (!gateOff && t && t.style.display !== "none") gateSet(true);
  });
}

window.LVS = window.LVS || {};
window.LVS.Online = {
  configured, aiServer, user, token, signIn, signUp, sendLink, signOut, save, restore, lastSave, usage, isAdmin, gated,
  settingsHtml, onClick, editing, onChange: (f) => listeners.push(f), ready: () => ready, NOT_SAVED,
  _pack: pack, _unpack: unpack, _gather: gather,          // (tests)
  _pass: () => { gateOff = true; gateSet(false); }         // (tests/smoke.test.cjs: past the sign-in card)
};
Defaults.start({ sb, user, saved, hashOf, pack, unpack, onChange: (f) => listeners.push(f) });
wake();
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", gate); else gate();
