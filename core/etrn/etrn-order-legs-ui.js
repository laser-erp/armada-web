/* UI ЭТрН по плечам: блок в карточке, чек-лист по всем ЭТрН, кнопка подписи. */
function etrnLegMineTitul(o, et){
  if(!et||!et.tituls||typeof orderEtrnWeAreCarrier!=='function'||!orderEtrnWeAreCarrier(o)) return null;
  const view={...o, etrn:et};
  if(et.tituls.t2==='pending'&&typeof etrnTitulSignAllowed==='function'&&etrnTitulSignAllowed(view,'t2').ok) return 't2';
  if(et.tituls.t4==='pending'&&typeof etrnTitulSignAllowed==='function'&&etrnTitulSignAllowed(view,'t4').ok) return 't4';
  return null;
}
function etrnLegTitulsHtml(o, et){
  if(!et||!et.tituls) return '<p class="hint">ЭТрН на это плечо ещё не создана.</p>';
  const isMineCarrier=typeof orderEtrnWeAreCarrier==='function'&&orderEtrnWeAreCarrier(o);
  const rows=Object.entries(et.tituls).map(([k,v])=>{
    const isMine=(k==='t2'||k==='t4')&&isMineCarrier;
    const rowCls=isMine&&v==='pending'?' etrn-titul-row--mine':'';
    const canSign=et.sandbox&&v!=='signed'&&(isMine||typeof isSuperAdmin==='function'&&isSuperAdmin());
    const btn=canSign?`<button type="button" class="primary etrn-titul-sign" data-order-id="${esc(o.id)}" data-titul="${esc(k)}" data-etrn-ext="${esc(et.externalId||'')}">Подписать</button>`:'';
    const stLbl=typeof etrnTitulStatusLabel==='function'?etrnTitulStatusLabel(v):v;
    const stSpan=`<span class="etrn-titul-st ${v==='signed'?'ok':(isMine&&v==='pending'?'warn':'')}">${esc(stLbl)}</span>`;
    return `<div class="calc-row etrn-titul-row${rowCls}"><span>${esc(etrnTitulLabel(k))}<br><span class="hint">${esc(etrnTitulWhenHint(k))}</span></span><span class="etrn-titul-actions">${stSpan}${btn}</span></div>`;
  }).join('');
  return `<div class="calc etrn-tituls-panel">${rows}</div>`;
}
function etrnLegBannerHtml(o, et, mine){
  if(!mine) return '';
  return `<div class="etrn-sign-banner" role="status"><strong>Нужна ваша подпись перевозчика (${mine.toUpperCase()})</strong><span class="hint">${mine==='t4'?'Подпишите после «Груз сдал» водителя — затем подпись грузополучателя (T3).':'Подпишите на погрузке — иначе ЭТрН не закроется.'}</span></div>`;
}
function etrnLegCardHtml(o, et, leg, i){
  const epd=state.settings&&state.settings.epdOperator?String(state.settings.epdOperator):'';
  const mine=etrnLegMineTitul(o, et);
  const head=et
    ? `<p class="hint">Оператор: <strong>${esc(et.operatorId||epd||'—')}</strong> · ID: ${esc(et.externalId||'—')}${et.sandbox?' · sandbox':''} · ${esc(et.status||'draft')}</p>${et.createdAt?`<p class="hint">Создан: ${esc(dateTime(et.createdAt))}</p>`:''}`
    : `<p class="hint">Оператор: ${esc(epd||'—')} · ЭТрН на это плечо ещё не создана</p>`;
  return `<article class="etrn-leg-card" data-etrn-leg="${esc(leg.leg)}">
    <h3 class="etrn-leg-title">${esc(etrnLegTitle(et, leg, i))}</h3>
    ${etrnLegBannerHtml(o, et, mine)}
    ${head}
    ${etrnLegTitulsHtml(o, et)}
    ${et&&et.lastError?`<p class="error">${esc(et.lastError)}</p>`:''}
  </article>`;
}
function orderEtrnLegsSectionHtml(o){
  if(!o||typeof orderEtrnVisible==='function'&&!orderEtrnVisible(o)) return '';
  if(typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  const list=etrnListOf(o), legs=etrnLegsFromOrder(o);
  const rows=legs.map((leg,i)=>etrnLegCardHtml(o, list[i]||null, leg, i));
  for(let i=legs.length;i<list.length;i++) rows.push(etrnLegCardHtml(o, list[i], {leg:i+1,from:etrnTrim(list[i].from),to:etrnTrim(list[i].to)}, i));
  const needCreate=legs.some((_,i)=>!(list[i]&&list[i].externalId));
  const createBtn=`<button type="button" class="secondary" id="etrn-create" ${needCreate?'':'disabled'}>${needCreate?'Создать ЭТрН':'ЭТрН созданы'}</button>`;
  return `
    <section class="form-section etrn-admin-section" id="etrn-section">
      <h2 class="form-section-title">ЭТрН по плечам</h2>
      <div class="etrn-section-body">
        ${typeof etrnT1KepHintHtml==='function'?etrnT1KepHintHtml(true):''}
        ${rows.join('')}
        <div class="row etrn-section-actions">
          ${createBtn}
          <span class="hint" id="etrn-status"></span>
        </div>
      </div>
    </section>`;
}
function etrnLegCheckChips(o, et){
  const t=et&&et.tituls||{};
  const view={...o, etrn:et};
  const qrOk=et&&typeof orderEtrnQrAllowed==='function'?orderEtrnQrAllowed(view):(t.t1==='signed');
  const items=[
    {k:'T1',ok:t.t1==='signed',tip:'Грузоотправитель · до выезда с грузом'},
    {k:'T2',ok:t.t2==='signed',tip:'Перевозчик · приём на погрузке'},
    {k:'QR',ok:!!qrOk,tip:'QR инспектору · после T2'},
    {k:'T3',ok:t.t3==='signed',tip:'Грузополучатель · на выгрузке'},
    {k:'T4',ok:t.t4==='signed',tip:'Перевозчик · подтверждение доставки'}
  ];
  return items.map(it=>`<span class="etrn-check${it.ok?' etrn-check--on':''}" title="${esc(it.tip)}"><span class="etrn-check-mark" aria-hidden="true">${it.ok?'✓':'○'}</span>${esc(it.k)}</span>`).join('');
}
function orderEtrnLegsChecklistHtml(o, opts){
  opts=opts||{};
  if(!o||typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  const list=etrnListOf(o), legs=etrnLegsFromOrder(o);
  const rows=legs.map((leg,i)=>{
    const et=list[i]||null;
    const title=opts.compact?`П${leg.leg}`:etrnLegTitle(et,leg,i);
    return `<div class="etrn-leg-check"><div class="etrn-leg-check-title">${esc(title)}</div><div class="etrn-check-row">${etrnLegCheckChips(o,et)}</div></div>`;
  });
  for(let i=legs.length;i<list.length;i++){
    rows.push(`<div class="etrn-leg-check"><div class="etrn-leg-check-title">${esc(`ЭТрН ${i+1}`)}</div><div class="etrn-check-row">${etrnLegCheckChips(o,list[i])}</div></div>`);
  }
  return `<div class="etrn-checklist etrn-checklist--multi${opts.compact?' etrn-checklist--compact':''}" role="group" aria-label="ЭТрН по плечам">${rows.join('')}</div>`;
}
function orderEtrnLegsActionHtml(o){
  if(!o||typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  if(typeof orderEtrnVisible==='function'&&!orderEtrnVisible(o)) return '';
  if(typeof orderEtrnWeAreCarrier!=='function'||!orderEtrnWeAreCarrier(o)) return '';
  const hit=orderEtrnLegsPending(o);
  if(hit){
    return `<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--ready" data-etrn-sign-order="${esc(o.id)}" data-etrn-titul="${esc(hit.titul)}" data-etrn-ext="${esc(hit.etrn.externalId||'')}" title="${hit.titul==='t2'?'Приём груза перевозчиком на погрузке':'Выдача груза перевозчиком на выгрузке'}">Подписать ${esc(hit.titul.toUpperCase())}</button>`;
  }
  const list=etrnListOf(o);
  const waitT1=list.find(e=>e&&e.tituls&&e.tituls.t1==='pending');
  if(waitT1&&typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)){
    return '<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--wait" disabled title="Ждём подпись грузоотправителя (T1) до выезда">T1 · ждём ГО</button>';
  }
  const waitT3=list.find(e=>e&&e.tituls&&e.tituls.t3==='pending'&&e.tituls.t2==='signed');
  if(waitT3) return '<button type="button" class="secondary admin-etrn-card-sign admin-etrn-card-sign--wait" disabled title="Ждём подпись грузополучателя (T3)">T3 · ждём ГП</button>';
  return '';
}
