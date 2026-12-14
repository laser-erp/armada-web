// Евгений 10.11: подпись компании для заказчиков — выбор кабинета, по умолчанию «Ваш логистический партнёр».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
function sandbox(form) {
  const els = form || {};
  const sb = { console, $: (id) => els[id] || null, esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) };
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'core/themes/thm-portal-role-label.js'), 'utf8'), sb);
  vm.runInContext(readFileSync(path.join(WP, 'entry-share.js'), 'utf8'), sb);
  return sb;
}
test('по умолчанию — «Ваш логистический партнёр»', () => {
  const sb = sandbox();
  assert.equal(sb.portalRoleLabelForSpace({}), 'Ваш логистический партнёр');
  assert.match(sb.carrierBrandHtml('ООО «Армада»', { id: 's' }), /Ваш логистический партнёр/);
});
test('выбранный и свой текст попадают на вход заказчика', () => {
  const sb = sandbox();
  assert.match(sb.carrierBrandHtml('ООО «Армада»', { portalRoleLabel: 'Ваш экспедитор' }), /Ваш экспедитор/);
  assert.match(sb.carrierBrandHtml('ООО «Армада»', { portalRoleLabel: 'Логистика под ключ' }), /Логистика под ключ/);
});
test('свой текст: без < >, не длиннее 60', () => {
  const sb = sandbox();
  assert.equal(sb.portalRoleLabelClean('<b>Привет</b>'), 'bПривет/b');
  assert.equal(sb.portalRoleLabelClean('я'.repeat(80)).length, 60);
});
test('форма: «Свой текст…» сохраняет введённое, вариант по умолчанию — пустое поле', () => {
  let sb = sandbox({ 'cabinet-portal-role': { value: '__custom' }, 'cabinet-portal-role-custom': { value: '  Логистика  под ключ ' } });
  assert.equal(sb.portalRoleLabelFromForm(), 'Логистика под ключ');
  sb = sandbox({ 'cabinet-portal-role': { value: 'Ваш логистический партнёр' } });
  assert.equal(sb.portalRoleLabelFromForm(), '');
  sb = sandbox({ 'cabinet-portal-role': { value: 'Ваш перевозчик' } });
  assert.equal(sb.portalRoleLabelFromForm(), 'Ваш перевозчик');
});
