/* №196: не отправлять PATCH /state, если снимок совпал с последним отправленным.
 * ДИАГ 15.11 03:49 (ТЕСТ-ЧАСТНИК statePatchDiff): кабинет частника каждые 5–10 с слал весь state, меняя только savedAt.
 * Храним не сам снимок, а короткий отпечаток (без savedAt, ключи по алфавиту).
 * Проверка — в patchServerStatePayload (единственная отправка PATCH /state). */
let lastPushedStateKey=null;
/* JSON с ключами по алфавиту: после слияния с сервером порядок полей меняется, а значения — нет. */
function stableStatePushJson(v){
  if(v===null||typeof v!=='object') return JSON.stringify(v===undefined?null:v);
  if(Array.isArray(v)) return '['+v.map(stableStatePushJson).join(',')+']';
  return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stableStatePushJson(v[k])).join(',')+'}';
}
function statePushDedupeKey(payload){
  if(!payload||typeof payload!=='object') return null;
  let s;
  try{
    const { savedAt, ...rest }=payload;
    s=stableStatePushJson(rest);
  }catch(_){ return null; }
  let h1=0xdeadbeef^s.length, h2=0x41c6ce57^s.length;
  for(let i=0;i<s.length;i++){
    const c=s.charCodeAt(i);
    h1=Math.imul(h1^c, 2654435761);
    h2=Math.imul(h2^c, 1597334677);
  }
  h1=Math.imul(h1^(h1>>>16), 2246822507)^Math.imul(h2^(h2>>>13), 3266489909);
  h2=Math.imul(h2^(h2>>>16), 2246822507)^Math.imul(h1^(h1>>>13), 3266489909);
  return s.length+':'+(h2>>>0).toString(36)+(h1>>>0).toString(36);
}
function statePushIsDuplicate(payload){
  const k=statePushDedupeKey(payload);
  return !!k&&k===lastPushedStateKey;
}
function rememberStatePushed(payload){
  lastPushedStateKey=statePushDedupeKey(payload);
}
