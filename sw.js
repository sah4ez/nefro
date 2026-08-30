/* Service Worker «Нефро-дневника»: офлайн-режим.
 * Стратегия network-first: при онлайне отдаём свежие файлы и обновляем кэш
 * (после ручного обновления приложения на сервере пользователи сразу видят новую версию),
 * при офлайне — отдаём оболочку из кэша. Относительные пути позволяют работать
 * из любого подкаталога (например, https://kozlenkov.ru/nefro/).
 */
const CACHE = 'nefro-cache-v1';
const ASSETS = ['./', './index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(e.request).then((res) => {
      // обновляем кэш свежей копией (клон, т.к. тело ответа одноразовое)
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        // навигация офлайн — отдаём оболочку приложения
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        return new Response('офлайн: ресурс недоступен', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
    )
  );
});
