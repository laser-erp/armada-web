/* Функции из admin-docs.js (wireAdminDocsPanel, renderAdminDocsBody, renderAdminDocuments, openAdminDocuments …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-docs.js. */

function wireAdminDocsPanel() {
  document.querySelectorAll('#adm-docs-tabs [data-adm-docs-tab]').forEach(b => {
    b.onclick = () => {
      adminDocsTab = b.dataset.admDocsTab;
      paintAdminDocsTabs();
      renderAdminDocsBody();
    };
  });
  const role = $('adm-docs-role');
  if (role) role.onchange = () => { adminDocsRoleFilter = role.value; renderAdminDocsBody(); };
  const firm = $('adm-docs-firm');
  if (firm) firm.onchange = () => { adminDocsFirmFilter = firm.value; renderAdminDocsBody(); };
  const search = $('adm-docs-search');
  if (search) {
    search.oninput = () => {
      adminDocsSearch = search.value.trim();
      clearTimeout(wireAdminDocsPanel._searchT);
      wireAdminDocsPanel._searchT = setTimeout(renderAdminDocsBody, 220);
    };
  }
  const blank = $('adm-letter-blank');
  if (blank) blank.onclick = () => openAdminLetterBlank();
  document.querySelectorAll('.adm-op-letter-edit').forEach(btn => {
    btn.onclick = () => {
      adminDocsTab = 'constructor';
      adminDocsConstructorTpl = btn.dataset.opLetter || 'etrnKontur';
      paintAdminDocsTabs();
      renderAdminDocsBody();
    };
  });
  document.querySelectorAll('.adm-op-letter-print').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.opLetter;
      if (id && typeof openOperatorLetterPrint === 'function') {
        openOperatorLetterPrint(id);
        renderAdminDocsBody();
      }
    };
  });
  document.querySelectorAll('.adm-sign-letter-edit').forEach(btn => {
    btn.onclick = () => {
      adminDocsTab = 'constructor';
      adminDocsConstructorTpl = btn.dataset.signLetter || 'signCarrier';
      paintAdminDocsTabs();
      renderAdminDocsBody();
    };
  });
  document.querySelectorAll('.adm-sign-letter-print').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.signLetter;
      const sid = adminDocsSpaceId();
      if (id && sid && typeof openSignOperatorLetterPrint === 'function') {
        openSignOperatorLetterPrint(sid, id);
      }
    };
  });
  document.querySelectorAll('.adm-op-letter-pdf').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.opLetter;
      if (id && typeof openOperatorLetterSignedPdf === 'function') {
        openOperatorLetterSignedPdf(id);
        renderAdminDocsBody();
      }
    };
  });
  document.querySelectorAll('.adm-doc-open').forEach(btn => {
    btn.onclick = () => {
      if (typeof openAdminOrderDocument === 'function') {
        openAdminOrderDocument(btn.dataset.orderId, btn.dataset.docKind);
      }
    };
  });
  document.querySelectorAll('.adm-doc-pack').forEach(btn => {
    btn.onclick = () => {
      if (typeof downloadAllAdminOrderDocs === 'function') downloadAllAdminOrderDocs(btn.dataset.orderId);
    };
  });
  document.querySelectorAll('[data-waybill-print]').forEach(btn => {
    btn.onclick = () => {
      const s = (state.shifts || []).find(x => x.id === btn.dataset.waybillPrint);
      if (s && typeof openWaybillPrint === 'function') openWaybillPrint(s);
    };
  });
  if (typeof wireAdminJournalsPanel === 'function') wireAdminJournalsPanel();
}

function renderAdminDocsBody() {
  const legal = $('adm-docs-panel-legal');
  const buh = $('adm-docs-panel-buh');
  const letters = $('adm-docs-panel-letters');
  const ctor = $('adm-docs-panel-constructor');
  if (legal) legal.innerHTML = adminDocsLegalPanelHtml();
  if (buh) buh.innerHTML = adminDocsBuhPanelHtml();
  if (letters) letters.innerHTML = adminDocsLettersPanelHtml();
  if (ctor) ctor.innerHTML = adminDocsConstructorPanelHtml();
  wireAdminDocsPanel();
  if (adminDocsTab === 'constructor') wireAdminDocsConstructor();
  // Платёжный календарь (task-42): блок «Счета и акты из бота (Точка)» в «Бух.доках» (API /payments/calendar/documents).
  if (adminDocsTab === 'buh' && typeof paycalDocsExternalBlock === 'function') paycalDocsExternalBlock();
  // Клиентский аванс (предоплата) — сводка остатка в «Бух.доках».
  if (adminDocsTab === 'buh' && typeof adminDocsAdvanceSummary === 'function') adminDocsAdvanceSummary();
  // «Требует действия» (вариант A, правая панель).
  if (adminDocsTab === 'buh' && typeof adminDocsActionsSummary === 'function') adminDocsActionsSummary();
}

function renderAdminDocuments() {
  paintAdminDocsTabs();
  renderAdminDocsBody();
  const back = $('docs-back');
  if (back) back.onclick = () => { show('admin'); renderAdmin(); };
}

function openAdminDocuments() {
  if (!currentAdmin) {
    alert('Войдите в админку');
    return;
  }
  adminDocsFirmFilter = adminDocsDefaultFirmFilter();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b => {
    b.classList.toggle('on', b.dataset.nav === 'documents');
  });
  renderAdminDocuments();
  show('admin-docs-screen');
}

function setAdminDocumentsTab(tab) {
  const allowed = { legal: 1, buh: 1, letters: 1, constructor: 1 };
  if (!allowed[tab]) return;
  adminDocsTab = tab;
  paintAdminDocsTabs();
  renderAdminDocsBody();
}
