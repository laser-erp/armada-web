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
  const order = roundtripOrder({
    etrnDriverNep: { loadAt: new Date().toISOString() },
  });
  order.etrns[1].tituls.t2 = 'pending';
  order.etrn = order.etrns[0];
  sb.state.orders = [order];
  const ok = sb.signEtrnTitul(order.id, 't2', 'перевозчик', 'ext-leg-2');
  assert.equal(ok, true, 'T2 второго плеча подписан');
  assert.equal(order.etrns[1].tituls.t2, 'signed', 'вторая ЭТрН обновлена');
  assert.equal(order.etrns[0].tituls.t2, 'signed', 'первая ЭТрН не откатилась');
  assert.equal(order.etrn.externalId, 'ext-leg-1', 'старое поле = первая ЭТрН');
}

console.log('etrn-multi-leg-ui.test.mjs: ok');
