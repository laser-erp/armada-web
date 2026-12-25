/* №193 (Евгений 10.11): закрытая заявка — только для чтения. Маршрут, груз, контакты, грузоотправитель, тариф — без правки;
 * документы, ЭТрН, счёт и оплаты (правая колонка) — как были (просмотр/печать, оплаты после закрытия — можно).
 * «Открыть для исправления» — только ставки и оплата (вне ЭТрН), каждое исправление — в журнал заявки (order.fixLog). */
var CLOSED_ORDER_FIX_FIELDS = ['d-price-client', 'd-price-carrier', 'd-payment-terms', 'd-bonus', 'd-cash', 'd-novat', 'd-vat',
  'd-form', 'd-perkm', 'd-perhour', 'd-estimate-km', 'd-estimate-hours', 'd-work-hours', 'd-overnight-rate', 'd-overnight-nights', 'd-rent',
  'd-pricing-mode', 'd-shift-code', 'd-discount-amount', 'd-discount-percent', 'd-discount-kind', 'd-discount-reason', 'd-price-recalc',
  'd-trip-mode', 'd-route-km', 'd-trip-price', 'd-trip-km-limit', 'd-trip-load-min', 'd-trip-unload-min']; // 25.12: вид оплаты, пакет смены, скидка/причина, рейс и «Пересчитать» тоже правятся после «Открыть для исправления»

function closedOrderIsLocked(o) {
  if (!o || o.cancelledAt) return false;
  return typeof looksClosedOrder === 'function' ? !!looksClosedOrder(o) : !!o.closedAt;
}

function closedOrderMainControls() {
  const main = document.querySelector('#detail-form .admin-order-wide-main');
  return main ? [...main.querySelectorAll('input,select,textarea,button')] : [];
}

function closedOrderSnapshot() {
  const snap = {};
  CLOSED_ORDER_FIX_FIELDS.forEach((id) => { const el = $(id); if (el) snap[id] = el.type === 'checkbox' ? !!el.checked : String(el.value || ''); });
  return snap;
}

/** Вызывается после отрисовки карточки. Возвращает true, если заявка закрыта и форма заперта. */
function logistOrderDetailApplyClosedLock(o, id) {
  if (!closedOrderIsLocked(o)) return false;
  const ctrls = closedOrderMainControls();
  ctrls.forEach((el) => { el.disabled = true; el.dataset.closedLock = '1'; });
  const save = $('detail-save');
  if (save) save.style.display = 'none';
  const main = document.querySelector('#detail-form .admin-order-wide-main');
  if (main && !$('closed-order-lock-bar')) {
    const bar = document.createElement('div');
    bar.id = 'closed-order-lock-bar';
    bar.className = 'claim-box closed-order-lock-bar';
    bar.innerHTML = '<p class="hint" style="margin:0 0 8px">Заявка закрыта — только просмотр. Документы и ЭТрН — в правой колонке (просмотр и печать). Подписанная ЭТрН не меняется.</p>' +
      '<button type="button" class="secondary" id="closed-order-unlock" style="width:auto">Открыть для исправления (ставки и оплата)</button>';
    main.prepend(bar);
  }
  const btn = $('closed-order-unlock');
  if (btn) {
    btn.onclick = () => {
      const before = closedOrderSnapshot();
      CLOSED_ORDER_FIX_FIELDS.forEach((fid) => { const el = $(fid); if (el) el.disabled = false; });
      btn.disabled = true;
      btn.textContent = 'Исправление: ставки и оплата открыты';
      if (save) {
        save.style.display = '';
        const orig = save.onclick;
        save.onclick = (ev) => {
          const after = closedOrderSnapshot();
          const changed = Object.keys(after).filter((k) => after[k] !== before[k]);
          const ord = (state.orders || []).find((x) => x && x.id === id);
          if (ord && changed.length) {
            const who = (typeof currentAdmin !== 'undefined' && currentAdmin && (currentAdmin.name || currentAdmin.login)) || 'логист';
            ord.fixLog = Array.isArray(ord.fixLog) ? ord.fixLog.slice(-49) : [];
            ord.fixLog.push({ at: new Date().toISOString(), by: who, fields: changed.map((k) => ({ field: k.replace(/^d-/, ''), from: before[k], to: after[k] })) });
          }
          return orig ? orig.call(save, ev) : undefined;
        };
      }
    };
  }
  return true;
}
