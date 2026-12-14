import { MOVED_PARTS } from './app-core-parts.mjs';
import { srcWithModules } from './src-with-modules.mjs';
/**
 * TDZ: fillRatesFrom не должен вызываться до const CASH_DISCOUNT / VAT_MARKUP в app.js.
 * Запуск: node --test web-preview/test/fillRatesFrom-no-tdz.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';

const APP_JS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app.js');

function firstFillRatesFromCallIndex(src) {
  let from = 0;
  while (from < src.length) {
    const idx = src.indexOf('fillRatesFrom(', from);
    if (idx < 0) return -1;
    const lineStart = src.lastIndexOf('\n', idx) + 1;
    const lineEnd = src.indexOf('\n', idx);
    const line = src.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
    if (!line.includes('function fillRatesFrom')) return idx;
    from = idx + 1;
  }
  return -1;
}

describe('fillRatesFrom без TDZ', () => {
  it('константы и fillRatesFrom в app.js выше первого вызова', () => {
    // 7.4 пачка 33: верхний уровень app.js = куски-начала (core/app/app-head-*.js) + остаток app.js, в этом порядке
    const heads = ((MOVED_PARTS.find((x) => x[0] === 'app.js') || [null, []])[1]).filter((f) => /-head-\d+\.js$/.test(f));
    const src = heads.map((f) => readFileSync(path.join(path.dirname(APP_JS), f), 'utf8')).join('\n') + '\n' + readFileSync(APP_JS, 'utf8');
    const vatIdx = src.indexOf('const VAT_MARKUP');
    const cashIdx = src.indexOf('const CASH_DISCOUNT');
    // фаза 7.4: fillRatesFrom перенесена в core/app (грузится до app.js) — в app.js проверяем только константы до вызова
    const fnIdx = src.includes('function fillRatesFrom') ? src.indexOf('function fillRatesFrom') : (srcWithModules('app.js').includes('function fillRatesFrom') ? 0 : -1);
    const callIdx = firstFillRatesFromCallIndex(src);
    assert.ok(vatIdx >= 0 && cashIdx >= 0 && fnIdx >= 0, 'объявления найдены');
    // фаза 7.4: если в app.js вызовов не осталось (все внутри функций core/app) — TDZ при загрузке app.js невозможен
    if (callIdx >= 0) assert.ok(vatIdx < callIdx && cashIdx < callIdx && fnIdx < callIdx);
  });

  it('fillRatesFrom и customerCarrierPriceAmount работают в sandbox', () => {
    const sb = loadTariffSandbox();
    const t = sb.fillRatesFrom('cash', 10000);
    assert.equal(t.cash, 10000);
    assert.ok(t.withVat > t.withoutVat);
    const carrier = { vatPayer: 'vat' };
    const quote = { minimumCash: 10800, logistFeePercent: 0 };
    const amt = sb.customerCarrierPriceAmount(quote, carrier);
    assert.ok(amt > 0);
  });
});
