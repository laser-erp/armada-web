/* Функции из order-public.js (refreshHeightLawWarn, applyPageMeta, readVehicleAt, parsePublicCargoWeightKg …) — перенесено без изменений, фаза 7.4. Грузится ДО order-public.js. */

function refreshHeightLawWarn() {
  var box = qs('order-height-law-warn');
  if (!box) return;
  var h = parseDimInput('order-cargo-h');
  if (!h) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  var vtype = selectedVtype && selectedVtype !== 'other' ? selectedVtype : '';
  var v = cargoRoadHeightViolation(vtype, h);
  if (!v) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  box.textContent = heightRoadWarningText(v);
  box.hidden = !box.textContent;
}

function applyPageMeta(params) {
  var portal = qs('order-portal-link');
  if (portal) {
    var q = new URLSearchParams();
    if (params.vtype) q.set('vtype', params.vtype);
    if (params.source) q.set('source', params.source);
    var qsStr = q.toString();
    portal.href = '/z/' + (qsStr ? '?' + qsStr : '');
  }
  document.title = params.vtype && params.vtype !== 'other'
    ? 'Заказать ' + vtypeLabel(normalizeVtype(params.vtype)) + ' — ООО «Армада»'
    : 'Заказать транспорт — ООО «Армада» · app.armada.sx';
}

function readVehicleAt() {
  var d = (qs('order-date') && qs('order-date').value || '').trim();
  var t = (qs('order-time') && qs('order-time').value || '').trim();
  if (!d) return '';
  return t ? d + 'T' + t : d;
}

function parsePublicCargoWeightKg(raw) {
  if (typeof armadaVehiclePodbor !== 'undefined' && armadaVehiclePodbor.parsePublicCargoWeightKg) {
    return armadaVehiclePodbor.parsePublicCargoWeightKg(raw);
  }
  var s = String(raw != null ? raw : '').trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  var n = parseFloat(s);
  if (!(n > 0) || isNaN(n)) return null;
  return Math.round(n * 1000);
}

function syncPublicUnloadPhoneFromLoad() {
  var same = qs('order-unload-phone-same');
  var loadEl = qs('order-loading-phone');
  var unloadEl = qs('order-unloading-phone');
  if (!unloadEl) return;
  if (same && same.checked) {
    if (loadEl) unloadEl.value = loadEl.value;
    unloadEl.readOnly = true;
  } else {
    unloadEl.readOnly = false;
  }
}

function readForm(params) {
  var cargoKg = parsePublicCargoWeightKg(qs('order-cargo-weight') && qs('order-cargo-weight').value);
  var loadPh = typeof formatPhone === 'function'
    ? formatPhone((qs('order-loading-phone') && qs('order-loading-phone').value || '').trim())
    : (qs('order-loading-phone') && qs('order-loading-phone').value || '').trim();
  var unloadPh = typeof formatPhone === 'function'
    ? formatPhone((qs('order-unloading-phone') && qs('order-unloading-phone').value || '').trim())
    : (qs('order-unloading-phone') && qs('order-unloading-phone').value || '').trim();
  return {
    kind: 'transport',
    company: (qs('order-company') && qs('order-company').value || '').trim(),
    phone: (qs('order-phone') && qs('order-phone').value || '').trim(),
    contactName: (qs('order-name') && qs('order-name').value || '').trim(),
    loadingContactPhone: loadPh,
    unloadingContactPhone: unloadPh,
    loadAddress: (qs('order-address') && qs('order-address').value || '').trim(),
    unloadAddress: (qs('order-unload') && qs('order-unload').value || '').trim(),
    vehicleAt: readVehicleAt(),
    comment: (qs('order-comment') && qs('order-comment').value || '').trim(),
    vehicleTypeId: selectedVtype === 'other' ? '' : selectedVtype,
    vtype: selectedVtype === 'other' ? '' : selectedVtype,
    cargoWeightKg: cargoKg > 0 ? cargoKg : null,
    reqLengthM: parseDimInput('order-cargo-l'),
    reqWidthM: parseDimInput('order-cargo-w'),
    reqHeightM: parseDimInput('order-cargo-h'),
    source: params.source,
    carrierHint: 'ООО «Армада»'
  };
}

function isRentalOnlyVtype() {
  return selectedVtype === 'shalanda' || selectedVtype === 'manipulator';
}

function normalizePhoneDigits(raw) {
  var d = String(raw || '').replace(/\D/g, '');
  if (d.length === 11 && (d[0] === '8' || d[0] === '7')) d = d.slice(1);
  return d.length === 10 ? d : '';
}

function publicOrderUserError(err) {
  var raw = (err && err.message) ? String(err.message) : String(err || '');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return OFFLINE_MSG;
  if (/load \/store|appendCustomerPortalLead|initCloudSync|Не удалось загрузить|Failed to fetch|NetworkError|network|ERR_|Нет связи с сервером|не сохранена/i.test(raw)) {
    return OFFLINE_MSG;
  }
  if (/Не удалось сохранить на сервер/i.test(raw)) return OFFLINE_MSG;
  if (typeof armadaUserFacingError === 'function') {
    var ru = armadaUserFacingError(raw);
    if (ru) return ru;
  }
  return 'Не удалось отправить заявку. Проверьте интернет и нажмите «Отправить заявку» ещё раз.';
}

function markFieldError(id, msg) {
  var el = qs(id);
  if (!el) return;
  el.setCustomValidity(msg || 'Заполните поле');
  el.classList.add('order-field-invalid');
}

function clearFieldErrors() {
  if (!form) return;
  form.querySelectorAll('.order-field-invalid').forEach(function (el) {
    el.classList.remove('order-field-invalid');
    el.setCustomValidity('');
  });
}

function wireOrderFieldMessages() {
  if (!form) return;
  var fieldIds = [
    'order-company', 'order-phone', 'order-name', 'order-address', 'order-unload',
    'order-date', 'order-time', 'order-cargo-weight', 'order-comment'
  ];
  fieldIds.forEach(function (id) {
    var el = qs(id);
    if (!el) return;
    el.addEventListener('input', function () {
      el.setCustomValidity('');
      el.classList.remove('order-field-invalid');
    });
  });
  var phoneEl = qs('order-phone');
  if (phoneEl) {
    phoneEl.addEventListener('blur', function () {
      var v = (phoneEl.value || '').trim();
      if (!v) return;
      if (!normalizePhoneDigits(v)) {
        markFieldError('order-phone', 'Укажите телефон: 10 цифр, например +7 999 000-00-00');
        showStatus('Укажите телефон: 10 цифр, например +7 999 000-00-00', false);
      }
    });
  }
  var agree = qs('order-legal-agree');
  if (agree) {
    agree.addEventListener('change', function () { agree.setCustomValidity(''); });
  }
}

function orderVehicleAtIso(data) {
  var d = (qs('order-date') && qs('order-date').value || '').trim();
  var t = (qs('order-time') && qs('order-time').value || '').trim();
  if (!d || !t) return null;
  return d + 'T' + t + ':00';
}

function orderVehicleAtPastError() {
  var iso = orderVehicleAtIso();
  if (!iso) return '';
  if (typeof validateVehicleAtNotPast === 'function') {
    var chk = validateVehicleAtNotPast(iso);
    return chk.ok ? '' : chk.msg;
  }
  var dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Некорректные дата или время подачи';
  if (dt.getTime() < Date.now() - 60000) return 'Дата и время подачи не могут быть в прошлом';
  return '';
}

function orderCargoWeightError() {
  if (isRentalOnlyVtype()) return '';
  var raw = String((qs('order-cargo-weight') && qs('order-cargo-weight').value) || '').trim();
  if (!raw) return 'Укажите вес груза (кг)';
  if (/[^\d,.\s-]/.test(raw)) return 'Вес груза: укажите число, не буквы';
  var n = +raw.replace(',', '.');
  if (Number.isNaN(n)) return 'Вес груза: укажите число';
  if (n === 0) return 'Вес груза не может быть 0';
  if (n < 0) return 'Вес груза не может быть отрицательным';
  if (!(n > 0)) return 'Укажите вес груза (кг)';
  return '';
}
