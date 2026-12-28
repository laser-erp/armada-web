/* №12 «Забыли PIN?»: блок «Почта для восстановления PIN» в профиле (логист; заказчик — тот же блок).
   Почта сохраняется на сервере только после перехода по ссылке из письма (решение Евгения №14). */
function recoveryEmailBlockHtml() {
  return `<section class="adm-profile-section admin-profile-card" id="recovery-email-block">
      <h2 class="adm-profile-subtitle form-section-title">Почта для восстановления PIN</h2>
      <p class="cat-panel-hint" id="recovery-email-state">Загрузка…</p>
      <label for="recovery-email-input">Ваша почта</label>
      <input id="recovery-email-input" type="email" autocomplete="email" placeholder="name@example.ru" />
      <label for="recovery-email-pin">Ваш текущий PIN</label>
      <input id="recovery-email-pin" type="text" class="auth-pin-masked" inputmode="numeric" maxlength="8" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="••••" />
      <button type="button" class="secondary" id="recovery-email-send">Подтвердить почту</button>
      <p class="hint" id="recovery-email-msg" style="display:none"></p>
    </section>`;
}

const RECOVERY_EMAIL_ERR = {
  email_invalid: 'Проверьте адрес почты.',
  too_many_requests: 'Слишком много писем — попробуйте через час.',
  mail_not_configured: 'Отправка писем пока не включена.',
  mail_send_failed: 'Письмо не ушло — попробуйте позже.',
  pin_required: 'Введите текущий PIN.',
  invalid_pin: 'PIN неверный.',
  rate_limited: 'Много неверных PIN — попробуйте через 15 минут.',
  impersonation_forbidden: 'В режиме просмотра чужого кабинета почту не меняют.',
};

async function mountRecoveryEmailBlock(host) {
  if (!host || typeof fetchArmadaApi !== 'function' || typeof API_BASE === 'undefined' || !API_BASE) return;
  host.insertAdjacentHTML('beforeend', recoveryEmailBlockHtml());
  const st = host.querySelector('#recovery-email-state');
  const inp = host.querySelector('#recovery-email-input');
  const btn = host.querySelector('#recovery-email-send');
  const msg = host.querySelector('#recovery-email-msg');
  const say = (t, bad) => { msg.textContent = t; msg.style.display = t ? '' : 'none'; msg.style.color = bad ? '#dc2626' : ''; };
  try {
    if (typeof ensureArmadaApiToken === 'function') await ensureArmadaApiToken({});
    const res = await fetchArmadaApi('/auth/recovery-email', { headers: armadaApiJsonHeaders() }, 12000);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { st.textContent = 'Не удалось загрузить (' + (d.error || res.status) + ').'; return; }
    st.textContent = d.email
      ? `Подтверждена: ${d.email}. Если забудете PIN — «Забыли PIN?» на входе, ссылка придёт сюда.`
      : 'Не указана. Укажите свою почту — если забудете PIN, придёт ссылка на новый.';
    if (d.email) { inp.value = d.email; btn.textContent = 'Сменить почту'; }
  } catch (e) {
    st.textContent = 'Не удалось загрузить (нет связи).';
  }
  btn.onclick = async () => {
    say('');
    btn.disabled = true;
    try {
      const res = await fetchArmadaApi('/auth/recovery-email', {
        method: 'POST',
        headers: armadaApiJsonHeaders(),
        body: JSON.stringify({ email: inp.value.trim(), pin: (host.querySelector('#recovery-email-pin').value || '').trim() }),
      }, 15000);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) say(RECOVERY_EMAIL_ERR[d.error] || ('Не получилось: ' + (d.error || res.status)), true);
      else { host.querySelector('#recovery-email-pin').value = ''; say('Письмо отправлено на ' + inp.value.trim() + '. Откройте его и нажмите «Подтвердить почту» (ссылка 30 минут).'); }
    } catch (e) {
      say('Нет связи — попробуйте ещё раз.', true);
    }
    btn.disabled = false;
  };
}
