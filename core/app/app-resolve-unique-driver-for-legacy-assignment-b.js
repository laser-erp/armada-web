/* Вторая половина core/app/app-resolve-unique-driver-for-legacy-assignment.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-resolve-unique-driver-for-legacy-assignment.js. */
function orderEffectiveDriverName(o){
  if(!o) return '';
  const direct=String(o.driverName||'').trim();
  if(direct && !waitingLogistDriver(direct)) return direct;
  if(o.ownFleetDriverId){
    const rec=(state.drivers||[]).find(d=>String(d.id)===String(o.ownFleetDriverId));
    if(rec&&rec.name) return String(rec.name).trim();
  }
  const app=o.transportApp;
  const appDrv=app&&String(app.driverName||'').trim();
  if(appDrv && !waitingLogistDriver(appDrv)) return appDrv;
  return direct;
}
/** Починить driverName / ownFleetDriverId из transportApp и справочника. */
function healOrderDriverAssignment(o){
  if(!o) return false;
  if(typeof healPortalInboxDriverStub==='function'&&healPortalInboxDriverStub(o)) return true;
  let changed=false;
  const firmId=o.ownCompanyId||null;
  if(o.ownFleetDriverId){
    const rec=findDriverRecordById(o.ownFleetDriverId, firmId);
    if(rec&&rec.name){
      const nm=String(rec.name).trim();
      if(nm&&o.driverName!==nm){ o.driverName=nm; changed=true; }
      if(String(o.driverId||'')!==String(rec.id)){ o.driverId=rec.id; changed=true; }
    }
  }
  if(typeof orderHasDriverVehicleAssigned!=='function'||!orderHasDriverVehicleAssigned(o)){
    const healFrom=(drv, plate)=>{
      const d=String(drv||'').trim();
      const p=String(plate||'').trim();
      if(!d||!p||waitingLogistDriver(d)||p==='—'||p==='-') return false;
      if(o.driverName!==d){ o.driverName=d; changed=true; }
      if(o.vehiclePlate!==p){ o.vehiclePlate=p; changed=true; }
      if(!o.ownFleetDriverId&&firmId){
        const phone=o.driverPhone||(o.transportApp&&o.transportApp.driverPhone)||'';
        const r=resolveUniqueDriverForLegacyAssignment({
          name:d, companyId:firmId, spaceId:o.spaceId||null, phone, vehiclePlate:p,
        });
        if(r.driver){
          o.ownFleetDriverId=r.driver.id;
          o.driverId=r.driver.id;
          changed=true;
        }else if(r.needsManual&&!o.driverBindNeedsManual){
          o.driverBindNeedsManual=true;
          changed=true;
        }
      }
      return true;
    };
    const snap=o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.text;
    if(snap&&healFrom(snap.driverName, snap.plate)){}
    else{
      const app=o.transportApp;
      if(app) healFrom(app.driverName, app.vehiclePlate);
    }
  }
  if(!orderAssignedDriverId(o)&&typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)&&firmId){
    const phone=o.driverPhone||(o.transportApp&&o.transportApp.driverPhone)||'';
    const r=resolveUniqueDriverForLegacyAssignment({
      name:o.driverName, companyId:firmId, spaceId:o.spaceId||null, phone, vehiclePlate:o.vehiclePlate,
    });
    if(r.driver){
      o.driverId=r.driver.id;
      o.ownFleetDriverId=r.driver.id;
      if(o.driverBindNeedsManual){ delete o.driverBindNeedsManual; }
      changed=true;
    }else if(r.needsManual&&!o.driverBindNeedsManual){
      o.driverBindNeedsManual=true;
      changed=true;
    }
  }
  if(changed&&typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(o);
  return changed;
}
/** Заказы водителя для портала /v (без биржи и отменённых). */
function driverPortalOrderEligible(o, name){
  const who=name||DRIVER;
  if(!o || !who || o.cancelledAt || o.onExchange) return false;
  if(!orderBelongsToDriver(o, who)) return false;
  return true;
}
/* driverPortalOrders → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
function driverHistEligibleOrder(o){
  return driverPortalOrderEligible(o);
}
/* driverHistUniqueOrderCount → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
function driverSessionDriverId(){
  try{
    const tok=typeof armadaApiRoleToken==='function'?armadaApiRoleToken():'';
    const claims=tok&&typeof decodeArmadaJwtPayload==='function'?decodeArmadaJwtPayload(tok):null;
    const fromJwt=String((claims&&claims.driverId)||'').trim();
    if(fromJwt) return fromJwt;
  }catch(_){}
  try{
    const raw=JSON.parse(localStorage.getItem('armada_driver_session_v1')||'null');
    if(raw&&raw.id) return String(raw.id);
  }catch(_){}
  const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID);
  return rec&&rec.id?String(rec.id):'';
}
/** ID водителя на заказе (привязка — только по нему, не по ФИО). */
function orderAssignedDriverId(o){
  if(!o) return '';
  return String(o.driverId||o.ownFleetDriverId||'').trim();
}
