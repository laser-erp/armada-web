/** Фаза 7.2 (02.11): общие блоки кабинетов грузятся на всех маршрутах (БАГИ №158 — подпись дня у логиста/заказчика). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { realBootFiles } from './real-boot-files.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('shared-day-label.js — на каждом маршруте, до app.js', () => {
  for (const r of ['/', '/a/', '/v/', '/o/', '/z/', '/z/abc/']) {
    const f = realBootFiles(r);
    const i = f.indexOf('cabinets/shared/shared-day-label.js');
    assert.ok(i >= 0 && i < f.indexOf('app.js'), `${r}: общий блок подписи дня`);
  }
});

test('driverHistDayLabel — одна копия, та же подпись', () => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'cabinets/shared/shared-day-label.js'), 'utf8'), sb);
  assert.equal(sb.driverHistDayLabel('2026-11-02'), new Date(2026, 10, 2).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }));
  assert.equal(sb.driverHistDayLabel('без-даты'), '—');
  assert.equal(sb.driverHistDayLabel('abc'), 'abc');
  const drv = ['driver-cabinet-part16-orders.js', 'driver-cabinet-part16-history.js'].map((f) => readFileSync(path.join(WP, 'cabinets/driver-employee/blocks', f), 'utf8')).join('\n');
  assert.doesNotMatch(drv, /function driverHistDayLabel\(/, 'не дублируется в кабинете водителя');
});

test('БАГИ №162: carrierBrandHtml (entry-share.js) есть на каждом маршруте с app.js', () => {
  for (const r of ['/', '/a/', '/v/', '/o/', '/z/', '/z/abc/']) {
    const f = realBootFiles(r);
    if (f.includes('app.js')) assert.ok(f.includes('entry-share.js'), `${r}: нет entry-share.js (carrierBrandHtml)`);
  }
});
