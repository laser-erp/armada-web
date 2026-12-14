/* Функции из app.js (upsertShift, uniqAddrs, formatPhone, normalizePhone …) — перенесено без изменений, фаза 7.4. Грузится ДО app.js. */
/** Есть открытая смена водителя — нельзя «тихо» уйти из приложения. */
function upsertShift(){
  if(!state.shift) return;
  // Евгений 26.10: смена без выбранной машины не открыта — не записываем её (черновик до selectVehicle)
  if(DRIVER&&!state.shift.endedAt&&!String(state.shift.vehiclePlate||'').trim()&&state.shift.medStatus!=='pending'&&!state.shifts.some(s=>s&&s.id===state.shift.id)) return;
  stampShiftOwner(state.shift, state.shift.driverName||DRIVER, state.shift.vehiclePlate);
  state.shift.messages=state.messages.slice();
  // Сохраняем шаг создания/закрытия заказа — иначе после входа сбрасывается на idle
  state.shift.orderStep=state.orderStep||'idle';
  state.shift.draft=state.draft?structuredClone(state.draft):{};
  state.shift.uiStep=state.step||'idle';
  const i=state.shifts.findIndex(s=>s.id===state.shift.id);
  if(i>=0) state.shifts[i]=structuredClone(state.shift);
  else state.shifts.unshift(structuredClone(state.shift));
  persist();
}
function uniqAddrs(list){
  const seen=new Set(); const out=[];
  (list||[]).forEach(a=>{ const v=String(a||'').trim(); if(!v) return; const k=v.toLowerCase(); if(seen.has(k)) return; seen.add(k); out.push(v); });
  return out;
}

/** Единый формат: +7XXXXXXXXXX (10 цифр после +7, без пробелов и тире). */
function formatPhone(raw){
  let d=String(raw??'').replace(/\D/g,'');
  if(!d) return '';
  if(d.length===11 && d[0]==='8') d='7'+d.slice(1);
  if(d.length===11 && d[0]==='7') return '+'+d;
  if(d.length===10 && d[0]==='9') return '+7'+d;
  if(d.length===10 && d[0]==='7') return '+'+d;
  // уже международный иной длины — оставляем + и цифры
  if(d.length>11 && d[0]==='7') return '+'+d.slice(0,11);
  if(d.length>=10) return '+7'+d.slice(-10);
  return '';
}
function normalizePhone(p){
  if(typeof p==='string'){
    const n=formatPhone(p); return n?{id:uuid(),number:n,label:''}:null;
  }
  if(!p||typeof p!=='object') return null;
  const number=formatPhone(p.number||p.phone||''); if(!number) return null;
  return {id:p.id||uuid(), number, label:String(p.label||'').trim()};
}
function normalizeContact(c){
  if(!c||typeof c!=='object') return null;
  const name=String(c.name||'').trim(); if(!name) return null;
  const phones=(Array.isArray(c.phones)?c.phones:[]).map(normalizePhone).filter(Boolean);
  if(c.phone && !phones.length){ const one=normalizePhone(c.phone); if(one) phones.push(one); }
  const out={id:c.id||uuid(), name, title:String(c.title||'').trim(), phones, isPrimary:!!c.isPrimary};
  // e‑mail контакта (заказчик заполняет в «Мои реквизиты», Евгений 28.10)
  const email=String(c.email||'').trim();
  if(email) out.email=email;
  return out;
}
function normalizeCarrierVehicle(v){
  if(!v||typeof v!=='object') return null;
  const plate=String(v.plate||'').trim(); if(!plate) return null;
  const num=x=>{ const n=+(String(x??'').replace(',','.')); return (n>0)?n:null; };
  return {
    id:v.id||uuid(), plate,
    makeModel:String(v.makeModel||v.model||'').trim(),
    payloadTons:num(v.payloadTons),
    bodyLengthM:num(v.bodyLengthM), bodyWidthM:num(v.bodyWidthM), bodyHeightM:num(v.bodyHeightM)
  };
}
function normalizeCarrierDriver(d){
  if(!d||typeof d!=='object') return null;
  const name=String(d.name||'').trim(); if(!name) return null;
  return {
    id:d.id||uuid(), name, phone:formatPhone(d.phone||''), licenseNo:String(d.licenseNo||'').trim(),
    passportSeries:String(d.passportSeries||'').trim(), passportNumber:String(d.passportNumber||'').trim(),
    passportIssuedBy:String(d.passportIssuedBy||'').trim(), passportIssuedAt:String(d.passportIssuedAt||'').trim(),
    licenseIssuedAt:String(d.licenseIssuedAt||'').trim(),
    vehicleId:d.vehicleId||null
  };
}
function normalizeDriverRecord(d){
  if(!d||typeof d!=='object') return d;
  return Object.assign(d, {
    phone:formatPhone(d.phone||''),
    licenseNo:String(d.licenseNo||'').trim(),
    passportSeries:String(d.passportSeries||'').trim(),
    passportNumber:String(d.passportNumber||'').trim(),
    passportIssuedBy:String(d.passportIssuedBy||'').trim(),
    passportIssuedAt:String(d.passportIssuedAt||'').trim(),
    licenseIssuedAt:String(d.licenseIssuedAt||'').trim(),
    licenseValidUntil:String(d.licenseValidUntil||'').trim(),
    medicalCertValidUntil:String(d.medicalCertValidUntil||'').trim(),
    passportPhoto:docPhotoOrNull(d.passportPhoto),
    passportRegPhoto:docPhotoOrNull(d.passportRegPhoto),
    licensePhotoFront:docPhotoOrNull(d.licensePhotoFront),
    licensePhotoBack:docPhotoOrNull(d.licensePhotoBack),
    id:d.id||uuid(),
    vehicleId:d.vehicleId||null
  });
}
function formatPassportText(src){
  if(!src) return '';
  const s=String(src.passportSeries||src.driverPassportSeries||'').trim();
  const n=String(src.passportNumber||src.driverPassportNumber||'').trim();
  if(!s&&!n) return '';
  return [s,n].filter(Boolean).join(' ');
}
