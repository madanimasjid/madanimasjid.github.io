/* A new release: raise the number here and every ?v= in phone.html together, so a phone never mixes old and new files.
   Saves a copy of the page on the TV box so it still opens with no internet. */
const C = 'mm-40', F = ['./', 'index.html', 'style.css', 'app.js', 'legacy.js', 'config.js', 'timetable.js', 'qrcode.js', 'names.js', 'logo.png', 'phone.html', 'phone.css', 'phone.js', 'phone.webmanifest', 'icon-192.png',
  'alegreya-sans-latin-500-normal.woff2', 'alegreya-sans-latin-700-normal.woff2', 'alegreya-sans-latin-800-normal.woff2', 'amiri-arabic-700-normal.woff2', 'reem-kufi-arabic-600-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, {cache:'reload'}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^mm-\d+$/.test(x) && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith(caches.open(C).then(async c => {
    try { const r = await fetch(e.request, {cache:'no-cache', ...(self.AbortSignal && AbortSignal.timeout ? {signal:AbortSignal.timeout(8000)} : {})}); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (x) { return (await c.match(e.request, {ignoreSearch:true})) || Response.error(); }
  }));
});
