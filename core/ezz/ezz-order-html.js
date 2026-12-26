/* ЭЗЗ (заказ-заявка): чек-лист в шапке карточки, блок с титулами Т1/Т2 и подписью перевозчика. */
function orderEzzStatusLabel(e){
  const st=String(e&&e.status||'');
  if(st==='waiting_t2') return 'ждёт Т2';
  if(st==='confirmed') return 'подтверждена';
  if(st==='declined') return 'отказ';
  if(st==='sent_t1') return 'отправлена грузоотправителю';
  return '—';
}
/** Подпись номера заявки заказчика (наш номер заказа показывается отдельно). */
function orderEzzCustomerNumberText(o){
  const n=o&&o.ezz&&o.ezz.number;
  if(n==null||String(n).trim()==='') return '';
  const escFn=typeof esc==='function'?esc:(s=>String(s==null?'':s));
  return `Заявка заказчика №${escFn(String(n).trim())}`;
}
function orderEzzCustomerNumberLineHtml(o){
  const t=orderEzzCustomerNumberText(o);
  return t?`<p class="hint ezz-customer-number">${t}</p>`:'';
}
function orderEzzChecklistHtml(o){
  const e=o&&o.ezz; if(!e) return '';
  const escFn=typeof esc==='function'?esc:(s=>String(s==null?'':s));
  const t1ok=!!(e.tituls&&e.tituls.t1==='signed');
  const t2ok=!!(e.tituls&&e.tituls.t2==='signed');
  return `<div class="etrn-checklist etrn-checklist--compact ezz-facts" role="button" aria-label="ЭЗЗ" tabindex="0" title="Открыть ЭЗЗ"><div class="etrn-check-step">ЭЗЗ: ${escFn(orderEzzStatusLabel(e))}</div><div class="etrn-check-row"><span class="etrn-check" title="Титул грузоотправителя"><span class="etrn-check-mark" aria-hidden="true">${t1ok?'✔':'○'}</span>Т1</span><span class="etrn-check" title="Титул перевозчика"><span class="etrn-check-mark" aria-hidden="true">${t2ok?'✔':'○'}</span>Т2</span></div></div>`;
}
function orderEzzBlockHtml(o){
  const e=o&&o.ezz; if(!e) return '';
  const escFn=typeof esc==='function'?esc:(s=>String(s==null?'':s));
  const st=String(e.status||'');
  const t1ok=!!(e.tituls&&e.tituls.t1==='signed');
  const t2ok=!!(e.tituls&&e.tituls.t2==='signed');
  const num=[e.number?('Заявка заказчика №'+e.number):'', e.date||''].filter(Boolean).join(' от ')||'—';
  const banner=st==='waiting_t2'?`<div class="etrn-sign-banner" role="status"><strong>Нужна ваша подпись перевозчика (Т2)</strong><span class="hint">Проверьте водителя, ТС и стоимость — они уйдут в Т2, затем подтвердите в приложении «Госключ».</span></div>`:'';
  const actions=st==='waiting_t2'
    ?`<div class="row etrn-section-actions"><button type="button" class="primary" id="ezz-t2-sign">Подписать Т2 (Госключ)</button><button type="button" class="secondary" id="ezz-t2-decline" style="background:#fff;color:var(--ink,#17191A);border:1px solid var(--border,#CFD2D2)">Отказать</button><span class="hint" id="ezz-status"></span></div>`
    :`<div class="row etrn-section-actions"><span class="hint" id="ezz-status">${st==='confirmed'?'Т2 подписан, заказ-заявка подтверждена.':(st==='declined'?'Перевозчик отказал в заказ-заявке.':'Статус: '+escFn(orderEzzStatusLabel(e)))}</span></div>`;
  return `<section class="form-section" id="ezz-section">
    <h2 class="form-section-title">ЭЗЗ (заказ-заявка)</h2>
    <div class="etrn-section-body">
      <p class="hint">Оператор: <strong>Контур.Диадок</strong> · ${escFn(num)} · статус: ${escFn(orderEzzStatusLabel(e))}</p>
      ${banner}
      <div class="calc etrn-tituls-panel">
        <div class="calc-row etrn-titul-row"><span>Т1 · грузоотправитель<br><span class="hint">${escFn(o.customer||'')}</span></span><span class="etrn-titul-actions"><span class="etrn-titul-st ${t1ok?'ok':'warn'}">${t1ok?'подписан':'ожидается'}</span></span></div>
        <div class="calc-row etrn-titul-row etrn-titul-row--mine"><span>Т2 · перевозчик<br><span class="hint">${escFn((o.ownCompanyName||'ООО «Армада»'))}${o.driverName?' · '+escFn(o.driverName):''}${o.vehiclePlate?' · '+escFn(o.vehiclePlate):''}</span></span><span class="etrn-titul-actions"><span class="etrn-titul-st ${t2ok?'ok':'warn'}">${t2ok?'подписан':'ждёт подписи'}</span></span></div>
      </div>
      ${actions}
    </div>
  </section>`;
}
async function ezzApiCall(orderId, kind, body){
  if(typeof API_BASE==='undefined'||!API_BASE) return { ok:false, status:0, data:{ message:'API недоступен' } };
  const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{ 'Content-Type':'application/json', Accept:'application/json' };
  let res;
  try{
    res=await fetch(`${API_BASE}/orders/${encodeURIComponent(orderId)}/ezz/${kind}`, { method:'POST', headers, body:JSON.stringify(body||{}) });
  }catch(err){
    return { ok:false, status:0, data:{ message:'Нет связи с сервером: '+String(err&&err.message||err).slice(0,120) } };
  }
  const data=await res.json().catch(()=>({}));
  return { ok:res.ok, status:res.status, data };
}
function orderEzzWire(root, o, opts){
  if(!root||!o||!o.ezz) return;
  const statusEl=root.querySelector('#ezz-status');
  const say=(m)=>{ if(statusEl) statusEl.textContent=String(m||''); };
  const applyOk=()=>{ if(opts&&typeof opts.reload==='function'){ try{ opts.reload(); }catch(_){} } };
  const sign=root.querySelector('#ezz-t2-sign');
  if(sign) sign.onclick=async()=>{
    sign.disabled=true; say('Готовим и подписываем Т2…');
    const r=await ezzApiCall(o.id,'t2',{});
    if(r.ok){
      o.ezz=Object.assign({}, o.ezz, { status:'confirmed', tituls:Object.assign({}, o.ezz.tituls||{}, { t2:'signed' }) });
      say('Т2 подписан и отправлен в ГИС ЭПД.');
      applyOk();
    } else if(r.status===202||(r.data&&r.data.code==='goskey_pending')){
      say(((r.data&&r.data.message)||'Подтвердите подпись в приложении «Госключ»')+'. Затем нажмите «Подписать Т2» ещё раз.');
      sign.disabled=false;
    } else {
      say('Не удалось: '+String((r.data&&(r.data.message||r.data.code))||('HTTP '+r.status)).slice(0,300));
      sign.disabled=false;
    }
  };
  const dec=root.querySelector('#ezz-t2-decline');
  if(dec) dec.onclick=async()=>{
    if(typeof confirm==='function'&&!confirm('Отклонить заказ-заявку (ЭЗЗ)?')) return;
    dec.disabled=true; say('Отправляем отказ…');
    const r=await ezzApiCall(o.id,'t2',{ decline:true, reason:'Отказ перевозчика' });
    if(r.ok){
      o.ezz=Object.assign({}, o.ezz, { status:'declined', tituls:Object.assign({}, o.ezz.tituls||{}, { t2:'signed' }) });
      say('Отказ отправлен грузоотправителю.');
      applyOk();
    } else {
      say('Не удалось: '+String((r.data&&(r.data.message||r.data.code))||('HTTP '+r.status)).slice(0,300));
      dec.disabled=false;
    }
  };
}
