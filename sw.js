/* АРМАДА PWA — HTML network-first + offline fallback; кэш привязан к APP_BUILD (?v= в URL sw.js) */
/** Ревизия оболочки SW (поднимать при деплое вместе с APP_BUILD). */
const SW_SHELL_REV = 'v194';
const SW_BUILD = (() => {
  try {
    return new URL(self.location.href).searchParams.get('v') || 'dev';
  } catch (_) {
    return 'dev';
  }
})();
const CACHE = 'armada-shell-' + SW_SHELL_REV + '-' + String(SW_BUILD).replace(/[^a-zA-Z0-9._-]/g, '_');

function asResponse(promise) {
  return Promise.resolve(promise).then(
    (r) => (r instanceof Response ? r : Response.error()),
    () => Response.error()
  );
}

/** Кэш по полному URL, затем по pathname (без ?v=). */
function cacheMatchFlexible(req) {
  return caches.match(req).then((hit) => {
    if (hit) return hit;
    try {
      const url = new URL(req.url);
      const path = url.pathname;
      return caches.match(path).then((hit2) => {
        if (hit2) return hit2;
        if (path.startsWith('/')) return caches.match('.' + path);
        return undefined;
      });
    } catch (_) {
      return undefined;
    }
  });
}

/** Сеть с таймаутом: иначе на мобильной сети запрос может висеть минутами. */
function fetchWithTimeout(req, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { cache: 'no-store', signal: ctrl.signal })
    .finally(() => clearTimeout(timer));
}

/** Для версионированных .js/.css при сбое сети — только точный кэш этого ?v=, без подмены старой версией. */
function exactCache(req) {
  return caches.match(req);
}

function networkFirstAsset(req, opts) {
  const allowPathFallback = !opts || opts.pathFallback !== false;
  return fetchWithTimeout(req, 10000)
    .then((res) => {
      if (res && res.ok) cachePut(req, res);
      return res;
    })
    .catch(() => (allowPathFallback ? cacheMatchFlexible(req) : exactCache(req)));
}

function cachePut(req, res) {
  if (!req || !res || !res.ok) return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

const SHELL = [
  './',
  './index.html',
  './landing.html',
  './order.html',
  './landing.css',
  './landing-night.css',
  './landing-night-kp.css',
  './landing-night-hero.js',
  './landing-copy.js',
  './guest-landing-redirect.js',
  './landing-pilot-form.js',
  './landing-pilot-modal.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './logo.png',
  './brand/armada-mark.svg',
  './brand/armada-wordmark.css',
  './space-modules.js',
  './doc-forms-1c.js',
  './company-requisites.js',
  './staff-permissions.js',
  './super-new-org.js',
  './core/cabinet-module-guard.js',
  './owner-driver.js',
  './logist-register.html',
  './logist-register.js',
  './logist-register.css',
  './redesign-light.css',
  './redesign-cabinet-unified.css',
  './redesign-customer-unified.css',
  './redesign-driver-unified.css',
  './fonts/golos/golos.css',
  './redesign-theme-cabinets.css',
  './redesign-cabinet-theme.css',
  './themes.js',
  './admin-entitlements.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('armada-shell-') && k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then((clients) => clients.forEach((client) => {
        try { client.postMessage({ type: 'armada-sw-activated', build: SW_BUILD }); } catch (_) {}
      }))
  );
});

function isNavigationRequest(req, path) {
  if (req.mode === 'navigate') return true;
  if (path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) return true;
  return /index\.html$/i.test(path) || /\/sw\.js$/i.test(path);
}

function offlineShellFallback(req) {
  return cacheMatchFlexible(req).then((cached) => {
    if (cached) return cached;
    try {
      const path = new URL(req.url).pathname;
      if (/\/order\.html$/i.test(path)) {
        return caches.match('./order.html');
      }
    } catch (_) {}
    return caches.match('./index.html').then((idx) => idx || caches.match('./'));
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (path.startsWith('/armada-api') || path.startsWith('/api/')) return;
  const isDoc = isNavigationRequest(req, path);
  const isScriptOrStyle = /\.(js|css)$/i.test(path);

  if (isDoc) {
    event.respondWith(
      asResponse(
        networkFirstAsset(req).catch(() => offlineShellFallback(req))
      )
    );
    return;
  }

  if (isScriptOrStyle) {
    // 18.12: скрипты и стили версионированы ?v=APP_BUILD. Сначала отдаём точный кэш (мгновенный старт на телефоне),
    // а свежую версию подтягиваем в фоне. Если в кэше нет — сеть с таймаутом и только точный fallback.
    event.respondWith(
      asResponse(
        exactCache(req).then((cached) => {
          if (cached) {
            fetchWithTimeout(req, 10000).then((res) => cachePut(req, res)).catch(() => {});
            return cached;
          }
          return networkFirstAsset(req, { pathFallback: false }).then((res) => {
            if (res instanceof Response) return res;
            return exactCache(req).then((hit) => hit || Response.error());
          });
        })
      )
    );
    return;
  }

  event.respondWith(
    asResponse(
      cacheMatchFlexible(req).then((cached) => {
        if (cached) return cached;
        return networkFirstAsset(req);
      })
    )
  );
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
