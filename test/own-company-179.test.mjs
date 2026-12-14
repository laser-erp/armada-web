// БАГИ №179: «своя фирма» кабинета указывает на компанию другого кабинета — не переносить её к себе, завести свою.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs';

const SRC = movedFullSource('core/store/store-ensure-own-company-for-space.js');
function sandbox(companies) {
  const sb = { state: { companies }, n: 0 };
  sb.findCompanyById = (id) => sb.state.companies.find((c) => c.id === id) || null;
  sb.companyHasRole = (c, r) => (c.roles || []).includes(r);
  sb.upsertCompany = (c) => { const x = { ...c, id: c.id || 'new-' + (++sb.n) }; const i = sb.state.companies.findIndex((y) => y.id === x.id); if (i >= 0) sb.state.companies[i] = x; else sb.state.companies.push(x); return x; };
  vm.createContext(sb); vm.runInContext(SRC, sb); return sb;
}

test('чужая компания (справочник ТК) не уходит к частнику; у частника — своя', () => {
  const finagin = { id: 'fin', name: 'Финагин В.В.', spaceId: 'sp-tk', roles: ['carrier'] };
  const sb = sandbox([finagin]);
  const space = { id: 'sp-owner', name: 'Петров И.С.', ownCompanyId: 'fin' };
  const co = sb.ensureOwnCompanyForSpace(space);
  assert.equal(finagin.spaceId, 'sp-tk');
  assert.deepEqual(sb.state.companies.find((c) => c.id === 'fin').roles, ['carrier']);
  assert.equal(co.spaceId, 'sp-owner');
  assert.equal(co.name, 'Петров И.С.');
  assert.equal(space.ownCompanyId, co.id);
});

test('своя компания без роли own — как раньше: роль добавляется', () => {
  const sb = sandbox([{ id: 'c1', name: 'ООО', spaceId: 'sp1', roles: [] }]);
  const co = sb.ensureOwnCompanyForSpace({ id: 'sp1', name: 'ООО', ownCompanyId: 'c1' });
  assert.equal(co.id, 'c1');
  assert.ok(co.roles.includes('own'));
});

test('компании без кабинета (старые данные) — как раньше: привязывается', () => {
  const sb = sandbox([{ id: 'c1', name: 'ООО', roles: ['own'] }]);
  const co = sb.ensureOwnCompanyForSpace({ id: 'sp1', name: 'ООО', ownCompanyId: 'c1' });
  assert.equal(co.id, 'c1');
  assert.equal(co.spaceId, 'sp1');
});

test('ИНН, а не название: одноимённая компания с другим ИНН не становится своей фирмой', () => {
  const sb = sandbox([{ id: 'c1', name: 'Наволоцкий Е.Н.', spaceId: 'sp1', inn: '7800000001', roles: [] }]);
  const co = sb.ensureOwnCompanyForSpace({ id: 'sp1', name: 'Наволоцкий Е.Н.', inn: '7800000002' });
  assert.notEqual(co.id, 'c1');
  assert.equal(co.inn, '7800000002');
});

test('ИНН совпал — эта компания и есть своя, даже при другом названии', () => {
  const sb = sandbox([{ id: 'c1', name: 'ИП Наволоцкий', spaceId: 'sp1', inn: '780-000-0002', roles: [] }]);
  const co = sb.ensureOwnCompanyForSpace({ id: 'sp1', name: 'Наволоцкий Е.Н.', inn: '7800000002' });
  assert.equal(co.id, 'c1');
  assert.ok(co.roles.includes('own'));
});
