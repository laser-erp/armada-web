/* ============================ экспорт CSV / XLS ============================ */

function paycalExportColumns(rows) {
  return (rows || []).map((r) => {
    const notes = (r.scansNotes || []).map((n) => `${n.at ? paycalDateRu(n.at) + ' ' : ''}${n.text}`).join('; ');
    return [
      r.orderSeq != null ? r.orderSeq : '',
      r.tripDateRu || paycalDateRu(r.tripDate),
      r.customerName || '',
      paycalRub(r.amountKop).replace(/\u00a0/g, ' '),
      r.termsText || '',
      r.docsSentRu || '',
      r.docsReceivedRu || '',
      r.dueDate ? paycalDateRu(r.dueDate) + (r.dueSource === 'override' ? ' (вручную)' : '') : '',
      r.paidAt ? paycalDateRu(r.paidAt) : '',
      r.statusLabel || '',
      r.termDays != null ? r.termDays : '',
      r.trackNo || '',
      r.postCostKop != null ? paycalRub(r.postCostKop).replace(/\u00a0/g, ' ') : '',
      notes,
      r.promisedDateRu || '',
      r.postOnlineKop != null ? paycalRub(r.postOnlineKop).replace(/\u00a0/g, ' ') : '',
      paycalRub(r.paidKop).replace(/\u00a0/g, ' '),
      paycalRub(r.remainingKop).replace(/\u00a0/g, ' '),
      r.deliveryStatusLabel || '',
      r.externalInvoiceNo || '',
      r.actNo || '',
      r.note || '',
      r.calendarId || '',
      r.externalKey || '',
    ];
  });
}
const PC_EXPORT_HEAD = [
  '№ заказа за день', 'Дата рейса', 'Заказчик', 'Сумма, ₽', 'Условие оплаты', 'Отправка документов',
  'Получение контрагентом', 'Срок оплаты', 'Дата оплаты', 'Статус', 'Дней на оплату (раб.)', 'Трек-номер Почты России',
  'Почта, ₽', 'Фото документов по e-mail', 'Обещанная дата оплаты', 'С баланса Почты, ₽', 'Оплачено, ₽', 'Остаток, ₽',
  'Статус письма', 'Внешний счёт (Точка)', 'Акт (Точка)', 'Комментарий', 'Календарь ID', 'Внешний ключ',
];
function paycalCsv(rows) {
  const q = (v) => {
    const s = String(v == null ? '' : v);
    return /[;"\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [PC_EXPORT_HEAD.map(q).join(';')];
  for (const row of paycalExportColumns(rows)) lines.push(row.map(q).join(';'));
  return `\ufeff${lines.join('\r\n')}\r\n`;
}
function paycalXlsHtml(rows) {
  const th = PC_EXPORT_HEAD.map((h) => `<th>${esc(h)}</th>`).join('');
  const trs = paycalExportColumns(rows).map((vals) => `<tr>${vals.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('');
  return `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><title>Платёжный календарь</title></head><body><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
}


function paycalExport(kind) {
  const rows = paycalVisibleRows();
  if (!rows.length) { paycalToast('Нет строк для экспорта', 'err'); return; }
  const stamp = (paycalTodayIso()).split('-').reverse().join('.');
  let blob;
  let name;
  if (kind === 'xls') {
    blob = new Blob(['\ufeff', paycalXlsHtml(rows)], { type: 'application/vnd.ms-excel;charset=utf-8' });
    name = `Платёжный_календарь_${stamp}.xls`;
  } else {
    blob = new Blob([paycalCsv(rows)], { type: 'text/csv;charset=utf-8' });
    name = `Платёжный_календарь_${stamp}.csv`;
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (_) {} }, 400);
    paycalToast(`Экспорт ${kind.toUpperCase()}: ${rows.length} строк`, 'ok');
  } catch (e) {
    paycalToast('Не удалось сформировать файл экспорта', 'err');
  }
}
