/* Платёжный календарь в /a (task-42, этап 1 MVP).
 * Экран: KPI (ожидается/просрочено/оплачено за месяц/всего открытых), фильтры/поиск, таблица A–Q,
 * дровер строки (условие/срок, документы/трек/сканы, счёт/акт бота, оплаты, комментарий),
 * отметки и оплаты через API `/payments/calendar`, экспорт CSV/XLS, настройки праздников.
 * Данные — только из API (PB `app_payment_calendar`), не из /state; сервер считает срок/статусы/итоги. */
const PC_FILTERS = [
  ['all', 'Все'],
  ['overdue', 'Просрочено'],
  ['today', 'Сегодня'],
  ['tomorrow', 'Завтра'],
  ['in_progress', 'Срок идёт'],
  ['waiting_receipt', 'Ждут получения'],
  ['waiting_docs', 'Ожидают документы'],
  ['paid', 'Оплачено'],
  ['cash', 'Наличные'],
  ['no_term', 'Срок не задан'],
  ['partial', 'Частично'],
];
const PC_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const PC_TERM_KINDS = [
  ['workdays', 'Рабочие (банковские) дни'],
  ['calendar', 'Календарные дни'],
  ['month_day', 'До N-го числа следующего месяца'],
  ['fact', 'По факту (от документов)'],
  ['prepay', 'Предоплата'],
  ['none', 'Без срока'],
  ['needs_terms', 'Срок не задан (уточнить)'],
  ['cash', 'Наличные'],
];
const PC_COUNT_FROM = [
  ['docs_received', 'От получения документов (G)'],
  ['trip_end', 'От окончания перевозки (выгрузки)'],
  ['invoice_date', 'От даты счёта'],
  ['manual', 'Вручную (H)'],
];
const PC_CHANNELS = [
  ['', '— не указан —'],
  ['post', 'Почта России'],
  ['edo', 'ЭДО'],
  ['email_photo', 'Фото на e-mail'],
  ['none', 'Не требуется'],
];

let _pcRows = [];
let _pcSummary = null;
let _pcSettings = null;
let _pcAsOf = '';
let _pcFilter = 'all';
let _pcSearch = '';
let _pcLinked = 'all';
let _pcDateBy = 'due';
let _pcFrom = '';
let _pcTo = '';
let _pcDrawer = null;
let _pcLoading = false;
let _pcError = '';
let _pcWired = false;
let _pcHolidaysOpen = false;
let _pcToastTimer = null;
let _pcBusy = false;
let _pcView = 'cards';
let _pcMobileFiltersOpen = false;

/* ============================ утилиты ============================ */

function paycalPad2(n) { return String(n).padStart(2, '0'); }
function paycalTodayIso() { return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10); }
function paycalDateRu(iso) {
  const s = String(iso || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}
function paycalValidIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}
function paycalParseInputDate(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  if (m) {
    const iso = `${m[3]}-${paycalPad2(m[2])}-${paycalPad2(m[1])}`;
    return paycalValidIso(iso) ? iso : '';
  }
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return iso && paycalValidIso(iso[1]) ? iso[1] : '';
}
function paycalAddDays(iso, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(n || 0)));
  return `${d.getUTCFullYear()}-${paycalPad2(d.getUTCMonth() + 1)}-${paycalPad2(d.getUTCDate())}`;
}
function paycalDiffDays(fromIso, toIso) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fromIso || ''));
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(toIso || ''));
  if (!a || !b) return null;
  return Math.round((Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3])) - Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]))) / 86400000);
}

/** Копейки → «65 000 ₽» / «1 861,90 ₽». */
function paycalRub(kop, noSign) {
  const n = Math.round(Number(kop) || 0);
  const neg = n < 0;
  const abs = Math.abs(n);
  const rub = Math.floor(abs / 100);
  const rest = abs % 100;
  const body = String(rub).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (rest ? ',' + paycalPad2(rest) : '');
  return (neg ? '−' : '') + body + (noSign ? '' : '\u00a0₽');
}
/** «4 000,50» / «4000» → копейки (или null). */
function paycalRubToKop(v) {
  let s = String(v == null ? '' : v).replace(/\u00a0/g, ' ').replace(/[₽\s]/g, '').trim();
  if (!s) return null;
  s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}
function paycalKopToInput(kop) {
  if (kop == null || kop === '') return '';
  const n = Math.round(Number(kop) || 0);
  if (!n) return '0';
  const rub = Math.floor(n / 100);
  const rest = n % 100;
  return rest ? `${rub},${paycalPad2(rest)}` : String(rub);
}
function paycalMonthLabel(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
  if (!m) return '';
  return `${PC_MONTHS[Number(m[2]) - 1] || ''} ${m[1]}`;
}

/* ============================ фильтры/итоги (чистые) ============================ */

function paycalRowMatchesFilter(row, filter, todayIso) {
  if (!row) return false;
  const tomorrow = paycalAddDays(todayIso, 1);
  switch (filter || 'all') {
    case 'all': return true;
    case 'overdue': return row.status === 'overdue' || !!row.isOverdue;
    case 'today': return row.dueDate === todayIso;
    case 'tomorrow': return row.dueDate === tomorrow;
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

/* ============================ рендер: KPI / чипы ============================ */

function paycalKpiHtml(summary) {
  const s = summary || {};
  const rub = (k) => paycalRub(k);
  const card = (cls, label, value, hint) => `<div class="pc-kpi ${cls}"><div class="pc-kpi-label">${esc(label)}</div><div class="pc-kpi-value">${value}</div><p class="pc-kpi-hint">${hint}</p></div>`;
  return [
    card('kpi-accent', 'Ожидается', rub(s.expectedKop), `${s.openCount || 0} откр. · остаток к получению`),
    card('kpi-danger', 'Просрочено', rub(s.overdueKop), s.overdueCount ? `${s.overdueCount} строк(и) — срок прошёл` : 'просроченных нет'),
    card('kpi-ok', 'Оплачено за месяц', rub(s.paidMonthKop), `${s.paidMonthCount || 0} строк · ${esc(paycalMonthLabel(s.month))}`),
    card('kpi-blue', 'Всего открытых', rub(s.openKop), `${s.openCount || 0} строк · всего в календаре ${s.totalCount || 0}`),
  ].join('');
}

function paycalMiniHtml(summary, todayIso) {
  const s = summary || {};
  const rub = (k) => paycalRub(k);
  const item = (cls, label, count, kop) => `<span class="pc-mini ${cls}">${esc(label)}: <b>${count || 0}</b> · <b>${rub(kop)}</b></span>`;
  const items = [
    item('m-blue', 'Сегодня', s.todayCount, s.todayKop),
    item('', 'Завтра', s.tomorrowCount, s.tomorrowKop),
    item('m-warn', 'Ждут получения', s.waitingReceiptCount, s.waitingReceiptKop),
    item('m-danger', 'Документы не отправлены', s.docsNotSentCount, s.docsNotSentKop),
    item('', 'Наличные', s.cashCount, s.cashKop),
  ];
  // подсветка «напоминаний»: просрочено/сегодня/завтра уже в KPI; здесь — компактная строка
  return items.join('');
}

function paycalChipsHtml(rows, active, todayIso) {
  const counts = paycalFilterCounts(rows, todayIso);
  return PC_FILTERS.map(([id, label]) => {
    const n = counts[id] || 0;
    if (id === 'partial' && !n) return '';
    return `<button type="button" class="pc-chip-btn${active === id ? ' on' : ''}" data-pc-chip="${id}">${esc(label)} <span class="cnt">${n}</span></button>`;
  }).join('');
}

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

/* ============================ рендер: дровер ============================ */

function paycalOpts(list, current) {
  return (list || []).map(([v, label]) => `<option value="${esc(v)}"${String(current == null ? '' : current) === String(v) ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function paycalCalcHtml(row) {
  if (row.isNew) return '<div class="pc-calc-line">Заполните условие и дату получения документов (G) — сервер рассчитает срок по рабочим дням с праздниками РФ.</div>';
  const parts = [];
  if (row.dueDate) {
    const src = row.dueSource === 'override' ? 'вручную (H)' : 'авторасчёт';
    parts.push(`Срок: <b>${esc(row.dueDateRu || paycalDateRu(row.dueDate))}</b> — ${esc(src)}.`);
    if (row.dueSource === 'override' && row.dueAuto && row.dueAuto !== row.dueDate) parts.push(`Авторасчёт: ${esc(paycalDateRu(row.dueAuto))} (${esc(row.dueRule || '')}).`);
    else if (row.dueRule) parts.push(`Правило: ${esc(row.dueRule)}${row.dueBase ? `, база ${esc(paycalDateRu(row.dueBase))}` : ''}.`);
  } else if (row.dueWaitingFor) {
    parts.push(`Срок не начался: ждём <b>${esc(row.dueWaitingFor)}</b>.`);
    if (row.termKind !== 'none' && row.termKind !== 'needs_terms') parts.push(`Условие: ${row.termDays != null ? esc(row.termDays) + ' дн.' : 'дни не заданы'} (${row.termKind === 'calendar' ? 'календарные' : 'рабочие'}).`);
  } else if (row.status === 'cash') {
    parts.push('Наличные — срок не рассчитывается, в «ожидается/просрочено» не входит.');
  } else if (row.termKind === 'none') {
    parts.push('«Без срока» — срок не рассчитывается, не считается просрочкой.');
  } else if (row.termKind === 'needs_terms') {
    parts.push('Срок не задан — уточните условие или укажите дни/ручной срок.');
  } else {
    parts.push('Срок не рассчитан — проверьте условие и дату получения документов.');
  }
  return `<div class="pc-calc-line">${parts.join(' ')}</div>`;
}

function paycalExtDocHtml(row) {
  const has = row.hasExternalDoc || row.externalInvoiceNo || row.externalInvoiceId || row.actNo || row.externalActId;
  const inner = [];
  if (has) {
    if (row.externalInvoiceNo || row.externalInvoiceId) {
      inner.push(`<div class="pc-ext-row"><span>Счёт Точки (бот)</span><b>№ ${esc(row.externalInvoiceNo || '—')}${row.invoiceDate ? ' от ' + esc(paycalDateRu(row.invoiceDate)) : ''}${row.externalInvoiceStatus ? ' · ' + esc(row.externalInvoiceStatus) : ''}</b></div>`);
      if (row.externalInvoiceId) inner.push(`<div class="pc-ext-row"><span>UUID счёта</span><b>${esc(row.externalInvoiceId)}</b></div>`);
    }
    if (row.actNo || row.externalActId) {
      inner.push(`<div class="pc-ext-row"><span>Акт Точки (бот)</span><b>№ ${esc(row.actNo || '—')}${row.actDate ? ' от ' + esc(paycalDateRu(row.actDate)) : ''}${row.externalActStatus ? ' · ' + esc(row.externalActStatus) : ''}</b></div>`);
      if (row.externalActId) inner.push(`<div class="pc-ext-row"><span>UUID акта</span><b>${esc(row.externalActId)}</b></div>`);
    }
    if (row.externalSentAt) inner.push(`<div class="pc-ext-row"><span>Отправлен</span><b>${esc(paycalDateRu(row.externalSentAt))}</b></div>`);
  } else {
    inner.push('<div class="pc-ext-row"><span>Внешний счёт/акт</span><b>нет данных бота</b></div>');
  }
  if (row.invoiceId || row.orderId) {
    inner.push(`<div class="pc-ext-row"><span>Счёт АРМАДЫ</span><b>${row.invoiceId ? esc(row.invoiceId) + ' · ' + esc(row.invoiceKey || 'main') : 'не выставлен'}</b></div>`);
  }
  if (row.orderId) inner.push(`<div class="pc-ext-row"><span>Заказ АРМАДЫ</span><b>${esc(row.orderSeq != null ? '№ ' + row.orderSeq : row.orderId)}</b></div>`);
  if (row.contractId) inner.push(`<div class="pc-ext-row"><span>Договор</span><b>${esc(row.contractId)}</b></div>`);
  inner.push('<p class="pc-pay-hint">Бот продолжает выставлять и отправлять счёт/акт (Точка); АРМАДА видит и синхронизирует реквизиты. Для исторических строк счёт АРМАДЫ не создаётся — «Долги» не меняются.</p>');
  return `<div class="pc-ext-doc">${inner.join('')}</div>`;
}

function paycalPaymentsHtml(row, canEdit) {
  const pays = row.payments || [];
  const list = pays.length
    ? `<div class="pc-pay-list">${pays.map((p) => `<div class="pc-pay-item"><span><b>${esc(paycalRub(p.amountKop))}</b> <span class="pc-pay-meta">${esc(paycalDateRu(p.paidAt) || p.paidAt || '')}${p.comment ? ' · ' + esc(p.comment) : ''}</span></span>${canEdit ? `<button type="button" class="pc-pay-del" data-pc-del-payment="${esc(p.id || p.paymentId)}" title="Удалить оплату" aria-label="Удалить оплату">×</button>` : ''}</div>`).join('')}</div>`
    : '<p class="pc-pay-hint" style="margin-bottom:8px">Оплат пока нет.</p>';
  const totalsLine = `<p class="pc-pay-hint" style="margin:0 0 8px">Сумма ${esc(paycalRub(row.amountKop))} · оплачено ${esc(paycalRub(row.paidKop || 0))} · остаток ${esc(paycalRub(row.remainingKop != null ? row.remainingKop : row.amountKop))}</p>`;
  if (!canEdit) return totalsLine + list;
  const sourceNote = row.paymentSource === 'invoice'
    ? 'Связана со счётом АРМАДЫ: оплата попадёт в app_invoice_payments и будет видна в «Долгах» и карточке заказа.'
    : 'Строка без счёта АРМАДЫ (историческая/внешняя): оплата хранится в legacyPayments, «Долги» не меняются.';
  const todayRu = paycalDateRu(paycalTodayIso());
  const canPay = row.paymentState !== 'paid';
  if (!canPay) return list + totalsLine + `<p class="pc-pay-hint">${esc(sourceNote)}</p>`;
  const defaultAmount = paycalKopToInput(row.remainingKop != null ? row.remainingKop : row.amountKop);
  return `${list}${totalsLine}
    <div class="pc-pay-form">
      <div class="pc-field"><label for="pc-pay-amount">Сумма, ₽</label><input class="pc-input" id="pc-pay-amount" type="text" inputmode="decimal" placeholder="остаток" value="${esc(defaultAmount)}"></div>
      <div class="pc-field"><label for="pc-pay-date">Дата оплаты</label><input class="pc-input" id="pc-pay-date" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${esc(todayRu)}"></div>
      <div class="pc-field comment"><label for="pc-pay-comment">Комментарий</label><input class="pc-input" id="pc-pay-comment" type="text" placeholder="напр. платёжное поручение / банк" maxlength="200"></div>
      <button type="button" class="pc-btn pc-btn-primary pc-btn-sm" data-pc-add-payment="1">Отметить оплату</button>
    </div>
    <div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="payFull">Оплачено полностью (остаток, сегодня)</button></div>
    <p class="pc-pay-hint">${esc(sourceNote)} Частичные оплаты поддерживаются: сумма может быть меньше остатка.</p>`;
}

function paycalDrawerHtml(row, opts) {
  const o = opts || {};
  const canEdit = !!o.canEdit;
  const isNew = !!row.isNew;
  const settings = o.settings || {};
  const todayIso = o.todayIso || paycalTodayIso();
  const d = (iso) => esc(paycalDateRu(iso));
  const val = (v) => esc(v == null ? '' : v);
  const dis = canEdit ? '' : ' disabled';
  const sourceLabel = row.source === 'import' ? 'импорт Google-таблицы' : row.source === 'armada' ? 'АРМАДА (заказ/счёт)' : row.source === 'bot' ? 'бот' : row.source === 'manual' ? 'вручную' : (row.source || '—');
  const headSub = isNew
    ? '<span class="pc-src-badge">новая строка</span>'
    : `${paycalStatusChipHtml(row)} <span class="pc-src-badge">${esc(sourceLabel)}</span>${row.legacy && row.legacy.sourceRow ? ` <span class="pc-src-badge">строка ${esc(row.legacy.sourceRow)}</span>` : ''}${row.isHistorical ? ' <span class="pc-src-badge">историческая</span>' : ''}`;
  const orderBtn = row.orderId && typeof openDetail === 'function' ? `<button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-open-order="${esc(row.orderId)}">Открыть заказ</button>` : '';

  const secTerms = `<section class="pc-dsec">
    <h3>Условие и срок оплаты</h3>
    <div class="pc-grid2">
      <div class="pc-field"><label for="pc-f-amount">Сумма, ₽</label><input class="pc-input" id="pc-f-amount" type="text" inputmode="decimal" value="${esc(paycalKopToInput(row.amountKop))}"${dis}></div>
      <div class="pc-field"><label for="pc-f-orderSeq">№ заказа (A)</label><input class="pc-input" id="pc-f-orderSeq" type="text" inputmode="numeric" value="${val(row.orderSeq)}"${dis}></div>
      <div class="pc-field full"><label for="pc-f-termsText">Условие оплаты (E)</label><textarea class="pc-textarea" id="pc-f-termsText" rows="2"${dis}>${val(row.termsText)}</textarea></div>
      <div class="pc-field"><label for="pc-f-termKind">Вид срока</label><select class="pc-select" id="pc-f-termKind"${dis}>${paycalOpts(PC_TERM_KINDS, row.termKind || 'workdays')}</select></div>
      <div class="pc-field"><label for="pc-f-termDays">Дней на оплату (K)</label><input class="pc-input" id="pc-f-termDays" type="text" inputmode="numeric" value="${row.termDays != null ? esc(row.termDays) : ''}" placeholder="напр. 4"${dis}></div>
      <div class="pc-field"><label for="pc-f-countFrom">Считать от</label><select class="pc-select" id="pc-f-countFrom"${dis}>${paycalOpts(PC_COUNT_FROM, row.countFrom || 'docs_received')}</select></div>
      <div class="pc-field"><label for="pc-f-dueOverride">Ручной срок (H)</label><input class="pc-input" id="pc-f-dueOverride" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.dueOverride)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="dueToday">Сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="dueReset">Сбросить ручной</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-tripDate">Дата рейса (B)</label><input class="pc-input" id="pc-f-tripDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.tripDate)}"${dis}></div>
      <div class="pc-field"><label for="pc-f-tripEndDate">Окончание перевозки (выгрузка)</label><input class="pc-input" id="pc-f-tripEndDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.tripEndDate)}"${dis}><p class="hint">Для договоров «N б.д. с даты окончания перевозки»</p></div>
    </div>
    ${paycalCalcHtml(row)}
  </section>`;

  const secDocs = `<section class="pc-dsec">
    <h3>Документы, трек и почта</h3>
    <div class="pc-grid2">
      <div class="pc-field"><label for="pc-f-docsSentAt">Отправка документов (F)</label><input class="pc-input" id="pc-f-docsSentAt" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.docsSentAt)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="docsSentToday">Сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="docsSentYesterday">Вчера</button><button type="button" class="pc-quick-btn" data-pc-quick="edoToday">ЭДО — сегодня</button><button type="button" class="pc-quick-btn" data-pc-quick="notRequired">Не требуется</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-docsReceivedAt">Получение контрагентом (G)</label><input class="pc-input" id="pc-f-docsReceivedAt" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.docsReceivedAt)}"${dis}>
        ${canEdit ? '<div class="pc-quick-row"><button type="button" class="pc-quick-btn" data-pc-quick="docsReceivedToday">Получено сегодня</button></div>' : ''}
      </div>
      <div class="pc-field"><label for="pc-f-deliveryChannel">Канал доставки</label><select class="pc-select" id="pc-f-deliveryChannel"${dis}>${paycalOpts(PC_CHANNELS, row.deliveryChannel || '')}</select></div>
      <div class="pc-field"><label for="pc-f-trackNo">Трек-номер Почты России (M)</label><input class="pc-input" id="pc-f-trackNo" type="text" value="${val(row.trackNo)}" placeholder="14 цифр / ЭДО (не почта)"${dis}></div>
      <div class="pc-field"><label for="pc-f-postCostRub">Почта, ₽ (N)</label><input class="pc-input" id="pc-f-postCostRub" type="text" inputmode="decimal" value="${row.postCostKop != null ? esc(paycalKopToInput(row.postCostKop)) : ''}"${dis}></div>
      <div class="pc-field"><label for="pc-f-postOnlineRub">С баланса Почты, ₽ (Q)</label><input class="pc-input" id="pc-f-postOnlineRub" type="text" inputmode="decimal" value="${row.postOnlineKop != null ? esc(paycalKopToInput(row.postOnlineKop)) : ''}"${dis}></div>
      <div class="pc-field"><label for="pc-f-promisedDate">Обещанная дата оплаты (P)</label><input class="pc-input" id="pc-f-promisedDate" type="text" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${d(row.promisedDate)}"${dis}></div>
      <div class="pc-field"><label>Статус письма (из трека)</label><input class="pc-input" type="text" value="${val(row.deliveryStatusLabel || '—')}" disabled></div>
    </div>
    <div class="pc-field full" style="margin-top:9px"><label>Сканы / фото по e-mail (O) — журнал пометок (дописывается, не затирает прежние)</label>
      <div class="pc-scan-list">${(row.scansNotes || []).length ? row.scansNotes.map((n) => `<div class="pc-scan-item">${n.at ? `<span class="pc-scan-at">${esc(paycalDateRu(n.at))}</span>` : ''}${esc(n.text)}</div>`).join('') : '<p class="pc-pay-hint" style="margin:0">Пометок пока нет.</p>'}</div>
      ${canEdit ? `<div class="pc-scans-add"><input class="pc-input" id="pc-scan-note" type="text" placeholder="напр. 17.12 счёт и акт → e-mail заказчика" maxlength="500"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-add-scan="1">+ Пометка</button></div>` : ''}
    </div>
    <div class="pc-field full" style="margin-top:9px"><label for="pc-f-note">Комментарий</label><textarea class="pc-textarea" id="pc-f-note" rows="2" placeholder="служебная заметка (не уходит в бота)"${dis}>${val(row.note)}</textarea></div>
  </section>`;

  const secDoc = `<section class="pc-dsec"><h3>Счёт и акт (Точка / бот)</h3>${paycalExtDocHtml(row)}</section>`;

  const secPay = isNew ? '' : `<section class="pc-dsec" id="pc-pay-section"><h3>Оплаты</h3>${paycalPaymentsHtml(row, canEdit)}</section>`;

  const secMeta = isNew ? '' : `<section class="pc-dsec"><h3>Служебное</h3>
    <div class="pc-ext-doc">
      <div class="pc-ext-row"><span>externalKey</span><b>${val(row.externalKey)}</b></div>
      ${row.importBatchId ? `<div class="pc-ext-row"><span>Импорт (batch)</span><b>${esc(row.importBatchId)}</b></div>` : ''}
      ${row.legacy && row.legacy.sourceRow ? `<div class="pc-ext-row"><span>Строка Google-листа</span><b>${esc(row.legacy.sourceRow)}</b>${row.legacy.mainRow ? ` · L=${esc(row.legacy.mainRow)}` : ''}${row.legacy.billNo ? ` · счёт ${esc(row.legacy.billNo)}` : ''}</b></div>` : ''}
      <div class="pc-ext-row"><span>Обновлено</span><b>${esc(row.updatedAt ? String(row.updatedAt).replace('T', ' ').slice(0, 16) : '—')}</b></div>
      <div class="pc-ext-row"><span>Версия (rev)</span><b>${esc(row.rev != null ? row.rev : '—')}</b></div>
    </div></section>`;

  const foot = canEdit
    ? `<div class="pc-drawer-foot">
        <div class="pc-foot-actions">${orderBtn}${!isNew ? `<button type="button" class="pc-btn pc-btn-ghost pc-btn-sm" data-pc-archive="1">В архив</button>` : ''}</div>
        <div class="pc-foot-actions"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-close="1">Отмена</button><button type="button" class="pc-btn pc-btn-primary pc-btn-sm" data-pc-save="1">${isNew ? 'Добавить строку' : 'Сохранить'}</button></div>
      </div>`
    : `<div class="pc-drawer-foot"><div class="pc-foot-actions">${orderBtn}</div><div class="pc-foot-actions"><button type="button" class="pc-btn pc-btn-outline pc-btn-sm" data-pc-close="1">Закрыть</button></div></div>`;

  return `<div class="pc-drawer-head">
      <div><h2>${isNew ? 'Новая строка календаря' : esc(row.customerName || 'Строка календаря')}</h2><div class="pc-drawer-sub">${isNew ? 'ручная строка' : headSub}</div></div>
      <button type="button" class="pc-drawer-close" data-pc-close="1" aria-label="Закрыть">×</button>
    </div>
    <div class="pc-drawer-body">
      ${isNew ? '<section class="pc-dsec"><h3>Заказчик и сумма</h3><div class="pc-grid2"><div class="pc-field full"><label for="pc-f-customerName">Заказчик (C)</label><input class="pc-input" id="pc-f-customerName" type="text" value="" placeholder="ООО / ИП / ФИО" maxlength="500"></div></div></section>' : ''}
      ${secTerms}${secDocs}${secDoc}${secPay}${secMeta}
    </div>
    ${foot}`;
}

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

/* ============================ тост/рендер ============================ */

function paycalToast(msg, kind) {
  const el = document.getElementById('paycal-toast');
  if (!el) return;
  el.textContent = msg || '';
  el.className = `pc-toast ${kind || ''}`;
  el.hidden = !msg;
  if (_pcToastTimer) clearTimeout(_pcToastTimer);
  if (msg) _pcToastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}

function paycalFilterInputs() {
  return { filter: _pcFilter, q: _pcSearch, linked: _pcLinked, dateBy: _pcDateBy, from: _pcFrom, to: _pcTo, todayIso: _pcAsOf || paycalTodayIso() };
}
function paycalVisibleRows() {
  return paycalFilteredRows(_pcRows, paycalFilterInputs());
}

function paycalRenderFilters() {
  const host = document.getElementById('paycal-filters');
  if (!host) return;
  const todayIso = _pcAsOf || paycalTodayIso();
  const visible = paycalVisibleRows();
  const cur = (PC_FILTERS.find(([id]) => id === _pcFilter) || ['all', 'Все'])[1];
  const tabs = paycalIsMobile() ? paycalMobileTabsHtml(_pcRows, todayIso) : '';
  const view = paycalIsMobile() ? `<div class="pc-m-viewrow">
    <span class="pc-m-current">${esc(cur)} <b>${visible.length}</b></span>
    <div class="pc-m-viewtoggle"><button type="button" class="${_pcView==='cards'?'on':''}" data-pc-view="cards">Карточки</button><button type="button" class="${_pcView==='table'?'on':''}" data-pc-view="table">Таблица</button></div>
  </div>` : '';
  host.innerHTML = `${tabs}<div class="pc-card pc-filters${_pcMobileFiltersOpen?' mobile-open':''}">
    <div class="pc-chips" id="paycal-chips">${paycalChipsHtml(_pcRows, _pcFilter, todayIso)}</div>
    <div class="pc-search-row">
      <input class="pc-input pc-search" id="paycal-search" type="search" placeholder="Поиск: заказчик, № заказа/счёта, трек, комментарий…" value="${esc(_pcSearch)}" autocomplete="off">
      <button type="button" class="pc-btn pc-btn-outline pc-btn-sm pc-m-filter-btn" id="paycal-m-filter-btn">Фильтры</button>
      <select class="pc-select" id="paycal-linked" title="Связь с АРМАДОЙ">
        <option value="all"${_pcLinked === 'all' ? ' selected' : ''}>Все строки</option>
        <option value="armada"${_pcLinked === 'armada' ? ' selected' : ''}>Связаны с АРМАДОЙ</option>
        <option value="legacy"${_pcLinked === 'legacy' ? ' selected' : ''}>Исторические / внешние</option>
      </select>
      <select class="pc-select" id="paycal-date-by" title="По какой дате период">
        <option value="due"${_pcDateBy === 'due' ? ' selected' : ''}>Период по сроку</option>
        <option value="trip"${_pcDateBy === 'trip' ? ' selected' : ''}>Период по рейсу</option>
      </select>
      <input class="pc-input pc-date" id="paycal-from" type="text" inputmode="numeric" placeholder="с ДД.ММ.ГГГГ" value="${esc(_pcFrom)}">
      <input class="pc-input pc-date" id="paycal-to" type="text" inputmode="numeric" placeholder="по ДД.ММ.ГГГГ" value="${esc(_pcTo)}">
      <button type="button" class="pc-btn pc-btn-ghost pc-btn-sm" data-pc-reset="1">Сбросить</button>
    </div>
  </div>${view}`;
}

function paycalRenderHolidays() {
  const host = document.getElementById('paycal-holidays');
  if (!host) return;
  if (!_pcHolidaysOpen) { host.innerHTML = ''; return; }
  const s = _pcSettings || {};
  const stat = Array.isArray(s.staticHolidays) ? s.staticHolidays : [];
  const extra = Array.isArray(s.extraHolidays) ? s.extraHolidays : [];
  const hol = Array.isArray(s.holidays) ? s.holidays : [];
  const canSet = paycalCanEditSettings();
  const chips = hol.map((d) => `<span class="pc-hol${extra.includes(d) ? ' extra' : ''}">${esc(paycalDateRu(d))}</span>`).join('');
  const warn = (s.warnings || []).map((w) => `<p class="pc-hol-warn">${esc(w)}</p>`).join('');
  host.innerHTML = `<div class="pc-card pc-holidays">
    <h3>Праздники и нерабочие будни — ${hol.length} дат</h3>
    <p class="pc-hint" style="margin:0 0 8px;font-size:11.5px;color:var(--pc-muted)">Срок оплаты считается по рабочим дням (пн–пт) с учётом праздников РФ; 31.12.2026 — нерабочий. Статические даты 2026–2027 зашиты в API (${stat.length} шт.); дополнительные можно добавить ниже.</p>
    ${warn}
    <div class="pc-holidays-list">${chips}</div>
    ${canSet ? `<div class="pc-field"><label for="paycal-hol-extra">Дополнительные нерабочие будни (по одному на строку, ДД.ММ.ГГГГ)</label><textarea class="pc-textarea" id="paycal-hol-extra" rows="2" placeholder="напр. 03.01.2028">${esc(extra.map(paycalDateRu).join('\n'))}</textarea></div><div class="pc-quick-row"><button type="button" class="pc-btn pc-btn-primary pc-btn-sm" id="paycal-hol-save">Сохранить праздники</button></div>` : '<p class="pc-hint" style="font-size:11px;color:var(--pc-muted);margin:0">Изменять список праздников может руководитель кабинета или суперадмин.</p>'}
  </div>`;
}

function paycalRenderTable() {
  const host = document.getElementById('paycal-table');
  if (!host) return;
  const rows = paycalVisibleRows();
  const canEdit = paycalCanEdit();
  const todayIso = _pcAsOf || paycalTodayIso();
  host.innerHTML = paycalTableHtml(rows, { canEdit, todayIso });
  const emptySync = document.getElementById('paycal-empty-sync');
  if (emptySync) emptySync.onclick = () => paycalSync();
  const emptyAdd = document.getElementById('paycal-empty-add');
  if (emptyAdd) emptyAdd.onclick = () => paycalOpenDrawer('__new__', {});
}

function paycalRender() {
  const errEl = document.getElementById('paycal-error');
  if (errEl) errEl.innerHTML = _pcError ? `<div class="pc-error">${esc(_pcError)}</div>` : '';
  const sub = document.getElementById('paycal-sub');
  if (sub) {
    const hc = _pcSettings && Array.isArray(_pcSettings.holidays) ? _pcSettings.holidays.length : 29;
    sub.innerHTML = `Срок оплаты — <b>от получения документов</b>; по договорам «N б.д. с даты окончания перевозки» (напр., АртДекор) — <b>от выгрузки</b>. Праздники РФ: <b>${hc} дат</b> 2026–2027, рабочие субботы не учитываются. ${_pcAsOf ? `Данные на <b>${esc(paycalDateRu(_pcAsOf))}</b>.` : ''}`;
  }
  const kpi = document.getElementById('paycal-kpi');
  if (kpi) kpi.innerHTML = `<div class="pc-kpi-grid">${paycalKpiHtml(_pcSummary)}</div>`;
  const mini = document.getElementById('paycal-mini');
  if (mini) mini.innerHTML = `<div class="pc-mini-strip">${paycalMiniHtml(_pcSummary, _pcAsOf || paycalTodayIso())}</div>`;
  paycalRenderFilters();
  paycalRenderHolidays();
  paycalRenderTable();
  const canEdit = paycalCanEdit();
  ['paycal-add', 'paycal-sync'].forEach((id) => { const b = document.getElementById(id); if (b) b.style.display = canEdit ? '' : 'none'; });
  const hb = document.getElementById('paycal-holidays-btn');
  if (hb) {
    const hc = _pcSettings && Array.isArray(_pcSettings.holidays) ? _pcSettings.holidays.length : 29;
    hb.textContent = `Праздники (${hc})`;
  }
}

/* ============================ дровер: открыть/закрыть/обновить ============================ */

function paycalFindRow(id) {
  return _pcRows.find((r) => r.calendarId === id) || null;
}
function paycalBlankRow() {
  return {
    calendarId: '__new__', isNew: true, rev: 0, customerName: '', amountKop: 0, termsText: '', termKind: 'workdays',
    termDays: null, countFrom: 'docs_received', dueOverride: '', tripDate: '', tripEndDate: '', docsRequired: true,
    docsSentAt: '', docsReceivedAt: '', deliveryChannel: '', trackNo: '', deliveryStatus: '', postCostKop: null,
    postOnlineKop: null, scansNotes: [], promisedDate: '', note: '', isCash: false, payments: [], paymentSource: 'legacy',
    orderSeq: null, externalKey: '', legacy: {}, isNew: true, status: 'no_term', statusLabel: 'Срок не задан', statusTone: 'muted',
  };
}
function paycalRenderDrawer() {
  const drawer = document.getElementById('paycal-drawer');
  const overlay = document.getElementById('paycal-drawer-overlay');
  if (!drawer || !overlay) return;
  if (!_pcDrawer || !_pcDrawer.id) {
    drawer.hidden = true;
    overlay.hidden = true;
    drawer.innerHTML = '';
    return;
  }
  const isNew = _pcDrawer.id === '__new__';
  const row = isNew ? paycalBlankRow() : paycalFindRow(_pcDrawer.id);
  if (!row) { paycalCloseDrawer(); return; }
  drawer.innerHTML = paycalDrawerHtml(row, { canEdit: paycalCanEdit(), settings: _pcSettings, todayIso: _pcAsOf || paycalTodayIso() });
  drawer.hidden = false;
  overlay.hidden = false;
  if (_pcDrawer.focusPay) {
    _pcDrawer.focusPay = false;
    setTimeout(() => {
      const el = document.getElementById('pc-pay-amount');
      if (el) { try { el.scrollIntoView({ block: 'center' }); el.focus(); } catch (_) {} }
    }, 40);
  }
}
function paycalOpenDrawer(id, opts) {
  _pcDrawer = { id: id, focusPay: !!(opts && opts.focusPay) };
  paycalRenderDrawer();
}
function paycalCloseDrawer() {
  _pcDrawer = null;
  paycalRenderDrawer();
}

function paycalApplyRowResponse(res) {
  if (!res) return;
  if (res.summary) _pcSummary = res.summary;
  if (res.row) {
    const idx = _pcRows.findIndex((r) => r.calendarId === res.row.calendarId);
    if (idx >= 0) _pcRows[idx] = res.row;
    else _pcRows.push(res.row);
  }
  paycalRender();
  paycalRenderDrawer();
}

/* ============================ дровер: действия ============================ */

function paycalFieldValue(id) {
  const el = document.getElementById(id);
  return el ? String(el.value == null ? '' : el.value).trim() : '';
}
function paycalDateFieldValue(id) {
  const raw = paycalFieldValue(id);
  if (!raw) return '';
  const iso = paycalParseInputDate(raw);
  return iso || '';
}

async function paycalPatchRow(id, patch, okMsg) {
  if (_pcBusy) return;
  const row = paycalFindRow(id);
  if (!row) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { ...patch, expectedRev: row.rev },
    });
    paycalApplyRowResponse(res);
    if (okMsg) paycalToast(okMsg, 'ok');
  } catch (e) {
    if (e && e.status === 409) {
      await paycalLoad();
      if (e.data && e.data.row) paycalOpenDrawer(id, {});
      paycalToast('Строка уже изменилась — данные обновлены', 'err');
    } else {
      paycalToast(paycalErrMessage(e), 'err');
    }
  } finally {
    _pcBusy = false;
  }
}

function paycalCollectDrawerPayload(isNew) {
  const payload = {};
  const customerName = paycalFieldValue('pc-f-customerName');
  if (isNew || customerName) payload.customerName = customerName;
  const amtRaw = paycalFieldValue('pc-f-amount');
  if (amtRaw !== '') {
    const k = paycalRubToKop(amtRaw);
    if (k == null || k <= 0) return { error: 'Сумма должна быть числом больше 0' };
    payload.amountKop = k;
  }
  if (isNew && payload.amountKop == null) return { error: 'Укажите сумму' };
  const dateIds = [
    ['dueOverride', 'pc-f-dueOverride'], ['tripDate', 'pc-f-tripDate'], ['tripEndDate', 'pc-f-tripEndDate'],
    ['docsSentAt', 'pc-f-docsSentAt'], ['docsReceivedAt', 'pc-f-docsReceivedAt'], ['promisedDate', 'pc-f-promisedDate'],
  ];
  for (const [key, fid] of dateIds) {
    const el = document.getElementById(fid);
    if (!el) continue;
    const raw = paycalFieldValue(fid);
    if (!raw) { payload[key] = ''; continue; }
    const iso = paycalParseInputDate(raw);
    if (!iso) return { error: `Некорректная дата в поле «${key}» (нужно ДД.ММ.ГГГГ)` };
    payload[key] = iso;
  }
  payload.termsText = paycalFieldValue('pc-f-termsText');
  payload.termKind = paycalFieldValue('pc-f-termKind') || 'needs_terms';
  const tdRaw = paycalFieldValue('pc-f-termDays');
  if (tdRaw === '') payload.termDays = null;
  else {
    const n = Number(tdRaw);
    if (!Number.isFinite(n) || n < 0 || n > 365) return { error: 'Дней на оплату — число 0–365' };
    payload.termDays = Math.round(n);
  }
  payload.countFrom = paycalFieldValue('pc-f-countFrom') || 'docs_received';
  payload.deliveryChannel = paycalFieldValue('pc-f-deliveryChannel');
  payload.trackNo = paycalFieldValue('pc-f-trackNo');
  payload.note = paycalFieldValue('pc-f-note');
  const postRaw = paycalFieldValue('pc-f-postCostRub');
  if (postRaw === '') payload.postCostKop = null;
  else {
    const k = paycalRubToKop(postRaw);
    if (k == null || k < 0) return { error: 'Почта, ₽ — некорректная сумма' };
    payload.postCostKop = k;
  }
  const onlineRaw = paycalFieldValue('pc-f-postOnlineRub');
  if (onlineRaw === '') payload.postOnlineKop = null;
  else {
    const k = paycalRubToKop(onlineRaw);
    if (k == null || k < 0) return { error: 'С баланса Почты, ₽ — некорректная сумма' };
    payload.postOnlineKop = k;
  }
  const seqRaw = paycalFieldValue('pc-f-orderSeq');
  if (seqRaw !== '') {
    const n = Number(seqRaw);
    if (!Number.isFinite(n) || n < 0) return { error: '№ заказа — число' };
    payload.orderSeq = Math.round(n);
  } else if (!isNew) payload.orderSeq = null;
  return { payload };
}

async function paycalSaveDrawer() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id) return;
  const isNew = id === '__new__';
  const { payload, error } = paycalCollectDrawerPayload(isNew);
  if (error) { paycalToast(error, 'err'); return; }
  _pcBusy = true;
  const btn = document.querySelector('#paycal-drawer [data-pc-save]');
  if (btn) btn.disabled = true;
  try {
    if (isNew) {
      const res = await paycalApiJson('/payments/calendar/rows', { method: 'POST', body: payload });
      if (res.summary) _pcSummary = res.summary;
      if (res.row) _pcRows.push(res.row);
      paycalRender();
      _pcDrawer = { id: res.row.calendarId };
      paycalRenderDrawer();
      paycalToast('Строка добавлена', 'ok');
    } else {
      const row = paycalFindRow(id);
      const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { ...payload, expectedRev: row ? row.rev : undefined },
      });
      paycalApplyRowResponse(res);
      paycalToast('Сохранено', 'ok');
    }
  } catch (e) {
    if (e && e.status === 409) {
      await paycalLoad();
      if (e.data && e.data.row) paycalOpenDrawer(id, {});
      paycalToast('Строка уже изменилась — данные обновлены', 'err');
    } else {
      paycalToast(paycalErrMessage(e), 'err');
    }
  } finally {
    _pcBusy = false;
    const b2 = document.querySelector('#paycal-drawer [data-pc-save]');
    if (b2) b2.disabled = false;
  }
}

async function paycalQuick(kind) {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') { paycalToast('Сначала сохраните строку', 'err'); return; }
  const row = paycalFindRow(id);
  if (!row) return;
  const today = paycalTodayIso();
  const yest = paycalAddDays(today, -1);
  if (kind === 'payFull') {
    _pcBusy = true;
    try {
      const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments`, { method: 'POST', body: { paidAt: today, comment: 'оплачено полностью' } });
      paycalApplyRowResponse(res);
      paycalToast('Оплата отмечена', 'ok');
    } catch (e) { paycalToast(paycalErrMessage(e), 'err'); }
    finally { _pcBusy = false; }
    return;
  }
  let patch = null;
  let msg = '';
  if (kind === 'docsSentToday') { patch = { docsSentAt: today }; msg = 'Отправка документов: сегодня'; }
  else if (kind === 'docsSentYesterday') { patch = { docsSentAt: yest }; msg = 'Отправка документов: вчера'; }
  else if (kind === 'docsReceivedToday') { patch = { docsReceivedAt: today }; msg = 'Получение документов: сегодня'; }
  else if (kind === 'edoToday') {
    const digits = String(row.trackNo || '').replace(/\D/g, '');
    patch = { docsSentAt: today, docsReceivedAt: today, deliveryChannel: 'edo', trackNo: digits.length === 14 ? row.trackNo : 'ЭДО (не почта)' };
    msg = 'ЭДО: счёт/акт отправлены и получены сегодня';
  } else if (kind === 'notRequired') { patch = { docsRequired: false, deliveryChannel: 'none', docsSentAt: '', docsReceivedAt: '' }; msg = 'Документы не требуются'; }
  else if (kind === 'dueToday') { patch = { dueOverride: today }; msg = 'Ручной срок: сегодня'; }
  else if (kind === 'dueReset') { patch = { dueOverride: '' }; msg = 'Ручной срок сброшен — срок пересчитан'; }
  if (!patch) return;
  await paycalPatchRow(id, patch, msg);
}

async function paycalAddPayment() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') { paycalToast('Сначала сохраните строку', 'err'); return; }
  const amountRaw = paycalFieldValue('pc-pay-amount');
  const dateRaw = paycalFieldValue('pc-pay-date');
  const comment = paycalFieldValue('pc-pay-comment');
  const body = { comment };
  if (amountRaw !== '') {
    const k = paycalRubToKop(amountRaw);
    if (k == null || k <= 0) { paycalToast('Сумма оплаты — число больше 0', 'err'); return; }
    body.amountKop = k;
  }
  if (dateRaw !== '') {
    const iso = paycalParseInputDate(dateRaw);
    if (!iso) { paycalToast('Дата оплаты: ДД.ММ.ГГГГ', 'err'); return; }
    body.paidAt = iso;
  }
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments`, { method: 'POST', body });
    paycalApplyRowResponse(res);
    paycalToast(`Оплата отмечена: ${paycalRub(res.payment && res.payment.amountKop)}`, 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalDeletePayment(paymentId) {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || !paymentId) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
    paycalApplyRowResponse(res);
    paycalToast('Оплата удалена', 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalAddScan() {
  if (_pcBusy) return;
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') return;
  const note = paycalFieldValue('pc-scan-note');
  if (!note) { paycalToast('Введите текст пометки', 'err'); return; }
  await paycalPatchRow(id, { scansNote: note }, 'Пометка добавлена');
}

async function paycalArchiveRow() {
  const id = _pcDrawer && _pcDrawer.id;
  if (!id || id === '__new__') return;
  if (typeof confirm === 'function' && !confirm('Убрать строку в архив? Она исчезнет из списка и итогов; историю можно вернуть повторным импортом.')) return;
  _pcBusy = true;
  try {
    await paycalApiJson(`/payments/calendar/rows/${encodeURIComponent(id)}`, { method: 'DELETE' });
    _pcRows = _pcRows.filter((r) => r.calendarId !== id);
    paycalCloseDrawer();
    paycalToast('Строка убрана в архив', 'ok');
    await paycalLoad();
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalSync() {
  if (_pcBusy) return;
  _pcBusy = true;
  try {
    const res = await paycalApiJson('/payments/calendar/sync', { method: 'POST', body: {} });
    const c = (res.created || []).length;
    const u = (res.updated || []).length;
    paycalToast(`Синхронизация: создано ${c}, обновлено ${u}, пропущено ${(res.skipped || []).length}`, 'ok');
    await paycalLoad();
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  } finally {
    _pcBusy = false;
  }
}

async function paycalSaveHolidays() {
  const ta = document.getElementById('paycal-hol-extra');
  const raw = ta ? String(ta.value || '') : '';
  const parts = raw.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const extra = [];
  for (const p of parts) {
    const iso = paycalParseInputDate(p);
    if (!iso) { paycalToast(`Некорректная дата «${p}» (ДД.ММ.ГГГГ)`, 'err'); return; }
    extra.push(iso);
  }
  try {
    const res = await paycalApiJson('/payments/calendar/settings', { method: 'PATCH', body: { extraHolidays: extra } });
    _pcSettings = res;
    paycalRender();
    paycalToast('Праздники сохранены', 'ok');
  } catch (e) {
    paycalToast(paycalErrMessage(e), 'err');
  }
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

/* ============================ события ============================ */

function paycalOnTableClick(e) {
  const t = e.target;
  const payBtn = t && t.closest ? t.closest('[data-pc-pay]') : null;
  if (payBtn) { e.preventDefault(); paycalOpenDrawer(payBtn.dataset.pcPay, { focusPay: true }); return; }
  const editBtn = t && t.closest ? t.closest('[data-pc-edit]') : null;
  if (editBtn) { e.preventDefault(); paycalOpenDrawer(editBtn.dataset.pcEdit, {}); return; }
  const row = t && t.closest ? t.closest('[data-pc-open]') : null;
  if (row) paycalOpenDrawer(row.dataset.pcOpen, {});
}

function paycalOnFiltersClick(e) {
  const t = e.target;
  const view = t && t.closest ? t.closest('[data-pc-view]') : null;
  if (view) { _pcView = view.dataset.pcView === 'table' ? 'table' : 'cards'; paycalRender(); return; }
  if (t && t.id === 'paycal-m-filter-btn') { _pcMobileFiltersOpen = !_pcMobileFiltersOpen; paycalRenderFilters(); return; }
  const chip = t && t.closest ? t.closest('[data-pc-chip]') : null;
  if (chip) { _pcFilter = chip.dataset.pcChip || 'all'; paycalRender(); return; }
  if (t && t.closest && t.closest('[data-pc-reset]')) {
    _pcFilter = 'all'; _pcSearch = ''; _pcLinked = 'all'; _pcDateBy = 'due'; _pcFrom = ''; _pcTo = '';
    paycalRender();
  }
}
function paycalOnFiltersInput(e) {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'paycal-search') { _pcSearch = String(t.value || ''); paycalRenderTable(); return; }
}
function paycalOnFiltersChange(e) {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'paycal-linked') { _pcLinked = String(t.value || 'all'); paycalRender(); }
  else if (t.id === 'paycal-date-by') { _pcDateBy = String(t.value || 'due'); paycalRender(); }
  else if (t.id === 'paycal-from') { _pcFrom = String(t.value || ''); paycalRender(); }
  else if (t.id === 'paycal-to') { _pcTo = String(t.value || ''); paycalRender(); }
}

function paycalOnDrawerClick(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const q = (sel) => t.closest(sel);
  if (q('[data-pc-close]')) { paycalCloseDrawer(); return; }
  const quick = q('[data-pc-quick]');
  if (quick) { paycalQuick(quick.dataset.pcQuick); return; }
  if (q('[data-pc-save]')) { paycalSaveDrawer(); return; }
  if (q('[data-pc-archive]')) { paycalArchiveRow(); return; }
  if (q('[data-pc-add-payment]')) { paycalAddPayment(); return; }
  if (q('[data-pc-add-scan]')) { paycalAddScan(); return; }
  const del = q('[data-pc-del-payment]');
  if (del) { paycalDeletePayment(del.dataset.pcDelPayment); return; }
  const ord = q('[data-pc-open-order]');
  if (ord) {
    const oid = ord.dataset.pcOpenOrder;
    if (oid && typeof openDetail === 'function') { paycalCloseDrawer(); openDetail(oid); }
    return;
  }
}

function paycalOnHolidaysClick(e) {
  const t = e.target;
  if (t && t.closest && t.closest('#paycal-hol-save')) { paycalSaveHolidays(); }
}

function wirePaycalScreen() {
  if (_pcWired) return;
  _pcWired = true;
  const byId = (id) => document.getElementById(id);
  const back = byId('paycal-back');
  if (back) back.onclick = () => { paycalCloseDrawer(); show('admin'); if (typeof renderAdmin === 'function') renderAdmin(); };
  const table = byId('paycal-table');
  if (table) table.addEventListener('click', paycalOnTableClick);
  const filters = byId('paycal-filters');
  if (filters) {
    filters.addEventListener('click', paycalOnFiltersClick);
    filters.addEventListener('input', paycalOnFiltersInput);
    filters.addEventListener('change', paycalOnFiltersChange);
  }
  const drawer = byId('paycal-drawer');
  if (drawer) {
    drawer.addEventListener('click', paycalOnDrawerClick);
    drawer.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.id && e.target.id.startsWith('pc-pay-')) { e.preventDefault(); paycalAddPayment(); } });
  }
  const overlay = byId('paycal-drawer-overlay');
  if (overlay) overlay.addEventListener('click', () => paycalCloseDrawer());
  const hol = byId('paycal-holidays');
  if (hol) hol.addEventListener('click', paycalOnHolidaysClick);
  const add = byId('paycal-add');
  if (add) add.onclick = () => paycalOpenDrawer('__new__', {});
  const addM = byId('paycal-add-mobile');
  if (addM) addM.onclick = () => paycalOpenDrawer('__new__', {});
  const more = byId('paycal-more-btn');
  const topbar = document.querySelector('#admin-pay-calendar-screen .pc-topbar');
  if (more && topbar) more.onclick = () => { topbar.classList.toggle('pc-actions-open'); more.setAttribute('aria-expanded', topbar.classList.contains('pc-actions-open') ? 'true' : 'false'); };
  const actions = document.querySelector('#admin-pay-calendar-screen .pc-topbar-actions');
  if (actions && topbar) actions.addEventListener('click', () => topbar.classList.remove('pc-actions-open'));
  const sync = byId('paycal-sync');
  if (sync) sync.onclick = () => paycalSync();
  const csv = byId('paycal-export-csv');
  if (csv) csv.onclick = () => paycalExport('csv');
  const xls = byId('paycal-export-xls');
  if (xls) xls.onclick = () => paycalExport('xls');
  const hb = byId('paycal-holidays-btn');
  if (hb) hb.onclick = () => { _pcHolidaysOpen = !_pcHolidaysOpen; paycalRenderHolidays(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && _pcDrawer) paycalCloseDrawer(); });
}

function openAdminPaymentCalendar() {
  if (typeof currentAdmin === 'undefined' || !currentAdmin) { alert('Войдите в админку'); return; }
  if (typeof paycalCanView === 'function' && !paycalCanView()) { alert('Недостаточно прав для просмотра платёжного календаря'); return; }
  wirePaycalScreen();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach((b) => {
    b.classList.toggle('on', b.dataset.nav === 'payment-calendar');
  });
  show('admin-pay-calendar-screen');
  paycalRender();
  paycalLoad();
}

if (typeof globalThis !== 'undefined') {
  globalThis.openAdminPaymentCalendar = openAdminPaymentCalendar;
  globalThis.paycalCanView = paycalCanView;
  globalThis.paycalCanEdit = paycalCanEdit;
  globalThis.paycalCanEditSettings = paycalCanEditSettings;
  globalThis.paycalRub = paycalRub;
  globalThis.paycalRubToKop = paycalRubToKop;
  globalThis.paycalDateRu = paycalDateRu;
  globalThis.paycalParseInputDate = paycalParseInputDate;
  globalThis.paycalAddDays = paycalAddDays;
  globalThis.paycalDiffDays = paycalDiffDays;
  globalThis.paycalFilteredRows = paycalFilteredRows;
  globalThis.paycalFilterCounts = paycalFilterCounts;
  globalThis.paycalRowMatchesFilter = paycalRowMatchesFilter;
  globalThis.paycalRowHtml = paycalRowHtml;
  globalThis.paycalTableHtml = paycalTableHtml;
  globalThis.paycalKpiHtml = paycalKpiHtml;
  globalThis.paycalMiniHtml = paycalMiniHtml;
  globalThis.paycalChipsHtml = paycalChipsHtml;
  globalThis.paycalDrawerHtml = paycalDrawerHtml;
  globalThis.paycalDueCell = paycalDueCell;
  globalThis.paycalCsv = paycalCsv;
  globalThis.paycalXlsHtml = paycalXlsHtml;
  globalThis.paycalExport = paycalExport;
  globalThis.paycalErrMessage = paycalErrMessage;
  globalThis.paycalDocsExternalBlock = paycalDocsExternalBlock;
}
