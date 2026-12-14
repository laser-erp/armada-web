/* №12 «Забыли PIN?»: страница по ссылке из письма (m=reset|confirm) и запрос ссылки (без параметров). */
(function () {
  var h = location.hostname;
  var API = h === 'localhost' || h === '127.0.0.1' ? 'http://127.0.0.1:8787' : location.origin + '/armada-api';
  var q = new URLSearchParams(location.search);
  var mode = q.get('m') || '';
  var token = q.get('t') || '';
  var $ = function (id) { return document.getElementById(id); };
  var ERR = {
    link_invalid_or_expired: 'Ссылка устарела или уже использована. Запросите новую.',
    email_invalid: 'Проверьте почту — адрес указан неверно.',
    too_many_requests: 'Слишком много писем. Попробуйте через час.',
    mail_not_configured: 'Отправка писем пока не включена. Обратитесь к руководителю кабинета или в поддержку.',
    pin_length: 'PIN — от 4 до 8 цифр.',
    pin_digits_only: 'PIN — только цифры.',
    account_not_found: 'Учётная запись не найдена. Обратитесь в поддержку.',
  };
  function status(t, ok) { var s = $('pr-status'); s.textContent = t; s.className = ok ? 'pr-ok' : 'pr-muted'; }
  function err(code) {
    var e = $('pr-error');
    e.textContent = code ? (ERR[code] || 'Не получилось (' + code + '). Попробуйте ещё раз.') : '';
    e.hidden = !code;
  }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .catch(function () { return { ok: false, d: { error: 'network' } }; });
  }
  function done(text) { status(text, true); $('pr-links').hidden = false; }

  if (mode === 'confirm' && token) {
    $('pr-title').textContent = 'Подтверждение почты';
    post('/auth/recovery-email-confirm', { token: token }).then(function (r) {
      if (r.ok) done('Почта ' + (r.d.email || '') + ' подтверждена. Теперь, если забудете PIN, нажмите «Забыли PIN?» на входе.');
      else { status(''); err(r.d.error || 'link_invalid_or_expired'); }
    });
    return;
  }
  if (mode === 'reset' && token) {
    post('/auth/pin-reset-check', { token: token }).then(function (r) {
      if (!r.ok) { status(''); err(r.d.error || 'link_invalid_or_expired'); showAsk(); return; }
      status(r.d.kind === 'customer' ? 'Новый PIN для портала заказчика.' : r.d.kind === 'owner' ? 'Новый PIN для кабинета частника.' : 'Новый PIN для входа логиста.');
      $('pr-set').hidden = false;
      $('pr-pin').focus();
    });
    $('pr-set').addEventListener('submit', function (ev) {
      ev.preventDefault();
      err('');
      var p1 = $('pr-pin').value.trim(), p2 = $('pr-pin2').value.trim();
      if (!/^\d{4,8}$/.test(p1)) { err('pin_length'); return; }
      if (p1 !== p2) { $('pr-error').textContent = 'PIN не совпадают.'; $('pr-error').hidden = false; return; }
      $('pr-set-btn').disabled = true;
      post('/auth/pin-reset-confirm', { token: token, newPin: p1 }).then(function (r) {
        $('pr-set-btn').disabled = false;
        if (!r.ok) { err(r.d.error || 'network'); return; }
        $('pr-set').hidden = true;
        done('PIN изменён. Войдите с новым PIN.');
        $('pr-links').innerHTML = r.d.kind === 'customer' ? '<a href="/z/">Войти в портал заказчика</a>' : r.d.kind === 'owner' ? '<a href="/o/">Войти в кабинет частника</a>' : '<a href="/a/">Войти</a>';
      });
    });
    return;
  }
  showAsk();
  function showAsk() {
    if (!mode) status('');
    $('pr-ask').hidden = false;
    $('pr-ask').addEventListener('submit', function (ev) {
      ev.preventDefault();
      err('');
      $('pr-ask-btn').disabled = true;
      post('/auth/pin-reset-request', { email: $('pr-email').value.trim() }).then(function (r) {
        $('pr-ask-btn').disabled = false;
        if (!r.ok) { err(r.d.error || 'network'); return; }
        $('pr-ask').hidden = true;
        done('Если эта почта подтверждена в профиле, письмо придёт в течение пары минут (проверьте «Спам»). Нет почты в профиле — обратитесь к руководителю кабинета или в поддержку.');
      });
    });
  }
})();
