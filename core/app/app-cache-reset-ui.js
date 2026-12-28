/* АРМАДА — кнопка «Сбросить кэш и обновить» для /v (профиль водителя) и /a (меню логиста).
   Одна кнопка делает то же, что pull-to-refresh: armadaHardRefresh() — снять SW, удалить кэши,
   перезагрузить. Сессию/PIN не трогает; на время показывает «Обновляю…» и блокирует повторный клик. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  var LABEL = 'Сбросить кэш и обновить';
  var BUSY = 'Обновляю…';
  var PROFILE_ID = 'profile-cache-reset';
  var ADMIN_ID = 'admin-cache-reset';

  function hardRefresh() {
    try {
      var fn = window.armadaHardRefresh;
      if (typeof fn === 'function') {
        var out = fn();
        if (out && typeof out.catch === 'function') out.catch(function () {});
        return;
      }
    } catch (_) {}
    try { window.location.reload(); } catch (_) {}
  }

  function setBusy(btn, on) {
    if (!btn) return;
    try { btn.disabled = !!on; } catch (_) {}
    try { btn.textContent = on ? BUSY : LABEL; } catch (_) {}
    try { if (btn.setAttribute) btn.setAttribute('aria-busy', on ? 'true' : 'false'); } catch (_) {}
  }

  function wireButton(btn) {
    if (!btn || btn.__armadaCacheResetWired) return;
    try { btn.__armadaCacheResetWired = true; } catch (_) {}
    try {
      btn.addEventListener('click', function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        setBusy(btn, true);
        hardRefresh();
      });
    } catch (_) {}
  }

  function buttonHtml() {
    return '<button type="button" class="secondary" id="' + PROFILE_ID +
      '" style="margin-top:6px;color:#17181B">' + LABEL + '</button>';
  }

  function wireButtons(root) {
    if (!root) return;
    try {
      if (root.id === PROFILE_ID) wireButton(root);
      if (typeof root.querySelectorAll === 'function') {
        var list = root.querySelectorAll('#' + PROFILE_ID);
        for (var i = 0; i < list.length; i++) wireButton(list[i]);
      }
    } catch (_) {}
  }

  function injectAdminSidebar() {
    try {
      var path = String((window.location && window.location.pathname) || '');
      if (!/\/(a)(\/|$)/i.test(path)) return;
      if (document.getElementById(ADMIN_ID)) return;
      var foot = document.querySelector('.admin-sidebar-foot');
      if (!foot) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = ADMIN_ID;
      btn.className = 'admin-nav-item ghost';
      btn.textContent = LABEL;
      var exit = document.getElementById('admin-exit');
      if (exit && exit.parentNode === foot && typeof foot.insertBefore === 'function') foot.insertBefore(btn, exit);
      else if (typeof foot.appendChild === 'function') foot.appendChild(btn);
      wireButton(btn);
    } catch (_) {}
  }

  function boot() {
    injectAdminSidebar();
  }
  window.ArmadaCacheResetUI = {
    buttonHtml: buttonHtml,
    wireButton: wireButton,
    wireButtons: wireButtons,
    injectAdminSidebar: injectAdminSidebar,
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    try { setTimeout(boot, 0); } catch (_) { boot(); }
  }
})();
