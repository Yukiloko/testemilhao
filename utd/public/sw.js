// UTD service worker: makes the installed app open without internet.
// - Pages: network first, falling back to the cached copy (so new deploys show up when online).
// - Static assets (/_next/static, icons): cache first; their file names change on every build.
const VERSION = "utd-v3";
const SHELL = ["/", "/habitos/", "/habitos/novo/", "/habitos/detalhe/", "/habitos/editar/", "/tarefas/", "/tarefas/lista/", "/tarefas/editar/", "/agenda/", "/agenda/evento/", "/ajustes/", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        // Detail pages are one file with ?id=…, so match without the query string.
        const hit = (await caches.match(request)) || (await caches.match(request, { ignoreSearch: true }));
        if (hit) return hit;
        if (request.mode === "navigate") return (await caches.match("/")) || Response.error();
        return Response.error();
      }),
  );
});
