/* Offline/fast-reload cache for Leonida: Vice Sunset.
   - Game assets (models, textures, clips) and the pinned three.js CDN
     builds: served from the phone's cache instantly, refreshed in the
     background so a new deploy is picked up on the next visit.
   - Pages and scripts (html/js/css): network first, cache as fallback, so
     code updates are never stuck behind an old copy. */
var CACHE = "lvs-cache-v180";
// models and textures keep their own cache across updates (refreshed in the background), so a
// new version doesn't make a phone download every model again
var ASSETS = "lvs-assets-v1";
var CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)\//;

/* On install the page and the scripts and styles it names are kept at once, so the game also starts
   offline after the very first visit (before, they were kept only from the second visit on). */
function precache() {
  return fetch("./", { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
    if (!res.ok) return;
    return res.clone().text().then(function (html) {
      var urls = [], re = /(?:src|href)="([^"]+\.(?:js|css|webmanifest))"/g, m;
      while ((m = re.exec(html))) { var u = new URL(m[1], self.location.href); if (u.origin === self.location.origin) urls.push(u.href); }
      return caches.open(CACHE).then(function (c) {
        return Promise.all([c.put("./", res)].concat(urls.map(function (u) {
          return fetch(u, { cache: "no-cache" }).then(function (r) { if (r.ok) return c.put(u, r); });
        })));
      });
    });
  }).catch(function () {});
}
self.addEventListener("install", function (e) { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("lvs-cache-") === 0 && k !== CACHE || k.indexOf("lvs-assets-") === 0 && k !== ASSETS; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function put(req, res, name) {
  if (res && (res.ok || res.type === "opaque")) {
    var copy = res.clone();
    caches.open(name || CACHE).then(function (c) { c.put(req, copy); });
  }
  return res;
}

/* ⚡ 🧩 Your model (src/own-model.js) runs fastest on all the CPU's cores, which needs the
   page to be "cross-origin isolated". Only for players who chose it (the page tells us),
   the game's own pages get the two headers that do it, from the next start. "credentialless"
   keeps other sites' files working (they are just fetched without cookies). */
var coi = null;
function coiOn() {
  if (coi !== null) return Promise.resolve(coi);
  return caches.open("lvs-flags").then(function (c) { return c.match("coi"); }).then(function (r) { coi = !!r; return coi; }, function () { return false; });
}
self.addEventListener("message", function (e) {
  if (!e.data || !("lvsCoi" in e.data)) return;
  coi = !!e.data.lvsCoi;
  var port = e.ports && e.ports[0];
  e.waitUntil(caches.open("lvs-flags").then(function (c) { return coi ? c.put("coi", new Response("1")) : c.delete("coi"); })
    .then(function () { if (port) port.postMessage("ok"); }, function () { if (port) port.postMessage("no"); }));
});
function isolate(res) {
  if (!res || res.type === "opaque" || res.type === "opaqueredirect" || !res.ok) return res;
  var h = new Headers(res.headers);
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  h.set("Cross-Origin-Embedder-Policy", "credentialless");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  if (CDN.test(req.url)) {
    // versioned library builds never change: cache first
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { return put(req, res); });
    }));
  } else if (sameOrigin && url.pathname.indexOf("/assets/") >= 0) {
    // stale-while-revalidate
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { return put(req, res, ASSETS); });
      if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
      return net;
    }));
  } else if (sameOrigin) {
    // "no-cache": always ask the server (a cheap check when nothing changed), never
    // the browser's own 10-minute copy, so every file comes from the same deploy
    var fresh = req.mode === "navigate" ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(req, { cache: "no-cache" });
    var page = fresh.then(function (res) { return put(req, res); })
      .catch(function () { return caches.match(req, { ignoreVary: true }); });      // (a script kept on install was asked for without the "Origin" a page sends)
    // the page and the game's own workers (the voices' worker): Chrome won't start a worker without the same headers
    var top = req.mode === "navigate" || req.destination === "worker" || req.destination === "sharedworker";
    e.respondWith(!top ? page : page.then(function (res) { return coiOn().then(function (on) { return on ? isolate(res) : res; }); }));
  }
});
