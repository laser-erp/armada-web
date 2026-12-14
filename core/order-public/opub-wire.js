/* Функции из order-public.js (wire) — перенесено без изменений, фаза 7.4. Грузится ДО order-public.js. */

function wire() {
  form = qs('order-form');
  statusEl = qs('order-status');
  var params = readQuery();
  if (params.trackNumber && params.trackCode) {
    showGuestTrackStatus(params);
    return;
  }
  applyPageMeta(params);
  paintVtypes(normalizeVtype(params.vtype));
  syncOrderHeroTitle();
  if (form) form.addEventListener('submit', submitOrder);
  wireOrderFieldMessages();
  ['order-cargo-h', 'order-cargo-weight'].forEach(function (id) {
    var el = qs(id);
    if (el) el.addEventListener('input', refreshHeightLawWarn);
  });
  var unloadSame = qs('order-unload-phone-same');
  var loadPhone = qs('order-loading-phone');
  if (unloadSame) unloadSame.addEventListener('change', syncPublicUnloadPhoneFromLoad);
  if (loadPhone) {
    loadPhone.addEventListener('input', function () {
      if (unloadSame && unloadSame.checked) syncPublicUnloadPhoneFromLoad();
    });
  }
  var again = qs('order-again');
  if (again) again.addEventListener('click', resetForm);
  var dateEl = qs('order-date');
  var timeEl = qs('order-time');
  if (dateEl && !dateEl.value) {
    var now = new Date();
    dateEl.min = now.toISOString().slice(0, 10);
  }
  if (timeEl && !timeEl.min) timeEl.min = '00:00';
  if (dateEl) {
    dateEl.addEventListener('change', function () {
      var now = new Date();
      var today = now.toISOString().slice(0, 10);
      if (dateEl.value === today && timeEl) {
        var hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        timeEl.min = hm;
      } else if (timeEl) {
        timeEl.min = '00:00';
      }
    });
  }
}
