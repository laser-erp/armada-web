/* АРМАДА session — отложенный вход до окончания загрузки (БАГИ №173). Общая функция для входов заказчика, водителя, частника и логиста/админа. */
var armadaBootWaiters = Object.create(null);
var ARMADA_BOOT_WAIT_MS = 15000;
var ARMADA_BOOT_WAIT_TICK_MS = 200;
/**
 * Если загрузка ещё идёт (__armadaBootDone=false): показать «Подождите…», дождаться конца загрузки и один раз вызвать retry().
 * Повторное нажатие, пока вход отложен, игнорируется. Потолок — 15 с, затем понятная ошибка.
 * Возвращает true, если вход отложен/проигнорирован (вызывающий должен выйти), false — загрузка закончена, входим сразу.
 */
function armadaDeferUntilBoot(key, retry, showMsg) {
  if (window.__armadaBootDone) return false;
  if (armadaBootWaiters[key]) return true;
  var say = function (t) { try { if (typeof showMsg === 'function') showMsg(t); } catch (_) {} };
  say('Подождите, страница ещё загружается…');
  var started = Date.now();
  var timer = setInterval(function () {
    if (window.__armadaBootDone) {
      clearInterval(timer);
      delete armadaBootWaiters[key];
      try { retry(); } catch (e) { console.warn('armadaDeferUntilBoot', e); }
      return;
    }
    if (Date.now() - started >= ARMADA_BOOT_WAIT_MS) {
      clearInterval(timer);
      delete armadaBootWaiters[key];
      say('Страница не загрузилась. Обновите страницу и повторите вход.');
    }
  }, ARMADA_BOOT_WAIT_TICK_MS);
  if (timer && typeof timer.unref === 'function') timer.unref();
  armadaBootWaiters[key] = timer;
  return true;
}
