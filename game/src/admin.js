/* 🛠 Admin tools (☁️ Account → 🛠 Admin tools, only for an account marked admin: ONLINE.md "Admin account").
   Loaded only when an admin opens it. Every request is checked by Supabase itself
   (supabase/migrations/20261221120000_admin_and_defaults.sql): this panel can't do anything the
   server doesn't allow an admin.

   👥 Players   everyone with an account: email, when they joined and last signed in, their cloud
               save (size, when), ⭐ admin / 🚫 blocked. Tap one: what their save holds (by
               category, with its files), ⬇ download it as a file (read only: never loaded into
               the admin's own game), 🚫 block / ✅ unblock (a blocked player can still play, but
               can't save online or share), ⭐ make admin / remove admin (never the last admin;
               they sign in again to get or lose the tools).
   🖼 Gallery   what players shared, newest first: 🗑 remove.
   📢 Roll out  the admin's own setup as the game's defaults for every player (src/defaults.js
               merges it on each player's device): pick the categories, 🔍 preview what changes
               against the active version (and what the 🛡 child rules will refuse), 📢 publish.
   📜 History   every version: ⏪ make an older (or newer) one active, ⏹ switch defaults off.
   🧾 Log       what admins did. */
let A = null, D = null;                // src/online.js adminApi(); src/defaults.js
let panel = null, tab = "players", busy = "", msg = "", q = "";
let players = null, pl = null, plSave = null, gallery = null, history = null, log = null;
let pick = null, keepOthers = true, notes = "", preview = null;

const BTN = "padding:5px 10px;border-radius:13px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#fff;font:600 12px system-ui;cursor:pointer;";
const FIELD = "width:100%;box-sizing:border-box;margin:2px 0 6px;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.35);color:#fff;font:12px system-ui;";
const ROW = "padding:6px 4px;border-top:1px solid rgba(255,255,255,.08);";
const SMALL = "opacity:.65;font-size:11px;";
const KIND = { outfit: "👗", action: "🤝", keyframes: "🎞", citizen: "👪", model: "🧍", look: "🪞", world: "🌍" };

function h(s) { return A.h(s); }
function when(t) { return t ? A.when(t) : "never"; }
function day(t) { try { return t ? new Date(t).toLocaleDateString() : "never"; } catch (e) { return t; } }
function size(n) { return n ? A.mb(n) : "—"; }
function hashText(t) { return A.hashOf(new TextEncoder().encode(String(t))); }
function fail(e) { busy = ""; msg = "❌ " + A.why(e); render(); }
function ok(r) { if (r && r.error) throw r.error; return r ? r.data : null; }
function badge(t, c) { return ' <span style="display:inline-block;padding:0 6px;border-radius:999px;font-size:10px;font-weight:800;background:' + c + '">' + t + '</span>'; }
function me() { const u = A.user(); return u ? u.id : ""; }

export function open(api) {
  A = api; D = api.Defaults;
  if (!A.isAdmin()) return;
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "admin-panel";
    panel.style.cssText = "position:fixed;inset:6px;margin:auto;width:min(760px,calc(100vw - 12px));max-height:calc(100vh - 12px);height:fit-content;z-index:2600;display:flex;flex-direction:column;" +
      "background:#12101c;color:#fff;border:1px solid rgba(92,225,255,.4);border-radius:16px;font:13px system-ui;box-sizing:border-box;box-shadow:0 12px 40px rgba(0,0,0,.6);";
    document.body.appendChild(panel);
    panel.addEventListener("click", onClick);
    panel.addEventListener("input", onInput);
    panel.addEventListener("change", onInput);
    ["keydown", "keyup", "keypress", "wheel", "pointerdown", "touchstart"].forEach((ev) => panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== "keydown" && ev !== "keyup" && ev !== "keypress" }));
  }
  panel.style.display = "flex";
  show(tab);
}
export function close() { if (panel) panel.style.display = "none"; }
export function isShown() { return !!panel && panel.style.display !== "none"; }

function show(t) {
  tab = t; msg = "";
  if (t === "players" && !players) loadPlayers();
  if (t === "gallery") loadGallery();
  if (t === "history") loadHistory();
  if (t === "log") loadLog();
  if (t === "rollout") { if (!pick) pick = new Set(D.PARTS.filter((p) => !p.off).map((p) => p.id)); countIdb().then((c) => { idbCounts = c; render(); }, () => {}); }
  render();
}

/* ---------------- drawing ---------------- */
function render() {
  if (!panel || panel.style.display === "none") return;
  const body = panel.querySelector("#adm-body"), sc = body ? body.scrollTop : 0;
  const tabs = [["players", "👥 Players"], ["gallery", "🖼 Gallery"], ["rollout", "📢 Roll out"], ["history", "📜 History"], ["log", "🧾 Log"]];
  const on = tab === "player" ? "players" : tab;
  let s = '<div style="padding:10px 12px 6px;border-bottom:1px solid rgba(255,255,255,.12)">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:15px">🛠 Admin</b>' +
    '<button type="button" data-a="close" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer">✕</button></div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:4px">' + tabs.map((t) => '<button type="button" data-a="tab" data-t="' + t[0] + '" style="' + BTN + (on === t[0] ? 'background:#5ce1ff;color:#111;border-color:#5ce1ff;' : '') + '">' + t[1] + '</button>').join("") + '</div></div>';
  s += '<div id="adm-body" style="padding:8px 12px 12px;overflow:auto;flex:1;min-height:0">';
  if (busy) s += '<div style="margin:4px 0 8px">⏳ ' + h(busy) + '</div>';
  if (msg) s += '<div style="margin:4px 0 8px;font-size:12px">' + h(msg) + '</div>';
  s += ({ players: playersHtml, player: playerHtml, gallery: galleryHtml, rollout: rolloutHtml, history: historyHtml, log: logHtml }[tab] || playersHtml)();
  s += '</div>';
  const typing = document.activeElement && panel.contains(document.activeElement) && document.activeElement.id;
  panel.innerHTML = s;
  const b2 = panel.querySelector("#adm-body"); if (b2) b2.scrollTop = sc;
  if (typing) { const el = panel.querySelector("#" + typing); if (el) { el.focus(); if (el.setSelectionRange && el.value != null) try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} } }
}

function playersHtml() {
  if (!players) return busy ? '' : '<div style="' + SMALL + '">No players loaded.</div>';
  const f = q.trim().toLowerCase(), list = players.filter((p) => !f || String(p.email || "").toLowerCase().indexOf(f) >= 0 || p.id.indexOf(f) === 0);
  let s = '<input id="adm-q" type="search" placeholder="🔍 Search by email" value="' + h(q) + '" style="' + FIELD + '">' +
    '<div style="' + SMALL + 'margin-bottom:4px">' + list.length + ' of ' + players.length + ' players · ' + players.filter((p) => p.is_admin).length + ' admin · ' + players.filter((p) => p.blocked).length + ' blocked ' +
    '<button type="button" data-a="reload" style="' + BTN + 'padding:1px 8px;font-weight:400">↻</button></div>';
  list.slice(0, 300).forEach((p) => {
    s += '<div data-a="pl" data-id="' + h(p.id) + '" style="' + ROW + 'cursor:pointer">' +
      '<div><b>' + h(p.email || p.id) + '</b>' + (p.is_admin ? badge("⭐ admin", "rgba(92,225,255,.25)") : "") + (p.blocked ? badge("🚫 blocked", "rgba(255,90,90,.3)") : "") + (p.id === me() ? badge("you", "rgba(255,255,255,.15)") : "") + '</div>' +
      '<div style="' + SMALL + '">joined ' + h(day(p.created_at)) + ' · last in ' + h(day(p.last_sign_in_at)) + ' · ' +
      (p.save_updated_at ? '☁️ ' + h(size(p.save_size)) + ', ' + h(p.save_files) + ' files, saved ' + h(day(p.save_updated_at)) : 'no cloud save') + '</div></div>';
  });
  if (list.length > 300) s += '<div style="' + SMALL + '">… ' + (list.length - 300) + ' more: search to find them</div>';
  return s;
}
function playerHtml() {
  const p = pl; if (!p) return '';
  const self = p.id === me();
  let s = '<button type="button" data-a="tab" data-t="players" style="' + BTN + 'margin-bottom:6px">← Players</button>' +
    '<div style="font-size:14px"><b>' + h(p.email || p.id) + '</b>' + (p.is_admin ? badge("⭐ admin", "rgba(92,225,255,.25)") : "") + (p.blocked ? badge("🚫 blocked", "rgba(255,90,90,.3)") : "") + '</div>' +
    '<div style="' + SMALL + '">joined ' + h(when(p.created_at)) + ' · last signed in ' + h(when(p.last_sign_in_at)) + '<br>id ' + h(p.id) + '</div>' +
    (p.blocked ? '<div style="font-size:12px;color:#ffb3b3;margin-top:4px">🚫 Blocked' + (p.blocked_reason ? ': ' + h(p.blocked_reason) : '') + '. They can play, but not save online or share.</div>' : '') +
    '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:8px 0">' +
    (p.save_updated_at ? '<button type="button" data-a="dl" style="' + BTN + '">⬇ Download their save as a file</button>' : '') +
    (self ? '' : p.blocked ? '<button type="button" data-a="unblock" style="' + BTN + '">✅ Unblock</button>' : '<button type="button" data-a="block" style="' + BTN + '">🚫 Block</button>') +
    (p.is_admin ? '<button type="button" data-a="unadmin" style="' + BTN + '">Remove admin</button>' : '<button type="button" data-a="admin" style="' + BTN + '">⭐ Make admin</button>') + '</div>' +
    '<div style="' + SMALL + '">Downloading only saves a copy on this device: it never changes your own game or theirs. A change of admin takes effect when they sign out and in again.</div>';
  s += '<div style="font-weight:700;margin:10px 0 2px">☁️ Their cloud save</div>';
  if (!p.save_updated_at) return s + '<div style="' + SMALL + '">They haven\'t saved to the cloud.</div>';
  s += '<div style="' + SMALL + '">' + h(size(p.save_size)) + ' · ' + h(p.save_files) + ' files · saved ' + h(when(p.save_updated_at)) + (p.game ? ' · ' + h(p.game) : '') + '</div>';
  if (!plSave) return s + (busy ? '' : '<button type="button" data-a="sum" style="' + BTN + 'margin-top:4px">🔍 See what it holds</button>');
  if (plSave.error) return s + '<div style="font-size:12px">❌ ' + h(plSave.error) + '</div>';
  const S = plSave.sum;
  s += '<div style="margin-top:4px">' + D.PARTS.filter((x) => S.parts[x.id]).map((x) => {
    const c = S.parts[x.id];
    return '<div style="' + ROW + '"><b>' + x.icon + ' ' + h(x.name) + '</b> <span style="' + SMALL + '">' + c.n + ' entr' + (c.n === 1 ? 'y' : 'ies') + ' · ' + h(size(c.bytes)) + '</span>' +
      '<div style="' + SMALL + '">' + c.what.slice(0, 12).map(h).join(" · ") + (c.what.length > 12 ? " …" : "") + '</div></div>';
  }).join("") + '</div>';
  if (S.never.length) s += '<div style="' + SMALL + 'margin-top:4px">Their own progress (never rolled out): ' + S.never.map(h).join(", ") + '</div>';
  s += '<div style="font-weight:700;margin:10px 0 2px">📁 Files (' + S.files.length + ')</div>';
  S.files.slice(0, 80).forEach((f) => {
    s += '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;' + ROW + '"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + h(f.name || f.type || "file") +
      ' <span style="' + SMALL + '">' + h(size(f.size)) + ' · ' + h(f.where) + '</span></span><button type="button" data-a="dlf" data-h="' + h(f.hash) + '" style="' + BTN + 'padding:2px 8px">⬇</button></div>';
  });
  if (S.files.length > 80) s += '<div style="' + SMALL + '">… ' + (S.files.length - 80) + ' more</div>';
  return s;
}
function galleryHtml() {
  if (!gallery) return '';
  if (!gallery.length) return '<div style="' + SMALL + '">Nothing has been shared yet.</div>';
  const who = {}; (players || []).forEach((p) => { who[p.id] = p.email; });
  return '<div style="' + SMALL + 'margin-bottom:4px">The newest ' + gallery.length + ' shared things. Removing one also removes its file.</div>' + gallery.map((g) =>
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;' + ROW + '"><span style="min-width:0"><b>' + (KIND[g.kind] || "•") + ' ' + h(g.name) + '</b>' +
    '<div style="' + SMALL + '">' + h(g.kind) + ' · by ' + h(who[g.owner] || String(g.owner).slice(0, 8)) + ' · ' + h(day(g.created_at)) + ' · taken ' + h(g.takes || 0) + '×' + (g.about ? ' · ' + h(String(g.about).slice(0, 120)) : '') + '</div></span>' +
    '<button type="button" data-a="gdel" data-id="' + h(g.id) + '" style="' + BTN + '">🗑 Remove</button></div>').join("");
}
function rolloutHtml() {
  const counts = localCounts();
  let s = '<div style="' + SMALL + 'margin-bottom:6px">Your own game\'s setup becomes the game\'s defaults for every player. ' +
    'New players get all of it. Players who already have something keep what they changed themselves and get the rest. ' +
    'This device\'s own settings (AI key, graphics, voices, sign-in, the log) and players\' own progress are never included.</div>';
  s += '<div style="font-weight:700;margin:4px 0 2px">What to roll out</div>';
  D.PARTS.forEach((x) => {
    s += '<label style="display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer"><input type="checkbox" data-part="' + x.id + '"' + (pick.has(x.id) ? ' checked' : '') + '> ' +
      x.icon + ' ' + h(x.name) + ' <span style="' + SMALL + '">' + (counts[x.id] != null ? counts[x.id] + ' here' : '') + '</span></label>';
  });
  s += '<label style="display:flex;align-items:center;gap:6px;padding:3px 0;cursor:pointer;margin-top:2px"><input type="checkbox" id="adm-keep"' + (keepOthers ? ' checked' : '') + '> ' +
    'Keep what the active version has for the categories not ticked</label>' +
    '<textarea id="adm-notes" rows="2" maxlength="1000" placeholder="Notes: what changed (players don\'t see this)" style="' + FIELD + 'resize:vertical">' + h(notes) + '</textarea>' +
    '<div style="display:flex;flex-wrap:wrap;gap:4px"><button type="button" data-a="prev" style="' + BTN + '">🔍 Preview</button>' +
    (preview && !preview.error ? '<button type="button" data-a="pub" style="' + BTN + 'border:none;background:linear-gradient(90deg,#ff3e8a,#ff8a3d)">📢 Publish as the new default</button>' : '') + '</div>';
  if (preview) s += previewHtml(preview);
  return s;
}
function previewHtml(P) {
  if (P.error) return '<div style="margin-top:8px">❌ ' + h(P.error) + '</div>';
  const lab = (id) => h(D.labelOf(id, P.manifest.names));
  const list = (t, ids) => '<div style="margin-top:6px"><b>' + t + ' (' + ids.length + ')</b>' + (ids.length ? '<div style="' + SMALL + '">' + ids.slice(0, 30).map(lab).join("<br>") + (ids.length > 30 ? "<br>… " + (ids.length - 30) + " more" : "") + '</div>' : '') + '</div>';
  let s = '<div style="margin-top:10px;padding:8px;border-radius:10px;background:rgba(255,255,255,.05)">' +
    '<div><b>' + (P.act ? 'Compared with the active version ' + h(P.act.version) : 'The first default (nothing is active yet)') + '</b></div>' +
    '<div style="' + SMALL + '">' + h(P.parts.map((id) => D.part(id).icon + " " + D.part(id).name).join(" · ")) + '</div>' +
    list("🆕 Added", P.added) + list("✏️ Changed", P.changed) + list("🗑 Removed", P.removed) +
    '<div style="' + SMALL + 'margin-top:6px">' + P.same + ' unchanged · ' + P.total + ' entries in all · ' + h(size(P.bytes)) + '</div>' +
    '<div style="margin-top:6px"><b>📁 Files to upload: ' + P.upload.length + '</b> <span style="' + SMALL + '">' + h(size(P.uploadBytes)) + (P.carried ? ' (' + P.carried + ' kept from version ' + h(P.act.version) + ')' : '') + '</span></div>';
  if (P.warn.length) s += '<div style="margin-top:8px;color:#ffd27a"><b>🛡 The child rules will refuse ' + P.warn.length + ' thing' + (P.warn.length === 1 ? '' : 's') + ' on every player\'s game:</b><div style="font-size:11px">' + P.warn.slice(0, 30).map(h).join("<br>") + '</div></div>';
  s += '<div style="margin-top:8px;color:#ffb3b3;font-size:12px">⚠ Everything published, its files too, can be read by every signed-in player.</div>';
  if (!P.added.length && !P.changed.length && !P.removed.length && P.act) s += '<div style="margin-top:6px;font-size:12px">Nothing changes: no need to publish.</div>';
  return s + '</div>';
}
function historyHtml() {
  if (!history) return '';
  const who = {}; (players || []).forEach((p) => { who[p.id] = p.email; });
  let s = '<div style="' + SMALL + 'margin-bottom:4px">Players take the active version the next time they start the game. Making an older one active rolls back: players who still have the newer default get the older one; what they changed themselves stays.</div>';
  if (history.some((v) => v.active)) s += '<button type="button" data-a="off" style="' + BTN + 'margin-bottom:6px">⏹ Switch defaults off (players keep what they have)</button>';
  if (!history.length) s += '<div style="' + SMALL + '">Nothing has been rolled out yet.</div>';
  history.forEach((v) => {
    const c = v.counts || {};
    s += '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;' + ROW + '"><span style="min-width:0"><b>Version ' + h(v.version) + '</b>' + (v.active ? badge("✅ active", "rgba(120,255,170,.25)") : "") +
      '<div style="' + SMALL + '">' + h(when(v.at)) + ' · by ' + h(who[v.by] || String(v.by || "?").slice(0, 8)) + '</div>' +
      '<div style="' + SMALL + '">' + (v.parts || []).map((id) => h(D.part(id).icon + " " + D.part(id).name + (c[id] ? " " + c[id] : ""))).join(" · ") + '</div>' +
      (v.notes ? '<div style="font-size:12px">' + h(v.notes) + '</div>' : '') + '</span>' +
      (v.active ? '' : '<button type="button" data-a="act" data-v="' + h(v.version) + '" style="' + BTN + 'white-space:nowrap">⏪ Make active</button>') + '</div>';
  });
  return s;
}
function logHtml() {
  if (!log) return '';
  if (!log.length) return '<div style="' + SMALL + '">Nothing yet.</div>';
  const who = {}; (players || []).forEach((p) => { who[p.id] = p.email; });
  return log.map((r) => '<div style="' + ROW + '"><b>' + h(r.what) + '</b>' + (r.target ? ' · ' + h(who[r.target] || String(r.target).slice(0, 8)) : '') + (r.detail ? ' · ' + h(r.detail) : '') +
    '<div style="' + SMALL + '">' + h(when(r.at)) + ' · by ' + h(who[r.by] || String(r.by || "?").slice(0, 8)) + '</div></div>').join("");
}

/* ---------------- 👥 players ---------------- */
function loadPlayers() {
  busy = "Loading the players…"; render();
  return A.sb().then((s) => s.rpc("admin_players")).then(ok).then((l) => { players = l || []; busy = ""; if (pl) pl = players.filter((p) => p.id === pl.id)[0] || pl; render(); }, fail);
}
function savePath(p, f) { return p.id + "/" + f; }
function summarize(save) {
  const parts = {}, files = [], never = [];
  const add = (pt, n, bytes, what) => { const c = parts[pt] = parts[pt] || { n: 0, bytes: 0, what: [] }; c.n += n; c.bytes += bytes; if (what) c.what.push(what); };
  Object.keys(save.ls || {}).forEach((k) => {
    const pt = D.partOfKey(k), v = save.ls[k] || "";
    if (pt === null) { never.push(k); return; }
    let n = ""; try { const j = JSON.parse(v); n = Array.isArray(j) ? " (" + j.length + ")" : j && typeof j === "object" ? " (" + Object.keys(j).length + ")" : ""; } catch (e) {}
    add(pt, 1, v.length, k.replace(/^lvs-/, "") + n);
  });
  (save.idb || []).forEach((d) => (d.stores || []).forEach((st) => {
    const pt = D.partOfDb(d.name); if (pt === null) return;
    const names = (st.rows || []).map((r) => r && (r.name || r.title || r.id)).filter(Boolean).slice(0, 6);
    add(pt, (st.rows || []).length, 0, d.name.replace(/^lvs-/, "") + ": " + (st.rows || []).length + (names.length ? " (" + names.join(", ") + ")" : ""));
    (st.rows || []).forEach((r) => {
      const seen = new Set();
      (function walk(v) {
        if (!v || typeof v !== "object") return;
        if (typeof v.$bin === "string") { if (!seen.has(v.$bin)) { seen.add(v.$bin); files.push({ hash: v.$bin, size: v.size || 0, type: v.type || "", name: v.name || (r && r.name) || "", where: d.name.replace(/^lvs-/, "") }); parts[pt].bytes += v.size || 0; } return; }
        (Array.isArray(v) ? v : Object.values(v)).forEach(walk);
      })(r);
    });
  }));
  files.sort((a, b) => b.size - a.size);
  return { parts, files, never };
}
function loadSave() {
  const p = pl; busy = "Downloading their save…"; render();
  return A.sb().then((s) => s.storage.from("saves").download(savePath(p, A.SAVE_FILE))).then(ok).then((b) => b.text()).then((t) => {
    const save = JSON.parse(t);
    plSave = { text: t, sum: summarize(save) }; busy = ""; render();
  }, (e) => { busy = ""; plSave = { error: A.why(e) }; render(); });
}
function saveFile(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function stamp() { return new Date().toISOString().slice(0, 10); }
function download() {
  const p = pl;
  const go = (t) => { saveFile(new Blob([t], { type: "application/json" }), "indi-city-save-" + p.id.slice(0, 8) + "-" + stamp() + ".json"); busy = ""; msg = "⬇ Downloaded (a copy on this device only)"; render(); };
  if (plSave && plSave.text) return go(plSave.text);
  busy = "Downloading…"; render();
  A.sb().then((s) => s.storage.from("saves").download(savePath(p, A.SAVE_FILE))).then(ok).then((b) => b.text()).then((t) => { plSave = { text: t, sum: summarize(JSON.parse(t)) }; go(t); }, fail);
}
function downloadFile(hsh) {
  const p = pl, f = plSave && plSave.sum.files.filter((x) => x.hash === hsh)[0];
  busy = "Downloading the file…"; render();
  A.sb().then((s) => s.storage.from("saves").download(savePath(p, hsh))).then(ok).then((b) => {
    saveFile(b, (f && f.name) || hsh.slice(0, 12) + (f && /gltf-binary|glb/.test(f.type) ? ".glb" : ""));
    busy = ""; msg = "⬇ Downloaded"; render();
  }, fail);
}
function block() {
  const p = pl;
  const why = prompt("Block " + (p.email || p.id) + "? They can still play, but can't save online or share.\n\nThe reason (they see it):", "");
  if (why === null) return;
  busy = "Blocking…"; render();
  A.sb().then((s) => s.from("blocked").upsert({ user_id: p.id, reason: why.slice(0, 500) || null }, { onConflict: "user_id" })).then(ok)
    .then(() => { msg = "🚫 Blocked"; return loadPlayers(); }, fail);
}
function unblock() {
  const p = pl;
  if (!confirm("Unblock " + (p.email || p.id) + "?")) return;
  busy = "Unblocking…"; render();
  A.sb().then((s) => s.from("blocked").delete().eq("user_id", p.id)).then(ok).then(() => { msg = "✅ Unblocked"; return loadPlayers(); }, fail);
}
function setAdmin(make) {
  const p = pl, self = p.id === me();
  const q2 = make ? "Make " + (p.email || p.id) + " an admin?\n\nThey can see every player's save, block players, remove shared things and roll out defaults. They get the admin tools when they sign out and in again."
    : "Remove admin from " + (self ? "yourself" : p.email || p.id) + "?\n\n" + (self ? "You lose the admin tools straight away." : "They lose admin straight away; the game stops showing the tools when they sign in again.");
  if (!confirm(q2)) return;
  busy = make ? "Making them an admin…" : "Removing admin…"; render();
  A.sb().then((s) => s.rpc("admin_set_admin", { target: p.id, make })).then(ok)
    .then(() => { msg = make ? "⭐ Now an admin: they sign out and in again to get the tools" : "Admin removed" + (self ? ": sign out and in again" : ""); return loadPlayers(); }, fail);
}

/* ---------------- 🖼 gallery ---------------- */
function loadGallery() {
  busy = "Loading the gallery…"; gallery = null;
  if (!players) loadPlayers();
  A.sb().then((s) => s.from("shared").select("id, owner, kind, name, about, file, takes, created_at").order("created_at", { ascending: false }).limit(100)).then(ok)
    .then((l) => { gallery = l || []; busy = ""; render(); }, fail);
}
function removeShared(id) {
  const g = (gallery || []).filter((x) => x.id === id)[0]; if (!g) return;
  if (!confirm("Remove \"" + g.name + "\" from the gallery? This can't be undone.")) return;
  busy = "Removing…"; render();
  A.sb().then((s) => s.from("shared").delete().eq("id", id).select("id").then(ok).then((rows) => {
    if (!rows || !rows.length) throw new Error("It wasn't removed (only admins can remove other players' things)");
    return g.file ? s.storage.from("shared").remove([g.file]).then(() => {}, () => {}) : null;
  })).then(() => { msg = "🗑 Removed"; loadGallery(); }, fail);
}

/* ---------------- 📢 roll out ---------------- */
function localCounts() {
  const c = Object.assign({}, idbCounts || {});
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!A.saved(k)) continue; const pt = D.partOfKey(k); if (pt) c[pt] = (c[pt] || 0) + 1; }
  return c;
}
// how many records the studios keep in IndexedDB here, by category (for the ticks' "N here")
let idbCounts = null;
function countIdb() {
  if (typeof indexedDB === "undefined" || !indexedDB.databases) return Promise.resolve({});
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return indexedDB.databases().then((have) => Promise.all(A.DBS.filter((n) => have.some((d) => d.name === n)).map((n) => req(indexedDB.open(n)).then((db) => {
    const names = Array.from(db.objectStoreNames);
    if (!names.length) { db.close(); return [n, 0]; }
    const t = db.transaction(names, "readonly");
    return Promise.all(names.map((sn) => req(t.objectStore(sn).count()))).then((l) => { db.close(); return [n, l.reduce((a, x) => a + x, 0)]; });
  }).catch(() => [n, 0])))).then((l) => { const c = {}; l.forEach(([n, k]) => { const pt = D.partOfDb(n); if (pt && k) c[pt] = (c[pt] || 0) + k; }); return c; });
}
// this game's entries for these categories, packed as a save packs them
async function snapshot(parts) {
  const ls = {}, files = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (A.saved(k) && parts.has(D.partOfKey(k))) ls[k] = localStorage.getItem(k); }
  const idb = [];
  if (typeof indexedDB !== "undefined") {
    for (const n of A.DBS) {
      if (!parts.has(D.partOfDb(n))) continue;
      try { const d = await A.dumpDb(n, files); if (d) idb.push(d); } catch (e) { /* (a studio never used here) */ }
    }
  }
  return { snap: { v: 1, at: new Date().toISOString(), game: "INDI CITY", ls, idb }, files };
}
function allBins(snap) {
  const out = {};
  (function walk(v) { if (!v || typeof v !== "object") return; if (typeof v.$bin === "string") { out[v.$bin] = v.size || 0; return; } (Array.isArray(v) ? v : Object.values(v)).forEach(walk); })(snap.idb);
  return out;
}
function bucketNames(s) {
  const all = new Set();
  const page = (off) => s.storage.from("defaults").list("", { limit: 1000, offset: off }).then(ok).then((l) => { (l || []).forEach((f) => all.add(f.name)); return l && l.length === 1000 ? page(off + 1000) : all; });
  return page(0);
}
// 🛡 what each player's game will refuse (js/06a-bodies.js, js/06y-citizens.js, js/05h-inventory.js check it there too)
function childWarnings(ls) {
  const W = [], B = window.LVS && LVS.Bodies, I = window.LVS && LVS.Inventory;
  const j = (k) => { try { return JSON.parse(ls[k] || "null"); } catch (e) { return null; } };
  const inv = j("lvs-inventory") || {}, items = inv.items || {};
  const adult = (it) => { try { if (I && I.adultOnly) return I.adultOnly(it); } catch (e) {} return !!(it && (it.adult || it.kind === "under")); };
  const cit = j("lvs-citizens");
  if (cit && cit.cats && B && B.cat) Object.keys(cit.cats).forEach((k) => {
    const c = B.cat(k), g = cit.cats[k] || {}; if (!c) return;
    (g.bases || []).forEach((e) => { if (e && B.allowed && !B.allowed(k, e.id)) W.push("👪 " + c.name + ": the body \"" + e.id + "\" isn't allowed for this group: it won't be used"); });
    if (c.child && g.items) Object.keys(g.items).forEach((id) => {
      const it = items[id]; if (!it || !(+g.items[id] > 0)) return;
      if (adult(it) || it.kind === "beard" || it.kind === "under") W.push("👪 " + c.name + ": \"" + (it.name || id) + "\" is only for grown-ups: children won't get it");
    });
    if (c.child && g.rnd && ((g.rnd.muscle && +g.rnd.muscle[1] > 0) || (g.rnd.grey && +g.rnd.grey[1] > 0))) W.push("👪 " + c.name + ": muscle and grey hair aren't used for children");
  });
  Object.keys(inv.chars || {}).forEach((id) => {
    const ch = inv.chars[id] || {};
    if (ch.child !== true) return;
    (ch.list || []).forEach((w) => { const it = items[w && w.id]; if (w && w.on && it && adult(it)) W.push("🎒 " + (ch.name || id) + ": \"" + (it.name || w.id) + "\" is only for grown-ups: a child can't wear it"); });
  });
  return W;
}
async function makePreview() {
  const s = await A.sb();
  const act = ok(await s.from("defaults").select("version, data, files, parts").eq("active", true).maybeSingle());
  const parts = new Set(pick);
  if (!parts.size) throw new Error("Tick at least one category");
  const { snap, files } = await snapshot(parts);
  let carried = 0, allParts = new Set(parts);
  if (keepOthers && act && act.data && act.data.json) {
    const others = (act.parts || []).filter((p) => !parts.has(p));
    if (others.length) {
      const old = JSON.parse(await ok(await s.storage.from("defaults").download(act.data.json)).text());
      others.forEach((p) => allParts.add(p));
      Object.keys(old.ls || {}).forEach((k) => { if (others.indexOf(D.partOfKey(k)) >= 0 && A.saved(k)) { snap.ls[k] = old.ls[k]; carried++; } });
      (old.idb || []).forEach((d) => { if (others.indexOf(D.partOfDb(d.name)) >= 0) { snap.idb.push(d); carried += (d.stores || []).reduce((n, x) => n + (x.rows || []).length, 0); } });
    }
  }
  const manifest = await D.manifestOf(snap, hashText);
  const oldKeys = (act && act.data && act.data.keys) || {};
  const added = [], changed = [], removed = [];
  let same = 0;
  Object.keys(manifest.keys).forEach((id) => { if (!(id in oldKeys)) added.push(id); else if (oldKeys[id] !== manifest.keys[id]) changed.push(id); else same++; });
  Object.keys(oldKeys).forEach((id) => { if (!(id in manifest.keys) && allParts.has(D.partOfId(id))) removed.push(id); });
  const bins = allBins(snap), have = await bucketNames(s);
  const upload = Object.keys(bins).filter((x) => !have.has(x));
  const missing = upload.filter((x) => !files[x]);
  if (missing.length) throw new Error(missing.length + " file(s) of the active version are no longer in the defaults bucket: untick \"Keep what the active version has\" and roll out everything again");
  const text = JSON.stringify(snap);
  return {
    at: Date.now(), act, snap, files, text, manifest, parts: Array.from(allParts), added, changed, removed, same, total: Object.keys(manifest.keys).length,
    bytes: text.length + Object.keys(bins).reduce((n, x) => n + bins[x], 0), bins, upload, uploadBytes: upload.reduce((n, x) => n + (bins[x] || 0), 0), carried, warn: childWarnings(snap.ls)
  };
}
async function publish() {
  const P = preview;
  const s = await A.sb();
  let n = 0;
  for (const x of P.upload) {
    busy = "Uploading files " + (++n) + " / " + P.upload.length + "…"; render();
    const f = P.files[x];
    const r = await s.storage.from("defaults").upload(x, new Blob([f.buf], { type: "application/octet-stream" }), { upsert: true, contentType: "application/octet-stream" });
    if (r.error) throw r.error;
  }
  busy = "Publishing…"; render();
  const jh = (await hashText(P.text)) + ".json";
  const r = await s.storage.from("defaults").upload(jh, new Blob([P.text], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  if (r.error) throw r.error;
  const data = { v: 1, json: jh, size: P.bytes, game: P.snap.at, keys: P.manifest.keys, names: P.manifest.names, stores: P.manifest.stores, counts: P.manifest.counts };
  const v = ok(await s.rpc("admin_publish_default", { data, files: [jh].concat(Object.keys(P.bins)), parts: P.parts, notes: notes.trim() || null }));
  D.published(v, P.manifest.keys);           // (this game has it all already)
  return v;
}

/* ---------------- 📜 history, 🧾 log ---------------- */
function loadHistory() {
  busy = "Loading the versions…"; history = null;
  if (!players) loadPlayers();
  A.sb().then((s) => s.from("defaults").select("version, parts, notes, by, at, active, counts:data->counts").order("version", { ascending: false }).limit(100)).then(ok)
    .then((l) => { history = l || []; busy = ""; render(); }, fail);
}
function activate(v) {
  const off = v == null;
  if (!confirm(off ? "Switch the defaults off? Players keep what they have; new players start with the game as it comes." : "Make version " + v + " the active default? Players get it the next time they start the game.")) return;
  busy = off ? "Switching off…" : "Making version " + v + " active…"; render();
  A.sb().then((s) => s.rpc("admin_activate_default", { v: off ? null : +v })).then(ok).then(() => { msg = off ? "⏹ Defaults are off" : "✅ Version " + v + " is active"; loadHistory(); }, fail);
}
function loadLog() {
  busy = "Loading…"; log = null;
  if (!players) loadPlayers();
  A.sb().then((s) => s.from("admin_log").select("id, at, by, what, target, detail").order("id", { ascending: false }).limit(100)).then(ok)
    .then((l) => { log = l || []; busy = ""; render(); }, fail);
}

/* ---------------- taps ---------------- */
function onInput(e) {
  const t = e.target;
  if (t.id === "adm-q") { q = t.value; if (e.type === "input") render(); return; }
  if (t.id === "adm-notes") { notes = t.value; return; }
  if (t.id === "adm-keep") { keepOthers = t.checked; preview = null; render(); return; }
  if (t.dataset && t.dataset.part && e.type === "change") { if (t.checked) pick.add(t.dataset.part); else pick.delete(t.dataset.part); preview = null; render(); }
}
function onClick(e) {
  const b = e.target.closest && e.target.closest("[data-a]"); if (!b) return;
  const a = b.getAttribute("data-a");
  if (a === "close") { close(); return; }
  if (busy) return;
  msg = "";
  if (a === "tab") { show(b.getAttribute("data-t")); return; }
  if (a === "reload") { loadPlayers(); return; }
  if (a === "pl") { pl = (players || []).filter((p) => p.id === b.getAttribute("data-id"))[0] || null; plSave = null; tab = "player"; render(); if (pl && pl.save_updated_at) loadSave(); return; }
  if (a === "sum") { loadSave(); return; }
  if (a === "dl") { download(); return; }
  if (a === "dlf") { downloadFile(b.getAttribute("data-h")); return; }
  if (a === "block") { block(); return; }
  if (a === "unblock") { unblock(); return; }
  if (a === "admin") { setAdmin(true); return; }
  if (a === "unadmin") { setAdmin(false); return; }
  if (a === "gdel") { removeShared(b.getAttribute("data-id")); return; }
  if (a === "prev") {
    busy = "Looking at what would change…"; preview = null; render();
    makePreview().then((P) => { preview = P; busy = ""; render(); }, (err) => { preview = { error: A.why(err) }; busy = ""; render(); });
    return;
  }
  if (a === "pub") {
    const P = preview; if (!P || P.error) return;
    if (Date.now() - P.at > 10 * 60000) { msg = "The preview is old: 🔍 preview again first"; preview = null; render(); return; }
    if (!confirm("Publish this as the game's default for every player?" + (P.warn.length ? "\n\n🛡 " + P.warn.length + " thing(s) will be refused by the child rules on every player's game." : "") +
      "\n\nEverything in it, files too, becomes readable by every signed-in player.")) return;
    publish().then((v) => { busy = ""; preview = null; notes = ""; msg = "📢 Version " + v + " is now the default. Players get it the next time they start the game."; A.toast("📢 Version " + v + " rolled out"); render(); }, fail);
    return;
  }
  if (a === "act") { activate(b.getAttribute("data-v")); return; }
  if (a === "off") { activate(null); }
}
export const _test = { snapshot, makePreview, childWarnings, summarize, state: () => ({ tab, players, pl, plSave, gallery, history, log, preview, busy, msg }) };
