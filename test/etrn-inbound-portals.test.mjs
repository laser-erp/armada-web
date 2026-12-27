/**
 * /z и /v: все N входящих ЭТрН списком по плечам; подпись/НЭП конкретного плеча.
 */
import './g-etrn-epd-env-isolate.mjs';
import assert from 'node:assert/strict';
import {
  G_CUSTOMER,
  G_SHIPPER,
  loadGEtrnSandbox,
  makeEtrnOrder,
  seedGWorld,
  setDriverSession,
  setPortalCustomer,
} from './g-etrn-harness.mjs';

const ROUTE = [
  { id: 'p1', kind: 'loading', address: 'A' },
  { id: 'p2', kind: 'unloading', address: 'B' },
  { id: 'p3', kind: 'unloading', address: 'C' },
  { id: 'p4', kind: 'loading', address: 'D' },
  { id: 'p5', kind: 'unloading', address: 'A' },
];

function etrn(i, from, to, tituls, extra = {}) {
  return {
    leg: i, from, to,
    operatorId: 'stub', externalId: `ext-leg-${i}`, status: 'draft', sandbox: true,
    shipperSignToken: `tok-${i}`, createdAt: new Date().toISOString(),
    tituls,
    ...extra,
  };
}

function orderWith3(extra = {}) {
  const list = [
    etrn(1, 'A', 'B', { t1: 'pending', t2: 'signed', t3: 'pending', t4: 'pending' }),
    etrn(2, 'A', 'C', { t1: 'pending', t2: 'signed', t3: 'pending', t4: 'pending' }),
    etrn(3, 'D', 'A', { t1: 'pending', t2: 'signed', t3: 'pending', t4: 'pending' }),
  ];
  return makeEtrnOrder({
    shipperSameAsCustomer: true,
    customerId: G_SHIPPER,
    routePoints: structuredClone(ROUTE),
    etrns: list,
    etrn: list[0],
    ...extra,
  });
}

// 1) /z: список всех N ЭТрН и подпись T1 только выбранного плеча
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = orderWith3();
  sb.state.orders = [order];
  setPortalCustomer(sb, G_SHIPPER, 'ГО G');
  const html = sb.customerEtrnT1CardHtml(order);
  assert.equal((html.match(/class="cust-etrn-leg"/g) || []).length, 3, 'в /z три ЭТрН');
  assert.match(html, /data-etrn-ext="ext-leg-1"/);
  assert.match(html, /data-etrn-ext="ext-leg-2"/);
  assert.match(html, /data-etrn-ext="ext-leg-3"/);
  assert.equal((html.match(/cust-etrn-t1-sign/g) || []).length, 3, 'кнопка T1 у каждого плеча');
  assert.equal(sb.customerSignEtrnT1Direct(order.id, 'ext-leg-2'), true, 'T1 второго плеча');
  assert.equal(order.etrns[1].tituls.t1, 'signed');
  assert.equal(order.etrns[0].tituls.t1, 'pending', 'первое плечо не подписано');
  assert.equal(order.etrns[2].tituls.t1, 'pending', 'третье плечо не подписано');
}

// 2) /z: T3 по каждому плечу грузополучателя
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const list = [
    etrn(1, 'A', 'B', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'signed' }),
    etrn(2, 'A', 'C', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'signed' }),
    etrn(3, 'D', 'A', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'signed' }),
  ];
  const order = makeEtrnOrder({
    shipperSameAsCustomer: false,
    customerId: G_CUSTOMER,
    consigneeName: 'Заказчик G',
    consigneeInn: '7702000002',
    routePoints: structuredClone(ROUTE),
    etrns: list,
    etrn: list[0],
    endOdometer: 2000,
  });
  sb.state.orders = [order];
  setPortalCustomer(sb, G_CUSTOMER, 'Заказчик G');
  const html = sb.customerEtrnT1CardHtml(order);
  assert.equal((html.match(/cust-etrn-t3-sign/g) || []).length, 3, 'T3 у каждого плеча');
  assert.equal(sb.customerSignEtrnT3Direct(order.id, 'ext-leg-3'), true, 'T3 третьего плеча');
  assert.equal(order.etrns[2].tituls.t3, 'signed');
  assert.equal(order.etrns[0].tituls.t3, 'pending');
  assert.equal(order.etrns[1].tituls.t3, 'pending');
}

// 3) /v: все N в карточке заказа и НЭП только выбранного плеча
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  setDriverSession(sb);
  const list = [
    etrn(1, 'A', 'B', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' }),
    etrn(2, 'A', 'C', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' }),
    etrn(3, 'D', 'A', { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' }),
  ];
  const order = makeEtrnOrder({
    routePoints: structuredClone(ROUTE),
    etrns: list,
    etrn: list[0],
    startOdometer: 1010,
    arrivedAt: new Date().toISOString(),
    departOdometer: 1000,
  });
  sb.state.orders = [order];
  const html = sb.driverEtrnOrderCardHtml(order);
  assert.equal((html.match(/class="drv-etrn-row"/g) || []).length, 3, 'в /v три ЭТрН');
  assert.equal((html.match(/drv-etrn-nep/g) || []).length, 3, 'кнопка «Груз принял» на каждое плечо');
  assert.match(html, /data-etrn-ext="ext-leg-2"/);
  assert.equal(sb.driverConfirmEtrnNep(order.id, 'load', 'ext-leg-2'), true);
  assert.ok(order.etrns[1].etrnDriverNep && order.etrns[1].etrnDriverNep.loadAt);
  assert.ok(!(order.etrns[0].etrnDriverNep && order.etrns[0].etrnDriverNep.loadAt), 'первое плечо без НЭП');
  assert.ok(!(order.etrns[2].etrnDriverNep && order.etrns[2].etrnDriverNep.loadAt), 'третье плечо без НЭП');
  // /v баннер: QR по каждому плечу
  const banner = sb.driverEtrnBannerHtml();
  assert.equal((banner.match(/banner-etrn-qr/g) || []).length, 3, 'QR по всем трём плечам');
  assert.match(banner, /data-etrn-ext="ext-leg-3"/);
}

console.log('etrn-inbound-portals.test.mjs: ok');
