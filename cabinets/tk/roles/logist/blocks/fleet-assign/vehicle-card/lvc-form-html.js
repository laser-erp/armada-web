/* Карточка ТС: HTML формы, вариант 1 — шапка-сводка + секции-аккордеон.
   Все поля, id и обработчики прежние; разметка только сгруппирована по секциям. */
function logistVehicleCardFormHtml(v,d){
  const {ivHtml,logHtml,ivOpts,totalSpent}=d;
  const basicSummary=[v.makeModel,vccBodyTypeLabel(v.bodyTypeId),v.payloadTons>0?v.payloadTons+' т':'',v.currentOdometer!=null?'одометр '+fmt(v.currentOdometer):''].filter(Boolean).join(' · ');
  const paramsSummary=[vccDimsText(v),v.hasTrailer?'с прицепом':''].filter(Boolean).join(' · ');
  return `
    ${vccHeadHtml(v,d)}
    ${vccSecOpen('basic','Основное',true,basicSummary)}
      <div class="fin-grid vcc-basic-grid">
        <div class="vcc-field">
          <label for="vc-catalog-model">Модель из справочника</label>
          <select id="vc-catalog-model"><option value="">Загрузка…</option></select>
          <div class="vcc-inline-actions">
            <label class="check"><input type="checkbox" id="vc-catalog-manual" ${v.catalogCorrectedByOwner||(v.crane&&v.crane.correctedByOwner)?'checked':''}/> Скорректировать вручную</label>
            <button type="button" class="secondary" id="vc-catalog-reset" title="Сбросить модель к эталону">Сбросить к эталону</button>
          </div>
        </div>
        <div class="vcc-field">
          <label for="vc-model">Модель (текст)</label>
          <input id="vc-model" value="${esc(v.makeModel||'')}" placeholder="ГАЗ Валдай" />
        </div>
        <div class="vcc-field">
          <label class="required" for="vc-body-type">Тип кузова</label>
          <select id="vc-body-type">${fleetBodyTypeOptionsHtml(v.bodyTypeId)}</select>
          <input id="vc-body-search" class="vcc-body-search" placeholder="Поиск типа кузова…" autocomplete="off" title="Поиск типа кузова" aria-label="Поиск типа кузова" />
        </div>
        <div class="vcc-field">
          <label class="required" for="vc-payload">Грузоподъёмность, т</label>
          <input id="vc-payload" inputmode="decimal" value="${v.payloadTons??''}" placeholder="5" />
        </div>
        <div class="vcc-field">
          <label for="vc-odo">Одометр сейчас</label>
          <input id="vc-odo" inputmode="numeric" value="${v.currentOdometer??''}" placeholder="км" />
        </div>
      </div>
    ${vccSecClose()}
    ${vccSecOpen('params','Параметры / габариты',false,paramsSummary)}
      <div class="fin-grid">
        <label for="vc-sts-max">Разрешённая максимальная масса, кг (СТС п. F.1)</label><input id="vc-sts-max" inputmode="decimal" value="${v.stsMaxMassKg??''}" placeholder="3500" />
        <label for="vc-sts-curb">Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС</label><input id="vc-sts-curb" inputmode="decimal" value="${v.stsCurbMassKg??''}" placeholder="2000" />
        <label for="vc-axles">Число осей</label><input id="vc-axles" inputmode="numeric" value="${v.axles??''}" placeholder="2" />
        <p class="error" id="vc-sts-err" hidden></p>
        ${typeof vehicleLoadMethodsFieldsHtml==='function'?vehicleLoadMethodsFieldsHtml('vc', v):''}
        <label class="required" id="vc-l-label" for="vc-l">${esc(fleetVehicleLengthLabelFor(v.bodyTypeId))}</label><input id="vc-l" inputmode="decimal" value="${v.bodyLengthM??''}" placeholder="6" />
        <label class="required" id="vc-w-label" for="vc-w">${esc(fleetVehicleWidthLabelFor(v.bodyTypeId))}</label><input id="vc-w" inputmode="decimal" value="${v.bodyWidthM??''}" placeholder="2.4" />
        <label class="required" id="vc-h-label" for="vc-h">${esc(fleetVehicleHeightLabelFor(v.bodyTypeId))}</label>
        <input id="vc-h" inputmode="decimal" value="${v.bodyHeightM??''}" placeholder="2.2" />
        <p class="hint" id="vc-height-board-hint"${fleetVehicleHeightUiMode(v.bodyTypeId)==='open'?'':' hidden'}>Это высота бортов, а не максимальная высота груза.</p>
        <div id="vc-floor-wrap"${fleetVehicleHeightUiMode(v.bodyTypeId)==='open'?'':' hidden'}>
          <label class="required" for="vc-floor-h" id="vc-floor-label">${esc(fleetLoadingFloorLabel())}</label>
          <input id="vc-floor-h" inputmode="decimal" value="${v.loadingFloorHeightM??''}" placeholder="1.2" />
          <p class="hint" id="vc-floor-hint">${esc(fleetLoadingFloorHint())}</p>
        </div>
        <p class="meta" id="vc-max-cargo-line">Макс. высота груза: <b>${esc(fleetVehicleMaxCargoHeightText(v))}</b></p>
        <label class="check vc-trailer-check"><input type="checkbox" id="vc-trailer" ${v.hasTrailer?'checked':''}/> С прицепом</label>
        <label id="vc-trailer-plate-wrap" class="svc-full"${v.hasTrailer?'':' hidden'}>Госномер прицепа<input id="vc-trailer-plate" value="${esc(v.trailerPlate||'')}" placeholder="А123ВС 750" /></label>
      </div>
    ${vccSecClose()}
    ${typeof vccDocsSectionHtml==='function'?vccDocsSectionHtml(v,d):''}
    ${typeof vccOwnSectionHtml==='function'?vccOwnSectionHtml(v):''}
    ${typeof vccTariffSectionHtml==='function'?vccTariffSectionHtml(v,d):''}
    ${typeof vccParkSectionHtml==='function'?vccParkSectionHtml(v,d):''}
  `;
}
