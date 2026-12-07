/* Command center service worker: makes /lab installable as a home-screen app.
   It never caches lab data. Pages always come from the network; if the phone is
   offline it shows a short notice instead of the browser's error page. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:15px/1.5 -apple-system,system-ui,sans-serif;background:#F3F5F6;color:#0F1215;display:grid;place-items:center;min-height:100vh;margin:0"><p style="max-width:280px;text-align:center">You’re offline. The command center needs a connection — reopen it when you’re back online.</p>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
