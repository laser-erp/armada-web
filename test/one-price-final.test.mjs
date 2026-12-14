/**
 * Одна цена заказчику (З23, решение Евгения 02.11): ориентир = итог логиста; закрытые/со счётом не пересчитываются;
 * ручная цена логиста главнее; разбивка в карточке заказчика.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadTariffSandbox, seedCompany } from '../../scripts/qa-tariff-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CO = 'qa-co-one-price';
const L = (s) => new Date(s).toISOString();

function world() {
  const sb = loadTariffSandbox();
  const co = seedCompany(sb, CO);
  co.ratesCorrectedByOwner = true;
  co.ratesByType = [{ type: 'board', companyOverride: true, city: {
    hourlyRate: 2250, shiftOptions: [{ code: '7+1', workHours: 7, deliveryHours: 1, price: 20000 }] }, intercity: { perKm: 87 } }];
  co.acceptanceRules = { cutOffTime: '16:00', appliesTo: 'next_day', urgentSurcharge: 1.3, allowAfterCutOff: true };
  sb.state.invoices = [];
  return { sb, co };
}
function draft(over) {
  return Object.assign({
    ownCompanyId: CO, fulfillment: 'direct', orderPricingMode: 'shift', cityShiftCode: '7+1',
    pricingUrgency: 'standard', reqBodyType: 'board', vehicleTypeIds: ['board'], tripMode: 'city', routeKm: 40,
    vehiclePlate: 'А111АА77',
  }, over);
}
const call = (sb, fn, ...a) => vm.runInContext(`(${fn})`, sb)(...a);

// 1. ориентир = итог для одной и той же заявки
for (const [name, placedAt, vehicleAt, late] of [
  ['воскресенье 20:00 → среда', L('2026-11-01T20:00:00'), L('2026-11-04T10:00:00'), false],
  ['вторник 17:00 на среду', L('2026-11-03T17:00:00'), L('2026-11-04T10:00:00'), true],
]) {
  const { sb } = world();
  const orient = sb.suggestCustomerOrderPrice(draft({ placedAt, vehicleAt, createdAt: placedAt }));
  const saved = draft({ vehicleAt, createdAt: placedAt, id: 'o1', status: 'new' }); // сохранённая заявка: без placedAt
  const fp = sb.customerOrderFinalPrice(saved);
  assert.ok(fp && fp.total > 0, name);
  assert.equal(fp.total, Math.round(orient.minimumCash), `${name}: ориентир ${orient.minimumCash} = итог ${fp.total}`);
  assert.equal(fp.lines.some((l) => /Поздняя/.test(l.label)), late, `${name}: «поздняя» ${late}`);
  assert.ok(!fp.lines.some((l) => /выходной/i.test(l.label)), `${name}: без выходного`);
}

// 2. закрытая заявка и заявка со счётом: старая сумма, новое правило не применяется
{
  const { sb } = world();
  const vehicleAt = L('2026-11-04T10:00:00');
  const base = draft({ vehicleAt, createdAt: L('2026-11-03T17:00:00'), id: 'o2' });
  const fresh = sb.customerOrderFinalPrice(Object.assign({}, base, { status: 'new' }));
  const closed = sb.customerOrderFinalPrice(Object.assign({}, base, { closedAt: L('2026-11-05T10:00:00') }));
  assert.ok(fresh.lines.some((l) => /Поздняя/.test(l.label)), 'незакрытая: поздняя от createdAt');
  assert.ok(!closed.lines.some((l) => /Поздняя/.test(l.label)), 'закрытая: «поздняя» от createdAt не добавилась');
  const closedOld = sb.calculateClientTariff(Object.assign({}, base, { closedAt: 'x' }), null);
  assert.equal(closed.total, Math.round(closedOld.totalCash), 'закрытая — прежний расчёт (без placedAt)');
  // со счётом
  sb.findInvoiceByOrderId = (id) => (id === 'o2' ? { id: 'inv1', orderId: 'o2', amount: 12345 } : null); // customer-invoice.js не грузится в песочнице
  const inv = Object.assign({}, base);
  assert.equal(sb.orderPriceLocked(inv), true, 'со счётом — зафиксирована');
  assert.equal(sb.orderPricingPlacedAt(inv), null, 'со счётом placedAt не подставляется');
  assert.equal(sb.applyAutoPriceForClient(inv), false, 'со счётом цену не трогаем');
  assert.equal(inv.priceForClient, undefined);
  // со штампом placed1 правило сохраняется и после закрытия
  const stamped = Object.assign({}, base, { closedAt: 'x', priceRule: 'placed1' });
  assert.equal(sb.orderPricingPlacedAt(stamped), base.createdAt);
}

// 3. при назначении — итог по тарифу; ручная цена главнее
{
  const { sb } = world();
  const o = draft({ vehicleAt: L('2026-11-04T10:00:00'), createdAt: L('2026-11-03T17:00:00'), id: 'o3', pricePending: true });
  assert.equal(sb.applyAutoPriceForClient(o), true);
  const fp = sb.customerOrderFinalPrice(o);
  assert.equal(o.priceForClient, fp.total);
  assert.equal(o.price, fp.total);
  assert.equal(o.pricePending, false);
  assert.equal(o.priceRule, 'placed1');
  // логист ввёл свою цену
  o.priceForClient = fp.total + 5000;
  sb.stampManualPriceForClient(o);
  assert.equal(o.priceForClientManual, true);
  const manual = o.priceForClient;
  assert.equal(sb.applyAutoPriceForClient(o), false);
  assert.equal(o.priceForClient, manual, 'ручная цена не перезаписана');
  // вернул цену по тарифу — снова автоматическая
  o.priceForClient = fp.total;
  sb.stampManualPriceForClient(o);
  assert.equal(o.priceForClientManual, false);
}

// 4. разбивка в карточке заказчика
{
  const { sb } = world();
  const o = draft({ vehicleAt: L('2026-11-07T10:00:00'), createdAt: L('2026-11-03T17:00:00'), id: 'o4' }); // суббота + поздняя? (вт 17:00 на сб — нет)
  sb.applyAutoPriceForClient(o);
  const lines = sb.customerOrderPriceBreakdownLines(o);
  assert.ok(lines.length >= 2 && lines[0].label === 'База', JSON.stringify(lines));
  assert.ok(lines.some((l) => /выходной/i.test(l.label)), 'выходной в разбивке');
  const part05 = readFileSync(path.join(root, 'cabinets/customer/blocks/portal/customer-portal-part05-repeat.js'), 'utf8');
  const fnSrc = part05.match(/function customerOrderPriceBreakdownHtml[\s\S]*?\n\}\n/)[0];
  const html = vm.runInNewContext(`${fnSrc}; customerOrderPriceBreakdownHtml`, {
    customerOrderPriceBreakdownLines: (x) => sb.customerOrderPriceBreakdownLines(x), esc: (s) => String(s), fmt: (n) => String(n),
  })(o);
  assert.match(html, /База: \d+ ₽/);
  assert.match(html, /выходной/i);
  // сумма не совпала с итогом (логист поменял цену) — разбивки нет
  o.priceForClient += 1000;
  assert.equal(sb.customerOrderPriceBreakdownLines(o).length, 0);
  const p12 = readFileSync(path.join(root, 'cabinets/customer/blocks/portal/customer-portal-part12-render.js'), 'utf8');
  assert.match(p12, /customerOrderPriceBreakdownHtml\(o\)/);
}
// 5) цена, названная заказчиком (priceOffer выше тарифа): при назначении не перезаписывается; в карточке «Ваша цена … (по тарифу …)»
{
  const { sb } = world();
  const o = draft({ vehicleAt: L('2026-11-04T10:00:00'), createdAt: L('2026-11-03T12:00:00'), id: 'o5', pricePending: false });
  const tariff = sb.customerOrderFinalPrice(o).total;
  const offer = tariff + 3000;
  o.priceForClient = offer; o.price = offer; o.customerPriceOffer = offer;
  assert.equal(sb.applyAutoPriceForClient(o), false, 'цена заказчика не перезаписывается');
  assert.equal(o.priceForClient, offer, 'после назначения priceForClient = priceOffer');
  const lines = sb.customerOrderPriceBreakdownLines(o);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].label, 'Ваша цена');
  assert.equal(lines[0].amount, offer);
  assert.equal(lines[0].tariffTotal, tariff);
  const part05 = readFileSync(path.join(root, 'cabinets/customer/blocks/portal/customer-portal-part05-repeat.js'), 'utf8');
  const fnSrc = part05.match(/function customerOrderPriceBreakdownHtml[\s\S]*?\n\}\n/)[0];
  const html = vm.runInNewContext(`${fnSrc}; customerOrderPriceBreakdownHtml`, {
    customerOrderPriceBreakdownLines: (x) => sb.customerOrderPriceBreakdownLines(x), esc: (x) => String(x), fmt: (n) => String(n),
  })(o);
  assert.ok(html.includes(`Ваша цена: ${offer} ₽ (по тарифу ${tariff} ₽)`), html);
  assert.ok(!/База|Поздняя|выходной/i.test(html), 'строк надбавок нет');
  assert.match(readFileSync(path.join(root, 'cabinets/customer/blocks/portal/customer-portal-part14.js'), 'utf8'), /customerPriceOffer:\(draft\.priceOffer!=null/);
  // без предложенной цены (подставлен ориентир) — автоподстановка как раньше
  const o2 = draft({ vehicleAt: L('2026-11-04T10:00:00'), createdAt: L('2026-11-03T12:00:00'), id: 'o6', priceForClient: tariff - 1 });
  assert.equal(sb.applyAutoPriceForClient(o2), true);
  assert.equal(o2.priceForClient, tariff);
}
console.log('one-price-final.test.mjs passed');
process.exit(0);
