/* MODULE 8d: ℹ MODEL INFO — notes about a 3D model, from a .txt file you add.

   Every studio has an "ℹ Info" button for the model it is working on: the
   body you play (Rig, Rest Pose, Keyframe, Face, MoCap, Action, Soft Body),
   a clothing item (👗 Fashion), hair or a thing on the body (💇 Hair), a
   thing in the world (🏗 World Studio). The panel shows:
   - a line or two worked out from the model itself: its name, where it comes
     from (built into the game, or your own file and its name), the file's
     size, bones (and the skeleton's name from 🗺 Map bones), shape keys,
     animations, materials and triangles;
   - your .txt file under it, EXACTLY as the file is: the same text, line
     breaks and spaces, nothing added or tidied. It is shown as plain text
     (never as a web page, never run) and never sent to an AI.
   "⬇ Download .txt" gives back the very same file: the same bytes, the same name.

   Kept on this device in IndexedDB "lvs-model-info" (records {id, name, type,
   bytes, at}: the file's own name and type, its bytes as they were, when it was
   added). ☁️ Save to cloud takes it along with the other studios' files
   (src/online.js).

   One model, one id, so it shows the same notes in every studio:
     body:hero                   the hero (assets/hero.glb)
     body:<id>                   a body of js/06a-bodies.js (body:naina, body:alpha,
                                 body:man …), also when a resident wears it; Naina
                                 and Zara of 👥 Cast are body:naina and body:zara
     cast:<id>                   Zia, Ria, Anya, and every character you loaded
                                 (cast:c…, the id 👥 Cast keeps the file under)
     fashion:<item id>           a 👗 Fashion item (b-…, your upload u…, o:<outfit>#n)
     hair:<file id>              a 💇 Hair Studio file (h…)
     world:<library id>          a 🏗 World Studio kind (bus, lic, your upload u…)

   LVS.ModelInfo.open(model)      the panel for a model (see player(), below)
   LVS.ModelInfo.player()         the model of the body you are playing
   LVS.ModelInfo.body(src, rig)   … of any character's body
   LVS.ModelInfo.gltf(url)        a .glb read for its numbers (cached)
   LVS.ModelInfo.details(obj, o)  {bones, keys, anims, mats, tris} of a 3D object
   LVS.ModelInfo.get(id) / set(id, file) / remove(id)   the stored .txt (Promises)
   LVS.ModelInfo.button(style, getModel)               an "ℹ Info" <button>
   A model: { id, name, what, origin: "built" | "file" | "game", fileName, bytes,
   url, obj, na, rig, load(): Promise<Object3D>, file(): Promise<{name, bytes}> } */
window.LVS = window.LVS || {};

LVS.ModelInfo = (function () {
  var DB = "lvs-model-info", STORE = "notes", MAX = 512 * 1024;

  /* ---------------- the stored files (IndexedDB) ---------------- */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("this browser can't keep files"));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: "id" }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    dbP.catch(function () { dbP = null; });
    return dbP;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
        t.oncomplete = function () { res(q && q.result); };
        t.onerror = t.onabort = function () { rej(t.error || new Error("couldn't keep the file")); };
      });
    });
  }
  function get(id) { return tx("readonly", function (s) { return s.get(id); }).then(function (r) { return r || null; }); }
  function remove(id) { return tx("readwrite", function (s) { return s.delete(id); }); }

  /* ---------------- reading a .txt ---------------- */
  // UTF-8 or UTF-16 by its BOM, else UTF-8; null if it isn't readable text
  function decode(buf) {
    var u = new Uint8Array(buf), enc = "utf-8";
    if (u.length >= 2 && u[0] === 0xFF && u[1] === 0xFE) enc = "utf-16le";
    else if (u.length >= 2 && u[0] === 0xFE && u[1] === 0xFF) enc = "utf-16be";
    var text;
    try { text = new TextDecoder(enc, { fatal: true }).decode(u); } catch (e) { return null; }
    // control characters a text file doesn't have (tabs, line and page breaks are fine)
    if (/[\u0000-\u0008\u000E-\u001A\u001C-\u001F\u007F]/.test(text)) return null;
    return { text: text, enc: enc };
  }
  function bytesOf(file) {
    if (file && typeof file.arrayBuffer === "function") return file.arrayBuffer();
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error || new Error("couldn't read the file")); };
      fr.readAsArrayBuffer(file);
    });
  }
  // checks a picked file and keeps it for this model; resolves with the record, rejects with a plain message
  function set(id, file) {
    if (!id) return Promise.reject(new Error("No model to keep this for."));
    var name = String((file && file.name) || ""), type = String((file && file.type) || "");
    if (!/\.txt$/i.test(name) && type !== "text/plain") return Promise.reject(new Error("That isn't a .txt file. Pick a plain text file whose name ends in .txt."));
    if (file.size > MAX) return Promise.reject(new Error("That file is too big (" + size(file.size) + "). The most is " + size(MAX) + "."));
    return bytesOf(file).then(function (buf) {
      if (buf.byteLength > MAX) throw new Error("That file is too big (" + size(buf.byteLength) + "). The most is " + size(MAX) + ".");
      if (!decode(buf)) throw new Error("The game can't read this file as text. Save it as plain text (UTF-8) and try again.");
      var rec = { id: id, name: name || "notes.txt", type: type || "text/plain", bytes: buf, at: Date.now() };
      return tx("readwrite", function (s) { return s.put(rec); }).then(function () { return rec; });
    });
  }

  /* ---------------- the numbers of a model ---------------- */
  function details(obj, o) {
    o = o || {};
    var tris = 0, mats = {}, nm = 0, keys = {}, nk = 0, bones = [], anims = 0;
    if (obj && obj.traverse) {
      obj.traverse(function (q) {
        if (q.isBone && bones.indexOf(q) < 0) bones.push(q);
        if (!q.isMesh || !q.geometry || !q.geometry.attributes || !q.geometry.attributes.position) return;
        var g = q.geometry, n = g.index ? g.index.count : g.attributes.position.count;
        tris += Math.floor(n / 3) * (q.isInstancedMesh ? q.count : 1);
        [].concat(q.material || []).forEach(function (m) { var k = m && matKey(m); if (k && !mats[k]) { mats[k] = 1; nm++; } });
        if (q.morphTargetDictionary && Object.keys(q.morphTargetDictionary).length) Object.keys(q.morphTargetDictionary).forEach(function (k) { if (!keys[k]) { keys[k] = 1; nk++; } });
        else if (g.morphAttributes && g.morphAttributes.position) g.morphAttributes.position.forEach(function (a, i) { var k = (a && a.name) || q.uuid + "#" + i; if (!keys[k]) { keys[k] = 1; nk++; } });
        if (q.isSkinnedMesh && q.skeleton) q.skeleton.bones.forEach(function (b) { if (bones.indexOf(b) < 0) bones.push(b); });
      });
      anims = (obj.animations || []).length;
    }
    var na = o.na, out = { bones: bones.length, skel: null, gameRig: false, keys: nk, anims: anims, mats: nm, tris: tris };
    if (na && na.bones) { out.bones = na.bones.length; out.skel = na.skelName || null; }
    else if (!bones.length && o.rig && o.rig.skeleton && o.rig.skeleton.bones) { out.bones = o.rig.skeleton.bones.length; out.gameRig = true; }
    if (na && na.clips) out.anims = na.clips.length;
    return out;
  }
  // a material as the file has it: the game reads each mesh with its own copy (same name, colour, pictures)
  function matKey(m) {
    return [m.name, m.type, m.color ? m.color.getHexString() : "", m.map ? m.map.uuid : "", m.normalMap ? m.normalMap.uuid : "", m.opacity, m.transparent].join("|");
  }
  function num(n) { return (+n || 0).toLocaleString("en-IN"); }
  function size(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : b >= 1024 ? (b / 1024).toFixed(1) + " KB" : b + " bytes"; }
  function baseName(u) { return String(u || "").split("?")[0].split("#")[0].split("/").pop() || ""; }
  // a built-in file's size: from what the browser fetched, else from the server
  function urlSize(u) {
    if (!u) return Promise.resolve(0);
    var abs; try { abs = new URL(u, location.href).href; } catch (e) { return Promise.resolve(0); }
    try {
      var E = performance.getEntriesByName(abs);
      for (var i = 0; i < E.length; i++) { var s = E[i].decodedBodySize || E[i].encodedBodySize; if (s) return Promise.resolve(s); }
    } catch (e) {}
    if (new URL(abs).origin !== location.origin) return Promise.resolve(0);
    return fetch(abs, { method: "HEAD" }).then(function (r) { return r.ok ? +r.headers.get("content-length") || 0 : 0; }, function () { return 0; });
  }
  var gl = {};
  function gltf(url) {
    if (!gl[url]) {
      gl[url] = (LVS.ensureGLTFLoader ? LVS.ensureGLTFLoader() : Promise.resolve()).then(function () {
        return new Promise(function (res, rej) { new THREE.GLTFLoader().load(url, res, undefined, rej); });
      }).then(function (g) { var s = g.scene || g.scenes[0]; if (s && (!s.animations || !s.animations.length)) s.animations = g.animations || []; return s; });
      gl[url].catch(function () { delete gl[url]; });
    }
    return gl[url];
  }

  /* ---------------- a character's body ---------------- */
  var KIND_NAME = { man: "Default man", woman: "Default woman", boy: "Default boy", girl: "Default girl" };
  function bodyId(ud) {
    if (ud.bodyKind) return "body:" + ud.bodyKind;
    var c = ud.charId;
    if (c && /^pop-/.test(c)) return "body:" + c.slice(4);
    if (c === "naina" || c === "zara") return "body:" + c;
    if (c && /^res-/.test(c)) return "body:resident";
    if (c) return "cast:" + c;
    return ud.baseBody ? "body:hero" : "body:loaded";
  }
  function bodyName(id, ud) {
    var k = id.replace(/^\w+:/, ""), rec = LVS.Cast && LVS.Cast.recs && ud.charId && LVS.Cast.recs[ud.charId];
    if (id === "body:hero") return "The hero";
    if (/^body:/.test(id)) { var b = LVS.Bodies && LVS.Bodies.get && LVS.Bodies.get(k); return b ? b.name : KIND_NAME[k] || (rec && rec.name) || "This body"; }
    return (rec && rec.name) || "This character";
  }
  function body(src, rig) {
    var p = LVS.State && LVS.State.state && LVS.State.state.player;
    if (!src && p) { src = p.customSrc; rig = rig || p.rig; }
    if (p && !rig && src === p.customSrc) rig = p.rig;
    if (!src) return { id: "body:crowd", name: "The hero (street look)", what: "Character body", origin: "built", obj: p && p.root, rig: rig };
    var ud = src.userData || {}, id = bodyId(ud), own = !!ud.fileName;
    return { id: id, name: bodyName(id, ud), what: "Character body", origin: own ? "file" : "built",
      fileName: own ? ud.fileName : baseName(ud.srcUrl), bytes: own ? ud.fileBytes : 0, url: own ? null : ud.srcUrl,
      obj: src, na: ud.nativeAnim || ud.nativeRaw, rig: rig && !rig.isProcedural ? rig : null };
  }
  function player() { return body(null, null); }

  /* ---------------- the panel ---------------- */
  var BTN = "margin:2px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(60,56,84,0.9);color:#fff;font:600 12px system-ui;cursor:pointer;";
  var wrap = null, card = null, cur = null, rec = null, msg = "", seq = 0, fileInp = null;
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt !== undefined) e.textContent = txt; return e; }
  function btn(txt, fn, extra, title) { var b = el("button", BTN + (extra || ""), txt); b.type = "button"; b.onclick = fn; if (title) b.title = title; return b; }
  function build() {
    if (wrap) return;
    wrap = el("div", "position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,0.5);padding:10px;box-sizing:border-box;");
    wrap.id = "model-info";
    card = el("div", "width:min(560px,100%);max-height:calc(100vh - 20px);display:flex;flex-direction:column;box-sizing:border-box;padding:12px 14px;border-radius:16px;" +
      "background:rgba(18,16,28,0.98);border:1px solid rgba(255,255,255,0.2);color:#fff;font:13px/1.4 system-ui;box-shadow:0 10px 30px rgba(0,0,0,0.55);");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.tabIndex = -1; card.style.outline = "none";
    wrap.appendChild(card);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) close(); });
    ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "keyup", "wheel"].forEach(function (ev) { wrap.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    wrap.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") close(); });
    fileInp = el("input"); fileInp.type = "file"; fileInp.accept = "text/plain,.txt"; fileInp.style.display = "none"; fileInp.id = "mi-file";
    // (phones may grey out a type they don't know: the name is checked once picked)
    fileInp.onchange = function () { var f = fileInp.files && fileInp.files[0]; fileInp.value = ""; if (f) pick(f); };
    wrap.appendChild(fileInp);
    document.body.appendChild(wrap);
  }
  function originLine(m, sz) {
    var f = m.fileName ? m.fileName + (sz ? ", " + size(sz) : "") : (sz ? size(sz) : "");
    if (m.origin === "file") return "your file" + (f ? ": " + f : "");
    if (m.origin === "game") return "made by the game";
    return "built into the game" + (f ? " (" + f + ")" : "");
  }
  function numbersLine(d) {
    return "🦴 " + num(d.bones) + " bone" + (d.bones === 1 ? "" : "s") + (d.skel ? " (skeleton “" + d.skel + "”)" : d.gameRig ? " (the game's rig)" : "") +
      " · 🔑 " + num(d.keys) + " shape key" + (d.keys === 1 ? "" : "s") + " · 🎬 " + num(d.anims) + " animation" + (d.anims === 1 ? "" : "s") +
      " · 🎨 " + num(d.mats) + " material" + (d.mats === 1 ? "" : "s") + " · △ " + num(d.tris) + " triangle" + (d.tris === 1 ? "" : "s");
  }
  // works out the two lines (the file's size and the model's numbers may take a moment)
  function fillDetails(m, my) {
    var l1 = card.querySelector("#mi-origin"), l2 = card.querySelector("#mi-numbers");
    // worked out once per opening (a re-draw of the panel shows them again)
    if (!m._p1) {
      var fileP = m.file ? Promise.resolve().then(m.file).catch(function () { return null; }) : Promise.resolve(null);
      m._p1 = fileP.then(function (f) {
        if (f) { if (f.name) m.fileName = f.name; if (f.bytes) m.bytes = f.bytes; }
        return m.bytes ? m.bytes : m.url ? urlSize(m.url) : 0;
      }).then(function (sz) { return m.name + " · " + originLine(m, sz); });
      m._p2 = (m.obj ? Promise.resolve(m.obj) : m.load ? Promise.resolve().then(m.load) : Promise.resolve(null)).then(function (o) {
        if (!o) return { t: m.origin === "game" ? "Made from shapes by the game: no file of its own." : "Its numbers show once it has loaded." };
        var d = details(o, { na: m.na, rig: m.rig });
        return { t: numbersLine(d), d: d };
      }, function (e) { return { t: "Couldn't read the model: " + (e && e.message ? e.message : e) }; });
    }
    m._p1.then(function (t) { if (my === seq && l1) l1.textContent = t; });
    m._p2.then(function (r) { if (my !== seq || !l2) return; l2.textContent = r.t; if (r.d) l2.dataset.n = JSON.stringify(r.d); });
  }
  function render() {
    if (!card || !cur) return;
    var m = cur, my = seq;
    card.innerHTML = "";
    var head = el("div", "display:flex;align-items:center;gap:8px;margin-bottom:4px;");
    var t = el("b", "font-size:15px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", "ℹ " + m.name);
    t.title = m.id;
    head.appendChild(t);
    head.appendChild(btn("✕", close, "", "Close"));
    card.appendChild(head);
    if (m.what) card.appendChild(el("div", "font-size:11px;opacity:.6;margin-bottom:2px", m.what));
    var det = el("div", "font-size:12px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,0.06);margin-bottom:8px;");
    det.id = "mi-details";
    var l1 = el("div", "font-weight:600", m.name + " · " + originLine(m, m.bytes)); l1.id = "mi-origin";
    var l2 = el("div", "opacity:.85;margin-top:2px", "Counting…"); l2.id = "mi-numbers";
    det.appendChild(l1); det.appendChild(l2); card.appendChild(det);
    fillDetails(m, my);
    // your notes
    var sub = el("div", "font-weight:600;margin-bottom:4px"); sub.id = "mi-file-line";
    if (rec === undefined) sub.textContent = "📄 Your notes: looking…";
    else if (!rec) sub.textContent = "📄 Your notes";
    else sub.textContent = "📄 " + rec.name + " · " + size(rec.bytes.byteLength) + (rec.at ? " · added " + new Date(rec.at).toLocaleDateString() : "");
    card.appendChild(sub);
    var box = el("div", "flex:1 1 auto;min-height:60px;max-height:52vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;" +
      "font:12px/1.45 ui-monospace,'Cascadia Mono','Roboto Mono','Noto Sans Mono',Menlo,Consolas,monospace;padding:8px 10px;border-radius:10px;" +
      "background:#0d0b14;border:1px solid rgba(255,255,255,0.16);color:#f1edf9;user-select:text;-webkit-user-select:text;");
    box.id = "mi-text";
    if (rec) {
      var d = decode(rec.bytes);
      box.textContent = d ? d.text : "";
      if (!d) box.dataset.bad = "1";
    } else {
      box.style.whiteSpace = "normal"; box.style.font = "12px/1.45 system-ui"; box.style.opacity = "0.7";
      box.textContent = rec === undefined ? "…" : "No notes yet. Add a .txt file with anything about this model: where it comes from, who made it, its licence, tips. It shows here exactly as it is.";
    }
    card.appendChild(box);
    var mEl = el("div", "font-size:12px;margin:6px 0 0;min-height:1em;color:" + (/^❌/.test(msg) ? "#ffb3b3" : "#b9f5c8"), msg); mEl.id = "mi-msg";
    card.appendChild(mEl);
    var row = el("div", "display:flex;flex-wrap:wrap;gap:2px;margin-top:6px;");
    if (!rec) row.appendChild(btn("📄 Add a .txt file", choose, "background:#5ce1ff;color:#111;border:none;", "A plain text file (.txt), up to " + size(MAX)));
    else {
      row.appendChild(btn("🔄 Replace", choose, "", "Put another .txt file in its place"));
      row.appendChild(btn("⬇ Download .txt", download, "", "The same file, as it was added"));
      row.appendChild(btn("🗑 Remove", removeIt, "background:rgba(170,40,50,0.9);"));
    }
    var sp = el("span", "flex:1"); row.appendChild(sp);
    row.appendChild(btn("Close", close));
    card.appendChild(row);
    card.querySelectorAll("button").forEach(function (b) { b.dataset.mi = b.textContent; });
  }
  function choose() { if (fileInp) fileInp.click(); }
  function pick(f) {
    if (!cur) return Promise.resolve();
    var m = cur, my = seq, had = !!rec;
    msg = "Reading " + f.name + "…"; render();
    return set(m.id, f).then(function (r) {
      if (my !== seq) return;
      rec = r; msg = (had ? "✔ Replaced with " + r.name + "." : "✔ Kept on this device.") + (signedIn() ? " ☁️ Save to cloud takes it along." : ""); render();
    }, function (e) {
      if (my !== seq) return;
      msg = "❌ " + (e && e.message ? e.message : e) + (had ? " Your old file is still here." : ""); render();
    });
  }
  function download() {
    if (!rec) return;
    var u8 = new Uint8Array(rec.bytes), app = LVS.App && LVS.App.inApp;
    // 📱 the Android app saves text into the phone's Downloads (src/app.js) as UTF-8: used when that gives the same bytes back
    if (app && LVS.App.saveText) {
      var raw = null;
      try { if (!(u8[0] === 0xFF && u8[1] === 0xFE) && !(u8[0] === 0xFE && u8[1] === 0xFF)) raw = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(u8); } catch (e) { raw = null; }
      var same = raw !== null && (function () { var b = new TextEncoder().encode(raw); if (b.length !== u8.length) return false; for (var i = 0; i < b.length; i++) if (b[i] !== u8[i]) return false; return true; })();
      if (same && LVS.App.saveText(rec.name, rec.type || "text/plain", raw)) { msg = "✔ " + rec.name + " is in your Downloads."; render(); return; }
    }
    var url = URL.createObjectURL(new Blob([rec.bytes], { type: rec.type || "text/plain" })), a = document.createElement("a");
    a.href = url; a.download = rec.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    msg = app ? "⬇ Sent to the phone (UTF-16 files may not save from the app)." : "⬇ " + rec.name;
    render();
  }
  function removeIt() {
    if (!rec || !cur) return;
    if (!confirm("Remove “" + rec.name + "” from " + cur.name + "? It is deleted from this device.")) return;
    var my = seq;
    remove(cur.id).then(function () { if (my !== seq) return; rec = null; msg = "🗑 Removed."; render(); },
      function (e) { if (my !== seq) return; msg = "❌ Couldn't remove it: " + (e && e.message ? e.message : e); render(); });
  }
  function open(m) {
    if (!m || !m.id) { if (window.showToast) window.showToast("ℹ No model here yet", 1800); return; }
    build();
    cur = m; rec = undefined; msg = ""; var my = ++seq;
    wrap.style.display = "flex";
    render();
    try { card.focus({ preventScroll: true }); } catch (e) {}     // keys go to the panel, not to the game
    get(m.id).then(function (r) { if (my === seq) { rec = r; render(); } }, function (e) { if (my === seq) { rec = null; msg = "❌ " + (e && e.message ? e.message : e); render(); } });
  }
  function close() { if (wrap) wrap.style.display = "none"; cur = null; rec = undefined; seq++; }
  function signedIn() { var O = LVS.Online; try { return !!(O && O.configured && O.configured() && O.user && O.user()); } catch (e) { return false; } }
  function isOpen() { return !!(wrap && wrap.style.display !== "none" && cur); }
  // an "ℹ Info" button for a studio built with elements (Face, Fashion)
  function button(style, getModel, label) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = label || "ℹ Info"; b.title = "Model details and your notes (.txt)";
    if (style) b.style.cssText = style;
    b.dataset.modelInfo = "1";
    b.onclick = function (e) { e.stopPropagation(); open(getModel ? getModel() : player()); };
    return b;
  }

  return { open: open, close: close, isOpen: isOpen, player: player, body: body, gltf: gltf, details: details, button: button,
    get: get, set: set, remove: remove, decode: decode, current: function () { return cur; }, MAX: MAX };
})();
