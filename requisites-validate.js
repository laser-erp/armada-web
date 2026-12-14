/* АРМАДА — проверки форматов реквизитов (ИНН ИП, ОГРН/ОГРНИП, СНИЛС, БИК, р/с, к/с, e-mail). Зеркало armada-api/src/portal/customer-requisites.mjs; №169. */
function reqDigits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }

/** ИНН: 10 (юрлицо) или 12 (ИП) цифр с контрольными цифрами. */
function reqInnOk(inn) {
  const s = reqDigits(inn);
  const chk = (len, w) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(s[i]) * w[i];
    return (sum % 11) % 10;
  };
  if (s.length === 10) return chk(9, [2, 4, 10, 3, 5, 9, 4, 6, 8]) === Number(s[9]);
  if (s.length === 12) {
    return chk(10, [7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === Number(s[10])
      && chk(11, [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === Number(s[11]);
  }
  return false;
}

/** ОГРН (13) / ОГРНИП (15) — контрольная цифра. */
function reqOgrnOk(ogrn) {
  const s = reqDigits(ogrn);
  if (s.length === 13) return Number((BigInt(s.slice(0, 12)) % 11n) % 10n) === Number(s[12]);
  if (s.length === 15) return Number((BigInt(s.slice(0, 14)) % 13n) % 10n) === Number(s[14]);
  return false;
}

/** СНИЛС: 11 цифр; контрольное число — по первым девяти (для номеров > 001-001-998). */
function reqSnilsOk(snils) {
  const s = reqDigits(snils);
  if (s.length !== 11) return false;
  if (Number(s.slice(0, 9)) <= 1001998) return true;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(s[i]) * (9 - i);
  let ctrl = sum;
  if (ctrl > 101) ctrl %= 101;
  if (ctrl === 100 || ctrl === 101) ctrl = 0;
  return ctrl === Number(s.slice(9));
}

function reqSnilsFormat(snils) {
  const s = reqDigits(snils);
  return s.length === 11 ? s.slice(0, 3) + '-' + s.slice(3, 6) + '-' + s.slice(6, 9) + ' ' + s.slice(9) : String(snils || '').trim();
}

function reqAccountKeyOk(key3, account20) {
  const s = key3 + account20;
  if (!/^\d{23}$/.test(s)) return false;
  const w = [7, 1, 3];
  let sum = 0;
  for (let i = 0; i < 23; i++) sum += (Number(s[i]) * w[i % 3]) % 10;
  return sum % 10 === 0;
}

function reqBikOk(bik) { return /^04\d{7}$/.test(reqDigits(bik)); }

function reqCheckingAccountOk(bik, account) {
  const b = reqDigits(bik); const a = reqDigits(account);
  return b.length === 9 && a.length === 20 && reqAccountKeyOk(b.slice(-3), a);
}

function reqCorrAccountOk(bik, corr) {
  const b = reqDigits(bik); const c = reqDigits(corr);
  return b.length === 9 && c.length === 20 && c.startsWith('301') && reqAccountKeyOk('0' + b.slice(4, 6), c);
}

function reqEmailOk(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim()); }

/**
 * Проверка формы реквизитов частника. Пустое поле допустимо; заполненное — должно быть верным.
 * in: { director, inn, ogrn, address, postalAddress, phone, email, bankName, bik, account, corr,
 *       licenseNo, licenseIssuedAt, snils }; now — ISO-дата «сегодня» для проверки даты ВУ.
 * Возвращает { ok, errors:{поле:текст} }.
 */
function reqValidateOwnerRequisites(inp, today) {
  const e = {};
  const v = inp || {};
  const t = (k) => String(v[k] == null ? '' : v[k]).trim();
  if (t('inn')) {
    const d = reqDigits(t('inn'));
    if (d.length !== 12) e.inn = 'ИНН ИП — 12 цифр';
    else if (!reqInnOk(d)) e.inn = 'ИНН: контрольные цифры не сходятся';
  }
  if (t('ogrn')) {
    const d = reqDigits(t('ogrn'));
    if (d.length !== 15) e.ogrn = 'ОГРНИП — 15 цифр';
    else if (!reqOgrnOk(d)) e.ogrn = 'ОГРНИП: контрольная цифра не сходится';
  }
  if (t('email') && !reqEmailOk(t('email'))) e.email = 'e-mail указан неверно';
  if (t('phone') && reqDigits(t('phone')).length < 10) e.phone = 'Телефон — не меньше 10 цифр';
  const anyBank = t('bik') || t('account') || t('corr');
  if (anyBank) {
    if (!reqBikOk(t('bik'))) e.bik = 'БИК — 9 цифр, начинается с 04';
    else {
      if (!reqCheckingAccountOk(t('bik'), t('account'))) e.account = 'р/с не сходится с БИК (20 цифр, проверьте счёт и БИК)';
      if (t('corr') && !reqCorrAccountOk(t('bik'), t('corr'))) e.corr = 'к/с не сходится с БИК';
    }
  }
  if (t('snils') && !reqSnilsOk(t('snils'))) e.snils = 'СНИЛС: 11 цифр, контрольное число не сходится';
  if (t('licenseIssuedAt')) {
    const ms = new Date(t('licenseIssuedAt')).getTime();
    if (!Number.isFinite(ms)) e.licenseIssuedAt = 'Дата выдачи ВУ указана неверно';
    else if (today && t('licenseIssuedAt') > today) e.licenseIssuedAt = 'Дата выдачи ВУ не может быть в будущем';
  }
  return { ok: Object.keys(e).length === 0, errors: e };
}
