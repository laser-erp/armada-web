/**
 * Модальные окна приложения (confirm / alert) вместо window.confirm и window.alert.
 * Подключать до admin.js и app.js (boot-loader).
 */
(function armadaDialogModule(global) {
  function $(id) {
    return document.getElementById(id);
  }

  function armadaConfirmEnsureOverlay() {
    let el = $('armada-confirm-overlay');
    if (el) return el;
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="armada-confirm-overlay" class="armada-confirm-overlay" hidden>
    <div class="armada-confirm-panel" role="dialog" aria-modal="true" aria-labelledby="armada-confirm-title">
      <h2 class="armada-confirm-title" id="armada-confirm-title"></h2>
      <p class="armada-confirm-message" id="armada-confirm-message"></p>
      <div class="armada-confirm-actions">
        <button type="button" class="secondary" id="armada-confirm-cancel">Отмена</button>
        <button type="button" class="primary" id="armada-confirm-ok">OK</button>
      </div>
    </div>
  </div>`,
    );
    return $('armada-confirm-overlay');
  }

  /** @returns {Promise<boolean>} */
  function armadaConfirm(opts) {
    opts = opts || {};
    const title = String(opts.title || '').trim();
    const message = String(opts.message || opts.text || '').trim();
    const okLabel = String(opts.okLabel || opts.confirmLabel || 'OK').trim();
    const cancelLabel = String(opts.cancelLabel || 'Отмена').trim();
    const alertOnly = !!opts.alertOnly || opts.cancelLabel === '' || opts.hideCancel;
    const overlay = armadaConfirmEnsureOverlay();
    const titleEl = $('armada-confirm-title');
    const msgEl = $('armada-confirm-message');
    const okBtn = $('armada-confirm-ok');
    const cancelBtn = $('armada-confirm-cancel');
    if (titleEl) {
      titleEl.textContent = title || (alertOnly ? 'Сообщение' : 'Подтверждение');
      titleEl.hidden = !title;
    }
    if (msgEl) msgEl.textContent = message;
    if (okBtn) okBtn.textContent = okLabel;
    if (cancelBtn) {
      cancelBtn.textContent = cancelLabel;
      cancelBtn.hidden = alertOnly;
      cancelBtn.style.display = alertOnly ? 'none' : '';
    }
    overlay.hidden = false;
    document.body.classList.add('armada-confirm-open');
    return new Promise((resolve) => {
      const done = (v) => {
        overlay.hidden = true;
        document.body.classList.remove('armada-confirm-open');
        resolve(!!v);
      };
      const onOk = () => {
        cleanup();
        done(true);
      };
      const onCancel = () => {
        cleanup();
        done(false);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (alertOnly) onOk();
          else onCancel();
        }
      };
      function cleanup() {
        if (okBtn) okBtn.onclick = null;
        if (cancelBtn) cancelBtn.onclick = null;
        overlay.onclick = null;
        document.removeEventListener('keydown', onKey);
      }
      if (okBtn) okBtn.onclick = onOk;
      if (cancelBtn && !alertOnly) cancelBtn.onclick = onCancel;
      overlay.onclick = (e) => {
        if (e.target === overlay) {
          if (alertOnly) onOk();
          else onCancel();
        }
      };
      document.addEventListener('keydown', onKey);
      setTimeout(() => {
        try {
          okBtn && okBtn.focus();
        } catch (_) {}
      }, 0);
    });
  }

  /** @returns {Promise<void>} */
  function armadaAlert(opts) {
    const o = opts || {};
    return armadaConfirm({
      title: o.title || 'Сообщение',
      message: o.message || o.text || '',
      okLabel: o.okLabel || 'Понятно',
      alertOnly: true,
    }).then(() => {});
  }

  global.armadaConfirm = armadaConfirm;
  global.armadaAlert = armadaAlert;
})(typeof globalThis !== 'undefined' ? globalThis : window);
