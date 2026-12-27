/**
 * ЭТрН по плечам в web (кругорейс, 26.12.2026): список в карточке, чек-лист по всем,
 * бейдж «не сходятся» при незавершённой ЭТрН, подпись конкретного плеча.
 */
import './g-etrn-epd-env-isolate.mjs';
import assert from 'node:assert/strict';
import { loadGEtrnSandbox, makeEtrnOrder, seedGWorld } from './g-etrn-harness.mjs';

function roundtripOrder(extra = {}) {
  const et1 = {
    leg: 1, from: 'Автобусная', to: 'Металлострой',
    operatorId: 'stub', externalId: 'ext-leg-1', status: 'signed', sandbox: true,
    shipperSignToken: 'tok-1', createdAt: new Date().toISOString(),
    tituls: { t1: 'signed', t2: 'signed', t3: 'signed', t4: 'signed' },
  };
  const et2 = {
    leg: 2, from: 'Металлострой', to: 'Автобусная',
    operatorId: 'stub', externalId: 'ext-leg-2', status: 'draft', sandbox: true,
    shipperSignToken: 'tok-2', createdAt: new Date().toISOString(),
    tituls: { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'signed' },
  };
  return makeEtrnOrder({
    id: 'ord-multi-1',
    sequentialNumber: 9101,
    routePoints: [
      { id: 'p1', kind: 'loading', address: 'Автобусная' },
      { id: 'p2', kind: 'unloading', address: 'Металлострой' },
      { id: 'p3', kind: 'loading', address: 'Металлострой' },
      { id: 'p4', kind: 'unloading', address: 'Автобусная' },
    ],
    etrns: [et1, et2],
    etrn: et1,
    ...extra,
  });
}

// 1) Карточка: блок ЭТрН списком по плечам
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  sb.currentAdmin = { id: 'adm-g', name: 'Логист G', spaceId: sb.state.spaces[0].id, isSuper: true };
  sb.armadaAdminIsSuperSession = () => true;
  const order = roundtripOrder();
  const html = sb.orderEtrnSectionHtml(order);
  assert.match(html, /ЭТрН по плечам/, 'заголовок списка');
  assert.match(html, /Плечо 1: Автобусная → Металлострой/);
  assert.match(html, /Плечо 2: Металлострой → Автобусная/);
  assert.match(html, /ext-leg-1/);
  assert.match(html, /ext-leg-2/);
  assert.equal((html.match(/class="etrn-leg-card"/g) || []).length, 2, 'две карточки плеч');
  assert.match(html, /data-etrn-ext="ext-leg-2"/, 'кнопка подписи знает своё плечо');
  assert.match(html, /id="etrn-create"[^>]*disabled/, 'обе ЭТрН созданы — кнопка неактивна');
}

// 2) Простой заказ рендерится как раньше (без списка плеч)
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = makeEtrnOrder({ id: 'ord-simple-1' });
  sb.state.orders = [order];
  sb.ensureEtrnForOrder(order, { silent: true });
  const html = sb.orderEtrnSectionHtml(order);
  assert.match(html, /id="etrn-section"/);
  assert.doesNotMatch(html, /etrn-leg-card/, 'простой заказ без списка плеч');
  assert.match(html, /ЭТрН/, 'обычный блок ЭТрН на месте');
}

// 3) Чек-лист по всем ЭТрН
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = roundtripOrder();
  const html = sb.orderEtrnChecklistHtml(order);
  assert.equal((html.match(/class="etrn-leg-check"/g) || []).length, 2, 'чек-лист по двум плечам');
  assert.match(html, /Плечо 1/);
  assert.match(html, /Плечо 2/);
  assert.match(html, /etrn-checklist--multi/);
}

// 4) Бейдж: закрытый заказ с незавершённой второй ЭТрН — «статусы не сходятся»
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = roundtripOrder({ status: 'closed', closedAt: new Date().toISOString() });
  const summary = sb.orderEtrnSummary(order);
  assert.match(summary.label, /не сходятся/, 'видно незавершённую ЭТрН');
  assert.equal(summary.urgent, true);
  const issues = sb.orderLifecycleStatusIssues(order);
  assert.ok(issues.some((x) => /не все ЭТрН завершены/.test(x)), issues.join('; '));
}

// 5) Подпись конкретного плеча не трогает первую ЭТрН
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  sb.currentAdmin = { id: 'adm-g', name: 'Логист G', spaceId: sb.state.spaces[0].id };
  const order = roundtripOrder();
  order.etrns[1].tituls.t2 = 'pending';
  order.etrn = order.etrns[0];
  sb.state.orders = [order];
  assert.equal(sb.signEtrnTitul(order.id, 't2', 'перевозчик', 'ext-leg-2'), false, 'без НЭП второго плеча T2 не подписывается');
  order.etrns[1].etrnDriverNep = { loadAt: new Date().toISOString() };
  const ok = sb.signEtrnTitul(order.id, 't2', 'перевозчик', 'ext-leg-2');
  assert.equal(ok, true, 'T2 второго плеча подписан после НЭП этого плеча');
  assert.equal(order.etrns[1].tituls.t2, 'signed', 'вторая ЭТрН обновлена');
  assert.equal(order.etrns[0].tituls.t2, 'signed', 'первая ЭТрН не откатилась');
  assert.equal(order.etrn.externalId, 'ext-leg-1', 'старое поле = первая ЭТрН');
}

// 6) НЭП водителя по плечу: вторая ЭТрН не открывает первую и наоборот
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = roundtripOrder();
  order.etrnDriverNep = undefined;
  order.etrns[0].etrnDriverNep = undefined;
  order.etrns[1].etrnDriverNep = undefined;
  sb.state.orders = [order];
  assert.equal(sb.driverConfirmEtrnNep(order.id, 'load', 'ext-leg-2'), true, 'НЭП погрузки второго плеча');
  assert.ok(order.etrns[1].etrnDriverNep && order.etrns[1].etrnDriverNep.loadAt, 'НЭП записан во вторую ЭТрН');
  assert.ok(!(order.etrns[0].etrnDriverNep && order.etrns[0].etrnDriverNep.loadAt), 'первая не получила НЭП');
  assert.equal(sb.driverConfirmEtrnNep(order.id, 'load', 'ext-leg-1'), true, 'НЭП погрузки первого плеча');
  assert.ok(order.etrns[0].etrnDriverNep && order.etrns[0].etrnDriverNep.loadAt, 'НЭП записан в первую ЭТрН');
}

// 7) Ручное назначение плеча для несопоставленной ЭТрН
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = roundtripOrder();
  order.etrns.push({
    operatorId: 'stub', externalId: 'ext-unassigned', source: 'shipper', status: 'draft', sandbox: true,
    legUnassigned: true, from: 'Чужой адрес 1', to: 'Чужой адрес 2',
    tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' },
  });
  sb.state.orders = [order];
  const html = sb.orderEtrnSectionHtml(order);
  assert.match(html, /Плечо не определено/, 'видно несопоставленную ЭТрН');
  assert.match(html, /class="etrn-leg-assign"[^>]*data-etrn-ext="ext-unassigned"/, 'есть селект плеча');
  assert.equal(sb.applyEtrnLegAssign(order.id, 'ext-unassigned', '2'), true, 'плечо назначено вручную');
  const moved = order.etrns.find((e) => e.externalId === 'ext-unassigned');
  assert.equal(moved.leg, 2, 'запись на плече 2');
  assert.equal(moved.legUnassigned, undefined, 'пометка «не определено» снята');
  assert.equal(moved.from, 'Металлострой', 'адрес взят из маршрута заказа');
}

// 8) Простой рейс, но входящая ЭТрН не сопоставлена — показываем выбор плеча
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  sb.currentAdmin = { id: 'adm-g', name: 'Логист G', spaceId: sb.state.spaces[0].id, isSuper: true };
  sb.armadaAdminIsSuperSession = () => true;
  const et = {
    operatorId: 'kontur', externalId: 'ext-unassigned-simple', source: 'shipper', status: 'draft', sandbox: true,
    legUnassigned: true, from: 'Чужой адрес 1', to: 'Чужой адрес 2',
    tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' },
  };
  const order = makeEtrnOrder({
    id: 'ord-simple-unassigned',
    routePoints: [
      { id: 'su1', kind: 'loading', address: 'Склад А' },
      { id: 'su2', kind: 'unloading', address: 'Склад Б' },
    ],
    etrns: [et], etrn: et,
  });
  sb.state.orders = [order];
  const html = sb.orderEtrnSectionHtml(order);
  assert.match(html, /Плечо не определено/);
  assert.match(html, /class="etrn-leg-assign"[^>]*data-etrn-ext="ext-unassigned-simple"/);
  assert.equal((html.match(/<article class="etrn-leg-card/g) || []).length, 1, 'одна карточка несопоставленной ЭТрН');
}

// 9) Разные ГП по одному адресу — разные плечи и различимы в ручном выборе
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  sb.currentAdmin = { id: 'adm-g', name: 'Логист G', spaceId: sb.state.spaces[0].id, isSuper: true };
  sb.armadaAdminIsSuperSession = () => true;
  const et = {
    operatorId: 'kontur', externalId: 'ext-party-unassigned', source: 'shipper', status: 'draft', sandbox: true,
    legUnassigned: true, from: 'Склад А', to: 'Адрес Б',
    tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' },
  };
  const order = makeEtrnOrder({
    id: 'ord-party-legs',
    routePoints: [
      { id: 'p1', kind: 'loading', address: 'Склад А', ownerName: 'ГО-1', ownerInn: '111' },
      { id: 'p2', kind: 'unloading', address: 'Адрес Б', ownerName: 'ГП-1', ownerInn: '222' },
      { id: 'p3', kind: 'unloading', address: 'Адрес Б', ownerName: 'ГП-2', ownerInn: '333' },
    ],
    etrns: [et], etrn: et,
  });
  sb.state.orders = [order];
  assert.equal(sb.etrnLegsFromOrder(order).length, 2, 'разные ГП по одному адресу = 2 плеча');
  const html = sb.orderEtrnSectionHtml(order);
  const selectHtml = (html.match(/<select class="etrn-leg-assign"[\s\S]*?<\/select>/) || [''])[0];
  assert.match(selectHtml, /ГП-1/, 'в ручном выборе видно первого ГП');
  assert.match(selectHtml, /ГП-2/, 'в ручном выборе видно второго ГП');
}
console.log('etrn-multi-leg-ui.test.mjs: ok');
