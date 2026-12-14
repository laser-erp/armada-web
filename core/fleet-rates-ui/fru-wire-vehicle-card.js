/* Функции из fleet-rates-ui.js (wireVehicleCard, loadTariffRulesCatalog, catalogTariffRulesPanelHtml) — перенесено без изменений, фаза 7.4. Грузится ДО fleet-rates-ui.js. */

function wireVehicleCard(v, root) {
  if (!root || !v) return;
  const tabBar = document.createElement('div');
  tabBar.className = 'vc-tab-bar row';
  tabBar.style.gap = '6px';
  tabBar.innerHTML = `
      <button type="button" class="secondary on" data-vc-tab="main" style="width:auto;padding:6px 10px">Основное</button>
      <button type="button" class="secondary" data-vc-tab="rates" style="width:auto;padding:6px 10px">Тарифы</button>
      <button type="button" class="secondary" data-vc-tab="schedule" style="width:auto;padding:6px 10px">График</button>`;
  root.insertBefore(tabBar, root.firstChild);
  const co = typeof findCompanyById === 'function' ? findCompanyById(v.companyId) : null;
  root.insertAdjacentHTML('beforeend', ratesTabHtml(v, co) + scheduleTabHtml(v));

  const panels = {
    main: () => root.querySelectorAll('.form-section:not([data-vc-panel])'),
    rates: () => [root.querySelector('[data-vc-panel="rates"]')],
    schedule: () => [root.querySelector('[data-vc-panel="schedule"]')],
  };
  function showTab(name) {
    tabBar.querySelectorAll('[data-vc-tab]').forEach((b) => b.classList.toggle('on', b.dataset.vcTab === name));
    root.querySelectorAll('[data-vc-panel]').forEach((p) => {
      p.hidden = p.dataset.vcPanel !== name;
    });
    panels.main().forEach((el) => {
      if (el && el.dataset && el.dataset.vcPanel) return;
      if (el) el.hidden = name !== 'main';
    });
  }
  tabBar.querySelectorAll('[data-vc-tab]').forEach((b) => {
    b.onclick = () => showTab(b.dataset.vcTab);
  });
  showTab('main');

  const num = (id) => {
    const n = +String((root.querySelector(id) || {}).value || '').replace(',', '.');
    return n > 0 && !Number.isNaN(n) ? n : null;
  };
  root.querySelector('#vr-inherit-reset') &&
    (root.querySelector('#vr-inherit-reset').onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      const resolved = FR.resolveRatesForVehicle(veh, co);
      veh.rates = JSON.parse(JSON.stringify(resolved));
      FR.normalizeVehicleFleetMeta(veh);
      veh.rates.correctedByOwner = true;
      bumpDataEpoch('veh-rates-override');
      persist();
      openVehicleCard(v.id);
    });
  root.querySelector('#vr-inherit-company') &&
    (root.querySelector('#vr-inherit-company').onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      state.vehicles[vi].rates = null;
      bumpDataEpoch('veh-rates-inherit');
      persist();
      openVehicleCard(v.id);
    });
  root.querySelector('#vr-save') &&
    (root.querySelector('#vr-save').onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      FR.normalizeVehicleFleetMeta(veh);
      const r = veh.rates;
      r.city.hourlyRate = num('#vr-city-hourly');
      r.city.kmPerDeliveryHour = num('#vr-city-kmph');
      r.city.includedKm = num('#vr-city-inckm');
      r.city.extraKmRate = num('#vr-city-extrakm');
      r.city.outsideKadPolicy.type = (root.querySelector('#vr-city-outside') || {}).value || null;
      r.intercity.perKm = num('#vr-ic-perkm');
      r.intercity.perKmLong = num('#vr-ic-perkml');
      r.intercity.minimum = num('#vr-ic-min');
      r.special.hourlyRate = num('#vr-sp-hourly');
      r.special.deliveryNote = String((root.querySelector('#vr-sp-note') || {}).value || '').trim() || null;
      r.city.shiftOptions = readShiftRowsFromVehicleForm(root, 'city');
      r.special.shiftOptions = readShiftRowsFromVehicleForm(root, 'special');
      r.minSurcharge = num('#vr-min-sur') || 3000;
      r.correctedByOwner = true;
      bumpDataEpoch('veh-rates');
      persist();
      if (typeof flashCatOk === 'function') flashCatOk('Тарифы сохранены');
      openVehicleCard(v.id);
    });

  root.querySelectorAll('.vc-shift-add').forEach((btn) => {
    btn.onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      if (veh.rates == null) {
        const resolved = FR.resolveRatesForVehicle(veh, co);
        veh.rates = JSON.parse(JSON.stringify(resolved));
        veh.rates.correctedByOwner = true;
      }
      FR.normalizeVehicleFleetMeta(veh);
      const blockKey = btn.dataset.shiftBlock === 'special' ? 'special' : 'city';
      const block = veh.rates[blockKey];
      if (!block.shiftOptions) block.shiftOptions = [];
      block.shiftOptions.push({ code: '4+1', workHours: 4, deliveryHours: 1, price: null, shift: null });
      bumpDataEpoch('veh-shift-add');
      persist();
      openVehicleCard(v.id);
    };
  });
  root.querySelectorAll('.vc-shift-del').forEach((btn) => {
    btn.onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      if (veh.rates == null) return;
      const blockKey = btn.dataset.shiftBlock === 'special' ? 'special' : 'city';
      const i = +btn.dataset.shiftI;
      const block = veh.rates[blockKey];
      if (!block || !Array.isArray(block.shiftOptions)) return;
      block.shiftOptions.splice(i, 1);
      bumpDataEpoch('veh-shift-del');
      persist();
      openVehicleCard(v.id);
    };
  });

  root.querySelector('#vr-reset-market') &&
    (root.querySelector('#vr-reset-market').onclick = () => {
      const cats = (typeof state !== 'undefined' && state.catalogs) || [];
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      const result = FR.applyMarketRatesFromCatalog(veh, cats);
      if (!result.ok) {
        alert(
          'Нет эталона marketRates для типа «' +
            (result.typeId || veh.bodyTypeId || 'board') +
            '». Выполните seed marketRates на staging.'
        );
        return;
      }
      state.vehicles[vi].rates = result.rates;
      bumpDataEpoch('veh-rates-reset');
      persist();
      if (typeof flashCatOk === 'function') {
        flashCatOk('Подтянут эталон: ' + (result.codes || []).join(', '));
      }
      openVehicleCard(v.id);
    });

  root.querySelector('#vr-sched-save') &&
    (root.querySelector('#vr-sched-save').onclick = () => {
      const vi = (state.vehicles || []).findIndex((x) => x.id === v.id);
      if (vi < 0) return;
      const veh = state.vehicles[vi];
      FR.normalizeVehicleFleetMeta(veh);
      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
      days.forEach((d) => {
        const st = (root.querySelector(`[data-sched-day="${d}-start"]`) || {}).value;
        const en = (root.querySelector(`[data-sched-day="${d}-end"]`) || {}).value;
        if (st && en) veh.schedule.template[d] = { start: st, end: en };
        else if (d === 'sunday') veh.schedule.template[d] = null;
      });
      bumpDataEpoch('veh-schedule');
      persist();
      flashCatOk('График сохранён');
      openVehicleCard(v.id);
    });
}
