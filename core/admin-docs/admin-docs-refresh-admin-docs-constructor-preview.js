/* Функции из admin-docs.js (refreshAdminDocsConstructorPreview, wireAdminDocsConstructor, paintAdminDocsTabs) — перенесено без изменений, фаза 7.4. Грузится ДО admin-docs.js. */

function refreshAdminDocsConstructorPreview() {
  const sid = adminDocsSpaceId();
  const editor = $('adm-tpl-editor');
  const box = $('adm-tpl-preview');
  if (!editor || !box) return;
  const tplId = adminDocsConstructorTpl || 'application';
  if (tplId === 'contract') {
    let c = adminDocsContractId ? ((state.contracts || []).find(x => x && x.id === adminDocsContractId) || null) : null;
    if (!c && typeof contractTemplateSampleContract === 'function') c = contractTemplateSampleContract(sid);
    if (c && typeof renderContractTemplateHtml === 'function') {
      box.innerHTML = renderContractTemplateHtml(c, { body: editor.value, spaceId: sid });
    }
    return;
  }
  const isOp = adminDocsConstructorIsOpLetter(tplId);
  if (!sid && !isOp) return;
  let order = null;
  if (!isOp) {
    const sel = $('adm-tpl-order');
    if (sel && sel.value) order = (state.orders || []).find(o => o.id === sel.value) || null;
    else if (sid && typeof docTemplateSampleOrder === 'function') order = docTemplateSampleOrder(sid);
  }
  if (typeof renderDocTemplatePreviewHtml === 'function') {
    box.innerHTML = renderDocTemplatePreviewHtml(tplId, editor.value, order, sid);
  }
}

function wireAdminDocsConstructor() {
  document.querySelectorAll('[data-adm-tpl-id]').forEach(b => {
    b.onclick = () => {
      adminDocsConstructorTpl = b.dataset.admTplId;
      renderAdminDocsBody();
    };
  });
  document.querySelectorAll('[data-adm-goto-constructor]').forEach(b => {
    b.onclick = () => {
      adminDocsTab = 'constructor';
      if (b.dataset.admGotoConstructor) adminDocsConstructorTpl = b.dataset.admGotoConstructor;
      paintAdminDocsTabs();
      renderAdminDocsBody();
    };
  });
  document.querySelectorAll('[data-adm-tpl-var]').forEach(b => {
    b.onclick = () => {
      const ta = $('adm-tpl-editor');
      if (!ta || ta.readOnly) return;
      const key = b.dataset.admTplVar || '';
      const start = ta.selectionStart != null ? ta.selectionStart : ta.value.length;
      const end = ta.selectionEnd != null ? ta.selectionEnd : start;
      ta.value = ta.value.slice(0, start) + key + ta.value.slice(end);
      ta.focus();
      refreshAdminDocsConstructorPreview();
    };
  });
  const editor = $('adm-tpl-editor');
  if (editor && !editor.readOnly) {
    editor.oninput = () => {
      clearTimeout(wireAdminDocsConstructor._pv);
      wireAdminDocsConstructor._pv = setTimeout(refreshAdminDocsConstructorPreview, 120);
    };
  }
  const orderSel = $('adm-tpl-order');
  if (orderSel) {
    orderSel.onchange = () => {
      adminDocsConstructorOrderId = orderSel.value || '';
      refreshAdminDocsConstructorPreview();
    };
  }
  const contractSel = $('adm-tpl-contract');
  if (contractSel) {
    contractSel.onchange = () => {
      adminDocsContractId = contractSel.value || '';
      refreshAdminDocsConstructorPreview();
    };
  }
  const save = $('adm-tpl-save');
  if (save) {
    save.onclick = () => {
      const tplId = adminDocsConstructorTpl || 'application';
      if (!adminDocsConstructorCanEdit(tplId)) return;
      const sid = adminDocsSpaceId();
      const ta = $('adm-tpl-editor');
      if (typeof setDocTemplateBody === 'function') {
        setDocTemplateBody(sid, tplId, ta ? ta.value : '');
      }
      if (typeof persist === 'function') persist();
      save.textContent = 'Сохранено';
      setTimeout(() => { save.textContent = 'Сохранить'; }, 1500);
    };
  }
  const reset = $('adm-tpl-reset');
  if (reset) {
    reset.onclick = async () => {
      const tplId = adminDocsConstructorTpl || 'application';
      if (!adminDocsConstructorCanEdit(tplId)) return;
      if (!(await armadaAsk('Вернуть текст шаблона по умолчанию?'))) return;
      const sid = adminDocsSpaceId();
      if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(tplId)) {
        if (state.docTemplates && state.docTemplates.platform) delete state.docTemplates.platform[tplId];
      } else if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId)) {
        if (state.docTemplates && state.docTemplates.spaces && state.docTemplates.spaces[sid]) {
          delete state.docTemplates.spaces[sid][tplId];
        }
      } else if (state.docTemplates && state.docTemplates.spaces && state.docTemplates.spaces[sid]) {
        delete state.docTemplates.spaces[sid][tplId];
      }
      if (typeof bumpDataEpoch === 'function') bumpDataEpoch('doc-template-reset');
      if (typeof persist === 'function') persist();
      renderAdminDocsBody();
    };
  }
  const printBtn = $('adm-tpl-print');
  if (printBtn) {
    printBtn.onclick = () => {
      const tplId = adminDocsConstructorTpl || 'application';
      if (tplId === 'contract') {
        const sid = adminDocsSpaceId();
        const ta = $('adm-tpl-editor');
        const body = ta ? ta.value : '';
        let c = adminDocsContractId ? ((state.contracts || []).find(x => x && x.id === adminDocsContractId) || null) : null;
        if (!c && typeof contractTemplateSampleContract === 'function') c = contractTemplateSampleContract(sid);
        if (c && typeof renderContractTemplateHtml === 'function' && typeof openPrintHtml === 'function') {
          openPrintHtml(typeof contractTemplatePrintTitle === 'function' ? contractTemplatePrintTitle(c) : 'Договор по шаблону', renderContractTemplateHtml(c, { body, spaceId: sid }));
        }
        return;
      }
      if (typeof isSignOperatorLetterId === 'function' && isSignOperatorLetterId(tplId)) {
        const sid = adminDocsSpaceId();
        const ta = $('adm-tpl-editor');
        const body = ta ? ta.value : '';
        if (sid && typeof openSignOperatorLetterPrint === 'function') {
          openSignOperatorLetterPrint(sid, tplId, body);
        }
        return;
      }
      if (typeof isOperatorLetterId === 'function' && isOperatorLetterId(tplId)) {
        if (typeof ensureOperatorLetterOutNo === 'function') ensureOperatorLetterOutNo(tplId);
        const ta = $('adm-tpl-editor');
        const body = ta ? ta.value : (typeof getOperatorLetterBody === 'function' ? getOperatorLetterBody(tplId) : '');
        if (typeof openOperatorLetterPrintDocument === 'function') {
          const meta = typeof operatorLetterMeta === 'function' ? operatorLetterMeta(tplId) : null;
          openOperatorLetterPrintDocument(tplId, body, { assign: true });
        }
        renderAdminDocsBody();
        return;
      }
      const sid = adminDocsSpaceId();
      const ta = $('adm-tpl-editor');
      const body = ta ? ta.value : '';
      let order = null;
      const sel = $('adm-tpl-order');
      if (sel && sel.value) order = (state.orders || []).find(o => o.id === sel.value) || null;
      if (typeof openPrintHtml === 'function' && typeof renderDocTemplatePreviewHtml === 'function') {
        openPrintHtml(
          (DOC_TEMPLATE_CATALOG.find(t => t.id === adminDocsConstructorTpl) || {}).title || 'Документ',
          renderDocTemplatePreviewHtml(adminDocsConstructorTpl, body, order, sid)
        );
      }
    };
  }
}

function paintAdminDocsTabs() {
  const tabs = $('adm-docs-tabs');
  if (!tabs) return;
  tabs.querySelectorAll('[data-adm-docs-tab]').forEach(b => {
    b.classList.toggle('on', b.dataset.admDocsTab === adminDocsTab);
  });
  ['legal', 'buh', 'letters', 'constructor'].forEach(id => {
    const panel = $('adm-docs-panel-' + id);
    if (panel) panel.classList.toggle('on', id === adminDocsTab);
  });
}
