/* АРМАДА core — события ядра (фаза 7.1, 02.11).
 * Ядро не зовёт функции кабинетов напрямую: сообщает событие, кабинет подписывается и рисует себя сам.
 * Обработчики вызываются сразу и по порядку подписки (как прежний прямой вызов); ошибка обработчика
 * не глушится — уходит туда же, куда раньше уходила ошибка прямого вызова.
 * События: 'sync:pulled:driver' | 'sync:pulled:admin' | 'sync:pulled:customer' (core/sync/sync-core.js). */
const ARMADA_CORE_EVENT_HANDLERS=Object.create(null);

function armadaCoreOn(name, fn){
  if(!name||typeof fn!=='function') return;
  (ARMADA_CORE_EVENT_HANDLERS[name]||(ARMADA_CORE_EVENT_HANDLERS[name]=[])).push(fn);
}

/** @returns {number} сколько обработчиков вызвано */
function armadaCoreEmit(name, detail){
  const list=ARMADA_CORE_EVENT_HANDLERS[name];
  if(!list||!list.length) return 0;
  for(const fn of list.slice()) fn(detail);
  return list.length;
}
