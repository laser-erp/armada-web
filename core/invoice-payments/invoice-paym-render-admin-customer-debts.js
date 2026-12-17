/* Функции из invoice-payments.js (renderAdminCustomerDebts, wireAdminDebtsScreen, openAdminCustomerDebts, refreshCustomerPortalInvoices …) — перенесено без изменений, фаза 7.4. Грузится ДО invoice-payments.js. */

async function renderAdminCustomerDebts() {
  const host = $('admin-debts-body');
  if (!host) return;
  host.innerHTML = '<p class="hint">Загрузка…</p>';
  try {
    const sid = typeof currentSpaceId === 'function' ? currentSpaceId() : '';
    const data = await fetchCustomerDebtsFromApi(sid);
    host.innerHTML = `<div class="debts-paycal-head"><p class="cat-panel-hint">Долги по выставленным счетам заказчиков (по ИНН). Отметки оплат — в карточке заказа. «Долги» считаются только по счетам АРМАДЫ; исторические строки и внешние счета/акты бота — в «Платёжном календаре».</p><button type="button" class="pc-link-btn" id="debts-goto-paycal">Платёжный календарь →</button></div>${adminCustomerDebtsTableHtml(
      data.customers
    )}`;
    wireAdminCustomerDebtsTable();
    const goPaycal = $('debts-goto-paycal');
    if (goPaycal) goPaycal.onclick = () => { if (typeof openAdminPaymentCalendar === 'function') openAdminPaymentCalendar(); };
  } catch (e) {
    host.innerHTML = `<p class="hint" style="color:var(--danger,#c00)">${esc(invoicePaymentErrorMessage(e))}</p>`;
  }
}

function wireAdminDebtsScreen() {
  const back = $('debts-back');
  if (back && !back._invPayWired) {
    back._invPayWired = true;
    back.onclick = () => {
      show('admin');
      if (typeof renderAdmin === 'function') renderAdmin();
    };
  }
}

function openAdminCustomerDebts() {
  if (!currentAdmin) {
    alert('Войдите в админку');
    return;
  }
  wireAdminDebtsScreen();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach((b) => {
    b.classList.toggle('on', b.dataset.nav === 'customer-debts');
  });
  show('admin-debts-screen');
  renderAdminCustomerDebts();
}

async function refreshCustomerPortalInvoices() {
  if (!currentCustomer || typeof API_BASE === 'undefined' || !API_BASE) return null;
  if (typeof armadaApiTokenRole === 'function' && armadaApiTokenRole() !== 'customer') return null;
  try {
    const data = await invoicePaymentsApiJson('/customer/invoices');
    _customerInvoicesApiItems = data.invoices || [];
    return _customerInvoicesApiItems;
  } catch (e) {
    console.warn('refreshCustomerPortalInvoices', e);
    return null;
  }
}

function customerInvoicePaymentMetaHtml(invApi) {
  if (!invApi) return '';
  const st = renderInvoicePaymentStatusBadge(invApi);
  const pays = (invApi.payments || [])
    .map((p) => {
      const rub = kopToRub(p.amountKop);
      return `${esc(p.paidAt || '—')}: ${esc(fmt(rub))} ₽`;
    })
    .join('; ');
  const payLine = pays ? `<p class="meta inv-pay-customer-lines">Оплаты: ${pays}</p>` : '';
  return `<p class="meta">Статус: ${st}${payLine ? '' : ''}</p>${payLine}`;
}

function findCustomerApiInvoice(localInv) {
  if (!_customerInvoicesApiItems || !localInv) return null;
  return (
    _customerInvoicesApiItems.find((x) => x.invoiceId === localInv.id) ||
    _customerInvoicesApiItems.find(
      (x) =>
        x.orderId === localInv.orderId &&
        x.invoiceKey === invoiceKeyForCustomerInvoice(localInv)
    ) ||
    null
  );
}
