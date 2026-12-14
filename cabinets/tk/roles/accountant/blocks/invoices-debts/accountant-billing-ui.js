/* АРМАДА — UI биллинга space (супер-админ, фаза 3 F.1) */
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
  const rows=spaces.map(sp=>{
    const b=getBillingForSpace(sp.id);
    const st=resolveBillingStatus(sp.id);
    const lim=billingLimitsForSpace(sp.id);
    const use=billingUsageForSpace(sp.id);
    const ledger=(b.ledger||[]).slice(-5).reverse().map(e=>{
      const sign=e.amount>=0?'+':'';
      return `<div class="meta">${formatBillingDate(e.at)} · ${esc(e.type)} · ${sign}${formatRub(e.amount)} ${esc(e.note||'')}</div>`;
    }).join('') || '<div class="meta">Нет записей</div>';
    return `<section class="card" style="margin-bottom:10px">
      <h3>${esc(sp.name)}</h3>
      <p class="meta">Space ${esc(sp.id)} · ${billingStatusLabel(st)} · баланс ${formatRub(b.balance)}</p>
      <div class="eto-grid">
        <div><span class="lbl">Пилот до</span><b>${formatBillingDate(b.trialEndsAt)}</b></div>
        <div><span class="lbl">Оплачено до</span><b>${b.subscriptionEndsAt?formatBillingDate(b.subscriptionEndsAt):'—'}</b></div>
        <div><span class="lbl">Водители</span><b>${use.drivers}/${lim.drivers}</b></div>
        <div><span class="lbl">ТС</span><b>${use.vehicles}/${lim.vehicles}</b></div>
        <div><span class="lbl">Логисты</span><b>${use.admins}/${lim.admins}</b></div>
        <div><span class="lbl">Комиссия</span><b>${Math.round((b.commissionRate||0)*100)}%</b></div>
        <div><span class="lbl">ЭТрН</span><b>${b.etrnEnabled?'в тарифе':'нет'}</b></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center">
        <select id="bill-plan-${esc(sp.id)}" style="flex:1;min-width:140px">${Object.values(BILLING_PLANS).map(p=>{
          const sel=b.planId===p.id?' selected':'';
          return `<option value="${esc(p.id)}"${sel}>${esc(p.name)} — ${formatRub(p.priceMonthly)}/мес</option>`;
        }).join('')}</select>
        <button type="button" class="secondary" data-bill-save="${esc(sp.id)}">Тариф</button>
        <button type="button" class="secondary" data-bill-trial="${esc(sp.id)}">+30 дн. пилот</button>
        <input id="bill-pay-amt-${esc(sp.id)}" inputmode="numeric" placeholder="₽ оплата" style="width:100px" />
        <input id="bill-pay-note-${esc(sp.id)}" placeholder="счёт/акт" style="flex:1;min-width:100px" />
        <button type="button" class="primary" data-bill-pay="${esc(sp.id)}">Записать оплату</button>
      </div>
      <details style="margin-top:8px"><summary style="cursor:pointer;font-size:.8rem">Журнал (последние)</summary>${ledger}</details>
      <p class="meta" style="margin-top:10px">Портал заказчиков:
        <a href="${esc(customerPortalPageUrl({spaceId:sp.id}))}" target="_blank" rel="noopener">${esc(customerPortalPageUrl({spaceId:sp.id}))}</a>
      </p>
      <div class="share-row" style="margin-top:8px">
        ${entryShareBlockHtml({kind:'customerPortal',url:customerPortalPageUrl({spaceId:sp.id}),title:'QR + SMS заказчику',carrier:sp.name})}
        ${entryShareBlockHtml({kind:'driverEntry',url:driverEntryPageUrl(),title:'QR + SMS водителям',carrier:sp.name})}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center">
        <label class="meta" for="bill-slug-${esc(sp.id)}">Короткий адрес /z/</label>
        <input id="bill-slug-${esc(sp.id)}" placeholder="severlog" value="${esc(sp.portalSlug||'')}" style="width:120px" />
        <button type="button" class="secondary" data-bill-slug="${esc(sp.id)}">Сохранить короткий адрес</button>
      </div>
      <div style="margin-top:10px">
        <label class="meta">Логотип на входе заказчика (PNG/JPG, до 80 КБ)</label>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px">
          ${sp.portalLogo?`<img src="${esc(sp.portalLogo)}" alt="" style="height:40px;border-radius:8px;border:1px solid #e2e8f0" />`:''}
          ${typeof filePickInputHtml==='function'?filePickInputHtml(`data-bill-logo="${esc(sp.id)}"`):`<input type="file" accept="image/png,image/jpeg,image/webp" data-bill-logo="${esc(sp.id)}" />`}
          ${sp.portalLogo?`<button type="button" class="secondary" data-bill-logo-clear="${esc(sp.id)}">Убрать</button>`:''}
        </div>
      </div>
    </section>`;
  }).join('');
  const form=$('billing-form');
  if(!form) return;
  form.innerHTML=`<p class="cat-panel-hint">M0: ручные счета и оплата. M3: webhook ЮKassa/Тинькофф — см. docs/PAYMENT_INTEGRATION.md. Публичный HTTPS — до активных B2B вне пилота (docs/HTTPS_PREREQUISITE.md).</p>
    ${rows || '<p class="empty">Нет кабинетов — создайте руководителя с фирмой</p>'}`;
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
