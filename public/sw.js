const CACHE_NAME = 'santiye-portal-shell-v3';
const SHELL_ASSETS = ['./', './favicon.svg', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Immutable hashed assets: cache-first (works at root and subpath deployments)
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              void caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Navigation & HTML: network-first with offline cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./')),
    );
  }
});

// =====================================================================
// v1.6.0 · Lock-Screen Web Push Notifications & Deep-Link Click Handler
// =====================================================================

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Şantiye Sohbet Bildirimi',
    body: 'Yeni bir şantiye mesajı geldi.',
    channelSlug: 'koordinasyon',
    channelId: '',
    tag: 'santiye-chat',
    url: './?view=chat',
    badgeCount: 1,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          ...payload,
          ...parsed,
        };
      }
    } catch {
      const textBody = event.data.text();
      if (textBody) {
        payload.body = textBody;
      }
    }
  }

  const targetUrl =
    payload.url ||
    `./?view=chat${payload.channelSlug ? `&channel=${encodeURIComponent(payload.channelSlug)}` : ''}`;

  event.waitUntil(
    (async () => {
      if (
        self.navigator &&
        typeof self.navigator.setAppBadge === 'function' &&
        typeof payload.badgeCount === 'number' &&
        payload.badgeCount > 0
      ) {
        try {
          await self.navigator.setAppBadge(payload.badgeCount);
        } catch {
          // ignore unsupported badge contexts
        }
      }

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: './favicon.svg',
        badge: './favicon.svg',
        tag: payload.tag || `chat-${payload.channelSlug || 'general'}`,
        renotify: true,
        vibrate: [140, 70, 140],
        data: {
          url: targetUrl,
          channelSlug: payload.channelSlug || '',
          channelId: payload.channelId || '',
        },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const channelSlug = data.channelSlug || '';
  const channelId = data.channelId || '';
  const fallbackUrl =
    data.url ||
    `./?view=chat${channelSlug ? `&channel=${encodeURIComponent(channelSlug)}` : ''}`;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ('focus' in client) {
            client.postMessage({
              type: 'OPEN_CHAT_CHANNEL',
              channelSlug,
              channelId,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fallbackUrl);
        }
        return undefined;
      }),
  );
});
