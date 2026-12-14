/* Функции из order-public.js (validate, resetForm, submitOrder, showGuestTrackStatus) — перенесено без изменений, фаза 7.4. Грузится ДО order-public.js. */

function validate(data) {
  clearFieldErrors();
  var errors = [];
  function add(id, msg) {
    errors.push(msg);
    markFieldError(id, msg);
  }
  if (!selectedVtype) errors.push('Выберите тип транспорта');
  if (!data.company) add('order-company', 'Укажите компанию или ФИО');
  if (!normalizePhoneDigits(data.phone)) add('order-phone', 'Укажите телефон: 10 цифр, например +7 999 000-00-00');
  if (!data.contactName) add('order-name', 'Укажите контактное лицо');
  if (!data.loadAddress) add('order-address', isRentalOnlyVtype() ? 'Укажите адрес подачи' : 'Укажите адрес загрузки');
  if (!isRentalOnlyVtype() && !data.unloadAddress) add('order-unload', 'Укажите адрес выгрузки');
  var d = (qs('order-date') && qs('order-date').value || '').trim();
  var t = (qs('order-time') && qs('order-time').value || '').trim();
  if (!d) add('order-date', 'Укажите дату подачи');
  if (!t) add('order-time', 'Укажите время подачи (выберите из списка)');
  var pastErr = orderVehicleAtPastError();
  if (pastErr) {
    if (d) markFieldError('order-date', pastErr);
    if (t) markFieldError('order-time', pastErr);
    errors.push(pastErr);
  }
  if (!data.comment) add('order-comment', 'Опишите груз или особенности (комментарий)');
  if (!isRentalOnlyVtype()) {
    var wCheck = typeof armadaVehiclePodbor !== 'undefined' && armadaVehiclePodbor.validateOrderCargoWeight
      ? armadaVehiclePodbor.validateOrderCargoWeight({ cargoWeightKg: data.cargoWeightKg })
      : { ok: !orderCargoWeightError(), errors: [orderCargoWeightError()] };
    if (!wCheck.ok) add('order-cargo-weight', wCheck.errors[0] || orderCargoWeightError() || 'Укажите вес груза');
  }
  var dimCheck = typeof armadaVehiclePodbor !== 'undefined' && armadaVehiclePodbor.validateOrderCargoDimsValues
    ? armadaVehiclePodbor.validateOrderCargoDimsValues(data)
    : { ok: !!(data.reqLengthM > 0 && data.reqWidthM > 0 && data.reqHeightM > 0), errors: ['Укажите длину, ширину и высоту груза (м)'] };
  if (!dimCheck.ok) {
    dimCheck.errors.forEach(function (msg) { errors.push(msg); });
    ['order-cargo-l', 'order-cargo-w', 'order-cargo-h'].forEach(function (id) { markFieldError(id, dimCheck.errors[0] || ''); });
  }
  if (!data.loadingContactPhone) add('order-loading-phone', 'Укажите телефон на погрузке');
  if (!data.unloadingContactPhone) add('order-unloading-phone', 'Укажите телефон на выгрузке');
  var agree = qs('order-legal-agree');
  if (!agree || !agree.checked) errors.push('Подтвердите условия заявки на транспорт (галочка ниже)');
  if (errors.length) {
    showStatus(errors.join(' · '), false);
    var firstBad = form && form.querySelector('.order-field-invalid');
    if (firstBad && firstBad.focus) firstBad.focus();
    return errors[0];
  }
  return '';
}

function resetForm() {
  if (form) {
    form.hidden = false;
    form.reset();
  }
  clearFieldErrors();
  var okBox = qs('order-success');
  if (okBox) okBox.hidden = true;
  showStatus('', null);
  var params = readQuery();
  paintVtypes(normalizeVtype(params.vtype));
}

async function submitOrder(ev) {
  if (ev) ev.preventDefault();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    showStatus(OFFLINE_MSG, false);
    return;
  }
  var params = readQuery();
  var data = readForm(params);
  var err = validate(data);
  if (err) return;
  var btn = qs('order-submit');
  if (btn) btn.disabled = true;
  showStatus('Отправляем заявку…', null);
  try {
    await ensureStoreForSubmit();
    if (typeof appendCustomerPortalLead !== 'function') throw new Error('Не удалось загрузить модуль заявки');
    var res = await appendCustomerPortalLead(data, { rollbackOnPersistFail: true });
    if (!res || !res.ok) {
      throw new Error((res && res.error) || OFFLINE_MSG);
    }
    if (res.duplicate && !res.orderId) {
      throw new Error('Похожая заявка уже отправлена — дождитесь звонка диспетчера или позвоните нам');
    }
    if (!res.duplicate && !res.orderId) {
      throw new Error('Заявка не попала в диспетчерскую (нет ООО «Армада» в базе)');
    }
    if (form) form.hidden = true;
    var okBox = qs('order-success');
    if (okBox) {
      okBox.hidden = false;
      var lead = okBox.querySelector('[data-order-num]');
      if (lead) {
        lead.textContent = res.orderNumber
          ? ('Заявка принята. Номер заявки №' + res.orderNumber + '. Диспетчер свяжется с вами в рабочее время.')
          : 'Заявка принята. Диспетчер свяжется с вами в рабочее время.';
        lead.hidden = false;
      }
      var trackEl = okBox.querySelector('[data-order-track]');
      if (trackEl && res.guestTrackCode && res.orderNumber) {
        var trackUrl = publicTrackPageUrl(res.orderNumber, res.guestTrackCode);
        trackEl.innerHTML = 'Код для отслеживания: <strong>' + res.guestTrackCode + '</strong>. Сохраните ссылку: <a href="' + trackUrl + '">' + trackUrl + '</a>';
        trackEl.hidden = false;
      }
    }
    showStatus('', null);
  } catch (e) {
    console.warn('public transport order', e);
    showStatus(publicOrderUserError(e), false);
    var okBox = qs('order-success');
    if (okBox) okBox.hidden = true;
    if (form) form.hidden = false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function showGuestTrackStatus(params) {
  var n = params.trackNumber;
  var code = params.trackCode;
  if (!n || !code) {
    if (form) form.hidden = true;
    var okBox = qs('order-success');
    if (okBox) okBox.hidden = false;
    var lead = okBox && okBox.querySelector('[data-order-num]');
    if (lead) {
      lead.textContent = 'Заявка не найдена. Укажите номер и код из SMS или письма.';
      lead.hidden = false;
    }
    showStatus('', null);
    return;
  }
  if (form) form.hidden = true;
  var okBox = qs('order-success');
  if (okBox) okBox.hidden = false;
  var lead = okBox && okBox.querySelector('[data-order-num]');
  if (lead) {
    lead.textContent = 'Заявка №' + n + ' — загружаем статус…';
    lead.hidden = false;
  }
  try {
    var url = publicApiBase() + '/public/transport-orders/status?n=' + encodeURIComponent(n) + '&code=' + encodeURIComponent(code);
    var res = await fetch(url, { headers: { Accept: 'application/json' } });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error(data.error || 'not_found');
    var statusLine = 'Заявка №' + data.sequentialNumber + ' — статус: ' + (data.status || '—');
    if (data.driverName || data.vehiclePlate) {
      var parts = [];
      if (data.driverName) parts.push(data.driverName);
      if (data.vehiclePlate) parts.push(data.vehiclePlate);
      statusLine += ' · ' + parts.join(' · ');
    }
    if (lead) lead.textContent = statusLine;
    var trackEl = okBox && okBox.querySelector('[data-order-track]');
    if (trackEl) {
      if (data.status === 'У диспетчера' || data.status === 'На бирже') {
        trackEl.textContent = 'Обновите страницу позже, чтобы увидеть назначение водителя.';
      } else {
        trackEl.textContent = 'Статус обновлён. При изменениях обновите страницу.';
      }
      trackEl.hidden = false;
    }
  } catch (e) {
    if (lead) lead.textContent = 'Заявка не найдена. Проверьте номер и код из SMS или письма.';
    showStatus('', null);
  }
}
