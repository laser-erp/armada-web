/* Функции из admin-entitlements.js (wireAdminEntitlementsForm) — перенесено без изменений, фаза 7.4. Грузится ДО admin-entitlements.js. */

function wireAdminEntitlementsForm(form) {
  const back = $('entitlements-back');
  if (back) back.onclick = () => {
    show('admin');
    renderAdmin();
  };

  const createBtn = $('ent-new-owner-submit');
  if (createBtn) {
    createBtn.onclick = () => {
      const errEl = $('ent-new-owner-error');
      const setErr = (m) => {
        if (errEl) errEl.textContent = m || '';
      };
      setErr('');
      if (typeof createOwnerDriverCabinet !== 'function') {
        setErr('Функция создания недоступна');
        return;
      }
      const res = createOwnerDriverCabinet({
        name: ($('ent-new-owner-name') || {}).value,
        phone: ($('ent-new-owner-phone') || {}).value,
        pin: ($('ent-new-owner-pin') || {}).value,
        firmName: ($('ent-new-owner-firm') || {}).value,
        inn: ($('ent-new-owner-inn') || {}).value,
        plate: ($('ent-new-owner-plate') || {}).value,
      });
      if (!res || !res.ok) {
        setErr('Заполните ФИО, телефон, PIN и госномер');
        return;
      }
      if (typeof persist === 'function') persist();
      setErr(`Готово: ${res.driver.name}, вход /o/ · ${formatPhone(res.driver.phone)}`);
      renderAdminEntitlements();
    };
  }

  if (typeof wireSuperNewOrgForm === 'function') wireSuperNewOrgForm();
  if (typeof wireSuperCabinetSetupButtons === 'function') wireSuperCabinetSetupButtons(form);
  form.querySelectorAll('[data-ent-save-tariff]').forEach((btn) => {
    btn.onclick = () => {
      const tid = btn.dataset.entSaveTariff;
      const t = platformTariffById(tid);
      if (!t) return;
      const mods = [];
      form.querySelectorAll(`[data-ent-tariff-mod="${tid}"]`).forEach((inp) => {
        if (inp.checked) mods.push(inp.dataset.mod);
      });
      t.modules = mods;
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-tariff');
      persist();
      renderAdminEntitlements();
    };
  });

  form.querySelectorAll('[data-ent-save-space-tariff]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entSaveSpaceTariff;
      const sp = findSpaceById(sid);
      if (!sp) return;
      const sel = $('ent-tariff-' + sid);
      const val = sel ? String(sel.value || '').trim() : '';
      if (val) sp.productTariffId = val;
      else delete sp.productTariffId;
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-space-tariff');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });

  form.querySelectorAll('[data-ent-paid-add]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entPaidAdd;
      const days = Number(btn.dataset.days) || 0;
      const sp = findSpaceById(sid);
      if (!sp || typeof extendOwnerPaidUntilOnSpace !== 'function') return;
      extendOwnerPaidUntilOnSpace(sp, days);
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-owner-paid');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });
  form.querySelectorAll('[data-ent-paid-set]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entPaidSet;
      const sp = findSpaceById(sid);
      if (!sp) return;
      const cur =
        typeof ownerPaidUntilIsoFromSpace === 'function' ? ownerPaidUntilIsoFromSpace(sp) : '';
      const hint = cur && cur.slice(0, 10) ? cur.slice(0, 10) : '';
      const raw = window.prompt('Оплачено до (ГГГГ-ММ-ДД)', hint);
      if (!raw) return;
      if (typeof setOwnerPaidUntilOnSpace === 'function') setOwnerPaidUntilOnSpace(sp, raw.trim());
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-owner-paid-set');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });
  form.querySelectorAll('[data-ent-paid-block]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entPaidBlock;
      const sp = findSpaceById(sid);
      if (!sp || typeof blockOwnerSubscriptionOnSpace !== 'function') return;
      if (!window.confirm('Заблокировать запись для этого кабинета (подписка в прошлом)?')) return;
      blockOwnerSubscriptionOnSpace(sp);
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-owner-paid-block');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });

  form.querySelectorAll('[data-ent-save-space-docs-fn]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entSaveSpaceDocsFn;
      const sp = findSpaceById(sid);
      if (!sp) return;
      const docs = {};
      let any = false;
      form.querySelectorAll(`[data-ent-space-docs-fn="${sid}"]`).forEach((inp) => {
        const fn = inp.dataset.fn;
        const want = !!inp.checked;
        const defOn = typeof spaceFunctionEnabled === 'function'
          ? spaceFunctionEnabled(Object.assign({}, sp, { moduleFunctions: undefined }), 'docs', fn)
          : true;
        if (want !== defOn) {
          docs[fn] = want;
          any = true;
        }
      });
      if (any) {
        sp.moduleFunctions = sp.moduleFunctions && typeof sp.moduleFunctions === 'object' ? sp.moduleFunctions : {};
        sp.moduleFunctions.docs = docs;
      } else if (sp.moduleFunctions && sp.moduleFunctions.docs) {
        delete sp.moduleFunctions.docs;
        if (!Object.keys(sp.moduleFunctions).length) delete sp.moduleFunctions;
      }
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-space-docs-fn');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });

  form.querySelectorAll('[data-ent-save-space-ov]').forEach((btn) => {
    btn.onclick = () => {
      const sid = btn.dataset.entSaveSpaceOv;
      const sp = findSpaceById(sid);
      if (!sp) return;
      const base = resolveSpaceModules(Object.assign({}, sp, { moduleOverrides: undefined }));
      const ov = {};
      let any = false;
      form.querySelectorAll(`[data-ent-space-ov="${sid}"]`).forEach((inp) => {
        const mid = inp.dataset.mod;
        const want = !!inp.checked;
        const fromTariff = base[mid] !== false;
        if (want !== fromTariff) {
          ov[mid] = want;
          any = true;
        }
      });
      if (any) sp.moduleOverrides = ov;
      else delete sp.moduleOverrides;
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('entitlements-space-ov');
      entitlementsPersistSpace(sid);
      renderAdminEntitlements();
    };
  });
}
