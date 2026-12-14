import assert from 'node:assert/strict';
import test from 'node:test';

function companyHasRole(c, role) {
  return !!(c && Array.isArray(c.roles) && c.roles.includes(role));
}

function ownCompaniesInSpace(state, spaceId, companyInMySpace) {
  const sid = spaceId;
  return (state.companies || [])
    .filter((c) => {
      if (!companyHasRole(c, 'own')) return false;
      if (!sid) return companyInMySpace(c);
      return c.spaceId === sid;
    })
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru'));
}

test('ownCompaniesInSpace: только фирмы кабинета (логика как в app.js)', () => {
  const state = {
    companies: [
      { id: 'c-arm', name: 'ООО Армада', roles: ['own'], spaceId: 'sp-armada' },
      { id: 'c-nech', name: 'ИП Нечаев', roles: ['own'], spaceId: 'sp-nech' },
      { id: 'c-mbn', name: 'МБН', roles: ['own'], spaceId: 'sp-mbn' },
    ],
  };
  const list = ownCompaniesInSpace(state, 'sp-armada', () => true);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'c-arm');
});

test('admin.js: ownCompanies использует ownCompaniesInSpace', async () => {
  const { readFileSync } = await import('node:fs');
  const { default: path } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { srcWithModules } = await import('./src-with-modules.mjs');
  const admin = srcWithModules('admin.js'); // фаза 7.4: ownCompanies — в cabinets/tk/roles/logist/blocks/order-create/
  assert.match(admin, /ownCompaniesInSpace/);
  assert.match(admin, /adminOrderOwnCompanySelectedId/);
});
