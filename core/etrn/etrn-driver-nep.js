/* НЭП водителя по конкретной ЭТрН (плечу): load/unload, не общий на заказ. */
function driverConfirmEtrnNep(orderId, kind, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o||!o.etrn||(kind!=='load'&&kind!=='unload')) return false;
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  const target=(ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
  if(!target) return false;
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  if(kind==='load'&&!etrnPrereqDone(view,'t1')){ alert('Сначала подпись T1 грузоотправителя.'); return false; }
  if(orderEtrnDriverNepAt(view, kind)) return true;
  const by=typeof DRIVER!=='undefined'&&DRIVER?DRIVER:'водитель';
  target.etrnDriverNep=Object.assign({}, target.etrnDriverNep||view.etrnDriverNep||{}, { [kind+'At']:new Date().toISOString(), [kind+'By']:by });
  const isPrimary=target===o.etrn||(target.externalId&&o.etrn&&String(target.externalId)===String(o.etrn.externalId));
  if(isPrimary) o.etrnDriverNep=Object.assign({}, o.etrnDriverNep||{}, target.etrnDriverNep);
  if(typeof etrnApplyList==='function'&&Array.isArray(o.etrns)){
    etrnApplyList(o, list.map(e=>String(e&&e.externalId||'')===String(target.externalId||'')?target:e));
  }
  upsertOrder(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch(`etrn-nep-${kind}`);
  if(typeof logOpsEvent==='function') logOpsEvent('etrn',`НЭП водителя (${kind==='load'?'принял':'сдал'}) заказ ${o.sequentialNumber}`,{ orderId, kind, externalId:target.externalId||null });
  return true;
}

function driverConfirmEtrnNepAllLegs(orderId, kind){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return false;
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  if(!list.length) return false;
  for(const et of list){
    const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
    if(orderEtrnDriverNepAt(view, kind)) continue;
    if(!driverConfirmEtrnNep(orderId, kind, et.externalId)) return false;
  }
  return true;
}
