/* ============================ блок «Счета и акты из бота» в «Документах» ============================ */

/** Вставляет в панель «Бух.доки» блок «Счета и акты из бота (Точка)» (источник — строки календаря с externalInvoice…/externalAct…).
 *  Фиктивные счета в app_invoices/«Долгах» не создаются. Вызывается из renderAdminDocsBody (admin-docs). */
async function paycalDocsExternalBlock() {
  const host = document.getElementById('adm-docs-panel-buh');
  if (!host || typeof paycalApiJson !== 'function') return;
  try {
    const data = await paycalApiJson('/payments/calendar/documents');
    const items = Array.isArray(data && data.items) ? data.items : [];
    if (!items.length) return;
    let box = document.getElementById('paycal-docs-ext');
    if (!box) {
      box = document.createElement('div');
      box.id = 'paycal-docs-ext';
      box.className = 'pc-docs-ext';
      host.insertBefore(box, host.firstChild);
    }
    const rows = items.map((it) => {
      const tone = it.paymentState === 'paid' ? 'ok' : it.paymentState === 'partial' ? 'warn' : it.status === 'overdue' ? 'danger' : 'progress';
      const st = `<span class="pc-status-chip pc-tone-${tone}">${esc(it.statusLabel || '')}</span>`;
      const link = it.orderSeq != null ? `заказ № ${esc(it.orderSeq)}${it.invoiceId ? ' · счёт АРМАДЫ' : ' · счёт АРМАДЫ не выставлен'}` : 'историческая (вне АРМАДЫ)';
      return `<tr data-pc-doc-cal="${esc(it.calendarId)}">
        <td><b>№ ${esc(it.externalInvoiceNo || '—')}</b>${it.externalInvoiceStatus ? `<span class="pc-track-ch">${esc(it.externalInvoiceStatus)}</span>` : ''}</td>
        <td class="pc-col-date">${esc(paycalDateRu(it.invoiceDate) || '—')}</td>
        <td class="pc-col-cust"><b>${esc(it.customerName || '—')}</b>${it.customerInn ? `<span>ИНН ${esc(it.customerInn)}</span>` : ''}</td>
        <td class="pc-col-sum">${esc(paycalRub(it.amountKop))}</td>
        <td class="pc-col-sum">${it.paidKop ? esc(paycalRub(it.paidKop)) : '—'}</td>
        <td>${st}</td>
        <td class="pc-col-date">${it.actNo ? '№ ' + esc(it.actNo) + (it.actDate ? ' от ' + esc(paycalDateRu(it.actDate)) : '') : '—'}</td>
        <td>${esc(link)}</td>
      </tr>`;
    }).join('');
    box.innerHTML = `<div class="pc-card pc-docs-ext-card">
      <div class="pc-table-head"><h2>Счета и акты из бота (Точка)</h2><span class="pc-total">${items.length} шт. · синхронизируются с платёжным календарём; фиктивные счета в «Долгах» не создаются</span></div>
      <div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>Счёт</th><th>Дата</th><th>Заказчик</th><th>Сумма</th><th>Оплачено</th><th>Статус</th><th>Акт</th><th>Связь</th></tr></thead><tbody>${rows}</tbody></table></div>
    </div>`;
  } catch (_) { /* блок необязателен — «Документы» работают и без него */ }
}

/* ============================ доступ ============================ */

function paycalCanView() {
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  if (typeof currentStaffCan !== 'function') return typeof currentAdmin !== 'undefined' && !!currentAdmin;
  return currentStaffCan('orders.view') || currentStaffCan('docs.view') || currentStaffCan('billing.edit');
}
function paycalCanEdit() {
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  if (typeof currentStaffCan !== 'function') return typeof currentAdmin !== 'undefined' && !!currentAdmin;
  return currentStaffCan('billing.edit');
}
function paycalCanEditSettings() {
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  try {
    const adm = typeof currentAdmin !== 'undefined' && currentAdmin ? currentAdmin : null;
    if (!adm) return false;
    const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : '';
    const spaces = typeof state !== 'undefined' && state && Array.isArray(state.spaces) ? state.spaces : [];
    const sp = spaces.find((s) => s && s.id === sid);
    if (sp && sp.adminId && (sp.adminId === adm.id || sp.adminId === adm.adminId)) return true;
    return !!adm.isSuper;
  } catch (_) {
    return false;
  }
}

/* ============================ API ============================ */

async function paycalApiJson(path, opts) {
  if (typeof API_BASE === 'undefined' || !API_BASE) throw Object.assign(new Error('API не настроен'), { status: 0 });
  const method = (opts && opts.method) || 'GET';
  const write = method !== 'GET';
  const headers = write
    ? (typeof armadaApiJsonHeadersForWrite === 'function' ? armadaApiJsonHeadersForWrite() : {})
    : (typeof armadaApiJsonHeaders === 'function' ? armadaApiJsonHeaders() : {});
  const h = { ...headers };
  // Content-Type только когда реально есть тело: иначе Fastify отвечает 400 FST_ERR_CTP_EMPTY_JSON_BODY (DELETE оплаты/архив)
  if (opts && opts.body !== undefined) {
    if (!h['Content-Type']) h['Content-Type'] = 'application/json';
  } else {
    delete h['Content-Type'];
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: h,
    ...(opts && opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch (_) { data = {}; }
  if (!res.ok) {
    throw Object.assign(new Error(data.error || res.statusText || 'request_failed'), { status: res.status, data });
  }
  return data;
}
function paycalErrMessage(e) {
  if (e && e.status === 403) return 'Недостаточно прав для этой операции';
  if (e && e.status === 404) return 'Строка не найдена (возможно, удалена)';
  if (e && e.status === 409) return 'Строка уже изменилась — обновите данные';
  if (e && e.status === 400 && e.data && e.data.details) return e.data.details.join('; ');
  return (e && e.message) || 'Не удалось выполнить операцию';
}

async function paycalLoad() {
  _pcLoading = true;
  _pcError = '';
  paycalRender();
  if (typeof paycalLoadAdvance === 'function') paycalLoadAdvance();
  try {
    const [list, settings] = await Promise.all([
      paycalApiJson('/payments/calendar'),
      paycalApiJson('/payments/calendar/settings').catch(() => null),
    ]);
    _pcRows = Array.isArray(list.rows) ? list.rows : [];
    _pcSummary = list.summary || null;
    _pcAsOf = list.asOf || paycalTodayIso();
    if (settings) _pcSettings = settings;
    _pcLoading = false;
    paycalRender();
  } catch (e) {
    _pcLoading = false;
    _pcError = paycalErrMessage(e);
    paycalRender();
    paycalToast(_pcError, 'err');
  }
}
