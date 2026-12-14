/* АРМАДА boot — invite.html и customer-invite (фаза 5.1) */
(function (g) {
  var b = g.ARMADA_BOOT_SHELL;
  if (!b) return;
  b.invite = [
    'store.js',
    'armada-live-events.js',
    'plate-ru.js',
    'billing.js',
    'auth.js',
    'fleet-body-height.js',
    'vehicle-podbor.js',
    'app.js',
    'driver.js',
    'invite.js',
  ];
  b.customerInvite = ['store.js', 'plate-ru.js', 'customer-invite.js'];
})(typeof globalThis !== 'undefined' ? globalThis : window);
