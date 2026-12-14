/* АРМАДА boot — общая голова и хвост shellScripts (фаза 5.1) */
(function (g) {
  g.ARMADA_BOOT_SHELL = {
    head: ['store.js', 'armada-live-events.js', 'plate-ru.js', 'billing.js'],
    tail: [
      'shift-line-admission.js',
      'shift-eto-review.js',
      'admin-journals-ui.js',
      'waybill-fill.js',
      'waybill-doc.js',
      'compliance-journals.js',
      'fleet-crew-journal.js',
      'fleet-body-height.js',
      'vehicle-podbor.js',
      'app.js',
    ],
    routes: {},
    invite: null,
    customerInvite: null,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
