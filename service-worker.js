// Keeps the app itself available offline. Forecasts are saved by js/storage.js, not here, so API
// responses (whose addresses contain the key) never land in this cache.
const CACHE = "weatherly360-v2";
const SHELL = [
  "./",
  "manifest.json",
  "styles/app.css",
  "js/main.js",
  "js/api.js",
  "js/forecastAggregator.js",
  "js/geolocation.js",
  "js/sampler.js",
  "js/state.js",
  "js/storage.js",
  "js/units.js",
  "js/scene/glass.js",
  "js/scene/shaders.js",
  "js/scene/sky.js",
  "js/ui/dom.js",
  "js/ui/icons.js",
  "js/ui/reading.js",
  "js/ui/search.js",
  "js/ui/status.js",
  "js/ui/timeline.js",
  "js/ui/unitToggle.js",
  "assets/favicon.svg",
  "assets/icon-192.png",
  "assets/fonts/radio-canada-big-latin.woff2",
  "assets/fonts/radio-canada-big-latin-ext.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // config.js is generated and may not exist yet, so a miss there mustn't block the install.
      .then((cache) => Promise.all([cache.addAll(SHELL), cache.add("config.js").catch(() => {})]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Network first, so a new deploy shows up on the next visit; the cache is only for when that fails.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/demo-api/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./");
        return Response.error();
      })
  );
});
