/* ============================ фильтры/итоги (чистые) ============================ */

function paycalRowMatchesFilter(row, filter, todayIso) {
  if (!row) return false;
  const tomorrow = paycalAddDays(todayIso, 1);
  // 27.12: оплаченные строки не попадают в «Сегодня»/«Завтра» — оплата уже прошла
  const notPaid = row.status !== 'paid' && row.paymentState !== 'paid';
  switch (filter || 'all') {
    case 'all': return true;
    case 'overdue': return row.status === 'overdue' || !!row.isOverdue;
    case 'today': return notPaid && row.dueDate === todayIso;
    case 'tomorrow': return notPaid && row.dueDate === tomorrow;
    case 'in_progress': return row.status === 'in_progress';
    case 'waiting_receipt': return row.status === 'waiting_receipt';
    case 'waiting_docs': return row.status === 'waiting_docs';
    case 'paid': return row.status === 'paid';
    case 'cash': return !!row.isCash || row.status === 'cash';
    case 'no_term': return row.status === 'no_term' || row.status === 'prepay';
    case 'partial': return row.status === 'partial';
    default: return true;
  }
}

function paycalFilterCounts(rows, todayIso) {
  const out = {};
  for (const [id] of PC_FILTERS) {
    out[id] = (rows || []).filter((r) => paycalRowMatchesFilter(r, id, todayIso)).length;
  }
  return out;
}

function paycalRowHaystack(row) {
  return [
    row.orderSeq, row.customerName, row.customerInn, row.termsText, row.trackNo,
    row.externalInvoiceNo, row.actNo, row.note, row.calendarId,
    row.legacy && row.legacy.sourceRow, row.legacy && row.legacy.billNo,
    row.payments && row.payments.length ? row.payments.map((p) => p.comment || '').join(' ') : '',
  ].map((x) => String(x == null ? '' : x)).join(' ').toLowerCase();
}

/** Фильтр для витрины: чип + поиск + «связанные с АРМАДОЙ» + период (по сроку/рейсу). */
function paycalFilteredRows(rows, f) {
  const ff = f || {};
  const todayIso = ff.todayIso || paycalTodayIso();
  const from = paycalParseInputDate(ff.from || '');
  const to = paycalParseInputDate(ff.to || '');
  const parts = String(ff.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (rows || []).filter((r) => {
    if (!paycalRowMatchesFilter(r, ff.filter || 'all', todayIso)) return false;
    if (ff.linked === 'armada' && !(r.orderId || r.invoiceId)) return false;
    if (ff.linked === 'legacy' && (r.orderId || r.invoiceId)) return false;
    if (from || to) {
      const d = String(ff.dateBy === 'trip' ? r.tripDate || '' : r.dueDate || '');
      if (!d) return false;
      if (from && d < from) return false;
      if (to && d > to) return false;
    }
    if (parts.length) {
      const hay = paycalRowHaystack(r);
      if (!parts.every((p) => hay.includes(p))) return false;
    }
    return true;
  });
}
