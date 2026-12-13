// Keeps the whole app on the device, so it opens and plays with no connection.
// `build-service-worker.mjs` fills in FILES and writes dist/sw.js.

/** Every file of the app, with a hash of its contents. */
const FILES = __FILES__;

const CACHE = 'lehra-baithak';
const SCOPE = self.registration.scope;

// Each file is kept under its hash, so a deploy downloads only what changed.
const keyFor = (file) => new URL(`${file}?v=${FILES[file]}`, SCOPE).href;
const wanted = () => Object.keys(FILES).map(keyFor);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        wanted().map(async (key) => {
          // `no-cache`: check with the server rather than trust an older copy.
          if (!(await cache.match(key, { ignoreVary: true }))) await cache.add(new Request(key, { cache: 'no-cache' }));
        }),
      ),
    ),
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set(wanted());
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        const old = (await cache.keys()).filter((request) => !keep.has(request.url));
        await Promise.all(old.map((request) => cache.delete(request)));
      })
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(SCOPE)) return;
  let file = url.pathname.slice(new URL(SCOPE).pathname.length) || './';
  // Any other page address, such as a shared link's, is the app.
  if (!Object.hasOwn(FILES, file)) {
    if (request.mode !== 'navigate') return;
    file = './';
  }
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(keyFor(file), { ignoreVary: true })) ?? fetch(request)),
  );
});
