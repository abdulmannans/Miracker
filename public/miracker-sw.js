const cacheName = 'miracker-shell-v1'
const asset = (url) =>
  url.origin === self.location.origin &&
  (url.pathname === '/' ||
    url.pathname === '/mark.svg' ||
    url.pathname === '/manifest.webmanifest' ||
    (url.pathname.startsWith('/_nuxt/') &&
      !url.pathname.includes('..') &&
      !/\.(?:map|db|pdf|csv|json)$/i.test(url.pathname)))
self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
async function fill(urls) {
  const cache = await caches.open(cacheName)
  const paths = [
    ...new Set(
      ['/', '/mark.svg', ...urls]
        .map((s) => new URL(s, self.location.origin))
        .filter(asset)
        .map((u) => u.href),
    ),
  ]
  for (let i = 0; i < paths.length; i += 12) {
    await Promise.all(
      paths.slice(i, i + 12).map(async (path) => {
        const res = await fetch(path, { cache: 'reload', credentials: 'omit' })
        if (!res.ok) throw Error('Asset unavailable')
        await cache.put(path, res)
      }),
    )
  }
}
self.addEventListener('message', (e) => {
  if (e.data?.type === 'prepare')
    e.waitUntil(
      fill(e.data.urls).then(
        () => e.ports[0].postMessage(true),
        () => e.ports[0].postMessage(false),
      ),
    )
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !asset(url)) return
  // Only the public SPA shell and build assets belong in Cache Storage.
  // User-specific API calls are never intercepted.
  e.respondWith(
    (async () => {
      const request = url.pathname === '/' ? '/' : e.request
      try {
        const response = await fetch(e.request)
        if (response.ok && (await caches.has(cacheName))) {
          const cache = await caches.open(cacheName)
          await cache.put(request, response.clone()).catch(() => {})
        }
        return response
      } catch (err) {
        const cached = await caches.match(request, { cacheName, ignoreVary: true })
        if (cached) return cached
        throw err
      }
    })(),
  )
})
self.addEventListener('push', (e) => {
  const stamp = e.data?.json()?.stamp
  e.waitUntil(
    self.registration.showNotification('Miracker', {
      body: 'Open your daily routine to check in.',
      tag: 'miracker-' + stamp,
      icon: '/mark.svg',
    }),
  )
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const tab = tabs.find((t) => new URL(t.url).pathname === '/')
      if (tab) {
        await tab.focus()
        tab.postMessage({ type: 'today' })
      } else await self.clients.openWindow('/')
    })(),
  )
})
