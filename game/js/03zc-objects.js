/* =========================================================================
   LVS.Objects — 🧩 everything in the real places is an object of its own
   Buildings, trees, carts, toilets, bus stops, playgrounds, and inside:
   idols, altars, pillars, pews, counters, beds, shelves… Each has an id,
   a name and a place, and can be moved, turned, resized, lifted, hidden and
   put back: 🎛 Studios → 🏗 World Studio → 🇮🇳 Objects here, or 👆 Pick and
   tap it. (For speed they are DRAWN together; they are kept apart as records,
   and drawn again when you change one.)
   What you change is kept on this device ("lvs-place-objects-v1"): only the
   changes, by id. A changed building or tree needs the place laid out again:
   ✔ Apply. The same pieces are in World Studio's library to put anywhere.
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.Objects = (function () {
  var KEY = "lvs-place-objects-v1", ov = null, st = null, panel = null, sel = null, box = null, step = 0.5, q = "", picking = false, dirty = false;
  function all() { if (!ov) { try { ov = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { ov = {}; } } return ov; }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(ov)); } catch (e) { if (window.showToast) window.showToast("Couldn't save: storage full", 2400); } }
  function get(id) { return all()[id] || null; }
  // where a thing at (x, z) really stands now: null when hidden
  function tweak(id, x, z, yaw) { var o = get(id); if (!o) return { x: x, z: z, yaw: yaw || 0, s: 1, dy: 0 }; if (o.hide) return null; return { x: x + (o.dx || 0), z: z + (o.dz || 0), yaw: (yaw || 0) + (o.yaw || 0), s: o.s || 1, dy: o.dy || 0 }; }
  /* a building's record with your changes: turned and sized about its middle, moved, more or fewer storeys */
  function bid(key, B) { return key + ":b" + B[5][0] + "_" + B[5][1]; }
  function building(key, B) {
    var o = get(bid(key, B)); if (!o) return B; if (o.hide) return null; var r = B[0][0], cx = 0, cz = 0, n = r.length / 2, i, a = o.yaw || 0, c = Math.cos(a), s = Math.sin(a), k = o.s || 1; for (i = 0; i < r.length; i += 2) { cx += r[i] / n; cz += r[i + 1] / n; }
    function pt(x, z, f) { var X = cx * f, Z = cz * f, u = (x - X) * k, v = (z - Z) * k; return [X + (o.dx || 0) * 10 * f + u * c + v * s, Z + (o.dz || 0) * 10 * f - u * s + v * c]; }
    function many(L, f) { var t = []; for (var j = 0; j < L.length; j += 2) { var p = pt(L[j], L[j + 1], f); t.push(p[0], p[1]); } return t; }
    // (a shaft keeps its size: it needs its room, so a building with stairs only grows)
    var ang = function (v) { return v - a * 100; }, N = B.slice(); N[0] = B[0].map(function (x) { return many(x, 1); }); N[5] = pt(B[5][0], B[5][1], 10).concat([ang(B[5][2])]); if (B[6]) N[6] = pt(B[6][0], B[6][1], 10).concat([ang(B[6][2]), B[6][3], B[6][4]]); if (B[7]) N[7] = pt(B[7][0], B[7][1], 10).concat([ang(B[7][2])]); N[8] = many(B[8], 10); if (o.fl && B[6] && B[2] === 0) N[1] = Math.max(2, Math.min(14, B[1] + o.fl)); N.src = B; return N;
  }

  /* ---------------- the pieces, for World Studio's library ---------------- */
  var FIGS = { ganesha: "Ganesha", linga: "Shiva linga", nandi: "Nandi", vishnu: "Vishnu", lakshmi: "Lakshmi", krishna: "Krishna", radha: "Radha", hanuman: "Hanuman", devi: "The Goddess (Durga)", jina: "Tirthankara (Jain)", jesus: "Crucifix", mary: "Mary" };
  var NAMES = { hung: "Goods hung on the wall", counter: "Shop counter", goods: "Shelf of goods", sacks: "Grain sacks", fridge: "Cold-drinks fridge", clothes: "Clothes rail", folds: "Shelf of folded cloth", dummy: "Dress on a stand", screens: "Wall of televisions", stove: "Restaurant stove", display: "Glass counter of sweets", books: "Bookcase", desk: "Desk and computer", desk2: "Office desk", bed: "Double bed", ward: "Hospital bed", cell: "Police lock-up", treadmill: "Treadmill", weights: "Dumb-bell rack", mirror: "Barber's chair and mirror", tdesk: "Teacher's table", board2: "Small blackboard", board3: "Blackboard on legs", chart: "Classroom charts", map: "Map of the world", notice: "Notice board", board: "Blackboard", painting: "Painting with a rope", teller: "Bank teller's counter", vault: "Bank vault", sofa: "Sofa", cooler: "Water cooler", table: "Table for two, laid", bench2: "School bench", island: "Display table", statue: "Museum piece", press: "Bench press", loom: "Handloom", seat3: "Cinema seats",
    sulabh: "Public toilet (Sulabh)", atm: "ATM booth", bus: "Bus shelter", tap: "Drinking-water taps", signal: "Traffic signal", play: "Playground", pool: "Swimming pool", "cart:chai": "Chai thela", "cart:golgappa": "Golgappa thela", "cart:fruit": "Fruit thela", "cart:juice": "Sugarcane-juice thela", "cart:snack": "Vada-pav thela", "cart:veg": "Vegetable thela", "cart:corn": "Bhutta thela", "cart:kulfi": "Kulfi thela", "cart:flowers": "Flower and lamp thela" };
  var PIECES = { tower: "Temple shikhara", step: "Stepped temple roof", dome: "Mosque dome", minaret: "Minaret", steeple: "Church steeple", gdome: "Gurudwara dome (gold)", chhatri: "Chhatri", nishan: "Nishan Sahib" };
  function library() {
    var L = []; Object.keys(FIGS).forEach(function (k) { L.push({ id: "p-fig-" + k, name: "🛕 " + FIGS[k], cat: "interior", kind: "part", part: "fig:" + k, role: "idol" }); });
    Object.keys(NAMES).forEach(function (k) { var out = LVS.Daily.isStreet(k); L.push({ id: "p-" + k.replace(":", "-"), name: (out ? "🏙 " : "🪑 ") + NAMES[k], cat: out ? "pavement" : "interior", kind: "part", part: k, role: "" }); });
    Object.keys(PIECES).forEach(function (k) { L.push({ id: "p-top-" + k, name: "🏛 " + PIECES[k], cat: "building", kind: "part", part: "top:" + k, role: "decoration" }); }); return L;
  }
  function make(part) { var k = part.split(":"), o; if (k[0] === "fig") o = LVS.Sacred.figure(k[1]); else if (k[0] === "top") o = LVS.Temples.piece(k[1]); else o = LVS.Daily.piece(part); var b = new THREE.Box3().setFromObject(o); return { o: o, w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z }; }

  /* ---------------- what's here ---------------- */
  // {id, name, cat, x, y, z, r, h, how: "place" | "street" | "room", R}
  function here() { var P = LVS.Bharat && LVS.Bharat._cur(), L = []; if (!P) return L; L = (P.objs || []).slice(); LVS.Interiors.live().forEach(function (R) { (R.objs || []).forEach(function (o) { L.push(o); }); }); return L; }
  function near(n, all_) { var p = st.player, s = q.trim().toLowerCase(), L = here().filter(function (o) { return !s || (o.name + " " + o.cat).toLowerCase().indexOf(s) >= 0; }); L.forEach(function (o) { o._d = Math.hypot(o.x - p.x, o.z - p.z) - (o.how === "place" && o.cat === "building" ? (o.r || 0) * 0.6 : 0) + Math.abs(o.y - p.y) * 0.8; }); L.sort(function (a, b) { return a._d - b._d; }); return all_ ? L : L.slice(0, n); }
  function edited() { var P = LVS.Bharat._cur(); return P ? Object.keys(all()).filter(function (k) { return k.indexOf(P.key + ":") === 0; }) : []; }
  function mark() {
    if (box) { st.scene.remove(box); box.geometry.dispose(); box = null; } if (!sel) return; var o = get(sel.id) || {}, r = Math.max(0.3, sel.r || 0.6) * (o.s || 1), h = (sel.h || 1.5) * (o.s || 1);
    box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(r * 2, h, r * 2).translate(0, h / 2, 0)), new THREE.LineBasicMaterial({ color: o.hide ? 0xff5050 : 0x40ffb0, depthTest: false })); box.renderOrder = 99; box.userData.noEdit = true; box.position.set(sel.x0 + (o.dx || 0), sel.y + (sel.how === "place" ? o.dy || 0 : 0), sel.z0 + (o.dz || 0)); box.rotation.y = (sel.yaw0 || 0) + (o.yaw || 0); st.scene.add(box);
  }
  function choose(o) { sel = o || null; mark(); render(); }
  function edit(fn) {
    if (!sel) return; var o = Object.assign({}, get(sel.id) || {}); fn(o); if (!o.name) o.name = sel.name; all()[sel.id] = o; keep(); redo(sel); mark(); render();
  }
  function redo(s) { var P = LVS.Bharat._cur(); if (s.how === "room") LVS.Interiors.redo(s.R); else if (s.how === "street") LVS.Daily.redo(P); else dirty = true; if (s.how !== "place") { var f = here().filter(function (o) { return o.id === s.id; })[0]; if (f) sel = f; } }
  function reset(id) { var a = all(); if (!a[id]) return; delete a[id]; keep(); if (sel && sel.id === id) redo(sel); else { dirty = true; } mark(); render(); }
  function view() { var c = st.camera, f = new THREE.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize(); return f; }
  function shift(r, u) { var f = view(); edit(function (o) { o.dx = +((o.dx || 0) + (f.x * u - f.z * r) * step).toFixed(3); o.dz = +((o.dz || 0) + (f.z * u + f.x * r) * step).toFixed(3); }); }
  function apply() { dirty = false; choose(null); LVS.Bharat.reload(); }

  /* ---------------- the panel ---------------- */
  var ACT = { up: function () { shift(0, 1); }, down: function () { shift(0, -1); }, left: function () { shift(-1, 0); }, right: function () { shift(1, 0); }, ccw: function () { edit(function (o) { o.yaw = (o.yaw || 0) + Math.PI / 12; }); }, cw: function () { edit(function (o) { o.yaw = (o.yaw || 0) - Math.PI / 12; }); },
    big: function () { edit(function (o) { o.s = Math.min(4, +((o.s || 1) * 1.1).toFixed(3)); }); }, small: function () { edit(function (o) { o.s = Math.max(sel.cat === "building" ? 1 : 0.25, +((o.s || 1) / 1.1).toFixed(3)); }); }, raise: function () { edit(function (o) { o.dy = +((o.dy || 0) + step / 2).toFixed(3); }); }, lower: function () { edit(function (o) { o.dy = +((o.dy || 0) - step / 2).toFixed(3); }); }, flup: function () { edit(function (o) { o.fl = (o.fl || 0) + 1; }); }, fldn: function () { edit(function (o) { o.fl = (o.fl || 0) - 1; }); },
    hide: function () { edit(function (o) { o.hide = !o.hide; }); }, reset: function () { reset(sel.id); }, step: function () { step = { 0.1: 0.5, 0.5: 2, 2: 0.1 }[step]; render(); }, back: function () { choose(null); }, apply: apply, close: function () { choose(null); panel.style.display = "none"; pick(false); }, pick: function () { pick(!picking); }, copy: function () { if (sel.part && LVS.WorldStudio && LVS.WorldStudio.placePart) LVS.WorldStudio.placePart(sel.part); }, all: function () { edited().forEach(function (k) { delete all()[k]; }); keep(); apply(); } };
  var ICON = { building: "🏠", tree: "🌳", street: "🏙", room: "🪑", idol: "🛕" };
  function show() {
    if (!panel) {
      panel = document.createElement("div"); panel.id = "objects-panel"; panel.style.cssText = "position:fixed;right:8px;top:96px;z-index:3900;width:min(300px,84vw);max-height:62vh;overflow:auto;padding:10px;border-radius:14px;background:rgba(18,20,32,.94);color:#fff;font:600 13px system-ui;border:1px solid rgba(255,255,255,.18)";
      ["pointerdown", "touchstart", "keydown", "wheel"].forEach(function (e) { panel.addEventListener(e, function (ev) { ev.stopPropagation(); }, { passive: true }); });
      panel.addEventListener("click", function (e) { var b = e.target.closest("[data-a]"), i = e.target.closest("[data-id]"); if (b) ACT[b.dataset.a](); else if (i) { var o = here().filter(function (x) { return x.id === i.dataset.id; })[0]; if (o) choose(o); else reset(i.dataset.id); } });
      panel.addEventListener("input", function (e) { if (e.target.id === "obj-q") { q = e.target.value; list(); } }); document.body.appendChild(panel);
    }
    panel.style.display = "block"; render();
  }
  var BT = "min-width:40px;min-height:40px;margin:2px;padding:4px 9px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:#39345c;color:#fff;font:700 13px system-ui;cursor:pointer";
  function btn(a, t, tip) { return '<button data-a="' + a + '" title="' + tip + '" aria-label="' + tip + '" style="' + BT + '">' + t + "</button>"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function list() { var el = panel.querySelector("#obj-list"); if (!el) return; var L = near(40), h = L.map(function (o) { return '<button data-id="' + esc(o.id) + '" style="' + BT + ';display:block;width:98%;text-align:left;background:#262a3d">' + (ICON[o.cat] || "🧩") + " " + esc(o.name) + (get(o.id) ? " ✎" : "") + ' <span style="opacity:.6;font-weight:400">' + Math.max(0, Math.round(o._d)) + " m</span></button>"; }).join(""); el.innerHTML = h || "<div style='opacity:.7;padding:6px'>Nothing by that name near you.</div>"; }
  function render() {
    if (!panel || panel.style.display === "none") return; var P = LVS.Bharat._cur(), h = '<div style="display:flex;justify-content:space-between;align-items:center"><b>🧩 Objects here</b><span>' + (dirty ? btn("apply", "✔ Apply", "Lay the place out again with your changes") : "") + btn("close", "✕", "Close") + "</span></div>";
    if (!P) { panel.innerHTML = h + "<p style='font-weight:400'>Take the 🇮🇳 train to a real place first. The city's own things are edited with ✏ Edit mode and 🏗 World Studio.</p>"; return; }
    if (sel) {
      var o = get(sel.id) || {}; h += "<div style='margin:4px 0 6px'>" + (ICON[sel.cat] || "🧩") + " " + esc(sel.name) + (o.hide ? " <i>(hidden)</i>" : "") + "</div><div>" + btn("left", "◀", "Left") + btn("up", "▲", "Away from you") + btn("down", "▼", "Towards you") + btn("right", "▶", "Right") + btn("step", step + " m", "Step size") + "</div><div>" + btn("ccw", "↺", "Turn left") + btn("cw", "↻", "Turn right") + btn("big", "＋", "Bigger") + btn("small", "－", "Smaller") + (sel.cat === "building" ? sel.floors ? btn("flup", "⬆ floor", "One storey more") + btn("fldn", "⬇ floor", "One storey fewer") : "" : btn("raise", "⤒", "Raise") + btn("lower", "⤓", "Lower")) + "</div><div>" + btn("hide", o.hide ? "👁 Show" : "🗑 Hide", "Hide or show") + btn("reset", "⟲ Put back", "As it was") + (sel.part ? btn("copy", "📋 Copy", "A copy of your own, in World Studio") : "") + btn("back", "☰ List", "Back to the list") + "</div>" + (dirty ? "<div style='font-weight:400;opacity:.8;margin-top:4px'>The green box shows where it will stand: ✔ Apply lays the place out again.</div>" : ""); panel.innerHTML = h; return;
    }
    var E = edited(); h += '<div style="display:flex;gap:4px">' + btn("pick", picking ? "👆 Tap it…" : "👆 Pick", "Tap a thing in the world to choose it") + '<input id="obj-q" placeholder="Search: temple, tree, bed…" aria-label="Search objects" value="' + esc(q) + '" style="flex:1;min-width:0;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#14161f;color:#fff;padding:0 8px;font:400 14px system-ui"></div><div id="obj-list"></div>';
    var hid = E.filter(function (k) { return all()[k].hide; }); if (hid.length) h += "<div style='margin-top:6px'>Hidden (tap to bring back)</div>" + hid.map(function (k) { return '<button data-id="' + esc(k) + '" style="' + BT + '">👁 ' + esc(all()[k].name || k) + "</button>"; }).join(""); if (E.length) h += "<div>" + btn("all", "⟲ Put all " + E.length + " back", "Undo every change in this place") + "</div>"; panel.innerHTML = h; list();
  }
  function pick(on) { picking = on; render(); }
  function tap(ev) {                              // the thing under the finger: the smallest whose ground plan holds the point
    if (!picking || ev.target.tagName !== "CANVAS") return; ev.stopPropagation(); ev.preventDefault(); var r = ev.target.getBoundingClientRect(), ray = new THREE.Raycaster(), P = LVS.Bharat._cur(); if (!P) return; ray.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), st.camera);
    var T = [P.group]; LVS.Interiors.live().forEach(function (R) { if (R.group) T.push(R.group); }); var h = ray.intersectObjects(T, true).filter(function (e) { return e.object.visible; })[0]; if (!h) return; pick(false); choose(at(h.point)); if (!sel && window.showToast) window.showToast("That is part of the ground", 1800);
  }
  function at(p) { var b = null, bs = 1e9; here().forEach(function (o) { var d = Math.hypot(o.x - p.x, o.z - p.z), r = (o.r || 0.6) + 0.35; if (d > r * 1.25 || p.y < o.y - 0.5 || p.y > o.y + (o.h || 2) * 1.6 + 0.6) return; if (o.ring && !LVS.Interiors.has(o.ring, p.x, p.z) && LVS.Interiors.dist(o.ring, p.x, p.z) > 0.6) return; var s = r + d * 0.5; if (s < bs) { bs = s; b = o; } }); return b; }
  function init(s) { st = s; window.addEventListener("pointerdown", tap, true); }
  return { init: init, get: get, tweak: tweak, building: building, bid: bid, library: library, make: make, show: show, here: here, near: function (n) { return near(n || 10); }, choose: choose, act: function (a) { ACT[a](); }, at: at, selected: function () { return sel; }, NAMES: NAMES, FIGS: FIGS, left: function () { choose(null); dirty = false; render(); } };
})();
