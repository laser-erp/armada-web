/* АРМАДА — внешний загрузчик (CSP script-src 'self' без unsafe-inline) */
(function () {
  var APP_BUILD = (typeof globalThis !== 'undefined' && globalThis.ARMADA_APP_BUILD) || '2026-12-21-a07239a0';
  // 15.12: data-mode тега читаем СИНХРОННО при исполнении boot-loader.js. Раньше scriptBundle() вызывался
  // в .then() после загрузки манифеста — там document.currentScript уже null → customer-invite.html
  // грузил полный shell (без customer-invite.js) и висел на «Загрузка…» (/z/invite/<token>).
  var BOOT_MODE = '';
  try {
    var bootTagNow = document.currentScript;
    BOOT_MODE = (bootTagNow && bootTagNow.getAttribute && bootTagNow.getAttribute('data-mode')) || '';
  } catch (_) {}
  var OWNER_DRIVER_PREVIEW_KEY = 'armada_owner_driver_preview_v1';
  /* Автосброс старого кэша при новой сборке: старый HTML/JS не должен смешиваться с новым CSS. */
  function armadaEnsureFreshBuild() {
    if (location.protocol === 'file:') return Promise.resolve(true);
    return Promise.race([
      fetch('/armada-build.js?ts=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
        return r && r.ok ? r.text() : '';
      }),
      new Promise(function (resolve) { setTimeout(function () { resolve(''); }, 4000); })
    ]).then(function (text) {
      var m = String(text || '').match(/ARMADA_APP_BUILD\s*=\s*'([^']+)'/);
      if (!m || m[1] === APP_BUILD) return true;
      var key = 'armada_auto_reset_' + m[1];
      try { if (sessionStorage.getItem(key)) return true; sessionStorage.setItem(key, '1'); } catch (_) {}
      var jobs = [];
      if (self.caches && caches.keys) jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }));
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
        return Promise.all(rs.map(function (r) { return r.unregister(); }));
      }));
      return Promise.all(jobs).catch(function () {}).then(function () {
        try {
          var u = new URL(location.href);
          u.searchParams.set('v', m[1]);
          location.replace(u.toString());
        } catch (_) { location.reload(); }
        return false;
      });
    }).catch(function () { return true; });
  }

  var OWNER_DRIVER_PREVIEW_PARAM = 'ownerDriverPreview';

  function armadaOwnerDriverPreviewFromUrl() {
    try {
      var q = new URLSearchParams(location.search || '');
      if (q.get(OWNER_DRIVER_PREVIEW_PARAM) === '1') sessionStorage.setItem(OWNER_DRIVER_PREVIEW_KEY, '1');
      if (q.get(OWNER_DRIVER_PREVIEW_PARAM) === '0') sessionStorage.removeItem(OWNER_DRIVER_PREVIEW_KEY);
    } catch (_) {}
  }

  function armadaOwnerDriverPreviewEnabled() {
    armadaOwnerDriverPreviewFromUrl();
    try {
      return sessionStorage.getItem(OWNER_DRIVER_PREVIEW_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  armadaOwnerDriverPreviewFromUrl();

  window.__armadaBootDone = false;

  var SESSION_COMMON = ['core/session/boot-wait.js', 'core/session/auth-api.js', 'core/session/session-reconcile.js'];

  function sessionCoreForRoute() {
    var p = (location.pathname || '').toLowerCase();
    if (/\/invite\.html$/i.test(p)) return SESSION_COMMON.concat(['core/session/driver-session.js']);
    if (/\/(a)(\/|$)/.test(p)) return SESSION_COMMON.concat(['core/session/admin-auth.js']);
    if (/\/(v)(\/|$)/.test(p)) return SESSION_COMMON.concat(['core/session/driver-session.js']);
    if (/\/(o)(\/|$)/.test(p)) {
      return SESSION_COMMON.concat(['core/session/owner-session.js', 'core/session/driver-session.js']);
    }
    if (/\/(z)(\/|$)/.test(p)) return SESSION_COMMON.concat(['core/session/customer-session.js']);
    return SESSION_COMMON.concat([
      'core/session/admin-auth.js',
      'core/session/customer-session.js',
      'core/session/driver-session.js',
    ]);
  }

  var SYNC_CORE = ['core/core-events.js', 'core/sync/sync-core.js', 'core/sync/sync-entity.js'];

  function injectSessionCoreAfterStore(files) {
    var session = sessionCoreForRoute();
    var si = files.indexOf('store.js');
    if (si < 0) return files;
    return files.slice(0, si + 1).concat(SYNC_CORE, session, files.slice(si + 1));
  }

  // Общие блоки кабинетов (фаза 7.2): нужны нескольким кабинетам — грузятся на всех маршрутах, до app.js
  var SHARED_BLOCKS = ['cabinets/shared/shared-day-label.js', 'cabinets/shared/depart-checklist.js', 'cabinets/shared/vehicle-sts-mass.js', 'cabinets/shared/overload-warning.js', 'cabinets/shared/vehicle-load-methods.js', 'core/admin-profile/aprof-recovery-email.js'];

  var CORE_BEFORE_APP = [
    'core/tenant-guards.js',
    'core/order/order-model.js', 'core/order/order-calc-status.js', 'core/order/order-day-revenue.js',
    'core/order/order-final-price.js',
    'core/order/order-guards.js',
    'core/order/order-portal-api.js',
    'core/order/route-points-state.js',
    'core/order/route-points-driver-v.js',
    'core/order/order-time-statuses.js',
    'core/order/order-driver-docs-status.js',
    'core/order/order-money-check.js', 'core/order/order-phone-links.js',
    'core/order/order-modal-back.js',
  ];

  /* Функции app.js, перенесённые без изменений (фаза 7.4) — сразу перед app.js на всех маршрутах. */
  var APP_CORE_PARTS = [
    'core/app/app-compress-doc-photo-file.js',
    'core/app/app-compress-doc-photo-file-b.js',
    'core/app/app-normalize-all-phones.js',
    'core/app/app-fill-rates-from.js',
    'core/app/app-create-order-cost-preview.js',
    'core/app/app-create-order-cost-preview-b.js',
    'core/app/app-upsert-company.js',
    'core/app/app-order-belongs-to-admin.js',
    'core/app/app-order-belongs-to-admin-b.js',
    'core/app/app-admin-logist-exchange-browse-enabled.js',
    'core/app/app-admin-logist-exchange-browse-enabled-b.js',
    'core/app/app-driver-docs-badge-html.js',
    'core/app/app-migrate-companies.js',
    'core/app/app-migrate-companies-b.js',
    'core/app/app-normalize-time-hm-input.js',
    'core/app/app-date-time.js',
    'core/order-trip-no/otn-trip-number.js',
    'core/app/app-date-time-b.js',
    'core/app/app-armada-notice.js',
    'core/payroll/payroll-calc.js',
    'core/payroll/payroll-data.js',
    'core/payroll/payroll-pay.js',
    'core/payroll/payroll-ledger.js',
    'core/payroll/payroll-screen.js',
    'core/payroll/payroll-accounting.js',
    'core/payroll/payroll-advances.js',
    'core/payroll/payroll-advance-act.js',
    'core/payroll/payroll-overview.js',
    'core/payroll/payroll-reports.js', 'core/payroll/payroll-expense-model.js', 'core/payroll/payroll-tax-calc.js', 'core/payroll/payroll-expense-match.js', 'core/payroll/payroll-expense-docs.js',
    'core/payroll/payroll-advance-reports-view.js', 'core/payroll/payroll-advance-reports.js',
    'core/app/app-armada-apply-mobile-enter-key-hints.js',
    'core/app/app-armada-localize-chat-visible-text.js',
    'core/app/app-normalize-fleet-vehicle.js',
    'core/app/app-driver-shift-day-km.js',
    'core/app/app-driver-shift-day-km-b.js',
    'core/app/app-resolve-unique-driver-for-legacy-assignment.js',
    'core/app/app-resolve-unique-driver-for-legacy-assignment-b.js',
    'core/app/app-shift-assigned-driver-id.js',
    'core/app/app-shift-assigned-driver-id-b.js',
    'core/app/app-upsert-order.js',
    'core/app/app-upsert-order-b.js',
    'core/app/app-order-has-phantom-close-markers.js',
    'core/app/app-load-driver-schedule-seen.js',
    'core/app/app-load-driver-schedule-seen-b.js',
    'core/app/app-eto-fields-complete.js',
    'core/app/app-migrate-shift-owners.js',
    'core/app/app-prepare-admin-eto-shifts.js',
    'core/app/app-merge-shift-orders.js',
    'core/app/app-merge-local-shifts.js',
    'core/app/app-migrate-eto-from-messages.js',
    'core/app/app-hydrate-msg-after-order.js',
    'core/app/app-hydrate-orders-from-messages.js',
    'core/app/app-heal-all-orders.js',
    'core/app/app-calculate-client-tariff.js',
    'core/app/app-calculate-client-tariff-b.js',
    'core/app/app-clear-entry-skin.js', 'core/app/app-cache-reset.js', 'core/app/app-cache-reset-ui.js', 'core/app/app-pull-refresh.js',
  ];

  function injectCoreBeforeApp(files) {
    var ai = files.indexOf('app.js');
    if (ai < 0) return files;
    var insert = SHARED_BLOCKS.concat(CORE_BEFORE_APP, APP_CORE_PARTS).filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, ai).concat(insert, files.slice(ai));
  }

  var LOGIST_INBOX = [
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-cancelled-orders.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-filters.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-inbox-board.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-kanban-board-core.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-kanban-board-assign-modal.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-kanban-board-render.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-list-wire.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-hints.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-carrier.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-own.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-bulk.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js',
    'cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card-helpers.js',
    'cabinets/tk/roles/logist/blocks/driver-card/driver-card-payroll.js',
    'cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups-b.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-selection.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-list-labels.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-list-cards.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal-filters.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal-filters-b.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-overdue-booking.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-selects.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-templates.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-form-fill.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-screen.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-save.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-form-helpers.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-dims.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-guards.js',
    'cabinets/tk/roles/logist/blocks/exchange/logist-exchange-publish.js',
    'cabinets/tk/roles/logist/blocks/exchange/logist-exchange-claim.js',
    'cabinets/tk/roles/logist/blocks/exchange/logist-exchange-board.js',
    'cabinets/tk/roles/logist/blocks/exchange/logist-exchange-wire.js',
    'cabinets/tk/shared/admission/shift-odo-dialog.js',
    'cabinets/tk/shared/admission/shift-admission-board.js',
    'cabinets/tk/shared/super-activity/super-activity-all-users.js',
    'cabinets/tk/shared/super-activity/super-activity-html.js',
    'cabinets/tk/shared/super-activity/super-activity-keys.js',
    'cabinets/tk/shared/super-activity/super-activity-admins.js',
    'cabinets/tk/shared/catalogs/catalog-cards.js',
    'cabinets/tk/shared/catalogs/catalog-form-html.js',
    'cabinets/tk/shared/catalogs/catalog-company-editor.js',
    'cabinets/tk/shared/catalogs/catalog-fleet-add.js',
    'cabinets/tk/shared/catalogs/catalog-finance-wire.js',
    'cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-data.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-hero.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js', 'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-context.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js',
    'cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js',
    'cabinets/tk/roles/logist/blocks/order-create/logist-create-price-preview.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-sync-refresh.js',
    'cabinets/tk/admin/admin-fleet-vehicles-params-missing-phrase.js',
    'cabinets/tk/admin/admin-admin-inbox-orders.js',
    'cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js',
    'cabinets/tk/admin/admin-paint-admin-super-cabinet-banner.js',
    'cabinets/tk/admin/admin-paint-admin-super-cabinet-banner-b.js',
    'cabinets/tk/admin/admin-open-admin-links.js',
    'cabinets/tk/admin/admin-max-post-status-label.js',
    'cabinets/tk/admin/admin-max-post-status-label-b.js',
    'cabinets/tk/admin/admin-read-max-post-editor-form.js',
    'cabinets/tk/admin/admin-wire-marketing-max-controls.js',
    'cabinets/tk/admin/admin-set-social-notice.js',
    'cabinets/tk/admin/admin-fin-filter-num.js',
    'cabinets/tk/admin/admin-wire-fin-rule-buttons.js',
    'cabinets/tk/admin/admin-open-catalogs.js',
  ];

  var ACCOUNTANT_BLOCKS = [
    'cabinets/tk/roles/accountant/blocks/invoices-debts/accountant-billing-ui.js',
  ];

  var DIRECTOR_BLOCKS = [
    'cabinets/tk/roles/director/blocks/staff-roles/director-staff-roles-stub.js',
    'cabinets/tk/roles/director/blocks/staff-roles/director-admin-card.js',
  ];

  function injectDirectorBlocksBeforeAdmin(files) {
    var ai = files.indexOf('admin.js');
    if (ai < 0) return files;
    var insert = DIRECTOR_BLOCKS.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, ai).concat(insert, files.slice(ai));
  }

  function injectAccountantBlocksBeforeAdmin(files) {
    var ai = files.indexOf('admin.js');
    if (ai < 0) return files;
    var insert = ACCOUNTANT_BLOCKS.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, ai).concat(insert, files.slice(ai));
  }

  function injectLogistBlocksBeforeAdmin(files) {
    var ai = files.indexOf('admin.js');
    if (ai < 0) return files;
    var insert = LOGIST_INBOX.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, ai).concat(insert, files.slice(ai));
  }

  var OWNER_DRIVER_CABINET = [
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part01-state.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part01-fleet.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part02-views.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part02-fuel.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part03.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part04-views.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part04-earnings.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part04-return.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part05-counterparty.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part05-exchange.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part06.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part06-requisites.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part07-orders.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part07-vehicle.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part08.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part09.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part09-b.js',
    'cabinets/owner-driver/blocks/owner-driver-cabinet-part10.js',
  ];

  function injectOwnerDriverBeforeStub(files) {
    var oi = files.indexOf('owner-driver.js');
    if (oi < 0) return files;
    var insert = OWNER_DRIVER_CABINET.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, oi).concat(insert, files.slice(oi));
  }

  var DRIVER_EMPLOYEE = [
    'core/driver/driver-odometer-input.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part01-exit.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part01-session.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part02.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part02-b.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part03.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part04.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part05-enter.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part05-chat.js',
    'cabinets/driver-employee/blocks/driver-closed-shift-waybill.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part06.js',
    'cabinets/driver-employee/blocks/driver-workday-queue.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part07-render.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part07-wire.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part08-restore.js',
    'cabinets/driver-employee/blocks/driver-order-step-guard.js',
    'cabinets/driver-employee/blocks/driver-shift-close-guard.js',
    'cabinets/driver-employee/blocks/driver-cancelled-orders.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part08-shift.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part09-open-shift.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part09-input.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part10-steps.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part10-odo.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part11.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part12-close-shift.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part12-eto-fuel.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part12-close-fuel.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part13-close.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part13-after.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part14-order.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part14-cabinet.js',
    'cabinets/driver-employee/blocks/driver-payroll-card.js',
    'cabinets/driver-employee/blocks/driver-orders-closed-list.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part15.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part16-orders.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part16-history.js',
    'cabinets/driver-employee/blocks/driver-cabinet-part17.js',
    'cabinets/driver-employee/blocks/driver-med-first.js',
    'cabinets/driver-employee/blocks/driver-prev-day-shift.js',
    'cabinets/driver-employee/blocks/driver-open-shift-runtime.js',
    'cabinets/driver-employee/blocks/driver-trip-guards.js',
    'cabinets/driver-employee/blocks/driver-shift-nudge-eto.js',
    'cabinets/driver-employee/blocks/driver-order-helpers.js',
    'cabinets/driver-employee/blocks/driver-km-eto-autoclose.js',
    'cabinets/driver-employee/blocks/driver-sync-refresh.js',
    'cabinets/driver-employee/blocks/driver-unified-ui.js',
    'cabinets/driver-employee/blocks/driver-company-data-guard.js',
  ];

  function injectDriverEmployeeBeforeDriver(files) {
    var di = files.indexOf('driver.js');
    if (di < 0) return files;
    var insert = DRIVER_EMPLOYEE.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, di).concat(insert, files.slice(di));
  }

  var CUSTOMER_CABINET_BLOCKS = [
    'cabinets/customer/blocks/orders-chat/customer-order-chat-constants.js',
    'cabinets/customer/blocks/orders-chat/customer-order-draft-storage.js',
    'cabinets/customer/blocks/orders-chat/customer-order-draft-ui-submit.js',
    'cabinets/customer/blocks/orders-chat/customer-order-draft-ui-draft.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-state-mode.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-history-helpers.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-cargo-items.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-cargo-compose.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-body-methods.js',
    'cabinets/customer/blocks/orders-chat/customer-order-chat-core.js',
    'cabinets/customer/blocks/orders-chat/customer-order-chat-form.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-render.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-compose-input.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-compose-update.js',
    'cabinets/customer/blocks/orders-chat/customer-chat-init.js',
    'cabinets/customer/blocks/portal/customer-portal-part01-resolve.js',
    'cabinets/customer/blocks/portal/customer-portal-part01-tabs.js',
    'cabinets/customer/blocks/portal/customer-portal-profile-tab.js',
    'cabinets/customer/blocks/portal/customer-portal-part02-badges.js',
    'cabinets/customer/blocks/portal/customer-portal-part02-gate.js',
    'cabinets/customer/blocks/portal/customer-portal-part03-login.js',
    'cabinets/customer/blocks/portal/customer-portal-part03-orders.js',
    'cabinets/customer/blocks/portal/customer-portal-part04-notify.js',
    'cabinets/customer/blocks/portal/customer-portal-part04-repeat.js',
    'cabinets/customer/blocks/portal/customer-portal-part05-repeat.js',
    'cabinets/customer/blocks/portal/customer-portal-part05-datecal.js',
    'cabinets/customer/blocks/portal/customer-portal-part06-methods.js',
    'cabinets/customer/blocks/portal/customer-portal-part06-checklist.js',
    'cabinets/customer/blocks/portal/customer-portal-part07.js',
    'cabinets/customer/blocks/portal/customer-portal-part08-cargo.js',
    'cabinets/customer/blocks/portal/customer-portal-part08-route.js',
    'cabinets/customer/blocks/portal/customer-portal-part09.js',
    'cabinets/customer/blocks/portal/customer-portal-part10-form.js',
    'cabinets/customer/blocks/portal/customer-portal-part10-catalog.js',
    'core/vehicle-autopick/vap-classes.js',
    'core/vehicle-autopick/vap-presets.js',
    'core/vehicle-autopick/vap-questions.js',
    'core/vehicle-autopick/vap-pick.js',
    'core/vehicle-autopick/vap-to-order.js',
    'core/vehicle-autopick/vap-ui-cust.js',
    'cabinets/customer/blocks/portal/customer-portal-part11.js',
    'cabinets/customer/blocks/portal/customer-portal-part12-render.js',
    'cabinets/customer/blocks/portal/customer-portal-part12-lists.js',
    'cabinets/customer/blocks/portal/customer-portal-part13-errors.js',
    'cabinets/customer/blocks/portal/customer-portal-part13-submit.js',
    'cabinets/customer/blocks/portal/customer-portal-part14.js',
    'cabinets/customer/blocks/portal/customer-portal-part15.js',
    'cabinets/customer/blocks/portal/customer-portal-part16-parties.js',
    'cabinets/customer/blocks/portal/customer-portal-part17-autofill.js',
    'cabinets/customer/blocks/portal/customer-portal-part18-counterparties.js',
    'cabinets/customer/blocks/portal/customer-portal-helpers.js',
    'cabinets/customer/blocks/portal/customer-sync-refresh.js',
  ];

  function injectCustomerBlocksBeforeCustomer(files) {
    var ci = files.indexOf('customer.js');
    if (ci < 0) return files;
    var insert = CUSTOMER_CABINET_BLOCKS.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, ci).concat(insert, files.slice(ci));
  }

  var STAFF_COMPLIANCE = [
    'cabinets/tk/roles/mechanic/blocks/compliance/mechanic-compliance.js',
    'cabinets/tk/roles/medic/blocks/compliance/medic-compliance.js',
    'cabinets/tk/roles/medic/blocks/compliance/medic-compliance-dialog.js',
    'cabinets/tk/shared/staff/staff-cabinet-core.js',
    'cabinets/tk/shared/staff/staff-cabinet-profile.js',
  ];

  function injectStaffComplianceBeforeStaffCabinet(files) {
    var si = files.indexOf('staff-cabinet.js');
    if (si < 0) return files;
    var insert = STAFF_COMPLIANCE.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, si).concat(insert, files.slice(si));
  }

  /* Функции store.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД store.js (его код при загрузке может звать их). */
  var STORE_PARTS = [
    'core/store/store-session-expired-notice.js',
    'core/store/store-path-entry-login-screen-id.js',
    'core/store/store-armada-dedicated-customer-entry-url.js',
    'core/store/store-suggest-addresses.js',
    'core/store/store-uuid.js',
    'core/store/store-tariff-rule-ui-group.js',
    'core/store/store-tariff-rule-ui-group-b.js',
    'core/store/store-finance-from-tariff-rule.js',
    'core/store/store-show-after-splash.js',
    'core/store/store-show-after-splash-b.js',
    'core/store/store-migrate-marketing-social.js',
    'core/store/store-merge-unique-addresses.js',
    'core/store/store-append-customer-portal-lead.js',
    'core/store/store-armada-auto-epoch-reset-guard.js',
    'core/store/store-snapshot-for-local-storage.js',
    'core/store/store-snapshot-for-local-storage-b.js',
    'core/store/store-route-templates-for-space.js',
    'core/store/store-ensure-own-company-for-space.js',
    'core/store/store-driver-invite.js',
    'core/store/store-armada-api-create-driver-invite.js',
    'core/store/store-armada-api-create-driver-invite-b.js',
    'core/store/store-own-company-for-admin-id.js',
    'core/store/store-create-space-for-admin.js',
    'core/store/store-migrate-spaces.js',
    'core/store/store-lookup-party-by-inn-api-fns.js',
    'core/store/store-local-cache-scope-space-ids.js',
    'core/store/store-migrate-armada-api-token-storage.js',
    'core/store/store-remember-armada-api-auth-opts.js',
    'core/store/store-armada-reconcile-admin-cabinet-local-state.js',
    'core/store/store-refresh-admin-list-for-login.js',
    'core/store/store-armada-api-login.js',
    'core/store/store-armada-api-verify-driver.js',
    'core/store/store-armada-state-etag-get.js',
    'core/store/store-armada-state-etag-get-b.js',
    'core/store/store-armada-after-server-state-fetch.js',
    'core/store/store-armada-after-server-state-fetch-b.js',
    'core/store/store-armada-customer-must-not-patch-state.js',
    'core/store/store-admin-order-pushable.js',
    'core/store/store-armada-admin-order-cache-scope-key.js',
    'core/store/store-sync-admin-orders-shifts.js',
    'core/store/store-fleet-vehicle-body-type-for-api.js',
    'core/store/store-fleet-vehicle-body-type-for-api-b.js',
    'core/store/fleet-delete-api.js',
    'core/store/store-sync-admin-fleet-entities-from-state.js',
    'core/store/store-tenant-item-sig.js',
    'core/store/store-documents-item-sig.js',
    'core/store/store-sync-admin-documents.js',
    'core/sync/core/scor-state-push-dedupe.js',
    'core/store/store-state-push-payload-is-service-meta-only.js',
    'core/store/store-ensure-public-transport-catalog-from-api.js',
  ];

  /* Функции order-documents.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД order-documents.js. */
  var ORDER_DOCS_PARTS = [
    'core/order-documents/odoc-doc-status-label.js',
    'core/order-documents/odoc-order-sts-text.js',
    'core/order-documents/odoc-order-vehicle-req-doc-html.js',
    'core/fleet/vehicle-ownership.js',
    'core/order-documents/odoc-paper-tn-form.js',
    'core/order-documents/odoc-paper-tn-form-b.js',
    'core/order-documents/odoc-build-order-doc-body.js',
    'core/order-documents/odoc-order-doc-print-html.js',
    'core/order-documents/odoc-share-preload.js',
    'core/order-documents/odoc-share-doc.js',
    'core/order-documents/odoc-mark-framework-contract-paper-signed.js',
    'core/order-documents/odoc-order-driver-vehicle-docs-text-data.js',
    'core/order-documents/odoc-sync-order-docs-on-assign.js',
    'core/order-documents/odoc-send-customer-document-email.js',
    'core/order-documents/odoc-admin-orders-for-docs.js',
  ];

  /* Функции etrn.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД etrn.js. */
  var ETRN_PARTS = [
    'core/etrn/etrn-order-legs-identity.js',
    'core/etrn/etrn-order-legs-model.js',
    'core/etrn/etrn-order-legs-ui.js',
    'core/etrn/etrn-etrn-persist-order.js',
    'core/etrn/etrn-etrn-persist-order-b.js',
    'core/etrn/etrn-order-lifecycle-status-issues.js',
    'core/etrn/etrn-order-etrn-section-html.js',
    'core/ezz/ezz-order-html.js',
    'core/ezz/ezz-auto-sync.js',
    'core/etrn/etrn-driver-active-etrn-orders.js',
    'core/etrn/etrn-driver-nep.js',
    'core/etrn/etrn-customer-can-sign-etrn-t1.js',
    'core/etrn/etrn-customer-etrn-t1-banner-html.js',
    'core/etrn/etrn-customer-etrn-t1-banner-html-b.js',
    'core/etrn/etrn-ensure-order-loaded-for-shipper-etrn-t1.js',
    'core/etrn/etrn-create-etrn-for-order.js',
    'core/etrn/etrn-order-legs-portal-customer.js',
    'core/etrn/etrn-order-legs-portal-driver.js',
  ];

  /* Функции admin-runs.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-runs.js. */
  var ADMIN_RUNS_PARTS = [
    'core/admin-runs/aruns-admin-runs-step-icon.js',
    'core/admin-runs/aruns-admin-runs-scenario-key.js',
    'core/admin-runs/aruns-admin-runs-bind-long-press.js',
    'core/admin-runs/aruns-admin-runs-bind-list-interactions.js',
    'core/admin-runs/aruns-admin-runs-tasks-working-now-html.js',
    'core/admin-runs/aruns-admin-runs-tasks-list-html.js',
    'core/admin-runs/aruns-render-admin-runs.js',
  ];

  /* Функции billing.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД billing.js. */
  var BILLING_PARTS = [
    'core/billing/billing-billing-root.js',
    'core/billing/billing-billing-guard-customer-portal-create.js',
    'core/billing/billing-maybe-apply-exchange-commission.js',
    'core/billing/billing-billing-snapshot-slice.js',
  ];

  /* Функции admin-docs.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-docs.js. */
  var ADMIN_DOCS_PARTS = [
    'core/admin-docs/admin-docs-admin-docs-space-id.js',
    'core/admin-docs/admin-docs-admin-docs-constructor-catalog.js',
    'core/admin-docs/admin-docs-admin-docs-constructor-panel.js',
    'core/admin-docs/admin-docs-refresh-admin-docs-constructor-preview.js',
    'core/admin-docs/admin-docs-wire-admin-docs-panel.js',
    'core/admin-docs/admin-docs-advance-summary.js',
    'core/admin-docs/admin-docs-actions-summary.js',
  ];

  /* Функции admin-cabinet-settings.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-cabinet-settings.js. */
  var ADMIN_CABINET_SETTINGS_PARTS = [
    'core/admin-cabinet-settings/admin-cabine-cabinet-counterparties-in-scope.js',
    'core/admin-cabinet-settings/admin-cabine-open-cabinet-settings.js',
    'core/admin-cabinet-settings/cab-staff-table.js',
    'core/admin-cabinet-settings/cab-staff-mobile-form.js',
    'core/admin-cabinet-settings/cab-staff-mobile.js',
    'core/admin-cabinet-settings/cab-billing-tenant.js',
    'core/admin-cabinet-settings/cab-cp-debts.js',
    'core/admin-cabinet-settings/admin-cabine-cabinet-submit-staff-member-form.js',
    'core/admin-cabinet-settings/admin-cabine-render-cabinet-settings-fleet.js',
    'core/admin-cabinet-settings/admin-cabine-open-counterparty-editor.js',
    'core/admin-cabinet-settings/admin-cabine-cabinet-settings-back-target-for-catalog.js',
  ];

  /* Функции operator-letters.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД operator-letters.js. */
  var OPERATOR_LETTERS_PARTS = [
    'core/operator-letters/operator-let-is-operator-letter-id.js',
    'core/operator-letters/operator-let-is-operator-letter-id-b.js',
    'core/operator-letters/operator-let-set-operator-letter-body.js',
    'core/operator-letters/operator-let-operator-letter-print-css.js',
  ];

  /* Функции space-modules.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД space-modules.js. */
  var SPACE_MODULES_PARTS = [
    'core/space-modules/space-module-default-platform-entitlements.js',
    'core/space-modules/space-module-resolve-space-modules.js',
    'core/space-modules/space-module-owner-driver-record-from-jwt-claims.js',
  ];

  /* Функции customer-invoice.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД customer-invoice.js. */
  var CUSTOMER_INVOICE_PARTS = [
    'core/customer-invoice/customer-inv-issued.js', 'core/customer-invoice/customer-inv-normalize-company-bank.js',
    'core/customer-invoice/customer-inv-customer-invoices-for-portal.js',
    'core/customer-invoice/customer-inv-tochka-both-html.js',
    'core/customer-invoice/customer-inv-admin-order-invoice-block-html.js',
    'core/customer-invoice/customer-inv-issue-actions.js', 'core/customer-invoice/customer-inv-tochka-pdf.js',
  ];

  /* Функции admin-cabinet-theme.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-cabinet-theme.js. */
  var ADMIN_CABINET_THEME_PARTS = [
    'core/admin-cabinet-theme/admin-cabine-cabinet-theme-space-id.js',
    'core/admin-cabinet-theme/admin-cabine-cabinet-theme-preview.js',
    'core/admin-cabinet-theme/admin-cabine-render-cabinet-settings-theme.js',
    'core/admin-cabinet-theme/act-form-wire2.js',
    'core/admin-cabinet-theme/act-form-wire2-b.js',
    'core/admin-cabinet-theme/act-wire1.js',
    'core/admin-cabinet-theme/admin-cabine-open-cabinet-theme-from-owner.js',
  ];

  /* Функции invoice-payments.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД invoice-payments.js. */
  var INVOICE_PAYMENTS_PARTS = [
    'core/invoice-payments/invoice-paym-kop-to-rub.js',
    'core/invoice-payments/invoice-paym-admin-order-invoice-payments-html.js',
    'core/invoice-payments/invoice-paym-render-admin-customer-debts.js',
  ];

  /* Функции doc-expiry.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД doc-expiry.js. */
  var DOC_EXPIRY_PARTS = [
    'core/doc-expiry/doc-expiry-normalize-doc-expiry-reminders.js',
    'core/doc-expiry/doc-expiry-doc-expiry-collect-alerts.js',
    'core/doc-expiry/doc-expiry-doc-expiry-collect-alerts-b.js',
  ];

  /* Функции doc-templates.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД doc-templates.js. */
  var DOC_TEMPLATES_PARTS = [
    'core/doc-templates/doc-template-doc-templates-root.js',
    'core/doc-templates/doc-template-doc-templates-root-b.js',
    'core/doc-templates/doc-template-substitute-doc-template.js',
  ];

  /* Функции admin-plans-scenarios.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-plans-scenarios.js. */
  var ADMIN_PLANS_SCENARIOS_PARTS = [
    'core/admin-plans-scenarios/admin-plans--plans-scenario-chains-url.js',
    'core/admin-plans-scenarios/admin-plans--plans-scenario-render-chains-html.js',
  ];

  /* Функции contracts.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД contracts.js. */
  var CONTRACTS_PARTS = [
    'core/contracts/contracts-normalize-contract-payment-terms.js',
    'core/contracts/contracts-normalize-contract-payment-terms-expiry.js',
    'core/contracts/contracts-migrate-contracts-registry.js',
  ];

  /* Функции contracts-ui.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД contracts-ui.js. */
  var CONTRACTS_UI_PARTS = [
    'core/contracts-ui/contracts-ui-contract-catalog-space-id.js',
    'core/contracts-ui/contracts-ui-open-contract-editor.js',
    'core/contracts-ui/contracts-ui-order-contracts-detail.js',
  ];

  /* Функции fleet-crew-journal.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД fleet-crew-journal.js. */
  var FLEET_CREW_JOURNAL_PARTS = [
    'core/fleet-crew-journal/fleet-crew-j-ensure-fleet-crew-journal-store.js',
    'core/fleet-crew-journal/fleet-crew-j-record-fleet-crew-from-waybill.js',
  ];

  /* Функции compliance-journals.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД compliance-journals.js. */
  var COMPLIANCE_JOURNALS_PARTS = [
    'core/compliance-journals/compliance-j-ensure-tech-control-journal-store.js',
    'core/compliance-journals/compliance-j-medical-journal-data-rows.js',
  ];

  /* Функции shift-line-admission.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД shift-line-admission.js. */
  var SHIFT_LINE_ADMISSION_PARTS = [
    'core/shift-line-admission/shift-line-a-shift-compliance-marked-by.js',
    'core/shift-line-admission/shift-line-a-shift-line-admission-refresh.js',
  ];

  /* Функции admin-journals-ui.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-journals-ui.js. */
  var ADMIN_JOURNALS_UI_PARTS = [
    'core/admin-journals-ui/admin-journa-format-journal-date-time.js',
    'core/admin-journals-ui/admin-journa-admin-journal-open-drawer.js',
  ];

  /* Функции waybill-doc.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД waybill-doc.js. */
  var WAYBILL_DOC_PARTS = [
    'core/waybill-doc/waybill-doc-waybill-day-key.js',
    'core/waybill-doc/waybill-doc-print-390.js',
    'core/waybill-doc/waybill-doc-waybill-journal-rows.js',
  ];

  /* Функции shift-eto-review.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД shift-eto-review.js. */
  var SHIFT_ETO_REVIEW_PARTS = [
    'core/shift-eto-review/shift-eto-re-shift-eto-defect-keys.js',
    'core/shift-eto-review/shift-eto-re-tech-review.js',
    'core/shift-eto-review/shift-eto-re-wire-shift-tech-review-overlay.js',
  ];

  /* Функции cabinets/shared/overload-warning.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД cabinets/shared/overload-warning.js. */
  var OVERLOAD_WARNING_PARTS = [
    'core/overload-warning/overload-overload-esc.js',
    'core/overload-warning/overload-overload-build-ack.js',
  ];

  /* Функции store.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД store.js. */
  var STORE_REST_PARTS = [
    'core/store/store3-is-gaz33104-valdai.js',
    'core/store/store3-customer-kp-page-url.js',
    'core/store/store3-body-type-match-meta.js',
    'core/store/store3-normalize-finance.js',
    'core/store/store3-vehicle-in-catalog-scope.js',
    'core/store/store-head-1.js', // начало store.js (пачка 36, порядок важен)
    'core/store/store-head-2.js', // начало store.js (пачка 36, порядок важен)
    'core/store/store-head-3.js', // начало store.js (пачка 36, порядок важен)
  ];

  /* Функции cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */
  var LOGIST_DAY_TIMELINE_PARTS = [
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-day-tl-fr.js',
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-short-route-label.js',
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-admin-day-timeline-now-pct.js',
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-apply-day-tl-move.js',
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-wire-day-tl-drag.js',
    'cabinets/tk/roles/logist/blocks/eto-board/day-timeline/dtl-render-admin-day-timeline-board.js',
  ];

  /* Функции openDetail (cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js), разнесённые по частям (пачка 21) — сразу ПЕРЕД cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js. */
  var LOGIST_ORDER_DETAIL_PARTS = [
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-route-editor.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-form-a.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-form-b.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-form-c.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-wire-1.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-wire-2.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-order-check.js',
    'day-check/day-check.js',
    'fuel/fuel-manual-add.js', 'fuel/fuel-manual-form.js',
    'fuel/fuel-screen.js',
    'tasks/tasks-invoices.js', 'tasks/tasks-closed-extra.js', 'tasks/tasks-calc-action.js', 'tasks/tasks-server.js', 'tasks/tasks-screen.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-time-statuses.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-cards.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-money-compact.js', 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-money-brief.js', 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-overview-compact.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-docs-tile.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-closed-lock.js',
    'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-save.js',
  ];

  /* Функции fleet-rates.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД fleet-rates.js. */
  var FLEET_RATES_PARTS = [
    'core/fleet-rates/frates-set-catalog-tariff-rules.js',
    'core/fleet-rates/frates-shift-option-to-company-format.js',
    'core/fleet-rates/frates-rates-entry-to-legacy-rates.js',
    'core/fleet-rates/frates-normalize-company-policies.js',
    'core/fleet-rates/frates-city-base-for-order-pricing.js',
    'core/fleet-rates/frates-build-customer-quote-variants.js',
    'core/fleet-rates/frates-market-rates-for-body-type.js',
  ];

  /* Функции epd-sign.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД epd-sign.js. */
  var EPD_SIGN_PARTS = [
    'core/epd-sign/epds-ensure-epd-sign-state.js',
    'core/epd-sign/epds-epd-show-operator-fallback.js',
    'core/epd-sign/epds-open-epd-titul-sign-sandbox-panel.js',
    'core/epd-sign/epds-epd-kontur-connect-card-html.js',
  ];

  /* Функции onboarding.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД onboarding.js. */
  var ONBOARDING_PARTS = [
    'core/onboarding/onb-user-suffix.js',
    'core/onboarding/onb-tour-positioning.js',
    'core/onboarding/onb-position-tooltip.js',
    'core/onboarding/onb-show-roles-welcome.js',
  ];

  /* Функции vehicle-catalog-ui.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД vehicle-catalog-ui.js. */
  var VEHICLE_CATALOG_UI_PARTS = [
    'core/vehicle-catalog-ui/vcat-vehicle-catalog-type.js',
    'core/vehicle-catalog-ui/vcat-set-add-field-locked.js',
    'core/vehicle-catalog-ui/vcat-wire-vehicle-catalog-picker.js',
  ];

  /* Функции fleet-rates-ui.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД fleet-rates-ui.js. */
  var FLEET_RATES_UI_PARTS = [
    'core/fleet-rates-ui/fru-fru-esc.js',
    'core/fleet-rates-ui/fru-wire-vehicle-card.js',
    'core/fleet-rates-ui/fru-wire-vehicle-card-b.js',
    'core/fleet-rates-ui/fru-wire-catalog-tariff-rules.js',
    'core/fleet-rates-ui/fru-bind-company-rates-mount.js',
  ];

  /* Функции core/order/order-guards.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/order/order-guards.js. */
  var ORDER_GUARDS_PARTS = [
    'core/order/guards/ogd-admin-order-past-pickup.js',
    'core/order/guards/ogd-merge-order-fields.js',
    'core/order/guards/ogd-armada-active-driver-name.js',
  ];

  /* Функции core/order/order-model.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/order/order-model.js. */
  var ORDER_MODEL_PARTS = [
    'core/order/model/omd-quote-body-cargo-multiplier.js',
    'core/order/model/omd-suggest-customer-order-price.js',
    'core/order/model/omd-build-create-draft-from-form.js',
  ];

  /* Функции admin.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin.js. */
  var ADMIN_PARTS = [
    'core/admin/adm-admin-orders-default-view.js',
    'core/admin/adm-mobile-compact.js',
    'core/admin/adm-landing-today.js',
    'core/admin/adm-render-admin.js',
    'core/admin/adm-render-admin-list.js',
    'core/admin/adm-sync-fleet-vehicles-from-editor.js',
  ];

  /* Функции admin-plans.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-plans.js. */
  var ADMIN_PLANS_PARTS = [
    'core/admin-plans/apl-admin-plans-url.js',
    'core/admin-plans/apl-render-admin-plans.js',
  ];

  /* Функции app.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД app.js. */
  var APP_REST_PARTS = [
    'core/app/app2-upsert-shift.js',
    'core/app/app2-upsert-shift-b.js',
    'core/app/app2-armada-notify-active.js',
    'core/app/app-head-1.js', // начало app.js (порядок важен)
  ];

  /* Функции openVehicleCard (cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js), разнесённые по частям (пачка 27) — сразу ПЕРЕД cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js. */
  var LOGIST_VEHICLE_CARD_PARTS = [
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-data-form.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-card-head.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-form-html.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-form-docs.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-form-own.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-schedule-html.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-form-park.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-rates-html.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-form-rates.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-wire-1.js',
    'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-wire-2.js',
  ];

  /* Функции catalogCompanyEditorOpen (cabinets/tk/shared/catalogs/catalog-company-editor.js), разнесённые по частям (пачка 28) — сразу ПЕРЕД cabinets/tk/shared/catalogs/catalog-company-editor.js. */
  var CATALOG_COMPANY_EDITOR_PARTS = [
    'cabinets/tk/shared/catalogs/company-editor/cce-card-head.js',
    'cabinets/tk/shared/catalogs/company-editor/cce-form-html.js',
    'cabinets/tk/shared/catalogs/company-editor/cce-paints.js',
    'cabinets/tk/shared/catalogs/company-editor/cce-wire.js',
    'cabinets/tk/shared/catalogs/company-editor/cce-save.js',
  ];

  /* Функции cabinets/customer/blocks/orders-chat/customer-chat-render.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД cabinets/customer/blocks/orders-chat/customer-chat-render.js. */
  var CUSTOMER_CHAT_RENDER_PARTS = [
    'cabinets/customer/blocks/orders-chat/chat-render/ccr-customer-chat-summary-html.js',
    'cabinets/customer/blocks/orders-chat/chat-render/ccr-customer-chat-wire-widgets.js',
    'cabinets/customer/blocks/orders-chat/chat-render/ccr-customer-chat-wire-widgets2.js',
  ];

  /* Функции themes.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД themes.js. */
  var THEMES_PARTS = [
    'core/themes/thm-data-1.js',
    'core/themes/thm-data-2.js',
    'core/themes/thm-th-lum.js',
    'core/themes/thm-theme-query.js',
    'core/themes/thm-normalize-space-theme-config.js',
    'core/themes/thm-paint-brand.js',
    'core/themes/thm-armada-resolve-portal-carrier-space.js',
    'core/themes/thm-armada-paint-admin-entry-carrier.js',
    'core/themes/thm-contrast-labels.js',
    'core/themes/thm-armada-suggest-readable-accent.js',
  ];

  /* Функции order-public.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД order-public.js. */
  var ORDER_PUBLIC_PARTS = [
    'core/order-public/opub-qs.js',
    'core/order-public/opub-refresh-height-law-warn.js',
    'core/order-public/opub-validate.js',
    'core/order-public/opub-wire.js',
  ];

  /* Функции core/sync/sync-core.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/sync/sync-core.js. */
  var SYNC_CORE_PARTS = [
    'core/sync/core/scor-mark-local-vehicle-pending.js',
    'core/sync/core/scor-snapshot-for-api-push.js',
    'core/sync/core/scor-init-cloud-sync.js',
    'core/sync/core/scor-pull-remote-updates.js',
  ];

  /* Функции admin-profile.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-profile.js. */
  var ADMIN_PROFILE_PARTS = [
    'core/admin-profile/aprof-find-admin-record.js',
    'core/admin-profile/aprof-render-admin-profile.js',
  ];

  /* Функции fleet-body-height.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД fleet-body-height.js. */
  var FLEET_BODY_HEIGHT_PARTS = [
    'core/fleet-body-height/fbh-num-pos.js',
  ];

  /* Функции vehicle-podbor.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД vehicle-podbor.js. */
  var VEHICLE_PODBOR_PARTS = [
    'core/vehicle-podbor/vpod-order-cargo-items-total-kg.js',
  ];

  /* №183: обработчик отказа «машина занята» — сразу ПЕРЕД core/sync/sync-entity.js (при выкладке вклеивается в него, без лишнего запроса). */
  var SYNC_ENTITY_PARTS = [
    'core/sync/shift-vehicle-busy.js',
    /* Функции core/sync/sync-entity.js, перенесённые без изменений (фаза 7.4, пачка 35) */
    'core/sync/entity/sent-persist-staff-member-immediate.js',
    'core/sync/entity/sent-persist-admin-order-immediate.js',
    'core/sync/entity/sent-flush-customer-portal-sync-queue.js',
    'core/sync/entity/sent-apply-shift-api-response.js',
    'core/sync/entity/sent-persist-admin-fleet-entity-immediate.js',
    'core/sync/entity/sent-persist-order-etrn-immediate.js',
  ];

  /* Функции auth.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД auth.js. */
  var AUTH_PARTS = [
    'core/auth/auth-normalize-login-inn.js',
    'core/auth/auth-admin-login-for-verify-api.js',
    'core/auth/auth-login-admin.js',
    'core/auth/auth-migrate-admins.js',
    'core/auth/auth-wire-admin-login-handlers.js',
  ];

  /* Функции core/session/admin-auth.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/session/admin-auth.js. */
  var ADMIN_AUTH_PARTS = [
    'core/session/admin-auth/aauth-normalize-login-inn.js',
    'core/session/admin-auth/aauth-admin-login-for-verify-api.js',
    'core/session/admin-auth/aauth-login-admin.js',
    'core/session/admin-auth/aauth-migrate-admins.js',
  ];

  /* Функции core/session/auth-api.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/session/auth-api.js. */
  var AUTH_API_PARTS = [
    'core/session/auth-api/aapi-admin-armada-api-login-candidates.js',
    'core/session/auth-api/aapi-armada-api-set-admin-pin.js',
  ];

  /* Функции admin-super-cabinet-picker.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-super-cabinet-picker.js. */
  var ADMIN_SUPER_CABINET_PICKER_PARTS = [
    'core/admin-super-picker/asp-super-admin-picker-show-test.js',
    'core/admin-super-picker/asp-paint-super-cabinet-picker.js',
  ];

  /* Функции super-state-sync.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД super-state-sync.js. */
  var SUPER_STATE_SYNC_PARTS = [
    'core/super-state-sync/sss-armada-super-session-active.js',
    'core/super-state-sync/sss-armada-super-load-globals.js',
    'core/super-state-sync/sss-armada-super-fetch-order-full-from-api.js',
  ];

  /* Функции admin-super-elevate.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-super-elevate.js. */
  var ADMIN_SUPER_ELEVATE_PARTS = [
    'core/admin-super-elevate/ase-super-capable-admin.js',
    'core/admin-super-elevate/ase-wire-admin-super-elevate-ui.js',
  ];

  /* Функции core/session/session-reconcile.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/session/session-reconcile.js. */
  var SESSION_RECONCILE_PARTS = [
    'core/session/reconcile/srec-armada-clear-role-sessions-except.js',
    'core/session/reconcile/srec-merge-admin-auth-from-remote.js',
  ];

  /* Функции core/session/driver-session.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД core/session/driver-session.js. */
  var DRIVER_SESSION_PARTS = [
    'core/session/driver/drs-save-driver-session.js',
    'core/session/driver/drs-do-login-driver-pin.js',
  ];

  /* Функции admin-entitlements.js, перенесённые без изменений (фаза 7.4) — сразу ПЕРЕД admin-entitlements.js. */
  var ADMIN_ENTITLEMENTS_PARTS = [
    'core/admin-entitlements/aent-open-admin-entitlements.js',
    'core/admin-entitlements/aent-entitlements-tables.js',
    'core/admin-entitlements/aent-wire-admin-entitlements-form.js',
    'core/admin-entitlements/aent-compact.js',
  ];

  /* Фаза 7.4: [исходный файл, его части] — части грузятся сразу ПЕРЕД исходным. Новый файл — одна строка. */
  var MOVED_PARTS = [
    ['order-documents.js', ORDER_DOCS_PARTS],
    ['etrn.js', ETRN_PARTS],
    ['admin-runs.js', ADMIN_RUNS_PARTS],
    ['billing.js', BILLING_PARTS],
    ['admin-docs.js', ADMIN_DOCS_PARTS],
    ['admin-cabinet-settings.js', ADMIN_CABINET_SETTINGS_PARTS],
    ['operator-letters.js', OPERATOR_LETTERS_PARTS],
    ['space-modules.js', SPACE_MODULES_PARTS],
    ['customer-invoice.js', CUSTOMER_INVOICE_PARTS],
    ['admin-cabinet-theme.js', ADMIN_CABINET_THEME_PARTS],
    ['invoice-payments.js', INVOICE_PAYMENTS_PARTS],
    ['doc-expiry.js', DOC_EXPIRY_PARTS],
    ['doc-templates.js', DOC_TEMPLATES_PARTS],
    ['admin-plans-scenarios.js', ADMIN_PLANS_SCENARIOS_PARTS],
    ['contracts.js', CONTRACTS_PARTS],
    ['contracts-ui.js', CONTRACTS_UI_PARTS],
    ['fleet-crew-journal.js', FLEET_CREW_JOURNAL_PARTS],
    ['compliance-journals.js', COMPLIANCE_JOURNALS_PARTS],
    ['shift-line-admission.js', SHIFT_LINE_ADMISSION_PARTS],
    ['admin-journals-ui.js', ADMIN_JOURNALS_UI_PARTS],
    ['waybill-doc.js', WAYBILL_DOC_PARTS],
    ['shift-eto-review.js', SHIFT_ETO_REVIEW_PARTS],
    ['cabinets/shared/overload-warning.js', OVERLOAD_WARNING_PARTS],
    ['store.js', STORE_REST_PARTS],
    ['cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js', LOGIST_DAY_TIMELINE_PARTS],
    ['cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js', LOGIST_ORDER_DETAIL_PARTS],
    ['fleet-rates.js', FLEET_RATES_PARTS],
    ['epd-sign.js', EPD_SIGN_PARTS],
    ['onboarding.js', ONBOARDING_PARTS],
    ['vehicle-catalog-ui.js', VEHICLE_CATALOG_UI_PARTS],
    ['fleet-rates-ui.js', FLEET_RATES_UI_PARTS],
    ['core/order/order-guards.js', ORDER_GUARDS_PARTS],
    ['core/order/order-model.js', ORDER_MODEL_PARTS],
    ['admin.js', ADMIN_PARTS],
    ['admin-plans.js', ADMIN_PLANS_PARTS],
    ['app.js', APP_REST_PARTS],
    ['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js', LOGIST_VEHICLE_CARD_PARTS],
    ['cabinets/tk/shared/catalogs/catalog-company-editor.js', CATALOG_COMPANY_EDITOR_PARTS],
    ['cabinets/customer/blocks/orders-chat/customer-chat-render.js', CUSTOMER_CHAT_RENDER_PARTS],
    ['themes.js', THEMES_PARTS],
    ['order-public.js', ORDER_PUBLIC_PARTS],
    ['core/sync/sync-core.js', SYNC_CORE_PARTS],
    ['admin-profile.js', ADMIN_PROFILE_PARTS],
    ['fleet-body-height.js', FLEET_BODY_HEIGHT_PARTS],
    ['vehicle-podbor.js', VEHICLE_PODBOR_PARTS],
    ['core/sync/sync-entity.js', SYNC_ENTITY_PARTS],
    ['auth.js', AUTH_PARTS],
    ['core/session/admin-auth.js', ADMIN_AUTH_PARTS],
    ['core/session/auth-api.js', AUTH_API_PARTS],
    ['admin-super-cabinet-picker.js', ADMIN_SUPER_CABINET_PICKER_PARTS],
    ['super-state-sync.js', SUPER_STATE_SYNC_PARTS],
    ['admin-super-elevate.js', ADMIN_SUPER_ELEVATE_PARTS],
    ['core/session/session-reconcile.js', SESSION_RECONCILE_PARTS],
    ['core/session/driver-session.js', DRIVER_SESSION_PARTS],
    ['admin-entitlements.js', ADMIN_ENTITLEMENTS_PARTS],
  ];

  function injectMovedParts(files) {
    for (var i = 0; i < MOVED_PARTS.length; i++) files = injectPartsBefore(files, MOVED_PARTS[i][0], MOVED_PARTS[i][1]);
    return files;
  }

  function injectPartsBefore(files, target, parts) {
    var si = files.indexOf(target);
    if (si < 0) return files;
    var insert = parts.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, si).concat(insert, files.slice(si));
  }

  function injectStorePartsBeforeStore(files) {
    var si = files.indexOf('store.js');
    if (si < 0) return files;
    var insert = STORE_PARTS.filter(function (p) {
      return files.indexOf(p) < 0;
    });
    if (!insert.length) return files;
    return files.slice(0, si).concat(insert, files.slice(si));
  }

  function injectCoreModules(files) {
    return injectMovedParts(injectStorePartsBeforeStore(injectOwnerDriverBeforeStub(
      injectDriverEmployeeBeforeDriver(
      injectCustomerBlocksBeforeCustomer(
      injectStaffComplianceBeforeStaffCabinet(
        injectDirectorBlocksBeforeAdmin(
          injectAccountantBlocksBeforeAdmin(
            injectLogistBlocksBeforeAdmin(injectCoreBeforeApp(injectSessionCoreAfterStore(files))),
          ),
        ),
      ),
      ),
      ),
    )));
  }

  function dedicatedScreenId() {
    var p = (location.pathname || '').toLowerCase();
    if (/\/invite\.html$/i.test(p)) return null;
    if (/\/(a)(\/|$)/.test(p)) return 'admin-pin';
    if (/\/(o)(\/|$)/.test(p)) return 'owner-login';
    if (/\/(v)(\/|$)/.test(p)) return 'driver-login';
    if (/\/(z)(\/|$)/.test(p)) return 'customer-login';
    return null;
  }

  function showScreenEarly(id) {
    if (!id) return;
    if (typeof window.__armadaApplyEntryRoute === 'function') {
      window.__armadaApplyEntryRoute();
      return;
    }
    var target = document.getElementById(id);
    if (!target) return;
    var root = document.getElementById('shell') || document.querySelector('.phone');
    var screens = root ? root.querySelectorAll('.screen') : document.querySelectorAll('.phone > .screen');
    screens.forEach(function (s) {
      s.classList.remove('show');
    });
    target.classList.add('show');
  }

  showScreenEarly(dedicatedScreenId());
  (function disableEntryLoginUntilBoot() {
    var earlyId = dedicatedScreenId();
    if (earlyId === 'customer-login') {
      var custBtn = document.getElementById('cust-login-ok');
      if (custBtn) custBtn.disabled = true;
    }
    if (earlyId === 'driver-login') {
      var drvBtn = document.getElementById('drv-login-ok');
      if (drvBtn) drvBtn.disabled = true;
    }
    if (earlyId === 'owner-login') {
      var ownBtn = document.getElementById('owner-login-ok');
      if (ownBtn) ownBtn.disabled = true;
    }
    if (earlyId === 'admin-pin') {
      var admBtn = document.getElementById('pin-ok');
      if (admBtn) {
        admBtn.disabled = true;
        admBtn.setAttribute('data-armada-boot-wait', '1');
        var prevLabel = admBtn.textContent || 'Войти';
        admBtn.textContent = 'Загрузка…';
        admBtn.dataset.armadaPrevLabel = prevLabel;
      }
    }
  })();

  var ROUTE_BOOT_MANIFEST = [
    'cabinets/boot/boot-shell-base.js',
    'cabinets/boot/boot-owner.js',
    'cabinets/boot/boot-driver.js',
    'cabinets/boot/boot-tk.js',
    'cabinets/boot/boot-customer.js',
    'cabinets/boot/boot-hub.js',
    'cabinets/boot/boot-invite.js',
  ];

  function bootShellRegistry() {
    return globalThis.ARMADA_BOOT_SHELL || null;
  }

  function shellRouteExtras(isO, isV, isA, isZ) {
    var boot = bootShellRegistry();
    if (!boot || !boot.routes) return [];
    if (isO) return boot.routes.owner || [];
    if (isV) return boot.routes.driver || [];
    if (isA) return boot.routes.tk || [];
    if (isZ) return boot.routes.customer || [];
    return boot.routes.hub || [];
  }

  function shellScripts() {
    var p = (location.pathname || '').toLowerCase();
    var isDriverInvite = /\/invite\.html$/i.test(p);
    if (isDriverInvite) return inviteScripts();
    var isV = /\/(v)(\/|$)/.test(p);
    var isO = /\/(o)(\/|$)/.test(p);
    var isA = /\/(a)(\/|$)/.test(p);
    var isZ = /\/(z)(\/|$)/.test(p);
    var boot = bootShellRegistry();
    var files = boot && boot.head ? boot.head.slice() : ['store.js', 'armada-live-events.js', 'plate-ru.js', 'billing.js'];
    var extra = shellRouteExtras(isO, isV, isA, isZ);
    for (var ri = 0; ri < extra.length; ri++) files.push(extra[ri]);
    var tail =
      boot && boot.tail
        ? boot.tail
        : [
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
          ];
    for (var ti = 0; ti < tail.length; ti++) files.push(tail[ti]);
    if (!globalThis.ARMADA_APP_BUILD) files.unshift('armada-build.js');
    injectThemesScript(files);
    return injectCoreModules(files);
  }

  function inviteScripts() {
    var boot = bootShellRegistry();
    var inv =
      boot && boot.invite
        ? boot.invite.slice()
        : [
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
    if (!globalThis.ARMADA_APP_BUILD) inv.unshift('armada-build.js');
    injectThemesScript(inv);
    return injectCoreModules(inv);
  }

  function customerInviteScripts() {
    var boot = bootShellRegistry();
    var inv = boot && boot.customerInvite ? boot.customerInvite.slice() : ['store.js', 'plate-ru.js', 'customer-invite.js'];
    if (!globalThis.ARMADA_APP_BUILD) inv.unshift('armada-build.js');
    injectThemesScript(inv);
    return injectCoreModules(inv);
  }

  function injectThemesScript(files) {
    if (files.indexOf('themes.js') >= 0) return;
    var abi = files.indexOf('armada-build.js');
    if (abi >= 0) files.splice(abi + 1, 0, 'themes.js');
    else files.unshift('themes.js');
  }

  function scriptBundle() {
    var tag = document.currentScript;
    var mode = (tag && tag.getAttribute('data-mode')) || BOOT_MODE;
    if (mode === 'invite') return inviteScripts();
    if (mode === 'customer-invite') return customerInviteScripts();
    return shellScripts();
  }

  function finishBoot() {
    window.__armadaBootDone = true;
    var early = dedicatedScreenId();
    // app.js boot() уже вошёл водителем (restoreDriverSession → enterAsDriver) — не перекрывать экраном входа
    if (early === 'driver-login' && document.querySelector('#driver.show')) return;
    if (early === 'owner-login' && document.querySelector('#driver.show')) return;
    if (early) {
      showScreenEarly(early);
      if (typeof applyEntrySkin === 'function') {
        try {
          applyEntrySkin(early);
        } catch (e) {
          console.warn('applyEntrySkin boot', e);
        }
      }
      if (early === 'admin-pin' && typeof wireAdminLoginHandlers === 'function') wireAdminLoginHandlers();
      if (early === 'owner-login' && typeof wireOwnerLoginHandlers === 'function') wireOwnerLoginHandlers();
      if (early === 'driver-login' && typeof wireDriverLoginHandlers === 'function') wireDriverLoginHandlers();
      if (early === 'admin-pin') {
        var loginBtn = document.getElementById('pin-ok');
        if (loginBtn) {
          loginBtn.disabled = false;
          if (loginBtn.getAttribute('data-armada-boot-wait') === '1') {
            loginBtn.textContent = loginBtn.dataset.armadaPrevLabel || 'Войти';
            loginBtn.removeAttribute('data-armada-boot-wait');
          }
        }
      }
      if (early === 'customer-login') {
        if (typeof wireCustomerPortal === 'function') wireCustomerPortal();
        var custLoginBtn = document.getElementById('cust-login-ok');
        if (custLoginBtn) custLoginBtn.disabled = false;
        if (typeof bootDedicatedCustomerEntry === 'function') {
          bootDedicatedCustomerEntry().catch(function () {
            if (typeof openCustomerLogin === 'function') openCustomerLogin({ clearSession: false });
          });
        }
      }
      if (early === 'driver-login') {
        if (typeof wireDriverLoginHandlers === 'function') wireDriverLoginHandlers();
        var drvLoginBtn = document.getElementById('drv-login-ok');
        if (drvLoginBtn) drvLoginBtn.disabled = false;
      }
      if (early === 'owner-login') {
        var ownLoginBtn = document.getElementById('owner-login-ok');
        if (ownLoginBtn) ownLoginBtn.disabled = false;
      }
      if (early === 'admin-pin' && typeof wireAdminSuperElevateUi === 'function') wireAdminSuperElevateUi();
      if (early === 'admin-pin' && typeof syncAdminSuperElevateChrome === 'function') syncAdminSuperElevateChrome();
      if (early === 'admin-pin' && typeof canAutoRestoreAdmin === 'function' && canAutoRestoreAdmin()) {
        if (typeof routeAdminAfterLogin === 'function') routeAdminAfterLogin();
        else {
          if (typeof show === 'function') show('admin');
          if (typeof renderAdmin === 'function') renderAdmin();
        }
        if (typeof syncAdminSuperElevateChrome === 'function') syncAdminSuperElevateChrome();
      } else if (
        early !== 'admin-pin' &&
        early !== 'customer-login' &&
        typeof openDedicatedEntryScreen === 'function'
      ) {
        if (
          !(early === 'owner-login' && typeof restoreOwnerDriverSession === 'function' && restoreOwnerDriverSession()) &&
          !(early === 'driver-login' && typeof restoreDriverSession === 'function' && restoreDriverSession())
        ) {
          openDedicatedEntryScreen();
        }
      }
      var splashEl = document.getElementById('splash');
      if (splashEl && splashEl.classList.contains('show') && typeof finishSplashOnce === 'function') {
        finishSplashOnce(function () {
          showScreenEarly(early);
        });
      }
      return;
    }
    setTimeout(function () {
      var sp = document.getElementById('splash');
      if (!sp || !sp.classList.contains('show') || window.__armadaSplashDone) return;
      if (typeof finishSplashOnce === 'function' && typeof armadaGoPublicLanding === 'function') {
        finishSplashOnce(armadaGoPublicLanding);
      } else if (typeof globalThis.armadaGoPublicLanding === 'function') {
        globalThis.armadaGoPublicLanding();
      }
    }, 6000);
  }

  /** Порциями: иначе из облачного Chromium десятки параллельных .js → обрыв ~24KB и зависание fetch к /armada-api. */
  var SCRIPT_LOAD_BATCH = 2;
  var SCRIPT_LOAD_TIMEOUT_MS = 120000;

  function loadOneScript(head, f, attempt) {
    return new Promise(function (resolve, reject) {
      var src = '/' + f + '?v=' + encodeURIComponent(APP_BUILD);
      if (attempt > 0) src += '&_r=' + String(attempt);
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      var timer = setTimeout(function () {
        timer = null;
        s.onload = s.onerror = null;
        reject(new Error('timeout ' + src));
      }, SCRIPT_LOAD_TIMEOUT_MS);
      s.onload = function () {
        if (timer) clearTimeout(timer);
        resolve();
      };
      s.onerror = function () {
        if (timer) clearTimeout(timer);
        reject(new Error('load ' + src));
      };
      head.appendChild(s);
    });
  }

  function loadScriptWithRetry(head, f) {
    return loadOneScript(head, f, 0).catch(function () {
      return loadOneScript(head, f, 1);
    }).catch(function (err) { console.error('АРМАДА boot-loader', err); });
  }

  function loadScriptsSequential(head, list) {
    if (!list.length) return Promise.resolve();
    return loadScriptWithRetry(head, list[0]).then(function () {
      return loadScriptsSequential(head, list.slice(1));
    });
  }

  function loadScriptsParallelOrdered(files) {
    if (!files.length) return Promise.resolve();
    var head = document.head || document.documentElement;
    var i = 0;
    function nextBatch() {
      if (i >= files.length) return Promise.resolve();
      if (files[i] === 'store.js') {
        var storeFile = files[i];
        i += 1;
        return loadScriptWithRetry(head, storeFile).then(function () {
          var sessionChain = [];
          while (i < files.length && String(files[i]).indexOf('core/session/') === 0) {
            sessionChain.push(files[i]);
            i += 1;
          }
          return loadScriptsSequential(head, sessionChain).then(nextBatch);
        });
      }
      var batch = files.slice(i, i + SCRIPT_LOAD_BATCH);
      i += SCRIPT_LOAD_BATCH;
      return Promise.all(batch.map(function (f) {
        return loadScriptWithRetry(head, f);
      })).then(nextBatch);
    }
    return nextBatch();
  }

  var bootHead = document.head || document.documentElement;
  armadaEnsureFreshBuild().then(function (fresh) {
    if (!fresh) return;
    return loadScriptsSequential(bootHead, ROUTE_BOOT_MANIFEST)
      .then(function () {
        return loadScriptsParallelOrdered(scriptBundle());
      })
      .then(finishBoot)
      .catch(function (err) {
        console.error('АРМАДА boot-loader', err);
        finishBoot();
      });
  });
})();
