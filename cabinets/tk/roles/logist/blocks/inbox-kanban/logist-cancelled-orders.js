/* Отменённые заявки в списке логиста (решение lead 28.12): видны в «Все» и фильтре
   «Отменённые», но не в активных колонках канбана. Канбан и счётчики не трогаем:
   для них остаётся adminVisibleOrdersBase() без отменённых. */
let _adminOrdersListPoolCache = null;

function isLogistCancelledOrder(o) {
  if (!o) return false;
  if (typeof orderCancelled === 'function') return orderCancelled(o);
  return !!(o.cancelledAt || (o.closedAt && o.cancelReason));
}

/** Отменённые, доступные текущему логисту (те же права и фильтр фирмы). */
function adminOrdersCancelledList() {
  if (typeof allOrders !== 'function' || typeof canAdminSeeOrder !== 'function' || typeof matchesOwnerFilter !== 'function') return [];
  return allOrders().filter((o) => isLogistCancelledOrder(o) && canAdminSeeOrder(o) && matchesOwnerFilter(o));
}

/** Пул для списка: обычные видимые + отменённые. Канбан вызывает adminVisibleOrdersBase() напрямую. */
function adminOrdersListPool() {
  const key = [state.dataEpoch, state.adminOwnerFilter || 'all', currentAdmin && currentAdmin.id, 'list'].join('|');
  if (_adminOrdersListPoolCache && _adminOrdersListPoolCache.key === key) return _adminOrdersListPoolCache.list;
  const active = adminVisibleOrdersBase();
  const cancelled = adminOrdersCancelledList();
  const seen = new Set((active || []).map((o) => o && o.id).filter(Boolean));
  const list = (active || []).concat(cancelled.filter((o) => o && !seen.has(o.id)));
  _adminOrdersListPoolCache = { key, list };
  return list;
}

/** Кнопка «Отменённые» рядом с «Закрыт» — добавляется модулем, большой index.html не правим. */
function ensureLogistCancelledFilterButton() {
  if (typeof document === 'undefined') return;
  const bar = document.getElementById('admin-filters');
  if (!bar) return;
  let btn = bar.querySelector('button[data-filter="cancelled"]');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.filter = 'cancelled';
    btn.textContent = 'Отменённые';
    const closed = bar.querySelector('button[data-filter="closed"]');
    if (closed && closed.parentNode === bar) bar.insertBefore(btn, closed.nextSibling);
    else bar.appendChild(btn);
  }
  if (!btn.dataset.cancelledWired) {
    btn.dataset.cancelledWired = '1';
    btn.addEventListener('click', () => {
      state.adminFilter = 'cancelled';
      document.querySelectorAll('#admin-filters button').forEach((x) => x.classList.toggle('on', x === btn));
      if (typeof renderAdmin === 'function') renderAdmin();
    });
  }
  if (typeof syncAdminFilterMobile === 'function') {
    try { syncAdminFilterMobile(); } catch (_) {}
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureLogistCancelledFilterButton, { once: true });
  else ensureLogistCancelledFilterButton();
}
