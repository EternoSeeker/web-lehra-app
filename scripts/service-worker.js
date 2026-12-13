// Keeps the whole app on the device, so it opens and plays with no connection.
// `build-service-worker.mjs` fills in the two constants and writes dist/sw.js.
const VERSION = '__VERSION__';
const FILES = __FILES__;

const PREFIX = 'lehra-baithak-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      // Check with the server, so a file whose name did not change is not left stale.
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'no-cache' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Other sites (the recorded tanpura) go to the network as usual.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const options = { ignoreSearch: true, ignoreVary: true };
      const kept =
        (await cache.match(request, options)) ??
        (request.mode === 'navigate' ? await cache.match('./', options) : undefined);
      return kept ?? fetch(request);
    }),
  );
});
