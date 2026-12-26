const CACHE_NAME = "libreta-clientas-v5";
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./reservar.html",
  "./cotizador.html",
  "./styles.css",
  "./data.js",
  "./app.js",
  "./manifest.json",
  "./assets/studio-avatar.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/frances-almendra.jpg",
  "./assets/glitter-lunares.jpg",
  "./assets/vino-lunares.jpg",
  "./assets/baby-boomer-negro.jpg",
  "./assets/chocolate-nude.jpg",
  "./assets/frances-cuadrado.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }

  const isCodeAsset =
    event.request.mode === "navigate" ||
    /\.(html|css|js|json)(\?.*)?$/i.test(url.pathname);

  if (isCodeAsset) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      });
    })
  );
});
