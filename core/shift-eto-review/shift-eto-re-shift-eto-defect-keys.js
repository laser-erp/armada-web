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
    return '<p class="hint">По освещению неисправностей не отмечено.</p>';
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
  el.className = 'shift-tech-review-overlay';
  el.hidden = true;
  el.innerHTML = `<div class="shift-tech-review-modal" role="dialog" aria-modal="true" aria-labelledby="shift-tech-review-title">
    <header class="shift-tech-review-head">
      <h2 id="shift-tech-review-title">Техконтроль · проверка ЕТО</h2>
      <button type="button" class="secondary" id="shift-tech-review-close">Закрыть</button>
    </header>
    <div id="shift-tech-review-body" class="shift-tech-review-body"></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('#shift-tech-review-close').onclick = () => { el.hidden = true; };
  el.addEventListener('click', (ev) => {
    if (ev.target === el) el.hidden = true;
  });
  return el;
}

function shiftTechReviewBodyHtml(shift) {
  const ownerWarn = (typeof userCanMarkShiftTechAsOwnerDriver === 'function' && userCanMarkShiftTechAsOwnerDriver())
    ? shiftComplianceOwnerWarningHtml()
    : '';
  const t = shift.preTripTech || {};
  const odo = shift.odometer != null ? String(shift.odometer) : '';
  const canRelease = canTechReleaseAllowedNow(shift);
  const denyDisabled = !shift || (typeof isEtoDone === 'function' && !isEtoDone(shift));
  return `${ownerWarn}
    <p class="hint">Проверьте результаты ЕТО водителя. Выпуск ставит ответственный за техконтроль, не водитель.</p>
    ${shiftEtoSummaryRowsHtml(shift)}
    <h3 class="eto-tech-subtitle">Неисправности</h3>
    ${shiftEtoDefectsPanelHtml(shift)}
    <div class="shift-tech-review-form">
      <label>Ответственный (ФИО)<input type="text" id="shift-tech-resp" value="${esc(t.responsibleName || '')}" /></label>
      <label>Одометр при выпуске (км)<input type="text" id="shift-tech-odo" inputmode="numeric" value="${esc(t.odometer != null ? String(t.odometer) : odo)}" /></label>
    </div>
    <div class="shift-tech-review-actions">
      <button type="button" class="primary" id="shift-tech-allow" ${canRelease ? '' : 'disabled'}>Выпуск разрешён</button>
      <button type="button" class="secondary warn" id="shift-tech-deny" ${denyDisabled ? 'disabled' : ''}>Не выпускать</button>
    </div>
    ${!canRelease && shiftEtoOpenDefects(shift).length ? '<p class="hint warn-close">Сначала отметьте устранение всех неисправностей.</p>' : ''}
    ${typeof isEtoDone === 'function' && !isEtoDone(shift) ? '<p class="hint warn-close">ЕТО ещё не завершено — техконтроль после осмотра водителя.</p>' : ''}`;
}
