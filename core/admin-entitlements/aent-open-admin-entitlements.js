/* Функции из admin-entitlements.js (openAdminEntitlements, entitlementsPersistSpace, renderAdminEntitlements, entTariffEditorHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-entitlements.js. */
function openAdminEntitlements() {
  if (!isSuperAdmin()) {
    alert('Доступно только суперадмину');
    return;
  }
  renderAdminEntitlements();
  show('admin-entitlements-screen');
}

/** №147: модули/тариф/оплата кабинета — отдельной командой только для этого кабинета (PATCH /spaces/:id),
 * а не записью всего состояния из браузера суперадмина (28.10: так в данные логиста попала чужая запись). */
function entitlementsPersistSpace(sid) {
  if (typeof persistCabinetSpaceImmediate === 'function') {
    persistCabinetSpaceImmediate(sid).then((r) => {
      if (r && !r.ok && !r.offline && typeof alert === 'function') alert(r.message || 'Не удалось сохранить на сервере');
    }).catch(() => {});
    return;
  }
  if (typeof persist === 'function') persist();
}

function renderAdminEntitlements() {
  const ent = ensurePlatformEntitlements();
  const form = $('entitlements-form');
  if (!form) return;

  const tariffs = (ent.tariffs || []).filter((t) => t && String(t.role || '') === OWNER_DRIVER_ROLE);
  const tariffEditor = entTariffEditorHtml(tariffs);

  const spaces = (state.spaces || [])
    .slice()
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru'));
  const ownerSpaces = spaces.filter((sp) => sp && sp.cabinetKind === 'owner_driver');
  const ownerTable = entOwnerTableHtml(ownerSpaces);

  if (typeof entCompactHtml === 'function') { // Евгений 18.11: вкладки и короткий список вместо бесконечной ленты
    form.innerHTML = entCompactHtml(tariffEditor, ownerTable, spaces, tariffs);
    wireEntCompact(form);
  } else form.innerHTML = entFormHtml(tariffEditor, ownerTable, entSpaceRowsHtml(spaces, tariffs));

  wireAdminEntitlementsForm(form);
}

/** Разделение 7.4, пачка 35: части renderAdminEntitlements — код перенесён без изменений. */
function entTariffEditorHtml(tariffs) {
  const tariffEditor = tariffs
    .map((t) => {
      const mods = SPACE_MODULE_IDS.map((mid) => {
        const on = (t.modules || []).includes(mid);
        const lab = SPACE_MODULE_LABELS[mid] || mid;
        return `<label style="display:block;font-size:.85rem;margin:4px 0">
          <input type="checkbox" data-ent-tariff-mod="${esc(t.id)}" data-mod="${esc(mid)}"${on ? ' checked' : ''} />
          ${esc(lab)}
        </label>`;
      }).join('');
      const price = String(t.priceLabel || 'по решению').trim() || 'по решению';
      return `<section class="card" style="margin-bottom:12px">
        <h3>${esc(t.labelRu || t.id)} <span class="meta">(${esc(t.id)})</span></h3>
        <p class="meta">Цена: ${esc(price)} · лимит ТС: <b>${esc(String(t.maxVehicles != null ? t.maxVehicles : '—'))}</b></p>
        <div style="margin-top:8px">${mods}</div>
        <button type="button" class="secondary" data-ent-save-tariff="${esc(t.id)}" style="margin-top:8px">Сохранить состав тарифа</button>
      </section>`;
    })
    .join('');
  return tariffEditor;
}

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
          ? `<span style="color:#dc2626;font-weight:600">${esc(label)}</span>`
          : esc(label);
      return `<tr>
        <td>${esc(sp.name)}</td>
        <td>${paidCell}</td>
        <td class="meta">${esc(sp.id)}</td>
      </tr>`;
    })
    .join('');
  const ownerTable =
    ownerSpaces.length
      ? `<table class="data-table" style="width:100%;margin-bottom:14px;font-size:.9rem">
        <thead><tr><th>Кабинет</th><th>Оплачено до</th><th>Space</th></tr></thead>
        <tbody>${ownerTableRows}</tbody>
      </table>`
      : '<p class="empty">Нет кабинетов частных перевозчиков</p>';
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
      const overrideChecks = SPACE_MODULE_IDS.map((mid) => {
        const lab = SPACE_MODULE_LABELS[mid] || mid;
        const eff = resolved.modules[mid] !== false;
        const raw = sp.moduleOverrides && sp.moduleOverrides[mid];
        const hasOv = raw != null;
        const checked = hasOv ? !!raw : eff;
        return `<label style="display:block;font-size:.82rem;margin:3px 0">
          <input type="checkbox" data-ent-space-ov="${esc(sp.id)}" data-mod="${esc(mid)}"${checked ? ' checked' : ''} />
          ${esc(lab)}${hasOv ? ' (изменено)' : ''}
        </label>`;
      }).join('');
      const maxV = resolved.maxVehicles != null ? resolved.maxVehicles : '—';
      const kindBadge = sp.cabinetKind === 'owner_driver' ? ' · <span class="meta">частный перевозчик</span>' : '';
      let paidBlock = '';
      if (sp.cabinetKind === 'owner_driver' && typeof ownerPaidUntilLabelForSpace === 'function') {
        const st = ownerSubscriptionStatusForSpace(sp);
        const paidLabel = ownerPaidUntilLabelForSpace(sp);
        const paidStyle = st.phase === 'expired' ? 'color:#dc2626;font-weight:600' : '';
        paidBlock = `<p style="margin:8px 0"><span class="lbl">Оплачено до:</span> <b style="${paidStyle}">${esc(paidLabel)}</b></p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
          <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="30">+30 дней</button>
          <button type="button" class="secondary" data-ent-paid-add="${esc(sp.id)}" data-days="90">+90 дней</button>
          <button type="button" class="secondary" data-ent-paid-set="${esc(sp.id)}">Указать дату</button>
          <button type="button" class="secondary" data-ent-paid-block="${esc(sp.id)}">Заблокировать</button>
        </div>`;
      }
      return `<section class="card" style="margin-bottom:10px">
        <h3>${esc(sp.name)}${kindBadge} <button type="button" class="secondary" data-super-setup="${esc(sp.id)}" style="font-size:.8rem">Настроить кабинет</button></h3>
        <p class="meta">Номер кабинета ${esc(sp.id)} · лимит машин: <b>${esc(String(maxV))}</b></p>
        ${paidBlock}
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0">
          <label class="meta">Тариф</label>
          <select id="ent-tariff-${esc(sp.id)}" style="min-width:160px">
            <option value="">— не задан (все модули) —</option>
            ${opts}
          </select>
          <button type="button" class="secondary" data-ent-save-space-tariff="${esc(sp.id)}">Тариф на фирму</button>
        </div>
        <details open><summary style="cursor:pointer;font-size:.8rem">Модули кабинета</summary>
          <p class="meta" style="margin:6px 0">Галочка — модуль включён. «(изменено)» — отличается от тарифа.</p>
          ${overrideChecks}
          <button type="button" class="secondary" data-ent-save-space-ov="${esc(sp.id)}" style="margin-top:6px">Сохранить модули</button>
        </details>
        <details style="margin-top:8px"><summary style="cursor:pointer;font-size:.8rem">Функции модуля «Документы»</summary>
          <p class="meta" style="margin:6px 0">Точечно: печать ТН отдельно от цепочки ЭТрН. Без галочки — как по умолчанию (всё включено).</p>
          ${(MODULE_FUNCTION_IDS.docs || []).map((fn) => {
            const lab = MODULE_FUNCTION_LABELS[fn] || fn;
            const cur = sp.moduleFunctions && sp.moduleFunctions.docs;
            const eff = typeof spaceFunctionEnabled === 'function' ? spaceFunctionEnabled(sp, 'docs', fn) : true;
            const hasOv = cur && cur[fn] != null;
            const checked = hasOv ? !!cur[fn] : eff;
            return `<label style="display:block;font-size:.82rem;margin:3px 0">
          <input type="checkbox" data-ent-space-docs-fn="${esc(sp.id)}" data-fn="${esc(fn)}"${checked ? ' checked' : ''} />
          ${esc(lab)}${hasOv ? ' (изменено)' : ''}
        </label>`;
          }).join('')}
          <button type="button" class="secondary" data-ent-save-space-docs-fn="${esc(sp.id)}" style="margin-top:6px">Сохранить функции «Документов»</button>
        </details>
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
