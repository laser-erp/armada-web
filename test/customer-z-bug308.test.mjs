/** №308 — кабинет заказчика /z: автовход после инвайта, хардкод имён, «без цены», дата «в прошлом», счётчики, тур. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

const html = read('index.html');
const invite = read('customer-invite.js');
const submit = read('cabinets/customer/blocks/portal/customer-portal-part13-submit.js');

// —— №2: в HTML-заготовках /z нет хардкода «ООО «Армада»» / «ООО «АртДекор»» (только кабинет заказчика) ——
{
  assert.ok(!/id="cust-side-firm">ООО/.test(html), 'cust-side-firm без хардкода');
  assert.ok(!/id="cust-portal-sub">Перевозчик/.test(html), 'cust-portal-sub без хардкода');
  assert.ok(!/cust-eyebrow-org">ООО/.test(html), 'cust-eyebrow-org без хардкода');
  for (const id of ['cust-checklist-carrier', 'cust-orders-sub-carrier', 'cust-orders-sum-carrier-sub']) {
    assert.ok(html.includes(`id="${id}"`), `index.html: есть #${id}`);
  }
}

// —— №3: пустая цена → pricePending (offered=null), без автоподстановки минимума ——
{
  assert.ok(/let offered=draft\.priceOffer!=null\?Math\.round\(draft\.priceOffer\):null/.test(submit), 'submit: offered=null при пустой цене');
  assert.ok(submit.includes('offered==null, bookedPlate'), 'submit: pricePending=offered==null');
  const catalog = read('cabinets/customer/blocks/portal/customer-portal-part10-catalog.js');
  assert.ok(!/priceEl\.value=String\(clientAmount\)/.test(catalog), 'catalog: нет автоподстановки минимума в #cust-price');
}

// —— №4: будущая дата подачи — не «в прошлом» (сравнение по календарной дате, без сдвига таймзоны) ——
{
  const code = read('cabinets/customer/blocks/portal/customer-portal-part05-repeat.js');
  const sb = { Date, console, Math, String, Number };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(code, sb, { filename: 'part05-repeat.js' });
  const warn = sb.customerOrderVehicleAtPastWarning;
  assert.equal(typeof warn, 'function');
  assert.equal(warn({ vehicleAt: '2030-01-01T10:00:00.000Z' }), '', 'будущее (ISO) — не «в прошлом»');
  assert.equal(warn({ vehicleAt: '2030-01-01' }), '', 'будущее (только дата) — не «в прошлом»');
  assert.ok(warn({ vehicleAt: '2020-01-01T10:00:00.000Z' }).includes('в прошлом'), 'прошлое (ISO) — «в прошлом»');
  assert.ok(warn({ vehicleAt: '2020-01-01' }).includes('в прошлом'), 'прошлое (только дата) — «в прошлом»');
}

// —— №5: единый счётчик «Бух.доки» (одна переменная для бейджа/страницы/профиля) ——
{
  const code = read('cabinets/customer/blocks/portal/customer-portal-part01-tabs.js');
  const sb = { document: { querySelectorAll: () => [] }, console };
  sb.window = sb; sb.globalThis = sb;
  vm.runInNewContext(code, sb, { filename: 'part01-tabs.js' });
  assert.equal(typeof sb.customerDocsTabBadgeCount, 'function');
  assert.equal(sb.customerDocsTabBadgeCount(), 0, 'счётчик по умолчанию 0');
  assert.ok(/function customerDocsTabBadgeCount\(\)\{\s*return customerDocsAttentionRows;/.test(code), 'счётчик — одна переменная (single source)');
  assert.ok(!/invoiceReadyForCustomer/.test(code.replace(/function customerDocsTabBadgeCount[\s\S]*?\n\}/, '')), 'бейдж больше не вычитает invPending отдельно');
}

// —— №6: при отправке заявки тур закрывается (нет повторного появления/перекрытия) ——
{
  assert.ok(/custCpDismissOnboarding\(\)/.test(submit), 'submit: тур закрывается перед отправкой');
}

// —— №1: автовход после инвайта — регистрация пишет сессию/токен и уходит в портал ——
{
  assert.ok(/location\.replace\(path\)/.test(invite), 'invite: редирект в портал после регистрации');
  assert.ok(/setArmadaApiToken\(out\.data\.token\)/.test(invite), 'invite: сохраняет JWT заказчика');
  assert.ok(/armada_api_role_token_v1:z/.test(invite), 'invite: JWT кладётся и в скоуп /z (:z) — иначе /z читает старый :z-токен');
  assert.ok(/armada_customer_session_v1/.test(invite), 'invite: пишет сессию заказчика');
  assert.ok(/ARMADA_CUSTOMER_PORTAL_ACTIVE\s*=\s*true/.test(invite), 'invite: помечает кабинет заказчика активным');
}

console.log('customer-z-bug308.test.mjs passed');
process.exit(0);
