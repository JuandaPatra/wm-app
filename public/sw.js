// Service worker: cache app shell (offline) + penerima Share Target (Android).
const SHELL = 'wm-shell-v1';
const SHARED = 'shared-files';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['./', './manifest.webmanifest']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== SHARED).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Foto yang dibagikan dari galeri ke PWA ini.
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith(handleShare(req));
    return;
  }

  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // Stale-while-revalidate untuk file milik app sendiri.
  event.respondWith(
    caches.open(SHELL).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (hit) return hit;
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') return (await cache.match('./')) || Response.error();
      return Response.error();
    })
  );
});

async function handleShare(req) {
  try {
    const form = await req.formData();
    const files = form.getAll('photos').filter((f) => f && f.size);
    const cache = await caches.open(SHARED);
    for (const k of await cache.keys()) await cache.delete(k);
    let i = 0;
    for (const f of files.slice(0, 4)) {
      const key = new Request(new URL(`shared/${i++}?n=${encodeURIComponent(f.name || 'foto.jpg')}`, self.registration.scope).href);
      await cache.put(key, new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }));
    }
  } catch (e) {
    // Abaikan: halaman akan terbuka tanpa foto.
  }
  return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
}
