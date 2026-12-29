/** З40: частнику — выручка 100 %, расходы (топливо, ТО), прибыль; у наёмного водителя «заработок» прежний (30 % от ставки). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { sandbox: sb } = loadAdminBootScripts('app.js');
vm.runInContext(readFileSync(path.join(WP, 'cabinets/owner-driver/blocks/owner-driver-cabinet-part04-earnings.js'), 'utf8'), sb);

const today = '2026-12-28'; // заморожено (правило 27): тест не должен зависеть от UTC/MSK и реальной даты
// 28.12: выручка дня — сумма расчёта (как в «Итоге за день»): после «Указать стоимость».
const calcAt = new Date().toISOString();
const o1 = { id: 'o1', rateCash: 10000, fuelTotalCost: 1800, closedAt: today + 'T12:00:00.000Z', calcAt, calcAmount: 10000 };
const o2 = { id: 'o2', rateCash: 5000, fuelTotalCost: 700, closedAt: today + 'T15:00:00.000Z', calcAt, calcAmount: 5000 };
const noRate = { id: 'o3', fuelTotalCost: 400 };
const veh = [{ id: 'v1', maintenanceLogs: [{ date: today, total: 1500 }, { date: '2020-01-01', total: 999 }] }];

// 1. цифры за день: 15 000 − (2 500 топливо + 1 500 ТО) = 11 000
const e = sb.ownerDriverCalcEconomics([o1, o2, noRate], veh, today);
assert.deepEqual({ ...e }, { revenue: 15000, fuel: 2500, rent: 0, service: 1500, expenses: 4000, profit: 11000, orders: 2 });

// 2. по одному заказу
const e1 = sb.ownerDriverOrderEconomics(o1);
assert.equal(e1.revenue, 10000); assert.equal(e1.fuel, 1800); assert.equal(e1.profit, 8200);

// 3. убыток и аренда
const loss = sb.ownerDriverCalcEconomics([{ id: 'x', rateCash: 1000, fuelTotalCost: 1500, vehicleRent: 200 }], [], today);
assert.equal(loss.profit, -700);

// 4. плитки главной показывают выручку/расходы/прибыль, а не «30 %»
Object.assign(sb, {
  ownerDriverTodayClosedOrders: () => [o1, o2], ownerDriverFleetVehicles: () => veh, esc: (x) => String(x),
  moscowDayKey: () => today,
});
const tiles = sb.ownerDriverEconomicsTilesHtml();
const digits = tiles.replace(/\s| |&nbsp;/g, '');
assert.match(tiles, /Выручка сегодня/); assert.match(tiles, /Расходы/); assert.match(tiles, /Прибыль сегодня/);
assert.ok(/15000/.test(digits) && /4000/.test(digits) && /11000/.test(digits), tiles);
assert.ok(!/Заработок/.test(tiles));

// 5. у наёмного водителя прежнее: зарплата = ставка × процент (30 % по умолчанию), и это не прибыль частника
assert.equal(sb.metrics({ ...o1, vehiclePlate: '', driverName: 'Наёмный' }).driverPay, 3000);
console.log('owner-earnings.test.mjs passed');
process.exit(0);
