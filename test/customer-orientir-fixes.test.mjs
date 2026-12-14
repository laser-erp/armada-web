/** БАГИ №149 п.2–4 (+№150, №151): ориентир цены заказчика.
 *  — надбавки «выходной/ночь» по дате подачи, «поздняя» — момент заявки относительно подачи;
 *  — каталог тарифов у заказчика грузится ровно 1 раз (без цикла, один повтор через 30 с);
 *  — пустой #cust-quote-variants не показывает рамку. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток

// —— fleet-rates: теги надбавок ——
const sbFr = { console, Date, Math, JSON, Object, Array, String, Number, Set, Map, RegExp };
sbFr.window = sbFr; sbFr.globalThis = sbFr;
vm.runInNewContext(read('fleet-rates.js'), sbFr, { filename: 'fleet-rates.js' });
const fr = sbFr.armadaFleetRates;
assert.equal(typeof fr.urgencyTagsForOrder, 'function');
const qpn = vm.runInNewContext(
  read('core/order/order-model.js').match(/function quotePricingNow[\s\S]*?\n\}\n/)[0] + '; quotePricingNow',
  { Date },
);
const co = { acceptanceRules: { cutOffTime: '16:00', appliesTo: 'next_day', urgentSurcharge: 1.3, allowAfterCutOff: true } };
const tagsFor = (draft) => fr.urgencyTagsForOrder(draft, co, qpn(draft));
const L = (s) => new Date(s).toISOString(); // локальное время теста (без зоны) → ISO

{ // воскресенье 01.11.2026 20:00 сейчас, подача в среду 04.11 10:00 — без «выходного» и без «поздней»
  const t = tagsFor({ vehicleAt: L('2026-11-04T10:00:00'), placedAt: L('2026-11-01T20:00:00') });
  assert.ok(!t.includes('weekend'), `выходной по дате подачи: ${t}`);
  assert.ok(!t.includes('urgent'), `поздняя от подачи: ${t}`);
}
{ // подача в субботу — «выходной»
  const t = tagsFor({ vehicleAt: L('2026-11-07T10:00:00'), placedAt: L('2026-11-02T12:00:00') });
  assert.ok(t.includes('weekend'));
}
{ // заявка во вторник 17:00 на среду — после cut-off накануне: «поздняя»; выходного нет
  const t = tagsFor({ vehicleAt: L('2026-11-04T10:00:00'), placedAt: L('2026-11-03T17:00:00') });
  assert.ok(t.includes('urgent'));
  assert.ok(!t.includes('weekend'));
}
{ // заявка во вторник 15:00 на среду — до cut-off: не «поздняя»
  const t = tagsFor({ vehicleAt: L('2026-11-04T10:00:00'), placedAt: L('2026-11-03T15:00:00') });
  assert.ok(!t.includes('urgent'));
}
{ // прежнее поведение без placedAt: подача в будни и cut-off по времени отсчёта — без изменений
  const t = fr.urgencyTagsForOrder({ vehicleAt: L('2026-11-04T17:00:00') }, co, qpn({ vehicleAt: L('2026-11-04T17:00:00') }));
  assert.ok(t.includes('urgent'), 'без placedAt cut-off — по времени отсчёта, как раньше');
}

// —— каталог тарифов у заказчика: ровно один запрос ——
function catalogSandbox(fetchImpl) {
  const st = { fetches: 0, setCalls: [], longTimers: [], reRenders: 0 };
  const sb = {
    console, Promise, Date, Array, JSON,
    armadaFleetRates: { setCatalogTariffRules: (rows) => st.setCalls.push(rows) },
    armadaApiJsonHeaders: () => ({}),
    fetchArmadaApi: async () => { st.fetches += 1; return fetchImpl(st.fetches); },
    setTimeout: (fn, ms) => { const t = { fn, ms, unref() { this.unrefed = true; } }; st.longTimers.push(t); return t; },
  };
  sb.globalThis = sb;
  vm.runInNewContext(read('cabinets/customer/blocks/portal/customer-portal-part10-catalog.js'), sb, { filename: 'part10-catalog.js' });
  return { sb, st };
}
const tick = () => new Promise((r) => setImmediate(r));
{ // успех: 3 вызова подряд (в т.ч. пока запрос в полёте и после) → 1 запрос, правила применены, перерисовка один раз
  const { sb, st } = catalogSandbox(() => ({ ok: true, json: async () => ({ data: [{ id: 'r1' }] }) }));
  const rerender = () => { st.reRenders += 1; };
  vm.runInContext('customerEnsureTariffCatalog', sb);
  sb.customerEnsureTariffCatalog(rerender);
  sb.customerEnsureTariffCatalog(rerender);
  await tick(); await tick(); await tick();
  sb.customerEnsureTariffCatalog(rerender);
  await tick();
  assert.equal(st.fetches, 1, 'каталог запрошен ровно один раз');
  assert.equal(st.setCalls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(st.setCalls[0])), [{ id: 'r1' }], 'правила каталога применены у заказчика');
  assert.equal(st.reRenders, 1, 'ориентир пересчитан после загрузки');
  assert.equal(st.longTimers.length, 0);
}
{ // неудача (429): один повтор не раньше чем через 30 с, больше нет
  const { sb, st } = catalogSandbox(() => ({ ok: false, status: 429, json: async () => ({}) }));
  sb.customerEnsureTariffCatalog(() => {});
  await tick(); await tick(); await tick();
  assert.equal(st.fetches, 1);
  assert.equal(st.longTimers.length, 1);
  assert.ok(st.longTimers[0].ms >= 30000);
  assert.equal(st.longTimers[0].unrefed, true, 'таймер повтора с unref (правило 17)');
  sb.customerEnsureTariffCatalog(() => {}); // пересчёт ориентира в ожидании повтора запросов не добавляет
  sb.customerEnsureTariffCatalog(() => {});
  await tick();
  assert.equal(st.fetches, 1, 'пока ждём повтор — новых запросов нет');
  st.longTimers[0].fn();
  await tick(); await tick(); await tick();
  assert.equal(st.fetches, 2, 'один повтор');
  assert.equal(st.longTimers.length, 1, 'второго повтора нет');
  sb.customerEnsureTariffCatalog(() => {});
  await tick();
  assert.equal(st.fetches, 2);
}

// —— пустая рамка #cust-quote-variants ——
assert.match(read('styles.css'), /#cust-quote-variants:empty\s*\{\s*display:\s*none/);

console.log('customer-orientir-fixes.test.mjs passed');
process.exit(0);
