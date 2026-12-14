/**
 * Тег расписания для уведомления водителю (логика как в app.js).
 */
import assert from 'node:assert/strict';

function driverOrderScheduleTag(o) {
  if (!o || !o.id) return '';
  return `${o.vehicleAt || ''}|${o.vehiclePlate || ''}`;
}

function driverScheduleNotifyLine(o, prevTag) {
  const num = o.sequentialNumber || '—';
  const when = o.vehicleAt || '';
  const plate = String(o.vehiclePlate || '—').trim();
  const prevParts = String(prevTag || '').split('|');
  const prevWhen = prevParts[0] || '';
  const prevPlate = prevParts[1] || '';
  if (prevPlate && plate && prevPlate !== plate) return `№${num}: машина ${plate}, подача ${when}`;
  if (prevWhen && prevWhen !== (o.vehicleAt || '')) return `№${num}: подача ${when}`;
  return `№${num}: обновление расписания`;
}

const o1 = { id: 'a', vehicleAt: '2026-10-16T08:00:00.000Z', vehiclePlate: 'А111АА77' };
assert.equal(driverOrderScheduleTag(o1), '2026-10-16T08:00:00.000Z|А111АА77');
const line = driverScheduleNotifyLine(
  { sequentialNumber: 5, vehicleAt: '2026-10-16T10:00:00.000Z', vehiclePlate: 'В222ВВ77' },
  '2026-10-16T08:00:00.000Z|А111АА77',
);
assert.match(line, /№5/);
assert.match(line, /В222ВВ77/);

console.log('driver-schedule-notify.test.mjs: ok');
