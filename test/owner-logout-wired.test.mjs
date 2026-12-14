/** №171: кнопка «Выход» в боковом меню /o получает обработчик, даже когда sidebar ещё не в документе. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let left = 0;
const ctx = {
  console,
  $: () => null, // sidebar отсоединён от документа: getElementById ничего не находит
  leaveDriverMode: () => { left += 1; },
  document: {
    createElement: () => {
      const el = { className: '', _btn: null, querySelector: (sel) => (sel === '#od-nav-logout' ? el._btn : null) };
      Object.defineProperty(el, 'innerHTML', { set() { el._btn = { onclick: null }; } });
      return el;
    },
  },
};
vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(WP, 'cabinets/owner-driver/blocks/owner-driver-cabinet-part03.js'), 'utf8'), ctx);

const sidebar = { foot: null, querySelector: () => null, appendChild(f) { this.foot = f; } };
ctx.ownerDriverEnsureSidebarFoot(sidebar);
assert.equal(typeof sidebar.foot._btn.onclick, 'function', 'у «Выход» есть обработчик');
sidebar.foot._btn.onclick();
assert.equal(left, 1, 'нажатие вызывает leaveDriverMode');

// повторный вызов (foot уже есть, кнопка без обработчика) — обработчик досоединяется, существующий не затирается
const sidebar2 = { querySelector: () => sidebar.foot };
const keep = sidebar.foot._btn.onclick;
ctx.ownerDriverEnsureSidebarFoot(sidebar2);
assert.equal(sidebar.foot._btn.onclick, keep);
sidebar.foot._btn.onclick = null;
ctx.ownerDriverEnsureSidebarFoot(sidebar2);
assert.equal(typeof sidebar.foot._btn.onclick, 'function');
console.log('owner-logout-wired.test.mjs passed');
process.exit(0);
