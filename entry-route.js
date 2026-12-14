/* Синхронный роут /a/ /v/ /z/ — до boot-loader, без зависимостей */
(function () {
  var path = (location.pathname || '').toLowerCase();
  var inviteMatch = (location.pathname || '').match(/\/z\/invite\/([^/]+)/i);
  if (inviteMatch && inviteMatch[1]) {
    var tok = decodeURIComponent(inviteMatch[1]);
    location.replace('/customer-invite.html?token=' + encodeURIComponent(tok));
    return;
  }
  var screenId = null;
  if (/\/invite\.html$/i.test(path)) {
    return;
  }
  if (/\/(a)(\/|$)/.test(path)) screenId = 'admin-pin';
  else if (/\/(o)(\/|$)/.test(path)) screenId = 'owner-login';
  else if (/\/(v)(\/|$)/.test(path)) screenId = 'driver-login';
  else if (/\/(z)(\/|$)/.test(path)) screenId = 'customer-login';
  if (!screenId) return;

  document.documentElement.setAttribute('data-armada-entry', screenId);
  if (screenId === 'admin-pin') {
    try {
      document.body.classList.add('entry-page', 'entry-admin');
    } catch (_) {}
  } else if (screenId === 'owner-login') {
    try {
      document.body.classList.add('entry-page', 'entry-owner');
    } catch (_) {}
  } else if (screenId === 'driver-login') {
    try {
      document.body.classList.add('entry-page', 'entry-driver');
    } catch (_) {}
  } else if (screenId === 'customer-login') {
    try {
      document.body.classList.add('entry-page', 'entry-customer');
    } catch (_) {}
  }

  function applyEntryRoute() {
    if (document.documentElement.hasAttribute('data-armada-theme-boot')) {
      var sp = document.getElementById('splash');
      if (sp) sp.classList.add('show');
      return false;
    }
    var target = document.getElementById(screenId);
    if (!target) return false;
    var root = document.getElementById('shell') || document.querySelector('.phone');
    var screens = root ? root.querySelectorAll('.screen') : document.querySelectorAll('.phone > .screen');
    screens.forEach(function (el) {
      el.classList.remove('show');
    });
    target.classList.add('show');
    try {
      if (target.querySelector('[data-entry-aside-static]')) {
        document.body.classList.add('entry-aside-ready');
      }
    } catch (_) {}
    return true;
  }

  window.__armadaApplyEntryRoute = applyEntryRoute;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyEntryRoute);
  } else {
    applyEntryRoute();
  }
})();
