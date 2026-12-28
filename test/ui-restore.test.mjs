import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeSandbox, place } from './ui-restore-harness.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const KEY = 'armada_ui_place_v1:/a:admin';
const stored = (p, extra = {}) => ({ [KEY]: JSON.stringify(p), ...extra });

test('сохранение места /a: экран, вкладки, фильтры, actor/scope; без секретов и форм', () => {
  const t = makeSandbox({ show: ['admin'], ordersView: 'kanban' });
  t.sb.adminDocsTab = 'legal'; t.sb.cabinetSettingsView = 'staff'; t.sb.catalogTab = 'drivers';
  t.sb.cabinetSettingsFromHub = true; t.sb.state.adminFilter = 'progress';
  t.api.save();
  const raw = t.store.getItem(KEY);
  assert.ok(raw, 'место должно сохраниться');
  const p = JSON.parse(raw);
  assert.equal(p.path, '/a'); assert.equal(p.role, 'admin'); assert.equal(p.screenId, 'admin');
  assert.equal(p.actor, 'admin:a1'); assert.equal(p.scope, 'space:all');
  assert.equal(p.docsTab, 'legal'); assert.equal(p.cabinetView, 'staff'); assert.equal(p.catalogTab, 'drivers');
  assert.equal(p.catalogFromHub, true); assert.equal(p.ordersView, 'kanban'); assert.equal(p.adminFilter, 'progress');
  assert.ok(p.ts > Date.now() - 5000);
  assert.ok(!/pin|password|secret|пароль/i.test(raw), 'PIN/секреты не сохраняются');
});

test('восстановление «Документы»: сначала экран, потом вкладка', () => {
  const t = makeSandbox({ storage: stored(place({ path: '/a', screenId: 'admin-docs-screen', docsTab: 'legal' })) });
  assert.equal(t.api.maybe(), true);
  const a = t.calls.indexOf('openAdminDocuments'), b = t.calls.indexOf('setAdminDocumentsTab:legal');
  assert.ok(a >= 0 && b > a, `порядок экран→вкладка: ${t.calls.join(' ')}`);
});

test('восстановление карточки заказа: админ-экран и вид/фильтр до карточки', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1', ordersView: 'kanban', adminFilter: 'progress' })),
    state: { orders: [{ id: 'o1' }] },
  });
  assert.equal(t.api.maybe(), true);
  assert.ok(t.calls.includes('show:admin'));
  assert.ok(t.calls.includes('setAdminOrdersView:kanban'));
  assert.ok(t.calls.includes('renderAdmin'));
  assert.ok(t.calls.includes('openDetail:o1'));
  assert.ok(t.calls.indexOf('show:admin') < t.calls.indexOf('openDetail:o1'));
  assert.equal(t.sb.state.adminFilter, 'progress');
});

test('рестор не-карточки очищает старый контекст заказа (state.detailId и ключ)', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-docs-screen', docsTab: 'buh' }), { armada_detail_id_v1: 'old-order' }),
    state: { detailId: 'old-order', orders: [{ id: 'old-order' }] },
  });
  assert.equal(t.api.maybe(), true);
  assert.equal(t.sb.state.detailId, null);
  assert.equal(t.store.getItem('armada_detail_id_v1'), null);
  assert.ok(t.calls.includes('clearDetail'));
  assert.ok(!t.calls.includes('openDetail:old-order'));
});

test('TTL: просроченное место удаляется, тихий фолбэк на Рабочий стол', () => {
  const p = place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1' });
  p.ts = Date.now() - 60 * 60 * 1000 - 5000;
  const t = makeSandbox({ storage: stored(p), state: { orders: [{ id: 'o1' }] } });
  assert.equal(t.api.maybe(), false);
  assert.equal(t.store.getItem(KEY), null);
  assert.ok(!t.calls.includes('openDetail:o1'));
  assert.ok(t.calls.includes('show:admin'));
  assert.ok(t.calls.includes('renderAdmin'));
});

test('другой пользователь/кабинет: чужое место не восстанавливается и удаляется', () => {
  for (const over of [{ actor: 'admin:other' }, { scope: 'space:other' }]) {
    const t = makeSandbox({
      storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1', ...over })),
      state: { orders: [{ id: 'o1' }] },
    });
    assert.equal(t.api.maybe(), false);
    assert.equal(t.store.getItem(KEY), null);
    assert.ok(!t.calls.includes('openDetail:o1'));
    assert.ok(t.calls.includes('show:admin'));
  }
});

test('заявка удалена/недоступна: тихо на дефолт, запись очищена', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'gone' })),
    state: { orders: [{ id: 'other' }] },
    extra: { alert: () => { throw new Error('alert не должен вызываться'); } },
  });
  assert.equal(t.api.maybe(), false);
  assert.equal(t.store.getItem(KEY), null);
  assert.ok(!t.calls.includes('openDetail:gone'));
  assert.ok(t.calls.includes('show:admin'));
});

test('deep-link #order= важнее сохранённого места', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1' })),
    state: { orders: [{ id: 'o1' }] }, hash: '#order=o1',
  });
  assert.equal(t.api.maybe(), false);
  assert.ok(!t.calls.includes('openDetail:o1'));
  assert.ok(t.store.getItem(KEY), 'ключ не стирается: глубокую ссылку обрабатывает штатный механизм');
});

test('выход из кабинета чистит все места, контекст заказа и вкладку заказчика', () => {
  const t = makeSandbox({
    storage: {
      [KEY]: '{}',
      'armada_ui_place_v1:/v:driver': '{}',
      'armada_ui_place_v1:/o:driver': '{}',
      armada_detail_id_v1: 'o1', armada_cust_portal_tab_v1: 'docs',
    },
  });
  t.click({ closest: () => ({}) });
  assert.deepEqual(t.store.dump(), {});
  assert.ok(t.calls.includes('clearDetail'));
});

test('пользователь уже ушёл сам — место не откатывает', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1' })),
    state: { orders: [] }, syncStatus: 'local',
  });
  t.api.refresh();
  assert.ok(!t.calls.includes('openDetail:o1'));
  t.sb.state.orders = [{ id: 'o1' }]; t.sb.syncStatus = 'ok';
  t.show('admin-docs-screen');
  t.api.refresh();
  assert.equal(t.api.maybe(), false);
  assert.ok(!t.calls.includes('openDetail:o1'), 'после ручной навигации не возвращать карточку');
});

test('клик по навигации во время ожидания данных отменяет отложенный рестор', () => {
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1' })),
    state: { orders: [] }, syncStatus: 'local',
  });
  t.api.refresh();
  t.sb.state.orders = [{ id: 'o1' }]; t.sb.syncStatus = 'ok';
  t.click({ closest: () => null });
  assert.equal(t.api.maybe(), false);
  assert.ok(!t.calls.includes('openDetail:o1'));
});

test('старый контекст заказа не всплывает поверх восстанавливаемого экрана', () => {
  const legacy = [];
  const t = makeSandbox({
    storage: stored(place({ path: '/a', screenId: 'admin-docs-screen' })),
    extra: { armadaDetailContextRestore() { legacy.push('old'); return true; } },
  });
  assert.equal(t.sb.armadaDetailContextRestore(), false);
  assert.deepEqual(legacy, []);
  t.sb.location.hash = '#order=o1';
  assert.equal(t.sb.armadaDetailContextRestore(), true, 'deep-link #order= не блокируется');
  assert.deepEqual(legacy, ['old']);
  t.sb.location.hash = '';
  t.store.setItem(KEY, JSON.stringify(place({ path: '/a', screenId: 'admin-detail', openOrderId: 'o1' })));
  assert.equal(t.sb.armadaDetailContextRestore(), true, 'место = карточка заказа — старый механизм работает');
});

test('модуль подключён в общий boot shell до app.js', () => {
  const boot = readFileSync(path.join(root, 'cabinets/boot/boot-shell-base.js'), 'utf8');
  const a = boot.indexOf('core/nav/armada-ui-restore-screens.js');
  const b = boot.indexOf('core/nav/armada-ui-restore.js');
  const app = boot.indexOf('app.js');
  assert.ok(a >= 0 && b > a && app > b, 'screens → restore → app.js');
});

test('выход: отмена подтверждения место не стирает, подтверждённый — стирает', () => {
  const t = makeSandbox({ storage: stored(place({ path: '/a', screenId: 'admin' })), extra: { logoutAdmin() {} } });
  t.sb.logoutAdmin();
  assert.ok(t.store.getItem(KEY), 'отмена — запись на месте');
  const h = {};
  const t2 = makeSandbox({ storage: stored(place({ path: '/a', screenId: 'admin' })), extra: { logoutAdmin() { h.t.sb.currentAdmin = null; } } });
  h.t = t2;
  t2.sb.logoutAdmin();
  assert.equal(t2.store.getItem(KEY), null);
  assert.ok(t2.calls.includes('clearDetail'));
});

test('клик по меню из карточки заказа очищает старый контекст заказа', () => {
  const t = makeSandbox({ show: ['admin', 'admin-detail'], state: { detailId: 'o1' } });
  t.store.setItem('armada_detail_id_v1', 'o1');
  t.click({ closest: (sel) => (String(sel).includes('admin-sidebar') ? {} : null) });
  assert.equal(t.sb.state.detailId, null);
  assert.equal(t.store.getItem('armada_detail_id_v1'), null);
});
