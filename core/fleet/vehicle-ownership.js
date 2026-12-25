/**
 * Владение ТС — для ТН (раздел 7, форма прил. № 4) и путевого листа (Евгений 17.11: «да делаем» поля аренды).
 * Тип владения — как в форме ТН; для аренды / лизинга / безвозмездного пользования — документ-основание (№, дата, срок).
 * Собственник по ПТС — если машина не своей фирмы (например, физлицо сдало в аренду ООО). То же для прицепа.
 */
const VEHICLE_OWNERSHIP_TYPES=[
  ['1','собственность'], ['2','совместная собственность супругов'], ['3','аренда'], ['4','лизинг'], ['5','безвозмездное пользование'],
];
const VEHICLE_OWNERSHIP_DOC_KIND={ '3':'договор аренды', '4':'договор лизинга', '5':'договор безвозмездного пользования' };
function vehicleOwnershipNeedsDoc(type){ return !!VEHICLE_OWNERSHIP_DOC_KIND[String(type||'')]; }
function vehOwnBlockHtml(prefix, label, o){
  o=o||{}; const d=o.doc||{}; const need=vehicleOwnershipNeedsDoc(o.type);
  const opts=['<option value="">— не указан —</option>'].concat(VEHICLE_OWNERSHIP_TYPES.map(([k,l])=>`<option value="${k}"${String(o.type||'')===k?' selected':''}>${k} — ${l}</option>`)).join('');
  return `<label class="svc-full">${esc(label)}<select id="${prefix}-type" data-own-type="${prefix}">${opts}</select></label>
    <div class="svc-full fin-grid" id="${prefix}-doc"${need?'':' hidden'} style="grid-column:1/-1">
      <label>Номер договора<input id="${prefix}-num" value="${esc(d.number||'')}" placeholder="№ 12/2026" /></label>
      <label>Дата договора<input id="${prefix}-date" type="date" value="${esc(d.date||'')}" /></label>
      <label>Действует до<input id="${prefix}-to" type="date" value="${esc(d.validTo||'')}" /></label>
      ${vehOwnOwnerHtml(prefix, o)}
      <label>ИНН собственника<input id="${prefix}-owner-inn" inputmode="numeric" value="${esc(o.ownerInn||'')}" placeholder="необязательно" /></label>
    </div>`;
}
/** Собственник по ПТС: физлицо — Фамилия / Имя / Отчество отдельно (Евгений 17.11: «отчество не влезло»), организация/ИП — название. */
function vehOwnOwnerKind(o){
  if(o&&o.ownerKind) return o.ownerKind;
  const n=String(o&&o.ownerName||'').trim();
  return !n||/^(ООО|АО|ПАО|ЗАО|ОАО|ИП)\b|["«]/i.test(n)?(n?'org':'person'):'person';
}
function vehOwnOwnerHtml(prefix, o){
  const kind=vehOwnOwnerKind(o);
  const parts=o&&o.ownerKind==='person'?[o.ownerLast,o.ownerFirst,o.ownerMiddle]:(kind==='person'?String(o&&o.ownerName||'').trim().split(/\s+/):[]);
  const f=(id,lbl,val,ph)=>`<label class="svc-full">${lbl}<input id="${prefix}-${id}" value="${esc(val||'')}" placeholder="${ph}" autocomplete="off" /></label>`;
  return `<label class="svc-full">Собственник по ПТС<select id="${prefix}-okind" data-own-okind="${prefix}">
      <option value="person"${kind==='person'?' selected':''}>Физлицо</option><option value="org"${kind==='org'?' selected':''}>Организация или ИП</option></select></label>
    <div class="svc-full fin-grid" id="${prefix}-oper" style="grid-column:1/-1"${kind==='person'?'':' hidden'}>
      ${f('olast','Фамилия',parts[0],'Иванов')}${f('ofirst','Имя',parts[1],'Иван')}${f('omid','Отчество',parts.slice(2).join(' '),'Иванович')}</div>
    <div class="svc-full fin-grid" id="${prefix}-oorg" style="grid-column:1/-1"${kind==='org'?'':' hidden'}>
      ${vehOwnOrgHtml(prefix, kind==='org'?o:null, f)}</div>`;
}
const VEHICLE_OWNER_ORG_FORMS=['ООО','АО','ПАО','ЗАО','ИП','другое'];
/** Организация: форма (ООО/АО/…/ИП) + название; старое ownerName «ООО «Ромашка»» разбирается. */
function vehOwnOrgSplit(o){
  if(o&&o.ownerOrgForm) return { form:o.ownerOrgForm, name:o.ownerOrgName||'' };
  const n=String(o&&o.ownerName||'').trim();
  const m=n.match(/^(ООО|АО|ПАО|ЗАО|ИП)\s+(.*)$/i);
  return m?{ form:m[1].toUpperCase(), name:m[2].replace(/^[«"]|[»"]$/g,'') }:{ form:n?'другое':'ООО', name:n };
}
function vehOwnOrgHtml(prefix, o, f){
  const sp=vehOwnOrgSplit(o);
  const opts=VEHICLE_OWNER_ORG_FORMS.map(x=>`<option value="${x}"${sp.form===x?' selected':''}>${x}</option>`).join('');
  return `<label>Форма<select id="${prefix}-oform">${opts}</select></label>${f('oname','Название (для ИП — ФИО)',sp.name,'Ромашка')}`;
}
function vehOwnOrgCompose(form, name){
  const n=String(name||'').trim();
  if(!n) return '';
  if(form==='другое') return n;
  if(form==='ИП') return 'ИП '+n;
  return `${form} «${n.replace(/^[«"]|[»"]$/g,'')}»`;
}
/** Раздел карточки машины «Владение». */
/** Поля владения без внешней секции — для аккордеона новой карточки ТС. */
function vehicleOwnershipBodyHtml(v){
  const warn=vehicleOwnershipWarning(v, new Date().toISOString());
  return `${warn?`<p class="veh-assign-block-hint warn">${esc(warn)}</p>`:''}
        ${vehOwnBlockHtml('vc-own', 'Тип владения машиной', v.ownership)}
        ${v.hasTrailer?vehOwnBlockHtml('vc-town', 'Тип владения прицепом', v.trailerOwnership):''}
        <button type="button" class="primary cat-add-btn fin-full" id="vc-save-own">Сохранить владение</button>`;
}
function vehicleOwnershipFieldsHtml(v){
  return `<section class="form-section">
      <h2 class="form-section-title">Владение (для ТН и путевого листа)</h2>
      <p class="form-section-hint">Печатается в разделе 7 транспортной накладной. Для аренды, лизинга и безвозмездного пользования нужен договор-основание.</p>
      <div class="fin-grid">${vehicleOwnershipBodyHtml(v)}</div>
    </section>`;
}
function vehOwnRead(prefix){
  const val=(id)=>String(((typeof $==='function'&&$(prefix+id))||{}).value||'').trim();
  const type=val('-type');
  if(!type) return null;
  const out={ type };
  if(vehicleOwnershipNeedsDoc(type)){
    out.doc={ kind:VEHICLE_OWNERSHIP_DOC_KIND[type], number:val('-num'), date:val('-date'), validTo:val('-to') };
    out.ownerKind=val('-okind')||'person';
    if(out.ownerKind==='person'){
      out.ownerLast=val('-olast'); out.ownerFirst=val('-ofirst'); out.ownerMiddle=val('-omid');
      out.ownerName=[out.ownerLast,out.ownerFirst,out.ownerMiddle].filter(Boolean).join(' ');
    }else{
      out.ownerOrgForm=val('-oform')||'ООО'; out.ownerOrgName=val('-oname');
      out.ownerName=vehOwnOrgCompose(out.ownerOrgForm, out.ownerOrgName);
    }
    out.ownerInn=val('-owner-inn').replace(/\D/g,'');
  }
  return out;
}
/** Обработчики раздела: показ полей договора, сохранение. onSaved — перерисовать карточку. opts.plainPersist — кабинет частника (обычный persist). */
function vehicleOwnershipBind(v, onSaved, opts){
  if(typeof document==='undefined') return;
  document.querySelectorAll('[data-own-type]').forEach(sel=>{
    sel.onchange=()=>{ const box=$(sel.dataset.ownType+'-doc'); if(box) box.hidden=!vehicleOwnershipNeedsDoc(sel.value); };
  });
  document.querySelectorAll('[data-own-okind]').forEach(sel=>{
    sel.onchange=()=>{ const p=sel.dataset.ownOkind; const a=$(p+'-oper'), b=$(p+'-oorg'); if(a) a.hidden=sel.value!=='person'; if(b) b.hidden=sel.value==='person'; };
  });
  const btn=$('vc-save-own');
  if(!btn) return;
  btn.onclick=async ()=>{
    v.ownership=vehOwnRead('vc-own');
    if(v.hasTrailer) v.trailerOwnership=vehOwnRead('vc-town');
    const miss=vehicleOwnershipMissing(v);
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('veh-ownership');
    // 16.12: pending-защита локальной правки, пока не подтвердит PATCH (см. saveVehicleCardNow / mergePendingLocalVehicles).
    if(v.id&&typeof markLocalVehiclePending==='function') markLocalVehiclePending(v.id);
    if(!(opts&&opts.plainPersist)&&typeof persistAdminFleetEntityImmediate==='function') await persistAdminFleetEntityImmediate('vehicle', v.id);
    else if(typeof persist==='function') persist();
    if(typeof flashCatOk==='function') flashCatOk(miss.length?'Сохранено. Не хватает: '+miss.join(', '):'Владение сохранено');
    if(typeof onSaved==='function') onSaved();
  };
}
function vehOwnMissingOne(o, what){
  if(!o||!o.type) return [`тип владения ${what}`];
  if(!vehicleOwnershipNeedsDoc(o.type)) return [];
  const d=o.doc||{}; const m=[];
  if(!d.number) m.push(`№ договора (${what})`);
  if(!d.date) m.push(`дата договора (${what})`);
  return m;
}
function vehicleOwnershipMissing(v){
  if(!v) return [];
  return vehOwnMissingOne(v.ownership,'машина').concat(v.hasTrailer?vehOwnMissingOne(v.trailerOwnership,'прицеп'):[]);
}
/** Предупреждение: договор кончился раньше даты (заявки/смены). */
function vehicleOwnershipWarning(v, atIso){
  const day=String(atIso||'').slice(0,10);
  const bad=[];
  [[v&&v.ownership,'машину'],[v&&v.hasTrailer&&v.trailerOwnership,'прицеп']].forEach(([o,w])=>{
    const to=o&&o.doc&&o.doc.validTo;
    if(to&&day&&to<day) bad.push(`${o.doc.kind||'договор'} на ${w} истёк ${to.split('-').reverse().join('.')}`);
  });
  return bad.length?bad.join('; ')+' — продлите или укажите новый.':'';
}
function vehOwnDocLine(o){
  if(!o||!vehicleOwnershipNeedsDoc(o.type)) return '';
  const d=o.doc||{}; const ru=(x)=>x?x.split('-').reverse().join('.'):'';
  return [d.kind||VEHICLE_OWNERSHIP_DOC_KIND[o.type], d.number?`№ ${String(d.number).replace(/^\s*(№|N|No\.?)\s*/i,'')}`:'', d.date?`от ${ru(d.date)}`:'', d.validTo?`до ${ru(d.validTo)}`:'', o.ownerName?`собственник ${o.ownerName}${o.ownerInn?' (ИНН '+o.ownerInn+')':''}`:''].filter(Boolean).join(' ');
}
/** Для ТН раздел 7: { typeLine: 'Тип владения: 3 — аренда', docLine: 'договор аренды № … от … до …; прицеп: …' }. */
function vehicleOwnershipTnLines(v){
  if(!v) return { typeLine:'', docLine:'' };
  const lbl=(o)=>o&&o.type?`${o.type} — ${(VEHICLE_OWNERSHIP_TYPES.find(x=>x[0]===String(o.type))||[])[1]||''}`:'';
  const t=[lbl(v.ownership)?`ТС: ${lbl(v.ownership)}`:'', v.hasTrailer&&lbl(v.trailerOwnership)?`прицеп: ${lbl(v.trailerOwnership)}`:''].filter(Boolean).join('; ');
  const d=[vehOwnDocLine(v.ownership), v.hasTrailer&&vehOwnDocLine(v.trailerOwnership)?'прицеп: '+vehOwnDocLine(v.trailerOwnership):''].filter(Boolean).join('; ');
  return { typeLine:t, docLine:d };
}
