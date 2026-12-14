/* Общий код приложения (app.js): migrateShiftOwners, shiftSpaceId, matchesShiftOwnerFilter … — перенесено из app.js без изменений, фаза 7.4. */
function migrateShiftOwners(){
  const epoch=state.dataEpoch;
  if(_migrateShiftOwnersEpoch===epoch) return false;
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s) return;
    if(!s.driverName && !s.vehiclePlate) return;
    const bd=s.driverName, bo=s.ownerAdminId, bsp=s.spaceId, bc=s.ownCompanyId;
    stampShiftOwner(s, s.driverName||null, s.vehiclePlate);
    if(bd!==s.driverName||bo!==s.ownerAdminId||bsp!==s.spaceId||bc!==s.ownCompanyId) changed=true;
  });
  _migrateShiftOwnersEpoch=epoch;
  return changed;
}
/** Пространство фирмы смены: spaceId, иначе через компанию или админа. */
function shiftSpaceId(s){
  if(!s) return null;
  if(s.spaceId) return s.spaceId;
  if(s.ownCompanyId){
    const co=findCompanyById(s.ownCompanyId);
    if(co && co.spaceId) return co.spaceId;
  }
  if(s.ownerAdminId){
    const adm=(state.admins||[]).find(a=>a.id===s.ownerAdminId);
    if(adm && adm.spaceId) return adm.spaceId;
  }
  return null;
}
function matchesShiftOwnerFilter(s){
  if(!isSuperAdmin()) return true;
  const f=state.adminOwnerFilter||'all';
  if(f==='all') return true;
  const sid=shiftSpaceId(s);
  if(f==='_none') return !sid;
  return sid===f;
}
/** Нормализация полей смены из entity (plate/openedAt/status). */
function normalizeShiftRecordForAdmin(s){
  if(!s||typeof s!=='object') return s;
  if(!s.vehiclePlate && s.plate) s.vehiclePlate=String(s.plate).trim();
  if(!s.startedAt && s.openedAt) s.startedAt=s.openedAt;
  if(s.status==='abandoned') s.abandoned=true;
  return s;
}
/** Активная смена для админки (Парк + ЕТО): не закрыта и не брошена. */
function adminShiftIsActiveOpen(s){
  if(!s) return false;
  normalizeShiftRecordForAdmin(s);
  if(s.abandoned || s.status==='abandoned') return false;
  if(s.endedAt) return false;
  if(s.status==='closed') return false;
  if(s.status==='open') return true;
  return !s.endedAt && !s.abandoned;
}
/** Начата раньше сегодняшнего дня (МСК), смена ещё не закрыта. */
function adminShiftIsUnclosedPastDay(s){
  if(!adminShiftIsActiveOpen(s)) return false;
  const startKey=moscowDayKey(s.startedAt);
  const todayKey=moscowDayKey(new Date());
  return !!(startKey && todayKey && startKey<todayKey);
}
/** closed | abandoned | unclosed_past | open */
function adminShiftOpenState(s){
  if(!s || s.endedAt) return 'closed';
  if(s.abandoned) return 'abandoned';
  if(adminShiftIsUnclosedPastDay(s)) return 'unclosed_past';
  return 'open';
}
/** Смена закрыта ночным job (autoClosedAt), одометр стоянки ещё не внесён. */
function shiftNeedsOdometerAfterAutoClose(s){
  if(!s||!s.autoClosedAt) return false;
  if(s.parkingOdometer!=null && !Number.isNaN(+s.parkingOdometer)) return false;
  return true;
}
/** Автозакрытые смены в зоне видимости логиста (для блока ЕТО/парк). */
function adminAutoClosedShiftsNeedingOdo(){
  const see=typeof shiftBelongsToAdminView==='function'?shiftBelongsToAdminView:()=>true;
  const todayKey=moscowDayKey(new Date());
  return (state.shifts||[])
    .filter(s=>s && shiftNeedsOdometerAfterAutoClose(s) && see(s) && matchesShiftOwnerFilter(s))
    .filter(s=>{
      const k=moscowDayKey(s.autoClosedAt||s.endedAt);
      return k && todayKey && (k===todayKey || k<todayKey);
    })
    .sort((a,b)=>new Date(b.autoClosedAt||b.endedAt)-new Date(a.autoClosedAt||a.endedAt));
}
function adminAutoClosedShiftsNeedingOdoCount(){
  return adminAutoClosedShiftsNeedingOdo().length;
}
/** id водителя в сессии (не по имени). */
function currentDriverSessionId(){
  if(typeof DRIVER==='undefined'||!DRIVER) return null;
  const rec=typeof findDriverRecord==='function'?findDriverRecord(DRIVER, typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null):null;
  return rec&&rec.id?String(rec.id):null;
}
/** Смена принадлежит водителю сессии: только driverId; без driverId на смене — ни одному водителю. */
function shiftBelongsToDriverSession(s, driverId, companyId){
  if(!s||!driverId) return false;
  if(companyId&&s.ownCompanyId&&s.ownCompanyId!==companyId) return false;
  return !!(s.driverId&&String(s.driverId)===String(driverId));
}
/* cabinetOdometerGapWithoutShiftKm → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
/** Последнее известное показание одометра внутри смены (заказы + отметки). */
function lastKnownOdometerInShift(s){
  if(!s) return null;
  const parts=[];
  if(s.lastOdometerPoint!=null&&!Number.isNaN(+s.lastOdometerPoint)) parts.push(+s.lastOdometerPoint);
  if(s.odometer!=null&&!Number.isNaN(+s.odometer)) parts.push(+s.odometer);
  (s.orders||[]).forEach(o=>{
    if(!o) return;
    if(o.parkingAfterOdo!=null&&!Number.isNaN(+o.parkingAfterOdo)) parts.push(+o.parkingAfterOdo);
    if(o.endOdometer!=null&&!Number.isNaN(+o.endOdometer)) parts.push(+o.endOdometer);
    if(o.startOdometer!=null&&!Number.isNaN(+o.startOdometer)) parts.push(+o.startOdometer);
    if(o.departOdometer!=null&&!Number.isNaN(+o.departOdometer)) parts.push(+o.departOdometer);
  });
  return parts.length?Math.max(...parts):null;
}
/* findAutoClosedShiftNeedingOdoForPlate → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
async function commitAutoClosedShiftParkingOdometer(s, park, meta){
  if(!s||!s.autoClosedAt) return {ok:false, message:'Смена не автозакрыта'};
  const p=+park;
  if(!Number.isFinite(p)||p<0) return {ok:false, message:'Некорректный одометр'};
  const min=lastKnownOdometerInShift(s);
  if(min!=null&&p<+min) return {ok:false, message:`Не меньше ${min}`};
  s.parkingOdometer=p;
  if(meta&&meta.source) s.parkingOdometerSource=meta.source;
  if(meta&&meta.note) s.parkingOdometerNote=meta.note;
  if(meta&&meta.kmWithoutShift!=null&&+meta.kmWithoutShift>0){
    s.kmWithoutShift=Math.round(+meta.kmWithoutShift);
    if(meta.morningOdometer!=null) s.kmWithoutShiftMorningOdometer=+meta.morningOdometer;
    s.kmWithoutShiftAt=new Date().toISOString();
  }
  const lastInShift=lastKnownOdometerInShift(s);
  s.lastOdometerPoint=lastInShift!=null?Math.max(lastInShift, p):p;
  if(typeof syncVehicleOdometerFromShift==='function') syncVehicleOdometerFromShift(s);
  bumpDataEpoch('autoCloseOdoFill');
  const idx=(state.shifts||[]).findIndex(x=>x&&x.id===s.id);
  if(idx>=0) state.shifts[idx]=s;
  if(typeof patchShiftPayload==='function'&&typeof applyShiftApiResponse==='function'){
    const {res,data}=await patchShiftPayload(s, s._entityRev);
    if(res&&res.ok){
      await applyShiftApiResponse(data);
      return {ok:true};
    }
    return {ok:false, message:(data&&data.error)||'Не сохранилось'};
  }
  persist();
  return {ok:true};
}
/* applyMorningEtoToAutoClosedShift → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/* driverAutoClosedShiftsNeedingOdo → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
/** Автозакрытые смены с пометкой «пробег без смены» для логиста. */
function adminAutoClosedShiftsWithKmWithoutShift(){
  const see=typeof shiftBelongsToAdminView==='function'?shiftBelongsToAdminView:()=>true;
  const todayKey=moscowDayKey(new Date());
  return (state.shifts||[])
    .filter(s=>s&&s.autoClosedAt&&s.kmWithoutShift!=null&&+s.kmWithoutShift>0&&see(s)&&matchesShiftOwnerFilter(s))
    .filter(s=>{
      const k=moscowDayKey(s.kmWithoutShiftAt||s.autoClosedAt);
      return k&&todayKey&&(k===todayKey||k<todayKey);
    })
    .sort((a,b)=>new Date(b.kmWithoutShiftAt||b.autoClosedAt)-new Date(a.kmWithoutShiftAt||a.autoClosedAt));
}
