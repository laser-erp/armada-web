/* Карточка ТС: секция «Тариф / ГСМ норма» — норма расхода и тариф машины (override тарифа компании). */
function vccTariffSectionHtml(v){
  const cons=v.consumptionPer100Km>0?v.consumptionPer100Km:20;
  const inher=v.rates===null;
  const summary=(inher?'тариф компании':'свои условия')+' · '+cons+' л/100 км';
  return `${vccSecOpen('tariff','Тариф / ГСМ норма',false,summary)}
      ${typeof vccRatesHtml==='function'?vccRatesHtml(v):''}
      ${typeof isGaz33104Valdai==='function'&&isGaz33104Valdai(v)?gaz33104LubeTableHtml():''}
    ${vccSecClose()}`;
}
