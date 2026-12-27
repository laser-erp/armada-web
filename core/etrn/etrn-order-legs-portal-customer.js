/* /z: список всех ЭТрН заказа по плечам, подпись T1/T3 по каждой. */
function customerEtrnLegsCardHtml(o){
  if(!o||typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)){
    return typeof customerPaperTnOrderHintHtml==='function'?customerPaperTnOrderHintHtml(o):'';
  }
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  if(!list.length) return '';
  const blocks=list.map((et,i)=>{
    const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
    const title=typeof etrnLegDisplayTitle==='function'?etrnLegDisplayTitle(o,et,i):`Плечо ${i+1}`;
    const t=et.tituls||{};
    const stat=['t1','t2','t3','t4'].map(k=>`${k.toUpperCase()} ${t[k]==='signed'?'✓':(t[k]==='error'?'!':'…')}`).join(' · ');
    const t1=typeof customerEtrnT1SignHtml==='function'?customerEtrnT1SignHtml(view, et.externalId, true):'';
    const t3=typeof customerEtrnT3SignHtml==='function'?customerEtrnT3SignHtml(view, et.externalId, true):'';
    return `<div class="cust-etrn-leg" data-etrn-ext="${esc(et.externalId||'')}">
      <div class="cust-etrn-leg-head"><strong>${esc(title)}</strong><span class="hint">${esc(stat)}</span></div>
      ${et.source==='shipper'?'<p class="hint">ЭТрН от заказчика</p>':''}
      ${t1}${t3}
    </div>`;
  }).join('');
  return `<div class="cust-etrn-legs">${blocks}</div>`;
}
function customerEtrnLegsSignHtml(o){
  return customerEtrnLegsCardHtml(o);
}
