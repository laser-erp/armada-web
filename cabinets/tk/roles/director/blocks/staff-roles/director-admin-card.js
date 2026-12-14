/* АРМАДА — карточка администратора (экран активности супер-админа, фаза 3 G.1) */
function renderSuperAdminAdminCardHtml(a, admIndex){
  const sp=findSpaceById(a.spaceId);
  return `
  <div class="item-card">
    <div class="item-top">
      <div class="item-name">${esc(a.name)}</div>
    </div>
    <div class="hint">Фирма: ${esc(sp?sp.name:'—')}${sp&&sp.inn?` · ИНН ${esc(sp.inn)}`:''}</div>
    ${sp&&sp.address?`<div class="hint">${esc(sp.address)}</div>`:''}
    <div class="item-mid">
      <input id="adm-pin-${admIndex}" inputmode="numeric" maxlength="8" value="${esc(a.pin)}" placeholder="PIN" />
      <label class="check"><input type="checkbox" id="adm-super-${admIndex}" ${a.isSuper?'checked':''}/> Супер</label>
    </div>
    <div class="item-mid">
      <input id="adm-phone-${admIndex}" inputmode="tel" value="${esc(a.phone||adminLoginPhone(a)||'')}" placeholder="Телефон для входа" style="flex:1.2" />
      <select id="adm-login-by-${admIndex}" style="flex:1">
        <option value="inn" ${a.loginBy!=='phone'?'selected':''}>ИНН + PIN</option>
        <option value="phone" ${a.loginBy==='phone'?'selected':''}>Телефон + PIN</option>
      </select>
    </div>
    <div class="item-mid">
      <select id="adm-role-${admIndex}" style="flex:1">
        <option value="dispatcher" ${a.role==='dispatcher'?'selected':''}>Диспетчер</option>
        <option value="agent" ${a.role==='agent'||!a.role?'selected':''}>Логист-агент</option>
        <option value="customer" ${a.role==='customer'?'selected':''}>Заказчик</option>
      </select>
      <input id="adm-company-${admIndex}" value="${esc(a.companyId||'')}" placeholder="companyId (dispatcher)" style="flex:1" />
    </div>
    <div class="item-mid adm-agent-markup" id="adm-markup-wrap-${admIndex}" style="${a.role==='agent'?'':'display:none'}">
      <input id="adm-markup-pct-${admIndex}" inputmode="decimal" value="${a.markupPercent!=null?a.markupPercent:''}" placeholder="Наценка %" style="flex:1" />
      <select id="adm-markup-type-${admIndex}" style="flex:1">
        <option value="percent" ${a.markupType!=='fixed'&&a.markupType!=='by_type'?'selected':''}>percent</option>
        <option value="fixed" ${a.markupType==='fixed'?'selected':''}>fixed</option>
        <option value="by_type" ${a.markupType==='by_type'?'selected':''}>by_type</option>
      </select>
    </div>
    <div class="item-actions">
      <button type="button" class="primary" data-save-adm="${admIndex}">Сохранить</button>
      ${a.isSuper?'<span class="hint">Супер админа нельзя удалить</span>':`<button type="button" class="secondary" data-del-adm="${a.id}">Удал.</button>`}
    </div>
  </div>`;
}
