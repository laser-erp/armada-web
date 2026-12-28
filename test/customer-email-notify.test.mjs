/* 17.12: галочка «Письма заказчику на e-mail» в карточке контрагента + API для бота. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('форма компании: отдельные галочки под каждый тип письма (по умолчанию включены)', () => {
  const html = read('cabinets/tk/shared/catalogs/company-editor/cce-form-html.js');
  for (const k of ['ask', 'notice', 'remind', 'arrive', 'fail', 'manual']) {
    assert.match(html, new RegExp(`\\['${k}','`), `нет галочки ${k}`);
  }
  assert.match(html, /id="co-email-\$\{k\}"/);
  assert.match(html, /companyEmailNotifyEnabled\(c,k\)\?'checked'/);
  assert.match(html, /Письма заказчику на e-mail/);
});

test('форма компании: возле каждого уведомления — текст (пример) отправляемого письма', () => {
  const html = read('cabinets/tk/shared/catalogs/company-editor/cce-form-html.js');
  assert.match(html, /emailTexts=\{/);
  assert.match(html, /co-email-text">\$\{esc\(emailTexts\[k\]\)\}/);
  for (const phrase of ['Тема: «Оплата по перевозке', 'прибыло в отделение', 'не удалось вам вручить', 'Темы разные']) {
    assert.match(html, new RegExp(phrase), `нет примера текста: ${phrase}`);
  }
  assert.match(read('redesign-company-card.css'), /\.co-email-text/);
  assert.match(read('redesign-catalog.part-01.css'), /#co-customer-fields > \.co-email-list/);
});

test('сохранение компании: emailNotify (по типам) уходит в компанию', () => {
  const src = read('cabinets/tk/shared/catalogs/company-editor/cce-save.js');
  assert.match(src, /EMAIL_NOTIFY_KEYS\.forEach/);
  assert.match(src, /emailNotify:roles\.includes\('customer'\)\?emailNotify:undefined/);
});

test('нормализация и слияние: выключенные типы не теряются', () => {
  assert.match(read('core/app/app-normalize-all-phones.js'), /normalizeEmailNotify/);
  assert.match(read('core/app/app-normalize-all-phones.js'), /function companyEmailNotifyEnabled/);
  assert.match(read('core/app/app-upsert-company.js'), /prev\.emailNotify/);
});

test('журнал контрагентов: чипы по каждому выключенному типу и зелёный «письма вкл»', () => {
  const src = read('core/admin-cabinet-settings/admin-cabine-render-cabinet-settings-fleet.js');
  assert.match(src, /chip red">.*выкл/);
  assert.match(src, /chip ok">письма вкл/);
  assert.match(src, /EMAIL_NOTIFY_LABELS/);
});

test('API АРМАДЫ: супер-эндпоинт политики почты и сбор адресов компании', () => {
  assert.match(read('../armada-api/src/server.js'), /'\/admin\/super\/email-policy'/);
  const src = read('../armada-api/src/routes/super-state.js');
  assert.match(src, /getSuperEmailPolicyHandler/);
  assert.match(src, /emailNotify === false/);
  assert.match(src, /function companyEmailAddresses/);
});
