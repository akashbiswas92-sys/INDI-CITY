/* 📋 Why did the game start again? The plain-words verdict, the memory trend and the last
   things that happened before, for the error log's restart entry (src/errlog.js).
   Pure functions, no page needed (tests/restart.test.cjs).

   What it is told (any of it may be missing):
   - crash:   the Android app's note after Android closed or crashed the game's page while the
              app went on: {time, crashed, priority, foreground, pageAgeS, webview, memory, trail}
   - restart: the Android app's note at its start about how its last run ended:
              {time, exits: [{t, process, reason, status, importance, pssMb, rssMb, description}], trail}
   - prev:    the game's own last heartbeat {at, doing, mem, mode, hidden, closed, glLost, lastErr}
   - trail:   the game's own steps of the last session [{t, e, m}] ("memory" steps carry numbers)
   - inApp:   true inside the Android app */

const NORMAL = { USER_REQUESTED: 1, USER_STOPPED: 1, PACKAGE_UPDATED: 1, PERMISSION_CHANGE: 1, EXIT_SELF: 1, PACKAGE_STATE_CHANGE: 1 };

function n(x) { return typeof x === "number" ? x : +x; }
function ok(x) { return typeof x === "number" ? isFinite(x) : x !== null && x !== undefined && x !== "" && isFinite(+x); }
export function mbText(mb) { mb = n(mb) || 0; return mb >= 1024 ? (mb / 1024).toFixed(1) + " GB" : Math.round(mb) + " MB"; }
function list(a) { return Array.isArray(a) ? a.filter((x) => x && typeof x === "object") : []; }

/* the app's and the game's steps together, oldest first. When the game's own steps are there,
   the copies the game gave the app ("game: …") are left out. */
export function merged(appTrail, gameTrail) {
  const g = list(gameTrail), a = list(appTrail).filter((x) => !(g.length && /^game: /.test(String(x.e))));
  return a.concat(g).filter((x) => ok(x.t)).sort((x, y) => n(x.t) - n(y.t));
}

/* "free memory 1.9 GB → 0.6 GB → 0.3 GB; WebGL textures 410 → 620": a few points of the last
   readings (the end always among them) */
function points(vals, k) {
  if (vals.length <= k) return vals;
  const out = [];
  for (let i = 0; i < k; i++) out.push(vals[Math.round(i * (vals.length - 1) / (k - 1))]);
  return out;
}
function series(samples, key) { return samples.map((s) => s.m[key]).filter(ok).map(n); }
function arrow(vals, fmt) {
  const p = points(vals, 4).map(fmt), out = [];
  p.forEach((v) => { if (out[out.length - 1] !== v) out.push(v); });
  return out.join(" → ");
}
export function trend(steps, since) {
  const s = list(steps).filter((x) => x.e === "memory" && x.m && typeof x.m === "object" && (!since || n(x.t) >= since)).slice(-12);
  const parts = [], free = series(s, "availMb");
  if (free.length) parts.push("free memory " + arrow(free, mbText));
  const appMb = series(s, "appMb");
  if (appMb.length) parts.push("the app " + arrow(appMb, mbText));
  const tex = series(s, "tex"), geo = series(s, "geo"), tri = series(s, "tri");
  if (tex.length) parts.push("WebGL textures " + arrow(tex, String));
  if (geo.length) parts.push("geometries " + arrow(geo, String));
  if (tri.length) parts.push("triangles drawn " + arrow(tri, (v) => v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? Math.round(v / 1e3) + "k" : String(v)));
  const js = series(s, "jsMb");
  if (js.length) parts.push("JS heap " + arrow(js, mbText));
  return parts.join("; ");
}
// the last reading of a number, and the first of the readings before it
function lastOf(steps, key) { const v = series(list(steps).filter((x) => x.e === "memory" && x.m), key); return v.length ? v[v.length - 1] : null; }
function growth(steps, key) {
  const v = series(list(steps).filter((x) => x.e === "memory" && x.m).slice(-12), key);
  return v.length >= 2 ? { from: v[0], to: v[v.length - 1] } : null;
}

function ago(ms) {
  if (!(ms >= 0)) return "";
  const s = Math.round(ms / 1000), m = Math.floor(s / 60);
  return "-" + m + ":" + String(s % 60).padStart(2, "0");
}
export function lastSteps(steps, end, max) {
  const out = list(steps).filter((x) => x.e && x.e !== "memory").slice(-(max || 15));
  return out.map((x) => "  " + (end ? ago(end - n(x.t)).padStart(6) + "  " : "") + String(x.e).replace(/^game: /, "").slice(0, 160));
}

// the exit Android recorded that says most: the app's own main process first, newest first
function mainExit(exits) {
  const e = list(exits).slice().sort((a, b) => n(b.t) - n(a.t));
  return e.filter((x) => x.process && x.process.indexOf(":") < 0)[0] || e[0] || null;
}
function where(importance) {
  const i = n(importance);
  if (!ok(importance) || i <= 0) return "";
  return i <= 200 ? " while it was on screen" : i >= 300 ? " while it was in the background" : "";
}
export function exitWords(x) {
  if (!x) return null;
  const d = String(x.description || ""), w = where(x.importance);
  switch (x.reason) {
    case "LOW_MEMORY": return { bad: true, mem: true, text: "Android closed the whole app to free memory" + w };
    case "SIGNALED": return n(x.status) === 9
      ? { bad: true, mem: true, text: "Android stopped the whole app" + w + " (signal 9: Android's memory killer, usually to free memory)" }
      : { bad: true, text: "The app was stopped by signal " + x.status + w };
    case "CRASH": return { bad: true, text: "The app crashed (an error in its Java part)" + (d ? ": " + d : "") };
    case "CRASH_NATIVE": return { bad: true, text: "The app crashed in its native part (its model engine or the WebView)" + (d ? ": " + d : "") };
    case "ANR": return { bad: true, text: "The app froze (\"not responding\"), so Android closed it" + (d ? ": " + d : "") };
    case "EXCESSIVE_RESOURCE_USAGE": return { bad: true, mem: true, text: "Android closed the app for using too much memory or CPU" + w + (d ? " (" + d + ")" : "") };
    case "FREEZER": return { bad: true, text: "Android froze the app in the background and then closed it" };
    case "DEPENDENCY_DIED": return { bad: true, text: "Something the app depends on (such as the WebView) stopped, so Android closed the app too" + (d ? " (" + d + ")" : "") };
    case "INITIALIZATION_FAILURE": return { bad: true, text: "The app could not start" + (d ? " (" + d + ")" : "") };
    case "USER_REQUESTED": return { text: "The app was stopped on request (Force stop in Settings, or cleared)" };
    case "USER_STOPPED": return { text: "The app was stopped (Force stop)" };
    case "PACKAGE_UPDATED": return { text: "The app was updated" };
    case "PERMISSION_CHANGE": return { text: "A permission of the app was changed, so Android restarted it" };
    case "EXIT_SELF": return { text: "The app closed itself" };
    case "OTHER":
      if (/remove task/i.test(d)) return { text: "The app was swiped away from the recent apps" };
      if (/cached|empty|lmk|memory|kill/i.test(d)) return { bad: true, mem: true, text: "Android closed the app" + w + " (" + d + ")" };
      return { bad: !!w && w.indexOf("on screen") >= 0, text: "Android closed the app" + w + (d ? " (" + d + ")" : "") };
    default: return { bad: false, text: "The app ended (" + (x.reason || "reason unknown") + (d ? ": " + d : "") + ")" };
  }
}

// the facts about memory at the end, in words: "the phone had 290 MB free (its limit is 250 MB)"
// When it still had plenty above Android's limit, Android judged the phone under memory pressure
// (its low-memory killer watches how hard the phone is working to find memory, not only "free"),
// and the app's own memory says who held it: the game's 3D (the WebView draws it in the app's
// process) is the app's PSS without its native heap (where the model lives).
function lastPss(m, steps) {
  if (m && ok(m.pssMb) && n(m.pssMb) > 0) return m;
  const s = list(steps).filter((x) => x.e === "memory" && x.m && ok(x.m.pssMb) && n(x.m.pssMb) > 0);
  return s.length ? s[s.length - 1].m : null;
}
function memFacts(m, steps) {
  const out = [];
  if (m && ok(m.availMb)) out.push("the phone had " + mbText(m.availMb) + " free" + (ok(m.lowMb) && n(m.lowMb) > 0 ? " (its limit is " + mbText(m.lowMb) + ")" : ""));
  if (m && ok(m.availMb) && ok(m.lowMb) && n(m.lowMb) > 0 && n(m.availMb) - n(m.lowMb) >= 300) out.push("still Android judged the phone to be under memory pressure (it closes apps before free memory reaches its limit)");
  if (m && m.model) out.push("the model was using " + mbText((n(m.kvMb) || 0) + (n(m.workMb) || 0)));
  const p = lastPss(m, steps);
  if (p) {
    const g3 = ok(p.game3dMb) ? n(p.game3dMb) : Math.max(0, n(p.pssMb) - (n(p.nativeMb) || 0));
    if (g3 > 0) out.push("the game's 3D used about " + mbText(g3) + " (the app held " + mbText(p.pssMb) + " in all" + (ok(p.budgetMb) && n(p.budgetMb) > 0 ? ", its budget is " + mbText(p.budgetMb) : "") + ")");
  }
  const tex = growth(steps, "tex");
  if (tex && tex.to > tex.from * 1.2 && tex.to - tex.from >= 20) out.push("the game's 3D was growing (" + tex.from + " → " + tex.to + " textures)");
  else { const t = lastOf(steps, "tex"); if (t !== null) out.push("the game's 3D held " + t + " textures"); }
  return out;
}
function tryWords(m, steps, inApp) {
  const t = [];
  if (m && m.model) t.push("let go of your model when you're not chatting (🧩), or choose a smaller one");
  const tex = growth(steps, "tex"), p = lastPss(m, steps);
  if ((tex && tex.to > tex.from * 1.2) || (p && n(p.pssMb) - (n(p.nativeMb) || 0) > 2048)) t.push("load fewer 3D characters and outfits at once, close studios you aren't using" + (inApp ? ", and keep 📱 Memory saver on (🎛 Studios)" : ""));
  t.push(inApp ? "close other apps you aren't using" : "close other tabs and apps");
  return "Try: " + t.join("; ") + ".";
}
function sentence(a) { return a.length ? a.slice(0, -1).join(", ") + (a.length > 1 ? " and " : "") + a[a.length - 1] : ""; }

/* the whole entry: {kind: "crash" | "closed" | "info", verdict, text}, or null when the last
   session simply ended */
export function explain(ev) {
  ev = ev || {};
  const crash = ev.crash && typeof ev.crash === "object" ? ev.crash : null;
  const restart = ev.restart && typeof ev.restart === "object" ? ev.restart : null;
  const prev = ev.prev && typeof ev.prev === "object" ? ev.prev : null;
  const gameTrail = list(ev.trail), inApp = !!ev.inApp;
  const exit = restart ? mainExit(restart.exits) : null, ew = exitWords(exit);
  const appTrail = crash ? list(crash.trail) : restart ? list(restart.trail) : [];
  const steps = merged(appTrail, gameTrail);
  const end = (crash && n(crash.time)) || (exit && n(exit.t)) || (steps.length ? n(steps[steps.length - 1].t) : 0);
  const lastMem = (crash && crash.memory) || (() => { const s = steps.filter((x) => x.e === "memory" && x.m && ok(x.m.availMb)); return s.length ? s[s.length - 1].m : null; })();
  const unclean = prev && !prev.closed;
  let kind, verdict;

  if (crash) {
    kind = "crash";
    if (crash.crashed) {
      verdict = "The game's page crashed: the WebView (the part of Android that draws the game) hit an error of its own, it did not run out of memory" +
        (crash.webview ? " (WebView " + crash.webview + ")" : "") + ". Try: update \"Android System WebView\" and Chrome in the Play Store.";
    } else {
      const f = memFacts(lastMem, steps);
      verdict = "Android closed the game to free memory" + (crash.foreground === false ? " while it was in the background" : crash.foreground ? " while you were playing" : "") +
        (f.length ? ": " + sentence(f) : "") + ". " + tryWords(lastMem, steps, true);
    }
  } else if (ew && (ew.bad || unclean)) {
    const bg = (ok(exit.importance) && n(exit.importance) >= 300) || !!(prev && prev.hidden);
    kind = ew.bad && !(ew.mem && bg) ? "crash" : "closed";
    const f = ew.mem ? memFacts(lastMem, steps) : [];
    if (ew.mem && ok(exit.pssMb) && n(exit.pssMb) > 0) f.push("the app itself held " + mbText(exit.pssMb));
    verdict = ew.text + (f.length ? ": " + sentence(f) : "") + "." + (ew.mem ? " " + tryWords(lastMem, steps, true) : "");
  } else if (unclean) {
    kind = prev.hidden ? "closed" : "crash";
    if (prev.glLost) verdict = "The phone's graphics dropped the game's 3D (\"WebGL context lost\"), usually because the graphics memory was full. Try: lower the graphics quality, or load fewer 3D characters and outfits at once.";
    else if (prev.hidden) verdict = "The game was closed while in the background (Android frees the memory of apps you aren't using).";
    else verdict = "The game stopped unexpectedly (" + (inApp ? "its page crashed" : "Chrome's \"Aw, Snap!\"") + ", or the phone ran out of memory)" +
      (prev.lastErr ? "; the last error before was: " + String(prev.lastErr).slice(0, 200) : "") + ".";
  } else if (ew) {
    kind = "info";
    verdict = "Last time: " + ew.text + ".";
  } else return null;

  const lines = [verdict, ""];
  if (crash) {
    lines.push("What happened: the game's page (its own process) " + (crash.crashed ? "crashed" : "was closed by Android") +
      (ok(crash.priority) && n(crash.priority) >= 0 ? ", its priority then " + crash.priority + " (" + ({ 0: "waived", 1: "visible", 2: "important" }[n(crash.priority)] || "?") + ")" : "") +
      (ok(crash.pageAgeS) && n(crash.pageAgeS) >= 0 ? ", " + Math.round(n(crash.pageAgeS) / 60) + " min after it started" : "") +
      "; the app itself kept running and opened the game again" + (crash.time ? " at " + new Date(n(crash.time)).toLocaleString() : "") + ".");
  }
  if (exit) {
    lines.push("Android recorded: " + exit.reason + (exit.process ? " of " + exit.process : "") + (ok(exit.status) ? ", status " + exit.status : "") +
      (ok(exit.importance) ? ", importance " + exit.importance : "") + (n(exit.pssMb) > 0 ? ", it held " + mbText(exit.pssMb) + " (PSS), " + mbText(exit.rssMb) + " (RSS)" : "") +
      (exit.description ? ", \"" + exit.description + "\"" : "") + (exit.t ? ", at " + new Date(n(exit.t)).toLocaleString() : "") + ".");
    list(restart.exits).filter((x) => x !== exit).forEach((x) => lines.push("  also: " + x.reason + (x.process ? " of " + x.process : "") + (x.description ? " (" + x.description + ")" : "") + (x.t ? " at " + new Date(n(x.t)).toLocaleString() : "")));
  }
  if (prev && prev.glLost && crash) lines.push("Before that the phone's graphics had dropped the game's 3D (WebGL context lost).");
  if (prev) lines.push("The game was last seen " + prev.at + (prev.mode ? " (" + prev.mode + ")" : "") + (prev.hidden ? ", in the background" : "") + ", doing: " + (prev.doing || "nothing special") + ".");
  if (prev && prev.mem) lines.push("Its memory then: " + prev.mem + ".");
  const tr = trend(steps, end ? end - 10 * 60000 : 0);
  if (tr) lines.push("Memory in the last minutes: " + tr + ".");
  const last = lastSteps(steps, end, 15);
  if (last.length) lines.push("Last things before it happened:", ...last);
  return { kind, verdict, text: lines.join("\n") };
}
