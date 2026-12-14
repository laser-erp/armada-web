/* Функции из billing.js (billingSnapshotSlice, applyBillingPayload) — перенесено без изменений, фаза 7.4. Грузится ДО billing.js. */

function billingSnapshotSlice(){
  migrateBilling();
  return {spaces:structuredClone(billingRoot().spaces)};
}

function applyBillingPayload(slice){
  if(!slice||typeof slice!=='object') return;
  billingRoot();
  if(slice.spaces&&typeof slice.spaces==='object'){
    state.billing.spaces=slice.spaces;
    migrateBilling();
  }
}
