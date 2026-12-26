// Red primero, copia guardada si no hay conexión. Todo lo que pasa por aquí con datos va cifrado.
const CACHE = 'goldan-1';
const BASE = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('goldan-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const clave = u.origin + u.pathname;
    // Las imágenes no cambian nunca de contenido: si están guardadas, valen.
    if (/\/i-[0-9a-f]+\.bin$/.test(u.pathname)) {
      const g = await c.match(clave);
      if (g) return g;
    }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) await c.put(clave, r.clone());
      return r;
    } catch (err) {
      const g = await c.match(clave);
      if (!g) throw err;
      const h = new Headers(g.headers);
      h.set('x-guardado', '1');
      return new Response(g.body, { status: g.status, headers: h });
    }
  })());
});
