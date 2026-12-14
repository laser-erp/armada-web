import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Евгений 26.10: на закрытии смены пробег 0 — только если не выезжали со стоянки
const src = fs.readFileSync(new URL('../cabinets/driver-employee/blocks/driver-cabinet-part12-close-shift.js', import.meta.url), 'utf8');
const m = src.match(/function parkingOdometerZeroShiftError[\s\S]*?\n}\n/);
const ctx = { inProgressOrder: () => null };
vm.runInNewContext(m[0], ctx);
const f = ctx.parkingOdometerZeroShiftError;

test('без рейса 0 км можно', () => {
  assert.equal(f({ odometer: 1000, orders: [] }, 1000), '');
});
test('был рейс — одометр стоянки = утреннему нельзя', () => {
  assert.match(f({ odometer: 1000, orders: [{ startOdometer: 1005, closedAt: 'x' }] }, 1000), /выезжали/);
});
test('был рейс — больше утреннего можно', () => {
  assert.equal(f({ odometer: 1000, orders: [{ startOdometer: 1005, closedAt: 'x' }] }, 1050), '');
});
test('заказ сняли после выезда — одометр после ЕТО уже был, 0 нельзя', () => {
  assert.match(f({ odometer: 1000, lastOdometerPoint: 1003, orders: [] }, 1000), /выезжали/);
});
