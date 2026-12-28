/* UI ЭТрН по плечам: блок в карточке (/a), чек-лист по всем N, ручное назначение плеча. */
function etrnLegMineTitul(o, et){
  if(!et||!et.tituls||typeof orderEtrnWeAreCarrier!=='function'||!orderEtrnWeAreCarrier(o)) return null;
  const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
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
  const head=et
    ? `<p class="hint">Оператор: <strong>${esc(et.operatorId||epd||'—')}</strong> · ID: ${esc(et.externalId||'—')}${et.sandbox?' · sandbox':''} · ${esc(et.status||'draft')}</p>${et.createdAt?`<p class="hint">Создан: ${esc(dateTime(et.createdAt))}</p>`:''}`
    : `<p class="hint">Оператор: ${esc(epd||'—')} · ЭТрН на это плечо ещё не создана</p>`;
  return `<article class="etrn-leg-card" data-etrn-leg="${esc(leg.leg)}">
    <h3 class="etrn-leg-title">${esc(etrnLegTitle(et, leg, i))}</h3>
    ${etrnLegBannerHtml(o, et, etrnLegMineTitul(o, et))}
    ${head}
    ${etrnLegTitulsHtml(o, et)}
    ${et&&et.lastError?`<p class="error">${esc(et.lastError)}</p>`:''}
  </article>`;
}
function etrnLegAssignSelectHtml(o, et){
  const cur=Number(et&&et.leg)||0;
  const legs=etrnLegsFromOrder(o);
  const opts=['<option value="">Плечо не определено</option>'].concat(legs.map((l,i)=>
    `<option value="${l.leg}"${cur===l.leg?' selected':''}>${esc(etrnLegTitle(null,l,i))}</option>`
  )).join('');
  return `<label class="hint etrn-leg-assign-row">Плечо:
    <select class="etrn-leg-assign" data-etrn-assign-order="${esc(o.id)}" data-etrn-ext="${esc(et&&et.externalId||'')}">${opts}</select>
  </label>`;
}
function etrnLegEntryHtml(o, et, leg){
  const mine=etrnLegMineTitul(o, et);
  const epd=state.settings&&state.settings.epdOperator?String(state.settings.epdOperator):'';
  const unassigned=!Number(et.leg)||!leg;
  return `<div class="etrn-leg-entry" data-etrn-ext="${esc(et.externalId||'')}">
    <p class="hint">Оператор: <strong>${esc(et.operatorId||epd||'—')}</strong> · ID: ${esc(et.externalId||'—')}${et.sandbox?' · sandbox':''} · ${esc(et.status||'draft')}</p>
    ${et.createdAt?`<p class="hint">Создан: ${esc(dateTime(et.createdAt))}</p>`:''}
    ${unassigned&&(et.from||et.to)?`<p class="hint">В ЭТрН: ${esc(et.from||'—')} → ${esc(et.to||'—')}</p>`:''}
    ${etrnLegAssignSelectHtml(o, et)}
    ${etrnLegBannerHtml(o, et, mine)}
    ${etrnLegTitulsHtml(o, et)}
    ${et.lastError?`<p class="error">${esc(et.lastError)}</p>`:''}
  </div>`;
}
function etrnLegGroupHtml(o, leg, entries, idx){
  const title=etrnLegTitle(null, leg, idx);
  const body=entries.length
    ? entries.map(et=>etrnLegEntryHtml(o, et, leg)).join('')
    : '<p class="hint">ЭТрН на это плечо ещё не создана.</p>';
  return `<article class="etrn-leg-card" data-etrn-leg="${esc(leg.leg)}">
    <h3 class="etrn-leg-title">${esc(title)}</h3>
    ${body}
  </article>`;
}
function orderEtrnLegsSectionHtml(o){
  if(!o||typeof orderEtrnVisible==='function'&&!orderEtrnVisible(o)) return '';
  if(typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  const allList=etrnListOf(o), list=typeof etrnRealListLocal==='function'?etrnRealListLocal(allList):allList, legs=etrnLegsFromOrder(o);
  const blockedReason=typeof etrnBlockedReasonLocal==='function'?etrnBlockedReasonLocal(allList):'';
  const hasShipper=list.some(e=>etrnTrim(e.source)==='shipper');
  const rows=[];
  if(blockedReason) rows.push(`<p class="hint etrn-blocked-status">ЭТрН не создана: ${esc(blockedReason)}</p>`);
  legs.forEach((leg,i)=>{
    const entries=list.filter(e=>Number(e.leg)===leg.leg);
    if(entries.length||!hasShipper) rows.push(etrnLegGroupHtml(o, leg, entries, i));
  });
  const unassigned=list.filter(e=>!Number(e.leg)||!legs.some(l=>l.leg===Number(e.leg)));
  if(unassigned.length){
    rows.push(`<article class="etrn-leg-card etrn-leg-card--unassigned" data-etrn-leg="none">
      <h3 class="etrn-leg-title">Плечо не определено</h3>
      ${unassigned.map(et=>etrnLegEntryHtml(o, et, null)).join('')}
    </article>`);
  }
  const needCreate=!hasShipper&&legs.some(leg=>!list.some(e=>Number(e.leg)===leg.leg&&etrnTrim(e.externalId)));
  const btnLabel=needCreate?'Создать ЭТрН':(hasShipper?'ЭТрН от заказчика':'ЭТрН созданы');
  const createBtn=`<button type="button" class="secondary" id="etrn-create" ${needCreate?'':'disabled'}>${btnLabel}</button>`;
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
  const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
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
  const allList=etrnListOf(o), list=typeof etrnRealListLocal==='function'?etrnRealListLocal(allList):allList;
  if(!list.length) return '';
  const rows=list.map((et,i)=>{
    const title=opts.compact?`ЭТрН ${i+1}`:etrnLegDisplayTitle(o,et,i);
    return `<div class="etrn-leg-check"><div class="etrn-leg-check-title">${esc(title)}</div><div class="etrn-check-row">${etrnLegCheckChips(o,et)}</div></div>`;
  });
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
function applyEtrnLegAssign(orderId, ext, legValue){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return false;
  const list=etrnListOf(o);
  const target=list.find(e=>String(e&&e.externalId||'')===String(ext||''));
  if(!target) return false;
  const n=Number(legValue)||0;
  if(!n){
    delete target.leg; delete target.from; delete target.to; target.legUnassigned=true;
  }else{
    const leg=etrnLegsFromOrder(o).find(l=>l.leg===n);
    if(!leg) return false;
    target.leg=n; target.from=leg.from; target.to=leg.to; target.fromName=leg.fromName||''; target.fromInn=leg.fromInn||''; target.toName=leg.toName||''; target.toInn=leg.toInn||''; delete target.legUnassigned;
    if(etrnTrim(target.source)==='shipper'){
      for(let i=list.length-1;i>=0;i--){
        const e=list[i];
        if(e!==target&&Number(e.leg)===n&&etrnTrim(e.source)!=='shipper') list.splice(i,1);
      }
    }
  }
  etrnApplyList(o,list);
  if(typeof upsertOrder==='function') upsertOrder(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('etrn-leg-assign');
  if(typeof etrnPersistOrder==='function') etrnPersistOrder(o);
  if(typeof openDetail==='function') openDetail(orderId);
  else if(typeof renderAdmin==='function') renderAdmin();
  return true;
}
function wireOrderEtrnLegAssign(root){
  (root||document).querySelectorAll('.etrn-leg-assign').forEach(sel=>{
    if(sel.dataset.etrnAssignWired) return;
    sel.dataset.etrnAssignWired='1';
    sel.onchange=()=>applyEtrnLegAssign(sel.dataset.etrnAssignOrder, sel.dataset.etrnExt, sel.value);
  });
}
