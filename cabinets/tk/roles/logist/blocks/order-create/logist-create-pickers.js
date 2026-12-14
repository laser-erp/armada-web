/* АРМАДА кабинет ТК — форма новой заявки логиста: заказчик (в т.ч. по ИНН), контакты, адреса, исполнитель/перевозчик (фаза 7.3, 02.11).
 * Перенесено без изменений из app.js: нужны только кабинету ТК. */
function fillCustomerPickers(){
  $('create-customer')&&($('create-customer').oninput=()=>{
    const name=($('create-customer').value||'').trim();
    const co=findCompanyByName(name);
    if(co && co.inn && $('create-customer-inn')) $('create-customer-inn').value=co.inn;
    fillAddressPickers(name); fillContactPickers(name);
  });
}
/* fillCustomerPickers → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
async function applyCustomerFromInn(inn, statusEl, prefix='create'){
  const st=statusEl||$(`${prefix}-customer-inn-status`);
  const clean=String(inn||'').replace(/\D/g,'');
  if(!clean){ if(st) st.textContent='Введите ИНН'; return null; }
  if(st) st.textContent='Загрузка…';
  const nameEl=$(`${prefix}-customer`);
  const innEl=$(`${prefix}-customer-inn`);
  try{
    const existing=findCompanyByInn(clean);
    if(existing){
      if(nameEl) nameEl.value=existing.name;
      if(innEl) innEl.value=existing.inn||clean;
      if(prefix==='create'){
        fillAddressPickers(existing.name);
        fillContactPickers(existing.name);
      }
      if(st) st.textContent='Из справочника: '+existing.name;
      return existing;
    }
    const party=await lookupPartyByInn(clean);
    if(nameEl) nameEl.value=party.name||'';
    if(innEl) innEl.value=party.inn||clean;
    const co=upsertCompany({
      name:party.name, inn:party.inn, ogrn:party.ogrn, kpp:party.kpp, address:party.address,
      roles:['customer'], spaceId:currentSpaceId(),
      contacts:party.director?[{id:uuid(), name:party.director, title:'', phones:[], isPrimary:true}]:[]
    });
    if(co){
      if(prefix==='create'){
        fillAddressPickers(co.name);
        fillContactPickers(co.name);
      }
      bumpDataEpoch('customer-inn-lookup');
      persist();
    }
    if(st) st.textContent=(party.name||'Компания')+' — данные загружены';
    return co;
  }catch(err){
    if(st) st.textContent=err.message||String(err);
    return null;
  }
}
/* applyCustomerFromInn → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function wireCreateCustomerInn(){
  const btn=$('create-customer-inn-lookup');
  if(btn) btn.onclick=()=>applyCustomerFromInn((($('create-customer-inn')||{}).value||'').trim());
}
/* wireCreateCustomerInn → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function fillContactPickers(name){
  const c=findCompanyByName(name);
  const nameEl=$('create-contact-name');
  const phoneEl=$('create-contact-phone');
  if(!nameEl && !phoneEl) return;
  const prim=primaryContact(c);
  if(prim){
    if(nameEl && !nameEl.value) nameEl.value=prim.name||'';
    if(phoneEl && !phoneEl.value) phoneEl.value=contactPhone(prim);
  }
}
/* fillContactPickers → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function fillAddressPickers(name){
  const c=findCustomer(name)||{loadingAddresses:[],unloadingAddresses:[]};
  const loadEl=$('create-load');
  const unloadEl=$('create-unload');
  if(loadEl && !loadEl.value.trim() && (c.loadingAddresses||[])[0]) loadEl.value=c.loadingAddresses[0];
  if(unloadEl && !unloadEl.value.trim() && (c.unloadingAddresses||[])[0]) unloadEl.value=c.unloadingAddresses[0];
}
/* fillAddressPickers → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function fillExecutorUI(){
  const co=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const dispatcher=typeof isDispatcherCompany==='function' && isDispatcherCompany(co);
  const hasPark=typeof companyHasOwnPark==='function' && companyHasOwnPark(co);
  const onExchangeNav=(typeof state!=='undefined'&&state&&(state.adminFilter||'')==='exchange');
  const sel=$('create-exec-mode');
  if(sel){
    const ownOpt=sel.querySelector('option[value="own"]');
    if(ownOpt) ownOpt.disabled=!hasPark;
    if(onExchangeNav&&dispatcher) sel.value='exchange';
    else if(!hasPark && (sel.value==='own'||!sel.value)) sel.value=dispatcher?'exchange':'carrier';
    if(!dispatcher && sel.value==='exchange') sel.value=hasPark?'own':'carrier';
  }
  const mode=(($('create-exec-mode')||{}).value)|| (onExchangeNav&&dispatcher?'exchange':(hasPark?'own':(dispatcher?'exchange':'carrier')));
  const ownBox=$('create-own-box');
  const carrierPeople=$('create-carrier-people');
  const exchangeHint=$('create-exchange-hint');
  const execHint=$('create-exec-hint');
  const sw=$('create-exec-switch');
  if(sw){
    sw.querySelectorAll('[data-exec]').forEach(b=>{
      const hide=(b.dataset.exec==='own' && !hasPark) || (b.dataset.exec==='exchange' && !dispatcher);
      b.hidden=hide;
      b.disabled=hide;
      b.classList.toggle('on', !hide && b.dataset.exec===mode);
      if(!b._wired){
        b._wired=true;
        b.onclick=()=>{
          const s=$('create-exec-mode');
          if(s) s.value=b.dataset.exec;
          fillExecutorUI();
          if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
        };
      }
    });
    const visible=sw.querySelectorAll('[data-exec]:not([hidden])').length;
    sw.style.display=visible>1?'flex':'none';
  }
  const carBtn=$('create-exec-carrier');
  const carWrap=$('create-exec-carrier-wrap');
  if(carBtn && !carBtn._wired){
    carBtn._wired=true;
    carBtn.onclick=()=>{
      const s=$('create-exec-mode');
      if(s) s.value='carrier';
      fillExecutorUI();
      if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
    };
  }
  if(carBtn) carBtn.classList.toggle('on-link', mode==='carrier');
  if(carWrap) carWrap.style.display='block';
  if(ownBox) ownBox.style.display=(hasPark && mode==='own')?'block':'none';
  if(carrierPeople) carrierPeople.style.display=(mode==='carrier' || !!(($('create-carrier-company')||{}).value))?'block':'none';
  if(exchangeHint){
    exchangeHint.style.display=mode==='exchange'?'block':'none';
    if(mode==='exchange'){
      exchangeHint.textContent=hasPark
        ?'Сначала свой парк. Остаток — на биржу: там вы заказчик перевозки, партнёр везёт. Для грузоотправителя исполнителем остаётесь вы. Маржа — цена заказчику минус цена перевозчику. Биржа — в тарифе «Бизнес».'
        :'Своего парка нет — заявка на биржу. Вы заказчик перевозки, партнёр везёт. Для грузоотправителя исполнителем остаётесь вы. Биржа — в тарифе «Бизнес».';
    }
  }
  if(execHint){
    execHint.textContent=dispatcher
      ?(hasPark?'Парк или биржа: сначала свои машины, остаток партнёрам':'Биржа: партнёр везёт, вы заказчик перевозки')
      :(hasPark?'Свой водитель из парка':'Нет своего парка — включите диспетчера, появится Биржа');
  }
  const saveBtn=$('create-save');
  if(saveBtn){
    saveBtn.textContent=mode==='exchange'?'Выставить на биржу':(mode==='carrier'?'Назначить перевозчику':'Назначить водителю');
  }
  fillCarrierPickers();
}
/* fillExecutorUI → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function fillCarrierPickers(){
  const carriers=companiesByRole('carrier');
  const companySel=$('create-carrier-company');
  if(!companySel) return;
  const cur=companySel.value;
  companySel.innerHTML=`<option value="">— без перевозчика —</option>`+carriers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if(cur && carriers.some(c=>c.id===cur)) companySel.value=cur;
  companySel.onchange=()=>{
    const mode=(($('create-exec-mode')||{}).value)||'own';
    const people=$('create-carrier-people');
    if(people) people.style.display=(mode==='carrier' || !!companySel.value)?'block':'none';
    fillCarrierDriverVehicle();
  };
  fillCarrierDriverVehicle();
}
/* fillCarrierPickers → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */
function carrierOrderVehicles(company){
  if(!company||!company.id) return [];
  const list=[...fleetVehiclesForCompany(company.id),...(company.vehicles||[])];
  const seen=new Set();
  return list.filter(v=>{
    if(!v||!v.id||seen.has(v.id)) return false;
    seen.add(v.id);
    return true;
  });
}
function fillCarrierDriverVehicle(){
  const company=findCompanyById(($('create-carrier-company')||{}).value);
  const drv=$('create-carrier-driver');
  const veh=$('create-carrier-vehicle');
  if(drv){
    const list=(company&&company.drivers)||[];
    drv.innerHTML=`<option value="">— водитель перевозчика —</option>`+list.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}${d.phone?' · '+esc(d.phone):''}</option>`).join('');
  }
  if(veh){
    const list=carrierOrderVehicles(company);
    veh.innerHTML=`<option value="">— ТС перевозчика —</option>`+list.map(v=>{
      const dims=[v.bodyLengthM,v.bodyWidthM,v.bodyHeightM].every(x=>x>0)?` ${v.bodyLengthM}×${v.bodyWidthM}×${v.bodyHeightM}м`:'';
      const pay=v.payloadTons?` · ${v.payloadTons}т`:'';
      return `<option value="${esc(v.id)}">${esc(v.plate)}${v.makeModel?' · '+esc(v.makeModel):''}${pay}${dims}</option>`;
    }).join('');
  }
}
