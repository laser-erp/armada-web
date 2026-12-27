/* Подпись в черновике о втором проходе DeepSeek (исправления/пропуск/ошибка). */
function docIntakeFlashNote(item) {
  const fl = item && item.flash;
  if (!fl) return '';
  if (fl.verdict === 'fix' && Array.isArray(fl.changed) && fl.changed.length) {
    const labels = fl.changed.map((k) => (k === 'kind' ? 'вид документа' : ((docIntakeState.fieldLabels || {})[k] || k)));
    const reasons = Array.isArray(fl.reasons) && fl.reasons.length ? ' ' + fl.reasons.slice(0, 2).join('; ').slice(0, 200) : '';
    return 'DeepSeek исправил: ' + labels.join(', ') + '.' + reasons;
  }
  if (fl.verdict === 'skipped' && fl.reason === 'no_key') return 'DeepSeek-проверка пропущена: нет DEEPSEEK_API_KEY.';
  if (fl.verdict === 'skipped' && fl.reason === 'unsupported_kind') return 'DeepSeek-проверка: этот вид документа не проверяется.';
  if (fl.verdict === 'error') return 'DeepSeek-проверка не ответила — оставлены поля бота.';
  return '';
}
