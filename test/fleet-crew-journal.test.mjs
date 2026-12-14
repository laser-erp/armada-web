/**
 * Журнал «Водители и машины» + история в заявке.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function loadJournal() {
  const state = { fleetCrewJournal: [], orders: [], shifts: [] };
  const ctx = {
    state,
    uuid: () => 'id-' + Math.random().toString(36).slice(2, 9),
    bumpDataEpoch: () => {},
    esc: (s) => String(s ?? ''),
    samePersonName: (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(),
    dateTime: (x) => String(x || '—'),
    adminDocsSection: (t, h, body) => `<section>${t}${body}</section>`,
    adminDocsSpaceId: () => 'sp1',
    $: () => null,
    waybillPrintStyles: () => '',
    printWindowToolbarHtml: () => '',
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(movedFullSource('fleet-crew-journal.js'), ctx);
  return ctx;
}

const j = loadJournal();

const order = {
  id: 'ord1',
  spaceId: 'sp1',
  driverName: 'Иванов',
  vehiclePlate: 'А111АА77',
};

j.fleetCrewAppendSegment({
  spaceId: 'sp1',
  driverName: 'Иванов',
  vehiclePlate: 'А111АА77',
  fromAt: '2026-10-19T08:00:00.000Z',
  reason: 'тест',
  sourceKind: 'order',
  sourceId: 'ord1',
  assignedBy: { name: 'Логист' },
});

const hit = j.fleetCrewWhoOnPlateAt('А111АА77', '2026-10-19T10:00:00.000Z', 'sp1');
assert.ok(hit);
assert.equal(hit.driverName, 'Иванов');

j.fleetCrewCloseOpenSegments({
  spaceId: 'sp1',
  driverName: 'Иванов',
  vehiclePlate: 'А111АА77',
  toAt: '2026-10-19T18:00:00.000Z',
});

const afterClose = j.fleetCrewWhoOnPlateAt('А111АА77', '2026-10-19T20:00:00.000Z', 'sp1');
assert.equal(afterClose, null);

j.recordOrderFleetCrewAssign(order, {
  driver: 'Петров',
  plate: 'В222ВВ99',
  firmId: 'co1',
  reason: 'Болезнь',
});

assert.equal(order.crewChangeLog.length, 1);
assert.equal(order.crewChangeLog[0].prevDriver, 'Иванов');
assert.equal(order.crewChangeLog[0].nextDriver, 'Петров');
assert.equal(j.state.fleetCrewJournal.length, 2);

const html = j.renderOrderCrewChangeLogHtml(order);
assert.ok(html.includes('Петров'));
assert.ok(html.includes('Болезнь'));

console.log('fleet-crew-journal.test.mjs: passed');
