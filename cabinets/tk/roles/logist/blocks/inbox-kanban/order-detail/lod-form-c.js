/* Карточка заявки логиста (openDetail из logist-order-detail.js): HTML формы, часть 3. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailFormHtmlC(o,id,ctx){
  const {portalOpen,tariffWrapOpen,m,tariffWrapClose,detailAsideHtml}=ctx;
  const pf=typeof orderPaymentFormSelected==='function'?orderPaymentFormSelected(o):(o.paymentForm||'cash');
  return `    ${typeof orderDriverVehicleDocsSectionHtml==='function'?orderDriverVehicleDocsSectionHtml(o):''}
    ${tariffWrapOpen}
    <section class="form-section">
      <h2 class="form-section-title">${portalOpen?'Тариф клиенту':'3. Тариф клиенту'}</h2>
      <p class="form-section-hint">${(()=>{
        const fin0=financeForOrder(o);
        const pick=typeof findTariffRuleForOrder==='function'?findTariffRuleForOrder(o, fin0):null;
        if(pick&&pick.missingRate) return `⚠ ${pick.label}. Заполните ₽/час: «Свой автопарк» → «Тариф».`;
        const f=typeof financeForOrderType==='function'?financeForOrderType(o, fin0):fin0;
        const kad=f.ratePerKmOutsideKad>0?`${f.ratePerKmOutsideKad} ₽/км`:'как сверх пакета';
        const band=pick&&pick.label?`Тариф: ${pick.label}. `:'';
        return `${band}Часы ${f.minWorkHours} ч · подача ${f.podachaHours} ч · пакет ${f.cityKmThreshold} км · сверх ${f.defaultRatePerKmCash} ₽/км · КАД: ${kad}.`;
      })()}</p>
      <div class="form-fields">
        <div class="form-pair">
          <div>
            <label for="d-perkm">руб/км сверх пакета (нал)</label>
            <input id="d-perkm" inputmode="decimal" value="${o.ratePerKmCash??''}" placeholder="например 80" />
          </div>
          <div>
            <label for="d-perhour">руб/час работы</label>
            <input id="d-perhour" inputmode="decimal" value="${o.ratePerHourWork??''}" placeholder="например 2000" />
          </div>
        </div>
        <div class="form-pair">
          <div>
            <label for="d-estimate-km">Ориентир км (груз + после)</label>
            <input id="d-estimate-km" inputmode="numeric" value="${o.estimateKm??''}" placeholder="например 80" />
          </div>
          <div>
            <label for="d-estimate-hours">Ориентир часов работы</label>
            <input id="d-estimate-hours" inputmode="decimal" value="${o.estimateWorkHours??''}" placeholder="например 4" />
          </div>
        </div>
        <label for="d-work-hours">Факт часов работы</label>
        <input id="d-work-hours" inputmode="decimal" value="${o.workHours??''}" placeholder="после закрытия" />
        <h3 style="margin:4px 0 0;font-size:.85rem">Ночное хранение</h3>
        <p class="form-section-hint">В сумму клиенту входит; в ЗП водителя — нет. При «осталась загружена» число ночей +1.</p>
        ${(o.staysLoadedOvernight||(o.overnightNights>0))?`<div class="hint" style="color:var(--accent)">Ночёвка с грузом${o.overnightNights?`: ${o.overnightNights} ноч.`:''}</div>`:''}
        <div class="form-pair">
          <div>
            <label for="d-overnight-rate">₽ за ночь (нал)</label>
            <input id="d-overnight-rate" inputmode="decimal" value="${o.overnightStorageRateCash??''}" placeholder="например 5000" />
          </div>
          <div>
            <label for="d-overnight-nights">Число ночей</label>
            <input id="d-overnight-nights" inputmode="numeric" value="${o.overnightNights??''}" placeholder="0" />
          </div>
        </div>
        <div class="calc" id="perkm-preview"></div>
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">4. Ставки и ЗП</h2>
      <p class="form-section-hint">Ставки — от «Заказчику» и формы оплаты; «Наличные» — справочно. С НДС = без НДС +22%.</p>
      <div class="form-fields">
        <label for="d-form">Форма оплаты для клиента (влияет на счёт, акт и НДС)</label>
        <select id="d-form">
          <option value="cash" ${pf==='cash'?'selected':''}>Наличные</option>
          <option value="withVat" ${pf==='withVat'?'selected':''}>С НДС</option>
          <option value="withoutVat" ${pf==='withoutVat'?'selected':''}>Без НДС</option>
          ${pf && !['cash','withVat','withoutVat'].includes(pf)?`<option value="${esc(pf)}" selected>— ${esc(pf)} —</option>`:''}
        </select>
        <p class="hint" id="d-form-hint">Без НДС — оплата на расчётный счёт без НДС; С НДС — на счёт с НДС (НДС 22%), если фирма — плательщик НДС. Наличные — без НДС.</p>
        <label for="d-payment-terms">Порядок расчётов (для документов)</label>
        <input id="d-payment-terms" value="${esc(o.paymentTerms||'')}" placeholder="если пусто — стандартная формулировка по форме оплаты" />
        <div class="form-pair">
          <div>
            <label for="d-vat">Ставка с НДС, руб</label>
            <input id="d-vat" inputmode="decimal" value="${o.rateWithVat??''}" placeholder="от руб/км" />
          </div>
          <div>
            <label for="d-novat">Ставка без НДС, руб</label>
            <input id="d-novat" inputmode="decimal" value="${o.rateWithoutVat??''}" placeholder="от руб/км" />
          </div>
        </div>
        <label for="d-cash">Ставка наличные, руб</label>
        <input id="d-cash" inputmode="decimal" value="${o.rateCash??''}" placeholder="руб/км × км" />
        <div class="form-pair">
          <div>
            <label for="d-bonus">Доплата к ЗП, руб</label>
            <input id="d-bonus" inputmode="decimal" value="${o.salaryBonus??''}" placeholder="0" />
          </div>
          <div>
            <label for="d-rent">Аренда ТС, руб</label>
            <input id="d-rent" inputmode="decimal" value="${o.vehicleRent??''}" placeholder="0" />
          </div>
        </div>
      </div>
    </section>
    ${tariffWrapClose}
    </div>
    <div class="admin-order-wide-aside">${detailAsideHtml}</div>
    </div>
    </div>
  `;
}
