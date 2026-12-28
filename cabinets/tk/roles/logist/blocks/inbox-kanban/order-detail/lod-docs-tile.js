/* Плитка «Документы» в карточке «Деньги и документы»: пересчёт после смены статуса документа,
   чтобы она не оставалась «неполные» до переоткрытия карточки. Правило статуса не меняется:
   «готовы» — только когда все DOC_KINDS в статусе signed. */
function refreshOrderDocsTile(orderId){
  try{
    const o=(state.orders||[]).find(x=>x.id===orderId);
    if(!o) return;
    if(typeof ensureOrderDocs==='function') ensureOrderDocs(o);
    const kinds=typeof DOC_KINDS!=='undefined'?DOC_KINDS:[];
    if(!kinds.length) return;
    const card=document.querySelector('#detail-form .ota-card[data-ota-group="money"]');
    if(!card) return;
    const list=kinds.map(k=>o.docs&&o.docs[k.id]||{status:'draft'});
    const status=list.every(d=>d.status==='signed')?'готовы':'неполные';
    const metric=[...card.querySelectorAll('.metric-strip .m')].find(m=>{
      const label=m.querySelector('span');
      return label&&label.textContent.trim()==='Документы';
    });
    if(!metric) return;
    const val=metric.querySelector('b'); if(val) val.textContent=status;
    metric.classList.toggle('warn',status==='неполные');
    const chip=card.querySelector('[data-money-doc-chip]');
    if(chip){ chip.textContent='документы: '+status; chip.classList.toggle('is-warn',status==='неполные'); }
  }catch(_){}
}
