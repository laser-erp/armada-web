/**
 * Шаблон договора перевозки грузов: подстановки реквизитов/полей, фирменный стиль,
 * редактируемый шаблон (docTemplates), права руководителя/супера, роли сторон.
 * node --test web-preview/test/contract-template-render.test.mjs
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { movedFullSource } from './app-core-parts.mjs';

function escHtml(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const OUR = {
  id: 'co-our', name: 'ООО «Армада»', inn: '7802655283', kpp: '781001001', ogrn: '1187847037608',
  address: '196006, г. Санкт-Петербург, вн.тер.г. муниципальный округ Московская Застава, ул. Цветочная, д. 6, литера Ж, этаж 3, помещ. 1Н (170,4)',
  postalAddress: '196006, г. Санкт-Петербург, вн.тер.г. муниципальный округ Московская Застава, ул. Цветочная, д. 6, литера Ж, этаж 3, помещ. 1Н (170,4)',
  director: 'Наволоцкий Евгений Николаевич', directorPosition: 'Генеральный директор',
  edoParticipantId: '2MH019F6C4D60DA7800849C0EEB5B5E7AB8',
  bank: { bankName: 'ООО «Банк Точка»', bankAccount: '40702810420000043837', bankCorrAccount: '30101810745374525104', bankBik: '044525104' },
  contacts: [{ name: 'Наволоцкий Е.Н.', title: 'Генеральный директор', isPrimary: true, phones: [{ number: '+79650730002' }] }],
  roles: ['own', 'carrier', 'customer'], spaceId: 'sp1',
};
const ART = {
  id: 'co-art', name: 'ООО «АртДекор»', inn: '7814717600', kpp: '781401001', ogrn: '1187847003530',
  address: '197375, г. Санкт-Петербург, вн.тер.г. муниципальный округ Юнтолово, ул. Автобусная, д. 5, литера Б, офис 306',
  postalAddress: '197375, г. Санкт-Петербург, вн.тер.г. муниципальный округ Юнтолово, ул. Автобусная, д. 5, литера Б, офис 306',
  director: 'Погорелов Дмитрий Михайлович', directorPosition: 'Генеральный директор',
  bank: { bankName: 'Филиал «Центральный» Банка ВТБ (ПАО) в г. Москве', bankAccount: '40702810335260000113', bankCorrAccount: '30101810145250000411', bankBik: '044525411' },
  contacts: [{ name: 'Погорелов Дмитрий Михайлович', title: 'Генеральный директор', email: 'dir@artdecor-spb.ru', isPrimary: true, phones: [{ number: '+78129044233' }] }],
  roles: ['customer'], spaceId: 'sp1',
};
const STROY = {
  id: 'co-stroy', name: 'ООО "СТРОЙТЕХ"', inn: '7806142596', kpp: '780601001', ogrn: '1037816044012',
  address: 'Санкт-Петербург', contacts: [{ name: 'Артём', title: 'Главный механик', isPrimary: true, phones: [{ number: '+79219513722' }] }],
  roles: ['customer'], spaceId: 'sp1',
};

function artContract(over = {}) {
  return {
    id: 'ctr-55520bcb0d8a', contractNumber: 'б/н', contractDate: '2026-12-14', validUntil: '2027-12-14',
    subject: 'Договор перевозки грузов',
    paymentTerms: { mode: 'bank_days_after_end', days: 4, description: 'Оплата в течение 4 банковских дней с даты окончания перевозки' },
    counterpartyId: 'co-art', ourCompanyId: 'co-our', spaceId: 'sp1',
    status: 'sent', type: 'carriage', signatureType: 'both', autorenew: true, edo: true, fileUrl: null,
    ...over,
  };
}

function sandbox(extra = {}) {
  const companies = [OUR, ART, STROY];
  const state = {
    spaces: [{ id: 'sp1', name: 'ООО «Армада»', adminId: 'admin-super', ownCompanyId: 'co-our', inn: '7802655283' }],
    companies,
    contracts: [artContract()],
    contractsCounter: { year: 2026, mainSeq: 2, tripSeq: {} },
    docTemplates: { spaces: { sp1: {} }, platform: {} },
    orders: [],
  };
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Boolean, RegExp, Set, Map, Error,
    state, esc: escHtml, uuid: () => 'u-1',
    currentAdmin: { id: 'admin-super', name: 'Наволоцкий Е.Н.', spaceId: 'sp1', isSuper: false },
    superFlag: false,
    findCompanyById: (id) => companies.find(c => c.id === id) || null,
    findSpaceById: (id) => state.spaces.find(s => s.id === id) || null,
    ownCompanyForSpaceId: (sid) => (sid === 'sp1' ? companies[0] : null),
    currentOwnCompany: () => companies[0],
    currentSpaceId: () => 'sp1',
    companyHasRole: (co, r) => !!(co && Array.isArray(co.roles) && co.roles.includes(r)),
    companyInMySpace: () => true,
    isSpaceShadowCompany: () => false,
    dayOnly: (s) => String(s || '').slice(0, 10),
    ...extra,
  };
  sb.isSuperAdmin = typeof extra.isSuperAdmin === 'function' ? extra.isSuperAdmin : () => !!sb.superFlag;
  sb.globalThis = sb;
  vm.runInNewContext(movedFullSource('contracts.js'), sb, { filename: 'contracts.js' });
  vm.runInNewContext(movedFullSource('doc-templates.js'), sb, { filename: 'doc-templates.js' });
  return sb;
}

function render(sb, contract, opts = {}) {
  return sb.renderContractTemplateHtml(contract, { spaceId: 'sp1', ...opts });
}

describe('договор: модель и контекст подстановок', () => {
  it('normalizeContract сохраняет autorenew/edo и предмет по умолчанию', () => {
    const sb = sandbox();
    const c = sb.normalizeContract({ contractNumber: 'б/н', contractDate: '2026-12-14', counterpartyId: 'co-art', ourCompanyId: 'co-our', spaceId: 'sp1', autorenew: true, edo: true });
    assert.equal(c.autorenew, true);
    assert.equal(c.edo, true);
    assert.equal(c.subject, 'Договор перевозки грузов');
    const d = sb.normalizeContract({});
    assert.equal(d.autorenew, false);
    assert.equal(d.edo, false);
  });

  it('buildContractTemplateContext: реквизиты Армады/АртДекора, номер, даты, оплата, срок, ЭДО', () => {
    const sb = sandbox();
    const ctx = sb.buildContractTemplateContext(artContract(), { spaceId: 'sp1' });
    const v = ctx.vars;
    assert.equal(v['{{carrier.name}}'], 'ООО «Армада»');
    assert.equal(v['{{carrier.fullName}}'], 'Общество с ограниченной ответственностью «Армада»');
    assert.match(v['{{carrier.intro}}'], /^Общество с ограниченной ответственностью «Армада», именуемое в дальнейшем «Перевозчик»$/);
    assert.equal(v['{{carrier.inn}}'], '7802655283');
    assert.equal(v['{{carrier.kpp}}'], '781001001');
    assert.equal(v['{{carrier.ogrn}}'], '1187847037608');
    assert.equal(v['{{carrier.director}}'], 'Наволоцкий Евгений Николаевич');
    assert.equal(v['{{carrier.directorShort}}'], 'Наволоцкий Е. Н.');
    assert.equal(v['{{carrier.phone}}'], '+7 (965) 073-00-02');
    assert.equal(v['{{carrier.bankAccount}}'], '40702810420000043837');
    assert.equal(v['{{carrier.edoId}}'], '2MH019F6C4D60DA7800849C0EEB5B5E7AB8');
    assert.equal(v['{{carrier.representative}}'], 'в лице Генерального директора Наволоцкого Евгения Николаевича, действующего на основании Устава');
    assert.equal(v['{{customer.name}}'], 'ООО «АртДекор»');
    assert.equal(v['{{customer.fullName}}'], 'Общество с ограниченной ответственностью «АртДекор»');
    assert.equal(v['{{customer.inn}}'], '7814717600');
    assert.equal(v['{{customer.address}}'], ART.address);
    assert.equal(v['{{customer.phone}}'], '+7 (812) 904-42-33');
    assert.equal(v['{{customer.email}}'], 'dir@artdecor-spb.ru');
    assert.equal(v['{{customer.representative}}'], 'в лице Генерального директора Погорелова Дмитрия Михайловича, действующего на основании Устава');
    assert.equal(v['{{contract.number}}'], 'б/н');
    assert.equal(v['{{contract.dateRu}}'], '14.12.2026');
    assert.equal(v['{{contract.dateLong}}'], '«14» декабря 2026 г.');
    assert.equal(v['{{contract.validUntilRu}}'], '14.12.2027');
    assert.equal(v['{{contract.city}}'], 'г. Санкт-Петербург');
    assert.equal(v['{{contract.subject}}'], 'Договор перевозки грузов');
    assert.equal(v['{{contract.subjectLine}}'], 'перевозки грузов');
    assert.equal(v['{{contract.termDates}}'], 'Срок действия договора с 14.12.2026 по 14.12.2027.');
    assert.match(v['{{contract.autorenewText}}'], /автоматически продлеваться/);
    assert.match(v['{{contract.edoClause}}'], /усиленной квалифицированной электронной подписью/);
    assert.equal(v['{{payment.clause}}'], 'в течение 4 (четырёх) банковских дней с даты окончания перевозки');
    assert.equal(v['{{payment.days}}'], '4');
    assert.equal(v['{{payment.mode}}'], 'bank_days_after_end');
  });

  it('второй контрагент (Стройтех): свои реквизиты, без банка и директора — без ошибок', () => {
    const sb = sandbox();
    const c = artContract({ id: 'ctr-stroy', contractNumber: '003/2026', counterpartyId: 'co-stroy', validUntil: '2028-01-01' });
    const ctx = sb.buildContractTemplateContext(c, { spaceId: 'sp1' });
    const v = ctx.vars;
    assert.equal(v['{{customer.name}}'], 'ООО "СТРОЙТЕХ"');
    assert.equal(v['{{customer.fullName}}'], 'Общество с ограниченной ответственностью «СТРОЙТЕХ»');
    assert.equal(v['{{customer.inn}}'], '7806142596');
    assert.equal(v['{{customer.kpp}}'], '780601001');
    assert.equal(v['{{customer.ogrn}}'], '1037816044012');
    assert.equal(v['{{customer.bankAccount}}'], '');
    assert.equal(v['{{customer.representative}}'], 'в лице уполномоченного представителя, действующего на основании доверенности');
    assert.equal(v['{{carrier.name}}'], 'ООО «Армада»');
    const html = render(sb, c);
    assert.ok(html.includes('7806142596'));
    assert.ok(html.includes('1037816044012'));
    assert.ok(!html.includes('АртДекор'));
    assert.ok(!/\{\{[^}]+\}\}/.test(html), 'незаполненных подстановок быть не должно');
  });

  it('роли по карточкам: наша фирма-заказчик и контрагент-перевозчик меняются местами', () => {
    const sb = sandbox();
    const ourCust = { ...OUR, roles: ['customer'] };
    const cpCarr = { ...ART, roles: ['carrier'] };
    sb.state.companies = [ourCust, cpCarr, STROY];
    sb.findCompanyById = (id) => sb.state.companies.find(c => c.id === id) || null;
    sb.ownCompanyForSpaceId = () => ourCust;
    sb.currentOwnCompany = () => ourCust;
    const ctx = sb.buildContractTemplateContext(artContract({ counterpartyId: 'co-art' }), { spaceId: 'sp1' });
    assert.equal(ctx.parties.rolesSwapped, true);
    assert.equal(ctx.vars['{{carrier.name}}'], 'ООО «АртДекор»');
    assert.equal(ctx.vars['{{customer.name}}'], 'ООО «Армада»');
  });

  it('оплата: режимы per_order / prepay / custom', () => {
    const sb = sandbox();
    assert.equal(sb.contractPaymentClause({ mode: 'per_order' }), 'в сроки, согласованные в заявке');
    assert.equal(sb.contractPaymentClause({ mode: 'prepay' }), 'предоплатой 100% до погрузки');
    assert.match(sb.contractPaymentClause({ mode: 'custom', description: 'Оплата в течение 10 дней после выгрузки' }), /в течение 10 дней после выгрузки/);
  });
});

describe('договор: рендер в фирменном стиле', () => {
  it('брендбук: Golos Text, #E5242A, графит, официальный логотип; 9 разделов + блоки', () => {
    const sb = sandbox();
    const html = render(sb, artContract());
    assert.ok(html.includes('#E5242A'));
    assert.ok(html.includes('#292B2D'));
    assert.ok(html.includes('#17191A'));
    assert.ok(html.includes("font-family:'Golos'"));
    assert.ok(html.includes('/fonts/golos/GolosText-Regular.woff2'));
    assert.ok(html.includes('/brand/armada-logo-horizontal-color.svg'));
    for (const h of ['1. Предмет Договора', '2. Общие положения', '3. Обязанности сторон', '4. Расчёты за перевозку', '5. Ответственность сторон', '6. Дополнительные условия', '7. Разрешение споров', '8. Сроки действия договора', '9. Адреса и банковские реквизиты сторон']) {
      assert.ok(html.includes(`>${h}</h2>`) || html.includes(h), `раздел: ${h}`);
    }
    assert.ok(html.includes('class="req-head"'));
    assert.ok(html.includes('class="parties"'));
    assert.ok(html.includes('class="signs"'));
    assert.ok(html.includes('class="note"'));
    assert.ok(html.includes('class="brand-bar"'));
    assert.ok(html.includes('class="brand-req"'));
  });

  it('подстановки в тексте: стороны, реквизиты, номер, даты, оплата, срок, ЭДО, подписи', () => {
    const sb = sandbox();
    const html = render(sb, artContract());
    assert.ok(html.includes('ДОГОВОР № б/н'));
    assert.ok(html.includes('перевозки грузов'));
    assert.ok(html.includes('«14» декабря 2026 г.'));
    assert.ok(html.includes('г. Санкт-Петербург'));
    assert.ok(html.includes('Общество с ограниченной ответственностью «АртДекор», именуемое в дальнейшем «Заказчик»'));
    assert.ok(html.includes('Общество с ограниченной ответственностью «АртДекор»'));
    assert.ok(html.includes('Общество с ограниченной ответственностью «Армада»'));
    assert.ok(html.includes('в лице Генерального директора Погорелова Дмитрия Михайловича'));
    assert.ok(html.includes('в лице Генерального директора Наволоцкого Евгения Николаевича'));
    assert.ok(html.includes('Заказчик оплачивает счёт в течение 4 (четырёх) банковских дней с даты окончания перевозки.'));
    assert.ok(html.includes('Срок действия договора с 14.12.2026 по 14.12.2027.'));
    assert.ok(html.includes('Договор будет автоматически продлеваться на каждый последующий календарный год'));
    assert.ok(html.includes('8.3. Договор заключается в электронной форме'));
    assert.ok(html.includes('УКЭП'));
    assert.ok(html.includes('ИНН/КПП: 7814717600 / 781401001'));
    assert.ok(html.includes('ИНН/КПП: 7802655283 / 781001001'));
    assert.ok(html.includes('ОГРН: 1187847003530'));
    assert.ok(html.includes('ОГРН: 1187847037608'));
    assert.ok(html.includes('Р/с: 40702810335260000113'));
    assert.ok(html.includes('Банк: Филиал «Центральный» Банка ВТБ (ПАО) в г. Москве'));
    assert.ok(html.includes('Р/с: 40702810420000043837'));
    assert.ok(html.includes('Банк: ООО «Банк Точка»'));
    assert.ok(html.includes('Идентификатор участника ЭДО: 2MH019F6C4D60DA7800849C0EEB5B5E7AB8'));
    assert.ok(html.includes('Телефон/Факс: +7 (812) 904-42-33'));
    assert.ok(html.includes('Телефон/Факс: +7 (965) 073-00-02'));
    assert.ok(html.includes('Погорелов Д. М.'));
    assert.ok(html.includes('Наволоцкий Е. Н.'));
    assert.ok(html.includes('Договор направлен на согласование'));
    assert.ok(html.includes('<b>3.2.9.'));
    assert.ok(!/\{\{[^}]+\}\}/.test(html), 'незаполненных подстановок быть не должно');
  });

  it('без ЭДО и без автопродления — бумажная форма и прекращение срока', () => {
    const sb = sandbox();
    const html = render(sb, artContract({ edo: false, autorenew: false }));
    assert.ok(html.includes('Договор не предусматривает автоматического продления'));
    assert.ok(html.includes('8.3. Договор заключается в письменной форме на бумажном носителе'));
    assert.ok(html.includes('Договор составлен в двух экземплярах'));
    assert.ok(!html.includes('Договор заключается в электронной форме'));
    assert.ok(!html.includes('Договор направлен на согласование'));
    assert.ok(!html.includes('автоматически продлеваться'));
  });

  it('бессрочный договор: «не ограничен», без продления', () => {
    const sb = sandbox();
    const html = render(sb, artContract({ validUntil: '' }));
    assert.ok(html.includes('Срок действия договора не ограничен'));
    assert.ok(!html.includes('автоматически продлеваться'));
    assert.ok(!/\{\{[^}]+\}\}/.test(html));
  });

  it('печатный документ: полный HTML с @page A4 и без тулбара', () => {
    const sb = sandbox();
    const doc = sb.renderContractTemplateDocumentHtml(artContract(), { spaceId: 'sp1' });
    assert.ok(doc.startsWith('<!DOCTYPE html>'));
    assert.ok(doc.includes('@page{size:A4'));
    assert.ok(doc.includes('armada-ctr-doc'));
    assert.ok(doc.includes('ДОГОВОР № б/н'));
    assert.ok(!doc.includes('armada-print-btn'));
  });
});

describe('договор: редактируемый шаблон и права', () => {
  it('шаблон хранится в docTemplates.spaces[spaceId].contract, сохраняется и подставляется', () => {
    const sb = sandbox();
    assert.ok(sb.getContractTemplateBody('sp1').includes('1. Предмет Договора'));
    const custom = '# Мой договор\nПривет, {{carrier.name}} и {{customer.name}}! Сумма: {{contract.number}} от {{contract.dateRu}}.\n{{block:req}}';
    assert.equal(sb.saveContractTemplateBody('sp1', custom), true);
    assert.ok(sb.state.docTemplates.spaces.sp1.contract.body.includes('Мой договор'));
    assert.equal(sb.getContractTemplateBody('sp1'), custom);
    assert.equal(sb.hasCustomContractTemplate('sp1'), true);
    const html = render(sb, artContract());
    assert.ok(html.includes('Привет, ООО «Армада» и ООО «АртДекор»!'));
    assert.ok(html.includes('Сумма: б/н от 14.12.2026.'));
    assert.ok(html.includes('class="parties"'));
    // блоки подписей/примечания дописываются, даже если их нет в теле
    assert.ok(html.includes('class="signs"'));
    assert.ok(html.includes('class="note"'));
  });

  it('редактировать шаблон может руководитель кабинета и супер-админ, не рядовой логист', () => {
    const sb = sandbox();
    sb.currentAdmin = { id: 'admin-super', spaceId: 'sp1' };
    assert.equal(sb.canManageContractTemplates('sp1'), true);
    sb.currentAdmin = { id: 'admin-logist', spaceId: 'sp1' };
    assert.equal(sb.canManageContractTemplates('sp1'), false);
    sb.superFlag = true;
    sb.currentAdmin = { id: 'admin-other', spaceId: 'sp2' };
    assert.equal(sb.canManageContractTemplates('sp1'), true);
  });

  it('превью шаблона выбирает основной договор (АртДекор), а не договор-заявку', () => {
    const sb = sandbox();
    sb.state.contracts.unshift(artContract({ id: 'ctr-trip', contractNumber: '002/2026-01', orderId: 'ord-17', parentContractId: 'ctr-parent', status: 'active' }));
    const pick = sb.contractTemplateSampleContract('sp1');
    assert.equal(pick.id, 'ctr-55520bcb0d8a');
  });

  it('каталог шаблонов содержит договор, легенда — ключевые подстановки и блоки', () => {
    const sb = sandbox();
    const catalog = vm.runInNewContext('DOC_TEMPLATE_CATALOG', sb);
    const catEntry = catalog.find(t => t.id === 'contract');
    assert.ok(catEntry);
    assert.equal(catEntry.title, 'Договор перевозки грузов');
    const groups = sb.contractTemplateVarGroups();
    const keys = groups.flatMap(g => g.vars.map(v => v.key));
    for (const k of ['{{carrier.name}}', '{{carrier.inn}}', '{{carrier.bankAccount}}', '{{customer.name}}', '{{customer.inn}}', '{{contract.number}}', '{{contract.dateRu}}', '{{contract.validUntilRu}}', '{{payment.clause}}', '{{block:req}}', '{{block:sign}}', '{{block:note}}']) {
      assert.ok(keys.includes(k), `в легенде нет ${k}`);
    }
  });

  it('создание черновика: предмет «Договор перевозки грузов», autorenew/edo, срок по умолчанию', () => {
    const sb = sandbox();
    const c = sb.createMainContractDraft({ id: 'ctr-new', counterpartyId: 'co-art', ourCompanyId: 'co-our', spaceId: 'sp1', contractDate: '2026-12-14', autorenew: true, edo: true });
    assert.equal(c.subject, 'Договор перевозки грузов');
    assert.equal(c.autorenew, true);
    assert.equal(c.edo, true);
    assert.equal(c.validUntil, '2027-12-14');
    const c2 = sb.createMainContractDraft({ id: 'ctr-new2', counterpartyId: 'co-art', ourCompanyId: 'co-our', spaceId: 'sp1', contractDate: '2026-12-14', validUntil: '' });
    assert.equal(c2.validUntil, '');
  });
});


describe('UI: карточка договора в журнале (регресс task-47)', () => {
  const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
  const read = (f) => fs.readFileSync(path.join(WP, f), 'utf8');

  it('редактор договора — прямой потомок #catalogs-form (правая колонка), а не внутри журнала', () => {
    const form = read('cabinets/tk/shared/catalogs/catalog-form-html.js');
    const iCo = form.indexOf('<div id="co-editor" class="co-editor-box"></div>');
    const iCtr = form.indexOf('<div id="contract-editor" class="co-editor-box"></div>');
    assert.ok(iCo >= 0, '#co-editor в форме каталога');
    assert.ok(iCtr > iCo, '#contract-editor — прямой потомок #catalogs-form');
    const journal = read('core/contracts-ui/contracts-ui-contract-catalog-space-id.js');
    assert.ok(!/id="contract-editor"/.test(journal), 'в журнале нет вложенного #contract-editor');
  });

  it('CSS: #contract-editor.show — карточка во 2-й колонке сетки, как #co-editor', () => {
    const css = read('redesign-cabinet-unified.css');
    assert.ok(/#admin-catalogs-screen\.cab-mode\.adm-catalog-editor-open #contract-editor\.show\{[^}]*grid-column:2/s.test(css), 'grid-column:2');
    assert.ok(/#admin-catalogs-screen\.cab-mode #contract-editor\.show\{[^}]*display:flex!important/s.test(css), 'карточка как у #co-editor');
    assert.ok(/#contract-editor\.show\{scroll-margin-top:84px\}/.test(css) || /#contract-editor\{scroll-margin-top:84px\}/.test(css), 'scroll-margin');
  });

  it('openContractEditor: раскрывает 2-колоночную сетку и подкручивает к карточке', () => {
    const src = read('core/contracts-ui/contracts-ui-open-contract-editor.js');
    assert.ok(/setCatalogEditorOpen\(true\)/.test(src), 'setCatalogEditorOpen(true)');
    assert.ok(/scrollIntoView\(/.test(src), 'scrollIntoView');
    const frame = read('core/cabinet-frame/cabinet-frame.js');
    assert.ok(/contract-editor/.test(frame), 'каркас учитывает открытый #contract-editor');
  });
});
