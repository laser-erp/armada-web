/* Оплачено авансом по заказу (26.12.2026): карточка заказа показывает сумму
   активных разнесений клиентского аванса. Данные — GET /payments/advances. */
var ORDER_ADVANCE_CACHE = {};
var ORDER_ADVANCE_INFLIGHT = {};

async function orderAdvancePrefetch(spaceId) {
  var sid = String(spaceId || '').trim();
  if (!sid || typeof fetchArmadaApi !== 'function') return;
  if (ORDER_ADVANCE_INFLIGHT[sid]) {
    try { await ORDER_ADVANCE_INFLIGHT[sid]; } catch (_) {}
    return;
  }
  var job = (async function () {
    try {
      var headers = typeof armadaApiJsonHeaders === 'function' ? armadaApiJsonHeaders() : {};
      var r = await fetchArmadaApi('/payments/advances?spaceId=' + encodeURIComponent(sid), { headers: headers }, 5000);
      if (!r || !r.ok) return;
      var d = await r.json().catch(function () { return {}; });
      if (d && Array.isArray(d.advances)) ORDER_ADVANCE_CACHE[sid] = d.advances;
    } catch (_) {
      /* нет доступа или сети — карточка заказа работает без аванса */
    }
  })();
  ORDER_ADVANCE_INFLIGHT[sid] = job;
  try { await job; } finally { delete ORDER_ADVANCE_INFLIGHT[sid]; }
}

/** Сумма активных разнесений аванса на заказ, в копейках. */
function orderAdvancePaidKop(order) {
  if (!order) return 0;
  var sid = String(order.spaceId || '').trim();
  var oid = String(order.id || '').trim();
  if (!sid || !oid) return 0;
  var list = ORDER_ADVANCE_CACHE[sid] || [];
  var total = 0;
  for (var i = 0; i < list.length; i++) {
    var allocs = Array.isArray(list[i] && list[i].allocations) ? list[i].allocations : [];
    for (var j = 0; j < allocs.length; j++) {
      var a = allocs[j];
      if (!a || a.cancelledAt) continue;
      if (String(a.orderId || '') !== oid) continue;
      total += Math.max(0, Math.round(Number(a.amountKop) || 0));
    }
  }
  return total;
}
