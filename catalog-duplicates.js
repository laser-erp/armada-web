/* Правила дублей справочников — см. plans/ПРАВИЛА_ПРОДУКТА.md §3.1 */
(function (g) {
  function digitsOnly(s) {
    return String(s || '').replace(/\D/g, '');
  }

  function normalizeLicenseNo(s) {
    return digitsOnly(s);
  }

  function normalizeInn(s) {
    return digitsOnly(s);
  }

  function normalizeVin(s) {
    return String(s || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '');
  }

  function normalizePlate(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');
  }

  function normalizePhone(phone, formatPhoneFn) {
    if (formatPhoneFn) return formatPhoneFn(phone || '') || '';
    const d = digitsOnly(phone);
    if (d.length >= 10) return d.slice(-10);
    return d;
  }

  function personNamesMatch(a, b, samePersonNameFn) {
    if (samePersonNameFn) return samePersonNameFn(a, b);
    const na = String(a || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const nb = String(b || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return na.length > 0 && na === nb;
  }

  /** ДД.ММ.ГГГГ или YYYY-MM-DD → YYYYMMDD */
  function normalizeBirthDate(s) {
    const raw = String(s || '').trim();
    if (!raw) return '';
    const dmy = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      return `${dmy[3]}${mm}${dd}`;
    }
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}${iso[2]}${iso[3]}`;
    const dig = digitsOnly(raw);
    return dig.length === 8 ? dig : '';
  }

  function primaryContactPhone(company) {
    if (!company) return '';
    if (company.portalPhone) return company.portalPhone;
    const contacts = Array.isArray(company.contacts) ? company.contacts : [];
    for (const p of contacts) {
      const phones = Array.isArray(p.phones) ? p.phones : [];
      for (const ph of phones) {
        const n = ph && (ph.number || ph.phone);
        if (n) return n;
      }
    }
    const phones = Array.isArray(company.phones) ? company.phones : [];
    if (phones[0] && phones[0].number) return phones[0].number;
    return '';
  }

  function filterScope(list, opts) {
    const excludeId = opts && opts.excludeId;
    const companyId = opts && opts.companyId;
    const spaceId = opts && opts.spaceId;
    return (list || []).filter((row) => {
      if (!row || (excludeId && row.id === excludeId)) return false;
      if (companyId != null && row.companyId !== companyId) return false;
      if (spaceId != null && (row.spaceId || null) !== spaceId) return false;
      return true;
    });
  }

  /**
   * @returns {{ level: 'block'|'warn'|'none', reason?: string, match?: object }}
   */
  function assessDriver(list, candidate, opts) {
    const o = opts || {};
    const scope = filterScope(list, o);
    const lic = normalizeLicenseNo(candidate.licenseNo || candidate.license);
    if (lic.length >= 6) {
      const hit = scope.find((d) => normalizeLicenseNo(d.licenseNo || d.license) === lic);
      if (hit) return { level: 'block', reason: 'license', match: hit };
    }
    const phone = normalizePhone(candidate.phone, o.formatPhone);
    if (phone) {
      const hit = scope.find((d) => normalizePhone(d.phone, o.formatPhone) === phone);
      if (hit) return { level: 'warn', reason: 'phone', match: hit };
    }
    const bd = normalizeBirthDate(candidate.birthDate);
    const name = String(candidate.name || '').trim();
    if (name && bd) {
      const hit = scope.find(
        (d) =>
          personNamesMatch(d.name, name, o.samePersonName) &&
          normalizeBirthDate(d.birthDate) === bd
      );
      if (hit) return { level: 'warn', reason: 'name_birth', match: hit };
    }
    return { level: 'none' };
  }

  function assessCustomer(list, candidate, opts) {
    const o = opts || {};
    const scope = filterScope(list, o);
    const inn = normalizeInn(candidate.inn);
    if (inn.length === 10 || inn.length === 12) {
      const hit = scope.find((c) => normalizeInn(c.inn) === inn);
      if (hit) return { level: 'block', reason: 'inn', match: hit };
    }
    const name = String(candidate.name || '').trim();
    const phone = normalizePhone(
      candidate.portalPhone || candidate.phone || primaryContactPhone(candidate),
      o.formatPhone
    );
    if (phone && name) {
      const hit = scope.find((c) => {
        const ph = normalizePhone(
          c.portalPhone || primaryContactPhone(c),
          o.formatPhone
        );
        return ph === phone && personNamesMatch(c.name, name, o.samePersonName);
      });
      if (hit) return { level: 'warn', reason: 'phone_name', match: hit };
    }
    return { level: 'none' };
  }

  function assessVehicle(list, candidate, opts) {
    const o = opts || {};
    const scope = filterScope(list, o);
    const plate = normalizePlate(candidate.plate);
    if (plate) {
      const hit = scope.find((v) => normalizePlate(v.plate) === plate);
      if (hit) return { level: 'block', reason: 'plate', match: hit };
    }
    const vin = normalizeVin(candidate.vin);
    if (vin.length >= 11) {
      const hit = scope.find((v) => normalizeVin(v.vin) === vin);
      if (hit) return { level: 'block', reason: 'vin', match: hit };
    }
    return { level: 'none' };
  }

  const api = {
    normalizeLicenseNo,
    normalizeInn,
    normalizeVin,
    normalizePlate,
    normalizePhone,
    normalizeBirthDate,
    personNamesMatch,
    assessDriver,
    assessCustomer,
    assessVehicle,
  };
  g.armadaCatalogDuplicates = api;
  if (typeof globalThis !== 'undefined') globalThis.armadaCatalogDuplicates = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
