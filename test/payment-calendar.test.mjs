/**
 * Платёжный календарь в /a (task-42, этап 1): статика экрана/меню/прав + чистые функции рендера
 * (KPI, чипы/фильтры, таблица A–Q, дровер, экспорт CSV/XLS, права, ошибки API).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const INDEX = read('index.html');
const CSS = read('redesign-paycal.css');
const PAYCAL_MODULES = ['00-state-utils.js', '01-filters.js', '02-kpi.js', '03-table.js', '04-drawer-render.js', '05-export.js', '06-bot-access-api.js', '07-render.js', '08-drawer-open.js', '09-drawer-save.js', '10-drawer-payments.js', '11-events.js'];
const JS = PAYCAL_MODULES.map((m) => read(`payment-calendar/${m}`)).join('\n');
const BOOT_TK = read('cabinets/boot/boot-tk.js');
const NAV_JS = read('cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js');
const STAFF_JS = read('staff-permissions.js');
const SHOW_JS = read('core/store/store3-vehicle-in-catalog-scope.js');
const ENTRY_ROUTE_JS = read('core/store/store-path-entry-login-screen-id.js');
const ENTRY_CSS = read('entry.css');

function sandbox(extra = {}) {
  const sb = {
    console,
    Math,
    Date,
    JSON,
    String,
    Number,
    Array,
    Object,
    RegExp,
    Set,
    Map,
    encodeURIComponent,
    decodeURIComponent,
    esc: (s) => String(s == null ? '' : s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'),
    ...extra,
  };
  vm.runInNewContext(JS, sb, { filename: 'payment-calendar.js' });
  return sb;
}

const TODAY = '2026-12-17';

function mkRow(over = {}) {
  return {
    calendarId: 'c1', orderSeq: 16, tripDate: '2026-12-15', tripDateRu: '15.12.2026',
    customerName: "ООО 'Артдекор'", customerInn: '7814717600', amountKop: 1000000,
    termsText: 'Счёт №90; Условия оплаты В стоимость входит 4 часа', termKind: 'workdays', termDays: 4,
    countFrom: 'trip_end', tripEndDate: '2026-12-15', dueOverride: '2026-12-21', dueDate: '2026-12-21',
    dueAuto: '2026-12-21', dueSource: 'override', dueRule: 'workdays+4', dueBase: '2026-12-15', dueRu: '21.12.2026',
    docsSentAt: '2026-12-16', docsSentRu: '16.12.2026', docsReceivedAt: '2026-12-16', docsReceivedRu: '16.12.2026',
    deliveryChannel: 'edo', channelLabel: 'ЭДО', trackNo: 'ЭДО (не почта)', deliveryStatusLabel: null,
    postCostKop: null, postOnlineKop: null, scansNotes: [], promisedDateRu: '', paidKop: 0, remainingKop: 1000000,
    paymentState: 'unpaid', paymentSource: 'invoice', payments: [], paidAt: null, status: 'in_progress',
    statusLabel: 'Срок идёт', statusTone: 'progress', isOverdue: false, isCash: false, docsRequired: true,
    docsNotSent: false, externalInvoiceNo: '90', externalInvoiceId: 'uuid-90', actNo: '90', externalActId: 'act-90',
    invoiceDate: '2026-12-15', externalInvoiceStatus: 'sent', externalActStatus: 'sent', externalSentAt: '2026-12-16',
    invoiceId: 'inv-16', invoiceKey: 'main', orderId: 'o-16', contractId: 'ctr-art', legacy: { sourceRow: 36, mainRow: 829 },
    externalKey: 'bot:bill:90', source: 'import', hasExternalDoc: true, rev: 1, note: '', ...over,
  };
}
function mkSummary(over = {}) {
  return {
    totalCount: 30, openCount: 7, openKop: 6500000, expectedKop: 6500000, overdueCount: 0, overdueKop: 0,
    todayCount: 0, todayKop: 0, tomorrowCount: 0, tomorrowKop: 0, inProgressCount: 2, inProgressKop: 2000000,
    waitingReceiptCount: 5, waitingReceiptKop: 4500000, waitingDocsCount: 0, waitingDocsKop: 0,
    docsNotSentCount: 1, docsNotSentKop: 1000000, noTermCount: 0, noTermKop: 0, partialCount: 0, partialKop: 0,
    paidCount: 23, paidKop: 21393000, paidMonthCount: 11, paidMonthKop: 9130000, cashCount: 4, cashKop: 4350000,
    month: '2026-12', ...over,
  };
}

describe('Платёжный календарь: статика экрана', () => {
  it('пункт меню «Платёжный календарь» — после «Долги», до «Профиль логиста»', () => {
    const debts = INDEX.indexOf('data-nav="customer-debts"');
    const paycal = INDEX.indexOf('data-nav="payment-calendar"');
    const profile = INDEX.indexOf('data-nav="profile"');
    assert.ok(debts > 0 && paycal > debts && profile > paycal, 'порядок пунктов меню');
    assert.match(INDEX, /data-nav="payment-calendar" id="admin-payment-calendar"/);
    assert.match(INDEX.slice(paycal, paycal + 400), /Платёжный календарь/);
  });

  it('экран #admin-pay-calendar-screen: KPI/фильтры/таблица/дровер/тост', () => {
    assert.match(INDEX, /<div id="admin-pay-calendar-screen" class="screen pc-ui">/);
    for (const id of ['paycal-back', 'paycal-holidays-btn', 'paycal-export-csv', 'paycal-export-xls', 'paycal-sync', 'paycal-add',
      'paycal-sub', 'paycal-error', 'paycal-holidays', 'paycal-kpi', 'paycal-mini', 'paycal-filters', 'paycal-table',
      'paycal-drawer-overlay', 'paycal-drawer', 'paycal-toast']) {
      assert.match(INDEX, new RegExp(`id="${id}"`), `есть #${id}`);
    }
    assert.match(INDEX, /<link rel="stylesheet" href="\/redesign-paycal\.css\?v=/);
  });

  it('скрипт подключён на /a, навигация и show() знают экран', () => {
    assert.match(BOOT_TK, /'payment-calendar\/00-state-utils\.js'/);
    assert.match(BOOT_TK, /'payment-calendar\/11-events\.js'/);
    assert.match(NAV_JS, /nav==='payment-calendar'/);
    assert.match(NAV_JS, /onPaycal\?'payment-calendar'/);
    const showHits = (SHOW_JS.match(/id==='admin-pay-calendar-screen'/g) || []).length;
    assert.ok(showHits >= 2, 'show(): список доступных и wide-экранов');
    assert.match(ENTRY_ROUTE_JS, /#admin-pay-calendar-screen\.show/);
    assert.match(ENTRY_CSS, /#admin-pay-calendar-screen/);
  });

  it('права в меню: пункт скрыт без orders.view/docs.view/billing.edit (механик/медик)', () => {
    assert.match(STAFF_JS, /data-nav="payment-calendar"/);
    assert.match(STAFF_JS, /currentStaffCan\('orders\.view'\) \|\| currentStaffCan\('docs\.view'\) \|\| currentStaffCan\('billing\.edit'\)/);
  });

  it('«Документы»: блок «Счета и акты из бота (Точка)»; «Долги»: ссылка на календарь', () => {
    assert.match(JS, /function paycalDocsExternalBlock/);
    assert.match(JS, /Счета и акты из бота \(Точка\)/);
    assert.match(JS, /\/payments\/calendar\/documents/);
    assert.match(read('core/admin-docs/admin-docs-wire-admin-docs-panel.js'), /paycalDocsExternalBlock\(\)/);
    assert.match(read('core/invoice-payments/invoice-paym-render-admin-customer-debts.js'), /debts-goto-paycal/);
    assert.match(CSS, /\.pc-docs-ext\{/);
    assert.match(CSS, /\.pc-link-btn\{/);
  });

  it('стиль: тема компании через переменные, тёмно-зелёный/красный акцент, Onest, адаптив', () => {
    assert.match(CSS, /--pc-accent:\s*var\(--accent,\s*#E01F26\)/);
    assert.match(CSS, /--pc-sheet:\s*var\(--bg0,\s*#F3F3F1\)/);
    assert.match(CSS, /font-family:\s*'Onest'/);
    assert.match(CSS, /#admin-pay-calendar-screen\.pc-ui/);
    assert.match(CSS, /@media \(max-width: 800px\)/);
    assert.match(CSS, /\.pc-drawer-overlay\s*\{[^}]*position:\s*fixed/);
    assert.match(CSS, /\.pc-kpi-grid\s*\{[^}]*repeat\(4/);
  });
});

describe('Платёжный календарь: формат денег/дат', () => {
  it('рубли и копейки', () => {
    const sb = sandbox();
    assert.equal(sb.paycalRub(6500000).replace(/\u00a0/g, ' '), '65 000 ₽');
    assert.equal(sb.paycalRub(21393000).replace(/\u00a0/g, ' '), '213 930 ₽');
    assert.equal(sb.paycalRub(13054).replace(/\u00a0/g, ' '), '130,54 ₽');
    assert.equal(sb.paycalRub(0).replace(/\u00a0/g, ' '), '0 ₽');
    assert.equal(sb.paycalRubToKop('4 000'), 400000);
    assert.equal(sb.paycalRubToKop('1 861,90'), 186190);
    assert.equal(sb.paycalRubToKop('abc'), null);
    assert.equal(sb.paycalRubToKop('0'), 0);
  });
  it('даты ДД.ММ.ГГГГ ↔ ISO', () => {
    const sb = sandbox();
    assert.equal(sb.paycalDateRu('2026-12-21'), '21.12.2026');
    assert.equal(sb.paycalParseInputDate('21.12.2026'), '2026-12-21');
    assert.equal(sb.paycalParseInputDate('2026-12-21'), '2026-12-21');
    assert.equal(sb.paycalParseInputDate('32.13.2026'), '');
    assert.equal(sb.paycalAddDays('2026-12-31', 1), '2027-01-01');
    assert.equal(sb.paycalDiffDays('2026-12-17', '2026-12-21'), 4);
    assert.equal(sb.paycalDiffDays('2026-12-17', '2026-12-15'), -2);
  });
});

describe('Платёжный календарь: KPI, чипы и фильтры', () => {
  const rows = [
    mkRow({ calendarId: 'art16' }),
    mkRow({ calendarId: 'soon', dueDate: '2026-12-18', dueRu: '18.12.2026', dueOverride: '', dueSource: 'auto', dueAuto: '2026-12-18', tripDate: '2026-12-16', tripDateRu: '16.12.2026', customerName: 'ООО Завтра', amountKop: 400000, remainingKop: 400000, orderSeq: 3, termsText: 'Счёт №88; 5 б.д.', externalInvoiceNo: '88', actNo: '88', externalKey: 'bot:bill:88', legacy: { sourceRow: 38 } }),
    mkRow({ calendarId: 'art17', tripDate: '2026-12-16', tripDateRu: '16.12.2026', dueOverride: '', dueDate: '2026-12-22', dueAuto: '2026-12-22', dueSource: 'auto', dueRu: '22.12.2026', docsSentAt: '', docsSentRu: '', docsReceivedAt: '', docsReceivedRu: '', docsNotSent: true, deliveryChannel: '', channelLabel: '', trackNo: '' }),
    mkRow({ calendarId: 'wait', tripDate: '2026-12-07', tripDateRu: '07.12.2026', status: 'waiting_receipt', statusLabel: 'Ждёт получения', statusTone: 'wait', dueDate: null, dueOverride: '', dueRu: '', dueSource: null, dueWaitingFor: 'получение документов', customerName: 'ИП Мирончук', amountKop: 980000, remainingKop: 980000, orderSeq: 1, termsText: 'Счёт №85; по оригиналу счёта', externalInvoiceNo: '85', actNo: '85', externalKey: 'bot:bill:85', legacy: { sourceRow: 31 }, trackNo: '80204028171056' }),
    mkRow({ calendarId: 'over', status: 'overdue', statusLabel: 'Просрочено', statusTone: 'danger', isOverdue: true, dueDate: '2026-12-15', dueOverride: '', dueRu: '15.12.2026', dueSource: 'auto', customerName: 'ООО Должник', amountKop: 700000, remainingKop: 700000, orderSeq: 2, termsText: 'Счёт №87; 5 б.д.', externalInvoiceNo: '87', actNo: '87', externalKey: 'bot:bill:87', legacy: { sourceRow: 40 } }),
    mkRow({ calendarId: 'paid', tripDate: '2026-11-11', tripDateRu: '11.11.2026', status: 'paid', statusLabel: 'Оплачено', statusTone: 'ok', paymentState: 'paid', paidKop: 800000, remainingKop: 0, paidAt: '2026-11-18', dueDate: '2026-11-18', dueOverride: '', dueSource: 'auto', customerName: 'ООО «НИКСТАР»', amountKop: 800000, orderSeq: 1, externalKey: 'bot:row:784', termsText: '5–7 банк. дней', externalInvoiceNo: '', actNo: '', orderId: '', invoiceId: '', invoiceKey: '', legacy: { sourceRow: 8 } }),
    mkRow({ calendarId: 'cash', tripDate: '2026-11-17', tripDateRu: '17.11.2026', status: 'cash', statusLabel: 'Наличные', statusTone: 'muted', isCash: true, termKind: 'cash', dueDate: null, dueOverride: '', dueSource: null, customerName: 'Мидиал', amountKop: 2000000, remainingKop: 2000000, orderSeq: 1, payments: [{ id: 'p', amountKop: 2000000, paidAt: '2026-11-17', comment: '' }], paymentState: 'paid', paidKop: 2000000, remainingKop: 0, termsText: 'Наличные (дата оплаты = дата рейса)', externalInvoiceNo: '', actNo: '', orderId: '', invoiceId: '', invoiceKey: '', externalKey: 'bot:row:790', legacy: { sourceRow: 13 } }),
  ];

  it('KPI: ожидается/просрочено/оплачено за месяц/всего открытых', () => {
    const sb = sandbox();
    const html = sb.paycalKpiHtml(mkSummary());
    const txt = html.replace(/\u00a0/g, ' ');
    assert.match(txt, /Ожидается/);
    assert.match(txt, /65 000 ₽/);
    assert.match(txt, /Просрочено/);
    assert.match(txt, /Оплачено за месяц/);
    assert.match(txt, /91 300 ₽/);
    assert.match(txt, /Всего открытых/);
    assert.match(txt, /декабрь 2026/);
    for (const cls of ['kpi-accent', 'kpi-danger', 'kpi-ok', 'kpi-blue']) assert.match(html, new RegExp(cls));
  });

  it('мини-строка напоминаний: сегодня/завтра/ждут получения/документы не отправлены/наличные', () => {
    const sb = sandbox();
    const txt = sb.paycalMiniHtml(mkSummary({ todayCount: 1, todayKop: 300000, tomorrowCount: 1, tomorrowKop: 400000 }), TODAY).replace(/\u00a0/g, ' ');
    assert.match(txt, /Сегодня:.*1.*3 000 ₽/);
    assert.match(txt, /Завтра:.*1.*4 000 ₽/);
    assert.match(txt, /Ждут получения:.*5.*45 000 ₽/);
    assert.match(txt, /Документы не отправлены:.*1.*10 000 ₽/);
    assert.match(txt, /Наличные:.*4.*43 500 ₽/);
  });

  it('счётчики и фильтрация по чипам/поиску/связи/периоду', () => {
    const sb = sandbox();
    const counts = sb.paycalFilterCounts(rows, TODAY);
    assert.equal(counts.all, 7);
    assert.equal(counts.overdue, 1);
    assert.equal(counts.tomorrow, 1);
    assert.equal(counts.in_progress, 3);
    assert.equal(counts.waiting_receipt, 1);
    assert.equal(counts.paid, 1);
    assert.equal(counts.cash, 1);

    const byFilter = (f) => sb.paycalFilteredRows(rows, { filter: f, todayIso: TODAY }).map((r) => r.calendarId);
    assert.deepEqual(byFilter('all'), ['art16', 'soon', 'art17', 'wait', 'over', 'paid', 'cash']);
    assert.deepEqual(byFilter('overdue'), ['over']);
    assert.deepEqual(byFilter('tomorrow'), ['soon']);
    assert.deepEqual(byFilter('in_progress'), ['art16', 'soon', 'art17']);
    assert.deepEqual(byFilter('waiting_receipt'), ['wait']);
    assert.deepEqual(byFilter('paid'), ['paid']);
    assert.deepEqual(byFilter('cash'), ['cash']);

    // поиск: заказчик/№/счёт/трек
    assert.deepEqual(sb.paycalFilteredRows(rows, { q: 'Артдекор', todayIso: TODAY }).map((r) => r.calendarId), ['art16', 'art17']);
    assert.deepEqual(sb.paycalFilteredRows(rows, { q: 'мирончук', todayIso: TODAY }).map((r) => r.calendarId), ['wait']);
    assert.deepEqual(sb.paycalFilteredRows(rows, { q: '90', todayIso: TODAY }).map((r) => r.calendarId), ['art16', 'art17']);
    // связанные с АРМАДОЙ / исторические
    assert.deepEqual(sb.paycalFilteredRows(rows, { linked: 'armada', todayIso: TODAY }).map((r) => r.calendarId), ['art16', 'soon', 'art17', 'wait', 'over']);
    assert.deepEqual(sb.paycalFilteredRows(rows, { linked: 'legacy', todayIso: TODAY }).map((r) => r.calendarId), ['paid', 'cash']);
    // период по сроку
    assert.deepEqual(sb.paycalFilteredRows(rows, { from: '20.12.2026', to: '23.12.2026', todayIso: TODAY }).map((r) => r.calendarId), ['art16', 'art17']);
    // период по рейсу
    assert.deepEqual(sb.paycalFilteredRows(rows, { dateBy: 'trip', from: '15.12.2026', to: '15.12.2026', todayIso: TODAY }).map((r) => r.calendarId), ['art16', 'over']);
  });

  it('фильтр «Наличные» включает оплаченные наличные строки (status=paid, isCash=true)', () => {
    const sb = sandbox();
    const paidCash = [
      mkRow({ calendarId: 'pc1', status: 'paid', statusLabel: 'Оплачено', statusTone: 'ok', isCash: true, termKind: 'cash', paymentState: 'paid', paidKop: 1000000, remainingKop: 0, paidAt: '2026-11-17' }),
      mkRow({ calendarId: 'pc2', status: 'paid', statusLabel: 'Оплачено', statusTone: 'ok', paymentState: 'paid', paidKop: 1000000, remainingKop: 0 }),
    ];
    assert.equal(sb.paycalFilterCounts(paidCash, TODAY).cash, 1, 'счётчик «Наличные»: 1');
    assert.deepEqual(sb.paycalFilteredRows(paidCash, { filter: 'cash', todayIso: TODAY }).map((r) => r.calendarId), ['pc1']);
    assert.equal(sb.paycalFilterCounts(rows, TODAY).cash, 1, 'старая строка cash тоже считается');
  });

  it('чипы: активный чип и счётчики', () => {
    const sb = sandbox();
    const html = sb.paycalChipsHtml(rows, 'overdue', TODAY);
    assert.match(html, /data-pc-chip="overdue"[^>]*>Просрочено <span class="cnt">1<\/span>/);
    assert.match(html, /pc-chip-btn on" data-pc-chip="overdue"/);
    assert.match(html, /data-pc-chip="paid"[^>]*>Оплачено <span class="cnt">1<\/span>/);
    assert.doesNotMatch(html, /data-pc-chip="partial"/, 'пустой чип «Частично» не показывается');
  });
});

describe('Платёжный календарь: таблица A–Q и статусы', () => {
  const sb = sandbox();
  const row = mkRow();
  const html = sb.paycalRowHtml(row, { canEdit: true, todayIso: TODAY });

  it('все колонки A–Q в шапке', () => {
    const head = sb.paycalTableHeadHtml();
    for (const h of ['№ заказа', 'Дата рейса', 'Заказчик', 'Сумма, ₽', 'Условие оплаты', 'Отправка', 'Получение',
      'Срок оплаты', 'Дата оплаты', 'Статус', 'Дней', 'Трек', 'Почта ₽', 'Сканы/фото', 'Обещ. дата', 'С баланса']) {
      assert.match(head, new RegExp(h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `колонка «${h}»`);
    }
  });

  it('строка: заказ/рейс/заказчик/сумма/условие/срок/статус/действия', () => {
    const t = html.replace(/\u00a0/g, ' ');
    assert.match(t, /data-pc-open="c1"/);
    assert.match(t, /16/);
    assert.match(t, /15\.12\.2026/);
    assert.match(t, /Артдекор/);
    assert.match(t, /10 000 ₽/);
    assert.match(t, /4 раб\. дн\.<\/b> · от окончания/);
    assert.match(t, /21\.12\.2026/);
    assert.match(t, /вручную/);
    assert.match(t, /через 4 дн\./);
    assert.match(t, /pc-tone-progress[^>]*>Срок идёт/);
    assert.match(t, /data-pc-pay="c1"/);
    assert.match(t, /data-pc-edit="c1"/);
  });

  it('статусы: оплачено/просрочено/частично/ожидает/наличные/без срока', () => {
    const cases = [
      [{ status: 'paid', statusLabel: 'Оплачено', statusTone: 'ok', paymentState: 'paid', paidKop: 1000000, remainingKop: 0, paidAt: '2026-12-19' }, 'pc-tone-ok', 'Оплачено'],
      [{ status: 'overdue', statusLabel: 'Просрочено', statusTone: 'danger', isOverdue: true, dueDate: '2026-12-10', dueRu: '10.12.2026', dueOverride: '', dueSource: 'auto' }, 'pc-tone-danger', 'Просрочено'],
      [{ status: 'partial', statusLabel: 'Частично оплачен', statusTone: 'warn', paymentState: 'partial', paidKop: 400000, remainingKop: 600000, payments: [{ id: 'p1', amountKop: 400000, paidAt: '2026-12-18' }] }, 'pc-tone-warn', 'Частично оплачен'],
      [{ status: 'due_today', statusLabel: 'Должно поступить', statusTone: 'info', dueDate: '2026-12-17', dueRu: '17.12.2026', dueOverride: '', dueSource: 'auto' }, 'pc-tone-info', 'Должно поступить'],
      [{ status: 'waiting_receipt', statusLabel: 'Ждёт получения', statusTone: 'wait', dueDate: null, dueOverride: '', dueSource: null, dueWaitingFor: 'получение документов' }, 'pc-tone-wait', 'Ждёт получения'],
      [{ status: 'waiting_docs', statusLabel: 'Ожидает документы', statusTone: 'muted', dueDate: null, dueOverride: '', dueSource: null, docsSentAt: '', docsSentRu: '' }, 'pc-tone-muted', 'Ожидает документы'],
      [{ status: 'no_term', statusLabel: 'Срок не задан', statusTone: 'muted', termKind: 'none', dueDate: null, dueOverride: '', dueSource: null }, 'pc-tone-muted', 'Срок не задан'],
      [{ status: 'cash', statusLabel: 'Наличные', statusTone: 'muted', isCash: true, termKind: 'cash', dueDate: null, dueOverride: '', dueSource: null }, 'pc-tone-muted', 'Наличные'],
    ];
    for (const [over, tone, label] of cases) {
      const r = mkRow({ ...over, docsReceivedAt: '', docsReceivedRu: '' });
      const h = sb.paycalRowHtml(r, { canEdit: true, todayIso: TODAY });
      assert.match(h, new RegExp(`${tone}[^>]*>${label}`), `чип ${label}`);
      if (label !== 'Оплачено' && label !== 'Частично оплачен') {
        assert.match(h, /data-pc-pay="c1"/, `кнопка «Оплатить» для ${label}`);
      }
    }
  });

  it('подсветка-напоминание: просрочено / сегодня / завтра (классы строк)', () => {
    assert.match(sb.paycalRowHtml(mkRow({ status: 'overdue', isOverdue: true, dueDate: '2026-12-15' }), { canEdit: true, todayIso: TODAY }), /<tr class="[^"]*is-overdue/);
    assert.match(sb.paycalRowHtml(mkRow({ status: 'due_today', dueDate: '2026-12-17', dueRu: '17.12.2026', isOverdue: false }), { canEdit: true, todayIso: TODAY }), /<tr class="[^"]*is-today/);
    assert.match(sb.paycalRowHtml(mkRow({ dueDate: '2026-12-18', dueRu: '18.12.2026', status: 'in_progress', isOverdue: false }), { canEdit: true, todayIso: TODAY }), /<tr class="[^"]*is-tomorrow/);
    assert.doesNotMatch(sb.paycalRowHtml(mkRow({ status: 'paid', paymentState: 'paid', paidKop: 1000000, remainingKop: 0, dueDate: '2026-12-17' }), { canEdit: true, todayIso: TODAY }), /is-today/);
    assert.match(CSS, /\.pc-table tbody tr\.is-today/);
    assert.match(CSS, /\.pc-table tbody tr\.is-tomorrow/);
  });

  it('ячейка срока: ручной/просрочка/не начался/наличные/срок не задан', () => {
    assert.match(sb.paycalDueCell(mkRow(), TODAY), /21\.12\.2026[\s\S]*вручную[\s\S]*через 4 дн\./);
    assert.match(sb.paycalDueCell(mkRow({ status: 'overdue', dueDate: '2026-12-15', dueRu: '15.12.2026', dueOverride: '', dueSource: 'auto' }), TODAY), /pc-due-date overdue[\s\S]*15\.12\.2026[\s\S]*просрочено 2 дн\./);
    assert.match(sb.paycalDueCell(mkRow({ dueDate: null, dueOverride: '', dueSource: null, dueWaitingFor: 'получение документов', status: 'waiting_receipt' }), TODAY), /ждём: получение документов/);
    assert.match(sb.paycalDueCell(mkRow({ dueDate: null, dueOverride: '', dueSource: null, status: 'cash', isCash: true }), TODAY), /наличные/);
    assert.match(sb.paycalDueCell(mkRow({ dueDate: null, dueOverride: '', dueSource: null, status: 'no_term', termKind: 'none' }), TODAY), /срок не задан/);
  });

  it('пустое состояние и загрузка', () => {
    const empty = sb.paycalTableHtml([], { canEdit: true });
    assert.match(empty, /Записей нет/);
    assert.match(empty, /paycal-empty-sync/);
    const ro = sb.paycalTableHtml([], { canEdit: false });
    assert.doesNotMatch(ro, /paycal-empty-sync/, 'без billing.edit нет кнопок');
  });
});

describe('Платёжный календарь: дровер строки', () => {
  const sb = sandbox();
  const row = mkRow();
  const html = sb.paycalDrawerHtml(row, { canEdit: true, todayIso: TODAY });
  const ro = sb.paycalDrawerHtml(row, { canEdit: false, todayIso: TODAY });
  const newHtml = sb.paycalDrawerHtml({ ...mkRow(), isNew: true, externalKey: '' }, { canEdit: true, todayIso: TODAY });

  it('поля A–Q: условие/срок, документы, трек, почта, сканы, обещанная дата, комментарий', () => {
    for (const id of ['pc-f-amount', 'pc-f-orderSeq', 'pc-f-termsText', 'pc-f-termKind', 'pc-f-termDays', 'pc-f-countFrom',
      'pc-f-dueOverride', 'pc-f-tripDate', 'pc-f-tripEndDate', 'pc-f-docsSentAt', 'pc-f-docsReceivedAt',
      'pc-f-deliveryChannel', 'pc-f-trackNo', 'pc-f-postCostRub', 'pc-f-postOnlineRub', 'pc-f-promisedDate',
      'pc-f-note', 'pc-scan-note', 'pc-pay-amount', 'pc-pay-date', 'pc-pay-comment', 'pc-f-customerName']) {
      if (id === 'pc-f-customerName') continue; // только в новой строке
      assert.match(html, new RegExp(`id="${id}"`), `поле #${id}`);
    }
    assert.match(html, /ДД\.ММ\.ГГГГ/);
    assert.doesNotMatch(html, /type="date"/, 'даты — текстовые ДД.ММ.ГГГГ, не type=date');
    assert.match(html, /data-pc-quick="edoToday"/);
    assert.match(html, /data-pc-quick="notRequired"/);
    assert.match(html, /data-pc-quick="docsReceivedToday"/);
    assert.match(html, /data-pc-quick="payFull"/);
    assert.match(html, /data-pc-add-payment="1"/);
    assert.match(html, /data-pc-add-scan="1"/);
    assert.match(html, /data-pc-save="1"/);
    assert.match(html, /data-pc-archive="1"/);
  });

  it('расчёт срока: ручной + авторасчёт; АртДекор 21.12/22.12', () => {
    assert.match(html, /Срок: <b>21\.12\.2026<\/b> — вручную \(H\)/);
    const auto = sb.paycalDrawerHtml(mkRow({ dueOverride: '', dueDate: '2026-12-22', dueAuto: '2026-12-22', dueSource: 'auto', dueRu: '22.12.2026', dueRule: 'workdays+4', dueBase: '2026-12-16' }), { canEdit: true, todayIso: TODAY });
    assert.match(auto, /Срок: <b>22\.12\.2026<\/b> — авторасчёт/);
    assert.match(auto, /workdays\+4/);
    const waiting = sb.paycalDrawerHtml(mkRow({ dueDate: null, dueOverride: '', dueAuto: null, dueSource: null, dueWaitingFor: 'получение документов', status: 'waiting_receipt', termDays: 7 }), { canEdit: true, todayIso: TODAY });
    assert.match(waiting, /Срок не начался: ждём <b>получение документов<\/b>/);
  });

  it('счёт/акт бота: внешние реквизиты + связь со счётом/заказом АРМАДЫ', () => {
    assert.match(html, /Счёт Точки \(бот\)/);
    assert.match(html, /№ 90 от 15\.12\.2026 · sent/);
    assert.match(html, /UUID счёта/);
    assert.match(html, /uuid-90/);
    assert.match(html, /Акт Точки \(бот\)/);
    assert.match(html, /act-90/);
    assert.match(html, /Счёт АРМАДЫ/);
    assert.match(html, /inv-16 · main/);
    assert.match(html, /Заказ АРМАДЫ/);
    assert.match(html, /№ 16/);
    assert.match(html, /Договор/);
    assert.match(html, /ctr-art/);
    assert.match(html, /исторических строк счёт АРМАДЫ не создаётся/);
  });

  it('оплаты: связанный счёт vs legacy, форма и удаление; право на просмотр без billing.edit', () => {
    assert.match(html, /Связана со счётом АРМАДЫ/);
    assert.match(html, /app_invoice_payments/);
    const legacy = sb.paycalDrawerHtml(mkRow({ invoiceId: '', invoiceKey: '', orderId: '', paymentSource: 'legacy', payments: [{ id: 'lp-1', amountKop: 150000, paidAt: '2026-12-20', comment: 'частично' }] }), { canEdit: true, todayIso: TODAY });
    assert.match(legacy, /legacyPayments/);
    assert.match(legacy, /data-pc-del-payment="lp-1"/);
    assert.match(legacy.replace(/\u00a0/g, ' '), /1 500 ₽/);
    // просмотр без права редактирования: нет сохранения/оплат/удаления/квиков, но поля видны
    assert.doesNotMatch(ro, /data-pc-save/, 'нет кнопки сохранения');
    assert.doesNotMatch(ro, /data-pc-add-payment/, 'нет формы оплаты');
    assert.doesNotMatch(ro, /data-pc-quick=/, 'нет быстрых кнопок');
    assert.doesNotMatch(ro, /data-pc-add-scan/, 'нет добавления пометок');
    assert.match(ro, /data-pc-close="1"/);
    assert.match(ro, /id="pc-f-termsText"/);
  });

  it('новая строка: поля заказчика/суммы, без блока оплат и служебного', () => {
    assert.match(newHtml, /id="pc-f-customerName"/);
    assert.match(newHtml, /Новая строка календаря/);
    assert.match(newHtml, /Добавить строку/);
    assert.doesNotMatch(newHtml, /data-pc-add-payment/);
    assert.doesNotMatch(newHtml, /data-pc-archive/);
    assert.doesNotMatch(newHtml, /externalKey/);
  });
});

describe('Платёжный календарь: экспорт CSV/XLS', () => {
  const sb = sandbox();
  const rows = [
    mkRow({ scansNotes: [{ at: '2026-12-15', text: '15.12 счёт и акт → email' }] }),
    mkRow({ calendarId: 'c2', orderSeq: 31, status: 'waiting_receipt', statusLabel: 'Ждёт получения', statusTone: 'wait', dueDate: null, dueOverride: '', dueSource: null, dueRu: '', termsText: 'Счёт №85; по оригиналу счёта', amountKop: 980000, remainingKop: 980000, customerName: 'ИП Мирончук Константин Олегович', externalInvoiceNo: '85', actNo: '85', externalKey: 'bot:bill:85', legacy: { sourceRow: 31 }, trackNo: '80204028171056', postCostKop: 13054, postOnlineKop: 13054, dueAuto: null }),
  ];
  const csv = sb.paycalCsv(rows);
  const xls = sb.paycalXlsHtml(rows);

  it('CSV: BOM, ;, заголовки A–Q + вычисляемые, экранирование, статусы', () => {
    assert.equal(csv.charCodeAt(0), 0xfeff, 'BOM');
    assert.match(csv, /№ заказа за день;Дата рейса;Заказчик;Сумма, ₽;Условие оплаты;Отправка документов;Получение контрагентом;Срок оплаты;Дата оплаты;Статус;Дней на оплату \(раб\.\);Трек-номер Почты России;Почта, ₽;Фото документов по e-mail;Обещанная дата оплаты;С баланса Почты, ₽;Оплачено, ₽;Остаток, ₽/);
    assert.match(csv, /"Счёт №90; Условия оплаты В стоимость входит 4 часа"/, 'точка с запятой в значении экранирована');
    assert.match(csv, /21\.12\.2026 \(вручную\)/);
    assert.match(csv, /Срок идёт/);
    assert.match(csv, /Ждёт получения/);
    assert.match(csv, /80204028171056/);
    assert.match(csv, /15\.12 счёт и акт → email/);
    assert.match(csv, /130,54/);
    assert.equal(csv.trim().split('\r\n').length, 3, 'шапка + 2 строки');
  });

  it('XLS: HTML-таблица с BOM, заголовки и строки', () => {
    assert.match(xls, /^<html /, 'HTML-таблица (BOM добавляется при выгрузке в paycalExport)');
    assert.match(xls, /<table border="1">/);
    assert.match(xls, /<th>№ заказа за день<\/th>/);
    assert.match(xls, /<td>Срок идёт<\/td>/);
    assert.match(xls, /<td>Ждёт получения<\/td>/);
    assert.match(xls, /21\.12\.2026 \(вручную\)/);
  });
});

describe('Платёжный календарь: права и ошибки', () => {
  it('canView/canEdit по правам роли', () => {
    const view = sandbox({ currentStaffCan: (p) => ['orders.view', 'docs.view', 'billing.edit'].includes(p) });
    assert.equal(view.paycalCanView(), true);
    assert.equal(view.paycalCanEdit(), true);
    const accountant = sandbox({ currentStaffCan: (p) => ['orders.view', 'docs.view', 'billing.edit', 'reports.view'].includes(p) });
    assert.equal(accountant.paycalCanView(), true);
    assert.equal(accountant.paycalCanEdit(), true);
    const mechanic = sandbox({ currentStaffCan: (p) => ['shifts.eto', 'fleet.edit', 'waybills'].includes(p) });
    assert.equal(mechanic.paycalCanView(), false);
    assert.equal(mechanic.paycalCanEdit(), false);
    const superSb = sandbox({ isSuperAdmin: () => true, currentStaffCan: () => false });
    assert.equal(superSb.paycalCanView(), true);
    assert.equal(superSb.paycalCanEdit(), true);
  });

  it('настройки праздников — только руководитель/супер', () => {
    const sb = sandbox({
      currentAdmin: { id: 'adm-head', adminId: 'adm-head' },
      currentSpaceId: () => 'sp1',
      state: { spaces: [{ id: 'sp1', adminId: 'adm-head' }, { id: 'sp2', adminId: 'other' }] },
      currentStaffCan: () => true,
    });
    assert.equal(sb.paycalCanEditSettings(), true, 'руководитель кабинета');
    const sb2 = sandbox({
      currentAdmin: { id: 'adm-acc', staffRole: 'accountant' },
      currentSpaceId: () => 'sp1',
      state: { spaces: [{ id: 'sp1', adminId: 'adm-head' }] },
      currentStaffCan: () => true,
    });
    assert.equal(sb2.paycalCanEditSettings(), false, 'бухгалтер не меняет праздники');
    const sb3 = sandbox({ isSuperAdmin: () => true, currentAdmin: null });
    assert.equal(sb3.paycalCanEditSettings(), true, 'супер');
  });

  it('понятные сообщения об ошибках API', () => {
    const sb = sandbox();
    assert.equal(sb.paycalErrMessage({ status: 403 }), 'Недостаточно прав для этой операции');
    assert.equal(sb.paycalErrMessage({ status: 404 }), 'Строка не найдена (возможно, удалена)');
    assert.equal(sb.paycalErrMessage({ status: 409 }), 'Строка уже изменилась — обновите данные');
    assert.equal(sb.paycalErrMessage({ status: 400, data: { details: ['amountKop: сумма должна быть больше 0'] } }), 'amountKop: сумма должна быть больше 0');
    assert.equal(sb.paycalErrMessage({ status: 0, message: 'API не настроен' }), 'API не настроен');
  });
});
