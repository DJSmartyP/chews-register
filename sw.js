const prefix = 'chews-register:' + self.registration.scope + ':';
const version = prefix + 'v25';
const shell = [
  './index.html', './styles.css', './app.js', './model.mjs', './backup.mjs', './owner.mjs', './practice.mjs', './icons.mjs',
  './firebase-config.mjs', './cloud-api.mjs', './cloud-backup.mjs',
  './manifest.webmanifest', './assets/chews-lockup.webp', './assets/golden-retriever.png',
  './assets/register-clipboard.png', './assets/course-bronze.png', './assets/course-silver.png', './assets/course-gold.png',
  './assets/backup-archive.png', './assets/course-mixed.png', './assets/course-other.png',
  './assets/icon-192.png', './assets/icon-512.png'
];
const files = new Set(shell.map(file => new URL(file, self.registration.scope).href));
const home = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(shell.map(file => new Request(file, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== version).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const appNavigation = event.request.mode === 'navigate' &&
    (url.origin + url.pathname === self.registration.scope || url.origin + url.pathname === home);
  const address = appNavigation ? home : url.href;
  if (!files.has(address)) return;
  event.respondWith(caches.open(version).then(async cache => (await cache.match(address)) || fetch(event.request)));
});
