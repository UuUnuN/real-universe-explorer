const cache = 'rue-20261213-1'
self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const p = new URL(e.request.url).pathname
  if (p.includes('/api/') || p.includes('/data/') || e.request.method !== 'GET') return
  e.respondWith(
    caches.open(cache).then(async (c) => {
      try {
        const r = await fetch(e.request)
        if (r.ok) await c.put(e.request, r.clone())
        return r
      } catch {
        return (await c.match(e.request)) || Response.error()
      }
    }),
  )
})
