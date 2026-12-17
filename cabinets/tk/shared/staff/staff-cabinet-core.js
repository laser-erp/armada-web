/* Общая часть кабинета ТК (фаза 7.2, 02.11): ядро кабинетов сотрудников (механик, медик) — кабинет и открытые смены.
 * Перенесено без изменений из cabinets/tk/roles/mechanic/blocks/compliance/staff-cabinet-core.js. */
/* АРМАДА — общее для кабинетов механика и медика (фаза 3 E.1) */
function afterStaffComplianceRender() {
  const mech = document.getElementById('staff-mechanic');
  const med = document.getElementById('staff-medical');
  if (mech && mech.classList.contains('show') && typeof renderStaffMechanic === 'function') {
    renderStaffMechanic();
    return;
  }
  if (med && med.classList.contains('show') && typeof renderStaffMedical === 'function') {
    renderStaffMedical();
    return;
  }
  if (typeof renderAdmin === 'function') renderAdmin();
}

function staffCabinetSpaceId() {
  return (currentAdmin && currentAdmin.spaceId) || (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
}

function staffOpenShiftsInSpace() {
  const sid = staffCabinetSpaceId();
  return (state.shifts || []).filter((s) => s && !s.endedAt && (!sid || s.spaceId === sid));
}


/* --- Единый стиль кабинетов механика/медика (Вариант 1): крошка, заголовок, KPI --- */
function _se(x){ return typeof esc==='function'?esc(String(x==null?'':x)):String(x==null?'':x); }
const STAFF_CABINET_VIEWS = {
  medical: {
    shifts: {
      tab: 'shifts',
      crumb: 'Водители на смене',
      h1: 'Водители на смене',
      sub: 'Открытые смены водителей: проведите предрейсовый медосмотр и отметьте допуск к рейсу.',
    },
    'med-journal': {
      tab: 'med-journal',
      crumb: 'Журнал медосмотров',
      h1: 'Журнал медосмотров',
      sub: 'Предрейсовые медосмотры: кто провёл, где и с каким результатом. Записи добавляются автоматически при отметке допуска.',
    },
    profile: {
      tab: 'profile',
      crumb: 'Профиль',
      h1: 'Профиль',
      sub: 'Почта для восстановления PIN и настройки входа в кабинет.',
    },
  },
  mechanic: {
    eto: {
      tab: 'eto',
      crumb: 'ЕТО и выпуск',
      h1: 'ЕТО и выпуск',
      sub: 'Открытые смены водителей: проверьте ЕТО, проведите техконтроль и разрешите выпуск.',
    },
    'tech-journal': {
      tab: 'tech-journal',
      crumb: 'Журнал техконтроля',
      h1: 'Журнал техконтроля',
      sub: 'Журнал регистрации результатов контроля технического состояния ТС: кто, когда и с каким результатом выпустил машину.',
    },
    profile: {
      tab: 'profile',
      crumb: 'Профиль',
      h1: 'Профиль',
      sub: 'Почта для восстановления PIN и настройки входа в кабинет.',
    },
  },
};

function staffCabinetFirmName() {
  try {
    const sp = typeof findSpaceById === 'function' ? findSpaceById(staffCabinetSpaceId()) : null;
    return sp && sp.name ? String(sp.name) : '';
  } catch (_) {
    return '';
  }
}

function staffCabinetSetChrome(kind, view) {
  const map = STAFF_CABINET_VIEWS[kind] || {};
  const cfg = map[view] || map[Object.keys(map)[0]] || {};
  const firm = staffCabinetFirmName();
  const $el = (id) => document.getElementById(id);
  const f1 = $el('staff-' + kind + '-firm');
  if (f1 && firm) f1.textContent = firm;
  const f2 = $el('staff-' + kind + '-firm2');
  if (f2) f2.textContent = firm || 'АРМАДА';
  const crumb = $el('staff-' + kind + '-crumb');
  if (crumb && cfg.crumb) crumb.textContent = cfg.crumb;
  const h1 = $el('staff-' + kind + '-h1');
  if (h1 && cfg.h1) h1.textContent = cfg.h1;
  const sub = $el('staff-' + kind + '-sub');
  if (sub && cfg.sub) sub.textContent = cfg.sub;
  const tabsSel = kind === 'medical' ? '[data-staff-med-tab]' : '[data-staff-mech-tab]';
  document.querySelectorAll(tabsSel).forEach((b) => {
    const key = kind === 'medical' ? b.dataset.staffMedTab : b.dataset.staffMechTab;
    b.classList.toggle('on', key === cfg.tab);
  });
  const prof = $el('staff-' + kind + '-profile');
  if (prof) prof.classList.toggle('on', view === 'profile');
}

function staffCabinetKpiItems(kind, view) {
  const sid = staffCabinetSpaceId();
  if (kind === 'medical' && view === 'med-journal') {
    let rows = [];
    try { rows = typeof medicalJournalDataRows === 'function' ? medicalJournalDataRows(sid) : []; } catch (_) { rows = []; }
    const admitted = rows.filter((r) => {
      const t = String((r && r.result) || '').toLowerCase();
      return t.includes('допущен') && !t.includes('не допущен');
    }).length;
    const denied = rows.filter((r) => String((r && r.result) || '').toLowerCase().includes('не допущен')).length;
    const remote = rows.filter((r) => r && r.remote).length;
    return [['Записей в журнале', rows.length, ''], ['Допущены', admitted, 'ok'], ['Не допущены', denied, 'bad'], ['Дистанционно', remote, '']];
  }
  if (kind === 'mechanic' && view === 'tech-journal') {
    let rows = [];
    try { rows = typeof techControlJournalDataRows === 'function' ? techControlJournalDataRows(sid) : []; } catch (_) { rows = []; }
    const passed = rows.filter((r) => r && r.passed).length;
    const remarks = rows.filter((r) => r && r.remarks).length;
    return [['Записей в журнале', rows.length, ''], ['Пройдены', passed, 'ok'], ['Не пройдены', rows.length - passed, 'bad'], ['С замечаниями', remarks, '']];
  }
  const shifts = staffOpenShiftsInSpace();
  if (kind === 'medical') {
    const ok = shifts.filter((s) => typeof shiftPreTripMedicalOk === 'function' && shiftPreTripMedicalOk(s)).length;
    const bad = shifts.filter((s) => s && s.preTripMedical && s.preTripMedical.result === 'not_admitted').length;
    return [['Открытые смены', shifts.length, ''], ['Ждут медосмотра', Math.max(0, shifts.length - ok - bad), 'warn'], ['Допущены к рейсу', ok, 'ok'], ['Не допущены', bad, 'bad']];
  }
  const eto = shifts.filter((s) => typeof isEtoDone === 'function' && isEtoDone(s)).length;
  const techRequired = (s) => (typeof shiftModuleOn !== 'function' ? true : shiftModuleOn(s, 'mechanic'));
  const released = shifts.filter((s) => (typeof shiftLineAdmitted === 'function'
    ? shiftLineAdmitted(s)
    : (typeof shiftPreTripTechOk === 'function' && shiftPreTripTechOk(s)))).length;
  const waitTech = shifts.filter((s) => (typeof isEtoDone !== 'function' || isEtoDone(s))
    && techRequired(s) && !(typeof shiftPreTripTechOk === 'function' && shiftPreTripTechOk(s))).length;
  return [['Открытые смены', shifts.length, ''], ['ЕТО пройдено', eto, 'ok'], ['Ждут техконтроля', waitTech, 'warn'], ['Выпуск разрешён', released, 'ok']];
}

function staffCabinetRenderKpi(kind, view) {
  const host = document.getElementById('staff-' + kind + '-kpi');
  if (!host) return;
  if (!view || view === 'profile') {
    host.hidden = true;
    host.innerHTML = '';
    return;
  }
  let items = [];
  try { items = staffCabinetKpiItems(kind, view) || []; } catch (_) { items = []; }
  host.hidden = !items.length;
  host.innerHTML = items.map(([label, val, tone]) =>
    `<div class="staff-kpi-card"><span class="staff-kpi-k">${_se(label)}</span><b class="staff-kpi-v${tone ? ' ' + tone : ''}">${_se(val)}</b></div>`).join('');
}


/* --- Первый рендер staff-кабинетов после входа: state приходит позже (D2-подобный баг) ---
 * После логина routeAdminAfterLogin() сразу шлёт admin:opened:* — state.shifts в этот момент ещё пуст,
 * поэтому KPI и список смен показывали 0 до F5. Когда синхронизация приносит state (super-scope pull,
 * обычный sync:pulled:admin, minor-merge), перерисовываем видимый staff-экран. Профиль и открытые
 * модалки не трогаем; для прочих путей загрузки — bounded-ретраи по изменению dataEpoch/смен. */
let _staffRefreshTimer = null;
let _staffRenderedSnap = '';

function staffCabinetVisibleKind() {
  const mech = document.getElementById('staff-mechanic');
  if (mech && mech.classList && mech.classList.contains('show')) return 'mechanic';
  const med = document.getElementById('staff-medical');
  if (med && med.classList && med.classList.contains('show')) return 'medical';
  return '';
}
function staffCabinetOnProfile(kind) {
  const p = document.getElementById('staff-' + kind + '-profile');
  return !!(p && p.classList && p.classList.contains('on'));
}
function staffCabinetModalOpen() {
  const ids = ['staff-medical-mark-overlay', 'shift-tech-review-overlay'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && !el.hidden) return true;
  }
  return false;
}
function staffCabinetStateSnap() {
  let e = 0;
  let n = 0;
  try {
    e = Number(state && state.dataEpoch) || 0;
    n = ((state && state.shifts) || []).length;
  } catch (_) {}
  return e + ':' + n;
}
function refreshStaffCabinetAfterSync() {
  const kind = staffCabinetVisibleKind();
  if (!kind) return false;
  if (staffCabinetOnProfile(kind)) {
    /* Профиль открыт — не затираем форму; достаточно обновить фирму/крошку. */
    if (typeof staffCabinetSetChrome === 'function') staffCabinetSetChrome(kind, 'profile');
    return true;
  }
  if (staffCabinetModalOpen()) return false;
  if (_staffRefreshTimer) clearTimeout(_staffRefreshTimer);
  _staffRefreshTimer = setTimeout(() => {
    _staffRefreshTimer = null;
    const k = staffCabinetVisibleKind();
    if (!k || staffCabinetOnProfile(k) || staffCabinetModalOpen()) return;
    _staffRenderedSnap = staffCabinetStateSnap();
    if (k === 'mechanic') {
      if (typeof renderStaffMechanic === 'function') renderStaffMechanic();
    } else if (k === 'medical') {
      if (typeof renderStaffMedical === 'function') renderStaffMedical();
    }
  }, 60);
  return true;
}
function scheduleStaffCabinetFirstRenderRetry() {
  _staffRenderedSnap = staffCabinetStateSnap();
  [500, 1200, 2500, 4500, 7000].forEach((ms) => {
    setTimeout(() => {
      if (!staffCabinetVisibleKind()) return;
      if (staffCabinetStateSnap() !== _staffRenderedSnap) refreshStaffCabinetAfterSync();
    }, ms);
  });
}
if (typeof armadaCoreOn === 'function') {
  armadaCoreOn('sync:pulled:admin', () => { refreshStaffCabinetAfterSync(); });
}

function wireStaffCabinetUi() {
  document.querySelectorAll('[data-staff-mech-tab]').forEach((b) => {
    b.onclick = () => {
      staffMechanicTab = b.dataset.staffMechTab || 'eto';
      document.querySelectorAll('[data-staff-mech-tab]').forEach((x) => x.classList.toggle('on', x === b));
      const p = $('staff-mechanic-profile');
      if (p) p.classList.remove('on');
      renderStaffMechanic();
    };
  });
  document.querySelectorAll('[data-staff-med-tab]').forEach((b) => {
    b.onclick = () => {
      staffMedicalTab = b.dataset.staffMedTab || 'shifts';
      document.querySelectorAll('[data-staff-med-tab]').forEach((x) => x.classList.toggle('on', x === b));
      const p = $('staff-medical-profile');
      if (p) p.classList.remove('on');
      renderStaffMedical();
    };
  });
  const loM = $('staff-mechanic-logout');
  if (loM && typeof logoutAdmin === 'function') {
    loM.onclick = async () => {
      if (typeof armadaClearLocalOrdersCache === 'function') armadaClearLocalOrdersCache('admin-logout');
      await logoutAdmin();
    };
  }
  const loMed = $('staff-medical-logout');
  if (loMed && typeof logoutAdmin === 'function') {
    loMed.onclick = async () => {
      if (typeof armadaClearLocalOrdersCache === 'function') armadaClearLocalOrdersCache('admin-logout');
      await logoutAdmin();
    };
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wireStaffCabinetUi);
} else {
  wireStaffCabinetUi();
}
