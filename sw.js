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


(() => {
  const btn = document.querySelector('.floating-cart');
  if (!btn) return;

  const badge = btn.querySelector('.cart-badge');
  let idleTimer = null;
  let bumpTimer = null;
  let lastCount = 0;
  const IDLE_MS = 1200;

  const showDuringScroll = () => {
    btn.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!btn.matches(':hover') && document.activeElement !== btn) {
        btn.classList.add('is-idle');
      }
    }, IDLE_MS);
  };

  window.syncFloatingCartCount = (count) => {
    const qty = Math.max(0, Number(count) || 0);
    const increased = qty > lastCount;
    lastCount = qty;

    btn.dataset.count = String(qty);
    btn.classList.toggle('has-items', qty > 0);
    btn.setAttribute(
      'aria-label',
      qty === 1
        ? 'Abrir carrito de compras, 1 artículo seleccionado'
        : `Abrir carrito de compras, ${qty} artículos seleccionados`
    );

    if (badge) {
      badge.textContent = qty > 99 ? '99+' : String(qty);
    }

    if (qty > 0) {
      showDuringScroll();
      if (increased) {
        btn.classList.remove('is-bump');
        void btn.offsetWidth; // reinicia animación pop
        btn.classList.add('is-bump');
        clearTimeout(bumpTimer);
        bumpTimer = setTimeout(() => btn.classList.remove('is-bump'), 240);
      }
    }
  };

  btn.classList.add('is-idle');
  window.addEventListener('scroll', showDuringScroll, { passive: true });
  window.addEventListener('touchmove', showDuringScroll, { passive: true });
  window.addEventListener('wheel', showDuringScroll, { passive: true });
})();
