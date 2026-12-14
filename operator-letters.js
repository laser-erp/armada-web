/* АРМАДА — письма операторам ЭТрН (платформа, редактирует супер-админ) */
const OPERATOR_LETTER_CATALOG = [
  {
    id: 'etrnKontur',
    title: 'Контур.Логистика',
    hint: 'СКБ Контур · sandbox API ЭТрН',
    pdf: 'ARMADA_Pismo_Kontur_ETRN.pdf',
    docFile: 'kontur.html'
  },
  {
    id: 'etrnKonturKeys',
    title: 'Контур.Логистика — ключи',
    hint: 'Follow-up · client_id, boxId, webhook',
    pdf: 'ARMADA_Pismo_Kontur_ETRN_Keys.pdf',
    docFile: 'kontur-keys.html'
  },
  {
    id: 'etrnKaluga',
    title: 'Калуга Астрал',
    hint: '1С-ЭПД · sandbox API ЭТрН',
    pdf: 'ARMADA_Pismo_Kaluga_Astral_ETRN.pdf',
    docFile: 'kaluga-astral.html'
  }
];

const OPERATOR_LETTER_VARS = [
  { key: '{{letter.outNo}}', label: 'Исходящий номер', hint: 'Присваивается автоматически при первой печати' },
  { key: '{{letter.outDate}}', label: 'Дата исходящего', hint: 'Например: «31» августа 2026 г.' },
  { key: '{{today}}', label: 'Сегодня', hint: 'Текущая дата (как дата исходящего)' }
];

const ARMADA_PLATFORM_PARTY = {
  brand: 'АРМАДА',
  full: 'Общество с ограниченной ответственностью «АРМАДА»',
  address: '196006, г. Санкт-Петербург, вн. тер. г. муниципальный округ Московская Застава, ул. Цветочная, д. 6, литера Ж, этаж 3, помещ. 1Н (170,4)',
  inn: '7802655283',
  kpp: '781001001',
  ogrn: '1187847037608',
  phone: '+7 (999) 000-00-00',
  email: typeof armadaMail === 'function' ? armadaMail('hello') : 'hello@armada.sx',
  site: 'https://app.armada.sx',
  director: 'генеральный директор Наволоцкий Евгений Николаевич',
  directorShort: 'Наволоцкий Е. Н.'
};
