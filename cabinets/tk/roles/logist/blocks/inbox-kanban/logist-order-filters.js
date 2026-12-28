/* АРМАДА logist / inbox-kanban — фильтры списка и канбана (фаза 3, шаг A.1) */
let _adminVisibleOrdersCache = null;

function adminVisibleOrdersBase() {
  const key = [state.dataEpoch, state.adminOwnerFilter || 'all', currentAdmin && currentAdmin.id].join('|');
  if (_adminVisibleOrdersCache && _adminVisibleOrdersCache.key === key) return _adminVisibleOrdersCache.list;
  const list = allOrders().filter((o) => {
    if (o.cancelledAt || (o.closedAt && o.cancelReason)) return false;
    if (typeof canAdminSeeOrder !== 'function' || typeof matchesOwnerFilter !== 'function') return false;
    return canAdminSeeOrder(o) && matchesOwnerFilter(o);
  });
  _adminVisibleOrdersCache = { key, list };
  return list;
}

function filteredOrders() {
  if (state.adminFilter === 'eto') return [];
  if (typeof canAdminSeeOrder !== 'function' || typeof matchesOwnerFilter !== 'function') return [];
  const f = state.adminFilter || 'all';
  // «Все» и «Отменённые» — только для списка: пул с отменёнными (канбан их не берёт).
  const pool = (f === 'all' || f === 'cancelled') && typeof adminOrdersListPool === 'function' ? adminOrdersListPool() : adminVisibleOrdersBase();
  return pool.filter((o) => {
    if (f === 'cancelled') return typeof isLogistCancelledOrder === 'function' ? isLogistCancelledOrder(o) : !!(o.cancelledAt || (o.closedAt && o.cancelReason));
    if (state.adminFilter === 'exchange') return !looksClosedOrder(o) && !!o.onExchange && o.startOdometer == null;
    if (state.adminFilter === 'inbox')
      return typeof isLogistInboxOrder === 'function' && isLogistInboxOrder(o);
    if (state.adminFilter === 'assigned') {
      if (typeof isLogistInboxOrder === 'function' && isLogistInboxOrder(o)) return false;
      return (
        !looksClosedOrder(o) &&
        o.startOdometer == null &&
        !o.onExchange &&
        typeof orderHasDriverVehicleAssigned === 'function' &&
        orderHasDriverVehicleAssigned(o)
      );
    }
    if (state.adminFilter === 'progress') return !looksClosedOrder(o) && o.startOdometer != null;
    if (state.adminFilter === 'overdue')
      return typeof adminOrderIsOverdue === 'function' && adminOrderIsOverdue(o);
    if (state.adminFilter === 'closed') return looksClosedOrder(o);
    if (state.adminFilter === 'etrn-sign')
      return typeof orderEtrnNeedsMySignature === 'function' && orderEtrnNeedsMySignature(o);
    if (state.adminFilter === 'etrn-wait-customer')
      return typeof orderEtrnWaitingCustomer === 'function' && orderEtrnWaitingCustomer(o);
    if (state.adminFilter === 'etrn-wait-driver')
      return typeof orderEtrnWaitingDriver === 'function' && orderEtrnWaitingDriver(o);
    return true;
  });
}
