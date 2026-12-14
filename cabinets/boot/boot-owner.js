/* АРМАДА boot — частник /o/ (фаза 5.1) */
(function (g) {
  var b = g.ARMADA_BOOT_SHELL;
  if (!b) return;
  b.routes.owner = [
    'space-modules.js',
    'core/cabinet-module-guard.js',
    'qrcode.min.js',
    'core/themes/thm-portal-role-label.js',
    'entry-share.js',
    'entry-share-max.js',
    'print-window.js',
    'doc-forms-1c.js',
    'order-documents.js',
    'doc-templates.js',
    'doc-expiry.js',
    'admin-cabinet-theme.js',
    'epd-sign.js',
    'etrn.js',
    'onboarding.js',
    'requisites-validate.js',
    /* fleet-body-height.js — уже в общем списке (boot-shell-base); второй раз нельзя: после снятия обёртки (7.4, пачка 32) повторный const — ошибка */
    'driver.js',
    'owner-driver.js',
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
