/* Карточка ТС логиста: данные для формы (интервалы, журнал, экипаж, фирма). Разделение 7.4, пачка 27 — вычисления перенесены без изменений; HTML формы — в lvc-form-*.js. */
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
