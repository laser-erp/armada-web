/* АРМАДА owner-driver-cabinet — блок 10 */
function wrapLeaveDriverForOwnerCabinet(){
  if(typeof leaveDriverMode!=='function'||leaveDriverMode.__ownerLeaveWrap) return;
  const prev=leaveDriverMode;
  leaveDriverMode=async function(...args){
    // №291: не деактивируем /o до подтверждения — «Отмена» оставляет кабинет на месте,
    // «Выйти» снимает сессию и уводит к экрану входа.
    const driverEl=document.querySelector('#driver');
    const wasCabinetActive=!!(driverEl&&driverEl.classList&&driverEl.classList.contains('owner-driver-active'));
    const r=await prev.apply(this, args);
    const stillDriver=typeof DRIVER!=='undefined'&&DRIVER&&document.querySelector('#driver.show');
    ownerDriverHandoffToClassicUi=false;
    ownerDriverSetHandoffClass(false);
    if(stillDriver&&wasCabinetActive){
      ownerDriverActivateUi();
    } else if(!stillDriver){
      ownerDriverDeactivateUi();
    }
    ownerDriverSyncReturnBar();
    return r;
  };
  leaveDriverMode.__ownerLeaveWrap=true;
}

function patchUpdateDriverChromeForOwner(){
  if(typeof updateDriverChrome!=='function'||updateDriverChrome.__odPatch) return;
  const prev=updateDriverChrome;
  updateDriverChrome=function(){
    prev();
    ownerDriverMaybeActivateCabinetUi();
    ownerDriverSyncReturnBar();
  };
  updateDriverChrome.__odPatch=true;
}

function initOwnerDriverShell(){
  captureOwnerDriverPreviewFromUrl();
  ensureOwnerDriverShellDom();
  ownerDriverEnsureReturnBar();
  patchHideDriverPanelsForOwner();
  patchShowForOwnerDriverCabinet();
  patchUpdateDriverChromeForOwner();
  wrapEnterAsDriverForOwnerCabinet();
  wrapLeaveDriverForOwnerCabinet();
  syncOwnerDriverChrome();
  ownerDriverSyncReturnBar();
}

initOwnerDriverShell();
