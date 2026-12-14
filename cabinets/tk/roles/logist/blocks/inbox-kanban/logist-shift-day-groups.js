/* Группы «смена × день» в списке логиста (dayKeyFromIso … buildAdminShiftDayGroups) — перенесено из admin.js без изменений, фаза 7.4. */
function dayKeyFromIso(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function canAdminSeeShift(s){
  if(typeof shiftBelongsToAdminView==='function') return shiftBelongsToAdminView(s);
  if(!s) return false;
  if(adminSuperUiActive()) return true;
  const my=currentOwnCompany();
  if(my && s.ownCompanyId && s.ownCompanyId===my.id) return true;
  if(currentAdmin && s.ownerAdminId && s.ownerAdminId===currentAdmin.id) return true;
  const sid=typeof shiftSpaceId==='function'?shiftSpaceId(s):s.spaceId;
  if(currentAdmin && sid && sid===currentAdmin.spaceId) return true;
  if(my && s.vehiclePlate && typeof fleetVehiclesForCompany==='function'){
    if(fleetVehiclesForCompany(my.id).some(v=>v.plate===s.vehiclePlate)) return true;
  }
  if(my && s.driverId && (state.drivers||[]).some(d=>d&&String(d.id)===String(s.driverId) && d.companyId===my.id)) return true;
  return false;
}
function adminShiftGroupUiState(g){
  const unassigned=adminShiftGroupIsUnassigned(g);
  if(unassigned) return {title:'Не назначенные заказы', statusLabel:'Не назначены', statusCls:'unassigned', cardOpen:false};
  const st=(g&&g.shiftOpenState)||(g&&g.openShift?'open':'closed');
  if(st==='abandoned') return {title:'Брошена', statusLabel:'Брошена', statusCls:'abandoned', cardOpen:false};
  if(st==='unclosed_past') return {title:'Не закрыта', statusLabel:'Не закрыта', statusCls:'unclosed-past', cardOpen:true};
  if(st==='open') return {title:'Открытая смена', statusLabel:'Смена открыта', statusCls:'open', cardOpen:true};
  if(!g.shift && !unassigned) return {title:'Заказы водителя за день', statusLabel:'Без смены', statusCls:'orders-day', cardOpen:false};
  return {title:'Итог за день', statusLabel:'День закрыт', statusCls:'closed', cardOpen:false};
}
/** Суммы по списку заказов: выручка, расходы, прибыль. */
function sumOrderMoney(list, shift){
  const z={
    count:0, emptyKmBefore:0, loadedKm:0, emptyKmAfter:0, km:0,
    rateWithVat:0, rateWithoutVat:0, rateCash:0, bonus:0,
    fuelLiters:0, fuelCost:0, rent:0, cushion:0, profit:0, pay:0,
    ratePerKmCash:0, costPerKmNoVat:0, fuelPrice:0, fuelPriceN:0, perKmN:0, costPerKmN:0
  };
  (list||[]).forEach(o=>{
    z.count++;
    const m=metrics(o);
    z.emptyKmBefore+=(o.emptyKmBefore||0);
    z.loadedKm+=(o.loadedKm||0);
    z.emptyKmAfter+=(o.emptyKmAfter||0);
    const t=typeof orderKmForLogistSum==='function'?orderKmForLogistSum(o):dayTotal(o);
    if(t!=null) z.km+=t;
    z.rateWithVat+=(o.rateWithVat||0);
    z.rateWithoutVat+=(o.rateWithoutVat||0);
    z.rateCash+=(o.rateCash!=null?o.rateCash:(m.rate||0));
    z.bonus+=(o.salaryBonus||0);
    z.fuelLiters+=(m.fuelLitersCalc||0);
    z.fuelCost+=(m.fuelCostCalc||0);
    z.rent+=(o.vehicleRent||0);
    z.cushion+=(m.cushion||0);
    z.profit+=(m.netProfit||0);
    z.pay+=(m.driverPay||0);
    if(o.fuelPricePerLiter!=null){ z.fuelPrice+=+o.fuelPricePerLiter; z.fuelPriceN++; }
    if(o.ratePerKmCash!=null){ z.ratePerKmCash+=+o.ratePerKmCash; z.perKmN++; }
    if(m.costPerKmNoVat!=null){ z.costPerKmNoVat+=+m.costPerKmNoVat; z.costPerKmN++; }
  });
  const avg=(sum,n)=>n>0?round2(sum/n):null;
  const kmTotal=typeof sumOrdersKmMoney==='function'?sumOrdersKmMoney(list, shift):round2(z.km);
  return {
    count:z.count,
    emptyKmBefore:round2(z.emptyKmBefore),
    loadedKm:round2(z.loadedKm),
    emptyKmAfter:round2(z.emptyKmAfter),
    km:kmTotal,
    fuelPriceAvg:avg(z.fuelPrice, z.fuelPriceN),
    ratePerKmCashAvg:avg(z.ratePerKmCash, z.perKmN),
    rateWithVat:round2(z.rateWithVat),
    rateWithoutVat:round2(z.rateWithoutVat),
    revenue:round2(z.rateCash),
    bonus:round2(z.bonus),
    fuelLiters:round2(z.fuelLiters),
    costPerKmNoVatAvg:avg(z.costPerKmNoVat, z.costPerKmN),
    fuel:round2(z.fuelCost),
    rent:round2(z.rent),
    cushion:round2(z.cushion),
    profit:round2(z.profit),
    pay:round2(z.pay),
    expenses:round2(z.pay+z.fuelCost+z.rent+z.cushion)
  };
}
/** Смена в PB по дню/водителю/ТС, если в shift.orders нет ссылок на заказы. */
function adminOrderSameDriverAsShift(order, shift){
  if(!order||!shift) return false;
  const sid=String(shift.driverId||'').trim();
  const oid=String(order.driverId||order.ownFleetDriverId||'').trim();
  if(sid&&oid) return sid===oid;
  return false;
}
function adminFindShiftForOrderBundle(dayKey, driverName, vehiclePlate, driverId){
  if(!dayKey || dayKey==='без-даты') return null;
  const wantDrv=String(driverId||'').trim();
  return (state.shifts||[]).find(s=>{
    if(!s || !canAdminSeeShift(s)) return false;
    const dk=dayKeyFromIso(s.startedAt)||dayKeyFromIso(s.endedAt);
    if(dk!==dayKey) return false;
    if(wantDrv){
      if(String(s.driverId||'').trim()!==wantDrv) return false;
    }else if(String(s.driverId||'').trim()) return false;
    const pl=String(vehiclePlate||'').trim();
    const sp=String(s.vehiclePlate||'').trim();
    if(pl && sp && pl!==sp) return false;
    return true;
  })||null;
}
