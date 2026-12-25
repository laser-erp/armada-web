// №193: закрытая заявка — основная колонка только для чтения; «Открыть для исправления» — только ставки/оплата, с журналом.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
function mk(id, extra = {}) { return { id, value: '', disabled: false, dataset: {}, style: {}, type: 'text', ...extra }; }
function sandbox(order) {
  const els = {}; const add = (e) => (els[e.id] = e);
  const main = { prepend(b) { add(b); main.kids.unshift(b); }, kids: [], querySelectorAll: () => main.ctrls };
  main.ctrls = [add(mk('d-customer', { value: 'ООО Клиент' })), add(mk('d-price-client', { value: '12000' })), add(mk('d-vat')),
    add(mk('d-pricing-mode', { value: 'shift' })), add(mk('d-shift-code', { value: '7+1' })),
    add(mk('d-discount-amount', { value: '' })), add(mk('d-discount-reason', { value: '' })),
    add(mk('d-trip-mode', { value: 'city' })), add(mk('d-route-km', { value: '' })),
    add(mk('d-trip-price', { value: '' })), add(mk('d-trip-km-limit', { value: '' })),
    add(mk('d-trip-load-min', { value: '' })), add(mk('d-trip-unload-min', { value: '' })),
    add(mk('d-price-recalc', { tag: 'button' }))];
  const save = add(mk('detail-save')); let saved = 0; save.onclick = () => { saved++; };
  const sb = {
    console, state: { orders: [order] }, currentAdmin: { name: 'Логист Тест' },
    $: (id) => els[id] || null,
    document: { querySelector: () => main, createElement: () => { const e = mk(''); e.innerHTML = ''; Object.defineProperty(e, 'innerHTML', { set(v) { const m = /id="closed-order-unlock"/.test(v); if (m) add(mk('closed-order-unlock')); }, get() { return ''; } }); return e; } },
    looksClosedOrder: (o) => !!o.closedAt,
  };
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-closed-lock.js'), 'utf8'), sb);
  return { sb, els, save, saved: () => saved };
}
test('открытая заявка — не запирается', () => {
  const { sb, els } = sandbox({ id: 'o1' });
  assert.equal(sb.logistOrderDetailApplyClosedLock({ id: 'o1' }, 'o1'), false);
  assert.equal(els['d-customer'].disabled, false);
});
test('закрытая — поля и «Сохранить» заперты', () => {
  const o = { id: 'o1', closedAt: '2026-11-09' }; const { sb, els, save } = sandbox(o);
  assert.equal(sb.logistOrderDetailApplyClosedLock(o, 'o1'), true);
  assert.equal(els['d-customer'].disabled, true);
  assert.equal(els['d-price-client'].disabled, true);
  assert.equal(save.style.display, 'none');
});
test('«Открыть для исправления»: вид оплаты, пакет смены, скидка, причина, рейс и пересчёт открываются', () => {
  const o = { id: 'o1', closedAt: '2026-11-09' }; const { sb, els } = sandbox(o);
  sb.logistOrderDetailApplyClosedLock(o, 'o1');
  els['closed-order-unlock'].onclick();
  ['d-pricing-mode', 'd-shift-code', 'd-discount-amount', 'd-discount-reason', 'd-trip-mode', 'd-route-km',
    'd-trip-price', 'd-trip-km-limit', 'd-trip-load-min', 'd-trip-unload-min', 'd-price-recalc']
    .forEach((id) => assert.equal(els[id].disabled, false, id + ' должен открыться'));
  assert.equal(els['d-customer'].disabled, true);
});
test('«Открыть для исправления»: открыты только ставки, изменение — в журнал', () => {
  const o = { id: 'o1', closedAt: '2026-11-09' }; const { sb, els, save, saved } = sandbox(o);
  sb.logistOrderDetailApplyClosedLock(o, 'o1');
  els['closed-order-unlock'].onclick();
  assert.equal(els['d-price-client'].disabled, false);
  assert.equal(els['d-customer'].disabled, true);
  els['d-price-client'].value = '13000';
  save.onclick();
  assert.equal(saved(), 1);
  assert.equal(o.fixLog.length, 1);
  assert.equal(JSON.stringify(o.fixLog[0].fields), JSON.stringify([{ field: 'price-client', from: '12000', to: '13000' }]));
  assert.equal(o.fixLog[0].by, 'Логист Тест');
});
