/* Фолбэк «Задач»: подтянуть счета из entity API (/spaces/:sid/invoices) и слить со state.invoices по id.
   state не меняем (остальные экраны прежние); без API/офлайн работаем по уже загруженному state. */
let tasksApiInvoices = [];

/** state.invoices + счета API по id; версия из API свежее, state-only счета сохраняются. */
function tasksMergeInvoices(stateInvoices, apiInvoices){
  const byId = new Map();
  const order = [];
  for (const list of [stateInvoices, apiInvoices]) {
    if (!Array.isArray(list)) continue;
    for (const inv of list) {
      if (!inv || !inv.id) continue;
      const id = String(inv.id);
      if (!byId.has(id)) order.push(id);
      byId.set(id, inv);
    }
  }
  return order.map((id) => byId.get(id)).filter(Boolean);
}

function tasksScreenInvoices(){
  const stateInvoices = (typeof state !== 'undefined' && Array.isArray(state.invoices)) ? state.invoices : [];
  return tasksMergeInvoices(stateInvoices, tasksApiInvoices);
}

/** Только для закрытых заказов без счёта в state: один запрос на space (не на заказ). */
async function tasksRefreshInvoices(){
  tasksApiInvoices = [];
  const orders = (typeof state !== 'undefined' && Array.isArray(state.orders)) ? state.orders : [];
  const stateInvoices = (typeof state !== 'undefined' && Array.isArray(state.invoices)) ? state.invoices : [];
  const hasInvoice = (o) => stateInvoices.some((i) => i && !i.deletedAt && i.orderId === o.id && i.invoiceKind !== 'supplement' && i.kind !== 'supplement');
  const sids = [];
  for (const o of orders) {
    if (!o || !o.id || !o.closedAt || o.cancelledAt || o.deletedAt || hasInvoice(o)) continue;
    const fallback = (typeof currentSpaceId === 'function') ? (currentSpaceId() || '') : '';
    const sid = String(o.spaceId || fallback || '').trim();
    if (sid && !sids.includes(sid)) sids.push(sid);
  }
  if (!sids.length || typeof paycalApiJson !== 'function') return;
  const out = [];
  for (const sid of sids) {
    try {
      const data = await paycalApiJson('/spaces/' + encodeURIComponent(sid) + '/invoices');
      if (data && Array.isArray(data.invoices)) out.push(...data.invoices);
    } catch (_) { /* API/сеть недоступны — оставляем state как есть */ }
  }
  tasksApiInvoices = out;
}
