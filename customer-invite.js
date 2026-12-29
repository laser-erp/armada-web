/* Регистрация заказчика по приглашению (customer-invite.html, /z/invite/TOKEN) */
(function () {
  const $ = (id) => document.getElementById(id);

  function parseInviteToken() {
    const q = new URLSearchParams(location.search || '');
    const fromQuery = (q.get('token') || '').trim();
    if (fromQuery) return fromQuery;
    const m = (location.pathname || '').match(/\/z\/invite\/([^/]+)/i);
    return m ? decodeURIComponent(m[1]).trim() : '';
  }

  function showFatal(msg) {
    const st = $('ci-status');
    const form = $('ci-form');
    if (st) {
      st.textContent = msg;
      st.className = 'err';
    }
    if (form) form.style.display = 'none';
  }

  function apiBase() {
    return typeof API_BASE !== 'undefined' && API_BASE ? API_BASE : '';
  }

  async function fetchPreview(token) {
    const base = apiBase();
    if (!base) throw new Error('no_api');
    const res = await fetch(`${base}/public/customer-invite/${encodeURIComponent(token)}`, {
      headers: { Accept: 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  const REGISTER_TIMEOUT_MS = 25000;

  async function submitRegister(token, body) {
    const base = apiBase();
    const url = `${base}/public/customer-invite/${encodeURIComponent(token)}/register`;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl
      ? setTimeout(() => {
          try {
            ctrl.abort();
          } catch (_) {}
        }, REGISTER_TIMEOUT_MS)
      : null;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl ? ctrl.signal : undefined,
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    } catch (e) {
      if (e && e.name === 'AbortError') {
        return { res: { ok: false, status: 408 }, data: { message: 'Сервер не ответил вовремя. Попробуйте ещё раз.' } };
      }
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function formatPhoneLocal(raw) {
    if (typeof formatPhone === 'function') return formatPhone(raw);
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length === 10) d = '7' + d;
    if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
    return d.length === 11 ? '+' + d : String(raw || '').trim();
  }

  async function boot() {
    const token = parseInviteToken();
    if (!token) {
      showFatal('В ссылке нет кода приглашения. Запросите новую ссылку у диспетчера.');
      return;
    }
    try {
      const { res, data } = await fetchPreview(token);
      if (!res.ok) {
        showFatal(data.message || 'Ссылка недействительна. Попросите новую у диспетчера.');
        return;
      }
      const st = $('ci-status');
      const form = $('ci-form');
      if (st) st.style.display = 'none';
      if (form) form.style.display = 'block';
      const carrier = $('ci-carrier');
      if (carrier) {
        carrier.textContent = data.carrierName
          ? `Вас пригласили в портал перевозчика «${data.carrierName}».`
          : '';
      }
      const title = $('ci-title');
      if (title && data.carrierName) {
        title.textContent = 'Регистрация заказчика';
      }
      if ($('ci-company') && data.prefilled?.name) $('ci-company').value = data.prefilled.name;
      if ($('ci-inn') && data.prefilled?.inn) $('ci-inn').value = data.prefilled.inn;
      if (form) {
        form.onsubmit = async (ev) => {
          ev.preventDefault();
          const err = $('ci-error');
          if (err) err.style.display = 'none';
          const pin = ($('ci-pin') || {}).value || '';
          const pin2 = ($('ci-pin2') || {}).value || '';
          if (pin !== pin2 || pin.length < 4) {
            if (err) {
              err.textContent = 'PIN: от 4 до 8 цифр, оба поля должны совпадать.';
              err.style.display = 'block';
            }
            return;
          }
          if (!($('ci-consent') || {}).checked) {
            if (err) {
              err.textContent = 'Нужно согласие на обработку персональных данных.';
              err.style.display = 'block';
            }
            return;
          }
          const btn = $('ci-submit');
          const st = $('ci-status');
          if (btn) btn.disabled = true;
          if (st) {
            st.textContent = 'Регистрация…';
            st.className = 'hint';
            st.style.display = 'block';
          }
          const body = {
            company: (($('ci-company') || {}).value || '').trim(),
            inn: (($('ci-inn') || {}).value || '').trim(),
            contactName: (($('ci-contact') || {}).value || '').trim(),
            phone: formatPhoneLocal((($('ci-phone') || {}).value || '').trim()),
            pin,
            pinConfirm: pin2,
            consent152: true,
          };
          try {
            const out = await submitRegister(token, body);
            if (!out.res.ok) {
              if (st) st.style.display = 'none';
              if (err) {
                err.textContent = out.data.message || 'Не удалось зарегистрироваться.';
                err.style.display = 'block';
              }
              if (btn) btn.disabled = false;
              return;
            }
            if (typeof armadaClearRoleSessionsExcept === 'function') armadaClearRoleSessionsExcept('customer');
            if (out.data.token && typeof setArmadaApiToken === 'function') {
              setArmadaApiToken(out.data.token);
              try { localStorage.setItem('armada_api_role_token_v1:z', out.data.token); } catch (_) {} // №294: /z читает :z-скоуп первым
            }
            if (out.data.company && typeof mergeCustomerCompanyFromInvite === 'function') {
              mergeCustomerCompanyFromInvite(out.data.company);
            }
            try {
              globalThis.ARMADA_CUSTOMER_PORTAL_ACTIVE = true;
              if (out.data.company) {
                localStorage.setItem(
                  'armada_customer_session_v1',
                  JSON.stringify({
                    companyId: out.data.company.id,
                    phone: formatPhoneLocal(out.data.company.portalPhone || body.phone),
                    at: new Date().toISOString(),
                  })
                );
              }
            } catch (_) {}
            const path = out.data.portalPath || '/z/';
            location.replace(path);
          } catch (_) {
            if (st) st.style.display = 'none';
            if (err) {
              err.textContent = 'Ошибка сети. Попробуйте позже.';
              err.style.display = 'block';
            }
            if (btn) btn.disabled = false;
          }
        };
      }
    } catch (e) {
      if (e && e.message === 'no_api') {
        showFatal('Сервис временно недоступен. Попробуйте позже.');
      } else {
        showFatal('Не удалось загрузить приглашение. Проверьте интернет.');
      }
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
