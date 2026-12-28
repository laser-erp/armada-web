/**
 * №266: отменённые заказы водителя видны в «Закрытых» и «Истории» как «Отменён»,
 * но не в активных/назначенных, не в счётчиках активных и не в кнопках действий.
 */
import assert from 'node:assert/strict';
import { loadF0Sandbox, seedF0World } from './f0-eto-harness.mjs';

function world() {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  sb.state.orders = [
    {
      id: 'c1', sequentialNumber: 901, status: 'assigned', cancelledAt: '2026-12-28T08:00:00.000Z',
      driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77',
      createdAt: '2026-12-27T08:00:00.000Z', date: '2026-12-28',
      loading: 'Адрес загрузки', unloading: 'Адрес выгрузки',
    },
    {
      id: 'a1', sequentialNumber: 902, status: 'assigned',
      driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77',
      createdAt: '2026-12-28T09:00:00.000Z', date: '2026-12-28',
      loading: 'Адрес загрузки', unloading: 'Адрес выгрузки',
    },
    {
      id: 'f1', sequentialNumber: 903, status: 'assigned', cancelledAt: '2026-12-28T08:00:00.000Z',
      driverId: 'drv-ip', driverName: 'Петров ИП', vehiclePlate: 'В222ВВ77',
    },
  ];
  return sb;
}

{
  const sb = world();
  assert.deepEqual(sb.driverCancelledOrders().map((o) => o.id), ['c1']);
  // активные списки и счётчики не изменились: отменённых там нет
  assert.deepEqual(sb.driverPortalOrders().map((o) => o.id), ['a1']);
  assert.deepEqual(sb.assignedPending().map((o) => o.id), ['a1']);
}

{
  const sb = world();
  sb.openDriverPanel = () => {};
  sb.document.getElementById = (id) => sb.$(id);
  sb.showOrders();
  const html = sb.$('orders-list').innerHTML || '';
  assert.ok(html.includes('data-closed-id="c1"'), 'отменённый виден в закрытых');
  assert.ok(html.includes('Отменён'), 'подпись «Отменён»');
  assert.ok(!html.includes('data-order-card="c1"'), 'отменённый не показан активной карточкой');
  assert.ok(html.includes('data-order-card="a1"'), 'обычный активный заказ на месте');
  assert.ok(!html.includes('№ 903') && !html.includes('№903'), 'чужой отменённый не показан');
}

{
  const sb = world();
  const card = sb.driverOrderCardHtml(sb.state.orders[0]);
  assert.ok(card.includes('Отменён'));
  assert.ok(!card.includes('Продолжить на главной'), 'нет активной кнопки продолжения');
  assert.ok(!card.includes('Выехал'), 'нет кнопки выезда');
}

{
  const sb = world();
  const days = sb.driverHistoryDayBundles();
  const ids = days.flatMap((d) => (d.orders || []).map((o) => o.id));
  assert.ok(ids.includes('c1'), 'отменённый виден в истории');
  assert.ok(ids.includes('a1'));
  assert.equal(sb.driverHistUniqueOrderCount(days), 2);
}
