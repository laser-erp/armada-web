/** Общие помощники тестов заправки при закрытии смены (/v,/o). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World, completeEto } from './f0-eto-harness.mjs';

export const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const tick = () => new Promise((r) => setTimeout(r, 60));

export function closedOrder(extra = {}) {
  return {
    id: 'ord-cf-last', sequentialNumber: 41, vehiclePlate: 'А111АА77', driverName: 'Иванов Иван',
    driverId: 'drv-staff', ownCompanyId: 'co-f0-own',
    createdAt: '2026-12-28T06:00:00.000Z', startOdometer: 100000, endOdometer: 100030,
    closedAt: '2026-12-28T10:00:00.000Z', status: 'closed',
    fuelLiters: 20, fuelPricePerLiter: 80, fuelTotalCost: 1600, fuelType: 'ДТ', refueled: false,
    ...extra,
  };
}

export async function ready(extraOrders = []) {
  const sb = loadF0Sandbox();
  sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
  seedF0World(sb);
  await completeEto(sb, { odo: 100000, fuel: 50 });
  sb.state.orders = extraOrders;
  sb.state.shift.orders = extraOrders.slice();
  sb.state.shift.lastOdometerPoint = 100030;
  sb.__shiftId = sb.state.shift.id;
  return sb;
}

export function fuelScreenRecords(sb) {
  const env = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, Promise, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    state: { orders: sb.state.orders, shifts: [sb.state.shifts.find((s) => s.id === sb.__shiftId)] },
    esc: (v) => String(v == null ? '' : v),
    document: { getElementById: () => null },
  };
  vm.runInNewContext(readFileSync(path.join(WP, 'core/order/order-money-check.js'), 'utf8'), env, { filename: 'order-money-check.js' });
  vm.runInNewContext(readFileSync(path.join(WP, 'fuel/fuel-screen.js'), 'utf8'), env, { filename: 'fuel-screen.js' });
  return env.fuelScreenRecords();
}
