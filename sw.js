/* Service Worker – Gärtnerplatz Inspizienz PWA
   v5: Cross-origin libraries (e.g. jsPDF from cdnjs) are deliberately NOT
   intercepted. The previous fallback could return index.html instead of JS,
   which prevented PDF generation on iOS.
*/
const CACHE_NAME = 'gaertnerplatz-inspizienz-v11';
const APP_FILES = [
  './',
  './index.html',
  './bericht.html',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('gaertnerplatz-inspizienz-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Critical: do not intercept external scripts such as the jsPDF CDN.
  // Let the browser fetch them directly; never replace them with index.html.
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // For app HTML, prefer the network so deployed updates appear promptly.
    if (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        return (await cache.match(request)) || (await cache.match('./index.html'));
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    } catch (error) {
      return new Response('Datei momentan nicht verfügbar.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
