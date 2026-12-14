/* АРМАДА owner-driver-cabinet — Профиль → «Реквизиты»: ИП, банк и данные водителя (ВУ, СНИЛС). БАГИ №169. */
function ownerDriverRequisitesRead(){
  const val=id=>String((($(id)||{}).value)||'').trim();
  return {
    director:val('od-req-director'), inn:val('od-req-inn'), ogrn:val('od-req-ogrn'),
    address:val('od-req-address'), postalAddress:val('od-req-postal'), phone:val('od-req-phone'), email:val('od-req-email'),
    bankName:val('od-req-bank-name'), bik:val('od-req-bik'), account:val('od-req-account'), corr:val('od-req-corr'),
    licenseNo:val('od-req-license'), licenseIssuedAt:val('od-req-license-date'), snils:val('od-req-snils'),
  };
}

function ownerDriverRequisitesShowErrors(errors){
  const map={ inn:'od-req-inn', ogrn:'od-req-ogrn', phone:'od-req-phone', email:'od-req-email', bik:'od-req-bik', account:'od-req-account', corr:'od-req-corr', snils:'od-req-snils', licenseIssuedAt:'od-req-license-date' };
  Object.keys(map).forEach(k=>{
    const el=$(map[k]); if(el) el.classList.toggle('field-invalid', !!errors[k]);
  });
  const box=$('od-req-error');
  if(box) box.textContent=Object.keys(errors).map(k=>errors[k]).join('. ');
}

/** Записать реквизиты в «нашу фирму» (companies) и данные ВУ/СНИЛС в запись водителя. Возвращает {ok, errors}. */
function ownerDriverRequisitesSave(inp){
  const today=new Date().toISOString().slice(0,10);
  const chk=typeof reqValidateOwnerRequisites==='function'?reqValidateOwnerRequisites(inp, today):{ok:true,errors:{}};
  if(!chk.ok) return chk;
  const co=ownerDriverOwnCompany();
  if(!co||!ownerDriverSpaceId()) return {ok:false, errors:{_:'Данные кабинета загружаются, подождите несколько секунд и повторите.'}};
  const digits=typeof reqDigits==='function'?reqDigits:(s=>String(s||'').replace(/\D/g,''));
  const bank={ bankName:inp.bankName, bankBik:digits(inp.bik), bankAccount:digits(inp.account), bankCorrAccount:digits(inp.corr) };
  const next=Object.assign({}, co, {
    director:inp.director, inn:digits(inp.inn), ogrn:digits(inp.ogrn), address:inp.address, postalAddress:inp.postalAddress,
    phone:inp.phone, docEmail:inp.email,
  });
  // normalizeCompany собирает company.bank из плоских полей банка (как форма логиста, admin.js co-bank-*)
  Object.assign(next, bank);
  if(typeof upsertCompany==='function') upsertCompany(next);
  const rec=typeof ownerDriverSessionRecord==='function'?ownerDriverSessionRecord():null;
  if(rec){
    const idx=(state.drivers||[]).findIndex(d=>d&&d.id===rec.id);
    if(idx>=0){
      state.drivers[idx]=Object.assign({}, state.drivers[idx], {
        licenseNo:inp.licenseNo, licenseIssuedAt:inp.licenseIssuedAt,
        snils:typeof reqSnilsFormat==='function'?reqSnilsFormat(inp.snils):inp.snils,
      });
    }
  }
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-requisites');
  if(typeof persist==='function') persist();
  return {ok:true, errors:{}, companyId:co.id, driverId:rec&&rec.id};
}

/** №171: компании и водители на сервере живут в entity-хранилище — общий PATCH /state их не меняет. Пишем записи частника напрямую. */
async function ownerDriverRequisitesPushServer(companyId, driverId){
  if(typeof upsertFleetEntityOnServer!=='function'||typeof API_BASE==='undefined'||!API_BASE) return {ok:true, skipped:true};
  // копии снимаем до первой отправки: ответ сервера на первую запись сливается в state и не должен подменить вторую
  const copy=x=>x?JSON.parse(JSON.stringify(x)):null;
  const pairs=[['driver',copy((state.drivers||[]).find(d=>d&&d.id===driverId))],['company',copy((state.companies||[]).find(c=>c&&c.id===companyId))]];
  for(const [kind,item] of pairs){
    if(!item) continue;
    const r=await upsertFleetEntityOnServer(kind, item);
    if(!r||!r.ok) return {ok:false, message:(r&&(r.message||r.err))||'Не удалось сохранить на сервере'};
  }
  return {ok:true};
}

function renderOwnerDriverRequisites(){
  const el=$('owner-driver-view');
  if(!el) return;
  el.classList.add('owner-driver-narrow');
  const co=ownerDriverOwnCompany()||{};
  const b=co.bank||{};
  const rec=(typeof ownerDriverSessionRecord==='function'?ownerDriverSessionRecord():null)||{};
  const fld=(id,label,value,attrs)=>`<label class="fld"><span>${label}</span><input id="${id}" value="${esc(value==null?'':String(value))}" ${attrs||''}/></label>`;
  el.innerHTML=`<h2 class="owner-driver-h2">Реквизиты</h2>
    <p class="hint">Попадают в путевой лист, счёт и акт. Заполненное поле проверяется по формату.</p>
    <form id="od-req-form" class="owner-driver-form">
      <h3 class="owner-driver-h3">Индивидуальный предприниматель</h3>
      ${fld('od-req-director','ФИО ИП',co.director)}
      ${fld('od-req-inn','ИНН (12 цифр)',co.inn,'inputmode="numeric" maxlength="12"')}
      ${fld('od-req-ogrn','ОГРНИП (15 цифр)',co.ogrn,'inputmode="numeric" maxlength="15"')}
      ${fld('od-req-address','Адрес регистрации',co.address)}
      ${fld('od-req-postal','Почтовый адрес (если другой)',co.postalAddress)}
      ${fld('od-req-phone','Телефон',co.phone,'inputmode="tel"')}
      ${fld('od-req-email','E-mail для документов',co.docEmail,'type="email"')}
      <h3 class="owner-driver-h3">Банк</h3>
      ${fld('od-req-bank-name','Название банка',b.bankName)}
      ${fld('od-req-bik','БИК (9 цифр)',b.bankBik,'inputmode="numeric" maxlength="9"')}
      ${fld('od-req-account','Расчётный счёт (20 цифр)',b.bankAccount,'inputmode="numeric" maxlength="20"')}
      ${fld('od-req-corr','Корреспондентский счёт (20 цифр)',b.bankCorrAccount,'inputmode="numeric" maxlength="20"')}
      <h3 class="owner-driver-h3">Водитель (вы)</h3>
      ${fld('od-req-license','Водительское удостоверение — серия и номер',rec.licenseNo)}
      <label class="fld"><span>Дата выдачи ВУ</span><input id="od-req-license-date" type="date" value="${esc(rec.licenseIssuedAt||'')}" /></label>
      ${fld('od-req-snils','СНИЛС (11 цифр)',rec.snils,'inputmode="numeric" maxlength="14"')}
      <div id="od-req-error" class="error" aria-live="polite"></div>
      <div id="od-req-ok" class="owner-driver-save-notice" hidden>Сохранено</div>
      <button type="submit" class="primary">Сохранить</button>
    </form>`;
  const form=$('od-req-form');
  if(form) form.onsubmit=async ev=>{
    ev.preventDefault();
    const inp=ownerDriverRequisitesRead();
    const res=ownerDriverRequisitesSave(inp);
    ownerDriverRequisitesShowErrors(res.errors||{});
    const ok=$('od-req-ok');
    const box=$('od-req-error');
    if(ok) ok.hidden=true;
    if(!res.ok){ if(box&&res.errors&&res.errors._) box.textContent=res.errors._; return; }
    const srv=await ownerDriverRequisitesPushServer(res.companyId, res.driverId);
    if(srv.ok){ if(ok) ok.hidden=false; }
    else if(box) box.textContent='Сохранено в браузере, но не на сервере: '+srv.message+'. Проверьте связь и нажмите «Сохранить» ещё раз.';
  };
}
