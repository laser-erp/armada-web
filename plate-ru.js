/**
 * Госномер РФ: буква + 3 цифры + 2 буквы + регион (2–3 цифры).
 * Буквы: А В Е К М Н О Р С Т У Х (кириллица).
 */
(function (global) {
  const RU_PLATE_LETTERS = 'АВЕКМНОРСТУХ';
  const LATIN_TO_CYR = {
    A: 'А',
    B: 'В',
    C: 'С',
    E: 'Е',
    H: 'Н',
    K: 'К',
    M: 'М',
    O: 'О',
    P: 'Р',
    T: 'Т',
    X: 'Х',
    Y: 'У',
  };

  function translitHomoglyphs(s) {
    return String(s || '')
      .split('')
      .map((ch) => {
        const up = ch.toUpperCase();
        if (LATIN_TO_CYR[up]) return LATIN_TO_CYR[up];
        if (ch === 'ё' || ch === 'Ё') return 'Е';
        return ch;
      })
      .join('');
  }

  function compactPlateBody(s) {
    return translitHomoglyphs(s).replace(/[\s\-·._]/g, '').toUpperCase();
  }

  const FULL_RE = new RegExp(
    `^[${RU_PLATE_LETTERS}](\\d{3})[${RU_PLATE_LETTERS}]{2}(\\d{2,3})$`
  );

  function formatParts(l1, digits, l2, l3, region) {
    return `${l1}${digits}${l2}${l3} ${region}`;
  }

  /**
   * @param {string} raw
   * @param {{ silent?: boolean, label?: string }} [opts]
   */
  function parseRuPlateInput(raw, opts) {
    const silent = !!(opts && opts.silent);
    const label = (opts && opts.label) || 'Госномер';
    const src = String(raw || '').trim();
    if (!src) {
      return { ok: false, message: `${label}: укажите номер` };
    }
    if (/[^A-Za-zА-Яа-яЁё0-9\s\-·._]/.test(src)) {
      return {
        ok: false,
        message: `${label}: уберите лишние символы. Формат: А123ВС 750`,
      };
    }
    const body = compactPlateBody(src);
    const badLetters = body.replace(/[0-9]/g, '').replace(new RegExp(`[${RU_PLATE_LETTERS}]`, 'g'), '');
    if (badLetters.length) {
      return {
        ok: false,
        message: `${label}: допустимы только буквы А В Е К М Н О Р С Т У Х`,
      };
    }
    const m = body.match(FULL_RE);
    if (!m) {
      if (body.length === 6 && /^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}$/.test(body)) {
        return {
          ok: false,
          message: `${label}: укажите регион (например 750 или 50)`,
        };
      }
      if (!silent) {
        return {
          ok: false,
          message: `${label}: формат А123ВС 750 (буква, 3 цифры, 2 буквы, регион)`,
        };
      }
      return { ok: false, message: '' };
    }
    const region = m[2];
    const letters = body.slice(4, 6);
    const plate = formatParts(body[0], m[1], letters[0], letters[1], region);
    return { ok: true, plate, key: normPlateKey(plate) };
  }

  function formatRuPlateDisplay(raw) {
    const p = parseRuPlateInput(raw, { silent: true });
    if (p.ok) return p.plate;
    const body = compactPlateBody(raw);
    const m = body.match(FULL_RE);
    if (m) {
      const letters = body.slice(4, 6);
      return formatParts(body[0], m[1], letters[0], letters[1], m[2]);
    }
    return String(raw || '').trim();
  }

  function normPlateKey(p) {
    const body = compactPlateBody(p);
    const m = body.match(FULL_RE);
    if (m) return body.toLowerCase();
    return body.toLowerCase();
  }

  function isValidRuPlate(raw) {
    return parseRuPlateInput(raw, { silent: true }).ok;
  }

  const api = {
    RU_PLATE_LETTERS,
    parseRuPlateInput,
    formatRuPlateDisplay,
    normPlateKey,
    isValidRuPlate,
    compactPlateBody,
  };
  global.armadaPlateRu = api;
})(globalThis);
