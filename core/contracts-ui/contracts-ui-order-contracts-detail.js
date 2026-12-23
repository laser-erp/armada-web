/* Функции contracts-ui.js (orderContractsDetailHtml, wireOrderContractsDetail) — перенесено без изменений (разделение >200 строк). */
function orderContractsDetailHtml(o){
  if(!o) return '';
  migrateContractsRegistry();
  const cpId=cpIdFromOrder(o);
  const mains=cpId?contractsForCounterparty(cpId):[];
  const curMain=o.contractId||'';
  const trip=o.tripContractId?findContractById(o.tripContractId):findContractById(`ctr-mig-trip-${o.id}`);
  const main=curMain?findContractById(curMain):mains.find(c=>c.status==='active')||mains[0];
  const pay=main&&main.paymentTerms?main.paymentTerms:(trip&&trip.paymentTerms);
  const opts=mains.map(c=>`<option value="${esc(c.id)}" ${c.id===curMain?'selected':''}>${esc(c.contractNumber)} · ${esc(contractStatusLabel(c.status))}</option>`).join('');
  return `<section class="form-section" id="order-contracts-section">
    <h2 class="form-section-title">Договоры</h2>
    <div class="form-fields">
      <label for="d-main-contract">Основной договор</label>
      <select id="d-main-contract">
        <option value="">— не выбран —</option>
        ${opts||''}
      </select>
      <p class="hint">Договор-заявка: <strong>${esc(trip&&trip.contractNumber||'—')}</strong>${trip&&trip.signedAt?` · ${esc(typeof dateTime==='function'?dateTime(trip.signedAt):trip.signedAt)}`:''}</p>
      ${pay?`<p class="hint">Оплата: ${esc(contractPaymentTermText(pay)||(pay.description||''))}</p>`:''}
      ${trip?`<button type="button" class="secondary" id="d-open-trip-contract" style="width:auto">Открыть договор-заявку</button>`:''}
      ${main?`<button type="button" class="secondary" id="d-open-main-contract" style="width:auto;margin-left:6px">Открыть основной договор</button>`:''}
    </div>
  </section>`;
}

function wireOrderContractsDetail(o){
  const mainSel=$('d-main-contract');
  if(mainSel) mainSel.onchange=()=>{ o.contractId=mainSel.value||null; };
  $('d-open-trip-contract')&&($('d-open-trip-contract').onclick=()=>{
    const t=o.tripContractId?findContractById(o.tripContractId):findContractById(`ctr-mig-trip-${o.id}`);
    if(t) openContractEditor(t,{});
  });
  $('d-open-main-contract')&&($('d-open-main-contract').onclick=()=>{
    const m=o.contractId?findContractById(o.contractId):null;
    if(m) openContractEditor(m,{});
  });
}
