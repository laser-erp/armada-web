// Заказ 32 (own, без режима/тарифа): подсказка «не задан», а не дефолтные «7+1»/«4 ч»; для своей машины — не «Агент +15%».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function sandbox(file, extra = {}) {
  const sb = {
    console,
    state: { orders: [], companies: [], shifts: [] },
    window: null,
    findCompanyById: () => ({ id: 'co', name: 'ООО Армада' }),
    currentOwnCompany: () => ({ id: 'co' }),
    currentAdminPricingRole: () => 'agent',
    adminMarkupForCurrent: () => ({ type: 'percent', value: 15 }),
    ADMIN_LOGIST_CLIENT_MARKUP: 1.35,
    fmt: (v) => String(v),
    ...extra,
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, file), 'utf8'), sb, { filename: file });
  return sb;
}
test('без вида оплаты и пакета — «не задан», без дефолтного 7+1', () => {
  const sb = sandbox('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js');
  const pair = sb.adminOrderLogistPricePair({ id: 'o32', executorType: 'own', ownCompanyId: 'co' });
  assert.equal(pair.hint, 'Вид оплаты не задан');
  assert.equal(pair.carrier, 0);
  const shift = sb.adminOrderLogistPricePair({ id: 'o32', ownCompanyId: 'co', orderPricingMode: 'shift' });
  assert.equal(shift.hint, 'Пакет смены не задан');
});
test('рейс с ценой без режима — «Рейс: фикс в заявке», а не «Пакет смены не задан»', () => {
  const FR = { orderPricingMode: () => 'trip', orderTripPrice: () => 5000, carrierBaseForOrder: () => 0 };
  const sb = sandbox('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js', {
    armadaFleetRates: FR,
  });
  const pair = sb.adminOrderLogistPricePair({ id: 'o', ownCompanyId: 'co', tripPrice: 5000 });
  assert.equal(pair.hint, 'Рейс: фикс в заявке');
  assert.equal(pair.carrier, 5000);
});
test('явный режим и пакет — подсказка по тарифу', () => {
  const FR = { orderPricingMode: () => 'shift', carrierBaseForOrder: () => 18000 };
  const sb = sandbox('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js', {
    armadaFleetRates: FR,
  });
  const pair = sb.adminOrderLogistPricePair({
    id: 'o16', ownCompanyId: 'co', orderPricingMode: 'shift', cityShiftCode: '7+1',
  });
  assert.equal(pair.hint, 'Смена: пакет × ставка');
  assert.equal(pair.carrier, 18000);
});
test('свой заказ — «Своя машина», а не «Агент: к перевозчику +15%»', () => {
  const sb = sandbox('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-data.js');
  assert.equal(sb.adminOrderPriceHintLine({ id: 'o32', executorType: 'own' }), 'Своя машина');
  assert.equal(sb.adminOrderPriceHintLine({ id: 'o1', executorType: 'partner' }), 'Агент: к перевозчику + 15% наценки.');
});
