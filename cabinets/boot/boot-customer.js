/* АРМАДА boot — заказчик /z/ (фаза 5.1) */
(function (g) {
  var b = g.ARMADA_BOOT_SHELL;
  if (!b) return;
  b.routes.customer = [
    'qrcode.min.js',
    'core/themes/thm-portal-role-label.js',
    'entry-share.js', // БАГИ №162: carrierBrandHtml для patchStaticEntryAside (app.js) — без него F5 на /z/<код>/ обрывал загрузку
    'entry-share-max.js',
    'doc-forms-1c.js',
    'company-requisites.js',
    'customer-invoice.js',
    'invoice-payments.js',
    'order-documents.js',
    'doc-templates.js',
    'sign-operator-letters.js',
    'epd-sign.js',
    'etrn.js',
    'fleet-rates.js',
    'fleet-rates-ui.js',
    'auth.js',
    'customer.js',
    'onboarding.js',
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
