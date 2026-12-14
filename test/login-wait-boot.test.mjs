import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(WP, 'core/session/boot-wait.js'), 'utf8');

function mk() {
  const timers = [];
  let now = 1000;
  const ctx = {
    window: { __armadaBootDone: false },
    console,
    Date: { now: () => now },
    setInterval: (fn) => { const t = { fn, cleared: false, unref() {} }; timers.push(t); return t; },
    clearInterval: (t) => { t.cleared = true; },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src + '\n;this.armadaDeferUntilBoot=armadaDeferUntilBoot;this.W=armadaBootWaiters;', ctx);
  const tick = (ms) => { now += ms; timers.filter((t) => !t.cleared).forEach((t) => t.fn()); };
  return { ctx, timers, tick };
}

test('ранний вызов: один вход после загрузки, повторное нажатие игнорируется', () => {
  const { ctx, tick } = mk();
  const msgs = []; let calls = 0;
  const retry = () => { calls++; };
  assert.equal(ctx.armadaDeferUntilBoot('customer', retry, (t) => msgs.push(t)), true);
  assert.equal(ctx.armadaDeferUntilBoot('customer', retry, (t) => msgs.push(t)), true); // двойное нажатие
  assert.equal(msgs.length, 1);
  tick(200); assert.equal(calls, 0);
  ctx.window.__armadaBootDone = true;
  tick(200); tick(200);
  assert.equal(calls, 1);
  assert.equal(Object.keys(ctx.W).length, 0);
});

test('после загрузки вход идёт сразу (false), без таймера', () => {
  const { ctx, timers } = mk();
  ctx.window.__armadaBootDone = true;
  assert.equal(ctx.armadaDeferUntilBoot('driver', () => {}, () => {}), false);
  assert.equal(timers.length, 0);
});

test('потолок 15 с: понятная ошибка, вход не выполняется, таймер снят', () => {
  const { ctx, timers, tick } = mk();
  const msgs = []; let calls = 0;
  ctx.armadaDeferUntilBoot('owner', () => { calls++; }, (t) => msgs.push(t));
  tick(14000); assert.equal(msgs.length, 1);
  tick(1500);
  assert.equal(calls, 0);
  assert.match(msgs[msgs.length - 1], /не загрузилась/);
  assert.ok(timers[0].cleared);
  // после ошибки новое нажатие снова работает
  assert.equal(ctx.armadaDeferUntilBoot('owner', () => {}, () => {}), true);
});

test('входы всех ролей вызывают общую функцию (без копий логики)', () => {
  for (const [f, key] of [
    ['cabinets/customer/blocks/portal/customer-portal-part03-login.js', "'customer'"],
    ['core/session/customer-session.js', "'customer'"],
    ['cabinets/driver-employee/blocks/driver-cabinet-part03.js', "'driver'"],
    ['core/session/owner-session.js', "'owner'"],
    ['auth.js', "'admin'"], ['core/session/admin-auth.js', "'admin'"],
  ]) {
    assert.ok(movedFullSource(f).includes('armadaDeferUntilBoot(' + key), f); // 7.4: части + остаток
  }
  assert.ok(readFileSync(path.join(WP, 'boot-loader.js'), 'utf8').includes("'core/session/boot-wait.js'"));
});
