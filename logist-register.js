/* logist-register.html — саморегистрация логиста / ТК */
(function () {
  var API_BASE = '';
  try {
    API_BASE = String(window.ARMADA_API_BASE || '').replace(/\/$/, '');
  } catch (_) {}
  if (!API_BASE) {
    var host = location.hostname || '';
    if (host.indexOf('staging.') === 0) API_BASE = location.origin + '/armada-api';
    else if (host === 'app.armada.sx' || host === 'localhost' || host === '127.0.0.1') {
      API_BASE = location.origin + '/armada-api';
    }
  }

  var captchaState = { token: '', a: 0, b: 0 };

  function qs(id) {
    return document.getElementById(id);
  }

  function showStatus(text, ok) {
    var el = qs('logist-reg-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'logist-reg-status' + (ok ? ' is-ok' : ok === false ? ' is-err' : '');
    el.hidden = !text;
  }

  function applyTheme() {
    try {
      document.documentElement.setAttribute('data-armada-theme', 'light');
      if (typeof armadaApplyDefaultAppTheme === 'function') armadaApplyDefaultAppTheme();
    } catch (_) {}
  }

  function saveAdminSession(token, admin) {
    try {
      localStorage.setItem('armada_api_role_token_v1', token);
      if (admin && admin.id) {
        localStorage.setItem(
          'armada_admin_session_v1',
          JSON.stringify({
            id: admin.id,
            name: admin.name || '',
            isSuper: !!admin.isSuper,
            spaceId: admin.spaceId || null,
            at: new Date().toISOString(),
          })
        );
        localStorage.setItem('armada_self_signup_bootstrap_v1', JSON.stringify({ admin: admin }));
      }
    } catch (_) {}
  }

  async function loadCaptcha() {
    if (!API_BASE) return;
    try {
      var res = await fetch(API_BASE + '/auth/register-logist-cabinet/captcha', {
        headers: { Accept: 'application/json' },
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) return;
      captchaState.token = data.token || '';
      captchaState.a = data.a;
      captchaState.b = data.b;
      var lbl = qs('logist-reg-captcha-label');
      if (lbl) lbl.textContent = 'Проверка: сколько будет ' + data.a + ' + ' + data.b + '?';
    } catch (_) {}
  }

  async function lookupInn() {
    if (!API_BASE) {
      showStatus('Сервер недоступен. Заполните название вручную.', false);
      return;
    }
    var inn = (qs('logist-reg-inn') && qs('logist-reg-inn').value || '').replace(/\D/g, '');
    if (inn.length !== 10 && inn.length !== 12) {
      showStatus('Введите ИНН: 10 или 12 цифр', false);
      return;
    }
    var btn = qs('logist-reg-inn-btn');
    if (btn) btn.disabled = true;
    showStatus('Проверяем ИНН…', null);
    try {
      var res = await fetch(API_BASE + '/public/inn-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ inn: inn }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.status === 503 && data.error === 'lookup_not_configured') {
        showStatus('Автопроверка ИНН не настроена — введите название вручную', null);
        if (btn) btn.disabled = false;
        return;
      }
      if (!res.ok) {
        showStatus(data.message || 'По ИНН не найдено', false);
        if (btn) btn.disabled = false;
        return;
      }
      if (data.party && data.party.name) {
        var co = qs('logist-reg-company');
        if (co && !co.value.trim()) co.value = data.party.name;
        showStatus('Название подставлено по ИНН', true);
      } else showStatus('Данные не найдены', false);
    } catch (_) {
      showStatus('Ошибка сети при проверке ИНН', false);
    }
    if (btn) btn.disabled = false;
  }

  async function submit(ev) {
    if (ev) ev.preventDefault();
    if (!API_BASE) {
      showStatus('API недоступен. Попробуйте позже.', false);
      return;
    }
    var body = {
      inn: (qs('logist-reg-inn') && qs('logist-reg-inn').value || '').trim(),
      company: (qs('logist-reg-company') && qs('logist-reg-company').value || '').trim(),
      phone: (qs('logist-reg-phone') && qs('logist-reg-phone').value || '').trim(),
      pin: (qs('logist-reg-pin') && qs('logist-reg-pin').value || '').trim(),
      contactName: (qs('logist-reg-name') && qs('logist-reg-name').value || '').trim(),
      taxSystem: (qs('logist-reg-tax-system') && qs('logist-reg-tax-system').value || ''),
      taxRate: (qs('logist-reg-tax-rate') && qs('logist-reg-tax-rate').value || ''),
      vatPayer: (qs('logist-reg-vat') && qs('logist-reg-vat').value || 'none'),
      captchaToken: captchaState.token,
      captchaAnswer: (qs('logist-reg-captcha-answer') && qs('logist-reg-captcha-answer').value || '').trim(),
    };
    if (!body.company || !body.phone || body.pin.length < 4 || !body.taxSystem) {
      showStatus('Заполните компанию, телефон, PIN и систему налогообложения', false);
      return;
    }
    var btn = qs('logist-reg-submit');
    if (btn) btn.disabled = true;
    showStatus('Создаём кабинет…', null);
    try {
      var res = await fetch(API_BASE + '/auth/register-logist-cabinet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.status === 429) {
        showStatus('Слишком много попыток. Подождите 15 минут.', false);
        if (btn) btn.disabled = false;
        return;
      }
      if (res.status === 400 && data.error === 'captcha_invalid') {
        showStatus('Неверный ответ на проверку. Обновите страницу.', false);
        loadCaptcha();
        if (btn) btn.disabled = false;
        return;
      }
      if (!res.ok) {
        if (res.status === 409 && data.error === 'phone_taken') {
          showStatus('Этот телефон уже зарегистрирован. Войдите через /a/', false);
        } else if (
          res.status === 409 &&
          (data.error === 'inn_already_registered' || data.error === 'inn_taken')
        ) {
          showStatus(
            data.message ||
              'Компания с таким ИНН уже зарегистрирована. Войдите в свой кабинет или попросите доступ у её администратора',
            false
          );
        } else if (res.status === 409) showStatus(data.message || 'Регистрация невозможна', false);
        else showStatus(data.message || 'Не удалось зарегистрироваться', false);
        if (btn) btn.disabled = false;
        return;
      }
      if (data.token) {
        saveAdminSession(data.token, data.admin || null);
        try {
          sessionStorage.setItem('armada_admin_signup_pin_v1', body.pin);
        } catch (_) {}
      }
      var form = qs('logist-reg-form');
      var okBox = qs('logist-reg-success');
      if (form) form.hidden = true;
      if (okBox) okBox.hidden = false;
      showStatus('', null);
      setTimeout(function () {
        location.href = '/a/';
      }, 800);
    } catch (_) {
      showStatus('Ошибка сети', false);
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyTheme();
    loadCaptcha();
    var form = qs('logist-reg-form');
    if (form) form.addEventListener('submit', submit);
    var innBtn = qs('logist-reg-inn-btn');
    if (innBtn) innBtn.addEventListener('click', lookupInn);
  });
})();
