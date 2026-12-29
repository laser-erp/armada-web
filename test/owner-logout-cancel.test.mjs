/** №291: «Выход» из кабинета /o — «Отмена» возвращает кабинет /o (не остаётся в UI водителя); «Выйти» уводит к входу. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(WP, 'cabinets/owner-driver/blocks/owner-driver-cabinet-part10.js'), 'utf8')
  .replace(/\ninitOwnerDriverShell\(\);\s*$/, '\n');

function makeCtx(confirmLeaves) {
  const calls = [];
  let driverClassName = 'show owner-driver-active';
  const driverEl = {
    get className() { return driverClassName; },
    set className(v) { driverClassName = v; },
    classList: {
      contains(c) { return driverClassName.split(/\s+/).includes(c); },
      add(c) { driverClassName = `${driverClassName} ${c}`.trim(); },
      remove(c) { driverClassName = driverClassName.replace(new RegExp(`\\b${c}\\b`, 'g'), '').trim(); },
    },
  };
  const ctx = {
    console,
    DRIVER: 'Иван',
    ownerDriverHandoffToClassicUi: false,
    ownerDriverSetHandoffClass: (on) => calls.push(`handoff:${on}`),
    ownerDriverDeactivateUi: () => { calls.push('deactivate'); driverEl.classList.remove('owner-driver-active'); },
    ownerDriverActivateUi: () => { calls.push('activate'); driverEl.classList.add('owner-driver-active'); },
    ownerDriverSyncReturnBar: () => calls.push('syncbar'),
    document: {
      querySelector(sel) {
        if (sel === '#driver') return driverEl;
        if (sel === '#driver.show') return driverClassName.split(/\s+/).includes('show') ? driverEl : null;
        return null;
      },
    },
    leaveDriverMode: async function () {
      if (!confirmLeaves) return; // «Отмена» — сессия водителя осталась
      calls.push('orig-leave');
      ctx.DRIVER = '';
      driverEl.classList.remove('show');
    },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.wrapLeaveDriverForOwnerCabinet();
  return { ctx, calls, driverEl };
}

{
  const { ctx, calls, driverEl } = makeCtx(false);
  await ctx.leaveDriverMode();
  assert.equal(driverEl.className.includes('owner-driver-active'), true, '«Отмена»: кабинет /o остаётся активным');
  assert.ok(calls.includes('activate'), '«Отмена»: кабинет /o восстановлен');
  assert.ok(!calls.includes('deactivate'), '«Отмена»: деактивация не выполняется');
}

{
  const { ctx, calls, driverEl } = makeCtx(true);
  await ctx.leaveDriverMode();
  assert.equal(driverEl.className.includes('owner-driver-active'), false, '«Выйти»: кабинет /o деактивирован');
  assert.ok(calls.includes('deactivate'), '«Выйти»: деактивация выполнена');
  assert.ok(!calls.includes('activate'), '«Выйти»: активация не выполняется');
}

console.log('ok owner-logout-cancel');
