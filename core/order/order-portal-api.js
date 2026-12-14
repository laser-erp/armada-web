/* АРМАДА core/order — портал заказчика: только через ядро (фаза 2.2) */
async function portalPostCustomerOrder(body, opts) {
  if (typeof postCustomerPortalOrderDirect === 'function') {
    return postCustomerPortalOrderDirect(body, opts);
  }
  if (typeof postCustomerOrderPayload === 'function') {
    return postCustomerOrderPayload(body, opts);
  }
  return { ok: false, error: 'portal_api_unavailable' };
}

async function portalPersistCustomerOrder(orderId) {
  if (typeof persistCustomerPortalOrderImmediate === 'function') {
    return persistCustomerPortalOrderImmediate(orderId);
  }
  return { ok: false, error: 'portal_persist_unavailable' };
}

async function portalFlushCustomerSyncQueue() {
  if (typeof flushCustomerPortalSyncQueue === 'function') {
    return flushCustomerPortalSyncQueue();
  }
  return { ok: false, error: 'portal_flush_unavailable' };
}
