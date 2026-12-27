/* Приём документов в /a: экран «Добавить документ», недавние загрузки, черновик. */
function docIntakeEnsureStyles() {
  if (document.getElementById('doc-intake-style')) return;
  const st = document.createElement('style');
  st.id = 'doc-intake-style';
  st.textContent = `
.doc-intake-home{border:1px solid var(--border,#E4E2DD);background:var(--surface,#fff);border-radius:14px;padding:12px;margin:10px 0 14px}
.di-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.di-head h2{margin:0 0 2px;font-size:16px}
.di-head .hint{margin:0;font-size:12px;line-height:1.4;color:var(--muted,#555F70);max-width:640px}
#doc-intake-home .di-add{width:auto;min-height:42px;padding:0 16px;flex-shrink:0}
.di-status{margin:8px 0 0;font-size:12px;line-height:1.4;color:var(--muted,#555F70)}
.di-status.error{color:#B42318}
.di-recent{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.di-card{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;border:1px solid var(--border,#E4E2DD);background:var(--field,#F2F2F0);border-radius:10px;padding:9px 10px}
.di-card-main{min-width:0}
.di-card-main b{font-size:13px}
.di-card-main .hint{display:block;font-size:11px;line-height:1.4;margin-top:2px;color:var(--muted,#555F70);word-break:break-word}
.di-card-actions{display:flex;gap:6px;flex-shrink:0}
.di-card-actions button,.di-foot button,.di-kind-row button{width:auto;min-height:34px;padding:0 10px;font-size:12px}
.di-tag{display:inline-block;font-size:10px;border-radius:999px;padding:2px 7px;margin-left:4px;background:#e8eefc;color:#23408e;vertical-align:middle}
.di-tag-linked{background:#e3f5ea;color:#147a3d}
.di-tag-mail{background:#fff1dc;color:#8a5a00}
.di-tag-review,.di-tag-error{background:#fdeaea;color:#a51b1b}
.di-tag-uploaded{background:#f1f1f1;color:#555}
.di-overlay{position:fixed;inset:0;z-index:9999;background:rgba(20,24,33,.48);display:flex;align-items:center;justify-content:center;padding:16px}
.di-dialog{width:min(640px,100%);max-height:min(92vh,920px);overflow:auto;background:var(--surface,#fff);border-radius:16px;padding:16px;box-shadow:0 18px 60px rgba(0,0,0,.28);box-sizing:border-box}
.di-dialog h2{margin:0 0 4px;font-size:17px}
.di-dialog .hint{font-size:12px;color:var(--muted,#555F70);line-height:1.45}
.di-drop{border:2px dashed var(--border,#cfd3da);border-radius:14px;padding:18px 12px;text-align:center;margin:14px 0 10px;background:var(--field,#F2F2F0)}
.di-drop.di-over{border-color:#2f6feb;background:#eef4ff}
.di-drop-btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.di-drop-btns button{width:auto;min-height:48px;padding:0 18px;font-size:14px}
.di-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:10px;flex-wrap:wrap}
.di-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
.di-field{display:flex;flex-direction:column;gap:4px}
.di-field label{font-size:11px;color:var(--muted,#555F70);display:flex;justify-content:space-between;gap:6px}
.di-field input,.di-field select{width:100%;min-height:38px;box-sizing:border-box}
.di-conf{font-size:10px;border-radius:999px;padding:1px 6px;white-space:nowrap}
.di-conf-hi{background:#e3f5ea;color:#147a3d}
.di-conf-mid{background:#fff3d6;color:#9a6400}
.di-conf-low{background:#fdeaea;color:#a51b1b}
.di-wide{grid-column:1/-1}
.di-kind-row{margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.di-kind-row label{font-size:12px;color:var(--muted,#555F70)}
.di-kind-row select{min-height:38px;flex:1 1 240px}
.di-msg{margin-top:8px;font-size:12px;line-height:1.4;color:var(--muted,#555F70)}
.di-msg.error{color:#B42318}
.di-order-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
.di-order{text-align:left;display:block;width:100%;border:1px solid var(--border,#E4E2DD);background:var(--field,#F2F2F0);border-radius:9px;padding:8px 10px;min-height:44px}
.di-order b{display:block;font-size:13px}
.di-order .hint{font-size:11px}
.di-text-preview{white-space:pre-wrap;font-size:11px;line-height:1.45;max-height:150px;overflow:auto;background:var(--field,#F2F2F0);border-radius:8px;padding:8px;margin-top:8px}
@media(max-width:520px){
 .di-head{flex-direction:column}
 #doc-intake-home .di-add{width:100%;min-height:48px;font-size:15px}
 .di-card{flex-direction:column}
 .di-card-actions{width:100%}
 .di-card-actions button{flex:1;min-height:42px}
 .di-overlay{padding:0;align-items:stretch}
 .di-dialog{width:100%;max-height:100vh;border-radius:0;padding:14px 12px 24px}
 .di-drop-btns{flex-direction:column}
 .di-drop-btns button{width:100%;min-height:52px;font-size:15px}
 .di-fields{grid-template-columns:1fr}
 .di-foot button{flex:1;min-height:44px}
}`;
  document.head.appendChild(st);
}
