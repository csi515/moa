/**
 * Moa v2 W3C Web Push & PWA Service Worker
 * - 정적 에셋 Stale-While-Revalidate + 내비게이션 네트워크 우선 폴백
 * - W3C Web Push 알림 수신 및 클릭 라우팅
 */

const CACHE_PREFIX = 'moa-app-shell-';
const CACHE_NAME = 'moa-app-shell-v1';
const APP_SHELL_URLS = ['/', '/manifest.webmanifest', '/favicon.svg'];

function isCacheableStaticResponse(pathname, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return false;
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  // SPA fallback(index.html)이 /assets/*.js 응답으로 캐시 오염되는 것을 원천 차단
  if (pathname.startsWith('/assets/')) {
    if (contentType.includes('text/html')) return false;
    if ((pathname.endsWith('.js') || pathname.endsWith('.mjs')) && !contentType.includes('javascript')) {
      return false;
    }
    if (pathname.endsWith('.css') && !contentType.includes('css')) {
      return false;
    }
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k.startsWith(CACHE_PREFIX))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
  if (event.data?.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => (await caches.match('/')) || Response.error())
    );
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (isCacheableStaticResponse(url.pathname, res)) {
                cache.put(req, res.clone());
              }
              return res;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'Moa 알림', body: event.data.text() };
    }
  }

  const title = data.title || 'Moa 알림';
  const options = {
    body: data.body || '',
    icon: data.icon || '/favicon.svg',
    badge: data.badge || '/favicon.svg',
    tag: data.tag || 'moa-notification',
    timestamp: data.timestamp || Date.now(),
    data: {
      url: data.url || '/customer/pass',
      ...data.data,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/customer/pass';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
