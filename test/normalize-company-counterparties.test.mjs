/** 16.12: normalizeCompany не теряет справочник ГО/ГП (counterparties) и portalLogin —
 *  без этого в /z список «Из сохранённых грузополучателей» был пуст (Панорама не видна). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadARefSandbox } from './a-ref-harness.mjs';

test('normalizeCompany сохраняет counterparties (ГО/ГП) и portalLogin', () => {
  const sb = loadARefSandbox('co-x');
  assert.equal(typeof sb.normalizeCompany, 'function', 'normalizeCompany в песочнице');
  const cp = [
    { id: 'cp-1', role: 'consignee', name: 'ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»', inn: '7806478885', kpp: '780601001', ogrn: '1127847294651', address: 'СПб, Среднеохтинский 44', contactName: 'Стародубцева', contactPhone: '+79650557731' },
    { id: 'cp-2', role: 'shipper', name: 'ООО «АртДекор»', inn: '7814717600' },
  ];
  const co = sb.normalizeCompany({ id: 'artdekor', name: 'ООО «АртДекор»', inn: '7814717600', roles: ['customer'], portalEnabled: true, portalPhone: '+79001112233', portalLogin: '+79001112233', counterparties: cp });
  assert.equal(co.counterparties.length, 2);
  assert.equal(co.counterparties[0].name, 'ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»');
  assert.equal(co.counterparties[0].inn, '7806478885');
  assert.equal(co.portalLogin, '+79001112233');
  assert.equal(co.portalEnabled, true);
  // старые данные без counterparties — поле не появляется, ничего не падает
  const old = sb.normalizeCompany({ id: 'c2', name: 'ООО «Старая»', inn: '7800000000', roles: ['customer'] });
  assert.equal(old.counterparties, undefined);
});
