/**
 * resolveCustomerPortalCompany: не падает на co.name, если компании нет в state.companies.
 * node --test web-preview/test/customer-portal-company-resolve.test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(
  path.join(root, 'cabinets/customer/blocks/portal/customer-portal-part01-resolve.js'),
  'utf8',
);
const fnBlock = src.match(
  /function resolveCustomerPortalCompany\(\)\{[\s\S]*?\n\}/,
);
assert.ok(fnBlock, 'resolveCustomerPortalCompany');

function makeCtx(extra = {}) {
  return {
    currentCustomer: {
      companyId: 'cust-co-1',
      name: 'ООО Тест',
      phone: '79001112233',
      inn: '7700000001',
      spaceId: 'sp-customer',
    },
    state: { companies: [] },
    findCompanyById: () => null,
    currentPortalCompany: () => null,
    ...extra,
  };
}

test('fallback из сессии заказчика', () => {
  const ctx = makeCtx();
  vm.createContext(ctx);
  vm.runInContext(`${fnBlock[0]}\n`, ctx);
  const co = ctx.resolveCustomerPortalCompany();
  assert.equal(co.id, 'cust-co-1');
  assert.equal(co.name, 'ООО Тест');
  assert.equal(co.inn, '7700000001');
});

test('приоритет state.companies', () => {
  const ctx = makeCtx({
    state: {
      companies: [{ id: 'cust-co-1', name: 'Из базы', inn: '111', spaceId: 'sp1' }],
    },
    findCompanyById: (id) => ctx.state.companies.find((c) => c.id === id) || null,
  });
  vm.createContext(ctx);
  vm.runInContext(`${fnBlock[0]}\n`, ctx);
  const co = ctx.resolveCustomerPortalCompany();
  assert.equal(co.name, 'Из базы');
});

test('submit guard: customerCo.name без findCompanyById', () => {
  const ctx = makeCtx();
  vm.createContext(ctx);
  vm.runInContext(`${fnBlock[0]}\n`, ctx);
  const customerCo = ctx.resolveCustomerPortalCompany();
  const orderCustomer = customerCo.name;
  assert.equal(orderCustomer, 'ООО Тест');
});
