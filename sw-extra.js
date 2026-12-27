/* Дополнение корневого SW (подключается sw.js через importScripts):
   1) уведомления — клик открывает/фокусирует окно;
   2) Web Share Target /a/share — файлы из системной шторки «Поделиться» кладём в Cache Storage,
      страница /a/share (doc-intake-share.js) забирает их и отправляет в intake API с токеном пользователя. */
const ARMADA_SHARE_CACHE = 'armada-share-inbox-v1';
const ARMADA_SHARE_PREFIX = '/__armada_share__/';

function armadaShareId() {
  try {
    if (self.crypto && typeof self.crypto.randomUUID === 'function') return self.crypto.randomUUID();
  } catch (_) { /* старый браузер */ }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function armadaShareFileName(file, index) {
  return String((file && file.name) || `file-${index + 1}`).slice(0, 200) || 'document';
}

async function armadaStoreSharedFiles(form, cache) {
  const files = [];
  for (const name of ['files', 'file']) {
    try { files.push(...form.getAll(name)); } catch (_) { /* поля нет */ }
  }
  const real = files.filter((f) => f && typeof f === 'object' && typeof f.arrayBuffer === 'function');
  if (!real.length) return 0;
  const id = armadaShareId();
  for (let i = 0; i < real.length; i++) {
    const file = real[i];
    const key = new URL(`${ARMADA_SHARE_PREFIX}${id}-${i}`, self.location.origin).href;
    const headers = new Headers();
    headers.set('Content-Type', (file.type || 'application/octet-stream').slice(0, 120));
    headers.set('X-File-Name', encodeURIComponent(armadaShareFileName(file, i)));
    await cache.put(key, new Response(file, { headers }));
  }
  return real.length;
}

async function armadaHandleShareRequest(request, cacheOverride) {
  let form;
  try { form = await request.formData(); } catch (_) { form = null; }
  if (!form) {
    return Response.redirect(new URL('/a/share?share_error=1', self.location.origin).href, 303);
  }
  const cache = cacheOverride || await caches.open(ARMADA_SHARE_CACHE);
  let count = 0;
  try { count = await armadaStoreSharedFiles(form, cache); } catch (_) { count = 0; }
  if (!count) {
    return Response.redirect(new URL('/a/share?share_error=1', self.location.origin).href, 303);
  }
  return Response.redirect(new URL('/a/share?shared=1', self.location.origin).href, 303);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (!request || request.method !== 'POST') return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin || url.pathname !== '/a/share') return;
  event.respondWith(armadaHandleShareRequest(request));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
