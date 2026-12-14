/* АРМАДА boot — водитель /v/ (фаза 5.1) */
(function (g) {
  var b = g.ARMADA_BOOT_SHELL;
  if (!b) return;
  b.routes.driver = [
    'space-modules.js',
    'qrcode.min.js',
    'core/themes/thm-portal-role-label.js',
    'entry-share.js',
    'entry-share-max.js',
    'print-window.js',
    'doc-forms-1c.js',
    'order-documents.js',
    'doc-templates.js',
    'doc-expiry.js',
    'epd-sign.js',
    'etrn.js',
    'onboarding.js',
    'auth.js',
    'driver.js',
    'requisites-validate.js',
    'owner-driver.js',
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
