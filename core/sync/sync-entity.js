/* АРМАДА core/sync — entity persist (фаза 1.2) */
const adminOrderPushById=new Map();

const DRIVER_TRIP_KEYS_CLIENT=['departAt','departOdometer','previousOdometer','arrivedAt','startOdometer','loadedAt','loadedDepartAt','endOdometer','endAt','closedAt','parkingAt','emptyKmBefore','emptyKmAfter','linkEmptyAfterToNext','emptyAfterLinkedFromNext','loadedKm','staysLoadedOvernight','overnightNights','refueled','fuelLiters','fuelPricePerLiter','fuelTotalCost','fuelRemainingLiters','fuelType','refuelFull','refuelOdometer','timeToOrderMin','timeToOrderHours','timeLoadedMin','timeLoadedHours','timeToParkingMin','timeToParkingHours','timeTotalMin','timeTotalHours','driverAckAt','driverAckSig','driverAckBy','etrnDriverNep'];
/** Очередь неотправленного хода рейса — в localStorage: переживает F5 и закрытие вкладки (сверка Пети 01:35 (2)). */
const DRIVER_TRIP_PENDING_KEY='armada_driver_trip_pending_v1';
const driverTripPendingIds=(function(){
  const set=new Set();
  try{ (JSON.parse(localStorage.getItem(DRIVER_TRIP_PENDING_KEY)||'[]')||[]).forEach(id=>{ if(id) set.add(String(id)); }); }catch(_){}
  const save=()=>{ try{ localStorage.setItem(DRIVER_TRIP_PENDING_KEY, JSON.stringify([...set])); }catch(_){} };
  return {
    add(id){ set.add(String(id)); save(); },
    delete(id){ set.delete(String(id)); save(); },
    get size(){ return set.size; },
    [Symbol.iterator](){ return set[Symbol.iterator](); },
  };
})();
// unref: таймер не держит процесс node (проверки выкладки грузят этот файл в node — 27.10 выкладка висела)
if(typeof setInterval==='function'){
  const driverTripTimer=setInterval(()=>{ if(typeof DRIVER!=='undefined'&&DRIVER) flushDriverTripPending().catch(()=>{}); }, 30000);
  if(driverTripTimer&&typeof driverTripTimer.unref==='function') driverTripTimer.unref();
}
const SHIFT_KEEP_LOCAL_IF_SERVER_EMPTY=['vehiclePlate','odometer','lastOdometerPoint','etoOdometerSuggest','fuelLiters','fuelRemainingLiters',
  'fuelPricePerLiter','fuelType','refuelFull','etoRefueled','gur','powerSteeringLevel','coolant','coolantLevel','oil','engineOilLevel','light','completedAt','lockEto',
  'medStatus','preTripMedical'];

/**
 * Сохранения смены водителя — строго по очереди (27.10 22:30, след shift-409): два сохранения шли одновременно с одной
 * версией (обычная отправка + закрытие смены), одно проходило, второе 409 → брало новую версию → перебивали друг друга
 * по кругу (38/39, 39/40…), «Синхронизация…» не кончалась. Следующее ждёт предыдущее и берёт уже обновлённую версию.
 */
let driverShiftPushChain=Promise.resolve();
