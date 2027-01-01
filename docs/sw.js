// Guarda el juego en el móvil para que funcione sin conexión. Cada versión nueva sustituye a la anterior.
const CAJA = 'bobo-0024e6edb24c';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-recortable.png'];

self.addEventListener('install', (e) => {
  // «reload»: que venga del servidor. Si no, podría guardar como nueva la copia vieja del navegador.
  const frescos = ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }));
  e.waitUntil(caches.open(CAJA).then((c) => c.addAll(frescos)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('bobo-') && k !== CAJA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
