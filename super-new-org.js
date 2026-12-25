/* АРМАДА — суперадмин заводит организацию и настраивает её кабинет (Евгений 28.10: «суперадмин может завести организацию,
 * то есть руководителя… после этого переключиться в этот кабинет и настроить его дальше»). Сервер: POST /super/organizations. */

function superNewOrgFormHtml() {
  if (typeof isSuperAdmin !== 'function' || !isSuperAdmin()) return '';
  const f = (id, label, attrs = '') => `<label class="fld"><span>${esc(label)}</span><input id="${id}" ${attrs} /></label>`;
  return `<section class="card ent-create-card" id="super-new-org">
    <div class="ent-create-head">
      <h2 class="ent-create-title">Новая организация</h2>
      <span class="chip sup-kind is-tk">ТК / логист</span>
    </div>
    <p class="ent-create-sub">Кабинет и его руководитель (как при саморегистрации). Руководитель войдёт на /a/ по телефону и PIN.</p>
    ${f('sno-company', 'Название (ООО «…» или ИП …)', 'placeholder="ООО «СеверЛог»"')}
    ${f('sno-inn', 'ИНН', 'inputmode="numeric" maxlength="12" placeholder="10 или 12 цифр"')}
    <label class="fld"><span>Система налогообложения</span><select id="sno-tax-system"><option value="">Выберите систему</option><option value="osno">ОСНО (налог на прибыль)</option><option value="usn_income">УСН «доходы» (6%)</option><option value="usn_profit">УСН «доходы − расходы» (15%)</option><option value="ausn_income">АУСН «доходы» (8%)</option><option value="ausn_profit">АУСН «доходы − расходы» (20%)</option><option value="npd">НПД (4–6%)</option></select></label>
    ${f('sno-tax-rate', 'Ставка налога, %', 'inputmode="decimal" placeholder="подставится по системе"')}
    <label class="fld"><span>НДС</span><select id="sno-vat"><option value="none">Не плательщик НДС</option><option value="vat">Плательщик НДС (22%)</option></select></label>
    ${f('sno-contact', 'Руководитель — ФИО', 'placeholder="Иванов Иван Иванович"')}
    ${f('sno-director', 'Должность (Генеральный директор / ИП)', 'value="Генеральный директор"')}
    ${f('sno-phone', 'Телефон руководителя', 'inputmode="tel" placeholder="+7 900 000-00-00"')}
    ${f('sno-pin', 'PIN руководителя (4–8 цифр)', 'type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="••••"')}
    <div class="ent-form-note">После создания кабинет получит тариф «Старт» и пилот 30 дней; руководитель войдёт на /a/ по телефону и PIN. Реквизиты и логотип — в «Профиле компании».</div>
    <div class="error" id="sno-err" hidden></div>
    <p class="hint" id="sno-ok" hidden></p>
    <button type="button" class="primary ent-create-submit" id="sno-save">Завести организацию</button>
  </section>`;
}

function wireSuperNewOrgForm() {
  const btn = typeof $ === 'function' ? $('sno-save') : null;
  if (!btn) return;
  const ts = $('sno-tax-system'), tr = $('sno-tax-rate');
  const rates = { osno: 25, usn_income: 6, usn_profit: 15, ausn_income: 8, ausn_profit: 20, npd: 6 };
  if (ts && tr) ts.onchange = () => { if (rates[ts.value] != null) tr.value = rates[ts.value]; };
  btn.onclick = async () => {
    const v = (id) => (($(id) || {}).value || '').trim();
    const err = $('sno-err');
    const ok = $('sno-ok');
    if (err) err.hidden = true;
    if (ok) ok.hidden = true;
    const body = { company: v('sno-company'), inn: v('sno-inn').replace(/\D/g, ''), contactName: v('sno-contact'), director: v('sno-director'),
      phone: typeof formatPhone === 'function' ? formatPhone(v('sno-phone')) : v('sno-phone'), pin: v('sno-pin'),
      taxSystem: v('sno-tax-system'), taxRate: v('sno-tax-rate'), vatPayer: v('sno-vat') || 'none' };
    if (!body.company || !body.contactName || !body.phone || !/^\d{10}(\d{2})?$/.test(body.inn) || !/^\d{4,8}$/.test(body.pin) || !body.taxSystem) {
      if (err) { err.textContent = 'Заполните название, ИНН (10 или 12 цифр), систему налогообложения, ФИО и телефон руководителя, PIN 4–8 цифр.'; err.hidden = false; }
      return;
    }
    btn.disabled = true;
    try {
      const res = await fetchArmadaApi('/super/organizations', { method: 'POST', headers: armadaApiJsonHeaders(), body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (err) { err.textContent = data.message || ({ phone_taken: 'Этот телефон уже используется.', super_required: 'Включите режим суперадмина.' }[data.error]) || `Не удалось: ${data.error || res.status}`; err.hidden = false; }
        return;
      }
      if (typeof pullRemoteUpdates === 'function') await pullRemoteUpdates('super-new-org').catch(() => {});
      if (ok) { ok.innerHTML = `Организация «${esc(data.company)}» заведена. <button type="button" class="secondary" data-super-setup="${esc(data.spaceId)}">Настроить кабинет</button>`; ok.hidden = false; }
      wireSuperCabinetSetupButtons(ok);
    } catch (_) {
      if (err) { err.textContent = 'Нет связи с сервером.'; err.hidden = false; }
    } finally {
      btn.disabled = false;
    }
  };
}

/** «Настроить кабинет»: суперадмин переходит в кабинет (как руководитель) — сотрудники, роли, реквизиты. */
function openSuperCabinetSetup(spaceId) {
  if (!spaceId || typeof isSuperAdmin !== 'function' || !isSuperAdmin()) return;
  state.adminOwnerFilter = spaceId;
  if (typeof paintAdminOwnerFilters === 'function') paintAdminOwnerFilters();
  if (typeof updateAdminChrome === 'function') updateAdminChrome();
  if (typeof openCabinetSettings === 'function') openCabinetSettings('staff');
}

function wireSuperCabinetSetupButtons(root) {
  (root || document).querySelectorAll('[data-super-setup]').forEach((b) => {
    b.onclick = () => openSuperCabinetSetup(b.getAttribute('data-super-setup'));
  });
}
