import assert from 'node:assert/strict';
import test from 'node:test';
import { makeSandbox, place } from './ui-restore-harness.mjs';

const driverPlace = (over = {}) => place({
  path: '/v', role: 'driver', actor: 'driver:Иван|co1', scope: 'company:co1', screenId: 'driver', ...over,
});

test('/v: Заявки и История восстанавливаются после reload', () => {
  for (const [panel, fn] of [['orders-panel', 'showOrders'], ['shifts-panel', 'showShifts']]) {
    const t = makeSandbox({
      pathname: '/v/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel,
      storage: { 'armada_ui_place_v1:/v:driver': JSON.stringify(driverPlace({ driverPanel: panel })) },
    });
    assert.equal(t.api.maybe(), true);
    assert.ok(t.calls.includes(fn), `${panel} → ${fn}: ${t.calls.join(' ')}`);
  }
});

test('/v: подвкладка «Закрытые» и период истории возвращаются', () => {
  const t = makeSandbox({
    pathname: '/v/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel: 'shifts-panel',
    storage: { 'armada_ui_place_v1:/v:driver': JSON.stringify(driverPlace({ driverPanel: 'shifts-panel', closedPeriod: 'month', histFrom: '2026-12-01', histTo: '2026-12-05' })) },
  });
  assert.equal(t.api.maybe(), true);
  assert.equal(t.sb.driverClosedPeriod, 'month');
  assert.equal(t.sb.state.driverHistCal.from, '2026-12-01');
  assert.equal(t.sb.state.driverHistCal.to, '2026-12-05');
  assert.ok(t.calls.includes('showShifts'));
});

test('/v: активный шаг заказа не перебивается вкладкой', () => {
  const t = makeSandbox({
    pathname: '/v/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel: 'orders-panel',
    state: { orderStep: 'askDeparture' },
    storage: { 'armada_ui_place_v1:/v:driver': JSON.stringify(driverPlace({ driverPanel: 'orders-panel' })) },
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(!t.calls.includes('showOrders'));
});

test('/v: сохраняются вкладка, «Закрытые» и период истории; PIN нет', () => {
  const t = makeSandbox({
    pathname: '/v/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel: 'orders-panel',
    state: { driverHistCal: { from: '2026-12-01', to: '2026-12-05' } },
  });
  t.sb.driverClosedPeriod = 'month';
  t.api.save();
  const raw = t.store.getItem('armada_ui_place_v1:/v:driver');
  assert.ok(raw);
  const p = JSON.parse(raw);
  assert.equal(p.role, 'driver'); assert.equal(p.driverPanel, 'orders-panel');
  assert.equal(p.closedPeriod, 'month'); assert.equal(p.histFrom, '2026-12-01'); assert.equal(p.histTo, '2026-12-05');
  assert.equal(p.actor, 'driver:Иван|co1');
  assert.ok(!/pin|пароль/i.test(raw));
});

test('/z: вкладка заказчика восстанавливается', () => {
  const t = makeSandbox({
    pathname: '/z/', show: ['customer-portal'], admin: null, customer: { id: 'c1', companyId: 'co1' },
    storage: { 'armada_ui_place_v1:/z:customer': JSON.stringify(place({
      path: '/z', role: 'customer', actor: 'customer:c1', scope: 'company:co1', screenId: 'customer-portal', custTab: 'docs',
    })) },
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(t.calls.includes('setCustomerPortalTab:docs'), t.calls.join(' '));
});

test('/o: свой ключ пути и своя вкладка; /v не смешивается', () => {
  const storage = {
    'armada_ui_place_v1:/o:driver': JSON.stringify(driverPlace({ path: '/o', driverPanel: 'shifts-panel' })),
    'armada_ui_place_v1:/v:driver': JSON.stringify(driverPlace({ path: '/v', driverPanel: 'orders-panel' })),
  };
  const t = makeSandbox({
    pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel: 'shifts-panel', storage,
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(t.calls.includes('showShifts'));
  assert.ok(!t.calls.includes('showOrders'));
  assert.ok(t.store.getItem('armada_ui_place_v1:/v:driver'), 'место /v не тронуто');
});

test('/o: сохранение идёт в ключ /o, не в /v', () => {
  const t = makeSandbox({ pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', panel: 'orders-panel' });
  t.api.save();
  const raw = t.store.getItem('armada_ui_place_v1:/o:driver');
  assert.ok(raw);
  assert.equal(JSON.parse(raw).path, '/o');
  assert.equal(t.store.getItem('armada_ui_place_v1:/v:driver'), null);
});

test('/z: сохранение вкладки заказчика', () => {
  const t = makeSandbox({ pathname: '/z/', show: ['customer-portal'], admin: null, customer: { id: 'c1', companyId: 'co1' } });
  t.sb.custPortalTab = 'docs';
  t.api.save();
  const p = JSON.parse(t.store.getItem('armada_ui_place_v1:/z:customer'));
  assert.equal(p.path, '/z'); assert.equal(p.role, 'customer'); assert.equal(p.custTab, 'docs');
  assert.equal(p.actor, 'customer:c1');
});

test('/a: карточка водителя — сначала «Сотрудники», потом карточка', () => {
  const t = makeSandbox({
    show: ['admin'], state: { drivers: [{ id: 'd1' }] },
    storage: { 'armada_ui_place_v1:/a:admin': JSON.stringify(place({
      path: '/a', screenId: 'admin-driver-card', openDriverId: 'd1', cardFrom: 'cabinet',
    })) },
  });
  assert.equal(t.api.maybe(), true);
  const a = t.calls.indexOf('openCabinetSettings:staff'), b = t.calls.indexOf('openDriverCard:d1');
  assert.ok(a >= 0 && b > a, `порядок экран→карточка: ${t.calls.join(' ')}`);
});

test('/a: карточка ТС — сначала Справочники, потом карточка', () => {
  const t = makeSandbox({
    show: ['admin'], state: { vehicles: [{ id: 'v1' }] },
    storage: { 'armada_ui_place_v1:/a:admin': JSON.stringify(place({
      path: '/a', screenId: 'admin-vehicle-card', openVehicleId: 'v1', vehicleFromCabinet: false,
    })) },
  });
  assert.equal(t.api.maybe(), true);
  const a = t.calls.indexOf('openCatalogs'), b = t.calls.indexOf('openVehicleCard:v1');
  assert.ok(a >= 0 && b > a, `порядок экран→карточка: ${t.calls.join(' ')}`);
});

test('/o: активный раздел кабинета собственника восстанавливается', () => {
  const t = makeSandbox({
    pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'home',
    extra: { isOwnerDriverCabinetActive: () => true },
    storage: { 'armada_ui_place_v1:/o:driver': JSON.stringify(driverPlace({ path: '/o', ownerView: 'trips' })) },
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(t.calls.includes('ownerDriverShowView:trips'), t.calls.join(' '));
});

test('/o: сохранённый раздел собственника пишется в место', () => {
  const t = makeSandbox({ pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'vehicle' });
  t.api.save();
  const p = JSON.parse(t.store.getItem('armada_ui_place_v1:/o:driver'));
  assert.equal(p.ownerView, 'vehicle');
  assert.equal(p.path, '/o');
});

test('/a→/v предпросмотр: выход из роли чистит место водителя, место администратора остаётся', () => {
  const h = {};
  const t = makeSandbox({
    pathname: '/v/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1',
    extra: { logoutAdmin() {}, leaveDriverMode() { h.t.sb.currentAdmin = { id: 'a1' }; h.t.sb.DRIVER = ''; h.t.show('admin'); } },
    storage: {
      'armada_ui_place_v1:/v:driver': JSON.stringify(driverPlace({ driverPanel: 'orders-panel' })),
      'armada_ui_place_v1:/a:admin': JSON.stringify(place({ screenId: 'admin' })),
    },
  });
  h.t = t;
  t.sb.leaveDriverMode();
  assert.equal(t.store.getItem('armada_ui_place_v1:/v:driver'), null);
  assert.ok(t.store.getItem('armada_ui_place_v1:/a:admin'));
});

test('/o: классическая вкладка приоритетнее раздела собственника', () => {
  const t = makeSandbox({
    pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'home', panel: 'orders-panel',
    storage: { 'armada_ui_place_v1:/o:driver': JSON.stringify(driverPlace({ path: '/o', driverPanel: 'orders-panel', ownerView: 'trips' })) },
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(t.calls.includes('showOrders'));
  assert.ok(!t.calls.includes('ownerDriverShowView:trips'));
});

test('/o: в рабочем процессе водителя ownerView не сохраняется', () => {
  const t = makeSandbox({ pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'trips', panel: 'orders-panel' });
  t.sb.ownerDriverHandoffToClassicUi = true;
  t.api.save();
  const p = JSON.parse(t.store.getItem('armada_ui_place_v1:/o:driver'));
  assert.equal(p.ownerView, undefined);
  assert.equal(p.driverPanel, 'orders-panel');
});

test('/o: повторная активация кабинета не сбрасывает сохранённый раздел', () => {
  const t = makeSandbox({
    pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'home',
    storage: { 'armada_ui_place_v1:/o:driver': JSON.stringify(driverPlace({ path: '/o', ownerView: 'trips' })) },
  });
  t.sb.ownerDriverActivateUi();
  assert.ok(t.calls.includes('ownerDriverShowView:trips'), t.calls.join(' '));
});

test('/o: в рабочем процессе водителя активация кабинета не навязывает раздел', () => {
  const t = makeSandbox({
    pathname: '/o/', show: ['driver'], admin: null, driver: 'Иван', driverCompany: 'co1', ownerView: 'home',
    storage: { 'armada_ui_place_v1:/o:driver': JSON.stringify(driverPlace({ path: '/o', ownerView: 'trips' })) },
  });
  t.sb.ownerDriverHandoffToClassicUi = true;
  t.sb.ownerDriverActivateUi();
  assert.ok(!t.calls.includes('ownerDriverShowView:trips'));
});
