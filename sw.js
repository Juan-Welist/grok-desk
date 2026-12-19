/* Swarm Desk shell worker v5. Network-first for shell so updates appear immediately; never cache R2 data. */
const CACHE = "grok-desk-shell-v5";
const SHELL = [
  "./",
  "./index.html",
  "./css/app.css?v=5",
  "./js/data.js?v=5",
  "./js/odometer.js?v=5",
  "./js/chart.js?v=5",
  "./js/screens.js?v=5",
  "./js/app.js?v=5",
  "./manifest.json",
  "./apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

function isDataRequest(url) {
  const u = new URL(url);
  if (u.hostname.endsWith("r2.dev") || u.hostname.includes("r2.cloudflarestorage.com")) return true;
  if (u.pathname.includes("/d/")) return true;
  const base = u.pathname.split("/").pop() || "";
  if (/^(state|chart|activity|orders|account|bots|settings|coins)\.json$/.test(base)) return true;
  if (base === "screen.jpg") return true;
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (isDataRequest(event.request.url)) {
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }
  // Network-first for shell HTML/CSS/JS so updates show up immediately on reload
  event.respondWith(
    fetch(event.request, { cache: "no-cache" })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
