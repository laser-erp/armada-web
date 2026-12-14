/* Функции из order-public.js (qs, readQuery, publicApiBase, publicTrackPageUrl …) — перенесено без изменений, фаза 7.4. Грузится ДО order-public.js. */

function qs(id) {
  return document.getElementById(id);
}

function readQuery() {
  var q = new URLSearchParams(location.search || '');
  return {
    vtype: (q.get('vtype') || q.get('type') || '').trim().toLowerCase(),
    source: (q.get('source') || 'armada.sx').trim() || 'armada.sx',
    portalSlug: (q.get('z') || '').trim().toLowerCase(),
    trackNumber: (q.get('n') || q.get('track') || '').trim(),
    trackCode: (q.get('code') || '').trim().toLowerCase()
  };
}

function publicApiBase() {
  try {
    if (typeof API_BASE !== 'undefined' && API_BASE) return API_BASE;
  } catch (_e) {}
  return (location.origin || '') + '/armada-api';
}

function publicTrackPageUrl(num, code) {
  var q = new URLSearchParams();
  if (num) q.set('n', String(num));
  if (code) q.set('code', String(code));
  var qs = q.toString();
  return location.pathname + (qs ? '?' + qs : '');
}

function loadScript(src) {
  return new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () { resolve(); };
    s.onerror = function () { reject(new Error('load ' + src)); };
    document.head.appendChild(s);
  });
}

/** store.js грузится только при отправке заявки (ensureStoreForSubmit), не при открытии страницы. */
function ensureStoreForSubmit() {
  function seedPublicCatalog() {
    var params = readQuery();
    if (typeof ensurePublicTransportCatalogFromApi === 'function') {
      return ensurePublicTransportCatalogFromApi(params);
    }
    return Promise.resolve(false);
  }
  // 14.12: ранний выход — только если загружено ВСЁ нужное гостевой заявке (иначе после частичной загрузки runtime не догрузится)
  if (typeof appendCustomerPortalLead === 'function' && typeof persist === 'function'
    && typeof persistCustomerPortalOrderImmediate === 'function' && typeof ARMADA_CHAT_CODE_TOKEN_RX !== 'undefined') {
    return seedPublicCatalog();
  }
  window.ARMADA_PUBLIC_ORDER_STANDALONE = true;
  var v = encodeURIComponent(BUILD || '');
  // 7.4: store.js/app.js разбиты на части; order.html не грузит boot-loader.
  // 14.12 (№215, №220): для гостевой заявки нужно подгрузить runtime частями —
  // иначе падает persist/sync-entity/локализация («persist is not defined» и т.п.).
  var seq = [
    '/core/core-events.js?v=' + v,
    '/core/sync/sync-core.js?v=' + v,
    '/bundles/core-before-app.js?v=' + v,
    '/bundles/app-core-parts.js?v=' + v,
    '/core/app/app2-upsert-shift.js?v=' + v,
    '/core/app/app2-upsert-shift-b.js?v=' + v,
    '/core/app/app2-armada-notify-active.js?v=' + v,
    '/bundles/store-parts.js?v=' + v,
    '/store.js?v=' + v,
    '/core/app/app-head-1.js?v=' + v,
    '/core/sync/sync-entity.js?v=' + v
  ];
  var p = Promise.resolve();
  seq.forEach(function (src) {
    p = p.then(function () { return loadScript(src).catch(function () { /* нет файла — идём дальше */ }); });
  });
  return p.then(seedPublicCatalog);
}

function deckHeightM(vtypeId) {
  var id = String(vtypeId || '').trim();
  if (id && DECK_HEIGHT[id] > 0) return DECK_HEIGHT[id];
  return 1;
}

function cargoRoadHeightViolation(vtypeId, cargoHeightM) {
  var cargo = +cargoHeightM;
  if (!(cargo > 0)) return null;
  var deck = deckHeightM(vtypeId);
  var sum = Math.round((deck + cargo) * 100) / 100;
  if (sum <= ROAD_HEIGHT_LIMIT) return null;
  return { deck: deck, cargo: cargo, sum: sum, limit: 4 };
}

function heightRoadWarningText(v) {
  if (!v) return '';
  var d = String(v.deck).replace('.', ',');
  var c = String(v.cargo).replace('.', ',');
  var s = String(v.sum).replace('.', ',');
  return 'Пол кузова ' + d + ' м + высота груза ' + c + ' м = ' + s + ' м. По приложению № 1 к Правилам перевозок грузов (постановление Правительства РФ № 2200 от 21.12.2020) допустимая высота транспортного средства с грузом — не более 4 м от поверхности дороги.\n\nВам требуется негабаритная перевозка (разрешение и маршрут). Выберите другой тип ТС, если изменение высоты груза не допустимо.';
}

function showStatus(text, ok) {
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.className = 'landing-lead-status' + (ok ? ' is-ok' : ok === false ? ' is-err' : '');
  statusEl.hidden = !text;
}

function vtypeLabel(id) {
  if (!id) return '';
  if (VTYP_LABELS[id]) return VTYP_LABELS[id];
  if (typeof custVehicleTypeLabel === 'function') {
    var lbl = custVehicleTypeLabel(id);
    if (lbl && lbl !== id) return lbl;
  }
  if (typeof ARMADA_SX_ORDER_VTYPES !== 'undefined') {
    var hit = ARMADA_SX_ORDER_VTYPES.find(function (x) { return x.id === id; });
    if (hit && hit.label) return hit.label;
  }
  return VTYP_LABELS[id] || id;
}

function featuredVtypes() {
  if (typeof ARMADA_SX_ORDER_VTYPES !== 'undefined' && ARMADA_SX_ORDER_VTYPES.length) {
    return ARMADA_SX_ORDER_VTYPES.slice();
  }
  return [
    { id: 'shalanda', label: 'Шаланда' },
    { id: 'manipulator', label: 'Манипулятор' },
    { id: 'tent', label: 'Тентованный' },
    { id: 'dump', label: 'Самосвал' },
    { id: 'tral', label: 'Трал' },
    { id: 'board', label: 'Бортовой' }
  ];
}

function normalizeVtype(raw) {
  var id = String(raw || '').trim().toLowerCase();
  if (!id) return '';
  if (typeof normalizeArmadaSxVtype === 'function') return normalizeArmadaSxVtype(id) || id;
  return featuredVtypes().some(function (x) { return x.id === id; }) ? id : '';
}

function syncOrderHeroTitle() {
  var title = qs('order-title');
  var badge = qs('order-badge');
  if (selectedVtype && selectedVtype !== 'other') {
    var lbl = vtypeLabel(selectedVtype);
    if (title) title.textContent = 'Заказать: ' + lbl;
    if (badge) badge.textContent = lbl;
  } else {
    if (title) title.textContent = 'Заказать транспорт';
    if (badge) badge.textContent = 'Заявка на транспорт';
  }
}

function paintVtypes(preselect) {
  var grid = qs('order-vtype-grid');
  if (!grid) return;
  var items = featuredVtypes().concat([{ id: 'other', label: 'Другое' }]);
  grid.innerHTML = items.map(function (t) {
    var checked = preselect === t.id ? ' checked' : '';
    var label = t.id === 'other' ? t.label : vtypeLabel(t.id);
    return '<label class="landing-order-vtype">' +
      '<input type="radio" name="vtype" value="' + t.id + '"' + checked + ' />' +
      '<span>' + label + '</span></label>';
  }).join('');
  grid.querySelectorAll('input[name="vtype"]').forEach(function (inp) {
    inp.addEventListener('change', onVtypeChange);
  });
  selectedVtype = preselect || '';
  if (!selectedVtype) {
    var first = grid.querySelector('input[name="vtype"]');
    if (first) { first.checked = true; selectedVtype = first.value; }
  }
  onVtypeChange();
}

function onVtypeChange() {
  var picked = document.querySelector('input[name="vtype"]:checked');
  selectedVtype = picked ? picked.value : '';
  syncOrderHeroTitle();
  var unloadWrap = qs('order-unload-wrap');
  var addrLabel = qs('order-address-label');
  var rental = isRentalOnlyVtype();
  if (unloadWrap) unloadWrap.hidden = rental;
  if (addrLabel) {
    var cap = addrLabel.querySelector('.field-label');
    if (cap) {
      cap.innerHTML = (rental ? 'Адрес подачи ' : 'Адрес загрузки ') + '<span class="req">*</span>';
    }
  }
  var wLabel = qs('order-weight-label');
  var wReq = qs('order-weight-req');
  if (wLabel) wLabel.hidden = rental;
  if (wReq) wReq.hidden = rental;
  refreshHeightLawWarn();
}

function parseDimInput(id) {
  var raw = (qs(id) && qs(id).value || '').trim().replace(',', '.');
  if (!raw) return null;
  var n = parseFloat(raw);
  return n > 0 ? n : null;
}
