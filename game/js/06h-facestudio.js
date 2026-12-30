/* MODULE 6h: FACE STUDIO — try every facial action on your character and,
   for scanned characters with painted eyes and lips, place the real eye and
   mouth openings by hand (js/06g-face.js builds them).

   - Expressions: a slider for every face shape (jaw, smile, frown, angry,
     raised brows, pain, pout, sneer, puffed cheeks, squint), each eye's lid
     on its own (wink), both eyes shut, talking, and where the eyes look.
   - Eyes: move the openings apart or together and up or down, make them
     wider or taller, tilt them, change the iris colour and size, and set
     the eyeballs deeper or further out. Both eyes together (mirrored) or
     one at a time.
   - Tongue: out, tip up/down and side to side, and moving actions
     (teasing, licking the lips).
   - Mouth: move the lip opening left, right, up or down, and widen it.
   - Save keeps the settings for that model on this device; Automatic goes
     back to what the game worked out by itself.
   The camera holds on your face while the studio is open. */
LVS.FaceStudio = (function () {
  var panel = null, btn = null, open = false, tab = "expr", T = null, saved = null, P = null, timer = 0, eyeSel = "L", mirror = true;
  var CH_LBL = { jaw: "Jaw open", smile: "Smile", frown: "Frown", angry: "Angry brows", browUp: "Brows up", pain: "Pain",
    pout: "Pout", sneer: "Sneer", puff: "Cheeks puffed", squint: "Squint",
    browInL: "Left brow, inner: down ↔ up", browInR: "Right brow, inner: down ↔ up", browOutL: "Left brow, outer: down ↔ up", browOutR: "Right brow, outer: down ↔ up",
    furrow: "Brows furrowed (knit)", cheekL: "Left cheek raised (squint)", cheekR: "Right cheek raised (squint)", puffL: "Left cheek: sucked in ↔ puffed", puffR: "Right cheek: sucked in ↔ puffed",
    sneerL: "Nose sneer, left", sneerR: "Nose sneer, right", flare: "Nostrils flare", jawSide: "Jaw: right ↔ left", jawFwd: "Jaw: clenched back ↔ forward",
    smileL: "Smile, left side", smileR: "Smile, right side", lipsIn: "Lips pressed in" };
  // the fine controls that go both ways
  var BOTH = { browInL: 1, browInR: 1, browOutL: 1, browOutR: 1, puffL: 1, puffR: 1, jawSide: 1, jawFwd: 1 };
  var GROUPS = [["Whole face", ["jaw", "smile", "frown", "angry", "browUp", "pain", "pout", "sneer", "puff", "squint"]],
    ["Brows", ["browInL", "browInR", "browOutL", "browOutR", "furrow"]], ["Cheeks", ["cheekL", "cheekR", "puffL", "puffR"]],
    ["Nose", ["sneerL", "sneerR", "flare"]], ["Jaw", ["jawSide", "jawFwd"]], ["Lips", ["smileL", "smileR", "lipsIn"]]];

  function st() { return LVS.State.state; }
  function rig() { var p = st().player; return p && p.rig && !p.humanRig ? p.rig : null; }
  function face() { var r = rig(); return r && LVS.Face.ensure(r); }
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function blankPreview() { var w = { eyeYaw: 0, eyePitch: 0, winkL: 0, winkR: 0, shut: 0, talk: false, tongue: 0, tUp: 0, tSide: 0, tAnim: null }; LVS.Face.CH.forEach(function (c) { w[c] = 0; }); return w; }

  var CSS = "position:fixed;left:50%;bottom:8px;transform:translateX(-50%);width:min(440px,96vw);max-height:46vh;overflow:auto;z-index:2200;" +
    "background:rgba(18,16,28,0.94);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:14px;padding:10px 12px;font:12px/1.35 system-ui;";
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html !== undefined) e.innerHTML = html; return e; }
  function button(txt, on, fn) {
    var b = el("button", "background:" + (on ? "#e0457b" : "rgba(255,255,255,.1)") + ";color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:5px 9px;font:600 12px system-ui;cursor:pointer;margin:2px;", txt);
    b.type = "button"; b.onclick = fn; return b;
  }
  function slider(label, val, min, max, step, fn, fmt) {
    var row = el("div", "display:flex;align-items:center;gap:8px;margin:3px 0;");
    var l = el("span", "flex:0 0 118px;opacity:.85", label), v = el("span", "flex:0 0 42px;text-align:right;opacity:.7");
    var r = el("input"); r.type = "range"; r.min = min; r.max = max; r.step = step; r.value = val; r.style.cssText = "flex:1;min-width:0;";
    var show = function () { v.textContent = fmt ? fmt(+r.value) : (+r.value).toFixed(2); };
    r.oninput = function () { show(); fn(+r.value); };
    show(); row.appendChild(l); row.appendChild(r); row.appendChild(v);
    return row;
  }
  function check(label, on, fn) {
    var row = el("label", "display:flex;align-items:center;gap:7px;margin:4px 0;cursor:pointer;");
    var c = el("input"); c.type = "checkbox"; c.checked = on; c.onchange = function () { fn(c.checked); };
    row.appendChild(c); row.appendChild(el("span", "", label)); return row;
  }

  // rebuild the face from the tune a moment after the last change (sliders fire often)
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(function () { var r = rig(); if (r) LVS.Face.rebuild(r, T); }, 90);
  }
  function eyeOf(k) { T.eyes = T.eyes || {}; T.eyes[k] = T.eyes[k] || {}; return T.eyes[k]; }
  function setEye(key, v) {
    // mirrored: both eyes get the same value (moving apart is outward on both sides)
    (mirror ? ["L", "R"] : [eyeSel]).forEach(function (k) { eyeOf(k)[key] = v; });
    changed();
  }

  function render() {
    if (!panel) return;
    panel.innerHTML = "";
    var F = face();
    var head = el("div", "display:flex;align-items:center;gap:6px;margin-bottom:6px;");
    head.appendChild(el("b", "font-size:13px;flex:1", "🎭 Face Studio"));
    if (LVS.ModelInfo) head.appendChild(LVS.ModelInfo.button(button("", false).style.cssText));   // ℹ this body
    head.appendChild(button("✕", false, function () { toggle(false); }));
    panel.appendChild(head);
    var r0 = rig();   // 🧩 the shape keys of objects added in 🦴 Rig Studio → ➕ Add object (js/09b-modelparts.js)
    if (r0 && LVS.ModelParts) panel.appendChild(LVS.ModelParts.keyPanel(r0));
    if (!F) {
      var why0 = r0 && LVS.Face.why ? LVS.Face.why(r0) : "";
      panel.appendChild(el("div", "opacity:.8", "This character has no face the studio can work with (it needs a head bone and a skin mesh)."));
      if (why0) panel.appendChild(el("div", "color:#ffcf7a;margin-top:4px", "⚠ This face couldn't be measured: " + esc(why0) + "."));
      return;
    }
    var LI = F.own && LVS.Face.linkInfo ? LVS.Face.linkInfo(rig()) : null, SL = {};
    if (LI) LI.slots.forEach(function (x) { SL[x.slot] = x; });
    var tabs = el("div", "margin-bottom:6px;");
    [["expr", "Expressions"], ["eyes", "Eyes"], ["mouth", "Mouth"]].forEach(function (t) { tabs.appendChild(button(t[1], tab === t[0], function () { tab = t[0]; render(); })); });
    panel.appendChild(tabs);
    var body = el("div"); panel.appendChild(body);

    if (tab === "expr") {
      // 😶 your own expressions
      var C = LVS.Face.customs ? LVS.Face.customs() : {}, cr = el("div", "margin-bottom:4px;");
      cr.appendChild(button("💾 Save as expression", false, function () {
        var n = (prompt("Name this expression (it joins 🙂 Face's list):", "") || "").trim().slice(0, 24); if (!n) return;
        var key = LVS.Face.saveCustom(n, P); toast("Saved “" + n + "” — pick it with 🙂 Face"); if (confirm("Wear it now?")) LVS.Face.setMood(key); render();
      }));
      Object.keys(C).forEach(function (n) {
        cr.appendChild(button("😶 " + n, false, function () { P = Object.assign(blankPreview(), C[n]); LVS.Face.preview(P); render(); }));
        cr.appendChild(button("✕", false, function () { if (confirm("Delete the expression “" + n + "”?")) { LVS.Face.deleteCustom(n); render(); } }));
      });
      body.appendChild(cr);
      if (LI) warnings(F, LI, body);
      if (F.keyed || F.own) body.appendChild(ownKeys());   // 🔑 every shape key of the model, by its own name
      if (LI) body.appendChild(links(F, LI));              // 🔗 which of them moves each part of the face
      GROUPS.forEach(function (g) {
        body.appendChild(el("div", "font-weight:600;margin:6px 0 1px;opacity:.85", g[0]));
        g[1].forEach(function (c) { if (LVS.Face.CH.indexOf(c) >= 0) body.appendChild(slider(CH_LBL[c] || c, P[c] || 0, BOTH[c] ? -1 : 0, 1, 0.01, function (v) { P[c] = v; LVS.Face.preview(P); })); });
      });
      body.appendChild(slider("Left eye shut", P.winkL, 0, 1, 0.01, function (v) { P.winkL = v; LVS.Face.preview(P); }));
      body.appendChild(slider("Right eye shut", P.winkR, 0, 1, 0.01, function (v) { P.winkR = v; LVS.Face.preview(P); }));
      body.appendChild(slider("Both eyes shut", P.shut, 0, 1, 0.01, function (v) { P.shut = v; LVS.Face.preview(P); }));
      if (F.eyes && F.eyes.length) {
        body.appendChild(slider("Look left / right", P.eyeYaw, -0.4, 0.4, 0.01, function (v) { P.eyeYaw = v; LVS.Face.preview(P); }));
        body.appendChild(slider("Look down / up", P.eyePitch, -0.3, 0.3, 0.01, function (v) { P.eyePitch = v; LVS.Face.preview(P); }));
      }
      body.appendChild(check("Talking (lips move)", P.talk, function (on) { P.talk = on; LVS.Face.preview(P); }));
      var row = el("div", "margin-top:4px;");
      row.appendChild(button("Wink", false, function () { P = blankPreview(); P.winkL = 1; P.smile = 0.6; LVS.Face.preview(P); render(); }));
      row.appendChild(button("Pout", false, function () { P = blankPreview(); P.pout = 1; LVS.Face.preview(P); render(); }));
      row.appendChild(button("Kiss", false, function () { P = blankPreview(); P.pout = 1; P.shut = 0.7; LVS.Face.preview(P); render(); }));
      row.appendChild(button("Clear", false, function () { P = blankPreview(); LVS.Face.preview(P); render(); }));
      body.appendChild(row);
      // the tongue
      body.appendChild(el("div", "font-weight:600;margin:8px 0 2px", "👅 Tongue"));
      var TS = SL.tongue;
      if (TS && TS.how === "key") body.appendChild(el("div", "opacity:.7;margin-bottom:2px", "Moved by this model's own key: " + TS.keys.map(function (k) { return esc(LVS.Women.label(rig().root, k)); }).join(", ")));
      else if (TS && TS.how === "none") body.appendChild(el("div", "color:#ffcf7a;margin-bottom:2px", TS.link === "none" ? "⚠ Set to nothing in 🔗 Link to my keys, so no tongue shows." :
        "⚠ No tongue can be shown on this model: it has no tongue key" + (F.ownOnly ? ", and its face couldn't be measured to make one." : ".")));
      var tg = function (lbl, key, lo, fn) {
        return slider(lbl, P[key], lo, 1, 0.01, function (v) { P[key] = v; P.tAnim = null; LVS.Face.preview(P); });
      };
      body.appendChild(tg("Tongue out", "tongue", 0));
      body.appendChild(tg("Tip down ↔ up", "tUp", -1));
      body.appendChild(tg("Tip left ↔ right", "tSide", -1));
      var tr = el("div", "margin-top:2px;");
      [["Tongue out", { tAnim: "out" }], ["Tip out", { tAnim: "blep" }], ["Teasing", { tAnim: "tease", winkL: 1, smile: 0.4 }],
       ["Lick lips", { tAnim: "lick", smile: 0.3 }], ["Lick lower lip", { tAnim: "lickLow" }]].forEach(function (b) {
        tr.appendChild(button(b[0], P.tAnim === b[1].tAnim, function () { P = Object.assign(blankPreview(), b[1]); LVS.Face.preview(P); render(); }));
      });
      body.appendChild(tr);
      // where the tongue sits and its size: it is its own object, so it can
      // be placed to cover the lip properly on this character
      if (!F.tongue && F.own) { body.appendChild(el("div", "opacity:.6;margin-top:4px", "These are for trying out. In play the face follows the 🙂 Face mood (X key).")); return; }
      var TT = T.tongue = T.tongue || {};
      var tset = function (k) { return function (v) { TT[k] = v; if (!P.tAnim && !(P.tongue > 0.05)) { P.tAnim = "out"; LVS.Face.preview(P); } LVS.Face.tongueTune(rig(), TT); }; };
      var mmf = function (v) { return v.toFixed(1) + "mm"; };
      var tbox = el("details", "margin-top:4px;"); tbox.open = !!T._tOpen; tbox.ontoggle = function () { T._tOpen = tbox.open; };
      tbox.appendChild(el("summary", "cursor:pointer;opacity:.9", "Place the tongue (left/right, up/down, width, tilt…)"));
      tbox.appendChild(slider("Left ↔ right", TT.dx || 0, -10, 10, 0.1, tset("dx"), mmf));
      tbox.appendChild(slider("Down ↕ up", TT.dy || 0, -10, 10, 0.1, tset("dy"), mmf));
      tbox.appendChild(slider("In ↔ out", TT.dz || 0, -8, 8, 0.1, tset("dz"), mmf));
      tbox.appendChild(slider("Width", TT.w || 1, 0.5, 1.6, 0.01, tset("w")));
      tbox.appendChild(slider("Length", TT.len || 1, 0.5, 1.6, 0.01, tset("len")));
      tbox.appendChild(slider("Tilt", TT.tilt || 0, -40, 40, 1, tset("tilt"), function (v) { return v.toFixed(0) + "°"; }));
      var tf = el("div", "margin-top:2px;");
      tf.appendChild(button("💾 Save tongue", false, function () { var r = rig(); var Tsv = clone(T); delete Tsv._tOpen; LVS.Face.saveTune(r, Tsv); saved = clone(T); toast("Tongue saved for this character"); }));
      tf.appendChild(button("Reset tongue", false, function () { T.tongue = {}; LVS.Face.tongueTune(rig(), null); render(); }));
      tbox.appendChild(tf);
      body.appendChild(tbox);
      body.appendChild(el("div", "opacity:.6;margin-top:4px", "These are for trying out. In play the face follows the 🙂 Face mood (X key)."));
      return;
    }
    if (!F.holesPossible) {
      body.appendChild(el("div", "opacity:.85", F.own && !F.keyed && (F.ownOnly || ownMoves(SL)) ?
        "This model opens and shuts its own eyes and mouth with its shape keys, so there is nothing to cut open. Use Expressions (and 🔗 Link to my keys) to try its face." : F.surfLids ? "No skin texture could be read on this model, so its painted eyes and mouth can't be opened." :
        "This character has real eyes of its own (an eye mesh), so there is nothing to cut open. Use Expressions to try its face."));
      return;
    }
    // placing the face by tapping: each eye, then where the lips meet
    var pr = el("div", "margin:2px 0 6px;padding:6px;border-radius:10px;background:rgba(255,255,255,.06);");
    if (pick) {
      pr.appendChild(el("div", "font-weight:600;color:#ffb3cf;margin-bottom:4px", "📍 " + PICK_STEPS[pick.step]));
      pr.appendChild(button("Cancel", false, function () { stopPick(); render(); }));
    } else {
      pr.appendChild(el("div", "opacity:.8;margin-bottom:4px", T.pts ? "Placed by hand from your taps." : "Eyes or mouth in the wrong place? Point to them on the face."));
      pr.appendChild(button("📍 Point to eyes & mouth", false, startPick));
      if (T.pts) pr.appendChild(button("Forget points", false, function () { delete T.pts; changed(); setTimeout(render, 150); }));
    }
    body.appendChild(pr);
    body.appendChild(check("Real eyes and mouth (openings in the painted face)", F.holes, function (on) { T.holes = on; changed(); setTimeout(render, 150); }));
    if (tab === "eyes") {
      body.appendChild(check("Both eyes together (mirrored)", mirror, function (on) { mirror = on; render(); }));
      if (!mirror) {
        var sel = el("div");
        sel.appendChild(button("Left eye (screen right)", eyeSel === "L", function () { eyeSel = "L"; render(); }));
        sel.appendChild(button("Right eye (screen left)", eyeSel === "R", function () { eyeSel = "R"; render(); }));
        body.appendChild(sel);
      }
      var E = eyeOf(mirror ? "L" : eyeSel);
      body.appendChild(slider("Apart ↔ together", E.dx || 0, -8, 8, 0.1, function (v) { setEye("dx", v); }, function (v) { return v.toFixed(1) + "mm"; }));
      body.appendChild(slider("Down ↕ up", E.dy || 0, -8, 8, 0.1, function (v) { setEye("dy", v); }, function (v) { return v.toFixed(1) + "mm"; }));
      body.appendChild(slider("Width", E.w || 1, 0.6, 1.5, 0.01, function (v) { setEye("w", v); }));
      body.appendChild(slider("Height", E.h || 1, 0.5, 1.8, 0.01, function (v) { setEye("h", v); }));
      body.appendChild(slider("Tilt", E.tilt || 0, -20, 20, 0.5, function (v) { setEye("tilt", v); }, function (v) { return v.toFixed(1) + "°"; }));
      body.appendChild(slider("Iris size", T.irisK || 1, 0.6, 1.5, 0.01, function (v) { T.irisK = v; changed(); }));
      body.appendChild(slider("Eyeballs in ↔ out", T.depth || 0, -6, 4, 0.1, function (v) { T.depth = v; changed(); }, function (v) { return v.toFixed(1) + "mm"; }));
      var cr = el("div", "display:flex;align-items:center;gap:8px;margin:4px 0;");
      cr.appendChild(el("span", "flex:0 0 118px;opacity:.85", "Iris colour"));
      var ci = el("input"); ci.type = "color";
      var c0 = F.icol || [90, 60, 40];
      ci.value = T.iris || "#" + c0.map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join("");
      ci.oninput = function () { T.iris = ci.value; changed(); };
      cr.appendChild(ci); cr.appendChild(button("Auto", false, function () { delete T.iris; changed(); setTimeout(render, 150); }));
      body.appendChild(cr);
      var lr = el("div", "display:flex;align-items:center;gap:8px;margin:4px 0;");
      lr.appendChild(el("span", "flex:0 0 118px;opacity:.85", "Eyelid colour"));
      var li = el("input"); li.type = "color";
      var L0 = F.lid.clone(); if (L0.convertLinearToSRGB) L0.convertLinearToSRGB();
      li.value = T.lid || "#" + L0.getHexString();
      li.oninput = function () { T.lid = li.value; changed(); };
      lr.appendChild(li); lr.appendChild(button("Auto", false, function () { delete T.lid; changed(); setTimeout(render, 150); }));
      lr.appendChild(button("Try", false, function () { P.shut = P.shut > 0.5 ? 0 : 1; LVS.Face.preview(P); }));
      body.appendChild(lr);
      body.appendChild(el("div", "opacity:.6", "Tip: look left and right in Expressions to check the eyeballs fill the openings."));
    } else {
      var M = T.mouth = T.mouth || {};
      body.appendChild(slider("Left ↔ right", M.dx || 0, -10, 10, 0.1, function (v) { M.dx = v; changed(); }, function (v) { return v.toFixed(1) + "mm"; }));
      body.appendChild(slider("Down ↕ up", M.dy || 0, -6, 6, 0.1, function (v) { M.dy = v; changed(); }, function (v) { return v.toFixed(1) + "mm"; }));
      body.appendChild(slider("Width", M.w || 1, 0.5, 1.6, 0.01, function (v) { M.w = v; changed(); }));
      body.appendChild(slider("Teeth in ↔ out", M.depth || 0, -4, 3, 0.1, function (v) { M.depth = v; changed(); }, function (v) { return v.toFixed(1) + "mm"; }));
      body.appendChild(check("Show teeth", M.teeth !== false, function (on) { M.teeth = on; changed(); }));
      body.appendChild(slider("Open to check", P.jaw, 0, 1, 0.01, function (v) { P.jaw = v; LVS.Face.preview(P); }));
      body.appendChild(el("div", "opacity:.6", "Line the opening up with the lips' meeting line, with the mouth a little open. If a line of teeth shows when it should be closed, move the teeth in."));
    }
    var foot = el("div", "margin-top:8px;border-top:1px solid rgba(255,255,255,.15);padding-top:6px;");
    foot.appendChild(button("💾 Save", false, function () { var r = rig(); LVS.Face.saveTune(r, T); saved = clone(T); toast("Face saved for this character"); }));
    foot.appendChild(button("Undo changes", false, function () { T = clone(saved); var r = rig(); if (r) LVS.Face.rebuild(r, T); render(); }));
    foot.appendChild(button("Automatic", false, function () { T = {}; var r = rig(); if (r) { LVS.Face.saveTune(r, null); LVS.Face.rebuild(r, T); } saved = {}; render(); toast("Back to the automatic face"); }));
    panel.appendChild(foot);
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function ownMoves(SL) { return ["jaw", "blink", "blinkL", "blinkR"].some(function (s) { return SL[s] && SL[s].how === "key"; }); }
  /* 🔗 the parts of the face (the sliders above), and what moves each on
     this model: one of its own shape keys, a shape the game made, or nothing */
  var BASE = { browInL: "Left brow, inner", browInR: "Right brow, inner", browOutL: "Left brow, outer", browOutR: "Right brow, outer",
    puffL: "Left cheek", puffR: "Right cheek", jawSide: "Jaw to the side", jawFwd: "Jaw" };
  var DIR = { browInL: ["up", "down"], browInR: ["up", "down"], browOutL: ["up", "down"], browOutR: ["up", "down"], puffL: ["puffed", "sucked in"], puffR: ["puffed", "sucked in"],
    jawSide: ["left", "right"], jawFwd: ["forward", "clenched back"] };
  var EXTRA = { blinkL: "Left eye shut", blinkR: "Right eye shut", blink: "Both eyes shut", tongue: "Tongue out" };
  function slotName(s) {
    var neg = s.slice(-1) === "-", c = neg ? s.slice(0, -1) : s;
    if (EXTRA[c]) return EXTRA[c];
    if (DIR[c]) return BASE[c] + ": " + DIR[c][neg ? 1 : 0];
    return CH_LBL[c] || c;
  }
  // the preview that shows one slot on its own
  function trySlot(s) {
    var p = blankPreview(), neg = s.slice(-1) === "-", c = neg ? s.slice(0, -1) : s;
    if (c === "blinkL") p.winkL = 1; else if (c === "blinkR") p.winkR = 1; else if (c === "blink") p.shut = 1; else if (c === "tongue") p.tongue = 1; else p[c] = neg ? -1 : 1;
    return p;
  }
  function warnings(F, LI, body) {
    var W = function (t) { body.appendChild(el("div", "color:#ffcf7a;margin:2px 0", t)); };
    if (F.ownOnly) W("⚠ This face couldn't be measured: " + esc(LI.why || "unknown reason") + ". Only its own shape keys move it.");
    var none = LI.slots.filter(function (x) { return (x.how === "none" && x.link !== "none" || x.dead) && x.slot.slice(-1) !== "-"; }).map(function (x) { return slotName(x.slot); });
    if (none.length) W("⚠ Nothing on this model moves: " + esc(none.slice(0, 4).join(", ")) + (none.length > 4 ? " and " + (none.length - 4) + " more" : "") + ". Link a key below.");
  }
  var linksOpen = false, linkEdit = null, linkFind = "";
  function links(F, LI) {
    var r = rig(), box = el("details", "margin:4px 0;"); box.open = linksOpen; box.ontoggle = function () { linksOpen = box.open; };
    var n = { key: 0, made: 0, none: 0 }; LI.slots.forEach(function (x) { n[x.how]++; });
    box.appendChild(el("summary", "cursor:pointer;font-weight:600", "🔗 Link to my keys (" + n.key + " own key" + (n.key === 1 ? "" : "s") + " · " + n.made + " made · " + n.none + " nothing)"));
    box.appendChild(el("div", "opacity:.65;margin:3px 0", "What moves each part of the face. Tap one to pick another of this model's shape keys for it, a shape the game makes, or nothing." +
      (LI.preset ? " (This body's own face is set up already: linking anything makes it work like any other model.)" : "") +
      (LI.hidden ? " " + LI.hidden + " body key" + (LI.hidden === 1 ? " is" : "s are") + " left out of the list." : "")));
    var list = el("div", "max-height:34vh;overflow:auto;");
    LI.slots.forEach(function (x) {
      var row = el("div", "display:flex;align-items:center;gap:6px;margin:2px 0;padding:3px 5px;border-radius:8px;cursor:pointer;background:" + (linkEdit === x.slot ? "rgba(224,69,123,.25)" : "rgba(255,255,255,.04)") + ";");
      var kl = x.keys.map(function (k) { return esc(LVS.Women.label(r.root, k)); }).join(" + ");
      var src = x.how === "key" ? "🔑 " + kl + (x.dead ? " <span style='color:#ffcf7a'>⚠ moves nothing</span>" : "") : x.how === "made" ? "✋ made shape" + (x.inner ? " + 🔑 " + kl + " (teeth)" : "") : "<span style='color:#ffcf7a'>— nothing</span>";
      row.appendChild(el("span", "flex:0 0 46%;opacity:.85", esc(slotName(x.slot))));
      row.appendChild(el("span", "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", src + (x.link ? " <span style='opacity:.6'>(yours)</span>" : "")));
      var tb = button("▶", false, function (e) { e.stopPropagation(); P = trySlot(x.slot); LVS.Face.preview(P); });
      tb.title = "Try it"; tb.style.padding = "1px 6px"; row.appendChild(tb);
      row.onclick = function () { linkEdit = linkEdit === x.slot ? null : x.slot; render(); };
      list.appendChild(row);
      if (linkEdit === x.slot) list.appendChild(linkPicker(x, LI));
    });
    box.appendChild(list);
    if (LI.slots.some(function (x) { return x.link; })) box.appendChild(button("↺ All back to automatic", false, function () { if (!confirm("Forget every link you set for this model?")) return; linkEdit = null; LVS.Face.setLink(rig(), "*"); render(); }));
    return box;
  }
  function linkPicker(x, LI) {
    var r = rig(), wrap = el("div", "margin:2px 0 6px 10px;");
    var f = el("input", "width:100%;box-sizing:border-box;margin:2px 0;padding:4px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;");
    f.type = "search"; f.placeholder = "Find one of its keys…"; f.value = linkFind;
    var sel = el("select", "width:100%;box-sizing:border-box;background:#1d1a2b;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:3px;");
    sel.size = 7;
    var cur = x.link || "";
    function opt(v, t) { var o = el("option"); o.value = v; o.textContent = t; if (v === cur) o.selected = true; sel.appendChild(o); }
    function fill() {
      sel.innerHTML = "";
      opt("", "↺ Automatic" + (x.link ? "" : " (now)"));
      if (LI.canMake) opt("made", "✋ A shape the game makes");
      opt("none", "🚫 Nothing");
      var q = linkFind.toLowerCase();
      LI.keys.forEach(function (k) {
        var lb = LVS.Women.label(r.root, k);
        if (q && k.toLowerCase().indexOf(q) < 0 && String(lb).toLowerCase().indexOf(q) < 0) return;
        opt("k:" + k, "🔑 " + lb + (lb !== k ? " (" + k + ")" : "") + (LI.empty.indexOf(k) >= 0 ? " · moves nothing" : ""));
      });
    }
    f.oninput = function () { linkFind = f.value; fill(); };
    sel.onchange = function () {
      LVS.Face.setLink(r, x.slot, sel.value || null);
      P = trySlot(x.slot); LVS.Face.preview(P);
      toast(slotName(x.slot) + ": " + (sel.value === "made" ? "made shape" : sel.value === "none" ? "nothing" : sel.value ? sel.value.slice(2) : "automatic"));
      render();
    };
    fill();
    wrap.appendChild(f); wrap.appendChild(sel);
    return wrap;
  }
  /* 🔑 every shape key the model came with (all its meshes: face, eyes,
     teeth, tongue …), under its own name, on top of the sliders above */
  var keyFind = "", keysOpen = false, areaKey = null;
  function ownKeys() {
    var r = rig(), names = r ? LVS.Women.names(r.root) : [];
    var box = el("details", "margin:8px 0 4px;"); box.open = keysOpen; box.ontoggle = function () { keysOpen = box.open; if (box.open) fill(); };
    var on = Object.keys(P.keys || {}).length, info = el("div", "margin:3px 0;padding:4px 6px;border-radius:8px;background:rgba(255,255,255,.06);display:none");
    box.appendChild(el("summary", "cursor:pointer;font-weight:600", "🔑 This model's own shape keys (" + names.length + ")" + (on ? " · " + on + " set" : "")));
    var f = el("input", "width:100%;box-sizing:border-box;margin:4px 0;padding:5px 7px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;");
    f.type = "search"; f.placeholder = "Find a shape key…"; f.value = keyFind;
    var list = el("div", "max-height:30vh;overflow:auto;");
    f.oninput = function () { keyFind = f.value; fill(); };
    function area() {
      var A = areaKey ? LVS.Women.showArea(r, areaKey) : (LVS.Women.showArea(r, null), null);
      info.style.display = A ? "" : "none";
      if (A) info.textContent = "👁 " + LVS.Women.label(r.root, areaKey) + ": " + (A.verts ? A.verts.toLocaleString() + " points on " + A.meshes.join(", ") + " · moves up to " + A.mm + " mm (blue = a little, red = the most)" : "moves nothing");
    }
    function fill() {
      list.innerHTML = "";
      var q = keyFind.toLowerCase();
      names.forEach(function (n) {
        var lb = LVS.Women.label(r.root, n);
        if (q && n.toLowerCase().indexOf(q) < 0 && lb.toLowerCase().indexOf(q) < 0) return;
        var row = slider(String(lb).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }) + (lb !== n ? " ✎" : ""), (P.keys && P.keys[n]) || 0, 0, 1, 0.01, function (v) {
          var k = Object.assign({}, P.keys || {});
          if (v > 0.001) k[n] = v; else delete k[n];
          P.keys = k; LVS.Face.preview(P);
        });
        row.firstChild.title = lb !== n ? "its own name: " + n : n;
        // 👁 where it works, ✎ a name of your own (shown everywhere; saved work keeps working)
        var eye = button("👁", areaKey === n, function () { areaKey = areaKey === n ? null : n; area(); fill(); });
        var ren = button("✎", false, function () {
          var nn = prompt("New name for the shape key “" + lb + "” (its own name: " + n + "). Empty = its own name again:", lb);
          if (nn === null) return;
          var err = LVS.Women.rename(r.root, n, nn);
          if (err) { toast(err); return; }
          fill();
        });
        eye.title = "Show where it works"; ren.title = "Rename";
        eye.style.padding = ren.style.padding = "2px 6px";
        row.appendChild(eye); row.appendChild(ren);
        list.appendChild(row);
      });
      // keys of the file left out to save memory (js/05-character.js): greyed, nothing to move
      (r && LVS.Character.leftOutKeys ? LVS.Character.leftOutKeys(r.root) : []).forEach(function (n) {
        if (names.indexOf(n) >= 0 || (q && n.toLowerCase().indexOf(q) < 0)) return;
        var row = el("div", "opacity:.4;font-size:12px;margin:3px 0;", String(n).replace(/[&<>"]/g, "") + " <i>(not loaded: memory)</i>");
        row.title = "This shape key is in the model's file but was not loaded, to save memory on this device";
        list.appendChild(row);
      });
    }
    box.appendChild(f); box.appendChild(info); box.appendChild(list);
    area();
    if (keysOpen) fill();
    return box;
  }
  var pick = null, PICK_STEPS = ["Tap the middle of the character's RIGHT eye (on the screen's left)", "Now tap the middle of the LEFT eye (on the screen's right)",
    "Now tap the middle of the mouth, where the lips meet"];
  function startPick() {
    pick = { step: 0, pts: [] };
    LVS.Face.setPicker(function (x, y) {
      var r = rig(), p = r && LVS.Face.pick(r, x, y);
      if (!p) { toast("That missed the face. Tap on the face itself"); return; }
      pick.pts.push(p); pick.step++;
      if (pick.step < 3) { render(); return; }
      T.pts = { R: pick.pts[0], L: pick.pts[1], M: pick.pts[2] };
      // the sliders now start from the tapped places
      if (T.eyes) Object.keys(T.eyes).forEach(function (k) { delete T.eyes[k].dx; delete T.eyes[k].dy; });
      if (T.mouth) { delete T.mouth.dx; delete T.mouth.dy; }
      stopPick(); if (r) LVS.Face.rebuild(r, T); render();
      toast("Eyes and mouth placed. Fine-tune with the sliders, then Save");
    });
    render();
  }
  function stopPick() { pick = null; LVS.Face.setPicker(null); }
  function toast(t) { if (window.showToast) window.showToast(t, 1500); }

  /* 🎬 in the city it opens on a stage of its own, the camera on your face: nobody sees you, and you
     see only yourself (js/01d-studioplace.js) */
  var stage = null;
  function toggle(on) {
    var was = open;
    open = on === undefined ? !open : on;
    if (open && !was && st().appMode === "game" && LVS.StudioPlace && LVS.StudioPlace.stage) {
      stage = stage || LVS.StudioPlace.stage("face", { panel: function () { return panel; }, keep: ["face-studio"],
        cam: function (cam, pos, tgt, dt) { return LVS.Face.camera(cam, pos, tgt, dt); } });
      if (!stage.open()) { open = false; return; }                         // (or not now: in a car, the sea, a fight…)
    }
    if (open) {
      var F = face();
      T = clone(F && F.tune); saved = clone(T); P = blankPreview();
      if (!panel) { panel = el("div", CSS); panel.id = "face-studio"; document.body.appendChild(panel); }
      panel.style.display = "block";
      LVS.Face.preview(P);
      LVS.Face.closeUpMe(true);
      render();
    } else {
      stopPick();
      areaKey = null; if (rig()) LVS.Women.showArea(rig(), null);
      if (panel) panel.style.display = "none";
      LVS.Face.preview(null);
      LVS.Face.closeUpMe(false);
      if (stage) stage.close();                                          // back on your spot in the city
    }
    if (btn) btn.style.background = open ? "rgba(224,69,123,0.9)" : "rgba(27,30,39,0.85)";
  }
  function init() {
    // opened from the "🎛 Studios" menu (js/12-main.js), no button of its own
  }
  // a new character: start the studio over on its face
  var lastRig = null;
  function refresh() { if (open) { var F = face(); T = clone(F && F.tune); saved = clone(T); P = blankPreview(); LVS.Face.preview(P); LVS.Face.closeUpMe(true); render(); } }
  setInterval(function () { if (open && LVS.State.state && rig() !== lastRig) { lastRig = rig(); refresh(); } }, 600);
  return { init: init, toggle: toggle, refresh: refresh, isOpen: function () { return open; } };
})();
