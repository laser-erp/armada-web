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
      const onCount = (t.modules || []).length;
      const mods = SPACE_MODULE_IDS.map((mid) => {
        const on = (t.modules || []).includes(mid);
        const lab = SPACE_MODULE_LABELS[mid] || mid;
        return `<label class="ent-check"><input type="checkbox" data-ent-tariff-mod="${esc(t.id)}" data-mod="${esc(mid)}"${on ? ' checked' : ''} /><span>${esc(lab)}</span></label>`;
      }).join('');
      const price = String(t.priceLabel || 'по решению').trim() || 'по решению';
      return `<section class="card ent-tariff-card">
        <div class="ent-tariff-head">
          <div>
            <h3 class="ent-card-title">${esc(t.labelRu || t.id)} <span class="meta">(${esc(t.id)})</span></h3>
            <p class="meta">Цена: <b>${esc(price)}</b> · лимит ТС: <b>${esc(String(t.maxVehicles != null ? t.maxVehicles : '—'))}</b> · модулей: ${onCount} из ${SPACE_MODULE_IDS.length}</p>
          </div>
        </div>
        <div class="ent-checks">${mods}</div>
        <button type="button" class="secondary" data-ent-save-tariff="${esc(t.id)}">Сохранить состав тарифа</button>
      </section>`;
    })
    .join('');
  return tariffEditor;
}

function entOwnerPhaseChip(st) {
  const phase = st && st.phase;
  if (phase === 'active') return '<span class="chip green">активен</span>';
  if (phase === 'grace') return '<span class="chip amber">льготный период</span>';
  if (phase === 'expired') return '<span class="chip red">просрочен</span>';
  return '<span class="chip">пилот</span>';
}

/* Таблицы/форма прав вынесены в aent-entitlements-tables.js (разделение >200 строк). */
