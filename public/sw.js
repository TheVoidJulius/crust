/* Crust's service worker: lets the app open, and shows what it last loaded, without a connection.
 *
 * - The page itself: from the network, or the saved copy when offline.
 * - The app's own files (their names change with every build): saved once, then read from the cache.
 * - Codeforces API answers: from the network, or the last saved answer when offline.
 * - Fonts and the Python runtime: saved once, then read from the cache.
 */
const VERSION = "v1";
const PAGE = `crust-page-${VERSION}`;
const FILES = `crust-files-${VERSION}`;
const API = `crust-api-${VERSION}`;
const KEEP = { [FILES]: 120, [API]: 60 };

/** How a request is handled, or null to leave it alone. */
function routeFor(url, origin, mode) {
  const u = new URL(url);
  if (u.origin === origin) return mode === "navigate" || u.pathname.endsWith("/") || u.pathname.endsWith("/index.html") ? "page" : "files";
  if (u.host === "codeforces.com" && u.pathname.startsWith("/api/")) return "api";
  if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") return "files";
  if (u.host === "cdn.jsdelivr.net" && u.pathname.startsWith("/pyodide/")) return "files";
  return null;
}
self.crustRouteFor = routeFor;

async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP[name]))) await cache.delete(k);
}

async function networkFirst(name, request, key = request) {
  const cache = await caches.open(name);
  try {
    const res = await fetch(request);
    if (res.ok) {
      await cache.delete(key);
      await cache.put(key, res.clone());
      if (KEEP[name]) void trim(name);
    }
    return res;
  } catch (err) {
    const saved = await cache.match(key);
    if (saved) return saved;
    throw err;
  }
}

async function cacheFirst(name, request) {
  const cache = await caches.open(name);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok || res.type === "opaque") {
    await cache.put(request, res.clone());
    void trim(name);
  }
  return res;
}

if (typeof self.addEventListener === "function") {
  self.addEventListener("install", (event) => {
    event.waitUntil(caches.open(PAGE).then((c) => c.add(new Request(self.registration.scope))).then(() => self.skipWaiting()));
  });

  self.addEventListener("activate", (event) => {
    const current = [PAGE, FILES, API];
    event.waitUntil(
      caches
        .keys()
        .then((names) => Promise.all(names.filter((n) => n.startsWith("crust-") && !current.includes(n)).map((n) => caches.delete(n))))
        .then(() => self.clients.claim()),
    );
  });

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const route = routeFor(request.url, self.location.origin, request.mode);
    if (route === "page") event.respondWith(networkFirst(PAGE, request, self.registration.scope));
    else if (route === "files") event.respondWith(cacheFirst(FILES, request));
    else if (route === "api") event.respondWith(networkFirst(API, request));
  });
}
