/* Карточка ТС: секция «Документы / СТС / ОСАГО / ТО» — документы, владение, сервис, журнал, новая запись.
   Разметка и id полей прежние; секция вынесена отдельным модулем (файл ≤200 строк). */
function vccDocsSummary(v){
  const bits=[];
  const sts=[v.stsSeries,v.stsNumber].filter(Boolean).join(' ');
  if(sts) bits.push('СТС '+sts);
  if(v.osagoValidUntil) bits.push('ОСАГО до '+v.osagoValidUntil);
  bits.push('ТО: '+(v.serviceIntervals||[]).length);
  return bits.join(' · ');
}
function vccDocsSectionHtml(v,d){
  const {ivHtml,logHtml,ivOpts,totalSpent}=d;
  return `${vccSecOpen('docs','Документы / СТС / ОСАГО / ТО',false,vccDocsSummary(v))}
      <div class="fin-grid">
        <label>СТС серия<input id="vc-sts-ser" inputmode="numeric" value="${esc(v.stsSeries||'')}" placeholder="77 XX" /></label>
        <label>СТС номер<input id="vc-sts-num" inputmode="numeric" value="${esc(v.stsNumber||'')}" placeholder="123456" /></label>
        <label class="svc-full">VIN (кузов)<input id="vc-vin" value="${esc(v.vin||'')}" placeholder="17 знаков" autocomplete="off" /></label>
        <label class="svc-full">Скан СТС (PNG/JPG, до ${DOC_PHOTO_MAX_KB} КБ)
          <div class="doc-photo-row__box" style="margin-top:4px">
            ${docPhotoThumbHtml(v.stsPhoto,'СТС')}
            ${typeof filePickInputHtml==='function'?filePickInputHtml('id="vc-sts-photo"'):'<input type="file" accept="image/png,image/jpeg,image/webp" id="vc-sts-photo" />'}
            ${v.stsPhoto?`<button type="button" class="secondary doc-photo-clear" id="vc-sts-clear" title="Удалить">×</button>`:''}
          </div>
        </label>
        ${typeof docExpiryVehicleFieldsHtml==='function'?`<div class="form-section-hint" style="grid-column:1/-1">Сроки действия — для напоминаний логисту и водителю.</div>${docExpiryVehicleFieldsHtml(v)}`:''}
        <button type="button" class="primary cat-add-btn fin-full" id="vc-save-docs">Сохранить документы</button>
      </div>
      ${typeof vehicleOwnershipFieldsHtml==='function'?vehicleOwnershipFieldsHtml(v):''}
      <div class="vcc-sub">
        <h4>Сервисные интервалы</h4>
        <div class="card" style="padding:8px 12px">${ivHtml}</div>
        <div class="fin-grid" style="margin-top:8px">
          <label class="svc-full">Название<input id="iv-name" placeholder="Замена масла ДВС" /></label>
          <label>Каждые, км<input id="iv-km" inputmode="numeric" placeholder="10000" /></label>
          <label>Каждые, мес.<input id="iv-mo" inputmode="numeric" placeholder="12" /></label>
          <button type="button" class="secondary cat-add-btn fin-full" id="iv-add">+ Интервал</button>
        </div>
      </div>
      <div class="vcc-sub">
        <h4>Журнал · ${fmt(totalSpent)} ₽</h4>
        <div>${logHtml}</div>
      </div>
      <div class="vcc-sub">
        <h4>Новая запись</h4>
        <div class="fin-grid">
          <label>Тип<select id="log-kind"><option value="repair">Ремонт</option><option value="service" selected>ТО</option><option value="parts">Материалы</option></select></label>
          <label>Дата<input id="log-date" type="date" value="${new Date().toISOString().slice(0,10)}" /></label>
          <label class="svc-full">Что сделали / купили<input id="log-title" placeholder="ТО-1, замена масла…" /></label>
          <label>Одометр<input id="log-odo" inputmode="numeric" value="${v.currentOdometer??''}" /></label>
          <label>Стоимость работ, ₽<input id="log-work" inputmode="decimal" placeholder="0" /></label>
          <label class="svc-full">Материалы (строки: название; кол-во; цена)<textarea id="log-mats" rows="3" placeholder="Масло 5W40; 1; 4500&#10;Фильтр масляный; 1; 800"></textarea></label>
          <label class="svc-full">К интервалу<select id="log-iv">${ivOpts}</select></label>
          <div class="svc-full" id="log-check-preview" style="display:none"></div>
          <label class="svc-full">Заметка<input id="log-note" placeholder="необязательно" /></label>
          <button type="button" class="primary cat-add-btn fin-full" id="log-add">Добавить запись</button>
        </div>
        <p class="cat-panel-hint" style="margin-top:8px">Выберите интервал ТО — появится чек-лист. Интервал обновится, когда отметите все пункты. Фото чеков — следующим этапом.</p>
      </div>
    ${vccSecClose()}`;
}
