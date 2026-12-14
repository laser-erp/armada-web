/* Функции из operator-letters.js (isOperatorLetterId, operatorLetterMeta, operatorLetterPlatformRoot, operatorOutgoingRegistry …) — перенесено без изменений, фаза 7.4. Грузится ДО operator-letters.js. */

function isOperatorLetterId(templateId) {
  return OPERATOR_LETTER_CATALOG.some(t => t.id === templateId);
}

function operatorLetterMeta(templateId) {
  return OPERATOR_LETTER_CATALOG.find(t => t.id === templateId) || null;
}

function operatorLetterPlatformRoot() {
  if (typeof docTemplatesRoot === 'function') docTemplatesRoot();
  if (!state.docTemplates.platform || typeof state.docTemplates.platform !== 'object') {
    state.docTemplates.platform = {};
  }
  return state.docTemplates.platform;
}

function operatorOutgoingRegistry() {
  operatorLetterPlatformRoot();
  const root = state.docTemplates.platform;
  if (!root._outgoing || typeof root._outgoing !== 'object') {
    root._outgoing = { nextSeq: 1, byId: {} };
  }
  if (!root._outgoing.byId || typeof root._outgoing.byId !== 'object') root._outgoing.byId = {};
  if (!Number.isFinite(Number(root._outgoing.nextSeq)) || Number(root._outgoing.nextSeq) < 1) {
    root._outgoing.nextSeq = 1;
  }
  return root._outgoing;
}

function operatorLetterOutDateRu(iso) {
  const months = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  let day;
  let monthIdx;
  let year;
  try {
    const parts = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(d);
    day = parts.find(p => p.type === 'day').value;
    monthIdx = Number(parts.find(p => p.type === 'month').value) - 1;
    year = parts.find(p => p.type === 'year').value;
  } catch (_e) {
    day = String(d.getDate());
    monthIdx = d.getMonth();
    year = String(d.getFullYear());
  }
  return `«${day}» ${months[monthIdx]} ${year} г.`;
}

function operatorLetterOutRecord(templateId) {
  const reg = operatorOutgoingRegistry();
  const rec = reg.byId[templateId];
  if (!rec || rec.seq == null) return null;
  return rec;
}

function peekOperatorLetterOutNo(templateId) {
  const reg = operatorOutgoingRegistry();
  const rec = reg.byId[templateId];
  if (rec && rec.seq != null) {
    return { seq: rec.seq, date: rec.date || rec.issuedAt, assigned: true };
  }
  let seq = reg.nextSeq;
  for (const t of OPERATOR_LETTER_CATALOG) {
    if (t.id === templateId) break;
    const prev = reg.byId[t.id];
    if (!prev || prev.seq == null) seq += 1;
  }
  return { seq, date: new Date().toISOString(), assigned: false };
}

function ensureOperatorLetterOutNo(templateId) {
  if (!templateId) return null;
  const reg = operatorOutgoingRegistry();
  const existing = reg.byId[templateId];
  if (existing && existing.seq != null) return existing;
  const seq = reg.nextSeq;
  const issued = {
    seq,
    date: new Date().toISOString(),
    issuedAt: new Date().toISOString()
  };
  reg.byId[templateId] = issued;
  reg.nextSeq = seq + 1;
  if (typeof bumpDataEpoch === 'function') bumpDataEpoch('operator-letter-outno');
  if (typeof persist === 'function') persist();
  return issued;
}

function operatorLetterOutNoText(templateId) {
  const peek = peekOperatorLetterOutNo(templateId);
  return peek.seq != null ? String(peek.seq) : '—';
}
