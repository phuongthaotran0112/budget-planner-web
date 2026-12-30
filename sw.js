const CACHE_NAME = "family-fund-pwa-v4";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./finance.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).then(async response => {
    const copy = response.clone();
    const cache = await caches.open(CACHE_NAME);
    await cache.put(event.request, copy);
    return response;
  }).catch(() => caches.match(event.request)));
});
