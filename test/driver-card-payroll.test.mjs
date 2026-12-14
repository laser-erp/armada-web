/** Карточка водителя: блок «Оплата водителя» (модуль payroll, руководитель) — показ, чтение в d.payScheme, прежний % без модуля. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'cabinets/tk/roles/logist/blocks/driver-card/driver-card-payroll.js'), 'utf8');
const mk = (moduleOn, head, fields) => {
  const els = {};
  Object.entries(fields || {}).forEach(([id, v]) => { els[id] = typeof v === 'boolean' ? { checked: v } : { value: v }; });
  const sb = vm.createContext({
    esc: (s) => String(s ?? ''),
    cabinetModuleEnabledForUi: (m) => (m === 'payroll' ? moduleOn : true),
    canAccessCabinetSettingsHub: () => head,
    isSuperAdmin: () => false,
    $: (id) => els[id] || null,
    document: { getElementById: (id) => (id === 'dc-pay-section' ? {} : null) },
    alert: (m) => { sb.lastAlert = m; },
  });
  vm.runInContext(src, sb);
  return sb;
};

// модуль выключен — блока нет
assert.equal(mk(false, true).driverCardPayrollHtml({ salaryPercent: 30 }), '');
// модуль включён — 5 частей, прежние 30% перенесены в «% от заказа»
const html = mk(true, true).driverCardPayrollHtml({ salaryPercent: 25 });
for (const t of ['Оклад в месяц', 'За смену', 'За час', 'За километр', '% от заказа']) assert.ok(html.includes(t), t);
assert.ok(/id="dc-pay-percent-on" checked/.test(html), '% включён по прежней настройке');
assert.ok(html.includes('value="25"'));
// логист (не руководитель) — только просмотр
assert.ok(mk(true, false).driverCardPayrollHtml({}).includes(' disabled'));

// чтение: оклад + смена + % от «с НДС»
const sb = mk(true, true, {
  'dc-pay-salary-on': true, 'dc-pay-salary': '40 000',
  'dc-pay-shift-on': true, 'dc-pay-shift': '2000',
  'dc-pay-hour-on': false, 'dc-pay-hour': '',
  'dc-pay-km-on': false, 'dc-pay-km': '',
  'dc-pay-percent-on': true, 'dc-pay-percent': '10', 'dc-pay-base': 'withVat',
});
const d = { salaryPercent: 30 };
assert.equal(sb.readDriverCardPayrollInto(d), true);
assert.equal(d.payScheme.salaryMonth, 40000);
assert.equal(d.payScheme.perShift, 2000);
assert.equal(d.payScheme.hourOn, false);
assert.equal(d.payScheme.percentBase, 'withVat');
assert.equal(d.salaryPercent, 10, '% держится в salaryPercent для прибыли в заявке');
// неверное число — не сохраняем
const bad = mk(true, true, { 'dc-pay-salary-on': true, 'dc-pay-salary': 'abc' });
assert.equal(bad.readDriverCardPayrollInto({}), false);
assert.ok(/число/.test(bad.lastAlert));
// логист не может менять — схема не трогается
const lg = mk(true, false, { 'dc-pay-percent-on': true, 'dc-pay-percent': '90' });
const d2 = { salaryPercent: 30 };
assert.equal(lg.readDriverCardPayrollInto(d2), true); assert.equal(d2.payScheme, undefined); assert.equal(d2.salaryPercent, 30);
console.log('driver-card-payroll.test.mjs: OK');
