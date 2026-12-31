// The app without a network: a certificate can be checked in a cellar, and a class that loses its line stays on the screen.
// The files of the app are fetched once. Answers of the server are never kept here.
const VERSION = 'sabbura-%VERSION%';
const FILES = '%FILES%';
/** The wall charts are large. Each of them is kept after somebody has seen it. */
const CHARTS = 'sabbura-charts';

self.addEventListener('install', (e) => {
  const fresh = (f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' });
  e.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(FILES.map(fresh)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  const old = (name) => name.startsWith('sabbura-') && name !== VERSION && name !== CHARTS;
  e.waitUntil(
    caches
      .keys()
      .then((all) => Promise.all(all.filter(old).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

async function chart(request) {
  const cache = await caches.open(CHARTS);
  const hit = await cache.match(request);
  const news = fetch(request).then((answer) => {
    if (answer.ok) void cache.put(request, answer.clone());
    return answer;
  });
  if (!hit) return news;
  news.catch(() => {});
  return hit;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  const kept = (what) => caches.match(what, { ignoreSearch: true, ignoreVary: true });
  if (e.request.mode === 'navigate') {
    // Every address is the same page. The newest one if the network is quick, the kept one if it is not.
    const shell = () => kept(self.registration.scope);
    e.respondWith(
      fetch(e.request, { signal: AbortSignal.timeout(2500) })
        .then((answer) => (answer.ok ? answer : shell().then((page) => page ?? answer)))
        .catch(() => shell().then((page) => page ?? Response.error())),
    );
    return;
  }
  e.respondWith(url.pathname.startsWith('/charts/') ? chart(e.request) : kept(e.request).then((hit) => hit ?? fetch(e.request)));
});
