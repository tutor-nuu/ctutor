// Static assets only. A share link must never be used as a cache key.
const prefix = 'ctutor-shell-' + new URL(self.registration.scope).pathname + '-';
const cacheName = prefix + '20261218-4';
const files = [
  'index.html',
  'style.css',
  'family.css',
  'app.js',
  'integrity.js',
  'family.js',
  'pilot.js',
  'vendor/hanzi-writer.min.js',
  'vendor/lz-string.js',
  'assets/garden.webp',
  'assets/study.webp',
  'assets/tree.svg',
  ...Array.from('木本早安你好', (c) => 'strokes/' + c + '.json'),
  ...['otter', 'gecko'].flatMap((a) =>
    ['', '-wave', '-rest', '-look', '-low', '-concern', '-stretch', '-curl'].map(
      (p) => 'assets/companion-' + a + p + '.webp',
    ),
  ),
];
const assets = new Set(files.map((f) => new URL(f, self.registration.scope).href));
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })))),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const main = new URL('index.html', self.registration.scope);
  const page =
    req.mode === 'navigate' &&
    [main.pathname, new URL(self.registration.scope).pathname].includes(url.pathname);
  if (!page && !assets.has(url.href)) return;
  const key = page ? main.href : url.href;
  event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(key)) || fetch(key)));
});
