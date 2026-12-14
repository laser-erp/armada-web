import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadDocExpiry() {
  const esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const sandbox = {
    globalThis: {},
    DOC_EXPIRY_DEFAULT_WARN_DAYS: 30,
    DOC_EXPIRY_DEFAULT_URGENT_DAYS: 7,
    esc,
    state: { vehicles: [], drivers: [] },
    $: () => null,
    currentSpaceId: () => 'sp1',
    findSpaceById: (id) => (id === 'sp1' ? { id: 'sp1', docExpiryReminders: { warnDays: 30, urgentDays: 7 } } : null),
    currentOwnCompany: () => ({ id: 'co1' }),
    companyInMySpace: () => true,
    fleetDriversForCompany: () => [],
    persist: () => {},
    bumpDataEpoch: () => {},
  };
  sandbox.window = sandbox.globalThis;
  const code = movedFullSource('doc-expiry.js');
  vm.runInNewContext(code, sandbox);
  return sandbox;
}

describe('doc-expiry', () => {
  it('parseDocExpiryDateInput: ДД.ММ.ГГГГ и ISO', () => {
    const g = loadDocExpiry();
    assert.equal(g.parseDocExpiryDateInput('15.03.2026'), '2026-03-15');
    assert.equal(g.parseDocExpiryDateInput('2026-03-15'), '2026-03-15');
    assert.equal(g.parseDocExpiryDateInput(''), '');
  });

  it('уровни: просрочено / срочно / скоро / ок', () => {
    const g = loadDocExpiry();
    const cfg = { warnDays: 30, urgentDays: 7 };
    assert.equal(g.docExpiryLevelForDays(-1, cfg), 'over');
    assert.equal(g.docExpiryLevelForDays(3, cfg), 'urgent');
    assert.equal(g.docExpiryLevelForDays(20, cfg), 'warn');
    assert.equal(g.docExpiryLevelForDays(60, cfg), 'ok');
  });

  it('текст: истекает через N / просрочено', () => {
    const g = loadDocExpiry();
    assert.match(g.docExpiryStatusPhrase(5), /через 5/);
    assert.match(g.docExpiryStatusPhrase(-2), /просрочено/);
  });

  it('normalizeDocExpiryReminders: urgent не больше warn', () => {
    const g = loadDocExpiry();
    const n = g.normalizeDocExpiryReminders({ warnDays: 10, urgentDays: 20 });
    assert.equal(n.warnDays, 10);
    assert.equal(n.urgentDays, 10);
  });

  it('vehicleDocExpiryItems собирает три поля', () => {
    const g = loadDocExpiry();
    const items = g.vehicleDocExpiryItems(
      { osagoValidUntil: '2099-01-01', diagnosticCardValidUntil: '', maintenanceValidUntil: '' },
      { warnDays: 30, urgentDays: 7 },
    );
    assert.equal(items.length, 3);
    assert.equal(items[0].level, 'ok');
    assert.equal(items[1].phrase, 'дата не указана');
  });
});
