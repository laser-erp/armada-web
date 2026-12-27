/* ============================ рендер: таблица ============================ */

function paycalTermBadge(row) {
  const parts = [];
  if (row.termKind === 'cash' || row.isCash) parts.push('<b>наличные</b>');
  else if (row.termKind === 'none') parts.push('без срока');
  else if (row.termKind === 'needs_terms') parts.push('срок не задан');
  else if (row.termKind === 'prepay') parts.push('предоплата');
  else if (row.termKind === 'fact') parts.push('по факту');
  else if (row.termKind === 'calendar') parts.push(`<b>${row.termDays != null ? row.termDays : '?'} календ. дн.</b>`);
  else if (row.termDays != null) parts.push(`<b>${row.termDays} раб. дн.</b>`);
  if (row.countFrom === 'trip_end') parts.push('от окончания');
  else if (row.countFrom === 'invoice_date') parts.push('от счёта');
  if (!parts.length) return '';
  return `<span class="pc-term-badge">${parts.join(' · ')}</span>`;
}

function paycalDocSentCell(row) {
  if (row.docsRequired === false || row.deliveryChannel === 'none') return '<span class="pc-doc-none">не требуется</span>';
  if (row.docsSentRu) {
    let h = `<span class="pc-doc-ok">✓ ${esc(row.docsSentRu)}</span>`;
    if (row.channelLabel) h += `<span class="pc-doc-ch">${esc(row.channelLabel)}</span>`;
    return h;
  }
  return '<span class="pc-doc-wait">не отправлены</span>';
}
function paycalDocGotCell(row) {
  if (row.docsRequired === false || row.deliveryChannel === 'none') return '<span class="pc-doc-none">—</span>';
  if (row.docsReceivedRu) return `<span class="pc-doc-ok">✓ ${esc(row.docsReceivedRu)}</span>`;
  if (row.docsSentRu) return '<span class="pc-doc-wait">ждём</span>';
  return '<span class="pc-doc-none">—</span>';
}

function paycalDueRel(row, todayIso) {
  if (!row || !row.dueDate) return '';
  // 27.12: оплачено — не показываем «завтра»/«через N дн.» (срок уже неактуален)
  if (row.status === 'paid' || row.paymentState === 'paid') return '';
  const diff = paycalDiffDays(todayIso, row.dueDate);
  if (diff == null) return '';
  if (diff === 0) return 'сегодня';
  if (diff === 1) return 'завтра';
  if (diff === -1) return 'просрочено 1 дн.';
  if (diff < 0) return `просрочено ${Math.abs(diff)} дн.`;
  return `через ${diff} дн.`;
}

function paycalDueCell(row, todayIso) {
  if (row.dueDate) {
    const overdue = row.dueDate < todayIso && row.paymentState !== 'paid';
    let h = `<span class="pc-due-date${overdue ? ' overdue' : ''}">${esc(row.dueDateRu || paycalDateRu(row.dueDate))}</span>`;
    if (row.dueSource === 'override') h += '<span class="pc-due-manual">вручную</span>';
    h += `<span class="pc-due-rel">${esc(paycalDueRel(row, todayIso))}</span>`;
    return h;
  }
  if (row.paymentState === 'paid') return `<span class="pc-due-rel">оплачено${row.paidAt ? ' ' + esc(paycalDateRu(row.paidAt)) : ''}</span>`;
  if (row.dueWaitingFor) return `<span class="pc-due-pending">ждём: ${esc(row.dueWaitingFor)}</span>`;
  if (row.status === 'cash') return '<span class="pc-due-pending">наличные</span>';
  if (row.status === 'paid') return '<span class="pc-due-rel">оплачено</span>';
  return '<span class="pc-due-pending">срок не задан</span>';
}

function paycalStatusChipHtml(row) {
  const tone = row.statusTone || (row.status === 'paid' ? 'ok' : row.status === 'overdue' ? 'danger' : 'muted');
  const label = row.statusLabel || row.status || '';
  return `<span class="pc-status-chip pc-tone-${esc(tone)}">${esc(label)}</span>`;
}

function paycalPayCell(row) {
  if (row.paymentState === 'paid') {
    return `<span class="pc-pay-date">${esc(paycalDateRu(row.paidAt) || 'оплачено')}</span>`;
  }
  if (row.paymentState === 'partial') {
    const last = row.payments && row.payments.length ? row.payments[row.payments.length - 1] : null;
    return `<span class="pc-pay-date">${esc(paycalRub(row.paidKop))}</span><span class="pc-due-rel">остаток ${esc(paycalRub(row.remainingKop))}${last && last.paidAt ? ' · ' + esc(paycalDateRu(last.paidAt)) : ''}</span>`;
  }
  return '<span class="pc-pay-none">—</span>';
}

function paycalRowHtml(row, opts) {
  const todayIso = (opts && opts.todayIso) || paycalTodayIso();
  const canEdit = !!(opts && opts.canEdit);
  const paid = row.paymentState === 'paid';
  const tomorrowIso = paycalAddDays(todayIso, 1);
  // напоминания-подсветка: просрочено (красная), сегодня (янтарная), завтра (голубая)
  const soonCls = paid ? '' : row.isOverdue || row.status === 'overdue' ? 'is-overdue' : row.dueDate === todayIso ? 'is-today' : row.dueDate === tomorrowIso ? 'is-tomorrow' : '';
  const cls = ['', soonCls, paid ? 'is-paid' : ''].filter(Boolean).join(' ');
  const id = esc(row.calendarId || '');
  const seq = row.orderSeq != null && row.orderSeq !== '' ? esc(row.orderSeq) : '—';
  const orderLink = row.orderId ? ' <span class="pc-track-ch" title="Связан с заказом АРМАДЫ">АРМАДА</span>' : '';
  const sumCell = `<b>${paycalRub(row.amountKop)}</b>${row.paymentState === 'partial' ? `<small>оплачено ${paycalRub(row.paidKop)} · остаток ${paycalRub(row.remainingKop)}</small>` : ''}`;
  const scans = (row.scansNotes || []).map((n) => `<div class="pc-scan-line">${n.at ? esc(paycalDateRu(n.at)) + ' ' : ''}${esc(n.text)}</div>`).join('');
  const actions = [
    `<button type="button" class="pc-icon-btn" data-pc-edit="${id}" title="Открыть строку" aria-label="Открыть строку"><svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button>`,
    canEdit && !paid ? `<button type="button" class="pc-pay-btn" data-pc-pay="${id}">Оплатить</button>` : '',
  ].join('');
  return `<tr class="${cls}" data-pc-open="${id}">
    <td class="pc-col-num">${seq}${orderLink}</td>
    <td class="pc-col-date">${esc(row.tripDateRu || paycalDateRu(row.tripDate) || '—')}</td>
    <td class="pc-col-cust"><b title="${esc(row.customerName || '')}">${esc(row.customerName || '—')}</b>${row.customerInn ? `<span>ИНН ${esc(row.customerInn)}</span>` : ''}</td>
    <td class="pc-col-sum">${sumCell}</td>
    <td class="pc-col-terms"><div class="pc-terms-text" title="${esc(row.termsText || '')}">${esc(row.termsText || '—')}</div>${paycalTermBadge(row)}</td>
    <td class="pc-col-doc">${paycalDocSentCell(row)}</td>
    <td class="pc-col-doc">${paycalDocGotCell(row)}</td>
    <td class="pc-col-due">${paycalDueCell(row, todayIso)}</td>
    <td class="pc-col-pay">${paycalPayCell(row)}</td>
    <td class="pc-col-status">${paycalStatusChipHtml(row)}</td>
    <td class="pc-col-num">${row.termDays != null ? esc(row.termDays) : '—'}</td>
    <td class="pc-col-track">${row.trackNo ? `<span class="pc-track-num">${esc(row.trackNo)}</span>` : '<span class="pc-track-ch">—</span>'}${row.deliveryStatusLabel ? `<span class="pc-track-ch">${esc(row.deliveryStatusLabel)}</span>` : ''}</td>
    <td class="pc-col-sum">${row.postCostKop != null ? esc(paycalRub(row.postCostKop)) : '—'}</td>
    <td class="pc-col-scans">${scans || '<span class="pc-track-ch">—</span>'}</td>
    <td class="pc-col-date">${row.promisedDateRu ? esc(row.promisedDateRu) : '—'}</td>
    <td class="pc-col-sum">${row.postOnlineKop != null ? esc(paycalRub(row.postOnlineKop)) : '—'}</td>
    <td class="pc-col-actions"><span class="pc-row-actions">${actions}</span></td>
  </tr>`;
}

function paycalTableHeadHtml() {
  return `<thead><tr>
    <th>№ заказа</th><th>Дата рейса</th><th>Заказчик</th><th>Сумма, ₽</th><th>Условие оплаты</th>
    <th>Отправка</th><th>Получение</th><th>Срок оплаты</th><th>Дата оплаты</th><th>Статус</th><th>Дней</th>
    <th>Трек</th><th>Почта ₽</th><th>Сканы/фото</th><th>Обещ. дата</th><th>С баланса</th><th></th>
  </tr></thead>`;
}


function paycalIsMobile(){
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 800px)').matches;
}
function paycalMobileTabsHtml(rows, todayIso){
  const defs = [['overdue','Просрочено'],['today','Сегодня'],['tomorrow','Завтра'],['in_progress','Срок идёт'],['all','Все']];
  const counts = paycalFilterCounts(rows, todayIso);
  return `<div class="pc-m-tabs" role="tablist">${defs.map(([id,label])=>{
    const n = counts[id] || 0;
    return `<button type="button" class="pc-m-tab${_pcFilter===id?' on':''}" data-pc-chip="${id}" role="tab" aria-selected="${_pcFilter===id?'true':'false'}">${esc(label)} <b>${n}</b></button>`;
  }).join('')}</div>`;
}
function paycalMobileCardHtml(row, opts){
  const todayIso = (opts && opts.todayIso) || paycalTodayIso();
  const paid = row.paymentState === 'paid';
  const tomorrowIso = paycalAddDays(todayIso, 1);
  const soonCls = paid ? 'is-paid' : row.isOverdue || row.status === 'overdue' ? 'is-overdue' : row.dueDate === todayIso ? 'is-today' : row.dueDate === tomorrowIso ? 'is-tomorrow' : '';
  const id = esc(row.calendarId || '');
  const seq = row.orderSeq != null && row.orderSeq !== '' ? esc(row.orderSeq) : '—';
  const trip = esc(row.tripDateRu || paycalDateRu(row.tripDate) || '—');
  const due = row.dueDate ? esc(row.dueDateRu || paycalDateRu(row.dueDate)) : '—';
  const rel = paycalDueRel(row, todayIso);
  const inn = row.customerInn ? `<div class="pc-mcard-inn">ИНН ${esc(row.customerInn)}</div>` : '';
  const doc = paycalDocGotCell(row);
  const partial = row.paymentState === 'partial' ? `<div class="pc-mcard-note">оплачено ${esc(paycalRub(row.paidKop))} · остаток ${esc(paycalRub(row.remainingKop))}</div>` : '';
  return `<article class="pc-mcard ${soonCls}" data-pc-open="${id}">
    <div class="pc-mcard-top"><b class="pc-mcard-sum">${esc(paycalRub(row.amountKop))}</b>${paycalStatusChipHtml(row)}</div>
    <div class="pc-mcard-name" title="${esc(row.customerName || '')}">${esc(row.customerName || '—')}</div>
    ${inn}${partial}
    <div class="pc-mcard-meta"><span>№${seq} · рейс <b>${trip}</b></span><span>срок <b>${due}</b></span>${rel?`<span class="pc-mcard-rel">${esc(rel)}</span>`:''}</div>
    <div class="pc-mcard-foot"><span>${doc}</span></div>
    <span class="pc-mcard-chev" aria-hidden="true">›</span>
  </article>`;
}
function paycalMobileCardsHtml(rows, opts){
  return `<div class="pc-mcards">${rows.map((r)=>paycalMobileCardHtml(r,opts)).join('')}</div>`;
}
function paycalMobileTableHtml(rows, opts){
  const todayIso = (opts && opts.todayIso) || paycalTodayIso();
  const body = rows.map((row)=>{
    const id = esc(row.calendarId || '');
    const seq = row.orderSeq != null && row.orderSeq !== '' ? esc(row.orderSeq) : '—';
    const trip = esc(row.tripDateRu || paycalDateRu(row.tripDate) || '—');
    const due = row.dueDate ? esc(row.dueDateRu || paycalDateRu(row.dueDate)) : '—';
    const side = `<div class="pc-mtable-sub">№${seq} · рейс ${trip}</div>`;
    return `<tr data-pc-open="${id}">
      <td class="pc-mtable-sum"><b>${esc(paycalRub(row.amountKop))}</b></td>
      <td class="pc-mtable-cust"><b title="${esc(row.customerName || '')}">${esc(row.customerName || '—')}</b>${side}</td>
      <td class="pc-mtable-due">${due}</td>
      <td class="pc-mtable-status">${paycalStatusChipHtml(row)}</td>
    </tr>`;
  }).join('');
  return `<div class="pc-card pc-mtable-card"><table class="pc-mtable"><thead><tr><th>Сумма</th><th>Заказчик</th><th>Срок</th><th>Статус</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function paycalTableHtml(rows, opts) {
  if (_pcLoading && !(rows || []).length) return '<div class="pc-loading">Загрузка платёжного календаря…</div>';
  if (!(rows || []).length) {
    const canEdit = !!(opts && opts.canEdit);
    return `<div class="pc-empty"><b>Записей нет</b>Синхронизируйте календарь из заказов/счетов или добавьте строку вручную.
      <div class="pc-empty-actions">${canEdit ? '<button type="button" class="pc-btn pc-btn-primary pc-btn-sm" id="paycal-empty-sync">↻ Синхронизировать</button><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" id="paycal-empty-add">+ Строка</button>' : ''}</div></div>`;
  }
  const todayIso = (opts && opts.todayIso) || paycalTodayIso();
  if (paycalIsMobile()) {
    return _pcView === 'table' ? paycalMobileTableHtml(rows, { ...opts, todayIso }) : paycalMobileCardsHtml(rows, { ...opts, todayIso });
  }
  const body = rows.map((r) => paycalRowHtml(r, { ...opts, todayIso })).join('');
  return `<div class="pc-card pc-table-card">
    <div class="pc-table-head"><h2>Строки календаря</h2><span class="pc-total">Показано: <b>${rows.length}</b></span></div>
    <div class="pc-table-wrap"><table class="pc-table">${paycalTableHeadHtml()}<tbody>${body}</tbody></table></div>
  </div>`;
}
