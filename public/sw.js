// Service worker — Dodô Transportes
// Estratégia: network-first para páginas/APIs (dados sempre frescos),
// cache-first para assets estáticos (JS/CSS/imagens com hash no nome).

const CACHE = "dodo-v2";
const STATIC_EXT = /\.(js|css|png|jpg|jpeg|webp|svg|woff2?)$/;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Nunca intercepta chamadas de API (autenticação e dados privados)
  if (url.pathname.startsWith("/api/")) return;

  // Navegações: network-first com fallback para a raiz em cache (modo offline)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/"))
    );
    return;
  }

  // Assets estáticos: cache-first
  if (STATIC_EXT.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          })
      )
    );
  }
});