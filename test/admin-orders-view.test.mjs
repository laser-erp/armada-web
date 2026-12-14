import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.join(import.meta.dirname, '..');
const adminSrc = srcWithModules('admin.js') /* фаза 7.4: функции — в cabinets/ */;
const sandbox = {
  state: {},
  localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); } },
  document: {
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementById(id) {
      if (id !== 'admin-orders-view-toggle') return null;
      return {
        contains(el) {
          return el && el._inToggle;
        },
      };
    },
  },
  renderAdmin() {},
  renderAdminDebounceTimer: null,
  clearTimeout() {},
  syncAdminOrdersViewToggle() {},
  disposeAdminDayTimeline() {},
  armadaDocHtmlAttr() {
    return 'preview';
  },
  $(id) {
    return id === 'admin-filters' ? { style: {} } : null;
  },
};
vm.createContext(sandbox);
const chunk = adminSrc.slice(
  adminSrc.indexOf('const ADMIN_ORDERS_VIEW_KEY'),
  adminSrc.indexOf('/* logist-kanban-board:'),
);
// фаза 7.4 (пачка 25): функции вида заявок перенесены из admin.js в core/admin/adm-admin-orders-default-view.js
const viewFns = readFileSync(path.join(root, 'core/admin/adm-admin-orders-default-view.js'), 'utf8');
vm.runInNewContext(chunk + '\n' + viewFns, sandbox, { filename: 'admin-orders-view-snippet.js' });

assert.equal(sandbox.adminOrdersDefaultView(), 'list');
sandbox.state.adminOrdersView = undefined;
assert.equal(sandbox.adminOrdersView(), 'list');

const btn = { getAttribute: () => 'list', _inToggle: true, closest() { return this; } };
const ev = { target: btn, stopPropagation() {} };
assert.equal(sandbox.adminOrdersViewFromEventTarget(ev), 'list');
sandbox.setAdminOrdersView('timeline');
assert.equal(sandbox.state.adminOrdersView, 'timeline');
sandbox.setAdminOrdersView('list');
assert.equal(sandbox.state.adminOrdersView, 'list');

console.log('admin-orders-view.test.mjs: ok');
