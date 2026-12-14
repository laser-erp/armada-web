/* До первой отрисовки: data-armada-entry на <html> для entry.css (без DOM экранов). */
(function () {
  'use strict';
  var path = (location.pathname || '').toLowerCase();
  if (/\/invite\.html$/i.test(path)) return;
  var inviteMatch = (location.pathname || '').match(/\/z\/invite\/([^/]+)/i);
  if (inviteMatch && inviteMatch[1]) return;
  var screenId = null;
  var mode = null;
  if (/\/(a)(\/|$)/.test(path)) {
    screenId = 'admin-pin';
    mode = 'admin';
  } else if (/\/(o)(\/|$)/.test(path)) {
    screenId = 'owner-login';
    mode = 'owner';
  } else if (/\/(v)(\/|$)/.test(path)) {
    screenId = 'driver-login';
    mode = 'driver';
  } else if (/\/(z)(\/|$)/.test(path)) {
    screenId = 'customer-login';
    mode = 'customer';
  }
  if (!screenId) return;
  document.documentElement.setAttribute('data-armada-entry', screenId);
  if (mode) document.documentElement.setAttribute('data-armada-entry-mode', mode);
})();
