/* Функции admin-entitlements (entOwnerTableHtml, entSpaceRowsHtml, entFormHtml) — перенесено без изменений (разделение >200 строк). */
function entOwnerTableHtml(ownerSpaces) {
  const ownerTableRows = ownerSpaces
    .map((sp) => {
      const iso =
        typeof ownerPaidUntilIsoFromSpace === 'function' ? ownerPaidUntilIsoFromSpace(sp) : null;
      const st =
        typeof ownerSubscriptionStatusForSpace === 'function'
          ? ownerSubscriptionStatusForSpace(sp)
          : { phase: 'none' };
      const label =
        typeof ownerPaidUntilLabelForSpace === 'function'
          ? ownerPaidUntilLabelForSpace(sp)
          : '—';
      const paidCell =
        st.phase === 'expired'
          ? `<span class="sup-danger">${esc(label)}</span>`
          : esc(label);
      return `<tr>
        <td><b>${esc(sp.name)}</b><div class="meta">частный перевозчик · Space ${esc(sp.id)}</div></td>
        <td>${paidCell}</td>
        <td>${entOwnerPhaseChip(st)}</td>
        <td>
          <div class="ent-paid-actions">
            <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="30">+30 дней</button>
            <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="90">+90 дней</button>
            <button type="button" class="secondary" data-ent-paid-set="${esc(sp.id)}">Указать дату</button>
            <button type="button" class="secondary danger-text" data-ent-paid-block="${esc(sp.id)}">Заблокировать</button>
          </div>
        </td>
      </tr>`;
    })
    .join('');
  const ownerTable =
    ownerSpaces.length
      ? `<div class="sup-table-wrap"><table class="data-table sup-table sup-owner-table">
        <thead><tr><th>Кабинет</th><th>Оплачено до</th><th>Статус</th><th>Действия</th></tr></thead>
        <tbody>${ownerTableRows}</tbody>
      </table></div>`
      : '<div class="empty-box"><b>Нет кабинетов частных перевозчиков</b><span>Создайте частного перевозчика во вкладке «Создать» — он появится здесь.</span></div>';
  return ownerTable;
}

function entSpaceRowsHtml(spaces, tariffs) {
  const spaceRows = spaces
    .map((sp) => {
      const cur = spaceProductTariffIdFromSpace(sp) || '';
      const opts = tariffs
        .map((t) => {
          const sel = cur === t.id ? ' selected' : '';
          return `<option value="${esc(t.id)}"${sel}>${esc(t.labelRu || t.id)}</option>`;
        })
        .join('');
      const resolved = resolveEntitlements(OWNER_DRIVER_ROLE, sp);
      let onCount = 0;
      const overrideChecks = SPACE_MODULE_IDS.map((mid) => {
        const lab = SPACE_MODULE_LABELS[mid] || mid;
        const eff = resolved.modules[mid] !== false;
        const raw = sp.moduleOverrides && sp.moduleOverrides[mid];
        const hasOv = raw != null;
        const checked = hasOv ? !!raw : eff;
        if (checked) onCount += 1;
        return `<label class="ent-check${hasOv ? ' is-ov' : ''}">
          <input type="checkbox" data-ent-space-ov="${esc(sp.id)}" data-mod="${esc(mid)}"${checked ? ' checked' : ''} />
          <span>${esc(lab)}${hasOv ? ' <em>(изменено)</em>' : ''}</span>
        </label>`;
      }).join('');
      const maxV = resolved.maxVehicles != null ? resolved.maxVehicles : '—';
      const isOwner = sp.cabinetKind === 'owner_driver';
      const kindChip = `<span class="chip sup-kind ${isOwner ? 'is-owner' : 'is-tk'}">${isOwner ? 'частный перевозчик' : 'ТК'}</span>`;
      let paidBlock = '';
      if (isOwner && typeof ownerPaidUntilLabelForSpace === 'function') {
        const st = ownerSubscriptionStatusForSpace(sp);
        const paidLabel = ownerPaidUntilLabelForSpace(sp);
        paidBlock = `<div class="ent-paid-box">
          <div class="ent-paid-info"><span class="ent-k">Оплачено до</span><b class="${st.phase === 'expired' ? 'sup-danger' : ''}">${esc(paidLabel)}</b> ${entOwnerPhaseChip(st)}</div>
          <div class="ent-paid-actions">
            <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="30">+30 дней</button>
            <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="90">+90 дней</button>
            <button type="button" class="secondary" data-ent-paid-set="${esc(sp.id)}">Указать дату</button>
            <button type="button" class="secondary danger-text" data-ent-paid-block="${esc(sp.id)}">Заблокировать</button>
          </div>
        </div>`;
      }
      return `<section class="card ent-card">
        <div class="ent-card-head">
          <div class="ent-card-head-l">
            <h3 class="ent-card-title">${esc(sp.name)} ${kindChip}</h3>
            <p class="meta">Номер кабинета <b>${esc(sp.id)}</b> · лимит машин: <b>${esc(String(maxV))}</b>${cur ? ` · тариф: <b>${esc((tariffs.find((t) => t.id === cur) || {}).labelRu || cur)}</b>` : ''}</p>
          </div>
          <div class="ent-card-actions">
            <button type="button" class="primary" data-sup-enter="${esc(sp.id)}">${isOwner ? 'Войти в /o/' : 'Войти в кабинет'}</button>
            <button type="button" class="secondary" data-super-setup="${esc(sp.id)}">Настроить</button>
          </div>
        </div>
        ${paidBlock}
        <div class="ent-tariff-row">
          <label class="ent-tariff-field" for="ent-tariff-${esc(sp.id)}"><span>Тариф на фирму</span>
            <select id="ent-tariff-${esc(sp.id)}">
              <option value="">— не задан (все модули) —</option>
              ${opts}
            </select>
          </label>
          <button type="button" class="secondary" data-ent-save-space-tariff="${esc(sp.id)}">Применить тариф</button>
        </div>
        <div class="ent-sec-line"><span class="ent-mini-cap">Модули кабинета</span><span class="ent-line"></span><span class="chip">${onCount} из ${SPACE_MODULE_IDS.length}</span></div>
        <p class="ent-mods-hint">Галочка — модуль включён. «(изменено)» — отличается от тарифа.</p>
        <div class="ent-checks ent-checks--mods">${overrideChecks}</div>
        <div class="ent-card-foot">
          <button type="button" class="secondary" data-ent-save-space-ov="${esc(sp.id)}">Сохранить модули</button>
          <details class="ent-docs-fold"><summary>Функции модуля «Документы»</summary>
            <p class="ent-mods-hint">Точечно: печать ТН отдельно от цепочки ЭТрН. Без галочки — как по умолчанию (всё включено).</p>
            <div class="ent-checks">${(MODULE_FUNCTION_IDS.docs || []).map((fn) => {
              const lab = MODULE_FUNCTION_LABELS[fn] || fn;
              const curFns = sp.moduleFunctions && sp.moduleFunctions.docs;
              const eff = typeof spaceFunctionEnabled === 'function' ? spaceFunctionEnabled(sp, 'docs', fn) : true;
              const hasOv = curFns && curFns[fn] != null;
              const checked = hasOv ? !!curFns[fn] : eff;
              return `<label class="ent-check${hasOv ? ' is-ov' : ''}">
                <input type="checkbox" data-ent-space-docs-fn="${esc(sp.id)}" data-fn="${esc(fn)}"${checked ? ' checked' : ''} />
                <span>${esc(lab)}${hasOv ? ' <em>(изменено)</em>' : ''}</span>
              </label>`;
            }).join('')}</div>
            <button type="button" class="secondary" data-ent-save-space-docs-fn="${esc(sp.id)}">Сохранить функции «Документов»</button>
          </details>
        </div>
      </section>`;
    })
    .join('');
  return spaceRows;
}

function entFormHtml(tariffEditor, ownerTable, spaceRows) {
  return `${typeof superNewOrgFormHtml === 'function' ? superNewOrgFormHtml() : ''}<p class="cat-panel-hint">Продуктовые модули кабинета частного перевозчика. Это <b>не</b> SaaS-тарифы из раздела «Тарифы и оплата». Лимиты ТС и модули проверяются на API для кабинетов <code>cabinetKind=owner_driver</code>.</p>
    ${entOwnerCreateHtml()}
    <h2 class="owner-driver-h2">Шаблоны тарифов (роль частный перевозчик)</h2>
    ${tariffEditor || '<p class="empty">Нет тарифов в каталоге</p>'}
    <h2 class="owner-driver-h2" style="margin-top:16px">Кабинеты частных перевозчиков — оплата</h2>
    ${ownerTable}
    <h2 class="owner-driver-h2" style="margin-top:16px">Кабинеты</h2>
    ${spaceRows || '<p class="empty">Нет кабинетов</p>'}`;
}
