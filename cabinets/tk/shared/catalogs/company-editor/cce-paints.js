/* Редактор компании в «Справочниках» (catalogCompanyEditorOpen из catalog-company-editor.js): списки контактов, водителей, машин. Разделение 7.4, пачка 28 — код перенесён без изменений, локальные переменные переданы параметрами (contacts/vehicles/drivers — в общем объекте ed). */
function catalogCompanyEditorPaints(c,box,ed){
    const paintContacts=()=>{
      $('co-contacts').innerHTML=ed.contacts.map((p,i)=>`
        <div class="card" style="margin:6px 0">
          <input data-cn="${i}" placeholder="ФИО" value="${esc(p.name)}" />
          <input data-ct="${i}" placeholder="Должность" value="${esc(p.title||'')}" />
          <input data-cp="${i}" inputmode="tel" placeholder="+79990000000" value="${esc(contactPhone(p))}" />
          <label class="check"><input type="checkbox" data-cprim="${i}" ${p.isPrimary?'checked':''}/> Основной</label>
          <button type="button" class="secondary" data-cdel="${i}">Удалить контакт</button>
        </div>`).join('')||`<div class="hint">Нет контактов</div>`;
      document.querySelectorAll('[data-cdel]').forEach(b=>b.onclick=()=>{ ed.contacts.splice(+b.dataset.cdel,1); paintContacts(); });
    };
    const paintOwnDrivers=()=>{
      const box=$('co-own-drivers'); if(!box) return;
      const list=c.id?fleetDriversForCompany(c.id):[];
      box.innerHTML=list.length?list.map((d,i)=>{
        const idx=(state.drivers||[]).findIndex(x=>x===d || (samePersonName(x.name,d.name) && x.companyId===c.id));
        const ph=formatPhone(d.phone||'');
        return `<div class="card" style="margin:6px 0">
          <div class="row" style="align-items:center">
            <div style="flex:1;font-weight:700;font-size:.85rem">${esc(d.name)}</div>
            ${ph?`<a href="tel:${esc(ph)}" style="color:var(--accent);font-size:.8rem;white-space:nowrap">☎</a>`:''}
          </div>
          <input data-own-dp="${idx}" inputmode="tel" placeholder="+79990000000" value="${esc(ph)}" />
        </div>`;
      }).join(''):`<div class="hint">Нет водителей в парке — добавьте во вкладке «Водители»</div>`;
    };
    const paintOwnVehicles=()=>{
      const box=$('co-own-vehicles'); if(!box) return;
      const list=c.id?fleetVehiclesForCompany(c.id):[];
      box.innerHTML=list.length?list.map(v=>{
        const spec=typeof vehicleSpecText==='function'?vehicleSpecText(v):'';
        const vid=v.id||'';
        const incomplete=typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v);
        return `<div class="card" style="margin:6px 0">
          <div class="row" style="align-items:center;gap:8px">
            <div style="flex:1;font-weight:700">${esc(v.plate)}${incomplete?' <span class="fleet-params-badge">Заполните параметры</span>':''}</div>
            ${spec?`<span class="meta">${esc(spec)}</span>`:''}
            ${vid?`<button type="button" class="secondary" data-open-veh-co="${esc(vid)}" style="width:auto;padding:4px 8px">ТО</button>`:''}
          </div>
        </div>`;
      }).join(''):`<div class="hint">Нет авто — добавьте во вкладке «Авто»</div>`;
      box.querySelectorAll('[data-open-veh-co]').forEach(b=>b.onclick=()=>openVehicleCard(b.dataset.openVehCo));
    };
    const paintVehicles=()=>{
      $('co-vehicles').innerHTML=ed.vehicles.map((v,i)=>{
        const open=fleetVehicleHeightUiMode(v.bodyTypeId)==='open';
        const hPh=esc(fleetVehicleHeightLabelFor(v.bodyTypeId).replace(', м',''));
        const lPh=esc(fleetVehicleLengthLabelFor(v.bodyTypeId).replace(', м',''));
        const wPh=esc(fleetVehicleWidthLabelFor(v.bodyTypeId).replace(', м',''));
        return `
        <div class="card cce-veh" style="margin:6px 0">
          <label>Госномер<input data-vp="${i}" placeholder="А123ВС 178" value="${esc(v.plate)}" /></label>
          <label>Марка и модель<input data-vm="${i}" placeholder="ГАЗель NEXT" value="${esc(v.makeModel||'')}" /></label>
          <label>Тип кузова<select data-vbody="${i}" title="Тип кузова">${fleetBodyTypeOptionsHtml(v.bodyTypeId)}</select></label>
          <label>Грузоподъёмность, т<input data-vpay="${i}" inputmode="decimal" placeholder="5" value="${v.payloadTons??''}" /></label>
          <label>Разреш. макс. масса, кг (СТС F.1)<input data-vsts-max="${i}" inputmode="decimal" placeholder="3500" value="${v.stsMaxMassKg??''}" /></label>
          <label>Масса без нагрузки, кг (СТС G)<input data-vsts-curb="${i}" inputmode="decimal" placeholder="2000" value="${v.stsCurbMassKg??''}" /></label>
          <label>Число осей<input data-vaxles="${i}" inputmode="numeric" placeholder="2" value="${v.axles??''}" /></label>
          <p class="error" data-vsts-err="${i}" hidden></p>
          <label class="check"><input type="checkbox" data-vtrailer="${i}" ${v.hasTrailer?'checked':''}/> Прицеп</label>
          <div data-vtrailer-wrap="${i}"${v.hasTrailer?'':' hidden'}>
            <label>Госномер прицепа<input data-vtrailer-plate="${i}" placeholder="АА1234 78" value="${esc(v.trailerPlate||'')}" /></label>
          </div>
          <div class="cce-veh-dims">
            <label>${lPh}, м<input data-vl="${i}" inputmode="decimal" placeholder="6" title="${esc(fleetVehicleLengthLabelFor(v.bodyTypeId))}" value="${v.bodyLengthM??''}" /></label>
            <label>${wPh}, м<input data-vw="${i}" inputmode="decimal" placeholder="2.4" title="${esc(fleetVehicleWidthLabelFor(v.bodyTypeId))}" value="${v.bodyWidthM??''}" /></label>
            <label>${hPh}, м<input data-vh="${i}" inputmode="decimal" placeholder="2.2" title="${esc(fleetVehicleHeightLabelFor(v.bodyTypeId))}" value="${v.bodyHeightM??''}" /></label>
          </div>
          <div data-vfloor-wrap="${i}"${open?'':' hidden'}>
            <input data-vfloor="${i}" inputmode="decimal" placeholder="${esc(fleetLoadingFloorLabel())}" value="${v.loadingFloorHeightM??''}" />
            <p class="hint">${esc(fleetLoadingFloorHint())}</p>
          </div>
          <button type="button" class="secondary" data-vdel="${i}">Удалить ТС</button>
        </div>`;
      }).join('')||`<div class="hint">Нет ТС</div>`;
      document.querySelectorAll('[data-vdel]').forEach(b=>b.onclick=()=>{ ed.vehicles.splice(+b.dataset.vdel,1); paintVehicles(); });
      if(typeof vehicleStsMassBind==='function') document.querySelectorAll('[data-vsts-max]').forEach(el=>{
        const i=el.getAttribute('data-vsts-max');
        vehicleStsMassBind(el, document.querySelector(`[data-vsts-curb="${i}"]`), document.querySelector(`[data-vpay="${i}"]`), document.querySelector(`[data-vsts-err="${i}"]`));
      });
      document.querySelectorAll('[data-vtrailer]').forEach(cb=>{
        const i=cb.dataset.vtrailer;
        const wrap=document.querySelector(`[data-vtrailer-wrap="${i}"]`);
        const sync=()=>{ if(wrap) wrap.hidden=!cb.checked; };
        cb.onchange=sync;
        sync();
      });
      document.querySelectorAll('[data-vbody]').forEach(sel=>{
        const i=sel.getAttribute('data-vbody');
        const syncRow=()=>{
          const mode=fleetVehicleHeightUiMode(sel.value);
          const wrap=document.querySelector(`[data-vfloor-wrap="${i}"]`);
          if(wrap) wrap.hidden=mode!=='open';
          const vl=document.querySelector(`[data-vl="${i}"]`);
          const vw=document.querySelector(`[data-vw="${i}"]`);
          const vh=document.querySelector(`[data-vh="${i}"]`);
          if(vl){
            const lbl=fleetVehicleLengthLabelFor(sel.value);
            vl.placeholder=lbl.replace(', м','');
            vl.title=lbl;
          }
          if(vw){
            const lbl=fleetVehicleWidthLabelFor(sel.value);
            vw.placeholder=lbl.replace(', м','');
            vw.title=lbl;
          }
          if(vh){
            const lbl=fleetVehicleHeightLabelFor(sel.value);
            vh.placeholder=lbl.replace(', м','');
            vh.title=lbl;
          }
        };
        sel.onchange=syncRow;
        syncRow();
      });
    };
    const paintDrivers=()=>{
      $('co-drivers').innerHTML=ed.drivers.map((d,i)=>`
        <div class="card" style="margin:6px 0">
          <input data-dn="${i}" placeholder="ФИО водителя" value="${esc(d.name)}" />
          <input data-dp="${i}" inputmode="tel" placeholder="+79990000000" value="${esc(formatPhone(d.phone||''))}" />
          <button type="button" class="secondary" data-ddel="${i}">Удалить</button>
        </div>`).join('')||`<div class="hint">Нет водителей</div>`;
      document.querySelectorAll('[data-ddel]').forEach(b=>b.onclick=()=>{ ed.drivers.splice(+b.dataset.ddel,1); paintDrivers(); });
    };
    return {paintContacts,paintOwnDrivers,paintOwnVehicles,paintVehicles,paintDrivers};
}
