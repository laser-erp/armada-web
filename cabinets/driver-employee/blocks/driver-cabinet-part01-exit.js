/* АРМАДА driver-cabinet — защита выхода при открытой смене и обработчики окна/кнопки «Назад» (код при загрузке). Фаза 7.4: деление driver-cabinet-part01.js, перенос без изменений. */
function openShiftBlocksExit(){
  if(!DRIVER) return false;
  try{
    const live=(state.shift && !state.shift.endedAt && !state.shift.abandoned)?state.shift:null;
    const open=(typeof findOpenShift==='function'?findOpenShift():null)||live;
    if(!open || open.endedAt || open.abandoned) return false;
    return true;
  }catch(_){ return false; }
}
function armExitGuard(){
  if(typeof history==='undefined'||!history.pushState) return;
  if(!openShiftBlocksExit()) return;
  try{
    if(!history.state || !history.state.armadaExitGuard){
      history.pushState({armadaExitGuard:1}, '', location.href);
    }
  }catch(_){}
}
function handleBlockedExit(){
  armExitGuard();
  if(typeof shiftAwaitingClose==='function' && shiftAwaitingClose()){
    state.error='Сначала закройте смену — укажите одометр на стоянке';
    try{ startCloseShift(); }catch(_){ renderInput(); }
    return;
  }
  state.error='Смена ещё открыта. Закройте смену перед выходом из приложения';
  try{ maybeNudgeCloseShift(true); }catch(_){}
  renderInput();
  renderDriverBanner();
}
if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange', ()=>{
    if(document.visibilityState==='visible'){
      pullRemoteUpdates('visible');
      maybeNudgeCloseShift(false);
      renderDriverBanner();
      armExitGuard();
    } else if(openShiftBlocksExit()){
      // Полностью запретить свернуть нельзя — при возврате снова напомним
      try{ sessionStorage.setItem('armada_exit_blocked','1'); }catch(_){}
    }
  });
  window.addEventListener('pageshow', ()=>{
    try{
      if(sessionStorage.getItem('armada_exit_blocked')==='1' && openShiftBlocksExit()){
        sessionStorage.removeItem('armada_exit_blocked');
        handleBlockedExit();
      }
    }catch(_){}
    armExitGuard();
  });
  window.addEventListener('beforeunload', (e)=>{
    if(openShiftBlocksExit()){
      e.preventDefault();
      e.returnValue='Смена не закрыта. Закройте смену перед выходом.';
      return e.returnValue;
    }
  });
  window.addEventListener('popstate', ()=>{
    if(openShiftBlocksExit()){
      handleBlockedExit();
    }
  });
  // Capacitor (Android): кнопка «Назад» — не выходим, пока смена открыта
  (function bindNativeBackGuard(){
    try{
      const Cap=window.Capacitor;
      if(!Cap || typeof Cap.isNativePlatform!=='function' || !Cap.isNativePlatform()) return;
      const App=Cap.Plugins&&Cap.Plugins.App;
      if(App && typeof App.addListener==='function'){
        App.addListener('backButton', ({canGoBack})=>{
          if(openShiftBlocksExit()){
            handleBlockedExit();
            return;
          }
          if(canGoBack) history.back();
          else if(typeof App.exitApp==='function') App.exitApp();
        });
      }
    }catch(_){}
  })();
  armExitGuard();
}
