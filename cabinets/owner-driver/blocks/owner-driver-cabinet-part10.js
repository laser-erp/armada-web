/* АРМАДА owner-driver-cabinet — блок 10 */
function wrapLeaveDriverForOwnerCabinet(){
  if(typeof leaveDriverMode!=='function'||leaveDriverMode.__ownerLeaveWrap) return;
  const prev=leaveDriverMode;
  leaveDriverMode=async function(...args){
    ownerDriverHandoffToClassicUi=false;
    ownerDriverSetHandoffClass(false);
    ownerDriverDeactivateUi();
    ownerDriverSyncReturnBar();
    return prev.apply(this, args);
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
