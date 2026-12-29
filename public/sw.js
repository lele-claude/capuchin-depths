// Only used by the installed app. Always asks the network first, and keeps the last good copy so the game still opens offline.
const C = 'capuchin-depths';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; const page = r.mode === 'navigate' || u.pathname === new URL(self.registration.scope).pathname, key = page ? new URL('./', self.registration.scope).href : u.origin + u.pathname;
  e.respondWith((async () => { const c = await caches.open(C); try { const a = await fetch(r); if (a.ok) c.put(key, a.clone()); return a; } catch (x) { const k = await c.match(key); if (k) return k; throw x; } })());
});
