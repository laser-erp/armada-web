/** Приём документов в /a: камера/файл, загрузка, черновик, действия. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const FILES = ['styles', 'api', 'ui', 'upload', 'draft', 'draft-photo', 'actions'].map((n) => read(`core/doc-intake/doc-intake-${n}.js`));
const ALL = FILES.join('\n');
const BOOT_TK = read('cabinets/boot/boot-tk.js');

function sandbox(extra = {}) {
  const sb = {
    console, Date, Math, JSON, String, Number, Array, Object, RegExp, Set, Map, URL,
    TextDecoder, TextEncoder, Uint8Array,
    setTimeout, clearTimeout,
    esc: (s) => String(s == null ? '' : s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'),
    window: {},
    state: { orders: [], vehicles: [] },
    alert: () => {},
    ...extra,
  };
  vm.runInNewContext(ALL, sb, { filename: 'doc-intake.js' });
  return sb;
}

describe('приём документов: экран и входы', () => {
  it('кнопка «Добавить документ» и камера/файл с нужными accept', () => {
    assert.match(ALL, /Добавить документ/);
    assert.match(ALL, /Сфотографировать/);
    assert.match(ALL, /Выбрать файл/);
    assert.match(ALL, /accept="image\/\*" capture="environment"/);
    assert.match(ALL, /accept="image\/\*,application\/pdf,\.doc,\.docx" multiple/);
    assert.match(ALL, /data-di-camera-input/);
    assert.match(ALL, /data-di-file-input/);
  });
  it('кнопки черновика: заказ, расход, привязка, документ заказа', () => {
    assert.match(ALL, /Создать заказ/);
    assert.match(ALL, /Создать расход/);
    assert.match(ALL, /Привязать к заказу/);
    assert.match(ALL, /Сохранить как документ заказа/);
    assert.match(ALL, /Сохранить черновик/);
    assert.match(ALL, /Удалить эту запись приёма и файл/);
  });
  it('модули подключены на /a и таблица стилей создаётся из JS', () => {
    ['doc-intake-styles.js', 'doc-intake-api.js', 'doc-intake-ui.js', 'doc-intake-upload.js', 'doc-intake-draft.js', 'doc-intake-draft-photo.js', 'doc-intake-actions.js']
      .forEach((f) => assert.match(BOOT_TK, new RegExp(f.replace('.', '\\.'))));
    assert.match(ALL, /function docIntakeEnsureStyles/);
    assert.match(ALL, /doc-intake-style/);
  });
  it('адаптив для телефона 390px', () => {
    assert.match(ALL, /@media\(max-width:520px\)/);
    assert.match(ALL, /di-drop-btns\{flex-direction:column\}/);
    assert.match(ALL, /di-overlay\{padding:0;align-items:stretch\}/);
  });
});

describe('приём документов: разметка и подписи', () => {
  it('уверенность: высокая/средняя/низкая и «не найдено»', () => {
    const sb = sandbox();
    vm.runInContext(`docIntakeState.fieldLabels={customer:'Заказчик', price:'Ставка'};`, sb);
    let html = sb.docIntakeFieldHtml('customer', 'ООО «Ромашка»', 0.9);
    assert.match(html, /data-di-field="customer"/);
    assert.match(html, /di-conf-hi/);
    assert.match(html, /90%/);
    assert.match(html, /ООО «Ромашка»/);
    html = sb.docIntakeFieldHtml('price', '', 0);
    assert.match(html, /di-conf-low/);
    assert.match(html, /не найдено/);
    html = sb.docIntakeFieldHtml('customer', 'X', 0.5);
    assert.match(html, /di-conf-mid/);
    html = sb.docIntakeFieldHtml('date', '2026-12-27', 0.8);
    assert.match(html, /type="text"/);
    assert.match(html, /value="27\.12\.2026"/);
    html = sb.docIntakeFieldHtml('date', '', 0);
    assert.match(html, /placeholder="ДД\.ММ\.ГГГГ"/);
    html = sb.docIntakeFieldHtml('time', '', 0);
    assert.match(html, /placeholder="ЧЧ:ММ"/);
  });
  it('карточка загрузки: вид, статус, заказчик, заказ/расход', () => {
    const sb = sandbox();
    const card = sb.docIntakeRenderCard({
      id: 'i1', kindLabel: 'заявка на перевозку', status: 'recognized', fileName: 'photo.jpg',
      createdAt: '2026-12-26T12:00:00+03:00', fields: { customer: 'ООО «Ромашка»' }, orderNumber: '32',
    });
    assert.match(card, /заявка на перевозку/);
    assert.match(card, /Распознан/);
    assert.match(card, /ООО «Ромашка»/);
    assert.match(card, /заказ №32/);
    assert.match(card, /data-di-open/);
  });
  it('письмо из почты: пометка mail, отправитель и тема', () => {
    const sb = sandbox();
    const card = sb.docIntakeRenderCard({
      id: 'm1', kindLabel: 'заявка на перевозку', status: 'recognized', fileName: 'zayavka.txt',
      createdAt: '2026-12-27T12:00:00+03:00', fields: { customer: 'ООО «Ромашка»' },
      source: 'mail', mailFrom: 'Ромашка <log@romashka.ru>', mailSubject: 'Заявка на 27.12',
    });
    assert.match(card, /di-tag-mail/);
    assert.match(card, /письмо/);
    assert.match(card, /От: Ромашка &lt;log@romashka\.ru&gt;/);
    assert.match(card, /Тема: Заявка на 27\.12/);
  });
  it('дата для формы заказа и виды-деньги', () => {
    const sb = sandbox();
    assert.equal(sb.docIntakeDateRu('2026-12-27'), '27.12.2026');
    assert.equal(sb.docIntakeIsMoneyKind('receipt_shop'), true);
    assert.equal(sb.docIntakeIsMoneyKind('receipt_fuel'), true);
    assert.equal(sb.docIntakeIsMoneyKind('act'), true);
    assert.equal(sb.docIntakeIsMoneyKind('ttn'), false);
    assert.equal(sb.docIntakeIsMoneyKind('zayavka'), false);
  });
  it('фото сжимается до 600 КБ и уходит JPEG (как в API)', () => {
    assert.match(ALL, /compressDocPhotoFile\(file, 600\)/);
    assert.match(ALL, /mime: 'image\/jpeg'/);
    assert.match(ALL, /6 \* 1024 \* 1024/);
  });
  it('погрузка файла в API: /doc-intake, multipart не нужен', () => {
    assert.match(ALL, /docIntakeJson\('\/doc-intake'/);
    assert.match(ALL, /\/doc-intake\/\$\{encodeURIComponent\(id\)\}\/expense/);
    assert.match(ALL, /\/doc-intake\/\$\{encodeURIComponent\(id\)\}\/recognize/);
  });
});

describe('приём документов: фото чека, топливные поля, текст', () => {
  it('черновик подключает превью файла через blob-url', () => {
    const PHOTO = read('core/doc-intake/doc-intake-draft-photo.js');
    assert.match(ALL, /docIntakeDraftPhotoMount\(item, ov\)/);
    assert.match(ALL, /docIntakeDraftPhotoRevoke/);
    assert.match(PHOTO, /URL\.createObjectURL\(blob\)/);
    assert.match(PHOTO, /data-di-photo-img/);
    assert.match(PHOTO, /Открыть файл/);
    assert.match(PHOTO, /Открыть фото/);
    assert.match(PHOTO, /Открыть текст/);
    assert.match(PHOTO, /anchor\.parentNode\.insertBefore\(wrap, anchor\)/);
    const sb = sandbox();
    assert.equal(sb.docIntakeOpenFile.__diPhotoTextWrapped, true);
  });
  it('блок превью монтируется в .di-dialog, а не в overlay', () => {
    const calls = [];
    const makeEl = () => ({
      className: '', innerHTML: '', textContent: '', id: '', attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; },
      querySelector() { return null; },
      insertBefore(node, anchor) { calls.push({ via: 'parentNode', node, anchor }); return node; },
      appendChild(node) { calls.push({ via: 'appendChild', node }); return node; },
    });
    const anchor = makeEl();
    const dlg = makeEl();
    anchor.parentNode = dlg;
    const overlay = {
      querySelector(sel) { return sel === '.di-kind-row' ? anchor : null; },
      insertBefore() { throw new Error('overlay.insertBefore must not be used'); },
    };
    const document = {
      head: { appendChild() {} },
      getElementById() { return null; },
      querySelector() { return null; },
      createElement() { return makeEl(); },
    };
    const sb = sandbox({ document });
    sb.docIntakeFileBlob = () => new Promise(() => {});
    sb.docIntakeDraftPhotoMount({ id: 'p1', fileName: 'photo.png', mime: 'image/png' }, overlay);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].via, 'parentNode');
    assert.equal(calls[0].anchor, anchor);
    assert.equal(calls[0].node.className, 'di-photo');
  });
  it('магазинный чек скрывает ГСМ, чек АЗС — показывает', () => {
    const sb = sandbox();
    vm.runInContext(`docIntakeState.kindFields = {
      receipt_shop: ['name', 'number', 'sum', 'supplier', 'date', 'time'],
      receipt_fuel: ['name', 'number', 'sum', 'supplier', 'date', 'time', 'liters', 'unitPrice', 'fuel'],
    }; docIntakeState.fieldLabels = {};`, sb);
    const base = { id: 'd1', status: 'draft', fields: { sum: 97 }, confidence: {} };
    let html = sb.docIntakeDraftHtml({ ...base, kind: 'receipt_shop' });
    assert.match(html, /data-di-field="sum"/);
    assert.doesNotMatch(html, /data-di-field="liters"/);
    assert.doesNotMatch(html, /data-di-field="unitPrice"/);
    assert.doesNotMatch(html, /data-di-field="fuel"/);
    html = sb.docIntakeDraftHtml({ ...base, kind: 'receipt_fuel', fields: { sum: 3847.5, liters: 40.5, unitPrice: 95, fuel: 'АИ-95' } });
    assert.match(html, /data-di-field="liters"/);
    assert.match(html, /data-di-field="unitPrice"/);
    assert.match(html, /data-di-field="fuel"/);
  });
  it('текст письма декодируется: UTF-8 и cp1251 без кракозябр', () => {
    const sb = sandbox();
    const utf = new TextEncoder().encode('Привет, это письмо 2ГИС');
    let r = sb.docIntakeDecodeText(utf);
    assert.equal(r.encoding, 'utf-8');
    assert.equal(r.text, 'Привет, это письмо 2ГИС');
    const cp = new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]);
    r = sb.docIntakeDecodeText(cp);
    assert.equal(r.encoding, 'windows-1251');
    assert.equal(r.text, 'Привет');
    assert.equal(sb.docIntakeDraftPhotoIsText({ mime: 'text/plain', fileName: 'x.bin' }), true);
    assert.equal(sb.docIntakeDraftPhotoIsText({ mime: 'application/octet-stream', fileName: 'письмо.eml' }), true);
    assert.equal(sb.docIntakeDraftPhotoIsText({ mime: 'application/pdf', fileName: 'x.pdf' }), false);
  });
});
