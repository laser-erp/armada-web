/* Функции из shift-eto-review.js (shiftEtoDefectKeys, shiftEtoDefectLabel, shiftEtoDefectFixesMap, shiftEtoOpenDefects …) — перенесено без изменений, фаза 7.4. Грузится ДО shift-eto-review.js. */

function shiftEtoDefectKeys(shift) {
  const out = [];
  const L = (shift && shift.light) || {};
  Object.keys(ETO_LIGHT_LABELS).forEach((k) => {
    if (L[k] === 'Нет') out.push('light.' + k);
  });
  return out;
}

function shiftEtoDefectLabel(defectKey) {
  if (!defectKey) return 'Неисправность';
  if (defectKey.indexOf('light.') === 0) {
    const k = defectKey.slice(6);
    return ETO_LIGHT_LABELS[k] || k;
  }
  return defectKey;
}

function shiftEtoDefectFixesMap(shift) {
  const raw = (shift && shift.etoDefectFixes) || {};
  if (Array.isArray(raw)) {
    const m = {};
    raw.forEach((x) => {
      if (x && x.id) m[x.id] = x;
    });
    return m;
  }
  return typeof raw === 'object' ? raw : {};
}

function shiftEtoOpenDefects(shift) {
  const keys = shiftEtoDefectKeys(shift);
  const fixes = shiftEtoDefectFixesMap(shift);
  return keys.filter((id) => !fixes[id] || !fixes[id].fixedAt).map((id) => ({
    id,
    label: shiftEtoDefectLabel(id),
  }));
}

function shiftEtoDefectsAllFixed(shift) {
  return shiftEtoOpenDefects(shift).length === 0;
}

function shiftEtoSnapshot(shift) {
  if (!shift) return null;
  const L = shift.light || {};
  return {
    vehiclePlate: shift.vehiclePlate || '',
    odometer: shift.odometer != null ? +shift.odometer : null,
    fuelLiters: shift.fuelLiters != null ? +shift.fuelLiters : null,
    gur: shift.gur || shift.powerSteeringLevel || '',
    coolant: shift.coolant || shift.coolantLevel || '',
    oil: shift.oil || shift.engineOilLevel || '',
    light: { lowBeam: L.lowBeam || '', brake: L.brake || '', turn: L.turn || '' },
    completedAt: shift.completedAt || null,
    driverName: shift.driverName || '',
  };
}

function applyEtoDefectFixed(shift, defectId, byUser) {
  if (!shift || !defectId) return shift;
  const fixes = { ...shiftEtoDefectFixesMap(shift) };
  fixes[defectId] = {
    id: defectId,
    label: shiftEtoDefectLabel(defectId),
    fixedAt: new Date().toISOString(),
    fixedBy: shiftComplianceMarkedBy(byUser),
  };
  shift.etoDefectFixes = fixes;
  return shift;
}

function shiftEtoSummaryRowsHtml(shift) {
  const snap = shiftEtoSnapshot(shift);
  if (!snap) return '<p class="hint">Нет данных ЕТО</p>';
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  const lightRows = Object.keys(ETO_LIGHT_LABELS).map((k) => {
    const v = snap.light[k];
    const cls = v === 'Да' ? 'ok' : (v === 'Нет' ? 'bad' : 'wait');
    const txt = v === 'Да' ? 'исправно' : (v === 'Нет' ? 'не исправно' : '—');
    return `<tr><td>${esc(ETO_LIGHT_LABELS[k])}</td><td class="eto-tech-${cls}">${esc(txt)}</td></tr>`;
  }).join('');
  return `<table class="eto-tech-review-table">
    <tr><th>Водитель</th><td>${esc(snap.driverName || '—')}</td></tr>
    <tr><th>ТС</th><td>${esc(snap.vehiclePlate || '—')}</td></tr>
    <tr><th>ЕТО завершено</th><td>${snap.completedAt ? esc(fmt(snap.completedAt)) : '—'}</td></tr>
    <tr><th>Одометр</th><td>${snap.odometer != null ? esc(String(snap.odometer)) + ' км' : '—'}</td></tr>
    <tr><th>Топливо</th><td>${snap.fuelLiters != null ? esc(String(snap.fuelLiters)) + ' л' : '—'}</td></tr>
    <tr><th>ГУР</th><td>${esc(snap.gur || '—')}</td></tr>
    <tr><th>ОЖ</th><td>${esc(snap.coolant || '—')}</td></tr>
    <tr><th>Масло ДВС</th><td>${esc(snap.oil || '—')}</td></tr>
    ${lightRows}
  </table>`;
}

function shiftEtoDefectsPanelHtml(shift) {
  const open = shiftEtoOpenDefects(shift);
  const fixes = shiftEtoDefectFixesMap(shift);
  const fixedList = Object.keys(fixes).filter((id) => fixes[id] && fixes[id].fixedAt);
  if (!open.length && !shiftEtoDefectKeys(shift).length) {
    return '<div class="eto-defects-empty"><b>Неисправностей не отмечено — выпуск можно разрешить.</b> Если есть замечания, опишите их ниже и нажмите «Не выпускать».</div>';
  }
  let html = '';
  if (open.length) {
    html += '<p class="hint warn-close">Пока есть неисправности без отметки «исправлено», выпуск на линию запрещён.</p><ul class="eto-defect-list">';
    open.forEach((d) => {
      html += `<li><span>${esc(d.label)}</span>
        <button type="button" class="secondary" data-eto-fix="${esc(d.id)}">Исправлено</button></li>`;
    });
    html += '</ul>';
  }
  if (fixedList.length) {
    const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
    html += '<ul class="eto-defect-fixed-list">';
    fixedList.forEach((id) => {
      const f = fixes[id];
      const who = f.fixedBy && f.fixedBy.name ? f.fixedBy.name : '—';
      html += `<li class="ok">${esc(shiftEtoDefectLabel(id))}: исправлено ${esc(fmt(f.fixedAt))}, ${esc(who)}</li>`;
    });
    html += '</ul>';
  }
  return html;
}

function canTechReleaseAllowedNow(shift) {
  if (!shift) return false;
  if (typeof isEtoDone === 'function' && !isEtoDone(shift)) return false;
  return shiftEtoDefectsAllFixed(shift);
}

function ensureShiftTechReviewOverlay() {
  let el = document.getElementById('shift-tech-review-overlay');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'shift-tech-review-overlay';
  el.className = 'shift-tech-review-overlay staff-modal-overlay';
  el.hidden = true;
  el.innerHTML = `<div class="shift-tech-review-modal staff-modal" role="dialog" aria-modal="true" aria-labelledby="shift-tech-review-title">
    <header class="shift-tech-review-head staff-modal-head">
      <span class="staff-modal-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></span>
      <div class="staff-modal-headtext">
        <h2 id="shift-tech-review-title">Техконтроль · проверка ЕТО</h2>
        <p>Проверьте результаты ЕТО водителя и примите решение о выпуске на линию</p>
      </div>
      <button type="button" class="staff-modal-close" id="shift-tech-review-close" aria-label="Закрыть">×</button>
    </header>
    <div id="shift-tech-review-body" class="shift-tech-review-body staff-modal-body"></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('#shift-tech-review-close').onclick = () => { el.hidden = true; };
  el.addEventListener('click', (ev) => {
    if (ev.target === el) el.hidden = true;
  });
  return el;
}

function shiftTechReviewInitials(name) {
  const p = String(name || '').trim().split(/\s+/).filter(Boolean);
  const v = ((p[0] || '?')[0] || '') + ((p[1] || '')[0] || '');
  return v ? v.toUpperCase() : '—';
}

function shiftTechReviewBodyHtml(shift) {
  const ownerWarn = (typeof userCanMarkShiftTechAsOwnerDriver === 'function' && userCanMarkShiftTechAsOwnerDriver())
    ? shiftComplianceOwnerWarningHtml()
    : '';
  const t = shift.preTripTech || {};
  const odo = shift.odometer != null ? String(shift.odometer) : '';
  const canRelease = canTechReleaseAllowedNow(shift);
  const denyDisabled = !shift || (typeof isEtoDone === 'function' && !isEtoDone(shift));
  const fmt = typeof dateTime === 'function' ? dateTime : (x) => String(x || '—');
  const escFn = (x) => (typeof esc === 'function' ? esc(String(x == null ? '' : x)) : String(x == null ? '' : x));
  const etoOk = typeof isEtoDone === 'function' ? isEtoDone(shift) : true;
  const medOk = typeof shiftPreTripMedicalOk === 'function' ? shiftPreTripMedicalOk(shift) : true;
  const techOk = typeof shiftPreTripTechOk === 'function' ? shiftPreTripTechOk(shift) : false;
  const openDefects = typeof shiftEtoOpenDefects === 'function' ? shiftEtoOpenDefects(shift).length : 0;
  const stCls = techOk ? 'ok' : (t.releaseAllowed === false ? 'bad' : (openDefects ? 'bad' : 'wait'));
  const stLabel = techOk ? 'Выпуск разрешён' : (t.releaseAllowed === false ? 'Не выпускать' : (openDefects ? 'Есть неисправности' : 'Ждёт техконтроля'));
  const avaCls = techOk ? 'ok' : (t.releaseAllowed === false || openDefects ? 'bad' : 'wait');
  const shiftMeta = [
    'Смена с ' + fmt(shift.startedAt),
    etoOk ? ('ЕТО завершён' + (shift.completedAt ? ' ' + fmt(shift.completedAt) : '')) : 'ЕТО не завершён',
    medOk ? 'медосмотр допущен' : 'медосмотр не отмечен',
  ].join(' · ');
  const plate = shift.vehiclePlate ? `<span class="staff-plate">${escFn(shift.vehiclePlate)}</span>` : '';
  const denyReason = String(t.denyReason || '');
  const odometerHint = odo ? `Одометр на стоянке — ${escFn(odo)} км` : '';
  return `${ownerWarn}
    <div class="staff-modal-shift">
      <span class="staff-modal-ava ${avaCls}" aria-hidden="true">${escFn(shiftTechReviewInitials(shift.driverName || 'Водитель'))}</span>
      <div class="staff-modal-shift-main">
        <div class="staff-modal-shift-name"><b>${escFn(shift.driverName || 'Водитель')}</b>${plate}</div>
        <div class="staff-modal-shift-meta">${escFn(shiftMeta)}</div>
      </div>
      <span class="staff-chip ${stCls}">${escFn(stLabel)}</span>
    </div>
    <div class="staff-modal-cap"><span>Результаты ЕТО</span><span class="staff-modal-when">${escFn(odometerHint)}</span></div>
    ${shiftEtoSummaryRowsHtml(shift)}
    <div class="staff-modal-cap"><span>Неисправности</span><span class="staff-modal-when">${openDefects ? 'Есть открытые — ' + openDefects : 'Не отмечены'}</span></div>
    ${shiftEtoDefectsPanelHtml(shift)}
    <div class="staff-modal-cap"><span>Решение по выпуску</span><span class="staff-modal-when">${escFn(fmt(new Date().toISOString()))}</span></div>
    <div class="shift-tech-review-form">
      <label class="staff-fld" for="shift-tech-resp"><span>Ответственный (ФИО) <i class="req">*</i></span><input type="text" id="shift-tech-resp" autocomplete="name" value="${escFn(t.responsibleName || '')}" placeholder="Петров Алексей Викторович" /></label>
      <label class="staff-fld" for="shift-tech-odo"><span>Одометр при выпуске (км) <i class="req">*</i></span><input type="text" id="shift-tech-odo" inputmode="numeric" value="${escFn(t.odometer != null ? String(t.odometer) : odo)}" placeholder="279 030" /></label>
    </div>
    <label class="staff-fld" for="shift-tech-deny-reason"><span>Замечания / причина запрета выпуска</span><textarea id="shift-tech-deny-reason" rows="2" placeholder="Например: не горит левый стоп-сигнал. Заполните, если выпуск запрещён.">${escFn(denyReason)}</textarea></label>
    <p class="staff-modal-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>Выпуск ставит ответственный за техконтроль, не водитель. Водитель увидит разрешение в приложении.</p>
    <div class="shift-tech-review-actions">
      <button type="button" class="staff-btn outline danger" id="shift-tech-deny" ${denyDisabled ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>Не выпускать</button>
      <button type="button" class="staff-btn primary ok" id="shift-tech-allow" ${canRelease ? '' : 'disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>Выпуск разрешён</button>
    </div>
    ${!canRelease && openDefects ? '<p class="hint warn-close">Сначала отметьте устранение всех неисправностей.</p>' : ''}
    ${typeof isEtoDone === 'function' && !isEtoDone(shift) ? '<p class="hint warn-close">ЕТО ещё не завершено — техконтроль после осмотра водителя.</p>' : ''}`;
}
