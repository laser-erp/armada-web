/* АРМАДА — UI биллинга space (супер-админ, фаза 3 F.1). Вариант 1 (task-34): SaaS-планы + карточки кабинетов
   в едином стиле; «Биржа»/«ЭТрН» в карточке кабинета — ФАКТИЧЕСКОЕ состояние (b.exchangeEnabled/b.etrnEnabled),
   а не только флаг тарифа (баг: у Армады показывалась «биржа» при exchangeEnabled=false). */
function openAdminBilling(){
  if(!adminSuperUiActive()){ alert('Доступно только супер админу'); return; }
  const run=async()=>{
    if(typeof armadaSuperLoadGlobalsIfHub==='function') await armadaSuperLoadGlobalsIfHub('billing');
    renderAdminBilling();
    show('admin-billing-screen');
  };
  void run();
}
function renderAdminBilling(){
  migrateBilling();
  const spaces=(state.spaces||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  const planBadge={start:'Для старта',business:'Популярный',pro:'Рост',corporate:'Максимум',exchange_lite:'Только биржа'};
  const planFeat=(p,on)=>`<div class="sup-plan-feat ${on?'yes':'no'}"><span aria-hidden="true">${on?'✓':'✕'}</span> ${on?'да':'нет'}</div>`;
  const plansHtml=Object.values(BILLING_PLANS).map(p=>{
    const onSpaces=spaces.filter(sp=>{ const b=getBillingForSpace(sp.id); return b&&b.planId===p.id; });
    const names=onSpaces.map(sp=>sp.name).filter(Boolean);
    const limit=(n,u)=>n==null?'без лимита':(n===0?`0 ${u}`:`до ${n}`);
    const comm=p.commissionRate?`${Math.round(p.commissionRate*100)}%`:'0%';
    return `<article class="sup-plan${p.id==='business'?' pop':''}">
      <div class="sup-plan-top"><b class="sup-plan-nm">${esc(p.name)}</b><span class="sup-plan-badge${p.id==='business'?' red':p.id==='exchange_lite'?' amber':''}">${esc(planBadge[p.id]||'')}</span></div>
      <div class="sup-plan-price"><b>${formatRub(p.priceMonthly)}</b><span>/ мес</span></div>
      <div class="sup-plan-year">${p.priceYearly?`год — ${formatRub(p.priceYearly)}`:'год — по запросу'}</div>
      <div class="sup-plan-div"></div>
      <div class="sup-plan-row"><span>Водители</span><b>${esc(limit(p.drivers,'водителей'))}</b></div>
      <div class="sup-plan-row"><span>Машины</span><b>${esc(limit(p.vehicles,'машин'))}</b></div>
      <div class="sup-plan-row"><span>Логисты</span><b>${p.admins==null?'без лимита':esc(String(p.admins))}</b></div>
      <div class="sup-plan-feats">
        <div class="sup-plan-frow"><span>Биржа</span>${planFeat(p,p.exchange)}</div>
        <div class="sup-plan-frow"><span>ЭТрН</span>${planFeat(p,p.etrn)}</div>
        <div class="sup-plan-frow"><span>Комиссия биржи</span><b>${esc(comm)}</b></div>
      </div>
      <div class="sup-plan-foot">${onSpaces.length?`<b>${onSpaces.length} ${onSpaces.length===1?'кабинет':'кабинета'}</b> · ${esc(names.slice(0,2).join(', '))}${names.length>2?` +${names.length-2}`:''}`:'<b>0 кабинетов</b> · свободен'}</div>
    </article>`;
  }).join('');
  const rows=spaces.map(sp=>{
    const b=getBillingForSpace(sp.id);
    const st=resolveBillingStatus(sp.id);
    const lim=billingLimitsForSpace(sp.id);
    const use=billingUsageForSpace(sp.id);
    const plan=billingPlan?billingPlan(b.planId):null;
    const isOwner=sp.cabinetKind==='owner_driver';
    const ledger=(b.ledger||[]).slice(-5).reverse().map(e=>{
      const sign=e.amount>=0?'+':'';
      return `<div class="meta">${formatBillingDate(e.at)} · ${esc(e.type)} · ${sign}${formatRub(e.amount)} ${esc(e.note||'')}</div>`;
    }).join('') || '<div class="meta">Нет записей</div>';
    const exPlan=!!(plan&&plan.exchange);
    const exActual=!!b.exchangeEnabled;
    const exHint=exPlan&&!exActual?'<div class="hint sup-ex-hint">В тарифе биржа есть, но для этого кабинета отключена.</div>':'';
    return `<section class="card sup-space-card">
      <div class="sup-space-head">
        <div class="sup-space-head-l">
          <h3 class="ent-card-title">${esc(sp.name)} <span class="chip sup-kind ${isOwner?'is-owner':'is-tk'}">${isOwner?'частный':'ТК'}</span> <span class="chip blue">${esc(plan?plan.name:(b.planId||'тариф'))}</span> <span class="chip ${st==='active'?'green':st==='suspended'||st==='expired'?'red':'amber'}">${esc(billingStatusLabel(st))}</span></h3>
          <p class="meta">Space ${esc(sp.id)} · баланс <b>${formatRub(b.balance)}</b></p>
        </div>
      </div>
      <div class="sup-grid">
        <div><span class="lbl">Пилот до</span><b>${formatBillingDate(b.trialEndsAt)}</b></div>
        <div><span class="lbl">Оплачено до</span><b>${b.subscriptionEndsAt?formatBillingDate(b.subscriptionEndsAt):'—'}</b></div>
        <div><span class="lbl">Водители</span><b>${use.drivers}/${lim.drivers}</b></div>
        <div><span class="lbl">ТС</span><b>${use.vehicles}/${lim.vehicles}</b></div>
        <div><span class="lbl">Логисты</span><b>${use.admins}/${lim.admins}</b></div>
        <div><span class="lbl">Комиссия</span><b>${Math.round((b.commissionRate||0)*100)}%</b></div>
        <div><span class="lbl">Биржа</span><b class="${exActual?'sup-ok':'sup-off'}">${exActual?'включена':'выключена'}</b></div>
        <div><span class="lbl">ЭТрН</span><b class="${b.etrnEnabled?'sup-ok':'sup-off'}">${b.etrnEnabled?'включена':'нет'}</b></div>
      </div>
      ${exHint}
      <div class="sup-space-controls">
        <select id="bill-plan-${esc(sp.id)}" aria-label="Тариф кабинета">${Object.values(BILLING_PLANS).map(p=>{
          const sel=b.planId===p.id?' selected':'';
          return `<option value="${esc(p.id)}"${sel}>${esc(p.name)} — ${formatRub(p.priceMonthly)}/мес</option>`;
        }).join('')}</select>
        <button type="button" class="secondary" data-bill-save="${esc(sp.id)}">Применить тариф</button>
        <button type="button" class="secondary" data-bill-trial="${esc(sp.id)}">+30 дн. пилот</button>
      </div>
      <div class="sup-space-controls">
        <input id="bill-pay-amt-${esc(sp.id)}" inputmode="numeric" placeholder="₽ оплата" />
        <input id="bill-pay-note-${esc(sp.id)}" placeholder="счёт/акт" />
        <button type="button" class="primary" data-bill-pay="${esc(sp.id)}">Записать оплату</button>
      </div>
      <details class="sup-fold"><summary>Журнал (последние)</summary>${ledger}</details>
      <p class="meta sup-portal-line">Портал заказчиков:
        <a href="${esc(customerPortalPageUrl({spaceId:sp.id}))}" target="_blank" rel="noopener">${esc(customerPortalPageUrl({spaceId:sp.id}))}</a>
      </p>
      <div class="share-row sup-share">
        ${entryShareBlockHtml({kind:'customerPortal',url:customerPortalPageUrl({spaceId:sp.id}),title:'QR + SMS заказчику',carrier:sp.name})}
        ${entryShareBlockHtml({kind:'driverEntry',url:driverEntryPageUrl(),title:'QR + SMS водителям',carrier:sp.name})}
      </div>
      <div class="sup-space-controls">
        <label class="sup-inline-lbl" for="bill-slug-${esc(sp.id)}">Короткий адрес /z/</label>
        <input id="bill-slug-${esc(sp.id)}" placeholder="severlog" value="${esc(sp.portalSlug||'')}" />
        <button type="button" class="secondary" data-bill-slug="${esc(sp.id)}">Сохранить короткий адрес</button>
      </div>
      <div class="sup-logo-block">
        <label class="sup-inline-lbl">Логотип на входе заказчика (PNG/JPG, до 80 КБ)</label>
        <div class="sup-logo-row">
          ${sp.portalLogo?`<img src="${esc(sp.portalLogo)}" alt="" style="height:40px;border-radius:8px;border:1px solid #e2e8f0" />`:''}
          ${typeof filePickInputHtml==='function'?filePickInputHtml(`data-bill-logo="${esc(sp.id)}"`):`<input type="file" accept="image/png,image/jpeg,image/webp" data-bill-logo="${esc(sp.id)}" />`}
          ${sp.portalLogo?`<button type="button" class="secondary" data-bill-logo-clear="${esc(sp.id)}">Убрать</button>`:''}
        </div>
      </div>
    </section>`;
  }).join('');
  const form=$('billing-form');
  if(!form) return;
  form.innerHTML=`<p class="cat-panel-hint sup-bill-intro">M0: ручные счета и оплата. M3: webhook ЮKassa/Тинькофф — см. docs/PAYMENT_INTEGRATION.md. Публичный HTTPS — до активных B2B вне пилота (docs/HTTPS_PREREQUISITE.md).</p>
    <div class="sup-sec-headline"><h2 class="sup-sec-title">SaaS-тарифы</h2><span class="sup-sec-hint">5 планов · цены за месяц; годовая оплата — где предусмотрена</span><span class="sup-sec-right">Кабинетов: <b>${spaces.length}</b></span></div>
    <div class="sup-plans">${plansHtml}</div>
    <div class="sup-fineprint">Пилот ${BILLING_TRIAL_DAYS} дней · льготный период ${BILLING_GRACE_DAYS} дней после окончания оплаты · доп. пакет +${BILLING_ADDON_UNITS} водителей / машин — ${formatRub(BILLING_ADDON_PRICE)}/мес · комиссия биржи: минимум ${formatRub(BILLING_COMMISSION_MIN)}, максимум ${formatRub(BILLING_COMMISSION_CAP)} с сделки. Смена тарифа — через супер-админа, оплата фиксируется вручную.</div>
    <div class="sup-sec-headline"><h2 class="sup-sec-title">Кабинеты: тариф, лимиты и оплата</h2><span class="sup-sec-hint">Фактические лимиты, биржа и ЭТрН по каждому кабинету</span><span class="sup-sec-right">Кабинетов: <b>${spaces.length}</b></span></div>
    ${rows || '<div class="empty-box"><b>Нет кабинетов</b><span>Создайте руководителя с фирмой во вкладке «Создать» раздела «Модули кабинетов».</span></div>'}`;
  $('billing-back').onclick=()=>{ show('admin'); renderAdmin(); };
  form.querySelectorAll('[data-bill-save]').forEach(btn=>{
    btn.onclick=()=>{
      const sid=btn.dataset.billSave;
      const sel=$('bill-plan-'+sid);
      if(!sid||!sel) return;
      setSpaceBillingPlan(sid, sel.value);
      persist();
      renderAdminBilling();
    };
  });
  form.querySelectorAll('[data-bill-trial]').forEach(btn=>{
    btn.onclick=()=>{
      const sid=btn.dataset.billTrial;
      if(typeof bootstrapPilotSpace==='function') bootstrapPilotSpace(sid, {extendDays:30});
      else extendSpaceTrial(sid, 30);
      persist();
      renderAdminBilling();
    };
  });
  form.querySelectorAll('[data-bill-pay]').forEach(btn=>{
    btn.onclick=()=>{
      const sid=btn.dataset.billPay;
      const amt=+(($('bill-pay-amt-'+sid)||{}).value||'').replace(/\s/g,'');
      const note=(($('bill-pay-note-'+sid)||{}).value||'').trim();
      if(!(amt>0)){ alert('Укажите сумму оплаты'); return; }
      recordManualPayment(sid, amt, note, currentAdmin&&currentAdmin.name);
      persist();
      renderAdminBilling();
    };
  });
  form.querySelectorAll('[data-bill-slug]').forEach(btn=>{
    btn.onclick=()=>{
      const sid=btn.dataset.billSlug;
      const sp=findSpaceById(sid);
      if(!sp) return;
      let slug=String((($('bill-slug-'+sid)||{}).value||'')).trim().toLowerCase()
        .replace(/[^a-z0-9-]/g,'').replace(/^-+|-+$/g,'').slice(0,32);
      if(slug.length<3){ alert('Slug от 3 символов: латиница, цифры, дефис'); return; }
      const clash=(state.spaces||[]).find(s=>s.id!==sid && String(s.portalSlug||'').toLowerCase()===slug);
      if(clash){ alert('Этот адрес уже у space «'+clash.name+'»'); return; }
      sp.portalSlug=slug;
      bumpDataEpoch('portal-slug');
      persist();
      renderAdminBilling();
    };
  });
  form.querySelectorAll('[data-bill-logo]').forEach(inp=>{
    inp.onchange=()=>{
      const sid=inp.dataset.billLogo;
      const sp=findSpaceById(sid);
      const file=inp.files&&inp.files[0];
      if(!sp||!file) return;
      if(file.size>80*1024){ alert('Логотип до 80 КБ'); inp.value=''; return; }
      const reader=new FileReader();
      reader.onload=()=>{
        sp.portalLogo=String(reader.result||'');
        bumpDataEpoch('portal-logo');
        persist();
        renderAdminBilling();
      };
      reader.readAsDataURL(file);
    };
  });
  form.querySelectorAll('[data-bill-logo-clear]').forEach(btn=>{
    btn.onclick=()=>{
      const sp=findSpaceById(btn.dataset.billLogoClear);
      if(!sp) return;
      sp.portalLogo='';
      bumpDataEpoch('portal-logo');
      persist();
      renderAdminBilling();
    };
  });
  wireEntryShareButtons(form);
}
