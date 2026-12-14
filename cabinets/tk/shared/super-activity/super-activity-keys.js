/* Супер-админ «Активность»: «Назад», ключи API (ФНС, DaData, Яндекс.Карты, ЭПД), ИНН новой фирмы — вынесено из renderAdminActivity (admin.js), фаза 7.4.
   Внешних переменных не использует. */
function superActivityWireKeys(){
  $('act-back').onclick=()=>{ show('admin'); renderAdmin(); };
  $('fns-api-save')&&($('fns-api-save').onclick=()=>{
    state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:''}, state.settings||{});
    state.settings.fnsApiKey=(($('fns-api-key')||{}).value||'').trim();
    persist();
    alert(state.settings.fnsApiKey?'Ключ API-ФНС сохранён':'Ключ API-ФНС очищен');
  });
  $('dadata-save')&&($('dadata-save').onclick=()=>{
    state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:''}, state.settings||{});
    state.settings.dadataToken=(($('dadata-token')||{}).value||'').trim();
    persist();
    alert(state.settings.dadataToken?'Токен DaData сохранён':'Токен очищен');
  });
  $('yandex-maps-save')&&($('yandex-maps-save').onclick=()=>{
    state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:'',epdOperator:'',epdWebhookToken:''}, state.settings||{});
    state.settings.yandexMapsApiKey=(($('yandex-maps-key')||{}).value||'').trim();
    persist();
    alert(state.settings.yandexMapsApiKey?'Ключ Яндекс.Карт сохранён':'Ключ Яндекс.Карт очищен — карта OSM');
  });
  $('epd-operator-save')&&($('epd-operator-save').onclick=()=>{
    state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:'',epdOperator:'',epdWebhookToken:''}, state.settings||{});
    state.settings.epdOperator=(($('epd-operator')||{}).value||'').trim();
    persist();
    alert(state.settings.epdOperator?`Оператор ЭПД: ${state.settings.epdOperator}`:'Оператор: sandbox (локально)');
  });
  $('epd-webhook-save')&&($('epd-webhook-save').onclick=()=>{
    state.settings=Object.assign({fnsApiKey:'',dadataToken:'',yandexMapsApiKey:'',epdOperator:'',epdWebhookToken:''}, state.settings||{});
    state.settings.epdWebhookToken=(($('epd-webhook-token')||{}).value||'').trim();
    persist();
    alert(state.settings.epdWebhookToken?'Webhook token сохранён':'Webhook token очищен');
  });
  document.querySelectorAll('.epd-space-box-save').forEach(btn=>{
    btn.onclick=async()=>{
      const sid=btn.dataset.spaceId;
      if(!sid||typeof setEpdSpaceRecord!=='function') return;
      const card=btn.closest('[data-epd-space]');
      const inp=card&&card.querySelector('.epd-space-box-input');
      const boxId=((inp&&inp.value)||'').trim();
      setEpdSpaceRecord(sid, { boxId, status:boxId?'connected':'pending' });
      persist();
      if(typeof saveEpdSpaceToApi==='function'){
        const api=await saveEpdSpaceToApi(sid, { boxId, status:boxId?'connected':'pending' });
        if(api&&api.epd) setEpdSpaceRecord(sid, api.epd);
        persist();
      }
      flashAdmPinOk(boxId?`boxId сохранён · ${findSpaceById(sid)?.name||sid}`:'boxId очищен');
      renderAdminActivity();
    };
  });
  paintEpdServerStatus();
  $('new-firm-inn-lookup')&&($('new-firm-inn-lookup').onclick=async()=>{
    const st=$('new-firm-inn-status');
    const inn=(($('new-firm-inn')||{}).value||'').trim();
    if(st) st.textContent='Загрузка…';
    try{
      const party=await lookupPartyByInn(inn);
      if($('new-firm-name') && !(($('new-firm-name').value||'').trim())) $('new-firm-name').value=party.name||'';
      else if($('new-firm-name') && party.name) $('new-firm-name').value=party.name;
      if($('new-firm-inn')) $('new-firm-inn').value=party.inn||inn;
      if($('new-firm-ogrn')) $('new-firm-ogrn').value=party.ogrn||'';
      if($('new-firm-kpp')) $('new-firm-kpp').value=party.kpp||'';
      if($('new-firm-address')) $('new-firm-address').value=party.address||'';
      if($('new-firm-director')) $('new-firm-director').value=party.director||'';
      if(st) st.textContent='Реквизиты загружены';
    }catch(err){
      if(st) st.textContent=String(err.message||err);
    }
  });
}
