/* order.html — публичная заявка с armada.sx (CSP: без inline) */
var BUILD = (typeof globalThis !== 'undefined' && globalThis.ARMADA_APP_BUILD) || '2026-10-24-phase5-view-only-5.4';
var OFFLINE_MSG = 'Нет связи с сервером. Заявка не отправлена — проверьте интернет и нажмите «Отправить заявку» ещё раз.';
var form = null;
var statusEl = null;
var selectedVtype = '';
var VTYP_LABELS = {
  shalanda: 'Шаланда',
  manipulator: 'Манипулятор',
  tent: 'Тентованный',
  dump: 'Самосвал',
  tral: 'Трал',
  board: 'Бортовой',
  ref: 'Рефрижератор',
  isotherm: 'Изотерм',
  van: 'Фургон',
  lowbed: 'Низкорамник',
  autocistern: 'Автоцистерна',
  timber: 'Лесовоз',
  container: 'Контейнеровоз'
};
var DECK_HEIGHT = { shalanda: 1.15, manipulator: 0.55, tent: 1.15, dump: 1.2, tral: 0.85, board: 0.9 };
var ROAD_HEIGHT_LIMIT = 3.95;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wire);
} else {
  wire();
}
