/** 28.12.2026: «Освобождение» у заказов без сохранённого freeAt (бот/импорт/старые).
 *  Чтение считает по формуле, сохранение досчитывает/пересчитывает, карточка/водитель/список показывают. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World, setDriverSession } from './f0-eto-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const NORMALIZE = read('core/app/app-normalize-time-hm-input.js');

function loadNormalize() {
  const sb = {
    state: {
      finance: { minWorkHours: 4 },
      companies: [{ id: 'co6', finance: { minWorkHours: 6 } }],
    },
    DEFAULT_FINANCE: { minWorkHours: 4 },
    financeForOrder(o) {
      const co = (sb.state.companies || []).find((c) => c && c.id === o.ownCompanyId);
      return (co && co.finance) || sb.state.finance;
    },
    formatRuDateTimeAt(iso) {
      return iso ? new Date(iso).toISOString() : '';
    },
    esc: (s) => String(s == null ? '' : s),
    formatTimeHmInput: (v) => String(v || ''),
    parseRuDate: () => null,
    $: () => null,
  };
  vm.runInNewContext(NORMALIZE, sb, { filename: 'app-normalize-time-hm-input.js' });
  return sb;
}

test('freeAt: формула подача + max(min. часы, workHours/estimateWorkHours)', () => {
  const sb = loadNormalize();
  const at = '2026-12-28T11:00:00+03:00';
  assert.equal(sb.orderFreeAt({ vehicleAt: at }), '2026-12-28T12:00:00.000Z', '№33: 11:00 + 4 ч = 15:00 МСК');
  assert.equal(
    sb.orderFreeAt({ vehicleAt: at, workHours: 6 }),
    '2026-12-28T14:00:00.000Z',
    'workHours 6 → +6 ч',
  );
  assert.equal(
    sb.orderFreeAt({ vehicleAt: at, estimateWorkHours: 2 }),
    '2026-12-28T12:00:00.000Z',
    'estimate меньше минимума → минимум',
  );
  assert.equal(
    sb.orderFreeAt({ vehicleAt: at, ownCompanyId: 'co6' }),
    '2026-12-28T14:00:00.000Z',
    'minWorkHours тарифа компании = 6',
  );
  assert.equal(
    sb.orderFreeAt({ vehicleAt: at, ownCompanyId: 'co6', workHours: 3 }),
    '2026-12-28T14:00:00.000Z',
    'max(6 из тарифа, 3) = 6',
  );
  assert.equal(sb.orderFreeAt({ vehicleAt: undefined }), null, 'без подачи расчёта нет');
  assert.equal(sb.orderFreeAtText({ vehicleAt: undefined }), '—', 'без подачи — прочерк');
  assert.equal(
    sb.orderFreeAtText({ vehicleAt: at }),
    '2026-12-28T12:00:00.000Z',
    'текст берёт расчёт, если сохранённого freeAt нет',
  );
});

test('список/печать: orderScheduleLines показывает «Ориентир освобождения» по fallback', () => {
  const sb = loadNormalize();
  const html = sb.orderScheduleLines({ vehicleAt: '2026-12-28T11:00:00+03:00' }, false);
  assert.ok(html.includes('Подача ТС:'), 'строка подачи на месте');
  assert.ok(html.includes('Ориентир освобождения:'), 'ориентир выводится без сохранённого freeAt');
  assert.ok(html.includes('2026-12-28T12:00:00.000Z'), 'в строке — расчётное время');
});

test('mergeOrderFields: freeAt не теряется при слиянии, пустой не затирает значение', () => {
  const guardSrc = movedFullSource('core/order/order-guards.js');
  const start = guardSrc.indexOf('function shouldBlockPhantomCloseMerge');
  const end = guardSrc.indexOf('function mergeLocalOrders');
  assert.ok(start > 0 && end > start, 'функции mergeOrderFields найдены');
  const sb = {
    state: { orders: [] },
    structuredClone: (v) => JSON.parse(JSON.stringify(v)),
  };
  vm.runInNewContext(
    `
function looksClosedOrder(){ return false; }
function isUnassignedPortalOrder(){ return false; }
function orderKeepsLogist(){ return false; }
function orderNeverStartedTrip(){ return true; }
function orderHasDriverVehicleAssigned(){ return false; }
function mergeOrderAssignmentFields(){ return false; }
function mergeOrderEtrn(){ return false; }
function healPhantomPortalClose(){ return false; }
function orderAssignmentSnapshot(){ return {}; }
function orderAssignmentMergeRevision(){ return 0; }
function orderProgressScore(){ return 0; }
${guardSrc.slice(start, end)}
`,
    sb,
  );
  const cur = { id: 'o-merge', vehicleAt: '2026-12-28T11:00:00+03:00' };
  const local = { id: 'o-merge', freeAt: '2026-12-28T12:00:00.000Z' };
  assert.equal(sb.mergeOrderFields(cur, local), true, 'freeAt переносится из локальной копии');
  assert.equal(cur.freeAt, '2026-12-28T12:00:00.000Z');
  sb.mergeOrderFields(cur, { id: 'o-merge', freeAt: null });
  assert.equal(cur.freeAt, '2026-12-28T12:00:00.000Z', 'null не затирает');
});

test('upsertOrder досчитывает freeAt и пересчитывает при смене подачи/часов', async () => {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван');
  sb.persistDriverOrderTripImmediate = () => {};
  const o = {
    id: 'o-free-save',
    sequentialNumber: 77,
    vehicleAt: '2026-12-28T11:00:00+03:00',
    createdAt: '2026-12-27T08:00:00+03:00',
  };
  await sb.upsertOrder(o);
  assert.equal(o.freeAt, '2026-12-28T12:00:00.000Z', 'без freeAt — досчитано при сохранении');
  o.vehicleAt = '2026-12-28T13:00:00+03:00';
  await sb.upsertOrder(o);
  assert.equal(o.freeAt, '2026-12-28T14:00:00.000Z', 'смена подачи пересчитывает');
  o.vehicleAt = '2026-12-28T11:00:00+03:00';
  o.workHours = 6;
  await sb.upsertOrder(o);
  assert.equal(o.freeAt, '2026-12-28T14:00:00.000Z', 'смена часов пересчитывает (+6)');
  const noVeh = { id: 'o-free-noveh', sequentialNumber: 78 };
  await sb.upsertOrder(noVeh);
  assert.equal(noVeh.freeAt, undefined, 'без подачи freeAt не сочиняется');
  assert.equal(sb.orderFreeAtText(noVeh), '—', 'в интерфейсе без подачи — прочерк');
});

test('/v: карточка водителя показывает «Освобождение» из fallback и без подачи не показывает', () => {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван');
  const o = {
    id: 'o33',
    sequentialNumber: 33,
    driverId: 'drv-staff',
    driverName: 'Иванов Иван',
    vehicleAt: '2026-12-28T11:00:00+03:00',
    createdAt: '2026-12-27T08:00:00+03:00',
  };
  const expected = sb.formatRuDateTimeAt(sb.orderFreeAt(o));
  const html = sb.driverOrderCardHtml(o, {});
  assert.ok(html.includes(`Освобождение: ${expected}`), 'в карточке водителя — расчётное освобождение');
  const noVehHtml = sb.driverOrderCardHtml({ ...o, vehicleAt: null }, {});
  assert.ok(!noVehHtml.includes('Освобождение'), 'без подачи строки «Освобождение» нет');
});

test('/a: компактный обзор заказа показывает «освобождение» в итоге секции «Рейс»', () => {
  const compact = read('cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-overview-compact.js');
  const sb = { window: { matchMedia: () => ({ matches: true }) }, document: {} };
  vm.runInNewContext(compact, sb, { filename: 'lod-overview-compact.js' });
  const vals = {
    'Подача': '28.12.2026 к 11:00',
    'Освобождение': '28.12.2026 к 15:00',
    'Водитель': 'Иванов Иван',
    'ТС': 'А111АА77',
  };
  const summary = sb.logistOrderOverviewCompactSummary('route', vals);
  assert.match(summary, /освобождение 28\.12 15:00/, 'итог секции содержит освобождение');
  assert.ok(summary.indexOf('освобождение') < summary.indexOf('Иванов Иван'), 'освобождение стоит до водителя/ТС и не обрезается на 390');
  const empty = sb.logistOrderOverviewCompactSummary('route', { ...vals, 'Освобождение': '—' });
  assert.doesNotMatch(empty, /освобождение/, 'без подачи итог не добавляет пустое освобождение');
});

test('/a: карточка заказа и компактный обзор используют orderFreeAtText', () => {
  const cards = read('cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-cards.js');
  assert.match(cards, /orderFreeAtText\(o\)/, 'карточка заказа берёт значение/fallback через helper');
  const detail = read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js');
  assert.match(detail, /applyOrderSchedule\(o\)/, 'открытие заказа досчитывает расписание');
});
