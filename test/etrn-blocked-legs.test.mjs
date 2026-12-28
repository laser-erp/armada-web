/**
 * ЭТрН blocked-заглушка (нет ИНН ГП): дубль etrn+etrns — одна запись,
 * плечи считаются по реальным ЭТрН, в карточке — одна строка «ЭТрН не создана».
 */
import './g-etrn-epd-env-isolate.mjs';
import assert from 'node:assert/strict';
import { loadGEtrnSandbox, makeEtrnOrder, seedGWorld } from './g-etrn-harness.mjs';

const REASON = 'У грузополучателя нет ИНН';
const stub = () => ({ blockedReason: REASON });
const points = (n) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({ id: `p${i + 1}`, kind: i % 2 ? 'unloading' : 'loading', address: `Точка ${i + 1}` });
  }
  return out;
};
function blockedOrder(legCount, extra = {}) {
  return makeEtrnOrder({
    id: 'ord-blocked-1',
    sequentialNumber: 9101,
    routePoints: points(legCount * 2),
    etrn: stub(),
    etrns: [stub()],
    ...extra,
  });
}

// 1) legacy etrn + etrns[0] — один и тот же blocked-дубль → одна запись
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(1, { etrns: [stub(), stub()] });
  assert.equal(sb.etrnListOf(order).length, 1, 'дубли заглушек схлопнуты');
}

// 2) одно плечо + заглушка — не «несколько ЭТрН»
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(1);
  assert.equal(sb.etrnIsMulti(order), false, 'заглушка не делает заказ многоплечевым');
}

// 3) lifecycle: одна строка «ЭТрН не создана» + «Плечо 1: нет ЭТрН»
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(1);
  const issues = sb.orderLifecycleStatusIssues(order);
  assert.equal(issues.filter((x) => /^ЭТрН не создана: /.test(x)).length, 1, issues.join('; '));
  assert.ok(issues.includes(`ЭТрН не создана: ${REASON}`), issues.join('; '));
  assert.equal(issues.filter((x) => x === 'Плечо 1: нет ЭТрН').length, 1, issues.join('; '));
}

// 4) два плеча + заглушка — по строке на каждое реальное плечо
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(2);
  const issues = sb.orderEtrnLegsLifecycleIssues(order);
  assert.equal(issues.filter((x) => /^ЭТрН не создана: /.test(x)).length, 1, issues.join('; '));
  assert.equal(issues.filter((x) => /^Плечо \d: нет ЭТрН$/.test(x)).join('|'), 'Плечо 1: нет ЭТрН|Плечо 2: нет ЭТрН');
}

// 5) HTML (2 плеча): одна строка-статус, нет карточки «Плечо не определено», кнопка создания активна
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(2);
  const html = sb.orderEtrnSectionHtml(order);
  assert.equal((html.match(/etrn-blocked-status/g) || []).length, 1, 'одна строка статуса');
  assert.match(html, /ЭТрН не создана: У грузополучателя нет ИНН/);
  assert.doesNotMatch(html, /etrn-leg-card--unassigned/);
  assert.doesNotMatch(html, /Плечо не определено/);
  assert.match(html, /id="etrn-create"(?![^>]*disabled)/, 'кнопка «Создать ЭТрН» доступна');
}

// 6) HTML (1 плечо): простая карточка тоже показывает «не создана», без T1-титулов
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(1);
  const html = sb.orderEtrnSectionHtml(order);
  assert.match(html, /etrn-blocked-status/);
  assert.match(html, /ЭТрН не создана: У грузополучателя нет ИНН/);
  assert.match(html, /id="etrn-create"(?![^>]*disabled)/, 'кнопка создания активна');
  assert.doesNotMatch(html, /ID: —/, 'заглушка не рисуется как созданная ЭТрН');
}

// 7) чек-лист и бейдж не показывают заглушку как ЭТрН
{
  const sb = loadGEtrnSandbox();
  seedGWorld(sb);
  const order = blockedOrder(2);
  assert.equal(sb.orderEtrnLegsChecklistHtml(order, {}), '', 'чек-лист по реальным ЭТрН — пусто');
  const summary = sb.orderEtrnLegsSummary(order);
  assert.equal(summary.label, 'ЭТрН: не создан');
}
