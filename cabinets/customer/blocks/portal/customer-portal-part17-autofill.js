/* АРМАДА customer-portal — блок 17: подстановка адресов и контактов из прошлой заявки этого же заказчика (16.12).
 * Евгений: «предыдущий раз я прописывал контакты на выгрузке — почему они не подставляются в свежую такую же
 * заявку от этого же заказчика?» Теперь при открытии «Новой заявки» (и после отправки) пустые поля маршрута
 * заполняются из последней заявки этого заказчика: адреса загрузки/выгрузки, комментарии, контакты и телефоны
 * на загрузке/выгрузке. Заполненное не затираем; черновик важнее (если есть черновик — не подставляем).
 * Показываем подсказку «подставлено из прошлой заявки» с кнопкой «Очистить». */
var CUST_AUTOFILL_MAP = [
  ['cust-load', 'loadingAddress'],
  ['cust-load-note', 'loadingAddressNote'],
  ['cust-loading-contact-name', 'loadingContactName'],
  ['cust-loading-contact-phone', 'loadingContactPhone'],
  ['cust-unload', 'unloadingAddress'],
  ['cust-unload-note', 'unloadingAddressNote'],
  ['cust-unloading-contact-name', 'unloadingContactName'],
  ['cust-unloading-contact-phone', 'unloadingContactPhone'],
];
var custAutofillDoneKey = null;

function custAutofillStr(v) { return v == null ? '' : String(v).trim(); }

function customerOrdersForAutofill() {
  var co = typeof resolveCustomerPortalCompany === 'function' ? resolveCustomerPortalCompany() : null;
  var coId = co && co.id ? String(co.id) : '';
  if (!coId) return [];
  var orders = (typeof state !== 'undefined' && state && Array.isArray(state.orders)) ? state.orders : [];
  var mine = orders.filter(function (o) {
    return o && String(o.customerId || '') === coId && !o.deleted && !/cancel/i.test(String(o.status || ''));
  });
  var ts = function (o) {
    var t = Date.parse(String(o.createdAt || o.updatedAt || o.vehicleAt || '')) || 0;
    var n = Number(o.sequentialNumber || 0) || 0;
    return [t, n];
  };
  mine.sort(function (a, b) {
    var ta = ts(a), tb = ts(b);
    return tb[0] !== ta[0] ? tb[0] - ta[0] : tb[1] - ta[1];
  });
  return mine;
}

function customerAutofillSource() {
  var arr = customerOrdersForAutofill();
  for (var i = 0; i < arr.length; i++) {
    var o = arr[i];
    if (custAutofillStr(o.loadingAddress) || custAutofillStr(o.unloadingAddress)
      || custAutofillStr(o.loadingContactPhone) || custAutofillStr(o.unloadingContactPhone)) return o;
  }
  return null;
}

function customerHasPendingDraft() {
  try {
    if (typeof loadCustomerOrderDraftRaw === 'function' && typeof customerOrderDraftHasContent === 'function') {
      var d = loadCustomerOrderDraftRaw();
      return !!(d && customerOrderDraftHasContent(d));
    }
  } catch (_) {}
  return false;
}

function customerAutofillReset() {
  custAutofillDoneKey = null;
  var hint = $('cust-autofill-hint');
  if (hint) hint.hidden = true;
}

/** Заполнить пустые адреса/контакты из последней заявки этого заказчика. opts: {reset, ignoreDraft}. */
function customerPrefillRouteFromLastOrder(opts) {
  opts = opts || {};
  if (opts.reset) customerAutofillReset();
  if (!opts.ignoreDraft && customerHasPendingDraft()) return null;
  var src = customerAutofillSource();
  if (!src) return null;
  var key = String(src.id || src.sequentialNumber || 'last');
  if (custAutofillDoneKey === key || custAutofillDoneKey === '__cleared__') return null;
  var hint = $('cust-autofill-hint');
  var filled = [];
  CUST_AUTOFILL_MAP.forEach(function (pair) {
    var el = $(pair[0]);
    var v = custAutofillStr(src[pair[1]]);
    if (!el || !v || custAutofillStr(el.value)) return;
    el.value = v;
    filled.push(pair[0]);
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (_) {}
    try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {}
  });
  custAutofillDoneKey = key;
  if (!filled.length) return null;
  if (hint) {
    hint.hidden = false;
    if (hint.dataset) hint.dataset.order = key;
  }
  try { if (typeof refreshCustomerRouteKm === 'function') refreshCustomerRouteKm(); } catch (_) {}
  try { if (typeof paintCustomerFormChecklist === 'function') paintCustomerFormChecklist(); } catch (_) {}
  try { if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave(); } catch (_) {}
  return src;
}

/** «Очистить»: убрать подставленные адреса/контакты (и больше не подставлять в эту форму). */
function customerAutofillClear() {
  CUST_AUTOFILL_MAP.forEach(function (pair) {
    var el = $(pair[0]);
    if (el) el.value = '';
  });
  var hint = $('cust-autofill-hint');
  if (hint) hint.hidden = true;
  custAutofillDoneKey = '__cleared__';
  try { if (typeof refreshCustomerRouteKm === 'function') refreshCustomerRouteKm(); } catch (_) {}
  try { if (typeof paintCustomerFormChecklist === 'function') paintCustomerFormChecklist(); } catch (_) {}
  try { if (typeof scheduleCustomerOrderDraftSave === 'function') scheduleCustomerOrderDraftSave(); } catch (_) {}
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', function (e) {
    var t = e && e.target;
    if (t && t.id === 'cust-autofill-clear') {
      e.preventDefault();
      customerAutofillClear();
    }
  });
}
