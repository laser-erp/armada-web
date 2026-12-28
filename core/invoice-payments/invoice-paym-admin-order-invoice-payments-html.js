/* Функции из invoice-payments.js (adminOrderInvoicePaymentsHtml, invoicePaymentPaidAtFromInput, submitInvoicePaymentMark, deleteInvoicePaymentMark …) — перенесено без изменений, фаза 7.4. Грузится ДО invoice-payments.js. */

function adminOrderInvoicePaymentsHtml(o) {
  if (!o || !invoicePaymentsAdminCanMark()) return '';
  if (typeof findInvoiceByOrderId !== 'function') return '';
  const invRaw = findInvoiceByOrderId(o.id);
  const inv = invRaw && (typeof invoiceIsIssued !== 'function' || invoiceIsIssued(invRaw)) ? invRaw : null;
  const sup =
    inv && typeof findSupplementInvoiceByOrderId === 'function' ? findSupplementInvoiceByOrderId(o.id) : null;
  if (!inv && !sup) return '';
  let html = '<div class="inv-pay-section">';
  if (inv) html += adminInvoicePaymentBlockHtml(o.id, inv, 'Основной счёт');
  if (sup) html += adminInvoicePaymentBlockHtml(o.id, sup, 'Доплата');
  html += '</div>';
  return html;
}

function invoicePaymentPaidAtFromInput(raw){
  const s=String(raw||'').trim();
  if(!s) return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if(typeof parseRuDate!=='function') return '';
  const d=parseRuDate(s);
  if(!d) return '';
  const pad=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}
async function submitInvoicePaymentMark(orderId, invoiceKey, formEl) {
  const dateInp = formEl.querySelector('.inv-pay-date');
  const amtInp = formEl.querySelector('.inv-pay-amount');
  const cmtInp = formEl.querySelector('.inv-pay-comment');
  const paidAt=invoicePaymentPaidAtFromInput(dateInp&&dateInp.value);
  const amountRub = amtInp ? Number(amtInp.value) : 0;
  const comment = (cmtInp && cmtInp.value) || '';
  if (!paidAt) {
    alert('Укажите дату оплаты');
    return;
  }
  if (!(amountRub > 0)) {
    alert('Укажите сумму оплаты');
    return;
  }
  const path = `/orders/${encodeURIComponent(orderId)}/invoices/${encodeURIComponent(invoiceKey)}/payments`;
  try {
    const data = await invoicePaymentsApiJson(path, {
      method: 'POST',
      body: JSON.stringify({ amountRub, paidAt, comment }),
    });
    const prev = getInvoicePaymentView(orderId, invoiceKey) || {};
    const pays = (prev.payments || []).slice();
    if (data.payment) {
      pays.push({
        id: data.payment.paymentId || data.payment.id,
        amountKop: data.payment.amountKop,
        paidAt: data.payment.paidAt,
        comment: data.payment.comment || '',
      });
    }
    patchInvoicePaymentView(orderId, invoiceKey, {
      status: data.status,
      paidKop: data.paidKop,
      dueKop: data.dueKop,
      remainingKop: Math.max(0, (data.dueKop || 0) - (data.paidKop || 0)),
      payments: pays,
    });
    await ensureInvoicePaymentsCache(true);
    if (typeof openDetail === 'function') openDetail(orderId);
  } catch (e) {
    alert(invoicePaymentErrorMessage(e));
  }
}

async function deleteInvoicePaymentMark(orderId, invoiceKey, paymentId) {
  if (!paymentId) return;
  if (!(await armadaAsk('Удалить отметку оплаты?'))) return;
  const path = `/orders/${encodeURIComponent(orderId)}/invoices/${encodeURIComponent(
    invoiceKey
  )}/payments/${encodeURIComponent(paymentId)}`;
  try {
    const data = await invoicePaymentsApiJson(path, { method: 'DELETE' });
    patchInvoicePaymentView(orderId, invoiceKey, {
      status: data.status,
      paidKop: data.paidKop,
      dueKop: data.dueKop,
      remainingKop: Math.max(0, (data.dueKop || 0) - (data.paidKop || 0)),
    });
    await ensureInvoicePaymentsCache(true);
    if (typeof openDetail === 'function') openDetail(orderId);
  } catch (e) {
    alert(invoicePaymentErrorMessage(e));
  }
}

function wireAdminInvoicePayments(orderId) {
  const root = document.querySelector('#detail-form');
  if (!root) return;
  root.querySelectorAll('.inv-pay-date').forEach((inp) => {
    inp.oninput = () => {
      if (typeof maskRuDateInput === 'function') inp.value = maskRuDateInput(inp.value);
    };
  });
  root.querySelectorAll('.inv-pay-submit').forEach((btn) => {
    btn.onclick = () => {
      const form = btn.closest('.inv-pay-mark-form');
      if (!form) return;
      const oid = form.getAttribute('data-order-id') || orderId;
      const ik = form.getAttribute('data-invoice-key') || 'main';
      submitInvoicePaymentMark(oid, ik, form);
    };
  });
  root.querySelectorAll('.inv-pay-del').forEach((btn) => {
    btn.onclick = () => {
      deleteInvoicePaymentMark(
        btn.getAttribute('data-order-id') || orderId,
        btn.getAttribute('data-invoice-key') || 'main',
        btn.getAttribute('data-payment-id')
      );
    };
  });
}

/** Суммы долга по ИНН для таблицы (тестируемая обёртка). */
function customerDebtTableRow(issuedKop, paidKop) {
  const issued = Math.max(0, Math.round(Number(issuedKop) || 0));
  const paid = Math.max(0, Math.round(Number(paidKop) || 0));
  const debt = Math.max(0, issued - paid);
  return { issuedKop: issued, paidKop: paid, debtKop: debt };
}

function adminCustomerDebtsTableHtml(customers) {
  const rows = (customers || []).slice().sort((a, b) =>
    String(a.customerName || '').localeCompare(String(b.customerName || ''), 'ru')
  );
  if (!rows.length) {
    return '<p class="hint">Нет выставленных счетов или данные ещё загружаются.</p>';
  }
  const body = rows
    .map((c, idx) => {
      const inn = esc(c.customerInn || '—');
      const name = esc(c.customerName || '—');
      const issued = fmt(kopToRub(c.issuedKop));
      const paid = fmt(kopToRub(c.paidKop));
      const debt = fmt(kopToRub(c.debtKop));
      const invs = (c.invoices || [])
        .map((inv) => {
          const st = esc(inv.status || INVOICE_PAYMENT_STATUS.UNPAID);
          return `<tr>
          <td>${esc(inv.number || '—')}</td>
          <td>${esc(inv.orderId || '')}</td>
          <td>${esc(inv.invoiceKey === 'supplement' ? 'доплата' : 'основной')}</td>
          <td>${esc(fmt(kopToRub(inv.dueKop)))} ₽</td>
          <td>${esc(fmt(kopToRub(inv.paidKop)))} ₽</td>
          <td><span class="${invoicePaymentStatusClass(inv.status)}">${st}</span></td>
        </tr>`;
        })
        .join('');
      return `<tbody class="inv-debt-group">
      <tr class="inv-debt-head" data-debt-toggle="${idx}">
        <td><button type="button" class="link inv-debt-expand" aria-expanded="false" data-debt-toggle="${idx}">▸</button> ${inn}</td>
        <td>${name}</td>
        <td>${issued} ₽</td>
        <td>${paid} ₽</td>
        <td><strong>${debt} ₽</strong></td>
      </tr>
      <tr class="inv-debt-detail" data-debt-detail="${idx}" hidden><td colspan="5">
        <table class="inv-debt-inv-table"><thead><tr><th>Счёт</th><th>Заказ</th><th>Вид</th><th>Выставлено</th><th>Оплачено</th><th>Статус</th></tr></thead>
        <tbody>${invs || '<tr><td colspan="6" class="hint">Нет счетов</td></tr>'}</tbody></table>
      </td></tr>
    </tbody>`;
    })
    .join('');
  return `<table class="inv-debt-table"><thead><tr><th>ИНН</th><th>Заказчик</th><th>Выставлено</th><th>Оплачено</th><th>Долг</th></tr></thead>${body}</table>`;
}

function wireAdminCustomerDebtsTable() {
  document.querySelectorAll('.inv-debt-expand').forEach((btn) => {
    btn.onclick = () => {
      const idx = btn.getAttribute('data-debt-toggle');
      const row = document.querySelector(`tr.inv-debt-detail[data-debt-detail="${idx}"]`);
      if (!row) return;
      const open = row.hidden;
      row.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? '▾' : '▸';
    };
  });
}
