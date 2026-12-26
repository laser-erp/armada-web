/* АРМАДА кабинет логиста (заявка) — поиск заказчика, время, ставка/₽ за км, предупреждение о документах водителя, отмена. Фаза 7.3 (часть 6): перенос из app.js без изменений. */
function refreshDriverDocsWarnBox(el, driverName, firmId){
  if(!el) return;
  if(!shouldCheckDriverDocs(driverName)){
    el.innerHTML='';
    el.hidden=true;
    return;
  }
  const rec=typeof findDriverRecord==='function'?findDriverRecord(driverName, firmId):null;
  const html=driverDocsWarnBoxHtml(rec, driverName);
  el.innerHTML=html;
  el.hidden=!html;
}

function findCustomer(name){
  // совместимость: заказчик = компания с ролью customer (или любая по имени)
  // Евгений 18.11: отдельный список заказчиков не нужен — только фирмы из «Контрагентов».
  return findCompanyByName(name)||null;
}

function toTimeHmValue(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Диалог причины отмены заказа: null — пользователь отказался; иначе непустая строка (пустое поле → defaultReason). */
function promptOrderCancelReason(defaultReason){
  const def=String(defaultReason||'Отменён').trim()||'Отменён';
  const overlay=armadaPromptReasonEnsureOverlay();
  const input=$('armada-prompt-reason-input');
  const okBtn=$('armada-prompt-reason-ok');
  const cancelBtn=$('armada-prompt-reason-cancel');
  if(input){
    input.value=def;
    armadaApplyMobileEnterKeyHints(overlay);
  }
  overlay.hidden=false;
  document.body.classList.add('armada-confirm-open');
  return new Promise(resolve=>{
    const done=v=>{ overlay.hidden=true; document.body.classList.remove('armada-confirm-open'); resolve(v); };
    const onOk=()=>{
      const raw=input?String(input.value||'').trim():'';
      cleanup();
      done(raw||def);
    };
    const onCancel=()=>{ cleanup(); done(null); };
    const onKey=e=>{ if(e.key==='Escape'){ e.preventDefault(); onCancel(); } };
    function cleanup(){
      if(okBtn) okBtn.onclick=null;
      if(cancelBtn) cancelBtn.onclick=null;
      overlay.onclick=null;
      document.removeEventListener('keydown', onKey);
    }
    if(okBtn) okBtn.onclick=onOk;
    if(cancelBtn) cancelBtn.onclick=onCancel;
    overlay.onclick=e=>{ if(e.target===overlay) onCancel(); };
    document.addEventListener('keydown', onKey);
    setTimeout(()=>{ try{ input&&input.focus(); input&&input.select(); }catch(_){} }, 0);
  });
}

function formatOrderCancelAdminLine(o){
  if(!o) return '';
  const cancelled=!!(o.cancelledAt||(o.closedAt&&o.cancelReason));
  if(!cancelled) return '';
  const when=orderCancelDisplayAt(o);
  const whenStr=when&&typeof dateTime==='function'?dateTime(when):'';
  const reason=String(o.cancelReason||'Отменён').trim()||'Отменён';
  const who=o.cancelledBy&&String(o.cancelledBy.name||'').trim();
  if(who&&whenStr) return `Отменён ${whenStr}, ${who}: ${reason}`;
  if(who) return `Отменён, ${who}: ${reason}`;
  if(whenStr) return `Отменён ${whenStr}: ${reason}`;
  return `Отменён: ${reason}`;
}

function wireRateAutoFill(order){
  const map={ 'd-vat':'withVat', 'd-novat':'withoutVat', 'd-cash':'cash' };
  Object.keys(map).forEach(id=>{
    const el=$(id); if(!el) return;
    el.oninput=()=>{
      const raw=(el.value||'').trim().replace(',','.');
      const amount=+raw; if(!(amount>0)) return;
      const form=map[id];
      const t=fillRatesFrom(form, amount);
      $('d-form').value=form;
      if(id!=='d-vat') $('d-vat').value=String(t.withVat);
      if(id!=='d-novat') $('d-novat').value=String(t.withoutVat);
      if(id!=='d-cash') $('d-cash').value=String(t.cash);
      const estRaw=(($('d-estimate-km')||{}).value||'').replace(/\D/g,'');
      const km=billableKm(order||{}, estRaw?+estRaw:null);
      if(km && $('d-perkm')) $('d-perkm').value=String(round2(t.cash/km));
      updatePerKmPreview(order);
    };
  });
}

function wirePerKmInputs(order){
  const apply=()=>{
    const d=draftTariffFromDom(order||{});
    const ready=typeof adminOrderTariffCalcReady!=='function'||adminOrderTariffCalcReady(d);
    const b=ready?calculateClientTariff(d, financeForOrder(d)):null;
    updatePerKmPreview(order);
    if(!b) return;
    const t=fillRatesFrom('cash', b.totalCash);
    // форму оплаты не подменяем: её выбирает заказ/пользователь (см. orderPaymentFormForSave)
    $('d-cash').value=String(t.cash);
    $('d-novat').value=String(t.withoutVat);
    $('d-vat').value=String(t.withVat);
  };
  ['d-perkm','d-perhour','d-estimate-km','d-estimate-hours','d-work-hours','d-empty-after','d-overnight-rate','d-overnight-nights'].forEach(id=>{
    $(id)&&($(id).oninput=apply);
  });
  apply();
}
