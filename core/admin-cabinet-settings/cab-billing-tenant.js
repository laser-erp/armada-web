/* «Тарифы и оплата» для кабинета ТК (макет 16.11, одобрен): только просмотр — текущий тариф, срок, лимиты,
   все тарифы и журнал оплат. Сменить тариф и записать оплату может только АРМАДА (суперадмин, экран «Тарифы»).
   Единый кабинет (Вариант 1): контент — в белых карточках «Мой тариф» / «История оплат» / «Другие тарифы». */
function renderCabinetSettingsBilling(form){
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null;
  if(!sid||typeof getBillingForSpace!=='function'){ form.innerHTML='<p class="hint">Кабинет не выбран.</p>'; return; }
  const b=getBillingForSpace(sid)||{};
  const st=typeof resolveBillingStatus==='function'?resolveBillingStatus(sid):'';
  const lim=billingLimitsForSpace(sid);
  const use=billingUsageForSpace(sid);
  const cap=n=>n>=999?'без ограничений':String(n);
  const until=b.subscriptionEndsAt?formatBillingDate(b.subscriptionEndsAt):(st==='trial'&&b.trialEndsAt?`пилот до ${formatBillingDate(b.trialEndsAt)}`:'—');
  const planLims=p=>p.drivers==null?'без ограничений':p.drivers===0?'только биржа, без своего парка':`до ${p.drivers} водителей и ${p.vehicles} машин, логистов: ${p.admins}`;
  // Для текущего тарифа показываем ФАКТИЧЕСКОЕ состояние кабинета (b.exchangeEnabled/b.etrnEnabled/комиссия):
  // у Армады тариф «Бизнес» (биржа в плане), но exchangeEnabled=false — «биржа» в карточке не должна гореть.
  const planFeats=(p,cur)=>{
    const ex=cur?!!b.exchangeEnabled:!!p.exchange;
    const etrn=cur?!!b.etrnEnabled:!!p.etrn;
    const cr=cur?(b.commissionRate!=null?b.commissionRate:p.commissionRate):p.commissionRate;
    return [ex?'биржа':null,etrn?'ЭТрН':null,cr?`комиссия ${Math.round(cr*100)}%`:null].filter(Boolean).join(', ')||'без биржи и ЭТрН';
  };
  const planCard=(p,cur)=>`<article class="cab-plan${cur?' cur':''}">
      <div class="cab-plan-head"><b>${esc(p.name)}</b>${cur?'<span class="cab-plan-badge">ваш тариф</span>':''}</div>
      <div class="cab-plan-price">${formatRub(p.priceMonthly)}<span> / мес</span></div>
      <div class="meta">${p.priceYearly?`год — ${formatRub(p.priceYearly)}`:'годовой — по договорённости'}</div>
      <div class="meta">${esc(planLims(p))}</div>
      <div class="meta">${esc(planFeats(p,cur))}</div>
    </article>`;
  const plansArr=Object.values(typeof BILLING_PLANS==='object'?BILLING_PLANS:{});
  const curPlan=plansArr.find(p=>p.id===b.planId)||null;
  const otherPlans=plansArr.filter(p=>p.id!==b.planId).map(p=>planCard(p,false)).join('');
  const ledger=(b.ledger||[]).slice(-10).reverse().map(e=>`<div class="cab-ledger-row"><span>${formatBillingDate(e.at)} · ${esc(e.note||e.type||'')}</span><span>${e.amount>=0?'+':''}${formatRub(e.amount)}</span></div>`).join('');
  const paidLabel=until&&until!=='—'?`Оплачен до ${esc(until)}`:'Срок оплаты не указан';
  form.innerHTML=`
    <section class="cab-card cab-card--plan">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">Мой тариф</h2>
          <p class="cab-card-sub">${esc((lim.plan&&lim.plan.name)||'Тариф кабинета')} · ${paidLabel}. Продлить или сменить тариф — по счёту от АРМАДЫ: напишите своему менеджеру.</p>
        </div>
      </div>
      <div class="cab-card-body">
        ${curPlan?`<div class="cab-plans cab-plans--current">${planCard(curPlan,true)}</div>`:''}
        <section class="cab-bill-now">
          <div><span class="lbl">Ваш тариф</span><b>${esc((lim.plan&&lim.plan.name)||'—')}</b></div>
          <div><span class="lbl">Статус</span><b>${esc(typeof billingStatusLabel==='function'?billingStatusLabel(st):st)}</b></div>
          <div><span class="lbl">Оплачен до</span><b>${esc(until)}</b></div>
          <div><span class="lbl">Водители</span><b>${use.drivers} из ${cap(lim.drivers)}</b></div>
          <div><span class="lbl">Машины</span><b>${use.vehicles} из ${cap(lim.vehicles)}</b></div>
          <div><span class="lbl">Логисты</span><b>${use.admins} из ${cap(lim.admins)}</b></div>
        </section>
      </div>
      <div class="cab-card-foot"><span class="cab-foot-note">В лимит входят только логисты. Руководитель, механик, медик и бухгалтер (свои или по договору) — без лимита${use.staffTotal!=null?` · всего в кабинете: ${use.staffTotal}`:''}.</span></div>
    </section>
    <section class="cab-card cab-card--ledger">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">История оплат</h2>
          <p class="cab-card-sub">Счета и оплаты по тарифу. Оплату отмечает менеджер АРМАДЫ.</p>
        </div>
      </div>
      <div class="cab-card-body">
        <div class="cab-ledger">${ledger||'<p class="hint">Оплат пока нет — счёт выставит менеджер АРМАДЫ.</p>'}</div>
      </div>
    </section>
    <section class="cab-card cab-card--plans">
      <div class="cab-card-head">
        <div>
          <h2 class="cab-card-title">Другие тарифы</h2>
          <p class="cab-card-sub">Старт, Профи, Корпорат и Биржа Lite. Смена тарифа — через менеджера АРМАДЫ.</p>
        </div>
      </div>
      <div class="cab-card-body">
        <div class="cab-plans">${otherPlans||'<p class="hint">Других тарифов нет.</p>'}</div>
      </div>
    </section>
  `;
}
