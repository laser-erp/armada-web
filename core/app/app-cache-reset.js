/* АРМАДА — жёсткий сброс кэша PWA и перезагрузка: снимаем service worker, удаляем Cache Storage,
   затем location.reload(). localStorage/sessionStorage и авторизацию не трогаем. Если service worker
   или Cache API недоступны (в т.ч. iOS Safari/PWA) — всё равно перезагружаем страницу. */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  var RESET_TIMEOUT_MS = 4000;
  var busy = false;

  function attempt(fn) {
    try { return Promise.resolve(fn()); } catch (_) { return Promise.resolve(); }
  }

  function unregisterWorkers() {
    var sw = null;
    try { sw = window.navigator && window.navigator.serviceWorker; } catch (_) {}
    if (!sw || typeof sw.getRegistrations !== 'function') return Promise.resolve();
    return attempt(function () { return sw.getRegistrations(); }).then(function (regs) {
      var list = regs && typeof regs.length === 'number' ? regs : [];
      return Promise.all(Array.prototype.map.call(list, function (reg) {
        if (!reg || typeof reg.unregister !== 'function') return null;
        return attempt(function () { return reg.unregister(); });
      }));
    }).catch(function () {});
  }

  function deleteCaches() {
    var store = null;
    try { store = window.caches; } catch (_) {}
    if (!store || typeof store.keys !== 'function' || typeof store.delete !== 'function') return Promise.resolve();
    return attempt(function () { return store.keys(); }).then(function (keys) {
      var list = keys && typeof keys.length === 'number' ? keys : [];
      return Promise.all(Array.prototype.map.call(list, function (key) {
        return attempt(function () { return store.delete(key); });
      }));
    }).catch(function () {});
  }

  function reloadPage() {
    try { window.location.reload(); } catch (_) {}
  }

  function armadaHardRefresh() {
    if (busy) return Promise.resolve();
    busy = true;
    var timer = null;
    var timeout = new Promise(function (resolve) {
      timer = setTimeout(resolve, RESET_TIMEOUT_MS);
    });
    var reset = Promise.all([unregisterWorkers(), deleteCaches()]).catch(function () {});
    return Promise.race([reset, timeout]).then(function () {
      if (timer) { clearTimeout(timer); timer = null; }
      reloadPage();
    }, function () {
      if (timer) { clearTimeout(timer); timer = null; }
      reloadPage();
    });
  }

  window.armadaHardRefresh = armadaHardRefresh;
})();
