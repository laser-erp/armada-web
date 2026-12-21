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
