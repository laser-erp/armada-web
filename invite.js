/* Вход водителя по ссылке-приглашению (invite.html?token=…) */
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const token = (params.get('token') || '').trim();

  function showErr(msg) {
    const st = $('invite-status');
    const form = $('invite-form');
    const err = $('invite-error');
    if (st) {
      st.textContent = msg;
      st.className = 'err';
    }
    if (form) form.style.display = 'none';
    if (err) {
      err.textContent = msg;
      err.style.display = 'block';
    }
  }

  async function fetchInviteFromApi(tok) {
    if (!tok || typeof API_BASE !== 'string' || !API_BASE) return null;
    try {
      const res = await fetch(`${API_BASE}/public/driver-invite/${encodeURIComponent(tok)}`, {
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'invite_invalid' };
      return { driverName: data.driverName || '', companyName: data.companyName || '' };
    } catch (e) {
      console.warn('driver invite lookup', e);
      return null;
    }
  }

  async function acceptInviteOnApi(tok, pin) {
    if (!tok || typeof API_BASE !== 'string' || !API_BASE) return null;
    try {
      const res = await fetch(`${API_BASE}/public/driver-invite/${encodeURIComponent(tok)}/accept`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: String(pin || '').trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, message: data.message || data.error || 'Ошибка' };
      return { ok: true, driverName: data.driverName || '' };
    } catch (e) {
      console.warn('driver invite accept', e);
      return { ok: false, message: 'Ошибка сети' };
    }
  }

  async function boot() {
    if (!token) {
      showErr('В ссылке нет кода приглашения. Запросите новую ссылку у диспетчера.');
      return;
    }
    let inv = null;
    let firmName = '';
    const apiMeta = await fetchInviteFromApi(token);
    if (apiMeta && !apiMeta.error) {
      inv = { driverName: apiMeta.driverName, token };
      firmName = apiMeta.companyName || '';
    } else {
      try {
        if (typeof initCloudSync === 'function') await initCloudSync();
      } catch (e) {
        console.warn('invite sync', e);
      }
      inv = typeof findValidDriverInvite === 'function' ? findValidDriverInvite(token) : null;
      if (inv) {
        const co = inv.companyId && typeof findCompanyById === 'function' ? findCompanyById(inv.companyId) : null;
        firmName = co && co.name ? co.name : '';
      }
    }
    if (!inv) {
      showErr('Ссылка недействительна, истекла или уже использована.');
      return;
    }
    const st = $('invite-status');
    const form = $('invite-form');
    if (st) st.style.display = 'none';
    if (form) form.style.display = 'block';
    if ($('invite-driver')) $('invite-driver').textContent = inv.driverName || 'Водитель';
    if ($('invite-firm')) $('invite-firm').textContent = firmName;
    const btn = $('invite-submit');
    const pinEl = $('invite-pin');
    if (btn) {
      btn.onclick = async () => {
        const pin = pinEl ? pinEl.value : '';
        if (typeof API_BASE === 'string' && API_BASE) {
          const apiRes = await acceptInviteOnApi(token, pin);
          if (!apiRes || !apiRes.ok) {
            const err = $('invite-error');
            if (err) {
              err.textContent = (apiRes && apiRes.message) || 'Ошибка';
              err.style.display = 'block';
            }
            return;
          }
          const done = $('invite-done');
          if (form) form.style.display = 'none';
          if (done) {
            done.style.display = 'block';
            done.textContent = 'PIN сохранён. Откройте вход водителя.';
          }
          setTimeout(() => { location.href = '/v/'; }, 800);
          return;
        }
        const res = typeof consumeDriverInvite === 'function' ? consumeDriverInvite(token, pin) : { ok: false, message: 'Ошибка' };
        if (!res.ok) {
          const err = $('invite-error');
          if (err) {
            err.textContent = res.message || 'Ошибка';
            err.style.display = 'block';
          }
          return;
        }
        if (typeof enterAsDriver === 'function') {
          await enterAsDriver(res.driver);
          return;
        }
        const done = $('invite-done');
        if (form) form.style.display = 'none';
        if (done) {
          done.style.display = 'block';
          done.textContent = 'PIN сохранён. Откройте вход водителя.';
        }
        setTimeout(() => {
          location.href = '/v/';
        }, 800);
      };
    }
    if (pinEl) {
      pinEl.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          btn && btn.click();
        }
      };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
