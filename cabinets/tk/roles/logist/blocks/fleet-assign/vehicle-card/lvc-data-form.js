/* Карточка ТС логиста (openVehicleCard из logist-fleet-vehicle-card.js): данные и HTML формы. Разделение 7.4, пачка 27 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistVehicleCardData(v){
  const firm=v.companyName||(findCompanyById(v.companyId)||{}).name||'';
  const logs=[...(v.maintenanceLogs||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));
  const totalSpent=round2(logs.reduce((s,l)=>s+(l.total||0),0));
  const ivHtml=(v.serviceIntervals||[]).map(iv=>{
    const st=serviceIntervalStatus(v, iv);
    const every=[iv.everyKm?`каждые ${fmt(iv.everyKm)} км`:null, iv.everyMonths?`каждые ${iv.everyMonths} мес.`:null].filter(Boolean).join(' / ')||'—';
    const last=[iv.lastDate?`посл. ${iv.lastDate}`:null, iv.lastOdometer!=null?`одометр ${fmt(iv.lastOdometer)}`:null].filter(Boolean).join(' · ')||'ещё не было';
    const works=iv.works||[];
    const worksHtml=works.length
      ? `<details style="margin-top:6px">
          <summary style="cursor:pointer;color:var(--accent);font-weight:700;font-size:.78rem">Работы (${works.length}) — с описанием</summary>
          <ol style="margin:6px 0 0;padding-left:1.2em;font-size:.78rem;line-height:1.35">
            ${works.map(workItemHtml).join('')}
          </ol>
          ${iv.note?`<div class="meta" style="margin-top:4px">${esc(iv.note)}</div>`:''}
        </details>`
      : (iv.note?`<div class="meta" style="margin-top:4px">${esc(iv.note)}</div>`:'');
    return `<div class="svc-iv" data-iv="${esc(iv.id)}" style="flex-wrap:wrap">
      <div style="min-width:0;flex:1">
        <div style="font-weight:700">${esc(iv.name)} <span class="svc-badge svc-${st.level}">${esc(st.label)}</span></div>
        <div class="meta">${esc(every)} · ${esc(last)}${st.detail?' · '+esc(st.detail):''}</div>
        ${worksHtml}
      </div>
      <button type="button" class="icon-btn danger" data-del-iv="${esc(iv.id)}" title="Удалить">×</button>
    </div>`;
  }).join('') || `<div class="hint">Интервалов пока нет — добавьте ниже (масло, ТО…)</div>`;
  const logHtml=logs.map(l=>{
    const mats=(l.materials||[]).map(m=>`${m.name}${m.qty&&m.qty!==1?' ×'+m.qty:''} — ${fmt(m.sum)} ₽`).join('; ');
    const prog=checklistProgress(l.checklist);
    const checkHtml=prog.total
      ? `<details style="margin-top:6px" ${prog.all?'':'open'}>
          <summary style="cursor:pointer;color:var(--accent);font-weight:700;font-size:.78rem">
            Чек-лист ${prog.done}/${prog.total}${prog.all?' · готово':''}
          </summary>
          <div class="svc-check" data-check-log="${esc(l.id)}">
            ${(l.checklist||[]).map(it=>checklistItemHtml(it,{checkId:it.id})).join('')}
          </div>
          <div class="svc-check-actions">
            <button type="button" class="secondary" data-check-all="${esc(l.id)}" style="width:auto;padding:6px 10px;font-size:.72rem">Отметить все</button>
            <button type="button" class="secondary" data-check-none="${esc(l.id)}" style="width:auto;padding:6px 10px;font-size:.72rem">Снять все</button>
          </div>
        </details>`
      : '';
    return `<div class="svc-log" data-log="${esc(l.id)}">
      <h4>${esc(kindLabel(l.kind))}: ${esc(l.title)}
        <button type="button" class="icon-btn danger" data-del-log="${esc(l.id)}" title="Удалить" style="float:right">×</button>
      </h4>
      <div class="meta">${esc(l.date)}${l.odometer!=null?' · одометр '+fmt(l.odometer):''}${prog.total?` · чек-лист ${prog.done}/${prog.total}`:''}</div>
      <div class="meta">Стоимость работ: ${fmt(l.workCost)} ₽ · Материалы: ${fmt(l.materialsCost)} ₽ · <span class="svc-sum">итого ${fmt(l.total)} ₽</span></div>
      ${mats?`<div class="meta">${esc(mats)}</div>`:''}
      ${checkHtml}
      ${l.note?`<div class="meta">${esc(l.note)}</div>`:''}
    </div>`;
  }).join('') || `<div class="hint">Записей пока нет</div>`;
  const ivOpts=['<option value="">— не привязывать —</option>']
    .concat((v.serviceIntervals||[]).map(iv=>`<option value="${esc(iv.id)}">${esc(iv.name)}</option>`)).join('');
  const coDrivers=fleetDriversForCompany(v.companyId);
  const assignedIds=new Set((v.assignedDriverIds||[]).map(String));
  const crewHtml=coDrivers.length?`<div class="vc-crew-list">${coDrivers.map(d=>{
    const did=String(d.id||'');
    return `<label class="vc-crew-item check"><input type="checkbox" data-crew-drv="${esc(did)}" ${assignedIds.has(did)?'checked':''}/> <span>${esc(d.name)}${d.phone?` · ${esc(formatPhone(d.phone))}`:''}</span></label>`;
  }).join('')}</div>`:`<div class="hint">Нет водителей в фирме — добавьте во вкладке «Водители»</div>`;
  const titleEl=$('veh-card-title');
  if(titleEl) titleEl.textContent=v.plate||'Авто';
  const box=$('vehicle-card-form');
  const assignWarn=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(v):'';
  return {firm,totalSpent,ivHtml,logHtml,ivOpts,crewHtml,titleEl,box,assignWarn};
}
function logistVehicleCardFormHtml(v,d){
  const {assignWarn,firm,crewHtml,ivHtml,totalSpent,logHtml,ivOpts}=d;
  return `
    ${assignWarn?`<p class="veh-assign-block-hint warn">${esc(assignWarn)}</p>`:''}
    <p class="cat-panel-hint">${esc([firm, v.makeModel, vehicleSpecText(v), vehicleCrewSummary(v)].filter(Boolean).join(' · ')||'Карточка автомобиля')}</p>
    <section class="form-section">
      <h2 class="form-section-title">Экипаж / водители</h2>
      <p class="form-section-hint">Привяжите любого своего водителя или нескольких — экипаж на это авто.</p>
      <label>Название экипажа (необязательно)<input id="vc-crew-name" value="${esc(v.crewName||'')}" placeholder="Например: смена А" /></label>
      ${crewHtml}
      <button type="button" class="primary cat-add-btn" id="vc-save-crew" style="margin-top:8px">Сохранить экипаж</button>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Документы ТС</h2>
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
    </section>
    ${typeof vehicleOwnershipFieldsHtml==='function'?vehicleOwnershipFieldsHtml(v):''}
    <section class="form-section">
      <h2 class="form-section-title">Основные</h2>
      <div class="fin-grid">
        <label>Модель из справочника<select id="vc-catalog-model"><option value="">Загрузка…</option></select></label>
        <label class="check"><input type="checkbox" id="vc-catalog-manual" ${v.catalogCorrectedByOwner||(v.crane&&v.crane.correctedByOwner)?'checked':''}/> Скорректировать вручную</label>
        <button type="button" class="secondary" id="vc-catalog-reset" style="width:auto;padding:6px 12px">Сбросить к эталону</button>
        <label>Модель (текст)<input id="vc-model" value="${esc(v.makeModel||'')}" placeholder="ГАЗ Валдай" /></label>
        <label class="svc-full" for="vc-body-search">Поиск типа кузова<input id="vc-body-search" placeholder="Начните вводить: тент, реф…" autocomplete="off" /></label>
        <label class="required" for="vc-body-type">Тип кузова</label><select id="vc-body-type">${fleetBodyTypeOptionsHtml(v.bodyTypeId)}</select>
        <label class="required" for="vc-payload">Грузоподъёмность, т</label><input id="vc-payload" inputmode="decimal" value="${v.payloadTons??''}" placeholder="5" />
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
        <label>Одометр сейчас<input id="vc-odo" inputmode="numeric" value="${v.currentOdometer??''}" placeholder="км" /></label>
        <button type="button" class="primary cat-add-btn fin-full" id="vc-save-head">Сохранить</button>
      </div>
    </section>
    ${isGaz33104Valdai(v)?`<section class="form-section">${gaz33104LubeTableHtml()}</section>`:''}
    <section class="form-section">
      <h2 class="form-section-title">Сервисные интервалы</h2>
      <div class="card" style="padding:8px 12px">${ivHtml}</div>
      <div class="fin-grid" style="margin-top:8px">
        <label class="svc-full">Название<input id="iv-name" placeholder="Замена масла ДВС" /></label>
        <label>Каждые, км<input id="iv-km" inputmode="numeric" placeholder="10000" /></label>
        <label>Каждые, мес.<input id="iv-mo" inputmode="numeric" placeholder="12" /></label>
        <button type="button" class="secondary cat-add-btn fin-full" id="iv-add">+ Интервал</button>
      </div>
    </section>
    <section class="form-section form-section--wide">
      <h2 class="form-section-title">Журнал · ${fmt(totalSpent)} ₽</h2>
      <div>${logHtml}</div>
    </section>
    <section class="form-section form-section--wide">
      <h2 class="form-section-title">Новая запись</h2>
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
    </section>
  `;
}
