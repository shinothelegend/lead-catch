/** Catchy service worker: caches the app shell for offline use. Never caches API or AI calls. */
const CACHE_NAME = "catchy-v1";
const APP_SHELL = [
  "./", "./index.html", "./style.css", "./app.js", "./features.js", "./db.js", "./i18n.js", "./manifest.json",
  "./assets/brand/catchy-wordmark.webp", "./assets/brand/catchy-mark.webp", "./assets/anim/saqr-catch-strip.webp",
  "./assets/icons/tab-scan.png", "./assets/icons/tab-leads.png", "./assets/icons/tab-card.png", "./assets/icons/tab-settings.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Never cache non-GET, our API, Gemini, Google sign-in or the contest wall.
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  // Network first so new deploys show up; cached shell when offline.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match("./index.html")))
  );
});
