const CACHE_NAME = "bricks-baked-bites-v2";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./clientes.html",
  "./clientes.css",
  "./clientes.js",
  "./cotizador.html",
  "./caja.html",
  "./inventario.html",
  "./manifest.json",
  "./assets/logo-bricks.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cachea uno por uno para que un archivo faltante no tumbe toda la instalación
      await Promise.all(
        CORE_ASSETS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "no-cache" });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch (err) {
            // Si algún asset opcional no existe aún, continúa sin bloquear el SW
          }
        })
      );
    })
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

  const requestUrl = new URL(event.request.url);

  // Dejar que peticiones a otros orígenes (como Google Apps Script) pasen directo
  if (requestUrl.origin !== self.location.origin) return;

  // Navegación entre páginas HTML: red primero con respaldo en caché
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedPage = await caches.match(event.request);
          return cachedPage || caches.match("./clientes.html") || caches.match("./index.html");
        })
    );
    return;
  }

  // Recursos estáticos (CSS, JS, imágenes): caché primero, luego red
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(event.request).then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === "basic"
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      });
    })
  );
});
