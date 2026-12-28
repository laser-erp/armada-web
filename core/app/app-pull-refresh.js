/* АРМАДА — свой pull-to-refresh: тянем экран вниз вверху страницы → белая плашка «Обновление…» →
   жёсткий сброс кэша (armadaHardRefresh) и перезагрузка. 28.12: работает и в Safari на iPhone
   (раньше только PWA standalone — в браузере свайп не срабатывал). Без touch (десктоп) не подключается. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  var THRESHOLD = 70, SLOP = 8;
  var SCROLLERS = '.table-wrap,.panel-body,.admin-content,.admin-form-scroll,.adm-docs-scroll,.driver-scroll,.cust-scroll';
  var HEADERS = '.admin-topbar,.cust-topbar,.staff-top,.form-topbar,.driver-topbar,.driver-head';
  var CSS = '#armada-pull-refresh{position:fixed;left:0;right:0;top:64px;z-index:2147483000;display:none;justify-content:center;pointer-events:none;padding:0 12px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}#armada-pull-refresh.armada-pr-show{display:flex}#armada-pull-refresh .armada-pr-pill{display:flex;align-items:center;gap:9px;height:38px;padding:0 18px 0 13px;border-radius:999px;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.18),0 1px 4px rgba(0,0,0,.10);color:#111827;font-weight:600;font-size:14px;line-height:1;white-space:nowrap;box-sizing:border-box}#armada-pull-refresh .armada-pr-spin{width:20px;height:20px;flex:0 0 20px;box-sizing:border-box;border:2.5px solid rgba(224,31,38,.2);border-top-color:#e01f26;border-right-color:#e01f26;border-radius:50%;animation:armada-pr-spin .8s linear infinite}@keyframes armada-pr-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){#armada-pull-refresh .armada-pr-spin{animation-duration:2s}}';
  var tracking = false, pulling = false, decided = false, busy = false, startX = 0, startY = 0, pullDistance = 0, indicator = null;
  function standalone() {
    try {
      if (navigator && navigator.standalone === true) return true;
      if (typeof window.matchMedia === 'function') return window.matchMedia('(display-mode: standalone)').matches === true;
    } catch (_) {}
    return false;
  }
  function allowedRoute() {
    try { var p = String((window.location && window.location.pathname) || '').toLowerCase(); return /\/(a|v|z)(\/|$)/.test(p); } catch (_) {}
    return false;
  }
  function touchDevice() {
    try { if ('ontouchstart' in window) return true; if (navigator && navigator.maxTouchPoints > 0) return true; } catch (_) {}
    return false;
  }
  function atTop(target) {
    try {
      var se = document.scrollingElement || document.documentElement;
      if (se && se.scrollTop > 0) return false;
      if (typeof window.scrollY === 'number' && window.scrollY > 0) return false;
      var node = target, depth = 0;
      while (node && node !== document.body && node !== document && depth++ < 40) {
        if (node.scrollTop > 0 && (node.scrollHeight || 0) > (node.clientHeight || 0) + 1) return false;
        node = node.parentNode || null;
      }
      var list = null;
      try { list = document.querySelectorAll(SCROLLERS); } catch (_) {}
      for (var i = 0; list && i < list.length; i++) {
        var el = list[i];
        if (el && el.scrollTop > 0 && (el.scrollHeight || 0) > (el.clientHeight || 0) + 1) {
          try { if (el.getClientRects && el.getClientRects().length === 0) continue; } catch (_) {}
          return false;
        }
      }
    } catch (_) {}
    return true;
  }
  function isBlocked(target) {
    try {
      if (target && typeof target.closest === 'function') {
        var hit = target.closest('input,textarea,select,[contenteditable="true"],[role="dialog"],[aria-modal="true"],[draggable="true"],.admin-sidebar,.admin-sidebar-backdrop,.pc-drawer,.staff-modal,.shift-tech-review-modal');
        if (hit) return true;
      }
      if (typeof document.querySelector === 'function' && document.querySelector('[aria-modal="true"]:not([hidden]),.admin-sidebar.open,.admin-sidebar-backdrop.show,.pc-drawer:not([hidden]),.staff-modal:not([hidden]),.shift-tech-review-modal:not([hidden])')) return true;
    } catch (_) {}
    return false;
  }
  function ensureIndicator() {
    if (indicator) return indicator;
    try {
      var head = document.head || document.documentElement;
      var style = document.createElement('style');
      style.id = 'armada-pull-refresh-style';
      style.textContent = CSS;
      if (head && head.appendChild) head.appendChild(style);
      var el = document.createElement('div');
      el.id = 'armada-pull-refresh';
      el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-label', 'Обновление приложения');
      el.innerHTML = '<span class="armada-pr-pill"><span class="armada-pr-spin" aria-hidden="true"></span><span class="armada-pr-text">Обновление…</span></span>';
      if (document.body && document.body.appendChild) document.body.appendChild(el);
      indicator = el;
    } catch (_) { indicator = null; }
    return indicator;
  }
  function placeIndicator() {
    var el = ensureIndicator();
    if (!el) return;
    var top = 0;
    try {
      var heads = document.querySelectorAll(HEADERS);
      for (var i = 0; i < heads.length; i++) {
        var b = heads[i] && heads[i].getBoundingClientRect ? heads[i].getBoundingClientRect() : null;
        if (b && b.height > 0) { top = Math.round(b.bottom) + 6; break; }
      }
    } catch (_) {}
    el.style.top = top ? top + 'px' : 'calc(env(safe-area-inset-top, 0px) + 8px)';
  }
  function showProgress(distance) {
    var el = ensureIndicator();
    if (!el) return;
    placeIndicator();
    el.classList.add('armada-pr-show');
    var d = Math.max(0, Math.min(distance, THRESHOLD + 30));
    el.style.opacity = String(Math.min(1, 0.25 + (d / THRESHOLD) * 0.75));
    el.style.transform = 'translateY(' + Math.round(Math.min(0, d - 48)) + 'px)';
  }
  function hideIndicator() {
    if (!indicator) return;
    indicator.classList.remove('armada-pr-show');
    indicator.style.opacity = '0'; indicator.style.transform = 'translateY(-40px)';
  }
  function beginRefresh() {
    if (busy) return;
    busy = true; tracking = false; pulling = false;
    var el = ensureIndicator();
    if (el) {
      placeIndicator();
      el.classList.add('armada-pr-show'); el.style.opacity = '1'; el.style.transform = 'translateY(0)';
    }
    // 28.12: тянуть вниз = то же, что кнопка «Сбросить кэш и обновить»: unregister SW → удалить кэши → reload.
    // Индикатор «Обновление…» остаётся на экране до перезагрузки; если модуля нет — просто перезагружаемся.
    try {
      if (typeof window.armadaHardRefresh === 'function') {
        window.armadaHardRefresh();
        return;
      }
    } catch (_) {}
    try { window.location.reload(); } catch (_) {}
  }
  function cancelPull() {
    tracking = false; pulling = false; decided = false; pullDistance = 0;
    hideIndicator();
  }
  function onStart(e) {
    if (busy || !e || !e.touches || e.touches.length !== 1) return;
    if (isBlocked(e.target) || !atTop(e.target)) return;
    var t = e.touches[0];
    startX = t.clientX; startY = t.clientY; pullDistance = 0;
    tracking = true; pulling = false; decided = false;
  }
  function onMove(e) {
    if (!tracking || busy || !e || !e.touches || e.touches.length !== 1) return;
    var t = e.touches[0], dx = t.clientX - startX, dy = t.clientY - startY;
    if (!decided) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      if (Math.abs(dx) > Math.abs(dy) || dy <= 0 || !atTop(e.target)) { tracking = false; return; }
      decided = true;
      pulling = true;
    }
    if (!pulling) return;
    if (!atTop(e.target)) { cancelPull(); return; }
    pullDistance = Math.max(0, dy);
    if (typeof e.preventDefault === 'function') e.preventDefault();
    showProgress(pullDistance);
  }
  function onEnd() {
    if (!tracking || busy) return;
    if (pulling && pullDistance >= THRESHOLD) beginRefresh();
    else cancelPull();
  }
  function onCancel() {
    if (tracking) cancelPull();
  }
  if (!allowedRoute() || !touchDevice()) return;
  if (window.__armadaPullRefreshInstalled) return;
  window.__armadaPullRefreshInstalled = true;
  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchmove', onMove, { passive: false });
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', onCancel, { passive: true });
})();
