/**
 * Договоры: срок действия («Действует до»), один действующий договор перевозки на заказчика, напоминания.
 * node --test web-preview/test/contract-validity-single-active.test.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
void ROOT;

let uuidSeq = 0;
const nextUuid = () => `uuid-${(uuidSeq += 1)}`;

function sandbox() {
  const companies = [
    { id: 'co-our', name: 'ООО Армада', spaceId: 'sp-executor' },
    { id: 'co-cust', name: 'ООО Артдекор', spaceId: 'sp-customer' },
    { id: 'co-cust2', name: 'ООО Другой', spaceId: 'sp-customer' },
  ];
  const state = {
    contracts: [],
    contractsCounter: { year: 2026, mainSeq: 0, tripSeq: {} },
    companies,
    orders: [],
  };
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, state, uuid: nextUuid,
    bumpDataEpoch: () => {}, alert: () => {},
    findCompanyById: (id) => companies.find((c) => c.id === id) || null,
    ownCompanyForSpaceId: (sid) => (sid === 'sp-executor' ? companies[0] : null),
    currentOwnCompany: () => companies[0],
    companyHasRole: () => false,
  };
  sb.globalThis = sb;
  vm.runInNewContext(movedFullSource('contracts.js'), sb, { filename: 'contracts.js' });
  return sb;
}

const active = (sb, opt = {}) => sb.upsertContract({
  counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'active',
  contractNumber: opt.contractNumber || undefined, contractDate: opt.contractDate || '2026-12-14',
  validUntil: opt.validUntil, subject: opt.subject || 'Договор об организации перевозки',
  spaceId: 'sp-customer',
});

describe('срок действия договора', () => {
  it('normalize: validUntil в ГГГГ-ММ-ДД (принимает и ДД.ММ.ГГГГ; пусто — бессрочный)', () => {
    const sb = sandbox();
    assert.equal(sb.normalizeContract({ validUntil: '14.12.2027' }).validUntil, '2027-12-14');
    assert.equal(sb.normalizeContract({ validUntil: '2027-12-14' }).validUntil, '2027-12-14');
    assert.equal(sb.normalizeContract({}).validUntil, '');
  });

  it('contractExpiryInfo: ok / expiring (≤30 дн.) / expired / none', () => {
    const sb = sandbox();
    const now = new Date(2026, 11, 14);
    const onDay = sb.contractExpiryInfo({ validUntil: '2026-12-14' }, now);
    assert.equal(onDay.state, 'expiring');
    assert.equal(onDay.daysLeft, 0);
    assert.equal(onDay.validUntil, '2026-12-14');
    assert.equal(sb.contractExpiryInfo({ validUntil: '2026-11-30' }, now).state, 'expired');
    assert.equal(sb.contractExpiryInfo({ validUntil: '2027-01-10' }, now).state, 'expiring');
    assert.equal(sb.contractExpiryInfo({ validUntil: '2027-06-01' }, now).state, 'ok');
    assert.equal(sb.contractExpiryInfo({}, now).state, 'none');
    assert.equal(sb.contractExpiryShort({ validUntil: '2026-11-30' }, now), 'срок истёк 30.11.2026');
    assert.equal(sb.contractExpiryShort({ validUntil: '2027-01-10' }, now), 'истекает через 27 дн.');
    assert.equal(sb.contractExpiryShort({}), 'бессрочный');
  });

  it('createMainContractDraft: срок по умолчанию — год с даты договора', () => {
    const sb = sandbox();
    const c = sb.createMainContractDraft({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', spaceId: 'sp-customer', contractDate: '2026-12-14' });
    assert.equal(c.contractDate, '2026-12-14');
    assert.equal(c.validUntil, '2027-12-14');
    assert.equal(c.status, 'draft');
    // данные из ЭЗЗ: номер/дата/срок/статус — как прислали
    const e = sb.createMainContractDraft({ counterpartyId: 'co-cust2', ourCompanyId: 'co-our', spaceId: 'sp-customer',
      contractNumber: 'б/н', contractDate: '14.12.2026', validUntil: '31.12.2027', status: 'active', subject: 'Договор об организации перевозки' });
    assert.equal(e.contractNumber, 'б/н');
    assert.equal(e.contractDate, '2026-12-14');
    assert.equal(e.validUntil, '2027-12-31');
    assert.equal(e.status, 'active');
  });
});

describe('срок оплаты', () => {
  it('режимы срока оплаты: 4 банковских дня после перевозки, по заявке; старое не ломаем', () => {
    const sb = sandbox();
    const bank = sb.normalizeContractPaymentTerms({ mode: 'bank_days_after_end', days: 4 });
    assert.equal(bank.mode, 'bank_days_after_end');
    assert.equal(bank.days, 4);
    assert.equal(bank.description, 'Оплата в течение 4 банковских дней с даты окончания перевозки');
    assert.equal(sb.contractPaymentTermText(bank), 'Оплата в течение 4 банковских дней с даты окончания перевозки');
    const per = sb.normalizeContractPaymentTerms({});
    assert.equal(per.mode, 'per_order');
    assert.equal(per.description, 'Срок оплаты — по заявке');
    const old = sb.normalizeContractPaymentTerms({ days: 30, description: 'Оплата в течение 30 дней' });
    assert.equal(old.description, 'Оплата в течение 30 дней');
    const cal = sb.normalizeContractPaymentTerms({ mode: 'calendar_days_after_end', days: 10 });
    assert.equal(cal.description, 'Оплата в течение 10 календарных дней с даты окончания перевозки');
  });
});

describe('исходящие / входящие и нумерация', () => {
  it('направление и входящий номер; статус «На подписании»', () => {
    const sb = sandbox();
    const out = sb.createMainContractDraft({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', spaceId: 'sp-customer', contractDate: '2026-12-14' });
    assert.equal(out.direction, 'outgoing');
    assert.equal(out.incomingNumber, '');
    assert.equal(sb.contractStatusLabel('sent'), 'На подписании');
    const inc = sb.upsertContract({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'sent',
      direction: 'incoming', incomingNumber: '2', incomingDate: '14.12.2026', contractNumber: 'б/н', contractDate: '2026-12-14' });
    assert.equal(inc.direction, 'incoming');
    assert.equal(inc.incomingNumber, '2');
    assert.equal(inc.incomingDate, '2026-12-14');
  });
  it('счётчик исходящих не дублирует существующие номера (001/2026… → следующий)', () => {
    const sb = sandbox();
    sb.state.contracts = [
      { id: 'c1', contractNumber: '001/2026', contractDate: '2026-01-10', counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'terminated' },
      { id: 'c2', contractNumber: '129/2026', contractDate: '2026-11-10', counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'active' },
    ];
    assert.equal(sb.nextMainContractNumber(), '130/2026');
    assert.equal(sb.nextMainContractNumber(), '131/2026');
  });
});

describe('один действующий договор перевозки на заказчика', () => {
  it('новый действующий договор перевозки закрывает прежний («Расторгнут»)', () => {
    const sb = sandbox();
    const first = active(sb, { contractNumber: 'б/н', contractDate: '2025-12-14', validUntil: '2026-06-14' });
    assert.equal(first.status, 'active');
    const second = active(sb, { contractNumber: '12/2026', contractDate: '2026-12-14', validUntil: '2027-12-14' });
    assert.equal(second.status, 'active');
    assert.equal(sb.findContractById(first.id).status, 'terminated');
    assert.equal(sb.contractsForCounterparty('co-cust').filter((c) => c.status === 'active').length, 1);
  });

  it('другой заказчик и договоры услуг/агентский/договоры-заявки не закрываются', () => {
    const sb = sandbox();
    const c1 = active(sb, { contractNumber: 'A-1' });
    const svc = sb.upsertContract({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'services', status: 'active', contractNumber: 'S-1' });
    const trip = sb.upsertContract({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'active', orderId: 'o-1', contractNumber: 'A-1-01' });
    const other = sb.upsertContract({ counterpartyId: 'co-cust2', ourCompanyId: 'co-our', type: 'carriage', status: 'active', contractNumber: 'B-1' });
    const c2 = active(sb, { contractNumber: 'A-2' });
    assert.equal(c1.status, 'terminated', 'прежний основной перевозки закрыт');
    assert.equal(sb.findContractById(svc.id).status, 'active');
    assert.equal(sb.findContractById(trip.id).status, 'active');
    assert.equal(sb.findContractById(other.id).status, 'active');
    assert.equal(c2.status, 'active');
  });

  it('просроченный действующий показывается как «Истёк»; напоминания — истекающие и истёкшие', () => {
    const sb = sandbox();
    const old = sb.upsertContract({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'active', contractNumber: 'X', validUntil: '2026-01-01' });
    assert.equal(sb.contractEffectiveLabel(old), 'Истёк');
    const soon = sb.upsertContract({ counterpartyId: 'co-cust2', ourCompanyId: 'co-our', type: 'carriage', status: 'active', contractNumber: 'Y', validUntil: '2026-12-31' });
    const list = sb.contractsExpiringSoon(30, new Date(2026, 11, 14)).map((c) => c.id);
    assert.ok(list.includes(old.id) && list.includes(soon.id), JSON.stringify(list));
    const far = sb.upsertContract({ counterpartyId: 'co-cust', ourCompanyId: 'co-our', type: 'carriage', status: 'active', contractNumber: 'Z', validUntil: '2027-12-14' });
    assert.ok(!sb.contractsExpiringSoon(30, new Date(2026, 11, 14)).map((c) => c.id).includes(far.id));
  });
});
