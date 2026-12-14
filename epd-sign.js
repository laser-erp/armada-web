/* АРМАДА — подписи в приложении через оператора ЭПД (окно оператора внутри UI) */
if(typeof globalThis.esc!=='function'){
  globalThis.esc=function esc(s){
    return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  };
}

const EPD_SIGN_ROLES={
  customer:{ kind:'kep', title:'Грузоотправитель · КЭП', hint:'Подпись живёт в АРМАДА: окно оператора откроется здесь. Нужна для T1 в ЭТрН и бухдоков.', tituls:'T1' },
  carrier:{ kind:'kep', title:'Перевозчик · КЭП', hint:'КЭП перевозчика для ЭТрН (T2 на погрузке, T4 на выгрузке) — через оператора в кабинете.', tituls:'T2, T4' },
  driver:{ kind:'pep', title:'Водитель · ПЭП', hint:'ПЭП для T2 (приём на погрузке) и T4 (выдача на выгрузке) от имени перевозчика — через оператора.', tituls:'T2, T4' }
};

const EPD_OPERATOR_LINKS={
  kontur:{ name:'Контур.Логистика', signup:'https://kontur.ru/logistika/', help:'https://kontur.ru/logistika/spravka/22576-elektronnye_transportnye_nakladnye' },
  diadoc:{ name:'Контур.Диадок', signup:'https://www.diadoc.ru/', help:'https://diadoc.com/blog/perehod-na-epd-s-1-sentyabrya-2026-goda-kto-obyazan-i-kak-podgotovitsya-k-elektronnomu-obmenu' },
  sbis:{ name:'СБИС', signup:'https://sbis.ru/epd', help:'https://sbis.ru/epd' },
  astral:{ name:'Астрал-ЭПД', signup:'https://astral.ru/products/epd/', help:'https://astral.ru/aj/elem/kep-unep-i-mchd-dlya-epd-kakaya-podpis-nuzhna/' }
};

let epdShellOpts=null;
let epdShellPollTimer=null;

globalThis.ensureEpdSignState=ensureEpdSignState;
globalThis.getEpdSignProfile=getEpdSignProfile;
globalThis.upsertEpdSignProfile=upsertEpdSignProfile;
globalThis.epdKonturOAuthStartUrl=epdKonturOAuthStartUrl;
globalThis.epdKonturConnectCardHtml=epdKonturConnectCardHtml;
globalThis.wireEpdKonturConnect=wireEpdKonturConnect;
globalThis.epdSignCardHtml=epdSignCardHtml;
globalThis.epdSignCustomerStripHtml=epdSignCustomerStripHtml;
globalThis.wireEpdSignCard=wireEpdSignCard;
globalThis.openEpdSignUp=openEpdSignUp;
globalThis.openEpdTitulSign=openEpdTitulSign;
globalThis.openEpdOperatorShell=openEpdOperatorShell;
globalThis.closeEpdOperatorShell=closeEpdOperatorShell;
globalThis.epdRoleForTitul=epdRoleForTitul;
globalThis.renderCustomerEpdSignCard=renderCustomerEpdSignCard;
globalThis.renderAdminEpdSignCard=renderAdminEpdSignCard;
globalThis.epdSignNeedsAttention=epdSignNeedsAttention;
globalThis.applyEpdSignReturnFromUrl=applyEpdSignReturnFromUrl;
globalThis.syncEpdSignProfileFromApi=syncEpdSignProfileFromApi;

if(typeof document!=='undefined'){
  document.addEventListener('DOMContentLoaded', ()=>applyEpdSignReturnFromUrl());
  if(document.readyState!=='loading') applyEpdSignReturnFromUrl();
  window.addEventListener('message', ev=>{
    try{
      const d=ev.data;
      if(!d||d.type!=='armada-epd-sign-done') return;
      closeEpdOperatorShell({ confirmed:true });
    }catch(_){}
  });
}
