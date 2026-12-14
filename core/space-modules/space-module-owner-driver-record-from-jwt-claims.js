/* Функции из space-modules.js (ownerDriverRecordFromJwtClaims, applyOwnerDriverJwtToDriverSession, isLegacyOwnerDriverMirrorRecord, isOwnerDriverProfileRecord …) — перенесено без изменений, фаза 7.4. Грузится ДО space-modules.js. */

/** JWT входа /o/ — пока state ещё не подтянут с сервера. */
function ownerDriverRecordFromJwtClaims() {
  if (typeof armadaApiTokenRole !== 'function' || armadaApiTokenRole() !== 'owner_driver') return null;
  if (typeof DRIVER === 'undefined' || !DRIVER) return null;
  const tok = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
  if (!tok || typeof decodeArmadaJwtPayload !== 'function') return null;
  const p = decodeArmadaJwtPayload(tok);
  if (!p || String(p.role || '').trim() !== 'owner_driver') return null;
  return {
    id: p.driverId || p.sub || null,
    name: DRIVER,
    companyId:
      (typeof DRIVER_COMPANY_ID !== 'undefined' && DRIVER_COMPANY_ID) || p.companyId || null,
    spaceId: p.spaceId || null,
    accountKind: 'owner_driver',
  };
}

/** Восстановить DRIVER / companyId из JWT (F5 на /o/). */
function applyOwnerDriverJwtToDriverSession() {
  if (typeof armadaApiTokenRole !== 'function' || armadaApiTokenRole() !== 'owner_driver') return;
  if (typeof DRIVER !== 'undefined' && DRIVER) return;
  const tok = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
  const p = tok && typeof decodeArmadaJwtPayload === 'function' ? decodeArmadaJwtPayload(tok) : null;
  if (!p || !p.driverName) return;
  DRIVER = String(p.driverName).trim();
  DRIVER_COMPANY_ID = p.companyId || null;
  if (typeof mirrorDriverSessionToGlobal === 'function') mirrorDriverSessionToGlobal();
}

/** Учётка собственника или устаревшее зеркало админа (ownerAdminId не удаляем — только не пускаем на /v/). */
function isLegacyOwnerDriverMirrorRecord(rec) {
  if (!rec || !rec.ownerAdminId) return false;
  const adm = (state.admins || []).find((a) => a.id === rec.ownerAdminId);
  if (!adm || adm.skipDriverMirror) return false;
  if (typeof samePersonName !== 'function' || !samePersonName(adm.name, rec.name)) return false;
  const co =
    rec.companyId && typeof findCompanyById === 'function' ? findCompanyById(rec.companyId) : null;
  if (!co || typeof companyHasRole !== 'function' || !companyHasRole(co, 'own')) return false;
  if (adm.spaceId && co.spaceId && adm.spaceId !== co.spaceId) return false;
  return true;
}

function isOwnerDriverProfileRecord(rec) {
  if (!rec) return false;
  return String(rec.accountKind || '') === 'owner_driver';
}

function isDriverEntryPathV() {
  try {
    const p = String((typeof location !== 'undefined' && location.pathname) || '').toLowerCase();
    return /\/(v)(\/|$)/.test(p);
  } catch (_) {
    return false;
  }
}

/** На /v/ только accountKind owner_driver — сообщение с переходом на /o/; зеркало логиста входит как обычный водитель. */
function shouldRedirectOwnerFromDriverEntry(rec) {
  return isDriverEntryPathV() && isOwnerDriverProfileRecord(rec);
}

/** Сессия кабинета собственника — только JWT role owner_driver (вход /o/). */
function ownerDriverSessionRecord() {
  if (typeof armadaApiTokenRole !== 'function' || armadaApiTokenRole() !== 'owner_driver') {
    return null;
  }
  if (typeof applyOwnerDriverJwtToDriverSession === 'function') applyOwnerDriverJwtToDriverSession();
  if (typeof DRIVER === 'undefined' || !DRIVER) return null;
  // №171: сначала по driverId из JWT — поиск по ФИО после повторного входа промахивался,
  // и кабинет брал «пустышку» из JWT (без ВУ/СНИЛС), хотя запись водителя пришла с сервера.
  const claims = ownerDriverRecordFromJwtClaims();
  const byId =
    claims && claims.id && typeof findDriverRecordById === 'function' ? findDriverRecordById(claims.id) : null;
  if (byId) return byId;
  const byJwt =
    typeof findDriverRecord === 'function' ? findDriverRecord(DRIVER, DRIVER_COMPANY_ID || null) : null;
  if (byJwt && String(byJwt.accountKind || '') === 'owner_driver') return byJwt;
  if (byJwt && byJwt.spaceId) return byJwt;
  if (byJwt) return byJwt;
  return ownerDriverRecordFromJwtClaims();
}

/** companyId из записи водителя-зеркала (не из подставленного поля сессии). */
function ownerDriverTrustedCompanyId() {
  const rec = ownerDriverSessionRecord();
  return rec && rec.companyId ? rec.companyId : null;
}

/** spaceId кабинета собственника — только при JWT owner_driver. */
function ownerDriverTrustedSpaceId() {
  const rec = ownerDriverSessionRecord();
  if (!rec) return null;
  if (rec.spaceId) return rec.spaceId;
  if (rec.companyId && typeof spaceIdForDriverCompany === 'function') {
    return spaceIdForDriverCompany(rec.companyId);
  }
  return null;
}

function isOwnerDriverCabinetMode() {
  return !!ownerDriverSessionRecord();
}

/**
 * Со стороны админа (/a/): legacy-зеркало «сам за рулём» (данные в справочнике; вход — отдельно /v/, пункт меню скрыт).
 * reason: null | no_admin | skip_mirror | no_space | no_own_company | no_driver_profile | no_phone
 */
function ownerDriverMirrorStatusForAdmin(adm) {
  if (!adm || !adm.id) return { rec: null, reason: 'no_admin' };
  if (adm.skipDriverMirror) return { rec: null, reason: 'skip_mirror' };
  const sp = adm.spaceId && typeof findSpaceById === 'function' ? findSpaceById(adm.spaceId) : null;
  if (!sp) return { rec: null, reason: 'no_space' };
  const hasOwn = (c) => !!c && typeof companyHasRole === 'function' && companyHasRole(c, 'own');
  let co = sp && sp.ownCompanyId && typeof findCompanyById === 'function' ? findCompanyById(sp.ownCompanyId) : null;
  if (!hasOwn(co) || (co.spaceId && co.spaceId !== adm.spaceId)) {
    co = adm.spaceId ? (state.companies || []).find((c) => c.spaceId === adm.spaceId && hasOwn(c)) || null : null;
  }
  if (!co) return { rec: null, reason: 'no_own_company' };
  const rec = (state.drivers || []).find(
    (d) =>
      d &&
      d.ownerAdminId === adm.id &&
      d.companyId === co.id &&
      typeof samePersonName === 'function' &&
      samePersonName(adm.name, d.name)
  );
  if (!rec) return { rec: null, reason: 'no_driver_profile' };
  if (!String(rec.phone || '').replace(/\D/g, '')) return { rec, reason: 'no_phone' };
  return { rec, reason: null };
}

function ownerDriverMirrorReasonText(reason) {
  switch (reason) {
    case 'skip_mirror':
      return 'В вашем кабинете отключён профиль водителя (при создании не отмечено «сам за рулём» или профиль удалили в справочнике).';
    case 'no_space':
      return 'Данные кабинета ещё загружаются (или кабинет не найден). Подождите несколько секунд и нажмите пункт ещё раз.';
    case 'no_own_company':
      return 'У кабинета нет «нашей фирмы» (компания с ролью «наша»). Отметьте её в «Настройки кабинета → Профиль компании».';
    case 'no_driver_profile':
      return 'В «нашей фирме» нет водителя с вашим ФИО.';
    case 'no_phone':
      return 'У вашего профиля водителя нет телефона — без него не войти на /v/. Укажите телефон в «Профиль логиста» и сохраните.';
    case 'no_admin':
      return 'Сначала войдите в кабинет.';
    default:
      return '';
  }
}
