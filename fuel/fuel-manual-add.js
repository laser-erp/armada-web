/* «Топливо» (/a): ручная заправка задним числом. Пишет те же поля, что закрытие смены
   (driver-cabinet-part12-close-fuel.js): литры/сумма/средняя цена/одометр/«до полного»/остаток.
   Служебный fuelManualEntries — чтобы не было дублей и можно было удалить свою запись. */
var FUEL_MANUAL_UI={open:false,target:'',search:'',liters:'',price:'',full:false,odometer:'',date:'',error:'',notice:'',saving:false};
function fuelManualRound(v){ const n=Number(v); if(!isFinite(n)) return 0; return typeof round2==='function'?round2(n):Math.round(n*100)/100; }
function fuelManualNum(v){ const s=String(v==null?'':v).trim().replace(/\s/g,'').replace(',','.'); if(s==='') return null; const n=Number(s); return isFinite(n)?n:null; }
function fuelManualDayIso(v){
  const s=String(v==null?'':v).trim(); if(!s) return '';
  let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
  m=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/); if(m) return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
  const d=new Date(s); if(isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function fuelManualDayText(iso){ const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m?`${m[3]}.${m[2]}.${m[1]}`:String(iso||''); }
function fuelManualOrderDay(o){ return fuelManualDayIso(o&&(o.date||o.closedAt||o.createdAt)); }
function fuelManualShiftDay(s){ return fuelManualDayIso(s&&(s.startedAt||s.endedAt)); }
function fuelManualTime(o){ const d=new Date((o&&(o.closedAt||o.date||o.createdAt))||0); return isNaN(d.getTime())?0:d.getTime(); }
function fuelManualOrderCandidates(){
  const orders=(typeof state!=='undefined'&&state&&Array.isArray(state.orders))?state.orders:[];
  const today=fuelManualDayIso(new Date());
  return orders.filter(o=>o&&o.id&&!o.cancelledAt)
    .filter(o=>!!(o.closedAt||o.status==='closed')||fuelManualOrderDay(o)===today)
    .sort((a,b)=>{ const ca=!!(a.closedAt||a.status==='closed')?1:0, cb=!!(b.closedAt||b.status==='closed')?1:0; return (cb-ca)||(fuelManualTime(b)-fuelManualTime(a)); })
    .slice(0,60);
}
function fuelManualShiftCandidates(){
  const shifts=(typeof state!=='undefined'&&state&&Array.isArray(state.shifts))?state.shifts:[];
  return shifts.filter(s=>s&&s.id&&s.endedAt&&!s.cancelledAt&&!(Array.isArray(s.orders)&&s.orders.some(o=>o&&!o.cancelledAt)))
    .sort((a,b)=>fuelManualTime({closedAt:b.endedAt})-fuelManualTime({closedAt:a.endedAt})).slice(0,60);
}
function fuelManualTargets(){
  const out=[];
  fuelManualOrderCandidates().forEach(o=>out.push({key:'order:'+o.id,kind:'order',rec:o,
    search:[o.sequentialNumber,o.customer,o.vehiclePlate,o.driverName].filter(v=>v!=null).join(' ').toLowerCase(),
    label:`№${o.sequentialNumber!=null?o.sequentialNumber:'—'}${o.customer?' · '+o.customer:''}${o.vehiclePlate?' · '+o.vehiclePlate:''} · ${fuelManualOrderDay(o)||'без даты'}`}));
  fuelManualShiftCandidates().forEach(s=>out.push({key:'shift:'+s.id,kind:'shift',rec:s,
    search:[s.driverName,s.vehiclePlate].filter(v=>v!=null).join(' ').toLowerCase(),
    label:`Смена${s.driverName?' · '+s.driverName:''}${s.vehiclePlate?' · '+s.vehiclePlate:''} · ${fuelManualShiftDay(s)||'без даты'}`}));
  return out;
}
function fuelManualShiftOfOrder(o){
  const shifts=(typeof state!=='undefined'&&state&&Array.isArray(state.shifts))?state.shifts:[];
  const hit=shifts.find(s=>s&&Array.isArray(s.orders)&&s.orders.some(x=>x&&x.id===o.id));
  if(hit) return hit;
  const cur=(typeof state!=='undefined'&&state&&state.shift)?state.shift:null;
  return cur&&Array.isArray(cur.orders)&&cur.orders.some(x=>x&&x.id===o.id)?cur:null;
}
function fuelManualDefaultOdo(t){
  if(!t||!t.rec) return '';
  if(t.kind==='shift'){ const s=t.rec, v=s.lastOdometerPoint??s.parkingOdometer??s.odometer; return v!=null&&isFinite(+v)?+v:''; }
  const o=t.rec, sh=fuelManualShiftOfOrder(o), park=sh&&(sh.lastOdometerPoint??sh.parkingOdometer);
  if(park!=null&&isFinite(+park)) return +park;
  if(o.endOdometer!=null&&isFinite(+o.endOdometer)) return Math.round(+o.endOdometer+(+o.emptyKmAfter||0));
  const v=o.refuelOdometer; return v!=null&&isFinite(+v)?+v:'';
}
function fuelManualDefaultDate(t){ if(!t||!t.rec) return ''; return t.kind==='order'?fuelManualOrderDay(t.rec):fuelManualShiftDay(t.rec); }
function fuelManualEntriesOf(rec){ return rec&&Array.isArray(rec.fuelManualEntries)?rec.fuelManualEntries:[]; }
function fuelManualSig(e){ return [e.date||'',fuelManualRound(e.liters),fuelManualRound(e.price),e.odometer==null?'':Math.round(+e.odometer),e.full?1:0].join('|'); }
function fuelManualParse(f){
  const liters=fuelManualNum(f.liters), price=fuelManualNum(f.price);
  const odoRaw=String(f.odometer==null?'':f.odometer).trim(), odo=odoRaw===''?null:fuelManualNum(odoRaw);
  if(!(liters>0)) return {error:'Введите количество литров числом больше 0 — например 40 или 35,5'};
  if(!(price>0)) return {error:'Введите цену литра числом больше 0 — например 56,5'};
  if(odoRaw!==''&&(odo==null||!(odo>=0))) return {error:'Одометр введите числом — например 286150'};
  const date=fuelManualDayIso(f.date);
  if(!date) return {error:'Укажите дату заправки'};
  return {ok:true,liters:fuelManualRound(liters),price:fuelManualRound(price),full:!!f.full,odometer:odo==null?null:Math.round(odo),date};
}
function fuelManualApply(rec, kind, p){
  if(!rec||!rec.id) return {ok:false,error:'Не найден заказ или смена для записи'};
  const prev=fuelManualEntriesOf(rec);
  if(prev.some(e=>fuelManualSig(e)===fuelManualSig(p))) return {ok:false,error:'Такая заправка уже внесена (дата, литры, цена и одометр совпадают). Измените данные или удалите старую запись.'};
  if(prev.length===0&&!rec.fuelManualBaseMeta) rec.fuelManualBaseMeta={refuelFull:rec.refuelFull??null,refuelOdometer:rec.refuelOdometer??null,fuelType:rec.fuelType??null,refueled:rec.refueled,etoRefueled:rec.etoRefueled};
  const oldL=+rec.fuelLiters>0?+rec.fuelLiters:0;
  const oldPrice=rec.fuelPricePerLiter!=null&&+rec.fuelPricePerLiter>0?+rec.fuelPricePerLiter:null;
  const oldCost=rec.fuelTotalCost!=null&&+rec.fuelTotalCost>0?+rec.fuelTotalCost:(oldL>0&&oldPrice?oldL*oldPrice:0);
  const totalL=fuelManualRound(oldL+p.liters), totalCost=fuelManualRound((oldCost||0)+p.price*p.liters);
  rec.fuelLiters=totalL>0?totalL:null;
  rec.fuelTotalCost=totalCost>0?totalCost:null;
  rec.fuelPricePerLiter=totalL>0?fuelManualRound(totalCost/totalL):null;
  if(typeof driverFuelTypeResolved==='function'){ try{ rec.fuelType=driverFuelTypeResolved(rec.fuelType); }catch(_){} }
  if(!rec.fuelType) rec.fuelType='ДТ';
  rec.refuelFull=!!p.full;
  rec.refuelOdometer=p.odometer;
  if(rec.fuelRemainingLiters!=null) rec.fuelRemainingLiters=fuelManualRound(+rec.fuelRemainingLiters+p.liters);
  else if(kind==='shift') rec.fuelRemainingLiters=totalL;
  if(kind==='order') rec.refueled=true; else rec.etoRefueled=true;
  const entry={id:typeof uuid==='function'?uuid():('fm-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)),
    date:p.date,liters:p.liters,price:p.price,full:p.full,odometer:p.odometer,at:new Date().toISOString(),
    by:(typeof currentAdmin!=='undefined'&&currentAdmin)?String(currentAdmin.name||currentAdmin.login||''):''};
  rec.fuelManualEntries=prev.concat([entry]);
  return {ok:true,entry};
}
function fuelManualRemove(rec, kind, entryId){
  const prev=fuelManualEntriesOf(rec), e=prev.find(x=>x&&x.id===entryId);
  if(!e) return {ok:false,error:'Запись не найдена'};
  const curL=+rec.fuelLiters>0?+rec.fuelLiters:0;
  const curCost=rec.fuelTotalCost!=null&&+rec.fuelTotalCost>0?+rec.fuelTotalCost:null;
  const cost0=curCost!=null?curCost:(curL>0&&+rec.fuelPricePerLiter>0?curL*+rec.fuelPricePerLiter:0);
  const newL=fuelManualRound(Math.max(0,curL-(+e.liters||0)));
  const newCost=fuelManualRound(Math.max(0,cost0-(+e.price||0)*(+e.liters||0)));
  const rest=prev.filter(x=>x&&x.id!==entryId);
  rec.fuelManualEntries=rest;
  if(newL>0){ rec.fuelLiters=newL; rec.fuelTotalCost=newCost>0?newCost:null; rec.fuelPricePerLiter=newCost>0?fuelManualRound(newCost/newL):null; }
  else{ rec.fuelLiters=null; rec.fuelTotalCost=null; rec.fuelPricePerLiter=null; rec.refuelFull=null; rec.refuelOdometer=null; if(kind==='order') rec.refueled=false; else rec.etoRefueled=false; }
  if(rec.fuelRemainingLiters!=null) rec.fuelRemainingLiters=fuelManualRound(Math.max(0,+rec.fuelRemainingLiters-(+e.liters||0)));
  else if(kind==='shift') rec.fuelRemainingLiters=newL>0?newL:null;
  if(rest.length){
    const last=rest.slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')))[0];
    if(last){ rec.refuelFull=!!last.full; rec.refuelOdometer=last.odometer!=null?+last.odometer:null; }
  } else {
    const b=rec.fuelManualBaseMeta;
    if(b){
      rec.refuelFull=b.refuelFull??null; rec.refuelOdometer=b.refuelOdometer??null;
      if(b.fuelType==null) delete rec.fuelType; else rec.fuelType=b.fuelType;
      if(b.refueled===undefined) delete rec.refueled; else rec.refueled=b.refueled;
      if(b.etoRefueled===undefined) delete rec.etoRefueled; else rec.etoRefueled=b.etoRefueled;
      delete rec.fuelManualBaseMeta;
    }
  }
  return {ok:true,entry:e};
}
var FUEL_MANUAL_FIELDS=['fuelLiters','fuelPricePerLiter','fuelTotalCost','fuelRemainingLiters','fuelType','refueled','refuelFull','refuelOdometer','fuelManualEntries','etoRefueled','fuelManualBaseMeta'];
function fuelManualSnapshot(rec){ const out={}; FUEL_MANUAL_FIELDS.forEach(k=>{ out[k]=rec[k]===undefined?undefined:(typeof structuredClone==='function'?structuredClone(rec[k]):JSON.parse(JSON.stringify(rec[k]))); }); return out; }
function fuelManualRestore(rec,snap){ FUEL_MANUAL_FIELDS.forEach(k=>{ if(snap[k]===undefined) delete rec[k]; else rec[k]=snap[k]; }); }
