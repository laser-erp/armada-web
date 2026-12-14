/* Функции из invoice-payments.js (kopToRub, invoiceKeyForCustomerInvoice, invoicePaymentStatusClass, invoicePaymentsAdminCanMark …) — перенесено без изменений, фаза 7.4. Грузится ДО invoice-payments.js. */

function kopToRub(kop) {
  return Math.round(Number(kop) || 0) / 100;
}

function invoiceKeyForCustomerInvoice(inv) {
  if (!inv) return 'main';
  if (inv.invoiceKind === 'supplement' || inv.kind === 'supplement') return 'supplement';
  return 'main';
}

function invoicePaymentStatusClass(status) {
  const s = String(status || '');
  if (s === INVOICE_PAYMENT_STATUS.PAID) return 'inv-pay-status paid';
  if (s === INVOICE_PAYMENT_STATUS.PARTIAL) return 'inv-pay-status partial';
  return 'inv-pay-status unpaid';
}

/** Логист/админ — можно отмечать оплаты; заказчик и водитель — нет. */
function invoicePaymentsAdminCanMark() {
  if (typeof currentAdmin === 'undefined' || !currentAdmin) return false;
  if (typeof armadaApiTokenRole === 'function') {
    const role = armadaApiTokenRole();
    if (role === 'customer' || role === 'driver') return false;
  }
  return true;
}

async function invoicePaymentsApiJson(path, opts) {
  if (typeof API_BASE === 'undefined' || !API_BASE) {
    throw Object.assign(new Error('API не настроен'), { status: 0 });
  }
  const method = (opts && opts.method) || 'GET';
  const write = method === 'POST' || method === 'DELETE' || method === 'PATCH';
  const headers =
    typeof (write ? armadaApiJsonHeadersForWrite : armadaApiJsonHeaders) === 'function'
      ? write ? armadaApiJsonHeadersForWrite() : armadaApiJsonHeaders()
      : { Accept: 'application/json' };
  if (write && opts && opts.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, Object.assign({ headers }, opts || {}));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || res.statusText || 'request_failed'), {
      status: res.status,
      data,
    });
  }
  return data;
}

function invoicePaymentErrorMessage(err) {
  const st = err && err.status;
  if (st === 403) return 'Недостаточно прав для этой операции';
  if (st === 401) return 'Нужно войти снова';
  const code = err && err.data && err.data.error;
  if (code === 'customer_inn_required') return 'У заказчика не указан ИНН — заполните в карточке компании';
  if (code === 'amount_required') return 'Укажите сумму оплаты';
  if (code === 'paid_at_required') return 'Укажите дату оплаты';
  if (typeof armadaUserFacingError === 'function') {
    return armadaUserFacingError(code || (err && err.message) || '');
  }
  return (err && err.message) || 'Не удалось выполнить действие';
}

function invoicePaymentMapKey(orderId, invoiceKey) {
  return `${orderId}:${invoiceKey}`;
}

function setInvoicePaymentViewsFromDebts(customers) {
  const map = {};
  const rows = customers || [];
  for (const cust of rows) {
    for (const inv of cust.invoices || []) {
      if (!inv || !inv.orderId) continue;
      map[invoicePaymentMapKey(inv.orderId, inv.invoiceKey)] = inv;
    }
  }
  _invoicePaymentsViewByKey = map;
  _invoicePaymentsDebtRows = rows;
  _invoicePaymentsCacheAt = Date.now();
}

function getInvoicePaymentView(orderId, invoiceKey) {
  if (!_invoicePaymentsViewByKey) return null;
  return _invoicePaymentsViewByKey[invoicePaymentMapKey(orderId, invoiceKey)] || null;
}

function patchInvoicePaymentView(orderId, invoiceKey, patch) {
  const k = invoicePaymentMapKey(orderId, invoiceKey);
  if (!_invoicePaymentsViewByKey) _invoicePaymentsViewByKey = {};
  const prev = _invoicePaymentsViewByKey[k] || { orderId, invoiceKey };
  _invoicePaymentsViewByKey[k] = Object.assign({}, prev, patch);
}

async function fetchCustomerDebtsFromApi(spaceId) {
  const q =
    spaceId && typeof isSuperAdmin === 'function' && isSuperAdmin()
      ? `?spaceId=${encodeURIComponent(spaceId)}`
      : '';
  const data = await invoicePaymentsApiJson(`/payments/debts${q}`);
  setInvoicePaymentViewsFromDebts(data.customers);
  return data;
}

async function ensureInvoicePaymentsCache(force) {
  if (!invoicePaymentsAdminCanMark()) return _invoicePaymentsViewByKey;
  if (
    !force &&
    _invoicePaymentsViewByKey &&
    Date.now() - _invoicePaymentsCacheAt < INVOICE_PAYMENTS_CACHE_MS
  ) {
    return _invoicePaymentsViewByKey;
  }
  const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : '';
  if (!sid || typeof API_BASE === 'undefined' || !API_BASE) return _invoicePaymentsViewByKey;
  try {
    await fetchCustomerDebtsFromApi(sid);
  } catch (e) {
    console.warn('ensureInvoicePaymentsCache', e);
  }
  return _invoicePaymentsViewByKey;
}

function renderInvoicePaymentStatusBadge(view) {
  const status =
    (view && view.status) ||
    INVOICE_PAYMENT_STATUS.UNPAID;
  return `<span class="${invoicePaymentStatusClass(status)}">${esc(status)}</span>`;
}

function renderInvoicePaymentsListHtml(view, orderId, invoiceKey, canDelete) {
  const pays = (view && view.payments) || [];
  if (!pays.length) return '<p class="hint inv-pay-empty">Оплат пока нет</p>';
  return `<ul class="inv-pay-list">${pays
    .map((p) => {
      const rub = kopToRub(p.amountKop);
      const dt = p.paidAt || '—';
      const cmt = p.comment ? ` · ${esc(p.comment)}` : '';
      const del =
        canDelete && p.id
          ? ` <button type="button" class="link inv-pay-del" data-order-id="${esc(orderId)}" data-invoice-key="${esc(
              invoiceKey
            )}" data-payment-id="${esc(p.id)}">Удалить отметку</button>`
          : '';
      return `<li><span>${esc(dt)}</span> <strong>${esc(fmt(rub))} ₽</strong>${cmt}${del}</li>`;
    })
    .join('')}</ul>`;
}

function renderAdminInvoicePaymentMarkForm(orderId, invoiceKey, view) {
  if (!invoicePaymentsAdminCanMark()) return '';
  const remaining =
    view && view.remainingKop != null
      ? kopToRub(view.remainingKop)
      : view && view.dueKop != null
        ? kopToRub(Math.max(0, view.dueKop - (view.paidKop || 0)))
        : '';
  const todayRu =
    typeof toRuDateValue === 'function'
      ? toRuDateValue(new Date().toISOString())
      : new Date().toLocaleDateString('ru-RU');
  return `<div class="inv-pay-mark-form" data-order-id="${esc(orderId)}" data-invoice-key="${esc(invoiceKey)}">
    <p class="hint">Отметить оплату (банковский перевод / наличные)</p>
    <div class="inv-pay-mark-row">
      <label>Дата<input type="text" class="inv-pay-date" lang="ru" inputmode="numeric" maxlength="10" placeholder="ДД.ММ.ГГГГ" autocomplete="off" value="${esc(todayRu)}"/></label>
      <label>Сумма, ₽<input type="number" class="inv-pay-amount" inputmode="decimal" min="0" step="0.01" placeholder="${remaining ? esc(String(remaining)) : ''}"/></label>
      <label>Комментарий<input type="text" class="inv-pay-comment" placeholder="п/п, банк…"/></label>
      <button type="button" class="primary inv-pay-submit">Отметить оплату</button>
    </div>
  </div>`;
}

function adminInvoicePaymentBlockHtml(orderId, inv, title) {
  if (!inv || !orderId) return '';
  const ik = invoiceKeyForCustomerInvoice(inv);
  const view = getInvoicePaymentView(orderId, ik);
  const canMark = invoicePaymentsAdminCanMark();
  const dueLine =
    view && view.dueKop != null
      ? `<p class="meta">К оплате: <strong>${esc(fmt(kopToRub(view.dueKop)))} ₽</strong>${
          view.paidKop > 0 ? ` · оплачено ${esc(fmt(kopToRub(view.paidKop)))} ₽` : ''
        }</p>`
      : '';
  return `<div class="inv-pay-block" data-order-id="${esc(orderId)}" data-invoice-key="${esc(ik)}">
    <h3 class="inv-pay-title">${esc(title)} № ${esc(inv.number || '—')} ${renderInvoicePaymentStatusBadge(view)}</h3>
    ${dueLine}
    ${renderInvoicePaymentsListHtml(view, orderId, ik, canMark)}
    ${renderAdminInvoicePaymentMarkForm(orderId, ik, view)}
  </div>`;
}
