/* Обёртка глобальной функции без зависимости от порядка загрузки скриптов.
   install() ставит обёртку и возвращает true, когда нужный глобал уже есть.
   Если глобала ещё нет — ждём загрузку следующего скрипта (load не всплывает,
   поэтому слушаем capture на document) и пробуем снова. Таймеров не заводим. */
(function (g) {
  function armadaLateWrap(install) {
    if (typeof install !== 'function') return;
    function tryInstall() {
      try { return install() === true; } catch (err) { console.warn('armadaLateWrap', err); return false; }
    }
    if (tryInstall()) return;
    function onLoad() {
      if (!tryInstall()) return;
      document.removeEventListener('load', onLoad, true);
      g.removeEventListener('load', onLoad);
    }
    document.addEventListener('load', onLoad, true);
    g.addEventListener('load', onLoad);
  }
  g.armadaLateWrap = armadaLateWrap;
})(typeof window !== 'undefined' ? window : globalThis);
