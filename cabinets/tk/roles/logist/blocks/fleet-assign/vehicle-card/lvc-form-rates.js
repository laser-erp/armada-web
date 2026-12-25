/* Карточка ТС: секция «Тариф / ГСМ норма» — норма расхода и тариф машины (override тарифа компании). */
function vccTariffSectionHtml(v){
  const cons=v.consumptionPer100Km>0?v.consumptionPer100Km:20;
  const inher=v.rates===null;
  const summary=(inher?'тариф компании':'свои условия')+' · '+cons+' л/100 км';
  return `${vccSecOpen('tariff','Тариф / ГСМ норма',false,summary)}
      <div class="fin-grid">
        <label>Норма расхода ГСМ, л/100 км<input id="vc-cons" inputmode="decimal" value="${cons}" placeholder="20" /></label>
        <p class="hint svc-full">Норма используется в расчётах ГСМ и рекомендаций по заказу. Тариф машины — это переопределение тарифа компании по типу кузова: пока он «унаследован от компании», используется «Тарифы и оплата» компании; свои условия применяются только к этой машине.</p>
      </div>
      ${typeof ratesTabHtml==='function'?ratesTabHtml(v,null):''}
      ${typeof isGaz33104Valdai==='function'&&isGaz33104Valdai(v)?gaz33104LubeTableHtml():''}
    ${vccSecClose()}`;
}
