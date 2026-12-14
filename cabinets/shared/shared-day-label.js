/* АРМАДА общие блоки кабинетов (фаза 7.2, 02.11): подпись дня «ДД.ММ.ГГГГ» по ключу «ГГГГ-ММ-ДД».
 * Была в кабинете водителя (driver-cabinet-part16.js), а звали её логист (admin.js: подпись периода в календаре
 * заявок) и заказчик (календарь броней) — на /a/ и /z/ файл водителя не грузится (БАГИ №158). Перенос без изменений. */
function driverHistDayLabel(dayKey){
  if(!dayKey || dayKey==='без-даты') return '—';
  const p=String(dayKey).split('-');
  if(p.length!==3) return dayKey;
  const d=new Date(+p[0], +p[1]-1, +p[2]);
  if(Number.isNaN(d.getTime())) return dayKey;
  return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'});
}
