/* /v: внутренний сигнал (без текста водителю), если данных о компании (space) нет в локальном state.
 * 28.12.2026: при отсутствии space модули медосмотра/техконтроля считаются выключенными, водитель
 * работает дальше без блокировки. Для агента/разработчика пишем ошибку в console.error и в
 * существующий журнал opsLog (logOpsEvent), чтобы дефект был виден.
 * Только наблюдение; допуск и модули считаются в shift-line-admission.js. */
function driverCompanySpaceIdForGuard(shift) {
  var sid = '';
  try { if (shift && shift.spaceId) sid = String(shift.spaceId); } catch (_) {}
  if (!sid) {
    try { if (shift && typeof shiftSpaceId === 'function') sid = String(shiftSpaceId(shift) || ''); } catch (_) {}
  }
  if (!sid) {
    try {
      var tok = typeof armadaApiToken === 'function' ? armadaApiToken() : '';
      var p = tok && typeof decodeArmadaJwtPayload === 'function' ? decodeArmadaJwtPayload(tok) : null;
      if (p && p.spaceId) sid = String(p.spaceId);
    } catch (_) {}
  }
  return sid;
}

function driverCompanySpaceGuardMissing(shift) {
  var s = shift || null;
  if (!s) {
    try { if (typeof driverEtoShift === 'function') s = driverEtoShift(); } catch (_) {}
  }
  if (!s) {
    try { if (typeof state !== 'undefined' && state && state.shift) s = state.shift; } catch (_) {}
  }
  var list = [];
  try { if (typeof state !== 'undefined' && state && Array.isArray(state.spaces)) list = state.spaces; } catch (_) {}
  var sid = driverCompanySpaceIdForGuard(s);
  if (!sid) return list.length === 0;
  try { if (typeof findSpaceById === 'function') return !findSpaceById(sid); } catch (_) {}
  return !list.some(function (x) { return x && String(x.id) === sid; });
}

var _driverCompanyGuardLastKey = '';
var _driverCompanyGuardLastAt = 0;
function driverCompanySpaceGuardReport(shift) {
  var s = shift || null;
  if (!s) {
    try { if (typeof driverEtoShift === 'function') s = driverEtoShift(); } catch (_) {}
  }
  if (!s) {
    try { if (typeof state !== 'undefined' && state && state.shift) s = state.shift; } catch (_) {}
  }
  var sid = driverCompanySpaceIdForGuard(s);
  var key = (s && s.id ? String(s.id) : 'shift') + '|' + (sid || 'no-space');
  var now = Date.now();
  if (key === _driverCompanyGuardLastKey && now - _driverCompanyGuardLastAt < 60000) return false;
  _driverCompanyGuardLastKey = key;
  _driverCompanyGuardLastAt = now;
  var info = {
    kind: 'driver_space_missing',
    shiftId: s && s.id ? String(s.id) : null,
    spaceId: sid || null,
    spaces: 0
  };
  try { if (typeof state !== 'undefined' && state && Array.isArray(state.spaces)) info.spaces = state.spaces.length; } catch (_) {}
  try { if (typeof console !== 'undefined' && console.error) console.error('[armada] нет данных о компании (space) — модули считаются выключенными', info); } catch (_) {}
  try {
    if (typeof logOpsEvent === 'function') {
      logOpsEvent('driver-space-missing', 'Нет данных о компании: ' + (sid || 'spaceId не определён'), info);
    }
  } catch (_) {}
  return true;
}

(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function schedule() {
    setTimeout(function () {
      try {
        if (window.__armadaBootDone !== true) return;
        var drv = document.getElementById('driver');
        if (!drv || !drv.classList || !drv.classList.contains('show')) return;
        if (drv.classList.contains('owner-driver-active') || drv.classList.contains('owner-driver-handoff')) return;
        if (!driverCompanySpaceGuardMissing()) return;
        driverCompanySpaceGuardReport();
      } catch (_) {}
    }, 0);
  }
  function init() {
    try {
      if (typeof MutationObserver === 'function') {
        var drv = document.getElementById('driver');
        if (drv) new MutationObserver(schedule).observe(drv, { attributes: true, attributeFilter: ['class'] });
      }
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('armada:driver-cabinet-shown', schedule);
        window.addEventListener('load', schedule);
      }
      if (typeof armadaCoreOn === 'function') armadaCoreOn('sync:pulled:driver', schedule);
    } catch (_) {}
    setTimeout(schedule, 300);
    setTimeout(schedule, 1200);
    setTimeout(schedule, 4000);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
