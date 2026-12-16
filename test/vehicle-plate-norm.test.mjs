/** 16.12: норма ГСМ ищется по номеру ТС без учёта пробелов/регистра/латинских двойников.
 *  Прод-заказы хранили «М 277 НО 198», карточка ТС — «М277НО 198» → бралась норма 20 вместо 18. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadARefSandbox } from './a-ref-harness.mjs';

test('vehicle(plate): «М 277 НО 198» находит карточку «М277НО 198» (норма 18)', () => {
  const CO = 'b5a8c1ce-0002-483e-8ee7-f65abc77e1ea';
  const sb = loadARefSandbox(CO);
  sb.state.vehicles = [{ id: 'v1', plate: 'М277НО 198', companyId: CO, consumptionPer100Km: 18 }];
  assert.equal(sb.vehicle('М 277 НО 198', CO).consumptionPer100Km, 18);
  assert.equal(sb.vehicle('М277НО 198', CO).consumptionPer100Km, 18);
  assert.equal(sb.vehicle('M277HO198', CO).consumptionPer100Km, 18);
  assert.equal(sb.vehicle('Х000ХХ 00', CO).consumptionPer100Km, 20); // нет карточки — типовая 20
});
