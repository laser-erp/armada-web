/* Функции из admin-super-elevate.js (wireAdminSuperElevateUi) — перенесено без изменений, фаза 7.4. Грузится ДО admin-super-elevate.js. */

function wireAdminSuperElevateUi() {
  const btn = $('admin-super-elevate-btn');
  const modal = $('admin-super-elevate-modal');
  const pinInput = $('admin-super-elevate-pin');
  const errEl = $('admin-super-elevate-err');
  const okBtn = $('admin-super-elevate-ok');
  const cancelBtn = $('admin-super-elevate-cancel');
  if (!btn || btn.dataset.wired) return;
  btn.dataset.wired = '1';

  function closeModal() {
    if (modal) modal.hidden = true;
    if (pinInput) pinInput.value = '';
    if (errEl) errEl.textContent = '';
  }

  btn.onclick = async () => {
    if (typeof isSuperAdmin === 'function' && isSuperAdmin()) {
      const res = await armadaApiSuperDeElevate();
      if (!res.ok) {
        await adminSuperElevateAlert('Не удалось выйти из режима суперадмина.');
        return;
      }
      if (typeof armadaReconcileAdminCabinetLocalState === 'function') {
        armadaReconcileAdminCabinetLocalState('super-de-elevate');
      }
      if (state && state.adminOwnerFilter === 'all') {
        const sid = currentAdmin && currentAdmin.spaceId;
        if (sid) state.adminOwnerFilter = sid;
      }
      if (typeof updateAdminChrome === 'function') updateAdminChrome();
      if (typeof renderAdmin === 'function') renderAdmin();
      syncAdminSuperElevateChrome();
      return;
    }
    if (modal) modal.hidden = false;
    if (pinInput) pinInput.focus();
  };

  if (cancelBtn) cancelBtn.onclick = closeModal;
  if (modal) {
    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeModal();
    });
  }
  const pinReveal = $('admin-super-elevate-pin-reveal');
  if (pinInput && pinReveal && !pinReveal.dataset.wired) {
    pinReveal.dataset.wired = '1';
    pinReveal.onclick = () => {
      const masked = pinInput.type === 'password' || pinInput.classList.contains('auth-pin-masked');
      if (pinInput.type === 'password') pinInput.type = 'text';
      pinInput.classList.toggle('auth-pin-masked', !masked);
      pinReveal.textContent = masked ? 'Скрыть' : 'Показать';
      pinReveal.setAttribute('aria-pressed', masked ? 'true' : 'false');
      pinReveal.setAttribute('aria-label', masked ? 'Скрыть PIN' : 'Показать PIN');
    };
  }
  if (pinInput && !pinInput.dataset.wiredEnter) {
    pinInput.dataset.wiredEnter = '1';
    pinInput.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (okBtn && !okBtn.disabled) okBtn.click();
      }
    };
  }
  if (okBtn) {
    okBtn.onclick = async () => {
      const pin = pinInput ? String(pinInput.value || '').trim() : '';
      if (errEl) errEl.textContent = '';
      okBtn.disabled = true;
      try {
        const res = await armadaApiSuperElevate(pin);
        if (res.rateLimited) {
          if (errEl) errEl.textContent = 'Слишком много попыток. Подождите 15 минут.';
          return;
        }
        if (res.invalidPin) {
          if (errEl) errEl.textContent = 'Неверный PIN';
          return;
        }
        if (res.sessionExpired) {
          // №182: срок входа истёк — выходим сами и показываем экран входа с причиной
          if (modal) modal.hidden = true;
          if (typeof armadaHandleSessionExpired === 'function') armadaHandleSessionExpired();
          else if (errEl) errEl.textContent = 'В целях безопасности мы вышли из вашей учётной записи. Войдите снова для продолжения работы.';
          return;
        }
        if (!res.ok) {
          if (errEl) errEl.textContent = 'Не удалось включить режим суперадмина';
          return;
        }
        closeModal();
        if (typeof armadaReconcileAdminCabinetLocalState === 'function') {
          armadaReconcileAdminCabinetLocalState('super-elevate');
        }
        openSuperAdminCabinetAfterElevate();
        syncAdminSuperElevateChrome();
      } finally {
        okBtn.disabled = false;
      }
    };
  }
  syncAdminSuperElevateChrome();
}
