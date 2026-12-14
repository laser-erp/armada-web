/* Подпись компании для заказчиков (вход /z, портал): кабинет выбирает в «Настройки → Оформление».
 * Евгений 10.11: «Ваш перевозчик» сужает — несколько вариантов + свой текст; по умолчанию «Ваш логистический партнёр». */
var PORTAL_ROLE_LABELS = ['Ваш логистический партнёр', 'Ваш перевозчик', 'Ваш экспедитор', 'Организатор перевозки'];
var PORTAL_ROLE_LABEL_DEFAULT = PORTAL_ROLE_LABELS[0];
var PORTAL_ROLE_LABEL_MAX = 60;

function portalRoleLabelClean(raw) {
  return String(raw || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, PORTAL_ROLE_LABEL_MAX);
}

function portalRoleLabelForSpace(space) {
  var v = portalRoleLabelClean(space && space.portalRoleLabel);
  return v || PORTAL_ROLE_LABEL_DEFAULT;
}

/** Блок формы «Оформление»: выбор из списка или свой текст. */
function portalRoleLabelFieldHtml(space, canEdit) {
  var cur = portalRoleLabelForSpace(space);
  var isCustom = PORTAL_ROLE_LABELS.indexOf(cur) < 0;
  var dis = canEdit ? '' : ' disabled';
  var opts = PORTAL_ROLE_LABELS.map(function (l) {
    return '<option value="' + esc(l) + '"' + (!isCustom && l === cur ? ' selected' : '') + '>' + esc(l) + '</option>';
  }).join('') + '<option value="__custom"' + (isCustom ? ' selected' : '') + '>Свой текст…</option>';
  return '<h4 class="form-section-title">Подпись для заказчиков</h4>' +
    '<p class="hint">Под названием компании на входе заказчика и в портале.</p>' +
    '<label class="fld"><span>Как вас подписать</span><select id="cabinet-portal-role"' + dis + '>' + opts + '</select></label>' +
    '<label class="fld" id="cabinet-portal-role-custom-wrap"' + (isCustom ? '' : ' hidden') + '><span>Свой текст (до ' + PORTAL_ROLE_LABEL_MAX + ' знаков)</span>' +
    '<input id="cabinet-portal-role-custom" type="text" maxlength="' + PORTAL_ROLE_LABEL_MAX + '" value="' + esc(isCustom ? cur : '') + '"' + dis + ' /></label>';
}

function portalRoleLabelWireField() {
  var sel = $('cabinet-portal-role');
  var wrap = $('cabinet-portal-role-custom-wrap');
  if (sel && wrap) sel.onchange = function () { wrap.hidden = sel.value !== '__custom'; };
}

/** Значение из формы; пусто → подпись по умолчанию (поле в кабинете не хранится). */
function portalRoleLabelFromForm() {
  var sel = $('cabinet-portal-role');
  if (!sel) return null;
  var v = sel.value === '__custom' ? portalRoleLabelClean(($('cabinet-portal-role-custom') || {}).value) : sel.value;
  return v && v !== PORTAL_ROLE_LABEL_DEFAULT ? v : '';
}
