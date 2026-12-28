/* Карточка компании (вариант 1 макета): шапка-сводка, чипсы ролей/статусов и секции-аккордеон.
   Поля и их id не меняются — только группируются; сохранение остаётся в cce-save.js. */
function cceRoleChipHtml(id,label,checked,disabled){
  return `<label class="role-tog cce-role"><input type="checkbox" id="${id}"${checked?' checked':''}${disabled?' disabled':''}/> ${label}</label>`;
}
function cceTaxShortLabel(system){
  const map={'':'Система не задана',osno:'ОСНО',usn_income:'УСН доходы',usn_profit:'УСН доходы-расходы',ausn_income:'АУСН доходы',ausn_profit:'АУСН доходы-расходы',npd:'НПД'};
  return map[String(system||'')]||String(system||'');
}
function cceTaxChipText(system,rate){
  const s=cceTaxShortLabel(system);
  const r=String(rate==null?'':rate).replace(',','.').trim();
  return r?`${s} · ${r}%`:s;
}
function cceVatIsOn(c){
  return (typeof companyVatPayer==='function'?companyVatPayer(c):((c&&c.vatPayer)||'none'))==='vat';
}
function cceHeadHtml(c,f){
  const {isOwn,isCust,isCarr,lockOwnRole}=f;
  const name=String(c.name||'').trim()||'Новая компания';
  const inn=c.inn||'—', ogrn=c.ogrn||'—', kpp=c.kpp||'—';
  return `<div class="cce-head">
    <div class="cce-head-top">
      <div class="cce-head-main">
        <h3 class="cce-title" data-cce-title>${esc(name)}</h3>
        <div class="cce-sub" data-cce-ids>ИНН ${esc(inn)} · ОГРН ${esc(ogrn)} · КПП ${esc(kpp)}</div>
      </div>
      <div class="cce-head-actions">
        <button type="button" class="cce-inn-btn" id="co-inn-lookup">Заполнить по ИНН</button>
        <button type="button" class="cce-save-btn" id="co-save">Сохранить изменения</button>
        <button type="button" class="icon-btn" id="co-cancel" title="Закрыть">×</button>
      </div>
    </div>
    <div class="cce-chips">
      <div class="cce-roles">
        ${cceRoleChipHtml('co-role-o','Наша фирма',isOwn,lockOwnRole)}
        ${cceRoleChipHtml('co-role-c','Заказчик',isCust,false)}
        ${cceRoleChipHtml('co-role-r','Перевозчик',isCarr,false)}
      </div>
      <span class="cce-chip" data-cce-chip="vat">НДС ${cceVatIsOn(c)?'да':'нет'}</span>
      <span class="cce-chip" data-cce-chip="tax">${esc(cceTaxChipText(c.taxSystem,c.taxRate))}</span>
    </div>
  </div>`;
}
function cceSecOpen(key,title,open,show){
  return `<details class="cce-sec" id="cce-sec-${key}" data-cce-sec="${key}"${open?' open':''}${show===false?' style="display:none"':''}><summary><span class="cce-sec-t">${title}</span><span class="cce-sec-s" data-cce-sum="${key}"></span></summary><div class="cce-body">`;
}
function cceSecClose(){ return '</div></details>'; }
function cceContactsSummary(n){
  if(!n) return 'нет контактных лиц';
  if(n%10===1&&n%100!==11) return n+' контактное лицо';
  if(n%10>=2&&n%10<=4&&(n%100<12||n%100>14)) return n+' контактных лица';
  return n+' контактных лиц';
}
/** Подписи сводок секций и чипсов в шапке обновляются по текущим полям формы. */
function cceWireHeadSync(c,ed){
  if(typeof document==='undefined') return;
  const q=s=>document.querySelector(s);
  const qa=s=>[...document.querySelectorAll(s)];
  const el=id=>document.getElementById(id);
  const val=id=>{ const e=el(id); return e?String(e.value||'').trim():''; };
  const checked=id=>{ const e=el(id); return !!(e&&e.checked); };
  const setSum=(key,text)=>qa(`[data-cce-sum="${key}"]`).forEach(e=>{ e.textContent=text; });
  const syncHead=()=>{
    const title=q('[data-cce-title]'); if(title) title.textContent=val('co-name')||'Новая компания';
    const ids=q('[data-cce-ids]'); if(ids) ids.textContent=`ИНН ${val('co-inn')||'—'} · ОГРН ${val('co-ogrn')||'—'} · КПП ${val('co-kpp')||'—'}`;
    const vatEl=el('co-vat-payer');
    const vat=vatEl?vatEl.value==='vat':cceVatIsOn(c);
    const vatChip=q('[data-cce-chip="vat"]'); if(vatChip) vatChip.textContent='НДС '+(vat?'да':'нет');
    const sysEl=el('co-tax-system'), rateEl=el('co-tax-rate');
    const sys=sysEl?sysEl.value:String(c.taxSystem||'');
    const rate=rateEl?rateEl.value:(c.taxRate!=null?c.taxRate:'');
    const taxChip=q('[data-cce-chip="tax"]'); if(taxChip) taxChip.textContent=cceTaxChipText(sys,rate);
  };
  const syncSections=()=>{
    setSum('req',`ИНН ${val('co-inn')||'—'} · ${val('co-address')||'адрес не заполнен'}`);
    const bank=[val('co-bank-name'),val('co-bank-bik')?'БИК '+val('co-bank-bik'):'',val('co-bank-account')?'р/с '+val('co-bank-account'):''].filter(Boolean).join(' · ');
    setSum('bank',bank||'Не заполнено');
    setSum('contacts',cceContactsSummary((ed.contacts||[]).length));
    const sysEl=el('co-tax-system'), rateEl=el('co-tax-rate');
    const sys=sysEl?sysEl.value:String(c.taxSystem||'');
    const rate=rateEl?rateEl.value:(c.taxRate!=null?String(c.taxRate):'');
    const vatEl=el('co-vat-payer');
    const vat=vatEl?vatEl.value==='vat':cceVatIsOn(c);
    setSum('taxes',[cceTaxShortLabel(sys),rate?String(rate).trim()+'%':'','НДС '+(vat?'да':'нет')].filter(Boolean).join(' · '));
    const portalOn=checked('co-portal-enabled');
    const letters=(typeof EMAIL_NOTIFY_KEYS!=='undefined'?EMAIL_NOTIFY_KEYS:[]).filter(k=>{ const e=el('co-email-'+k); return !!(e&&e.checked); }).length;
    setSum('portal',`портал ${portalOn?'вкл':'выкл'} · письма ${letters}`);
    let drivers=0, vehicles=0;
    if(checked('co-role-o')&&c.id){
      drivers=(typeof fleetDriversForCompany==='function'?fleetDriversForCompany(c.id):[]).length;
      vehicles=(typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(c.id):[]).length;
    } else {
      drivers=(ed.drivers||[]).length; vehicles=(ed.vehicles||[]).length;
    }
    setSum('park',`водителей ${drivers} · авто ${vehicles}`);
  };
  qa('.cce-sec').forEach(d=>{ d.addEventListener('toggle',syncSections); });
  ['co-name','co-inn','co-ogrn','co-kpp'].forEach(id=>{ const e=el(id); if(e) e.addEventListener('input',syncHead); });
  ['co-bank-name','co-bank-bik','co-bank-account','co-inn','co-ogrn'].forEach(id=>{ const e=el(id); if(e) e.addEventListener('input',syncSections); });
  ['co-tax-system','co-tax-rate','co-vat-payer'].forEach(id=>{ const e=el(id); if(e){ e.addEventListener('input',syncHead); e.addEventListener('change',syncHead); e.addEventListener('input',syncSections); e.addEventListener('change',syncSections); } });
  ['co-portal-enabled','co-role-o','co-role-c','co-role-r'].forEach(id=>{ const e=el(id); if(e) e.addEventListener('change',syncSections); });
  (typeof EMAIL_NOTIFY_KEYS!=='undefined'?EMAIL_NOTIFY_KEYS:[]).forEach(k=>{ const e=el('co-email-'+k); if(e) e.addEventListener('change',syncSections); });
  syncHead(); syncSections();
}
