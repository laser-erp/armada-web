/* Функции из admin-super-cabinet-picker.js (superAdminPickerShowTest, setSuperAdminPickerShowTest, rememberSuperCabinetPick, lastSuperCabinetPick …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-super-cabinet-picker.js. */

function superAdminPickerShowTest() {
  try {
    return localStorage.getItem(SUPER_CABINET_SHOW_TEST_KEY) === '1';
  } catch (_) {
    return false;
  }
}
function setSuperAdminPickerShowTest(on) {
  try {
    localStorage.setItem(SUPER_CABINET_SHOW_TEST_KEY, on ? '1' : '0');
  } catch (_) {}
}

function rememberSuperCabinetPick(spaceId) {
  const id = String(spaceId || '').trim();
  if (!id || id === 'all' || id === '_none') return;
  try {
    localStorage.setItem(SUPER_CABINET_LAST_KEY, id);
  } catch (_) {}
}
function lastSuperCabinetPick() {
  try {
    return localStorage.getItem(SUPER_CABINET_LAST_KEY) || '';
  } catch (_) {
    return '';
  }
}

function findArmadaSpaceForPicker() {
  const spaces = state.spaces || [];
  let hit = spaces.find(
    (s) => /армада/i.test(String(s.name || '')) && !isTestSpaceForSuperAdmin(s)
  );
  if (hit) return hit;
  if (typeof findArmadaLogistCompany === 'function') {
    const co = findArmadaLogistCompany();
    if (co && co.spaceId) hit = spaces.find((s) => s.id === co.spaceId);
  }
  return hit || null;
}

/** spaceId для хаба «Настройки кабинета» — всегда конкретный кабинет */
function cabinetSettingsEffectiveSpaceId() {
  if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) {
    return typeof currentSpaceId === 'function' ? currentSpaceId() : null;
  }
  const f = state.adminOwnerFilter || 'all';
  if (f && f !== 'all' && f !== '_none') return f;
  const last = lastSuperCabinetPick();
  if (last && typeof findSpaceById === 'function' && findSpaceById(last)) return last;
  const arm = findArmadaSpaceForPicker();
  if (arm && arm.id) return arm.id;
  return typeof currentSpaceId === 'function' ? currentSpaceId() : null;
}

function superCabinetPickerSpaces(opts) {
  const showTest = !!(opts && opts.showTest);
  const allowAll = !(opts && opts.allowAll === false);
  const allowNone = !(opts && opts.allowNone === false);
  const q = String((opts && opts.query) || '')
    .trim()
    .toLowerCase();
  const all = (state.spaces || []).filter(Boolean);
  const arm = findArmadaSpaceForPicker();
  const real = [];
  const test = [];
  all.forEach((sp) => {
    (isTestSpaceForSuperAdmin(sp) ? test : real).push(sp);
  });
  const sortRu = (a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'ru');
  real.sort(sortRu);
  test.sort(sortRu);
  let list = showTest ? real.concat(test) : real.slice();
  if (arm && !showTest) {
    list = list.filter((s) => s.id !== arm.id);
    list.unshift(arm);
  } else if (arm && showTest) {
    list = list.filter((s) => s.id !== arm.id);
    const rest = list.filter((s) => !isTestSpaceForSuperAdmin(s));
    const tst = list.filter((s) => isTestSpaceForSuperAdmin(s));
    rest.sort(sortRu);
    tst.sort(sortRu);
    list = [arm].concat(rest, tst);
  }
  if (q) {
    list = list.filter((sp) => {
      const name = String(sp.name || '').toLowerCase();
      const inn = String(sp.inn || '').replace(/\D/g, '');
      const qInn = q.replace(/\D/g, '');
      if (name.includes(q)) return true;
      if (qInn && inn.includes(qInn)) return true;
      return String(sp.id || '').toLowerCase().includes(q);
    });
  }
  const out = [];
  if (allowAll) out.push({ id: 'all', name: 'Все кабинеты', inn: '' });
  list.forEach((sp) => out.push({ id: sp.id, name: sp.name || sp.id, inn: sp.inn || '' }));
  if (allowNone) out.push({ id: '_none', name: 'Без кабинета', inn: '' });
  return out;
}

function superCabinetPickerLabel(row) {
  if (!row) return '';
  if (row.id === 'all') return 'Все кабинеты';
  if (row.id === '_none') return 'Без кабинета';
  const inn = row.inn ? ` · ИНН ${row.inn}` : '';
  return `${row.name || row.id}${inn}`;
}

function superCabinetHeaderTriggerLabel() {
  const cur = state.adminOwnerFilter || 'all';
  if (cur === 'all') return 'Все';
  if (cur === '_none') return 'Без кабинета';
  const sp = (state.spaces || []).find((s) => s.id === cur);
  const name = sp && sp.name ? sp.name : cur;
  return name.length > 28 ? `${name.slice(0, 26)}…` : name;
}

function applySuperAdminOwnerFilter(value, onPick) {
  const v = value || 'all';
  const prev = state.adminOwnerFilter || 'all';
  if (prev !== v && typeof armadaClearLocalOrdersCache === 'function') {
    armadaClearLocalOrdersCache('super-cabinet-filter');
  }
  state.adminOwnerFilter = v;
  if (v !== 'all' && v !== '_none') rememberSuperCabinetPick(v);
  if (typeof onSuperCabinetFilterPicked === 'function') onSuperCabinetFilterPicked();
  if (typeof paintAdminOwnerFilters === 'function') paintAdminOwnerFilters();
  if (typeof paintCatalogOwnerFilters === 'function') paintCatalogOwnerFilters();
  if (typeof armadaSuperReloadForFilter === 'function') {
    void armadaSuperReloadForFilter('cabinet-pick').then(() => {
      if (typeof onPick === 'function') onPick();
    });
  } else if (typeof onPick === 'function') onPick();
}
