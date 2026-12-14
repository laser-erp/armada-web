/* «Тарифы и оплата» для кабинета ТК (макет 16.11, одобрен): только просмотр — текущий тариф, срок, лимиты,
   все тарифы и журнал оплат. Сменить тариф и записать оплату может только АРМАДА (суперадмин, экран «Тарифы»). */
function renderCabinetSettingsBilling(form){
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():null;
  if(!sid||typeof getBillingForSpace!=='function'){ form.innerHTML='<p class="hint">Кабинет не выбран.</p>'; return; }
  const b=getBillingForSpace(sid)||{};
  const st=typeof resolveBillingStatus==='function'?resolveBillingStatus(sid):'';
  const lim=billingLimitsForSpace(sid);
  const use=billingUsageForSpace(sid);
  const cap=n=>n>=999?'без ограничений':String(n);
  const until=b.subscriptionEndsAt?formatBillingDate(b.subscriptionEndsAt):(st==='trial'&&b.trialEndsAt?`пилот до ${formatBillingDate(b.trialEndsAt)}`:'—');
  const plans=Object.values(typeof BILLING_PLANS==='object'?BILLING_PLANS:{}).map(p=>{
    const cur=p.id===b.planId;
    const lims=p.drivers==null?'без ограничений':p.drivers===0?'только биржа, без своего парка':`до ${p.drivers} водителей и ${p.vehicles} машин, логистов: ${p.admins}`;
    const feats=[p.exchange?'биржа':null,p.etrn?'ЭТрН':null,p.commissionRate?`комиссия ${Math.round(p.commissionRate*100)}%`:null].filter(Boolean).join(', ')||'без биржи и ЭТрН';
    return `<article class="cab-plan${cur?' cur':''}">
      <div class="cab-plan-head"><b>${esc(p.name)}</b>${cur?'<span class="cab-plan-badge">ваш тариф</span>':''}</div>
      <div class="cab-plan-price">${formatRub(p.priceMonthly)}<span> / мес</span></div>
      <div class="meta">${p.priceYearly?`год — ${formatRub(p.priceYearly)}`:'годовой — по договорённости'}</div>
      <div class="meta">${esc(lims)}</div>
      <div class="meta">${esc(feats)}</div>
    </article>`;
  }).join('');
  const ledger=(b.ledger||[]).slice(-10).reverse().map(e=>`<div class="cab-ledger-row"><span>${formatBillingDate(e.at)} · ${esc(e.note||e.type||'')}</span><span>${e.amount>=0?'+':''}${formatRub(e.amount)}</span></div>`).join('')
    ||'<p class="hint">Оплат пока нет.</p>';
  form.innerHTML=`
    <section class="cab-bill-now">
      <div><span class="lbl">Ваш тариф</span><b>${esc((lim.plan&&lim.plan.name)||'—')}</b></div>
      <div><span class="lbl">Статус</span><b>${esc(typeof billingStatusLabel==='function'?billingStatusLabel(st):st)}</b></div>
      <div><span class="lbl">Оплачен до</span><b>${esc(until)}</b></div>
      <div><span class="lbl">Водители</span><b>${use.drivers} из ${cap(lim.drivers)}</b></div>
      <div><span class="lbl">Машины</span><b>${use.vehicles} из ${cap(lim.vehicles)}</b></div>
      <div><span class="lbl">Логисты</span><b>${use.admins} из ${cap(lim.admins)}</b></div>
    </section>
    <p class="hint">В лимит входят только логисты. Руководитель, механик, медик и бухгалтер (свои или по договору) — без лимита${use.staffTotal!=null?` · всего в кабинете: ${use.staffTotal}`:''}.</p>
    <p class="hint">Продлить или сменить тариф — по счёту от АРМАДЫ: напишите своему менеджеру, он выставит счёт и отметит оплату.</p>
    <div class="cab-plans">${plans}</div>
    <h4 class="form-section-title" style="margin-top:14px">История оплат</h4>
    <div class="cab-ledger">${ledger}</div>`;
}
