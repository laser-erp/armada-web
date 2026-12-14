/* Функции из admin-cabinet-settings.js (cabinetSettingsBackTargetForCatalog) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-settings.js. */

function cabinetSettingsBackTargetForCatalog(){
  if(!cabinetSettingsFromHub) return null;
  if(catalogTab==='contracts'||cabinetSettingsCounterpartyEdit) return 'counterparties';
  if(catalogTab==='drivers'||catalogTab==='vehicles'||catalogTab==='finance'||catalogTab==='companies') return 'fleet';
  return 'hub';
}
