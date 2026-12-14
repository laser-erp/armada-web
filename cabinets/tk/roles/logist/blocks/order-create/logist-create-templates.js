/* Форма заявки: копия и шаблоны маршрутов — перенесено из admin.js без изменений, фаза 7.4. */
function ordersForCopyTemplate(){
  return allOrders().filter(o=>o&&o.id&&canAdminSeeOrder(o)&&matchesOwnerFilter(o)&&!o.cancelledAt);
}
function fillCreateCopySelect(selectedId){
  const sel=$('create-copy-from');
  if(!sel) return;
  const cur=selectedId!=null?selectedId:sel.value;
  const list=ordersForCopyTemplate().slice(0,100);
  sel.innerHTML=`<option value="">— новый заказ —</option>`+
    list.map(o=>{
      const route=typeof routeText==='function'?routeText(o):'';
      const cust=String(o.customer||'—').trim();
      const when=o.vehicleAt||o.createdAt;
      const dateLbl=when&&typeof dayOnly==='function'?dayOnly(when):(when?String(when).slice(0,10):'');
      const parts=['№'+(o.sequentialNumber||'—'), dateLbl, route, cust].filter(Boolean);
      const label=parts.join(' · ').slice(0,120);
      return `<option value="${esc(o.id)}">${esc(label)}</option>`;
    }).join('');
  if(cur && list.some(o=>o.id===cur)) sel.value=cur;
  else if(!cur) sel.value='';
}
function createFormSpaceId(){
  const ownCo=findCompanyById((($('create-own-company')||{}).value)||'');
  return (ownCo&&ownCo.spaceId)||currentSpaceId();
}
function fillCreateRouteTemplateSelect(selectedId){
  const sel=$('create-route-template');
  if(!sel) return;
  const spaceId=createFormSpaceId();
  const list=typeof routeTemplatesForSpace==='function'?routeTemplatesForSpace(spaceId):[];
  const cur=selectedId!=null?selectedId:sel.value;
  sel.innerHTML=`<option value="">— выберите шаблон —</option>`+
    list.map(t=>{
      const route=`${t.loadingAddress} → ${t.unloadingAddress}`.slice(0,90);
      return `<option value="${esc(t.id)}">${esc(t.name)} · ${esc(route)}</option>`;
    }).join('');
  if(cur && list.some(t=>t.id===cur)) sel.value=cur;
  else sel.value='';
}
function applyRouteTemplateToCreateForm(templateId){
  const spaceId=createFormSpaceId();
  const tpl=(typeof routeTemplatesForSpace==='function'?routeTemplatesForSpace(spaceId):[])
    .find(t=>t.id===templateId);
  if(!tpl){ alert('Шаблон не найден'); return; }
  const set=(id,v)=>{ const el=$(id); if(el) el.value=v!=null&&v!==''?String(v):''; };
  set('create-load', tpl.loadingAddress);
  set('create-unload', tpl.unloadingAddress);
  ['create-load','create-unload'].forEach(id=>{ const el=$(id); if(el){ delete el.dataset.lat; delete el.dataset.lon; } });
  set('create-loading-contact-name', tpl.loadingContactName);
  set('create-loading-contact-phone', tpl.loadingContactPhone);
  set('create-unloading-contact-name', tpl.unloadingContactName);
  set('create-unloading-contact-phone', tpl.unloadingContactPhone);
  const hint=$('create-route-template-hint');
  if(hint) hint.textContent=`Шаблон «${tpl.name}» — проверьте адреса и контакты.`;
  if(typeof scheduleCreateRouteEstimate==='function') scheduleCreateRouteEstimate();
  if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
}
function saveRouteTemplateFromCreateForm(){
  const spaceId=createFormSpaceId();
  if(!spaceId){ alert('Сначала выберите нашу фирму'); return; }
  const load=(($('create-load')||{}).value||'').trim();
  const unload=(($('create-unload')||{}).value||'').trim();
  if(!load||!unload){ alert('Заполните адреса загрузки и выгрузки'); return; }
  const autoName=`${load.split(/[,\n]/)[0].trim()} → ${unload.split(/[,\n]/)[0].trim()}`.slice(0,80);
  const name=String(prompt('Название шаблона маршрута', autoName)||'').trim();
  if(!name) return;
  const existing=(typeof routeTemplatesForSpace==='function'?routeTemplatesForSpace(spaceId):[])
    .find(t=>String(t.name).toLowerCase()===name.toLowerCase());
  const res=typeof upsertRouteTemplate==='function'?upsertRouteTemplate(spaceId, {
    id:existing?existing.id:undefined,
    name,
    loadingAddress:load,
    unloadingAddress:unload,
    loadingContactName:(($('create-loading-contact-name')||{}).value||'').trim(),
    loadingContactPhone:(($('create-loading-contact-phone')||{}).value||'').trim(),
    unloadingContactName:(($('create-unloading-contact-name')||{}).value||'').trim(),
    unloadingContactPhone:(($('create-unloading-contact-phone')||{}).value||'').trim()
  }):{ok:false, message:'Функция недоступна'};
  if(!res.ok){ alert(res.message||'Не удалось сохранить'); return; }
  fillCreateRouteTemplateSelect(res.template.id);
  const hint=$('create-route-template-hint');
  if(hint) hint.textContent=`Сохранён шаблон «${name}». Доступен при создании заказов этой фирмы.`;
}
async function deleteSelectedRouteTemplate(){
  const sel=$('create-route-template');
  const id=sel&&sel.value;
  if(!id){ alert('Выберите шаблон для удаления'); return; }
  const spaceId=createFormSpaceId();
  const tpl=(typeof routeTemplatesForSpace==='function'?routeTemplatesForSpace(spaceId):[]).find(t=>t.id===id);
  if(!tpl){ alert('Шаблон не найден'); return; }
  if(!(await armadaAsk(`Удалить шаблон «${tpl.name}»?`))) return;
  const res=typeof deleteRouteTemplate==='function'?deleteRouteTemplate(spaceId, id):{ok:false};
  if(!res.ok){ alert(res.message||'Не удалось удалить'); return; }
  fillCreateRouteTemplateSelect('');
  const hint=$('create-route-template-hint');
  if(hint) hint.textContent='Типовые маршруты фирмы — быстрее, чем копировать из прошлого заказа.';
}
