/* Задачи для закрытых заказов без строки календаря (с 28.12.2026) и «Рассчитать заказ» (итоговая стоимость). */
const TASKS_CLOSED_SINCE = '2026-12-28'; // новые задачи только для закрытых с этой даты (МСК); старые заказы не заливать

function tasksClosedDay(o){
  const t = Date.parse(String((o && o.closedAt) || ''));
  return Number.isFinite(t) ? new Date(t + 3 * 3600000).toISOString().slice(0, 10) : '';
}
function tasksClosedHasAct(o, inv, row){
  return [o && o.actNo, o && o.externalActId, row && row.actNo, row && row.externalActId,
    inv && inv.actNo, inv && inv.externalActId, inv && inv.tochkaActNumber, inv && inv.tochkaActId]
    .some(v => String(v == null ? '' : v).trim() !== '');
}
function tasksClosedCash(o, inv, row){
  if (row) return !!(row.isCash || row.termKind === 'cash' || (o && o.paymentForm === 'cash'));
  const kind = String((inv && (inv.invoiceKind || inv.kind)) || '');
  return !!(o && o.paymentForm === 'cash') || kind === 'cash-no-invoice' || kind === 'cash';
}
function tasksClosedSkipDocs(o, inv){
  if (o && (o.paymentForm === 'cash' || o.docsRequired === false || o.termKind === 'none')) return true;
  const kind = String((inv && (inv.invoiceKind || inv.kind)) || '');
  return kind === 'cash-no-invoice' || kind === 'cash';
}
function tasksClosedPayKop(o, price){
  const rem = Number(o && o.remainingKop);
  return Number.isFinite(rem) ? Math.max(0, rem) : Math.max(0, Math.round((Number(price) || 0) * 100));
}
function tasksClosedPaid(o){ return !!(o && (o.paymentState === 'paid' || o.paid === true)); }
function tasksClosedDue(o, inv){
  const d = (o && (o.dueDate || o.paymentDueDate)) || (inv && inv.dueDate) || '';
  return /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? String(d).slice(0, 10) : '';
}
function tasksClosedCustomer(o){ return String((o && o.customer) || ''); }

/** Цепочка «без строки календаря», как в боте: счёт → акт → документы → трек → оплата. */
function tasksClosedChain(o, inv, price, today){
  const out = [];
  if (!inv) return out;
  const cash = tasksClosedCash(o, inv, null);
  const skipAct = cash || (o && (o.docsRequired === false || o.termKind === 'none'));
  const hasAct = tasksClosedHasAct(o, inv, null);
  if (!skipAct && !hasAct) {
    out.push({ key: o.id + ':act', type: 'act', tag: 'документы', title: 'Акт выполненных работ',
      note: [tasksClosedCustomer(o), 'счёт ' + (tasksInvoiceNo(inv, null) ? '№' + tasksInvoiceNo(inv, null) : 'выставлен'), 'акт не готов'].filter(Boolean).join(' · ') });
    return out;
  }
  const skipDocs = tasksClosedSkipDocs(o, inv);
  const docsSent = String((o && o.docsSentAt) || '');
  if (!skipDocs && !docsSent) {
    out.push({ key: o.id + ':docs', type: 'docs', tag: 'документы', title: 'Отправить документы',
      note: [tasksClosedCustomer(o), 'счёт и акт готовы', 'документы не отправлены'].filter(Boolean).join(' · ') });
    return out;
  }
  const track = String((o && o.trackNo) || '');
  if (!skipDocs && !track) {
    out.push({ key: o.id + ':track', type: 'track', tag: 'документы', title: 'Вписать трек-номер',
      note: [tasksClosedCustomer(o), 'документы отправлены ' + tasksRu(docsSent), 'нужен трек-номер'].filter(Boolean).join(' · ') });
    return out;
  }
  if (tasksClosedPaid(o)) return out;
  const amountKop = tasksClosedPayKop(o, price);
  if (!(amountKop > 0)) return out;
  if (cash) {
    out.push({ key: o.id + ':cash', type: 'cash', tag: 'оплата', title: 'Получить оплату',
      note: ['Наличные', tasksClosedCustomer(o), tasksRubFromKop(amountKop)].filter(Boolean).join(' · '), amountKop });
    return out;
  }
  const due = tasksClosedDue(o, inv);
  if (due) {
    const overdue = due < today;
    out.push({ key: o.id + ':pay:' + due, type: 'payment', tag: 'оплата',
      title: overdue ? 'Просрочено: получить оплату' : (due === today ? 'Ждём оплату (срок сегодня)' : 'Ждём оплату'),
      note: [tasksClosedCustomer(o), tasksRubFromKop(amountKop), 'срок ' + tasksRu(due)].filter(Boolean).join(' · '),
      amountKop, dueDate: due, overdue });
  } else {
    out.push({ key: o.id + ':pay', type: 'payment', tag: 'оплата', title: 'Получить оплату',
      note: [tasksClosedCustomer(o), tasksRubFromKop(amountKop)].filter(Boolean).join(' · '), amountKop });
  }
  return out;
}

/** Доп. задачи: «Рассчитать заказ» (подтвердить стоимость) и цепочка для закрытых без строки календаря. */
function tasksClosedExtras(o, inv, row, price, today){
  if (!o || !o.closedAt) return [];
  const out = [];
  const isNew = tasksClosedDay(o) >= TASKS_CLOSED_SINCE;
  const needCalc = typeof orderCalcRequired === 'function'
    ? orderCalcRequired(o) : (isNew && o.botStatus !== 'payment' && !o.calcAt);
  if (price > 0 && needCalc) {
    out.push({ key: o.id + ':calc-final', type: 'calc', tag: 'расчёт', title: 'Рассчитать заказ',
      note: [tasksMoscow(o.closedAt), tasksClosedCustomer(o), 'укажите стоимость'].filter(Boolean).join(' · ') });
  }
  if (!row && isNew && price > 0) out.push(...tasksClosedChain(o, inv, price, today));
  return out;
}
