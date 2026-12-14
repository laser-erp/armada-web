/* АРМАДА — печатные формы «как в 1С» (Евгений 28.10): Счёт на оплату и Акт оказания услуг.
 * Реквизиты сторон (ИНН, КПП, юр. адрес, банк), таблица услуг, итог, НДС / «Без налога (НДС)», сумма прописью, подписи. */

const FORM1C_ONES_M = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
const FORM1C_ONES_F = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
const FORM1C_TEENS = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
const FORM1C_TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
const FORM1C_HUNDREDS = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];

/** Форма слова по числу: 1 рубль, 2 рубля, 5 рублей. */
function form1cPlural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

function form1cTriadWords(n, feminine) {
  const words = [];
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  if (h) words.push(FORM1C_HUNDREDS[h]);
  if (t === 1) words.push(FORM1C_TEENS[o]);
  else {
    if (t) words.push(FORM1C_TENS[t]);
    if (o) words.push((feminine ? FORM1C_ONES_F : FORM1C_ONES_M)[o]);
  }
  return words;
}

/** «Двенадцать тысяч рублей 00 копеек» (до миллиардов). */
function form1cRubWords(amount) {
  const total = Math.round((Number(amount) || 0) * 100);
  const rub = Math.floor(total / 100);
  const kop = total % 100;
  const parts = [];
  const scales = [
    [1e9, false, 'миллиард', 'миллиарда', 'миллиардов'],
    [1e6, false, 'миллион', 'миллиона', 'миллионов'],
    [1e3, true, 'тысяча', 'тысячи', 'тысяч'],
  ];
  let rest = rub;
  for (const [base, fem, one, few, many] of scales) {
    const k = Math.floor(rest / base);
    if (k) {
      parts.push(...form1cTriadWords(k, fem), form1cPlural(k, one, few, many));
      rest %= base;
    }
  }
  if (rest) parts.push(...form1cTriadWords(rest, false));
  if (!rub) parts.push('ноль');
  const text = `${parts.join(' ')} ${form1cPlural(rub, 'рубль', 'рубля', 'рублей')} ${String(kop).padStart(2, '0')} ${form1cPlural(kop, 'копейка', 'копейки', 'копеек')}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 12 000,00 */
function form1cMoney(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const [i, f] = v.toFixed(2).split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${f}`;
}

/** Строка стороны как в 1С: «ООО «…», ИНН …, КПП …, адрес, р/с … в банке …, БИК …, к/с …». */
function form1cPartyText(p) {
  if (!p) return '—';
  const b = p.bank || {};
  const bits = [p.name || '—'];
  if (p.inn) bits.push(`ИНН ${p.inn}`);
  if (p.kpp) bits.push(`КПП ${p.kpp}`);
  if (p.address) bits.push(p.address);
  if (b.bankAccount) bits.push(`р/с ${b.bankAccount}${b.bankName ? ` в банке ${b.bankName}` : ''}`);
  if (b.bankBik) bits.push(`БИК ${b.bankBik}`);
  if (b.bankCorrAccount) bits.push(`к/с ${b.bankCorrAccount}`);
  return bits.join(', ');
}

/** Таблица услуг + итоги. rows: [{name, qty, unit, price}]; vatPayer: 'vat' | 'none'. */
function form1cServicesHtml(rows, vatPayer, totalLabel) {
  const list = (rows || []).filter((r) => r && Number(r.price) > 0);
  const sum = list.reduce((s, r) => s + (Number(r.qty) || 1) * Number(r.price), 0);
  const body = list.map((r, i) => {
    const q = Number(r.qty) || 1;
    return `<tr><td class="c">${i + 1}</td><td>${esc(r.name)}</td><td class="r">${q}</td><td class="c">${esc(r.unit || 'усл.')}</td><td class="r">${form1cMoney(r.price)}</td><td class="r">${form1cMoney(q * Number(r.price))}</td></tr>`;
  }).join('');
  const vat = vatPayer === 'vat' ? Math.round(sum * 22 / 122 * 100) / 100 : null;
  return `<table class="f1c-tbl"><thead><tr><th class="c">№</th><th>Товары (работы, услуги)</th><th class="r">Кол-во</th><th class="c">Ед.</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead><tbody>${body}</tbody></table>
  <table class="f1c-tot"><tr><td>Итого:</td><td class="r">${form1cMoney(sum)}</td></tr>
  <tr><td>${vat != null ? 'В том числе НДС (22%):' : 'Без налога (НДС)'}</td><td class="r">${vat != null ? form1cMoney(vat) : '—'}</td></tr>
  <tr><td><b>${esc(totalLabel || 'Всего к оплате:')}</b></td><td class="r"><b>${form1cMoney(sum)}</b></td></tr></table>
  <p>Всего ${totalLabel && /оказано/i.test(totalLabel) ? 'оказано услуг' : 'наименований'} ${list.length}, на сумму ${form1cMoney(sum)} руб.<br><b>${esc(form1cRubWords(sum))}</b></p>`;
}

const FORM1C_STYLES = `<style>
  .f1c h1{font-size:17px;margin:14px 0 10px;border-bottom:2px solid #111;padding-bottom:6px}
  .f1c-bank{width:100%;border-collapse:collapse}.f1c-bank td{border:1px solid #111;padding:3px 6px;font-size:11.5px}
  .f1c-row{display:grid;grid-template-columns:110px 1fr;gap:6px;margin:4px 0;font-size:12px}
  .f1c-tbl th,.f1c-tbl td{border:1px solid #111;padding:4px 6px;font-size:11.5px}
  .f1c table th,.f1c table td{width:auto}
  .f1c-tbl th{background:#fff;font-weight:700}
  .f1c-tot{width:auto;margin-left:auto;border:0}.f1c-tot td{border:0;padding:2px 6px;font-size:12px}
  .r{text-align:right}.c{text-align:center}
  .f1c-sign{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:26px;font-size:12px}
  .f1c-sign div{border-top:1px solid #111;padding-top:4px}
</style>`;

/** Счёт на оплату (1С). opts: {number, date, supplier, buyer, basis, rows, vatPayer, title, director} */
function form1cInvoiceBody(opts) {
  const s = opts.supplier || {};
  const b = s.bank || {};
  const bank = `<table class="f1c-bank"><tr><td colspan="2" rowspan="2">${esc(b.bankName || '—')}<br><small>Банк получателя</small></td><td>БИК</td><td>${esc(b.bankBik || '')}</td></tr>
    <tr><td>Сч. №</td><td>${esc(b.bankCorrAccount || '')}</td></tr>
    <tr><td>ИНН ${esc(s.inn || '')}</td><td>КПП ${esc(s.kpp || '')}</td><td rowspan="2">Сч. №</td><td rowspan="2">${esc(b.bankAccount || '')}</td></tr>
    <tr><td colspan="2">${esc(s.name || '—')}<br><small>Получатель</small></td></tr></table>`;
  return `${FORM1C_STYLES}<div class="f1c">${bank}
    <h1>${esc(opts.title || 'Счёт на оплату')} № ${esc(opts.number || '—')} от ${esc(opts.date || '')}</h1>
    <div class="f1c-row"><span>Поставщик<br>(Исполнитель):</span><b>${esc(form1cPartyText(s))}</b></div>
    <div class="f1c-row"><span>Покупатель<br>(Заказчик):</span><b>${esc(form1cPartyText(opts.buyer))}</b></div>
    <div class="f1c-row"><span>Основание:</span><span>${esc(opts.basis || '—')}</span></div>
    ${form1cServicesHtml(opts.rows, opts.vatPayer, 'Всего к оплате:')}
    <div class="f1c-sign"><div>Руководитель _____________ / ${esc(opts.director || '_____________')}</div><div>Бухгалтер _____________ / _____________</div></div></div>`;
}

/** Акт (1С). opts: {number, date, executor, customer, basis, rows, vatPayer, execSigner, custSigner} */
function form1cActBody(opts) {
  return `${FORM1C_STYLES}<div class="f1c">
    <h1>Акт № ${esc(opts.number || '—')} от ${esc(opts.date || '')}</h1>
    <div class="f1c-row"><span>Исполнитель:</span><b>${esc(form1cPartyText(opts.executor))}</b></div>
    <div class="f1c-row"><span>Заказчик:</span><b>${esc(form1cPartyText(opts.customer))}</b></div>
    <div class="f1c-row"><span>Основание:</span><span>${esc(opts.basis || '—')}</span></div>
    ${form1cServicesHtml(opts.rows, opts.vatPayer, 'Всего оказано услуг:')}
    <p>Вышеперечисленные услуги выполнены полностью и в срок. Заказчик претензий по объёму, качеству и срокам оказания услуг не имеет.</p>
    <div class="f1c-sign"><div>ИСПОЛНИТЕЛЬ<br><br>_____________ / ${esc(opts.execSigner || '_____________')}</div><div>ЗАКАЗЧИК<br><br>_____________ / ${esc(opts.custSigner || '_____________')}</div></div></div>`;
}
